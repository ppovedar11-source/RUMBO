import { authenticate } from './auth.mjs';
import { registerSubscription, removeSubscription, allowedEndpoint } from './subscriptions.mjs';
import { scheduleReminder, cancelReminder } from './reminders.mjs';
import { dispatchDue, sendTestPush } from './dispatch.mjs';

const reply = (data,status=200) => Response.json(data,{status});

export default {
  async fetch(request,env,ctx) {
    const origin=request.headers.get('Origin');
    if (!origin || origin!==env.APP_ORIGIN) return reply({error:'forbidden',reason:'origin'},403);
    const headers={'Access-Control-Allow-Origin':origin,'Vary':'Origin'};
    const respond=(data,status=200)=>{
      const r=reply(data,status); for(const [k,v] of Object.entries(headers)) r.headers.set(k,v); return r;
    };
    if(request.method==='OPTIONS') {
      return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'POST, DELETE','Access-Control-Allow-Headers':'Authorization, Content-Type'}});
    }
    const url=new URL(request.url);
    if(url.pathname==='/_preview/diagnostics') {
      const expected=env.PREVIEW_DIAGNOSTICS_TOKEN;
      const expires=Number(env.PREVIEW_CRON_EXPIRES_AT);
      if(env.ALLOW_TEST_PUSH!=='true') return respond({error:'forbidden',reason:'preview_disabled'},403);
      if(!expected) return respond({error:'diagnostics_secret_missing'},503);
      if(request.headers.get('Authorization')!==`Bearer ${expected}`) return respond({error:'forbidden',reason:'diagnostics_token'},403);
      if(!Number.isSafeInteger(expires) || expires<=Date.now()) return respond({error:'diagnostics_expired'},410);
      if(request.method!=='POST') return respond({error:'method'},405);
      const row=await env.DB.prepare(`SELECT r.id,r.state,r.due_at,r.attempts,
        (SELECT COUNT(*) FROM push_subscriptions s WHERE s.user_id=r.user_id) AS subscriptions,
        (SELECT COUNT(*) FROM push_deliveries d WHERE d.user_id=r.user_id AND d.reminder_id=r.id) AS deliveries
        FROM push_reminders r WHERE r.id=? LIMIT 1`).bind(env.PREVIEW_REMINDER_ID).first();
      if(!row) return respond({error:'not_found'},404);
      return respond({ok:true,reminder:row});
    }
    if(url.pathname==='/_preview/dispatch') {
      const expected=env.PREVIEW_DIAGNOSTICS_TOKEN;
      const expires=Number(env.PREVIEW_CRON_EXPIRES_AT);
      if(env.ALLOW_TEST_PUSH!=='true') return respond({error:'forbidden',reason:'preview_disabled'},403);
      if(!expected) return respond({error:'diagnostics_secret_missing'},503);
      if(request.headers.get('Authorization')!==`Bearer ${expected}`) return respond({error:'forbidden',reason:'diagnostics_token'},403);
      if(!Number.isSafeInteger(expires) || expires<=Date.now()) return respond({error:'diagnostics_expired'},410);
      if(request.method!=='POST') return respond({error:'method'},405);
      const config={privateKey:env.VAPID_PRIVATE_KEY,publicKey:env.VAPID_PUBLIC_KEY,subject:env.VAPID_SUBJECT,onlyReminderId:env.PREVIEW_REMINDER_ID};
      if(!config.privateKey || !config.publicKey || !config.subject) return respond({error:'push_configuration_missing'},503);
      const summary=await dispatchDue(env.DB,config);
      return respond({ok:true,summary});
    }
    if(!['/v1/subscription','/v1/reminder','/v1/test-send'].includes(url.pathname)) return respond({error:'not_found'},404);
    if(!['POST','DELETE'].includes(request.method)) return respond({error:'method'},405);
    if(!env.DB || !env.FIREBASE_PROJECT_ID) return respond({error:'unavailable'},503);
    const uid=await authenticate(request,env.FIREBASE_PROJECT_ID);
    if(!uid) return respond({error:'unauthorized'},401);
    if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return respond({error:'content_type'},415);
    if(Number(request.headers.get('Content-Length')||0)>4096) return respond({error:'too_large'},413);
    let value;
    try {
      const reader=request.body?.getReader();
      if(!reader) return respond({error:'invalid_json'},400);
      const chunks=[]; let size=0;
      while(true) {
        const {done,value}=await reader.read();
        if(done) break;
        size+=value.byteLength;
        if(size>4096) { await reader.cancel(); return respond({error:'too_large'},413); }
        chunks.push(value);
      }
      const bytes=new Uint8Array(size); let offset=0;
      for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
      value=JSON.parse(new TextDecoder().decode(bytes));
    } catch { return respond({error:'invalid_json'},400); }
    if(url.pathname==='/v1/test-send') {
      if(request.method!=='POST' || env.ALLOW_TEST_PUSH!=='true') return respond({error:'not_found'},404);
      if(!env.VAPID_PRIVATE_KEY || !env.VAPID_PUBLIC_KEY || !env.VAPID_SUBJECT) return respond({error:'unavailable'},503);
      const result=await sendTestPush(env.DB,uid,{privateKey:env.VAPID_PRIVATE_KEY,publicKey:env.VAPID_PUBLIC_KEY,subject:env.VAPID_SUBJECT});
      if(!result.ok) {
        console.error('Rumbo preview test push failed:',result.reason||'unknown',result.status||'',result.detail||'');
        return respond({error:'push_delivery_failed',reason:result.reason||'unknown',providerStatus:result.status||null,detail:result.detail||null},502);
      }
      return respond({ok:true,providerAccepted:true,providerStatus:result.status},200);
    }
    if(url.pathname==='/v1/reminder') {
      const ok=request.method==='POST' ? await scheduleReminder(env.DB,uid,value) : await cancelReminder(env.DB,uid,value?.id);
      return ok ? respond({ok:true}) : respond({error:'invalid_or_duplicate_reminder'},400);
    }
    if(request.method==='POST') {
      const ok=await registerSubscription(env.DB,uid,value);
      return ok ? respond({ok:true}) : respond({error:'invalid_or_conflicting_subscription'},400);
    }
    if(!allowedEndpoint(value?.endpoint)) return respond({error:'invalid_endpoint'},400);
    if(!await removeSubscription(env.DB,uid,value.endpoint)) return respond({error:'storage_error'},503);
    return respond({ok:true});
  },
  async scheduled(controller,env) {
    if(!env.DB || !env.VAPID_PRIVATE_KEY || !env.VAPID_PUBLIC_KEY || !env.VAPID_SUBJECT) throw new Error('push configuration missing');
    if(env.ALLOW_TEST_PUSH==='true' && !env.PREVIEW_REMINDER_ID) throw new Error('preview reminder allowlist missing');
    if(env.ALLOW_TEST_PUSH==='true') {
      const expires=Number(env.PREVIEW_CRON_EXPIRES_AT);
      if(!Number.isSafeInteger(expires) || expires<=Date.now()) { console.log('preview_cron_skipped_expired'); return; }
    }
    const config={privateKey:env.VAPID_PRIVATE_KEY,publicKey:env.VAPID_PUBLIC_KEY,subject:env.VAPID_SUBJECT};
    if(env.ALLOW_TEST_PUSH==='true') config.onlyReminderId=env.PREVIEW_REMINDER_ID;
    try {
      const result=await dispatchDue(env.DB,config);
      if(env.ALLOW_TEST_PUSH==='true') console.log('preview_dispatch',JSON.stringify({reminderId:env.PREVIEW_REMINDER_ID,scheduledAt:controller?.scheduledTime||Date.now(),...result}));
      return result;
    } catch(error) {
      if(env.ALLOW_TEST_PUSH==='true') console.error('preview_dispatch_error',JSON.stringify({reminderId:env.PREVIEW_REMINDER_ID,message:error?.message||'unknown'}));
      throw error;
    }
  }
};
