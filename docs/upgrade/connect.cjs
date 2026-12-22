// Fixture checks for the shared layer in src/connect.js.
const assert = require('node:assert/strict');
const { open, chromium } = require('./walk.cjs');
let page;
const results = [];
const check = async (name, fn) => {
    try { await fn(); results.push([name, true]); }
    catch (error) { results.push([name, false, error.message.split('\n').slice(0, 12).join(' | ')]); }
};
const seed = () => {
    localStorage.clear();
    const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    const at = h => { const d = new Date(Date.now() - h * 36e5); return localDate(d) + 'T' + d.toTimeString().slice(0, 8); };
    const one = at(.02), two = at(.05);
    set('study_subjects_v1', [{ code: 'CSE205', weeklyHours: 6 }, { code: 'MTH174', weeklyHours: 4 }]);
    set('subjectColors_v1', { CSE205: '#123456' });
    set('todosState_v4', { todos: [{ id: 11, task: 'Trees', subject: 'CSE205' }, { id: 12, task: 'Limits', subject: 'MTH174' }],
        allocation: { CSE205: { studied: 1800 }, MTH174: { studied: 600 } }, todayStats: { studied: 2400, tasksDone: 0, date: new Date().toDateString() } });
    set('exams_v1', [{ id: 21, subject: 'CSE205', name: 'MTE', date: '2027-02-01', topics: [] }]);
    set('quickNotes_v1', [{ id: 31, text: 'note', subject: 'CSE205' }]);
    set('studypro_v7_srs', { CSE205: { 1: { id: 1, front: 'q', back: 'a' } } });
    set('attendanceState_v1', { subjects: [{ id: 41, name: 'CSE205: Data Structures', history: [] }] });
    set('marksState_v1', { semesters: [{ id: 51, name: 'Sem 3', subjects: [{ id: 52, name: 'CSE205', credits: 4, components: [] }] }], improveThreshold: 7 });
    set('analyticsState_v4', { currentWeekSessions: [{ subject: 'CSE205', duration: 1800, timestamp: one }, { subject: 'MTH174', duration: 600, timestamp: two }], dailyHistory: [{ date: localDate(), hours: 2 / 3 }] });
    set('timerHistory_v1', [{ subject: 'CSE205', task: 'Trees', duration: 1800, timestamp: one }]);
};
(async () => {
    const browser = await chromium.launch();
    page = await open(browser, 1440, 'light');
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => { errors.push('native dialog: ' + d.message()); d.dismiss(); });
    let loads = 0;
    page.on('load', () => loads++);
    const reset = async () => { await page.evaluate(seed); await page.reload(); await page.waitForTimeout(700); loads = 0; };
    const get = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const run = (fn, arg) => page.evaluate(fn, arg);
    await reset();

    await check('migration adds stable ids and keeps custom colours', async () => {
        const list = await get('study_subjects_v1');
        assert.deepEqual(list.map(x => x.id), ['s-cse205', 's-mth174']);
        assert.equal(list[0].color, '#123456');
        assert.equal(list[0].weeklyHours, 6);
    });
    await check('backfill merges the old stores without double counting', async () => {
        const rows = await get('study_sessions_v1');
        assert.equal(rows.length, 2);
        assert.equal(rows.find(r => r.subject === 'CSE205').taskId, 11);
        assert.equal(rows.reduce((n, r) => n + r.durationSec, 0), 2400);
        const v7 = await run(() => v7.history.reduce((n, h) => n + h.durationSec, 0));
        assert.equal(v7, 2400);
    });
    await check('a second load changes nothing', async () => {
        const before = await run(() => ['study_subjects_v1', 'study_sessions_v1', 'study_ledger_meta_v1'].map(k => localStorage.getItem(k)));
        await page.reload(); await page.waitForTimeout(700);
        assert.deepEqual(await run(() => ['study_subjects_v1', 'study_sessions_v1', 'study_ledger_meta_v1'].map(k => localStorage.getItem(k))), before);
        loads = 0;
    });
    await check('rename carries every record and undo reverses it in place', async () => {
        const snap = () => run(() => Object.fromEntries(studyKeys.filter(k => !k.startsWith('v8_last')).map(k => [k, localStorage.getItem(k)])));
        const before = await snap();
        assert.equal((await run(() => Study.subjects.rename('s-cse205', 'CSE205A').ok)), true);
        const dump = await run(() => ({ t: todos.find(t => t.id === 11).subject, e: exams[0].subject, n: quickNotes[0].subject, s: Object.keys(v7.srs), a: allocation.CSE205A?.studied, old: 'CSE205' in allocation,
            m: JSON.parse(localStorage.marksState_v1).semesters[0].subjects[0].name, at: JSON.parse(localStorage.attendanceState_v1).subjects[0].name, l: Study.sessions.total({ subject: 'CSE205A' }), alias: Study.subjects.resolve('CSE205').match, usage: Study.subjects.usage('s-cse205') }));
        assert.deepEqual(dump, { t: 'CSE205A', e: 'CSE205A', n: 'CSE205A', s: ['CSE205A'], a: 1800, old: false, m: 'CSE205A', at: 'CSE205A: Data Structures', l: 1800, alias: 'alias',
            usage: { tasks: 1, exams: 1, cards: 1, notes: 1, sessions: 1, attendance: 1, marks: 1, blocks: 0 } });
        assert.equal(await run(() => Study.undo.last()), true);
        const after = await snap();
        for (const k in before) assert.deepEqual(JSON.parse(/^[[{]/.test(after[k] || '') ? after[k] : 'null'), JSON.parse(/^[[{]/.test(before[k] || '') ? before[k] : 'null'), k);
        assert.equal(await run(() => todos.find(t => t.id === 11).subject), 'CSE205');
        assert.equal(loads, 0);
    });
    await check('undo keeps unrelated later edits and refuses clashing ones', async () => {
        await reset();
        const r = await run(() => {
            const a = Study.undo.run('One', () => { todos.find(t => t.id === 11).task = 'Graphs'; saveTodosState(); });
            todos.find(t => t.id === 12).task = 'Series'; saveTodosState();
            const first = a.undo(), names = todos.map(t => t.task);
            const b = Study.undo.run('Two', () => { todos.find(t => t.id === 11).task = 'Heaps'; saveTodosState(); });
            todos.find(t => t.id === 11).task = 'Tries'; saveTodosState();
            return { first, names, second: b.undo(), last: todos.find(t => t.id === 11).task };
        });
        assert.deepEqual(r, { first: true, names: ['Trees', 'Series'], second: false, last: 'Tries' });
    });
    await check('time for an unknown subject is kept under Other', async () => {
        await reset();
        const r = await run(() => { const s = commitStats('NEW101', 900); return { subject: s.subject, text: s.subjectText, other: allocation.Other.studied, today: todayStats.studied, total: Study.sessions.total() }; });
        assert.deepEqual(r, { subject: 'Other', text: 'NEW101', other: 900, today: 3300, total: 3300 });
    });
    await check('corrections move every total, keep the original and undo', async () => {
        await reset();
        const r = await run(() => {
            const id = Study.sessions.list({ subject: 'CSE205' })[0].id;
            Study.sessions.correct(id, { durationSec: 1200, subject: 'MTH174' });
            const mid = { c: allocation.CSE205.studied, m: allocation.MTH174.studied, t: todayStats.studied, h: Math.round(dailyHistory.find(d => d.date === localDate()).hours * 3600), was: Study.sessions.get(id).corrections[0].was, w: currentWeekSessions.reduce((n, s) => n + s.duration, 0), v: v7.history.reduce((n, s) => n + s.durationSec, 0) };
            Study.undo.last();
            return { mid, c: allocation.CSE205.studied, t: todayStats.studied, v: v7.history.reduce((n, s) => n + s.durationSec, 0) };
        });
        assert.deepEqual(r, { mid: { c: 0, m: 1800, t: 1800, h: 1800, was: { subject: 'CSE205', durationSec: 1800 }, w: 1800, v: 1800 }, c: 1800, t: 2400, v: 2400 });
    });
    await check('a version 6 backup without the new stores restores and rebuilds them', async () => {
        await reset();
        const r = await run(() => {
            const file = studyBackup.payload();
            for (const k of ['study_sessions_v1', 'study_links_v1', 'study_ledger_meta_v1']) delete file.storage[k];
            studyBackup.apply(studyBackup.prepare(file));
            return ['study_sessions_v1', 'study_ledger_meta_v1'].map(k => localStorage.getItem(k));
        });
        assert.deepEqual(r, [null, null]);
        await page.reload(); await page.waitForTimeout(700);
        assert.equal((await get('study_sessions_v1')).length, 2);
        loads = 0;
    });
    await check('changes emit once per action with the right source', async () => {
        const r = await run(async () => {
            const seen = []; const off = Study.on('todosState_v4', e => seen.push(e.source));
            saveTodosState(); todos[0].task = 'Changed'; saveTodosState(); todos[0].task = 'Again'; saveTodosState();
            await new Promise(r => setTimeout(r, 20)); off(); return seen;
        });
        assert.deepEqual(r, ['local']);
    });
    await check('subject editor saves a swap of two names without a reload', async () => {
        await reset();
        const r = await run(() => {
            if (Study.replaced.has('F11')) Study.subjects.replaceAll([{ ...subjectList[0], code: 'MTH174' }, { ...subjectList[1], code: 'CSE205' }]);
            else { subjectDraftEdit(0, 'code', 'MTH174'); subjectDraftEdit(1, 'code', 'CSE205'); saveSubjects(); }
            return { t: todos.map(t => t.subject), s: subjectList.map(x => x.id + x.code), a: allocation.MTH174.studied };
        });
        assert.deepEqual(r, { t: ['MTH174', 'CSE205'], s: ['s-cse205MTH174', 's-mth174CSE205'], a: 1800 });
        assert.equal(loads, 0);
    });
    await check('archive and merge keep records', async () => {
        await reset();
        const r = await run(() => {
            Study.subjects.archive('s-mth174');
            const hidden = subjectList.length, sessions = Study.sessions.total({ subject: 'MTH174' });
            Study.undo.last();
            Study.subjects.move('s-mth174', 's-cse205');
            return { hidden, sessions, back: Study.subjects.list().length, studied: allocation.CSE205.studied, tasks: todos.map(t => t.subject) };
        });
        assert.deepEqual(r, { hidden: 1, sessions: 600, back: 1, studied: 2400, tasks: ['CSE205', 'CSE205'] });
    });
    await check('links add once, resolve from both ends and unlink', async () => {
        const r = await run(() => {
            const a = Study.links.add('prep', { kind: 'task', id: 11 }, { kind: 'exam', id: 21 }).link;
            Study.links.add('prep', { kind: 'task', id: 11 }, { kind: 'exam', id: 21 });
            const n = Study.links.all().length, other = Study.links.for('exam', 21)[0].other;
            Study.links.remove(a.id);
            return { n, other, left: Study.links.for('task', 11).length };
        });
        assert.deepEqual(r, { n: 1, other: { kind: 'task', id: 11 }, left: 0 });
    });
    await check('no page errors or native dialogs', async () => assert.deepEqual(errors, []));
    await browser.close();
    for (const [name, ok, why] of results) console.log((ok ? 'PASS ' : 'FAIL ') + name + (why ? '\n     ' + why : ''));
    process.exit(results.every(r => r[1]) ? 0 : 1);
})();
