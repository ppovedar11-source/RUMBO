import { sendPush } from './webpush.mjs';
import { allowedEndpoint } from './subscriptions.mjs';

export function quietAt(policy,now) {
  if(!policy?.start||!policy?.end||policy.start===policy.end)return false;
  const minute=s=>{const [h,m]=s.split(':').map(Number);return h*60+m;};
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:policy.timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);
  const current=Number(parts.find(p=>p.type==='hour').value)*60+Number(parts.find(p=>p.type==='minute').value);
  const start=minute(policy.start),end=minute(policy.end);
  return start<end?current>=start&&current<end:current>=start||current<end;
}

export function deliveryState({delivered,transient,permanent}) {
  if(transient) return 'pending';
  if(delivered>0) return 'sent';
  return permanent ? 'failed' : 'pending';
}

const LEASE_MS=5*60*1000;

export async function dispatchDue(db,config,now=Date.now(),sender=sendPush) {
  // A preview-only allowlist prevents a temporary cron from processing unrelated reminders.
  const onlyId=config.onlyReminderId;
  if(onlyId!==undefined && !/^[A-Za-z0-9_-]{1,80}$/.test(onlyId)) throw new Error('invalid reminder allowlist');
  // Check all states before any write, including reminders not yet due.
  let previewUserId;
  if(onlyId) {
    const matches=await db.prepare('SELECT user_id FROM push_reminders WHERE id=? LIMIT 2').bind(onlyId).all();
    if((matches.results||[]).length>1) throw new Error('ambiguous preview reminder');
    previewUserId=matches.results?.[0]?.user_id;
    if(!previewUserId) return {sent:0,failed:0,skipped:0};
  }
  const filter=onlyId ? ' AND id=? AND user_id=?' : '';
  const args=onlyId ? [now,onlyId,previewUserId] : [now];
  // A bounded batch avoids unbounded work on the free tier.
  await db.prepare(`UPDATE push_reminders SET state=CASE WHEN attempts>=3 THEN 'failed' ELSE 'pending' END,
    lease_until=NULL,updated_at=? WHERE state='claimed' AND lease_until<?${filter}`).bind(now,...args).run();
  const due=await db.prepare(`SELECT id,user_id,payload FROM push_reminders
    WHERE state='pending' AND due_at<=? AND attempts<3${filter} ORDER BY due_at LIMIT 10`).bind(...args).all();
  if(onlyId && (due.results||[]).length>1) throw new Error('ambiguous preview reminder');
  const summary={found:(due.results||[]).length,sent:0,failed:0,skipped:0,subscriptions:0,providerAccepted:0,providerRejected:0};
  for(const item of due.results||[]) {
    const claim=await db.prepare(`UPDATE push_reminders SET state='claimed',attempts=attempts+1,
      lease_until=?,updated_at=? WHERE id=? AND user_id=? AND state='pending'`).bind(now+LEASE_MS,now,item.id,item.user_id).run();
    if(claim.meta.changes!==1){summary.skipped++;continue;}
    let transient=false, permanent=false, delivered=0;
    try {
      const payload=JSON.parse(item.payload);
      if(!payload || typeof payload!=='object' || Array.isArray(payload)) throw new Error('invalid reminder payload');
      payload.id=item.id;
      const maxAge=payload.quiet?.kind==='summary'?86400000:payload.quiet?.kind==='habit'?43200000:3600000;
      if(payload.quiet&&now-payload.quiet.originalDue>maxAge) {
        await db.prepare("UPDATE push_reminders SET state='cancelled',lease_until=NULL,updated_at=? WHERE id=? AND user_id=? AND state='claimed' AND lease_until=?").bind(now,item.id,item.user_id,now+LEASE_MS).run();
        summary.skipped++;continue;
      }
      if(quietAt(payload.quiet,now)) {
        const limit=payload.quiet.kind==='summary'?86400000:payload.quiet.kind==='habit'?43200000:3600000;
        let next=now;
        while(quietAt(payload.quiet,next)&&next-now<=limit)next+=60000;
        const expired=next-now>limit;
        await db.prepare("UPDATE push_reminders SET state=?,attempts=attempts-1,lease_until=NULL,due_at=?,updated_at=? WHERE id=? AND user_id=? AND state='claimed' AND lease_until=?").bind(expired?'cancelled':'pending',expired?now:next,now,item.id,item.user_id,now+LEASE_MS).run();
        summary.skipped++;continue;
      }
      const subscriptions=await db.prepare('SELECT endpoint,p256dh,auth FROM push_subscriptions WHERE user_id=? ORDER BY created_at DESC LIMIT 20').bind(item.user_id).all();
      summary.subscriptions+=(subscriptions.results||[]).length;
      const receipts=await db.prepare('SELECT endpoint FROM push_deliveries WHERE user_id=? AND reminder_id=?').bind(item.user_id,item.id).all();
      const completed=new Set((receipts.results||[]).map(r=>r.endpoint));
      delivered=completed.size;
      if(!subscriptions.results?.length && !delivered) transient=true;
      for(const sub of subscriptions.results||[]) {
        if(completed.has(sub.endpoint)) continue;
        // Cancellation may race a claimed batch; never start another send after cancellation.
        const active=await db.prepare("SELECT id FROM push_reminders WHERE id=? AND user_id=? AND state='claimed' AND lease_until=?").bind(item.id,item.user_id,now+LEASE_MS).first();
        if(!active) break;
        if(!allowedEndpoint(sub.endpoint)) { permanent=true; continue; }
        try {
          const result=await sender(sub,payload,config);
          if(result.ok) summary.providerAccepted++;
          else summary.providerRejected++;
          if(result.expired) {
            await db.prepare('DELETE FROM push_subscriptions WHERE endpoint=? AND user_id=?').bind(sub.endpoint,item.user_id).run();
          } else if(result.ok) {
            await db.prepare('INSERT OR IGNORE INTO push_deliveries(user_id,reminder_id,endpoint,delivered_at) VALUES(?,?,?,?)')
              .bind(item.user_id,item.id,sub.endpoint,now).run();
            delivered++;
          } else {
            if(result.status===408 || result.status===429 || result.status>=500 || !Number.isInteger(result.status)) transient=true;
            else permanent=true;
          }
        } catch {transient=true;}
      }
      if(!delivered && !transient) permanent=true;
    } catch {transient=true;}
    const nextState=deliveryState({delivered,transient,permanent});
    await db.prepare(`UPDATE push_reminders SET state=CASE WHEN ?='pending' AND attempts>=3 THEN 'failed' ELSE ? END,lease_until=NULL,due_at=CASE WHEN ?='pending' THEN ? ELSE due_at END,updated_at=?
      WHERE id=? AND user_id=? AND state='claimed' AND lease_until=?`).bind(nextState,nextState,nextState,now+300000,now,item.id,item.user_id,now+LEASE_MS).run();
    if(nextState==='sent') summary.sent++; else summary.failed++;
  }
  return summary;
}


export async function sendTestPush(db,uid,config,sender=sendPush) {
  const subscription=await db.prepare('SELECT endpoint,p256dh,auth FROM push_subscriptions WHERE user_id=? ORDER BY created_at DESC LIMIT 1').bind(uid).first();
  if(!subscription) return {ok:false,reason:'no_subscription'};
  if(!allowedEndpoint(subscription.endpoint)) return {ok:false,reason:'invalid_subscription'};
  const payload={id:'push-test',title:'Rumbo · Prueba real',body:'¡Funciona! Este aviso ha llegado desde el servidor, incluso con Rumbo en segundo plano.',url:'/#hoy'};
  try {
    const result=await sender(subscription,payload,config);
    if(result.expired) {
      await db.prepare('DELETE FROM push_subscriptions WHERE endpoint=? AND user_id=?').bind(subscription.endpoint,uid).run();
      return {ok:false,reason:'subscription_expired',status:result.status};
    }
    return result.ok?{ok:true,status:result.status}:{ok:false,reason:'provider_rejected',status:result.status};
  } catch(error) {
    return {ok:false,reason:'sender_error',detail:String(error?.message||error).slice(0,240)};
  }
}
