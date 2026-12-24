// Backlog checks for Settings: subjects, term, sections, rows, targets and text size (P3, D18, D1, D28, D33 to D35, G6, G8). Disposable data only.
const { assert, chromium, start, suite, task, block } = require('./bl-fixture.cjs');
const PART = process.env.PART || '1';
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    const open = async options => {
        const a = await start(browser, options); apps.push(a);
        const p = a.page, host = () => p.locator('[data-feature=F11]'), boxes = () => p.locator('dialog[open]');
        await a.run(() => Study.device.set('lastDownload', Date.now()));
        const settle = async () => { await a.tick(300); await p.waitForTimeout(100); await a.tick(300); };
        Object.assign(a, {
            host, boxes, settle,
            k: key => host().locator('[data-k="' + key + '"]').first(),
            words: async () => (await boxes().last().innerText()).replace(/\s+/g, ' '),
            button: async label => { await boxes().last().locator('footer').getByRole('button', { name: label, exact: true }).click(); await settle(); },
            row: async key => (await host().locator('[data-row="' + key + '"]').innerText()).replace(/\s+/g, ' '),
            at: () => a.run(() => document.activeElement?.dataset?.k || document.activeElement?.dataset?.cut || document.activeElement?.id || document.activeElement?.tagName),
            said: () => p.locator('div.st-say').innerText(),
            fresh: async (more = {}) => { await a.seed(more); await a.view('settings'); await settle(); },
            stores: () => a.run(() => Object.fromEntries(studyKeys.filter(k => !k.startsWith('v8_last_')).map(k => { const v = localStorage.getItem(k); try { return [k, JSON.parse(v)]; } catch { return [k, v]; } })))
        });
        return a;
    };
    try {
        if (PART === '1') {
            const app = await open(), { page: p, run } = app, codes = async () => (await app.store('study_subjects_v1')).map(x => x.code);
            await app.fresh();
            await check('BL-P3 Enter asks once, the question lists what follows, and one Undo restores all of it', async () => {
                await run(() => Study.session.start({ subjectId: 's-skytest', minutes: 25 })); await app.view('settings'); await app.settle();
                const before = await app.stores();
                await app.k('code:s-skytest').fill('SKYNEW'); await app.k('code:s-skytest').press('Enter'); await app.settle();
                assert.equal(await app.boxes().count(), 1, 'one question');
                const text = await app.words();
                for (const part of ['4 tasks', '2 exams', '1 deadline', '2 cards', '1 note', 'schedule block', '1 attendance course', '1 marks course', '1 running session']) assert.ok(text.includes(part), part + ' in ' + text);
                await app.button('Rename');
                assert.equal(await app.boxes().count(), 0);
                assert.deepEqual((await app.store('study_subjects_v1')).find(x => x.id === 's-skytest').aliases, ['SKYTEST'], 'the subject is not its own alias');
                assert.match((await app.toast()).join(' '), /SKYTEST is now SKYNEW/);
                assert.equal(await app.at(), 'code:s-skytest');
                assert.ok((await run(() => Study.device.get('points'))).some(x => x.label === 'Before renaming SKYTEST to SKYNEW'));
                await app.undo(); await app.settle();
                const after = await app.stores();
                for (const k of Object.keys(before)) assert.deepEqual(after[k], before[k], k);
                await run(() => Study.session.cancel()); await app.settle();
            });
            await check('BL-P3 Cancel puts the stored code back and keeps the focus in its field', async () => {
                await app.fresh();
                await app.k('code:s-skytest').fill('SKYNEW'); await app.k('code:s-skytest').press('Enter'); await app.settle();
                await app.button('Cancel');
                assert.equal(await app.boxes().count(), 0);
                assert.equal(await app.k('code:s-skytest').inputValue(), 'SKYTEST'); assert.equal(await app.at(), 'code:s-skytest');
                await app.press('Tab'); await app.settle();
                assert.equal(await app.boxes().count(), 0, 'leaving the field asks nothing'); assert.ok((await codes()).includes('SKYTEST'));
                // The same through the mouse: the change comes when the field loses the focus.
                await app.k('code:s-skytest').fill('SKYNEW'); await app.k('name:s-mth401').click(); await app.settle();
                assert.equal(await app.boxes().count(), 1); await p.keyboard.press('Escape'); await app.settle();
                assert.equal(await app.k('code:s-skytest').inputValue(), 'SKYTEST'); assert.equal(await app.at(), 'code:s-skytest');
            });
            await check('BL-D18 a merge asks once, lists the clashes, and one Undo restores both subjects', async () => {
                await app.fresh();
                const before = await app.stores();
                await app.k('code:s-skytest').fill('MTH401'); await app.k('code:s-skytest').press('Enter'); await app.settle();
                assert.equal(await app.boxes().count(), 1);
                assert.match(await app.words(), /Merge SKYTEST into MTH401.*4 tasks.*Check these after the merge.*Term 2 in Marks would hold two MTH401 courses.*Attendance would hold two MTH401/);
                await app.button('Cancel');
                assert.equal(await app.k('code:s-skytest').inputValue(), 'SKYTEST'); assert.equal(await app.at(), 'code:s-skytest');
                await app.k('code:s-skytest').fill('MTH401'); await app.k('code:s-skytest').press('Enter'); await app.settle();
                await app.button('Merge'); await app.settle();
                assert.equal(await app.boxes().count(), 0); assert.deepEqual(await codes(), ['MTH401', 'PHY110']);
                assert.notEqual(await app.at(), 'BODY');
                await app.undo(); await app.settle();
                const after = await app.stores(); for (const k of Object.keys(before)) assert.deepEqual(after[k], before[k], k);
            });
            await check('BL-D18 archive and remove name every kind, and the focus goes to the next subject', async () => {
                await app.fresh({ customTemplates_v1: [{ id: 'tp1', name: 'Lab prep', tasks: [{ task: 'Read', subject: 'SKYTEST' }] }] });
                const menu = async label => { await app.k('menu:s-skytest').click(); await p.getByRole('menuitem', { name: label }).click(); await app.settle(); };
                await menu('Remove…'); assert.match(await app.words(), /4 tasks.*1 deadline.*1 template task/);
                await app.button('Remove subject only'); assert.equal(await app.at(), 'code:s-mth401');
                await app.undo(); await app.settle(); await menu('Archive'); assert.match(await app.words(), /1 deadline/); await app.button('Archive');
                assert.equal(await app.at(), 'code:s-mth401');
            });
            await check('BL-D33 unlinking a record names it and moves the focus to the next one', async () => {
                await app.fresh();
                await app.k('page:s-skytest').click(); await app.settle();
                await app.boxes().last().locator('[data-cut="task:1"]').click(); await app.settle();
                assert.match((await app.toast()).join(' '), /“Undated reading” unlinked from SKYTEST\. The task was kept/);
                assert.equal(await app.at(), 'task:2');
                await app.undo(); await app.settle(); assert.equal((await app.store('todosState_v4')).todos[0].subject, 'SKYTEST');
                await p.keyboard.press('Escape');
            });
            await check('BL-D33 removing a holiday or a changed day names it and moves the focus on', async () => {
                await app.fresh({ study_term_v1: { current: 't', terms: [{ id: 't', name: 'Spring', start: '2027-01-04', end: '2027-04-30', holidays: [{ id: 'h1', name: 'Republic Day', start: '2027-01-26', end: '2027-01-26', kind: 'holiday' }, { id: 'h2', name: 'Holi', start: '2027-03-22', end: '2027-03-22', kind: 'holiday' }], overrides: [{ id: 'o1', date: '2027-01-30', follows: 1 }] }] } });
                await app.k('unholiday:h1').click(); await app.settle();
                assert.match((await app.toast()).join(' '), /Republic Day removed/); assert.equal(await app.at(), 'unholiday:h2');
                await app.k('unholiday:h2').click(); await app.settle(); assert.equal(await app.at(), 'newhol:name');
                await app.k('unfollow:2027-01-30').click(); await app.settle();
                assert.match((await app.toast()).join(' '), /Jan 30 no longer follows another day|30 Jan no longer follows another day/); assert.equal(await app.at(), 'newfol:date');
                await app.undo(); assert.equal((await app.store('study_term_v1')).terms[0].overrides.length, 1);
            });
        }
        if (PART === '2') {
            const app = await open(), { page: p, run } = app;
            await check('BL-G6 a pasted list adds only what was pasted, and the button says how many', async () => {
                await app.fresh({ todosState_v4: { todos: [task(1, 'x', { subject: 'OLD101', subjectId: null })] } });
                await app.k('act:paste').click(); await app.settle();
                await app.k('paste').fill('BIO210: Cells 3\nGEO115: Maps 2'); await app.settle();
                assert.equal(await app.k('setup').innerText(), 'Add 2 subjects');
                assert.equal(await app.host().locator('.f11-draftRow', { hasText: 'Found in Marks' }).first().locator('.f11-check').isChecked(), false);
                await app.k('setup').click(); await app.settle();
                assert.deepEqual((await app.store('study_subjects_v1')).map(x => x.code), ['SKYTEST', 'MTH401', 'PHY110', 'BIO210', 'GEO115']);
                assert.match((await app.toast()).join(' '), /Added BIO210 and GEO115/);
                await app.undo(); assert.equal((await app.store('study_subjects_v1')).length, 3);
            });
            await check('BL-D1 one Timer row replaces the two that set nothing, and the stored values stay', async () => {
                await app.fresh({ settings_v4: { dailyGoal: 4, pomodoroDuration: 55, breakDuration: 12 } });
                assert.equal(await app.host().locator('[data-row=pomodoroDuration],[data-row=breakDuration]').count(), 0);
                assert.match(await app.row('focusMethod'), /New sessions use Lobdell 30\/12\/5, 47 minutes\. Timer lengths are set in Timer/);
                await app.k('search').fill('pomodoro'); await app.settle(); assert.ok(await app.host().locator('[data-row=focusMethod]').isVisible());
                await app.k('act:focusMethod').click(); await app.settle();
                assert.equal(await run(() => document.body.dataset.activeSub), 'timer'); assert.equal(await run(() => document.activeElement.dataset.f04), 'default');
                const s = await app.store('settings_v4'); assert.deepEqual([s.pomodoroDuration, s.breakDuration], [55, 12]);
                await app.fresh({ settings_v4: { focusMethod: '25/0/5' } }); assert.match(await app.row('focusMethod'), /Pomodoro 25\/5, 30 minutes/);
            });
            await check('BL-D28 focusTarget opens the weekly target or the hours of a subject', async () => {
                await app.fresh(); await app.view('today');
                await run(() => Study.setup.focusTarget()); await app.settle();
                assert.equal(await run(() => document.body.dataset.activeSub), 'settings'); assert.equal(await run(() => document.activeElement.closest('[data-row]')?.dataset.row), 'weeklyTarget');
                await app.view('today'); await run(() => Study.setup.focusTarget('s-phy110')); await app.settle();
                assert.equal(await app.at(), 'weeklyHours:s-phy110');
                await p.keyboard.type('3'); await app.press('Enter'); await app.settle(); assert.equal((await app.store('study_subjects_v1'))[2].weeklyHours, 3);
            });
            await check('BL-D28 no hours anywhere reads as no target set', async () => {
                const list = (await app.store('study_subjects_v1')).map(x => ({ ...x, weeklyHours: 0 }));
                await app.fresh({ study_subjects_v1: list, settings_v4: { weeklyTargetMode: 'sum', weeklyGoal: 0 } });
                assert.match(await app.row('weeklyTarget'), /No target set/); assert.doesNotMatch(await app.row('weeklyTarget'), /\b0 h\b/);
            });
            await check('BL-D34 each reminder says when it fires, that it works alone, and what a closed app cannot do', async () => {
                await app.fresh();
                const said = async () => (await app.host().locator('#f11-group-alerts').innerText()).replace(/\s+/g, ' '), one = await said();
                assert.match(one, /You get the earliest reminder below that is on, and nothing more for that block/); assert.doesNotMatch(one, /Each switch works alone/); assert.match(one, /When it is closed, or the computer sleeps, they do not/);
                await app.host().locator('[data-seg-blockalerts=all]').click(); await app.settle(); assert.equal((await run(() => JSON.parse(localStorage.settings_v4).blockAlerts)), 'all'); const text = await said();
                for (const re of [/Each switch works alone/, /you get one alert/, /When it is closed, or the computer sleeps, they do not/, /At the minute a class, study block or exam starts/, /Once, 5 minutes before each block/, /10 and 5 minutes before a class or block, and 5 minutes before it ends/, /after 45, 90 and 120 minutes of study time in the day/, /from 21:00/]) assert.match(text, re);
                await app.k('act:timerSound').click(); await app.settle(); assert.equal(await run(() => document.activeElement.dataset.f04), 'tone');
                await app.view('settings'); await app.k('set:timerSound').selectOption('chime'); await app.settle();
                assert.match((await app.toast()).join(' '), /Timer sound: Chime/);
            });
            await check('BL-D33 moving a section says its new place and keeps the focus on its row', async () => {
                await app.fresh();
                await app.k('up:todos').click(); await app.settle();
                assert.match(await app.said(), /^Tasks moved to position 1 of 6$/); assert.match(await app.at(), /:todos$/);
                await app.k('down:attendance').focus(); await app.press('Enter'); await app.settle();
                assert.match(await app.said(), /Attendance moved to position 6 of 6/); assert.equal(await app.at(), 'grip:attendance', 'the arrow is off at the end');
                await app.k('grip:attendance').focus(); await app.press('Alt+ArrowUp'); await app.settle();
                assert.match(await app.said(), /Attendance moved to position 5 of 6/);
                await app.k('handle:s-skytest').focus(); await app.press('Alt+ArrowDown'); await app.settle();
                assert.match(await app.said(), /SKYTEST moved to position 2 of 3/);
            });
            await check('BL-G8 undo of a hidden section leaves the others hidden when only the navigation list is stored', async () => {
                await app.fresh({ v8_nav_prefs: { off: { srs: true }, order: {} }, sectionLayout_v1: null });
                const off = () => run(() => Object.entries(v8Nav.prefs.off).filter(([, v]) => v).map(([k]) => k).sort());
                assert.deepEqual(await off(), ['srs']); assert.equal(await app.k('show:review:srs').isChecked(), false);
                await app.k('show:plan:exams').click(); await app.settle(); assert.deepEqual(await off(), ['exams', 'srs']);
                await app.undo(); await app.settle();
                assert.deepEqual(await off(), ['srs']); assert.deepEqual((await app.store('v8_nav_prefs')).off, { srs: true });
                assert.equal(await app.k('show:review:srs').isChecked(), false);
                await app.reload(); assert.deepEqual(await off(), ['srs']);
            });
            await check('BL-D33 text size and contrast show their stored state after a reload, and Large fits a phone', async () => {
                await app.close();
                const phone = await open({ width: 390 }); await phone.fresh({ accessibilitySettings_v5: { highContrastMode: true } });
                await phone.host().locator('[data-seg-fontsize=large]').click(); await phone.settle(); await phone.reload(); await phone.view('settings'); await phone.settle();
                assert.equal(await phone.host().locator('[data-seg-fontsize=large]').getAttribute('aria-pressed'), 'true');
                assert.equal(await phone.run(() => document.documentElement.style.getPropertyValue('--fs')), '1.15');
                assert.equal(await phone.k('on:highContrastMode').isChecked(), true); assert.ok(await phone.run(() => document.body.classList.contains('high-contrast')));
                assert.equal(await phone.run(() => document.documentElement.scrollWidth - innerWidth), 0);
                const wide = await phone.run(() => [...document.querySelectorAll('[data-feature=F11] :is(button,input,select,small,label,strong,p)')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1 && !e.closest('.f11-index'); }).map(e => e.dataset.k || e.textContent.slice(0, 40)));
                assert.deepEqual(wide, []);
            });
            await check('BL-D32 no page errors or native dialogs', async () => assert.deepEqual([apps.flatMap(a => a.errors), apps.flatMap(a => a.dialogs)], [[], []]));
        }
    } finally { for (const a of apps) await a.close().catch(() => {}); await browser.close(); }
    finish();
})();
