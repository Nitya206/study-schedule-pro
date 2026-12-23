// Backlog checks for Tasks, Attendance and Today, part 4: forms that meet a full browser, and small faults on a phone.
const { assert, chromium, start, suite, task, session, at, data } = require('./bl-fixture.cjs');
const F = '[data-feature="F03"] ', A = '[data-feature="F06"] ', D = 'dialog[open] ', row = id => F + `.f03-row[data-id="${id}"]`;
const LARGE = { fontSize: 'large', settings_v4: { dailyGoal: 4, fontSize: 'large' } }, SHOTS = process.env.SHOTS;
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    const open = async options => { const a = await start(browser, options); apps.push(a); return a; };
    try {
        const app = await open(), { run, page: p } = app;
        const click = async (sel, ms) => { await (typeof sel === 'string' ? p.locator(sel).first() : sel).click(); await app.tick(ms); };
        const press = name => click(p.locator('dialog[open]').last().getByRole('button', { name, exact: true }));
        const field = (label, last = p.locator('dialog[open]').last()) => last.getByLabel(label, { exact: true });
        // Every byte that is left goes to one filler key. The stored data before it is kept for the comparison.
        const fill = () => run(() => {
            document.getElementById('toastContainer').replaceChildren(); window.wasStored = JSON.stringify(Object.entries(localStorage).sort());
            let text = ''; for (let step = 1 << 20; step >= 1; step >>= 1) for (;;) { try { localStorage.setItem('filler', text + 'x'.repeat(step)); text += 'x'.repeat(step); } catch { break; } }
        });
        const empty = () => run(() => localStorage.removeItem('filler'));
        // Nothing was stored, one notice says so, and none claims a success.
        const refused = async () => {
            const kept = await run(() => { const now = Object.entries(localStorage).filter(([k]) => k !== 'filler' && !k.startsWith('v8_last')).sort(), was = JSON.parse(window.wasStored).filter(([k]) => k !== 'filler' && !k.startsWith('v8_last')); return now.filter(([k, v]) => was.find(x => x[0] === k)?.[1] !== v).map(x => x[0]); });
            assert.deepEqual(kept, [], 'stored data changed'); const all = await app.toast(); assert.match(all.join(' | '), /Not saved/); assert.doesNotMatch(all.join(' | '), /Undo|No storage left/);
            await run(() => document.getElementById('toastContainer').replaceChildren());
        };
        const openForm = async () => assert.equal(await p.locator('dialog[open]').count() > 0, true, 'the form closed');
        const saved = async (pattern, sheets = 0) => { await app.tick(300); assert.equal(await p.locator('dialog[open]').count(), sheets); assert.match((await app.toast()).join(' | '), pattern); assert.ok(!/BODY/.test(await app.focus()), 'focus fell to the page'); };
        const get = id => run(id => todos.find(t => String(t.id) === String(id)), id);
        const seed = async (list, more = {}, view = 'todos') => { await app.seed({ ...(list && { todosState_v4: { todos: list } }), ...more }); await app.view(view); };

        await check('BL-R3.2 Add time stays open with its minutes when the browser is full, and saves once there is room', async () => {
            await seed([task(1, 'Read')]); await click(row(1)); await click(row(1) + ' [data-act="addtime"]'); await field('Minutes').fill('47'); await fill(); await press('Add time');
            await openForm(); assert.equal(await field('Minutes').inputValue(), '47'); assert.match(await app.text(D + '.st-formError'), /Not saved\. This browser has no storage left/); await refused();
            await empty(); await press('Add time'); await saved(/47m added to "Read"/); assert.equal(await run(() => Study.sessions.list({ taskId: 1 }).length), 1);
            await app.undo(); assert.equal(await run(() => Study.sessions.list({ taskId: 1 }).length), 0);
        });
        await check('BL-R3.2 changing the length of a session keeps the form and the old length', async () => {
            await seed([task(1, 'Read')], { study_sessions_v1: [session('x', 'SKYTEST', '2027-01-12', '18:00', 40, { taskId: 1 })] }); await click(row(1)); await click(row(1) + ' [data-act="sessions"]'); await click(D + '[data-time="fix"]');
            await field('Minutes').fill('55'); await fill(); await press('Save'); await openForm(); assert.equal(await field('Minutes').inputValue(), '55'); await refused(); assert.equal(await run(() => Study.sessions.get('x').durationSec), 2400);
            await empty(); await press('Save'); await saved(/Session corrected/, 1); assert.equal(await run(() => Study.sessions.get('x').durationSec), 3300);
        });
        await check('BL-R3.2 Add link and the bulk forms stay open with their text', async () => {
            await seed([task(1, 'Read'), task(2, 'Write')]); await click(row(1)); await click(row(1) + ' [data-act="addlink"]'); await field('Address').fill('https://example.com/a'); await field('Label').fill('Slides'); await fill(); await press('Add link');
            await openForm(); assert.equal(await field('Label').inputValue(), 'Slides'); await refused(); assert.equal((await get(1)).links, undefined); await empty(); await press('Add link'); await saved(/Link "Slides" added/);
            await click(F + '[data-act="select"]'); for (const id of [1, 2]) await click(row(id) + ' .f03-check');
            await click(F + '[data-act="bulkestimate"]'); await field('Estimate').fill('1h 40m'); await fill(); await press('Save'); await openForm(); assert.equal(await field('Estimate').inputValue(), '1h 40m'); await refused(); await empty(); await press('Save'); await saved(/estimate is 1h 40m/); assert.equal((await get(2)).estimatedMinutes, 100);
            await click(F + '[data-act="bulkdue"]'); await field('Due date').fill('2027-02-02'); await fill(); await press('Save'); await openForm(); assert.equal(await field('Due date').inputValue(), '2027-02-02'); await refused(); await empty(); await press('Save'); await saved(/due Tue/);
        });
        await check('BL-R3.2 a refused bulk action keeps the selection and changes no row', async () => {
            await seed([task(1, 'Read'), task(2, 'Write')]); await click(F + '[data-act="select"]'); for (const id of [1, 2]) await click(row(id) + ' .f03-check'); await fill();
            // A delete makes room, so it is saved even now.
            for (const act of ['bulkdone', 'bulkarchive']) { await click(F + `[data-act="${act}"]`, 700); assert.match(await app.text(F + '.f03-bulk'), /2 selected/, act); assert.equal(await p.locator(F + '.f03-row.chosen').count(), 2, act); await refused(); }
            for (const id of [1, 2]) { const t = await get(id); assert.deepEqual([t.completed, !!t.archived], [false, false]); }
            await empty(); await click(F + '[data-act="bulkarchive"]', 700); assert.match((await app.toast()).join(), /2 tasks archived/); assert.equal((await get(1)).archived, true);
        });
        await check('BL-R3.2 a refused tick leaves the row open, without the finished look, and with its focus', async () => {
            await seed([task(1, 'Read'), task(2, 'Write')]); await fill(); await p.locator(row(1) + ' .f03-check').focus(); await app.press('Space'); await app.tick(700);
            assert.equal(await p.locator(row(1)).count(), 1); assert.equal(await p.locator(row(1) + '.f03-done').count(), 0); assert.equal(await p.locator(row(1) + ' .f03-check.on').count(), 0); assert.match(await app.focus(), /Finish Read/); await refused();
            await run(() => Study.actions.for('task', 1).find(a => a.label === 'Duplicate').run()); await app.tick(700); await refused(); assert.equal(await p.locator(F + '.f03-row').count(), 2); await empty();
        });
        await check('BL-R3.2 a refused tick on a Shopping List task leaves that list as it was', async () => {
            await seed([], { shopping_list_v1: [{ id: 's1', text: 'Pens', kind: 'need', done: false }] }); await run(() => { syncShoppingTodos(); saveTodosState(); setTodoKind('all'); }); await app.tick(700); const id = await run(() => todos.find(t => t.shopping).id);
            // The list gets shorter with a tick, so it still fits. The tasks do not.
            await fill(); await click(row(id) + ' .f03-check', 700); assert.equal((await app.store('shopping_list_v1'))[0].done, false); assert.equal((await get(id)).completed, false); await refused(); await empty();
            await click(row(id) + ' .f03-check', 700); assert.equal((await app.store('shopping_list_v1'))[0].done, true);
        });
        await check('BL-R3.2 a new step, a repeat and a reminder keep what was typed', async () => {
            await seed([task(1, 'Read', { dueDate: '2027-01-14' })]); await click(row(1)); await p.locator('[data-newstep="1"]').fill('Collect notes'); await fill(); await app.press('Enter'); await app.tick(300);
            assert.equal(await p.locator('[data-newstep="1"]').inputValue(), 'Collect notes'); await refused(); await empty(); await p.locator('[data-newstep="1"]').press('Enter'); await app.tick(300); assert.equal((await get(1)).subtasks.length, 1); assert.equal(await p.locator('[data-newstep="1"]').inputValue(), '');
            await click(row(1) + ' .f03-cell [data-act="repeat"]'); await click('.st-popover [data-day="4"]'); await p.locator('.st-popover [data-until]').fill('2027-03-01'); await fill(); await click('.st-popover [data-save]'); assert.equal(await p.locator('.st-popover [data-until]').inputValue(), '2027-03-01'); assert.equal(await p.locator('.st-popover [data-day="4"][aria-pressed="true"]').count(), 1); await refused();
            await empty(); await click('.st-popover [data-save]'); assert.deepEqual((await get(1)).repeat, { days: [4], until: '2027-03-01' });
            await click(row(1) + ' .f03-cell [data-act="reminder"]'); await p.locator('.st-popover [data-at]').fill('2027-01-13T18:30'); await fill(); await click('.st-popover [data-save]'); assert.equal(await p.locator('.st-popover [data-at]').inputValue(), '2027-01-13T18:30'); await refused(); await empty(); await click('.st-popover [data-save]'); assert.equal((await get(1)).reminderAt, '2027-01-13T18:30');
        });
        await check('BL-R3.2 a template, its tasks and a saved view stay on screen until they are saved', async () => {
            await seed([task(1, 'Read')]); await click(F + '[data-act="tools"]'); await click(p.getByRole('menuitem', { name: 'Templates' })); const n = await run(() => todos.length);
            await click(D + 'details summary'); await fill(); await click(D + 'details[open] [data-tact="add"]'); await openForm(); await refused(); assert.equal(await run(() => todos.length), n); await empty(); await press('New template'); await field('Name').fill('Lab day'); await fill(); await press('Save');
            assert.equal(await field('Name').inputValue(), 'Lab day'); assert.match(await p.locator('dialog[open]').last().innerText(), /Not saved\. This browser has no storage left/); await refused(); await empty(); await press('Save'); await saved(/Template "Lab day" saved/, 1); await app.press('Escape');
            await click(F + '[data-act="views"]'); await click(p.getByRole('menuitem', { name: 'Save this view' })); await field('Name').fill('Mine'); await fill(); await press('Save view'); assert.equal(await field('Name').inputValue(), 'Mine'); await refused(); await empty(); await press('Save view'); await saved(/View "Mine" saved/);
        });
        await check('BL-R3.2 the add line keeps its text, and a full browser still opens rows and shows the list after a reload', async () => {
            await seed([task(1, 'Read')], { study_task_prefs_v1: {} }); await p.locator('#todoInput').fill('Lab sheet fri'); await fill(); await app.press('Enter'); await app.tick(300); assert.equal(await p.locator('#todoInput').inputValue(), 'Lab sheet fri'); assert.match(await app.text('#f03Problem'), /Not saved/); await refused();
            await p.locator('#todoInput').fill(''); await run(() => document.activeElement.blur()); await click(row(1), 500); assert.equal(await p.locator(row(1) + ' .f03-open').count(), 1);
            await run(() => { window.onpagehide = null; const s = JSON.parse(localStorage.getItem('todosState_v4')); s.todos[0].recurring = 'weekly'; s.todos[0].subjectId = undefined; localStorage.removeItem('filler'); localStorage.setItem('todosState_v4', JSON.stringify(s)); }); await fill(); await app.reload(); await app.view('todos'); assert.equal(await p.locator(row(1)).count(), 1); await empty();
        });
        await check('BL-R3.5 Plan absence stays open with its dates and note', async () => {
            await seed(null, {}, 'attendance'); await click(A + '[data-do="plan"]'); await p.locator(D + '[name="from"]').fill('2027-01-20'); await p.locator(D + '[name="to"]').fill('2027-01-22'); await p.locator(D + '[name="note"]').fill('Family trip'); await fill(); await press('Save plan');
            await openForm(); assert.equal(await p.locator(D + '[name="note"]').inputValue(), 'Family trip'); assert.equal(await p.locator(D + '[name="to"]').inputValue(), '2027-01-22'); assert.match(await app.text(D + '[data-problem]'), /Not saved/); await refused(); assert.equal(await run(() => (attendanceState.plans || []).length), 0);
            await empty(); await press('Save plan'); await saved(/saved/); assert.equal(await run(() => attendanceState.plans.length), 1);
        });
        await check('BL-R3.5 Sync keeps the typed portal numbers', async () => {
            await seed(null, {}, 'attendance'); await click(A + '[data-do="syncall"]'); const box = p.locator(D + '[data-course="1"] [name="held"]'); await box.fill('23'); await fill(); await press('Save sync'); await openForm(); assert.equal(await box.inputValue(), '23'); assert.match(await app.text(D + '[data-refused]'), /Not saved/); await refused();
            assert.equal(await run(() => attendanceState.subjects[0].currentTotal), 20); await empty(); await press('Save sync'); await saved(/synced/); assert.equal(await run(() => attendanceState.subjects[0].currentTotal), 23);
        });
        await check('BL-R3.5 Add course and Add an extra class keep their text', async () => {
            await seed(null, { attendanceState_v1: { ...data().attendanceState_v1, subjects: data().attendanceState_v1.subjects.slice(0, 2) } }, 'attendance'); await run(() => document.querySelector('[data-feature="F06"] [data-do="add"]').click()); await app.tick(); await field('Title').fill('Lab'); await field('Held so far').fill('9'); await fill(); await press('Add course');
            await openForm(); assert.equal(await field('Title').inputValue(), 'Lab'); assert.equal(await field('Held so far').inputValue(), '9'); await refused(); await empty(); await press('Add course'); await saved(/tracked/); assert.equal(await run(() => attendanceState.subjects.length), 3);
            await run(() => document.querySelector('[data-feature="F06"] [data-do="extra"]').click()); await app.tick(); await field('Date').fill('2027-01-12'); await field('Room').fill('34-204'); await fill(); await press('Add class'); await openForm(); assert.equal(await field('Room').inputValue(), '34-204'); await refused();
            await empty(); await press('Add class'); await saved(/added/); assert.equal(await run(() => attendanceState.makeups['2027-01-12'].length), 1);
        });
        await check('BL-R3 the streak length on Today stays typed when the browser is full', async () => {
            await seed(null, {}, 'today'); await run(() => { const b = Object.assign(document.createElement('button'), {}); b.dataset.do = 'streak'; b.textContent = 'x'; document.querySelector('[data-feature="F01"]').append(b); b.click(); }); await app.tick();
            const box = p.locator('.st-popover input'); await box.fill('25'); await fill(); await box.press('Enter'); await app.tick(); assert.equal(await box.inputValue(), '25'); assert.match(await app.text('.st-popover .st-error'), /Not saved/); await refused(); await empty(); await box.press('Enter'); await app.tick(); assert.equal(await run(() => settings.streakMinMinutes), 25);
        });

        // Colours come from the pixels a browser would mix: the text, its opacity, and the nearest painted background.
        const contrast = sel => page => page.evaluate(sel => {
            const el = document.querySelector(sel), c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgba = v => { c.clearRect(0, 0, 1, 1); c.fillStyle = v; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; };
            const chain = []; for (let e = el; e; e = e.parentElement) chain.push(e); let back = [255, 255, 255], alpha = 1; for (const e of [...chain].reverse()) { const [r, g, b, a] = rgba(getComputedStyle(e).backgroundColor); back = [r, g, b].map((v, i) => v * a / 255 + back[i] * (1 - a / 255)); } for (const e of chain) alpha *= +getComputedStyle(e).opacity;
            const text = rgba(getComputedStyle(el).color).slice(0, 3).map((v, i) => v * alpha + back[i] * (1 - alpha)), light = v => { const [r, g, b] = v.map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; }, [hi, lo] = [light(text), light(back)].sort((a, b) => b - a);
            return { text: el.innerText, ratio: (hi + .05) / (lo + .05) };
        }, sel);
        for (const theme of ['light', 'dark']) await check('BL-R3.3 "No date" and "Add estimate" reach 4.5 to 1 in ' + theme, async () => {
            const a = await open({ theme, extra: { todosState_v4: { todos: [task(11, 'Read', { estimatedMinutes: null }), task(12, 'Write', { estimatedMinutes: null })] } } }); await a.view('todos');
            for (const id of [11, 12]) for (const name of ['due', 'estimate']) { const { text, ratio } = await contrast(F + `.f03-row[data-id="${id}"] [data-edit="task:${id}:${name}"]`)(a.page); console.log('  ', theme, text, ratio.toFixed(2)); assert.ok(ratio >= 4.5, text + ' ' + ratio.toFixed(2)); }
            if (SHOTS) await a.page.screenshot({ path: `${SHOTS}/t4-tasks-1440-${theme}.png` });
        });
        const LONG = 'End term practical examination with viva voce and lab file';
        for (const [name, extra, theme] of [['Large', LARGE, 'dark'], ['normal', {}, 'light']]) {
            const a = await open({ width: 390, height: 844, theme, extra: { ...extra, scheduleState_v4: { slotsByDay: {} }, todosState_v4: { todos: [] }, exams_v1: [{ id: 24, subject: 'SKYTEST', subjectId: 's-skytest', name: LONG, date: '2027-01-15', time: '09:30', cat: 'regular', kind: 'custom', mode: 'practical', v: 2, topics: [] }] } });
            await check(`BL-R3.1 Plan absence at 390 with ${name} text keeps its dates apart and Duty leave whole`, async () => {
                await a.view('attendance'); await a.run(() => document.querySelector('[data-feature="F06"] [data-do="plan"]').click()); await a.tick(500);
                const at = await a.run(() => { const box = e => { const r = e.getBoundingClientRect(); return [r.left, r.right]; }, d = document.querySelector('dialog[open]'); return { from: box(d.querySelector('[name=from]')), to: box(d.querySelector('[name=to]')), seg: box(d.querySelector('.fx-seg')), last: box([...d.querySelectorAll('.fx-seg button')].at(-1)), hidden: d.querySelector('.fx-seg').scrollWidth - d.querySelector('.fx-seg').clientWidth, min: [...d.querySelectorAll('.f06-two .st-field,.f06-two input')].map(e => getComputedStyle(e).minWidth) }; });
                // Phones give a date field a wide minimum of its own, which this browser does not, so the rule itself is checked too.
                assert.deepEqual([...new Set(at.min)], ['0px']); assert.ok(at.from[1] <= at.to[0] - 8, JSON.stringify(at)); assert.ok(at.to[1] <= 390 - 12, JSON.stringify(at)); assert.ok(at.hidden <= 1 && at.last[1] <= at.seg[1] + .5, JSON.stringify(at));
                if (SHOTS) await a.page.screenshot({ path: `${SHOTS}/t4-plan-${name}.png` }); await a.press('Escape');
            });
            await check(`BL-R3.4 a chip on Today that wraps at 390 with ${name} text keeps space above and below`, async () => {
                await a.view('today');
                const chips = await a.run(() => [...document.querySelectorAll('[data-feature="F01"] .f01-chips .fx-chip')].map(e => { const g = document.createRange(); g.selectNodeContents(e); const t = g.getBoundingClientRect(), r = e.getBoundingClientRect(), s = getComputedStyle(e, '::before'), inset = s.content === 'none' ? 0 : parseFloat(s.top) || 0; return { text: e.innerText, lines: Math.round(t.height / parseFloat(getComputedStyle(e).lineHeight)), room: Math.min(t.top - r.top, r.bottom - t.bottom) - inset }; }));
                assert.ok(chips.some(c => c.lines > 1), 'one chip wraps ' + JSON.stringify(chips)); for (const c of chips) assert.ok(c.room >= 5, JSON.stringify(c));
                if (SHOTS) await a.page.screenshot({ path: `${SHOTS}/t4-today-${name}.png` });
            });
        }
        finish(...apps);
    } finally { await browser.close(); }
})();
