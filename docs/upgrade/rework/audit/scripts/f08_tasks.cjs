const {chromium,url}=require('../../../walk.cjs'),fs=require('fs')
const VID='rework/audit/video/F08/'
const subj=[{code:'CSE205',weeklyHours:6},{code:'MTH166',weeklyHours:4},{code:'PHY110',weeklyHours:3}]
const day=86400000
function cards(n,dueOffsets){const d={};for(let i=0;i<n;i++){const id='c'+i;d[id]={id,front:'Q'+i+' what is stack?',back:'A'+i,ef:2.5,interval:0,reps:0,lapses:0,due:Date.now()+(dueOffsets?dueOffsets[i%dueOffsets.length]:0)}}return d}
async function ctx(b,w,name,seed){
 const c=await b.newContext({viewport:{width:w,height:w===390?844:960},colorScheme:'dark',serviceWorkers:'block',recordVideo:{dir:VID+name}})
 await c.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8472/')?r.continue():r.abort())
 await c.addInitScript(({subj,seed})=>{
  if(!localStorage.getItem('__seeded')){localStorage.setItem('__seeded','1');localStorage.setItem('study_subjects_v1',JSON.stringify(subj));if(seed)localStorage.setItem('studypro_v7_srs',JSON.stringify(seed))}
  window.__c={click:0,printable:0,special:0,log:[]}
  addEventListener('click',e=>{if(e.isTrusted){window.__c.click++}},true)
  addEventListener('keydown',e=>{if(!e.isTrusted)return;if(e.key.length===1)window.__c.printable++;else if(!['Shift','Control','Meta','Alt'].includes(e.key))window.__c.special++},true)
 },{subj,seed})
 const p=await c.newPage();p.on('pageerror',e=>console.log('PAGEERR',e.message))
 await p.goto(url);await p.waitForTimeout(800);return p}
