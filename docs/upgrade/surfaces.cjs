// Checks for dialogs, inline editing, navigation and search in src/surfaces.js.
const assert = require('node:assert/strict');
const { open, chromium } = require('./walk.cjs');
const shots = process.env.SHOTS;
async function suite(browser, width, theme) {
    const page = await open(browser, width, theme), label = theme + '-' + width, results = [], errors = [];
    page.setDefaultTimeout(4000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => { errors.push('native dialog: ' + d.message()); d.dismiss(); });
    const run = (fn, arg) => page.evaluate(fn, arg);
    const check = async (name, fn) => {
        try { await fn(); results.push(true); }
        catch (error) { results.push(false); console.log('FAIL', label, name, error.message.split('\n').slice(0, 6).join(' | ')); }
    };
    const shot = async name => shots && page.screenshot({ path: `${shots}/${label}-${name}.png` });
    await run(() => {
        localStorage.clear();
        localStorage.setItem('study_subjects_v1', JSON.stringify([{ code: 'CSE205', name: 'Data Structures', weeklyHours: 6 }, { code: 'MTH174', weeklyHours: 4 }]));
        localStorage.setItem('todosState_v4', JSON.stringify({ todos: [{ id: 11, task: 'Trees problem set', subject: 'CSE205' }] }));
        localStorage.setItem('exams_v1', JSON.stringify([{ id: 21, subject: 'CSE205', name: 'MTE', date: '2027-02-01', topics: [] }]));
        localStorage.setItem('v8_nav_prefs', JSON.stringify({ off: { exams: true }, order: {} }));
    });
    await page.reload(); await page.waitForTimeout(700);

    await check('confirm focuses Cancel, traps focus and restores the opener', async () => {
        await page.locator('#colorSwitch').focus();
        await run(() => { window.answer = null; Study.ui.confirm({ title: 'Delete Sem 3?', body: 'Its 5 courses go with it.', action: 'Delete', danger: true }).then(v => { window.answer = v; }); });
        assert.equal(await run(() => document.activeElement.textContent), 'Cancel');
        await shot('confirm');
        await page.keyboard.press('Escape');
        assert.deepEqual(await run(() => [window.answer, document.activeElement.id]), [false, 'colorSwitch']);
    });
    await check('form keeps input after an error and submits on Enter', async () => {
        await run(() => { Study.ui.addSubject().then(v => { window.answer = v; }); });
        await page.getByLabel('Course code').fill('CSE205');
        await page.keyboard.press('Enter');
        assert.match(await page.locator('.st-dialog .st-error:not(:empty)').first().innerText(), /already exists/);
        await shot('form');
        await page.getByLabel('Course code').fill('PHY101');
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => subjectList.some(s => s.code === 'PHY101'));
        assert.equal(await page.locator('dialog[open]').count(), 0);
        await page.locator('#toastContainer .toast-action').last().click();
        assert.equal(await run(() => subjectList.some(s => s.code === 'PHY101')), false);
    });
    await check('undo stays clickable above an open sheet', async () => {
        await run(() => { window.sheet = Study.ui.sheet({ title: 'Edit', content: '<button>Field</button>' }); Study.subjects.update('s-cse205', { weeklyHours: 9 }); });
        await page.locator('dialog #toastContainer .toast-action').last().click();
        assert.equal(await run(() => allocation.CSE205.weeklyHours), 6);
        await run(() => window.sheet.close());
        assert.equal(await run(() => document.getElementById('toastContainer').parentElement.tagName), 'BODY');
    });
    await check('inline edit saves, validates, cancels and survives a redraw', async () => {
        await run(() => {
            Study.ui.editable('demo', { title: { label: 'Title', required: true, get: () => todos[0].task, set: (id, v) => { todos[0].task = v; saveTodosState(); draw(); } } });
            const host = document.createElement('div'); host.id = 'demo'; host.style.cssText = 'position:fixed;top:90px;left:20px;z-index:99999;background:var(--panel)'; document.body.append(host);
            window.draw = () => { host.innerHTML = `<button data-edit="demo:11:title">${Study.ui.esc(todos[0].task)}</button>`; };
            draw();
        });
        await page.locator('#demo button').click();
        await page.keyboard.type('Graphs');
        await run(() => draw());
        assert.equal(await page.locator('#demo input').inputValue(), 'Graphs');
        await page.locator('#demo input').press('Enter');
        assert.equal(await run(() => todos[0].task), 'Graphs');
        await page.waitForFunction(() => document.activeElement?.dataset.edit === 'demo:11:title');
        await page.keyboard.press('Enter');
        await page.locator('#demo input').fill('');
        await page.locator('#demo input').press('Enter');
        assert.equal(await page.locator('#demo .st-error').innerText(), 'Enter title');
        await page.locator('#demo input').press('Escape');
        assert.equal(await page.locator('#demo button').innerText(), 'Graphs');
        await run(() => { Study.undo.last(); document.getElementById('demo').remove(); });
        assert.equal(await run(() => todos[0].task), 'Trees problem set');
    });
    await check('menu moves by arrow key and stays inside the window', async () => {
        await run(() => Study.ui.menu(document.querySelector('#colorSwitch'), [{ label: 'Rename', run() {} }, { label: 'Delete', danger: true, run() { window.answer = 'deleted'; } }]));
        await shot('menu');
        const box = await page.locator('.st-popover').boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= width);
        await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
        assert.equal(await run(() => window.answer), 'deleted');
        assert.equal(await page.locator('.st-popover').count(), 0);
    });
    await check('open reaches a hidden section and Back returns', async () => {
        await run(() => jump('todos'));
        await page.waitForTimeout(80);
        await run(() => Study.open({ kind: 'exam', id: 21 }));
        assert.equal(await run(() => document.body.dataset.activeSub), 'exams');
        assert.equal(await run(() => JSON.parse(localStorage.v8_nav_prefs).off.exams), true);
        await page.locator('.st-back').click();
        assert.equal(await run(() => document.body.dataset.activeSub), 'todos');
        assert.equal(await page.locator('.st-back:visible').count(), 0);
        assert.equal(await run(() => Study.open({ kind: 'exam', id: 99 })), false);
    });
    await check('search and link chips resolve records', async () => {
        const r = await run(() => {
            Study.links.add('prep', { kind: 'task', id: 11 }, { kind: 'exam', id: 21 }, { toast: false });
            return { hits: Study.search('cse').map(h => h.kind), chip: Study.links.chips('exam', 21).includes('Trees problem set') };
        });
        assert.equal(r.hits[0], 'subject'); assert.ok(r.hits.includes('task') && r.hits.includes('exam')); assert.ok(r.chip);
    });
    await check('no page errors or native dialogs', async () => assert.deepEqual(errors, []));
    await page.context().close();
    console.log(label, results.filter(Boolean).length + '/' + results.length);
    return results.every(Boolean);
}
(async () => {
    const browser = await chromium.launch();
    const all = await Promise.all([[390, 'light'], [390, 'dark'], [820, 'dark'], [1440, 'light']].map(([w, t]) => suite(browser, w, t)));
    await browser.close();
    process.exit(all.every(Boolean) ? 0 : 1);
})();
