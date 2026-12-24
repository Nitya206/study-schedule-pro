const byId=id=>document.getElementById(id)
const topbar=document.createElement('header')
topbar.id='mast'
topbar.innerHTML='<div class="mast-inner"><button class="brand" aria-label="Study Schedule Pro, go to Today" onclick="v8GoTo(\'today\')"><i>'+icon('book-open')+'</i><span>Study Schedule <b>Pro</b></span></button><div id="utilities"><button id="colorSwitch" onclick="chooseMode(currentTheme===\'dark\'?\'light\':\'dark\')"></button></div></div>'
document.body.prepend(topbar)
const nav=byId('v8Nav'), utilities=byId('utilities')
utilities.before(nav)
const destinations={today:'panels-top-left',plan:'calendar-days',review:'layers',more:'settings'}
for(const [tab,name] of Object.entries(destinations)){
 const btn=nav.querySelector('[data-tab='+tab+']')
 btn.querySelector('.v8-nav-icon').innerHTML=icon(name)
 btn.setAttribute('aria-label',btn.querySelector('.v8-nav-label').textContent)
}
function mountUtilities(){
 for(const btn of nav.querySelectorAll('.hn-injected,.tsync-navdot,.tpush-navbell')){
  const label=btn.getAttribute('aria-label')||btn.title||'Sync'
  btn.title=label
  btn.setAttribute('aria-label',label)
  if(btn.classList.contains('hn-injected'))btn.innerHTML=icon(label==='Apps'?'layout-grid':'search')
  if(btn.classList.contains('tpush-navbell'))btn.insertAdjacentHTML('afterbegin',icon('bell'))
  utilities.append(btn)
 }
}
new MutationObserver(mountUtilities).observe(nav,{childList:true})
mountUtilities()
function paintMode(){
 syncMode()
 currentTheme=document.documentElement.dataset.mode
 document.body.classList.toggle('light-theme',currentTheme==='light')
 document.getElementById('themeMode').value=preferredMode()
 const next=currentTheme==='light'?'dark':'light'
 const b=byId('colorSwitch')
 b.innerHTML=icon(next==='light'?'sun':'moon')
 b.setAttribute('aria-label',b.title='Switch to '+next+' mode')
 document.querySelector('meta[name=theme-color]').content=currentTheme==='light'?'#f5f7fc':'#101420'
 for(const mode of ['Dark','Light'])byId('theme'+mode)?.classList.toggle('active',currentTheme===mode.toLowerCase())
}
function chooseMode(mode){
 localStorage.setItem('theme',mode)
 settings.themeMode=mode
 paintMode()
}
// Without a saved choice the app follows the system, and saving another setting keeps that.
settingDefaults.themeMode='auto'
if(!localStorage.getItem('theme')&&!JSON.parse(localStorage.getItem('settings_v4')||'{}')?.themeMode)settings.themeMode='auto'
paintMode()
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',paintMode)
window.addEventListener('storage',e=>{if(e.key==='theme')paintMode()})
const sections={schedule:'schedule',todos:'todos',lobdell:'timer',exam:'exams',attendance:'attendance',marks:'marks',srs:'srs',analytics:'analytics',logs:'logs',settings:'settings',currentBlockBar:'today',dailyGoal:'todos',smart:'analytics'}
function jump(sub){
 const tab=sub==='today'?'today':sub==='settings'?'more':['analytics','logs','srs'].includes(sub)?'review':'plan'
 if(tab!=='today'){v8._currentSub[tab]=sub;localStorage.setItem('v8_last_sub_'+tab,sub)}
 v8GoTo(tab)
 if(document.body.dataset.activeSub!==sub)v8GoSub(sub)
}
function routeSection(section){
 const sub=sections[section.replace(/Section$/,'')]
 if(!sub)return false
 closeCommandPalette()
 jump(sub)
 if(section==='smartSection')byId('smartSection').scrollIntoView()
 return true
}
function openSubjects(){
 jump('settings')
 byId('subjectsEditor').scrollIntoView({block:'center'})
 byId('subjectsEditor').querySelector('input,button')?.focus({preventScroll:true})
}
for(const link of document.querySelectorAll('.skip-link'))link.onclick=e=>{
 e.preventDefault()
 if(link.hash!=='#main-content')jump(link.hash.slice(1).split('-')[0])
 byId('main-content').focus()
}
let refocus=false
byId('v8SubNav').addEventListener('click',()=>refocus=true,true)
function refreshShell(tab,sub){
 for(const item of document.querySelectorAll('#v8Nav button,#v8SubNav button')){
  if(item.classList.contains('active'))item.setAttribute('aria-current','page')
  else item.removeAttribute('aria-current')
 }
 if(refocus)byId('v8SubNav').querySelector('.active')?.focus({preventScroll:true})
 refocus=false
 if(tab==='today')window.v8Render?.()
 document.dispatchEvent(new CustomEvent('studyview',{detail:sub}))
 document.title=(sub==='srs'?'Flashcards':sub[0].toUpperCase()+sub.slice(1))+' · Study Schedule Pro'
}
document.addEventListener('keydown',e=>{
 if(['Enter',' '].includes(e.key)&&e.target.matches('[role=button][tabindex="0"]:not(button,a)')){
  e.preventDefault()
  e.target.click()
 }
})
function accessibleFields(root){
 for(const el of root.querySelectorAll('input:not([type=hidden]),select,textarea')){
  if(el.hasAttribute('aria-label')||el.hasAttribute('aria-labelledby')||el.labels?.length)continue
  const label=el.closest('.setting-item,.form-group')?.querySelector('label')
  if(label&&el.id&&!label.htmlFor){label.htmlFor=el.id;continue}
  const hint=el.placeholder||el.title||el.id.replace(/([A-Z])/g,' $1')||el.name||el.classList[0]
  if(hint)el.setAttribute('aria-label',hint.replace(/[-_]/g,' '))
 }
 for(const el of root.querySelectorAll('div[onclick]:not([role]),span[onclick]:not([role])')){
  if(!el.querySelector('button,input,select,textarea,a')&&!el.className.includes('overlay')&&!el.getAttribute('onclick').includes('stopPropagation')){el.tabIndex=0;el.setAttribute('role','button')}
 }
}
accessibleFields(document)
const dialogSelector='.sched-modal-overlay,.command-overlay.active,.modal-overlay,.modal.active,.auth-modal.active,.srs-modal.open,.srs-modal.active,.shortcuts-dialog.active,.srs-overlay.active,.shortcuts-overlay.active,.scrim'
let modal,modalOpener
const focusables=el=>[...el.querySelectorAll('button:not(:disabled),input:not(:disabled),select,textarea,a[href],[tabindex="0"]')].filter(x=>x.getClientRects().length)
function checkModal(){
 const active=[...document.querySelectorAll(dialogSelector)].filter(x=>x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden').at(-1)
 if(active===modal)return
 if(modal&&!active&&modalOpener?.isConnected&&document.activeElement===document.body)modalOpener.focus({preventScroll:true})
 modal=active
 if(!modal)return
 if(!modal.contains(document.activeElement))modalOpener=document.activeElement
 modal.setAttribute('role','dialog')
 modal.setAttribute('aria-modal','true')
 if(!modal.hasAttribute('aria-label'))modal.setAttribute('aria-label',modal.querySelector('h2,h3,[class*=title]')?.textContent||'Study options')
 if(!modal.contains(document.activeElement))focusables(modal)[0]?.focus({preventScroll:true})
}
new MutationObserver(changes=>{
 let check=false
 for(const change of changes){
  if(change.type==='attributes'){if(change.target===modal||change.target.matches(dialogSelector))check=true;continue}
  for(const node of change.addedNodes)if(node.nodeType===1){
   if(node.isConnected)accessibleFields(node)
   if(node.matches(dialogSelector)||node.querySelector(dialogSelector))check=true
  }
 }
 if(check||modal&&!modal.isConnected)checkModal()
}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style']})
document.addEventListener('keydown',e=>{
 if(!modal)return
 const list=focusables(modal)
 if(e.key==='Tab'&&list.length){
  const i=list.indexOf(document.activeElement)
  if(i===-1||i===(e.shiftKey?0:list.length-1)){
   e.preventDefault();list[e.shiftKey?list.length-1:0].focus()
  }
 }
 if(e.key==='Escape'){
  const cancel=list.find(x=>/^(cancel|close|×|✕|✖|dismiss)$/i.test(x.textContent.trim()))
  if(cancel){e.stopImmediatePropagation();e.preventDefault();cancel.click()}
 }
},true)
for(const section of document.querySelectorAll('body > .card-section,body > #dailyGoalSection'))byId('main-content').append(section)
