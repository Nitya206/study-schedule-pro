// Backlog checks for search and quick capture, third round: lines without a task name, and lines that open with start or study (D10).
const { assert, chromium, start, suite } = require('./bl-fixture.cjs');
(async () => {
    const browser = await chromium.launch(), { check: base, finish } = suite();
    try {
        const app = await start(browser), { page, run, tick, press } = app;
        const find = async text => { await run(q => Study.finder.open(q), text); await tick(250); };
        const rows = text => run(q => Study.finder.rows(q), text), titles = async () => (await app.store('todosState_v4')).todos.map(x => x.task), line = () => page.locator('#commandInput').inputValue();
        const check = (name, fn) => base(name, async () => { await run(() => { Study.ui.closePopover(); Study.finder.close(); sessionStorage.clear(); }); await tick(200); await fn(); });
        const NAMELESS = ['todo:', 'task:', 'todo: due fri', 'todo: !high', 'task: tomorrow', 'todo due fri', 'add task !high', 'TODO:!high'];

        await check('BL-D10 a task line without a name is refused in search, by Enter and by Ctrl+Enter', async () => {
            const n = await titles();
            for (const q of NAMELESS) {
                for (const key of ['Enter', 'ControlOrMeta+Enter']) {
                    await find(q); await press(key); await tick(300);
                    assert.deepEqual(await titles(), n, q + ' ' + key); assert.equal(await line(), q); assert.match(await app.text('.f12-note'), /Add a task name/, q + ' ' + key);
                }
                assert.match(await app.text('.f12-row.selected'), /New task\s+Add a task name/, q);
            }
            await find('!high'); await press('ControlOrMeta+Enter'); assert.deepEqual(await titles(), n); await find('due fri'); await press('ControlOrMeta+Enter'); assert.deepEqual(await titles(), n);
        });
        await check('BL-D10 a chip chosen before the name joins the line, and the name completes it', async () => {
            await find('todo:'); await page.locator('.selected [data-chip]').filter({ hasText: 'No date' }).click(); await tick(); await page.locator('.st-popover button').filter({ hasText: 'Tomorrow' }).click(); await tick();
            assert.equal(await line(), 'todo: tomorrow'); await page.locator('#commandInput').fill('todo: tomorrow Pack bag'); await tick(); await press('Enter'); await tick(300);
            const t = (await app.store('todosState_v4')).todos.find(x => x.task === 'Pack bag'); assert.equal(t.dueDate, '2027-01-14'); await app.undo();
        });
        await check('BL-D10 quick capture on Today refuses the same lines and keeps the text', async () => {
            await app.view('today'); const n = await titles(), field = page.locator('#v8CaptureInput');
            for (const q of NAMELESS) {
                await field.evaluate((e, q) => { e.value = q; e.dispatchEvent(new Event('input')); }, q); await tick(); assert.match(await app.text('#v8CapturePreview'), /Add a task name/, q);
                await run(() => v8RunCapture()); await tick(); assert.deepEqual(await titles(), n, q); assert.equal(await field.inputValue(), q); assert.match((await app.toast()).join(' '), /Add a task name/, q);
            }
            await field.evaluate(e => { e.value = 'todo: read the notes !high'; e.dispatchEvent(new Event('input')); }); await run(() => v8RunCapture()); await tick();
            const t = (await app.store('todosState_v4')).todos.find(x => x.task === 'read the notes'); assert.equal(t.priority.toLowerCase(), 'high'); await app.undo();
        });
        await check('BL-D10 a line that is only words, a code or a day still names a task', async () => {
            for (const [q, want] of [['todo: read', 'read'], ['task:read', 'read'], ['todo: 2027', '2027'], ['SKYTEST tomorrow', 'SKYTEST tomorrow']]) { await find(q); await press('ControlOrMeta+Enter'); await tick(300); assert.ok((await titles()).includes(want), q); await app.undo(); }
        });
        await check('BL-D10 start with a subject starts it, and the code alone still opens the subject', async () => {
            for (const q of ['start MTH401', 'focus MTH401']) { const r = (await rows(q))[0]; assert.deepEqual([r.reading, r.verb, r.title], ['start', 'Start', 'MTH401'], q); }
            const alone = (await rows('MTH401'))[0]; assert.notEqual(alone.reading, 'start');
            await app.view('today'); await find('start MTH401'); assert.ok((await rows('start MTH401')).some(r => /MTH401/.test(r.title) && r.reading !== 'start')); await press('Enter'); await tick(500);
            const l = await run(() => Study.session.current()); assert.equal(await run(id => Study.subjects.get(id)?.code, l.subjectId ?? l.segments?.at(-1).subjectId), 'MTH401');
            assert.notEqual(await run(() => document.body.dataset.activeSub), 'settings'); await run(() => Study.session.cancel()); await tick();
        });
        await check('BL-D10 hours count in a start line, and a date or a time makes it a task', async () => {
            const same = q => run(q => { const a = Study.capture.read(q)[0], b = Study.finder.rows(q)[0]; return { kind: a.kind, reading: b.reading, minutes: a.minutes, verb: b.verb }; }, q);
            const hour = await same('start MTH401 1h'); assert.deepEqual([hour.kind, hour.reading, hour.minutes, hour.verb], ['start', 'start', 60, 'Start 1 h']);
            for (const q of ['start MTH401 tomorrow', 'study MTH401 fri', 'start MTH401 at 18:00']) { const r = await same(q); assert.deepEqual([r.kind, r.reading], ['task', 'task'], q); }
        });
        finish(app);
    } finally { await browser.close(); }
})();
