const {ctx,chromium}=require('./lib.cjs')
const S='/private/tmp/claude-501/s/415007735428/scratchpad/'
;(async()=>{
const b=await chromium.launch();const p=await ctx(b,{})
await p.click('#v8Nav [data-tab=plan]');await p.click('#v8SubNav [data-sub=exams]');await p.waitForTimeout(250)
await p.click('#arrangeSections');await p.waitForTimeout(250)
const st=async l=>console.log(l,await p.evaluate(()=>({arr:document.getElementById('v8SubNavWrap').className,aria:document.getElementById('arrangeSections').getAttribute('aria-expanded'),tools:getComputedStyle(document.getElementById('v8NavTools')).display+'/'+getComputedStyle(document.getElementById('v8NavTools')).visibility,btns:[...document.querySelectorAll('#v8NavTools button')].map(b=>b.title+(b.disabled?'(dis)':'')+(b.getClientRects().length?'':'(hidden)'))})))
await st('after arrange')
await p.click('#v8NavTools button[title="Move left"]');await p.waitForTimeout(300);await st('after move');await p.screenshot({path:S+'afterMove.png'})
await b.close()})()
