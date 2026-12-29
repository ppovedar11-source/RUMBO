const endpoint=process.env.PUSH_ENDPOINT;
const origin=process.env.PREVIEW_ORIGIN;
const token=process.env.PREVIEW_DIAGNOSTICS_TOKEN;
const id=process.env.TEST_ID;
const mode=process.env.PREVIEW_CHECK_MODE;
if(!endpoint||!origin||!token||!id||!['before','after','dispatch'].includes(mode)) throw new Error('Missing preview diagnostic configuration');
const response=await fetch(`${endpoint}/_preview/diagnostics`,{method:'POST',headers:{Origin:origin,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:'{}'});
if(!response.ok){const detail=await response.text();throw new Error(`Worker diagnostics HTTP ${response.status}: ${detail.slice(0,240)}`);}
const payload=await response.json();
if(!payload.ok||!payload.reminder) throw new Error('Worker diagnostics response was invalid');
const row=payload.reminder;
if(row.id!==id) throw new Error('Worker diagnostics returned a different reminder identifier');
const snapshot={id:row.id,state:row.state,dueAt:row.due_at,attempts:row.attempts,subscriptions:row.subscriptions,deliveries:row.deliveries};
console.log(JSON.stringify(snapshot));
if(mode==='before'){
 const now=Date.now();
 if(row.state!=='pending') throw new Error(`Reminder must be pending before cron; got ${row.state}`);
 if(Number(row.subscriptions)<1) throw new Error('No push subscription exists for the reminder owner');
 if(Number(row.due_at)<now-60000||Number(row.due_at)>now+180000) throw new Error('Reminder is not due within the next three minutes; reschedule the preview push');
}else if(mode==='dispatch'){
 if(row.state==='pending'){
  const sent=await fetch(`${endpoint}/_preview/dispatch`,{method:'POST',headers:{Origin:origin,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:'{}'});
  if(!sent.ok){const detail=await sent.text();throw new Error(`Preview dispatch HTTP ${sent.status}: ${detail.slice(0,240)}`);}
  console.log(JSON.stringify({fallbackDispatch:await sent.json()}));
 }else if(row.state!=='sent'){
  throw new Error(`Reminder cannot be dispatched from state=${row.state}`);
 }
}else{
 if(row.state!=='sent'||Number(row.deliveries)<1) throw new Error(`Delivery not confirmed in D1: state=${row.state}, deliveries=${row.deliveries}`);
}
