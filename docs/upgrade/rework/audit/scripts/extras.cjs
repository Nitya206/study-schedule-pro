const {ctx,chromium,url}=require('./lib.cjs')
;(async()=>{
const b=await chromium.launch()
const where=p=>p.evaluate(()=>document.body.dataset.activeTab+'/'+document.body.dataset.activeSub)
// A. deep links
for(const h of ['#start','#capture?q=cse205%2030','#capture?q=todo%3A%20read%20ch2','#review','#plan','#subject=mth166','#more','#today','#marks','#exams']){
 const p=await ctx(b,{});await p.goto(url+h);await p.waitForTimeout(1500)
 console.log('DEEP',h,'=>',await where(p),'| running',await p.evaluate(()=>lobdellState.isRunning),'| capture="'+await p.inputValue('#v8CaptureInput')+'"','| dialogs',await p.evaluate(()=>document.querySelectorAll('dialog[open],.modal.active').length))
 await p.context().close()}
// B. hidden section reachable?
{const p=await ctx(b,{});let dlg=[];p.on('dialog',async d=>{dlg.push(d.type()+':'+d.message());await d.dismiss()})
 await p.evaluate(()=>{localStorage.v8_nav_prefs=JSON.stringify({off:{exams:true,marks:true},order:{}})});await p.reload();await p.waitForTimeout(800)
 await p.keyboard.press('Control+k');await p.keyboard.type('exams');await p.keyboard.press('Enter');await p.waitForTimeout(500)
 console.log('HIDDEN palette exams ->',await where(p),dlg)
 await p.locator('.hn-injected[aria-label=Search]').click();await p.keyboard.type('marks');await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await p.waitForTimeout(600)
 console.log('HIDDEN hub marks ->',await where(p),dlg)
 await p.keyboard.press('Escape');await p.keyboard.press('Escape')
 await p.keyboard.press('d');await p.keyboard.press('Escape')
 console.log('HIDDEN subnav',await p.evaluate(()=>{document.querySelector('[data-tab=plan]').click();return [...document.querySelectorAll('#v8SubNav button')].map(e=>e.dataset.sub+(e.classList.contains('v8-sub-off')?'(off)':'')).join()}))
 // keys 1..6
 for(const k of ['1','2','3','4']){await p.keyboard.press('d');await p.keyboard.press(k);await p.waitForTimeout(250);console.log('key',k,await where(p))}
 await p.context().close()}
// C. capture with running timer / edge cases
{const p=await ctx(b,{})
 await p.click('.mainStart');await p.waitForTimeout(400);await p.click('#v8Nav [data-tab=today]');await p.waitForTimeout(300)
 console.log('RUNNING today:',(await p.locator('.vista').innerText()).replace(/\n+/g,' | '))
 await p.keyboard.press('/');await p.keyboard.type('mth');await p.keyboard.press('Enter');await p.waitForTimeout(400)
 console.log('capture start while running ->',await where(p),await p.evaluate(()=>[...document.querySelectorAll('.toast')].at(-1)?.innerText.replace(/\n/g,' ')))
 await p.context().close()}
{const p=await ctx(b,{})
 await p.keyboard.press('/');await p.keyboard.type('mth');await p.keyboard.press('Enter');await p.waitForTimeout(500)
 console.log('bare "mth" capture starts:',await p.evaluate(()=>lobdellState.isRunning+' '+lobdellState.subject+' '+Math.round(lobdellState.durations[0]/60)+'min'),await where(p))
 await p.context().close()}
// D. schedule blocks: seed (precondition, not measured)
{const p=await ctx(b,{})
 await p.evaluate(()=>{const n=new Date(),f=m=>{m=((m%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};const m=n.getHours()*60+n.getMinutes();
  scheduleData[getCurrentDayKey()].slots=[{time:f(m-30)+'-'+f(m+30),type:'study',activity:'MTH166 Differential Equations',adjustable:true,skippable:true},{time:f(m+90)+'-'+f(m+150),type:'class',activity:'CSE205 Lecture',adjustable:true,skippable:true}];saveScheduleState();v8Render()})
 await p.waitForTimeout(400)
 console.log('BLOCKS today:',(await p.locator('main, #main-content').first().innerText()).replace(/\n+/g,' | ').slice(0,520))
 console.log('rec subject w/ current block:',await p.locator('#v8SuggestedSubject').innerText(),'|',await p.locator('#v8SuggestedReason').innerText())
 await p.click('#v8CardNext');await p.waitForTimeout(300);console.log('Up next card ->',await where(p))
 await p.click('#v8Nav [data-tab=today]');await p.click('#v8CardTodos');await p.waitForTimeout(300);console.log('Open tasks card ->',await where(p))
 await p.click('#v8Nav [data-tab=today]');await p.click('#v8CardReview');await p.waitForTimeout(300);console.log('Review card ->',await where(p),await p.evaluate(()=>document.querySelectorAll('.srs-modal.open,.srs-overlay.active').length))
 await p.click('#v8Nav [data-tab=today]');await p.click('[aria-label="Edit daily goal"]');await p.waitForTimeout(400);console.log('Edit goal ->',await where(p))
 await p.click('#v8Nav [data-tab=today]');await p.click('.glance button');await p.waitForTimeout(300);console.log('View schedule ->',await where(p))
 await p.click('#v8Nav [data-tab=today]');await p.click('.trends article:first-child button');await p.waitForTimeout(300);console.log('Analytics link ->',await where(p))
 await p.click('#v8Nav [data-tab=today]');await p.click('[aria-label="Manage subjects"]');await p.waitForTimeout(300);console.log('Manage subjects ->',await where(p))
 await p.click('#v8Nav [data-tab=today]');await p.click('#v8SubjRows >> nth=0');await p.waitForTimeout(300);console.log('subj row click ->',await where(p))
 await p.click('#v8Nav [data-tab=today]');await p.click('#v8HeatmapDays >> nth=0');await p.waitForTimeout(300);console.log('heat click ->',await where(p))
 await p.click('#v8Nav [data-tab=today]');await p.locator('.captureLine button[aria-label="Capture examples"]').click();console.log('tips',await p.locator('#captureTips').innerText().then(s=>s.replace(/\n+/g,' | ')))
 await p.context().close()}
await b.close()})()
