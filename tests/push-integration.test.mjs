import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Script,runInNewContext } from 'node:vm';
import { DatabaseSync } from 'node:sqlite';
import { scheduleReminder,cancelReminder } from '../workers/push/src/reminders.mjs';

test('all classic inline application scripts parse and push integration is wired',async()=>{
 const html=await readFile(new URL('../docs/index.html',import.meta.url),'utf8');
 const scripts=[...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!m[1].includes('src=')&&!/type=["'](?:module|application\/ld\+json)["']/.test(m[1])).map(m=>m[2]).filter(Boolean);
 assert.ok(scripts.length>0);
 for(const script of scripts)new Script(script);
 assert.match(html,/enableBackgroundPush/);
 assert.match(html,/push-config\.js/);
 assert.match(html,/url:'\/#hoy'/);
});
test('real SQLite migrations support idempotent and tenant-isolated reminders',async()=>{
 const sqlite=new DatabaseSync(':memory:');
 for(const name of ['0001_push.sql','0002_delivery_receipts.sql'])sqlite.exec(await readFile(new URL('../workers/push/migrations/'+name,import.meta.url),'utf8'));
 const db={prepare(sql){return{bind(...args){return{async run(){const r=sqlite.prepare(sql).run(...args);return{success:true,meta:{changes:Number(r.changes)}}},async first(){return sqlite.prepare(sql).get(...args)}}}}}};
 const now=Date.now(),v={id:'task-1',kind:'agenda',dueAt:now+60000,body:'Aviso',url:'/#hoy'};
 assert.equal(await scheduleReminder(db,'a',v,now),true);
 assert.equal(await scheduleReminder(db,'a',v,now),true);
 assert.equal(await scheduleReminder(db,'b',v,now),true);
 assert.equal(await scheduleReminder(db,'a',{...v,body:'Distinto'},now),false);
 assert.equal(await cancelReminder(db,'a','task-1',now),true);
 assert.equal(sqlite.prepare("SELECT state FROM push_reminders WHERE user_id='b'").get().state,'pending');
 sqlite.close();
});

test('explicit sign out removes push subscription before Firebase sign out',async()=>{
 const html=await readFile(new URL('../docs/index.html',import.meta.url),'utf8');
 const start=html.indexOf('signOut: async () => {');
 assert.ok(start>=0);
 const end=html.indexOf('\n  }',start);
 const handler=html.slice(start,end);
 assert.ok(handler.indexOf('client.disablePush')<handler.indexOf('m.signOut(auth)'));
 assert.match(handler,/subscription\.unsubscribe\(\)/);
});

test('push configuration enables only the exact isolated preview origin',async()=>{
 const source=await readFile(new URL('../docs/push-config.js',import.meta.url),'utf8');
 for(const [origin,enabled] of [['https://rummbo--pr-68-review-v2-4ujn0p67.web.app',true],['https://rummbo.web.app',false],['https://example.com',false]]){
  const window={};runInNewContext(source,{window,location:{origin}});
  assert.equal(Boolean(window.RUMBO_PUSH_CONFIG.endpoint),enabled);
 }
});

test('quick guide stays manual and is never auto-opened on entering Hoy',async()=>{
 const html=await readFile(new URL('../docs/index.html',import.meta.url),'utf8');
 assert.match(html,/window\.rumboShowGuide=guide/);
 assert.match(html,/window\.addEventListener\('rumbo-modal-closed',[\s\S]*maybePrompt/);
 assert.doesNotMatch(html,/function maybeGuide\(/);
 assert.match(html,/const key='rumbo-quick-guide-v1'/);
});
test('first-run notification prompt is one-time, explicit and user-controlled',async()=>{
 const html=await readFile(new URL('../docs/index.html',import.meta.url),'utf8');
 assert.match(html,/¿Quieres recibir avisos de Rumbo\?/);
 assert.match(html,/id="push-accept"/);
 assert.match(html,/id="push-later"/);
 assert.match(html,/localStorage\.setItem\(promptKey,'1'\)/);
 assert.match(html,/window\.rumboRequestNotifications\(\)/);
 assert.match(html,/document\.getElementById\('push-accept'\)\.onclick=\(\)=>\{window\.rumboGuideModal\.close\(\);window\.rumboRequestNotifications\(\)\}/);
 assert.match(html,/enableNotifications:async\(\)=>\{[\s\S]*Notification\.requestPermission\(\)/);
});
