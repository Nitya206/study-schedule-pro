const w=require('../../../walk.cjs')
;(async()=>{const b=await w.chromium.launch();const p=await w.open(b,1440,'dark');
p.on('dialog',d=>{console.log('DIALOG',d.type(),d.message().slice(0,80));d.dismiss()})
await w.go(p,'plan','attendance')
console.log((await p.locator('#attendanceSection').innerText()).slice(0,1500))
const els=await p.evaluate(()=>[...document.querySelectorAll('#attendanceSection button,#attendanceSection input,#attendanceSection select')].map(e=>(e.tagName+'#'+e.id+'.'+e.className+' '+(e.getAttribute('onclick')||'')+' '+(e.innerText||e.placeholder||'')).slice(0,120)))
console.log(els.join('\n'))
await b.close()})()
