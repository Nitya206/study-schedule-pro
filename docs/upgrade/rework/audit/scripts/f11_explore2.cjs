const w=require('../../../walk.cjs')
;(async()=>{const b=await w.chromium.launch();const p=await w.open(b,1440,'dark')
p.on('dialog',d=>{console.log('DIALOG',d.type(),d.message());d.dismiss()})
await w.go(p,'more','settings')
// expand all
const hs=await p.locator('#tideGroups h3 button').all()
for(const h of hs){if(await h.getAttribute('aria-expanded')==='false')await h.click()}
await p.waitForTimeout(400)
const els=await p.evaluate(()=>[...document.querySelectorAll('#tideGroups *, #tideControls *, #settingFinder *')].filter(e=>/BUTTON|INPUT|SELECT|TEXTAREA/.test(e.tagName)&&e.offsetParent).map(e=>e.tagName+'#'+e.id+'|'+(e.type||'')+'|'+(e.getAttribute('onclick')||'').slice(0,50)+'|'+(e.innerText||e.placeholder||e.getAttribute('aria-label')||'').slice(0,40).replace(/\n/g,' ')))
console.log(els.length);console.log(els.join('\n'))
console.log((await p.locator('#tideGroups').innerText()).slice(0,6000))
await p.screenshot({path:'/private/tmp/claude-501/s/415007735428/scratchpad/set.png',fullPage:true})
await b.close()})()
