// A new week, day or month keeps every stored record. The old build emptied the task list on the first open of a week.
const { assert, chromium, start, suite, url } = require('./bl-fixture.cjs');
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    try {
        const extra = { analyticsState_v4: { currentWeekSessions: [{ subject: 'SKYTEST', duration: 2400, timestamp: '2027-01-11T18:40:00.000Z' }], dailyHistory: [{ date: '2027-01-11', hours: 1 }], weeklyReview: { workedWell: 'Went well', improve: 'Sleep', focus: 'Graphs' } } };
        const app = await start(browser, { extra }), p = app.page;
        const KEEP = ['study_subjects_v1', 'exams_v1', 'marksState_v1', 'studypro_v7_srs', 'quickNotes_v1', 'study_sessions_v1'];
        const keys = () => app.run(keys => keys.map(k => localStorage.getItem(k)), KEEP);
        const titles = async () => (await app.store('todosState_v4')).todos.map(t => t.task);
        const openOn = async when => { await p.goto('about:blank'); await p.clock.setSystemTime(new Date(when)); await p.goto(url); await app.tick(1500); };
        const before = await titles(), others = await keys();
        await check('the first open on a new Monday keeps tasks, history and the weekly review', async () => {
            await openOn('2027-01-17T21:00:00'); assert.deepEqual(await titles(), before);
            await openOn('2027-01-18T09:00:00'); assert.deepEqual(await titles(), before);
            assert.equal(await app.run(() => todos.length), before.length);
            const a = await app.store('analyticsState_v4');
            assert.ok(a.dailyHistory.some(d => d.date === '2027-01-11')); assert.equal(a.weeklyReview.workedWell, 'Went well');
            assert.equal((await app.store('study_ledger_meta_v1')).week, '2027-01-18');
            assert.deepEqual(await keys(), others);
        });
        await check('the week total starts again from the ledger', async () => {
            assert.equal(await app.run(() => allocation.SKYTEST.studied), 0);
            assert.deepEqual((await app.store('analyticsState_v4')).currentWeekSessions, []);
        });
        await check('weeks away, a new month and a new year keep them too', async () => {
            for (const when of ['2027-02-01T08:00:00', '2027-03-29T08:00:00', '2028-01-03T08:00:00']) { await openOn(when); assert.deepEqual(await titles(), before, when); }
        });
        await check('an app left open over Monday keeps them through the next open', async () => {
            await app.seed(); await p.clock.setSystemTime(new Date('2027-01-17T23:58:00')); await p.clock.runFor(5 * 60000);
            await app.run(() => document.dispatchEvent(new Event('visibilitychange'))); await app.tick(500);
            assert.equal((await app.store('study_ledger_meta_v1')).week, '2027-01-18');
            assert.deepEqual(await titles(), before); await app.reload(); assert.deepEqual(await titles(), before);
        });
        finish(app);
    } finally { await browser.close(); }
})();
