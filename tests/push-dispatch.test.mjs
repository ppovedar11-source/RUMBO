import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchDue} from '../workers/push/src/dispatch.mjs';
import {pushTopic} from '../workers/push/src/webpush.mjs';
function fixture(receipts=[], subs=[{endpoint:'https://fcm.googleapis.com/a'},{endpoint:'https://fcm.googleapis.com/b'}]) {
 const writes=[];
 const db={prepare(sql){return {bind(...args){return {
  async all(){
   if(sql.includes('FROM push_reminders')) return {results:[{id:'r',user_id:'u',payload:'{}'}]};
   if(sql.includes('FROM push_subscriptions')) return {results:subs};
   if(sql.includes('FROM push_deliveries')) return {results:receipts.map(endpoint=>({endpoint}))};
   throw Error(sql);
  },
  async first(){return {id:'r'};},
  async run(){writes.push({sql,args});return {success:true,meta:{changes:1}};}
 };}};}};
 return {db,writes};
}
test('successful device is not sent again; transient failure is retried',async()=>{
 const {db,writes}=fixture(['https://fcm.googleapis.com/a']); const calls=[];
 await dispatchDue(db,{},1000,async sub=>{calls.push(sub.endpoint);return {ok:false,status:503};});
 assert.deepEqual(calls,['https://fcm.googleapis.com/b']);
 const final=writes.at(-1);
 assert.equal(final.args[0],'pending');
 assert.equal(final.args[3],301000);
 assert.match(final.sql,/attempts>=3 THEN 'failed'/);
});
test('successful send writes receipt before finalizing reminder',async()=>{
 const {db,writes}=fixture([], [{endpoint:'https://fcm.googleapis.com/a'}]);
 await dispatchDue(db,{},1000,async()=>({ok:true,status:201}));
 assert.ok(writes.some(w=>w.sql.includes('INSERT OR IGNORE INTO push_deliveries')));
 assert.equal(writes.at(-1).args[0],'sent');
});
test('permanent failure is not retried',async()=>{
 const {db,writes}=fixture([], [{endpoint:'https://fcm.googleapis.com/a'}]);
 await dispatchDue(db,{},1000,async()=>({ok:false,status:403}));
 assert.equal(writes.at(-1).args[0],'failed');
});

test('preview allowlist scopes lease recovery and selection to one reminder',async()=>{
 const calls=[];
 const db={prepare(sql){return {bind(...args){calls.push({sql,args});return {async run(){return {success:true,meta:{changes:0}};},async all(){return {results:sql.includes('LIMIT 2')?[{user_id:'u'}]:[]};}};}};}};
 await dispatchDue(db,{onlyReminderId:'ceo-preview-test-20261228'},1000,async()=>{throw Error('must not send');});
 assert.equal(calls.length,3);
 assert.match(calls[0].sql,/WHERE id=\? LIMIT 2/);
 assert.deepEqual(calls[0].args,['ceo-preview-test-20261228']);
 assert.match(calls[1].sql,/AND id=\? AND user_id=\?/);
 assert.deepEqual(calls[1].args,[1000,1000,'ceo-preview-test-20261228','u']);
 assert.match(calls[2].sql,/AND id=\? AND user_id=\?/);
 assert.deepEqual(calls[2].args,[1000,'ceo-preview-test-20261228','u']);
 await assert.rejects(dispatchDue(db,{onlyReminderId:'invalid/id'},1000),/invalid reminder allowlist/);
});

test('ambiguous preview id aborts before any write or delivery',async()=>{
 let writes=0, sends=0;
 const db={prepare(){return {bind(){return {async all(){return {results:[{user_id:'https://fcm.googleapis.com/a'},{user_id:'https://fcm.googleapis.com/b'}]};},async run(){writes++;}};}};}};
 await assert.rejects(dispatchDue(db,{onlyReminderId:'ceo-preview-test-20261228'},1000,async()=>{sends++;}),/ambiguous preview reminder/);
 assert.equal(writes,0); assert.equal(sends,0);
});
test('preview selects all devices belonging to the allowlisted user',async()=>{
 const queries=[];const calls=[];
 const db={prepare(sql){queries.push(sql);return {bind(){return {async all(){if(sql.includes('FROM push_reminders'))return {results:sql.includes('LIMIT 2')?[{user_id:'u'}]:[{id:'ceo-preview-test-20261228',user_id:'u',payload:'{}'}]};if(sql.includes('FROM push_subscriptions'))return {results:[{endpoint:'https://fcm.googleapis.com/latest'}]};return {results:[]};},async first(){return {id:'ceo-preview-test-20261228'};},async run(){return {meta:{changes:1}};}};}};}};
 await dispatchDue(db,{onlyReminderId:'ceo-preview-test-20261228'},1000,async sub=>{calls.push(sub.endpoint);return {ok:true,status:201};});
 assert.deepEqual(calls,['https://fcm.googleapis.com/latest']);
 assert.ok(queries.some(sql=>sql.includes('ORDER BY created_at DESC LIMIT 20')));
});

