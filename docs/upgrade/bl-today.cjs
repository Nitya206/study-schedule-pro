// Backlog checks for Today: running blocks, the plan, counts, targets and the badge. The second part is bl-today2.cjs.
// SHOTS=<folder> saves screenshots.
const { assert, chromium, start, suite, task, block, session, data } = require('./bl-fixture.cjs');
const shots = process.env.SHOTS, F = '[data-feature="F01"] ';
const week = (over = {}) => ({ currentDay: 'wednesday', slotsByDay: { ...Object.fromEntries(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(d => [d, []])), ...over } });
const overnight = (type, name = 'MTH401', more = {}) => ({ scheduleState_v4: week({ tuesday: [block('u1', '22:30-01:00', name, type, { overnight: true, ...more })] }) });

(async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    let app;
    try {
        app = await start(browser, { theme: process.env.THEME || 'dark' });
        const { page, run } = app, flat = s => s.replace(/\s+/g, ' ').trim();
        const text = async s => flat(await page.locator(F + s).first().innerText());
        const plan = () => text('.f01-plan'), hero = () => text('[data-f01="hero"]'), queue = () => text('[data-f01="queue"]');
        const seed = async (extra = {}, now = '2027-01-13T10:00:00') => { await page.clock.setSystemTime(new Date(now)); await app.seed(extra); await app.view('today'); };
        const shot = async (name, full = true) => shots && page.screenshot({ path: `${shots}/${name}.png`, fullPage: full });

        // ---------- Running blocks ----------
        await check('BL-INV8 an overnight study block shows in the plan and the hero after midnight', async () => {
            await seed(overnight('study'), '2027-01-13T00:30:00');
            const p = await plan(); assert.doesNotMatch(p, /Nothing scheduled|No more blocks/); assert.match(p, /MTH401 until 01:00, started yesterday/); assert.match(p, /22:30-01:00 MTH401 Study, started yesterday/);
            const h = await hero(); assert.match(h, /Scheduled now MTH401/); assert.match(h, /30 min/); assert.match(h, /started yesterday/); await shot('overnight');
        });
        await check('BL-INV8 the timeline draws the part after midnight from the left edge', async () => {
            const box = await page.locator(F + '.f01-line .study').first().evaluate(e => [e.style.left, parseFloat(e.style.width)]); assert.equal(parseFloat(box[0]), 0); assert.ok(box[1] > 3 && box[1] < 6, String(box));
            await page.locator(F + '.f01-plan .f01-link').first().click(); await app.tick(700); assert.equal(await run(() => document.body.dataset.activeSub), 'schedule');
        });
        await check('BL-INV8 an overnight class and an overnight break are named too', async () => {
            await seed(overnight('class', 'SKYTEST', { classType: 'L' }), '2027-01-13T00:30:00'); assert.match(await plan(), /SKYTEST class until 01:00, started yesterday/); assert.match(await hero(), /SKYTEST class is scheduled until 01:00, started yesterday/);
            await seed(overnight('break', 'Late rest'), '2027-01-13T00:30:00'); assert.match(await plan(), /Late rest \(break\) until 01:00, started yesterday/); assert.match(await hero(), /Late rest \(break\) is scheduled until 01:00/); assert.equal(await page.locator(F + '[data-do="use"]').count(), 0);
        });
        await check('BL-INV8 the block ends at 01:00, stays listed, and a day with nothing still says so', async () => {
            await seed(overnight('study'), '2027-01-13T01:00:00'); assert.match(await plan(), /No more blocks today/); assert.doesNotMatch(await hero(), /Scheduled now/); assert.equal(await page.locator(F + '.f01-block').count(), 1);
            await seed({ scheduleState_v4: week(), study_sessions_v1: [] }); assert.match(await plan(), /Nothing scheduled today/);
        });
        await check('BL-D23 two running blocks are both named in the plan, the hero and the queue', async () => {
            await seed({}, '2027-01-13T10:45:00'); assert.match(await plan(), /SKYTEST and MTH401 until 11:00, they overlap/);
            const h = await hero(); assert.match(h, /Scheduled now SKYTEST/); assert.match(h, /MTH401 is also scheduled until 11:30, they overlap/);
            assert.match(await queue(), /MTH401 Planned until 11:30, overlaps SKYTEST/); assert.match(await queue(), /1 class to mark|SKYTEST Class at 09:00/); await shot('overlap');
        });
        await check('BL-D23 Use swaps to the other running block, keeps focus, and survives a reload', async () => {
            await page.locator(F + '[data-do="use"]').click(); await app.tick(); assert.match(await hero(), /MTH401/); assert.equal(await page.locator('#f01-title').innerText(), 'MTH401'); assert.match(await hero(), /SKYTEST is also scheduled until 11:00/);
            assert.ok(await run(() => !!document.activeElement.closest('[data-f01="main"]'))); await app.reload(); assert.equal(await page.locator('#f01-title').innerText(), 'MTH401');
            await seed({ study_today_v1: { date: '2027-01-13', pick: { kind: 'subject', id: 's-phy110' }, notNow: [], pins: [] } }, '2027-01-13T10:45:00');
            assert.match(await hero(), /SKYTEST and MTH401 are scheduled until 11:00, they overlap/); await page.getByRole('button', { name: 'Use MTH401' }).click(); await app.tick(); assert.equal(await page.locator('#f01-title').innerText(), 'MTH401');
        });
        await check('BL-D23 the overlap ends on the minute', async () => { await seed({}, '2027-01-13T11:00:00'); assert.match(await plan(), /MTH401 until 11:30/); assert.doesNotMatch(await plan(), /they overlap/); });
        await check('BL-D23 planned study names the part that overlaps', async () => {
            // 01:00-02:00, 10:00-11:00, 10:30-11:30 and 23:00-01:00 add up to 5 h.
            assert.match(await plan(), /5 h of study planned \(30 min overlap counted twice\)/); assert.match(await page.locator(F + '.f01-line').getAttribute('aria-label'), /30 min overlap/);
            assert.match(await text('.f01-block:has-text("10:30")'), /Study, overlaps/);
            await seed(overnight('study')); assert.doesNotMatch(await plan(), /overlap/);
        });
        await check('BL-P5 a buffer shows how it is used, its new end, and its first range', async () => {
            await seed(); await run(() => Study.planner.change('2027-01-13', 'w4', { buffer: 'break' })); await app.tick(); assert.match(await plan(), /12:00-12:30 Buffer Break \(buffer\)/);
            await run(() => Study.planner.change('2027-01-13', 'w4', { shift: '12:00-12:35' })); await app.tick(); assert.match(await plan(), /12:00-12:35 Buffer Break \(buffer\), was 12:00-12:30/);
            await app.reload(); await app.view('today'); assert.match(await plan(), /Break \(buffer\), was/);
            await seed({}, '2027-01-13T12:10:00'); await run(() => Study.planner.change('2027-01-13', 'w4', { buffer: 'break' })); await app.tick(); assert.match(await plan(), /Break \(buffer\) until 12:30/);
            await app.undo(); assert.doesNotMatch(await plan(), /Break \(buffer\)/);
        });

        // ---------- Counts and targets ----------
        const split = [session('g1', 'SKYTEST', '2027-01-13', '08:00', 20, { groupId: 'r1' }), session('g2', 'MTH401', '2027-01-13', '08:20', 20, { groupId: 'r1' }), session('g3', 'PHY110', '2027-01-12', '09:00', 25)];
        await check('BL-D27 the card, the bar and the list count one switched run as 1 session', async () => {
            await seed({ study_sessions_v1: split }); assert.match(await text('.f01-goal'), /1 session/); assert.match(await page.locator(F + '.f01-day[data-date="2027-01-13"]').getAttribute('aria-label'), /1 session$/);
            await page.locator(F + '.f01-day[data-date="2027-01-13"]').click(); await app.tick(); assert.match(flat(await page.locator('.st-popover').innerText()), /40m in 1 session/); await app.press('Escape');
            assert.equal(await run(() => Study.sessions.count({ from: localDate(), to: localDate() })), 1);
        });
        await check('BL-INV6 time without a target shows, with no bar and a way to set one', async () => {
            const row = page.locator(F + '.f01-share.none'); assert.match(flat(await row.innerText()), /PHY110 25m, no target set Set target/); assert.equal(await row.locator('.fx-meter').count(), 0); assert.doesNotMatch(await text('[data-f01="trends"]'), /%/); await shot('targets');
            await row.getByRole('button', { name: 'Set a weekly target for PHY110' }).focus(); await app.press('Enter'); await app.tick(700); assert.equal(await run(() => document.body.dataset.activeSub), 'settings');
            assert.ok(await run(() => document.activeElement !== document.body));
        });
        await check('BL-INV6 a subject without a target or time stays out, and one with a target keeps its bar', async () => {
            await seed(); assert.equal(await page.locator(F + '.f01-share.none').count(), 0); assert.equal(await page.locator(F + '.f01-share .fx-meter').count(), 2);
            const subjects = Array.from({ length: 9 }, (_, i) => ({ id: 's-cse20' + i, code: 'CSE20' + i, weeklyHours: i < 7 ? 4 : 0 }));
            await seed({ study_subjects_v1: subjects, study_sessions_v1: [session('q', 'CSE208', '2027-01-12', '09:00', 25)] }); assert.match(await text('[data-f01="trends"]'), /CSE208 25m, no target set/); assert.equal(await page.locator(F + '.f01-share').count(), 6); assert.match(await text('[data-f01="trends"]'), /2 more in Analytics/);
        });
        await check('BL-D28 the goal card says which goal it is and opens the weekly target', async () => {
            await seed(); const g = await text('.f01-goal'); assert.match(g, /Daily goal Wednesday’s hours\. Your streak uses it/); assert.match(g, /of your 11h weekly target/); await shot('goal', false);
            await page.getByRole('button', { name: 'Change the weekly target, 11h' }).click(); await app.tick(900); assert.equal(await run(() => document.body.dataset.activeSub), 'settings');
            assert.ok(await run(() => { const r = document.querySelector('#f11-weeklyTarget,#f11-weeklyGoal')?.closest('[id],section,li,div').getBoundingClientRect(); return r && r.top < innerHeight && r.bottom > 0; }));
        });
        await check('BL-D28 without targets the card offers to set one', async () => {
            await seed({ study_subjects_v1: [{ id: 's-phy110', code: 'PHY110', weeklyHours: 0 }], settings_v4: { ...data().settings_v4, weeklyTargetMode: 'sum' } }); assert.match(await text('.f01-goal'), /this week, no weekly target/); assert.equal(await page.locator(F + '.f01-goal [data-do="target"]').innerText(), 'Set weekly target');
        });

        // ---------- Due tasks and the badge ----------
        const many = [1, 2, 3, 4, 5].map(i => task(i, 'Sheet ' + i, { dueDate: '2027-01-13' }));
        await check('BL-P7 "3 more due today" opens a list with those tasks, from every list', async () => {
            await seed({ todosState_v4: { todos: [...many, task(6, 'Old one', { dueDate: '2027-01-12', kind: 'other', subject: 'Other', subjectId: null }), task(7, 'Call home', { dueDate: '2027-01-13', kind: 'other', subject: 'Other', subjectId: null }), task(8, 'No date')] }, scheduleState_v4: week() });
            const foot = await text('[data-f01="queue-foot"]'), n = +/(\d+) more due today/.exec(foot)[1], shown = await page.locator(F + '[data-f01="hero"], ' + F + '.f01-row').allInnerTexts();
            const hidden = ['Sheet 1', 'Sheet 2', 'Sheet 3', 'Sheet 4', 'Sheet 5', 'Call home'].filter(x => !shown.some(s => s.includes(x))); assert.equal(hidden.length, n, foot + ' / ' + hidden);
            await page.locator(F + '[data-do="go:duetoday"]').click(); await app.tick(700);
            const tasks = await page.locator('[data-feature="F03"]').innerText(); for (const x of hidden) assert.ok(tasks.includes(x), x + ' is missing');
        });
        await check('BL-P7 overdue and pinned tasks are counted apart from today', async () => {
            await seed({ todosState_v4: { todos: [...many.slice(0, 3).map(t => ({ ...t, dueDate: '2027-01-11' })), task(9, 'Pinned plain', { pinned: true, createdAt: '2027-01-13T08:00:00.000Z' }), many[3], many[4]] }, scheduleState_v4: week() });
            const foot = await text('[data-f01="queue-foot"]'), total = [...foot.matchAll(/(\d+) more (?:overdue|due today|pinned)/g)].reduce((n, m) => n + +m[1], 0), rows = await run(() => document.querySelectorAll('.f01-row[data-id^="task:"]').length + (/^Sheet|^Pinned/.test(document.querySelector('#f01-title').innerText) ? 1 : 0)); assert.equal(total + rows, 6, foot);
        });
        await check('BL-P7 the Plan badge says what it counts and follows a new task at once', async () => {
            await seed(); const badge = page.locator('#v8NavBadgeTodos'), n = +await badge.textContent(); assert.equal(await badge.getAttribute('aria-label'), n + ' urgent tasks: high priority, or due by today'); assert.equal(await badge.getAttribute('role'), 'img');
            await run(() => window.createTasks({ task: 'Right now', subjects: ['SKYTEST'], priority: 'high' })); await app.tick(); assert.equal(+await badge.textContent(), n + 1); await app.undo(); assert.equal(+await badge.textContent(), n);
            assert.match(await page.locator('#v8NavBadgeReview').getAttribute('aria-label'), /^\d+ flashcards? due$/);
        });

        finish(app);
    } finally { await browser.close(); }
})();
