const w=require('../../../walk.cjs'),{seed,S}=require('./f11_seed.cjs')
async function seed2(p){
 await seed(p)
 await p.getByRole('button',{name:/TRACK SUBJECT/i}).click();await p.waitForTimeout(300)
 // marks
 await w.go(p,'plan','marks')
 if(!await p.locator('[id^=newSubjName-]').count()){await p.getByRole('button',{name:'+ Semester'}).click();await p.waitForTimeout(300)}
 await p.getByRole('button',{name:'Add first subject'}).click();await p.waitForTimeout(300)
 await p.locator('[id^=newSubjName-]').first().fill('CSE205');await p.locator('[id^=newSubjCredits-]').first().fill('4')
 console.log('marks btns',await p.evaluate(()=>[...document.querySelectorAll('#marksSection button')].filter(e=>e.offsetParent).map(e=>e.innerText.slice(0,20)).join('|')))
 await p.getByRole('button',{name:'+ Add Subject'}).click();await p.waitForTimeout(300)
 // flashcard
 await w.go(p,'review','srs')
 await p.locator('#srsDeckList').getByText('CSE205',{exact:true}).first().click();await p.waitForTimeout(300)
 console.log('srs after deck click',await p.evaluate(()=>[...document.querySelectorAll('#v8Main textarea,#v8Main input,#v8Main button')].filter(e=>e.offsetParent).map(e=>e.tagName+'#'+e.id+'|'+(e.innerText||e.placeholder||'').slice(0,25)).join(' ; ')))
}
module.exports={seed2}
if(require.main===module)(async()=>{const b=await w.chromium.launch();const p=await w.open(b,1440,'dark')
p.on('dialog',d=>{console.log('DIALOG',d.type(),d.message().slice(0,80));d.type()==='prompt'?d.accept('Term 3'):d.dismiss()})
await seed2(p);await p.screenshot({path:S+'srs.png'})
console.log(await p.evaluate(()=>JSON.stringify(Object.fromEntries(['marksState_v1','attendanceState_v1','exams_v1','studypro_v7_srs'].map(k=>[k,(localStorage.getItem(k)||'').slice(0,300)])))))
await b.close()})()
