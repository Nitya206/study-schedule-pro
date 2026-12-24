from pathlib import Path
import re,base64,os,importlib
os.chdir(Path(__file__).parent)
D=Path('docs/upgrade')
N=D/'node_modules'
S=Path('src')
s=(D/'original.html').read_text()
s=re.sub('<!-- saved from url=.*?-->','',s)
# The legacy universal reset sits in the lowest layer, so layered feature spacing is not zeroed.
s=s.replace('''        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
            -webkit-tap-highlight-color: transparent;
        }''','''        @layer reset { * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
            -webkit-tap-highlight-color: transparent;
        } }''',1)
s=s.replace(', maximum-scale=1.0, user-scalable=no','')
s=re.sub('<link href="https://fonts.googleapis.com/.*?>','',s)
s=re.sub('file:///Users/[^"]+?#','#',s)
s=s.replace('id="main-content"','id="main-content" tabindex="-1"')
s=s.replace("if (!subjectList.length && typeof showToast === 'function') {","if (false) {")
s=re.sub(r"            if \(false\) \{\s*showToast\('Add your subjects.*?\n            }","",s)
s=s.replace("setInterval(() => { if (!document.hidden) updateClock(); }, 1000);","")
s=s.replace("if (btn.dataset.v8Wired) return;", "if (btn.dataset.v8Wired || !['today','plan','review','more'].includes(btn.dataset.tab)) return;")
s=s.replace("role=\"tablist\" aria-label=\"Sub-section nav\"","role=\"navigation\" aria-label=\"Sections\"")
s=s.replace('onclick="openManageSubjectsModal()"','onclick="openSubjects()"')
s=s.replace("if (v8NavPrefs.off[activeSub]) {","if (v8NavPrefs.off[activeSub] || !config.subs.some(s=>s.id===activeSub)) {")
s=s.replace('// Scroll to top always',"""window.refreshShell?.(tab,activeSub);
                // Scroll to top always""")
s=s.replace('const commandPaletteCommands = [',"""const commandPaletteCommands = [
            ...['today','exams','marks','srs','logs'].map(id=>({id,title:'Go to '+(id==='srs'?'Flashcards (SRS)':id[0].toUpperCase()+id.slice(1)),icon:'→',desc:'Open section',group:'Navigation'})),""")
s=s.replace("switch(id) {\n                case 'schedule':","""if(['today','exams','marks','srs','logs'].includes(id)) return jump(id);
            switch(id) {
                case 'schedule':""")
s=s.replace("if (typeof toggleActiveTimer === 'function') toggleActiveTimer();","jump('timer'); if(lobdellState.isRunning) lobdellPause(); else if(lobdellState.isPaused) lobdellResume(); else lobdellStart();").replace("if (typeof toggleHideCompleted === 'function') toggleHideCompleted();","jump('schedule');toggleCompletedBlocks();").replace("if (typeof navigateToToday === 'function') navigateToToday();","jump('schedule');switchDay(getCurrentDayKey());")
s=s.replace("case 'timer': \n                case 'lobdell': scrollToSection('lobdellSection'); break;","case 'timer': jump('timer'); break; case 'lobdell': v8StartNow(); break;")
s=s.replace('Start/Stop Timer','Start or pause timer')
s=s.replace("function scrollToSection(sectionId) {\n            const el", "function scrollToSection(sectionId) {\n            if(window.routeSection?.(sectionId))return;\n            const el")
s=s.replace("function applyTheme(options = {}) {","function applyTheme(options = {}) {\n            if(!options.skipSave)window.chooseMode?.(document.getElementById('themeMode').value);")
s=s.replace("const saved = localStorage.getItem('theme');\n            if (saved) setTheme(saved);","window.paintMode?.();")
s=s.replace('function setTheme(theme) {','function setTheme(theme) {\n            if(window.chooseMode)return chooseMode(theme);')
s=s.replace('Current: Dark mode','Choose a theme or follow your device')
s=s.replace('Study Schedule Pro version 6.0 loaded and ready','Tidy ready')
# The name on screen. File names, storage keys and links keep the old one.
for a,b in [('<title>Study Schedule Pro</title>','<title>Tidy</title>'),('content="Study Schedule Pro - Enhanced Edition"','content="Tidy, a study planner that keeps your day in order"'),('content="Study Pro"','content="Tidy"')]:
    assert s.count(a)==1,a;s=s.replace(a,b)
s=s.replace('<body class=', '<body class=',1)
s=s.replace('<head>', '''<head><style>@layer reset, vision;</style><script>'''+(S/'demoframe.js').read_text()+'''</script><script>
function preferredMode(){try{return localStorage.getItem('theme')||JSON.parse(localStorage.getItem('settings_v4')||'{}').themeMode||'auto'}catch{return 'auto'}}
function syncMode(){const mode=preferredMode();document.documentElement.dataset.mode=mode==='auto'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):mode}
syncMode()
</script>''',1)
for name in ['tasks','timework','academic','home','review','data','finalize','verification','connect']:
 if (S/(name+'.py')).exists():s=importlib.import_module('src.'+name).patch(s)
