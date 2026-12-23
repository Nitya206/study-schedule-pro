// Backlog checks for Tasks, part 1: data, counts, filters, the add line, ticks and focus.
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
        const line = async text => { await p.locator('#todoInput').fill(text); await app.tick(100); };
        const chips = () => run(() => [...document.querySelectorAll('.f03-default')].map(e => e.innerText.replace(/\s+/g, ' ').trim()));
        const money = (id, more) => task(id, 'Hostel fee', { kind: 'shopping', subject: 'Other', subjectId: null, ...more });

        await check('BL-D12 opening the list of a Money task and pressing Tab keeps it in Money', async () => {
            await seed([money(1)]); await run(() => setTodoKind('shopping')); await app.tick();
            await p.locator(row(1)).focus(); await app.press('Enter'); await click(row(1) + ' [data-edit="task:1:list"]');
            assert.equal(await p.locator('.st-inline select').inputValue(), 'shopping');
            await app.press('Tab'); assert.equal((await get(1)).kind, 'shopping');
            await click(row(1) + ' [data-edit="task:1:list"]'); await p.locator('.st-inline select').selectOption('other'); await app.press('Enter'); assert.equal((await get(1)).kind, 'other');
            await app.undo(); await app.reload(); assert.equal((await get(1)).kind, 'shopping');
        });
        await check('BL-P7 a task without a date is never due today, wherever it is counted', async () => {
            await seed([task(1, 'Made today', { createdAt: '2027-01-13T08:00:00.000Z' }), task(2, 'Due today', { dueDate: '2027-01-13' })]);
            await click(F + '[data-status="today"]'); assert.deepEqual(await run(() => [...document.querySelectorAll('.f03-row')].map(x => x.dataset.id)), ['2']);
            assert.match(await app.text(F + '[data-status="today"]'), /Today\s+1$/);
            assert.deepEqual(await run(() => [todoInToday(todos[0], '2027-01-13'), Study.tasks.counts().today, Study.tasks.counts().undated]), [false, 1, 1]);
        });
        await check('BL-P7 heading, banner and tabs name their scope and agree after midnight', async () => {
            await seed([task(1, 'A', { dueDate: '2027-01-10' }), task(2, 'B', { dueDate: '2027-01-12' }), task(3, 'C', { dueDate: '2027-01-12', kind: 'other' }), task(4, 'Early', { dueDate: '2027-01-13', dueTime: '09:00' }), task(5, 'Late today', { dueDate: '2027-01-13', dueTime: '18:00' })]);
            assert.match(await app.text(F + '.fx-head p'), /^5 tasks due by tonight in all lists, 4 overdue\./);
            assert.match(await app.text(F + '.f03-overdue h3'), /^4 overdue tasks in all lists$/); assert.match(await app.text(F + '[data-status="overdue"]'), /3$/);
            await click(F + '[data-act="bannerall"]'); assert.match(await app.text(F + '.f03-overdue li:has-text("Early")'), /Was due today at/);
            const n = await run(() => [Study.tasks.counts().overdue, Study.tasks.counts({ kind: 'other' }).overdue, Study.tasks.counts().urgent, getTodoSummary().urgent, getTodoSummary().open, document.getElementById('v8NavBadgeTodos').textContent]);
            assert.deepEqual(n, [4, 1, 5, 5, 5, '5']);
            await click(F + '[data-list="all"]'); assert.doesNotMatch(await app.text(F + '.fx-head p'), /all lists/); assert.match(await app.text(F + '.f03-overdue h3'), /^4 overdue tasks$/); assert.match(await app.text(F + '[data-status="overdue"]'), /4$/);
            await click(F + '.f03-overdue [data-act="keep"]'); assert.match(await app.text(F + '.f03-overdue h3'), /3 overdue tasks 1 kept until tomorrow/);
        });
        await check('BL-P7 the link from Today opens every list', async () => {
            await seed([task(1, 'A', { dueDate: '2027-01-13' }), task(2, 'B', { dueDate: '2027-01-13', kind: 'other' }), task(3, 'C', { dueDate: '2027-01-13', kind: 'other' })]);
            await run(() => { switchSubjectFilter('MTH401'); Study.tasks.filter('duetoday'); }); await app.tick(); assert.equal(await p.locator(F + '.f03-row').count(), 3);
            await run(() => Study.tasks.filter('overdue', 'study')); await app.tick(); assert.equal(await p.locator(F + '[data-list="study"]').getAttribute('aria-pressed'), 'true');
        });
        await check('BL-D7 every filter says what it holds, and No date is one of them', async () => {
            await seed(); await click(F + '[data-act="statusmenu"]');
            const menu = await run(() => [...document.querySelectorAll('.st-menu button')].map(b => [b.firstChild.textContent, b.querySelector('small')?.textContent]));
            assert.equal(menu.length, 9); assert.ok(menu.every(x => x[1])); assert.match(menu.find(x => x[0] === 'Overdue')[1], /^Due before today/);
            await click(p.getByRole('menuitem', { name: /^No date/ })); assert.match(await app.text(F + '.f03-about'), /^Open without a due date$/); assert.equal(await p.locator(row(1)).count(), 1);
            assert.equal(await p.locator(row(2)).count(), 0); assert.equal(await p.locator(F + '[data-status="urgent"]').getAttribute('title'), 'High priority, or due today or earlier');
        });
        await check('BL-P7 the heading explains free time that the goal takes', async () => {
            await seed(null, { settings_v4: { dailyGoal: 1, dailyGoalByDay: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 }, planning: { start: '08:00', end: '22:00' } } });
            assert.match(await app.text(F + '.fx-head p'), /daily goal already planned, \d+h.* open$/i);
            await seed(null, { scheduleState_v4: null, study_sessions_v1: [] }); assert.match(await app.text(F + '.fx-head p'), /4h left of the daily goal, 1\dh.* open$/);
        });

        await check('BL-D7 the add line shows its defaults, and each one can change', async () => {
            await seed(); await line('Read ch 4'); assert.deepEqual(await chips(), ['Due No date', 'Priority Medium', 'Subject None', 'List Study']);
            await click(F + '[data-act="setdate"]'); await click('.f03-pop [data-date="2027-01-14"]'); assert.equal(await p.locator('#todoInput').inputValue(), 'Read ch 4 tomorrow');
            await click(F + '[data-chip]'); await click('.f03-pop [data-date=""]'); assert.equal(await p.locator('#todoInput').inputValue(), 'Read ch 4 no date');
            await click(F + '[data-act="setpriority"]'); await click(p.getByRole('menuitem', { name: 'High' })); await click(F + '[data-act="setlist"]'); await click(p.getByRole('menuitem', { name: /^Other/ }));
            assert.deepEqual(await chips(), ['Subject None', 'List Other']); assert.equal(await run(() => document.activeElement.id), 'todoInput'); await app.press('Enter');
            const t = await run(() => todos.find(t => t.id > 7)); assert.deepEqual([t.task, t.dueDate, t.priority, t.kind], ['Read ch 4', null, 'High', 'other']);
            assert.match(await last(), /"Read ch 4" added in the Other list/);
        });
        await check('BL-D7 a time alone shows the date it saves, and No date with a time is refused', async () => {
            await seed(); await line('Meet guide 5pm'); assert.match((await chips())[0], /^Due Today, Wed/);
            await line('Meet guide 9am'); assert.match((await chips())[0], /09:00 has passed$/);
            await line('Meet guide 5pm no date'); await app.press('Enter'); assert.match(await app.text('#f03Problem'), /A time needs a date/); assert.equal(await run(() => todos.length), 7);
            await line('Meet guide 5pm'); await app.press('Enter'); const t = await run(() => todos.find(t => t.id > 7)); assert.deepEqual([t.dueDate, t.dueTime], ['2027-01-13', '17:00']);
            await line('Lab sheet every fri'); assert.match((await chips())[0], /^Due Fri/);
        });
        await check('BL-D12 a task added on Money goes to Other, and the view follows it', async () => {
            await seed([money(1)]); await run(() => setTodoKind('shopping')); await app.tick();
            assert.match(await app.text(F + '.f03-money'), /filled by the Shopping List and Budget apps/);
            await line('Pay the bus pass'); assert.ok((await chips()).includes('List Other')); await app.press('Enter');
            const t = await run(() => todos.find(t => t.id !== 1)); assert.equal(t.kind, 'other'); assert.equal(await p.locator(row(t.id)).count(), 1); assert.match(await last(), /"Pay the bus pass" added in the Other list/);
        });
        await check('BL-D12 Other and Money offer their own categories and keep an old one', async () => {
            await seed([task(1, 'Buy pens', { kind: 'other', category: 'practice' }), money(2)]); await run(() => setTodoKind('all')); await app.tick();
            await p.locator(row(1)).focus(); await app.press('Enter'); await click(row(1) + ' [data-edit$=":category"]');
            const offered = await run(() => [...document.querySelectorAll('.st-inline option')].map(o => o.textContent)); assert.ok(offered.includes('Errand') && offered.includes('Practice') && !offered.includes('Exam prep'));
            await app.press('Tab'); assert.equal((await get(1)).category, 'practice');
            await p.locator(row(2)).focus(); await app.press('Enter'); await click(row(2) + ' [data-edit$=":category"]'); assert.ok((await run(() => [...document.querySelectorAll('.st-inline option')].map(o => o.textContent))).includes('Bill')); await app.press('Escape');
        });
        await check('BL-D12 search ignores accents, and points to matches in the archive', async () => {
            await seed([task(1, 'Résumé draft'), task(2, 'Resume of the café visit', { archived: true }), task(3, 'Other thing')]);
            await p.locator('#f03Search').fill('RESUME'); await app.tick(); assert.equal(await p.locator(row(1)).count(), 1); assert.match(await app.text(F + '[data-part="list"]'), /1 archived task matches/);
            await p.locator('#f03Search').fill('cafe'); await app.tick(); assert.doesNotMatch(await app.text(F + '[data-part="list"]'), /exist here/);
            await click(F + '[data-act="archfind"]'); assert.equal(await p.locator('#f03Arch').inputValue(), 'cafe'); assert.equal(await p.locator('dialog[open] [data-task="2"]').count(), 1); await app.press('Escape');
        });
        await check('BL-D7 Collapse finished tasks folds them in view, also in a search, and never hides them', async () => {
            const done = (id, n) => task(id, n, { completed: true, completedAt: `2027-01-1${id % 3}T10:00:00.000Z` });
            await seed([task(1, 'Open sheet'), done(2, 'Sheet two'), done(3, 'Sheet three'), done(4, 'Sheet four')]); await run(() => Study.tasks.filter('open')); await click(F + '[data-act="statusmenu"]'); await click(p.getByRole('menuitem', { name: /^All tasks/ }));
            assert.equal(await p.locator(F + '.f03-row').count(), 1); assert.match(await app.text(F + '[data-act="donefold"]'), /Show 3 finished/);
            await p.locator(F + '[data-act="donefold"]').focus(); await app.press('Enter'); assert.equal(await p.locator(F + '.f03-row').count(), 4); assert.match(await app.focus(), /Hide 3 finished/);
            await click(F + '[data-act="donefold"]'); await p.locator('#f03Search').fill('sheet t'); await app.tick(); assert.doesNotMatch(await app.text(F + '[data-part="list"]'), /No tasks/);
            await click(F + '[data-status="open"]'); await p.locator('#f03Search').fill('four'); await app.tick(); assert.match(await app.text(F + '[data-part="list"]'), /Show 1 finished/);
            await run(() => { smartFeatures.autoHideCompleted = false; Study.write('smartFeatures_v5', { ...smartFeatures }); Study.tasks.filter('open'); }); await click(F + '[data-act="statusmenu"]'); await click(p.getByRole('menuitem', { name: /^All tasks/ })); assert.equal(await p.locator(F + '.f03-row').count(), 4);
        });

        await check('BL-P8 a tick that keeps its row keeps focus, and Space reopens the same task', async () => {
            await seed([1, 2, 3].map(i => task(i, 'ABC'[i - 1], { dueDate: '2027-01-14' }))); await click(F + '[data-act="statusmenu"]'); await click(p.getByRole('menuitem', { name: /^All tasks/ }));
            await p.locator(row(2) + ' .f03-check').focus(); await app.press('Space'); await app.tick(600); assert.equal((await get(2)).completed, true); assert.match(await app.focus(), /Reopen B/);
            await app.press('Space'); await app.tick(600); assert.deepEqual(await run(() => todos.filter(t => t.completed).length), 0); assert.match(await app.focus(), /Finish B/);
            await app.press('Enter'); await app.tick(600); assert.equal((await get(2)).completed, true); await app.press('Enter'); await app.tick(600); assert.equal((await get(2)).completed, false);
        });
        await check('BL-P8 when the row leaves, a second Space finishes no other task', async () => {
            await seed([task(1, 'A', { dueDate: '2027-01-14' }), task(2, 'B', { dueDate: '2027-01-14' }), task(3, 'C')]); const first = await p.locator(F + '.f03-row').first().getAttribute('data-id');
            for (const at of [' .f03-check', '']) {
                await p.locator(row(first) + at).focus(); await app.press('Space'); await app.tick(700); assert.match(await app.focus(), /More actions for/);
                await app.press('Space'); await app.tick(600); assert.equal(await run(() => todos.filter(t => t.completed).length), 1); await app.press('Escape'); await app.undo(); await app.tick(400);
            }
            await p.locator(row(3) + ' .f03-check').focus(); await app.press('Space'); await app.tick(700); await app.press('Space'); await app.tick(600); assert.equal(await run(() => todos.filter(t => t.completed).length), 1);
        });
        await check('BL-D8 undo out of order restores the order, and each notice keeps its Undo', async () => {
            await seed([1, 2, 3, 4, 5, 6, 7].map(i => task(i, 'Task ' + i))); const ids = () => run(() => todos.map(t => t.id).join());
            for (const id of [5, 1]) { await p.locator(row(id)).focus(); await app.press('Delete'); }
            assert.equal(await p.locator('#toastContainer .toast-action', { hasText: 'Undo' }).count(), 2);
            for (const id of [5, 1]) { await click(p.locator('#toastContainer .toast', { hasText: `"Task ${id}" removed` }).locator('button', { hasText: 'Undo' })); if (id === 5) assert.equal(await ids(), '2,3,4,5,6,7'); }
            assert.equal(await ids(), '1,2,3,4,5,6,7');
        });
        await check('BL-D33 focus goes to the next row after a delete or an archive, never to the page', async () => {
            await seed([task(1, 'A', { dueDate: '2027-01-14' }), task(2, 'B', { dueDate: '2027-01-15' })]); const ids = await run(() => [...document.querySelectorAll('.f03-row')].map(x => x.dataset.id));
            await click(row(ids[0]) + ' .f03-more-btn'); await click(p.getByRole('menuitem', { name: 'Archive' })); assert.equal(await run(() => document.activeElement.closest('.f03-row')?.dataset.id), ids[1]);
            await click(row(ids[1]) + ' .f03-more-btn'); await click(p.getByRole('menuitem', { name: 'Delete' })); assert.equal(await run(() => document.activeElement.id), 'todoInput');
        });
        await check('BL-D6 the exam reason on a closed row opens the exam', async () => {
            await seed([task(1, 'Graphs', { subject: 'MTH401', subjectId: 's-mth401', dueDate: '2027-01-20' })]);
            const chip = p.locator(row(1) + ' .f03-reason[data-open="exam:21"]'); assert.match(await chip.innerText(), /Olympiad Qualifier/); await click(chip, 900);
            assert.equal(await run(() => document.body.dataset.activeSub), 'exams'); assert.equal(await p.locator('dialog[open]').count(), 0);
        });
        finish(...apps);
    } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
