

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

