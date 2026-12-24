// Shared layer. Features read and write each other through window.Study.
window.Study=(()=>{
/** @type {any} */
const S={}
const parse=(raw,fallback)=>{try{const v=JSON.parse(raw);return v??fallback}catch{return fallback}}
const read=(key,fallback)=>parse(localStorage.getItem(key),fallback)
const write=(key,value)=>localStorage.setItem(key,JSON.stringify(value))
const isObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const uid=prefix=>prefix+Date.now().toString(36)+Math.random().toString(36).slice(2,7)
const hash=text=>{let h=5381;for(const c of text)h=((h*33)^c.codePointAt(0))>>>0;return h.toString(36)}
Object.assign(S,{read,write,uid})

// ---------- Change events ----------

const listeners=new Set()
let queued=new Set(),quiet=0,source='local',version=0
// Rises with every stored change, so computed views know when to recompute.
S.version=()=>version
function emit(keys,origin){
 for(const l of [...listeners])if(!l.keys||keys.some(k=>l.keys.has(k))){
  try{l.fn({keys,source:origin})}catch(error){console.warn('[Study] listener failed',error)}
 }
 document.dispatchEvent(new CustomEvent('study:change',{detail:{keys,source:origin}}))
}
function note(key){
 if(quiet||!studyKeys.includes(key))return
 if(!queued.size)queueMicrotask(()=>{const keys=[...queued];queued=new Set();if(keys.length)emit(keys,source)})
 queued.add(key)
}
S.on=(keys,fn)=>{
 const l={keys:keys&&new Set([].concat(keys)),fn}
 listeners.add(l)
 return()=>listeners.delete(l)
}
S.quietly=fn=>{quiet++;try{return fn()}finally{quiet--}}
// Writes that the browser refuses inside an action, so that the whole action can be taken back.
let refused=null
const proto=Storage.prototype
for(const name of ['setItem','removeItem']){
 const original=proto[name]
 proto[name]=function(key,...rest){
  if(this!==localStorage)return original.call(this,key,...rest)
  const before=this.getItem(key)
  let result
  try{result=original.call(this,key,...rest)}catch(error){if(refused&&studyKeys.includes(String(key)))refused.add(String(key));throw error}
  if(before!==this.getItem(key)){version++;note(String(key))}
  return result
 }
}
// Sync replaces a whole key. Rows made here that no remote copy has seen yet are put back.
let pending={}
const merges=['study_sessions_v1','study_links_v1','study_reviews_v1']
const savePending=()=>S.device.set('pending',pending)
function track(key,id){(pending[key]??={})[id]=Date.now();savePending()}
// Reviews keep their rows inside an object.
const rowsOf=value=>Array.isArray(value)?value:value?.rows||[]
const withRows=(value,rows)=>key=>key==='study_reviews_v1'?{v:1,runs:[],...value,rows}:rows
function mergeRemote(key,oldRaw,newRaw){
 const mine=pending[key]
 if(!mine||!Object.keys(mine).length)return
 const now=rowsOf(parse(newRaw,[])),had=new Set(now.map(x=>x.id)),was=new Map(rowsOf(parse(oldRaw,[])).map(x=>[x.id,x]))
 const lost=[]
 for(const id of Object.keys(mine)){
  if(had.has(id)||!was.has(id)||Date.now()-mine[id]>30*864e5)delete mine[id]
  else lost.push(was.get(id))
 }
 savePending()
 if(lost.length)setTimeout(()=>{const value=read(key,null),list=rowsOf(value);write(key,withRows(value,[...list,...lost.filter(x=>!list.some(y=>y.id===x.id))])(key));S.refresh([key],'remote')})
}
// Each card keeps its latest review, whichever device it was made on.
const reviewFields=['s','d','ef','interval','reps','lapses','due','baseDue','lastAt']
function mergeCards(oldRaw,newRaw){
 const was=parse(oldRaw,{}),now=parse(newRaw,{}),later=[]
 for(const[subject,deck]of Object.entries(now||{}))for(const id of Object.keys(deck||{}))if((was?.[subject]?.[id]?.lastAt||0)>(deck[id].lastAt||0))later.push([subject,id,was[subject][id]])
 if(later.length)setTimeout(()=>{
  const all=read('studypro_v7_srs',{});let n=0
  for(const[subject,id,mine]of later){
   const card=all[subject]?.[id];if(!card||(card.lastAt||0)>=mine.lastAt)continue
   for(const f of reviewFields)if(mine[f]===undefined)delete card[f];else card[f]=mine[f]
   n++
  }
  if(n){write('studypro_v7_srs',all);S.refresh(['studypro_v7_srs'],'remote')}
 })
}
S.track=track
addEventListener('storage',e=>{
 version++
 if(e.key&&!e.isTrusted&&merges.includes(e.key))mergeRemote(e.key,e.oldValue,e.newValue)
 if(e.key==='studypro_v7_srs'&&!e.isTrusted)mergeCards(e.oldValue,e.newValue)
 if(e.key&&studyKeys.includes(e.key)&&!e.isTrusted)setTimeout(()=>emit([e.key],'remote'),250)
 else if(e.key&&studyKeys.includes(e.key))S.refresh([e.key],'remote')
})

// ---------- Device store and clock ----------

// Values here belong to one device and never sync.
let database
const openDevice=()=>database??=new Promise(resolve=>{
 try{
  const req=indexedDB.open('study_device_v1',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('values')
  req.onsuccess=()=>resolve(req.result)
  req.onerror=req.onblocked=()=>resolve(null)
 }catch{resolve(null)}
})
const deviceCall=async(mode,fn)=>{
 const db=await openDevice()
 if(!db)return null
 return new Promise(resolve=>{
  try{
   const req=fn(db.transaction('values',mode).objectStore('values'))
   req.onsuccess=()=>resolve(req.result??null)
   req.onerror=()=>resolve(null)
  }catch{resolve(null)}
 })
}
S.device={
 get:name=>deviceCall('readonly',store=>store.get(name)),
 set:(name,value)=>deviceCall('readwrite',store=>value===null?store.delete(name):store.put(value,name)),
 async id(){
  let id=await S.device.get('id')
  if(!id){id=uid('dv-');await S.device.set('id',id)}
  return id
 }
}
S.device.get('pending').then(saved=>{if(saved)for(const[key,ids]of Object.entries(saved))pending[key]={...ids,...pending[key]}})

const ticks=new Set()
const runTicks=()=>{const now=new Date();for(const fn of ticks)try{fn(now)}catch(error){console.warn('[Study] tick failed',error)}}
S.tick=fn=>{ticks.add(fn);queueMicrotask(()=>fn(new Date()));return()=>ticks.delete(fn)}
try{
 // A worker keeps time while the tab is in the background.
 const clock=new Worker(URL.createObjectURL(new Blob(['const next=()=>setTimeout(()=>{postMessage(0);next()},60000-Date.now()%60000);next()'],{type:'text/javascript'})))
 clock.onmessage=runTicks
}catch{setInterval(runTicks,60000)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)runTicks()})

// ---------- In-place refresh ----------

const blank={
 todosState_v4:()=>{todos=[];todayStats={studied:0,tasksDone:0,date:new Date().toDateString()};studyStreak={current:0,lastStudyDate:null,longest:0}},
 exams_v1:()=>{exams=[]},
 quickNotes_v1:()=>{quickNotes=[]},
 timerHistory_v1:()=>{timerHistory=[]},
 analyticsState_v4:()=>{currentWeekSessions=[];dailyHistory=[];weeklyReview={workedWell:'',improve:'',focus:''}},
 marksState_v1:()=>{marksState=getDefaultMarksSeed()},
 hourlyStudyData_v1:()=>{hourlyStudyData={}},
 scheduleState_v4:()=>{for(const day of Object.values(scheduleData))day.slots=[];adjustments={};skippedSlots={};bufferChoices={}},
 attendanceState_v1:()=>{attendanceState={subjects:[]}},
 subjectColors_v1:()=>{subjectColors={}},
 settings_v4:()=>{settings=structuredClone(settingDefaults)}
}
const extra=[]
S.onRefresh=(keys,fn)=>extra.push({keys:new Set([].concat(keys)),fn})
S.refresh=(keys,origin='local')=>{
 S.quietly(()=>{
  for(const key of keys)if(localStorage.getItem(key)===null)try{blank[key]?.()}catch{}
  if(keys.includes('study_subjects_v1'))syncSubjects()
  if(keys.includes('todosState_v4'))for(const a of Object.values(allocation))a.studied=0
  legacyRefresh(keys.filter(k=>k!=='study_subjects_v1'))
  if(keys.some(k=>k.startsWith('studypro_v7_')))window.v7Reload?.()
  if(keys.includes('study_subjects_v1')){try{renderTodos();renderSchedule();renderAllocation()}catch{}}
  if(keys.some(k=>['analyticsState_v4','todosState_v4','study_sessions_v1'].includes(k)))for(const fn of ['renderSessionLog','updateCharts','updateDailyGoalProgress'])try{window[fn]?.()}catch{}
  if(keys.includes('quickNotes_v1'))try{renderSubjectNotes()}catch{}
  if(keys.includes('timerHistory_v1'))try{renderTimerHistory()}catch{}
 })
 for(const item of extra)if(keys.some(k=>item.keys.has(k)))try{item.fn(keys)}catch(error){console.warn('[Study] refresh failed',error)}
 emit(keys,origin)
}
const legacyRerender=window.TRACKERS_SYNC_RERENDER
const legacyRefresh=keys=>{if(keys.length)legacyRerender?.(keys)}
window.TRACKERS_SYNC_RERENDER=keys=>S.refresh(keys?.length?keys:[...studyKeys],'remote')

// ---------- Undo ----------

// Reverses one action and keeps unrelated edits made since then.
const CLASH=Symbol('clash')
// Study totals are sums, so undoing a session takes back only its own share.
const sums=new Set(['studied','hours'])
// Running counts change with every action, so an undo takes back its own share of them too.
const counters=new Set(['tasksDone','count','weeklyGoal'])
// These follow from other records or hold the last choice, and later values stay.
const follows=new Set(['studyStreak','lastStudyDate']),lastChoice=new Set(['lobdellState_v4','study_focus_prefs_v1'])
const plain=v=>['string','number'].includes(typeof v)
// A map that one action made and later ones filled holds only values and names, never records.
const simple=x=>isObject(x)?x.id==null&&Object.values(x).every(simple):!Array.isArray(x)||x.every(plain)
const holds=x=>isObject(x)&&Object.entries(x).some(([k,v])=>sums.has(k)||counters.has(k)||holds(v))
const zeroed=x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,sums.has(k)||counters.has(k)?0:isObject(v)?zeroed(v):v]))
// Extra classes carry the id of their course, so a repeated id is told apart by date and time.
const repeated=list=>new Set(list.map(x=>x.id)).size<list.length
function rowKeys(list,derived,shared){
 const seen={}
 return new Map(list.map(x=>{
  const own=x.id??(derived?x.sid??x.date:undefined);let k=own==null?JSON.stringify(x):shared?[own,x.date,x.slot??x.time].join('|'):String(own)
  seen[k]=(seen[k]||0)+1
  return[seen[k]>1?k+'#'+seen[k]:k,x]
 }))
}
/** @param {boolean|'hours'} [derived] */
function revert(before,after,now,derived=false,field=''){
 if(same(after,now))return before
 if(same(before,after))return now
 if((derived&&sums.has(field)||derived==='hours'||counters.has(field))&&[before,after,now].every(Number.isFinite))return Math.max(0,now-after+before)
 if(follows.has(field))return now
 if(derived==='hours'&&before===undefined&&Number.isFinite(after)&&Number.isFinite(now))return now-after||undefined
 if(before===undefined&&[after,now].every(v=>Array.isArray(v)&&v.every(x=>isObject(x)&&(derived||x.id!=null))))before=[]
 if(before===undefined&&isObject(after)&&isObject(now)&&(derived?holds(after):Object.keys(after).some(k=>counters.has(k))))before=zeroed(after)
 const made=before===undefined&&!!field&&isObject(after)&&isObject(now)&&simple(after)&&simple(now)
 if(made)before={}
 if(before===undefined&&!!field&&[after,now].every(v=>Array.isArray(v)&&v.every(plain)))before=[]
 // Today's counts start over on a new day, so an undo then takes back only its own share.
 if(field==='todayStats'&&isObject(before)&&isObject(after)&&isObject(now)&&before.date!==after.date)before=after.date===now.date?zeroed(after):before
 if(isObject(after)&&isObject(now)&&isObject(before)){
  const out={...now},own=[before,after,now].some(x=>x.weeklyTargetMode!=='sum')
  for(const key of new Set([...Object.keys(before),...Object.keys(after)])){
   // The weekly target is a sum only while it follows the subjects. An own target is a choice.
   if(key==='weeklyGoal'&&own&&!same(before[key],after[key])&&!same(after[key],now[key]))return CLASH
   const v=revert(before[key],after[key],now[key],derived,key)
   if(v===CLASH)return CLASH
   if(v===undefined)delete out[key]
   else out[key]=v
  }
  return made&&!Object.keys(out).length?undefined:out
 }
 // A list of names, such as the hidden sections: the names this action added go, and the ones it removed return.
 if([before,after,now].every(v=>Array.isArray(v)&&v.every(plain)&&new Set(v).size===v.length)){
  const added=after.filter(x=>!before.includes(x)),removed=before.filter(x=>!after.includes(x))
  if(added.length||removed.length||!before.length)return[...now.filter(x=>!added.includes(x)),...removed.filter(x=>!now.includes(x))]
 }
 if([before,after,now].every(v=>Array.isArray(v)&&v.every(x=>isObject(x)&&(derived||x.id!=null)))){
  const shared=!derived&&[before,after,now].some(repeated),b=rowKeys(before,derived,shared),a=rowKeys(after,derived,shared),n=rowKeys(now,derived,shared),merged=new Map()
  for(const id of new Set([...b.keys(),...n.keys()])){
   const v=revert(b.get(id),a.get(id),n.get(id),derived)
   if(v===CLASH)return CLASH
   if(v!==undefined)merged.set(id,v)
  }
  // An order chosen after this action stays. Else the rows return to the order before it.
  const inBoth=(x,y)=>[...x.keys()].filter(id=>y.has(id)).join('\n'),moved=inBoth(b,a)!==inBoth(a,b),later=inBoth(a,n)!==inBoth(n,a)
  const[base,rest]=later&&!moved?[n,b]:[b,n],order=[...base.keys()].filter(id=>merged.has(id))
  // A row that came back or was made since stays beside the row it follows now.
  let at=0
  for(const id of rest.keys()){
   if(!merged.has(id))continue
   const i=order.indexOf(id)
   if(i>=0)at=i+1
   else order.splice(at++,0,id)
  }
  return order.map(id=>merged.get(id))
 }
 return CLASH
}
const untracked=key=>key.startsWith('v8_last_')||key==='activeTimer'
const snapshot=()=>Object.fromEntries(studyKeys.filter(k=>!untracked(k)).map(k=>[k,localStorage.getItem(k)]))
const history=[]
let running=0,held=null
const plainToast=window.showToast
const notices=()=>/** @type {any[]} */([...document.querySelectorAll('#toastContainer .toast')])
window.showToast=function(message,type,action){
 if(running&&!action&&type!=='error'){held={message,type};return}
 return plainToast.apply(this,arguments)
}
function undoEntry(entry){
 if(entry.fn){
  history.splice(history.indexOf(entry),1)
  for(const t of notices())if(t.studyEntry===entry)t.remove()
  entry.fn()
  return true
 }
 const next={}
 for(const key of entry.keys){
  const b=entry.before[key],a=entry.after[key],n=localStorage.getItem(key)
  if(n===a){next[key]=b;continue}
  // A list or a map made by this action keeps what was added since.
  const value=n===null||a===null||b===null&&!isObject(parse(a,a))&&!Array.isArray(parse(a,a))?CLASH:revert(b===null?(isObject(parse(a,a))?undefined:[]):parse(b,b),parse(a,a),parse(n,n),key==='hourlyStudyData_v1'?'hours':entry.keys.includes(LEDGER)&&key!==LEDGER,b===null?key:'')
  if(value===CLASH&&lastChoice.has(key))continue
  if(value===CLASH){entry.clashed=true;plainToast(entry.label+' was not undone, because '+(key==='study_live_session_v1'?'the session has moved on.':'it was edited again.'),'warning');return false}
  next[key]=value===undefined?null:typeof value==='string'?value:JSON.stringify(value)
 }
 const run0=entry.keys.includes(LEDGER)?bestRun():0
 try{S.quietly(()=>studyBackup.apply(next))}
 catch{plainToast('Could not undo. Check available storage.','error');return false}
 if(entry.also)try{entry.also()}catch(error){console.warn('[Study] linked undo failed',error)}
 const i=history.indexOf(entry)
 if(i>=0)history.splice(i,1)
 S.refresh(entry.keys,'undo')
 if(entry.keys.includes(LEDGER)){
  const was=[studyStreak.current,studyStreak.longest]+''
  if(studyStreak.longest&&studyStreak.longest<=run0)studyStreak.longest=bestRun()
  updateStreak()
  if([studyStreak.current,studyStreak.longest]+''!==was)S.quietly(()=>saveTodosState())
 }
 for(const t of notices())if(t.studyEntry===entry)t.remove()
 plainToast('Undone · '+entry.label,'info')
 return true
}
function finish(label,before,options={}){
 const after=snapshot()
 const keys=Object.keys(before).filter(k=>before[k]!==after[k])
 const message=held
 if(!running)held=null
 if(!keys.length){if(message&&!running)plainToast(message.message,message.type);return{ok:false,undo:()=>false}}
 const entry={label,keys,before,after,at:Date.now(),notice:'',also:options.also}
 history.push(entry)
 if(history.length>30)history.shift()
 const undo=()=>undoEntry(entry)
 if(options.toast!==false&&!running){
  entry.notice=options.message||message?.message||label
  const had=new Set(notices())
  plainToast(entry.notice,'success',{label:'Undo',fn:undo})
  for(const t of notices())if(!had.has(t))t.studyEntry=entry
 }
 return{ok:true,undo}
}
// An action that stops half way leaves nothing behind, in storage or on screen.
function takeBack(before,extra){
 held=null
 const changed=Object.keys(before).filter(k=>before[k]!==localStorage.getItem(k)),grows=k=>(before[k]||'').length-(localStorage.getItem(k)||'').length
 S.quietly(()=>{for(const k of changed.sort((a,b)=>grows(a)-grows(b)))try{if(before[k]===null)localStorage.removeItem(k);else localStorage.setItem(k,before[k])}catch(error){console.warn('[Study] could not restore '+k,error)}})
 try{S.refresh([...new Set([...changed,...extra])],'undo')}catch(error){console.warn('[Study] refresh after a refused save failed',error)}
}
const notSaved=()=>{plainToast('Not saved, because this browser has no storage left. Nothing was changed.','error');return{ok:false,problem:'No storage left',undo:()=>false}}
S.undo={
 run(label,fn,options){
  if(running)return{ok:true,result:fn(),undo:()=>false}
  const before=snapshot()
  let result
  running++;refused=new Set()
  const stopped=()=>{const bad=refused;refused=null;running--;return bad}
  try{result=fn()}catch(error){
   const bad=stopped();takeBack(before,bad)
   if(!bad.size&&!/quota/i.test(error?.name||''))throw error
   return notSaved()
  }
  const bad=stopped()
  if(bad.size){takeBack(before,bad);return notSaved()}
  return{...finish(label,before,options),result}
 },
 // A step that a function takes back, such as a restore point after a reload. message shows the notice with Undo.
 add(label,fn,message=''){
  const entry={label,keys:[],before:{},after:{},at:Date.now(),notice:message,fn},undo=()=>history.includes(entry)&&undoEntry(entry)
  history.push(entry)
  if(history.length>30)history.shift()
  if(message){
   const had=new Set(notices())
   plainToast(message,'success',{label:'Undo',fn:undo})
   for(const t of notices())if(!had.has(t))t.studyEntry=entry
  }
  return{ok:true,undo}
 },
 // An action that can't be reversed any more steps aside, so older ones stay within reach.
 last(){
  const entry=history.at(-1)
  if(!entry){plainToast('Nothing to undo','info');return false}
  const done=undoEntry(entry)
  if(!done&&entry.clashed&&history.includes(entry))history.splice(history.indexOf(entry),1)
  return done
 },
 list:()=>[...history].reverse().map(e=>({label:e.label,at:e.at,undo:()=>undoEntry(e)}))
}
document.addEventListener('keydown',e=>{
 if(!(e.metaKey||e.ctrlKey)||e.shiftKey||e.key.toLowerCase()!=='z')return
 if(e.target instanceof Element&&e.target.closest('input,textarea,select,[contenteditable=true]'))return
 e.preventDefault()
 S.undo.last()
})

