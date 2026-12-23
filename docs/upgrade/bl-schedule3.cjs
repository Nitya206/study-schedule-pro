// Backlog checks for Schedule, round 2: typed times, a whole line in the Add form, clock changes, targets, clash names and the phone.
const { assert, chromium, start, suite, block, session, data } = require('./bl-fixture.cjs');
const W = '2027-01-13', F = '[data-feature=F02] ';
const zoned = (browser, timezoneId) => ({ newContext: o => browser.newContext({ ...o, timezoneId }) });
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    try {
        const app = await start(browser); apps.push(app);
        const { run, page: p } = app, empty = { scheduleState_v4: { currentDay: 'wednesday', slotsByDay: {} } };
        const seed = async more => { await app.seed(more); await app.view('schedule'); };
        const click = async t => { await (typeof t === 'string' ? p.locator(t).first() : t).click(); await app.tick(); };
        const blocks = date => run(d => Study.planner.on(d).blocks.map(b => [b.time, b.activity, b.kind]), date || W), toast = async () => (await app.toast()).join(' | ');
        // What is typed, and the time it means.
        const AFTERNOON = [['1-2:30', '13:00-14:30'], ['2-3:30', '14:00-15:30'], ['4 to 5:30', '16:00-17:30'], ['11-1:30', '11:00-13:30'], ['11:30-1:30', '11:30-13:30'], ['12-1:30', '12:00-13:30'], ['9:00-5:30', '09:00-17:30'], ['1:30-2:30', '13:30-14:30']];
        const HALF = [['1-2am', '01:00-02:00'], ['5-6am', '05:00-06:00'], ['6-7:30 am', '06:00-07:30'], ['10-11pm', '22:00-23:00'], ['11-1am', '23:00-01:00'], ['11-1pm', '11:00-13:00'], ['12-1am', '00:00-01:00'], ['9-5pm', '09:00-17:00'], ['1pm-2:30', '13:00-14:30'], ['10pm-12', '22:00-00:00']];
        const NIGHT = [['10:00-09:30', '10:00-09:30'], ['11:00-09:30', '11:00-09:30'], ['23:30-00:30', '23:30-00:30'], ['01:00-02:00', '01:00-02:00'], ['9-10:30', '09:00-10:30'], ['10-1', '10:00-13:00']];
        const lines = async list => { for (const [text, want] of list) { await p.locator('#f02-line').fill('SKYTEST ' + text + ' study'); await app.tick(100); await click('[data-do=lines]'); assert.deepEqual((await blocks()).map(b => b[0]), [want], text); await app.undo(); } };
        await seed(empty);
        await check('BL-D23 a short afternoon range in a typed line stays in the afternoon', () => lines(AFTERNOON));
        await check('BL-P5 an am or pm on the end counts for the start of a typed line', () => lines(HALF));
        await check('BL-D23 night and morning ranges in a typed line stay as typed', () => lines(NIGHT));
        await check('BL-D23 the chip says how an unclear time was read', async () => {
            await p.locator('#f02-line').fill('SKYTEST 11-1am study'); await app.tick(); assert.match(await app.text('#f02-preview'), /23:00 to 01:00[\s\S]*Ends next day/);
            await p.locator('#f02-line').fill('SKYTEST 1-2:30 study'); await app.tick(); assert.match(await app.text('#f02-preview'), /13:00 to 14:30/); assert.doesNotMatch(await app.text('#f02-preview'), /Ends next day/); await click('[data-do=clearLine]');
        });
        await check('BL-D23 the time in a row and in its options reads the same way', async () => {
            await seed(); const row = p.locator(`${F}[data-ref="block:${W}~w4"]`), at = () => run(() => Study.planner.block('2027-01-13', 'w4').time);
            for (const [text, want] of [AFTERNOON[0], AFTERNOON[4], HALF[4], NIGHT[1]]) { await click(row.locator('[data-edit$=":time"]')); await row.locator('input').fill(text); await app.press('Enter'); await app.tick(); assert.equal(await at(), want, text); }
            await click(row.locator('[data-pop]')); for (const [text, want] of [AFTERNOON[1], HALF[0]]) { await p.locator('.f02-pop [data-f=time]').fill(text); await app.press('Enter'); await app.tick(); assert.equal(await at(), want, text); } await app.press('Escape');
        });
        const open = async () => { if (!await p.locator('.f02-add').count()) await click(F + '[data-do=add]'); };
        const add = async (name, a, b) => { await open(); await p.locator('#f02-name').fill(name); if (a != null) await p.locator('#f02-start').fill(a); if (b != null) await p.locator('#f02-end').fill(b); await p.locator('#f02-name').press('Enter'); await app.tick(); };
        await check('BL-D23 the Start and End fields of the form read the same way, and say what they read', async () => {
            await seed(empty); for (const [a, b, want] of [['1-2:30', null, '13:00-14:30'], ['11-1am', null, '23:00-01:00'], ['5', '6am', '05:00-06:00'], ['13:00', '2:30', '13:00-14:30'], ['10:00', '09:30', '10:00-09:30']]) { await add('SKYTEST', a, b); assert.deepEqual((await blocks()).map(x => x[0]), [want], a + ' ' + b); await app.undo(); }
            await open(); await p.locator('#f02-start').fill('11'); await p.locator('#f02-end').fill('1am'); await app.tick(100); assert.match(await app.text('.f02-add [data-night]'), /Read as 23:00 to 01:00\. Ends next day at 01:00, 2h long/); await app.press('Escape');
        });
        await check('BL-D23 a stored time without a leading zero keeps its meaning', async () => {
            await seed({ scheduleState_v4: { currentDay: 'wednesday', slotsByDay: { wednesday: [block('o', '1:00-2:00', 'SKYTEST', 'study'), block('n', '14:00-12:00', 'MTH401', 'study')] } } });
            await run(() => executeCopyDay('wednesday', 'friday')); await app.tick(); assert.deepEqual(await run(() => Study.planner.on('2027-01-15').blocks.map(b => [b.start, b.end])), [[60, 120], [840, 720 + 1440]]);
        });
        await check('BL-D23 a whole line typed as the name fills the time and the type', async () => {
            await seed(empty); await open(); await p.locator('#f02-name').fill('SKYTEST study 23:30-00:30'); await app.press('Tab'); await app.tick();
            assert.deepEqual(await run(() => ['name', 'start', 'end', 'type'].map(k => document.querySelector('#f02-' + k).value)), ['SKYTEST', '23:30', '00:30', 'study']); assert.match(await app.text('.f02-add [data-night]'), /Ends next day at 00:30/); assert.equal(await run(() => document.activeElement.id), 'f02-start');
            await app.press('Enter'); await app.tick(); assert.deepEqual(await blocks(), [['23:30-00:30', 'SKYTEST', 'study']]); await app.undo();
            await add('SKYTEST study 23:30-00:30'); assert.deepEqual(await blocks(), [['23:30-00:30', 'SKYTEST', 'study']]); assert.match(await toast(), /SKYTEST 23:30-00:30, ends next day added every Wednesday/); await app.undo(); assert.deepEqual(await blocks(), []);
        });
        await check('BL-D23 the name keeps its days, room and plain words', async () => {
            await seed(empty); await add('SKYTEST mon wed 1-2:30 lab 26-307'); assert.deepEqual(await run(() => [1, 3].map(w => Study.planner.weekly(w).map(b => [b.time, b.classType, b.room]))), [[['13:00-14:30', 'P', '26-307']], [['13:00-14:30', 'P', '26-307']]]); await app.undo();
            await add('Sat prep group', '18:00', '19:00'); assert.deepEqual((await blocks()).map(b => b.slice(0, 2)), [['18:00-19:00', 'Sat prep group']]); await app.undo();
            await add('Break 12-1'); assert.deepEqual(await blocks(), [['12:00-13:00', 'Break', 'break']]); await app.undo();
            await add('SKYTEST 9-9'); assert.match(await app.text('.f02-add [role=alert]'), /same as the start/); assert.deepEqual(await blocks(), []); await app.press('Escape');
        });
        await check('BL-D30 a night across a clock change is saved without a fixed offset, and a night before it keeps its zone', async () => {
            const a = await start(zoned(browser, 'America/New_York'), { extra: { exams_v1: [], ...empty, study_schedule_dates_v1: { days: { '2027-03-12': { blocks: [{ ...block('q', '23:00-04:00', 'Plain night', 'study'), kind: 'study' }] }, '2027-03-13': { blocks: [{ ...block('n', '23:00-04:00', 'Night lab', 'study'), kind: 'study' }] } } } } }); apps.push(a);
            const file = d => a.run(d => Study.schedule.calendar({ from: d, to: d, only: true }), d), changing = await file('2027-03-13'), plain = await file('2027-03-12');
            assert.match(changing, /DTSTART:20270313T230000\r\nDTEND:20270314T040000/); assert.doesNotMatch(changing, /VTIMEZONE|TZID/); assert.match(plain, /DTSTART;TZID=America\/New_York:20270312T230000/); assert.match(plain, /TZOFFSETTO:-0500/); await a.close();
        });
        // The clock runs on a little while the checks run.
        const near = (got, want) => assert.ok(Math.abs(got - want) <= 3, got + ' is not about ' + want);
        const stat = () => p.locator(F + '#f02-plan .f02-pair').innerText(), mins = t => (+(/(\d+)h/.exec(t)?.[1] || 0)) * 60 + +(/(\d+)m/.exec(t)?.[1] || 0);
        await check('BL-D28 Left to reach targets counts the rest of a running block, as the panel below does', async () => {
            const slots = { wednesday: [block('w2', '09:30-11:00', 'SKYTEST', 'study')] }; await seed({ scheduleState_v4: { currentDay: 'wednesday', slotsByDay: slots }, study_sessions_v1: [] });
            const left = mins((await stat()).split('targets')[1]); near(left, 11 * 60 - 60); assert.match(await app.text(F + '.f02-balance'), /1h planned|59m planned/);
            await run(() => Study.planner.saveBlock({ date: '2027-01-12' }, { id: 'y', time: '22:00-10:30', kind: 'study', activity: 'MTH401', subjectId: 's-mth401' })); await app.tick(); near(mins((await stat()).split('targets')[1]), 11 * 60 - 90);
        });
        await check('BL-D28 the week text names the week shown, and study outside the listed subjects is named', async () => {
            await seed({ study_sessions_v1: [...data().study_sessions_v1, { ...session('z', 'OLD', '2027-01-12', '15:00', 35), subjectId: null, subject: 'Other' }] });
            assert.match(await app.text(F + '.fx-head p'), /study blocks this week/); assert.match(await app.text(F + '.f02-balance + .fx-note'), /Study 2h 49m done and (4h|3h 5\dm) still planned\. That includes 35m done for archived subjects or without a subject\./);
            await click(F + '[data-week="7"]'); assert.match(await app.text(F + '.fx-head p'), /study blocks in the week of Jan 18/); await click(F + '[data-do=tools]'); assert.equal(await p.getByRole('menuitem', { name: 'Clear changes in the week of Jan 18' }).count(), 1); assert.equal(await p.getByRole('menuitem', { name: 'Hide finished blocks' }).count(), 1); await app.press('Escape');
        });
        await check('BL-P4 Replace names each clash and what it clashes with', async () => {
            await seed({ scheduleState_v4: { currentDay: 'wednesday', slotsByDay: { monday: [block('a', '00:15-00:45', 'SKYTEST', 'study')], thursday: [block('d', '23:00-00:30', 'MTH401', 'study')], friday: [block('x', '10:00-11:00', 'PHY110', 'study')] } } });
            await click(F + '[data-do=copy]'); await p.locator('#f02-from').selectOption('1'); await p.locator('dialog[open] [name=day][value="3"]').uncheck({ force: true }); await p.locator('dialog[open] [name=day][value="5"]').check({ force: true }); await p.locator('dialog[open] [value=replace]').check(); await app.tick();
            const t = await app.text('dialog[open] .f02-count'); assert.match(t, /1 block will be replaced\. 1 clash with blocks that stay: SKYTEST 00:15 with MTH401 23:00–00:30 on Thursday\./); assert.doesNotMatch(t, /Both blocks/); await app.press('Escape');
        });

        const long = data(); for (const e of long.exams_v1) e.name += ' for the national selection round'; long.exams_v1[0].topics[0].name = 'Graphs, trees and matchings in bipartite networks';
        for (const [width, theme] of [[390, 'dark'], [390, 'light'], [1440, 'dark'], [1440, 'light']]) await check(`BL-D23 the time message, Hours and the plan fit at ${width} ${theme}`, async () => {
            const a = await start(browser, { width, theme, extra: { exams_v1: long.exams_v1 } }); apps.push(a); const { page: q } = a, at = s => q.locator(F + s), tap = async t => { await t.click(); await a.tick(); }, shot = n => process.env.SHOTS && q.screenshot({ path: `${process.env.SHOTS}/r2-${n}-${width}-${theme}.png` }); await a.view('schedule');
            assert.equal(await q.getByRole('button', { name: 'Add block', exact: true }).count(), 1);
            const row = at(`[data-ref="block:${W}~w1"]`); await tap(row.locator('[data-edit$=":time"]')); await row.locator('input').fill('9-9'); await a.press('Enter'); await a.tick();
            assert.equal(await row.evaluate(r => { const e = r.querySelector('.st-error'), b = e.getBoundingClientRect(); return e.textContent && [...r.querySelectorAll('button,.fx-badge')].filter(x => { const c = x.getBoundingClientRect(); return c.width && c.left < b.right - 1 && c.right > b.left + 1 && c.top < b.bottom - 1 && c.bottom > b.top + 1; }).length; }), 0); await shot('time'); await a.press('Escape'); await a.tick();
            await tap(at('[data-view=hours]')); assert.equal(await a.run(() => { const l = document.querySelector('.f02-line span').getBoundingClientRect(); return [...document.querySelectorAll('.f02-hour span')].filter(x => { const c = x.getBoundingClientRect(); return c.top < l.bottom && c.bottom > l.top; }).length; }), 0);
            const when = at(`[data-ref="block:${W}~w3"] .f02-when`); assert.match(await when.innerText(), /Clash/); assert.ok(await when.evaluate(e => e.scrollWidth <= e.clientWidth && e.getBoundingClientRect().bottom <= e.parentElement.getBoundingClientRect().bottom)); await shot('hours'); await tap(at('[data-view=list]'));
            await tap(at('[data-do=plan]')); assert.match(await at('#f02-plan').innerText(), /Graphs, trees and matchings/); assert.ok(await a.run(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#f02-plan li, #f02-plan li *')].every(e => { const c = e.getBoundingClientRect(), b = document.querySelector('#f02-plan').getBoundingClientRect(); return !c.width || c.right <= b.right + 1; }))); await a.tick(8000); await at('#f02-plan').evaluate(e => scrollTo({ top: e.getBoundingClientRect().top + scrollY - 90, behavior: 'instant' })); await shot('plan');
            await a.close();
        });
        await check('BL-D23 Class cancelled can be pressed in the phone sheet', async () => {
            const a = await start(browser, { width: 390 }); apps.push(a); const q = a.page; await a.view('schedule');
            await a.run(() => Study.planner.change('2027-01-13', 'w5', { skip: 'skip' })); await a.tick(); await q.locator(`[data-pop="${W}~w5"]`).click(); await a.tick(8000);
            const b = q.locator('dialog[open] [data-p="reason:cancelled"]'); assert.ok((await b.boundingBox()).height >= 44); await b.click(); await a.tick(); assert.equal(await a.run(() => Study.planner.block('2027-01-13', 'w5').skipReason), 'cancelled'); assert.equal(await b.getAttribute('aria-pressed'), 'true'); await a.close();
        });
        finish(...apps);
    } finally { await browser.close(); }
})();
