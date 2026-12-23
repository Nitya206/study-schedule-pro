// Focus passes the axe audit and keeps Tab inside, with visible focus, in each state, theme and size.
const {open,chromium}=require('./walk.cjs'),assert=require('node:assert/strict')
;(async()=>{
const browser=await chromium.launch()
try{
for(const theme of ['dark','light'])for(const width of [474,1440]){
 const p=await open(browser,width,theme),F='#f04Focus '
 p.setDefaultTimeout(5000)
 await p.setViewportSize({width,height:width===474?700:960})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')})
 const opener=p.locator('[data-feature=F04] [data-f04-do="focus"]')
 await p.evaluate(()=>jump('timer'));await opener.focus();await p.keyboard.press('Enter')
 await p.locator('#f04Focus').waitFor()
 for(const state of ['ready','running','paused','break']){
  if(state==='running')await p.locator(F+'[data-f04-do="begin"]').click()
  if(state==='paused')await p.locator(F+'[data-f04-do="toggle"]').click()
  if(state==='break'){await p.locator(F+'[data-f04-do="discard"]').click();await p.locator(F+'[data-f04-do="rest:5"]').click()}
  // Notices sit above the dialog for a few seconds and are not part of it.
  await p.evaluate(()=>document.querySelectorAll('#toastContainer > *').forEach(e=>e.remove()))
  await p.waitForTimeout(250)
  assert.ok(await p.evaluate(()=>!!document.activeElement.closest('#f04Focus')),state+': focus left Focus')
  for(const scope of ['#f04Focus',null]){
   const found=await p.evaluate(async scope=>(await axe.run(scope?{include:[scope]}:document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+' '+v.nodes[0].html.slice(0,140)),scope)
   assert.deepEqual(found,[],theme+' '+width+' '+state+' '+(scope||'page'))
  }
  const tabs=[]
  for(let i=0;i<24;i++){
   await p.keyboard.press('Tab')
   tabs.push(await p.evaluate(()=>{const e=document.activeElement;return{name:e.dataset.f04Do||e.dataset.f04||e.tagName,inside:!!e.closest('#f04Focus'),visible:e.matches(':focus-visible')&&getComputedStyle(e).outlineStyle!=='none'}}))
  }
  assert.ok(tabs.every(x=>x.inside),state+': Tab left Focus');assert.deepEqual(tabs.filter(x=>!x.visible),[],state+': focus is not visible')
  console.log('PASS',theme,width,state,new Set(tabs.map(x=>x.name)).size+' stops')
 }
 // Escape leaves a field first, then Focus.
 await p.evaluate(()=>document.getElementById('f04Focus').focus());await p.keyboard.press('Escape')
 await p.locator('#f04Focus').waitFor({state:'hidden'})
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.f04Do),'focus','focus did not return to its button')
 assert.deepEqual(errors,[])
 await p.context().close()
}
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
