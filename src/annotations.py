"""Make browser contracts explicit in the classic scripts."""
import re

def patch(s):
    def refine(script):
        pairs=[
            ('ae.isContentEditable','(ae instanceof HTMLElement && ae.isContentEditable)'),
            ('@param {Function} handler','@param {EventListener} handler'),
            ('const element = document.querySelector(selector);','const element = document.querySelector(selector);\n            if(!(element instanceof HTMLElement))return null;'),
            ('const el = document.getElementById(id); if (el) { const v = el.value;', 'const el = document.getElementById(id); if (el instanceof HTMLSelectElement) { const v = el.value;'),
            ('({todo,index})).filter(x=>ids.has(x.todo.id))','({todo,index,dismissals:[]})).filter(x=>ids.has(x.todo.id))'),
            ('isNaN(d) ? null : localDate(d)','isNaN(d.getTime()) ? null : localDate(d)'),
            ('dueDate - today','dueDate.getTime() - today.getTime()'),
            ('at(date) - at(sc.start || r.created || date)','at(date).getTime() - at(sc.start || r.created || date).getTime()'),
            ('new Date(b.timestamp) - new Date(a.timestamp)','new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()'),
            ('examStartDate(a) - examStartDate(b)','examStartDate(a).getTime() - examStartDate(b).getTime()'),
            ('examStartDate(e) - now','examStartDate(e).getTime() - now.getTime()'),
            ('const ms = start - now;', 'const ms = start.getTime() - now.getTime();'),
            ('.setHours(0, 0, 0, 0) - today)', '.setHours(0, 0, 0, 0) - today.getTime())'),
            ('examDate - today','examDate.getTime() - today.getTime()'),
            ('typeof Chart','typeof window.Chart'),
            ("origApply && origApply();","if(!origApply())return false;"),
            ("fmStartCycle('_customApplied');","fmStartCycle('_customApplied');return true;"),
            ('stopTimer(firstTodo.id)','stopTimer()'),
            ('        toggleFocusMode = function() {','        window.toggleFocusMode = function() {'),
            ('startTimer = function(id) {','window.startTimer = function(id) {'),
            ('const active = document.activeElement;\n                const key = active?.dataset?.marksField;', 'const active = document.activeElement;\n                const key = active instanceof HTMLElement ? active.dataset.marksField : null;'),
            ("(0-10):', marksState.improveThreshold);", "(0-10):', String(marksState.improveThreshold));"),
            ('((hours / target) * 100).toFixed(1)','(target ? (Number(hours) / target) * 100 : 0).toFixed(1)'),
            ('parseFloat(settings.dailyGoal)','Number(settings.dailyGoal)'),
            ('if (label) { label.style.color','if (label instanceof HTMLElement) { label.style.color'),
            ("if (el && settings[field] !== undefined) {\n                    el.value = settings[field];","if ((el instanceof HTMLInputElement || el instanceof HTMLSelectElement) && settings[field] !== undefined) {\n                    el.value = String(settings[field]);"),
            ('if (el && settings[field] !== undefined) {\n                    el.checked', 'if (el instanceof HTMLInputElement && settings[field] !== undefined) {\n                    el.checked'),
            ("document.getElementById('dailyGoal_' + d)", "document.getElementById(`dailyGoal_${d}`)"),
            ('if (el) el.value = byDay[d] !== undefined ? byDay[d] : 8;', 'if (el instanceof HTMLInputElement) el.value = String(byDay[d] ?? 8);'),
            ('el ? (parseFloat(el.value) || 8)', 'el instanceof HTMLInputElement ? (parseFloat(el.value) || 8)'),
            ('if (!wrap || wrap.__mfBound)', 'if (!wrap || wrap.dataset.mfBound)'),
            ('wrap.__mfBound = true;', "wrap.dataset.mfBound = 'true';"),
            ('var fn = window[name];', 'const fn = Reflect.get(window,String(name));'),
            ('const fn=window[name]', 'const fn=Reflect.get(window,String(name))'),
            ('window[name]=function(...args){','Reflect.set(window,name,function(...args){'),
            ('return result\n }\n}\nfor(const name of', 'return result\n })\n}\nfor(const name of'),
            ('const byId=id=>document.getElementById(id)', '/** @param {string} id */\nconst byId=id=>document.getElementById(id)'),
            ("byId('pickSubject').close()", "document.getElementById('pickSubject').close()"),
            ('if(node.nodeType===1){','if(node instanceof Element){'),
            ("if(change.target===modal||change.target.matches(dialogSelector))","if(change.target===modal||(change.target instanceof Element && change.target.matches(dialogSelector)))"),
            ("if(!modal.contains(document.activeElement))modalOpener=document.activeElement","if(!modal.contains(document.activeElement))modalOpener=document.activeElement"),
            ("function getGreeting() {","/** @returns {string} */\n            function getGreeting() {"),
        ]
        for old,new in pairs:script=script.replace(old,new)
        # Numeric counters are serialized explicitly for DOM properties.
        script=re.sub(r'(\.(?:textContent|style\.strokeDashoffset|style\.strokeDasharray|style\.opacity|value) = )(todayStats.tasksDone|count|offset|lobdellState.sessionsToday(?: \|\| 0)?|circumference(?: - \(circumference \* pct / 100\))?|tasksDone|distractions.count|todayCount|weekCount|weeklyGoals\.\w+|progress|getTodayGoal\(\)|streak|dueCards|ts.urgent(?: \|\| ts.open)?|studyStreak.current|\(lobdellState && lobdellState.sessionsToday\) \|\| 0);',r'\1String(\2);',script)
        # Only element events have a corresponding control to act on.
        script=re.sub(r"(document\.addEventListener\(['\"](?:keydown|dragstart|dragover|dragleave|drop|change)['\"],\s*(?:function\(e\)|\(?e\)?\s*=>)\s*\{)", r'\1if(!(e.target instanceof HTMLElement))return; ',script)
        return script
    return re.sub(r'(<script[^>]*>)([\s\S]*?)(</script>)',lambda m:m[1]+refine(m[2])+m[3],s)
