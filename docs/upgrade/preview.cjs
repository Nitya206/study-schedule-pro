const {chromium,url,go,routes}=require('./walk.cjs'),fs=require('fs')
const [name,...subs]=process.argv.slice(2),dir='future/'+name
fs.mkdirSync(dir,{recursive:true})
const read=ext=>fs.readFileSync('../../src/'+name+'.'+ext,'utf8')
;(async()=>{
const html=require('child_process').execFileSync(process.env.PYTHON||'python3',['-c',`from pathlib import Path
__file__="build.py"
exec(Path("build.py").read_text().replace("Path('outputs/Study-Schedule-Pro.html').write_text(s)","print(s)"))`],{cwd:'../..',encoding:'utf8',maxBuffer:8000000})
const b=await chromium.launch()
try{await Promise.all([1440,390].map(async width=>{
const c=await b.newContext({viewport:{width,height:width===390?844:960},colorScheme:'dark',serviceWorkers:'block'})
await c.route('**/*',r=>r.request().url()===url?r.fulfill({contentType:'text/html',body:html}):r.request().url().startsWith('http://127.0.0.1:8472/')?r.continue():r.abort())
const p=await c.newPage();p.setDefaultTimeout(4500)
p.on('pageerror',e=>console.log(e.message,e.stack?.slice(0,240)))
await p.goto(url);await p.waitForTimeout(800)
for(const theme of ['dark','light']){
await p.evaluate(t=>chooseMode(t),theme)
for(const s of subs){
await go(p,Object.keys(routes).find(k=>routes[k].includes(s)),s)
await p.waitForTimeout(270)
console.log(s,theme,width,await p.evaluate(()=>document.documentElement.scrollWidth))
await p.screenshot({path:dir+'/'+theme+'-'+width+'-'+s+'.png'})
}}
await c.close()
}))}finally{await b.close()}})()
