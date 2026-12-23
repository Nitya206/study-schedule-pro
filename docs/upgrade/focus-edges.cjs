// Focus keeps its dial in place, moves a running session without losing its deadline, and stays under its dialogs.
const {open,chromium}=require('./walk.cjs'),assert=require('node:assert/strict')
const failed=[]
const check=async(name,fn)=>{try{await fn();console.log('PASS',name)}catch(error){failed.push(name);console.error('FAIL',name,error.message)}}
;(async()=>{
 const browser=await chromium.launch()
 try{
 for(const [width,theme] of [[474,'dark'],[1440,'light']]){
 const page=await open(browser,width,theme),F='#f04Focus ',errors=[]
 await page.setViewportSize({width,height:width===474?700:960})
 page.setDefaultTimeout(4000)
 page.on('pageerror',e=>errors.push(e.message))
 await page.clock.install({time:new Date('2027-01-13T10:00:00')})
 await page.reload()
 // Time moves only with runFor, so a slow computer never turns a short session into a saved one. The session starts once this device has its name.
 await page.clock.pauseAt(new Date('2027-01-13T10:05:00'));await page.evaluate(async()=>{await Study.device.id();await Study.device.get('id')});await page.clock.runFor(1500)
 const press=async name=>{await page.locator(F+'[data-f04-do="'+name+'"]').first().click();await page.clock.runFor(400)}
 const now=()=>page.evaluate(()=>Study.session.current()),deadline=()=>page.evaluate(()=>lobdellState.deadline),still=async()=>{await page.evaluate(()=>{document.getElementById('f04Focus').scrollTop=0});return page.locator(F+'.f04-dial').boundingBox()}
 await page.evaluate(()=>{createTasks({task:'Study cell structure',subjects:['Other'],priority:'medium',kind:'study'});Study.session.openFocus()});await page.clock.runFor(800)
 await check(width+' the main control has the focus',async()=>assert.equal(await page.evaluate(()=>document.activeElement.dataset.f04Do),'begin'))
 await press('begin')
 const running=await still(),end=await deadline()
 await check(width+' a task picked while running keeps the deadline',async()=>{
  await page.locator(F+'[data-f04="live-task"]').selectOption({label:'Study cell structure'});await page.clock.runFor(400)
  const l=await now();assert.equal(l.title,'Study cell structure');assert.ok(Math.abs(await deadline()-end)<1500)
 })
 await page.clock.runFor(1400);await press('toggle')
 const paused=await still()
 await check(width+' the dial stays in place on pause',()=>assert.ok(Math.abs(running.y-paused.y)<=2,JSON.stringify({running,paused})))
 await check(width+' a dialog opens above Focus, and Escape closes only it',async()=>{
  await press('length');const box=await page.locator('.f04-pop input').boundingBox()
  assert.ok(await page.evaluate(({x,y})=>!!document.elementFromPoint(x,y)?.closest('.f04-pop'),{x:box.x+box.width/2,y:box.y+box.height/2}))
  await page.keyboard.press('Escape');await page.clock.runFor(200);assert.equal(await page.locator('.f04-pop').count(),0);assert.equal(await page.evaluate(()=>focusMode),true)
 })
 await press('finish')
 await check(width+' a session under a minute offers Keep anyway and stays in Focus',async()=>{assert.equal(await now(),null);assert.ok(await page.locator(F+'[data-f04-do="keepshort"]').isVisible());assert.equal(await page.locator('#f04Focus').isVisible(),true)})
 await press('dismiss')
 await check(width+' the end of the last step asks when it stopped, with the focus on the answer',async()=>{
  await page.evaluate(()=>Study.session.start({subject:'Other',minutes:1,toast:false}));await page.clock.runFor(61000)
  assert.equal((await now()).state,'ended');assert.equal(await page.evaluate(()=>document.activeElement.dataset.f04Do),'endat');await page.keyboard.press('Enter');await page.clock.runFor(400);assert.equal(await now(),null)
 })
 await check(width+' the result closes, and a new start works at once',async()=>{await press('dismiss');await press('begin');assert.equal((await now()).state,'running');assert.equal(await page.evaluate(()=>document.activeElement.dataset.f04Do),'toggle')})
 await check(width+' Escape leaves Focus with the session running',async()=>{await page.keyboard.press('Escape');await page.clock.runFor(300);assert.equal(await page.locator('#f04Focus').isVisible(),false);assert.equal((await now()).state,'running')})
 await check(width+' runtime errors',()=>assert.deepEqual(errors,[]))
 await page.context().close()
 }
 }finally{await browser.close()}
 if(failed.length)process.exitCode=1
})().catch(e=>{console.error(e);process.exitCode=1})
