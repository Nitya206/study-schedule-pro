// Task: first-run, add 5 subjects with weekly targets via "+ Add subject" (counted), recorded.
const w=require('../../../walk.cjs'),fs=require('fs')
const S='/private/tmp/claude-501/s/415007735428/scratchpad/'
;(async()=>{const b=await w.chromium.launch()
const dir=__dirname+'/../video/F11/t1raw';fs.mkdirSync(dir,{recursive:true})
const p=await w.open(b,1440,'dark',dir)
let clicks=0,keys=0,t0=Date.now(),waits=[]
p.on('dialog',d=>{console.log('DIALOG',d.type(),d.message().slice(0,100));d.dismiss()})
const click=async(l,n='')=>{clicks++;await l.click();}
const type=async(l,t)=>{await l.fill('');keys+=t.length;await l.pressSequentially(t,{delay:5})}
await p.waitForTimeout(1500)
console.log('toast?',await p.locator('#toastContainer, .toast').allInnerTexts())
await p.screenshot({path:S+'t1a.png'})
// path: Today "Add subjects" button
await click(p.getByRole('button',{name:/Add subjects/i}).first())
await p.waitForTimeout(500)
console.log('after Add subjects: tab',await p.evaluate(()=>document.body.dataset.activeTab+'/'+document.body.dataset.activeSub), 'active el', await p.evaluate(()=>document.activeElement.outerHTML.slice(0,120)))
const subs=[['CSE205',6],['MTH166',5],['PHY110',4],['CSE121',6],['ECE249',4]]
for(let i=0;i<5;i++){
 await click(p.getByRole('button',{name:'+ Add subject'}))
 const rows=p.locator('#subjectsEditor input.setting-input')
 const n=await rows.count()
 await type(rows.nth(n-2),subs[i][0]); await type(rows.nth(n-1),String(subs[i][1]))
}
await p.screenshot({path:S+'t1b.png'})
const t=Date.now()
await click(p.locator('#subjectsSaveBtn'))
await p.waitForLoadState('load');await p.waitForTimeout(1800)
waits.push(Date.now()-t)
console.log('save->settled ms',Date.now()-t)
console.log('clicks',clicks,'keys',keys)
console.log('landing',await p.evaluate(()=>document.body.dataset.activeTab+'/'+document.body.dataset.activeSub), await p.evaluate(()=>localStorage.getItem('study_subjects_v1')))
console.log('toasts',await p.locator('.toast').allInnerTexts())
await p.screenshot({path:S+'t1c.png'})
const v=p.video();await p.context().close();console.log('video',await v.path())
await b.close()})()
