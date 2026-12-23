// Backlog checks for exam plans: names, links, edits, archived tasks and deletion (P6, D13, D14).
const { assert, chromium, data, task, start, suite } = require('./bl-fixture.cjs');
const DATES = 'study_schedule_dates_v1', OLY = 'MTH401 Olympiad Qualifier', FOR = ' for ' + OLY;
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    try {
        const app = await start(browser), { page, run, tick } = app;
        const row = id => page.locator(`:is(.f05-exam,.f05-past)[data-id="${id}"]`), ask = () => page.locator('dialog[open]').last(), primary = () => page.locator('dialog[open] footer .primary').last();
        const words = async l => (await l.innerText()).replace(/\s+/g, ' ').trim();
        const tasks = () => run(() => todos.filter(t => t.examPlanId != null).map(t => t.task).sort());
        const blocks = () => run(k => Object.entries(Study.read(k, {}).days || {}).flatMap(([d, v]) => (v.blocks || []).map(b => ({ d, ...b }))), DATES);
        const seed = async more => { await app.seed(more); await app.view('exams'); };
        const own = (id, title, more = {}) => task(id, title, { subject: 'MTH401', subjectId: 's-mth401', ...more });
        const withTasks = list => ({ todosState_v4: { todos: [...data().todosState_v4.todos, ...list] } });
        const plan = async (mode = 'timed') => {
            await row(21).focus(); await app.press('p');
            if (mode !== 'timed') { await page.locator(`dialog[open] [data-mode=${mode}]`).click(); await tick(); }
        };
        const apply = async () => { await primary().click(); await tick(); };
        const edit = async (key, value) => {
            await page.locator(`[data-edit="${key}"]`).first().click(); const field = page.locator('#st-edit');
            if (await field.evaluate(e => e.tagName) === 'SELECT') { await field.selectOption(value); } else await field.fill(value);
            await page.keyboard.press('Enter'); await tick(600);
        };
        const rename = async name => {
            await row(21).locator('[data-more^="exam:"]').click(); await page.getByRole('menuitem', { name: 'Edit all details' }).click(); await tick();
            await page.locator('#f05-f-nameText').fill(name); await primary().click(); await tick();
        };
        const shut = async () => { for (let i = 0; i < 4 && await page.locator('dialog[open]').count(); i++) await app.press('Escape'); };

        await app.view('exams');
        await check('BL-D14 a plan names the exam in its tasks and blocks, and one undo clears it', async () => {
            await plan();
            const text = await words(ask());
            assert.match(text, /Graphs for MTH401 Olympiad Qualifier/); assert.match(text, /MTH401 study tasks/);
            await apply();
            const names = ['Final revision' + FOR, 'Graphs' + FOR, 'Past paper' + FOR];
            assert.deepEqual(await tasks(), names); assert.deepEqual((await blocks()).map(b => b.title).sort(), names);
            await app.reload(); await app.view('exams'); assert.deepEqual(await tasks(), names);
            await seed(); await plan(); await apply(); await app.undo();
            assert.deepEqual([await tasks(), await blocks()], [[], []]);
        });
        await check('BL-D14 classic steps name the exam, and the guard refuses them twice', async () => {
            await seed(); await plan('classic'); await apply();
            assert.deepEqual(await tasks(), ['Final revision', 'Past papers', 'Practice problems', 'Review all notes'].map(n => n + FOR));
            await plan('classic'); assert.match(await words(ask()), /Everything here is already planned/); await shut();
        });
        await check('BL-P6 a deleted plan task can be planned again, and its old block goes', async () => {
            await seed(); await plan(); await apply();
            // The task goes without its block, as an older version left it.
            await run(name => { todos = todos.filter(t => t.task !== name); saveTodosState(); renderTodos(); }, (await tasks()).find(t => t.startsWith('Graphs'))); await tick(600);
            await plan(); const text = await words(ask());
            assert.match(text, /Graphs/); assert.doesNotMatch(text, /already planned/); assert.match(text, /1 planned block has no task any more and is removed/);
            await apply();
            assert.deepEqual([(await tasks()).filter(t => t.startsWith('Graphs')).length, (await blocks()).filter(b => b.title.startsWith('Graphs')).length, (await blocks()).length], [1, 1, 3]);
            await plan(); assert.match(await words(ask()), /Everything here is already planned/); await shut();
        });
        await check('BL-D14 an archived plan task is not open work', async () => {
            await seed(); await plan('due'); await apply();
            await run(() => { todos.find(t => t.task.startsWith('Graphs')).archived = true; saveTodosState(); renderTodos(); }); await tick(600);
            assert.match(await words(row(21)), /0 of 2 plan tasks done/);
            await plan(); assert.match(await words(ask()), /Graphs/); await shut();
            await row(21).locator('[data-delete]').click(); await tick();
            assert.match(await words(ask()), /2 open tasks/); assert.doesNotMatch(await words(ask()), /3 open tasks/);
            await page.getByRole('button', { name: /^Remove open tasks/ }).click(); await tick();
            assert.deepEqual(await run(() => todos.filter(t => /Olympiad|^Graphs/.test(t.task)).map(t => [t.archived, t.examPlanId ?? null])), [[true, null]]);
        });
        await check('BL-D13 renaming the exam carries to its tasks and blocks, says how many, and leaves a title the student wrote', async () => {
            await seed(); await plan(); await apply();
            await run(() => { todos.find(t => t.task.startsWith('Past paper')).task = 'My own paper'; saveTodosState(); renderTodos(); }); await tick();
            await rename('Regional Round');
            assert.deepEqual(await tasks(), ['Final revision for MTH401 Regional Round', 'Graphs for MTH401 Regional Round', 'My own paper']);
            assert.ok((await blocks()).every(b => b.title.endsWith('MTH401 Regional Round') && b.reason.includes('MTH401 Regional Round')), JSON.stringify(await blocks()));
            assert.match((await app.toast()).join(' '), /MTH401 Regional Round updated\. 2 tasks and 3 blocks updated to match/);
            await app.undo(); assert.deepEqual(await tasks(), ['Final revision' + FOR, 'Graphs' + FOR, 'My own paper']);
            assert.ok((await blocks()).every(b => b.title.endsWith(OLY)));
        });
        await check('BL-D13 renaming a topic carries to its task and block', async () => {
            await seed(); await plan(); await apply();
            await row(21).locator('[data-topics]').last().click(); await tick();
            await edit('topic:x1:name', 'Trees');
            assert.ok((await tasks()).includes('Trees' + FOR)); assert.ok((await blocks()).some(b => b.title === 'Trees' + FOR));
            assert.match((await app.toast()).join(' '), /Graphs is now Trees\. 1 task and 1 block updated to match/);
            await app.undo(); assert.ok((await tasks()).includes('Graphs' + FOR));
        });
        await check('BL-D14 a new subject carries to the plan, and not to a subject the student chose', async () => {
            await seed(); await plan(); await apply();
            await run(() => { const t = todos.find(t => t.task.startsWith('Past paper')); t.subject = 'PHY110'; t.subjectId = 's-phy110'; saveTodosState(); renderTodos(); }); await tick();
            await edit('exam:21:subject', 'SKYTEST');
            const now = await run(() => todos.filter(t => t.examPlanId === 21).map(t => [t.task, t.subject, t.subjectId]).sort());
            assert.deepEqual(now, [['Final revision for SKYTEST Olympiad Qualifier', 'SKYTEST', 's-skytest'], ['Graphs for SKYTEST Olympiad Qualifier', 'SKYTEST', 's-skytest'], ['Past paper for SKYTEST Olympiad Qualifier', 'PHY110', 's-phy110']]);
            assert.ok((await blocks()).every(b => b.subjectId === 's-skytest' && b.activity === 'SKYTEST'));
            await app.undo(); assert.ok((await blocks()).every(b => b.subjectId === 's-mth401'));
        });
        await check('BL-D14 a renamed subject code changes the names that plans gave', async () => {
            await seed(); await plan(); await apply(); await run(() => Study.subjects.rename('s-mth401', 'MAT 4')); await tick(600);
            assert.deepEqual(await tasks(), ['Final revision', 'Graphs', 'Past paper'].map(n => n + ' for MAT 4 Olympiad Qualifier'));
            assert.ok((await blocks()).every(b => b.title.endsWith('for MAT 4 Olympiad Qualifier') && b.reason.includes('· MAT 4 Olympiad')));
            await app.undo(); assert.ok((await tasks()).every(t => t.endsWith(OLY)));
        });
        await check('BL-D14 names from an older plan follow a topic rename and still guard and join', async () => {
            await seed(withTasks([own(80, 'Graphs', { examPlanId: 21, examPlanStep: 0, dueDate: '2027-01-16', examPlanDue: '2027-01-16' }), own(81, 'Review all MTH401 notes')]));
            await plan('classic'); assert.match(await words(ask()), /Add Review all MTH401 notes|Review all MTH401 notes/); assert.equal(await page.locator('dialog[open] [data-join]').count(), 1); await shut();
            await run(() => { Study.links.add('task-topic', { kind: 'task', id: 80 }, { kind: 'topic', id: 'x1' }, { toast: false }); }); await tick();
            await row(21).locator('[data-topics]').last().click(); await tick(); await edit('topic:x1:name', 'Trees');
            assert.ok((await tasks()).includes('Trees'), JSON.stringify(await tasks()));
        });

        const joinOwn = async () => {
            await seed(withTasks([own(90, 'Graphs', { dueDate: '2027-01-16', notes: 'my own' })]));
            await plan(); await page.locator('dialog[open] [data-join="0"]').check(); await tick();
            assert.equal(await page.locator('dialog[open] [data-tick="topic:x1"]').isChecked(), false);
            await apply();
        };
        await check('BL-D14 a task of the student that joined the plan is never deleted with it', async () => {
            await joinOwn();
            assert.deepEqual(await run(() => { const t = todos.find(t => t.id === 90); return [t.examPlanId, t.examPlanJoined]; }), [21, true]);
            await row(21).locator('[data-delete]').click(); await tick();
            const text = await words(ask());
            assert.match(text, /2 open tasks and 2 planned blocks/); assert.match(text, /"Graphs", your own task/);
            await page.getByRole('button', { name: 'Remove open tasks' }).click(); await tick();
            const kept = () => run(() => todos.filter(t => t.id === 90 || t.id > 1e6).map(t => [t.task, t.notes, t.examPlanId ?? null, t.examPlanJoined ?? null]));
            assert.deepEqual(await kept(), [['Graphs', 'my own', null, null]]);
            assert.match((await app.toast()).join(' '), /MTH401 Olympiad Qualifier deleted with 2 topics\. 2 tasks and 2 blocks removed\. "Graphs" stays in Tasks/);
            assert.deepEqual([(await blocks()).length, await run(() => Study.links.all().filter(l => !l.off).length)], [0, 0]);
            await app.undo(); assert.equal((await tasks()).length, 3); assert.equal((await blocks()).length, 2);
        });
        await check('BL-D14 a joined task from an older plan is kept too', async () => {
            await seed(withTasks([own(90, 'Graphs', { examPlanId: 21, examPlanStep: 0, examPlanDue: '', dueDate: '2027-01-16' })]));
            await row(21).locator('[data-delete]').click(); await tick(); await page.getByRole('button', { name: 'Delete exam' }).click(); await tick();
            assert.deepEqual(await run(() => [todos.some(t => t.id === 90), exams.length]), [true, 2]);
        });
        await check('BL-D14 the delete dialog says what each choice does, Keep keeps the blocks, and Cancel changes nothing', async () => {
            await seed(); await plan(); await apply();
            await row(21).locator('[data-delete]').click(); await tick();
            const text = await words(ask());
            assert.match(text, /Delete MTH401 Olympiad Qualifier\?/); assert.match(text, /The 3 tasks stay in Tasks and the 3 blocks stay in Schedule\. They lose the link to this exam/); assert.match(text, /Deletes the 3 tasks and the 3 planned blocks/);
            await page.getByRole('button', { name: 'Cancel' }).click(); await tick(); assert.equal(await run(() => exams.length), 3);
            await row(21).locator('[data-delete]').click(); await tick(); await page.getByRole('button', { name: 'Keep tasks' }).click(); await tick();
            assert.deepEqual([await run(() => exams.length), await tasks(), (await blocks()).length], [2, [], 3]);
            assert.match((await app.toast()).join(' '), /3 tasks and 3 blocks stay/);
            await app.undo(); assert.equal((await tasks()).length, 3);
        });
        await check('BL-D14 a task added from a topic is named, stays and loses its link', async () => {
            await seed(); await row(21).locator('[data-topics]').last().click(); await tick();
            await page.locator('[data-more="topic:x1"]').click(); await page.getByRole('menuitem', { name: 'Add task' }).click(); await tick();
            assert.equal(await words(ask().locator('h2')), 'Add task for Graphs in ' + OLY);
            await apply(); await row(21).locator('[data-delete]').click(); await tick();
            assert.match(await words(ask()), /"Practise Graphs", added from a topic/);
            await page.getByRole('button', { name: 'Delete exam' }).click(); await tick();
            assert.deepEqual(await run(() => [todos.some(t => t.task === 'Practise Graphs'), Study.links.all().filter(l => l.type === 'task-topic').length]), [true, 0]);
            assert.match((await app.toast()).join(' '), /"Practise Graphs" stays in Tasks/);
            await app.undo(); assert.equal(await run(() => Study.links.all().filter(l => l.type === 'task-topic').length), 1);
        });
        await check('BL-D14 after a delete, focus goes to the next exam', async () => {
            await seed(); await row(21).locator('[data-delete]').focus(); await app.press('Enter');
            await page.getByRole('button', { name: 'Delete exam' }).focus(); await app.press('Enter');
            assert.match(await app.focus(), /SKYTEST Mid Term/); await app.undo(); assert.equal(await run(() => exams.length), 3);
        });
        await check('BL-D13 removing a topic says that its task and block stay', async () => {
            await seed(); await plan(); await apply(); await run(() => removeExamTopic(21, 0)); await tick();
            assert.match((await app.toast()).join(' '), /Graphs removed from MTH401 Olympiad Qualifier\. Its 1 task and 1 block stay/);
        });
        await check('BL-D14 a second load writes nothing', async () => {
            await seed(); await plan(); await apply(); const keep = () => run(() => ['exams_v1', 'todosState_v4', 'study_links_v1', 'study_schedule_dates_v1'].map(k => localStorage[k]).join());
            await app.reload(); await app.view('exams'); const one = await keep(); await app.reload(); await app.view('exams'); assert.equal(await keep(), one);
        });
        finish(app);
    } finally { await browser.close(); }
})();
