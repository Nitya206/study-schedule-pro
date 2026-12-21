const w=require('../../../walk.cjs')
;(async()=>{const b=await w.chromium.launch();const p=await w.open(b,390,'light',__dirname+'/../video/F06/m390');
const dl=[];p.on('dialog',d=>{dl.push(d.type()+':'+d.message().slice(0,50));d.accept('')})
await p.evaluate(()=>{const mk=(i,n,a,t)=>({id:1000+i,name:n,present:a,total:t,goal:75,currentPresent:a,currentTotal:t,futureTotal:0,history:[]});
localStorage.attendanceState_v1=JSON.stringify({subjects:[mk(1,'CSE205: Data Structures',15,18),mk(2,'MTH166: Differential Equations',20,24),mk(3,'PHY110: Physics',14,20),mk(4,'CSE121: Programming in C',22,25)],timetable:{[new Date().getDay()]:[1001,1002,1003,1004]},dayLog:{}})})
await p.reload();await p.waitForTimeout(700);await w.go(p,'plan','attendance')
console.log('h',await p.evaluate(()=>document.querySelector('#attendanceSection').scrollHeight), 'overflowX',await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))
await p.screenshot({path:__dirname+'/f06-390-top.png'})
await p.locator('[onclick="ttMarkDay(true)"]').click();await p.waitForTimeout(200)
await p.locator('[onclick="ttUndoDay()"]').click();await p.waitForTimeout(200)
console.log(dl)
await p.locator('#att-subj-1003').scrollIntoViewIfNeeded();await p.screenshot({path:__dirname+'/f06-390-card.png'})
await p.context().close();await b.close()})()
