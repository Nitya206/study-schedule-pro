function deskEscape(value){
 const el=document.createElement('span')
 el.textContent=value
 return el.innerHTML
}
for(const i of document.querySelectorAll('[data-symbol]'))i.innerHTML=icon(i.dataset.symbol)
function editDeskGoal(){
 jump('settings')
 const input=byId('dailyGoal_'+new Date().getDay())||byId('dailyGoal')
 input?.scrollIntoView({block:'center'})
 input?.focus({preventScroll:true})
}
function runDeskCapture(){
 if(document.getElementById('v8CaptureInput').value.trim())v8RunCapture()
 else{byId('captureTips').hidden=false;document.getElementById('v8CaptureInput').focus()}
}
function openDeskTasks(){
 jump('todos')
 document.getElementById('todoSearchInput').value=''
 searchEveryTask()
 if(!todos.some(t=>!t.archived))document.getElementById('todoInput').focus()
}
function searchEveryTask(){
 activeTagFilter=null
 currentSubjectFilter='all'
 todoKind='all'
 searchQuery=document.getElementById('todoSearchInput').value.trim().toLowerCase()
 document.querySelectorAll('.subject-switch-btn').forEach(btn=>btn.classList.toggle('active',btn.textContent.trim()==='All'))
 window.v7SetFilter?.('all')
 filterTodos('all')
 updateTagFilters()
 document.getElementById('searchClearBtn')?.style.setProperty('display',searchQuery?'flex':'none')
}
function updateDesk(){
 const hour=new Date().getHours()
 const sky=document.querySelector('.salute h1 i')
 const symbol=hour<5||hour>=18?'moon':'sun'
 if(sky&&sky.getAttribute('data-symbol')!==symbol){
  sky.setAttribute('data-symbol',symbol)
  sky.innerHTML=icon(symbol)
 }
 const has=subjectList.length>0
 const live=lobdellState.isRunning||lobdellState.isPaused
 byId('focusLabel').textContent=lobdellState.isPaused?'Session paused':live?'Session in progress':has&&!window.manualSubject?'Best next move':'Focus session'
 byId('chooseLabel').textContent=has?'Change subject':'Add subjects'
 byId('subjectIcon').innerHTML=icon(has?'layers':'plus')
 byId('freeOption').hidden=false
 byId('freeOption').textContent=has?'Free study':'Free flow'
 byId('startLabel').textContent=live?'Open timer':'Start session'
 byId('v8SuggestedReason').hidden=!has||!!window.manualSubject||!byId('v8SuggestedReason').textContent.trim()||byId('v8SuggestedReason').textContent==='on track'
 const periods=live?lobdellState.durations:[1,2,3].map(i=>LOBDELL_STEPS[i].duration)
 byId('allocationHint').textContent=periods.map((sec,i)=>sec?Math.round(sec/60)+' min '+['focus','process','break'][i]:'').filter(Boolean).join(' · ')
 if(live){
  byId('v8SuggestedSubject').textContent=lobdellState.subject==='Other'?'Free study':lobdellState.subject
  byId('v8SuggestedReason').hidden=true
 }
 const quick=/** @type {HTMLButtonElement} */(document.querySelector('.quickStart'))
 const action=live?'Focus':'Quick 25'
 if(quick.textContent.trim()!==action){
  quick.innerHTML=icon(live?'maximize':'zap')+action
  quick.onclick=()=>{if(lobdellState.isRunning)toggleFocusMode();else window.v8Quick25()}
 }
 if(!getCurrentBlock()&&!getNextBlock()){
  byId('v8NextTitle').textContent='No upcoming blocks'
  byId('v8NextSub').textContent='Plan a study block'
 }else if(getCurrentBlock()){
  const block=getCurrentBlock()
  byId('v8NextTitle').textContent=block.activity||block.subject
  byId('v8NextSub').textContent='Now · until '+block.end
 }
 if(byId('v8TodosPill').textContent==='0'){
  byId('v8TodosBody').textContent='All caught up'
  byId('v8TodosSub').textContent='Add a task'
 }
 if(byId('v8ReviewPill').textContent==='0')byId('v8ReviewSub').textContent='Browse flashcards'
 byId('v8StatStreak').parentElement.title='Best streak: '+(studyStreak?.longest||0)+' days'
 byId('v8StatSessions').nextElementSibling.textContent=lobdellState.sessionsToday===1?'session':'sessions'
}
function deskInit(){
 const items=byId('subjectOptions')
 for(const key of Object.keys(allocation)){
  const btn=document.createElement('button')
  btn.textContent=key==='Other'?'Free study':key
  btn.onclick=()=>{window.manualSubject=key;byId('pickSubject').close();v8Render()}
  items.append(btn)
 }
 const sample=firstSubject()
 for(const value of ['todo: Read chapter 2 due tue','logged 45m '+sample,'card '+sample+' | Question | Answer',sample+' 30']){
  const btn=document.createElement('button')
  btn.textContent=value
  btn.onclick=()=>{const input=document.getElementById('v8CaptureInput');input.value=value;input.dispatchEvent(new Event('input'));input.focus();byId('captureTips').hidden=true}
  byId('captureTips').append(btn)
 }
}
deskInit()
