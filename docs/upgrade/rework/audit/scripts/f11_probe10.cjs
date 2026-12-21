const w=require('../../../walk.cjs'),fs=require('fs'),S='/private/tmp/claude-501/s/415007735428/scratchpad/'
const snap=JSON.parse(fs.readFileSync(S+'snapshot.json'))
;(async()=>{const b=await w.chromium.launch()
for(const [width,theme] of [[390,'dark'],[390,'light'],[1440,'light']]){
 const p=await w.open(b,width,theme);await p.evaluate(s=>{for(const[k,v]of Object.entries(s))localStorage.setItem(k,v)},snap);await p.reload();await p.waitForTimeout(1200)
 await w.go(p,'more','settings')
 const ov=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,small:[...document.querySelectorAll('#tideGroups button,#tideGroups input,#tideGroups select')].filter(e=>e.offsetParent&&(e.getBoundingClientRect().height<36||e.getBoundingClientRect().width<36)).map(e=>(e.id||e.getAttribute('aria-label')||e.innerText||e.className).slice(0,20)+':'+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)).slice(0,14)}))
 console.log(width,theme,JSON.stringify(ov))
 await p.screenshot({path:S+`set-${width}-${theme}.png`})
 await p.context().close()}
await b.close()})()
