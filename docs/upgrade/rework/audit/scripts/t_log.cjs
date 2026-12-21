const {open,go,chromium}=require('../../../walk.cjs');const {seed}=require('./seed.cjs')
;(async()=>{const b=await chromium.launch();const p=await open(b,1440,'dark');await seed(p)
p.on('dialog',d=>{console.log('NATIVE DIALOG',d.type(),d.message());d.dismiss()})
await go(p,'review','logs')
await p.locator('.chronicle-capture').click();await p.waitForTimeout(500)
console.log('tab now',await p.evaluate(()=>document.body.dataset.activeSub||document.body.dataset.activeTab), 'input=',await p.inputValue('#v8CaptureInput'))
for(const txt of ['logged 40m CSE205 yesterday','logged 40m CSE205 at 6pm yesterday','logged 40 min on MTH166']){
 await p.fill('#v8CaptureInput',txt);await p.waitForTimeout(400)
 console.log('----',txt);console.log((await p.locator('#v8CaptureInput').evaluate(e=>{const r=e.closest('form,section,div');return r.parentElement.innerText.slice(0,500)})))
}
await p.screenshot({path:'rework/audit/shot-capture.png'})
await b.close()})()
