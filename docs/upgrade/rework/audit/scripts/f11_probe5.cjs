const w=require('../../../walk.cjs'),S='/private/tmp/claude-501/s/415007735428/scratchpad/'
;(async()=>{const b=await w.chromium.launch();const p=await w.open(b,1440,'dark')
p.on('dialog',d=>d.type()==='prompt'?d.accept('Term 3'):d.dismiss())
await w.go(p,'plan','marks');await p.getByRole('button',{name:'+ Semester'}).click();await p.waitForTimeout(500)
console.log(await p.evaluate(()=>[...document.querySelectorAll('#marksSection button,#marksSection input,#marksSection select')].map(e=>e.tagName+'#'+e.id+'|'+(e.offsetParent?'v':'h')+'|'+(e.innerText||e.placeholder||e.getAttribute('aria-label')||'').slice(0,30)).join('\n')))
await p.screenshot({path:S+'marks.png'});await b.close()})()
