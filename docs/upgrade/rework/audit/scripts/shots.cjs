const {ctx,chromium}=require('./lib.cjs')
const S='/private/tmp/claude-501/s/415007735428/scratchpad/'
;(async()=>{
const b=await chromium.launch()
for(const th of ['light']){const p=await ctx(b,{theme:th});await p.screenshot({path:S+'d-'+th+'.png'})
await p.keyboard.press('Control+k');await p.waitForTimeout(400);await p.screenshot({path:S+'pal-'+th+'.png'})}
await b.close()})()
