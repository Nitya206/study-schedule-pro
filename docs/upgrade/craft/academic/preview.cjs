const {open,go,chromium}=require('../../walk.cjs'),fs=require('fs'),assert=require('assert/strict');
(async()=>{const b=await chromium.launch();try{for(const [w,theme] of [[390,'light'],[1440,'dark'],[390,'dark'],[1440,'light']]){
  const p=await open(b,w,theme);let prefix=theme+'-'+w;
  await p.addStyleTag({content:fs.readFileSync('../../src/academiccraft.css','utf8')});
  await p.addScriptTag({content:fs.readFileSync('../../src/academiccraft.js','utf8')});
  await go(p,'plan','exams');
  const dates=p.locator('.record-calendar-grid button[data-date]');
  const last=dates.last();
  await last.focus();await p.waitForTimeout(150);
  assert.ok(await p.locator('[data-prepare]').count()>0);
  await p.screenshot({path:'craft/academic/'+prefix+'-exams.png'});
  await p.locator('#v8SubNav [data-sub=attendance]').click();
  await p.locator('#presentCount').fill('8');await p.locator('#totalCount').fill('10');await p.waitForTimeout(100);
  assert.match(await p.locator('#attendanceBaselineGauge .academic-projection').innerText(),/81.8%/);
  await p.screenshot({path:'craft/academic/'+prefix+'-attendance.png'});
  await p.locator('#v8SubNav [data-sub=marks]').click();
  const inputs=p.locator('.record-plan-row input');
  await inputs.nth(0).fill('3');await inputs.nth(1).fill('8');await p.locator('.record-plan-add').click();await inputs.nth(2).fill('4');await inputs.nth(3).fill('10');await p.waitForTimeout(100);
  assert.equal(await p.locator('.academic-credit-bars>span').count(),2);
  await p.screenshot({path:'craft/academic/'+prefix+'-marks.png'});
  await p.context().close();
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
