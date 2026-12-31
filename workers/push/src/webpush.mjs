const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const un64 = text => Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const concat = (...parts) => {const a=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;for(const p of parts){a.set(p,i);i+=p.length;}return a;};
const utf8 = s => new TextEncoder().encode(s);

async function hkdf(ikm,salt,info,length) {
  const key=await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},key,length*8));
}

export async function encryptPush(subscription,payload) {
  const receiver=un64(subscription.p256dh), auth=un64(subscription.auth);
  if(receiver.length!==65 || receiver[0]!==4 || auth.length!==16) throw new Error('invalid subscription');
  const ephemeral=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const sender=new Uint8Array(await crypto.subtle.exportKey('raw',ephemeral.publicKey));
  const remote=await crypto.subtle.importKey('raw',receiver,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const secret=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:remote},ephemeral.privateKey,256));
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const ikm=await hkdf(secret,auth,concat(utf8('WebPush: info\0'),receiver,sender),32);
  const cek=await hkdf(ikm,salt,utf8('Content-Encoding: aes128gcm\0'),16);
  const nonce=await hkdf(ikm,salt,utf8('Content-Encoding: nonce\0'),12);
  const data=concat(utf8(payload),new Uint8Array([2]));
  if(data.length>4079) throw new Error('payload too large');
  const key=await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']);
  const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},key,data));
  const rs=new Uint8Array([0,0,16,0]);
  return concat(salt,rs,new Uint8Array([sender.length]),sender,encrypted);
}

export async function vapidToken(endpoint,keys,subject,now=Math.floor(Date.now()/1000)) {
  const aud=new URL(endpoint).origin;
  if(!subject.startsWith('mailto:') && !subject.startsWith('https://')) throw new Error('invalid VAPID subject');
  const pub=un64(keys.publicKey);
  if(pub.length!==65 || pub[0]!==4) throw new Error('invalid VAPID public key');
  const key=await crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:b64(pub.slice(1,33)),y:b64(pub.slice(33)),d:keys.privateKey}, {name:'ECDSA',namedCurve:'P-256'},false,['sign']);
  const head=b64(utf8(JSON.stringify({typ:'JWT',alg:'ES256'})));
  const body=b64(utf8(JSON.stringify({aud,exp:now+43200,sub:subject})));
  const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,utf8(head+'.'+body));
  return head+'.'+body+'.'+b64(signature);
}

// Web Push Topic is subscription-scoped, base64url and at most 32 characters.
export async function pushTopic(id) {
  if(typeof id!=='string' || !/^[A-Za-z0-9_-]{1,80}$/.test(id)) return null;
  return b64(await crypto.subtle.digest('SHA-256',utf8('rumbo-reminder:'+id))).slice(0,32);
}

export async function sendPush(subscription,payload,config,fetcher=fetch) {
  const endpoint=new URL(subscription.endpoint);
  if(endpoint.protocol!=='https:' || endpoint.username || endpoint.password) throw new Error('invalid endpoint');
  const body=await encryptPush(subscription,JSON.stringify(payload));
  const token=await vapidToken(endpoint.href,config,config.subject);
  const topic=await pushTopic(payload?.id);
  const response=await fetcher(endpoint.href,{method:'POST',redirect:'manual',signal:AbortSignal.timeout(10000),headers:{
    Authorization:'vapid t='+token+', k='+config.publicKey,
    'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream','TTL':'300',
    ...(topic?{'Topic':topic}:{})
  },body});
  return {status:response.status,ok:response.ok,expired:response.status===404||response.status===410};
}
