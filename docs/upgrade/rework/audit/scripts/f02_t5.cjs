const {session}=require('./f02_lib.cjs');const fs=require('fs')
const W=+process.argv[2]||1440
;(async()=>{
let s=await session('T5_mark_followed_and_planner',W,'dark',['monday','tuesday'],'tuesday');let {p,C,click}=s
p.on('dialog',async d=>{console.log('NATIVE DIALOG',d.type(),d.message());await d.dismiss()})
console.log('day tools menu',await p.evaluate(()=>[...document.querySelectorAll('.day-tools-menu button')].map(b=>b.textContent.trim()+'|'+b.getAttribute('onclick'))))
console.log('all buttons in schedule section w/ follow/done/check:',await p.evaluate(()=>[...document.querySelectorAll('#scheduleSection button, #scheduleSection input')].map(b=>(b.textContent||b.className).trim()).filter(t=>/follow|done|accuracy|✓|complete/i.test(t))))
console.log('accuracy el',await p.evaluate(()=>!!document.getElementById('scheduleAccuracyDisplay')),'fn',await p.evaluate(()=>typeof markBlockFollowed))
console.log('accuracy text anywhere:',await p.evaluate(()=>/schedule accuracy/i.test(document.body.innerText)))
// Planner
await click(p.locator('#scheduleContent button:has-text("Planner")'))
await p.waitForTimeout(300)
console.log('planner events',await p.locator('#dailyPlannerModal .planner-event').count(),'hours',await p.locator('#dailyPlannerModal .planner-hour').count())
await p.screenshot({path:s.SP+'planner'+W+'.png'})
await p.locator('#dailyPlannerModal .auth-modal-close').click()
// hide completed
await click(p.locator('summary:has-text("Day tools")'))
await click(p.locator('#toggleCompletedBtn'))
await p.waitForTimeout(300)
console.log('hide completed text',await p.locator('#toggleCompletedBtn').textContent(),'visible slots',await p.locator('#timeSlots .schedule-slot').count())
// reset week
await p.evaluate(()=>{skippedSlots['tuesday-0']=true;adjustments['tuesday-1']=5;saveScheduleState()})
await click(p.locator('summary:has-text("Day tools")'))
await click(p.locator('button[onclick="showWeeklyResetSummary()"]'))
await p.waitForTimeout(300)
await p.screenshot({path:s.SP+'reset1'+W+'.png'})
console.log('summary modal',(await p.locator('#resetSummaryModal').innerText()).replace(/\n/g,' | '))
await click(p.locator('#resetSummaryModal button:has-text("Reset Week")'))
await p.waitForTimeout(400)
await p.screenshot({path:s.SP+'reset2'+W+'.png'})
console.log('after reset: skipped',await p.evaluate(()=>JSON.stringify(skippedSlots)),'clicks',C,'dialogs above')
await s.finish()
})()
