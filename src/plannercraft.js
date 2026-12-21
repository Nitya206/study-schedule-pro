;(()=>{
  const schedule=document.getElementById('scheduleContent');
  const tasks=document.getElementById('todosContent');
  if(!schedule || !tasks)return;
  const weekCard=schedule.querySelector('.schedule-nav-card');
  if(!weekCard)return;
  const overview=document.createElement('div');
  overview.className='week-load-heading';
  overview.innerHTML='<span>Week at a glance</span><strong></strong>';
  weekCard.prepend(overview);
  const minutes=time=>{
    const [h,m]=String(time).trim().split(':').map(Number);
    return h*60+m;
  };
  function paintWeek(){
    let total=0;
    for(const button of weekCard.querySelectorAll('.day-btn')){
      const day=button.getAttribute('onclick')?.match(/switchDay\('([^']+)'\)/)?.[1];
      if(!day)continue;
      const slots=scheduleData[day]?.slots||[];
      const track=document.createElement('span');
      track.className='week-load-track';
      track.setAttribute('aria-hidden','true');
      const scheduled=new Set();
      for(const slot of slots){
        const [from,to]=String(slot.time).split('-').map(minutes);
        if(!Number.isFinite(from)||!Number.isFinite(to))continue;
        const end=to<from?to+1440:to;
        const type=slot.type==='class'?'class':slot.type==='study'?'study':slot.type==='break'?'break':'other';
        if(type!=='break')total+=end-from;
        for(let index=0;index<12;index++){
          const start=index*120;
          // The two-hour cells indicate occupancy, including overnight blocks.
          if(Math.max(from,start)<Math.min(end,start+120) || (end>1440&&start<end-1440))scheduled.add(index);
        }
      }
      for(let index=0;index<12;index++){
        const cell=document.createElement('i');
        cell.classList.toggle('occupied',scheduled.has(index));
        track.append(cell);
      }
      const previous=button.querySelector('.week-load-track');
      if(previous)previous.replaceWith(track);
      else button.append(track);
      button.setAttribute('title',(button.getAttribute('aria-label')||day)+' · '+scheduled.size+' occupied two-hour windows');
    }
    overview.querySelector('strong').textContent=total?Math.round(total/60*10)/10+'h planned activity':'No blocks planned';
  }
  const meta=schedule.querySelector('.schedule-meta-card');
  const agenda=schedule.querySelector('.schedule-timeline-card');
  const dayHeader=schedule.querySelector('.day-header');
  const dayStats=document.getElementById('dayStats');
  const phone=window.matchMedia('(max-width:760px)');
  const wide=window.matchMedia('(min-width:1000px)');
  // Keep the existing controls and statistics in one contiguous agenda on
  // small screens, and pair the statistics with the agenda on desktop.
  function arrangeDay(){
    if(!meta||!agenda||!dayHeader||!dayStats)return;
    const populated=!schedule.classList.contains('daily-empty-day');
    if(phone.matches&&populated){
      if(dayHeader.parentElement!==agenda)agenda.prepend(dayHeader);
    }else if(dayHeader.parentElement!==meta){
      meta.prepend(dayHeader);
    }
    if(wide.matches&&populated){
      if(dayStats.parentElement!==agenda)agenda.append(dayStats);
    }else if(dayStats.parentElement!==meta){
      meta.append(dayStats);
    }
  }
  phone.addEventListener('change',arrangeDay);
  wide.addEventListener('change',arrangeDay);
  const currentRenderSchedule=renderSchedule;
  Object.assign(window,{renderSchedule:function(){currentRenderSchedule();paintWeek();arrangeDay();}});
  // Display counts using the existing filter predicates and active list scope.
  function paintTasks(){
    const available=todos.filter(t=>!t.archived);
    tasks.querySelectorAll('#todoList .todo-item.priority-high .todo-meta').forEach(meta=>{
      if(meta.querySelector('.craft-priority'))return;
      const badge=document.createElement('span');
      badge.className='craft-priority';
      badge.textContent='High priority';
      meta.prepend(badge);
    });
    const scoped=available.filter(t=>{
      const kindMatch=todoKind==='study'?t.kind!=='other'&&t.kind!=='shopping':todoKind==='other'?t.kind==='other':todoKind==='shopping'?t.kind==='shopping':true;
      const queryMatch=!searchQuery||[t.task,t.subject,t.priority].some(value=>String(value||'').toLowerCase().includes(searchQuery));
      return kindMatch&&queryMatch&&(!activeTagFilter||t.subject===activeTagFilter||t.priority===activeTagFilter);
    });
    const today=localDate();
    const values={
      all:scoped.length,
      today:scoped.filter(t=>todoInToday(t,today)).length,
      urgent:scoped.filter(t=>t.priority==='High'&&!t.completed).length,
      overdue:scoped.filter(t=>!t.ritual&&t.dueDate&&t.dueDate<today&&!t.completed&&!t.notDone).length,
      notdone:scoped.filter(t=>t.notDone&&!t.completed).length
    };
    for(const button of tasks.querySelectorAll('#todoFilters button')){
      const key=button.getAttribute('onclick')?.match(/filterTodos\('([^']+)'/)?.[1];
      if(!key||!(key in values))continue;
      let badge=button.querySelector('.craft-filter-count');
      if(!badge){
        badge=document.createElement('span');
        badge.className='craft-filter-count';
        button.append(badge);
      }
      badge.textContent=String(values[key]);
    }
  }
  const currentRenderTodos=renderTodos;
  Object.assign(window,{renderTodos:function(){currentRenderTodos();paintTasks();}});
  document.addEventListener('studyview',event=>{
    const route=/** @type {CustomEvent} */(event).detail;
    if(route==='schedule'){paintWeek();arrangeDay();}
    if(route==='todos')paintTasks();
  });
  paintWeek();
  arrangeDay();
  paintTasks();
})();
