
function preferredMode(){try{return localStorage.getItem('theme')||JSON.parse(localStorage.getItem('settings_v4')||'{}').themeMode||'auto'}catch{return 'auto'}}
function syncMode(){const mode=preferredMode();document.documentElement.dataset.mode=mode==='auto'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):mode}
syncMode()


if ('serviceWorker' in navigator) {
  addEventListener('load', function () {
    // updateViaCache:'none' — the browser caches sw.js itself, which can leave
    // an old worker running (and an old cache strategy with it) long after a
    // deploy. This forces the worker script to always be revalidated.
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function (e) {
      console.warn('[pwa] service worker registration failed', e);
    });
  });
  // A new deploy: the new worker has already fetched the fresh pages, takes
  // over, and says so. If you've only just opened the app (or left it idle),
  // reload into the new version straight away; if you're mid-task, offer a
  // one-tap refresh instead of pulling the page out from under you.
  var swHadController = !!navigator.serviceWorker.controller;   // false on first install
  var swLastInput = 0;
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (t) {
    addEventListener(t, function () { swLastInput = Date.now(); }, true);
  });
  navigator.serviceWorker.addEventListener('message', function (e) {
    if (!e.data || e.data.type !== 'sw-updated' || !swHadController) return;
    var ae = document.activeElement;
    var typing = ae && (/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) || ae.isContentEditable);
    var busy = typing || (swLastInput && Date.now() - swLastInput < 30000) || document.querySelector('.scrim, .sched-modal-overlay, .auth-modal.active');
    var last = 0; try { last = +sessionStorage.getItem('sw_reloaded_at') || 0; } catch (_) {}
    if (!busy && Date.now() - last > 15000) {
      try { sessionStorage.setItem('sw_reloaded_at', String(Date.now())); } catch (_) {}
      location.reload();
      return;
    }
    if (document.getElementById('sw-update-pill')) return;
    var b = document.createElement('button');
    b.id = 'sw-update-pill';
    b.type = 'button';
    b.textContent = '✨ Updated — tap to refresh';
    b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(96px + env(safe-area-inset-bottom,0px));z-index:2147483646;' +
      'padding:10px 18px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(18,20,28,.94);color:#fff;' +
      'font:600 13px system-ui,-apple-system,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.45);cursor:pointer;';
    b.onclick = function () { location.reload(); };
    document.body.appendChild(b);
  });
}



(function () {
    const arrays = ['study_subjects_v1','exams_v1','quickNotes_v1','timerHistory_v1','achievements_v1',
        'dailyReviews_v1','customTemplates_v1','lobdellSessions_v1','sessionRatings_v1',
        'studypro_v7_session_history','studypro_v7_deadlines'];
    const objects = ['settings_v4','todosState_v4','scheduleState_v4','attendanceState_v1','lobdellState_v4',
        'analyticsState_v4','activeTimer','collapsedSections_v5','smartFeatures_v5','accessibilitySettings_v5',
        'hourlyStudyData_v1','distractions_v1','subjectColors_v1','scheduleAccuracy_v1','subjectGrades_v1',
        'weeklyGoals_v1','marksState_v1','studypro_v7_srs','studypro_v7_planned','v8_nav_prefs',
        'sectionLayout_v1','study_custom_timer','exam_view_v1'];
    const literals = ['lastDailyReview','hapticsEnabled','theme','timerSound','sessionGoal','fontSize','viewMode',
        'pomodoroVariant','v8_last_tab','v8_last_sub_plan','v8_last_sub_review','v8_last_sub_more','studypro_v7_state'];
    const keys = Object.freeze([...arrays,...objects,...literals]);
    const quarantineKey = 'study_data_recovery_v1';
    window.studyKeys = keys;
    /** @param {unknown} value @returns {value is Record<string, unknown>} */
    const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
    /** @param {unknown} value @returns {value is Record<string, unknown>[]} */
    const records = value => Array.isArray(value) && value.every(object);
    /** @param {unknown} value @param {(value: unknown) => boolean} validate */
    const optional = (value, validate) => value == null || validate(value);
    /** @type {(value: unknown) => value is string} */
    const string = value => typeof value === 'string';
    /** @param {Record<string, unknown>} value @param {string[]} fields */
    const validFields = (value, fields) => fields.every(field => optional(value[field], object));
    /** @param {string} key @param {unknown} raw */
    function valid(key, raw) {
        if (typeof raw !== 'string') return false;
        if (literals.includes(key)) return true;
        /** @type {unknown} */
        let value;
        try { value = JSON.parse(raw); } catch (_) { return false; }
        if (arrays.includes(key) && !Array.isArray(value)) return false;
        if (objects.includes(key) && !object(value)) return false;
        if (arrays.includes(key) && key !== 'achievements_v1' && !records(value)) return false;
        switch (key) {
            case 'study_subjects_v1': return records(value) && value.every(subject => string(subject.code) && !!subject.code.trim() && !['__proto__','constructor','prototype'].includes(String(subject.code)));
            case 'todosState_v4': return object(value) && optional(value.todos, todos => records(todos) && todos.every(todo =>
                optional(todo.task, string) && optional(todo.subject, string) &&
                optional(todo.subtasks, Array.isArray) && optional(todo.sessionNotes, Array.isArray) &&
                optional(todo.tags, Array.isArray) && optional(todo.links, Array.isArray))) &&
                validFields(value,['allocation','todayStats','studyStreak','ritualDismissed','shoppingDismissed','budgetDismissed']) &&
                Object.values(object(value.allocation) ? value.allocation : {}).every(object);
            case 'scheduleState_v4': return object(value) && optional(value.currentDay, day => string(day) && ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].includes(day)) &&
                validFields(value,['slotsByDay','adjustments','skippedSlots','bufferChoices']) &&
                Object.values(object(value.slotsByDay) ? value.slotsByDay : {}).every(slots => records(slots) &&
                    slots.every(slot => string(slot.time) && optional(slot.activity,string)));
            case 'attendanceState_v1': return object(value) && records(value.subjects) && value.subjects.every(subject => optional(subject.history, Array.isArray)) &&
                validFields(value,['dayLog','timetable']);
            case 'marksState_v1': return object(value) && records(value.semesters) && value.semesters.every(sem => records(sem.subjects) &&
                sem.subjects.every(subject => optional(subject.components, records)));
            case 'analyticsState_v4': return object(value) && optional(value.currentWeekSessions,records) && optional(value.dailyHistory,records) && optional(value.weeklyReview,object);
            case 'studypro_v7_srs': return object(value) && Object.values(value).every(deck => object(deck) && Object.values(deck).every(card =>
                object(card) && string(card.front) && string(card.back)));
            case 'studypro_v7_planned': return object(value) && Object.values(value).every(Array.isArray);
            case 'sectionLayout_v1': return object(value) && Array.isArray(value.hidden) && Array.isArray(value.order);
            case 'v8_nav_prefs': return object(value) && validFields(value,['off','order']) &&
                Object.values(object(value.order) ? value.order : {}).every(Array.isArray);
            case 'distractions_v1': return object(value) && optional(value.log,records);
            case 'quickNotes_v1': return records(value) && value.every(note => string(note.text) && optional(note.subject,string));
            case 'customTemplates_v1': return records(value) && value.every(template => string(template.name) && records(template.tasks));
            default: return true;
        }
    }
    /** @returns {StudyStorageRecords} */
    function snapshot() {
        return Object.fromEntries(keys.map(key => [key,localStorage.getItem(key)]));
    }
    /** @returns {StudyRecoveryRecord[]} */
    function recovery() {
        try {
            const data = JSON.parse(localStorage.getItem(quarantineKey) || '[]');
            return Array.isArray(data) ? data.filter(entry => object(entry) && typeof entry.key === 'string' && keys.includes(entry.key) && typeof entry.raw === 'string') : [];
        } catch (_) { return []; }
    }
    function validateStored(changed = keys) {
        const invalid = changed.filter(key => keys.includes(key)).flatMap(key => {
            const raw = localStorage.getItem(key);
            return raw !== null && !valid(key,raw) ? [{key,raw,at:new Date().toISOString()}] : [];
        });
        if (!invalid.length) return [];
        // Keep the malformed input available for recovery before replacing it.
        const old = recovery();
        localStorage.setItem(quarantineKey,JSON.stringify([...old,...invalid.filter(item =>
            !old.some(existing => existing.key === item.key && existing.raw === item.raw))]));
        invalid.forEach(item => localStorage.removeItem(item.key));
        return invalid.map(item => item.key);
    }
    window.validateStudyStorage = validateStored;
    try {
        const removed = validateStored();
        if (removed.length) window.addEventListener('load', () => setTimeout(() => {
            if (typeof showToast === 'function') showToast(
                'Some saved records were damaged. The originals are included in your next backup.', 'warning');
        }, 1200), {once:true});
    } catch (error) {
        console.warn('Could not preserve invalid saved records',error);
    }

    /** @returns {StudyBackupPayload} */
    function payload() {
        return {format:'study-schedule-pro',version:6,exported:new Date().toISOString(),storage:snapshot(),recovery:recovery()};
    }
    /** @param {StudyBackupPayload} data @param {string} name */
    function download(data, name) {
        const blob = new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
        const url = URL.createObjectURL(blob);
        const link = Object.assign(document.createElement('a'),{href:url,download:name});
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url),1000);
    }
    /** @param {Record<string, unknown>} data @returns {StudyStorageRecords} */
    function legacy(data) {
        // Versions 4 and 5 exported logical fields and omitted many stores.
        // Merge only included fields, preserving newer records the file cannot describe.
        /** @type {StudyStorageRecords} */
        const result = {};
        /** @param {string} key @param {unknown} value */
        const put = (key,value) => { if (value !== undefined) result[key] = JSON.stringify(value); };
        /** @param {string} key */
        const existing = key => { try { return JSON.parse(localStorage.getItem(key)||'{}'); } catch (_) { return {}; } };
        if (data.settings !== undefined) put('settings_v4',data.settings);
        const todoFields = ['todos','allocation','todayStats','studyStreak'];
        if (todoFields.some(field => data[field] !== undefined)) {
            const state = {...existing('todosState_v4')};
            todoFields.forEach(field => { if (data[field] !== undefined) state[field] = data[field]; });
            put('todosState_v4',state);
        }
        if (data.allocation !== undefined && object(data.allocation) && !localStorage.getItem('study_subjects_v1')) {
            put('study_subjects_v1',Object.entries(data.allocation).filter(([code]) => code !== 'Other').map(([code,entry]) =>
                ({code,weeklyHours:Number(object(entry) ? entry.weeklyHours : 0)||0})));
        }
        if (data.scheduleState !== undefined) {
            if (!object(data.scheduleState)) throw new Error('Invalid legacy schedule');
            put('scheduleState_v4',{...existing('scheduleState_v4'),...data.scheduleState});
        }
        for (const [field,key] of Object.entries({attendanceState:'attendanceState_v1',lobdellState:'lobdellState_v4',
            analyticsState:'analyticsState_v4',smartFeatures:'smartFeatures_v5',accessibilitySettings:'accessibilitySettings_v5',
            collapsedSections:'collapsedSections_v5'})) put(key,data[field]);
        const extra = data.extraData || {};
        if (!object(extra)) throw new Error('Invalid legacy extra data');
        for (const [field,key] of Object.entries({exams:'exams_v1',quickNotes:'quickNotes_v1',hourlyStudyData:'hourlyStudyData_v1',
            distractions:'distractions_v1',timerHistory:'timerHistory_v1',achievements:'achievements_v1',
            subjectColors:'subjectColors_v1',subjectGrades:'subjectGrades_v1',weeklyGoals:'weeklyGoals_v1',
            sessionRatings:'sessionRatings_v1',dailyReviews:'dailyReviews_v1',customTemplates:'customTemplates_v1'})) put(key,extra[field]);
        for (const field of ['pomodoroVariant','sessionGoal']) {
            if (string(extra[field])) result[field] = extra[field];
        }
        if (!Object.keys(result).length) throw new Error('The legacy file contains no study records');
        return result;
    }
    /** @param {unknown} data @returns {StudyStorageRecords} */
    function prepare(data) {
        if (!object(data) || !data.exported) throw new Error('Choose a Study Schedule Pro backup');
        /** @type {StudyStorageRecords} */
        let values;
        if (data.format === 'study-schedule-pro' && data.version === 6) {
            const candidate = data.storage;
            if (!object(candidate) || !keys.every(key => Object.hasOwn(candidate,key))) {
                throw new Error('The backup is incomplete');
            }
            const stored = candidate;
            values = Object.fromEntries(keys.map(key => {
                const raw = stored[key];
                if (raw !== null && !string(raw)) throw new Error('Invalid saved record: ' + key);
                return [key,string(raw) ? raw : null];
            }));
        } else if (['4.0','5.0',4,5].some(version => version === data.version)) {
            values = legacy(data);
        } else {
            throw new Error('Unsupported backup version');
        }
        for (const [key,raw] of Object.entries(values)) {
            if (raw !== null && !valid(key,raw)) throw new Error('Invalid saved record: ' + key);
        }
        return values;
    }
    /** @param {StudyStorageRecords} values */
    function apply(values) {
        const before = snapshot();
        const changed = [];
        try {
            for (const [key,value] of Object.entries(values)) {
                if (!keys.includes(key)) continue;
                if (value === before[key]) continue;
                value === null ? localStorage.removeItem(key) : localStorage.setItem(key,value);
                changed.push(key);
            }
        } catch(error) {
            for (const key of changed.reverse()) {
                before[key] === null ? localStorage.removeItem(key) : localStorage.setItem(key,before[key]);
            }
            throw error;
        }
    }
    window.studyBackup = Object.freeze({payload,prepare,apply});
    window.studyExportData = function () {
        try {
            download(payload(),'study-app-backup-' + localDate() + '.json');
            showToast('All study data exported','success');
        } catch (error) { showToast('Export failed: ' + (error instanceof Error ? error.message : String(error)),'error'); }
    };
    window.studyImportData = function () {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.onchange = async () => {
            const file = input.files?.[0];
            if (!file) return;
            try {
                const values = prepare(JSON.parse(await file.text()));
                if (!confirm('Restore ' + Object.keys(values).length + ' study data stores from this backup? This replaces the included records. A backup of your current data will be downloaded first.')) return;
                download(payload(),'study-before-restore-' + localDate() + '.json');
                apply(values);
                // Reload after storage commits so all features hydrate the same snapshot.
                location.reload();
            } catch (error) {
                showToast('Could not restore backup: ' + (error instanceof Error ? error.message : String(error)),'error');
            }
        };
        input.click();
    };
    window.studyClearAllData = function () {
        if (prompt('Reset all Study Schedule Pro records and settings? A backup will download first. Type DELETE to confirm.') !== 'DELETE') return;
        try {
            download(payload(),'study-before-reset-' + localDate() + '.json');
            apply(Object.fromEntries(keys.map(key => [key,null])));
            localStorage.removeItem(quarantineKey);
            location.reload();
        } catch (error) { showToast('Could not reset data: ' + String(error instanceof Error ? error.message : error),'error'); }
    };
})();



        // Add the .v8-booting class as early as possible, before <body class="v8-active" data-active-tab="today"> exists.
        document.documentElement.classList.add('v8-booting');
        // Safety: force-unveil after 5s in case JS fails entirely.
        setTimeout(function() {
            document.documentElement.classList.remove('v8-booting');
        }, 5000);
    

        // ==================== HELPER FUNCTIONS FOR SAFE DOM ACCESS ====================
        
        /**
         * Safely get element by ID with optional error logging
         * @param {string} id - Element ID to find
         * @param {boolean} silent - Don't log warning if not found (default: false)
         * @returns {HTMLElement|null} The element or null if not found
         */
        function safeGetById(id, silent = false) {
            const element = document.getElementById(id);
            if (!element && !silent) {
                console.warn(`⚠️ Element not found: #${id}`);
            }
            return element;
        }

        /**
         * Safely query selector with optional error logging
         * @param {string} selector - CSS selector
         * @param {boolean} silent - Don't log warning if not found (default: false)
         * @returns {HTMLElement|null} The element or null if not found
         */
        function safeQuery(selector, silent = false) {
            const element = document.querySelector(selector);
            if (!element && !silent) {
                console.warn(`⚠️ Element not found: ${selector}`);
            }
            return element;
        }

        /**
         * Safely set inner HTML with null check
         * @param {string} id - Element ID
         * @param {string} html - HTML content to set
         * @returns {boolean} Success status
         */
        function safeSetHTML(id, html) {
            const element = safeGetById(id, true);
            if (element) {
                element.innerHTML = html;
                return true;
            }
            return false;
        }

        /**
         * Safely add event listener with cleanup tracking
         * @param {string} id - Element ID
         * @param {string} event - Event name
         * @param {Function} handler - Event handler function
         * @returns {Function|null} Cleanup function or null
         */
        function safeAddListener(id, event, handler) {
            const element = safeGetById(id, true);
            if (element) {
                element.addEventListener(event, handler);
                return () => element.removeEventListener(event, handler);
            }
            return null;
        }

        /**
         * Debug logger that can be toggled
         */
        const DEBUG = false; // Set to false in production
        const debugLog = (...args) => {
            if (DEBUG) console.log('[DEBUG]', ...args);
        };

        // ==================== SUBJECTS ====================
        // Your subjects and weekly hour targets live in storage (and sync), so the
        // page itself ships with none. Settings → Subjects edits the list.

        const SUBJECTS_KEY = 'study_subjects_v1';
        const SUBJECT_PALETTE = ['#5b8def', '#4ecdc4', '#f0a05a', '#ef6b6b', '#ffd166', '#f472b6',
                                 '#38bdf8', '#e0915a', '#a78bfa', '#8bc34a', '#ff7eb6', '#94a3b8'];

        function loadSubjectList() {
            try {
                const saved = JSON.parse(localStorage.getItem(SUBJECTS_KEY));
                if (Array.isArray(saved)) return saved.filter(x => x && x.code);
            } catch (_) {}
            // An install from before the list existed still has its subject names in saved study time
            let codes = [];
            try { codes = Object.keys((JSON.parse(localStorage.getItem('todosState_v4')) || {}).allocation || {}); } catch (_) {}
            const list = codes.filter(c => c && c !== 'Other').map(code => ({ code, weeklyHours: 0 }));
            if (list.length) localStorage.setItem(SUBJECTS_KEY, JSON.stringify(list));
            return list;
        }

        const subjectList = loadSubjectList();

        const allocation = (() => {
            const total = subjectList.reduce((sum, x) => sum + (+x.weeklyHours || 0), 0);
            const out = {};
            subjectList.forEach(x => {
                const h = +x.weeklyHours || 0;
                out[x.code] = { percent: total ? Math.round(h / total * 100) : 0, weeklyHours: h, studied: 0 };
            });
            out.Other = { percent: 0, weeklyHours: 0, studied: 0 };
            return out;
        })();

        function firstSubject() { return subjectList.length ? subjectList[0].code : 'Other'; }

        function subjectColorFor(code) {
            let custom = null;
            try { custom = (JSON.parse(localStorage.getItem('subjectColors_v1')) || {})[code]; } catch (_) {}
            const i = subjectList.findIndex(x => x.code === code);
            return custom || (i === -1 ? '#8a94a6' : SUBJECT_PALETTE[i % SUBJECT_PALETTE.length]);
        }

        // Tag and chip colours for each subject, generated from the list
        function injectSubjectCSS() {
            const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
            const css = subjectList.map(x => {
                const c = subjectColorFor(x.code), q = CSS.escape(x.code);
                return `.subject-tag.tag-${q}{background:${rgba(c, .2)};color:${c}}` +
                       `.subject-switch-btn[data-subj="${q}"]{color:${c};border-color:${rgba(c, .35)};background:${rgba(c, .07)}}` +
                       `.subject-switch-btn.active[data-subj="${q}"]{background:${c};color:#fff}`;
            }).join('\n');
            let el = document.getElementById('subject-colors-css');
            if (!el) { el = document.createElement('style'); el.id = 'subject-colors-css'; document.head.appendChild(el); }
            el.textContent = css;
        }

        // Every subject dropdown and chip row on the page, filled from the list
        function fillSubjectPickers() {
            const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
            const opts = list => list.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
            const codes = subjectList.map(x => [x.code, x.code]);
            const set = (id, html) => { const el = document.getElementById(id); if (el) { const v = el.value; el.innerHTML = html; if (v && [...el.options].some(o => o.value === v)) el.value = v; } };
            set('todoSubject', opts(codes.concat([['Other', 'Other']])));
            set('notesSubjectFilter', opts([['all', 'All Subjects']].concat(codes, [['General', 'General']])));
            set('quickNoteSubject', opts([['General', 'General']].concat(codes)));
            set('deadlineSubject', opts(codes.length ? codes : [['Other', 'Other']]));
            const chips = document.getElementById('todoMultiSubjectChips');
            if (chips) chips.innerHTML = subjectList.map(x =>
                `<button type="button" class="subject-switch-btn" data-subj="${esc(x.code)}" onclick="toggleTodoMultiSubjectChip(this)">${esc(x.code)}</button>`).join('');
            const quick = document.getElementById('subjectQuickSwitch');
            if (quick) quick.innerHTML = `<button class="subject-switch-btn active" onclick="switchSubjectFilter('all')">All</button>` +
                subjectList.map(x => `<button class="subject-switch-btn" data-subj="${esc(x.code)}" onclick="switchSubjectFilter(${esc(JSON.stringify(x.code))})">${esc(x.code)}</button>`).join('');
        }

        injectSubjectCSS();
        fillSubjectPickers();

        // ── Settings → Subjects ──
        let subjectDraft = null;   // rows being edited; null until the editor is touched

        function renderSubjectsEditor() {
            const host = document.getElementById('subjectsEditor');
            if (!host) return;
            const rows = subjectDraft || subjectList.map(x => ({ code: x.code, weeklyHours: x.weeklyHours || 0 }));
            const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
            const total = rows.reduce((sum, r) => sum + (+r.weeklyHours || 0), 0);
            host.innerHTML = `
                ${rows.length ? `<div style="display:grid;grid-template-columns:minmax(0,1fr) 84px 36px;gap:8px;align-items:center;font-size:11px;color:var(--text-tertiary);margin-bottom:6px;">
                    <span>Subject code or name</span><span>Hours / week</span><span></span></div>` : ''}
                ${rows.map((r, i) => `
                    <div style="display:grid;grid-template-columns:minmax(0,1fr) 84px 36px;gap:8px;align-items:center;margin-bottom:6px;">
                        <input class="setting-input" style="width:100%;min-width:0;" value="${esc(r.code)}" maxlength="24" aria-label="Subject name" placeholder="e.g. MATH101"
                               oninput="subjectDraftEdit(${i}, 'code', this.value)">
                        <input class="setting-input" style="width:100%;min-width:0;" aria-label="Weekly target in hours" type="number" min="0" max="60" step="0.5" value="${+r.weeklyHours || 0}"
                               oninput="subjectDraftEdit(${i}, 'weeklyHours', this.value)">
                        <button class="btn btn-secondary btn-sm" onclick="subjectDraftRemove(${i})" title="Remove" aria-label="Remove">×</button>
                    </div>`).join('')}
                ${rows.length ? '' : '<div style="font-size:13px;color:var(--text-secondary);margin-bottom:10px;">No subjects yet. Add the ones you study this term.</div>'}
                <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px;">
                    <button class="btn btn-secondary btn-sm" onclick="subjectDraftAdd()">+ Add subject</button>
                    <button class="btn btn-secondary btn-sm" onclick="toggleSubjectPaste()">Paste a list</button>
                    <button id="subjectsSaveBtn" class="btn btn-primary btn-sm" onclick="saveSubjects()" style="${subjectDraft ? '' : 'display:none'}">Save subjects</button>
                    <span style="font-size:11px;color:var(--text-tertiary);margin-left:auto;">${total ? total.toFixed(1) + ' h / week' : ''}</span>
                </div>
                <div id="subjectPasteBox" style="display:none;margin-top:10px;">
                    <textarea id="subjectPasteText" class="setting-input" rows="5" style="width:100%;font-family:inherit;"
                              placeholder="One subject per line, with weekly hours after it:&#10;MATH101 10&#10;PHYS102 8"></textarea>
                    <button class="btn btn-primary btn-sm" style="margin-top:6px;" onclick="applySubjectPaste()">Use this list</button>
                </div>
                <small class="setting-hint" style="display:block;margin-top:10px;">Renaming a subject starts its study time for the week fresh. The page reloads when you save.</small>`;
        }
        function subjectDraftStart() { if (!subjectDraft) subjectDraft = subjectList.map(x => ({ code: x.code, weeklyHours: x.weeklyHours || 0 })); }
        function subjectDraftEdit(i, field, value) {
            subjectDraftStart();
            subjectDraft[i][field] = field === 'weeklyHours' ? (parseFloat(value) || 0) : value;
            const btn = document.getElementById('subjectsSaveBtn');
            if (btn) btn.style.display = '';
        }
        function subjectDraftAdd() { subjectDraftStart(); subjectDraft.push({ code: '', weeklyHours: 0 }); renderSubjectsEditor(); }
        function subjectDraftRemove(i) { subjectDraftStart(); subjectDraft.splice(i, 1); renderSubjectsEditor(); }
        function toggleSubjectPaste() { const b = document.getElementById('subjectPasteBox'); if (b) b.style.display = b.style.display === 'none' ? 'block' : 'none'; }
        function applySubjectPaste() {
            const lines = (document.getElementById('subjectPasteText').value || '').split(/\n/);
            const rows = lines.map(l => l.trim()).filter(Boolean).map(l => {
                const m = l.match(/^(.+?)[\s,:=]+(\d+(?:\.\d+)?)\s*h?$/i);
                return m ? { code: m[1].trim(), weeklyHours: parseFloat(m[2]) } : { code: l, weeklyHours: 0 };
            });
            if (!rows.length) return;
            subjectDraft = rows;
            renderSubjectsEditor();
        }
        function saveSubjects() {
            const names=(subjectDraft||[]).map(r=>String(r.code).trim().toLowerCase()).filter(Boolean)
            if(names.some(n=>/['"<>`\\\n\r]/.test(n)||['other','constructor','__proto__','prototype'].includes(n))||new Set(names).size!==names.length){
                showToast('Use unique subject names without quotes, brackets or reserved names such as Other.','error');return
            }
            if(subjectDraft?.some(r=>!Number.isFinite(+r.weeklyHours)||+r.weeklyHours<0||+r.weeklyHours>60)){
                showToast('Choose 0–60 hours per subject.','error');return
            }
            const seen = new Set(), list = [];
            (subjectDraft || []).forEach(r => {
                const code = String(r.code || '').trim();
                if (!code || code.toLowerCase() === 'other' || seen.has(code.toUpperCase())) return;
                seen.add(code.toUpperCase());
                list.push({ code, weeklyHours: Math.max(0, +r.weeklyHours || 0) });
            });
            localStorage.setItem(SUBJECTS_KEY, JSON.stringify(list));
            try { if (typeof saveTodosState === 'function') saveTodosState(); } catch (_) {}
            try { sessionStorage.setItem('study_reopen_settings', '1'); } catch (_) {}
            setTimeout(() => location.reload(), 300);    // give sync a moment to send it
        }
        renderSubjectsEditor();

        // A new install has no subjects, so point the way to Settings once the page is up
        addEventListener('load', () => setTimeout(() => {
            let reopen = false;
            try { reopen = sessionStorage.getItem('study_reopen_settings') === '1'; sessionStorage.removeItem('study_reopen_settings'); } catch (_) {}
            if (reopen && typeof v8GoToSub === 'function') { v8GoToSub('more', 'settings'); return; }

        }, 1200));

        // ==================== TODOS & TIMER STATE ====================
        
        let todos = [];
        let activeTimerId = null;
        let timerInterval = null;
        let isPaused = false;
        let currentActivityInterval = null; // For schedule updates
        let currentFilter = 'today';   // the list opens on Today; All is one tap away
        let todayStats = { studied: 0, tasksDone: 0, date: new Date().toDateString() };
        let studyStreak = { current: 0, lastStudyDate: null, longest: 0 };
        
        // Collapsible sections state
        let collapsedSections = {
            schedule: false,
            todos: false,
            lobdell: false,
            attendance: false,
            analytics: false,
            settings: false
        };

        // Pull-to-refresh state
        let pullToRefreshState = {
            startY: 0,
            isPulling: false,
            pullDistance: 0,
            refreshThreshold: 80
        };

        // Haptic feedback enabled (can be toggled in settings)
        let hapticsEnabled = true;

        // Accessibility features (Part 11)
        let accessibilitySettings = {
            highContrastMode: false,
            reduceMotion: false,
            screenReaderMode: false,
            keyboardNavigationHints: true
        };

        // ==================== DEVICE DETECTION & OPTIMIZATION (PART 13) ====================
        
        // Detect device type
        const deviceInfo = {
            isIOS: /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream,
            isAndroid: /Android/.test(navigator.userAgent),
            isMac: /Macintosh|MacIntel|MacPPC|Mac68K/.test(navigator.userAgent),
            isWindows: /Win32|Win64|Windows|WinCE/.test(navigator.userAgent),
            isIPad: /iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
            isIPhone: /iPhone/.test(navigator.userAgent),
            isMobile: /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent),
            isDesktop: !/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent),
            screenWidth: window.innerWidth,
            screenHeight: window.innerHeight,
            touchSupport: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight
        };

        // Performance optimization settings
        const perfSettings = {
            enableLazyLoad: true,
            enableDebounce: true,
            enableThrottle: true,
            animationOptimization: true,
            cacheEnabled: true,
            prefersReducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        };

        // Debounce function for performance
        function debounce(func, wait) {
            let timeout;
            return function executedFunction(...args) {
                const later = () => {
                    clearTimeout(timeout);
                    func(...args);
                };
                clearTimeout(timeout);
                timeout = setTimeout(later, wait);
            };
        }

        // Throttle function for performance
        function throttle(func, limit) {
            let inThrottle;
            return function(...args) {
                if (!inThrottle) {
                    func.apply(this, args);
                    inThrottle = true;
                    setTimeout(() => inThrottle = false, limit);
                }
            };
        }

        // Device-specific optimizations
        function applyDeviceOptimizations() {
            const root = document.documentElement;
            
            // iPhone optimizations
            if (deviceInfo.isIPhone) {
                root.classList.add('device-iphone');
                // Optimize for smaller screens
                root.style.setProperty('--text-base', '0.9375rem'); // 15px
                root.style.setProperty('--space-4', '14px');
            }
            
            // iPad optimizations
            else if (deviceInfo.isIPad) {
                root.classList.add('device-ipad');
                // Optimize for tablet screens
                root.style.setProperty('--text-base', '1.0625rem'); // 17px
            }
            
            // Mac optimizations
            else if (deviceInfo.isMac) {
                root.classList.add('device-mac');
                // Optimize for desktop
                root.style.setProperty('--text-base', '1rem'); // 16px
            }
            
            // Mobile optimizations
            if (deviceInfo.isMobile) {
                root.classList.add('device-mobile');
                // Disable hover effects on mobile
                root.style.setProperty('--hover-opacity', '1');
            }
            
            // Touch support
            if (deviceInfo.touchSupport) {
                root.classList.add('has-touch');
            }
            
            // High DPI displays
            if (window.devicePixelRatio > 1) {
                root.classList.add('high-dpi');
            }
        }

        // Performance monitoring
        const perfMonitor = {
            startTime: Date.now(),
            loadTime: null,
            renderTime: null,
            
            markLoadComplete() {
                this.loadTime = Date.now() - this.startTime;
            },
            
            markRenderComplete() {
                this.renderTime = Date.now() - this.startTime;
            }
        };

        // Smart features state (Part 10)
        let smartFeatures = {
            autoHideCompleted: true,
            adaptiveReminders: true,
            breakReminders: true,
            studySessionStart: null,
            totalStudyTimeToday: 0, // in minutes
            lastBreakReminder: null,
            breakInterval: 90, // Suggest break every 90 minutes
            notificationTiming: {
                before10min: true,
                before5min: true,
                blockEnd: true
            }
        };

        // Break suggestion thresholds
        const BREAK_THRESHOLDS = {
            light: 45,      // Suggest 5min break after 45min
            medium: 90,     // Suggest 10min break after 90min
            heavy: 120      // Suggest 15min break after 120min
        };

        // ==================== LOBDELL TIMER STATE ====================
        
        let lobdellState = {
            isRunning: false,
            isPaused: false,
            currentStep: 1, // 1=Study, 2=Review, 3=Break
            timeRemaining: 30 * 60, // seconds
            totalTime: 30 * 60,
            sessionCount: 0,
            sessionsToday: 0
        };
        let lobdellInterval = null;
        let lobdellMinimized = false;

        const LOBDELL_STEPS = {
            1: { name: 'Session', duration: 30 * 60, icon: '📚' },
            2: { name: 'Process', duration: 12 * 60, icon: '🔄' },
            3: { name: 'Break', duration: 5 * 60, icon: '☕' }
        };
        // Apply settings to LOBDELL_STEPS after settings are loaded
        // NOTE: pomodoroDuration (47) = full cycle info only, NOT session step
        // Lobdell steps are fixed: 30 session / 12 process / 5 break
        // breakDuration setting controls non-Lobdell break reminders only
        function applyTimerSettings() {
            // Lobdell steps stay fixed — only update UI if idle
            if (!lobdellState.isRunning) {
                lobdellState.timeRemaining = LOBDELL_STEPS[1].duration;
                lobdellState.totalTime = LOBDELL_STEPS[1].duration;
                if (typeof updateLobdellUI === 'function') updateLobdellUI();
            }
        }

        // ==================== ANALYTICS STATE ====================
        
        let currentWeekSessions = []; // [{subject, duration, timestamp}]
        let dailyHistory = []; // Last 7 days [{date, hours}]
        let weeklyReview = { workedWell: '', improve: '', focus: '' };
        let subjectChart = null;
        let historyChart = null;

        // ==================== SCHEDULE DATA (From Original) ====================
        
        const scheduleData = {
            monday: {
                title: "Monday", subtitle: "",
                stats: { study: 0, classes: 0, breaks: 0 },
                slots: []
            },
            tuesday: {
                title: "Tuesday", subtitle: "",
                stats: { study: 0, classes: 0, breaks: 0 },
                slots: []
            },
            wednesday: {
                title: "Wednesday", subtitle: "",
                stats: { study: 0, classes: 0, breaks: 0 },
                slots: []
            },
            thursday: {
                title: "Thursday", subtitle: "",
                stats: { study: 0, classes: 0, breaks: 0 },
                slots: []
            },
            friday: {
                title: "Friday", subtitle: "",
                stats: { study: 0, classes: 0, breaks: 0 },
                slots: []
            },
            saturday: {
                title: "Saturday", subtitle: "",
                stats: { study: 0, classes: 0, breaks: 0 },
                slots: []
            },
            sunday: {
                title: "Sunday", subtitle: "",
                stats: { study: 0, classes: 0, breaks: 0 },
                slots: []
            }
        };

        // ==================== STATE ====================
        
        let currentDay = null;
        let adjustments = {}; // {dayKey-slotIndex: minutes}
        let skippedSlots = {}; // {dayKey-slotIndex: true}
        let bufferChoices = {}; // {dayKey-slotIndex: 'study'|'break'|'hobby'}
        let hideCompleted = false; // Whether to hide completed time blocks

        // ==================== SCHEDULE FUNCTIONS ====================
        
        function initializeSchedule() {
            loadScheduleState();
            setCurrentDay();
            renderDayNav();
            renderSchedule();
            updateCurrentActivity();
            
            // Clear existing interval to prevent duplicates
            if (currentActivityInterval) clearInterval(currentActivityInterval);
            currentActivityInterval = setInterval(() => { if (!document.hidden) updateCurrentActivity(); }, 1000);
        }

        function setCurrentDay() {
            const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
            currentDay = days[new Date().getDay()];
        }

        function getCurrentDayKey() {
            const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
            return days[new Date().getDay()];
        }

        function switchDay(day) {
            currentDay = day;
            renderDayNav();
            renderSchedule();
            saveScheduleState();
        }

        function renderDayNav() {
            const navEl = document.getElementById('daySelector');
            if (!navEl) {
                console.warn('daySelector element not found');
                return;
            }
            const today = getCurrentDayKey();
            // Respect weekStart setting
            const allDays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
            const startDay = (settings && settings.weekStart === 'sunday') ? 'sunday' : 'monday';
            const startIdx = allDays.indexOf(startDay);
            const days = [...allDays.slice(startIdx), ...allDays.slice(0, startIdx)];
            
            navEl.innerHTML = days.map(day => {
                const data = scheduleData[day];
                const isActive = day === currentDay;
                const isToday = day === today;
                // Compute live from actual slots — data.stats is a static
                // placeholder that's never updated, so it always read 0.
                const liveClasses = calculateDayStats(day).classes;

                return `
                    <button class="day-btn ${isActive ? 'active' : ''} ${isToday ? 'today' : ''}"
                            onclick="switchDay('${day}')">
                        <div class="day-btn-label">${data.title}</div>
                        <div class="day-btn-count">${liveClasses} classes</div>
                    </button>
                `;
            }).join('');
        }

        function renderSchedule() {
            const data = scheduleData[currentDay];
            
            // Guard against undefined data (currentDay may be null during early init)
            if (!data) return;
            
            // Update header with null checks
            const titleEl = document.getElementById('dayTitle');
            const subtitleEl = document.getElementById('daySubtitle');
            if (titleEl) titleEl.textContent = data.title || '';
            if (subtitleEl) subtitleEl.textContent = data.subtitle || '';
            
            // Calculate stats with modifications
            const stats = calculateDayStats(currentDay);
            updateScheduleStats(stats);
            
            // Render slots
            if (data.slots) {
                renderTimeSlots(currentDay, data.slots);
            }
        }

        /**
         * Select a day from the week view to display its schedule
         * @param {number} dayIndex - Index of the day (0-6, 0=Sunday)
         */
        function selectScheduleDay(dayIndex) {
            const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
            if (dayIndex >= 0 && dayIndex < days.length) {
                currentDay = days[dayIndex];
                renderSchedule();
                saveScheduleState();
                
                // Scroll to schedule section
                const scheduleSection = document.getElementById('scheduleSection');
                if (scheduleSection) {
                    scheduleSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            }
        }

        function calculateDayStats(dayKey) {
            const data = scheduleData[dayKey];
            if (!data || !data.slots) {
                return { study: 0, classes: 0, breaks: 0 };
            }
            
            let study = 0, classes = 0, breaks = 0;
            
            data.slots.forEach((slot, index) => {
                const slotKey = `${dayKey}-${index}`;
                const isSkipped = skippedSlots[slotKey];
                const bufferChoice = bufferChoices[slotKey];
                const adjustment = adjustments[slotKey] || 0;
                
                if (!slot.time.includes('-')) return; // Skip single-time entries like "23:35"
                
                const duration = calculateSlotDuration(slot) + (adjustment / 60);
                
                if (slot.type === 'buffer') {
                    if (bufferChoice === 'study') study += duration;
                    else if (bufferChoice === 'break') breaks += duration;
                } else if (isSkipped && slot.type === 'class') {
                    study += duration;
                } else if (slot.type === 'study') {
                    study += duration;
                } else if (slot.type === 'class' && !isSkipped) {
                    classes += 1;
                } else if (slot.type === 'break') {
                    breaks += duration;
                }
            });
            
            return { study, classes, breaks };
        }

        function calculateSlotDuration(slot) {
            if (!slot.time.includes('-')) return 0;
            const [start, end] = slot.time.split('-');
            const [sh, sm] = start.split(':').map(Number);
            const [eh, em] = end.split(':').map(Number);
            const startMin = sh * 60 + sm;
            let endMin = eh * 60 + em;
            if (endMin < startMin) endMin += 24 * 60;
            return (endMin - startMin) / 60;
        }

        function updateScheduleStats(stats) {
            const studyEl = document.getElementById('statStudy');
            const classesEl = document.getElementById('statClasses');
            const breaksEl = document.getElementById('statBreaks');
            
            if (studyEl) studyEl.textContent = stats.study.toFixed(2) + 'h';
            if (classesEl) classesEl.textContent = stats.classes;
            if (breaksEl) breaksEl.textContent = stats.breaks.toFixed(2) + 'h';
        }

        function scheduleEscape(value) {
            return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
        }

        function renderTimeSlots(dayKey, slots) {
            const listEl = document.getElementById('timeSlots');
            if (!listEl) {
                console.warn('timeSlots element not found');
                return;
            }
            const now = new Date();
            const currentMinutes = now.getHours() * 60 + now.getMinutes();
            const today = getCurrentDayKey();
            
            // Filter slots based on hideCompleted setting
            const filteredSlots = slots.filter((slot, index) => {
                if (!hideCompleted) return true; // Show all if not hiding
                
                // Only hide if it's today and the block is past
                if (dayKey !== today) return true;
                if (!slot.time.includes('-')) return true;
                
                const [start, end] = slot.time.split('-');
                const [eh, em] = end.split(':').map(Number);
                let endMin = eh * 60 + em;
                const [sh, sm] = start.split(':').map(Number);
                const startMin = sh * 60 + sm;
                if (endMin < startMin) endMin += 24 * 60;
                
                // Hide if past
                return currentMinutes < endMin;
            });
            
            if (!filteredSlots.length) {
                listEl.innerHTML = '<div class="schedule-empty"><strong>' + (slots.length ? 'Nothing left on this day' : 'Plan your day') + '</strong><p>' + (slots.length ? 'Completed blocks are hidden. Show them again or add a block.' : 'Add your classes, study sessions or breaks to build your timetable.') + '</p><button class="btn btn-primary" onclick="openEditScheduleModal()">' + (slots.length ? 'Edit schedule' : '+ Add first block') + '</button>' + (slots.length ? ' <button class="btn btn-secondary" onclick="toggleCompletedBlocks()">Show all blocks</button>' : '') + '</div>';
                return;
            }
            listEl.innerHTML = filteredSlots.map((slot, originalIndex) => {
                // Find original index for slotKey
                const index = slots.indexOf(slot);
                const slotKey = `${dayKey}-${index}`;
                const isSkipped = skippedSlots[slotKey];
                // Use defaultBuffer setting if no explicit choice made
                const bufferChoice = bufferChoices[slotKey] || 
                    (slot.type === 'buffer' && settings && settings.defaultBuffer ? settings.defaultBuffer : null);
                const adjustment = adjustments[slotKey] || 0;
                
                // Determine if current (only for today)
                let isCurrent = false;
                let isPast = false;
                if (dayKey === today && slot.time.includes('-')) {
                    const [start, end] = slot.time.split('-');
                    const [sh, sm] = start.split(':').map(Number);
                    const [eh, em] = end.split(':').map(Number);
                    const startMin = sh * 60 + sm;
                    let endMin = eh * 60 + em;
                    if (endMin < startMin) endMin += 24 * 60;
                    
                    isCurrent = currentMinutes >= startMin && currentMinutes < endMin;
                    isPast = currentMinutes >= endMin;
                }
                
                // Determine display type
                let displayType = slot.type;
                let displayActivity = slot.activity;
                
                if (isSkipped && slot.type === 'class') {
                    displayType = 'study';
                    displayActivity = 'Study Time';
                }
                
                if (slot.type === 'buffer' && bufferChoice) {
                    if (bufferChoice === 'study') displayActivity = '📚 Study Time';
                    else if (bufferChoice === 'break') displayActivity = '☕ Break Time';
                    else if (bufferChoice === 'hobby') displayActivity = '🎁 Free Time';
                }
                
                // Time display
                let timeDisplay = slot.time;
                if (adjustment !== 0) {
                    const sign = adjustment > 0 ? '+' : '';
                    timeDisplay += `<span class="slot-time-adjusted">(${sign}${adjustment}m)</span>`;
                }
                // Show time remaining for current block if setting enabled
                if (isCurrent && settings && settings.showTimeRemaining && slot.time.includes('-')) {
                    const [, end] = slot.time.split('-');
                    const [eh, em] = end.split(':').map(Number);
                    let endMin = eh * 60 + em;
                    if (endMin < currentMinutes) endMin += 24 * 60;
                    const remaining = endMin - currentMinutes;
                    timeDisplay += ` <span class="slot-time-adjusted" style="color:var(--accent-primary)">${remaining}m left</span>`;
                }
                
                return `
                    <div class="schedule-slot type-${displayType} ${isCurrent ? 'current' : ''} ${isPast ? 'past' : ''}">
                        <div class="slot-time">${timeDisplay}</div>
                        <div class="slot-content">
                            <div class="slot-activity">
                                <span class="slot-activity-name">${scheduleEscape(displayActivity)}</span>
                                <span class="slot-tag tag-${displayType}">${displayType}</span>
                            </div>
                            ${slot.sessions ? `<div class="slot-info">${slot.sessions} sessions</div>` : ''}
                        </div>
                        <div class="slot-actions">
                            ${slot.type === 'buffer' && !bufferChoice ? renderBufferChoices(slotKey) : ''}
                            ${renderSlotActions(slotKey, slot, adjustment, isSkipped, bufferChoice)}
                        </div>
                    </div>
                `;
            }).join('');
        }

        function renderSlotActions(slotKey, slot, adjustment, isSkipped, bufferChoice) {
            let html = '';
            
            // Adjust buttons
            if (slot.adjustable) {
                const canDecrease = adjustment > -30;
                const canIncrease = adjustment < 30;
                html += `
                    <div class="adjust-group">
                        <button class="slot-action-btn" 
                                onclick="adjustSlot('${slotKey}', -5)" 
                                ${!canDecrease ? 'disabled' : ''}>-5m</button>
                        <button class="slot-action-btn" 
                                onclick="adjustSlot('${slotKey}', 5)" 
                                ${!canIncrease ? 'disabled' : ''}>+5m</button>
                    </div>
                `;
            }
            
            // Skip/Unskip button
            if (slot.skippable) {
                if (isSkipped) {
                    html += `<button class="slot-action-btn" onclick="unskipSlot('${slotKey}')">↩ Undo</button>`;
                } else {
                    html += `<button class="slot-action-btn danger" onclick="skipSlot('${slotKey}')">Skip</button>`;
                }
            }
            
            // Undo buffer choice
            if (slot.type === 'buffer' && bufferChoice) {
                html += `<button class="slot-action-btn" onclick="undoBuffer('${slotKey}')">↩ Undo</button>`;
            }
            
            return html;
        }

        function renderBufferChoices(slotKey) {
            return `
                <div class="buffer-choices">
                    <button class="buffer-choice-btn" onclick="chooseBuffer('${slotKey}', 'study')">📚 Study</button>
                    <button class="buffer-choice-btn" onclick="chooseBuffer('${slotKey}', 'break')">☕ Break</button>
                    <button class="buffer-choice-btn" onclick="chooseBuffer('${slotKey}', 'hobby')">🎁 Free Time</button>
                </div>
            `;
        }

        function adjustSlot(slotKey, minutes) {
            if (!adjustments[slotKey]) adjustments[slotKey] = 0;
            adjustments[slotKey] += minutes;
            
            // Clamp to ±60 minutes (increased from ±30 for greater flexibility)
            if (adjustments[slotKey] > 60) adjustments[slotKey] = 60;
            if (adjustments[slotKey] < -60) adjustments[slotKey] = -60;
            if (adjustments[slotKey] === 0) delete adjustments[slotKey];
            
            renderSchedule();
            saveScheduleState();
        }

        function skipSlot(slotKey) {
            skippedSlots[slotKey] = true;
            renderSchedule();
            saveScheduleState();
            showToast('Class skipped, converted to study time', 'success');
        }

        function unskipSlot(slotKey) {
            delete skippedSlots[slotKey];
            renderSchedule();
            saveScheduleState();
            showToast('Class restored', 'info');
        }

        function chooseBuffer(slotKey, choice) {
            bufferChoices[slotKey] = choice;
            renderSchedule();
            saveScheduleState();
            showToast(`Buffer time set to ${choice}`, 'success');
        }

        function undoBuffer(slotKey) {
            delete bufferChoices[slotKey];
            renderSchedule();
            saveScheduleState();
            showToast('Buffer choice cleared', 'info');
        }

        function toggleCompletedBlocks() {
            hideCompleted = !hideCompleted;
            const btn = document.getElementById('toggleCompletedBtn');
            if (btn) {
                btn.textContent = hideCompleted ? 'Show All' : 'Hide Completed';
            }
            renderSchedule();
            saveScheduleState();
            showToast(
                hideCompleted ? 'Completed blocks hidden' : 'Showing all blocks', 
                'success'
            );
        }

        function resetWeek() {
            if (confirm('Start a fresh week? This will clear all schedule changes AND reset subject progress to 0%.')) {
                // 1. Reset Schedule Adjustments (weekly)
                adjustments = {};
                skippedSlots = {};
                bufferChoices = {};
                
                // 2. Reset Subject Progress (weekly tracking)
                Object.keys(allocation).forEach(subject => {
                    allocation[subject].studied = 0;
                });
                
                // 3. Reset ONLY weekly-specific analytics
                currentWeekSessions = [];  // Clear THIS WEEK's session log
                weeklyReview = { workedWell: '', improve: '', focus: '' }; // Clear weekly reflection
                
                // DO NOT RESET:
                // - dailyHistory (needed for 7-day chart and weekly comparisons)
                // - studyStreak (long-term tracking)
                // - hourlyStudyData (Best Hours patterns)
                // - quickNotes (persistent notes)
                
                // 4. Save everything
                saveScheduleState();    // Saves the schedule reset
                saveTodosState();       // Saves the allocation (progress) reset
                saveAnalyticsState();   // Saves currentWeekSessions & weeklyReview reset
                
                // 5. Update the UI
                renderSchedule();
                renderAllocation();       // Updates the progress bars to 0%
                updateTopStats();         // Updates the dashboard stats
                updateDailyGoalProgress(); // Updates goal bar (uses dailyHistory - preserved)
                updateCharts();           // Updates charts (uses dailyHistory - preserved)
                renderSessionLog();       // Clear THIS WEEK's session log display
                // Note: renderStreakHeatmap uses dailyHistory (preserved) so heatmap stays intact
                
                showToast('Week reset successfully - Progress cleared!', 'success');
            }
        }

        function updateCurrentActivity() {
            const now = new Date();
            const today = getCurrentDayKey();
            const currentMinutes = now.getHours() * 60 + now.getMinutes();
            const data = scheduleData[today];
            
            // [FIX 20] Guard against undefined/null schedule data
            if (!data || !data.slots) return;
            
            let currentSlot = null;
            let nextSlot = null;
            
            for (let i = 0; i < data.slots.length; i++) {
                const slot = data.slots[i];
                if (!slot.time.includes('-')) continue;
                
                // BUG FIX: Check for user adjustments like focus mode does
                const slotKey = `${today}-${i}`;
                const isSkipped = skippedSlots[slotKey];
                if (isSkipped) continue; // BUG FIX: Skip slots marked as skipped
                
                const adjustment = adjustments[slotKey] || 0;
                
                const [start, end] = slot.time.split('-');
                const [sh, sm] = start.split(':').map(Number);
                const [eh, em] = end.split(':').map(Number);
                
                // BUG FIX: Apply schedule adjustments
                let startMin = sh * 60 + sm + adjustment;
                let endMin = eh * 60 + em + adjustment;
                if (endMin < startMin) endMin += 24 * 60;
                
                if (currentMinutes >= startMin && currentMinutes < endMin) {
                    currentSlot = { ...slot, startMin, endMin, adjustment };
                } else if (currentMinutes < startMin && !nextSlot) {
                    nextSlot = { ...slot, startMin, endMin, adjustment };
                }
            }
            
            if (currentSlot) {
                const remaining = currentSlot.endMin - currentMinutes;
                const totalSeconds = remaining * 60 - now.getSeconds();
                const hours = Math.floor(totalSeconds / 3600);
                const mins = Math.floor((totalSeconds % 3600) / 60);
                const secs = totalSeconds % 60;
                
                const titleEl = document.getElementById('currentBlockTitle');
                const timeEl = document.getElementById('currentBlockTime');
                const countdownEl = document.getElementById('currentBlockCountdown');
                const progressEl = document.getElementById('currentBlockProgress');
                
                if (titleEl) titleEl.textContent = currentSlot.activity;
                // BUG FIX: Display adjusted times
                const adjStart = formatMinutesToTime(currentSlot.startMin);
                const adjEnd = formatMinutesToTime(currentSlot.endMin);
                if (timeEl) timeEl.textContent = `${adjStart} - ${adjEnd}`;
                if (countdownEl) countdownEl.textContent = 
                    `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
                
                const progress = ((currentMinutes - currentSlot.startMin) / (currentSlot.endMin - currentSlot.startMin)) * 100;
                if (progressEl) progressEl.style.width = progress + '%';
                
                // Update next block
                const nextTitleEl = document.getElementById('nextBlockTitle');
                const nextTimeEl = document.getElementById('nextBlockTime');
                
                if (nextSlot) {
                    if (nextTitleEl) nextTitleEl.textContent = nextSlot.activity;
                    const nextStart = formatMinutesToTime(nextSlot.startMin);
                    const nextEnd = formatMinutesToTime(nextSlot.endMin);
                    if (nextTimeEl) nextTimeEl.textContent = `${nextStart} - ${nextEnd}`;
                } else {
                    if (nextTitleEl) nextTitleEl.textContent = 'No upcoming';
                    if (nextTimeEl) nextTimeEl.textContent = '-';
                }
            } else {
                const titleEl = document.getElementById('currentBlockTitle');
                const timeEl = document.getElementById('currentBlockTime');
                const countdownEl = document.getElementById('currentBlockCountdown');
                const progressEl = document.getElementById('currentBlockProgress');
                const nextTitleEl = document.getElementById('nextBlockTitle');
                const nextTimeEl = document.getElementById('nextBlockTime');
                
                if (titleEl) titleEl.textContent = 'No active block';
                if (timeEl) timeEl.textContent = '-';
                if (countdownEl) countdownEl.textContent = '-';
                if (progressEl) progressEl.style.width = '0%';
                
                // Show next block even if no current block
                if (nextSlot) {
                    if (nextTitleEl) nextTitleEl.textContent = nextSlot.activity;
                    if (nextTimeEl) nextTimeEl.textContent = nextSlot.time;
                } else {
                    if (nextTitleEl) nextTitleEl.textContent = 'No upcoming';
                    if (nextTimeEl) nextTimeEl.textContent = '-';
                }
            }
        }

        // ==================== STATE PERSISTENCE ====================
        
        function loadScheduleState() {
            const saved = localStorage.getItem('scheduleState_v4');
            if (saved) {
                try {
                    const data = JSON.parse(saved);
                    currentDay = data.currentDay || getCurrentDayKey();
                    adjustments = data.adjustments || {};
                    skippedSlots = data.skippedSlots || {};
                    bufferChoices = data.bufferChoices || {};
                    hideCompleted = data.hideCompleted !== undefined ? data.hideCompleted : (settings && settings.autoHideCompleted ? true : false);

                    // Restore each day's edited blocks (added by Edit Schedule /
                    // Copy Day). scheduleData itself is otherwise just the
                    // hardcoded empty-slot defaults above.
                    if (data.slotsByDay) {
                        Object.keys(data.slotsByDay).forEach((day) => {
                            if (scheduleData[day] && Array.isArray(data.slotsByDay[day])) {
                                scheduleData[day].slots = data.slotsByDay[day];
                            }
                        });
                    }

                    // Update button text
                    const btn = document.getElementById('toggleCompletedBtn');
                    if (btn) {
                        btn.textContent = hideCompleted ? 'Show All' : 'Hide Completed';
                    }
                } catch (e) {
                    console.error('Failed to load schedule state:', e);
                }
            }
        }

        function saveScheduleState() {
            const slotsByDay = {};
            Object.keys(scheduleData).forEach((day) => { slotsByDay[day] = scheduleData[day].slots; });
            const data = {
                currentDay,
                adjustments,
                skippedSlots,
                bufferChoices,
                hideCompleted,
                slotsByDay
            };
            localStorage.setItem('scheduleState_v4', JSON.stringify(data));
        }

        // ==================== TODOS FUNCTIONS ====================
        
        // A new todo is due today unless you say otherwise — clear the date (or pick another) to change that.
        function resetTodoFormDefaults() {
            const d = document.getElementById('todoDueDate');
            if (d) d.value = localDate();
            const kf = document.getElementById('todoKind'); if (kf) kf.value = todoKind === 'other' ? 'other' : 'study';
            const sj0 = document.getElementById('todoSubject'); if (sj0) sj0.disabled = !!kf && kf.value === 'other';
            const w = document.getElementById('todoDueWindow'); if (w) w.value = '';
            const t = document.getElementById('todoDueTime'); if (t) { t.value = ''; t.style.display = 'none'; }
            const e = document.getElementById('todoEstimatedTime'); if (e) e.value = '';
            const c = document.getElementById('todoEstimatedCustom'); if (c) { c.value = ''; c.style.display = 'none'; c.style.borderColor = ''; }
        }

        // "Any time" → "Exact time…" reveals a clock input; picking anything else hides it again
        function todoWhenChanged(sel) {
            const t = document.getElementById('todoDueTime'); if (!t) return;
            const exact = sel.value === '__exact';
            t.style.display = exact ? '' : 'none';
            if (exact) t.focus(); else t.value = '';
        }
        // "Est. Time" → "Exact…" reveals a box for any duration: 90, 45m, 1h 20m, 1:30
        function todoEstChanged(sel) {
            const c = document.getElementById('todoEstimatedCustom'); if (!c) return;
            const exact = sel.value === '__exact';
            c.style.display = exact ? '' : 'none';
            if (exact) c.focus(); else { c.value = ''; c.title = 'Exact estimate — minutes, or like 1h 20m'; }
        }
        function parseTodoEstimate(raw) {
            const t = String(raw || '').trim().toLowerCase().replace(/\s+/g, '');
            if (!t) return null;
            let m, mins = null;
            if ((m = t.match(/^(\d+):(\d{1,2})$/)))                                   mins = +m[1] * 60 + +m[2];                 // 1:30
            else if ((m = t.match(/^(\d+(?:\.\d+)?)h(?:ours?|rs?)?(?:(\d+)(?:m|min|mins|minutes?)?)?$/))) mins = +m[1] * 60 + (+m[2] || 0);   // 1h, 1.5h, 1h20m
            else if ((m = t.match(/^(\d+(?:\.\d+)?)(?:m|min|mins|minutes?)?$/)))     mins = +m[1];                              // 90, 45m
            mins = mins == null ? null : Math.round(mins);
            return mins && mins >= 1 && mins <= 1440 ? mins : null;
        }
        function todoEstHint(input) {
            const mins = parseTodoEstimate(input.value);
            input.title = !input.value.trim() ? 'Exact estimate — minutes, or like 1h 20m'
                : mins ? `= ${mins >= 60 ? Math.floor(mins / 60) + 'h ' : ''}${mins % 60 ? (mins % 60) + 'm' : ''}`.trim() : 'Not understood — try 50m or 1h 20m';
            input.style.borderColor = input.value.trim() && !mins ? 'var(--status-danger)' : '';
        }

        function initializeTodos() {
            resetTodoFormDefaults();
            loadTodosState();
            if (syncRitualTodos() | syncShoppingTodos() | syncBudgetTodos()) saveTodosState();
            renderTodos();
            renderAllocation();
            updateTopStats();
            processRecurringTodos(); // Check for recurring todos
        }

        function toggleMultiSubjectMode() {
            const isMulti = document.getElementById('todoMultiSubjectToggle').checked;
            document.getElementById('todoMultiSubjectChips').style.display = isMulti ? 'flex' : 'none';
            document.getElementById('todoSubject').disabled = isMulti;
            document.getElementById('todoSubject').style.opacity = isMulti ? '0.5' : '1';
        }

        function toggleTodoMultiSubjectChip(btn) {
            btn.classList.toggle('active');
        }

        function addTodo() {
            const input = document.getElementById('todoInput');
            const isMulti = document.getElementById('todoMultiSubjectToggle')?.checked;
            const kindVal = document.getElementById('todoKind')?.value === 'other' ? 'other' : 'study';
            const subjects = kindVal === 'other' ? ['Other'] : isMulti
                ? Array.from(document.querySelectorAll('#todoMultiSubjectChips .subject-switch-btn.active')).map(b => b.dataset.subj)
                : [document.getElementById('todoSubject').value];
            const priority = document.getElementById('todoPriority').value;
            const dueDate = document.getElementById('todoDueDate').value;
            const whenSel = document.getElementById('todoDueWindow')?.value || '';
            const dueTimeVal = whenSel === '__exact' ? (document.getElementById('todoDueTime')?.value || null) : null;
            if (whenSel === '__exact' && !dueTimeVal) { showToast('Pick the exact time, or choose Any time', 'warning'); return; }
            const dueWindow = (whenSel && whenSel !== '__exact') ? whenSel : null;
            // A window or time with no date means today.
            const dueDateFinal = dueDate || ((dueWindow || dueTimeVal) ? localDate() : null);
            // A preset, or "Exact…" with whatever was typed (90, 45m, 1h 20m, 1:30)
            const estSel = document.getElementById('todoEstimatedTime')?.value || '';
            let estimatedTime = estSel && estSel !== '__exact' ? estSel : null;
            if (estSel === '__exact') {
                const raw = document.getElementById('todoEstimatedCustom')?.value || '';
                if (raw.trim()) {
                    estimatedTime = parseTodoEstimate(raw);
                    if (!estimatedTime) { showToast("Couldn't read that estimate — try 50m or 1h 20m", 'warning'); return; }
                }
            }
            const recurring = document.getElementById('todoRecurring')?.value || null;
            const category = document.getElementById('todoCategory')?.value || null;

            const task = input.value.trim();
            if (!task) {
                showToast('Please enter a task', 'warning');
                return;
            }
            if (isMulti && subjects.length === 0) {
                showToast('Select at least one subject', 'warning');
                return;
            }

            if (!createTasks({task, subjects, priority, kind: kindVal,
                dueDate: dueDateFinal, dueWindow, dueTime: dueTimeVal,
                estimatedMinutes: estimatedTime, recurring, category})) return false;

            input.value = '';

            // Reset optional fields (the date goes back to today)
            resetTodoFormDefaults();
            if (document.getElementById('todoRecurring')) document.getElementById('todoRecurring').value = '';
            if (document.getElementById('todoCategory')) document.getElementById('todoCategory').value = '';
            if (isMulti) {
                document.querySelectorAll('#todoMultiSubjectChips .subject-switch-btn.active').forEach(b => b.classList.remove('active'));
            }

            // Keep the list aligned with the actual new task.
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
        }

        // The ✓ / ✕ buttons.
        //  ✓ — done. Tapping it on a done task does nothing.
        //  ✕ — "I didn't do this": marks the task red as not done (with the day),
        //      and it stays in the list so it can still be finished later.
        //      Tapping ✕ again clears the mark. ✕ on a finished task reopens it
        //      and marks it not done.
        function setTodoDone(id, done) {
            const todo = todos.find(t => t.id === id);
            if (!todo) return;
            if (done) {
                if (todo.completed) return;
                toggleComplete(id);                    // saves, redraws, shows Undo
                return;
            }
            const wasCompleted = !!todo.completed;
            if (!wasCompleted && todo.notDone) {       // second tap clears the mark
                delete todo.notDone; delete todo.notDoneDate;
                saveTodosState(); renderTodos();
                if (typeof renderFocusMiniTodos === 'function') renderFocusMiniTodos();
                showToast('Cleared', 'info');
                return;
            }
            todo.notDone = true;
            todo.notDoneDate = localDate();
            if (wasCompleted) {
                toggleComplete(id);                    // reopens it (and saves)
            } else {
                saveTodosState(); renderTodos();
                if (typeof renderFocusMiniTodos === 'function') renderFocusMiniTodos();
            }
            hapticFeedback('light');
            showToast('Marked not done', 'info', { label: 'Undo', fn: function () {
                const t = todos.find(x => x.id === id); if (!t) return;
                delete t.notDone; delete t.notDoneDate;
                if (wasCompleted && !t.completed) toggleComplete(id); else { saveTodosState(); renderTodos(); }
            } });
        }
        window.setTodoDone = setTodoDone;

        function refreshTaskViews() {
            saveTodosState(); renderTodos(); updateTopStats();
            if (typeof renderFocusMiniTodos === 'function') renderFocusMiniTodos();
            if (typeof updateWeeklyGoalsDisplay === 'function') updateWeeklyGoalsDisplay();
            if (typeof v8Render === 'function') v8Render();
        }

        function changeTaskCompletion(todo, done) {
            if (!todo || !!todo.completed === done || (done && !canCompleteTodo(todo))) return null;
            if (activeTimerId === todo.id) stopTimer();
            const previous = {completed:!!todo.completed, notDone:todo.notDone, notDoneDate:todo.notDoneDate};
            const oldSuccessors = new Set(todos.filter(t=>t.previousRecurringId===todo.id).map(t=>t.id));
            todo.completed = done;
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

        // ==================== NEW ENHANCED FEATURES ====================
        
        // Global Search
        let searchQuery = '';
        function handleSearch(value) {
            searchQuery = value.toLowerCase().trim();
            const clearBtn = document.getElementById('searchClearBtn');
            if (clearBtn) {
                clearBtn.style.display = searchQuery ? 'flex' : 'none';
            }
            renderTodos();
            updateTagFilters();
        }
        
        function clearSearch() {
            const searchInput = document.getElementById('globalSearch');
            if (searchInput) {
                searchInput.value = '';
                handleSearch('');
            }
        }
        
        // Tag Filtering
        let activeTagFilter = null;
        function filterByTag(tag) {
            if (activeTagFilter === tag) {
                activeTagFilter = null;
            } else {
                activeTagFilter = tag;
            }
            renderTodos();
            updateTagFilters();
        }
        
        function updateTagFilters() {
            const container = document.getElementById('tagFilters');
            if (!container) return;
            
            // Get unique tags from todos
            const tags = new Set();
            todos.forEach(todo => {
                if (!todo.completed) {
                    tags.add(todo.subject);
                    tags.add(todo.priority);
                }
            });
            
            container.innerHTML = Array.from(tags).map(tag => `
                <button class="tag-filter-pill ${activeTagFilter === tag ? 'active' : ''}" 
                        onclick="filterByTag(this.dataset.tag)" data-tag="${taskEscape(tag)}"
                        title="Filter by ${taskEscape(tag)}">
                    ${taskEscape(tag)}
                </button>
            `).join('');
        }
        
        // Resource Links for Todos
        function addLink(todoId) {
            const url = prompt('Enter URL (e.g., https://example.com):');
            if (!url) return;
            
            const todo = todos.find(t => t.id === todoId);
            if (!todo) return;
            
            if (!todo.links) todo.links = [];
            
            const label = prompt('Link label (optional):') || 'Resource';
            const safe = safeTaskUrl(url);
            if(!safe){showToast('Use an HTTP or HTTPS link','warning');return;}
            todo.links.push({ url:safe, label });
            
            renderTodos();
            saveTodosState();
            showToast('Link added', 'success');
        }
        
        function removeLink(todoId, linkIndex) {
            const todo = todos.find(t => t.id === todoId);
            if (!todo || !todo.links) return;
            
            todo.links.splice(linkIndex, 1);
            if (todo.links.length === 0) delete todo.links;
            
            renderTodos();
            saveTodosState();
        }
        
        // ICS Calendar Export
        function downloadICS() {
            try {
                let ics = "BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Study Pro//EN\nCALSCALE:GREGORIAN\n";
                
                const today = new Date();
                const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
                const currentDayName = currentDay || dayNames[today.getDay()];
                today.setDate(today.getDate()+(dayNames.indexOf(currentDayName)-today.getDay()+7)%7);
                
                // Export current day's schedule - use lowercase day names
                const daySchedule = scheduleData[currentDayName];
                if (!daySchedule?.slots?.length) {
                    showToast('Add a block to this day before exporting', 'warning');
                    return;
                }
                
                daySchedule.slots.forEach((slot,i) => {
                    if (slot.time && !skippedSlots[currentDayName+'-'+i]) {
                        const [startTime, endTime] = slot.time.split('-').map(t => t.trim());
                        const dateStr = formatDateForICS(today);
                        
                        ics += "BEGIN:VEVENT\n";
                        ics += `UID:${Date.now()}-${Math.random()}@studypro\n`;
                        ics += `DTSTAMP:${formatDateTimeForICS(new Date())}\n`;
                        ics += `DTSTART:${dateStr}T${startTime.replace(':', '')}00\n`;
                        const endDate=new Date(today);
                        if (endTime && endTime<startTime) endDate.setDate(endDate.getDate()+1);
                        if(endTime)ics += `DTEND:${formatDateForICS(endDate)}T${endTime.replace(':', '')}00\n`;
                        ics += `SUMMARY:${String(slot.activity || slot.type).replace(/[\\,;]/g,'\\$&').replace(/\r?\n/g,'\\n')}\n`;
                        ics += `DESCRIPTION:Type: ${slot.type}\n`;
                        ics += "END:VEVENT\n";
                    }
                });
                
                ics += "END:VCALENDAR";
                
                if(!ics.includes('BEGIN:VEVENT'))return showToast('No scheduled events to export','info');
                const blob = new Blob([ics.replace(/\n/g,'\r\n')+'\r\n'], { type: 'text/calendar;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `study-schedule-${formatDateForICS(today)}.ics`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                
                showToast('Calendar exported successfully!', 'success');
            } catch (error) {
                console.error('ICS export error:', error);
                showToast('Failed to export calendar', 'error');
            }
        }
        
        function formatDateForICS(date) {
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');
            return `${year}${month}${day}`;
        }
        
        function formatDateTimeForICS(date) {
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');
            const hours = String(date.getHours()).padStart(2, '0');
            const minutes = String(date.getMinutes()).padStart(2, '0');
            const seconds = String(date.getSeconds()).padStart(2, '0');
            return `${year}${month}${day}T${hours}${minutes}${seconds}`;
        }
        
        // Smart Auto-Refresh System
        let refreshTimeout;
        function refreshLayout(showFeedback = true, targetElement = null) {
            if (showFeedback && targetElement) {
                targetElement.classList.add('refreshing');
                setTimeout(() => targetElement.classList.remove('refreshing'), 600);
            }
            
            // Re-render key components that exist
            renderTodos();
            renderAllocation();
            renderSchedule();
            updateTopStats();
            
            if (showFeedback) {
                hapticFeedback('light');
                showToast('Layout refreshed', 'success');
            }
        }
        
        // Debounced auto-refresh on window resize
        window.addEventListener('resize', () => {
            clearTimeout(refreshTimeout);
            refreshTimeout = setTimeout(() => {
                refreshLayout(false);
            }, 300);
        });
        
        // Archive Details Viewer
        function showArchiveDetails(weekData) {
            if (!weekData) return;
            
            const modal = document.createElement('div');
            modal.className = 'modal-overlay';
            modal.innerHTML = `
                <div class="modal-content" style="max-width: 600px;">
                    <div class="modal-header">
                        <h3>📊 Week Archive</h3>
                        <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
                    </div>
                    <div class="modal-body" style="max-height: 500px; overflow-y: auto;">
                        <p style="margin-bottom: 16px; color: var(--text-secondary);">
                            <strong>Week of:</strong> ${weekData.startDate || 'Unknown'}
                        </p>
                        ${weekData.review ? `
                            <div style="margin-bottom: 20px;">
                                <h4 style="margin-bottom: 8px;">📝 Weekly Review</h4>
                                <p><strong>What Worked:</strong> ${weekData.review.workedWell || 'N/A'}</p>
                                <p><strong>To Improve:</strong> ${weekData.review.improve || 'N/A'}</p>
                                <p><strong>Focus Areas:</strong> ${weekData.review.focus || 'N/A'}</p>
                            </div>
                        ` : ''}
                        ${weekData.sessions && weekData.sessions.length ? `
                            <div>
                                <h4 style="margin-bottom: 8px;">⏱️ Study Sessions</h4>
                                <div style="display: flex; flex-direction: column; gap: 8px;">
                                    ${weekData.sessions.map(s => `
                                        <div style="padding: 8px; background: var(--surface-primary); border-radius: 6px; display: flex; justify-content: space-between;">
                                            <span>${s.subject}</span>
                                            <span>${Math.round(s.duration / 60)} min</span>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                        ` : '<p style="color: var(--text-tertiary);">No session data available</p>'}
                    </div>
                </div>
            `;
            
            document.body.appendChild(modal);
            setTimeout(() => modal.classList.add('active'), 10);
        }

        // ==================== STOPWATCH WITH LAP RECORDING ====================
        
        let stopwatchState = {
            running: false,
            startTime: null,
            elapsed: 0,
            laps: []
        };
        let stopwatchInterval = null;
        
        function showStopwatch() {
            // BUG FIX #12: Remove existing modal to prevent stacking
            const existingModal = document.getElementById('stopwatchModal');
            if (existingModal) {
                existingModal.remove();
            }
            
            // Clear any existing interval
            if (stopwatchInterval) {
                clearInterval(stopwatchInterval);
                stopwatchInterval = null;
            }
            
            const modal = document.createElement('div');
            modal.className = 'auth-modal active';
            modal.id = 'stopwatchModal';
            modal.innerHTML = `
                <div class="auth-modal-content" style="max-width: 500px;">
                    <button class="auth-modal-close" onclick="closeStopwatch()">×</button>
                    <h3 style="margin-bottom: 24px; color: var(--accent-primary); text-align: center;">⏱️ Stopwatch</h3>
                    
                    <div style="text-align: center; margin-bottom: 24px;">
                        <div id="stopwatchDisplay" style="font-size: 48px; font-family: var(--font-mono); font-weight: 700; color: var(--accent-primary); margin-bottom: 16px;">
                            00:00:00.00
                        </div>
                        
                        <div style="display: flex; gap: 12px; justify-content: center;">
                            <button id="swStartBtn" class="btn btn-primary" onclick="toggleStopwatch()">
                                Start
                            </button>
                            <button class="btn btn-secondary" onclick="lapStopwatch()" style="background: var(--study-bg); color: var(--study); border: 1px solid var(--study);">
                                Lap
                            </button>
                            <button class="btn btn-danger" onclick="resetStopwatch()">
                                Reset
                            </button>
                        </div>
                    </div>
                    
                    <div id="stopwatchLaps" style="max-height: 300px; overflow-y: auto;"></div>
                </div>
            `;
            
            document.body.appendChild(modal);
            
            // Start update interval
            stopwatchInterval = setInterval(() => { if (!document.hidden) updateStopwatchUI(); }, 33);
            updateStopwatchUI();
        }
        
        function closeStopwatch() {
            const modal = document.getElementById('stopwatchModal');
            if (modal) {
                modal.remove();
            }
            if (stopwatchInterval) {
                clearInterval(stopwatchInterval);
                stopwatchInterval = null;
            }
        }
        
        function updateStopwatchUI() {
            const display = document.getElementById('stopwatchDisplay');
            if (!display) return;
            
            let time = stopwatchState.elapsed;
            if (stopwatchState.running && stopwatchState.startTime) {
                time += Date.now() - stopwatchState.startTime;
            }
            
            display.textContent = formatStopwatch(time);
            
            // Update button state
            const btn = document.getElementById('swStartBtn');
            if (btn) {
                btn.textContent = stopwatchState.running ? 'Pause' : 'Start';
                btn.className = stopwatchState.running ? 'btn btn-secondary' : 'btn btn-primary';
            }
            
            // Update laps
            const lapsContainer = document.getElementById('stopwatchLaps');
            if (lapsContainer && stopwatchState.laps.length > 0) {
                lapsContainer.innerHTML = `
                    <div style="background: var(--surface-primary); border-radius: 8px; padding: 12px;">
                        <h4 style="font-size: 14px; color: var(--text-secondary); margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.05em;">Lap Times</h4>
                        ${[...stopwatchState.laps].reverse().map((lap, i) => `
                            <div style="display: flex; justify-content: space-between; padding: 8px; border-bottom: 1px solid var(--border-subtle); font-family: var(--font-mono);">
                                <span style="color: var(--text-secondary);">Lap ${stopwatchState.laps.length - i}</span>
                                <span style="color: var(--accent-primary); font-weight: 600;">${formatStopwatch(lap)}</span>
                            </div>
                        `).join('')}
                    </div>
                `;
            }
        }
        
        function toggleStopwatch() {
            if (stopwatchState.running) {
                // Pause
                stopwatchState.elapsed += Date.now() - stopwatchState.startTime;
                stopwatchState.running = false;
                stopwatchState.startTime = null;
            } else {
                // Start
                stopwatchState.running = true;
                stopwatchState.startTime = Date.now();
            }
            updateStopwatchUI();
        }
        
        function resetStopwatch() {
            stopwatchState = {
                running: false,
                startTime: null,
                elapsed: 0,
                laps: []
            };
            updateStopwatchUI();
        }
        
        function lapStopwatch() {
            let currentTime = stopwatchState.elapsed;
            if (stopwatchState.running) {
                currentTime += Date.now() - stopwatchState.startTime;
            }
            stopwatchState.laps.push(currentTime);
            updateStopwatchUI();
            hapticFeedback('light');
        }
        
        function formatStopwatch(ms) {
            const totalSec = Math.floor(ms / 1000);
            const h = Math.floor(totalSec / 3600);
            const m = Math.floor((totalSec % 3600) / 60);
            const s = totalSec % 60;
            const centi = Math.floor((ms % 1000) / 10);
            return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${centi.toString().padStart(2, '0')}`;
        }

        // What "Today" holds: todos due today — and todos with no date at all, which belong to
        // the day they were logged. That day they sit here until you finish them; once the day
        // is over they leave Today (they're still under All).
        function todoLoggedOn(t) {
            if (!t.createdAt) return null;
            const d = new Date(t.createdAt);
            return isNaN(d) ? null : localDate(d);
        }
        function todoInToday(t, today) {
            if (t.ritual) return t.ritual.date === ritDayOf(t);        // a ritual's day runs to 4 am (the Zen Garden's is the calendar day)
            if (t.dueDate) return t.dueDate === today;
            return todoLoggedOn(t) === today;
        }

        // Where a todo sits in the day, for ordering: exact time first-class, else its window's start, else last
        function todoTimeKey(t) {
            if (t.dueTime) { const [h, m] = String(t.dueTime).split(':').map(Number); return (h || 0) * 60 + (m || 0); }
            if (t.dueWindow && window.DayParts) { const p = DayParts.get(t.dueWindow); if (p) return p.from % 1440; }
            return 99999;
        }
        // "15:30" → "3:30 pm"
        function todoFmtTime(hhmm) {
            const [h, m] = String(hhmm).split(':').map(Number);
            return `${(h % 12) || 12}:${String(m || 0).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
        }

        function filterTodos(filter, clickedButton) {
            currentFilter = filter;
            
            // Update filter buttons
            document.querySelectorAll('.filter-btn').forEach(btn => {
                btn.classList.remove('active');
            });
            
            // Add active class to clicked button if provided
            if (clickedButton) {
                clickedButton.classList.add('active');
            } else {
                // Fallback: find and activate the button for this filter
                document.querySelectorAll('.filter-btn').forEach(btn => {
                    if (btn.getAttribute('onclick')?.includes(`'${filter}'`)) {
                        btn.classList.add('active');
                    }
                });
            }
            
            renderTodos();
        }

        // Helper function for todo dependencies (must be defined before renderTodos)
        function canCompleteTodo(todo) {
            if (!todo.dependsOn) return true;
            const dependency = todos.find(t => t.id === todo.dependsOn);
            return dependency ? dependency.completed : true;
        }

        function renderTodos() {
            const listEl = document.getElementById('todoList');
            if (!listEl) return; // Guard against null
            
            let filteredTodos = todos;
            
            // Filter out archived todos
            filteredTodos = filteredTodos.filter(t => !t.archived);
            renderTodoKinds();
            // Study · Other · Shopping · All (a todo with no kind is a study one)
            if (todoKind === 'study') filteredTodos = filteredTodos.filter(t => t.kind !== 'other' && t.kind !== 'shopping');
            else if (todoKind === 'other') filteredTodos = filteredTodos.filter(t => t.kind === 'other');
            else if (todoKind === 'shopping') filteredTodos = filteredTodos.filter(t => t.kind === 'shopping');
            
            // Apply search filter
            if (searchQuery) {
                filteredTodos = filteredTodos.filter(t => 
                    String(t.task || t.title || '').toLowerCase().includes(searchQuery) ||
                    String(t.subject || '').toLowerCase().includes(searchQuery) ||
                    (t.priority && t.priority.toLowerCase().includes(searchQuery))
                );
            }
            
            // Apply tag filter
            if (activeTagFilter) {
                filteredTodos = filteredTodos.filter(t => 
                    t.subject === activeTagFilter || t.priority === activeTagFilter
                );
            }
            
            // Apply standard filters
            if (currentFilter === 'urgent') {
                filteredTodos = filteredTodos.filter(t => normalizedTaskPriority(t.priority) === 'High' && !t.completed && !t.notDone);
            } else if (currentFilter === 'today') {
                const today = localDate();
                // Ticked-off ones stay in view (at the bottom) so you can still flip them to ✕
                filteredTodos = filteredTodos.filter(t => todoInToday(t, today));
            } else if (currentFilter === 'overdue') {
                const today = localDate();
                // Overdue = the date passed and nothing was decided. A task you marked ✕ has been decided.
                filteredTodos = filteredTodos.filter(t => !t.ritual && t.dueDate && t.dueDate < today && !t.completed && !t.notDone);
            } else if (currentFilter === 'notdone') {
                filteredTodos = filteredTodos.filter(t => t.notDone && !t.completed);
            }
            
            // Sort: Pinned first, then incomplete, then by priority
            filteredTodos = filteredTodos.sort((a, b) => {
                // Open first. Then ✕ (marked not done — could still be done later). Finished (✓) last of all,
                // below even those: that one is completely done. Beats pinning, so nothing finished sits on top.
                const rank = t => t.completed ? 2 : (t.notDone ? 1 : 0);
                if (rank(a) !== rank(b)) return rank(a) - rank(b);
                // Pinned first (among open ones)
                if (a.pinned && !b.pinned) return -1;
                if (!a.pinned && b.pinned) return 1;
                // Today's list reads in the order of the day: early morning → night
                if (currentFilter === 'today') return todoTimeKey(a) - todoTimeKey(b);
                return 0;
            });

            // Today hides anything overdue — say so, rather than let it slip out of sight
            let overdueNote = '';
            if (currentFilter === 'today') {
                const t0 = localDate();
                const n = todos.filter(t => !t.archived && !t.ritual && !t.completed && !t.notDone && t.dueDate && t.dueDate < t0).length;
                if (n) overdueNote = `<div class="todo-overdue-note" role="button" tabindex="0" onclick="filterTodos('overdue')">⚠️ ${n} overdue task${n === 1 ? '' : 's'} — tap to see</div>`;
            }
            
            if (filteredTodos.length === 0) {
                listEl.innerHTML = overdueNote + `
                    <div class="empty-state">
                        <div class="empty-state-icon">📝</div>
                        <div class="empty-state-text">${searchQuery || activeTagFilter ? 'No matching tasks found'
                            : currentFilter === 'today' ? 'Nothing due today 🎉'
                            : currentFilter === 'overdue' ? 'Nothing overdue'
                            : currentFilter === 'notdone' ? 'Nothing marked not done'
                            : currentFilter === 'urgent' ? 'No urgent tasks' : 'No tasks found'}</div>
                        ${currentFilter === 'today' && !searchQuery && !activeTagFilter ? `<button class="btn btn-secondary btn-sm" style="margin-top:10px;" onclick="filterTodos('all')">Show all tasks</button>` : ''}
                    </div>
                `;
                return;
            }
            
            listEl.innerHTML = overdueNote + filteredTodos.map(todo => {
                const isRunning = activeTimerId === todo.id;
                const timeDisplay = formatTime(todo.accumulatedSeconds);
                const alloc = allocation[todo.subject];
                const hoursStudied = alloc ? (alloc.studied / 3600).toFixed(1) : '0';
                const hoursTarget = alloc ? alloc.weeklyHours.toFixed(1) : '0';
                const percentage = alloc && alloc.weeklyHours > 0 ? Math.round((alloc.studied / (alloc.weeklyHours * 3600)) * 100) : 0;
                
                // Check if overdue
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const isOverdue = !todo.ritual && todo.dueDate && new Date(todo.dueDate + 'T00:00:00') < today && !todo.completed && !todo.notDone;
                
                // Calculate due date badge with time
                let dueDateBadge = '';
                if (todo.dueDate) {
                    const dueDate = new Date(todo.dueDate + 'T00:00:00');
                    const diffDays = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));
                    
                    let badgeClass = 'due-ok';
                    let badgeText = todo.dueDate;
                    
                    if (diffDays < 0 && todo.notDone) {
                        // Marked ✕ — not "overdue", just a date that went by
                        badgeText = 'Was due ' + dueDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                    } else if (diffDays < 0) {
                        badgeClass = 'due-overdue';
                        badgeText = `Overdue (${Math.abs(diffDays)}d ago)`;
                    } else if (diffDays === 0) {
                        badgeClass = 'due-warning';
                        badgeText = 'Due Today';
                    } else if (diffDays <= 2) {
                        badgeClass = 'due-warning';
                        badgeText = `Due in ${diffDays}d`;
                    }
                    
                    // Add time if set
                    // Window (new) or the exact time older todos were saved with.
                    const timeStr = todo.dueTime ? ` · ⏰ ${todoFmtTime(todo.dueTime)}` : todo.dueWindow && window.DayParts ? ` · ${DayParts.label(todo.dueWindow)}` : '';
                    dueDateBadge = `<span class="due-date-badge ${badgeClass}">📅 ${badgeText}${timeStr}</span>`;
                    
                    // Add overdue badge
                    if (isOverdue) {
                        dueDateBadge += `<span class="overdue-badge">OVERDUE</span>`;
                    }
                } else if (todoLoggedOn(todo) === localDate()) {
                    // No date — it's on Today because it was logged today
                    dueDateBadge = `<span class="due-date-badge due-ok">📥 No date · logged today</span>`;
                }
                
                // Estimated vs Actual time
                let timeEstimateHtml = '';
                if (todo.estimatedMinutes) {
                    const actualMinutes = Math.round(todo.accumulatedSeconds / 60);
                    const diff = actualMinutes - todo.estimatedMinutes;
                    let estClass = '';
                    if (actualMinutes > 0) {
                        estClass = diff > 0 ? 'over' : 'under';
                    }
                    timeEstimateHtml = `
                        <div class="time-estimate ${estClass}">
                            Est: ${todo.estimatedMinutes}min | Actual: ${actualMinutes}min
                            ${diff !== 0 && actualMinutes > 0 ? `(${diff > 0 ? '+' : ''}${diff}min)` : ''}
                        </div>
                    `;
                }
                
                // Recurring badge
                let recurringBadge = '';
                if (todo.recurring) {
                    const recurringLabels = {
                        'daily': '🔄 Daily',
                        'weekly': '🔄 Weekly',
                        'weekdays': '🔄 Weekdays'
                    };
                    recurringBadge = `<span class="recurring-badge">${recurringLabels[todo.recurring]}</span>`;
                }
                
                // Category badge
                let categoryBadge = '';
                if (todo.category) {
                    const categoryIcon = getCategoryIcon(todo.category);
                    categoryBadge = `<span class="category-tag">${categoryIcon} ${taskEscape(todo.category)}</span>`;
                }
                
                // Todo progress percentage (based on subtasks)
                let progressHtml = '';
                if (todo.subtasks && todo.subtasks.length > 0) {
                    const completed = todo.subtasks.filter(st => st.completed).length;
                    const percent = Math.round((completed / todo.subtasks.length) * 100);
                    progressHtml = `
                        <div class="todo-progress-bar">
                            <div class="todo-progress-fill" style="width: ${percent}%;"></div>
                        </div>
                    `;
                }
                
                // Subtasks HTML
                let subtasksHtml = '';
                if (todo.subtasks && todo.subtasks.length > 0) {
                    const completedSubtasks = todo.subtasks.filter(st => st.completed).length;
                    subtasksHtml = `
                        <div class="subtasks-container">
                            <div style="font-size: 11px; color: var(--text-tertiary); margin-bottom: 4px;">
                                Subtasks: ${completedSubtasks}/${todo.subtasks.length}
                            </div>
                            ${todo.subtasks.map((st, idx) => `
                                <div class="subtask-item">
                                    <input type="checkbox" 
                                           class="subtask-checkbox" 
                                           ${st.completed ? 'checked' : ''}
                                           onchange="toggleSubtask(${todo.id}, ${idx})">
                                    <span class="subtask-text ${st.completed ? 'completed' : ''}">${taskEscape(st.text)}</span>
                                    <button class="subtask-delete" onclick="deleteSubtask(${todo.id}, ${idx})">✕</button>
                                </div>
                            `).join('')}
                        </div>
                    `;
                }
                
                // Resource links
                let linksHtml = '';
                if (todo.links && todo.links.length > 0) {
                    linksHtml = `
                        <div class="todo-links">
                            ${todo.links.map((link, idx) => `
                                <a href="${taskEscape(safeTaskUrl(link.url)||'#')}" target="_blank" rel="noopener noreferrer" class="todo-link" title="${taskEscape(link.label)}">
                                    🔗 ${taskEscape(link.label)}
                                </a>
                                <button class="link-remove-btn" onclick="event.stopPropagation(); removeLink(${todo.id}, ${idx})" title="Remove link">✕</button>
                            `).join('')}
                        </div>
                    `;
                }
                
                // Focus todo indicator
                const isFocusTodo = todo.isFocusTodo;
                const focusIndicator = isFocusTodo ? '<span style="color: var(--accent-primary); margin-right: 4px;">🎯</span>' : '';
                const isBlocked = todo.dependsOn && !canCompleteTodo(todo);
                
                const isSelected = bulkMode && selectedTodos.has(todo.id);
                return `
                    <div class="todo-item priority-${normalizedTaskPriority(todo.priority).toLowerCase()} ${todo.completed ? 'completed' : ''} ${todo.notDone && !todo.completed ? 'not-done' : ''} ${isRunning ? 'running' : ''} ${isOverdue ? 'overdue' : ''} ${todo.pinned ? 'pinned' : ''} ${isBlocked ? 'blocked' : ''}" data-todo-id="${todo.id}" draggable="true" onclick="handleTodoRowClick(event, ${todo.id})" style="cursor: pointer; ${isSelected ? 'outline: 2px solid var(--accent-primary); background: rgba(91, 141, 239, 0.08);' : ''}">
                        <span class="todo-drag-handle" title="Drag to reorder">⋮⋮</span>
                        ${bulkMode ? `<input type="checkbox"
                               class="todo-checkbox"
                               ${isSelected ? 'checked' : ''}
                               onchange="toggleTodoSelection(${todo.id})">` : `<div class="todo-marks" role="group" aria-label="Done or not done">
                            <button type="button" class="todo-mark tick${todo.completed ? ' on' : ''}" ${isBlocked ? 'disabled title="Complete dependency first"' : 'title="Done"'} aria-label="Mark done" aria-pressed="${!!todo.completed}" onclick="setTodoDone(${todo.id}, true)">✓</button>
                            <button type="button" class="todo-mark cross${todo.notDone && !todo.completed ? ' on' : ''}" title="${todo.notDone && !todo.completed ? 'Clear the not-done mark' : 'Not done'}" aria-label="Mark not done" aria-pressed="${!!(todo.notDone && !todo.completed)}" onclick="setTodoDone(${todo.id}, false)">✕</button>
                        </div>`}
                        <div class="todo-content">
                            <div class="todo-text">${focusIndicator}${todo.pinned ? '📌 ' : ''}${taskEscape(todo.task)}</div>
                            <div class="todo-meta">
                                ${todo.ritual ? (todo.ritual.rid === '__zen'
                                    ? `<span class="subject-tag ritual-tag" title="✓ followed it · ✕ didn't — the same as the buttons in the Zen Garden">🌿 Zen</span>`
                                    : todo.ritual.rid === '__sleep'
                                    ? `<span class="subject-tag ritual-tag" title="✓ stayed under 7h · ✕ overslept — the same as the buttons in the Zen Garden">😴 Sleep</span>`
                                    : `<span class="subject-tag ritual-tag" title="From your Rituals — ticking it here ticks it there">🌿 Ritual</span>`)
                                  : todo.shopping ? `<span class="subject-tag ritual-tag" title="From your Shopping List — ticking it here marks it bought there">🛒 Shopping</span>`
                                  : `<span class="subject-tag tag-${taskEscape(todo.subject)}"
                                      onclick="startTimerWithCyclePicker(${todo.id})"
                                      title="Click to start timer">
                                    ${taskEscape(todo.subject)}
                                </span>`}
                                ${todo.notDone && !todo.completed ? `<span class="not-done-badge">✕ Not done${todo.notDoneDate && todo.notDoneDate !== localDate() ? ' · ' + new Date(todo.notDoneDate + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : ''}</span>` : ''}
                                ${categoryBadge}
                                ${recurringBadge}
                                ${dueDateBadge}
                                <span class="todo-time-info">⏱️ ${timeDisplay}</span>
                                ${alloc && alloc.weeklyHours > 0 ? `
                                    <span class="todo-time-info">
                                        ${hoursStudied}h / ${hoursTarget}h (${percentage}%)
                                    </span>
                                ` : ''}
                                ${todo.dependsOn ? `<span class="todo-dependency-badge">🔗 Blocked</span>` : ''}
                                ${todo.reminderHours ? `<span class="reminder-badge">⏰ ${todo.reminderHours}h reminder</span>` : ''}
                            </div>
                            ${progressHtml}
                            ${todo.progress !== undefined && todo.progress > 0 && todo.progress < 100 ? `
                                <div class="todo-progress-container">
                                    <div class="todo-progress-bar">
                                        <div class="todo-progress-fill" style="width: ${todo.progress}%"></div>
                                    </div>
                                    <div class="todo-progress-text">${todo.progress}% complete</div>
                                </div>
                            ` : ''}
                            ${timeEstimateHtml}
                            ${subtasksHtml}
                            ${linksHtml}
                        </div>
                        <div class="todo-actions">
                            <button class="todo-action-btn pin-btn ${todo.pinned ? 'active' : ''}" onclick="togglePinTodo(${todo.id})" title="${todo.pinned ? 'Unpin' : 'Pin to top'}">📌</button>
                            <button class="todo-action-btn" onclick="addSubtask(${todo.id})" title="Add Subtask">📋</button>
                            <button class="todo-action-btn" onclick="setAsFocusTodo(${todo.id})" title="Set as Focus" style="${isFocusTodo ? 'background: var(--accent-primary); color: white;' : ''}">🎯</button>
                            <button class="todo-action-btn" onclick="showDependencyPicker(${todo.id})" title="Set Dependency">🔗</button>
                            <button class="todo-action-btn" onclick="deleteTodo(${todo.id})" title="Delete">🗑️</button>
                        </div>
                    </div>
                `;
            }).join('');
            
            // Update tag filters
            updateTagFilters();
            
            // Update focus todo section
            updateFocusTodoSection();
        }
        
        // Subtask functions
        function addSubtask(todoId) {
            const text = prompt('Enter subtask:');
            if (!text || !text.trim()) return;
            
            const todo = todos.find(t => t.id === todoId);
            if (!todo) return;
            
            if (!todo.subtasks) todo.subtasks = [];
            todo.subtasks.push({ text: text.trim(), completed: false });
            
            renderTodos();
            saveTodosState();
            showToast('Subtask added', 'success');
        }
        
        function toggleSubtask(todoId, subtaskIdx) {
            const todo = todos.find(t => t.id === todoId);
            if (!todo || !todo.subtasks || !todo.subtasks[subtaskIdx]) return;
            
            todo.subtasks[subtaskIdx].completed = !todo.subtasks[subtaskIdx].completed;
            
            // Check if all subtasks completed
            const allCompleted = todo.subtasks.every(st => st.completed);
            if (allCompleted && todo.subtasks.length > 0) {
                showToast('All subtasks completed! 🎉', 'success');
            }
            
            renderTodos();
            saveTodosState();
        }
        
        function deleteSubtask(todoId, subtaskIdx) {
            const todo = todos.find(t => t.id === todoId);
            if (!todo || !todo.subtasks) return;
            
            todo.subtasks.splice(subtaskIdx, 1);
            renderTodos();
            saveTodosState();
        }
        
        // Focus Todo functions
        function setAsFocusTodo(todoId) {
            const todo = todos.find(t => t.id === todoId);
            const wasFocus = todo && todo.isFocusTodo;

            // Clear previous focus todo
            todos.forEach(t => t.isFocusTodo = false);

            if (todo) {
                todo.isFocusTodo = !wasFocus;
                showToast(todo.isFocusTodo ? 'Set as today\'s main focus!' : 'Removed from focus', 'success');
            }

            renderTodos();
            saveTodosState();
            updateFocusTodoSection();
        }
        
        function updateFocusTodoSection() {
            const focusTodo = todos.find(t => t.isFocusTodo && !t.completed);
            const section = document.getElementById('focusTodoSection');
            
            if (focusTodo && section) {
                section.style.display = 'block';
                document.getElementById('focusTodoTask').textContent = focusTodo.task;
                const subjectEl = document.getElementById('focusTodoSubject');
                subjectEl.textContent = focusTodo.subject;
                subjectEl.className = `subject-tag tag-${focusTodo.subject}`;
                
                // Store the focus todo ID for timer start
                section.dataset.todoId = focusTodo.id;
            } else if (section) {
                section.style.display = 'none';
            }
        }
        
        function startFocusTodoTimer() {
            const section = document.getElementById('focusTodoSection');
            if (section && section.dataset.todoId) {
                startTimer(parseInt(section.dataset.todoId));
            }
        }
        
        function clearFocusTodo() {
            todos.forEach(t => t.isFocusTodo = false);
            saveTodosState();
            renderTodos();
            updateFocusTodoSection();
            showToast('Focus todo cleared', 'info');
        }

        function renderAllocation() {
            const listEl = document.getElementById('allocationList');
            if (!listEl) return; // Guard against null
            
            const subjects = Object.keys(allocation);
            
            listEl.innerHTML = subjects.map(subject => {
                const data = allocation[subject];
                const hoursStudied = (data.studied / 3600).toFixed(1);
                const hoursTarget = data.weeklyHours.toFixed(1);
                const percentage = data.weeklyHours > 0 ? Math.min(100, Math.round((data.studied / (data.weeklyHours * 3600)) * 100)) : 0;
                
                return `
                    <div class="allocation-item">
                        <div class="allocation-header">
                            <span class="allocation-subject">${subject}</span>
                            <span class="allocation-stats">
                                ${hoursStudied}h / ${hoursTarget}h
                                <span class="allocation-percentage">${percentage}%</span>
                            </span>
                        </div>
                        <div class="allocation-bar">
                            <div class="allocation-bar-fill" style="width: ${percentage}%"></div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        // ==================== TIMER FUNCTIONS ====================
        
        function startTimer(id) {
            // If a different timer is running, stop it first
            if (activeTimerId && activeTimerId !== id) {
                stopTimer();
            }
            
            // If this timer is already running, do nothing (let pause/resume handle it)
            if (activeTimerId === id) {
                return;
            }
            
            const todo = todos.find(t => t.id === id);
            if (!todo || todo.completed) return;
            
            activeTimerId = id;
            isPaused = false;
            todo.lastStartTime = Date.now();
            
            // Save timer state to localStorage for persistence
            localStorage.setItem('activeTimer', JSON.stringify({
                todoId: id,
                startTimestamp: todo.lastStartTime,
                isPaused: false
            }));
            
            // Update current task status in header
            const taskStatusEl = document.getElementById('currentTaskStatus');
            if (taskStatusEl) {
                taskStatusEl.textContent = `📌 ${todo.subject}: ${todo.task}`;
                taskStatusEl.style.color = '#4caf50'; // Green for active
            }
            
            // Show active timer card
            const card = document.getElementById('activeTimerCard');
            if (card) {
                card.style.display = 'block';
                
                const subjectEl = document.getElementById('activeTimerSubject');
                const taskEl = document.getElementById('activeTimerTask');
                const pauseBtn = document.getElementById('pauseBtn');
                const resumeBtn = document.getElementById('resumeBtn');
                
                if (subjectEl) subjectEl.textContent = todo.subject;
                if (taskEl) taskEl.textContent = todo.task;
                if (pauseBtn) pauseBtn.style.display = 'inline-flex';
                if (resumeBtn) resumeBtn.style.display = 'none';
            }
            if (typeof updateLobdellContext === 'function') updateLobdellContext();

            // Start interval
            startTimerInterval();
            
            // Smart features: Start study session tracking
            startStudySession();
            
            hapticFeedback('light');
            renderTodos();
            saveTodosState();
            showToast(`Timer started for ${todo.subject}`, 'info');
        }

        function startTimerInterval() {
            if (timerInterval) clearInterval(timerInterval);
            timerInterval = setInterval(() => {
                if (!isPaused && activeTimerId) {
                    const todo = todos.find(t => t.id === activeTimerId);
                    if (todo && todo.lastStartTime) {
                        const elapsed = Math.ceil((Date.now() - todo.lastStartTime) / 1000);
                        const totalSeconds = (todo.accumulatedSeconds || 0) + elapsed;
                        const timerEl = document.getElementById('activeTimerTime');
                        if (timerEl) timerEl.textContent = formatTime(totalSeconds);
                    }
                }
                const overlay = document.getElementById('focusOverlay');
                if (overlay && overlay.classList.contains('active') && typeof fmRenderState === 'function') {
                    fmRenderState();
                }
            }, 200);
        }

        function pauseTimer() {
            if (!activeTimerId || isPaused) return;
            const todo = todos.find(t => t.id === activeTimerId);
            if (!todo) return;
            const elapsed = Math.floor((Date.now() - todo.lastStartTime) / 1000);
            todo.accumulatedSeconds += elapsed;
            todo.lastStartTime = null;
            isPaused = true;
            // Visual update first
            const pauseBtn = document.getElementById('pauseBtn');
            const resumeBtn = document.getElementById('resumeBtn');
            if (pauseBtn) pauseBtn.style.display = 'none';
            if (resumeBtn) resumeBtn.style.display = 'inline-flex';
            if (typeof fmRenderState === 'function') fmRenderState();
            // Heavy work deferred
            setTimeout(() => {
                localStorage.setItem('activeTimer', JSON.stringify({ todoId: activeTimerId, startTimestamp: Date.now(), isPaused: true }));
                const taskStatusEl = document.getElementById('currentTaskStatus');
                if (taskStatusEl) { taskStatusEl.textContent = `⏸ PAUSED: ${todo.subject}: ${todo.task}`; taskStatusEl.style.color = '#ff9800'; }
                saveTodosState();
            }, 0);
        }

        function resumeTimer() {
            if (!activeTimerId || !isPaused) return;
            const todo = todos.find(t => t.id === activeTimerId);
            if (!todo) return;
            isPaused = false;
            todo.lastStartTime = Date.now();
            // Visual update first
            const pauseBtn2 = document.getElementById('pauseBtn');
            const resumeBtn2 = document.getElementById('resumeBtn');
            if (pauseBtn2) pauseBtn2.style.display = 'inline-flex';
            if (resumeBtn2) resumeBtn2.style.display = 'none';
            if (typeof fmRenderState === 'function') fmRenderState();
            // Force immediate display tick so timer doesn't lag a full second
            const timerEl = document.getElementById('activeTimerTime');
            if (timerEl) timerEl.textContent = formatTime(todo.accumulatedSeconds || 0);
            // Restart interval + heavy work deferred
            startTimerInterval();
            setTimeout(() => {
                localStorage.setItem('activeTimer', JSON.stringify({ todoId: activeTimerId, startTimestamp: todo.lastStartTime, isPaused: false }));
                const taskStatusEl = document.getElementById('currentTaskStatus');
                if (taskStatusEl) { taskStatusEl.textContent = `📌 ${todo.subject}: ${todo.task}`; taskStatusEl.style.color = '#4caf50'; }
                saveTodosState();
            }, 0);
        }

        function stopTimer() {
            if (!activeTimerId) return;
            
            const todo = todos.find(t => t.id === activeTimerId);
            if (!todo) return;
            
            // Save final time
            if (todo.lastStartTime && !isPaused) {
                const elapsed = Math.floor((Date.now() - todo.lastStartTime) / 1000);
                todo.accumulatedSeconds += elapsed;
            }
            todo.lastStartTime = null;
            
            // PART 1: Minimum session warning (under 5 minutes)
            const totalSeconds = todo.accumulatedSeconds;
            if (totalSeconds < 300 && totalSeconds > 0) {
                const _mins = Math.floor(totalSeconds / 60);
                const _secs = totalSeconds % 60;
                const _todoId = todo.id;
                const _modal = document.createElement('div');
                _modal.className = 'auth-modal active';
                _modal.id = 'shortTaskModal';
                _modal.innerHTML = `<div class="auth-modal-content" style="max-width:400px;"><div class="min-session-warning"><h3>⚠️ Short Session</h3><p>Task timer was only ${_mins}m ${_secs}s.</p><p style="margin-top:10px;font-size:14px;opacity:0.7;">Sessions under 5 minutes may not be as effective.</p></div><div style="display:flex;gap:12px;margin-top:20px;"><button class="btn btn-secondary" style="flex:1;" id="shortTaskKeep">Keep Going</button><button class="btn btn-primary" style="flex:1;" id="shortTaskStop">Stop Anyway</button></div></div>`;
                document.body.appendChild(_modal);
                _modal.querySelector('#shortTaskKeep').onclick = () => { _modal.remove(); const t = todos.find(x => x.id === _todoId); if (t) { t.lastStartTime = Date.now(); saveTodos(); } };
                _modal.querySelector('#shortTaskStop').onclick = () => { _modal.remove(); const t = todos.find(x => x.id === _todoId); if (t) finalizeStopTimer(t, totalSeconds); };
                return;
            }
            
            // PART 1: Show session notes modal for sessions > 5 minutes
            if (totalSeconds >= 300) {
                showSessionNotesModal(todo, totalSeconds);
                return; // Will call finalizeStopTimer after modal closes
            }
            
            // For short sessions, finalize immediately
            finalizeStopTimer(todo, totalSeconds);
        }
        
        // Session notes modal
        function showSessionNotesModal(todo, totalSeconds) {
            const modal = document.createElement('div');
            modal.className = 'session-notes-modal';
            modal.id = 'sessionNotesModal';
            const minutes = Math.floor(totalSeconds / 60);
            const hours = (totalSeconds / 3600).toFixed(2);
            
            modal.innerHTML = `
                <div class="session-notes-content">
                    <h3 class="session-notes-title">📝 Session Complete!</h3>
                    <div class="session-notes-stats">
                        <div class="session-stat">
                            <div class="session-stat-value">${minutes}</div>
                            <div class="session-stat-label">Minutes</div>
                        </div>
                        <div class="session-stat">
                            <div class="session-stat-value">${taskEscape(todo.subject)}</div>
                            <div class="session-stat-label">Subject</div>
                        </div>
                    </div>
                    <label style="display:block;margin-bottom:8px;font-size:14px;color:var(--text-secondary);">What did you accomplish?</label>
                    <textarea class="session-notes-textarea" id="sessionNotesInput" placeholder="e.g., Completed chapter 3, practiced 10 problems..."></textarea>
                    <div class="session-rating">
                        <span class="session-rating-label">Focus quality:</span>
                        <div class="rating-stars" id="ratingStars">
                            ${[1,2,3,4,5].map(i => `<span class="rating-star inactive" data-rating="${i}" onclick="setSessionRating(${i})">★</span>`).join('')}
                        </div>
                    </div>
                    <div class="session-notes-actions">
                        <button class="btn btn-secondary" onclick="skipSessionNotes()">Skip</button>
                        <button class="btn btn-primary" onclick="saveSessionNotes()">Save & Finish</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
            
            // Store references for the modal
            modal.dataset.todoId = todo.id;
            modal.dataset.totalSeconds = totalSeconds;
        }
        
        let currentSessionRating = 0;
        function setSessionRating(rating) {
            currentSessionRating = rating;
            document.querySelectorAll('#ratingStars .rating-star').forEach((star, idx) => {
                star.classList.toggle('active', idx < rating);
                star.classList.toggle('inactive', idx >= rating);
            });
        }
        
        function saveSessionNotes() {
            const modal = document.getElementById('sessionNotesModal');
            const notes = document.getElementById('sessionNotesInput')?.value || '';
            const todoId = parseInt(modal.dataset.todoId);
            const totalSeconds = parseInt(modal.dataset.totalSeconds);
            const todo = todos.find(t => t.id === todoId);
            
            if (todo) {
                // Save session note
                if (!todo.sessionNotes) todo.sessionNotes = [];
                todo.sessionNotes.push({
                    text: notes,
                    rating: currentSessionRating,
                    duration: totalSeconds,
                    timestamp: localDate() + 'T' + new Date().toTimeString().slice(0,8)
                });
            }
            
            modal.remove();
            currentSessionRating = 0;
            finalizeStopTimer(todo, totalSeconds);
        }
        
        function skipSessionNotes() {
            const modal = document.getElementById('sessionNotesModal');
            const todoId = parseInt(modal.dataset.todoId);
            const totalSeconds = parseInt(modal.dataset.totalSeconds);
            const todo = todos.find(t => t.id === todoId);
            modal.remove();
            currentSessionRating = 0;
            finalizeStopTimer(todo, totalSeconds);
        }
        
        function finalizeStopTimer(todo, totalSeconds) {
            // Commit stats to allocation
            if (totalSeconds > 0) {
                commitStats(todo.subject, totalSeconds);
                todo.accumulatedSeconds = 0; // Reset after committing
                
                // Part 3: Add to timer history
                addToTimerHistory(todo.subject, todo.task, totalSeconds);
                
                // Part 2: Record productive hour
                recordStudyHour();
            }
            
            // Reset current task status to NOT WORKING
            const taskStatusEl = document.getElementById('currentTaskStatus');
            if (taskStatusEl) {
                taskStatusEl.textContent = 'NOT WORKING';
                taskStatusEl.style.color = '#64b5f6'; // Blue for not working
            }
            
            // Hide active timer card
            const timerCard = document.getElementById('activeTimerCard'); // [FIX 9] Null-safe
            if (timerCard) timerCard.style.display = 'none';
            if (typeof updateLobdellContext === 'function') updateLobdellContext();
            
            // Clear interval
            if (timerInterval) {
                clearInterval(timerInterval);
                timerInterval = null;
            }
            
            activeTimerId = null;
            isPaused = false;
            
            // Clear timer persistence
            localStorage.removeItem('activeTimer');
            
            // Smart features: End study session tracking
            endStudySession();
            
            // Update Part 1 features
            updateDailyGoalProgress();
            renderStreakHeatmap();
            
            // Update Part 3 features
            renderMilestones();
            updatePomodoroStats();
            
            // Update Part 7 features
            if (typeof updateWeeklyGoalsDisplay === 'function') {
                updateWeeklyGoalsDisplay();
            }
            
            renderTodos();
            renderAllocation();
            updateTopStats();
            saveTodosState();
            // [FIX] Update v8 dashboard stats chip after session ends
            if (typeof v8Render === 'function') setTimeout(v8Render, 100);
            hapticFeedback('medium');
            showToast('Timer stopped and time saved', 'success');

            // If in focus mode, exit and go to todos
            if (focusMode) {
                toggleFocusMode();
                if (typeof v8GoTo === 'function') {
                    v8GoTo('plan');
                }
            }
        }

        function restoreActiveTimers() {
            // Restore standard timer
            const savedTimer = localStorage.getItem('activeTimer');
            if (savedTimer) {
                try {
                    const timerData = JSON.parse(savedTimer);
                    const todo = todos.find(t => t.id === timerData.todoId);
                    
                    if (todo && !todo.completed) {
                        // BUG FIX #13: Restore paused state correctly
                        const wasPaused = timerData.isPaused || false;
                        
                        // Calculate elapsed time since timer started (only if not paused)
                        if (!wasPaused) {
                            const elapsedMs = Date.now() - timerData.startTimestamp;
                            const elapsedSeconds = Math.floor(elapsedMs / 1000);
                            todo.accumulatedSeconds = (todo.accumulatedSeconds || 0) + elapsedSeconds;
                        }
                        
                        // Restore timer state
                        activeTimerId = timerData.todoId;
                        isPaused = wasPaused;
                        // [FIX 24] Only set lastStartTime if timer is actively running
                        todo.lastStartTime = wasPaused ? null : Date.now();
                        
                        // Update localStorage
                        localStorage.setItem('activeTimer', JSON.stringify({
                            todoId: timerData.todoId,
                            startTimestamp: todo.lastStartTime,
                            isPaused: isPaused
                        }));
                        
                        // Update current task status in header
                        const taskStatusEl = document.getElementById('currentTaskStatus');
                        if (taskStatusEl) {
                            if (isPaused) {
                                taskStatusEl.textContent = `⏸️ PAUSED: ${todo.subject}`;
                                taskStatusEl.style.color = '#ff9800'; // Orange for paused
                            } else {
                                taskStatusEl.textContent = `📌 ${todo.subject}: ${todo.task}`;
                                taskStatusEl.style.color = '#4caf50'; // Green for active
                            }
                        }
                        
                        // Show active timer card
                        const card = document.getElementById('activeTimerCard');
                        if (card) {
                            card.style.display = 'block';
                            const subjectEl = document.getElementById('activeTimerSubject');
                            const taskEl = document.getElementById('activeTimerTask');
                            if (subjectEl) subjectEl.textContent = todo.subject;
                            if (taskEl) taskEl.textContent = todo.task;
                            
                            // BUG FIX: Show correct buttons based on paused state
                            const pauseBtn = card.querySelector('[onclick="pauseTimer()"]');
                            const resumeBtn = card.querySelector('[onclick="resumeTimer()"]');
                            if (pauseBtn) pauseBtn.style.display = isPaused ? 'none' : 'inline-block';
                            if (resumeBtn) resumeBtn.style.display = isPaused ? 'inline-block' : 'none';
                        }
                        
                        // Start the interval only if not paused
                        if (!isPaused) {
                            startTimerInterval();
                        }
                        renderTodos();
                        saveTodosState();
                        showToast(isPaused ? 'Timer restored (paused)' : 'Timer restored', 'info');
                    } else {
                        // Todo not found or completed, clear saved timer
                        localStorage.removeItem('activeTimer');
                    }
                } catch (e) {
                    console.error('Error restoring timer:', e);
                    localStorage.removeItem('activeTimer');
                }
            }
            
            // Restore Lobdell timer
            // [FIX] loadLobdellState now handles elapsed-time math and clears expired state.
            // Just restart the interval if state says running and not paused.
            if (lobdellState.isRunning && !lobdellState.isPaused) {
                startLobdellInterval();
                updateLobdellUI();
                updateLobdellControls();
                updateLobdellStepIndicators();
            } else if (lobdellState.isRunning && lobdellState.isPaused) {
                updateLobdellUI();
                updateLobdellControls();
                updateLobdellStepIndicators();
            }
        }

        function commitStats(subject, durationSeconds) {
            if (allocation[subject]) {
                allocation[subject].studied += durationSeconds;
                todayStats.studied += durationSeconds; // BUG FIX: Store seconds, not hours
                
                // Update streak when study happens
                updateStreak();
                
                // Add to analytics
                addSession(subject, durationSeconds);
                
                // Save to localStorage
                saveTodosState();

                // Refresh dashboard cards immediately
                if (typeof window.v8RenderProgress === 'function') window.v8RenderProgress();
            }
        }

        function updateTopStats() {
            // Update dashboard stats with null checks
            const hoursEl = document.getElementById('statHoursToday');
            const tasksEl = document.getElementById('statTasksDone');
            const streakEl = document.getElementById('statStreak');
            const progressEl = document.getElementById('statProgress');
            
            // Show progress towards daily goal for streak
            const studiedHours = (todayStats.studied / 3600).toFixed(1); // BUG FIX: Already in seconds
            const dailyGoalHours = getTodayGoal();
            const goalMet = todayStats.studied >= (getTodayGoal() * 3600); // BUG FIX: Compare seconds to seconds
            const goalIndicator = goalMet ? ' ✓' : ` / ${dailyGoalHours}h`;
            
            if (hoursEl) hoursEl.textContent = studiedHours + 'h' + goalIndicator;
            if (tasksEl) tasksEl.textContent = todayStats.tasksDone;
            if (streakEl) streakEl.textContent = studyStreak.current + (studyStreak.current === 1 ? ' day' : ' days');
            
            // Calculate week progress
            let totalStudied = 0;
            let totalTarget = 0;
            Object.keys(allocation).forEach(subject => {
                    totalStudied += allocation[subject].studied;
                    totalTarget += allocation[subject].weeklyHours * 3600;
            });
            const weekProgress = totalTarget > 0 ? Math.round((totalStudied / totalTarget) * 100) : 0;
            if (progressEl) progressEl.textContent = weekProgress + '%';
        }

        function updateStreak() {
            const today = new Date().toDateString();
            
            // Only update streak if daily goal is met
            const dailyGoalSeconds = getTodayGoal() * 3600; // Convert hours to seconds
            const dailyGoalMet = todayStats.studied >= dailyGoalSeconds;
            
            if (dailyGoalMet) {
                if (studyStreak.lastStudyDate !== today) {
                    const yesterday = new Date();
                    yesterday.setDate(yesterday.getDate() - 1);
                    const yesterdayStr = yesterday.toDateString();
                    
                    if (studyStreak.lastStudyDate === yesterdayStr) {
                        // Consecutive day!
                        studyStreak.current++;
                    } else if (studyStreak.lastStudyDate === null || studyStreak.lastStudyDate === today) {
                        // First day or same day
                        studyStreak.current = 1;
                    } else {
                        // Streak broken, start over
                        studyStreak.current = 1;
                    }
                    
                    studyStreak.lastStudyDate = today;
                    
                    // Update longest streak
                    if (studyStreak.current > studyStreak.longest) {
                        studyStreak.longest = studyStreak.current;
                    }
                    
                    saveTodosState(); // Save streak data
                }
            }
            
            updateTopStats();
        }

        function calculateStreakOnLoad() {
            // Recalculate current streak based on daily history and daily goal
            const dailyGoalHours = getTodayGoal();
            let streak = 0;
            const today = new Date();
            
            // Count consecutive days from today backwards where daily goal was met
            for (let i = 0; i < 365; i++) { // Check up to 1 year back
                const date = new Date(today);
                date.setDate(date.getDate() - i);
                const dateStr = localDate(date);
                const dayData = dailyHistory.find(d => d.date === dateStr);
                
                if (dayData && dayData.hours >= dailyGoalHours) {
                    streak++;
                } else if (i > 0) {
                    // Past day didn't meet goal, streak ends
                    break;
                } else {
                    // Today hasn't met goal yet, but don't break streak
                    // Check if yesterday met the goal
                    const yesterday = new Date(today);
                    yesterday.setDate(yesterday.getDate() - 1);
                    const yesterdayStr = localDate(yesterday);
                    const yesterdayData = dailyHistory.find(d => d.date === yesterdayStr);
                    
                    if (!yesterdayData || yesterdayData.hours < dailyGoalHours) {
                        // Yesterday also didn't meet goal, streak is 0
                        streak = 0;
                        break;
                    }
                }
            }
            
            // Update studyStreak with recalculated value
            studyStreak.current = streak;
            
            // Update last study date if we have a streak
            if (streak > 0) {
                const lastStreakDay = new Date(today);
                const todayStr = today; // already a localDate() string
                const todayData = dailyHistory.find(d => d.date === todayStr);
                
                if (!todayData || todayData.hours < dailyGoalHours) {
                    // Today doesn't count, use yesterday
                    lastStreakDay.setDate(lastStreakDay.getDate() - 1);
                }
                studyStreak.lastStudyDate = lastStreakDay.toDateString();
            } else {
                studyStreak.lastStudyDate = null;
            }
            
            // Update longest if current is higher
            if (studyStreak.current > studyStreak.longest) {
                studyStreak.longest = studyStreak.current;
            }
            
            saveTodosState(); // Save the recalculated streak
        }

        function formatTime(seconds) {
            const h = Math.floor(seconds / 3600);
            const m = Math.floor((seconds % 3600) / 60);
            const s = seconds % 60;
            
            if (h > 0) {
                return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
            }
            return `${m}:${s.toString().padStart(2, '0')}`;
        }

        // ==================== TODOS STATE PERSISTENCE ====================
        
        function loadTodosState() {
            const saved = localStorage.getItem('todosState_v4');
            if (saved) {
                try {
                    const data = JSON.parse(saved);
                    todos = data.todos || [];
                    ritualDismissed = data.ritualDismissed || {};
                    { const keep = ritualToday(); Object.keys(ritualDismissed).forEach(k => { if (k.slice(0, 10) < keep) delete ritualDismissed[k]; }); }
                    shoppingDismissed = data.shoppingDismissed || {};
                    // An item that's gone (bought and cleared, or deleted) has nothing left to dismiss
                    { const live = new Set(shopItems().map(it => it.id)); Object.keys(shoppingDismissed).forEach(id => { if (!live.has(id)) delete shoppingDismissed[id]; }); }
                    budgetDismissed = data.budgetDismissed || {};
                    // Dismissals for occurrences more than two weeks old have nothing left to hide
                    { const old = budgetShift(-14); Object.keys(budgetDismissed).forEach(k => { const d = k.split(':').pop(); if (d.length >= 7 && d < old.slice(0, d.length)) delete budgetDismissed[k]; }); }
                    Object.keys(data.allocation || {}).forEach(subject => {
                        if (allocation[subject]) {
                            allocation[subject].studied = data.allocation[subject].studied || 0;
                        }
                    });
                    todayStats = data.todayStats || { studied: 0, tasksDone: 0, date: new Date().toDateString() };
                    studyStreak = data.studyStreak || { current: 0, lastStudyDate: null, longest: 0 };
                    
                    // Reset today stats if it's a new day
                    if (todayStats.date !== new Date().toDateString()) {
                        todayStats = { studied: 0, tasksDone: 0, date: new Date().toDateString() };
                    }
                    
                    // Calculate streak on load
                    calculateStreakOnLoad();
                } catch (e) {
                    console.error('Failed to load todos state:', e);
                }
            }
        }

        function saveTodosState() {
            ritualPushStatuses();      // a ✓ / ✕ on a ritual todo goes back to the Rituals tracker first
            shoppingPushStatuses();    // a ✓ / ✕ on a shopping todo goes back to the Shopping List first
            budgetPushStatuses();      // a ✓ on a planned payment marks it paid in Budget
            const data = {
                ritualDismissed,
                shoppingDismissed,
                budgetDismissed,
                todos,
                allocation: Object.fromEntries(
                    Object.entries(allocation).map(([k, v]) => [k, { studied: v.studied }])
                ),
                todayStats,
                studyStreak,
                activeTimerId,
                isPaused
            };
            localStorage.setItem('todosState_v4', JSON.stringify(data));
        }

        // ==================== RITUALS → TODOS ====================
        // Every ritual due today shows up here as a todo (under "Other"), one per time slot.
        // The Rituals tracker stays the source of truth: ticking one here ticks it there, and
        // ticking it there ticks it here. They only live for their own day — tomorrow's set
        // replaces them — and deleting one here just hides it from this list.
        let ritualDismissed = {};        // 'YYYY-MM-DD|ritualId|slot' → true: removed here, don't bring it back
        // Always opens on Study — Other/Shopping fill up with bridged items and shouldn't
        // become the default just because that's what was open last time the app was closed.
        // (Switching tabs during a session still works exactly like before.)
        let todoKind = 'all';          // 'study' | 'other' | 'shopping' | 'all'

        // Rituals count the hours after midnight as the night before (they end at 4 am) — same here
        function ritualToday() {
            const d = new Date();
            if (d.getHours() * 60 + d.getMinutes() < 240) d.setDate(d.getDate() - 1);
            return localDate(d);
        }
        function ritKey(date, rid, slot) { return date + '|' + rid + '|' + slot; }
        // A stable number per ritual-slot-day: todo ids are numbers elsewhere in this app
        function ritNumericId(key) {
            let h = 5381;
            for (let i = 0; i < key.length; i++) h = ((h * 33) ^ key.charCodeAt(i)) >>> 0;
            return 9000000000000 + h;
        }
        function ritualsData() {
            try { const d = JSON.parse(localStorage.getItem('rituals_v1')); return d && Array.isArray(d.routines) ? d : null; }
            catch (_) { return null; }
        }
        function ritualDueOn(r, date) {
            if (r.paused || (r.created && date < r.created)) return false;
            const sc = r.schedule || {};
            const at = str => { const p = str.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); };
            if (sc.type === 'every') {
                const n = Math.round((at(date) - at(sc.start || r.created || date)) / 86400000);
                return n >= 0 && n % Math.max(1, sc.every || 1) === 0;
            }
            return (sc.days || []).indexOf(at(date).getDay()) !== -1;
        }
        function ritEsc(t) { return String(t == null ? '' : t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }
        function ritTitle(r) { return `${r.emoji || '🌿'} ${ritEsc(r.name)}`; }
        function ritWindow(id) { return id && window.DayParts && DayParts.get(id) ? id : null; }

        // ---- the Zen Garden's own daily todo: ✓ = followed it, ✕ = didn't ----
        // Same idea as a ritual (rid '__zen'), but it reads and writes the Zen Garden record,
        // and its day is the calendar day, exactly as the Zen Garden counts it.
        const ZEN_RID = '__zen';
        function zenData() {
            try { const d = JSON.parse(localStorage.getItem('zen_garden_data')); if (d && d.days) return d; } catch (_) {}
            return null;
        }
        function zenEntry(day) {
            const d = zenData(); if (!d) return {};
            return d.days[day] ? { s: 'done' } : (d.skipped && d.skipped[day]) ? { s: 'miss' } : {};
        }
        function writeZenStatus(day, status) {
            const d = zenData() || { days: {}, skipped: {}, journal: {}, startDate: day };
            d.skipped = d.skipped || {};
            if (status === 'done') { d.days[day] = true; delete d.skipped[day]; }
            else if (status === 'miss') { d.skipped[day] = true; delete d.days[day]; }
            else { delete d.days[day]; delete d.skipped[day]; }
            localStorage.setItem('zen_garden_data', JSON.stringify(d));
        }
        // ---- Same idea, for the Zen Garden's Sleep ≤7h section (zen_sleep_data) ----
        const SLEEP_RID = '__sleep';
        function sleepData() {
            try { const d = JSON.parse(localStorage.getItem('zen_sleep_data')); if (d && d.days) return d; } catch (_) {}
            return null;
        }
        function sleepEntry(day) {
            const d = sleepData(); if (!d) return {};
            return d.days[day] ? { s: 'done' } : (d.skipped && d.skipped[day]) ? { s: 'miss' } : {};
        }
        function writeSleepStatus(day, status) {
            const d = sleepData() || { days: {}, skipped: {}, journal: {}, startDate: day };
            d.skipped = d.skipped || {};
            if (status === 'done') { d.days[day] = true; delete d.skipped[day]; }
            else if (status === 'miss') { d.skipped[day] = true; delete d.days[day]; }
            else { delete d.days[day]; delete d.skipped[day]; }
            localStorage.setItem('zen_sleep_data', JSON.stringify(d));
        }
        const ritDayOf = t => t.ritual && (t.ritual.rid === ZEN_RID || t.ritual.rid === SLEEP_RID) ? localDate() : ritualToday();
        // A ritual's entry in the Rituals record, or the Zen Garden's for the Zen/Sleep todo
        function ritEntry(day, rid, slot) {
            if (rid === ZEN_RID) return zenEntry(day);
            if (rid === SLEEP_RID) return sleepEntry(day);
            const R = ritualsData();
            return ((R && R.log && R.log[day]) || {})[rid + '|' + slot] || {};
        }

        // Write a ✓ / ✕ (or a clear) into the Rituals record — same shape the Rituals tracker uses
        function writeRitualStatus(day, rid, slot, status) {
            if (rid === ZEN_RID) { writeZenStatus(day, status); return; }
            if (rid === SLEEP_RID) { writeSleepStatus(day, status); return; }
            const R = ritualsData(); if (!R) return;
            R.log = R.log || {};
            const dk = R.log[day] || (R.log[day] = {});
            const k = rid + '|' + slot;
            const e = Object.assign({}, dk[k]);
            if (status === 'done' || status === 'miss') { e.s = status; e.at = Date.now(); delete e.items; }
            else if (e.s === 'done' || e.s === 'miss') { delete e.s; delete e.at; }     // cleared here → cleared there (a skip is left alone)
            if (!e.s && !e.note && !(e.items && e.items.length)) delete dk[k]; else dk[k] = e;
            if (!Object.keys(dk).length) delete R.log[day];
            localStorage.setItem('rituals_v1', JSON.stringify(R));
        }
        const ritStatusOf = t => t.completed ? 'done' : (t.notDone ? 'miss' : '');

        // Anything changed on a ritual todo since it was last matched → tell the Rituals tracker
        function ritualPushStatuses() {
            todos.forEach(t => {
                if (!t.ritual) return;
                const now = ritStatusOf(t);
                if (now === (t.ritual.synced || '')) return;
                writeRitualStatus(t.ritual.date, t.ritual.rid, t.ritual.slot, now);
                t.ritual.synced = now;
            });
        }

        // Bring today's rituals in, pull in ticks made in the Rituals tracker, drop what's stale.
        // Returns true if the todo list changed.
        function syncRitualTodos() {
            const R = ritualsData();
            const day = ritualToday();
            let changed = false;

            const want = new Map();
            if (R) R.routines.forEach(r => {
                if (!ritualDueOn(r, day)) return;
                const times = (r.times && r.times.length) ? r.times : [null];
                times.forEach((tm, i) => want.set(ritKey(day, r.id, i), { r, i, part: ritWindow(tm) }));
            });
            // The Zen Garden, every day (its day is the calendar date)
            const zday = localDate();
            if(localStorage.getItem('zen_garden_data') || todos.some(t=>t.ritual?.rid===ZEN_RID)) want.set(ritKey(zday, ZEN_RID, 0), { r: { id: ZEN_RID, name: 'Zen Garden — follow it today', emoji: '🌿' }, i: 0, part: null, zen: true });
            if(localStorage.getItem('zen_sleep_data') || todos.some(t=>t.ritual?.rid===SLEEP_RID)) want.set(ritKey(zday, SLEEP_RID, 0), { r: { id: SLEEP_RID, name: 'Sleep ≤7h — stayed under today', emoji: '😴' }, i: 0, part: null, zen: true });

            // 1) other days' ritual todos go; so do today's whose ritual is gone, paused or no longer due (unless already answered)
            const before = todos.length;
            todos = todos.filter(t => !t.ritual || (t.ritual.date === ritDayOf(t) && (want.has(t.ritual.key) || t.completed || t.notDone)));
            if (todos.length !== before) changed = true;

            // 2) add today's that aren't here yet
            want.forEach((w, key) => {
                if (ritualDismissed[key] || todos.some(t => t.ritual && t.ritual.key === key)) return;
                const wday = w.zen ? zday : day;
                const e = ritEntry(wday, w.r.id, w.i);
                const status = e.s === 'done' ? 'done' : e.s === 'miss' ? 'miss' : '';
                todos.unshift({
                    id: ritNumericId(key), task: ritTitle(w.r), subject: 'Other', kind: 'other', priority: 'Medium',
                    dueDate: wday, dueWindow: w.part, dueTime: null, estimatedMinutes: null, recurring: null, category: null,
                    completed: status === 'done', notDone: status === 'miss', notDoneDate: status === 'miss' ? wday : undefined,
                    archived: e.s === 'skip',
                    accumulatedSeconds: 0, lastStartTime: null, createdAt: new Date().toISOString(),
                    subtasks: [], sessionNotes: [], sessionRatings: [], isFocusTodo: false,
                    ritual: { key, rid: w.r.id, slot: w.i, date: wday, synced: status, skipped: e.s === 'skip' || undefined }
                });
                changed = true;
            });

            // 3) keep the ones already here in step with the Rituals tracker
            todos.forEach(t => {
                if (!t.ritual || t.ritual.date !== ritDayOf(t)) return;
                const w = want.get(t.ritual.key);
                if (w) {                                               // renamed / moved to another window there
                    const title = ritTitle(w.r);
                    if (t.task !== title) { t.task = title; changed = true; }
                    if (t.dueWindow !== w.part) { t.dueWindow = w.part; changed = true; }
                }
                const e = ritEntry(t.ritual.date, t.ritual.rid, t.ritual.slot);
                if (e.s === 'skip') {                                  // skipped there → out of the way here
                    if (!t.archived) { t.archived = true; t.ritual.skipped = true; changed = true; }
                    return;
                }
                if (t.ritual.skipped) { t.archived = false; delete t.ritual.skipped; changed = true; }
                const theirs = e.s === 'done' ? 'done' : e.s === 'miss' ? 'miss' : '';
                const synced = t.ritual.synced || '';
                if (ritStatusOf(t) !== synced) return;                 // changed here — ritualPushStatuses sends it
                if (theirs !== synced) {                               // changed there — take it
                    t.completed = theirs === 'done';
                    t.notDone = theirs === 'miss';
                    if (theirs === 'miss') t.notDoneDate = t.ritual.date; else delete t.notDoneDate;
                    t.ritual.synced = theirs;
                    changed = true;
                }
            });
            return changed;
        }

        // Runs on load, when you come back to the tab, when the Rituals record changes, and at midnight
        function refreshRitualTodos() {
            if (syncRitualTodos()) { saveTodosState(); renderTodos(); if (typeof updateTopStats === 'function') updateTopStats(); }
        }
        window.addEventListener('storage', e => { if (e.key === 'rituals_v1' || e.key === 'zen_garden_data' || e.key === 'zen_sleep_data') refreshRitualTodos(); });
        document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshRitualTodos(); });
        setInterval(() => { if (!document.hidden) refreshRitualTodos(); }, 60000);

        // ==================== SHOPPING LIST → TODOS ====================
        // Every item you're planning to buy (not wishlist, not bought yet) shows up here as its
        // own todo in a "Shopping" section. Unlike rituals this isn't a daily-recurring set — it's
        // a straight mirror: one todo per open item, kept in step for as long as the item exists.
        // Ticking it here marks the item bought there, and vice versa. A due date on the item (if
        // you gave it one) becomes the todo's due date, so it can go overdue like any other todo.
        const SHOP_KEY = 'shopping_list_v1';
        let shoppingDismissed = {};      // item id → true: removed here, the item itself is untouched
        function shopItems() {
            try { const d = JSON.parse(localStorage.getItem(SHOP_KEY)); return Array.isArray(d) ? d : []; } catch (_) { return []; }
        }
        function shopSave(items) { localStorage.setItem(SHOP_KEY, JSON.stringify(items)); }
        // A stable number per item — a different range from the ritual ids so they can't collide
        function shopNumericId(itemId) {
            let h = 5381; const s = 'shop:' + itemId;
            for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
            return 9500000000000 + h;
        }
        function shopTitle(it) { return '🛒 ' + ritEsc(it.text); }

        // Bring open shopping items in, pull in ticks made on the Shopping List, drop what's gone.
        function syncShoppingTodos() {
            const items = shopItems();
            let changed = false;

            const want = new Map();
            items.forEach(it => { if (it.kind !== 'wish' && !it.done) want.set(it.id, it); });

            // 1) todos whose item was bought, deleted, or moved to the wishlist go — unless you
            // already ticked it here and that tick hasn't been pushed back yet.
            const before = todos.length;
            todos = todos.filter(t => !t.shopping || want.has(t.shopping.id) || (t.completed && !t.shopping.synced));
            if (todos.length !== before) changed = true;

            // 2) add the ones that aren't here yet
            want.forEach((it, id) => {
                if (shoppingDismissed[id] || todos.some(t => t.shopping && t.shopping.id === id)) return;
                todos.unshift({
                    id: shopNumericId(id), task: shopTitle(it), subject: 'Other', kind: 'shopping', priority: 'Medium',
                    dueDate: it.date || null, dueWindow: null, dueTime: null, estimatedMinutes: null, recurring: null, category: null,
                    completed: false, notDone: false, archived: false,
                    accumulatedSeconds: 0, lastStartTime: null, createdAt: new Date().toISOString(),
                    subtasks: [], sessionNotes: [], sessionRatings: [], isFocusTodo: false,
                    shopping: { id, synced: false }
                });
                changed = true;
            });

            // 3) keep the ones already here in step with the Shopping List
            todos.forEach(t => {
                if (!t.shopping) return;
                const it = items.find(i => i.id === t.shopping.id);
                if (!it || it.kind === 'wish') return;                // gone or moved to wishlist — step 1 clears it once pushed
                const title = shopTitle(it);
                if (t.task !== title) { t.task = title; changed = true; }
                const dueDate = it.date || null;
                if (t.dueDate !== dueDate) { t.dueDate = dueDate; changed = true; }
                const theirs = !!it.done, synced = !!t.shopping.synced;
                if (!!t.completed !== synced) return;                  // changed here — shoppingPushStatuses sends it
                if (theirs !== synced) { t.completed = theirs; t.shopping.synced = theirs; changed = true; }
            });
            return changed;
        }

        // Anything ticked/unticked here since it was last matched → tell the Shopping List
        function shoppingPushStatuses() {
            let items = null;
            todos.forEach(t => {
                if (!t.shopping) return;
                const now = !!t.completed;
                if (now === !!t.shopping.synced) return;
                items = items || shopItems();
                const it = items.find(i => i.id === t.shopping.id);
                if (it) it.done = now;
                t.shopping.synced = now;
            });
            if (items) shopSave(items);
        }

        function refreshShoppingTodos() {
            if (syncShoppingTodos()) { saveTodosState(); renderTodos(); if (typeof updateTopStats === 'function') updateTopStats(); }
        }
        window.addEventListener('storage', e => { if (e.key === SHOP_KEY) refreshShoppingTodos(); });
        document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshShoppingTodos(); });
        setInterval(() => { if (!document.hidden) refreshShoppingTodos(); }, 60000);

        // ==================== BUDGET → TODOS ====================
        // Planned payments due within a week, and subscriptions renewing within 3 days,
        // show up in the Money tab. Ticking a planned payment marks it paid in Budget.
        // A subscription is charged on its own, so its todo ticks itself once that happens.
        const BUDGET_KEY = 'budget_v1';
        let budgetDismissed = {};        // occurrence key → true: removed here, Budget untouched
        function budgetData() { try { return JSON.parse(localStorage.getItem(BUDGET_KEY)) || null; } catch (_) { return null; } }
        function budgetNumericId(key) {
            let h = 5381; const s = 'budget:' + key;
            for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
            return 9600000000000 + h;
        }
        function budgetShift(days) { const d = new Date(); d.setDate(d.getDate() + days); return localDate(d); }
        function budgetMoney(n) { return '₹' + (Math.round(n * 100) / 100).toLocaleString('en-IN'); }
        function budgetSubDue(sub, ym) {
            const [y, m] = ym.split('-').map(Number), dim = new Date(y, m, 0).getDate();
            return ym + '-' + String(Math.min(sub.day, dim)).padStart(2, '0');
        }

        // Every Budget item that should be a todo right now, keyed by occurrence
        function budgetWanted() {
            const want = new Map(), b = budgetData();
            if (!b) return want;
            const today = localDate(), soon = budgetShift(7), subSoon = budgetShift(3), recent = budgetShift(-2);
            (b.plans || []).forEach(p => {
                const title = `${p.emoji || '📅'} ${p.name} · ${budgetMoney(p.amt)}`;
                if (!p.done && p.date <= soon) want.set(`plan:${p.id}:${p.date}`, { title, due: p.date, done: false, type: 'plan', planId: p.id, planDate: p.date });
                (p.history || []).forEach(h => {
                    if (!h.skipped && h.on >= recent) want.set(`plan:${p.id}:${h.date}`, { title, due: h.date, done: true, type: 'plan', planId: p.id, planDate: h.date });
                });
            });
            const ymNow = today.slice(0, 7), next = (() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + 1); return localDate(d).slice(0, 7); })();
            (b.subs || []).forEach(sub => {
                if (sub.paused) return;
                const title = `${sub.emoji || '🔁'} ${sub.name} renews · ${budgetMoney(sub.amt)}`;
                [ymNow, next].forEach(ym => {
                    if (ym < sub.startYM || (sub.every === 'year' && +ym.slice(5) !== +sub.startYM.slice(5))) return;
                    const due = budgetSubDue(sub, ym);
                    const paid = (b.expenses || []).find(e => e.subId === sub.id && e.subYM === ym);
                    if (paid && paid.date >= recent) want.set(`sub:${sub.id}:${ym}`, { title, due, done: true, type: 'sub' });
                    else if (!paid && !(sub.skip && sub.skip[ym]) && due >= today && due <= subSoon) want.set(`sub:${sub.id}:${ym}`, { title, due, done: false, type: 'sub' });
                });
            });
            return want;
        }

        function syncBudgetTodos() {
            const want = budgetWanted();
            let changed = false;

            // 1) drop todos Budget no longer wants, unless ticked here and not yet sent
            const before = todos.length;
            todos = todos.filter(t => !t.budget || want.has(t.budget.key) || (t.completed && !t.budget.synced));
            if (todos.length !== before) changed = true;

            // 2) add the ones that aren't here yet
            want.forEach((w, key) => {
                if (budgetDismissed[key] || todos.some(t => t.budget && t.budget.key === key)) return;
                todos.unshift({
                    id: budgetNumericId(key), task: w.title, subject: 'Other', kind: 'shopping', priority: 'Medium',
                    dueDate: w.due, dueWindow: null, dueTime: null, estimatedMinutes: null, recurring: null, category: null,
                    completed: w.done, notDone: false, archived: false,
                    accumulatedSeconds: 0, lastStartTime: null, createdAt: new Date().toISOString(),
                    subtasks: [], sessionNotes: [], sessionRatings: [], isFocusTodo: false,
                    budget: { key, type: w.type, planId: w.planId || null, planDate: w.planDate || null, synced: w.done }
                });
                changed = true;
            });

            // 3) keep existing ones in step: titles, dates, and ticks made in Budget
            todos.forEach(t => {
                if (!t.budget) return;
                const w = want.get(t.budget.key);
                if (!w) return;
                if (t.task !== w.title) { t.task = w.title; changed = true; }
                if (t.dueDate !== w.due) { t.dueDate = w.due; changed = true; }
                if (!!t.completed !== !!t.budget.synced) return;       // changed here, budgetPushStatuses sends it
                // A subscription you ticked early stays ticked; it only ever gets ticked from Budget's side
                if (w.done !== !!t.budget.synced && (w.done || t.budget.type === 'plan')) {
                    t.completed = w.done; t.budget.synced = w.done; changed = true;
                }
            });
            return changed;
        }

        // A planned payment ticked here is marked paid in Budget
        function budgetPushStatuses() {
            let b = null;
            todos.forEach(t => {
                if (!t.budget) return;
                const now = !!t.completed;
                if (now === !!t.budget.synced) return;
                if (now && t.budget.type === 'plan' && window.BudgetCore) {
                    b = b || budgetData();
                    const p = b && (b.plans || []).find(x => x.id === t.budget.planId);
                    if (p && !p.done && p.date === t.budget.planDate) window.BudgetCore.settlePlan(b, p.id, {});
                }
                t.budget.synced = now;
            });
            if (b) localStorage.setItem(BUDGET_KEY, JSON.stringify(b));
        }

        function refreshBudgetTodos() {
            if (syncBudgetTodos()) { saveTodosState(); renderTodos(); if (typeof updateTopStats === 'function') updateTopStats(); }
        }
        window.addEventListener('storage', e => { if (e.key === BUDGET_KEY) refreshBudgetTodos(); });
        document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshBudgetTodos(); });
        setInterval(() => { if (!document.hidden) refreshBudgetTodos(); }, 60000);

        function setTodoKind(k) {
            todoKind = k;               // lasts for this session only — see the comment where todoKind is declared
            // The add-form's list picker only offers Study/Other — Shopping todos are bridge-only,
            // so leave the picker alone when that tab (or All) is the one you're looking at.
            const f = document.getElementById('todoKind');
            if (f && (k === 'study' || k === 'other')) { f.value = k; const sj = document.getElementById('todoSubject'); if (sj) sj.disabled = k === 'other'; }
            renderTodos();
        }
        function renderTodoKinds() {
            const el = document.getElementById('todoKinds'); if (!el) return;
            const open = todos.filter(t => !t.archived && !t.completed);
            const n = { study: open.filter(t => t.kind !== 'other' && t.kind !== 'shopping').length,
                        other: open.filter(t => t.kind === 'other').length,
                        shopping: open.filter(t => t.kind === 'shopping').length };
            el.innerHTML = [['study', '📚 Study', n.study], ['other', '🌿 Other', n.other], ['shopping', '💰 Money', n.shopping],
                            ['all', 'All', n.study + n.other + n.shopping]].map(([k, label, c]) =>
                `<button type="button" role="tab" aria-selected="${todoKind === k}" class="${todoKind === k ? 'on' : ''}" onclick="setTodoKind('${k}')">${label}<small>${c}</small></button>`).join('');
        }

        // ==================== LOBDELL TIMER FUNCTIONS ====================
        
        function initializeLobdell() {
            loadLobdellState();
            updateLobdellUI();
        }

        function lobdellStart(customDuration, subject, quick = false) {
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
        }

        // [FIX 18] Debounced lobdell save to avoid writing localStorage every second
        let _lobdellSaveTimer = null;
        function debouncedSaveLobdell() {
            if (!_lobdellSaveTimer) {
                _lobdellSaveTimer = setTimeout(() => {
                    saveLobdellState();
                    _lobdellSaveTimer = null;
                }, 5000);
            }
        }

        function updateLobdellClock() {
            if (!lobdellState.isRunning || lobdellState.isPaused) return;
            lobdellState.timeRemaining = Math.max(0, Math.ceil((lobdellState.deadline - Date.now()) / 1000));
        }

        function logLobdellPhase() {
            if (lobdellState.linkedTodoId || activeTimerId || lobdellState.currentStep === 3) return;
            const elapsed = Math.max(0, Math.floor(lobdellState.totalTime - lobdellState.timeRemaining));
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
        }

        function lobdellNextStep() {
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
            lobdellState.timeRemaining = durations[step - 1];
            lobdellState.totalTime = durations[step - 1];
            lobdellState.stepStartTimestamp = lobdellState.isPaused ? null : Date.now();
            lobdellState.deadline = lobdellState.isPaused ? null : Date.now() + lobdellState.totalTime * 1000;
            updateLobdellStepIndicators();
            updateLobdellUI();
            saveLobdellState();
            showToast(LOBDELL_STEPS[step].name + ' time started', 'info');
        }

        function lobdellComplete() {
            lobdellState.isRunning = false;
            lobdellState.isPaused = false;
            lobdellState.deadline = null;
            lobdellState.currentStep = 1;
            lobdellState.sessionsToday++;
            lobdellState.timeRemaining = LOBDELL_STEPS[1].duration;
            lobdellState.totalTime = LOBDELL_STEPS[1].duration;
            lobdellState.stepStartTimestamp = null;

            if (lobdellInterval) { clearInterval(lobdellInterval); lobdellInterval = null; }

            // Restore steps if Quick 25 overrode them
            if (window._lobdellOrigSteps) {
                LOBDELL_STEPS[1].duration = window._lobdellOrigSteps.s;
                LOBDELL_STEPS[2].duration = window._lobdellOrigSteps.p;
                LOBDELL_STEPS[3].duration = window._lobdellOrigSteps.b;
                window._lobdellOrigSteps = null;
            }

            // Pause todo stopwatch so time doesn't bleed
            if (activeTimerId && !isPaused) pauseTimer();

            updateLobdellUI();
            updateLobdellControls();
            updateLobdellStepIndicators();
            saveLobdellState();

            // Refresh dashboard cards
            if (typeof window.v8Render === 'function') window.v8Render();

            // Hide lobdell strip
            const strip = document.getElementById('fmLobdellStrip');
            if (strip) strip.style.display = 'none';

            // Show completion card in focus mode if active, else toast
            const overlay = document.getElementById('focusOverlay');
            if (overlay && overlay.classList.contains('active')) {
                fmShowCompletionCard();
            } else {
                showToast('🎉 Lobdell cycle complete! ' + lobdellState.sessionsToday + ' sessions today', 'success');
            }
        }

        let _fmAutoRedirectTimer = null;

        function fmShowCompletionCard() {
            var existing = document.getElementById('fmCompletionCard');
            if (existing) existing.remove();

            var todo = activeTimerId ? todos.find(function(t){ return t.id === activeTimerId; }) : null;
            var todoName = todo ? (todo.task || todo.subject) : null;
            var elapsed = todo ? (todo.timeSpent || 0) : 0;
            var mins = Math.floor(elapsed / 60);
            var timeStr = mins >= 60 ? Math.floor(mins/60) + 'h ' + (mins%60) + 'm' : mins + 'm';
            var sessCount = lobdellState.sessionsToday;

            var card = document.createElement('div');
            card.id = 'fmCompletionCard';
            card.style.cssText = 'position:absolute;inset:0;z-index:10;background:rgba(10,14,20,0.92);backdrop-filter:blur(20px);display:flex;align-items:center;justify-content:center;';

            var taskLine = todoName ? '<div style="font-size:13px;color:var(--text-tertiary);margin-bottom:4px;">' + timeStr + ' logged &middot; ' + todoName + '</div>' : '';
            var sessionLine = sessCount + ' session' + (sessCount !== 1 ? 's' : '') + ' today';

            card.innerHTML =
                '<div style="text-align:center;max-width:340px;padding:0 24px;">' +
                    '<div style="font-size:48px;margin-bottom:12px;">&#x1F389;</div>' +
                    '<div style="font-size:22px;font-weight:800;color:var(--text-primary);margin-bottom:6px;">Cycle Complete!</div>' +
                    taskLine +
                    '<div style="font-size:13px;color:var(--text-tertiary);margin-bottom:32px;">' + sessionLine + '</div>' +
                    '<div style="display:flex;gap:12px;justify-content:center;margin-bottom:20px;">' +
                        '<button onclick="fmOnContinue()" style="padding:14px 28px;border-radius:14px;background:var(--accent-primary);border:none;color:white;font-size:15px;font-weight:700;cursor:pointer;box-shadow:0 0 24px rgba(91,141,239,0.4);">Continue &#9654;</button>' +
                        '<button onclick="fmOnSwitchTask()" style="padding:14px 28px;border-radius:14px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.1);color:var(--text-secondary);font-size:15px;font-weight:600;cursor:pointer;">Switch Task</button>' +
                    '</div>' +
                    '<div style="font-size:11px;color:var(--text-tertiary);opacity:0.5;">Auto-switching to Todos in <span id="fmAutoCountdown">10</span>s</div>' +
                '</div>';

            var overlay = document.getElementById('focusOverlay');
            if (overlay) overlay.appendChild(card);

            var count = 10;
            _fmAutoRedirectTimer = setInterval(function() {
                count--;
                var el = document.getElementById('fmAutoCountdown');
                if (el) el.textContent = count;
                if (count <= 0) {
                    clearInterval(_fmAutoRedirectTimer);
                    _fmAutoRedirectTimer = null;
                    fmOnSwitchTask();
                }
            }, 1000);
        }

        function fmOnContinue() {
            // Cancel auto redirect
            if (_fmAutoRedirectTimer) { clearInterval(_fmAutoRedirectTimer); _fmAutoRedirectTimer = null; }
            // Remove completion card
            const card = document.getElementById('fmCompletionCard');
            if (card) card.remove();
            // Resume todo stopwatch
            if (activeTimerId && isPaused) resumeTimer();
            // Show cycle picker again with same todo
            const todo = activeTimerId ? todos.find(t => t.id === activeTimerId) : todos.find(t => !t.completed && t.subject);
            if (todo) {
                _fmPendingTodoId = todo.id;
                const nameEl = document.getElementById('fmCycleTaskName');
                if (nameEl) nameEl.textContent = todo.task || todo.subject || 'Task';
                const picker = document.getElementById('fmCyclePicker');
                if (picker) picker.style.display = 'flex';
            }
        }

        function fmOnSwitchTask() {
            // Cancel auto redirect
            if (_fmAutoRedirectTimer) { clearInterval(_fmAutoRedirectTimer); _fmAutoRedirectTimer = null; }
            // Remove completion card
            const card = document.getElementById('fmCompletionCard');
            if (card) card.remove();
            // Stop todo stopwatch
            if (activeTimerId) stopTimer();
            // Exit focus mode
            const overlay = document.getElementById('focusOverlay');
            if (overlay && overlay.classList.contains('active')) toggleFocusMode();
            // Go to Plan → Todos tab
            setTimeout(function() {
                if (typeof window.v8GoTo === 'function') {
                    if (typeof window.v8GoSub === 'function') {
                        window.v8GoTo('plan');
                        setTimeout(function() { window.v8GoSub('todos'); }, 50);
                    } else {
                        window.v8GoTo('plan');
                    }
                }
            }, 100);
        }

        function lobdellPause() {
            if (!lobdellState.isRunning || lobdellState.isPaused) return;
            
            updateLobdellClock();
            if (!lobdellState.timeRemaining) { lobdellNextStep(); return; }
            lobdellState.isPaused = true;
            lobdellState.deadline = null;
            lobdellState.stepStartTimestamp = null; // [FIX 22] Clear so restore doesn't subtract paused time
            updateLobdellControls();
            saveLobdellState();
            showToast('Timer paused', 'info');
        }

        function lobdellResume() {
            if (!lobdellState.isRunning || !lobdellState.isPaused) return;
            
            lobdellState.isPaused = false;
            lobdellState.deadline = Date.now() + lobdellState.timeRemaining * 1000;
            startLobdellInterval();
            lobdellState.stepStartTimestamp = Date.now(); // [FIX 22] Reset timestamp for accurate restore
            updateLobdellControls();
            saveLobdellState();
            showToast('Timer resumed', 'info');
        }

        function lobdellSkipStep() {
            if (!lobdellState.isRunning) return;
            
            lobdellNextStep();
            showToast('Step skipped', 'info');
        }

        function lobdellStop(silent) {
            if (!lobdellState.isRunning) return;
            
            // Only confirm if not called silently (e.g. from focus mode flow)
            if (!silent && !confirm('End this focus session? Time studied will be saved.')) return;
            updateLobdellClock();
            logLobdellPhase();
            lobdellState.deadline = null;
            if (window._lobdellOrigSteps) {
                LOBDELL_STEPS[1].duration = window._lobdellOrigSteps.s;
                LOBDELL_STEPS[2].duration = window._lobdellOrigSteps.p;
                LOBDELL_STEPS[3].duration = window._lobdellOrigSteps.b;
                window._lobdellOrigSteps = null;
            }
            
            lobdellState.isRunning = false;
            lobdellState.isPaused = false;
            lobdellState.currentStep = 1;
            lobdellState.timeRemaining = LOBDELL_STEPS[1].duration;
            lobdellState.totalTime = LOBDELL_STEPS[1].duration;
            
            if (lobdellInterval) {
                clearInterval(lobdellInterval);
                lobdellInterval = null;
            }
            
            updateLobdellUI();
            updateLobdellControls();
            updateLobdellStepIndicators();
            saveLobdellState();
            if (!silent) showToast('Lobdell timer stopped', 'info');
        }

        function updateLobdellUI() {
            const timerEl = document.getElementById('lobdellTimer');
            const progressEl = document.getElementById('lobdellProgress');
            const statusEl = document.getElementById('lobdellStatus');
            const stepLabelEl = document.getElementById('lobdellStepLabel');
            const sessionCountEl = document.getElementById('lobdellSessionCount');
            
            // v6.0: Circular timer elements
            const circularTimerEl = document.getElementById('lobdellTimerCircular');
            const circularProgressEl = document.getElementById('lobdellCircularProgress');
            const circularPhaseLabelEl = document.getElementById('lobdellTimerPhaseLabel');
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
            });
            
            if (!timerEl && !circularTimerEl) return;
            
            // Update timer display
            const minutes = Math.floor(lobdellState.timeRemaining / 60);
            const seconds = lobdellState.timeRemaining % 60;
            const timeStr = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            if (timerEl) timerEl.textContent = timeStr;
            if (circularTimerEl) circularTimerEl.textContent = timeStr;
            
            // Update progress bar
            const progress = ((lobdellState.totalTime - lobdellState.timeRemaining) / lobdellState.totalTime) * 100;
            if (progressEl) progressEl.style.width = progress + '%';
            
            // v6.0: Update circular progress (circumference = 2 * PI * 88 ≈ 553)
            if (circularProgressEl) {
                const circumference = 553;
                const offset = circumference - (progress / 100) * circumference;
                circularProgressEl.style.strokeDashoffset = offset;
            }
            
            // v6.0: Update phase label
            if (circularPhaseLabelEl && lobdellState.isRunning) {
                const step = LOBDELL_STEPS[lobdellState.currentStep];
                circularPhaseLabelEl.textContent = step ? step.name.toUpperCase() : 'SESSION';
            } else if (circularPhaseLabelEl) {
                circularPhaseLabelEl.textContent = 'READY';
            }
            
            // Update status
            if (lobdellState.isRunning) {
                const step = LOBDELL_STEPS[lobdellState.currentStep];
                if (statusEl) statusEl.textContent = lobdellState.isPaused ? 'Paused' : `${step.icon} ${step.name} in Progress`;
                if (stepLabelEl) stepLabelEl.textContent = lobdellState.isPaused ? 'Timer paused' : `Step ${lobdellState.currentStep} of 3`;
            } else {
                if (statusEl) statusEl.textContent = 'Ready to Start';
                if (stepLabelEl) stepLabelEl.textContent = 'Click Start to begin';
            }
            
            // Update session count
            if (sessionCountEl) sessionCountEl.textContent = lobdellState.sessionsToday;
        }

        function updateLobdellControls() {
            const startBtn = document.getElementById('lobdellStartBtn');
            const pauseBtn = document.getElementById('lobdellPauseBtn');
            const resumeBtn = document.getElementById('lobdellResumeBtn');
            const skipBtn = document.getElementById('lobdellSkipBtn');
            const stopBtn = document.getElementById('lobdellStopBtn');
            
            if (!startBtn) return;
            
            if (lobdellState.isRunning) {
                startBtn.style.display = 'none';
                stopBtn.style.display = 'inline-flex';
                skipBtn.style.display = 'inline-flex';
                
                if (lobdellState.isPaused) {
                    pauseBtn.style.display = 'none';
                    resumeBtn.style.display = 'inline-flex';
                } else {
                    pauseBtn.style.display = 'inline-flex';
                    resumeBtn.style.display = 'none';
                }
            } else {
                startBtn.style.display = 'inline-flex';
                pauseBtn.style.display = 'none';
                resumeBtn.style.display = 'none';
                skipBtn.style.display = 'none';
                stopBtn.style.display = 'none';
            }
        }

        function updateLobdellStepIndicators() {
            for (let i = 1; i <= 3; i++) {
                const stepEl = document.getElementById(`step${i}`);
                if (!stepEl) continue;
                
                stepEl.classList.remove('active', 'completed');
                
                if (lobdellState.isRunning) {
                    if (i === lobdellState.currentStep) {
                        stepEl.classList.add('active');
                    } else if (i < lobdellState.currentStep) {
                        stepEl.classList.add('completed');
                    }
                }
            }
        }

        function toggleLobdellMinimize() {
            lobdellMinimized = !lobdellMinimized;
            const contentEl = document.getElementById('lobdellContentInner'); // [FIX 8] Was 'lobdellContent' (wrong ID)
            const iconEl = document.getElementById('lobdellMinIcon');
            
            if (contentEl) {
                contentEl.classList.toggle('minimized', lobdellMinimized);
            }
            if (iconEl) {
                iconEl.textContent = lobdellMinimized ? '▲' : '▼';
            }
        }

        function loadLobdellState() {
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
                    subject: allocation[data.subject] ? data.subject : 'Other', linkedTodoId: data.linkedTodoId || null
                });
            } catch (e) {
                console.warn('Could not restore focus timer', e);
            }
        }

        function saveLobdellState() {
            // [FIX 11] Save full state including running/paused so timer survives page reload
            const data = {
                sessionsToday: lobdellState.sessionsToday,
                date: new Date().toDateString(),
                isRunning: lobdellState.isRunning,
                isPaused: lobdellState.isPaused,
                currentStep: lobdellState.currentStep,
                timeRemaining: lobdellState.timeRemaining,
                totalTime: lobdellState.totalTime,
                stepStartTimestamp: lobdellState.stepStartTimestamp || null,
                deadline: lobdellState.deadline ?? null,
                durations: lobdellState.durations,
                subject: lobdellState.subject,
                linkedTodoId: lobdellState.linkedTodoId
            };
            localStorage.setItem('lobdellState_v4', JSON.stringify(data));
        }

        // ==================== ANALYTICS FUNCTIONS ====================
        
        function initializeAnalytics() {
            loadAnalyticsState();
            scheduleChartsInit();
            renderSessionLog();
            loadWeeklyReview();
        }

        // Building both charts at startup — for a section that's hidden — was most of
        // the time the app spent on a blank screen before its first frame (profiled:
        // ~85% of init()). Now they're built the first time the chart cards (Review → Logs)
        // actually come on screen, and Chart.js itself (~200KB) is only fetched then.
        function scheduleChartsInit() {
            const boxes = [...document.querySelectorAll('#subjectChart, #historyChart')]
                .map(c => c.closest('.chart-container') || c);
            if (!boxes.length) return;
            if (!('IntersectionObserver' in window)) { initCharts(); return; }
            const io = new IntersectionObserver(entries => {
                if (!entries.some(e => e.isIntersecting)) return;
                io.disconnect();
                if (!subjectChart && !historyChart) initCharts();
            });
            boxes.forEach(b => io.observe(b));
        }

        let chartLibPromise = null, chartLibFailed = false;
        function loadChartLib() {
            if (typeof Chart !== 'undefined') return Promise.resolve();
            if (!chartLibPromise) {
                chartLibPromise = new Promise((resolve, reject) => {
                    const s = document.createElement('script');
                    s.src = 'chart.umd.min.js?v=4.4.1';
                    s.onload = resolve;
                    s.onerror = () => { chartLibPromise = null; reject(); };
                    document.head.appendChild(s);
                });
            }
            return chartLibPromise;
        }

        function initCharts() {
            if (typeof Chart === 'undefined' && !chartLibFailed) {
                loadChartLib().then(initCharts, () => { chartLibFailed = true; initCharts(); });
                return;
            }
            // Check if Chart.js is available (Fix 5: Offline Chart Fallback)
            if (typeof Chart === 'undefined') {
                console.warn('Chart.js not available (offline mode)');
                
                // Replace chart canvases with offline message
                const chartIds = ['subjectChart', 'weeklyChart', 'dailyChart'];
                chartIds.forEach(chartId => {
                    const canvas = document.getElementById(chartId);
                    if (canvas && canvas.parentElement) {
                        const fallbackDiv = document.createElement('div');
                        fallbackDiv.style.cssText = `
                            padding: 40px 20px;
                            text-align: center;
                            background: linear-gradient(135deg, rgba(91, 141, 239, 0.1), rgba(107, 196, 184, 0.1));
                            border: 2px dashed rgba(91, 141, 239, 0.3);
                            border-radius: 12px;
                            color: #a3b8d1;
                            font-size: 14px;
                        `;
                        fallbackDiv.innerHTML = `
                            <div style="font-size: 48px; margin-bottom: 12px;">📊</div>
                            <div style="font-weight: 600; margin-bottom: 8px;">Charts Unavailable Offline</div>
                            <div style="font-size: 12px; opacity: 0.8;">Connect to the internet to view analytics charts</div>
                        `;
                        canvas.parentElement.replaceChild(fallbackDiv, canvas);
                    }
                });
                
                return; // Exit early, don't try to create charts
            }
            
            // Rebuilding (e.g. after a data import) onto a canvas that already has a
            // chart throws "Canvas is already in use" — clear the old ones first.
            if (subjectChart) { subjectChart.destroy(); subjectChart = null; }
            if (historyChart) { historyChart.destroy(); historyChart = null; }

            // Subject Progress Chart
            const subjectCtx = document.getElementById('subjectChart');
            if (subjectCtx) {
                const subjects = Object.keys(allocation);
                const studiedData = subjects.map(s => (allocation[s].studied / 3600).toFixed(1));
                const targetData = subjects.map(s => allocation[s].weeklyHours.toFixed(1));
                
                subjectChart = new Chart(subjectCtx, {
                    type: 'bar',
                    data: {
                        labels: subjects,
                        datasets: [
                            {
                                label: 'Studied (hours)',
                                data: studiedData,
                                backgroundColor: 'rgba(91, 141, 239, 0.8)',
                                borderColor: 'rgba(91, 141, 239, 1)',
                                borderWidth: 2
                            },
                            {
                                label: 'Target (hours)',
                                data: targetData,
                                backgroundColor: 'rgba(107, 196, 184, 0.4)',
                                borderColor: 'rgba(107, 196, 184, 1)',
                                borderWidth: 2,
                                borderDash: [5, 5]
                            }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                labels: { color: '#d4e4f7', font: { size: 12 } }
                            },
                            tooltip: {
                                backgroundColor: 'rgba(30, 37, 45, 0.95)',
                                titleColor: '#d4e4f7',
                                bodyColor: '#a3b8d1',
                                borderColor: 'rgba(91, 141, 239, 0.3)',
                                borderWidth: 1
                            }
                        },
                        scales: {
                            y: {
                                beginAtZero: true,
                                ticks: { color: '#a3b8d1', font: { size: 11 } },
                                grid: { color: 'rgba(91, 141, 239, 0.1)' }
                            },
                            x: {
                                ticks: { color: '#a3b8d1', font: { size: 11 } },
                                grid: { display: false }
                            }
                        }
                    }
                });
            }

            // Daily History Chart
            const historyCtx = document.getElementById('historyChart');
            if (historyCtx) {
                const last7Days = getLast7Days();
                const hoursData = last7Days.map(date => {
                    const dayData = dailyHistory.find(d => d.date === date);
                    return dayData ? dayData.hours.toFixed(1) : '0';
                });
                
                historyChart = new Chart(historyCtx, {
                    type: 'line',
                    data: {
                        labels: last7Days.map(d => {
                            const date = new Date(d);
                            return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
                        }),
                        datasets: [{
                            label: 'Study Hours',
                            data: hoursData,
                            borderColor: 'rgba(91, 141, 239, 1)',
                            backgroundColor: 'rgba(91, 141, 239, 0.2)',
                            borderWidth: 3,
                            fill: true,
                            tension: 0.4,
                            pointRadius: 5,
                            pointHoverRadius: 7,
                            pointBackgroundColor: 'rgba(91, 141, 239, 1)',
                            pointBorderColor: '#1e252d',
                            pointBorderWidth: 2
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                labels: { color: '#d4e4f7', font: { size: 12 } }
                            },
                            tooltip: {
                                backgroundColor: 'rgba(30, 37, 45, 0.95)',
                                titleColor: '#d4e4f7',
                                bodyColor: '#a3b8d1',
                                borderColor: 'rgba(91, 141, 239, 0.3)',
                                borderWidth: 1
                            }
                        },
                        scales: {
                            y: {
                                beginAtZero: true,
                                ticks: { color: '#a3b8d1', font: { size: 11 } },
                                grid: { color: 'rgba(91, 141, 239, 0.1)' }
                            },
                            x: {
                                ticks: { color: '#a3b8d1', font: { size: 11 } },
                                grid: { display: false }
                            }
                        }
                    }
                });
            }
        }

        function updateCharts() {
            if (subjectChart) {
                const subjects = Object.keys(allocation);
                const studiedData = subjects.map(s => (allocation[s].studied / 3600).toFixed(1));
                
                subjectChart.data.datasets[0].data = studiedData;
                subjectChart.update();
            }

            if (historyChart) {
                const last7Days = getLast7Days();
                const hoursData = last7Days.map(date => {
                    const dayData = dailyHistory.find(d => d.date === date);
                    return dayData ? dayData.hours.toFixed(1) : '0';
                });
                
                historyChart.data.datasets[0].data = hoursData;
                historyChart.update();
            }
        }

        function getLast7Days() {
            const days = [];
            for (let i = 6; i >= 0; i--) {
                const date = new Date();
                date.setDate(date.getDate() - i);
                days.push(localDate(date));
            }
            return days;
        }

        function addSession(subject, durationSeconds) {
            const session = {
                subject,
                duration: durationSeconds,
                timestamp: localDate() + 'T' + new Date().toTimeString().slice(0,8)
            };
            
            currentWeekSessions.push(session);
            
            // Update daily history
            const today = localDate();
            const todayData = dailyHistory.find(d => d.date === today);
            const hours = durationSeconds / 3600;
            
            if (todayData) {
                todayData.hours += hours;
            } else {
                dailyHistory.push({ date: today, hours });
            }
            
            // BUG FIX #10: Keep last 14 days (not 7) for weekly comparison feature
            const fourteenDaysAgo = new Date();
            fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);
            dailyHistory = dailyHistory.filter(d => new Date(d.date) >= fourteenDaysAgo);
            
            renderSessionLog();
            updateCharts();
            saveAnalyticsState();
        }

        function renderSessionLog() {
            const logEl = document.getElementById('sessionLog');
            if (!logEl) return;
            
            // Get today's sessions
            const today = localDate();
            const todaySessions = currentWeekSessions.filter(s => 
                localDate(new Date(s.timestamp)) === today
            );
            
            if (todaySessions.length === 0) {
                logEl.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-state-icon">📝</div>
                        <div class="empty-state-text">No sessions recorded today</div>
                    </div>
                `;
                return;
            }
            
            // Sort by timestamp (newest first)
            todaySessions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            
            logEl.innerHTML = todaySessions.map(session => {
                const time = new Date(session.timestamp).toLocaleTimeString('en-US', { 
                    hour: '2-digit', 
                    minute: '2-digit' 
                });
                const duration = formatTime(session.duration);
                
                return `
                    <div class="session-item">
                        <div class="session-info">
                            <div class="session-subject">${taskEscape(session.subject)}</div>
                            <div class="session-time">${time}</div>
                        </div>
                        <div class="session-duration">${duration}</div>
                    </div>
                `;
            }).join('');
        }

        function loadWeeklyReview() {
            const workedWellEl = document.getElementById('reviewWorkedWell');
            const improveEl = document.getElementById('reviewImprove');
            const focusEl = document.getElementById('reviewFocus');
            
            if (workedWellEl) workedWellEl.value = weeklyReview.workedWell;
            if (improveEl) improveEl.value = weeklyReview.improve;
            if (focusEl) focusEl.value = weeklyReview.focus;
        }

        function saveWeeklyReview() {
            const workedWellEl = document.getElementById('reviewWorkedWell');
            const improveEl = document.getElementById('reviewImprove');
            const focusEl = document.getElementById('reviewFocus');
            
            weeklyReview = {
                workedWell: workedWellEl ? workedWellEl.value : '',
                improve: improveEl ? improveEl.value : '',
                focus: focusEl ? focusEl.value : ''
            };
            
            saveAnalyticsState();
            showToast('Weekly review saved', 'success');
        }

        // Debounced auto-save for weekly review
        let reviewDebounceTimer;
        function debounceSaveReview() {
            clearTimeout(reviewDebounceTimer);
            reviewDebounceTimer = setTimeout(() => {
                const workedWellEl = document.getElementById('reviewWorkedWell');
                const improveEl = document.getElementById('reviewImprove');
                const focusEl = document.getElementById('reviewFocus');
                
                weeklyReview = {
                    workedWell: workedWellEl ? workedWellEl.value : '',
                    improve: improveEl ? improveEl.value : '',
                    focus: focusEl ? focusEl.value : ''
                };
                
                saveAnalyticsState();
                // Silent save - no toast notification to avoid interrupting typing
            }, 1000); // Wait 1 second after user stops typing
        }

        function loadAnalyticsState() {
            const saved = localStorage.getItem('analyticsState_v4');
            if (saved) {
                try {
                    const data = JSON.parse(saved);
                    currentWeekSessions = data.currentWeekSessions || [];
                    dailyHistory = data.dailyHistory || [];
                    weeklyReview = data.weeklyReview || { workedWell: '', improve: '', focus: '' };
                } catch (e) {
                    console.error('Failed to load analytics state:', e);
                }
            }
        }

        function saveAnalyticsState() {
            const data = {
                currentWeekSessions,
                dailyHistory,
                weeklyReview
            };
            localStorage.setItem('analyticsState_v4', JSON.stringify(data));
        }

        // ==================== BASIC FUNCTIONS (Part 1) ====================
        
        // Toast notification system
        // action (optional): { label: 'Undo', fn } — adds a button and keeps the toast up longer.
        function showToast(message, type = 'info', action) {
            // Was an empty stub, so all 182 call sites across the app silently did
            // nothing — which is why actions like the exam "Plan" button felt dead
            // even though they worked. The .toast CSS and #toastContainer were both
            // still in the file, so this just reconnects them.
            try {
                var host = document.getElementById('toastContainer');
                if (!host) {
                    host = document.createElement('div');
                    host.className = 'toast-container';
                    host.id = 'toastContainer';
                    document.body.appendChild(host);
                }
                // Never stack more than three; the oldest goes first.
                while (host.children.length >= 3) host.removeChild(host.firstChild);

                var ICON = { success: '✅', warning: '⚠️', error: '❌', info: 'ℹ️' };
                var el = document.createElement('div');
                el.className = 'toast ' + (type || 'info');
                el.setAttribute('role', 'status');
                var ic = document.createElement('span');
                ic.className = 'toast-icon';
                ic.textContent = ICON[type] || ICON.info;
                var msg = document.createElement('span');
                msg.className = 'toast-message';
                msg.textContent = String(message == null ? '' : message);
                el.appendChild(ic); el.appendChild(msg);
                if (action && typeof action.fn === 'function') {
                    var ab = document.createElement('button');
                    ab.type = 'button';
                    ab.className = 'toast-action';
                    ab.textContent = action.label || 'Undo';
                    ab.style.cssText = 'margin-left:10px;padding:4px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.1);color:inherit;font-family:inherit;font-weight:600;font-size:12px;cursor:pointer;flex-shrink:0;';
                    ab.addEventListener('click', function (ev) { ev.stopPropagation(); el.remove(); action.fn(); });
                    el.appendChild(ab);
                }
                el.addEventListener('click', function () { el.remove(); });   // tap to dismiss
                host.appendChild(el);

                setTimeout(function () {
                    el.style.transition = 'opacity .3s ease, transform .3s ease';
                    el.style.opacity = '0';
                    el.style.transform = 'translateX(40%)';
                    setTimeout(function () { el.remove(); }, 320);
                }, action ? 11000 : type === 'error' ? 5000 : 2800);
            } catch (e) { /* feedback must never break the action it reports on */ }
        }
        window.showToast = showToast;

        // Focus mode toggle
        // ==================== FOCUS MODE ====================
        
        let focusMode = false;
        let focusTimerInterval = null;

        function toggleFocusMode() {
            focusMode = !focusMode;
            const overlay = document.getElementById('focusOverlay');
            overlay.classList.toggle('active');
            // Hide nav pills & scrollbar so nothing bleeds through the overlay
            document.body.classList.toggle('focus-mode-active', focusMode);
            
            if (focusMode) {
                updateFocusMode();
                startFocusTimer();
                showToast('Focus Mode activated', 'success');
            } else {
                stopFocusTimer();
                showToast('Focus Mode deactivated', 'info');
            }
        }

        function updateFocusMode() {
            const now = new Date();
            const today = getCurrentDayKey();
            const currentMinutes = now.getHours() * 60 + now.getMinutes();
            const data = scheduleData[today];
            
            // Add null check for data
            if (!data || !data.slots) {
                document.getElementById('focusBlockTitle').textContent = 'No Schedule Available';
                document.getElementById('focusBlockTime').textContent = '--:-- - --:--';
                document.getElementById('focusNextTitle').textContent = 'No Upcoming Activity';
                document.getElementById('focusNextTime').textContent = '--:-- - --:--';
                return;
            }
            
            let currentSlot = null;
            let nextSlot = null;
            
            // Find current and next blocks
            for (let i = 0; i < data.slots.length; i++) {
                const slot = data.slots[i];
                if (!slot.time.includes('-')) continue;
                
                const [start, end] = slot.time.split('-');
                const [sh, sm] = start.split(':').map(Number);
                const [eh, em] = end.split(':').map(Number);
                
                // Apply schedule adjustments
                const slotKey = `${today}-${i}`;
                const adjustment = adjustments[slotKey] || 0;
                
                let startMin = sh * 60 + sm + adjustment;
                let endMin = eh * 60 + em + adjustment;
                if (endMin < startMin) endMin += 24 * 60;
                
                if (currentMinutes >= startMin && currentMinutes < endMin) {
                    currentSlot = { ...slot, index: i, startMin, endMin };
                } else if (currentMinutes < startMin && !nextSlot) {
                    nextSlot = { ...slot, index: i, startMin, endMin };
                }
            }
            
            // Update current block
            const _sep = document.getElementById('fmo-block-sep');
            if (currentSlot) {
                document.getElementById('focusBlockTitle').textContent = currentSlot.activity;
                const adjStart = formatMinutesToTime(currentSlot.startMin);
                const adjEnd = formatMinutesToTime(currentSlot.endMin);
                document.getElementById('focusBlockTime').textContent = adjStart + ' – ' + adjEnd;
                if (_sep) _sep.style.display = 'inline';
            } else {
                document.getElementById('focusBlockTitle').textContent = 'No Active Block';
                document.getElementById('focusBlockTime').textContent = '';
                if (_sep) _sep.style.display = 'none';
            }
            
            // Update next block
            if (nextSlot) {
                document.getElementById('focusNextTitle').textContent = nextSlot.activity;
                const adjStart = formatMinutesToTime(nextSlot.startMin);
                const adjEnd = formatMinutesToTime(nextSlot.endMin);
                document.getElementById('focusNextTime').textContent = `${adjStart} - ${adjEnd}`;
                // Sync right-panel card
                const nc = document.getElementById('focusNextTitleCard');
                const nt = document.getElementById('focusNextTimeCard');
                if (nc) nc.textContent = nextSlot.activity;
                if (nt) nt.textContent = `${adjStart} – ${adjEnd}`;
            } else {
                document.getElementById('focusNextTitle').textContent = 'No Upcoming Activity';
                document.getElementById('focusNextTime').textContent = '--:-- - --:--';
                const nc = document.getElementById('focusNextTitleCard');
                const nt = document.getElementById('focusNextTimeCard');
                if (nc) nc.textContent = 'Nothing scheduled';
                if (nt) nt.textContent = '';
            }

            // Arc: daily goal percentage (hours studied today vs today's goal)
            const arcFill = document.getElementById('fmArcFill');
            const arcPct = document.getElementById('fmArcPct');
            const pf = document.getElementById('fmProgressFill');
            {
                const circumference = 2 * Math.PI * 39;
                const todayStr = getCurrentDayKey ? getCurrentDayKey() : new Date().toISOString().split('T')[0];
                const todayEntry = dailyHistory && dailyHistory.find(d => d.date === todayStr);
                // Include currently-running task seconds not yet flushed to dailyHistory
                let studiedHours = todayEntry ? todayEntry.hours : 0;
                if (activeTimerId && !isPaused) {
                    const runningTodo = todos.find(t => t.id === activeTimerId);
                    if (runningTodo && runningTodo.lastStartTime) {
                        studiedHours += (Date.now() - runningTodo.lastStartTime) / 3600000;
                    }
                }
                const goalHours = (typeof getTodayGoal === 'function') ? getTodayGoal() : 8;
                const pct = goalHours > 0 ? Math.min(100, Math.round((studiedHours / goalHours) * 100)) : 0;
                if (arcFill) { arcFill.style.strokeDasharray = circumference; arcFill.style.strokeDashoffset = circumference - (circumference * pct / 100); }
                if (arcPct) arcPct.textContent = pct + '%';
                if (pf) pf.style.width = pct + '%';
            }

            // Side stats: session elapsed
            const sessionEl = document.getElementById('fmStatSession');
            if (sessionEl) {
                if (currentSlot) {
                    // In an active schedule block — show how far into it we are
                    const elMin = Math.max(0, currentMinutes - currentSlot.startMin);
                    const elH = Math.floor(elMin / 60);
                    const elM = elMin % 60;
                    sessionEl.textContent = elH > 0 ? `${elH}h${String(elM).padStart(2,'0')}` : `${elM}m`;
                } else if (activeTimerId) {
                    // No schedule block but task timer running — show task elapsed
                    const todo = todos.find(t => t.id === activeTimerId);
                    if (todo) {
                        let sec = (todo.accumulatedSeconds || 0);
                        if (todo.lastStartTime && !isPaused) sec += Math.ceil((Date.now() - todo.lastStartTime) / 1000);
                        const m = Math.floor(sec / 60), h = Math.floor(m / 60);
                        sessionEl.textContent = h > 0 ? `${h}h${String(m % 60).padStart(2,'0')}` : `${m}m`;
                    } else {
                        sessionEl.textContent = '0m';
                    }
                } else {
                    sessionEl.textContent = '0m';
                }
            }
            // fmStatTask is updated directly in the task-running block below

            // Motivation quotes cycling
            const quotes = [
                'Deep work = deep results.',
                'Stay focused.\nEvery minute counts.',
                'Progress, not perfection.',
                'One block at a time.',
                'Build the habit. Own the day.',
            ];
            const motivEl = document.getElementById('fmMotivate');
            if (motivEl) {
                const q = quotes[Math.floor(Date.now() / 60000) % quotes.length];
                motivEl.innerHTML = q.replace('\n', '<br>');
            }
        }
        
        // Helper function to convert minutes to HH:MM format
        function formatMinutesToTime(totalMinutes) {
            let mins = totalMinutes;
            if (mins >= 24 * 60) mins -= 24 * 60; // Handle overflow past midnight
            const hours = Math.floor(mins / 60);
            const minutes = mins % 60;
            return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
        }

        function startFocusTimer() {
            // BUG FIX #20: Clear existing interval to prevent leaks
            if (focusTimerInterval) {
                clearInterval(focusTimerInterval);
                focusTimerInterval = null;
            }
            
            updateFocusMode(); // Initial update
            updateFocusTimer(); // Initial timer update
            if (typeof fmRenderState === 'function') fmRenderState(); // Immediate state render
            
            // Update timer every second
            focusTimerInterval = setInterval(() => {
                updateFocusTimer();
                if (typeof fmRenderState === 'function') fmRenderState();
                const now = new Date();
                if (now.getSeconds() === 0) updateFocusMode();
            }, 200);
        }

        function stopFocusTimer() {
            if (focusTimerInterval) {
                clearInterval(focusTimerInterval);
                focusTimerInterval = null;
            }
        }

        function updateFocusTimer() {
            const now = new Date();
            const today = getCurrentDayKey();
            const currentMinutes = now.getHours() * 60 + now.getMinutes();
            const currentSeconds = now.getSeconds();
            
            // ========== PART 1: UPDATE TODO TIMER ==========
            if (activeTimerId) {
                const todo = todos.find(t => t.id === activeTimerId);
                if (todo) {
                    // Update timer info
                    document.getElementById('focusTimerSubject').textContent = todo.subject || 'STUDY';
                    document.getElementById('focusTimerTask').textContent = todo.task || 'Untitled Task';
                    // Dot state
                    const dot = document.getElementById('fmTaskDot');
                    if (dot) { dot.classList.remove('idle'); }
                    // Update status (legacy hidden elements)
                    const statusIcon = document.getElementById('focusTimerStatusIcon');
                    const statusText = document.getElementById('focusTimerStatusText');
                    if (statusIcon) statusIcon.textContent = isPaused ? '⏸' : '▶';
                    if (statusText) statusText.textContent = isPaused ? 'Paused' : 'Running';
                    
                    // Calculate and display elapsed time
                    let totalSeconds = todo.accumulatedSeconds || 0;
                    if (todo.lastStartTime && !isPaused) {
                        const elapsed = Math.ceil((Date.now() - todo.lastStartTime) / 1000);
                        totalSeconds += elapsed;
                    }
                    
                    const hours = Math.floor(totalSeconds / 3600);
                    const mins = Math.floor((totalSeconds % 3600) / 60);
                    const secs = totalSeconds % 60;
                    
                    const display = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
                    document.getElementById('focusTodoTimerDisplay').textContent = display;
                    // fmRenderState handles all DOM updates for focus mode
                    if (document.getElementById('focusOverlay')?.classList.contains('active')) {
                        if (typeof fmRenderState === 'function') fmRenderState();
                    }
                }
            } else {
                // fmRenderState handles the no-task case
                if (document.getElementById('focusOverlay')?.classList.contains('active')) {
                    if (typeof fmRenderState === 'function') fmRenderState();
                }
            }
            
            // ========== PART 2: UPDATE LOBDELL TIMER ==========
            if (lobdellState.isRunning) {
                const lobdellStatusIcon = document.getElementById('focusLobdellStatusIcon');
                const lobdellPhase = document.getElementById('focusLobdellPhase');
                const lobdellDisplay = document.getElementById('focusLobdellTimerDisplay');
                
                // Update status icon
                if (lobdellState.isPaused) {
                    lobdellStatusIcon.textContent = '⏸';
                } else {
                    lobdellStatusIcon.textContent = '▶';
                }
                
                // Update phase text
                let phaseText = '';
                if (lobdellState.currentStep === 1) phaseText = 'Study Session (30m)';
                else if (lobdellState.currentStep === 2) phaseText = 'Process (12m)';
                else if (lobdellState.currentStep === 3) phaseText = 'Break (5m)';
                lobdellPhase.textContent = phaseText;
                
                // Calculate remaining time
                const remaining = lobdellState.timeRemaining;
                
                const mins = Math.floor(remaining / 60);
                const secs = remaining % 60;
                lobdellDisplay.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
                
                // Update session count
                document.getElementById('focusLobdellSessionCount').textContent = lobdellState.sessionsToday || 0;
                
                // Update button visibility
                document.getElementById('focusLobdellStartBtn').style.display = 'none';
                if (lobdellState.isPaused) {
                    document.getElementById('focusLobdellPauseBtn').style.display = 'none';
                    document.getElementById('focusLobdellResumeBtn').style.display = 'block';
                } else {
                    document.getElementById('focusLobdellPauseBtn').style.display = 'block';
                    document.getElementById('focusLobdellResumeBtn').style.display = 'none';
                }
                document.getElementById('focusLobdellStopBtn').style.display = 'block';
            } else {
                // Lobdell not running
                document.getElementById('focusLobdellStatusIcon').textContent = '⏹';
                document.getElementById('focusLobdellPhase').textContent = 'Not started';
                document.getElementById('focusLobdellTimerDisplay').textContent = '00:00';
                document.getElementById('focusLobdellSessionCount').textContent = lobdellState.sessionsToday || 0;
                
                // Update button visibility
                document.getElementById('focusLobdellStartBtn').style.display = 'block';
                document.getElementById('focusLobdellPauseBtn').style.display = 'none';
                document.getElementById('focusLobdellResumeBtn').style.display = 'none';
                document.getElementById('focusLobdellStopBtn').style.display = 'none';
            }
            
            // ========== PART 3: UPDATE SCHEDULE BLOCK TIMER ==========
            const data = scheduleData[today];
            
            // Check if schedule data exists
            if (!data || !data.slots) {
                document.getElementById('focusTimerDisplay').textContent = '00:00:00';
                document.getElementById('focusBlockTitle').textContent = 'No Current Activity';
                document.getElementById('focusBlockTime').textContent = '--:-- - --:--';
                return;
            }
            
            let foundCurrentBlock = false;
            
            // Find current block end time
            for (let i = 0; i < data.slots.length; i++) {
                const slot = data.slots[i];
                if (!slot.time.includes('-')) continue;
                
                const [start, end] = slot.time.split('-');
                const [sh, sm] = start.split(':').map(Number);
                const [eh, em] = end.split(':').map(Number);
                
                // Apply schedule adjustments
                const slotKey = `${today}-${i}`;
                const adjustment = adjustments[slotKey] || 0;
                
                let startMin = sh * 60 + sm + adjustment;
                let endMin = eh * 60 + em + adjustment;
                if (endMin < startMin) endMin += 24 * 60;
                
                if (currentMinutes >= startMin && currentMinutes < endMin) {
                    foundCurrentBlock = true;
                    
                    // Update block info
                    document.getElementById('focusBlockTitle').textContent = slot.activity;
                    const adjStart = formatMinutesToTime(startMin);
                    const adjEnd = formatMinutesToTime(endMin);
                    document.getElementById('focusBlockTime').textContent = `${adjStart} - ${adjEnd}`;
                    
                    // Calculate time remaining
                    const remainingMin = endMin - currentMinutes;
                    const remainingSec = 60 - currentSeconds;
                    
                    // Adjust if we need to borrow from minutes
                    let totalRemainingSeconds;
                    if (remainingSec === 60) {
                        // Exactly on the minute
                        totalRemainingSeconds = remainingMin * 60;
                    } else {
                        // Seconds are counting down
                        totalRemainingSeconds = (remainingMin - 1) * 60 + remainingSec;
                    }
                    
                    const hours = Math.floor(totalRemainingSeconds / 3600);
                    const mins = Math.floor((totalRemainingSeconds % 3600) / 60);
                    const secs = totalRemainingSeconds % 60;

                    // Minimal format: MM:SS under 1h, H:MM:SS otherwise
                    const display = hours > 0
                        ? `${hours}:${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')}`
                        : `${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')}`;
                    document.getElementById('focusTimerDisplay').textContent = display;
                    break;
                }
            }
            
            // No current block found
            if (!foundCurrentBlock) {
                document.getElementById('focusTimerDisplay').textContent = '--:--';
                document.getElementById('focusBlockTitle').textContent = 'No Current Block';
                document.getElementById('focusBlockTime').textContent = '';
            }
        }

        function focusStartTodoTimer() {
            // In focus mode, show cycle picker instead of starting directly
            fmTapStartTodo();
        }

        // Hook: when startTimer called from todos section → always show cycle picker
        function startTimerWithCyclePicker(id) {
            // If this task's timer is already running, just resume — no need for picker
            if (activeTimerId === id && !isPaused) return;
            if (activeTimerId === id && isPaused) { resumeTimer(); return; }

            // Always show picker so user can choose preset each time they start a task
            _fmPendingTodoId = id;
            const todo = todos.find(t => t.id === id);
            const nameEl = document.getElementById('fmCycleTaskName');
            if (nameEl && todo) nameEl.textContent = todo.task || todo.subject || 'Task';
            const picker = document.getElementById('fmCyclePicker');
            if (picker) picker.style.display = 'flex';
        }

        function focusOpenLobdell() {
            toggleFocusMode(); // Close focus mode
            const lobdellSection = document.getElementById('lobdellSection');
            if (lobdellSection) {
                lobdellSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                showToast('Opening Lobdell Timer', 'info');
            }
        }

        // ── FOCUS MODE CYCLE PICKER ──
        let _fmPendingTodoId = null;

        // Called when user taps ▶ on task strip in focus mode
        function fmTapStartTodo() {
            const incompleteTodo = activeTimerId
                ? todos.find(t => t.id === activeTimerId)
                : todos.find(t => !t.completed && t.subject);
            _fmPendingTodoId = incompleteTodo ? incompleteTodo.id : null;
            const nameEl = document.getElementById('fmCycleTaskName');
            if (nameEl) nameEl.textContent = incompleteTodo
                ? (incompleteTodo.task || incompleteTodo.subject || 'Task')
                : 'No task selected';
            const picker = document.getElementById('fmCyclePicker');
            if (picker) picker.style.display = 'flex';
        }

        function fmDismissCyclePicker() {
            const picker = document.getElementById('fmCyclePicker');
            if (picker) picker.style.display = 'none';
            // NOTE: don't clear _fmPendingTodoId here — fmStartCycle needs it
        }

        function fmStartCycle(type) {
            const todoId = _fmPendingTodoId;
            fmDismissCyclePicker();
            _fmPendingTodoId = null;

            if (type === 'custom') {
                // Don't dismiss picker yet — re-show it if user cancels the custom modal
                showCustomTimerModal();
                // Patch the modal close button to re-open picker instead of just removing
                setTimeout(() => {
                    const modal = document.getElementById('customTimerModal');
                    if (!modal) return;
                    const closeBtn = modal.querySelector('.auth-modal-close');
                    if (closeBtn) {
                        closeBtn.onclick = () => {
                            modal.remove();
                            const picker = document.getElementById('fmCyclePicker');
                            if (picker) picker.style.display = 'flex';
                        };
                    }
                    // Patch apply to dismiss picker + start cycle after
                    const origApply = window.applyCustomTimer;
                    window.applyCustomTimer = function() {
                        origApply && origApply();
                        window.applyCustomTimer = origApply;
                        fmDismissCyclePicker();
                        _fmPendingTodoId = todoId;
                        fmStartCycle('_customApplied');
                    };
                }, 50);
                return;
            }

            const todo = todoId
                ? todos.find(t => t.id === todoId)
                : todos.find(t => !t.completed && t.subject);
            if (todo) startTimer(todo.id);

            // Stop any existing Lobdell cycle before applying new preset
            if (lobdellState.isRunning) lobdellStop(true);

            const presetMatch = type.match(/^preset-(\d+)$/);
            if (presetMatch) {
                const mins = parseInt(presetMatch[1]);
                window._lobdellOrigSteps = { s: LOBDELL_STEPS[1].duration, p: LOBDELL_STEPS[2].duration, b: LOBDELL_STEPS[3].duration };
                LOBDELL_STEPS[1].duration = mins * 60;
                LOBDELL_STEPS[2].duration = 0;
                LOBDELL_STEPS[3].duration = 0;
                lobdellStart();
            } else if (type === 'stopwatch') {
                // pure stopwatch — no cycle, just task elapsed
            } else if (type === '_customApplied') {
                lobdellStart();
            } else {
                const variants = {
                    lobdell:   { s: 30*60, p: 12*60, b: 5*60  },
                    pomodoro:  { s: 25*60, p: 0,     b: 5*60  },
                    deepwork:  { s: 50*60, p: 0,     b: 10*60 },
                    ultradian: { s: 90*60, p: 0,     b: 20*60 },
                    sprint:    { s: 15*60, p: 0,     b: 3*60  },
                    quick25:   { s: 25*60, p: 0,     b: 0     },
                };
                const v = variants[type];
                if (v) {
                    window._lobdellOrigSteps = { s: LOBDELL_STEPS[1].duration, p: LOBDELL_STEPS[2].duration, b: LOBDELL_STEPS[3].duration };
                    LOBDELL_STEPS[1].duration = v.s;
                    LOBDELL_STEPS[2].duration = v.p;
                    LOBDELL_STEPS[3].duration = v.b;
                    lobdellStart();
                }
            }

            const overlay = document.getElementById('focusOverlay');
            const alreadyOpen = overlay && overlay.classList.contains('active');
            if (!alreadyOpen) toggleFocusMode();

            setTimeout(() => { if (typeof fmRenderState === 'function') fmRenderState(); }, 80);
        }

        function fmStopCycle() {
            lobdellStop(true); // silent — no confirm dialog
            // Restore steps if Quick 25 overrode them
            if (window._lobdellOrigSteps) {
                LOBDELL_STEPS[1].duration = window._lobdellOrigSteps.s;
                LOBDELL_STEPS[2].duration = window._lobdellOrigSteps.p;
                LOBDELL_STEPS[3].duration = window._lobdellOrigSteps.b;
                window._lobdellOrigSteps = null;
            }
            // Hide lobdell controls, restore task controls
            ['fmLobdellPauseBtn','fmLobdellResumeBtn','fmLobdellStopBtn'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.style.display = 'none';
            });
            const ph = document.getElementById('fmPhaseHeader');
            if (ph) ph.style.display = 'none';
            // Restore task start button if no task active
            const startBtn = document.getElementById('focusTodoStartBtn');
            if (startBtn && !activeTimerId) startBtn.style.display = 'flex';
            // Reset big time
            const bt = document.getElementById('fmBigTime');
            const bl = document.getElementById('fmBigLabel');
            if (bt && !activeTimerId) bt.textContent = '--:--';
            if (bl && !activeTimerId) bl.textContent = 'no timer running';
        }

        // ── Focus mode combined pause/resume — syncs both timers when both active ──
        function fmPause() {
            lobdellPause();
            if (activeTimerId && !isPaused) pauseTimer();
            if (typeof fmRenderState === 'function') fmRenderState();
        }
        function fmResume() {
            lobdellResume();
            if (activeTimerId && isPaused) resumeTimer();
            if (typeof fmRenderState === 'function') fmRenderState();
        }

        // ── FOCUS MODE STATE MACHINE ──
        // A: nothing running     → --:--, start btn
        // B: task only           → task elapsed, task pause/stop
        // C: Lobdell only        → lobdell countdown, lobdell pause/stop, task start btn
        // D: Lobdell + task      → lobdell countdown, task elapsed in row, lobdell controls + task stop

        function fmRenderState() {
            const lobRunning = lobdellState.isRunning;
            const taskRunning = !!activeTimerId;
            const lobPaused  = lobdellState.isPaused;

            const el = id => document.getElementById(id);
            const show = (id, v) => { const e = el(id); if (e) e.style.display = v ? 'flex' : 'none'; };

            // ── Phase pill ──
            const ph = el('fmPhaseHeader');
            if (ph) {
                if (lobRunning) {
                    ph.style.display = 'flex';
                    ph.style.width = 'auto';
                    ph.style.position = '';
                    ph.style.left = '';
                    ph.style.transform = '';
                    ph.style.marginBottom = '16px';
                } else {
                    ph.style.display = 'none';
                    ph.style.transform = '';
                    ph.style.left = '';
                    ph.style.position = '';
                }
            }
            if (lobRunning) {
                const names = { 1:'SESSION', 2:'PROCESS', 3:'BREAK' };
                const icons = { 1:'📚', 2:'🔄', 3:'☕' };
                const pn = el('fmLobdellPhaseName'); if (pn) pn.textContent = names[lobdellState.currentStep] || 'SESSION';
                const pi = el('fmLobdellPhaseIcon'); if (pi) pi.textContent = icons[lobdellState.currentStep] || '📚';
                const s = lobdellState.currentStep;
                const d1 = el('fmDot1'); if (d1) d1.className = 'fm-phase-dot' + (s > 1 ? ' done' : s === 1 ? ' active' : '');
                const d2 = el('fmDot2'); if (d2) d2.className = 'fm-phase-dot' + (s > 2 ? ' done' : s === 2 ? ' active' : '');
                const d3 = el('fmDot3'); if (d3) d3.className = 'fm-phase-dot' + (s === 3 ? ' active' : '');
            }

            // ── Big timer ──
            const bt = el('fmBigTime');
            const bl = el('fmBigLabel');
            if (lobRunning) {
                const mins = Math.floor(lobdellState.timeRemaining / 60);
                const secs = lobdellState.timeRemaining % 60;
                if (bt) { bt.textContent = String(mins).padStart(2,'0') + ':' + String(secs).padStart(2,'0'); bt.className = 'fmo-timer' + (lobPaused ? ' paused' : ''); }
                const names = { 1:'session', 2:'process', 3:'break' };
                if (bl) bl.textContent = lobPaused ? 'paused' : (names[lobdellState.currentStep] || 'session');
            } else if (taskRunning) {
                const todo = todos.find(t => t.id === activeTimerId);
                if (todo) {
                    let sec = (todo.accumulatedSeconds || 0);
                    if (todo.lastStartTime && !isPaused) sec += Math.ceil((Date.now() - todo.lastStartTime) / 1000);
                    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
                    const str = h > 0
                        ? String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0')
                        : String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
                    if (bt) { bt.textContent = str; bt.className = 'fmo-timer' + (isPaused ? ' paused' : ''); }
                    if (bl) bl.textContent = isPaused ? 'paused' : 'elapsed';
                }
            } else {
                if (bt) { bt.textContent = '--:--'; bt.className = 'fmo-timer'; }
                if (bl) bl.textContent = 'no timer running';
            }

            // ── Task row ──
            const td = el('fmTaskDot'), ts = el('focusTimerSubject'), tn = el('focusTimerTask'), te = el('focusTodoTimerDisplay');
            const teVal = document.getElementById('fmo-elapsed-val');
            if (taskRunning) {
                const todo = todos.find(t => t.id === activeTimerId);
                if (todo) {
                    if (ts) ts.textContent = todo.subject || 'STUDY';
                    if (tn) tn.textContent = todo.task || 'Untitled task';
                    if (td) td.className = 'fm-task-dot';
                }
                // Always compute task elapsed so left card stat stays live
                if (todo) {
                    let sec = (todo.accumulatedSeconds || 0);
                    if (todo.lastStartTime && !isPaused) sec += Math.ceil((Date.now() - todo.lastStartTime) / 1000);
                    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
                    const eStr = h > 0
                            ? String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0')
                            : String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');

                    // Show inline row only when Lobdell also running
                    if (lobRunning) {
                        if (te) { te.textContent = eStr; te.style.display = 'flex'; }
                        if (teVal) teVal.textContent = eStr;
                    } else {
                        if (te) te.style.display = 'none';
                    }
                } else {
                    if (te) te.style.display = 'none';
                }
            } else {
                if (ts) ts.textContent = 'NO TASK';
                if (tn) tn.textContent = 'tap ▶ to start tracking a task';
                if (td) td.className = 'fm-task-dot idle';
                if (te) te.style.display = 'none';
            }

            // ── Controls ──
            const sep = document.getElementById('fmControlsSep');
            // A: nothing
            if (!lobRunning && !taskRunning) {
                show('focusTodoStartBtn', true);  show('focusTodoPauseBtn', false); show('focusTodoResumeBtn', false); show('focusTodoStopBtn', false);
                show('fmLobdellPauseBtn', false); show('fmLobdellResumeBtn', false); show('fmLobdellStopBtn', false);
                if (sep) sep.style.display = 'none';
            }
            // B: task only
            else if (!lobRunning && taskRunning) {
                show('focusTodoStartBtn', false);
                show('focusTodoPauseBtn', !isPaused); show('focusTodoResumeBtn', isPaused); show('focusTodoStopBtn', true);
                show('fmLobdellPauseBtn', false); show('fmLobdellResumeBtn', false); show('fmLobdellStopBtn', false);
                if (sep) sep.style.display = 'none';
            }
            // C: Lobdell only
            else if (lobRunning && !taskRunning) {
                show('focusTodoStartBtn', true);  show('focusTodoPauseBtn', false); show('focusTodoResumeBtn', false); show('focusTodoStopBtn', false);
                show('fmLobdellPauseBtn', !lobPaused); show('fmLobdellResumeBtn', lobPaused); show('fmLobdellStopBtn', true);
                if (sep) sep.style.display = 'none';
            }
            // D: both running — one pause/resume controls both together, separate stops
            else {
                // Use Lobdell pause state as the combined pause indicator (they move together)
                show('focusTodoStartBtn', false); show('focusTodoStopBtn', true);
                show('focusTodoPauseBtn', false); show('focusTodoResumeBtn', false);
                show('fmLobdellPauseBtn', !lobPaused); show('fmLobdellResumeBtn', lobPaused); show('fmLobdellStopBtn', true);
                if (sep) sep.style.display = 'none';
            }
        }

                function fmUpdateLobdellStrip() {
            fmRenderState();
        }

        // Hook into Lobdell tick to update the strip
        const _origUpdateLobdellUI = typeof updateLobdellUI === 'function' ? updateLobdellUI : null;
        function updateLobdellUIWithFocus() {
            if (_origUpdateLobdellUI) _origUpdateLobdellUI();
            fmUpdateLobdellStrip();
        }

        // Sync focus mode state when opened
        const _origToggleFocusMode = toggleFocusMode;
        toggleFocusMode = function() {
            _origToggleFocusMode();
            const overlay = document.getElementById('focusOverlay');
            if (overlay && overlay.classList.contains('active')) {
                setTimeout(() => { if (typeof fmRenderState === 'function') fmRenderState(); }, 50);
            }
        };

        // Also start todos section timer → show cycle picker even outside focus mode
        const _origStartTimer = startTimer;
        startTimer = function(id) {
            _origStartTimer(id);
            // If we're inside focus mode, show cycle picker
            const overlay = document.getElementById('focusOverlay');
            if (overlay && overlay.classList.contains('active') && !lobdellState.isRunning) {
                // already handled by fmTapStartTodo — don't double-trigger
            }
        };

        // ==================== KEYBOARD SHORTCUTS ====================
        
        function toggleShortcutsHelp() {
            const dialog = document.getElementById('shortcutsDialog');
            dialog.classList.toggle('active');
        }

        function initializeKeyboardShortcuts() {
            document.addEventListener('keydown', (e) => {
                // Cmd/Ctrl+K for command palette (works even in inputs)
// Don't trigger other shortcuts if user is typing in an input
                if(e.target.matches('input,textarea,select,[contenteditable]')||e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented||e.target.closest('dialog,[role=dialog]'))return;
                const key = e.key.toLowerCase();
                
                // Navigation shortcuts
                if (key === 'f') {
                    e.preventDefault();
                    toggleFocusMode();
                } else if (key === 'arrowleft') {
                    e.preventDefault();
                    navigateDayBy(-1);
                } else if (key === 'arrowright') {
                    e.preventDefault();
                    navigateDayBy(1);
                } else if (key === 'h') {
                    e.preventDefault();
                    toggleCompletedBlocks();
                } else if (key === '?') {
                    e.preventDefault();
                    toggleShortcutsHelp();
                }
                
                // Quick actions
                else if (key === 't') {
                    e.preventDefault();
                    jump('todos');
                    document.getElementById('todoInput')?.focus();
                } else if (key === ' ' && !e.target.closest('button,a,[role=button]')) {
                    const lobdellVisible = document.getElementById('lobdellSection')?.classList.contains('v8-show');
                    const todosVisible = document.getElementById('todosSection')?.classList.contains('v8-show');

                    if (focusMode) {
                        e.preventDefault();
                        const lobPaused = lobdellState.isRunning && lobdellState.isPaused;
                        const lobRunning = lobdellState.isRunning && !lobdellState.isPaused;
                        // Toggle whatever is running in focus mode — both together if both active
                        if (lobRunning) lobdellPause();
                        else if (lobPaused) lobdellResume();
                        if (activeTimerId && !isPaused) pauseTimer();
                        else if (activeTimerId && isPaused) resumeTimer();
                        if (typeof fmRenderState === 'function') fmRenderState();
                    } else if (lobdellVisible) {
                        e.preventDefault();
                        // Only control lobdell timer when on that section
                        const lobPaused = lobdellState.isRunning && lobdellState.isPaused;
                        const lobRunning = lobdellState.isRunning && !lobdellState.isPaused;
                        if (lobRunning) lobdellPause();
                        else if (lobPaused) lobdellResume();
                    } else if (todosVisible) {
                        e.preventDefault();
                        // Only control task timer when on todos section
                        toggleFirstTimer();
                    }
                    // else: do nothing — don't interfere with timers from other sections
                } else if (key === 'l') {
                    e.preventDefault();
                    scrollToSection('lobdellSection');
                } else if (key === 'delete' || key === 'backspace') {
                    // Delete focused/hovered todo
                    e.preventDefault();
                    const focusedTodo = document.querySelector('.todo-item:hover, .todo-item:focus-within');
                    if (focusedTodo) {
                        const todoId = parseInt(focusedTodo.dataset.todoId);
                        if (todoId && confirm('Delete this todo?')) {
                            deleteTodo(todoId);
                        }
                    }
                }
                
                // Jump to sections
                else if (key === '1') {
                    e.preventDefault();
                    scrollToSection('scheduleSection');
                } else if (key === '2') {
                    e.preventDefault();
                    scrollToSection('todosSection');
                } else if (key === '3') {
                    e.preventDefault();
                    scrollToSection('lobdellSection');
                } else if (key === '4') {
                    e.preventDefault();
                    scrollToSection('attendanceSection');
                } else if (key === '5') {
                    e.preventDefault();
                    scrollToSection('analyticsSection');
                } else if (key === '6') {
                    e.preventDefault();
                    scrollToSection('settingsSection');
                }
                
                // Close dialogs
                else if (key === 'escape') {
                    e.preventDefault();
                    closeAllDialogs();
                }
            });
        }

        function navigateDayBy(delta) {
            const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
            const currentIndex = days.indexOf(currentDay);
            const newIndex = (currentIndex + delta + 7) % 7;
            selectDay(days[newIndex]);
        }

        function toggleFirstTimer() {
            const firstTodo = todos.find(t => !t.completed);
            if (firstTodo) {
                if (activeTimerId === firstTodo.id) {
                    stopTimer(firstTodo.id);
                } else {
                    startTimer(firstTodo.id);
                }
            }
        }

        function scrollToSection(sectionId) {
            const section = document.getElementById(sectionId);
            if (section) {
                section.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }

        // [v6.0 cleanup: scrollToTop removed - using bottom nav]

        function closeAllDialogs() {
            if (focusMode) {
                toggleFocusMode();
            }
            const dialog = document.getElementById('shortcutsDialog');
            if (dialog?.classList.contains('active')) {
                toggleShortcutsHelp();
            }
        }

        // ==================== NOTIFICATIONS SYSTEM ====================
        
        let notificationsEnabled = false;
        let notificationCheckInterval = null;
        let notificationWorker = null; // Web Worker for background notifications (Fix 4)

        function initializeNotifications() {
            stopNotificationChecks();
            notificationsEnabled = false;

            if (!settings.notifyBlockStart && !settings.notifyBreaks) {
                updateNotificationUI();
                return; // No notifications enabled
            }

            if (!('Notification' in window)) {
                updateNotificationUI();
                return;
            }

            if (Notification.permission === 'granted') {
                notificationsEnabled = true;
                startNotificationChecks();
            }

            updateNotificationUI();
        }

        function startNotificationChecks() {
            // Use Web Worker to avoid tab throttling (Fix 4: Background Notification Throttling)
            try {
                // Create worker from blob to keep single-file architecture
                const workerCode = `
                    let intervalId = null;
                    
                    self.addEventListener('message', function(e) {
                        if (e.data === 'start') {
                            if (intervalId) clearInterval(intervalId);
                            
                            // Send immediate tick
                            self.postMessage('tick');
                            
                            // Then tick every minute
                            intervalId = setInterval(() => {
                                self.postMessage('tick');
                            }, 60000);
                        } else if (e.data === 'stop') {
                            if (intervalId) {
                                clearInterval(intervalId);
                                intervalId = null;
                            }
                        }
                    });
                `;
                
                const blob = new Blob([workerCode], { type: 'application/javascript' });
                const workerUrl = URL.createObjectURL(blob);
                notificationWorker = new Worker(workerUrl);
                
                notificationWorker.addEventListener('message', function(e) {
                    if (e.data === 'tick') {
                        checkNotifications();
                    }
                });
                
                notificationWorker.postMessage('start');
                checkNotifications(); // Check immediately
            } catch (error) {
                console.warn('Web Worker not supported, falling back to setInterval:', error);
                // Fallback to regular interval if workers not supported
                notificationCheckInterval = setInterval(checkNotifications, 60000);
                checkNotifications();
            }
        }

        function stopNotificationChecks() {
            if (notificationWorker) {
                try {
                    notificationWorker.postMessage('stop');
                    notificationWorker.terminate();
                } catch (error) {
                    console.warn('Failed to stop notification worker:', error);
                }
                notificationWorker = null;
            }

            if (notificationCheckInterval) {
                clearInterval(notificationCheckInterval);
                notificationCheckInterval = null;
            }
        }

        function toggleNotificationMenu(event) {
            event.stopPropagation();
            const menu = document.getElementById('notificationMenu');
            const button = document.getElementById('notificationButton');
            if (!menu || !button) return;
            const isOpen = menu.classList.contains('active');
            closeNotificationMenu();
            if (!isOpen) {
                menu.classList.add('active');
                menu.setAttribute('aria-hidden', 'false');
                button.setAttribute('aria-expanded', 'true');
            }
        }

        function closeNotificationMenu() {
            const menu = document.getElementById('notificationMenu');
            const button = document.getElementById('notificationButton');
            if (!menu || !button) return;
            menu.classList.remove('active');
            menu.setAttribute('aria-hidden', 'true');
            button.setAttribute('aria-expanded', 'false');
        }

        function updateNotificationUI() {
            const statusEl = document.getElementById('notificationStatus');
            const dot = document.getElementById('notificationDot');
            const allowButton = document.getElementById('notificationAllowButton');
            const testButton = document.getElementById('notificationTestButton');

            if (!statusEl) return;

            let statusText = 'Status: Not supported';
            let permissionState = 'unsupported';

            if ('Notification' in window) {
                permissionState = Notification.permission;
                if (Notification.permission === 'granted') {
                    statusText = notificationsEnabled ? 'Status: Enabled' : 'Status: Allowed (paused)';
                } else if (Notification.permission === 'denied') {
                    statusText = 'Status: Blocked';
                } else {
                    statusText = 'Status: Needs permission';
                }
            }

            statusEl.textContent = statusText;

            if (dot) {
                dot.classList.toggle('active', permissionState === 'granted');
            }

            if (allowButton) {
                allowButton.disabled = permissionState !== 'default';
            }

            if (testButton) {
                testButton.disabled = permissionState !== 'granted';
            }
        }

        function requestNotificationPermission() {
            if (!('Notification' in window)) {
                showToast('Notifications not supported in this browser', 'warning');
                updateNotificationUI();
                return;
            }

            Notification.requestPermission().then(permission => {
                if (permission === 'granted') {
                    if (settings.notifyBlockStart || settings.notifyBreaks) {
                        notificationsEnabled = true;
                        startNotificationChecks();
                    } else {
                        notificationsEnabled = false;
                    }
                    showToast('Notifications allowed', 'success');
                } else if (permission === 'denied') {
                    showToast('Notifications blocked in browser settings', 'warning');
                } else {
                    showToast('Notification permission dismissed', 'info');
                }
                updateNotificationUI();
            }).catch(error => {
                console.warn('Notification permission error:', error);
                showToast('Unable to request notifications', 'error');
                updateNotificationUI();
            });
        }

        function sendTestNotification() {
            if (!('Notification' in window)) {
                showToast('Notifications not supported in this browser', 'warning');
                updateNotificationUI();
                return;
            }

            if (Notification.permission !== 'granted') {
                showToast('Allow notifications first', 'warning');
                updateNotificationUI();
                return;
            }

            new Notification('Test Notification', {
                body: 'Notifications are working.',
                icon: '🎯',
                badge: '📚',
                tag: 'study-app-test'
            });

            if (settings.notifySounds) {
                playNotificationSound();
            }

            showToast('Test notification sent', 'success');
            updateNotificationUI();
        }

        function checkNotifications() {
            if (!notificationsEnabled) return;
            
            const now = new Date();
            const today = getCurrentDayKey();
            const currentMinutes = now.getHours() * 60 + now.getMinutes();
            const data = scheduleData[today];
            
            if (!data || !data.slots) return;
            
            data.slots.forEach((slot, index) => {
                if (!slot.time.includes('-')) return;
                
                const [start, end] = slot.time.split('-');
                const [sh, sm] = start.split(':').map(Number);
                const startMin = sh * 60 + sm;
                
                // Check if block is starting now (within 1 minute)
                if (settings.notifyBlockStart && Math.abs(currentMinutes - startMin) === 0) {
                    sendNotification('Block Starting', `${slot.activity} begins now!`, 'info');
                }
                
                // Check if break reminder needed
                if (settings.notifyBreaks && slot.type === 'break' && Math.abs(currentMinutes - startMin) === 0) {
                    sendNotification('Break Time!', `Time for a break: ${slot.activity}`, 'success');
                }
                
                // Check for early reminder
                if (settings.reminderBefore > 0 && 
                    Math.abs(currentMinutes - (startMin - settings.reminderBefore)) === 0) {
                    sendNotification('Upcoming Block', `${slot.activity} starts in ${settings.reminderBefore} minutes`, 'warning');
                }
            });
        }

        function sendNotification(title, body, type = 'info', tag = null) {
            if (!notificationsEnabled) return;
            
            // Browser notification
            if ('Notification' in window && Notification.permission === 'granted') {
                new Notification(title, {
                    body: body,
                    icon: '🎯',
                    badge: '📚',
                    tag: tag || `study-app-${Date.now()}` // BUG FIX: Use unique tags
                });
            }
            
            // Sound effect if enabled
            if (settings.notifySounds) {
                playNotificationSound();
            }
            
            // Toast notification as backup
            showToast(`${title}: ${body}`, type);
        }

        function playNotificationSound() {
            // Create a simple beep sound
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            oscillator.frequency.value = 800;
            oscillator.type = 'sine';
            
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
            
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.3);
        }

        // ==================== PART 1: EXAM COUNTDOWN SYSTEM ====================
        let exams = [];
        
        function initializeExamCountdown() {
            loadExams();
            renderExamCountdown();
            // Within the last day the card counts down in hours and minutes, so it
            // has to repaint on its own rather than only when something changes.
            if (!window.__examTick) {
                window.__examTick = setInterval(() => { if (!document.hidden) renderExamCountdown(); }, 30000);
            }
        }

        function loadExams() {
            const saved = localStorage.getItem('exams_v1');
            if (saved) {
                try { exams = JSON.parse(saved); } catch (e) { exams = []; }
            }
            // Finished exams now stay on screen until they're rated. Exams that had
            // already dropped off under the old rule shouldn't all come back asking
            // for a rating, so anything over a week old when this first runs is
            // quietly archived. The v stamp makes it a one-time pass.
            const weekAgo = Date.now() - 7 * 86400000;
            let migrated = false;
            exams.forEach(e => {
                if (e.v) return;
                e.v = 2;
                if (!e.rating && examStartDate(e).getTime() < weekAgo) e.archived = true;
                migrated = true;
            });
            if (migrated) saveExams();
        }

        // Dates are stored "YYYY-MM-DD" and times "HH:MM". new Date("2026-09-09")
        // parses as UTC midnight — 05:30 in India — which is why an exam on the day
        // still read "1 day left", and why it vanished the next morning. Always
        // build the moment in local time.
        function examStartDate(exam) {
            const [y, m, d] = String(exam.date || '').split('-').map(Number);
            const [hh, mm] = exam.time ? String(exam.time).split(':').map(Number) : [0, 0];
            return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0);
        }

        function rateExam(id, rating) {
            const exam = exams.find(e => e.id === id);
            if (!exam) return;
            exam.rating = rating;
            exam.ratedAt = new Date().toISOString();
            saveExams(); renderExamCountdown();
            showToast(`${exam.subject || 'Exam'} logged — ${EXAM_RATINGS[rating - 1].label.toLowerCase()} ${EXAM_RATINGS[rating - 1].icon}`, 'success');
        }
        const EXAM_RATINGS = [
            { icon: '😣', label: 'Terrible' }, { icon: '😕', label: 'Not great' }, { icon: '😐', label: 'Okay' },
            { icon: '🙂', label: 'Good' },     { icon: '🤩', label: 'Nailed it' }
        ];
        
        function saveExams() {
            localStorage.setItem('exams_v1', JSON.stringify(exams));
        }

        // ==================== MARKS TRACKER (SGPA / CGPA / TARGET PLANNER) ====================
        // 10-point scale: O=10 A+=9 A=8 B+=7 B=6 C=5 D=4 F/E=0, S=Satisfactory (non-GPA)
        // Some portals show "E" (not "F") as the fail/reappear grade, so both map to 0.
        const MARKS_GRADE_POINTS = { 'O': 10, 'A+': 9, 'A': 8, 'B+': 7, 'B': 6, 'C': 5, 'D': 4, 'E': 0, 'F': 0 };
        const MARKS_GRADE_ORDER = ['O', 'A+', 'A', 'B+', 'B', 'C', 'D', 'E', 'F', 'S'];
        const MARKS_FAIL_GRADES = ['E', 'F'];
        // Grades usable as a target (excludes fails and S), ascending
        const MARKS_TARGETABLE = ['D', 'C', 'B', 'B+', 'A', 'A+', 'O'];

        // Grade cutoffs (minimum marks out of 100), on an absolute scale. The A boundary is
        // an estimate, so edit the cutoffs if a real result contradicts it and everything re-solves.
        const MARKS_DEFAULT_CUTOFFS = { 'O': 90, 'A+': 80, 'A': 65, 'B+': 59, 'B': 50, 'C': 40, 'D': 35 };
        const MARKS_CUTOFFS_VERSION = 2; // bump when defaults change, to refresh saved copies

        // Reappear: the end term is retaken and REPLACES mid term + end term. The combined
        // (mid + end) weight is pooled and split across the end-term components in proportion
        // to their original end-term weights; attendance and CA carry over untouched.
        const marksIsEndComp = c => /end\s*term|\bete\b/i.test(c.label || '');
        const marksIsMidComp = c => /mid\s*term|\bmte\b/i.test(c.label || '');

        function marksEffectiveWeight(subj, comp) {
            const w = parseFloat(comp.weight) || 0;
            if (!subj.reappearMode) return w;
            const comps = subj.components || [];
            const ends = comps.filter(marksIsEndComp);
            if (!ends.length) return w;                 // nothing to fold into
            if (marksIsMidComp(comp)) return 0;          // mid term is replaced
            if (!marksIsEndComp(comp)) return w;         // attendance / CA carry over
            const endSum = ends.reduce((s, c) => s + (parseFloat(c.weight) || 0), 0);
            const midSum = comps.filter(marksIsMidComp).reduce((s, c) => s + (parseFloat(c.weight) || 0), 0);
            return endSum > 0 ? (w / endSum) * (endSum + midSum) : w;
        }

        // Component weightage presets (weights are out of 100 across the whole subject)
        const MARKS_PRESETS = {
            theoryMte:   { label: 'Theory + MTE',    comps: [['Attendance', 5], ['CA', 25], ['Mid Term', 20], ['End Term', 50]] },
            theoryNoMte: { label: 'Theory, no MTE',  comps: [['Attendance', 5], ['CA', 50], ['End Term', 45]] },
            practical:   { label: 'Lab / Practical', comps: [['Attendance', 5], ['CA', 45], ['Practical End Term', 50]] }
        };

        let marksState = { semesters: [], improveThreshold: 7, cutoffs: null };
        let marksExpanded = {}; // { [subjectId]: true } — which component editors are open

        function initializeMarksTracker() {
            loadMarksState();
            renderMarks();
        }

        // A new marks book starts with no semesters. Add them with + Add Semester.
        const MARKS_SEED_VERSION = 5;
        const MARKS_DEFAULT_CHANCES = 5; // reappear/improvement attempts allowed per subject
        const MARKS_PASS_MARK = 40;      // below 40/100 is a fail

        function getDefaultMarksSeed() {
            return {
                semesters: [],
                improveThreshold: 7,
                cutoffs: Object.assign({}, MARKS_DEFAULT_CUTOFFS),
                cutoffsVersion: MARKS_CUTOFFS_VERSION,
                seedVersion: MARKS_SEED_VERSION
            };
        }

        function loadMarksState() {
            try {
                const saved = localStorage.getItem('marksState_v1');
                if (saved) {
                    const parsed = JSON.parse(saved);
                    if (parsed && Array.isArray(parsed.semesters)) {
                        marksState = Object.assign({ improveThreshold: 7, cutoffs: null }, parsed);
                    }
                } else {
                    marksState = getDefaultMarksSeed();
                }
            } catch (e) { console.warn('marks state load failed', e); }
            // Migrate older saved shapes forward
            if (!marksState.cutoffs || (marksState.cutoffsVersion || 0) < MARKS_CUTOFFS_VERSION) {
                // Only overwrite cutoffs the user hasn't customised themselves
                marksState.cutoffs = Object.assign({}, MARKS_DEFAULT_CUTOFFS);
                marksState.cutoffsVersion = MARKS_CUTOFFS_VERSION;
            }
            marksState.semesters.forEach(sem => {
                if (sem.targetSGPA === undefined) sem.targetSGPA = null;
                sem.subjects.forEach(s => {
                    if (!Array.isArray(s.components)) s.components = [];
                    if (s.reappearMode === undefined) s.reappearMode = false;
                    if (s.chancesTotal == null) s.chancesTotal = MARKS_DEFAULT_CHANCES;
                    if (s.chancesUsed == null) s.chancesUsed = s.reappearMode ? 1 : 0;
                    if (s.locked === undefined) s.locked = false;
                    if (s.difficulty == null) s.difficulty = 3;
                    if (s.plannedRetake === undefined) s.plannedRetake = null;
                });
            });

            if ((marksState.seedVersion || 1) < MARKS_SEED_VERSION) marksState.seedVersion = MARKS_SEED_VERSION;
            saveMarksState();
        }

        function saveMarksState() {
            localStorage.setItem('marksState_v1', JSON.stringify(marksState));
        }

        function marksEscapeHtml(s) {
            if (s == null) return '';
            return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        }

        function marksFindSubject(semId, subjId) {
            const sem = marksState.semesters.find(s => s.id === semId);
            if (!sem) return {};
            return { sem, subj: sem.subjects.find(s => s.id === subjId) };
        }

        function marksGradeOptions(selected) {
            const opts = ['<option value=""' + (selected ? '' : ' selected') + '>Auto</option>'];
            MARKS_GRADE_ORDER.forEach(g => {
                opts.push(`<option value="${g}" ${selected === g ? 'selected' : ''}>${g}</option>`);
            });
            return opts.join('');
        }

        // ---- Marks math ----------------------------------------------------
        // Each component contributes (scored / total) * effective weight to a 100-point score.
        function marksComponentContribution(subj, c) {
            const scored = parseFloat(c.scored), total = parseFloat(c.total);
            const weight = marksEffectiveWeight(subj, c);
            if (!Number.isFinite(scored) || !Number.isFinite(total) || total <= 0 || scored < 0 || scored > total || !Number.isFinite(weight) || weight < 0 || weight > 100) return 0;
            return (scored / total) * weight;
        }

        function marksComponentEntered(c) {
            return c.scored !== null && c.scored !== '' && c.scored !== undefined
                && c.total !== null && c.total !== '' && c.total !== undefined
                && Number.isFinite(Number(c.scored)) && Number.isFinite(Number(c.total))
                && Number(c.total) > 0 && Number(c.scored) >= 0 && Number(c.scored) <= Number(c.total)
                && Number.isFinite(Number(c.weight)) && Number(c.weight) >= 0 && Number(c.weight) <= 100;
        }

        function marksSubjectProgress(subj) {
            const comps = subj.components || [];
            let earned = 0, enteredWeight = 0, pendingWeight = 0, totalWeight = 0;
            comps.forEach(c => {
                const w = marksEffectiveWeight(subj, c);
                totalWeight += w;
                if (w === 0) return; // replaced by the reappear end term — ignore entirely
                if (marksComponentEntered(c)) { earned += marksComponentContribution(subj, c); enteredWeight += w; }
                else pendingWeight += w;
            });
            return {
                earned, enteredWeight, pendingWeight, totalWeight,
                hasComponents: comps.length > 0,
                complete: comps.length > 0 && pendingWeight === 0 && Math.abs(totalWeight - 100) <= .01,
                maxPossible: earned + pendingWeight
            };
        }

        function deriveGradeFromMarks(total) {
            const sorted = Object.entries(marksState.cutoffs).sort((a, b) => b[1] - a[1]);
            for (const [g, cut] of sorted) { if (total >= cut) return g; }
            return 'E';
        }

        function marksNeededForGrade(grade) {
            const c = marksState.cutoffs[grade];
            return c === undefined ? null : c;
        }

        // The grade used in GPA math: a manual grade always wins; otherwise it's derived
        // from components, but only once every component has marks entered.
        function marksEffectiveGrade(subj) {
            if (subj.grade) return subj.grade;
            const p = marksSubjectProgress(subj);
            return p.complete ? deriveGradeFromMarks(p.earned) : null;
        }

        function computeSGPA(subjects) {
            let weighted = 0, creditSum = 0;
            subjects.forEach(s => {
                const grade = marksEffectiveGrade(s);
                if (!grade || grade === 'S') return;
                const gp = MARKS_GRADE_POINTS[grade];
                if (gp === undefined) return;
                const cr = parseFloat(s.credits) || 0;
                weighted += gp * cr;
                creditSum += cr;
            });
            return creditSum > 0 ? weighted / creditSum : null;
        }

        function computeOverallCGPA() {
            return computeSGPA(marksState.semesters.reduce((acc, sem) => acc.concat(sem.subjects), []));
        }

        function marksGradeLabelForThreshold(val) {
            const entries = Object.entries(MARKS_GRADE_POINTS).sort((a, b) => b[1] - a[1]);
            for (const [g, gp] of entries) { if (val >= gp) return g; }
            return 'E';
        }

        // ---- Reappear / improvement chances --------------------------------
        // Each subject allows 5 attempts. A graded subject is not necessarily finished: if the grade is
        // weak and chances remain, it can still be improved. Only "locked" (your call) or
        // running out of chances truly settles it.
        function marksChancesLeft(subj) {
            const total = subj.chancesTotal == null ? MARKS_DEFAULT_CHANCES : subj.chancesTotal;
            return Math.max(0, total - (subj.chancesUsed || 0));
        }

        // A failed subject gets REAPPEAR attempts; a passed one gets IMPROVEMENT attempts.
        // The mechanics are the same (retake the end term), the words are not — and
        // "reappear" must never be shown against a subject that actually passed.
        function marksAttemptKind(subj) {
            const g = marksEffectiveGrade(subj);
            if (!g || g === 'S') return null;
            return MARKS_FAIL_GRADES.includes(g) ? 'reappear' : 'improvement';
        }

        function marksAttemptWord(subj, caps) {
            const k = marksAttemptKind(subj);
            const w = k === 'reappear' ? 'reappear' : 'improvement';
            return caps ? w.charAt(0).toUpperCase() + w.slice(1) : w;
        }

        // Graded, not locked, still weak, and chances remain -> worth retaking
        function marksIsImprovable(subj) {
            if (subj.locked) return false;
            const g = marksEffectiveGrade(subj);
            if (!g || g === 'S') return false;
            const gp = MARKS_GRADE_POINTS[g];
            if (gp === undefined) return false;
            return gp < marksState.improveThreshold && marksChancesLeft(subj) > 0;
        }

        // Truly done: you locked it, or there are no attempts left to use
        function marksIsSettled(subj) {
            const g = marksEffectiveGrade(subj);
            if (!g) return false;
            return !!subj.locked || !marksIsImprovable(subj);
        }

        // ---- Difficulty (effort weighting) ----------------------------------
        // Credits say what a grade step is WORTH; difficulty says what it COSTS. Without it
        // the planner assumes every subject is equally hard, which it obviously isn't.
        const MARKS_DIFFICULTY = { 1: 'Easy', 2: 'Light', 3: 'Normal', 4: 'Hard', 5: 'Brutal' };
        function marksDifficulty(subj) {
            const d = parseInt(subj.difficulty, 10);
            return (isNaN(d) || d < 1 || d > 5) ? 3 : d;
        }

        // ---- Retake ladder ---------------------------------------------------
        // What each realistic outcome of a retake is actually worth. Passing a failed
        // subject is a completely different job from acing it, so show the whole ladder
        // instead of quoting only the grade that happens to hit the target.
        function marksRetakeLadder(subj) {
            const totalCredits = marksState.semesters.reduce((a, sem) =>
                a + sem.subjects.reduce((b, s) => b + (parseFloat(s.credits) || 0), 0), 0);
            const g = marksEffectiveGrade(subj);
            const gpNow = MARKS_GRADE_POINTS[g] || 0;
            const cr = parseFloat(subj.credits) || 0;
            if (!totalCredits) return [];
            return MARKS_TARGETABLE
                .filter(x => MARKS_GRADE_POINTS[x] > gpNow)
                .map(x => ({
                    grade: x,
                    gp: MARKS_GRADE_POINTS[x],
                    gain: (MARKS_GRADE_POINTS[x] - gpNow) * cr / totalCredits,
                    note: x === 'D' ? 'just pass' : ''
                }));
        }

        function setPlannedRetake(semId, subjId, grade) {
            const { subj } = marksFindSubject(semId, subjId);
            if (!subj) return;
            subj.plannedRetake = (subj.plannedRetake === grade) ? null : grade;
            saveMarksState(); renderMarks();
        }

        function setSubjectDifficulty(semId, subjId, value) {
            const { subj } = marksFindSubject(semId, subjId);
            if (!subj) return;
            subj.difficulty = parseInt(value, 10) || 3;
            saveMarksState(); renderMarks();
        }

        // The grade a subject is assumed to end on: a planned retake overrides the current one
        function marksPlannedGrade(subj) {
            const cur = marksEffectiveGrade(subj);
            if (subj.plannedRetake && MARKS_GRADE_POINTS[subj.plannedRetake] > (MARKS_GRADE_POINTS[cur] || 0)) {
                return subj.plannedRetake;
            }
            return cur;
        }

        // ---- Cutoff calibration ---------------------------------------------
        // The marks->grade cutoffs started as my estimate. Every published grade with full
        // component marks brackets them tighter: a subject that scored M and got grade G
        // proves cutoff(G) <= M, and cutoff(anything above G) > M. This derives those
        // brackets from your own results so the guesswork shrinks as data arrives.
        function marksCalibrateCutoffs() {
            const order = ['E', 'D', 'C', 'B', 'B+', 'A', 'A+', 'O'];
            const obs = [];
            marksState.semesters.forEach(sem => sem.subjects.forEach(s => {
                if (!s.grade || s.grade === 'S') return;        // must be a real published grade
                if (order.indexOf(s.grade) < 0) return;
                const p = marksSubjectProgress(s);
                if (!p.complete) return;                        // and every component entered
                obs.push({ grade: s.grade, marks: p.earned, code: marksCode(s) });
            }));

            const out = {};
            order.forEach((g, i) => {
                if (g === 'E') return;
                const atG = obs.filter(o => o.grade === g).map(o => o.marks);
                const below = obs.filter(o => order.indexOf(o.grade) < i).map(o => o.marks);
                const hi = atG.length ? Math.min(...atG) : null;      // cutoff <= lowest mark that got G
                let lo = below.length ? Math.max(...below) : null;    // cutoff  > highest mark that got less
                // The university's own pass rule is a hard constraint: below 40 is a fail,
                // so the lowest passing grade can never sit under 40.
                if (g === 'D') lo = Math.max(lo == null ? 0 : lo, MARKS_PASS_MARK);

                // Only move a cutoff we've actually SEEN that grade for. With no sample the
                // bracket is open-ended upward and any "estimate" would just be the grade
                // below it, which would wrongly drag the cutoff down.
                let estimate = null;
                if (hi != null) estimate = (lo != null) ? (lo + hi) / 2 : hi;

                const cur = marksState.cutoffs[g];
                const inside = (lo == null || cur > lo) && (hi == null || cur <= hi);
                out[g] = { lo, hi, estimate, samples: atG.length, current: cur, inside,
                           width: (lo != null && hi != null) ? hi - lo : null };
            });
            return { brackets: out, observations: obs.length };
        }

        function showCalibrateModal() {
            const { brackets, observations } = marksCalibrateCutoffs();
            const order = ['O', 'A+', 'A', 'B+', 'B', 'C', 'D'];
            const rows = order.map(g => {
                const b = brackets[g] || {};
                const range = (b.lo != null || b.hi != null)
                    ? `${b.lo != null ? '>' + b.lo.toFixed(1) : '—'} and ${b.hi != null ? '≤' + b.hi.toFixed(1) : '—'}`
                    : '<span style="color:var(--text-tertiary);">no data</span>';
                const tone = b.estimate == null ? 'muted' : (b.width != null && b.width < 6 ? 'tight' : 'loose');
                return `<tr>
                    <td style="font-weight:700;">${g}</td>
                    <td>${b.current != null ? b.current : '—'}</td>
                    <td>${range}</td>
                    <td class="cal-${tone}">${b.estimate != null ? b.estimate.toFixed(1) : '—'}</td>
                    <td style="font-size:10px;color:${b.inside === false ? '#f87171' : 'var(--text-tertiary)'};">
                        ${b.estimate == null ? 'never seen — kept' : (b.inside ? 'current fits' : 'current is outside')}
                    </td>
                </tr>`;
            }).join('');
            const modal = document.createElement('div');
            modal.className = 'auth-modal active';
            modal.id = 'calibrateModal';
            modal.innerHTML = `
                <div class="auth-modal-content" style="max-width:540px;max-height:88vh;overflow-y:auto;">
                    <button class="auth-modal-close" onclick="this.closest('.auth-modal').remove()">×</button>
                    <h3 style="margin-bottom:6px;color:var(--accent-primary);">🎯 Calibrate cutoffs</h3>
                    <p style="font-size:12px;color:var(--text-tertiary);margin-bottom:14px;line-height:1.6;">
                        Derived from <strong>${observations}</strong> of your own published grades that have full component marks.
                        A subject that scored M and got grade G proves the cutoff for G is at or below M,
                        and every higher grade's cutoff is above M. Narrow brackets are solid; wide ones are still a guess.
                    </p>
                    <div style="overflow-x:auto;">
                    <table class="marks-comp-table cal-table">
                        <thead><tr><th>Grade</th><th>Using</th><th>Your results say</th><th>Best estimate</th><th></th></tr></thead>
                        <tbody>${rows}</tbody>
                    </table>
                    </div>
                    <button class="btn btn-primary" onclick="applyCalibration()" style="width:100%;margin-top:14px;">Apply estimates</button>
                    <p style="font-size:10px;color:var(--text-tertiary);margin-top:8px;text-align:center;">
                        Grades with no data keep their current value. Re-run after each term and the brackets tighten.
                    </p>
                </div>`;
            document.body.appendChild(modal);
        }

        function applyCalibration() {
            const { brackets } = marksCalibrateCutoffs();
            const next = Object.assign({}, marksState.cutoffs);
            Object.entries(brackets).forEach(([g, b]) => {
                // Grades we've never observed keep whatever they had
                if (b.estimate != null) next[g] = Math.round(b.estimate * 10) / 10;
            });
            const order = ['D', 'C', 'B', 'B+', 'A', 'A+', 'O'];
            next['D'] = Math.max(next['D'] == null ? MARKS_PASS_MARK : next['D'], MARKS_PASS_MARK);
            // Keep the ladder monotonic — a higher grade can never need fewer marks
            for (let i = 1; i < order.length; i++) {
                if (next[order[i]] <= next[order[i - 1]]) next[order[i]] = next[order[i - 1]] + 0.1;
            }
            marksState.cutoffs = next;
            marksState.cutoffsVersion = MARKS_CUTOFFS_VERSION;
            saveMarksState(); renderMarks();
            document.getElementById('calibrateModal')?.remove();
            showToast('Cutoffs recalibrated from your results', 'success');
        }

        // ---- Credit-weighted allocation -------------------------------------
        // Asking every subject for the same grade is bad advice: one grade step is worth
        // (step x credits) points, so a step on a 4-credit subject is worth 4x the same step
        // on a 1-credit one — for roughly the same effort. Every step in the ladder below is
        // exactly +1 grade point, so "fewest grade steps to reach the target" is achieved by
        // always pushing the highest-credit subject that still has headroom. Low-credit
        // subjects get left at whatever their marks already imply.
        const MARKS_LADDER = ['E', 'D', 'C', 'B', 'B+', 'A', 'A+', 'O'];

        function marksAllocateTargets(items, fixedPoints, requiredPoints) {
            const gp = g => MARKS_GRADE_POINTS[g] || 0;
            const alloc = items.map(it => {
                const p = it.progress;
                // Floor = what you'd get scoring nothing more. Ceiling = everything remaining perfect.
                const floorG = p.hasComponents ? deriveGradeFromMarks(p.earned) : 'E';
                const ceilG = p.hasComponents ? deriveGradeFromMarks(p.maxPossible) : 'O';
                let fi = MARKS_LADDER.indexOf(floorG); if (fi < 0) fi = 0;
                let ci = MARKS_LADDER.indexOf(ceilG); if (ci < 0) ci = MARKS_LADDER.length - 1;
                if (ci < fi) ci = fi;
                return { it, idx: fi, floorIdx: fi, ceilIdx: ci,
                         cr: parseFloat(it.subj.credits) || 0, diff: marksDifficulty(it.subj) };
            });

            let pts = fixedPoints + alloc.reduce((s, a) => s + gp(MARKS_LADDER[a.idx]) * a.cr, 0);
            let guard = 0;
            while (pts < requiredPoints - 1e-9 && guard++ < 1000) {
                // Best value for effort: a step is worth (credits) points and costs
                // (difficulty), so spend the next step where credits/difficulty is highest.
                // Ties go to whichever is furthest behind, so a tier lifts evenly instead
                // of one subject being maxed out.
                let best = null, bestVal = -1;
                alloc.forEach(a => {
                    if (a.idx >= a.ceilIdx) return;
                    const val = a.cr / a.diff;
                    if (val > bestVal || (val === bestVal && best && a.idx < best.idx)) { best = a; bestVal = val; }
                });
                if (!best) break;
                const before = gp(MARKS_LADDER[best.idx]);
                best.idx++;
                pts += (gp(MARKS_LADDER[best.idx]) - before) * best.cr;
            }
            return { alloc, feasible: pts >= requiredPoints - 1e-9, points: pts };
        }

        // Turn an allocation into per-subject advice
        function marksBuildOpenRows(items, fixedPoints, requiredPoints) {
            const { alloc, feasible } = marksAllocateTargets(items, fixedPoints, requiredPoints);
            const rows = alloc.map(a => {
                const { it } = a;
                const p = it.progress;
                const neededGrade = MARKS_LADDER[a.idx];
                const pushed = a.idx > a.floorIdx;
                const neededMarks = marksNeededForGrade(neededGrade);
                let status, detail, requiredPct = null;

                if (!p.hasComponents) {
                    status = 'setup'; detail = 'Add components to plan';
                } else if (!pushed) {
                    // Its own marks already carry it; effort is better spent elsewhere
                    status = 'coast';
                    detail = `${a.cr} credit${a.cr === 1 ? '' : 's'}${a.diff >= 4 ? ', ' + MARKS_DIFFICULTY[a.diff].toLowerCase() : ''} — already on ${neededGrade}, no push needed`;
                } else if (neededMarks === null) {
                    status = 'setup'; detail = 'No cutoff set for ' + neededGrade;
                } else if (p.earned >= neededMarks) {
                    status = 'secured'; detail = `${neededGrade} already secured at ${p.earned.toFixed(1)}`;
                } else if (p.pendingWeight <= 0) {
                    status = 'missed'; detail = `Finished at ${p.earned.toFixed(1)}, needed ${neededMarks}`;
                } else if (p.maxPossible < neededMarks - 1e-9) {
                    // Genuinely out of reach for THIS subject — even full marks fall short
                    status = 'impossible';
                    detail = `Even full marks only reaches ${p.maxPossible.toFixed(1)} (${deriveGradeFromMarks(p.maxPossible)}) — ${neededGrade} is gone`;
                } else {
                    const need = neededMarks - p.earned;
                    requiredPct = (need / p.pendingWeight) * 100;
                    status = 'needs';
                    // At the top of its ladder: worth saying so, but it's still achievable
                    detail = (a.idx >= a.ceilIdx && neededGrade === 'O')
                        ? `Everything you've got — ${need.toFixed(1)} more marks, ${requiredPct.toFixed(0)}% of what's left`
                        : `${need.toFixed(1)} more marks — score ${requiredPct.toFixed(0)}% of what's left`;
                }
                return { sem: it.sem, subj: it.subj, progress: p, neededGrade, neededMarks,
                         status, detail, requiredPct, credits: a.cr, pushed, difficulty: a.diff,
                         value: a.cr / a.diff };
            });
            // Where your effort actually pays: value-for-effort, pushes first
            rows.sort((a, b) => (b.pushed - a.pushed) || (b.value - a.value) || (b.credits - a.credits));
            return { rows, feasible };
        }

        // ---- Target planner ------------------------------------------------
        // Three buckets: settled subjects contribute fixed points; in-progress subjects get a
        // required pace on their remaining components; improvable subjects (graded but weak,
        // chances left) get told which retake grade would reach the target and what it gains.
        function marksPlanSemester(sem) {
            const target = parseFloat(sem.targetSGPA);
            const totalCredits = sem.subjects.reduce((s, x) => s + (parseFloat(x.credits) || 0), 0);
            if (isNaN(target) || totalCredits <= 0) return null;

            // Current standing across everything that already has a grade
            let gradedWeighted = 0, gradedCredits = 0;
            sem.subjects.forEach(subj => {
                const g = marksEffectiveGrade(subj);
                if (!g || g === 'S') return;
                const cr = parseFloat(subj.credits) || 0;
                gradedWeighted += (MARKS_GRADE_POINTS[g] || 0) * cr;
                gradedCredits += cr;
            });

            // Improvement options: what retake grade would get this semester to target
            const improvable = sem.subjects.filter(marksIsImprovable).map(subj => {
                const cr = parseFloat(subj.credits) || 0;
                const nowGrade = marksEffectiveGrade(subj);
                const gpNow = MARKS_GRADE_POINTS[nowGrade] || 0;
                const sgpaWith = gp => gradedCredits > 0
                    ? (gradedWeighted - gpNow * cr + gp * cr) / gradedCredits : null;
                let neededGrade = null;
                for (const g of MARKS_TARGETABLE) {
                    if (MARKS_GRADE_POINTS[g] <= gpNow) continue;
                    const s = sgpaWith(MARKS_GRADE_POINTS[g]);
                    if (s !== null && s >= target - 1e-9) { neededGrade = g; break; }
                }
                const bestSgpa = sgpaWith(10);
                const maxGain = bestSgpa !== null ? bestSgpa - (gradedWeighted / gradedCredits) : 0;
                const gainAtNeeded = neededGrade
                    ? sgpaWith(MARKS_GRADE_POINTS[neededGrade]) - (gradedWeighted / gradedCredits) : null;
                return {
                    subj, nowGrade, credits: cr, chancesLeft: marksChancesLeft(subj),
                    neededGrade, gainAtNeeded, maxGain,
                    enoughAlone: neededGrade !== null
                };
            });

            let lockedPoints = 0, openCredits = 0;
            const open = [];
            sem.subjects.forEach(subj => {
                const cr = parseFloat(subj.credits) || 0;
                // Settled subjects contribute fixed points; anything still ungraded is "open"
                // and gets a required pace on its remaining components.
                if (marksEffectiveGrade(subj)) lockedPoints += (MARKS_GRADE_POINTS[marksEffectiveGrade(subj)] || 0) * cr;
                else { openCredits += cr; open.push(subj); }
            });

            const remainingPoints = target * totalCredits - lockedPoints;
            const perCreditGP = openCredits > 0 ? remainingPoints / openCredits : null;

            // Credit-weighted, not evenly spread
            const built = marksBuildOpenRows(
                open.map(subj => ({ sem, subj, progress: marksSubjectProgress(subj) })),
                lockedPoints, target * totalCredits);
            const rows = built.rows;

            const currentSGPA = gradedCredits > 0 ? gradedWeighted / gradedCredits : null;
            return { target, totalCredits, lockedPoints, openCredits, perCreditGP, rows,
                     improvable, currentSGPA, gradedCredits };
        }

        // ---- Overall CGPA planner ------------------------------------------
        // Same idea as the semester planner, but the scope is every subject in every term —
        // which is the number that actually decides your degree. Movable credits = subjects
        // still ungraded PLUS (optionally) graded-but-improvable ones you could retake.
        function marksPlanOverall() {
            const target = parseFloat(marksState.targetCGPA);
            const withRetakes = marksState.planWithRetakes !== false;
            const all = [];
            marksState.semesters.forEach(sem => sem.subjects.forEach(subj => all.push({ sem, subj })));
            const totalCredits = all.reduce((a, x) => a + (parseFloat(x.subj.credits) || 0), 0);
            if (isNaN(target) || totalCredits <= 0) return null;

            let fixedPoints = 0, movableCredits = 0, ceilingPoints = 0;
            let currentPoints = 0, gradedCredits = 0;
            const open = [], improv = [];
            all.forEach(entry => {
                const { subj } = entry;
                const cr = parseFloat(subj.credits) || 0;
                const g = marksEffectiveGrade(subj);
                if (g && g !== 'S') { currentPoints += (MARKS_GRADE_POINTS[g] || 0) * cr; gradedCredits += cr; }
                if (!g) {                                   // still in progress
                    open.push(entry); movableCredits += cr; ceilingPoints += 10 * cr;
                } else if (withRetakes && marksIsImprovable(subj)) {
                    improv.push(entry); movableCredits += cr; ceilingPoints += 10 * cr;
                } else {                                    // settled / locked / out of chances
                    const gp = (MARKS_GRADE_POINTS[g] || 0);
                    fixedPoints += gp * cr; ceilingPoints += gp * cr;
                }
            });

            const requiredPoints = target * totalCredits;
            const maxCGPA = ceilingPoints / totalCredits;
            const possible = requiredPoints <= ceilingPoints + 1e-9;
            const perCreditGP = movableCredits > 0 ? (requiredPoints - fixedPoints) / movableCredits : null;
            const gradeFor = gp => MARKS_TARGETABLE.find(g => MARKS_GRADE_POINTS[g] >= gp - 1e-9) || null;

            // Subjects still being marked — allocated by credit weight, so the heavy
            // subjects get pushed and the light ones are left alone. Improvable subjects
            // are held at their CURRENT grade here: retakes are a choice, shown separately,
            // not something the plan quietly assumes you'll do.
            // A retake you've actually committed to (picked from the ladder) counts;
            // one you haven't is not silently assumed.
            const improvableNowPoints = improv.reduce((s, { subj }) => {
                const g = marksPlannedGrade(subj);
                return s + (MARKS_GRADE_POINTS[g] || 0) * (parseFloat(subj.credits) || 0);
            }, 0);
            const plannedRetakes = improv.filter(({ subj }) => subj.plannedRetake &&
                MARKS_GRADE_POINTS[subj.plannedRetake] > (MARKS_GRADE_POINTS[marksEffectiveGrade(subj)] || 0));
            const built = marksBuildOpenRows(
                open.map(({ sem, subj }) => ({ sem, subj, progress: marksSubjectProgress(subj) })),
                fixedPoints + improvableNowPoints, requiredPoints);
            const rows = built.rows;
            const reachableWithoutRetakes = built.feasible;

            // Old subjects you could retake: does the current grade already clear the bar?
            const improvable = improv.map(({ sem, subj }) => {
                const g = marksEffectiveGrade(subj);
                const gpNow = MARKS_GRADE_POINTS[g] || 0;
                const cr = parseFloat(subj.credits) || 0;
                const neededGrade = gradeFor(perCreditGP);
                const alreadyOk = perCreditGP !== null && gpNow >= perCreditGP - 1e-9;
                const gain = neededGrade ? (MARKS_GRADE_POINTS[neededGrade] - gpNow) * cr / totalCredits : 0;
                const maxGain = (10 - gpNow) * cr / totalCredits;
                return {
                    sem, subj, nowGrade: g, credits: cr, chancesLeft: marksChancesLeft(subj),
                    neededGrade, alreadyOk, gain, maxGain,
                    status: alreadyOk ? 'secured' : (neededGrade ? 'needs' : 'impossible'),
                    detail: alreadyOk
                        ? `${g} already clears the bar — no retake needed`
                        : neededGrade
                            ? `${marksAttemptWord(subj)} to ${neededGrade} (+${gain.toFixed(2)} CGPA)`
                            : 'even O is not enough'
                };
            }).sort((a, b) => b.maxGain - a.maxGain);

            return {
                target, totalCredits, fixedPoints, movableCredits, ceilingPoints,
                perCreditGP, maxCGPA, possible, withRetakes, rows, improvable,
                reachableWithoutRetakes, plannedRetakes,
                currentCGPA: gradedCredits > 0 ? currentPoints / gradedCredits : null,
                gradedCredits, openCount: open.length, improvableCount: improv.length
            };
        }

        // ---- What-If scenarios ----------------------------------------------
        // A forward sandbox: pick hypothetical grades and watch the CGPA move. Nothing
        // here touches your real data — the planner works backwards from a target, this
        // works forwards from guesses, and combinations are where it gets interesting
        // (your three E's interact, so one-subject-at-a-time can't answer it).
        let marksScenario = { on: false, grades: {} };

        function marksScenarioEligible(subj) {
            if (subj.locked) return false;
            if (!marksEffectiveGrade(subj)) return true;          // still to be marked
            return marksChancesLeft(subj) > 0;                    // could be retaken
        }

        function marksScenarioGradeOf(subj) {
            if (marksScenario.on && marksScenario.grades[subj.id]) return marksScenario.grades[subj.id];
            return marksEffectiveGrade(subj);
        }

        function marksScenarioCompute() {
            let pts = 0, creds = 0, changed = 0;
            const perTerm = [];
            marksState.semesters.forEach(sem => {
                let sp = 0, sc = 0;
                sem.subjects.forEach(subj => {
                    const g = marksScenarioGradeOf(subj);
                    if (marksScenario.grades[subj.id] &&
                        marksScenario.grades[subj.id] !== marksEffectiveGrade(subj)) changed++;
                    if (!g || g === 'S') return;
                    const cr = parseFloat(subj.credits) || 0;
                    const gp = MARKS_GRADE_POINTS[g] || 0;
                    pts += gp * cr; creds += cr; sp += gp * cr; sc += cr;
                });
                perTerm.push({ sem, sgpa: sc > 0 ? sp / sc : null, credits: sc });
            });
            const cgpa = creds > 0 ? pts / creds : null;
            const now = computeOverallCGPA();
            return { cgpa, credits: creds, current: now,
                     delta: (cgpa != null && now != null) ? cgpa - now : null, changed, perTerm };
        }

        function toggleScenarioMode() {
            marksScenario.on = !marksScenario.on;
            if (!marksScenario.on) marksScenario.grades = {};
            renderMarks();
        }

        function marksScenarioSet(subjId, grade) {
            if (!grade) delete marksScenario.grades[subjId];
            else marksScenario.grades[subjId] = grade;
            renderMarks();
        }

        function marksScenarioReset() { marksScenario.grades = {}; renderMarks(); }

        // Quick starting points, so you're not filling 20 dropdowns by hand
        function marksScenarioPreset(kind, grade) {
            marksState.semesters.forEach(sem => sem.subjects.forEach(subj => {
                if (!marksScenarioEligible(subj)) return;
                const cur = marksEffectiveGrade(subj);
                const isFail = cur && MARKS_FAIL_GRADES.includes(cur);
                if (kind === 'fails' && isFail) marksScenario.grades[subj.id] = grade;
                if (kind === 'pending' && !cur) marksScenario.grades[subj.id] = grade;
                if (kind === 'weak' && cur && !isFail &&
                    MARKS_GRADE_POINTS[cur] < marksState.improveThreshold) marksScenario.grades[subj.id] = grade;
            }));
            renderMarks();
        }

        function marksScenarioSave() {
            const r = marksScenarioCompute();
            if (!r.changed) { showToast('Nothing set yet — pick some grades first', 'warning'); return; }
            const name = prompt('Name this scenario:', `Scenario ${(marksState.scenarios || []).length + 1}`);
            if (!name) return;
            if (!marksState.scenarios) marksState.scenarios = [];
            marksState.scenarios.push({
                id: Date.now(), name: name.trim(),
                grades: Object.assign({}, marksScenario.grades),
                cgpa: r.cgpa, changed: r.changed
            });
            saveMarksState(); renderMarks();
            showToast('Scenario saved — compare it against others', 'success');
        }

        function marksScenarioLoad(id) {
            const s = (marksState.scenarios || []).find(x => x.id === id);
            if (!s) return;
            marksScenario.on = true;
            marksScenario.grades = Object.assign({}, s.grades);
            renderMarks();
        }

        function marksScenarioDelete(id) {
            marksState.scenarios = (marksState.scenarios || []).filter(x => x.id !== id);
            saveMarksState(); renderMarks();
        }

        // Commit only the retakes — ungraded subjects will get real marks anyway
        function marksScenarioApply() {
            let n = 0;
            marksState.semesters.forEach(sem => sem.subjects.forEach(subj => {
                const g = marksScenario.grades[subj.id];
                if (!g) return;
                const cur = marksEffectiveGrade(subj);
                if (cur && MARKS_GRADE_POINTS[g] > (MARKS_GRADE_POINTS[cur] || 0)) { subj.plannedRetake = g; n++; }
            }));
            if (!n) { showToast('No retakes in this scenario to commit', 'info'); return; }
            saveMarksState();
            marksScenario.on = false; marksScenario.grades = {};
            renderMarks();
            showToast(`${n} retake${n === 1 ? '' : 's'} added to your plan`, 'success');
        }

        function renderScenarioPanel() {
            const el = document.getElementById('marksScenarioPanel');
            if (!el) return;
            const saved = marksState.scenarios || [];
            if (!marksScenario.on) {
                el.innerHTML = saved.length ? `<div class="sc-saved-strip">
                    <span class="sc-saved-label">Saved scenarios</span>
                    ${saved.map(s => `<button class="sc-chip" onclick="marksScenarioLoad(${s.id})" title="Load this scenario">
                        ${marksEscapeHtml(s.name)} <em>${s.cgpa != null ? s.cgpa.toFixed(2) : '—'}</em>
                        <span onclick="event.stopPropagation(); marksScenarioDelete(${s.id});" title="Delete">×</span>
                    </button>`).join('')}
                </div>` : '';
                return;
            }

            const r = marksScenarioCompute();
            const up = r.delta != null && r.delta >= 0;
            const rows = r.perTerm.filter(t => t.sgpa != null).map(t =>
                `<span class="sc-term">${marksEscapeHtml(t.sem.name)} <strong>${t.sgpa.toFixed(2)}</strong></span>`).join('');

            el.innerHTML = `
                <div class="sc-panel">
                    <div class="sc-top">
                        <div class="sc-figure">
                            <div class="sc-cgpa ${up ? 'up' : 'down'}">${r.cgpa != null ? r.cgpa.toFixed(2) : '—'}</div>
                            <div class="sc-cap">projected CGPA${r.delta != null ? ` · <span class="${up ? 'up' : 'down'}">${up ? '+' : ''}${r.delta.toFixed(2)}</span> vs ${r.current != null ? r.current.toFixed(2) : '—'}` : ''}</div>
                        </div>
                        <div class="sc-terms">${rows || '<span class="sc-cap">Set some grades below</span>'}</div>
                    </div>
                    <div class="sc-presets">
                        <span class="sc-cap">Quick fill:</span>
                        <button class="sc-btn" onclick="marksScenarioPreset('fails','D')">Fails → pass</button>
                        <button class="sc-btn" onclick="marksScenarioPreset('fails','C')">Fails → C</button>
                        <button class="sc-btn" onclick="marksScenarioPreset('fails','B')">Fails → B</button>
                        <button class="sc-btn" onclick="marksScenarioPreset('pending','A')">Pending → A</button>
                        <button class="sc-btn" onclick="marksScenarioPreset('pending','B')">Pending → B</button>
                        <button class="sc-btn" onclick="marksScenarioPreset('weak','A')">Weak passes → A</button>
                        <button class="sc-btn ghost" onclick="marksScenarioReset()">Clear</button>
                    </div>
                    <div class="sc-actions">
                        <span class="sc-cap">${r.changed} subject${r.changed === 1 ? '' : 's'} changed · nothing is saved to your real marks</span>
                        <span>
                            <button class="sc-btn" onclick="marksScenarioSave()">💾 Save scenario</button>
                            <button class="sc-btn primary" onclick="marksScenarioApply()">Commit retakes to plan</button>
                        </span>
                    </div>
                    ${saved.length ? `<div class="sc-compare">
                        <div class="sc-cap" style="margin-bottom:5px;">Compare</div>
                        <table class="sc-table">
                            <tr><td>Right now</td><td><strong>${r.current != null ? r.current.toFixed(2) : '—'}</strong></td><td></td><td></td></tr>
                            <tr class="live"><td>This scenario</td><td><strong>${r.cgpa != null ? r.cgpa.toFixed(2) : '—'}</strong></td>
                                <td class="${up ? 'up' : 'down'}">${r.delta != null ? (up ? '+' : '') + r.delta.toFixed(2) : ''}</td><td></td></tr>
                            ${saved.map(s => {
                                const d = (s.cgpa != null && r.current != null) ? s.cgpa - r.current : null;
                                return `<tr><td>${marksEscapeHtml(s.name)}</td>
                                    <td><strong>${s.cgpa != null ? s.cgpa.toFixed(2) : '—'}</strong></td>
                                    <td class="${d >= 0 ? 'up' : 'down'}">${d != null ? (d >= 0 ? '+' : '') + d.toFixed(2) : ''}</td>
                                    <td><button class="sc-mini" onclick="marksScenarioLoad(${s.id})">load</button>
                                        <button class="sc-mini" onclick="marksScenarioDelete(${s.id})">×</button></td></tr>`;
                            }).join('')}
                        </table>
                    </div>` : ''}
                </div>`;
        }

        // ---- "What to do next" -------------------------------------------
        // One line, top of the section. Picks the single highest-leverage thing:
        // something broken first, then the biggest risk, then where marks matter most.
        function marksCode(subj) { return (subj.name || '').split(':')[0].trim(); }

        function marksNextAction(overall) {
            const rows = overall ? overall.rows : [];

            // Plan-level problems are plan-level. Blaming a single subject for a target
            // that no combination reaches is both wrong and useless.
            if (overall && !overall.possible) {
                return { tone: 'bad',
                    text: `Target <strong>${overall.target.toFixed(2)}</strong> can't be reached — even with every remaining subject at O${overall.withRetakes ? ' and every retake perfect' : ''}, the ceiling is <strong>${overall.maxCGPA.toFixed(2)}</strong>. Lower the target${overall.withRetakes ? '' : ', or tick "count retakes"'}.` };
            }
            if (overall && !overall.reachableWithoutRetakes) {
                const best = (overall.improvable || []).filter(r => !r.alreadyOk)[0];
                return { tone: 'warn',
                    text: `Term work alone won't reach <strong>${overall.target.toFixed(2)}</strong> — you need retakes as well.` +
                          (best ? ` Best one: <strong>${marksEscapeHtml(marksCode(best.subj))}</strong> ${best.nowGrade}→${best.neededGrade} for <strong>+${best.gain.toFixed(2)}</strong> CGPA.` : '') };
            }

            // A subject that has genuinely run out of room
            const dead = rows.find(r => r.status === 'impossible' || r.status === 'missed');
            if (dead) return { tone: 'bad',
                text: `<strong>${marksEscapeHtml(marksCode(dead.subj))}</strong> can't make its grade any more — ${dead.detail}. Lower the CGPA target, or lock it and lean on the others.` };

            const risky = rows.filter(r => r.status === 'needs' && r.requiredPct > 85)
                              .sort((a, b) => b.requiredPct - a.requiredPct)[0];
            if (risky) return { tone: 'warn',
                text: `<strong>${marksEscapeHtml(marksCode(risky.subj))}</strong> is the one at risk — it needs <strong>${risky.requiredPct.toFixed(0)}%</strong> of everything still to come. Put your hours there.` };

            // Biggest lever = pending weight × credits (where a mark moves the CGPA most).
            // Subjects the allocator left coasting are deliberately skipped.
            let best = null;
            rows.forEach(r => {
                if (r.status !== 'needs' || !r.pushed) return;
                const lev = r.progress.pendingWeight * (parseFloat(r.subj.credits) || 0);
                if (!best || lev > best.lev) best = { lev, r };
            });
            if (best) {
                const r = best.r;
                const coasting = rows.filter(x => x.status === 'coast').length;
                return { tone: 'ok',
                    text: `Focus <strong>${marksEscapeHtml(marksCode(r.subj))}</strong> (${r.subj.credits} cr) — needs <strong>${r.neededGrade}</strong>, so <strong>${r.requiredPct.toFixed(0)}%</strong> of its remaining ${r.progress.pendingWeight} marks of weight.` +
                          (coasting ? ` ${coasting} low-credit subject${coasting === 1 ? '' : 's'} can coast.` : '') };
            }

            if (overall && overall.improvable) {
                const t = overall.improvable.filter(x => !x.alreadyOk)[0];
                if (t) return { tone: 'ok',
                    text: `Nothing pending. Best use of ${marksAttemptWord(t.subj) === 'reappear' ? 'a reappear' : 'an improvement'} chance: <strong>${marksEscapeHtml(marksCode(t.subj))}</strong> ${t.nowGrade}→${t.neededGrade} for <strong>+${t.gain.toFixed(2)}</strong> CGPA.` };
            }

            // No target set — still point at the biggest open block
            let openBest = null;
            marksState.semesters.forEach(sem => sem.subjects.forEach(subj => {
                if (marksEffectiveGrade(subj)) return;
                const p = marksSubjectProgress(subj);
                const lev = p.pendingWeight * (parseFloat(subj.credits) || 0);
                if (p.pendingWeight > 0 && (!openBest || lev > openBest.lev)) openBest = { lev, subj, p };
            }));
            if (openBest) return { tone: 'ok',
                text: `Set an overall CGPA target above and this turns into a plan. Biggest block right now: <strong>${marksEscapeHtml(marksCode(openBest.subj))}</strong>, ${openBest.p.pendingWeight} marks of weight still open.` };

            return { tone: 'ok', text: 'All caught up — nothing pending, nothing worth retaking.' };
        }

        function toggleMarksSimpleMode() {
            marksState.simpleMode = marksState.simpleMode === false;
            saveMarksState(); renderMarks();
        }

        function setOverallTarget(value) {
            const v = parseFloat(value);
            marksState.targetCGPA = (isNaN(v) || v <= 0) ? null : Math.min(10, v);
            saveMarksState(); renderMarks();
        }

        function togglePlanWithRetakes(checked) {
            marksState.planWithRetakes = checked;
            saveMarksState(); renderMarks();
        }

        // ---- Semester / subject CRUD ---------------------------------------
        function showAddSemesterModal() {
            const name = prompt('Semester name (e.g. "Term 3")', `Term ${marksState.semesters.length + 1}`);
            if (!name) return;
            marksState.semesters.push({ id: Date.now(), name: name.trim(), targetSGPA: null, subjects: [] });
            saveMarksState(); renderMarks();
            showToast('Semester added', 'success');
        }

        function renameSemester(semId, name) {
            const sem = marksState.semesters.find(s => s.id === semId);
            if (!sem) return;
            sem.name = name.trim() || sem.name;
            saveMarksState();
        }

        function deleteSemester(semId) {
            if (!confirm('Delete this semester and all its subjects?')) return;
            marksState.semesters = marksState.semesters.filter(s => s.id !== semId);
            saveMarksState(); renderMarks();
            showToast('Semester deleted', 'info');
        }

        function setSemesterTarget(semId, value) {
            const sem = marksState.semesters.find(s => s.id === semId);
            if (!sem) return;
            const v = parseFloat(value);
            sem.targetSGPA = (isNaN(v) || v <= 0) ? null : Math.min(10, v);
            saveMarksState(); renderMarks();
        }

        function addSubject(semId) {
            const sem = marksState.semesters.find(s => s.id === semId);
            if (!sem) return;
            const nameEl = document.getElementById(`newSubjName-${semId}`);
            const credEl = document.getElementById(`newSubjCredits-${semId}`);
            const presetEl = document.getElementById(`newSubjPreset-${semId}`);
            const name = nameEl ? nameEl.value.trim() : '';
            const credits = credEl ? parseFloat(credEl.value) : NaN;
            const presetKey = presetEl ? presetEl.value : 'theoryMte';
            if (!name) { showToast('Enter a subject name', 'warning'); return; }
            if (isNaN(credits) || credits <= 0) { showToast('Enter valid credits', 'warning'); return; }
            const preset = MARKS_PRESETS[presetKey] || MARKS_PRESETS.theoryMte;
            const subjId = Date.now();
            sem.subjects.push({
                id: subjId, name, credits, grade: '', reappear: false,
                components: preset.comps.map((c, i) => ({
                    id: subjId + i + 1, label: c[0], weight: c[1], scored: null, total: null
                }))
            });
            marksExpanded[subjId] = true;
            if (nameEl) nameEl.value = '';
            if (credEl) credEl.value = '';
            saveMarksState(); renderMarks();
            showToast('Subject added — enter marks as they come in', 'success');
        }

        function deleteMarksSubject(semId, subjId) {
            const sem = marksState.semesters.find(s => s.id === semId);
            if (!sem) return;
            sem.subjects = sem.subjects.filter(s => s.id !== subjId);
            saveMarksState(); renderMarks();
        }

        function toggleSubjectLocked(semId, subjId) {
            const { subj } = marksFindSubject(semId, subjId);
            if (!subj) return;
            subj.locked = !subj.locked;
            saveMarksState(); renderMarks();
            showToast(subj.locked ? 'Locked — treated as final' : 'Unlocked — improvement suggestions back on', 'info');
        }

        function updateChancesUsed(semId, subjId, value) {
            const { subj } = marksFindSubject(semId, subjId);
            if (!subj) return;
            const total = subj.chancesTotal == null ? MARKS_DEFAULT_CHANCES : subj.chancesTotal;
            let v = parseInt(value, 10);
            if (isNaN(v) || v < 0) v = 0;
            subj.chancesUsed = Math.min(v, total);
            saveMarksState(); renderMarks();
        }

        function updateSubjectCredits(semId, subjId, value) {
            const { subj } = marksFindSubject(semId, subjId);
            if (!subj) return;
            const v = parseFloat(value);
            if (!Number.isFinite(v) || v < 0) { showToast('Enter valid credits', 'warning'); renderMarks(); return; }
            subj.credits = v;
            saveMarksState(); renderMarks();
        }

        function setManualGrade(semId, subjId, grade) {
            const { subj } = marksFindSubject(semId, subjId);
            if (!subj) return;
            subj.grade = grade;
            if (MARKS_FAIL_GRADES.includes(grade)) subj.reappear = true;
            else if (grade) subj.reappear = false;
            saveMarksState(); renderMarks();
        }

        function toggleReappear(semId, subjId, checked) {
            const { subj } = marksFindSubject(semId, subjId);
            if (!subj) return;
            subj.reappear = checked;
            saveMarksState(); renderMarks();
        }

        function toggleSubjectExpand(subjId) {
            marksExpanded[subjId] = !marksExpanded[subjId];
            renderMarks();
        }

        // Reappear: end term retaken, absorbing the mid term's weight (see marksEffectiveWeight)
        function toggleReappearMode(semId, subjId, checked) {
            const { subj } = marksFindSubject(semId, subjId);
            if (!subj) return;
            subj.reappearMode = checked;
            if (checked) {
                // Only a failed subject is a "reappear"; a passed one is an improvement,
                // so don't stamp the reappear flag on subjects that actually passed.
                if (marksAttemptKind(subj) === 'reappear') subj.reappear = true;
                // The retaken end term is a fresh attempt — clear the old end-term marks
                (subj.components || []).filter(marksIsEndComp).forEach(c => { c.scored = null; c.total = null; });
                showToast(`${marksAttemptWord(subj, true)} attempt — enter the retaken end-term marks`, 'info');
            }
            saveMarksState(); renderMarks();
        }

        // ---- Component CRUD ------------------------------------------------
        function updateComponent(semId, subjId, compId, field, value, input) {
            const { subj } = marksFindSubject(semId, subjId);
            if (!subj) return;
            const comp = subj.components.find(c => c.id === compId);
            if (!comp) return;
            if (field === 'label') comp.label = value;
            else {
                const v = value === '' ? null : Number(value);
                let error = '';
                if (v !== null) {
                    if (!Number.isFinite(v) || v < 0) error = 'Enter a valid nonnegative number';
                    else if (field === 'weight' && v > 100) error = 'Weight must be between 0 and 100';
                    else if (field === 'total' && (v <= 0 || (comp.scored != null && v < Number(comp.scored)))) error = 'Total must be positive and at least the score';
                    else if (field === 'scored' && comp.total != null && v > Number(comp.total)) error = 'Score cannot exceed total marks';
                }
                if (error) {
                    showToast(error, 'warning');
                    if (input) input.value = comp[field] ?? '';
                    return false;
                }
                comp[field] = v;
            }
            saveMarksState();
            if (!input) { renderMarks(); return true; }
            // Blur completes before regeneration, allowing the next focused field to survive.
            setTimeout(() => {
                const active = document.activeElement;
                const key = active?.dataset?.marksField;
                renderMarks();
                if (key) document.querySelector('[data-marks-field="' + key + '"]')?.focus({preventScroll: true});
            }, 0);
            return true;
        }

        function addComponent(semId, subjId) {
            const { subj } = marksFindSubject(semId, subjId);
            if (!subj) return;
            subj.components.push({ id: Date.now(), label: 'New component', weight: 0, scored: null, total: null });
            saveMarksState(); renderMarks();
        }

        function deleteComponent(semId, subjId, compId) {
            const { subj } = marksFindSubject(semId, subjId);
            if (!subj) return;
            subj.components = subj.components.filter(c => c.id !== compId);
            saveMarksState(); renderMarks();
        }

        function applyComponentPreset(semId, subjId, presetKey) {
            if (!presetKey) return;
            const { subj } = marksFindSubject(semId, subjId);
            if (!subj) return;
            const preset = MARKS_PRESETS[presetKey];
            if (!preset) return;
            if (subj.components.some(marksComponentEntered)
                && !confirm('This replaces the component list and clears entered marks. Continue?')) { renderMarks(); return; }
            const base = Date.now();
            subj.components = preset.comps.map((c, i) => ({ id: base + i, label: c[0], weight: c[1], scored: null, total: null }));
            saveMarksState(); renderMarks();
        }

        function changeMarksThreshold() {
            const input = prompt('Flag subjects below this grade point as "needs improvement" (0-10):', marksState.improveThreshold);
            if (input === null) return;
            const val = parseFloat(input);
            if (isNaN(val) || val < 0 || val > 10) { showToast('Enter a number 0-10', 'warning'); return; }
            marksState.improveThreshold = val;
            saveMarksState(); renderMarks();
        }

        function editCutoffs() {
            const current = MARKS_TARGETABLE.slice().reverse()
                .map(g => `${g}=${marksState.cutoffs[g]}`).join(', ');
            const input = prompt(
                'Minimum marks (out of 100) needed for each grade.\n\n' +
                'Fitted to your own Term 1 + Term 2 results (reappears applied), which sort\n' +
                'cleanly, so grading looks absolute. Pinned by data: C is at or below 41.3,\n' +
                'B falls between 45.8 and 51.5, B+ between 57.5 and 59.4.\n' +
                'The A boundary is only known to sit between 59.4 and 68.4 — 65 is a guess.\n\n' +
                'Format: O=90, A+=80, A=65, B+=59, B=50, C=40, D=35',
                current
            );
            if (input === null) return;
            const next = {};
            input.split(',').forEach(part => {
                const m = part.trim().match(/^([A-Za-z+]+)\s*=\s*([\d.]+)$/);
                if (m) {
                    const g = m[1].toUpperCase();
                    if (MARKS_GRADE_POINTS[g] !== undefined) next[g] = parseFloat(m[2]);
                }
            });
            if (!Object.keys(next).length) { showToast('Could not parse cutoffs', 'warning'); return; }
            marksState.cutoffs = next;
            marksState.cutoffsVersion = MARKS_CUTOFFS_VERSION;
            saveMarksState(); renderMarks();
            showToast('Cutoffs updated', 'success');
        }

        // ---- Import from the university portal ------------------------------------------------
        // Select the portal's "Marks Distribution" block, copy, paste here. The page reads:
        //   ABC101:SUBJECT NAME
        //   Attendance
        //   Marks Obtained: 3 / 5
        //   Weighted Marks: 3 / 5
        // "Awaited" is treated as not-yet-entered. The weighted denominator IS the weightage,
        // which is why a pasted reappear page already carries its redistributed weights.
        function parseUMSMarks(text) {
            const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
            const noise = /^(present|absent|awaited|view marks details\.*|marks distribution.*|regular|reappear\/improvement|statistical analysis|marks|grades|\|)$/i;
            const subjects = [];
            let cur = null, lastLabel = null, pending = null;

            lines.forEach(raw => {
                const line = raw.replace(/\s*\|\s*view marks details\.*/i, '').replace(/^[✓✔•\-\s]+/, '').trim();
                if (!line) return;

                const subjM = line.match(/^([A-Za-z]{2,4}\s?\d{3})\s*:\s*(.+)$/);
                if (subjM) {
                    cur = { code: subjM[1].replace(/\s/g, '').toUpperCase(), name: subjM[1].replace(/\s/g, '').toUpperCase() + ': ' + subjM[2].trim(), components: [] };
                    subjects.push(cur); lastLabel = null; pending = null; return;
                }
                const obt = line.match(/^Marks\s*Obtained\s*:\s*(Awaited|[\d.]+)\s*\/\s*([\d.]*)/i);
                if (obt) {
                    if (cur && lastLabel) {
                        pending = {
                            label: lastLabel,
                            scored: /awaited/i.test(obt[1]) ? null : parseFloat(obt[1]),
                            total: obt[2] ? parseFloat(obt[2]) : null
                        };
                    }
                    return;
                }
                const wt = line.match(/^Weighted\s*Marks\s*:\s*(Awaited|[\d.]+)\s*\/\s*([\d.]*)/i);
                if (wt) {
                    if (cur && pending && wt[2]) {
                        pending.weight = parseFloat(wt[2]);
                        if (pending.total === null && pending.scored === null) pending.total = null;
                        cur.components.push(pending);
                    }
                    pending = null; lastLabel = null; return;
                }
                if (noise.test(line)) return;
                if (/^\d+(\.\d+)?$/.test(line)) return;
                lastLabel = line;
            });

            return subjects.filter(s => s.components.length > 0);
        }

        function showImportMarksModal() {
            const semOpts = marksState.semesters.map(s => `<option value="${s.id}">${marksEscapeHtml(s.name)}</option>`).join('');
            const modal = document.createElement('div');
            modal.className = 'auth-modal active';
            modal.id = 'importMarksModal';
            modal.innerHTML = `
                <div class="auth-modal-content" style="max-width:560px;max-height:88vh;overflow-y:auto;">
                    <button class="auth-modal-close" onclick="this.closest('.auth-modal').remove()">×</button>
                    <h3 style="margin-bottom:6px;color:var(--accent-primary);">📋 Paste from your portal</h3>
                    <p style="font-size:12px;color:var(--text-tertiary);margin-bottom:14px;line-height:1.6;">
                        Open <strong>Marks → Marks Distribution</strong> on the portal, select the whole block, copy, paste below.
                        It reads every subject, component, weightage and mark in one go. "Awaited" stays blank.
                    </p>
                    <div style="display:flex;flex-direction:column;gap:12px;">
                        <select id="importSemTarget" class="marks-select" style="width:100%;">
                            ${semOpts}<option value="__new__">+ New semester…</option>
                        </select>
                        <textarea id="importMarksText" class="marks-input" rows="9" placeholder="Paste the Marks Distribution text here…"
                            style="width:100%;font-family:ui-monospace,monospace;font-size:11px;line-height:1.5;resize:vertical;"
                            oninput="previewImportMarks()"></textarea>
                        <div id="importPreview" style="font-size:12px;color:var(--text-tertiary);"></div>
                        <button class="btn btn-primary" onclick="applyImportMarks()" style="width:100%;">Import</button>
                    </div>
                </div>`;
            document.body.appendChild(modal);
        }

        function previewImportMarks() {
            const el = document.getElementById('importPreview');
            const txt = document.getElementById('importMarksText');
            if (!el || !txt) return;
            const parsed = parseUMSMarks(txt.value);
            if (!parsed.length) {
                el.innerHTML = txt.value.trim()
                    ? '<span style="color:#fbbf24;">Nothing recognised yet — make sure the "Marks Obtained / Weighted Marks" lines are included.</span>' : '';
                return;
            }
            el.innerHTML = parsed.map(s => {
                const w = s.components.reduce((a, c) => a + (c.weight || 0), 0);
                const filled = s.components.filter(c => c.scored !== null).length;
                return `<div style="margin-bottom:3px;">
                    <strong style="color:var(--text-secondary);">${marksEscapeHtml(s.code)}</strong>
                    · ${s.components.length} components · weight ${w}${w !== 100 ? ' <span style="color:#fbbf24;">(not 100)</span>' : ''}
                    · ${filled} with marks</div>`;
            }).join('') + `<div style="margin-top:6px;color:var(--text-secondary);">${parsed.length} subject${parsed.length === 1 ? '' : 's'} ready to import.</div>`;
        }

        function applyImportMarks() {
            const txt = document.getElementById('importMarksText');
            const semSel = document.getElementById('importSemTarget');
            if (!txt || !semSel) return;
            const parsed = parseUMSMarks(txt.value);
            if (!parsed.length) { showToast('Nothing to import', 'warning'); return; }

            let sem;
            if (semSel.value === '__new__') {
                const name = prompt('Name for the new semester:', `Term ${marksState.semesters.length + 1}`);
                if (!name) return;
                sem = { id: Date.now(), name: name.trim(), targetSGPA: null, subjects: [] };
                marksState.semesters.push(sem);
            } else {
                sem = marksState.semesters.find(s => String(s.id) === semSel.value);
            }
            if (!sem) { showToast('Pick a semester', 'warning'); return; }

            let updated = 0, added = 0;
            parsed.forEach(ps => {
                let subj = sem.subjects.find(s => marksCode(s).toUpperCase() === ps.code);
                if (!subj) {
                    subj = { id: Date.now() + Math.floor(Math.random() * 1000), name: ps.name, credits: 3,
                             grade: '', reappear: false, reappearMode: false,
                             chancesUsed: 0, chancesTotal: MARKS_DEFAULT_CHANCES, locked: false, components: [] };
                    sem.subjects.push(subj); added++;
                } else updated++;
                // Portal weights are already final (a reappear page shows the redistributed
                // numbers), so take them literally and drop our own reappear adjustment.
                subj.reappearMode = false;
                subj.components = ps.components.map((c, i) => ({
                    id: Date.now() + i + Math.floor(Math.random() * 1000),
                    label: c.label, weight: c.weight, scored: c.scored,
                    total: c.total != null ? c.total : (c.scored != null ? c.weight : null)
                }));
            });

            saveMarksState(); renderMarks();
            document.getElementById('importMarksModal')?.remove();
            showToast(`Imported ${parsed.length} subject${parsed.length === 1 ? '' : 's'} (${updated} updated, ${added} new)`, 'success');
        }

        function statusBadgeForSubject(subj) {
            const eff = marksEffectiveGrade(subj);
            const left = marksChancesLeft(subj);
            const total = subj.chancesTotal == null ? MARKS_DEFAULT_CHANCES : subj.chancesTotal;
            const kind = marksAttemptKind(subj);
            const chip = `<span class="marks-chances" title="${kind === 'reappear' ? 'Reappear' : 'Improvement'} attempts left">${left}/${total}</span>`;

            if (!eff) {
                const p = marksSubjectProgress(subj);
                if (p.hasComponents && p.enteredWeight > 0) return `<span class="marks-badge progress">${p.enteredWeight}% in</span>`;
                return '<span class="marks-badge pending">Pending</span>';
            }
            if (subj.locked) return '<span class="marks-badge locked">🔒 Locked</span>';
            if (eff === 'S') return '<span class="marks-badge satisfactory">Satisfactory</span>';

            if (kind === 'reappear') {   // actually failed
                return left > 0
                    ? `<span class="marks-badge reappear">Reappear</span>${chip}`
                    : '<span class="marks-badge reappear">Failed · no chances</span>';
            }
            // passed — never say "reappear" here
            const gp = MARKS_GRADE_POINTS[eff];
            if (gp === undefined) return '';
            if (gp < marksState.improveThreshold) {
                return left > 0
                    ? `<span class="marks-badge improve">Improvement</span>${chip}`
                    : '<span class="marks-badge muted-final">Passed · no chances</span>';
            }
            return '<span class="marks-badge good">Good</span>';
        }

        // ---- Component editor row -------------------------------------------
        function renderComponentEditor(sem, subj) {
            const p = marksSubjectProgress(subj);
            const reap = !!subj.reappearMode;
            const chanceTotal = subj.chancesTotal == null ? MARKS_DEFAULT_CHANCES : subj.chancesTotal;
            const kind = marksAttemptKind(subj);           // null until it has a grade
            const kindWord = kind === 'reappear' ? 'reappear' : (kind === 'improvement' ? 'improvement' : 'reappear/improvement');
            const kindLabel = kind === 'reappear' ? 'Reappears' : (kind === 'improvement' ? 'Improvements' : 'Chances');
            const kindToggle = kind === 'improvement' ? 'Improvement' : 'Reappear';
            const rows = subj.components.map(c => {
                const entered = marksComponentEntered(c);
                const baseW = parseFloat(c.weight) || 0;
                const effW = marksEffectiveWeight(subj, c);
                const replaced = reap && effW === 0;
                const boosted = reap && effW !== baseW && effW > 0;
                const weightCell = replaced
                    ? `<span class="comp-replaced" title="Replaced by the retaken end term">${baseW} → 0</span>`
                    : `<input type="number" class="marks-input comp-num" min="0" step="0.5" value="${c.weight != null ? c.weight : ''}"
                        data-marks-field="${sem.id}-${subj.id}-${c.id}-weight" aria-label="Weight percentage" onchange="updateComponent(${sem.id}, ${subj.id}, ${c.id}, 'weight', this.value, this)" title="Weightage out of 100">
                       ${boosted ? `<div class="comp-boosted" title="Mid-term weight folded in on reappear">→ ${effW.toFixed(0)}</div>` : ''}`;
                return `
                <tr class="${replaced ? 'comp-row-replaced' : ''}">
                    <td><input class="marks-input comp-label" value="${marksEscapeHtml(c.label)}"
                        data-marks-field="${sem.id}-${subj.id}-${c.id}-label" aria-label="Component name" onchange="updateComponent(${sem.id}, ${subj.id}, ${c.id}, 'label', this.value, this)"></td>
                    <td>${weightCell}</td>
                    <td><input type="number" class="marks-input comp-num" min="0" step="0.5" placeholder="—" value="${c.scored != null ? c.scored : ''}"
                        data-marks-field="${sem.id}-${subj.id}-${c.id}-scored" aria-label="Marks scored" onchange="updateComponent(${sem.id}, ${subj.id}, ${c.id}, 'scored', this.value, this)" title="Marks you scored" ${replaced ? 'disabled' : ''}></td>
                    <td><input type="number" class="marks-input comp-num" min="0" step="0.5" placeholder="—" value="${c.total != null ? c.total : ''}"
                        data-marks-field="${sem.id}-${subj.id}-${c.id}-total" aria-label="Marks out of" onchange="updateComponent(${sem.id}, ${subj.id}, ${c.id}, 'total', this.value, this)" title="Marks out of" ${replaced ? 'disabled' : ''}></td>
                    <td class="comp-contrib">${replaced ? '<span style="color:var(--text-tertiary);">replaced</span>'
                        : entered ? marksComponentContribution(subj, c).toFixed(1)
                        : '<span style="color:var(--text-tertiary);">pending</span>'}</td>
                    <td><button class="marks-del-btn" onclick="deleteComponent(${sem.id}, ${subj.id}, ${c.id})" title="Remove component">🗑️</button></td>
                </tr>`;
            }).join('');

            const weightWarn = Math.abs(p.totalWeight - 100) > 0.01
                ? `<div class="marks-warn">Weights total ${p.totalWeight.toFixed(1)}%. Adjust them to 100% to calculate the automatic grade.</div>` : '';
            const presetOpts = Object.entries(MARKS_PRESETS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');

            return `
            <tr class="marks-editor-row">
                <td colspan="7">
                    <div class="marks-editor">
                        <div class="marks-editor-head">
                            <span>Components — fill these in as marks come out</span>
                            <span style="display:flex;gap:8px;align-items:center;">
                                <label class="comp-chances" title="How many of your ${chanceTotal} ${kindWord} attempts you've already used">
                                    ${kindLabel} used
                                    <input type="number" class="marks-input comp-num" style="width:44px;" min="0" max="${chanceTotal}"
                                        value="${subj.chancesUsed || 0}" onchange="updateChancesUsed(${sem.id}, ${subj.id}, this.value)">
                                    <span style="opacity:.6;">of ${chanceTotal}</span>
                                </label>
                                <label class="comp-chances" title="How hard this subject is for YOU — the planner spends effort where credits ÷ difficulty is highest, so a brutal 4-credit subject may be worse value than an easy 3-credit one">
                                    Difficulty
                                    <select class="marks-select" style="padding:3px 5px;" onchange="setSubjectDifficulty(${sem.id}, ${subj.id}, this.value)">
                                        ${Object.entries(MARKS_DIFFICULTY).map(([v, l]) =>
                                            `<option value="${v}" ${marksDifficulty(subj) === +v ? 'selected' : ''}>${v} · ${l}</option>`).join('')}
                                    </select>
                                </label>
                                <label class="comp-reappear-toggle" title="End term retaken — it replaces mid term + end term and takes their combined weight">
                                    <input type="checkbox" ${reap ? 'checked' : ''} onchange="toggleReappearMode(${sem.id}, ${subj.id}, this.checked)"> ${kindToggle}
                                </label>
                                <select class="marks-select" onchange="applyComponentPreset(${sem.id}, ${subj.id}, this.value); this.value='';">
                                    <option value="">Apply preset…</option>${presetOpts}
                                </select>
                            </span>
                        </div>
                        ${reap ? `<div class="marks-reappear-note">${kindToggle} attempt — enter only the retaken end-term marks. The mid term drops out and its weight is folded into the end term; attendance and CA carry over from your first attempt.</div>` : ''}
                        ${weightWarn}
                        <div style="overflow-x:auto;">
                        <table class="marks-comp-table">
                            <thead><tr><th>Component</th><th>Weight</th><th>Scored</th><th>Out of</th><th>Gives</th><th></th></tr></thead>
                            <tbody>${rows || '<tr><td colspan="6" style="text-align:center;color:var(--text-tertiary);padding:10px;">No components yet.</td></tr>'}</tbody>
                        </table>
                        </div>
                        <div class="marks-editor-foot">
                            <button class="btn btn-secondary btn-sm" onclick="addComponent(${sem.id}, ${subj.id})">+ Component</button>
                            <span class="marks-editor-total">
                                Banked <strong>${p.earned.toFixed(1)}</strong> from ${p.enteredWeight} marks of weight ·
                                ${p.pendingWeight} still to come ·
                                ceiling <strong>${p.maxPossible.toFixed(1)}</strong>
                            </span>
                        </div>
                        ${(() => {
                            // Retake ladder — every realistic outcome and what it's worth
                            if (!marksIsImprovable(subj)) return '';
                            const ladder = marksRetakeLadder(subj);
                            if (!ladder.length) return '';
                            const word = marksAttemptWord(subj);
                            return `<div class="marks-ladder">
                                <div class="marks-ladder-head">If you ${word} this — pick what's realistic, it feeds the plan</div>
                                <div class="marks-ladder-row">
                                    ${ladder.map(l => `<button class="marks-ladder-chip ${subj.plannedRetake === l.grade ? 'on' : ''}"
                                        onclick="setPlannedRetake(${sem.id}, ${subj.id}, '${l.grade}')"
                                        title="${l.note || 'Finish on ' + l.grade}">
                                        ${l.grade}${l.note ? `<span class="lad-note">${l.note}</span>` : ''}
                                        <em>+${l.gain.toFixed(2)}</em>
                                    </button>`).join('')}
                                </div>
                                ${subj.plannedRetake ? `<div class="marks-ladder-note">Planning on <strong>${subj.plannedRetake}</strong> — click again to unset.</div>`
                                    : '<div class="marks-ladder-note">Nothing planned, so the target plan assumes this stays as it is.</div>'}
                            </div>`;
                        })()}
                        ${(() => {
                            const v = marksPassFailVerdict(subj);
                            if (!v) return '';
                            return `<div class="marks-verdict ${v.pass ? 'pass' : 'fail'}">
                                <strong>${v.pass ? 'PASS' : 'FAIL — back'}</strong>
                                at ${v.total.toFixed(1)}/100${v.complete ? '' : ' so far'} ·
                                ≥40 overall ${v.req1 ? '✓' : '✗'} ·
                                ≥30% end term ${v.optionA ? '✓' : '✗'} (${v.etePct.toFixed(0)}%)${
                                    v.combinedPct !== null ? ` · ≥30% mid+end ${v.optionB ? '✓' : '✗'} (${v.combinedPct.toFixed(0)}%)` : ''}
                            </div>`;
                        })()}
                    </div>
                </td>
            </tr>`;
        }

        function renderMarks() {
            const overviewEl = document.getElementById('marksOverview');
            const listEl = document.getElementById('marksSemesterList');
            const emptyEl = document.getElementById('marksEmptyState');
            const thresholdLabelEl = document.getElementById('marksThresholdLabel');
            if (!overviewEl || !listEl) return;

            if (thresholdLabelEl) thresholdLabelEl.textContent = marksGradeLabelForThreshold(marksState.improveThreshold);

            const allSubjects = marksState.semesters.reduce((acc, sem) => acc.concat(sem.subjects), []);
            const cgpa = computeOverallCGPA();
            const totalCredits = allSubjects.reduce((sum, s) => sum + (parseFloat(s.credits) || 0), 0);
            let improveCount = 0, reappearCount = 0, inProgress = 0;
            allSubjects.forEach(s => {
                if (s.reappear) { reappearCount++; return; }
                const eff = marksEffectiveGrade(s);
                if (!eff) { inProgress++; return; }
                if (eff !== 'S' && MARKS_GRADE_POINTS[eff] !== undefined
                    && MARKS_GRADE_POINTS[eff] < marksState.improveThreshold) improveCount++;
            });

            overviewEl.innerHTML = `
                <div class="marks-stat"><div class="marks-stat-label">CGPA</div><div class="marks-stat-value" style="color:var(--accent-primary);">${cgpa !== null ? cgpa.toFixed(2) : '—'}</div></div>
                <div class="marks-stat"><div class="marks-stat-label">Total Credits</div><div class="marks-stat-value">${totalCredits}</div></div>
                <div class="marks-stat"><div class="marks-stat-label">In Progress</div><div class="marks-stat-value" style="color:#60a5fa;">${inProgress}</div></div>
                <div class="marks-stat"><div class="marks-stat-label">Need Improvement</div><div class="marks-stat-value" style="color:#fbbf24;">${improveCount}</div></div>
                <div class="marks-stat"><div class="marks-stat-label">Reappear</div><div class="marks-stat-value" style="color:#f87171;">${reappearCount}</div></div>
            `;

            if (marksState.semesters.length === 0) {
                listEl.innerHTML = '';
                if (emptyEl) emptyEl.style.display = 'block';
                const oe = document.getElementById('marksOverallPlan');
                if (oe) oe.innerHTML = '';
                return;
            }
            if (emptyEl) emptyEl.style.display = 'none';

            const simple = marksState.simpleMode !== false;
            const modeBtn = document.getElementById('marksModeBtn');
            if (modeBtn) modeBtn.textContent = simple ? 'Advanced' : 'Simple';
            const scBtn = document.getElementById('marksScenarioBtn');
            if (scBtn) scBtn.textContent = marksScenario.on ? '✕ Exit What-If' : '🔮 What-If';
            try { renderScenarioPanel(); } catch (e) { console.warn('scenario panel failed', e); }

            // ---- Overall CGPA target panel + next action ----
            const overall = marksPlanOverall();
            const overallEl = document.getElementById('marksOverallPlan');
            if (overallEl) {
                const tgtInput = `<input type="number" class="marks-input" min="0" max="10" step="0.1" placeholder="—"
                    value="${marksState.targetCGPA != null ? marksState.targetCGPA : ''}"
                    onchange="setOverallTarget(this.value)" style="width:64px;">`;
                let body = '';
                if (!overall) {
                    body = `<div class="marks-overall-hint">Set a target CGPA and every term gets planned against it — this is the number your degree is graded on.</div>`;
                } else if (!overall.possible) {
                    body = `<div class="marks-overall-line bad">
                        <strong>Not reachable.</strong> Even with every remaining subject at O${overall.withRetakes ? ' and every retake perfect' : ''},
                        the best you can finish on is <strong>${overall.maxCGPA.toFixed(2)}</strong> across ${overall.totalCredits} credits.
                        ${!overall.withRetakes ? 'Turn on "count retakes" to see what improvement attempts would add.' : 'Lower the target, or lock fewer subjects.'}
                    </div>`;
                } else {
                    const pushes = overall.rows.filter(r => r.pushed && r.status !== 'coast');
                    const coasts = overall.rows.filter(r => !r.pushed || r.status === 'coast');
                    const planTxt = pushes.length
                        ? `Push <strong>${pushes.slice(0, 4).map(r => marksEscapeHtml(marksCode(r.subj)) + ' → ' + r.neededGrade).join('</strong>, <strong>')}</strong>` +
                          (coasts.length ? `. The other ${coasts.length} can coast — too few credits to be worth the hours.` : '.')
                        : `Your current marks already carry it — nothing needs pushing.`;
                    body = `<div class="marks-overall-line ok">
                        ${planTxt}
                        ${!overall.reachableWithoutRetakes && overall.withRetakes
                            ? ` Term work alone won't get there, so a ${overall.improvable.length ? 'retake' : 'change of target'} is needed too.` : ''}
                        <br><span style="opacity:.8;">Weighted by credits, not spread evenly — a grade step on a 4-credit subject is worth 4× the same step on a 1-credit one.
                        Ceiling <strong>${overall.maxCGPA.toFixed(2)}</strong>.</span>
                    </div>`;
                    if (overall.plannedRetakes && overall.plannedRetakes.length) {
                        body += `<div class="marks-overall-retakes">Counting your planned retakes: ` +
                            overall.plannedRetakes.map(({ subj }) => `<span class="marks-retake-chip on">${marksEscapeHtml(marksCode(subj))} → ${subj.plannedRetake}</span>`).join('') +
                            `</div>`;
                    }
                    const retakes = overall.improvable.filter(r => !r.alreadyOk && !r.subj.plannedRetake).slice(0, 4);
                    if (overall.withRetakes && retakes.length) {
                        body += `<div class="marks-overall-retakes">Best use of your chances: ` +
                            retakes.map(r => `<span class="marks-retake-chip ${marksAttemptWord(r.subj)}" title="${marksAttemptWord(r.subj, true)} · ${r.chancesLeft} left">${marksEscapeHtml(r.subj.name.split(':')[0])} ${r.nowGrade}→${r.neededGrade} <em>+${r.gain.toFixed(2)}</em></span>`).join('') +
                            `</div>`;
                    }
                }
                const next = marksNextAction(overall);
                overallEl.innerHTML = `
                    <div class="marks-next ${next.tone}">
                        <span class="marks-next-label">DO THIS NEXT</span>
                        <span class="marks-next-text">${next.text}</span>
                    </div>
                    <div class="marks-overall">
                        <div class="marks-overall-head">
                            <span class="marks-overall-title">🎓 Overall CGPA target</span>
                            <span class="marks-overall-controls">
                                Now <strong class="marks-overall-now">${cgpa !== null ? cgpa.toFixed(2) : '—'}</strong>
                                → target ${tgtInput}
                                <label class="marks-overall-toggle" title="Count graded-but-weak subjects you could still retake as improvable">
                                    <input type="checkbox" ${marksState.planWithRetakes !== false ? 'checked' : ''}
                                        onchange="togglePlanWithRetakes(this.checked)"> count retakes
                                </label>
                            </span>
                        </div>
                        ${body}
                    </div>`;
            }

            listEl.innerHTML = marksState.semesters.map(sem => {
                const sgpa = computeSGPA(sem.subjects);
                const semCredits = sem.subjects.reduce((sum, s) => sum + (parseFloat(s.credits) || 0), 0);
                const plan = marksPlanSemester(sem);
                // A term target wins for its own subjects; otherwise fall back to the overall
                // CGPA plan, since that's the number that actually matters.
                const scope = plan || overall;
                const scopeIsOverall = !plan && !!overall;
                const planBySubj = {}, impBySubj = {};
                if (scope) {
                    scope.rows.forEach(r => { planBySubj[r.subj.id] = r; });
                    scope.improvable.forEach(r => { impBySubj[r.subj.id] = r; });
                }

                let planSummary = '';
                if (plan) {
                    if (plan.openCredits <= 0) {
                        const hit = sgpa !== null && sgpa >= plan.target - 1e-9;
                        let extra = '';
                        if (!hit && plan.improvable.length) {
                            const solo = plan.improvable.filter(r => r.enoughAlone);
                            const best = plan.improvable.slice().sort((a, b) => b.maxGain - a.maxGain)[0];
                            extra = solo.length
                                ? ` <br>Retaking <strong>${solo.map(r => r.subj.name.split(':')[0] + ' → ' + r.neededGrade).join('</strong> or <strong>')}</strong> would get you there on its own.`
                                : ` <br>No single retake closes it — the biggest lever is <strong>${best.subj.name.split(':')[0]}</strong> at up to +${best.maxGain.toFixed(2)}, so you'd need more than one.`;
                        } else if (!hit) {
                            extra = ' <br>Nothing left to improve — every subject is locked or out of chances.';
                        }
                        planSummary = `<div class="marks-plan-summary ${hit ? 'ok' : 'bad'}">
                            Everything graded — finished at <strong>${sgpa !== null ? sgpa.toFixed(2) : '—'}</strong>
                            ${hit ? 'which meets' : 'against'} your ${plan.target.toFixed(2)} target.${extra}
                        </div>`;
                    } else {
                        const gp = plan.perCreditGP;
                        const impossible = gp > 10 + 1e-9;
                        const asGrade = MARKS_TARGETABLE.find(g => MARKS_GRADE_POINTS[g] >= gp - 1e-9);
                        planSummary = `<div class="marks-plan-summary ${impossible ? 'bad' : 'ok'}">
                            For <strong>${plan.target.toFixed(2)}</strong> SGPA you need an average of
                            <strong>${gp.toFixed(2)} grade points</strong> across the ${plan.openCredits} open
                            credit${plan.openCredits === 1 ? '' : 's'}${impossible
                                ? ' — not reachable, that is above a straight O.'
                                : ` — roughly an <strong>${asGrade || 'O'}</strong> in each.`}
                        </div>`;
                    }
                }

                const rows = sem.subjects.length ? sem.subjects.map(subj => {
                    const p = marksSubjectProgress(subj);
                    const eff = marksEffectiveGrade(subj);
                    const derived = !subj.grade && eff;
                    const planRow = planBySubj[subj.id];
                    const isOpen = !!marksExpanded[subj.id];

                    const marksCell = p.hasComponents
                        ? `<div class="marks-score">${p.earned.toFixed(1)}<span class="marks-score-sub">/${p.enteredWeight || 0} in</span></div>
                           ${p.pendingWeight > 0 ? `<div class="marks-score-pending">${p.pendingWeight} pending</div>` : ''}`
                        : '<span style="color:var(--text-tertiary);font-size:11px;">—</span>';

                    const gradeCell = `
                        <select class="marks-select" onchange="setManualGrade(${sem.id}, ${subj.id}, this.value)" title="Auto = derive from component marks">${marksGradeOptions(subj.grade)}</select>
                        ${derived ? `<div class="marks-derived" title="Estimated from your marks via the cutoff table — universities may curve grades, so treat it as a guess">≈ ${eff}</div>` : ''}`;

                    let targetCell = '<span style="color:var(--text-tertiary);font-size:11px;">—</span>';
                    const impRow = impBySubj[subj.id];
                    const src = scopeIsOverall ? ' title="From your overall CGPA target"' : '';

                    // In What-If mode this column becomes the hypothetical-grade picker
                    if (marksScenario.on) {
                        if (!marksScenarioEligible(subj)) {
                            targetCell = `<span class="sc-fixed" title="${subj.locked ? 'Locked' : 'No chances left'}">fixed ${eff || ''}</span>`;
                        } else {
                            const picked = marksScenario.grades[subj.id] || '';
                            const base = eff ? (MARKS_GRADE_POINTS[eff] || 0) : null;
                            const delta = picked && base != null
                                ? (MARKS_GRADE_POINTS[picked] - base) * (parseFloat(subj.credits) || 0)
                                : null;
                            targetCell = `<span class="sc-pick">
                                <select class="marks-select ${picked ? 'set' : ''}" onchange="marksScenarioSet(${subj.id}, this.value)">
                                    <option value="">${eff ? 'keep ' + eff : '—'}</option>
                                    ${MARKS_TARGETABLE.slice().reverse().map(g =>
                                        `<option value="${g}" ${picked === g ? 'selected' : ''}>${g}</option>`).join('')}
                                </select>
                                ${delta != null && delta !== 0 ? `<em class="${delta > 0 ? 'up' : 'down'}">${delta > 0 ? '+' : ''}${delta} pts</em>` : ''}
                            </span>`;
                        }
                    } else if (subj.locked) {
                        targetCell = '<span class="marks-badge locked">🔒 Final</span>';
                    } else if (planRow) {
                        const cls = { secured: 'ok', coast: 'ok', needs: 'warn', impossible: 'bad', missed: 'bad', setup: 'muted' }[planRow.status] || 'muted';
                        targetCell = `<div class="marks-target ${cls}"${src}>
                            ${planRow.neededGrade ? `<span class="marks-target-grade">${planRow.status === 'coast' ? '～ ' : ''}${planRow.neededGrade}${scopeIsOverall ? '<span class="marks-scope-tag">CGPA</span>' : ''}</span>` : ''}
                            <span class="marks-target-detail">${planRow.detail}</span>
                        </div>`;
                    } else if (impRow) {
                        // Graded but weak, chances remain — what would a retake buy?
                        const ok = impRow.alreadyOk || impRow.enoughAlone;
                        const cls = impRow.alreadyOk ? 'ok' : (ok ? 'warn' : 'muted');
                        const label = impRow.alreadyOk ? '✓' : '↑ ' + (impRow.neededGrade || 'O');
                        const detail = impRow.detail || (impRow.enoughAlone
                            ? `${marksAttemptWord(subj)} to ${impRow.neededGrade} hits target (+${impRow.gainAtNeeded.toFixed(2)} SGPA)`
                            : `even a perfect ${marksAttemptWord(subj)} only adds +${impRow.maxGain.toFixed(2)} — not enough alone`);
                        targetCell = `<div class="marks-target ${cls}"${src}>
                            <span class="marks-target-grade">${label}${scopeIsOverall ? '<span class="marks-scope-tag">CGPA</span>' : ''}</span>
                            <span class="marks-target-detail">${detail}</span>
                        </div>`;
                    } else if (eff) {
                        targetCell = '<span class="marks-badge locked">Final</span>';
                    }

                    if (simple) {
                        return `
                        <tr>
                            <td class="marks-subj-name">
                                <button class="marks-expand-btn" onclick="toggleSubjectExpand(${subj.id})" title="Show/hide components">${isOpen ? '▾' : '▸'}</button>
                                ${marksEscapeHtml(subj.name)}
                                <span class="marks-cr-tag">${subj.credits} cr</span>
                            </td>
                            <td>${marksCell}</td>
                            <td>${targetCell}</td>
                            <td>${statusBadgeForSubject(subj)}</td>
                        </tr>
                        ${isOpen ? renderComponentEditor(sem, subj) : ''}`;
                    }
                    return `
                    <tr>
                        <td class="marks-subj-name">
                            <button class="marks-expand-btn" onclick="toggleSubjectExpand(${subj.id})" title="Show/hide components">${isOpen ? '▾' : '▸'}</button>
                            ${marksEscapeHtml(subj.name)}
                        </td>
                        <td><input type="number" class="marks-input comp-num credits-input" min="0" step="0.5" value="${subj.credits}"
                            onchange="updateSubjectCredits(${sem.id}, ${subj.id}, this.value)" title="Credits — drives the SGPA weighting"></td>
                        <td>${marksCell}</td>
                        <td>${gradeCell}</td>
                        <td>${targetCell}</td>
                        <td>
                            ${statusBadgeForSubject(subj)}
                            ${marksAttemptKind(subj) === 'reappear' || !eff ? `<label class="marks-reapp" title="Flag as a reappear (failed) subject">
                                <input type="checkbox" ${subj.reappear ? 'checked' : ''} onchange="toggleReappear(${sem.id}, ${subj.id}, this.checked)"> R
                            </label>` : ''}
                        </td>
                        <td style="white-space:nowrap;">
                            ${eff ? `<button class="marks-lock-btn ${subj.locked ? 'on' : ''}" onclick="toggleSubjectLocked(${sem.id}, ${subj.id})"
                                title="${subj.locked ? 'Locked — click to reopen for improvement' : 'Lock as final — stop suggesting improvement'}">${subj.locked ? '🔒' : '🔓'}</button>` : ''}
                            <button class="marks-del-btn" onclick="deleteMarksSubject(${sem.id}, ${subj.id})" title="Remove subject">🗑️</button>
                        </td>
                    </tr>
                    ${isOpen ? renderComponentEditor(sem, subj) : ''}`;
                }).join('') : `<tr><td colspan="${simple ? 4 : 7}" style="text-align:center;color:var(--text-tertiary);padding:14px;">No subjects yet — add one below.</td></tr>`;

                const presetOpts = Object.entries(MARKS_PRESETS)
                    .map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');

                return `
                    <div class="marks-semester-card" data-sem-id="${sem.id}">
                        <div class="marks-semester-header">
                            <input class="marks-semester-title" value="${marksEscapeHtml(sem.name)}" onchange="renameSemester(${sem.id}, this.value)">
                            <div class="marks-sgpa-badge">
                                <span>SGPA <span class="marks-sgpa-value">${sgpa !== null ? sgpa.toFixed(2) : '—'}</span></span>
                                <span>· ${semCredits} credits</span>
                                ${simple ? '' : `<label class="marks-target-input" title="Optional — the overall CGPA target already covers this term">🎯 Term target
                                    <input type="number" class="marks-input" min="0" max="10" step="0.1" placeholder="—"
                                        value="${sem.targetSGPA != null ? sem.targetSGPA : ''}"
                                        onchange="setSemesterTarget(${sem.id}, this.value)">
                                </label>
                                <button class="marks-del-btn" onclick="deleteSemester(${sem.id})" title="Delete semester">🗑️</button>`}
                            </div>
                        </div>
                        ${planSummary}
                        <div style="overflow-x:auto;">
                        <table class="marks-table">
                            <thead><tr>${simple
                                ? `<th>Subject</th><th>Marks</th><th>${marksScenario.on ? 'What if…' : 'What you need'}</th><th>Status</th>`
                                : `<th>Subject</th><th>Cr</th><th>Marks</th><th>Grade</th><th>${marksScenario.on ? 'What if…' : 'To hit target'}</th><th>Status</th><th></th>`}</tr></thead>
                            <tbody>${rows}</tbody>
                        </table>
                        </div>
                        <div class="marks-add-row" ${simple ? 'style="display:none;"' : ''}>
                            <input type="text" class="marks-input" placeholder="Subject name" id="newSubjName-${sem.id}">
                            <input type="number" class="marks-input credits" placeholder="Cr" min="0" step="0.5" id="newSubjCredits-${sem.id}">
                            <select class="marks-select" id="newSubjPreset-${sem.id}">${presetOpts}</select>
                            <button class="btn btn-primary btn-sm" onclick="addSubject(${sem.id})">+ Add Subject</button>
                        </div>
                    </div>
                `;
            }).join('');
        }


        // ---- Pass/fail verdict, derived straight from the component marks ----
        // Pass rule: overall >= 40/100, AND either >=30% in the end term alone,
        // or >=30% across mid term + end term combined.
        function marksPassFailVerdict(subj) {
            const comps = subj.components || [];
            if (!comps.length) return null;
            const ete = comps.filter(marksIsEndComp);
            if (!ete.length) return null;
            // Only judge once the end-term marks are actually in
            if (!ete.every(marksComponentEntered)) return null;

            const p = marksSubjectProgress(subj);
            const sumW = arr => arr.reduce((s, c) => s + marksEffectiveWeight(subj, c), 0);
            const sumC = arr => arr.reduce((s, c) => s + marksComponentContribution(subj, c), 0);

            const eteW = sumW(ete), eteC = sumC(ete);
            const etePct = eteW > 0 ? (eteC / eteW) * 100 : 0;
            const optionA = etePct >= 30;

            // On a reappear the mid term no longer exists, so option B doesn't apply —
            // the retaken end term already absorbed that weight.
            let optionB = false, combinedPct = null;
            if (!subj.reappearMode) {
                const mteEntered = comps.filter(marksIsMidComp).filter(marksComponentEntered);
                if (mteEntered.length) {
                    const combW = eteW + sumW(mteEntered);
                    if (combW > 0) { combinedPct = ((eteC + sumC(mteEntered)) / combW) * 100; optionB = combinedPct >= 30; }
                }
            }

            const req1 = p.earned >= 40;
            const pass = req1 && (optionA || optionB);
            return { pass, total: p.earned, req1, optionA, optionB, etePct, combinedPct, complete: p.complete, reappear: !!subj.reappearMode };
        }

        // ==================== EXAM CATEGORIES, TYPES & THE ADD / EDIT FORM ====================
        // A category says what kind of sitting it is; a type is the paper ("Mid Term",
        // "CA 2"…). Picking them builds the name, so nothing has to be typed for the
        // usual ones. Older exams have neither and keep working as regular exams.
        const EXAM_CATS = [
            { id: 'regular',     icon: '🎓', label: 'Regular',     color: '#5b8def', hint: "This semester's subjects" },
            { id: 'improvement', icon: '📈', label: 'Improvement', color: '#34d399', hint: 'Re-sitting a paper to raise the grade — any subject, any semester' },
            { id: 'reappear',    icon: '🔁', label: 'Reappear',    color: '#fb923c', hint: 'A paper you have to clear again — any subject, any semester' },
            { id: 'competitive', icon: '🏆', label: 'Competitive', color: '#a78bfa', hint: 'GATE, CAT, GRE, placements… anything outside your course' }
        ];
        const EXAM_KINDS = {
            academic: [
                { id: 'ca1', label: 'CA 1' }, { id: 'ca2', label: 'CA 2' }, { id: 'ca3', label: 'CA 3' },
                { id: 'mid', label: 'Mid Term', mode: true }, { id: 'end', label: 'End Term', mode: true },
                { id: 'test', label: 'Class Test' }, { id: 'quiz', label: 'Quiz' }, { id: 'viva', label: 'Viva' },
                { id: 'other', label: 'Other…' }
            ],
            competitive: [
                { id: 'mock', label: 'Mock Test' }, { id: 'prelims', label: 'Prelims' }, { id: 'mains', label: 'Mains' },
                { id: 'final', label: 'Final' }, { id: 'interview', label: 'Interview' }, { id: 'other', label: 'Other…' }
            ]
        };
        const EXAM_COMPETITIVE = ['GATE', 'CAT', 'GRE', 'IELTS', 'UPSC', 'NPTEL', 'Placement test'];
        let examFilter = 'all';
        let examPastOpen = false;
        let examForm = null;
        // How the list is laid out — remembered per device (a phone and a laptop can differ)
        let examSort = 'date';       // 'date' | 'subject' | 'category'
        let examView = 'strips';     // 'strips' | 'boxes'
        try {
            const pv = JSON.parse(localStorage.getItem('exam_view_v1') || '{}');
            if (['date', 'subject', 'category'].includes(pv.sort)) examSort = pv.sort;
            if (['strips', 'boxes'].includes(pv.view)) examView = pv.view;
        } catch (_) {}
        function examSavePrefs() { try { localStorage.setItem('exam_view_v1', JSON.stringify({ sort: examSort, view: examView })); } catch (_) {} }
        function setExamSort(m) { examSort = m; examSavePrefs(); renderExamCountdown(); }
        function setExamView(m) { examView = m; examSavePrefs(); renderExamCountdown(); }

        function examEsc(t) {
            return String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        }
        function examCat(e) { return EXAM_CATS.find(c => c.id === ((e && e.cat) || 'regular')) || EXAM_CATS[0]; }
        // The category tag already says "Improvement" / "Reappear", so the card title doesn't repeat it
        // (the full name is still what notifications and other screens use).
        function examShownName(e) {
            const pre = e.cat === 'improvement' ? 'Improvement ' : e.cat === 'reappear' ? 'Reappear ' : '';
            const n = String(e.name || '');
            return pre && n.startsWith(pre) && n.length > pre.length ? n.slice(pre.length) : n;
        }
        function examCurrentSubjects() { return Object.keys(allocation).filter(k => k !== 'Other'); }
        function examKindsFor(cat) { return EXAM_KINDS[cat === 'competitive' ? 'competitive' : 'academic']; }

        function examComposeSubject(f) {
            const chosen = (f.subject === '__other' || !f.subject) ? f.subjectText : f.subject;
            return String(chosen || '').trim();
        }
        function examComposeName(f) {
            const k = examKindsFor(f.cat).find(x => x.id === f.kind);
            if (!k) return '';
            let label = k.id === 'other' ? String(f.kindText || '').trim() : k.label;
            if (label && k.mode) label += ` (${f.mode === 'practical' ? 'Practical' : 'Theory'})`;
            const prefix = f.cat === 'improvement' ? 'Improvement ' : f.cat === 'reappear' ? 'Reappear ' : '';
            return label ? (prefix + label).trim() : '';
        }

        function examFormFromExam(e) {
            const cat = (e.cat && EXAM_CATS.some(c => c.id === e.cat)) ? e.cat : 'regular';
            const comp = cat === 'competitive';
            const known = comp ? EXAM_COMPETITIVE.includes(e.subject) : examCurrentSubjects().includes(e.subject);
            const kinds = examKindsFor(cat);
            const hasKind = e.kind && kinds.some(k => k.id === e.kind);
            return {
                editId: e.id, cat,
                subject: known ? e.subject : '__other', subjectText: known ? '' : (e.subject || ''),
                // An older exam has no type — its typed name is kept as the "other" type
                kind: hasKind ? e.kind : 'other', kindText: hasKind && e.kind !== 'other' ? '' : (e.name || ''),
                mode: e.mode === 'practical' ? 'practical' : 'theory',
                date: e.date || '', time: e.time || ''
            };
        }

        function showAddExamModal(editId) {
            document.getElementById('addExamModal')?.remove();
            const existing = editId ? exams.find(x => x.id === editId) : null;
            examForm = existing ? examFormFromExam(existing) : {
                editId: null, cat: 'regular', subject: examCurrentSubjects()[0] || '__other', subjectText: '',
                kind: '', kindText: '', mode: 'theory', date: '', time: ''
            };
            const modal = document.createElement('div');
            modal.className = 'auth-modal active';
            modal.id = 'addExamModal';
            modal.addEventListener('click', ev => { if (ev.target === modal) modal.remove(); });
            document.body.appendChild(modal);
            renderExamForm();
        }

        function examSetCat(id) {
            const f = examForm; if (!f || f.cat === id) return;
            const wasComp = f.cat === 'competitive';
            f.cat = id;
            if ((id === 'competitive') !== wasComp) { f.kind = ''; f.kindText = ''; f.subject = id === 'competitive' ? '' : (examCurrentSubjects()[0] || '__other'); f.subjectText = ''; }
            // A re-sit is nearly always an End Term
            if ((id === 'improvement' || id === 'reappear') && !f.kind) f.kind = 'end';
            renderExamForm();
        }

        function examPick(key, value) {
            if (!examForm) return;
            examForm[key] = value;
            renderExamForm();
            if (value === '__other' || (key === 'kind' && value === 'other')) {
                setTimeout(() => document.querySelector('#addExamModal input[type=text]')?.focus(), 30);
            }
        }

        function examPreview() {
            const el = document.getElementById('examPreviewName'); if (!el || !examForm) return;
            const subj = examComposeSubject(examForm), name = examComposeName(examForm);
            const cat = examCat(examForm);
            el.innerHTML = `<small>This will show as</small>${cat.icon} ${examEsc(subj || '…')} · ${examEsc(name || (subj ? subj + ' Exam' : '…'))}`;
        }

        function renderExamForm() {
            const modal = document.getElementById('addExamModal'); if (!modal || !examForm) return;
            const f = examForm, comp = f.cat === 'competitive';
            const cat = examCat(f);
            const kinds = examKindsFor(f.cat);
            const kind = kinds.find(k => k.id === f.kind);
            const textInput = (val, ph, field) =>
                `<input type="text" class="todo-input exam-input" placeholder="${examEsc(ph)}" value="${examEsc(val)}" oninput="examForm.${field}=this.value; examPreview()">`;

            const subjectBlock = comp
                ? `<div class="exam-field-label">Which exam?</div>
                   <div class="exam-chips">
                       ${EXAM_COMPETITIVE.map(n => `<button type="button" class="${f.subject === n ? 'on' : ''}" onclick="examPick('subject', '${n}')">${n}</button>`).join('')}
                       <button type="button" class="${f.subject === '__other' ? 'on' : ''}" onclick="examPick('subject', '__other')">Other…</button>
                   </div>
                   ${f.subject === '__other' ? textInput(f.subjectText, 'Exam name (e.g. GATE CSE 2027)', 'subjectText') : ''}`
                : `<div class="exam-field-label">Subject</div>
                   <select class="todo-select exam-input" style="margin-top:0;" onchange="examPick('subject', this.value)">
                       ${examCurrentSubjects().map(sj => `<option value="${sj}" ${f.subject === sj ? 'selected' : ''}>${sj}</option>`).join('')}
                       <option value="__other" ${f.subject === '__other' ? 'selected' : ''}>✏️ Another subject (type it)…</option>
                   </select>
                   ${f.subject === '__other' ? textInput(f.subjectText, 'Subject code or name (e.g. CSE101)', 'subjectText') : ''}`;

            modal.innerHTML = `
                <div class="auth-modal-content">
                    <button class="auth-modal-close" onclick="this.closest('.auth-modal').remove()">×</button>
                    <h3 class="exam-modal-title" style="color: var(--accent-primary);">${f.editId ? '✏️ Edit exam' : '📅 Add exam'}</h3>

                    <div class="exam-seg">
                        ${EXAM_CATS.map(c => `<button type="button" class="${f.cat === c.id ? 'on' : ''}" style="--c:${c.color}" onclick="examSetCat('${c.id}')"><span>${c.icon}</span>${c.label}</button>`).join('')}
                    </div>
                    <div class="exam-hint">${cat.hint}</div>

                    ${subjectBlock}

                    <div class="exam-field-label">Type</div>
                    <div class="exam-chips">
                        ${kinds.map(k => `<button type="button" class="${f.kind === k.id ? 'on' : ''}" onclick="examPick('kind', '${k.id}')">${k.label}</button>`).join('')}
                    </div>
                    ${kind && kind.mode ? `<div class="exam-mode">
                        <button type="button" class="${f.mode !== 'practical' ? 'on' : ''}" onclick="examPick('mode', 'theory')">Theory</button>
                        <button type="button" class="${f.mode === 'practical' ? 'on' : ''}" onclick="examPick('mode', 'practical')">Practical</button></div>` : ''}
                    ${kind && kind.id === 'other' ? textInput(f.kindText, "What's it called? (e.g. Lab exam)", 'kindText') : ''}

                    <div class="exam-field-label">When</div>
                    <div class="exam-when">
                        <input type="date" class="todo-select" value="${examEsc(f.date)}" oninput="examForm.date=this.value" onchange="examForm.date=this.value" aria-label="Exam date">
                        <input type="time" class="todo-select" value="${examEsc(f.time)}" oninput="examForm.time=this.value" onchange="examForm.time=this.value" aria-label="Start time (optional)" title="Start time — optional">
                    </div>
                    <div class="exam-hint">Time is optional — add it and the countdown switches to hours and minutes on the last day.</div>

                    <div class="exam-preview" id="examPreviewName"></div>
                    <button class="btn btn-primary" onclick="addExam()" style="width: 100%; margin-top: 14px;">${f.editId ? 'Save changes' : 'Add exam'}</button>
                </div>`;
            examPreview();
        }

        function addExam() {
            const f = examForm; if (!f) return;
            const subject = examComposeSubject(f);
            if (!subject) { showToast(f.cat === 'competitive' ? 'Pick or type which exam it is' : 'Pick or type the subject', 'warning'); return; }
            if (!f.date) { showToast('Please select a date', 'warning'); return; }
            const kind = examKindsFor(f.cat).find(k => k.id === f.kind);
            const fields = {
                subject, name: examComposeName(f) || `${subject} Exam`,
                date: f.date, time: f.time || null,
                cat: f.cat, kind: f.kind || null, mode: kind && kind.mode ? (f.mode === 'practical' ? 'practical' : 'theory') : null
            };
            const existing = f.editId ? exams.find(e => e.id === f.editId) : null;
            if (existing) Object.assign(existing, fields);
            else exams.push({ id: Date.now(), ...fields, v: 2 });
            saveExams(); renderExamCountdown();
            document.getElementById('addExamModal')?.remove();
            showToast(existing ? 'Exam updated' : 'Exam added!', 'success');
        }

        function deleteExam(id) {
            if (!confirm('Delete this exam?')) return;
            exams = exams.filter(e => e.id !== id);
            saveExams(); renderExamCountdown();
        }

        function setExamFilter(f) { examFilter = f; renderExamCountdown(); }

        function renderExamCountdown() {
            const grid = document.getElementById('examCountdownGrid');
            const noExamsMsg = document.getElementById('noExamsMessage');
            const toolbar = document.getElementById('examToolbar');
            const pastEl = document.getElementById('examPast');
            if (!grid) return;
            const now = new Date();
            const today = new Date(now); today.setHours(0, 0, 0, 0);
            const inFilter = e => examFilter === 'all' || ((e.cat || 'regular') === examFilter);
            const byDate = (a, b) => examStartDate(a) - examStartDate(b);

            // A finished exam stays until it's rated — it only leaves once you've said how it went
            const active = exams.filter(e => !e.rating && !e.archived);
            const past = exams.filter(e => e.rating || e.archived);
            const shown = active.filter(inFilter).sort(byDate);

            // ---- filter bar, sort + view controls, what's next ----
            const present = EXAM_CATS.filter(c => exams.some(e => (e.cat || 'regular') === c.id));
            const nextUp = active.filter(e => examStartDate(e) > now).sort(byDate)[0];
            let toolbarHtml = '';
            if (exams.length) {
                toolbarHtml += `<div class="exam-bar">
                    ${present.length > 1 ? `<div class="exam-filter">
                        <button type="button" class="${examFilter === 'all' ? 'on' : ''}" onclick="setExamFilter('all')">All · ${active.length}</button>
                        ${present.map(c => `<button type="button" class="${examFilter === c.id ? 'on' : ''}" style="--c:${c.color}" onclick="setExamFilter('${c.id}')">${c.icon} ${c.label} · ${active.filter(e => (e.cat || 'regular') === c.id).length}</button>`).join('')}
                    </div>` : '<span></span>'}
                    <div class="exam-controls">
                        <span class="exam-ctl" title="Group the list by">
                            <span class="exam-ctl-label">Sort</span>
                            <span class="exam-mini-seg">
                                <button type="button" class="${examSort === 'date' ? 'on' : ''}" onclick="setExamSort('date')">📅 Date</button>
                                <button type="button" class="${examSort === 'subject' ? 'on' : ''}" onclick="setExamSort('subject')">📚 Subject</button>
                                <button type="button" class="${examSort === 'category' ? 'on' : ''}" onclick="setExamSort('category')">🏷️ Type</button>
                            </span>
                        </span>
                        <span class="exam-ctl" title="How each exam is shown">
                            <span class="exam-mini-seg">
                                <button type="button" class="${examView === 'strips' ? 'on' : ''}" onclick="setExamView('strips')" aria-label="Strips" title="Strips — one line each">☰ Strips</button>
                                <button type="button" class="${examView === 'boxes' ? 'on' : ''}" onclick="setExamView('boxes')" aria-label="Boxes" title="Boxes — cards">▦ Boxes</button>
                            </span>
                        </span>
                    </div>
                </div>`;
            }
            if (nextUp) {
                const nd = Math.round((new Date(examStartDate(nextUp)).setHours(0, 0, 0, 0) - today) / 86400000);
                toolbarHtml += `<div class="exam-next">Next: <b>${examEsc(nextUp.subject || '')} ${examEsc(nextUp.name || '')}</b> · ${nd <= 0 ? 'today' : nd === 1 ? 'tomorrow' : 'in ' + nd + ' days'}</div>`;
            }
            if (toolbar) toolbar.innerHTML = toolbarHtml;
            grid.classList.toggle('strips', examView === 'strips');

            // ---- finished exams that have been rated (or old ones archived) ----
            if (pastEl) {
                const pastShown = past.filter(inFilter).sort((a, b) => byDate(b, a));
                pastEl.innerHTML = pastShown.length ? `<details class="exam-past" ${examPastOpen ? 'open' : ''} ontoggle="examPastOpen = this.open">
                    <summary>Past exams · ${pastShown.length}</summary>
                    ${pastShown.map(e => {
                        const c = examCat(e);
                        const d = examStartDate(e).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                        const r = e.rating ? EXAM_RATINGS[e.rating - 1] : null;
                        return `<div class="exam-past-row"><span class="exam-past-rate" title="${r ? r.label : 'Not rated'}">${r ? r.icon : '—'}</span>
                            <span class="exam-past-main"><b>${examEsc(e.subject || '')}</b> · ${examEsc(examShownName(e))} <span class="exam-tag" style="--c:${c.color}">${c.icon} ${c.label}</span></span>
                            <span class="exam-past-date">${d}</span>
                            <button class="exam-btn" onclick="showAddExamModal(${e.id})" title="Edit" aria-label="Edit exam">✏️</button>
                            <button class="exam-btn" onclick="deleteExam(${e.id})" title="Delete" aria-label="Delete exam">🗑️</button></div>`;
                    }).join('')}
                </details>` : '';
            }

            if (shown.length === 0) {
                grid.innerHTML = '';
                if (noExamsMsg) {
                    noExamsMsg.style.display = 'block';
                    const t = noExamsMsg.querySelector('.empty-state-text');
                    if (t) t.textContent = exams.length === 0
                        ? 'No exams yet. Tap "+ Add Exam" — regular, improvement, reappear or competitive.'
                        : (active.length === 0 ? 'Nothing coming up. Past exams are listed below.' : 'No exams in this category.');
                }
                return;
            }
            if (noExamsMsg) noExamsMsg.style.display = 'none';

            // Everything a card or a strip needs to say about one exam
            const info = exam => {
                const c = examCat(exam);
                const start = examStartDate(exam);
                const ms = start - now;
                const dayDiff = Math.round((new Date(start).setHours(0, 0, 0, 0) - today) / 86400000);
                const when = start.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) +
                    (exam.time ? ' · ' + start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '');
                const tools = `<button class="exam-btn" onclick="showAddExamModal(${exam.id})" title="Edit" aria-label="Edit exam">✏️</button><button class="exam-btn" onclick="deleteExam(${exam.id})" title="Delete" aria-label="Delete exam">🗑️</button>`;
                const rate = `<div class="exam-rate">${EXAM_RATINGS.map((r, i) =>
                    `<button class="exam-rate-btn" onclick="rateExam(${exam.id}, ${i + 1})" title="${r.label}" aria-label="${r.label}">${r.icon}</button>`).join('')}</div>`;
                if (ms <= 0) {
                    const inProgress = exam.time && -ms < 3 * 3600000;
                    const q = inProgress ? 'In progress — rate it when you\'re out'
                        : dayDiff === 0 && !exam.time ? 'Today — how did it go?' : 'How did it go?';
                    return { c, when, tools, rate, done: true, q, urgency: '' };
                }
                // Days while there's more than a day to go, then hours and minutes
                let big, label;
                if (!exam.time) {
                    big = dayDiff; label = `${dayDiff === 1 ? 'day' : 'days'} left`;
                } else {
                    const mins = Math.ceil(ms / 60000);
                    const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
                    if (d >= 1)      { big = d;       label = `${d === 1 ? 'day' : 'days'}${h ? ' ' + h + 'h' : ''} left`; }
                    else if (h >= 1) { big = `${h}h`; label = `${m}m left`; }
                    else             { big = `${m}m`; label = 'left'; }
                }
                const urgency = ms <= 3 * 86400000 ? 'urgent' : ms <= 7 * 86400000 ? 'soon' : '';
                return { c, when, tools, rate, done: false, big, label, urgency };
            };

            // Sorted by subject, the group heading already says which one — don't repeat it on every exam
            const bySubject = examSort === 'subject';
            const card = exam => {
                const n = info(exam);
                const head = `<div class="exam-tags"><span class="exam-tag">${n.c.icon} ${n.c.label}</span></div>
                    ${bySubject ? '' : `<div class="exam-code">${examEsc(exam.subject || '')}</div>`}
                    <div class="exam-subject">${examEsc(examShownName(exam))}</div>
                    <div class="exam-date">${n.when}</div>`;
                if (n.done) {
                    return `<div class="exam-card done" style="--c:${n.c.color}">${head}
                        <div class="exam-rate-q">${n.q}</div>${n.rate}
                        <div class="exam-actions">${n.tools}</div>
                    </div>`;
                }
                return `<div class="exam-card ${n.urgency}" style="--c:${n.c.color}">${head}
                    <div class="exam-countdown"><span class="exam-days">${n.big}</span><span class="exam-label">${n.label}</span></div>
                    <div class="exam-actions"><button class="exam-btn" onclick="showExamTopicsChecklist(${exam.id})">Topics${exam.topics?.length ? ' '+exam.topics.filter(t=>t.done).length+'/'+exam.topics.length : ''}</button><button class="exam-btn" onclick="createExamStudyPlan(${exam.id})">Plan</button>${n.tools}</div>
                </div>`;
            };

            // One line each: category · subject · name, the date underneath, the countdown on the right
            const strip = exam => {
                const n = info(exam);
                const main = `<div class="exam-strip-main">
                        <div class="exam-strip-title"><span class="exam-tag">${n.c.icon} ${n.c.label}</span>${bySubject ? '' : `<b>${examEsc(exam.subject || '')}</b>`}<span class="exam-strip-name">${examEsc(examShownName(exam))}</span></div>
                        <div class="exam-strip-when">${n.when}</div>
                    </div>`;
                if (n.done) {
                    return `<div class="exam-strip done" style="--c:${n.c.color}">${main}
                        <div class="exam-strip-mid"><span class="exam-strip-q">${n.q}</span>${n.rate}</div>
                        <div class="exam-strip-actions">${n.tools}</div>
                    </div>`;
                }
                return `<div class="exam-strip ${n.urgency}" style="--c:${n.c.color}">${main}
                    <div class="exam-strip-mid"><span class="exam-strip-days">${n.big}</span><span class="exam-strip-label">${n.label}</span></div>
                    <div class="exam-strip-actions"><button class="exam-btn" onclick="showExamTopicsChecklist(${exam.id})">Topics${exam.topics?.length ? ' '+exam.topics.filter(t=>t.done).length+'/'+exam.topics.length : ''}</button><button class="exam-btn" onclick="createExamStudyPlan(${exam.id})">Plan</button>${n.tools}</div>
                </div>`;
            };
            const draw = examView === 'strips' ? strip : card;

            // ---- grouping: what the list is sorted by ----
            let groups;
            if (examSort === 'subject') {
                const map = new Map();
                shown.forEach(e => {
                    const key = String(e.subject || '—').trim().toUpperCase();
                    if (!map.has(key)) map.set(key, { title: String(e.subject || '—').trim(), list: [] });
                    map.get(key).list.push(e);
                });
                groups = [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([, g]) => [`📚 ${examEsc(g.title)}`, g.list]);   // each group is already in date order
            } else if (examSort === 'category') {
                groups = EXAM_CATS.map(c => [`${c.icon} ${c.label}`, shown.filter(e => (e.cat || 'regular') === c.id)]);
            } else {
                // by date: rate it first, then this week, then later
                const awaiting = shown.filter(e => examStartDate(e) <= now);
                const week = shown.filter(e => { const ms = examStartDate(e) - now; return ms > 0 && ms <= 7 * 86400000; });
                const later = shown.filter(e => examStartDate(e) - now > 7 * 86400000);
                groups = [['⭐ Needs your rating', awaiting], ['This week', week], ['Later', later]];
            }
            groups = groups.filter(g => g[1].length);
            grid.innerHTML = groups.map(([title, list]) =>
                (groups.length > 1 ? `<div class="exam-group-head">${title} <small>${list.length}</small></div>` : '') + list.map(draw).join('')
            ).join('');
        }
        
        function createExamStudyPlan(examId) {
            const exam = exams.find(e => e.id === examId);
            if (!exam) return;
            const examDate = examStartDate(exam); examDate.setHours(0, 0, 0, 0);
            const today = new Date(); today.setHours(0,0,0,0);
            const daysLeft = Math.round((examDate - today) / (1000 * 60 * 60 * 24));
            if (daysLeft <= 0) { showToast('Exam is today or passed!', 'warning'); return; }
            const tasks = daysLeft >= 7 ? [
                { text: `Review all ${exam.subject} notes`, daysBefore: 7 },
                { text: `Practice problems - ${exam.subject}`, daysBefore: 5 },
                { text: `Past papers - ${exam.subject}`, daysBefore: 3 },
                { text: `Final revision - ${exam.subject}`, daysBefore: 1 }
            ] : [{ text: `Intensive review - ${exam.subject}`, daysBefore: daysLeft }];
            if (todos.some(task => task.examPlanId === examId)) {
                showToast('A study plan already exists for this exam', 'info');
                return;
            }
            let added = 0;
            tasks.forEach((task, index) => {
                const dueDate = new Date(examDate); dueDate.setDate(dueDate.getDate() - task.daysBefore);
                const date = localDate(dueDate);
                const existing = todos.find(t => !t.examPlanId && t.task === task.text && t.dueDate === date);
                if (existing) {
                    existing.examPlanId = examId;
                    existing.examPlanStep = index;
                    return;
                }
                added++;
                // Competitive / other-semester subjects aren't in the app's subject list — file those under Other
                todos.push({
                    id: Date.now() + Math.random(), task: task.text,
                    subject: allocation[exam.subject] ? exam.subject : 'Other',
                    kind: 'study', priority: task.daysBefore <= 2 ? 'high' : 'medium',
                    dueDate: date, dueWindow: null, dueTime: null, estimatedMinutes: null,
                    recurring: null, category: null, completed: false, accumulatedSeconds: 0,
                    lastStartTime: null, createdAt: new Date().toISOString(), subtasks: [],
                    sessionNotes: [], sessionRatings: [], isFocusTodo: false,
                    examPlanId: examId, examPlanStep: index
                });
            });
            saveTodosState(); renderTodos();
            showToast(added ? `Created ${added} study task${added === 1 ? '' : 's'}` : 'A study plan already exists for this exam',
                added ? 'success' : 'info');
        }

        // ==================== PART 1: DAILY GOAL PROGRESS ====================
        function updateDailyGoalProgress() {
            // Ensure settings are loaded with default daily goals
            const dailyGoalHours = getTodayGoal() || 8; // Fallback to 8 if undefined
            const today = localDate();
            let todayHours = 0;
            const todayData = dailyHistory && dailyHistory.find(d => d.date === today);
            if (todayData) todayHours = todayData.hours;
            
            const valueEl = document.getElementById('dailyGoalValue');
            const fillEl = document.getElementById('dailyGoalFill');
            if (valueEl) valueEl.textContent = `${todayHours.toFixed(1)} / ${dailyGoalHours.toFixed(1)}h`;
            if (fillEl) {
                const percent = dailyGoalHours > 0 ? Math.min((todayHours / dailyGoalHours) * 100, 100) : 0;
                fillEl.style.width = percent + '%';
                fillEl.classList.toggle('exceeded', todayHours >= dailyGoalHours);
            }
            updateSubjectDeficit();
        }
        
        function updateSubjectDeficit() {
            const grid = document.getElementById('subjectDeficitGrid');
            if (!grid) return;
            const subjects = Object.keys(allocation);
            grid.innerHTML = subjects.slice(0, 6).map(subject => {
                const alloc = allocation[subject];
                const studied = (alloc.studied / 3600);
                const dailyTarget = alloc.weeklyHours / 7;
                const dayOfWeek = new Date().getDay() || 7;
                const expectedByNow = dailyTarget * dayOfWeek;
                const diff = studied - expectedByNow;
                const status = diff >= 0 ? 'ahead' : 'behind';
                return `<div class="deficit-item ${status}">
                    <div class="deficit-subject">${subject}</div>
                    <div class="deficit-value ${status}">${diff >= 0 ? '+' : ''}${diff.toFixed(1)}h</div>
                </div>`;
            }).join('');
        }

        // ==================== PART 1: STREAK HEATMAP ====================
        function renderStreakHeatmap() {
            const container = document.getElementById('streakHeatmap');
            if (!container) return;
            const today = new Date(); const cells = [];
            for (let i = 34; i >= 0; i--) {
                const date = new Date(today); date.setDate(date.getDate() - i);
                const dateStr = localDate(date);
                const dayData = dailyHistory.find(d => d.date === dateStr);
                const hours = dayData ? dayData.hours : 0;
                const level = hours === 0 ? 0 : hours < 2 ? 1 : hours < 4 ? 2 : hours < 6 ? 3 : 4;
                const isToday = i === 0;
                cells.push(`<div class="heatmap-day level-${level} ${isToday ? 'today' : ''}" title="${dateStr}: ${hours.toFixed(1)}h">
                    <div class="heatmap-tooltip">${date.toLocaleDateString('en-US', {month:'short',day:'numeric'})}: ${hours.toFixed(1)}h</div>
                </div>`);
            }
            container.innerHTML = cells.join('');
        }

        // ==================== PART 1: QUICK NOTES ====================
        let quickNotes = [];
        let notesFilter = 'all';
        let notesLimit=20;
        
        function loadQuickNotes() {
            const saved = localStorage.getItem('quickNotes_v1');
            if (saved) { try { quickNotes = JSON.parse(saved); } catch(e) { quickNotes = []; } }
            renderSubjectNotes();
        }
        
        function saveQuickNotes() { localStorage.setItem('quickNotes_v1', JSON.stringify(quickNotes)); }
        
        function saveQuickNote() {
            const input = document.getElementById('quickNotesInput');
            const subject = document.getElementById('quickNoteSubject').value;
            const text = input.value.trim();
            if (!text) { showToast('Please enter a note', 'warning'); return; }
            quickNotes.unshift({ id: Date.now(), text, subject, createdAt: new Date().toISOString() });
            notesLimit=20;
            saveQuickNotes(); input.value = ''; updateCharCount();
            renderSubjectNotes(); showToast('Note saved!', 'success');
        }
        
        function deleteNote(id) {
            const idx=quickNotes.findIndex(n=>String(n.id)===String(id));
            if(idx<0)return;
            const note=quickNotes.splice(idx,1)[0];
            saveQuickNotes(); renderSubjectNotes();
            showToast('Note deleted','success',{label:'Undo',fn:()=>{
                quickNotes.splice(idx,0,note);saveQuickNotes();renderSubjectNotes();
            }});
        }

        function filterNotesBySubject(subject) {
            notesFilter = subject; notesLimit=20; renderSubjectNotes();
        }
        function findNotes(){notesLimit=20;renderSubjectNotes();}
        function moreNotes(){notesLimit+=20;renderSubjectNotes();}

        function renderSubjectNotes() {
            const container = document.getElementById('subjectNotesList');
            if (!container) return;
            const search=document.getElementById('notesSearch')?.value.trim().toLowerCase() || '';
            const filter=document.getElementById('notesSubjectFilter');
            const subjects=new Set(quickNotes.map(n=>n.subject));
            if(filter)for(const subject of subjects){
                if(![...filter.options].some(o=>o.value===subject))filter.add(new Option(subject,subject));
            }
            const filtered = quickNotes.filter(n=>(notesFilter==='all'||n.subject===notesFilter)&&String(n.text+' '+n.subject).toLowerCase().includes(search));
            if (!filtered.length) {
                container.innerHTML = '<p class="review-empty">'+(quickNotes.length?'No matching notes. Try a different search.':'No notes yet. Capture a thought above.')+'</p>';
                return;
            }
            container.innerHTML = filtered.slice(0, notesLimit).map(note => `
                <div class="subject-note-item">
                    <div class="subject-note-header">
                        <span class="subject-note-subject">${taskEscape(note.subject)}</span>
                        <span class="subject-note-date">${new Date(note.createdAt).toLocaleDateString()}</span>
                        <button type="button" aria-label="Delete note" onclick="deleteNote(${taskEscape(JSON.stringify(note.id))})">×</button>
                    </div>
                    <div class="subject-note-content">${taskEscape(note.text)}</div>
                </div>`).join('')+`<p class="review-empty">Showing ${Math.min(notesLimit,filtered.length)} of ${filtered.length} notes</p>`+
                    (filtered.length>notesLimit?'<button class="btn btn-secondary" onclick="moreNotes()">Show more notes</button>':'');
        }

        function updateCharCount() {
            const input = document.getElementById('quickNotesInput');
            const counter = document.getElementById('notesCharCount');
            if (input && counter) counter.textContent = `${input.value.length} / 2000`;
        }

        // ==================== PART 2: BEST HOURS ANALYSIS ====================
        let hourlyStudyData = {};
        
        function initializeBestHours() {
            loadHourlyData();
            renderBestHoursChart();
            updateWeeklyComparison();
        }
        
        function loadHourlyData() {
            const saved = localStorage.getItem('hourlyStudyData_v1');
            if (saved) { try { hourlyStudyData = JSON.parse(saved); } catch(e) { hourlyStudyData = {}; } }
        }
        
        function saveHourlyData() { localStorage.setItem('hourlyStudyData_v1', JSON.stringify(hourlyStudyData)); }
        
        function recordStudyHour() {
            const hour = new Date().getHours();
            const today = localDate();
            const key = `${today}-${hour}`;
            hourlyStudyData[key] = (hourlyStudyData[key] || 0) + 1;
            saveHourlyData();
        }
        
        function renderBestHoursChart() {
            const container = document.getElementById('bestHoursChart');
            if (!container) return;
            
            // Aggregate hours from 6am to 11pm
            const hourTotals = {};
            for (let h = 6; h <= 23; h++) hourTotals[h] = 0;
            
            Object.entries(hourlyStudyData).forEach(([key, count]) => {
                const hour = parseInt(key.split('-').pop());
                if (hour >= 6 && hour <= 23) hourTotals[hour] += count;
            });
            
            const max = Math.max(...Object.values(hourTotals), 1);
            const peakHour = Object.entries(hourTotals).sort((a, b) => b[1] - a[1])[0];
            
            container.innerHTML = Object.entries(hourTotals).map(([hour, count]) => {
                const height = Math.max((count / max) * 100, 5);
                const isPeak = count === hourTotals[peakHour[0]] && count > 0;
                return `<div class="hour-bar ${isPeak ? 'peak' : ''}" style="height: ${height}%;" title="${hour}:00 - ${count} sessions"></div>`;
            }).join('');
            
            const peakText = document.getElementById('peakHoursText');
            if (peakText && peakHour[1] > 0) {
                peakText.textContent = `Peak productivity: ${peakHour[0]}:00 - ${parseInt(peakHour[0]) + 1}:00`;
            }
        }

        // ==================== PART 2: WEEKLY COMPARISON ====================
        function updateWeeklyComparison() {
            const today = new Date();
            const startOfWeek = new Date(today.getFullYear(),today.getMonth(),today.getDate());
            const elapsedDays = (today.getDay()-(settings.weekStart==='sunday'?0:1)+7)%7;
            startOfWeek.setDate(startOfWeek.getDate()-elapsedDays);
            const previousWeek = new Date(startOfWeek); previousWeek.setDate(previousWeek.getDate()-7);
            const startKey = localDate(startOfWeek), previousKey=localDate(previousWeek), todayKey=localDate(today);
            let thisWeekHours=0, lastWeekHours=0;
            dailyHistory.forEach(day=>{
                if(day.date>=startKey && day.date<=todayKey) thisWeekHours+=Number(day.hours)||0;
                else if(day.date>=previousKey && day.date<startKey) lastWeekHours+=Number(day.hours)||0;
            });

            // Update UI
            const thisWeekEl = document.getElementById('thisWeekHours');
            const lastWeekEl = document.getElementById('lastWeekHours');
            const diffEl = document.getElementById('weekDiff');
            
            if (thisWeekEl) thisWeekEl.textContent = thisWeekHours.toFixed(1) + 'h';
            if (lastWeekEl) lastWeekEl.textContent = lastWeekHours.toFixed(1) + 'h';
            
            if (diffEl) {
                const diff = thisWeekHours - lastWeekHours;
                diffEl.textContent = diff >= 0 ? `+${diff.toFixed(1)}h` : `${diff.toFixed(1)}h`;
                diffEl.className = `comparison-diff ${diff >= 0 ? 'positive' : 'negative'}`;
            }
            
            // Tasks done this week
            const tasksEl = document.getElementById('thisWeekTasks');
            if (tasksEl) {
                const tasksDone = todos.filter(t => t.completed && t.createdAt && 
                    new Date(t.createdAt) >= startOfWeek).length;
                tasksEl.textContent = tasksDone;
            }
            
            // Average session time
            const avgEl = document.getElementById('avgSessionTime');
            if (avgEl) {
                if (currentWeekSessions.length > 0) {
                    const avgSeconds = currentWeekSessions.reduce((a, s) => a + s.duration, 0) / currentWeekSessions.length;
                    avgEl.textContent = Math.round(avgSeconds / 60) + 'm';
                } else {
                    avgEl.textContent = '0m';
                }
            }
            
            // Show recovery plan if behind
            updateRecoveryPlan(thisWeekHours, lastWeekHours);
        }
        
        function updateRecoveryPlan(thisWeek, lastWeek) {
            const planEl = document.getElementById('recoveryPlan');
            const suggestionEl = document.getElementById('recoverySuggestion');
            if (!planEl || !suggestionEl) return;
            
            const goal = Number(settings.weeklyGoal) || 0;
            const remaining = Math.max(0,goal-thisWeek);
            const elapsed = (new Date().getDay()-(settings.weekStart==='sunday'?0:1)+7)%7;
            const daysLeft=7-elapsed;
            const required = remaining/daysLeft;
            const expected = goal*elapsed/7;
            planEl.style.display = goal>0 ? 'block' : 'none';
            suggestionEl.textContent = remaining===0 ? 'You reached your weekly study target.' :
                `${remaining.toFixed(1)}h remaining · ${daysLeft} study day${daysLeft===1?'':'s'} left including today · ${required.toFixed(1)}h/day to reach your goal.`+
                (required>12 ? ' Consider adjusting your target to a sustainable pace.' : (thisWeek<expected?' You are below the elapsed-week target.':' You are on pace.'));
        }

        function applyRecoveryPlan() {
            scrollToSection('scheduleSection');
        }

        // ==================== PART 2: DISTRACTION COUNTER ====================
        let distractions = { count: 0, date: null, log: [] };
        
        function loadDistractions() {
            const saved = localStorage.getItem('distractions_v1');
            if (saved) {
                try {
                    distractions = JSON.parse(saved);
                    const today = localDate();
                    if (distractions.date !== today) {
                        distractions = { count: 0, date: today, log: [] };
                    }
                } catch(e) { distractions = { count: 0, date: localDate(), log: [] }; }
            }
            updateDistractionDisplay();
        }
        
        function saveDistractions() { localStorage.setItem('distractions_v1', JSON.stringify(distractions)); }
        
        function logDistraction() {
            distractions.count++;
            distractions.log.push({ time: new Date().toISOString(), hour: new Date().getHours() });
            saveDistractions();
            updateDistractionDisplay();
            hapticFeedback('light');
            
            if (distractions.count === 5) {
                showToast('5 distractions today. Consider a focus session!', 'warning');
            }
        }
        
        function updateDistractionDisplay() {
            const countEl = document.getElementById('distractionCount');
            if (countEl) countEl.textContent = distractions.count;
        }

        // ==================== PART 2: DAILY REVIEW PROMPT ====================
        let dailyReviewShown = false;
        
        function checkDailyReview() {
            // Check if auto daily review is enabled
            const autoDailyReview = document.getElementById('autoDailyReview')?.checked !== false;
            if (!autoDailyReview) return;
            
            const hour = new Date().getHours();
            const today = localDate();
            const lastReview = localStorage.getItem('lastDailyReview');
            
            // Show review prompt at 9pm if not shown today
            if (hour >= 21 && lastReview !== today && !dailyReviewShown) {
                dailyReviewShown = true;
                setTimeout(showDailyReviewPrompt, 5000); // Show after 5 seconds
            }
        }
        
        function showDailyReviewPrompt() {
            // Calculate today's stats
            const today = localDate();
            const todayData = dailyHistory.find(d => d.date === today);
            const hoursStudied = todayData ? todayData.hours.toFixed(1) : '0';
            const tasksDone = todos.filter(t => t.completed && t.createdAt?.startsWith(today)).length;
            const sessionsToday = currentWeekSessions.filter(s => s.timestamp?.startsWith(today)).length;
            
            const modal = document.createElement('div');
            modal.className = 'daily-review-modal';
            modal.id = 'dailyReviewModal';
            modal.innerHTML = `
                <div class="daily-review-content">
                    <div class="daily-review-header">
                        <span style="font-size: 32px;">🌙</span>
                        <div>
                            <h3 style="margin: 0; color: var(--text-primary);">Daily Review</h3>
                            <p style="margin: 4px 0 0; font-size: 14px; color: var(--text-tertiary);">How was your study day?</p>
                        </div>
                    </div>
                    <div class="daily-review-stats">
                        <div class="review-stat">
                            <div class="review-stat-value">${hoursStudied}h</div>
                            <div class="review-stat-label">Studied</div>
                        </div>
                        <div class="review-stat">
                            <div class="review-stat-value">${tasksDone}</div>
                            <div class="review-stat-label">Tasks Done</div>
                        </div>
                        <div class="review-stat">
                            <div class="review-stat-value">${sessionsToday}</div>
                            <div class="review-stat-label">Sessions</div>
                        </div>
                    </div>
                    <div style="margin-bottom: 16px;">
                        <label style="display: block; margin-bottom: 8px; font-size: 14px; color: var(--text-secondary);">What went well today?</label>
                        <textarea id="reviewWentWell" class="session-notes-textarea" placeholder="e.g., Finished all math problems..." style="min-height: 80px;"></textarea>
                    </div>
                    <div style="margin-bottom: 16px;">
                        <label style="display: block; margin-bottom: 8px; font-size: 14px; color: var(--text-secondary);">What to improve tomorrow?</label>
                        <textarea id="reviewToImprove" class="session-notes-textarea" placeholder="e.g., Start earlier, fewer breaks..." style="min-height: 80px;"></textarea>
                    </div>
                    <div style="display: flex; gap: 12px; justify-content: flex-end;">
                        <button class="btn btn-secondary" onclick="skipDailyReview()">Skip</button>
                        <button class="btn btn-primary" onclick="saveDailyReview()">Save Review</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }
        
        function saveDailyReview() {
            const wentWell = document.getElementById('reviewWentWell')?.value || '';
            const toImprove = document.getElementById('reviewToImprove')?.value || '';
            const today = localDate();
            
            // Save review
            let reviews = JSON.parse(localStorage.getItem('dailyReviews_v1') || '[]');
            reviews.push({ date: today, wentWell, toImprove, timestamp: localDate() + 'T' + new Date().toTimeString().slice(0,8) });
            if (reviews.length > 30) reviews = reviews.slice(-30);
            localStorage.setItem('dailyReviews_v1', JSON.stringify(reviews));
            localStorage.setItem('lastDailyReview', today);
            
            document.getElementById('dailyReviewModal')?.remove();
            showToast('Daily review saved!', 'success');
        }
        
        function skipDailyReview() {
            localStorage.setItem('lastDailyReview', localDate());
            document.getElementById('dailyReviewModal')?.remove();
        }

        // ==================== PART 2: BREAK ENFORCEMENT ====================
        let breakTimer = { active: false, remaining: 0, interval: null };
        
        function startBreakTimer(minutes = 5) {
            // BUG FIX #11: End existing break before starting new one
            if (breakTimer.active) {
                endBreak();
            }
            
            breakTimer.active = true;
            breakTimer.remaining = minutes * 60;
            
            const overlay = document.createElement('div');
            overlay.className = 'break-overlay';
            overlay.id = 'breakOverlay';
            
            const tips = [
                { icon: '👀', text: 'Look at something 20 feet away for 20 seconds (20-20-20 rule)' },
                { icon: '🚶', text: 'Stand up and stretch your legs' },
                { icon: '💧', text: 'Drink some water to stay hydrated' },
                { icon: '🧘', text: 'Take 5 deep breaths to relax' },
                { icon: '🍎', text: 'Grab a healthy snack' }
            ];
            const tip = tips[Math.floor(Math.random() * tips.length)];
            
            overlay.innerHTML = `
                <div class="break-timer-display" id="breakTimerDisplay">${formatBreakTime(breakTimer.remaining)}</div>
                <div class="break-message">Time for a break! 🧘</div>
                <div class="break-tip">
                    <div class="break-tip-icon">${tip.icon}</div>
                    <div class="break-tip-text">${tip.text}</div>
                </div>
                <button class="btn btn-primary" onclick="endBreak()">End Break Early</button>
            `;
            document.body.appendChild(overlay);
            
            breakTimer.interval = setInterval(updateBreakTimer, 1000);
        }
        
        function updateBreakTimer() {
            breakTimer.remaining--;
            const display = document.getElementById('breakTimerDisplay');
            if (display) display.textContent = formatBreakTime(breakTimer.remaining);
            
            if (breakTimer.remaining <= 0) {
                endBreak();
                showNotification('Break Over', 'Time to get back to studying!', 'info');
            }
        }
        
        function formatBreakTime(seconds) {
            const m = Math.floor(seconds / 60);
            const s = seconds % 60;
            return `${m}:${s.toString().padStart(2, '0')}`;
        }
        
        function endBreak() {
            breakTimer.active = false;
            if (breakTimer.interval) clearInterval(breakTimer.interval);
            document.getElementById('breakOverlay')?.remove();
            showToast('Break ended. Ready to study!', 'success');
        }

        // ==================== PART 2: TODO CATEGORIES ====================
        function getCategoryIcon(category) {
            const icons = {
                'assignment': '📝',
                'reading': '📖',
                'practice': '✏️',
                'revision': '🔄',
                'project': '🎯',
                'exam-prep': '📚'
            };
            return icons[category] || '';
        }

        // ==================== PART 3: TIMER HISTORY ====================
        let timerHistory = [];
        
        function loadTimerHistory() {
            const saved = localStorage.getItem('timerHistory_v1');
            if (saved) { try { timerHistory = JSON.parse(saved); } catch(e) { timerHistory = []; } }
        }
        
        function saveTimerHistory() { 
            localStorage.setItem('timerHistory_v1', JSON.stringify(timerHistory.slice(-100))); // Keep last 100
        }
        
        function addToTimerHistory(subject, task, duration) {
            timerHistory.push({
                subject, task, duration,
                timestamp: localDate() + 'T' + new Date().toTimeString().slice(0,8)
            });
            saveTimerHistory();
            renderTimerHistory();
        }
        
        function renderTimerHistory() {
            const container = document.getElementById('timerHistoryList');
            if (!container) return;
            
            const today = localDate();
            const todayHistory = timerHistory.filter(h => h.timestamp.startsWith(today)).reverse();
            
            if (todayHistory.length === 0) {
                container.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--text-tertiary);">No timer sessions yet today</div>';
                return;
            }
            
            container.innerHTML = todayHistory.slice(0, 20).map(h => {
                const mins = Math.floor(h.duration / 60);
                const time = new Date(h.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
                return `
                    <div class="timer-history-item">
                        <span class="timer-history-subject">${h.subject}</span>
                        <span class="timer-history-task">${h.task}</span>
                        <span class="timer-history-duration">${mins}m</span>
                        <span class="timer-history-time">${time}</span>
                    </div>
                `;
            }).join('');
        }

        // ==================== PART 3: TODO TEMPLATES ====================
        // Built-in templates have no subject, so each task lands on your first subject
        const todoTemplates = [
            { name: 'Daily Practice', tasks: [
                { task: 'Review yesterday\'s notes', subject: '', priority: 'Medium', category: 'revision' },
                { task: 'Practice problems (30 mins)', subject: '', priority: 'High', category: 'practice' },
                { task: 'Read next chapter', subject: '', priority: 'Medium', category: 'reading' }
            ]},
            { name: 'Exam Prep Day', tasks: [
                { task: 'Review all formulas', subject: '', priority: 'High', category: 'exam-prep' },
                { task: 'Practice past papers', subject: '', priority: 'High', category: 'exam-prep' },
                { task: 'Create summary sheet', subject: '', priority: 'Medium', category: 'revision' }
            ]},
            { name: 'Assignment Day', tasks: [
                { task: 'Complete coding assignment', subject: '', priority: 'High', category: 'assignment' },
                { task: 'Review and test code', subject: '', priority: 'Medium', category: 'revision' },
                { task: 'Write documentation', subject: '', priority: 'Low', category: 'assignment' }
            ]},
            { name: 'Light Study Day', tasks: [
                { task: 'Review lecture notes', subject: '', priority: 'Low', category: 'reading' },
                { task: 'Watch related videos', subject: '', priority: 'Low', category: 'reading' }
            ]}
        ];
        
        function showTodoTemplates() {
            const modal = document.createElement('div');
            modal.className = 'auth-modal active';
            modal.id = 'templateModal';
            modal.innerHTML = `
                <div class="auth-modal-content" style="max-width: 500px;">
                    <button class="auth-modal-close" onclick="this.closest('.auth-modal').remove()">×</button>
                    <h3 style="margin-bottom: 20px; color: var(--accent-primary);">📋 Todo Templates</h3>
                    <div class="template-list">
                        ${todoTemplates.map((t, idx) => `
                            <div class="template-item" style="display: flex; align-items: center; justify-content: space-between;">
                                <div style="flex: 1; cursor: pointer;" onclick="applyTemplate(${idx})">
                                    <div class="template-name">${t.name}</div>
                                    <div class="template-desc">${t.tasks.length} tasks</div>
                                </div>
                                <div style="display: flex; align-items: center; gap: 8px;">
                                    <span style="color: var(--accent-primary); cursor: pointer;" onclick="applyTemplate(${idx})">➕</span>
                                    ${t.custom ? `<span style="color: var(--text-tertiary); cursor: pointer;" onclick="deleteCustomTemplate(${idx})" title="Delete template">🗑️</span>` : ''}
                                </div>
                            </div>
                        `).join('')}
                    </div>
                    <div style="margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--border-subtle);">
                        <button class="btn btn-secondary" onclick="createCustomTemplate()" style="width: 100%;">
                            ✨ Create Custom Template
                        </button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }
        
        function applyTemplate(idx) {
            const template = todoTemplates[idx];
            if (!template) return;
            
            template.tasks.forEach(t => {
                todos.unshift({
                    id: Date.now() + Math.random(),
                    task: t.task,
                    subject: allocation[t.subject] ? t.subject : firstSubject(),
                    priority: t.priority,
                    category: t.category || null,
                    dueDate: localDate(),
                    completed: false,
                    accumulatedSeconds: 0,
                    createdAt: new Date().toISOString(),
                    subtasks: []
                });
            });
            
            document.getElementById('templateModal')?.remove();
            renderTodos();
            saveTodosState();
            showToast(`Added ${template.tasks.length} tasks from "${template.name}"`, 'success');
        }
        
        function createCustomTemplate() {
            const name = prompt('Template name:');
            if (!name) return;

            // Get incomplete todos as template
            const incompleteTodos = todos.filter(t => !t.completed).slice(0, 5);
            if (incompleteTodos.length === 0) {
                showToast('No incomplete todos to save as template', 'warning');
                return;
            }

            const newTemplate = {
                name,
                tasks: incompleteTodos.map(t => ({
                    task: t.task, subject: t.subject, priority: t.priority, category: t.category
                })),
                custom: true
            };

            const customTemplates = JSON.parse(localStorage.getItem('customTemplates_v1') || '[]');
            customTemplates.push(newTemplate);
            localStorage.setItem('customTemplates_v1', JSON.stringify(customTemplates));

            todoTemplates.push(newTemplate);

            showToast('Template saved!', 'success');
            document.getElementById('templateModal')?.remove();
            showTodoTemplates();
        }

        function loadCustomTemplates() {
            const customTemplates = JSON.parse(localStorage.getItem('customTemplates_v1') || '[]');
            customTemplates.forEach(t => todoTemplates.push(t));
        }

        function deleteCustomTemplate(idx) {
            const template = todoTemplates[idx];
            if (!template || !template.custom) return;
            if (!confirm(`Delete template "${template.name}"?`)) return;

            todoTemplates.splice(idx, 1);
            const customTemplates = JSON.parse(localStorage.getItem('customTemplates_v1') || '[]');
            const savedIdx = customTemplates.findIndex(t => t.name === template.name);
            if (savedIdx !== -1) customTemplates.splice(savedIdx, 1);
            localStorage.setItem('customTemplates_v1', JSON.stringify(customTemplates));

            showTodoTemplates();
        }

        // ==================== PART 3: STUDY MILESTONES ====================
        const milestones = [
            { id: 'first_hour', name: 'First Hour', desc: 'Study for 1 hour total', target: 1, icon: '🌟' },
            { id: 'five_hours', name: 'Dedicated Learner', desc: 'Study for 5 hours total', target: 5, icon: '📚' },
            { id: 'ten_hours', name: 'Knowledge Seeker', desc: 'Study for 10 hours total', target: 10, icon: '🎓' },
            { id: 'twenty_five', name: 'Committed Scholar', desc: 'Study for 25 hours total', target: 25, icon: '💪' },
            { id: 'fifty_hours', name: 'Study Master', desc: 'Study for 50 hours total', target: 50, icon: '🏆' },
            { id: 'hundred_hours', name: 'Expert Level', desc: 'Study for 100 hours total', target: 100, icon: '👑' },
            { id: 'two_hundred', name: 'Academic Warrior', desc: 'Study for 200 hours total', target: 200, icon: '⚔️' },
            { id: 'three_hundred', name: 'Knowledge Master', desc: 'Study for 300 hours total', target: 300, icon: '🧠' },
            { id: 'five_hundred', name: 'Study Legend', desc: 'Study for 500 hours total', target: 500, icon: '🌟' },
            { id: 'thousand_hours', name: '1000 Hour Club', desc: 'Study for 1000 hours total', target: 1000, icon: '💎' },
            { id: 'fifteen_hundred', name: 'Elite Scholar', desc: 'Study for 1500 hours total', target: 1500, icon: '🏅' },
            { id: 'two_thousand', name: 'Mastery Achieved', desc: 'Study for 2000 hours total', target: 2000, icon: '🎖️' },
            { id: 'week_streak', name: '7-Day Streak', desc: 'Meet daily goal every day for a week', target: 7, icon: '🔥', type: 'streak' },
            { id: 'two_week_streak', name: '14-Day Streak', desc: 'Meet daily goal every day for 2 weeks', target: 14, icon: '🔥', type: 'streak' },
            { id: 'month_streak', name: '30-Day Streak', desc: 'Meet daily goal every day for a month', target: 30, icon: '🔥', type: 'streak' },
            { id: 'ten_tasks', name: 'Task Champion', desc: 'Complete 10 tasks', target: 10, icon: '✅', type: 'tasks' },
            { id: 'fifty_tasks', name: 'Task Master', desc: 'Complete 50 tasks', target: 50, icon: '✅', type: 'tasks' },
            { id: 'hundred_tasks', name: 'Task Legend', desc: 'Complete 100 tasks', target: 100, icon: '✅', type: 'tasks' }
        ];
        
        function renderMilestones() {
            const container = document.getElementById('milestonesList');
            if (!container) return;
            
            const totalHours = dailyHistory.reduce((sum, d) => sum + d.hours, 0);
            const completedTasks = todos.filter(t => t.completed).length;
            const streak = calculateStreak();
            
            container.innerHTML = milestones.map(m => {
                let current = 0;
                if (m.type === 'streak') current = streak;
                else if (m.type === 'tasks') current = completedTasks;
                else current = totalHours;
                
                const progress = Math.min((current / m.target) * 100, 100);
                const achieved = current >= m.target;
                
                return `
                    <div class="milestone-item ${achieved ? 'achieved' : ''}">
                        <div class="milestone-icon">${m.icon}</div>
                        <div class="milestone-info">
                            <div class="milestone-name">${m.name}</div>
                            <div class="milestone-desc">${m.desc}</div>
                        </div>
                        <div class="milestone-progress">
                            <div class="milestone-progress-fill" style="width: ${progress}%;"></div>
                        </div>
                    </div>
                `;
            }).join('');
        }
        
        function calculateStreak() {
            let streak = 0;
            const today = new Date();
            const dailyGoalHours = getTodayGoal(); // Get daily goal from settings
            
            for (let i = 0; i < 30; i++) {
                const date = new Date(today);
                date.setDate(date.getDate() - i);
                const dateStr = localDate(date);
                const dayData = dailyHistory.find(d => d.date === dateStr);
                
                // Only count day if daily goal was met
                if (dayData && dayData.hours >= dailyGoalHours) {
                    streak++;
                } else if (i > 0) {
                    break; // Allow today to be 0 but break on past days
                }
            }
            return streak;
        }

        // ==================== PART 3: POMODORO STATS ====================
        function updatePomodoroStats() {
            const today = localDate();
            const weekAgo = new Date();
            weekAgo.setDate(weekAgo.getDate() - 7);
            
            let todayCount = 0;
            let weekCount = 0;
            let totalRating = 0;
            let ratingCount = 0;
            
            // Count Lobdell sessions
            const lobdellData = JSON.parse(localStorage.getItem('lobdellSessions_v1') || '[]');
            lobdellData.forEach(s => {
                if (s.date === today) todayCount++;
                if (new Date(s.date) >= weekAgo) weekCount++;
                if (s.rating) { totalRating += s.rating; ratingCount++; }
            });
            
            const totalEl = document.getElementById('totalPomodoros');
            const todayEl = document.getElementById('todayPomodoros');
            const weekEl = document.getElementById('weekPomodoros');
            const avgEl = document.getElementById('avgPomodoroRating');
            
            if (totalEl) totalEl.textContent = lobdellData.length;
            if (todayEl) todayEl.textContent = todayCount;
            if (weekEl) weekEl.textContent = weekCount;
            if (avgEl) avgEl.textContent = ratingCount > 0 ? (totalRating / ratingCount).toFixed(1) : '-';
        }

        // ==================== PART 3: SOUND OPTIONS ====================
        let timerSound = 'beep';
        
        function selectTimerSound(sound, btn) {
            timerSound = sound;
            document.querySelectorAll('#timerSoundOptions .sound-option').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            localStorage.setItem('timerSound', sound);
            
            // Play preview
            if (sound !== 'none') playTimerSound(sound);
        }
        
        function playTimerSound(type = null) {
            const sound = type || timerSound;
            if (sound === 'none') return;
            
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            const sounds = {
                'beep': { freq: 800, type: 'sine' },
                'chime': { freq: 523, type: 'triangle' },
                'bell': { freq: 440, type: 'sine' }
            };
            
            const s = sounds[sound] || sounds.beep;
            oscillator.frequency.value = s.freq;
            oscillator.type = s.type;
            
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
            
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.5);
        }
        
        function loadSoundPreference() {
            const saved = localStorage.getItem('timerSound');
            if (saved) {
                timerSound = saved;
                const btn = document.querySelector(`#timerSoundOptions .sound-option[onclick*="${saved}"]`);
                if (btn) {
                    document.querySelectorAll('#timerSoundOptions .sound-option').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                }
            }
        }

        // ==================== PART 3: WEEKLY RESET SUMMARY ====================
        function showWeeklyResetSummary() {
            const totalHours = dailyHistory.slice(-7).reduce((sum, d) => sum + d.hours, 0);
            const tasksDone = todos.filter(t => t.completed).length;
            const avgDaily = (totalHours / 7).toFixed(1);
            const topSubject = getTopSubject();
            
            const modal = document.createElement('div');
            modal.className = 'reset-summary-modal';
            modal.id = 'resetSummaryModal';
            modal.innerHTML = `
                <div class="reset-summary-content">
                    <h3 style="text-align: center; margin-bottom: 16px; color: var(--accent-primary);">📊 Weekly Summary</h3>
                    <div class="reset-summary-stats">
                        <div class="reset-stat">
                            <div class="reset-stat-value">${totalHours.toFixed(1)}h</div>
                            <div class="reset-stat-label">Total Studied</div>
                        </div>
                        <div class="reset-stat">
                            <div class="reset-stat-value">${avgDaily}h</div>
                            <div class="reset-stat-label">Daily Avg</div>
                        </div>
                        <div class="reset-stat">
                            <div class="reset-stat-value">${tasksDone}</div>
                            <div class="reset-stat-label">Tasks Done</div>
                        </div>
                        <div class="reset-stat">
                            <div class="reset-stat-value">${topSubject}</div>
                            <div class="reset-stat-label">Top Subject</div>
                        </div>
                    </div>
                    <p style="text-align: center; color: var(--text-secondary); margin-bottom: 20px;">
                        Ready to start a new week?
                    </p>
                    <div style="display: flex; gap: 12px;">
                        <button class="btn btn-secondary" onclick="this.closest('.reset-summary-modal').remove()" style="flex: 1;">Cancel</button>
                        <button class="btn btn-primary" onclick="confirmWeeklyReset()" style="flex: 1;">Reset Week</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }
        
        function getTopSubject() {
            const subjectHours = {};
            Object.entries(allocation).forEach(([subj, data]) => {
                subjectHours[subj] = data.studied / 3600;
            });
            const sorted = Object.entries(subjectHours).sort((a, b) => b[1] - a[1]);
            return sorted[0] ? sorted[0][0] : 'N/A';
        }
        
        function confirmWeeklyReset() {
            document.getElementById('resetSummaryModal')?.remove();
            resetWeek();
        }

        // ==================== PART 3: DAILY PLANNER VIEW ====================
        function showDailyPlanner() {
            const today = new Date();
            const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][today.getDay()];
            const daySchedule = scheduleData[dayName] || [];
            
            const modal = document.createElement('div');
            modal.className = 'auth-modal active';
            modal.id = 'dailyPlannerModal';
            
            // Generate timeline from 6am to 11pm
            let timelineHtml = '';
            for (let hour = 6; hour <= 23; hour++) {
                const hourStr = hour.toString().padStart(2, '0') + ':00';
                const blocks = daySchedule.filter(b => {
                    const startHour = parseInt(b.start.split(':')[0]);
                    return startHour === hour;
                });
                
                const currentHour = today.getHours();
                const isCurrent = hour === currentHour;
                
                timelineHtml += `
                    <div class="planner-hour ${isCurrent ? 'current' : ''}">
                        <span class="planner-hour-label">${hour > 12 ? hour - 12 : hour}${hour >= 12 ? 'pm' : 'am'}</span>
                        ${blocks.map(b => `
                            <div class="planner-event ${isCurrent ? 'current' : ''}" style="border-left-color: var(--${b.subject?.toLowerCase() || 'accent-primary'});">
                                <strong>${b.subject || b.type}</strong> ${b.start} - ${b.end}
                            </div>
                        `).join('')}
                    </div>
                `;
            }
            
            modal.innerHTML = `
                <div class="auth-modal-content" style="max-width: 500px; max-height: 80vh; overflow-y: auto;">
                    <button class="auth-modal-close" onclick="this.closest('.auth-modal').remove()">×</button>
                    <h3 style="margin-bottom: 20px; color: var(--accent-primary);">📅 Daily Planner - ${dayName}</h3>
                    <div class="daily-planner-section">
                        <div class="planner-timeline">
                            ${timelineHtml}
                        </div>
                    </div>
                    <div style="margin-top: 16px; text-align: center;">
                        <button class="btn btn-primary" onclick="this.closest('.auth-modal').remove()">Close</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }

        // ==================== PART 3: COPY DAY SCHEDULE ====================
        function copyDaySchedule(fromDay) {
            // scheduleData keys are lowercase ('monday'..'sunday'); keep the
            // list here in that same casing so executeCopyDay's writes land
            // on the real day objects instead of creating stray capitalized ones.
            const dayKeys = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
            const otherDayKeys = dayKeys.filter(d => d !== fromDay);
            const label = (d) => d.charAt(0).toUpperCase() + d.slice(1);

            const modal = document.createElement('div');
            modal.className = 'auth-modal active';
            modal.id = 'copyDayModal';
            modal.innerHTML = `
                <div class="auth-modal-content" style="max-width: 400px;">
                    <button class="auth-modal-close" onclick="this.closest('.auth-modal').remove()">×</button>
                    <h3 style="margin-bottom: 20px; color: var(--accent-primary);">📋 Copy ${label(fromDay)}'s Schedule To:</h3>
                    <div style="display: flex; flex-direction: column; gap: 8px;">
                        ${otherDayKeys.map(day => `
                            <button class="btn btn-secondary" onclick="executeCopyDay('${fromDay}', '${day}')">${label(day)}</button>
                        `).join('')}
                    </div>
                    <div style="margin-top: 16px;">
                        <button class="btn btn-primary" onclick="this.closest('.auth-modal').remove()" style="width: 100%;">Cancel</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }

        function executeCopyDay(fromDay, toDay) {
            // Copy schedule data (slots only — keep each day's own title/subtitle)
            if (scheduleData[fromDay]) {
                scheduleData[toDay].slots = JSON.parse(JSON.stringify(scheduleData[fromDay].slots));
                if (toDay === currentDay) renderSchedule();
                renderDayNav(); // refresh the target day's "N classes" pill too
                saveScheduleState();
                showToast(`Copied ${fromDay} schedule to ${toDay}`, 'success');
            }
            document.getElementById('copyDayModal')?.remove();
        }

        // ==================== PART 3: EDIT SCHEDULE MODAL ====================
        function editSlotRowHtml(slot) {
            slot = slot || { time: '', type: 'study', activity: '', adjustable: true, skippable: true };
            const [start, end] = (slot.time || '').includes('-') ? slot.time.split('-') : [slot.time || '', ''];
            const activityEsc = scheduleEscape(slot.activity || '');
            const types = ['class', 'study', 'break', 'buffer'];
            return `
                <div class="edit-slot-row">
                    <input type="time" aria-label="Start time" class="edit-slot-input edit-slot-start" value="${start}">
                    <span style="color: var(--text-tertiary);">–</span>
                    <input type="time" aria-label="End time (optional for an event)" class="edit-slot-input edit-slot-end" value="${end}">
                    <input type="text" aria-label="Activity name" class="edit-slot-input edit-slot-activity" value="${activityEsc}" placeholder="Activity name">
                    <select aria-label="Block type" class="edit-slot-select edit-slot-type">
                        ${types.map(t => `<option value="${t}" ${slot.type === t ? 'selected' : ''}>${t}</option>`).join('')}
                    </select>
                    <label class="edit-slot-flag"><input type="checkbox" class="edit-slot-adjustable" ${slot.adjustable ? 'checked' : ''}> Adjustable</label>
                    <label class="edit-slot-flag"><input type="checkbox" class="edit-slot-overnight" ${end && start > end ? 'checked' : ''}> Overnight</label>
                    <label class="edit-slot-flag"><input type="checkbox" class="edit-slot-skippable" ${slot.skippable ? 'checked' : ''}> Skippable</label>
                    <button class="edit-slot-remove" onclick="this.closest('.edit-slot-row').remove()" title="Remove block">✕</button>
                </div>
            `;
        }

        function openEditScheduleModal() {
            const day = currentDay;
            const slots = scheduleData[day].slots;
            const dayLabel = day.charAt(0).toUpperCase() + day.slice(1);

            const modal = document.createElement('div');
            modal.className = 'auth-modal active';
            modal.id = 'editScheduleModal';
            modal.innerHTML = `
                <div class="auth-modal-content" style="max-width: 680px; max-height: 82vh; overflow-y: auto;">
                    <button class="auth-modal-close" onclick="this.closest('.auth-modal').remove()">×</button>
                    <h3 style="margin-bottom: 8px; color: var(--accent-primary);">✏️ Edit ${dayLabel}'s Schedule</h3>
                    <p style="font-size: var(--text-sm); color: var(--text-tertiary); margin-bottom: 16px;">Add, edit, or remove time blocks for this day.</p>
                    <p class="schedule-edit-hint">Enter a start time and an optional end time. For a block that continues overnight, confirm the overnight checkbox.</p>
                    <div id="editSlotRows">
                        ${slots.length ? slots.map(editSlotRowHtml).join('') : editSlotRowHtml(null)}
                    </div>
                    <p id="scheduleEditError" role="alert"></p>
                    <button class="btn btn-secondary" onclick="addEditSlotRow()" style="margin-top: 12px; width: 100%;">+ Add Block</button>
                    <div style="display: flex; gap: 10px; margin-top: 20px;">
                        <button class="btn btn-secondary" onclick="this.closest('.auth-modal').remove()" style="flex: 1;">Cancel</button>
                        <button class="btn btn-primary" onclick="saveEditScheduleModal()" style="flex: 1;">Save Changes</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }

        function addEditSlotRow() {
            const container = document.getElementById('editSlotRows');
            if (!container) return;
            container.insertAdjacentHTML('beforeend', editSlotRowHtml(null));
        }

        function saveEditScheduleModal() {
            const rows = [...document.querySelectorAll('#editSlotRows .edit-slot-row')];
            const newSlots = [];
            for (const [index, row] of rows.entries()) {
                const start = row.querySelector('.edit-slot-start').value;
                const end = row.querySelector('.edit-slot-end').value;
                const activity = row.querySelector('.edit-slot-activity').value.trim();
                const type = row.querySelector('.edit-slot-type').value;
                const adjustable = row.querySelector('.edit-slot-adjustable').checked;
                const skippable = row.querySelector('.edit-slot-skippable').checked;
                if (!start || (end && (end === start || (end < start && !row.querySelector('.edit-slot-overnight').checked)))) {
                    const error = !start ? 'Enter a start time or remove this block.' : 'End time must follow start time. For an overnight block select Overnight.';
                    document.getElementById('scheduleEditError').textContent = 'Block ' + (index + 1) + ': ' + error;
                    row.querySelector(!start ? '.edit-slot-start' : '.edit-slot-end').focus();
                    return;
                }
                const time = end ? `${start}-${end}` : start;
                newSlots.push({
                    time,
                    type,
                    activity: activity || (type.charAt(0).toUpperCase() + type.slice(1)),
                    adjustable,
                    skippable
                });
            }
            // Keep the day in chronological order
            newSlots.sort((a, b) => a.time.split('-')[0].localeCompare(b.time.split('-')[0]));

            const editedDay = currentDay;
            const previousSlots = scheduleData[editedDay].slots;
            const previousDayValues = [adjustments, skippedSlots, bufferChoices].map(store => Object.fromEntries(
                Object.entries(store).filter(([key]) => key.startsWith(editedDay + '-'))));
            scheduleData[editedDay].slots = newSlots;
            // Adjustments/skips/buffer choices are keyed by slot index — old
            // indices no longer line up with the edited list, so clear this
            // day's entries rather than leave them silently misapplied.
            const prefix = `${currentDay}-`;
            [adjustments, skippedSlots, bufferChoices].forEach((store) => {
                Object.keys(store).forEach((key) => { if (key.startsWith(prefix)) delete store[key]; });
            });

            renderSchedule();
            renderDayNav();
            saveScheduleState();
            document.getElementById('editScheduleModal')?.remove();
            showToast('Schedule updated', 'success', {label: 'Undo', fn: () => {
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
            }});
        }

        // ==================== PART 3: TODO DRAG REORDER ====================
        let draggedTodo = null;
        
        function initTodoDragDrop() {
            const todoList = document.getElementById('todoList');
            if (!todoList) return;
            
            todoList.addEventListener('dragstart', handleDragStart);
            todoList.addEventListener('dragover', handleDragOver);
            todoList.addEventListener('drop', handleDrop);
            todoList.addEventListener('dragend', handleDragEnd);
        }
        
        function handleDragStart(e) {
            if (!e.target.classList.contains('todo-item')) return;
            draggedTodo = e.target;
            e.target.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', e.target.dataset.todoId);
        }
        
        function handleDragOver(e) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            
            const todoItem = e.target.closest('.todo-item');
            if (todoItem && todoItem !== draggedTodo) {
                // Remove drag-over from all items
                document.querySelectorAll('.todo-item.drag-over').forEach(item => {
                    item.classList.remove('drag-over');
                });
                todoItem.classList.add('drag-over');
            }
        }
        
        function handleDrop(e) {
            e.preventDefault();
            const todoItem = e.target.closest('.todo-item');
            if (!todoItem || !draggedTodo) return;
            
            const draggedId = parseInt(draggedTodo.dataset.todoId);
            const targetId = parseInt(todoItem.dataset.todoId);
            
            if (draggedId === targetId) return;
            
            // Reorder todos array
            const draggedIdx = todos.findIndex(t => t.id === draggedId);
            const targetIdx = todos.findIndex(t => t.id === targetId);
            
            if (draggedIdx > -1 && targetIdx > -1) {
                const [removed] = todos.splice(draggedIdx, 1);
                todos.splice(targetIdx, 0, removed);
                saveTodosState();
                renderTodos();
                showToast('Todo reordered', 'success');
            }
        }
        
        function handleDragEnd(e) {
            if (draggedTodo) {
                draggedTodo.classList.remove('dragging');
            }
            document.querySelectorAll('.todo-item.drag-over').forEach(item => {
                item.classList.remove('drag-over');
            });
            draggedTodo = null;
        }

        // ==================== PART 4: STUDY QUOTES ====================
        const studyQuotes = [
            { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
            { text: "Education is the most powerful weapon which you can use to change the world.", author: "Nelson Mandela" },
            { text: "The more that you read, the more things you will know.", author: "Dr. Seuss" },
            { text: "Learning is not attained by chance, it must be sought for with ardor.", author: "Abigail Adams" },
            { text: "The beautiful thing about learning is that no one can take it away from you.", author: "B.B. King" },
            { text: "Success is the sum of small efforts repeated day in and day out.", author: "Robert Collier" },
            { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
            { text: "Believe you can and you're halfway there.", author: "Theodore Roosevelt" },
            { text: "It does not matter how slowly you go as long as you do not stop.", author: "Confucius" },
            { text: "The expert in anything was once a beginner.", author: "Helen Hayes" },
            { text: "Study hard what interests you the most in the most undisciplined way.", author: "Richard Feynman" },
            { text: "The capacity to learn is a gift; the ability to learn is a skill.", author: "Brian Herbert" }
        ];
        
        function showRandomQuote() {
            const quote = studyQuotes[Math.floor(Math.random() * studyQuotes.length)];
            const textEl = document.getElementById('quoteText');
            const authorEl = document.getElementById('quoteAuthor');
            if (textEl) textEl.textContent = `"${quote.text}"`;
            if (authorEl) authorEl.textContent = `— ${quote.author}`;
        }

        // ==================== PART 4: SESSION GOALS ====================
        let sessionGoal = '';
        
        function editSessionGoal() {
            const newGoal = prompt('What do you want to accomplish this session?', sessionGoal);
            if (newGoal !== null) {
                sessionGoal = newGoal;
                localStorage.setItem('sessionGoal', sessionGoal);
                updateSessionGoalDisplay();
            }
        }
        
        function updateSessionGoalDisplay() {
            const textEl = document.getElementById('sessionGoalText');
            if (textEl) {
                textEl.textContent = sessionGoal || 'Set a goal for this study session...';
            }
        }
        
        function loadSessionGoal() {
            sessionGoal = localStorage.getItem('sessionGoal') || '';
            updateSessionGoalDisplay();
        }

        // ==================== PART 4: KEYBOARD SHORTCUTS MODAL ====================
        function showKeyboardShortcuts() {
            const modal = document.createElement('div');
            modal.className = 'auth-modal active';
            modal.id = 'shortcutsModal';
            modal.innerHTML = `
                <div class="auth-modal-content" style="max-width: 550px;">
                    <button class="auth-modal-close" onclick="this.closest('.auth-modal').remove()">×</button>
                    <h3 style="margin-bottom: 20px; color: var(--accent-primary);">⌨️ Keyboard Shortcuts</h3>
                    <div class="shortcuts-grid">
                        <div class="shortcut-item"><span class="shortcut-key">F</span><span class="shortcut-desc">Focus Mode</span></div>
                        <div class="shortcut-item"><span class="shortcut-key">T</span><span class="shortcut-desc">Add Todo</span></div>
                        <div class="shortcut-item"><span class="shortcut-key">L</span><span class="shortcut-desc">Lobdell Timer</span></div>
                        <div class="shortcut-item"><span class="shortcut-key">S</span><span class="shortcut-desc">Schedule</span></div>
                        <div class="shortcut-item"><span class="shortcut-key">A</span><span class="shortcut-desc">Analytics</span></div>
                        <div class="shortcut-item"><span class="shortcut-key">Space</span><span class="shortcut-desc">Pause/Resume Timer</span></div>
                        <div class="shortcut-item"><span class="shortcut-key">Esc</span><span class="shortcut-desc">Close Modal</span></div>
                        <div class="shortcut-item"><span class="shortcut-key">?</span><span class="shortcut-desc">Show Shortcuts</span></div>
                        <div class="shortcut-item"><span class="shortcut-key">↑</span><span class="shortcut-desc">Scroll Up</span></div>
                        <div class="shortcut-item"><span class="shortcut-key">↓</span><span class="shortcut-desc">Scroll Down</span></div>
                        <div class="shortcut-item"><span class="shortcut-key">1-7</span><span class="shortcut-desc">Select Day</span></div>
                        <div class="shortcut-item"><span class="shortcut-key">B</span><span class="shortcut-desc">Take Break</span></div>
                    </div>
                    <div style="margin-top: 20px; text-align: center;">
                        <button class="btn btn-primary" onclick="this.closest('.auth-modal').remove()">Got it!</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }

        // ==================== PART 4: TIMER PRESETS ====================
        function startPresetTimer(minutes) {
            // Create a temporary todo for preset timer
            const presetTodo = {
                id: Date.now(),
                task: `${minutes}-minute focused session`,
                subject: document.getElementById('todoSubject')?.value || firstSubject(),
                priority: 'Medium',
                completed: false,
                accumulatedSeconds: 0,
                lastStartTime: null,
                createdAt: new Date().toISOString(),
                subtasks: [],
                isPreset: true,
                presetMinutes: minutes
            };
            
            todos.unshift(presetTodo);
            startTimer(presetTodo.id);
            
            // Set up preset end notification
            setTimeout(() => {
                if (activeTimerId === presetTodo.id) {
                    showNotification('Timer Complete!', `Your ${minutes}-minute session is done!`, 'success');
                    playTimerSound();
                }
            }, minutes * 60 * 1000);
            
            showToast(`Started ${minutes}-minute timer`, 'success');
        }

        // ==================== PART 4: SUBJECT QUICK SWITCH ====================
        let currentSubjectFilter = 'all';
        
        function switchSubjectFilter(subject) {
            currentSubjectFilter = subject;
            
            // Update button states
            document.querySelectorAll('.subject-switch-btn').forEach(btn => {
                btn.classList.toggle('active', btn.textContent.trim() === subject || (subject === 'all' && btn.textContent.trim() === 'All'));
            });
            
            // Filter todos
            renderTodos();
            showToast(`Showing ${subject === 'all' ? 'all subjects' : subject}`, 'info');
        }

        // ==================== PART 4: TODO BULK ACTIONS ====================
        let selectedTodos = new Set();
        let bulkMode = false;
        
        function toggleBulkMode() {
            bulkMode = !bulkMode;
            selectedTodos.clear();
            renderTodos();
            renderBulkActionsBar();

            const btn = document.getElementById('bulkSelectBtn');
            if (btn) btn.classList.toggle('active', bulkMode);

            if (bulkMode) {
                showToast('Tap tasks to select them', 'info');
            }
        }
        
        function toggleTodoSelection(todoId) {
            if (selectedTodos.has(todoId)) {
                selectedTodos.delete(todoId);
            } else {
                selectedTodos.add(todoId);
            }
            renderBulkActionsBar();
            renderTodos();
        }

        function handleTodoRowClick(e, todoId) {
            if (e.target.closest('.todo-actions, .todo-marks, .subject-tag, .subtasks-container, .todo-links, .todo-drag-handle, input')) return;
            if (bulkMode) {
                toggleTodoSelection(todoId);
            } else {
                toggleComplete(todoId);
            }
        }
        
        function renderBulkActionsBar() {
            let bar = document.getElementById('bulkActionsBar');
            
            if (!bulkMode) {
                bar?.remove();
                return;
            }
            
            if (!bar) {
                bar = document.createElement('div');
                bar.id = 'bulkActionsBar';
                bar.className = 'bulk-actions-bar';
                const todoList = document.getElementById('todoList');
                todoList?.parentElement?.insertBefore(bar, todoList);
            }
            
            bar.innerHTML = `
                <span class="bulk-count">${selectedTodos.size} selected</span>
                <button class="bulk-btn" onclick="selectVisibleTasks()">Select visible</button>
                <button class="bulk-btn" onclick="bulkComplete()">✓ Complete</button>
                <button class="bulk-btn" onclick="bulkDelete()">🗑️ Delete</button>
                <button class="bulk-btn" onclick="bulkArchive()">📦 Archive</button>
                <button class="bulk-btn" onclick="clearSelection()" style="margin-left: auto;">✕ Cancel</button>
            `;
        }
        
        function selectVisibleTasks() {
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

        // ==================== PART 4: TODO ARCHIVE ====================
        function showArchive() {
            const archived = todos.filter(t => t.archived);
            if (archived.length === 0) {
                showToast('No archived tasks', 'info');
                return;
            }
            
            const modal = document.createElement('div');
            modal.className = 'auth-modal active';
            modal.id = 'archiveModal';
            modal.innerHTML = `
                <div class="auth-modal-content" style="max-width: 550px;">
                    <button class="auth-modal-close" onclick="this.closest('.auth-modal').remove()">×</button>
                    <h3 style="margin-bottom: 20px; color: var(--accent-primary);">📦 Archived Tasks (${archived.length})</h3>
                    <div style="max-height: 400px; overflow-y: auto;">
                        ${archived.map(t => `
                            <div class="todo-item archived-todo" style="margin-bottom: 8px;">
                                <div class="todo-content">
                                    <div class="todo-text">${taskEscape(t.task)}</div>
                                    <div class="todo-meta">
                                        <span class="subject-tag tag-${taskEscape(t.subject)}">${taskEscape(t.subject)}</span>
                                    </div>
                                </div>
                                <button class="btn btn-secondary btn-sm" onclick="unarchiveTodo(${t.id})">Restore</button>
                            </div>
                        `).join('')}
                    </div>
                    <div style="margin-top: 16px; display: flex; gap: 12px;">
                        <button class="btn btn-secondary" onclick="clearArchive()" style="flex: 1;">Clear All</button>
                        <button class="btn btn-primary" onclick="this.closest('.auth-modal').remove()" style="flex: 1;">Close</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }
        
        function unarchiveTodo(id) {
            const todo = todos.find(t => t.id === id);
            if (todo) {
                todo.archived = false;
                saveTodosState();
                renderTodos();
                document.getElementById('archiveModal')?.remove();
                showArchive();
            }
        }
        
        function clearArchive() {
            if (!confirm('Permanently delete all archived tasks?')) return;
            todos = todos.filter(t => !t.archived);
            saveTodosState();
            document.getElementById('archiveModal')?.remove();
            showToast('Archive cleared', 'success');
        }

        // ==================== PART 4: SUBJECT COLOR CUSTOMIZATION ====================
        let subjectColors = {};
        
        function loadSubjectColors() {
            const saved = localStorage.getItem('subjectColors_v1');
            if (saved) { try { subjectColors = JSON.parse(saved); } catch(e) { subjectColors = {}; } }
        }
        
        function showSubjectColorPicker(subject) {
            const colors = [
                '#e74c3c', '#e67e22', '#f1c40f', '#2ecc71', '#1abc9c', '#3498db',
                '#9b59b6', '#34495e', '#e91e63', '#00bcd4', '#8bc34a', '#ff5722'
            ];
            
            const modal = document.createElement('div');
            modal.className = 'auth-modal active';
            modal.id = 'colorPickerModal';
            modal.innerHTML = `
                <div class="auth-modal-content" style="max-width: 350px;">
                    <button class="auth-modal-close" onclick="this.closest('.auth-modal').remove()">×</button>
                    <h3 style="margin-bottom: 20px; color: var(--accent-primary);">🎨 Color for ${subject}</h3>
                    <div class="color-picker-grid">
                        ${colors.map(c => `
                            <div class="color-swatch ${subjectColors[subject] === c ? 'selected' : ''}" 
                                 style="background: ${c};"
                                 onclick="setSubjectColor('${subject}', '${c}')"></div>
                        `).join('')}
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }
        
        function setSubjectColor(subject, color) {
            subjectColors[subject] = color;
            localStorage.setItem('subjectColors_v1', JSON.stringify(subjectColors));
            
            injectSubjectCSS();
            
            document.getElementById('colorPickerModal')?.remove();
            renderTodos();
            renderAllocation();
            showToast(`Color updated for ${subject}`, 'success');
        }

        // ==================== PART 5: THEME TOGGLE ====================
        let currentTheme = 'dark';
        
        function toggleTheme() {
            setTheme(currentTheme === 'dark' ? 'light' : 'dark');
        }
        
        function setTheme(theme) {
            if(window.chooseMode)return chooseMode(theme);
            currentTheme = theme;
            document.body.classList.toggle('light-theme', theme === 'light');
            
            const btn = document.getElementById('themeToggleBtn');
            if (btn) btn.textContent = theme === 'dark' ? '🌙' : '☀️';
            
            // Update button states
            document.getElementById('themeDark')?.classList.toggle('active', theme === 'dark');
            document.getElementById('themeLight')?.classList.toggle('active', theme === 'light');
            
            localStorage.setItem('theme', theme);
            showToast(`${theme === 'dark' ? 'Dark' : 'Light'} theme enabled`, 'success');
        }
        
        function loadTheme() {
            window.paintMode?.();
        }

        // ==================== PART 5: FONT SIZE ====================
        let currentFontSize = 'normal';
        
        function setFontSize(size) {
            document.documentElement.style.fontSize=({small:'14px',large:'18px'})[size]||'16px';
            document.getElementById('fontSize').value=size==='normal'?'medium':size;
            currentFontSize = size;
            document.body.classList.remove('font-size-small', 'font-size-large');
            if (size !== 'normal') {
                document.body.classList.add(`font-size-${size}`);
            }
            
            // Update button states
            document.querySelectorAll('.display-options .display-option').forEach(btn => {
                if(btn.getAttribute('onclick')?.startsWith('setFontSize')){btn.classList.toggle('active',btn.getAttribute('onclick').includes(size));return}
                if (btn.textContent.includes('A')) {
                    btn.classList.remove('active');
                }
            });
            
            localStorage.setItem('fontSize', size);
            showToast(`Font size: ${size}`, 'success');
        }
        
        function loadFontSize() {
            const saved = localStorage.getItem('fontSize');
            if (saved) setFontSize(saved);
        }

        // ==================== PART 5: VIEW MODE ====================
        let currentViewMode = 'normal';
        
        function setViewMode(mode) {
            currentViewMode = mode;
            
            // Add a visual transition effect — then take it off again. Left on, it
            // animated every later change to body's styles, which the v8 shell
            // makes on every tab switch.
            document.body.style.transition = 'all 0.3s ease';
            setTimeout(() => { document.body.style.transition = ''; }, 350);

            document.body.classList.toggle('compact-mode', mode === 'compact');
            
            document.getElementById('viewNormal')?.classList.toggle('active', mode === 'normal');
            document.getElementById('viewCompact')?.classList.toggle('active', mode === 'compact');
            
            localStorage.setItem('viewMode', mode);
            
            // Show more descriptive toast
            const description = mode === 'compact' 
                ? 'Compact view enabled - Smaller spacing, reduced sizes' 
                : 'Normal view enabled - Standard spacing and sizes';
            showToast(description, 'success');
        }
        
        function loadViewMode() {
            const saved = localStorage.getItem('viewMode');
            if (saved) setViewMode(saved);
        }

        // ==================== PART 5: WEEK OVERVIEW ====================
        let weekViewType = 'hours';
        
        function renderWeekOverview() {
            const container = document.getElementById('weekOverview');
            if (!container) return;
            
            const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
            const today = new Date();
            const todayIdx = (today.getDay() + 6) % 7; // Monday = 0
            
            container.innerHTML = days.map((day, idx) => {
                const date = new Date(today);
                date.setDate(date.getDate() - todayIdx + idx);
                const dateStr = localDate(date);
                const dayData = dailyHistory.find(d => d.date === dateStr);
                
                let value = 0;
                let unit = 'h';
                if (weekViewType === 'hours') {
                    value = dayData ? dayData.hours.toFixed(1) : '0';
                    unit = 'h';
                } else if (weekViewType === 'tasks') {
                    value = todos.filter(t => t.completed && t.createdAt?.startsWith(dateStr)).length;
                    unit = '';
                } else if (weekViewType === 'sessions') {
                    value = timerHistory.filter(h => h.timestamp.startsWith(dateStr)).length;
                    unit = '';
                }
                
                const isToday = idx === todayIdx;
                
                return `
                    <div class="week-day-card ${isToday ? 'today' : ''}" onclick="selectScheduleDay(${idx})">
                        <div class="week-day-name">${day}</div>
                        <div class="week-day-hours">${value}${unit}</div>
                    </div>
                `;
            }).join('');
        }
        
        function setWeekView(type) {
            weekViewType = type;
            document.querySelectorAll('.view-toggle-btn').forEach(btn => {
                btn.classList.toggle('active', btn.textContent.toLowerCase() === type);
            });
            renderWeekOverview();
        }

        // ==================== PART 5: TIME TRACKING REPORT ====================
        function renderTimeReport() {
            const container = document.getElementById('timeReport');
            if (!container) return;
            
            const subjects = Object.keys(allocation);
            const maxHours = Math.max(...subjects.map(s => allocation[s].studied / 3600), 1);
            
            container.innerHTML = subjects.map(subject => {
                const hours = (allocation[subject].studied / 3600).toFixed(1);
                const percent = (allocation[subject].studied / 3600 / maxHours) * 100;
                const target = allocation[subject].weeklyHours;
                
                return `
                    <div class="time-report-item">
                        <div class="time-report-subject">${subject}</div>
                        <div class="time-report-hours">${hours}h <span style="font-size: 12px; color: var(--text-tertiary);">/ ${target}h</span></div>
                        <div class="time-report-bar">
                            <div class="time-report-fill" style="width: ${percent}%;"></div>
                        </div>
                    </div>
                `;
            }).join('');
        }
        
        function exportTimeReport() {
            const subjects = Object.keys(allocation);
            let csv = 'Subject,Hours Studied,Weekly Target,Percentage\n';
            
            subjects.forEach(subject => {
                const hours = (allocation[subject].studied / 3600).toFixed(2);
                const target = allocation[subject].weeklyHours;
                const pct = ((hours / target) * 100).toFixed(1);
                csv += `${subject},${hours},${target},${pct}%\n`;
            });
            
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `time-report-${localDate()}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            
            showToast('Report exported!', 'success');
        }

        // ==================== PART 5: ACHIEVEMENTS ====================
        const achievements = [
            { id: 'first_session', name: 'Getting Started', desc: 'Complete your first study session', icon: '🌟', condition: () => timerHistory.length >= 1 },
            { id: 'early_bird', name: 'Early Bird', desc: 'Study before 7 AM', icon: '🐦', condition: () => timerHistory.some(h => new Date(h.timestamp).getHours() < 7) },
            { id: 'night_owl', name: 'Night Owl', desc: 'Study after 10 PM', icon: '🦉', condition: () => timerHistory.some(h => new Date(h.timestamp).getHours() >= 22) },
            { id: 'five_day_streak', name: '5-Day Streak', desc: 'Study 5 days in a row', icon: '🔥', condition: () => calculateStreak() >= 5 },
            { id: 'task_master', name: 'Task Master', desc: 'Complete 25 tasks', icon: '✅', condition: () => todos.filter(t => t.completed).length >= 25 },
            { id: 'marathon', name: 'Study Marathon', desc: 'Study for 4+ hours in one day', icon: '🏃', condition: () => dailyHistory.some(d => d.hours >= 4) }
        ];
        
        let unlockedAchievements = [];
        
        function loadAchievements() {
            const saved = localStorage.getItem('achievements_v1');
            if (saved) { try { unlockedAchievements = JSON.parse(saved); } catch(e) { unlockedAchievements = []; } }
        }
        
        function checkAchievements() {
            achievements.forEach(achievement => {
                if (!unlockedAchievements.includes(achievement.id) && achievement.condition()) {
                    unlockAchievement(achievement);
                }
            });
        }
        
        function unlockAchievement(achievement) {
            unlockedAchievements.push(achievement.id);
            localStorage.setItem('achievements_v1', JSON.stringify(unlockedAchievements));
            
            showAchievementPopup(achievement);
        }
        
        function showAchievementPopup(achievement) {
            const popup = document.createElement('div');
            popup.className = 'achievement-popup';
            popup.innerHTML = `
                <div class="achievement-icon">${achievement.icon}</div>
                <div class="achievement-title">Achievement Unlocked!</div>
                <div class="achievement-desc">${achievement.name}: ${achievement.desc}</div>
            `;
            document.body.appendChild(popup);
            
            setTimeout(() => popup.remove(), 4000);
        }

        // ==================== PART 5: SUBJECT PROGRESS BADGES ====================
        function getProgressBadge(subject) {
            const hours = allocation[subject]?.studied / 3600 || 0;
            if (hours >= 20) return '<span class="progress-badge platinum">💎 Platinum</span>';
            if (hours >= 10) return '<span class="progress-badge gold">🥇 Gold</span>';
            if (hours >= 5) return '<span class="progress-badge silver">🥈 Silver</span>';
            if (hours >= 1) return '<span class="progress-badge bronze">🥉 Bronze</span>';
            return '';
        }

        // ==================== PART 5: TODO AUTO-SORT ====================
        function autoSortTodos() {
            todos.sort((a, b) => {
                // First: incomplete before completed
                if (a.completed !== b.completed) return a.completed ? 1 : -1;
                
                // Second: overdue first
                const today = localDate();
                const aOverdue = a.dueDate && a.dueDate < today;
                const bOverdue = b.dueDate && b.dueDate < today;
                if (aOverdue !== bOverdue) return aOverdue ? -1 : 1;
                
                // Third: by priority (High > Medium > Low)
                const priorityOrder = { 'High': 0, 'Medium': 1, 'Low': 2 };
                if (priorityOrder[normalizedTaskPriority(a.priority)] !== priorityOrder[normalizedTaskPriority(b.priority)]) {
                    return priorityOrder[normalizedTaskPriority(a.priority)] - priorityOrder[normalizedTaskPriority(b.priority)];
                }
                
                // Fourth: by due date (earliest first)
                if (a.dueDate !== b.dueDate) {
                    if (!a.dueDate) return 1;
                    if (!b.dueDate) return -1;
                    return a.dueDate.localeCompare(b.dueDate);
                }
                
                return 0;
            });
            
            saveTodosState();
            renderTodos();
            showToast('Todos sorted by priority', 'success');
        }

        // ==================== PART 6: TODO SEARCH HANDLER ====================
        function handleTodoSearch(value) {
            // Use existing searchQuery variable from Part 5
            searchQuery = value.toLowerCase().trim();
            renderTodos();
            
            // Update clear button visibility if it exists
            const clearBtn = document.getElementById('searchClearBtn');
            if (clearBtn) {
                clearBtn.style.display = searchQuery ? 'flex' : 'none';
            }
        }

        // ==================== PART 6: POMODORO VARIANTS ====================
        const pomodoroVariantSettings = {
            lobdell: { work: 30, process: 12, break: 5, name: 'Lobdell' },
            pomodoro: { work: 25, process: 0, break: 5, name: 'Pomodoro' },
            deepwork: { work: 50, process: 0, break: 10, name: 'Deep Work' },
            ultradian: { work: 90, process: 0, break: 20, name: 'Ultradian' },
            sprint: { work: 15, process: 0, break: 3, name: 'Sprint' }
        };
        
        let currentPomodoroVariant = 'lobdell';
        
        function selectPomodoroVariant(variant, element) {
            currentPomodoroVariant = variant;
            
            // Update UI
            document.querySelectorAll('.pomodoro-variant').forEach(el => {
                el.classList.remove('active');
            });
            if (element) element.classList.add('active');
            
            // Update Lobdell timer settings
            const v = pomodoroVariantSettings[variant];
            if (v) {
                // Update step time displays
                const step1Time = document.querySelector('#step1 .step-time');
                const step2Time = document.querySelector('#step2 .step-time');
                const step3Time = document.querySelector('#step3 .step-time');
                
                if (step1Time) step1Time.textContent = `${v.work} min`;
                if (step2Time) step2Time.textContent = v.process > 0 ? `${v.process} min` : 'Skip';
                if (step3Time) step3Time.textContent = `${v.break} min`;
                
                // Hide/show process step
                const step2El = document.getElementById('step2');
                if (step2El) {
                    step2El.style.opacity = v.process > 0 ? '1' : '0.4';
                }
                
                // *** FIX: Update LOBDELL_STEPS so the actual timer uses the correct durations ***
                LOBDELL_STEPS[1].duration = v.work * 60;
                LOBDELL_STEPS[2].duration = v.process * 60;
                LOBDELL_STEPS[3].duration = v.break * 60;

                // Also reset the idle display to show the new session duration
                if (!lobdellState.isRunning) {
                    lobdellState.timeRemaining = LOBDELL_STEPS[1].duration;
                    lobdellState.totalTime = LOBDELL_STEPS[1].duration;
                    updateLobdellUI();
                }

                localStorage.setItem('pomodoroVariant', variant);
                showToast(`Switched to ${v.name} method`, 'success');
            }
        }
        
        function showCustomTimerModal() {
            const modal = document.createElement('div');
            modal.className = 'auth-modal active';
            modal.id = 'customTimerModal';
            modal.innerHTML = `
                <div class="auth-modal-content" style="max-width: 400px;">
                    <button class="auth-modal-close" onclick="this.closest('.auth-modal').remove()">×</button>
                    <h3 style="margin-bottom: 20px; color: var(--accent-primary);">⏱️ Custom Timer</h3>
                    <div style="margin-bottom: 16px;">
                        <label style="display: block; margin-bottom: 8px; font-size: var(--text-sm);">Work Duration (minutes)</label>
                        <input type="number" id="customWorkTime" class="setting-input" value="25" min="1" max="180" style="width: 100%;">
                    </div>
                    <div style="margin-bottom: 16px;">
                        <label style="display: block; margin-bottom: 8px; font-size: var(--text-sm);">Process/Review Duration (0 to skip)</label>
                        <input type="number" id="customProcessTime" class="setting-input" value="0" min="0" max="60" style="width: 100%;">
                    </div>
                    <div style="margin-bottom: 20px;">
                        <label style="display: block; margin-bottom: 8px; font-size: var(--text-sm);">Break Duration (minutes)</label>
                        <input type="number" id="customBreakTime" class="setting-input" value="5" min="0" max="60" style="width: 100%;">
                    </div>
                    <button class="btn btn-primary" onclick="applyCustomTimer()" style="width: 100%;">Apply Custom Timer</button>
                </div>
            `;
            document.body.appendChild(modal);
        }
        
        function applyCustomTimer() {
            const work = Number(document.getElementById('customWorkTime').value);
            const process = Number(document.getElementById('customProcessTime').value);
            const breakTime = Number(document.getElementById('customBreakTime').value);
            if (![work, process, breakTime].every(Number.isInteger) || work < 1 || work > 180 || process < 0 || process > 60 || breakTime < 0 || breakTime > 60) {
                showToast('Choose work 1–180, process and break 0–60 minutes', 'warn');
                return false;
            }
            
            // Add custom variant
            pomodoroVariantSettings.custom = { work, process, break: breakTime, name: 'Custom' };
            localStorage.setItem('study_custom_timer', JSON.stringify(pomodoroVariantSettings.custom));
            localStorage.setItem('pomodoroVariant', 'custom');
            currentPomodoroVariant = 'custom';
            
            // Update step times
            const step1Time = document.querySelector('#step1 .step-time');
            const step2Time = document.querySelector('#step2 .step-time');
            const step3Time = document.querySelector('#step3 .step-time');
            
            if (step1Time) step1Time.textContent = `${work} min`;
            if (step2Time) step2Time.textContent = process > 0 ? `${process} min` : 'Skip';
            if (step3Time) step3Time.textContent = `${breakTime} min`;
            
            const step2El = document.getElementById('step2');
            if (step2El) step2El.style.opacity = process > 0 ? '1' : '0.4';
            
            // *** FIX: Update LOBDELL_STEPS so the actual timer uses the correct durations ***
            LOBDELL_STEPS[1].duration = work * 60;
            LOBDELL_STEPS[2].duration = process * 60;
            LOBDELL_STEPS[3].duration = breakTime * 60;

            // Mark custom variant as active in UI
            document.querySelectorAll('.pomodoro-variant').forEach(el => el.classList.remove('active'));
            const customBtn = document.querySelector('.pomodoro-variant:last-child');
            if (customBtn) customBtn.classList.add('active');

            // Reset idle display to show the new session duration
            if (!lobdellState.isRunning) {
                lobdellState.timeRemaining = LOBDELL_STEPS[1].duration;
                lobdellState.totalTime = LOBDELL_STEPS[1].duration;
                updateLobdellUI();
            }

            document.getElementById('customTimerModal')?.remove();
            showToast('Custom timer applied!', 'success');
        }

        // ==================== PART 6: WEEKLY REPORT ====================
        function generateWeeklyReport() {
            const totalHours = dailyHistory.slice(-7).reduce((sum, d) => sum + (d.hours || 0), 0);
            const tasksDone = todos.filter(t => t.completed).length;
            const sessionsCount = timerHistory ? timerHistory.filter(h => {
                const date = new Date(h.timestamp);
                const weekAgo = new Date();
                weekAgo.setDate(weekAgo.getDate() - 7);
                return date >= weekAgo;
            }).length : 0;
            const avgDaily = (totalHours / 7).toFixed(1);
            const streak = typeof calculateStreak === 'function' ? calculateStreak() : 0;
            
            // Subject breakdown
            const subjectHours = {};
            Object.entries(allocation).forEach(([subj, data]) => {
                if (subj !== 'undefined') {
                    subjectHours[subj] = (data.studied / 3600).toFixed(1);
                }
            });
            
            const modal = document.createElement('div');
            modal.className = 'auth-modal active';
            modal.id = 'weeklyReportModal';
            modal.innerHTML = `
                <div class="auth-modal-content" style="max-width: 600px; max-height: 80vh; overflow-y: auto;">
                    <button class="auth-modal-close" onclick="this.closest('.auth-modal').remove()">×</button>
                    <div class="weekly-report">
                        <div class="report-header">
                            <div class="report-title">📊 Weekly Study Report</div>
                            <span style="color: var(--text-tertiary); font-size: var(--text-sm);">${new Date().toLocaleDateString()}</span>
                        </div>
                        <div class="report-stats-grid">
                            <div class="report-stat">
                                <div class="report-stat-value">${totalHours.toFixed(1)}h</div>
                                <div class="report-stat-label">Total Hours</div>
                            </div>
                            <div class="report-stat">
                                <div class="report-stat-value">${tasksDone}</div>
                                <div class="report-stat-label">Tasks Done</div>
                            </div>
                            <div class="report-stat">
                                <div class="report-stat-value">${sessionsCount}</div>
                                <div class="report-stat-label">Sessions</div>
                            </div>
                            <div class="report-stat">
                                <div class="report-stat-value">${streak}🔥</div>
                                <div class="report-stat-label">Day Streak</div>
                            </div>
                        </div>
                        <h4 style="margin: 20px 0 12px; color: var(--text-secondary);">📚 Subject Breakdown</h4>
                        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px;">
                            ${Object.entries(subjectHours).map(([subj, hours]) => `
                                <div style="padding: 12px; background: var(--surface-tertiary); border-radius: 8px;">
                                    <div style="font-weight: 600; color: var(--text-primary);">${subj}</div>
                                    <div style="font-size: 18px; font-weight: 700; color: var(--accent-primary);">${hours}h</div>
                                </div>
                            `).join('')}
                        </div>
                        <div style="margin-top: 20px; padding: 12px; background: var(--surface-tertiary); border-radius: 8px; text-align: center;">
                            <div style="font-size: var(--text-sm); color: var(--text-tertiary);">Daily Average</div>
                            <div style="font-size: 24px; font-weight: 700; color: var(--accent-primary);">${avgDaily}h</div>
                        </div>
                    </div>
                    <div style="display: flex; gap: 12px; margin-top: 20px;">
                        <button class="btn btn-secondary" onclick="downloadWeeklyReport()" style="flex: 1;">📥 Download</button>
                        <button class="btn btn-primary" onclick="this.closest('.auth-modal').remove()" style="flex: 1;">Close</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }
        
        function downloadWeeklyReport() {
            const totalHours = dailyHistory.slice(-7).reduce((sum, d) => sum + (d.hours || 0), 0);
            const tasksDone = todos.filter(t => t.completed).length;
            const avgDaily = (totalHours / 7).toFixed(1);
            const streak = typeof calculateStreak === 'function' ? calculateStreak() : 0;
            
            let report = `WEEKLY STUDY REPORT\n`;
            report += `Generated: ${new Date().toLocaleDateString()}\n`;
            report += `${'='.repeat(40)}\n\n`;
            report += `SUMMARY\n`;
            report += `Total Hours: ${totalHours.toFixed(1)}h\n`;
            report += `Tasks Completed: ${tasksDone}\n`;
            report += `Daily Average: ${avgDaily}h\n`;
            report += `Current Streak: ${streak} days\n\n`;
            report += `SUBJECT BREAKDOWN\n`;
            Object.entries(allocation).forEach(([subj, data]) => {
                if (subj !== 'undefined') {
                    report += `${subj}: ${(data.studied / 3600).toFixed(1)}h\n`;
                }
            });
            
            const blob = new Blob([report], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `weekly-report-${localDate()}.txt`;
            a.click();
            URL.revokeObjectURL(url);
            
            showToast('Report downloaded!', 'success');
        }

        // ==================== PART 6: PRINT SCHEDULE ====================
        function printSchedule() {
            jump('schedule');
            showToast('Opening print dialog...', 'info');
            setTimeout(() => window.print(), 500);
        }

        // ==================== PART 6: LOAD POMODORO VARIANT ====================
        function loadPomodoroVariant() {
            const saved = localStorage.getItem('pomodoroVariant');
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
            }
            if (saved && pomodoroVariantSettings[saved]) {
                currentPomodoroVariant = saved;
                // Find and activate the correct variant button
                document.querySelectorAll('.pomodoro-variant').forEach(el => {
                    const name = el.querySelector('.pomodoro-variant-name');
                    if (name && pomodoroVariantSettings[saved] && 
                        name.textContent.toLowerCase() === pomodoroVariantSettings[saved].name.toLowerCase()) {
                        el.classList.add('active');
                    } else {
                        el.classList.remove('active');
                    }
                });
            }
        }

        // ==================== PART 7: MISSING FEATURES ====================
        
        // === #13: MINIMUM SESSION WARNING ===
        const MIN_SESSION_SECONDS = 300; // 5 minutes
        
        function checkMinSessionWarning(elapsedSeconds) {
            if (elapsedSeconds < MIN_SESSION_SECONDS) {
                return new Promise((resolve) => {
                    const modal = document.createElement('div');
                    modal.className = 'auth-modal active';
                    modal.id = 'minSessionModal';
                    modal.innerHTML = `
                        <div class="auth-modal-content" style="max-width: 400px;">
                            <div class="min-session-warning">
                                <h3>⚠️ Short Session Warning</h3>
                                <p>You've only studied for ${Math.floor(elapsedSeconds / 60)} min ${elapsedSeconds % 60} sec.</p>
                                <p style="margin-top: 12px; font-size: 14px;">Sessions under 5 minutes won't be counted. Are you sure you want to stop?</p>
                            </div>
                            <div style="display: flex; gap: 12px; margin-top: 20px;">
                                <button class="btn btn-secondary" onclick="document.getElementById('minSessionModal').remove(); window.minSessionResolve(false);" style="flex: 1;">Continue Studying</button>
                                <button class="btn btn-primary" onclick="document.getElementById('minSessionModal').remove(); window.minSessionResolve(true);" style="flex: 1;">Stop Anyway</button>
                            </div>
                        </div>
                    `;
                    document.body.appendChild(modal);
                    window.minSessionResolve = resolve;
                });
            }
            return Promise.resolve(true);
        }

        // === #18: ACTUAL VS PLANNED SCHEDULE TRACKING ===
        let scheduleAccuracy = { followed: 0, total: 0 };
        
        function loadScheduleAccuracy() {
            const saved = localStorage.getItem('scheduleAccuracy_v1');
            if (saved) {
                try { scheduleAccuracy = JSON.parse(saved); } catch(e) {}
            }
        }
        
        function markBlockFollowed(blockIndex, followed) {
            scheduleAccuracy.total++;
            if (followed) scheduleAccuracy.followed++;
            localStorage.setItem('scheduleAccuracy_v1', JSON.stringify(scheduleAccuracy));
            updateScheduleAccuracyDisplay();
        }
        
        function getScheduleAccuracyPercent() {
            if (scheduleAccuracy.total === 0) return 100;
            return Math.round((scheduleAccuracy.followed / scheduleAccuracy.total) * 100);
        }
        
        function updateScheduleAccuracyDisplay() {
            const display = document.getElementById('scheduleAccuracyDisplay');
            if (!display) return;
            const pct = getScheduleAccuracyPercent();
            const cls = pct >= 80 ? 'accuracy-high' : pct >= 50 ? 'accuracy-medium' : 'accuracy-low';
            display.innerHTML = `<span class="${cls}">${pct}% schedule accuracy</span>`;
        }

        // === #24: TODO REMINDERS ===
        function setTodoReminder(todoId, hoursBeforeDue) {
            const todo = todos.find(t => t.id === todoId);
            if (!todo || !todo.dueDate) return;
            
            todo.reminderHours = hoursBeforeDue;
            saveTodosState();
            
            // Schedule notification
            const dueTime = new Date(todo.dueDate + 'T23:59:59').getTime();
            const reminderTime = dueTime - (hoursBeforeDue * 60 * 60 * 1000);
            const now = Date.now();
            
            if (reminderTime > now) {
                setTimeout(() => {
                    if (Notification.permission === 'granted') {
                        new Notification('Todo Reminder', {
                            body: `"${todo.task}" is due in ${hoursBeforeDue} hours!`,
                            icon: '📋'
                        });
                    }
                    showToast(`Reminder: "${todo.task}" is due soon!`, 'warning');
                }, reminderTime - now);
            }
            
            showToast(`Reminder set for ${hoursBeforeDue}h before due`, 'success');
        }

        // === #28: TODO PROGRESS PERCENTAGE ===
        function setTodoProgress(todoId, progress) {
            const todo = todos.find(t => t.id === todoId);
            if (todo) {
                todo.progress = Math.min(100, Math.max(0, progress));
                if (todo.progress === 100) {
                    todo.completed = true;
                }
                saveTodosState();
                renderTodos();
            }
        }
        
        function renderTodoProgressBar(todo) {
            if (todo.progress === undefined || todo.progress === null) return '';
            return `
                <div class="todo-progress-container">
                    <div class="todo-progress-bar">
                        <div class="todo-progress-fill" style="width: ${todo.progress}%"></div>
                    </div>
                    <div class="todo-progress-text">${todo.progress}% complete</div>
                </div>
            `;
        }

        // === #34: TODO DEPENDENCIES ===
        function setTodoDependency(todoId, dependsOnId) {
            const todo = todos.find(t => t.id === todoId);
            if (todo) {
                todo.dependsOn = dependsOnId;
                saveTodosState();
                renderTodos();
                showToast('Dependency set', 'success');
            }
        }
        
        function showDependencyPicker(todoId) {
            const todo = todos.find(t => t.id === todoId);
            const otherTodos = todos.filter(t => t.id !== todoId && !t.completed);
            
            const modal = document.createElement('div');
            modal.className = 'auth-modal active';
            modal.id = 'dependencyModal';
            modal.innerHTML = `
                <div class="auth-modal-content" style="max-width: 400px;">
                    <button class="auth-modal-close" onclick="this.closest('.auth-modal').remove()">×</button>
                    <h3 style="margin-bottom: 16px;">🔗 Set Dependency</h3>
                    <p style="font-size: 14px; color: var(--text-secondary); margin-bottom: 16px;">
                        "${todo.task}" can only be started after:
                    </p>
                    <div style="max-height: 300px; overflow-y: auto;">
                        <div style="padding: 12px; cursor: pointer; border-radius: 8px; margin-bottom: 8px; background: var(--surface-secondary);" 
                             onclick="setTodoDependency('${todoId}', null); this.closest('.auth-modal').remove();">
                            <strong>No dependency</strong>
                        </div>
                        ${otherTodos.map(t => `
                            <div style="padding: 12px; cursor: pointer; border-radius: 8px; margin-bottom: 8px; background: var(--surface-secondary);" 
                                 onclick="setTodoDependency('${todoId}', '${t.id}'); this.closest('.auth-modal').remove();">
                                ${taskEscape(t.task)} <span style="color: var(--text-tertiary);">(${taskEscape(t.subject)})</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }

        // === #36: SUBJECT GRADE TRACKING ===
        let subjectGrades = {};
        
        function loadSubjectGrades() {
            const saved = localStorage.getItem('subjectGrades_v1');
            if (saved) {
                try { subjectGrades = JSON.parse(saved); } catch(e) {}
            }
        }
        
        function setSubjectGrade(subject, grade) {
            subjectGrades[subject] = grade;
            localStorage.setItem('subjectGrades_v1', JSON.stringify(subjectGrades));
            renderAllocation();
            showToast(`Grade updated for ${subject}`, 'success');
        }
        
        function getGradeClass(grade) {
            if (!grade) return '';
            const g = grade.toUpperCase();
            if (g.startsWith('A')) return 'grade-A';
            if (g.startsWith('B')) return 'grade-B';
            if (g.startsWith('C')) return 'grade-C';
            if (g.startsWith('D')) return 'grade-D';
            return 'grade-F';
        }
        
        function showGradeEditor(subject) {
            const currentGrade = subjectGrades[subject] || '';
            const grade = prompt(`Enter current grade for ${subject}:`, currentGrade);
            if (grade !== null) {
                setSubjectGrade(subject, grade.toUpperCase());
            }
        }

        // === #49: WEEKLY GOALS ===
        let weeklyGoals = { hours: 30, tasks: 20, sessions: 25, streak: 7 };
        
        function loadWeeklyGoals() {
            const saved = localStorage.getItem('weeklyGoals_v1');
            if (saved) {
                try { weeklyGoals = JSON.parse(saved); } catch(e) {}
            }
            updateWeeklyGoalsDisplay();
        }
        
        function saveWeeklyGoals() {
            localStorage.setItem('weeklyGoals_v1', JSON.stringify(weeklyGoals));
        }
        
        function updateWeeklyGoalsDisplay() {
            const hoursEl = document.getElementById('weeklyHoursGoal');
            const tasksEl = document.getElementById('weeklyTasksGoal');
            const sessionsEl = document.getElementById('weeklySessionsGoal');
            const streakEl = document.getElementById('weeklyStreakGoal');
            const progressEl = document.getElementById('weeklyGoalsProgress');
            
            if (hoursEl) hoursEl.textContent = weeklyGoals.hours;
            if (tasksEl) tasksEl.textContent = weeklyGoals.tasks;
            if (sessionsEl) sessionsEl.textContent = weeklyGoals.sessions;
            if (streakEl) streakEl.textContent = weeklyGoals.streak;
            
            // Calculate progress
            const weekHours = dailyHistory.slice(-7).reduce((sum, d) => sum + (d.hours || 0), 0);
            const weekTasks = todos.filter(t => t.completed).length;
            const weekSessions = timerHistory ? timerHistory.length : 0;
            const currentStreak = typeof calculateStreak === 'function' ? calculateStreak() : 0;
            
            const progress = Math.round((
                (Math.min(weekHours, weeklyGoals.hours) / weeklyGoals.hours) +
                (Math.min(weekTasks, weeklyGoals.tasks) / weeklyGoals.tasks) +
                (Math.min(weekSessions, weeklyGoals.sessions) / weeklyGoals.sessions) +
                (Math.min(currentStreak, weeklyGoals.streak) / weeklyGoals.streak)
            ) / 4 * 100);
            
            if (progressEl) progressEl.textContent = `${progress}%`;
        }
        
        function editWeeklyGoals() {
            const modal = document.createElement('div');
            modal.className = 'auth-modal active';
            modal.id = 'weeklyGoalsModal';
            modal.innerHTML = `
                <div class="auth-modal-content" style="max-width: 400px;">
                    <button class="auth-modal-close" onclick="this.closest('.auth-modal').remove()">×</button>
                    <h3 style="margin-bottom: 20px; color: var(--accent-primary);">🎯 Edit Weekly Goals</h3>
                    <div style="margin-bottom: 16px;">
                        <label style="display: block; margin-bottom: 8px;">Study Hours Target</label>
                        <input type="number" id="editHoursGoal" class="setting-input" value="${weeklyGoals.hours}" min="1" max="100">
                    </div>
                    <div style="margin-bottom: 16px;">
                        <label style="display: block; margin-bottom: 8px;">Tasks to Complete</label>
                        <input type="number" id="editTasksGoal" class="setting-input" value="${weeklyGoals.tasks}" min="1" max="100">
                    </div>
                    <div style="margin-bottom: 16px;">
                        <label style="display: block; margin-bottom: 8px;">Sessions Target</label>
                        <input type="number" id="editSessionsGoal" class="setting-input" value="${weeklyGoals.sessions}" min="1" max="100">
                    </div>
                    <div style="margin-bottom: 20px;">
                        <label style="display: block; margin-bottom: 8px;">Streak Goal (days)</label>
                        <input type="number" id="editStreakGoal" class="setting-input" value="${weeklyGoals.streak}" min="1" max="30">
                    </div>
                    <button class="btn btn-primary" onclick="saveWeeklyGoalsFromModal()" style="width: 100%;">Save Goals</button>
                </div>
            `;
            document.body.appendChild(modal);
        }
        
        function saveWeeklyGoalsFromModal() {
            weeklyGoals.hours = parseInt(document.getElementById('editHoursGoal').value) || 30;
            weeklyGoals.tasks = parseInt(document.getElementById('editTasksGoal').value) || 20;
            weeklyGoals.sessions = parseInt(document.getElementById('editSessionsGoal').value) || 25;
            weeklyGoals.streak = parseInt(document.getElementById('editStreakGoal').value) || 7;
            saveWeeklyGoals();
            updateWeeklyGoalsDisplay();
            document.getElementById('weeklyGoalsModal')?.remove();
            showToast('Weekly goals updated!', 'success');
        }

        // === #52: PINNED TODOS ===
        function togglePinTodo(todoId) {
            const todo = todos.find(t => t.id === todoId);
            if (todo) {
                todo.pinned = !todo.pinned;
                saveTodosState();
                renderTodos();
                showToast(todo.pinned ? 'Todo pinned!' : 'Todo unpinned', 'success');
            }
        }
        
        function sortTodosWithPinned(todoList) {
            return todoList.sort((a, b) => {
                // Pinned first
                if (a.pinned && !b.pinned) return -1;
                if (!a.pinned && b.pinned) return 1;
                // Then incomplete before completed
                if (a.completed !== b.completed) return a.completed ? 1 : -1;
                return 0;
            });
        }

        // === #55: FOCUS MODE MINI TODO LIST ===
        function renderFocusMiniTodos() {
            const container = document.getElementById('focusMiniTodoList');
            if (!container) return;
            
            // the home list is for study — rituals live under Other, shopping under its own tab
            const todayTodos = todos.filter(t => !t.completed && !t.archived && t.kind !== 'other' && t.kind !== 'shopping').slice(0, 5);
            
            if (todayTodos.length === 0) {
                container.innerHTML = '<div style="opacity: 0.6; font-size: 12px;">No pending tasks</div>';
                return;
            }
            
            container.innerHTML = todayTodos.map(todo => `
                <div class="focus-mini-todo-item">
                    <button type="button" class="todo-mark tick small" title="Done" aria-label="Mark done" onclick="setTodoDone(${todo.id}, true)">✓</button>
                    <span style="${todo.completed ? 'text-decoration: line-through; opacity: 0.5;' : ''}">${taskEscape(todo.task)}</span>
                </div>
            `).join('');
        }

        // === #99: COMMAND PALETTE ===
        // [v6.0 cleanup: old Part 7 command palette JS removed - using new v6.0 command palette]


        // === #17 FIX: SESSION RATING (Enhanced) ===
        function showSessionRatingModal(duration, subject, task) {
            const modal = document.createElement('div');
            modal.className = 'auth-modal active';
            modal.id = 'sessionRatingModal';
            modal.innerHTML = `
                <div class="auth-modal-content" style="max-width: 400px; text-align: center;">
                    <h3 style="margin-bottom: 8px;">Session Complete! 🎉</h3>
                    <p style="color: var(--text-secondary); margin-bottom: 16px;">
                        ${subject} - ${Math.floor(duration / 60)} minutes
                    </p>
                    <p style="margin-bottom: 8px;">How was your focus?</p>
                    <div class="session-rating" id="sessionRatingStars">
                        <span class="rating-star" data-rating="1" onclick="setSessionRating(1)">⭐</span>
                        <span class="rating-star" data-rating="2" onclick="setSessionRating(2)">⭐</span>
                        <span class="rating-star" data-rating="3" onclick="setSessionRating(3)">⭐</span>
                        <span class="rating-star" data-rating="4" onclick="setSessionRating(4)">⭐</span>
                        <span class="rating-star" data-rating="5" onclick="setSessionRating(5)">⭐</span>
                    </div>
                    <div style="margin-top: 16px;">
                        <textarea id="sessionNoteInput" placeholder="What did you accomplish? (optional)" 
                                  style="width: 100%; padding: 12px; border-radius: 8px; background: var(--surface-secondary); border: 1px solid var(--border-subtle); color: var(--text-primary); resize: none;" rows="3"></textarea>
                    </div>
                    <button class="btn btn-primary" onclick="saveSessionRating('${subject}', ${duration})" style="width: 100%; margin-top: 16px;">Save & Close</button>
                </div>
            `;
            document.body.appendChild(modal);
        }
        
        // Note: setSessionRating and currentSessionRating already defined earlier
        // This function saves ratings from the enhanced modal
        function saveSessionRating(subject, duration) {
            const note = document.getElementById('sessionNoteInput')?.value || '';
            
            // Save to history
            const sessionData = {
                subject,
                duration,
                rating: currentSessionRating,
                note,
                timestamp: localDate() + 'T' + new Date().toTimeString().slice(0,8)
            };
            
            let sessionRatings = [];
            try {
                sessionRatings = JSON.parse(localStorage.getItem('sessionRatings_v1') || '[]');
            } catch(e) {}
            sessionRatings.push(sessionData);
            localStorage.setItem('sessionRatings_v1', JSON.stringify(sessionRatings.slice(-100)));
            
            document.getElementById('sessionRatingModal')?.remove();
            showToast(`Session saved with ${currentSessionRating}⭐ rating`, 'success');
            currentSessionRating = 0;
        }

        // === #21 FIX: EXAM TOPICS CHECKLIST (Enhanced) ===
        function showExamTopicsChecklist(examId) {
            const exam = exams.find(e => String(e.id) === String(examId));
            if (!exam) return;
            
            if (!exam.topics) exam.topics = [];
            
            const existingModal = document.getElementById('examTopicsModal');
            if (existingModal) existingModal.remove();
            const modal = document.createElement('div');
            modal.className = 'auth-modal active';
            modal.id = 'examTopicsModal';
            modal.innerHTML = `
                <div class="auth-modal-content" style="max-width: 500px;">
                    <button class="auth-modal-close" onclick="this.closest('.auth-modal').remove()">×</button>
                    <h3 style="margin-bottom: 16px;">📝 Topics for ${examEsc(exam.subject)} Exam</h3>
                    <div style="display: flex; gap: 8px; margin-bottom: 16px;">
                        <input type="text" id="newTopicInput" aria-label="New topic" onkeydown="if(event.key==='Enter'){event.preventDefault();addExamTopic('${examId}')}" class="setting-input" placeholder="Add a topic..." style="flex: 1;">
                        <button class="btn btn-primary" onclick="addExamTopic('${examId}')">Add</button>
                    </div>
                    <div id="examTopicsList" style="max-height: 300px; overflow-y: auto;">
                        ${exam.topics.map((topic, i) => `
                            <div style="display: flex; align-items: center; gap: 8px; padding: 8px; background: var(--surface-secondary); border-radius: 8px; margin-bottom: 8px;">
                                <input type="checkbox" aria-label="Complete ${examEsc(topic.name)}" ${topic.done ? 'checked' : ''} onchange="toggleExamTopic('${examId}', ${i})">
                                <span style="${topic.done ? 'text-decoration: line-through; opacity: 0.5;' : ''}">${examEsc(topic.name)}</span>
                                <button aria-label="Remove ${examEsc(topic.name)}" onclick="removeExamTopic('${examId}', ${i})" style="margin-left: auto; background: none; border: none; color: var(--status-error); cursor: pointer;">×</button>
                            </div>
                        `).join('') || '<p style="color: var(--text-tertiary); text-align: center;">No topics added yet</p>'}
                    </div>
                    <div style="margin-top: 16px; font-size: var(--text-sm); color: var(--text-tertiary);">
                        Progress: ${exam.topics.filter(t => t.done).length}/${exam.topics.length} topics covered
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }
        
        function addExamTopic(examId) {
            const input = document.getElementById('newTopicInput');
            const name = input.value.trim();
            if (!name) return;
            
            const exam = exams.find(e => String(e.id) === String(examId));
            if (exam) {
                if (!exam.topics) exam.topics = [];
                exam.topics.push({ name, done: false });
                saveExams();
                renderExamCountdown();
                showExamTopicsChecklist(examId);
                document.getElementById('newTopicInput')?.focus();
            }
        }
        
        function toggleExamTopic(examId, topicIndex) {
            const exam = exams.find(e => String(e.id) === String(examId));
            if (exam && exam.topics[topicIndex]) {
                exam.topics[topicIndex].done = !exam.topics[topicIndex].done;
                saveExams();
                renderExamCountdown();
                showExamTopicsChecklist(examId);
            }
        }
        
        function removeExamTopic(examId, topicIndex) {
            const exam = exams.find(e => String(e.id) === String(examId));
            if (exam && exam.topics) {
                exam.topics.splice(topicIndex, 1);
                saveExams();
                renderExamCountdown();
                showExamTopicsChecklist(examId);
            }
        }

        // Initialize app
        function init() {
            // Performance monitoring start (Part 13)
            perfMonitor.startTime = Date.now();

            // Apply device-specific optimizations (Part 13)
            applyDeviceOptimizations();
            
            // Initialize settings first
            initializeSettings();
            
            // Initialize schedule system
            initializeSchedule();
            
            // Initialize todos system
            initializeTodos();
            
            // Initialize Lobdell timer
            initializeLobdell();
            
            // Restore active timers from localStorage (Fix 2: Timer Persistence)
            restoreActiveTimers();
            
            // Initialize analytics
            initializeAnalytics();
            
            // Initialize daily goal progress IMMEDIATELY after analytics loads
            // This ensures dailyHistory and settings are available
            setTimeout(() => {
                updateDailyGoalProgress();
            }, 100);
            
            // Initialize attendance tracker
            loadAttendanceState();
            
            // Initialize keyboard shortcuts
            initializeKeyboardShortcuts();
            
            // Initialize notifications
            initializeNotifications();
            document.addEventListener('click', closeNotificationMenu);
            
            // Load collapsed sections state
            loadCollapsedState();
            
            // Initialize mobile gestures and UX (Part 9)
            initPullToRefresh();
            
            // Load haptics setting
            const savedHaptics = localStorage.getItem('hapticsEnabled');
            if (savedHaptics !== null) {
                hapticsEnabled = savedHaptics === 'true';
            }
            
            // Initialize smart features (Part 10)
            loadSmartFeatures();
            startSmartFeaturesLoop();

            // Initialize layout manager
            applyLayoutState();
            renderSectionLayoutManager();
            
            // Initialize accessibility (Part 11)
            loadAccessibilitySettings();
            detectSystemAccessibilityPreferences();
            initAccessibilityKeyboardNavigation();
            
            
            // ==================== PART 1 NEW FEATURES INIT ====================
            // Initialize exam countdown
            initializeExamCountdown();

            // Initialize marks tracker
            initializeMarksTracker();

            // Initialize streak heatmap
            renderStreakHeatmap();
            
            // Re-update daily goal progress after all data is loaded
            setTimeout(() => {
                updateDailyGoalProgress();
            }, 200);
            
            // Initialize quick notes
            loadQuickNotes();
            
            // Initialize subject notes
            renderSubjectNotes();
            
            // Update focus todo section
            updateFocusTodoSection();
            // ==================== END PART 1 INIT ====================
            
            // ==================== PART 2 INIT ====================
            // Initialize best hours analysis
            initializeBestHours();
            
            // Load distraction counter
            loadDistractions();
            
            // Check for daily review prompt
            setInterval(() => { if (!document.hidden) checkDailyReview(); }, 60000);
            // ==================== END PART 2 INIT ====================
            
            // ==================== PART 3 INIT ====================
            // Load timer history
            loadTimerHistory();
            renderTimerHistory();
            
            // Render milestones
            renderMilestones();

            // Load previously saved custom todo templates
            loadCustomTemplates();

            // Update pomodoro stats
            updatePomodoroStats();
            
            // Load sound preference
            loadSoundPreference();
            
            // Initialize todo drag-drop
            initTodoDragDrop();
            // ==================== END PART 3 INIT ====================
            
            // ==================== PART 4 INIT ====================
            // Show random study quote
            showRandomQuote();
            
            // Load session goal
            loadSessionGoal();
            
            // Load subject colors
            loadSubjectColors();
            
            // Add keyboard shortcut for 'b' to start break timer
            document.addEventListener('keydown', (e) => {
                if (e.key === 'b' && !e.target.matches('input, textarea')) {
                    startBreakTimer(5);
                }
            });
            // ==================== END PART 4 INIT ====================
            
            // ==================== PART 5 INIT ====================
            // Load theme
            loadTheme();
            
            // Load font size
            loadFontSize();
            
            // Load view mode
            loadViewMode();
            
            // Load achievements
            loadAchievements();
            
            // Render week overview
            renderWeekOverview();
            
            // Render time report
            renderTimeReport();
            
            // Check achievements periodically
            setInterval(() => { if (!document.hidden) checkAchievements(); }, 60000);
            // ==================== END PART 5 INIT ====================
            
            // ==================== PART 6 INIT ====================
            // Load pomodoro variant preference
            loadPomodoroVariant();
            // ==================== END PART 6 INIT ====================
            
            // ==================== PART 7 INIT ====================
            // Load weekly goals
            loadWeeklyGoals();
            
            // Load subject grades
            loadSubjectGrades();
            
            // Load schedule accuracy
            loadScheduleAccuracy();
            
            // Render focus mini todos when focus mode opens
            const originalToggleFocus = window.toggleFocusMode;
            if (originalToggleFocus) {
                window.toggleFocusMode = function() {
                    originalToggleFocus();
                    setTimeout(renderFocusMiniTodos, 100);
                };
            }
            
            // [v6.0 cleanup: old Part 7 Ctrl+K handler removed - using new v6.0 handler]
            
            // [v6.0 cleanup: old floating nav scroll handler removed - using new bottom nav with IntersectionObserver]
            // ==================== END PART 7 INIT ====================
            
            // Performance monitoring - render complete (Part 13)
            perfMonitor.markRenderComplete();
            
            // Announce page loaded to screen readers
            setTimeout(() => {
                announceToScreenReader('Study Schedule Pro ready');
            }, 1000);
            
            // Clock
            updateClock();
            
            
            // Update daily goal every minute
            setInterval(() => { if (!document.hidden) updateDailyGoalProgress(); }, 60000);
            
            // Performance monitoring - load complete (Part 13)
            perfMonitor.markLoadComplete();
            
            // v6.0: Set greeting
            try {
                const greetLabel = document.getElementById('currentBlockLabel');
                if (greetLabel) greetLabel.textContent = getGreeting();
                // Update greeting every 5 minutes
                setInterval(() => {
                    if (greetLabel && !document.hidden) greetLabel.textContent = getGreeting();
                }, 300000);
            } catch(e) {}
            
            // v6.0: Update todo badge
            setTimeout(updateTodoBadge, 2000);
            
            // (A "🚀 Study Pro v6.0 Ready!" toast used to pop here on every open —
            // noise on an app you open many times a day, so it's gone.)
        }

        // Update current time
        function updateClock() {
            const now = new Date();
            // BUG FIX: Drive the current block countdown
            updateCurrentActivity();
        }

        // ==================== COLLAPSIBLE SECTIONS ====================
        
        function toggleSection(sectionName) {
            collapsedSections[sectionName] = !collapsedSections[sectionName];
            
            const content = document.getElementById(`${sectionName}Content`);
            const icon = document.getElementById(`${sectionName}Icon`);
            
            if (content && icon) {
                if (collapsedSections[sectionName]) {
                    content.style.display = 'none';
                    icon.textContent = '▶';
                } else {
                    content.style.display = 'block';
                    icon.textContent = '▼';
                }
            }
            
            saveCollapsedState();
        }

        function saveCollapsedState() {
            localStorage.setItem('collapsedSections_v5', JSON.stringify(collapsedSections));
        }

        function loadCollapsedState() {
            const saved = localStorage.getItem('collapsedSections_v5');
            if (saved) {
                try {
                    const savedState = JSON.parse(saved);
                    collapsedSections = { ...collapsedSections, ...savedState };
                    
                    // Apply collapsed state to all sections
                    Object.keys(collapsedSections).forEach(sectionName => {
                        const content = document.getElementById(`${sectionName}Content`);
                        const icon = document.getElementById(`${sectionName}Icon`);
                        
                        if (content && icon) {
                            if (collapsedSections[sectionName]) {
                                content.style.display = 'none';
                                icon.textContent = '▶';
                            } else {
                                content.style.display = 'block';
                                icon.textContent = '▼';
                            }
                        }
                    });
                } catch (e) {
                    console.error('Failed to load collapsed state:', e);
                }
            }
        }

        // ==================== HAPTIC FEEDBACK ====================
        
        function hapticFeedback(type = 'light') {
            if (!hapticsEnabled) return;
            
            // Check if Vibration API is supported
            if ('vibrate' in navigator) {
                switch(type) {
                    case 'light':
                        navigator.vibrate(10);
                        break;
                    case 'medium':
                        navigator.vibrate(20);
                        break;
                    case 'heavy':
                        navigator.vibrate(50);
                        break;
                    case 'success':
                        navigator.vibrate([10, 50, 10]);
                        break;
                    case 'error':
                        navigator.vibrate([50, 50, 50]);
                        break;
                    case 'selection':
                        navigator.vibrate(5);
                        break;
                    default:
                        navigator.vibrate(10);
                }
            }
        }

        // ==================== PULL TO REFRESH ====================
        
        function initPullToRefresh() {
            const appContainer = document.querySelector('.app-container');
            if (!appContainer) return;
            
            let pullIndicator = document.getElementById('pullRefreshIndicator');
            if (!pullIndicator) {
                pullIndicator = document.createElement('div');
                pullIndicator.id = 'pullRefreshIndicator';
                pullIndicator.className = 'pull-refresh-indicator';
                pullIndicator.innerHTML = '<div class="pull-refresh-spinner">↓</div><div class="pull-refresh-text">Pull to refresh</div>';
                appContainer.insertBefore(pullIndicator, appContainer.firstChild);
            }
            
            appContainer.addEventListener('touchstart', handlePullStart, { passive: true });
            appContainer.addEventListener('touchmove', handlePullMove, { passive: false });
            appContainer.addEventListener('touchend', handlePullEnd, { passive: true });
        }

        function handlePullStart(e) {
            const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
            if (scrollTop === 0) {
                pullToRefreshState.startY = e.touches[0].clientY;
                pullToRefreshState.isPulling = true;
            }
        }

        function handlePullMove(e) {
            if (!pullToRefreshState.isPulling) return;
            
            const currentY = e.touches[0].clientY;
            pullToRefreshState.pullDistance = Math.max(0, currentY - pullToRefreshState.startY);
            
            const indicator = document.getElementById('pullRefreshIndicator');
            if (!indicator) return;
            
            if (pullToRefreshState.pullDistance > 0) {
                e.preventDefault();
                
                const progress = Math.min(pullToRefreshState.pullDistance / pullToRefreshState.refreshThreshold, 1);
                indicator.style.transform = `translateY(${pullToRefreshState.pullDistance}px)`;
                indicator.style.opacity = progress;
                
                const spinner = indicator.querySelector('.pull-refresh-spinner');
                if (spinner) {
                    spinner.style.transform = `rotate(${progress * 360}deg)`;
                }
                
                // Change text when threshold reached
                const text = indicator.querySelector('.pull-refresh-text');
                if (text) {
                    if (pullToRefreshState.pullDistance >= pullToRefreshState.refreshThreshold) {
                        text.textContent = 'Release to refresh';
                        hapticFeedback('selection');
                    } else {
                        text.textContent = 'Pull to refresh';
                    }
                }
            }
        }

        function handlePullEnd(e) {
            if (!pullToRefreshState.isPulling) return;
            
            const indicator = document.getElementById('pullRefreshIndicator');
            
            if (pullToRefreshState.pullDistance >= pullToRefreshState.refreshThreshold) {
                // Trigger refresh
                hapticFeedback('medium');
                performRefresh();
            } else {
                // Cancel pull
                if (indicator) {
                    indicator.style.transition = 'transform 0.3s ease, opacity 0.3s ease';
                    indicator.style.transform = 'translateY(0)';
                    indicator.style.opacity = '0';
                    
                    setTimeout(() => {
                        indicator.style.transition = '';
                    }, 300);
                }
            }
            
            pullToRefreshState.isPulling = false;
            pullToRefreshState.pullDistance = 0;
        }

        function performRefresh() {
            const indicator = document.getElementById('pullRefreshIndicator');
            const text = indicator?.querySelector('.pull-refresh-text');
            const spinner = indicator?.querySelector('.pull-refresh-spinner');
            
            if (text) text.textContent = 'Refreshing...';
            if (spinner) spinner.style.animation = 'spin 1s linear infinite';
            
            // Refresh data
            setTimeout(() => {
                // Reload todos state
                loadTodosState();
                renderTodos();
                renderAllocation();
                updateTopStats();
                renderSchedule();
                updateLobdellUI();
                
                // Update analytics
                if (typeof updateCharts === 'function') {
                    updateCharts();
                }
                
                hapticFeedback('success');
                showToast('Data refreshed', 'success');
                
                // Hide indicator
                if (indicator) {
                    indicator.style.transition = 'transform 0.3s ease, opacity 0.3s ease';
                    indicator.style.transform = 'translateY(0)';
                    indicator.style.opacity = '0';
                    
                    setTimeout(() => {
                        indicator.style.transition = '';
                        if (text) text.textContent = 'Pull to refresh';
                        if (spinner) {
                            spinner.style.animation = '';
                            spinner.style.transform = 'rotate(0deg)';
                        }
                    }, 300);
                }
            }, 1000);
        }

        // ==================== SMART FEATURES (PART 10) ====================
        
        // Adaptive reminders - suggest breaks based on study time
        function checkAdaptiveReminders() {
            if (!smartFeatures.adaptiveReminders) return;
            
            const now = Date.now();
            const studyMinutes = smartFeatures.totalStudyTimeToday;
            
            // Check if we should suggest a break
            if (studyMinutes >= BREAK_THRESHOLDS.heavy) {
                // 2+ hours - suggest longer break
                if (!smartFeatures.lastBreakReminder || (now - smartFeatures.lastBreakReminder) > 120 * 60 * 1000) {
                    suggestBreak('heavy', 15);
                    smartFeatures.lastBreakReminder = now;
                }
            } else if (studyMinutes >= BREAK_THRESHOLDS.medium) {
                // 90+ minutes - suggest medium break
                if (!smartFeatures.lastBreakReminder || (now - smartFeatures.lastBreakReminder) > 90 * 60 * 1000) {
                    suggestBreak('medium', 10);
                    smartFeatures.lastBreakReminder = now;
                }
            } else if (studyMinutes >= BREAK_THRESHOLDS.light) {
                // 45+ minutes - suggest short break
                if (!smartFeatures.lastBreakReminder || (now - smartFeatures.lastBreakReminder) > 45 * 60 * 1000) {
                    suggestBreak('light', 5);
                    smartFeatures.lastBreakReminder = now;
                }
            }
        }

        function suggestBreak(type, minutes) {
            const messages = {
                light: `You've been studying for ${smartFeatures.totalStudyTimeToday} minutes! Take a ${minutes}-minute break to stay fresh. 🧘`,
                medium: `Great focus! You've studied for ${smartFeatures.totalStudyTimeToday} minutes. Time for a ${minutes}-minute break! 🚶`,
                heavy: `Impressive! ${smartFeatures.totalStudyTimeToday} minutes of study. Take a well-deserved ${minutes}-minute break! 🎉`
            };
            
            const message = messages[type] || messages.light;
            
            hapticFeedback('medium');
            showToast(message, 'info');
            
            // Send notification if enabled
            if (notificationsEnabled) {
                sendNotification('Break Time!', message);
            }
        }

        // Track study time and trigger adaptive reminders
        function updateStudyTime() {
            if (activeTimerId) {
                const todo = todos.find(t => t.id === activeTimerId);
                if (todo && !isPaused) {
                    smartFeatures.totalStudyTimeToday = Math.floor(todayStats.studied * 60);
                    checkAdaptiveReminders();
                }
            }
        }

        // Auto-hide completed todos
        function autoHideCompletedTodos() {
            if (!smartFeatures.autoHideCompleted) return;
            
            const completedCount = todos.filter(t => t.completed).length;
            if (completedCount >= 3) { // Auto-hide when 3+ completed
                // BUG FIX: Switch todo filter, not schedule blocks
                todoFilter = 'active';
                renderTodos();
            }
        }

        // Enhanced notifications with timing
        function scheduleEnhancedNotifications() {
            if (!notificationsEnabled) return;
            
            const now = new Date();
            const currentTime = now.getHours() * 60 + now.getMinutes();
            
            // BUG FIX: Get current day's schedule - use .slots not .blocks
            const dayData = scheduleData[getCurrentDayKey()];
            if (!dayData || !dayData.slots) return;
            
            dayData.slots.forEach((slot, index) => {
                // BUG FIX: Parse .time not .start/.end, and use .activity not .title
                if (!slot.time || !slot.time.includes('-')) return;
                
                const [start, end] = slot.time.split('-');
                const [startHour, startMin] = start.split(':').map(Number);
                const [endHour, endMin] = end.split(':').map(Number);
                const blockStartTime = startHour * 60 + startMin;
                const blockEndTime = endHour * 60 + endMin;
                
                // 10 minutes before
                if (smartFeatures.notificationTiming.before10min) {
                    const timeTo10min = blockStartTime - currentTime;
                    if (timeTo10min === 10) {
                        sendNotification(
                            '10 minutes until class!',
                            `${slot.activity} starts at ${start}`,
                            `notify-10min-${index}`
                        );
                        hapticFeedback('light');
                    }
                }
                
                // 5 minutes before
                if (smartFeatures.notificationTiming.before5min) {
                    const timeTo5min = blockStartTime - currentTime;
                    if (timeTo5min === 5) {
                        sendNotification(
                            '5 minutes until class!',
                            `${slot.activity} starts soon at ${start}`,
                            `notify-5min-${index}`
                        );
                        hapticFeedback('medium');
                    }
                }
                
                // Block ending soon (5 min warning)
                const timeToEnd = blockEndTime - currentTime;
                
                if (smartFeatures.notificationTiming.blockEnd && timeToEnd === 5) {
                    sendNotification(
                        'Class ending soon!',
                        `${slot.activity} ends in 5 minutes`,
                        `notify-end-${index}`
                    );
                }
            });
        }

        // Smart study session tracking
        function startStudySession() {
            if (!smartFeatures.studySessionStart) {
                smartFeatures.studySessionStart = Date.now();
            }
        }

        function endStudySession() {
            if (smartFeatures.studySessionStart) {
                const sessionDuration = (Date.now() - smartFeatures.studySessionStart) / 1000 / 60;
                if (sessionDuration >= 25) { // Minimum 25 minutes to count as session
                    const message = `Great session! You studied for ${Math.round(sessionDuration)} minutes. 🎯`;
                    showToast(message, 'success');
                    hapticFeedback('success');
                }
                smartFeatures.studySessionStart = null;
            }
        }

        // Save smart features settings
        function saveSmartFeatures() {
            localStorage.setItem('smartFeatures_v5', JSON.stringify(smartFeatures));
        }

        function loadSmartFeatures() {
            const saved = localStorage.getItem('smartFeatures_v5');
            if (saved) {
                try {
                    const savedFeatures = JSON.parse(saved);
                    smartFeatures = { ...smartFeatures, ...savedFeatures };
                } catch (e) {
                    console.error('Failed to load smart features:', e);
                }
            }
        }

        // Check every minute for enhanced notifications and adaptive reminders
        function startSmartFeaturesLoop() {
            // Initial check
            updateStudyTime();
            scheduleEnhancedNotifications();
            
            // Check every minute
            setInterval(() => {
                scheduleEnhancedNotifications();
                updateStudyTime();
            }, 60000); // Every minute
        }

        // ==================== ACCESSIBILITY FEATURES (PART 11) ====================
        
        // Screen reader announcements
        function announceToScreenReader(message, priority = 'polite') {
            const element = priority === 'assertive' 
                ? document.getElementById('sr-alerts')
                : document.getElementById('sr-announcements');
            
            if (element) {
                element.textContent = message;
                
                // Clear after announcement
                setTimeout(() => {
                    element.textContent = '';
                }, 1000);
            }
        }



        // High contrast mode toggle
        function toggleHighContrast(enabled) {
            accessibilitySettings.highContrastMode = enabled;
            
            if (enabled) {
                document.body.classList.add('high-contrast');
                announceToScreenReader('High contrast mode enabled');
            } else {
                document.body.classList.remove('high-contrast');
                announceToScreenReader('High contrast mode disabled');
            }
            
            saveAccessibilitySettings();
            showToast(enabled ? 'High contrast enabled' : 'High contrast disabled', 'success');
        }

        // Reduce motion toggle
        function toggleReduceMotion(enabled) {
            accessibilitySettings.reduceMotion = enabled;
            
            const root = document.documentElement;
            if (enabled) {
                root.style.setProperty('--duration-fast', '0.01ms');
                root.style.setProperty('--duration-normal', '0.01ms');
                root.style.setProperty('--duration-slow', '0.01ms');
                announceToScreenReader('Animations reduced');
            } else {
                root.style.setProperty('--duration-fast', '150ms');
                root.style.setProperty('--duration-normal', '250ms');
                root.style.setProperty('--duration-slow', '350ms');
                announceToScreenReader('Animations enabled');
            }
            
            saveAccessibilitySettings();
            showToast(enabled ? 'Reduced motion enabled' : 'Reduced motion disabled', 'success');
        }

        // Enhanced keyboard navigation
        function initAccessibilityKeyboardNavigation() {
            // Add keyboard hints to focus elements
            if (accessibilitySettings.keyboardNavigationHints) {
                document.querySelectorAll('button, a, input, select').forEach(el => {
                    el.addEventListener('focus', function() {
                        if (this.getAttribute('aria-label')) {
                            announceToScreenReader(this.getAttribute('aria-label'));
                        }
                    });
                });
            }
        }

        // Save accessibility settings
        function saveAccessibilitySettings() {
            localStorage.setItem('accessibilitySettings_v5', JSON.stringify(accessibilitySettings));
        }

        // Load accessibility settings
        function loadAccessibilitySettings() {
            const saved = localStorage.getItem('accessibilitySettings_v5');
            if (saved) {
                try {
                    const savedSettings = JSON.parse(saved);
                    accessibilitySettings = { ...accessibilitySettings, ...savedSettings };
                    
                    // Apply saved settings
                    if (accessibilitySettings.highContrastMode) {
                        document.body.classList.add('high-contrast');
                    }
                    
                    if (accessibilitySettings.reduceMotion) {
                        const root = document.documentElement;
                        root.style.setProperty('--duration-fast', '0.01ms');
                        root.style.setProperty('--duration-normal', '0.01ms');
                        root.style.setProperty('--duration-slow', '0.01ms');
                    }
                } catch (e) {
                    console.error('Failed to load accessibility settings:', e);
                }
            }
        }

        // Detect system preferences
        function detectSystemAccessibilityPreferences() {
            // Detect high contrast preference
            if (window.matchMedia('(prefers-contrast: high)').matches) {
                accessibilitySettings.highContrastMode = true;
                document.body.classList.add('high-contrast');
            }
            
            // Detect reduced motion preference
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                accessibilitySettings.reduceMotion = true;
                toggleReduceMotion(true);
            }
            
            // Listen for changes
            window.matchMedia('(prefers-contrast: high)').addEventListener('change', e => {
                if (e.matches) {
                    toggleHighContrast(true);
                }
            });
            
            window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', e => {
                if (e.matches) {
                    toggleReduceMotion(true);
                }
            });
        }

        // ==================== SETTINGS FUNCTIONS ====================
        
        let settings = {
            dailyGoal: 8,
            weeklyGoal: 56,
            pomodoroDuration: 45,
            breakDuration: 10,
            defaultBuffer: '',
            weekStart: 'monday',
            autoHideCompleted: false,
            showTimeRemaining: true,
            notifyBlockStart: true,
            notifyBreaks: true,
            notifySounds: false,
            reminderBefore: 5,
            themeMode: 'dark',
            accentColor: 'blue',
            fontSize: 'medium',
            reducedMotion: false
        };

        function initializeSettings() {
            loadSettings();

        // Highlight today's day column in daily goal grid
        document.addEventListener('DOMContentLoaded', function() {
            setTimeout(function() {
                var today = new Date().getDay(); // 0=Sun
                var el = document.getElementById('dailyGoal_' + today);
                if (el) {
                    el.style.borderColor = 'var(--accent-color, #4f8ef7)';
                    el.style.boxShadow = '0 0 0 2px rgba(79,142,247,0.25)';
                    var label = el.previousElementSibling;
                    if (label) { label.style.color = 'var(--accent-color, #4f8ef7)'; label.style.fontWeight = '700'; }
                }
            }, 500);
        });
            // Apply only. The default path re-reads every settings field and saves it
            // back — re-running notification setup and a dashboard re-render, writing
            // settings_v4 (which sync then uploads) and popping "Settings saved" and
            // "Theme applied" toasts on every single open.
            applyTheme({ skipSave: true, silent: true });
        }

        // ── Local date helper — avoids UTC timezone shift ──
        function localDate(d) {
            const dt = d || new Date();
            return dt.getFullYear() + '-' + String(dt.getMonth()+1).padStart(2,'0') + '-' + String(dt.getDate()).padStart(2,'0');
        }

        function loadSettings() {
            const saved = localStorage.getItem('settings_v4');
            if (saved) {
                try {
                    settings = { ...settings, ...JSON.parse(saved) };
                    // Back-compat: if no dailyGoalByDay, seed from old dailyGoal
                    if (!settings.dailyGoalByDay) {
                        const g = settings.dailyGoal || 8;
                        settings.dailyGoalByDay = { 0:4, 1:g, 2:g, 3:g, 4:g, 5:g, 6:6 };
                    }
                    updateSettingsUI();
                } catch (e) {
                    console.error('Failed to load settings:', e);
                }
            } else {
                // First run defaults
                settings.dailyGoalByDay = { 0:4, 1:8, 2:8, 3:8, 4:8, 5:8, 6:6 };
            }
            // Apply all dead settings on load
            setTimeout(function() {
                if (typeof applyTimerSettings === 'function') applyTimerSettings();
                if (typeof renderDayNav === 'function') renderDayNav();
            }, 0);
            // Re-render everything now that settings are guaranteed loaded
            window._v8SettingsReady = true;
            setTimeout(function() {
                if (typeof v8Render === 'function') v8Render();
                else if (typeof v8RenderProgress === 'function') v8RenderProgress();
            }, 0);
        }

        function updateSettingsUI() {
            // Update all input fields with saved settings
            const fields = [
                'weeklyGoal', 'pomodoroDuration', 'breakDuration',
                'defaultBuffer', 'weekStart', 'reminderBefore', 'themeMode',
                'accentColor', 'fontSize'
            ];
            
            fields.forEach(field => {
                const el = document.getElementById(field);
                if (el && settings[field] !== undefined) {
                    el.value = settings[field];
                }
            });

            // Populate per-day goal inputs (0=Sun, 1=Mon ... 6=Sat)
            const byDay = settings.dailyGoalByDay || { 0:4, 1:8, 2:8, 3:8, 4:8, 5:8, 6:6 };
            [0,1,2,3,4,5,6].forEach(d => {
                const el = document.getElementById('dailyGoal_' + d);
                if (el) el.value = byDay[d] !== undefined ? byDay[d] : 8;
            });
            // Keep hidden #dailyGoal in sync with today's value
            const todayHidden = document.getElementById('dailyGoal');
            if (todayHidden) todayHidden.value = getTodayGoal();

            // Update checkboxes
            const checkboxes = [
                'autoHideCompleted', 'showTimeRemaining', 'notifyBlockStart',
                'notifyBreaks', 'notifySounds', 'reducedMotion'
            ];
            
            checkboxes.forEach(field => {
                const el = document.getElementById(field);
                if (el && settings[field] !== undefined) {
                    el.checked = settings[field];
                }
            });
        }

        // Returns the study goal (hours) for a given day-of-week (0=Sun...6=Sat)
        // Pass optional byDay object to use during save (before settings object is updated)
        function getTodayGoal(byDay, dayOfWeek) {
            const d = dayOfWeek !== undefined ? dayOfWeek : new Date().getDay();
            const map = byDay || settings.dailyGoalByDay || { 0:4, 1:8, 2:8, 3:8, 4:8, 5:8, 6:6 };
            const perDay = parseFloat(map[d]);
            const goal = (perDay > 0) ? perDay : (parseFloat(settings.dailyGoal) > 0 ? parseFloat(settings.dailyGoal) : 8);
            return goal;
        }

        // ==================== LAYOUT MANAGER ====================
        const SECTION_DEFS = [
            { id: 'scheduleSection',   key: 'schedule',   icon: '📅', name: 'Schedule' },
            { id: 'todosSection',      key: 'todos',      icon: '✅', name: 'Tasks & Focus Timer' },
            { id: 'lobdellSection',    key: 'lobdell',    icon: '⏱️', name: 'Lobdell Timer (standalone)' },
            { id: 'attendanceSection', key: 'attendance', icon: '📋', name: 'Attendance' },
            { id: 'analyticsSection',  key: 'analytics',  icon: '📊', name: 'Analytics' },
            { id: 'examSection',       key: 'exam',       icon: '📆', name: 'Exam Countdown' },
        ];

        function getLayoutState() {
            try {
                const saved = localStorage.getItem('sectionLayout_v1');
                if (saved) return JSON.parse(saved);
            } catch(e) {}
            return { order: SECTION_DEFS.map(s => s.key), hidden: [] };
        }

        function saveLayoutState(state) {
            localStorage.setItem('sectionLayout_v1', JSON.stringify(state));
        }

        function applyLayoutState() {
            const state = getLayoutState();
            // Show/hide
            SECTION_DEFS.forEach(def => {
                const el = document.getElementById(def.id);
                if (!el) return;
                el.style.display = state.hidden.includes(def.key) ? 'none' : '';
            });
            // Reorder — insert sections in order, but keep everything BEFORE the
            // settings section (which is always last and not reorderable).
            // We use settingsSection as the fixed anchor: insertBefore(el, settingsSection).
            const settingsEl = document.getElementById('settingsSection');
            if (!settingsEl) return;
            const parent = settingsEl.parentElement;
            // Walk in desired order, inserting each before settingsSection
            state.order.forEach(key => {
                const def = SECTION_DEFS.find(d => d.key === key);
                if (!def) return;
                const el = document.getElementById(def.id);
                if (el) parent.insertBefore(el, settingsEl);
            });
            // ── NAV BAR: reorder + show/hide ──
            const bottomNav = document.getElementById('bottomNav');
            if (bottomNav) {
                // Fixed anchors that never move
                const navLogo    = bottomNav.querySelector('.nav-logo');
                const navHome    = bottomNav.querySelector('.nav-item[data-section="dashboard"]');
                const navSettings = bottomNav.querySelector('.nav-item[data-section="settings"]');

                // Reorder reorderable nav items in desired order
                state.order.forEach(key => {
                    const def = SECTION_DEFS.find(d => d.key === key);
                    if (!def) return;
                    const navItem = bottomNav.querySelector(`.nav-item[data-section="${def.key}"]`);
                    if (!navItem) return;
                    // Insert before settings (keeping settings last)
                    if (navSettings) {
                        bottomNav.insertBefore(navItem, navSettings);
                    } else {
                        bottomNav.appendChild(navItem);
                    }
                });

                // Show/hide nav items
                SECTION_DEFS.forEach(def => {
                    const navItem = bottomNav.querySelector(`.nav-item[data-section="${def.key}"]`);
                    if (!navItem) return;
                    navItem.style.display = state.hidden.includes(def.key) ? 'none' : '';
                });
            }

            // ── QUICK-NAV GRID: reorder + show/hide ──
            const quickNavGrid = document.querySelector('.quick-nav-grid');
            if (quickNavGrid) {
                // Find the settings button (always stays last)
                const settingsBtn = Array.from(quickNavGrid.querySelectorAll('.quick-nav-btn'))
                    .find(b => (b.getAttribute('onclick') || '').includes('settingsSection'));

                // Reorder in desired section order
                state.order.forEach(key => {
                    const def = SECTION_DEFS.find(d => d.key === key);
                    if (!def) return;
                    const btn = Array.from(quickNavGrid.querySelectorAll('.quick-nav-btn'))
                        .find(b => (b.getAttribute('onclick') || '').includes(def.id));
                    if (!btn) return;
                    if (settingsBtn) {
                        quickNavGrid.insertBefore(btn, settingsBtn);
                    } else {
                        quickNavGrid.appendChild(btn);
                    }
                });

                // Show/hide quick-nav buttons
                quickNavGrid.querySelectorAll('.quick-nav-btn').forEach(btn => {
                    const onclick = btn.getAttribute('onclick') || '';
                    const match = onclick.match(/scrollToSection\('(\w+)'\)/);
                    if (!match) return;
                    const sectionId = match[1];
                    const def = SECTION_DEFS.find(d => d.id === sectionId);
                    if (!def) return;
                    btn.style.display = state.hidden.includes(def.key) ? 'none' : '';
                });
            }

            // ── [data-jumpto] elements (future-proof) ──
            document.querySelectorAll('[data-jumpto]').forEach(el => {
                const key = el.dataset.jumpto;
                if (!key) return;
                el.style.display = state.hidden.includes(key) ? 'none' : '';
            });
        }

        function renderSectionLayoutManager() {
            const container = document.getElementById('sectionLayoutList');
            if (!container) return;
            const state = getLayoutState();
            const ordered = state.order
                .map(key => SECTION_DEFS.find(d => d.key === key))
                .filter(Boolean)
                .concat(SECTION_DEFS.filter(d => !state.order.includes(d.key)));
            container.innerHTML = '';
            ordered.forEach(def => {
                const isHidden = state.hidden.includes(def.key);
                const item = document.createElement('div');
                item.className = 'section-layout-item';
                item.dataset.key = def.key;
                item.draggable = true;
                item.innerHTML = `
                    <span class="section-layout-drag-handle">⠿</span>
                    <span class="section-layout-icon">${def.icon}</span>
                    <span class="section-layout-name">${def.name}</span>
                    <div class="section-layout-toggle ${isHidden ? '' : 'on'}"
                         onclick="toggleSectionVisibility('${def.key}', this)"
                         title="${isHidden ? 'Show' : 'Hide'} section"></div>
                `;
                item.addEventListener('dragstart', e => {
                    e.dataTransfer.setData('text/plain', def.key);
                    item.classList.add('dragging');
                });
                item.addEventListener('dragend', () => item.classList.remove('dragging'));
                item.addEventListener('dragover', e => {
                    e.preventDefault();
                    document.querySelectorAll('.section-layout-item').forEach(i => i.classList.remove('drag-over'));
                    item.classList.add('drag-over');
                });
                item.addEventListener('dragleave', () => item.classList.remove('drag-over'));
                item.addEventListener('drop', e => {
                    e.preventDefault();
                    item.classList.remove('drag-over');
                    const fromKey = e.dataTransfer.getData('text/plain');
                    if (fromKey === def.key) return;
                    const st = getLayoutState();
                    let fi = st.order.indexOf(fromKey);
                    let ti = st.order.indexOf(def.key);
                    if (fi === -1) { st.order.push(fromKey); fi = st.order.length - 1; }
                    if (ti === -1) { st.order.push(def.key); ti = st.order.length - 1; }
                    st.order.splice(fi, 1);
                    st.order.splice(ti, 0, fromKey);
                    saveLayoutState(st);
                    applyLayoutState();
                    renderSectionLayoutManager();
                    showToast('Section order updated', 'success');
                });
                container.appendChild(item);
            });
        }

        function toggleSectionVisibility(key, toggleEl) {
            const state = getLayoutState();
            const idx = state.hidden.indexOf(key);
            if (idx === -1) { state.hidden.push(key); toggleEl.classList.remove('on'); }
            else { state.hidden.splice(idx, 1); toggleEl.classList.add('on'); }
            saveLayoutState(state);
            applyLayoutState();
            showToast(idx === -1 ? 'Section hidden' : 'Section shown', 'info');
        }

        function updateLobdellContext() {
            const subj = document.getElementById('activeTimerSubject');
            const task = document.getElementById('activeTimerTask');
            const lobdellSec = document.getElementById('lobdellSection');
            if (!lobdellSec) return;
            const subtitle = lobdellSec.querySelector('.section-subtitle');
            if (!subtitle) return;
            const subText = subj ? subj.textContent.trim() : '';
            const taskText = task ? task.textContent.trim() : '';
            if (subText) {
                subtitle.innerHTML = `⏱️ 47-min method &nbsp;·&nbsp; <span style="color:var(--accent-primary);font-weight:600;">Studying: ${subText}</span>${taskText ? ' — ' + taskText : ''}`;
                const navItem = document.querySelector('.nav-item[data-section="lobdell"]');
                if (navItem && !navItem.querySelector('.lobdell-active-dot')) {
                    const dot = document.createElement('span');
                    dot.className = 'lobdell-active-dot';
                    dot.style.cssText = 'position:absolute;top:2px;right:8px;width:8px;height:8px;background:var(--status-success);border-radius:50%;border:2px solid var(--bg-primary);box-shadow:0 0 6px rgba(52,211,153,0.5);';
                    navItem.appendChild(dot);
                }
            } else {
                subtitle.textContent = '47-minute study method (30 session, 12 process, 5 break)';
                const navItem = document.querySelector('.nav-item[data-section="lobdell"]');
                const dot = navItem && navItem.querySelector('.lobdell-active-dot');
                if (dot) dot.remove();
            }
        }
        // ==================== END LAYOUT MANAGER ====================

        function saveSettings() {
            const invalid=[...document.querySelectorAll('#settingsSection input[type=number]:not(#subjectsEditor *)')].find(el=>!el.value||!el.validity.valid);
            if(invalid){showToast('Enter a number within the indicated range.','error');invalid.focus();invalid.reportValidity();return}
            // Save old daily goal to check if it changed
            const oldDailyGoal = settings.dailyGoal;
                        
            // Read all values from UI
            // Read per-day goals
            const dailyGoalByDay = {};
            [0,1,2,3,4,5,6].forEach(d => {
                const el = document.getElementById('dailyGoal_' + d);
                dailyGoalByDay[d] = el ? (parseFloat(el.value) || 8) : 8;
            });
            const nextSettings = {
                ...settings,
                dailyGoalByDay,
                dailyGoal: getTodayGoal(dailyGoalByDay), // keep dailyGoal as today's value for back-compat
                weeklyGoal: parseFloat(document.getElementById('weeklyGoal').value),
                pomodoroDuration: parseInt(document.getElementById('pomodoroDuration').value),
                breakDuration: parseInt(document.getElementById('breakDuration').value),
                defaultBuffer: document.getElementById('defaultBuffer').value,
                weekStart: document.getElementById('weekStart').value,
                autoHideCompleted: document.getElementById('autoHideCompleted').checked,
                showTimeRemaining: document.getElementById('showTimeRemaining').checked,
                notifyBlockStart: document.getElementById('notifyBlockStart').checked,
                notifyBreaks: document.getElementById('notifyBreaks').checked,
                notifySounds: document.getElementById('notifySounds').checked,
                reminderBefore: parseInt(document.getElementById('reminderBefore').value),
                themeMode: document.getElementById('themeMode').value,
                accentColor: document.getElementById('accentColor').value,
                fontSize: document.getElementById('fontSize').value,
                reducedMotion: document.getElementById('reducedMotion').checked
            };

            const settingsChanged = Object.keys(nextSettings).some(key => {
                const nextValue = nextSettings[key];
                const prevValue = settings[key];
                if (Number.isNaN(nextValue) && Number.isNaN(prevValue)) {
                    return false;
                }
                return nextValue !== prevValue;
            });

            settings = nextSettings;

            localStorage.setItem('settings_v4', JSON.stringify(settings));
            initializeNotifications();

            // If daily goal changed, recalculate streak with new goal
            if (oldDailyGoal !== settings.dailyGoal) {
                calculateStreakOnLoad(); // Recalculate streak based on new daily goal
                updateTopStats(); // Update dashboard display
                renderMilestones(); // Update milestone progress
                if (settingsChanged) {
                    showToast('Settings saved - Streak recalculated based on new daily goal', 'success');
                }
            } else if (settingsChanged) {
                showToast('Settings saved successfully', 'success');
            }
            // Always update dashboard cards immediately — no refresh needed
            if (typeof window.v8RenderProgress === 'function') window.v8RenderProgress();
            // Apply timer durations from settings
            if (typeof applyTimerSettings === 'function') applyTimerSettings();
            // Apply autoHideCompleted
            if (typeof hideCompleted !== 'undefined') {
                hideCompleted = settings.autoHideCompleted || false;
                const btn = document.getElementById('toggleCompletedBtn');
                if (btn) btn.textContent = hideCompleted ? 'Show All' : 'Hide Completed';
                if (typeof renderSchedule === 'function') renderSchedule();
            }
            // Re-render day nav for weekStart change
            if (typeof renderDayNav === 'function') renderDayNav();
        }

        // Smart Features Toggle Functions (Part 10)
        function toggleSmartFeature(feature, enabled) {
            smartFeatures[feature] = enabled;
            saveSmartFeatures();
            
            const messages = {
                adaptiveReminders: enabled ? 'Adaptive break reminders enabled' : 'Adaptive break reminders disabled',
                autoHideCompleted: enabled ? 'Auto-hide completed todos enabled' : 'Auto-hide disabled',
                breakReminders: enabled ? 'Enhanced notifications enabled' : 'Enhanced notifications disabled'
            };
            
            showToast(messages[feature] || 'Setting updated', 'success');
        }

        function toggleHaptics(enabled) {
            hapticsEnabled = enabled;
            localStorage.setItem('hapticsEnabled', enabled);
            showToast(enabled ? 'Haptic feedback enabled' : 'Haptic feedback disabled', 'success');
            
            if (enabled) {
                hapticFeedback('medium');
            }
        }

        function applyTheme(options = {}) {
            if(!options.skipSave)window.chooseMode?.(document.getElementById('themeMode').value);
            const { skipSave = false, silent = false } = options;
            const root = document.documentElement;
            
            // Save settings first
            if (!skipSave && document.getElementById('themeMode')) {
                saveSettings();
            }

            // Apply accent color
            const accentColors = {
                blue: '#5b8def',
                green: '#6bbf59',
                purple: '#a78bfa',
                orange: '#fb923c',
                pink: '#f472b6'
            };
            
            if (settings.accentColor && accentColors[settings.accentColor]) {
                root.style.setProperty('--accent-primary', accentColors[settings.accentColor]);
            }

            // Apply font size
            const fontSizes = {
                small: '14px',
                medium: '16px',
                large: '18px'
            };
            
            if(!skipSave) localStorage.setItem('fontSize',settings.fontSize==='medium'?'normal':settings.fontSize);
            if (settings.fontSize && fontSizes[settings.fontSize]) {
                root.style.fontSize = fontSizes[settings.fontSize];
            }

            // Apply reduced motion
            if (settings.reducedMotion) {
                root.style.setProperty('--duration-fast', '0ms');
                root.style.setProperty('--duration-normal', '0ms');
                root.style.setProperty('--duration-slow', '0ms');
            } else {
                root.style.setProperty('--duration-fast', '150ms');
                root.style.setProperty('--duration-normal', '300ms');
                root.style.setProperty('--duration-slow', '500ms');
            }

            if (!silent) {
                showToast('Theme applied successfully', 'success');
            }
        }

        function resetSettings() {
            if (confirm('Reset all settings to default values?')) {
                settings = {
                    dailyGoal: 8,
                    weeklyGoal: 56,
                    pomodoroDuration: 45,
                    breakDuration: 10,
                    defaultBuffer: '',
                    weekStart: 'monday',
                    autoHideCompleted: false,
                    showTimeRemaining: true,
                    notifyBlockStart: true,
                    notifyBreaks: true,
                    notifySounds: false,
                    reminderBefore: 5,
                    themeMode: 'dark',
                    accentColor: 'blue',
                    fontSize: 'medium',
                    reducedMotion: false
                };
                localStorage.setItem('settings_v4', JSON.stringify(settings));
                updateSettingsUI();
                applyTheme();
                showToast('Settings reset to defaults', 'success');
            }
        }

        function exportData() { window.studyExportData(); }
        function importData() { window.studyImportData(); }
        function clearAllData() { window.studyClearAllData(); }

        // ============================================
        // ATTENDANCE TRACKER FUNCTIONS
        // ============================================

        let attendanceState = {
            subjects: []
        };
        
        let lastAttendanceAction = null; // Track last action for undo

        function loadAttendanceState() {
            const saved = localStorage.getItem('attendanceState_v1');
            if (saved) {
                try {
                    attendanceState = JSON.parse(saved);
                    // Migrate old subjects to have history arrays
                    attendanceState.subjects = attendanceState.subjects.map(subject => ({
                        ...subject,
                        history: subject.history || []
                    }));
                } catch (e) {
                    console.error('Failed to load attendance state:', e);
                }
            }
            if (!attendanceState.timetable) attendanceState.timetable = {};
            if (!attendanceState.dayLog) attendanceState.dayLog = {};


            renderTrackedSubjects();
            renderAttendanceCheckIn();
        }

        function saveAttendanceState() {
            localStorage.setItem('attendanceState_v1', JSON.stringify(attendanceState));
        }

        function updateAttendancePreview() {
            const present = document.getElementById('presentCount').valueAsNumber;
            const total = document.getElementById('totalCount').valueAsNumber;
            const goal = document.getElementById('goalPercent').valueAsNumber;
            const preview = document.getElementById('attendancePreview');
            const valid = Number.isSafeInteger(present) && Number.isSafeInteger(total) &&
                present >= 0 && total >= present && Number.isFinite(goal) && goal >= 0 && goal <= 100;
            preview.textContent = !valid ? 'Enter whole class counts and a goal from 0 to 100%. Attended cannot exceed held.'
                : total === 0 ? 'No classes yet. Your attendance will update as you check in.'
                : `${(100 * present / total).toFixed(1)}% attendance · ${100 * present / total >= goal ? 'at or above' : 'below'} your ${goal}% goal`;
            preview.classList.toggle('invalid', !valid);
            return valid;
        }
        
        function undoLastAttendance(subjectId = null) {
            // If subjectId is provided, undo last action for that specific subject
            // Otherwise, undo the global last action
            
            if (subjectId !== null) {
                // Per-subject undo
                const subject = attendanceState.subjects.find(s => s.id === subjectId);
                if (!subject || !subject.history || subject.history.length === 0) {
                    showToast('No action to undo for this subject', 'info');
                    return;
                }
                
                // Get the last action from history
                const lastAction = subject.history[subject.history.length - 1];
                
                // A class that was turned from absent into DL: Undo puts the absence back —
                // it must not drop the class from the total.
                if (lastAction.type === 'duty' && lastAction.was && lastAction.changedAt) {
                    const at = subject.history.length - 1;
                    attReclassify(subject, at, lastAction.was);
                    const back = subject.history[at];
                    delete back.was; delete back.changedAt;
                    ttSyncDayLog(subject, back, 'duty', lastAction.was);
                    saveAttendanceState(); renderTrackedSubjects(); renderAttendanceCheckIn();
                    showToast('Duty leave changed back to absent ↩️', 'success');
                    return;
                }

                // Revert the action
                if (lastAction.type === 'present') {
                    subject.present--;
                    subject.total--;
                    subject.currentPresent--;
                    subject.currentTotal--;
                } else if (lastAction.type === 'duty') {
                    // Duty adds to the total (class was held), so undo removes it again
                    subject.total--;
                    subject.currentTotal--;
                } else if (lastAction.type === 'absent') {
                    subject.total--;
                    subject.currentTotal--;
                }
                
                // It used up an upcoming class when it was marked — give that back
                if (attUsedUpcoming(subject, lastAction)) subject.futureTotal = (subject.futureTotal || 0) + 1;
                
                // Remove the action from history
                subject.history.pop();
                if (lastAttendanceAction && lastAttendanceAction.subjectId === subjectId) {
                    lastAttendanceAction = null;      // the one-step global undo no longer matches
                    disableAllUndoButtons();
                }
                
                saveAttendanceState();
                renderTrackedSubjects();
                showToast(`Undone: ${lastAction.type} ↩️`, 'success');
                return;
            }
            
            // Global undo (fallback to old behavior)
            if (!lastAttendanceAction) {
                showToast('No action to undo', 'info');
                return;
            }
            
            const subject = attendanceState.subjects.find(s => s.id === lastAttendanceAction.subjectId);
            if (!subject) {
                lastAttendanceAction = null;
                disableAllUndoButtons();
                return;
            }
            
            // Restore previous state
            subject.present = lastAttendanceAction.previousPresent;
            subject.total = lastAttendanceAction.previousTotal;
            subject.currentPresent = lastAttendanceAction.previousCurrentPresent;
            subject.currentTotal = lastAttendanceAction.previousCurrentTotal;
            subject.futureTotal = lastAttendanceAction.previousFutureTotal;
            
            // Remove last history entry
            if (subject.history && subject.history.length > 0) {
                subject.history.pop();
            }
            
            saveAttendanceState();
            renderTrackedSubjects();
            lastAttendanceAction = null;
            disableAllUndoButtons();
            
            showToast('Action undone ↩️', 'success');
        }
        
        // Helper function to disable all undo buttons (kept for backward compatibility with global undo)
        function disableAllUndoButtons() {
            // Disable header undo button
            const headerUndoBtn = document.getElementById('undoAttendanceBtn');
            if (headerUndoBtn) {
                headerUndoBtn.disabled = true;
                headerUndoBtn.style.opacity = '0.5';
                headerUndoBtn.style.cursor = 'not-allowed';
                headerUndoBtn.style.color = '#8b7f5f';
                headerUndoBtn.title = 'Undo last action (disabled until you mark present/absent)';
            }
        }
        
        // Helper function to enable all undo buttons (kept for backward compatibility with global undo)
        function enableAllUndoButtons() {
            // Enable header undo button
            const headerUndoBtn = document.getElementById('undoAttendanceBtn');
            if (headerUndoBtn) {
                headerUndoBtn.disabled = false;
                headerUndoBtn.style.opacity = '1';
                headerUndoBtn.style.cursor = 'pointer';
                headerUndoBtn.style.color = '#e8c76d';
                headerUndoBtn.title = 'Undo last action';
            }
        }

        function trackSubject() {
            const subjectName = document.getElementById('subjectName').value.trim();
            if (!updateAttendancePreview()) {
                showToast('Check the attendance counts and goal', 'error');
                return;
            }
            const present = document.getElementById('presentCount').valueAsNumber;
            const total = document.getElementById('totalCount').valueAsNumber;
            const goal = document.getElementById('goalPercent').valueAsNumber;

            if (!subjectName) {
                showToast('Please enter a subject name', 'error');
                return;
            }

            if (total < present) {
                showToast('Total classes cannot be less than present classes', 'error');
                return;
            }

            // Check if subject already exists
            const existingIndex = attendanceState.subjects.findIndex(
                s => s.name.toLowerCase() === subjectName.toLowerCase()
            );

            if (existingIndex !== -1) {
                showToast('Subject already exists. Use the update buttons to modify attendance.', 'info');
                return;
            }

            // Add new subject with new structure
            const newSubject = {
                id: Date.now(),
                name: subjectName,
                present: present,
                total: total,
                goal: goal,
                currentPresent: present,  // Classes attended so far
                currentTotal: total,      // Classes held so far
                futureTotal: 0,           // Future classes planned
                history: []
            };

            attendanceState.subjects.push(newSubject);
            saveAttendanceState();
            renderTrackedSubjects();

            // Clear inputs
            document.getElementById('subjectName').value = '';
            document.getElementById('presentCount').value = '0';
            document.getElementById('totalCount').value = '0';
            document.getElementById('goalPercent').value = '85';

            updateAttendancePreview();
            renderAttendanceCheckIn();
            showToast(`Tracking ${subjectName}`, 'success');
        }

        // ==================== WEEKLY TIMETABLE + DAILY CHECK-IN ====================
        // Set the timetable once; after that a day is two clicks. "Attended everything"
        // marks the whole day; otherwise you tick only the ones you missed. Extra classes
        // and duty leave still go through the normal per-subject buttons.
        const TT_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        let ttDraft = null;   // in-progress per-class choices before you confirm
        let ttEditOpen = false;
        let ttCheckInDate = null;   // localDate string of the day being checked in; null = today

        // The day the check-in card is currently showing — lets you page back to a
        // day you forgot to mark instead of only ever seeing "today".
        function ttCheckInDateObj() {
            const key = ttCheckInDate || localDate(new Date());
            const [y, m, d] = key.split('-').map(Number);
            return new Date(y, m - 1, d);
        }

        function ttShiftCheckInDate(deltaDays) {
            const dt = ttCheckInDateObj();
            dt.setDate(dt.getDate() + deltaDays);
            const newKey = localDate(dt);
            if (newKey > localDate(new Date())) return; // no marking the future
            ttCheckInDate = newKey;
            ttDraft = null; ttEditRecIdx = null;
            renderAttendanceCheckIn();
        }

        function ttJumpToToday() {
            ttCheckInDate = null;
            ttDraft = null; ttEditRecIdx = null;
            renderAttendanceCheckIn();
        }

        // Entries are either a bare subject id (added by hand) or {id, time, kind, room}
        function ttEntryId(e) { return (e && typeof e === 'object') ? e.id : e; }

        function ttGet() {
            if (!attendanceState.timetable) attendanceState.timetable = {};
            if (!attendanceState.dayLog) attendanceState.dayLog = {};
            if (!attendanceState.makeups) attendanceState.makeups = {};
            return attendanceState.timetable;
        }

        // ---- Make-up classes ----
        // A one-off class on one date (a teacher put an extra class, a missed one made up).
        // It lives beside the weekly timetable, never in it, so it doesn't repeat. Its slot
        // is a number of its own that never collides with a weekly slot and never shifts
        // when another make-up is removed.
        const TT_MAKEUP_SLOT0 = 100000;
        function ttMakeupsOn(key) {
            ttGet();
            return ((attendanceState.makeups || {})[key] || []).map(e => {
                const subj = attendanceState.subjects.find(x => x.id === e.id);
                if (!subj) return null;
                return { subjectId: e.id, name: subj.name, slot: e.slot, time: e.time || '', kind: e.kind || '',
                         room: e.room || '', makeup: true };
            }).filter(Boolean);
        }
        // Everything on one date: the weekly classes for that weekday plus that date's make-ups
        function ttClassesOn(key) {
            const [y, m, d] = key.split('-').map(Number);
            const all = ttClassesFor(new Date(y, m - 1, d).getDay()).concat(ttMakeupsOn(key));
            if (all.some(c => c.makeup) && all.every(c => c.time)) all.sort((a, b) => a.time < b.time ? -1 : a.time > b.time ? 1 : 0);
            return all;
        }
        function ttMakeupMarked(key, slot) {
            const e = attendanceState.dayLog && attendanceState.dayLog[key];
            return !!(e && e.classes.some(r => r.slot === slot));
        }
        function ttMakeupClose() { const m = document.getElementById('ttMakeupModal'); if (m) m.remove(); }
        function ttOpenMakeup() {
            ttGet();
            if (!attendanceState.subjects.length) { showToast('Track a subject first', 'info'); return; }
            ttMakeupClose();
            const key = ttCheckInDate || localDate(new Date());
            const opts = attendanceState.subjects.map(x => `<option value="${x.id}">${(x.name || '').split(':')[0]}</option>`).join('');
            const fld = 'width:100%;box-sizing:border-box;background:var(--surface-secondary);border:1px solid var(--border-subtle);color:var(--text-primary);border-radius:8px;padding:8px 10px;font-size:14px;font-family:inherit;';
            const lab = 'display:block;font-size:11px;font-weight:600;color:var(--text-tertiary);margin:10px 0 4px;';
            const m = document.createElement('div');
            m.id = 'ttMakeupModal';
            m.className = 'auth-modal active';
            m.innerHTML = `<div class="auth-modal-content" style="max-width:400px;">
                <h3 style="margin-bottom:2px;">➕ Make-up class</h3>
                <p style="color:var(--text-secondary);font-size:12.5px;">One class on one day — it doesn't repeat every week.</p>
                <label style="${lab}">Subject</label>
                <select id="mkSubject" style="${fld}">${opts}</select>
                <label style="${lab}">Date</label>
                <input id="mkDate" type="date" value="${key}" style="${fld}">
                <div style="display:flex;gap:8px;">
                    <div style="flex:1;"><label style="${lab}">Time</label><input id="mkTime" type="time" style="${fld}"></div>
                    <div style="flex:1;"><label style="${lab}">Type</label>
                        <select id="mkKind" style="${fld}"><option value="L">Lecture</option><option value="P">Practical</option><option value="T">Tutorial</option><option value="">Other</option></select></div>
                </div>
                <label style="${lab}">Room</label>
                <input id="mkRoom" type="text" placeholder="e.g. 26-307" style="${fld}">
                <div style="display:flex;gap:8px;margin-top:16px;">
                    <button type="button" class="btn btn-primary" style="flex:1;" onclick="ttSaveMakeup()">Add class</button>
                    <button type="button" class="btn btn-secondary" style="flex:1;" onclick="ttMakeupClose()">Cancel</button>
                </div>
            </div>`;
            m.addEventListener('click', e => { if (e.target === m) ttMakeupClose(); });
            document.body.appendChild(m);
        }
        function ttSaveMakeup() {
            const g = id => document.getElementById(id);
            const id = Number(g('mkSubject').value), date = g('mkDate').value;
            if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(date)) { showToast('Pick a subject and a date', 'warning'); return; }
            ttGet();
            attendanceState.makeupSeq = Math.max(attendanceState.makeupSeq || 0, 0) + 1;
            const entry = { id, slot: TT_MAKEUP_SLOT0 + attendanceState.makeupSeq, time: g('mkTime').value || '',
                            kind: g('mkKind').value || '', room: g('mkRoom').value.trim() };
            (attendanceState.makeups[date] = attendanceState.makeups[date] || []).push(entry);
            saveAttendanceState();
            ttMakeupClose();
            ttCheckInDate = date > localDate(new Date()) ? ttCheckInDate : (date === localDate(new Date()) ? null : date);
            ttDraft = null; ttEditRecIdx = null;
            renderAttendanceCheckIn();
            const subj = attendanceState.subjects.find(x => x.id === id);
            const when = date === localDate(new Date()) ? 'today' : new Date(date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
            showToast(`Make-up class added — ${(subj.name || '').split(':')[0]}${entry.time ? ' ' + entry.time : ''}, ${when}`, 'success');
        }
        function ttRemoveMakeup(key, slot) {
            ttGet();
            if (ttMakeupMarked(key, slot)) { showToast('Already marked — undo the day first to remove it', 'info'); return; }
            const list = attendanceState.makeups[key] || [];
            const at = list.findIndex(e => e.slot === slot);
            if (at === -1) return;
            list.splice(at, 1);
            if (!list.length) delete attendanceState.makeups[key];
            ttDraft = null;
            saveAttendanceState(); renderAttendanceCheckIn();
            showToast('Make-up class removed', 'info');
        }
        // A make-up added to a day that's already been marked: mark just that one
        function ttMarkExtra(slot, type) {
            const key = ttCheckInDate || localDate(new Date());
            ttGet();
            const entry = attendanceState.dayLog[key];
            const c = ttClassesOn(key).find(x => x.slot === slot && x.makeup);
            if (!entry || !c || ttMakeupMarked(key, slot)) return;
            const subj = attendanceState.subjects.find(x => x.id === c.subjectId);
            if (!subj) return;
            ttApplyOne(subj, type, { day: key, slot });
            entry.classes.push({ subjectId: c.subjectId, slot, type });
            saveAttendanceState(); renderTrackedSubjects(); renderAttendanceCheckIn();
            showToast(`Make-up ${(subj.name || '').split(':')[0]} marked`, 'success');
        }

        function ttClassesFor(dayIdx) {
            const tt = ttGet();
            const list = tt[dayIdx] || [];
            return list.map((e, i) => {
                const id = ttEntryId(e);
                const subj = attendanceState.subjects.find(s => s.id === id);
                if (!subj) return null;
                return { subjectId: id, name: subj.name, slot: i,
                         time: (e && e.time) || '', kind: (e && e.kind) || '', room: (e && e.room) || '' };
            }).filter(Boolean);
        }

        function ttAddClass(dayIdx, subjectId) {
            if (!subjectId) return;
            const tt = ttGet();
            if (!tt[dayIdx]) tt[dayIdx] = [];
            tt[dayIdx].push(Number(subjectId));
            saveAttendanceState(); renderAttendanceCheckIn();
        }

        function ttRemoveClass(dayIdx, slot) {
            const tt = ttGet();
            if (!tt[dayIdx]) return;
            tt[dayIdx].splice(slot, 1);
            saveAttendanceState(); renderAttendanceCheckIn();
        }

        // Tap the 📍 on a class to set or change its room
        function ttEditRoom(dayIdx, slot) {
            const tt = ttGet();
            const e = (tt[dayIdx] || [])[slot];
            if (e === undefined) return;
            const obj = (e && typeof e === 'object') ? e : { id: e };
            const room = prompt('Room for this class (e.g. 26-307) — leave blank to clear', obj.room || '');
            if (room === null) return;
            tt[dayIdx][slot] = { ...obj, room: room.trim() };
            saveAttendanceState(); renderAttendanceCheckIn();
        }

        // Tap the time on a class (or the 🕘) to set when it starts — 24h, e.g. 14:20
        function ttEditTime(dayIdx, slot) {
            const tt = ttGet();
            const e = (tt[dayIdx] || [])[slot];
            if (e === undefined) return;
            const obj = (e && typeof e === 'object') ? e : { id: e };
            const raw = prompt('Start time for this class, 24-hour (e.g. 14:20) — leave blank to clear', obj.time || '');
            if (raw === null) return;
            let time = raw.trim();
            if (time) {
                const m = time.match(/^(\d{1,2})[:.](\d{2})$/);
                if (!m || +m[1] > 23 || +m[2] > 59) { showToast('Use a time like 14:20', 'warning'); return; }
                time = String(+m[1]).padStart(2, '0') + ':' + m[2];
            }
            tt[dayIdx][slot] = { ...obj, time };
            saveAttendanceState(); renderAttendanceCheckIn();
        }

        function ttToggleEditor() { ttEditOpen = !ttEditOpen; renderAttendanceCheckIn(); }

        // Apply one class result to a subject, silently (no toast per class)
        function ttApplyOne(subject, type, meta) {
            if (subject.currentPresent === undefined) {
                subject.currentPresent = subject.present;
                subject.currentTotal = subject.total;
                subject.futureTotal = 0;
            }
            // Remember that this class used up an upcoming one, so Undo can give it back
            const usedUpcoming = subject.futureTotal > 0;
            if (usedUpcoming) subject.futureTotal--;
            if (type === 'present') {
                subject.present++; subject.total++;
                subject.currentPresent++; subject.currentTotal++;
            } else if (type === 'absent' || type === 'duty') {
                // Duty leave still counts as a class that was held — it just credits
                // like an attendance rather than an absence (see markDutyLeave)
                subject.total++; subject.currentTotal++;
            }
            // day + slot let a later change (absent → DL, say) find this exact entry again.
            // A DL is put down as an absence that got excused, so it only counts once.
            subject.history.push({ date: new Date().toISOString(), type, viaTimetable: true,
                                   fut: usedUpcoming ? 1 : 0,
                                   ...(meta || {}), ...(type === 'duty' ? { was: 'absent' } : {}) });
        }

        // Did marking this class use up one of the subject's "upcoming" classes?
        // New entries say so (fut 1/0). Entries from before that was recorded don't, so for
        // those: if the subject tracks upcoming classes at all, assume it did — that's the
        // case Undo should put right.
        function attUsedUpcoming(subject, h) {
            if (!h) return false;
            if (h.fut === 1) return true;
            if (h.fut === 0) return false;
            const fut = subject.futureTotal || 0;
            return fut > 0 || (subject.total - subject.currentTotal - fut) > 0;
        }

        // ---- Changing a class that's already been marked ----
        // Every result adds to the numbers in its own way, so changing one means taking
        // the old result off and putting the new one on — never adding a second class.
        function attRemoveResult(subject, type) {
            if (subject.currentPresent === undefined) {
                subject.currentPresent = subject.present; subject.currentTotal = subject.total; subject.futureTotal = 0;
            }
            if (type === 'present') { subject.present--; subject.total--; subject.currentPresent--; subject.currentTotal--; }
            else if (type === 'absent' || type === 'duty') { subject.total--; subject.currentTotal--; }
        }
        function attAddResult(subject, type) {
            if (subject.currentPresent === undefined) {
                subject.currentPresent = subject.present; subject.currentTotal = subject.total; subject.futureTotal = 0;
            }
            if (type === 'present') { subject.present++; subject.total++; subject.currentPresent++; subject.currentTotal++; }
            else if (type === 'absent' || type === 'duty') { subject.total++; subject.currentTotal++; }
        }
        // Turn one history entry into another result. Returns false if nothing changed.
        function attReclassify(subject, histIdx, toType) {
            const h = subject.history[histIdx];
            if (!h || h.type === toType) return false;
            attRemoveResult(subject, h.type);
            attAddResult(subject, toType);
            subject.history[histIdx] = { ...h, type: toType, was: h.type, changedAt: new Date().toISOString() };
            lastAttendanceAction = null;      // the one-step global undo no longer matches the numbers
            return true;
        }

        // The history entry a day-log record produced. New entries carry day+slot; older
        // ones are matched by type and by being stamped when that day was marked.
        function ttFindHistory(subject, key, rec, dayEntry) {
            const hist = subject.history || [];
            let i = hist.findIndex(h => h.viaTimetable && h.day === key && h.slot === rec.slot);
            if (i !== -1) return i;
            let best = -1, gap = Infinity;
            hist.forEach((h, idx) => {
                if (!h.viaTimetable || h.day || h.type !== rec.type) return;
                const g = Math.abs(new Date(h.date).getTime() - (dayEntry.at || 0));
                if (g < gap) { gap = g; best = idx; }
            });
            return gap < 5 * 60 * 1000 ? best : -1;
        }

        // A history entry changed on its own (from the subject card): keep the day it
        // came from in step, so the day card and its Undo still tell the truth.
        function ttSyncDayLog(subject, h, oldType, newType) {
            const log = attendanceState.dayLog || {};
            let rec = null;
            if (h.day && log[h.day]) rec = log[h.day].classes.find(r => r.subjectId === subject.id && r.slot === h.slot);
            if (!rec) {
                const t = new Date(h.date).getTime();
                Object.values(log).some(e => {
                    if (Math.abs((e.at || 0) - t) > 5 * 60 * 1000) return false;
                    rec = e.classes.find(r => r.subjectId === subject.id && r.type === oldType);
                    return !!rec;
                });
            }
            if (rec) rec.type = newType;
        }

        let ttEditRecIdx = null;   // which class of an already-marked day is being changed

        function ttEditRec(i) { ttEditRecIdx = (ttEditRecIdx === i) ? null : i; renderAttendanceCheckIn(); }

        // Change one class of a day that's already been marked. `silent` skips the toast.
        function ttSetRecordType(i, toType, silent) {
            const key = ttCheckInDate || localDate(new Date());
            ttGet();
            const entry = attendanceState.dayLog[key];
            const rec = entry && entry.classes[i];
            if (!rec || rec.type === toType) { ttEditRecIdx = null; renderAttendanceCheckIn(); return; }
            const subj = attendanceState.subjects.find(s => s.id === rec.subjectId);
            if (!subj) return;
            const prev = rec.type;
            const idx = ttFindHistory(subj, key, rec, entry);
            if (idx !== -1) attReclassify(subj, idx, toType);
            else {   // nothing to convert (history was trimmed) — adjust the numbers directly
                attRemoveResult(subj, prev); attAddResult(subj, toType);
                subj.history.push({ date: new Date().toISOString(), type: toType, viaTimetable: true, day: key, slot: rec.slot,
                                    ...(toType === 'duty' ? { was: 'absent' } : {}) });
            }
            rec.type = toType;
            ttEditRecIdx = null;
            saveAttendanceState(); renderTrackedSubjects(); renderAttendanceCheckIn();
            if (!silent) {
                const word = { present: 'present ✓', absent: 'absent ✕', duty: 'duty leave 🏅', cancelled: 'cancelled' }[toType];
                showToast(`${(subj.name || '').split(':')[0]} → ${word}`, 'success',
                          { label: 'Undo', fn: () => ttSetRecordType(i, prev, true) });
            }
        }

        // 🏅 DL for the whole day. Unmarked day: every class becomes DL. Marked day: every
        // class that isn't cancelled is turned into DL (absent → DL, present → DL).
        function ttMarkAllDuty() {
            const key = ttCheckInDate || localDate(new Date());
            const isToday = key === localDate(new Date());
            const dateObj = ttCheckInDateObj();
            const label = isToday ? 'today' : dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
            ttGet();
            const entry = attendanceState.dayLog[key];
            if (!entry) {
                const classes = ttClassesOn(key);
                if (!classes.length) { showToast(`No classes in the timetable for ${label}`, 'info'); return; }
                const record = [];
                classes.forEach(c => {
                    const subj = attendanceState.subjects.find(s => s.id === c.subjectId);
                    if (!subj) return;
                    ttApplyOne(subj, 'duty', { day: key, slot: c.slot });
                    record.push({ subjectId: c.subjectId, slot: c.slot, type: 'duty' });
                });
                attendanceState.dayLog[key] = { at: Date.now(), classes: record };
                ttDraft = null;
                saveAttendanceState(); renderTrackedSubjects(); renderAttendanceCheckIn();
                showToast(`${isToday ? 'Today' : label} marked — duty leave for all ${record.length} classes 🏅`, 'success');
                return;
            }
            const changed = [];
            entry.classes.forEach((r, i) => { if (r.type !== 'duty' && r.type !== 'cancelled') changed.push([i, r.type]); });
            if (!changed.length) { showToast('Nothing to change — every class is already duty leave or cancelled', 'info'); return; }
            changed.forEach(([i]) => ttSetRecordType(i, 'duty', true));
            showToast(`${changed.length} class${changed.length === 1 ? '' : 'es'} on ${label} → duty leave 🏅`, 'success',
                      { label: 'Undo', fn: () => changed.forEach(([i, prev]) => ttSetRecordType(i, prev, true)) });
        }

        function ttStartPick() {
            ttDraft = {};
            ttClassesOn(ttCheckInDate || localDate(new Date())).forEach(c => { ttDraft[c.slot] = 'present'; });
            renderAttendanceCheckIn();
        }

        function ttSetChoice(slot, type) {
            if (!ttDraft) ttDraft = {};
            ttDraft[slot] = type;
            renderAttendanceCheckIn();
        }

        function ttCancelPick() { ttDraft = null; renderAttendanceCheckIn(); }

        function ttMarkDay(allPresent) {
            const dateObj = ttCheckInDateObj();
            const dayIdx = dateObj.getDay();
            const key = ttCheckInDate || localDate(new Date());
            const classes = ttClassesOn(key);
            const isToday = key === localDate(new Date());
            const dayLabel = isToday ? 'today' : dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
            if (!classes.length) { showToast(`No classes in the timetable for ${dayLabel}`, 'info'); return; }
            ttGet();
            if (attendanceState.dayLog[key]) { showToast(`${isToday ? 'Today' : dayLabel} is already marked`, 'warning'); return; }

            const record = [];
            classes.forEach(c => {
                const type = allPresent ? 'present' : ((ttDraft && ttDraft[c.slot]) || 'present');
                const subj = attendanceState.subjects.find(s => s.id === c.subjectId);
                if (!subj) return;
                ttApplyOne(subj, type, { day: key, slot: c.slot });
                record.push({ subjectId: c.subjectId, slot: c.slot, type });
            });
            attendanceState.dayLog[key] = { at: Date.now(), classes: record };
            ttDraft = null;
            saveAttendanceState();
            renderTrackedSubjects(); renderAttendanceCheckIn();
            const p = record.filter(r => r.type === 'present').length;
            const a = record.filter(r => r.type === 'absent').length;
            const d = record.filter(r => r.type === 'duty').length;
            const c = record.filter(r => r.type === 'cancelled').length;
            showToast(`${isToday ? 'Day' : dayLabel} marked — ${p} present${a ? ', ' + a + ' absent' : ''}${d ? ', ' + d + ' duty' : ''}${c ? ', ' + c + ' cancelled' : ''}`, 'success');
        }

        // Undo a whole day, exactly reversing what was applied
        function ttUndoDay() {
            const key = ttCheckInDate || localDate(new Date());
            const isToday = key === localDate(new Date());
            ttGet();
            const entry = attendanceState.dayLog[key];
            if (!entry) return;
            if (!confirm(isToday ? "Undo today's attendance?" : "Undo this day's attendance?")) return;
            entry.classes.forEach(r => {
                const subj = attendanceState.subjects.find(s => s.id === r.subjectId);
                if (!subj) return;
                if (r.type === 'present') {
                    subj.present--; subj.total--; subj.currentPresent--; subj.currentTotal--;
                } else if (r.type === 'absent' || r.type === 'duty') {
                    subj.total--; subj.currentTotal--;
                }
                let at = ttFindHistory(subj, key, r, entry);
                if (at === -1) for (let i = subj.history.length - 1; i >= 0; i--) {
                    if (subj.history[i].viaTimetable && subj.history[i].type === r.type) { at = i; break; }
                }
                if (at !== -1) {
                    // Give back the upcoming class this one used up
                    if (attUsedUpcoming(subj, subj.history[at])) subj.futureTotal = (subj.futureTotal || 0) + 1;
                    subj.history.splice(at, 1);
                }
            });
            ttEditRecIdx = null;
            delete attendanceState.dayLog[key];
            saveAttendanceState();
            renderTrackedSubjects(); renderAttendanceCheckIn();
            showToast("Today's attendance undone ↩️", 'success');
        }

        function renderAttendanceCheckIn() {
            const el = document.getElementById('attendanceCheckIn');
            if (!el) return;
            ttGet();
            const now = ttCheckInDateObj();
            const today = now.getDay();
            const key = ttCheckInDate || localDate(new Date());
            const isToday = key === localDate(new Date());
            const classes = ttClassesOn(key);
            const alreadyDone = !!attendanceState.dayLog[key];
            const hasTimetable = Object.values(attendanceState.timetable).some(a => a && a.length) || classes.length > 0;

            const subjOpts = attendanceState.subjects
                .map(s => `<option value="${s.id}">${(s.name || '').split(':')[0]}</option>`).join('');

            // ---- Timetable editor ----
            const editor = !ttEditOpen ? '' : `
                <div class="tt-grid">
                    ${TT_DAYS.map((d, i) => {
                        const cls = ttClassesFor(i);
                        return `<div class="tt-day">
                            <div class="tt-day-name"><span>${d.slice(0, 3)}</span><span class="tt-day-count">${cls.length || ''}</span></div>
                            <div>${cls.map(c => `<span class="tt-chip" title="${c.time ? c.time + ' · ' : ''}${({ L: 'Lecture', P: 'Practical', T: 'Tutorial' }[c.kind] || 'Class')}${c.room ? ' · Room ' + c.room : ''}">
                                <button class="tt-chip-time tt-chip-timebtn" onclick="ttEditTime(${i}, ${c.slot})" title="${c.time ? 'Start time — tap to change' : 'Add a start time'}">${c.time || '🕘'}</button>${(c.name || '').split(':')[0]}${c.kind ? `<i class="tt-chip-kind">${c.kind}</i>` : ''}
                                <button class="tt-chip-room${c.room ? '' : ' empty'}" onclick="ttEditRoom(${i}, ${c.slot})" title="${c.room ? 'Room ' + c.room + ' — tap to change' : 'Add the room'}">📍${c.room || '+'}</button>
                                <button onclick="ttRemoveClass(${i}, ${c.slot})" title="Remove">×</button></span>`).join('') ||
                                '<span style="font-size:10px;color:var(--text-tertiary);">No classes</span>'}</div>
                            <div class="tt-add">
                                <select onchange="ttAddClass(${i}, this.value); this.value='';">
                                    <option value="">+ add…</option>${subjOpts}
                                </select>
                            </div>
                        </div>`;
                    }).join('')}
                </div>
                <div style="margin-top:9px;">
                    <span style="font-size:10px;color:var(--text-tertiary);">
                        Add a subject once per class period — twice on a day means two classes that day.
                    </span>
                </div>`;

            let body;
            if (!attendanceState.subjects.length) {
                body = `<div class="tt-empty">Track a few subjects below first, then set your weekly timetable here.</div>`;
            } else if (!hasTimetable) {
                body = `<div class="tt-empty">
                    No timetable yet. Set up your week's classes so check-in knows what's on each day.
                    <div style="margin-top:9px;">
                        <button class="btn btn-primary btn-sm" onclick="ttToggleEditor()">🗓️ Set up timetable</button>
                    </div>
                </div>`;
            } else if (alreadyDone) {
                const rec = attendanceState.dayLog[key].classes;
                const p = rec.filter(r => r.type === 'present').length;
                const a = rec.filter(r => r.type === 'absent').length;
                const d = rec.filter(r => r.type === 'duty').length;
                const c = rec.filter(r => r.type === 'cancelled').length;
                const pillCol = { present: '#34d399', absent: '#f87171', duty: '#a78bfa', cancelled: '#94a3b8' };
                const pillIcon = { present: '✓', absent: '✕', duty: '🏅', cancelled: '🚫' };
                const dayClasses = ttClassesOn(key);
                const typeWord = { present: 'Present', absent: 'Missed', duty: 'Duty leave (DL)', cancelled: 'Cancelled' };
                const editing = ttEditRecIdx !== null ? rec[ttEditRecIdx] : null;
                const editSubj = editing ? attendanceState.subjects.find(x => x.id === editing.subjectId) : null;
                const editWhen = editing ? ((dayClasses.find(x => x.slot === editing.slot) || {}).time || '') : '';
                body = `<div class="tt-classes">
                        ${rec.map((r, i) => {
                            const s = attendanceState.subjects.find(x => x.id === r.subjectId);
                            const col = pillCol[r.type] || '#94a3b8';
                            const time = (dayClasses.find(x => x.slot === r.slot) || {}).time || '';
                            return `<button type="button" class="tt-pill tt-pill-btn${ttEditRecIdx === i ? ' open' : ''}" style="border-color:${col}55;color:${col};" onclick="ttEditRec(${i})" title="Tap to change — for example to DL">${time ? `<b class="tt-chip-time">${time}</b>` : ''}${(s ? s.name : '?').split(':')[0]}${r.slot >= TT_MAKEUP_SLOT0 ? ' <span class="tt-mu-tag">make-up</span>' : ''} ${pillIcon[r.type] || '?'}</button>`;
                        }).join('')}
                    </div>
                    ${editing ? `<div class="tt-edit">
                        <span class="tt-row-name">${(editSubj ? editSubj.name : '?').split(':')[0]}<span class="tt-row-when">${editWhen ? editWhen + ' · ' : ''}now: ${typeWord[editing.type] || editing.type}</span></span>
                        <span class="tt-seg">
                            <button class="p ${editing.type === 'present' ? 'on' : ''}" onclick="ttSetRecordType(${ttEditRecIdx}, 'present')">Present</button>
                            <button class="a ${editing.type === 'absent' ? 'on' : ''}" onclick="ttSetRecordType(${ttEditRecIdx}, 'absent')">Missed</button>
                            <button class="d ${editing.type === 'duty' ? 'on' : ''}" onclick="ttSetRecordType(${ttEditRecIdx}, 'duty')" title="Duty leave — counts toward your percentage">🏅 DL</button>
                            <button class="c ${editing.type === 'cancelled' ? 'on' : ''}" onclick="ttSetRecordType(${ttEditRecIdx}, 'cancelled')" title="Doesn't count toward your total">Cancelled</button>
                        </span>
                    </div>` : ''}
                    ${classes.filter(c => c.makeup && !rec.some(r => r.slot === c.slot)).map(c => `<div class="tt-row">
                        <span class="tt-row-name">${(c.name || '').split(':')[0]}<span class="tt-row-when">Make-up${c.time ? ' · ' + c.time : ''}${c.room ? ' · Room ' + c.room : ''}</span></span>
                        <span class="tt-seg">
                            <button class="p" onclick="ttMarkExtra(${c.slot}, 'present')">Present</button>
                            <button class="a" onclick="ttMarkExtra(${c.slot}, 'absent')">Missed</button>
                            <button class="d" onclick="ttMarkExtra(${c.slot}, 'duty')" title="Duty leave">🏅 DL</button>
                            <button class="c" onclick="ttMarkExtra(${c.slot}, 'cancelled')" title="Doesn't count toward your total">Cancelled</button>
                            <button onclick="ttRemoveMakeup('${key}', ${c.slot})" title="Remove this make-up class">×</button>
                        </span></div>`).join('')}
                    <div class="tt-actions">
                        <button class="btn btn-secondary btn-sm" onclick="ttMarkAllDuty()" title="Turn every class of this day into duty leave">🏅 DL all day</button>
                        <button class="btn btn-secondary btn-sm" onclick="ttUndoDay()">↩️ Undo${isToday ? ' today' : ''}</button>
                    </div>
                    <div class="tt-sub" style="margin-top:6px;">${p} present${a ? ' · ' + a + ' absent' : ''}${d ? ' · ' + d + ' duty leave' : ''}${c ? ' · ' + c + ' cancelled (not counted)' : ''} — tap a class to change it (Missed → DL and so on). Extra classes still go through the buttons below.</div>`;
            } else if (!classes.length) {
                body = `<div class="tt-empty">No classes scheduled ${isToday ? 'today' : 'this day'}. Anything extra can be added with the per-subject buttons below.</div>`;
            } else if (ttDraft) {
                body = `<div>${classes.map(c => {
                        const cur = ttDraft[c.slot] || 'present';
                        const dupes = classes.filter(x => x.subjectId === c.subjectId);
                        const nth = c.time ? '' : (dupes.length > 1 ? ` (class ${dupes.indexOf(c) + 1} of ${dupes.length})` : '');
                        const when = (c.makeup ? 'Make-up · ' : '') + (c.time ? `${c.time}${c.kind ? ' · ' + ({ L: 'Lecture', P: 'Practical', T: 'Tutorial' }[c.kind] || c.kind) : ''}${c.room ? ' · Room ' + c.room : ''}` : (c.room ? 'Room ' + c.room : nth));
                        return `<div class="tt-row">
                            <span class="tt-row-name">${(c.name || '').split(':')[0]}<span class="tt-row-when">${when}</span></span>
                            <span class="tt-seg">
                                <button class="p ${cur === 'present' ? 'on' : ''}" onclick="ttSetChoice(${c.slot}, 'present')">Present</button>
                                <button class="a ${cur === 'absent' ? 'on' : ''}" onclick="ttSetChoice(${c.slot}, 'absent')">Missed</button>
                                <button class="d ${cur === 'duty' ? 'on' : ''}" onclick="ttSetChoice(${c.slot}, 'duty')" title="Duty leave — put down as missed, then turned into DL">🏅 DL</button>
                                <button class="c ${cur === 'cancelled' ? 'on' : ''}" onclick="ttSetChoice(${c.slot}, 'cancelled')" title="Class cancelled / rescheduled — doesn't count toward your total">Cancelled</button>
                            </span>
                        </div>`;
                    }).join('')}
                    <div class="tt-actions" style="margin-top:9px;">
                        <button class="btn btn-primary btn-sm" onclick="ttMarkDay(false)">Save day</button>
                        <button class="btn btn-secondary btn-sm" onclick="ttCancelPick()">Cancel</button>
                    </div></div>`;
            } else {
                // The day in order, with where each class is. Back-to-back periods of the
                // same subject in the same room collapse into one pill (ABC101 ×2).
                const runs = [];
                classes.forEach(c => {
                    const last = runs[runs.length - 1];
                    if (last && last.subjectId === c.subjectId && last.room === c.room && !!last.makeup === !!c.makeup && !c.makeup) last.n++;
                    else runs.push({ ...c, n: 1 });
                });
                body = `<div class="tt-classes">
                        ${runs.map(r => `<span class="tt-pill${r.makeup ? ' tt-mu' : ''}">${r.time ? `<b class="tt-chip-time">${r.time}</b>` : ''}${(r.name || '').split(':')[0]}${r.n > 1 ? ' ×' + r.n : ''}${r.makeup ? '<span class="tt-mu-tag">make-up</span>' : ''}${r.room ? `<span class="tt-pill-room">📍${r.room}</span>` : ''}${r.makeup ? `<button class="tt-mu-x" onclick="ttRemoveMakeup('${key}', ${r.slot})" title="Remove this make-up class" aria-label="Remove make-up class">×</button>` : ''}</span>`).join('')}
                    </div>
                    <div class="tt-actions">
                        <button class="btn btn-primary btn-sm" onclick="ttMarkDay(true)">✓ Attended all ${classes.length}</button>
                        <button class="btn btn-secondary btn-sm" onclick="ttStartPick()">Missed some…</button>
                        <button class="btn btn-secondary btn-sm" onclick="ttMarkAllDuty()" title="Duty leave for every class this day">🏅 DL all day</button>
                    </div>`;
            }

            // Make-ups set for days that haven't come yet — listed so they can be checked or removed
            const todayKey = localDate(new Date());
            const upcomingMakeups = Object.keys(attendanceState.makeups || {}).filter(k => k > todayKey).sort().map(k => {
                return ttMakeupsOn(k).map(c => {
                    const d = new Date(k + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
                    return `<span class="tt-pill tt-mu">${d}${c.time ? ' · ' + c.time : ''} · ${(c.name || '').split(':')[0]}${c.room ? `<span class="tt-pill-room">📍${c.room}</span>` : ''}<button class="tt-mu-x" onclick="ttRemoveMakeup('${k}', ${c.slot})" title="Remove this make-up class" aria-label="Remove make-up class">×</button></span>`;
                }).join('');
            }).join('');
            const upcomingMakeupsHTML = upcomingMakeups ? `<div class="tt-sub" style="margin:10px 0 5px;">➕ Make-up classes coming up</div><div class="tt-classes" style="margin-bottom:0;">${upcomingMakeups}</div>` : '';

            const dateLabel = isToday ? 'Today' : now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
            el.innerHTML = `
                <div class="tt-checkin ${alreadyDone ? 'done' : ''}">
                    <div class="tt-head">
                        <div class="tt-nav">
                            <button class="tt-nav-btn" onclick="ttShiftCheckInDate(-1)" title="Previous day" aria-label="Previous day">‹</button>
                            <div>
                                <div class="tt-title">${alreadyDone ? '✅ ' : '📅 '}${dateLabel}${classes.length ? ` · ${classes.length} class${classes.length === 1 ? '' : 'es'}` : ''}</div>
                                <div class="tt-sub">${alreadyDone ? 'Marked' : (classes.length ? 'Mark the whole day in one go' : 'Nothing scheduled')}</div>
                            </div>
                            <button class="tt-nav-btn" onclick="ttShiftCheckInDate(1)" title="Next day" aria-label="Next day" ${isToday ? 'disabled' : ''}>›</button>
                            ${!isToday ? `<button class="tt-nav-btn tt-nav-today" onclick="ttJumpToToday()" title="Jump back to today">Today</button>` : ''}
                        </div>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                            <button class="btn btn-secondary btn-sm" onclick="ttOpenMakeup()" title="A one-off class on one day — not repeated every week">➕ Make-up class</button>
                            <button class="btn btn-secondary btn-sm" onclick="ttToggleEditor()">${ttEditOpen ? 'Close timetable' : '🗓️ Timetable'}</button>
                        </div>
                    </div>
                    ${body}
                    ${upcomingMakeupsHTML}
                    ${editor}
                </div>`;
        }

        // ==================== SUBJECT RAIL ====================
        // Sticky jump-list beside the attendance cards, because scrolling past eight
        // full-height subject cards to reach the ninth is miserable. Doubles as a
        // status glance: each entry is colour-coded by that subject's percentage.
        let attRailObserver = null;

        // Same palette and tinted-block treatment as the milestone chips in the cards
        function attRailColor(pct, goal) {
            if (pct >= (goal || 75)) return '#6bc49b';
            if (pct >= (goal || 75) - 10) return '#d4b86b';
            return '#d87b7b';
        }
        function attRailTint(hex, alpha) {
            const n = parseInt(hex.slice(1), 16);
            return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
        }

        function attScrollToOverall() { attScrollToSubject('overall'); }

        function attScrollToSubject(subjectId) {
            const el = document.getElementById('att-subj-' + subjectId);
            if (!el) return;
            const isNarrow = window.innerWidth <= 900;
            const offset = isNarrow ? 108 : 74;   // clear the sticky header / rail strip
            const y = el.getBoundingClientRect().top + window.pageYOffset - offset;
            window.scrollTo({ top: y, behavior: 'smooth' });
            attSetRailActive(subjectId);
        }

        function attSetRailActive(subjectId) {
            document.querySelectorAll('#attSubjectRail .att-rail-item').forEach(b => {
                b.classList.toggle('active', b.dataset.subjId === String(subjectId));
            });
        }

        function renderSubjectRail() {
            const rail = document.getElementById('attSubjectRail');
            if (!rail) return;
            const subs = (attendanceState.subjects || []).filter(s => !s.archived);
            if (subs.length < 2) { rail.style.display = 'none'; return; }
            rail.style.display = '';

            // Overall sits on top — same treatment, so you can jump back to the summary
            // without scrolling up past every card.
            let aggP = 0, aggT = 0, aggD = 0;
            subs.forEach(s => {
                if (s.currentPresent === undefined) { s.currentPresent = s.present; s.currentTotal = s.total; }
                aggP += s.currentPresent || 0;
                aggT += s.currentTotal || 0;
                aggD += (s.history || []).filter(h => h.type === 'duty').length;
            });
            const aggPct = aggT > 0 ? calculateAttendancePercentage(aggP + aggD, aggT) : 0;
            const aggGoal = subs[0] ? subs[0].goal : 75;
            const aggCol = attRailColor(aggPct, aggGoal);
            const overallItem = `<button class="att-rail-item att-rail-overall" data-subj-id="overall"
                    style="background:${attRailTint(aggCol, 0.14)};border-color:${attRailTint(aggCol, 0.35)};color:${aggCol};"
                    onclick="attScrollToOverall()" title="Overall aggregate · ${aggPct}% · ${aggP + aggD}/${aggT}">
                    <span class="att-rail-code">📊 Overall</span>
                    <span class="att-rail-pct">${Math.round(aggPct)}%</span>
                </button>`;

            rail.innerHTML = '<div class="att-rail-title">Subjects</div>' + overallItem + subs.map(s => {
                if (s.currentPresent === undefined) { s.currentPresent = s.present; s.currentTotal = s.total; }
                const duty = (s.history || []).filter(h => h.type === 'duty').length;
                const pct = calculateAttendancePercentage(s.currentPresent + duty, s.currentTotal);
                const col = attRailColor(pct, s.goal);
                const code = (s.name || '').split(':')[0].trim() || s.name;
                // Rounded in the rail so it fits the narrow column; exact value in the tooltip
                return `<button class="att-rail-item" data-subj-id="${s.id}"
                            style="background:${attRailTint(col, 0.1)};border-color:${attRailTint(col, 0.25)};color:${col};"
                            onclick="attScrollToSubject(${s.id})" title="${(s.name || '').replace(/"/g, '&quot;')} · ${pct}% · ${s.currentPresent + duty}/${s.currentTotal}">
                        <span class="att-rail-code">${code}</span>
                        <span class="att-rail-pct">${Math.round(pct)}%</span>
                    </button>`;
            }).join('');

            // Highlight whichever card is currently in view
            if (attRailObserver) attRailObserver.disconnect();
            if ('IntersectionObserver' in window) {
                attRailObserver = new IntersectionObserver(entries => {
                    const visible = entries.filter(e => e.isIntersecting)
                        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
                    if (visible) attSetRailActive(visible.target.id.replace('att-subj-', ''));
                }, { rootMargin: '-80px 0px -60% 0px', threshold: 0 });
                ['overall'].concat(subs.map(s => s.id)).forEach(key => {
                    const el = document.getElementById('att-subj-' + key);
                    if (el) attRailObserver.observe(el);
                });
            }
        }

        // Type the three numbers straight off the portal to resync a subject. Clicks get
        // missed, classes get cancelled, and the portal is the source of truth — this beats hunting
        // for the one attendance that never got logged.
        function syncSubjectWithUMS(subjectId) {
            const subject = attendanceState.subjects.find(s => s.id === subjectId);
            if (!subject) return;
            const duty = (subject.history || []).filter(h => h.type === 'duty').length;
            const raw = prompt(
                `Copy the numbers from your portal for ${(subject.name || '').split(':')[0]}.\n\n` +
                `If it shows "Attended/Delivered" and "Duty Leaves", enter them as:\n` +
                `   attended / delivered / duty\n\n` +
                `e.g. 5/12/1   (that reads as 50%)`,
                `${subject.currentPresent}/${subject.currentTotal}/${duty}`
            );
            if (!raw) return;
            const m = raw.split('/').map(x => parseInt(x.trim(), 10));
            const [att, del, dut] = [m[0], m[1], isNaN(m[2]) ? 0 : m[2]];
            if (isNaN(att) || isNaN(del) || att < 0 || del < 0) { showToast('Use the form attended/delivered/duty', 'warning'); return; }
            if (att + dut > del) { showToast(`Attended + duty (${att + dut}) is more than delivered (${del})`, 'warning'); return; }

            subject.currentPresent = att;
            subject.present = att;
            subject.currentTotal = del;
            subject.total = del;
            // Rebuild the duty entries so the count matches, keeping other history intact
            subject.history = (subject.history || []).filter(h => h.type !== 'duty');
            for (let i = 0; i < dut; i++) subject.history.push({ date: new Date().toISOString(), type: 'duty', synced: true });

            saveAttendanceState();
            renderTrackedSubjects();
            const pct = del > 0 ? ((att + dut) / del * 100).toFixed(1) : '0.0';
            showToast(`Synced — ${att}/${del} with ${dut} duty = ${pct}%`, 'success');
        }

        function markPresent(subjectId) {
            const subject = attendanceState.subjects.find(s => s.id === subjectId);
            if (subject) {
                // Initialize new fields if they don't exist (for backward compatibility)
                if (subject.currentPresent === undefined) {
                    subject.currentPresent = subject.present;
                    subject.currentTotal = subject.total;
                    subject.futureTotal = 0;
                }
                
                // Save state for undo
                lastAttendanceAction = {
                    subjectId: subjectId,
                    type: 'present',
                    previousPresent: subject.present,
                    previousTotal: subject.total,
                    previousCurrentPresent: subject.currentPresent,
                    previousCurrentTotal: subject.currentTotal,
                    previousFutureTotal: subject.futureTotal,
                    timestamp: Date.now()
                };
                
                // If there are future classes, reduce them (and note it, so Undo restores it)
                const usedUpcoming = subject.futureTotal > 0;
                if (usedUpcoming) subject.futureTotal--;
                
                subject.present++;
                subject.total++;
                subject.currentPresent++;
                subject.currentTotal++;
                subject.history.push({ date: new Date().toISOString(), type: 'present', fut: usedUpcoming ? 1 : 0 });
                saveAttendanceState();
                renderTrackedSubjects();
                
                showToast('Marked present ✓', 'success');
            }
        }

        function markAbsent(subjectId) {
            const subject = attendanceState.subjects.find(s => s.id === subjectId);
            if (subject) {
                // Initialize new fields if they don't exist (for backward compatibility)
                if (subject.currentPresent === undefined) {
                    subject.currentPresent = subject.present;
                    subject.currentTotal = subject.total;
                    subject.futureTotal = 0;
                }
                
                // Save state for undo
                lastAttendanceAction = {
                    subjectId: subjectId,
                    type: 'absent',
                    previousPresent: subject.present,
                    previousTotal: subject.total,
                    previousCurrentPresent: subject.currentPresent,
                    previousCurrentTotal: subject.currentTotal,
                    previousFutureTotal: subject.futureTotal,
                    timestamp: Date.now()
                };
                
                // If there are future classes, reduce them (and note it, so Undo restores it)
                const usedUpcoming = subject.futureTotal > 0;
                if (usedUpcoming) subject.futureTotal--;
                
                subject.total++;
                subject.currentTotal++;
                subject.history.push({ date: new Date().toISOString(), type: 'absent', fut: usedUpcoming ? 1 : 0 });
                saveAttendanceState();
                renderTrackedSubjects();
                
                showToast('Marked absent ✗', 'info');
            }
        }

        // 🏅 DUTY on a subject card. A duty leave never adds a class of its own — it excuses
        // one you're already marked absent for, so the total stays exactly where it was.
        function markDutyLeave(subjectId) {
            const subject = attendanceState.subjects.find(s => s.id === subjectId);
            if (!subject) return;
            const absences = (subject.history || []).map((h, i) => ({ h, i })).filter(x => x.h.type === 'absent');
            if (!absences.length) {
                showToast('No absent class to turn into DL — mark it absent first', 'info');
                return;
            }
            attOpenDutyPicker(subject, absences);
        }

        function attDutyPickerClose() { const m = document.getElementById('attDutyPicker'); if (m) m.remove(); }

        function attOpenDutyPicker(subject, absences) {
            attDutyPickerClose();
            const short = (subject.name || '').split(':')[0];
            const fmt = (h) => {
                const d = h.day ? new Date(h.day + 'T12:00:00') : new Date(h.date);
                return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
            };
            // Newest first, and a bounded list — this is a quick pick, not a history view
            const list = absences.slice().reverse().slice(0, 10);
            const m = document.createElement('div');
            m.id = 'attDutyPicker';
            m.className = 'auth-modal active';
            m.innerHTML = `<div class="auth-modal-content" style="max-width:420px;">
                <h3 style="margin-bottom:4px;">🏅 Duty leave — ${short}</h3>
                <p style="color:var(--text-secondary);font-size:13px;margin-bottom:12px;">Pick the <b>absent</b> class this duty leave is for. It replaces that absence — the total doesn't change.</p>
                <div style="display:flex;flex-direction:column;gap:6px;max-height:44vh;overflow:auto;">
                    ${list.map(x => `<button type="button" class="btn btn-secondary" style="justify-content:space-between;display:flex;gap:10px;text-align:left;" onclick="attAbsenceToDuty(${subject.id}, ${x.i})">
                        <span>${fmt(x.h)}${x.h.viaTimetable ? ' · day check-in' : ''}</span><span style="color:#a78bfa;font-weight:700;">Absent → DL</span></button>`).join('')}
                </div>
                ${absences.length > list.length ? `<div style="font-size:11px;color:var(--text-tertiary);margin-top:6px;">Showing the latest ${list.length} of ${absences.length} absences. Older ones: open that day in the check-in above and tap the class.</div>` : ''}
                <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-secondary" style="flex:1;" onclick="attDutyPickerClose()">Cancel</button>
                </div>
            </div>`;
            m.addEventListener('click', e => { if (e.target === m) attDutyPickerClose(); });
            document.body.appendChild(m);
        }

        function attAbsenceToDuty(subjectId, histIdx) {
            const subject = attendanceState.subjects.find(s => s.id === subjectId);
            attDutyPickerClose();
            if (!subject || !subject.history[histIdx] || subject.history[histIdx].type !== 'absent') return;
            const h = subject.history[histIdx];
            attReclassify(subject, histIdx, 'duty');
            ttSyncDayLog(subject, subject.history[histIdx], 'absent', 'duty');   // keeps a check-in day in step
            saveAttendanceState();
            renderTrackedSubjects(); renderAttendanceCheckIn();
            showToast(`${(subject.name || '').split(':')[0]}: absent → duty leave 🏅`, 'success', { label: 'Undo', fn: () => {
                const cur = subject.history[histIdx];
                if (cur && cur.type === 'duty') {
                    attReclassify(subject, histIdx, 'absent');
                    ttSyncDayLog(subject, subject.history[histIdx], 'duty', 'absent');
                    saveAttendanceState(); renderTrackedSubjects(); renderAttendanceCheckIn();
                }
            } });
        }

        function addFutureClasses(subjectId) {
            const numClasses = prompt('How many future classes do you want to add?', '10');
            if (numClasses === null) return;
            
            const num = Number(numClasses);
            if (!Number.isSafeInteger(num) || num <= 0) {
                showToast('Please enter a valid number', 'error');
                return;
            }
            
            const subject = attendanceState.subjects.find(s => s.id === subjectId);
            if (subject) {
                // Initialize new fields if they don't exist
                if (subject.currentPresent === undefined) {
                    subject.currentPresent = subject.present;
                    subject.currentTotal = subject.total;
                    subject.futureTotal = 0;
                }
                
                subject.futureTotal += num;
                subject.total = subject.currentTotal + subject.futureTotal;
                saveAttendanceState();
                renderTrackedSubjects();
                showToast(`Added ${num} future classes`, 'success');
            }
        }

        function removeFutureClasses(subjectId) {
            const subject = attendanceState.subjects.find(s => s.id === subjectId);
            if (!subject) return;
            
            // Initialize new fields if they don't exist
            if (subject.currentPresent === undefined) {
                subject.currentPresent = subject.present;
                subject.currentTotal = subject.total;
                subject.futureTotal = 0;
            }
            
            if (subject.futureTotal === 0) {
                showToast('No future classes to remove', 'info');
                return;
            }
            
            const numClasses = prompt(`Remove how many future classes? (Max: ${subject.futureTotal})`, '10');
            if (numClasses === null) return;
            
            const num = Number(numClasses);
            if (!Number.isSafeInteger(num) || num <= 0) {
                showToast('Please enter a valid number', 'error');
                return;
            }
            
            const toRemove = Math.min(num, subject.futureTotal);
            subject.futureTotal -= toRemove;
            subject.total = subject.currentTotal + subject.futureTotal;
            saveAttendanceState();
            renderTrackedSubjects();
            showToast(`Removed ${toRemove} future classes`, 'success');
        }

        function moveSubject(subjectId, direction) {
            const activeIds = attendanceState.subjects.filter(s => !s.archived).map(s => s.id);
            const pos = activeIds.indexOf(subjectId);
            if (pos === -1) return;
            const swapWithId = direction === 'up' ? activeIds[pos - 1] : activeIds[pos + 1];
            if (swapWithId === undefined) return;
            const idxA = attendanceState.subjects.findIndex(s => s.id === subjectId);
            const idxB = attendanceState.subjects.findIndex(s => s.id === swapWithId);
            [attendanceState.subjects[idxA], attendanceState.subjects[idxB]] = [attendanceState.subjects[idxB], attendanceState.subjects[idxA]];
            saveAttendanceState();
            renderTrackedSubjects();
        }
        window.moveSubject = moveSubject;

        function openArchiveHub() {
            renderArchiveHub();
            const modal = document.getElementById('archiveHubModal');
            if (modal) {
                modal.classList.add('active');
                document.body.style.overflow = 'hidden';
            }
        }

        function closeArchiveHub() {
            const modal = document.getElementById('archiveHubModal');
            if (modal) {
                modal.classList.remove('active');
                document.body.style.overflow = 'auto';
            }
        }

        function archiveSubject(subjectId) {
            const subject = attendanceState.subjects.find(s => s.id === subjectId);
            if (subject && confirm(`Archive ${subject.name}? You can restore it later from the Archive Hub.`)) {
                subject.archived = true;
                subject.archivedDate = new Date().toISOString();
                saveAttendanceState();
                renderTrackedSubjects();
                showToast(`${subject.name} archived`, 'success');
            }
        }

        function deleteSubject(subjectId) {
            const idx = attendanceState.subjects.findIndex(s => s.id === subjectId);
            const subject = attendanceState.subjects[idx];
            if (!subject || !confirm(`Delete "${subject.name}"?\n\nYou can undo this for a few seconds.`)) return;
            attendanceState.subjects.splice(idx, 1);
            saveAttendanceState();
            renderTrackedSubjects();
            showToast(`${subject.name} deleted`, 'success', { label: 'Undo', fn: () => restoreDeletedSubject(subject, idx) });
        }

        // Puts a deleted subject back where it was, with all its attendance
        function restoreDeletedSubject(subject, idx) {
            if (attendanceState.subjects.some(s => s.id === subject.id)) return;
            attendanceState.subjects.splice(Math.min(idx, attendanceState.subjects.length), 0, subject);
            saveAttendanceState();
            renderTrackedSubjects();
            if (typeof renderArchiveHub === 'function') renderArchiveHub();
            showToast(`${subject.name} restored`, 'success');
        }

        function restoreSubject(subjectId) {
            const subject = attendanceState.subjects.find(s => s.id === subjectId);
            if (subject) {
                subject.archived = false;
                delete subject.archivedDate;
                saveAttendanceState();
                renderTrackedSubjects();
                renderArchiveHub();
                showToast(`${subject.name} restored`, 'success');
            }
        }

        function deleteArchivedSubject(subjectId) {
            const idx = attendanceState.subjects.findIndex(s => s.id === subjectId);
            const subject = attendanceState.subjects[idx];
            if (!subject || !confirm(`Delete "${subject.name}"?\n\nYou can undo this for a few seconds.`)) return;
            attendanceState.subjects.splice(idx, 1);
            saveAttendanceState();
            renderArchiveHub();
            showToast(`${subject.name} deleted`, 'success', { label: 'Undo', fn: () => restoreDeletedSubject(subject, idx) });
        }

        function renderArchiveHub() {
            const archivedSubjects = attendanceState.subjects.filter(s => s.archived);
            const container = document.getElementById('archiveHubContent');
            
            if (!container) return;

            if (archivedSubjects.length === 0) {
                container.innerHTML = `
                    <div style="text-align: center; padding: 60px 20px; color: #64748b;">
                        <div style="font-size: 48px; margin-bottom: 16px;">📁</div>
                        <div style="font-size: 18px; font-weight: 600; margin-bottom: 8px;">No Archived Subjects</div>
                        <div style="font-size: 14px;">Subjects you archive will appear here</div>
                    </div>
                `;
                return;
            }

            container.innerHTML = archivedSubjects.map(subject => {
                // Use current attendance for archived subjects
                const present = subject.currentPresent !== undefined ? subject.currentPresent : subject.present;
                const total = subject.currentTotal !== undefined ? subject.currentTotal : subject.total;
                const percentage = calculateAttendancePercentage(present, total);
                const status = getAttendanceStatus(percentage, subject.goal);
                const archivedDate = new Date(subject.archivedDate).toLocaleDateString();

                return `
                    <div class="archived-subject-card">
                        <div style="flex: 1;">
                            <div class="subject-name" style="margin-bottom: 8px;">${marksEscapeHtml(subject.name)}</div>
                            <div style="font-size: 12px; color: #64748b;">
                                Archived on ${archivedDate}
                            </div>
                        </div>
                        
                        <div class="subject-stats">
                            <div class="subject-stat">
                                <div class="subject-stat-label">Attended / Missed</div>
                                <div class="subject-stat-value" style="font-size: 20px;">${present} / ${total - present}</div>
                            </div>
                            
                            <div class="subject-stat">
                                <div class="subject-stat-label">Final %</div>
                                <div class="subject-stat-value progress-percent ${status}" style="font-size: 20px;">${percentage.toFixed(1)}%</div>
                            </div>
                        </div>
                        
                        <div class="attendance-actions">
                            <button class="attendance-action-btn" onclick="restoreSubject(${subject.id})" style="border-color: rgba(59, 130, 246, 0.3); color: #3b82f6;">
                                ↩️ Restore
                            </button>
                            <button class="attendance-action-btn" onclick="deleteArchivedSubject(${subject.id})" style="border-color: rgba(239, 68, 68, 0.3); color: #ef4444;">
                                🗑️ Delete
                            </button>
                        </div>
                    </div>
                `;
            }).join('');
        }

        function calculateAttendancePercentage(present, total) {
            if (total === 0) return 0;
            return Math.round((present / total) * 1000) / 10;
        }

        function getAttendanceStatus(percentage, goal) {
            if (percentage >= goal) return 'good';
            if (percentage >= goal - 10) return 'warning';
            return 'danger';
        }

        function calculateMultiThresholdSkips(currentPresent, currentTotal, futureTotal, customGoal) {
            // Calculate skips for multiple thresholds: custom goal + 90%, 85%, 80%, 75%, 70%, 65%
            let thresholds = [90, 85, 80, 75];
            
            // Add custom goal if it's not already in the list and is valid
            if (customGoal && customGoal > 0 && customGoal <= 100 && !thresholds.includes(customGoal)) {
                thresholds.push(customGoal);
                thresholds.sort((a, b) => b - a); // Sort descending
            }
            
            const results = [];
            
            if (currentTotal === 0) {
                return thresholds.map(threshold => ({
                    threshold,
                    canSkip: 0,
                    mustAttend: 0,
                    status: 'no-data',
                    isCustomGoal: threshold === customGoal
                }));
            }
            
            const currentPercentage = (currentPresent / currentTotal) * 100;
            
            for (const threshold of thresholds) {
                if (futureTotal === 0) {
                    results.push({
                        threshold,
                        canSkip: 0,
                        mustAttend: 0,
                        status: 'no-future',
                        currentPercentage,
                        isCustomGoal: threshold === customGoal
                    });
                    continue;
                }
                
                // First check: is it even possible if we attend ALL upcoming?
                const bestPresent = currentPresent + futureTotal;
                const bestTotal = currentTotal + futureTotal;
                const bestPercentage = (bestPresent / bestTotal) * 100;
                
                if (bestPercentage < threshold) {
                    // NOT POSSIBLE - even attending all upcoming won't reach this target
                    results.push({
                        threshold,
                        canSkip: 0,
                        mustAttend: futureTotal,
                        status: 'impossible',
                        currentPercentage,
                        bestPossiblePct: Math.round(bestPercentage * 10) / 10,
                        isCustomGoal: threshold === customGoal
                    });
                    continue;
                }
                
                // Calculate how many future classes can be skipped
                let canSkip = 0;
                for (let skip = 0; skip <= futureTotal; skip++) {
                    const futureAttended = futureTotal - skip;
                    const finalPresent = currentPresent + futureAttended;
                    const finalTotal = currentTotal + futureTotal;
                    const finalPercentage = (finalPresent / finalTotal) * 100;
                    
                    if (finalPercentage >= threshold) {
                        canSkip = skip;
                    } else {
                        break;
                    }
                }
                
                const mustAttend = futureTotal - canSkip;
                
                // Determine status
                let status = 'good';
                if (currentPercentage < threshold && canSkip === 0) {
                    status = 'danger';
                } else if (currentPercentage < threshold) {
                    status = 'danger';
                } else if (canSkip === 0) {
                    status = 'warning';
                }
                
                results.push({
                    threshold,
                    canSkip,
                    mustAttend,
                    status,
                    currentPercentage,
                    isCustomGoal: threshold === customGoal
                });
            }
            
            return results;
        }

        function calculateClassesNeededForMilestones(currentPresent, currentTotal, futureTotal) {
            // Calculate how many consecutive classes to attend to reach each milestone
            const milestones = [75, 80, 85, 90];
            const results = [];
            
            if (currentTotal === 0) {
                return milestones.map(m => ({ milestone: m, needed: 0, status: 'good', currentPct: 0 }));
            }
            
            const currentPct = (currentPresent / currentTotal) * 100;
            
            for (const milestone of milestones) {
                if (currentPct >= milestone) {
                    results.push({ milestone, needed: 0, status: 'achieved', currentPct });
                } else {
                    // Solve: (currentPresent + n) / (currentTotal + n) >= milestone/100
                    // n >= (milestone*currentTotal - 100*currentPresent) / (100 - milestone)
                    const numerator = (milestone * currentTotal) - (100 * currentPresent);
                    const denominator = 100 - milestone;
                    const needed = Math.ceil(numerator / denominator);
                    
                    // Check if it's possible with upcoming classes
                    if (futureTotal !== undefined && futureTotal > 0) {
                        const bestPresent = currentPresent + futureTotal;
                        const bestTotal = currentTotal + futureTotal;
                        const bestPct = (bestPresent / bestTotal) * 100;
                        if (bestPct < milestone) {
                            results.push({ milestone, needed: Math.max(0, needed), status: 'impossible', currentPct, bestPossiblePct: Math.round(bestPct * 10) / 10 });
                            continue;
                        }
                    }
                    
                    let status = 'reachable';
                    if (needed > 30) status = 'hard';
                    if (needed > 50) status = 'very-hard';
                    
                    results.push({ milestone, needed: Math.max(0, needed), status, currentPct });
                }
            }
            
            return results;
        }
        
        function renderMilestoneSection(currentPresent, currentTotal, futureTotal) {
            const milestones = calculateClassesNeededForMilestones(currentPresent, currentTotal, futureTotal);
            
            if (currentTotal === 0) return '';
            
            return `
                <div style="margin-top: 8px;">
                    <div style="font-size: 9px; font-weight: 600; color: #7a8fa8; margin-bottom: 5px; text-transform: uppercase; letter-spacing: 0.5px;">
                        🎯 Classes Needed for Milestones
                    </div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px;">
                        ${milestones.map(m => {
                            let color, bg, border, icon, label;
                            if (m.status === 'achieved') {
                                color = '#6bc49b';
                                bg = 'rgba(107, 196, 155, 0.1)';
                                border = 'rgba(107, 196, 155, 0.25)';
                                icon = '✓';
                                label = 'Achieved';
                            } else if (m.status === 'impossible') {
                                color = '#9b59b6';
                                bg = 'rgba(155, 89, 182, 0.12)';
                                border = 'rgba(155, 89, 182, 0.3)';
                                icon = '🚫';
                                label = 'Max ' + m.bestPossiblePct + '%';
                            } else if (m.needed <= 10) {
                                color = '#5b8def';
                                bg = 'rgba(91, 141, 239, 0.1)';
                                border = 'rgba(91, 141, 239, 0.25)';
                                icon = '📈';
                                label = m.needed + ' class' + (m.needed !== 1 ? 'es' : '');
                            } else if (m.needed <= 30) {
                                color = '#d4b86b';
                                bg = 'rgba(232, 199, 109, 0.1)';
                                border = 'rgba(232, 199, 109, 0.25)';
                                icon = '⚠';
                                label = m.needed + ' classes';
                            } else {
                                color = '#d87b7b';
                                bg = 'rgba(224, 123, 123, 0.1)';
                                border = 'rgba(224, 123, 123, 0.25)';
                                icon = '🔴';
                                label = m.needed + ' classes';
                            }
                            
                            return '<div style="display: flex; align-items: center; justify-content: space-between; padding: 5px 8px; background: ' + bg + '; border-radius: 6px; border: 1px solid ' + border + ';">' +
                                '<div style="display: flex; align-items: center; gap: 4px;">' +
                                    '<span style="font-size: 11px; font-weight: 700; color: ' + color + ';">' + m.milestone + '%</span>' +
                                '</div>' +
                                '<div style="text-align: right;">' +
                                    (m.status === 'achieved'
                                        ? '<span style="font-size: 10px; font-weight: 600; color: ' + color + ';">' + icon + ' ' + label + '</span>'
                                        : '<span style="font-size: 10px; font-weight: 600; color: ' + color + ';">' + icon + ' ' + label + '</span>'
                                    ) +
                                '</div>' +
                            '</div>';
                        }).join('')}
                    </div>
                </div>
            `;
        }

        function renderTrackedSubjects() {
            const container = document.getElementById('trackedSubjectsList');
            try { renderAttendanceCheckIn(); } catch (e) {}

            // Filter out archived subjects
            const activeSubjects = attendanceState.subjects.filter(s => !s.archived);

            if (activeSubjects.length === 0) {
                container.innerHTML = '<div style="text-align: center; padding: 40px; color: #64748b;">No subjects tracked yet. Add a subject above to get started.</div>';
                const railEmpty = document.getElementById('attSubjectRail');
                if (railEmpty) railEmpty.style.display = 'none';
                return;
            }

            // Calculate aggregate totals
            const aggregateData = {
                present: 0,
                total: 0,
                currentPresent: 0,
                currentTotal: 0,
                futureTotal: 0,
                goal: 85 // Default aggregate goal
            };
            
            activeSubjects.forEach(subject => {
                // Initialize fields if needed
                if (subject.currentPresent === undefined) {
                    subject.currentPresent = subject.present;
                    subject.currentTotal = subject.total;
                    subject.futureTotal = 0;
                }
                
                aggregateData.present += subject.present || 0;
                aggregateData.total += subject.total || 0;
                aggregateData.currentPresent += subject.currentPresent || 0;
                aggregateData.currentTotal += subject.currentTotal || 0;
                aggregateData.futureTotal += subject.futureTotal || 0;
                aggregateData.dutyCount = (aggregateData.dutyCount || 0) + (subject.history || []).filter(h => h.type === 'duty').length;
            });

            // Render aggregate card if there are multiple subjects
            let aggregateHTML = '';
            if (activeSubjects.length > 1) {
                const aggEffectivePresent = aggregateData.currentPresent + (aggregateData.dutyCount || 0);
                const aggCurrentPercentage = calculateAttendancePercentage(aggEffectivePresent, aggregateData.currentTotal);
                const aggCurrentStatus = getAttendanceStatus(aggCurrentPercentage, aggregateData.goal);
                const aggStatusColor = aggCurrentStatus === 'good' ? '#6bc49b' : aggCurrentStatus === 'warning' ? '#d4b86b' : '#d87b7b';
                const aggGapToGoal = Math.round((aggregateData.goal - aggCurrentPercentage) * 10) / 10;
                const aggStatusText = aggGapToGoal <= 0
                    ? `On track — ${Math.abs(aggGapToGoal).toFixed(1)}% above your ${aggregateData.goal}% goal`
                    : `${aggGapToGoal.toFixed(1)}% below your ${aggregateData.goal}% goal`;
                const aggStatusIcon = aggGapToGoal <= 0 ? '✓' : aggCurrentStatus === 'warning' ? '⚠' : '✗';

                const aggSkipPredictions = calculateMultiThresholdSkips(
                    aggEffectivePresent,
                    aggregateData.currentTotal,
                    aggregateData.futureTotal,
                    aggregateData.goal
                );

                const subjectPctList = activeSubjects.map(s => {
                    const dCount = (s.history || []).filter(h => h.type === 'duty').length;
                    const eff = (s.currentPresent !== undefined ? s.currentPresent : (s.present || 0)) + dCount;
                    const tot = s.currentTotal !== undefined ? s.currentTotal : (s.total || 0);
                    return { code: (s.name || '').split(':')[0], pct: calculateAttendancePercentage(eff, tot), total: tot };
                }).filter(s => s.total > 0);
                const bestSubject = subjectPctList.length ? subjectPctList.reduce((a, b) => b.pct > a.pct ? b : a) : null;
                const worstSubject = subjectPctList.length ? subjectPctList.reduce((a, b) => b.pct < a.pct ? b : a) : null;

                aggregateHTML = `
                    <div class="tracked-subject-card card" id="att-subj-overall" style="border: 1px solid rgba(91, 141, 239, 0.3);">
                        <div class="subject-name" style="display: flex; align-items: center; gap: 8px;">
                            <span style="font-size: 18px;">📊</span>
                            <span>OVERALL AGGREGATE</span>
                            <span style="font-size: 11px; color: #7a8fa8; font-weight: 400;">(${activeSubjects.length} subjects)</span>
                        </div>
                        
                        <div class="subject-stats" style="grid-template-columns: repeat(5, 1fr);">
                            <div class="subject-stat" title="Classes you sat in">
                                <div class="stat-label">ATTENDED</div>
                                <div class="stat-value" style="color: #6bbf59;">${aggregateData.currentPresent}</div>
                            </div>
                            <div class="subject-stat" title="Classes you weren't in — duty leaves stay counted here, they only lift the percentage">
                                <div class="stat-label">MISSED</div>
                                <div class="stat-value" style="color: #d87b7b;">${Math.max(0, aggregateData.currentTotal - aggregateData.currentPresent)}</div>
                            </div>
                            <div class="subject-stat" title="Counted toward your percentage as if attended — Attended and Missed stay as they are, exactly how most portals report it">
                                <div class="stat-label">DUTY</div>
                                <div class="stat-value" style="color: #a78bfa;">${aggregateData.dutyCount || 0}</div>
                            </div>
                            <div class="subject-stat">
                                <div class="stat-label">TOTAL</div>
                                <div class="stat-value">${aggregateData.currentTotal}</div>
                            </div>
                            <div class="subject-stat">
                                <div class="stat-label">UPCOMING</div>
                                <div class="stat-value" style="color: #5b8def;">${aggregateData.futureTotal}</div>
                            </div>
                        </div>

                        <div class="attendance-current">
                            <div class="attendance-current-label">CURRENT ATTENDANCE</div>
                            <div class="attendance-current-value ${aggCurrentStatus}">${aggCurrentPercentage.toFixed(1)}%</div>
                            <div class="progress-bar-container" style="margin-top: 5px;">
                                <div class="progress-bar-fill ${aggCurrentStatus}" style="width: ${aggCurrentPercentage}%"></div>
                            </div>
                        </div>

                        <div style="margin-top: 8px; padding: 8px 10px; background: rgba(15, 23, 42, 0.4); border: 1px solid ${aggStatusColor}33; border-radius: 8px; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;">
                            <span style="font-size: 11px; font-weight: 600; color: ${aggStatusColor};">${aggStatusIcon} ${aggStatusText}</span>
                            ${bestSubject && worstSubject && bestSubject.code !== worstSubject.code ? `
                            <span style="font-size: 10px; color: #7a8fa8;">
                                🏆 Best: <strong style="color: #6bc49b;">${bestSubject.code}</strong> (${bestSubject.pct.toFixed(1)}%) &nbsp;·&nbsp;
                                ⚠ Needs attention: <strong style="color: #d87b7b;">${worstSubject.code}</strong> (${worstSubject.pct.toFixed(1)}%)
                            </span>` : ''}
                        </div>

                        <div style="margin-top: 8px;">
                            <div style="font-size: 9px; font-weight: 600; color: #7a8fa8; margin-bottom: 5px; text-transform: uppercase; letter-spacing: 0.5px;">
                                📋 Subject Breakdown
                            </div>
                            <div style="display: flex; flex-direction: column; gap: 4px;">
                                ${activeSubjects.map(s => {
                                    const dCount = (s.history || []).filter(h => h.type === 'duty').length;
                                    const eff = (s.currentPresent !== undefined ? s.currentPresent : (s.present || 0)) + dCount;
                                    const tot = s.currentTotal !== undefined ? s.currentTotal : (s.total || 0);
                                    const pct = calculateAttendancePercentage(eff, tot);
                                    const statusKey = getAttendanceStatus(pct, s.goal || aggregateData.goal);
                                    const statusColor = statusKey === 'good' ? '#6bc49b' : statusKey === 'warning' ? '#d4b86b' : '#d87b7b';
                                    const code = (s.name || '').split(':')[0];
                                    return `
                                    <div style="display: flex; align-items: center; gap: 8px; padding: 4px 8px; background: rgba(15, 23, 42, 0.35); border-radius: 6px;">
                                        <span style="flex: 0 0 auto; min-width: 64px; font-size: 11px; font-weight: 600; color: #e2e8f0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${code}</span>
                                        <div style="flex: 1; height: 5px; background: rgba(255,255,255,0.08); border-radius: 3px; overflow: hidden;">
                                            <div style="height: 100%; width: ${pct}%; background: ${statusColor};"></div>
                                        </div>
                                        <span style="flex: 0 0 auto; min-width: 38px; text-align: right; font-size: 11px; font-weight: 700; color: ${statusColor};">${pct.toFixed(1)}%</span>
                                    </div>`;
                                }).join('')}
                            </div>
                        </div>

                        ${renderMilestoneSection(aggEffectivePresent, aggregateData.currentTotal, aggregateData.futureTotal)}

                        ${aggregateData.futureTotal > 0 ? `
                        <div style="margin-top: 8px; padding: 10px; background: rgba(15, 23, 42, 0.4); border-radius: 8px; border: 1px solid rgba(91, 141, 239, 0.2);">
                            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
                                <div style="font-size: 9px; font-weight: 600; color: #5b8def; text-transform: uppercase; letter-spacing: 0.5px;">
                                    📈 Overall Skip Predictions
                                </div>
                            </div>
                            <div style="display: grid; gap: 6px;">
                                ${aggSkipPredictions.map(pred => {
                                    let statusColor = '#6bbf59';
                                    let statusText = 'Safe';
                                    let statusIcon = '✓';
                                    
                                    if (pred.status === 'impossible') {
                                        statusColor = '#9b59b6';
                                        statusText = 'Not possible (max ' + pred.bestPossiblePct + '%)';
                                        statusIcon = '🚫';
                                    } else if (pred.status === 'danger') {
                                        statusColor = '#ef4444';
                                        statusText = 'Below target';
                                        statusIcon = '✗';
                                    } else if (pred.status === 'warning') {
                                        statusColor = '#fb923c';
                                        statusText = 'Must attend all';
                                        statusIcon = '⚠';
                                    } else if (pred.status === 'no-future') {
                                        statusColor = '#64748b';
                                        statusText = 'Add upcoming';
                                        statusIcon = '📅';
                                    }
                                    
                                    const statusContent = pred.status === 'no-future' 
                                        ? `<span style="color: ${statusColor};">${statusIcon} ${statusText}</span>`
                                        : `<span style="color: ${statusColor}; font-weight: 600;">${statusIcon} ${statusText}</span>`;
                                    
                                    const customBadge = pred.isCustomGoal 
                                        ? `<span style="display: inline-block; margin-left: 4px; padding: 1px 5px; background: rgba(91, 141, 239, 0.2); border-radius: 3px; font-size: 8px; color: #5b8def; font-weight: 600;">GOAL</span>`
                                        : '';
                                    
                                    return `
                                        <div style="display: flex; align-items: center; justify-content: space-between; padding: 8px 10px; background: rgba(15, 23, 42, 0.5); border-radius: 6px; border: 1px solid ${pred.status === 'impossible' ? 'rgba(155, 89, 182, 0.3)' : 'rgba(100, 116, 139, 0.2)'};">
                                            <div style="display: flex; align-items: center; gap: 12px; flex: 1;">
                                                <div style="min-width: 38px; text-align: center;">
                                                    <div style="font-size: 9px; color: #7a8fa8; margin-bottom: 1px; text-transform: uppercase; letter-spacing: 0.3px;">
                                                        Target
                                                    </div>
                                                    <div style="font-size: 16px; font-weight: 700; color: #94a3b8;">
                                                        ${pred.threshold}%
                                                    </div>
                                                </div>
                                                <div style="flex: 1;">
                                                    ${statusContent}
                                                    ${customBadge}
                                                </div>
                                            </div>
                                            <div style="text-align: right;">
                                                <div style="font-size: 9px; color: #7a8fa8; margin-bottom: 1px; text-transform: uppercase; letter-spacing: 0.3px;">
                                                    ${pred.status === 'impossible' ? '' : 'Skip'}
                                                </div>
                                                <div style="font-size: ${pred.status === 'impossible' ? '13' : '20'}px; font-weight: 700; color: ${statusColor};">
                                                    ${pred.status === 'impossible' ? 'N/A' : pred.canSkip}
                                                </div>
                                            </div>
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                        ` : `
                        <div style="margin-top: 8px; padding: 10px; background: rgba(91, 141, 239, 0.08);
                                    border: 1px dashed rgba(91, 141, 239, 0.25); border-radius: 8px; text-align: center;">
                            <div style="font-size: 10px; color: #7a8fa8;">
                                📅 Add upcoming classes to subjects to see overall predictions
                            </div>
                        </div>
                        `}
                    </div>
                `;
            }

            container.innerHTML = aggregateHTML + activeSubjects.map((subject, idx) => {
                // Initialize new fields if they don't exist (for backward compatibility)
                if (subject.currentPresent === undefined) {
                    subject.currentPresent = subject.present;
                    subject.currentTotal = subject.total;
                    subject.futureTotal = 0;
                }

                const dutyCount = (subject.history || []).filter(h => h.type === 'duty').length;
                const effectivePresent = subject.currentPresent + dutyCount;
                const currentPercentage = calculateAttendancePercentage(effectivePresent, subject.currentTotal);
                const currentStatus = getAttendanceStatus(currentPercentage, subject.goal);

                // Calculate skip predictions for all thresholds
                const skipPredictions = calculateMultiThresholdSkips(
                    effectivePresent,
                    subject.currentTotal,
                    subject.futureTotal,
                    subject.goal
                );
                const isFirst = idx === 0;
                const isLast = idx === activeSubjects.length - 1;

                return `
                    <div class="tracked-subject-card card" id="att-subj-${subject.id}" data-att-pct="${currentPercentage}">
                        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-right: 26px;">
                            <div class="subject-name">${marksEscapeHtml(subject.name)}</div>
                            <div style="display: flex; gap: 4px; flex: 0 0 auto;">
                                <button onclick="moveSubject(${subject.id}, 'up')" title="Move up" ${isFirst ? 'disabled' : ''}
                                        style="background: transparent; border: 1px solid var(--border-primary); border-radius: 6px; width: 22px; height: 22px; line-height: 1; color: var(--text-tertiary); cursor: ${isFirst ? 'not-allowed' : 'pointer'}; opacity: ${isFirst ? '0.35' : '1'}; font-size: 11px;">▲</button>
                                <button onclick="moveSubject(${subject.id}, 'down')" title="Move down" ${isLast ? 'disabled' : ''}
                                        style="background: transparent; border: 1px solid var(--border-primary); border-radius: 6px; width: 22px; height: 22px; line-height: 1; color: var(--text-tertiary); cursor: ${isLast ? 'not-allowed' : 'pointer'}; opacity: ${isLast ? '0.35' : '1'}; font-size: 11px;">▼</button>
                            </div>
                        </div>

                        <div class="subject-stats" style="grid-template-columns: repeat(5, 1fr);">
                            <div class="subject-stat" title="Classes you sat in">
                                <div class="subject-stat-label">Attended</div>
                                <div class="subject-stat-value" style="color: #6bc49b;">${subject.currentPresent}</div>
                            </div>

                            <div class="subject-stat" title="Classes you weren't in — duty leaves stay counted here, they only lift the percentage">
                                <div class="subject-stat-label">Missed</div>
                                <div class="subject-stat-value" style="color: #d87b7b;">${Math.max(0, subject.currentTotal - subject.currentPresent)}</div>
                            </div>

                            <div class="subject-stat" title="Counted toward your percentage as if attended — Attended and Missed stay as they are, exactly how most portals report it">
                                <div class="subject-stat-label">Duty</div>
                                <div class="subject-stat-value" style="color: #a78bfa;">${dutyCount}</div>
                            </div>

                            <div class="subject-stat">
                                <div class="subject-stat-label">Total</div>
                                <div class="subject-stat-value">${subject.currentTotal}</div>
                            </div>

                            <div class="subject-stat">
                                <div class="subject-stat-label">Upcoming</div>
                                <div class="subject-stat-value" style="color: #5b8def;">${subject.futureTotal || 0}</div>
                            </div>
                        </div>

                        <div class="attendance-current">
                            <div class="attendance-current-label">CURRENT ATTENDANCE</div>
                            <div class="attendance-current-value ${currentStatus}">${currentPercentage.toFixed(1)}%</div>
                            <div class="progress-bar-container" style="margin-top: 5px;">
                                <div class="progress-bar-fill ${currentStatus}" style="width: ${currentPercentage}%"></div>
                            </div>
                        </div>

                        ${renderMilestoneSection(effectivePresent, subject.currentTotal, subject.futureTotal)}

                        ${subject.futureTotal > 0 ? `
                        <div style="margin-top: 8px;">
                            <div style="font-size: 9px; font-weight: 600; color: #7a8fa8; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.5px;">
                                📊 Skip Calculator (${subject.futureTotal} upcoming)
                            </div>
                            
                            <div style="max-height: 200px; overflow-y: auto; padding-right: 4px;">
                                <style>
                                    .skip-calc-container::-webkit-scrollbar {
                                        width: 6px;
                                    }
                                    .skip-calc-container::-webkit-scrollbar-track {
                                        background: rgba(91, 141, 239, 0.08);
                                        border-radius: 3px;
                                    }
                                    .skip-calc-container::-webkit-scrollbar-thumb {
                                        background: rgba(91, 141, 239, 0.3);
                                        border-radius: 3px;
                                    }
                                    .skip-calc-container::-webkit-scrollbar-thumb:hover {
                                        background: rgba(91, 141, 239, 0.5);
                                    }
                                </style>
                                <div class="skip-calc-container" style="display: grid; gap: 6px;">
                                    ${skipPredictions.map(pred => {
                                        // Use app's color scheme
                                        const statusColor = pred.status === 'impossible' ? '#9b59b6' :
                                                           pred.status === 'danger' ? '#d87b7b' : 
                                                           pred.status === 'warning' ? '#d4b86b' : '#6bc49b';
                                        const bgColor = pred.status === 'impossible' ? 'rgba(155, 89, 182, 0.12)' :
                                                       pred.status === 'danger' ? 'rgba(224, 123, 123, 0.12)' : 
                                                       pred.status === 'warning' ? 'rgba(232, 199, 109, 0.12)' : 'rgba(107, 196, 155, 0.12)';
                                        const borderColor = pred.status === 'impossible' ? 'rgba(155, 89, 182, 0.3)' :
                                                           pred.status === 'danger' ? 'rgba(224, 123, 123, 0.25)' : 
                                                           pred.status === 'warning' ? 'rgba(232, 199, 109, 0.25)' : 'rgba(107, 196, 155, 0.25)';
                                        
                                        // Highlight custom goal with special styling
                                        const isCustom = pred.isCustomGoal;
                                        const customBorder = isCustom ? '2px solid ' + statusColor : '1px solid ' + borderColor;
                                        const customBadge = isCustom ? '<span style="font-size: 9px; background: ' + statusColor + '; color: #0f1419; padding: 2px 6px; border-radius: 4px; margin-left: 6px; font-weight: 700;">YOUR GOAL</span>' : '';
                                        
                                        let statusContent = '';
                                        if (pred.status === 'impossible') {
                                            statusContent = '<div style="font-size: 11px; color: ' + statusColor + '; font-weight: 600;">🚫 Not possible (max ' + pred.bestPossiblePct + '%)</div>';
                                        } else if (pred.status === 'danger') {
                                            statusContent = '<div style="font-size: 11px; color: ' + statusColor + '; font-weight: 500;">Below target - attend all!</div>';
                                        } else if (pred.status === 'no-future') {
                                            statusContent = '<div style="font-size: 11px; color: #7a8fa8;">Add future classes</div>';
                                        } else {
                                            statusContent = '<div style="font-size: 11px; color: #a3b8d1;">Attend: <span style="font-weight: 600; color: ' + statusColor + ';">' + pred.mustAttend + '/' + subject.futureTotal + '</span></div>';
                                        }
                                        
                                        return `
                                            <div style="display: flex; align-items: center; justify-content: space-between; 
                                                        padding: 8px 12px; background: ${bgColor}; 
                                                        border-radius: 8px; border: ${customBorder};">
                                                <div style="display: flex; align-items: center; gap: 10px; flex: 1;">
                                                    <div style="font-size: 16px; font-weight: 700; color: ${statusColor}; min-width: 38px;">
                                                        ${pred.threshold}%
                                                    </div>
                                                    <div style="flex: 1;">
                                                        ${statusContent}
                                                        ${customBadge}
                                                    </div>
                                                </div>
                                                <div style="text-align: right;">
                                                    <div style="font-size: 9px; color: #7a8fa8; margin-bottom: 1px; text-transform: uppercase; letter-spacing: 0.3px;">
                                                        ${pred.status === 'impossible' ? '' : 'Skip'}
                                                    </div>
                                                    <div style="font-size: ${pred.status === 'impossible' ? '13' : '20'}px; font-weight: 700; color: ${statusColor};">
                                                        ${pred.status === 'impossible' ? 'N/A' : pred.canSkip}
                                                    </div>
                                                </div>
                                            </div>
                                        `;
                                    }).join('')}
                                </div>
                            </div>
                        </div>
                        ` : `
                        <div style="margin-top: 8px; padding: 10px; background: rgba(91, 141, 239, 0.08);
                                    border: 1px dashed rgba(91, 141, 239, 0.25); border-radius: 8px; text-align: center;">
                            <div style="font-size: 10px; color: #7a8fa8; margin-bottom: 6px;">
                                📅 Add upcoming classes to see skip predictions
                            </div>
                            <button class="attendance-action-btn" onclick="addFutureClasses(${subject.id})"
                                    style="border-color: rgba(91, 141, 239, 0.5); color: #5b8def; font-weight: 600;">
                                + Add Future Classes
                            </button>
                        </div>
                        `}

                        <div class="attendance-actions" style="margin-top: 8px; display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 6px;">
                            <button class="attendance-action-btn present" onclick="markPresent(${subject.id})">
                                ✓ PRESENT
                            </button>
                            <button class="attendance-action-btn absent" onclick="markAbsent(${subject.id})">
                                ✗ ABSENT
                            </button>
                            <button class="attendance-action-btn" onclick="markDutyLeave(${subject.id})"
                                    style="border-color: rgba(139, 92, 246, 0.5); color: #a78bfa; background: rgba(139, 92, 246, 0.08); font-size: 11px;">
                                🏅 DUTY
                            </button>
                            <button id="undoBtn_${subject.id}" class="attendance-action-btn" onclick="undoLastAttendance(${subject.id})"
                                    title="${subject.history && subject.history.length > 0 ? 'Undo last action (${subject.history.length} actions in history)' : 'No actions to undo'}" 
                                    style="border-color: rgba(232, 199, 109, ${subject.history && subject.history.length > 0 ? '0.5' : '0.2'}); color: ${subject.history && subject.history.length > 0 ? '#e8c76d' : '#8b7f5f'}; background: rgba(232, 199, 109, 0.05); opacity: ${subject.history && subject.history.length > 0 ? '1' : '0.5'}; cursor: ${subject.history && subject.history.length > 0 ? 'pointer' : 'not-allowed'}; font-size: 11px;"
                                    ${subject.history && subject.history.length > 0 ? '' : 'disabled'}>
                                ↩️ UNDO ${subject.history && subject.history.length > 0 ? `(${subject.history.length})` : ''}
                            </button>
                        </div>
                        
                        <div class="attendance-actions" style="margin-top: 8px;">
                            ${subject.futureTotal > 0 ? `
                            <button class="attendance-action-btn" onclick="addFutureClasses(${subject.id})" 
                                    style="border-color: rgba(91, 141, 239, 0.3); color: #5b8def; font-size: 11px; padding: 6px 10px;">
                                + More
                            </button>
                            <button class="attendance-action-btn" onclick="removeFutureClasses(${subject.id})" 
                                    style="border-color: rgba(232, 199, 109, 0.3); color: #d4b86b; font-size: 11px; padding: 6px 10px;">
                                − Remove
                            </button>
                            ` : `
                            <button class="attendance-action-btn" onclick="addFutureClasses(${subject.id})" 
                                    style="border-color: rgba(91, 141, 239, 0.3); color: #5b8def; font-size: 11px; padding: 6px 10px;">
                                + Add Future
                            </button>
                            `}
                            <button class="attendance-action-btn archive" onclick="archiveSubject(${subject.id})" title="Archive subject" style="font-size: 11px; padding: 6px 10px;">
                                📁 ARCHIVE
                            </button>
                            <button class="attendance-action-btn" onclick="syncSubjectWithUMS(${subject.id})" title="Type the numbers straight off your portal to resync this subject" style="font-size: 11px; padding: 6px 10px; border-color: rgba(107,196,155,0.4); color: #6bc49b;">
                                ⟳ SYNC WITH PORTAL
                            </button>
                        </div>

                        <button class="delete-subject-btn" onclick="deleteSubject(${subject.id})" title="Delete subject">
                            🗑️
                        </button>
                    </div>
                `;
            }).join('');

            // Rebuild the jump rail against the cards that were just rendered
            try { renderSubjectRail(); } catch (e) { console.warn('subject rail failed', e); }
        }

        // Expose functions globally
        window.showToast = showToast;
        window.toggleFocusMode = toggleFocusMode;

        // Initialize on load
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
        } else {
            init();
        }

        // ==================== v6.0 MAJOR UPDATE - NEW FEATURES ====================
        
        // --- Bottom Navigation Active State Tracking ---
        function scrollToSection(sectionId) {
            if(window.routeSection?.(sectionId))return;
            const el = document.getElementById(sectionId);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                // Update active nav
                document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
                const sectionMap = {
                    'currentBlockBar': 'dashboard',
                    'scheduleSection': 'schedule', 
                    'todosSection': 'todos',
                    'lobdellSection': 'lobdell',
                    'attendanceSection': 'attendance',
                    'analyticsSection': 'analytics',
                    'settingsSection': 'settings'
                };
                const target = sectionMap[sectionId];
                if (target) {
                    const navItem = document.querySelector(`.nav-item[data-section="${target}"]`);
                    if (navItem) navItem.classList.add('active');
                }
            }
            closeCommandPalette();
        }
        
        // Intersection Observer for active nav tracking
        const navObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const id = entry.target.id;
                    const sectionMap = {
                        'currentBlockBar': 'dashboard',
                        'scheduleSection': 'schedule',
                        'todosSection': 'todos',
                        'lobdellSection': 'lobdell',
                        'attendanceSection': 'attendance',
                        'analyticsSection': 'analytics',
                        'settingsSection': 'settings'
                    };
                    const target = sectionMap[id];
                    if (target) {
                        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
                        const navItem = document.querySelector(`.nav-item[data-section="${target}"]`);
                        if (navItem) navItem.classList.add('active');
                    }
                }
            });
        }, { threshold: 0.3, rootMargin: '-10% 0px -60% 0px' });
        
        // Observe sections after DOM ready
        setTimeout(() => {
            ['currentBlockBar', 'scheduleSection', 'todosSection', 'lobdellSection', 
             'attendanceSection', 'analyticsSection', 'settingsSection'].forEach(id => {
                const el = document.getElementById(id);
                if (el) navObserver.observe(el);
            });
        }, 500);
        
        // --- Command Palette ---
        const commandPaletteCommands = [
            {id:'dailyreview',icon:'☷',title:'Daily review',desc:'Reflect on your day',group:'Actions'},
            {id:'shortcuts',icon:'⌨',title:'Keyboard shortcuts',desc:'Show help',group:'Actions'},
            {id:'subjects',icon:'＋',title:'Manage subjects',desc:'Set weekly targets',group:'Actions'},
            ...['today','exams','marks','srs','logs'].map(id=>({id,title:'Go to '+(id==='srs'?'Flashcards (SRS)':id[0].toUpperCase()+id.slice(1)),icon:'→',desc:'Open section',group:'Navigation'})),
            { id: 'schedule', icon: '📅', title: 'Go to Schedule', desc: 'View today\'s timetable', group: 'Navigation' },
            { id: 'todos', icon: '✅', title: 'Go to Todos', desc: 'Manage your tasks', group: 'Navigation' },
            { id: 'timer', icon: '⏱️', title: 'Go to Timer', desc: 'Lobdell / Pomodoro timer', group: 'Navigation' },
            { id: 'attendance', icon: '📊', title: 'Go to Attendance', desc: 'Track attendance', group: 'Navigation' },
            { id: 'analytics', icon: '📈', title: 'Go to Analytics', desc: 'Charts and progress', group: 'Navigation' },
            { id: 'settings', icon: '⚙️', title: 'Go to Settings', desc: 'Customize experience', group: 'Navigation' },
            { id: 'focus', icon: '🎯', title: 'Enter Focus Mode', desc: 'Distraction-free studying', group: 'Actions' },
            { id: 'addtodo', icon: '➕', title: 'Add New Todo', desc: 'Create a new task', group: 'Actions' },
            { id: 'starttimer', icon: '▶️', title: 'Start or pause timer', desc: 'Toggle study timer', group: 'Actions' },
            { id: 'lobdell', icon: '🧠', title: 'Start Lobdell Session', desc: '47-minute focused study', group: 'Actions' },
            { id: 'export', icon: '💾', title: 'Export Data', desc: 'Download all your data', group: 'Actions' },
            { id: 'hideCompleted', icon: '👁️', title: 'Toggle Completed Blocks', desc: 'Show/hide past blocks', group: 'Actions' },
            { id: 'resetDay', icon: '🔄', title: 'Reset Day Navigation', desc: 'Jump to today', group: 'Actions' },
        ];
        
        let commandSelectedIndex = 0;
        
        function openCommandPalette() {
            const overlay = document.getElementById('commandOverlay');
            if(overlay.classList.contains('active'))return;
            overlay.classList.add('active');
            const input = document.getElementById('commandInput');
            input.value = '';
            input.focus();
            renderCommands('');
            commandSelectedIndex = 0;
        }
        
        function closeCommandPalette() {
            document.getElementById('commandOverlay').classList.remove('active');
        }
        
        function filterCommands(query) {
            renderCommands(query);
            commandSelectedIndex = 0;
        }
        
        function renderCommands(query) {
            const container = document.getElementById('commandResults');
            const q = query.toLowerCase().trim();
            const filtered = q ? commandPaletteCommands.filter(c => 
                c.title.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q) || c.id.includes(q)
            ) : commandPaletteCommands;
            
            let html = '';
            let currentGroup = '';
            filtered.forEach((cmd, i) => {
                if (cmd.group !== currentGroup) {
                    currentGroup = cmd.group;
                    html += `<div class="command-group-label">${currentGroup}</div>`;
                }
                html += `<div class="command-item ${i === 0 ? 'selected' : ''}" onclick="runCommand('${cmd.id}')" data-index="${i}">
                    <div class="command-item-icon">${cmd.icon}</div>
                    <div class="command-item-text">
                        <div class="command-item-title">${deskEscape(cmd.title)}</div>
                        <div class="command-item-desc">${cmd.desc}</div>
                    </div>
                </div>`;
            });
            
            if (filtered.length === 0) {
                html = '<div style="padding: 24px; text-align: center; color: var(--text-tertiary);">No commands found</div>';
            }
            container.innerHTML = html;
        }
        
        function runCommand(id) {
            closeCommandPalette();
            const cmd=commandPaletteCommands.find(c=>c.id===id);
            if(cmd?.run)return cmd.run();
            if(['today','exams','marks','srs','logs'].includes(id)) return jump(id);
            switch(id) {
                case 'shortcuts':toggleShortcutsHelp();break;
                case 'subjects':openSubjects();break;
                case 'dailyreview':showDailyReviewPrompt();break;
                case 'schedule': scrollToSection('scheduleSection'); break;
                case 'todos': scrollToSection('todosSection'); break;
                case 'timer': jump('timer'); break; case 'lobdell': v8StartNow(); break;
                case 'attendance': scrollToSection('attendanceSection'); break;
                case 'analytics': scrollToSection('analyticsSection'); break;
                case 'settings': scrollToSection('settingsSection'); break;
                case 'focus': if (typeof toggleFocusMode === 'function') toggleFocusMode(); break;
                case 'addtodo': 
                    scrollToSection('todosSection');
                    setTimeout(() => { const inp = document.getElementById('todoInput'); if(inp) inp.focus(); }, 400);
                    break;
                case 'starttimer':
                    jump('timer'); if(lobdellState.isPaused) lobdellResume(); else if(lobdellState.isRunning) lobdellPause(); else lobdellStart();
                    break;
                case 'export':
                    if (typeof exportData === 'function') exportData();
                    break;
                case 'hideCompleted':
                    jump('schedule');toggleCompletedBlocks();
                    break;
                case 'resetDay':
                    jump('schedule');switchDay(getCurrentDayKey());
                    break;
            }
        }
        
        // Command palette keyboard nav
        document.addEventListener('keydown', function(e) {
            const overlay = document.getElementById('commandOverlay');
            
            // Open command palette: Ctrl/Cmd + K
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                if (overlay.classList.contains('active')) {
                    closeCommandPalette();
                } else {
                    openCommandPalette();
                }
                return;
            }
            
            // If palette is open
            if (overlay.classList.contains('active')) {
                const items = overlay.querySelectorAll('.command-item');
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    commandSelectedIndex = Math.min(commandSelectedIndex + 1, items.length - 1);
                    items.forEach((it, i) => it.classList.toggle('selected', i === commandSelectedIndex));
                    items[commandSelectedIndex]?.scrollIntoView({ block: 'nearest' });
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    commandSelectedIndex = Math.max(commandSelectedIndex - 1, 0);
                    items.forEach((it, i) => it.classList.toggle('selected', i === commandSelectedIndex));
                    items[commandSelectedIndex]?.scrollIntoView({ block: 'nearest' });
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    items[commandSelectedIndex]?.click();
                } else if (e.key === 'Escape') {
                    closeCommandPalette();
                }
            }
        });
        
        // --- Todo Badge Counter ---
        function updateTodoBadge() {
            try {
                const badge = document.getElementById('todoBadge');
                if (!badge) return;
                const todoItems = document.querySelectorAll('.todo-item:not(.completed)');
                const count = todoItems.length;
                if (count > 0) {
                    badge.style.display = 'block';
                } else {
                    badge.style.display = 'none';
                }
            } catch(e) {}
        }
        setInterval(() => { if (!document.hidden) updateTodoBadge(); }, 5000);
        document.addEventListener('visibilitychange', () => { if (!document.hidden) updateTodoBadge(); });
        
        // --- Enhanced Greeting in Current Block ---
        function getGreeting() {
            const h = new Date().getHours();
            if (h < 5) return '🌙 Late Night';
            if (h < 12) return '☀️ Good Morning';
            if (h < 17) return '🌤️ Good Afternoon';
            if (h < 21) return '🌆 Good Evening';
            return '🌙 Good Night';
        }
        
        // --- Ambient Sound Player (White Noise / Rain / Focus) ---
        let ambientAudioCtx = null;
        let ambientGain = null;
        let ambientSource = null;
        let ambientPlaying = false;
        
        function toggleAmbientSound(type) {
            if (ambientPlaying) {
                stopAmbientSound();
                return;
            }
            try {
                ambientAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
                ambientGain = ambientAudioCtx.createGain();
                ambientGain.gain.value = 0.15;
                ambientGain.connect(ambientAudioCtx.destination);
                
                // White noise / Brown noise generator
                const bufferSize = ambientAudioCtx.sampleRate * 2;
                const buffer = ambientAudioCtx.createBuffer(1, bufferSize, ambientAudioCtx.sampleRate);
                const data = buffer.getChannelData(0);
                
                if (type === 'brown') {
                    let lastOut = 0;
                    for (let i = 0; i < bufferSize; i++) {
                        const white = Math.random() * 2 - 1;
                        data[i] = (lastOut + (0.02 * white)) / 1.02;
                        lastOut = data[i];
                        data[i] *= 3.5;
                    }
                } else {
                    for (let i = 0; i < bufferSize; i++) {
                        data[i] = Math.random() * 2 - 1;
                    }
                    // Low-pass filter for softer sound
                    const filter = ambientAudioCtx.createBiquadFilter();
                    filter.type = 'lowpass';
                    filter.frequency.value = type === 'rain' ? 800 : 2000;
                    ambientSource = ambientAudioCtx.createBufferSource();
                    ambientSource.buffer = buffer;
                    ambientSource.loop = true;
                    ambientSource.connect(filter);
                    filter.connect(ambientGain);
                    ambientSource.start();
                    ambientPlaying = true;
                    if (typeof showToast === 'function') showToast('🔊 Ambient sound: ON', 'info');
                    return;
                }
                
                ambientSource = ambientAudioCtx.createBufferSource();
                ambientSource.buffer = buffer;
                ambientSource.loop = true;
                ambientSource.connect(ambientGain);
                ambientSource.start();
                ambientPlaying = true;
                if (typeof showToast === 'function') showToast('🔊 Ambient sound: ON', 'info');
            } catch(e) {
                console.error('Audio error:', e);
            }
        }
        
        function stopAmbientSound() {
            try {
                if (ambientSource) ambientSource.stop();
                if (ambientAudioCtx) ambientAudioCtx.close();
            } catch(e) {}
            ambientPlaying = false;
            ambientSource = null;
            ambientAudioCtx = null;
            if (typeof showToast === 'function') showToast('🔇 Ambient sound: OFF', 'info');
        }
        
        // --- Daily Motivational Streak Animation ---
        function celebrateStreak(days) {
            if (days > 0 && days % 7 === 0) {
                // Weekly streak celebration
                const popup = document.createElement('div');
                popup.className = 'achievement-popup';
                popup.innerHTML = `
                    <div class="achievement-icon">🏆</div>
                    <div class="achievement-title">${days}-Day Streak!</div>
                    <div class="achievement-desc">Incredible consistency! Keep it up!</div>
                `;
                document.body.appendChild(popup);
                setTimeout(() => popup.remove(), 4000);
            }
        }
        
        // --- Session Timer Summary Toast ---
        function showTimerSummary(subject, duration) {
            const mins = Math.floor(duration / 60);
            const secs = duration % 60;
            const timeStr = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
            if (typeof showToast === 'function') {
                showToast(`✅ ${subject}: ${timeStr} logged`, 'success');
            }
        }
        
        // --- Keyboard Shortcut Enhancement ---
        // Ctrl/Cmd+K now opens command palette (handled above)
        // Existing shortcuts remain unchanged

        console.log('📱 DEVICE DETECTED: ' + (deviceInfo.isIPhone ? 'iPhone' : 
                                               deviceInfo.isIPad ? 'iPad' : 
                                               deviceInfo.isMac ? 'Mac' : 
                                               deviceInfo.isAndroid ? 'Android' : 'Desktop'));


        // ============================================================
        // v7.0 SMART ENGINE
        // Self-contained module bolted onto v6.0. Reads existing state,
        // adds new state slices, never mutates v4/v5/v6 data destructively.
        // ============================================================
        (function v7SmartEngine() {
            'use strict';

            const V7_KEYS = {
                state:    'studypro_v7_state',
                history:  'studypro_v7_session_history',
                deadlines:'studypro_v7_deadlines',
                srs:      'studypro_v7_srs',
                planned:  'studypro_v7_planned'  // todo->block assignments
            };

            // ----- State -----
            const v7 = {
                history: [],     // [{subject, durationSec, ts, dayOfWeek, hourOfDay, completed}]
                deadlines: [],   // [{id, subject, label, date}]
                srs: {},         // { SUBJECT: { id: {id, front, back, ef, interval, reps, due, lapses} } }
                planned: {},     // { dayKey-slotIdx: [todoId, ...] }
                weights: { deficit: 0.40, recency: 0.20, timeFit: 0.15, deadline: 0.25 },
                ui: { reviewSession: null, currentReviewIdx: 0 }
            };

            // ----- Persist -----
            function save() {
                try {
                    localStorage.setItem(V7_KEYS.history, JSON.stringify(v7.history.slice(-2000)));
                    localStorage.setItem(V7_KEYS.deadlines, JSON.stringify(v7.deadlines));
                    localStorage.setItem(V7_KEYS.srs, JSON.stringify(v7.srs));
                    localStorage.setItem(V7_KEYS.planned, JSON.stringify(v7.planned));
                } catch (e) { console.warn('v7 save failed', e); }
            }
            function load() {
                try { v7.history   = JSON.parse(localStorage.getItem(V7_KEYS.history)   || '[]'); } catch(e){}
                try { v7.deadlines = JSON.parse(localStorage.getItem(V7_KEYS.deadlines) || '[]'); } catch(e){}
                try { v7.srs       = JSON.parse(localStorage.getItem(V7_KEYS.srs)       || '{}'); } catch(e){}
                try { v7.planned   = JSON.parse(localStorage.getItem(V7_KEYS.planned)   || '{}'); } catch(e){}
            }

            // ----- Migration: backfill history from existing v4/v5/v6 stores -----
            function migrate() {
                const migrated = localStorage.getItem(V7_KEYS.state);
                if (migrated === '1') return;
                let backfilled = 0;
                try {
                    const analytics = JSON.parse(localStorage.getItem('analyticsState_v4') || '{}');
                    const sessions = analytics.currentWeekSessions || [];
                    const existingTs = new Set(v7.history.map(h => h.ts));
                    sessions.forEach(s => {
                        if (!s || !s.timestamp || existingTs.has(s.timestamp)) return;
                        const d = new Date(s.timestamp);
                        v7.history.push({
                            subject: s.subject || 'Other',
                            durationSec: (s.duration || 0) * 60,
                            ts: s.timestamp,
                            dayOfWeek: d.getDay(),
                            hourOfDay: d.getHours(),
                            completed: true
                        });
                        backfilled++;
                    });
                } catch(e){}
                try {
                    const hist = JSON.parse(localStorage.getItem('timerHistory_v1') || '[]');
                    hist.forEach(h => {
                        if (!h || !h.timestamp) return;
                        const d = new Date(h.timestamp);
                        v7.history.push({
                            subject: h.subject || 'Other',
                            durationSec: h.duration || 0,
                            ts: h.timestamp,
                            dayOfWeek: d.getDay(),
                            hourOfDay: d.getHours(),
                            completed: true
                        });
                        backfilled++;
                    });
                } catch(e){}
                // Sort & dedupe
                v7.history.sort((a,b) => a.ts - b.ts);
                const seen = new Set();
                v7.history = v7.history.filter(h => {
                    const k = h.ts + '|' + h.subject;
                    if (seen.has(k)) return false;
                    seen.add(k); return true;
                });
                save();
                localStorage.setItem(V7_KEYS.state, '1');
                if (backfilled > 0) {
                    setTimeout(() => {
                        if (typeof showToast === 'function') showToast(`v7 Smart Engine: backfilled ${backfilled} sessions`, 'success');
                    }, 1500);
                }
            }

            // ----- Session capture (hooks into commitStats) -----
            function captureSession(subject, durationSec, completed = true) {
                const now = Date.now();
                const d = new Date(now);
                v7.history.push({
                    subject: subject || 'Other',
                    durationSec: durationSec || 0,
                    ts: now,
                    dayOfWeek: d.getDay(),
                    hourOfDay: d.getHours(),
                    completed: !!completed
                });
                if (v7.history.length > 2000) v7.history = v7.history.slice(-2000);
                save();
            }

            // ----- Adaptive engine -----
            function getActiveSubjects() {
                if (typeof allocation !== 'object') return [];
                return Object.keys(allocation).filter(s => {
                    const a = allocation[s];
                    return a && a.weeklyHours > 0 && s !== 'Other';
                });
            }

            function calcDeficit(subject) {
                if (typeof allocation !== 'object' || !allocation[subject]) return 0;
                const target = allocation[subject].weeklyHours || 0;
                if (target <= 0) return 0;
                const studied = (allocation[subject].studied || 0) / 3600; // sec -> h
                const deficit = Math.max(0, target - studied);
                return Math.min(1, deficit / target);
            }

            function calcRecency(subject) {
                const last = v7.history.filter(h => h.subject === subject).sort((a,b) => b.ts - a.ts)[0];
                if (!last) return 1; // never studied → max recency pressure
                const days = (Date.now() - last.ts) / (1000 * 60 * 60 * 24);
                if (days < 1) return 0.1;
                if (days < 2) return 0.3;
                if (days < 4) return 0.6;
                if (days < 7) return 0.85;
                return 1;
            }

            function calcTimeFit(subject) {
                const hour = new Date().getHours();
                const sessions = v7.history.filter(h =>
                    h.subject === subject && h.completed && h.durationSec >= 600
                );
                if (sessions.length < 3) return 0.5;
                const inHour = sessions.filter(s => Math.abs(s.hourOfDay - hour) <= 1).length;
                return Math.min(1, inHour / sessions.length * 3);
            }

            function calcDeadline(subject) {
                const subjectDeadlines = v7.deadlines.filter(d => d.subject === subject);
                if (subjectDeadlines.length === 0) return 0;
                const now = Date.now();
                let urgency = 0;
                subjectDeadlines.forEach(d => {
                    const ms = new Date(d.date).getTime() - now;
                    const days = ms / (1000 * 60 * 60 * 24);
                    if (days < 0) return;
                    if (days < 2) urgency = Math.max(urgency, 1);
                    else if (days < 5) urgency = Math.max(urgency, 0.85);
                    else if (days < 10) urgency = Math.max(urgency, 0.6);
                    else if (days < 21) urgency = Math.max(urgency, 0.3);
                });
                return urgency;
            }

            function scoreSubject(subject) {
                const def = calcDeficit(subject);
                const rec = calcRecency(subject);
                const tof = calcTimeFit(subject);
                const dl  = calcDeadline(subject);
                const w = v7.weights;
                const score = def * w.deficit + rec * w.recency + tof * w.timeFit + dl * w.deadline;
                return { subject, score, signals: { deficit: def, recency: rec, timeFit: tof, deadline: dl } };
            }

            function rankSubjects() {
                return getActiveSubjects()
                    .map(scoreSubject)
                    .sort((a,b) => b.score - a.score);
            }

            function buildReason(scored) {
                const chips = [];
                const s = scored.signals;
                if (s.deficit > 0.4 && allocation[scored.subject]) {
                    const target = allocation[scored.subject].weeklyHours;
                    const studied = (allocation[scored.subject].studied || 0) / 3600;
                    chips.push({ text: `${(target - studied).toFixed(1)}h behind`, level: s.deficit > 0.7 ? 'crit' : 'warn' });
                }
                if (s.deadline > 0.5) {
                    const dl = v7.deadlines.filter(d => d.subject === scored.subject)
                        .map(d => ({ ...d, days: Math.ceil((new Date(d.date).getTime() - Date.now()) / 86400000) }))
                        .filter(d => d.days >= 0)
                        .sort((a,b) => a.days - b.days)[0];
                    if (dl) chips.push({ text: `${dl.label} in ${dl.days}d`, level: dl.days < 3 ? 'crit' : 'warn' });
                }
                if (s.recency > 0.7) {
                    const last = v7.history.filter(h => h.subject === scored.subject).sort((a,b) => b.ts - a.ts)[0];
                    if (last) {
                        const days = Math.floor((Date.now() - last.ts) / 86400000);
                        chips.push({ text: `not touched in ${days}d`, level: days > 5 ? 'warn' : '' });
                    } else {
                        chips.push({ text: `never logged`, level: 'warn' });
                    }
                }
                if (s.timeFit > 0.6) chips.push({ text: 'good time-of-day fit', level: '' });
                if (chips.length === 0) chips.push({ text: 'on track', level: '' });
                return chips;
            }

            // ----- Subject health -----
            function healthFor(subject) {
                if (!allocation[subject]) return null;
                const target = allocation[subject].weeklyHours;
                if (target <= 0) return null;
                const studied = (allocation[subject].studied || 0) / 3600;
                const ratio = studied / target;
                let status = 'ontrack', label = 'On track';
                if (ratio < 0.4) { status = 'crit'; label = 'Critical'; }
                else if (ratio < 0.7) { status = 'behind'; label = 'Behind'; }
                else if (ratio < 0.9) { status = 'behind'; label = 'Catch up'; }
                return { subject, target, studied, ratio: Math.min(1, ratio), status, label };
            }

            // ----- Renderers -----
            function renderSuggestNext() {
                const ranked = rankSubjects();
                const subj = document.getElementById('suggestNextSubject');
                const reasonEl = document.getElementById('suggestNextReason');
                const iconEl = document.getElementById('suggestNextIcon');
                if (!subj || !reasonEl) return;
                if (ranked.length === 0) {
                    subj.textContent = 'All caught up';
                    reasonEl.innerHTML = '<span class="reason-chip">Nothing pressing</span>';
                    if (iconEl) iconEl.textContent = '✨';
                    return;
                }
                const top = ranked[0];
                subj.textContent = top.subject;
                const chips = buildReason(top);
                reasonEl.innerHTML = chips.map(c =>
                    `<span class="reason-chip ${c.level}">${c.text}</span>`
                ).join('');
                if (iconEl) {
                    const s = top.signals;
                    if (s.deadline > 0.7) iconEl.textContent = '⚠️';
                    else if (s.deficit > 0.7) iconEl.textContent = '🚨';
                    else if (s.recency > 0.85) iconEl.textContent = '🕰️';
                    else iconEl.textContent = '🎯';
                }
                v7._currentTop = top;
            }

            function renderSuggestList() {
                const wrap = document.getElementById('suggestList');
                if (!wrap) return;
                const ranked = rankSubjects().slice(0, 5);
                wrap.innerHTML = ranked.map((r, i) => `
                    <div class="suggest-list-row" onclick="v7StartSubject('${r.subject}')">
                        <span style="font-weight:700;">${i+1}. ${r.subject}</span>
                        <span style="display:flex; gap:8px; align-items:center;">
                            <span class="score-bar"><span style="width:${(r.score * 100).toFixed(0)}%"></span></span>
                            <span style="font-family:var(--font-mono); font-size:11px; min-width:30px; text-align:right;">${(r.score * 100).toFixed(0)}</span>
                        </span>
                    </div>
                `).join('') || '<div style="color:var(--text-secondary); font-size:12px;">No active subjects</div>';
            }

            function renderSubjectHealth() {
                const wrap = document.getElementById('subjectHealth');
                if (!wrap) return;
                const rows = getActiveSubjects().map(healthFor).filter(Boolean)
                    .sort((a,b) => a.ratio - b.ratio);
                wrap.innerHTML = rows.map(r => `
                    <div class="health-row ${r.status}">
                        <span class="h-subj">${r.subject}</span>
                        <span class="h-bar"><span class="h-bar-fill" style="width:${(r.ratio * 100).toFixed(0)}%"></span></span>
                        <span class="h-pct">${r.studied.toFixed(1)}/${r.target.toFixed(1)}h</span>
                        <span class="h-status">${r.label}</span>
                    </div>
                `).join('') || '<div style="color:var(--text-secondary)">No data</div>';
            }

            function renderDeadlines() {
                const wrap = document.getElementById('deadlineList');
                if (!wrap) return;
                const now = Date.now();
                const sorted = [...v7.deadlines]
                    .map(d => ({ ...d, days: Math.ceil((new Date(d.date).getTime() - now) / 86400000) }))
                    .filter(d => d.days >= -7)
                    .sort((a,b) => a.days - b.days);
                if (sorted.length === 0) {
                    wrap.innerHTML = '<div style="color:var(--text-secondary); font-size:12px; padding:8px 0;">No deadlines yet. Add one below.</div>';
                    return;
                }
                wrap.innerHTML = sorted.map(d => {
                    let cls = '';
                    if (d.days < 0) cls = 'crit';
                    else if (d.days < 3) cls = 'crit';
                    else if (d.days < 7) cls = 'urgent';
                    const label = d.days < 0 ? `${-d.days}d ago` : d.days === 0 ? 'today' : `in ${d.days}d`;
                    return `
                        <div class="deadline-row ${cls}">
                            <div>
                                <span class="dl-subj">${d.subject}</span>
                                <span style="margin-left:6px;">${escapeHtml(d.label)}</span>
                            </div>
                            <div class="dl-actions">
                                <span class="dl-when">${d.date} · ${label}</span>
                                <button onclick="v7DeleteDeadline('${d.id}')">×</button>
                            </div>
                        </div>
                    `;
                }).join('');
            }

            function renderHeatmap() {
                const wrap = document.getElementById('heatmapGrid');
                if (!wrap) return;
                const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
                const cutoff = Date.now() - 30 * 86400000;
                // Build grid: [dayOfWeek (Mon=0..Sun=6)][hour]
                const grid = Array.from({length: 7}, () => Array(24).fill(0));
                v7.history.filter(h => h.ts >= cutoff).forEach(h => {
                    // dayOfWeek from Date.getDay() = 0(Sun)..6(Sat). Convert to Mon=0..Sun=6
                    const dow = (h.dayOfWeek + 6) % 7;
                    if (dow < 0 || dow > 6) return;
                    grid[dow][h.hourOfDay] += h.durationSec / 60; // minutes
                });
                let max = 0;
                grid.forEach(row => row.forEach(v => { if (v > max) max = v; }));
                if (max === 0) max = 1;
                let html = '<div></div>';
                for (let h = 0; h < 24; h++) html += `<div class="hm-hour">${h}</div>`;
                for (let d = 0; d < 7; d++) {
                    html += `<div class="hm-label">${days[d]}</div>`;
                    for (let h = 0; h < 24; h++) {
                        const v = grid[d][h];
                        const intensity = v === 0 ? 0 : Math.min(1, v / max);
                        const bg = intensity === 0 ? 'rgba(96,165,250,0.04)'
                            : intensity < 0.25 ? 'rgba(96,165,250,0.2)'
                            : intensity < 0.5  ? 'rgba(96,165,250,0.45)'
                            : intensity < 0.75 ? 'rgba(96,165,250,0.7)'
                            : 'var(--v7-accent)';
                        html += `<div class="hm-cell" style="background:${bg}" title="${days[d]} ${h}:00 · ${v.toFixed(0)}min"></div>`;
                    }
                }
                wrap.innerHTML = html;
            }

            function renderStreakAndQuality() {
                // Streak: consecutive days with >=15min total
                const dayMap = {};
                v7.history.forEach(h => {
                    const d = new Date(h.ts);
                    const key = d.toDateString();
                    dayMap[key] = (dayMap[key] || 0) + h.durationSec / 60;
                });
                let streak = 0;
                const today = new Date();
                for (let i = 0; i < 365; i++) {
                    const day = new Date(today.getTime() - i * 86400000);
                    const key = day.toDateString();
                    if ((dayMap[key] || 0) >= 15) streak++;
                    else if (i === 0) continue; // today might still happen
                    else break;
                }
                const num = document.getElementById('streakRingNum');
                const fg = document.getElementById('streakRingFg');
                const lbl = document.getElementById('streakLabel');
                const det = document.getElementById('streakDetail');
                if (num) num.textContent = streak;
                if (fg) {
                    const circumference = 2 * Math.PI * 34;
                    const filled = Math.min(1, streak / 30) * circumference;
                    fg.setAttribute('stroke-dasharray', `${filled} ${circumference - filled}`);
                }
                if (lbl) lbl.textContent = streak === 0 ? 'Start your streak' : `${streak} day streak`;
                if (det) det.textContent = streak >= 7 ? 'Solid rhythm' : streak >= 3 ? 'Building it' : 'Keep going';

                // Focus quality from lobdellSessions_v1
                let lobdell = [];
                try { lobdell = JSON.parse(localStorage.getItem('lobdellSessions_v1') || '[]'); } catch(e){}
                const last7 = lobdell.filter(l => l && l.timestamp && l.timestamp > Date.now() - 7*86400000);
                const completed = last7.filter(l => l.completed).length;
                const completion = last7.length === 0 ? 0 : Math.round(completed / last7.length * 100);
                document.getElementById('fqCompletion') && (document.getElementById('fqCompletion').textContent = last7.length === 0 ? '—' : completion + '%');

                const cutoff = Date.now() - 7*86400000;
                const recent = v7.history.filter(h => h.ts >= cutoff);
                const avgSec = recent.length === 0 ? 0 : recent.reduce((s,h) => s + h.durationSec, 0) / recent.length;
                document.getElementById('fqAvgSession') && (document.getElementById('fqAvgSession').textContent = recent.length === 0 ? '—' : Math.round(avgSec / 60) + 'm');

                const skipped = recent.filter(h => !h.completed).length;
                const skipRate = recent.length === 0 ? 0 : Math.round(skipped / recent.length * 100);
                document.getElementById('fqSkipRate') && (document.getElementById('fqSkipRate').textContent = recent.length === 0 ? '—' : skipRate + '%');

                const activeDays = new Set(recent.map(h => new Date(h.ts).toDateString())).size;
                document.getElementById('fqDaysActive') && (document.getElementById('fqDaysActive').textContent = activeDays + '/7');
            }

            function renderSRSDecks() {
                const wrap = document.getElementById('srsDeckList');
                if (!wrap) return;
                const subjects = [...new Set([...(typeof subjectList !== "undefined" ? subjectList.map(s=>s.code) : []), "Other", ...Object.keys(v7.srs)])];
                const today = Date.now();
                let totalDue = 0;
                const rows = subjects.map(s => {
                    const deck = v7.srs[s] || {};
                    const cards = Object.values(deck);
                    const due = cards.filter(c => c.due <= today).length;
                    totalDue += due;
                    return { subject: s, total: cards.length, due, cards };
                });
                wrap.innerHTML = rows.map(r => `
                    <button type="button" class="srs-deck-row" onclick="v7OpenDeck(${escapeHtml(JSON.stringify(r.subject))})">
                        <div>
                            <div class="srs-deck-name">${escapeHtml(r.subject)}</div>
                            <div class="srs-deck-stats">
                                <span>${r.total} cards</span>
                                <span>·</span>
                                <span>${r.cards.filter(c => c.reps > 0).length} learned</span>
                            </div>
                        </div>
                        <span class="srs-due-pill ${r.due === 0 ? 'zero' : ''}">${r.due} due</span>
                    </button>
                `).join('');
                const reviewBtn = document.getElementById('srsReviewBtn');
                if (reviewBtn) {
                    reviewBtn.textContent = `Review queue (${totalDue})`;
                    reviewBtn.disabled = totalDue === 0;
                    reviewBtn.style.opacity = totalDue === 0 ? '0.5' : '1';
                    reviewBtn.style.cursor = totalDue === 0 ? 'not-allowed' : 'pointer';
                }
            }

            // ----- SRS algorithm (SM-2 simplified) -----
            function srsRate(card, rating) {
                // rating: 0=Again, 1=Hard, 2=Good, 3=Easy
                let { ef = 2.5, interval = 0, reps = 0, lapses = 0 } = card;
                if (rating === 0) {
                    reps = 0; interval = 1; lapses++;
                    ef = Math.max(1.3, ef - 0.2);
                } else {
                    if (reps === 0) interval = 1;
                    else if (reps === 1) interval = rating === 1 ? 3 : 4;
                    else interval = Math.max(1, Math.round(interval * ef * (rating === 1 ? 0.6 : rating === 3 ? 1.3 : 1)));
                    reps++;
                    const q = rating === 1 ? 3 : rating === 2 ? 4 : 5;
                    ef = Math.max(1.3, ef + (0.1 - (5-q) * (0.08 + (5-q) * 0.02)));
                }
                card.ef = ef;
                card.interval = interval;
                card.reps = reps;
                card.lapses = lapses;
                card.due = Date.now() + interval * 86400000;
                return card;
            }

            function srsPreviewIntervals(card) {
                const cur = { ...card };
                const labels = ['Again', 'Hard', 'Good', 'Easy'];
                return [0,1,2,3].map(r => {
                    const sim = srsRate({ ...cur }, r);
                    const days = sim.interval;
                    return `${labels[r]} · ${days < 1 ? 'now' : days + 'd'}`;
                });
            }

            function v7OpenDeck(subject) {
                const deck = v7.srs[subject] || {};
                const cards = Object.values(deck).sort((a,b) => a.due - b.due);
                const due = cards.filter(c => c.due <= Date.now());
                const modal = document.getElementById('srsModal');
                const title = document.getElementById('srsModalTitle');
                const body = document.getElementById('srsModalBody');
                title.textContent = `${subject} · ${cards.length} cards (${due.length} due)`;
                body.innerHTML = `
                    <div style="display:flex; gap:8px; margin-bottom:14px;">
                        <button class="suggest-next-btn" onclick="v7StartReviewDeck(${escapeHtml(JSON.stringify(subject))})" ${due.length === 0 ? 'disabled style="opacity:0.5;cursor:not-allowed"' : ''}>Review ${due.length} due</button>
                        <button class="suggest-next-btn ghost" onclick="v7ShowAddCard(${escapeHtml(JSON.stringify(subject))})">+ Add card</button>
                    </div>
                    <div id="srsDeckCards" style="max-height:300px; overflow-y:auto;">
                        ${cards.length === 0 ? '<div style="color:var(--text-secondary); padding:12px; text-align:center;">No cards yet. Add one above.</div>' :
                          cards.map(c => `
                            <div style="padding:8px 10px; background:rgba(96,165,250,0.05); border-radius:8px; margin-bottom:4px; display:flex; justify-content:space-between; gap:8px; font-size:12px;">
                                <span style="flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(c.front)}</span>
                                <span style="color:var(--text-secondary); font-family:var(--font-mono);">${c.reps}r · ${c.interval}d</span>
                                <button onclick="v7DeleteCard(${escapeHtml(JSON.stringify(subject))},${escapeHtml(JSON.stringify(c.id))})" aria-label="Delete flashcard" style="background:none;border:none;color:var(--v7-crit);cursor:pointer;">×</button>
                            </div>`).join('')}
                    </div>
                    <div id="srsAddCardForm" style="display:none;"></div>
                `;
                modal.classList.add('open');
                modal.querySelector('#srsModalBody button:not(:disabled)')?.focus();
            }

            function v7ShowAddCard(subject) {
                const f = document.getElementById('srsAddCardForm');
                if (!f) return;
                f.style.display = 'block';
                f.innerHTML = `
                    <div style="border-top:1px solid var(--v7-card-border); padding-top:14px; margin-top:14px;">
                        <div class="srs-card-add">
                            <textarea id="srsCardFront" placeholder="Front (question/term)" rows="2"></textarea>
                            <textarea id="srsCardBack" placeholder="Back (answer/definition)" rows="3"></textarea>
                            <button onclick="v7SaveCard(${escapeHtml(JSON.stringify(subject))})">Save card</button>
                        </div>
                    </div>
                `;
                document.getElementById('srsCardFront').focus();
            }

            function v7SaveCard(subject) {
                const front = document.getElementById('srsCardFront').value.trim();
                const back = document.getElementById('srsCardBack').value.trim();
                if (!createSRSCard(subject,front,back)) return;
                v7OpenDeck(subject);
            }

            function createSRSCard(subject, front, back) {
                front = String(front || '').trim();
                back = String(back || '').trim();
                if (!front || !back) { showToast('Enter both sides of the card', 'warning'); return false; }
                if (!Object.hasOwn(v7.srs, subject)) Object.defineProperty(v7.srs, subject,{value:{}, enumerable:true, writable:true, configurable:true});
                const id = 'c' + Date.now() + Math.random().toString(36).slice(2,8);
                const card = {id, front, back, ef:2.5, interval:0, reps:0, lapses:0, due:Date.now()};
                v7.srs[subject][id] = card;
                try { localStorage.setItem(V7_KEYS.srs, JSON.stringify(v7.srs)); }
                catch(error) { delete v7.srs[subject][id]; showToast('Card could not be saved. Check available storage.', 'error'); return false; }
                renderSRSDecks();
                window.v8Render?.();
                showToast('Card added', 'success');
                return true;
            }

            function v7DeleteCard(subject, id) {
                const card=v7.srs[subject]?.[id];
                if (!card) return;
                delete v7.srs[subject][id];
                save(); renderSRSDecks(); v7OpenDeck(subject);
                showToast('Card deleted','success',{label:'Undo',fn:()=>{
                    v7.srs[subject][id]=card; save(); renderSRSDecks(); window.v8Render?.();
                    if(document.getElementById('srsModal').classList.contains('open'))v7OpenDeck(subject);
                }});
                window.v8Render?.();
            }

            function v7StartReviewDeck(subject) {
                const deck = v7.srs[subject] || {};
                const due = Object.values(deck).filter(c => c.due <= Date.now());
                if (due.length === 0) { showToast('Nothing due', 'info'); return; }
                v7.ui.reviewSession = { subject, queue: due.map(c => c.id), idx: 0, showBack: false };
                v7RenderReviewCard();
            }

            function v7OpenReviewQueue() {
                // Aggregate due across all decks
                const all = [];
                Object.keys(v7.srs).forEach(subj => {
                    Object.values(v7.srs[subj]).forEach(c => {
                        if (c.due <= Date.now()) all.push({ subject: subj, id: c.id });
                    });
                });
                if (all.length === 0) { showToast('Nothing due', 'info'); return; }
                v7.ui.reviewSession = { subject: '__all__', queue: all, idx: 0, showBack: false };
                document.getElementById('srsModal').classList.add('open');
                v7RenderReviewCard();
            }

            function v7RenderReviewCard() {
                const session = v7.ui.reviewSession;
                if (!session) return;
                const body = document.getElementById('srsModalBody');
                const title = document.getElementById('srsModalTitle');
                if (session.idx >= session.queue.length) {
                    title.textContent = 'Review complete';
                    body.innerHTML = `
                        <div style="text-align:center; padding:30px;">
                            <div style="font-size:48px; margin-bottom:12px;">🎉</div>
                            <div style="font-size:18px; font-weight:700; margin-bottom:6px;">All done</div>
                            <div style="color:var(--text-secondary); font-size:13px; margin-bottom:18px;">Reviewed ${session.queue.length} cards</div>
                            <button class="suggest-next-btn" onclick="v7CloseSRS()">Close</button>
                        </div>
                    `;
                    v7.ui.reviewSession = null;
                    renderSRSDecks(); window.v8Render?.();
                    body.querySelector("button")?.focus();
                    return;
                }
                const item = session.queue[session.idx];
                const subject = item.subject || session.subject;
                const cardId = item.id || item;
                const card = v7.srs[subject]?.[cardId];
                if (!card) { session.idx++; return v7RenderReviewCard(); }
                title.textContent = `${subject} · ${session.idx + 1}/${session.queue.length}`;
                const intervals = srsPreviewIntervals(card);
                body.innerHTML = `
                    <div class="srs-progress">
                        <span>Progress: ${session.idx + 1}/${session.queue.length}</span>
                        <span>EF ${card.ef.toFixed(2)} · ${card.reps} reps</span>
                    </div>
                    <div class="srs-card" role="button" tabindex="0" onclick="v7FlipCard()" aria-label="${session.showBack?'Hide answer':'Reveal answer'}">
                        <div class="srs-card-front">${escapeHtml(card.front)}</div>
                        ${session.showBack ? `<div class="srs-card-divider"></div><div class="srs-card-back">${escapeHtml(card.back)}</div>` : `<div style="margin-top:14px; font-size:11px; color:var(--text-secondary);">Reveal answer · Space</div>`}
                    </div>
                    ${session.showBack ? `
                        <div class="srs-rating">
                            <button type="button" class="srs-pile again" data-rating="0" onclick="v7RateCard(0)">Again<span class="srs-pile-interval">${intervals[0].split(" · ")[1]}</span></button>
                            <button type="button" class="srs-pile hard" data-rating="1" onclick="v7RateCard(1)">Hard<span class="srs-pile-interval">${intervals[1].split(" · ")[1]}</span></button>
                            <button type="button" class="srs-pile good" data-rating="2" onclick="v7RateCard(2)">Good<span class="srs-pile-interval">${intervals[2].split(" · ")[1]}</span></button>
                            <button type="button" class="srs-pile easy" data-rating="3" onclick="v7RateCard(3)">Easy<span class="srs-pile-interval">${intervals[3].split(" · ")[1]}</span></button>
                        </div>
                        <div style="text-align:center; margin-top:10px; font-size:10px; color:var(--text-secondary);">Drag the card onto a rating or press 1–4</div>
                    ` : ''}
                `;
                body.querySelector(".srs-card")?.focus({preventScroll:true});
                // wire drag-drop on piles
                if (session.showBack) {
                    const cardEl = body.querySelector('.srs-card');
                    cardEl.setAttribute('draggable', 'true');
                    cardEl.addEventListener('dragstart', e => {
                        e.dataTransfer.setData('text/v7-srs-card', '1');
                        e.dataTransfer.effectAllowed = 'move';
                    });
                    body.querySelectorAll('.srs-pile').forEach(pile => {
                        pile.addEventListener('dragover', e => { e.preventDefault(); pile.classList.add('drag-over'); });
                        pile.addEventListener('dragleave', () => pile.classList.remove('drag-over'));
                        pile.addEventListener('drop', e => {
                            e.preventDefault();
                            pile.classList.remove('drag-over');
                            v7RateCard(parseInt(pile.dataset.rating));
                        });
                    });
                }
            }

            function v7FlipCard() {
                if (!v7.ui.reviewSession) return;
                v7.ui.reviewSession.showBack = !v7.ui.reviewSession.showBack;
                v7RenderReviewCard();
            }

            function v7RateCard(rating) {
                const session = v7.ui.reviewSession;
                if (!session || !session.showBack || ![0,1,2,3].includes(rating)) return;
                const item = session.queue[session.idx];
                const subject = item.subject || session.subject;
                const cardId = item.id || item;
                const card = v7.srs[subject]?.[cardId];
                if (card) {
                    srsRate(card, rating);
                    save();
                }
                session.idx++;
                session.showBack = false;
                v7RenderReviewCard();
            }

            function v7CloseSRS() {
                document.getElementById('srsModal').classList.remove('open');
                v7.ui.reviewSession = null;
                renderSRSDecks(); window.v8Render?.();
                document.querySelector('#srsDeckList button')?.focus();
            }

            // ----- Deadline manager -----
            function v7AddDeadline() {
                const subject = document.getElementById('deadlineSubject').value;
                const label = document.getElementById('deadlineLabel').value.trim();
                const date = document.getElementById('deadlineDate').value;
                if (!label || !date) { showToast('Label and date required', 'warn'); return; }
                v7.deadlines.push({
                    id: 'd' + Date.now(),
                    subject, label, date
                });
                save();
                renderDeadlines();
                renderAll();
                document.getElementById('deadlineLabel').value = '';
                document.getElementById('deadlineDate').value = '';
                showToast('Deadline added', 'success');
            }

            function v7DeleteDeadline(id) {
                v7.deadlines = v7.deadlines.filter(d => d.id !== id);
                save();
                renderDeadlines();
                renderAll();
            }

            // ----- Actions -----
            function v7StartSuggested() {
                if (!v7._currentTop) renderSuggestNext();
                if (!v7._currentTop) return;
                v7StartSubject(v7._currentTop.subject);
            }

            function v7StartSubject(subject) {
                if (typeof addTodo === 'function' && document.getElementById('todoInput')) {
                    const input = document.getElementById('todoInput');
                    if (!input.value) input.value = `Study: ${subject}`;
                    const subjSel = document.getElementById('todoSubject');
                    if (subjSel) subjSel.value = subject;
                    if (typeof scrollToSection === 'function') scrollToSection('todosSection');
                    showToast(`Drafted todo for ${subject}`, 'success');
                } else {
                    showToast(`Start a session for ${subject}`, 'info');
                }
            }

            function v7Refresh() { renderAll(); showToast('Refreshed', 'info'); }

            // ----- Smart todos: stale flagging + smart filters -----
            function v7DecorateTodos() {
                const todoEls = document.querySelectorAll('.todo-item');
                if (!todoEls.length) return;
                const now = Date.now();
                todoEls.forEach(el => {
                    if (el.querySelector('.todo-stale-flag')) return;
                    const id = parseInt(el.dataset.todoId);
                    const todo = (typeof todos !== 'undefined') && todos.find(t => t.id === id);
                    if (!todo || todo.completed) return;
                    const created = todo.created || todo.createdAt || todo.id || now;
                    const ageDays = (now - created) / 86400000;
                    if (ageDays > 7) {
                        const flag = document.createElement('span');
                        flag.className = 'todo-stale-flag';
                        flag.textContent = `stale ${Math.floor(ageDays)}d`;
                        flag.title = 'Untouched for over a week';
                        const titleEl = el.querySelector('.todo-title, .todo-text, .todo-content, span') || el;
                        titleEl.appendChild(flag);
                    }
                });
            }

            // Smart filter bar: due-today / urgent / stale / suggested-subject
            function injectSmartFilterBar() {
                if (document.getElementById('smartFilterBar')) return;
                const todosSection = document.getElementById('todosSection');
                if (!todosSection) return;
                const todoList = document.getElementById('todoList');
                if (!todoList) return;
                const bar = document.createElement('div');
                bar.id = 'smartFilterBar';
                bar.className = 'smart-filter-bar';
                bar.innerHTML = `
                    <span class="smart-filter-chip active" data-filter="all" onclick="v7SetFilter('all')">All <span class="count" id="cnt-all">0</span></span>
                    <span class="smart-filter-chip" data-filter="duetoday" onclick="v7SetFilter('duetoday')">Due today <span class="count" id="cnt-duetoday">0</span></span>
                    <span class="smart-filter-chip" data-filter="urgent" onclick="v7SetFilter('urgent')">Urgent <span class="count" id="cnt-urgent">0</span></span>
                    <span class="smart-filter-chip" data-filter="stale" onclick="v7SetFilter('stale')">Stale <span class="count" id="cnt-stale">0</span></span>
                    <span class="smart-filter-chip" data-filter="suggested" onclick="v7SetFilter('suggested')">Top subject <span class="count" id="cnt-suggested">0</span></span>
                `;
                todoList.parentNode.insertBefore(bar, todoList);
            }

            function v7SetFilter(name) {
                v7._smartFilter = name;
                document.querySelectorAll('#smartFilterBar .smart-filter-chip').forEach(c => {
                    c.classList.toggle('active', c.dataset.filter === name);
                });
                v7ApplyFilter();
            }

            function v7ApplyFilter() {
                const name = v7._smartFilter || 'all';
                const top = v7._currentTop ? v7._currentTop.subject : null;
                const today = new Date(); today.setHours(23,59,59,999);
                const now = Date.now();
                let counts = { all:0, duetoday:0, urgent:0, stale:0, suggested:0 };
                document.querySelectorAll('.todo-item').forEach(el => {
                    const id = parseInt(el.dataset.todoId);
                    const todo = (typeof todos !== 'undefined') && todos.find(t => t.id === id);
                    if (!todo) return;
                    counts.all++;
                    let due = todo.dueDate ? new Date(todo.dueDate).getTime() : null;
                    const isDueToday = todoInToday(todo, localDate());
                    const isUrgent = !todo.completed && !todo.notDone && (normalizedTaskPriority(todo.priority)==='High' || (todo.dueDate && todo.dueDate <= localDate()));
                    const ageDays = (now - (+new Date(todo.created || todo.createdAt || todo.id || now))) / 86400000;
                    const isStale = !todo.completed && ageDays > 7;
                    const isSuggested = top && (todo.subject === top || (todo.tags && todo.tags.includes(top)));
                    if (isDueToday) counts.duetoday++;
                    if (isUrgent) counts.urgent++;
                    if (isStale) counts.stale++;
                    if (isSuggested) counts.suggested++;
                    let show = name === 'all'
                        || (name === 'duetoday' && isDueToday)
                        || (name === 'urgent' && isUrgent)
                        || (name === 'stale' && isStale)
                        || (name === 'suggested' && isSuggested);
                    el.style.display = show ? '' : 'none';
                });
                Object.keys(counts).forEach(k => {
                    const el = document.getElementById('cnt-' + k);
                    if (el) el.textContent = counts[k];
                });
            }

            // ----- DnD: todo→block + block→time + (card→pile handled in review) -----
            function initSmartDnD() {
                document.addEventListener('dragstart', e => {
                    const todoEl = e.target.closest && e.target.closest('.todo-item');
                    if (todoEl) {
                        e.dataTransfer.setData('text/v7-todo', todoEl.dataset.todoId || '');
                    }
                });
                document.addEventListener('dragover', e => {
                    const block = e.target.closest && e.target.closest('[data-slot-key], .time-slot, .schedule-block');
                    if (block && (e.dataTransfer.types.includes('text/v7-todo') || e.dataTransfer.types.includes('text/plain'))) {
                        e.preventDefault();
                        block.classList.add('drop-target');
                    }
                });
                document.addEventListener('dragleave', e => {
                    const block = e.target.closest && e.target.closest('[data-slot-key], .time-slot, .schedule-block');
                    if (block) block.classList.remove('drop-target');
                });
                document.addEventListener('drop', e => {
                    const block = e.target.closest && e.target.closest('[data-slot-key], .time-slot, .schedule-block');
                    if (!block) return;
                    block.classList.remove('drop-target');
                    const todoId = e.dataTransfer.getData('text/v7-todo') || e.dataTransfer.getData('text/plain');
                    if (!todoId) return;
                    const slotKey = block.dataset.slotKey || block.dataset.slot || block.id || ('slot-' + Date.now());
                    e.preventDefault();
                    if (!v7.planned[slotKey]) v7.planned[slotKey] = [];
                    if (!v7.planned[slotKey].includes(todoId)) v7.planned[slotKey].push(todoId);
                    save();
                    showToast('Todo planned for block', 'success');
                    v7DecoratePlannedBlocks();
                });
            }

            function v7DecoratePlannedBlocks() {
                document.querySelectorAll('.planned-todo-chip').forEach(c => c.remove());
                Object.keys(v7.planned).forEach(slotKey => {
                    const block = document.querySelector(`[data-slot-key="${slotKey}"], #${slotKey}`);
                    if (!block) return;
                    v7.planned[slotKey].forEach(todoId => {
                        const todo = (typeof todos !== 'undefined') && todos.find(t => String(t.id) === String(todoId));
                        if (!todo) return;
                        const chip = document.createElement('span');
                        chip.className = 'planned-todo-chip';
                        chip.innerHTML = `📌 ${escapeHtml((todo.text || todo.title || 'todo').slice(0,40))} <span class="x">×</span>`;
                        chip.onclick = () => {
                            v7.planned[slotKey] = v7.planned[slotKey].filter(t => t !== todoId);
                            save();
                            v7DecoratePlannedBlocks();
                        };
                        block.appendChild(chip);
                    });
                });
            }

            // ----- Command palette upgrade: dynamic actions + fuzzy search -----
            function upgradeCommandPalette() {
                window.v7Commands = [
                    { id: 'cmd-review',    title: 'Review SRS Queue',           desc: 'Cards due across all decks',          icon: '🃏', run: () => v7OpenReviewQueue() },
                    { id: 'cmd-suggest',   title: 'Start Top Suggestion',       desc: 'Adaptive engine pick',                icon: '🎯', run: () => v7StartSuggested() },
                    { id: 'cmd-deadline',  title: 'Add Deadline',               desc: 'Jump to deadline manager',            icon: '📅', run: () => { scrollToSection('smartSection'); document.getElementById('deadlineLabel').focus(); } },
                    { id: 'cmd-smart',     title: 'Open Smart Engine',          desc: 'Suggestions, deadlines, SRS, heatmap',icon: '🧠', run: () => scrollToSection('smartSection') },
                    { id: 'cmd-distract',  title: 'Log Distraction',            desc: 'Quick log',                           icon: '🚫', run: () => typeof logDistraction === 'function' && logDistraction() },
                    { id: 'cmd-break',     title: 'Start 5-min Break',          desc: 'Breath timer',                        icon: '☕', run: () => typeof startBreakTimer === 'function' && startBreakTimer(5) },
                    { id: 'cmd-export',    title: 'Export All Data',            desc: 'JSON download',                       icon: '💾', run: () => { const btn = document.querySelector('[onclick*="exportData"]'); btn && btn.click(); } },
                    { id: 'cmd-heatmap',   title: 'View Study Heatmap',         desc: '30-day pattern',                      icon: '🌡️', run: () => scrollToSection('smartSection') },
                ];
                // Subject jumps
                getActiveSubjects().forEach(subj => {
                    window.v7Commands.push({
                        id: 'cmd-subj-' + subj,
                        title: `Open ${subj} Deck`,
                        desc: 'Spaced repetition deck',
                        icon: '📚',
                        run: () => v7OpenDeck(subj)
                    });
                });
                for(const cmd of window.v7Commands){
                    if(!commandPaletteCommands.some(c=>c.id===cmd.id))commandPaletteCommands.push({...cmd,id:'dynamic'+commandPaletteCommands.length,group:'Study tools'});
                }
            }

            // ----- Keyboard shortcuts for SRS review -----
            document.addEventListener('keydown', e => {
                const session = v7.ui.reviewSession;
                if (!session) return;
                const modal = document.getElementById('srsModal');
                if (!modal || !modal.classList.contains('open')) return;
                if (e.target.matches('input,textarea,select,[contenteditable=true]')) return;
                if (e.key === ' ' && !e.target.matches('button')) { e.preventDefault(); e.stopImmediatePropagation(); v7FlipCard(); }
                else if (session.showBack && ['1','2','3','4'].includes(e.key)) {
                    e.preventDefault();
                    v7RateCard(parseInt(e.key) - 1);
                }
            });

            // ----- Hook commitStats for session capture -----
            function hookCommitStats() {
                if (typeof window.commitStats !== 'function') return;
                const orig = window.commitStats;
                window.commitStats = function(subject, durationSeconds) {
                    const r = orig.apply(this, arguments);
                    try { captureSession(subject, durationSeconds, true); } catch(e){}
                    return r;
                };
            }

            // ----- Master render -----
            function renderAll() {
                try { renderSuggestNext(); } catch(e) { console.warn('renderSuggestNext error', e); }
                try { renderSuggestList(); } catch(e) { console.warn('renderSuggestList error', e); }
                try { renderSubjectHealth(); } catch(e) { console.warn('renderSubjectHealth error', e); }
                try { renderDeadlines(); } catch(e) { console.warn('renderDeadlines error', e); }
                try { renderHeatmap(); } catch(e) { console.warn('renderHeatmap error', e); }
                try { renderStreakAndQuality(); } catch(e) { console.warn('renderStreakAndQuality error', e); }
                try { renderSRSDecks(); } catch(e) { console.warn('renderSRSDecks error', e); }
            }

            // Hook todo renders so smart filters and stale flags refresh
            function hookTodoRender() {
                if (typeof window.renderTodos === 'function') {
                    const orig = window.renderTodos;
                    window.renderTodos = function() {
                        const r = orig.apply(this, arguments);
                        try { v7DecorateTodos(); v7ApplyFilter(); v7DecoratePlannedBlocks(); } catch(e){}
                        return r;
                    };
                }
                if (typeof window.renderSchedule === 'function') {
                    const orig = window.renderSchedule;
                    window.renderSchedule = function() {
                        const r = orig.apply(this, arguments);
                        try { v7DecoratePlannedBlocks(); } catch(e){}
                        return r;
                    };
                }
            }

            // ----- Helpers -----
            function escapeHtml(s) {
                if (s == null) return '';
                return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"'" }[c]));
            }

            // ----- Public API -----
            window.v7 = v7;
            window.v7AddDeadline = v7AddDeadline;
            window.v7DeleteDeadline = v7DeleteDeadline;
            window.v7StartSuggested = v7StartSuggested;
            window.v7StartSubject = v7StartSubject;
            window.v7Refresh = v7Refresh;
            window.v7OpenDeck = v7OpenDeck;
            window.v7ShowAddCard = v7ShowAddCard;
            window.v7SaveCard = v7SaveCard;
            window.createSRSCard = createSRSCard;
            window.v7DeleteCard = v7DeleteCard;
            window.v7StartReviewDeck = v7StartReviewDeck;
            window.v7OpenReviewQueue = v7OpenReviewQueue;
            window.v7FlipCard = v7FlipCard;
            window.v7RateCard = v7RateCard;
            window.v7CloseSRS = v7CloseSRS;
            window.v7SetFilter = v7SetFilter;

            // ----- Boot -----
            function boot() {
                load();
                migrate();
                hookCommitStats();
                hookTodoRender();
                injectSmartFilterBar();
                upgradeCommandPalette();
                initSmartDnD();
                renderAll();
                v7SetFilter('all');
                setInterval(() => { if (!document.hidden) renderAll(); }, 60000);
                document.addEventListener('visibilitychange', () => { if (!document.hidden) renderAll(); });
                // The v8 Today card copies its "best next move" out of this engine's
                // DOM, but it draws first (this boot waits 800ms) — so it showed the
                // stale saved-page suggestion until its 30s refresh. Redraw it now.
                if (typeof window.v8Render === 'function') { try { window.v8Render(); } catch (e) {} }
            }

            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 800));
            } else {
                setTimeout(boot, 800);
            }
        })();
        // ============================================================
        // END v7.0 SMART ENGINE
        // ============================================================


        // ============================================================
        // v8.0 — TODAY-FIRST REDESIGN
        // Decision-paralysis cure. Hides clutter, surfaces one action.
        // ============================================================
        (function v8Today() {
            'use strict';

            // Aliases for quick capture: "cse205", "cs205", "205" and the letter prefix all match
            const SUBJ_ALIASES = Object.assign(Object.create(null),{other:'Other'});
            Object.keys(allocation).filter(c => c !== 'Other').forEach(code => {
                const lc = code.toLowerCase(), letters = (lc.match(/^[a-z]+/) || [''])[0], digits = (lc.match(/\d+$/) || [''])[0];
                SUBJ_ALIASES[lc] = code;
                SUBJ_ALIASES[lc.replace(/[^a-z0-9]/g,'')] = code;
                if (digits) SUBJ_ALIASES[digits] = code;
                if (letters && digits && letters.length > 2) SUBJ_ALIASES[letters.slice(0, 2) + digits] = code;
                if (letters && !(letters in SUBJ_ALIASES)) SUBJ_ALIASES[letters] = code;
            });

            function resolveSubject(token) {
                if (!token) return null;
                if (token.toLowerCase() === 'other') return 'Other';
                const direct = Object.keys(allocation).find(s=>s.toLowerCase()===token.toLowerCase());
                if(direct) return direct;
                const t = token.toLowerCase().replace(/[^a-z0-9]/g, '');
                if (SUBJ_ALIASES[t] && Object.hasOwn(allocation,SUBJ_ALIASES[t])) return SUBJ_ALIASES[t];
                const exact = Object.keys(allocation).find(s=>s.toLowerCase()===token.toLowerCase());
                if(exact)return exact;
                const upper = token.toUpperCase();
                if (typeof allocation === 'object' && allocation[upper]) return upper;
                // try prefix match against active subjects
                if (typeof allocation === 'object') {
                    const match = Object.keys(allocation).find(s =>
                        t && s.toLowerCase().startsWith(t)
                    );
                    if (match) return match;
                }
                return null;
            }

            // Parse "due X" — supports tomorrow/tue/wed/dates
            function parseDue(token) {
                if (!token) return null;
                const t = token.toLowerCase().trim();
                const today = new Date(); today.setHours(23,59,59,999);
                if (t === 'today') return today;
                if (t === 'tomorrow' || t === 'tmrw' || t === 'tmr') {
                    const d = new Date(today); d.setDate(d.getDate() + 1); return d;
                }
                const dows = ['sun','mon','tue','tues','wed','thu','thurs','fri','sat'];
                const dowMap = { sun:0, mon:1, tue:2, tues:2, wed:3, thu:4, thurs:4, fri:5, sat:6 };
                if (dowMap[t] !== undefined) {
                    const tgt = dowMap[t];
                    const d = new Date(today);
                    let diff = (tgt - d.getDay() + 7) % 7;
                    if (diff === 0) diff = 7;
                    d.setDate(d.getDate() + diff);
                    return d;
                }
                // YYYY-MM-DD or DD/MM
                const isoMatch = t.match(/^(\d{4}-\d{2}-\d{2})$/);
                if (isoMatch) {
                    const date = new Date(isoMatch[1] + 'T12:00:00');
                    return Number.isFinite(+date) && localDate(date)===isoMatch[1] ? date : null;
                }
                const dmMatch = t.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?$/);
                if (dmMatch) {
                    const day = parseInt(dmMatch[1]), mo = parseInt(dmMatch[2]) - 1;
                    const yr = dmMatch[3] ? (parseInt(dmMatch[3]) > 99 ? parseInt(dmMatch[3]) : 2000 + parseInt(dmMatch[3])) : today.getFullYear();
                    const date = new Date(yr, mo, day, 12);
                    return date.getDate() === day && date.getMonth() === mo && date.getFullYear() === yr ? date : null;
                }
                return null;
            }

            function parseDuration(token) {
                if (!token) return null;
                const m = String(token).toLowerCase().match(/^(\d+)\s*(m|min|mins|minute|minutes|h|hr|hour|hours)?$/);
                if (!m) return null;
                const n = parseInt(m[1]);
                const unit = m[2] || 'm';
                if (unit.startsWith('h')) return n * 60;
                return n;
            }

            // ============ Quick capture parser ============
            // Patterns:
            //   "mth 30"                       → start a 30-min session on the subject "mth" matches
            //   "phy: derive lens due tue !high" → add todo
            //   "todo: title"                  → add todo (no subject)
            //   "logged 45m mth"               → backfill 45 min on that subject
            //   "card mth | front | back"      → add SRS card
            function parseCapture(raw) {
                if (!raw || !raw.trim()) return { kind: 'noop' };
                const text = raw.trim();

                // Card
                const cardMatch = text.match(/^card\s+(.+?)\s*\|\s*(.+?)\s*\|\s*(.+)$/i);
                if (cardMatch) {
                    const subj = resolveSubject(cardMatch[1]);
                    if (!subj) return { kind: 'error', msg: `Unknown subject: ${cardMatch[1]}` };
                    return { kind: 'card', subject: subj, front: cardMatch[2], back: cardMatch[3] };
                }

                // Logged
                const loggedMatch = text.match(/^log(?:ged)?\s+(\d+\s*[mh]?)\s+(.+)$/i);
                if (loggedMatch) {
                    const dur = parseDuration(loggedMatch[1]);
                    const subj = resolveSubject(loggedMatch[2]);
                    if (!dur || dur > 1440) return { kind: 'error', msg: `Bad duration: ${loggedMatch[1]}` };
                    if (!subj) return { kind: 'error', msg: `Unknown subject: ${loggedMatch[2]}` };
                    return { kind: 'log', subject: subj, minutes: dur };
                }

                // Todo with subject prefix
                const todoMatch = text.match(/^(?:todo:?\s+)?([a-z0-9]+)\s*:\s*(.+)$/i);
                if (todoMatch && resolveSubject(todoMatch[1])) {
                    const subj = resolveSubject(todoMatch[1]);
                    let body = todoMatch[2];
                    let priority = 'medium', due = null;
                    const prioMatch = body.match(/\s*!(low|medium|high|urgent)\b/i);
                    if (prioMatch) { priority = prioMatch[1].toLowerCase(); body = body.replace(prioMatch[0], '').trim(); }
                    const dueMatch = body.match(/\s+due\s+(\S+)/i);
                    if (dueMatch) {
                        const d = parseDue(dueMatch[1]);
                        if (!d) return {kind:'error',msg:'Invalid due date. Try today, tomorrow or YYYY-MM-DD.'};
                        due = d; body = body.replace(dueMatch[0], '').trim();
                    }
                    if(!body.trim()) return {kind:'error',msg:'Enter a task name first.'};
                    return { kind: 'todo', subject: subj, title: body, priority, due };
                }

                // Plain todo without subject
                if (/^todo:?\s+/i.test(text)) {
                    let body = text.replace(/^todo:?\s+/i, '');
                    let priority = 'medium', due = null;
                    const prioMatch = body.match(/\s*!(low|medium|high|urgent)\b/i);
                    if (prioMatch) { priority = prioMatch[1].toLowerCase(); body = body.replace(prioMatch[0], '').trim(); }
                    const dueMatch = body.match(/\s+due\s+(\S+)/i);
                    if (dueMatch) {
                        const d = parseDue(dueMatch[1]);
                        if (!d) return {kind:'error',msg:'Invalid due date. Try today, tomorrow or YYYY-MM-DD.'};
                        due = d; body = body.replace(dueMatch[0], '').trim();
                    }
                    if(!body.trim()) return {kind:'error',msg:'Enter a task name first.'};
                    return { kind: 'todo', subject: 'Other', title: body, priority, due };
                }

                // Start session: "subject [duration]"
                const startMatch = text.match(/^(\S+)(?:\s+(\d+\s*[mh]?))?$/i);
                if (startMatch) {
                    const subj = resolveSubject(startMatch[1]);
                    if (subj) {
                        const dur = parseDuration(startMatch[2] || '47');
                        return dur && dur <= 1440 ? {kind:'start',subject:subj,minutes:dur} : {kind:'error',msg:'Choose a duration between 1 and 1,440 minutes.'};
                    }
                }

                return { kind: 'error', msg: 'Couldn\'t parse — try "mth 30" or "todo: title due tue"' };
            }

            function describeParse(p) {
                if (!p || p.kind === 'noop') return '<span class="hint">type to capture an action</span>';
                if (p.kind === 'error') return `<span class="err">⚠ ${taskEscape(p.msg)}</span>`;
                if (p.kind === 'start') return `<span class="ok">▶ start ${taskEscape(p.subject)} for ${p.minutes}min</span>`;
                if (p.kind === 'todo') {
                    const dueStr = p.due ? ` · due ${p.due.toDateString().slice(4)}` : '';
                    return `<span class="ok">+ todo on ${taskEscape(p.subject)}: "${taskEscape(p.title)}" [${taskEscape(p.priority)}]${dueStr}</span>`;
                }
                if (p.kind === 'log') return `<span class="ok">⏱ backfill ${p.minutes}min on ${taskEscape(p.subject)}</span>`;
                if (p.kind === 'card') return `<span class="ok">+ card on ${taskEscape(p.subject)}: ${taskEscape(p.front.slice(0,30))}…</span>`;
                return '';
            }

            function executeCapture(p) {
                if (!p || p.kind === 'noop') return false;
                if (p.kind === 'error') { showToast(p.msg, 'warn'); return false; }
                if (p.kind === 'start') {
                    return v8StartSession(p.subject, p.minutes, true) !== false;
                }
                if (p.kind === 'todo') {
                    return createTasks({task:p.title,subjects:[p.subject],priority:p.priority,
                        kind:p.subject==='Other'?'other':'study',dueDate:p.due?localDate(p.due):null});
                }
                if (p.kind === 'log') {
                    if(!Object.hasOwn(allocation,p.subject) || !Number.isFinite(p.minutes) || p.minutes<=0 || p.minutes>1440) {
                        showToast('Choose a valid subject and duration','warning'); return false;
                    }
                    commitStats(p.subject, p.minutes * 60);
                    showToast(`Logged ${p.minutes}min on ${p.subject}`, 'success');
                    v8Render();
                    return true;
                }
                if (p.kind === 'card') return window.createSRSCard(p.subject,p.front,p.back);
                return false;
            }

            // ============ Today screen rendering ============
            function getGreeting() {
                const h = new Date().getHours();
                if (h < 5) return 'Late night';
                if (h < 12) return 'Good morning';
                if (h < 17) return 'Good afternoon';
                if (h < 21) return 'Good evening';
                return 'Late evening';
            }

            function getCurrentBlock() {
                if (typeof scheduleData !== 'object' || typeof getCurrentDayKey !== 'function') return null;
                try {
                    const dayKey = getCurrentDayKey();
                    const slots = (scheduleData[dayKey] && scheduleData[dayKey].slots) || [];
                    const now = new Date();
                    const mins = now.getHours() * 60 + now.getMinutes();
                    for (const [idx,s] of slots.entries()) {
                        if(skippedSlots[dayKey+"-"+idx])continue;
                        const startStr = s.start || (s.time && s.time.split("-")[0]) || "";
                        const endStr = s.end || (s.time && s.time.split("-")[1]) || "";
                        if (!startStr || !endStr) continue;
                        const [sh, sm] = startStr.split(":").map(Number);
                        const [eh, em] = endStr.split(":").map(Number);
                        const sMin = sh * 60 + sm;
                        const eMin = eh * 60 + em;
                        if (mins >= sMin && mins < eMin) return { ...s, start: startStr, end: endStr, dayKey };
                    }
                } catch(e){}
                return null;
            }

            function getNextBlock() {
                if (typeof scheduleData !== 'object' || typeof getCurrentDayKey !== 'function') return null;
                try {
                    const dayKey = getCurrentDayKey();
                    const slots = (scheduleData[dayKey] && scheduleData[dayKey].slots) || [];
                    const now = new Date();
                    const mins = now.getHours() * 60 + now.getMinutes();
                    for (const [idx,s] of slots.entries()) {
                        if(skippedSlots[dayKey+"-"+idx])continue;
                        // Support both s.start and s.time (e.g. "6:30-7:00") formats
                        const timeStr = s.start || (s.time && s.time.split("-")[0]) || "";
                        if (!timeStr) continue;
                        const [sh, sm] = timeStr.split(":").map(Number);
                        const sMin = sh * 60 + sm;
                        if (sMin > mins) return { ...s, start: timeStr, end: (s.end || (s.time && s.time.split("-")[1]) || ""), dayKey };
                    }
                } catch(e){}
                return null;
            }

            function getDueCardsCount() {
                if (!window.v7 || !v7.srs) return 0;
                const now = Date.now();
                let n = 0;
                Object.values(v7.srs).forEach(deck => {
                    Object.values(deck).forEach(c => { if (c.due <= now) n++; });
                });
                return n;
            }

            function getTodoSummary() {
                if (typeof todos === 'undefined' || !Array.isArray(todos)) return { open: 0, top: '—', urgent: 0 };
                const open = todos.filter(t => !t.completed && !t.archived && !t.notDone && (!t.kind||t.kind==="study"));
                const now = Date.now();
                const today = new Date(); today.setHours(23,59,59,999);
                const urgent = open.filter(t =>
                    ['high','urgent'].includes(String(t.priority).toLowerCase()) ||
                    (t.dueDate && new Date(t.dueDate).getTime() <= today.getTime())
                );
                const top = urgent[0] || open[0];
                return {
                    open: open.length,
                    urgent: urgent.length,
                    top: top ? (top.task || top.text || top.title || 'Task') : 'all clear'
                };
            }

            function v8Render() {
              try {
                const greetEl = document.getElementById('v8Greeting');
                if (greetEl) {
                    const now = new Date();
                    const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
                    greetEl.textContent=getGreeting();
                    document.getElementById('deskDate').textContent=now.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
                    document.getElementById('deskClock').textContent=now.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
                }
                const ctx = document.getElementById('v8NowContext');
                if (ctx) {
                    const cur = getCurrentBlock();
                    if (cur) {
                        ctx.innerHTML = `Right now: <strong>${deskEscape(cur.subject || cur.title || cur.activity || 'block')}</strong> until <strong>${cur.end}</strong>`;
                    } else {
                        const next = getNextBlock();
                        if (next) ctx.innerHTML = `No active block · next: <strong>${deskEscape(next.subject || next.title || next.activity)}</strong> at <strong>${next.start}</strong>`;
                        else ctx.textContent = 'No more blocks today · free study time';
                    }
                }

                // Top suggestion
                let topSubject = firstSubject(), reasons = [];
                if (window.v7 && typeof v7 === 'object') {
                    // Read v7's current top from its DOM (already computed)
                    const subjEl = document.getElementById('suggestNextSubject');
                    if (subjEl && subjEl.textContent && subjEl.textContent !== '—') topSubject = subjEl.textContent;
                    const reasonChips = document.querySelectorAll('#suggestNextReason .reason-chip');
                    reasonChips.forEach(c => {
                        const text = c.textContent.trim();
                        // Skip placeholder chips that haven't been replaced by real data yet
                        if (!text || text === 'Loading…' || text === 'Loading...' || text === '—') return;
                        reasons.push({
                            text,
                            level: c.classList.contains('crit') ? 'crit' : c.classList.contains('warn') ? 'warn' : ''
                        });
                    });
                }
                // Or fall back to current block's subject
                const cur = getCurrentBlock();
                if (cur && cur.subject && typeof allocation === 'object' && allocation[cur.subject]) {
                    topSubject = cur.subject;
                    reasons = [{ text: 'matches current block', level: '' }];
                }

                if(!Object.hasOwn(allocation,topSubject)){topSubject=firstSubject();reasons=[]}
                if(window.manualSubject && Object.hasOwn(allocation,window.manualSubject)){topSubject=window.manualSubject;reasons=[]}
                const sSubj = document.getElementById('v8SuggestedSubject');
                const sReason = document.getElementById('v8SuggestedReason');
                const sIcon = document.getElementById('v8SuggestedIcon');
                if (sSubj) sSubj.textContent = topSubject==='Other'?'Free study':topSubject;
                if (sReason) sReason.innerHTML = reasons.map(r =>
                    `<span class="v8-reason-chip ${r.level}">${deskEscape(r.text)}</span>`
                ).join('') || '<span class="v8-reason-chip">on track</span>';
                if (sIcon) {
                    if (cur) sIcon.textContent = 'Live';
                    else if (reasons.some(r => r.level === 'crit')) sIcon.textContent = 'Priority';
                    else if (reasons.some(r => r.level === 'warn')) sIcon.textContent = 'Soon';
                    else sIcon.textContent = 'Ready';
                }
                v8._currentTop = topSubject;

                // Three cards
                const next = getNextBlock();
                const _nTitle = document.getElementById('v8NextTitle');
                const _nSub = document.getElementById('v8NextSub');
                if (_nTitle && _nSub) {
                    if (next) {
                        _nTitle.textContent = next.subject || next.title || next.activity || 'block';
                        _nSub.textContent = next.start + '–' + next.end + ' · ' + (next.type || '').toUpperCase();
                    } else {
                        _nTitle.textContent = 'No more blocks';
                        _nSub.textContent = 'rest of day is open';
                    }
                }

                const dueCards = getDueCardsCount();
                const reviewPill = document.getElementById('v8ReviewPill');
                if (reviewPill) {
                    reviewPill.textContent = dueCards;
                    reviewPill.classList.toggle('zero', dueCards === 0);
                }
                const _rvBody = document.getElementById('v8ReviewBody');
                if (_rvBody) _rvBody.textContent = dueCards === 0 ? 'No cards due' : `${dueCards} ${dueCards === 1 ? 'card' : 'cards'} ready to review`;
                const _rvSub = document.getElementById('v8ReviewSub');
                if (_rvSub) _rvSub.textContent = dueCards === 0 ? 'queue is clear' : 'open review';

                const ts = getTodoSummary();
                const todoPill = document.getElementById('v8TodosPill');
                if (todoPill) {
                    todoPill.textContent = ts.urgent || ts.open;
                    todoPill.classList.toggle('zero', ts.open === 0);
                }
                const _tdBody = document.getElementById('v8TodosBody');
                if (_tdBody) _tdBody.textContent = ts.open === 0 ? 'All clear' : ts.top;
                const _tdSub = document.getElementById('v8TodosSub');
                if (_tdSub) _tdSub.textContent = ts.open === 0 ? 'nothing waiting' : `${ts.urgent} urgent · ${ts.open} open`;

                // Nav badges
                const nb1 = document.getElementById('v8NavBadgeTodos');
                if (nb1) {
                    nb1.style.display = ts.urgent > 0 ? '' : 'none';
                    nb1.textContent = ts.urgent;
                }
                const nb2 = document.getElementById('v8NavBadgeReview');
                if (nb2) {
                    nb2.style.display = dueCards > 0 ? '' : 'none';
                    nb2.textContent = dueCards;
                }
                // Progress strip
                v8RenderProgress();
              } catch(e) { console.warn('v8Render error (non-fatal):', e.message); }
            }

            function v8RenderProgress() {
                // Studied today
                const studiedH = todayStats ? (todayStats.studied / 3600) : 0;
                const _rawGoal = (typeof getTodayGoal === 'function') ? getTodayGoal() : 0;
                let goalH = (_rawGoal > 0) ? _rawGoal : (typeof settings !== 'undefined' && settings.dailyGoal > 0 ? parseFloat(settings.dailyGoal) : 0);
                // Last resort: read directly from localStorage if still 0
                if (!goalH || goalH <= 0) {
                    try {
                        const _s = JSON.parse(localStorage.getItem('settings_v4') || '{}');
                        const _day = new Date().getDay();
                        const _byDay = _s.dailyGoalByDay || {};
                        goalH = parseFloat(_byDay[_day]) || parseFloat(_s.dailyGoal) || 8;
                    } catch(e) { goalH = 8; }
                }
                const pct = Math.min(100, goalH > 0 ? Math.round((studiedH / goalH) * 100) : 0);

                const studEl = document.getElementById('v8StatStudied');
                if (studEl) studEl.textContent = studiedH >= 1 ? studiedH.toFixed(1) + 'h' : Math.round(studiedH * 60) + 'm';
                const goalSubEl = document.getElementById('v8StatGoalSub');
                if (goalSubEl) goalSubEl.textContent = ' / ' + goalH + 'h';
                const barEl = document.getElementById('v8GoalBarFill');
                if(barEl){barEl.style.setProperty('--pct',pct+'%');barEl.textContent=pct+'%'}
                window.updateDesk?.(goalH);

                // Status text (now in label span)
                const statusEl = document.getElementById('v8StatGoalStatus');
                if (statusEl) statusEl.textContent = pct >= 100 ? 'goal met' : pct >= 60 ? 'almost there' : 'keep going';
                const chipEl = document.getElementById('v8StatGoalChip');
                if (chipEl) {
                    chipEl.classList.toggle('success', pct >= 100);
                    chipEl.classList.remove('accent');
                }

                // Streak
                const strEl = document.getElementById('v8StatStreak');
                if (strEl && studyStreak) strEl.textContent = studyStreak.current;
                const strSubEl = document.getElementById('v8StatStreakSub');
                if (strSubEl && studyStreak) {
                    strSubEl.textContent = studyStreak.longest > 0 ? 'best: ' + studyStreak.longest : 'days in a row';
                }

                // Sessions
                const sessEl = document.getElementById('v8StatSessions');
                if (sessEl) sessEl.textContent = (lobdellState && lobdellState.sessionsToday) || 0;

                // 7-day heatmap
                const heatEl = document.getElementById('v8HeatmapDays');
                if (heatEl) {
                    const dayLabels = ['Su','Mo','Tu','We','Th','Fr','Sa'];
                    const todayDate = new Date();
                    const cells = [];
                    for (let i = 6; i >= 0; i--) {
                        const d = new Date(todayDate);
                        d.setDate(d.getDate() - i);
                        const dateStr = d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
                        // Try both formats dailyHistory might use
                        const isoStr = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
                        const dayData = (dailyHistory || []).find(x => x.date === dateStr || x.date === isoStr || x.date === d.toDateString());
                        const hours = i===0?studiedH:Number(dayData?.hours)||0;
                        const isToday = i === 0;
                        const heat = hours === 0 ? 0 : hours < 1 ? 1 : hours < 3 ? 2 : hours < 5 ? 3 : 4;
                        cells.push(`
                            <div class="v8-heatmap-cell">
                                <div class="v8-heatmap-day-label">${dayLabels[d.getDay()]}</div>
                                <div class="v8-heatmap-dot heat-${heat}${isToday ? ' today-ring' : ''}" title="${hours.toFixed(1)}h"></div>
                                <div class="v8-heatmap-hours">${hours > 0 ? hours.toFixed(1)+'h' : '—'}</div>
                            </div>`);
                    }
                    heatEl.innerHTML = cells.join('');
                }

                // Subject progress bars
                const subjEl = document.getElementById('v8SubjRows');
                if (subjEl && typeof allocation === 'object') {
                    const subjects = Object.entries(allocation)
                        .filter(([k, v]) => k !== 'Other' && v.weeklyHours > 0)
                        .sort((a, b) => (b[1].studied / (b[1].weeklyHours * 3600)) - (a[1].studied / (a[1].weeklyHours * 3600)));
                    const rows = subjects.slice(0, 7).map(([code, s]) => {
                        const target = s.weeklyHours * 3600;
                        const p = target > 0 ? Math.min(100, Math.round((s.studied / target) * 100)) : 0;
                        const studH = (s.studied / 3600).toFixed(1);
                        return `<div class="v8-subj-row" onclick="jump('analytics')" title="${studH}h / ${s.weeklyHours}h target">
                            <div class="v8-subj-name">${deskEscape(code)}</div>
                            <div class="v8-subj-bar"><div class="v8-subj-bar-fill" style="width:${p}%"></div></div>
                            <div class="v8-subj-pct">${p}%</div>
                        </div>`;
                    }).join('');
                    subjEl.innerHTML = rows || '<div class="balanceStart">Set weekly targets to see your progress by subject.<button onclick="openSubjects()">Manage subjects →</button></div>';
                }
            }

            // ============ Tab routing with sub-tabs ============
            // Each main tab is { default: subId, subs: [{id, label, icon, sectionId}] }
            const TAB_CONFIG = {
                today: {
                    default: 'today',
                    subs: [{ id: 'today', label: 'Today', icon: '🏠', sectionId: 'v8Today' }]
                },
                plan: {
                    default: 'schedule',
                    subs: [
                        { id: 'schedule',   label: 'Schedule',   icon: '📅', sectionId: 'scheduleSection' },
                        { id: 'todos',      label: 'Todos',      icon: '✅', sectionId: 'todosSection', extraSectionIds: ['dailyGoalSection'] },
                        { id: 'timer',      label: 'Timer',      icon: '⏱️', sectionId: 'lobdellSection' },
                        { id: 'exams',      label: 'Exams',      icon: '🎯', sectionId: 'examSection' },
                        { id: 'attendance', label: 'Attendance', icon: '📋', sectionId: 'attendanceSection' },
                        { id: 'marks',      label: 'Marks',      icon: '🎓', sectionId: 'marksSection' }
                    ]
                },
                review: {
                    default: 'srs',
                    subs: [
                        { id: 'srs',       label: 'SRS',       icon: '🃏', sectionId: 'srsSection' },
                        { id: 'analytics', label: 'Analytics', icon: '📊', sectionId: 'analyticsSection' },
                        { id: 'logs',      label: 'Logs',      icon: '📜', sectionId: 'logsSection' }
                    ]
                },
                more: {
                    default: 'settings',
                    subs: [
                        { id: 'settings', label: 'Settings', icon: '⚙️', sectionId: 'settingsSection' }
                    ]
                }
            };
            // For backward compat — kept for any existing references
            const TAB_SECTIONS = {
                today:  ['v8Today'],
                plan:   ['scheduleSection', 'todosSection', 'lobdellSection', 'examSection', 'focusTodoSection', 'attendanceSection', 'marksSection'],
                review: ['srsSection', 'analyticsSection', 'logsSection'],
                more:   ['settingsSection']
            };

            // ===== Nav preferences: turn sections off, and reorder them =====
            // Sections you don't use go grey and drop to the end of the strip rather than
            // disappearing — clicking one asks whether you want it back.
            let v8NavPrefs = { off: {}, order: {} };
            function v8LoadNavPrefs() {
                try {
                    const raw = localStorage.getItem('v8_nav_prefs');
                    if (raw) {
                        const p = JSON.parse(raw);
                        v8NavPrefs = { off: p.off || {}, order: p.order || {} };
                    }
                } catch (e) {}
            }
            function v8SaveNavPrefs() {
                try { localStorage.setItem('v8_nav_prefs', JSON.stringify(v8NavPrefs)); } catch (e) {}
            }
            v8LoadNavPrefs();

            // Subs in display order: your saved order first, then anything new,
            // with the switched-off ones pushed to the back.
            function v8OrderedSubs(tab) {
                const config = TAB_CONFIG[tab];
                if (!config) return [];
                const saved = v8NavPrefs.order[tab] || [];
                const byId = {};
                config.subs.forEach(s => { byId[s.id] = s; });
                const out = [];
                saved.forEach(id => { if (byId[id]) { out.push(byId[id]); delete byId[id]; } });
                config.subs.forEach(s => { if (byId[s.id]) out.push(s); });
                const on = out.filter(s => !v8NavPrefs.off[s.id]);
                const off = out.filter(s => v8NavPrefs.off[s.id]);
                return on.concat(off);
            }
            function v8FirstEnabled(tab) {
                const subs = v8OrderedSubs(tab).filter(s => !v8NavPrefs.off[s.id]);
                return subs.length ? subs[0].id : (TAB_CONFIG[tab] ? TAB_CONFIG[tab].default : null);
            }

            // Always resolve the tab that actually owns this section, rather than trusting
            // whichever tab happens to be open — otherwise the "keep at least one" guard
            // checks the wrong list and can empty a tab completely.
            function v8TabOfSub(subId) {
                return Object.keys(TAB_CONFIG).find(t =>
                    (TAB_CONFIG[t].subs || []).some(s => s.id === subId)) || v8._currentTab;
            }

            window.v8NavDisable = function(subId) {
                const tab = v8TabOfSub(subId);
                const enabled = v8OrderedSubs(tab).filter(s => !v8NavPrefs.off[s.id]);
                if (enabled.length <= 1) { showToast('Keep at least one section in this tab', 'warning'); return; }
                const sub = (TAB_CONFIG[tab].subs || []).find(s => s.id === subId);
                v8NavPrefs.off[subId] = true;
                v8SaveNavPrefs();
                v8._currentSub[tab] = v8FirstEnabled(tab);
                v8GoTo(tab);
                showToast(`${sub ? sub.label : 'Section'} switched off — it's greyed at the end of the strip`, 'info');
            };

            window.v8NavEnable = function(subId) {
                const tab = v8TabOfSub(subId);
                delete v8NavPrefs.off[subId];
                v8SaveNavPrefs();
                v8._currentSub[tab] = subId;
                v8GoTo(tab);
                showToast('Back in use', 'success');
            };

            window.v8NavMove = function(subId, dir) {
                const tab = v8TabOfSub(subId);
                const list = v8OrderedSubs(tab).filter(s => !v8NavPrefs.off[s.id]).map(s => s.id);
                const i = list.indexOf(subId);
                const j = i + dir;
                if (i < 0 || j < 0 || j >= list.length) return;
                list.splice(j, 0, list.splice(i, 1)[0]);
                // Keep the switched-off ones after the active ones in the saved order
                v8NavPrefs.order[tab] = list.concat(v8OrderedSubs(tab).filter(s => v8NavPrefs.off[s.id]).map(s => s.id));
                v8SaveNavPrefs();
                renderSubNav(tab);
            };

            function renderSubNav(tab) {
                const wrap = document.getElementById('v8SubNav');
                if (!wrap) return;
                const config = TAB_CONFIG[tab];
                if (!config || tab === 'today' || config.subs.length <= 1) {
                    wrap.style.display = 'none';
                    wrap.innerHTML = '';
                    const b = document.getElementById('v8NavTools');
                    if (b) b.style.display = 'none';
                    return;
                }
                wrap.style.display = 'flex';
                const activeSub = v8._currentSub[tab] || config.default;
                const ordered = v8OrderedSubs(tab);
                wrap.innerHTML = ordered.map(s => {
                    const off = !!v8NavPrefs.off[s.id];
                    return `
                    <button class="v8-sub-item ${s.id === activeSub && !off ? 'active' : ''} ${off ? 'v8-sub-off' : ''}"
                            data-sub="${s.id}"
                            title="${off ? 'Not in use — click to turn it back on' : s.label}"
                            onclick="v8GoSub('${s.id}')">
                        <span class="v8-sub-icon">${s.icon}</span>
                        <span class="v8-sub-label">${s.label}</span>
                    </button>`;
                }).join('');

                // Control bar for whichever section you're in
                let tools = document.getElementById('v8NavTools');
                if (!tools) {
                    tools = document.createElement('div');
                    tools.id = 'v8NavTools';
                    wrap.parentNode.appendChild(tools);
                }
                const enabled = ordered.filter(s => !v8NavPrefs.off[s.id]);
                const cur = enabled.find(s => s.id === activeSub);
                if (!cur) { tools.style.display = 'none'; return; }
                const pos = enabled.indexOf(cur);
                tools.style.display = 'flex';
                tools.innerHTML = `
                    <span class="v8nt-label">${cur.icon} ${cur.label}</span>
                    <span class="v8nt-actions">
                        <button class="v8nt-btn" onclick="v8NavMove('${cur.id}', -1)" ${pos === 0 ? 'disabled' : ''} title="Move left">‹</button>
                        <button class="v8nt-btn" onclick="v8NavMove('${cur.id}', 1)" ${pos === enabled.length - 1 ? 'disabled' : ''} title="Move right">›</button>
                        <button class="v8nt-btn off" onclick="v8NavDisable('${cur.id}')" title="Switch this section off — it greys out and moves to the end">Hide section</button>
                    </span>`;
            }

            window.v8GoSub = function(subId) {
                const tab = v8._currentTab;
                if (!TAB_CONFIG[tab]) return;
                if (v8NavPrefs.off[subId]) {
                    const sub = (TAB_CONFIG[tab].subs || []).find(s => s.id === subId);
                    if (confirm(`${sub ? sub.label : 'This section'} is switched off. Start using it again?`)) {
                        v8NavEnable(subId);
                    }
                    return;
                }
                v8._currentSub[tab] = subId;
                try { localStorage.setItem('v8_last_sub_' + tab, subId); } catch(e) {}
                v8GoTo(tab); // re-route with the new sub
            };

            function v8GoTo(tab) {
                if (!TAB_CONFIG[tab]) tab = 'today';
                v8._currentTab = tab;
                // Persist so refresh restores the same tab
                try { localStorage.setItem('v8_last_tab', tab); } catch(e) {}
                // Mark active tab on body for CSS
                document.body.setAttribute('data-active-tab', tab);
                // Toggle main nav active
                document.querySelectorAll('.v8-nav-item').forEach(n => {
                    n.classList.toggle('active', n.dataset.tab === tab);
                });
                // Hide all sections
                document.querySelectorAll('.section.card-section, .section.v8-show').forEach(s => {
                    s.classList.remove('v8-show');
                });

                // Show only the active sub-section. If it's been switched off (or a stale
                // one was restored from storage), fall through to the first one still in use.
                const config = TAB_CONFIG[tab];
                let activeSub = v8._currentSub[tab] || config.default;
                if (v8NavPrefs.off[activeSub] || !config.subs.some(s=>s.id===activeSub)) {
                    activeSub = v8FirstEnabled(tab);
                    v8._currentSub[tab] = activeSub;
                }
                // Mark body with active sub for CSS-driven visibility
                document.body.setAttribute('data-active-sub', activeSub);
                const subConfig = config.subs.find(s => s.id === activeSub) || config.subs[0];
                if (subConfig) {
                    const sec = document.getElementById(subConfig.sectionId);
                    if (sec) {
                        sec.classList.add('v8-show');
                        // Force-expand if it was collapsed — in v8 there's no collapse UI
                        // Skip for SRS: secContent was intentionally hidden above; re-showing it causes blank space
                        const content = sec.querySelector('.section-content');
                        if (content) content.style.display = 'block';
                    }
                    if (Array.isArray(subConfig.extraSectionIds)) {
                        subConfig.extraSectionIds.forEach(extraId => {
                            const extra = document.getElementById(extraId);
                            if (extra) extra.classList.add('v8-show');
                        });
                    }
                }

                // Render the sub-nav strip
                renderSubNav(tab);

                // [FIX] Trigger content renders when navigating to review tab
                if(tab==='review'&&activeSub==='analytics'){
                    document.getElementById('smartSection')?.classList.add('v8-show');
                    document.getElementById('smartContent').style.display='block';
                }
                if (tab === 'review') {
                    setTimeout(() => {
                        if (typeof renderAll === 'function') {
                            try { renderAll(); } catch(e) {}
                        }
                    }, 80);
                }

                window.refreshShell?.(tab,activeSub);
                // Scroll to top always
                window.scrollTo({ top: 0, behavior: 'instant' });
            }

            // ============ Actions ============
            function v8StartSession(subject, minutes, quick = false) {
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
            }

            window.v8StartNow = function() {
                // Lobdell steps are fixed (30/12/5) — just start
                const subj = v8._currentTop || firstSubject();
                v8StartSession(subj, LOBDELL_STEPS[1].duration/60);
            };

            window.v8PickDifferent = function(){
                if(!subjectList.length)return openSubjects();
                document.getElementById('pickSubject').showModal();
            };
            window.v8Quick25 = function() {
                v8StartSession(v8._currentTop || firstSubject(), 25, true);
            };

            window.v8FreeFlow = function() {
                v8._currentSub.plan = 'timer';
                localStorage.setItem('v8_last_sub_plan', 'timer');
                v8GoTo('plan');
                if (!lobdellState.isRunning) document.getElementById('lobdellSubject')?.focus();
                showToast('Choose a subject and timer method, or open the stopwatch.', 'info');
            };

            window.v8OpenSchedule = function() { v8._currentSub.plan = 'schedule'; v8GoTo('plan'); };

            window.v8OpenReviews = function() {
                v8._currentSub.review = 'srs';
                if (typeof v7OpenReviewQueue === 'function') {
                    const due = getDueCardsCount();
                    if (due > 0) v7OpenReviewQueue();
                    else v8GoTo('review');
                } else {
                    v8GoTo('review');
                }
            };

            window.v8GoTo = v8GoTo;

            // Jump straight to a sub-section (e.g. Attendance, Timer) from
            // outside the app — used by the hub search results.
            window.v8GoToSub = function(tab, sub) {
                v8GoTo(tab);
                if (sub) {
                    setTimeout(() => { if (typeof v8GoSub === 'function') v8GoSub(sub); }, 60);
                }
            };

            // ============ Capture wiring ============
            window.v8RunCapture = function() {
                const input = document.getElementById('v8CaptureInput');
                if (!input || !input.value.trim()) return;
                const parsed = parseCapture(input.value);
                const ok = executeCapture(parsed);
                if (ok) {
                    input.value = '';
                    document.getElementById('v8CapturePreview').innerHTML = '';
                    setTimeout(v8Render, 100);
                }
            };

            // ============ Boot ============
            const v8 = {
                _currentTab: 'today',
                _currentSub: {
                    plan:   (() => { try { return localStorage.getItem('v8_last_sub_plan')   || 'schedule';  } catch(e) { return 'schedule';  } })(),
                    review: (() => { try { return localStorage.getItem('v8_last_sub_review') || 'srs';       } catch(e) { return 'srs';       } })(),
                    more:   (() => { try { return localStorage.getItem('v8_last_sub_more')   || 'settings'; } catch(e) { return 'settings'; } })()
                },
                _currentTop: null,
                _activeSubject: null
            };
            window.v8 = v8;

            function boot() {
                // Mark body
                document.body.classList.add('v8-active');

                // Belt-and-suspenders: wire nav with addEventListener too,
                // in case the inline onclick attributes hit a CSP or scope issue.
                document.querySelectorAll('.v8-nav-item').forEach(btn => {
                    if (btn.dataset.v8Wired || !['today','plan','review','more'].includes(btn.dataset.tab)) return;
                    btn.dataset.v8Wired = '1';
                    const tab = btn.dataset.tab;
                    if (!tab) return;
                    btn.addEventListener('click', (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        try { v8GoTo(tab); } catch (err) { console.error('v8 nav click error', err); }
                    });
                    // Touch support — fire on touchend so mobile feels instant
                    btn.addEventListener('touchend', (e) => {
                        e.preventDefault();
                        try { v8GoTo(tab); } catch (err) {}
                    }, { passive: false });
                });

                // Initial render — call AFTER loadSettings() so goal is always available
                // loadSettings() already triggers v8RenderProgress() via its own callback,
                // so we just need v8Render to fire after loadSettings completes.
                // We use a flag so loadSettings can signal readiness.
                window._v8SettingsReady = false;
                // Restore last open tab across refreshes
                let restoreTab = 'today';
                try {
                    const saved = localStorage.getItem('v8_last_tab');
                    if (saved && TAB_CONFIG[saved]) restoreTab = saved;
                } catch(e) {}
                v8GoTo(restoreTab);

                // Wire capture input
                const input = document.getElementById('v8CaptureInput');
                if (input) {
                    input.addEventListener('input', () => {
                        const parsed = parseCapture(input.value);
                        const preview = document.getElementById('v8CapturePreview');
                        if (preview) preview.innerHTML = describeParse(parsed);
                    });
                    input.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter') { e.preventDefault(); v8RunCapture(); }
                        if (e.key === 'Escape') { input.value = ''; document.getElementById('v8CapturePreview').innerHTML = ''; input.blur(); }
                    });
                }

                // Global / shortcut: focus capture
                document.addEventListener('keydown', (e) => {
                    if(e.defaultPrevented||e.target.closest('select,dialog,[role=dialog]'))return;
                    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
                        const target = e.target;
                        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
                        e.preventDefault();
                        v8GoTo('today');
                        const i = document.getElementById('v8CaptureInput');
                        if (i) i.focus();
                    }
                    // 1-4 to switch tabs (only when not in input)
                    if (['1','2','3','4'].includes(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
                        const target = e.target;
                        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
                        const tabs = ['today', 'plan', 'review', 'more'];
                        e.preventDefault();
                        v8GoTo(tabs[parseInt(e.key) - 1]);
                    }
                    // T/P/R/M letter shortcuts for tabs
                    const tabKeys = { d: 'today', p: 'plan', r: 'review', m: 'more' };
                    if (tabKeys[e.key.toLowerCase()] && !e.ctrlKey && !e.metaKey && !e.altKey) {
                        const target = e.target;
                        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
                        e.preventDefault();
                        v8GoTo(tabKeys[e.key.toLowerCase()]);
                    }
                });

                // Expose all boot-scoped functions globally
                window.v8Render = v8Render;
                window.v8RenderProgress = v8RenderProgress;
                window.getNextBlock = getNextBlock;
                window.getCurrentBlock = getCurrentBlock;
                window.getDueCardsCount = getDueCardsCount;
                window.getTodoSummary = getTodoSummary;
                window.getGreeting = getGreeting;
                // Initial render — use requestAnimationFrame to ensure all DOM elements are painted
                requestAnimationFrame(function() { requestAnimationFrame(v8Render); });

                // Refresh every 30s
                setInterval(() => { if (!document.hidden) v8Render(); }, 30000);
                document.addEventListener('visibilitychange', () => { if (!document.hidden) v8Render(); });
                // Also re-render after v7 refresh
                if (window.v7) {
                    const origRefresh = window.v7Refresh;
                    if (typeof origRefresh === 'function') {
                        window.v7Refresh = function() {
                            const r = origRefresh.apply(this, arguments);
                            v8Render();
                            return r;
                        };
                    }
                }

                // (A keyboard-shortcut tip toast used to pop here on every open.)

                // Deep-link handlers — supports #start, #capture, #review, #plan
                handleDeepLink();
                window.addEventListener('hashchange', handleDeepLink);
            }

            function handleDeepLink() {
                const hash = (location.hash || '').replace(/^#/, '').toLowerCase();
                if (!hash) return;
                // Allow query-style hash: #capture?q=mth%2030
                const [route, qs] = hash.split('?');
                const params = new URLSearchParams(qs || '');

                setTimeout(() => {
                    if (route === 'start') {
                        v8GoTo('today');
                        v8StartNow();
                    } else if (route === 'capture') {
                        v8GoTo('today');
                        const i = document.getElementById('v8CaptureInput');
                        if (i) {
                            i.focus();
                            const q = params.get('q');
                            if (q) {
                                i.value = q;
                                i.dispatchEvent(new Event('input'));
                            }
                        }
                    } else if (route === 'review') {
                        v8GoTo('review');
                        if (typeof v7OpenReviewQueue === 'function') v7OpenReviewQueue();
                    } else if (route === 'plan') {
                        v8GoTo('plan');
                    } else if (route === 'today' || route === 'more') {
                        v8GoTo(route);
                    } else if (route.startsWith('subject=')) {
                        const subj = route.split('=')[1].toUpperCase();
                        if (subj && typeof allocation === 'object' && allocation[subj]) {
                            v8StartSession(subj, LOBDELL_STEPS[1].duration/60);
                        }
                    }
                    // Clear hash so reload doesn't re-trigger
                    history.replaceState(null, '', location.pathname + location.search);
                }, 200);
            }

            let v8Booted = false;
            function bootAndUnveil() {
                if (v8Booted) return;
                v8Booted = true;
                try { boot(); } catch (e) { console.error('v8 boot error', e); }
                document.documentElement.classList.remove('v8-booting');
            }

            // Wait for v6 init to settle (it runs heavy work on DOMContentLoaded).
            // Use load event + a short delay so we don't race with v6's renderSchedule etc.
            if (document.readyState === 'complete') {
                setTimeout(bootAndUnveil, 100);
            } else {
                window.addEventListener('load', () => setTimeout(bootAndUnveil, 100));
                // Backup: also trigger on DOMContentLoaded after a longer delay if 'load' is slow
                document.addEventListener('DOMContentLoaded', () => setTimeout(bootAndUnveil, 800));
            }
            // Safety: ensure boot guard is removed even if everything above fails
            setTimeout(() => document.documentElement.classList.remove('v8-booting'), 800);

            // ── Unveil as soon as v8 is actually on screen ────────────────
            // The guard exists to hide the old v6 layout until v8 mounts. That
            // condition is met the instant v8's nav exists — but the code above
            // only unveils after boot() finishes ALL its work, which measured
            // ~950ms later. Result: a fully-built UI sat hidden behind a blank
            // screen for most of a second on every open.
            //
            // boot() yields between tasks, so a light poll can catch the moment
            // the nav appears. This can only ever reveal EARLIER, and only once
            // v8 is genuinely rendered, so the anti-flash guarantee is intact.
            (function unveilWhenReady() {
                function done() { document.documentElement.classList.remove('v8-booting'); }
                if (document.getElementById('v8Nav')) return done();

                // MutationObserver, not a timer: setTimeout/setInterval are
                // clamped to ~1s whenever the tab isn't visible, which would
                // make this fire far too late in exactly the case it matters.
                // Observers aren't throttled, so this reveals the instant v8
                // mounts.
                var mo = new MutationObserver(function () {
                    if (document.getElementById('v8Nav')) { mo.disconnect(); done(); }
                });
                mo.observe(document.documentElement, { childList: true, subtree: true });
                // Belt and braces: never leave the observer running forever.
                setTimeout(function () { mo.disconnect(); done(); }, 3000);
            })();
        })();
        // ============================================================
        // END v8.0
        // ============================================================
    

(function () {
  'use strict';
  function small() { return window.matchMedia('(max-width: 767px)').matches; }

  function revealActiveSub() {
    if (!small()) return;
    // the strip is the scroller, not the wrapper (see the CSS note above)
    var wrap = document.getElementById('v8SubNav');
    if (!wrap) return;
    var act = wrap.querySelector('.v8-sub-item.active');
    if (!act) return;
    var wr = wrap.getBoundingClientRect(), ar = act.getBoundingClientRect();
    if (ar.left < wr.left + 2 || ar.right > wr.right - 2) {
      // centre it when there's room, otherwise just bring it fully into view
      wrap.scrollTo({
        left: wrap.scrollLeft + (ar.left - wr.left) - (wr.width - ar.width) / 2,
        behavior: 'smooth'
      });
    }
  }

  function bind() {
    var wrap = document.getElementById('v8SubNav');
    if (!wrap || wrap.__mfBound) return;
    wrap.__mfBound = true;
    // The strip is re-rendered on tab changes, so watch for the class flipping
    // rather than binding to buttons that get replaced.
    new MutationObserver(function () { setTimeout(revealActiveSub, 60); })
      .observe(wrap, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
    revealActiveSub();
  }

  window.addEventListener('resize', revealActiveSub);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
  setTimeout(bind, 900);
  setTimeout(revealActiveSub, 1400);
})();


(function () {
  'use strict';

  // key -> the app function that reads it back into memory
  var LOADERS = {
    todosState_v4:       'loadTodosState',
    scheduleState_v4:    'loadScheduleState',
    exams_v1:            'loadExams',
    attendanceState_v1:  'loadAttendanceState',
    marksState_v1:       'loadMarksState',
    settings_v4:         'loadSettings',
    analyticsState_v4:   'loadAnalyticsState',
    lobdellState_v4:     'loadLobdellState',
    achievements_v1:     'loadAchievements',
    distractions_v1:     'loadDistractions',
    quickNotes_v1:       'loadQuickNotes',
    hourlyStudyData_v1:  'loadHourlyData',
    customTemplates_v1:  'loadCustomTemplates',
    subjectColors_v1:    'loadSubjectColors',
    subjectGrades_v1:    'loadSubjectGrades',
    scheduleAccuracy_v1: 'loadScheduleAccuracy',
    smartFeatures_v5:    'loadSmartFeatures',
    sessionGoal:         'loadSessionGoal',
    pomodoroVariant:     'loadPomodoroVariant',
    timerHistory_v1:     'loadTimerHistory',
    weeklyGoals_v1:      'loadWeeklyGoals'
  };

  // key -> the renderers that show it (loaders only hydrate, they don't draw)
  var RENDERERS = {
    todosState_v4:      ['renderTodos','renderAllocation','updateTopStats','renderTodoProgressBar',
                         'updateFocusTodoSection','updateTodoBadge','renderFocusMiniTodos'],
    scheduleState_v4:   ['renderSchedule','updateScheduleStats'],
    exams_v1:           ['renderExamCountdown'],
    attendanceState_v1: ['renderAttendanceCheckIn','updateAttendancePreview'],
    marksState_v1:      ['renderMarks'],
    subjectGrades_v1:   ['renderMarks'],
    scheduleAccuracy_v1:['updateScheduleAccuracyDisplay'],
    settings_v4:        ['updateTopStats']
  };

  function call(name) {
    var fn = window[name];
    if (typeof fn !== 'function') return;
    try {
      fn();
    } catch (e) {
      // Expected and harmless when that section isn't currently on screen —
      // e.g. updateScheduleStats() reaches into schedule DOM that only exists
      // on the Plan tab. The state is already re-hydrated, so the section
      // draws correctly from memory the moment you navigate to it.
      // console.debug rather than warn so it doesn't read as a fault.
      console.debug('[sync-rehydrate] skipped ' + name + '() — section not mounted', e && e.message);
    }
  }

  window.TRACKERS_SYNC_RERENDER = function (keys) {
    try { window.validateStudyStorage(keys && keys.length ? keys : undefined); } catch (error) { console.warn('Could not protect damaged sync records',error); }
    if (keys && keys.indexOf('shopping_list_v1') !== -1 && typeof refreshShoppingTodos === 'function') refreshShoppingTodos();
    if (keys && keys.indexOf('budget_v1') !== -1 && typeof refreshBudgetTodos === 'function') refreshBudgetTodos();
    // The subject list shapes the whole page, so a new one from another device reloads it,
    // unless a timer is running, in which case it applies next time the app opens.
    if (keys && keys.indexOf('study_subjects_v1') !== -1 && !(typeof activeTimerId !== 'undefined' && activeTimerId)) {
      location.reload();
      return;
    }
    // No key list (a full reconcile, say) → refresh everything we know about.
    if (!keys || !keys.length) keys = Object.keys(LOADERS);

    var drew = {};
    keys.forEach(function (k) {
      if (LOADERS[k]) call(LOADERS[k]);              // memory  ← localStorage
      (RENDERERS[k] || []).forEach(function (r) {    // screen  ← memory
        if (!drew[r]) { drew[r] = true; call(r); }
      });
    });

    // v7's smart engine and the v8 shell derive from the state above, so they
    // repaint last and only once.
    call('v7Refresh');
    call('v8Render');
  };
})();

const icons={"book-open": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-book-open\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M12 5v16\" />\n  <path d=\"M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z\" />\n</svg>", "sun": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-sun\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <circle cx=\"12\" cy=\"12\" r=\"4\" />\n  <path d=\"M12 2v2\" />\n  <path d=\"M12 20v2\" />\n  <path d=\"m4.93 4.93 1.41 1.41\" />\n  <path d=\"m17.66 17.66 1.41 1.41\" />\n  <path d=\"M2 12h2\" />\n  <path d=\"M20 12h2\" />\n  <path d=\"m6.34 17.66-1.41 1.41\" />\n  <path d=\"m19.07 4.93-1.41 1.41\" />\n</svg>", "moon": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-moon\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401\" />\n</svg>", "calendar-days": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-calendar-days\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M8 2v3\" />\n  <path d=\"M16 2v3\" />\n  <rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\" />\n  <path d=\"M3 9h18\" />\n  <path d=\"M8 13h.01\" />\n  <path d=\"M12 13h.01\" />\n  <path d=\"M16 13h.01\" />\n  <path d=\"M8 17h.01\" />\n  <path d=\"M12 17h.01\" />\n  <path d=\"M16 17h.01\" />\n</svg>", "panels-top-left": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-panels-top-left\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" />\n  <path d=\"M3 9h18\" />\n  <path d=\"M9 21V9\" />\n</svg>", "settings-2": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-settings-2\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M14 17H5\" />\n  <path d=\"M19 7h-9\" />\n  <circle cx=\"17\" cy=\"17\" r=\"3\" />\n  <circle cx=\"7\" cy=\"7\" r=\"3\" />\n</svg>", "layers": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-layers\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\" />\n  <path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\" />\n  <path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\" />\n</svg>", "search": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-search\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"m21 21-4.34-4.34\" />\n  <circle cx=\"11\" cy=\"11\" r=\"8\" />\n</svg>", "bell": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-bell\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M10.268 21a2 2 0 0 0 3.464 0\" />\n  <path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\" />\n</svg>", "layout-grid": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-layout-grid\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\" />\n  <rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\" />\n  <rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\" />\n  <rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\" />\n</svg>", "graduation-cap": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-graduation-cap\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z\" />\n  <path d=\"M22 10v6\" />\n  <path d=\"M6 12.5V16a6 3 0 0 0 12 0v-3.5\" />\n</svg>", "circle-check": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-circle-check\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <circle cx=\"12\" cy=\"12\" r=\"10\" />\n  <path d=\"m16 9-5.5 5.5L8 12\" />\n</svg>", "flame": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-flame\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4\" />\n</svg>", "timer": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-timer\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <line x1=\"10\" x2=\"14\" y1=\"2\" y2=\"2\" />\n  <line x1=\"12\" x2=\"15\" y1=\"14\" y2=\"11\" />\n  <circle cx=\"12\" cy=\"14\" r=\"8\" />\n</svg>", "play": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-play\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z\" />\n</svg>", "plus": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-plus\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M5 12h14\" />\n  <path d=\"M12 5v14\" />\n</svg>", "arrow-right": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-arrow-right\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M5 12h14\" />\n  <path d=\"m12 5 7 7-7 7\" />\n</svg>", "arrow-up-right": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-arrow-up-right\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M7 7h10v10\" />\n  <path d=\"M7 17 17 7\" />\n</svg>", "clock-3": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-clock-3\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <circle cx=\"12\" cy=\"12\" r=\"10\" />\n  <path d=\"M12 6v6h4\" />\n</svg>", "chevron-right": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-chevron-right\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"m9 18 6-6-6-6\" />\n</svg>", "chevron-down": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-chevron-down\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"m6 9 6 6 6-6\" />\n</svg>", "zap": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-zap\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z\" />\n</svg>", "target": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-target\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <circle cx=\"12\" cy=\"12\" r=\"10\" />\n  <circle cx=\"12\" cy=\"12\" r=\"6\" />\n  <circle cx=\"12\" cy=\"12\" r=\"2\" />\n</svg>", "notebook-pen": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-notebook-pen\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4\" />\n  <path d=\"M2 6h4\" />\n  <path d=\"M2 10h4\" />\n  <path d=\"M2 14h4\" />\n  <path d=\"M2 18h4\" />\n  <path d=\"M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z\" />\n</svg>", "chart-no-axes-column": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-chart-no-axes-column\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M5 21v-6\" />\n  <path d=\"M12 21V3\" />\n  <path d=\"M19 21V9\" />\n</svg>", "calendar-check": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-calendar-check\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M8 2v3\" />\n  <path d=\"M16 2v3\" />\n  <rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\" />\n  <path d=\"M3 9h18\" />\n  <path d=\"m9 15 2 2 4-4\" />\n</svg>", "list-checks": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-list-checks\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M13 5h8\" />\n  <path d=\"M13 12h8\" />\n  <path d=\"M13 19h8\" />\n  <path d=\"m3 17 2 2 4-4\" />\n  <path d=\"m3 7 2 2 4-4\" />\n</svg>", "command": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-command\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3\" />\n</svg>", "x": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-x\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M18 6 6 18\" />\n  <path d=\"m6 6 12 12\" />\n</svg>", "circle-help": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-circle-help\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <circle cx=\"12\" cy=\"12\" r=\"10\" />\n  <path d=\"M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5\" />\n  <path d=\"M12 17h.01\" />\n</svg>", "watch": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-watch\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M12 10v2.2l1.6 1\" />\n  <path d=\"m16.13 7.66-.81-4.05a2 2 0 0 0-2-1.61h-2.68a2 2 0 0 0-2 1.61l-.78 4.05\" />\n  <path d=\"m7.88 16.36.8 4a2 2 0 0 0 2 1.61h2.72a2 2 0 0 0 2-1.61l.81-4.05\" />\n  <circle cx=\"12\" cy=\"12\" r=\"6\" />\n</svg>", "sparkle": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-sparkle\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\" />\n</svg>", "coffee": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-coffee\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M10 2v2\" />\n  <path d=\"M14 2v2\" />\n  <path d=\"M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1\" />\n  <path d=\"M6 2v2\" />\n</svg>", "pencil-line": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-pencil-line\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M13 21h8\" />\n  <path d=\"m15 5 4 4\" />\n  <path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\" />\n</svg>", "equal": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-equal\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <line x1=\"5\" x2=\"19\" y1=\"9\" y2=\"9\" />\n  <line x1=\"5\" x2=\"19\" y1=\"15\" y2=\"15\" />\n</svg>", "settings": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-settings\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\" />\n  <circle cx=\"12\" cy=\"12\" r=\"3\" />\n</svg>", "library": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-library\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"m16 6 4 14\" />\n  <path d=\"M12 6v14\" />\n  <path d=\"M8 8v12\" />\n  <path d=\"M4 4v16\" />\n</svg>", "book-marked": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-book-marked\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M10 2v7.751a.25.25 0 0 0 .407.195l2.28-1.834a.5.5 0 0 1 .627 0l2.28 1.834A.25.25 0 0 0 16 9.751V2\" />\n  <path d=\"M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20\" />\n</svg>", "alarm-clock": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-alarm-clock\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <circle cx=\"12\" cy=\"13\" r=\"8\" />\n  <path d=\"M12 9v4l2 2\" />\n  <path d=\"M5 3 2 6\" />\n  <path d=\"m22 6-3-3\" />\n  <path d=\"M6.38 18.7 4 21\" />\n  <path d=\"M17.64 18.67 20 21\" />\n</svg>", "circle-play": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-circle-play\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M9 9.003a1 1 0 0 1 1.517-.859l4.997 2.997a1 1 0 0 1 0 1.718l-4.997 2.997A1 1 0 0 1 9 14.996z\" />\n  <circle cx=\"12\" cy=\"12\" r=\"10\" />\n</svg>", "activity": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-activity\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2\" />\n</svg>", "trending-up": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-trending-up\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M16 7h6v6\" />\n  <path d=\"m22 7-8.5 8.5-5-5L2 17\" />\n</svg>", "chart-column": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-chart-column\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M3 3v16a2 2 0 0 0 2 2h16\" />\n  <path d=\"M18 17V9\" />\n  <path d=\"M13 17V5\" />\n  <path d=\"M8 17v-3\" />\n</svg>", "check": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-check\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M20 6 9 17l-5-5\" />\n</svg>", "folder-open": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-folder-open\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2\" />\n</svg>", "keyboard": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-keyboard\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"20\"\n  height=\"20\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M10 8h.01\" />\n  <path d=\"M12 12h.01\" />\n  <path d=\"M14 8h.01\" />\n  <path d=\"M16 12h.01\" />\n  <path d=\"M18 8h.01\" />\n  <path d=\"M6 8h.01\" />\n  <path d=\"M7 16h10\" />\n  <path d=\"M8 12h.01\" />\n  <rect width=\"20\" height=\"16\" x=\"2\" y=\"4\" rx=\"2\" />\n</svg>"};const icon=name=>icons[name]||"";
const byId=id=>document.getElementById(id)
const topbar=document.createElement('header')
topbar.id='mast'
topbar.innerHTML='<div class="mast-inner"><button class="brand" onclick="v8GoTo(\'today\')"><i>'+icon('book-open')+'</i><span>Study Schedule <b>Pro</b></span></button><div id="utilities"><button id="colorSwitch" onclick="chooseMode(currentTheme===\'dark\'?\'light\':\'dark\')"></button></div></div>'
document.body.prepend(topbar)
const nav=byId('v8Nav'), utilities=byId('utilities')
utilities.before(nav)
const destinations={today:'panels-top-left',plan:'calendar-days',review:'layers',more:'settings'}
for(const [tab,name] of Object.entries(destinations)){
 const btn=nav.querySelector('[data-tab='+tab+']')
 btn.querySelector('.v8-nav-icon').innerHTML=icon(name)
 btn.setAttribute('aria-label',btn.querySelector('.v8-nav-label').textContent)
}
function mountUtilities(){
 for(const btn of nav.querySelectorAll('.hn-injected,.tsync-navdot,.tpush-navbell')){
  const label=btn.getAttribute('aria-label')||btn.title||'Sync'
  btn.title=label
  btn.setAttribute('aria-label',label)
  if(btn.classList.contains('hn-injected'))btn.innerHTML=icon(label==='Apps'?'layout-grid':'search')
  if(btn.classList.contains('tpush-navbell'))btn.insertAdjacentHTML('afterbegin',icon('bell'))
  utilities.append(btn)
 }
}
new MutationObserver(mountUtilities).observe(nav,{childList:true})
mountUtilities()
function paintMode(){
 syncMode()
 currentTheme=document.documentElement.dataset.mode
 document.body.classList.toggle('light-theme',currentTheme==='light')
 byId('themeMode').value=preferredMode()
 const next=currentTheme==='light'?'dark':'light'
 const b=byId('colorSwitch')
 b.innerHTML=icon(next==='light'?'sun':'moon')
 b.setAttribute('aria-label',b.title='Switch to '+next+' mode')
 document.querySelector('meta[name=theme-color]').content=currentTheme==='light'?'#f5f7fc':'#101420'
 for(const mode of ['Dark','Light'])byId('theme'+mode)?.classList.toggle('active',currentTheme===mode.toLowerCase())
}
function chooseMode(mode){
 localStorage.setItem('theme',mode)
 settings.themeMode=mode
 paintMode()
}
paintMode()
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',paintMode)
window.addEventListener('storage',e=>{if(e.key==='theme')paintMode()})
const sections={schedule:'schedule',todos:'todos',lobdell:'timer',exam:'exams',attendance:'attendance',marks:'marks',srs:'srs',analytics:'analytics',logs:'logs',settings:'settings',currentBlockBar:'today',dailyGoal:'todos',smart:'analytics'}
function jump(sub){
 const tab=sub==='today'?'today':sub==='settings'?'more':['analytics','logs','srs'].includes(sub)?'review':'plan'
 if(tab!=='today'){v8._currentSub[tab]=sub;localStorage.setItem('v8_last_sub_'+tab,sub)}
 v8GoTo(tab)
 if(document.body.dataset.activeSub!==sub)v8GoSub(sub)
}
function routeSection(section){
 const sub=sections[section.replace(/Section$/,'')]
 if(!sub)return false
 closeCommandPalette()
 jump(sub)
 if(section==='smartSection')byId('smartSection').scrollIntoView()
 return true
}
function openSubjects(){
 jump('settings')
 byId('subjectsEditor').scrollIntoView({block:'center'})
 byId('subjectsEditor').querySelector('input,button')?.focus({preventScroll:true})
}
for(const link of document.querySelectorAll('.skip-link'))link.onclick=e=>{
 e.preventDefault()
 if(link.hash!=='#main-content')jump(link.hash.slice(1).split('-')[0])
 byId('main-content').focus()
}
let refocus=false
byId('v8SubNav').addEventListener('click',()=>refocus=true,true)
function refreshShell(tab,sub){
 for(const item of document.querySelectorAll('#v8Nav button,#v8SubNav button')){
  if(item.classList.contains('active'))item.setAttribute('aria-current','page')
  else item.removeAttribute('aria-current')
 }
 if(refocus)byId('v8SubNav').querySelector('.active')?.focus({preventScroll:true})
 refocus=false
 if(tab==='today')window.v8Render?.()
 document.title=(sub==='srs'?'Flashcards':sub[0].toUpperCase()+sub.slice(1))+' · Study Schedule Pro'
}
document.addEventListener('keydown',e=>{
 if(['Enter',' '].includes(e.key)&&e.target.matches('[role=button][tabindex="0"]:not(button,a)')){
  e.preventDefault()
  e.target.click()
 }
})
function accessibleFields(root){
 for(const el of root.querySelectorAll('input:not([type=hidden]),select,textarea')){
  if(el.labels?.length||el.hasAttribute('aria-label')||el.hasAttribute('aria-labelledby'))continue
  const label=el.closest('.setting-item,.form-group')?.querySelector('label')
  if(label&&el.id&&!label.htmlFor){label.htmlFor=el.id;continue}
  const hint=el.placeholder||el.title||el.id.replace(/([A-Z])/g,' $1')||el.name||el.classList[0]
  if(hint)el.setAttribute('aria-label',hint.replace(/[-_]/g,' '))
 }
 for(const el of root.querySelectorAll('div[onclick]:not([role]),span[onclick]:not([role])')){
  if(!el.querySelector('button,input,select,textarea,a')&&!el.className.includes('overlay')&&!el.getAttribute('onclick').includes('stopPropagation')){el.tabIndex=0;el.setAttribute('role','button')}
 }
}
accessibleFields(document)
const dialogSelector='.sched-modal-overlay,.command-overlay.active,.modal-overlay,.modal.active,.auth-modal.active,.srs-modal.open,.srs-modal.active,.shortcuts-dialog.active,.srs-overlay.active,.shortcuts-overlay.active,.scrim'
let modal,opener
const focusables=el=>[...el.querySelectorAll('button:not(:disabled),input:not(:disabled),select,textarea,a[href],[tabindex="0"]')].filter(x=>x.getClientRects().length)
function checkModal(){
 const active=[...document.querySelectorAll(dialogSelector)].filter(x=>x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden').at(-1)
 if(active===modal)return
 if(modal&&!active&&opener?.isConnected&&document.activeElement===document.body)opener.focus({preventScroll:true})
 modal=active
 if(!modal)return
 if(!modal.contains(document.activeElement))opener=document.activeElement
 modal.setAttribute('role','dialog')
 modal.setAttribute('aria-modal','true')
 if(!modal.hasAttribute('aria-label'))modal.setAttribute('aria-label',modal.querySelector('h2,h3,[class*=title]')?.textContent||'Study options')
 if(!modal.contains(document.activeElement))focusables(modal)[0]?.focus({preventScroll:true})
}
new MutationObserver(changes=>{
 let check=false
 for(const change of changes){
  if(change.type==='attributes'){if(change.target===modal||change.target.matches(dialogSelector))check=true;continue}
  for(const node of change.addedNodes)if(node.nodeType===1){
   accessibleFields(node)
   if(node.matches(dialogSelector)||node.querySelector(dialogSelector))check=true
  }
 }
 if(check||modal&&!modal.isConnected)checkModal()
}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style']})
document.addEventListener('keydown',e=>{
 if(!modal)return
 const list=focusables(modal)
 if(e.key==='Tab'&&list.length){
  const i=list.indexOf(document.activeElement)
  if(i===-1||i===(e.shiftKey?0:list.length-1)){
   e.preventDefault();list[e.shiftKey?list.length-1:0].focus()
  }
 }
 if(e.key==='Escape'){
  const cancel=list.find(x=>/^(cancel|close|×|✕|✖|dismiss)$/i.test(x.textContent.trim()))
  if(cancel){e.stopImmediatePropagation();e.preventDefault();cancel.click()}
 }
},true)
for(const section of document.querySelectorAll('body > .card-section,body > #dailyGoalSection'))byId('main-content').append(section)

function deskEscape(value){
 const el=document.createElement('span')
 el.textContent=value
 return el.innerHTML
}
for(const i of document.querySelectorAll('[data-symbol]'))i.innerHTML=icon(i.dataset.symbol)
function editDeskGoal(){
 jump('settings')
 const input=byId('dailyGoal_'+new Date().getDay())||byId('dailyGoal')
 input?.scrollIntoView({block:'center'})
 input?.focus({preventScroll:true})
}
function runDeskCapture(){
 if(byId('v8CaptureInput').value.trim())v8RunCapture()
 else{byId('captureTips').hidden=false;byId('v8CaptureInput').focus()}
}
function openDeskTasks(){
 jump('todos')
 setTodoKind('study')
 filterTodos('all')
 clearSearch()
}
function updateDesk(){
 const has=subjectList.length>0
 const live=lobdellState.isRunning||lobdellState.isPaused
 byId('focusLabel').textContent=live?'Session in progress':has&&!window.manualSubject?'Best next move':'Focus session'
 byId('chooseLabel').textContent=has?'Change subject':'Add subjects'
 byId('subjectIcon').innerHTML=icon(has?'layers':'plus')
 byId('freeOption').hidden=false
 byId('freeOption').innerText=has?'Free study':'Free flow'
 byId('startLabel').textContent=live?'Open timer':'Start session'
 byId('v8SuggestedReason').hidden=!has||!!window.manualSubject||!byId('v8SuggestedReason').innerText.trim()||byId('v8SuggestedReason').textContent==='on track'
 byId('allocationHint').textContent=['focus','process','break'].map((x,i)=>Math.round(LOBDELL_STEPS[i+1].duration/60)+' min '+x).join(' · ')
 if(!getCurrentBlock()&&!getNextBlock()){
  byId('v8NextTitle').textContent='No upcoming blocks'
  byId('v8NextSub').textContent='Plan a study block'
 }else if(getCurrentBlock()){
  const block=getCurrentBlock()
  byId('v8NextTitle').textContent=block.activity||block.subject
  byId('v8NextSub').textContent='Now · until '+block.end
 }
 if(byId('v8TodosPill').textContent==='0'){
  byId('v8TodosBody').textContent='All caught up'
  byId('v8TodosSub').textContent='Add a task'
 }
 if(byId('v8ReviewPill').textContent==='0')byId('v8ReviewSub').textContent='Browse flashcards'
 byId('v8StatStreak').parentElement.title='Best streak: '+(studyStreak?.longest||0)+' days'
 byId('v8StatSessions').nextElementSibling.textContent=lobdellState.sessionsToday===1?'session':'sessions'
}
function deskInit(){
 const items=byId('subjectOptions')
 for(const key of Object.keys(allocation)){
  const btn=document.createElement('button')
  btn.textContent=key==='Other'?'Free study':key
  btn.onclick=()=>{window.manualSubject=key;byId('pickSubject').close();v8Render()}
  items.append(btn)
 }
 const sample=firstSubject()
 for(const value of ['todo: Read chapter 2 due tue','logged 45m '+sample,'card '+sample+' | Question | Answer',sample+' 30']){
  const btn=document.createElement('button')
  btn.textContent=value
  btn.onclick=()=>{const input=byId('v8CaptureInput');input.value=value;input.dispatchEvent(new Event('input'));input.focus();byId('captureTips').hidden=true}
  byId('captureTips').append(btn)
 }
}
deskInit()

// Only roll back keys that were changed by this action and have not been edited again.
function recoverableAction(name){
 const fn=window[name]
 if(typeof fn!=='function')return
 window[name]=function(...args){
  const keys=studyKeys.filter(k=>!k.startsWith('v8_last_'))
  const read=()=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)]))
  const before=read()
  const result=fn.apply(this,args)
  const after=read()
  const changed=keys.filter(k=>before[k]!==after[k])
  if(changed.length){
   const undo=()=>{
    if(changed.some(k=>localStorage.getItem(k)!==after[k]))return showToast('These records have changed since the edit. Your latest changes are safe.','warning')
    try{
     studyBackup.apply(Object.fromEntries(changed.map(k=>[k,before[k]])))
     location.reload()
    }catch{showToast('Unable to restore the records. Check available storage.','error')}
   }
   if(name==='saveSubjects'){
    try{sessionStorage.setItem('previousSubjects',JSON.stringify([before.study_subjects_v1,after.study_subjects_v1]))}catch{}
   }else showToast('Changes saved','info',{label:'Undo',fn:undo})
  }
  return result
 }
}
for(const name of ['deleteSemester','deleteMarksSubject','deleteComponent','deleteExam','removeExamTopic','marksScenarioDelete','v7DeleteDeadline','ttRemoveClass','ttRemoveMakeup','attRemoveResult','deleteSubject','deleteArchivedSubject','archiveSubject','deleteCustomTemplate','deleteSubtask','clearArchive','removeLink','confirmWeeklyReset','resetSettings','saveSubjects','copyDaySchedule'])recoverableAction(name)
try{
 const prev=sessionStorage.getItem('previousSubjects')
 if(prev){
  const [before,after]=JSON.parse(prev)
  sessionStorage.removeItem('previousSubjects')
  addEventListener('load',()=>showToast('Subjects saved','success',{label:'Undo',fn:()=>{
   if(localStorage.getItem('study_subjects_v1')!==after)return showToast('Your subjects have changed again','warning')
   localStorage.setItem('study_subjects_v1',before||'[]')
   location.reload()
  }}))
 }
}catch{}
function updatePreferences(){
 const accent=byId('accentColor').value
 const palette={purple:['#7041bf','#beabff'],green:['#087655','#62dbab'],pink:['#ab295d','#ff94c9'],orange:['#ad460a','#ffb681']}
 const colors=palette[accent]
 const style=document.body.style
 if(colors){style.setProperty('--blue',colors[+(document.documentElement.dataset.mode==='dark')]);style.setProperty('--action',colors[0])}
 else{style.removeProperty('--blue');style.removeProperty('--action')}
 document.body.classList.toggle('reduce-motion',!!(accessibilitySettings.reduceMotion||byId('reducedMotion')?.checked))
}
addEventListener('load',updatePreferences)
document.addEventListener('change',e=>{if(e.target.closest('#settingsSection'))updatePreferences()})
new MutationObserver(updatePreferences).observe(document.documentElement,{attributes:true,attributeFilter:['data-mode']})
const focusTodo=byId('focusTodoSection')
byId('todosContent')?.prepend(focusTodo)
byId('analyticsSection').after(byId('smartSection'))
byId('smartSection').querySelector('.section-title').textContent='Study insights'
byId('smartSection').querySelector('.section-subtitle').textContent='Subject balance, upcoming deadlines and focus history'
byId('settingsSection').querySelector('.section-header-actions')?.insertAdjacentHTML('beforeend','<button class="btn btn-secondary" onclick="event.stopPropagation();toggleShortcutsHelp()">Keyboard shortcuts</button>')
byId('logsSection').querySelector('.section-header-actions')?.insertAdjacentHTML('beforeend','<button class="btn btn-secondary" onclick="event.stopPropagation();showDailyReviewPrompt()">Daily review</button>')
byId('v8CaptureInput').placeholder=innerWidth<550?'Try “todo: Read”':'Add a task, log time or create a flashcard…'
