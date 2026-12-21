// Only roll back keys that were changed by this action and have not been edited again.
function recoverableAction(name){
 const fn=window[name]
 if(typeof fn!=='function')return
 window[name]=function(...args){
  const keys=studyKeys.filter(k=>!k.startsWith('v8_last_'))
  const read=()=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)]))
  const before=read()
  const result=fn.apply(this,args)
  const after=read()
  const changed=keys.filter(k=>before[k]!==after[k])
  if(changed.length){
   const undo=()=>{
    if(changed.some(k=>localStorage.getItem(k)!==after[k]))return showToast('These records have changed since the edit. Your latest changes are safe.','warning')
    try{
     studyBackup.apply(Object.fromEntries(changed.map(k=>[k,before[k]])))
     location.reload()
    }catch{showToast('Unable to restore the records. Check available storage.','error')}
   }
   if(name==='saveSubjects'){
    try{sessionStorage.setItem('previousSubjects',JSON.stringify([before.study_subjects_v1,after.study_subjects_v1]))}catch{}
   }else showToast('Changes saved','info',{label:'Undo',fn:undo})
  }
  return result
 }
}
for(const name of ['deleteSemester','deleteMarksSubject','deleteComponent','deleteExam','removeExamTopic','marksScenarioDelete','v7DeleteDeadline','ttRemoveClass','ttRemoveMakeup','attRemoveResult','deleteSubject','deleteArchivedSubject','archiveSubject','deleteCustomTemplate','deleteSubtask','clearArchive','removeLink','confirmWeeklyReset','resetSettings','saveSubjects','copyDaySchedule'])recoverableAction(name)
try{
 const prev=sessionStorage.getItem('previousSubjects')
 if(prev){
  const [before,after]=JSON.parse(prev)
  sessionStorage.removeItem('previousSubjects')
  addEventListener('load',()=>showToast('Subjects saved','success',{label:'Undo',fn:()=>{
   if(localStorage.getItem('study_subjects_v1')!==after)return showToast('Your subjects have changed again','warning')
   localStorage.setItem('study_subjects_v1',before||'[]')
   location.reload()
  }}))
 }
}catch{}
function updatePreferences(){
 const accent=document.getElementById('accentColor').value
 const palette={purple:['#7041bf','#beabff'],green:['#087655','#62dbab'],pink:['#ab295d','#ff94c9'],orange:['#ad460a','#ffb681']}
 const colors=palette[accent]
 const style=document.body.style
 if(colors){style.setProperty('--blue',colors[+(document.documentElement.dataset.mode==='dark')]);style.setProperty('--action',colors[0])}
 else{style.removeProperty('--blue');style.removeProperty('--action')}
 document.body.classList.toggle('reduce-motion',!!(accessibilitySettings.reduceMotion||document.getElementById('reducedMotion')?.checked))
}
addEventListener('load',updatePreferences)
document.addEventListener('change',e=>{if(e.target.closest('#settingsSection'))updatePreferences()})
new MutationObserver(updatePreferences).observe(document.documentElement,{attributes:true,attributeFilter:['data-mode']})
const focusTodo=byId('focusTodoSection')
byId('todosContent')?.prepend(focusTodo)
byId('analyticsSection').after(byId('smartSection'))
byId('smartSection').querySelector('.section-title').textContent='Study insights'
byId('smartSection').querySelector('.section-subtitle').textContent='Subject balance, upcoming deadlines and focus history'
byId('settingsSection').querySelector('.section-header-actions')?.insertAdjacentHTML('beforeend','<button class="btn btn-secondary" onclick="event.stopPropagation();toggleShortcutsHelp()">Keyboard shortcuts</button>')
byId('logsSection').querySelector('.section-header-actions')?.insertAdjacentHTML('beforeend','<button class="btn btn-secondary" onclick="event.stopPropagation();showDailyReviewPrompt()">Daily review</button>')
document.getElementById('v8CaptureInput').placeholder=innerWidth<550?'Try “todo: Read”':'Add a task, log time or create a flashcard…'
byId('srsDeckList').insertAdjacentHTML('beforebegin','<button class="btn btn-primary newCard" onclick="addDeskCard()">+ Add flashcard</button>')
function addDeskCard(){
 const deck=firstSubject()
 v7OpenDeck(deck)
 v7ShowAddCard(deck)
}
function showTotal(){
 const total=Object.keys(scheduleData).reduce((sum,day)=>sum+calculateDayStats(day).study,0)
 byId('scheduleWeeklyTotal').textContent='Scheduled study time this week · '+Number(total.toFixed(2))+'h'
}
new MutationObserver(()=>{if(document.body.dataset.activeTab==='more')showTotal()}).observe(document.body,{attributes:true,attributeFilter:['data-active-tab']})
window.addEventListener('load',showTotal)
// One settings group for theme, type size, density and motion.
const appearance=document.getElementById('themeMode').closest('.settings-grid')
const options=byId('viewNormal').closest('.card')
appearance.append(byId('viewNormal').closest('.setting-item'),byId('autoDailyReview').closest('.setting-item'))
options.before(appearance.closest('.card'))
options.remove()
