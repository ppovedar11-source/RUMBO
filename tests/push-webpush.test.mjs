import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { encryptPush, vapidToken, sendPush } from '../workers/push/src/webpush.mjs';
globalThis.crypto ??= webcrypto;
const b64 = b=>Buffer.from(b).toString('base64url');

test('encrypts payload with fresh salt and ephemeral key',async()=>{
  const keys=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const pub=new Uint8Array(await crypto.subtle.exportKey('raw',keys.publicKey));
  const sub={p256dh:b64(pub),auth:b64(crypto.getRandomValues(new Uint8Array(16)))};
  const a=await encryptPush(sub,'hello'), b=await encryptPush(sub,'hello');
  assert.equal(a[20],65); assert.equal(a[16],0); assert.equal(a[18],16);
  assert.notDeepEqual(a,b); assert.ok(a.length>86);
});
test('VAPID JWT audience is endpoint origin and signature verifies',async()=>{
  const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const jwk=await crypto.subtle.exportKey('jwk',pair.privateKey);
  const pub=await crypto.subtle.exportKey('raw',pair.publicKey);
  const token=await vapidToken('https://push.example.test/device',{publicKey:b64(pub),privateKey:jwk.d},'mailto:test@example.test',1000);
  const [h,p,s]=token.split('.');
  assert.equal(JSON.parse(Buffer.from(p,'base64url')).aud,'https://push.example.test');
  assert.equal(JSON.parse(Buffer.from(p,'base64url')).exp,44200);
  assert.equal(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pair.publicKey,Buffer.from(s,'base64url'),Buffer.from(h+'.'+p)),true);
});
test('sender reports expired endpoint without retrying',async()=>{
  const receiver=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const pub=await crypto.subtle.exportKey('raw',receiver.publicKey);
  const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const jwk=await crypto.subtle.exportKey('jwk',pair.privateKey);
  const vapidPub=await crypto.subtle.exportKey('raw',pair.publicKey);
  let calls=0;
  const result=await sendPush({endpoint:'https://push.example.test/device',p256dh:b64(pub),auth:b64(crypto.getRandomValues(new Uint8Array(16)))},{title:'Rumbo'},{publicKey:b64(vapidPub),privateKey:jwk.d,subject:'mailto:test@example.test'},async(url,options)=>{
    calls++;assert.equal(options.headers['Content-Encoding'],'aes128gcm');return new Response(null,{status:410});
  });
  assert.equal(calls,1);assert.equal(result.expired,true);
});
