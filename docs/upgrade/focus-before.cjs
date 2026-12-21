const {chromium,url}=require('./walk.cjs'),fs=require('fs')
;(async()=>{
 const b=await chromium.launch()
 try{
 const html=fs.readFileSync('refinement/before/Study-Schedule-Pro.html','utf8')
 for(const theme of ['light','dark'])for(const width of [474,1440]){
 const p=await b.newPage({viewport:{width,height:width===474?700:960},colorScheme:theme,serviceWorkers:'block'})
 await p.route('**/*',route=>route.request().url()===url?route.fulfill({contentType:'text/html',body:html}):route.request().url().startsWith('http://127.0.0.1:8472/')?route.continue():route.abort())
 await p.goto(url)
 await p.waitForTimeout(800)
 await p.keyboard.press('f')
 await p.waitForSelector('#focusOverlay.active')
 await p.waitForTimeout(500)
 await p.screenshot({path:'refinement/focus/'+theme+'-'+width+'-previous.png'})
 await p.close()
 }
 }finally{await b.close()}
})()
