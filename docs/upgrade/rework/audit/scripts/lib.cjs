const {chromium,url}=require('../../../walk.cjs')
const fs=require('fs')
const SUBJ=[{code:'CSE205',weeklyHours:5},{code:'MTH166',weeklyHours:4},{code:'PHY110',weeklyHours:3},{code:'CSE121',weeklyHours:4},{code:'ECE249',weeklyHours:3}]
const VID=__dirname+'/../video/F01-F12/'
// counted driver
async function ctx(b,{width=1440,theme='dark',seed=true,video,name}={}){
 const c=await b.newContext({viewport:{width,height:width===390?844:960},colorScheme:theme,serviceWorkers:'block',recordVideo:video?{dir:VID+name,size:{width:width===390?390:1280,height:width===390?844:720}}:undefined})
 await c.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8472/')?r.continue():r.abort())
 if(seed)await c.addInitScript(s=>{if(!localStorage.getItem('study_subjects_v1')&&!sessionStorage.getItem('noseed'))localStorage.setItem('study_subjects_v1',JSON.stringify(s))},SUBJ)
 const p=await c.newPage()
 p.errs=[];p.on('pageerror',e=>p.errs.push(e.message))
 p.n={clicks:0,keys:0,waits:0}
 const oc=p.click.bind(p);p.click=async(s,o)=>{p.n.clicks++;return oc(s,o)}
 const ot=p.keyboard.type.bind(p.keyboard);p.keyboard.type=async(t,o)=>{p.n.keys+=t.length;return ot(t,o)}
 const op=p.keyboard.press.bind(p.keyboard);p.keyboard.press=async(k,o)=>{p.n.keys++;return op(k,o)}
 await p.goto(url);await p.waitForTimeout(900)
 p.reset=()=>{p.n={clicks:0,keys:0,waits:0}}
 return p}
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
module.exports={ctx,chromium,SUBJ,VID,sleep,url}
