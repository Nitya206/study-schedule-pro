// Backlog checks for Today, second round: buffer names, the Plan badge, the running session, focus and sizes.
// SHOTS=<folder> saves screenshots.
const { assert, chromium, start, suite, task, block, session, data } = require('./bl-fixture.cjs');
const shots = process.env.SHOTS, F = '[data-feature="F01"] ';
const week = (over = {}) => ({ currentDay: 'wednesday', slotsByDay: { ...Object.fromEntries(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(d => [d, []])), ...over } });

(async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    let app, phone;
    try {
        app = await start(browser, { theme: process.env.THEME || 'dark' });
        const flat = s => s.replace(/\s+/g, ' ').trim(), of = async (a, s) => flat(await a.page.locator(F + s).first().innerText());
        const { page, run } = app, text = s => of(app, s), plan = () => text('.f01-plan');
        const seed = async (extra = {}, now = '2027-01-13T10:00:00', a = app) => { await a.page.clock.setSystemTime(new Date(now)); await a.seed(extra); await a.view('today'); };
        const enter = async (s, a = app) => { await a.page.locator(s).first().focus(); await a.press('Enter'); await a.tick(); };
        const on = selector => run(s => !!document.activeElement.closest(s), selector);

        await check('BL-D24 a buffer used as break keeps that name in Next and in Starts soon', async () => {
            await seed({}, '2027-01-13T11:55:00'); assert.match(await plan(), /Next Buffer at 12:00/);
            await run(() => Study.planner.change('2027-01-13', 'w4', { buffer: 'break' })); await app.tick(); assert.match(await plan(), /Next Break \(buffer\) at 12:00/); assert.match(await text('[data-f01="hero"]'), /Starts soon Break \(buffer\)/);
            await app.reload(); await app.view('today'); assert.match(await text('[data-f01="hero"]'), /Starts soon Break \(buffer\)/); await run(() => Study.planner.change('2027-01-13', 'w4', { buffer: 'study' })); await app.tick(); assert.match(await plan(), /Next Study \(buffer\) at 12:00/);
        });
        await check('BL-P7 the Plan button and Up next say in words what the badge counts', async () => {
            await seed(); const name = () => page.locator('#v8Nav [data-tab=plan]').getAttribute('aria-label'), n = +await page.locator('#v8NavBadgeTodos').textContent();
            assert.equal(await name(), 'Plan, ' + n + ' urgent tasks: high priority, or due by today'); assert.match(await text('[data-f01="queue-foot"]'), new RegExp('Plan counts ' + n + ' urgent tasks: high priority, or due by today'));
            assert.match(await page.locator('#v8Nav [data-tab=review]').getAttribute('aria-label'), /^Review, \d+ flashcards? due$/);
            await enter(F + '[data-do="go:urgent"]'); await app.tick(700); assert.equal(await run(() => document.body.dataset.activeSub), 'todos'); const rows = await page.locator('[data-feature="F03"]').innerText(); assert.ok(rows.includes('Due today sheet') && rows.includes('Overdue lab file') && !rows.includes('Return library book'));
            await seed({ todosState_v4: { todos: [task(1, 'Undated reading')] }, studypro_v7_deadlines: [] }); assert.equal(await name(), 'Plan'); assert.doesNotMatch(await text('[data-f01="queue"]'), /urgent/);
        });
        await check('BL-D27 the plan and the goal give the same time done, with the running session apart', async () => {
            await seed(); await enter(F + '[data-do="start"]'); await app.tick(20 * 60e3); const g = await text('.f01-goal .fx-dial'); assert.match(g, /42m/); assert.match(await plan(), /42 min done, 20 min in this session/);
        });
        await check('BL-D27 after midnight only the part of the session since then counts for today', async () => {
            await seed({ scheduleState_v4: week() }, '2027-01-13T23:40:00'); await run(() => Study.session.start({ subjectId: 's-skytest', minutes: 90 })); await app.tick(50 * 60e3); assert.match(await plan(), /0 min done, 30 min in this session/); assert.match(await text('.f01-goal .fx-dial'), /^0m/);
            await run(() => Study.session.finish()); await app.tick(600); assert.match(await plan(), /30 min done$/); assert.match(await text('.f01-goal .fx-dial'), /^30m/);
        });
        await check('BL-D23 a day without blocks says so, and a day whose blocks are over says no more', async () => {
            await seed({ scheduleState_v4: week() }); assert.match(await plan(), /No blocks today/); await seed({ scheduleState_v4: week({ wednesday: [block('w1', '08:00-09:00', 'SKYTEST', 'study')] }) }); assert.match(await plan(), /No more blocks today/);
        });

        // ---------- Focus ----------
        await check('BL-D33 Start, Quick 25 and Free study hand the focus to the running timer', async () => {
            for (const [name, how] of [['start', 'key'], ['quick', 'key'], ['free', 'key'], ['start', 'mouse']]) { await seed(); if (how === 'key') await enter(F + `[data-do="${name}"]`); else { await page.locator(F + `[data-do="${name}"]`).first().click(); await app.tick(); } assert.match(await app.focus(), /Pause/, name + ' ' + how); }
        });
        await check('BL-D33 End at, Finish and Close keep the focus in the session box', async () => {
            await seed(); await enter(F + '[data-do="start"]'); await app.tick(61 * 60e3); assert.match(await app.focus(), /End at 11:00/); await app.press('Enter'); await app.tick(600); assert.ok(await on('.f01-hero'), await app.focus()); assert.match(await app.focus(), /1 star/);
            await enter(F + '[data-f04-do="dismiss"]'); await app.tick(); assert.ok(await on('.f01-hero .f01-go'), await app.focus());
        });
        await check('BL-D33 the goal, streak, sessions and order popovers give the focus back on Escape and Tab', async () => {
            await seed(); for (const [s, keys] of [['.f01-goal [data-do="goal"]', ['Escape']], ['[data-do="streak"]', ['Escape']], ['[data-do="streak"]', ['Tab']], ['.f01-goal [data-do="sessions"]', ['Escape']], ['.f01-goal [data-do="sessions"]', ['Shift+Tab']], ['[data-do="why"]', ['Escape']], ['[data-do="why"]', Array(5).fill('Tab')]]) { await enter(F + s); assert.ok(await on('.st-popover'), s); await app.press(...keys); assert.ok(await on(F + s), s + ' ' + keys[0] + ': ' + await app.focus()); }
            await enter(F + '[data-do="streak"]'); await page.locator('.f01-min input').fill('40'); await app.press('Tab'); assert.ok(await on(F + '[data-do="streak"]')); assert.match(await text('.f01-goal'), /days from 40 min/); await app.undo();
        });
        await check('BL-D33 links to other views and Escape in quick capture never leave the focus on the page body', async () => {
            for (const s of ['[data-open="feature:schedule"]', '[data-open="feature:analytics"]', '.f01-fact[data-open^="exam:"]', '.f01-fact[data-open^="course:"]', '.f01-plan .f01-link', '.f01-share[data-open]', '[data-do="go:behind"]', '[data-do="target"]']) { await app.view('today'); await enter(F + s); await app.tick(700); assert.ok(await run(() => document.activeElement !== document.body), s); }
            await app.view('today'); await page.locator('#v8CaptureInput').focus(); await app.press('Escape'); await app.tick(); assert.ok(await run(() => document.activeElement !== document.body));
        });
        await check('BL-D6 Done and then Undo on a row leaves the task open and on Today', async () => {
            await seed(); const row = F + '.f01-row[data-id="task:2"] '; await enter(row + '[data-do="done"]'); assert.equal((await app.store('todosState_v4')).todos.find(t => t.id === 2).completed, true); assert.match(await app.focus(), /Undo done/);
            await app.press('Enter'); await app.tick(); const t = (await app.store('todosState_v4')).todos.find(t => t.id === 2); assert.equal(t.completed, false); assert.ok(!t.notDone); await app.reload(); await app.view('today'); assert.equal(await page.locator(row).count(), 1);
        });

        // ---------- Capture and sizes ----------
        await check('BL-D10 a plain high is offered as a priority in the preview, and one press takes it', async () => {
            await seed(); const say = async v => { await page.locator('#v8CaptureInput').focus(); await run(v => { const i = document.getElementById('v8CaptureInput'); i.value = v; i.dispatchEvent(new Event('input')); }, v); await app.tick(); }, box = page.locator('#v8CapturePreview');
            await say('todo: Revise MTH401 due fri high'); assert.match(flat(await box.innerText()), /Medium priority.*High priority\?/); if (shots) await page.screenshot({ path: shots + '/offer.png' }); await box.getByRole('button', { name: 'High priority?' }).click(); await app.tick();
            assert.equal(await page.locator('#v8CaptureInput').inputValue(), 'todo: Revise MTH401 due fri !high'); assert.match(flat(await box.innerText()), /Read as MTH401 · Fri, Jan 15 · High$/); assert.match(await app.focus(), /^v8CaptureInput/);
            await app.press('Enter'); await app.tick(600); assert.match((await app.store('todosState_v4')).todos.find(t => t.task === 'Revise').priority, /high/i); await say('todo: Climb the highest wall'); assert.equal(await box.getByRole('button').count(), 0); await say('');
        });
        const wide = { study_subjects_v1: data().study_subjects_v1.map((x, i) => ({ ...x, weeklyHours: [17.5, 7.5, 0][i] })), study_sessions_v1: [session('q1', 'SKYTEST', '2027-01-11', '08:00', 695), session('q2', 'MTH401', '2027-01-12', '08:00', 95)] };
        const lines = a => a.run(() => [...document.querySelectorAll('.f01-share .fx-num')].map(e => { const r = document.createRange(); r.selectNodeContents(e); return [r.getClientRects().length, e.scrollWidth <= e.clientWidth]; }));
        await check('BL-D30 "1h 35m / 7h 30m" stays on one line, and the goal number follows the text size', async () => {
            const size = () => page.locator(F + '.f01-goal .fx-dial strong').evaluate(e => parseFloat(getComputedStyle(e).fontSize));
            await seed(wide); assert.match(await text('[data-f01="trends"]'), /11h 35m \/ 17h 30m/); assert.deepEqual(await lines(app), [[1, true], [1, true]]); const medium = await size();
            await seed({ ...wide, settings_v4: { ...data().settings_v4, fontSize: 'large' } }); assert.deepEqual(await lines(app), [[1, true], [1, true]]); assert.ok(await size() > medium * 1.1, medium + ' ' + await size());
        });
        await check('BL-D33 at 390 px quick capture has a name and every name in Up next is a 44 px target', async () => {
            phone = await start(browser, { width: 390 }); await seed(wide, undefined, phone); assert.equal(await phone.page.getByRole('textbox', { name: 'Quick capture' }).count(), 1); assert.deepEqual(await lines(phone), [[1, true], [1, true]]);
            const small = await phone.run(() => [...document.querySelectorAll('[data-feature="F01"] button')].filter(e => e.getClientRects().length && e.getBoundingClientRect().height < 43.5).map(e => e.className + ' ' + e.textContent.trim() + ' ' + e.getBoundingClientRect().height)); assert.deepEqual(small, []);
            const hit = await phone.run(() => { const e = document.querySelector('.f01-row button.title'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.top + 2, r.bottom - 2].every(y => document.elementFromPoint(r.left + 10, y) === e); }); assert.ok(hit); assert.ok(await phone.run(() => document.documentElement.scrollWidth <= innerWidth));
        });
        finish(...[app, phone].filter(Boolean));
    } finally { await browser.close(); }
})();
