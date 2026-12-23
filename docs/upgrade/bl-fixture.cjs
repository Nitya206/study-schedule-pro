// Disposable data and helpers for the backlog checks (bl-*.cjs).
// The clock is fixed at Wednesday 13 January 2027, 10:00. Every name and number is made up.
const assert = require('node:assert/strict');
const { open, go, chromium, url } = require('./walk.cjs');
const NOW = '2027-01-13T10:00:00';
const at = (date, time) => new Date(date + 'T' + time + ':00').getTime();
const parts = (id, list) => list.map(([label, weight, scored = null, total = null], i) => ({ id: id * 10 + i, label, weight, scored, total }));
const course = (id, name, credits, list, more = {}) => ({ id, name, credits, grade: '', reappear: false, reappearMode: false, chancesUsed: 0, chancesTotal: 5, locked: false, difficulty: 3, plannedRetake: null, components: parts(id, list), ...more });
const theory = (attendance, ca, mte, ete) => [['Attendance', 5, ...attendance], ['CA', 25, ...ca], ['Mid Term', 20, ...mte], ['End Term', 50, ...ete]];
const task = (id, title, more = {}) => ({ id, task: title, subject: 'SKYTEST', subjectId: 's-skytest', completed: false, priority: 'Medium', createdAt: '2027-01-08T08:00:00.000Z', dueDate: null, estimatedMinutes: 30, accumulatedSeconds: 0, ...more });
const block = (id, time, activity, type, more = {}) => ({ id, time, activity, type, ...more });
const session = (id, subject, date, time, minutes, more = {}) => ({ id, subject, subjectId: 's-' + subject.toLowerCase(), start: at(date, time), durationSec: minutes * 60, source: 'timer', createdAt: at(date, time), ...more });
const card = (id, front, back, more = {}) => ({ id, front, back, ef: 2.5, interval: 0, reps: 0, lapses: 0, due: at('2027-01-13', '00:00'), createdAt: 1, ...more });

