const L=require('./f04_lib.cjs')
const vis=(p,sel)=>p.evaluate(s=>[...document.querySelectorAll(s)].filter(e=>e.offsetWidth).map(e=>(e.id||'')+':'+e.textContent.trim().replace(/\s+/g,' ').slice(0,24)+(e.getAttribute('onclick')?'['+e.getAttribute('onclick').slice(0,28)+']':'')),sel)
;(async()=>{const b=await L.chromium.launch();const p=await L.fresh(b);await p.reload();await p.waitForTimeout(1500)
p.on('dialog',d=>{console.log('DIALOG',d.type(),d.message());d.accept()})
await L.go(p,'plan','timer')
console.log('idle timer buttons',await vis(p,'#lobdell-section button, #lobdellSection button, .lobdell-controls button, .timer-tools button, .quick-action-btn'))
await p.click('#lobdellStartBtn');await p.waitForTimeout(500)
console.log('running timer buttons',await vis(p,'#lobdellSection button, .lobdell-controls button, .timer-tools button, .quick-action-btn'))
await p.screenshot({path:'rework/audit/video/F04/timer-tab-running-1440.png'})
// step skipping
const skip=await p.locator('[onclick*=lobdellSkipStep]').count();console.log('skip btn count',skip)
await p.evaluate(()=>lobdellSkipStep());await p.waitForTimeout(300);console.log('step after skip',await p.evaluate(()=>lobdellState.currentStep+' '+lobdellState.timeRemaining))
await p.evaluate(()=>lobdellSkipStep());await p.waitForTimeout(300);console.log('step after skip2',await p.evaluate(()=>lobdellState.currentStep+' '+lobdellState.timeRemaining+' sess '+lobdellState.isRunning))
// stopwatch
await p.evaluate(()=>lobdellStop(true));
await p.click('text=Stopwatch');await p.waitForTimeout(400);console.log('stopwatch UI',await vis(p,'#stopwatchModal button, [id*=topwatch i] button'))
await p.screenshot({path:'rework/audit/video/F04/stopwatch-1440.png'})
console.log('stopwatch saved to?',await p.evaluate(()=>String(typeof lapStopwatch)+' '+(localStorage.getItem('stopwatchLaps')||'')))
// custom timer
await b.close()})()
