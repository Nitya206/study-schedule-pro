const {chromium,open,go,routes}=require('./walk.cjs')
;(async()=>{let b=await chromium.launch()
try{let p=await open(b,390)
console.log(await p.evaluate(()=>Array.from(new Set([...document.querySelectorAll('[onclick]')].flatMap(el=>[...el.getAttribute('onclick').matchAll(/(?<!\.)\b(\w+)\(/g)].map(m=>m[1])).filter(x=>typeof window[x]!=='function')))))
for(let [t,subs] of Object.entries(routes))for(let s of subs){
await go(p,t,s)
console.log(s,await p.evaluate(()=>[document.body.scrollWidth,[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+5&&e.offsetWidth && getComputedStyle(e).position!=='fixed').slice(0,6).map(x=>x.id||x.className),[...document.querySelectorAll('.v8-show > *,#v8Nav>*')].filter(x=>x.offsetWidth).map(x=>x.id||x.className)]))}
}finally{await b.close()}})()
