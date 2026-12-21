const {open,go,chromium}=require('../../../walk.cjs');const {seed}=require('./seed.cjs');const fs=require('fs')
const V='rework/audit/video/F09-F10/'
async function run(name,w,fn){const b=await chromium.launch();const dir=V+'tmp-'+name;fs.rmSync(dir,{recursive:true,force:true})
 const p=await open(b,w,'dark',dir);await seed(p);p.on('dialog',d=>{console.log('NATIVE DIALOG',d.type(),d.message());d.dismiss()})
 console.log('\n######',name,w);try{await fn(p)}catch(e){console.log('FAIL',e.message.slice(0,300))}
 const vid=p.video();await p.context().close();const f=await vid.path();fs.renameSync(f,V+name+'.webm');fs.rmSync(dir,{recursive:true,force:true});await b.close()}
;(async()=>{
await run('T1-am-i-behind',1440,async p=>{await p.locator('#v8Nav [data-tab=review]').click();await p.locator('#v8SubNav [data-sub=analytics]').click();await p.waitForTimeout(600)
 console.log(await p.locator('#subjectHealth').innerText());console.log(await p.evaluate(()=>JSON.stringify([localStorage.getItem('settings_v4'),window.settings?.weeklyGoal])))
 console.log(await p.evaluate(()=>[...document.querySelectorAll('#subjectHealth > *')].map(e=>e.innerHTML.slice(0,300)).slice(0,1)))})
await run('T3b-log-effects',1440,async p=>{await p.evaluate(()=>document.querySelector('#v8Nav [data-tab=review]').click());
 const before=await p.evaluate(()=>JSON.parse(localStorage.getItem('studypro_v7_session_history')).length)
 await go(p,'today','today');await p.locator('#v8CaptureInput').fill('logged 40m CSE205');await p.keyboard.press('Enter');await p.waitForTimeout(800)
 console.log('v7 hist',before,'->',await p.evaluate(()=>JSON.parse(localStorage.getItem('studypro_v7_session_history')).length),'timerHistory',await p.evaluate(()=>JSON.parse(localStorage.getItem('timerHistory_v1')).length),'hourly',await p.evaluate(()=>localStorage.getItem('hourlyStudyData_v1')))
 console.log('seed v7 hist sample',await p.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('studypro_v7_session_history')).slice(-2))))
 await go(p,'review','analytics');console.log('week',await p.locator('#profileTotal').innerText(),'peak',await p.locator('#peakHoursText').innerText(),'streak',await p.locator('#streakLabel').innerText().catch(()=>'?'))
 console.log('hm cells coloured',await p.evaluate(()=>[...document.querySelectorAll('#heatmapGrid .hm-cell')].filter(c=>!/0\.04/.test(c.style.background)).length))})
await run('T6-weekly-review',1440,async p=>{await go(p,'review','logs');await p.waitForTimeout(300)
 const n=await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Weekly Review');return b.getAttribute('aria-expanded')+'|'+b.getBoundingClientRect().top})
 console.log('before',n);await p.getByRole('button',{name:'Weekly Review'}).click();await p.waitForTimeout(500)
 console.log(await p.evaluate(()=>{const t=document.getElementById('reviewWorkedWell');let e=t;while(e&&!/Weekly/.test(e.innerText))e=e.parentElement;return (e||t).innerText.slice(0,800)}))
 console.log('visible',await p.locator('#reviewWorkedWell').isVisible());
 await p.locator('#reviewWorkedWell').click();await p.keyboard.type('Consistent mornings on DS.');await p.waitForTimeout(1500)
 console.log('saved?',await p.evaluate(()=>JSON.parse(localStorage.getItem('analyticsState_v4')).weeklyReview))
 console.log('prefilled data shown (hours etc)?',await p.evaluate(()=>/\dh|hours/.test(document.getElementById('reviewWorkedWell').closest('div[class*=review],section,details')?.innerText||'')))})
await run('T7-export-report',1440,async p=>{await go(p,'review','analytics');
 const dl=p.waitForEvent('download',{timeout:4000}).catch(()=>null);await p.getByRole('button',{name:/Export/}).click();const d=await dl
 if(d){console.log(d.suggestedFilename());console.log(fs.readFileSync(await d.path(),'utf8'))}else console.log('no download; toast:',await p.evaluate(()=>document.getElementById('toastContainer')?.innerText))
 console.log('other export routes:',await p.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>/export|download|print|share|csv|json/i.test(b.innerText+b.getAttribute('aria-label'))).map(b=>b.innerText.trim()+'|'+b.offsetParent)))})
})()
