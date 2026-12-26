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
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
