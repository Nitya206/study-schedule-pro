const {ctx,chromium}=require('./lib.cjs')
const S='/private/tmp/claude-501/s/415007735428/scratchpad/'
;(async()=>{
const b=await chromium.launch();const p=await ctx(b,{})
const where=async()=>p.evaluate(()=>document.body.dataset.activeTab+'/'+document.body.dataset.activeSub)
for(const k of ['1','2','3','4','5','6','d','l','t','p','r','m']){
 await p.keyboard.press('d');await p.waitForTimeout(150)
 await p.keyboard.press(k);await p.waitForTimeout(350);console.log(k,'->',await where(),'| focus',await p.evaluate(()=>document.activeElement.id||document.activeElement.tagName))
 await p.evaluate(()=>{document.activeElement.blur?.()});await p.keyboard.press('Escape')
}
await p.keyboard.press('d')
// hub search + apps + bell + sync
for(const sel of ['.hn-injected[aria-label=Search]','.hn-injected[aria-label=Apps]','.tpush-navbell','.tsync-navdot']){
 await p.locator(sel).click({timeout:2000}).catch(e=>console.log('click fail',sel));await p.waitForTimeout(500)
 console.log(sel,'=>',await p.evaluate(()=>{const o=[...document.querySelectorAll('body > *')].filter(e=>e.getClientRects().length&&/hn-|hub|tsync|tpush|modal|overlay|dialog/i.test(e.id+e.className)).map(e=>e.tagName+'#'+e.id+'.'+String(e.className).slice(0,40)+' :: '+e.innerText.replace(/\n+/g,' | ').slice(0,260));return o.join('\n')}))
 await p.screenshot({path:S+'util-'+sel.replace(/\W+/g,'')+'.png'})
 await p.keyboard.press('Escape');await p.waitForTimeout(200)
}
await b.close()})()
