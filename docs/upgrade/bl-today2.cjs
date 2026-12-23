// Backlog checks for Today: capture help and toasts. The first part is bl-today.cjs.
// SHOTS=<folder> saves screenshots.
const { assert, chromium, start, suite } = require('./bl-fixture.cjs');
const shots = process.env.SHOTS, F = '[data-feature="F01"] ';
const week = (over = {}) => ({ currentDay: 'wednesday', slotsByDay: { ...Object.fromEntries(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(d => [d, []])), ...over } });

(async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    let app;
    try {
        app = await start(browser, { theme: process.env.THEME || 'dark' });
        const { page, run } = app, flat = s => s.replace(/\s+/g, ' ').trim();
        const text = async s => flat(await page.locator(F + s).first().innerText());
        const seed = async (extra = {}, now = '2027-01-13T10:00:00') => { await page.clock.setSystemTime(new Date(now)); await app.seed(extra); await app.view('today'); };
        const shot = async (name, full = true) => shots && page.screenshot({ path: `${shots}/${name}.png`, fullPage: full });
        const toast = async () => (await app.toast()).join(' | ');

        // ---------- Capture help ----------
        const help = page.getByRole('button', { name: 'How to write a line' });
        await check('BL-D10 the help opens and closes, by mouse and keyboard, and states the defaults', async () => {
            await seed(); assert.equal(await page.locator('#captureTips').isVisible(), false); await help.focus(); await app.press('Enter'); assert.equal(await help.getAttribute('aria-expanded'), 'true');
            const t = flat(await page.locator('#captureTips').innerText()); for (const x of ['due fri', 'friday', '25 dec', 'no date', '!high', '90m', 'card SKYTEST | Question | Answer', 'start SKYTEST 25', 'log SKYTEST 40m', 'first or anywhere', 'no date, Medium priority and no subject']) assert.ok(t.includes(x), x); await shot('help');
            await app.press('Tab', 'Escape'); assert.equal(await page.locator('#captureTips').isVisible(), false); assert.match(await app.focus(), /How to write a line/); assert.equal(await help.getAttribute('aria-expanded'), 'false');
        });
        await check('BL-D10 every documented form is read the way the help says', async () => {
            const bad = await run(() => {
                const out = [], C = Study.capture, read = x => C.read(x)[0];
                for (const b of document.querySelectorAll('#captureTips [data-example]')) { const r = read(b.dataset.example), want = /^(todo|start|log|card)/.exec(b.dataset.example)[1].replace('todo', 'task'); if (r.kind !== want || r.problem) out.push(b.dataset.example + ' ' + r.kind + ' ' + (r.problem || '')); }
                const full = read(document.querySelector('#captureTips [data-example^="todo"]').dataset.example); if (full.title !== 'Read chapter 2' || ['subject', 'date', 'priority', 'length'].some(k => C.value(full, k) == null)) out.push('full line ' + JSON.stringify(full.chips));
                for (const c of document.querySelectorAll('#captureTips code')) { const r = read('todo: Essay ' + c.textContent); if (r.title !== 'Essay' || r.problem || !r.chips.length) out.push(c.textContent); }
                const first = read('todo: SKYTEST Essay'); if (C.value(first, 'subject') !== 's-skytest') out.push('code first');
                const quoted = read('todo: Essay "due fri"'); if (quoted.title !== 'Essay due fri') out.push('quotes ' + quoted.title); return out;
            }); assert.deepEqual(bad, []);
        });
        await check('BL-D10 an example fills the field, shows its preview before Run, and nothing is saved yet', async () => {
            const before = (await app.store('todosState_v4')).todos.length; await help.click(); await page.locator('#captureTips [data-example^="todo"]').click(); await app.tick(); assert.equal(await app.focus().then(x => /v8CaptureInput/.test(x)), true); assert.equal(await page.locator('#captureTips').isVisible(), false);
            const says = flat(await page.locator('#v8CapturePreview').innerText()); assert.match(says, /Read chapter 2/); assert.match(says, /Read as SKYTEST · Fri, Jan 15 · High · 1 h 30 min/); await shot('preview'); assert.equal((await app.store('todosState_v4')).todos.length, before);
            await app.press('Enter'); await app.tick(600); const t = (await app.store('todosState_v4')).todos.find(x => x.task === 'Read chapter 2'); assert.equal(t.subject, 'SKYTEST'); assert.match(t.priority, /high/i); assert.equal(t.dueDate, '2027-01-15'); assert.equal(t.estimatedMinutes, 90); await app.undo(); assert.equal((await app.store('todosState_v4')).todos.length, before);
        });
        await check('BL-G2 a bare line shows its defaults and the no-date state before Run', async () => {
            const say = async v => { await run(v => { const i = document.getElementById('v8CaptureInput'); i.focus(); i.value = v; i.dispatchEvent(new Event('input')); }, v); await app.tick(); return flat(await page.locator('#v8CapturePreview').innerText()); };
            assert.match(await say('todo: Read ch 4'), /Read ch 4.*No date/); assert.match(await say('todo: Read ch 4'), /Medium/); assert.match(await say('todo: Read ch 4 no date'), /Read as No date/); assert.doesNotMatch(await say('todo: Read ch 4 due 31/02'), /Read as/); await say('');
            assert.equal(flat(await page.locator('#v8CapturePreview').innerText()), '');
        });
        await check('BL-D10 without subjects the help shows the form with CODE and offers no dead example', async () => {
            await seed({ study_subjects_v1: [], scheduleState_v4: week(), todosState_v4: { todos: [] }, attendanceState_v1: null, exams_v1: [], marksState_v1: null, studypro_v7_srs: {}, study_sessions_v1: [], quickNotes_v1: [], studypro_v7_deadlines: [] });
            if (!(await run(() => Study.subjects.list().filter(x => x.id !== 's-other').length))) { await help.click(); assert.match(await page.locator('#captureTips').innerText(), /start CODE 25/); assert.equal(await page.locator('#captureTips [data-example]').count(), 0); }
        });

        // ---------- Named toasts ----------
        await check('BL-G5 hiding, moving and settings name the record, and undo puts it back', async () => {
            await seed({}, '2027-01-13T09:10:00'); const ids = () => run(() => [...document.querySelectorAll('.f01-row')].map(r => r.dataset.id)), before = await ids();
            const id = before.find(x => x.startsWith('task:')), name = flat(await page.locator('.f01-row[data-id="' + id + '"] .title').innerText());
            await page.locator('.f01-row[data-id="' + id + '"]').focus(); await app.press('n'); assert.ok((await toast()).includes('"' + name + '" hidden for today'), await toast()); assert.ok(await run(() => !!document.activeElement.closest('.f01-row')));
            await app.undo(); await run(() => document.activeElement.blur()); await app.tick(); assert.ok((await ids()).includes(id));
            await page.locator('.f01-row[data-id="' + (await ids())[1] + '"]').focus(); await app.press('Alt+ArrowUp'); assert.match(await toast(), /moved to place 1 of \d in Up next/); await app.undo(); await run(() => document.activeElement.blur()); await app.tick();
            await page.locator(F + '[data-do="why"]').click(); await app.tick(); await page.locator('[data-tier="exam"]').click(); await app.tick(); assert.match(await toast(), /"Exams" turned off in suggestions/); await app.press('Escape'); await app.undo();
            await page.locator(F + '[data-do="streak"]').click(); await app.tick(); await page.locator('.f01-min input').fill('30'); await app.press('Enter'); assert.match(await toast(), /Streak counts days from 30 min/); assert.match(await text('.f01-goal'), /Your streak counts days from 30 min/); await app.undo(); assert.match(await text('.f01-goal'), /Your streak uses it/);
        });
        await check('BL-G5 Not now on the suggestion names it and focuses the next action', async () => {
            await seed(); const title = await page.locator('#f01-title').innerText(); await page.locator(F + '[data-do="later"]').click(); await app.tick(); assert.ok((await toast()).includes(title + ' hidden for today'), await toast()); assert.ok(await run(() => !!document.activeElement.closest('[data-f01="hero"]')));
        });
        finish(app);
    } finally { await browser.close(); }
})();
