// Round 3 checks for Settings and data: undo by keyboard after a clear or an import, a code with its name, repeated files, and a typed number that was undone (D31, D10, G8). Disposable data only.
const { assert, chromium, start, suite, data } = require('./bl-fixture.cjs');
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    try {
        const app = await start(browser), { page: p, run } = app;
        const settle = async () => { await app.tick(300); await p.waitForTimeout(120); await app.tick(300); };
        const k = key => p.locator('[data-feature=F11] [data-k="' + key + '"]').first(), dlg = () => p.locator('dialog[open]').last();
        const words = async () => (await dlg().innerText()).replace(/\s+/g, ' ');
        const fresh = async (more = {}) => { await app.seed(more); await run(() => Study.device.set('lastDownload', Date.now())); await app.view('settings'); await settle(); await k('act:download').waitFor(); };
        const reloads = async fn => { await Promise.all([p.waitForEvent('load', { timeout: 30000 }), fn().then(settle)]); await app.tick(1500); await settle(); };
        const button = label => dlg().locator('footer').getByRole('button', { name: label, exact: true }).click();
        const file = async (value, name = 'my-backup.json') => {
            const [chooser] = await Promise.all([p.waitForEvent('filechooser'), k('act:import').click()]);
            await chooser.setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(value)) }); await settle();
        };
        const clear = async () => { await k('act:clear').click(); await settle(); await dlg().getByLabel('Type DELETE to confirm').fill('DELETE'); await reloads(() => button('Clear everything')); };
        const count = async () => (await app.store('todosState_v4'))?.todos?.length || 0;
        const blur = () => run(() => /** @type {any} */(document.activeElement).blur());

        await check('BL-G8 Ctrl+Z takes Clear all data back, and a second press does not clear again', async () => {
            await fresh(); await clear(); assert.equal(await count(), 0);
            assert.match((await app.toast()).join(' '), /All data cleared.*Undo/); assert.equal((await run(() => Study.undo.list().map(x => x.label)))[0], 'All data cleared');
            await blur(); await reloads(() => p.keyboard.press('ControlOrMeta+z'));
            assert.equal(await count(), 7); assert.equal((await app.store('study_subjects_v1')).length, 3); assert.match((await app.toast()).join(' '), /Undone · All data cleared/);
            await blur(); await p.keyboard.press('ControlOrMeta+z'); await settle(); await app.tick(1500); assert.equal(await count(), 7);
        });
        await check('BL-D31 Ctrl+Z takes an import back, with its notice gone and a later change taken back first', async () => {
            await fresh(); const own = await run(() => studyBackup.payload()), other = structuredClone(own), list = JSON.parse(other.storage.todosState_v4);
            list.todos = list.todos.slice(0, 2); other.storage.todosState_v4 = JSON.stringify(list);
            await file(other); assert.match(await words(), /you can undo right after/); await reloads(() => button('Replace')); assert.equal(await count(), 2);
            await run(() => Study.finder.open('todo: Added after')); await app.tick(); await app.press('Enter'); assert.equal(await count(), 3);
            await blur(); await p.keyboard.press('ControlOrMeta+z'); await settle(); assert.equal(await count(), 2, 'the new task goes first');
            await reloads(() => p.keyboard.press('ControlOrMeta+z')); assert.equal(await count(), 7);
        });
        await check('BL-D31 records made after the import are shown before Undo removes them', async () => {
            await fresh(); await clear();
            await run(() => { Study.quietly(() => Study.sessions.add({ subject: 'Other', durationSec: 1500, start: Date.now() - 3e6, source: 'timer' })); });
            await blur(); await p.keyboard.press('ControlOrMeta+z'); await settle(); await settle();
            assert.match(await words(), /Restore .*\?.*study sessions 1 5/i); assert.equal(await count(), 0); await button('Cancel'); await settle(); assert.equal((await app.store('study_sessions_v1')).length, 1);
        });
        await check('BL-D10 a new code with its name is split, as a pasted list is', async () => {
            const cases = [['BIO150: Biology', '', { code: 'BIO150', name: 'Biology', weeklyHours: 4 }], ['bio150 Biology', '3', { code: 'BIO150', name: 'Biology', weeklyHours: 3 }], ['BIO150: Biology and the long history of living things', '', { code: 'BIO150', name: 'Biology and the long history of living things', weeklyHours: 4 }],
                ['BIO150 Biology 4 credits', '', { code: 'BIO150', name: 'Biology', credits: 4, weeklyHours: 6 }], ['YOGA: Morning class', '', { code: 'YOGA', name: 'Morning class', weeklyHours: 4 }], ['Yoga 2', '', { code: 'Yoga 2', weeklyHours: 4 }], ['BIO150', '', { code: 'BIO150', weeklyHours: 4 }]];
            await fresh();
            for (const [text, hours, want] of cases) {
                await k('add:code').fill(text); await k('add:hours').fill(hours); await k('add:code').press('Enter'); await settle();
                const row = (await app.store('study_subjects_v1')).at(-1); assert.deepEqual(Object.fromEntries(Object.keys(want).map(f => [f, row[f]])), want, text); assert.equal(!!row.name && !want.name, false, text);
                assert.equal(await run(() => document.activeElement?.dataset.k), 'add:code'); assert.deepEqual([await k('add:code').inputValue(), await k('add:hours').inputValue()], ['', ''], text + ' leaves the fields empty'); await app.undo(); await settle(); assert.equal((await app.store('study_subjects_v1')).length, 3);
            }
            await k('add:code').fill('SKYTEST: Sky again'); await k('add:code').press('Enter'); await settle();
            assert.match(await p.locator('[data-feature=F11] [data-row=subjects]').innerText(), /SKYTEST already exists/); assert.equal(await k('add:code').inputValue(), 'SKYTEST: Sky again');
        });
        await check('BL-D31 an older file added three times brings its distraction once', async () => {
            await fresh();
            const old = { version: '5.0', exported: '2026-12-19T08:00:00.000Z', todos: [{ id: 1, task: 'Legacy sheet', subject: 'SKYTEST' }], extraData: { distractions: { count: 2, date: '2026-12-18', log: [{ time: '2026-12-18T09:15:22.418Z', hour: 9 }, { time: '2026-12-18T10:00:00.000Z', hour: 10, reason: 'Phone' }, { time: '2026-12-18T10:00:00.000Z', hour: 10, reason: 'Door' }] } } };
            await file(old); assert.match(await words(), /Distractions 1 .*3 new/); await reloads(() => button('Add missing'));
            const log = async () => (await app.store('distractions_v1')).log; assert.equal((await log()).length, 4);
            for (let i = 0; i < 2; i++) {
                // The student adds a reason to the first one, and it is still the same row.
                if (i) await run(() => { const v = JSON.parse(localStorage.getItem('distractions_v1')); v.log.find(x => x.time.includes('09:15:22')).reason = 'Phone'; localStorage.setItem('distractions_v1', JSON.stringify(v)); });
                await app.view('settings'); await settle(); await run(() => Study.giveIds()); await file(old); assert.match(await words(), /nothing new to add/);
                await button('Add missing'); await settle(); assert.match((await app.toast()).join(' '), /Nothing new to add/); await button('Cancel'); await settle(); assert.equal((await log()).length, 4);
            }
        });
        await check('BL-G8 a typed number that was undone is not saved again on the way out', async () => {
            const cases = [['goal:3', 'settings_v4', v => v.dailyGoalByDay[3], '2'], ['num:studyHoursPerCredit', 'settings_v4', v => v.studyHoursPerCredit ?? 1.5, '2.5'], ['num:reminderBefore', 'settings_v4', v => v.reminderBefore ?? 5, '20'], ['weeklyHours:s-phy110', 'study_subjects_v1', v => v[2].weeklyHours, '7'], ['name:s-phy110', 'study_subjects_v1', v => v[2].name, 'Optics'], ['term:name', 'study_term_v1', v => v.terms[0].name, 'Autumn']];
            for (const [key, store, get, text] of cases) {
                await fresh(); await run(() => document.querySelectorAll('[data-feature=F11] details').forEach(d => { d.open = true; })); await app.tick();
                const was = get(await app.store(store)); await k(key).fill(text); await k(key).press('Enter'); await settle();
                assert.equal(String(get(await app.store(store))), text, key);
                await p.locator('.toast-action').last().click(); await settle(); assert.equal(get(await app.store(store)), was, key + ' undone');
                await p.keyboard.press('Tab'); await settle(); await blur(); await settle(); assert.equal(get(await app.store(store)), was, key + ' after Tab'); assert.equal(await k(key).inputValue(), String(was ?? await k(key).inputValue()), key);
            }
        });
        finish(app);
    } finally { await browser.close(); }
})();
