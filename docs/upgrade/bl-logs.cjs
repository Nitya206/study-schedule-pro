// Backlog checks for Logs, part 1: sessions, counts, milestones (D5, D27, D26.5).
const { assert, chromium, start, suite, session, at, data } = require('./bl-fixture.cjs');
const more = {
    study_sessions_v1: [...data().study_sessions_v1,
        // One session with a change of subject, an old row across midnight, a row of a deleted task and a very short one.
        session('g1', 'SKYTEST', '2027-01-13', '09:00', 10, { groupId: 'g' }), session('g2', 'MTH401', '2027-01-13', '09:12', 15, { groupId: 'g' }),
        session('sun', 'PHY110', '2027-01-10', '23:30', 50), session('gone', 'MTH401', '2027-01-12', '15:00', 20, { taskId: 999 }),
        session('gone2', 'PHY110', '2027-01-12', '16:00', 21, { taskId: 998 }), session('tiny', 'PHY110', '2027-01-13', '09:40', 0, { durationSec: 20, note: 'test stop' }),
        session('out', 'PHY110', '2027-01-09', '11:00', 33, { removed: at('2027-01-09', '12:00') })],
    timerHistory_v1: [
        { subject: 'PHY110', task: 'Lens sheet', duration: 21 * 60, timestamp: '2027-01-12T16:21:00' },
        { subject: 'PHY110', task: 'Focus session', duration: 33 * 60, timestamp: '2027-01-09T11:33:00' },
        { subject: 'SKYTEST', task: 'Focus session', duration: 40 * 60, timestamp: '2027-01-11T18:40:00' }]
};

