const {open,chromium,go}=require('./walk.cjs')
const assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch()
try{
for(const w of [390,820,1440]){
const p=await open(b,w,w===820?'light':'dark')
const errors=[];p.on('pageerror',e=>errors.push(e.message))
p.setDefaultTimeout(3000)
for(const [tab,sub,id,count] of [['more','settings','tideGroups',7],['review','logs','logsContent',2]]){
 await go(p,tab,sub)
 const buttons=p.locator('#'+id+' .foldGroup >h3>button')
 assert.equal(await buttons.count(),count)
 console.log(w,sub,'height',await p.evaluate(()=>document.documentElement.scrollHeight))
 for(const btn of await buttons.all()){
  await btn.press('Enter')
  assert.equal(await btn.getAttribute('aria-expanded'),'true')
  assert.ok(await btn.evaluate(b=>b.parentNode.nextElementSibling.offsetHeight>0))
  await btn.press('Space')
  assert.equal(await btn.getAttribute('aria-expanded'),'false')
 }
}
assert.deepEqual(errors,[])
await p.context().close()
}
}finally{await b.close()}
})()
