"""Hooks that let src/connect.js own subjects, study sessions and in-place refresh."""
from src.patching import replace_function

def patch(s):
    def swap(a,b,n=1):
        nonlocal s
        if a not in s: raise ValueError('connect.py anchor missing: '+a[:110])
        s=s.replace(a,b,n)
    # The v7 engine reads the ledger's view of history instead of recording its own.
    swap("                migrate();\n                hookCommitStats();\n","                migrate();\n")
    swap("durationSec: (s.duration || 0) * 60,","durationSec: s.duration || 0,")
    swap("window.v7 = v7;","window.v7 = v7;\n            window.v7Reload = () => { load(); renderAll(); };\n            window.v7Persist = save;\n            window.v7Score = subject => scoreSubject(subject).score;")
    # Task sessions carry their task, rating and note into the ledger.
    swap("""            modal.remove();
            currentSessionRating = 0;
            finalizeStopTimer(todo, totalSeconds);""","""            modal.remove();
            const rating = currentSessionRating;
            currentSessionRating = 0;
            finalizeStopTimer(todo, totalSeconds, {rating:rating || undefined, note:notes.trim()});""")
    swap("function finalizeStopTimer(todo, totalSeconds) {","/** @param {any} todo @param {number} totalSeconds @param {{rating?: number, note?: string}} [details] */\n        function finalizeStopTimer(todo, totalSeconds, details) {")
    swap("commitStats(todo.subject, totalSeconds);","commitStats(todo.subject, totalSeconds, {source:'task', taskId:todo.id, ...details});")
    swap("function commitStats(subject, durationSeconds) {","/** @param {string} subject @param {number} durationSeconds @param {object} [fields] @returns {any} */\n        function commitStats(subject, durationSeconds, fields) {")
    swap("commitStats(lobdellState.subject, elapsed);","commitStats(lobdellState.subject, elapsed, {source:'focus'});")
    swap("if (elapsed > 0 && allocation[lobdellState.subject]) {","if (elapsed > 0) {")
    # The subject editor saves through the registry, so a rename carries its records.
    s=s.replace("subjectList.map(x => ({ code: x.code, weeklyHours: x.weeklyHours || 0 }))","subjectList.map(x => ({ id: x.id, code: x.code, weeklyHours: x.weeklyHours || 0 }))")
    a=s.index("            const seen = new Set(), list = [];\n            (subjectDraft || []).forEach(r => {")
    end="setTimeout(() => location.reload(), 300);    // give sync a moment to send it\n"
    b=s.index(end,a)+len(end)
    s=s[:a]+"            Study.subjects.replaceAll(subjectDraft || []);\n"+s[b:]
    swap("Renaming a subject starts its study time for the week fresh. The page reloads when you save.","Renaming a subject updates its tasks, exams, marks, cards and study time too.")
    swap("            reducedMotion: false\n        };\n","            reducedMotion: false\n        };\n        const settingDefaults = structuredClone(settings);\n")
    # The daily history is kept in full.
    a=s.index('            // BUG FIX #10: Keep last 14 days'); b=s.index('            renderSessionLog();',a)
    s=s[:a]+s[b:]
    swap("            window.v8StartNow = function() {","            window.v8StartSession = v8StartSession;\n            window.v8StartNow = function() {")
    # Saved tasks and analytics are written only after they were read, so an early save cannot empty them.
    for name in ('Todos','Analytics'):
        flag='loaded'+name
        swap(f"        function load{name}State() {{\n",f"        let {flag} = false;\n        function load{name}State() {{\n            {flag} = true;\n")
        swap(f"        function save{name}State() {{\n",f"        function save{name}State() {{\n            if (!{flag}) return;\n")
    # Break nudges count the minutes studied today, with the session that runs now.
    s=replace_function(s,'updateStudyTime',"""        function updateStudyTime() {
            const running = Study.session?.running?.();
            if (!activeTimerId && !running) return;
            if (running ? running.paused || running.step === 'break' : isPaused) return;
            smartFeatures.totalStudyTimeToday = Math.floor((Study.sessions.total({from: localDate(), to: localDate()}) + (running?.studiedSec || 0)) / 60);
            checkAdaptiveReminders();
        }""")
    # Today can replace this view from outside the closure.
    swap("            function v8Render() {","            function v8Render() {\n                if (window.v8Render !== v8Render && window.v8Render) return window.v8Render();")
    # Every reader of the current block, the next block and deadlines uses the planner.
    swap("            function getCurrentBlock() {","            function getCurrentBlock() {\n                const b = Study.planner.current();\n                return b && {...b, start: Study.planner.clock(b.start), end: Study.planner.clock(b.end), dayKey: getCurrentDayKey()};\n            }\n            function legacyCurrentBlock() {")
    a=s.index('            function legacyCurrentBlock() {');b=s.index('\n            }\n',a);s=s[:a]+s[b+15:]
    swap("            function getNextBlock() {","            function getNextBlock() {\n                const b = Study.planner.next();\n                return b && {...b, start: Study.planner.clock(b.start), end: Study.planner.clock(b.end), dayKey: getCurrentDayKey()};\n            }\n            function legacyNextBlock() {")
    a=s.index('            function legacyNextBlock() {');b=s.index('\n            }\n',a);s=s[:a]+s[b+15:]
    swap("const subjectDeadlines = v7.deadlines.filter(d => d.subject === subject);","const subjectDeadlines = [...v7.deadlines, ...exams.filter(x => !x.rating), ...todos.filter(t => !t.completed && t.dueDate).map(t => ({subject: t.subject, date: t.dueDate + 'T' + (t.dueTime || '23:59')}))].filter(d => d.subject === subject && d.date);")
    # A hidden section opens for one visit without switching it back on.
    swap("""                    const sub = (TAB_CONFIG[tab].subs || []).find(s => s.id === subId);
""","""                    if (v8.visit !== subId) v8.visit = subId;
""")
    a=s.index("                    if (confirm(`${sub ? sub.label : 'This section'} is switched off.")
    b=s.index("                    return;\n",a)
    s=s[:a]+s[b+len("                    return;\n"):]
    swap("if (v8NavPrefs.off[activeSub] || !config.subs","if ((v8NavPrefs.off[activeSub] && v8.visit !== activeSub) || !config.subs")
    swap("if (route === 'start') {","if (route.startsWith('open=')) {\n                        const [kind, ...id] = route.slice(5).split(':');\n                        Study.open({kind, id: id.join(':')});\n                    } else if (route === 'start') {")
    return s
