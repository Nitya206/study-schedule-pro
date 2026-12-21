const {ctx,chromium}=require('./lib.cjs')
;(async()=>{
const b=await chromium.launch();const p=await ctx(b,{})
const rec=async()=>(await p.locator('.vista').innerText()).replace(/\n+/g,' | ')
await p.keyboard.press('/');await p.keyboard.type('logged 120m cse205');await p.keyboard.press('Enter');
for(const w of [150,600,1500]){await p.waitForTimeout(w);console.log(w,await rec())}
await p.click('#v8Nav [data-tab=plan]');await p.click('#v8Nav [data-tab=today]');await p.waitForTimeout(300);console.log('after nav',await rec())
console.log(await p.evaluate(()=>JSON.stringify({top:v8._currentTop,deadl:v7.deadlines,w:v7.weights,hist:v7.history.length})))
console.log(await p.evaluate(()=>JSON.stringify({a:allocation.CSE205,r:1,reason:document.getElementById('v8SuggestedReason').innerText})));await p.evaluate(()=>v8Render());await p.waitForTimeout(200);console.log('forced',await rec());await b.close()})()
