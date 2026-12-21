const {open,chromium}=require('./walk.cjs')
const assert=require('node:assert/strict')
;(async()=>{
const browser=await chromium.launch()
try{
for(const theme of ['dark','light'])for(const width of [474,1440]){
 const p=await open(browser,width,theme)
 p.setDefaultTimeout(5000)
 await p.setViewportSize({width,height:width===474?700:960})
 const errors=[]; p.on('pageerror',e=>errors.push(e.message))
 await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')})
 await p.keyboard.press('f')
 await p.locator('#focusOverlay.active').waitFor()
 for(const state of ['idle','running','paused']){
  if(state==='running')await p.locator('#focusBegin').click()
  if(state==='paused')await p.locator('#fmLobdellPauseBtn').click()
  await p.waitForTimeout(200)
  const findings=await p.evaluate(async()=>{
    const audit=await axe.run({include:['#focusOverlay']},{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})
    return audit.violations.map(v=>({rule:v.id,nodes:v.nodes.map(n=>({target:n.target,reason:n.failureSummary}))}))
  })
  const documentFindings=await p.evaluate(async()=>{
   const audit=await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})
   return audit.violations.map(v=>({rule:v.id,nodes:v.nodes.map(n=>n.target)}))
  })
  const tabs=[]
  for(let i=0;i<14;i++){
   await p.keyboard.press('Tab')
   const current=await p.evaluate(()=>({id:document.activeElement.id||document.activeElement.textContent.trim().slice(0,40),focused:!!document.activeElement.closest('#focusOverlay'),outline:getComputedStyle(document.activeElement).outlineStyle,visible:document.activeElement.matches(':focus-visible')}))
   tabs.push(current)
  }
  assert.ok(tabs.every(x=>x.focused),'Tab left overlay')
  console.log(JSON.stringify({theme,width,state,findings,documentFindings,tabs:tabs.map(t=>t.id),allVisible:tabs.every(t=>t.visible),outlines:tabs.map(t=>t.outline)}))
 }
 await p.keyboard.press('Escape')
 await p.locator('#focusOverlay').waitFor({state:'hidden'})
 assert.deepEqual(errors,[])
 await p.context().close()
}
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
