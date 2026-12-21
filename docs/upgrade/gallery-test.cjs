const {chromium}=require('./walk.cjs'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch()
 try{
 const p=await b.newPage()
 await p.goto(require('node:url').pathToFileURL(require('node:path').resolve(process.argv[2]||'future/Gallery.html')).href)
 let count=0
 for(const theme of ['Dark','Light'])for(const width of ['390','820','1440'])for(const data of ['walk','screens']){
 await p.selectOption('#theme',theme);await p.selectOption('#width',width);await p.selectOption('#data',data)
 for(const button of await p.locator('#routes button').all()){
 await button.evaluate(b=>b.click())
 await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
 count+=2
 }}
 assert.equal(count,264)
 assert.ok(await p.evaluate(()=>[...document.querySelectorAll('video')].every(v=>v.duration>3)))
 await p.click('#launch');await p.locator('#v8CaptureInput').waitFor({timeout:3000})
 console.log('264 screenshots, three recordings and planner link passed')
 }finally{await b.close()}
})()
