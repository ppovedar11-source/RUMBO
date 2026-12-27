import test from 'node:test';
import assert from 'node:assert/strict';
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