icons={}
for i in 'book-open sun moon calendar-days panels-top-left settings-2 layers search bell layout-grid graduation-cap circle-check flame timer play plus arrow-right arrow-up-right clock-3 chevron-right chevron-down zap target notebook-pen chart-no-axes-column calendar-check list-checks command x circle-help watch maximize audio-lines waves cloud-rain volume-x sparkle coffee pencil-line equal settings library book-marked alarm-clock circle-play cards activity trending-up chart-column check folder-open keyboard ellipsis chevron-left'.split():
 p=N/'lucide-static/icons'/(i+'.svg')
 if p.exists():icons[i]=p.read_text().split('-->')[-1].strip().replace('<svg','<svg aria-hidden="true"').replace('width="24"','width="20"').replace('height="24"','height="20"')
import json
# Reworked features load last, so their functions win. STUDY_ONLY builds a chosen few.
features={'F02':['schedule'],'F04':['session'],'F07':['marksrules','marks'],'F08':['cards'],'F11':['setup'],'F03':['tasklist'],'F05':['exams'],'F06':['attendance'],'F09':['insights'],'F10':['logbook'],'F01':['today'],'F12':['finder']}
only=os.environ.get('STUDY_ONLY')
live=[f for f,names in features.items() if (S/(names[-1]+'.js')).exists() and (only is None or f in only.split(','))]
fresh=['capture','mount']+[n for f in live for n in features[f]]
css='@font-face{font-family:InterPro;src:url(data:font/woff2;base64,'+base64.b64encode((N/'@fontsource-variable/inter/files/inter-latin-wght-normal.woff2').read_bytes()).decode()+') format("woff2");font-weight:100 900;font-display:swap}\n'
parts=['vision','connect','surfaces','kit','planner'] if os.environ.get('STUDY_FOUNDATION') else ['vision','connect','surfaces','kit','planner','daily','records','journal','desk','preferences','focus','ledger','taskfinish','chartfinish','plannercraft','academiccraft','reviewcraft']
if not os.environ.get('STUDY_FOUNDATION'):parts+=fresh
else:live=[]
parts+=['picker','looks']
if not os.environ.get('STUDY_FOUNDATION'):parts+=['demodata','demos']+['demo-'+n for n in 'today schedule todos timer exams attendance marks srs analytics logs settings'.split()]
css+='\n'.join(p.read_text() for p in [S/'foundation.css',S/'home.css',S/'polish.css',*[S/(part+'.css') for part in parts]] if p.exists())
# Text sizes in these styles follow the Text size setting through --fs.
css=re.sub(r'(?<![\w-])(font(?:-size)?:)([^;}]+)',lambda m:m[1]+re.sub(r'(?<![\w.-])(\d*\.?\d+)px',r'calc(\1px*var(--fs,1))',m[2]) if '@font-face' not in m[0] else m[0],css)
js='const STUDY_REPLACED='+json.dumps(live)+';\nconst icons='+json.dumps(icons)+';const icon=name=>icons[name]||"";\n'+'\n'.join(p.read_text() for p in [S/'shell.js',S/'home.js',S/'safety.js',*[S/(part+'.js') for part in parts]] if p.exists())
s=s.replace('</head>','<style>'+css+'</style></head>',1)
s=s.replace('</body></html>','<script>'+js+'</script></body></html>')
s=importlib.import_module('src.types').patch(s)
s=importlib.import_module('src.annotations').patch(s)
s=s.replace('requestAnimationFrame(function() { requestAnimationFrame(v8Render); });','v8Render();')
s=s.replace("ic.textContent = ICON[type] || ICON.info;", "ic.textContent=({success:'✓',error:'!',warning:'!',info:'i'})[type]||'i';")
s=s.replace('host.appendChild(el);', '''if(type==='error'||type==='warning'||action){
                    const close=document.createElement('button');close.type='button';close.className='dismissNotice';close.setAttribute('aria-label','Dismiss notification');close.textContent='×';close.onclick=()=>el.remove();el.appendChild(close)
                }
                host.appendChild(el);''',1)
