// Seeds subjects + records referencing CSE205 across features via each UI; writes a localStorage snapshot for later contexts.
const w=require('../../../walk.cjs'),fs=require('fs'),{seed2}=require('./f11_seed2.cjs'),S='/private/tmp/claude-501/s/415007735428/scratchpad/'
;(async()=>{const b=await w.chromium.launch();const p=await w.open(b,1440,'dark')
p.on('dialog',d=>d.type()==='prompt'?d.accept('Term 3'):d.dismiss())
await seed2(p)
await p.getByRole('button',{name:'+ Add card'}).click();await p.waitForTimeout(300)
console.log('card form',await p.evaluate(()=>[...document.querySelectorAll('textarea,input')].filter(e=>e.offsetParent).map(e=>e.tagName+'#'+e.id+'|'+(e.placeholder||'')).join(' ; ')),await p.evaluate(()=>[...document.querySelectorAll('button')].filter(e=>e.offsetParent).map(e=>e.innerText).join('|')))
await p.locator('#srsCardFront').fill('What is a linked list?');await p.locator('#srsCardBack').fill('Nodes linked by pointers')
await p.getByRole('button',{name:'Save card'}).click();await p.waitForTimeout(300)
await p.keyboard.press('Escape')
// capture a logged session
await w.go(p,'today','today')
const cap=p.locator('#v8CaptureInput');await cap.fill('log 45m CSE205');await cap.press('Enter');await p.waitForTimeout(500)
await p.screenshot({path:S+'cap.png'})
const dump=await p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])))
fs.writeFileSync(S+'snapshot.json',JSON.stringify(dump))
console.log(Object.keys(dump).join(','))
await b.close()})()