// ---------- Settings ----------

S.settings={
 get:path=>path.split('.').reduce((v,k)=>v?.[k],settings),
 set:(path,value,label='Setting changed',options)=>S.undo.run(label,()=>{
  const keys=path.split('.'),last=keys.pop()
  let at=settings
  for(const k of keys)at=at[k]=Array.isArray(at[k])?[...at[k]]:{...at[k]}
  if(value===undefined)delete at[last]
  else at[last]=value
  write('settings_v4',settings)
  S.quietly(()=>updateSettingsUI())
 },options)
}

// ---------- Subjects ----------

const SUBJECTS='study_subjects_v1'
const norm=text=>String(text??'').trim().replace(/\s+/g,' ').toLowerCase()
const tight=text=>norm(text).replace(/[^a-z0-9]/g,'')
const lead=name=>String(name??'').split(':')[0].trim()
const OTHER={id:'s-other',code:'Other',name:'Other',weeklyHours:0,color:'#8a94a6',reserved:true}
const rows=()=>{const list=read(SUBJECTS,[]);return Array.isArray(list)?list.filter(x=>x?.code):[]}

// The first id comes from the code, so two devices that migrate separately agree.
function withIds(list){
 const used=new Set(list.map(x=>x.id).filter(Boolean))
 return list.map((x,i)=>{
  if(x.id&&x.color)return x
  let id=x.id||'s-'+(tight(x.code)||hash(x.code))
  if(!x.id&&used.has(id))id=uid('s-')
  used.add(id)
  return{...x,id,color:x.color||read('subjectColors_v1',{})[x.code]||SUBJECT_PALETTE[i%SUBJECT_PALETTE.length]}
 })
}
function syncSubjects(){
 const list=rows(),live=list.filter(x=>!x.archived)
 subjectList.splice(0,subjectList.length,...live)
 const total=live.reduce((n,x)=>n+(+x.weeklyHours||0),0)
 for(const code of Object.keys(allocation))if(code!=='Other'&&!live.some(x=>x.code===code))delete allocation[code]
 for(const x of live){
  const h=+x.weeklyHours||0
  allocation[x.code]={percent:total?Math.round(h/total*100):0,weeklyHours:h,studied:allocation[x.code]?.studied||0}
 }
 const other=allocation.Other
 delete allocation.Other
 allocation.Other=other||{percent:0,weeklyHours:0,studied:0}
 if(typeof subjectDraft!=='undefined')subjectDraft=null
 injectSubjectCSS()
 fillSubjectPickers()
 renderSubjectsEditor()
 window.refreshSubjectAliases?.()
}
function commitSubjects(list){write(SUBJECTS,list);S.quietly(syncSubjects)}

