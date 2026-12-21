;(()=>{
 const controls=byId('tideControls')
 const modePicker=byId('tideModes')
 const heading=byId('tideMode')
 for(const button of modePicker.querySelectorAll('button')){
  const artwork=document.createElement('span')
  artwork.className='preferencePreview'
  artwork.setAttribute('aria-hidden','true')
  artwork.innerHTML=`<svg viewBox="0 0 120 100" preserveAspectRatio="xMidYMid slice">
   <defs><linearGradient id="sample-${button.value}" x1="0" x2="0" y2="1"><stop stop-color="var(--high)"/><stop offset=".7" stop-color="var(--low)"/><stop offset="1" stop-color="var(--high)"/></linearGradient></defs>
   <rect width="120" height="100" fill="url(#sample-${button.value})"/>
   <circle cx="86" cy="26" r="10" fill="#fffae0"/>
   <path fill="var(--far)" d="M0 29L19 38 36 27 60 56 70 50 76 55 101 32 120 45V71H0Z"/>
   <path fill="var(--near)" d="M0 39L12 52 26 48 39 58 64 67 88 59 102 46 120 35V71H0Z"/>
   <path fill="var(--near)" opacity=".4" d="M0 72H120V98L92 80 61 73 30 79 0 96Z"/>
   <path stroke="#fff" opacity=".65" d="M6 72h97M50 78h22M62 81h19M34 86h23M66 91h9"/>
  </svg>`
  const label=button.textContent.trim()
  button.setAttribute('aria-label',label)
  const caption=document.createElement('span')
  caption.className='preferenceCaption'
  caption.textContent=label
  button.replaceChildren(artwork,caption)
 }
 const appearanceLabel=controls.querySelector('.tideAppearance > div > span:first-child')
 if(appearanceLabel){
  const title=document.createElement('h3')
  title.className='preferenceAppearanceTitle'
  title.textContent='Appearance'
  appearanceLabel.replaceWith(title)
 }
 heading.setAttribute('role','status')
 const nav=byId('tideIndex')
 const group=byId('tideGroups')
 const sections=Array.from(group.children)
 const labels=['Manage your curriculum','Hours and sessions','Text and display','Week and timetable','Reminders and alerts','Guidance and automation','Comfort and motion','Customize navigation','Backup and recovery']
 for(const [index,section] of sections.entries()){
  const title=section.querySelector('h3')
  if(!title)continue
  section.setAttribute('data-preference-group',String(index))
  const button=title.querySelector('button')
  if(button){
   const subtitle=document.createElement('small')
   subtitle.className='preferenceGroupDetail'
   subtitle.textContent=labels[index]||''
   const text=button.firstChild
   if(text){
    const name=document.createElement('span')
    name.className='preferenceGroupName'
    name.textContent=text.textContent
    name.append(subtitle)
    button.replaceChild(name,text)
   }
  }
 }
 const subjectHint=sections[0]?.querySelector(':scope > .setting-hint')
 if(subjectHint)subjectHint.textContent='Set your subjects and weekly study targets. These power your whole planner.'
 const target=byId('goalReadout')
 if(target){
  const goalHeading=target.closest('.setting-item')?.querySelector('.setting-label')
  if(goalHeading)goalHeading.classList.add('preferenceGoalTitle')
 }
 for(const item of group.querySelectorAll('.setting-item')){
  const label=item.querySelector('.setting-label')
  const input=item.querySelector('input:not([type=hidden]),select')
  if(label instanceof HTMLLabelElement&&input instanceof HTMLElement&&input.id&&!item.querySelector('.goalDays')&&!label.htmlFor)label.htmlFor=input.id
 }
 const buttons=Array.from(nav.querySelectorAll('button'))
 for(const [index,button] of buttons.entries()){
  if(button instanceof HTMLButtonElement&&sections[index]){
   const section=sections[index]
   if(!section.id)section.id='preferenceGroup'+index
   button.setAttribute('aria-controls',section.id)
  }
 }
})()

// Show how the draft distributes study time before saving it.
;(()=>{
 const editor=byId('subjectsEditor')
 const bar=document.createElement('div')
 bar.id='courseLoad'
 editor.before(bar)
 function updateLoad(){
  const rows=Array.from(editor.querySelectorAll('input[type=number]'),el=>{
   const hours=Number(/** @type {HTMLInputElement} */(el).value)
   const name=el.parentElement.querySelector('input').value.trim()
   return {hours,name}
  }).filter(row=>row.hours>0&&Number.isFinite(row.hours))
  bar.hidden=rows.length<2
  bar.replaceChildren()
  if(bar.hidden)return
  const total=rows.reduce((sum,r)=>sum+r.hours,0)
  rows.forEach(({hours,name},i)=>{
   const segment=document.createElement('span')
   segment.style.flexGrow=String(hours)
   segment.style.background=['var(--blue)','#739cda','#d1975c','#a384c7'][i%4]
   segment.title=(name||'Subject')+' · '+Math.round(100*hours/total)+'% of target hours'
   bar.append(segment)
  })
 }
 new MutationObserver(updateLoad).observe(editor,{childList:true})
 editor.addEventListener('input',updateLoad)
 updateLoad()
})()

;(()=>{
 const shortcuts=byId('settingsSection').querySelector('.section-header-actions button[onclick*="Shortcuts"]')
 const select=document.createElement('select')
 select.id='settingsJump'
 select.setAttribute('aria-label','Jump to settings section')
 select.add(new Option('Sections',''))
 const targets=Array.from(byId('tideIndex').querySelectorAll('button'))
 targets.forEach((target,i)=>select.add(new Option(target.textContent,String(i))))
 select.onchange=()=>{
  if(!select.value)return
  const target=targets[Number(select.value)]
  select.value=''
  const search=byId('settingFinder').querySelector('input')
  if(search.value){search.value='';search.dispatchEvent(new Event('input'))}
  target?.click()
 }
 if(shortcuts){
  shortcuts.setAttribute('aria-label','Keyboard shortcuts')
  shortcuts.setAttribute('title','Keyboard shortcuts')
  shortcuts.classList.add('shortcutHelp')
  shortcuts.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M5 9h2m2 0h2m2 0h2m2 0h2M5 12h2m2 0h2m2 0h2m2 0h2M8 15h8"/></svg>')
  shortcuts.before(select)
 }
})()
