const {open,chromium}=require('./walk.cjs');
const assert=require('node:assert/strict');
const tests=[];
async function check(name, fn){
 try {await fn(); console.log('PASS',name)}
 catch(error){tests.push(name); console.error('FAIL', name, error.message)}
}
async function focus(page){
 await page.evaluate(()=>document.activeElement.blur());
 await page.keyboard.press('f');
 await page.locator('#focusOverlay.active').waitFor();
}
async function todo(page){
 await page.locator('#v8CaptureInput').fill('todo: Study cell structure');
 await page.locator('#v8CaptureInput').press('Enter');
 await page.waitForFunction(()=>todos.some(task=>task.task==='Study cell structure'));
}
(async()=>{
 const browser=await chromium.launch();
 try{
 for(const [width,theme] of [[474,'dark'],[1440,'light']]){
 const page=await open(browser,width,theme);
 await page.setViewportSize({width,height:width===474?700:960});
 page.setDefaultTimeout(4000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await todo(page); await focus(page);
 const dial=page.locator('#sceneDial');
 const before=await dial.boundingBox();
 await page.click('#focusBegin');
 await page.locator('#fmLobdellPauseBtn').waitFor();
 const running=await dial.boundingBox();
 await check(width+' start dial position',()=>assert.ok(Math.abs(before.y-running.y)<=2,JSON.stringify({before,running})));
 const deadline=await page.evaluate(()=>lobdellState.deadline);
 await page.selectOption('#attachTask',{label:'Study cell structure'});
 await page.waitForFunction(()=>Boolean(activeTimerId&&lobdellState.linkedTodoId));
 await check(width+' live attach preserves deadline',()=>page.evaluate(()=>lobdellState.deadline).then(x=>assert.equal(x,deadline)));
 await page.waitForTimeout(1400);
 await page.click('#fmLobdellPauseBtn');
 const paused=await dial.boundingBox();
 await check(width+' pause dial position',()=>assert.ok(Math.abs(running.y-paused.y)<=2,JSON.stringify({running,paused})));
 await page.click('#focusTodoStopBtn');
 await page.locator('#shortTaskModal').waitFor();
 await check(width+' short session confirm above focus',async()=>{
  const b=await page.locator('#shortTaskStop').boundingBox();
  assert.ok(await page.evaluate(({x,y})=>!!document.elementFromPoint(x,y)?.closest('#shortTaskModal'),{x:b.x+b.width/2,y:b.y+b.height/2}));
 });
 await page.click('#shortTaskStop'); await page.locator('#shortTaskModal').waitFor({state:'hidden'});
 await check(width+' task detached keeps paused interval',async()=>assert.deepEqual(await page.evaluate(()=>[lobdellState.isRunning,lobdellState.isPaused,!!activeTimerId,!!lobdellState.linkedTodoId]),[true,true,false,false]));
 await check(width+' stays in focus after detach',async()=>assert.equal(await page.locator('#focusOverlay').isVisible(),true));
 if(!await page.locator('#focusOverlay').isVisible())await focus(page);
 await page.click('#fmLobdellResumeBtn');
 await page.evaluate(()=>{lobdellState.currentStep=3;lobdellState.deadline=Date.now()-20;});
 await page.locator('#fmCompletionCard').waitFor();
 await check(width+' completion dialog owns topmost control',async()=>{
 const b=await page.locator('#fmCompletionCard button').first().boundingBox();
 assert.ok(await page.evaluate(({x,y})=>!!document.elementFromPoint(x,y)?.closest('#fmCompletionCard'),{x:b.x+b.width/2,y:b.y+b.height/2}));
 });
 await page.keyboard.press('Escape');
 await check(width+' Escape dismisses completion',()=>page.locator('#focusOverlay').waitFor({state:'hidden'}));
 await focus(page);
 await page.selectOption('#sceneTask',{label:'Free study'});
 await page.click('#focusBegin');
 await page.evaluate(()=>{lobdellState.currentStep=3;lobdellState.deadline=Date.now()-20;});
 await page.locator('#fmCompletionCard').waitFor();
 await page.locator('#fmCompletionCard button').first().click();
 await check(width+' Continue offers fresh free study',async()=>{
  assert.ok(await page.locator('#focusBegin').isVisible());
  await page.click('#focusBegin');
  assert.equal(await page.evaluate(()=>lobdellState.isRunning),true);
 });
 await check(width+' runtime errors',()=>assert.deepEqual(errors,[]));
 await page.context().close();
 }
 } finally {await browser.close();}
 if(tests.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
