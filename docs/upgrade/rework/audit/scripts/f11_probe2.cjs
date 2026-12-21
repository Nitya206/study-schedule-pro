const w=require('../../../walk.cjs')
const subs=[['CSE205',6],['MTH166',5],['PHY110',4],['CSE121',6],['ECE249',4]].map(([code,weeklyHours])=>({code,weeklyHours}))
;(async()=>{const b=await w.chromium.launch();const p=await w.open(b,1440,'dark')
await p.evaluate(s=>localStorage.setItem('study_subjects_v1',JSON.stringify(s)),subs);await p.reload();await p.waitForTimeout(1500)
for(const [t,s] of [['plan','schedule'],['plan','todos'],['plan','timer'],['plan','exams'],['plan','attendance'],['plan','marks'],['review','srs'],['review','logs'],['review','analytics']]){
 await w.go(p,t,s)
 const info=await p.evaluate(()=>{
  const out=[];
  for(const e of document.querySelectorAll('select,input[list],input[type=text],input:not([type]),textarea')){
   if(!e.offsetParent)continue
   const opts=e.tagName==='SELECT'?[...e.options].map(o=>o.text).join(','):''
   out.push(e.tagName+'#'+e.id+'['+(e.getAttribute('aria-label')||e.placeholder||'')+']'+(opts?' {'+opts.slice(0,120)+'}':''))
  }
  return out})
 console.log('==',s,'\n'+info.join('\n'))
}
await b.close()})()
