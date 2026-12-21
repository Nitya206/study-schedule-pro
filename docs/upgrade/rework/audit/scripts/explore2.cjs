const {ctx,chromium}=require('./lib.cjs')
;(async()=>{
const b=await chromium.launch();const p=await ctx(b,{})
const txt=async s=>(await p.locator(s).innerText()).replace(/\n+/g,' | ')
console.log('TODAY',await txt('#main-content'))
console.log('rec',await txt('.vista'))
console.log('reasons',await p.evaluate(()=>document.getElementById('v8SuggestedReason').innerHTML))
// capture tests
const tests=['cse205: Finish Unit 2 assignment due fri','todo: read chapter 2 due tue','logged 45m cse205','log 45 phy','card cse205 | What is a stack? | LIFO','cse205 30','phy 45m','mth','xyz','todo: buy pen tomorrow !high','todo: lab report due 25/12','logged 1h30m mth166','logged 90 mth166','cse205: x due next week','card cse205 | q only']
for(const t of tests){await p.fill('#v8CaptureInput',t);await p.waitForTimeout(80);console.log(JSON.stringify(t),'=>',await p.locator('#v8CapturePreview').innerText())}
await b.close()})()
