// Checks for the Schedule page. Run with STUDY_FILE pointing at a build.
// The clock is fixed at Wednesday 13 January 2027, 10:20.
const assert = require('node:assert/strict');
const { open, chromium } = require('./walk.cjs');

// ---------- A small iCalendar reader ----------

const unfold = text => text.replace(/\r\n[ \t]/g, '').split('\r\n').filter(Boolean);
function parse(text) {
    const lines = unfold(text), events = []; let e = null, zone = null, off = null;
    for (const line of lines) {
        const i = line.search(/:/), [name] = line.slice(0, i).split(';'), value = line.slice(i + 1);
        if (line === 'BEGIN:VEVENT') e = { ex: [] };
        else if (line === 'END:VEVENT') { events.push(e); e = null; }
        else if (e) { if (name === 'EXDATE') e.ex.push(value); else e[name] = value; }
        else if (name === 'TZID') zone = value;
        else if (name === 'TZOFFSETTO') off = (value[0] === '-' ? -1 : 1) * (+value.slice(1, 3) * 60 + +value.slice(3, 5));
    }
    return { events, zone, off };
}
const stamp = v => Date.UTC(+v.slice(0, 4), +v.slice(4, 6) - 1, +v.slice(6, 8), +(v.slice(9, 11) || 0), +(v.slice(11, 13) || 0), +(v.slice(13, 15) || 0));
const local = ms => new Date(ms).toISOString().slice(0, 16);
/** Every occurrence between two dates, as "uid start end". */
function expand(text, from, to) {
    const { events, off } = parse(text), out = [], a = stamp(from.replace(/-/g, '')), z = stamp(to.replace(/-/g, '')) + 864e5;
    const put = (e, start) => { if (start >= a && start < z) out.push(e.UID.split('@')[0] + ' ' + local(start) + ' ' + (e.DTEND && e.DTSTART.includes('T') ? local(start + stamp(e.DTEND) - stamp(e.DTSTART)) : '')); };
    for (const e of events) {
        if (!e.RRULE) { put(e, stamp(e.DTSTART)); continue; }
        const until = /UNTIL=(\w+)/.exec(e.RRULE)?.[1], last = !until ? z : until.endsWith('Z') ? stamp(until) + off * 6e4 : stamp(until);
        const moved = events.filter(o => o.UID === e.UID && o['RECURRENCE-ID']).map(o => o['RECURRENCE-ID']);
        for (let t = stamp(e.DTSTART); t <= last && t < z; t += 7 * 864e5) {
            const key = new Date(t).toISOString().replace(/[-:]|\.\d+Z/g, '').slice(0, 15);
            if (!e.ex.includes(key) && !moved.includes(key)) put(e, t);
        }
    }
    return out.sort();
}

