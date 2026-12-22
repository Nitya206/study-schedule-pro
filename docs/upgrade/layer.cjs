// Checks for row ids, streak, sync merge, device store, keys, facts and reordering.
const assert = require('node:assert/strict');
const { open, chromium } = require('./walk.cjs');
(async () => {
    const browser = await chromium.launch(), page = await open(browser, 1440, 'dark'), errors = [], results = [];
    page.setDefaultTimeout(4000);
    page.on('pageerror', e => errors.push(e.message));
    const run = (fn, arg) => page.evaluate(fn, arg);
    const check = async (name, fn) => {
        try { await fn(); results.push(true); console.log('PASS', name); }
        catch (error) { results.push(false); console.log('FAIL', name, error.message.split('\n').slice(0, 10).join(' | ')); }
    };
    await run(() => {
        localStorage.clear();
        const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
        const ago = n => { const d = new Date(); d.setDate(d.getDate() - n); return d; };
        set('study_subjects_v1', [{ code: 'CSE205', weeklyHours: 6 }]);
        set('todosState_v4', { todos: [{ id: 11, task: 'Trees', subject: 'CSE205', subtasks: [{ text: 'a', completed: false }, { text: 'a', completed: false }] }, { id: 12, task: 'Two', subject: 'CSE205' }, { id: 13, task: 'Three', subject: 'CSE205' }] });
        set('exams_v1', [{ id: 21, subject: 'CSE205', name: 'MTE', date: '2027-02-01', topics: [{ name: 'Trees', done: false }] }]);
        set('scheduleState_v4', { currentDay: 'monday', slotsByDay: { monday: [{ time: '9:00-10:00', activity: 'CSE205', type: 'study', extra: 7 }] } });
        const goals = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [d, 2])); goals[ago(2).getDay()] = 0;
        set('settings_v4', { dailyGoalByDay: goals, dailyGoal: 2 });
        set('analyticsState_v4', { currentWeekSessions: [], dailyHistory: [5, 4, 3, 1].map(n => ({ date: localDate(ago(n)), hours: n === 5 ? .5 : 2 })) });
    });
    await page.reload(); await page.waitForTimeout(700);

    await check('rows get ids once, duplicates stay apart and unknown fields stay', async () => {
        const read = () => run(() => ({ s: todos[0].subtasks.map(x => x.id), t: exams[0].topics[0].id, b: JSON.parse(localStorage.scheduleState_v4).slotsByDay.monday[0] }));
        const a = await read();
        assert.notEqual(a.s[0], a.s[1]); assert.ok(a.t && a.b.id); assert.equal(a.b.extra, 7);
        await run(() => { saveTodosState(); saveExams(); });
        await page.reload(); await page.waitForTimeout(700);
        assert.deepEqual(await read(), a);
    });
    await check('undo of one subtask keeps a later edit to its sibling', async () => {
        const r = await run(() => {
            const u = Study.undo.run('Tick', () => { todos[0].subtasks[0].completed = true; saveTodosState(); });
            todos[0].subtasks[1].text = 'b'; saveTodosState(); u.undo();
            return todos[0].subtasks.map(x => [x.text, x.completed]);
        });
        assert.deepEqual(r, [['a', false], ['b', false]]);
    });
    await check('a rest day neither ends nor extends the streak', async () => {
        const s = await run(() => Study.streak());
        assert.deepEqual([s.current, s.todayMet], [3, false]);
    });
    await check('undo runs its linked step only when undone', async () => {
        assert.deepEqual(await run(() => {
            let n = 0; const u = Study.undo.run('Paid', () => { todos[1].completed = true; saveTodosState(); }, { also: () => n++ });
            const before = n; u.undo(); return [before, n];
        }), [0, 1]);
    });
    await check('a remote copy cannot drop a session it never saw', async () => {
        const r = await run(async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms)), key = 'study_sessions_v1';
            const replace = raw => { const old = localStorage.getItem(key); localStorage.setItem(key, raw); dispatchEvent(new StorageEvent('storage', { key, oldValue: old, newValue: raw })); };
            const row = commitStats('CSE205', 600), out = [];
            replace('[]'); await wait(60); out.push(Study.sessions.get(row.id)?.durationSec);
            replace(localStorage.getItem(key)); await wait(60);
            replace('[]'); await wait(60); out.push(Study.sessions.get(row.id));
            const gone = commitStats('CSE205', 60); localStorage.setItem(key, '[]'); replace('[]'); await wait(60); out.push(Study.sessions.get(gone.id));
            return out;
        });
        assert.deepEqual(r, [600, null, null]);
    });
    await check('a remote deck keeps the later review of each card', async () => {
        const r = await run(async () => {
            const key = 'studypro_v7_srs', card = (id, at, due) => ({ id, front: id, back: 'b', ef: 2.5, interval: 3, reps: 2, lapses: 0, due, lastAt: at });
            const mine = JSON.stringify({ CSE205: { a: card('a', 200, 900), b: card('b', 100, 800) } });
            const theirs = JSON.stringify({ CSE205: { a: { ...card('a', 100, 700), front: 'edited' }, b: card('b', 300, 950), c: card('c', 50, 600) } });
            localStorage.setItem(key, theirs);
            dispatchEvent(new StorageEvent('storage', { key, oldValue: mine, newValue: theirs }));
            await new Promise(r => setTimeout(r, 30));
            const d = JSON.parse(localStorage.getItem(key)).CSE205;
            return [d.a.front, d.a.lastAt, d.a.due, d.b.lastAt, d.b.due, d.c.due];
        });
        assert.deepEqual(r, ['edited', 200, 900, 300, 950, 600]);
    });
    await check('a redraw keeps half-typed text and saves it once on leaving', async () => {
        await run(() => {
            const h = document.createElement('div'); h.id = 'redraw'; h.style.cssText = 'position:fixed;inset:0 auto auto 0;z-index:99999;background:#fff'; document.body.append(h);
            window.saves = []; window.redraw = () => Study.kit.draw(h, '<input name="n" value="old"><button>x</button>');
            h.addEventListener('change', e => saves.push(e.target.value)); redraw();
        });
        await page.locator('#redraw input').fill('');
        await page.keyboard.type('hal'); await run(() => redraw()); await page.keyboard.type('f'); await run(() => redraw());
        assert.deepEqual(await run(() => [document.activeElement.value, saves.length]), ['half', 0]);
        await page.keyboard.press('Tab');
        assert.deepEqual(await run(() => { const r = [...saves]; document.querySelector('#redraw').remove(); return r; }), ['half']);
    });
    await check('undoing a correction keeps a session made after it', async () => {
        const r = await run(() => {
            const total = () => [Math.round(Study.sessions.list({ from: localDate(), to: localDate() }).reduce((n, s) => n + s.durationSec, 0)), Math.round((dailyHistory.find(d => d.date === localDate())?.hours || 0) * 3600), Math.round(todayStats.studied)];
            const base = total(), first = commitStats('CSE205', 600), out = [];
            const done = Study.sessions.correct(first.id, { start: first.start - 600000, durationSec: 1200 });
            commitStats('CSE205', 300);
            out.push(total().map((n, i) => n - base[i])); out.push(done.undo()); out.push(total().map((n, i) => n - base[i]));
            const removed = Study.sessions.remove(first.id); commitStats('CSE205', 60); out.push(removed.undo(), total().map((n, i) => n - base[i]));
            return out;
        });
        assert.deepEqual(r, [[1500, 1500, 1500], true, [900, 900, 900], true, [960, 960, 960]]);
    });
    await check('undo keeps two extra classes of one course apart', async () => {
        const r = await run(() => {
            const key = 'attendanceState_v1', row = (slot, time) => ({ id: 'c1', slot, time, kind: 'L' });
            const put = list => { attendanceState.makeups = list.length ? { '2027-01-05': list } : {}; localStorage.setItem(key, JSON.stringify(attendanceState)); };
            attendanceState.subjects = [{ id: 'c1', name: 'CSE205', present: 1, total: 1, currentPresent: 1, currentTotal: 1, goal: 75, history: [] }];
            put([row(20000, '09:00')]);
            const one = Study.undo.run('First class', () => put([row(20000, '09:00'), row(20001, '10:00')]));
            Study.undo.run('Second class', () => put([row(20000, '09:00'), row(20001, '10:00'), row(20002, '14:00')]));
            return [one.undo(), Study.read(key, {}).makeups['2027-01-05'].map(x => x.time)];
        });
        assert.deepEqual(r, [true, ['09:00', '14:00']]);
    });
    await check('saving a setting keeps the automatic theme', async () => {
        const p = await open(browser, 820, 'light');
        const mode = () => p.evaluate(() => [document.documentElement.dataset.mode, JSON.parse(localStorage.getItem('settings_v4') || '{}').themeMode]);
        await p.evaluate(() => { localStorage.setItem('study_subjects_v1', JSON.stringify([{ code: 'CSE205', weeklyHours: 6 }])); localStorage.removeItem('settings_v4'); localStorage.removeItem('theme'); });
        await p.reload(); await p.waitForTimeout(500);
        await p.evaluate(() => Study.settings.set('weekStart', 'sunday')); await p.reload(); await p.waitForTimeout(500);
        assert.deepEqual(await mode(), ['light', 'auto']);
        await p.context().close();
    });
    await check('device values survive a reload and never enter localStorage', async () => {
        const id = await run(() => Study.device.id());
        await page.reload(); await page.waitForTimeout(700);
        assert.equal(await run(() => Study.device.id()), id);
        assert.equal(await run(i => JSON.stringify({ ...localStorage }).includes(i), id), false);
    });
    await check('undoing the first change to an empty store clears the page too', async () => {
        assert.deepEqual(await run(() => {
            const keys = ['scheduleState_v4', 'attendanceState_v1', 'subjectColors_v1', 'settings_v4'], old = keys.map(k => localStorage.getItem(k));
            keys.forEach(k => localStorage.removeItem(k)); Study.refresh(keys);
            const read = () => [scheduleData.monday.slots.length, attendanceState.subjects.length, Object.keys(subjectColors).length, settings.dailyGoal], a = read();
            const u = Study.undo.run('First', () => { scheduleData.monday.slots.push({ id: 'z', time: '9:00-10:00', activity: 'x', type: 'class' }); saveScheduleState(); attendanceState.subjects.push({ id: 1, name: 'A', history: [] }); saveAttendanceState(); subjectColors.X = '#fff'; Study.write('subjectColors_v1', subjectColors); settings.dailyGoal = 3; Study.write('settings_v4', settings); });
            const b = read(); u.undo(); const c = read();
            keys.forEach((k, i) => old[i] === null ? localStorage.removeItem(k) : localStorage.setItem(k, old[i])); Study.refresh(keys);
            return [a, b, c];
        }), [[0, 0, 0, 8], [1, 1, 1, 3], [0, 0, 0, 8]]);
    });
    await check('timed dismissal ends after its date', async () => {
        assert.deepEqual(await run(() => {
            Study.links.dismiss('a', { until: localDate() }); Study.links.dismiss('b', { until: '2020-01-01' }); Study.links.dismiss('c');
            return ['a', 'b', 'c', 'd'].map(k => Study.links.dismissed(k));
        }), [true, false, true, false]);
    });
    await check('settings change in place and undo', async () => {
        assert.deepEqual(await run(() => {
            Study.settings.set('dailyGoalByDay.1', 5, 'Goal changed'); const a = [settings.dailyGoalByDay[1], JSON.parse(localStorage.settings_v4).dailyGoalByDay[1]];
            Study.undo.last(); return [...a, settings.dailyGoalByDay[1]];
        }), [5, 5, await run(() => settings.dailyGoalByDay[1])]);
    });
    await check('the narrowest key scope wins and fields keep their keys', async () => {
        await run(() => {
            window.hits = []; jump('todos');
            Study.keys.register({ key: 'q', label: 'Global', run: () => hits.push('global') });
            Study.keys.register({ key: 'q', scope: 'todos', label: 'Tasks', run: () => hits.push('todos') });
            document.activeElement.blur();
        });
        await page.keyboard.press('q');
        await run(() => { jump('exams'); document.activeElement.blur(); });
        await page.keyboard.press('q');
        await run(() => { jump('todos'); document.getElementById('todoInput').focus(); });
        await page.keyboard.type('q');
        assert.deepEqual(await run(() => hits), ['todos', 'global']);
        assert.deepEqual(await run(() => Study.keys.clashes), []);
    });
    await check('actions and facts from two features meet on one record', async () => {
        assert.deepEqual(await run(() => {
            Study.actions.register('task', t => ({ id: 'x', label: 'Open ' + t.task, run() {} }));
            Study.facts.register('task', 'exam', () => ({ text: 'Exam soon', tone: 'warn', open: 'exam:21' }));
            Study.facts.register('task', 'broken', () => { throw Error('x'); });
            return [Study.actions.for('task', 12).find(a => a.id === 'x').label, Study.facts.for('task', 12).map(f => f.text).filter(t => t === 'Exam soon'), Study.facts.html('task', 12).includes('data-open="exam:21"')];
        }), ['Open Two', ['Exam soon'], true]);
    });
    await check('rows reorder by drag, by key and by menu', async () => {
        await run(() => {
            const host = document.createElement('div'); host.id = 'order'; host.style.cssText = 'position:fixed;top:90px;left:20px;z-index:99999;background:#234'; document.body.append(host);
            window.order = ['a', 'b', 'c'];
            const draw = () => { host.innerHTML = order.map(x => `<div data-id="${x}" tabindex="0" style="height:44px"><button data-handle>=</button><button data-move>Move ${x}</button></div>`).join(''); };
            draw(); Study.ui.reorder(host, { onMove(id, to) { order.splice(order.indexOf(id), 1); order.splice(to, 0, id); draw(); } });
        });
        const at = async n => { const b = await page.locator('#order [data-handle]').nth(n).boundingBox(); return [b.x + 5, b.y + 5]; };
        await page.mouse.move(...await at(0)); await page.mouse.down(); const [x, y] = await at(2); await page.mouse.move(x, y + 35, { steps: 6 }); await page.mouse.up();
        assert.deepEqual(await run(() => order), ['b', 'c', 'a']);
        await page.locator('#order [data-id=a]').press('Alt+ArrowUp');
        assert.deepEqual(await run(() => order), ['b', 'a', 'c']);
        await page.getByRole('button', { name: 'Move c' }).click(); await page.getByRole('menuitem', { name: 'Move to top' }).click();
        assert.deepEqual(await run(() => order), ['c', 'b', 'a']);
        await run(() => document.getElementById('order').remove());
    });
    await check('the side panel docks right on a desktop', async () => {
        await run(() => { window.sheet = Study.ui.sheet({ title: 'Plan', kind: 'panel', content: '<button>x</button>' }); });
        await page.waitForTimeout(260);
        const box = await page.locator('dialog[open]').boundingBox();
        assert.ok(Math.abs(box.x + box.width - 1440) < 2 && box.height > 900, JSON.stringify(box));
        await run(() => window.sheet.close());
    });
    await check('no page errors', async () => assert.deepEqual(errors, []));
    await browser.close();
    process.exit(results.every(Boolean) ? 0 : 1);
})();
