// Checks for the shared line parser. The clock is fixed at Tuesday 22 December 2026, 15:00.
const assert = require('node:assert/strict');
const { open, chromium } = require('./walk.cjs');
(async () => {
    const browser = await chromium.launch(), page = await open(browser, 390, 'dark'), errors = [], results = [];
    page.setDefaultTimeout(4000);
    page.on('pageerror', e => errors.push(e.message));
    const run = (fn, arg) => page.evaluate(fn, arg);
    const check = async (name, fn) => {
        try { await fn(); results.push(true); console.log('PASS', name); }
        catch (error) { results.push(false); console.log('FAIL', name, error.message.split('\n').slice(0, 20).join(' | ')); }
    };
    await page.clock.install({ time: new Date('2026-12-22T15:00:00') });
    await run(() => { localStorage.clear(); localStorage.setItem('study_subjects_v1', JSON.stringify([{ code: 'CSE205', name: 'Data Structures', weeklyHours: 5 }, { code: 'MTH166', weeklyHours: 5 }, { code: 'MTH401', weeklyHours: 5 }, { code: 'PHY110', weeklyHours: 3 }])); });
    await page.reload(); await page.clock.runFor(900);
    const read = async (text, options) => JSON.parse(JSON.stringify(await run(([t, o]) => Study.capture.read(t, o).map(r => ({ kind: r.kind, title: r.title, problem: r.problem || '', minutes: r.minutes, front: r.front, offer: r.offer?.value, ...Object.fromEntries(r.chips.map(c => [c.type, c.state === 'sure' ? c.value : [c.value, c.state]])) })), [text, options])));
    const first = async (text, options) => (await read(text, options))[0];

    await check('a full task line reads every part', async () => {
        const r = await first('CSE205 stack lab fri 7pm 90m !high every tue');
        assert.deepEqual(r, { kind: 'task', title: 'stack lab', problem: '', subject: 's-cse205', date: '2026-12-25', time: { start: '19:00' }, length: 90, priority: 'high', repeat: { days: [2] } });
    });
    await check('ordinary words stay in the title', async () => {
        assert.deepEqual(await first('read high voltage notes'), { kind: 'task', title: 'read high voltage notes', problem: '', offer: 'high' });
        assert.equal((await first('watch "due tomorrow" film')).title, 'watch due tomorrow film');
        for (const t of ['sun dial notes', 'finish 5 questions', 'march report']) assert.ok((await first(t)).title.length, t);
        assert.equal((await first('ask about satellites')).title, 'ask about satellites');
        assert.equal((await first('hand in math sheet')).title, 'hand in math sheet');
    });
    await check('bare small hours mean the afternoon', async () => {
        const times = {};
        for (const t of ['2-3', '11-1', '12-1', '9-10', '02:00-03:00', '6-9', '22:00-01:00']) { const c = (await run(x => Study.capture.read(x, { context: 'block' })[0].chips.find(c => c.type === 'time'), '205 mon ' + t)); times[t] = [c.value.start, c.value.end, c.state]; }
        assert.deepEqual(times, { '2-3': ['14:00', '15:00', 'assumed'], '11-1': ['11:00', '13:00', 'assumed'], '12-1': ['12:00', '13:00', 'assumed'], '9-10': ['09:00', '10:00', 'sure'], '02:00-03:00': ['02:00', '03:00', 'sure'], '6-9': ['18:00', '21:00', 'assumed'], '22:00-01:00': ['22:00', '01:00', 'sure'] });
    });
    await check('timetable lines read days, times and rooms', async () => {
        assert.deepEqual(await first('205 mon wed fri 9-10 class 26-307', { context: 'block' }), { kind: 'block', title: '', problem: '', subject: 's-cse205', repeat: { days: [1, 3, 5] }, time: { start: '09:00', end: '10:00' }, type: 'class', room: '26-307' });
        const l = await run(() => Study.capture.lines('205 mon 11-12\nPHY110 mon 1-2 lab\nPHY110 tue 5-6', { context: 'block' }).map(x => { const t = x.readings[0].chips.find(c => c.type === 'time'); return [t.value.start, t.state]; }));
        assert.deepEqual(l, [['11:00', 'sure'], ['13:00', 'assumed'], ['17:00', 'assumed']]);
    });
    await check('dates follow day-month order and the coming week', async () => {
        for (const [t, want] of [['x 5/1', '2027-01-05'], ['x next fri', '2027-01-01'], ['x fri', '2026-12-25'], ['x tue', '2026-12-22'], ['x in 3 days', '2026-12-25'], ['x 12 jan', '2027-01-12'], ['x jan 12', '2027-01-12'], ['x due tomorrow', '2026-12-23'], ['x 2027-02-03', '2027-02-03'], ['x today', '2026-12-22']]) assert.equal((await first(t)).date, want, t);
        const bad = await first('x 31/2'); assert.match(bad.problem, /does not exist/);
        assert.match((await first('x 1/1/2020')).problem, /passed/); assert.ok((await first('x due whenever')).problem);
    });
    await check('subjects match by code, digits, prefix and name', async () => {
        for (const [t, id] of [['205 trees', 's-cse205'], ['data structures trees', 's-cse205'], ['phy: optics', 's-phy110'], ['cse 205 trees', 's-cse205']]) assert.equal((await first(t)).subject, id, t);
        assert.deepEqual((await first('mth: limits')).subject, [null, 'unclear']);
    });
    await check('short forms start, log and make cards', async () => {
        for (const [t, m] of [['phy 30', 30], ['205 45m', 45], ['PHY110', undefined], ['phy 1h30m', 90]]) { const r = await first(t); assert.equal(r.kind, 'start', t); assert.equal(r.minutes ?? undefined, m, t); }
        const log = await first('logged 40m CSE205 yesterday 6pm'); assert.deepEqual([log.kind, log.minutes, log.date, log.problem], ['log', 40, '2026-12-21', '']);
        assert.match((await first('logged 40m CSE205 9pm')).problem, /future/);
        assert.deepEqual([(await first('card cse205 | What is a stack? | LIFO')).kind, (await first('card cse205 | What is a stack? | LIFO')).front], ['card', 'What is a stack?']);
        assert.equal((await first('todo: phy: read due tomorrow !high')).title, 'read');
        assert.deepEqual((await read('phy 30')).map(r => r.kind), ['start', 'task']);
    });
    await check('exam lines read type, date and time', async () => {
        const r = await first('cse205 mte 12 jan 10am', { context: 'exam' });
        assert.deepEqual([r.subject, r.type, r.date, r.time.start, r.title, r.problem], ['s-cse205', 'mte', '2027-01-12', '10:00', '', '']);
    });
    await check('saving a line writes one undoable change', async () => {
        const r = await run(() => {
            const C = Study.capture, out = [], go = (t, o) => C.commit(C.read(t, o)[0]);
            const t = go('205 stack lab 90m every tue'); const x = todos.find(y => y.id === t.result.ids[0]);
            out.push([x.task, x.subject, x.subjectId, x.estimatedMinutes, x.recurring, x.repeat, x.dueDate]); Study.undo.last(); out.push(todos.length);
            const l = go('logged 40m CSE205 yesterday 6pm'), s = Study.sessions.get(l.result.ids[0]); out.push([localDate(new Date(s.start)), new Date(s.start).getHours(), s.durationSec]); Study.undo.last(); out.push(Study.sessions.list().length);
            const b = go('205 mon wed 9-10 class 26-307', { context: 'block' }); out.push([1, 3].map(d => Study.planner.weekly(d).filter(k => k.room === '26-307').length), b.result.ids.length); Study.undo.last(); out.push(Study.planner.weekly(1).filter(k => k.room).length);
            const c = go('card cse205 | Q | A'); out.push(Object.keys(v7.srs.CSE205 || {}).length); Study.undo.last(); out.push(Object.keys(v7.srs.CSE205 || {}).length);
            return out;
        });
        assert.deepEqual(r, [['stack lab', 'CSE205', 's-cse205', 90, 'weekly', { days: [2] }, '2026-12-22'], 0, ['2026-12-21', 18, 2400], 0, [1, 1], 2, 0, 1, 0]);
    });
    await check('chips change the text, and × keeps the words', async () => {
        await run(() => {
            const host = document.createElement('div'); host.id = 'chipHost'; host.style.cssText = 'position:fixed;top:90px;left:10px;right:10px;z-index:99999;background:#123'; document.body.append(host);
            window.line = '205 lab fri 90m'; const draw = t => { line = t; Study.ui.chips(host, Study.capture.read(t)[0], { onChange: draw }); }; draw(line);
        });
        await page.locator('#chipHost').getByRole('button', { name: /^Length/ }).click(); await page.getByRole('menuitem', { name: '30 min', exact: true }).click();
        assert.equal(await run(() => line), '205 lab fri 30m');
        await page.locator('#chipHost').getByRole('button', { name: /^Keep Fri/ }).click();
        assert.equal(await run(() => line), '205 lab "fri" 30m');
        assert.equal(await run(() => Study.capture.read(line)[0].title), 'lab fri');
        const h = await page.locator('#chipHost [data-chip]').first().boundingBox(); assert.ok(h.height >= 32);
        await run(() => document.getElementById('chipHost').remove());
    });
    await check('no page errors', async () => assert.deepEqual(errors, []));
    await browser.close();
    process.exit(results.every(Boolean) ? 0 : 1);
})();
