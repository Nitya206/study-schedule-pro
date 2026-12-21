const {chromium, open, go}=require('./walk.cjs')
const fs=require('node:fs')
const {execFileSync}=require('node:child_process')
;(async()=>{
 const browser=await chromium.launch()
 const results={}
 try{
 for(const reduced of ['no-preference','reduce']){
  const page=await open(browser,390,'dark','motion')
  await page.emulateMedia({reducedMotion:reduced})
  const video=page.video()
  await page.evaluate(()=>{
   window.motionFrames=[]
   window.motionShifts=[]
   const frame=t=>{window.motionFrames.push(t);requestAnimationFrame(frame)}
   requestAnimationFrame(frame)
   if(PerformanceObserver.supportedEntryTypes.includes('layout-shift')){
     new PerformanceObserver(list=>window.motionShifts.push(...list.getEntries().map(e=>({value:e.value,hadRecentInput:e.hadRecentInput,startTime:e.startTime})))).observe({type:'layout-shift',buffered:false})
   }
  })
  const mark=()=>page.evaluate(()=>performance.now())
  const events=[]
  const run=async(name,fn)=>{
   const start=await mark()
   await fn()
   await page.waitForTimeout(400)
   const end=await mark()
   events.push({name,start,end})
  }
  await run('Quick capture',async()=>{
   await page.locator('#v8CaptureInput').fill('todo: Motion review due tomorrow')
   await page.locator('#v8CaptureGo').click()
  })
  await run('Quick 25 starts',async()=>page.getByRole('button',{name:'Quick 25',exact:true}).click())
  await run('Pause countdown',async()=>page.locator('#lobdellPauseBtn').click())
  await run('Navigate to tasks',async()=>go(page,'plan','todos'))
  await run('Return to Today',async()=>go(page,'today','today'))
  const data=await page.evaluate(()=>({
   frames:window.motionFrames,shifts:window.motionShifts,
   motion: getComputedStyle(document.querySelector('.mainStart')).transitionDuration,
   animation: getComputedStyle(document.querySelector('#v8Today')).animationDuration
  }))
  results[reduced]={ events:events.map(e=>{
   const intervals=data.frames.slice(1).map((at,i)=>[at,at-data.frames[i]]).filter(([at])=>at>=e.start&&at<=e.end).map(x=>x[1])
   return {name:e.name,frames:intervals.length,p95:intervals.slice().sort((a,b)=>a-b)[Math.ceil(intervals.length*.95)-1],max:Math.max(...intervals),shifts:data.shifts.filter(x=>x.startTime>=e.start&&x.startTime<=e.end)}
  }),motion:data.motion,animation:data.animation}
  await page.context().close()
  const path=await video.path()
  fs.renameSync(path,'motion/'+reduced+'.webm')
  execFileSync('ffmpeg',['-y','-i','motion/'+reduced+'.webm','-vf','fps=4,scale=195:-1,tile=6x8','-frames:v','1','motion/'+reduced+'.jpg'],{stdio:'ignore'})
 }
 fs.writeFileSync('motion/metrics.json',JSON.stringify(results,null,2))
 console.log(JSON.stringify(results,null,2))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
