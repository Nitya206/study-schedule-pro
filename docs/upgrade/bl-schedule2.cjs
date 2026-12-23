// Backlog checks for Copy day (P4, D24).
const { assert, chromium, start, suite, block, data } = require('./bl-fixture.cjs');
const F = '[data-feature=F02] ';
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    try {
        const app = await start(browser); apps.push(app);
        const { run, page: p } = app;
        const seed = async (more, date) => { await app.seed(more); await app.view('schedule'); if (date) await click(F + `[data-day="${date}"]`); };
        const click = async t => { await (typeof t === 'string' ? p.locator(t).first() : t).click(); await app.tick(); };
        const dialog = p.locator('dialog[open]'), copy = () => click(dialog.getByRole('button', { name: 'Copy', exact: true })), preview = () => app.text('dialog[open] [data-copy]'), count = () => app.text('dialog[open] .f02-count');
        const pick = async (from, days, mode) => { await click(F + '[data-do=copy]'); await p.locator('#f02-from').selectOption(String(from)); for (const d of days) await p.locator(`dialog[open] [name=day][value="${d}"]`).check({ force: true }); if (mode) await p.locator(`dialog[open] [value=${mode}]`).check(); await app.tick(); };
        const week = day => run(d => Study.planner.weekly(d).map(b => [b.time, b.activity, b.kind || b.type]), day);
        const slots = more => ({ scheduleState_v4: { currentDay: 'wednesday', ...more } });
        const MON = [block('m1', '09:00-11:00', 'PHY110', 'class', { classType: 'P' }), block('m2', '12:00-12:30', 'Buffer', 'buffer'), block('m3', '18:00-19:00', 'SKYTEST', 'study'), block('m4', '20:00-21:00', 'MTH401', 'study')];
        const THU = [block('t1', '09:00-11:00', 'PHY110', 'class', { classType: 'P' }), block('t2', '18:30-19:30', 'MTH401', 'study'), block('t3', '20:00-21:00', 'MTH401', 'study', { room: 'Desk' })];

        await check('BL-P4 an empty day copies in two clicks, starts this week and undoes exactly', async () => {
            await seed(undefined, '2027-01-15'); const was = await app.store('scheduleState_v4'); let clicks = 0;
            clicks++; await click(p.locator(F + '.fx-empty [data-do=copy]')); assert.match(await count(), /^Monday to Friday: 2 blocks will be added\. No clashes\./); assert.equal(await p.locator('.f02-mode').isVisible(), false);
            clicks++; await copy(); assert.equal(clicks, 2); assert.deepEqual((await week(5)).map(b => b[0]), ['09:00-10:00', '18:00-19:00']);
            assert.match((await app.toast()).join(), /Monday copied to Fri\. 2 blocks added/);
            assert.equal(await run(() => Study.planner.weekly(5)[0].since), '2027-01-11'); assert.equal(await run(() => Study.planner.on('2027-01-08').blocks.length), 0); assert.equal(await run(() => Study.planner.on('2027-01-15').blocks.length), 2);
            await app.undo(); assert.deepEqual((await app.store('scheduleState_v4')).slotsByDay.friday || [], []); assert.deepEqual((await app.store('scheduleState_v4')).slotsByDay.monday, was.slotsByDay.monday);
        });
        await check('BL-D24 a copied class does not ask for marks in earlier weeks', async () => {
            await seed(); const before = await run(() => Study.planner.classesOn('2027-01-07').length); await run(() => executeCopyDay('monday', 'thursday')); await app.tick();
            assert.equal(await run(() => Study.planner.classesOn('2027-01-07').filter(b => b.activity === 'SKYTEST').length), 0); assert.ok(before >= 1); assert.equal(await run(() => Study.planner.classesOn('2027-01-14').filter(b => b.activity === 'SKYTEST').length), 1);
        });
        const full = { ...slots({ slotsByDay: { monday: MON, thursday: THU }, adjustments: { 'monday-2': 5 }, skippedSlots: { 'monday-3': true }, bufferChoices: { 'monday-1': 'break' } }),
            attendanceState_v1: { ...data().attendanceState_v1, blockPrefs: { m1: { tracked: true, units: 1 }, t2: { tracked: false } } },
            study_links_v1: [{ id: 'l1', type: 'task-block', from: { kind: 'task', id: 1 }, to: { kind: 'block', id: '2027-01-14~t2' } }, { id: 'l2', type: 'task-block', from: { kind: 'task', id: 2 }, to: { kind: 'block', id: '2027-01-14~t1' } }],
            study_schedule_dates_v1: { days: { '2027-01-14': { shifts: { t2: { time: '18:40-19:40', at: 1 } }, skips: { t1: { reason: 'skip', at: 1 } } }, '2027-01-21': { skips: { t2: { reason: 'skip', at: 1 } } }, '2027-01-07': { outcomes: { t2: { followed: true, at: 1 } } }, '2027-01-11': { shifts: { m1: { time: '09:30-11:30', at: 1 } } } } } };
        await check('BL-P4 the preview names what is added, updated and replaced, with what goes along', async () => {
            await seed(full, '2027-01-11'); await pick(1, [4], 'replace'); const text = await preview();
            assert.match(text, /Thursday/); assert.match(text, /Replaced\s+18:30–19:30 MTH401\s*ignored in Attendance, also clears 2 changes for one date, 1 link to a task or topic and its class settings/);
            assert.match(text, /Updated\s+09:00–11:00 PHY110\s*Lab, counts as 1 class/); assert.match(text, /Added\s+18:05–19:05 SKYTEST\s*\+5 min every week/); assert.match(text, /12:00–12:30 Buffer\s*Break \(buffer\)/); assert.match(text, /20:00–21:00 MTH401\s*skipped every week/);
            assert.match(await count(), /^Monday to Thursday: 2 blocks will be added\. 2 blocks will be updated\. 1 block will be replaced\. No clashes\./);
            assert.match(await dialog.innerText(), /Changes made for one date stay with that date/); assert.match(await dialog.innerText(), /Replaced blocks leave every week, past ones too/);
        });
        await check('BL-D24 Cancel writes nothing', async () => {
            const was = await app.store('scheduleState_v4'); await click(dialog.getByRole('button', { name: 'Cancel' })); assert.deepEqual(await app.store('scheduleState_v4'), was); assert.match(await app.focus(), /Copy day/);
        });
        await check('BL-D24 Replace carries weekly changes and class settings, clears leftovers and keeps history', async () => {
            const keys = ['scheduleState_v4', 'attendanceState_v1', 'study_links_v1', 'study_schedule_dates_v1'], read = () => Promise.all(keys.map(app.store)), was = await read();
            await pick(1, [4], 'replace'); await copy(); assert.match((await app.toast()).join(), /Monday copied to Thu\. 2 blocks added, 2 blocks updated, MTH401 18:30 replaced/);
            const got = await run(() => Study.planner.on('2027-01-28').blocks.map(b => [b.time, b.activity, b.state, b.buffer || '', attendanceState.blockPrefs[b.id]?.units || 0]));
            assert.deepEqual(got, [['09:00-11:00', 'PHY110', 'on', '', 1], ['12:00-12:30', 'Buffer', 'on', 'break', 0], ['18:05-19:05', 'SKYTEST', 'shifted', '', 0], ['20:00-21:00', 'MTH401', 'skipped', '', 0]]);
            const [, att, links, dates] = await read(); assert.equal(att.blockPrefs.t2, undefined); assert.deepEqual(links.map(l => l.id), ['l2']); assert.deepEqual(dates.days['2027-01-14'], { skips: { t1: { reason: 'skip', at: 1 } } }); assert.equal(dates.days['2027-01-21'], undefined); assert.equal(dates.days['2027-01-07'].outcomes.t2.followed, true);
            assert.equal(await run(() => Study.planner.block('2027-01-14', 't1').state), 'skipped'); assert.equal(await run(() => Study.planner.weekly(4)[0].id), 't1');
            await app.reload(); await app.view('schedule'); assert.deepEqual(await run(() => Study.planner.on('2027-01-28').blocks.map(b => b.state)), ['on', 'on', 'shifted', 'skipped']);
            await seed(full, '2027-01-11'); await pick(1, [4], 'replace'); await copy(); await app.undo(); const back = await read(); assert.deepEqual(back.slice(1), was.slice(1)); for (const f of ['slotsByDay', 'adjustments', 'skippedSlots', 'bufferChoices']) assert.deepEqual(back[0][f], was[0][f], f);
        });
        await check('BL-D24 an added class keeps its count and its ignored setting, and focus stays on the page', async () => {
            await seed({ ...slots({ slotsByDay: { monday: [MON[0], block('ig', '15:00-16:00', 'SKYTEST', 'class')] } }), attendanceState_v1: { ...data().attendanceState_v1, blockPrefs: { m1: { tracked: true, units: 1 }, ig: { tracked: false } } } }, '2027-01-15'); await click(p.locator(F + '.fx-empty [data-do=copy]')); await copy();
            const prefs = await run(() => Study.planner.weekly(5).map(b => attendanceState.blockPrefs[b.id])); assert.equal(prefs[0].units, 1); assert.equal(prefs[1].tracked, false); assert.notEqual(await run(() => document.activeElement.tagName), 'BODY');
            await app.undo(); assert.deepEqual(Object.keys((await app.store('attendanceState_v1')).blockPrefs), ['m1', 'ig']);
        });
        await check('BL-D24 merging twice adds nothing the second time and says how many are there', async () => {
            await seed(); await pick(1, [4]); assert.match(await preview(), /Kept\s+09:00–10:00 MTH401/); await copy(); assert.equal((await week(4)).length, 3);
            await pick(1, [4]); assert.match(await count(), /2 already there, not copied again/); assert.equal(await p.locator('dialog[open] [data-copy] .fx-badge', { hasText: 'Same' }).count(), 2); await copy(); assert.equal((await week(4)).length, 3); assert.match((await app.toast()).join(), /Every Monday block is already there/);
        });
        await check('BL-D24 clashes count kept blocks, one-off blocks and nights on both sides, by name', async () => {
            await seed({ ...slots({ slotsByDay: { monday: [block('a', '00:15-00:45', 'SKYTEST', 'study'), block('b', '17:30-18:30', 'SKYTEST', 'study'), block('c', '23:30-01:00', 'PHY110', 'study')], thursday: [block('d', '23:00-00:30', 'MTH401', 'study')], saturday: [block('e', '00:30-01:30', 'MTH401', 'study')] } }),
                study_schedule_dates_v1: { days: { '2027-01-15': { blocks: [{ ...block('o', '18:00-19:00', 'Lab visit', 'other'), kind: 'other' }] } } } });
            await pick(1, [5]); assert.match(await count(), /3 clashes with blocks that stay: SKYTEST 00:15 on Friday with MTH401 23:00–00:30 on Thursday, SKYTEST 17:30 on Friday with Lab visit on Fri, Jan 15 and PHY110 23:30 on Friday with MTH401 00:30–01:30 on Saturday\./); const t = await preview(); assert.match(t, /overlaps MTH401 23:00–00:30 on Thursday/); assert.match(t, /overlaps Lab visit on Fri, Jan 15/); assert.match(t, /overlaps MTH401 00:30–01:30 on Saturday/); await app.press('Escape');
            assert.equal(await dialog.count(), 0);
        });
        await check('BL-P4 no chosen day copies nothing, and the preset still fills four days', async () => {
            await seed(); await click(F + '[data-do=copy]'); await p.locator('#f02-from').selectOption('1'); assert.match(await count(), /Choose at least one day/); await copy(); assert.equal(await dialog.count(), 1);
            await click('dialog[open] [data-preset]'); assert.equal(await p.locator('dialog[open] [data-copy] details').count(), 4); await copy(); assert.equal((await week(2)).length, 3);
        });
        for (const [width, theme] of [[390, 'light'], [390, 'dark'], [1440, 'light'], [1440, 'dark']]) await check(`the copy preview fits at ${width} ${theme} with long names`, async () => {
            const a = await start(browser, { width, theme }); apps.push(a); const long = structuredClone(full); for (const d of Object.values(long.scheduleState_v4.slotsByDay)) for (const b of d) b.title = 'Dynamic programming and graph traversal practice ' + 'x'.repeat(40);
            await a.seed(long); await a.view('schedule'); await a.page.locator(F + '[data-do=copy]').first().click(); await a.tick(); await a.page.locator('#f02-from').selectOption('1'); await a.page.locator('dialog[open] [name=day][value="4"]').check({ force: true }); await a.page.locator('dialog[open] [value=replace]').check(); await a.tick();
            assert.ok(await a.run(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth <= d.clientWidth + 1 && [...d.querySelectorAll('*')].every(e => !e.offsetWidth || e.getBoundingClientRect().right <= innerWidth + 1); }));
            if (process.env.SHOTS) { await a.page.screenshot({ path: `${process.env.SHOTS}/copy-${width}-${theme}.png` }); await a.page.locator('.f02-copy').evaluate(e => e.scrollIntoView()); await a.page.screenshot({ path: `${process.env.SHOTS}/copy2-${width}-${theme}.png` }); }
            await a.close();
        });
        finish(...apps);
    } finally { await browser.close(); }
})();
