const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async()=>{
 const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('http://127.0.0.1:4173/office-3d.html');
  await page.locator('#loading').waitFor({state:'hidden',timeout:30000});
  assert.equal(await page.locator('#deptRail button').count(),6);
  assert.equal(await page.locator('canvas').count(),1);
  await page.screenshot({path:'office-3d.png'});
  await page.locator('#addDept').click();
  await page.locator('#entityName').fill('Diseño');
  await page.locator('#entityDesc').fill('Diseñar el producto');
  await page.locator('#entityForm button[type=submit]').click();
  await page.locator('#infoName').getByText('Diseño').waitFor();
  await page.locator('#addAgent').click();
  await page.locator('#agentName').fill('Luna');
  await page.locator('#agentRole').fill('Diseño UX');
  await page.locator('#entityForm button[type=submit]').click();
  await page.locator('#infoName').getByText('1 agentes').waitFor();
  await page.reload();await page.locator('#loading').waitFor({state:'hidden',timeout:30000});
  assert.equal(await page.locator('#deptRail button').count(),7);
  await page.goto('http://127.0.0.1:4173/index.html');
  await page.locator('#office-gate').waitFor({state:'visible'});
  await page.locator('#op-login').waitFor({state:'visible'});
  assert.equal(await page.locator('#office-shell').isVisible(),false);
  assert.equal(await page.locator('#view-overview').isVisible(),false);
  assert.equal(await page.locator('#view-office3d').isVisible(),false);
  assert.equal(await page.locator('#view-operations').isVisible(),false);
  await page.screenshot({path:'office-login-gate.png'});

  // Exercise the authenticated office UI against a deterministic API fixture.
  // This validates rendering and control wiring, not Firebase or production authentication.
  const dashboard=await browser.newPage({viewport:{width:1280,height:900}});
  const dashboardErrors=[];dashboard.on('pageerror',e=>dashboardErrors.push(String(e)));
  await dashboard.route('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js',route=>route.fulfill({
   status:200,contentType:'application/javascript',
   body:'export const initializeApp = config => ({config});'
  }));
  await dashboard.route('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js',route=>route.fulfill({
   status:200,contentType:'application/javascript',
   body:`
    globalThis.__officeAuthTest = {callbacks:[],calls:[]};
    const testUser = {getIdToken: async () => 'office-test-token'};
    const setTestUser = user => {
     if(user)localStorage.setItem('rumbo-office-auth-test','1');
     else localStorage.removeItem('rumbo-office-auth-test');
     globalThis.__officeAuthTest.callbacks[0]?.(user);
    };
    export const getAuth = () => ({});
    export const signInWithEmailAndPassword = async (_auth,email,password) => {
     globalThis.__officeAuthTest.calls.push({method:'password',email,password});
     setTestUser(testUser);
    };
    export const signInWithPopup = async (_auth) => {
     globalThis.__officeAuthTest.calls.push({method:'google'});
     setTestUser(testUser);
    };
    export class GoogleAuthProvider {}
    export const signOut = async () => {
     setTestUser(null);
    };
    export const onAuthStateChanged = (_auth, callback) => {
     globalThis.__officeAuthTest.callbacks.push(callback);
     queueMicrotask(() => callback(localStorage.getItem('rumbo-office-auth-test')==='1'?testUser:null));
     return () => {};
    };
   `
  }));

  const now=Date.now();
  const fixture={
   paused:false,
   tasks:[{id:'task-review',title:'Auditoría de prueba',instructions:'Revisar el panel de entregables y su aprobación.',department:'quality',priority:2,status:'review',created_at:now-60000,updated_at:now,run_at:now,repeat_hours:0,attempts:1,result:'Entregable de prueba',last_error:null}],
   events:[{id:1,task_id:'task-review',kind:'completed',message:'Entregable listo para revisión.',created_at:now}],
   deliveries:[{id:7,task_id:'task-review',created_at:now,approved_at:null}],
   limits:{maxRunsPerDay:8,runsToday:2,remainingToday:6,minimumMinutesBetweenRuns:15,nextRunAt:null,scope:'Oficina Rumbo (global)'}
  };
  await dashboard.route('https://rumbo-office.rummbo-app.workers.dev/**',async route=>{
   const request=route.request(),method=request.method(),url=new URL(request.url()),path=url.pathname;
   const headers={'Access-Control-Allow-Origin':'http://127.0.0.1:4173','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Vary':'Origin'};
   if(method==='OPTIONS'){await route.fulfill({status:204,headers});return;}
   let status=200,data={};
   if(path==='/api/office'&&method==='GET')data=fixture;
   else if(path==='/api/office/tasks'&&method==='POST'){
    const body=request.postDataJSON(),id='task-created';
    fixture.tasks.unshift({id,title:body.title,instructions:body.instructions,department:body.department,priority:body.priority,status:'queued',created_at:Date.now(),updated_at:Date.now(),run_at:Date.now()+1000,repeat_hours:body.repeatHours,attempts:0,result:null,last_error:null});
    data={id};status=201;
   }else if(path==='/api/office/deliveries/7'&&method==='GET'){
    data={id:7,task_id:'task-review',content:'Entregable de prueba.\n\nCriterios y siguientes pasos.'};
   }else if(path==='/api/office/tasks/task-review/approve'&&method==='POST'){
    fixture.tasks[0].status='completed';fixture.tasks[0].updated_at=Date.now();fixture.deliveries[0].approved_at=Date.now();data={completed:true};
   }else if(path==='/api/office/pause'&&method==='POST'){
    fixture.paused=true;data={paused:true};
   }else if(path==='/api/office/resume'&&method==='POST'){
    fixture.paused=false;data={paused:false};
   }else{status=404;data={error:'Fixture route not found: '+method+' '+path};}
   await route.fulfill({status,headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(data)});
  });

  await dashboard.goto('http://127.0.0.1:4173/index.html');
  await dashboard.locator('#office-gate').waitFor({state:'visible'});
  await dashboard.locator('#op-email').fill('ceo@example.com');
  await dashboard.locator('#op-password').fill('not-a-real-password');
  await dashboard.locator('#op-login button').click();
  await dashboard.locator('#office-shell').waitFor({state:'visible'});
  await dashboard.waitForFunction(()=>window.__officeAuthTest.calls.some(x=>x.method==='password'&&x.email==='ceo@example.com'&&x.password==='not-a-real-password'));
  await dashboard.waitForFunction(()=>document.getElementById('op-password')?.value==='');
  await dashboard.waitForFunction(()=>document.getElementById('op-status')?.textContent.includes('Oficina activa'));
  await dashboard.waitForFunction(()=>document.getElementById('side-health')?.textContent==='Oficina disponible');
  await dashboard.waitForFunction(()=>document.getElementById('op-budget')?.textContent.includes('2/8 ejecuciones hoy'));
  await dashboard.screenshot({path:'office-dashboard-smoke.png',fullPage:true});
  assert.match(await dashboard.locator('#op-budget').innerText(),/quedan 6/);
  await dashboard.locator('[data-view="overview"]').click();
  await dashboard.waitForFunction(()=>document.getElementById('office-health')?.textContent==='Activa');
  await dashboard.waitForFunction(()=>document.getElementById('development-percent')?.textContent==='71%');
  assert.match(await dashboard.locator('#development-gauge').getAttribute('aria-label'),/71 por ciento/);
  assert.match(await dashboard.locator('#development-encouragement').innerText(),/Rumbo|construir|paso/i);
  await dashboard.locator('[data-view="operations"]').click();

  await dashboard.locator('[data-op="delivery"][data-id="task-review"]').click();
  await dashboard.waitForFunction(()=>document.getElementById('delivery-task-review')?.textContent.includes('Entregable de prueba'));
  dashboard.on('dialog',dialog=>dialog.accept());
  await dashboard.locator('[data-op="approve"][data-id="task-review"]').click();
  await dashboard.locator('#op-tasks').getByText('Completada').waitFor();

  await dashboard.locator('#op-title').fill('Preparar prueba del equipo');
  await dashboard.locator('#op-instructions').fill('Crear una tarea de prueba para validar el flujo del panel.');
  await dashboard.locator('#op-task-form button.primary').click();
  await dashboard.locator('#op-tasks').getByText('Preparar prueba del equipo').waitFor();
   const queuedCard=dashboard.locator('#op-tasks article').filter({hasText:'Preparar prueba del equipo'});
   assert.equal(await queuedCard.getByRole('button',{name:'Ya está en cola'}).isDisabled(),true);
   assert.equal(await queuedCard.getByRole('button',{name:'Aceptar y ejecutar'}).count(),0);
   assert.match(await queuedCard.innerText(),/Esperando turno/);

  await dashboard.locator('#op-pause').click();
  await dashboard.waitForFunction(()=>document.getElementById('op-status')?.textContent.includes('Oficina pausada'));
  await dashboard.locator('#op-resume').click();
  await dashboard.waitForFunction(()=>document.getElementById('op-status')?.textContent.includes('Oficina activa'));

  await dashboard.locator('[data-view="tasks"]').click();
  await dashboard.locator('#cards-in-progress').getByText('Terminar notificaciones push',{exact:true}).waitFor();
  const pendingBefore=Number(await dashboard.locator('#count-pending').innerText());
  assert.ok(pendingBefore>=2,'The full roadmap should include the two next phases and the remaining product work.');
  await dashboard.locator('[data-task-status="phase-office"]').selectOption('in-progress');
  await dashboard.locator('#cards-in-progress').getByText('Revisar y pulir Rumbo CEO Office',{exact:true}).waitFor();
  assert.equal(Number(await dashboard.locator('#count-pending').innerText()),pendingBefore-1);
  assert.equal(await dashboard.locator('#development-percent').innerText(),'71%','Product progress must not change when roadmap task statuses change.');
  await dashboard.locator('#task-input').fill('Revisar propuestas de desarrollo');
  await dashboard.locator('#task-dept').selectOption({label:'Dirección'});
  await dashboard.locator('#task-form button[type=submit]').click();
  await dashboard.locator('#cards-pending').getByText('Revisar propuestas de desarrollo',{exact:true}).waitFor();
  await dashboard.reload();
  await dashboard.locator('#office-shell').waitFor({state:'visible'});
  await dashboard.locator('[data-view="tasks"]').click();
  await dashboard.locator('#cards-pending').getByText('Revisar propuestas de desarrollo',{exact:true}).waitFor();
  assert.equal(await dashboard.locator('#count-in-progress').innerText(),'2');
  await dashboard.locator('[data-view="operations"]').click();
  await dashboard.locator('#op-logout').click();
  await dashboard.locator('#office-gate').waitFor({state:'visible'});
  await dashboard.locator('#op-google').click();
  await dashboard.locator('#office-shell').waitFor({state:'visible'});
  await dashboard.waitForFunction(()=>window.__officeAuthTest.calls.some(x=>x.method==='google'));

  assert.deepEqual(errors,[]);
  assert.deepEqual(dashboardErrors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
