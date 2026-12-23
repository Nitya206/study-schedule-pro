// Backlog checks for Tasks, part 2: earlier tasks, repeats, templates, the archive and messages.
const { assert, chromium, start, suite, task, block, session } = require('./bl-fixture.cjs');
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
        const act = async (id, label) => { await run(([id, label]) => Study.actions.for('task', id).find(a => a.label === label).run(), [id, label]); await app.tick(700); };
        const openRow = async id => { await p.locator(row(id)).focus(); await app.press('Enter'); };

        await check('BL-INV2 the earlier-task list marks the choice, shows status and the rule, and refuses a loop with its reason', async () => {
            const many = Array.from({ length: 30 }, (_, i) => task(100 + i, 'Extra ' + i));
            await seed([task(1, 'First', { dueDate: '2027-01-14' }), task(2, 'Second', { dependsOn: '1' }), task(3, 'Third', { dependsOn: 2 }), task(4, 'Finished one', { completed: true }), ...many]);
            await openRow(2); const button = p.locator(row(2) + ' .f03-open [data-act="after"]'); assert.equal(await button.getAttribute('aria-label'), 'Earlier task. First'); assert.match(await app.text(row(2) + ' .f03-open'), /Open\. It has to be finished first/);
            await click(button); assert.match(await app.text('.f03-after'), /has to be finished first\. This one can be started before it, but not finished/);
            const item = name => p.locator('.f03-pick-list button', { hasText: name });
            assert.equal(await p.locator('.f03-pick-list [data-on]').count(), 32); assert.equal(await item('First').getAttribute('aria-pressed'), 'true'); assert.match(await item('First').innerText(), /Chosen\. Open, due tomorrow/);
            assert.equal(await item('Third').getAttribute('aria-disabled'), 'true'); assert.match(await item('Third').innerText(), /already waits for this task/);
            await item('Third').click({ force: true }); assert.equal(await p.locator('.f03-after').count(), 1); assert.equal((await get(2)).dependsOn, '1');
            await p.locator('.f03-after input').fill('finished'); assert.match(await item('Finished one').innerText(), /Done\. Nothing to wait for/);
            await p.locator('.f03-after input').fill('extra 29'); await click(item('Extra 29')); assert.equal((await get(2)).dependsOn, 129); assert.match(await last(), /"Second" waits for "Extra 29"/);
            await app.undo(); await click(row(2) + ' .f03-open [data-act="after"]'); await click('.f03-after [data-none]'); assert.equal((await get(2)).dependsOn, undefined); assert.match(await last(), /"Second" no longer waits for "First"/);
        });
        await check('BL-D9 names of the repeat, reminder and earlier-task buttons hold their value', async () => {
            await seed([task(1, 'A', { dueDate: '2027-01-15', repeat: { days: [5] }, recurring: 'weekly' })]); await openRow(1);
            const names = await run(() => ['repeat', 'reminder', 'after'].map(a => document.querySelector('.f03-open [data-act="' + a + '"]').getAttribute('aria-label')));
            assert.deepEqual(names, ['Repeat. Every Fri', 'Reminder. No reminder', 'Earlier task. Nothing']);
        });
        await check('BL-INV2 an archived or not-done earlier task holds nothing up, says so and clears', async () => {
            await seed([task(1, 'Old one', { archived: true }), task(2, 'Second', { dependsOn: 1 }), task(3, 'Crossed', { notDone: true }), task(4, 'Fourth', { dependsOn: 3 }), task(5, 'Open one'), task(6, 'Sixth', { dependsOn: 5 })]);
            assert.match(await app.text(row(2)), /"Old one" was archived, so this can go ahead/); assert.match(await app.text(row(4)), /"Crossed" was marked not done, so this can go ahead/);
            await click(row(6) + ' .f03-check'); assert.equal((await get(6)).completed, false); assert.match(await last(), /Finish "Open one" first/);
            await click(row(4) + ' [data-act="clearafter"]'); assert.equal((await get(4)).dependsOn, undefined);
            await click(row(2) + ' .f03-check', 700); assert.equal((await get(2)).completed, true);
        });
        await check('BL-D9 passed repeat dates are named, kept on the new copy, and today can be chosen', async () => {
            await seed([task(1, 'Daily sheet', { dueDate: '2027-01-08', repeat: { days: [0, 1, 2, 3, 4, 5, 6] }, recurring: 'daily' })]);
            await click(row(1) + ' .f03-check', 700); assert.match(await last(), /"Daily sheet" done\. 4 repeat dates passed, next is Thu/);
            const kid = () => run(() => todos.find(t => t.previousRecurringId === 1)), k = await kid(); assert.deepEqual([k.dueDate, k.missed], ['2027-01-14', ['2027-01-09', '2027-01-10', '2027-01-11', '2027-01-12']]);
            await openRow(k.id); assert.match(await app.text(row(k.id) + ' .f03-open'), /4 dates passed\s+(9 Jan|Jan 9)/);
            await click(row(k.id) + ' [data-act="usetoday"]'); assert.equal((await kid()).dueDate, '2027-01-13'); await app.undo(); assert.equal((await kid()).dueDate, '2027-01-14');
            await app.undo(); assert.equal(await kid(), undefined); assert.equal((await get(1)).completed, false);
            await click(row(1) + ' .f03-check', 700); await click(p.locator('#toastContainer .toast-action', { hasText: 'Set to today' })); const t = await kid(); assert.equal(t.dueDate, '2027-01-13');
            await app.reload(); await app.view('todos'); await click(row(t.id) + ' .f03-check', 700); assert.match(await last(), /done\. Next is Thu/); assert.equal((await run(id => todos.find(x => x.previousRecurringId === id), t.id)).missed, undefined);
        });
        await check('BL-D9 a new copy follows a repeating earlier task, and drops a finished one by name', async () => {
            const every = { dueDate: '2027-01-13', repeat: { days: [3] }, recurring: 'weekly' };
            await seed([task(1, 'Do lab', every), task(2, 'Write lab', { ...every, dependsOn: 1 }), task(3, 'Buy file', { completed: true }), task(4, 'Fill file', { ...every, dependsOn: 3 })]);
            await act(1, 'Mark done'); await act(2, 'Mark done'); await act(4, 'Mark done'); assert.match(await last(), /It no longer waits for "Buy file"/);
            const kids = await run(() => Object.fromEntries(todos.filter(t => t.previousRecurringId).map(t => [t.previousRecurringId, [t.id, t.dependsOn ?? null, t.dueDate]])));
            assert.equal(kids[2][1], kids[1][0]); assert.equal(kids[4][1], null); assert.equal(kids[1][2], '2027-01-20');
        });

        await check('BL-G3 a template shows date, priority and category, and saves what is on screen', async () => {
            await seed(); await run(() => showTodoTemplates()); await app.tick(); await click('[data-tpl="0"] summary');
            const text = await app.text('[data-tpl="0"]'); assert.match(text, /Due date for all\s+Today, Wed/);
            assert.deepEqual(await run(() => [...document.querySelectorAll('[data-tpl="0"] select[name=priority],[data-tpl="0"] select[name=category]')].map(s => s.value)), ['Medium', 'revision', 'High', 'practice', 'Medium', 'reading']);
            await click('[data-tpl="0"] [data-tact="dueall"]'); await click('.f03-pop [data-date=""]'); await click('[data-tpl="0"] [data-n="1"] [data-tact="due"]'); await click('.f03-pop [data-date="2027-01-14"]');
            await p.locator('[data-tpl="0"] [data-n="0"] select[name="priority"]').selectOption('Low'); await p.locator('[data-tpl="0"] [data-n="2"] input').uncheck(); await app.tick(); assert.equal(await run(() => todos.length), 7);
            assert.match(await app.text('[data-tpl="0"] [data-tact="add"]'), /Add 2 tasks/); await click('[data-tpl="0"] [data-tact="add"]');
            const made = await run(() => todos.filter(t => t.id > 7).map(t => [t.dueDate, t.priority, t.category])); assert.deepEqual(made.sort(), [['2027-01-14', 'High', 'practice'], [null, 'Low', 'revision']].sort());
            assert.match(await last(), /2 tasks from "Daily Practice" added/); await app.undo(); assert.equal(await run(() => todos.length), 7);
        });
        await check('BL-D11 a new template says so, and its messages carry its name', async () => {
            await run(() => showTodoTemplates()); await app.tick(); await click(p.locator('dialog[open] footer button', { hasText: 'New template' }));
            const top = p.locator('dialog[open]').last(); assert.equal(await top.locator('h2').innerText(), 'New template'); assert.ok(await top.locator('.f03-tpl li').count() > 1);
            await top.locator('[data-name]').fill('Lab week'); await top.locator('[data-drop="0"]').click(); await app.tick(); assert.match(await run(() => document.activeElement.getAttribute('aria-label')), /Task 1/);
            await top.locator('footer button', { hasText: 'Save' }).click(); await app.tick(); assert.match(await last(), /Template "Lab week" saved/);
            const at = await run(() => todoTemplates.length - 1); await p.locator(`[data-tpl="${at}"]`).evaluate(x => { x.open = true; }); await click(`[data-tpl="${at}"] [data-tact="drop"]`); assert.match(await last(), /Template "Lab week" deleted/);
            await p.locator('dialog[open] .toast-action').last().click(); await app.tick(); assert.equal(await run(() => Study.read('customTemplates_v1').length), 1); await app.press('Escape');
        });

        const past = [task(1, 'Résumé draft', { archived: true }), task(2, 'Lab file', { archived: true }), task(3, 'Lab quiz', { archived: true }), task(4, 'Open one')];
        await check('BL-G4 the archive searches, counts and names what it changes', async () => {
            await seed(past); await run(() => showArchive()); await app.tick(); assert.match(await app.text('.f03-archtop'), /3 archived tasks/);
            await p.locator('#f03Arch').fill('resume'); await app.tick(); assert.match(await app.text('.f03-archtop'), /1 of 3 archived tasks matches/); await click('dialog[open] [data-arch="restore"]'); assert.match(await last(), /"Résumé draft" restored/); assert.match(await app.text('dialog[open]'), /No archived task matches/);
            await p.locator('#f03Arch').fill('lab'); await app.tick(); await click('dialog[open] [data-arch="drop"]'); assert.match(await last(), /"Lab file" removed/); assert.equal(await run(() => document.activeElement.closest('[data-ref]')?.dataset.ref), 'arch:3');
            await app.undo(); assert.equal((await get(2)).archived, true); await app.press('Escape');
        });
        await check('BL-G4 Delete all asks with the number and names, cancels, and undoes', async () => {
            await seed(past); await run(() => showArchive()); await app.tick(); await click(p.locator('dialog[open] footer button', { hasText: 'Delete all' }));
            const ask = p.locator('dialog.st-ask[open]'); assert.match(await ask.innerText(), /Delete 3 archived tasks\?[\s\S]*"Résumé draft", "Lab file" and 1 more/); await click(ask.locator('button', { hasText: 'Cancel' })); assert.equal(await run(() => todos.length), 4);
            await click(p.locator('dialog[open] footer button', { hasText: 'Delete all' })); await click(ask.locator('footer button', { hasText: 'Delete 3 tasks' })); assert.equal(await run(() => todos.length), 1);
            await p.locator('dialog[open] .toast-action', { hasText: 'Undo' }).last().click(); await app.tick(); assert.equal(await run(() => todos.length), 4); await app.press('Escape');
        });
        await check('BL-G4 opening an archived task from search lands on its row', async () => {
            await seed(past); await run(() => Study.open({ kind: 'task', id: 3 })); await app.tick(); assert.equal(await run(() => document.activeElement.dataset.ref), 'arch:3'); await app.press('Escape');
        });
        await check('BL-G5 deleting a task names it, keeps its time, and takes back its planned block and exam step', async () => {
            await seed([task(2, 'Graph sheet', { examPlanId: 21, examPlanStep: 0 }), task(3, 'Waits', { dependsOn: 2 }), task(4, 'Kept')]); await run(() => Study.tasks.place(2)); await app.tick(); await click('[data-gap="2"]');
            const blocks = () => run(() => Object.values(Study.read('study_schedule_dates_v1', { days: {} }).days).flatMap(d => d.blocks || []).length); assert.equal(await blocks(), 1);
            await p.locator(row(2)).focus(); await app.press('Delete'); const said = await last();
            for (const part of [/"Graph sheet" removed/, /40m stays in Logs/, /1 planned block removed/, /Its step left the plan of .*Olympiad Qualifier/, /"Waits" no longer waits/]) assert.match(said, part);
            assert.equal(await blocks(), 0); assert.equal(await run(() => Study.sessions.total({ taskId: 2 })), 2400);
            await app.undo(); assert.equal(await blocks(), 1); assert.equal(await run(() => Study.links.for('task', 2, 'task-block').length), 1); assert.equal((await get(2)).task, 'Graph sheet');
        });
        await check('BL-G5 every task notice names its task', async () => {
            await seed([task(1, 'Alpha', { subtasks: [{ id: 's', text: 'Read', completed: false }], links: [{ id: 'l', url: 'https://a.test', label: 'Notes' }], reminderAt: '2027-01-14T09:00' }), task(2, 'Beta')]);
            const says = async (fn, want, arg) => { await run(fn, arg); await app.tick(500); assert.match(await last(), want); };
            await act(1, 'Archive'); assert.match(await last(), /"Alpha" archived/); await app.undo(); await act(1, 'Mark done'); assert.match(await last(), /"Alpha" done/); await act(1, 'Reopen'); assert.match(await last(), /"Alpha" reopened/);
            await act(1, 'Pin to top'); assert.match(await last(), /"Alpha" pinned/); await act(1, 'Mark not done'); assert.match(await last(), /"Alpha" marked not done/); await act(1, 'Clear not done'); assert.match(await last(), /"Alpha" is open again/);
            await act(1, 'Make main focus'); assert.match(await last(), /"Alpha" is the main focus/); await act(1, 'Remove main focus'); assert.match(await last(), /"Alpha" is no longer the main focus/); await act(2, 'Duplicate'); assert.match(await last(), /"Beta" duplicated/);
            await says(() => toggleSubtask(1, 0), /Step "Read" done/); await says(() => deleteSubtask(1, 0), /Step "Read" removed/); await says(() => removeLink(1, 0), /Link "Notes" removed/); await says(() => setTodoDependency(2, 1), /"Beta" waits for "Alpha"/); await says(() => setTodoDependency(2, null), /"Beta" no longer waits for "Alpha"/);
            await openRow(1); await click(row(1) + ' .f03-open [data-act="reminder"]'); await click('.f03-pop [data-off]'); assert.match(await last(), /Reminder for "Alpha" removed/);
            await click(row(1) + ' [data-edit="task:1:priority"]'); await p.locator('.st-inline select').selectOption('High'); await app.press('Enter'); assert.match(await last(), /"Alpha" has high priority/);
            await click(row(1) + ' [data-edit="task:1:due"]'); await p.locator('.st-inline input').fill('2027-01-20'); await app.press('Enter'); assert.match(await last(), /"Alpha" is due Wed/); await app.undo(); assert.equal((await get(1)).dueDate, null);
            await click(F + '[data-act="views"]'); await click(p.getByRole('menuitem', { name: 'Save this view' })); await app.press('Enter'); assert.match(await last(), /View "Open" saved/);
        });

        const phone = await open({ width: 390 });
        await check('BL-D33 on a phone, closing or deleting from the task sheet keeps focus in the list', async () => {
            await phone.seed({ todosState_v4: { todos: [task(1, 'A'), task(2, 'B')] } }); await phone.view('todos'); const q = phone.page;
            await q.locator(row(1)).focus(); await phone.press('Enter'); await q.locator('dialog[open] [data-act="tick"], dialog[open] [data-act="focus"]').first().click(); await phone.tick(); await phone.press('Escape'); await phone.tick();
            assert.equal(await phone.run(() => document.activeElement.closest('.f03-row')?.dataset.id), '1');
            await q.locator(row(1)).focus(); await phone.press('Enter'); await q.locator('dialog[open] [data-act="delete"]').click(); await phone.tick(); assert.equal(await phone.run(() => document.activeElement.closest('.f03-row')?.dataset.id), '2');
            assert.ok(await phone.run(() => document.documentElement.scrollWidth <= innerWidth));
        });
        finish(...apps);
    } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
