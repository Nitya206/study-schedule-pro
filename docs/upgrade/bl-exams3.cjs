// Backlog checks, round 2, for exams: the phone sheet, waiting tasks, delete, plan type, running exams, focus, tick boxes and the calendar (D13, D14, D15, D33).
const { assert, chromium, data, task, start, suite } = require('./bl-fixture.cjs');
const OLY = 'MTH401 Olympiad Qualifier';
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    try {
        const app = await start(browser), { page, run, tick } = app, [oly, mid, ca] = data().exams_v1;
        const row = id => page.locator(`:is(.f05-exam,.f05-past)[data-id="${id}"]`), ask = () => page.locator('dialog[open]').last(), primary = () => page.locator('dialog[open] footer .primary').last();
        const words = async l => (await l.innerText()).replace(/\s+/g, ' ').trim(), button = name => page.getByRole('button', { name });
        const seed = async (more, wide = 1440) => { await page.setViewportSize({ width: wide, height: 900 }); await app.seed(more); await app.view('exams'); };
        const within = id => run(id => document.activeElement.closest('[data-ref^="exam:"]')?.dataset.ref === 'exam:' + id, id), at = () => run(() => document.activeElement.id);
        const shut = async () => { for (let i = 0; i < 4 && await page.locator('dialog[open]').count(); i++) await app.press('Escape'); };
        const flags = () => run(() => exams.find(x => x.id === 21).pastPaperDone === true);
        const paper = (id, title, more) => task(id, title, { subject: 'MTH401', subjectId: 's-mth401', examPlanId: 21, examPlanStep: 2, examPlanPart: 'paper', ...more });
        const classic = async () => { await row(21).focus(); await app.press('p'); await page.locator('dialog[open] [data-mode=classic]').click(); await tick(); await primary().click(); await tick(); };

        await check('BL-D13 on a phone, Add card from a topic closes the Topics sheet and starts in Front', async () => {
            await seed({}, 390); await row(21).locator('[data-topics]').last().click(); await tick(); assert.equal(await page.locator('dialog[open]').count(), 1);
            await page.locator('dialog[open] [data-more="topic:x1"]').click(); await page.getByRole('menuitem', { name: 'Add card' }).click(); await tick(700);
            assert.deepEqual(await run(() => [document.querySelectorAll('dialog[open]').length, document.body.dataset.activeSub, document.activeElement.name]), [0, 'srs', 'front']);
        });
        await check('BL-D14 Past paper says which task its plan task waits for, and stays unticked', async () => {
            await seed({ todosState_v4: { todos: [task(1, 'First'), paper(2, 'Past paper for ' + OLY, { dependsOn: '1' }), task(3, 'Else')] } });
            await row(21).locator('[data-topics]').last().click(); await tick();
            const box = page.locator('[data-exam="21"] [data-part=paper]'); await box.focus(); await app.press('Space'); await tick();
            assert.equal(await box.isChecked(), false); assert.equal(await flags(), false); assert.equal(await run(() => document.activeElement.dataset.part), 'paper');
            assert.match((await app.toast()).join(' '), /"Past paper for MTH401 Olympiad Qualifier" waits for "First"\. Finish that task first\./); assert.doesNotMatch((await app.toast()).join(' '), /past paper done/);
            await run(() => { changeTaskCompletion(todos.find(t => t.id === 1), true); saveTodosState(); }); await tick(); await box.click(); await tick();
            assert.equal(await box.isChecked(), true); assert.deepEqual(await run(() => todos.find(t => t.id === 2).completed), true);
            await app.reload(); assert.equal(await flags(), true); await app.view('exams'); await row(21).locator('[data-topics]').last().click(); await tick();
            await box.click(); await tick(); assert.deepEqual([await flags(), await run(() => todos.find(t => t.id === 2).completed)], [false, false]);
        });
        await check('BL-D14 parts of a past paper that wait for each other are finished together, and undone together', async () => {
            await seed({ todosState_v4: { todos: [paper(2, 'Past paper (2 of 2)', { dependsOn: '4' }), paper(4, 'Past paper (1 of 2)')] } });
            await row(21).locator('[data-topics]').last().click(); await tick(); const box = page.locator('[data-exam="21"] [data-part=paper]'); await box.click(); await tick();
            assert.deepEqual(await run(() => todos.map(t => t.completed)), [true, true]); assert.equal(await flags(), true);
            await app.undo(); assert.deepEqual(await run(() => todos.map(t => t.completed)), [false, false]); assert.equal(await flags(), false);
        });
        await check('BL-D15 an exam without a plan is deleted only after a confirmation that names it', async () => {
            await seed(); await row(22).locator('[data-delete]').click(); await tick();
            const text = await words(ask()); assert.match(text, /Delete SKYTEST Mid Term\?/); assert.match(text, /No plan tasks are linked to it/); assert.doesNotMatch(text, /Keep/);
            assert.equal(await run(() => exams.length), 3); await app.press('Escape'); assert.equal(await run(() => exams.length), 3); assert.equal(await within(22), true);
            await row(22).locator('[data-delete]').click(); await tick(); await button('Delete exam').click(); await tick(); assert.equal(await run(() => exams.length), 2);
            assert.match((await app.toast()).join(' '), /SKYTEST Mid Term deleted/); await page.locator('#toastContainer').getByRole('button', { name: 'Undo' }).last().click(); await tick(); assert.equal(await run(() => exams.length), 3);
            await row(21).locator('[data-delete]').click(); await tick(); assert.match(await words(ask()), /Its 2 topics go too/); await shut();
        });
        await check('BL-D14 after a Classic plan, "Plan more" opens the plan type that has the missing step', async () => {
            await seed(); await classic(); await app.reload(); await app.view('exams');
            assert.equal(await words(row(21).locator('[data-plan]')), 'Plan 1 more'); await row(21).locator('[data-plan]').click(); await tick();
            assert.equal(await page.locator('dialog[open] [data-mode=timed]').getAttribute('aria-pressed'), 'true'); assert.match(await words(ask()), /Graphs for MTH401/); assert.doesNotMatch(await words(ask()), /already planned/); await shut();
            // A missing Classic step opens Classic again, and the button counts it.
            await run(() => { todos = todos.filter(t => !t.task.startsWith('Practice problems')); saveTodosState(); renderTodos(); }); await tick(600);
            assert.equal(await words(row(21).locator('[data-plan]')), 'Plan 1 more'); await row(21).locator('[data-plan]').click(); await tick();
            assert.equal(await page.locator('dialog[open] [data-mode=classic]').getAttribute('aria-pressed'), 'true'); assert.match(await words(ask()), /Practice problems for MTH401/); await shut();
        });
        await check('BL-D14 deleting an exam with a finished Classic plan says that the done tasks stay', async () => {
            await seed(); await classic(); await run(() => { for (const t of todos) if (t.examPlanId === 21) changeTaskCompletion(t, true); saveTodosState(); renderTodos(); }); await tick(600);
            await row(21).locator('[data-delete]').click(); await tick(); assert.match(await words(ask()), /4 done plan tasks stay in Tasks/);
            await button('Delete exam').click(); await tick(); assert.deepEqual(await run(() => [exams.length, todos.filter(t => / for MTH401 Olympiad/.test(t.task)).length]), [2, 4]);
        });
        await check('BL-D15 an exam that is going on says Now, not 0 days ago', async () => {
            await seed({ exams_v1: [{ ...oly, date: '2027-01-13', time: '09:30', durationMin: 90 }, mid] });
            const text = await words(row(21)); assert.match(text, /^Now /); assert.match(text, /In progress/); assert.doesNotMatch(text, /ago/);
        });
        await check('BL-D33 after Link to Marks focus stays on the same exam', async () => {
            for (const wide of [1440, 390]) for (const way of ['button', 'menu']) {
                await seed({}, wide); assert.equal(await run(() => !document.querySelector('[data-link="22"]')), false, 'the exam has no link yet');
                if (way === 'button') await row(22).locator('[data-link]').focus(); else { await row(22).locator('[data-more^="exam:"]').focus(); }
                await app.press('Enter'); if (way === 'menu') { await page.getByRole('menuitem', { name: 'Link to Marks' }).focus(); await app.press('Enter'); }
                await page.getByRole('menuitem', { name: /Mid Term/ }).focus(); await app.press('Enter'); await tick(600);
                assert.equal(await within(22), true, way + ' ' + await app.focus()); assert.match(await words(row(22)), /Counts for|entered in Marks/);
            }
        });
        await check('BL-D33 copying topics and marking a topic done keep focus on that exam', async () => {
            await seed({ exams_v1: [oly, { ...ca, topics: [{ id: 'c1', name: 'Clouds', done: false }] }, mid] });
            await row(22).locator('[data-copy]').first().focus(); await app.press('Enter'); await tick(600); assert.equal(await within(22), true, await app.focus());
            await run(() => { const t = todos.find(t => t.id === 1); Study.links.add('task-topic', { kind: 'task', id: 1 }, { kind: 'topic', id: 'x1' }, { toast: false }); changeTaskCompletion(t, true); saveTodosState(); }); await tick(600);
            await row(21).locator('[data-topics]').last().click(); await tick(); await page.locator('[data-markdone=x1]').focus(); await app.press('Enter'); await tick();
            assert.equal(await run(() => document.activeElement.dataset.done), 'x1'); assert.equal(await run(() => exams.find(x => x.id === 21).topics[0].done), true);
        });
        await check('BL-D33 Another name starts in the name field, with the old name ready to replace', async () => {
            await seed(); await row(21).locator('[data-kind]').click(); await page.getByRole('menuitem', { name: 'Another name' }).click(); await tick();
            assert.equal(await at(), 'f05-f-nameText'); await page.keyboard.type('Finals'); await primary().click(); await tick(); assert.equal(await run(() => exams.find(x => x.id === 21).name), 'Finals');
        });
        await check('BL-D33 an empty exam line says what to type, tied to the field', async () => {
            await seed(); const line = page.locator('#f05-line');
            for (const way of ['Enter', 'button']) {
                await line.fill(''); if (way === 'Enter') await line.press('Enter'); else await page.locator('.f05-composer [data-add]').click(); await tick(100);
                assert.match(await words(page.locator('#' + await line.getAttribute('aria-describedby'))), /^Type a subject and a date first/); assert.equal(await line.getAttribute('aria-invalid'), 'true'); assert.equal(await at(), 'f05-line');
                await line.pressSequentially('s'); assert.equal(await line.getAttribute('aria-invalid'), null); assert.doesNotMatch(await words(page.locator('#f05-say')), /first/);
            }
            await line.fill('skytest ca2'); await line.press('Enter'); await tick(100); assert.equal(await line.getAttribute('aria-invalid'), 'true'); assert.match(await words(page.locator('#f05-say')), /date/i);
        });
        await check('BL-D33 Add exam without a date ties the error to the field, and typing clears it', async () => {
            await seed(); await page.locator('.f05-composer [data-form]').click(); await tick(); await primary().click(); await tick(100);
            const date = page.locator('#f05-f-date'), ids = (await date.getAttribute('aria-describedby') || 'none').split(' ');
            assert.equal(await words(page.locator('#' + ids.at(-1))), 'Choose a date'); assert.equal(await date.getAttribute('aria-invalid'), 'true'); assert.equal(await at(), 'f05-f-date');
            await date.fill('2027-02-20'); assert.equal(await date.getAttribute('aria-invalid'), null); assert.equal(await words(page.locator('#' + ids.at(-1))), '');
            const time = await page.locator('#f05-f-time').getAttribute('aria-describedby'); assert.equal(await words(page.locator('#' + time.split(' ')[0])), 'Optional'); await shut();
        });
        // Every tick box in view: its own size, and the size of the area around its middle that reaches it.
        const boxes = sel => run(sel => [...document.querySelectorAll(sel)].map(b => {
            b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
            const hit = (dx, dy) => { const e = document.elementFromPoint(x + dx, y + dy); return e === b || e?.closest('label')?.contains(b); };
            return [Math.round(r.width), Math.round(r.height), hit(0, -20), hit(0, 20), hit(19, 0), hit(-19, 0)].join();
        }), sel);
        await check('BL-D13 exam tick boxes are 20 px in a 44 px target on a phone', async () => {
            const want = '20,20,true,true,true,true'; await seed({}, 390);
            await row(21).locator('[data-topics]').last().click(); await tick(); let got = await boxes('dialog[open] [data-done]'); assert.equal(got.length, 2); assert.deepEqual([...new Set(got)], [want]);
            assert.deepEqual((await boxes('dialog[open] [data-part]')).map(b => b.slice(0, 15)), Array(2).fill('20,20,true,true')); await shut();
            await row(21).locator('[data-plan]').click(); await tick(); got = await boxes('dialog[open] [data-tick]'); assert.equal(got.length, 3); assert.deepEqual([...new Set(got)], [want]);
            await page.locator('dialog[open] [data-tick="topic:x1"]').click(); await tick(); assert.equal(await page.locator('dialog[open] [data-tick="topic:x1"]').isChecked(), false); await shut();
            await seed(); await row(21).locator('[data-topics]').last().click(); await tick(); assert.deepEqual((await boxes('.f05-topics input[type=checkbox]')).map(b => b.slice(0, 5)), Array(4).fill('20,20'));
        });
        await check('BL-D33 arrow keys move between the days of the calendar, and one day is a Tab stop', async () => {
            await seed(); const day = () => run(() => document.activeElement.dataset.day), days = '.f05-days [data-day]';
            assert.deepEqual(await page.locator(days + '[tabindex="0"]').evaluateAll(l => l.map(e => e.dataset.day)), ['2027-01-13']);
            await page.locator('.f05-days [data-day="2027-01-13"]').focus();
            for (const [key, to] of [['ArrowRight', '2027-01-14'], ['ArrowDown', '2027-01-21'], ['ArrowLeft', '2027-01-20'], ['ArrowUp', '2027-01-13']]) { await app.press(key); assert.equal(await day(), to); }
            assert.equal(await run(() => document.body.dataset.activeSub), 'exams');
            await page.locator('.f05-days [data-day="2027-01-31"]').focus(); await app.press('ArrowRight'); assert.equal(await day(), '2027-02-01'); assert.match(await words(page.locator('.f05-cal h3')), /February 2027/);
            await tick(60000); assert.equal(await day(), '2027-02-01'); await app.press('ArrowLeft'); assert.equal(await day(), '2027-01-31');
            assert.equal(await page.locator(days + '[tabindex="0"]').count(), 1); await app.press('Enter'); assert.match(await words(page.locator('.f05-date')), /Jan 31|31 Jan/);
            await run(() => document.querySelector('.f05-cal').scrollIntoView()); await page.locator('.f05-cal [data-month="1"]').click(); await tick(); assert.equal(await page.locator(days + '[tabindex="0"]').count(), 1);
        });
        finish(app);
    } finally { await browser.close(); }
})();
