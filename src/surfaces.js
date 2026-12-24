// Dialogs, sheets, menus, inline editing, navigation and search shared by every feature.
;(()=>{
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const make=(tag,cls,html='')=>{const el=document.createElement(tag);if(cls)el.className=cls;el.innerHTML=html;return el}
// A pointer press just before a surface opens means its first focus needs no ring.
let pressed=0
addEventListener('pointerdown',()=>{pressed=Date.now()},true)
const calm=el=>el.focus({preventScroll:true,focusVisible:Date.now()-pressed>800})
/** @type {any} */
const ui=Study.ui={esc}
const plural=(n,word,many=word+'s')=>n+' '+(n===1?word:many)
ui.plural=plural
// Search compares text without case or accents, so resume finds résumé.
ui.fold=text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
ui.hours=sec=>{const m=Math.round(sec/60);return sec>0&&!m?'under 1m':m<60?m+'m':Math.floor(m/60)+'h'+(m%60?' '+m%60+'m':'')}
/** @type {Map<string,Intl.DateTimeFormat>} */
const dateFormats=new Map()
/** @param {string} key @param {Intl.DateTimeFormatOptions} [options] */
ui.date=(key,options={weekday:'short',day:'numeric',month:'short'})=>{
 const date=Study.parseDay(key);if(isNaN(date.getTime()))return date.toLocaleDateString(undefined,options)
 // Making a formatter is slow, so each kind is kept. The offset covers a change of time zone while the page is open.
 const kind=JSON.stringify(options)+date.getTimezoneOffset(),kept=dateFormats.get(kind)||new Intl.DateTimeFormat(undefined,options)
 dateFormats.set(kind,kept);return kept.format(date)
}

// Sections with times on them are drawn again when they were built in an earlier minute.
ui.minute=()=>Math.floor(Date.now()/6e4)
// Builds sections that are not on screen while the page rests, one at a time, so a tap finds them ready.
const later=[]
const rest=()=>{if(!later.length)return;const next=()=>{const fn=later.shift();try{fn?.()}catch(error){console.warn('[Study] a section was not prepared',error)}rest()};window.requestIdleCallback?window.requestIdleCallback(next,{timeout:4000}):setTimeout(next,120)}
/** @param {()=>void} fn */
ui.prepare=fn=>{later.push(fn);if(later.length===1&&document.readyState==='complete')rest()}
// The first layout of a section is the slowest, because its text is measured then.
/** @param {HTMLElement|null} el */
ui.prepareLayout=el=>ui.prepare(()=>{
 const section=/** @type {HTMLElement|null} */(el?.closest('.section'));if(!section||section.classList.contains('v8-show'))return
 const style=section.getAttribute('style')
 section.style.setProperty('display','block','important');void section.offsetHeight
 if(style===null)section.removeAttribute('style');else section.setAttribute('style',style)
})
addEventListener('load',()=>setTimeout(rest,300))
ui.daysTo=key=>Math.round((Study.parseDay(key).getTime()-Study.parseDay(localDate()).getTime())/864e5)
ui.due=key=>{const n=ui.daysTo(key);return n===0?'today':n===1?'tomorrow':n===-1?'yesterday':n<0?-n+' days ago':n<7?ui.date(key,{weekday:'long'}):ui.date(key,{day:'numeric',month:'short'})}

// Speaks a short message to a screen reader without showing it.
const voice=make('div','st-say');voice.setAttribute('role','status');voice.setAttribute('aria-live','polite');document.body.append(voice)
// An open dialog makes the page behind it silent, so the message speaks from the dialog.
const topmost=()=>[...document.querySelectorAll('dialog[open]')].pop()||document.body
ui.say=text=>{
 const at=topmost()
 if(voice.parentNode!==at)at.append(voice)
 voice.textContent='';setTimeout(()=>{voice.textContent=text},60)
}

// ---------- Dialog and sheet ----------

let serial=0
// A closing surface leaves at once (focus, checks and keys see it gone); an inert, unnamed copy fades out in its place.
const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.matches('.reduce-motion,.reduced-motion')
const clearGhosts=()=>{for(const g of document.querySelectorAll('.st-ghost'))g.remove()}
function ghost(el,cls,veil){
 if(still()||!el.isConnected)return
 const r=el.getBoundingClientRect()
 if(!r.width||!r.height)return
 const g=document.createElement('div')
 g.className=cls+' st-ghost'
 // A page inside the surface would load again in the copy.
 for(const f of el.querySelectorAll('iframe'))f.remove()
 g.innerHTML=el.innerHTML
 const from=el.querySelectorAll('input,select,textarea'),to=g.querySelectorAll('input,select,textarea')
 from.forEach((f,i)=>{const t=/** @type {HTMLInputElement} */(to[i]),v=/** @type {HTMLInputElement} */(f);if(!t)return;if(v.type==='checkbox'||v.type==='radio')t.checked=v.checked;else t.value=v.value})
 for(const n of g.querySelectorAll('[id],[name],[for]')){n.removeAttribute('id');n.removeAttribute('name');n.removeAttribute('for')}
 g.setAttribute('aria-hidden','true');g.inert=true
 const box={inset:'auto',position:'fixed',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px','max-height':'none',margin:'0',transform:'none','pointer-events':'none','z-index':'2147483001'}
 for(const k in box)g.style.setProperty(k,box[k],'important')
 const parts=[g]
 if(veil){const v=document.createElement('div');v.className='st-ghost st-veil';v.setAttribute('aria-hidden','true');parts.unshift(v)}
 document.body.append(...parts)
 setTimeout(()=>{for(const n of parts)n.remove()},170)
}
ui.sheet=({title,content,actions=[],kind='sheet',onClose,label})=>{
 clearGhosts()
 const opener=document.activeElement,id='st-'+(++serial)
 const el=/** @type {HTMLDialogElement} */(make('dialog','st-dialog st-'+kind))
 el.setAttribute('aria-labelledby',id)
 el.innerHTML='<header><h2 id="'+id+'">'+esc(title||label)+'</h2><button type="button" class="st-close" aria-label="Close">'+(icon('x')||'×')+'</button></header><div class="st-body"></div><footer></footer>'
 const body=/** @type {HTMLElement} */(el.querySelector('.st-body')),footer=el.querySelector('footer')
 let closed=false
 const close=value=>{
  if(closed)return
  if(editing&&el.contains(editing.input))editing.commit()
  closed=true
  const toasts=el.querySelector('#toastContainer'),under=[...document.querySelectorAll('dialog[open]')].filter(d=>d!==el).pop()||document.body
  if(toasts)under.append(toasts)
  ghost(el,el.className.split(/\s+/).filter(c=>/^st-(dialog|sheet|wide|panel|confirm|ask)$/.test(c)).join(' '),true)
  el.close();el.remove()
  onClose?.(value)
  if(opener instanceof HTMLElement&&opener.isConnected)opener.focus({preventScroll:true})
 }
 const api={el,body,close,setActions}
 function setActions(list){
  footer.replaceChildren(...list.map(a=>{
   const b=make('button','st-btn'+(a.primary?' primary':'')+(a.danger?' danger':''),esc(a.label))
   b.type='button'
   b.onclick=()=>a.run?a.run(api):close(a.value)
   return b
  }))
  footer.hidden=!list.length
 }
 setActions(actions)
 el.querySelector('.st-close').addEventListener('click',()=>close())
 el.addEventListener('cancel',e=>{e.preventDefault();close()})
 // The press itself would move focus to the page after the opener has it back.
 el.addEventListener('mousedown',e=>{if(e.target===el){e.preventDefault();close()}})
 document.body.append(el)
 if(typeof content==='string')body.innerHTML=content
 else content?.(body,api)
 el.showModal()
 // A body that scrolls without a control in it still scrolls by keyboard.
 if(body.scrollHeight>body.clientHeight&&!body.querySelector('a,button,input,select,textarea,[tabindex]')){body.tabIndex=0;body.setAttribute('role','region');body.setAttribute('aria-labelledby',id)}
 // Undo notices stay reachable above an open dialog.
 const toasts=document.getElementById('toastContainer')
 if(toasts)el.append(toasts)
 const first=el.querySelector('[autofocus],.st-body :is(input,select,textarea,button)')
 if(first instanceof HTMLElement)calm(first)
 return api
}
ui.confirm=({title,body='',action='Continue',cancel='Cancel',danger=false})=>new Promise(resolve=>{
 const sheet=ui.sheet({title,kind:'ask',content:'<p>'+esc(body)+'</p>',onClose:v=>resolve(v===true),
  actions:[{label:cancel,value:false},{label:action,value:true,primary:!danger,danger}]})
 calm(sheet.el.querySelector('footer button'))
})
const NEW='__new'
ui.subjectOptions=(selected='',{other=true,any='',add=true}={})=>{
 const list=Study.subjects.list(),known=list.some(x=>x.code===selected)
 return(any?'<option value="">'+esc(any)+'</option>':'')+list.map(x=>'<option value="'+esc(x.code)+'"'+(x.code===selected?' selected':'')+'>'+esc(x.code)+(x.name?' · '+esc(x.name):'')+'</option>').join('')+
  (selected&&selected!=='Other'&&!known?'<option selected value="'+esc(selected)+'">'+esc(selected)+'</option>':'')+
  (other?'<option value="Other"'+(selected==='Other'?' selected':'')+'>Other</option>':'')+(add?'<option value="'+NEW+'">Add subject…</option>':'')
}
document.addEventListener('focusin',e=>{if(e.target instanceof HTMLSelectElement&&e.target.value!==NEW)e.target.dataset.was=e.target.value})
document.addEventListener('change',async e=>{
 const select=e.target
 if(!(select instanceof HTMLSelectElement)||select.value!==NEW)return
 e.stopImmediatePropagation()
 const was=select.dataset.was||''
 select.value=was
 const subject=await ui.addSubject()
 if(!subject)return
 select.innerHTML=ui.subjectOptions(subject.code)
 select.value=subject.code
 select.dispatchEvent(new Event('change',{bubbles:true}))
},true)
ui.addSubject=async(code='')=>{
 // "BIO150: Biology" holds a code and a name.
 const parts=x=>Study.setup?.readSubject?.(x)||{code:x},own=parts(code)
 const v=await ui.form({title:'Add subject',action:'Add subject',fields:[
  {name:'code',label:'Course code',value:own.code,required:true,placeholder:'CSE205',validate:x=>Study.subjects.problem(parts(x).code)},
  {name:'name',label:'Course name',value:own.name||'',placeholder:'Optional'},
  {name:'weeklyHours',label:'Weekly study target in hours',type:'number',min:0,max:60,step:.5,value:4}]})
 if(!v)return null
 const typed=parts(v.code)
 return Study.subjects.add({...v,code:typed.code,name:v.name||typed.name||'',...(typed.credits!=null&&{credits:typed.credits}),weeklyHours:+v.weeklyHours||0}).subject
}
const control=(f,id)=>{
 const attrs=['min','max','step','placeholder','maxlength','inputmode'].filter(k=>f[k]!=null).map(k=>k+'="'+esc(f[k])+'"').join(' ')
 const base='id="'+id+'" name="'+esc(f.name)+'" '+attrs+(f.required?' required':'')
 if(f.type==='select')return'<select '+base+'>'+f.options.map(o=>{const[v,l]=Array.isArray(o)?o:[o,o];return'<option value="'+esc(v)+'"'+(String(v)===String(f.value??'')?' selected':'')+'>'+esc(l)+'</option>'}).join('')+'</select>'
 if(f.type==='subject')return'<select '+base+'>'+ui.subjectOptions(f.value,f)+'</select>'
 if(f.type==='textarea')return'<textarea '+base+' rows="'+(f.rows||4)+'">'+esc(f.value)+'</textarea>'
 if(f.type==='checkbox')return'<input type="checkbox" '+base+(f.value?' checked':'')+'>'
 return'<input type="'+(f.type||'text')+'" '+base+' value="'+esc(f.value)+'">'
}
ui.form=({title,body='',fields,action='Save',danger=false,extra,validate})=>new Promise(resolve=>{
 const prefix='sf'+(++serial)+'-'
 const read=form=>Object.fromEntries(fields.map(f=>{const c=form.elements[f.name];return[f.name,f.type==='checkbox'?c.checked:c.value.trim()]}))
 const submit=()=>{
  const form=sheet.body.querySelector('form'),values=read(form)
  let bad
  for(const f of fields){
   const c=form.elements[f.name],v=values[f.name]
   const problem=f.required&&!v?'Enter '+f.label.toLowerCase():v!==''&&f.type==='number'&&(!Number.isFinite(+v)||f.min!=null&&+v<f.min||f.max!=null&&+v>f.max)?'Use a number'+(f.min!=null&&f.max!=null?' from '+f.min+' to '+f.max:''):f.validate?.(v,values)||''
   form.querySelector('#'+prefix+f.name+'-e').textContent=problem
   c.setAttribute('aria-invalid',String(!!problem))
   if(problem)bad??=c
  }
  const whole=!bad&&validate?.(values)
  form.querySelector('.st-formError').textContent=whole||''
  if(bad)bad.focus()
  else if(!whole)sheet.close(values)
 }
 const sheet=ui.sheet({title,kind:'ask',onClose:v=>resolve(v||null),
  content:'<form novalidate>'+(body?'<p>'+esc(body)+'</p>':'')+fields.map(f=>'<div class="st-field'+(f.type==='checkbox'?' check':'')+'"><label for="'+prefix+f.name+'">'+esc(f.label)+'</label>'+control(f,prefix+f.name)+(f.hint?'<small>'+esc(f.hint)+'</small>':'')+'<small class="st-error" role="alert" id="'+prefix+f.name+'-e"></small></div>').join('')+'<p class="st-formError st-error" role="alert"></p></form>',
  actions:[...(extra?[{label:extra.label,danger:extra.danger,run:s=>{s.close();extra.run()}}]:[]),{label:'Cancel'},{label:action,primary:!danger,danger,run:submit}]})
 sheet.body.querySelector('form').addEventListener('submit',e=>{e.preventDefault();submit()})
 sheet.body.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target instanceof HTMLInputElement){e.preventDefault();submit()}})
 for(const f of fields)sheet.body.querySelector('#'+prefix+f.name).setAttribute('aria-describedby',prefix+f.name+'-e')
})

