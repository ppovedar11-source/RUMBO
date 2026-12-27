import test from 'node:test';
import assert from 'node:assert/strict';
import {enablePush,disablePush} from '../docs/push-client.mjs';
function setup(existing=false){
 globalThis.window={PushManager:function(){},Notification:function(){}};
 globalThis.Notification={permission:'granted'};
 let calls=0;
 const sub={endpoint:'https://push.example/device',toJSON(){return {endpoint:this.endpoint}},async unsubscribe(){calls++;return true}};
 const registration={pushManager:{async getSubscription(){return existing?sub:null},async subscribe(){return sub}}};
 const auth={currentUser:{async getIdToken(){return 'token'}}};
 return {sub,registration,auth,endpoint:'https://worker.example',publicKey:'BA',calls:()=>calls};
}
test('failed registration rolls back only new subscription',async()=>{
 globalThis.fetch=async()=>new Response(null,{status:503});
 const a=setup();await assert.rejects(enablePush(a),/registration_failed/);assert.equal(a.calls(),1);
 const b=setup(true);await assert.rejects(enablePush(b),/registration_failed/);assert.equal(b.calls(),0);
});
test('successful registration uses bearer token',async()=>{
 let headers;globalThis.fetch=async(u,i)=>{headers=i.headers;return new Response('{}')};
 const a=setup();assert.equal(await enablePush(a),a.sub);assert.equal(headers.Authorization,'Bearer token');assert.equal(a.calls(),0);
});
test('failed removal preserves local subscription',async()=>{
 globalThis.fetch=async()=>new Response(null,{status:503});
 const a=setup(true);await assert.rejects(disablePush(a),/removal_failed/);assert.equal(a.calls(),0);
});
