// Checks for attendance: check-in, exact counts, budgets, plans, sync, hand-over, keys and layout.
// The clock is fixed at Wednesday 13 January 2027, 10:30.
const assert = require('node:assert/strict');
const { open, chromium } = require('./walk.cjs');
(async () => {
    const browser = await chromium.launch(), page = await open(browser, 1440, 'dark'), errors = [], results = [], natives = [];
    page.setDefaultTimeout(15000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => { natives.push(d.message()); d.dismiss(); });
    const run = (fn, arg) => page.evaluate(fn, arg);
    const check = async (name, fn) => {
        try { await fn(); results.push(true); console.log('PASS', name); }
        catch (error) { results.push(false); console.log('FAIL', name, String(error.stack).split('\n').slice(0, 16).join(' | ')); await page.keyboard.press('Escape').catch(() => 0); }
    };
    await page.clock.install({ time: new Date('2027-01-13T10:30:00') });
    const slot = (id, time, activity, no, more = {}) => ({ id, time, activity, type: 'class', classType: 'L', slotNo: no, ...more });
    const course = (id, name, more = {}) => ({ id, name, present: 0, total: 0, goal: 75, currentPresent: 0, currentTotal: 0, futureTotal: 0, history: [], ...more });
    const term = (more = {}) => ({ current: 't', terms: [{ id: 't', name: 'Spring', start: '2027-01-11', end: '2027-02-28', holidays: [], overrides: [], ...more }] });
    const day = [slot('w1', '09:00-10:00', 'CSE205', 10001), slot('w2', '11:00-12:00', 'MTH166', 10002), slot('w3', '14:00-16:00', 'PHY110', 10003, { classType: 'P' }), slot('w4', '16:00-17:00', 'CSE205', 10004)];
    const seed = async (extra = {}, theme = 'dark') => {
        await run(([extra, day, courses, term, theme]) => {
            localStorage.clear();
            const all = {
                study_subjects_v1: [{ code: 'CSE205', name: 'Data Structures' }, { code: 'MTH166', name: 'Calculus' }, { code: 'PHY110', name: 'Physics' }],
                settings_v4: { themeMode: theme }, study_term_v1: term,
                scheduleState_v4: { currentDay: 'wednesday', slotsByDay: { wednesday: day } },
                attendanceState_v1: { subjects: courses, timetable: {}, dayLog: {}, makeups: {} }, ...extra
            };
            for (const [k, v] of Object.entries(all)) if (v !== null) localStorage.setItem(k, JSON.stringify(v));
        }, [extra, day, [course(1, 'CSE205: Data Structures', { currentPresent: 14, currentTotal: 20, present: 14, total: 20 }), course(2, 'MTH166: Calculus', { currentPresent: 9, currentTotal: 10, present: 9, total: 10 }), course(3, 'PHY110: Physics', { currentPresent: 9, currentTotal: 10, present: 9, total: 10 })], term(), theme]);
        await page.reload(); await page.clock.runFor(900); await run(() => Study.open({ feature: 'attendance' })); await page.clock.runFor(300);
    };
    const settle = () => page.clock.runFor(300);
    const click = async sel => { await page.locator(sel).first().click(); await settle(); };
    const saved = () => run(() => JSON.parse(localStorage.attendanceState_v1));
    // What the Hub page and the push client compute from the stored record.
    const outside = () => run(() => JSON.parse(localStorage.attendanceState_v1).subjects.filter(s => !s.archived).map(s => {
        const duty = (s.history || []).filter(h => h.type === 'duty').length;
        return { push: [s.currentPresent ?? s.present, s.currentTotal ?? s.total, duty, parseFloat(s.goal) || 75], hub: [s.present + duty, s.total] };
    }));
    const cls = id => `.f06-class[data-id="${id}"]`;
    const state = (subjects, more = {}) => ({ attendanceState_v1: { subjects, timetable: {}, dayLog: {}, makeups: {}, ...more } });
    await seed();

    await check('unconfirmed classes change nothing outside or inside', async () => {
        assert.deepEqual((await outside()).map(x => x.push), [[14, 20, 0, 75], [9, 10, 0, 75], [9, 10, 0, 75]]);
        assert.equal(await page.locator('.f06-class.proposed').count(), 4);
        assert.match(await page.locator('[data-do=confirm]').innerText(), /Confirm 4 present/);
        assert.deepEqual((await saved()).dayLog, {});
    });
    await check('a day with two misses saves in three clicks and the button says so', async () => {
        await click(cls('w2') + ' [data-set=absent]'); await click(cls('w4') + ' [data-set=absent]');
        assert.match(await page.locator('[data-do=confirm]').innerText(), /Confirm 2 present, 2 absent/);
        assert.deepEqual((await saved()).dayLog, {});
        await click('[data-do=confirm]');
        const s = await saved();
        assert.deepEqual(s.subjects.map(c => [c.currentPresent, c.currentTotal, c.present, c.total]), [[15, 22, 15, 22], [9, 11, 9, 11], [11, 12, 11, 12]]);
        assert.deepEqual(s.dayLog['2027-01-13'].classes.map(r => [r.blockId, r.slot, r.type, r.subjectId]), [['w1', 10001, 'present', 1], ['w2', 10002, 'absent', 2], ['w3', 10003, 'present', 3], ['w4', 10004, 'absent', 1]]);
        assert.ok(s.subjects.every(c => c.history.every(h => h.id && h.blockId && h.day === '2027-01-13')));
    });
    await check('a saved mark corrects in one click, keeps its first value and reads Corrected', async () => {
        await click(cls('w2') + ' [data-set=duty]');
        const m = (await saved()).subjects[1];
        assert.deepEqual([m.currentPresent, m.currentTotal, m.history[0].type, m.history[0].corrections[0].was], [9, 11, 'duty', 'absent']);
        assert.match(await page.locator(cls('w2')).innerText(), /Corrected/);
        await click('[data-do=undo]');
        assert.equal((await saved()).subjects[1].history[0].type, 'absent');
    });
    await check('Undo day takes every mark back, and that is undoable too', async () => {
        await click('[data-do=undoday]');
        let s = await saved();
        assert.deepEqual(s.subjects.map(c => [c.currentPresent, c.currentTotal, c.history.length]), [[14, 20, 0], [9, 10, 0], [9, 10, 0]]);
        assert.deepEqual(s.dayLog, {});
        await click('[data-do=undo]'); s = await saved();
        assert.deepEqual(s.subjects.map(c => c.currentTotal), [22, 11, 12]);
    });
    await check('budget and recovery follow the rules', async () => {
        const r = await run(() => {
            const A = Study.attendance, bad = [];
            // Each result is compared with a direct search.
            for (let h = 0; h <= 24; h += 3) for (let p = 0; p <= h; p += 2) for (const left of [0, 1, 7, 18]) for (const goal of [60, 75, 82.5, 90, 100]) {
                const meets = (a, b) => 100 * a >= goal * b - 1e-7;
                let most = -1; for (let m = 0; m <= left; m++) if (meets(p + left - m, h + left)) most = m;
                const got = A.budget(p, h, left, goal);
                if (Math.max(-1, Math.min(got, left)) !== most) bad.push(['budget', p, h, left, goal, got, most]);
                const need = A.recovery(p, h, goal); let n = 0; while (!meets(p + n, h + n) && n < 5000) n++;
                if ((n === 5000 ? Infinity : n) !== need) bad.push(['recovery', p, h, goal, need, n]);
            }
            return { bad: bad.slice(0, 5), four: A.recovery(14, 20, 75), out: A.budget(14, 20, 1, 80) };
        });
        assert.deepEqual(r.bad, []); assert.equal(r.four, 4); assert.ok(r.out < 0);
    });
    await check('random marks, corrections, removals, syncs and undos match a recount', async () => {
        await seed({ study_term_v1: term({ start: '2026-12-01' }), ...state([course(1, 'CSE205', { currentPresent: 30, currentTotal: 40, present: 30, total: 45, futureTotal: 5 }), course(2, 'MTH166', { currentPresent: 30, currentTotal: 40, present: 30, total: 40 }), course(3, 'PHY110', { currentPresent: 30, currentTotal: 40, present: 30, total: 40 })], { blockPrefs: { w3: { tracked: true, units: 2 } } }) });
        const r = await run(async () => {
            let n = 20270113; const rnd = k => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648 * k | 0, pick = a => a[rnd(a.length)];
            const T = ['present', 'absent', 'duty', 'cancelled'], A = Study.attendance, wait = () => new Promise(f => queueMicrotask(f));
            const st = () => JSON.parse(localStorage.attendanceState_v1), bad = [], count = {}, undos = [];
            const host = document.querySelector('[data-feature=F06]'), press = b => b && (b.click(), true);
            const base = c => { const h = c.history; return [c.currentPresent - h.filter(x => x.type === 'present').length, c.currentTotal - h.filter(x => x.type !== 'cancelled').length]; };
            // Starting numbers and starting upcoming count, which only a sync may move.
            const start = Object.fromEntries(st().subjects.map(c => [c.id, { base: base(c), left: c.futureTotal }]));
            const verify = step => {
                for (const c of st().subjects) {
                    const day = Object.values(st().dayLog).flatMap(d => d.classes).filter(x => x.subjectId === c.id), s = start[c.id], used = c.history.filter(x => x.fut).length;
                    const linked = day.every(x => { const rows = c.history.filter(h => h.blockId === x.blockId && h.day && h.type === x.type); return rows.length > 0; });
                    if (JSON.stringify(base(c)) !== JSON.stringify(s.base) || c.total !== c.currentTotal + c.futureTotal || c.present !== c.currentPresent || c.futureTotal + used !== s.left || c.currentPresent + c.history.filter(x => x.type === 'duty').length > c.currentTotal || !linked) bad.push([step, c.id, base(c), s, c.total, c.currentTotal, c.futureTotal, used, linked]);
                }
            };
            const days = ['2027-01-13', '2027-01-06', '2026-12-30', '2026-12-23'];
            for (let i = 0; i < 400; i++) {
                const kind = pick(['mark', 'mark', 'mark', 'correct', 'correct', 'day', 'remove', 'undo', 'undo', 'sync']);
                const before = localStorage.attendanceState_v1; let sync = null;
                Study.open({ feature: 'attendance' });
                const date = pick(days);
                ttJumpToToday(); ttShiftCheckInDate(Study.ui.daysTo(date)); await wait();
                if (kind === 'mark') { const b = pick([...host.querySelectorAll('.f06-class:not(.marked)')]); if (b) { const t = pick(T); if (b.querySelector('[data-set=' + t + ']').getAttribute('aria-pressed') !== 'true') press(b.querySelector('[data-set=' + t + ']')); if (rnd(2)) press(host.querySelector('[data-do=confirm]')); } }
                if (kind === 'correct') { const b = pick([...host.querySelectorAll('.f06-class.marked')]); if (b) press(b.querySelector('[data-set=' + pick(T) + ']')); }
                if (kind === 'day') press(host.querySelector('[data-do=undoday]'));
                if (kind === 'remove') { const c = pick(st().subjects); undoLastAttendance(c.id); }
                if (kind === 'undo') press(host.querySelector('[data-do=undo]'));
                if (kind === 'sync' && i % 3 === 0) {
                    const c = pick(st().subjects), duty = c.history.filter(h => h.type === 'duty').length, own = c.history.filter(h => h.type === 'duty' && !h.synced).length;
                    A.sync([c.id]); const f = k => document.querySelector('.f06-sync [name=' + k + ']'), set = (k, v) => { f(k).value = v; f(k).dispatchEvent(new Event('input', { bubbles: true })); };
                    const held = c.currentTotal + rnd(4), d = Math.max(own, duty + rnd(3) - 1); set('held', held); set('duty', d); set('present', Math.min(c.currentPresent + rnd(2), held - d));
                    [...document.querySelectorAll('dialog.st-dialog footer button')].at(-1).click();
                }
                await wait(); await wait();
                const changed = before !== localStorage.attendanceState_v1; if (changed) count[kind] = (count[kind] || 0) + 1;
                // A sync, or undoing one, sets new starting numbers. The portal values themselves are checked apart.
                if (kind === 'sync' || kind === 'undo') for (const c of st().subjects) start[c.id].base = kind === 'sync' || (JSON.parse(before).syncs || []).length !== (st().syncs || []).length ? base(c) : start[c.id].base;
                verify(i + ' ' + kind); if (bad.length > 3) break;
            }
            return { bad, count };
        });
        assert.deepEqual(r.bad, []);
        for (const k of ['mark', 'correct', 'day', 'remove', 'undo', 'sync']) assert.ok(r.count[k] > 5, k + ' ran ' + r.count[k]);
        console.log('    changes made', JSON.stringify(r.count));
    });
    await check('undoing every step in turn restores the first record exactly', async () => {
        await seed(); const first = await saved();
        await click('[data-do=confirm]'); await click(cls('w1') + ' [data-set=duty]'); await click(cls('w3') + ' [data-set=cancelled]'); await click('[data-do=undoday]');
        for (let i = 0; i < 4; i++) await click('[data-do=undo]');
        assert.deepEqual(await saved(), first);
    });
    await check('typed upcoming classes are used and returned, and total follows the rule', async () => {
        await seed(state([course(1, 'CSE205', { currentPresent: 9, currentTotal: 12, present: 9, total: 16, futureTotal: 4 })]));
        await click(cls('w1') + ' [data-set=absent]'); await click('[data-do=confirm]');
        let c = (await saved()).subjects[0]; assert.deepEqual([c.currentTotal, c.futureTotal, c.total], [14, 2, 16]);
        assert.match(await page.locator('[data-ref="course:1"]').innerText(), /Entered/);
        await click('[data-do=undo]'); c = (await saved()).subjects[0]; assert.deepEqual([c.currentTotal, c.futureTotal, c.total], [12, 4, 16]);
    });
    await check('Hub and push values are the same with and without schedule classes', async () => {
        await seed({ scheduleState_v4: null }); const without = await outside();
        await seed(); assert.deepEqual(await outside(), without);
    });
    await check('changing the timetable leaves past marks alone and asks for nothing again', async () => {
        await seed(); await click('[data-do=confirm]'); const before = await saved();
        await run(() => { Study.planner.editWeek(3, l => l.filter(b => b.id !== 'w1').map(b => b.id === 'w2' ? { ...b, activity: 'PHY110', time: '08:00-09:00' } : b)); }); await settle();
        assert.deepEqual(await saved(), before);
        const rows = await run(() => Study.attendance.day('2027-01-13').map(c => [c.courseId, c.mark?.type]));
        assert.equal(rows.length, 4); assert.ok(rows.every(r => r[1] === 'present'));
        assert.deepEqual(rows.map(r => r[0]).sort(), [1, 1, 2, 3]);
        assert.equal(await run(() => Study.planner.unmarkedClasses('2027-01-13').length), 0);
    });
    await check('old timetable days never double after Use schedule', async () => {
        const at = new Date('2027-01-06T17:00:00').getTime(), row = (id, t) => ({ id, date: new Date(at).toISOString(), type: t, viaTimetable: true, fut: 0, day: '2027-01-06', slot: id === 'a' ? 0 : 1 });
        await seed({ study_term_v1: term({ start: '2027-01-04' }), ...state([course(1, 'CSE205', { currentPresent: 1, currentTotal: 1, present: 1, total: 1, history: [row('a', 'present')] }), course(2, 'MTH166', { currentTotal: 1, total: 1, history: [row('b', 'absent')] }), course(3, 'PHY110')],
            { timetable: { 3: [1, { id: 2, time: '11:00' }] }, dayLog: { '2027-01-06': { at, classes: [{ id: 'x', subjectId: 1, slot: 0, type: 'present' }, { id: 'y', subjectId: 2, slot: 1, type: 'absent' }] } } }) });
        assert.equal(await page.locator('.f06-class').count(), 2);
        await click('[data-do=useall]');
        assert.equal(await page.locator('.f06-class').count(), 4);
        const past = await run(() => Study.attendance.day('2027-01-06').map(c => [c.blockId, c.mark?.id]));
        assert.deepEqual(past, [['w1', 'x'], ['w2', 'y'], ['w3', undefined], ['w4', undefined]]);
        assert.deepEqual((await saved()).timetable[3], [1, { id: 2, time: '11:00' }]);
        await click('[data-day="2027-01-06"]'); await click(cls('w2') + ' [data-set=duty]');
        const c = (await saved()).subjects[1]; assert.deepEqual([c.currentTotal, c.history.length, c.history[0].type], [1, 1, 'duty']);
    });
    await check('marks saved by the old app without a day still correct cleanly', async () => {
        const at = new Date('2027-01-06T17:00:00').getTime();
        await seed(state([course(1, 'CSE205', { currentPresent: 1, currentTotal: 1, present: 1, total: 1, history: [{ date: new Date(at).toISOString(), type: 'present' }] })], { timetable: { 3: [1] }, dayLog: { '2027-01-06': { at, classes: [{ subjectId: 1, slot: 0, type: 'present' }] } } }));
        await run(() => ttShiftCheckInDate(-7)); await settle(); await click('.f06-class [data-set=absent]');
        const s = await saved(); assert.deepEqual([s.subjects[0].currentPresent, s.subjects[0].currentTotal, s.subjects[0].history.length, s.dayLog['2027-01-06'].classes[0].type], [0, 1, 1, 'absent']);
    });
    await check('yesterday is fixed in two clicks from the unmarked chip', async () => {
        await seed({ scheduleState_v4: { currentDay: 'tuesday', slotsByDay: { tuesday: [slot('t1', '09:00-10:00', 'CSE205', 10009)] } } });
        assert.match(await page.locator('.f06-chip').first().innerText(), /1 unmarked/);
        await click('.f06-chip'); await click('[data-do=confirm]');
        assert.equal((await saved()).subjects[0].currentTotal, 21);
        await click(`[data-day="2027-01-13"]`); assert.equal(await page.locator('.f06-chip').count(), 0);
    });
    await check('planned absence shows its effect, marks nothing, then starts as Absent', async () => {
        await seed();
        await click('[data-do=plan]'); await page.fill('[name=from]', '2027-01-20'); await page.fill('[name=to]', '2027-01-20'); await click('[data-reason="Duty leave"]');
        assert.match(await page.locator('.f06-plan').innerText(), /CSE205 budget -?\d+ → -?\d+/);
        await click('dialog[open] footer .primary');
        const s = await saved(); assert.equal(s.plans.length, 1); assert.deepEqual(s.dayLog, {});
        await page.clock.setFixedTime(new Date('2027-01-20T18:00:00')); await run(() => renderAttendanceCheckIn()); await settle(); await run(() => ttJumpToToday());
        assert.match(await page.locator('[data-do=confirm]').innerText(), /Confirm 4 absent/); await click('[data-do=confirm]');
        let c = (await saved()).subjects[1]; assert.deepEqual([c.currentPresent, c.currentTotal, c.history[0].dutyPending], [9, 11, true]);
        await click('[data-approve^="2|"]'); c = (await saved()).subjects[1];
        assert.deepEqual([c.currentPresent, c.currentTotal, c.history[0].type, c.history[0].dutyPending], [9, 11, 'duty', undefined]);
        await page.clock.setFixedTime(new Date('2027-01-13T10:30:00'));
    });
    await check('a course at its limit puts Attend on its blocks', async () => {
        await seed({ study_term_v1: term({ end: '2027-01-27' }), ...state([course(2, 'MTH166', { currentPresent: 6, currentTotal: 9, present: 6, total: 9 })]) });
        const f = await run(() => Study.facts.for('block', '2027-01-20~w2').map(x => [x.text, x.open]));
        assert.deepEqual(f, [['Attend', 'course:2']]);
        assert.deepEqual(await run(() => Study.facts.for('course', 2).map(x => x.key)), ['attendance:2']);
        await click('[data-quiet="2"]'); assert.deepEqual(await run(() => Study.facts.for('course', 2)), []);
    });
    await check('a sync previews, keeps old numbers and rows, and undo restores both', async () => {
        await seed(); await click(cls('w2') + ' [data-set=duty]'); await click('[data-do=confirm]'); const before = await saved();
        await click('[data-expand="2"]'); await click('[data-sync="2"]');
        await page.fill('.f06-sync [name=held]', '14'); await page.fill('.f06-sync [name=duty]', '3');
        assert.match(await page.locator('.f06-sync').innerText(), /held 11 → 14, duty leave 1 → 3/);
        await page.keyboard.press('Enter'); await settle();
        let s = await saved(); const c = s.subjects[1];
        assert.deepEqual([c.currentPresent, c.currentTotal, c.total, c.history.filter(h => h.synced).length, c.history.filter(h => h.type === 'duty').length], [9, 14, 14, 2, 3]);
        assert.deepEqual([s.syncs[0].was, s.syncs[0].now], [{ present: 9, held: 11, duty: 1 }, { present: 9, held: 14, duty: 3 }]);
        // Lower duty leave removes synced rows first, then asks about the student's own.
        await click('[data-sync="2"]'); await page.fill('.f06-sync [name=duty]', '0'); await page.keyboard.press('Enter'); await settle();
        assert.match(await page.locator('.f06-sync').innerText(), /Choose exactly 1/);
        await page.check('[data-leave]'); await page.click('dialog[open] footer .primary'); await settle();
        s = await saved(); assert.deepEqual([s.subjects[1].currentPresent, s.subjects[1].currentTotal, s.subjects[1].history.length, s.subjects[1].history[0].type, s.dayLog['2027-01-13'].classes[1].type], [9, 14, 1, 'absent', 'absent']);
        await click('[data-do=undo]'); await click('[data-do=undo]'); assert.deepEqual(await saved(), before);
    });
    await check('two courses on one block ask once', async () => {
        await seed(state([course(1, 'CSE205: Theory'), course(4, 'CSE205: Lab')]));
        assert.equal(await page.locator(cls('w1') + ' [data-which]').count(), 2);
        await click(cls('w1') + ' [data-course="4"]');
        assert.equal((await saved()).blockPrefs.w1.courseId, 4); assert.equal(await page.locator(cls('w1') + ' [data-set]').count(), 4);
    });
    await check('a 2-hour lab counts as two classes by default, can be overridden, and past marks stay', async () => {
        await seed(); assert.match(await page.locator(cls('w3')).innerText(), /Counts as 2 classes/);
        await click(cls('w3') + ' [data-units]'); await page.getByRole('menuitem', { name: /Count as 1 class/ }).click(); await settle();
        assert.equal(await run(() => Study.attendance.outlook(3).R), 7);
        await click(cls('w3') + ' [data-units]'); await page.getByRole('menuitem', { name: /Count as 2 classes/ }).click(); await settle();
        assert.equal(await run(() => Study.attendance.outlook(3).R), 14);
        await click('[data-do=confirm]'); assert.equal((await saved()).subjects[2].currentTotal, 12);
        await click('.f06-class.marked[data-id=w3] [data-set=absent]'); assert.deepEqual((await saved()).subjects[2].history.map(h => h.type), ['absent', 'absent']);
        await click('[data-do=undoday]'); assert.equal((await saved()).subjects[2].currentTotal, 10);
    });
    await check('skipped and cancelled blocks, holidays and Class is on', async () => {
        await seed(); await run(() => { Study.planner.change('2027-01-13', 'w1', { skip: true }); Study.planner.change('2027-01-13', 'w2', { skip: 'cancelled' }); }); await settle();
        assert.match(await page.locator('[data-do=confirm]').innerText(), /Confirm 2 present, 1 cancelled/);
        await click('[data-do=confirm]'); assert.deepEqual((await saved()).subjects.map(c => c.currentTotal), [21, 10, 12]);
        await seed({ study_term_v1: term({ holidays: [{ id: 'h', start: '2027-01-13', end: '2027-01-13', name: 'Diwali', kind: 'holiday' }] }) });
        assert.match(await page.locator('.f06-checkin').innerText(), /Holiday, Diwali/); assert.equal(await page.locator('[data-do=confirm]').count(), 0);
        await click('[data-ison=w2]'); assert.match(await page.locator('[data-do=confirm]').innerText(), /Confirm 1 present/);
    });
    await check('keys set results, move between classes and confirm', async () => {
        await seed(); await page.locator(cls('w1')).focus(); await page.keyboard.press('a'); await settle(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('d'); await settle();
        assert.equal(await run(() => document.activeElement.dataset.id), 'w2');
        assert.match(await page.locator('[data-do=confirm]').innerText(), /2 present, 1 absent, 1 duty leave/);
        await page.keyboard.press('ControlOrMeta+Enter'); await settle(); assert.equal(Object.keys((await saved()).dayLog).length, 1);
        assert.deepEqual(await run(() => Study.keys.clashes), []);
    });
    await check('a course mark fills today first, then asks about an extra class', async () => {
        await seed(); await click('[data-mark="1"]'); await page.getByRole('menuitem', { name: /Absent/ }).click(); await settle();
        await click('[data-mark="1"]'); await page.getByRole('menuitem', { name: /Present/ }).click(); await settle();
        assert.deepEqual((await saved()).dayLog['2027-01-13'].classes.map(r => r.blockId), ['w1', 'w4']);
        await click('[data-mark="1"]'); assert.match(await page.locator('dialog[open] h2').innerText(), /Add an extra class for CSE205\?/);
        await page.click('dialog[open] footer .primary'); await settle(); const s = await saved();
        assert.equal(s.makeups['2027-01-13'].length, 1); assert.equal(s.subjects[0].currentTotal, 23); assert.equal(s.makeups['2027-01-13'][0].slot, s.dayLog['2027-01-13'].classes[2].slot);
    });
    await check('goal, title, counts and starting numbers edit in place', async () => {
        await seed(); await page.click('[data-edit="f06c:1:goal"]'); await page.keyboard.type('80'); await page.keyboard.press('Enter'); await settle();
        assert.equal((await saved()).subjects[0].goal, 80); await click('[data-expand="1"]');
        const edit = async (field, value) => { await page.click(`[data-edit="f06c:1:${field}"]`); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type(value); await page.keyboard.press('Enter'); await settle(); };
        await edit('title', 'DSA'); await edit('upcoming', '18'); await edit('startHeld', '22');
        const c = (await saved()).subjects[0]; assert.deepEqual([c.name, c.futureTotal, c.currentTotal, c.total, c.currentPresent], ['CSE205: DSA', 18, 22, 40, 14]);
        await click('[data-do=undo]'); assert.equal((await saved()).subjects[0].currentTotal, 20);
        await click('[data-goal="1|85"]'); assert.equal((await saved()).subjects[0].goal, 85);
    });
    await check('courses track from the schedule, archive, restore and delete with undo', async () => {
        await seed(state([])); assert.match(await page.locator('[data-feature=F06]').innerText(), /Track these 3 subjects from your schedule/);
        await page.fill('[name=p0]', '14'); await page.fill('[name=h0]', '20'); await click('[data-track] [type=submit]');
        let s = await saved(); assert.deepEqual(s.subjects.map(c => [c.name, c.currentPresent, c.currentTotal, c.goal, c.subjectId]), [['CSE205: Data Structures', 14, 20, 75, 's-cse205'], ['MTH166: Calculus', 0, 0, 75, 's-mth166'], ['PHY110: Physics', 0, 0, 75, 's-phy110']]);
        const id = s.subjects[0].id; await click(`[data-expand="${id}"]`); await click(`[data-archive="${id}"]`); await page.locator('dialog[open] footer .primary').click(); await settle(); assert.ok((await saved()).subjects[0].archived);
        await click('details[data-key=archived] summary'); await click(`[data-restore="${id}"]`); assert.equal((await saved()).subjects[0].archived, false);
        await run(id => { deleteSubject(id); }, id); await settle(); await page.locator('dialog[open] footer button', { hasText: 'Delete course' }).click(); await settle(); assert.equal((await saved()).subjects.length, 2); await click('[data-do=undo]'); assert.equal((await saved()).subjects.length, 3);
    });
    await check('no term asks for the end date, and marks convert only with a table', async () => {
        await seed({ study_term_v1: null }); assert.match(await page.locator('[data-ref="course:1"]').innerText(), /Attend the next 4 to reach 75%/);
        await click('[data-expand="1"]'); assert.match(await page.locator('.f06-facts').innerText(), /70.0%(, no marks table yet| Set your marks table)/);
        await page.fill('#f06-end', '2027-04-30'); await click('[data-term] button'); assert.match(await page.locator('[data-ref="course:1"]').innerText(), /Can miss \d+ of \d+ left by/);
    });
    await check('Today can open the check-in in a sheet, which closes when the day is done', async () => {
        await seed(); await run(() => { Study.open({ feature: 'today' }); Study.attendance.openCheckIn(); }); await settle();
        await click('dialog[open] ' + cls('w2') + ' [data-set=absent]');
        assert.match(await page.locator('dialog[open] [data-do=confirm]').innerText(), /Confirm 3 present, 1 absent/);
        await click('dialog[open] [data-do=confirm]'); assert.equal(await page.locator('dialog[open]').count(), 0);
        assert.equal((await saved()).dayLog['2027-01-13'].classes.length, 4); assert.equal(await run(() => document.body.dataset.activeSub), 'today');
        await run(() => Study.open({ feature: 'attendance' })); await settle(); assert.equal(await page.locator('.f06-class.marked').count(), 4);
    });
    await check('proposals can be turned off', async () => {
        await seed(); await click('details[data-key=settings] summary'); await page.uncheck('[data-prefill]'); await settle();
        assert.equal(await page.locator('.f06-class.proposed').count(), 0); assert.equal(await page.locator('[data-do=confirm]').count(), 0);
    });
    await check('a second load writes nothing', async () => {
        await seed(); const a = await run(() => localStorage.attendanceState_v1); await page.reload(); await page.clock.runFor(900); assert.equal(await run(() => localStorage.attendanceState_v1), a);
    });
    await check('user text is escaped', async () => {
        await seed(state([course(1, 'CSE205: <img src=x onerror=window.hacked=1>')])); await click('[data-expand="1"]'); await settle();
        assert.equal(await page.locator('[data-feature=F06] img').count(), 0); assert.equal(await run(() => window.hacked), undefined);
    });
    await check('a term of classes and 12 courses draws quickly', async () => {
        const week = Object.fromEntries(['monday', 'tuesday', 'wednesday', 'thursday', 'friday'].map((d, w) => [d, Array.from({ length: 7 }, (_, i) => slot(d + i, `${8 + i}:00-${9 + i}:00`.replace(/^(\d):/, '0$1:').replace(/-(\d):/, '-0$1:'), 'SUB' + ((w * 7 + i) % 12), 11000 + w * 10 + i))]));
        await seed({ scheduleState_v4: { currentDay: 'monday', slotsByDay: week }, study_term_v1: term({ end: '2027-05-30' }), ...state(Array.from({ length: 12 }, (_, i) => course(i + 1, 'SUB' + i, { currentPresent: 30, currentTotal: 40, present: 30, total: 40 }))) });
        const first = Date.now(); await run(() => { attendanceState.prefill = true; saveAttendanceState(); return new Promise(f => queueMicrotask(() => queueMicrotask(f))); });
        const ms = Date.now() - first; assert.equal(await page.locator('.f06-course').count(), 12);
        console.log('    redraw', ms, 'ms'); assert.ok(ms < 1000);
    });
    for (const [width, theme] of [[390, 'light'], [390, 'dark'], [820, 'light'], [1440, 'light']]) await check(`layout fits at ${width} ${theme}`, async () => {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 960 }); await seed({}, theme); await click('[data-expand="1"]');
        const r = await run(() => {
            const host = document.querySelector('[data-feature=F06]'), out = [...host.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('svg')).map(e => e.className);
            const small = innerWidth < 760 ? [...host.querySelectorAll('.f06-set button,.fx-btn:not(.small),.f06-ladder button')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.textContent) : [];
            scrollTo(0, 0); return { wide: document.documentElement.scrollWidth - innerWidth, out, small };
        });
        assert.deepEqual(r, { wide: 0, out: [], small: [] });
        if (width === 390) { const c = await page.locator('[data-do=confirm]').boundingBox(), nav = await page.locator('#v8Nav').boundingBox(); assert.ok(c.y + c.height <= nav.y, 'Confirm sits above the nav'); }
    });
    await check('no page errors and no browser dialogs', async () => { assert.deepEqual(errors, []); assert.deepEqual(natives, []); });
    await browser.close();
    console.log(results.filter(Boolean).length + '/' + results.length);
    process.exitCode = results.every(Boolean) ? 0 : 1;
})();
