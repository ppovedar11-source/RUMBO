import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchDue} from '../workers/push/src/dispatch.mjs';
function fixture(receipts=[], subs=[{endpoint:'a'},{endpoint:'b'}]) {
 const writes=[];
 const db={prepare(sql){return {bind(...args){return {
  async all(){
   if(sql.includes('FROM push_reminders')) return {results:[{id:'r',user_id:'u',payload:'{}'}]};
   if(sql.includes('FROM push_subscriptions')) return {results:subs};
   if(sql.includes('FROM push_deliveries')) return {results:receipts.map(endpoint=>({endpoint}))};
   throw Error(sql);
  },
  async run(){writes.push({sql,args});return {success:true,meta:{changes:1}};}
 };}};}};
 return {db,writes};
}
test('successful device is not sent again; transient failure is retried',async()=>{
 const {db,writes}=fixture(['a']); const calls=[];
 await dispatchDue(db,{},1000,async sub=>{calls.push(sub.endpoint);return {ok:false,status:503};});
 assert.deepEqual(calls,['b']);
 const final=writes.at(-1);
 assert.equal(final.args[0],'pending');
 assert.equal(final.args[3],301000);
 assert.match(final.sql,/attempts>=3 THEN 'failed'/);
});
test('successful send writes receipt before finalizing reminder',async()=>{
 const {db,writes}=fixture([], [{endpoint:'a'}]);
 await dispatchDue(db,{},1000,async()=>({ok:true,status:201}));
 assert.ok(writes.some(w=>w.sql.includes('INSERT OR IGNORE INTO push_deliveries')));
 assert.equal(writes.at(-1).args[0],'sent');
});
test('permanent failure is not retried',async()=>{
 const {db,writes}=fixture([], [{endpoint:'a'}]);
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
 const db={prepare(){return {bind(){return {async all(){return {results:[{user_id:'a'},{user_id:'b'}]};},async run(){writes++;}};}};}};
 await assert.rejects(dispatchDue(db,{onlyReminderId:'ceo-preview-test-20261228'},1000,async()=>{sends++;}),/ambiguous preview reminder/);
 assert.equal(writes,0); assert.equal(sends,0);
});
test('preview sends only to latest subscription',async()=>{
 const queries=[];const calls=[];
 const db={prepare(sql){queries.push(sql);return {bind(){return {async all(){if(sql.includes('FROM push_reminders'))return {results:sql.includes('LIMIT 2')?[{user_id:'u'}]:[{id:'ceo-preview-test-20261228',user_id:'u',payload:'{}'}]};if(sql.includes('FROM push_subscriptions'))return {results:[{endpoint:'latest'}]};return {results:[]};},async run(){return {meta:{changes:1}};}};}};}};
 await dispatchDue(db,{onlyReminderId:'ceo-preview-test-20261228'},1000,async sub=>{calls.push(sub.endpoint);return {ok:true,status:201};});
 assert.deepEqual(calls,['latest']);
 assert.ok(queries.some(sql=>sql.includes('ORDER BY created_at DESC LIMIT 1')));
});
