// Backlog checks for the Timer: method names, custom steps, starting while something runs, and quick breaks.
// bl-timer2.cjs covers corrections, the stopwatch, sound, waiting tasks and counts.
const { assert, chromium, start, suite } = require('./bl-fixture.cjs');
const page4 = app => {
    const { page, run, tick } = app, F = '[data-feature=F04] ', at = name => page.locator(F + '[data-f04-do="' + name + '"]').locator('visible=true').first();
    return {
        page, run, tick, F, at,
        press: async name => { await at(name).click(); await tick(300); },
        line: () => app.text(F + '[data-f04-out="method"]'),
        clock: () => app.text(F + '[data-f04-out="clock"]'),
        now: () => run(() => Study.session.current()),
        onControl: () => run(() => document.activeElement.dataset.f04Do || document.activeElement.tagName),
        last: async () => (await app.toast()).join(' // '),
        clear: () => run(() => document.querySelectorAll('#toastContainer > *').forEach(e => e.remove())),
        more: async () => { await page.locator(F + 'details[data-key="f04-more"] summary').first().click(); await tick(200); },
        custom: i => page.locator(F + '[data-f04="custom' + i + '"]')
    };
};
module.exports = { page4 };
if (require.main === module) (async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    try {
        const app = await start(browser), t = page4(app), { page, run, tick, press, line, clock, now, onControl, last, clear, more, custom, at } = t;
        await check('BL-D1 the ready and running views name the method and its total', async () => {
            await app.view('timer'); assert.equal(await line(), 'Lobdell 30/12/5 · 47 min');
            await more();
            for (const [m, text, time] of [['15/0/3', 'Sprint 15/3 · 18 min', '15:00'], ['25/0/5', 'Pomodoro 25/5 · 30 min', '25:00'], ['25', '25 min · one stretch', '25:00'], ['open', 'Open-ended · counts up like a stopwatch', '00:00']]) { await press('method:' + m); assert.equal(await line(), text); assert.equal(await clock(), time); }
            await press('method:15/0/3'); await press('begin'); assert.equal(await line(), 'Sprint 15/3 · 18 min');
            await press('break'); assert.match(await line(), /^Sprint 15\/3 · 23 min, with 5 min of added break$/);
        });
        await check('BL-D1 a picked method survives a reload, and Reset returns to the default', async () => {
            await app.seed(); await app.view('timer'); assert.equal(await at('resetmethod').count(), 0); await more(); await press('method:25/0/5'); await app.reload(); await app.view('timer');
            assert.equal(await line(), 'Pomodoro 25/5 · 30 min'); await press('resetmethod'); assert.equal(await line(), 'Lobdell 30/12/5 · 47 min'); assert.equal(await onControl(), 'begin');
            await app.reload(); await app.view('timer'); assert.equal(await line(), 'Lobdell 30/12/5 · 47 min');
            await press('method:50'); await run(() => { const p = JSON.parse(localStorage.study_focus_prefs_v1); p.pick.day = '2027-01-12'; localStorage.setItem('study_focus_prefs_v1', JSON.stringify(p)); }); await tick(); assert.equal(await line(), 'Lobdell 30/12/5 · 47 min');
        });
        await check('BL-D1 Settings can read the methods and open one on the Timer', async () => {
            await app.seed({ study_custom_timer: { work: 12, process: 2, break: 4 } }); await app.view('settings');
            assert.deepEqual((await run(() => Study.session.methods())).map(m => m.name + ' ' + m.steps + ' ' + m.total), ['Lobdell 30/12/5 47', 'Pomodoro 25/5 30', 'Deep work 50/10 60', 'Ultradian 90/20 110', 'Sprint 15/3 18', 'Custom 12/2/4 18']);
            assert.equal(await run(() => Study.session.pickMethod('50/0/10')), true); await tick(700); assert.equal(await line(), 'Deep work 50/10 · 60 min'); assert.equal(await onControl(), 'method:50/0/10');
        });
        await check('BL-D2 typed custom steps move the dial, stay after a reload and get a chip once used', async () => {
            await app.seed(); await app.view('timer'); await more();
            assert.match(await app.text('[data-feature=F04] #f04-range-page'), /40\/10\/5 is only a suggestion.*1 to 180 min.*0 to 60 min/);
            await custom(0).fill('12'); await custom(1).fill('2'); await custom(2).fill('4'); await tick(100);
            assert.equal(await line(), 'Custom 12/2/4 · 18 min'); assert.equal(await clock(), '12:00'); assert.equal(await run(() => localStorage.study_custom_timer || null), null);
            await app.reload(); await app.view('timer'); assert.equal(await line(), 'Custom 12/2/4 · 18 min'); await more(); assert.equal(await custom(1).inputValue(), '2');
            await custom(2).focus(); await page.keyboard.press('Enter'); await tick(); assert.equal(await line(), 'Custom 12/2/4 · 18 min'); assert.equal((await now()).plannedSec, 14 * 60); assert.equal((await app.store('study_custom_timer')).work, 12);
            await press('discard'); await press('method:25'); assert.equal(await page.locator('[data-feature=F04] .f04-length [data-f04-do="method:12/2/4"]').innerText(), '12/2/4');
            await more().catch(() => {}); assert.equal(await custom(0).inputValue(), '12');
        });
        await check('BL-D2 custom steps outside the ranges are refused beside the fields, and Reset can be undone', async () => {
            await app.seed({ study_custom_timer: { work: 12, process: 2, break: 4 } }); await app.view('timer'); await more();
            for (const [i, value, text] of [[0, '0', /1 to 180/], [0, '181', /1 to 180/], [1, '61', /0 to 60/], [2, '', /0 to 60/]]) {
                await custom(i).fill(value); await page.keyboard.press('Enter'); await tick(100); assert.match(await app.text('[data-feature=F04] [data-f04-error]'), text); assert.equal(await run(() => document.activeElement.dataset.f04), 'custom' + i);
                assert.equal(await now(), null); await custom(i).fill(['12', '2', '4'][i]);
            }
            await press('resetcustom'); assert.equal(await custom(0).inputValue(), '40'); assert.equal(await app.store('study_custom_timer'), null); await app.undo(); assert.equal((await app.store('study_custom_timer')).work, 12);
            await custom(0).fill('180'); await custom(1).fill('60'); await custom(2).fill('60'); await press('custom'); assert.equal((await now()).plannedSec, 240 * 60);
        });
        await check('BL-D2 more than 180 minutes returns a problem and starts nothing', async () => {
            await app.seed(); assert.deepEqual(await run(() => Study.session.start({ subject: 'SKYTEST', minutes: 181 })), { ok: false, problem: 'Choose a length from 1 to 180 minutes.' }); assert.equal(await now(), null);
            assert.equal(await run(() => Study.session.start({ subject: 'SKYTEST', minutes: 180 })), true); await run(() => Study.session.cancel()); await tick();
            await app.view('timer'); await page.locator('[data-feature=F04] [data-f04="minutes"]').fill('500'); await page.keyboard.press('Enter'); await tick(); assert.equal(await now(), null); assert.match(await last(), /1 to 180 minutes/);
        });
        await check('BL-D3 every start during a session switches it and names both tasks, with undo', async () => {
            for (const go of ['Study.session.play(3)', 'Study.session.start({ taskId: 3, minutes: 25, origin: "task:3" })', 'Study.session.switchTo({ taskId: 3 })']) {
                await app.seed(); await run(() => Study.session.start({ taskId: 2 })); await tick(9000); await clear(); await run(go); await tick();
                assert.equal((await now()).taskId, 3, go); assert.match(await last(), /Switched from "Due today sheet" to "Overdue lab file"\. 30 min left/, go);
                await app.undo(); assert.equal((await now()).taskId, 2, go);
            }
        });
        await check('BL-D3 More timers names the running task and offers the switch', async () => {
            await app.seed(); await run(() => Study.session.start({ taskId: 2 })); await tick(9000); await clear(); await run(() => Study.session.prepare({ origin: 'task:3', subjectId: 's-phy110', taskId: 3 })); await tick(700);
            assert.match(await last(), /"Due today sheet" is running\. Switch to Overdue lab file/); assert.equal((await now()).taskId, 2);
            await page.locator('#toastContainer .toast-action').last().click(); await tick(); assert.equal((await now()).taskId, 3);
        });
        await check('BL-D3 a start that names nothing keeps the running session and names it, and play resumes a paused one', async () => {
            await app.seed(); await run(() => { Study.session.start({ taskId: 2 }); }); await tick(9000); await clear(); assert.equal(await run(() => Study.session.start({})), false); await tick(); assert.match(await last(), /"Due today sheet" is running/); assert.equal((await now()).taskId, 2);
            await run(() => Study.session.pause()); await tick(9000); await run(() => Study.session.play(3)); await tick(); assert.deepEqual([(await now()).state, (await now()).taskId], ['running', 3]);
        });
        await check('BL-D3 the focus stays on the main control after Start, Break, Discard and Finish', async () => {
            await app.seed(); await app.view('timer'); await at('begin').focus(); await app.press('Enter'); assert.equal(await onControl(), 'toggle'); await tick(9000);
            await at('break').focus(); await app.press('Enter'); assert.equal(await onControl(), 'toggle');
            await at('discard').focus(); await app.press('Enter'); assert.equal(await onControl(), 'begin'); await press('begin'); await tick(9000);
            await at('finish').focus(); await app.press('Enter'); assert.equal(await onControl(), 'begin');
        });
        await check('BL-D3 a goal typed just before a click does not swallow the click', async () => {
            await app.seed(); await app.view('timer'); await run(() => Study.session.start({ subject: 'SKYTEST' })); await tick(); const goal = page.locator('[data-feature=F04] [data-f04="goal"]');
            await goal.click(); await page.keyboard.type('Two proofs'); await at('toggle').click(); await tick(); assert.equal((await now()).state, 'paused'); assert.equal((await app.store('study_live_session_v1')).goal, 'Two proofs');
        });
        await check('BL-D4 starting a task in a quick break ends the break and times the task', async () => {
            for (const go of ['Study.session.play(2)', 'Study.session.start({ taskId: 2, minutes: 25 })', 'Study.session.switchTo({ taskId: 2 })', "v8StartSession('SKYTEST', 25, true)"]) {
                await app.seed(); await run(() => Study.session.takeBreak(5)); await tick(60000); await clear(); await run(go); await tick(); assert.equal((await now()).step, 'study', go); assert.match(await last(), /Break ended\. Started · /, go);
                await tick(120000); await run(() => Study.session.finish()); await tick(); const row = (await app.store('study_sessions_v1')).at(-1); assert.ok(Math.abs(row.durationSec - 121) < 4, go + ' ' + row.durationSec);
            }
            await app.seed(); await run(() => Study.session.takeBreak(5)); await tick(); await run(() => Study.session.play(2)); await tick(); await app.undo(); assert.equal((await now()).quick, true);
        });
        await check('BL-D4 in a break inside a session the new task is next, and the notice says when', async () => {
            await app.seed(); await run(() => Study.session.start({ taskId: 2 })); await tick(120000); await run(() => Study.session.takeBreak(5)); await tick(); assert.match(await last(), /5 min break started\. "Due today sheet" resumes at \d\d:\d\d/); await clear();
            await run(() => Study.session.play(3)); await tick(); assert.equal((await now()).step, 'break'); assert.match(await last(), /"Overdue lab file" is next\. Study resumes on it after the break, at \d\d:\d\d/);
            await tick(310000); assert.deepEqual([(await now()).step, (await now()).taskId], ['study', 3]); await run(() => Study.session.finish()); await tick();
            const rows = (await app.store('study_sessions_v1')).slice(-2); assert.deepEqual(rows.map(r => r.taskId), [2, 3]);
        });
        await check('BL-D4 a start in the closing break saves the session first', async () => {
            await app.seed(); await run(() => Study.session.start({ taskId: 2, method: '15/0/3' })); await tick(15.5 * 60000); assert.equal((await now()).step, 'break'); await clear(); await run(() => Study.session.play(3)); await tick();
            assert.match(await last(), /Saved 15 min of "Due today sheet"\. Started · Overdue lab file/); const row = (await app.store('study_sessions_v1')).at(-1); assert.equal(row.durationSec, 900); assert.deepEqual([(await now()).step, (await now()).taskId], ['study', 3]);
            await app.undo(); assert.equal((await now()).step, 'break'); assert.equal((await app.store('study_sessions_v1')).length, 5);
        });
        await check('BL-D4 the Timer offers a break of 5, 10 or 15 minutes, titled Break without goal or distraction', async () => {
            await app.seed(); await app.view('timer');
            for (const n of [5, 10, 15]) { await at('rest:' + n).focus(); await app.press('Enter'); assert.equal(await clock(), String(n).padStart(2, '0') + ':00'); assert.equal(await line(), 'Quick break · ' + n + ' min'); assert.equal(await onControl(), 'toggle'); await press('finish'); assert.equal(await onControl(), 'begin'); }
            await press('rest:10'); const side = page.locator('[data-feature=F04] .f04-side'); assert.equal(await side.locator('[data-f04=goal],[data-f04-do=distract],[data-f04-do=discard],[data-f04^="live-"]').count(), 0); assert.equal((await now()).title, 'Break');
            await run(() => Study.session.openFocus()); await tick(); assert.equal(await app.text('#f04Focus h2'), 'Break'); await app.press('Escape'); assert.equal((await now()).quick, true);
        });
        await check('BL-D4 search finds the break, and Start on the notice after it starts', async () => {
            await app.seed(); await app.view('schedule'); for (const text of ['break', 'quick break']) { await run(q => { openCommandPalette(); renderCommands(q); }, text); assert.match(await page.locator('.command-item').allInnerTexts().then(x => x.join(' | ')), /Take a quick break/, text); await run(() => closeCommandPalette()); }
            await run(() => Study.commands.get('focus-break').run('10')); await tick(); assert.equal((await app.store('study_live_session_v1')).plan[0].sec, 600); await clear(); await tick(601000);
            assert.match(await last(), /Break over\. Next: .+, Lobdell 30\/12\/5\. Start/); await page.locator('#toastContainer .toast-action').last().click(); await tick(); assert.equal((await now()).step, 'study');
        });
        finish(app); await app.close();
    } finally { await browser.close(); }
})();
