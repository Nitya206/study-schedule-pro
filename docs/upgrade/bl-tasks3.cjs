// Backlog checks for Tasks, part 3: the faults that the review of pass 4 found.
const { assert, chromium, start, suite, task, session } = require('./bl-fixture.cjs');
const F = '[data-feature="F03"] ', row = id => F + `.f03-row[data-id="${id}"]`;
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    const open = async options => { const a = await start(browser, options); apps.push(a); return a; };
    try {
        const app = await open(), { run, page: p } = app;
        const seed = async (list, more = {}) => { await app.seed({ ...(list && { todosState_v4: { todos: list } }), ...more }); await app.view('todos'); };
        const get = id => run(id => todos.find(t => String(t.id) === String(id)), id);
        const click = async (sel, ms) => { await (typeof sel === 'string' ? p.locator(sel).first() : sel).click(); await app.tick(ms); };
        const last = async () => (await app.toast()).at(-1) || '';
        const said = () => run(() => [...document.querySelectorAll('[aria-live]')].map(e => e.textContent).join(' '));
        const act = async (id, label) => { await run(([id, label]) => Study.actions.for('task', id).find(a => a.label === label).run(), [id, label]); await app.tick(700); };
        const menu = async (id, label) => { await click(row(id) + ' .f03-more-btn'); await click(p.getByRole('menuitem', { name: label, exact: true }), 700); };
        const inTop = () => run(() => !![...document.querySelectorAll('dialog[open]')].pop()?.contains(document.activeElement));
        const weekly = { dueDate: '2027-01-13', repeat: { days: [3] }, recurring: 'weekly' };
        const kids = id => run(id => todos.filter(t => t.previousRecurringId === id), id);

        await check('BL-D6 Done and then Undo on Today leaves the task open and due', async () => {
            await app.seed(); await app.view('today');
            await run(() => setTodoDone(2, true)); await app.tick(700); assert.equal((await get(2)).completed, true);
            await run(() => setTodoDone(2, false)); await app.tick(700); let t = await get(2); assert.deepEqual([t.completed, t.notDone], [false, undefined]);
            await app.seed(); await app.view('today'); const done = p.locator('[data-do="done"][aria-label*="Overdue lab file"]').first(); await click(done, 700); assert.equal((await get(3)).completed, true);
            await click(p.locator('[data-do="undone"]').first(), 700); t = await get(3); assert.deepEqual([t.completed, t.notDone], [false, undefined]); assert.match(await last(), /"Overdue lab file" reopened/);
            await app.view('todos'); assert.equal(await p.locator(row(3)).count(), 1); assert.equal(await p.locator(row(3) + ' .fx-badge', { hasText: 'Not done' }).count(), 0);
        });
        await check('BL-D6 unticking Task done after a session leaves the task open, and Mark not done keeps its own state', async () => {
            await app.seed(); await run(() => Study.session.start({ taskId: 2, minutes: 25 })); await app.tick(6 * 60000); await run(() => Study.session.finish()); await app.view('timer');
            const box = p.locator('[data-f04="taskdone:2"]:visible').first(); await box.check(); await app.tick(); assert.equal((await get(2)).completed, true);
            await p.locator('[data-f04="taskdone:2"]:visible').first().uncheck(); await app.tick(); const t = await get(2); assert.deepEqual([t.completed, t.notDone], [false, undefined]);
            await app.view('todos'); await act(2, 'Mark not done'); assert.equal((await get(2)).notDone, true); assert.equal((await get(2)).completed, false);
        });
        await check('BL-D9 reopening a finished repeat takes back its untouched next copy and says so', async () => {
            await seed([task(1, 'Weekly set', weekly), task(2, 'Waits', { ...weekly, dependsOn: 1 })]);
            await act(1, 'Mark done'); const [kid] = await kids(1); assert.equal(kid.dueDate, '2027-01-20'); await act(2, 'Mark done'); assert.equal((await kids(2))[0].dependsOn, kid.id);
            await run(() => toggleComplete(1)); await app.tick(700); assert.equal((await kids(1)).length, 0); assert.equal((await get(1)).completed, false);
            assert.match(await last(), /"Weekly set" reopened\. The next copy due (Wed, Jan 20|Wed,? 20 Jan) was taken back/); assert.equal((await kids(2))[0].dependsOn, 1);
            await app.undo(); assert.equal((await kids(1)).length, 1); assert.equal((await get(1)).completed, true); assert.equal((await kids(2))[0].dependsOn, kid.id);
            await run(() => toggleComplete(1)); await app.tick(700); await app.reload(); assert.equal(await run(() => todos.filter(t => t.task === 'Weekly set').length), 1);
            await act(1, 'Mark done'); assert.equal((await kids(1)).length, 1);
        });
        await check('BL-D9 a next copy with work in it stays, and the message says that it is open too', async () => {
            await seed([task(1, 'Weekly set', { ...weekly, subtasks: [{ id: 's', text: 'Read', completed: true }] })]); await act(1, 'Mark done'); const [kid] = await kids(1);
            await run(id => toggleSubtask(id, 0), kid.id); await app.tick(); await run(() => toggleComplete(1)); await app.tick(700);
            assert.equal((await kids(1)).length, 1); assert.match(await last(), /"Weekly set" reopened\. The copy due .* stays open too/);
        });
        await check('BL-G5 finishing two tasks where one waits names only the finished one, also in the undo message', async () => {
            await seed([task(1, 'Alone'), task(2, 'Held', { dependsOn: 3 }), task(3, 'First')]); await click(F + '[data-act="select"]');
            for (const id of [1, 2]) await click(row(id) + ' .f03-check'); await click(F + '[data-act="bulkdone"]', 700);
            const all = (await app.toast()).join(' | '); assert.match(all, /"Alone" done/); assert.match(all, /1 task still waits for another one: "Held"/); await app.undo();
            assert.match(await last(), /Undone · "Alone" done/); assert.doesNotMatch(await last(), /Held/); assert.equal((await get(1)).completed, false);
            await run(() => Study.undo.run('x', () => {})); await click(F + '[data-act="select"]'); for (const id of [2, 3]) await click(row(id) + ' .f03-check'); await click(F + '[data-act="bulkdone"]', 700); await app.undo(); assert.match(await last(), /2 tasks done: "Held" and "First"/);
        });
        await check('BL-P7 Move takes an overdue task to the date on its row', async () => {
            const late = Array.from({ length: 6 }, (_, i) => task(i + 1, 'Late ' + (i + 1), { dueDate: '2027-01-1' + (i % 3), estimatedMinutes: 120 }));
            await seed(late); await click(F + '[data-act="bannerall"]');
            const shown = await run(() => [...document.querySelectorAll('.f03-overdue li')].map(li => [li.dataset.task, li.querySelector('[data-act="movedate"]').innerText.trim()]));
            assert.ok(new Set(shown.map(x => x[1])).size > 1, 'the rows show several dates'); const [id, date] = shown.at(-1); assert.notEqual(date, shown[0][1]);
            await click(F + `.f03-overdue li[data-task="${id}"] [data-act="move"]`, 700); assert.equal(await run(k => Study.ui.date(k, { weekday: 'short', day: 'numeric', month: 'short' }), (await get(id)).dueDate), date); assert.ok((await last()).includes('moved to ' + date));
        });
        await check('BL-D14 renaming a task renames its planned block in the same undo, and a subject block keeps its name', async () => {
            await seed([task(1, 'Graph sheet'), task(2, 'SKYTEST')]); await run(() => Study.tasks.place(1)); await app.tick(); await click('[data-gap="2"]');
            const block = () => run(() => Object.values(Study.read('study_schedule_dates_v1', { days: {} }).days).flatMap(d => d.blocks || []).map(b => [b.title, b.activity]));
            assert.deepEqual(await block(), [['Graph sheet', 'SKYTEST']]);
            const rename = async (id, to) => { await click(row(id) + ' .f03-title'); await p.locator('.st-inline input').fill(to); await app.press('Enter'); await app.tick(500); };
            await rename(1, 'Tree sheet'); assert.deepEqual(await block(), [['Tree sheet', 'SKYTEST']]); assert.match(await last(), /"Graph sheet" renamed to "Tree sheet"\. 1 planned block follows/);
            const when = await run(() => Object.keys(Study.read('study_schedule_dates_v1').days)[0]); await run(d => Study.open({ feature: 'schedule', date: d }), when); await app.tick(700); assert.match(await app.text('[data-feature="F02"]'), /Tree sheet/); assert.doesNotMatch(await app.text('[data-feature="F02"]'), /Graph sheet/);
            await app.undo(); assert.deepEqual(await block(), [['Graph sheet', 'SKYTEST']]); assert.equal((await get(1)).task, 'Graph sheet');
            await run(() => { const b = Study.links.for('task', 1, 'task-block')[0]; Study.links.add('task-block', { kind: 'task', id: 2 }, b.other); }); await app.view('todos'); await rename(2, 'Other name'); assert.deepEqual(await block(), [['Graph sheet', 'SKYTEST']]);
        });
        await check('BL-D11 Undo inside Templates brings a deleted template back to the list', async () => {
            await seed(null, { customTemplates_v1: [{ id: 'tt-a', name: 'Lab week', tasks: [{ task: 'Read', subject: 'SKYTEST', priority: 'Medium' }] }] }); await run(() => showTodoTemplates()); await app.tick();
            const mine = p.locator('[data-tpl]', { hasText: 'Lab week' }); await mine.locator('summary').click(); await mine.locator('[data-tact="drop"]').click(); await app.tick(); assert.equal(await mine.count(), 0);
            await p.locator('dialog[open] .toast-action', { hasText: 'Undo' }).last().click(); await app.tick(500); assert.equal(await mine.count(), 1); assert.equal(await inTop(), true); await app.press('Escape');
        });
        await check('BL-D11 a template without a name shows the error at the field, with focus on it', async () => {
            await run(() => { createCustomTemplate(); }); await app.tick(); const save = p.locator('dialog[open] footer button', { hasText: 'Save' }).last(); await save.click(); await app.tick();
            const at = () => run(() => { const e = document.activeElement; return [e.getAttribute('aria-invalid'), document.getElementById(e.getAttribute('aria-describedby') || '')?.textContent]; });
            assert.deepEqual(await at(), ['true', 'Enter a name']); assert.equal((await app.toast()).filter(t => /Enter a name/.test(t)).length, 0);
            await app.press('L'); assert.equal((await at())[1], ''); const inputs = p.locator('.f03-tpl li>input'); for (let i = await inputs.count() - 1; i >= 0; i--) await inputs.nth(i).fill('');
            await save.click(); await app.tick(); assert.deepEqual(await at(), ['true', 'Keep at least one task']); await app.press('Escape');
        });
        await check('BL-D33 select mode tells the state of a row, speaks the number, and an opened row says so', async () => {
            await seed([task(1, 'Alpha'), task(2, 'Beta')]); assert.equal(await p.locator(row(1)).getAttribute('aria-expanded'), 'false');
            await p.locator(row(1)).focus(); await app.press('Enter'); assert.equal(await p.locator(row(1)).getAttribute('aria-expanded'), 'true');
            await click(F + '[data-act="select"]'); assert.equal(await p.locator('.f03-open').count(), 0); assert.equal(await p.getByRole('option', { name: 'Alpha' }).getAttribute('aria-selected'), 'false');
            await p.locator(row(1)).focus(); await app.press('Space'); assert.equal(await p.getByRole('option', { name: 'Alpha' }).getAttribute('aria-selected'), 'true'); assert.match(await said(), /1 selected/); assert.equal(await run(() => document.activeElement.dataset.id), '1');
            await app.press('ArrowDown', 'Enter'); assert.match(await said(), /2 selected/); await click(F + '[data-act="select"]'); assert.equal(await p.getByRole('option').count(), 0);
        });
        await check('BL-G5 Not today names the task and keeps focus at its place', async () => {
            await seed(Array.from({ length: 8 }, (_, i) => task(i + 1, 'Task ' + (i + 1), { dueDate: '2027-01-14' }))); const ids = await run(() => [...document.querySelectorAll('.f03-row')].map(r => r.dataset.id));
            await menu(ids[1], 'Not today'); assert.match(await last(), new RegExp('"Task ' + ids[1] + '" hidden for today')); assert.equal(await run(() => document.activeElement.closest('.f03-row')?.dataset.id), ids[2]);
            await app.undo(); assert.equal(await run(() => Study.today.get().notNow.length), 0);
        });
        await check('BL-G3 Fit today says that the daily limit is reached and offers to change it', async () => {
            const one = { settings_v4: { dailyGoal: 1, dailyGoalByDay: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 }, planning: { start: '08:00', end: '22:00' } } };
            await seed([task(1, 'Alpha', { dueDate: '2027-01-14' })], one); await click(F + '[data-act="fit"]'); let text = await app.text('dialog[open] .st-body');
            assert.match(text, /Your daily limit is reached/); assert.match(text, /Your daily goal is 1h, and it is the limit/); assert.doesNotMatch(text, /No task fits in the time left/);
            await click(p.getByRole('button', { name: 'Change the daily goal' })); await p.locator('.f11-goalPop input[data-day="3"]').fill('9'); await app.press('Enter'); await app.tick(500);
            assert.equal(await p.locator('dialog[open] [data-pick]').count(), 1); assert.equal(await inTop(), true); await app.press('Escape');
            await seed([task(1, 'Alpha', { dueDate: '2027-01-14' })], { settings_v4: { ...one.settings_v4, dailyGoalByDay: { 3: 8 }, planning: { start: '08:00', end: '22:00', capMin: 30 } } }); await click(F + '[data-act="fit"]');
            await click(p.getByRole('button', { name: 'Change the daily limit' })); await p.locator('dialog.st-ask[open] input').fill('600'); await app.press('Enter'); await app.tick(500); assert.equal(await run(() => settings.planning.capMin), 600);
            assert.equal(await p.locator('dialog[open] [data-pick]').count(), 1); await app.press('Escape');
            await seed([task(1, 'Alpha', { dueDate: '2027-01-14' })], { settings_v4: { ...one.settings_v4, restDays: [3] } }); await click(F + '[data-act="fit"]'); assert.match(await app.text('dialog[open] .st-body'), /Today is a rest day/); await app.press('Escape');
        });
        await check('BL-D5 removing the only session keeps focus in the sheet', async () => {
            await seed([task(2, 'Due today sheet', { dueDate: '2027-01-13' })]); await click(row(2) + ' .f03-time'); await p.locator('dialog[open] [data-time="drop"]').focus(); await app.press('Enter'); await app.tick(700);
            assert.match(await app.text('dialog[open]'), /No time recorded/); assert.equal(await inTop(), true); assert.match(await app.focus(), /Add time/); await app.press('Escape');
        });
        await check('BL-D34 allowing notifications from a task reminder starts the reminders', async () => {
            await seed([task(1, 'Alpha')]); await run(() => { window.Notification = /** @type {any} */(Object.assign(function () {}, { permission: 'default', requestPermission: async () => { window.Notification.permission = 'granted'; return 'granted'; } })); initializeNotifications(); });
            assert.equal(await run(() => notificationsEnabled), false); await p.locator(row(1)).focus(); await app.press('Enter'); await click(row(1) + ' .f03-open [data-act="reminder"]'); await click('.f03-pop [data-allow]');
            assert.equal(await run(() => notificationsEnabled), true); assert.equal(await p.locator('.f03-pop [data-allow]').count(), 0); assert.equal(await run(() => !!document.activeElement.closest('.f03-pop')), true);
        });
        await check('BL-SPEED deleting 300 archived tasks reads the sessions once', async () => {
            const list = Array.from({ length: 300 }, (_, i) => task(i + 1, 'Old ' + i, { archived: true })), rows = Array.from({ length: 400 }, (_, i) => session('z' + i, 'SKYTEST', '2027-01-05', '09:00', 1, { taskId: i + 1 }));
            await seed([...list, task(999, 'Open one')], { study_sessions_v1: rows });
            const reads = await run(async () => { const was = Study.sessions.list; let n = 0; Study.sessions.list = f => { n++; return was(f); }; clearArchive(); await 0; Study.sessions.list = was; return n; }); await app.tick();
            assert.ok(reads < 20, reads + ' reads'); assert.match(await app.text('dialog.st-ask[open]'), /5h stays in Logs/); await click(p.locator('dialog.st-ask[open] footer button', { hasText: 'Delete 300 tasks' }), 700); assert.equal(await run(() => todos.length), 1); await app.undo(); assert.equal(await run(() => todos.length), 301);
        });
        await check('BL-LOOK task times read as 24-hour times', async () => {
            await seed([task(1, 'Meet guide', { dueDate: '2027-01-14', dueTime: '17:30', reminderAt: '2027-01-14T16:05' })]); await p.locator(row(1)).focus(); await app.press('Enter');
            const text = await app.text(row(1)); assert.match(text, /, 17:30/); assert.match(text, /at 16:05/); assert.doesNotMatch(text, /\d (am|pm)/);
        });

        const mid = await open({ width: 820 });
        await check('BL-D33 at 820 px a press on the title in select mode selects the task', async () => {
            await mid.seed({ todosState_v4: { todos: [task(1, 'Alpha', { dueDate: '2027-01-14' }), task(2, 'Beta')] } }); await mid.view('todos'); const q = mid.page;
            await q.locator(F + '[data-act="select"]').first().click(); await mid.tick(); await q.locator(row(1) + ' .title').click(); await mid.tick(); assert.equal(await q.locator('.st-inline').count(), 0); assert.match(await mid.text('.f03-bulk'), /1 selected/);
            await q.locator(row(1) + ' .fx-meta').click(); await mid.tick(); assert.match(await mid.text('.f03-bulk'), /0 selected/); await q.locator(row(2) + ' .f03-check').click(); await mid.tick(); assert.match(await mid.text('.f03-bulk'), /1 selected/);
        });
        const phone = await open({ width: 390 });
        await check('BL-LOOK at 390 px the ticks in Templates and Fit today are 44 px targets', async () => {
            await phone.seed({ todosState_v4: { todos: [task(1, 'Alpha', { dueDate: '2027-01-14' }), task(2, 'Beta')] }, scheduleState_v4: null, study_sessions_v1: [] }); await phone.view('todos'); const q = phone.page, size = sel => phone.run(sel => [...document.querySelectorAll(sel)].map(e => { const r = (e.closest('label') || e).getBoundingClientRect(); return [r.width, r.height]; }), sel);
            await phone.run(() => showTodoTemplates()); await phone.tick(); await q.locator('[data-tpl="0"] summary').click(); await phone.tick();
            const a = await size('[data-tpl="0"] input[name="on"]'); assert.ok(a.length && a.every(([w, h]) => w >= 44 && h >= 44), JSON.stringify(a)); await phone.press('Escape');
            await phone.run(() => Study.tasks.fit()); await phone.tick(); const b = await size('dialog[open] [data-pick]'); assert.ok(b.length && b.every(([w, h]) => w >= 44 && h >= 44), JSON.stringify(b)); assert.ok(await phone.run(() => document.documentElement.scrollWidth <= innerWidth)); await phone.press('Escape');
            await q.locator(F + '[data-act="select"]').first().click(); await phone.tick(); await q.locator(row(1) + ' .title').click(); await phone.tick(); assert.match(await phone.text('.f03-bulk'), /1 selected/);
        });
        finish(...apps);
    } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
