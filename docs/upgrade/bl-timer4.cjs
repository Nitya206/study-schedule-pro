// Backlog checks for the Timer, round 3: undo that drops counted time, high contrast in Focus, and notices that keep off the main buttons.
const { assert, chromium, start, suite } = require('./bl-fixture.cjs');
const { page4 } = require('./bl-timer.cjs');
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    try {
        const app = await start(browser), t = page4(app), { page, run, tick, press, now, last, clear } = t, MIN = 60000;
        apps.push(app);
        const undoKey = async () => { await run(() => /** @type {HTMLElement} */(document.activeElement).blur()); await page.keyboard.press('Control+z'); await tick(); };
        const back = () => page.locator('#toastContainer .toast-action', { hasText: 'Put it back' }), live = () => app.store('study_live_session_v1');
        // 10 min of study, a pause of 5 min, then 40 min: 42 min counted and the break over.
        const paused = async () => { await app.seed(); await app.view('timer'); await run(() => Study.session.start({ subject: 'SKYTEST', method: '30/12/5' })); await tick(10 * MIN); await press('toggle'); await tick(5 * MIN); await press('toggle'); await tick(40 * MIN); await clear(); };
        await check('BL-D3 undoing a resume names the lost time and puts it back', async () => {
            await paused(); assert.equal((await now()).countedSec, 2520); const was = await now();
            await undoKey(); assert.equal((await now()).state, 'paused'); assert.ok(Math.abs((await now()).countedSec - 600) < 3); assert.match(await last(), /32 min of SKYTEST no longer counted Put it back/);
            await back().focus(); await app.press('Enter'); await tick(); assert.equal((await now()).countedSec, 2520); assert.equal((await now()).state, was.state); assert.equal((await now()).id, was.id);
            await undoKey(); assert.equal((await now()).state, 'paused'); assert.match(await last(), /no longer counted Put it back/); await back().click(); await tick(); await app.reload(); assert.equal((await now()).countedSec, 2520);
            await run(() => Study.session.finish()); await tick(); assert.equal((await app.store('study_sessions_v1')).filter(r => r.groupId === was.id).reduce((n, r) => n + r.durationSec, 0), 2520);
        });
        await check('BL-D3 time and marks added after the undo stay when the time is put back', async () => {
            await app.seed(); await app.view('timer'); await run(() => Study.session.start({ taskId: 2, minutes: 60 })); await tick(10 * MIN); await run(() => { Study.session.pause(); Study.session.resume(); }); await tick(20 * MIN); await clear();
            await undoKey(); assert.match(await last(), /20 min of "Due today sheet" no longer counted/); await press('toggle'); await run(() => { Study.session.mark('Here'); Study.session.distract('Phone'); }); await tick(3000);
            await back().click(); await tick(); assert.equal((await now()).state, 'running'); assert.ok((await now()).countedSec >= 1800, String((await now()).countedSec)); const l = await live(); assert.deepEqual([l.markers.map(m => m.label), l.distractions.map(d => d.reason)], [['Here'], ['Phone']]);
        });
        await check('BL-D3 every other undo that drops counted time warns, from the notice too, and one that drops none stays quiet', async () => {
            // Keep going after the planned end counts the time since. Its notice offers Undo.
            await app.seed(); await app.view('timer'); await run(() => Study.session.start({ subject: 'SKYTEST', minutes: 25, toast: false })); await tick(60 * MIN); assert.equal((await now()).state, 'ended'); await clear(); await run(() => /** @type {HTMLElement} */(document.querySelector('[data-feature=F04] [data-f04-do="keep"]')).click()); await tick(); assert.ok((await now()).countedSec >= 3600);
            await page.locator('#toastContainer .toast-action', { hasText: 'Undo' }).click(); await tick(); assert.equal((await now()).countedSec, 1500); assert.match(await last(), /35 min of SKYTEST no longer counted Put it back/); await back().click(); await tick(); assert.ok((await now()).countedSec >= 3600); assert.equal((await now()).state, 'running');
            await clear(); await press('toggle'); await tick(5 * MIN); await undoKey(); assert.equal((await now()).state, 'running'); assert.ok(!/no longer counted|not saved/.test(await last()), await last());
            await clear(); await press('mark'); await tick(5 * MIN); await undoKey(); assert.ok(!/no longer counted|not saved/.test(await last()), await last());
        });
        await check('BL-D3 a start from a break can be put back after its undo', async () => {
            await app.seed(); await app.view('timer'); await run(() => Study.session.takeBreak(60)); await tick(MIN); await run(() => Study.session.play(2)); await tick(20 * MIN); await clear(); await undoKey(); assert.equal((await now()).quick, true); assert.match(await last(), /20 min of "Due today sheet" not saved Put it back/);
            await back().click(); await tick(); assert.equal((await now()).taskId, 2); assert.ok((await now()).countedSec >= 1200);
        });
        await check('BL-D3 a full browser keeps the offer to put the time back', async () => {
            await app.seed(); await app.view('timer'); await run(() => Study.session.start({ subject: 'SKYTEST', minutes: 60 })); await tick(10 * MIN); await press('toggle'); await tick(MIN); await press('toggle'); await tick(20 * MIN); await clear(); await undoKey();
            const fill = on => run(on => { localStorage.removeItem('zz-filler'); if (!on) return; let n = 1 << 22, text = ''; while (n) { try { localStorage.setItem('zz-filler', text + 'x'.repeat(n)); text += 'x'.repeat(n); } catch { n >>= 1; } } }, on);
            await fill(true); await back().click(); await tick(); assert.equal((await now()).state, 'paused'); assert.match(await last(), /Not saved/); assert.equal(await back().count(), 1, await last()); assert.ok(!/Put back|put back/.test(await last()));
            await fill(false); await back().click(); await tick(); assert.equal((await now()).state, 'running'); assert.ok((await now()).countedSec >= 1800);
        });
        await check('BL-D3 a session finished after the undo is not brought back twice', async () => {
            await paused(); await undoKey(); await run(() => Study.session.finish()); await tick(); const n = (await app.store('study_sessions_v1')).length;
            await back().click(); await tick(); assert.match(await last(), /already saved/);
            assert.equal(await now(), null); assert.equal((await app.store('study_sessions_v1')).length, n);
        });

        const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(x => x / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; }, ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
        for (const theme of ['dark', 'light']) await check('BL-D33 high contrast makes text, borders and buttons stronger in Focus, ' + theme, async () => {
            const a = await start(browser, { theme }); apps.push(a);
            const look = () => a.run(() => { const get = (s, k) => getComputedStyle(document.querySelector('#f04Focus ' + s))[k]; return { ink: get('.f04-dock h2', 'color'), muted: get('.f04-steps li:last-child', 'color'), quiet: get('[data-f04-do="mark"]', 'color'), border: get('.f04-main .fx-btn:not(.primary)', 'borderTopColor'), width: get('.f04-main .fx-btn:not(.primary)', 'borderTopWidth'), button: get('.f04-main .fx-btn:not(.primary)', 'backgroundColor'), field: get('select', 'borderTopColor'), side: get('.f04-side', 'backgroundColor'), page: get('', 'backgroundColor'), lake: get('.f04-lake', 'display'), foot: get('.f04-foot', 'color'), main: [get('.fx-btn.primary', 'color'), get('.fx-btn.primary', 'backgroundColor')], warn: get('[data-f04-do="discard"]', 'color') }; });
            await a.view('timer'); await a.run(() => { Study.session.start({ taskId: 2, toast: false }); Study.session.openFocus(true); }); await a.tick(1000);
            const off = await look(); await a.seed({ accessibilitySettings_v5: { highContrastMode: true } }); await a.view('timer'); await a.run(() => { Study.session.start({ taskId: 2, toast: false }); Study.session.openFocus(true); }); await a.tick(1000); const on = await look();
            const plain = theme === 'dark' ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)', page = theme === 'dark' ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)';
            assert.equal(on.ink, plain); assert.equal(on.muted, plain); assert.equal(on.border, plain); assert.equal(on.field, plain); assert.equal(on.foot, plain); assert.equal(on.side, page); assert.equal(on.page, page); assert.equal(on.lake, 'none'); assert.equal(on.width, '2px');
            for (const c of [on.quiet, on.warn]) assert.ok(ratio(c, page) >= 7, c); assert.ok(ratio(...on.main) >= 7, on.main.join()); assert.ok(ratio(on.border, on.button) > ratio(off.border, off.button)); assert.ok(ratio(on.muted, on.side) > ratio(off.muted, theme === 'dark' ? 'rgb(9,25,41)' : 'rgb(248,255,255)'));
            await a.run(() => { Study.session.openFocus(false); Study.session.cancel(); });
        });

        for (const [width, height] of [[390, 844], [390, 664], [820, 1180]]) await check('BL-D33 notices keep off Pause and Finish at ' + width + ' by ' + height, async () => {
            const a = await start(browser, { width, height }); apps.push(a);
            const hits = () => a.run(() => { const box = [...document.querySelectorAll('#toastContainer .toast')].map(x => x.getBoundingClientRect()), root = document.querySelector(document.body.classList.contains('focus-mode-active') ? '#f04Focus' : '[data-feature=F04]'), over = s => [...root.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && box.some(b => b.left < r.right && r.left < b.right && b.top < r.bottom - 1 && r.top < b.bottom - 1); }).map(e => e.textContent.trim() || e.getAttribute('aria-label')); return { n: box.length, inside: box.every(b => b.top >= 0 && b.bottom <= innerHeight), main: over('.f04-main button,.f04-stars button'), exit: over('.f04-top button') }; });
            const good = async (label, n) => { const h = await hits(); assert.ok(h.n >= n, label + ' ' + h.n); assert.deepEqual([h.main, h.exit, h.inside], [[], [], true], label); };
            await a.view('timer'); await a.run(() => Study.session.start({ subject: 'SKYTEST', toast: false })); await a.tick(5 * MIN); const pick = (root, v) => a.page.locator(root + ' [data-f04="live-task"]').selectOption(v);
            for (const focus of [false, true]) {
                const root = focus ? '#f04Focus' : '[data-feature=F04]'; await a.run(() => document.querySelectorAll('#toastContainer .toast').forEach(x => x.remove())); if (focus) { await a.run(() => Study.session.openFocus(true)); await a.tick(); }
                await pick(root, focus ? '2' : '3'); await a.tick(900); await good(root + ' one', 1); await a.tick(9000); await pick(root, '4'); await a.tick(900); await good(root + ' two', 2);
                // The buttons can be pressed while both notices show.
                await a.page.locator(root + ' [data-f04-do="toggle"]').click({ timeout: 2000 }); await a.tick(); assert.equal((await a.run(() => Study.session.current())).state, 'paused'); await good(root + ' paused', 1); await a.page.locator(root + ' [data-f04-do="toggle"]').click({ timeout: 2000 }); await a.tick();
                await a.run(f => (f ? document.querySelector('#f04Focus') : document.scrollingElement).scrollBy({ top: 300, behavior: 'instant' }), focus);
                // The browser reports a scroll in real time, which the test clock does not drive.
                await a.page.waitForTimeout(400); await a.tick(300); await good(root + ' scrolled', 1); await a.run(f => (f ? document.querySelector('#f04Focus') : document.scrollingElement).scrollTo({ top: 0, behavior: 'instant' }), focus); await a.tick(15000);
                assert.equal((await hits()).n, 0);
            }
            await a.page.locator('#f04Focus [data-f04-do="finish"]').click(); await a.tick(900); await good('finished', 1);
            // Elsewhere notices keep their usual place at the foot.
            await a.run(() => Study.session.openFocus(false)); await a.view('todos'); await a.run(() => showToast('Plain notice', 'warning')); await a.tick(900); assert.ok(await a.run(() => document.querySelector('#toastContainer').getBoundingClientRect().bottom > innerHeight - 110)); assert.equal(await a.run(() => document.querySelector('#toastContainer').hasAttribute('data-f04-up')), false);
        });
        for (const [width, height] of [[1280, 800], [1280, 670], [1090, 525], [1440, 900], [1024, 700]]) await check('Focus fits a laptop screen without scrolling at ' + width + ' by ' + height, async () => {
            const a = await start(browser, { width, height }); apps.push(a); const { page: q, run } = a, over = () => run(() => { const f = document.getElementById('f04Focus'); return [f.scrollHeight - f.clientHeight, f.scrollWidth - f.clientWidth]; });
            await a.view('timer'); await run(() => Study.session.start({ subject: 'SKYTEST', taskId: 2, minutes: 15 })); await a.tick(300); await run(() => Study.session.openFocus(true)); await a.tick(900); assert.deepEqual(await over(), [0, 0], 'running');
            const menu = q.locator('#f04Focus [data-f04="live-subject"]'); assert.equal(await menu.evaluate(e => getComputedStyle(e).appearance), 'base-select');
            await menu.click(); await a.tick(2500); await q.keyboard.press('ArrowDown'); await q.keyboard.press('Enter'); await a.tick(400);
            assert.equal(await run(() => Study.session.current().subjectId), 's-mth401'); assert.equal(await run(() => document.activeElement.dataset.f04), 'live-subject', 'the menu keeps the focus');
            // Keys in an open menu belong to the menu. Escape closes it and stays in Focus.
            const before = await run(() => { const c = Study.session.current(); return [c.state, c.step]; }); await menu.click(); await a.tick(300);
            for (const k of ['d', 's', 'f', 'Escape']) { await q.keyboard.press(k); await a.tick(200); }
            assert.deepEqual(await run(() => { const c = Study.session.current(); return [c.state, c.step]; }), before); assert.equal((await a.store('distractions_v1')).count, 1, 'no distraction is logged');
            assert.deepEqual(await run(() => [document.body.classList.contains('focus-mode-active'), document.querySelector('#f04Focus [data-f04="live-subject"]').matches(':open'), document.activeElement.dataset.f04]), [true, false, 'live-subject']);
            await a.tick(390000); await q.locator('#f04Focus [data-f04-do="finish"]').click(); await a.tick(900); assert.deepEqual(await over(), [0, 0], 'finished');
            await q.locator('#f04Focus [data-f04-do="dismiss"]').click(); await a.tick(900); assert.deepEqual(await over(), [0, 0], 'ready');
        });
        finish(...apps);
    } finally { await browser.close(); }
})();
