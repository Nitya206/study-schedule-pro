// Backlog checks for Marks, round 3: a form whose save is refused keeps what was typed, and nothing claims success.
// STUDY_FILE=/tmp/marks.html node docs/upgrade/bl-marks4.cjs
const { assert, chromium, start, suite, theory, course } = require('./bl-fixture.cjs');
const { check, finish } = suite();
const state = (...terms) => ({ semesters: terms.map((subjects, i) => ({ id: i + 1, name: 'Term ' + (i + 1), targetSGPA: null, subjects })), improveThreshold: 7 });
const FILL = () => { let cur = ''; for (let s = 1 << 20; s >= 1; s >>= 1) for (;;) { try { localStorage.setItem('filler', cur + 'x'.repeat(s)); cur += 'x'.repeat(s); } catch { break; } } };
(async () => {
    const browser = await chromium.launch();
    try {
        const app = await start(browser), { page, run, tick } = app;
        const load = async marks => { await app.seed({ marksState_v1: marks }); await app.view('marks'); await run(() => document.querySelectorAll('.f07-ledger,.f07-ledger details.f07-term').forEach(d => { d.open = true; })); await tick(); };
        const at = s => page.locator('[data-feature=F07] ' + s).first(), dialog = () => page.locator('dialog[open]').last(), text = async () => (await dialog().innerText()).replace(/\s+/g, ' ');
        const raw = () => run(() => localStorage.marksState_v1), free = () => run(() => localStorage.removeItem('filler')), toasts = async () => (await app.toast()).join(' | '), save = async () => { await dialog().locator('footer .primary').click(); await tick(600); };
        const MINE = () => state([course(1, 'AAA101: One', 4, theory([5, 5], [20, 25], [14, 20], [])), course(2, 'BBB101: Two', 4, theory([5, 5], [20, 25], [14, 20], [40, 50]))]);

        await load(MINE());
        await check('BL-D18 Add course keeps the typed course when the store is full, and adds it on the next try', async () => {
            const was = await raw(); await at('[data-add] [name=name]').fill('CSE777: Distributed Systems'); await at('[data-add] [name=credits]').fill('3'); await at('[data-add] [name=type]').selectOption('practical'); await run(FILL); await at('[data-add] [name=name]').press('Enter'); await tick(700);
            const now = () => run(() => { const f = document.querySelector('[data-add]'); return ['name', 'credits', 'type'].map(k => f.elements[k].value); });
            assert.deepEqual(await now(), ['CSE777: Distributed Systems', '3', 'practical']); assert.equal(await raw(), was); assert.match(await toasts(), /Not saved/); assert.doesNotMatch(await toasts(), /CSE777 added/); assert.equal(await run(() => document.activeElement.name), 'name');
            await free(); await at('[data-add] [name=name]').press('Enter'); await tick(700); const c = (await app.store('marksState_v1')).semesters[0].subjects; assert.deepEqual([c.length, c[2].name, c[2].credits, c[2].type], [3, 'CSE777: Distributed Systems', 3, 'practical']);
            assert.deepEqual(await now(), ['', '', 'theory']); await app.undo(); assert.equal((await app.store('marksState_v1')).semesters[0].subjects.length, 2);
        });
        await check('BL-D18 a mark that cannot be saved stays in its field with the reason', async () => {
            const was = await raw(), f = at('[data-score]>>nth=3'); await run(FILL); await f.fill('31.25/50.125'); await f.press('Enter'); await tick(700); assert.equal(await f.inputValue(), '31.25/50.125'); assert.match(await at('.f07-part .st-error').innerText(), /Not saved, no storage left/); assert.equal(await raw(), was);
            await free(); await f.press('Enter'); await tick(700); assert.equal((await app.store('marksState_v1')).semesters[0].subjects[0].components[3].scored, 31.25); assert.equal(await page.locator('[data-feature=F07] .f07-part .st-error').count(), 0);
        });
        await check('BL-D18 a new term, a saved plan, details and the attendance table keep their form when the store is full', async () => {
            await load(MINE()); const was = await raw();
            const forms = [['term', () => at('[data-do=newTerm]').click(), 'input[name=name]', 'Summer term'], ['plan', () => at('[data-do=savePlan]').click(), 'input[name=name]', 'Safe plan'],
                ['details', async () => { await at('[data-more="mark:1"]').click(); await page.getByRole('menuitem', { name: /Planning details/ }).click(); }, 'input[name=before]', '12'], ['table', () => run(() => Study.marks.openAttendanceTable()), '[data-a=from]', '80']];
            for (const [name, go, field, value] of forms) {
                await free(); await go(); await tick(500); await dialog().locator(field).first().fill(value); if (name === 'table') await dialog().locator('[data-a=marks]').fill('3');
                await run(FILL); await save(); assert.equal(await dialog().locator(field).first().inputValue(), value, name + ' text'); assert.equal(await raw(), was, name + ' refused'); assert.doesNotMatch(await toasts(), { term: /Summer term added/, plan: /"Safe plan" saved/, details: /details saved/, table: /table saved/ }[name], name + ' claims nothing');
                if (name !== 'table') assert.match(await text(), /Not saved\. What you typed is still here/, name);
                await free(); await save(); assert.equal(await page.locator('dialog[open]').count(), 0, name + ' closed'); assert.notEqual(await raw(), was, name + ' saved'); await app.undo(); assert.equal(await raw(), was, name + ' undone');
            }
        });
        await check('BL-D19 a portal import that cannot be saved stays open, and applies once there is room', async () => {
            await load(MINE()); const was = await raw(); await at('[data-do=paste]').click(); await tick(); await dialog().locator('textarea').fill('AAA101 : One\nEnd Term\nMarks Obtained : 33 / 50\nWeighted Marks : 33 / 50\n'); await tick(); await run(FILL); await save();
            assert.match(await dialog().locator('textarea').inputValue(), /33 \/ 50/); assert.doesNotMatch(await toasts(), /Nothing was ticked|marks added/); assert.equal(await raw(), was);
            await free(); await save(); const s = await app.store('marksState_v1'); assert.equal(s.semesters[0].subjects[0].components[3].scored, 33); assert.equal(s.importLog.length, 1);
        });
        await check('BL-D18 the first term keeps its choices when the store is full', async () => {
            await load(state()); await at('[data-start] [name=term]').fill('Monsoon'); await at('[data-start] [name=credits]').fill('7'); await at('[data-start] .f07-tick:nth-child(2) [name=on]').uncheck(); await run(FILL); await at('[data-start] button[type=submit]').click(); await tick(800);
            assert.deepEqual(await run(() => { const f = document.querySelector('[data-start]'); return [f.elements.term.value, f.querySelector('[name=credits]').value, f.querySelectorAll('[name=on]:checked').length]; }), ['Monsoon', '7', 2]);
            await free(); await at('[data-start] button[type=submit]').click(); await tick(800); const [t] = (await app.store('marksState_v1')).semesters; assert.deepEqual([t.name, t.subjects.length, t.subjects[0].credits], ['Monsoon', 2, 7]);
        });
        finish(app);
    } finally { await browser.close(); }
})();
