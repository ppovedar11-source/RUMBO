import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseReminder} from '../workers/push/src/reminders.mjs';
import {allowedEndpoint} from '../workers/push/src/subscriptions.mjs';
const now=1700000000000;
const valid={id:'task_1',kind:'agenda',dueAt:now+1000,body:'Reunión',url:'/#hoy'};
test('accepts a bounded reminder and preserves its route',()=>{
 const r=parseReminder(valid,now);
 assert.equal(JSON.parse(r.payload).url,'/#hoy');
});
test('rejects unsafe routes and oversized or stale reminders',()=>{
 for(const patch of [{url:'//evil.test'},{url:'/\\evil'},{body:'x'.repeat(241)},{dueAt:now-120000},{kind:'other'}])
  assert.equal(parseReminder({...valid,...patch},now),null);
});
test('only trusted browser push services may receive outbound requests',()=>{
 assert.equal(allowedEndpoint('https://fcm.googleapis.com/fcm/send/abc'),true);
 assert.equal(allowedEndpoint('https://web.push.apple.com/Qabc'),true);
 for(const u of ['https://evil.test/push','https://fcm.googleapis.com.evil.test/x','https://fcm.googleapis.com:444/x','http://fcm.googleapis.com/x'])
  assert.equal(allowedEndpoint(u),false);
});

// Personalized quiet-hour policy: half-open intervals and midnight rollover.
test('quiet hours respect midnight and independent user time zones', async()=>{
 const {quietAt}=await import('../workers/push/src/dispatch.mjs');
 const madrid={start:'22:00',end:'08:00',timeZone:'Europe/Madrid'};
 const utc={start:'02:00',end:'06:00',timeZone:'UTC'};
 assert.equal(quietAt(madrid,Date.parse('2026-12-28T22:30:00Z')),true);
 assert.equal(quietAt(madrid,Date.parse('2026-12-28T07:00:00Z')),false);
 assert.equal(quietAt(utc,Date.parse('2026-12-28T03:00:00Z')),true);
 assert.equal(quietAt(utc,Date.parse('2026-12-28T06:00:00Z')),false);
 assert.equal(quietAt({...utc,start:'',end:''},Date.now()),false);
});

test('onboarding exposes optional quiet-hour choices and saves them for both start paths', async()=>{ const html=await readFile(new URL('../docs/index.html',import.meta.url),'utf8'); assert.match(html,/w-quiet-start/); assert.match(html,/w-quiet-end/); assert.match(html,/applyOnboardingQuiet\(\)/); });

test('accepts valid personalized quiet hours and rejects invalid time zones',()=>{
 const quiet={start:'22:00',end:'08:00',timeZone:'Europe/Madrid'};
 const r=parseReminder({...valid,quiet},now);
 assert.deepEqual(JSON.parse(r.payload).quiet,{...quiet,originalDue:valid.dueAt,kind:valid.kind});
 assert.equal(parseReminder({...valid,quiet:{...quiet,start:'25:00'}},now),null);
 assert.equal(parseReminder({...valid,quiet:{...quiet,timeZone:'Not/AZone'}},now),null);
});

test('partial quiet settings disable silence without creating a partial policy',()=>{
 for(const pair of [{start:'22:00',end:''},{start:'',end:'08:00'},{start:'',end:''}]){
  const item=parseReminder({...valid,quiet:{...pair,timeZone:'Europe/Madrid'}},now);
  assert.ok(item);
  const q=JSON.parse(item.payload).quiet;
  assert.equal(q.start,''); assert.equal(q.end,'');
 }
 assert.equal(parseReminder({...valid,quiet:{start:'',end:'08:00',timeZone:''}},now),null);
});

test('isolated preview test is scheduled close enough to overlap the temporary cron',async()=>{
 const html=await readFile(new URL('../docs/index.html',import.meta.url),'utf8');
 const start=html.indexOf('schedulePreviewPush:async()=>');
 const end=html.indexOf('testPush:async()=>',start);
 assert.ok(start>=0&&end>start,'Expected isolated preview test action');
 const action=html.slice(start,end);
 assert.match(action,/due\.setTime\(now\.getTime\(\)\+120000\)/);
 assert.doesNotMatch(action,/now\.getHours\(\)<8/);
});

