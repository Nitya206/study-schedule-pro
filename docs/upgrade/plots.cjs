const {open,chromium,go}=require('./walk.cjs')
const assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch()
try{
for(const w of [390,1440]){
const p=await open(b,w,w===390?'light':'dark')
p.setDefaultTimeout(4500)
await go(p,'review','logs')
const plot=p.locator('#logsContent .analytics-grid')
await plot.scrollIntoViewIfNeeded()
await plot.screenshot({path:'future/screens/'+w+'-plots.png'})
assert.equal(await plot.locator('.plotReading:visible').count(),2)
await plot.getByRole('button',{name:'Set up subjects'}).click()
assert.equal(await p.evaluate(()=>document.body.dataset.activeSub),'settings')
await go(p,'review','logs')
await plot.getByRole('button',{name:'Log study time'}).click()
await p.fill('#v8CaptureInput','logged 45m Other')
await p.press('#v8CaptureInput','Enter')
await p.waitForTimeout(400)
await go(p,'review','logs')
await plot.scrollIntoViewIfNeeded()
await p.waitForFunction(()=>typeof historyChart!=='undefined'&&historyChart?.width>0)
await p.waitForTimeout(450)
await plot.screenshot({path:'future/screens/'+w+'-graph.png'})
assert.ok(await plot.locator('#historyChart').isVisible())

console.log(w,'empty plot actions and plotted history passed')
await p.context().close()
}
}finally{await b.close()}
})()
