// Backlog checks for search, navigation and the capture palette, second round.
const { assert, chromium, start, suite } = require('./bl-fixture.cjs');
(async () => {
    const browser = await chromium.launch(), { check: base, finish } = suite();
    try {
        const app = await start(browser), { page, run, tick, press } = app;
        const find = async text => { await run(q => Study.finder.open(q), text); await tick(250); };
        const rows = text => run(q => Study.finder.rows(q), text);
        const tasks = async () => (await app.store('todosState_v4')).todos.length;
        const sub = () => run(() => document.body.dataset.activeSub);
        const logs = async () => (await app.store('study_sessions_v1')).filter(x => x.source === 'log');
        const offer = async name => { await page.locator('.f12-row.selected .f12-chips button').filter({ hasText: name }).first().click(); await tick(400); };
        const blur = () => run(() => /** @type {any} */(document.activeElement).blur());
        const check = (name, fn) => base(name, async () => { await run(() => { Study.ui.closePopover(); Study.finder.close(); sessionStorage.clear(); document.querySelectorAll('dialog.st-dialog[open] .st-close').forEach(b => b.click()); }); await tick(200); await fn(); });

        await check('BL-D35 the old names of the timer lengths and the break lead to their new place', async () => {
            const n = await tasks();
            for (const q of ['Pomodoro length', 'Break length', 'Focus method']) {
                assert.equal((await rows(q))[0].title, 'Timer lengths', q); await run(() => jump('today')); await find(q); await press('Enter'); await tick(500);
                assert.equal(await sub(), 'settings', q); assert.equal(await tasks(), n, q);
            }
            for (const [q, min] of [['Take a 5 minute break', 5], ['take a 10 min break', 10], ['15 minute break', 15]]) { const r = (await rows(q))[0]; assert.equal(r.title, 'Take a quick break', q); assert.match(r.detail, new RegExp('^' + min + ' min'), q); }
            assert.equal((await rows('take a 90 minute break'))[0].reading, 'task'); assert.equal((await rows('take a 5 minute break with mum'))[0].reading, 'task');
            await find('Take a 5 minute break'); await press('Enter'); await tick(500); assert.equal(await tasks(), n);
            const live = await app.store('study_live_session_v1'); assert.match(JSON.stringify(live), /break/i); await run(() => Study.session.cancel()); await tick();
        });
        await check('BL-D35 every exact command title leads to its command', async () => {
            const bad = await run(() => Study.commands.list().flatMap(c => { const r = Study.finder.rows(c.title)[0]; return r.kind === 'command' || r.kind === 'section' ? [] : [c.title + ' reads as ' + r.title]; })); assert.deepEqual(bad, []);
            for (const q of ['Log time', 'log a distraction', 'Log checks']) assert.equal((await rows(q))[0].title.toLowerCase(), q.toLowerCase());
            assert.equal((await rows('log 40m'))[0].reading, 'log'); assert.equal((await rows('log mth401 40m'))[0].reading, 'log');
            const n = (await app.store('distractions_v1')).log.length; await find('Log a distraction'); await press('Enter'); await tick(500); assert.equal((await app.store('distractions_v1')).log.length, n + 1);
            const t = await tasks(); await find('Log time'); await press('Enter'); await tick(500); assert.equal(await page.locator('#commandOverlay.active').count(), 0); assert.match(await run(() => document.querySelector('dialog[open],.st-popover')?.innerText || ''), /Log time|Length|Minutes/i); assert.equal((await logs()).length, 0); assert.equal(await tasks(), t); await press('Escape');
        });
        await check('BL-D33 a right arrow on a button stays in the section', async () => {
            for (const [s, target] of [['exams', '[data-feature=F05] button'], ['todos', '[data-feature=F03] button'], ['todos', '#v8Nav .active'], ['marks', '#arrangeSections']]) {
                await app.view(s); await page.locator(target + ':visible').first().focus(); const at = await app.focus(); await press('ArrowRight', 'ArrowLeft'); await tick(300);
                assert.equal(await sub(), s, target); assert.equal(await app.focus(), at, target);
            }
        });
        await check('BL-D33 arrows on a section tab move from tab to tab and keep the focus', async () => {
            await app.view('todos'); await page.locator('#v8SubNav [data-sub=todos]').focus(); const on = () => run(() => /** @type {any} */(document.activeElement).dataset.sub);
            for (const [key, want] of [['ArrowRight', 'timer'], ['ArrowLeft', 'todos'], ['ArrowLeft', 'schedule'], ['ArrowLeft', 'marks'], ['ArrowRight', 'schedule'], ['ArrowRight', 'todos']]) { await press(key); await tick(300); assert.equal(await sub(), want, key); assert.equal(await on(), want, key); }
            await run(() => Study.finder.help()); await tick(); assert.match(await app.text('.f12-help'), /On the section tabs/); await press('Escape');
        });
        await check('BL-D33 with nothing focused the arrows change the day in Schedule', async () => {
            await app.view('todos'); await blur(); await press('ArrowRight'); await tick(500); assert.equal(await sub(), 'schedule'); assert.match(await app.text('.f02-dayHead h3'), /Thursday/);
        });
        await check('BL-D33 Escape in the Today field clears, then moves to the menu', async () => {
            await run(() => v8GoTo('today')); await tick(400); await blur(); await press('/'); await page.fill('#v8CaptureInput', 'buy milk'); await press('Escape');
            assert.equal(await page.locator('#v8CaptureInput').inputValue(), ''); assert.match(await app.focus(), /^v8CaptureInput/); await press('Escape'); assert.equal(await run(() => document.activeElement.closest('#v8Nav [data-tab=today]') !== null), true);
            await press('/'); assert.match(await app.focus(), /^v8CaptureInput/); await press('Escape');
        });
        await check('BL-D10 a start without a subject reads as free study and starts', async () => {
            const r = (await rows('start 30'))[0]; assert.deepEqual([r.title, r.verb, r.reading, r.problem], ['Free study, 30 min', 'Start', 'start', '']); assert.match((await rows('start 300'))[0].problem, /1 to 180 minutes/);
            await find('start 30'); await press('Enter'); await tick(500); const l = await run(() => Study.session.current()); assert.equal(l.plannedSec, 1800); assert.equal(l.subjectId, 's-other'); await run(() => Study.session.cancel()); await tick();
        });
        await check('BL-D10 a log with an unknown subject offers close subjects, Create and Other', async () => {
            await find('log MTH410 45m heaps'); const text = await app.text('.f12-row.selected'); for (const w of ['No subject called MTH410', 'Use MTH401', 'Create MTH410', 'Log as Other']) assert.ok(text.includes(w), w);
            await offer('Use MTH401'); assert.equal(await page.locator('#commandInput').inputValue(), 'log MTH401 45m heaps'); await press('Enter'); await tick(400);
            let row = (await logs()).at(-1); assert.deepEqual([row.subject, row.durationSec, row.note], ['MTH401', 2700, 'heaps']); await app.undo(); assert.equal((await logs()).length, 0);
            await find('log MTH410 45m heaps'); await offer('Log as Other'); row = (await logs()).at(-1); assert.deepEqual([row.subject, row.durationSec, row.note], ['Other', 2700, 'MTH410 heaps']); await app.undo(); assert.equal((await logs()).length, 0);
        });
        await check('BL-D10 Log as Other still asks for a length and refuses the future', async () => {
            await find('log MTH410'); await offer('Log as Other'); assert.match(await app.text('.f12-note'), /Add a length/); assert.match(await app.focus(), /^commandInput/);
            await find('log MTH410 45m tomorrow'); await offer('Log as Other'); assert.match(await app.text('.f12-note'), /future/); assert.equal((await logs()).length, 0);
        });
        await check('BL-D10 a log across midnight says its end and opens at its start', async () => {
            await find('log PHY110 45m yesterday 23:40'); assert.match(await app.text('.f12-row.selected'), /23:40 to 00:25 the next day/); assert.equal((await rows('log PHY110 45m yesterday 23:15'))[0].detail, '');
            await press('Enter'); await tick(400); assert.equal((await logs()).reduce((n, x) => n + x.durationSec, 0), 2700); await page.locator('.f12-open').first().click(); await tick(900);
            assert.equal(await sub(), 'logs'); assert.match(await app.focus(), /PHY110.*23:40/); await app.undo(); assert.equal((await logs()).length, 0);
        });
        const small = await start(browser, { width: 390, theme: 'light' });
        await check('BL-D33 at 390 px the tabs, Arrange and Turn back on are 44 px and apart', async () => {
            await small.run(() => v8NavDisable('srs')); await small.tick();
            for (const s of ['todos', 'srs']) {
                await small.view(s);
                const box = await small.run(() => [...document.querySelectorAll('#v8SubNav button,#arrangeSections,#f12Visit,#f12Visit button')].filter(b => b.getClientRects().length).map(b => { const r = b.getBoundingClientRect(); return { n: b.id || b.textContent.trim(), x: r.x, y: r.y, r: r.right, b: r.bottom, w: r.width, h: r.height }; }));
                assert.deepEqual(box.filter(x => x.h < 43.5 || x.w < 43.5 || x.r > 390 || x.x < 0).map(x => x.n), [], s);
                const a = box.find(x => x.n === 'arrangeSections'); assert.deepEqual(box.filter(x => x !== a && x.x < a.r && x.r > a.x && x.y < a.b && x.b > a.y).map(x => x.n), [], s);
            }
            await small.page.locator('#arrangeSections').click(); await small.tick(); assert.equal(await small.page.locator('dialog[open] #v8NavTools').count(), 1); await small.press('Escape');
            await small.page.locator('#f12Visit button').click(); await small.tick(); assert.ok(!(await small.store('v8_nav_prefs')).off.srs);
        });
        finish(app, small);
    } finally { await browser.close(); }
})();
