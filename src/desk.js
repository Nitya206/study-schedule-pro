;(()=>{
 const settingsRoot=byId('settingsContent')
 const cards=Array.from(settingsRoot.querySelectorAll(':scope > .card'))
 const tray=document.createElement('div')
 tray.id='tideControls'
 tray.innerHTML='<div class="tideAppearance"><div><span>Appearance</span><h3 id="tideMode"></h3><div id="tideModes"></div></div><div aria-hidden="true" class="glassSample"><i></i><i></i><i></i><i></i></div></div><nav aria-label="Settings groups" id="tideIndex"></nav>'
 settingsRoot.prepend(tray)
 const symbols=['book-open','target','panels-top-left','calendar-days','bell','sun','zap','circle-check','settings-2','layers']
 const index=byId('tideIndex')
 cards.forEach((card,i)=>{
  const h=card.querySelector('h3')
  if(!h)return
  const name=h.textContent.replace(/^[^A-Za-z]+/,'').trim()
  h.textContent=name;h.tabIndex=-1
  const button=document.createElement('button')
  button.type='button';button.innerHTML=icon(symbols[i]||'layers')
  button.append(name)
  button.onclick=()=>{/** @type {HTMLButtonElement|null} */(h.querySelector('button[aria-expanded="false"]'))?.click();h.scrollIntoView({block:'start',behavior:studyReduced()?'instant':'smooth'});h.focus({preventScroll:true});studyPulse(h)}
  index.append(button)
 })
 const group=document.createElement('div')
 group.id='tideGroups'
 settingsRoot.append(group)
 for(const card of cards)group.append(card)
 const modes=byId('tideModes')
 const renderMode=()=>{
  const current=preferredMode()
  byId('tideMode').textContent=current==='auto'?'System appearance':current==='light'?'Daylight':'Nightfall'
  modes.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.value===current)))
 }
 for(const [value,label] of [['dark','Dark'],['light','Light'],['auto','System']]){
  const btn=document.createElement('button');btn.textContent=label;btn.value=value
  btn.onclick=()=>{chooseMode(value);renderMode();studyPulse(document.querySelector('.glassSample'),10)}
  modes.append(btn)
 }
 renderMode()
 new MutationObserver(renderMode).observe(document.documentElement,{attributes:true,attributeFilter:['data-mode']})
 document.addEventListener('studyview',()=>{if(document.body.dataset.activeSub==='settings')renderMode()})
 const palette=byId('commandOverlay'),results=byId('commandResults')
 const button=document.createElement('button')
 button.id='studyCommands';button.title='Study commands (Ctrl or ⌘ K)';button.setAttribute('aria-label','Study commands')
 button.innerHTML=icon('command');button.onclick=()=>openCommandPalette()
 byId('utilities').prepend(button)
 const caption=document.createElement('div')
 caption.className='tideCommandLabel'
 caption.innerHTML='<span>Study commands</span><span role="status"></span>'
 results.before(caption)
 const input=byId('commandInput')
 input.setAttribute('aria-controls','commandResults')
 const refresh=()=>{
  const count=results.querySelectorAll('.command-item').length
  caption.lastElementChild.textContent=count?count+(count===1?' result':' results'):'Try “timer” or “marks”'
  const selected=results.querySelector('.selected')
  if(selected){
   selected.id='studyCommand'+selected.getAttribute('data-index')
   input.setAttribute('aria-activedescendant',selected.id)
   studyPulse(selected,3,155)
  }else input.removeAttribute('aria-activedescendant')
 }
 new MutationObserver(refresh).observe(results,{childList:true,subtree:true,attributes:true,attributeFilter:['class']})
 new MutationObserver(()=>{if(palette.classList.contains('active'))studyPulse(palette.querySelector('.command-palette'),14)}).observe(palette,{attributes:true,attributeFilter:['class']})
 const timer=byId('lobdellCard'),clock=timer.querySelector('.circular-timer-wrapper')
 byId('lobdellContent').prepend(timer)
 const content=byId('lobdellContentInner')
 content.prepend(byId('lobdellControls'))
 content.prepend(timer.querySelector('.lobdell-timer-display'))
 timer.querySelectorAll('.step-icon').forEach((e,i)=>e.innerHTML=icon(['book-open','layers','coffee'][i]))
 let prior=''
 const updateTimer=()=>{
  const state=lobdellState.isPaused?'paused':lobdellState.isRunning?'running':'ready'
  const phase=state+lobdellState.currentStep
  if(phase===prior)return
  prior=phase
  timer.dataset.phase=state
  if(document.body.dataset.activeSub==='timer')studyPulse(clock,9,360)
 }
 new MutationObserver(updateTimer).observe(byId('lobdellStatus'),{childList:true})
 document.addEventListener('studyview',e=>{
  const sub=/** @type {CustomEvent} */(e).detail
  if(sub==='timer'){updateTimer();studyPulse(clock,8,390)}
 })
 const preview=byId('v8CapturePreview')
 let shown=false
 new MutationObserver(()=>{
  if(!shown&&preview.textContent)studyPulse(preview,-5)
  shown=!!preview.textContent
 }).observe(preview,{childList:true})
})()
function capturedReading(kind){
 const node=byId(({card:'v8CardReview',todo:'v8CardTodos',log:'v8StatGoalChip'})[kind])
 if(!node)return
 studyPulse(node,-9,360)
 if(!studyReduced())node.animate([{boxShadow:'0 0 0 2px var(--blue)'},{boxShadow:'0 0 0 6px transparent'}],{duration:640})
}
;(()=>{
 const wrap=byId('v8SubNavWrap')
 const manage=document.createElement('button')
 manage.id='arrangeSections'
 manage.title='Arrange or hide sections'
 manage.setAttribute('aria-label',manage.title)
 manage.setAttribute('aria-expanded','false')
 manage.setAttribute('aria-controls','v8NavTools')
 manage.innerHTML=icon('settings-2')
 wrap.append(manage)
 function arrange(open){
  wrap.classList.toggle('arranging',open)
  manage.setAttribute('aria-expanded',String(open))
 }
 manage.onclick=()=>arrange(!wrap.classList.contains('arranging'))
 document.addEventListener('click',e=>{if(!wrap.contains(/** @type {Node} */(e.target)))arrange(false)})
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&wrap.classList.contains('arranging')){arrange(false);manage.focus()}})
 const method=byId('pomodoroVariants').parentElement
 const picker=document.createElement('details')
 picker.id='methodPicker'
 const summary=document.createElement('summary')
 const methodLabel=()=>{summary.textContent='Timer method · '+(pomodoroVariantSettings[currentPomodoroVariant]?.name||'Custom')}
 methodLabel()
 picker.append(summary,method)
 byId('lobdellCard').querySelector('.lobdell-header').after(picker)
 method.querySelector('h4')?.remove()
 method.addEventListener('click',event=>{
  if(!(event.target instanceof Element)||!event.target.closest('.pomodoro-variant'))return
  picker.open=false;methodLabel()
  if(!byId('customTimerModal'))summary.focus({preventScroll:true})
 })
 document.addEventListener('studyview',e=>{
  arrange(false)
  if(document.body.dataset.activeSub==='timer')methodLabel()
  const nav=byId('v8SubNav')
  nav.querySelectorAll('button').forEach(b=>b.title=b.title||b.textContent.trim())
 })
 const shell=document.querySelector('.vision-shell')
 if(shell){
  const movePearl=()=>{
   if(studyReduced())return
   const pearl=shell.querySelector('.vision-pearl')
   pearl?.animate([{transform:'scale(1)'},{transform:'scale(1.13)'},{transform:'scale(1)'}],{duration:540,easing:'cubic-bezier(.2,.74,.3,1)'})
  }
  byId('v8CaptureInput').addEventListener('focus',movePearl)
  document.querySelector('.mainStart')?.addEventListener('pointerenter',movePearl)
 }
})()
;(()=>{
 const inputs=Array.from(document.querySelectorAll('.goalDays input')).filter(x=>x instanceof HTMLInputElement)
 const readout=document.createElement('output')
 readout.id='goalReadout'
 const days=document.querySelector('.goalDays')
 days?.before(readout)
 const bars=inputs.map(input=>{
  const bar=document.createElement('div');bar.className='goalSwell';bar.setAttribute('aria-hidden','true')
  bar.append(document.createElement('i'))
  input.before(bar)
  return bar
 })
 function refreshDays(){
  let total=0
  for(const [i,input] of inputs.entries()){
   const value=Math.min(16,Math.max(0,input.valueAsNumber||0))
   total+=value
   bars[i].style.setProperty('--fill',String(value/16))
   bars[i].classList.toggle('current',input.id==='dailyGoal_'+new Date().getDay())
  }
  readout.textContent=total+'h across 7 days'
 }
 days?.addEventListener('input',refreshDays)
 document.addEventListener('studyview',e=>{if(document.body.dataset.activeSub==='settings')refreshDays()})
 refreshDays()
 const menu=byId('tideIndex')
 let selected=-1
 const links=Array.from(menu.querySelectorAll('button'))
 const items=Array.from(byId('tideGroups').querySelectorAll(':scope > .card'))
 let pending=false
 function observeGroup(){
  pending=false
  if(STUDY_REPLACED.includes('F11')||document.body.dataset.activeSub!=='settings'||innerWidth<970)return
  const current=Math.max(0,items.filter(el=>el.getBoundingClientRect().top<=155).length-1)
  if(current===selected)return
  links[selected]?.removeAttribute('aria-current')
  links[current]?.setAttribute('aria-current','location')
  selected=current
 }
 window.addEventListener('scroll',()=>{if(!pending&&document.body.dataset.activeSub==='settings'){pending=true;requestAnimationFrame(observeGroup)}},{passive:true})
 document.addEventListener('studyview',()=>{if(document.body.dataset.activeSub==='settings')requestAnimationFrame(observeGroup)})
 const timeLine=byId('lobdellTimerCircular')
 const session=byId('lobdellCard')
 const report=()=>{
  const minutes=lobdellState.isRunning?lobdellState.durations:[1,2,3].map(n=>LOBDELL_STEPS[n].duration)
  const description=byId('lobdellSection').querySelector('.section-subtitle')
  if(description&&minutes){
   const next=minutes.map((seconds,i)=>seconds?Math.round(seconds/60)+' min '+['focus','process','break'][i]:'').filter(Boolean).join(' · ')
   if(description.textContent!==next)description.textContent=next
  }
  const dial=byId('lobdellTimerPhaseLabel')
  if(lobdellState.isPaused&&dial.textContent!=='PAUSED')dial.textContent='PAUSED'
 }
 new MutationObserver(report).observe(timeLine,{childList:true})
 document.addEventListener('studyview',()=>{if(document.body.dataset.activeSub==='timer')report()})
 session.querySelectorAll('.pomodoro-variant').forEach(btn=>{btn.setAttribute('role','button');btn.setAttribute('tabindex','0')})
})()
;(()=>{
 const materials=document.createElementNS('http://www.w3.org/2000/svg','svg')
 materials.setAttribute('aria-hidden','true')
 materials.style.cssText='position:absolute;width:0;height:0;pointer-events:none'
 materials.innerHTML='<defs><linearGradient id="seaFace" x1="0" y1="0" x2=".85" y2="1"><stop stop-color="#edfff6"/><stop offset=".27" stop-color="#c3f2e5"/><stop offset=".67" stop-color="#8dd1c8"/><stop offset="1" stop-color="#87adc7"/></linearGradient><linearGradient id="seaBack" x2=".35" y2=".94"><stop stop-color="#c0cafa"/><stop offset=".6" stop-color="#7895be"/><stop offset="1" stop-color="#405480"/></linearGradient><linearGradient id="seaBand"><stop stop-color="#296663"/><stop offset="1" stop-color="#203a50"/></linearGradient></defs>'
 document.body.prepend(materials)
 const hero=byId('v8Today')
 const globe=hero.querySelector('.vision-tide')
 const view=hero.querySelector('.vista')
 if(view&&globe instanceof HTMLElement){
  const lean=(x,y)=>{
   if(!studyReduced())globe.style.transform='translate3d('+x+'px,'+y+'px,0)'
  }
  view.addEventListener('pointermove',e=>{
   if(!(e instanceof window.PointerEvent)||e.pointerType!=='mouse')return
   const box=view.getBoundingClientRect()
   lean(10*((e.clientX-box.left)/box.width-.5),7*((e.clientY-box.top)/box.height-.5))
  })
  view.addEventListener('pointerleave',()=>lean(0,0))
 }
 const fill=byId('v8GoalBarFill')
 let lastPct=fill.textContent
 new MutationObserver(()=>{
  if(fill.textContent===lastPct)return
  lastPct=fill.textContent
  if(document.body.dataset.activeTab==='today')studyPulse(fill,5,380)
 }).observe(fill,{childList:true})
 const history=byId('tideGroups')
 for(const action of history.querySelectorAll('.settings-actions button')){
  action.textContent=action.textContent.trim().replace(/^[^A-Za-z]+/,'')
 }
})()
;(()=>{
 const mast=byId('mast')
 const focusShortcut=document.createElement('button')
 focusShortcut.id='liveFocus'
 focusShortcut.onclick=()=>{if(document.body.dataset.activeSub==='timer')toggleFocusMode();else jump('timer')}
 focusShortcut.innerHTML=icon('timer')+'<span></span><strong></strong>'
 mast.querySelector('.brand').after(focusShortcut)
 const clock=byId('lobdellTimerCircular')
 function reflect(){
  const running=lobdellState.isRunning
  const paused=lobdellState.isPaused
  focusShortcut.hidden=!running
  if(!running)return
  const phase=paused?'Paused':LOBDELL_STEPS[lobdellState.currentStep]?.name||'Focus'
  focusShortcut.querySelector('span').textContent=phase
  focusShortcut.querySelector('strong').textContent=clock.textContent
  focusShortcut.setAttribute('aria-label',(document.body.dataset.activeSub==='timer'?'Enter focus mode, ':'Open timer, ')+phase+' '+clock.textContent)
  focusShortcut.classList.toggle('isPaused',paused)
 }
 new MutationObserver(reflect).observe(clock,{childList:true})
 document.addEventListener('studyview',reflect)
 reflect()
})()
;(()=>{
 const groups=Array.from(byId('tideGroups').querySelectorAll(':scope > .card'))
 const oldTheme=byId('themeMode').closest('.setting-item')
 oldTheme?.classList.add('modeSource')
 const field=document.createElement('div')
 field.id='settingFinder'
 field.innerHTML='<label>'+icon('search')+'<input type="search" aria-label="Find a setting" placeholder="Find a setting" autocomplete="off"></label><small role="status"></small>'
 const input=field.querySelector('input')
 byId('tideIndex').before(field)
 const clear=()=>{input.value='';filterSettings()}
 function filterSettings(){
  const query=input.value.trim().toLowerCase()
  let count=0
  for(const card of groups){
   const name=card.querySelector('h3')?.textContent.toLowerCase()||''
   const all=!query||name.includes(query)
   let found=all
   for(const item of card.querySelectorAll('.setting-item:not(.modeSource)')){
    const match=!all&&item.textContent.toLowerCase().includes(query)
    item.classList.toggle('foundSetting',match)
    if(match)found=true
   }
   const visible=found||card.textContent.toLowerCase().includes(query)
   card.classList.toggle('filteredGroup',!visible)
   if(query&&visible)/** @type {HTMLButtonElement|null} */(card.querySelector('h3 button[aria-expanded="false"]'))?.click()
   if(visible)count++
  }
  byId('tideControls').classList.toggle('finding',!!query)
  field.querySelector('small').textContent=query?(count?count+' matching group'+(count===1?'':'s'):'No match. Try “goal” or “subjects”.'):''
 }
 input.oninput=filterSettings
 input.addEventListener('keydown',e=>{
  if(e.key==='Escape'){clear();e.stopPropagation()}
  if(e.key==='Enter'){
   const target=byId('tideGroups').querySelector('.foundSetting')||byId('tideGroups').querySelector('.card:not(.filteredGroup) h3')
   if(!target)return
   target.scrollIntoView({block:'center',behavior:studyReduced()?'instant':'smooth'})
   const control=target.querySelector('input,select,button')||target
   if(control instanceof HTMLElement)control.focus({preventScroll:true})
   studyPulse(target)
  }
 })
 document.addEventListener('studyview',()=>{if(input.value)clear()})
})()
;(()=>{
 const groups=[...Array.from(document.querySelectorAll('#tideGroups > .card')).slice(2),byId('milestonesList').parentElement,byId('reviewWorkedWell').closest('.card')]
 for(const card of groups){
  const h=card?.querySelector(':scope > h3')
  if(!h||h.querySelector('button'))continue
  const btn=document.createElement('button')
  btn.type='button'
  const label=h.textContent.trim().replace(/^[^A-Za-z]+/,'')
  btn.textContent=label
  btn.insertAdjacentHTML('beforeend',icon('plus'))
  h.replaceChildren(btn)
  card.classList.add('foldGroup')
  const display=expanded=>{
   btn.setAttribute('aria-expanded',String(expanded))
   card.classList.toggle('foldClosed',!expanded)
  }
  btn.onclick=()=>{display(btn.getAttribute('aria-expanded')!=='true');studyPulse(btn.querySelector('svg'),3)}
  display(false)
 }
})()
;(()=>{
 const dial=byId('lobdellContentInner').querySelector('.lobdell-timer-display')
 const swell=document.createElement('div')
 swell.className='dialSwell'
 swell.setAttribute('aria-hidden','true')
 const curves=Array.from({length:18},(_,i)=>{
  const shift=i*6
  return '<path d="M-5 '+(214+shift)+' C130 '+(37+shift*2)+' 245 '+(497-shift)+' 420 '+(210+shift)+' S710 '+(160+shift*1.6)+' 860 245 V520 H-5Z" fill="url(#tideCurrent)" stroke="currentColor" stroke-opacity="'+(.36-i*.014)+'" stroke-width=".85"/>'
 }).join('')
 swell.innerHTML='<svg viewBox="0 0 720 490" preserveAspectRatio="none"><defs><linearGradient id="tideCurrent" x1="0" x2=".1" y2="1"><stop stop-color="currentColor" stop-opacity=".065"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>'+curves+'</svg>'
 dial.prepend(swell)
 const header=byId('lobdellCard').querySelector('.lobdell-header')
 const inner=byId('lobdellContentInner')
 const phases=inner.querySelector('.lobdell-steps')
 const controls=byId('lobdellControls')
 const subject=inner.querySelector('.focus-subject-field')
 const details=byId('methodPicker')
 const panel=document.createElement('div')
 panel.className='phasePanel'
 dial.after(panel)
 panel.append(header,details,subject,phases,controls)
 const nav=byId('v8SubNav')
 const navNames={schedule:'calendar-days',todos:'list-checks',timer:'timer',exams:'graduation-cap',attendance:'calendar-check',marks:'chart-column',analytics:'activity',logs:'notebook-pen',srs:'layers'}
 function labelTabs(){
  for(const button of nav.querySelectorAll('button[data-sub]')){
   if(!button.querySelector('svg'))button.insertAdjacentHTML('afterbegin',icon(navNames[button.getAttribute('data-sub')]))
   if(button.classList.contains('active'))button.setAttribute('aria-current','page')
   else button.removeAttribute('aria-current')
  }
 }
 labelTabs()
 document.addEventListener('studyview',labelTabs)
})()
;(()=>{
 const focusEntry=byId('lobdellContentInner').querySelector('button[onclick="toggleFocusMode()"]')
 const title=byId('lobdellSection').querySelector('.section-header-actions')
 if(focusEntry&&title){
  focusEntry.id='enterFocus'
  focusEntry.innerHTML=icon('maximize')+'Focus view'
  focusEntry.setAttribute('aria-label','Focus view')
  title.append(focusEntry)
 }
 const weekly=byId('weeklyGoal')
 const label=weekly.closest('.setting-item')?.querySelector('.setting-label')
 if(label)label.textContent='Weekly target (hours)'
 byId('goalReadout').title='Sum of the seven daily goals. The weekly target is set separately.'
 const summary=byId('goalReadout')
 const sync=()=>{
  const total=parseFloat(summary.textContent)
  const target=Number(/** @type {HTMLInputElement} */(weekly).value)
  const delta=Math.round((total-target)*100)/100
  if(!Number.isFinite(delta)||!target)return
  const text=!delta?'Matches weekly target':Math.abs(delta)+'h '+(delta>0?'above':'below')+' weekly target'
  if(note.textContent!==text)note.textContent=text
 }
 const note=document.createElement('span')
 note.id='weekComparison'
 summary.after(note)
 new MutationObserver(sync).observe(summary,{childList:true})
 weekly.addEventListener('input',sync)
 document.addEventListener('studyview',sync)
 sync()
})()
// "Refreshed" confirms a press of the refresh button. Repaints from sync or the startup tidy-up stay silent.
;(()=>{
 // The startup tidy-up (records given IDs) repaints before this runs, so its notice is taken back here.
 for(const t of document.querySelectorAll('#toastContainer .toast'))if(t.querySelector('.toast-message')?.textContent.trim()==='Refreshed')t.remove()
 const refresh=window.v7Refresh
 if(typeof refresh!=='function')return
 window.v7Refresh=function(){
  if(window.event?.type==='click'&&window.event.target instanceof Element&&window.event.target.closest('[onclick*=v7Refresh]'))return refresh.apply(this,arguments)
  const toast=window.showToast
  window.showToast=function(message){if(message!=='Refreshed')return toast.apply(this,arguments)}
  try{return refresh.apply(this,arguments)}finally{window.showToast=toast}
 }
})()
