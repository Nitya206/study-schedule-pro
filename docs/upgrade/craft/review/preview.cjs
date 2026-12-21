const fs=require('fs'), path=require('path')
const {open,go,chromium}=require('../../walk.cjs')
;(async()=>{let b=await chromium.launch();try{
for(let [width,theme] of [[1440,'dark'],[390,'light']]){
const page=await open(b,width,theme)
await page.addStyleTag({content:fs.readFileSync('../../src/reviewcraft.css','utf8')})
await page.addScriptTag({content:fs.readFileSync('../../src/reviewcraft.js','utf8')})
await go(page,'today','today'); await page.locator('#v8CaptureInput').fill('card Other | Sodium symbol | Na'); await page.locator('#v8CaptureGo').click();
await page.locator('#v8CaptureInput').fill('logged 45m'); await page.locator('#v8CaptureGo').click();
for(let sub of ['srs','analytics','logs']){
await go(page,'review',sub)
if(sub==='logs'){await page.locator('#quickNotesInput').fill('Review sodium valence');await page.locator('button[onclick="saveQuickNote()"]').click();}
await page.screenshot({path:'craft/review/populated-'+theme+'-'+width+'-'+sub+'.png',fullPage:true})
}
await page.locator('.craft-activity button').first().click()
console.log(width,await page.locator('.craft-day-detail').innerText())
await page.context().close()
}
}finally{await b.close()}})()