// ---------- Popover and menu ----------

let popover
ui.closePopover=()=>popover?.close()
ui.popover=(anchor,content,{label='Options'}={})=>{
 popover?.close()
 clearGhosts()
 const el=make('div','st-popover')
 el.setAttribute('role','dialog');el.setAttribute('aria-label',label)
 const away=e=>{if(!el.contains(e.target)&&!anchor.contains(e.target))close(false)}
 const keys=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close()}}
 const close=(refocus=true)=>{
  if(popover?.el!==el)return
  popover=null
  // What was typed in the popover is kept, as it is when focus moves on.
  if(editing&&el.contains(editing.input))editing.commit()
  removeEventListener('pointerdown',away,true);removeEventListener('keydown',keys,true)
  removeEventListener('scroll',place,true);removeEventListener('resize',place)
  ghost(el,el.className.replace(/\bst-popover\b/,'st-pop-ghost'))
  el.remove()
  if(refocus&&anchor.isConnected)anchor.focus({preventScroll:true})
 }
 popover={el,close}
 ;(anchor.closest('dialog')||document.body).append(el)
 content(el,close)
 // Stays beside its control while the page scrolls, and closes once the control leaves the screen.
 function place(){
  if(!anchor.isConnected)return close(false)
  const a=anchor.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight,vh=visualViewport?.height||innerHeight
  if(a.bottom<0||a.top>vh)return close(false)
  const base=anchor.closest('dialog')?.getBoundingClientRect()||{left:0,top:0}
  const above=a.bottom+6+h>vh-8&&a.top-h-6>8,top=above?a.top-h-6:Math.min(a.bottom+6,Math.max(8,vh-h-8))
  el.classList.toggle('st-above',above)
  el.style.left=Math.max(8,Math.min(a.left,innerWidth-w-8))-base.left+'px'
  el.style.top=top-base.top+'px'
  el.style.transformOrigin=(above?'bottom':'top')+' left'
 }
 // A control outside the view comes into it first, so its popover does not close at once.
 const at=anchor.getBoundingClientRect()
 if(at.bottom<0||at.top>(visualViewport?.height||innerHeight))anchor.scrollIntoView({block:'nearest',behavior:'instant'})
 addEventListener('pointerdown',away,true);addEventListener('keydown',keys,true)
 place()
 if(popover?.el!==el){removeEventListener('pointerdown',away,true);removeEventListener('keydown',keys,true);return{el,close}}
 // Closes once focus moves on to something outside it and its control.
 el.addEventListener('focusout',e=>{const t=e.relatedTarget;if(t instanceof Node&&!el.contains(t)&&!anchor.contains(t))close(false)})
 addEventListener('scroll',place,{capture:true,passive:true});addEventListener('resize',place)
 const first=el.querySelector('[autofocus],input,select,button')
 if(first instanceof HTMLElement)first.focus({preventScroll:true})
 return{el,close}
}
ui.menu=(anchor,items,label='Actions')=>ui.popover(anchor,(el,close)=>{
 el.classList.add('st-menu');el.setAttribute('role','menu')
 for(const item of items.filter(Boolean)){
  const b=make('button',item.danger?'danger':'',esc(item.label)+(item.detail?'<small>'+esc(item.detail)+'</small>':''))
  b.type='button';b.setAttribute('role','menuitem');b.disabled=!!item.disabled
  b.onclick=()=>{close();item.run()}
  el.append(b)
 }
 el.addEventListener('keydown',e=>{
  const list=/** @type {HTMLElement[]} */([...el.querySelectorAll('button:not(:disabled)')]),i=list.findIndex(x=>x===document.activeElement)
  const to={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:list.length-1}[e.key]
  if(to===undefined)return
  e.preventDefault();list.at(to%list.length).focus()
 })
},{label})

