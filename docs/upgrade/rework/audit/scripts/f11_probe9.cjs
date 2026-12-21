const w=require('../../../walk.cjs'),fs=require('fs'),S='/private/tmp/claude-501/s/415007735428/scratchpad/'
const snap=JSON.parse(fs.readFileSync(S+'snapshot.json'))
;(async()=>{const b=await w.chromium.launch();const p=await w.open(b,1440,'dark')
p.on('dialog',d=>{console.log('DIALOG',d.type());d.accept()})
await p.evaluate(s=>{for(const[k,v]of Object.entries(s))localStorage.setItem(k,v)},snap);await p.reload();await p.waitForTimeout(1200)
await w.go(p,'more','settings')
// draft persistence across tab switch
await p.locator('#subjectsEditor input:not([type=number])').nth(1).fill('MTH166X')
await w.go(p,'today','today');await w.go(p,'more','settings')
console.log('draft kept after tab switch:',await p.locator('#subjectsEditor input:not([type=number])').nth(1).inputValue(),'| save visible',await p.locator('#subjectsSaveBtn').isVisible())
// reload with unsaved draft: beforeunload? 
// delete MTH166X row (index 1) and save
await p.locator('#subjectsEditor button[aria-label=Remove]').nth(1).click()
console.log('rows',await p.locator('#subjectsEditor input:not([type=number])').count())
await p.locator('#subjectsSaveBtn').click();await p.waitForLoadState('load');await p.waitForTimeout(1800)
console.log('toast',await p.locator('.toast').allInnerTexts())
console.log('colors after removal (index based):',await p.evaluate(()=>subjectList.map(s=>s.code+':'+subjectColorFor(s.code)).join(' ')))
console.log('colors before: CSE205 #5b8def, MTH166 #4ecdc4, PHY110 #f0a05a, CSE121 #ef6b6b, ECE249 #ffd166')
// task whose subject got removed
await w.go(p,'plan','todos');await p.waitForTimeout(300)
console.log('subjects in todo select',await p.locator('#todoSubject option').allInnerTexts())
// undo
await p.locator('.toast button',{hasText:'Undo'}).click().catch(e=>console.log('undo gone',e.message.slice(0,60)))
await p.waitForLoadState('load');await p.waitForTimeout(1500)
console.log('after undo',await p.evaluate(()=>localStorage.getItem('study_subjects_v1')))
// dupes and invalid silently dropped
await w.go(p,'more','settings')
await p.getByRole('button',{name:'+ Add subject'}).click();await p.keyboard.type('cse205');await p.getByRole('button',{name:'+ Add subject'}).click();await p.keyboard.type('Other');await p.getByRole('button',{name:'+ Add subject'}).click();await p.getByRole('button',{name:'+ Add subject'}).click();await p.keyboard.type('MTH166 ');
await p.locator('#subjectsSaveBtn').click();await p.waitForLoadState('load');await p.waitForTimeout(1500)
console.log('silent drop result',await p.evaluate(()=>localStorage.getItem('study_subjects_v1')))
// layout manager
await w.go(p,'more','settings');await p.locator('#tideGroups h3 button',{hasText:'Layout'}).click()
console.log('layout item html',await p.locator('#sectionLayoutList > *').first().evaluate(e=>e.outerHTML.slice(0,400)))
await b.close()})()
