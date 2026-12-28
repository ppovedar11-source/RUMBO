const assert=require('node:assert/strict');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const cp=require('node:child_process');
const script=path.resolve(__dirname,'apply.cjs');
function git(cwd,args){return cp.execFileSync('git',args,{cwd,stdio:'pipe'});}
function run(cwd,patch){return cp.spawnSync(process.execPath,[script],{cwd,env:{...process.env,PATCH_BASE64:Buffer.from(patch).toString('base64')},encoding:'utf8'});}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rumbo-sandbox-'));
try{
 git(dir,['init','-q']);fs.mkdirSync(path.join(dir,'docs'));fs.writeFileSync(path.join(dir,'docs','a.js'),'const a=1;\n');git(dir,['add','.']);
 const good='diff --git a/docs/a.js b/docs/a.js\n--- a/docs/a.js\n+++ b/docs/a.js\n@@ -1 +1 @@\n-const a=1;\n+const a=2;\n';
 assert.equal(run(dir,good).status,0);assert.equal(fs.readFileSync(path.join(dir,'docs','a.js'),'utf8'),'const a=2;\n');git(dir,['checkout','--','docs/a.js']);
 for(const bad of [good.replaceAll('docs/a.js','.github/a.js'),good.replaceAll('docs/a.js','docs/a.json'),good+'GIT binary patch\n',good.replaceAll('docs/a.js','docs/new.js'),good+good]){
   assert.notEqual(run(dir,bad).status,0);assert.equal(fs.readFileSync(path.join(dir,'docs','a.js'),'utf8'),'const a=1;\n');
 }
 console.log('Sandbox policy tests passed: allowed patch and rejected unsafe paths, config, binary, new files and duplicates');
 const appPath=path.resolve(__dirname,'../../docs/index.html');
 const html=fs.readFileSync(appPath,'utf8');
 const scripts=[...html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)];
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'rumbo-inline-'));
 try{
   let checked=0;
   for(const [,attrs,source] of scripts){
     if(/\\bsrc\\s*=/.test(attrs)||/type\\s*=\\s*["']application\\/(ld\\+json|json)["']/i.test(attrs)||!source.trim())continue;
     const file=path.join(temp,'inline-'+checked+++'.mjs');
     fs.writeFileSync(file,source);
     cp.execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
   }
   assert.ok(checked>0,'Expected inline JavaScript in the app');
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
 cp.execFileSync(process.execPath,['--check',path.resolve(__dirname,'../../docs/sw.js')],{stdio:'inherit'});
 assert.match(html,/function notificationPrefs\\s*\\(/);
 assert.match(html,/function weeklyChallenge\\s*\\(/);
 assert.match(html,/function trajectoryCard\\s*\\(/);
 assert.match(html,/data-act="saveNotificationPrefs"/);
 const sw=fs.readFileSync(path.resolve(__dirname,'../../docs/sw.js'),'utf8');
 assert.match(sw,/notificationclick/);
 assert.match(sw,/rumbo-shell-v31/);
 assert.match(sw,/push-icon\\.svg/);
 assert.match(sw,/push-badge\\.svg/);
 console.log('Rumbo product checks passed: inline JS syntax, reminder preferences, weekly trajectory and notification handling');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
