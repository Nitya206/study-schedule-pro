const {session}=require('./f02_lib.cjs');const fs=require('fs')
const W=+process.argv[2]||1440
;(async()=>{
let s=await session('T6_export_ics',W,'dark',['monday','tuesday'],'monday');let {p,C,click}=s
await p.evaluate(()=>{skippedSlots['monday-0']=true;skippedSlots['monday-3']=true;adjustments['monday-4']=30;saveScheduleState();renderSchedule()})
await click(p.locator('button[onclick="switchDay(\'monday\')"]'))
await click(p.locator('summary:has-text("Day tools")'))
const [d]=await Promise.all([p.waitForEvent('download'),click(p.locator("#scheduleContent button:has-text(\"Export day\")"))])
const path=s.SP+'f02.ics';await d.saveAs(path);console.log(d.suggestedFilename(),C)
console.log(fs.readFileSync(path,'utf8'))
console.log('buttons in day tools',await p.locator('.day-tools-menu button').allInnerTexts())
await s.finish()
// check print + week-level export
})()
