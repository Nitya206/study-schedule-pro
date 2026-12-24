// ---------- Demos ----------

// Each section holds short demos. A demo is a list of steps, and a step is [caption, ...actions].
// Actions: 'tap SEL', 'look SEL', 'type SEL | text', 'pick SEL | value', 'key NAME', 'wait MS', 'open search'. 'SEL ~ words' takes the control that shows those words.
;(()=>{
const S=Study,inside=!!/** @type {any} */(window).STUDY_DEMO,ui=S.ui,esc=S.esc||(t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')),KEY='study_demos_v1'
const PLACE={today:'v8Today',schedule:'scheduleSection',todos:'todosSection',timer:'lobdellSection',exams:'examSection',attendance:'attendanceSection',marks:'marksSection',srs:'srsSection',analytics:'analyticsSection',logs:'logsSection',settings:'settingsSection'}
const sections={}
/** @type {any} */
const D=S.demos={sections,add(id,name,list){sections[id]={id,name,list};place()}}
const nap=ms=>new Promise(r=>setTimeout(r,ms))
const demo=id=>Object.values(sections).flatMap(s=>s.list).find(d=>d.id===id)

// ---------- Inside the practice copy ----------

if(inside){
 const tell=m=>window.parent.postMessage({tidyDemo:m},'*')
 let held=false,manual=false,next=null,last=null
 const pause=async ms=>{for(let left=ms;left>0||held;){await nap(40);if(!held)left-=40}}
 const dot=document.createElement('i');dot.className='st-demo-dot';dot.setAttribute('aria-hidden','true')
 const shown=e=>e instanceof HTMLElement&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'
 async function find(target){
  const[sel,words]=target.split(' ~ ').map(t=>t.trim())
  for(let i=0;i<240;i++){
   const box=[...document.querySelectorAll('dialog[open]')].pop(),all=[...(box?box.querySelectorAll(sel):[]),...document.querySelectorAll(sel)]
   const hit=all.find(e=>shown(e)&&(!words||((e.getAttribute('aria-label')||'')+' '+e.innerText).toLowerCase().includes(words.toLowerCase())))
   if(hit)return hit
   await nap(50)
  }
  throw new Error('Nothing on screen matches '+target)
 }
 async function reach(target){
  const el=await find(target)
  // A sheet covers the page, so the dot has to sit inside it to be seen.
  const box=el.closest('dialog')||document.body;if(dot.parentElement!==box)box.append(dot)
  const seen=el.getBoundingClientRect()
  if(seen.top<60||seen.bottom>innerHeight-60)el.scrollIntoView({block:'center',behavior:manual?'auto':'smooth'}),await pause(manual?60:420)
  const r=el.getBoundingClientRect(),x=r.left+Math.min(r.width/2,r.width>260?120:r.width/2),y=r.top+Math.min(r.height/2,60)
  dot.hidden=false;dot.style.transform='translate('+x+'px,'+y+'px)'
  await pause(manual?60:560)
  // The page may have redrawn while the dot moved.
  return el.isConnected?el:find(target)
 }
 const ring=async(el,ms)=>{el.classList.add('st-demo-ring');await pause(ms);el.classList.remove('st-demo-ring')}
 const changed=(el,type)=>el.dispatchEvent(new Event(type,{bubbles:true}))
 async function act(line){
  const cut=line.indexOf(' '),verb=line.slice(0,cut),[target,value='']=line.slice(cut+1).split(' | ')
  if(verb==='wait')return pause(+target)
  // Search is opened from the menu, which the copy leaves out.
  if(verb==='open'){window.openCommandPalette();return pause(600)}
  if(verb==='key'){// The copy cannot hold the focus while it plays, so a key goes to the control used last.
   ;(last?.isConnected?last:document.body).dispatchEvent(new window.KeyboardEvent('keydown',{key:target,bubbles:true,cancelable:true}));return pause(350)}
  let el=await reach(target);last=el
  if(verb==='look')return ring(el,1100)
  if(verb==='pick'){el.focus({preventScroll:true});el.value=value;if(el.value!==value)throw new Error('No choice '+value);changed(el,'input');changed(el,'change');return pause(500)}
  dot.classList.add('press');await pause(140);dot.classList.remove('press')
  if(verb==='tap'){el.focus({preventScroll:true});el.click();return pause(500)}
  el.focus({preventScroll:true});if('value'in el)el.value=''
  for(const c of value){if(!el.isConnected){last=el=await find(target);el.focus({preventScroll:true})}if('value'in el)el.value+=c;else el.textContent+=c;changed(el,'input');await pause(manual?0:42)}
  changed(el,'change')
  return pause(450)
 }
 async function play({list,view,still}){
  manual=still;document.body.append(dot);dot.hidden=true
  jump(view);await nap(350);window.scrollTo(0,0)
  for(let i=0;i<list.length;i++){
   const[say,...acts]=list[i],start=performance.now();let paused=0
   tell({step:i,say});await pause(manual?80:650)
   for(const a of acts)await act(a)
   // A caption stays long enough to be read.
   const left=500+say.split(' ').length*260-(performance.now()-start-paused);if(!manual&&left>0)await pause(left)
   if(manual&&i<list.length-1){tell({wait:i});await new Promise(r=>{next=r})}
  }
  dot.hidden=true;tell({done:true})
 }
 addEventListener('message',e=>{
  if(e.source!==window.parent||!e.data?.tidyDo)return
  const m=e.data.tidyDo
  if(m.play)play(m.play).catch(x=>tell({fail:x.message}))
  if('held'in m)held=m.held
  if(m.next)next?.()
 })
 D.ready=()=>tell({ready:true})
 setTimeout(D.ready,0)
}

// ---------- The player ----------

const read=()=>({v:1,seen:{},shut:{},...S.read(KEY,{})})
const save=fn=>{const v=read();fn(v);S.write(KEY,v)}
let source=null
// The practice copy is the same page. Its text comes through the page's own cache, so it also opens offline.
async function pageText(){
 if(!/^https?:$/.test(location.protocol))return null
 return source??=fetch(location.pathname).then(r=>r.ok?r.text():Promise.reject(r.status)).then(t=>t.replace(/<script\b[^>]*\bsrc=[^>]*><\/script>/g,'')).catch(()=>{source=null;return null})
}
async function frame(){
 const f=document.createElement('iframe'),mine=S.read('settings_v4',{}),data=demoData()
 for(const k of ['accentColor','themeMode','fontSize'])if(mine[k]!=null)data.settings_v4[k]=mine[k]
 data.settings_v4.reducedMotion=still()
 data.theme=document.documentElement.dataset.mode||'light'
 f.setAttribute('sandbox','allow-scripts allow-forms');f.title='Practice copy with made-up data';f.name='tidy-demo:'+JSON.stringify({now:DEMO_NOW,data})
 const text=await pageText()
 if(text)f.srcdoc=text;else f.src=location.pathname
 return f
}
const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||!!S.read('settings_v4',{}).reducedMotion
let box=null
D.open=(section,id)=>{
 const s=sections[section];if(!s||inside||box)return
 let at=Math.max(0,s.list.findIndex(d=>id?d.id===id:!read().seen[d.id])),f=null,state='load',run=0,timer=0
 const sheet=ui.sheet({title:'How '+s.name+' works',kind:'sheet',onClose:()=>{box=null;clearTimeout(timer);removeEventListener('message',hear);save(v=>{v.shut[section]=Date.now()});place()},
  content:'<div class="st-demo-tabs" role="group" aria-label="Demos">'+s.list.map((d,i)=>'<button type="button" data-demo="'+i+'">'+esc(d.title)+'</button>').join('')+'</div><div class="st-demo-stage"><p class="st-demo-wait">Opening the practice copy</p></div><div class="st-demo-bar" aria-hidden="true"></div><p class="st-demo-say" role="status"></p><div class="st-demo-do"></div>'})
 box=sheet;sheet.el.classList.add('st-demo-sheet')
 const $=q=>sheet.body.querySelector(q),stage=$('.st-demo-stage'),say=$('.st-demo-say'),bar=$('.st-demo-bar'),act=$('.st-demo-do')
 const send=m=>f?.contentWindow?.postMessage({tidyDo:m},'*')
 const button=(label,run,primary)=>{const b=document.createElement('button');b.type='button';b.className='fx-btn'+(primary?' primary':' quiet');b.innerHTML='<span>'+label+'</span>';b.onclick=run;return b}
 function draw(){
  const had=act.contains(document.activeElement)
  sheet.body.querySelectorAll('[data-demo]').forEach((b,i)=>{b.setAttribute('aria-pressed',String(i===at));b.classList.toggle('seen',!!read().seen[s.list[i].id])})
  if(f){f.inert=state!=='try';f.tabIndex=state==='try'?0:-1}
  stage.classList.toggle('trying',state==='try')
  const more=at<s.list.length-1&&button('Next: '+esc(s.list[at+1].title),()=>start(at+1),true)
  act.replaceChildren(...({load:[],play:[button('Pause',()=>{state='held';send({held:true});draw()})],held:[button('Play',()=>{state='play';send({held:false});draw()},true)],
   step:[button('Next step',()=>{state='play';send({next:true});draw()},true)],fail:[button('Try again',()=>start(at)),more],
   done:[button('Replay',()=>start(at)),button('Try it yourself',()=>{state='try';say.textContent='Try anything here. Nothing touches your own data.';draw()},!more),more],try:[button('Replay',()=>start(at)),more]}[state]).filter(Boolean))
  if(had)(act.querySelector('.primary')||act.querySelector('button'))?.focus({preventScroll:true})
 }
 async function start(i){
  const mine=++run;at=i;state='load';clearTimeout(timer);f?.remove();f=null;say.textContent=s.list[at].steps[0][0];bar.innerHTML=s.list[at].steps.map(()=>'<i></i>').join('');draw()
  const tab=sheet.body.querySelector('[data-demo="'+at+'"]');tab.parentElement.scrollTo({left:tab.offsetLeft-40,behavior:still()?'auto':'smooth'})
  const made=await frame();if(mine!==run||!box)return
  f=made;stage.classList.remove('ready');stage.append(f);draw()
  timer=setTimeout(()=>{if(state==='load'){state='fail';say.textContent='The demo did not open.';draw()}},20000)
 }
 function hear(e){
  if(!f||e.source!==f.contentWindow||!e.data?.tidyDemo)return
  const m=e.data.tidyDemo,d=s.list[at]
  if(m.ready){clearTimeout(timer);state='play';stage.classList.add('ready');send({play:{list:d.steps,view:d.view||section,still:still()}})}
  if('step'in m){say.textContent=m.say;[...bar.children].forEach((b,i)=>b.classList.toggle('on',i<=m.step));return}
  if('wait'in m)state='step'
  if(m.fail){state='fail';say.textContent='This step did not play. '+(D.debug?m.fail:'You can try it again.');D.lastFail=m.fail}
  if(m.done){state='done';save(v=>{v.seen[d.id]=Date.now()})}
  draw()
 }
 addEventListener('message',hear)
 sheet.body.addEventListener('click',e=>{const b=e.target.closest('[data-demo]');if(b)start(+b.dataset.demo)})
 D.state=()=>({at,state,say:say.textContent})
 start(at)
}

// ---------- The D button and where it goes afterwards ----------

// The button sits beside the section title until its demos were opened once. After that a quiet line at the end of the section keeps them.
D.place=place
function place(){
 if(inside)return
 const shut=read().shut
 for(const s of Object.values(sections)){
  const host=document.getElementById(PLACE[s.id]);if(!host)continue
  const title=host.querySelector('.fx-head h2,.f01-head h2'),old=host.querySelector('.st-demo-d'),foot=host.querySelector(':scope>.st-demo-foot'),label='Demos: how '+s.name+' works'
  if(shut[s.id]||!title)old?.remove()
  else if(!old){const b=document.createElement('button');b.type='button';b.className='st-demo-d';b.dataset.demos=s.id;b.setAttribute('aria-label',label);b.title='See how '+s.name+' works';b.innerHTML='<i aria-hidden="true">D</i>';title.after(b);title.parentElement.classList.add('st-demo-title')}
  if(!shut[s.id])foot?.remove()
  else if(!foot){const p=document.createElement('p');p.className='st-demo-foot';p.innerHTML='<button type="button" data-demos="'+s.id+'">How '+esc(s.name)+' works</button>';host.append(p)}
 }
}
if(!inside){
 document.addEventListener('click',e=>{const b=e.target instanceof Element&&e.target.closest('[data-demos]');if(b instanceof HTMLElement)D.open(b.dataset.demos)})
 // Sections redraw their title, so the button is put back in the same frame.
 for(const id of Object.values(PLACE)){const host=document.getElementById(id);if(host)new MutationObserver(list=>{if(list.some(m=>[...m.addedNodes,...m.removedNodes].some(n=>n instanceof Element&&!n.matches('.st-demo-d,.st-demo-foot'))))place()}).observe(host,{childList:true,subtree:true})}
 for(const[id,name]of Object.entries({today:'Today',schedule:'Schedule',todos:'Tasks',timer:'Timer',exams:'Exams',attendance:'Attendance',marks:'Marks',srs:'Flashcards',analytics:'Analytics',logs:'Logs',settings:'Settings'}))
  S.commands.register({id:'demo-'+id,title:'How '+name+' works',words:['demo','demos','how to use '+name,'help '+name,'tutorial','guide'],icon:'play',preview:()=>'See how '+name+' works',run:()=>D.open(id)})
}
})()
