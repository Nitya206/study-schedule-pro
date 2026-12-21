const {chromium,url}=require('./walk.cjs'),fs=require('fs')
const median=list=>list.sort((a,b)=>a-b)[Math.floor(list.length/2)]
;(async()=>{const b=await chromium.launch()
try{const files=['future/baseline/Study-Schedule-Pro.html','../../outputs/Study-Schedule-Pro.html'].map(f=>fs.readFileSync(f,'utf8')),rows=[[],[]]
for(let i=0;i<8;i++)for(let j of i%2?[1,0]:[0,1]){
const c=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844},colorScheme:'dark'})
await c.route('**/*',r=>r.request().url()===url?r.fulfill({contentType:'text/html',body:files[j]}):r.request().url().startsWith('http://127.0.0.1:8472/')?r.continue():r.abort())
const p=await c.newPage();await p.goto(url);await p.waitForTimeout(600)
const metrics=await p.evaluate(async()=>{
const stats={load:performance.getEntriesByType('navigation')[0].loadEventEnd,paint:performance.getEntriesByName('first-contentful-paint')[0]?.startTime}
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
const times=[]
for(const sub of ['schedule','todos','timer','exams','attendance','marks','srs','analytics','logs','settings','today']){
await frame();const t=performance.now();jump(sub);times.push(performance.now()-t);await frame()}
stats.route=times.sort((a,b)=>a-b)[5]
return stats})
if(i)rows[j].push(metrics)
await c.close()
}
rows.forEach((r,i)=>console.log(i?'current':'baseline',JSON.stringify(r),Object.fromEntries(['load','paint','route'].map(k=>[k,median(r.map(x=>x[k]))]))))
}finally{await b.close()}})()
