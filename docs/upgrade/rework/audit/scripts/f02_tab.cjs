const w=require('../../../walk.cjs')
;(async()=>{const b=await w.chromium.launch();const p=await w.open(b,1440,'dark');await w.go(p,'plan','schedule')
await p.evaluate(()=>switchDay('monday'))
await p.locator('button[onclick="openEditScheduleModal()"]').first().click()
const row=p.locator('#editSlotRows .edit-slot-row').first()
await row.locator('.edit-slot-start').click({position:{x:12,y:15}})
await p.keyboard.type('0900A')
for(let i=0;i<9;i++){await p.keyboard.press('Tab');console.log(i,await p.evaluate(()=>{const a=document.activeElement;return a.className+'|'+a.tagName+'|'+a.type})) }
await b.close()})()
