const {session}=require('./f02_lib.cjs')
;(async()=>{
let s=await session('M_mobile_light',390,'light',['monday','tuesday'],'tuesday');let {p,C,click}=s
await p.screenshot({path:s.SP+'m1.png',fullPage:true})
await p.locator('button[onclick="openEditScheduleModal()"]').first().click();await p.waitForTimeout(300)
await p.screenshot({path:s.SP+'m2.png'})
console.log('modal overflow x?',await p.evaluate(()=>{const m=document.querySelector('#editScheduleModal .auth-modal-content');return [m.scrollWidth,m.clientWidth,document.documentElement.scrollWidth]}))
await p.keyboard.press('Escape')
await require('../../../walk.cjs').go(p,'today','today');await p.waitForTimeout(400)
console.log('today mentions block?',await p.evaluate(()=>document.body.innerText.slice(0,1200)))
await p.screenshot({path:s.SP+'m3.png'})
await s.finish()
})()
