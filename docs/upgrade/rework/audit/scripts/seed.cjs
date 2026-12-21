// Seeds a realistic two-week history (precondition only; the tasks measured are done through the UI).
const pad=n=>String(n).padStart(2,'0')
const ld=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())
function build(now=new Date()){
 const subs=[{code:'CSE205',weeklyHours:12},{code:'MTH166',weeklyHours:8},{code:'PHY110',weeklyHours:6},{code:'CSE121',weeklyHours:6},{code:'ECE249',weeklyHours:5}]
 const dow=(now.getDay()+6)%7 // Mon=0
 const mon=new Date(now.getFullYear(),now.getMonth(),now.getDate()-dow)
 const day=(off)=>{const d=new Date(mon);d.setDate(d.getDate()+off);return d}
 const S=(off,subj,min,hh,mm)=>({subject:subj,duration:min*60,timestamp:ld(day(off))+'T'+pad(hh)+':'+pad(mm)+':00'})
 const sessions=[]
 // last week (Mon-Sun = -7..-1), this week (0..dow-1 full days, today partial)
 const plan={
 '-14':[['CSE205',90,9,0],['MTH166',60,15,0]],'-13':[['CSE121',120,10,0],['PHY110',45,21,0]],'-12':[['CSE205',100,9,30],['ECE249',60,20,0]],
 '-11':[['MTH166',90,9,0]],'-10':[['CSE205',120,10,0],['CSE121',60,16,0]],'-9':[['PHY110',90,21,30]],'-8':[],
 '-7':[['CSE205',120,9,0],['MTH166',60,11,30],['PHY110',60,21,0]],'-6':[['CSE205',90,9,0],['CSE121',90,16,0],['ECE249',45,20,30]],
 '-5':[['MTH166',120,9,30],['CSE205',60,15,0]],'-4':[['CSE205',100,9,0],['PHY110',50,21,0]],'-3':[['CSE121',120,10,0],['ECE249',60,16,0],['MTH166',45,21,0]],
 '-2':[['CSE205',150,9,0],['MTH166',60,15,0]],'-1':[],
 }
 plan[0]=[['CSE205',120,9,0],['MTH166',60,11,30],['CSE121',90,16,0],['ECE249',30,20,0]]
 plan[1]=[['CSE205',60,8,30],['PHY110',30,10,0]]
 for(const [k,v] of Object.entries(plan)){const off=+k+0; if(off>dow)continue; for(const [s,m,h,mi] of v) if(off>=-7) sessions.push(S(off,s,m,h,mi)); }
 const hist={}
 const all=[]
 for(const [k,v] of Object.entries(plan)){const off=+k; if(off>dow)continue; for(const [s,m,h,mi] of v){all.push(S(off,s,m,h,mi));const key=ld(day(off));hist[key]=(hist[key]||0)+m/60}}
 const dailyHistory=Object.entries(hist).map(([date,hours])=>({date,hours}))
 const weekSess=all.filter(x=>x.timestamp.slice(0,10)>=ld(mon)||true)
 // allocation.studied = this week seconds
 const studied={}
 for(const x of all)if(x.timestamp.slice(0,10)>=ld(mon))studied[x.subject]=(studied[x.subject]||0)+x.duration
 const alloc={Other:{studied:0}};subs.forEach(s=>alloc[s.code]={studied:studied[s.code]||0})
 const todaySecs=all.filter(x=>x.timestamp.slice(0,10)===ld(now)).reduce((a,x)=>a+x.duration,0)
 const notes=[
  {id:'n1',subject:'CSE205',text:'AVL rotations: LL, RR, LR, RL. Re-derive balance factor before the quiz.',createdAt:new Date(now.getTime()-3*864e5).toISOString()},
  {id:'n2',subject:'MTH166',text:'Integrating factor method for first-order linear ODE; check exactness first.',createdAt:new Date(now.getTime()-2*864e5).toISOString()},
  {id:'n3',subject:'PHY110',text:'Doubt: why does the interference pattern vanish with a path difference of lambda/2?',createdAt:new Date(now.getTime()-864e5).toISOString()}]
 const timerHistory=all.slice(-8).map(x=>({subject:x.subject,task:'Revision',duration:x.duration,timestamp:x.timestamp}))
 return {
  study_subjects_v1:subs,
  analyticsState_v4:{currentWeekSessions:all,dailyHistory,weeklyReview:{workedWell:'',improve:'',focus:''}},
  todosState_v4:{todos:[],allocation:alloc,todayStats:{studied:todaySecs,tasksDone:2,date:now.toDateString()},studyStreak:{current:dow+1,lastStudyDate:now.toDateString(),longest:6},activeTimerId:null,isPaused:false},
  quickNotes_v1:notes,timerHistory_v1:timerHistory}
}
async function seed(page){const d=build();await page.evaluate(d=>{for(const [k,v] of Object.entries(d))localStorage.setItem(k,JSON.stringify(v))},d);await page.reload();await page.waitForTimeout(900);return d}
module.exports={build,seed,ld}
