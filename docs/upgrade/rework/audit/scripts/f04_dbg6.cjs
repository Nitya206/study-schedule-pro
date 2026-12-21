const L=require('./f04_lib.cjs')
const vis=(p,sel)=>p.evaluate(s=>[...document.querySelectorAll(s)].filter(e=>e.offsetWidth).map(e=>(e.id||'')+':'+e.textContent.trim().replace(/\s+/g,' ').slice(0,28)),sel)
;(async()=>{const b=await L.chromium.launch();let p=await L.fresh(b);await p.reload();await p.waitForTimeout(1500)
await p.context().close()
// custom timer via picker, count steps
p=await L.fresh(b);await p.reload();await p.waitForTimeout(1500);let c=0
await L.go(p,'plan','timer');c+=2;await p.click('#enterFocus');c++;await p.waitForTimeout(300);await p.click('#moreCycles');c++;await p.waitForTimeout(300)
console.log('picker buttons',await vis(p,'#fmCyclePicker button'))
await p.click('#fmCyclePicker >> text=Custom');c++;await p.waitForTimeout(400)
console.log('custom modal fields',await p.evaluate(()=>[...document.querySelectorAll('#customTimerModal input')].map(i=>i.id+'='+i.value)))
await p.fill('#customWorkTime','40');await p.fill('#customProcessTime','10');await p.fill('#customBreakTime','8');c+=6
await p.click('#customTimerModal >> text=Apply Custom Timer');c++;await p.waitForTimeout(700)
console.log('custom started',await p.evaluate(()=>JSON.stringify([lobdellState.isRunning,lobdellState.durations,lobdellState.subject,localStorage.getItem('study_custom_timer')])),'clicks+keys~',c,'(keys: 6 digits)')
await p.screenshot({path:'rework/audit/video/F04/custom-running.png'})
await b.close()})()
