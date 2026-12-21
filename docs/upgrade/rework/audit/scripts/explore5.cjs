const {ctx,chromium}=require('./lib.cjs')
;(async()=>{
const b=await chromium.launch();const p=await ctx(b,{})
const rec=async()=>(await p.locator('.vista').innerText()).replace(/\n+/g,' | ').slice(0,90)
await p.keyboard.press('/');await p.keyboard.type('logged 300m cse205');await p.keyboard.press('Enter');await p.waitForTimeout(500)
console.log('after log 5h (target 5h)',await rec())
await p.click('#v8Nav [data-tab=review]');await p.click('#v8SubNav [data-sub=analytics]');await p.waitForTimeout(600)
await p.click('#v8Nav [data-tab=today]');await p.waitForTimeout(400);console.log('after analytics visit',await rec())
await p.reload();await p.waitForTimeout(1000);console.log('after reload',await rec())
// time context: current block
console.log(await p.evaluate(()=>JSON.stringify({cur:getCurrentBlock(),next:getNextBlock(),day:getCurrentDayKey()})))
console.log('slots today',await p.evaluate(()=>JSON.stringify((scheduleData[getCurrentDayKey()]?.slots||[]).slice(0,4))))
await b.close()})()