(async () => {
    const browser = await chromium.launch(), errors = [], results = [];
    const page = await open(browser, 1440, 'dark');
    const watch = p => { p.setDefaultTimeout(4000); p.setDefaultNavigationTimeout(20000); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { errors.push('browser dialog'); d.dismiss(); }); };
    watch(page);
    const run = (fn, arg) => page.evaluate(fn, arg);
    const check = async (name, fn) => {
        try { await fn(); results.push(true); console.log('PASS', name); }
        catch (error) { results.push(false); console.log('FAIL', name, String(error.stack || error).split('\n').slice(0, 16).join(' | ')); }
    };
    const NOW = '2027-01-13T10:20:00', W = '2027-01-13', NEXT = '2027-01-20';
    const b = (id, time, activity, type, more = {}) => ({ id, time, activity, type, ...more });
    const base = () => ({
        study_subjects_v1: [{ code: 'CSE205', weeklyHours: 6 }, { code: 'MTH166', weeklyHours: 5 }, { code: 'INT306', weeklyHours: 4 }],
        settings_v4: { dailyGoal: 4, planning: { start: '08:00', end: '21:00' } },
        scheduleState_v4: { currentDay: 'wednesday', slotsByDay: {
            monday: [b('m1', '09:00-10:00', 'CSE205', 'class', { room: '26-307' })],
            wednesday: [b('w0', '08:00-08:45', 'INT306', 'study'), b('w1', '09:00-10:00', 'CSE205', 'class', { room: '26-307' }), b('w2', '10:00-11:30', 'MTH166', 'study'), b('w3', '13:00-14:00', 'INT306', 'class'), b('w5', '16:00-17:00', 'Spare', 'buffer'), b('w6', '23:00-00:30', 'CSE205', 'study')],
            friday: [b('f1', '10:00-12:00', 'MTH166', 'class')]
        } }
    });
    const seed = async (extra = {}, p = page) => {
        await p.evaluate(all => { localStorage.clear(); sessionStorage.clear(); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, JSON.stringify(v)); }, { ...base(), ...extra });
        await p.reload(); await p.clock.runFor(1200);
        await p.evaluate(() => jump('schedule')); await p.clock.runFor(700);
    };
    const tick = (ms = 400, p = page) => p.clock.runFor(ms);
    const F = '[data-feature=F02] ', row = (id, date = W) => page.locator(`${F}[data-ref="block:${date}~${id}"]`);
    const click = async (target, p = page) => { await (typeof target === 'string' ? p.locator(target).first() : target).click(); await tick(400, p); };
    const state = (id, date = W) => run(([d, i]) => { const x = Study.planner.block(d, i); return x && [x.state, x.time]; }, [date, id]);
    const pop = id => click(row(id).locator('[data-pop]'));
    const toast = label => click(page.locator('#toastContainer .toast-action', { hasText: label }).last());
    const type = async text => { await page.keyboard.type(text); await tick(80); };
    const plain = async () => { await page.keyboard.press('Escape'); await tick(); };
    await page.clock.install({ time: new Date(NOW) });
    await seed();

    // ---------- A02-1 ----------

    await check('A02-1 a skip changes one date, and Every Wednesday changes the rest', async () => {
        await click(row('w3').locator('[data-skip]'));
        assert.deepEqual([(await state('w3'))[0], (await state('w3', NEXT))[0]], ['skipped', 'on']);
        await toast('Every Wednesday');
        assert.deepEqual([(await state('w3'))[0], (await state('w3', NEXT))[0]], ['skipped', 'skipped']);
        await toast('Undo');
        assert.equal((await state('w3', NEXT))[0], 'on');
        await click(row('w3').locator('[data-skip]'));
        assert.equal((await state('w3'))[0], 'on');
    });
    await check('A02-1 a shift changes one date, and Every Wednesday moves the pattern', async () => {
        await pop('w3'); await click('.f02-pop [data-p="by:30"]'); await plain();
        assert.deepEqual([(await state('w3'))[1], (await state('w3', NEXT))[1]], ['13:30-14:30', '13:00-14:00']);
        await toast('Every Wednesday');
        assert.deepEqual([(await state('w3'))[1], (await state('w3', NEXT))[1], (await state('w3', NEXT))[0]], ['13:30-14:30', '13:30-14:30', 'on']);
    });
    await check('three matching weeks offer a weekly rule that can be turned off', async () => {
        const skip = { skips: { w3: { reason: 'skip' } } };
        await seed({ study_schedule_dates_v1: { days: { '2026-12-30': skip, '2027-01-06': skip, [W]: skip } } });
        await click(F + '[data-habit-never]');
        assert.equal(await page.locator(F + '[data-habit]').count(), 0);
        await toast('Undo');
        await click(F + '[data-habit]');
        assert.equal((await state('w3', NEXT))[0], 'skipped');
    });

    // ---------- A02-2 ----------

    await check('A02-2 legacy skips, shifts and buffers survive with a choice', async () => {
        const old = base().scheduleState_v4;
        const seedOld = () => seed({ scheduleState_v4: { ...old, skippedSlots: { 'wednesday-3': true }, adjustments: { 'wednesday-0': 15 }, bufferChoices: { 'wednesday-4': 'hobby' } } });
        await seedOld();
        assert.deepEqual([(await state('w3', NEXT))[0], (await state('w0', NEXT))[1]], ['skipped', '08:15-09:00']);
        assert.match(await page.locator('.f02-notice').innerText(), /3 older changes repeat every week/);
        await click(F + '[data-old=week]');
        assert.deepEqual([(await state('w3'))[0], (await state('w3', NEXT))[0], (await state('w0'))[1], (await state('w0', NEXT))[1]], ['skipped', 'on', '08:15-09:00', '08:00-08:45']);
        assert.equal(await run(() => Study.planner.block('2027-01-13', 'w5').buffer), 'hobby');
        await toast('Undo'); assert.equal((await state('w3', NEXT))[0], 'skipped');
        await click(F + '[data-old=every]');
        assert.equal(await page.locator('.f02-notice').count(), 0); assert.equal((await state('w3', NEXT))[0], 'skipped');
        await seedOld(); await click(F + '[data-old=clear]');
        assert.deepEqual([(await state('w3'))[0], (await state('w0'))[1]], ['on', '08:00-08:45']);
    });
    await check('A02-2 a second load writes nothing', async () => {
        await seed({ todosState_v4: { todos: [{ id: 5, task: 'Read', subject: 'CSE205', completed: false }] }, studypro_v7_planned: { 'wednesday-2': [5], 'wednesday-99': [5] } });
        const keys = ['study_schedule_dates_v1', 'study_links_v1', 'scheduleState_v4', 'studypro_v7_planned'];
        const read = () => run(keys => keys.map(k => localStorage.getItem(k)), keys), one = await read();
        assert.equal(JSON.parse(one[1]).filter(l => l.type === 'task-block').length, 1);
        assert.equal(await row('w2').getByText('Read').count(), 1);
        await page.reload(); await tick(1200); assert.deepEqual(await read(), one);
        await run(() => jump('schedule')); await tick();
    });

    // ---------- A02-3 ----------

    const exam = { exams_v1: [{ id: 'x1', name: 'MTE', subject: 'MTH166', date: '2027-01-15', time: '14:00', duration: 90 }] };
    const wanted = (from, to) => run(([from, to]) => {
        const out = [], P = Study.planner, at = (d, m) => P.addDays(d, Math.floor(m / 1440)) + 'T' + P.clock(m);
        for (let d = from; d <= to; d = P.addDays(d, 1)) for (const x of P.on(d).blocks) if (x.state !== 'skipped' && !x.cancelled && !x.suspended) out.push(at(d, x.start) + ' ' + at(d, x.end));
        return out.sort();
    }, [from, to]);
    const times = list => list.map(x => x.split(' ').slice(1).join(' ')).sort();
    const calendar = range => run(range => Study.schedule.calendar(range), range);
    await check('A02-3 the calendar file expands to the same blocks as the app', async () => {
        await seed({ ...exam, study_term_v1: { terms: [{ id: 't', name: 'Term', start: '2027-01-04', end: '2027-03-31', holidays: [{ id: 'h', start: '2027-01-26', end: '2027-01-27', name: 'Republic Day' }], overrides: [{ date: '2027-02-06', follows: 1 }] }], current: 't' } });
        await run(() => {
            const P = Study.planner;
            P.change('2027-01-13', 'w3', { skip: 'cancelled' }); P.change('2027-01-20', 'w1', { shift: '09:30-10:30' }); P.change('2027-02-03', 'w3', { shift: '18:00-19:00' });
            P.saveBlock({ date: '2027-01-16' }, { time: '10:00-11:00', kind: 'study', activity: 'Revise, plan; \\ rest', title: 'Revise, plan; \\ rest' });
        });
        const text = await calendar({ from: '2027-01-04', to: '2027-03-31' });
        assert.deepEqual(times(expand(text, '2027-01-04', '2027-03-31')), await wanted('2027-01-04', '2027-03-31'));
        assert.ok(expand(text, '2027-04-01', '2027-06-01').length === 0, 'stops after the term');
        const { events } = parse(text), w3 = events.filter(e => e.UID === 'w3@study-schedule-pro');
        assert.ok(w3[0].RRULE.startsWith('FREQ=WEEKLY;UNTIL=')); assert.ok(w3[0].ex.length >= 1); assert.equal(w3.filter(e => e['RECURRENCE-ID']).length, 1);
        assert.ok(events.some(e => e.SUMMARY.includes('Revise\\, plan\\; \\\\ rest')));
        assert.ok(events.every(e => /^\d{8}T\d{6}Z$/.test(e.DTSTAMP) && e.UID && e.DTSTART));
        assert.ok(text.split('\r\n').every(l => Buffer.byteLength(l) <= 75)); assert.ok(!/[^\r]\n/.test(text) && text.endsWith('END:VCALENDAR\r\n'));
    });
    await check('A02-3 no term end means no UNTIL, and a week export has single events', async () => {
        await seed(exam);
        const text = await calendar({ from: '2027-01-11' });
        assert.ok(/RRULE:FREQ=WEEKLY\r\n/.test(text)); assert.ok(!text.includes('UNTIL'));
        assert.deepEqual(times(expand(text, '2027-01-11', '2027-02-28')), await wanted('2027-01-11', '2027-02-28'));
        const week = await calendar({ from: '2027-01-11', to: '2027-01-17', only: true });
        assert.ok(!week.includes('RRULE')); assert.deepEqual(times(expand(week, '2027-01-11', '2027-01-17')), await wanted('2027-01-11', '2027-01-17'));
    });
    await check('A02-3 export takes 3 clicks and saves a file', async () => {
        await click(F + '[data-do=tools]'); await click(page.getByRole('menuitem', { name: 'Export calendar' }));
        const [file] = await Promise.all([page.waitForEvent('download'), page.locator('dialog[open]').getByRole('button', { name: 'Export' }).click()]);
        assert.match(file.suggestedFilename(), /\.ics$/); await tick();
    });

    // ---------- A02-4 ----------

    await check('A02-4 drag, keys and exact entry store the same time', async () => {
        const stored = () => run(() => JSON.parse(localStorage.getItem('study_schedule_dates_v1')).days['2027-01-13'].shifts.w3.time), out = [];
        await seed(); await click(F + '[data-view=hours]');
        await row('w3').evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await tick(); const box = await row('w3').boundingBox(); await page.mouse.move(box.x + 60, box.y + 12); await page.mouse.down(); await page.mouse.move(box.x + 60, box.y + 12 + 15 * 1.15, { steps: 5 }); await page.mouse.up(); await tick();
        out.push(await stored());
        await seed(); await row('w3').focus(); await page.keyboard.press(']'); await tick(); out.push(await stored());
        await seed(); await click(row('w3').locator('[data-edit$=":time"]')); await page.keyboard.press('ControlOrMeta+a'); await type('13:15-14:15'); await page.keyboard.press('Enter'); await tick(); out.push(await stored());
        assert.deepEqual(out, ['13:15-14:15', '13:15-14:15', '13:15-14:15']);
        assert.equal((await state('w3', NEXT))[1], '13:00-14:00');
        await row('w3').focus(); await page.keyboard.press('['); await tick(); assert.equal((await state('w3'))[1], '13:00-14:00');
    });
    await check('dragging the lower edge changes the length', async () => {
        await seed(); await click(F + '[data-view=hours]');
        await row('w3').evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await tick(); const box = await row('w3').boundingBox(); await page.mouse.move(box.x + 60, box.y + box.height - 3); await page.mouse.down(); await page.mouse.move(box.x + 60, box.y + box.height - 3 + 30 * 1.15, { steps: 5 }); await page.mouse.up(); await tick();
        assert.equal((await state('w3'))[1], '13:00-14:30');
    });
    await check('buttons stop at 60 min and exact entry does not', async () => {
        await seed(); for (let i = 0; i < 6; i++) { await row('w3').focus(); await page.keyboard.press(']'); await tick(); }
        assert.equal((await state('w3'))[1], '14:00-15:00');
        await pop('w3'); await page.locator('.f02-pop [data-f=time]').fill('18-19'); await page.keyboard.press('Enter'); await tick();
        assert.equal((await state('w3'))[1], '18:00-19:00');
        await page.locator('.f02-pop [data-f=time]').fill('soon'); await page.keyboard.press('Enter'); await tick();
        assert.match(await page.locator('.f02-pop [data-error]').innerText(), /Use a time/); await plain();
    });

    // ---------- A02-5 ----------

    await check('A02-5 exams and make-ups show but cannot be edited here', async () => {
        await seed({ ...exam, attendanceState_v1: { subjects: [{ id: 1, name: 'CSE205', currentTotal: 0, currentPresent: 0, total: 40, goal: 75, history: [] }], timetable: {}, dayLog: {}, makeups: { '2027-01-15': [{ id: 1, slot: 0, time: '16:00' }] } } });
        await click(F + '[data-day="2027-01-15"]');
        const rows = await run(() => Study.planner.on('2027-01-15').blocks.map(x => [x.origin, x.id]).filter(x => x[0] === 'exam' || x[0] === 'makeup'));
        assert.deepEqual(rows.map(r => r[0]).sort(), ['exam', 'makeup']);
        for (const [, id] of rows) { const r = row(id, '2027-01-15'); assert.equal(await r.count(), 1); assert.equal(await r.locator('[data-edit],[data-skip],[data-pop]').count(), 0); }
        await click(page.locator(F + '[data-open^="exam:"]')); assert.equal(await run(() => document.body.dataset.activeSub), 'exams');
    });

    // ---------- Adding ----------

    await check('Monday with 3 classes and 2 study blocks takes 4 clicks and 46 keys', async () => {
        await seed({ scheduleState_v4: { slotsByDay: {} } });
        let keys = 0, clicks = 0; const press = async k => { keys++; await page.keyboard.press(k); await tick(120); }, write = async t => { keys += t.length; await type(t); }, tap = async t => { clicks++; await click(t); };
        await tap(F + '[data-day="2027-01-11"]'); await tap(F + '[data-do=add]');
        for (const [code, i] of [['205', 0], ['166', 1], ['306', 2], ['205', 3], ['166', 4]]) {
            await write(code);
            if (i === 3) { clicks++; await page.locator('#f02-type').selectOption('study'); await page.locator('#f02-name').focus(); }
            await press('Enter');
        }
        const list = await run(() => Study.planner.on('2027-01-11').blocks.map(x => [x.time, x.kind, Study.subjects.get(x.subjectId)?.code]));
        assert.deepEqual(list, [['09:00-10:00', 'class', 'CSE205'], ['10:00-11:00', 'class', 'MTH166'], ['11:00-12:00', 'class', 'INT306'], ['12:00-13:00', 'study', 'CSE205'], ['13:00-14:00', 'study', 'MTH166']]);
        console.log('  steps:', clicks, 'clicks,', keys, 'keys'); assert.ok(clicks <= 4 && keys <= 46);
        assert.equal(await run(() => document.activeElement.id), 'f02-name');
        await page.keyboard.press('Escape'); await tick(); assert.equal(await page.locator('.f02-add').count(), 0);
        // Tuesday to Friday from Monday.
        clicks = 0; await tap(F + '[data-do=copy]'); clicks++; await click('dialog[open] [data-preset]'); clicks++; await click(page.locator('dialog[open]').getByRole('button', { name: 'Copy', exact: true }));
        assert.equal(await run(() => Study.planner.on('2027-01-14').blocks.length), 5); console.log('  steps: copy to 4 days', clicks, 'clicks');
    });
    await check('a typed line adds each day it names', async () => {
        await seed({ scheduleState_v4: { slotsByDay: {} } });
        await click('#f02-line'); await type('205 mon wed fri 9-10 class 26-307'); await page.keyboard.press('Enter'); await tick();
        const got = await run(() => ['2027-01-11', '2027-01-13', '2027-01-15', '2027-01-20'].map(d => Study.planner.on(d).blocks.map(x => [x.time, x.kind, x.room, x.activity])));
        assert.deepEqual(got, Array(4).fill([['09:00-10:00', 'class', '26-307', 'CSE205']])); assert.equal(await page.locator('#f02-line').inputValue(), '');
        await toast('Undo'); assert.equal(await run(() => Study.planner.on('2027-01-13').blocks.length), 0);
    });
    await check('a line that cannot be read stays, and good lines are saved', async () => {
        await page.locator('#f02-line').fill('205 mon 9-10 class\n166 tue sometime\nzzz thu 11-12 class'); await tick();
        assert.match(await page.locator('#f02-preview').innerText(), /Could not read the time/); assert.match(await page.locator('#f02-preview').innerText(), /Pick a subject/);
        await click(F + '[data-do=lines]');
        assert.equal(await page.locator('#f02-line').inputValue(), '166 tue sometime\nzzz thu 11-12 class');
        await click(F + '[data-keep]'); await click(F + '[data-do=lines]');
        assert.equal(await run(() => Study.planner.on('2027-01-14').blocks[0].activity), 'zzz');
    });
    await check('a bare hour from 1 to 6 means the afternoon', async () => {
        await seed({ scheduleState_v4: { slotsByDay: {} } }); await page.locator('#f02-line').fill('205 2-3 study\n166 04:00-05:00 study\n306 11-1 study'); await tick();
        assert.match(await page.locator('#f02-preview').innerText(), /14:00/); await click(F + '[data-do=lines]');
        assert.deepEqual(await run(() => Study.planner.on('2027-01-13').blocks.map(x => x.time)), ['04:00-05:00', '11:00-13:00', '14:00-15:00']);
    });
    await check('an unknown subject waits for a pick in the row', async () => {
        await click(F + '[data-do=add]'); await page.keyboard.press('Enter'); await tick();
        assert.match(await page.locator('.f02-add [role=alert]').innerText(), /Enter a subject or name/); await plain();
    });
    await check('a free time in Hours opens the row with that start, and Only this date works', async () => {
        await seed(); await click(F + '[data-view=hours]');
        await page.setViewportSize({ width: 1440, height: 1900 }); await page.evaluate(() => scrollTo(0, 0)); await tick(); const g = await page.locator('.f02-hours').boundingBox(); await page.mouse.click(g.x + 300, g.y + (18 * 60 - 480) * 1.15 + 3); await tick();
        assert.equal(await page.locator('#f02-start').inputValue(), '18:00'); await page.setViewportSize({ width: 1440, height: 960 });
        await click(F + '[data-repeat=once]'); await page.locator('#f02-name').fill('205'); await page.keyboard.press('Enter'); await tick();
        assert.equal(await run(() => Study.planner.on('2027-01-20').blocks.length), 6); assert.equal(await run(() => Study.planner.on('2027-01-13').blocks.length), 7);
        await toast('Every Wednesday'); assert.equal(await run(() => Study.planner.on('2027-01-20').blocks.length), 7);
    });
    await check('classes can be built from attendance with a stated length', async () => {
        await seed({ scheduleState_v4: { slotsByDay: {} }, attendanceState_v1: { subjects: [{ id: 1, name: 'CSE205', currentTotal: 0, currentPresent: 0, total: 40, goal: 75, history: [] }], timetable: { 1: [{ id: 1, time: '09:00' }], 3: [{ id: 1, time: '11:00' }] }, dayLog: {}, makeups: {} } });
        const lines = await run(() => [1, 3].map(w => ttClassesFor(w).length)); assert.deepEqual(lines, [1, 1]);
        await click(F + '[data-do=tools]'); await click(page.getByRole('menuitem', { name: 'Build from attendance' }));
        assert.match(await page.locator('#f02-preview').innerText(), /assumed to last 60 min/); await click(F + '[data-do=lines]');
        assert.deepEqual(await run(() => ['2027-01-11', '2027-01-13'].map(d => Study.planner.on(d).blocks.filter(x => x.origin === 'weekly').map(x => x.time))), [['09:00-10:00'], ['11:00-12:00']]);
    });

    // ---------- Changing ----------

    await check('subject, name, room and type change the weekly block', async () => {
        await seed(); await pop('w1');
        await page.locator('.f02-pop [data-f=subject]').selectOption('MTH166'); await tick();
        await page.locator('.f02-pop [data-f=room]').fill('33-101'); await page.keyboard.press('Enter'); await tick();
        await page.locator('.f02-pop [data-f=type]').selectOption('class:P'); await tick();
        await page.locator('.f02-pop [data-f=title]').fill('Matlab'); await page.keyboard.press('Enter'); await tick(); await plain();
        assert.deepEqual(await run(() => { const x = Study.planner.block('2027-01-20', 'w1'); return [x.activity, x.subjectId, x.room, x.classType, x.title]; }), ['MTH166', 's-mth166', '33-101', 'P', 'Matlab']);
        await run(() => { for (let i = 0; i < 4; i++) Study.undo.last(); }); await tick();
        assert.deepEqual(await run(() => { const x = Study.planner.block('2027-01-20', 'w1'); return [x.activity, x.room]; }), ['CSE205', '26-307']);
    });
    await check('a typed subject code changes the block, and typing in a list stays on the page', async () => {
        await seed(); await click(row('w3').locator('[data-edit$=":subject"]')); await type('205'); await page.keyboard.press('Enter'); await tick();
        await click(row('w3').locator('[data-edit$=":type"]')); await type('class2'); await tick(); await page.keyboard.press('Escape'); await tick(1000); assert.equal((await state('w3'))[0], 'on');
        assert.deepEqual(await run(() => [Study.planner.block('2027-01-20', 'w3').activity, document.body.dataset.activeSub]), ['CSE205', 'schedule']);
        await page.emulateMedia({ media: 'print' }); await run(() => dispatchEvent(new Event('beforeprint')));
        assert.match(await page.locator('.f02-print').innerText(), /Wednesday, January 13[\s\S]*13:00–14:00\s*CSE205/); assert.equal(await page.locator('.f02-dayPanel').isVisible(), false);
        await page.emulateMedia({ media: 'screen' });
    });
    await check('repeat days, duplicate, delete and undo', async () => {
        await seed(); await pop('w1');
        await page.locator('.f02-pop [data-f="day:4"]').check({ force: true }); await tick();
        assert.equal(await run(() => Study.planner.on('2027-01-14').blocks.length), 1);
        await page.locator('.f02-pop [data-f="day:4"]').uncheck({ force: true }); await tick(); assert.equal(await run(() => Study.planner.on('2027-01-14').blocks.length), 0);
        await click('.f02-pop [data-p=copy]'); assert.equal(await run(() => Study.planner.on('2027-01-13').blocks.length), 7); assert.equal(await run(() => Study.planner.on('2027-01-20').blocks.length), 6);
        await pop('w1'); await click('.f02-pop [data-p=delete]'); assert.equal(await state('w1', NEXT), null);
        await toast('Undo'); assert.ok(await state('w1', NEXT));
    });
    await check('a one-off block moves to another date and keeps its task link', async () => {
        await seed({ todosState_v4: { todos: [{ id: 5, task: 'Read', subject: 'CSE205', completed: false }] } });
        const id = await run(() => { const r = Study.planner.saveBlock({ date: '2027-01-13' }, { time: '18:00-19:00', kind: 'study', activity: 'CSE205', subjectId: 's-cse205' }); Study.links.add('task-block', { kind: 'task', id: 5 }, { kind: 'block', id: '2027-01-13~' + r.block.id }); return r.block.id; }); await tick();
        await pop(id); await page.locator('.f02-pop [data-f=date]').fill('2027-01-14'); await tick();
        assert.equal(await row(id, '2027-01-14').getByText('Read').count(), 1); assert.equal(await state(id), null);
    });
    await check('a clash shows, can be kept, and can be shifted', async () => {
        await seed(); await run(() => Study.planner.saveBlock({ date: '2027-01-13' }, { id: 'c1', time: '13:30-14:15', kind: 'study', activity: 'CSE205', subjectId: 's-cse205' })); await tick();
        await click(row('c1').locator('[data-clash]')); await click(page.getByRole('menuitem', { name: /Shift to/ })); assert.equal((await state('c1'))[1], '14:15-15:00');
        await run(() => Study.undo.last()); await tick(); await click(row('c1').locator('[data-clash]')); await click(page.getByRole('menuitem', { name: 'Keep both' }));
        assert.equal(await page.locator(F + '[data-clash]').count(), 0);
    });
    await check('a skipped study block offers one free time', async () => {
        await seed(); await click(row('w2').locator('[data-skip]')); await click(row('w2').locator('[data-swap]'));
        const auto = await run(() => Object.entries(JSON.parse(localStorage.getItem('study_schedule_dates_v1')).days).flatMap(([d, x]) => (x.blocks || []).map(y => [d >= '2027-01-13', y.source, y.subjectId])));
        assert.deepEqual(auto, [[true, 'auto', 's-mth166']]); assert.equal(await row('w2').locator('[data-swap]').count(), 0);
    });
    await check('copying a day can merge or replace', async () => {
        await seed(); await click(F + '[data-do=copy]'); await page.locator('dialog[open] [name=day][value="5"]').check({ force: true });
        assert.match(await page.locator('.f02-count').innerText(), /1 clash/); await page.locator('dialog[open] [value=replace]').check(); assert.match(await page.locator('.f02-count').innerText(), /1 block will be replaced/);
        await click(page.locator('dialog[open]').getByRole('button', { name: 'Copy', exact: true })); assert.equal(await run(() => Study.planner.on('2027-01-15').blocks.length), 6); assert.equal(await state('f1', '2027-01-15'), null);
        await toast('Undo'); assert.ok(await state('f1', '2027-01-15'));
    });
    await check('clearing the week leaves the pattern, outcomes and other weeks', async () => {
        await seed(); await run(() => { const P = Study.planner; P.change('2027-01-13', 'w3', { skip: 'skip' }); P.change('2027-01-20', 'w3', { skip: 'skip' }); P.change('2027-01-13', 'w0', { outcome: true }); }); await tick();
        await click(F + '[data-do=tools]'); await click(page.getByRole('menuitem', { name: 'Clear changes this week' })); await click(page.locator('dialog[open]').getByRole('button', { name: 'Clear changes' }));
        assert.deepEqual([(await state('w3'))[0], (await state('w3', NEXT))[0], await run(() => Study.planner.outcome('2027-01-13', 'w0').followed)], ['on', 'skipped', true]);
    });

    // ---------- Planning and outcomes ----------

    await check('a week plan is a proposal until it is accepted', async () => {
        await seed({ ...exam, todosState_v4: { todos: [{ id: 5, task: 'Worksheet', subject: 'INT306', dueDate: '2027-01-15', estimatedMinutes: 45, completed: false }] } });
        const count = () => run(() => Object.values(Study.read('study_schedule_dates_v1', { days: {} }).days || {}).flatMap(x => x.blocks || []).length);
        await click(F + '[data-do=plan]'); assert.equal(await count(), 0);
        const n = await page.locator('#f02-plan [data-id]').count(); assert.ok(n > 2); assert.match(await page.locator('#f02-plan').innerText(), /under target/);
        await click(page.locator('#f02-plan [data-drop]').last()); assert.equal(await page.locator('#f02-plan [data-id]').count(), n - 1);
        await click(F + '[data-do=acceptAll]'); assert.equal(await count(), n - 1);
        const bad = await run(() => ['2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16', '2027-01-17'].flatMap(d => Study.planner.on(d).blocks.filter(x => x.source === 'auto' && (x.clashes.length || x.start < 480 || x.end > 1260 || d === '2027-01-13' && x.start < 620)))); assert.deepEqual(bad, []);
        assert.equal(await run(() => Study.links.for('task', 5).length), 1);
        await toast('Undo'); assert.equal(await count(), 0);
    });
    await check('a suggestion can be edited and refuses a taken time', async () => {
        await click(F + '[data-do=plan]'); await click('#f02-plan [data-change="0"]');
        await page.locator('[data-plan-day="0"]').selectOption('2027-01-14'); await page.locator('[data-plan-time="0"]').fill('7-8'); await click('#f02-plan [data-save="0"]');
        assert.match(await page.locator('#f02-plan [role=alert]').innerText(), /not free/);
        await run(() => Study.planner.saveBlock({ date: '2027-01-16' }, { id: 'busy', time: '08:00-21:00', kind: 'other', activity: 'Trip' })); await tick();
        if (await page.locator('#f02-plan [data-change]', { hasText: 'Cancel' }).count()) await click(page.locator('#f02-plan [data-change]', { hasText: 'Cancel' }).first());
        await click(F + '[data-do=acceptAll]'); assert.equal(await run(() => Study.planner.on('2027-01-16').blocks.filter(x => x.source === 'auto').length), 0);
        assert.match(await page.locator('#f02-plan').innerText(), /taken now/);
    });
    await check('outcomes need one tap, and a session decides without a tap', async () => {
        await seed({ study_sessions_v1: [{ id: 's1', subjectId: 's-mth166', subject: 'MTH166', source: 'timer', start: Date.parse('2027-01-06T10:00:00'), durationSec: 4800 }] });
        await click(row('w0').locator('[data-outcome="1"]')); assert.deepEqual(await run(() => Study.planner.outcome('2027-01-13', 'w0')), { followed: true, source: 'tap' });
        await click(F + '[data-week="-7"]'); assert.equal(await row('w2', '2027-01-06').locator('[data-outcome]').count(), 0); assert.match(await row('w2', '2027-01-06').innerText(), /from a session/);
    });

    await check('Start passes the block to the timer', async () => {
        await seed();
        assert.deepEqual(await run(() => { const old = Study.session, out = []; Study.session = { start: o => { out.push([o.subjectId, o.blockId, o.minutes > 60 && o.minutes <= 70, o.origin]); return true; } }; document.querySelector('[data-feature=F02] [data-start]').click(); Study.session = old; return out; }), [['s-mth166', 'w2', true, 'block:2027-01-13~w2']]);
        await click(F + '[data-start]'); assert.equal(await run(() => document.body.dataset.activeSub), 'timer');
    });

    // ---------- Reminders and old names ----------

    await check('reminders follow the changes made to one date', async () => {
        await seed({ settings_v4: { ...base().settings_v4, notifyBlockStart: true, notifyBreaks: true, reminderBefore: 10, blockAlerts: 'all' } });
        const at = async (time, change) => { await run(c => { window.__sent = []; notificationsEnabled = true; window.sendNotification = (...a) => window.__sent.push(a.slice(0, 2).join('|')); if (c) Study.planner.change('2027-01-13', 'w3', c); }, change); await page.clock.setFixedTime(new Date('2027-01-13T' + time + ':00')); return run(() => { checkNotifications(); checkNotifications(); return window.__sent; }); };
        assert.deepEqual(await at('13:00', null), ['INT306 now|Class until 14:00']);
        assert.deepEqual(await at('12:50', { shift: '13:30-14:30' }), []);
        assert.deepEqual(await at('13:20', null), ['INT306 in 10 min|Class at 13:30']);
        assert.deepEqual(await at('13:30', { skip: 'skip' }), []);
        await page.clock.setFixedTime(new Date(NOW)); await page.clock.install({ time: new Date(NOW) }).catch(() => {});
    });
    await check('old function names still work', async () => {
        await seed();
        const names = 'renderDayNav renderSchedule selectScheduleDay calculateDayStats updateScheduleStats renderTimeSlots renderSlotActions renderBufferChoices adjustSlot skipSlot unskipSlot chooseBuffer undoBuffer toggleCompletedBlocks resetWeek updateCurrentActivity downloadICS formatDateForICS formatDateTimeForICS showWeeklyResetSummary confirmWeeklyReset showDailyPlanner copyDaySchedule executeCopyDay openEditScheduleModal addEditSlotRow editSlotRowHtml saveEditScheduleModal printSchedule markBlockFollowed getScheduleAccuracyPercent updateScheduleAccuracyDisplay checkNotifications scheduleEnhancedNotifications'.split(' ');
        assert.deepEqual(await run(n => n.filter(x => typeof window[x] !== 'function'), names), []);
        assert.deepEqual(await run(() => calculateDayStats('wednesday')), { study: 3.75, classes: 2, breaks: 0 });
        await run(() => { skipSlot('wednesday-3'); adjustSlot('wednesday-0', 15); chooseBuffer('wednesday-4', 'study'); }); await tick();
        assert.deepEqual([(await state('w3'))[0], (await state('w3', NEXT))[0], (await state('w0'))[1]], ['skipped', 'on', '08:15-09:00']); assert.equal(await run(() => calculateDayStats('wednesday').study), 4.75);
        await run(() => { unskipSlot('wednesday-3'); undoBuffer('wednesday-4'); executeCopyDay('wednesday', 'thursday'); switchDay('thursday'); updateCurrentActivity(); }); await tick();
        assert.equal(await run(() => Study.planner.on('2027-01-14').blocks.length), 6); assert.match(await page.locator('.f02-dayHead h3').innerText(), /Thursday/);
        await run(() => markBlockFollowed(0, true)); assert.equal(await run(() => getScheduleAccuracyPercent()), 100);
    });
    await check('planning hours and protected times save and undo', async () => {
        await click(F + '[data-do=settings]'); await page.locator('#f02-s-end').fill('19:00'); await page.locator('#f02-s-end').blur(); await tick();
        await click(page.getByRole('button', { name: 'Add protected time' })); const d = page.locator('dialog[open]').last(); await d.getByLabel('Name').fill('Gym'); await click(d.getByRole('button', { name: 'Save' }));
        const p = await run(() => settings.planning); assert.equal(p.end, '19:00'); assert.equal(p.protected.length, 1);
        await plain(); await plain();
    });

    // ---------- Layout and access ----------

    await check('empty days, long names and small screens stay inside the page', async () => {
        for (const width of [390, 820]) {
            const p = await open(browser, width, 'light'); watch(p); await p.clock.install({ time: new Date(NOW) });
            const long = base(); for (const d of Object.values(long.scheduleState_v4.slotsByDay)) for (const x of d) x.title = 'Dynamic programming and graph traversal practice for the mid term paper ' + 'x'.repeat(50);
            await seed(long, p);
            for (const view of ['list', 'hours']) { await click(F + `[data-view=${view}]`, p); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.f02-main *')].every(e => !e.offsetWidth || e.getBoundingClientRect().right <= innerWidth + 1)), width + ' ' + view); }
            await click(F + '[data-view=list]', p); await click(F + '[data-day="2027-01-12"]', p); assert.match(await p.locator('.f02-dayPanel').innerText(), /Nothing planned on Tue/);
            if (width === 390) { await click(F + '[data-day="2027-01-13"]', p); await click(p.locator(F + '[data-ref$="~w3"] [data-pop]'), p); assert.equal(await p.locator('dialog[open] .f02-pop').count(), 1); }
            await p.context().close();
        }
    });
    await check('the keyboard changes day, opens a block and returns to it', async () => {
        await seed(); await page.keyboard.press('ArrowRight'); await tick(); assert.match(await page.locator('.f02-dayHead h3').innerText(), /Thursday/);
        await page.keyboard.press('ArrowLeft'); await tick(); await row('w3').focus(); await page.keyboard.press('s'); await tick(); assert.equal((await state('w3'))[0], 'skipped');
        await page.keyboard.press('Enter'); await tick(); assert.equal(await page.locator('.f02-pop').count(), 1); await plain(); await tick();
        assert.ok((await run(() => document.activeElement.closest('[data-ref]')?.dataset.ref || '')).endsWith('~w3'));
    });
    await check('the page raised no error and no browser dialog', async () => assert.deepEqual(errors, []));
    await browser.close();
    console.log(results.filter(Boolean).length + '/' + results.length + ' passed');
    process.exitCode = results.every(Boolean) ? 0 : 1;
})();
