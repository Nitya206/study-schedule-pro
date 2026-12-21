const w=require('../../../walk.cjs');const fs=require('fs')
const W=+process.argv[2]||1440
const C={clicks:0,keys:0,containers:new Set(),waits:0}
const SP='/private/tmp/claude-501/s/415007735428/scratchpad/'
;(async()=>{const b=await w.chromium.launch();const p=await w.open(b,W,'dark','rework/audit/video/F02/_t1_'+W)
await w.go(p,'plan','schedule')
const click=async(loc,name)=>{await loc.click();C.clicks++}
const type=async(txt)=>{await p.keyboard.type(txt,{delay:15});C.keys+=txt.length}
const key=async(k)=>{await p.keyboard.press(k);C.keys++}
await click(p.locator('#scheduleContent [data-day=monday], #scheduleContent button[onclick="switchDay(\'monday\')"]').first())
await click(p.locator('button[onclick="openEditScheduleModal()"]').first());C.containers.add('modal')
const blocks=[['0900AM','1000AM','CSE205 Data Structures','c'],['1000AM','1100AM','MTH166 Differential Equations','c'],['1100AM','1200PM','PHY110 Physics','c'],['0200PM','0400PM','CSE121 Programming in C',null],['0430PM','0530PM','ECE249 Electrical Engineering',null]]
for(let i=0;i<blocks.length;i++){const [s,e,a,t]=blocks[i]
 if(i>0)await click(p.locator('button[onclick="addEditSlotRow()"]'))
 const row=p.locator('#editSlotRows .edit-slot-row').nth(i)
 await row.locator('.edit-slot-start').click({position:{x:12,y:15}});C.clicks++;await type(s.replace(/(AM|PM)/,m=>m[0]))
 await key('Tab');await key('Tab');await type(e.replace(/(AM|PM)/,m=>m[0]))
 await key('Tab');await key('Tab');await type(a)
 if(t){await key('Tab');await type(t)}
 const vals=await row.evaluate(r=>[r.querySelector('.edit-slot-start').value,r.querySelector('.edit-slot-end').value,r.querySelector('.edit-slot-activity').value,r.querySelector('.edit-slot-type').value])
 console.log(i,vals)
}
await p.screenshot({path:SP+'f02_t1_modal'+W+'.png'})
await click(p.locator('button[onclick="saveEditScheduleModal()"]'));await p.waitForTimeout(400)
await p.screenshot({path:SP+'f02_t1_done'+W+'.png',fullPage:true})
console.log(C.clicks,C.keys,[...C.containers])
console.log(await p.evaluate(()=>JSON.stringify(scheduleData.monday.slots)))
console.log(await p.evaluate(()=>localStorage.getItem('scheduleState_v4')?.slice(0,300)))
const v=await p.video().path();await p.context().close();fs.renameSync(v,'rework/audit/video/F02/T1_build_monday_'+W+'.webm')
await b.close()})()
