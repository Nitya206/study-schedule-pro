// Backlog checks for Analytics, part 3: goal links, the streak list, finished blocks, planned time and focus after a removal.
// STUDY_FILE=build.html node bl-insights3.cjs. SHOTS=dir also saves screenshots.
const { assert, chromium, start, suite, data, block } = require('./bl-fixture.cjs');
const hoursOf = text => { const m = /(?:(\d+)h)?\s*(?:(\d+)m)?/.exec(text); return +(m[1] || 0) * 60 + +(m[2] || 0); };
const deadlines = [{ id: 'd1', label: 'Sky report', subject: 'SKYTEST', date: '2027-01-12' }, { id: 'd2', label: 'Maths poster', subject: 'MTH401', date: '2027-01-20' }, { id: 'd3', label: 'Physics file', subject: 'PHY110', date: '2027-01-25' }];

(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    try {
        const app = await start(browser), { page, run, tick } = app;
        apps.push(app);
        const host = page.locator('[data-feature=F09]'), pop = page.locator('.f09-pop');
        const open = async extra => { await app.seed(extra); await app.view('analytics'); };
        const click = async (selector, root = host) => { await root.locator(selector).first().click(); await tick(); };
        const focused = () => run(() => ({ k: document.activeElement.dataset.k, tag: document.activeElement.tagName, sub: document.body.dataset.activeSub }));
        const shot = async name => { if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + name + '.png' }); };

        await open();
        await check('BL-D28 Subject targets opens the hours of the first subject', async () => {
            await click('.f09-kinds [data-f09=subject-targets]');
            assert.deepEqual(await focused(), { k: 'weeklyHours:s-skytest', tag: 'INPUT', sub: 'settings' });
        });
        await check('BL-G7 Daily goal opens the field of today, also from the keyboard', async () => {
            await app.view('analytics');
            await host.locator('.f09-kinds [data-f09=daily-goal]').press('Enter'); await tick();
            assert.deepEqual(await focused(), { k: 'goal:3', tag: 'INPUT', sub: 'settings' });
        });
        await check('BL-G7 Daily goal on a rest day opens the switch of that day', async () => {
            await open({ settings_v4: { ...data().settings_v4, restDays: [3] } });
            assert.match(await host.locator('.f09-kinds [data-f09=daily-goal]').innerText(), /rest day today/);
            await click('.f09-kinds [data-f09=daily-goal]');
            assert.deepEqual(await focused(), { k: 'rest:3', tag: 'BUTTON', sub: 'settings' });
        });
        await check('BL-D28 without a subject, Subject targets opens the weekly target', async () => {
            await open({ study_subjects_v1: [], study_sessions_v1: [{ ...data().study_sessions_v1[0], subject: 'Other', subjectId: null }] });
            await click('.f09-kinds [data-f09=subject-targets]');
            assert.equal((await focused()).sub, 'settings'); assert.notEqual((await focused()).tag, 'BODY');
        });

        // Jan 10 has no session, Jan 11 has 40m and Jan 12 has 52m. The older history holds 4h or more for each.
        const dailyHistory = [{ date: '2027-01-10', hours: 4 }, { date: '2027-01-11', hours: 4.5 }, { date: '2027-01-12', hours: 4 }];
        await open({ analyticsState_v4: { ...data().analyticsState_v4, dailyHistory } });
        const rows = async () => (await pop.locator('.fx-row').allInnerTexts()).map(t => t.replace(/\s+/g, ' '));
        await check('BL-INV1 the streak list shows the hours that the streak counts', async () => {
            const streak = await run(() => Study.streak().current);
            assert.equal(streak, 3);
            await click('[data-f09=streak]');
            const list = await rows(), row = day => list.find(r => r.startsWith(day));
            assert.equal(list.length, 14);
            assert.match(row('Sun, Jan 10'), /4h of 4h · day total only$/);
            assert.match(row('Mon, Jan 11'), /4h 30m of 4h · day total, its sessions add to 40m$/);
            assert.match(row('Wed, Jan 6'), /25m of 4h$/);
            assert.equal(list.filter(r => { const [a, b] = r.replace(/^\w+, \w+ \d+ /, '').split(' of '); return hoursOf(a) >= hoursOf(b); }).length, streak);
            await shot('streak-1440');
            await app.press('Escape'); assert.match(await app.focus(), /Streak/);
        });
        await check('BL-INV1 the streak list says the same after a reload, with a rest day and with a streak minimum', async () => {
            await open({ analyticsState_v4: { ...data().analyticsState_v4, dailyHistory }, settings_v4: { ...data().settings_v4, streakMinMinutes: 30, restDays: [0] } });
            await app.reload(); await app.view('analytics');
            await click('[data-f09=streak]');
            const list = await rows();
            assert.ok(list.some(r => /^Sun, Jan 10 Rest day$/.test(r)), String(list)); assert.ok(list.some(r => /^Mon, Jan 11 4h 30m of 30m · day total/.test(r)), String(list));
            await app.press('Escape');
        });

        await check('BL-D23 planned time still to come matches Schedule while a block runs', async () => {
            await open({ study_subjects_v1: data().study_subjects_v1.map(x => x.code === 'SKYTEST' ? { ...x, weeklyHours: 14 } : x) });
            await page.clock.fastForward(60e3); await tick();
            const mine = /SKYTEST already has ([\dhm ]+?) of study planned/.exec(await host.locator('.f09-catch').innerText());
            await shot('catch-1440');
            assert.ok(mine, await host.locator('.f09-catch').innerText());
            await app.view('schedule');
            const theirs = await run(() => [...document.querySelectorAll('.f02-balance button')].map(b => b.textContent).find(t => t.includes('SKYTEST')));
            assert.equal(/· ([\dhm ]+) planned/.exec(theirs)[1], mine[1]);
            assert.ok([178, 179].includes(hoursOf(mine[1])), mine[1]);
        });

        const followed = () => run(() => { const r = Study.f09.report(), text = Study.f09.text(r).split('\n'), csv = Study.f09.csv(r).split('\n'); return { days: r.days, wed: text.find(l => /^Wed, Jan 13 \|.*(Not yet|of|\|)/.test(l) && !/\d\d:\d\d/.test(l)), fri: csv.find(l => /^"?Fri, Jan 15/.test(l)) }; });
        const slots = data().scheduleState_v4;
        const plan = { ...slots, slotsByDay: { ...slots.slotsByDay, friday: [block('f1', '18:00-19:00', 'MTH401', 'study')] } };
        await open({ scheduleState_v4: plan });
        await check('BL-D27 the report counts blocks that have ended, as the weekly review does', async () => {
            const now = await followed();
            assert.match(now.wed, /\| 0 of 1$/); assert.match(now.fri, /,Not yet$/);
            const total = r => r.days.reduce((n, d) => [n[0] + d.followed, n[1] + d.blocks], [0, 0]).join(' of ');
            const review = async () => { await app.view('logs'); await page.getByRole('button', { name: 'Weekly review' }).first().click(); await tick(); const t = await page.locator('[data-review] .f10-stats').first().innerText(); await app.view('analytics'); return /Planned blocks\s*(\d+ of \d+)/.exec(t)[1]; };
            assert.equal(total(now), await review());
            // At 11:32 two more blocks of Wednesday have ended.
            await page.clock.fastForward(91 * 60e3); await tick();
            const later = await followed();
            assert.match(later.wed, /\| 0 of 3$/); assert.equal(total(later), await review());
        });
        await check('BL-D27 the report preview shows Not yet for a day with only later blocks', async () => {
            await click('[data-f09=export]'); await page.locator('[data-export=preview]').click(); await tick();
            assert.match(await page.locator('dialog[open] tr').filter({ hasText: 'Fri, Jan 15' }).innerText(), /Not yet\s+0\s+Not yet$/);
            await page.locator('dialog[open] tr').filter({ hasText: 'Fri, Jan 15' }).scrollIntoViewIfNeeded(); await shot('report-1440');
            await app.press('Escape');
        });

        await open({ studypro_v7_deadlines: deadlines });
        const remove = name => host.getByRole('button', { name: 'Remove deadline ' + name });
        await check('BL-D29 after Remove, focus goes to the next deadline, then the one before, then Add deadline', async () => {
            await remove('Maths poster').press('Enter'); await tick(700); assert.match(await app.focus(), /^fx-row f09-deadline Physics file/);
            await remove('Physics file').press('Enter'); await tick(700); assert.match(await app.focus(), /^fx-row f09-deadline Sky report/);
            await remove('Sky report').press('Enter'); await tick(700); assert.match(await app.focus(), /Add deadline/);
            // The page scrolls smoothly in real time, so the check waits for it.
            for (let i = 0; ; i++) { if (await run(() => { const r = document.activeElement.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })) break; assert.ok(i < 40, 'the focused button stays out of view'); await page.waitForTimeout(100); }
            await app.undo(); await app.undo(); await app.undo();
            assert.deepEqual(await app.store('studypro_v7_deadlines'), deadlines); assert.equal(await host.locator('.f09-deadline').count(), 3);
        });
        await check('BL-D29 the same holds for a click and when only past deadlines are left', async () => {
            await remove('Sky report').click(); await tick(700); assert.match(await app.focus(), /Maths poster/);
            await open({ studypro_v7_deadlines: [deadlines[0], { id: 'd0', label: 'Old viva', subject: 'PHY110', date: '2026-12-20' }] });
            await remove('Sky report').click(); await tick(700); assert.match(await app.focus(), /Add deadline/);
            assert.equal(await host.locator('[data-f09=past]').innerText(), 'Show 1 past');
        });
        await check('the changed parts fit a phone in both themes', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            await open({ analyticsState_v4: { ...data().analyticsState_v4, dailyHistory } });
            for (const theme of ['light', 'dark']) {
                await run(t => window.chooseMode(t), theme); await tick(900);
                await click('[data-f09=streak]');
                const box = await pop.boundingBox(); assert.ok(box.x >= 0 && box.x + box.width <= 390, JSON.stringify(box));
                await shot('streak-390-' + theme); await app.press('Escape');
                await host.locator('.f09-kinds').scrollIntoViewIfNeeded(); await shot('kinds-390-' + theme);
            }
            assert.ok(await run(() => document.documentElement.scrollWidth <= innerWidth));
        });
        finish(...apps);
    } finally { await browser.close(); }
})();
