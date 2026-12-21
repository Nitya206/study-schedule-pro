const w=require('../../../walk.cjs'),fs=require('fs'),path=require('path')
const VID=path.resolve(__dirname,'../video/F03')
fs.mkdirSync(VID,{recursive:true})
const subjects=[['CSE205',6],['MTH166',5],['PHY110',4],['CSE121',5],['ECE249',4]].map(([code,weeklyHours])=>({code,weeklyHours}))
const iso=(d=0)=>{const x=new Date();x.setDate(x.getDate()+d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')}
let nid=1800000000000
const T=(task,subject,o={})=>Object.assign({id:nid++,task,subject,priority:'Medium',kind:'study',dueDate:null,dueWindow:null,dueTime:null,estimatedMinutes:null,recurring:null,category:null,completed:false,accumulatedSeconds:0,lastStartTime:null,createdAt:new Date().toISOString(),subtasks:[],sessionNotes:[],sessionRatings:[],isFocusTodo:false},o)
// open a fresh context; seed subjects (precondition) and optional todos, then reload
async function fresh(b,width,name,{todos,theme='dark',video=true}={}){
  const p=await w.open(b,width,theme,video?VID+'/_tmp_'+name:undefined)
  await p.evaluate(([s,t])=>{localStorage.setItem('study_subjects_v1',JSON.stringify(s));if(t)localStorage.setItem('todosState_v4',JSON.stringify({todos:t,ritualDismissed:{},shoppingDismissed:{},budgetDismissed:{},allocation:{},todayStats:{studied:0,tasksDone:0,date:new Date().toDateString()},studyStreak:{current:0,lastStudyDate:null,longest:0},activeTimerId:null,isPaused:false}))},[subjects,todos||null])
  await p.reload();await p.waitForTimeout(750)
  await w.go(p,'plan','todos')
  p.dialogs=[];p.on('dialog',async d=>{p.dialogs.push(d.type()+': '+d.message());await d.accept(p._dlgText||'')})
  return p
}
class M{constructor(p,name){this.p=p;this.name=name;this.clicks=0;this.keys=0;this.containers=new Set(['todos page']);this.decisions=0;this.waits=[];this.log=[]}
 async click(loc,why){this.clicks++;this.log.push('click '+why);await loc.click()}
 async select(loc,val,why){this.clicks+=2;this.decisions++;this.log.push('select '+why+'='+val);await loc.selectOption(val)}
 async type(loc,text,why){this.clicks++;this.keys+=text.length;this.log.push('type '+why+' "'+text+'"');await loc.fill(text)}
 async key(k,why){this.keys++;this.log.push('key '+k+' '+why);await this.p.keyboard.press(k)}
 dec(n=1){this.decisions+=n}
 cont(c){this.containers.add(c)}
 async wait(ms,why){this.waits.push(why+' '+ms+'ms');await this.p.waitForTimeout(ms)}
 async done(){const p=this.p;await p.waitForTimeout(600);const v=p.video();await p.context().close();const f=await v.path();const dst=VID+'/'+this.name+'.webm';try{fs.renameSync(f,dst)}catch(e){}
  const fs2=require('fs');fs2.rmSync(path.dirname(f),{recursive:true,force:true});
  console.log(JSON.stringify({task:this.name,clicks:this.clicks,keys:this.keys,containers:[...this.containers],decisions:this.decisions,waits:this.waits,dialogs:p.dialogs,log:this.log}))}
}
module.exports={w,fresh,M,T,iso,subjects}
