const w=require('../../../walk.cjs')
const width=+process.argv[2]||1440
;(async()=>{const b=await w.chromium.launch();const p=await w.open(b,width,'dark',__dirname+'/../video/F06/more'+width);
const dl=[];p.on('dialog',d=>{dl.push(d.type()+':'+d.message().replace(/\n/g,' ').slice(0,70));d.accept(d.defaultValue()||'')})
// seed precondition: 4 subjects (not measured)
await p.evaluate(()=>{const mk=(i,n,a,t)=>({id:1000+i,name:n,present:a,total:t,goal:75,currentPresent:a,currentTotal:t,futureTotal:0,history:[]});
localStorage.attendanceState_v1=JSON.stringify({subjects:[mk(1,'CSE205: Data Structures',15,18),mk(2,'MTH166: Differential Equations',20,24),mk(3,'PHY110: Physics',14,20),mk(4,'CSE121: Programming in C',22,25)],timetable:{},dayLog:{}})})
await p.reload();await p.waitForTimeout(700);await w.go(p,'plan','attendance')
const n=async(l)=>console.log(l,'dialogs so far',JSON.stringify(dl))
// metrics of page
console.log('page height',await p.evaluate(()=>document.querySelector('#attendanceSection').scrollHeight),'card heights',await p.evaluate(()=>[...document.querySelectorAll('[id^=att-subj-]')].map(e=>e.id+':'+Math.round(e.getBoundingClientRect().height))))
// CSE121 skip with 10 upcoming
await p.locator('#att-subj-1004 [onclick^=addFutureClasses]').first().click();await p.waitForTimeout(200)
console.log('CSE121 skip',(await p.locator('#att-subj-1004').innerText()).replace(/\n+/g,' | ').match(/SKIP CALCULATOR.*?(?=✓ PRESENT)/)?.[0])
// mark present on card
await p.locator('#att-subj-1004 [onclick^=markPresent]').click();await p.waitForTimeout(150)
await p.locator('#att-subj-1004 [onclick^=markAbsent]').click();await p.waitForTimeout(150)
console.log('history',await p.evaluate(()=>attendanceState.subjects[3].history.map(h=>h.type+(h.day?'@'+h.day:''))))
// duty
await p.locator('#att-subj-1004 [onclick^=markDutyLeave]').click();await p.waitForTimeout(250)
console.log('duty picker',(await p.locator('#attDutyPicker').innerText()).replace(/\n+/g,' | ').slice(0,200))
await p.locator('#attDutyPicker button').first().click();await p.waitForTimeout(150)
// sync
await p.locator('#att-subj-1003 [onclick^=syncSubjectWithUMS]').click();await p.waitForTimeout(150)
// archive then hub restore
await p.locator('#att-subj-1002 [onclick^=archiveSubject]').click();await p.waitForTimeout(250)
await n('after archive')
console.log('toast',await p.locator('.toast,#toast,[class*=toast]').allInnerTexts().catch(()=>[]))
await p.click('[onclick="openArchiveHub()"]');await p.waitForTimeout(250)
console.log('hub',(await p.locator('#archiveHubModal').innerText()).replace(/\n+/g,' | ').slice(0,300))
await p.locator('#archiveHubModal [onclick^=restoreSubject]').click();await p.waitForTimeout(200)
await p.screenshot({path:__dirname+'/f06-'+width+'-hub.png'})
await p.evaluate(()=>closeArchiveHub())
// delete
await p.locator('#att-subj-1001 [onclick^=deleteSubject]').click();await p.waitForTimeout(250)
await n('after delete')
console.log('toast actions',await p.locator('button:has-text("Undo")').count())
// header undo
console.log('header undo disabled',await p.locator('#undoAttendanceBtn').isDisabled())
// makeup modal
await p.click('[onclick="ttOpenMakeup()"]');await p.waitForTimeout(200);await p.screenshot({path:__dirname+'/f06-'+width+'-makeup.png'});await p.evaluate(()=>ttMakeupClose())
// timetable room/time prompt
await p.click('[onclick="ttToggleEditor()"]');await p.waitForTimeout(100)
await p.locator('.tt-add select').nth(new Date().getDay()).selectOption({index:1});await p.waitForTimeout(100)
await p.locator('.tt-chip-timebtn').first().click();await p.locator('.tt-chip-room').first().click().catch(()=>{})
await p.screenshot({path:__dirname+'/f06-'+width+'-ttedit.png'})
await n('after tt edits')
await p.locator('[onclick="ttMarkDay(true)"]').click().catch(()=>{});await p.waitForTimeout(150)
await p.click('[onclick="ttToggleEditor()"]');await p.waitForTimeout(100)
await p.locator('[onclick="ttMarkDay(true)"]').click();await p.waitForTimeout(150)
await p.locator('[onclick="ttUndoDay()"]').click();await p.waitForTimeout(250)
await n('after undo day')
await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:__dirname+'/f06-'+width+'-top.png',fullPage:true})
await p.context().close();await b.close()})()
