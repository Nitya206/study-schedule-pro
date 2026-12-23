// Backlog checks for the Timer: corrections, stopwatch, sound, waiting tasks and counts.
const { assert, chromium, start, suite, session } = require('./bl-fixture.cjs');
const { page4 } = require('./bl-timer.cjs');
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    try {
        const app = await start(browser), t = page4(app), { page, run, tick, press, line, clock, now, onControl, last, clear, at, F } = t;
        const today = { from: '2027-01-13', to: '2027-01-13' }, timed = async min => { await tick(min * 60000 + 200); }, rows = async () => (await app.store('study_sessions_v1')).filter(r => !r.removed);
        await check('BL-D5 the finished panel offers Don’t count this for a planned session, and names what it removes', async () => {
            await app.seed(); await run(() => Study.session.start({ taskId: 2, method: '15/0/3' })); await app.view('timer'); await timed(18.1); await press('endat'); assert.match(await app.text(F + '.st-link'), /57m today · 2 sessions · 1 full cycle/);
            await clear(); await at('dontcount').focus(); await app.press('Enter'); assert.match(await last(), /15m of SKYTEST, Wed.*10:\d\d no longer counts in your totals\. It stays in Logs/); assert.equal((await rows()).length, 5); assert.equal(await onControl(), 'begin');
            assert.match(await app.text(F + '.st-link'), /^42m today · 1 session$/); assert.equal(await run(f => Study.session.cycles(f).length, today), 0);
            await app.undo(); assert.equal((await rows()).length, 6); assert.equal(await run(f => Study.session.cycles(f).length, today), 1);
        });
        await check('BL-D5 a session removed in another place leaves the cycle count, and older cycles stay', async () => {
            const cycle = (id, date) => ({ id, date, timestamp: new Date(date + 'T09:00:00').getTime(), subject: 'SKYTEST', duration: 1800, completed: true });
            await app.seed({ lobdellSessions_v1: [cycle('g1', '2027-01-13'), cycle('g2', '2027-01-13'), cycle('old', '2027-01-13'), cycle('older', '2027-01-02')], study_sessions_v1: ['g1', 'g2'].map(g => session(g + '-1', 'SKYTEST', '2027-01-13', '08:00', 30, { groupId: g, source: 'focus' })) });
            const ids = () => run(f => Study.session.cycles(f).map(x => x.id).sort(), today); assert.deepEqual(await ids(), ['g1', 'g2', 'old']); await run(() => Study.sessions.remove('g2-1')); await tick(); assert.deepEqual(await ids(), ['g1', 'old']);
            assert.equal(await run(() => Study.session.cycles().length), 3); await app.reload(); assert.deepEqual(await ids(), ['g1', 'old']); await run(() => Study.sessions.restore('g2-1')); assert.equal((await ids()).length, 3);
        });
        await check('BL-D5 new timer history entries carry the id of their session', async () => {
            await app.seed(); await run(() => Study.session.start({ taskId: 2 })); await timed(5); await run(() => Study.session.finish()); await tick(); assert.equal((await app.store('timerHistory_v1')).at(-1).sid, (await rows()).at(-1).id);
            await app.undo(); assert.equal((await app.store('timerHistory_v1') || []).length, 0);
        });
        await check('BL-D5 Discard, marks and distractions name what goes, with undo', async () => {
            await app.seed(); await run(() => Study.session.start({ taskId: 2 })); await app.view('timer'); await timed(3); await press('mark'); await run(() => Study.session.distract('Phone')); await tick(); await clear();
            await page.locator(F + '[data-f04-do^="unmark"]').focus(); await app.press('Enter'); assert.match(await last(), /Mark 1 at 10:\d\d removed\. Your study time stays the same/); assert.equal((await app.store('study_live_session_v1')).markers.length, 0); assert.notEqual(await onControl(), 'BODY'); await app.undo(); assert.equal((await app.store('study_live_session_v1')).markers.length, 1); await clear();
            await page.locator(F + '[data-f04-do^="undistract"]').focus(); await app.press('Enter'); assert.match(await last(), /Distraction "Phone" at 10:\d\d removed/); assert.notEqual(await onControl(), 'BODY'); await app.undo(); assert.equal((await app.store('study_live_session_v1')).distractions.length, 1); await clear();
            await press('discard'); assert.match(await last(), /3 min of "Due today sheet" and 1 mark discarded\. Nothing was saved/); await app.undo(); assert.equal((await now()).taskId, 2);
        });
        await check('BL-D5 the stopwatch opens from Settings and search with the focus on Start, and Reset clears time and laps', async () => {
            await app.seed(); await app.view('settings'); const button = page.locator('[data-feature=F11] button', { hasText: /^Stopwatch$/ });
            if (await button.locator('visible=true').count()) { await button.first().click(); await tick(700); } else { await run(() => showStopwatch()); await tick(700); }
            assert.equal(await run(() => document.body.dataset.activeSub), 'timer'); assert.equal(await onControl(), 'begin'); assert.equal(await line(), 'Open-ended · counts up like a stopwatch'); assert.equal(await clock(), '00:00');
            await app.press('Enter'); await timed(2); await press('mark'); assert.match(await page.locator(F + '.f04-tools').innerText(), /Lap · 1/); await press('toggle'); assert.equal((await now()).state, 'paused'); await press('toggle');
            assert.match(await page.locator(F + '.f04-side').innerText(), /Reset clears the time and laps without saving/); await clear(); await at('reset').focus(); await app.press('Enter');
            assert.match(await last(), /Stopwatch reset\. 2 min of .+ and 1 lap discarded/); assert.equal(await clock(), '00:00'); assert.equal(await now(), null); assert.equal(await onControl(), 'begin'); assert.equal((await rows()).length, 5);
            await app.undo(); assert.equal((await app.store('study_live_session_v1')).markers.length, 1); await run(() => Study.session.cancel()); await tick();
            await run(() => Study.session.start({ taskId: 2 })); await tick(); await clear(); await app.view('settings'); await run(() => Study.commands.get('focus-stopwatch').run()); await tick(); assert.match(await last(), /"Due today sheet" is running\. Finish it to use the stopwatch/); assert.equal((await now()).taskId, 2);
        });
        await check('BL-D5 a switch within seconds leaves one row with all the time', async () => {
            await app.seed(); await run(() => Study.session.start({ taskId: 2 })); await tick(2000); await run(() => Study.session.play(3)); await timed(4); await run(() => Study.session.finish()); await tick();
            const fresh = (await rows()).slice(5); assert.equal(fresh.length, 1); assert.equal(fresh[0].taskId, 3); assert.ok(Math.abs(fresh[0].durationSec - 242) < 3, String(fresh[0].durationSec));
            // A session saved by an earlier version can still hold a stretch of three seconds.
            const from = await run(() => Date.now() - 30 * 60000), seg = (id, taskId, a, b) => ({ id, step: 'study', subjectId: 's-skytest', taskId, start: from + a * 1000, ...(b && { end: from + b * 1000 }), p: 0 });
            await app.seed({ study_live_session_v1: { id: 'lv-x', device: '', state: 'running', startedAt: from, method: '50', plan: [{ step: 'study', sec: 3000 }], plannedSec: 3000, origin: '', reason: '', distractions: [], markers: [], segments: [seg('a', 2, 0, 600), seg('b', 1, 600, 603), seg('c', 2, 603)] } });
            await run(() => Study.session.finish()); await tick(); const old = (await rows()).slice(5); assert.equal(old.length, 1); assert.ok(old[0].durationSec >= 1800 && old[0].durationSec < 1820, String(old[0].durationSec));
        });
        await check('BL-D4 sound names itself, shows Stop away from the Timer and ends with the session', async () => {
            await app.seed(); await app.view('timer'); await press('begin'); const pick = v => page.locator(F + '[data-f04="ambient"]').selectOption(v); await clear();
            await pick('rain'); await tick(); assert.match(await last(), /Soft rain on/); assert.ok(!/Ambient|🔊/.test(await last())); await pick('brown'); await tick(); assert.match(await last(), /Brown noise on/); assert.equal(await run(() => ambientPlaying), true);
            await app.view('schedule'); const chip = page.locator('#f04Sound'); assert.equal(await chip.isVisible(), true); assert.equal(await chip.getAttribute('aria-label'), 'Stop brown noise'); await chip.focus(); await app.press('Enter');
            assert.match(await last(), /Sound off/); assert.equal(await run(() => ambientPlaying), false); assert.equal(await chip.isVisible(), false); assert.notEqual(await onControl(), 'BODY');
            await app.view('timer'); await pick('white'); await timed(2); await clear(); await press('finish'); assert.match(await last(), /Saved 2 min · SKYTEST\. White noise off/); assert.equal(await run(() => ambientPlaying), false); assert.equal(await page.locator(F + '[data-f04="ambient"]').inputValue(), '');
        });
        const waits = /"Tomorrow quiz prep" waits for "Undated reading" Start that instead/;
        await check('BL-INV2 every start path starts a waiting task, names the earlier one and offers it', async () => {
            for (const go of ['Study.session.play(4)', 'Study.session.start({ taskId: 4, minutes: 25 })', 'Study.session.start({ taskId: 4, toast: false })', 'startTimer(4)', 'Study.session.start({ taskId: 2, toast: false }); Study.session.play(4)', 'Study.session.start({ taskId: 2 }); Study.session.switchTo({ taskId: 4 })', 'Study.session.takeBreak(5); Study.session.play(4)']) {
                await app.seed(); await clear(); await run(go); await tick(); assert.equal((await now()).taskId, 4, go); assert.match(await last(), waits, go);
            }
            await page.locator('#toastContainer .toast-action', { hasText: 'Start that instead' }).click(); await tick(); assert.equal((await now()).taskId, 1);
            await app.seed(); await run(() => { todos.find(x => x.id === 1).completed = true; saveTodosState(); Study.session.play(4); }); await tick(); assert.ok(!waits.test(await last()));
        });
        await check('BL-D9 the Timer and Focus strips and both task pickers mark a waiting task', async () => {
            await app.seed(); await app.view('timer'); const task = page.locator(F + '[data-f04="task"]'); assert.match(await task.innerText(), /Tomorrow quiz prep \(waits for Undated reading\)/);
            await task.selectOption('4'); await tick(); assert.match(await page.locator(F + '.f04-strip').innerText(), /Waits for "Undated reading"\. You can still start it/); await clear(); await press('begin'); assert.match(await last(), waits);
            assert.match(await page.locator(F + '[data-f04="live-task"]').innerText(), /waits for Undated reading/); await press('discard'); await clear();
            await run(() => Study.session.openFocus()); await tick(); await page.locator('#f04Focus [data-f04="task"]').selectOption('4'); await tick(); await page.locator('#f04Focus [data-f04-do="begin"]').click(); await tick(); assert.match(await last(), waits); await run(() => toggleFocusMode()); await tick();
        });
        await check('BL-D27 the heading counts every session of today, opens Logs, and shows no zero for seconds', async () => {
            await app.seed({ study_sessions_v1: [session('a', 'SKYTEST', '2027-01-13', '07:00', 30, { groupId: 'g', source: 'focus' }), session('b', 'MTH401', '2027-01-13', '07:30', 12, { groupId: 'g', source: 'focus' }), session('c', 'PHY110', '2027-01-13', '08:30', 20, { source: 'log' }), session('d', 'SKYTEST', '2027-01-13', '09:00', 6, { source: 'cards', groupId: 'n' })] });
            await app.view('timer'); assert.equal(await app.text(F + '.st-link'), '1h 8m today · 3 sessions'); await page.locator(F + '[data-f04-do="logs"]').click(); await tick(700); assert.equal(await run(() => document.body.dataset.activeSub), 'logs');
            await app.seed({ study_sessions_v1: [session('a', 'SKYTEST', '2027-01-13', '07:00', .3)] }); await app.view('timer'); assert.equal(await app.text(F + '.st-link'), 'under 1m today · 1 session');
            await app.seed({ study_sessions_v1: [] }); await app.view('timer'); assert.equal(await app.text(F + '.st-link'), 'Nothing studied yet today');
        });
        await check('BL-G7 the Timer links to the daily goal and the reports', async () => {
            await app.seed(); await app.view('timer'); await press('goal'); assert.ok(await page.locator('.st-popover,dialog[open]').first().isVisible()); await app.press('Escape');
            await press('reports'); await tick(500); assert.equal(await run(() => document.body.dataset.activeSub), 'analytics');
        });
        await check('BL-D27 running() reports the counted study of this device', async () => {
            await app.seed(); assert.equal(await run(() => Study.session.running()), null); await run(() => Study.session.start({ taskId: 2 })); await timed(10); let r = await run(() => Study.session.running()); assert.ok(Math.abs(r.studiedSec - 600) < 3); assert.deepEqual([r.paused, r.step, r.taskId, r.subjectId], [false, 'study', 2, 's-skytest']);
            await run(() => Study.session.pause()); await timed(5); r = await run(() => Study.session.running()); assert.equal(r.paused, true); assert.ok(Math.abs(r.studiedSec - 600) < 3); await run(() => { Study.session.cancel(); Study.session.takeBreak(5); }); await timed(1); r = await run(() => Study.session.running()); assert.deepEqual([r.step, r.studiedSec], ['break', 0]);
        });
        finish(app); await app.close();
    } finally { await browser.close(); }
})();
