const fs=require('node:fs');
const cp=require('node:child_process');
const raw=process.env.PATCH_BASE64||'';
if(!raw){console.log('Sandbox self-test: no patch supplied');process.exit(0);}
if(raw.length>60000||!/^[A-Za-z0-9+/=\s]+$/.test(raw))throw Error('Invalid or oversized patch');
const patch=Buffer.from(raw,'base64');
if(patch.length>40000||patch.includes(0))throw Error('Invalid patch');
const text=patch.toString('utf8');
if(!Buffer.from(text).equals(patch)||/^(?:GIT binary patch|Binary files |rename from |rename to |copy from |copy to |deleted file mode |new file mode |old mode |new mode )/m.test(text))throw Error('Unsupported patch format');
const headers=[...text.matchAll(/^diff --git a\/(\S+) b\/(\S+)$/gm)];
if(!headers.length||headers.length>5)throw Error('Expected 1–5 changed files');
const seen=new Set();
for(const [,a,b] of headers){
 if(a!==b||seen.has(a)||! /^(docs|office-web)\/[A-Za-z0-9._/-]+$/.test(a)||a.split('/').some(x=>x.startsWith('.'))||! /\.(?:md|html|js|css|svg|txt|cjs)$/i.test(a))throw Error('Path not allowed: '+a);
 if(!fs.existsSync(a)||fs.lstatSync(a).isSymbolicLink()||!fs.statSync(a).isFile())throw Error('Only existing regular files may be edited: '+a);
 seen.add(a);
}
const file='/tmp/rumbo-input.patch';fs.writeFileSync(file,patch);
cp.execFileSync('git',['apply','--check','--',file],{stdio:'inherit'});
cp.execFileSync('git',['apply','--',file],{stdio:'inherit'});
const changed=cp.execFileSync('git',['diff','--name-only','-z']).toString().split('\0').filter(Boolean);
if(changed.length!==seen.size||changed.some(x=>!seen.has(x)))throw Error('Unexpected changed files');
console.log('Applied bounded patch to',changed.length,'files');
