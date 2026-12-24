// Page parts every feature shares. Each helper returns markup, and text is escaped unless a name ends in Html.
;(()=>{
const S=Study,esc=S.ui.esc
// Fields with text that was typed and not yet taken as a change. Only that text is carried over a redraw.
const typing=new WeakSet()
addEventListener('input',e=>{typing.add(e.target)},true)
addEventListener('change',e=>{typing.delete(e.target)},true)
const attrs=o=>Object.entries(o||{}).map(([k,v])=>v===false||v==null?'':' '+k+(v===true?'':'="'+esc(v)+'"')).join('')
/** @type {any} */
const K=S.kit={
 icon:name=>icon(name),
 // attrs holds data-* and aria-* attributes. An icon button needs an aria-label.
 button:(label,/** @type {any} */{kind='',iconName,attrs:a,small}={})=>'<button type="button" class="fx-btn'+(kind?' '+kind:'')+(small?' small':'')+(label?'':' only')+'"'+attrs(a)+'>'+(iconName?icon(iconName):'')+(label?'<span>'+esc(label)+'</span>':'')+'</button>',
 head:(title,/** @type {any} */{sub='',subHtml='',actionsHtml=''}={})=>'<header class="fx-head"><div><h2>'+esc(title)+'</h2>'+(sub||subHtml?'<p>'+(subHtml||esc(sub))+'</p>':'')+'</div>'+(actionsHtml?'<div class="fx-actions">'+actionsHtml+'</div>':'')+'</header>',
 panel:(html,/** @type {any} */{title='',actionsHtml='',cls='',attrs:a}={})=>'<section class="fx-panel '+cls+'"'+attrs(a)+'>'+(title||actionsHtml?'<header><h3>'+esc(title)+'</h3><div class="fx-actions">'+actionsHtml+'</div></header>':'')+html+'</section>',
 // A set of exclusive views. Items are {id, label}. Clicks bubble as [data-<name>="<id>"].
 seg:(name,items,active,label='View')=>'<div class="fx-seg" role="group" aria-label="'+esc(label)+'">'+items.map(x=>'<button type="button" data-'+name+'="'+esc(x.id)+'" aria-pressed="'+(x.id===active)+'">'+esc(x.label)+(x.count==null?'':' <small>'+esc(x.count)+'</small>')+'</button>').join('')+'</div>',
 empty:(text,actionHtml='',iconName='')=>'<div class="fx-empty">'+(iconName?icon(iconName):'')+'<p>'+esc(text)+'</p>'+(actionHtml?'<div class="fx-actions">'+actionHtml+'</div>':'')+'</div>',
 // A chip is a small pill for a fact or a quick choice. tone is auto, warn or good. attrs makes it a button.
 chip:(text,/** @type {any} */{tone='',attrs:a,html=''}={})=>a?'<button type="button" class="fx-chip '+tone+'"'+attrs(a)+'>'+(html||esc(text))+'</button>':'<span class="fx-chip '+tone+'">'+(html||esc(text))+'</span>',
 badge:(text,tone='')=>'<span class="fx-badge '+tone+'">'+esc(text)+'</span>',
 stat:(label,value,detail='')=>'<div class="fx-stat"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong>'+(detail?'<span>'+esc(detail)+'</span>':'')+'</div>',
 // Solid is measured, hatched is planned, and the notch is the target. The label carries the same facts as text.
 meter({value=0,planned=0,target=0,max=0,label,color=''}){
  const top=max||Math.max(target,value+planned,1e-9),w=n=>Math.max(0,Math.min(100,n/top*100)).toFixed(2)+'%'
  return'<div class="fx-meter" role="img" aria-label="'+esc(label)+'"'+(color?' style="--tone:'+esc(color)+'"':'')+'><i style="width:'+w(value)+'"></i>'+(planned?'<i class="plan" style="width:'+w(Math.min(planned,top-value))+'"></i>':'')+(target&&target<top?'<b style="left:'+w(target)+'"></b>':'')+'</div>'
 },
 // The Tide Glass dial. value is 0 to 1, and marks are 0 to 1 positions.
 dial({value=0,text='',sub='',label,marks=[],size=148}){
  const r=62,c=2*Math.PI*r,v=Math.max(0,Math.min(1,value)),at=(m,d)=>{const a=m*2*Math.PI-Math.PI/2;return[(74+Math.cos(a)*d).toFixed(1),(74+Math.sin(a)*d).toFixed(1)]}
  return'<div class="fx-dial" style="width:'+size+'px" role="img" aria-label="'+esc(label)+'"><svg viewBox="0 0 148 148" aria-hidden="true"><circle cx="74" cy="74" r="'+r+'"/><circle class="on" cx="74" cy="74" r="'+r+'" stroke-dasharray="'+(c*v).toFixed(1)+' '+c.toFixed(1)+'" transform="rotate(-90 74 74)"'+(v?'':' opacity="0"')+'/>'+
   marks.map(m=>{const[x1,y1]=at(m,56),[x2,y2]=at(m,68);return'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'"/>'}).join('')+'</svg><div><strong>'+esc(text)+'</strong>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</div></div>'
 },
 // Redraws a host without losing the caret, focus, scroll, open details or an open inline editor.
 draw(host,html){
  if(!host)return false
  if(host.querySelector('.st-inline')||host.querySelector('.st-dragging')){host.dataset.stale='1';return false}
  /** @type {any} */
  const at=document.activeElement,el=at?.matches('option')?at.closest('select'):at,unsaved=typing.has(el),keep=host.contains(el)&&el!==host,path=keep&&keyOf(el),pos=keep&&'selectionStart'in el?[el.selectionStart,el.selectionEnd]:null,text=keep&&'value'in el?el.value:null
  const near=keep?around(host,el):null
  const open=[...host.querySelectorAll('details[open][data-key]')].map(d=>d.dataset.key),scrolls=[...host.querySelectorAll('[data-scroll]')].map(x=>[x.dataset.scroll,x.scrollLeft,x.scrollTop])
  // Removing a field makes the browser report a change, which would save half-typed text.
  const hush=e=>e.stopImmediatePropagation()
  addEventListener('change',hush,true)
  try{host.innerHTML=html}finally{removeEventListener('change',hush,true)}
  // The demo button comes back before the focus does.
  S.demos?.place?.()
  delete host.dataset.stale
  for(const k of open)host.querySelector('details[data-key="'+CSS.escape(k)+'"]')?.setAttribute('open','')
  for(const[k,x,y]of scrolls){const n=host.querySelector('[data-scroll="'+CSS.escape(k)+'"]');if(n){n.scrollLeft=x;n.scrollTop=y}}
  if(path){
   const next=host.querySelector(path)
   if(next){if(unsaved&&text!==null&&['INPUT','TEXTAREA'].includes(next.tagName)&&!['checkbox','radio'].includes(next.type)&&next.value!==text){next.value=text;typing.add(next);carry(next)}next.focus({preventScroll:true});if(pos&&pos[0]!=null)try{next.setSelectionRange(...pos)}catch{}}
  }
  if(near&&(!document.activeElement||document.activeElement===document.body))settle(host,near)
  return true
 }
}
// When the focused row leaves, focus goes to the row that takes its place, or to the heading of the section.
const ROW='[data-ref],[data-id]',nameOf=x=>x.dataset.ref?'[data-ref="'+CSS.escape(x.dataset.ref)+'"]':'[data-id="'+CSS.escape(x.dataset.id)+'"]'
const around=(host,el)=>{
 const row=el.closest(ROW);if(!row||!host.contains(row)||row===host)return[]
 const all=[...host.querySelectorAll(ROW)].filter(x=>x!==row&&!row.contains(x)&&!x.contains(row)),after=all.filter(x=>row.compareDocumentPosition(x)&4),before=all.filter(x=>!after.includes(x)).reverse()
 return[...after.slice(0,3),...before.slice(0,3)].map(nameOf)
}
// Focus that moves on has to stay in view.
const reach=el=>{el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'})}
const settle=(host,near)=>{
 for(const sel of near){
  const row=host.querySelector(sel);if(!(row instanceof HTMLElement)||!row.getClientRects().length)continue
  if(!row.matches('button,a,input,[tabindex]'))row.tabIndex=-1
  return reach(row)
 }
 const head=host.querySelector('h2,h3');if(!(head instanceof HTMLElement))return
 head.tabIndex=-1;reach(head)
}
const keyOf=el=>{
 if(el.id)return'#'+CSS.escape(el.id)
 const own=Object.entries(el.dataset).filter(([k])=>k!=='was').map(([k,v])=>'[data-'+k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())+'="'+CSS.escape(v)+'"]').join('')
 const row=el.closest('[data-ref],[data-id]'),scope=row&&row!==el?(row.dataset.ref?'[data-ref="'+CSS.escape(row.dataset.ref)+'"] ':'[data-id="'+CSS.escape(row.dataset.id)+'"] '):''
 const named=el.name?'[name="'+CSS.escape(el.name)+'"]':''
 return own?scope+own+named:el.name?scope+'[name="'+CSS.escape(el.name)+'"]':null
}
// Text carried into a new field still counts as an edit when the student leaves it.
const carry=field=>{
 let told=false
 field.addEventListener('change',()=>{told=true},{once:true})
 field.addEventListener('blur',()=>{if(!told&&field.isConnected)field.dispatchEvent(new Event('change',{bubbles:true}))},{once:true})
}
// Rows keep their hover and keyboard actions in one listener per host.
K.on=(host,type,selector,fn)=>host.addEventListener(type,e=>{const el=e.target instanceof Element&&e.target.closest(selector);if(el&&host.contains(el))fn(el,e)})

// ---------- Focus after an action ----------

// An action can take away the control that had focus. The keyboard then goes on from the same control, the next row, or the heading of the section.
const seen=x=>x instanceof HTMLElement&&x.isConnected&&x.getClientRects().length>0&&!x.matches(':disabled')&&!x.closest('[inert]')
/** @type {any} */
let mark=null
// keys: the last thing used was the keyboard. loose: a sheet was opened by a key while nothing had focus.
let keys=false,loose=false
addEventListener('pointerdown',()=>{keys=false},true)

// The phone menu leaves while the keyboard is open, so it cannot float over the page.

const keyboardOpen=()=>{const v=window.visualViewport,a=document.activeElement;document.body.classList.toggle('st-typing',!!v&&!!a?.matches('input,textarea,select,[contenteditable=true]')&&innerHeight*v.scale-v.height*v.scale>150)}
window.visualViewport?.addEventListener('resize',keyboardOpen);addEventListener('focusout',()=>setTimeout(keyboardOpen,60))

addEventListener('focusin',e=>{
 // An option in an open menu stands for its field.
 const el=e.target instanceof HTMLElement&&e.target.matches('option')?e.target.closest('select'):e.target
 if(!(el instanceof HTMLElement)||el===document.body||el.closest('#toastContainer'))return
 if(!el.closest('dialog'))loose=false
 mark={el,path:keyOf(el),near:around(el.closest('dialog,[data-feature],.card-section')||document.body,el)}
},true)
const back=left=>{
 const at=document.activeElement
 if(at&&at!==document.body&&at!==document.documentElement)return
 const box=/** @type {ParentNode} */([...document.querySelectorAll('dialog[open]')].pop()||document),pick=sel=>{try{return[...box.querySelectorAll(sel)].find(seen)}catch{return null}}
 if(loose&&box===document)return
 // Escape leaves a field on purpose, so focus goes to what holds the field.
 const same=mark&&!left&&(seen(mark.el)&&box.contains(mark.el)?mark.el:mark.path&&pick(mark.path))
 const to=same||(mark?.near||[]).map(pick).find(Boolean)||pick(box===document?'#main-content :is(h2,h3,.section-title),#v8Today h2':'h2')
 if(!to)return
 if(!to.matches('button,a[href],input,select,textarea,[tabindex]'))to.tabIndex=-1
 reach(to)
}
addEventListener('keydown',e=>{
 const at=e.target
 if(['Shift','Control','Alt','Meta'].includes(e.key))return
 keys=true
 if(!(at instanceof HTMLElement))return
 // An open menu keeps its own keys, so no shortcut of the app runs from it.
 if(at.matches('option')){e.stopImmediatePropagation();return}
 if(at===document.body){loose=true;return}
 const left=e.key==='Escape'&&at.matches('input,textarea,select')?at:null
 // Tab may leave the page from its last control. It is held only when a redraw took the control away.
 for(const wait of [0,90,320])setTimeout(()=>{if(e.key!=='Tab'||!at.isConnected)back(left&&seen(left))},wait)
},true)
// A notice that ends while it has keyboard focus hands it back. After a click the page stays where it is.
const notices=document.getElementById('toastContainer')
if(notices){let held=false;notices.addEventListener('focusin',()=>{held=true});notices.addEventListener('focusout',e=>{if(e.relatedTarget)held=false});new MutationObserver(()=>{if(held&&!notices.contains(document.activeElement)){held=false;if(keys)back(null)}}).observe(notices,{childList:true})}
})()
