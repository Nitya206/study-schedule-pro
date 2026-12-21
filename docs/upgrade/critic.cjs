const {chromium,open,routes,go}=require('./walk.cjs'),fs=require('fs')
const dir='future/'+process.argv[2],w=+process.argv[3]
;(async()=>{let b=await chromium.launch()
try{for(const theme of ['dark','light']){
const p=await open(b,w,theme,dir),v=p.video()
for(const [tab,subs] of Object.entries(routes))for(const s of subs){
await go(p,tab,s)
await p.screenshot({path:dir+'/'+theme+'-'+s+'.png'})
if(s==='today'){await p.fill('#v8CaptureInput','todo: Read seminar notes');await p.press('#v8CaptureInput','Enter');await p.waitForTimeout(500)}
if(s==='timer'){await p.evaluate(()=>lobdellStart());await p.waitForTimeout(500);await p.evaluate(()=>lobdellPause())}
}
await p.context().close();fs.renameSync(await v.path(),dir+'/'+theme+'.webm')
}}finally{await b.close()}})()
