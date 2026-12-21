const L=require('./f04_lib.cjs')
;(async()=>{const b=await L.chromium.launch();const p=await L.fresh(b);await p.reload();await p.waitForTimeout(1500)
p.on('dialog',d=>console.log('DIALOG',d.type(),d.message()))
// palette Esc in focus
await L.go(p,'plan','timer');await p.click('#enterFocus');await p.keyboard.press('Control+k');await p.waitForTimeout(300);await p.keyboard.press('Escape');await p.waitForTimeout(400)
console.log('after Esc w/ palette: focus',await p.locator('#focusOverlay.active').count(),'palette',await p.evaluate(()=>getComputedStyle(document.getElementById('commandOverlay')).display))
await p.reload();await p.waitForTimeout(1500);await L.go(p,'plan','timer');await p.click('#enterFocus');
await p.click('#focusBegin');await p.evaluate(()=>{});
await p.keyboard.press('Escape')
await p.evaluate(()=>{lobdellState.deadline=Date.now()+1500});await p.waitForTimeout(2500)
await L.go(p,'review','logs');await p.waitForTimeout(400)
console.log('visible log btns',await p.evaluate(()=>[...document.querySelectorAll('button')].filter(e=>e.offsetWidth&&/log study|log time/i.test(e.textContent)).map(e=>e.textContent.trim())));await p.locator('button:visible',{hasText:/Log study time/}).first().click();await p.waitForTimeout(400)
console.log('log modal:',await p.evaluate(()=>[...document.querySelectorAll('.auth-modal.active,[role=dialog]')].filter(e=>e.offsetWidth).map(e=>e.innerText.replace(/\n/g,' ; ').slice(0,300)+' | fields '+[...e.querySelectorAll('input,select,textarea')].map(x=>x.id+':'+x.type).join(',')).join('||')))
await p.screenshot({path:'rework/audit/video/F04/logtime-modal.png'})
// try right-click/click on session row
console.log('row html',await p.evaluate(()=>(document.querySelector('#sessionLog')||{}).innerHTML?.slice(0,500)))
// search whole app for session edit fns
console.log('fns',await p.evaluate(()=>['editSession','deleteSession','removeSession','updateSession','editTimerHistory','clearTimerHistory'].map(f=>f+':'+typeof window[f]).join(' ')))
console.log('timer stat/history UI',await p.evaluate(()=>[...document.querySelectorAll('[id*=timerHistory i],[id*=TimerStats i],[id*=history i]')].map(e=>e.id+':'+e.innerText.slice(0,80).replace(/\n/g,' ')).join(' || ')))
await b.close()})()
