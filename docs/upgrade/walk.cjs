process.env.PLAYWRIGHT_BROWSERS_PATH=__dirname+'/browsers'
const chromium=require('./slots.cjs')(require('playwright').chromium),fs=require('fs')
// STUDY_FILE serves another build at the same address.
const url='http://127.0.0.1:8472/Study-Schedule-Pro.html',file=process.env.STUDY_FILE
const routes={today:['today'],plan:['schedule','todos','timer','exams','attendance','marks'],review:['srs','analytics','logs'],more:['settings']}
async function open(b,width=1440,theme='dark',video,scale=1){
 const c=await b.newContext({viewport:{width,height:width===390?844:960},colorScheme:theme,serviceWorkers:'block',deviceScaleFactor:scale,recordVideo:video?{dir:video}:undefined})
 await c.route('**/*',r=>file&&r.request().url().split(/[?#]/)[0]===url?r.fulfill({contentType:'text/html',body:fs.readFileSync(file,'utf8')}):r.request().url().startsWith('http://127.0.0.1:8472/')?r.continue():r.abort())
 const p=await c.newPage()
 p.on('pageerror',e=>console.log('ERROR',e.message,e.stack?.slice(0,200)))
 await p.goto(url);await p.waitForTimeout(750);return p
}
async function go(p,t,s){
 await p.locator('#v8Nav [data-tab='+t+']').click({timeout:2000})
 if(await p.locator('#v8SubNav [data-sub='+s+']:visible').count())await p.locator('#v8SubNav [data-sub='+s+']').click()
 await p.waitForTimeout(260)
}
module.exports={open,go,routes,url,chromium}
if(require.main===module)(async()=>{
let b=await chromium.launch()
try{for(const w of [1440,820,390])await Promise.all((process.argv[2]==='before'?['dark']:['dark','light']).map(async theme=>{
let p=await open(b,w,theme);let dir=process.argv[2]||'after';fs.mkdirSync(dir,{recursive:true})
for(let [t,subs] of Object.entries(routes))for(let s of subs){
await go(p,t,s)
if(w===1440)console.log(s,(await p.locator('body').innerText()).slice(0,400))
await p.screenshot({path:dir+'/'+theme+'-'+w+'-'+s+'.png'})
}
await p.context().close()
}))}finally{await b.close()}
})()
