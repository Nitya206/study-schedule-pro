const w=require('../../../walk.cjs')
;(async()=>{const b=await w.chromium.launch();const p=await w.open(b,1440,'dark');
await p.evaluate(()=>{localStorage.attendanceState_v1=JSON.stringify({subjects:[{id:1,name:'PHY110: Physics',present:14,total:20,goal:75,currentPresent:14,currentTotal:20,futureTotal:0,history:[]}],timetable:{},dayLog:{}})})
await p.reload();await p.waitForTimeout(600);await w.go(p,'plan','attendance')
await p.locator('[onclick^=markAbsent]').click();await p.waitForTimeout(200)
console.log('header disabled after markAbsent',await p.locator('#undoAttendanceBtn').isDisabled())
console.log('gaugeText',(await p.locator('#att-subj-1').innerText()).replace(/\n+/g,'|').slice(0,200))
// duty on a present-only subject
await p.locator('[onclick^=undoLastAttendance]').nth(0).click().catch(()=>{});
await b.close()})()