test('provider timeout is transient and schedules a retry',async()=>{
 const {db,writes}=fixture([], [{endpoint:'https://fcm.googleapis.com/a'}]);
 await dispatchDue(db,{},1000,async()=>({ok:false,status:408}));
 assert.equal(writes.at(-1).args[0],'pending');
 assert.equal(writes.at(-1).args[3],301000);
});
test('expired device is removed without blocking a healthy device',async()=>{
 const {db,writes}=fixture([], [{endpoint:'https://fcm.googleapis.com/a'},{endpoint:'https://fcm.googleapis.com/b'}]);
 await dispatchDue(db,{},1000,async sub=>sub.endpoint==='https://fcm.googleapis.com/a'?{ok:false,expired:true,status:410}:{ok:true,status:201});
 assert.ok(writes.some(w=>w.sql.includes('DELETE FROM push_subscriptions')&&w.args[0]==='https://fcm.googleapis.com/a'));
 assert.ok(writes.some(w=>w.sql.includes('INSERT OR IGNORE')&&w.args[2]==='https://fcm.googleapis.com/b'));
 assert.equal(writes.at(-1).args[0],'sent');
});
test('failed claim prevents sending when another cron already claimed the reminder',async()=>{
 const {db}=fixture(); const original=db.prepare.bind(db); let sends=0;
 db.prepare=sql=>{const statement=original(sql);if(!sql.includes("SET state='claimed'"))return statement;return {bind(){return {async run(){return {meta:{changes:0}};}};}};};
 const summary=await dispatchDue(db,{},1000,async()=>{sends++;return {ok:true,status:201};});
 assert.equal(sends,0); assert.equal(summary.skipped,1);
});
test('several due reminders are independently processed',async()=>{
 const writes=[],calls=[];
 const db={prepare(sql){return {bind(...args){return {
  async all(){if(sql.includes('FROM push_reminders'))return {results:[{id:'r1',user_id:'u1',payload:'{"id":"r1"}'},{id:'r2',user_id:'u2',payload:'{"id":"r2"}'}]};if(sql.includes('FROM push_subscriptions'))return {results:[{endpoint:'https://fcm.googleapis.com/'+args[0]}]};return {results:[]};},
  async first(){return {id:'r1'};},async run(){writes.push({sql,args});return {meta:{changes:1}};}
 };}};}};
 const summary=await dispatchDue(db,{},1000,async(sub,payload)=>{calls.push([sub.endpoint,payload.id]);return {ok:true,status:201};});
 assert.deepEqual(calls,[['https://fcm.googleapis.com/u1','r1'],['https://fcm.googleapis.com/u2','r2']]);
 assert.equal(summary.sent,2);
 assert.equal(writes.filter(w=>w.sql.includes('INSERT OR IGNORE')).length,2);
});

test('mixed success and transient failure retains receipt and retries reminder',async()=>{
 const {db,writes}=fixture([], [{endpoint:'https://fcm.googleapis.com/a'},{endpoint:'https://fcm.googleapis.com/b'}]);
 await dispatchDue(db,{},1000,async sub=>sub.endpoint==='https://fcm.googleapis.com/a'?{ok:true,status:201}:{ok:false,status:503});
 assert.ok(writes.some(w=>w.sql.includes('INSERT OR IGNORE')&&w.args[2]==='https://fcm.googleapis.com/a'));
 assert.equal(writes.at(-1).args[0],'pending');
 assert.equal(writes.at(-1).args[3],301000);
});
for(const status of [429,500,502,503,504]){
 test('provider '+status+' is retryable',async()=>{
  const {db,writes}=fixture([], [{endpoint:'https://fcm.googleapis.com/a'}]);
  await dispatchDue(db,{},1000,async()=>({ok:false,status}));
  assert.equal(writes.at(-1).args[0],'pending');
 });
}

