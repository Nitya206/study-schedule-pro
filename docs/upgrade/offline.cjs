const {chromium,url}=require('./walk.cjs')
const assert=require('node:assert/strict')
;(async()=>{
const browser=await chromium.launch({args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']})
try{
const c=await browser.newContext({serviceWorkers:'allow'})
await c.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8472/')?r.continue():r.abort())
const p=await c.newPage()
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.goto(url)
await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:10000})
await p.waitForTimeout(1300)
await c.setOffline(true)
await p.reload()
await p.locator('#v8CaptureInput').fill('todo: Offline planner')
await p.locator('#v8CaptureGo').click()
await p.reload()
await p.waitForTimeout(800)
assert.ok(await p.evaluate(()=>todos.some(x=>x.task==='Offline planner')))
assert.deepEqual(errors,[])
console.log('PASS offline page reload via service worker and task persistence')
}finally{await browser.close()}
})()
