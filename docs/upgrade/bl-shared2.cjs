// Backlog checks for the shared layer, round 3: undo out of order, focus after an action, text in fields, full storage and typed lines.
const { assert, chromium, start, suite, data } = require('./bl-fixture.cjs');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    try {
        const app = await start(browser), { run, page: p } = app; apps.push(app);
        const undoButton = () => p.locator('#toastContainer button', { hasText: 'Undo' }).last(), chips = (list, context) => run(([list, context]) => list.map(t => { const r = Study.capture.read(t, context ? { context } : {})[0], v = type => r.chips.find(c => c.type === type)?.value ?? null; return { kind: r.kind, minutes: r.minutes ?? null, title: r.title, problem: r.problem || '', date: v('date'), days: v('repeat')?.days || null, time: v('time') }; }), [list, context]);

        await check('BL-G5 undo of an own weekly target never invents a number', async () => {
            await run(() => { settings.weeklyTargetMode = 'override'; settings.weeklyGoal = 30; Study.write('settings_v4', settings); const set = n => Study.undo.run('Weekly target is ' + n, () => { settings.weeklyGoal = n; Study.write('settings_v4', settings); }); window.u = [set(40), set(20)]; });
            assert.equal(await run(() => u[0].undo()), false); assert.equal((await app.store('settings_v4')).weeklyGoal, 20);
            assert.equal(await run(() => u[1].undo()), true); assert.equal((await app.store('settings_v4')).weeklyGoal, 40);
        });
        await check('BL-D27 undoing the first session of a new day keeps the total of today', async () => {
            const all = data().todosState_v4; await app.seed({ todosState_v4: { ...all, todayStats: { studied: 600, tasksDone: 0, date: 'Tue Jan 12 2027' } }, study_sessions_v1: [] });
            await run(() => { window.u = [30, 10].map(n => Study.undo.run('Logged ' + n, () => Study.sessions.add({ subject: 'SKYTEST', durationSec: n * 60, start: Date.now() - n * 6e4 - 36e5 }))); });
            assert.equal(await run(() => u[0].undo()), true); const s = (await app.store('todosState_v4')).todayStats; assert.equal(s.date, 'Wed Jan 13 2027'); assert.equal(s.studied, 600);
        });
        await check('BL-D8 an undo keeps an order chosen later, and still restores a removed row to its place', async () => {
            await app.seed(); const ids = () => run(() => todos.map(t => t.id)), was = await ids();
            await run(() => { window.u = [Study.undo.run('Done', () => setTodoDone(todos[1].id, true)), Study.undo.run('Moved', () => { todos.push(todos.shift()); saveTodosState(); })]; }); const moved = await ids(); assert.notDeepEqual(moved, was);
            assert.equal(await run(() => u[0].undo()), true); assert.deepEqual(await ids(), moved); assert.equal(await run(() => u[1].undo()), true); assert.deepEqual(await ids(), was);
            await run(() => { const drop = i => Study.undo.run('Removed', () => { todos.splice(i, 1); saveTodosState(); }); window.u = [drop(1), drop(1)]; }); await run(() => u[0].undo()); await run(() => u[1].undo()); assert.deepEqual(await ids(), was);
        });
        await check('BL-P3 undoing a rename takes along what was logged since', async () => {
            await app.seed(); const total = () => run(() => Study.sessions.total({ subject: 'SKYTEST' })), was = await total();
            await run(() => { window.u = Study.subjects.rename('s-skytest', 'SKY900'); Study.sessions.add({ subject: 'SKY900', durationSec: 1800, start: Date.now() - 36e5 }); quickNotes.push({ id: 77, text: 'New', subject: 'SKY900' }); Study.write('quickNotes_v1', quickNotes); });
            assert.equal(await run(() => u.undo()), true); assert.equal(await total(), was + 1800); assert.equal(await run(() => studyKeys.some(k => /SKY900/.test(localStorage.getItem(k) || ''))), false);
        });
        await check('BL-P3 undoing a rename leaves the records of a removed subject alone', async () => {
            await app.seed(); const all = () => run(() => Object.fromEntries(studyKeys.filter(k => !k.startsWith('v8_last_')).map(k => [k, localStorage.getItem(k)]))); await run(() => Study.subjects.remove('s-phy110')); const was = await all();
            await run(() => { window.u = Study.subjects.rename('s-skytest', 'PHY110'); }); assert.equal(await run(() => u.undo()), true); assert.deepEqual(await all(), was);
            const total = () => run(() => Study.sessions.total({ subject: 'SKYTEST' })), before = await total(); await run(() => { window.u = Study.subjects.rename('s-skytest', 'PHY110'); Study.sessions.add({ subject: 'PHY110', durationSec: 1800, start: Date.now() - 36e5 }); u.undo(); }); assert.equal(await total(), before + 1800);
        });
        await check('BL-D26 a double click on Save review does not clear the answers', async () => {
            await app.seed(); await app.view('logs'); const field = p.locator('[data-review] textarea').first(); await field.scrollIntoViewIfNeeded(); await field.fill('Mornings'); await p.locator('[data-review] button', { hasText: 'Save review' }).dblclick(); await app.tick(400);
            assert.equal((await app.store('study_week_reviews_v1'))[0].answers.workedWell, 'Mornings'); await app.tick(1000); await p.locator('[data-review] button', { hasText: 'Clear answers' }).click(); await app.tick(300); assert.equal((await app.store('study_week_reviews_v1'))[0].answers.workedWell, '');
        });
        await check('BL-D31 pasted subjects and a new subject stay in their fields when storage is full', async () => {
            await app.seed(); await app.view('settings'); const code = p.locator('[data-k="add:code"]').first(); await code.fill('BIO150');
            await run(() => { window.realSet = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this === localStorage && k === 'study_subjects_v1') throw new DOMException('full', 'QuotaExceededError'); return window.realSet.call(this, k, v); }; });
            await code.press('Enter'); await app.tick(300); assert.match((await app.toast()).join(), /no storage left/); assert.equal(await code.inputValue(), 'BIO150'); await run(() => { Storage.prototype.setItem = window.realSet; });
            await code.press('Enter'); await app.tick(300); assert.ok(await run(() => !!Study.subjects.byCode('BIO150'))); assert.equal(await code.inputValue(), '');
        });
        await check('BL-D31 a rename that storage refuses keeps the typed code', async () => {
            await app.seed(); await app.view('settings'); const code = p.locator('[data-k="code:s-skytest"]').first(), now = () => run(() => Study.subjects.get('s-skytest').code), rename = async () => { await code.press('Enter'); await app.tick(400); await p.locator('dialog[open] footer button', { hasText: 'Rename' }).click(); await app.tick(1000); };
            await run(() => { window.realSet = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this === localStorage && k === 'study_subjects_v1') throw new DOMException('full', 'QuotaExceededError'); return window.realSet.call(this, k, v); }; });
            await code.fill('NEW101'); await rename(); assert.match((await app.toast()).join(), /no storage left/); assert.equal(await code.inputValue(), 'NEW101'); assert.equal(await now(), 'SKYTEST');
            await code.press('Escape'); await app.tick(300); assert.equal(await code.inputValue(), 'SKYTEST');
            await code.fill('NEW101'); await rename(); await run(() => { Storage.prototype.setItem = window.realSet; }); await code.focus(); await rename(); assert.equal(await now(), 'NEW101');
        });
        await check('BL-P3 reopening a task of an earlier day leaves the done count of today, in any order of undo', async () => {
            const count = () => run(() => todayStats.tasksDone), act = (id, done) => run(([id, done]) => { const t = todos.find(t => t.id === id); if (!!t.completed === done) throw Error('no change'); toggleComplete(id); }, [id, done]), undo = i => run(i => u[i].undo(), i);
            for (const order of [[0, 1], [1, 0]]) {
                await app.seed(); const was = await count(); await run(() => { window.u = []; const real = Study.undo.run; Study.undo.run = function () { const r = real.apply(this, arguments); u.push(r); return r; }; });
                await act(1, true); assert.equal(await count(), was + 1); await act(6, false); assert.equal(await count(), was + 1);
                for (const i of order) await undo(i); assert.equal(await count(), was, order.join()); assert.equal((await app.store('todosState_v4')).todos.find(t => t.id === 6).completed, true);
            }
            await act(1, true); await act(1, false); assert.equal(await count(), 0, 'a task of today still counts down');
        });
        await check('BL-P3 undoing an own weekly target gives the present sum of the subjects', async () => {
            await app.seed(); await app.view('settings'); const target = () => app.store('settings_v4').then(s => [s.weeklyTargetMode, s.weeklyGoal]);
            await run(() => { window.u = Study.undo.run('Own target', () => { settings.weeklyTargetMode = 'override'; settings.weeklyGoal = 20; Study.write('settings_v4', settings); }); Study.subjects.update('s-skytest', { weeklyHours: 9 }); }); await app.tick(300); assert.deepEqual(await target(), ['override', 20]);
            await run(() => u.undo()); await app.tick(300); assert.deepEqual(await target(), ['sum', 14]); assert.equal(await run(() => settings.weeklyGoal), 14);
        });
        await check('BL-D8 two first entries of a new store can be undone in any order', async () => {
            await app.seed({ study_week_targets_v1: null }); await run(() => { window.u = [['s-skytest', 5], ['s-mth401', 6]].map(([id, h]) => Study.targets.setWeek('2027-01-11', id, h)); });
            assert.equal(await run(() => u[0].undo()), true); assert.deepEqual(await app.store('study_week_targets_v1'), { '2027-01-11': { 's-mth401': 6 } }); assert.equal(await run(() => u[1].undo()), true); assert.deepEqual((await app.store('study_week_targets_v1'))?.['2027-01-11'] ?? {}, {});
            await run(() => { const put = id => Study.undo.run('Skip ' + id, () => { const v = Study.read('study_schedule_dates_v1', {}); v.days = { ...v.days }; const d = v.days['2027-01-20'] = { ...v.days['2027-01-20'] }; d.skipped = [...(d.skipped || []), id]; Study.write('study_schedule_dates_v1', v); }); window.u = [put('w2'), put('w3')]; });
            assert.equal(await run(() => u[0].undo()), true); assert.deepEqual((await app.store('study_schedule_dates_v1')).days['2027-01-20'].skipped, ['w3']);
        });
        await check('BL-D8 an edited new record is not half undone', async () => {
            await run(() => { window.u = Study.undo.run('Made', () => { quickNotes.push({ id: 88, text: 'One', subject: 'Other' }); Study.write('quickNotes_v1', quickNotes); }); quickNotes.at(-1).text = 'Two'; Study.write('quickNotes_v1', quickNotes); });
            assert.equal(await run(() => u.undo()), false); assert.equal((await app.store('quickNotes_v1')).at(-1).text, 'Two');
        });

        await check('BL-G8 after Undo a field shows the stored value, and leaving it saves nothing', async () => {
            await app.seed(); await app.view('settings'); const goal = p.locator('[data-k="goal:3"]').first(), stored = () => run(() => JSON.stringify(settings.dailyGoalByDay ?? settings.dailyGoal)), was = await stored(), shown = await goal.inputValue();
            await goal.fill('2'); await goal.press('Enter'); await app.tick(300); assert.notEqual(await stored(), was);
            await undoButton().click(); await app.tick(400); await wait(400); assert.equal(await stored(), was); assert.equal(await goal.inputValue(), shown);
            await goal.focus(); await app.press('Tab'); await app.tick(400); assert.equal(await stored(), was);
        });
        await check('BL-D26 text that is still being typed stays through a redraw', async () => {
            await app.view('settings'); const goal = p.locator('[data-k="goal:3"]').first(); await goal.focus(); await p.keyboard.press('ControlOrMeta+a'); await p.keyboard.type('6'); await run(() => Study.refresh(['settings_v4', 'study_subjects_v1'], 'remote')); await app.tick(300); assert.equal(await goal.inputValue(), '6'); await app.press('Escape');
        });
        await check('BL-D33 Tab is never pulled back to the control it left', async () => {
            await app.seed(); await app.view('logs'); const left = await run(async () => { const b = document.createElement('button'); b.textContent = 'Last'; document.querySelector('.card-section.v8-show').append(b); b.focus(); b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })); b.blur(); await new Promise(r => setTimeout(r, 450)); return document.activeElement === document.body; });
            assert.equal(left, true);
        });
        await check('BL-D33 a click on a notice does not move the page', async () => {
            await app.seed(); await app.view('logs'); await run(() => { document.querySelector('.card-section.v8-show button').focus({ preventScroll: true }); Study.undo.run('A note', () => { quickNotes.push({ id: 99, text: 'x', subject: 'Other' }); Study.write('quickNotes_v1', quickNotes); }); scrollTo({ top: 700, behavior: 'instant' }); }); await app.tick(300);
            const top = await run(() => scrollY); assert.ok(top > 200, String(top)); await undoButton().click(); await app.tick(300); await wait(400); assert.ok(Math.abs(await run(() => scrollY) - top) < 40, String(await run(() => scrollY)));
        });
        await check('BL-D33 closing the shortcut list leaves the page where it was', async () => {
            await run(() => { document.activeElement?.blur(); scrollTo({ top: 700, behavior: 'instant' }); }); const top = await run(() => scrollY); await p.keyboard.press('?'); await app.tick(400); assert.equal(await p.locator('dialog[open]').count(), 1);
            await p.keyboard.press('Escape'); await app.tick(400); await wait(400); assert.equal(await p.locator('dialog[open]').count(), 0); assert.ok(Math.abs(await run(() => scrollY) - top) < 5, String(await run(() => scrollY)));
        });
        await check('BL-D31 an edit in place that storage refuses stays open with its text', async () => {
            await app.seed(); await app.view('logs'); const note = p.locator('[data-edit^="note:"]').first(); await note.scrollIntoViewIfNeeded(); await note.click(); const field = p.locator('.st-inline :is(input,textarea)').first(); await field.waitFor();
            await run(() => { window.realSet = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this === localStorage && k === 'quickNotes_v1') throw new DOMException('full', 'QuotaExceededError'); return window.realSet.call(this, k, v); }; });
            const long = 'A longer note than before'; await field.fill(long); await field.press(await field.evaluate(e => e.tagName === 'TEXTAREA') ? 'Control+Enter' : 'Enter'); await app.tick(300);
            if (await p.locator('.st-inline').count() && !(await app.toast()).length) await field.evaluate(e => e.blur()); await app.tick(300);
            assert.match((await app.toast()).join(), /no storage left/); assert.equal(await p.locator('.st-inline :is(input,textarea)').first().inputValue(), long);
            await run(() => { Storage.prototype.setItem = window.realSet; }); await app.press('Escape');
        });
        await check('BL-D10 the Add subject form splits a code and a name', async () => {
            await app.seed(); await run(() => { window.done = Study.ui.addSubject('BIO150 Biology'); }); await app.tick(300);
            assert.deepEqual(await p.locator('dialog[open] input').evaluateAll(l => l.slice(0, 2).map(x => x.value)), ['BIO150', 'Biology']); await p.locator('dialog[open] footer button', { hasText: 'Add subject' }).click(); await app.tick(300);
            assert.deepEqual(await run(() => { const x = Study.subjects.byCode('BIO150'); return [x.code, x.name]; }), ['BIO150', 'Biology']);
        });

        await check('BL-D10 start reads hours, and a day or a time makes the line a task', async () => {
            const list = ['start MTH401 1h 30m', 'start MTH401 2h 15m', 'start MTH401 1h', 'start MTH401', 'start MTH401 25', 'start MTH401 for 25m', 'start CSE 205 30', 'start BEEE 25'], got = await chips(list);
            assert.deepEqual(got.map(r => [r.kind, r.minutes]), [['start', 90], ['start', 135], ['start', 60], ['start', null], ['start', 25], ['start', 25], ['start', 30], ['start', 25]]);
            assert.deepEqual(got.slice(0, 6).map(r => r.problem).join(''), ''); assert.equal(got[6].problem, 'No subject called CSE 205'); assert.equal(got[7].problem, 'No subject called BEEE');
            assert.deepEqual((await chips(['study MTH401 tomorrow 30m', 'study MTH401 friday', 'study MTH401 at 5pm', 'start unit 12', 'start essay 25'])).map(r => [r.kind, r.date, r.time?.start || null]), [['task', '2027-01-14', null], ['task', '2027-01-15', null], ['task', null, '17:00'], ['task', null, null], ['task', null, null]]);
        });
        await check('BL-D10 a log line reads words with numbers, and dates that have passed', async () => {
            assert.deepEqual((await chips(['log read 30 pages 45m', 'log solved 20 problems 45m', 'log unit 12 revision 30m', 'log did 15 sums 30m'])).map(r => r.problem), ['', '', '', '']);
            assert.deepEqual((await chips(['log MTH401 45m 11 jan', 'log MTH401 45m jan 5', 'log MTH401 45m 8/1', 'log MTH401 45m monday', 'log MTH401 45m 25 dec', 'log MTH401 45m wednesday', 'log MTH401 45m last wednesday'])).map(r => r.date), ['2027-01-11', '2027-01-05', '2027-01-08', '2027-01-11', '2026-12-25', '2027-01-13', '2027-01-06']);
            assert.deepEqual((await chips(['quiz prep day after tomorrow', 'sheet 5 jan'])).map(r => [r.title, r.date]), [['quiz prep', '2027-01-15'], ['sheet', '2028-01-05']]);
        });
        await check('BL-D10 a list of days keeps every day', async () => {
            assert.deepEqual((await chips(['mon, wed & fri', 'mon and wed', 'monday to friday', 'tue/thu', 'daily', 'weekdays', 'fri-mon'].map(d => 'MTH401 ' + d + ' 9-10'), 'block')).map(r => [r.title, r.days]), [['', [1, 3, 5]], ['', [1, 3]], ['', [1, 2, 3, 4, 5]], ['', [2, 4]], ['', [0, 1, 2, 3, 4, 5, 6]], ['', [1, 2, 3, 4, 5]], ['', [0, 1, 5, 6]]]);
            assert.deepEqual((await chips(['sheet every mon & wed', 'sheet every mon, wed and fri'])).map(r => [r.title, r.days]), [['sheet', [1, 3]], ['sheet', [1, 3, 5]]]); assert.equal((await chips(['MTH401 mon 9-10'], 'block'))[0].date, '2027-01-18');
        });
        await check('BL-P5 an end without am or pm follows the start, in capture as in Schedule', async () => {
            assert.deepEqual((await chips(['2pm-4', '14:00-4', '7pm-9', '9am-11', '11am-1', '5-1', '3:00-2:00', '22:00-2'].map(t => 'SKYTEST ' + t + ' study'), 'block')).map(r => r.time.start + '-' + r.time.end), ['14:00-16:00', '14:00-16:00', '19:00-21:00', '09:00-11:00', '11:00-13:00', '17:00-01:00', '15:00-02:00', '22:00-02:00']);
            assert.equal((await chips(['log SKYTEST 2pm-4 yesterday']))[0].minutes, 120);
        });
        await check('BL-D10 a number alone can name the subject, and a log of tomorrow is refused', async () => {
            await app.seed(); await run(() => Study.subjects.add({ code: 'CSE205' })); const read = t => run(t => { const r = Study.capture.read(t)[0]; return [r.kind, r.minutes ?? null, r.problem || '', Study.subjects.get(r.chips.find(c => c.type === 'subject')?.value)?.code || '', r.title]; }, t);
            assert.deepEqual(await read('start 205'), ['start', null, '', 'CSE205', '']); assert.deepEqual(await read('start 25'), ['start', 25, '', '', '']); assert.deepEqual(await read('study 205 tomorrow'), ['task', null, '', 'CSE205', 'study']); assert.deepEqual(await read('study BIO 30'), ['task', null, '', '', 'study BIO 30']);
            assert.match((await read('log SKYTEST 40m 14/1'))[2], /future/);
        });
        await check('BL-P5 twelve on the end of a range is noon or midnight', async () => {
            const want = ['11:00-12:00', '23:00-00:00', '09:00-12:00', '12:00-13:00', '18:00-22:00'], lines = ['11-12pm', '11-12am', '9-12pm', '12-1pm', '6:00-10:00'].map(t => 'SKYTEST ' + t);
            for (const context of ['block', undefined]) assert.deepEqual((await chips(lines.slice(0, context ? 5 : 4), context)).map(r => r.time.start + '-' + r.time.end), want.slice(0, context ? 5 : 4));
        });
        await check('BL-G5 a kept notice shows what happened, and moves away from an open popover', async () => {
            await app.seed(); await app.view('todos'); await run(() => Study.undo.run('"Write the complete comparative essay about the two long poems of the term" removed', () => { quickNotes.push({ id: 101, text: 'x', subject: 'Other' }); Study.write('quickNotes_v1', quickNotes); })); await app.view('exams');
            assert.equal(await run(() => { const m = [...document.querySelectorAll('#toastContainer .toast-message')].find(m => /removed/.test(m.textContent)); return m.scrollHeight <= m.clientHeight + 1; }), true);
            const x = () => run(() => document.getElementById('toastContainer').getBoundingClientRect().left), far = await x(); await run(() => { const d = document.createElement('div'); d.className = 'st-popover'; d.id = 'probe'; document.body.append(d); }); assert.ok(await x() < far); await run(() => document.getElementById('probe').remove());
        });
        await check('BL-D33 the counts on the tabs are readable', async () => {
            const ratio = await run(() => { const lum = c => { const [r, g, b] = c.match(/\d+/g).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }, s = getComputedStyle(document.querySelector('.v8-nav-badge')), a = lum(s.color), b = lum(s.backgroundColor); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); }); assert.ok(ratio >= 4.5, String(ratio));
        });
        finish(...apps);
    } finally { await browser.close(); }
})();
