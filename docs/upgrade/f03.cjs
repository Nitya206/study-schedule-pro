// Checks for the task list. The clock is fixed at Wednesday 13 January 2027, 10:00.
// STUDY_FILE=<build> node f03.cjs [name filter]
const assert = require('node:assert/strict');
const { open, chromium } = require('./walk.cjs');
(async () => {
    const browser = await chromium.launch(), errors = [], results = [], only = process.argv[2];
    let page, clicks = 0, keys = 0;
    const run = (fn, arg) => page.evaluate(fn, arg);
    const settle = (ms = 400) => page.clock.runFor(ms);
    const click = async sel => { await (typeof sel === 'string' ? page.locator(sel).first() : sel).click(); clicks++; await settle(); };
    const type = async text => { await page.keyboard.type(text); keys += text.length; await settle(50); };
    const press = async key => { await page.keyboard.press(key); keys++; await settle(); };
    const count = () => { clicks = 0; keys = 0; };
    const F = '[data-feature="F03"] ', row = id => F + `.f03-row[data-id="${id}"]`;
    const subject = [{ id: 's-cse205', code: 'CSE205', name: 'Data Structures', weeklyHours: 7 }, { id: 's-mth166', code: 'MTH166', name: 'Calculus', weeklyHours: 7 }];
    const task = (id, more = {}) => ({ id, task: 'Task ' + id, subject: 'CSE205', priority: 'Medium', kind: 'study', completed: false, createdAt: '2027-01-12T09:00:00.000Z', ...more });
    const seed = async (list = [], extra = {}) => {
        await run(all => { localStorage.clear(); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, JSON.stringify(v)); }, {
            study_subjects_v1: subject,
            settings_v4: { dailyGoal: 4, dailyGoalByDay: { 0: 4, 1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 4 }, planning: { start: '08:00', end: '20:00' } },
            scheduleState_v4: { currentDay: 'wednesday', slotsByDay: { wednesday: [{ id: 'w1', time: '11:00-12:00', activity: 'MTH166', type: 'class' }] } },
            study_task_prefs_v1: { hintSeen: true }, todosState_v4: { todos: list }, ...extra
        });
        await page.reload(); await settle(1200);
        await run(() => jump('todos')); await settle();
    };
    const view = async (width, theme = 'dark') => {
        if (page) await page.context().close();
        page = await open(browser, width, theme);
        page.setDefaultTimeout(4000); page.setDefaultNavigationTimeout(30000); page.setDefaultNavigationTimeout(30000);
        page.on('pageerror', e => errors.push(e.message));
        page.on('dialog', d => { errors.push('native dialog ' + d.message()); d.dismiss(); });
        await page.clock.install({ time: new Date('2027-01-13T10:00:00') });
    };
    const check = async (name, fn) => {
        if (only && !name.includes(only)) return;
        try { await fn(); results.push(true); console.log('PASS', name); }
        catch (error) { results.push(false); console.log('FAIL', name, String(error.message).split('\n').slice(0, 14).join(' | ')); }
    };
    const get = id => run(id => todos.find(t => String(t.id) === String(id)), id);
    const undo = async () => { await run(() => Study.undo.last()); await settle(); };

    await view(1440);

    // ---------- Step targets ----------

    await check('a task is one typed line', async () => {
        await seed([task(1)]); count();
        await click('#todoInput'); await type('CSE205 stack lab record fri 90m !high'); await press('Enter');
        const t = await run(() => todos.find(t => t.id !== 1));
        assert.deepEqual([t.subject, t.subjectId, t.dueDate, t.estimatedMinutes, t.priority], ['CSE205', 's-cse205', '2027-01-15', 90, 'High']);
        assert.ok(/stack lab record/i.test(t.task), t.task);
        assert.ok(clicks <= 1 && keys <= 53, clicks + ' ' + keys);
        assert.ok((await page.locator('#toastContainer').innerText()).includes('added to Fri'));
        assert.equal(await run(() => document.activeElement.id), 'todoInput');
        await undo(); assert.equal(await run(() => todos.length), 1);
        console.log('  steps', clicks, keys);
    });
    await check('a weekly task is one typed line', async () => {
        await seed([task(1)]); count();
        await click('#todoInput'); await type('MTH166 tutorial sheet every mon'); await press('Enter');
        const t = await run(() => todos.find(t => t.id !== 1));
        assert.deepEqual([t.repeat, t.recurring, t.dueDate], [{ days: [1] }, 'weekly', '2027-01-18']);
        assert.ok(clicks <= 1 && keys <= 36, clicks + ' ' + keys);
        console.log('  steps', clicks, keys);
    });
    await check('the last subject is offered and can be removed', async () => {
        await seed([task(1)], { study_task_prefs_v1: { hintSeen: true, last: { subjectId: 's-mth166' } } });
        await click('#todoInput'); await type('read chapter 4');
        assert.ok((await page.locator(F + '[data-extra]').innerText()).includes('MTH166'));
        await click(F + '[data-act="lastclear"]'); await press('Enter');
        assert.equal((await run(() => todos.find(t => t.id !== 1))).subject, 'Other');
        assert.ok(await page.locator(F + '.f03-pick').count());
    });
    await check('the filter stays after adding', async () => {
        await seed([task(1), task(2, { subject: 'MTH166' })]);
        await run(() => switchSubjectFilter('MTH166')); await settle();
        await click('#todoInput'); await type('new sheet'); await press('Enter');
        assert.equal(await page.locator(F + '.f03-row').count(), 2);
        assert.equal((await run(() => todos[0])).subject, 'MTH166');
    });
    await check('a title edits in place and keeps everything else', async () => {
        const extra = { subtasks: [{ id: 'a', text: 'One', completed: true }], sessionNotes: [{ text: 'n' }], links: [{ url: 'https://a.test', label: 'A' }], accumulatedSeconds: 60, presetMinutes: 25, custom: 'kept' };
        await seed([task(1, extra)]); count();
        await click(row(1) + ' .f03-title'); await page.keyboard.press('ControlOrMeta+a'); await type('New name'); await press('Enter');
        await click(row(1) + ' [data-edit$=":due"]'); await page.locator('.st-inline input, input.st-inline').first().fill('2027-01-20'); await press('Enter');
        await click(row(1) + ' [data-edit$=":subject"]'); await page.locator('.st-inline select, select.st-inline').first().selectOption('MTH166'); clicks++; await settle();
        if (await page.locator('.st-inline').count()) await press('Enter');
        const t = await get(1);
        assert.deepEqual([t.task, t.dueDate, t.subject, t.subjectId], ['New name', '2027-01-20', 'MTH166', 's-mth166']);
        for (const k of Object.keys(extra)) assert.deepEqual(t[k], extra[k], k);
        assert.ok(clicks <= 5, String(clicks)); console.log('  steps', clicks);
        await undo(); assert.equal((await get(1)).subject, 'CSE205'); assert.equal((await get(1)).task, 'New name');
    });
    await check('two steps need one click', async () => {
        await seed([task(1)]); await page.locator(row(1)).focus(); await page.keyboard.press('Enter'); await settle(); count();
        await click(F + '[data-newstep]'); await type('Write the code'); await press('Enter'); await type('Draw the diagram'); await press('Enter');
        assert.deepEqual((await get(1)).subtasks.map(s => s.text), ['Write the code', 'Draw the diagram']);
        assert.ok(clicks <= 1, String(clicks)); console.log('  steps', clicks, keys);
        await click(F + '[data-act="step"]'); assert.equal((await get(1)).progress, 50);
        await click(F + '[data-edit="step:1~1:text"]'); await page.keyboard.press('ControlOrMeta+a'); await type('Label it'); await press('Enter');
        assert.equal((await get(1)).subtasks[1].text, 'Label it');
    });
    await check('finish and undo take two clicks', async () => {
        await seed([task(1), task(2)]); count();
        await click(row(1) + ' .f03-check'); assert.equal((await get(1)).completed, true);
        assert.equal(await page.locator(row(1)).count(), 0);
        await click(page.locator('#toastContainer button', { hasText: 'Undo' }).last()); assert.equal((await get(1)).completed, false);
        assert.equal(clicks, 2);
    });
    await check('a row click opens the task and never finishes it', async () => {
        await seed([task(1), task(2)]);
        await page.locator(row(2)).click({ position: { x: 400, y: 8 } }); await settle();
        assert.equal((await get(2)).completed, false); assert.equal(await page.locator(row(2) + ' .f03-open').count(), 1);
    });
    await check('overdue for one subject takes three clicks, then one', async () => {
        await seed([task(1, { dueDate: '2027-01-10' }), task(2, { subject: 'MTH166', dueDate: '2027-01-10' }), task(3)]); count();
        await click(F + '[data-status="overdue"]'); await click(F + '[data-act="subjectmenu"]'); await click(page.getByRole('menuitem', { name: /^CSE205/ }));
        assert.equal(await page.locator(F + '.f03-row').count(), 1); assert.equal(clicks, 3);
        await click(F + '[data-act="views"]'); await click(page.getByRole('menuitem', { name: 'Save this view' })); await page.keyboard.press('Enter'); await settle();
        await click(F + '[data-act="clear"]'); count();
        await click(F + '[data-act="useview"]'); assert.equal(await page.locator(F + '.f03-row').count(), 1); assert.equal(clicks, 1);
        await run(() => { todos = todos.filter(t => t.id !== 1); saveTodosState(); renderTodos(); }); await settle();
        assert.ok((await page.locator(F + '[data-part="list"]').innerText()).includes('No CSE205 tasks are overdue'));
    });
    await check('three tasks change in five clicks', async () => {
        await seed([1, 2, 3, 4].map(i => task(i))); count();
        await click(F + '[data-act="select"]'); for (const i of [1, 2, 3]) await click(row(i) + ' .f03-check');
        await click(F + '[data-act="bulkdone"]'); assert.equal(clicks, 5);
        assert.equal(await run(() => todos.filter(t => t.completed).length), 3);
        await undo(); assert.equal(await run(() => todos.filter(t => t.completed).length), 0);
    });
    await check('a drag moves a task and Reset clears it', async () => {
        await seed([1, 2, 3].map(i => task(i, { dueDate: '2027-01-14', priority: i === 1 ? 'High' : 'Medium' })));
        const ids = () => run(() => [...document.querySelectorAll('[data-rows]>[data-id]')].map(x => x.dataset.id));
        const before = await ids();
        await page.locator(row(before[2]) + ' [data-handle]').focus(); await page.keyboard.press('Alt+ArrowUp'); await settle();
        const after = await ids(); assert.deepEqual(after, [before[0], before[2], before[1]]);
        assert.equal(typeof (await get(before[2])).rankPin, 'number');
        await click(row(before[2]) + ' [data-act="unplace"]'); assert.deepEqual(await ids(), before);
        await page.locator(row(before[1])).focus(); await page.keyboard.press('Alt+ArrowDown'); await settle();
        assert.deepEqual(await ids(), [before[0], before[2], before[1]]); assert.equal(await run(() => document.activeElement.dataset.id), before[1]);
        await undo(); assert.equal((await get(before[1])).rankPin, undefined);
    });
    await check('Fit today takes two clicks and undoes', async () => {
        await seed([1, 2, 3].map(i => task(i, { estimatedMinutes: 40, dueDate: '2027-01-14' }))); count();
        await click(F + '[data-act="fit"]');
        assert.equal(await run(() => Study.planner.on('2027-01-13').blocks.length), 1);
        await click(page.getByRole('button', { name: 'Add 3 blocks' })); assert.equal(clicks, 2);
        const r = await run(() => Study.planner.on('2027-01-13')); assert.equal(r.blocks.length, 4); assert.deepEqual(r.clashes || [], []);
        assert.ok((await page.locator(row(1)).innerText()).includes('Planned'));
        await undo(); assert.equal(await run(() => Study.planner.on('2027-01-13').blocks.length), 1);
    });
    await check('Place offers gaps and says when none is long enough', async () => {
        await seed([task(1, { estimatedMinutes: 45 }), task(2, { estimatedMinutes: 800, dueDate: '2027-01-18' })]);
        await run(() => Study.tasks.place(1)); await settle();
        assert.equal(await page.locator('[data-gap]').count(), 3); await click('[data-gap]');
        assert.equal(await run(() => Study.links.for('task', 1).filter(l => l.type === 'task-block').length), 1);
        await run(() => Study.tasks.place(2)); await settle();
        assert.ok((await page.locator('dialog[open]').innerText()).includes('Longer than any gap'));
        await click('[data-fix="split"]'); assert.ok(await page.getByRole('button', { name: /^Add \d+ block/ }).count());
    });

    // ---------- Order ----------

    await check('reasons match the factor list and the points add up', async () => {
        await seed([task(1, { dueDate: '2027-01-14', priority: 'High', createdAt: '2027-01-01T09:00:00.000Z' }), task(2)]);
        const chips = await page.locator(row(1) + ' .f03-reason').allInnerTexts(); assert.ok(chips.length);
        await click(row(1) + ' .f03-reason');
        const text = await page.locator('.f03-factors').innerText(); for (const c of chips) assert.ok(text.includes(c), c);
        const sum = await run(() => [[...document.querySelectorAll('.f03-factors [data-points]')].reduce((n, x) => n + +x.textContent, 0), +document.querySelector('.f03-factors [data-total]').textContent]);
        assert.ok(Math.abs(sum[0] - sum[1]) < .11, sum.join(' '));
        await page.locator('[data-weight="priority"]').fill('50'); await page.keyboard.press('Tab'); await settle();
        assert.equal((await run(() => Study.read('study_task_prefs_v1'))).weights.priority, 50);
        await click('[data-why="reset"]'); assert.equal((await run(() => Study.read('study_task_prefs_v1'))).weights, undefined);
    });
    await check('Move all is one undo', async () => {
        await seed([1, 2, 3, 4, 5].map(i => task(i, { dueDate: '2027-01-1' + (i % 3), estimatedMinutes: 30 })));
        const was = await run(() => todos.map(t => t.dueDate));
        await click(F + '[data-act="moveall"]');
        assert.ok(await run(() => todos.every(t => t.dueDate >= '2027-01-13')));
        assert.equal(await page.locator(F + '.f03-overdue').count(), 0);
        await undo(); assert.deepEqual(await run(() => todos.map(t => t.dueDate)), was);
        await click(F + '[data-act="keep"]'); assert.equal(await page.locator(F + '.f03-overdue li').count(), 3);
        assert.ok((await page.locator(F + '.f03-overdue').innerText()).includes('4 overdue'));
    });
    await check('a task waits for another, refuses a loop and clears', async () => {
        await seed([task(1), task(2, { dependsOn: '1' }), task(3, { dependsOn: 99 })]);
        assert.ok((await page.locator(row(2)).innerText()).includes('After Task 1'));
        assert.ok((await page.locator(row(3)).innerText()).includes('Earlier task was removed'));
        await run(() => toggleComplete(2)); assert.equal((await get(2)).completed, false);
        assert.equal(await run(() => setTodoDependency(1, 2)), false); assert.equal((await get(1)).dependsOn, undefined);
        await click(row(3) + ' [data-act="clearafter"]'); assert.equal((await get(3)).dependsOn, undefined);
        await run(() => toggleComplete(1)); await run(() => toggleComplete(2)); assert.equal((await get(2)).completed, true);
    });

    // ---------- Repeats ----------

    await check('a finished repeat makes one successor through undo and reload', async () => {
        await seed([task(1, { repeat: { days: [1, 4] }, recurring: 'weekly', dueDate: '2027-01-13' })]);
        const kids = () => run(() => todos.filter(t => t.previousRecurringId === 1).map(t => t.dueDate));
        await run(() => toggleComplete(1)); assert.deepEqual(await kids(), ['2027-01-14']);
        await undo(); assert.deepEqual(await kids(), []);
        await run(() => toggleComplete(1)); await page.reload(); await settle(1200); assert.deepEqual(await kids(), ['2027-01-14']);
        await run(() => deleteTodo(todos.find(t => t.previousRecurringId === 1).id)); await page.reload(); await settle(1200); assert.deepEqual(await kids(), []);
    });
    await check('old repeats load as weekdays, once', async () => {
        await seed([task(1, { recurring: 'weekly', dueDate: '2027-01-15' }), task(2, { recurring: 'daily', dueDate: '2027-01-15' })], { customTemplates_v1: [{ name: 'Mine', tasks: [{ task: 'A', subject: 'CSE205', priority: 'High' }] }] });
        assert.deepEqual([(await get(1)).repeat, (await get(1)).recurring, (await get(1)).subjectId], [{ days: [5] }, 'weekly', 's-cse205']);
        assert.equal((await get(2)).repeat.days.length, 7);
        const snap = () => run(() => Object.fromEntries(['todosState_v4', 'customTemplates_v1', 'study_task_prefs_v1', 'study_links_v1'].map(k => [k, localStorage.getItem(k)])));
        const one = await snap(); await page.reload(); await settle(1200); assert.deepEqual(await snap(), one);
        assert.equal(await run(() => todoTemplates.filter(t => t.custom).length), 1);
    });
    await check('the repeat popover sets days, skips one and stops', async () => {
        await seed([task(1, { dueDate: '2027-01-14' })]);
        await page.locator(row(1)).focus(); await page.keyboard.press('Enter'); await settle();
        await click(row(1) + ' .f03-open [data-act="repeat"]'); await click('[data-day="4"]'); await click('.f03-pop [data-save]');
        assert.deepEqual((await get(1)).repeat, { days: [4] });
        await click(row(1) + ' .f03-open [data-act="repeat"]'); await click('.f03-pop [data-skip]'); assert.equal((await get(1)).dueDate, '2027-01-21');
        await click(row(1) + ' .f03-open [data-act="repeat"]'); await click('.f03-pop [data-stop]'); assert.equal((await get(1)).repeat, undefined);
    });

    // ---------- Hub ----------

    const today = '2027-01-13';
    const walk = { routines: [{ id: 'r1', name: 'Walk & stretch', schedule: { days: [0, 1, 2, 3, 4, 5, 6] } }], log: {} };
    await check('Hub tasks tick through, keep their flags and undo', async () => {
        await seed([], {
            rituals_v1: walk, zen_garden_data: { days: {} }, zen_sleep_data: { days: {}, sleep: {} },
            budget_v1: { expenses: [], plans: [{ id: 'p1', name: 'Hostel fee', amt: 500, cat: 'Other', date: today, repeat: 'monthly', history: [] }], cats: ['Other'] },
            shopping_list_v1: [{ id: 's1', name: 'Pens', status: 'approved', price: 20, qty: 1 }]
        });
        const hubs = await run(() => { for (const f of ['syncRitualTodos', 'syncShoppingTodos', 'syncBudgetTodos']) window[f](); return todos.filter(t => t.ritual || t.shopping || t.budget).map(t => ({ id: t.id, kind: Object.keys(t).find(k => ['ritual', 'shopping', 'budget'].includes(k)), keys: Object.keys(t) })); });
        console.log('  hub', hubs.map(h => h.kind).join(','));
        assert.equal(hubs.length, 5);
        for (const h of hubs) {
            const was = await get(h.id), stores = await run(() => ['rituals_v1', 'budget_v1', 'shopping_list_v1', 'zen_garden_data', 'zen_sleep_data'].map(k => localStorage.getItem(k)));
            await run(id => toggleComplete(id), h.id); assert.equal((await get(h.id)).completed, true, h.kind);
            const now = await run(() => ['rituals_v1', 'budget_v1', 'shopping_list_v1', 'zen_garden_data', 'zen_sleep_data'].map(k => localStorage.getItem(k))); assert.notDeepEqual(now, stores, h.kind);
            await undo(); const back = await get(h.id); assert.equal(back.completed, false, h.kind); assert.deepEqual(back[h.kind], was[h.kind]);
        }
    });
    await check('undoing a Budget task removes one payment only', async () => {
        await seed([], { budget_v1: { expenses: [{ id: 'old', amt: 9, cat: 'Other', note: 'Tea', date: today, ts: 1 }], plans: [{ id: 'p1', name: 'Hostel fee', amt: 500, cat: 'Other', date: today, repeat: 'monthly', history: [] }], cats: ['Other'] } });
        const id = await run(() => { syncBudgetTodos(); return todos.find(t => t.budget)?.id; }); assert.ok(id);
        await run(id => toggleComplete(id), id);
        await run(() => { const b = JSON.parse(localStorage.budget_v1); b.expenses.push({ id: 'mid', amt: 5, cat: 'Other', note: 'Bus', date: '2027-01-13', ts: 2 }); localStorage.budget_v1 = JSON.stringify(b); });
        await undo();
        const b = await run(() => JSON.parse(localStorage.budget_v1)); assert.deepEqual(b.expenses.map(e => e.id).sort(), ['mid', 'old']); assert.equal(b.plans[0].date, today);
    });
    await check('Hub titles show once decoded and stay locked', async () => {
        await seed([], { rituals_v1: walk });
        await run(() => setTodoKind('all')); await settle();
        assert.ok((await page.locator(F + '[data-part="list"]').innerText()).includes('Walk & stretch'));
        assert.equal(await page.locator(F + '.f03-row [data-edit$=":title"]').count(), 0);
        assert.ok(await run(() => todos[0].task.includes('&amp;')));
        await click(F + '[data-act="select"]'); await click(F + '.f03-check'); await click(F + '[data-act="bulkdue"]'); await page.keyboard.press('Enter'); await settle();
        assert.ok((await page.locator('#toastContainer').innerText()).includes('0 changed, 1 Hub task skipped'));
    });
    await check('createTasks keeps its arguments and answers', async () => {
        await seed([]);
        const r = await run(() => [createTasks({ task: '', subjects: ['CSE205'] }), createTasks({ task: 'x', subjects: ['nope'] }), createTasks({ task: 'A & B', subjects: ['CSE205', 'MTH166'], recurring: 'weekly', dueDate: '2027-01-15', estimatedMinutes: 30, kind: 'study' }), todos.map(t => [t.task, t.subject, t.kind, t.recurring, t.estimatedMinutes, typeof t.id])]);
        assert.deepEqual(r.slice(0, 3), [false, false, true]);
        assert.deepEqual(r[3], [['A & B', 'MTH166', 'study', 'weekly', 30, 'number'], ['A & B', 'CSE205', 'study', 'weekly', 30, 'number']]);
        await settle(); assert.ok((await page.locator(row(await run(() => todos[0].id))).innerText()).includes('A & B'));
    });

    // ---------- Reminders, links, templates, archive ----------

    await check('a reminder fires once', async () => {
        await seed([task(1, { reminderAt: '2027-01-13T09:59' })]);
        assert.equal((await get(1)).remindedFor, '2027-01-13T09:59');
        await run(() => { const t = todos[0]; delete t.remindedFor; saveTodosState(); }); await page.reload(); await settle(600);
        assert.ok((await page.locator('#toastContainer').innerText()).includes('Reminder. Task 1'));
        await page.reload(); await settle(1200); assert.ok(!(await page.locator('#toastContainer').innerText()).includes('Reminder')); await run(() => jump('todos')); await settle();
        await page.locator(row(1)).focus(); await page.keyboard.press('Enter'); await settle();
        await click(row(1) + ' [data-act="reminder"]'); await page.locator('.f03-pop [data-at]').fill('2027-01-14T09:00'); await click('.f03-pop [data-save]');
        assert.equal((await get(1)).reminderAt, '2027-01-14T09:00');
    });
    await check('links refuse unsafe addresses and edit', async () => {
        await seed([task(1)]); await page.locator(row(1)).focus(); await page.keyboard.press('Enter'); await settle();
        await click(row(1) + ' [data-act="addlink"]');
        await page.locator('dialog[open] input[name="url"]').fill('javascript:alert(1)'); await page.keyboard.press('Enter'); await settle();
        assert.equal((await get(1)).links, undefined);
        await page.locator('dialog[open] input[name="url"]').fill('https://example.test/a'); await page.keyboard.press('Enter'); await settle();
        assert.equal((await get(1)).links.length, 1);
        await click(row(1) + ' [data-act="droplink"]'); assert.equal((await get(1)).links, undefined); await undo(); assert.equal((await get(1)).links.length, 1);
    });
    await check('progress at 100 offers Done', async () => {
        await seed([task(1)]); await run(() => setTodoProgress(1, 100)); await settle(); assert.equal((await get(1)).completed, false);
        await click(page.locator('#toastContainer button', { hasText: 'Mark done' })); assert.equal((await get(1)).completed, true);
    });
    await check('templates add, copy, edit and delete', async () => {
        await seed([]); await run(() => showTodoTemplates()); await settle();
        await click('[data-tpl="0"] summary'); await click('[data-tpl="0"] [data-tact="copy"]');
        assert.equal(await run(() => Study.read('customTemplates_v1').length), 1);
        const last = await run(() => todoTemplates.length - 1);
        await click(`[data-tpl="${last}"] summary`); await click(`[data-tpl="${last}"] [data-tact="edit"]`);
        await page.locator('dialog[open] [data-name]').last().fill('Lab week'); await click(page.getByRole('button', { name: 'Save', exact: true }));
        assert.equal(await run(() => Study.read('customTemplates_v1')[0].name), 'Lab week');
        await page.locator(`[data-tpl="${last}"]`).evaluate(x => { x.open = true; }); await click(`[data-tpl="${last}"] [data-tact="add"]`);
        assert.ok(await run(() => todos.length) > 0); await undo(); assert.equal(await run(() => todos.length), 0);
        await run(i => deleteCustomTemplate(i), last); assert.equal(await run(() => Study.read('customTemplates_v1').length), 0);
    });
    await check('archive from the row menu, restore and delete with undo', async () => {
        await seed([task(1), task(2)]);
        await click(row(1) + ' .f03-more-btn'); await click(page.getByRole('menuitem', { name: 'Archive' })); assert.equal((await get(1)).archived, true);
        await run(() => showArchive()); await settle(); await click('[data-arch="restore"]'); assert.equal((await get(1)).archived, false);
        await run(() => { bulkMode = true; selectedTodos.add(1); bulkArchive(); }); await settle(); await click('[data-arch="drop"]'); assert.equal(await get(1), undefined);
        await undo(); assert.equal((await get(1)).archived, true);
    });
    await check('sessions add and correct', async () => {
        await seed([task(1, { estimatedMinutes: 60 })]); await page.locator(row(1)).focus(); await page.keyboard.press('Enter'); await settle();
        await click(row(1) + ' .f03-open [data-act="addtime"]'); await page.locator('dialog[open] input[name="minutes"]').fill('35'); await page.keyboard.press('Enter'); await settle();
        assert.ok((await page.locator(row(1)).innerText()).includes('35 of 60 min'));
        await click(row(1) + ' .f03-time'); await click('[data-time="fix"]'); await page.locator('dialog[open] input[name="minutes"]').fill('74'); await page.keyboard.press('Enter'); await settle();
        await page.keyboard.press('Escape'); await settle(); assert.ok((await page.locator(row(1)).innerText()).includes('74 min, 14 over'));
    });
    await check('keys act on the focused row', async () => {
        await seed([task(1), task(2)]); const first = await run(() => document.querySelector('.f03-row').dataset.id);
        await page.locator(row(first)).focus(); await page.keyboard.press('ArrowDown'); await settle();
        assert.notEqual(await run(() => document.activeElement.dataset.id), first);
        await page.keyboard.press('ArrowUp'); await page.keyboard.press('Space'); await settle(); assert.equal((await get(first)).completed, true);
        await run(() => document.activeElement.blur()); await page.keyboard.press('a'); assert.equal(await run(() => document.activeElement.id), 'todoInput');
        await run(() => document.activeElement.blur()); await page.locator(F + '.f03-row').first().focus(); await page.keyboard.press('Delete'); await settle(); assert.equal(await run(() => todos.length), 1);
    });
    await check('Play starts, pauses and stops time on the task', async () => {
        await seed([task(1, { estimatedMinutes: 60 }), task(2)]);
        await click(row(1) + ' [data-act="play"]'); await settle(1500);
        await run(() => jump('todos')); await settle();
        assert.ok((await page.locator(F + '[data-part="live"]').innerText()).includes('Task 1'));
        await page.clock.fastForward(300000); await settle(1200);
        assert.match(await page.locator(F + '[data-live]').innerText(), /^0?5:/);
        await click(F + '[data-part="live"] [data-act="play"]'); assert.ok((await page.locator(F + '[data-part="live"]').innerText()).includes('Resume'));
        await click(F + '[data-part="live"] [data-act="stop"]'); await settle(1000);
        // Without the Timer feature the old notes dialog asks before it saves.
        if (await run(() => !!Study.session)) assert.equal(await page.locator(F + '[data-live]').count(), 0);
        assert.ok(await run(() => Study.planner.tracked(todos.find(t => t.id === 1))) >= 5);
    });
    await check('main focus shows above the list and clears', async () => {
        await seed([task(1), task(2)]); await run(() => setAsFocusTodo(2)); await settle();
        assert.ok((await page.locator(F + '[data-part="live"]').innerText()).includes('Task 2'));
        await click(F + '[data-part="live"] [data-act="focus"]'); assert.equal((await get(2)).isFocusTodo, false);
    });
    await check('undo leaves unrelated edits alone', async () => {
        await seed([task(1), task(2)]); await run(() => toggleComplete(1));
        await run(() => { todos.find(t => t.id === 2).task = 'Changed'; saveTodosState(); }); await run(() => Study.undo.last()); await settle();
        assert.equal((await get(2)).task, 'Changed'); assert.equal((await get(1)).completed, false);
    });
    await check('an empty list says what to do', async () => {
        await seed([]); assert.ok((await page.locator(F + '[data-part="list"]').innerText()).includes('Add the next thing you must hand in'));
        assert.equal(await run(() => document.activeElement.id), 'todoInput');
    });
    await check('400 tasks stay fast', async () => {
        await seed(Array.from({ length: 400 }, (_, i) => task(i + 1, { subject: i % 2 ? 'CSE205' : 'MTH166', dueDate: i % 3 ? '2027-02-' + String(i % 28 + 1).padStart(2, '0') : null, estimatedMinutes: 30, subtasks: [{ id: 'x' + i, text: 'S', completed: false }] })), {
            study_sessions_v1: Array.from({ length: 400 }, (_, i) => ({ id: 'se' + i, subjectId: 's-cse205', subject: 'CSE205', taskId: i + 1, start: Date.parse('2027-01-10T10:00:00') + i * 1000, durationSec: 600, source: 'task', date: '2027-01-10' })) });
        await page.clock.resume();
        const ms = await run(() => { const at = f => { const a = performance.now(); f(); return Math.round(performance.now() - a); }; const quiet = at(() => renderTodos()), tick = at(() => toggleComplete(todos[5].id)), find = at(() => handleTodoSearch('Task 3')); return { quiet, tick, find, rows: document.querySelectorAll('.f03-row').length }; });
        console.log('  ms', JSON.stringify(ms)); assert.ok(ms.quiet < 60 && ms.tick < 400 && ms.find < 200, JSON.stringify(ms));
    });

    // ---------- Phone ----------

    await view(390);
    await check('a phone shows a task, opens it in a sheet and fits', async () => {
        await seed([task(1, { task: 'A very long task title that has to wrap over more than one line on a phone screen without cutting', dueDate: '2027-01-14' }), task(2), task(3, { dueDate: '2027-01-10' })], { study_task_prefs_v1: {} });
        assert.equal(await page.locator(F + '.f03-first').count(), 1);
        assert.ok(await run(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll');
        const top = await run(() => { const r = document.querySelector('.f03-row .title').getBoundingClientRect(), n = document.querySelector('#v8Nav')?.getBoundingClientRect(); return [r.bottom, n?.top || innerHeight]; }); assert.ok(top[0] < top[1], top.join(' '));
        await page.locator(row(1) + ' .title').click(); await settle(); assert.equal(await page.locator('dialog[open] .f03-cells').count(), 1); assert.equal((await get(1)).completed, false);
        await click('dialog[open] [data-edit$=":priority"]'); await page.locator('dialog[open] .st-inline select, dialog[open] select.st-inline').first().selectOption('High'); await settle();
        if (await page.locator('.st-inline').count()) await press('Enter');
        assert.equal((await get(1)).priority, 'High');
        const small = await run(() => [...document.querySelectorAll('dialog[open] .f03-sheet :is(button,input,select)')].filter(x => x.offsetParent && !x.matches('.f03-check,.f03-grip,input[type=range]')).map(x => [x.textContent.trim() || x.ariaLabel, Math.round(x.getBoundingClientRect().height)]).filter(x => x[1] < 43)); assert.deepEqual(small, []);
        await page.keyboard.press('Escape'); await settle(); assert.equal(await page.locator('dialog[open]').count(), 0);
    });
    await check('phone filters open in a sheet', async () => {
        await seed([task(1), task(2, { subject: 'MTH166' })]); await click(F + '[data-act="filters"]');
        await page.locator('[data-f="subjectId"]').selectOption('s-mth166'); await settle(); await click(page.getByRole('button', { name: 'Show tasks' })); assert.equal(await page.locator(F + '.f03-row').count(), 1);
    });
    await check('a search that misses can look in every list', async () => {
        await seed([task(1), task(2, { task: 'Borrow dictionary', kind: 'other', subject: 'Other' })]);
        await page.locator('#f03Search').fill('dictionary'); await settle(); await click(F + '[data-act="everywhere"]');
        assert.equal(await page.locator(F + '.f03-row').count(), 1); assert.equal(await page.locator('#f03Search').inputValue(), 'dictionary');
    });
    await check('no page errors or native dialogs', async () => assert.deepEqual([...new Set(errors)], []));

    await browser.close();
    const bad = results.filter(x => !x).length;
    console.log(results.length - bad + ' of ' + results.length + ' passed');
    process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
