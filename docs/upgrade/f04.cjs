// Checks for Focus and timers. The clock is fixed at Wednesday 13 January 2027, 10:00.
// PART=1..4 runs one part. SHOTS=<folder> saves screenshots.
const assert = require('node:assert/strict');
const { open, go, chromium, url } = require('./walk.cjs');
const shots = process.env.SHOTS, part = process.env.PART;
const LIVE = 'study_live_session_v1', LEDGER = 'study_sessions_v1';
const fixture = {
    study_subjects_v1: [{ code: 'CSE205', name: 'Data Structures', weeklyHours: 7 }, { code: 'MTH166', weeklyHours: 5 }, { code: 'PHY110', weeklyHours: 3 }],
    settings_v4: { dailyGoal: 4, dailyGoalByDay: { 0: 4, 1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 4 }, planning: { start: '08:00', end: '22:00' } },
    todosState_v4: { todos: [{ id: 11, task: 'Trees problem set', subject: 'CSE205', completed: false, priority: 'High', createdAt: '2027-01-10T08:00:00Z', estimatedMinutes: 40, accumulatedSeconds: 0 }, { id: 12, task: 'Integrals sheet', subject: 'MTH166', completed: false, createdAt: '2027-01-11T08:00:00Z', accumulatedSeconds: 0 }] },
    exams_v1: [{ id: 21, subject: 'CSE205', name: 'MTE', date: '2027-02-01', topics: [{ id: 't1', name: 'Trees', done: false }] }]
};
async function setup(browser, width = 1440, theme = 'dark') {
    const page = await open(browser, width, theme), errors = [], results = [], label = width + '-' + theme;
    page.setDefaultTimeout(4000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => { errors.push('native dialog ' + d.message()); d.dismiss(); });
    await page.clock.install({ time: new Date('2027-01-13T10:00:00') });
    const run = (fn, arg) => page.evaluate(fn, arg);
    const t = {
        page, run, errors, results,
        at: async time => { await page.clock.setSystemTime(new Date(time)); await page.clock.runFor(1200); },
        pass: async min => { await page.clock.fastForward(Math.round(min * 60000)); await page.clock.runFor(100); },
        settle: () => page.clock.runFor(400),
        reload: async () => { await page.reload({ timeout: 60000 }); await page.clock.runFor(1500); },
        seed: async (extra = {}, time = '2027-01-13T10:00:00') => {
            await page.clock.setSystemTime(new Date(time));
            await run(all => { localStorage.clear(); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, { ...fixture, ...extra });
            await t.reload();
        },
        timer: async () => { await run(() => jump('timer')); await t.settle(); },
        live: () => run(k => JSON.parse(localStorage.getItem(k)), LIVE),
        rows: () => run(k => JSON.parse(localStorage.getItem(k) || '[]').filter(r => !r.removed), LEDGER),
        press: async name => { await page.locator('[data-f04-do="' + name + '"]:visible').first().click(); await t.settle(); },
        undo: async () => { await run(() => Study.undo.last()); await t.settle(); },
        shot: async name => shots && page.screenshot({ path: `${shots}/${label}-${name}.png` }),
        check: async (name, fn) => {
            try { await fn(); results.push(true); console.log('PASS', name); }
            catch (error) { results.push(false); console.log('FAIL', label, name, error.message.split('\n').slice(0, 9).join(' | ')); }
        }
    };
    return t;
}
const near = (a, b, slack = 2) => assert.ok(Math.abs(a - b) <= slack, a + ' is not near ' + b);
// The Hub index and the marks seed are rewritten on each load by older code.
const mine = () => JSON.stringify(Object.entries(localStorage).filter(([k]) => !/^(hub-idx-study|marksState_v1|__sync)/.test(k)).sort());
const total = rows => rows.reduce((n, r) => n + r.durationSec, 0);

const parts = {
    // Measured time
    async 1(browser) {
        const t = await setup(browser), { page, run, check } = t;
        await check('25 min with a 5 min pause and a 5 min break adds exactly 25 min', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'CSE205', method: '25/0/5' }));
            await t.pass(10); await run(() => Study.session.pause()); await t.pass(5); await run(() => Study.session.resume());
            await t.pass(15); assert.equal((await run(() => Study.session.current())).step, 'break');
            await t.pass(5.1); assert.equal((await t.live()).state, 'ended');
            await run(() => Study.session.finish());
            const rows = await t.rows(); assert.equal(rows.length, 1); near(rows[0].durationSec, 1500, 0); assert.equal(rows[0].plannedSec, 1500);
            assert.equal(await t.live(), null);
            near(await run(() => todayStats.studied), 1500, 1);
        });
        await check('sleep past the planned end adds nothing until it is answered', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'MTH166', minutes: 25 }));
            await t.at('2027-01-13T15:00:00');
            assert.equal((await t.live()).state, 'ended'); assert.equal((await t.rows()).length, 0);
            await t.timer(); await t.shot('return');
            assert.match(await page.locator('[data-feature=F04] .f04-ask').innerText(), /Planned end 10:25.*It is now 15:0/s);
            assert.equal(await run(() => document.activeElement.dataset.f04Do), 'endat');
            await page.keyboard.press('Enter'); await t.settle();
            near(total(await t.rows()), 1500);
        });
        await check('Kept studying counts to now and runs on', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'MTH166', minutes: 25 }));
            await t.at('2027-01-13T10:50:00'); await t.timer(); await t.press('keep');
            assert.equal((await t.live()).state, 'running'); await t.pass(10);
            await run(() => Study.session.finish()); near(total(await t.rows()), 3600, 4);
        });
        await check('Set time saves up to the chosen time, and refuses one before the start', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'MTH166', minutes: 25 }));
            await t.at('2027-01-13T12:00:00'); await t.timer(); await t.press('settime');
            const box = page.locator('[data-feature=F04] .f04-set input:visible').first();
            await box.fill('09:00'); await t.press('savetime'); assert.match(await page.locator('[data-feature=F04] .f04-set .st-error').first().innerText(), /started at/);
            await box.fill('10:40'); await t.press('savetime'); near(total(await t.rows()), 2400, 4);
        });
        await check('an open-ended session asks after its check-in time', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'MTH166', method: 'open' }));
            await t.at('2027-01-13T14:00:00'); assert.equal((await t.live()).state, 'ended');
            await run(() => Study.session.finish()); near(total(await t.rows()), 5400);
        });
        await check('study from 23:50 to 00:20 makes two rows with the right day totals', async () => {
            await t.seed({}, '2027-01-13T23:50:00'); await run(() => Study.session.start({ subject: 'CSE205', minutes: 30 }));
            await t.at('2027-01-14T00:21:00'); await run(() => Study.session.finish());
            const rows = await t.rows(); assert.equal(rows.length, 2); assert.equal(rows[0].groupId, rows[1].groupId);
            const days = await run(() => Study.sessions.totals({ by: 'day' })); near(days['2027-01-13'], 600, 4); near(days['2027-01-14'], 1200, 4); assert.equal(total(rows), 1800);
        });
        await check('a pause across midnight keeps each day apart', async () => {
            await t.seed({}, '2027-01-13T23:30:00'); await run(() => Study.session.start({ subject: 'CSE205', minutes: 50 }));
            await t.at('2027-01-13T23:50:00'); await run(() => Study.session.pause());
            await t.at('2027-01-14T07:00:00'); await run(() => Study.session.resume());
            await t.at('2027-01-14T07:10:00'); await run(() => Study.session.finish());
            const days = await run(() => Study.sessions.totals({ by: 'day' })); near(days['2027-01-13'], 1200, 3); near(days['2027-01-14'], 600, 3);
        });
        await check('a reload in each step restores the step and time', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'CSE205' }));
            for (const [min, step, left] of [[12, 'study', 18 * 60], [23, 'process', 7 * 60], [9, 'break', 3 * 60]]) {
                await t.pass(min); const before = JSON.stringify(await t.live()); await t.reload();
                const now = await run(() => ({ ...Study.session.current(), left: lobdellState.timeRemaining }));
                assert.equal(now.step, step); near(now.left, left, 14); assert.equal(JSON.stringify(await t.live()), before);
            }
        });
        await check('a hidden tab moves through the steps by the clock', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'CSE205' }));
            await run(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); });
            await t.at('2027-01-13T10:35:00');
            await run(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
            const l = await t.live(); assert.equal(l.segments[1].step, 'process'); near((l.segments[1].start - l.segments[0].start) / 1000, 1800, 0);
        });
        return t;
    },
    // Tabs, devices, older timers, faults
    async 2(browser) {
        const t = await setup(browser), { page, run, check } = t;
        await check('a second tab shows the same session, and finishing in both leaves one row', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'CSE205', minutes: 25 })); await t.pass(5);
            const other = await page.context().newPage(); other.on('pageerror', e => t.errors.push(e.message));
            await other.clock.install({ time: new Date('2027-01-13T10:05:00') });
            await other.goto(url); await other.clock.runFor(1500);
            const seen = await other.evaluate(() => Study.session.current()); assert.equal(seen.state, 'running'); assert.equal(seen.mine, true); near(seen.countedSec, 300, 5);
            const copy = await run(k => localStorage.getItem(k), LIVE);
            await run(() => Study.session.finish());
            await other.evaluate(([k, v]) => { localStorage.setItem(k, v); Study.session.finish(); }, [LIVE, copy]);
            assert.equal((await t.rows()).length, 1); await other.close();
        });
        await check('another device sees Take over, and a second finish repeats the same ids', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'CSE205', minutes: 25 })); await t.pass(5);
            await run(k => { const l = JSON.parse(localStorage.getItem(k)); l.device = 'dv-phone'; localStorage.setItem(k, JSON.stringify(l)); Study.refresh([k], 'remote'); }, LIVE);
            await t.timer(); assert.match(await page.locator('[data-feature=F04] .f04-side').innerText(), /Running on another device/);
            assert.equal(await run(() => Study.session.finish().ok), false);
            const copy = await run(k => localStorage.getItem(k), LIVE);
            await t.press('takeover'); await run(() => Study.session.finish()); assert.equal((await t.rows()).length, 1);
            await run(([k, v]) => { localStorage.setItem(k, v); Study.session.takeOver(); Study.session.finish(); }, [LIVE, copy]);
            assert.equal((await t.rows()).length, 1);
        });
        await check('a full disk at Finish keeps the session, and Try again saves it', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'CSE205', minutes: 25 })); await t.pass(10); await t.timer();
            await run(k => { const p = Storage.prototype; window.realSet = p.setItem; p.setItem = function (key, v) { if (key === k) throw new DOMException('full', 'QuotaExceededError'); return window.realSet.call(this, key, v); }; }, LEDGER);
            await t.press('finish'); assert.ok(await t.live()); assert.match(await page.locator('[data-feature=F04] .f04-side').innerText(), /Not saved\. Try again/); await t.shot('fault');
            await t.pass(5); await run(() => { Storage.prototype.setItem = window.realSet; });
            await t.press('retry'); near(total(await t.rows()), 600, 4); assert.equal(await t.live(), null);
        });
        const ms = time => new Date('2027-01-13T' + time).getTime(), day = new Date('2027-01-13T09:00:00').toDateString();
        const old = o => ({ sessionsToday: 1, date: day, isRunning: true, isPaused: false, currentStep: 1, timeRemaining: 1500, totalTime: 1800, deadline: ms('10:20:00'), stepStartTimestamp: ms('09:50:00'), durations: [1800, 720, 300], subject: 'CSE205', linkedTodoId: null, logged: 0, ...o });
        await check('an old running cycle carries on once, without its saved part', async () => {
            await t.seed({ lobdellState_v4: old({ logged: 240 }) });
            const now = await run(() => ({ ...Study.session.current(), left: lobdellState.timeRemaining })); near(now.left, 1200, 4); near(now.countedSec, 360, 4);
            assert.equal(await run(() => lobdellState.sessionsToday), 1);
            const snap = () => run(mine), a = await snap(); await t.reload(); assert.equal(await snap(), a);
            await run(() => Study.session.finish()); near(total(await t.rows()), 360, 6); await t.reload(); assert.equal(await t.live(), null);
        });
        await check('an old paused cycle keeps its time', async () => {
            await t.seed({ lobdellState_v4: old({ isPaused: true, deadline: null, stepStartTimestamp: null, timeRemaining: 900 }) });
            const now = await run(() => Study.session.current()); assert.equal(now.state, 'paused'); near(now.countedSec, 900, 1);
        });
        await check('an old task clock with a cycle counts each second once', async () => {
            const todo = { ...fixture.todosState_v4.todos[0], accumulatedSeconds: 300 };
            await t.seed({ todosState_v4: { todos: [todo] }, activeTimer: { todoId: 11, startTimestamp: ms('09:55:00'), isPaused: false }, lobdellState_v4: old({ linkedTodoId: 11 }) });
            const now = await run(() => ({ ...Study.session.current(), left: lobdellState.timeRemaining, active: activeTimerId, held: todos[0].accumulatedSeconds }));
            near(now.countedSec, 600, 4); near(now.left, 1200, 4); assert.equal(now.active, 11); assert.equal(now.held, 0);
            await run(() => stopTimer()); const rows = await t.rows(); assert.equal(rows.length, 1); assert.equal(rows[0].taskId, 11); near(total(rows), 600, 6);
        });
        await check('an old task clock alone becomes an open-ended session', async () => {
            await t.seed({ activeTimer: { todoId: 12, startTimestamp: ms('09:20:00'), isPaused: false } });
            const now = await run(() => Study.session.current()); assert.equal(now.taskId, 12); near(now.countedSec, 2400, 4);
        });
        await check('a second load writes nothing', async () => {
            await t.seed(); const snap = () => run(mine), a = await snap(); await t.reload(); assert.equal(await snap(), a);
        });
        await check('a backup with a live session restores', async () => {
            await run(() => Study.session.start({ subject: 'CSE205', minutes: 25 }));
            assert.equal(await run(() => { const data = studyBackup.payload(); Study.session.cancel(); studyBackup.apply(studyBackup.prepare(data)); return !!localStorage.getItem('study_live_session_v1'); }), true);
        });
        await check('a subject rename keeps the session on the subject', async () => {
            await run(() => Study.subjects.rename(Study.subjects.byCode('CSE205').id, 'CSE206')); await t.settle();
            assert.equal(await run(() => lobdellState.subject), 'CSE206');
        });
        return t;
    },
    // Clicks, keys and undo
    async 3(browser) {
        const t = await setup(browser), { page, run, check } = t;
        const ui = sel => page.locator('[data-feature=F04] ' + sel);
        await check('Timer: 25 and Start take 2 clicks when the subject is filled in', async () => {
            await t.seed(); await t.timer(); await t.press('method:25'); await t.press('begin');
            const l = await t.live(); assert.equal(l.plan[0].sec, 1500); assert.equal(l.plan.length, 1);
            await t.undo(); assert.equal(await t.live(), null);
        });
        await check('Timer: another subject takes 4 clicks', async () => {
            await t.seed(); await t.timer(); await ui('[data-f04=subject]').selectOption('PHY110'); await t.settle(); await t.press('method:25'); await t.press('begin');
            assert.equal(await run(() => lobdellState.subject), 'PHY110');
        });
        await check('a typed length starts with Enter', async () => {
            await t.seed(); await t.timer(); await ui('[data-f04=minutes]').click(); await page.keyboard.type('35'); await page.keyboard.press('Enter'); await t.settle();
            assert.equal((await t.live()).plan[0].sec, 2100);
        });
        await check('Quick 25 and a task row start in one click, with undo', async () => {
            await t.seed(); await run(() => jump('today')); await page.locator(await run(() => Study.replaced.has('F01')) ? '[data-feature=F01] [data-do=quick]' : '.quickStart').click(); await t.settle();
            assert.equal((await t.live()).plan[0].sec, 1500); await t.undo(); assert.equal(await t.live(), null);
            await run(() => startTimerWithCyclePicker(12)); await t.settle(); assert.equal((await t.live()).segments[0].taskId, 12);
            await page.locator('#toastContainer .toast-action').last().click(); await t.settle(); assert.equal(await t.live(), null);
        });
        await check('Pause and Resume, then the subject switches from now with undo', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'CSE205', minutes: 25 })); await t.timer(); await t.pass(5);
            await t.press('toggle'); assert.equal((await t.live()).state, 'paused'); await t.press('toggle'); assert.equal((await t.live()).state, 'running');
            await t.pass(3); const left = await run(() => lobdellState.timeRemaining);
            await ui('[data-f04=live-subject]').selectOption('PHY110'); await t.settle();
            near(await run(() => lobdellState.timeRemaining), left, 3); await t.undo(); assert.equal(await run(() => lobdellState.subject), 'CSE205');
            await ui('[data-f04=live-subject]').selectOption('PHY110'); await t.pass(4); await t.press('finish');
            const rows = await t.rows(); assert.equal(rows.length, 2); near(rows[0].durationSec, 480, 15); near(rows[1].durationSec, 240, 15);
        });
        await check('rating, note, task done and subject are corrected in the finished strip', async () => {
            await t.seed(); await run(() => Study.session.start({ taskId: 11, minutes: 25 })); await t.timer(); await t.pass(26);
            await t.press('endat'); await t.press('rate:4'); await ui('[data-f04=note]').fill('Rotations are clear'); await t.pass(.02);
            await ui('[data-f04="taskdone:11"]').click(); await t.settle();
            let row = (await t.rows())[0]; assert.equal(row.rating, 4); assert.equal(row.note, 'Rotations are clear'); assert.equal(await run(() => todos.find(x => x.id === 11).completed), true);
            await t.shot('done'); await ui('[data-f04^="done-subject"]').selectOption('MTH166'); await t.settle();
            row = (await t.rows())[0]; assert.equal(row.subject, 'MTH166'); assert.ok(row.corrections); await t.undo(); assert.equal((await t.rows())[0].subject, 'CSE205');
            assert.match(await run(() => Study.facts.for('task', 11).map(f => f.text).join()), /Focus 4 of 5 · 1 note/);
            await run(() => { jump('logs'); renderSessionLog(); }); await t.settle();
            const logs = await run(() => (document.querySelector('[data-feature=F10]') || document.querySelector('#sessionLog')).textContent); assert.match(logs, /4 of 5/); assert.match(logs, /Rotations are clear/);
        });
        await check('undo after Finish brings the running session back', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'CSE205', minutes: 50 })); await t.pass(10); await run(() => Study.session.finish()); await t.pass(2);
            await t.undo(); assert.equal((await t.rows()).length, 0); assert.equal((await t.live()).state, 'running'); near(await run(() => todayStats.studied), 0, 0);
        });
        await check('under a minute saves nothing until Keep anyway', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'CSE205' })); await t.timer(); await t.pass(.5); await t.press('finish');
            assert.equal((await t.rows()).length, 0); await t.press('keepshort'); near(total(await t.rows()), 30, 3);
        });
        await check('a topic answer sets confidence and no review date', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'CSE205', examId: 21, topicId: 't1', minutes: 25 })); await t.timer(); await t.pass(10); await t.press('finish'); await t.press('know:medium');
            const topic = await run(() => exams[0].topics[0]); assert.equal(topic.confidence, 'medium'); assert.ok(!('reviewDate' in topic)); await t.undo(); assert.notEqual(await run(() => exams[0].topics[0].confidence), 'medium');
        });
        await check('Don’t count this removes an open-ended session, with undo', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'CSE205', method: 'open' })); await t.timer(); await t.pass(10); await t.press('finish'); await t.press('dontcount');
            assert.equal((await t.rows()).length, 0); await t.undo(); assert.equal((await t.rows()).length, 1);
        });
        await check('skip, break, length, marks and discard work, each with undo', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'CSE205' })); await t.timer(); await t.pass(5);
            await t.press('mark'); assert.equal((await t.live()).markers.length, 1); await t.undo(); assert.equal((await t.live()).markers.length, 0);
            await t.press('break'); assert.equal((await run(() => Study.session.current())).step, 'break'); await t.pass(5.1); assert.equal((await run(() => Study.session.current())).step, 'study');
            near(await run(() => lobdellState.timeRemaining), 1500, 10);
            await t.press('length'); await page.locator('.f04-pop input').fill('2'); await page.locator('.f04-pop form button').click(); await t.pass(3);
            await t.press('length'); await page.locator('.f04-pop [data-n="0"]').click(); await t.settle(); assert.equal((await t.live()).plan.at(-1).sec, 0); await t.undo();
            await t.press('skip'); assert.equal((await run(() => Study.session.current())).step, 'break'); await t.undo();
            await t.press('discard'); assert.equal(await t.live(), null); await t.undo(); assert.ok(await t.live());
        });
        await check('a step edge moves, and the first start is locked', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'CSE205', minutes: 50 })); await t.pass(20); await run(() => Study.session.pause()); await t.timer();
            assert.equal(await ui('[data-edit$="-s1:start"]').count(), 0); await ui('[data-edit$="-s2:start"]').click(); await page.locator('.st-inline input').fill('10:15'); await page.keyboard.press('Enter'); await t.settle();
            near((await run(() => Study.session.current())).countedSec, 900, 3);
        });
        await check('distractions keep date, session and an editable reason', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'CSE205' })); await t.timer(); await t.press('distract');
            let d = await run(() => JSON.parse(localStorage.distractions_v1)); assert.equal(d.date, '2027-01-13'); assert.equal(d.log[0].sessionId, (await t.live()).id);
            await t.reload(); assert.equal(await run(() => distractions.count), 1); await t.timer();
            await ui('.f04-lost [data-edit]').click(); await page.keyboard.type('Phone'); await page.keyboard.press('Enter'); await t.settle();
            assert.equal((await t.live()).distractions[0].reason, 'Phone'); d = await run(() => JSON.parse(localStorage.distractions_v1)); assert.equal(d.log[0].reason, 'Phone');
            await t.pass(5); await t.press('finish'); assert.equal((await t.rows())[0].distractions[0].reason, 'Phone');
            await ui('.f04-done .f04-x').click(); await t.settle(); assert.equal((await t.rows())[0].distractions.length, 0); await t.undo(); assert.equal((await t.rows())[0].distractions.length, 1);
        });
        return t;
    },
    // Focus, suggestions, options, older names, sizes
    async 4(browser) {
        const t = await setup(browser), { page, run, check } = t;
        await check('Focus keys: F, Space, D, S, Ctrl+Enter, and Escape closes the palette first', async () => {
            await t.seed(); await t.timer(); await run(() => document.activeElement.blur()); await page.keyboard.press('f'); await t.settle(); assert.equal(await page.locator('#f04Focus').isVisible(), true); await t.shot('focus-ready');
            await page.keyboard.press('Enter'); await t.settle(); assert.ok(await t.live());
            await run(() => document.getElementById('f04Focus').focus()); await page.keyboard.press(' '); await t.settle(); assert.equal((await t.live()).state, 'paused'); await page.keyboard.press(' '); await t.settle(); assert.equal((await t.live()).state, 'running');
            await page.keyboard.press('d'); await t.settle(); assert.equal((await t.live()).distractions.length, 1);
            await t.pass(5); await t.shot('focus'); await page.keyboard.press('s'); await t.settle(); assert.equal((await run(() => Study.session.current())).step, 'process');
            await run(() => openCommandPalette()); await page.keyboard.press('Escape'); await t.settle();
            assert.deepEqual(await run(() => [document.getElementById('commandOverlay').classList.contains('active'), focusMode]), [false, true]);
            await page.keyboard.press('Control+Enter'); await t.settle(); assert.equal((await t.rows()).length, 1); await t.shot('focus-done');
            await t.pass(1); assert.equal(await run(() => focusMode), true); await run(() => document.getElementById('f04Focus').focus());
            await page.keyboard.press('Escape'); await t.settle(); assert.equal(await run(() => focusMode), false);
        });
        await check('Focus passes the axe audit, and Tab stays inside it', async () => {
            await t.seed(); await run(() => { Study.session.start({ taskId: 11 }); toggleFocusMode(); }); await t.settle();
            await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
            for (const state of ['running', 'paused', 'finished']) {
                if (state === 'paused') await run(() => Study.session.pause());
                if (state === 'finished') { await run(() => Study.session.resume()); await t.pass(5); await run(() => Study.session.finish()); }
                await t.settle();
                const found = await run(async () => (await axe.run({ include: ['#f04Focus'] }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } })).violations.map(v => v.id + ' ' + v.nodes[0].html.slice(0, 120)));
                assert.deepEqual(found, [], state);
                for (let i = 0; i < 24; i++) { await page.keyboard.press('Tab'); assert.ok(await run(() => document.activeElement === document.body || !!document.activeElement.closest('#f04Focus,.toast,#toastContainer')), state + ' Tab ' + i + ' ' + await run(() => document.activeElement.outerHTML.slice(0, 90))); }
            }
            await run(() => toggleFocusMode());
        });
        await check('with no subjects the strip shows Free study, and Start works', async () => {
            await t.seed({ study_subjects_v1: [], todosState_v4: { todos: [] }, exams_v1: [] }); await t.timer(); await t.shot('empty');
            const field = page.locator('[data-feature=F04] [data-f04=subject]'); assert.match(await field.evaluate(el => el.selectedOptions[0].textContent), /Free study/);
            await t.press('begin'); await t.pass(3); await t.press('finish'); const rows = await t.rows(); assert.equal(rows.length, 1); near(rows[0].durationSec, 180, 4);
        });
        await check('a missing Wake Lock is named, and its switch is off', async () => {
            await page.addInitScript(() => { if (sessionStorage.noWake) delete Navigator.prototype.wakeLock; });
            await run(() => { sessionStorage.noWake = 1; }); await t.seed(); await t.timer();
            const field = page.locator('[data-feature=F04] [data-f04=wake]'); assert.deepEqual(await field.evaluate(el => [el.checked, el.disabled]), [false, true]);
            assert.match(await page.locator('[data-feature=F04] .f04-options').textContent(), /Not supported in this browser/); await run(() => { delete sessionStorage.noWake; });
        });
        await check('a step end plays the sound and sends one notification', async () => {
            await t.seed(); await run(() => { window.sent = []; window.played = 0; window.playTimerSound = () => { window.played++; }; window.Notification = class { static permission = 'granted'; constructor(text) { window.sent.push(text); } }; Study.session.start({ subject: 'CSE205' }); });
            await t.pass(30.1); assert.deepEqual(await run(() => [window.sent, window.played]), [['Study done. Process next'], 1]);
        });
        await check('reduced motion stops every transition', async () => {
            await t.seed(); await t.timer(); await run(() => document.body.classList.add('reduced-motion'));
            assert.deepEqual(await run(() => [...document.querySelectorAll('[data-feature=F04] .f04-stage *')].filter(el => getComputedStyle(el).transitionDuration.split(',').some(x => parseFloat(x) > .01)).map(el => el.className)), []); await run(() => document.body.classList.remove('reduced-motion'));
        });
        await check('a new day keeps earlier distractions, and the count covers today', async () => {
            await t.seed({ distractions_v1: { count: 1, date: '2027-01-12', log: [{ time: new Date('2027-01-12T15:00:00').toISOString(), hour: 15, id: 'ds-old' }] } });
            await run(() => Study.session.distract('Phone')); let d = await run(() => JSON.parse(localStorage.distractions_v1)); assert.deepEqual([d.log.length, d.count, d.log[0].id], [2, 1, 'ds-old']);
            await run(id => Study.session.undistract(id), d.log[1].id); d = await run(() => JSON.parse(localStorage.distractions_v1)); assert.deepEqual([d.log.length, d.count], [1, 0]);
            await t.undo(); assert.equal(await run(() => JSON.parse(localStorage.distractions_v1).log.length), 2);
        });
        await check('no key is used twice', async () => assert.deepEqual(await run(() => Study.keys.clashes), []));
        await check('“distract” finds Log Distraction first', async () => { await run(() => { openCommandPalette(); renderCommands('distract'); }); assert.match(await page.locator('.command-item').first().innerText(), /Log (a )?distraction/i); await run(() => closeCommandPalette()); });
        await check('the reason chip shows the order, and Not this moves on', async () => {
            await t.seed(); await t.timer(); const was = await page.locator('[data-feature=F04] [data-f04=task]').first().inputValue();
            await t.press('why'); assert.match(await page.locator('.f04-pop').innerText(), /first match wins/); await page.keyboard.press('Escape'); await t.press('notthis');
            assert.notEqual(await run(() => Study.today.get().notNow.length), 0); assert.ok(was !== await page.locator('[data-feature=F04] [data-f04=task]').first().inputValue() || !was);
        });
        await check('with every rule off the strip uses the last values', async () => {
            await t.seed({ study_focus_prefs_v1: { last: { subjectId: 's-phy110', method: '50' }, rules: { block: false, recommend: false, usual: false, fit: false } } }); await t.timer();
            assert.equal(await page.locator('[data-feature=F04] [data-f04=subject]').first().inputValue(), 'PHY110'); assert.equal(await page.locator('[data-feature=F04] [data-f04-do="method:50"]').first().getAttribute('aria-pressed'), 'true');
        });
        await check('the usual length needs 5 sessions, and a near block offers a fit', async () => {
            const make = n => Array.from({ length: n }, (_, i) => ({ id: 'x' + i, subjectId: 's-mth166', subject: 'MTH166', start: new Date('2027-01-1' + (i % 3) + 'T0' + (i + 1) + ':00:00').getTime(), durationSec: 2100, source: 'focus', createdAt: 1 }));
            const slots = { scheduleState_v4: { currentDay: 'wednesday', slotsByDay: { wednesday: [{ id: 'b1', time: '10:18-11:00', activity: 'PHY110', type: 'class' }] } } };
            const last = { study_ledger_meta_v1: { v: 1 }, study_focus_prefs_v1: { last: { subjectId: 's-mth166' }, rules: { block: false, recommend: false } } };
            await t.seed({ ...last, ...slots, study_sessions_v1: make(4) }); await t.timer(); let text = await page.locator('[data-feature=F04] .f04-chips').first().innerText(); assert.ok(!/usual/.test(text), text); assert.match(text, /18 min before PHY110/);
            await t.seed({ ...last, study_sessions_v1: make(5) }); await t.timer(); text = await page.locator('[data-feature=F04] .f04-chips').first().innerText(); assert.match(text, /Your usual 35 min/);
        });
        await check('older names forward to the one session', async () => {
            await t.seed(); assert.equal(await run(() => lobdellStart(25, 'MTH166', true)), true); assert.equal(await run(() => lobdellStart()), false);
            await run(() => lobdellPause()); assert.equal(await run(() => lobdellState.isPaused), true); await run(() => lobdellResume()); await t.pass(3); await run(() => lobdellStop());
            near(total(await t.rows()), 180, 3); assert.equal(await run(() => lobdellStart(500)), false);
            await run(() => startTimer(11)); assert.equal(await run(() => activeTimerId), 11); await run(() => pauseTimer()); assert.equal(await run(() => isPaused), true); await run(() => resumeTimer()); await t.pass(2); await run(() => stopTimer()); assert.equal((await t.rows()).at(-1).taskId, 11);
            for (const m of ['lobdell', 'pomodoro', 'deepwork', 'ultradian', 'sprint', 'stopwatch', 'preset-45', 'preset-60', 'preset-90']) { await run(m => fmStartCycle(m), m); assert.ok(await t.live(), m); await run(() => { Study.session.cancel(); if (focusMode) toggleFocusMode(); }); }
            await run(() => startPresetTimer(45)); assert.equal((await t.live()).plan[0].sec, 2700); await run(() => Study.session.cancel());
            await run(() => startBreakTimer(5)); await t.pass(5.1); assert.equal(await t.live(), null);
        });
        await check('completing the running task saves its time', async () => {
            await t.seed(); await run(() => Study.session.start({ taskId: 12 })); await t.pass(5); await run(() => toggleComplete(12)); await t.settle(); assert.equal(await t.live(), null); near(total(await t.rows()), 300, 3);
        });
        await check('Today moves the running session to the picked subject', async () => {
            await t.seed(); await run(() => Study.session.start({ subject: 'CSE205' })); await run(() => { jump('today'); if (!Study.replaced.has('F01')) v8PickDifferent(); }); await t.settle();
            if (await run(() => Study.replaced.has('F01'))) { await page.locator('[data-feature=F01] [data-do=change]:visible').first().click(); await page.locator('[role=menuitem]', { hasText: 'PHY110' }).click(); } else await page.locator('#subjectOptions button', { hasText: 'PHY110' }).click(); await t.settle(); assert.equal(await run(() => lobdellState.subject), 'PHY110');
        });
        await check('the strip mounts in another page', async () => {
            await t.seed(); await run(() => { const el = document.createElement('div'); el.id = 'demo'; document.querySelector('#v8Today').prepend(el); jump('today'); window.off = Study.session.strip(el); });
            await page.locator('#demo [data-f04-do=begin]').click(); await t.settle(); assert.ok(await page.locator('#demo [data-f04-do=finish]').isVisible()); await run(() => window.off()); assert.equal(await page.locator('#demo').innerHTML(), '');
        });
        await check('no request leaves the page', async () => { const bad = []; page.on('request', r => { if (/^https?:/.test(r.url()) && !r.url().startsWith('http://127.0.0.1:8472')) bad.push(r.url()); }); await t.reload(); assert.deepEqual(bad, []); });
        return t;
    },
    async 5(browser) { return sizes(browser, [390]); },
    async 6(browser) { return sizes(browser, [820, 1440]); }
};
async function sizes(browser, widths) {
    let last; const all = { results: [], errors: [] };
    for (const width of widths) for (const theme of ['dark', 'light']) {
        const t = last = await setup(browser, width, theme), { page, run, check } = t, name = width + ' ' + theme;
        const fits = async state => {
            const bad = await run(width => {
                const out = [], root = focusMode ? document.getElementById('f04Focus') : document.querySelector('[data-feature=F04]');
                if (document.documentElement.scrollWidth > innerWidth) out.push('page scrolls sideways');
                for (const el of root.querySelectorAll('button,select,input,summary')) {
                    const r = el.getBoundingClientRect(); if (!r.width || el.closest('.fx-seg')) continue;
                    if (r.left < -1 || r.right > innerWidth + 1) out.push('outside ' + (el.dataset.f04Do || el.dataset.f04 || el.textContent));
                    if (width === 390 && !el.matches('[type=checkbox]') && r.height < 43.5) out.push('small ' + (el.dataset.f04Do || el.dataset.f04 || el.textContent) + ' ' + r.height);
                }
                return out;
            }, width);
            assert.deepEqual(bad, [], state);
        };
        await check(name + ' fits in every state', async () => {
            const long = 'Finish the red-black tree deletion cases and write up the proofs for the tutorial on Thursday';
            await t.seed({ todosState_v4: { todos: [{ id: 11, task: long, subject: 'CSE205', completed: false, dueDate: '2027-01-13', createdAt: '2027-01-10T08:00:00Z' }] }, study_focus_prefs_v1: { last: {}, rules: {} } }); await t.timer(); await fits('ready'); await t.shot('ready');
            await run(() => document.querySelectorAll('[data-feature=F04] details').forEach(d => d.setAttribute('open', ''))); await fits('options'); if (shots) await page.screenshot({ path: `${shots}/${width}-${theme}-options.png`, fullPage: true });
            await run(() => document.querySelectorAll('[data-feature=F04] details').forEach(d => d.removeAttribute('open')));
            await run(() => Study.session.start({ taskId: 11, toast: false })); await t.pass(12); await run(() => { Study.session.distract('Phone'); Study.session.mark(); }); await t.pass(.3); await fits('running'); await t.shot('running');
            if (width === 390) assert.ok(await run(() => { const r = document.querySelector('[data-feature=F04] [data-f04-do=finish]').getBoundingClientRect(), nav = document.getElementById('v8Nav').getBoundingClientRect(); return r.top > innerHeight * .35 && r.bottom < (nav.top > innerHeight / 2 ? nav.top : innerHeight); }), 'Finish is in thumb reach');
            await run(() => Study.session.pause()); await t.settle(); await t.shot('paused'); await run(() => Study.session.resume());
            await run(() => toggleFocusMode()); await t.settle(); await fits('focus'); await t.shot('focus'); await run(() => toggleFocusMode());
            await t.at('2027-01-13T16:00:00');
            if (width === 390) { assert.ok(await page.locator('dialog .f04-ask').isVisible()); await t.shot('sheet'); await page.locator('dialog .st-close').click(); }
            await t.settle(); await fits('question'); await t.shot('question');
            await run(() => Study.session.finish()); await t.pass(.2); await fits('finished'); await t.shot('finished');
        });
        await check(name + ' text contrast', async () => {
            const bad = await run(() => {
                const parse = c => { const cv = document.createElement('canvas'); cv.width = cv.height = 1; const x = cv.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; };
                const lum = c => { const f = c.slice(0, 3).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; }, out = [];
                for (const el of document.querySelectorAll('[data-feature=F04] *')) {
                    if (!el.getClientRects().length || el.closest('svg,option') || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || el.closest('.f04-stars')) continue;
                    let bg, at = el; while (at) { const c = parse(getComputedStyle(at).backgroundColor); if (c[3] > 250) { bg = c; break; } at = at.parentElement; } if (!bg) continue;
                    const a = lum(parse(getComputedStyle(el).color)), b = lum(bg), r = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); if (r < 4.5) out.push(el.textContent.slice(0, 30) + ' ' + r.toFixed(2));
                }
                return out;
            }); assert.deepEqual(bad, []);
        });
        all.results.push(...t.results); all.errors.push(...t.errors); await page.context().close();
    }
    return { ...last, ...all, page: null };
}
(async () => {
    const browser = await chromium.launch(); let bad = 0, n = 0;
    try {
        for (const key of Object.keys(parts)) if (!part || part.split(',').includes(key)) {
            const t = await parts[key](browser);
            if (t.errors.length) { bad++; console.log('PAGE ERRORS', [...new Set(t.errors)].join('\n')); }
            n += t.results.length; bad += t.results.filter(x => !x).length; if (t.page) await t.page.context().close();
        }
    } finally { await browser.close(); }
    console.log(n + ' checks, ' + bad + ' failed'); process.exitCode = bad ? 1 : 0;
})();
