;(()=>{
  const schedule = document.getElementById('scheduleContent');
  const taskList = document.getElementById('todoList');
  if (!schedule || !taskList) return;

  const actionRow= schedule.querySelector('.day-header-buttons');
  if(actionRow){
    const more=document.createElement('details');
    more.className='day-tools';
    const summary=document.createElement('summary');
    summary.textContent='Day tools';
    more.append(summary);
    const menu=document.createElement('div');
    menu.className='day-tools-menu';
    for(const action of Array.from(actionRow.querySelectorAll('button'))){
      if(action.getAttribute('onclick')!=='openEditScheduleModal()' && action.getAttribute('onclick')!=='showDailyPlanner()') menu.append(action);
    }
    more.append(menu);
    menu.addEventListener('click',()=>{more.open=false;});
    actionRow.append(more);
  }
  const axis = document.createElement('section');
  axis.className = 'day-instrument';
  axis.setAttribute('aria-label','Daily time scale');
  axis.innerHTML = '<div class="daily-instrument-heading"><strong>Day timeline</strong><span class="daily-axis-summary"></span></div><div class="daily-axis-grid"></div><p class="daily-axis-hint">Tap a time to plan a block.</p><div class="daily-axis-legend"><span><i class="daily-class"></i> Class</span><span><i class="daily-study"></i> Study</span><span><i class="daily-break"></i> Break</span><span><i class="daily-other"></i> Other</span><span class="daily-now-key"><i></i> Now</span></div>';
  document.getElementById('dayStats')?.before(axis);
  const axisGrid = axis.querySelector('.daily-axis-grid');
  const agendaHeading = document.createElement('div');
  agendaHeading.className = 'daily-agenda-heading';
  agendaHeading.innerHTML = '<strong>Day agenda</strong><span></span>';
  document.getElementById('timeSlots')?.before(agendaHeading);
  const summary = axis.querySelector('.daily-axis-summary');
  const marker = document.createElement('span');
  marker.className = 'daily-now';
  marker.setAttribute('aria-hidden','true');
  const dayBrief = document.createElement('div');
  dayBrief.className = 'daily-brief';
  axis.querySelector('.daily-instrument-heading')?.after(dayBrief);
  const nextLabel = document.createElement('span');
  nextLabel.className = 'daily-brief-label';
  const nextActivity = document.createElement('strong');
  const nextTime = document.createElement('span');
  nextTime.className = 'daily-brief-time';
  dayBrief.append(nextLabel,nextActivity,nextTime);
  /** @type {{start:number,end:number,type:string,activity:string}[]} */
  let currentIntervals = [];
  let extentStart = 0, extentEnd = 1440;
  function describeDay(){
    const now=new Date();
    const minute=now.getHours()*60+now.getMinutes();
    const today=currentDay===getCurrentDayKey();
    const upcoming=currentIntervals.filter(s=>!today||s.end>minute).sort((a,b)=>a.start-b.start);
    const next=upcoming[0];
    if(next){
      nextLabel.textContent=today?(next.start<=minute?'IN PROGRESS':'NEXT BLOCK'):'FIRST BLOCK';
      nextActivity.textContent=next.activity;
      nextTime.textContent=timeLabel(next.start)+' – '+timeLabel(next.end)+' · '+(next.end-next.start)+'m';
    }else{
      nextLabel.textContent=today?'TODAY':'SELECTED DAY';
      nextActivity.textContent=currentIntervals.length?'All planned blocks passed':'Open day';
      nextTime.textContent=currentIntervals.length?'Review your timetable':'Choose a time below';
    }
  }
  const clockMinutes = time => {
    const [hour, minute] = time.split(':').map(Number);
    return hour * 60 + minute;
  };
  const timeLabel = minutes => {
    const value = ((Math.round(minutes) % 1440) + 1440) % 1440;
    return String(Math.floor(value / 60)).padStart(2,'0')+':'+String(value%60).padStart(2,'0')+(minutes>=1440?' +1d':minutes<0?' −1d':'');
  };
  const position = value => 100*(value-extentStart)/(extentEnd-extentStart);
  function moveMarker(){
    describeDay();
    if (!marker.isConnected || !axisGrid?.contains(marker)) return;
    const now = new Date();
    const value = 60 * now.getHours()+now.getMinutes();
    marker.style.left = position(value)+'%';
    marker.title = 'Now '+timeLabel(value);
  }
  /** @param {number} hour */
  function planAt(hour){
    const start=((hour%24)+24)%24;
    openEditScheduleModal();
    if(scheduleData[currentDay]?.slots?.length) addEditSlotRow();
    const row=document.querySelector('#editSlotRows .edit-slot-row:last-child');
    const from=row?.querySelector('.edit-slot-start');
    const to=row?.querySelector('.edit-slot-end');
    const activity=row?.querySelector('.edit-slot-activity');
    const overnight=row?.querySelector('.edit-slot-overnight');
    if(from instanceof HTMLInputElement) from.value=String(start).padStart(2,'0')+':00';
    if(to instanceof HTMLInputElement)to.value=String((start+1)%24).padStart(2,'0')+':00';
    if(overnight instanceof HTMLInputElement)overnight.checked=start===23;
    if(activity instanceof HTMLInputElement)activity.focus();
  }
  function plotDay(){
    if (!currentDay || !axisGrid || !summary) return;
    const slots = scheduleData[currentDay]?.slots || [];
    schedule.classList.toggle('daily-empty-day',slots.length===0);
    const editor=actionRow?.querySelector('button[onclick="openEditScheduleModal()"]');
    if(editor) editor.textContent=slots.length?'Edit schedule':'+ Add first block';
    const emptyBlock=schedule.querySelector('.schedule-empty');
    if(!slots.length && emptyBlock){
      const fallback=emptyBlock.querySelector('button[onclick="openEditScheduleModal()"]');
      fallback?.remove();
      if(!emptyBlock.querySelector('.schedule-glass')){
        const glass=document.createElement('div');
        glass.className='schedule-glass';
        glass.setAttribute('aria-hidden','true');
        glass.innerHTML=`<svg viewBox="0 0 260 210" fill="none"><defs><linearGradient id="scheduleglass" x2="1" y2="1"><stop stop-color="#dafff1" stop-opacity=".6"/><stop offset="1" stop-color="#669eac" stop-opacity=".14"/></linearGradient><filter id="scheduleshadow"><feDropShadow dx="0" dy="12" stdDeviation="9" flood-color="#081d28" flood-opacity=".27"/></filter></defs><ellipse cx="130" cy="185" rx="112" ry="15" fill="#8ed6ca" opacity=".08"/><ellipse cx="130" cy="184" rx="103" ry="13" stroke="#87b7be" stroke-opacity=".38"/><g transform="translate(39 18) rotate(-8 85 75)" filter="url(#scheduleshadow)"><rect width="184" height="150" rx="22" fill="url(#scheduleglass)" stroke="#9dded3" stroke-opacity=".7"/><rect x="8" y="9" width="168" height="132" rx="17" stroke="#d4f7ed" stroke-opacity=".38"/><path d="M38 10V-3M142 10V-3" stroke="#9dded3" stroke-width="8" stroke-linecap="round"/><path d="M18 39h146M18 69h146M18 98h146M59 40v89M104 40v89M145 40v89" stroke="#d0f2ec" stroke-opacity=".65"/><rect x="23" y="46" width="32" height="17" rx="4" fill="#9dded3"/><rect x="65" y="75" width="73" height="17" rx="4" fill="#7fb2e4" fill-opacity=".77"/><rect x="108" y="105" width="33" height="17" rx="4" fill="#ffc185" fill-opacity=".8"/></g><circle cx="213" cy="143" r="26" fill="#a8ddd1" stroke="#d7fff0" filter="url(#scheduleshadow)"/><path d="M213 131v24M201 143h24" stroke="#28605f" stroke-width="3" stroke-linecap="round"/></svg>`;
        emptyBlock.prepend(glass);
      }
    }
    agendaHeading.hidden = !slots.length;
    agendaHeading.querySelector('span').textContent = slots.length + (slots.length===1?' block':' blocks');
    const intervals = slots.flatMap((slot,index)=>{
      const [a,b] = String(slot.time).split('-');
      const start = clockMinutes(a);
      let end = b ? clockMinutes(b) : start;
      if (!Number.isFinite(start) || !Number.isFinite(end)) return [];
      if (end<start) end+=1440;
      const key = currentDay+'-'+index;
      const offset = Number(adjustments[key]) || 0;
      const choice = bufferChoices[key] || settings?.defaultBuffer;
      const type = slot.type==='class'&&skippedSlots[key]?'study':slot.type==='buffer'&&choice?choice:slot.type;
      return [{start:start+offset,end:end+offset,type,activity:skippedSlots[key]&&slot.type==='class'?'Study Time':slot.activity}];
    });
    currentIntervals=intervals;
    describeDay();
    extentStart = Math.min(0,Math.floor(Math.min(0,...intervals.map(s=>s.start))/360)*360);
    extentEnd = Math.max(1440,Math.ceil(Math.max(1440,...intervals.map(s=>s.end))/360)*360);
    summary.textContent = intervals.length+' '+(intervals.length===1?'block':'blocks')+' planned';
    axisGrid.replaceChildren();
    const scale = document.createElement('div');
    scale.className='daily-tick-labels';
    scale.setAttribute('aria-hidden','true');
    for(let time=extentStart;time<=extentEnd;time+=360){
      const tick=document.createElement('span');
      tick.textContent=time===1440&&extentEnd===1440?'24':String(((time/60)%24+24)%24).padStart(2,'0')+(time>=1440&&extentEnd>1440?'⁺':'');
      tick.style.left=position(time)+'%';
      if(time===extentStart) tick.className='first';
      if(time===extentEnd) tick.className='last';
      scale.append(tick);
    }
    axisGrid.append(scale);
    const plot=document.createElement('div');
    plot.className='daily-plot';
    for(let i=extentStart;i<=extentEnd;i+=60){
      const tick=document.createElement('i');
      tick.className=i%360===0?'major':'minor';
      tick.style.left=position(i)+'%';
      tick.setAttribute('aria-hidden','true');
      plot.append(tick);
    }
    const lanes = ['class','study','break','other'];
    for(const lane of lanes){
      const track=document.createElement('div');
      track.className='daily-track';
      track.dataset.lane=lane;
      const blocks=intervals.filter(s=>(lanes.includes(s.type)?s.type:'other')===lane).sort((a,b)=>a.start-b.start);
      const ends=[];
      for(const block of blocks){
        let row=ends.findIndex(end=>end<=block.start);
        if(row<0) row=ends.length;
        ends[row]=block.end;
        const bar=document.createElement('span');
        bar.className='daily-interval daily-'+lane+(block.start===block.end?' point':'');
        bar.title=String(block.activity)+' · '+timeLabel(block.start)+(block.start===block.end?'':'–'+timeLabel(block.end));
        bar.setAttribute('aria-label',bar.title);
        // Full names remain available in the agenda and tooltip. Short or
        // overlapping blocks stay readable by keeping their marks unlabelled.
        if (block.end-block.start>=180) {
          const title=document.createElement('span');
          title.className='daily-interval-title';
          title.textContent=String(block.activity);
          bar.append(title);
        }
        bar.style.left=position(block.start)+'%';
        bar.style.width=Math.max(0,position(block.end)-position(block.start))+'%';
        bar.style.top=(row*24+6)+'px';
        track.append(bar);
      }
      track.style.height=Math.max(33,ends.length*24+10)+'px';
      track.setAttribute('role','group');
      track.setAttribute('aria-label',lane);
      plot.append(track);
    }
    const hours=document.createElement('div');
    hours.className='daily-hour-buttons';
    hours.setAttribute('aria-label','Add a block at a time');
    for(let time=0;time<24;time+=3){
      const button=document.createElement('button');
      button.type='button';button.textContent=String(time).padStart(2,'0');
      button.setAttribute('aria-label','Add block at '+button.textContent+':00');
      button.title='Add block at '+button.textContent+':00';
      button.onclick=()=>planAt(time);
      hours.append(button);
    }
    plot.addEventListener('click',event=>{
      const box=plot.getBoundingClientRect();
      const time=Math.floor((extentStart+(event.clientX-box.left)/box.width*(extentEnd-extentStart))/60);
      planAt(time);
    });
    axisGrid.append(plot,hours);
    const isToday=currentDay===getCurrentDayKey();
    axis.classList.toggle('day-is-today',isToday);
    if(isToday){plot.append(marker);moveMarker();}
    const cursor=document.createElement('span');
    cursor.className='daily-cursor';
    cursor.setAttribute('aria-hidden','true');
    plot.append(cursor);
    plot.addEventListener('pointermove',event=>{
      if(event.pointerType!=='mouse')return;
      const box=plot.getBoundingClientRect();
      const fraction=Math.min(.999,Math.max(0,(event.clientX-box.left)/box.width));
      const time=Math.floor((extentStart+fraction*(extentEnd-extentStart))/60)*60;
      cursor.style.left=position(time)+'%';
      cursor.textContent=timeLabel(time);
      cursor.classList.toggle('daily-cursor-end',fraction>.75);
      cursor.hidden=false;
    });
    cursor.hidden=true;
    plot.addEventListener('pointerleave',()=>{cursor.hidden=true;});
  }
  const previousSchedule=renderSchedule;
  Object.assign(window,{renderSchedule:function(){previousSchedule();plotDay();}});

  const progress=document.createElement('section');
  progress.className='task-instrument';
  progress.setAttribute('aria-label','Completion across all saved tasks');
  progress.innerHTML='<div class="task-meter" aria-hidden="true"><span></span></div><div class="task-reading"><span class="task-reading-label">Task completion</span><strong class="task-done-count"></strong><span class="task-reading-detail"></span></div><div class="task-scale" aria-hidden="true"><div class="task-scale-track"><i></i></div><div><span>0%</span><span>50%</span><span>100%</span></div></div>';
  const form=document.querySelector('#todosContent > .card:has(.add-todo-form)');
  form?.before(progress);
  const onboarding=document.createElement('div');
  onboarding.className='task-onboarding';
  onboarding.innerHTML=`<div class="task-intro"><h3>Start with one task.</h3><p>Capture what needs doing, then set a due date or study time.</p></div>
<svg class="task-glass-stack" aria-hidden="true" viewBox="0 0 420 256" fill="none">
<defs><linearGradient id="taskback" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#9dded3" stop-opacity=".4"/><stop offset="1" stop-color="#5c9aaf" stop-opacity=".05"/></linearGradient>
<linearGradient id="taskfront" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#d6f4e9" stop-opacity=".75"/><stop offset="1" stop-color="#75b9c7" stop-opacity=".22"/></linearGradient><filter id="taskshadow"><feDropShadow dx="0" dy="14" stdDeviation="14" flood-color="#081c27" flood-opacity=".3"/></filter>
<linearGradient id="taskcheck" x2="1" y2="1"><stop stop-color="#d9fff2"/><stop offset="1" stop-color="#599f9d"/></linearGradient></defs>
<ellipse cx="228" cy="218" rx="146" ry="27" fill="#668f99" opacity=".1"/><ellipse cx="228" cy="219" rx="139" ry="20" stroke="#8ed6ca" stroke-opacity=".25"/>
<g transform="translate(111 42) rotate(-13 98 70)"><rect x="0" y="0" width="186" height="140" rx="20" fill="url(#taskback)" stroke="#8bb7c4" stroke-opacity=".65"/>
<path d="M24 33h83m-83 21h130m-130 15h87" stroke="#9ed8cf" stroke-opacity=".24" stroke-width="3" stroke-linecap="round"/></g>
<g transform="translate(150 31) rotate(12 100 80)" filter="url(#taskshadow)"><rect x="0" y="0" width="190" height="156" rx="21" fill="url(#taskback)" stroke="#aed8d0" stroke-opacity=".7"/><rect x="16" y="20" width="158" height="115" rx="14" stroke="#8fc7d0" stroke-opacity=".3"/></g>
<g transform="translate(104 71) rotate(-5 105 65)" filter="url(#taskshadow)"><rect x="0" y="0" width="214" height="136" rx="22" fill="url(#taskfront)" stroke="#d3f5ed" stroke-opacity=".85"/><rect x="7" y="7" width="200" height="122" rx="18" stroke="#d3f5ed" stroke-opacity=".35"/><rect x="24" y="27" width="30" height="30" rx="9" stroke="#b5e5d8" stroke-width="2"/><path d="m31 42 7 7 13-15" stroke="#e5fff4" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M69 36h98m-98 13h71" stroke="#e3fff7" stroke-width="3" stroke-opacity=".65" stroke-linecap="round"/>
<rect x="24" y="78" width="30" height="30" rx="9" stroke="#bde9e4" stroke-width="2" stroke-opacity=".8"/><path d="M69 87h98m-98 13h77" stroke="#e3fff7" stroke-width="3" stroke-opacity=".48" stroke-linecap="round"/></g>
<circle cx="319" cy="176" r="33" fill="url(#taskcheck)" stroke="#e0fff0" filter="url(#taskshadow)"/><path d="m306 176 9 9 18-20" stroke="#235e62" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M58 102h21m-11-10v20M365 63h18m-9-9v18" stroke="#8ed6ca" stroke-opacity=".54" stroke-linecap="round"/>
</svg>`;
  form?.prepend(onboarding);
  const shortcutHint=document.createElement('span');
  shortcutHint.className='task-capture-hint';
  shortcutHint.innerHTML='Press <kbd>Enter</kbd> to add';
  form?.querySelector('.add-todo-form')?.append(shortcutHint);
  const timer=document.querySelector('#todosContent > .card:has(.timer-presets)');
  const listCard=taskList.closest('.card');
  if(timer && listCard) listCard.after(timer);
  // Preserve the subject filter alongside the task list.
  const subjectSwitch=document.getElementById('subjectQuickSwitch');
  if(subjectSwitch && listCard){
    const label=subjectSwitch.previousElementSibling;
    const smart=document.getElementById('smartFilterBar');
    if(label) label.textContent='Subject filter';
    if(label && smart) smart.before(label,subjectSwitch);
  }
  if(listCard) {
    const extra=document.createElement('details');
    extra.className='task-advanced';
    const heading=document.createElement('summary');
    heading.textContent='More filters & tools';
    extra.append(heading);
    const tag=document.getElementById('tagFilters');
    const smart=document.getElementById('smartFilterBar');
    const label=subjectSwitch?.previousElementSibling;
    if(label)extra.append(label);
    if(subjectSwitch)extra.append(subjectSwitch);
    if(tag)extra.append(tag);
    if(smart)extra.append(smart);
    const additional=document.createElement('div');
    additional.className='task-list-tools';
    for(const action of Array.from(document.querySelectorAll('#todoFilters button'))){
      if(!action.getAttribute('onclick')?.startsWith('filterTodos(')){
        if(action instanceof HTMLElement)action.style.marginLeft='';
        additional.append(action);
      }
    }
    extra.append(additional);
    taskList.before(extra);
  }
  const search=document.querySelector('#todosContent .todo-search-container');
  const library=document.createElement('details');
  library.className='task-library';
  library.innerHTML='<summary>Task library & filters</summary>';
  if(search && listCard){
    search.before(library);
    library.append(listCard);
    listCard.prepend(search);
  }
  const timerTools=document.createElement('details');
  timerTools.className='task-library task-timer-library';
  timerTools.innerHTML='<summary>Quick timer presets</summary>';
  if(timer){
    timer.before(timerTools);
    timerTools.append(timer);
  }
  const allocationPanel=document.querySelector('#todosContent>.card:has(.allocation-list)');
  const allocationDetails=document.createElement('details');
  allocationDetails.className='task-library task-allocation-library';
  allocationDetails.innerHTML='<summary>Subject progress</summary>';
  if(allocationPanel){allocationPanel.before(allocationDetails);allocationDetails.append(allocationPanel);}
  // Keep existing buttons and handlers while giving task controls a consistent icon set.
  const taskIcons = {
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
    check:'<path d="m5 12 4 4 10-10"/>',
    cross:'<path d="m6 6 12 12M18 6 6 18"/>',
    pin:'<path d="m15 4 5 5-4 2-2 5-2 1-5-5 1-2 5-2 2-4ZM11 16l-7 5"/>',
    subtask:'<rect x="5" y="4" width="14" height="16" rx="2"/><path d="m8 10 2 2 3-4M13 15h3M8 15h2"/>',
    focus:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',
    link:'<path d="M10 14l4-4M7 16l-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0M14 8l1-1a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0" transform="translate(1 0)"/>',
    trash:'<path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 10v6M14 10v6"/>',
    study:'<path d="M4 5h7a3 3 0 0 1 3 3v12a3 3 0 0 0-3-3H4zM14 8a3 3 0 0 1 3-3h3v12h-3a3 3 0 0 0-3 3"/>',
    other:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 9h8M8 13h5"/>',
    money:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h1M17 12h1"/>',
    calendar:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>',
    clock:'<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>'
  };
  function taskIcon(name){
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    icon.setAttribute('viewBox','0 0 24 24');
    icon.setAttribute('fill','none');
    icon.setAttribute('stroke','currentColor');
    icon.setAttribute('stroke-width','1.75');
    icon.setAttribute('stroke-linecap','round');
    icon.setAttribute('stroke-linejoin','round');
    icon.setAttribute('aria-hidden','true');
    icon.classList.add('task-line-icon');
    icon.innerHTML=taskIcons[name];
    return icon;
  }
  function replaceTaskPrefix(element,name){
    const first=element.firstChild;
    if(first?.nodeType!==Node.TEXT_NODE) return;
    const label=first.textContent.trim().replace(/^\S+\s*/,'');
    first.textContent=label;
    element.prepend(taskIcon(name));
  }
  const searchIcon=search?.querySelector('.todo-search-icon');
  if(searchIcon) searchIcon.replaceChildren(taskIcon('search'));
  const taskNext=document.createElement('div');
  taskNext.className='task-next';
  const taskNextLabel=document.createElement('span');
  const taskNextName=document.createElement('strong');
  const taskNextDate=document.createElement('span');
  taskNext.append(taskNextLabel,taskNextName,taskNextDate);
  progress.append(taskNext);
  let emptyState=null;
  let lastReading='';
  function plotTasks(){
    const live=todos.filter(t=>!t.archived);
    const empty=live.length===0;
    const host=document.getElementById('todosContent');
    host?.classList.toggle('daily-empty-tasks',empty);
    if(emptyState!==empty){
      library.open=!empty;
      emptyState=empty;
    }
    if(empty) timerTools.open=false;
    const count=live.filter(t=>t.completed).length;
    const reading=count+'/'+live.length;
    const percent=live.length?Math.round(100*count/live.length):0;
    progress.style.setProperty('--task-pct',percent+'%');
    const done=progress.querySelector('.task-done-count');
    const detail=progress.querySelector('.task-reading-detail');
    const ring=progress.querySelector('.task-meter span');
    if(done) done.textContent=count+' / '+live.length+' done';
    if(ring) ring.textContent=percent+'%';
    if(detail) detail.textContent=live.length?(live.length-count)+' remaining across all lists':'Add a task to begin';
    const active=live.filter(t=>!t.completed&&!t.notDone);
    const next=active.slice().sort((a,b)=>{
      const aDate=a.dueDate||'9999',bDate=b.dueDate||'9999';
      return aDate.localeCompare(bDate)||(normalizedTaskPriority(a.priority)==='High'?-1:0)-(normalizedTaskPriority(b.priority)==='High'?-1:0);
    })[0];
    taskNextLabel.textContent=next?'Next task':'Queue';
    taskNextName.textContent=next?next.task:(count===live.length?'All caught up':'No open tasks');
    taskNextDate.textContent=next?(next.dueDate?(next.dueDate<localDate()?'Overdue':next.dueDate===localDate()?'Due today':'Due '+next.dueDate):'No due date'):'';
    if(lastReading && reading!==lastReading && document.body.dataset.activeSub==='todos') studyPulse(done,4,230);
    lastReading=reading;
    document.querySelectorAll('#todoKinds button').forEach((button,index)=>{
      const name=['study','other','money'][index];
      if(name) replaceTaskPrefix(button,name);
    });
    taskList.querySelectorAll('.todo-item').forEach(row=>{
      row.querySelectorAll('.todo-action-btn,.todo-mark').forEach(button=>{
        const action=button.getAttribute('onclick')||'';
        const actionIcons={togglePinTodo:'pin',addSubtask:'subtask',setAsFocusTodo:'focus',showDependencyPicker:'link',deleteTodo:'trash'};
        const name=button.classList.contains('tick')?'check':button.classList.contains('cross')?'cross':actionIcons[action.split('(')[0]];
        if(name){
          if(!button.hasAttribute('aria-label')) button.setAttribute('aria-label',button.getAttribute('title')||name);
          button.replaceChildren(taskIcon(name));
        }
      });
      row.querySelectorAll('.due-date-badge,.todo-time-info').forEach(element=>{
        if(element.textContent.trim().startsWith('📅')) replaceTaskPrefix(element,'calendar');
        if(element.textContent.trim().startsWith('⏱')) replaceTaskPrefix(element,'clock');
      });
      if(row.classList.contains('completed')) row.setAttribute('data-state','done');
      else if(row.classList.contains('not-done')) row.setAttribute('data-state','not done');
      else row.setAttribute('data-state','open');
    });
  }
  const previousTasks=renderTodos;
  Object.assign(window,{renderTodos:function(){previousTasks();plotTasks();}});
  document.querySelectorAll('#smartFilterBar .smart-filter-chip').forEach(chip=>{
    chip.setAttribute('tabindex','0');chip.setAttribute('role','button');
    chip.addEventListener('keydown',event=>{
      if(event instanceof window.KeyboardEvent && (event.key==='Enter'||event.key===' ')){
        event.preventDefault();
        if(chip instanceof HTMLElement) chip.click();
      }
    });
  });
  document.addEventListener('studyview',event=>{
    const route=/** @type {CustomEvent} */(event).detail;
    if(route==='schedule'){plotDay();moveMarker();}
    if(route==='todos')plotTasks();
  });
  plotDay();plotTasks();
  // The existing clock refresh owns the now marker as well.
  const previousClock=updateCurrentActivity;
  Object.assign(window,{updateCurrentActivity:function(){previousClock();if(document.body.dataset.activeSub==='schedule')moveMarker();}});
})();
