// Full-screen study session. Keep the planner's timer, task and schedule as the source of truth.
;(()=>{
 const root=byId('focusOverlay')
 root.setAttribute('role','dialog')
 root.setAttribute('aria-modal','true')
 root.setAttribute('aria-label','Focus mode')
 const scene=document.createElement('div')
 window.addEventListener('pointerdown',()=>root.setAttribute('data-input','pointer'),true)
 window.addEventListener('keydown',()=>root.removeAttribute('data-input'),true)
 scene.id='focusScene'
 scene.innerHTML=`
 <header><strong>${icon('book-open')} Focus</strong><span id="sceneBlock"></span></header>
 <div class="focusDock">
  <div id="sceneChoice"><select id="sceneTask" aria-label="Study task"></select></div>
  <h2 id="sceneTitle"></h2>
  <div id="sceneDial"><svg viewBox="0 0 320 320" aria-hidden="true">
   <circle cx="160" cy="160" r="155" class="arcTrack"/>
   <circle cx="160" cy="160" r="155" class="arcProgress" pathLength="100"/>
   <circle cx="160" cy="160" r="143" class="arcTicks" pathLength="360"/>
   <circle cx="160" cy="160" r="143" class="arcMarks" pathLength="360"/>
  </svg><i id="sceneHand" aria-hidden="true"></i><span id="sceneStatus" role="status"></span><span id="sceneTime"></span><span id="sceneFinish"></span></div>
  <div id="sceneOptions" role="group" aria-label="Focus duration"></div>
  <div id="sceneJourney" hidden></div><div id="sceneButtons"><button type="button" id="focusBegin">${icon('play')}Start focus</button></div>
  <div class="sessionExtras"><select id="sceneSound" aria-label="Ambient sound"><option value="">Sound off</option><option value="white">White noise</option><option value="brown">Brown noise</option><option value="rain">Soft rain</option></select><select id="attachTask" aria-label="Link a task to this session" hidden></select>
  <button id="moreCycles" type="button">${icon('settings-2')} More timers</button></div>
 </div>
 <footer><span id="sceneToday"></span><span id="sceneNext"></span></footer>`
 root.append(scene)
 const exit=root.querySelector('.focus-exit')
 exit.innerHTML=icon('x')
 exit.setAttribute('aria-label','Exit focus mode')
 scene.querySelector('header').append(exit)
 const sound=/** @type {HTMLSelectElement} */(byId('sceneSound'))
 const tray=byId('lobdellContentInner').lastElementChild
 tray.classList.add('soundTray')
 tray.firstElementChild.textContent='Ambient sounds'
 const tones=Array.from(tray.querySelectorAll('button'))
 const play=toggleAmbientSound,stop=stopAmbientSound
 let tone=''
 function changeTone(next){
  const same=tone===next
  if(ambientPlaying)stop()
  if(!same&&next)play(next)
  tone=ambientPlaying?next:''
  sound.value=tone
  tones.forEach((button,i)=>button.setAttribute('aria-pressed',String(!!tone&&tone===['white','brown','rain'][i])))
  if(next&&!same&&!tone)showToast('Sound unavailable. Try again after enabling audio.', 'error')
 }
 tones.forEach((button,i)=>{button.innerHTML=icon(['audio-lines','waves','cloud-rain','volume-x'][i])+['White noise','Brown noise','Soft rain','Stop'][i]})
 Object.assign(window,{toggleAmbientSound:changeTone,stopAmbientSound:()=>changeTone('')})
 sound.onchange=()=>changeTone(sound.value)
 const task=/** @type {HTMLSelectElement} */(byId('sceneTask'))
 const begin=byId('focusBegin')
 const controls=byId('sceneButtons')
 const buttons={fmLobdellPauseBtn:'Pause',fmLobdellResumeBtn:'Resume',fmLobdellStopBtn:'End session',focusTodoPauseBtn:'Pause',focusTodoResumeBtn:'Resume',focusTodoStopBtn:'End task'}
 for(const [id,name] of Object.entries(buttons)){
  const button=byId(id)
  button.textContent=name
  button.title=name
  button.setAttribute('aria-label',name)
  controls.append(button)
 }
 function landscape(){
  if(byId('focusLake'))return
  let seed=38
  const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647}
  const mountains=[
   [250,272,354,298,387,423,470,430,385,448,386,312,396,286,337,262,194],
   [330,311,404,425,373,470,506,513,475,519,432,421,464,413,329,384,293],
   [376,409,438,510,474,524,550,563,566,534,518,495,515,447,405,382,343],
   [425,473,493,532,552,586,603,612,609,597,576,558,521,508,451,421,396],
   [508,518,565,573,606,632,653,669,686,668,646,626,586,548,535,483,481]]
  const ridge=mountains.map((points,layer)=>{
   let path='M0 700',trees=''
   for(let x=0;x<1600;x+=5){
    const idx=Math.floor(x/100),t=(x%100)/100
    const y=Math.round(points[idx]*(1-t)+points[idx+1]*t+Math.sin(x*.071+layer)*4+rand()*6)
    path+='L'+x+' '+y
    if(layer===4&&Math.abs(x-800)>380){
     const h=Math.round(7+rand()*Math.abs(x-800)*.055)
     const w=Math.max(2,Math.round(h*.19))
     const px=x+Math.round(rand()*6-3)
     trees+='M'+px+' '+(y-h)+'L'+(px+w)+' '+(y+9)+'H'+(px-w)+'Z'
    }
   }
   return '<path fill="var(--ridge'+layer+')" d="'+path+'L1600 '+points[16]+'V700Z'+trees+'"/>'
  }).join('')
  let ripples=''
  for(let i=0;i<170;i++){
   const x=i<72?1280+(rand()-.5)*220:rand()*1600,y=700+rand()*270
   ripples+='M'+Math.round(x)+' '+Math.round(y)+'q'+Math.round(rand()*12+4)+' -2 '+Math.round(rand()*36+9)+' 0'
  }
  scene.insertAdjacentHTML('afterbegin',`<div id="focusLake" aria-hidden="true">
  <svg viewBox="0 0 1600 1000" preserveAspectRatio="none">
  <defs><g id="shore">${ridge}</g><linearGradient id="water" x2="0" y2="1"><stop stop-color="var(--water)"/><stop offset="1" stop-color="var(--depth)"/></linearGradient></defs>
  <defs>
   <linearGradient id="northLight" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#85efcd" stop-opacity="0"/><stop offset=".67" stop-color="#85efcd" stop-opacity=".12"/><stop offset="1" stop-color="#76f0d0" stop-opacity=".55"/></linearGradient>
   <radialGradient id="cloudLight"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><g id="polarSky">
    <path fill="url(#northLight)" d="M0 0H1600V95C1170 410 850 10 458 182S140 290 0 136Z"/>
    <path fill="url(#northLight)" opacity=".42" d="M0 0H1600V55C1190 469 810 -20 410 160S112 240 0 88Z"/>
   </g>
  </defs>
  <use href="#polarSky" class="nightBands"/>
  <g class="dayClouds" opacity=".45"><ellipse cx="220" cy="178" rx="250" ry="26" fill="url(#cloudLight)"/><ellipse cx="1350" cy="156" rx="310" ry="28" fill="url(#cloudLight)"/></g>
  <use href="#shore"/><path fill="url(#water)" d="M0 699h1600v301H0z"/>
  <use href="#shore" transform="translate(0 1134) scale(1 -.62)" opacity=".52"/>
  <path stroke="var(--sunlight)" fill="none" stroke-width="1.4" opacity=".29" d="${ripples}"/>
  <path fill="var(--ridge4)" d="M0 675H360L521 704L317 709L390 714L129 723L201 728L0 746Z M1600 663H1260L1120 701L1250 704L1220 707L1500 714L1340 721L1600 731Z"/>
  <path fill="var(--ridge4)" opacity=".45" d="M0 738L185 726L124 731L315 728L0 754Z M1600 729L1480 724L1370 724L1600 743Z"/>
  </svg><i class="skyLight"></i></div>`)
 }
 let quick=0,origin=null
 function fillTasks(){
  const previous=task.value
  task.replaceChildren(new Option('Free study',''))
  for(const todo of todos)if(!todo.completed&&!todo.archived)task.add(new Option(todo.task||todo.subject,String(todo.id)))
  if(Array.from(task.options).some(o=>o.value===previous))task.value=previous
  const attach=/** @type {HTMLSelectElement} */(byId('attachTask'))
  attach.replaceChildren(new Option('Link a task…',''))
  for(const opt of Array.from(task.options).slice(1))attach.add(new Option(opt.text,opt.value))
  attach.onchange=()=>{
   const id=todos.find(t=>String(t.id)===attach.value)?.id
   if(!id||activeTimerId||!lobdellState.isRunning)return
   updateLobdellClock()
   logLobdellPhase()
   startTimer(id)
   if(lobdellState.isPaused&&!isPaused)pauseTimer()
   lobdellState.linkedTodoId=id
   saveLobdellState()
   attach.value=''
   fmRenderState()
  }
 }
 const opts=byId('sceneOptions')
 function configure(){
  quick=0
  opts.replaceChildren()
  for(const n of [0,15,25,50]){
   const btn=document.createElement('button')
   btn.textContent=n?n+' min':pomodoroVariantSettings[currentPomodoroVariant]?.name||'Custom'
   btn.title=n?'Single focus interval':'Selected timer method'
   btn.setAttribute('aria-pressed',String(!n))
   btn.onclick=()=>{
    quick=n
    opts.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(btn===b)))
    paint();studyPulse(byId('sceneTime'),4)
   }
   opts.append(btn)
  }
 }
 const text=(id,value)=>{const e=byId(id);if(e.textContent!==value)e.textContent=value}
 const timeString=d=>d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})
 function paint(){
  if(!root.classList.contains('active'))return
  const cycle=lobdellState.isRunning, running=cycle||!!activeTimerId, paused=cycle?lobdellState.isPaused:!!activeTimerId&&isPaused
  const todo=activeTimerId&&todos.find(t=>t.id===activeTimerId)
  const seconds=quick?quick*60:LOBDELL_STEPS[1].duration
  const minutes=Math.floor(seconds/60)
  const selected=/** @type {HTMLSelectElement} */(byId('lobdellSubject'))?.value
  const label=cycle?lobdellState.subject:selected
  const phase=cycle?['','Focus','Process','Break'][lobdellState.currentStep]:'Task timer'
  const progress=cycle?Math.min(100,Math.max(0,100*(1-lobdellState.timeRemaining/Math.max(1,lobdellState.totalTime)))):0
  const state=paused?'paused':running?'running':'ready'
  if(scene.dataset.state!==state)scene.dataset.state=state
  byId('sceneChoice').hidden=!!running||task.options.length<2
  byId('sceneTitle').hidden=!byId('sceneChoice').hidden
  text('sceneTitle',todo?.task||(label&&label!=='Other'?label:'Free study'))
  text('sceneTime',running?byId('fmBigTime').textContent:String(minutes).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'))
  text('sceneStatus',paused?'Paused':running?phase:'Ready')
  text('sceneFinish',paused?(cycle?phase+' remaining':'Task elapsed'):running&&!cycle?'Elapsed':'Until '+timeString(new Date(Date.now()+(cycle?lobdellState.timeRemaining:seconds)*1000)))
  const ring=/** @type {SVGCircleElement} */(scene.querySelector('.arcProgress'))
  ring.style.strokeDashoffset=String(100-progress)
  const hand=byId('sceneHand')
  hand.style.transform='rotate('+progress*3.6+'deg)'
  hand.style.opacity=cycle?'1':'0' 
  byId('sceneOptions').hidden=!!running
  const journey=byId('sceneJourney')
  journey.hidden=!running
  const track=cycle?(lobdellState.durations||[]).map((sec,i)=>sec?'<span class="'+(i+1===lobdellState.currentStep?'current':'')+'">'+['Focus','Process','Break'][i]+' '+Math.round(sec/60)+'m</span>':'').join(''):'Task stopwatch'
  if(journey.dataset.track!==track){journey.innerHTML=track;journey.dataset.track=track}
  byId('sceneTitle').classList.toggle('longTask',byId('sceneTitle').textContent.length>23)
  begin.hidden=!!running
  byId('moreCycles').hidden=!!cycle
  const block=byId('focusBlockTime').textContent
  const next=byId('focusNextTime').textContent
  text('sceneBlock',block&&!block.includes('--')?byId('focusBlockTitle').textContent+' · '+block:'')
  text('sceneToday','Daily goal · '+byId('fmArcPct').textContent)
  text('sceneNext',next&&!next.includes('--')?'Next · '+byId('focusNextTitle').textContent+' '+next:todo&&cycle?'Task · '+byId('fmo-elapsed-val').textContent:lobdellState.sessionsToday+' sessions today')
  if(todo&&cycle&&next&&!next.includes('--'))text('sceneToday','Task · '+byId('fmo-elapsed-val').textContent)
  byId('sceneTime').classList.toggle('longTime',byId('sceneTime').textContent.length>6)
  byId('attachTask').hidden=!cycle||!!todo||task.options.length<2
 }
 const render=fmRenderState
 Object.assign(window,{fmRenderState(){render();paint()}})
 const picker=byId('fmCyclePicker')
 picker.setAttribute('role','dialog')
 picker.setAttribute('aria-modal','true')
 picker.setAttribute('aria-label','Choose a timer')
 for(const button of picker.querySelectorAll('button')){
  if(button.firstChild?.nodeType===3)button.firstChild.textContent=button.firstChild.textContent.replace(/^[^a-zA-Z0-9]+/,'')
 }
 new MutationObserver(()=>{
  const watch=/** @type {HTMLButtonElement} */(picker.querySelector('[onclick*=stopwatch]'))
  if(picker.style.display==='flex')watch.disabled=!_fmPendingTodoId
  else if(root.classList.contains('active'))byId('moreCycles').focus({preventScroll:true})
 }).observe(picker,{attributes:true,attributeFilter:['style']})
 byId('moreCycles').onclick=()=>{
  const choice=todos.find(t=>String(t.id)===(activeTimerId?String(activeTimerId):task.value))
  _fmPendingTodoId=choice?.id||null
  byId('fmCycleTaskName').textContent=choice?.task||'Free study'
  const watch=/** @type {HTMLButtonElement} */(picker.querySelector('[onclick*=stopwatch]'))
  watch.disabled=!choice
  watch.title=choice?'Time this task without a countdown':'Select a task first'
  picker.style.display='flex'
  picker.querySelector('button')?.focus()
 }
 begin.onclick=()=>{
  if(activeTimerId||lobdellState.isRunning)return
  const choice=todos.find(t=>String(t.id)===task.value)
  if(choice)startTimer(choice.id)
  lobdellStart(quick||undefined,choice?.subject,!!quick)
  fmRenderState()
  byId('fmLobdellPauseBtn').focus({preventScroll:true})
 }
 function enter(){
  document.querySelectorAll('#toastContainer .toast:not(.error):not(.warning):not(:has(button))').forEach(t=>t.remove())
  origin=document.activeElement
  landscape();fillTasks();configure();fmRenderState()
  const first=Array.from(controls.querySelectorAll('button')).find(b=>b.offsetWidth)
  first?.focus({preventScroll:true})
 }
 new MutationObserver(()=>{
  if(root.classList.contains('active')&&!root.hasAttribute('data-opened')){root.setAttribute('data-opened','');enter()}
  else if(!root.classList.contains('active')&&root.hasAttribute('data-opened')){root.removeAttribute('data-opened');if(origin instanceof HTMLElement)origin.focus({preventScroll:true})}

 }).observe(root,{attributes:true,attributeFilter:['class']})
 controls.addEventListener('click',()=>{
  fmRenderState()
  if(!lobdellState.isRunning&&!activeTimerId)fillTasks()
  if(!document.activeElement?.getClientRects().length||document.activeElement===document.body)
   Array.from(controls.querySelectorAll('button')).find(b=>b.offsetWidth)?.focus({preventScroll:true})
 })
 window.addEventListener('keydown',e=>{
  if(!root.classList.contains('active')||byId('customTimerModal')||byId('shortTaskModal')||byId('sessionNotesModal'))return
  const complete=byId('fmCompletionCard')
  if(complete&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();complete.remove();clearInterval(_fmAutoRedirectTimer);toggleFocusMode();return}
  const picking=picker.style.display==='flex'
  if(e.key==='Escape'){
   e.preventDefault();e.stopImmediatePropagation()
   if(picking){fmDismissCyclePicker();byId('moreCycles').focus()}else toggleFocusMode()
   return
  }
  if(e.key==='Tab'){
   const list=Array.from((complete|| (picking?picker:scene)).querySelectorAll('button,select')).filter(el=>el.getClientRects().length&&!el.matches(':disabled')&&el instanceof HTMLElement)
   const i=list.findIndex(el=>el===document.activeElement)
   const next=list[(i+(e.shiftKey?-1:1)+list.length)%list.length]
   if(next instanceof HTMLElement){e.preventDefault();e.stopImmediatePropagation();next.focus()}
   return
  }
  if(complete||picking||e.target instanceof HTMLSelectElement)return
  if(e.key.toLowerCase()==='f'){e.preventDefault();e.stopImmediatePropagation();toggleFocusMode();return}
  if(e.key===' '&&e.target instanceof HTMLElement&&e.target.closest('button')&&!e.target.closest('#focusBegin,.fmo-btn-start,.fmo-btn-pause'))return
  if(e.key===' '&&(e.target===document.body||controls.contains(/** @type {Node} */(e.target)))){
   e.preventDefault();e.stopImmediatePropagation()
   if(!e.repeat)Array.from(controls.querySelectorAll('button')).find(b=>b.offsetWidth)?.click()
  }
 },true)
})()
