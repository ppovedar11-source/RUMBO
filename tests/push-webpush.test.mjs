import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { encryptPush, vapidToken, sendPush, pushTopic } from '../workers/push/src/webpush.mjs';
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
    calls++;assert.equal(options.redirect,'manual');assert.equal(options.headers['Content-Encoding'],'aes128gcm');return new Response(null,{status:410});
  });
  assert.equal(calls,1);assert.equal(result.expired,true);
});

test('recipient decrypts encrypted payload using RFC 8291 derivation',async()=>{
  const receiver=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const pub=new Uint8Array(await crypto.subtle.exportKey('raw',receiver.publicKey));
  const auth=crypto.getRandomValues(new Uint8Array(16));
  const record=await encryptPush({p256dh:b64(pub),auth:b64(auth)},'{"title":"Rumbo"}');
  const salt=record.slice(0,16), sender=record.slice(21,86), ciphertext=record.slice(86);
  const remote=await crypto.subtle.importKey('raw',sender,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const secret=await crypto.subtle.deriveBits({name:'ECDH',public:remote},receiver.privateKey,256);
  const enc=s=>new TextEncoder().encode(s);
  const join=(...parts)=>Buffer.concat(parts.map(p=>Buffer.from(p)));
  const hkdf=async(ikm,salt,info,n)=>{
    const key=await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']);
    return crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},key,n*8);
  };
  const ikm=await hkdf(secret,auth,join(enc('WebPush: info\0'),pub,sender),32);
  const cek=await hkdf(ikm,salt,enc('Content-Encoding: aes128gcm\0'),16);
  const nonce=await hkdf(ikm,salt,enc('Content-Encoding: nonce\0'),12);
  const key=await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['decrypt']);
  const plaintext=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:nonce},key,ciphertext));
  assert.equal(plaintext.at(-1),2);
  assert.equal(new TextDecoder().decode(plaintext.slice(0,-1)),'{"title":"Rumbo"}');
});

test('reminder retries reuse a safe subscription-scoped topic',async()=>{
  const id='ceo-preview-6e8f4c2b-9a7d-4c3a-b8e1-2f5d6a7c9b31';
  const topic=await pushTopic(id);
  assert.match(topic,/^[A-Za-z0-9_-]{32}$/);
  assert.equal(await pushTopic(id),topic);
  assert.notEqual(await pushTopic(id+'x'),topic);
  assert.equal(await pushTopic('../invalid'),null);
  const receiver=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const p256dh=b64(await crypto.subtle.exportKey('raw',receiver.publicKey));
  const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const jwk=await crypto.subtle.exportKey('jwk',pair.privateKey);
  const config={publicKey:b64(await crypto.subtle.exportKey('raw',pair.publicKey)),privateKey:jwk.d,subject:'mailto:test@example.test'};
  const sub={endpoint:'https://push.example.test/device',p256dh,auth:b64(crypto.getRandomValues(new Uint8Array(16)))};
  const topics=[];
  const fetcher=async(_,options)=>{topics.push(options.headers.Topic);return new Response(null,{status:201});};
  await sendPush(sub,{id,title:'Rumbo'},config,fetcher);
  await sendPush(sub,{id,title:'Rumbo'},config,fetcher);
  assert.deepEqual(topics,[topic,topic]);
});
