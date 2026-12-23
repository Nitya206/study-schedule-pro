// Backlog checks for the Schedule page: buffers, end changes, totals, overlaps and typed times (P5, D23, D24).
const { assert, chromium, start, suite, block, data } = require('./bl-fixture.cjs');
const W = '2027-01-13', NEXT = '2027-01-20', F = '[data-feature=F02] ';
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    try {
        const app = await start(browser); apps.push(app);
        const { run, page: p } = app;
        const seed = async more => { await app.seed(more); await app.view('schedule'); };
        const click = async t => { await (typeof t === 'string' ? p.locator(t).first() : t).click(); await app.tick(); };
        const row = (id, date = W) => p.locator(`${F}[data-ref="block:${date}~${id}"]`);
        const pop = id => click(row(id).locator('[data-pop]'));
        const time = (id, date = W) => run(([d, i]) => Study.planner.block(d, i)?.time, [date, id]);
        const toast = async () => (await app.toast()).join(' | ');
        const wednesday = slots => ({ scheduleState_v4: { currentDay: 'wednesday', slotsByDay: { wednesday: slots } } });
        await app.view('schedule');

        await check('BL-P5 a buffer used as a break reads Break in the list, its label and the Hours view', async () => {
            await click(row('w4').locator('[data-buffer=break]'));
            assert.match(await row('w4').innerText(), /^12:00\s*–\s*12:30\s*Break\s+Break \(buffer\)/);
            assert.match(await row('w4').getAttribute('aria-label'), /^Break, 12:00–12:30, Break \(buffer\)/);
            await click(F + '[data-view=hours]'); assert.match(await row('w4').getAttribute('aria-label'), /^Break, .*Break \(buffer\)/); assert.match(await row('w4').innerText(), /^Break/);
            await click(F + '[data-view=list]'); await click(row('w4').locator('[data-buffer=hobby]')); assert.match(await row('w4').innerText(), /Free time \(buffer\)/);
            await app.reload(); await app.view('schedule'); assert.match(await row('w4').innerText(), /Free time \(buffer\)/);
        });
        await check('BL-P5 a changed type takes the old type word out of the name, and keeps a real name', async () => {
            await seed(); await pop('w4'); await p.locator('.f02-pop [data-f=type]').selectOption('break'); await app.tick();
            assert.deepEqual(await run(() => { const b = Study.planner.block('2027-01-13', 'w4'); return [b.kind, b.activity]; }), ['break', 'Break']);
            await app.press('Escape'); await app.undo(); assert.equal(await run(() => Study.planner.block('2027-01-13', 'w4').activity), 'Buffer');
            await seed(wednesday([block('n', '12:00-12:30', 'Lunch walk', 'buffer')])); await pop('n'); await p.locator('.f02-pop [data-f=type]').selectOption('break'); await app.tick();
            assert.equal(await run(() => Study.planner.block('2027-01-13', 'n').activity), 'Lunch walk'); await app.press('Escape');
        });
        await check('BL-P5 Extend adds 5 and 15 min to the end, and the row says when it ends now', async () => {
            await seed(); await pop('w4'); await click('.f02-pop [data-p="end:5"]');
            assert.equal(await time('w4'), '12:00-12:35'); assert.equal(await time('w4', NEXT), '12:00-12:30');
            assert.match(await toast(), /Buffer now ends 12:35 on Wed, Jan 13/); await app.press('Escape');
            assert.match(await row('w4').innerText(), /Now ends 12:35/); assert.doesNotMatch(await row('w4').innerText(), /Moved from/);
            await pop('w4'); await click('.f02-pop [data-p="end:15"]'); assert.equal(await time('w4'), '12:00-12:50');
            await click('.f02-pop [data-p="usual"]'); assert.equal(await time('w4'), '12:00-12:30'); await click('.f02-pop [data-p="by:15"]'); await app.press('Escape');
            assert.match(await row('w4').innerText(), /Moved from 12:00/); await app.undo(); assert.equal(await time('w4'), '12:00-12:30');
        });
        await check('BL-P5 the week strip shows a block from 01:00 to 02:00 and the morning part of a night block', async () => {
            const bars = await run(() => [...document.querySelectorAll('[data-feature=F02] .f02-strip [data-day="2027-01-13"] .f02-map i')].map(e => [parseFloat(e.style.left), parseFloat(e.style.width)]));
            assert.ok(bars.some(([l, w]) => Math.abs(l - 100 / 24) < .2 && Math.abs(w - 100 / 24) < .2), JSON.stringify(bars)); assert.ok(bars.some(([l, w]) => l === 0 && Math.abs(w - 100 / 24) < .2), 'night part');
        });
        await check('BL-D23 totals name the overlap in the day head, the strip and the page head', async () => {
            assert.match(await app.text(F + '.f02-dayHead .fx-meta'), /Study 5h, 30m overlaps/);
            assert.match(await p.locator(F + `[data-day="${W}"]`).getAttribute('title'), /Study 5h, 30m overlaps/); assert.match(await p.locator(F + `[data-day="${W}"]`).getAttribute('aria-label'), /30m overlaps/);
            assert.match(await app.text(F + '.fx-head p'), /30m overlaps/);
            await click(F + '[data-day="2027-01-11"]'); assert.doesNotMatch(await app.text(F + '.f02-dayHead'), /overlaps/);
        });
        await check('BL-D23 Keep both leaves a quiet overlap mark on both blocks, and undo brings the clash back', async () => {
            await seed(); await click(row('w3').locator('[data-clash]')); await click(p.getByRole('menuitem', { name: /^Keep both/ }));
            assert.match(await toast(), /MTH401 and SKYTEST both kept/); assert.equal(await row('w3').locator('[data-clash]').count(), 0);
            assert.match(await row('w3').innerText(), /Overlaps SKYTEST/); assert.match(await row('w2').innerText(), /Overlaps MTH401/);
            await app.reload(); await app.view('schedule'); assert.match(await row('w3').innerText(), /Overlaps SKYTEST/);
            await run(() => Study.links.restore('clash:2027-01-13:w2+w3')); await app.tick();
            await run(() => Study.planner.saveBlock({ date: '2027-01-14' }, { id: 'n1', time: '00:30-01:30', kind: 'study', activity: 'Night notes' })); await app.tick();
            assert.match(await row('w6').innerText(), /Clashes with Night notes on Thu/); await click(row('w6').locator('[data-clash]')); await click(p.getByRole('menuitem', { name: /^Keep both/ })); assert.match(await row('w6').innerText(), /Overlaps Night notes on Thu/);
            await app.undo(); assert.equal(await row('w6').locator('[data-clash]').count(), 1);
        });
        const add = async (name, a, b) => { if (!await p.locator('.f02-add').count()) await click(F + '[data-do=add]'); await p.locator('#f02-name').fill(name); await p.locator('#f02-start').fill(a); await p.locator('#f02-end').fill(b); await app.tick(100); };
        await check('BL-D23 equal times are refused in the form, the row and a typed line', async () => {
            await seed({ scheduleState_v4: { slotsByDay: {} } }); await add('SKYTEST', '05:00', '05:00'); await p.locator('#f02-end').press('Enter'); await app.tick();
            assert.match(await app.text('.f02-add [role=alert]'), /end time is the same as the start/); assert.equal(await run(() => Study.planner.on('2027-01-13').blocks.length), 0); assert.equal(await run(() => document.activeElement.id), 'f02-end');
            await app.press('Escape'); await p.locator('#f02-line').fill('SKYTEST 05:00-05:00 study'); await app.tick(); assert.match(await app.text('#f02-preview'), /same as the start/); assert.ok(await p.locator('[data-do=lines]').isDisabled());
            await seed(); await pop('w4'); await p.locator('.f02-pop [data-f=time]').fill('9-9'); await p.keyboard.press('Enter'); await app.tick(); assert.match(await app.text('.f02-pop [data-error]'), /same as the start/); assert.equal(await time('w4'), '12:00-12:30'); await app.press('Escape');
        });
        await check('BL-D23 an end with minutes before the start is overnight and says so, and bare hours mean the afternoon', async () => {
            await seed({ scheduleState_v4: { slotsByDay: {} } }); await add('SKYTEST', '10:00', '09:30');
            assert.match(await app.text('.f02-add [data-night]'), /Ends next day at 09:30, 23h 30m long/); await p.locator('#f02-end').press('Enter'); await app.tick();
            assert.equal(await run(() => Study.planner.on('2027-01-13').blocks[0].end), 570 + 1440); assert.match(await toast(), /SKYTEST 10:00-09:30, ends next day added every Wednesday/);
            await app.press('Escape'); await app.undo(); await add('SKYTEST', '10', '1'); assert.equal(await p.locator('.f02-add [data-night]').innerText(), ''); await p.locator('#f02-end').press('Enter'); await app.tick(); assert.equal(await run(() => Study.planner.on('2027-01-13').blocks[0].time), '10:00-13:00');
            await app.press('Escape'); await app.undo(); await p.locator('#f02-line').fill('SKYTEST 11:00-09:30 study'); await app.tick(); assert.match(await app.text('#f02-preview'), /Ends next day/); await click('[data-do=lines]'); assert.equal(await run(() => Study.planner.on('2027-01-13').blocks[0].time), '11:00-09:30');
        });
        await check('BL-D23 the Add notice names the block, its time and its days', async () => {
            await seed({ scheduleState_v4: { slotsByDay: {} } }); await add('SKYTEST', '09:00', '10:00'); await p.locator('#f02-end').press('Enter'); await app.tick();
            assert.match(await toast(), /SKYTEST 09:00-10:00 added every Wednesday/); assert.doesNotMatch(await toast(), /Class added/);
            await app.press('Escape'); await p.locator('#f02-line').fill('MTH401 mon fri 9-10 class'); await app.tick(); await click('[data-do=lines]'); assert.match(await toast(), /MTH401 09:00-10:00 added every Mon and Fri/);
        });
        await check('BL-G5 deleting a block names it, clears what points at it, and undo restores everything', async () => {
            const extra = { study_links_v1: [{ id: 'l1', type: 'task-block', from: { kind: 'task', id: 1 }, to: { kind: 'block', id: NEXT + '~w5' } }], study_schedule_dates_v1: { days: { [NEXT]: { skips: { w5: { reason: 'skip', at: 1 } } }, '2027-01-06': { outcomes: { w5: { followed: true, at: 1 } } } } }, attendanceState_v1: { ...data().attendanceState_v1, blockPrefs: { w5: { tracked: true, units: 1 } } } };
            await seed(extra); const keys = ['study_links_v1', 'study_schedule_dates_v1', 'attendanceState_v1', 'scheduleState_v4'], read = async () => Promise.all(keys.map(app.store)), was = await read();
            await pop('w5'); await click('.f02-pop [data-p=delete]'); assert.match(await toast(), /PHY110 14:00-16:00 deleted every Wednesday, with 1 change for one date, 1 link to a task or topic and its class settings/);
            const now = await read(); assert.deepEqual(now[0], []); assert.deepEqual(now[1].days, { '2027-01-06': { outcomes: { w5: { followed: true, at: 1 } } } }); assert.deepEqual(now[2].blockPrefs, {});
            assert.notEqual(await run(() => document.activeElement.tagName), 'BODY'); await app.undo(); const back = await read(); assert.deepEqual(back.slice(0, 3), was.slice(0, 3)); assert.deepEqual(back[3].slotsByDay, was[3].slotsByDay);
        });
        finish(...apps);
    } finally { await browser.close(); }
})();
