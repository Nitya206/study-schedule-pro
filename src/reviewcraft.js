;(() => {
  const recall = document.querySelector('.recall-station');
  const profile = document.querySelector('.journal-week-profile');
  const chronicle = document.querySelector('.journal-chronicle');
  if (!recall || !profile || !chronicle || recall.querySelector('.craft-recall-forecast')) return;

  const dayLabel = day => day.toLocaleDateString(undefined, {weekday:'short'});
  const dayDate = day => day.toLocaleDateString(undefined, {month:'short', day:'numeric'});
  const range = offset => Array.from({length:7}, (_,i) => {
    const date = new Date();
    date.setHours(0,0,0,0);
    date.setDate(date.getDate() + offset + i);
    return date;
  });

  // Show the review schedule using the same due timestamps as the review queue.
  const forecast = document.createElement('section');
  forecast.className = 'craft-recall-forecast';
  forecast.innerHTML = '<div><h3>Review forecast</h3><span class="craft-forecast-caption"></span></div><div class="craft-days" aria-label="Cards due over the next seven days"></div>';
  recall.append(forecast);
  let lastForecast = '';
  function refreshForecast() {
    const dates = range(0);
    const keys = dates.map(date=>localDate(date));
    const today = keys[0];
    const bucket = new Map(keys.map((key,index)=>[key,index]));
    const counts = Array(7).fill(0);
    let ready = 0;
    for (const deck of Object.values(v7.srs)) {
      for (const card of /** @type {any[]} */ (Object.values(deck))) {
        if (card.suspended) continue;
        // A card without a date is new and due today, as in Flashcards.
        const later = card.due > Date.now(), due = later ? localDate(new Date(card.due)) : today;
        if (!later) ready++;
        const index = bucket.get(due);
        if (index !== undefined) counts[index]++;
      }
    }
    const signature = JSON.stringify([today, counts, ready]);
    if (signature === lastForecast) return;
    lastForecast = signature;
    forecast.querySelector('.craft-forecast-caption').textContent = counts.slice(1).reduce((a,b)=>a+b,0) + ' scheduled ahead';
    // Today's bar holds the cards due now and those due later today, so its label says both.
    const wait = counts[0] - ready;
    const split = !counts[0] ? '' : !wait ? ' now' : !ready ? ' later today' : ' today, ' + ready + ' now and ' + wait + ' later';
    const days = forecast.querySelector('.craft-days');
    days.replaceChildren();
    const maximum = Math.max(1,...counts);
    dates.forEach((date, i) => {
      const item = document.createElement('div');
      item.className = 'craft-day';
      if (!i) item.classList.add('craft-current');
      item.setAttribute('aria-label', dayDate(date) + ', ' + counts[i] + (counts[i] === 1 ? ' card' : ' cards') + ' due' + (i ? '' : split));
      item.style.setProperty('--level', String(counts[i]/maximum));
      item.innerHTML = '<span></span><i aria-hidden="true"></i><strong></strong>';
      item.querySelector('span').textContent = i ? dayLabel(date) : 'Today';
      item.querySelector('strong').textContent = String(counts[i]);
      days.append(item);
    });
  }

  // Display two derived readings from the chart without changing its navigation.
  const chartReadings = document.createElement('div');
  chartReadings.className = 'craft-chart-readings';
  chartReadings.innerHTML = '<div><span>Active days</span><strong></strong><i class="craft-activity-dots" aria-hidden="true"></i></div><div><span>Best day</span><strong></strong><small></small></div>';
  profile.querySelector('.profile-header').append(chartReadings);
  let lastReadings = '';
  function refreshReadings() {
    const rows = [...profile.querySelectorAll('#weekOverview .week-day-card')];
    if (rows.length !== 7) return;
    const values = rows.map(row => Number.parseFloat(row.querySelector('.week-day-hours')?.textContent || '0') || 0);
    const peak = Math.max(...values);
    const active = values.filter(value=>value>0).length;
    const signature = JSON.stringify([weekViewType,values,rows.map(row=>row.textContent)]);
    if (signature === lastReadings) return;
    lastReadings = signature;
    const totals = chartReadings.querySelectorAll('strong');
    totals[0].textContent = active + ' / 7';
    totals[1].textContent = peak ? rows[values.indexOf(peak)].querySelector('.week-day-name')?.textContent || '—' : '—';
    chartReadings.querySelector('small').textContent = peak ? rows[values.indexOf(peak)].querySelector('.week-day-hours')?.textContent || '' : 'No activity yet';
    const dots = chartReadings.querySelector('.craft-activity-dots');
    dots.replaceChildren();
    values.forEach(value=>{
      const dot = document.createElement('b');
      if (value>0) dot.className = 'craft-on';
      dots.append(dot);
    });
  }

  // A seven-day activity browser shows actual study and notes for the chosen date.
  const activity = document.createElement('section');
  activity.className = 'craft-activity';
  activity.innerHTML = '<h4>Last seven days</h4><div class="craft-days" aria-label="Browse activity dates"></div><div class="craft-day-detail" aria-live="polite"></div>';
  chronicle.querySelector('.chronicle-meter').after(activity);
  let selected = localDate();
  let activitySignature = '';
  function refreshActivity() {
    const dates = range(-6);
    const details = dates.map(date => {
      const key = localDate(date);
      const hours = dailyHistory.filter(entry=>entry.date===key).reduce((sum,entry)=>sum+(Number(entry.hours)||0),0);
      const notes = quickNotes.filter(note=>localDate(new Date(note.createdAt))===key).length;
      return {date,key,hours,notes};
    });
    if (!details.some(day=>day.key===selected)) selected = details[6].key;
    const signature = JSON.stringify(details);
    if (signature !== activitySignature) {
      activitySignature = signature;
      const days = activity.querySelector('.craft-days');
      days.replaceChildren();
      details.forEach((day,i)=>{
        const button = document.createElement('button');
        button.className = 'craft-day';
        button.type = 'button';
        button.dataset.date = day.key;
        button.style.setProperty('--level', String(day.hours/Math.max(1,...details.map(detail=>detail.hours))));
        button.setAttribute('aria-label', dayDate(day.date) + ', ' + day.hours.toFixed(1) + ' hours, ' + day.notes + ' notes');
        button.innerHTML = '<span></span><i aria-hidden="true"></i><strong></strong>';
        button.querySelector('span').textContent = i===6 ? 'Today' : dayLabel(day.date);
        button.querySelector('strong').textContent = String(day.date.getDate());
        button.addEventListener('click',()=>{
          selected=day.key;
          refreshActivity();
        });
        days.append(button);
      });
    }
    const day = details.find(detail=>detail.key===selected);
    activity.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.date===selected)));
    const message = dayDate(day.date) + ' · ' + day.hours.toFixed(1) + 'h studied · ' + day.notes + (day.notes===1?' note':' notes');
    const detail = activity.querySelector('.craft-day-detail');
    if (detail.textContent !== message) detail.textContent = message;
  }

  function update() {
    refreshForecast();
    refreshReadings();
    refreshActivity();
  }
  document.addEventListener('studyview', update);
  // A card due later today becomes due while the page is open.
  Study.tick(refreshForecast);
  // Core renderers own the actual records. Refresh these projections when they render.
  const deck = document.querySelector('#srsDeckList');
  const week = document.querySelector('#weekOverview');
  const entries = document.querySelector('.chronicle-entries');
  new MutationObserver(refreshForecast).observe(deck,{childList:true});
  new MutationObserver(refreshReadings).observe(week,{childList:true,subtree:true,characterData:true});
  new MutationObserver(refreshActivity).observe(entries,{childList:true});
  update();
})();
