const w=require('../../../walk.cjs');const fs=require('fs')
const SP='/private/tmp/claude-501/s/415007735428/scratchpad/'
const mon=[["09:00-10:00","class","CSE205 Data Structures"],["10:00-11:00","class","MTH166 Differential Equations"],["11:00-12:00","class","PHY110 Physics"],["14:00-16:00","study","CSE121 Programming in C"],["16:30-17:30","study","ECE249 Electrical Engineering"]].map(([time,type,activity])=>({time,type,activity,adjustable:true,skippable:true}))
async function session(name,W=1440,theme='dark',seedDays=['monday','tuesday'],cur='monday'){
 const b=await w.chromium.launch();const dir='rework/audit/video/F02/_'+name+W
 const p=await w.open(b,W,theme,dir)
 await p.evaluate(([mon,days,cur])=>{const s={currentDay:cur,adjustments:{},skippedSlots:{},bufferChoices:{},hideCompleted:false,slotsByDay:{monday:[],tuesday:[],wednesday:[],thursday:[],friday:[],saturday:[],sunday:[]}};days.forEach(d=>s.slotsByDay[d]=JSON.parse(JSON.stringify(mon)));localStorage.setItem('scheduleState_v4',JSON.stringify(s))},[mon,seedDays,cur])
 await p.reload();await p.waitForTimeout(800);await w.go(p,'plan','schedule')
 const C={clicks:0,keys:0}
 const click=async(l,o)=>{await l.click(o);C.clicks++}
 const key=async k=>{await p.keyboard.press(k);C.keys++}
 const type=async t=>{await p.keyboard.type(t,{delay:15});C.keys+=t.length}
 const finish=async()=>{const v=await p.video().path();await p.context().close();fs.renameSync(v,'rework/audit/video/F02/'+name+'_'+W+'.webm');await b.close();fs.rmSync(dir,{recursive:true,force:true})}
 return {b,p,C,click,key,type,finish,SP}
}
module.exports={session,mon,w}