// Every place a subject code is stored, as [key, rewrite(value, map)].
const swapField=field=>(list,map)=>list.map(x=>x&&map(x[field])!==x[field]?{...x,[field]:map(x[field])}:x)
const swapKeys=(obj,map,join)=>{
 const out={}
 for(const[k,v]of Object.entries(obj)){const to=map(k);out[to]=to in out?join(out[to],v):v}
 return out
}
const swapName=(x,map)=>{const code=lead(x.name),to=map(code);return to===code?x:{...x,name:to+String(x.name).slice(String(x.name).indexOf(code)+code.length)}}
// A block is named by its subject code, alone or in front of more words.
const swapActivity=(b,map)=>{
 const text=String(b?.activity??''),hit=/^\s*([^\s:]+(?:\s\d+\w*)?)(?=\s|:|$)/.exec(text)
 for(const code of new Set([text.trim(),lead(text),hit?.[1],text.trim().split(/\s+/)[0]]))if(code&&map(code)!==code)return{...b,activity:text.replace(code,()=>map(code))}
 return b
}
// A feature adds an entry for each key that stores subject codes.
const places=S.places={
 scheduleState_v4:(v,m)=>({...v,slotsByDay:Object.fromEntries(Object.entries(v.slotsByDay||{}).map(([d,list])=>[d,Array.isArray(list)?list.map(b=>swapActivity(b,m)):list]))}),
 study_schedule_dates_v1:(v,m)=>({...v,days:Object.fromEntries(Object.entries(v.days||{}).map(([d,x])=>[d,x.blocks?{...x,blocks:x.blocks.map(b=>swapActivity(b,m))}:x]))}),
 lobdellSessions_v1:swapField('subject'),
 sessionRatings_v1:swapField('subject'),
 todosState_v4:(v,m)=>({...v,todos:swapField('subject')(v.todos||[],m),...(v.allocation&&{allocation:swapKeys(v.allocation,m,(a,b)=>({...a,studied:(a.studied||0)+(b.studied||0)}))})}),
 exams_v1:swapField('subject'),
 studypro_v7_deadlines:swapField('subject'),
 studypro_v7_session_history:swapField('subject'),
 quickNotes_v1:swapField('subject'),
 timerHistory_v1:swapField('subject'),
 study_sessions_v1:swapField('subject'),
 analyticsState_v4:(v,m)=>({...v,currentWeekSessions:swapField('subject')(v.currentWeekSessions||[],m)}),
 studypro_v7_srs:(v,m)=>swapKeys(v,m,(a,b)=>({...a,...b})),
 subjectColors_v1:(v,m)=>swapKeys(v,m,a=>a),
 subjectGrades_v1:(v,m)=>swapKeys(v,m,a=>a),
 customTemplates_v1:(v,m)=>v.map(t=>({...t,tasks:swapField('subject')(t.tasks||[],m)})),
 lobdellState_v4:(v,m)=>({...v,subject:m(v.subject)}),
 attendanceState_v1:(v,m)=>({...v,subjects:(v.subjects||[]).map(x=>swapName(x,m))}),
 marksState_v1:(v,m)=>({...v,semesters:(v.semesters||[]).map(s=>({...s,subjects:(s.subjects||[]).map(x=>swapName(x,m))}))})
}
function rewrite(from,to,fromId,toId){
 // Older records may hold the code in another case.
 const map=v=>v===from||typeof v==='string'&&norm(v)===norm(from)?to:v
 const touched=[]
 const swapId=v=>Array.isArray(v)?v.map(swapId):isObject(v)?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,k==='subjectId'&&x===fromId?toId:swapId(x)])):v
 for(const key of studyKeys){
  const raw=localStorage.getItem(key)
  if(raw===null||key===SUBJECTS)continue
  let value=parse(raw,null)
  if(value===null||typeof value!=='object')continue
  if(places[key])value=places[key](value,map)
  if(fromId!==toId)value=swapId(value)
  const next=JSON.stringify(value)
  if(next!==raw){localStorage.setItem(key,next);touched.push(key)}
 }
 return touched
}
// Gives the rows of one subject, told apart by its id, another code.
function recode(from,to,id){
 const map=v=>typeof v==='string'&&norm(v)===norm(from)?to:v,touched=[]
 const walk=v=>{
  if(Array.isArray(v))return v.map(walk)
  if(!isObject(v))return v
  const out=Object.fromEntries(Object.entries(v).map(([k,x])=>[k,walk(x)]))
  if(v.subjectId!==id)return out
  if('subject'in v)out.subject=map(v.subject)
  if('name'in v&&!('subject'in v))return swapName(out,map)
  return'activity'in v?swapActivity(out,map):out
 }
 for(const key of studyKeys){
  const raw=localStorage.getItem(key),value=raw===null||key===SUBJECTS?null:parse(raw,null)
  if(value===null||typeof value!=='object')continue
  const next=JSON.stringify(walk(value))
  if(next!==JSON.stringify(value)){localStorage.setItem(key,next);touched.push(key)}
 }
 return touched
}
const codeProblem=(code,list,id)=>{
 const text=String(code??'').trim()
 if(!text)return'Enter a subject code'
 if(text.length>24)return'Use 24 characters or fewer'
 if(/['"<>`\\\n\r]/.test(text))return'Leave out quotes, brackets and backslashes'
 if(['other','constructor','__proto__','prototype'].includes(text.toLowerCase()))return text+' is a reserved name'
 return list.some(x=>x.id!==id&&norm(x.code)===norm(text))?text+' already exists':''
}
// Lists resolve the same few codes many times. Answers stay until the stored subjects change, and callers get copies.
let resolvedText=null,resolved=new Map()
const subjects=S.subjects={
 list:({archived=false,other=false}={})=>[...withIds(rows()).filter(x=>archived||!x.archived),...(other?[OTHER]:[])],
 get:id=>id===OTHER.id?OTHER:subjects.list({archived:true}).find(x=>x.id===id)||null,
 byCode:code=>norm(code)==='other'?OTHER:subjects.list({archived:true}).find(x=>norm(x.code)===norm(code))||null,
 resolve(text){
  const raw=localStorage.getItem(SUBJECTS);if(raw!==resolvedText){resolvedText=raw;resolved=new Map()}
  if(!resolved.has(text))resolved.set(text,subjects.look(text))
  const hit=resolved.get(text)
  return{...hit,subject:hit.subject&&hit.subject!==OTHER?structuredClone(hit.subject):hit.subject}
 },
 look(text){
  const all=subjects.list({archived:true}),exact=subjects.byCode(text)
  if(exact)return{id:exact.id,subject:exact,match:'exact'}
  const alias=all.find(x=>x.aliases?.some(a=>norm(a)===norm(text))||x.name&&norm(x.name)===norm(text))
  if(alias)return{id:alias.id,subject:alias,match:'alias'}
  const t=tight(lead(text)),near=t.length>1&&all.find(x=>tight(x.code)===t||tight(x.name)===t)
  return near?{id:near.id,subject:near,match:'near'}:{id:null,subject:null,match:'none'}
 },
 problem:(code,id)=>codeProblem(code,rows(),id),
 color:code=>{const x=subjects.byCode(code);return x?.color||OTHER.color},
 add(fields,options){
  const list=withIds(rows()),problem=codeProblem(fields.code,list)
  if(problem)return{ok:false,problem}
  const base='s-'+(tight(fields.code)||hash(fields.code))
  const taken=new Set(list.map(x=>x.color))
  const subject={weeklyHours:0,...fields,code:fields.code.trim(),
   id:list.some(x=>x.id===base||x.aliases?.some(a=>tight(a)===tight(fields.code)))?uid('s-'):base,
   color:fields.color||SUBJECT_PALETTE.find(c=>!taken.has(c))||SUBJECT_PALETTE[list.length%SUBJECT_PALETTE.length]}
  return{...S.undo.run('Added '+subject.code,()=>commitSubjects([...list,subject]),options),subject}
 },
 update(id,fields,options){
  const{code,id:_,...rest}=fields
  if(code!==undefined&&code.trim()!==subjects.get(id)?.code)return subjects.rename(id,code,options)
  const label=subjects.get(id)?.code+' updated'
  return S.undo.run(label,()=>commitSubjects(withIds(rows()).map(x=>x.id===id?{...x,...rest}:x)),options)
 },
 rename(id,code,options){
  const list=withIds(rows()),subject=list.find(x=>x.id===id),to=String(code).trim()
  const problem=!subject?'Subject not found':codeProblem(to,list,id)
  if(problem)return{ok:false,problem}
  // Records that hold the new code already belong to a subject that was removed, or to none. They stay as they are.
  const from=subject.code,taken=studyKeys.some(k=>k!==SUBJECTS&&(localStorage.getItem(k)||'').toLowerCase().includes(to.toLowerCase()))
  return S.undo.run(from+' is now '+to,()=>{
   const touched=S.quietly(()=>{
    write(SUBJECTS,list.map(x=>x.id===id?{...x,code:to,aliases:[...new Set([...(x.aliases||[]),from])]}:x))
    return rewrite(from,to,id,id)
   })
   S.refresh([SUBJECTS,...touched])
   // Records made since the rename go back to the old code with the rest.
  },{...options,also:()=>{if(subjects.byCode(from)?.id===id&&!subjects.byCode(to))S.refresh(S.quietly(()=>taken?recode(to,from,id):rewrite(to,from,id,id)),'undo')}})
 },
 archive:(id,on=true)=>S.undo.run((subjects.get(id)?.code||'Subject')+(on?' archived':' restored'),()=>{
  commitSubjects(withIds(rows()).map(x=>x.id===id?{...x,archived:on}:x))
  S.refresh([SUBJECTS])
 }),
 move(fromId,toId){
  const from=subjects.get(fromId),to=subjects.get(toId)
  if(!from||!to||from===to||from.reserved)return{ok:false}
  return S.undo.run(from.code+' merged into '+to.code,()=>{
   const touched=S.quietly(()=>{
    write(SUBJECTS,withIds(rows()).filter(x=>x.id!==fromId).map(x=>x.id===toId?{...x,aliases:[...new Set([...(x.aliases||[]),from.code])]}:x))
    return rewrite(from.code,to.code,fromId,toId)
   })
   S.refresh([SUBJECTS,...touched])
  })
 },
 remove:id=>S.undo.run((subjects.get(id)?.code||'Subject')+' removed. Its records were kept.',()=>{
  commitSubjects(withIds(rows()).filter(x=>x.id!==id))
  S.refresh([SUBJECTS])
 }),
 replaceAll:draft=>S.undo.run('Subjects saved',()=>{
  const old=withIds(rows()),used=new Set(),renames=[]
  const next=draft.filter(r=>String(r.code).trim()).map(r=>{
   const code=String(r.code).trim(),was=old.find(x=>r.id?x.id===r.id:norm(x.code)===norm(code))
   const weeklyHours=Math.max(0,+r.weeklyHours||0)
   if(!was||used.has(was.id))return{code,weeklyHours}
   used.add(was.id)
   if(was.code===code)return{...was,weeklyHours}
   renames.push([was.code,code,was.id])
   return{...was,code,weeklyHours,aliases:[...new Set([...(was.aliases||[]),was.code])]}
  })
  const touched=S.quietly(()=>{
   write(SUBJECTS,withIds([...next,...old.filter(x=>x.archived&&!used.has(x.id))]))
   // Two steps, so subjects that swap names stay separate.
   return[...renames.map(([a,,id])=>rewrite(a,'\u0001'+id,id,id)),...renames.map(([,b,id])=>rewrite('\u0001'+id,b,id,id))].flat()
  })
  S.refresh([SUBJECTS,...new Set(touched)])
 }),
 reorder:ids=>S.undo.run('Subject order changed',()=>{
  const list=withIds(rows())
  commitSubjects([...ids.map(id=>list.find(x=>x.id===id)).filter(Boolean),...list.filter(x=>!ids.includes(x.id))])
 }),
 // Everything that follows a subject, for the rename, merge and remove dialogs. `clashes` names what a merge would double.
 impact(id,intoId){
  const x=subjects.get(id),into=intoId&&subjects.get(intoId);if(!x)return{parts:[],clashes:[]}
  const n=subjects.usage(id),mine=r=>r?.subjectId===id||r?.subject===x.code,count=(label,many,k)=>k?[{label:k===1?label:many,count:k}]:[]
  const live=read('study_live_session_v1',null),named=(list,code)=>list.filter(r=>norm(lead(r.name))===norm(code))
  const parts=[...count('task','tasks',n.tasks),...count('exam','exams',n.exams),...count('deadline','deadlines',read('studypro_v7_deadlines',[]).filter(mine).length),...count('card','cards',n.cards),
   ...count('note','notes',n.notes),...count('session','sessions',n.sessions),...count('schedule block','schedule blocks',n.blocks),...count('attendance course','attendance courses',n.attendance),...count('marks course','marks courses',n.marks),
   ...count('template task','template tasks',read('customTemplates_v1',[]).flatMap(t=>t.tasks||[]).filter(mine).length),...count('running session','running sessions',live?.segments?.some(s=>s.subjectId===id)?1:0)]
  const clashes=[]
  if(into){
   for(const t of read('marksState_v1',{}).semesters||[]){const a=named(t.subjects||[],x.code),b=named(t.subjects||[],into.code);if(a.length&&b.length)clashes.push(t.name+' in Marks would hold two '+into.code+' courses, and both count towards the TGPA')}
   const list=(read('attendanceState_v1',{}).subjects||[]).filter(c=>!c.archived)
   if(named(list,x.code).length&&named(list,into.code).length)clashes.push('Attendance would hold two '+into.code+' courses')
   if(n.cards&&Object.keys(read('studypro_v7_srs',{})[into.code]||{}).length)clashes.push('Both decks join into one '+into.code+' deck')
  }
  return{parts,clashes}
 },
 usage(id){
  const x=subjects.get(id);if(!x)return{}
  const mine=r=>r.subjectId===id||r.subject===x.code
  const named=r=>r.subjectId===id||norm(lead(r.name))===norm(x.code)
  return{
   tasks:read('todosState_v4',{}).todos?.filter(mine).length||0,
   exams:read('exams_v1',[]).filter(mine).length,
   cards:Object.keys(read('studypro_v7_srs',{})[x.code]||{}).length,
   notes:read('quickNotes_v1',[]).filter(mine).length,
   sessions:S.sessions.list({subject:x.code}).length,
   attendance:(read('attendanceState_v1',{}).subjects||[]).filter(named).length,
   marks:(read('marksState_v1',{}).semesters||[]).flatMap(s=>s.subjects||[]).filter(named).length,
   blocks:[...Object.values(read('scheduleState_v4',{}).slotsByDay||{}).flat(),...Object.values(read('study_schedule_dates_v1',{}).days||{}).flatMap(d=>d.blocks||[])].filter(b=>b&&(b.subjectId===id||!b.subjectId&&swapActivity(b,v=>v===x.code?'\u0001':v)!==b)).length
  }
 }
}
window.subjectColorFor=code=>subjects.color(code)

// ---------- Session ledger ----------

const LEDGER='study_sessions_v1',META='study_ledger_meta_v1'
const DAY=864e5
const endOf=s=>s.start+s.durationSec*1000
const dayOf=s=>localDate(new Date(endOf(s)))
const stamp=ms=>{const d=new Date(ms);return localDate(d)+'T'+d.toTimeString().slice(0,8)}
const timeOf=v=>typeof v==='number'?v:new Date(v).getTime()
const parseDay=key=>{const[y,m,d]=key.split('-').map(Number);return new Date(y,m-1,d)}
S.weekStartDay=()=>({sunday:0,saturday:6}[settings.weekStart]??1)
S.week=(date=new Date())=>{
 const start=new Date(date);start.setHours(0,0,0,0)
 start.setDate(start.getDate()-(start.getDay()-S.weekStartDay()+7)%7)
 const end=new Date(start);end.setDate(end.getDate()+7)
 return{from:localDate(start),to:localDate(new Date(end.getTime()-DAY/2)),start,end}
}
S.parseDay=parseDay
const allRows=()=>read(LEDGER,[])

// Screens ask for sessions many times. The parsed rows stay until the stored text changes, and callers get copies.
let ledgerText=null,ledgerRows=[]
const heldRows=()=>{const raw=localStorage.getItem(LEDGER);if(raw!==ledgerText){ledgerRows=parse(raw,[]);ledgerText=raw}return ledgerRows}
const copyRow=s=>{const c={...s};for(const k in c)if(c[k]&&typeof c[k]==='object')c[k]=structuredClone(c[k]);return c}

// The older stores are views of the ledger. Hub apps and charts still read them.
function project(old,now){
 const today=localDate(),week=S.week()
 // A page left open past midnight still holds the counts of the day before.
 if(todayStats.date!==new Date().toDateString())todayStats={studied:0,tasksDone:0,date:new Date().toDateString()}
 const inWeek=s=>{const d=dayOf(s);return d>=week.from&&d<=week.to}
 for(const[s,sign]of[[old,-1],[now,1]]){
  if(!s||s.removed)continue
  const day=dayOf(s),bucket=allocation[s.subject]||allocation.Other
  if(inWeek(s))bucket.studied=Math.max(0,bucket.studied+sign*s.durationSec)
  if(day===today)todayStats.studied=Math.max(0,todayStats.studied+sign*s.durationSec)
  const entry=dailyHistory.find(d=>d.date===day)
  if(entry)entry.hours=Math.max(0,entry.hours+sign*s.durationSec/3600)
  else if(sign>0)dailyHistory.push({date:day,hours:s.durationSec/3600})
 }
 dailyHistory.sort((a,b)=>a.date<b.date?-1:1)
 const mark=s=>s.subject+'|'+stamp(endOf(s))+'|'+s.durationSec
 if(old){
  const gone=mark(old),i=currentWeekSessions.findIndex(s=>(s.sid?s.sid===old.id:s.subject+'|'+s.timestamp+'|'+s.duration===gone))
  if(i>=0)currentWeekSessions.splice(i,1)
 }
 if(now&&!now.removed&&inWeek(now))currentWeekSessions.push({subject:now.subject,duration:now.durationSec,timestamp:stamp(endOf(now)),sid:now.id})
 if(window.v7){
  v7.history=v7.history.filter(h=>!old||(h.sid?h.sid!==old.id:!(h.subject===old.subject&&Math.abs(timeOf(h.ts)-endOf(old))<2000)))
  if(now&&!now.removed)v7.history.push(v7Row(now))
  v7.history.sort((a,b)=>timeOf(a.ts)-timeOf(b.ts))
 }
}
const v7Row=s=>{const d=new Date(endOf(s));return{subject:s.subject,durationSec:s.durationSec,ts:endOf(s),dayOfWeek:d.getDay(),hourOfDay:d.getHours(),completed:true,sid:s.id}}
function saveViews(){
 updateStreak()
 saveAnalyticsState()
 saveTodosState()
 window.v7Persist?.()
 for(const fn of ['renderSessionLog','updateCharts','updateTopStats','updateDailyGoalProgress','renderAllocation','v8RenderProgress'])try{window[fn]?.()}catch{}
}
const sessionWhen=s=>S.ui.date(localDate(new Date(s.start)))+', '+new Date(s.start).toTimeString().slice(0,5)
const sessions=S.sessions={
 add(fields){
  const stored=fields.id&&allRows().find(s=>s.id===fields.id)
  if(stored)return stored
  const durationSec=Math.round(+fields.durationSec)
  if(!(durationSec>0))return null
  // Time logged across midnight becomes one row per day, in one session.
  if((fields.source||'log')==='log'&&!fields.id&&fields.start!=null&&durationSec<=86400){
   const cut=new Date(fields.start);cut.setHours(24,0,0,0)
   const first=Math.round((cut.getTime()-fields.start)/1000)
   if(first>1&&first<durationSec){
    const groupId=fields.groupId||uid('sg-')
    sessions.add({...fields,groupId,start:Math.round(fields.start),durationSec:first-1})
    return sessions.add({...fields,groupId,start:cut.getTime(),durationSec:durationSec-first+1})
   }
  }
  const found=subjects.resolve(fields.subjectId?subjects.get(fields.subjectId)?.code:fields.subject||'Other')
  const known=['exact','alias'].includes(found.match)?found.subject:null
  const row={id:fields.id||uid('ss-'),subjectId:known?.id||OTHER.id,subject:known?.code||'Other',start:Math.round(fields.start??Date.now()-durationSec*1000),
   durationSec,source:fields.source||'log',createdAt:Date.now()}
  if(!known)row.subjectText=fields.subject
  for(const k of ['taskId','examId','topicId','blockId','groupId','segments','fromPlan','markers','rating','note','distractions','plannedSec'])if(fields[k]!=null&&fields[k]!=='')row[k]=fields[k]
  write(LEDGER,[...allRows(),row])
  track(LEDGER,row.id)
  project(null,row)
  saveViews()
  return row
 },
 // The first values stay in corrections[]. Totals use the current ones.
 correct(id,fields,options){
  const row=allRows().find(s=>s.id===id)
  if(!row)return{ok:false}
  const next={...row},was={}
  if(fields.subjectId||fields.subject){
   const x=fields.subjectId?subjects.get(fields.subjectId):subjects.byCode(fields.subject)
   if(x){next.subject=x.code;next.subjectId=x.id;delete next.subjectText}
  }
  for(const k of ['start','durationSec','taskId','examId','topicId','blockId','distractions'])if(fields[k]!==undefined)next[k]=fields[k]
  for(const k of ['subject','start','durationSec','taskId','examId','topicId','blockId','distractions'])if(!same(next[k],row[k]))was[k]=row[k]??null
  for(const k of ['rating','note'])if(fields[k]!==undefined)next[k]=fields[k]
  if(!(next.durationSec>0)||endOf(next)>Date.now()+60000)return{ok:false,problem:'A session has to end before now'}
  if(Object.keys(was).length)next.corrections=[...(row.corrections||[]),{at:Date.now(),was}]
  const name=sessions.name(next),cut=new Date(next.start);cut.setHours(24,0,0,0)
  const first=Math.round((cut.getTime()-next.start)/1000)
  /** @type {any} */
  let rest=null
  // A new time across midnight is split there, as a new entry is.
  if((was.start!==undefined||was.durationSec!==undefined)&&first>1&&first<next.durationSec&&next.durationSec<=86400){
   next.groupId??=uid('sg-')
   const{segments,markers,distractions,corrections,rating,note,...own}=next
   rest={...own,id:uid('ss-'),start:cut.getTime(),durationSec:next.durationSec-first+1,createdAt:Date.now()}
   next.durationSec=first-1
  }
  return S.undo.run('Session corrected to '+name,()=>{
   lower(()=>{
    write(LEDGER,[...allRows().map(s=>s.id===id?next:s),...rest?[rest]:[]])
    project(row,next)
    if(rest){track(LEDGER,rest.id);project(null,rest)}
   })
   saveViews()
  },options)
 },
 remove(id){
  const row=allRows().find(s=>s.id===id)
  if(!row)return{ok:false,undo:()=>false}
  return S.undo.run(sessions.name(row)+' removed from your totals',()=>{
   lower(()=>{
    write(LEDGER,allRows().map(s=>s.id===id?{...s,removed:Date.now()}:s))
    project(row,null)
   })
   saveViews()
  })
 },
 // A removed row keeps its values, so it can come back at any time.
 restore(id){
  const row=allRows().find(s=>s.id===id&&s.removed)
  if(!row)return{ok:false,undo:()=>false}
  return S.undo.run(sessions.name(row)+' counts again',()=>{
   const{removed,...back}=row
   write(LEDGER,allRows().map(s=>s.id===id?back:s))
   project(null,back)
   saveViews()
  })
 },
 name:row=>S.ui.hours(row.durationSec)+' of '+(row.subject||'Other')+', '+sessionWhen(row),
 // One session is one run from start to finish. A change of subject adds a row and keeps the group.
 /** @param {StudySessionFilter} [filter] @returns {any[]} */
 runs(filter){
  const groups=new Map()
  for(const s of sessions.list(filter)){const key=s.groupId||s.id;groups.set(key,[...(groups.get(key)||[]),s])}
  return[...groups].map(([id,list])=>({id,rows:list,start:Math.min(...list.map(s=>s.start)),end:Math.max(...list.map(endOf)),durationSec:list.reduce((n,s)=>n+s.durationSec,0),subjects:[...new Set(list.map(s=>s.subject))]}))
 },
 /** @param {StudySessionFilter} [filter] */
 count:filter=>new Set(sessions.list(filter).map(s=>s.groupId||s.id)).size,
 get:id=>allRows().find(s=>s.id===id)||null,
 /** @param {StudySessionFilter} [filter] */
 list({from,to,subject,subjectId,taskId,examId,source,removed=false}={}){
  const first=from?parseDay(from).getTime():0,last=to?parseDay(to):null
  if(last)last.setDate(last.getDate()+1)
  return heldRows().filter(s=>(removed||!s.removed)&&(!subject||s.subject===subject)&&(!subjectId||s.subjectId===subjectId)&&
   (taskId==null||s.taskId===taskId)&&(!examId||s.examId===examId)&&(!source||s.source===source)&&
   (!from||!(endOf(s)<first))&&(!last||endOf(s)<last.getTime())).sort((a,b)=>endOf(b)-endOf(a)).map(copyRow)
 },
 /** @param {StudySessionFilter} [filter] */
 totals({by='subject',...filter}={}){
  const out={}
  for(const s of sessions.list(filter)){
   const key=by==='day'?dayOf(s):by==='hour'?new Date(s.start).getHours():by==='all'?'all':s[by]
   out[key]=(out[key]||0)+s.durationSec
  }
  return out
 },
 total:filter=>sessions.totals({...filter,by:'all'}).all||0,
 day:dayOf,
 end:endOf
}
window.commitStats=(subject,durationSeconds,fields)=>sessions.add({subject,durationSec:durationSeconds,...fields})

function backfill(){
 const found=[]
 const add=(subject,end,sec,extra)=>{
  if(!(sec>0)||!Number.isFinite(end))return
  const twin=found.find(s=>s.subject===subject&&Math.abs(endOf(s)-end)<5000&&Math.abs(s.durationSec-sec)<=2)
  if(twin){for(const[k,v]of Object.entries(extra||{}))twin[k]??=v;return}
  found.push({id:'bf-'+hash(subject+'|'+Math.round(end/1000)+'|'+Math.round(sec)),subject,subjectId:subjects.byCode(subject)?.id||OTHER.id,
   start:Math.round(end-sec*1000),durationSec:Math.round(sec),source:'backfill',createdAt:Date.now(),...extra})
 }
 const analytics=read('analyticsState_v4',{}),timers=read('timerHistory_v1',[]),v7rows=read('studypro_v7_session_history',[])
 const taskId=name=>(read('todosState_v4',{}).todos||[]).find(t=>t.task===name)?.id
 for(const s of analytics.currentWeekSessions||[])if(s?.timestamp)add(s.subject||'Other',timeOf(s.timestamp),+s.duration)
 for(const s of timers)if(s?.timestamp)add(s.subject||'Other',timeOf(s.timestamp),+s.duration,{taskText:s.task,...(taskId(s.task)!=null&&{taskId:taskId(s.task)})})
 for(const h of v7rows){
  if(!h?.ts)continue
  const end=timeOf(h.ts),subject=h.subject||'Other'
  let sec=+h.durationSec
  // An older import stored seconds multiplied by 60 on rows with text timestamps.
  if(typeof h.ts==='string'){
   const known=found.find(s=>s.subject===subject&&Math.abs(endOf(s)-end)<5000)
   if(known)continue
   if(sec%60===0)sec/=60
  }
  add(subject,end,sec)
 }
 const existing=allRows(),ids=new Set(existing.map(s=>s.id))
 const isNew=s=>!ids.has(s.id)&&!existing.some(e=>e.subject===s.subject&&Math.abs(endOf(e)-endOf(s))<5000)
 return[...existing,...found.filter(isNew)].sort((a,b)=>a.start-b.start)
}

// A new week starts from the ledger, so nothing has to be reset by hand.
function rollWeek(){
 // The totals live in memory, so they have to be loaded first.
 if(!loadedTodos||!loadedAnalytics)return
 const meta=read(META,{}),week=S.week().from
 if(meta.week===week)return
 if(meta.week){
  const totals=sessions.totals({from:week})
  for(const code of Object.keys(allocation))allocation[code].studied=totals[code]||0
  currentWeekSessions=currentWeekSessions.filter(s=>String(s.timestamp).slice(0,10)>=week)
  saveAnalyticsState();saveTodosState()
 }
 write(META,{...meta,week})
}

// ---------- Links ----------

const LINKS='study_links_v1'
const nameOf=e=>{const def=S.records?.[e?.kind],x=def&&S.record(e.kind,e.id);return x?String(def.title(x)):''}
const linkName=l=>{const a=nameOf(l?.from),b=nameOf(l?.to);return a&&b?a+' unlinked from '+b:a||b?(a||b)+' unlinked':'Unlinked'}
const links=S.links={
 all:()=>read(LINKS,[]),
 add(type,from,to,options){
  const old=links.all().find(l=>!l.off&&l.type===type&&same(l.from,from)&&same(l.to,to))
  if(old)return{ok:true,link:old}
  const link={id:uid('ln-'),type,from,to,createdAt:Date.now()}
  track(LINKS,link.id)
  return{...S.undo.run('Linked',()=>write(LINKS,[...links.all(),link]),options),link}
 },
 remove:(id,options)=>S.undo.run(linkName(links.all().find(l=>l.id===id))+'. Both records were kept.',()=>write(LINKS,links.all().filter(l=>l.id!==id)),options),
 for(kind,id,type){
  const hit=e=>e.kind===kind&&String(e.id)===String(id)
  return links.all().filter(l=>!l.off&&(!type||l.type===type)&&(hit(l.from)||hit(l.to))).map(l=>({...l,other:hit(l.from)?l.to:l.from}))
 },
 // Without a date the suggestion stays hidden for good.
 /** @param {string} key @param {{until?: string}} [options] */
 dismiss(key,{until}={}){
  const row={id:uid('ln-'),type:'dismissed',off:true,key,createdAt:Date.now(),...(until&&{until})}
  track(LINKS,row.id)
  write(LINKS,[...links.all().filter(l=>!(l.off&&(l.key===key||l.until&&l.until<localDate()))),row])
 },
 restore:key=>write(LINKS,links.all().filter(l=>!(l.off&&l.key===key))),
 dismissed:key=>links.all().some(l=>l.off&&l.key===key&&(!l.until||l.until>=localDate()))
}

// ---------- Streak ----------

// A day counts when it reaches its goal, or the minimum minutes when that setting is on.
// A weekday listed as rest, or with a goal of 0, asks for no study.
S.isRest=weekday=>(settings.restDays||[]).map(Number).includes(weekday)||settings.dailyGoalByDay?.[weekday]!=null&&+settings.dailyGoalByDay[weekday]===0
// A rest day neither adds to a streak nor ends it.
const streakNeed=d=>S.isRest(d.getDay())?0:+settings.streakMinMinutes?+settings.streakMinMinutes/60:getTodayGoal(undefined,d.getDay())
// The older history also holds imported days, so each day takes the larger of the two records.
const dayHours=()=>{
 const hours=new Map(dailyHistory.map(d=>[d.date,+d.hours||0]))
 for(const[d,sec]of Object.entries(sessions.totals({by:'day'})))hours.set(d,Math.max(hours.get(d)||0,sec/3600))
 return hours
}
// The longest run of days in the stored records.
const bestRun=()=>{
 const hours=dayHours(),first=[...hours.keys()].reduce((a,d)=>d<a?d:a,localDate()),day=S.parseDay(first)
 let best=0,run=0
 for(day.setHours(12);localDate(day)<=localDate();day.setDate(day.getDate()+1)){
  const need=streakNeed(day)
  if(!(need>0))continue
  run=(hours.get(localDate(day))||0)>=need-1e-6?run+1:0
  best=Math.max(best,run)
 }
 return best
}
// Taking time away also takes back a longest streak that only this time explained.
function lower(change){
 const was=bestRun()
 change()
 if(studyStreak.longest&&studyStreak.longest<=was)studyStreak.longest=bestRun()
}
S.streak=()=>{
 const min=+settings.streakMinMinutes||0,need=streakNeed,hours=dayHours()
 const first=[...hours.keys()].reduce((a,d)=>d<a?d:a,localDate())
 const met=d=>need(d)>0&&(hours.get(localDate(d))||0)>=need(d)-1e-6
 const day=new Date();day.setHours(12,0,0,0)
 const todayMet=met(day)
 // Older versions kept only 14 days, so days before the stored history are remembered as a number.
 const before=studyStreak.before
 let current=0,there=null
 for(let i=0;localDate(day)>=first;i++,day.setDate(day.getDate()-1)){
  if(met(day))current++
  else if(i&&need(day)>0)break
  if(localDate(day)===before?.first)there=current
 }
 if(there)current=Math.max(current,there+(+before.days||0))
 return{current,longest:Math.max(current,studyStreak.longest||0),todayMet,rule:min?min+' min a day':'Daily goal met'}
}
window.updateStreak=()=>{
 // Tasks load before the daily history, and a streak needs both.
 if(!loadedAnalytics)return
 keepOlderDays()
 const{current,longest,todayMet}=S.streak()
 Object.assign(studyStreak,{current,longest},todayMet&&{lastStudyDate:new Date().toDateString()})
 updateTopStats()
}
window.calculateStreakOnLoad=window.updateStreak
// Runs once, for a history that an older version had cut.
function keepOlderDays(){
 if(studyStreak.before||!loadedAnalytics)return
 const dates=[...dayHours().keys()].sort(),last=studyStreak.lastStudyDate&&new Date(studyStreak.lastStudyDate),fresh=last&&Date.now()-last.getTime()<2*DAY
 const days=dailyHistory.length>=14&&fresh?Math.max(0,(+studyStreak.current||0)-S.streak().current):0
 studyStreak.before={first:dates[0]||localDate(),days}
}

// ---------- Row ids ----------

// Undo reverses single rows, so each stored row needs an id. The first id comes from the row's content.
function giveIds(){
 const changed=[]
 const tag=(list,prefix,seed)=>{
  if(!Array.isArray(list))return list
  const used=new Set(list.map(x=>x?.id).filter(v=>v!=null))
  return list.map((x,i)=>{
   if(!isObject(x)||x.id!=null)return x
   let id=prefix+hash(seed+'|'+JSON.stringify(x));if(used.has(id))id+='-'+i
   used.add(id)
   return{...x,id}
  })
 }
 const each=(key,fn)=>{
  const raw=localStorage.getItem(key);if(raw===null)return
  const next=JSON.stringify(fn(JSON.parse(raw)))
  if(next!==JSON.stringify(JSON.parse(raw))){localStorage.setItem(key,next);changed.push(key)}
 }
 const map=(obj,fn)=>Object.fromEntries(Object.entries(obj||{}).map(([k,v])=>[k,fn(v,k)]))
 each('todosState_v4',v=>v.todos?{...v,todos:v.todos.map(t=>t.subtasks?{...t,subtasks:tag(t.subtasks,'st-',t.id)}:t)}:v)
 each('exams_v1',v=>v.map(x=>x.topics?{...x,topics:tag(x.topics.map(t=>typeof t==='string'?{name:t,done:false}:t),'tp-',x.id)}:x))
 each('scheduleState_v4',v=>v.slotsByDay?{...v,slotsByDay:map(v.slotsByDay,(slots,day)=>tag(slots,'bk-',day))}:v)
 each('attendanceState_v1',v=>({...v,subjects:(v.subjects||[]).map(x=>x.history?{...x,history:tag(x.history,'ah-',x.id)}:x),
  ...(v.dayLog&&{dayLog:map(v.dayLog,(day,key)=>day?.classes?{...day,classes:tag(day.classes,'dc-',key)}:day)})}))
 each('distractions_v1',v=>v.log?{...v,log:tag(v.log,'ds-','')}:v)
 each('dailyReviews_v1',v=>tag(v,'dr-',''))
 return changed
}
S.giveIds=giveIds

// ---------- Startup ----------

function migrate(){
 const list=rows(),next=withIds(list)
 if(!same(list,next))write(SUBJECTS,next)
 const meta=read(META,{})
 if(!meta.v){
  const merged=backfill()
  if(merged.length)write(LEDGER,merged)
  write(META,{...meta,v:1,week:S.week().from})
 }
}
S.start=()=>{
 try{
  S.quietly(migrate)
  const tagged=S.quietly(giveIds)
  if(tagged.length)S.quietly(()=>legacyRefresh(tagged))
  document.addEventListener('DOMContentLoaded',()=>S.quietly(()=>{updateStreak();rollWeek()}))
 }catch(error){console.warn('[Study] migration stopped. Saved records are unchanged.',error)}
 S.quietly(syncSubjects)
 S.on(SUBJECTS,()=>{if(!same(rows(),withIds(rows())))commitSubjects(withIds(rows()))})
 S.tick(rollWeek)
}
S.start()
return S
})()
