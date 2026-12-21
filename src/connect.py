"""Hooks that let src/connect.js own subjects, study sessions and in-place refresh."""

def patch(s):
    def swap(a,b,n=1):
        nonlocal s
        if a not in s: raise ValueError('connect.py anchor missing: '+a[:110])
        s=s.replace(a,b,n)
    # The v7 engine reads the ledger's view of history instead of recording its own.
    swap("                migrate();\n                hookCommitStats();\n","                migrate();\n")
    swap("durationSec: (s.duration || 0) * 60,","durationSec: s.duration || 0,")
    swap("window.v7 = v7;","window.v7 = v7;\n            window.v7Reload = () => { load(); renderAll(); };\n            window.v7Persist = save;")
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
