import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSubscription, registerSubscription, removeSubscription } from '../workers/push/src/subscriptions.mjs';

const key = (n,first=0) => {
  const b=new Uint8Array(n); b[0]=first;
  return btoa(String.fromCharCode(...b)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
};
const valid = {endpoint:'https://fcm.googleapis.com/fcm/send/device',keys:{p256dh:key(65,4),auth:key(16)}};

test('accepts valid subscription',()=>assert.equal(parseSubscription(valid).endpoint,valid.endpoint));
test('rejects insecure or malformed subscriptions',()=>{
  assert.equal(parseSubscription({...valid,endpoint:'http://fcm.googleapis.com/fcm/send/device'}),null);
  assert.equal(parseSubscription({...valid,keys:{...valid.keys,auth:'x'}}),null);
});
test('upsert cannot change endpoint ownership',async()=>{
  let sql,bindings;
  const db={prepare(s){sql=s;return {bind(...b){bindings=b;return {run:async()=>({success:true,meta:{changes:0}})}}}}};
  assert.equal(await registerSubscription(db,'other-user',valid,123),false);
  assert.match(sql,/WHERE push_subscriptions.user_id=excluded.user_id/);
  assert.equal(bindings[1],'other-user');
});
test('unsubscribe is scoped to authenticated user',async()=>{
  let bindings;
  const db={prepare(s){assert.match(s,/endpoint=\? AND user_id=\?/);return {bind(...b){bindings=b;return {run:async()=>({success:true})}}}}};
  assert.equal(await removeSubscription(db,'owner',valid.endpoint),true);
  assert.deepEqual(bindings,[valid.endpoint,'owner']);
});