// ---------- Inline editing ----------

// Markup: <button data-edit="exam:12:date">. The feature registers the fields of each kind.
const editors={}
ui.editable=(kind,fields)=>{editors[kind]={...editors[kind],...fields}}
let editing
const split=key=>{const[kind,...rest]=key.split(':'),field=rest.pop();return{kind,id:rest.join(':'),field}}
ui.edit=(target,draft)=>{
 const key=target.dataset.edit,{kind,id,field}=split(key),spec=editors[kind]?.[field]
 if(!spec||editing?.key===key&&editing.input.isConnected)return
 if(editing?.commit()===null)return
 const value=spec.get(id)
 const wrap=make('span','st-inline',control({...spec,name:field,value:draft??value},'st-edit'))
 const input=/** @type {HTMLInputElement} */(wrap.firstElementChild)
 input.setAttribute('aria-label',spec.label)
 const error=make('small','st-error');error.id='st-edit-error';error.setAttribute('role','alert');wrap.append(error)
 const state={key,input,done:false,commit,draft:()=>input.value}
 function finish(refocus){
  state.done=true
  if(editing===state)editing=null
  wrap.replaceWith(target)
  const fresh=document.querySelector('[data-edit="'+CSS.escape(key)+'"]')
  if(refocus&&fresh instanceof HTMLElement)fresh.focus({preventScroll:true})
 }
 function commit(refocus=false){
  if(state.done)return true
  const next=input.type==='checkbox'?input.checked:input.value.trim()
  if(String(next)===String(value??'')){finish(refocus);return true}
  const problem=spec.required&&!next?'Enter '+spec.label.toLowerCase():next!==''&&spec.type==='number'&&(!Number.isFinite(+next)||spec.min!=null&&+next<spec.min||spec.max!=null&&+next>spec.max)?'Use '+(spec.min??'any number')+(spec.max!=null?' to '+spec.max:' or more'):spec.validate?.(next,id)
  if(problem){error.textContent=problem;input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby',error.id);if(refocus)input.focus();return false}
  const rec=Study.records?.[kind],row=rec?.title&&rec.list?.().find(x=>String(x.id)===id),named=row?rec.title(row):''
  finish(false)
  const saved=Study.undo.run(spec.label+' changed'+(named?' for '+named:''),()=>spec.set(id,spec.type==='number'?(next===''?null:+next):next),{toast:spec.toast})
  // A refused save opens the field again with the text.
  if(saved.problem){const again=document.querySelector('[data-edit="'+CSS.escape(key)+'"]');if(again)ui.edit(again,next);return null}
  if(refocus)setTimeout(()=>{const el=document.querySelector('[data-edit="'+CSS.escape(key)+'"]');if(el instanceof HTMLElement)el.focus({preventScroll:true})})
  return true
 }
 // Typing in a list moves through its options, so only a pointer choice saves at once.
 let typed=false
 input.addEventListener('pointerdown',()=>{typed=false})
 // A row of an open menu holds the focus, so the next change is a choice.
 input.addEventListener('focusin',e=>{if(e.target!==input)typed=false})
 input.addEventListener('keydown',e=>{
  e.stopPropagation();typed=true
  if(e.key==='Escape'){e.preventDefault();finish(true)}
  else if(e.key==='Enter'&&(input.tagName!=='TEXTAREA'||e.metaKey||e.ctrlKey)){e.preventDefault();commit(true)}
 })
 input.addEventListener('blur',()=>setTimeout(()=>{if(!state.done&&input.isConnected&&!input.contains(document.activeElement)&&!document.querySelector('dialog[open].st-ask')&&!commit())finish(false)}))
 if(input.tagName==='SELECT')input.addEventListener('change',()=>{if(!typed)commit(true)})
 target.replaceWith(wrap)
 editing=state
 input.focus()
 if(draft===undefined&&/text|number/.test(input.type))input.select()
}
// A redraw can replace the row being edited. The field reopens with the typed text.
new MutationObserver(()=>{
 if(!editing||editing.done||editing.input.isConnected)return
 const{key}=editing,draft=editing.draft()
 editing.done=true;editing=null
 const target=document.querySelector('[data-edit="'+CSS.escape(key)+'"]')
 if(target)ui.edit(target,draft)
}).observe(document.body,{childList:true,subtree:true})
document.addEventListener('click',e=>{
 const target=e.target instanceof Element&&e.target.closest('[data-edit]')
 if(target){e.preventDefault();e.stopPropagation();ui.edit(target)}
},true)

// ---------- Records ----------

const S=Study
const code=name=>String(name??'').split(':')[0].trim()
S.records={
 subject:{label:'Subject',feature:'settings',list:()=>S.subjects.list({archived:true}),title:x=>x.code+(x.name?' · '+x.name:''),subject:x=>x.code,detail:x=>(x.weeklyHours||0)+'h a week'},
 task:{label:'Task',feature:'todos',list:()=>todos,title:x=>x.task,subject:x=>x.subject,date:x=>x.dueDate,detail:x=>x.completed?'Done':x.dueDate?'Due '+ui.due(x.dueDate):'Open'},
 exam:{label:'Exam',feature:'exams',list:()=>exams,title:x=>{const s=String(x.subject||'').trim(),n=String(x.name||x.kind||'').trim();return s&&(n.toLowerCase()===s.toLowerCase()||n.toLowerCase().startsWith(s.toLowerCase()+' '))?n:[s,n].filter(Boolean).join(' ')},subject:x=>x.subject,date:x=>x.date,detail:x=>x.date?ui.due(x.date):'No date'},
 deadline:{label:'Deadline',feature:'analytics',list:()=>window.v7?.deadlines||[],title:x=>x.label,subject:x=>x.subject,date:x=>x.date,detail:x=>x.date?ui.due(x.date):''},
 note:{label:'Note',feature:'logs',list:()=>quickNotes,title:x=>x.text,subject:x=>x.subject,detail:()=>'Note'},
 card:{label:'Card',feature:'srs',list:()=>Object.entries(window.v7?.srs||{}).flatMap(([subject,deck])=>Object.values(deck).map(x=>({...x,subject}))),title:x=>x.front,subject:x=>x.subject,detail:x=>x.back},
 course:{label:'Attendance',feature:'attendance',list:()=>attendanceState.subjects||[],title:x=>x.name,subject:x=>code(x.name),detail:x=>{const n=S.attendance?.numbers?.(x.id)??S.attendance?.numbers?.(x),p=n?.percent;return(x.archived?'Archived. ':'')+(n?Number.isFinite(p)&&n.held?p.toFixed(1)+'% attended':'No classes yet':x.currentTotal?Math.round(x.currentPresent/x.currentTotal*100)+'% attended':'No classes yet')}},
 mark:{label:'Marks',feature:'marks',list:()=>(marksState.semesters||[]).flatMap(t=>(t.subjects||[]).map(x=>({...x,term:t.name}))),title:x=>x.name,subject:x=>code(x.name),detail:x=>x.term},
 topic:{label:'Topic',feature:'exams',list:()=>exams.flatMap(x=>(x.topics||[]).map(t=>({...t,examId:x.id,examSubject:x.subject,examDate:x.date}))),title:x=>x.name,subject:x=>x.examSubject,date:x=>x.examDate,detail:x=>x.done?'Done':'To study'},
 term:{label:'Term',feature:'marks',list:()=>marksState.semesters||[],title:x=>x.name,subject:()=>'',detail:x=>plural((x.subjects||[]).length,'course')},
 session:{label:'Session',feature:'logs',list:()=>S.sessions.list(),title:x=>x.subject+' · '+ui.hours(x.durationSec),subject:x=>x.subject,date:x=>S.sessions.day(x),detail:x=>ui.date(S.sessions.day(x))}
}
S.record=(kind,id)=>S.records[kind]?.list().find(x=>String(x.id)===String(id))||null

// ---------- Opening a record ----------

const openers={},trail=[]
S.onOpen=(feature,fn)=>{openers[feature]=fn}
const place=()=>({sub:document.body.dataset.activeSub||'today',top:scrollY})
S.open=target=>{
 const type=S.records[target.kind],feature=target.feature||type?.feature||'today'
 const record=target.kind&&target.id!=null?S.record(target.kind,target.id):null
 const from=place()
 if(from.sub!==feature){trail.push(from);if(trail.length>20)trail.shift()}
 v8.visit=feature
 jump(feature)
 showBack()
 if(target.kind&&target.id!=null&&!record){showToast('This item was removed','info');return false}
 openers[feature]?.({...target,record})
 const find=()=>document.querySelector('.v8-show [data-ref="'+CSS.escape(target.kind+':'+target.id)+'"]')
 if(record)requestAnimationFrame(()=>{
  const el=find()
  if(!(el instanceof HTMLElement))return
  el.scrollIntoView({block:'center',behavior:studyReduced()?'auto':'smooth'})
  if(!el.matches('button,a,input,[tabindex]'))el.tabIndex=-1
  el.focus({preventScroll:true})
  el.classList.add('st-found')
  setTimeout(()=>el.classList.remove('st-found'),1600)
 })
 return true
}
const names={today:'Today',schedule:'Schedule',todos:'Tasks',timer:'Timer',exams:'Exams',attendance:'Attendance',marks:'Marks',srs:'Flashcards',analytics:'Analytics',logs:'Logs',settings:'Settings'}
S.featureName=id=>names[id]||id
const back=make('button','st-back');back.type='button';back.hidden=true
document.getElementById('main-content').prepend(back)
let arrived=''
function showBack(){
 const last=trail.at(-1)
 back.hidden=!last
 if(last)back.textContent='← Back to '+names[last.sub]
 arrived=document.body.dataset.activeSub
}
S.back=()=>{
 const last=trail.pop()
 if(!last)return false
 v8.visit=last.sub
 jump(last.sub)
 showBack()
 requestAnimationFrame(()=>scrollTo({top:last.top,behavior:'instant'}))
 return true
}
back.onclick=S.back
// Choosing another section by hand starts a new trail.
new MutationObserver(()=>{if(trail.length&&document.body.dataset.activeSub!==arrived){trail.length=0;back.hidden=true}}).observe(document.body,{attributes:true,attributeFilter:['data-active-sub']})
document.addEventListener('click',e=>{
 const el=e.target instanceof Element&&e.target.closest('[data-open]')
 if(!(el instanceof HTMLElement))return
 e.preventDefault()
 const[kind,...id]=el.dataset.open.split(':')
 el.closest('dialog.st-dialog')?.querySelector('.st-close')?.dispatchEvent(new Event('click'))
 S.open(kind==='feature'?{feature:id[0]}:{kind,id:id.join(':'),action:el.dataset.action})
})

// ---------- Links as chips ----------

/** @param {string} kind @param {string|number} id @param {{type?: string}} [options] */
S.links.chips=(kind,id,{type}={})=>S.links.for(kind,id,type).map(l=>{
 const record=S.record(l.other.kind,l.other.id)
 if(!record)return''
 const def=S.records[l.other.kind]
 return'<span class="st-chip"><button type="button" data-open="'+esc(l.other.kind+':'+l.other.id)+'"><small>'+esc(def.label)+'</small> '+esc(def.title(record))+'</button><button type="button" data-unlink="'+esc(l.id)+'" aria-label="Unlink '+esc(def.title(record))+'">×</button></span>'
}).join('')
document.addEventListener('click',e=>{
 const el=e.target instanceof Element&&e.target.closest('[data-unlink]')
 if(el instanceof HTMLElement){S.links.remove(el.dataset.unlink);S.refresh(['study_links_v1'])}
})

// ---------- Actions, facts and commands ----------

const actions={},facts={}
S.actions={
 register:(kind,fn)=>{(actions[kind]??=[]).push(fn)},
 for(kind,id){
  const record=S.record(kind,id)
  return record?(actions[kind]||[]).flatMap(fn=>fn(record,id)||[]).filter(Boolean):[]
 },
 menu:(anchor,kind,id)=>ui.menu(anchor,S.actions.for(kind,id))
}
// Markup: <button data-more="task:12">.
document.addEventListener('click',e=>{
 const el=e.target instanceof Element&&e.target.closest('[data-more]')
 if(!(el instanceof HTMLElement))return
 const[kind,...id]=el.dataset.more.split(':')
 S.actions.menu(el,kind,id.join(':'))
})
S.facts={
 register:(kind,name,fn)=>{(facts[kind]??={})[name]=fn},
 for(kind,id){
  const record=S.record(kind,id)
  return record?Object.values(facts[kind]||{}).flatMap(fn=>{try{return fn(record)||[]}catch(error){console.warn('[Study] fact failed',error);return[]}}):[]
 },
 html:(kind,id)=>S.facts.for(kind,id).map(f=>'<button type="button" class="st-fact '+esc(f.tone||'')+'"'+(f.open?' data-open="'+esc(f.open)+'"':'')+(f.why?' title="'+esc(f.why)+'"':'')+'>'+esc(f.text)+'</button>').join('')
}
const commands=new Map()
S.commands={register:c=>{commands.set(c.id,c)},list:()=>[...commands.values()],get:id=>commands.get(id)}

// ---------- Keys ----------

const keymap=new Map(),clashes=[]
const chord=e=>(e.ctrlKey||e.metaKey?'Mod+':'')+(e.altKey?'Alt+':'')+(e.shiftKey&&e.key.length>1?'Shift+':'')+(e.key.length===1?e.key.toLowerCase():e.key)
S.keys={
 clashes,
 register({key,scope='global',label,run,when}){
  const at=scope+' '+(key.length===1?key.toLowerCase():key)
  if(keymap.has(at)){clashes.push(at);console.error('[Study] key used twice',at);return}
  keymap.set(at,{key,scope,label,run,when})
 },
 list:()=>[...keymap.values()],
 // The run scope is open while a flashcard run is on screen.
 scopes:()=>[document.body.dataset.keyScope,document.body.classList.contains('focus-mode-active')&&'focus',document.body.dataset.activeSub,'global'].filter(Boolean)
}
document.addEventListener('keydown',e=>{
 const t=e.target
 if(e.defaultPrevented||!(t instanceof HTMLElement)||t.matches('input:not([type=checkbox],[type=radio]),textarea,select')||t.isContentEditable)return
 if(document.querySelector('dialog[open],.st-popover'))return
 const plainPress=['Enter',' '].includes(e.key)&&t.closest('button,a,summary,[role=button]')
 if(plainPress)return
 for(const scope of S.keys.scopes()){
  const hit=keymap.get(scope+' '+chord(e))
  if(!hit||hit.when&&!hit.when(e))continue
  e.preventDefault();e.stopImmediatePropagation()
  hit.run(e)
  return
 }
},true)

// ---------- Reordering ----------

// Rows carry data-id. A row can hold a [data-handle] to drag and a [data-move] menu button.
ui.reorder=(list,{onMove,axis='y'})=>{
 const items=()=>/** @type {HTMLElement[]} */([...list.children].filter(x=>x instanceof HTMLElement&&x.dataset.id))
 const move=(item,to)=>{
  const all=items(),from=all.indexOf(item),index=Math.max(0,Math.min(all.length-1,to))
  if(from===index)return
  const id=item.dataset.id
  onMove(id,index,from)
  ui.say('Position '+(index+1)+' of '+all.length)
  requestAnimationFrame(()=>{const el=list.querySelector('[data-id="'+CSS.escape(id)+'"]');(el?.querySelector('[data-handle]')||el)?.focus({preventScroll:true})})
 }
 list.addEventListener('keydown',e=>{
  if(!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key))return
  const item=e.target.closest('[data-id]')
  if(!item||item.parentElement!==list)return
  e.preventDefault();e.stopPropagation()
  move(item,items().indexOf(item)+(e.key==='ArrowUp'?-1:1))
 })
 list.addEventListener('click',e=>{
  const button=e.target.closest('[data-move]'),item=button?.closest('[data-id]')
  if(!item)return
  const i=items().indexOf(item),last=items().length-1
  ui.menu(button,[{label:'Move up',disabled:!i,run:()=>move(item,i-1)},{label:'Move down',disabled:i===last,run:()=>move(item,i+1)},{label:'Move to top',disabled:!i,run:()=>move(item,0)},{label:'Move to bottom',disabled:i===last,run:()=>move(item,last)}],'Move')
 })
 list.addEventListener('pointerdown',e=>{
  const handle=e.target.closest('[data-handle]'),item=handle?.closest('[data-id]')
  if(!item||e.button)return
  e.preventDefault()
  // Rows slide with transforms. Moving the element itself would end the pointer capture.
  const all=items(),from=all.indexOf(item),boxes=all.map(x=>x.getBoundingClientRect()),y=axis==='y'
  const lo=y?'top':'left',size=y?'height':'width',origin=y?e.clientY:e.clientX,scrolled=scrollY
  const step=boxes[from][size]+(all.length>1?Math.max(0,boxes[1][lo]-boxes[0][lo]-boxes[0][size]):0)
  let to=from
  handle.setPointerCapture(e.pointerId)
  item.classList.add('st-dragging')
  const shift=(el,by)=>{el.style.transform=by?'translate'+(y?'Y':'X')+'('+by+'px)':''}
  const drag=ev=>{
   const by=(y?ev.clientY:ev.clientX)-origin+(y?scrollY-scrolled:0),middle=boxes[from][lo]+boxes[from][size]/2+by
   to=boxes.filter((box,i)=>i!==from&&middle>box[lo]+box[size]/2).length
   all.forEach((x,i)=>shift(x,i===from?by:i>from&&i<=to?-step:i<from&&i>=to?step:0))
  }
  const end=ev=>{
   handle.removeEventListener('pointermove',drag);handle.removeEventListener('pointerup',end);handle.removeEventListener('pointercancel',end)
   item.classList.remove('st-dragging')
   all.forEach(x=>shift(x,0))
   if(ev.type==='pointerup')move(item,to)
  }
  handle.addEventListener('pointermove',drag);handle.addEventListener('pointerup',end);handle.addEventListener('pointercancel',end)
 })
}

// ---------- Search ----------

/** @param {string} query @param {{limit?: number, kinds?: string[]}} [options] */
S.search=(query,{limit=40,kinds}={})=>{
 const words=ui.fold(query).split(/\s+/).filter(Boolean)
 if(!words.length)return[]
 const hits=[]
 for(const[kind,def]of Object.entries(S.records)){
  if(kinds?!kinds.includes(kind):def.search===false)continue
  for(const x of def.list()){
   const title=String(def.title(x)??''),low=ui.fold(title)
   const all=ui.fold(title+' '+(def.subject(x)||'')+' '+(kind==='card'?x.back:'')+' '+(x.note||''))
   if(!words.every(w=>all.includes(w)))continue
   const date=def.date?.(x)||''
   const score=(low.startsWith(words.join(' '))?40:0)+(words.every(w=>low.includes(w))?20:0)+(kind==='subject'?8:0)+(x.completed||x.archived?-15:0)+(date>=localDate()?6:0)-(kind==='session'?10:0)
   hits.push({kind,id:x.id,title,label:def.label,detail:def.detail(x),subject:def.subject(x),date,score})
  }
 }
 return hits.sort((a,b)=>b.score-a.score||String(b.date).localeCompare(String(a.date))).slice(0,limit)
}
})()
