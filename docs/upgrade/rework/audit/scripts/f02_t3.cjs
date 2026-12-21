const {session}=require('./f02_lib.cjs')
const W=+process.argv[2]||1440
;(async()=>{
// T3a: move block 30m later via +5m
let s=await session('T3a_move_30min_via_adjust',W,'dark',['monday'],'monday');let {p,C,click}=s
await click(p.locator('button[onclick="switchDay(\'monday\')"]'))
const plus=p.locator('button[onclick="adjustSlot(\'monday-3\', 5)"]')
for(let i=0;i<6;i++)await click(plus)
await p.waitForTimeout(300)
console.log('T3a',C,await p.evaluate(()=>JSON.stringify({adj:adjustments,slot:scheduleData.monday.slots[3].time})))
console.log(await p.locator('#timeSlots .schedule-slot').nth(3).innerText())
const dis=await plus.isDisabled();console.log('plus disabled after 6 clicks (=+30m):',dis)
await p.screenshot({path:s.SP+'t3a'+W+'.png'})
await s.finish()
// T3b via edit modal
s=await session('T3b_move_30min_via_edit',W,'dark',['monday'],'monday');({p,C,click}=s)
await p.evaluate(()=>{skippedSlots['monday-0']=true;adjustments['monday-1']=10;saveScheduleState();renderSchedule()})
await click(p.locator('button[onclick="switchDay(\'monday\')"]'))
console.log('before edit',await p.evaluate(()=>JSON.stringify({sk:skippedSlots,adj:adjustments})))
await click(p.locator('button[onclick="openEditScheduleModal()"]').first())
const row=p.locator('#editSlotRows .edit-slot-row').nth(3)
// click minute segment of start (approx x=38) and type 30
await row.locator('.edit-slot-start').click({position:{x:35,y:15}});C.clicks++
await p.keyboard.type('30');C.keys+=2
await row.locator('.edit-slot-end').click({position:{x:35,y:15}});C.clicks++
await p.keyboard.type('30');C.keys+=2
console.log('row vals',await row.evaluate(r=>[r.querySelector('.edit-slot-start').value,r.querySelector('.edit-slot-end').value]))
await click(p.locator('button[onclick="saveEditScheduleModal()"]'));await p.waitForTimeout(400)
console.log('T3b',C,await p.evaluate(()=>JSON.stringify({sk:skippedSlots,adj:adjustments,t:scheduleData.monday.slots[3].time})))
await p.screenshot({path:s.SP+'t3b'+W+'.png'})
await s.finish()
})()