test('reminder identity is authoritative even when stored payload differs',async()=>{
 const {db}=fixture([], [{endpoint:'https://fcm.googleapis.com/a'}]);
 let payload;
 await dispatchDue(db,{},1000,async(_sub,p)=>{payload=p;return {ok:true,status:201};});
 assert.equal(payload.id,'r');
});
test('provider topic is stable, scoped and within Web Push limits',async()=>{
 const a=await pushTopic('reminder-1');
 assert.equal(a,await pushTopic('reminder-1'));
 assert.notEqual(a,await pushTopic('reminder-2'));
 assert.match(a,/^[A-Za-z0-9_-]{32}$/);
 assert.equal(await pushTopic('invalid/id'),null);
});

test('cancellation stops subsequent devices in an already claimed batch',async()=>{
 const {db}=fixture();const original=db.prepare.bind(db);let cancelled=false;const calls=[];
 db.prepare=sql=>{const statement=original(sql);if(!sql.startsWith('SELECT id FROM push_reminders'))return statement;return {bind(){return {async first(){return cancelled?null:{id:'r'};}};}};};
 await dispatchDue(db,{},1000,async sub=>{calls.push(sub.endpoint);cancelled=true;return {ok:true,status:201};});
 assert.deepEqual(calls,['https://fcm.googleapis.com/a']);
});

test('database receipt failure after provider acceptance leaves reminder retryable',async()=>{
 const receipts=[];const {db,writes}=fixture(receipts,[{endpoint:'https://fcm.googleapis.com/a'}]);
 const original=db.prepare.bind(db);let fail=true;const calls=[];
 db.prepare=sql=>{const stmt=original(sql);if(!sql.includes('INSERT OR IGNORE'))return stmt;return {bind(...args){const bound=stmt.bind(...args);return {...bound,async run(){if(fail){fail=false;throw Error('simulated D1 receipt outage');}receipts.push(args[2]);return bound.run();}};}};};
 const sender=async(sub,payload)=>{calls.push(payload.id);return {ok:true,status:201};};
 await dispatchDue(db,{},1000,sender);
 assert.equal(writes.at(-1).args[0],'pending');
 await dispatchDue(db,{},301000,sender);
 assert.equal(writes.at(-1).args[0],'sent');
 assert.deepEqual(calls,['r','r']);
 assert.deepEqual(receipts,['https://fcm.googleapis.com/a']);
 assert.equal(await pushTopic(calls[0]),await pushTopic(calls[1]));
});

test('two simultaneous reminders for one user retain distinct delivery identities',async()=>{
 const writes=[],calls=[];
 const db={prepare(sql){return {bind(...args){return {
  async all(){if(sql.includes('FROM push_reminders'))return {results:[{id:'r1',user_id:'u',payload:'{}'},{id:'r2',user_id:'u',payload:'{}'}]};if(sql.includes('FROM push_subscriptions'))return {results:[{endpoint:'https://fcm.googleapis.com/a'}]};return {results:[]};},
  async first(){return {id:args[0]};},async run(){writes.push({sql,args});return {meta:{changes:1}};}
 };}};}};
 const summary=await dispatchDue(db,{},1000,async(_sub,payload)=>{calls.push(payload.id);return {ok:true,status:201};});
 assert.deepEqual(calls,['r1','r2']);
 assert.equal(summary.sent,2);
 assert.equal(writes.filter(w=>w.sql.includes('INSERT OR IGNORE')).length,2);
 assert.notEqual(await pushTopic(calls[0]),await pushTopic(calls[1]));
});

test('database finalization outage preserves recorded receipt and avoids resending',async()=>{
 const receipts=[];const {db,writes}=fixture(receipts,[{endpoint:'https://fcm.googleapis.com/a'}]);
 const original=db.prepare.bind(db);let fail=true;let sends=0;
 db.prepare=sql=>{const stmt=original(sql);if(!sql.includes('INSERT OR IGNORE')&&!sql.includes("SET state=CASE WHEN ?='pending'"))return stmt;return {bind(...args){const bound=stmt.bind(...args);return {...bound,async run(){if(sql.includes('INSERT OR IGNORE'))receipts.push(args[2]);if(sql.includes("SET state=CASE WHEN ?='pending'")&&fail){fail=false;throw Error('simulated D1 finalization outage');}return bound.run();}};}};};
 await assert.rejects(dispatchDue(db,{},1000,async()=>{sends++;return {ok:true,status:201};}),/simulated D1 finalization outage/);
 assert.equal(receipts.length,1);
 await dispatchDue(db,{},301001,async()=>{sends++;return {ok:true,status:201};});
 assert.equal(sends,1);
 assert.equal(writes.at(-1).args[0],'sent');
});
