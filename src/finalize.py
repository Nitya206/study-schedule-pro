import re

def patch(s):
    def swap(a,b):
        nonlocal s
        if a not in s: raise ValueError(a[:120])
        s=s.replace(a,b,1)
    swap('class="font-size-small compact-mode v8-active"', 'class="v8-active"')
    swap('const SUBJ_ALIASES = {};',"const SUBJ_ALIASES = Object.assign(Object.create(null),{other:'Other'});")
    swap('SUBJ_ALIASES[lc] = code;',r"""SUBJ_ALIASES[lc] = code;
                SUBJ_ALIASES[lc.replace(/[^a-z0-9]/g,'')] = code;""")
    s=s.replace(r'^card\s+(\S+)\s*\|',r'^card\s+(.+?)\s*\|')
    s=s.replace(r'^logged?\s+(\d+\s*[mh]?)\s+(\S+)',r'^log(?:ged)?\s+(\d+\s*[mh]?)\s+(.+)$')
    swap("v8StartSession(subj, 30);","v8StartSession(subj, LOBDELL_STEPS[1].duration/60);")
    swap("v8StartSession(subj, 47);","v8StartSession(subj, LOBDELL_STEPS[1].duration/60);")
    swap("subjEl.innerHTML = rows ||", """subjEl.innerHTML = rows || '<div class="balanceStart">Set weekly targets to see your progress by subject.<button onclick="openSubjects()">Manage subjects →</button></div>' ||""")
    s=re.sub(r"""(class="balanceStart".*?</div>') \|\| '.*?No data yet</div>';""",r'\1;',s)
    swap("if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {\n                    return;\n                }\n                \n                const key", """if(e.target.matches('input,textarea,select,[contenteditable]')||e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented||e.target.closest('dialog,[role=dialog]'))return;
                const key""")
    swap("document.getElementById('todoInput')?.focus();\n                } else if (key === ' ' && !e.target.closest('.btn'))", """jump('todos');
                    document.getElementById('todoInput')?.focus();
                } else if (key === ' ' && !e.target.closest('button,a,[role=button]'))""")
    swap("if (e.key === '/' && !e.ctrlKey", """if(e.defaultPrevented||e.target.closest('select,dialog,[role=dialog]'))return;
                    if (e.key === '/' && !e.ctrlKey""")
    swap("const tabKeys = { t: 'today',","const tabKeys = { d: 'today',")
    swap('<h3>Jump To Section</h3>',"""<h3>Jump To Section</h3>
                    <div class="shortcut-item"><kbd>/</kbd>Quick capture</div>
                    <div class="shortcut-item"><kbd>Ctrl / ⌘ + K</kbd>Commands</div>
                    <div class="shortcut-item"><kbd>D</kbd>Today</div>""")
    swap('function printSchedule() {',"function printSchedule() {\n            jump('schedule');")
    swap("const currentDayName = dayNames[today.getDay()];","""const currentDayName = currentDay || dayNames[today.getDay()];
                today.setDate(today.getDate()+(dayNames.indexOf(currentDayName)-today.getDay()+7)%7);""")
    swap("if (!daySchedule || !daySchedule.slots) {\n                    showToast('No schedule found for today'", """if (!daySchedule?.slots?.length) {
                    showToast('Add a block to this day before exporting'""")
    swap("daySchedule.slots.forEach(slot => {\n                    if (slot.time && slot.time.includes('-')) {","""daySchedule.slots.forEach((slot,i) => {
                    if (slot.time && !skippedSlots[currentDayName+'-'+i]) {""")
    swap("ics += `DTEND:${dateStr}T${endTime.replace(':', '')}00", """const endDate=new Date(today);
                        if (endTime && endTime<startTime) endDate.setDate(endDate.getDate()+1);
                        if(endTime)ics += `DTEND:${formatDateForICS(endDate)}T${endTime.replace(':', '')}00""")
    swap('SUMMARY:${slot.activity || slot.type}',r"""SUMMARY:${String(slot.activity || slot.type).replace(/[\\,;]/g,'\\$&').replace(/\r?\n/g,'\\n')}""")
    swap("const blob = new Blob([ics],",r"""if(!ics.includes('BEGIN:VEVENT'))return showToast('No scheduled events to export','info');
                const blob = new Blob([ics.replace(/\n/g,'\r\n')+'\r\n'],""")
    swap('class="day-header-buttons">','''class="day-header-buttons">
                        <button class="btn btn-secondary" onclick="downloadICS()">Export day</button>''')
    swap('class="timer-tools">','''class="timer-tools"><button class="btn btn-secondary" onclick="editSessionGoal()">Session goal</button>''')
    swap("const commandPaletteCommands = [","""const commandPaletteCommands = [
            {id:'dailyreview',icon:'☷',title:'Daily review',desc:'Reflect on your day',group:'Actions'},
            {id:'shortcuts',icon:'⌨',title:'Keyboard shortcuts',desc:'Show help',group:'Actions'},
            {id:'subjects',icon:'＋',title:'Manage subjects',desc:'Set weekly targets',group:'Actions'},""")
    swap("switch(id) {\n                case 'schedule':","""switch(id) {
                case 'shortcuts':toggleShortcutsHelp();break;
                case 'subjects':openSubjects();break;
                case 'dailyreview':showDailyReviewPrompt();break;
                case 'schedule':""")
    swap("if(lobdellState.isRunning) lobdellPause(); else if(lobdellState.isPaused) lobdellResume();","if(lobdellState.isPaused) lobdellResume(); else if(lobdellState.isRunning) lobdellPause();")
    swap("function saveSubjects() {",r"""function saveSubjects() {
            const names=(subjectDraft||[]).map(r=>String(r.code).trim().toLowerCase()).filter(Boolean)
            if(names.some(n=>/['"<>`\\\n\r]/.test(n)||['other','constructor','__proto__','prototype'].includes(n))||new Set(names).size!==names.length){
                showToast('Use unique subject names without quotes, brackets or reserved names such as Other.','error');return
            }
            if(subjectDraft?.some(r=>!Number.isFinite(+r.weeklyHours)||+r.weeklyHours<0||+r.weeklyHours>60)){
                showToast('Choose 0–60 hours per subject.','error');return
            }""")
    swap('maxlength="24" placeholder="e.g. MATH101"','maxlength="24" aria-label="Subject name" placeholder="e.g. MATH101"')
    swap('type="number" min="0" max="60" step="0.5" value="${+r.weeklyHours','aria-label="Weekly target in hours" type="number" min="0" max="60" step="0.5" value="${+r.weeklyHours')
    swap('function saveSettings() {',"""function saveSettings() {
            const invalid=[...document.querySelectorAll('#settingsSection input[type=number]:not(#subjectsEditor *)')].find(el=>!el.value||!el.validity.valid);
            if(invalid){showToast('Enter a number within the indicated range.','error');invalid.focus();invalid.reportValidity();return}""")
    swap('function setFontSize(size) {',"""function setFontSize(size) {
            document.documentElement.style.fontSize=({small:'14px',large:'18px'})[size]||'16px';
            document.documentElement.style.setProperty('--fs',({small:'.9',large:'1.15'})[size]||'1');
            document.getElementById('fontSize').value=size==='normal'?'medium':size;""")
    swap('if (btn.textContent.includes(\'A\')) {',"""if(btn.getAttribute('onclick')?.startsWith('setFontSize')){btn.classList.toggle('active',btn.getAttribute('onclick').includes(size));return}
                if (btn.textContent.includes('A')) {""")
    swap("if (settings.fontSize && fontSizes[settings.fontSize]) {","""if(!skipSave) localStorage.setItem('fontSize',settings.fontSize==='medium'?'normal':settings.fontSize);
            if (settings.fontSize && fontSizes[settings.fontSize]) {""")
    swap('root.style.fontSize = fontSizes[settings.fontSize];',"root.style.fontSize = fontSizes[settings.fontSize];\n                root.style.setProperty('--fs', ({small:'.9',large:'1.15'})[settings.fontSize] || '1');")
    swap('action ? 6000 :','action ? 11000 :')
    swap("Don't use this</button>","Hide section</button>")
    a=s.index('                // Inject into existing palette')
    b=s.index('            // ----- Keyboard shortcuts for SRS',a)
    s=s[:a]+"""                for(const cmd of window.v7Commands){
                    if(!commandPaletteCommands.some(c=>c.id===cmd.id))commandPaletteCommands.push({...cmd,id:'dynamic'+commandPaletteCommands.length,group:'Study tools'});
                }
            }

"""+s[b:]
    swap("const overlay = document.getElementById('commandOverlay');\n            overlay.classList.add('active');","""const overlay = document.getElementById('commandOverlay');
            if(overlay.classList.contains('active'))return;
            overlay.classList.add('active');""")
    a=s.index('                if ((e.metaKey || e.ctrlKey)',s.index('function initializeKeyboardShortcuts'))
    b=s.index("// Don't trigger other shortcuts",a)
    s=s[:a]+s[b:]
    swap("function runCommand(id) {\n            closeCommandPalette();","""function runCommand(id) {
            closeCommandPalette();
            const cmd=commandPaletteCommands.find(c=>c.id===id);
            if(cmd?.run)return cmd.run();""")
    swap('<div class="command-item-title">${cmd.title}</div>', '<div class="command-item-title">${deskEscape(cmd.title)}</div>')
    swap("if (tab === 'review') {\n                    setTimeout", """if(tab==='review'&&activeSub==='analytics'){
                    document.getElementById('smartSection')?.classList.add('v8-show');
                    document.getElementById('smartContent').style.display='block';
                }
                if (tab === 'review') {
                    setTimeout""")
    return s
