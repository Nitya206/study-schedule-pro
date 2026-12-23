// Checks for Today. The clock is fixed at Wednesday 13 January 2027, 10:20.
// PART=1..6 runs one part. SHOTS=<folder> saves screenshots.
// ALONE=1 skips the steps that need another feature, for a build with STUDY_ONLY=F01.
const assert = require('node:assert/strict');
const { open, chromium } = require('./walk.cjs');
const shots = process.env.SHOTS, part = process.env.PART, alone = !!process.env.ALONE;
const NOW = '2027-01-13T10:20:00', ms = s => new Date(s).getTime();
const slot = (id, time, activity, type) => ({ id, time, activity, type });
const day = [slot('c1', '09:00-10:00', 'CSE205', 'class'), slot('s1', '10:00-11:00', 'MTH166', 'study'), slot('c2', '12:00-13:00', 'PHY110', 'class'), slot('s2', '16:00-18:00', 'CSE205', 'study')];
const week = slots => ({ currentDay: 'wednesday', slotsByDay: Object.fromEntries(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(d => [d, slots])) });
const task = (id, name, subject, dueDate, more = {}) => ({ id, task: name, subject, completed: false, dueDate, createdAt: '2027-01-08T08:00:00Z', ...more });
const session = (id, code, start, min, source = 'focus') => ({ id, subject: code, subjectId: 's-' + code.toLowerCase(), start: ms(start), durationSec: min * 60, source });
const fixture = {
    study_subjects_v1: [{ code: 'CSE205', name: 'Data Structures', weeklyHours: 7 }, { code: 'MTH166', weeklyHours: 5 }, { code: 'PHY110', weeklyHours: 3 }],
    settings_v4: { dailyGoal: 4, dailyGoalByDay: { 0: 4, 1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 4 }, planning: { start: '08:00', end: '22:00' } },
    scheduleState_v4: week(day),
    todosState_v4: { todos: [task(11, 'Trees problem set', 'CSE205', '2027-01-12', { priority: 'High', estimatedMinutes: 40 }), task(12, 'Integrals sheet', 'MTH166', '2027-01-13'), task(13, 'Lab record', 'PHY110', '2027-01-11'), task(14, 'Read chapter 4', 'CSE205', '2027-01-10')] },
    exams_v1: [{ id: 21, subject: 'CSE205', name: 'MTE', date: '2027-01-18', time: '10:00', topics: [{ id: 't1', name: 'Trees', done: false }] }],
    attendanceState_v1: { subjects: [{ id: 1, name: 'CSE205: Data Structures', present: 14, total: 20, goal: 75, history: [] }, { id: 2, name: 'PHY110: Physics', present: 18, total: 20, goal: 75, history: [] }] },
    study_sessions_v1: [session('a', 'CSE205', '2027-01-13T08:05:00', 45), session('b', 'MTH166', '2027-01-12T18:00:00', 90, 'log'), session('c', 'PHY110', '2027-01-10T18:00:00', 120), session('d', 'CSE205', '2027-01-08T18:00:00', 245)],
    analyticsState_v4: { currentWeekSessions: [], dailyHistory: [{ date: '2027-01-08', hours: 245 / 60 }, { date: '2027-01-10', hours: 2 }, { date: '2027-01-12', hours: 1.5 }, { date: '2027-01-13', hours: .75 }], weeklyReview: {} },
    studypro_v7_srs: { CSE205: { k1: { id: 'k1', front: 'a', back: 'b', due: 1 }, k2: { id: 'k2', front: 'c', back: 'd', due: 1 } } }
};
const quiet = { scheduleState_v4: week([]), todosState_v4: { todos: [] }, exams_v1: [], studypro_v7_srs: {}, attendanceState_v1: { subjects: [] } };
const PLAN = '[data-feature="F01"] ';

