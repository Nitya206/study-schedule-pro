// Academic views show the consequences of dates, check-ins and credit decisions.
;(() => {
  const localDay = (date) => {
    const [y,m,d] = date.split('-').map(Number);
    return Date.UTC(y,m-1,d)/864e5;
  };
  function calendars() {
    document.querySelectorAll('.record-calendar').forEach(calendar => {
      const date = calendar.querySelector('[data-add-date]')?.getAttribute('data-add-date');
      if (!date || calendar.getAttribute('data-craft-selected') === date) return;
      calendar.setAttribute('data-craft-selected',date);
      const selected = localDay(date), now = localDay(localDate());
      calendar.querySelectorAll('button[data-date]').forEach(button => {
        const day = localDay(button.getAttribute('data-date') || '');
        button.toggleAttribute('data-prepare', day >= now && day <= selected);
        button.toggleAttribute('data-prepare-start', day === now);
        button.toggleAttribute('data-prepare-end', day === selected);
      });
    });
  }
  function attendanceProjection() {
    const render = (area, present, total, goal) => {
      if (!area || !Number.isSafeInteger(present) || !Number.isSafeInteger(total) || total <= 0 || present < 0 || present > total || !Number.isFinite(goal) || goal < 0 || goal > 100) {
        area?.querySelector('.academic-projection')?.remove();
        return;
      }
      const current = 100 * present / total;
      const attended = 100*(present+1)/(total+1);
      const missed = 100*present/(total+1);
      const stamp = [present,total,goal].join('/');
      let strip = area.querySelector('.academic-projection');
      if (strip?.getAttribute('data-key') === stamp) return;
      if (!strip) {
        strip = document.createElement('div');
        strip.className = 'academic-projection';
        area.append(strip);
      }
      strip.setAttribute('data-key',stamp);
      strip.innerHTML = '<span class="academic-projection-caption">After next class</span>' +
        [[attended,'Attend'],[missed,'Miss']].map(([value,label]) => {
          const numeric = Number(value);
          const delta = numeric-current;
          return '<div class="academic-projection-reading '+(numeric >= goal?'reaches':'below')+'"><span>'+label+'</span><strong>'+numeric.toFixed(1)+'%</strong><small>'+(delta>0?'+':'')+delta.toFixed(1)+' pts</small></div>';
        }).join('');
    };
    const baseline = document.getElementById('attendanceBaselineGauge');
    if (baseline) {
      /** @param {string} id */
      const read = id => Number((/** @type {HTMLInputElement|null} */(document.getElementById(id)))?.valueAsNumber);
      render(baseline, read('presentCount'),read('totalCount'),read('goalPercent'));
    }
    attendanceState.subjects.filter(s => !s.archived).forEach(s => {
      const area = document.getElementById('att-subj-'+s.id)?.querySelector('.record-course-gauge');
      const duty = (s.history||[]).filter(h=>h.type==='duty').length;
      render(area,(s.currentPresent??s.present)+duty,s.currentTotal??s.total,s.goal);
    });
  }
  function gradeDistribution() {
    const planner = document.getElementById('recordGradePlanner');
    const instrument = planner?.querySelector('.record-plan-instrument');
    if (!planner || !instrument) return;
    const courses = Array.from(planner.querySelectorAll('.record-plan-row')).flatMap((row,index) => {
      const [credits,grade] = Array.from(row.querySelectorAll('input'));
      const c = credits?.valueAsNumber;
      const g = grade?.valueAsNumber;
      return Number.isFinite(c)&&c>0&&Number.isFinite(g)&&g>=0&&g<=10?[{c,g,index:index+1}]:[];
    });
    const total = courses.reduce((sum,x)=>sum+x.c,0);
    const stamp = JSON.stringify(courses);
    let graph = /** @type {HTMLElement|null} */(instrument.querySelector('.academic-credit-graph'));
    if (graph?.getAttribute('data-key') === stamp) return;
    if (!graph) {
      graph = document.createElement('div');
      graph.className = 'academic-credit-graph';
      instrument.querySelector('.record-plan-scale')?.after(graph);
    }
    graph.setAttribute('data-key',stamp);
    graph.replaceChildren();
    if (!total || !Number.isFinite(total)) {
      graph.hidden = true;
      return;
    }
    graph.hidden = false;
    const caption = document.createElement('div');
    caption.className = 'academic-credit-caption';
    caption.textContent = 'Credit-weighted course profile';
    graph.append(caption);
    const bars = document.createElement('div');
    bars.className = 'academic-credit-bars';
    bars.setAttribute('role','group');
    bars.setAttribute('aria-label','Course weight and projected grade');
    courses.forEach(({c,g,index}) => {
      const segment = document.createElement('span');
      segment.style.setProperty('--weight',String(c/total));
      segment.style.setProperty('--grade',g*10+'%');
      segment.setAttribute('role','img');
      segment.setAttribute('aria-label','Course '+index+' has '+c+' credits and '+g+' grade points');
      segment.innerHTML = '<i aria-hidden="true"></i><small aria-hidden="true">'+index+'</small>';
      bars.append(segment);
    });
    graph.append(bars);
  }
  let scheduled = false;
  const update = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      calendars();
      attendanceProjection();
      gradeDistribution();
    });
  };
  ['examSection','attendanceSection','marksSection'].forEach(id => {
    const element = document.getElementById(id);
    if (!element) return;
    new MutationObserver(update).observe(element,{subtree:true,childList:true,attributes:true,attributeFilter:['data-add-date']});
    element.addEventListener('input',update);
  });
  update();
})();
