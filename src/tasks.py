"""Improve task creation, recurrence, capture and recoverable task actions."""
import re


def patch(s):
    def replace(old, new):
        nonlocal s
        if old not in s:
            raise ValueError(f'Task upgrade anchor missing: {old[:100]}')
        s = s.replace(old, new, 1)

    # Shared mutation. Preserve all canonical fields and numeric identifiers.
    start = s.index('            subjects.forEach((subject, i) => {', s.index('function addTodo()'))
    end = s.index("            input.value = '';", start)
    s = s[:start] + '''            if (!createTasks({task, subjects, priority, kind: kindVal,
                dueDate: dueDateFinal, dueWindow, dueTime: dueTimeVal,
                estimatedMinutes: estimatedTime, recurring, category})) return false;

''' + s[end:]
    start = s.index("            hapticFeedback('light');", s.index('function addTodo()'))
    end = s.index('        // The ✓ / ✕ buttons.', start)
    s = s[:start] + '''            // Keep the list aligned with the actual new task.
            if (todoKind !== 'all' && todoKind !== kindVal) setTodoKind(kindVal);
            if (currentFilter !== 'today' || !dueDateFinal || dueDateFinal === localDate()) {
                filterTodos('today');
                if (dueDateFinal && dueDateFinal !== localDate()) filterTodos('all');
            } else filterTodos('all');
            return true;
        }

        function taskEscape(value) {
            return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
        }

        function safeTaskUrl(url) {
            try {
                const parsed = new URL(url);
                return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : null;
            } catch (_) { return null; }
        }

        function nextTaskId() {
            let id = Date.now();
            while (todos.some(t => t.id === id)) id++;
            return id;
        }

        function normalizedTaskPriority(value) {
            return ({high:'High',urgent:'High',medium:'Medium',low:'Low'})[String(value).toLowerCase()] || 'Medium';
        }

        function createTasks(data) {
            const task = String(data.task || '').trim();
            const subjects = [...new Set(data.subjects || [])].filter(x => Object.hasOwn(allocation,x));
            if (!task || !subjects.length) {
                showToast('Enter a task and select a subject', 'warning');
                return false;
            }
            subjects.forEach(subject => {
                todos.unshift({
                    id: nextTaskId(), task, subject,
                    priority: normalizedTaskPriority(data.priority), kind: data.kind || 'study',
                    dueDate: data.dueDate || null, dueWindow: data.dueWindow || null,
                    dueTime: data.dueTime || null,
                    estimatedMinutes: Number(data.estimatedMinutes) > 0 ? Math.round(Number(data.estimatedMinutes)) : null,
                    recurring: data.recurring || null, category: data.category || null,
                    completed: false, accumulatedSeconds: 0, lastStartTime: null,
                    createdAt: new Date().toISOString(), subtasks: [],
                    sessionNotes: [], sessionRatings: [], isFocusTodo: false
                });
            });
            hapticFeedback('light');
            saveTodosState(); renderTodos(); updateDailyGoalProgress();
            showToast(subjects.length > 1 ? `Task added to ${subjects.length} subjects` : 'Task added', 'success');
            return true;
        }

        // Each completed occurrence schedules its successor. Overdue work remains
        // open until the student explicitly completes it.
        function nextRecurringOccurrence(todo) {
            if (!['daily','weekly','weekdays'].includes(todo.recurring)) return;
            if (todos.some(t => t.previousRecurringId === todo.id)) return;
            const now = localDate();
            const base = new Date((todo.dueDate || todoLoggedOn(todo) || now) + 'T12:00:00');
            if (!Number.isFinite(+base)) return;
            do {
                base.setDate(base.getDate() + (todo.recurring === 'weekly' ? 7 : 1));
            } while (localDate(base) <= now || (todo.recurring === 'weekdays' && [0,6].includes(base.getDay())));
            const next = {...todo, id:nextTaskId(), previousRecurringId:todo.id,
                dueDate:localDate(base), createdAt:new Date().toISOString(), completed:false,
                accumulatedSeconds:0, lastStartTime:null, archived:false, isFocusTodo:false,
                progress:0, subtasks:(todo.subtasks || []).map(st=>({...st, completed:false})),
                sessionNotes:[], sessionRatings:[]};
            delete next.notDone; delete next.notDoneDate;
            todos.unshift(next);
        }

        function processRecurringTodos() {
            // Legacy recurring rows remain readable. Completion now advances
            // the schedule, rather than silently marking missed days done.
        }

''' + s[end:]
    # Replace completion and deletion with shared recoverable transitions.
    start = s.index('        function toggleComplete(id) {')
    end = s.index('        // ==================== NEW ENHANCED FEATURES', start)
    s = s[:start] + '''        function refreshTaskViews() {
            saveTodosState(); renderTodos(); updateTopStats();
            if (typeof renderFocusMiniTodos === 'function') renderFocusMiniTodos();
            if (typeof updateWeeklyGoalsDisplay === 'function') updateWeeklyGoalsDisplay();
            if (typeof v8Render === 'function') v8Render();
        }

        function changeTaskCompletion(todo, done) {
            if (!todo || !!todo.completed === done || (done && !canCompleteTodo(todo))) return null;
            if (activeTimerId === todo.id) stopTimer();
            const previous = {completed:!!todo.completed, completedAt:todo.completedAt, notDone:todo.notDone, notDoneDate:todo.notDoneDate};
            const oldSuccessors = new Set(todos.filter(t=>t.previousRecurringId===todo.id).map(t=>t.id));
            todo.completed = done;
            if(done)todo.completedAt=new Date().toISOString();else delete todo.completedAt;
            if (done) {
                delete todo.notDone; delete todo.notDoneDate;
                todayStats.tasksDone++;
                nextRecurringOccurrence(todo);
            } else todayStats.tasksDone = Math.max(0, todayStats.tasksDone - 1);
            const generated = todos.filter(t=>t.previousRecurringId===todo.id && !oldSuccessors.has(t.id)).map(t=>t.id);
            return () => {
                const current = todos.find(t=>t.id===todo.id);
                if (!current || !!current.completed !== done) return;
                current.completed = previous.completed;
                if(previous.completedAt)current.completedAt=previous.completedAt;else delete current.completedAt;
                if (previous.notDone === undefined) delete current.notDone; else current.notDone = previous.notDone;
                if (previous.notDoneDate === undefined) delete current.notDoneDate; else current.notDoneDate = previous.notDoneDate;
                todayStats.tasksDone = Math.max(0, todayStats.tasksDone + (done ? -1 : 1));
                todos = todos.filter(t=>!generated.includes(t.id) || t.completed || t.accumulatedSeconds > 0);
            };
        }

        function toggleComplete(id) {
            const todo = todos.find(t => t.id === id);
            if (!todo) return;
            const undo = changeTaskCompletion(todo, !todo.completed);
            if (!undo) { showToast('Complete the dependency first', 'warning'); return; }
            refreshTaskViews(); hapticFeedback(todo.completed ? 'success' : 'light');
            showToast(todo.completed ? 'Task completed' : 'Task reopened', 'success', {
                label:'Undo', fn:()=>{undo(); refreshTaskViews();}
            });
            autoHideCompletedTodos();
        }

        function removeTasks(ids) {
            const removed = todos.map((todo,index)=>({todo,index})).filter(x=>ids.has(x.todo.id));
            if (!removed.length) return false;
            if (ids.has(activeTimerId)) stopTimer();
            function mark(store,key,record) {
                const old = store[key];
                store[key] = true;
                record.dismissals.push(()=>{if(old===undefined) delete store[key]; else store[key]=old;});
            }
            removed.forEach(record => {
                const t=record.todo;
                record.dismissals=[];
                if(t.ritual) mark(ritualDismissed,t.ritual.key,record);
                if(t.shopping) mark(shoppingDismissed,t.shopping.id,record);
                if(t.budget) mark(budgetDismissed,t.budget.key,record);
            });
            todos = todos.filter(t=>!ids.has(t.id));
            refreshTaskViews();
            showToast(removed.length===1?'Task removed':`${removed.length} tasks removed`, 'success', {
                label:'Undo',
                fn:()=>{
                    for(const record of removed){
                        record.dismissals.forEach(fn=>fn());
                        if(!todos.some(t=>t.id===record.todo.id)) todos.splice(record.index,0,record.todo);
                    }
                    refreshTaskViews();
                }
            });
            return true;
        }

        function deleteTodo(id) { removeTasks(new Set([id])); }

''' + s[end:]
    # Bulk path uses identical completion transition, including recurrences and dependency checks.
    replace("if (selectedTodos.size === 0) {", "if (!bulkMode) {")
    replace('<span class="bulk-count">${selectedTodos.size} selected</span>', '''<span class="bulk-count">${selectedTodos.size} selected</span>
                <button class="bulk-btn" onclick="selectVisibleTasks()">Select visible</button>''')
    start = s.index('        function bulkComplete() {')
    end = s.index('        // ==================== PART 4: TODO ARCHIVE', start)
    s = s[:start] + '''        function selectVisibleTasks() {
            document.querySelectorAll('#todoList .todo-item[data-todo-id]').forEach(el=>{
                if(el.getClientRects().length) selectedTodos.add(Number(el.dataset.todoId));
            });
            renderTodos(); renderBulkActionsBar();
        }

        function bulkComplete() {
            const actions = [];
            let blocked = 0;
            selectedTodos.forEach(id=>{
                const t=todos.find(x=>x.id===id);
                if(t && !t.completed) {
                    const undo=changeTaskCompletion(t,true);
                    if(undo) actions.push(undo); else blocked++;
                }
            });
            clearSelection(); refreshTaskViews();
            showToast(`${actions.length} completed${blocked?' · '+blocked+' blocked':''}`, 'success',
                actions.length ? {label:'Undo',fn:()=>{actions.reverse().forEach(fn=>fn());refreshTaskViews();}} : undefined);
        }

        function bulkDelete() {
            const ids = new Set(selectedTodos);
            clearSelection();
            removeTasks(ids);
        }

        function bulkArchive() {
            const changed=todos.filter(t=>selectedTodos.has(t.id)&&!t.archived);
            if (changed.some(t=>t.id===activeTimerId)) stopTimer();
            changed.forEach(t=>t.archived=true);
            clearSelection(); refreshTaskViews();
            if(changed.length)showToast(`${changed.length} tasks archived`,'success',{
                label:'Undo',fn:()=>{changed.forEach(t=>t.archived=false);refreshTaskViews();}
            });
        }

        function clearSelection() {
            selectedTodos.clear(); bulkMode=false;
            document.getElementById('bulkActionsBar')?.remove();
            document.getElementById('bulkSelectBtn')?.classList.remove('active');
            renderTodos();
        }

''' + s[end:]
    # Preserve legacy priority casing and correct smart filter calculations.
    s=s.replace("t.task.toLowerCase().includes(searchQuery)", "String(t.task || t.title || '').toLowerCase().includes(searchQuery)")
    s=s.replace("t.subject.toLowerCase().includes(searchQuery)", "String(t.subject || '').toLowerCase().includes(searchQuery)")
    s=s.replace("priorityOrder[a.priority]", "priorityOrder[normalizedTaskPriority(a.priority)]")
    s=s.replace("priorityOrder[b.priority]", "priorityOrder[normalizedTaskPriority(b.priority)]")
    s=s.replace("const isDueToday = due && due <= today.getTime() && due >= now - 86400000;", "const isDueToday = todoInToday(todo, localDate());")
    s=s.replace("const isUrgent = (todo.priority === 'high') || (due && due - now < 2 * 86400000);", "const isUrgent = !todo.completed && !todo.notDone && (normalizedTaskPriority(todo.priority)==='High' || (todo.dueDate && todo.dueDate <= localDate()));")
    s=s.replace("const ageDays = (now - (todo.created || todo.createdAt || todo.id || now)) / 86400000;", "const ageDays = (now - (+new Date(todo.created || todo.createdAt || todo.id || now))) / 86400000;")
    s=s.replace("delete todo.notDone; delete todo.notDoneDate;\n                toggleComplete(id);", "toggleComplete(id);")
    s=s.replace("onclick=\"filterByTag('${tag}')\"", "onclick=\"filterByTag(this.dataset.tag)\" data-tag=\"${taskEscape(tag)}\"")
    s=s.replace('title="Filter by ${tag}"','title="Filter by ${taskEscape(tag)}"')
    s=s.replace('                    ${tag}\n                </button>','                    ${taskEscape(tag)}\n                </button>')
    s=s.replace('        function processRecurringTodos() {\n            // Legacy recurring rows remain readable. Completion now advances\n            // the schedule, rather than silently marking missed days done.\n        }', """        function processRecurringTodos() {
            // Advance previously completed legacy series when no successor exists.
            // Preserve older completed and overdue rows as history.
            const latest = new Map();
            for (const todo of todos) {
                if(!todo.recurring || todo.archived) continue;
                const key=JSON.stringify([todo.task,todo.subject,todo.recurring]);
                const existing=latest.get(key);
                if(!existing || Date.parse(todo.createdAt)>Date.parse(existing.createdAt)) latest.set(key,todo);
            }
            const size=todos.length;
            latest.forEach(todo=>{if(todo.completed&&!todos.some(t=>t.previousRecurringId===todo.id))nextRecurringOccurrence(todo)});
            if(todos.length!==size)saveTodosState();
        }""")
    # Input parsing and safe previews. Preserve normal form fields when using capture.
    replace("if (!token) return null;\n                const t = token.toLowerCase().replace", "if (!token) return null;\n                if (token.toLowerCase() === 'other') return 'Other';\n                const direct = Object.keys(allocation).find(s=>s.toLowerCase()===token.toLowerCase());\n                if(direct) return direct;\n                const t = token.toLowerCase().replace")
    replace('if (isoMatch) return new Date(isoMatch[1]);', '''if (isoMatch) {
                    const date = new Date(isoMatch[1] + 'T12:00:00');
                    return Number.isFinite(+date) && localDate(date)===isoMatch[1] ? date : null;
                }''')
    replace('return new Date(yr, mo, day, 23, 59, 59);', '''const date = new Date(yr, mo, day, 12);
                    return date.getDate() === day && date.getMonth() === mo && date.getFullYear() === yr ? date : null;''')
    span=s.index('            function parseCapture(raw) {')
    tail=s.index('            // ============ Today screen rendering',span)
    capture=s[span:tail]
    capture=capture.replace("if (d) { due = d; body = body.replace(dueMatch[0], '').trim(); }", "if (!d) return {kind:'error',msg:'Invalid due date. Try today, tomorrow or YYYY-MM-DD.'};\n                        due = d; body = body.replace(dueMatch[0], '').trim();")
    capture=capture.replace("return { kind: 'todo', subject:", "if(!body.trim()) return {kind:'error',msg:'Enter a task name first.'};\n                    return { kind: 'todo', subject:")
    capture=capture.replace("return { kind: 'start', subject: subj, minutes: dur || 47 };","return dur && dur <= 1440 ? {kind:'start',subject:subj,minutes:dur} : {kind:'error',msg:'Choose a duration between 1 and 1,440 minutes.'};")
    capture=capture.replace("if (!dur) return", "if (!dur || dur > 1440) return")
    capture=capture.replace("""                    v8StartSession(p.subject, p.minutes);
                    showToast(`Starting ${p.subject} · ${p.minutes}min`, 'success');
                    return true;""","""                    return v8StartSession(p.subject, p.minutes, true) !== false;""")
    for field in ['p.msg','p.subject','p.title','p.priority','p.front.slice(0,30)']:
        # escaping previews only, keep toast text as originally written
        head,sep,rest=capture.partition('            function executeCapture(p)')
        head=head.replace('${'+field+'}', '${taskEscape('+field+')}')
        capture=head+sep+rest
    start=capture.index("                if (p.kind === 'todo') {",capture.index('function executeCapture'))
    end=capture.index("                if (p.kind === 'log')",start)
    capture=capture[:start]+'''                if (p.kind === 'todo') {
                    return createTasks({task:p.title,subjects:[p.subject],priority:p.priority,
                        kind:p.subject==='Other'?'other':'study',dueDate:p.due?localDate(p.due):null});
                }
'''+capture[end:]
    s=s[:span]+capture+s[tail:]
    # HTML escaping covers task, subtask, category and subject interpolations in rendered HTML.
    # Also sanitize URLs, but preserve URL and label values in storage for legacy compatibility.
    for old,new in [
        ('${st.text}</span>', '${taskEscape(st.text)}</span>'),
        ('href="${link.url}" target="_blank" class="todo-link" title="${link.label}"','href="${taskEscape(safeTaskUrl(link.url)||\'#\')}" target="_blank" rel="noopener noreferrer" class="todo-link" title="${taskEscape(link.label)}"'),
        ('🔗 ${link.label}', '🔗 ${taskEscape(link.label)}'),
        ('${todo.task}</div>', '${taskEscape(todo.task)}</div>'),
        ('${todo.task}</span>', '${taskEscape(todo.task)}</span>'),
        ('${todo.subject}</div>', '${taskEscape(todo.subject)}</div>'),
        ('tag-${todo.subject}"','tag-${taskEscape(todo.subject)}"'),
        ('${todo.subject}\n                                </span>','${taskEscape(todo.subject)}\n                                </span>'),
        ('${t.task}</div>', '${taskEscape(t.task)}</div>'),
        ('tag-${t.subject}">${t.subject}', 'tag-${taskEscape(t.subject)}">${taskEscape(t.subject)}'),
        ('${t.task} <span style="color: var(--text-tertiary);">(${t.subject})','${taskEscape(t.task)} <span style="color: var(--text-tertiary);">(${taskEscape(t.subject)})'),
        ('${categoryIcon} ${todo.category}', '${categoryIcon} ${taskEscape(todo.category)}'),
        ('todo.priority.toLowerCase()', 'normalizedTaskPriority(todo.priority).toLowerCase()'),
        ("t.priority === 'High' && !t.completed", "normalizedTaskPriority(t.priority) === 'High' && !t.completed && !t.notDone"),
        ('const percentage = alloc ?', 'const percentage = alloc && alloc.weeklyHours > 0 ?'),
        ('const percentage = Math.min(100, Math.round((data.studied / (data.weeklyHours * 3600)) * 100));', 'const percentage = data.weeklyHours > 0 ? Math.min(100, Math.round((data.studied / (data.weeklyHours * 3600)) * 100)) : 0;'),
        ("let todoKind = 'study';", "let todoKind = 'all';"),
        ("todo.links.push({ url, label });", "const safe = safeTaskUrl(url);\n            if(!safe){showToast('Use an HTTP or HTTPS link','warning');return;}\n            todo.links.push({ url:safe, label });"),
    ]:
        s=s.replace(old,new)
    # Progressive task form: essential controls remain visible, optional fields in disclosure.
    form_start=s.index('<div class="add-todo-form">')
    form_end=s.index('            <!-- PART 6: Todo Search -->',form_start)
    form=s[form_start:form_end]
    label_start=form.index('                    <label')
    row_start=form.index('                    <div class="todo-form-row">')
    subject_end=form.index('</select>',form.index('id="todoSubject"'))+len('</select>')
    labels=form[label_start:row_start]
    essential=form[row_start:subject_end]
    optional=form[subject_end:form.index('                        <button class="btn btn-primary" onclick="addTodo()">')]
    form=form[:label_start]+essential+'''<button class="btn btn-primary task-add" onclick="addTodo()">Add task</button>
                    </div>
                    <details id="taskDetails" class="task-details">
                        <summary>Details · due date, estimate, priority, repeat</summary>
'''+labels+'''<div class="todo-form-row">'''+optional+'''</div></details>
                </div>
            </div>

'''
    s=s[:form_start]+form+s[form_end:]
    # Native label and improved card layout, scoped to todos.
    s=s.replace('id="todoInput" class="todo-input"','id="todoInput" aria-label="Task name" class="todo-input"')
    s=s.replace('id="todoSubject" class="todo-select"','id="todoSubject" aria-label="Subject" class="todo-select"')
    s=s.replace('id="todoPriority" class="todo-select"','id="todoPriority" aria-label="Priority" class="todo-select"')
    css='''<style>@layer studio {
    #todosSection .add-todo-form{display:flex!important;flex-direction:column!important;gap:10px!important}
    #todosSection .todo-form-row{display:flex!important;align-items:center;gap:8px!important;flex-wrap:wrap!important}
    #todosSection .todo-form-row select,#todosSection .todo-form-row input{height:42px!important;min-height:40px!important;flex:1 1 120px!important;min-width:0!important;width:auto!important}
    #todosSection .todo-form-row .task-add{margin-left:auto!important;flex:0 0 auto!important;min-height:42px!important}
    #taskDetails summary{cursor:pointer;color:var(--muted);font-size:13px;padding:8px 0;min-height:38px}
    #taskDetails[open] summary{border-bottom:1px solid var(--line);margin-bottom:12px}
    #todosSection .bulk-actions-bar{display:flex;flex-wrap:wrap;gap:6px}
    #todosSection .todo-item .todo-text{overflow-wrap:anywhere}
    #todosSection .todo-marks button,#todosSection .todo-actions button{min-height:36px;min-width:36px}
    @media(max-width:800px){
        #todosSection .todo-form-row .task-add{flex:0 0 100%!important}
        #todosSection .todo-form-row select,#todosSection .todo-form-row input{flex:1 1 calc(50% - 8px)!important;max-width:100%}
        #todosSection .todo-actions button,#todosSection .todo-marks button{min-height:40px;min-width:40px}
    }}</style>'''
    s=s.replace('</head>',css+'</head>',1)
    return s
