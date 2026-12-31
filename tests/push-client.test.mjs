import test from 'node:test';
import assert from 'node:assert/strict';
import {enablePush,disablePush,schedulePushReminder,cancelPushReminder} from '../docs/push-client.mjs';
function setup(existing=false){
 globalThis.window={PushManager:function(){},Notification:function(){}};
 globalThis.Notification={permission:'granted'};
 let calls=0;
 const sub={endpoint:'https://push.example/device',options:{applicationServerKey:Uint8Array.from([4])},toJSON(){return {endpoint:this.endpoint}},async unsubscribe(){calls++;return true}};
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
test('stale VAPID subscription is removed and recreated with the new public key',async()=>{
 const a=setup(true);a.sub.options.applicationServerKey=Uint8Array.from([9]);
 const methods=[];globalThis.fetch=async(u,i)=>{methods.push(i.method);return new Response('{}')};
 await enablePush(a);
 assert.deepEqual(methods,['DELETE','POST']);
 assert.equal(a.calls(),1);
});
test('failed stale-subscription cleanup preserves the existing subscription',async()=>{
 const a=setup(true);a.sub.options.applicationServerKey=Uint8Array.from([9]);
 globalThis.fetch=async()=>new Response(null,{status:503});
 await assert.rejects(enablePush(a),/registration_cleanup_failed/);
 assert.equal(a.calls(),0);
});
test('failed removal preserves local subscription',async()=>{
 globalThis.fetch=async()=>new Response(null,{status:503});
 const a=setup(true);await assert.rejects(disablePush(a),/removal_failed/);assert.equal(a.calls(),0);
});

test('reminder helpers send authenticated create and cancel requests',async()=>{
 const calls=[];globalThis.fetch=async(u,i)=>{calls.push({u,i});return new Response('{}')};
 const a=setup();const reminder={id:'r',kind:'agenda',dueAt:123,body:'hola'};
 await schedulePushReminder(a,reminder);await cancelPushReminder(a,'r');
 assert.equal(calls[0].i.method,'POST');assert.equal(calls[1].i.method,'DELETE');
 assert.equal(calls[0].i.headers.Authorization,'Bearer token');
 assert.deepEqual(JSON.parse(calls[1].i.body),{id:'r'});
});

test('service worker replaces duplicate reminders and keeps distinct reminders separate',async()=>{
 const {readFile}=await import('node:fs/promises');
 const vm=await import('node:vm');
 const listeners={},shown=[];
 const scope='https://rumbo.example/app/';
 const self={location:{origin:'https://rumbo.example'},registration:{scope,async showNotification(title,options){shown.push({title,options});}},addEventListener(name,handler){listeners[name]=handler;}};
 vm.runInNewContext(await readFile(new URL('../docs/sw.js',import.meta.url),'utf8'),{self,URL});
 async function push(payload){let pending;listeners.push({data:{json:()=>payload},waitUntil(value){pending=value;}});await pending;}
 await push({id:'reminder-1',title:'Rumbo',url:'https://evil.example/'});
 await push({id:'reminder-1',title:'Rumbo',url:'/#hoy'});
 await push({id:'reminder-2',title:'Rumbo'});
 assert.equal(shown[0].options.tag,shown[1].options.tag);
 assert.notEqual(shown[1].options.tag,shown[2].options.tag);
 assert.equal(shown[0].options.data.url,new URL('./#hoy',scope).href);
 assert.equal(shown[1].options.data.url,new URL('./#hoy',scope).href);
});
