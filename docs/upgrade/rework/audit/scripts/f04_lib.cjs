const w=require('../../../walk.cjs');const fs=require('fs')
const SUBJ=[['CSE205',4],['MTH166',4],['PHY110',3],['CSE121',3],['ECE249',3]].map(([code,weeklyHours])=>({code,weeklyHours}))
async function fresh(b,width=1440,theme='dark',vdir){
 const ctx=await b.newContext({viewport:{width,height:width===390?844:960},colorScheme:theme,serviceWorkers:'block',recordVideo:vdir?{dir:vdir}:undefined})
 await ctx.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8472/')?r.continue():r.abort())
 await ctx.addInitScript(s=>{if(!localStorage.getItem('study_subjects_v1')&&!sessionStorage.getItem('seeded')){localStorage.setItem('study_subjects_v1',s);sessionStorage.setItem('seeded','1')}},JSON.stringify(SUBJ))
 const p=await ctx.newPage();p.on('pageerror',e=>console.log('PAGEERR',e.message))
 p.on('dialog',d=>{console.log('NATIVE DIALOG',d.type(),d.message());d.accept()})
 await p.goto(w.url);await p.waitForTimeout(900);return p}
module.exports={...w,fresh,SUBJ}