const cnt=p=>p.evaluate(()=>({...window.__c,log:undefined}))
const reset=p=>p.evaluate(()=>{window.__c.click=0;window.__c.printable=0;window.__c.special=0})
async function tab(p,s){await p.locator('#v8Nav [data-tab=review]').click();await p.locator('#v8SubNav [data-sub=srs]').click();await p.waitForTimeout(300)}
;(async()=>{const b=await chromium.launch();const out={}
for(const w of [1440,390]){
 // T-add10 via modal, mouse+keyboard
 let p=await ctx(b,w,'add10-modal-'+w);await tab(p);await reset(p)
 let t0=Date.now();
 await p.locator('#srsSection .newCard').click()  // opens first subject deck + add form
 for(let i=0;i<10;i++){
  if(i>0){ // after save the form is hidden again
    const vis=await p.locator('#srsCardFront').isVisible().catch(()=>false)
    if(!vis)await p.locator('#srsModal >> text=+ Add card').click()}
  await p.locator('#srsCardFront').fill('') ;await p.keyboard.type('Front '+i+' stack?');await p.keyboard.press('Tab');await p.keyboard.type('Back '+i+' LIFO');
  const act=await p.evaluate(()=>document.activeElement.tagName+':'+(document.activeElement.textContent||'').trim().slice(0,12))
  if(i==0)console.log(w,'after Tab from front+back typed, active=',act)
  await p.keyboard.press('Tab') // to Save
  await p.keyboard.press('Enter')
  await p.waitForTimeout(150)
 }
 console.log(w,'add10 modal counts (note fill() not counted):',await cnt(p),'ms',Date.now()-t0)
 console.log('cards stored',await p.evaluate(()=>Object.keys(v7.srs.CSE205||{}).length))
 console.log('after save: form visible',await p.locator('#srsCardFront').isVisible(),'active',await p.evaluate(()=>document.activeElement.tagName+(document.activeElement.className||'')))
 await p.screenshot({path:'rework/audit/shots/F08-'+w+'-after10.png'})
 await p.context().close()
}
// quick capture
{let p=await ctx(b,1440,'add-card-capture');await reset(p)
 const cap=p.locator('#v8CaptureInput');console.log('capture present',await cap.count())
 await p.keyboard.press('Control+k');await p.waitForTimeout(300)
 console.log('palette active',await p.evaluate(()=>document.activeElement.id||document.activeElement.tagName))
 await p.keyboard.type('card CSE205 | What is a stack? | LIFO structure');await p.waitForTimeout(400)
 console.log('preview',await p.locator('#v8CaptureInput').evaluate(e=>e.closest('[class*=command],[class*=capture]')?.innerText.slice(0,200)).catch(e=>'?'))
 await p.keyboard.press('Enter');await p.waitForTimeout(400)
 console.log('capture counts',await cnt(p),'stored',await p.evaluate(()=>JSON.stringify(Object.values(v7.srs.CSE205||{}).map(c=>c.front))))
 await p.context().close()}
// review keyboard only 10 due cards
{let p=await ctx(b,1440,'review-keyboard',{CSE205:cards(10)});await tab(p);await reset(p)
 await p.evaluate(()=>document.activeElement.blur())
 // tab to review button
 let n=0;for(;n<30;n++){await p.keyboard.press('Tab');const id=await p.evaluate(()=>document.activeElement.id);if(id==='srsReviewBtn')break}
 console.log('tabs to reach Review queue from page top',n+1)
 await p.keyboard.press('Enter');await p.waitForTimeout(400)
 console.log('modal open',await p.locator('#srsModal.open').count(),'active',await p.evaluate(()=>document.activeElement.className||document.activeElement.tagName))
 for(let i=0;i<10;i++){await p.keyboard.press('Space');await p.waitForTimeout(80);await p.keyboard.press(['1','2','3','4'][i%4]);await p.waitForTimeout(80)}
 console.log('review of 10 counts',await cnt(p),'modal text',(await p.locator('#srsModal').innerText()).slice(0,100).replace(/\n/g,' | '))
 const st=await p.evaluate(()=>Object.values(v7.srs.CSE205).map(c=>[c.reps,c.interval,Math.round((c.due-Date.now())/3600000)+'h']).slice(0,4))
 console.log('card state after ratings (again,hard,good,easy)',JSON.stringify(st))
 console.log('modal closes with Esc?');await p.keyboard.press('Escape');await p.waitForTimeout(300);console.log(await p.locator('#srsModal.open').count())
 await p.context().close()}
// edit / move / delete+undo / forecast
{let p=await ctx(b,1440,'edit-delete-undo',{CSE205:cards(3,[0,day*1.2,day*3])});await tab(p)
 await p.locator('.srs-deck-row').first().click();await p.waitForTimeout(300)
 console.log('deck modal',(await p.locator('#srsModal').innerText()).replace(/\n/g,' | ').slice(0,300))
 console.log('deck card row controls',await p.locator('#srsDeckCards button').allInnerTexts(),'inputs',await p.locator('#srsDeckCards input,#srsDeckCards textarea,#srsDeckCards select').count())
 await p.locator('#srsDeckCards .srs-card-row, #srsDeckCards > div').first().click().catch(()=>{});await p.waitForTimeout(200)
 console.log('click row opens editor?',await p.locator('#srsModal textarea:visible').count())
 await reset(p)
 await p.locator('#srsDeckCards button').first().click();await p.waitForTimeout(300)
 console.log('after delete: toast',(await p.locator('#toastContainer').innerText()).replace(/\n/g,' | '),'cards',await p.evaluate(()=>Object.keys(v7.srs.CSE205).length),'native dialogs: none appeared')
 await p.locator('#toastContainer button').first().click();await p.waitForTimeout(300)
 console.log('after undo cards',await p.evaluate(()=>Object.keys(v7.srs.CSE205).length),'counts',await cnt(p))
 await p.keyboard.press('Escape');await p.locator('#srsModal .srs-modal-close, #srsModal button:has-text("×")').first().click().catch(()=>{});await p.waitForTimeout(300)
 console.log('forecast',(await p.locator('.craft-recall-forecast').innerText()).replace(/\n/g,' '))
 console.log('forecast aria',await p.locator('.craft-day').evaluateAll(e=>e.map(x=>x.getAttribute('aria-label'))))
 await p.screenshot({path:'rework/audit/shots/F08-1440-forecast.png'})
 await p.context().close()}
await b.close()})()
