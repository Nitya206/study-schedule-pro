// Limits test browsers across every process on this computer. BROWSER_SLOTS sets the limit.
const fs=require('fs'),path=require('path'),os=require('os')
const limit=+process.env.BROWSER_SLOTS||3,root=path.join(os.tmpdir(),'study-browser-slots')
let mine=null,open=0
const alive=pid=>{try{process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}}
function take(){
 fs.mkdirSync(root,{recursive:true})
 for(let i=0;i<limit;i++){
  const f=path.join(root,String(i))
  try{fs.writeFileSync(f,String(process.pid),{flag:'wx'});return f}catch{}
  try{const pid=+fs.readFileSync(f,'utf8');if(pid&&!alive(pid))fs.unlinkSync(f)}catch{}
 }
 return null
}
const free=()=>{if(mine){try{if(+fs.readFileSync(mine,'utf8')===process.pid)fs.unlinkSync(mine)}catch{}mine=null}}
process.on('exit',free)
module.exports=chromium=>new Proxy(chromium,{get(t,k){
 if(k!=='launch')return typeof t[k]==='function'?t[k].bind(t):t[k]
 return async options=>{
  // One slot covers every browser of this process, so a script never waits for itself.
  open++
  while(!mine&&!(mine=take()))await new Promise(r=>setTimeout(r,300+Math.random()*300))
  try{const b=await t.launch(options);b.on('disconnected',()=>{if(!--open)free()});return b}catch(e){if(!--open)free();throw e}
 }
}})
