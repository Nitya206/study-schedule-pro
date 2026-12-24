// Flashcards: card timing, exam fit, the composer, decks and review runs.
;(()=>{
const S=Study,ui=S.ui,K=S.kit,P=S.planner,esc=ui.esc,plural=ui.plural
const SRS='studypro_v7_srs',LOG='study_reviews_v1'
const DAY=864e5,HELD=Date.UTC(2100,0,1),HARD_LAPSES=6,AGAIN_WAIT=6e5
const DEFAULTS={timing:null,offered:false,target:.9,newPerDay:15,dailyMin:30,examFit:true,order:'exam',addTime:true}
const RATINGS=['Again','Hard','Good','Easy']

// ---------- Store ----------

// Cards carry fields beyond the shared StudyCard type.
/** @returns {any} */
const srs=()=>window.v7.srs
const entries=(store=srs())=>Object.entries(store).flatMap(([code,deck])=>Object.entries(deck).map(([id,card])=>({code,id,card})))
const find=(id,code)=>{
 const where=code&&srs()[code]?.[id]?code:Object.keys(srs()).find(c=>Object.hasOwn(srs()[c],id))
 return where?{code:where,id:String(id),card:srs()[where][id]}:null
}
const log=()=>{const v=S.read(LOG,null);return{v:1,...v,rows:v?.rows||[],runs:v?.runs||[]}}
const opt=name=>S.settings.get('cards.'+name)??DEFAULTS[name]
const timing=()=>opt('timing')||(entries().length?'classic':'memory')
// The mode is stored before the first change to cards, so it never flips when decks empty or fill.
function keepTiming(){
 if(S.settings.get('cards.timing'))return
 settings.cards={...settings.cards,timing:timing()}
 S.write('settings_v4',settings)
}
// Runs inside an undo step. A refused write leaves here as an error, and the step takes everything back and says so.
const saveCards=()=>S.write(SRS,srs())
// Every change to cards runs through here, so it saves once and can be undone. ok is false when nothing was stored.
function change(label,fn,options){
 let result
 const u=S.undo.run(label,()=>{keepTiming();result=fn();if(result!==false)saveCards()},options)
 // The cards in memory follow the stored ones again.
 if(u.problem)window.v7Reload()
 queueDraw()
 return{...u,ok:!u.problem&&result!==false,result}
}

// How a notice names cards: the question of one card, or the count and its deck.
const nameOf=card=>{const t=String(card.front||'Card').replace(/\s+/g,' ').trim();return'"'+(t.length>60?t.slice(0,57).trimEnd()+'…':t)+'"'}
const naming=hits=>hits.length===1?nameOf(hits[0].card):plural(hits.length,'card')+(hits.every(e=>e.code===hits[0].code)?' in '+hits[0].code:'')

// ---------- Days ----------

const today=()=>localDate()
const dayKey=ms=>localDate(new Date(ms))
const dayStart=key=>S.parseDay(key).getTime()
const between=(a,b)=>Math.round((dayStart(b)-dayStart(a))/DAY)
const cap=text=>text.charAt(0).toUpperCase()+text.slice(1)
const dayLabel=ms=>{const key=dayKey(ms),n=ui.daysTo(key);return cap(n<0?ui.date(key,{day:'numeric',month:'short'}):ui.due(key))}
// The one rule for due cards. A card without a date is new, so it is due.
const isDue=(card,now=Date.now())=>!card.suspended&&!(card.due>now)
const isNew=card=>!(card.reps>0)&&!(card.lapses>0)&&!card.lastAt&&!card.s

// ---------- Timing ----------

// FSRS-4.5 and its default weights, as published by open-spaced-repetition (py-fsrs 2.5.0).
const W=[.4872,1.4003,3.7145,13.8206,5.1618,1.2298,.8975,.031,1.6474,.1367,1.0461,2.1072,.0793,.3246,1.587,.2272,2.8755]
const FACTOR=19/81,clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const model={
 W,
 recall:(t,s)=>(1+FACTOR*Math.max(0,t)/s)**-.5,
 interval:(s,target=.9)=>clamp(Math.round(s/FACTOR*(target**-2-1)),1,36500),
 firstS:(g,w=W)=>Math.max(.1,w[g-1]),
 firstD:(g,w=W)=>clamp(w[4]-w[5]*(g-3),1,10),
 nextD:(d,g,w=W)=>clamp(w[7]*w[4]+(1-w[7])*(d-w[6]*(g-3)),1,10),
 recalled:(d,s,r,g,w=W)=>s*(1+Math.exp(w[8])*(11-d)*s**-w[9]*(Math.exp((1-r)*w[10])-1)*(g===2?w[15]:1)*(g===4?w[16]:1)),
 lapsed:(d,s,r,w=W)=>Math.min(s,w[11]*d**-w[12]*((s+1)**w[13]-1)*Math.exp((1-r)*w[14])),
 // A card from Classic timing gets a stability and difficulty from its interval and ease.
 convert(card,w=W){
  if(card.s>0)return{s:card.s,d:card.d||model.firstD(3,w)}
  if(isNew(card))return null
  if(!(card.reps>0))return{s:w[0],d:model.firstD(1,w)}
  const s=Math.max(1,+card.interval||1),ef=card.ef||2.5
  return{s,d:clamp(11-(ef-1)/(Math.exp(w[8])*s**-w[9]*(Math.exp(.1*w[10])-1)),1,10)}
 }
}
const lastReview=card=>card.lastAt||(card.baseDue||card.due||Date.now())-(card.interval||0)*DAY
const sm2Ease=(ef,g)=>g===1?Math.max(1.3,ef-.2):Math.max(1.3,ef+(.1-(4-g)*(.08+(4-g)*.02)))

// Classic is the SM-2 the app has always used. g runs from 1 (Again) to 4 (Easy).
function classic(card,g,now){
 let{ef=2.5,interval=0,reps=0,lapses=0}=card
 if(g===1){reps=0;interval=1;lapses++}
 else{
  interval=reps===0?1:reps===1?(g===2?3:4):Math.max(1,Math.round(interval*ef*(g===2?.6:g===4?1.3:1)))
  reps++
 }
 Object.assign(card,{ef:sm2Ease(ef,g),interval,reps,lapses,due:now+interval*DAY})
 // A later switch back to Memory timing starts from this interval and ease.
 delete card.s;delete card.d
 card.lastAt=now
 return card
}
function memory(card,g,now,/** @type {any} */{w=W,target=opt('target')}={}){
 const state=model.convert(card,w),elapsed=state?Math.max(0,between(dayKey(lastReview(card)),dayKey(now))):0
 // A card between a lapse and its next pass keeps its stability.
 const relearning=state&&!(card.reps>0)
 const next=g=>{
  if(!state)return{s:model.firstS(g,w),d:model.firstD(g,w)}
  if(relearning)return state
  const r=model.recall(elapsed,state.s)
  return{s:g===1?model.lapsed(state.d,state.s,r,w):model.recalled(state.d,state.s,r,g,w),d:model.nextD(state.d,g,w)}
 }
 const days=[2,3,4].map(x=>model.interval(next(x).s,target))
 days[0]=Math.min(days[0],days[1])
 if(state&&!relearning)days[1]=Math.max(days[1],days[0]+1)
 days[2]=Math.max(days[2],days[1]+(state?1:0))
 const{s,d}=next(g),again=g===1,interval=again?1:days[g-2]
 Object.assign(card,{s,d,ef:sm2Ease(card.ef||2.5,g),interval,reps:again?0:(card.reps||0)+1,lapses:(card.lapses||0)+(again?1:0),due:now+(again?AGAIN_WAIT:interval*DAY),lastAt:now})
 return card
}
const schedule=(card,g,now=Date.now())=>(timing()==='memory'?memory:classic)(card,g,now)
const recallOn=(card,date)=>{const state=model.convert(card);return state?model.recall(between(dayKey(lastReview(card)),date),state.s):0}

// ---------- Exam fit ----------

const examName=x=>S.records.exam.title(x)
const comingUp=x=>x.date&&x.date>=today()&&!x.rating
const comingExams=()=>exams.filter(comingUp).sort((a,b)=>a.date<b.date?-1:1)
// Every card asks for its deck. The answers stay until the stored subjects change.
let deckText=null,deckKeys=new Map()
const deckKey=code=>{
 const raw=localStorage.getItem('study_subjects_v1');if(raw!==deckText){deckText=raw;deckKeys=new Map()}
 if(!deckKeys.has(code))deckKeys.set(code,S.subjects.byCode(code)?.id||code)
 return deckKeys.get(code)
}
const topicExam=id=>exams.find(x=>x.topics?.some(t=>String(t.id)===String(id)))
const topicName=id=>topicExam(id)?.topics.find(t=>String(t.id)===String(id))?.name
function linkIndex(extra=[]){
 const cards={},decks={},push=(map,key,v)=>{if(v)(map[key]??=[]).push(v)}
 for(const l of [...S.links.all(),...extra]){
  if(l.off)continue
  if(l.type==='card-topic')push(cards,l.from.id,{topic:l.to.id,exam:topicExam(l.to.id),link:l.id})
  if(l.type==='deck-exam')push(decks,l.from.subjectId||l.from.id,{exam:exams.find(x=>String(x.id)===String(l.to.id)),link:l.id})
 }
 return{cards,decks}
}
// The nearest coming exam linked to the card or to its deck.
const examFor=(e,idx=linkIndex())=>[...(idx.cards[e.id]||[]),...(idx.decks[deckKey(e.code)]||[])].map(x=>x.exam).filter(x=>x&&comingUp(x)).sort((a,b)=>a.date<b.date?-1:1)[0]||null

const fits=exam=>!(opt('skipExams')||[]).includes(String(exam.id))
const secPerCard=()=>{
 const ms=log().rows.slice(-200).filter(r=>!r.undoneAt&&r.ms>0).map(r=>r.ms).sort((a,b)=>a-b)
 return ms.length<5?15:clamp(Math.round(ms[ms.length>>1]/1000),5,60)
}
const dailyCap=()=>opt('dailyMin')>0?Math.max(1,Math.floor(opt('dailyMin')*60/secPerCard())):Infinity
function loads(store=srs(),skip){
 const out={},now=today()
 for(const{id,card}of entries(store)){
  if(card.suspended||id===skip)continue
  const due=dayKey(card.due||Date.now()),key=due<now?now:due
  out[key]=(out[key]||0)+1
 }
 return out
}
// Moves one review to the latest day before the exam that has room, or to the least loaded day.
function place(card,exam,load,from,limit){
 if(!card.due||dayKey(card.due)<exam.date)return null
 let best=null
 for(let day=P.addDays(exam.date,-1);day>=from;day=P.addDays(day,-1)){
  if((load[day]||0)<limit){best=day;break}
  if(best===null||(load[day]||0)<(load[best]||0))best=day
 }
 if(!best)return null
 const was=dayKey(card.due)
 load[was]=Math.max(0,(load[was]||0)-1)
 load[best]=(load[best]||0)+1
 Object.assign(card,{baseDue:card.due,due:best===today()?Date.now():dayStart(best),fitFor:exam.id+'|'+exam.date})
 return{day:best,over:Math.max(0,load[best]-limit)}
}
const unfit=card=>{if(card.baseDue)card.due=card.baseDue;delete card.baseDue;delete card.fitFor}
// Brings a store in line with the links and exam dates. Writes to the store only where something differs.
function fitAll(store,idx=linkIndex()){
 const wanted=[];let changed=0
 for(const e of entries(store)){
  const{card}=e
  const nearest=opt('examFit')&&!card.suspended&&!card.noFit?examFor(e,idx):null
  const exam=nearest&&fits(nearest)?nearest:null
  if(card.fitFor&&card.fitFor!==(exam?exam.id+'|'+exam.date:'')){unfit(card);changed++}
  if(exam&&!card.fitFor&&card.due&&dayKey(card.due)>=exam.date)wanted.push({...e,exam,recall:recallOn(card,exam.date)})
 }
 wanted.sort((a,b)=>a.exam.date.localeCompare(b.exam.date)||b.recall-a.recall||a.id.localeCompare(b.id))
 const load=loads(store),limit=dailyCap(),over={}
 let moved=0
 for(const x of wanted){
  const reviewed=x.card.lastAt&&dayKey(x.card.lastAt)===today()
  const hit=place(x.card,x.exam,load,reviewed?P.addDays(today(),1):today(),limit)
  if(!hit)continue
  moved++;changed++
  if(hit.over)over[hit.day]=hit.over
 }
 return{moved,changed,overMin:Math.ceil(Math.max(0,...Object.values(over))*secPerCard()/60)}
}
// It reads the stored cards, because a restore or a sync can change them before v7 reloads.
function syncFit(){
 const store=S.read(SRS,{})
 if(!entries(store).some(e=>e.card.fitFor)&&!S.links.all().some(l=>l.type==='card-topic'||l.type==='deck-exam'))return
 if(!fitAll(store).changed)return
 try{S.write(SRS,store);window.v7Reload()}
 catch{showToast('Cards could not be saved. Check available storage.','error')}
 queueDraw()
}
const fitText=r=>r.moved?plural(r.moved,'review')+' moved before the exam'+(r.overMin?'. Over your daily limit by '+r.overMin+' min':''):'No reviews had to move'

// The card as a rating would leave it, including the exam date cap.
function rated(e,g,now=Date.now()){
 const card=structuredClone(e.card),before=card.baseDue
 delete card.baseDue;delete card.fitFor
 schedule(card,g,now)
 if(!before&&e.card.baseDue)card.baseDue=e.card.baseDue
 const exam=opt('examFit')&&!card.noFit&&g>1?examFor(e):null
 if(exam&&fits(exam))place(card,exam,loads(srs(),e.id),P.addDays(today(),1),dailyCap())
 return card
}

// ---------- Cards ----------

// New cards start on the first day with room under the daily limit.
function startDay(){
 const limit=+opt('newPerDay')
 if(!(limit>0))return Date.now()
 const count={}
 for(const{card}of entries())if(card.startDue){const k=dayKey(card.startDue);count[k]=(count[k]||0)+1}
 let day=today()
 while((count[day]||0)>=limit)day=P.addDays(day,1)
 return day===today()?Date.now():dayStart(day)
}
function insert(code,front,back,topic){
 if(!Object.hasOwn(srs(),code))Object.defineProperty(srs(),code,{value:{},enumerable:true,writable:true,configurable:true})
 const id=S.uid('c'),start=startDay()
 srs()[code][id]={id,front,back,ef:2.5,interval:0,reps:0,lapses:0,due:start,createdAt:Date.now(),startDue:start}
 if(topic)S.links.add('card-topic',{kind:'card',id},{kind:'topic',id:topic},{toast:false})
 return id
}
function addCard(code,front,back,topic){
 front=String(front||'').trim();back=String(back||'').trim()
 if(!front||!back){showToast('Enter both sides of the card','warning');return null}
 let id
 const r=change(nameOf({front})+' added to '+code,()=>{id=insert(code,front,back,topic);if(topic)fitAll(srs())})
 return r.ok?id:null
}
function addCards(code,rows,topic){
 return change(plural(rows.length,'card')+' added to '+code,()=>{
  for(const[front,back]of rows)insert(code,front,back,topic)
  if(topic)fitAll(srs())
 },{message:plural(rows.length,'card')+' added to '+code})
}
function removeCards(ids){
 const hits=ids.map(id=>find(id)).filter(Boolean)
 if(!hits.length)return
 return change(naming(hits)+' deleted',()=>{for(const e of hits)delete srs()[e.code][e.id]}).ok
}
function moveCards(ids,to){
 const hits=ids.map(id=>find(id)).filter(e=>e&&e.code!==to)
 if(!hits.length)return true
 const clash=hits.find(e=>Object.hasOwn(srs()[to]||{},e.id))
 if(clash){showToast('Not moved. '+to+' already has a card with the same id: '+clash.card.front.slice(0,60),'error');return false}
 return change(naming(hits)+' moved to '+to,()=>{
  for(const e of hits){(srs()[to]??={})[e.id]=e.card;delete srs()[e.code][e.id]}
  fitAll(srs())
 }).ok
}
// A suspended card gets a far date, so sibling apps never count it as due.
function suspend(card,on){
 if(on&&!card.suspended){unfit(card);if(card.due!=null)card.heldDue=card.due;card.suspended=true;card.due=HELD}
 else if(!on&&card.suspended){card.due=card.heldDue??Date.now();delete card.heldDue;delete card.suspended}
}
function reset(card){
 unfit(card)
 for(const k of ['s','d','lastAt','startDue'])delete card[k]
 Object.assign(card,{ef:2.5,interval:0,reps:0,lapses:0})
 if(card.suspended)card.heldDue=Date.now()
 else card.due=Date.now()
}
// label gets the name of the cards and returns the notice. Returns false when nothing was stored.
const each=(ids,label,fn)=>{
 const hits=ids.map(id=>find(id)).filter(Boolean)
 return!hits.length||change(label(naming(hits)),()=>{for(const e of hits)fn(e.card,e);fitAll(srs())}).ok
}
const setDue=(card,due)=>{suspend(card,false);unfit(card);card.due=due;if(card.startDue>due)card.startDue=due}
function setTopic(ids,topic){
 const hits=ids.map(id=>find(id)).filter(Boolean),idx=linkIndex()
 if(!hits.length)return
 const had=[...new Set(ids.flatMap(id=>idx.cards[id]||[]).map(x=>topicName(x.topic)))]
 if(!topic&&!had.length)return showToast(naming(hits)+(hits.length===1?' has':' have')+' no topic','info')
 change(topic?naming(hits)+' linked to '+topicName(topic):(had.length===1&&had[0]||'Topics')+' removed from '+naming(hits),()=>{
  const rest=S.links.all().filter(l=>!(l.type==='card-topic'&&ids.includes(String(l.from.id))))
  S.write('study_links_v1',rest)
  if(topic)for(const id of ids)S.links.add('card-topic',{kind:'card',id},{kind:'topic',id:topic},{toast:false})
  fitAll(srs())
 })
}
function linkDeck(code,exam){
 const from={kind:'subject',id:deckKey(code),subjectId:deckKey(code)}
 let result
 const old=(linkIndex().decks[from.id]||[]).map(x=>x.exam).filter(Boolean)[0],fitted=()=>entries().filter(e=>e.code===code&&e.card.fitFor).length,had=fitted()
 const label=code+' cards '+(exam?'linked to '+examName(exam):'unlinked from '+(old?examName(old):'the exam'))
 const out=change(label,()=>{
  S.write('study_links_v1',S.links.all().filter(l=>!(l.type==='deck-exam'&&(l.from.subjectId||l.from.id)===from.id)))
  if(exam)S.links.add('deck-exam',from,{kind:'exam',id:exam.id},{toast:false})
  result=fitAll(srs())
 },{toast:false})
 if(!out.ok)return
 const back=Math.max(0,had-fitted())
 showToast(label+(exam?'. '+fitText(result):back?'. '+plural(back,'review')+' back on '+(back===1?'its':'their')+' own date'+(back===1?'':'s'):''),'success',out.undo?{label:'Undo',fn:out.undo}:undefined)
}
// What a link would move, worked out on a copy.
const previewLink=(code,exam)=>fitAll(structuredClone(srs()),linkIndex([{type:'deck-exam',from:{id:deckKey(code)},to:{id:exam.id}}]))

// ---------- Reading a pasted list ----------

function csv(line){
 const out=[''];let quoted=false
 for(let i=0;i<line.length;i++){
  const c=line[i]
  if(c==='"'&&(quoted||!out.at(-1).trim())){if(quoted&&line[i+1]==='"'){out[out.length-1]+='"';i++}else quoted=!quoted}
  else if(c===','&&!quoted)out.push('')
  else out[out.length-1]+=c
 }
 return out
}
function parseList(text,code){
 const norm=t=>t.trim().replace(/\s+/g,' ').toLowerCase()
 const seen=new Set(Object.values(srs()[code]||{}).map(c=>norm(c.front||'')))
 return String(text).split(/\r?\n/).filter(l=>l.trim()).map(line=>{
  const sep=['\t','::','|',' - '].find(x=>line.includes(x))
  const parts=sep?line.split(sep):csv(line)
  const front=parts[0].trim(),back=parts.slice(1).join(sep||',').trim()
  const status=!front||!back?'incomplete':seen.has(norm(front))?'duplicate':'new'
  if(front)seen.add(norm(front))
  return{front,back,status}
 }).filter((r,i)=>i||!(norm(r.front)==='front'&&norm(r.back)==='back'))
}

// ---------- Run queue ----------

function ordered(list){
 const idx=linkIndex(),byExam=opt('order')==='exam'
 return list.map(e=>{const exam=byExam?examFor(e,idx):null;return{e,exam,recall:exam?recallOn(e.card,exam.date):0}})
  .sort((a,b)=>(a.exam?0:1)-(b.exam?0:1)||(a.exam?a.exam.date.localeCompare(b.exam.date)||a.recall-b.recall:0)||(a.e.card.due||0)-(b.e.card.due||0)||a.e.id.localeCompare(b.e.id))
  .map(x=>x.e)
}
const dueList=code=>ordered(entries().filter(e=>(!code||e.code===code)&&isDue(e.card)))
const estimate=n=>Math.max(1,Math.round(n*secPerCard()/60))

// ---------- Run ----------

let run=null
const studying=()=>activeTimerId!=null||!!(lobdellState.isRunning&&!lobdellState.isPaused)||S.read('study_live_session_v1',null)?.state==='running'

function startRun(list,{practice=false,minutes=0,title='Review'}={}){
 if(run)return
 if(minutes)list=list.slice(0,Math.max(1,Math.floor(minutes*60/secPerCard())))
 if(!list.length){showToast('Nothing due','info');return}
 ui.closePopover()
 run={id:S.uid('run-'),from:marked(document.activeElement),title,practice,queue:list.map(e=>e.id),waiting:[],history:[],done:0,total:list.length,shown:false,editing:false,covered:false,time:null,current:null,pct:null,fresh:false}
 document.body.dataset.keyScope='run'
 run.sheet=ui.sheet({title,kind:'f08-run',content:body=>{
  body.addEventListener('click',onRunClick)
  body.addEventListener('dragstart',e=>{if(run?.shown&&e.target.closest?.('.f08-card')){e.dataTransfer.setData('text/f08','1');e.dataTransfer.effectAllowed='move'}})
  for(const type of ['dragover','dragleave','drop'])body.addEventListener(type,e=>{
   const pile=e.target.closest?.('[data-rate]')
   if(!pile||!e.dataTransfer.types.includes('text/f08'))return
   e.preventDefault()
   pile.classList.toggle('over',type==='dragover')
   if(type==='drop')rate(+pile.dataset.rate)
  })
 },onClose:closeRun})
 nextCard()
}
// How to find a control again once its section is redrawn: its own attributes, inside its row.
const marked=el=>{
 if(!(el instanceof HTMLElement)||el===document.body)return null
 const attrs=x=>x.id?'#'+CSS.escape(x.id):[...x.attributes].filter(a=>a.name.startsWith('data-')&&a.name!=='data-was').map(a=>'['+a.name+'="'+CSS.escape(a.value)+'"]').join('')
 const row=/** @type {HTMLElement|null} */(el.closest('[data-ref],[data-id]')),scope=row&&row!==el?(row.dataset.ref?'[data-ref="'+CSS.escape(row.dataset.ref)+'"]':'[data-id="'+CSS.escape(row.dataset.id)+'"]'):'',own=attrs(el)
 return{own:own&&(scope?scope+' ':'')+own,row:scope}
}
// After a run, focus goes to the control that opened it, else to its row, else to the heading of the section.
function returnTo(from){
 const at=document.activeElement
 if(run||at&&at!==document.body)return
 const box=[...document.querySelectorAll('dialog[open]')].at(-1)||document
 const first=q=>q&&[...box.querySelectorAll(q)].find(x=>x.getClientRects().length&&!x.matches(':disabled'))
 const el=first(from?.own)||first(from?.row&&from.row+' button')||first(box===document?'#main-content :is(h2,h3),#v8Today h2':'h2')
 if(!(el instanceof HTMLElement))return
 if(!el.matches('button,a[href],input,select,textarea,[tabindex]'))el.tabIndex=-1
 el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'})
}
function nextCard(){
 run.shown=run.editing=false
 const now=Date.now(),ready=run.waiting.findIndex(w=>w.at<=now)
 let id=ready>=0?run.waiting.splice(ready,1)[0].id:run.queue.shift()
 id??=run.waiting.shift()?.id
 if(id==null){run.current=null;return finishRun()}
 if(!find(id))return nextCard()
 run.current=String(id);run.at=Date.now();run.fresh=true
 drawRun()
}
// In Classic timing a card seen again after Again keeps the date Again gave it.
const repeatOnly=id=>run.practice||(timing()==='classic'&&run.history.some(h=>h.id===id&&!h.practice))
// What a rating does next. After Again the card returns in this run, whatever its date.
function outcome(e,g){
 if(g===1)return timing()==='memory'&&!run.practice?'10 min, or end of this run':'Later in this run'
 return run.practice?'Date unchanged':dayLabel((repeatOnly(e.id)?e.card:rated(e,g)).due)
}

function drawRun(){
 const e=find(run.current),{card}=e,body=run.sheet.body,exam=examFor(e),idx=linkIndex()
 const topic=(idx.cards[e.id]||[]).map(x=>topicName(x.topic)).filter(Boolean)[0]
 run.sheet.el.querySelector('h2').textContent=e.code+' · '+(run.done+1)+' of '+Math.max(run.total,run.done+1+run.queue.length+run.waiting.length)
 const pct=(Math.min(1,run.done/run.total)).toFixed(3),fresh=run.fresh
 run.fresh=false
 const why=card.fitFor&&card.baseDue&&exam?'Moved up for '+examName(exam):exam?examName(exam)+' '+ui.due(exam.date):topic||''
 const bar='<div class="f08-progress" role="progressbar" aria-label="Cards reviewed" aria-valuemin="0" aria-valuemax="'+run.total+'" aria-valuenow="'+Math.min(run.done,run.total)+'"><i style="--p:'+pct+';--from:'+(run.pct??pct)+'"></i></div>'
 if(run.editing){
  body.innerHTML=bar+'<form class="f08-edit"><label>Question<textarea name="front" class="fx-input" rows="3">'+esc(card.front)+'</textarea></label><label>Answer<textarea name="back" class="fx-input" rows="4">'+esc(card.back)+'</textarea></label><div class="f08-under">'+K.button('Cancel',{attrs:{'data-cancel':true}})+K.button('Save',{kind:'primary',attrs:{'data-save':true}})+'</div></form>'
  body.querySelector('textarea').focus()
  return
 }
 const rates=()=>RATINGS.map((name,i)=>{
  const g=i+1,when=outcome(e,g)
  return'<button type="button" class="f08-rate f08-g'+g+'" data-rate="'+g+'" aria-keyshortcuts="'+g+'"><strong>'+name+'</strong><span>'+esc(when)+'</span></button>'
 }).join('')
 const note=run.practice?'Practice. Dates stay the same':repeatOnly(e.id)?'Practice after Again. The next date stays '+ui.due(dayKey(card.due))+', whatever you pick':''
 body.innerHTML=bar+'<p class="f08-why" id="f08-why" role="status">'+esc([run.undone,note,why].filter(Boolean).join(' · '))+'</p>'+
  // The card is named by its own text, so a screen reader reads the question, and then the answer.
  '<div class="f08-card'+(run.shown?' shown':'')+(fresh?' fresh':'')+'" role="button" tabindex="0" data-flip draggable="'+run.shown+'" aria-expanded="'+run.shown+'" aria-describedby="f08-why"><span class="f08-sr">Question: </span><div class="f08-face">'+esc(card.front)+'</div>'+(run.shown?'<span class="f08-sr">Answer: </span><div class="f08-face f08-answer">'+esc(card.back)+'</div>':'')+'</div>'+
  // The line keeps its space on every card, so the card above it keeps one height from card to card.
  '<p class="f08-hard">'+(card.lapses>=HARD_LAPSES?'Hard to hold. Edit the card and make the question smaller.<span class="f08-key"> Press E.</span>':'')+'</p>'+
  '<div class="f08-dock">'+(run.shown?'<div class="f08-rates">'+rates()+'</div>':K.button('Show answer',{kind:'primary',attrs:{'data-flip':true,'aria-keyshortcuts':'Space'}}))+
  '<div class="f08-under">'+K.button('Undo rating',{kind:'quiet',small:true,attrs:{'data-back':true,disabled:!run.history.length,'aria-keyshortcuts':'z'}})+K.button('Edit card',{kind:'quiet',small:true,attrs:{'data-editcard':true,'aria-keyshortcuts':'e'}})+'</div></div>'
 body.querySelector('.f08-card').focus({preventScroll:true})
 run.pct=pct
}
function flip(){if(!run?.current||run.editing)return;run.shown=!run.shown;drawRun()}

// The fields a rating sets. Undoing a rating leaves the rest of the card alone.
const SCHEDULING=['ef','interval','reps','lapses','due','s','d','lastAt','baseDue','startDue','fitFor']
const scheduling=card=>Object.fromEntries(SCHEDULING.filter(k=>card[k]!==undefined).map(k=>[k,card[k]]))
const restore=(card,was)=>{for(const k of SCHEDULING)if(was[k]===undefined)delete card[k];else card[k]=was[k]}
const ownDate=card=>card.baseDue||card.due
// The log keeps an undone rating and marks it.
function markUndone(row){
 const data=log(),undoneAt=Date.now()
 data.rows=data.rows.some(r=>r.id===row.id)?data.rows.map(r=>r.id===row.id?{...r,undoneAt}:r):[...data.rows,{...row,undoneAt}].sort((a,b)=>a.at-b.at)
 S.write(LOG,data)
}
// The run is stored outside the rating's undo step, so its end time never blocks that step.
// It also holds the card as it was before the latest rating, for an undo after a reload.
function keepRun(start,last){
 keepTiming()
 const data=log()
 if(last)for(const r of data.runs)delete r.last
 const own=data.runs.find(r=>r.id===run.id)
 if(own)Object.assign(own,last&&{last})
 else data.runs.push({id:run.id,start,sessionIds:[],...(last&&{last})})
 S.write(LOG,data)
 S.track(LOG,run.id)
}
function rate(g){
 if(!run?.current||!run.shown||run.editing||![1,2,3,4].includes(g))return
 const e=find(run.current);if(!e)return nextCard()
 const practice=repeatOnly(e.id),before=e.card,now=Date.now()
 const row={id:S.uid('rv-'),cardId:e.id,runId:run.id,at:now,rating:g,ms:Math.min(6e4,Math.max(0,now-run.at)),from:before.interval||0,to:before.interval||0,subject:e.code,subjectId:deckKey(e.code),...(studying()&&{covered:true}),...(practice&&{practice:true})}
 const next=practice?before:rated(e,g,now)
 row.to=next.interval||0
 const state={id:e.id,code:e.code,was:scheduling(before),row,practice,queue:[...run.queue],waiting:run.waiting.map(w=>({...w})),done:run.done}
 const logWas=localStorage.getItem(LOG)
 let saved
 try{
  keepRun(now-row.ms,practice?null:{row:row.id,card:e.id,was:state.was,date:ownDate(next)})
  saved=change(RATINGS[g-1]+' on '+nameOf(e.card),()=>{
   if(!practice){srs()[e.code][e.id]=next;saveCards()}
   const data=log()
   data.rows.push(row)
   S.write(LOG,data)
   S.track(LOG,row.id)
  },{toast:false,also:()=>markUndone(row)})
 }catch{showToast('Not saved, because this browser has no storage left. Nothing was changed.','error');return}
 // The card stays on screen, and the stored run goes back too, so the rating before this one can still be undone.
 if(!saved.ok){logWas===null?localStorage.removeItem(LOG):localStorage.setItem(LOG,logWas);return}
 run.history.push({...state,undo:saved.undo})
 if(g===1)run.waiting.push({id:e.id,at:now+AGAIN_WAIT})
 else run.done++
 run.undone=''
 nextCard()
}
function undoRating(){
 if(!run||run.editing||!run.history.length)return
 if(run.time){run.time.undo?.();run.time=null;setRun(run.id,{end:undefined,sessionIds:[]})}
 const h=run.history.pop(),had=new Set(document.querySelectorAll('#toastContainer .toast'))
 const undone=h.undo()
 // The run shows the undone rating above the card, where a notice would cover the ratings on a phone.
 for(const t of document.querySelectorAll('#toastContainer .toast'))if(!had.has(t))t.remove()
 const done=undone||change(RATINGS[h.row.rating-1]+' undone',()=>{
  const card=srs()[h.code]?.[h.id]
  if(!h.practice&&card)restore(card,h.was)
  markUndone(h.row)
 },{toast:false}).ok
 if(!done){run.history.push(h);return run.current?drawRun():finishRun()}
 Object.assign(run,{queue:h.queue,waiting:h.waiting,done:h.done,current:h.id,shown:true,at:Date.now(),undone:RATINGS[h.row.rating-1]+' undone'})
 drawRun()
}
// Today's latest rating, while nothing has changed that card's dates since.
function lastRating(){
 if(run)return null
 const data=log(),last=data.runs.findLast(r=>r.last)?.last,row=last&&data.rows.find(r=>r.id===last.row)
 if(!row||row.undoneAt||dayKey(row.at)!==today())return null
 const e=find(last.card)
 return e&&!e.card.suspended&&e.card.lastAt===row.at&&ownDate(e.card)===last.date?{e,row,was:last.was}:null
}
function undoLast(){
 const last=lastRating();if(!last)return
 const label=RATINGS[last.row.rating-1]+' on '+nameOf(last.e.card)+' undone'
 change(label,()=>{restore(last.e.card,last.was);markUndone(last.row);fitAll(srs())},{message:label+'. Its earlier date is back.'})
}
function onRunClick(event){
 const t=event.target.closest('button,[data-flip]');if(!t||!run)return
 const d=t.dataset
 if(d.rate)rate(+d.rate)
 else if('flip'in d)flip()
 else if('back'in d)undoRating()
 else if('editcard'in d){run.editing=true;drawRun()}
 else if('cancel'in d){run.editing=false;drawRun()}
 else if('save'in d)saveEdit()
 else if('today'in d){run.sheet.close();v8.visit='today';jump('today')}
 else if('close'in d)run.sheet.close()
}
function saveEdit(){
 const form=run.sheet.body.querySelector('form'),front=form.elements.namedItem('front').value.trim(),back=form.elements.namedItem('back').value.trim()
 if(!front||!back){showToast('Enter both sides of the card','warning');return}
 const e=find(run.current)
 // Without room the form stays open with its text.
 if((front!==e.card.front||back!==e.card.back)&&!change(nameOf({front})+' edited',()=>Object.assign(e.card,{front,back})).ok)return
 run.editing=false
 drawRun()
}

// ---------- Run time ----------

const setRun=(id,fields)=>{
 const data=log()
 data.runs=data.runs.map(r=>r.id===id?{...r,...fields}:r)
 S.write(LOG,data)
}
// Seconds per subject that no other study session already covers.
function runTime(id){
 const rows=log().rows.filter(r=>r.runId===id&&!r.undoneAt),others=S.sessions.list().filter(s=>s.source!=='cards')
 const out={};let covered=false
 for(const r of rows){
  let ms=r.ms
  if(r.covered)ms=0
  else for(const s of others)ms-=Math.max(0,Math.min(r.at,S.sessions.end(s))-Math.max(r.at-r.ms,s.start))
  ms=Math.max(0,ms)
  if(ms<r.ms)covered=true
  const x=out[r.subject]??={ms:0,end:r.at,cards:new Set()}
  x.ms+=ms;x.end=Math.max(x.end,r.at);x.cards.add(r.cardId)
 }
 return{rows,covered,subjects:Object.entries(out).map(([subject,x])=>({subject,sec:Math.round(x.ms/1000),end:x.end,cards:x.cards.size}))}
}
// Ends a stored run and adds its time to the ledger once.
function endRun(id,{toast=false}={}){
 const stored=log().runs.find(r=>r.id===id)
 if(!stored||stored.end)return null
 const t=runTime(id),adds=opt('addTime')?t.subjects.filter(x=>x.sec>0):[]
 const sessionIds=adds.map(x=>'cards-'+id+'-'+deckKey(x.subject))
 // Without room the run stays open, and it is ended when the app next opens.
 const later=()=>({text:'',undo:undefined,covered:t.covered,sec:0,later:true})
 try{setRun(id,{end:t.rows.at(-1)?.at||Date.now(),sessionIds})}
 catch{if(toast&&adds.length)showToast('Review time is not saved, because this browser has no storage left.','error');return later()}
 const sec=adds.reduce((n,x)=>n+x.sec,0)
 const text=sec?plural(new Set(t.rows.map(r=>r.cardId)).size,'card')+', '+timeText(sec)+' added to '+adds.map(x=>x.subject).join(', '):''
 let undo
 if(adds.length){
  const saved=S.undo.run(timeText(sec)+' of review time in '+adds.map(x=>x.subject).join(', '),()=>{
   adds.forEach((x,i)=>S.sessions.add(/** @type {any} */({id:sessionIds[i],subject:x.subject,durationSec:x.sec,start:x.end-x.sec*1000,source:'cards',groupId:id})))
  },{toast:false})
  if(saved.problem){setRun(id,{end:undefined,sessionIds:[]});return later()}
  undo=saved.undo
 }
 if(toast&&text)showToast(text,'success',{label:'Undo',fn:undo})
 return{text,undo,covered:t.covered,sec}
}
const timeText=sec=>sec<60?sec+' sec':Math.round(sec/60)+' min'
function finishRun(){
 const t=endRun(run.id),data=log(),rows=data.rows.filter(r=>r.runId===run.id&&!r.undoneAt)
 if(t)run.time=t
 const tomorrow=P.addDays(today(),1),count=entries().filter(e=>!e.card.suspended&&dayKey(e.card.due||0)===tomorrow).length
 const added=!opt('addTime')?'Review time is not added to study time.':run.time?.text||(run.time?.later?'Review time is not saved yet. The app tries again when you close this review.':run.time?.covered?'No time added.':'')
 run.sheet.el.querySelector('h2').textContent=rows.length?'Review complete':run.title
 run.sheet.body.innerHTML='<div class="f08-summary"><p class="f08-total"><strong>'+new Set(rows.map(r=>r.cardId)).size+'</strong><span>'+(new Set(rows.map(r=>r.cardId)).size===1?'card':'cards')+' reviewed</span></p>'+
  '<dl class="f08-counts">'+RATINGS.map((name,i)=>'<div><dt>'+name+'</dt><dd>'+rows.filter(r=>r.rating===i+1).length+'</dd></div>').join('')+'</dl>'+
  '<p>'+esc(plural(count,'card'))+' due tomorrow.</p>'+
  (added?'<p class="f08-time">'+esc(added)+(run.time?.undo&&run.time.text?' '+K.button('Undo',{kind:'quiet',small:true,attrs:{'data-untime':true}}):'')+'</p>':'')+
  (run.time?.covered?'<p class="fx-note">Time inside another study session is counted there, so it is not added again.</p>':'')+
  '<div class="f08-under">'+K.button('Undo rating',{kind:'quiet',small:true,attrs:{'data-back':true,disabled:!run.history.length}})+K.button('Back to Today',{attrs:{'data-today':true}})+K.button('Done',{kind:'primary',attrs:{'data-close':true}})+'</div></div>'
 run.sheet.body.querySelector('[data-close]').focus()
 run.sheet.body.querySelector('[data-untime]')?.addEventListener('click',e=>{if(!run.time.undo())return;run.time.undo=null;run.time.text='';e.target.closest('p').textContent='Time removed from study time.'})
}
function closeRun(){
 const r=run;if(!r)return
 run=null
 delete document.body.dataset.keyScope
 endRun(r.id,{toast:true})
 queueDraw()
 window.v8Render?.()
 // The redraw is queued first, so focus lands on what it drew.
 queueMicrotask(()=>returnTo(r.from))
}
// Keys for an open run. They are read first, so no page shortcut fires behind it.
addEventListener('keydown',e=>{
 if(!run||!(e.target instanceof HTMLElement))return
 if(document.querySelector('dialog[open].st-ask,.st-popover'))return
 const stop=()=>{e.preventDefault();e.stopImmediatePropagation()}
 const mod=e.metaKey||e.ctrlKey
 if(run.editing){
  if(e.key==='Escape'){stop();run.editing=false;drawRun()}
  else if(e.key==='Enter'&&(mod||!e.shiftKey)&&e.target.tagName==='TEXTAREA'){stop();saveEdit()}
  else if(e.key.length===1&&!mod)e.stopImmediatePropagation()
  return
 }
 if(mod&&e.key.toLowerCase()==='z'&&!e.shiftKey){stop();return undoRating()}
 if(mod||e.altKey)return
 const key=e.key.toLowerCase(),onButton=!!e.target.closest('button')
 if((key===' '||key==='enter')&&!onButton&&run.current){stop();if(!run.shown||key===' ')flip()}
 else if(['1','2','3','4'].includes(key)){stop();rate(+key)}
 else if(key==='z'){stop();undoRating()}
 else if(key==='e'&&run.current){stop();run.editing=true;drawRun()}
 else if(e.key.length===1&&key!==' ')e.stopImmediatePropagation()
},true)

// ---------- Exam readiness and load ----------

function examCards(exam,idx=linkIndex()){
 return entries().filter(e=>!e.card.suspended&&[...(idx.cards[e.id]||[]),...(idx.decks[deckKey(e.code)]||[])].some(x=>String(x.exam?.id)===String(exam.id)))
}
function readiness(exam,idx){
 const all=examCards(exam,idx),weak=all.filter(e=>recallOn(e.card,exam.date)<opt('target'))
 return{total:all.length,likely:all.length-weak.length,weak}
}
const readyText=r=>r.likely+' of '+plural(r.total,'card')+' likely remembered on exam day. Estimate'
const reviewExam=exam=>startRun(ordered(readiness(exam).weak),{title:examName(exam)+' cards'})

function catchUp(days){
 const list=dueList(),n=Math.ceil(list.length/days),idx=linkIndex()
 return change('Reviews spread over '+plural(days,'day'),()=>{
  list.forEach((e,i)=>{
   if(i<n)return
   let day=P.addDays(today(),Math.floor(i/n))
   const exam=examFor(e,idx)
   if(exam&&day>=exam.date)day=P.addDays(exam.date,-1)
   if(day>today())e.card.due=dayStart(day)
  })
 }).ok
}
const loadKey=()=>'cards-load:'+S.week().from

// ---------- Page state ----------

const view={deck:'',topic:'',front:'',back:'',/** @type {Record<string,string>} */problem:{},open:null,query:'',selecting:false,selected:new Set(),limit:60,minutes:0}
const host=()=>S.host('F08')
const deckCodes=()=>[...new Set([...S.subjects.list().map(x=>x.code),'Other',...Object.keys(srs())])]
function composerDeck(){
 if(view.deck&&deckCodes().includes(view.deck))return view.deck
 const last=entries().filter(e=>e.card.createdAt).sort((a,b)=>b.card.createdAt-a.card.createdAt)[0]
 if(last)return last.code
 const exam=comingExams()[0],near=exam&&(S.subjects.get(exam.subjectId)||S.subjects.byCode(exam.subject))
 return near?.code||S.subjects.list()[0]?.code||'Other'
}
const topicsFor=code=>comingExams().filter(x=>(x.subjectId||S.subjects.resolve(x.subject).id||x.subject)===deckKey(code)).flatMap(x=>(x.topics||[]).filter(t=>t.id).map(t=>({id:String(t.id),name:t.name,exam:x})))
const deckOptions=selected=>deckCodes().map(c=>'<option value="'+esc(c)+'"'+(c===selected?' selected':'')+'>'+esc(c)+'</option>').join('')+'<option value="__new">Add subject…</option>'
const color=code=>esc(S.subjects.color(code))

// ---------- Page ----------

function status(card){
 if(card.suspended)return['Suspended','']
 if(isNew(card))return card.due>Date.now()?['Starts '+ui.due(dayKey(card.due)),'auto']:['New','good']
 if(!(card.reps>0))return[isDue(card)?'Learning':'Learning · '+dayLabel(card.due),'warn']
 return isDue(card)?['Due','good']:[dayLabel(card.due),'']
}
function hero(all,due){
 if(!all.length)return''
 const upcoming=all.filter(e=>!e.card.suspended&&e.card.due>Date.now()).sort((a,b)=>a.card.due-b.card.due)
 if(!due.length){
  const next=upcoming[0]
  return K.panel('<div class="f08-hero-copy"><h3>Nothing due</h3><p>'+(next?'Next cards '+esc(dayKey(next.card.due)===today()?'later today':ui.daysTo(dayKey(next.card.due))===1?'tomorrow':'on '+ui.date(dayKey(next.card.due)))+'.':'Every card is suspended.')+'</p>'+
   (next?K.button('Review ahead',{attrs:{'data-ahead':true}})+'<p class="fx-note">Practice only. Dates stay the same.</p>':'')+'</div>',{cls:'f08-hero'})
 }
 const list=view.minutes?due.slice(0,Math.max(1,Math.floor(view.minutes*60/secPerCard()))):due
 return K.panel('<div class="f08-hero-copy"><p class="f08-big"><strong>'+due.length+'</strong><span>'+(due.length===1?'card due':'cards due')+'</span></p>'+
  '<p class="f08-next" style="--tone:'+color(due[0].code)+'"><small>'+esc(due[0].code)+' first</small>'+esc(due[0].card.front)+'</p>'+
  K.seg('len',[{id:'0',label:'All due'},{id:'5',label:'5 min'},{id:'10',label:'10 min'},{id:'20',label:'20 min'}],String(view.minutes),'Run length')+
  K.button('Review '+plural(list.length,'card')+' · about '+estimate(list.length)+' min',{kind:'primary f08-go',iconName:'play',attrs:{'data-review':true,'aria-keyshortcuts':'r'}})+'</div>',{cls:'f08-hero'})
}
function offer(all){
 if(!all.length||timing()!=='classic'||opt('offered'))return''
 return'<section class="f08-strip fx-proposed" aria-label="Memory timing"><div><strong>Try Memory timing</strong><p>It estimates what you remember and sets the next review when recall nears '+Math.round(opt('target')*100)+'%. Dates change only as you rate each card.</p></div><div class="fx-actions">'+
  K.button('Accept',{kind:'primary',small:true,attrs:{'data-timing':'memory'}})+K.button('Keep Classic',{small:true,attrs:{'data-timing':'classic'}})+'</div></section>'
}
function strip(due){
 const perDay=dailyCap()
 if(due.length<=perDay||S.links.dismissed(loadKey()))return''
 const days=Math.ceil(due.length/perDay)
 return'<section class="f08-strip fx-proposed" aria-label="Catch up"><div><strong>Suggested: '+due.length+' cards over '+plural(days,'day')+'</strong><p>Today’s cards need about '+estimate(due.length)+' min, and your daily limit is '+opt('dailyMin')+' min.</p></div><div class="fx-actions">'+
  K.button('Accept',{kind:'primary',small:true,attrs:{'data-spread':days}})+K.button('Change',{small:true,attrs:{'data-respread':days}})+K.button('Dismiss',{kind:'quiet',small:true,attrs:{'data-unspread':true}})+'</div></section>'
}
function forecast(all){
 if(!all.length)return''
 const load=loads(),days=Array.from({length:14},(_,i)=>P.addDays(today(),i))
 const counts=days.map((d,i)=>i?load[d]||0:all.filter(e=>isDue(e.card)||(!e.card.suspended&&dayKey(e.card.due)===d)).length)
 const top=Math.max(1,...counts),x=i=>(i+.5)*100/14,y=n=>44-n/top*38
 const marks={}
 for(const exam of comingExams())if(days.includes(exam.date))(marks[exam.date]??=[]).push(examName(exam))
 const now=all.filter(e=>isDue(e.card)).length,split=now===counts[0]?'':now?': '+now+' due now, '+(counts[0]-now)+' later today':' later today'
 const label=(d,i)=>(i?ui.date(d):'Today')+', '+plural(counts[i],'card')+(i?'':split)+(marks[d]?', '+marks[d].join(', '):'')
 return K.panel('<div class="f08-chart"><svg viewBox="0 0 100 48" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+counts.map((n,i)=>x(i).toFixed(2)+','+y(n).toFixed(2)).join(' ')+'"/></svg>'+
  '<ol>'+days.map((d,i)=>'<li class="'+(marks[d]?'exam':'')+(i?'':' now')+'" title="'+esc(label(d,i))+'"><span class="f08-sr">'+esc(label(d,i))+'</span><b aria-hidden="true">'+(counts[i]||'')+'</b><i aria-hidden="true" style="--y:'+(y(counts[i])/48).toFixed(3)+'"></i><small aria-hidden="true">'+S.parseDay(d).getDate()+'</small></li>').join('')+'</ol></div>'+
  (Object.keys(marks).length?'<p class="fx-note f08-examnote">'+Object.entries(marks).map(([d,n])=>esc(n.join(', ')+' '+ui.date(d))).join(' · ')+'</p>':''),{title:'Next 14 days',cls:'f08-forecast'})
}
function examPanel(all){
 const idx=linkIndex(),rows=comingExams().map(exam=>({exam,r:readiness(exam,idx)})).filter(x=>x.r.total)
 if(!rows.length)return''
 return K.panel('<ul class="fx-list">'+rows.map(({exam,r})=>'<li class="fx-row f08-exam" data-id="'+esc(exam.id)+'"><div class="grow"><button type="button" class="f08-link title" data-open="exam:'+esc(exam.id)+'">'+esc(examName(exam))+'</button><span class="fx-meta">'+esc(cap(ui.due(exam.date)))+' · '+esc(readyText(r))+'</span>'+
  K.meter({value:r.likely,max:r.total,label:readyText(r),color:S.subjects.color(exam.subject)})+
  (opt('examFit')?'<label class="f08-fit"><input type="checkbox" data-fit="'+esc(exam.id)+'"'+(fits(exam)?' checked':'')+'>Move reviews before this exam</label>':'')+'</div>'+(r.weak.length?K.button('Review the other '+r.weak.length,{small:true,attrs:{'data-weak':exam.id}}):K.badge('Ready','good'))+'</li>').join('')+'</ul><p class="fx-note">Likely means a predicted recall of '+Math.round(opt('target')*100)+'% or more on exam day.</p>',{title:'Exam readiness'})
}
function composer(all){
 const code=composerDeck(),topics=topicsFor(code)
 if(view.topic&&!topics.some(t=>t.id===view.topic))view.topic=''
 const side=(name,label,hint)=>{
  const problem=view.problem[name]||''
  return'<div class="f08-field"><textarea name="'+name+'" class="fx-input" rows="2" aria-label="'+label+'"'+(name==='front'?' aria-keyshortcuts="n"':'')+(problem?' aria-invalid="true"':'')+' aria-describedby="f08-'+name+'-e" placeholder="'+(all.length?label:label+', such as: '+hint)+'">'+esc(view[name])+'</textarea><small class="st-error" id="f08-'+name+'-e" role="alert">'+esc(problem)+'</small></div>'
 }
 return K.panel('<form class="f08-composer" autocomplete="off"><div class="f08-chips"><label class="f08-pick"><span>Deck</span><select name="deck" aria-label="Deck">'+deckOptions(code)+'</select></label>'+
  (topics.length?'<label class="f08-pick"><span>Topic</span><select name="topic" aria-label="Topic"><option value="">None</option>'+topics.map(t=>'<option value="'+esc(t.id)+'"'+(t.id===view.topic?' selected':'')+'>'+esc(t.name+' · '+(t.exam.name||t.exam.kind||'exam'))+'</option>').join('')+'</select></label>':'')+'</div>'+
  '<div class="f08-sides">'+side('front','Front','What does TCP guarantee?')+side('back','Back','Ordered delivery without loss')+'</div>'+
  '<div class="f08-under"><span class="fx-note">Enter saves. Shift + Enter adds a line.</span>'+K.button('Add card',{kind:all.length?'':'primary',attrs:{'data-add':true}})+'</div></form>',{title:'New card',cls:'f08-new',actionsHtml:K.button('Paste list',{kind:'quiet',small:true,attrs:{'data-paste':true}})})
}
function cardRow(e,idx){
 const{card,id}=e,[text,tone]=status(card),links=idx.cards[id]||[],exam=examFor(e,idx)
 const side=(field,label)=>'<button type="button" class="f08-side f08-'+field+'" data-edit="card:'+esc(id)+':'+field+'" aria-label="Edit '+label+': '+esc(card[field])+'">'+esc(card[field])+'</button>'
 return'<li class="f08-item'+(card.suspended?' off':'')+'" data-ref="card:'+esc(id)+'">'+
  (view.selecting?'<label class="f08-check"><input type="checkbox" data-select="'+esc(id)+'"'+(view.selected.has(id)?' checked':'')+' aria-label="Select '+esc(card.front)+'"></label>':'')+
  '<div class="f08-texts">'+side('front','question')+side('back','answer')+'</div>'+
  '<div class="f08-tags">'+K.badge(text,tone)+(card.fitFor&&card.baseDue&&exam?K.badge('Moved up for '+examName(exam),'auto'):'')+(card.lapses>=HARD_LAPSES?K.badge('Hard to hold','warn'):'')+(card.noFit?K.badge('No exam timing'):'')+
   links.map(l=>topicName(l.topic)?'<button type="button" class="f08-topic" data-open="topic:'+esc(l.topic)+'">'+esc(topicName(l.topic))+'</button>':'').join('')+
   (card.suspended?'':isNew(card)&&card.due>Date.now()?K.button('Start now',{kind:'quiet',small:true,attrs:{'data-now':id}}):'')+
   '<button type="button" class="f08-deckchip" data-move="'+esc(id)+'" aria-haspopup="menu" aria-label="Move to another deck. Now in '+esc(e.code)+'">'+esc(e.code)+'</button>'+
   '<button type="button" class="f08-more" data-editcard="'+esc(id)+'" aria-label="Edit card: '+esc(card.front)+'" title="Edit card">'+K.icon('pencil-line')+'</button>'+
   '<button type="button" class="f08-more" data-more="card:'+esc(id)+'" aria-label="More for '+esc(card.front)+'">···</button></div></li>'
}
// The cards of the open deck that fit its search.
function matching(list){
 const q=ui.fold(view.query).trim()
 return list.filter(e=>!q||ui.fold(e.card.front+' '+e.card.back).includes(q))
}
function deckRow(code,list,idx,coming){
 const open=view.open===code,due=list.filter(e=>isDue(e.card)).length,learned=list.filter(e=>e.card.reps>0).length
 const linked=(idx.decks[deckKey(code)]||[]).map(x=>x.exam).filter(x=>x&&comingUp(x))[0]
 const next=list.filter(e=>!e.card.suspended&&e.card.due>Date.now()).sort((a,b)=>a.card.due-b.card.due)[0]
 let html='<li class="f08-deck'+(open?' open':'')+(list.length?'':' empty')+'" data-id="'+esc(code)+'" style="--tone:'+color(code)+'"><div class="f08-deckhead"><button type="button" class="f08-toggle" data-deck="'+esc(code)+'" aria-expanded="'+open+'"><i aria-hidden="true"></i><span><strong>'+esc(code)+'</strong><small>'+plural(list.length,'card')+(list.length?' · '+learned+' learned':'')+'</small></span></button>'+
  (list.length&&(coming.length||linked)?'<button type="button" class="f08-examchip'+(linked?' on':'')+'" data-link="'+esc(code)+'">'+esc(linked?examName(linked):'Link exam')+'</button>':'')+
  (due?K.badge(due+' due','good'):next?K.badge(dayKey(next.card.due)===today()?'Later today':dayLabel(next.card.due)):'')+'</div>'
 if(open){
  const q=view.query.trim(),shown=matching(list).sort((a,b)=>(a.card.due||0)-(b.card.due||0)||a.id.localeCompare(b.id))
  const n=view.selected.size
  html+='<div class="f08-inside">'+(list.length?'<div class="f08-tools"><input type="search" name="search" class="fx-input" placeholder="Search '+esc(code)+'" aria-label="Search '+esc(code)+' cards" value="'+esc(view.query)+'">'+
    K.button('Review '+due+' due',{small:true,attrs:{'data-deckrun':code,disabled:!due}})+K.button('Add card',{small:true,attrs:{'data-addto':code}})+K.button(view.selecting?'Done selecting':'Select',{kind:'quiet',small:true,attrs:{'data-selecting':true}})+'</div>':'')+
   (view.selecting?'<div class="f08-bulk" role="toolbar" aria-label="Selected cards"><span>'+n+' selected</span>'+[['all',q?'Select matches':'Select all'],['move','Move'],['topic','Topic'],['suspend','Suspend'],['reset','Reset progress'],['delete','Delete']].map(([k,l])=>K.button(l,{kind:k==='delete'?'danger':'',small:true,attrs:{'data-bulk':k,disabled:k!=='all'&&!n}})).join('')+'</div>':'')+
   (list.length?shown.length?'<ul class="f08-cards">'+shown.slice(0,view.limit).map(e=>cardRow(e,idx)).join('')+'</ul>'+(shown.length>view.limit?K.button('Show '+Math.min(60,shown.length-view.limit)+' more',{kind:'quiet',attrs:{'data-morecards':true}}):''):K.empty('No card in '+code+' matches "'+q+'".',K.button('Clear search',{attrs:{'data-clearsearch':true}})):K.empty('No cards yet.',K.button('Add card',{kind:'primary',attrs:{'data-addto':code}})))+'</div>'
 }
 return html+'</li>'
}
function lastLine(){
 const last=lastRating()
 return last?'<div class="f08-last"><p>Last rating: '+RATINGS[last.row.rating-1]+' on <strong>'+esc(nameOf(last.e.card))+'</strong></p>'+K.button('Undo last rating',{kind:'quiet',small:true,attrs:{'data-unrate':true}})+'</div>':''
}
function render(){
 const el=host();if(!el||!window.v7)return
 const all=entries(),due=dueList(),idx=linkIndex(),coming=comingExams()
 const by=Object.fromEntries(deckCodes().map(c=>[c,[]]))
 for(const e of all)by[e.code].push(e)
 const codes=Object.keys(by).sort((a,b)=>(by[b].length?1:0)-(by[a].length?1:0))
 const sub=all.length?plural(all.length,'card')+' · '+(timing()==='memory'?'Memory timing':'Classic timing'):'Add a question and its answer. The app decides when to ask again.'
 const side=forecast(all)+examPanel(all)
 const decks=K.panel('<ul class="f08-decks">'+codes.map(c=>deckRow(c,by[c],idx,coming)).join('')+'</ul>',{title:'Decks',cls:'f08-library'})
 K.draw(el,K.head('Flashcards',{sub,actionsHtml:K.button('Review settings',{kind:'quiet',iconName:'settings-2',attrs:{'data-settings':true}})})+offer(all)+strip(due)+
  '<div class="f08-grid'+(all.length?'':' f08-first')+'"><div class="f08-main">'+hero(all,due)+lastLine()+'</div>'+(side?'<div class="f08-side-col">'+side+'</div>':'')+'</div>'+composer(all)+decks)
}
let queued=false
function queueDraw(){if(!queued){queued=true;queueMicrotask(()=>{queued=false;render()})}}
const show=()=>{if(document.body.dataset.activeSub!=='srs'){v8.visit='srs';jump('srs')}}
const focusFront=()=>host().querySelector('[name=front]')?.focus()
function openComposer(code,topic){
 // A sheet over the page would cover the composer and hold the focus.
 for(const sheet of [...document.querySelectorAll('dialog.st-dialog[open]')].reverse())/** @type {HTMLElement} */(sheet.querySelector('.st-close'))?.click()
 show()
 view.problem={}
 if(code)view.deck=code
 view.topic=topic||''
 render();focusFront()
 host().querySelector('.f08-new')?.scrollIntoView({block:'center',behavior:'instant'})
}
function openDeck(code){
 show()
 Object.assign(view,{open:code,query:'',selecting:false,limit:60,deck:code})
 view.selected.clear()
 render()
 const el=host().querySelector('.f08-deck[data-id="'+CSS.escape(code)+'"] .f08-toggle')
 el?.scrollIntoView({block:'nearest'});el?.focus({preventScroll:true})
}

// ---------- Correcting a card ----------

const moreButton=id=>/** @type {HTMLElement|null} */(document.querySelector('[data-more="card:'+CSS.escape(id)+'"]'))
// Where focus goes once these cards leave the list: the next card, the one before, or the deck.
function afterLeaving(ids){
 const rows=[...host().querySelectorAll('.f08-item')].map(x=>/** @type {HTMLElement} */(x).dataset.ref.slice(5)),at=rows.findLastIndex(id=>ids.includes(id))
 if(at<0)return()=>{}
 const next=rows.slice(at+1).find(id=>!ids.includes(id))??rows.slice(0,at).findLast(id=>!ids.includes(id))
 return()=>{
  const el=next!=null&&host().querySelector('.f08-item[data-ref="card:'+CSS.escape(next)+'"] .f08-front')||host().querySelector('.f08-deck.open .f08-toggle')
  if(el instanceof HTMLElement)el.focus()
 }
}
function takeAway(ids,fn){
 const focus=afterLeaving(ids)
 if(fn()===false)return false
 render();focus()
 return true
}
const deleteCards=ids=>takeAway(ids,()=>removeCards(ids))
const moveTo=(ids,to)=>takeAway(ids,()=>moveCards(ids,to))
const deckMenu=(anchor,ids,done)=>ui.menu(anchor,deckCodes().filter(c=>ids.some(id=>find(id)?.code!==c)).map(c=>({label:c,run:()=>{if(moveTo(ids,c))done?.()}})),'Move to')
// Both sides and the deck in one form. The dates and the review log stay.
async function editCard(id){
 const e=find(id);if(!e)return
 const from=marked(document.activeElement)
 let focus
 await ui.form({title:'Edit card',body:'Review dates and history stay as they are.',action:'Save card',fields:[
  {name:'front',label:'Question',type:'textarea',rows:3,required:true,value:e.card.front},
  {name:'back',label:'Answer',type:'textarea',rows:4,required:true,value:e.card.back},
  {name:'deck',label:'Deck',type:'select',options:deckCodes(),value:e.code}],
  // The form saves before it closes, so a refused save keeps it open with its text.
  validate:v=>{
   if(v.deck!==e.code&&Object.hasOwn(srs()[v.deck]||{},e.id))return v.deck+' already has a card with the same id. Pick another deck.'
   const now=find(id);if(!now)return''
   const text=v.front!==now.card.front||v.back!==now.card.back,moves=v.deck!==now.code,next=moves&&afterLeaving([now.id])
   if(!text&&!moves)return''
   const saved=change(nameOf(v)+(text?' edited':'')+(text&&moves?' and':'')+(moves?' moved to '+v.deck:''),()=>{
    Object.assign(now.card,{front:v.front,back:v.back})
    if(moves)return moveCards([now.id],v.deck)
   }).ok
   if(!saved)return'Not saved yet. What you entered is still here.'
   focus=next
   return''
  }})
 if(focus){render();focus()}
 // A refused save redraws the page behind the form, so its opener is found again.
 else returnTo(from)
}

// ---------- Page events ----------

function saveComposer(from=''){
 const code=composerDeck(),front=view.front.trim(),back=view.back.trim()
 // Enter on the front goes on to the back, which is empty until then.
 view.problem={...(!front&&{front:'Enter the front of the card'}),...(!back&&!(front&&from==='front')&&{back:'Enter the back of the card'})}
 if(!front||!back){render();return host().querySelector(front?'[name=back]':'[name=front]').focus()}
 view.deck=code
 const id=addCard(code,front,back,view.topic)
 if(!id)return
 view.front=view.back=''
 render();focusFront()
}
function pasteSheet(){
 let code=composerDeck(),rows=[]
 const from=marked(document.activeElement)
 const sheet=ui.sheet({title:'Paste a list',kind:'sheet',onClose:()=>queueMicrotask(()=>returnTo(from)),content:body=>{
  body.innerHTML='<label class="st-field"><span>Deck</span><select name="deck">'+deckOptions(code).replace('<option value="__new">Add subject…</option>','')+'</select></label><label class="st-field"><span>One card per line. Separate front and back with a tab, ::, |, a spaced dash or a comma.</span><textarea name="list" rows="6" autofocus></textarea></label><div class="f08-preview" aria-live="polite"></div>'
  const preview=()=>{
   rows=parseList(body.querySelector('textarea').value,code)
   const n=s=>rows.filter(r=>r.status===s).length
   body.querySelector('.f08-preview').innerHTML=rows.length?'<p>'+[plural(n('new'),'new card'),n('duplicate')&&plural(n('duplicate'),'duplicate'),n('incomplete')&&n('incomplete')+' incomplete'].filter(Boolean).join(' · ')+'</p><ul>'+rows.map((r,i)=>'<li class="'+r.status+'"><input type="checkbox" data-row="'+i+'" aria-label="Include '+esc(r.front||'row '+(i+1))+'"'+(r.status==='new'?' checked':'')+(r.status==='incomplete'?' disabled':'')+'><span>'+esc(r.front||'No front')+'</span><span>'+esc(r.back||'No back')+'</span>'+(r.status==='new'?'':K.badge(cap(r.status),'warn'))+'</li>').join('')+'</ul>':''
   actions()
  }
  body.addEventListener('input',e=>{if(e.target.name==='list')preview();else actions()})
  body.addEventListener('change',e=>{if(e.target.name==='deck'){code=e.target.value;preview()}})
 }})
 const picked=()=>[...sheet.body.querySelectorAll('[data-row]:checked')].map(x=>rows[x.dataset.row]).map(r=>[r.front,r.back])
 function actions(){
  const n=picked().length
  sheet.setActions([{label:'Cancel'},{label:n?'Add '+plural(n,'card'):'Add cards',primary:true,run:()=>{
   const list=picked()
   if(!list.length)return sheet.body.querySelector('textarea').focus()
   // The list stays open until its cards are stored.
   if(!addCards(code,list).ok)return
   view.deck=code
   sheet.close()
  }}])
 }
 actions()
}
// What Again does and what a first rating gives, from the same functions that set the dates.
function timingNote(){
 const first=[2,3,4].map(g=>memory({reps:0,lapses:0},g,Date.now()).interval),second=[2,3,4].map(g=>classic({reps:1,interval:1},g,Date.now()).interval)
 return'<p><strong>Again</strong> brings the card back later in the same run. In Memory it is due 10 minutes later, or at the end of the run. In Classic its date becomes tomorrow, and the repeat in the run is practice.</p>'+
  '<p><strong>A new card</strong> in Memory waits '+first[0]+', '+first[1]+' or '+plural(first[2],'day')+' after Hard, Good or Easy. In Classic every first rating gives 1 day. The second gives '+second[0]+' days for Hard and '+second[1]+' for Good or Easy.</p>'
}
function settingsSheet(){
 const num=(name,label,hint,value,min,max)=>'<label class="st-field"><span>'+label+'</span><input type="number" name="'+name+'" min="'+min+'" max="'+max+'" value="'+value+'"><small>'+hint+'</small></label>'
 const pick=(name,label,options,value,hint='')=>'<label class="st-field"><span>'+label+'</span><select name="'+name+'">'+options.map(([v,l])=>'<option value="'+v+'"'+(v===String(value)?' selected':'')+'>'+l+'</option>').join('')+'</select><small>'+hint+'</small></label>'
 ui.sheet({title:'Review settings',actions:[{label:'Done',primary:true}],content:body=>{
  body.innerHTML=pick('timing','Timing',[['memory','Memory timing'],['classic','Classic timing']],timing(),'Memory asks again when recall nears your target. Classic multiplies the last interval by the card’s ease.')+
   '<div class="f08-explain">'+timingNote()+'</div>'+
   num('target','Target recall, %','Memory timing only. A higher target means more reviews.',Math.round(opt('target')*100),80,95)+
   num('newPerDay','New cards a day','0 means no limit.',opt('newPerDay'),0,500)+
   num('dailyMin','Review minutes a day','Used to spread exam reviews and to suggest catching up. 0 means no limit.',opt('dailyMin'),0,600)+
   pick('examFit','Exam timing',[['true','Move reviews before a linked exam'],['false','Off']],opt('examFit'))+
   pick('order','Run order',[['exam','Exam cards first'],['due','Due order']],opt('order'))+
   pick('addTime','Study time',[['true','Add review time to study time'],['false','Do not add it']],opt('addTime'))+
   '<p class="fx-note">Review log: '+plural(log().rows.length,'rating')+'. It is part of your backup.</p>'
  body.addEventListener('change',e=>{
   const{name,value}=e.target
   const input=e.target
   if(input.type==='number'&&(value===''||+value<+input.min||+value>+input.max)){showToast('Use a number from '+input.min+' to '+input.max,'warning');input.value=name==='target'?Math.round(opt(name)*100):opt(name);return}
   const next=name==='target'?+value/100:input.type==='number'?+value:value==='true'?true:value==='false'?false:value
   if(!setOption(name,next)){input.value=name==='target'?Math.round(opt(name)*100):name==='timing'?timing():opt(name);return}
   body.querySelector('.f08-explain').innerHTML=timingNote()
  })
 }})
}
const settingText=(name,v)=>({
 timing:()=>'Card timing is now '+(v==='memory'?'Memory':'Classic'),
 target:()=>'Target recall is now '+Math.round(v*100)+'%',
 newPerDay:()=>v?'New cards a day: '+v:'New cards a day: no limit',
 dailyMin:()=>v?'Review minutes a day: '+v:'Review minutes a day: no limit',
 examFit:()=>v?'Reviews move before a linked exam':'Reviews no longer move before exams',
 order:()=>'Run order: '+(v==='exam'?'exam cards first':'due order'),
 addTime:()=>v?'Review time is added to study time':'Review time is no longer added to study time'
})[name]()
function setOption(name,value,label=settingText(name,value)){
 /** @type {any} */
 const options={}
 const u=S.undo.run(label,()=>{
  S.settings.set('cards.'+name,value)
  if(name==='timing')S.settings.set('cards.offered',true)
  const n=fitAll(srs()).changed
  if(n)saveCards()
  if(n)options.message=label+'. '+plural(n,'review date')+' changed.'
 },options)
 if(u.problem)window.v7Reload()
 queueDraw()
 return!u.problem
}
function linkMenu(button,code){
 const idx=linkIndex(),now=(idx.decks[deckKey(code)]||[])[0]?.exam
 const list=comingExams().sort((a,b)=>Number(deckKey(b.subject)===deckKey(code))-Number(deckKey(a.subject)===deckKey(code)))
 ui.menu(button,[...list.map(x=>({label:(String(now?.id)===String(x.id)?'✓ ':'')+examName(x)+' · '+ui.date(x.date),detail:(r=>opt('examFit')?r.moved?'Moves '+plural(r.moved,'review')+' earlier'+(r.overMin?', over your limit by '+r.overMin+' min':''):'No reviews move':'Exam timing is off')(previewLink(code,x)),run:()=>linkDeck(code,x)})),
  now&&{label:'No exam',run:()=>linkDeck(code,null)}],'Exam for '+code+' cards')
}
function topicMenu(anchor,ids){
 const code=find(ids[0])?.code,topics=code?topicsFor(code):[]
 ui.menu(anchor,[...topics.map(t=>({label:t.name,detail:examName(t.exam),run:()=>setTopic(ids,t.id)})),
  {label:topics.length?'No topic':'No coming exam has topics for '+code,disabled:!topics.length,run:()=>setTopic(ids,'')}],'Topic')
}
async function bulk(kind,button){
 const ids=[...view.selected],hits=ids.map(id=>find(id)).filter(Boolean)
 const done=()=>{view.selected.clear();render()}
 if(kind==='all'){for(const e of matching(entries().filter(e=>e.code===view.open)))view.selected.add(e.id);return render()}
 if(kind==='move')return deckMenu(button,ids,()=>{view.selected.clear();queueDraw()})
 if(kind==='topic')return topicMenu(button,ids)
 if(kind==='delete'){
  const first=hits.slice(0,3).map(e=>nameOf(e.card)),more=hits.length-first.length
  if(!await ui.confirm({title:'Delete '+(hits.length===1?'1 card in '+hits[0].code:naming(hits))+'?',body:first.join(', ')+(more?' and '+more+' more':'')+'. '+(hits.length===1?'Its':'Their')+' review progress goes too. You can undo this.',action:'Delete',danger:true}))return
  if(deleteCards(ids)){view.selected.clear();queueDraw()}
  return
 }
 let saved=true
 if(kind==='suspend'){const on=hits.some(e=>!e.card.suspended);saved=each(ids,who=>who+(on?' suspended':' resumed'),c=>suspend(c,on))}
 if(kind==='reset')saved=each(ids,who=>'Progress reset for '+who,reset)
 if(!saved)return
 done()
 // The action that ran is off without a selection, so focus stays in its toolbar.
 host().querySelector('[data-bulk=all]')?.focus()
}
function wire(el){
 el.addEventListener('input',e=>{
  const{name,value}=e.target
  if(name==='front'||name==='back'){
   view[name]=value
   if(view.problem[name]&&value.trim()){delete view.problem[name];e.target.removeAttribute('aria-invalid');e.target.nextElementSibling.textContent=''}
  }
  if(name==='search'){view.query=value;view.limit=60;render()}
 })
 el.addEventListener('change',e=>{
  const t=e.target
  if(t.name==='deck'){view.deck=t.value;view.topic='';render()}
  if(t.name==='topic')view.topic=t.value
  if(t.dataset.fit){const rest=(opt('skipExams')||[]).filter(x=>x!==t.dataset.fit);setOption('skipExams',t.checked?rest:[...rest,t.dataset.fit],'Reviews '+(t.checked?'':'no longer ')+'move before '+examName(exams.find(x=>String(x.id)===t.dataset.fit)))}
  if(t.dataset.select){t.checked?view.selected.add(t.dataset.select):view.selected.delete(t.dataset.select);render()}
 })
 el.addEventListener('submit',e=>{e.preventDefault();saveComposer()})
 el.addEventListener('keydown',e=>{
  const t=e.target
  if(t.closest('.st-inline'))return
  if(t.matches('.f08-composer textarea')){
   if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();saveComposer(t.name)}
   else if(e.key==='Escape')t.blur()
  }
  if(t.name==='search'&&e.key==='Escape'){view.query='';t.value='';render()}
 })
 el.addEventListener('click',e=>{
  const t=e.target.closest('button');if(!t||!el.contains(t))return
  const d=t.dataset
  if('review'in d)startRun(dueList(),{minutes:view.minutes})
  else if('len'in d){view.minutes=+d.len;render()}
  else if('ahead'in d)startRun(entries().filter(x=>!x.card.suspended&&x.card.due>Date.now()).sort((a,b)=>a.card.due-b.card.due).slice(0,20),{practice:true,title:'Review ahead'})
  else if('add'in d)saveComposer()
  else if('paste'in d)pasteSheet()
  else if('settings'in d)settingsSheet()
  else if('timing'in d)setOption('timing',d.timing)
  else if('spread'in d)catchUp(+d.spread)
  else if('respread'in d)ui.popover(t,(box,close)=>{
   box.innerHTML='<form class="f08-daysform"><label class="st-field"><span>Spread over how many days?</span><input type="number" min="2" max="60" value="'+d.respread+'" autofocus></label>'+K.button('Spread',{kind:'primary',attrs:{'data-go':true}})+'</form>'
   const go=()=>{const n=Math.round(+box.querySelector('input').value);if(n>=2&&n<=60&&catchUp(n))close()}
   box.querySelector('form').addEventListener('submit',x=>{x.preventDefault();go()})
   box.querySelector('[data-go]').addEventListener('click',go)
  },{label:'Change the spread'})
  else if('unspread'in d){S.undo.run('Catch-up suggestion hidden for today',()=>S.links.dismiss(loadKey(),{until:today()}));render()}
  else if('weak'in d)reviewExam(exams.find(x=>String(x.id)===d.weak))
  else if('deck'in d){view.open=view.open===d.deck?null:d.deck;view.query='';view.selecting=false;view.selected.clear();view.limit=60;render()}
  else if('link'in d)linkMenu(t,d.link)
  else if('deckrun'in d)startRun(dueList(d.deckrun),{title:d.deckrun+' review'})
  else if('addto'in d)openComposer(d.addto)
  else if('selecting'in d){view.selecting=!view.selecting;view.selected.clear();render()}
  else if('morecards'in d){view.limit+=60;render()}
  else if('bulk'in d)bulk(d.bulk,t)
  else if('now'in d)each([d.now],who=>who+' starts now',c=>setDue(c,Date.now()))
  else if('move'in d)deckMenu(t,[d.move])
  else if('editcard'in d)editCard(d.editcard)
  else if('unrate'in d)undoLast()
  else if('clearsearch'in d){view.query='';render();el.querySelector('[name=search]')?.focus()}
 })
}

// ---------- Shared surfaces ----------

// The notice of an edit in place names the card.
const told=(id,what)=>showToast(nameOf(find(id).card)+what,'success')
ui.editable('card',{
 front:{label:'Question',type:'textarea',rows:3,required:true,get:id=>find(id)?.card.front,set:(id,v)=>{keepTiming();find(id).card.front=v;saveCards();told(id,': question changed');queueDraw()}},
 back:{label:'Answer',type:'textarea',rows:4,required:true,get:id=>find(id)?.card.back,set:(id,v)=>{keepTiming();find(id).card.back=v;saveCards();told(id,': answer changed');queueDraw()}},
 deck:{label:'Deck',type:'select',get options(){return deckCodes()},get:id=>find(id)?.code,set:(id,v)=>{if(moveCards([String(id)],v))told(id,' moved to '+v)}}
})
S.actions.register('card',(_,id)=>{
 const e=find(id);if(!e)return[]
 const{card}=e,ids=[e.id],anchor=()=>moreButton(e.id)
 const postpone=n=>{const day=P.addDays(today(),n);each(ids,who=>who+' postponed to '+ui.date(day),c=>setDue(c,dayStart(day)))}
 return[
  {id:'f08-edit',label:'Edit card',run:()=>editCard(e.id)},
  {id:'f08-move',label:'Move to another deck',run:()=>anchor()?deckMenu(anchor(),ids):editCard(e.id)},
  {id:'f08-now',label:'Review now',run:()=>each(ids,who=>who+' is due now',c=>setDue(c,Date.now()))},
  {id:'f08-day',label:'Postpone 1 day',run:()=>postpone(1)},
  {id:'f08-week',label:'Postpone 1 week',run:()=>postpone(7)},
  {id:'f08-suspend',label:card.suspended?'Resume':'Suspend',run:()=>each(ids,who=>who+(card.suspended?' resumed':' suspended'),c=>suspend(c,!c.suspended))},
  {id:'f08-topic',label:'Set topic',run:()=>topicMenu(anchor()||document.activeElement,ids)},
  {id:'f08-fit',label:card.noFit?'Use exam timing':'Leave out of exam timing',run:()=>each(ids,who=>who+(card.noFit?' uses exam timing':' left out of exam timing'),c=>{if(c.noFit)delete c.noFit;else c.noFit=true})},
  {id:'f08-reset',label:'Reset progress',run:()=>each(ids,who=>'Progress reset for '+who,reset)},
  {id:'f08-delete',label:'Delete',danger:true,run:()=>deleteCards(ids)}]
})
S.facts.register('exam','cards',exam=>{
 if(!comingUp(exam))return[]
 const r=readiness(exam)
 return r.total?{text:readyText(r),tone:r.weak.length?'':'good',open:'feature:srs',why:'From your review history'}:[]
})
S.actions.register('exam',exam=>{
 const r=comingUp(exam)&&readiness(exam)
 return r&&r.weak.length?[{id:'f08-weak',label:'Review the other '+r.weak.length,run:()=>reviewExam(exam)}]:[]
})
const topicCards=id=>{const idx=linkIndex();return entries().filter(e=>(idx.cards[e.id]||[]).some(x=>String(x.topic)===String(id)))}
S.facts.register('topic','cards',t=>{
 const list=topicCards(t.id),due=list.filter(e=>isDue(e.card)).length
 return list.length?{text:plural(list.length,'card')+(due?', '+due+' due':''),open:'card:'+list[0].id}:[]
})
S.actions.register('topic',t=>{
 const exam=topicExam(t.id),subject=exam&&(S.subjects.get(exam.subjectId)||S.subjects.byCode(exam.subject)),list=topicCards(t.id)
 return[{id:'f08-add',label:'Add card',run:()=>openComposer(subject?.code||exam?.subject,String(t.id))},
  list.some(e=>isDue(e.card))&&{id:'f08-review',label:'Review cards',run:()=>startRun(ordered(list.filter(e=>isDue(e.card))),{title:t.name})}]
})
S.onOpen('srs',target=>{
 const hit=target.kind==='card'&&find(target.id)
 if(hit){Object.assign(view,{open:hit.code,query:'',limit:Infinity})}
 render()
})
const typed=text=>S.capture.read(/^\s*card\b/i.test(text)?text:'card '+text).find(r=>r.kind==='card')
function runTyped(text){
 const r=text&&typed(text)
 if(r&&!r.problem)return S.capture.commit(r)
 if(r)showToast(r.problem,'warning')
 openComposer()
}
S.commands.register({id:'f08-card',title:'Add a card',words:'card flashcard',args:'subject | question | answer',preview:text=>{const r=text&&typed(text);return r?r.problem||'Card: '+r.front:'Open the card composer'},run:runTyped})
S.commands.register({id:'f08-review',title:'Review due cards',words:'review flashcards srs',preview:()=>plural(dueList().length,'card')+' due',run:()=>startRun(dueList())})
// A typed card line also works in the command palette.
const paletteRender=window.renderCommands
window.renderCommands=query=>{
 const old=commandPaletteCommands.findIndex(c=>c.id==='f08-typed')
 if(old>=0)commandPaletteCommands.splice(old,1)
 const text=String(query).trim()
 if(/^card\s+\S/i.test(text))commandPaletteCommands.unshift({id:'f08-typed',title:text,desc:'Add this flashcard',icon:'+',group:'Flashcards',run:()=>runTyped(text)})
 return paletteRender(query)
}
S.keys.register({key:'r',scope:'srs',label:'Review due cards',run:()=>startRun(dueList(),{minutes:view.minutes})})
S.keys.register({key:'n',scope:'srs',label:'New card',run:focusFront})
for(const[key,label,fn]of[[' ','Show answer',flip],['1','Again',()=>rate(1)],['2','Hard',()=>rate(2)],['3','Good',()=>rate(3)],['4','Easy',()=>rate(4)],['z','Undo rating',undoRating],['e','Edit card',()=>{if(run?.current){run.editing=true;drawRun()}}]])
 S.keys.register({key,scope:'run',label,run:fn})

// ---------- Legacy names ----------

const api=/** @type {any} */(window)
// Every view that counts due cards uses this rule. due returns the cards, and count their number.
S.cards={isDue,due:(now=Date.now())=>entries().filter(e=>isDue(e.card,now)),count:(now=Date.now())=>S.cards.due(now).length}
api.f08={
 model,memory,classic,parseList,
 render:queueDraw,
 rate:(card,rating)=>schedule(card,rating+1),
 preview:card=>RATINGS.map((name,i)=>name+' · '+schedule(structuredClone(card),i+1).interval+'d'),
 openDeck,openComposer,
 add:(code,front,back)=>{const id=addCard(code,front,back);if(id)render();return!!id},
 save:code=>{view.deck=code;saveComposer()},
 remove:(code,id)=>removeCards([String(id)]),
 reviewDeck:code=>startRun(dueList(code),{title:code+' review'}),
 reviewQueue:()=>startRun(dueList()),
 drawRun:()=>{if(run?.current)drawRun()},
 flip,
 answer:rating=>rate(rating+1),
 close:()=>run?.sheet.close(),
 dueCount:()=>S.cards.count()
}
window.addDeskCard=()=>openComposer()

// ---------- Startup ----------

S.places[LOG]=(v,map)=>({...v,rows:(v.rows||[]).map(r=>r.subject&&map(r.subject)!==r.subject?{...r,subject:map(r.subject)}:r)})
wire(host())
// A run left open by a closed page is ended from its stored ratings.
for(const r of log().runs)if(!r.end)endRun(r.id)
syncFit()

// The app's settings reload merges over memory, so a key removed by undo has to be removed here.
S.on(['settings_v4'],()=>{const stored=S.read('settings_v4',null);if(stored&&!stored.cards)delete settings.cards})
S.on(['exams_v1','study_links_v1','settings_v4'],syncFit)
S.on([SRS,LOG,'exams_v1','study_links_v1','settings_v4','study_subjects_v1','study_sessions_v1'],queueDraw)
let seen=''
S.tick(()=>{
 const now=today()+'|'+api.f08.dueCount()
 if(now!==seen){if(seen.split('|')[0]&&seen.split('|')[0]!==today())syncFit();seen=now;queueDraw()}
})
document.addEventListener('studyview',e=>{if(/** @type {CustomEvent} */(e).detail==='srs')queueDraw()})
render()
})()
