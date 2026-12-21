const {session}=require('./f02_lib.cjs')
const W=+process.argv[2]||1440
;(async()=>{
let s=await session('T4_skip_and_restore',W,'dark',['monday','tuesday'],'tuesday');let {p,C,click}=s
// today is Tuesday, session starts there
console.log('today key',await p.evaluate(()=>getCurrentDayKey()),'cur',await p.evaluate(()=>currentDay))
await click(p.locator('button[onclick="skipSlot(\'tuesday-2\')"]'))
await p.waitForTimeout(300)
console.log('toast',await p.locator('.toast').allInnerTexts())
console.log(await p.locator('#timeSlots .schedule-slot').nth(2).innerText())
await p.screenshot({path:s.SP+'t4a'+W+'.png'})
console.log('state after skip',await p.evaluate(()=>JSON.stringify({sk:skippedSlots,stats:calculateDayStats('tuesday')})))
await click(p.locator('button[onclick="unskipSlot(\'tuesday-2\')"]'))
console.log('T4 class',C)
// skip a study block
await p.locator('button[onclick="skipSlot(\'tuesday-3\')"]').click()
console.log('study block after skip:',(await p.locator('#timeSlots .schedule-slot').nth(3).innerText()).replace(/\n/g,' | '),await p.evaluate(()=>JSON.stringify(calculateDayStats('tuesday'))))
// persistence across week: skip key has no date
console.log('key shape',await p.evaluate(()=>Object.keys(skippedSlots)))
await p.locator('button[onclick="unskipSlot(\'tuesday-3\')"]').click()
// skip then reload: persists?
await p.locator('button[onclick="skipSlot(\'tuesday-0\')"]').click();await p.reload();await p.waitForTimeout(800)
console.log('after reload skipped',await p.evaluate(()=>JSON.stringify(skippedSlots)))
await s.finish()
})()
