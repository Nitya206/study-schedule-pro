const {chromium,url,go}=require('./walk.cjs'),fs=require('fs')
const dir='future/'+process.argv[2]
const read=f=>fs.readFileSync(dir+'/'+f,'utf8')
;(async()=>{
const html=fs.readFileSync('future/baseline/Study-Schedule-Pro.html','utf8').replace('<head>',()=>'<head><style>@layer vision;</style>').replace('</head>',()=>'<style>'+read('look.css')+'</style></head>').replace('</body>',()=>'<script>'+read('look.js')+'</script></body>')
const b=await chromium.launch()
try{for(const width of [1440,390])for(const theme of ['dark','light']){
const label=dir+'/'+theme+'-'+width
const c=await b.newContext({viewport:{width,height:width===390?844:960},colorScheme:theme,serviceWorkers:'block',recordVideo:{dir}})
await c.route('**/*',r=>r.request().url()===url?r.fulfill({contentType:'text/html',body:html}):r.request().url().startsWith('http://127.0.0.1:8472/')?r.continue():r.abort())
const p=await c.newPage(),v=p.video()
p.setDefaultTimeout(4500)
p.on('pageerror',e=>console.log(e.message))
await p.goto(url);await p.waitForTimeout(1100)
await p.screenshot({path:label+'-today.png'})
await p.getByRole('button',{name:'Quick 25',exact:true}).click()
await p.waitForTimeout(900)
await p.screenshot({path:label+'-timer.png'})
await p.click('#lobdellPauseBtn');await p.waitForTimeout(550)
await go(p,'today','today');await p.waitForTimeout(400)
await c.close();fs.renameSync(await v.path(),label+'.webm')
}}finally{await b.close()}})()
