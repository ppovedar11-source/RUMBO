const kinds=new Set(['agenda','habit','summary']);
export function parseReminder(v,now=Date.now()) {
  if(!v || !/^[A-Za-z0-9_-]{1,80}$/.test(v.id) || !kinds.has(v.kind) ||
     !Number.isSafeInteger(v.dueAt) || v.dueAt<now-60000 || v.dueAt>now+90*86400000 ||
     typeof v.body!=='string' || !v.body.trim() || v.body.length>240 ||
     (v.title!==undefined && (typeof v.title!=='string' || v.title.length>80))) return null;
  let target='/';
  if(v.url!==undefined) {
    if(typeof v.url!=='string' || !v.url.startsWith('/') || v.url.startsWith('//') || v.url.includes('\\')) return null;
    target=v.url;
  }
  let quiet=null;
  if(v.quiet!==undefined) {
    const q=v.quiet;
    if(!q||typeof q.start!=='string'||typeof q.end!=='string'||!/^([01]\\d|2[0-3]):[0-5]\\d$/.test(q.start)||!/^([01]\\d|2[0-3]):[0-5]\\d$/.test(q.end)||typeof q.timeZone!=='string'||q.timeZone.length>80) {
      // Empty pairs explicitly disable silence.
      if(typeof q?.start!=='string'||typeof q?.end!=='string'||(q.start!==''&&!/^([01]\\d|2[0-3]):[0-5]\\d$/.test(q.start))||(q.end!==''&&!/^([01]\\d|2[0-3]):[0-5]\\d$/.test(q.end))||typeof q.timeZone!=='string'||q.timeZone.length>80) return null;
    }
    try { new Intl.DateTimeFormat('en',{timeZone:q.timeZone}).format(now); } catch {return null;}
    quiet={start:q.start,end:q.end,timeZone:q.timeZone,originalDue:v.dueAt,kind:v.kind};
  }
  return {id:v.id,kind:v.kind,dueAt:v.dueAt,payload:JSON.stringify({id:v.id,title:v.title||'Rumbo',body:v.body,url:target,quiet})};
}
export async function scheduleReminder(db,uid,v,now=Date.now()) {
  const item=parseReminder(v,now);
  if(!item) return false;
  const r=await db.prepare(`INSERT INTO push_reminders(id,user_id,kind,due_at,payload,state,attempts,created_at,updated_at)
    VALUES(?,?,?,?,?,'pending',0,?,?) ON CONFLICT(user_id,id) DO NOTHING`)
    .bind(item.id,uid,item.kind,item.dueAt,item.payload,now,now).run();
  if(!r.success) throw new Error('storage');
  if(r.meta.changes===1) return true;
  const existing=await db.prepare('SELECT kind,due_at,payload FROM push_reminders WHERE user_id=? AND id=?').bind(uid,item.id).first();
  return !!existing && existing.kind===item.kind && existing.due_at===item.dueAt && existing.payload===item.payload;
}
export async function cancelReminder(db,uid,id,now=Date.now()) {
  if(typeof id!=='string' || !/^[A-Za-z0-9_-]{1,80}$/.test(id)) return false;
  const r=await db.prepare("UPDATE push_reminders SET state='cancelled',updated_at=? WHERE id=? AND user_id=? AND state='pending'")
    .bind(now,id,uid).run();
  if(!r.success) throw new Error('storage');
  return true;
}
