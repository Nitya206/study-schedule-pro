const {chromium,open,go,routes}=require('./walk.cjs')
;(async()=>{let b=await chromium.launch()
try{let p=await open(b)
console.log(await p.evaluate(()=>({timings:performance.getEntriesByType('paint').map(x=>x.startTime),load:performance.getEntriesByType('navigation')[0].loadEventEnd,keys:Object.keys(localStorage),todos:todos.map(t=>Object.keys(t)),fresh:todos.map(t=>t.name||t.task),nodes:document.querySelectorAll('*').length})))
for(let [t,subs] of Object.entries(routes))for(let s of subs){
await go(p,t,s)
console.log(s,await p.evaluate(()=>{let start=performance.now();v8GoTo(document.body.dataset.activeTab);return [performance.now()-start,document.documentElement.scrollWidth,document.body.scrollHeight,document.querySelectorAll('.v8-show').length]}))}
}finally{await b.close()}})()
