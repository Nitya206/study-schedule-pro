const w=require('../../../walk.cjs'),fs=require('fs'),S='/private/tmp/claude-501/s/415007735428/scratchpad/'
const snap=JSON.parse(fs.readFileSync(S+'snapshot.json'))
;(async()=>{const b=await w.chromium.launch();const p=await w.open(b,1440,'dark')
p.on('dialog',d=>{console.log('DIALOG',d.type(),d.message().slice(0,100));d.dismiss()})
await p.evaluate(s=>{for(const[k,v]of Object.entries(s))localStorage.setItem(k,v)},snap);await p.reload();await p.waitForTimeout(1300)
// Today pencil
await p.locator('button[aria-label*="goal" i], .goalEdit, [aria-label*="Edit" i]').first().click().catch(e=>console.log('no pencil',e.message.slice(0,80)))
await p.waitForTimeout(400)
console.log('after pencil: tab',await p.evaluate(()=>document.body.dataset.activeTab+'/'+document.body.dataset.activeSub),'dialog?',await p.evaluate(()=>!!document.querySelector('[role=dialog]')&&document.querySelector('[role=dialog]').innerText.slice(0,200)))
await p.screenshot({path:S+'pencil.png'})
await p.keyboard.press('Escape')
// command palette search for a setting
await p.keyboard.press('Control+k');await p.waitForTimeout(300)
await p.keyboard.type('haptic');await p.waitForTimeout(400)
console.log('palette:',await p.evaluate(()=>(document.querySelector('[role=dialog],#v8Palette,.cmd-palette,#commandPalette')||document.body).innerText.slice(0,0)))
await p.screenshot({path:S+'pal.png'})
console.log('palette results',await p.evaluate(()=>[...document.querySelectorAll('#commandPalette *, .command-palette *, [id*=alette] *')].filter(e=>e.children.length===0&&e.innerText).map(e=>e.innerText).slice(0,15).join(' | ')))
await b.close()})()