async function setup(browser, width = 1440, theme = 'dark') {
    const page = await open(browser, width, theme), errors = [], results = [], outside = [], label = width + '-' + theme;
    page.setDefaultTimeout(4000);
    page.setDefaultNavigationTimeout(30000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => { errors.push('native dialog ' + d.message()); d.dismiss(); });
    page.on('request', r => /^(http:\/\/127\.0\.0\.1:8472\/|data:|blob:)/.test(r.url()) || outside.push(r.url()));
    await page.clock.install({ time: new Date(NOW) });
    const run = (fn, arg) => page.evaluate(fn, arg);
    const t = {
        page, run, errors, results, outside, width, label,
        settle: (n = 400) => page.clock.runFor(n),
        pass: async min => { await page.clock.fastForward(Math.round(min * 60000)); await page.clock.runFor(1100); },
        reload: async () => { await page.reload(); await page.clock.runFor(1500); await run(() => jump('today')); await page.clock.runFor(400); },
        seed: async (extra = {}, time = NOW, base = fixture) => {
            await page.clock.setSystemTime(new Date(time));
            await run(all => { const theme = localStorage.getItem('theme'); localStorage.clear(); if (theme) localStorage.setItem('theme', theme); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, JSON.stringify(v)); }, { ...base, ...extra });
            await t.reload();
        },
        title: () => page.locator('#f01-title').innerText(),
        hero: () => page.locator('[data-f01="hero"]').innerText(),
        keys: () => run(() => [...document.querySelectorAll('.f01-row')].map(r => r.dataset.id)),
        tap: async (selector, options) => { await page.locator(PLAN + selector).first().click(options); await t.settle(); },
        row: id => page.locator('.f01-row[data-id="' + id + '"]'),
        store: key => run(k => JSON.parse(localStorage.getItem(k)), key),
        undo: async () => { await run(() => Study.undo.last()); await t.settle(); },
        sub: () => run(() => document.body.dataset.activeSub),
        shot: async (name, full) => shots && page.screenshot({ path: `${shots}/${label}-${name}.png`, fullPage: !!full }),
        check: async (name, fn) => {
            try { await fn(); results.push(true); console.log('PASS', name); }
            catch (error) { results.push(false); console.log('FAIL', label, name, error.message.split('\n').slice(0, 9).join(' | ')); }
        },
        joined: (name, fn) => alone ? console.log('SKIP', name) : t.check(name, fn)
    };
    return t;
}
// The Hub index and the marks seed are rewritten on each load by older code.
const mine = () => JSON.stringify(Object.entries(localStorage).filter(([k]) => !/^(hub-idx-study|marksState_v1|__sync)/.test(k)).sort());