function data() {
    return {
        study_subjects_v1: [
            { id: 's-skytest', code: 'SKYTEST', name: 'Sky Studies', weeklyHours: 6, credits: 4, type: 'theory' },
            { id: 's-mth401', code: 'MTH401', name: 'Discrete Mathematics', weeklyHours: 5, credits: 4, type: 'theory' },
            { id: 's-phy110', code: 'PHY110', name: 'Physics', weeklyHours: 0, credits: 3, type: 'theory_practical' }],
        settings_v4: { dailyGoal: 4, dailyGoalByDay: { 0: 4, 1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 4 }, planning: { start: '08:00', end: '22:00' } },
        study_ledger_meta_v1: { v: 1, week: '2027-01-11' },
        study_task_prefs_v1: { hintSeen: true },
        scheduleState_v4: { currentDay: 'wednesday', slotsByDay: {
            monday: [block('m1', '09:00-10:00', 'SKYTEST', 'class', { classType: 'L' }), block('m2', '18:00-19:00', 'SKYTEST', 'study')],
            tuesday: [block('u1', '22:30-01:00', 'MTH401', 'study', { overnight: true })],
            wednesday: [
                block('w0', '01:00-02:00', 'MTH401', 'study'), block('w1', '09:00-10:00', 'SKYTEST', 'class', { classType: 'L' }),
                block('w2', '10:00-11:00', 'SKYTEST', 'study'), block('w3', '10:30-11:30', 'MTH401', 'study'),
                block('w4', '12:00-12:30', 'Buffer', 'buffer', { adjustable: true }), block('w5', '14:00-16:00', 'PHY110', 'class', { classType: 'P' }),
                block('w6', '23:00-01:00', 'SKYTEST', 'study', { overnight: true })],
            thursday: [block('t1', '09:00-10:00', 'MTH401', 'class', { classType: 'L' })] } },
        study_term_v1: { current: 't', terms: [{ id: 't', name: 'Spring', start: '2027-01-04', end: '2027-04-30', holidays: [], overrides: [] }] },
        attendanceState_v1: { subjects: [
            { id: 1, name: 'SKYTEST: Sky Studies', present: 14, total: 20, goal: 75, currentPresent: 14, currentTotal: 20, futureTotal: 0, history: [] },
            { id: 2, name: 'MTH401: Discrete Mathematics', present: 8, total: 10, goal: 85, currentPresent: 8, currentTotal: 10, futureTotal: 10, history: [] },
            { id: 3, name: 'PHY110: Physics', present: 0, total: 0, goal: 75, currentPresent: 0, currentTotal: 0, futureTotal: 0, history: [] }], timetable: {}, dayLog: {}, makeups: {} },
        todosState_v4: { todos: [
            task(1, 'Undated reading'), task(2, 'Due today sheet', { dueDate: '2027-01-13', priority: 'High' }),
            task(3, 'Overdue lab file', { subject: 'PHY110', subjectId: 's-phy110', dueDate: '2027-01-10' }),
            task(4, 'Tomorrow quiz prep', { subject: 'MTH401', subjectId: 's-mth401', dueDate: '2027-01-14', dependsOn: '1' }),
            task(5, 'Weekly problem set', { dueDate: '2027-01-15', recurring: 'weekly', repeat: { days: [5] } }),
            task(6, 'Finished late', { dueDate: '2027-01-09', completed: true, completedAt: '2027-01-11T10:00:00.000Z' }),
            task(7, 'Return library book', { kind: 'other', subject: 'Other', subjectId: null })] },
        exams_v1: [
            { id: 21, subject: 'MTH401', subjectId: 's-mth401', name: 'Olympiad Qualifier', date: '2027-01-25', time: '10:00', cat: 'competitive', kind: 'custom', mode: 'theory', v: 2, topics: [{ id: 'x1', name: 'Graphs', done: false, confidence: 'low' }, { id: 'x2', name: 'Logic', done: true }] },
            { id: 22, subject: 'SKYTEST', subjectId: 's-skytest', name: 'Mid Term (Theory)', date: '2027-02-10', time: null, cat: 'regular', kind: 'mid', mode: 'theory', v: 2, topics: [] },
            { id: 23, subject: 'SKYTEST', subjectId: 's-skytest', name: 'CA 1', date: '2027-01-05', time: null, cat: 'regular', kind: 'ca1', mode: null, v: 2, topics: [] }],
        marksState_v1: { semesters: [
            { id: 1, name: 'Term 1', targetSGPA: null, subjects: [
                course(11, 'CSE101: Programming', 4, theory([5, 5], [20, 25], [10, 20], [31, 50])),
                course(12, 'MTH165: Maths', 4, theory([5, 5], [15, 25], [2, 20], [10, 50])),
                course(13, 'CHE110: Environment', 2, theory([5, 5], [20, 25], [14, 20], [36, 50]), { grade: 'A' })] },
            { id: 2, name: 'Term 2', targetSGPA: null, subjects: [
                course(21, 'SKYTEST: Sky Studies', 4, theory([5, 5], [22, 25], [16, 20], [40, 50])),
                course(22, 'MTH401: Discrete Mathematics', 4, theory([4, 5], [], [], [])),
                course(23, 'PHY110: Physics', 3, [['Attendance', 5, 5, 5], ['CA', 20, 18, 20], ['Mid Term', 15, 10, 15], ['End Term', 35], ['Practical End Term', 25]])] }], improveThreshold: 7 },
        studypro_v7_srs: {
            SKYTEST: { c1: card('c1', 'What is a cumulus?', 'A heap cloud'), c2: card('c2', 'What is a stratus?', 'A layer cloud', { interval: 6, reps: 2, lastAt: at('2027-01-07', '10:00') }) },
            MTH401: { c3: card('c3', 'Define a bijection', 'One to one and onto') } },
        study_reviews_v1: { v: 1, rows: [{ id: 'r1', cardId: 'c2', runId: 'n1', at: at('2027-01-07', '10:00'), rating: 3, ms: 4000 }], runs: [{ id: 'n1', start: at('2027-01-07', '10:00'), end: at('2027-01-07', '10:05'), sessionIds: [] }] },
        study_sessions_v1: [
            session('s1', 'SKYTEST', '2027-01-11', '18:00', 40, { taskId: 2 }), session('s2', 'MTH401', '2027-01-12', '19:00', 50),
            session('s3', 'SKYTEST', '2027-01-13', '08:00', 42), session('s4', 'PHY110', '2027-01-06', '17:00', 25), session('s5', 'SKYTEST', '2027-01-12', '21:00', 2)],
        quickNotes_v1: [{ id: 31, text: 'Ask about cloud charts', subject: 'SKYTEST', subjectId: 's-skytest', createdAt: '2027-01-12T09:05:00.000Z' }, { id: 32, text: 'Pigeonhole proof idea', subject: 'MTH401', subjectId: 's-mth401', createdAt: '2027-01-11T09:05:00.000Z' }],
        studypro_v7_deadlines: [{ id: 'd1', label: 'Sky report', subject: 'SKYTEST', date: '2027-01-12' }],
        distractions_v1: { count: 1, date: '2027-01-13', log: [{ id: 'k1', time: '2027-01-13T08:20:00.000Z', hour: 8 }] },
        dailyReviews_v1: [], analyticsState_v4: { currentWeekSessions: [], dailyHistory: [], weeklyReview: { workedWell: '', improve: '', focus: '' } }
    };
}

