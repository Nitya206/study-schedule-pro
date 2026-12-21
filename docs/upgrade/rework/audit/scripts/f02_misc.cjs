const {session}=require('./f02_lib.cjs')
;(async()=>{
let s=await session('M_misc',1440,'dark',['monday','tuesday'],'tuesday');let {p,C,click}=s
// buffer
await p.evaluate(()=>{scheduleData.tuesday.slots.push({time:'12:00-12:30',type:'buffer',activity:'Buffer',adjustable:true,skippable:true});scheduleData.tuesday.slots.sort((a,b)=>a.time.localeCompare(b.time));saveScheduleState();renderSchedule()})
console.log('buffer row:',(await p.locator('#timeSlots .schedule-slot.type-buffer').first().innerText()).replace(/\n/g,' | '),'defaultBuffer',await p.evaluate(()=>settings.defaultBuffer))
// Esc with unsaved typing
await p.locator('button[onclick="openEditScheduleModal()"]').first().click()
await p.locator('#editSlotRows .edit-slot-activity').first().fill('UNSAVED CHANGE')
await p.keyboard.press('Escape');await p.waitForTimeout(200)
console.log('modal open after Esc',await p.locator('#editScheduleModal').count(),'name unchanged:',await p.evaluate(()=>scheduleData.tuesday.slots[0].activity))
// change subject of existing block: modal edit
await p.locator('button[onclick="openEditScheduleModal()"]').first().click()
await p.locator('#editSlotRows .edit-slot-activity').nth(3).fill('CSE121 Programming in C (Lab prep)')
await p.locator('button[onclick="saveEditScheduleModal()"]').click();await p.waitForTimeout(300)
console.log('toast',await p.locator('.toast').allInnerTexts())
// Does the toast Undo exist? click it
await p.locator('.toast button:has-text("Undo")').first().click().catch(e=>console.log('no undo btn'))
console.log('after undo',await p.evaluate(()=>scheduleData.tuesday.slots.map(s=>s.activity)))
// overlap acceptance
await p.locator('button[onclick="openEditScheduleModal()"]').first().click()
await p.locator('button[onclick="addEditSlotRow()"]').click()
const r=p.locator('#editSlotRows .edit-slot-row').last()
await r.locator('.edit-slot-start').fill('09:30');await r.locator('.edit-slot-end').fill('10:30');await r.locator('.edit-slot-activity').fill('OVERLAP TEST')
await p.locator('button[onclick="saveEditScheduleModal()"]').click();await p.waitForTimeout(300)
console.log('overlap saved?',await p.evaluate(()=>scheduleData.tuesday.slots.map(s=>s.time+' '+s.activity)),'toast',await p.locator('.toast').allInnerTexts())
console.log('timeSlots count',await p.locator('#timeSlots .schedule-slot').count())
await s.finish()
})()
