const {open,chromium,routes,go}=require('./walk.cjs')
;(async()=>{let b=await chromium.launch();try{await Promise.all(['dark','light'].map(async theme=>{
let p=await open(b,Number(process.argv[2]||1440),theme)
await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')})
for(let [t,subs] of Object.entries(routes))for(let sub of subs){
await go(p,t,sub)
let errors=await p.evaluate(async()=>{let a=await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})
return a.violations.map(x=>[x.id,x.nodes.length,...new Set(x.nodes.map(n=>n.target.join().split(' > ').pop().split(':nth')[0]))])})
console.log(theme,sub,JSON.stringify(errors))
}
}))}finally{await b.close()}})()
