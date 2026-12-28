const token=process.env.CLOUDFLARE_API_TOKEN;
const account=process.env.CLOUDFLARE_ACCOUNT_ID;
const database=process.env.PUSH_PREVIEW_D1_ID;
const id=process.env.TEST_ID;
const mode=process.env.PREVIEW_CHECK_MODE;
if(!token||!account||!database||!id||!['before','after'].includes(mode)) throw new Error('Missing preview diagnostic configuration');
const endpoint=`https://api.cloudflare.com/client/v4/accounts/${account}/d1/database/${database}/query`;
const sql=`SELECT r.id,r.state,r.due_at,r.attempts,
 (SELECT COUNT(*) FROM push_subscriptions s WHERE s.user_id=r.user_id) AS subscriptions,
 (SELECT COUNT(*) FROM push_deliveries d WHERE d.user_id=r.user_id AND d.reminder_id=r.id) AS deliveries
 FROM push_reminders r WHERE r.id=? LIMIT 1`;
const response=await fetch(endpoint,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({sql,params:[id]})});
if(!response.ok) throw new Error(`D1 diagnostics HTTP ${response.status}`);
const payload=await response.json();
if(!payload.success) throw new Error('D1 diagnostics query failed');
const row=payload.result?.[0]?.results?.[0];
if(!row) throw new Error(`Reminder ${id} is not present in preview D1; schedule it in Rumbo before activating cron`);
const snapshot={id:row.id,state:row.state,dueAt:row.due_at,attempts:row.attempts,subscriptions:row.subscriptions,deliveries:row.deliveries};
console.log(JSON.stringify(snapshot));
if(mode==='before'){
 const now=Date.now();
 if(row.state!=='pending') throw new Error(`Reminder must be pending before cron; got ${row.state}`);
 if(Number(row.subscriptions)<1) throw new Error('No push subscription exists for the reminder owner');
 if(Number(row.due_at)<now-60000||Number(row.due_at)>now+180000) throw new Error('Reminder is not due within the next three minutes; reschedule the preview push');
}else{
 if(row.state!=='sent'||Number(row.deliveries)<1) throw new Error(`Delivery not confirmed in D1: state=${row.state}, deliveries=${row.deliveries}`);
}
