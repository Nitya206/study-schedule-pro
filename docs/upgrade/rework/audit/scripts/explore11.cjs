const {ctx,chromium}=require('./lib.cjs')
const S='/private/tmp/claude-501/s/415007735428/scratchpad/'
;(async()=>{
const b=await chromium.launch();const p=await ctx(b,{width:390})
console.log(await p.evaluate(()=>[...document.querySelectorAll('#utilities > *, #v8Nav > *, #mast button')].map(e=>{const r=e.getBoundingClientRect();return (e.id||e.className.slice(0,25)||e.tagName)+' '+Math.round(r.x)+','+Math.round(r.y)+' '+Math.round(r.width)+'x'+Math.round(r.height)+' disp='+getComputedStyle(e).display+' vis='+getComputedStyle(e).visibility}).join('\n')))
await p.screenshot({path:S+'m-today.png'})
await p.screenshot({path:S+'m-today-full.png',fullPage:true})
console.log(await p.evaluate(()=>innerWidth+'x'+innerHeight+' scrollW='+document.documentElement.scrollWidth))
await b.close()})()