test('partial delivery succeeds unless another device has a transient failure',async()=>{
 const {deliveryState}=await import('../workers/push/src/dispatch.mjs');
 assert.equal(deliveryState({delivered:1,permanent:true,transient:false}),'sent');
 assert.equal(deliveryState({delivered:1,permanent:false,transient:true}),'pending');
 assert.equal(deliveryState({delivered:0,permanent:true,transient:false}),'failed');
 assert.equal(deliveryState({delivered:0,permanent:false,transient:true}),'pending');
 assert.equal(deliveryState({delivered:2,permanent:false,transient:false}),'sent');
});

function fakeDispatchDb(devices=['https://fcm.googleapis.com/a','https://fcm.googleapis.com/b']) {
 const item={id:'r',user_id:'u',payload:'{}',state:'pending',attempts:0};
 const receipts=new Set(), subs=new Set(devices);
 return {item,receipts,subs,prepare(sql){return {bind(...args){return {
  async all(){
   if(sql.includes('SELECT user_id FROM'))return {results:[{user_id:'u'}]};
   if(sql.includes('SELECT id,user_id,payload'))return {results:item.state==='pending'&&item.attempts<3?[{...item}]:[]};
   if(sql.includes('FROM push_subscriptions'))return {results:[...subs].map(endpoint=>({endpoint}))};
   if(sql.includes('SELECT endpoint FROM push_deliveries'))return {results:[...receipts].map(endpoint=>({endpoint}))};
   throw Error(sql);
  },
  async first(){return item.state==='claimed'&&item.lease===args[2]?{id:item.id}:null;},
  async run(){
   if(sql.includes("SET state=CASE WHEN attempts>=3"))return {meta:{changes:0}};
   if(sql.includes("SET state='claimed'")){
    if(item.state!=='pending')return {meta:{changes:0}};
    item.state='claimed';item.attempts++;item.lease=args[0];return {meta:{changes:1}};
   }
   if(sql.includes('DELETE FROM push_subscriptions')){subs.delete(args[0]);return {meta:{changes:1}};}
   if(sql.includes('INSERT OR IGNORE INTO push_deliveries')){receipts.add(args[2]);return {meta:{changes:1}};}
   if(sql.includes("SET state=CASE WHEN ?='pending'")){
    if(item.state==='claimed'&&item.lease===args[7])item.state=args[0]==='pending'&&item.attempts>=3?'failed':args[1];
    return {meta:{changes:1}};
   }
   throw Error(sql);
  }
 };}};}};
}

test('dispatch retries only missing devices after transient failure',async()=>{
 const {dispatchDue}=await import('../workers/push/src/dispatch.mjs');
 const db=fakeDispatchDb(),calls=[];
 const sender=async sub=>{calls.push(sub.endpoint);return sub.endpoint==='https://fcm.googleapis.com/b'&&calls.filter(x=>x==='https://fcm.googleapis.com/b').length===1?{status:503}:{ok:true,status:201};};
 await dispatchDue(db,{},1000,sender);
 assert.equal(db.item.state,'pending');
 assert.deepEqual([...db.receipts],['https://fcm.googleapis.com/a']);
 await dispatchDue(db,{},301000,sender);
 assert.equal(db.item.state,'sent');
 assert.deepEqual(calls,['https://fcm.googleapis.com/a','https://fcm.googleapis.com/b','https://fcm.googleapis.com/b']);
});

test('concurrent dispatchers claim once and never send twice',async()=>{
 const {dispatchDue}=await import('../workers/push/src/dispatch.mjs');
 const db=fakeDispatchDb(['https://fcm.googleapis.com/a']),calls=[];
 const sender=async sub=>{calls.push(sub.endpoint);await Promise.resolve();return {ok:true,status:201};};
 await Promise.all([dispatchDue(db,{},1000,sender),dispatchDue(db,{},1000,sender)]);
 assert.deepEqual(calls,['https://fcm.googleapis.com/a']);assert.equal(db.item.state,'sent');
});

test('expired subscriptions are removed and do not invalidate another accepted delivery',async()=>{
 const {dispatchDue}=await import('../workers/push/src/dispatch.mjs');
 const db=fakeDispatchDb();
 await dispatchDue(db,{},1000,async sub=>sub.endpoint==='https://fcm.googleapis.com/a'?{ok:true,status:201}:{expired:true,status:410});
 assert.equal(db.item.state,'sent');assert.deepEqual([...db.subs],['https://fcm.googleapis.com/a']);
});

