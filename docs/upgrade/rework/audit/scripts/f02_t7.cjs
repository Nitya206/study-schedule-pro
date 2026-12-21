const {session}=require('./f02_lib.cjs')
const W=+process.argv[2]||1440
;(async()=>{
let s=await session('T7_planned_hours_vs_targets',W,'dark',['monday','wednesday'],'monday');let {p,C,click}=s
await p.evaluate(()=>{localStorage.setItem('study_subjects_v1',JSON.stringify([{code:'CSE205',weeklyHours:6},{code:'MTH166',weeklyHours:5},{code:'PHY110',weeklyHours:4},{code:'CSE121',weeklyHours:8},{code:'ECE249',weeklyHours:4}]))});await p.reload();await p.waitForTimeout(900);await (async()=>{})();await require('../../../walk.cjs').go(p,'plan','schedule')
console.log('subjects',await p.evaluate(()=>JSON.stringify({sub:localStorage.getItem('study_subjects_v1'),alloc:typeof allocation!=='undefined'?allocation:null})))
// Where would a user look? 1) schedule screen text
console.log('schedule screen mentions target?',await p.evaluate(()=>/target|goal/i.test(document.getElementById('scheduleContent').innerText)))
// open subjects via palette path: settings
await w_go(p)
async function w_go(p){}
await click(p.locator('#v8Nav [data-tab=plan]'));await click(p.locator('#v8SubNav [data-sub=todos]'))
await p.waitForTimeout(300)
console.log('todos subject progress summary visible?',await p.locator('summary:has-text("Subject progress")').count())
await click(p.locator('summary:has-text("Subject progress")'))
await p.waitForTimeout(300)
console.log((await p.locator('.allocation-list').first().innerText()).slice(0,600))
await p.screenshot({path:s.SP+'t7a'+W+'.png',fullPage:false})
console.log('clicks',C)
await s.finish()
})()
