import { authenticate } from './auth.mjs';
import { registerSubscription, removeSubscription } from './subscriptions.mjs';

const reply = (data,status=200) => Response.json(data,{status});
const endpointOk = value => {
  if (typeof value !== 'string' || value.length > 2048) return false;
  try { const u=new URL(value); return u.protocol==='https:' && !u.username && !u.password && !u.hash; }
  catch { return false; }
};

export default {
  async fetch(request,env) {
    const origin=request.headers.get('Origin');
    if (!origin || origin!==env.APP_ORIGIN) return reply({error:'forbidden'},403);
    const headers={'Access-Control-Allow-Origin':origin,'Vary':'Origin'};
    const respond=(data,status=200)=>{
      const r=reply(data,status); for(const [k,v] of Object.entries(headers)) r.headers.set(k,v); return r;
    };
    if(request.method==='OPTIONS') {
      return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'POST, DELETE','Access-Control-Allow-Headers':'Authorization, Content-Type'}});
    }
    const url=new URL(request.url);
    if(url.pathname!=='/v1/subscription') return respond({error:'not_found'},404);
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
    if(request.method==='POST') {
      const ok=await registerSubscription(env.DB,uid,value);
      return ok ? respond({ok:true}) : respond({error:'invalid_or_conflicting_subscription'},400);
    }
    if(!endpointOk(value?.endpoint)) return respond({error:'invalid_endpoint'},400);
    if(!await removeSubscription(env.DB,uid,value.endpoint)) return respond({error:'storage_error'},503);
    return respond({ok:true});
  }
};
