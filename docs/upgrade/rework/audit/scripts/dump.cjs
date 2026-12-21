const {open,go,chromium}=require('../../../walk.cjs')
;(async()=>{const b=await chromium.launch();const p=await open(b,1440,'dark')
for(const s of ['analytics','logs']){await go(p,'review',s)
console.log('=====',s);console.log((await p.locator('body').innerText()).slice(0,6000))
const els=await p.$$eval('button,select,input,textarea,[onclick],summary,a',e=>e.filter(x=>x.offsetParent).map(x=>(x.tagName+'#'+x.id+'.'+(x.className+'').slice(0,30)+' | '+(x.innerText||x.getAttribute('aria-label')||x.placeholder||'').slice(0,40).replace(/\n/g,' ')+' | '+(x.getAttribute('onclick')||'').slice(0,50))))
console.log(els.join('\n'))}
await b.close()})()