// Opens the app with the fixture. `extra` replaces whole keys, and null removes one. `now` moves the clock.
async function start(browser, { width = 1440, height, theme = 'dark', extra = {}, now = NOW } = {}) {
    const page = await open(browser, width, theme), errors = [], dialogs = [];
    if (height) await page.setViewportSize({ width, height });
    page.setDefaultTimeout(5000); page.setDefaultNavigationTimeout(45000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => { dialogs.push(d.type() + ': ' + d.message()); d.dismiss().catch(() => {}); });
    await page.clock.install({ time: new Date(now) });
    const run = (fn, arg) => page.evaluate(fn, arg);
    const tick = (ms = 400) => page.clock.runFor(ms);
    const app = {
        page, run, tick, errors, dialogs,
        reload: async () => { await page.reload(); await tick(1500); },
        seed: async (more = {}) => {
            const all = { ...data(), theme, ...extra, ...more };
            await run(() => { window.onpagehide = null; localStorage.clear(); sessionStorage.clear(); });
            await page.goto(url);
            await run(all => { localStorage.clear(); for (const [k, v] of Object.entries(all)) if (v !== null) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, all);
            await app.reload();
        },
        // sub is one of today, schedule, todos, timer, exams, attendance, marks, srs, analytics, logs, settings.
        view: async sub => { await run(s => { v8.visit = s; jump(s); }, sub); await tick(700); },
        store: key => run(k => JSON.parse(localStorage.getItem(k) || 'null'), key),
        undo: async () => { await run(() => Study.undo.last()); await tick(); },
        press: async (...keys) => { for (const k of keys) { await page.keyboard.press(k); await tick(150); } },
        text: selector => page.locator(selector).first().innerText(),
        focus: () => run(() => { const e = document.activeElement; return e ? (e.id || e.className || e.tagName) + ' ' + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 60) : ''; }),
        toast: () => run(() => [...document.querySelectorAll('#toastContainer > *')].map(e => e.innerText.replace(/\s+/g, ' ').trim())),
        close: () => page.context().close()
    };
    await app.seed();
    return app;
}

// Runs named checks, prints PASS or FAIL for each and sets the exit code.
function suite() {
    const results = [];
    const check = async (name, fn) => {
        try { await fn(); results.push(true); console.log('PASS', name); }
        catch (error) { results.push(false); console.log('FAIL', name, String(error.message).split('\n').slice(0, 12).join(' | ')); }
    };
    const finish = (...apps) => {
        const errors = apps.flatMap(a => a.errors), dialogs = apps.flatMap(a => a.dialogs);
        errors.forEach(e => console.log('ERROR', e)); dialogs.forEach(d => console.log('NATIVE DIALOG', d));
        const failed = results.filter(x => !x).length;
        console.log(`${results.length - failed} passed, ${failed} failed, ${errors.length} page errors, ${dialogs.length} native dialogs`);
        if (failed || errors.length || dialogs.length) process.exitCode = 1;
    };
    return { check, finish };
}
module.exports = { assert, chromium, go, url, NOW, at, parts, course, theory, task, block, session, card, data, start, suite };

// Run directly, it opens every section once and prints what each one says.
if (require.main === module) (async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    try {
        const app = await start(browser, { width: +process.env.WIDTH || 1440 });
        for (const sub of ['today', 'schedule', 'todos', 'timer', 'exams', 'attendance', 'marks', 'srs', 'analytics', 'logs', 'settings'])
            await check('the fixture opens in ' + sub, async () => { await app.view(sub); assert.equal(await app.run(() => document.body.dataset.activeSub), sub); if (process.env.SAY) console.log((await app.page.locator('main, #main-content').first().innerText()).slice(0, 1800)); });
        finish(app);
    } finally { await browser.close(); }
})();