if 'desk' in parts:
 s=s.replace('<span class="fmo-block-time" id="focusBlockTime"></span>','<span class="fmo-block-time" id="focusBlockTime"></span><span id="focusTimerDisplay" aria-label="Remaining block time"></span>')
 s=s.replace("if (ts) ts.textContent = 'NO TASK';","if (ts) ts.textContent = lobRunning?'FOCUS SESSION':'NO TASK';")
 s=s.replace("if (tn) tn.textContent = 'tap ▶ to start tracking a task';", "if (tn) tn.textContent = lobRunning ? (lobdellState.subject && lobdellState.subject!=='Other' ? lobdellState.subject : 'Free study') : 'Start a task to track time';")

 s=s.replace("                // Scroll to top always\n                window.scrollTo({ top: 0, behavior: 'instant' });","")
 s=s.replace("v8._currentTab = tab;", "if(window.scrollY) window.scrollTo({top:0, behavior:'instant'});\n                v8._currentTab = tab;")


 a=s.index('        function lobdellPause()')
 b=s.index('        function lobdellSkipStep()',a)
 s=s[:a]+s[a:b].replace('updateLobdellControls();','updateLobdellUI(); updateLobdellControls();')+s[b:]
 s=s.replace("circularPhaseLabelEl.textContent = step ?", "circularPhaseLabelEl.textContent = lobdellState.isPaused ? 'PAUSED' : step ?")
 a=s.index('        function selectScheduleDay(dayIndex)')
 b=s.index('        function calculateDayStats',a)
 s=s[:a]+'''        function selectScheduleDay(dayIndex) {
            const day=['monday','tuesday','wednesday','thursday','friday','saturday','sunday'][dayIndex];
            if(day){jump('schedule');switchDay(day)}
        }

'''+s[b:]
 s=s.replace('class="week-day-card ${isToday', 'tabindex="0" role="button" class="week-day-card ${isToday')
 s=s.replace("return 'Late night';", "return 'Night study';").replace("return 'Late evening';", "return 'Good evening';")

 s=s.replace("document.getElementById('v8CapturePreview').innerHTML = '';\n                    setTimeout(v8Render, 100);", "document.getElementById('v8CapturePreview').innerHTML = '';\n                    v8Render(); capturedReading(parsed.kind);")
 s=s.replace('${step.icon} ${step.name} in Progress','${step.name} in progress')
a=s.index('        function initCharts()')
b=s.index('        function updateCharts()',a)
chart=s[a:b]
for shade in ('#a3b8d1','#d4e4f7'):
 chart=chart.replace("color: '"+shade+"'", "color: () => document.documentElement.dataset.mode==='light'?'#355256':'#c5e4e0'")
s=s[:a]+chart+s[b:]
s=s.replace("const todayStr = getCurrentDayKey ? getCurrentDayKey() : new Date().toISOString().split('T')[0];","const todayStr = localDate();")
s=s.replace("document.getElementById('focusTodoTimerDisplay').textContent = display;", "document.getElementById('fmo-elapsed-val').textContent = display;")
s=s.replace("showToast('Focus started · ' + lobdellState.subject, 'success');","if (!focusMode) showToast('Focus started · ' + lobdellState.subject, 'success');")
s=s.replace("te.textContent = eStr; te.style.display", "te.style.display")
s=s.replace("showToast('Focus Mode activated', 'success');",'').replace("showToast('Focus Mode deactivated', 'info');",'')
s=s.replace("const todo = todoId\n                ? todos.find(t => t.id === todoId)\n                : todos.find(t => !t.completed && t.subject);","const todo = todoId ? todos.find(t => t.id === todoId) : null;")
s=s.replace("if (todo) startTimer(todo.id);\n\n            // Stop any existing", "if (todo && todo.id !== activeTimerId) startTimer(todo.id);\n\n            // Stop any existing")
s=s.replace("if (statusEl) statusEl.textContent = 'Ready to Start';","if (statusEl) statusEl.textContent = 'Ready to focus';").replace("if (stepLabelEl) stepLabelEl.textContent = 'Click Start to begin';","if (stepLabelEl) stepLabelEl.textContent = '';")
s=s.replace("function showToast(message, type = 'info', action) {","function showToast(message, type = 'info', action) {\n            if(!action && document.body.classList.contains('focus-mode-active') && /^(Timer started for |Timer paused|Timer resumed|🔊 Ambient|🔇 Ambient)/.test(message)) return;")
s=s.replace('&#x1F389;</div>',"✓</div>").replace("todo ? (todo.timeSpent || 0) : 0","todo ? (todo.accumulatedSeconds || 0) : 0")
s=s.replace("var count = 10;\n            _fmAutoRedirectTimer", "card.querySelector('button')?.focus();\n            var count = 10;\n            _fmAutoRedirectTimer")
s=s.replace("const todo = activeTimerId ? todos.find(t => t.id === activeTimerId) : todos.find(t => !t.completed && t.subject);\n            if (todo) {\n                _fmPendingTodoId","const todo = activeTimerId ? todos.find(t => t.id === activeTimerId) : null;\n            if (!todo) { document.getElementById('focusBegin')?.focus(); return; }\n            if (todo) {\n                _fmPendingTodoId")
s=s.replace('todoPill.textContent = String(ts.urgent || ts.open);','todoPill.textContent = String(ts.open);')
s=s.replace('const liveClasses = calculateDayStats(day).classes;',"""const liveClasses = calculateDayStats(day).classes;
                const blockCount = data.slots?.length || 0;
                const dayCount = liveClasses ? liveClasses + (liveClasses === 1 ? ' class' : ' classes') : blockCount + (blockCount === 1 ? ' block' : ' blocks');""").replace('${liveClasses} classes','${dayCount}')
for f in live:
 for name in features[f]:
  if (S/(name+'.py')).exists():s=importlib.import_module('src.'+name).patch(s)
Path(os.environ.get('STUDY_OUT','outputs/Study-Schedule-Pro.html')).write_text(s)
