const {open,chromium,go}=require('./walk.cjs')
const assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch()
try{
for(const w of [390,820,1440]){
const p=await open(b,w,w===820?'light':'dark')
const errors=[];p.on('pageerror',e=>errors.push(e.message))
p.setDefaultTimeout(3000)
for(const [tab,sub,sel,minGroups,minFolds] of [['more','settings','[data-feature=F11]',8,0],['review','logs','[data-feature=F10]',0,3]]){
 await go(p,tab,sub)
 if(minGroups){
  const groups=p.locator(sel+' .f11-group')
  assert.equal(await groups.count(),minGroups)
  const nav=p.locator(sel+' .f11-index button')
  assert.equal(await nav.count(),minGroups)
 }
 const details=p.locator(sel+' details > summary:visible')
 const count=await details.count()
 assert.ok(count>=minFolds,sub+' expected at least '+minFolds+' collapsible groups, got '+count)
 console.log(w,sub,'height',await p.evaluate(()=>document.documentElement.scrollHeight),'folds',count)
 for(const sum of await details.all()){
  const wasOpen=await sum.evaluate(s=>s.parentElement.open)
  await sum.press('Enter')
  assert.equal(await sum.evaluate(s=>s.parentElement.open),!wasOpen)
  if(!wasOpen)assert.ok(await sum.evaluate(s=>s.parentElement.offsetHeight>s.offsetHeight))
  await sum.press('Space')
  assert.equal(await sum.evaluate(s=>s.parentElement.open),wasOpen)
 }
}
assert.deepEqual(errors,[])
await p.context().close()
}
}finally{await b.close()}
})()