(async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    try {
        const app = await start(browser, { extra: more }), { page, run, store } = app;
        const host = page.locator('[data-feature=F10]'), item = id => host.locator('[data-session="' + id + '"]');
        const live = async () => (await store('study_sessions_v1')).filter(s => !s.removed).map(s => s.id);
        const fold = key => host.locator('details[data-key="' + key + '"]').first();
        await app.view('logs');

        await check('BL-D5.1 removing a session names it and says it leaves the totals', async () => {
            await item('s1').getByRole('button', { name: 'Remove SKYTEST session' }).click(); await app.tick(100);
            assert.match((await app.toast()).at(-1), /40m of SKYTEST, .*11.*18:00 removed from your totals/);
            assert.ok(!(await live()).includes('s1'));
            assert.match(await app.focus(), /f10-item/, 'focus stays on a neighbour row');
        });
        await check('BL-D5.2 a removed session comes back after a reload, by keyboard, with undo', async () => {
            await app.reload(); await app.view('logs');
            const day = fold('r-2027-01-11');
            assert.match(await day.innerText(), /1 removed session/);
            await day.locator('summary').click();
            const restore = day.getByRole('button', { name: /^Restore 40m of SKYTEST/ });
            await restore.focus(); await app.press('Enter');
            assert.ok((await live()).includes('s1'));
            assert.match((await app.toast()).at(-1), /40m of SKYTEST.* counts again/);
            assert.equal(await run(() => document.activeElement.dataset.session), 's1');
            await app.undo(); assert.ok(!(await live()).includes('s1'));
            await day.locator('summary').click().catch(() => {});
            await run(() => Study.sessions.restore('s1')); await app.tick(100);
            assert.ok((await live()).includes('s1'));
        });
        await check('BL-D5.3 a session of a deleted task says so, with its last title when known', async () => {
            assert.match(await item('gone').innerText(), /Removed task/);
            assert.match(await item('gone2').innerText(), /Removed task: Lens sheet/);
            assert.match(await item('s1').innerText(), /Due today sheet/);
        });
        await check('BL-D5.3 correcting such a session keeps its task link', async () => {
            await item('gone2').getByRole('button', { name: 'Correct PHY110 session' }).click();
            await item('gone2').locator('[name=note]').fill('lenses');
            await item('gone2').getByRole('button', { name: 'Save correction' }).click();
            const row = (await store('study_sessions_v1')).find(s => s.id === 'gone2');
            assert.deepEqual([row.taskId, row.note], [998, 'lenses']);
            await app.undo();
        });
        await check('BL-D5 a session under a minute takes another subject, and a wrong length is refused', async () => {
            await item('tiny').getByRole('button', { name: 'Correct PHY110 session' }).click();
            await item('tiny').locator('[name=minutes]').fill('0');
            await item('tiny').getByRole('button', { name: 'Save correction' }).click();
            assert.match(await item('tiny').innerText(), /Use 1 to 1440 minutes/);
            await item('tiny').locator('[name=minutes]').fill('');
            await item('tiny').locator('[name=subject]').selectOption('MTH401');
            await item('tiny').getByRole('button', { name: 'Save correction' }).click();
            const row = (await store('study_sessions_v1')).find(s => s.id === 'tiny');
            assert.deepEqual([row.subject, row.durationSec], ['MTH401', 20]);
            await app.undo();
        });
        await check('BL-D5.4 the older timer history leaves out removed sessions and explains itself', async () => {
            await fold('timers').locator('summary').click();
            const text = await fold('timers').innerText();
            assert.match(text, /does not count toward your totals/);
            assert.doesNotMatch(text, /33m/); assert.match(text, /40m/);
            await run(() => Study.sessions.remove('s1')); await app.tick(100);
            assert.doesNotMatch(await fold('timers').innerText(), /40m/);
            await app.undo();
            assert.match(await fold('timers').innerText(), /40m/);
            assert.equal((await store('timerHistory_v1')).length, 3, 'the stored history is untouched');
        });
        await check('BL-D5.5 a row that began the day before prints that date', async () => {
            assert.match(await item('sun').innerText(), /Sun.*10.*23:30 to 00:20/);
            assert.match(await item('sun').getAttribute('aria-label'), /Sun.*23:30 to 00:20/);
        });

        await check('BL-D27 a session with a change of subject counts once in every place', async () => {
            // Today holds 42m, 20s and one session of two rows.
            assert.equal(await run(() => Study.sessions.count({ from: '2027-01-13', to: '2027-01-13' })), 3);
            const day = host.locator('.f10-day', { has: page.locator('[data-session=g1]') });
            assert.match(await day.locator('header').innerText(), /in 3 sessions/);
            assert.match(await item('g1').innerText(), /Part 1 of 2 of one session/);
            assert.match(await item('g2').innerText(), /Part 2 of 2 of one session/);
            const week = await run(() => Study.sessions.count({ from: '2027-01-11', to: '2027-01-17' }));
            assert.match(await host.locator('.fx-head').innerText(), new RegExp('This week: .* in ' + week + ' sessions'));
            assert.match(await host.locator('[data-review] .f10-stats').innerText(), new RegExp('in ' + week + ' sessions'));
            await host.locator('.fx-head [data-act=daily]').click();
            assert.match(await page.locator('dialog[open] .f10-facts').innerText(), /Today.*3 sessions/);
            await app.press('Escape');
        });
        await check('BL-D27 the weekly review stores the same count', async () => {
            await host.locator('[data-review]').getByRole('button', { name: 'Save review' }).click();
            assert.equal((await store('study_week_reviews_v1'))[0].facts.sessions, await run(() => Study.sessions.count({ from: '2027-01-11', to: '2027-01-17' })));
            await app.undo();
        });
        await check('BL-D27 timer stats name their window and the rule', async () => {
            await fold('stats').locator('summary').click();
            const text = (await fold('stats').innerText()).replace(/\s+/g, ' '), n = f => run(f => Study.sessions.count(f), f);
            assert.match(text, new RegExp('Sessions, all time ' + await n({}) + ' ', 'i'));
            assert.match(text, /Sessions today 3 /i);
            assert.match(text, new RegExp('Sessions, last 7 days ' + await n({ from: '2027-01-07', to: '2027-01-13' }) + ' ', 'i'));
            assert.match(text, /One session runs from start to finish/);
        });
        await check('BL-D27 a row under a minute never reads 0m', async () => {
            assert.match(await item('tiny').innerText(), /under 1m/);
            assert.doesNotMatch(await host.locator('.f10-timeline').innerText(), /(^|\s)0m/);
        });
        await check('BL-D27 the streak milestones state the streak rule in use', async () => {
            await fold('milestones').locator('summary').first().click();
            assert.match(await fold('milestones').innerText(), /Daily goal met 7 days in a row/);
            await run(() => Study.settings.set('streakMinMinutes', 30, 'Streak rule changed')); await app.tick(100);
            assert.match(await fold('milestones').innerText(), /30 min a day, 7 days in a row/);
            await app.undo(); await app.tick(100);
        });
        await check('BL-D26.5 the closed milestones name the next one, and all of them still open', async () => {
            const summary = fold('milestones').locator('summary').first();
            assert.match((await summary.innerText()).replace(/\s+/g, ' '), /Next: Dedicated Learner, [\d.]+ of 5 h \d+ of 18/);
            await fold('all-milestones').locator('summary').click();
            assert.equal(await fold('all-milestones').locator('li').count(), 18);
        });
        await check('BL-D5 the last row of the list leaves focus on a control, not on the page', async () => {
            await app.seed({ study_sessions_v1: [session('only', 'SKYTEST', '2027-01-13', '08:00', 42)], quickNotes_v1: [], distractions_v1: { count: 0, date: null, log: [] } });
            await app.view('logs');
            await item('only').focus(); await app.press('Delete');
            assert.equal(await run(() => document.activeElement.name), 'query');
        });
        await check('BL-D5 on a phone, Correct also offers Remove', async () => {
            await page.setViewportSize({ width: 390, height: 844 }); await app.seed(); await app.view('logs');
            await item('s5').getByRole('button', { name: 'Correct SKYTEST session' }).click();
            await page.locator('dialog[open]').getByRole('button', { name: 'Remove session' }).click(); await app.tick(50);
            assert.ok(!(await live()).includes('s5'));
            assert.match((await app.toast()).at(-1), /2m of SKYTEST.* removed/);
            assert.match(await app.focus(), /f10-item/);
            await app.undo(); assert.ok((await live()).includes('s5'));
            assert.ok(await run(() => document.documentElement.scrollWidth <= innerWidth));
            await page.setViewportSize({ width: 1440, height: 960 });
        });
        await check('BL-D27 an empty week says so without a zero count', async () => {
            await app.seed({ study_sessions_v1: [], todosState_v4: { todos: [] } }); await app.view('logs');
            assert.match(await host.locator('.fx-head').innerText(), /Nothing recorded this week yet/);
            assert.match(await fold('milestones').innerText(), /Next: First Hour, 0 of 1 h/);
        });
        finish(app);
    } finally { await browser.close(); }
})();
