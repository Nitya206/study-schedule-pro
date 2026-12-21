const {chromium,open,go,url,routes}=require('./walk.cjs')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch()
 try{
  const page=await open(browser,320,'dark')
  page.setDefaultTimeout(4000)
  const errors=[];page.on('pageerror',error=>errors.push(error.message))
  const findings=[]
  async function test(name,fn){try{console.log('PASS',name,await fn()??'')}catch(e){findings.push(name+': '+e.message);console.log('FAIL',name,e.message.split('\n')[0])}}
  await test('weird input and rapid repeated capture',async()=>{
   const input=page.locator('#v8CaptureInput')
   await input.fill('todo: <svg/onload=alert(1)> 🚀 "quotes" \u0301 due tomorrow !high')
   await page.locator('#v8CaptureGo').evaluate(el=>{for(let i=0;i<5;i++)el.click()})
   assert.equal(await page.evaluate(()=>todos.filter(t=>t.task.includes('<svg/')).length),1)
   await input.fill('todo: test due 2026-02-31')
   assert.match(await page.locator('#v8CapturePreview').innerText(),/Invalid due date/)
   await input.fill('')
  })
  await test('1000 tasks render and persist',async()=>{
   const elapsed=await page.evaluate(()=>{
    const base=todos[0];const start=performance.now()
    const date=new Date().toISOString().slice(0,10)
    todos.push(...Array.from({length:1000},(_,i)=>({...base,id:810000000+i,task:'Bulk study '+i,dueDate:date,completed:false,kind:'study'})))
    saveTodosState()
    jump('todos');setTodoKind('all');filterTodos('all')
    return Math.round(performance.now()-start)
   })
   assert.ok(await page.evaluate(()=>todos.length>=1000))
   await page.reload();await page.waitForTimeout(900)
   assert.ok(await page.evaluate(()=>todos.length>=1000))
   return elapsed+' ms insertion and first render'
  })
  await test('tiny phone all sections fit',async()=>{
   let bad=[]
   for(const [tab,subs] of Object.entries(routes))for(const sub of subs){
    await page.evaluate(sub=>jump(sub),sub)
    const result=await page.evaluate(()=>({width:document.documentElement.scrollWidth,inner:innerWidth}))
    if(result.width>result.inner+1)bad.push(sub+' '+result.width)
   }
   assert.deepEqual(bad,[])
  })
  await test('rapid navigation and back',async()=>{
   await page.evaluate(()=>{for(let i=0;i<20;i++){jump(i%2?'srs':'todos')}jump('timer')})
   assert.equal(await page.evaluate(()=>document.body.dataset.activeSub),'timer')
   await page.goBack({waitUntil:'domcontentloaded'})
   return 'back URL '+page.url()
  })
  if(page.url()!==url)await page.goto(url)
  await page.waitForTimeout(850)
  await test('offline task mutation works in loaded page',async()=>{
   await page.context().setOffline(true)
   await page.evaluate(()=>jump('today'))
   await page.locator('#v8CaptureInput').fill('todo: offline capture')
   await page.locator('#v8CaptureGo').click()
   assert.ok(await page.evaluate(()=>todos.some(t=>t.task==='offline capture')))
   await page.context().setOffline(false)
   await page.reload();await page.waitForTimeout(850)
   assert.ok(await page.evaluate(()=>todos.some(t=>t.task==='offline capture')))
  })
  await test('slow local-network startup and navigation',async()=>{
   const slow=await browser.newContext({viewport:{width:320,height:600},serviceWorkers:'block',colorScheme:'light'})
   try{
    await slow.route('**/*',async route=>{
     if(!route.request().url().startsWith('http://127.0.0.1:8472/'))return route.abort()
     await new Promise(resolve=>setTimeout(resolve,250))
     return route.continue()
    })
    const sp=await slow.newPage()
    const start=Date.now()
    await sp.goto(url);await sp.waitForFunction(()=>typeof window.jump==='function')
    await sp.evaluate(()=>jump('todos'))
    assert.equal(await sp.evaluate(()=>document.body.dataset.activeSub),'todos')
    return (Date.now()-start)+' ms startup with 250ms artificial latency per local request'
   }finally{await slow.close()}
  })
  await test('no runtime errors',()=>assert.deepEqual(errors,[]))
  console.log('END',findings.length,findings)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
