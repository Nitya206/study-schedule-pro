import re
def patch(s):
    a=s.index('        // A new install has no subjects')
    b=s.index('        // ==================== TODOS & TIMER STATE',a)
    s=s[:a]+s[b:]
    s=s.replace("try { sessionStorage.setItem('study_reopen_settings', '1'); } catch (_) {}","")
    s=s.replace('saveTodos();','saveTodosState();').replace('selectDay(days[newIndex]);',"jump('schedule');switchDay(days[newIndex]);")
    s=s.replace("todoFilter = 'active';","currentFilter = 'active';")
    s=s.replace("showNotification('Break Over', 'Time to get back to studying!', 'info');","showToast('Break over. Ready to study again?', 'info');")
    s=s.replace("showNotification('Timer Complete!', `Your ${minutes}-minute session is done!`, 'success');","showToast(`Your ${minutes}-minute session is done!`, 'success');")
    s=s.replace('window.v7ShowAddCard = v7ShowAddCard;', 'window.refreshStudyInsights=renderAll;window.v7ShowAddCard = v7ShowAddCard;')
    s=s.replace("if (typeof renderAll === 'function') {\n                            try { renderAll(); } catch(e) {}\n                        }","window.refreshStudyInsights?.();")
    s=s.replace('window.updateDesk?.(goalH)','window.updateDesk?.()')
    s=re.sub(r'(?<!window\.)\bDayParts\.', 'window.DayParts.',s)
    s=s.replace('new Chart(', 'new window.Chart(')
    s=s.replace('class="heatmap-wrap"', 'class="heatmap-wrap" role="region" tabindex="0" aria-label="Study heatmap"')
    s=re.sub(r'class="section-header-collapsible" onclick="toggleSection\(.*?\)"','class="section-header-collapsible"',s)
    s=s.replace('Current schedule total: 58.6h','<span id="scheduleWeeklyTotal"></span>')
    s=s.replace('class="setting-label">Daily Study Goal (hours per day)','class="setting-label">Daily goal in hours')
    s=s.replace('Set a different goal for each day — e.g. more on heavy class days','Set a study target for each day.')
    s=s.replace('style="display:grid;grid-template-columns:repeat(7,1fr);gap:8px;"','class="goalDays" style="display:grid;grid-template-columns:repeat(7,1fr);gap:8px;"')
    for i,label in enumerate(['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']):
        s=s.replace(f'id="dailyGoal_{i}"',f'id="dailyGoal_{i}" aria-label="{label} study hours"')
    s=s.replace('class="day-btn-label">${data.title}', 'class="day-btn-label"><span class="day-full">${data.title}</span><span class="day-short">${data.title.slice(0,3)}</span>')
    s=s.replace('class="day-btn ${isActive', 'aria-label="${data.title}, ${liveClasses} classes" class="day-btn ${isActive')
    s=s.replace("function updateLobdellControls() {","function updateLobdellControls() {\n            document.body.classList.toggle('studying',!!lobdellState.isRunning);")
    s=s.replace('while (host.children.length >= 3)',"""if(type!=='error')host.querySelectorAll('.toast:not(:has(button)):not(.error)').forEach(t=>t.remove());
                while (host.children.length >= 2)""")
    s=s.replace("if (typeof v8GoSub === 'function') v8GoSub(sub);","if (v8._currentTab===tab && typeof v8GoSub === 'function') v8GoSub(sub);")
    s=s.replace('function runCommand(id) {\n            closeCommandPalette();','''function runCommand(id) {
            closeCommandPalette();
            window.queueMicrotask(()=>{if(document.activeElement===document.body || document.activeElement===document.getElementById('commandInput'))document.querySelector('#v8Nav .active')?.focus({preventScroll:true})});''')
    s=s.replace('function saveLayoutState(state) {','''function saveLayoutState(state) {
            window.syncLayoutNav?.(state);''')
    s=s.replace('v8LoadNavPrefs();\n','''v8LoadNavPrefs();
            window.syncLayoutNav = state=>{
                const route=k=>({lobdell:'timer',exam:'exams'})[k]||k;
                for(const tab of ['plan','review']){
                    const list=TAB_CONFIG[tab].subs.map(s=>s.id);
                    const order=[...new Set([...state.order.map(route),...list])].filter(id=>list.includes(id));
                    v8NavPrefs.order[tab]=order;
                    for(const id of list)v8NavPrefs.off[id]=state.hidden.map(route).includes(id);
                    if(list.every(id=>v8NavPrefs.off[id]))delete v8NavPrefs.off[order[0]];
                }
                v8SaveNavPrefs();
            };
            if(!localStorage.getItem('v8_nav_prefs')&&localStorage.getItem('sectionLayout_v1'))window.syncLayoutNav(getLayoutState());
''')
    s=s.replace("function v8SaveNavPrefs() {","""function v8SaveNavPrefs() {
                const legacy=id=>({timer:'lobdell',exams:'exam'})[id]||id;
                // A hidden section keeps its place in the order.
                const order=['plan','review'].flatMap(t=>[...new Set([...(v8NavPrefs.order[t]||[]),...TAB_CONFIG[t].subs.map(sub=>sub.id)])].map(legacy));
                const hidden=Object.keys(v8NavPrefs.off).filter(k=>v8NavPrefs.off[k]).map(legacy);
                localStorage.setItem('sectionLayout_v1',JSON.stringify({order,hidden}));
                renderSectionLayoutManager();""")
    s=s.replace("const SECTION_DEFS = [","""const SECTION_DEFS = [
            {id:'marksSection',key:'marks',icon:'🎓',name:'Marks'},
            {id:'srsSection',key:'srs',icon:'▤',name:'Flashcards'},
            {id:'logsSection',key:'logs',icon:'☷',name:'Logs'},""")
    s=s.replace('Show or hide any section, and drag rows to reorder them on the page.','Choose visible sections and drag to reorder within Plan or Review.')
    s=s.replace('class="section-layout-toggle ${isHidden', 'role="button" tabindex="0" aria-label="Toggle ${def.name}" class="section-layout-toggle ${isHidden')
    s=s.replace('setTimeout(boot, 800)','setTimeout(boot, 0)')
    s=s.replace('setTimeout(bootAndUnveil, 100)','setTimeout(bootAndUnveil, 10)')
    s=s.replace('if (syncRitualTodos() | syncShoppingTodos() | syncBudgetTodos())', 'if ([syncRitualTodos(),syncShoppingTodos(),syncBudgetTodos()].some(Boolean))')
    s=s.replace("autoHideCompleted: document.getElementById('autoHideCompleted').checked,", "autoDailyReview: document.getElementById('autoDailyReview').checked,autoHideCompleted: document.getElementById('autoHideCompleted').checked,")
    s=s.replace("'notifyBreaks', 'notifySounds', 'reducedMotion'","'notifyBreaks', 'notifySounds', 'reducedMotion', 'autoDailyReview'")
    s=s.replace("if (currentFilter === 'urgent') {","if(currentFilter==='active'){filteredTodos=filteredTodos.filter(t=>!t.completed)}else if (currentFilter === 'urgent') {")
    s=s.replace("const isUrgent = (todo.priority === 'high')","const isUrgent = (String(todo.priority).toLowerCase() === 'high')")
    s=s.replace("const ageDays = (now - (todo.created || todo.createdAt || todo.id || now))","const ageDays = (now - new Date(todo.created || todo.createdAt || todo.id || now).getTime())")
    s=s.replace("const ageDays = (now - created)", "const ageDays = (now - new Date(created).getTime())")
    s=s.replace("subjectDraft.push({ code: '', weeklyHours: 0 }); renderSubjectsEditor();", """subjectDraft.push({ code: '', weeklyHours: 0 }); renderSubjectsEditor(); document.querySelectorAll('#subjectsEditor input[aria-label="Subject name"]')[subjectDraft.length-1]?.focus();""")
    s=s.replace("if (saved) setViewMode(saved);","""document.getElementById('viewNormal')?.classList.toggle('active',saved!=='compact');
            document.getElementById('viewCompact')?.classList.toggle('active',saved==='compact');
            if(saved){currentViewMode=saved;document.body.classList.toggle('compact-mode',saved==='compact')}""")
    s=s.replace("if (saved) setFontSize(saved);","""if (saved){currentFontSize=saved;document.documentElement.style.fontSize=({small:'14px',large:'18px'})[saved]||'16px';document.getElementById('fontSize').value=saved==='normal'?'medium':saved;}""")
    s=s.replace("setTimeout(showDailyReviewPrompt, 5000);", """setTimeout(()=>showToast('Ready to reflect on today?', 'info', {label:'Daily review',fn:showDailyReviewPrompt}),5000);""")
    s=s.replace('class="display-option active" id="viewCompact"','class="display-option" id="viewCompact"')
    s=s.replace("""if (key) document.querySelector('[data-marks-field="' + key + '"]')?.focus({preventScroll: true});""","""if (key) {
                    const nextField=document.querySelector('[data-marks-field="' + CSS.escape(key) + '"]');
                    if(nextField instanceof HTMLElement)nextField.focus({preventScroll:true});
                }""")
    return s
