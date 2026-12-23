"""Schedule and interval timer changes, applied during the HTML build."""
import re


def patch(s):
    def replace(old, new):
        nonlocal s
        if old not in s:
            raise ValueError("timework anchor missing: " + old[:120])
        s = s.replace(old, new, 1)

    def body(name, new):
        nonlocal s
        pattern = rf"(?m)^        function {name}\([^\n]*\) \{{.*?^        \}}"
        s, count = re.subn(pattern, lambda _: new, s, count=1, flags=re.S)
        if count != 1:
            raise ValueError("timework function missing: " + name)

    replace('const activityEsc = (slot.activity || \'\').replace(/"/g, \'&quot;\');',
            "const activityEsc = scheduleEscape(slot.activity || '');")
    replace('function renderTimeSlots(dayKey, slots) {', '''function scheduleEscape(value) {
            return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
        }

        function renderTimeSlots(dayKey, slots) {''')
    replace('${displayActivity}</span>', '${scheduleEscape(displayActivity)}</span>')
    replace('listEl.innerHTML = filteredSlots.map((slot, originalIndex) => {', '''if (!filteredSlots.length) {
                listEl.innerHTML = '<div class="schedule-empty"><strong>' + (slots.length ? 'Nothing left on this day' : 'Plan your day') + '</strong><p>' + (slots.length ? 'Completed blocks are hidden. Show them again or add a block.' : 'Add your classes, study sessions or breaks to build your timetable.') + '</p><button class="btn btn-primary" onclick="openEditScheduleModal()">' + (slots.length ? 'Edit schedule' : '+ Add first block') + '</button>' + (slots.length ? ' <button class="btn btn-secondary" onclick="toggleCompletedBlocks()">Show all blocks</button>' : '') + '</div>';
                return;
            }
            listEl.innerHTML = filteredSlots.map((slot, originalIndex) => {''')
    replace('class="edit-slot-input edit-slot-start"', 'aria-label="Start time" class="edit-slot-input edit-slot-start"')
    replace('class="edit-slot-input edit-slot-end"', 'aria-label="End time (optional for an event)" class="edit-slot-input edit-slot-end"')
    replace('class="edit-slot-input edit-slot-activity"', 'aria-label="Activity name" class="edit-slot-input edit-slot-activity"')
    replace('class="edit-slot-select edit-slot-type"', 'aria-label="Block type" class="edit-slot-select edit-slot-type"')
    replace('''<div id="editSlotRows">
                        ${slots.length ? slots.map(editSlotRowHtml).join('') : ''}
                    </div>''','''<p class="schedule-edit-hint">Enter a start time and an optional end time. For a block that continues overnight, confirm the overnight checkbox.</p>
                    <div id="editSlotRows">
                        ${slots.length ? slots.map(editSlotRowHtml).join('') : editSlotRowHtml(null)}
                    </div>
                    <p id="scheduleEditError" role="alert"></p>''')
    replace('''<label class="edit-slot-flag"><input type="checkbox" class="edit-slot-skippable"''','''<label class="edit-slot-flag"><input type="checkbox" class="edit-slot-overnight" ${end && start > end ? 'checked' : ''}> Overnight</label>
                    <label class="edit-slot-flag"><input type="checkbox" class="edit-slot-skippable"''')
    replace('''rows.forEach((row) => {
                const start = row.querySelector('.edit-slot-start').value;''','''for (const [index, row] of rows.entries()) {
                const start = row.querySelector('.edit-slot-start').value;''')
    replace('''if (!start) return; // drop incomplete rows silently
                const time''','''if (!start || (end && (end === start || (end < start && !row.querySelector('.edit-slot-overnight').checked)))) {
                    const error = !start ? 'Enter a start time or remove this block.' : 'End time must follow start time. For an overnight block select Overnight.';
                    document.getElementById('scheduleEditError').textContent = 'Block ' + (index + 1) + ': ' + error;
                    row.querySelector(!start ? '.edit-slot-start' : '.edit-slot-end').focus();
                    return;
                }
                const time''')
    replace('''});
            // Keep the day in chronological order''','''}
            // Keep the day in chronological order''')

    replace("scheduleData[currentDay].slots = newSlots;", """const editedDay = currentDay;
            const previousSlots = scheduleData[editedDay].slots;
            const previousDayValues = [adjustments, skippedSlots, bufferChoices].map(store => Object.fromEntries(
                Object.entries(store).filter(([key]) => key.startsWith(editedDay + '-'))));
            scheduleData[editedDay].slots = newSlots;""")
    replace("showToast('Schedule updated', 'success');", """showToast('Schedule updated', 'success', {label: 'Undo', fn: () => {
                if (scheduleData[editedDay].slots !== newSlots) {
                    showToast('This day has since changed. Open the editor to revise it.', 'info'); return;
                }
                scheduleData[editedDay].slots = previousSlots;
                [adjustments, skippedSlots, bufferChoices].forEach((store, index) => {
                    Object.keys(store).forEach(key => { if (key.startsWith(editedDay + '-')) delete store[key]; });
                    Object.assign(store, previousDayValues[index]);
                });
                renderSchedule(); renderDayNav(); saveScheduleState();
                showToast('Schedule edit undone', 'success');
            }});""")
    # Keep a deadline and current cycle durations in the existing storage object.
    body('lobdellStart', '''        function lobdellStart(customDuration, subject, quick = false) {
            if (lobdellState.isRunning) return false;
            const duration = customDuration == null ? LOBDELL_STEPS[1].duration : Number(customDuration) * 60;
            if (!Number.isFinite(duration) || duration < 1 || duration > 180 * 60) {
                showToast('Choose a focus duration from 1 to 180 minutes', 'warn');
                return false;
            }
            const picker = document.getElementById('lobdellSubject');
            const active = activeTimerId && todos.find(t => t.id === activeTimerId);
            const target = subject || active?.subject || picker?.value || firstSubject();
            Object.assign(lobdellState, {
                isRunning: true, isPaused: false, currentStep: 1,
                timeRemaining: duration, totalTime: duration,
                stepStartTimestamp: Date.now(), deadline: Date.now() + duration * 1000,
                subject: allocation[target] ? target : 'Other', linkedTodoId: activeTimerId || null,
                durations: [duration, quick ? 0 : LOBDELL_STEPS[2].duration, quick ? 0 : LOBDELL_STEPS[3].duration],
                logged: 0
            });
            startLobdellInterval();
            updateLobdellControls();
            updateLobdellStepIndicators();
            updateLobdellUI();
            saveLobdellState();
            showToast('Focus started · ' + lobdellState.subject, 'success');
            return true;
        }''')
    body('startLobdellInterval', '''        function updateLobdellClock() {
            if (!lobdellState.isRunning || lobdellState.isPaused) return;
            lobdellState.timeRemaining = Math.max(0, Math.ceil((lobdellState.deadline - Date.now()) / 1000));
        }

        function logLobdellPhase() {
            if (lobdellState.linkedTodoId || activeTimerId || lobdellState.currentStep === 3) return;
            const elapsed = Math.max(0, Math.floor(lobdellState.totalTime - lobdellState.timeRemaining - (lobdellState.logged || 0)));
            if (elapsed > 0 && allocation[lobdellState.subject]) {
                commitStats(lobdellState.subject, elapsed);
                updateTopStats();
            }
        }

        function startLobdellInterval() {
            if (lobdellInterval) clearInterval(lobdellInterval);
            lobdellInterval = setInterval(() => {
                if (!lobdellState.isRunning || lobdellState.isPaused) return;
                updateLobdellClock();
                if (!lobdellState.timeRemaining) lobdellNextStep();
                updateLobdellUI();
                if (typeof fmUpdateLobdellStrip === 'function') fmUpdateLobdellStrip();
                debouncedSaveLobdell();
            }, 250);
        }''')
    body('lobdellNextStep', '''        function lobdellNextStep() {
            updateLobdellClock();
            logLobdellPhase();
            const durations = lobdellState.durations || [LOBDELL_STEPS[1].duration, LOBDELL_STEPS[2].duration, LOBDELL_STEPS[3].duration];
            let step = lobdellState.currentStep + 1;
            while (step <= 3 && !durations[step - 1]) step++;
            if (step > 3) {
                lobdellComplete();
                return;
            }
            lobdellState.currentStep = step;
            lobdellState.logged = 0;
            lobdellState.timeRemaining = durations[step - 1];
            lobdellState.totalTime = durations[step - 1];
            lobdellState.stepStartTimestamp = lobdellState.isPaused ? null : Date.now();
            lobdellState.deadline = lobdellState.isPaused ? null : Date.now() + lobdellState.totalTime * 1000;
            updateLobdellStepIndicators();
            updateLobdellUI();
            saveLobdellState();
            showToast(LOBDELL_STEPS[step].name + ' time started', 'info');
        }''')
    replace('''lobdellState.isRunning = false;
            lobdellState.currentStep = 1;''','''lobdellState.isRunning = false;
            lobdellState.isPaused = false;
            lobdellState.deadline = null;
            lobdellState.currentStep = 1;''')
    replace('''lobdellState.isPaused = true;
            lobdellState.stepStartTimestamp = null;''','''updateLobdellClock();
            if (!lobdellState.timeRemaining) { lobdellNextStep(); return; }
            lobdellState.isPaused = true;
            lobdellState.deadline = null;
            lobdellState.stepStartTimestamp = null;''')
    replace('''lobdellState.isPaused = false;
            lobdellState.stepStartTimestamp = Date.now(); // [FIX 22]''','''lobdellState.isPaused = false;
            lobdellState.deadline = Date.now() + lobdellState.timeRemaining * 1000;
            startLobdellInterval();
            lobdellState.stepStartTimestamp = Date.now(); // [FIX 22]''')
    replace("if (!silent && !confirm('Stop Lobdell timer? Progress will be lost.')) return;", '''if (!silent && !confirm('End this focus session? Time studied will be saved.')) return;
            updateLobdellClock();
            logLobdellPhase();
            lobdellState.deadline = null;
            if (window._lobdellOrigSteps) {
                LOBDELL_STEPS[1].duration = window._lobdellOrigSteps.s;
                LOBDELL_STEPS[2].duration = window._lobdellOrigSteps.p;
                LOBDELL_STEPS[3].duration = window._lobdellOrigSteps.b;
                window._lobdellOrigSteps = null;
            }''')
    replace('''// If in focus mode, exit and go to todos
            if (focusMode) {''', '''// Remain in the current interval when unlinking its task.
            if (focusMode && lobdellState.isRunning) {
                updateFocusMode();
                fmRenderState();
                document.getElementById(lobdellState.isPaused ? 'fmLobdellResumeBtn' : 'fmLobdellPauseBtn')?.focus();
            } else if (focusMode) {''')
    replace('function finalizeStopTimer(todo, totalSeconds) {', '''function finalizeStopTimer(todo, totalSeconds) {
            if (lobdellState.isRunning && lobdellState.linkedTodoId === todo.id) {
                updateLobdellClock();
                lobdellState.logged = Math.max(0,lobdellState.totalTime-lobdellState.timeRemaining);
                lobdellState.linkedTodoId = null;
                saveLobdellState();
            }''')
    body('loadLobdellState', '''        function loadLobdellState() {
            try {
                const data = JSON.parse(localStorage.getItem('lobdellState_v4') || '{}') || {};
                lobdellState.sessionsToday = data.date === new Date().toDateString() ? Math.max(0, Number(data.sessionsToday) || 0) : 0;
                if (!data.isRunning || !Number.isFinite(data.timeRemaining) || ![1, 2, 3].includes(data.currentStep)) return;
                const duration = Math.max(1, Number(data.totalTime) || LOBDELL_STEPS[data.currentStep].duration);
                // Legacy saves stored the remaining seconds at save time, but used a phase-start timestamp.
                // Cap legacy wall-clock deductions by phase length to avoid double subtraction.
                const legacyDeadline = data.stepStartTimestamp ? Number(data.stepStartTimestamp) + duration * 1000 : Date.now() + data.timeRemaining * 1000;
                const deadline = Number.isFinite(data.deadline) ? data.deadline : legacyDeadline;
                const remaining = data.isPaused ? data.timeRemaining : Math.max(0, Math.min(data.timeRemaining, Math.ceil((deadline - Date.now()) / 1000)));
                const durations = Array.isArray(data.durations) && data.durations.length === 3 && data.durations.every(x => Number.isFinite(x) && x >= 0 && x <= 10800)
                    ? data.durations : [LOBDELL_STEPS[1].duration, LOBDELL_STEPS[2].duration, LOBDELL_STEPS[3].duration];
                Object.assign(lobdellState, {
                    isRunning: true, isPaused: !!data.isPaused, currentStep: data.currentStep,
                    timeRemaining: Math.max(0, remaining), totalTime: duration, deadline: data.isPaused ? null : deadline,
                    stepStartTimestamp: data.isPaused ? null : Date.now(), durations,
                    subject: allocation[data.subject] ? data.subject : 'Other', linkedTodoId: data.linkedTodoId || null, logged: Number.isFinite(data.logged) ? Math.max(0,Math.min(data.logged,duration)) : 0
                });
            } catch (e) {
                console.warn('Could not restore focus timer', e);
            }
        }''')
    replace('''stepStartTimestamp: lobdellState.stepStartTimestamp || null
            };''','''stepStartTimestamp: lobdellState.stepStartTimestamp || null,
                deadline: lobdellState.deadline ?? null,
                durations: lobdellState.durations,
                subject: lobdellState.subject,
                linkedTodoId: lobdellState.linkedTodoId, logged: lobdellState.logged || 0
            };''')
    replace('''const circularPhaseLabelEl = document.getElementById('lobdellTimerPhaseLabel');''','''const circularPhaseLabelEl = document.getElementById('lobdellTimerPhaseLabel');
            const select = document.getElementById('lobdellSubject');
            if (select) {
                if (!select.options.length) {
                    for (const key of Object.keys(allocation)) select.append(new Option(key, key));
                    select.value = firstSubject();
                }
                if (lobdellState.isRunning) select.value = lobdellState.subject || 'Other';
                select.disabled = lobdellState.isRunning;
            }
            const durations = lobdellState.isRunning ? lobdellState.durations : [LOBDELL_STEPS[1].duration, LOBDELL_STEPS[2].duration, LOBDELL_STEPS[3].duration];
            if (durations) durations.forEach((seconds, index) => {
                const node = document.querySelector('#step' + (index + 1) + ' .step-time');
                if (node) node.textContent = seconds ? Math.round(seconds / 60) + ' min' : 'Skip';
            });''')
    replace('''let remaining = lobdellState.timeRemaining;
                if (!lobdellState.isPaused) {
                    const elapsed = Math.floor((Date.now() - lobdellState.stepStartTimestamp) / 1000);
                    remaining = Math.max(0, lobdellState.timeRemaining - elapsed);
                }''','''const remaining = lobdellState.timeRemaining;''')
    replace('''LOBDELL_STEPS[2].duration = v.process > 0 ? v.process * 60 : 12 * 60;''','''LOBDELL_STEPS[2].duration = v.process * 60;''')
    replace('''LOBDELL_STEPS[2].duration = process > 0 ? process * 60 : 12 * 60;''','''LOBDELL_STEPS[2].duration = process * 60;''')
    replace('''const work = parseInt(document.getElementById('customWorkTime').value) || 25;
            const process = parseInt(document.getElementById('customProcessTime').value) || 0;
            const breakTime = parseInt(document.getElementById('customBreakTime').value) || 5;''','''const work = Number(document.getElementById('customWorkTime').value);
            const process = Number(document.getElementById('customProcessTime').value);
            const breakTime = Number(document.getElementById('customBreakTime').value);
            if (![work, process, breakTime].every(Number.isInteger) || work < 1 || work > 180 || process < 0 || process > 60 || breakTime < 0 || breakTime > 60) {
                showToast('Choose work 1–180, process and break 0–60 minutes', 'warn');
                return false;
            }''')
    replace('''value="5" min="1" max="60"''','''value="5" min="0" max="60"''')
    replace("const saved = localStorage.getItem('pomodoroVariant');", """const saved = localStorage.getItem('pomodoroVariant');
            try {
                const custom = JSON.parse(localStorage.getItem('study_custom_timer') || 'null');
                if (custom && Number.isInteger(custom.work) && custom.work >= 1 && custom.work <= 180 && [custom.process,custom.break].every(n => Number.isInteger(n) && n >= 0 && n <= 60)) pomodoroVariantSettings.custom = custom;
            } catch (_) {}
            if (saved && pomodoroVariantSettings[saved]) {
                const variant = pomodoroVariantSettings[saved];
                [variant.work, variant.process, variant.break].forEach((mins,index) => LOBDELL_STEPS[index+1].duration = mins * 60);
                if (!lobdellState.isRunning) {
                    lobdellState.timeRemaining = LOBDELL_STEPS[1].duration;
                    lobdellState.totalTime = lobdellState.timeRemaining;
                    updateLobdellUI();
                }
            }""")
    replace("pomodoroVariantSettings.custom = { work, process, break: breakTime, name: 'Custom' };", """pomodoroVariantSettings.custom = { work, process, break: breakTime, name: 'Custom' };
            localStorage.setItem('study_custom_timer', JSON.stringify(pomodoroVariantSettings.custom));
            localStorage.setItem('pomodoroVariant', 'custom');""")
    # Timer route access to existing focus/stopwatch features.
    replace('''<!-- Step Indicators -->
                    <div class="lobdell-steps">''','''<div class="focus-subject-field"><label for="lobdellSubject">Focus subject</label><select id="lobdellSubject"></select></div>
                    <!-- Step Indicators -->
                    <div class="lobdell-steps">''')
    replace('''<!-- Session Count -->
                    <div class="lobdell-stats">''','''<div class="timer-tools"><button class="btn btn-secondary" onclick="toggleFocusMode()">Focus view</button><button class="btn btn-secondary" onclick="showStopwatch()">Stopwatch</button><button class="btn btn-secondary" onclick="startBreakTimer()">5 min break</button><button class="btn btn-secondary" onclick="jump('todos')">Task timers</button></div>
                    <!-- Session Count -->
                    <div class="lobdell-stats">''')
    s = re.sub(r'(?ms)^            function v8StartSession\(subject, minutes\) \{.*?^            \}', '''            function v8StartSession(subject, minutes, quick = false) {
                v8._currentSub.plan = 'timer';
                localStorage.setItem('v8_last_sub_plan', 'timer');
                if (lobdellState.isRunning) {
                    v8GoTo('plan');
                    showToast(lobdellState.isPaused ? 'A focus session is paused. Resume or end it first.' : 'Your existing focus session is running.', 'info');
                    return false;
                }
                if (activeTimerId) {
                    v8GoTo('plan');
                    showToast('A task timer is active. End it or open task timers to continue.', 'info');
                    return false;
                }
                const target = allocation[subject] ? subject : firstSubject();
                if (!lobdellStart(minutes, target, quick)) return false;
                v8._activeSubject = target;
                v8GoTo('plan');
                return true;
            }''', s, count=1)
    replace('v8StartSession(picked, 47);', 'v8StartSession(picked, 30);')
    s = re.sub(r'(?ms)^            window.v8Quick25 = function\(\) \{.*?^            \};', '''            window.v8Quick25 = function() {
                v8StartSession(v8._currentTop || firstSubject(), 25, true);
            };''', s, count=1)
    s = re.sub(r'(?ms)^            window.v8FreeFlow = function\(\) \{.*?^            \};', '''            window.v8FreeFlow = function() {
                v8._currentSub.plan = 'timer';
                localStorage.setItem('v8_last_sub_plan', 'timer');
                v8GoTo('plan');
                if (!lobdellState.isRunning) document.getElementById('lobdellSubject')?.focus();
                showToast('Choose a subject and timer method, or open the stopwatch.', 'info');
            };''', s, count=1)
    # The Timer names the sound in its own notice.
    s, count = re.subn(r"(?m)^ *if \(typeof showToast === 'function'\) showToast\('[^']* Ambient sound: O(?:N|FF)', 'info'\);\n", '', s)
    if count != 3:
        raise ValueError('ambient sound notices: expected three, found ' + str(count))
    css = '''<style>@layer studio {
      .schedule-empty { text-align:center; padding:clamp(24px,5vw,60px) 16px; color:var(--ink); }
      .schedule-empty strong { font-size:20px; }
      .schedule-empty p { color:var(--muted); margin:8px auto 20px; max-width:38ch; }
      #scheduleEditError { color:#c2413b; margin-top:8px; font-size:14px; font-weight:600; }
      :root[data-mode=dark] #scheduleEditError { color:#fda4a0; }
      .schedule-edit-hint { color:var(--muted); margin:8px 0 16px; font-size:13px; }
      .focus-subject-field { display:flex; align-items:center; justify-content:center; gap:12px; flex-wrap:wrap; padding:12px 0 20px; }
      .focus-subject-field label { color:var(--muted); font-size:14px; font-weight:600; }
      #lobdellSubject { min-width:130px; padding:8px 12px; }
      .timer-tools { display:flex; flex-wrap:wrap; gap:8px; justify-content:center; margin:16px 0; }
      .edit-slot-row { margin-bottom:8px; }
      @media(max-width:620px) { .edit-slot-row { display:grid!important; grid-template-columns:minmax(0,1fr) auto minmax(0,1fr); gap:8px!important; } .edit-slot-row .edit-slot-activity,.edit-slot-row .edit-slot-type { grid-column:1/-1; width:100%!important; } .edit-slot-row .edit-slot-flag { font-size:12px; white-space:nowrap; } .edit-slot-row .edit-slot-input { min-width:0!important; width:100%!important; } }
    }</style>'''
    return s.replace('</head>', css + '</head>', 1)
