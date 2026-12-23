// Backlog checks for Logs, part 3: the faults that the review of the joined build found.
const { assert, chromium, start, suite, session, at, data } = require('./bl-fixture.cjs');
const WEEK = '2027-01-11', FILE = 'study_week_reviews_v1';
const cycle = (id, date, time, more = {}) => ({ id, date, timestamp: at(date, time), subject: 'SKYTEST', duration: 1800, completed: true, ...more });

(async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    try {
        const app = await start(browser), { page, run, store } = app;
        const host = page.locator('[data-feature=F10]'), panel = host.locator('[data-review]'), sheet = page.locator('dialog[open]');
        const button = (box, name) => box.getByRole('button', { name, exact: true });
        const answer = name => panel.locator('[name=' + name + ']');
        const row = async () => (await store(FILE) || []).find(r => r.id === WEEK);
        const lines = async box => (await box.innerText()).replace(/\s+/g, ' ');
        const active = () => run(() => { const e = document.activeElement; return e.name || e.dataset.act || e.dataset.switch || e.tagName; });
        const redraw = async () => { await run(() => window.renderSessionLog()); await app.tick(50); };
        await app.view('logs');

        await check('BL-R2.1 Not now hides a target suggestion for today, by keyboard, and undoes', async () => {
            const box = host.locator('.f10-proposal', { hasText: 'MTH401' }), errors = app.errors.length;
            assert.equal(await box.count(), 1);
            await button(box, 'Not now for MTH401').focus(); await app.press('Enter');
            assert.equal(app.errors.length, errors, 'no page error');
            assert.equal(await box.count(), 0);
            assert.match((await app.toast()).at(-1), /MTH401 target suggestion hidden for today/);
            assert.ok(['workedWell', 'accept'].includes(await active()), await active());
            await app.undo(); assert.equal(await box.count(), 1);
            await button(box, 'Not now for MTH401').click(); await app.reload(); await app.view('logs');
            assert.equal(await box.count(), 0, 'it stays hidden after a reload');
            await page.clock.setSystemTime(new Date('2027-01-14T10:00:00')); await app.reload(); await app.view('logs');
            assert.equal(await box.count(), 1, 'it returns the next day');
            await page.clock.setSystemTime(new Date('2027-01-13T10:00:00'));
        });
        await check('BL-R2.1 Accept sets the target and keeps focus in the review', async () => {
            await app.seed(); await app.view('logs');
            await button(host, 'Accept MTH401 target').focus(); await app.press('Enter');
            assert.equal((await store('study_week_targets_v1'))['2027-01-18']['s-mth401'], 6);
            assert.ok(['workedWell', 'accept'].includes(await active()), await active());
            await app.undo(); assert.equal(await button(host, 'Accept MTH401 target').count(), 1);
        });

        await check('BL-R2.2 the three answers of a weekly review stay apart, with pauses and a reload', async () => {
            await app.seed(); await app.view('logs');
            const want = { workedWell: 'Early mornings', improve: 'Fewer tabs', focus: 'Graphs' };
            for (const [name, text] of Object.entries(want)) {
                await answer(name).click(); await page.keyboard.type(text.slice(0, 4)); await app.tick(1200);
                await redraw(); assert.equal(await active(), name);
                await page.keyboard.type(text.slice(4)); await app.tick(1200);
            }
            const shown = async () => Object.fromEntries(await Promise.all(Object.keys(want).map(async k => [k, await answer(k).inputValue()])));
            assert.deepEqual(await shown(), want); assert.deepEqual((await row()).answers, want);
            await app.reload(); await app.view('logs');
            assert.deepEqual(await shown(), want);
            await answer('improve').click(); await page.keyboard.press('End'); await page.keyboard.type(' open'); await app.tick(1200);
            assert.deepEqual(await shown(), { ...want, improve: 'Fewer tabs open' });
        });
        await check('BL-R2.3 a review draft stays a draft after a reload, and Save stores the totals', async () => {
            await app.reload(); await app.view('logs');
            assert.equal((await row()).facts, null);
            assert.match(await panel.innerText(), /Not saved yet/); assert.doesNotMatch(await panel.innerText(), /· saved/);
            await button(panel, 'Save review').click(); await app.tick(50);
            const r = await row();
            assert.equal(r.facts.totalSec, await run(() => Study.sessions.total({ from: '2027-01-11', to: '2027-01-17' })));
            assert.ok(r.facts.subjects.length && r.savedAt > 0); assert.equal(r.versions.length, 1);
        });
        await check('BL-R2.3 undoing Save gives the draft back, also after a reload', async () => {
            await app.undo();
            for (const again of [false, true]) {
                if (again) { await app.reload(); await app.view('logs'); }
                assert.equal((await row()).facts, null);
                assert.equal(await button(panel, 'Save review').count(), 1);
                assert.match(await panel.innerText(), /Not saved yet/);
                assert.equal(await answer('workedWell').inputValue(), 'Early mornings');
            }
            await host.locator('.f10-timeline [data-kind=reviews]').click();
            assert.match(await lines(host.locator('.f10-days')), /Weekly review.*Draft/);
        });
        await check('BL-R2.3 a stored draft with empty totals is a draft too, and keeps earlier versions', async () => {
            await app.seed({ [FILE]: [{ id: WEEK, from: WEEK, to: '2027-01-17', facts: {}, answers: { workedWell: 'Labs', improve: '', focus: '' }, savedAt: 0, versions: [{ at: at('2027-01-12', '09:00'), answers: { workedWell: 'Lab' } }] }] });
            await app.view('logs');
            assert.match(await panel.innerText(), /Not saved yet/); assert.doesNotMatch(await panel.innerText(), /totals are missing/);
            assert.equal(await host.locator('details[data-key="w-' + WEEK + '"]').count(), 0, 'a draft is not a past review');
            await answer('focus').fill('Sleep'); await app.tick(1200);
            assert.equal((await row()).versions.length, 1);
            await button(panel, 'Save review').click(); await app.tick(50);
            const r = await row();
            assert.ok(r.facts.totalSec > 0 && r.savedAt > 0); assert.deepEqual(r.versions.map(v => v.answers.workedWell), ['Lab', 'Labs']);
        });

        await check('BL-R2.4 cycles leave the timer stats with their session and come back on undo', async () => {
            await app.seed({ lobdellSessions_v1: [cycle('old', '2026-12-01', '10:00'), cycle('s2', '2027-01-12', '19:50'), cycle('s3', '2027-01-13', '08:42', { rating: 4 }), cycle('s5', '2027-01-12', '21:02', { completed: false })] });
            await app.view('logs');
            const stats = host.locator('details[data-key=stats]'); await stats.locator('summary').click();
            assert.match(await lines(stats), /3 in all, 1 today, 2 in the last 7 days, average rating 4\.0/);
            await run(() => Study.sessions.remove('s3')); await app.tick(100);
            assert.match(await lines(stats), /2 in all, 0 today, 1 in the last 7 days, average rating none/);
            await app.undo(); assert.match(await lines(stats), /3 in all, 1 today/);
        });
        await check('BL-R2.5 the daily review and the timeline give one total for a day', async () => {
            await app.seed({ study_sessions_v1: [session('a', 'SKYTEST', '2027-01-12', '18:00', 90)], analyticsState_v4: { currentWeekSessions: [], dailyHistory: [{ date: '2027-01-12', hours: 2.5 }, { date: '2027-01-09', hours: 2 }], weeklyReview: {} },
                dailyReviews_v1: [{ id: 'd1', date: '2027-01-12', wentWell: 'Labs', toImprove: '' }, { id: 'd2', date: '2027-01-09', wentWell: 'Notes', toImprove: '' }] });
            await app.view('logs');
            const day = text => host.locator('.f10-day', { has: page.locator('h4', { hasText: text }) }), facts = sheet.locator('.f10-facts');
            assert.match(await lines(day('Jan 12').locator('header')), /1h 30m in 1 session/);
            await button(day('Jan 12'), 'Edit daily review').click();
            assert.match(await lines(facts), /1h 30m studied in 1 session/); await app.press('Escape');
            assert.match(await lines(day('Jan 9').locator('header')), /2h · day total only/);
            await button(day('Jan 9'), 'Edit daily review').click();
            assert.match(await lines(facts), /2h studied \(day total only\)/); await app.press('Escape');
        });

        await check('BL-R2.6 many removed sessions do not slow the page, and their timer copies stay out', async () => {
            const from = at('2026-10-01', '08:00'), n = 300, iso = ms => new Date(ms).toISOString();
            const rows = Array.from({ length: 1200 }, (_, i) => session('r' + i, 'SKYTEST', '2026-10-01', '08:00', 25 + i % 3, { start: from + i * 72e5, createdAt: from + i * 72e5 + 16e5, ...(i < n && { removed: from + i * 72e5 + 2e6 }) }));
            const copies = rows.map(s => ({ subject: s.subject, task: 'Focus session', duration: s.durationSec, timestamp: iso(s.start + s.durationSec * 1000) }));
            await app.seed({ study_sessions_v1: rows, timerHistory_v1: copies });
            await app.view('logs');
            assert.equal((await lines(host.locator('details[data-key=timers] > summary'))).match(/\d+/)[0], String(rows.length - n));
            // The page clock is fixed, so the time is taken outside the page. The best of three leaves out a busy computer.
            const cost = async () => { let best = 1e9; for (let i = 0; i < 3; i++) { const t = Date.now(); await redraw(); best = Math.min(best, Date.now() - t); } return best; };
            const full = await cost();
            await run(() => { Study.write('timerHistory_v1', []); window.timerHistory = []; }); await app.tick(50);
            const bare = await cost();
            console.log('  one draw takes', full, 'ms, and', bare, 'ms without a timer history');
            assert.ok(full < bare * 2 + 150, full + ' ms against ' + bare + ' ms');
        });

        await check('BL-R2.8 Choose checks keeps focus through a switch, and Escape returns to its button', async () => {
            await app.seed(); await app.view('logs');
            const choose = button(host, 'Choose checks'), pop = page.locator('.st-popover');
            await choose.focus(); await app.press('Enter', 'Tab', 'Space');
            assert.equal(await run(() => settings.logChecks.overlap), false);
            assert.equal(await active(), 'overlap'); assert.equal(await pop.count(), 1);
            await app.press('Escape', 'Shift');
            assert.equal(await pop.count(), 0); assert.equal(await active(), 'choose-checks');
            await app.press('Enter'); assert.equal(await pop.count(), 1, 'the button still works');
            // Without any check left the panel goes away, and focus goes to the same switches under Records.
            await app.press('Space', 'Escape'); await app.tick(400);
            assert.equal(await choose.count(), 0);
            assert.equal(await run(() => document.activeElement.textContent), 'Record checks');
            await app.press('Enter', 'Tab', 'Space'); assert.equal(await choose.count(), 1);
        });
        await check('BL-R2.9 the weekly review leads to Analytics and to the report of its week', async () => {
            await app.seed(); await app.view('logs');
            await button(panel, 'Weekly report').focus(); await app.press('Enter'); await app.tick(300);
            assert.match(await lines(sheet), /Study report, .*11.* to .*17/); await app.press('Escape');
            await app.view('logs'); await button(panel, 'Last week').click(); await app.tick(50);
            assert.equal(await button(panel, 'Charts in Analytics').count(), 0, 'Analytics shows this week');
            await button(panel, 'Weekly report').click(); await app.tick(300);
            assert.match(await lines(sheet), /Study report, .*4.* to .*10/); await app.press('Escape');
            await app.view('logs'); await button(panel, 'This week').click(); await button(panel, 'Charts in Analytics').click(); await app.tick(300);
            assert.equal(await run(() => document.body.dataset.activeSub), 'analytics');
        });

        await check('BL-R2.7 at 390 px with Large text every tab holds its label', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            for (const size of ['large', 'medium']) {
                await app.seed({ settings_v4: { ...data().settings_v4, fontSize: size }, fontSize: size === 'medium' ? 'normal' : size }); await app.view('logs');
                const tabs = await run(() => { const g = document.querySelector('.f10-timeline .fx-seg'), box = g.getBoundingClientRect(); return [...g.querySelectorAll('button')].map(b => { const r = b.getBoundingClientRect(), t = document.createRange(); t.selectNodeContents(b); const x = t.getBoundingClientRect(); return { name: b.textContent, fits: x.left >= r.left - .5 && x.right <= r.right + .5, shown: r.left >= box.left - .5 && r.right <= box.right + .5, tall: r.height >= 44 && r.width >= 44, top: Math.round(r.top) }; }); });
                assert.equal(tabs.length, 5);
                for (const t of tabs) assert.ok(t.fits && t.shown && t.tall, size + ' ' + JSON.stringify(t));
                if (size === 'medium') assert.equal(new Set(tabs.map(t => t.top)).size, 1, 'one line at the usual size');
                assert.ok(await run(() => document.documentElement.scrollWidth <= innerWidth));
                if (process.env.SHOT) { await panel.scrollIntoViewIfNeeded(); await page.screenshot({ path: process.env.SHOT + '-' + size + '.png', fullPage: true }); }
            }
            await page.setViewportSize({ width: 1440, height: 960 });
        });
        finish(app);
    } finally { await browser.close(); }
})();
