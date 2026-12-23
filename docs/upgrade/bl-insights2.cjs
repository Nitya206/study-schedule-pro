// Backlog checks for Analytics, part 2: distractions, deadlines, colour keys, named actions and phones.
// STUDY_FILE=build.html node bl-insights2.cjs. SHOTS=dir also saves screenshots.
const { assert, chromium, start, suite, data } = require('./bl-fixture.cjs');
const slips = { count: 3, date: '2027-01-13', log: [{ id: 'k0', time: '2027-01-12T21:20:00', hour: 21, reason: 'Late call' }, { id: 'k1', time: '2027-01-13T08:20:00', hour: 8 }, { id: 'k2', time: '2027-01-13T09:05:00', hour: 9, reason: 'Phone' }] };
const long = 'Report on cumulonimbus formation over the western ghats with every annexure';

(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    try {
        const app = await start(browser, { extra: { distractions_v1: slips } }), { page, run, tick } = app;
        apps.push(app);
        const host = page.locator('[data-feature=F09]'), pop = page.locator('.f09-pop'), dialog = page.locator('dialog[open]');
        const click = async (selector, root = host) => { await root.locator(selector).first().click(); await tick(); };
        const toasts = async () => (await app.toast()).join(' / ');
        const log = async () => (await app.store('distractions_v1')).log;
        const inside = () => run(() => !!document.activeElement.closest('.f09-pop'));
        await app.view('analytics');

        await check('BL-D29 Distractions today counts today only', async () => {
            assert.match(await host.locator('[data-f09=slips]').innerText(), /^Distractions today\s*2\b/);
        });
        await check('BL-D29 the list shows date and time, and a reason can be added from the keyboard', async () => {
            await host.locator('[data-f09=slips]').press('Enter'); await tick();
            assert.equal(await pop.locator('li').count(), 2);
            assert.match(await pop.locator('li').first().innerText(), /Add a reason\s*Wed, Jan 13, 08:20/);
            assert.match(await pop.innerText(), /1 earlier entry in Logs/);
            await app.press('Enter'); await page.keyboard.type('Loud corridor'); await app.press('Enter'); await tick();
            assert.equal((await log()).find(x => x.id === 'k1').reason, 'Loud corridor');
            assert.match(await pop.locator('li').first().innerText(), /Loud corridor/);
            assert.ok(await inside(), await app.focus());
        });
        await check('BL-D29 a reason being typed is kept when a press closes the list', async () => {
            await click('[data-edit="distraction:k2:reason"]', pop);
            await pop.locator('.st-inline input').fill('Phone rang');
            await host.locator('h2').click(); await tick();
            assert.equal(await pop.count(), 0);
            assert.equal((await log()).find(x => x.id === 'k2').reason, 'Phone rang');
        });
        await check('BL-D29 one entry can be removed and brought back, and focus stays in the list', async () => {
            await click('[data-f09=slips]');
            await pop.locator('[data-slip=k1]').press('Enter'); await tick();
            assert.deepEqual((await log()).map(x => x.id), ['k0', 'k2']);
            assert.equal(await pop.locator('li').count(), 1); assert.ok(await inside(), await app.focus());
            assert.match(await host.locator('[data-f09=slips]').innerText(), /^Distractions today\s*1\b/);
            await app.undo();
            assert.deepEqual((await log()).map(x => x.id), ['k0', 'k1', 'k2']); assert.equal(await pop.locator('li').count(), 2);
            await app.press('Escape'); assert.match(await app.focus(), /Distractions today/);
        });
        await check('BL-D29 a quick log takes one press, offers a reason in place and can be undone', async () => {
            await click('[data-f09=distract]');
            assert.equal((await log()).length, 4);
            await host.getByRole('button', { name: 'Add a reason for 10:00' }).press('Enter');
            await page.keyboard.type('Doorbell'); await app.press('Enter'); await tick();
            assert.equal((await log()).at(-1).reason, 'Doorbell');
            assert.ok(await host.getByRole('button', { name: '10:00 · Doorbell' }).isVisible());
            await app.undo(); await app.undo();
            assert.equal((await log()).length, 3); assert.equal(await host.getByRole('button', { name: /reason for/ }).count(), 0);
        });

        await check('BL-D29 a deadline that has passed reads as overdue, then as past', async () => {
            const row = host.locator('[data-ref="deadline:d1"]');
            assert.match(await row.innerText(), /Overdue by 1 day/); assert.doesNotMatch(await host.innerText(), /1 day ago/);
            assert.match(await host.locator('[data-group=goals]').innerText(), /No upcoming deadlines\. 1 overdue\./);
        });
        await check('BL-D29 a past date warns once in the form, and the new row is shown and focused', async () => {
            const n = (await app.store('studypro_v7_deadlines')).length;
            await click('[data-f09=deadline-add]');
            await dialog.locator('[name=label]').fill('Old viva'); await dialog.locator('[name=date]').fill('2027-01-02');
            await app.press('Enter');
            assert.match(await dialog.locator('.st-formError').innerText(), /Sat, Jan 2 has passed\. Choose Add deadline again to keep it as past\./);
            assert.equal((await app.store('studypro_v7_deadlines')).length, n);
            // Another past date warns again.
            await dialog.locator('[name=date]').fill('2027-01-11'); await app.press('Enter');
            assert.match(await dialog.locator('.st-formError').innerText(), /Mon, Jan 11 has passed[\s\S]*overdue/);
            await dialog.locator('[name=date]').fill('2027-01-02'); await app.press('Enter', 'Enter'); await tick();
            assert.equal(await dialog.count(), 0);
            const row = host.locator('.f09-deadline').filter({ hasText: 'Old viva' });
            assert.ok(await row.isVisible()); assert.match(await row.innerText(), /Past, 11 days ago/);
            assert.match(await app.focus(), /Old viva/, await app.focus()); assert.match(await toasts(), /Deadline "Old viva" added/);
            await click('[data-f09=past]'); assert.equal(await row.count(), 0);
            await click('[data-f09=past]'); assert.equal(await row.count(), 1);
        });
        await check('BL-D29 cancel and a future date need no extra step', async () => {
            const count = async () => (await app.store('studypro_v7_deadlines')).length, n = await count();
            await click('[data-f09=deadline-add]'); await dialog.locator('[name=label]').fill('Nope'); await app.press('Escape');
            assert.equal(await count(), n); assert.match(await app.focus(), /Add deadline/);
            await click('[data-f09=deadline-add]'); await click('.st-btn.primary', dialog);
            assert.match(await dialog.innerText(), /Enter what is due/i);
            await dialog.locator('[name=label]').fill('Cloud quiz'); await dialog.locator('[name=date]').fill('2027-01-13'); await app.press('Enter'); await tick();
            assert.equal(await count(), n + 1);
            assert.match(await host.locator('.f09-deadline').filter({ hasText: 'Cloud quiz' }).innerText(), /Today/);
            await app.undo(); assert.equal(await count(), n);
        });
        await check('BL-D29 a removed deadline is named, undoable, and focus moves to the next row', async () => {
            await host.getByRole('button', { name: 'Remove deadline Old viva' }).press('Enter'); await tick();
            assert.match(await toasts(), /Deadline "Old viva" removed/);
            assert.match(await app.focus(), /Sky report/);
            await app.undo(); assert.equal((await app.store('studypro_v7_deadlines')).length, 2);
            await app.reload(); await app.view('analytics');
            assert.equal((await app.store('studypro_v7_deadlines')).length, 2);
        });

        await check('BL-G7 suggested blocks and hidden suggestions name their subject', async () => {
            await app.seed({ study_subjects_v1: data().study_subjects_v1.map(x => x.code === 'MTH401' ? { ...x, weeklyHours: 14 } : x) }); await app.view('analytics');
            const edit = host.locator('[data-f09=draft-edit]').first(), drop = host.locator('[data-f09=draft-drop]').first();
            assert.match(await edit.getAttribute('aria-label'), /^Edit MTH401 block, \w+, Jan \d+, \d\d:\d\d/);
            assert.match(await drop.getAttribute('aria-label'), /^Drop MTH401 block/);
            await drop.press('Enter'); await tick();
            assert.notEqual(await run(() => document.activeElement.tagName), 'BODY');
            await click('[data-f09=restore-drops]'); assert.match(await app.focus(), /MTH401/);
            await click('[data-f09=not-now]'); assert.match(await toasts(), /Catch-up for MTH401 hidden until tomorrow/);
            await app.undo(); await click('[data-f09=accept]'); assert.match(await toasts(), /catch-up block.* for MTH401 added/);
            await app.undo(); assert.equal(await host.locator('.f09-catch').count(), 1);
        });
        await check('BL-INV5 both colour grids have a key that matches the cells in dark and light', async () => {
            for (const theme of ['dark', 'light']) {
                await run(t => window.chooseMode(t), theme); await tick(900);
                for (const grid of ['.f09-calendar', '.f09-heat']) {
                    const figure = host.locator('.f09-figure').filter({ has: page.locator(grid) });
                    assert.match(await figure.locator('.f09-says').innerText(), /Stronger colour means more time/, grid);
                    assert.match(await figure.locator('.f09-scale').innerText(), /Less\s*More/);
                    const r = await figure.evaluate((f, grid) => {
                        const bg = e => getComputedStyle(e).backgroundColor, out = [];
                        const box = f.querySelector(grid), cell = box.querySelector('button').cloneNode(); cell.style.setProperty('transition', 'none', 'important'); box.append(cell);
                        for (const l of [0, 1, 2, 3, 4]) { cell.className = 'l' + l; out.push([bg(cell), bg(f.querySelector('.f09-scale i.l' + l))]); }
                        cell.remove(); return out;
                    }, grid);
                    for (const [cell, key] of r) assert.equal(cell, key, theme + ' ' + grid);
                    assert.equal(new Set(r.map(x => x[0])).size, 5);
                }
            }
            assert.match(await host.locator('.f09-calendar button[data-id="2027-01-11"]').getAttribute('aria-label'), /40m/);
            await run(() => window.chooseMode('dark')); await tick();
        });
        await check('BL-D29 long names fit and controls reach 44 px on a phone', async () => {
            await app.seed({ studypro_v7_deadlines: [{ id: 'd1', label: long, subject: 'SKYTEST', date: '2027-01-12' }], distractions_v1: { ...slips, log: slips.log.map(x => ({ ...x, reason: long })) },
                study_sessions_v1: [...data().study_sessions_v1, { ...data().study_sessions_v1[3], id: 'p9', start: new Date('2027-01-12T15:00:00').getTime() }],
                settings_v4: { ...data().settings_v4, weeklyTargetMode: 'override', weeklyGoal: 56 } });
            for (const width of [820, 390]) {
                await page.setViewportSize({ width, height: 844 }); await app.view('analytics');
                assert.ok(await run(() => document.documentElement.scrollWidth <= innerWidth), 'sideways at ' + width);
            }
            const small = await run(() => [...document.querySelectorAll('[data-feature=F09] button')].filter(b => b.offsetParent && !b.closest('.f09-bars,.f09-calendar,.f09-heat') && b.getBoundingClientRect().height < 43.5).map(b => b.outerHTML.slice(0, 90)));
            assert.deepEqual(small, []);
            await click('[data-f09=slips]');
            const box = await pop.boundingBox(); assert.ok(box.x >= 0 && box.x + box.width <= 390, JSON.stringify(box));
            assert.deepEqual(await run(() => [...document.querySelectorAll('.f09-pop button')].filter(b => b.getBoundingClientRect().height < 43.5).map(b => b.outerHTML.slice(0, 90))), []);
            await app.press('Escape');
        });
        finish(...apps);
    } finally { await browser.close(); }
})();
