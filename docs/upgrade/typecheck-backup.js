

(function () {
    const arrays = ['study_subjects_v1','exams_v1','quickNotes_v1','timerHistory_v1','achievements_v1',
        'dailyReviews_v1','customTemplates_v1','lobdellSessions_v1','sessionRatings_v1',
        'studypro_v7_session_history','studypro_v7_deadlines','study_sessions_v1','study_links_v1','study_recent_v1','study_week_reviews_v1','study_log_checks_v1'];
    const objects = ['settings_v4','todosState_v4','scheduleState_v4','attendanceState_v1','lobdellState_v4',
        'analyticsState_v4','activeTimer','collapsedSections_v5','smartFeatures_v5','accessibilitySettings_v5',
        'hourlyStudyData_v1','distractions_v1','subjectColors_v1','scheduleAccuracy_v1','subjectGrades_v1',
        'weeklyGoals_v1','marksState_v1','studypro_v7_srs','studypro_v7_planned','v8_nav_prefs',
        'sectionLayout_v1','study_custom_timer','exam_view_v1','study_ledger_meta_v1',
        'study_task_prefs_v1','study_focus_prefs_v1','study_today_v1','study_schedule_dates_v1','study_term_v1','study_live_session_v1','study_reviews_v1','study_week_targets_v1'];
    const literals = ['lastDailyReview','hapticsEnabled','theme','timerSound','sessionGoal','fontSize','viewMode',
        'pomodoroVariant','v8_last_tab','v8_last_sub_plan','v8_last_sub_review','v8_last_sub_more','studypro_v7_state'];
    const keys = Object.freeze([...arrays,...objects,...literals]);
    // Stores added after version 6 shipped. Older backups restore without them and rebuild them.
    const newer = keys.filter(key => /^study_(sessions|links|recent|week_reviews|log_checks|ledger_meta|task_prefs|focus_prefs|today|schedule_dates|term|live_session|reviews|week_targets)_v1$/.test(key));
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
            case 'study_sessions_v1': return records(value) && value.every(session => string(session.id) && string(session.subject) && Number.isFinite(session.start) && Number.isFinite(session.durationSec));
            case 'study_recent_v1': case 'study_week_reviews_v1': case 'study_log_checks_v1': return records(value) && value.every(row => string(row.id));
            case 'study_schedule_dates_v1': return object(value) && validFields(value,['days']) && Object.values(value.days || {}).every(/** @param {any} day */ day => object(day) && validFields(day,['skips','shifts','buffers','outcomes']) &&
                optional(day.blocks, blocks => records(blocks) && blocks.every(block => string(block.id) && string(block.time))));
            case 'study_term_v1': return object(value) && records(value.terms) && value.terms.every(term => string(term.id) && string(term.start) && string(term.end) && records(term.holidays) && records(term.overrides));
            case 'study_live_session_v1': return object(value) && string(value.id) && records(value.segments);
            case 'study_reviews_v1': return object(value) && records(value.rows) && records(value.runs);
            case 'study_week_targets_v1': return object(value) && Object.values(value).every(/** @param {any} week */ week => object(week) && Object.values(week).every(hours => Number.isFinite(hours)));
            case 'study_task_prefs_v1': return object(value) && optional(value.views,records) && validFields(value,['weights','switches']);
            case 'study_focus_prefs_v1': return object(value) && validFields(value,['rules']);
            case 'study_today_v1': return object(value) && string(value.date) && records(value.notNow) && records(value.pins);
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
    // Fills the parts that a saved weekly review needs to be shown. A complete list comes back unchanged.
    /** @param {string} key @param {any} raw @returns {any} */
    function mend(key, raw) {
        if (key !== 'study_week_reviews_v1' || typeof raw !== 'string') return raw;
        /** @type {any} */
        let rows;
        try { rows = JSON.parse(raw); } catch (_) { return raw; }
        if (!records(rows)) return raw;
        const list = /** @param {any} value */ value => Array.isArray(value) ? value.filter(object) : [];
        const next = rows.map(/** @param {any} row */ row => {
            // Totals that were never saved stay out, so Logs can say so. A draft holds null here, and older versions of the app rely on that.
            const facts = !object(row.facts) || !row.savedAt && !Object.keys(row.facts).length ? null : {...row.facts,...Array.isArray(row.facts.subjects) && {
                subjects:list(row.facts.subjects).map(/** @param {any} item */ item => ({...item,subject:String(item.subject ?? 'Other'),
                    doneSec:Number.isFinite(item.doneSec) ? item.doneSec : 0,targetSec:Number.isFinite(item.targetSec) ? item.targetSec : 0}))}};
            return {...row,...(string(row.id) && !string(row.from) && {from:row.id}),facts,answers:object(row.answers) ? row.answers : {},versions:list(row.versions)};
        });
        const text = JSON.stringify(next);
        return text === JSON.stringify(rows) ? raw : text;
    }
    // Rows without a part that every section reads. Each is set aside by itself, so the rest of its list stays.
    /** @type {Record<string,[string,string,(row:any)=>boolean]>} */
    const whole = {
        study_links_v1: ['link between records','links between records',row => object(row) && (!!row.off || [row.from,row.to].every(end => object(end) && string(end.kind)))],
        dailyReviews_v1: ['daily review','daily reviews',row => object(row) && string(row.date) && !!row.date.trim()],
        exams_v1: ['exam','exams',object],
        study_sessions_v1: ['study session','study sessions',row => object(row) && string(row.id) && string(row.subject) && Number.isFinite(row.start) && Number.isFinite(row.durationSec)],
        study_week_reviews_v1: ['weekly review','weekly reviews',row => object(row) && string(row.id)],
        quickNotes_v1: ['note','notes',row => object(row) && string(row.text) && optional(row.subject,string)],
        todosState_v4: ['task','tasks',object]
    };
    // The lists inside a row: its field, its names and what each entry needs.
    /** @type {Record<string,[string,string,string,(entry:any)=>boolean]>} */
    const inner = {
        exams_v1: ['topics','exam topic','exam topics',topic => string(topic) || object(topic) && string(topic.name)],
        todosState_v4: ['subtasks','subtask','subtasks',step => string(step) || object(step)]
    };
    /** @param {string} key @param {any} raw @returns {{raw:any,aside:any[]}} */
    function sift(key, raw) {
        const none = {raw,aside:[]}, rule = whole[key];
        if (!rule || typeof raw !== 'string') return none;
        /** @type {any} */
        let stored;
        try { stored = JSON.parse(raw); } catch (_) { return none; }
        const held = key === 'todosState_v4', list = held ? stored?.todos : stored;
        if (!Array.isArray(list)) return none;
        /** @type {any[]} */
        const aside = [];
        /** @param {any} rows @param {string} one @param {string} many @param {number} n */
        const put = (rows,one,many,n) => { if (n) aside.push({key,raw:JSON.stringify(rows),one,many,n}); };
        const [one,many,good] = rule, bad = list.filter(row => !good(row));
        let rows = list.filter(good);
        put(bad,one,many,bad.length);
        if (inner[key]) {
            /** @type {any[]} */
            const lost = [];
            const [field,single,plural,fits] = inner[key];
            let n = 0;
            rows = rows.map(row => {
                if (!Array.isArray(row[field]) || row[field].every(fits)) return row;
                const off = row[field].filter(entry => !fits(entry));
                n += off.length;
                lost.push({...row,[field]:off});
                return {...row,[field]:row[field].filter(fits)};
            });
            put(lost,single,plural,n);
        }
        return aside.length ? {raw:JSON.stringify(held ? {...stored,todos:rows} : rows),aside} : none;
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
    // Adds entries to recovery, each once. Returns false when the browser has no room for them.
    /** @param {any[]} entries */
    function keep(entries) {
        const old = recovery(), next = [...old];
        for (const {key,raw,at} of entries) if (!next.some(entry => entry.key === key && entry.raw === raw)) next.push({key,raw,at:at || new Date().toISOString()});
        if (next.length === old.length) return true;
        try { localStorage.setItem(quarantineKey,JSON.stringify(next)); return true; } catch (_) { return false; }
    }
    /** @type {any[]} */
    let asideNow = [];
    function validateStored(changed = keys) {
        asideNow = [];
        for (const key of changed) {
            const raw = localStorage.getItem(key), rows = sift(key,raw), next = mend(key,rows.raw);
            // Rows leave their list only once recovery holds them.
            if (rows.aside.length && !keep(rows.aside)) continue;
            asideNow.push(...rows.aside);
            if (next !== raw) localStorage.setItem(key,next);
        }
        const invalid = changed.filter(key => keys.includes(key)).flatMap(key => {
            const raw = localStorage.getItem(key);
            return raw !== null && !valid(key,raw) ? [{key,raw,at:new Date().toISOString()}] : [];
        });
        if (!invalid.length) return [];
        // Keep the malformed input available for recovery before replacing it.
        if (!keep(invalid)) throw new Error('No room to keep damaged records');
        invalid.forEach(item => localStorage.removeItem(item.key));
        return invalid.map(item => item.key);
    }
    window.validateStudyStorage = validateStored;
    try {
        const removed = validateStored(), rows = asideNow;
        const said = rows.map(entry => entry.n + ' ' + (entry.n === 1 ? entry.one : entry.many)).join(', '), only = rows.length === 1 && rows[0].n === 1;
        if (removed.length || rows.length) window.addEventListener('load', () => setTimeout(() => {
            if (typeof showToast === 'function') showToast(
                removed.length ? 'Some saved records were damaged. The originals are included in your next backup.' :
                    'Incomplete and left out: ' + said + '. ' + (only ? 'It is' : 'They are') + ' included in your next backup.', 'warning');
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
        if (data.settings !== undefined) put('settings_v4',object(data.settings) ? {...existing('settings_v4'),...data.settings} : data.settings);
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
            if (!object(candidate) || !keys.every(key => newer.includes(key) || Object.hasOwn(candidate,key))) {
                throw new Error('The backup is incomplete');
            }
            const stored = candidate;
            values = Object.fromEntries(keys.map(key => {
                const raw = stored[key];
                if (raw != null && !string(raw)) throw new Error('Invalid saved record: ' + key);
                return [key,string(raw) ? raw : null];
            }));
        } else if (['4.0','5.0',4,5].some(version => version === data.version)) {
            values = legacy(data);
        } else {
            throw new Error('Unsupported backup version');
        }
        for (const [key,stored] of Object.entries(values)) {
            const raw = values[key] = mend(key,sift(key,stored ?? null).raw);
            if (raw !== null && !valid(key,raw)) throw new Error('Invalid saved record: ' + key);
        }
        return values;
    }
    /** @param {StudyStorageRecords} values */
    function apply(values) {
        const before = snapshot();
        /** @type {string[]} */
        const changed = [];
        try {
            for (const [key,value] of Object.entries(values)) {
                if (!keys.includes(key)) continue;
                if (value === before[key]) continue;
                value === null ? localStorage.removeItem(key) : localStorage.setItem(key,value);
                changed.push(key);
            }
        } catch(error) {
            // The first round puts each value back. The second frees the space of what is left, then tries again.
            const differs = () => changed.filter(key => localStorage.getItem(key) !== before[key]);
            for (const free of [false,true]) {
                const left = differs().reverse();
                if (free) for (const key of left) try { localStorage.removeItem(key); } catch (_) {}
                for (const key of left) try {
                    const old = before[key];
                    old === null ? localStorage.removeItem(key) : localStorage.setItem(key,old);
                } catch (_) {}
            }
            // Names the records that could not be put back, so nobody has to trust that all of them were.
            throw Object.assign(new Error(error instanceof Error ? error.message : String(error)),{differs:differs()});
        }
    }
    // The incomplete rows of a file, by kind and with their number.
    /** @param {any} data @returns {any[]} */
    const aside = data => {
        const old = data?.version !== 6, stored = old ? legacy(data) : data.storage;
        return Object.entries(stored || {}).flatMap(([key,raw]) => sift(key,raw).aside);
    };
    // What the file itself had set aside earlier.
    /** @param {any} data @returns {any[]} */
    const kept = data => (Array.isArray(data?.recovery) ? data.recovery : []).filter(/** @param {any} entry */ entry => object(entry) && keys.includes(String(entry.key)) && string(entry.raw));
    window.studyBackup = Object.freeze({payload,prepare,apply,aside,kept,keep});
    window.studyExportData = function () {
        try {
            const name = 'study-app-backup-' + localDate() + '.json';
            download(payload(),name);
            showToast('Download started: ' + name + ". Check your browser's downloads.",'info');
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

