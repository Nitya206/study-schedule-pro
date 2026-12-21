;(() => {
  const deckList = document.querySelector('#srsDeckList');
  const queueButton = document.querySelector('#srsReviewBtn');
  const week = document.querySelector('#weekOverview');
  const notes = document.querySelector('#subjectNotesList');
  if (!deckList || !queueButton || !week || !notes) return;
  const queueHeader = queueButton.parentElement;
  const helper = queueHeader.nextElementSibling;
  const stack = document.createElement('div');
  stack.className = 'recall-station';
  stack.innerHTML = '<div class="recall-copy"><span class="journal-eyebrow">Memory practice</span><strong id="recallCount">0</strong><p id="recallSummary">Cards due</p><div class="recall-actions"></div><p class="recall-caption" id="recallCaption"></p></div><div class="recall-art"><div class="recall-mat"></div><div class="recall-sheet recall-sheet-rear"></div><div class="recall-sheet recall-sheet-middle"></div><div class="recall-sheet recall-sheet-front"><span>FLASHCARD / FRONT</span><div class="recall-subject-mark" aria-hidden="true"><svg viewBox="0 0 96 96"><circle cx="48" cy="48" r="37"/><path d="M26 38c0-14 14-21 24-19 19 4 22 23 9 33-9 7-11 10-11 18M48 80h.01"/><path d="M6 48h9m66 0h9M48 6v8M48 82v8"/></svg></div><p id="recallQuestion"></p><span id="recallLearned">0 learned</span></div></div>';
  queueHeader.before(stack);
  stack.querySelector('.recall-actions').append(queueButton);
  queueHeader.remove();
  helper.classList.add('recall-hint');
  const add = document.querySelector('#srsContent .newCard');
  if (add) stack.querySelector('.recall-actions').append(add);
  const deckLabel = document.createElement('h3');
  deckLabel.className = 'journal-heading';
  deckLabel.textContent = 'Subject decks';
  helper.before(deckLabel);
  function updateDeck() {
    const rows = Array.from(deckList.querySelectorAll('.srs-deck-row'));
    const next = Object.entries(v7.srs).flatMap(([subject, cards]) =>
      Object.values(cards).filter(card => card.due <= Date.now()).map(card => ({ subject, card }))
    )[0];
    const face = stack.querySelector('.recall-sheet-front');
    face.querySelector('span').textContent = next ? next.subject : 'Recall · practice';
    stack.querySelector('#recallQuestion').textContent = next ? next.card.front : '';
    face.classList.toggle('recall-ready', Boolean(next));
    let due = 0, total = 0, learned = 0;
    rows.forEach(row => {
      const numbers = (row.querySelector('.srs-deck-stats')?.textContent || '').match(/\d+/g) || [];
      const cards = Number(numbers[0] || 0);
      const mastered = Number(numbers[1] || 0);
      const cardLabel = row.querySelector('.srs-deck-stats span:first-child');
      if (cardLabel) cardLabel.textContent = cards + (cards === 1 ? ' card' : ' cards');
      total += cards;
      learned += mastered;
      due += Number(row.querySelector('.srs-due-pill')?.textContent?.match(/\d+/)?.[0] || 0);
      row.classList.toggle('recall-empty-deck', cards === 0);
      /** @type {HTMLElement} */(row).style.setProperty('--recall-progress', (cards ? mastered / cards * 100 : 0) + '%');
    });
    stack.querySelector('#recallCount').textContent = String(due);
    stack.querySelector('#recallSummary').textContent = due ? (due === 1 ? 'Card ready to review' : 'Cards ready to review') : total ? 'Caught up on reviews' : 'No flashcards yet';
    stack.querySelector('#recallLearned').textContent = learned + ' learned';
    stack.querySelector('#recallCaption').textContent = total ? total + (total === 1 ? ' card saved' : ' cards saved') : 'Save a question to practice it later.';
    stack.classList.toggle('recall-no-cards', total === 0);

  }
  const svgNS = 'http://www.w3.org/2000/svg';
  const chart = document.createElementNS(svgNS, 'svg');
  chart.setAttribute('class', 'weekly-profile');
  chart.setAttribute('viewBox', '0 0 700 156');
  chart.setAttribute('aria-hidden', 'true');
  chart.setAttribute('preserveAspectRatio', 'none');
  const profile = document.createElement('div');
  profile.className = 'profile-header';
  profile.innerHTML = '<div><span class="journal-eyebrow" id="profileMetric">Study this week</span><strong id="profileTotal">0h</strong><p id="profileContext"></p><div class="profile-progress" hidden><i></i></div><small id="profilePercent"></small></div><div class="profile-action"><p id="profileDates"></p><button type="button" class="btn btn-primary" id="profileLog">Log study time</button></div>';
  const openCapture = () => {
    jump('today');
    const input = /** @type {HTMLInputElement} */(document.querySelector('#v8CaptureInput'));
    if (input) { input.value = 'logged '; input.dispatchEvent(new Event('input')); input.focus(); }
  };
  /** @type {HTMLButtonElement} */(profile.querySelector('#profileLog')).onclick = openCapture;
  week.before(profile, chart);
  const weekPanel = week.closest('.card');
  if (weekPanel) {
    weekPanel.classList.add('journal-week-profile');
    weekPanel.querySelector('.chart-title').textContent = 'Week at a glance';
    document.querySelector('#smartContent')?.prepend(weekPanel);
  }
  for(const title of document.querySelectorAll('#smartContent .smart-card-title > span:first-child')){
    title.textContent=title.textContent.replace(/^[^A-Za-z]+/u,'');
  }
  const targets=document.createElement('div')
  targets.id='weekTides'
  const legend=document.createElement('div')
  legend.className='hoursLegend'
  legend.innerHTML='<span>Daily targets</span><span>Studied</span><button type="button">Edit targets</button>'
  legend.querySelector('button').onclick=()=>editDeskGoal()
  chart.before(legend,targets)
  const graphic = document.createElement('div')
  graphic.className = 'week-graphic'
  if (weekPanel) {
    const toggle = weekPanel.querySelector('.view-toggle')
    profile.before(graphic)
    graphic.append(legend, targets, chart, week, toggle)
  }
  function drawProfile() {
    const rows = Array.from(week.querySelectorAll('.week-day-card'));
    if (rows.length !== 7) return;
    const start = new Date();
    start.setHours(0,0,0,0);
    start.setDate(start.getDate() - (start.getDay() - (settings.weekStart === 'sunday' ? 0 : 1) + 7) % 7);
    const dates = rows.map((_,i) => { const day = new Date(start); day.setDate(day.getDate() + i); return day; });
    const keys = dates.map(day=>localDate(day));
    const units = weekViewType === 'hours' ? 'h' : '';
    const values = keys.map(key => weekViewType === 'hours'
      ? dailyHistory.filter(day => day.date === key).reduce((sum,day)=> sum + (Number(day.hours)||0),0)
      : weekViewType === 'tasks'
        ? todos.filter(task => task.completed && localDate(new Date(task.completedAt||task.createdAt)) === key).length
        : currentWeekSessions.filter(session => localDate(new Date(session.timestamp)) === key).length);
    rows.forEach((row,i) => {
      row.querySelector('.week-day-name').textContent = dates[i].toLocaleDateString(undefined,{weekday:'short'});
      row.querySelector('.week-day-hours').textContent = (units ? values[i].toFixed(1) : String(values[i])) + units;
      row.classList.toggle('today', keys[i] === localDate());
      row.setAttribute('onclick','selectScheduleDay(' + ((dates[i].getDay()+6)%7) + ')');
      row.setAttribute('aria-label',dates[i].toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'}) + ', ' + values[i] + (units ? ' hours' : ' ' + weekViewType) + ', open schedule');
    });
    const total = values.reduce((sum, value) => sum + value, 0);
    const max = Math.max(1, ...values);
    const points = values.map((value, i) => [50 + i * 100, 138 - value / max * 113]);
    const path = points.map(([x,y], i) => (i === 0 ? 'M' : 'L') + x + ' ' + y).join(' ');
    const goals=dates.map(day=>getTodayGoal(settings.dailyGoalByDay,day.getDay()))
    const hours=weekViewType==='hours'
    const progress = /** @type {HTMLElement} */(profile.querySelector('.profile-progress'))
    const percentage = profile.querySelector('#profilePercent')
    progress.hidden = !hours
    if(percentage instanceof HTMLElement)percentage.hidden = !hours
    if(hours){
      const goal = goals.reduce((sum, value)=>sum+value,0)
      const fraction = goal ? total/goal : 0
      progress.style.setProperty('--achieved', String(Math.max(0,Math.min(1,fraction))))
      percentage.textContent = Math.round(fraction*100)+'% of weekly target'
    }
    weekPanel?.classList.toggle('weekly-hours',hours)
    if(hours){
      const maxGoal=Math.max(...goals,...values,1)
      const reading = values.join(',')+'|'+goals.join(',')
      if(targets.dataset.reading!==reading){
        targets.dataset.reading=reading
        targets.replaceChildren()
        dates.forEach((date,i)=>{
          const meter=document.createElement('button')
          const target=goals[i],value=values[i]
          meter.type='button'
          meter.setAttribute('aria-label',date.toLocaleDateString(undefined,{weekday:'long'})+' target '+target+' hours, studied '+value.toFixed(1)+' hours. Open schedule')
          meter.title=meter.getAttribute('aria-label')
          meter.style.setProperty('--goal', String(Math.min(1,target/maxGoal)))
          meter.style.setProperty('--actual', String(value/maxGoal))
          meter.innerHTML='<span>'+target+'h</span><i></i><b></b>'
          meter.onclick=()=>selectScheduleDay((date.getDay()+6)%7)
          targets.append(meter)
          if(!studyReduced()&&document.body.dataset.activeSub==='analytics')meter.querySelector('i').animate([{transform:'translateX(-50%) scaleY(.4)'},{transform:'translateX(-50%) scaleY(1)'}],{duration:330,delay:i*20,easing:'cubic-bezier(.19,.88,.37,1)',fill:'backwards'})
        })
      }
    }
    const signature = weekViewType + '|' + values.join(',');
    const changed = chart.getAttribute('data-signature') !== signature;
    chart.setAttribute('data-signature',signature);
    if (changed) {
      chart.innerHTML = '<defs><linearGradient id="profileFill" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".32"/><stop offset="1" stop-color="currentColor" stop-opacity=".025"/></linearGradient></defs><path class="profile-grid" d="M0 25H700M0 62H700M0 100H700M0 138H700"/><g class="profile-drawing"><path class="profile-area" d="' + path + ' L650 138H50Z"/><path class="profile-line" d="' + path + '"/>' + points.map(([x,y],i)=> '<path class="profile-guide" d="M'+x+' '+y+'V138"/><circle class="profile-point'+(values[i] ? ' is-active' : '')+'" cx="'+x+'" cy="'+y+'" r="'+(values[i] ? 6 : 3)+'"/>').join('') + '</g>';
      const plot = chart.querySelector('.profile-drawing');
      if (total && !studyReduced()) plot.animate([{transform:'scaleY(.04)',opacity:.7},{transform:'scaleY(1)',opacity:1}],{duration:420,easing:'cubic-bezier(.15,.75,.22,1)'});
    }
    profile.querySelector('#profileMetric').textContent = weekViewType === 'hours' ? 'Study this week' : weekViewType === 'tasks' ? 'Tasks completed this week' : 'Sessions this week';
    profile.querySelector('#profileTotal').textContent = (units ? total.toFixed(1) : String(total)) + units;
    profile.querySelector('#profileContext').textContent = total ? values.filter(value => value > 0).length + ' of 7 active days' : 'No ' + (units ? 'study time' : weekViewType) + ' recorded yet';
    profile.querySelector('#profileDates').textContent = dates[0].toLocaleDateString(undefined,{month:'short',day:'numeric'}) + ' – ' + dates[6].toLocaleDateString(undefined,{month:'short',day:'numeric'});
    const action = /** @type {HTMLButtonElement} */(profile.querySelector('#profileLog'));
    action.textContent = weekViewType === 'tasks' ? 'Open tasks' : 'Log study time';
    if(hours){
      const planned=goals.reduce((a,b)=>a+b,0)
      const rest=planned-total
      profile.querySelector('#profileContext').textContent=rest<=0?'Daily targets reached in total':rest.toFixed(1)+'h left across daily targets'
    }
    action.onclick = weekViewType === 'tasks' ? ()=>jump('todos') : openCapture;
  }
  const weekRender = renderWeekOverview;
  Object.assign(window, {renderWeekOverview() { weekRender(); drawProfile(); }});
  const logs = document.querySelector('#logsContent');
  const notePanel = notes.closest('.card');
  const sessionPanel = document.querySelector('#sessionLog')?.closest('.card');
  const timerPanel = document.querySelector('#timerHistoryList')?.closest('.card');
  if (logs && notePanel && sessionPanel && timerPanel) {
    timerPanel.querySelector('.chart-title').textContent = 'Timer history';
    const side = document.createElement('div');
    side.className = 'journal-side';
    side.append(sessionPanel,timerPanel);
    const statsPanel = logs.querySelector('.pomodoro-stats-grid')?.closest('.card');
    if (statsPanel) side.append(statsPanel);
    const archive = document.createElement('details');
    archive.className = 'journal-history';
    const archiveSummary = document.createElement('summary')
    archiveSummary.textContent = 'Session history and timer stats';
    archive.append(archiveSummary, sessionPanel, timerPanel);
    if (statsPanel) archive.append(statsPanel);
    side.append(archive);
    logs.prepend(notePanel, side);
    const chronicle = document.createElement('section');
    chronicle.className = 'journal-chronicle';
    chronicle.setAttribute('aria-label', 'Study activity timeline');
    chronicle.innerHTML = '<div class="chronicle-header"><div><span class="journal-eyebrow">Study activity</span><h3>Daily activity</h3><p class="chronicle-summary"></p></div><button type="button" class="btn btn-secondary chronicle-review">Daily review</button></div><div class="chronicle-meter"><div><span>Study time</span><strong></strong></div><div><span>Notes</span><strong></strong></div></div><div class="chronicle-entries"></div><div class="chronicle-footer"><button type="button" class="btn btn-primary chronicle-capture">Log study time</button></div>';
    // Keep the notebook as the writing surface and group the historical record.
    const historyColumn = document.createElement('aside');
    historyColumn.className = 'journal-history-column';
    historyColumn.setAttribute('aria-label', 'Study activity and history');
    side.replaceWith(historyColumn);
    historyColumn.append(chronicle, archive);
    const milestoneCard = document.querySelector('#milestonesList')?.closest('.card');
    if (milestoneCard) historyColumn.append(milestoneCard);
    const review = /** @type {HTMLButtonElement} */(chronicle.querySelector('.chronicle-review'));
    review.onclick = () => showDailyReviewPrompt();
    /** @type {HTMLButtonElement} */(chronicle.querySelector('.chronicle-capture')).onclick = openCapture;
    let chronologySignature = '';
    function refreshChronicle() {
      let reviews = [];
      try {
        const saved = JSON.parse(localStorage.getItem('dailyReviews_v1') || '[]');
        if (Array.isArray(saved)) reviews = saved;
      } catch {}
      const today = localDate();
      const studied = dailyHistory.filter(entry => entry.date === today).reduce((total, entry) => total + (Number(entry.hours) || 0), 0);
      const todayNotes = quickNotes.filter(note => localDate(new Date(note.createdAt)) === today).length;
      const todaySessions = currentWeekSessions.filter(session => localDate(new Date(session.timestamp)) === today).length;
      const entries = [
        ...currentWeekSessions.map(session => ({ kind:'Session', time:session.timestamp, title:session.subject || 'Study session', detail:formatTime(Number(session.duration) || 0) })),
        ...quickNotes.map(note => ({ kind:'Note', time:note.createdAt, title:note.subject || 'General', detail:String(note.text || '').slice(0,130) })),
        ...reviews.map(item => ({ kind:'Review', time:item.timestamp || item.date, title:'Daily reflection', detail:[item.wentWell,item.toImprove].filter(Boolean).join(' · ').slice(0,130) || 'Review completed' }))
      ].filter(entry => Number.isFinite(new Date(entry.time).getTime())).sort((a,b)=>new Date(b.time).getTime()-new Date(a.time).getTime()).slice(0,8);
      const signature = JSON.stringify([today,studied,todayNotes,todaySessions,entries]);
      if (signature === chronologySignature) return;
      chronologySignature = signature;
      chronicle.querySelector('.chronicle-summary').textContent = new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});
      const meters = chronicle.querySelectorAll('.chronicle-meter strong');
      meters[0].textContent = studied.toFixed(1) + 'h';
      meters[1].textContent = String(todayNotes);
      const list = chronicle.querySelector('.chronicle-entries');
      list.replaceChildren();
      let lastDate = '';
      for (const entry of entries) {
        const day = localDate(new Date(entry.time));
        if (day !== lastDate) {
          const label = document.createElement('h4');
          label.textContent = day === today ? 'Today' : new Date(entry.time).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
          list.append(label);
          lastDate = day;
        }
        const row = document.createElement('div');
        row.className = 'chronicle-entry';
        row.dataset.kind = entry.kind;
        row.innerHTML = '<span class="chronicle-point" aria-hidden="true"></span><div><div class="chronicle-entry-meta"><span></span><time></time></div><strong></strong><p></p></div>';
        row.querySelector('.chronicle-entry-meta span').textContent = entry.kind;
        row.querySelector('time').textContent = new Date(entry.time).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
        row.querySelector('strong').textContent = entry.title;
        row.querySelector('p').textContent = entry.detail;
        list.append(row);
      }
      if (!entries.length) {
        const empty = document.createElement('div');
        empty.className = 'chronicle-empty';
        empty.innerHTML = '<span class="chronicle-empty-orbit" aria-hidden="true"></span><strong>Start your daily record</strong><p>Study sessions, notes and reflections will appear here as you work.</p>';
        list.append(empty);
      }
      review.textContent = reviews.some(item=>item.date===today) ? 'Reflect again' : 'Daily review';
    }
    const previousSessionRender = renderSessionLog;
    const previousReviewSave = saveDailyReview;
    let reviewOrigin = document.activeElement;
    Object.assign(window,{
      renderSessionLog(){ previousSessionRender(); refreshChronicle(); },
      saveDailyReview(){ previousReviewSave(); refreshChronicle(); if (reviewOrigin instanceof HTMLElement) reviewOrigin.focus(); }
    });
    const launchReview = showDailyReviewPrompt;
    Object.assign(window,{showDailyReviewPrompt(){
      if(document.querySelector('#dailyReviewModal')) return;
      const origin = document.activeElement;
      reviewOrigin = origin;
      launchReview();
      const dialog = document.querySelector('#dailyReviewModal .daily-review-content');
      if (!dialog) return;
      dialog.setAttribute('role','dialog');
      dialog.setAttribute('aria-modal','true');
      dialog.setAttribute('aria-label','Daily review');
      ['reviewWentWell','reviewToImprove'].forEach(id=>{
        const input = document.getElementById(id);
        input?.previousElementSibling?.setAttribute('for',id);
      });
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'chronicle-close-review';
      close.setAttribute('aria-label','Close daily review');
      close.textContent = '×';
      const dismiss = ()=>{
        document.getElementById('dailyReviewModal')?.remove();
        if (origin instanceof HTMLElement) origin.focus();
      };
      close.onclick = dismiss;
      dialog.prepend(close);
      dialog.addEventListener('keydown',event=>{
        const keyEvent = /** @type {KeyboardEvent} */(event);
        if(keyEvent.key === 'Escape'){
          event.preventDefault();
          event.stopPropagation();
          dismiss();
        } else if(keyEvent.key === 'Tab') {
          const controls = Array.from(dialog.querySelectorAll('button:not([disabled]),textarea:not([disabled])'));
          const first = controls[0], last = controls[controls.length-1];
          if (keyEvent.shiftKey && document.activeElement === first && last instanceof HTMLElement) {
            keyEvent.preventDefault();
            last.focus();
          } else if (!keyEvent.shiftKey && document.activeElement === last && first instanceof HTMLElement) {
            keyEvent.preventDefault();
            first.focus();
          }
        }
      },true);
      close.focus();
    }});
    refreshChronicle();

    notePanel.classList.add('journal-notebook');
    sessionPanel.classList.add('journal-sessions');
    timerPanel.classList.add('journal-timers');
    notePanel.querySelector('.quick-notes-title').textContent = 'Study notebook';
    const date = document.createElement('p');
    date.className = 'journal-date';
    date.textContent = new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});
    const notebookArt = document.createElement('div');
    notebookArt.className = 'notebook-art';
    notebookArt.setAttribute('aria-hidden','true');
    notebookArt.innerHTML = '<i></i><i></i><i></i><i class="notebook-art-cover"><svg viewBox="0 0 100 100"><path d="M25 30h50M25 45h50M25 60h34"/><path d="M74 72l12-12 6 6-12 12-12 5z"/></svg></i>';
    notePanel.prepend(notebookArt);
    const noteIndex = document.createElement('h3');
    noteIndex.className = 'notebook-index';
    noteIndex.textContent = 'Saved notes';
    notePanel.querySelector('#notesSearch').before(noteIndex);
    const filter = notePanel.querySelector('#notesSubjectFilter');
    noteIndex.after(filter);
    const noteHeading = notePanel.querySelector('.quick-notes-header');
    noteHeading.append(date);
    const notesCount = document.createElement('span');
    notesCount.className = 'notebook-count';
    noteIndex.append(notesCount);
    notePanel.querySelector('.quick-notes-header').before(date);
    const log = document.createElement('button');
    log.className = 'btn btn-secondary journal-log-time';
    log.textContent = '+ Log study time';
    log.onclick = openCapture;
    sessionPanel.querySelector('h3').after(log);
    document.addEventListener('studyview', event => { if (/** @type {CustomEvent} */(event).detail === 'logs') refreshChronicle(); });
    const noteRender = renderSubjectNotes;
    let previousNotes = '';
    Object.assign(window, {renderSubjectNotes() {
      noteRender();
      notesCount.textContent = ' · ' + quickNotes.length;
      const rendered = notes.querySelectorAll('.subject-note-item');
      const newest = rendered[0]?.textContent || '';
      if (previousNotes !== newest && newest && logs.closest('.v8-show')) studyPulse(rendered[0], 5, 260);
      previousNotes = newest;
      refreshChronicle();
    }});
    notesCount.textContent = ' · ' + quickNotes.length;
    const parts = Array.from(logs.querySelectorAll('.chart-title'));
    parts.forEach(el => { el.textContent = el.textContent.replace(/^[^A-Za-z]+/u,''); });
    const saveNote = notePanel.querySelector('.quick-notes-footer button');
    if (saveNote) saveNote.textContent = 'Save note';

  }
  document.addEventListener('studyview', event => {
    const section = /** @type {CustomEvent} */(event).detail;
    if (section === 'srs') updateDeck();
    if (section === 'analytics') drawProfile();
  });
  function animateAnswer(){
    const answer = document.querySelector('#srsModal .srs-card-back');
    if (!answer || studyReduced()) return;
    answer.animate([{transform:'translateY(-7px) rotateX(-30deg)',opacity:.25},{transform:'translateY(0) rotateX(0)',opacity:1}],{duration:280,easing:'cubic-bezier(.18,.72,.3,1)'});
  }
  document.addEventListener('click', event => {
    const path = event.composedPath().filter(node => node instanceof Element);
    const changedCard = path.some(node => /** @type {Element} */(node).matches('.srs-card,.srs-pile'));
    if (path.some(node => /** @type {Element} */(node).matches('#srsModal,#srsContent,#toastContainer'))) {
      updateDeck();
      if (changedCard) animateAnswer();
    }
  });
  document.addEventListener('keydown', event => {
    if (!document.querySelector('#srsModal.open .srs-card')) return;
    if (['Enter',' ','1','2','3','4'].includes(event.key)) requestAnimationFrame(() => {
      updateDeck();
      animateAnswer();
    });
  }, true);
  new MutationObserver(updateDeck).observe(deckList,{childList:true});
  updateDeck();
  drawProfile();
})();
;(()=>{
 const views=['subjectChart','historyChart'].map((id,i)=>{
  const canvas=byId(id)
  const container=canvas.parentElement
  const reading=document.createElement('div')
  reading.className='plotReading'
  const caption=document.createElement('p')
  const action=document.createElement('button')
  action.type='button'
  action.textContent=i?'Log study time':'Set up subjects'
  action.onclick=()=>{
   if(!i)return openSubjects()
   const capture=byId('logsContent').querySelector('.chronicle-capture')
   if(capture instanceof HTMLElement)capture.click()
  }
  reading.append(caption,action)
  container.after(reading)
  return ()=>{
   const week=getLast7Days()
   const total=i?dailyHistory.filter(entry=>week.includes(entry.date)).reduce((n,entry)=>n+Number(entry.hours||0),0):Object.values(allocation).filter(a=>a.weeklyHours>0||a.studied>0).length
   container.classList.toggle('plotEmpty',!total)
   reading.hidden=!!total
   caption.textContent=i?'Your first study session will start the seven-day trend.':'Compare time studied with a weekly target for each subject.'
   if(total)canvas.setAttribute('aria-label',i?total.toFixed(1)+' study hours over seven days':total+' active subjects')
  }
 })
 const refresh=()=>{if(document.body.dataset.activeSub==='logs')views.forEach(v=>v())}
 document.addEventListener('studyview',refresh)
 new MutationObserver(refresh).observe(byId('sessionLog'),{childList:true})
 refresh()
})()

new MutationObserver(()=>{
 for(const chart of [subjectChart,historyChart])if(chart)chart.update('none')
}).observe(document.documentElement,{attributes:true,attributeFilter:['data-mode']})
