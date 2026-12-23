// Backlog checks for search, navigation and the capture palette. PART=1 or 2 runs one half.
const { assert, chromium, start, suite, task } = require('./bl-fixture.cjs');
const part = process.env.PART;
(async () => {
    const browser = await chromium.launch(), { check: base, finish } = suite(), apps = [];
    // A stand-in for browser notifications. Allow answers after 300 ms.
    const alerts = (app, permission) => app.run(p => {
        if (p === 'none') { delete window.Notification; } else {
            class N { constructor(title) { (window.sentAlerts ??= []).push(title); } close() {} }
            N.permission = p; N.requestPermission = () => new Promise(done => setTimeout(() => { N.permission = 'granted'; done('granted'); }, 300));
            window.Notification = N;
        }
        updateNotificationUI();
    }, permission);
    try {
        const app = await start(browser); apps.push(app);
        const { page, run, tick, press } = app;
        const find = async text => { await run(q => Study.finder.open(q), text); await tick(250); };
        const shut = () => run(() => { Study.ui.closePopover(); Study.finder.close(); sessionStorage.clear(); });
        const rows = text => run(q => Study.finder.rows(q), text);
        const chips = () => run(() => [...document.querySelectorAll('.f12-row.selected [data-chip]')].filter(b => b.getClientRects().length).map(b => b.textContent.trim()));
        const chip = async name => { await page.locator('.f12-row.selected [data-chip]').filter({ hasText: name }).first().click(); await tick(150); };
        const pick = async name => { await page.locator('.st-popover button').filter({ hasText: name }).first().click(); await tick(250); };
        const active = () => run(() => { const e = document.activeElement; return e?.dataset.ask || e?.dataset.do || e?.id || e?.dataset.f12 || e?.tagName; });
        const line = () => page.locator('#commandInput').inputValue();
        const bell = page.locator('.tpush-navbell').first(), box = page.locator('.f12-reminders');
        const openBell = async () => { await run(() => Study.ui.closePopover()); await bell.click(); await tick(200); return box.innerText(); };
        const set = async (values, smart = {}) => { await run(([v, s]) => { Object.assign(settings, v); Object.assign(smartFeatures, s); Study.write('settings_v4', settings); }, [values, smart]); await tick(200); };

        // Each check starts with every dialog closed, so one failure cannot cause the next.
        const check = (name, fn) => base(name, async () => { await shut(); await run(() => document.querySelectorAll('dialog.st-dialog[open] .st-close').forEach(b => b.click())); await tick(200); await fn(); });
        if (!part || part === '1') {
            await check('BL-D10 a plain line shows every default before it saves', async () => {
                await find('buy milk'); assert.deepEqual(await chips(), ['No date', 'Medium priority', 'No subject', 'Other list']);
                await press('Enter'); const t = (await app.store('todosState_v4')).todos.find(x => x.task === 'buy milk');
                assert.deepEqual([t.dueDate, t.priority, t.subject, t.kind], [null, 'Medium', 'Other', 'other']);
                await app.undo(); assert.equal((await app.store('todosState_v4')).todos.some(x => x.task === 'buy milk'), false);
            });
            await check('BL-D10 each default is changed by its chip and saves', async () => {
                await find('field report'); await chip('No date'); await pick('Tomorrow'); await chip('Medium priority'); await pick('High'); await chip('No subject'); await pick('PHY110'); await chip('Study list'); await pick('Other list');
                assert.equal(await active(), 'commandInput'); const seen = (await chips()).join(' '); for (const w of ['Thu, Jan 14', 'High', 'PHY110', 'Other list']) assert.ok(seen.includes(w), w + ' in ' + seen);
                await press('Enter'); const t = (await app.store('todosState_v4')).todos.find(x => x.task === 'field report');
                assert.deepEqual([t.dueDate, t.priority, t.subject, t.kind], ['2027-01-14', 'High', 'PHY110', 'other']); await app.undo();
            });
            await check('BL-D10 No date is an explicit choice that replaces a typed date', async () => {
                await find('mth401 sheet due fri'); await chip('Fri, Jan 15'); assert.match(await app.text('.st-popover'), /No date/); await pick('No date');
                assert.equal(await line(), 'mth401 sheet no date'); assert.ok((await chips()).includes('No date')); await press('Enter');
                assert.equal((await app.store('todosState_v4')).todos.find(x => x.task === 'sheet').dueDate, null); await app.undo();
            });
            await check('BL-D10 Pick a date takes a calendar date, and Escape keeps the line', async () => {
                await find('essay'); await chip('No date'); await pick('Pick a date'); await press('Escape'); assert.equal(await line(), 'essay'); assert.equal(await page.locator('#commandOverlay.active').count(), 1);
                await chip('No date'); await pick('Pick a date'); await page.locator('.f12-date input').fill('2028-02-29'); await page.locator('.f12-date button').click(); await tick(200);
                assert.equal(await line(), 'essay 2028-02-29'); assert.ok((await chips()).some(c => /Feb 29, 2028/.test(c)));
            });
            await check('BL-D10 a repeat or a time names the date it will get', async () => {
                await find('gym every mon'); assert.ok((await chips()).includes('Mon, Jan 18')); await find('gym every mon no date'); assert.ok((await chips()).includes('Mon, Jan 18'));
                await find('call lab 17:00'); assert.ok((await chips()).includes('Wed, Jan 13'));
            });
            await check('BL-D10 the chosen list does not leak into the next line', async () => {
                await find('mth401 one'); await chip('Study list'); await pick('Other list'); await find('mth401 two'); assert.ok((await chips()).includes('Study list'));
            });
            await check('BL-D10 the other rows and the Today field say the defaults too', async () => {
                await find('marks'); assert.match(await page.locator('.f12-row.last').innerText(), /No date, Medium priority, No subject, Other list/); await shut();
                await run(() => v8GoTo('today')); await tick(); await page.fill('#v8CaptureInput', 'buy milk'); assert.match(await app.text('#v8CapturePreview'), /No date, Medium priority/); await page.fill('#v8CaptureInput', '');
            });
            await check('BL-D10 chips are reached with the right arrow and left with Escape', async () => {
                await find('buy milk'); await press('ArrowRight'); assert.match(await app.focus(), /Date: No date, set by default/); await press('ArrowRight'); assert.match(await app.focus(), /Priority: Medium/);
                await press('Enter'); assert.equal(await page.locator('.st-popover').count(), 1); await press('Escape'); assert.match(await app.focus(), /Priority/); await press('Escape'); assert.equal(await active(), 'commandInput');
            });
            await check('BL-D10 a focus command names an unknown code and offers ways on', async () => {
                await find('start XYZ999 30'); const text = await app.text('.f12-row.selected');
                for (const w of ['No subject called XYZ999', 'Use SKYTEST', 'Create XYZ999', 'Start free study', 'Start 30 min']) assert.ok(text.includes(w), w);
                await press('Enter'); assert.equal(await active(), 'use'); assert.equal(await app.store('study_live_session_v1'), null);
                await page.locator('.selected [data-code=SKYTEST]').click(); await tick(); assert.equal(await line(), 'start SKYTEST 30'); assert.equal((await rows('start SKYTEST 30'))[0].problem, '');
            });
            await check('BL-D10 the closest code comes first', async () => { await find('start MTH410 25'); assert.equal(await page.locator('.selected [data-f12=use]').first().innerText(), 'Use MTH401'); });
            await check('BL-D10 free study starts for the typed length', async () => {
                await find('start XYZ999 30'); await page.locator('.selected [data-f12=free]').click(); await tick(); const l = await run(() => Study.session.current());
                assert.equal(l.subjectId, 's-other'); assert.equal(l.plannedSec, 1800); await run(() => Study.session.cancel()); await tick();
            });
            await check('BL-D10 Create makes the subject and the line then runs', async () => {
                await find('start XYZ999 30'); await page.locator('.selected [data-f12=create]').click(); await tick(); const form = page.locator('dialog.st-dialog[open]').last();
                assert.equal(await form.locator('[name=code]').inputValue(), 'XYZ999'); await form.getByRole('button', { name: 'Add subject' }).click(); await tick();
                assert.equal((await rows(await line()))[0].problem, ''); assert.equal(await active(), 'commandInput'); await shut(); await app.undo();
            });
            await check('BL-D10 a card without an answer asks for it in place', async () => {
                await find('card skytest | Highest cloud'); assert.match(await app.text('.f12-row.selected'), /Highest cloud\s+Add an answer/); await press('Enter'); assert.equal(await active(), 'answer');
                await press('Enter'); assert.match(await app.text('.f12-note'), /Type the answer/); await page.keyboard.type('Cirrus'); await press('Enter');
                assert.ok(Object.values((await app.store('studypro_v7_srs')).SKYTEST).some(c => c.front === 'Highest cloud' && c.back === 'Cirrus')); await app.undo();
                assert.ok(!Object.values((await app.store('studypro_v7_srs')).SKYTEST).some(c => c.front === 'Highest cloud'));
            });
            await check('BL-D10 a card line is built from subject to answer', async () => {
                await find('card'); await page.locator('.selected [data-f12=pick]').click(); await tick(150); await pick('MTH401'); await press('Enter'); assert.equal(await active(), 'question');
                await page.keyboard.type('What is a set'); await press('Enter'); assert.equal(await active(), 'answer'); assert.equal(await line(), 'card MTH401 | What is a set | '); await press('Escape'); assert.equal(await active(), 'commandInput');
                await find('card MTH401 | Q | A'); assert.match(await app.text('.f12-row.selected'), /Q\s+A/);
            });
            await check('BL-G2 the typing guide lists subjects, weekdays, dates and priority', async () => {
                assert.equal((await rows('examples'))[0].title, 'What you can type'); await find('examples'); await press('Enter'); await tick();
                const text = await app.text('.f12-lines'); for (const w of ['thurs', 'friday', '!high', 'no date', '25/12', 'every weekday']) assert.ok(text.includes(w), w);
                const bad = await run(() => [...document.querySelectorAll('.f12-lines section:first-child code')].map(c => c.textContent).filter(t => { const r = Study.finder.rows(t)[0]; return r.kind !== 'capture' || /^(No subject called|Add )/.test(r.problem); })); assert.deepEqual(bad, []);
                await press('Escape');
            });
            await check('BL-D10 "add task" inside an exam line stays part of the exam', async () => {
                for (const q of ['skytest ete add task notes', 'skytest ete 20 feb add task notes']) assert.equal((await rows(q))[0].reading, 'exam', q);
                assert.equal((await rows('add task skytest ete notes'))[0].reading, 'task'); assert.equal((await rows('skytest ete revise chapter 2'))[0].reading, 'task');
                await find('skytest ete add task notes'); await press('Enter'); assert.match(await app.focus(), /Add a date/); await shut();
            });
        }
        if (!part || part === '2') {
            await check('BL-INV4 the bell states each permission and what is on', async () => {
                await alerts(app, 'default'); let text = await openBell(); assert.match(text, /Nothing is sent yet/); assert.match(text, /Turned on: block starts/); assert.ok(await box.locator('[data-do=allow]').count());
                await alerts(app, 'denied'); text = await openBell(); assert.match(text, /blocks notifications for this page/); assert.equal(await box.locator('[data-do=allow],[data-do=test]').count(), 0);
                await alerts(app, 'none'); assert.match(await openBell(), /This browser has no notifications/);
                await alerts(app, 'granted'); text = await openBell(); assert.match(text, /arrive while this app is open/); assert.match(text, /Next: 10:2\d, /); assert.doesNotMatch(text, /Nothing else is needed/);
            });
            await check('BL-INV4 with every reminder off it says that nothing is sent', async () => {
                await alerts(app, 'granted'); await set({ notifyBlockStart: false, notifyBreaks: false, reminderBefore: 0 }, { breakReminders: false }); const text = await openBell();
                assert.match(text, /every reminder is off\. Nothing will be sent/); assert.doesNotMatch(text, /Reminders arrive|Next:/); assert.equal((await rows('reminders'))[0].detail, 'Allowed, but every reminder is off');
                await box.locator('[data-do=choose]').click(); await tick(500); assert.equal(await run(() => document.body.dataset.activeSub), 'settings');
                await set({ notifyBlockStart: true, notifyBreaks: true, reminderBefore: 5 }, { breakReminders: true });
            });
            await check('BL-INV4 Allow keeps the panel open with the new state and the focus inside', async () => {
                await run(() => jump('today')); await tick(); await alerts(app, 'default'); await openBell(); await box.locator('[data-do=allow]').focus(); await press('Enter'); await tick(900);
                assert.match(await box.innerText(), /Reminders arrive while this app is open/); assert.equal(await active(), 'test'); await press('Enter'); await tick(); assert.equal(await box.count(), 1); assert.ok((await run(() => window.sentAlerts)).includes('Test Notification'));
                await press('Escape'); assert.match(await app.focus(), /tpush-navbell/);
            });
            await check('BL-D35 search finds the places that had no command', async () => {
                const want = { notes: /^Notes$/, bell: /^Reminders$/, more: /^Settings$/, archive: /^Archived/, reminders: /^Reminders$/, stopwatch: /stopwatch/i, 'quick break': /break/i, backup: /backup/i, restore: /Import a backup|Restore/, distractions: /^Distractions$/, apps: /another app/ };
                for (const [q, title] of Object.entries(want)) { const r = (await rows(q))[0]; assert.notEqual(r.kind, 'capture', q); assert.match(r.title, title, q); assert.ok(r.detail, q + ' says where it goes'); }
            });
            await check('BL-D35 notes opens Logs on notes, stopwatch opens Timer', async () => {
                await find('notes'); await press('Enter'); await tick(500); assert.equal(await run(() => document.body.dataset.activeSub), 'logs'); assert.equal(await run(() => document.querySelector('[data-feature=F10] [data-kind=notes]').getAttribute('aria-pressed')), 'true');
                assert.match(await app.focus(), /Notes/); await find('stopwatch'); await press('Enter'); await tick(500); assert.equal(await run(() => document.body.dataset.activeSub), 'timer');
            });
            await check('BL-D35 every command and record says where it goes', async () => {
                const bare = (await rows('')).filter(r => r.kind === 'command' && !r.detail && !r.problem).map(r => r.title); assert.deepEqual(bare, []);
                await find('cloud'); assert.match(await page.locator('#commandResults').innerText(), /Note in Logs/); assert.match(await page.locator('#commandResults').innerText(), /Card in Flashcards/); await shut();
            });
            await check('BL-D35 a hidden section is found, opens for the visit and can be turned on', async () => {
                await run(() => { v8NavDisable('srs'); }); await tick(); let r = (await rows('flashcards'))[0]; assert.match(r.detail, /^Hidden\. Opens for this visit/);
                await find('flashcards'); await press('ArrowRight'); await page.locator('.f12-row', { hasText: 'Turn Flashcards back on' }).click(); await tick(); assert.ok(!(await app.store('v8_nav_prefs')).off.srs);
                await run(() => { v8NavDisable('srs'); }); await find('flashcards'); await press('Enter'); await tick(500); assert.equal(await run(() => document.body.dataset.activeSub), 'srs');
                await page.locator('#f12Visit button').focus(); await press('Enter'); await tick(); assert.ok(!(await app.store('v8_nav_prefs')).off.srs); assert.match(await app.focus(), /v8-sub-item.*Flashcards/);
            });
            await check('BL-D35 a section move says its position, keeps the row and undoes', async () => {
                await run(() => Study.finder.arrange()); await tick(); await page.evaluate(() => { window.heard = []; new MutationObserver(() => heard.push(document.querySelector('.st-say:not(.f12-live)').textContent)).observe(document.querySelector('.st-say:not(.f12-live)'), { childList: true, characterData: true, subtree: true }); });
                await page.locator('#v8NavTools [data-id=timer] .f12-grip').focus(); await press('Alt+ArrowUp'); await tick(300);
                assert.equal(await run(() => heard.at(-1)), 'Timer moved to position 2 of 6'); assert.equal(await run(() => document.activeElement.closest('[data-id]').dataset.id), 'timer');
                assert.ok((await app.toast()).some(t => t.includes('Timer moved to position 2 of 6')));
                await page.locator('#v8NavTools [data-k="up:timer"]').click(); await tick(300); assert.equal(await run(() => heard.at(-1)), 'Timer moved to position 1 of 6'); assert.equal(await run(() => document.activeElement.closest('[data-id]').dataset.id), 'timer');
                await app.undo(); await app.undo(); await press('Escape'); assert.equal((await run(() => v8Nav.ordered('plan').map(x => x.id)))[0], 'schedule');
            });
            await check('BL-D12 search ignores accents both ways', async () => {
                await run(() => { Study.undo.run('t', () => { quickNotes.unshift({ id: 77, text: 'Résumé for the café visit', subject: 'General', createdAt: new Date().toISOString() }); saveQuickNotes(); }); }); await tick();
                assert.equal((await rows('resume for the cafe visit'))[0].id, 'note:77'); assert.equal((await rows('résumé'))[0].id, 'note:77'); assert.equal((await rows('Márks'))[0].id, 'section:marks'); await app.undo();
            });
            await check('BL-D33 the shortcuts sheet scrolls by keyboard and has a name', async () => {
                await run(() => Study.finder.help()); await tick(); const body = page.locator('dialog.st-dialog[open] .st-body');
                assert.equal(await body.getAttribute('tabindex'), '0'); assert.equal(await body.getAttribute('aria-label'), 'Keyboard shortcuts'); assert.equal(await body.getAttribute('role'), 'region');
                await page.setViewportSize({ width: 1024, height: 640 }); await body.focus(); await page.keyboard.press('End'); await page.waitForTimeout(400); assert.ok(await body.evaluate(b => b.scrollTop) > 0); await press('Escape'); await page.setViewportSize({ width: 1440, height: 960 });
            });
            await check('BL-G5 notices name the note, the place and the section', async () => {
                await find('note Ask about radar'); await press('Enter'); assert.ok((await app.toast()).some(t => t.includes('"Ask about radar" saved as a note'))); await app.undo();
                await run(() => { v8NavDisable('srs'); v8NavDisable('analytics'); v8NavDisable('logs'); }); await tick(); assert.ok((await app.toast()).some(t => t.includes('Logs is the last section in Review, so it stays')));
                await app.undo(); await app.undo(); await run(() => localStorage.setItem('study_recent_v1', '[]')); await run(() => Study.bump?.()); await app.reload(); await find('marks'); await press('Enter'); await tick(400);
                await find(''); await press('ArrowRight'); await page.locator('.f12-row', { hasText: 'Forget this place' }).click(); await tick(); assert.ok((await app.toast()).some(t => t.includes('"Marks" left the recent places'))); await shut();
            });
            const small = await start(browser, { width: 390, theme: 'light', extra: { todosState_v4: { todos: [task(1, 'Undated reading')] } } }); apps.push(small);
            await check('BL-D10 at 390 px the chips, the answer field and the offers fit and are 44 px tall', async () => {
                for (const q of ['finish the very long reading about concurrency control and locking', 'start XYZ999 30', 'card skytest | Highest cloud']) {
                    await small.run(t => Study.finder.open(t), q); await small.tick(300);
                    assert.ok(await small.run(() => [...document.querySelectorAll('.f12-row.selected .f12-chips :is(button,input)')].filter(b => b.getClientRects().length).length >= 2), q);
                    const bad = await small.run(() => [...document.querySelectorAll('.f12-row.selected .f12-chips :is(button,input)')].filter(b => b.getClientRects().length).flatMap(b => { const r = b.getBoundingClientRect(); return r.height < 43.5 || r.right > innerWidth ? [b.textContent + ' ' + Math.round(r.height) + ' ' + Math.round(r.right)] : []; }));
                    assert.deepEqual(bad, [], q);
                }
            });
        }
        finish(...apps);
    } finally { await browser.close(); }
})();