test('permanent rejection on one device does not override successful delivery',async()=>{
 const {dispatchDue}=await import('../workers/push/src/dispatch.mjs');
 const db=fakeDispatchDb();
 await dispatchDue(db,{},1000,async sub=>sub.endpoint==='https://fcm.googleapis.com/a'?{ok:true,status:201}:{status:400});
 assert.equal(db.item.state,'sent');assert.deepEqual([...db.receipts],['https://fcm.googleapis.com/a']);
});

test('three transient failures exhaust the retry budget',async()=>{
 const {dispatchDue}=await import('../workers/push/src/dispatch.mjs');
 const db=fakeDispatchDb(['https://fcm.googleapis.com/a']);
 for(const now of [1000,301000,601000])await dispatchDue(db,{},now,async()=>({status:503}));
 assert.equal(db.item.state,'failed');assert.equal(db.item.attempts,3);
});

test('dispatch never sends to an untrusted endpoint from storage',async()=>{
 const {dispatchDue}=await import('../workers/push/src/dispatch.mjs');
 const db=fakeDispatchDb(['https://evil.example/push']);let calls=0;
 await dispatchDue(db,{},1000,async()=>{calls++;return {ok:true,status:201};});
 assert.equal(calls,0);assert.equal(db.item.state,'failed');
});

test('missing devices retry while exclusively expired devices terminate cleanly',async()=>{
 const {dispatchDue}=await import('../workers/push/src/dispatch.mjs');
 const missing=fakeDispatchDb([]);await dispatchDue(missing,{},1000,async()=>{throw Error('must not send');});
 assert.equal(missing.item.state,'pending');
 const expired=fakeDispatchDb(['https://fcm.googleapis.com/a']);
 await dispatchDue(expired,{},1000,async()=>({expired:true,status:410}));
 assert.equal(expired.item.state,'failed');assert.equal(expired.subs.size,0);
});

test('cancelling a claimed reminder invalidates its lease and prevents remaining sends',async()=>{
 const {dispatchDue}=await import('../workers/push/src/dispatch.mjs');
 const {cancelReminder}=await import('../workers/push/src/reminders.mjs');
 const db=fakeDispatchDb(), original=db.prepare.bind(db), calls=[];
 db.prepare=sql=>{const stmt=original(sql);if(!sql.includes("state IN ('pending','claimed')"))return stmt;return {bind(){return {async run(){db.item.state='cancelled';db.item.lease=null;return {success:true,meta:{changes:1}};}};}};};
 await dispatchDue(db,{},1000,async sub=>{calls.push(sub.endpoint);await cancelReminder(db,'u','r',1001);return {ok:true,status:201};});
 assert.equal(db.item.state,'cancelled');
 assert.deepEqual(calls,['https://fcm.googleapis.com/a']);
});

test('service worker suppresses concurrent and restarted duplicate displays, but retries failed displays',async()=>{
 const vm=await import('node:vm');
 const source=await readFile(new URL('../docs/sw.js',import.meta.url),'utf8');
 const entries=new Map(), listeners={};let displays=0,fail=false;
 const cache={
  async keys(){return [...entries.keys()].map(x=>new Request(x));},
  async match(k){return entries.get(k.url)?.clone();},
  async delete(k){return entries.delete(k.url);},
  async put(k,v){entries.set(k.url,v.clone());}
 };
 function worker(){
  const local={};
  const self={location:{origin:'https://example.test'},registration:{scope:'https://example.test/app/',async showNotification(){displays++;if(fail)throw Error('display failed');}},addEventListener(name,fn){local[name]=fn;}};
  vm.runInNewContext(source,{self,caches:{open:async()=>cache},URL,Request,Response,Date,encodeURIComponent,Promise});
  return local.push;
 }
 function push(handler,id){let promise;handler({data:{json:()=>({id,title:'Test'})},waitUntil(p){promise=p;}});return promise;}
 const a=worker();
 await Promise.all([push(a,'reminder_1'),push(a,'reminder_1')]);
 assert.equal(displays,1);
 await push(worker(),'reminder_1');assert.equal(displays,1);
 await push(a,'reminder_2');assert.equal(displays,2);
 await push(a,'push-test');await push(a,'push-test');assert.equal(displays,4);
 fail=true;await assert.rejects(push(a,'reminder_3'));fail=false;
 await push(worker(),'reminder_3');assert.equal(displays,6);
 for(const key of entries.keys())entries.set(key,new Response('',{headers:{'X-Rumbo-Expires':'1'}}));
 await push(worker(),'reminder_1');assert.equal(displays,7);
});
