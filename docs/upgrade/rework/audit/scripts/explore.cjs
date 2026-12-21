const {open,go,chromium}=require('../../../walk.cjs');const {seed}=require('./seed.cjs')
;(async()=>{const b=await chromium.launch();for(const w of [1440,390]){const p=await open(b,w,'dark');await seed(p)
for(const s of ['analytics','logs']){await go(p,'review',s);await p.screenshot({path:`rework/audit/shot-${s}-${w}.png`,fullPage:true})
if(w===1440){console.log('=====',s);console.log((await p.locator('#'+s+'Section').innerText()).slice(0,5000))}}
await p.context().close()}await b.close()})()
