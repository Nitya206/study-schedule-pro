;(() => {
  /** @param {string} id */
  const byId = (id) => document.getElementById(id);
  const dateLabel = (date) => date.toLocaleDateString(undefined, {month:'short',day:'numeric'});
  const clamp = (n) => Math.max(0,Math.min(100,n));
  const active = (id) => byId(id)?.classList.contains('v8-show');
  const originalExam = renderExamCountdown;
  const calendarMonth=new Date();calendarMonth.setDate(1);
  /** @param {HTMLElement} host */
  function renderExamCalendar(host) {
    const today=new Date(),year=calendarMonth.getFullYear(),month=calendarMonth.getMonth();
    const planned=exams.filter(ex=>!ex.rating&&!ex.archived).sort((a,b)=>examStartDate(a).getTime()-examStartDate(b).getTime());
    const future=planned.filter(ex=>ex.date>=localDate(today));
    const selectedDate=localDate(year===today.getFullYear()&&month===today.getMonth()?today: new Date(year,month,1));
    const first=new Date(year,month,1),count=new Date(year,month+1,0).getDate(),offset=(first.getDay()+6)%7;
    const page=document.createElement('section');page.className='record-calendar';
    page.classList.toggle('record-calendar-open',!future.length);
    const cells=Array.from({length:Math.ceil((offset+count)/7)*7},(_,i)=>{
      const n=i-offset+1;
      if(n<1||n>count)return '<span class="record-calendar-gap"></span>';
      const date=new Date(year,month,n);
      const dateKey=localDate(date),scheduled=planned.filter(ex=>ex.date===dateKey).length;
      return `<button type="button" data-date="${dateKey}" ${scheduled?'data-event-count="'+scheduled+'"':''} ${dateKey===localDate(today)?'aria-current="date"':''} aria-label="Schedule exam for ${date.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'})}${scheduled?', '+scheduled+' planned':''}"><span>${n}</span>${scheduled?'<i aria-hidden="true"></i>':''}</button>`;
    }).join('');
    page.innerHTML=`<div class="record-calendar-start"><div class="record-date-stack" aria-hidden="true"><svg viewBox="0 0 220 176" class="record-calendar-paper"><rect x="28" y="30" width="170" height="133" rx="18" transform="rotate(-8 113 96)" class="record-paper-shadow"/><rect x="18" y="17" width="170" height="133" rx="18" transform="rotate(5 103 83)" class="record-paper-back"/><rect x="20" y="10" width="170" height="135" rx="17" class="record-paper-front"/><path class="record-paper-band" d="M37 10H173Q190 10 190 27V48H20V27Q20 10 37 10Z"/><path class="record-paper-rings" d="M66 6V25M144 6V25"/><text x="105" y="37" class="record-paper-month" text-anchor="middle">${today.toLocaleDateString(undefined,{month:'long'})}</text><text x="105" y="109" class="record-paper-day" text-anchor="middle">${today.getDate()}</text><path class="record-paper-fold" d="M162 145V132Q162 120 174 120H190"/></svg></div><div class="record-calendar-date"><span class="record-label">Preparation window</span><h3 class="record-calendar-prediction">Choose a date</h3><p class="record-calendar-instruction"></p></div><button type="button" data-add-date class="record-agenda-add">＋ Add exam on this date</button><div class="record-agenda"><div class="record-agenda-top"><strong class="record-agenda-title">Upcoming</strong><span>${future.length} planned</span></div><div class="record-agenda-items"></div></div></div><div class="record-calendar-inner"><div class="record-calendar-head"><strong>${first.toLocaleDateString(undefined,{month:'long',year:'numeric'})}</strong><div class="record-calendar-nav"><button type="button" data-month="-1" aria-label="Previous month">‹</button><button type="button" data-month="1" aria-label="Next month">›</button></div></div><div class="record-calendar-grid">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(w=>`<span class="record-calendar-weekday">${w}</span>`).join('')}${cells}</div></div>`;
    /** @param {string} selected */
    function previewDate(selected){
      const [y,m,d]=selected.split('-').map(Number);
      const preview=new Date(y,m-1,d);
      const days=Math.round((Date.UTC(y,m-1,d)-Date.UTC(today.getFullYear(),today.getMonth(),today.getDate()))/86400000);
      const monthLabel=page.querySelector('.record-paper-month'),dayLabel=page.querySelector('.record-paper-day');
      if(monthLabel)monthLabel.textContent=preview.toLocaleDateString(undefined,{month:'long'});
      if(dayLabel)dayLabel.textContent=String(d);
      const heading=page.querySelector('.record-calendar-prediction');
      if(heading)heading.textContent=days===0?'Today':days>0?days+' day'+(days===1?'':'s')+' to prepare':Math.abs(days)+' day'+(days===-1?'':'s')+' ago';
      const hint=page.querySelector('.record-calendar-instruction');
      if(hint)hint.textContent=preview.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});
      const add=page.querySelector('[data-add-date]');
      if(add){add.setAttribute('data-add-date',selected);add.textContent='＋ Add exam · '+dateLabel(preview);}
      const dateEntries=planned.filter(ex=>ex.date===selected);
      const entries=dateEntries.length?dateEntries:future.slice(0,3);
      const agenda=page.querySelector('.record-agenda-items');
      const agendaTitle=page.querySelector('.record-agenda-title');
      if(agendaTitle)agendaTitle.textContent=dateEntries.length?'On '+dateLabel(preview):'Upcoming';
      if(agenda)agenda.innerHTML=entries.length?entries.map(ex=>{
        const date=examStartDate(ex);
        return `<button type="button" data-agenda-edit="${examEsc(ex.id)}" class="record-agenda-row"><span class="record-agenda-day"><b>${date.getDate()}</b><small>${date.toLocaleDateString(undefined,{month:'short'})}</small></span><span class="record-agenda-info"><strong>${examEsc(ex.subject||examShownName(ex))}</strong><small>${examEsc(examShownName(ex))}</small></span><span aria-hidden="true" class="record-agenda-arrow">↗</span></button>`;
      }).join(''):'<div class="record-agenda-clear"><span aria-hidden="true">✓</span><div><strong>Calendar clear</strong><small>Schedule your next exam to start a countdown.</small></div></div>';
      page.querySelectorAll('[data-preview]').forEach(button=>button.removeAttribute('data-preview'));
      page.querySelector('[data-date="'+selected+'"]')?.setAttribute('data-preview','');
      studyPulse(page.querySelector('.record-date-stack'),3,210);
    }
    function previewEvent(ev){
      const target=ev.target instanceof Element?ev.target.closest('button[data-date]'):null;
      const selected=target?.getAttribute('data-date');
      if(selected)previewDate(selected);
    }
    page.addEventListener('pointerover',previewEvent);
    page.addEventListener('focusin',previewEvent);
    page.addEventListener('click',ev=>{
      const target=ev.target instanceof Element?ev.target.closest('button'):null;
      if(!target)return;
      const direction=target.dataset.month,date=target.dataset.date||target.dataset.addDate;
      const edit=target.dataset.agendaEdit;
      if(edit){const entry=exams.find(ex=>String(ex.id)===edit);if(entry)showAddExamModal(entry.id);}
      if(direction){calendarMonth.setMonth(calendarMonth.getMonth()+Number(direction));page.remove();renderExamCalendar(host);studyPulse(host.querySelector('.record-calendar-grid'),6,240);/** @type {HTMLButtonElement|null} */(host.querySelector('[data-month="'+direction+'"]'))?.focus();}
      if(date){showAddExamModal(undefined);if(examForm){examForm.date=date;renderExamForm();}}
    });
    const trajectory=host.querySelector('.record-exam-instrument');
    if(trajectory)trajectory.after(page);else host.prepend(page);
    previewDate(selectedDate);
  }
  function examInstrument() {
    const toolbar = byId('examToolbar');
    if (!toolbar) return;
    if(!exams.length){renderExamCalendar(toolbar);byId('noExamsMessage')?.classList.add('record-exam-empty');return;}
    const today = new Date(); today.setHours(0,0,0,0);
    const day = 86400000;
    const upcoming = exams.filter(e=> !e.rating && !e.archived && examStartDate(e).getTime() >= today.getTime())
      .map(e=>({ex:e,days:Math.round((new Date(examStartDate(e)).setHours(0,0,0,0)-today.getTime())/day)})).sort((a,b)=>a.days-b.days);
    const next = upcoming[0];
    const range = Math.max(7,next?.days||0,upcoming.at(-1)?.days||0);
    const end = new Date(today); end.setDate(end.getDate()+range);
    const tick = Array.from({length:29},(_,i)=> {
      const x=20+i*20;
      return `<path d="M${x} 67v${i%7===0?13:5}"/>`;
    }).join('');
    const marks = upcoming.map((e,i)=>{
      const x=20+560*e.days/range;
      const y=44-(i%3)*8;
      return `<path class="record-connection" d="M${x} 67V${y}"/><circle class="${i?'record-marker':'record-marker next'}" cx="${x}" cy="${y}" r="${i?4:7}"/>`;
    }).join('');
    const svg = `<svg viewBox="0 0 600 95" aria-hidden="true" class="exam-trajectory"><g class="record-grid" fill="none"><path d="M20 67H580"/>${tick}<path d="M20 52H580" stroke-dasharray="2 9"/><path d="M20 30H580" stroke-dasharray="2 9"/></g><circle class="record-origin" cx="20" cy="67" r="8"/>${marks}</svg>`;
    const block=document.createElement('section');
    block.className='record-exam-instrument';
    block.innerHTML=`<div class="record-exam-read"><span class="record-label">Next exam</span>
      <strong class="record-value">${next?next.days===0?'Today':next.days:'—'}${next&&next.days>0?'<small> days</small>':''}</strong>
      <span class="record-next-name">${next?examEsc(next.ex.subject)+' · '+examEsc(examShownName(next.ex)):'No upcoming exams'}</span>
      ${!next?'<button class="btn btn-primary btn-sm" type="button" onclick="showAddExamModal()">Schedule an exam</button>':''}</div>
      <div class="record-exam-map"><div class="record-map-caption"><span>${upcoming.length} upcoming</span><span>${range}-day horizon</span></div>${svg}
      <div class="record-axis"><span>Today · ${dateLabel(today)}</span><span>${dateLabel(end)}</span></div>
      ${next?`<div class="record-map-caption record-destination"><strong>Exam day · ${dateLabel(examStartDate(next.ex))}</strong><button type="button" class="record-exam-edit btn btn-secondary btn-sm" data-exam-edit="${examEsc(next.ex.id)}">Open exam ↗</button></div>`:'<div class="record-map-caption record-destination">Your exam dates will appear on this timeline.</div>'}</div>`;
    block.querySelector('[data-exam-edit]')?.addEventListener('click',event=>{
      const id=event.currentTarget instanceof Element?event.currentTarget.getAttribute('data-exam-edit'):null;
      const exam=exams.find(item=>String(item.id)===id);
      if(exam)showAddExamModal(exam.id);
    });
    toolbar.prepend(block);
    renderExamCalendar(toolbar);
    byId('noExamsMessage')?.classList.toggle('record-exam-empty',!next);
    toolbar.querySelector('.exam-next')?.remove();
  }
  Object.assign(window,{renderExamCountdown:function(){if(document.activeElement?.closest('.record-calendar'))return;originalExam();examInstrument();}});
  /** @param {number|null} percentage @param {number} goal */
  function gauge(percentage,goal) {
    const point=(value,r)=> {
      const angle=Math.PI*(1-clamp(value)/100);
      return [180+r*Math.cos(angle),102-r*Math.sin(angle)];
    };
    const ticks=Array.from({length:21},(_,i)=>{
      const from=point(i*5,81),to=point(i*5,i%5===0?91:86);
      return `<path d="M${from.join(' ')} L${to.join(' ')}"/>`;
    }).join('');
    const [tx,ty]=point(goal,72), [ox,oy]=point(goal,96);
    const [px,py]=point(percentage??0,68);
    const p=percentage==null?null:clamp(percentage);
    return `<svg class="attendance-gauge" viewBox="70 0 220 115" aria-hidden="true"><g class="record-grid" fill="none">${ticks}<path d="M112 102A68 68 0 0 1 248 102" stroke-width="7"/></g>
      <path class="record-target" d="M${tx} ${ty}L${ox} ${oy}"/><circle class="record-threshold-dot" cx="${ox}" cy="${oy}" r="2.5"/>
      ${p==null?'':`<path class="record-fill ${p<goal?'under':''}" d="M112 102 A68 68 0 0 1 ${px} ${py}" stroke-width="7" fill="none"/><circle class="record-current ${p<goal?'under':''}" cx="${px}" cy="${py}" r="5"/>`}
      <g class="record-axis-ticks" font-size="10"><text x="94" y="114">0</text><text x="180" y="30" text-anchor="middle">50</text><text x="248" y="114">100%</text></g></svg>`;
  }
  /** The number of additional attended or missed classes possible at a threshold. */
  function thresholdReading(present,total,goal) {
    if(!total)return 'Enter the classes held to estimate your margin.';
    if(goal<=0)return 'Your attendance meets this goal.';
    if(100*present/total>=goal){
      const missed=Math.max(0,Math.floor((100*present/goal)-total+1e-8));
      return missed===0?'Attend the next class to stay on target':missed===1?'Can miss 1 class and stay on target':'Can miss '+missed+' classes and stay on target';
    }
    if(goal>=100)return 'A 100% goal needs a clean attendance record.';
    const needed=Math.max(1,Math.ceil((goal*total-100*present)/(100-goal)-1e-8));
    return 'Attend '+needed+' consecutive '+(needed===1?'class':'classes')+' to reach your goal';
  }
  const originalPreview = updateAttendancePreview;
  function baselineGauge() {
    const input=(id)=>/** @type {HTMLInputElement} */(byId(id)).valueAsNumber;
    const goal=input('goalPercent'), present=input('presentCount'), total=input('totalCount');
    const valid=Number.isFinite(goal)&&goal>=0&&goal<=100&&Number.isSafeInteger(present)&&Number.isSafeInteger(total)&&present>=0&&total>=present;
    const pct=valid&&total>0?100*present/total:null;
    let instrument=document.querySelector('#attendanceBaselineGauge');
    if(!instrument){
      instrument=document.createElement('div');instrument.className='record-attendance-instrument';instrument.id='attendanceBaselineGauge';
      document.querySelector('.attendance-input-row')?.prepend(instrument);
    }
    instrument.innerHTML=`<div class="record-attendance-reading"><div><span class="record-label">Baseline attendance</span><strong class="record-value">${pct===null?'—':pct.toFixed(1)+'%'}</strong></div><span class="record-goal-label">Goal ${valid?goal+'%':'—'}</span></div>${gauge(pct,valid?goal:0)}<div class="record-margin">${valid?thresholdReading(present,total,goal):'Enter valid class totals and a goal.'}</div>`;
  }
  Object.assign(window,{updateAttendancePreview:function(){const result=originalPreview();baselineGauge();if(active('attendanceSection'))studyPulse(byId('attendanceBaselineGauge')?.querySelector('.record-value'),2,185);return result;}});
  const originalCheckIn=renderAttendanceCheckIn;
  function tidyAttendanceControls(){
    const checkIn=byId('attendanceCheckIn');
    checkIn?.querySelectorAll('.tt-title, button[onclick="ttOpenMakeup()"], button[onclick="ttToggleEditor()"]').forEach(el=>{
      const label=el.textContent?.replace(/^[✅📅➕🗓️]+\s*/u,'');
      if(label)el.textContent=label;
    });
  }
  Object.assign(window,{renderAttendanceCheckIn:function(){originalCheckIn();tidyAttendanceControls();}});
  const originalSubjects=renderTrackedSubjects;
  function renderCourseGauges(){
    const courses=attendanceState.subjects.filter(s=>!s.archived);
    courses.forEach(s=>{
      const card=byId('att-subj-'+s.id);
      const area=card?.querySelector('.attendance-current');
      if(!area)return;
      const title=area.querySelector('.attendance-current-label');
      if(title)title.textContent='Current attendance';
      const remove=card.querySelector('.delete-subject-btn');
      if(remove){
        remove.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V3h6v4"/></svg>';
        remove.setAttribute('aria-label','Delete subject');
      }
      const present=(s.currentPresent??s.present);
      const total=(s.currentTotal??s.total);
      const duty=(s.history||[]).filter(h=>h.type==='duty').length;
      const pct=total>0?100*(present+duty)/total:null;
      const line=document.createElement('div');line.className='record-course-gauge';
      line.innerHTML=`<div class="record-map-caption"><span class="record-margin">${thresholdReading(present+duty,total,s.goal)}</span><span>Goal ${s.goal}%</span></div>${gauge(pct,s.goal)}`;
      area.querySelector('.record-course-gauge')?.remove();
      area.append(line);
      const stats=card.querySelector('.subject-stats');
      const milestones=area.nextElementSibling;
      if(milestones?.firstElementChild?.textContent?.includes('Classes Needed for Milestones')){
        milestones.classList.add('record-milestones');
        milestones.firstElementChild.textContent='Classes needed for milestones';
        milestones.querySelectorAll('span').forEach(el=>{
          const label=el.textContent?.replace(/^[📈🚫🔴]\s*/u,'');
          if(label)el.textContent=label;
        });
      }
      if(stats)stats.before(area);
    });
    const container=byId('attendanceContent')?.querySelector('.attendance-container');
    container?.classList.toggle('record-has-courses',courses.length>0);
    const checkIn=byId('attendanceCheckIn');
    if(container&&checkIn){
      if(courses.length&&container.previousElementSibling!==checkIn)container.before(checkIn);
      if(!courses.length&&container.nextElementSibling!==checkIn)container.after(checkIn);
    }
    const empty=byId('trackedSubjectsList');
    if(!courses.length&&empty)empty.innerHTML='<div class="record-attendance-onboard"><div class="record-check-art" aria-hidden="true"><svg viewBox="0 0 116 87"><rect x="24" y="13" width="70" height="64" rx="10" transform="rotate(8 59 45)" class="record-paper-back"/><rect x="13" y="7" width="70" height="66" rx="10" class="record-paper-front"/><path class="record-check-lines" d="M44 23H68M44 40H68M44 57H68"/><path class="record-check-ticks" d="M23 22l4 4 8-9M23 39l4 4 8-9M23 56l4 4 8-9"/></svg></div><div><h3>Check in at your own pace</h3><p>Once a course is added, your attendance margin updates as you record classes.</p></div></div>';
  }
  Object.assign(window,{renderTrackedSubjects:function(){originalSubjects();renderCourseGauges();}});
  /** @param {HTMLElement} overview @param {boolean} visible */
  function gradePlanner(overview,visible){
    let planner=/** @type {HTMLDetailsElement|null} */(document.querySelector('#recordGradePlanner'));
    if(planner){planner.hidden=!visible;return;}
    planner=document.createElement('details');
    planner.id='recordGradePlanner';planner.className='record-grade-planner';planner.open=true;planner.hidden=!visible;
    planner.innerHTML=`<summary><span>Plan your semester SGPA</span><span class="record-plan-caption">What-if calculator</span></summary>
      <div class="record-plan-layout">
        <div class="record-plan-instrument">
          <span class="record-label">Projected SGPA</span>
          <div class="record-plan-reading" role="status" aria-live="polite"><strong>—</strong><small>/ 10</small><span class="record-plan-credits">0 credits entered</span></div>
          <div class="record-plan-scale" aria-hidden="true"><div class="record-plan-meter"><span></span></div><div>0 <span>5</span> 10</div></div>
          <p class="record-plan-explain">Weighted by course credits. Enter planned grade points to estimate your result.</p>
        </div>
        <div class="record-plan-calculator">
          <div class="record-plan-head"><span>Course</span><span>Credits</span><span>Grade (0–10)</span><span></span></div>
          <div class="record-plan-rows"></div>
          <button type="button" class="btn btn-secondary btn-sm record-plan-add">+ Add course</button>
          <p class="record-plan-note">Your saved marks are unaffected.</p>
        </div>
      </div>`;
    const rows=planner.querySelector('.record-plan-rows');
    const reading=planner.querySelector('.record-plan-reading strong');
    const credits=planner.querySelector('.record-plan-credits');
    const meter=/** @type {HTMLElement} */(planner.querySelector('.record-plan-meter span'));
    if(!rows||!reading||!credits||!meter)return;
    function calculate(){
      let total=0,weighted=0;
      const all=Array.from(rows.children);
      all.forEach((row,i)=>{
        const inputs=Array.from(row.querySelectorAll('input'));
        const [c,g]=inputs;
        const cValid=c.value!==''&&Number.isFinite(c.valueAsNumber)&&c.valueAsNumber>0;
        const gValid=g.value!==''&&Number.isFinite(g.valueAsNumber)&&g.valueAsNumber>=0&&g.valueAsNumber<=10;
        c.setAttribute('aria-invalid',String(c.value!==''&&!cValid));
        g.setAttribute('aria-invalid',String(g.value!==''&&!gValid));
        c.setAttribute('aria-label','Course '+(i+1)+' credits');g.setAttribute('aria-label','Course '+(i+1)+' grade points');
        const label=row.querySelector('.record-plan-course');
        if(label)label.textContent=String(i+1);
        const remove=row.querySelector('button');
        if(remove)remove.setAttribute('aria-label','Remove course '+(i+1));
        if(cValid&&gValid){total+=c.valueAsNumber;weighted+=c.valueAsNumber*g.valueAsNumber;}
      });
      const value=total>0&&Number.isFinite(total)&&Number.isFinite(weighted)?weighted/total:null;
      reading.textContent=value===null?'—':value.toFixed(2);
      credits.textContent=total.toLocaleString(undefined,{maximumFractionDigits:2})+' valid credits';
      meter.style.width=value===null?'0%':(value*10)+'%';
    }
    function addRow(focus=false){
      const row=document.createElement('div');row.className='record-plan-row';
      row.innerHTML='<span class="record-plan-course"></span><input type="number" min="0.01" step="any" placeholder="Credits"><input type="number" min="0" max="10" step="any" placeholder="0–10"><button class="record-plan-remove" type="button">×</button>';
      row.querySelector('button')?.addEventListener('click',()=>{
        const neighbor=row.nextElementSibling||row.previousElementSibling;
        row.remove();if(!rows.children.length)addRow(true);else /** @type {HTMLInputElement|null} */(neighbor?.querySelector('input'))?.focus();calculate();
      });
      row.addEventListener('input',calculate);rows.append(row);calculate();
      if(focus)row.querySelector('input')?.focus();
    }
    planner.querySelector('.record-plan-add')?.addEventListener('click',()=>addRow(true));
    addRow();
    overview.before(planner);
  }
  const originalMarks=renderMarks;
  let lastGrade='';
  function marksInstrument(){
    const overview=byId('marksOverview');
    if(!overview)return;
    const semesters=marksState.semesters;
    const first=overview.firstElementChild;
    if(!first)return;
    const content=byId('marksContent');
    content?.classList.toggle('record-marks-empty',!semesters.length);
    content?.classList.toggle('record-has-semesters',!!semesters.length);
    const hasSubjects=semesters.some(sem=>sem.subjects.length);
    const marksSection=byId('marksSection');
    overview.classList.toggle('noCourses',!hasSubjects);
    const header=marksSection?.querySelector('.section-header-actions');
    const importBtn=header?.querySelector('button[onclick*="showImportMarksModal"]');
    if(importBtn){
      importBtn.textContent='Import portal marks';
      importBtn.classList.toggle('btn-primary',hasSubjects);
      importBtn.classList.toggle('btn-secondary',!hasSubjects);
    }
    let toolbar=document.getElementById('recordLedgerTools');
    if(!toolbar){
      toolbar=document.createElement('div');
      toolbar.id='recordLedgerTools';
      toolbar.className='record-ledger-tools';
      toolbar.innerHTML='<strong>Semester ledger</strong><div class="record-ledger-actions"></div>';
      const controls=toolbar.querySelector('.record-ledger-actions');
      const scenario=byId('marksScenarioBtn');
      const mode=byId('marksModeBtn');
      if(scenario)controls?.append(scenario);
      if(mode)controls?.append(mode);
      byId('marksSemesterList')?.before(toolbar);
    }
    const graph=document.createElement('div');graph.className='record-grade-plot';
    const points=semesters.map((sem,i)=>({i,v:computeSGPA(sem.subjects),name:sem.name}));
    const usable=points.filter(p=>p.v!==null);
    const width=Math.max(1,points.length);
    const x=(i)=>42+(i+.5)*438/width;
    const y=(v)=>116-Math.max(0,Math.min(10,v))*9;
    const grid=[0,2,4,6,8,10].map(n=>`<path class="record-grid" d="M40 ${y(n)} H480"/><text class="record-axis-ticks" x="26" y="${y(n)+3}" text-anchor="end" font-size="10">${n}</text>`).join('');
    const plot=points.map(p=>p.v==null?'':`<path class="record-grade-stem" d="M${x(p.i)} 116V${y(p.v)}"/><circle class="record-marker" cx="${x(p.i)}" cy="${y(p.v)}" r="5"/>`).join('');
    const connections=points.slice(1).map((p,i)=>p.v!==null&&points[i].v!==null?`<path class="record-connection" d="M${x(i)} ${y(points[i].v)}L${x(i+1)} ${y(p.v)}"/>`:'').join('');
    graph.classList.toggle('record-grade-pending',!usable.length);
    first.classList.toggle('record-grade-unread',!usable.length);
    graph.innerHTML=usable.length?`<div class="record-map-caption"><span>Semester SGPA</span><span>10-point scale</span></div><svg class="record-grade-svg" viewBox="0 0 500 130" aria-hidden="true">${grid}${connections}${plot}</svg>`:`<div class="record-grade-empty-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><div class="record-grade-pending-copy"><strong>Build your academic record</strong><p>Semester performance appears here after you record grades.</p></div>`;
    const list=document.createElement('div');list.className='record-semester-key';
    if(points.length) points.forEach(p=>{
      const term=document.createElement('span');term.textContent=p.name+' · '+(p.v==null?'Pending':p.v.toFixed(2));list.append(term);
    });else list.textContent='Semester readings appear as grades are recorded.';
    graph.append(list);
    if(!usable.length&&semesters.length&&!hasSubjects){
      const copy=graph.querySelector('.record-grade-pending-copy');
      const actions=document.createElement('div');
      actions.className='record-grade-start-actions';
      actions.innerHTML='<button type="button" class="btn btn-primary btn-sm">Add first subject</button>';
      actions.querySelector('button')?.addEventListener('click',()=>{
        if(marksState.simpleMode!==false)toggleMarksSimpleMode();
        byId('newSubjName-'+semesters[0].id)?.focus();
      });
      copy?.append(actions);
      const next=byId('marksOverallPlan')?.querySelector('.marks-next');
      if(next)next.classList.add('record-next-duplicate');
    }
    const nextLabel=marksSection?.querySelector('.marks-next-label');
    if(nextLabel)nextLabel.textContent='Next step';
    marksSection?.querySelectorAll('.section-header-actions button, .record-ledger-actions button, .marks-overall-title').forEach(el=>{
      const label=el.textContent?.replace(/^[📋🔮🎓]\s*/u,'');
      if(label)el.textContent=label;
    });
    if(!usable.length){
      const value=first.querySelector('.marks-stat-value');
      if(value)value.textContent='Pending';
    }
    first.append(graph);
    first.classList.add('record-grade-main');
    const current=first.querySelector('.marks-stat-value')?.textContent||'';
    if(lastGrade&&current!==lastGrade&&active('marksSection'))studyPulse(first.querySelector('.marks-stat-value'),3,230);
    lastGrade=current;
    const empty=byId('marksEmptyState');
    if(empty){
      empty.innerHTML='<div class="record-marks-start"><div class="record-grade-book" aria-hidden="true"><svg viewBox="0 0 240 158"><rect x="40" y="33" width="167" height="100" rx="14" transform="rotate(10 123 83)" class="record-paper-shadow"/><rect x="30" y="28" width="167" height="100" rx="14" transform="rotate(-8 113 78)" class="record-paper-back"/><rect x="22" y="16" width="167" height="109" rx="14" class="record-paper-front"/><path class="record-book-spine" d="M40 16V125"/><path class="record-book-lines" d="M54 45H167M54 61H151M54 78H161M54 95H121"/><path class="record-book-grade" d="M146 107l11-15 14 9 20-30"/><circle class="record-marker next" cx="191" cy="71" r="5"/></svg></div><div><strong>Your first semester</strong><p>Import your results or add a semester to start calculating your CGPA.</p><div class="record-marks-actions"><button class="btn btn-primary btn-sm" onclick="showImportMarksModal()">Import portal marks</button><button class="btn btn-secondary btn-sm" onclick="showAddSemesterModal()">Create semester</button></div></div></div>';
      if(!semesters.length)content?.prepend(empty);
    }
    gradePlanner(overview,!semesters.length);
    const footer=byId('marksThresholdLabel')?.closest('div');
    if(footer&&!footer.closest('.record-grade-guide')){
      const details=document.createElement('details');details.className='record-grade-guide';
      const summary=document.createElement('summary');summary.textContent='Grading scale and calibration';
      footer.before(details);details.append(summary,footer);
    }
  }
  Object.assign(window,{renderMarks:function(){originalMarks();marksInstrument();}});
  document.addEventListener('studyview',e=>{
    const route=/** @type {CustomEvent} */(e).detail;
    if(route==='exams'&&!document.querySelector('.record-exam-instrument,.record-calendar'))renderExamCountdown();
    if(route==='attendance'){baselineGauge();renderCourseGauges();}
    if(route==='marks'&&!document.querySelector('.record-grade-plot'))renderMarks();
  });
  if(byId('examToolbar'))renderExamCountdown();
  if(byId('attendancePreview')){baselineGauge();renderCourseGauges();}
  if(byId('marksOverview'))renderMarks();
})();