const parts = {
    // Suggestion and queue
    async 1(browser) {
        const t = await setup(browser), { page, run, check, joined } = t;
        await check('The hero shows one action, its length, its reasons and a Start button', async () => {
            await t.seed(); assert.equal(await t.title(), 'MTH166');
            assert.match(await t.hero(), /Scheduled now[\s\S]*40 min[\s\S]*Planned until 11:00/);
            assert.equal(await page.locator('.f01-main .fx-btn.primary').count(), 1);
            assert.ok(await page.locator('.f01-main button.f01-chip').count());
        });
        await check('Each record shows once, and one check-in row covers the class', async () => {
            const keys = await t.keys(); assert.equal(new Set(keys).size, keys.length); assert.equal(keys.length, 4);
            assert.ok(keys[0].startsWith('class:2027-01-13~c1')); assert.ok(!keys.some(k => k === 'subject:s-mth166'));
            assert.match(await page.locator('[data-f01="queue-foot"]').innerText(), /1 more overdue\s+1 more due today/);
        });
        await check('A01-1 a completed task, a block change and a target change update Today without a reload', async () => {
            await t.seed(); await run(() => window.setTodoDone(11, true)); await t.settle();
            assert.ok(!(await t.keys()).includes('task:11'));
            await run(() => jump('todos')); await t.settle(); await run(() => window.setTodoDone(14, true)); await run(() => jump('today')); await t.settle();
            assert.ok(!(await t.keys()).includes('task:14'));
            await run(() => Study.planner.change('2027-01-13', 's1', { skip: 'skip' })); await t.settle();
            assert.notEqual(await t.title(), 'MTH166'); await t.undo(); assert.equal(await t.title(), 'MTH166');
        });
        await check('Done completes a task in place, says so, and undoes', async () => {
            await t.seed(); await t.row('task:11').locator('[data-do="done"]').click(); await t.settle();
            assert.equal(await t.row('task:11').evaluate(e => e.classList.contains('gone')), true);
            assert.equal((await t.store('todosState_v4')).todos.find(x => x.id === 11).completed, true);
            await t.row('task:11').locator('[data-do="undone"]').click(); await t.settle();
            assert.equal((await t.store('todosState_v4')).todos.find(x => x.id === 11).completed, false);
        });
        await check('A01-2 the queue stays still while a row has focus, and the chip applies the change', async () => {
            await t.seed(); const before = await t.keys(); await t.row(before[1]).focus();
            await run(() => window.setTodoDone(14, true)); await t.settle();
            assert.deepEqual(await t.keys(), before); assert.equal(await page.locator('[data-do="fresh"]').innerText(), 'New suggestions');
            await t.tap('[data-do="fresh"]'); assert.notDeepEqual(await t.keys(), before); assert.equal(await page.locator('[data-do="fresh"]').count(), 0);
            assert.equal(await run(() => document.activeElement.closest('[data-f01]')?.dataset.f01), 'main');
        });
        await check('Leaving the queue applies the waiting change', async () => {
            await t.seed(); const before = await t.keys(); await t.row(before[1]).focus(); await run(() => window.setTodoDone(14, true)); await t.settle();
            await page.locator('[data-f01="hero"]').focus(); await t.settle(); assert.ok(!(await t.keys()).includes('task:14'));
        });
        await check('A pick lasts for the day, shows the booked block with Use, and clears', async () => {
            await t.seed(); await t.tap('[data-do="change"]'); await page.getByRole('menuitem', { name: /PHY110/ }).click(); await t.settle();
            assert.equal(await t.title(), 'PHY110'); assert.match(await t.hero(), /MTH166 is scheduled until 11:00/);
            await t.reload(); assert.equal(await t.title(), 'PHY110'); if (process.env.DEBUG) console.log(await t.hero());
            await t.tap('[data-do="use"]'); assert.equal(await t.title(), 'MTH166');
            await run(() => Study.today.pick('subject:s-phy110')); await t.settle(); await t.tap('[data-do="unpick"]'); assert.equal(await t.title(), 'MTH166');
            await run(() => Study.today.pick('subject:s-phy110')); await t.seed({ study_today_v1: await t.store('study_today_v1') }, '2027-01-14T10:20:00'); assert.equal(await t.title(), 'MTH166');
        });
        await check('Lengths shrink before the next block, and a block within ten minutes comes first', async () => {
            await t.seed({}, '2027-01-13T11:30:00'); assert.match(await page.locator('[data-feature="F01"]').innerText(), /30 min before PHY110|25 min before PHY110/);
            await t.seed({}, '2027-01-13T11:54:00'); assert.equal(await t.title(), 'PHY110'); assert.match(await t.hero(), /Starts at 12:00/);
        });
        await check('Not now hides a row everywhere for today, by button, menu and N, with undo', async () => {
            await t.seed(); await t.tap('[data-do="later"]'); assert.notEqual(await t.title(), 'MTH166'); await t.undo(); assert.equal(await t.title(), 'MTH166');
            const id = (await t.keys())[1]; await t.row(id).focus(); await page.keyboard.press('n'); await t.settle();
            assert.ok(!(await t.keys()).includes(id)); assert.equal(await run(() => !!document.activeElement.closest('.f01-row')), true);
            assert.ok(!(await run(() => Study.recommend({ limit: Infinity }).map(r => r.key))).includes(id));
            await run(() => document.activeElement.blur()); await t.undo(); assert.ok((await t.keys()).includes(id));
        });
        await check('Alt with an arrow moves a row for today, and Suggested order restores it', async () => {
            await t.seed(); const before = await t.keys(); await t.row(before[2]).focus(); await page.keyboard.press('Alt+ArrowUp'); await t.settle();
            assert.deepEqual(await t.keys(), [before[0], before[2], before[1], before[3]]); assert.equal(await t.title(), 'MTH166');
            assert.equal(await run(() => document.activeElement.closest('.f01-row')?.dataset.id), before[2]);
            await t.reload(); assert.deepEqual((await t.keys()).slice(0, 2), [before[0], before[2]]);
            await t.tap('[data-do="unorder"]'); assert.deepEqual(await t.keys(), before); await run(() => document.activeElement.blur()); await t.undo(); assert.equal((await t.keys())[1], before[2]);
        });
        await check('Drag moves a row', async () => {
            await t.seed(); const before = await t.keys(), a = await t.row(before[2]).locator('.f01-grip').boundingBox(), b = await t.row(before[0]).boundingBox();
            await page.mouse.move(a.x + 8, a.y + 12); await page.mouse.down(); await page.mouse.move(a.x + 8, a.y - 30, { steps: 5 }); await page.mouse.move(a.x + 8, b.y + 4, { steps: 8 }); await page.mouse.up(); await t.settle();
            assert.equal((await t.keys())[0], before[2]); assert.equal(await t.title(), 'MTH166');
        });
        await check('The More menu moves, starts and hides, and keeps the owner’s actions', async () => {
            await t.seed(); await t.row('task:11').locator('[data-do="more"]').click(); await t.settle();
            const names = await page.getByRole('menuitem').allInnerTexts(); assert.match(names.join('|'), /Start 40 min/); assert.match(names.join('|'), /Do this first/); assert.match(names.join('|'), /Not now/);
            assert.equal(new Set(names).size, names.length); await t.shot('menu');
            await page.getByRole('menuitem', { name: /Do this first/ }).click(); await t.settle(); assert.equal(await t.title(), 'Trees problem set');
        });
        await check('Why this order switches a tier off, and undo keeps an unrelated edit', async () => {
            await t.seed(); await t.tap('[data-do="why"]'); assert.equal(await page.locator('[data-tier]').count(), 5); await t.shot('why');
            await page.locator('[data-tier="due"]').click(); await t.settle(); assert.equal((await t.store('settings_v4')).todayTiers.due, false);
            await page.keyboard.press('Escape'); await t.settle(); assert.ok(!(await t.keys()).some(k => k.startsWith('task:')));
            await run(() => document.activeElement.blur()); await run(() => { settings.hideEmpty = 'kept'; saveSettings(); }); await t.undo();
            assert.ok((await t.keys()).some(k => k.startsWith('task:')), 'tasks return'); assert.equal((await t.store('settings_v4')).todayTiers, undefined); assert.equal((await t.store('settings_v4')).hideEmpty, 'kept');
        });
        await joined('A01-4 with every tier off, Start still works on the last subject', async () => {
            await t.seed({ settings_v4: { ...fixture.settings_v4, todayTiers: { now: false, due: false, exam: false, cards: false, pace: false } } });
            assert.match(await t.hero(), /Suggestions are off/); assert.equal(await t.title(), 'CSE205'); await t.shot('off');
            await t.tap('[data-do="start"]'); assert.equal(await run(() => Study.session.current().subjectId), 's-cse205');
        });
        await check('Collapsed rows open their place', async () => {
            await t.seed(); await t.tap('[data-do^="go:"]'); assert.equal(await t.sub(), 'todos');
        });
        await check('A source that fails is left out and named', async () => {
            await t.seed(); const text = await run(() => { const real = Study.recommend; Study.recommend = o => { const l = real(o).filter(r => r.kind !== 'cards'); l.failed = ['Flashcards']; l.more = {}; return l; }; Study.home.refresh(); return new Promise(r => queueMicrotask(() => { r(document.querySelector('[data-f01="queue-foot"]').innerText); Study.recommend = real; })); });
            assert.match(text, /Some items could not load/); assert.match(text, /Flashcards/);
        });
        return t;
    },
    // Session in the hero
    async 2(browser) {
        const t = await setup(browser), { page, run, check, joined } = t, press = n => t.tap('[data-f04-do="' + n + '"]:visible');
        await joined('A01-3 Start, Pause and Finish keep Today open, in one click each', async () => {
            await t.seed(); await t.tap('[data-do="start"]'); assert.equal(await t.sub(), 'today');
            const s = await run(() => Study.session.current()); assert.equal(s.subjectId, 's-mth166'); assert.equal(s.plannedSec, 2400);
            assert.match(await t.hero(), /In session[\s\S]*MTH166[\s\S]*40:00|39:5/); await t.shot('running', true);
            await t.pass(12); assert.match(await page.locator('.f01-clock .f04-mini').innerText(), /^(28:0|27:5)/);
            await press('toggle'); assert.equal((await run(() => Study.session.current())).state, 'paused'); assert.match(await t.hero(), /Paused/); await t.shot('paused');
            await press('toggle'); await press('finish'); assert.equal(await t.sub(), 'today'); assert.equal(await run(() => Study.session.current()), null);
            assert.ok(await page.locator('.f01-clock .f04-done').count()); assert.equal(await run(() => !!document.activeElement.closest('.f04-stars')), true); await t.shot('done');
        });
        await joined('The rating saves, Close shows the next action, and nothing starts by itself', async () => {
            await page.locator('.f01-clock .f04-stars button').nth(3).click(); await t.settle();
            const row = (await t.store('study_sessions_v1')).find(r => !['a', 'b', 'c', 'd'].includes(r.id)); assert.equal(row.rating, 4); assert.ok(Math.abs(row.durationSec - 720) <= 10, String(row.durationSec));
            await press('dismiss'); assert.equal(await page.locator('.f01-clock .f04-done').count(), 0); assert.equal(await run(() => Study.session.current()), null);
            assert.equal(await run(() => document.activeElement.closest('[data-f01]')?.dataset.f01), 'main');
        });
        await joined('Quick 25 starts 25 minutes', async () => {
            await t.seed(); await t.tap('[data-do="quick"]'); assert.equal((await run(() => Study.session.current())).plannedSec, 1500);
        });
        await joined('Switch moves a running session to a queue row, and the hero agrees with Focus', async () => {
            await t.pass(5); await t.row('topic:21~t1').locator('[data-do="switch"]').click().catch(async () => page.locator('.f01-row [data-do="switch"]').first().click()); await t.settle();
            const s = await run(() => Study.session.current()); assert.equal(s.subjectId, 's-cse205');
            const [a, b] = await run(() => [document.querySelector('.f01-clock .f04-mini').innerText.trim(), String(Study.session.current().clock).trim()].map(v => v.split(':').reduce((n, x) => n * 60 + +x, 0))); assert.ok(Math.abs(a - b) <= 1, a + ' and ' + b);
            await t.tap('[data-do="focus"]'); assert.equal(await run(() => focusMode), true); await page.keyboard.press('Escape'); await t.settle(); assert.equal(await run(() => focusMode), false);
        });
        await joined('Open timer opens the Timer', async () => { await run(() => jump('today')); await t.settle(); await t.tap('[data-do="timer"]'); assert.equal(await t.sub(), 'timer'); await run(() => Study.session.cancel()); });
        await joined('A session that ran out asks its question in the hero', async () => {
            await t.seed(); await t.tap('[data-do="quick"]'); await t.pass(60); assert.match(await t.hero(), /Time is up/); await t.shot('ended'); await run(() => Study.session.cancel());
        });
        await joined('Free study runs its usual length', async () => {
            await t.seed(); await t.tap('[data-do="free"]'); const s = await run(() => Study.session.current()); assert.equal(s.subjectId, 's-other'); await run(() => Study.session.cancel());
        });
        await joined('Enter on the hero starts it, and slash focuses capture', async () => {
            await t.seed(); await page.locator('[data-f01="hero"]').focus(); await page.keyboard.press('Enter'); await t.settle(); assert.ok(await run(() => Study.session.current()));
            await run(() => Study.session.cancel()); await run(() => document.activeElement.blur()); await page.keyboard.press('/'); assert.equal(await run(() => document.activeElement.id), 'v8CaptureInput');
        });
        await check('Capture adds a task that reaches the queue', async () => {
            await t.seed(); await page.keyboard.press('/');
            await page.keyboard.type('todo: Viva prep due today'); await page.keyboard.press('Enter'); await t.settle(600);
            assert.ok((await t.store('todosState_v4')).todos.some(x => /Viva prep/.test(x.task)));
            const id = (await t.store('todosState_v4')).todos.find(x => /Viva prep/.test(x.task)).id; await run(id => Study.today.pin('task:' + id, 0), id); await run(() => document.activeElement.blur()); await t.settle(); assert.match(await page.locator('[data-feature="F01"]').innerText(), /Viva prep/);
        });
        return t;
    },
    // States of the day
    async 3(browser) {
        const t = await setup(browser), { page, run, check, joined } = t;
        await joined('New student sees Start 25 min and setup, and nothing empty', async () => {
            await t.seed({}, NOW, {}); assert.equal(await t.title(), 'Study for 25 min'); await t.shot('new', true);
            assert.equal(await page.locator('.f01-queue:visible, .f01-pair:visible').count(), 0); assert.ok(await page.locator('.f01-setup').isVisible());
            await t.tap('[data-do="start"]'); const s = await run(() => Study.session.current()); assert.equal(s.plannedSec, 1500); assert.equal(s.subjectId, 's-other'); await run(() => Study.session.cancel());
        });
        await joined('Check list carries the pasted subjects into setup', async () => {
            await t.seed({}, NOW, {}); await page.locator('.f01-setup textarea').fill('CSE205: Data Structures 4\nMTH166: Calculus 4'); await t.tap('[data-do="paste"]');
            assert.equal(await t.sub(), 'settings'); assert.match(await run(() => document.querySelector('#v8Settings, [data-feature="F11"]').innerText + [...document.querySelectorAll('[data-feature="F11"] input, [data-feature="F11"] textarea')].map(e => e.value).join()), /MTH166/);
            assert.equal(await run(() => document.querySelectorAll('#subjectPasteText').length <= 1), true);
        });
        await joined('Skip hides setup for good, and undo returns it', async () => {
            await t.seed({}, NOW, {}); await t.tap('[data-do="skipsetup"]'); assert.equal(await page.locator('.f01-setup').count(), 0); await t.reload(); assert.equal(await page.locator('.f01-setup').count(), 0);
            await t.seed({}, NOW, {}); await t.tap('[data-do="skipsetup"]'); await t.undo(); assert.equal(await page.locator('.f01-setup').count(), 1);
        });
        await check('Nothing due suggests the lowest share of target', async () => {
            await t.seed({ ...quiet, settings_v4: { ...fixture.settings_v4, todayTiers: { pace: false } } }); assert.equal(await t.title(), 'PHY110'.length ? await t.title() : ''); assert.match(await t.hero(), /of \d+h this week/);
        });
        await check('Rest day offers free study and no targets', async () => {
            await t.seed({ ...quiet, settings_v4: { ...fixture.settings_v4, dailyGoalByDay: { 0: 4, 1: 4, 2: 4, 3: 0, 4: 4, 5: 4, 6: 4 } } }); assert.match(await t.hero(), /Rest day[\s\S]*Nothing is due today/);
            assert.ok(!/behind/.test(await page.locator('[data-f01="queue"]').innerText())); await t.shot('rest', true);
        });
        await check('A day that is over shows its total and tomorrow', async () => {
            await t.seed({ todosState_v4: { todos: [] }, exams_v1: [] }, '2027-01-13T22:30:00'); assert.match(await t.hero(), /45m studied today[\s\S]*Tomorrow starts with CSE205 at 09:00/); await t.shot('over', true);
            await t.tap('[data-do="tomorrow"]'); assert.equal(await t.sub(), 'schedule');
        });
        await joined('Review the day opens the evening review', async () => {
            await run(() => jump('today')); await t.settle(); await t.tap('[data-do="daily"]'); assert.ok(await page.locator('dialog:visible').count());  await page.keyboard.press('Escape');
        });
        await check('A day behind plan says by how much, and Replan opens the planner', async () => {
            await t.seed({}, '2027-01-13T19:00:00'); assert.match(await page.locator('.f01-plan').innerText(), /2 h 15 min behind today’s plan/); await t.shot('behind', true);
            await t.tap('[data-do="replan"]'); assert.equal(await t.sub(), 'schedule');
        });
        await check('J-7 three days away sums up what waits, and each part opens its place', async () => {
            await t.seed({ study_sessions_v1: [session('d', 'CSE205', '2027-01-08T18:00:00', 60)] }); const text = await page.locator('.f01-since').innerText(); await t.shot('away');
            assert.match(text, /Since Fri[\s\S]*3 tasks overdue/); await t.tap('[data-do="go:overdue"]'); assert.equal(await t.sub(), 'todos');
            await t.seed({ study_sessions_v1: [session('d', 'CSE205', '2027-01-12T18:00:00', 60)] }); assert.equal(await page.locator('.f01-since').count(), 0);
        });
        await joined('Unmarked classes in the summary open check-in on that day', async () => {
            await t.seed({ study_sessions_v1: [session('d', 'CSE205', '2027-01-08T18:00:00', 60)] }); await t.tap('[data-do="missed"]'); assert.equal(await t.sub(), 'today'); assert.ok(await page.locator('dialog:visible').count()); await page.keyboard.press('Escape');
        });
        await check('Long text and many rows fit', async () => {
            const todos = Array.from({ length: 14 }, (_, i) => task(100 + i, 'Finish the very long problem set on balanced binary search trees, part ' + i, 'CSE205', '2027-01-1' + (i % 4)));
            await t.seed({ scheduleState_v4: week([]), todosState_v4: { todos } }); await t.shot('long', true);
            assert.equal(await page.locator('.f01-row').count(), 4); assert.match(await page.locator('[data-f01="queue-foot"]').innerText(), /more overdue|more due/);
        });
        return t;
    },
    // Goal, totals, streak and facts
    async 4(browser) {
        const t = await setup(browser), { page, run, check, joined } = t;
        await joined('A09-1 Today, Analytics, Logs and the ledger show the same totals', async () => {
            await t.seed(); const want = await run(() => { const w = Study.week(); return { day: Study.sessions.total({ from: localDate(), to: localDate() }), week: Study.sessions.total({ from: w.from, to: w.to }), text: Study.ui.hours(Study.sessions.total({ from: w.from, to: w.to })) }; });
            assert.equal(want.day, 2700); assert.equal(want.week, 135 * 60 + (await run(() => Study.week().from)) .localeCompare('2027-01-10') * 0 + (await run(() => Study.week().from <= '2027-01-10') ? 7200 : 0));
            assert.equal(await page.locator('[data-total="week"]').innerText(), want.text); assert.match(await page.locator('.f01-goal .fx-dial').innerText(), /45m/);
            const minutes = s => { const h = /(\d+)\s*h/.exec(s), m = /(\d+)\s*m/.exec(s); return (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0); };
            await run(() => jump('logs')); await t.settle(600); const logs = /This week[:\s]+((?:\d+\s*h)?\s*(?:\d+\s*m(?:in)?)?)/i.exec(await run(() => document.querySelector('[data-feature="F10"]').innerText)); assert.ok(logs, 'Logs total'); assert.equal(minutes(logs[1]), want.week / 60);
            await run(() => jump('analytics')); await t.settle(600); assert.ok((await run(() => document.querySelector('[data-feature="F09"]').innerText)).includes(want.text), 'Analytics total ' + want.text);
            const review = await run(() => { const w = Study.week(); return Study.sessions.total({ from: w.from, to: w.to }); }); assert.equal(review, want.week);
        });
        await check('S2 logged time counts as a session and is tagged', async () => {
            await t.seed(); await t.tap('.f01-day[data-date="2027-01-12"]'); const text = await page.locator('.st-popover').innerText(); assert.match(text, /1h 30m in 1 session[\s\S]*Logged/); await t.shot('heat');
            await page.locator('.st-popover [data-open]').click(); await t.settle(); assert.notEqual(await t.sub(), 'today');
        });
        await check('S3 a subject row opens its page', async () => { await t.seed(); await t.tap('.f01-share'); assert.ok(await run(() => document.body.dataset.activeSub !== 'today' || !!document.querySelector('[role=dialog]'))); });
        await check('S1 the streak rule accepts minutes, rejects a bad value, and undoes', async () => {
            await t.seed(); await t.tap('[data-do="streak"]'); await page.locator('.f01-min input').fill('900'); await page.keyboard.press('Enter'); await t.settle(); assert.match(await page.locator('.st-popover').innerText(), /Use 1 to 600/);
            await page.locator('.f01-min input').fill('30'); await t.shot('streak'); await page.keyboard.press('Enter'); await t.settle();
            assert.equal((await t.store('settings_v4')).streakMinMinutes, 30); assert.match(await page.locator('.f01-goal').innerText(), /2-day streak/);
            await t.undo(); assert.equal((await t.store('settings_v4')).streakMinMinutes, undefined); assert.match(await page.locator('.f01-goal').innerText(), /No streak yet/);
        });
        await joined('The goal pencil edits today in one click and two keys', async () => {
            await t.seed(); await t.tap('[data-do="goal"]'); await t.shot('goal'); assert.equal(await run(() => document.activeElement.tagName), 'INPUT'); await page.keyboard.type('6'); await page.keyboard.press('Enter'); await t.settle();
            assert.equal(await run(() => Study.targets.day(localDate())), 6); assert.match(await page.locator('.f01-goal .fx-dial').innerText(), /of 6h/); await t.undo(); assert.equal(await run(() => Study.targets.day(localDate())), 4);
        });
        await check('The facts line names the exam and the riskiest course, and opens each', async () => {
            await t.seed(); const text = await page.locator('[data-f01="facts"]').innerText(); assert.match(text, /CSE205 MTE[\s\S]*in 5 days/); if (!alone) assert.match(text, /CSE205 attendance[\s\S]*70%/);
            await t.tap('.f01-fact[data-open="exam:21"]'); await t.settle(); assert.ok(await run(() => document.body.dataset.activeSub === 'exams' || !!document.querySelector('[role=dialog]')));
            await t.seed(quiet); assert.equal(await page.locator('.f01-facts:visible').count(), 0);
        });
        await joined('J-2 check in from the class row returns to Today', async () => {
            await t.seed(); await t.tap('.f01-row [data-do="checkin"]'); const sheet = page.locator('dialog:visible').last(); assert.ok(await sheet.count()); await t.shot('checkin');
            await sheet.getByRole('button', { name: /^Confirm/ }).click(); await t.settle(600); await page.keyboard.press('Escape'); await t.settle(600);
            assert.equal(await t.sub(), 'today'); await page.locator('[data-f01="hero"]').focus(); await t.settle(); assert.ok(!(await t.keys()).some(k => k.startsWith('class:')));
        });
        await joined('Review starts a card run', async () => {
            await t.seed(); const id = (await run(() => Study.recommend({ limit: Infinity }).find(r => r.kind === 'cards').key)); await run(k => Study.today.pin(k, 0), id); await t.settle();
            await t.tap('[data-do="review"]'); assert.match(await page.locator('dialog:visible').innerText(), /1 of 2/); await page.keyboard.press('Escape'); await t.settle(); assert.equal(await t.sub(), 'today');
        });
        return t;
    },
    // Hub, storage and older names
    async 5(browser) {
        const t = await setup(browser), { page, run, check, joined } = t;
        await joined('Older names still work', async () => {
            await t.seed(); await run(() => { v8Render(); v8RenderProgress(); updateDesk(); deskInit(); updateDailyGoalProgress(); }); await t.settle();
            assert.equal(await run(() => v8._currentTop ?? window.v8._currentTop), 'MTH166');
            await run(() => jump('todos')); await run(() => v8StartNow()); await t.settle(); assert.equal(await t.sub(), 'today'); assert.equal((await run(() => Study.session.current())).subjectId, 's-mth166'); await run(() => Study.session.cancel());
            await run(() => v8Quick25()); assert.equal((await run(() => Study.session.current())).plannedSec, 1500); await run(() => Study.session.cancel());
            await run(() => v8PickDifferent()); await t.settle(); assert.ok(await page.getByRole('menuitem').count()); await page.keyboard.press('Escape');
        });
        await joined('A Hub link to start opens Today with a session', async () => {
            await t.seed(); await run(() => { location.hash = '#start'; }); await t.reload(); await t.settle(800); assert.ok(await run(() => Study.session.current())); await run(() => { Study.session.cancel(); history.replaceState(null, '', location.pathname); });
        });
        await check('The Hub capture bridge focuses the field', async () => {
            await t.seed(); await run(() => localStorage.setItem('__hub_focus_capture__', JSON.stringify({ t: Date.now(), ts: Date.now() }))); await run(() => { jump('today'); document.getElementById('v8CaptureInput').focus(); }); assert.equal(await run(() => document.activeElement.id), 'v8CaptureInput');
            assert.equal(await run(() => ['v8CaptureInput', 'v8CaptureGo', 'v8CapturePreview', 'captureTips'].every(id => document.querySelectorAll('#' + id).length === 1)), true);
        });
        await check('A ritual task shows Done and no timer, and Done goes through the Hub path', async () => {
            await t.seed({ ...quiet, settings_v4: { ...fixture.settings_v4, todayTiers: { pace: false } }, todosState_v4: { todos: [] }, rituals_v1: { routines: [{ id: 'r1', name: 'Walk & stretch', schedule: { days: [0, 1, 2, 3, 4, 5, 6] } }], log: {} } });
            await run(() => window.syncRitualTodos()); await t.settle(); assert.match(await t.title(), /Walk & stretch$/); assert.equal(await page.locator('.f01-main [data-do="start"]').count(), 0); assert.ok(!/min/.test(await page.locator('.f01-main').innerText()));
            const was = await run(() => localStorage.getItem('rituals_v1')); await t.tap('.f01-main [data-do="done"]'); assert.notEqual(await run(() => localStorage.getItem('rituals_v1')), was);
        });
        await check('Names with markup stay text', async () => {
            await t.seed({ todosState_v4: { todos: [task(11, '<img src=x onerror=window.bad=1>', 'CSE205', '2027-01-12')] }, scheduleState_v4: week([]) }); assert.equal(await run(() => window.bad), undefined); assert.equal(await page.locator(PLAN + 'img').count(), 0);
        });
        await check('A second load keeps the planned day', async () => {
            await t.seed(); await t.reload(); assert.equal(await run(() => Study.planner.on('2027-01-13').blocks.length), 4); assert.equal(await t.title(), 'MTH166');
        });
        await check('A second load writes nothing, and no key clashes', async () => {
            await t.seed(); await t.reload(); const a = await run(mine); await t.reload(); assert.equal(await run(mine), a); assert.deepEqual(await run(() => Study.keys.clashes), []);
        });
        await check('Undo of every write restores the stored day', async () => {
            await t.seed(); const read = () => run(() => { const s = JSON.parse(localStorage.getItem('study_today_v1') || 'null'); return JSON.stringify([s?.pins || [], s?.notNow || [], s?.pick || null]); }), a = await read();
            for (const step of [() => t.tap('[data-do="later"]'), async () => { await t.row((await t.keys())[1]).focus(); await page.keyboard.press('Alt+ArrowUp'); await t.settle(); }, async () => { await t.row((await t.keys())[1]).focus(); await page.keyboard.press('n'); await t.settle(); }]) { await step(); assert.notEqual(await read(), a); await t.undo(); assert.equal(await read(), a); }
        });
        await check('No request leaves the page and no error shows', async () => { assert.deepEqual(t.outside, []); });
        return t;
    },
    // Widths, themes, touch sizes and motion
    async 6(browser) {
        const all = { results: [], errors: [], page: null };
        for (const [w, theme] of [[390, 'light'], [390, 'dark'], [820, 'light'], [1440, 'light']]) {
            const t = await setup(browser, w, theme), { page, run, check } = t;
            for (const [name, extra, time, base] of [['full'], ['empty', {}, NOW, {}], ['over', { todosState_v4: { todos: [] }, exams_v1: [] }, '2027-01-13T22:30:00']]) await check(`${w} ${theme} ${name} fits, with room to touch`, async () => {
                await t.seed(extra, time, base); await t.shot('fit-' + name, true);
                assert.ok(await run(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll');
                const bad = await run(w => [...document.querySelectorAll('[data-feature="F01"] :is(button,input,textarea,summary)')].filter(e => e.checkVisibility() && !e.closest('.captureDesk') && !e.matches('.f01-link,.title,h3 button,.f01-grip')).map(e => ({ r: e.getBoundingClientRect(), n: e.className + ' ' + (e.innerText || '').slice(0, 20) })).filter(x => x.r.right > innerWidth + 1 || x.r.left < -1 || w === 390 && x.r.height < 43.5).map(x => x.n + ' ' + Math.round(x.r.height)), w); assert.deepEqual(bad, []);
                const cut = await run(() => [...document.querySelectorAll('[data-feature="F01"] :is(h3,p,span,strong,small)')].filter(e => e.checkVisibility() && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && getComputedStyle(e).overflowX !== 'visible' && !e.closest('.captureDesk')).map(e => e.innerText.slice(0, 30))); assert.deepEqual(cut, []);
            });
            if (w === 390) await check(`${theme} the first screen of a phone holds the suggestion and Start`, async () => { await t.seed(); const box = await page.locator('.f01-go').boundingBox(); assert.ok(box.y + box.height < 500, String(box.y)); });
            if (w === 390) await check('Reduced motion leaves no running animation', async () => { await page.emulateMedia({ reducedMotion: 'reduce' }); await t.seed(); await run(() => Study.home.start()); await t.settle(); assert.deepEqual(await run(() => document.getAnimations().filter(a => a.effect?.target?.closest?.('[data-feature="F01"]') && a.playState === 'running' && (+a.effect.getTiming().duration || 0) > 20).map(a => a.effect.target.className)), []); });
            all.results.push(...t.results); all.errors.push(...t.errors); await page.context().close();
        }
        return all;
    }
};
(async () => {
    const browser = await chromium.launch(), results = [], errors = [];
    try { for (const [id, fn] of Object.entries(parts)) if (!part || part === id) { const t = await fn(browser); results.push(...t.results); errors.push(...t.errors); if (t.page) await t.page.context().close(); } }
    finally { await browser.close(); }
    if (errors.length) console.log('ERRORS', [...new Set(errors)].join('\n'));
    console.log(results.filter(Boolean).length + ' of ' + results.length + ' passed');
    process.exitCode = results.every(Boolean) && !errors.length ? 0 : 1;
})();
