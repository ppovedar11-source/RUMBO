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
 console.log('Sandbox tests passed: allowed patch, protected paths, config, binary, new files, duplicate paths');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
