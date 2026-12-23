// Backlog checks for the Timer, round 2: typed and one-time lengths, cycles, focus after a choice, undo after a step ended, rest days and notifications.
const { assert, chromium, start, suite, block, data, session } = require('./bl-fixture.cjs');
const { page4 } = require('./bl-timer.cjs');
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    try {
        const app = await start(browser), t = page4(app), { page, run, tick, press, line, clock, now, onControl, last, clear, more, custom, at, F } = t;
        const minutes = page.locator(F + '[data-f04="minutes"]'), long = () => app.text(F + '[data-f04-long]'), field = () => run(() => document.activeElement.dataset.f04 || document.activeElement.dataset.f04Do || document.activeElement.tagName);
        const usual = 'Lobdell 30/12/5 · 47 min', pick = async () => { const p = await app.store('study_focus_prefs_v1'); return p?.pick?.method || null; }, voice = 'body > .st-say, #f04Focus > .st-say', says = () => run(v => document.querySelector(v).textContent, voice), sheet = () => page.locator('dialog[open]');
        await check('BL-D1 a half-typed length is not kept, and an empty field returns to the method before', async () => {
            await app.view('timer'); await minutes.click(); await page.keyboard.type('45'); await tick(100); assert.equal(await line(), '45 min · one stretch'); assert.equal(await clock(), '45:00'); assert.equal(await pick(), null);
            await app.press('Backspace'); assert.equal(await line(), '4 min · one stretch'); assert.equal(await pick(), null); await app.press('Backspace'); assert.equal(await line(), usual); assert.equal(await clock(), '30:00');
            await page.keyboard.type('4'); await app.reload(); await app.view('timer'); assert.equal(await line(), usual); assert.equal(await minutes.inputValue(), '');
        });
        await check('BL-D1 leaving the field keeps a valid length for the day, and Tab goes on', async () => {
            await minutes.click(); await page.keyboard.type('45'); await app.press('Tab'); await tick(); assert.equal(await pick(), '45'); assert.notEqual(await field(), 'BODY'); assert.notEqual(await field(), 'minutes'); assert.equal(await line(), '45 min · one stretch');
            await app.reload(); await app.view('timer'); assert.equal(await line(), '45 min · one stretch'); assert.equal(await minutes.inputValue(), '45');
            await minutes.fill(''); await app.press('Tab'); await tick(); assert.equal(await line(), '45 min · one stretch'); assert.equal(await minutes.inputValue(), '45');
        });
        await check('BL-D2 a length outside 1 to 180 or a fraction is named beside the field and keeps nothing', async () => {
            await app.seed(); await app.view('timer');
            for (const [value, text] of [['200', /1 to 180/], ['0', /1 to 180/], ['1.5', /whole minutes/], ['181', /1 to 180/]]) {
                await minutes.click(); await minutes.fill(value); await app.press('Tab'); await tick(); assert.match(await long(), text, value); assert.equal(await minutes.getAttribute('aria-invalid'), 'true'); assert.equal(await line(), usual, value); assert.equal(await pick(), null, value); assert.equal(await minutes.inputValue(), value);
                await press('begin'); assert.equal(await now(), null, value); assert.match(await last(), text); assert.equal(await field(), 'minutes');
            }
            await minutes.fill('180'); assert.equal(await page.locator(F + '[data-f04-long]').textContent(), ''); await page.keyboard.press('Enter'); await tick(); assert.equal((await now()).plannedSec, 10800); assert.equal(await pick(), '180'); await press('discard');
            await press('method:15'); await minutes.fill('1'); await press('begin'); assert.equal((await now()).plannedSec, 60);
        });
        await check('BL-D2 a custom step of 1.5 min is refused with the reason, on its field', async () => {
            await app.seed(); await app.view('timer'); await more();
            for (const i of [0, 1, 2]) { await custom(i).fill('1.5'); await page.keyboard.press('Enter'); await tick(100); assert.equal(await app.text(F + '[data-f04-error]'), 'Use whole minutes.'); assert.equal(await field(), 'custom' + i); assert.equal(await now(), null); await custom(i).fill('2'); }
            assert.equal(await line(), 'Custom 2/2/2 · 6 min');
        });
        await check('BL-D1 a one-time length runs once, and the picked length stays for the day', async () => {
            const s = data().scheduleState_v4; s.slotsByDay.wednesday = [block('z', '10:20-11:20', 'MTH401', 'study')];
            await app.seed({ scheduleState_v4: s }); await app.view('timer'); await press('method:25'); const chip = page.locator(F + '[data-f04-do^="once:"]', { hasText: 'before' }); assert.match(await chip.innerText(), /^(20|19) min before MTH401/); const n = (await chip.innerText()).split(' ')[0];
            await chip.focus(); await app.press('Enter'); assert.equal(await line(), n + ' min · one stretch'); assert.equal(await pick(), '25'); await app.reload(); await app.view('timer'); assert.equal(await line(), n + ' min · one stretch');
            await press('begin'); assert.equal((await now()).plannedSec, n * 60); await press('discard'); assert.equal(await line(), '25 min · one stretch'); await app.reload(); await app.view('timer'); assert.equal(await line(), '25 min · one stretch');
            await page.locator(F + '[data-f04-do^="once:"]', { hasText: 'before' }).click(); await press('resetmethod'); assert.equal(await line(), usual);
        });
        await check('BL-D5 an open-ended session is no cycle in the Timer, Logs and Analytics, old entries too', async () => {
            const day = { from: '2027-01-13', to: '2027-01-13' };
            await app.seed(); await run(() => Study.session.start({ subject: 'SKYTEST', method: 'open' })); await tick(65500); await run(() => Study.session.finish()); await tick(); await app.view('timer');
            assert.match(await app.text(F + '.st-link'), /43m today · 2 sessions$/); assert.equal(await run(f => Study.session.cycles(f).length, day), 0); await app.view('analytics'); assert.ok(!/1 of 1/.test(await run(() => document.querySelector('[data-feature=F09]').textContent.split('Cycles completed')[1]?.slice(0, 12) || '')));
            await run(() => localStorage.setItem('lobdellSessions_v1', JSON.stringify(JSON.parse(localStorage.lobdellSessions_v1).map(({ open, ...x }) => ({ ...x, completed: true }))))); await app.reload(); assert.equal(await run(f => Study.session.cycles(f).length, day), 0);
            await run(() => Study.session.start({ subject: 'SKYTEST', method: '1/0/1' })); await tick(121000); await app.view('timer'); await press('endat'); assert.match(await app.text(F + '.st-link'), /· 1 full cycle$/);
        });
        await check('BL-D3 Add subject and Escape keep the subject and the focus, and a new subject is chosen', async () => {
            await app.seed(); await app.view('timer');
            for (const focus of [false, true]) {
                if (focus) { await run(() => Study.session.openFocus()); await tick(); }
                const root = focus ? '#f04Focus ' : F, select = page.locator(root + '[data-f04="subject"]'), was = await select.inputValue(); assert.ok(was);
                // Safari does not focus a dropdown that is clicked.
                await run(() => document.activeElement.blur()); await select.evaluate(el => { el.value = '__new'; el.dispatchEvent(new Event('change', { bubbles: true })); }); await tick(); assert.equal(await sheet().count(), 1);
                await app.press('Escape'); await tick(); assert.equal(await sheet().count(), 0); assert.equal(await select.inputValue(), was); assert.equal(await field(), 'subject'); assert.match(await page.locator(root + '[data-f04-do="begin"]').getAttribute('aria-label'), new RegExp(was + '$'));
            }
            const select = page.locator('#f04Focus [data-f04="subject"]'); await select.selectOption('__new'); await tick(); await sheet().locator('input[name=code]').fill('NEW101'); await app.press('Enter'); await tick(600);
            assert.equal(await select.inputValue(), 'NEW101'); assert.equal(await field(), 'subject'); await app.press('Escape', 'Escape'); await tick();
        });
        await check('BL-D33 changing Subject, Task or Sound with the keyboard keeps the focus on the dropdown', async () => {
            await app.seed(); await app.view('timer');
            for (const focus of [false, true]) {
                if (focus) { await run(() => Study.session.openFocus()); await tick(); }
                const root = focus ? '#f04Focus ' : F;
                for (const running of [false, true]) {
                    if (running) { await page.locator(root + '[data-f04-do="begin"]').click(); await tick(9000); }
                    for (const [name, value] of [[running ? 'live-subject' : 'subject', 'MTH401'], [running ? 'live-task' : 'task', '3'], ['ambient', 'rain'], ['ambient', '']]) { await page.locator(root + '[data-f04="' + name + '"]').focus(); await page.locator(root + '[data-f04="' + name + '"]').selectOption(value); await tick(); assert.equal(await field(), name, root + name); assert.equal(await run(() => !!document.activeElement.closest('#f04Focus')), focus); }
                }
                await page.locator(root + '[data-f04-do="discard"]').click(); await tick();
            }
            await app.press('Escape'); await tick();
        });
        await check('BL-D33 a step change is spoken, on the Timer and inside Focus', async () => {
            await app.seed(); await app.view('timer'); await run(() => Study.session.start({ subject: 'SKYTEST', method: '1/12/5' })); await tick(62000); assert.equal(await says(), 'Process, 12 minutes');
            await press('skip'); await tick(); assert.equal(await says(), 'Break, 5 minutes'); await run(() => Study.session.cancel()); await run(() => { Study.session.openFocus(); Study.session.start({ subject: 'SKYTEST', method: '1/1/5' }); }); await tick(62000);
            assert.equal(await says(), 'Process, 1 minute'); assert.equal(await run(v => !!document.querySelector(v).closest('#f04Focus'), voice), true); await run(() => toggleFocusMode()); await tick();
        });
        await check('BL-D4 Start in the Break over notice starts from other pages and keeps the focus in the page', async () => {
            for (const sub of ['schedule', 'todos']) {
                await app.seed(); await app.view(sub); await run(() => Study.session.takeBreak(1)); await tick(61000); const go = page.locator('#toastContainer .toast-action', { hasText: /^Start$/ }); await go.focus(); await app.press('Enter'); await tick(600);
                assert.equal((await now()).state, 'running'); assert.equal(await run(() => document.body.dataset.activeSub), sub); assert.notEqual(await onControl(), 'BODY', sub);
            }
        });
        await check('BL-D5 Escape on the stopwatch opened from Settings returns to its button', async () => {
            await app.seed(); await app.view('settings'); const button = page.locator('[data-feature=F11] [data-act="stopwatch"]');
            for (const go of [false, true]) {
                await button.focus(); await app.press('Enter'); await tick(700); assert.equal(await run(() => document.body.dataset.activeSub), 'timer'); if (go) { await app.press('Enter'); await tick(3000); }
                await app.press('Escape'); await tick(700); assert.equal(await run(() => document.body.dataset.activeSub), 'settings'); assert.match(await app.focus(), /Stopwatch$/); assert.equal(await run(() => { const r = document.activeElement.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), true);
            }
            assert.equal((await now()).state, 'running'); await app.view('timer'); await app.press('Escape'); await tick(); assert.equal(await run(() => document.body.dataset.activeSub), 'timer');
        });
        await check('BL-G7 a rest day says so on the Timer and in Focus', async () => {
            for (const rest of [{ restDays: [3] }, { dailyGoalByDay: { 0: 4, 1: 4, 2: 4, 3: 0, 4: 4, 5: 4, 6: 4 } }]) {
                await app.seed({ settings_v4: { ...data().settings_v4, ...rest } }); await app.view('timer'); assert.equal(await app.text(F + '[data-f04-do="goal"]'), 'Rest day'); await run(() => Study.session.openFocus()); await tick(); assert.match(await app.text('.f04-foot'), /^Rest day/); await run(() => toggleFocusMode()); await tick();
            }
            await app.seed(); await app.view('timer'); assert.equal(await app.text(F + '[data-f04-do="goal"]'), 'Daily goal 4h');
        });
        await check('BL-D34 Turn on starts the reminders once the browser allows them', async () => {
            for (const answer of ['granted', 'denied']) {
                await app.seed(); await run(answer => { window.Notification = /** @type {any} */(Object.assign(function () {}, { permission: 'default', requestPermission: async () => window.Notification.permission = answer })); }, answer); await app.view('timer');
                await run(() => { window.asked = 0; const was = initializeNotifications; initializeNotifications = () => { asked++; was(); }; }); await page.locator(F + 'details[data-key="f04-options"] summary').click(); await tick(); await at('allow').focus(); await app.press('Enter'); await tick();
                assert.equal(await run(() => asked), answer === 'granted' ? 1 : 0); assert.match(await last(), answer === 'granted' ? /Notifications on/ : /blocked/); assert.equal(await run(() => document.activeElement.tagName), 'SUMMARY');
            }
            await app.reload();
        });
        await check('BL-D9 the task linked to the running block is selected, unless it is done', async () => {
            const links = [{ id: 'l1', type: 'task-block', from: { kind: 'task', id: 2 }, to: { kind: 'block', id: '2027-01-13~w2' }, createdAt: 1 }];
            await app.seed({ study_links_v1: links }); await app.view('timer'); const task = page.locator(F + '[data-f04="task"]'); assert.equal(await task.inputValue(), '2'); await press('begin'); assert.deepEqual(await run(() => { const c = Study.session.current(); return [c.taskId, c.blockId]; }), [2, 'w2']); await press('discard');
            await run(() => { todos.find(x => x.id === 2).completed = true; saveTodosState(); }); await tick(); await run(() => updateFocusMode()); await app.reload(); await app.view('timer'); assert.equal(await task.inputValue(), ''); assert.equal(await page.locator(F + '[data-f04="subject"]').inputValue(), 'SKYTEST');
        });
        await check('BL-D33 unticking Task done leaves the task open and unmarked', async () => {
            await app.seed(); await run(() => Study.session.start({ taskId: 2 })); await tick(180500); await run(() => Study.session.finish()); await app.view('timer'); const box = page.locator(F + '[data-f04="taskdone:2"]'), task = async () => (await app.store('todosState_v4')).todos.find(x => x.id === 2);
            await box.focus(); await app.press('Space'); await tick(); assert.equal((await task()).completed, true); await box.focus(); await app.press('Space'); await tick(); assert.equal((await task()).completed, false); assert.ok(!(await task()).notDone); assert.equal(await box.isChecked(), false);
        });
        await check('BL-D5 Undo after the session ended by itself takes back the start first, names the time and can bring it back', async () => {
            await app.seed(); await run(() => { createTasks({ task: 'Cloud map', subjects: ['SKYTEST'], priority: 'medium', kind: 'study' }); Study.session.start({ taskId: todos.find(x => x.task === 'Cloud map').id, minutes: 25 }); }); await tick(26 * 60000); assert.equal((await now()).state, 'ended'); await clear();
            const has = () => run(() => todos.some(x => x.task === 'Cloud map')); await run(() => document.activeElement.blur()); await page.keyboard.press('Control+z'); await tick();
            assert.equal(await now(), null); assert.equal(await has(), true); assert.match(await last(), /25 min of "Cloud map" not saved Put it back/); assert.ok(!/not undone/.test(await last()));
            await page.locator('#toastContainer .toast-action', { hasText: 'Put it back' }).click(); await tick(); assert.equal((await now()).state, 'ended'); assert.equal((await now()).countedSec, 1500);
            await run(() => Study.session.finish()); await tick(); assert.equal((await app.store('study_sessions_v1')).length, 6); await app.undo(); assert.equal((await now()).state, 'ended'); assert.equal(await has(), true);
            await app.undo(); assert.equal(await now(), null); await app.undo(); assert.equal(await has(), false);
        });
        await check('BL-D5 Undo after a step change takes back a pause, and leaves the session alone for other changes', async () => {
            await app.seed(); await run(() => Study.session.start({ subject: 'SKYTEST', method: '1/12/5' })); await tick(30000); await run(() => { Study.session.pause(); Study.session.resume(); }); await tick(40000); assert.equal((await now()).step, 'process');
            await run(() => { toggleComplete(2); }); await tick(); await app.undo(); assert.equal((await now()).step, 'process'); assert.equal((await now()).state, 'running'); await clear();
            await app.undo(); assert.equal((await now()).state, 'paused'); await app.undo(); assert.equal((await now()).state, 'running'); assert.equal((await now()).step, 'process'); assert.ok(!/not undone/.test(await last())); await app.undo(); assert.equal(await now(), null);
        });
        await check('BL-D5 a start that the full browser refuses starts nothing and says so', async () => {
            await app.seed(); await clear(); const ok = await run(() => { const p = Storage.prototype, set = p.setItem; p.setItem = function (k, v) { if (k === 'study_live_session_v1') throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; try { return Study.session.start({ taskId: 2 }); } finally { p.setItem = set; } });
            await tick(); assert.equal(ok, false); assert.equal(await now(), null); assert.match(await last(), /Not saved/);
        });
        finish(app);
    } finally { await browser.close(); }
})();
