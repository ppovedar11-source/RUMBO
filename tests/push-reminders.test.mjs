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
