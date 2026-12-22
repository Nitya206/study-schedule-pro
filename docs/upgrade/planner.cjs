// Checks for dates, free time, placement, targets, recommendations and task order.
// The clock is fixed at Wednesday 13 January 2027, 10:00.
const assert = require('node:assert/strict');
const { open, chromium } = require('./walk.cjs');
(async () => {
    const browser = await chromium.launch(), page = await open(browser, 1440, 'dark'), errors = [], results = [];
    page.setDefaultTimeout(4000);
    page.on('pageerror', e => errors.push(e.message));
    const run = (fn, arg) => page.evaluate(fn, arg);
    const check = async (name, fn) => {
        try { await fn(); results.push(true); console.log('PASS', name); }
        catch (error) { results.push(false); console.log('FAIL', name, error.message.split('\n').slice(0, 14).join(' | ')); }
    };
    await page.clock.install({ time: new Date('2027-01-13T10:00:00') });
    const seed = async (extra = {}) => {
        await run(extra => {
            localStorage.clear();
            const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
            const all = {
                study_subjects_v1: [{ code: 'CSE205', weeklyHours: 7 }, { code: 'MTH166', weeklyHours: 7 }],
                settings_v4: { dailyGoal: 4, dailyGoalByDay: { 0: 4, 1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 4 }, planning: { start: '08:00', end: '20:00' } },
                scheduleState_v4: { currentDay: 'wednesday', slotsByDay: {
                    wednesday: [{ id: 'w1', time: '09:00-10:00', activity: 'CSE205', type: 'class' }, { id: 'w2', time: '11:00-12:00', activity: 'MTH166', type: 'study' }, { id: 'w3', time: '23:00-01:00', activity: 'CSE205', type: 'study' }],
                    thursday: [{ id: 't1', time: '09:00-19:00', activity: 'MTH166', type: 'class' }]
                } },
                attendanceState_v1: { subjects: [{ id: 1, name: 'CSE205', currentTotal: 0, currentPresent: 0, total: 40, goal: 75, history: [] }], timetable: {}, dayLog: {}, makeups: {} },
                ...extra
            };
            for (const [k, v] of Object.entries(all)) set(k, v);
        }, extra);
        await page.reload(); await page.clock.runFor(900);
    };
    const task = (id, more = {}) => ({ id, task: 'T' + id, subject: 'CSE205', completed: false, ...more });
    await seed();

    await check('a day resolves its blocks, clashes and overnight ends', async () => {
        const d = await run(() => Study.planner.on('2027-01-13').blocks.map(b => [b.id, b.start, b.end, b.kind, b.subjectId]));
        assert.deepEqual(d, [['w1', 540, 600, 'class', 's-cse205'], ['w2', 660, 720, 'study', 's-mth166'], ['w3', 1380, 1500, 'study', 's-cse205']]);
        assert.equal(await run(() => Study.planner.current(new Date('2027-01-14T00:30:00'))?.id), 'w3');
        assert.equal(await run(() => Study.planner.next()?.id), 'w2');
    });
    await check('a change to one date leaves other weeks alone and undoes', async () => {
        const r = await run(() => {
            const P = Study.planner, state = d => P.block(d, 'w2').state;
            P.change('2027-01-13', 'w2', { skip: true }); const out = [state('2027-01-13'), state('2027-01-20')];
            Study.undo.last(); out.push(state('2027-01-13'));
            P.change('2027-01-13', 'w2', { shift: '12:00-13:00' }); out.push(P.block('2027-01-13', 'w2').start, P.block('2027-01-20', 'w2').start);
            P.change('2027-01-13', 'w2', { shift: null }); return out;
        });
        assert.deepEqual(r, ['skipped', 'on', 'on', 720, 660]);
    });
    await check('undated legacy skips still apply', async () => {
        assert.deepEqual(await run(() => { skippedSlots['wednesday-1'] = true; const s = Study.planner.block('2027-01-20', 'w2').state; delete skippedSlots['wednesday-1']; return [s, Study.planner.block('2027-01-20', 'w2').state]; }), ['skipped', 'on']);
    });
    await check('free time avoids busy blocks, starts now and respects the goal', async () => {
        const r = await run(() => [Study.planner.gaps('2027-01-13').map(g => [g.start, g.end]), Study.planner.capacity('2027-01-14', '2027-01-14').days[0]]);
        assert.deepEqual(r[0], [[605, 660], [720, 1200]]);
        assert.deepEqual([r[1].gapMin, r[1].freeMin], [120, 120]);
    });
    await check('terms, holidays and overrides suspend classes only', async () => {
        const r = await run(() => {
            const T = Study.planner.term, P = Study.planner, on = d => P.classesOn(d).map(b => b.id);
            T.save({ name: 'Spring', start: '2027-01-10', end: '2027-05-01' });
            T.setHoliday(null, { start: '2027-01-20', name: 'Holiday' });
            const out = [on('2027-01-13'), on('2027-01-20'), P.on('2027-01-20').blocks.filter(P.studies).length, on('2027-01-06')];
            T.setOverride('2027-01-20', { blockId: 'w1', runs: true }); out.push(on('2027-01-20'));
            T.setOverride('2027-01-16', { follows: 4 }); out.push(on('2027-01-16'));
            T.remove(T.current().id); out.push(on('2027-01-06')); return out;
        });
        assert.deepEqual(r, [['w1'], [], 2, [], ['w1'], ['t1'], ['w1']]);
    });
    await check('placement keeps deadlines, capacity and existing blocks, and explains misses', async () => {
        const r = await run(() => {
            const item = (key, more) => ({ key, kind: 'task', ref: {}, subjectId: 's-cse205', minutes: 60, tier: 5, order: [], ...more });
            const x = Study.planner.propose({ from: '2027-01-13', to: '2027-01-15', items: [
                item('task:a', { tier: 2 }), item('task:big', { minutes: 900 }), item('task:late', { before: '2027-01-12' }), item('task:b', { minutes: 55 }),
                item('task:c', { minutes: 110, before: '2027-01-14T23:59' }), item('task:end', { last: true, minutes: 45 })
            ] });
            return { placed: x.placed.map(p => [p.item.key, p.date.slice(-2), p.start, p.end]), missed: x.unplaced.map(u => [u.item.key, u.why]) };
        });
        const by = Object.fromEntries(r.placed.map(p => [p[0], p.slice(1)]));
        assert.deepEqual(by['task:a'], ['13', 720, 780]); assert.deepEqual(by['task:b'], ['14', 480, 535]);
        assert.deepEqual(by['task:end'], ['15', 1155, 1200]);
        assert.deepEqual(r.missed, [['task:late', 'Due date has passed'], ['task:c', 'Daily limit reached'], ['task:big', 'Longer than any gap']]);
        for (const [, d, s, e] of r.placed) assert.ok(d !== '13' || e <= 660 || s >= 720);
    });
    await check('accepted blocks link back, are never offered twice and undo as one', async () => {
        await seed({ todosState_v4: { todos: [task(5)] } });
        const r = await run(() => {
            const P = Study.planner, items = [{ key: 'task:5', kind: 'task', subjectId: 's-cse205', minutes: 45, tier: 5, order: [], title: 'T5' }];
            const a = P.propose({ from: '2027-01-15', to: '2027-01-15', items }), done = P.accept(a.placed), id = done.blocks[0].id;
            const out = [P.block('2027-01-15', id).source, Study.links.for('task', 5).length, P.propose({ from: '2027-01-15', to: '2027-01-15', items }).placed.length, P.accept(a.placed).problem];
            Study.undo.last(); out.push(P.block('2027-01-15', id), Study.links.for('task', 5).length); return out;
        });
        assert.deepEqual(r, ['auto', 1, 0, 'This time is taken now', null, 0]);
    });
    await check('saving a weekly block keeps other changes on their own block', async () => {
        const r = await run(() => {
            skippedSlots['wednesday-1'] = true; saveScheduleState();
            Study.planner.saveBlock({ weekday: 3 }, { time: '08:00-08:30', kind: 'revision', subjectId: 's-mth166' });
            const list = Study.planner.on('2027-01-13').blocks.map(b => [b.id === 'w1' || b.id === 'w2' ? b.id : 'new', b.state, b.slotNo ?? null]);
            Study.undo.last(); return [list, Study.planner.block('2027-01-13', 'w2').state, Study.planner.saveBlock({ weekday: 3 }, { time: 'x' }).problem];
        });
        assert.deepEqual(r[0].slice(0, 3).map(x => x.slice(0, 2)), [['new', 'on'], ['w1', 'on'], ['w2', 'skipped']]);
        assert.equal(r[1], 'skipped'); assert.equal(r[2], 'Enter a start time');
    });
    await check('a matching session marks a block followed, else the tap counts', async () => {
        const r = await run(() => {
            const P = Study.planner, out = [P.outcome('2027-01-13', 'w2')];
            P.change('2027-01-13', 'w2', { outcome: false }); out.push(P.outcome('2027-01-13', 'w2'));
            Study.sessions.add({ subject: 'MTH166', durationSec: 2400, start: new Date('2027-01-13T11:10:00').getTime(), source: 'manual' }); out.push(P.outcome('2027-01-13', 'w2')); return out;
        });
        assert.deepEqual(r, [{ followed: null, source: null }, { followed: false, source: 'tap' }, { followed: true, source: 'session' }]);
    });
    await check('pace counts finished days only and week targets override', async () => {
        await seed();
        const r = await run(() => {
            const T = Study.targets, a = T.pace(undefined, 's-cse205');
            T.setWeek('2027-01-11', 's-cse205', 14); const b = T.week('2027-01-13', 's-cse205'), c = T.week('2027-01-20', 's-cse205');
            Study.settings.set('restDays', [3], 'Rest'); return [a, b, c, T.day('2027-01-13'), Study.planner.capacity('2027-01-13', '2027-01-13').minutes];
        });
        assert.deepEqual([r[0].expectedSec, r[0].status, r[0].dueTonightSec], [7200, 'behind', 3600]);
        assert.deepEqual([r[1].hours, r[1].source, r[2].hours, r[3], r[4]], [14, 'this-week', 7, 0, 0]);
    });
    await check('task order follows points, pins and hand placement', async () => {
        await seed({ todosState_v4: { todos: [task(1), task(2, { dueDate: '2027-01-12' }), task(3, { dueDate: '2027-01-13', priority: 'high' }), task(4, { dueDate: '2027-01-18' }), task(5, { dueDate: '2027-03-01' }), task(6, { pinned: true })] } });
        const ids = () => run(() => Study.taskOrder().map(r => [r.task.id, r.group, r.tier]));
        assert.deepEqual(await ids(), [[6, 'next', 2], [3, 'next', 2], [2, 'next', 2], [4, 'next', 5], [5, 'later', 5], [1, 'later', 5]]);
        await run(() => { todos.find(t => t.id === 4).rankPin = 0; saveTodosState(); });
        assert.deepEqual((await ids())[0], [4, 'next', 2]);
        const factors = await run(() => Study.taskOrder().find(r => r.task.id === 3).factors.map(f => f.text));
        assert.ok(factors.includes('Due today') && factors.includes('High priority'), String(factors));
    });
    await check('Today starts from the first task, caps each tier and explains itself', async () => {
        await seed({ todosState_v4: { todos: [1, 2, 3, 4].map(n => task(n, { dueDate: '2027-01-13' })) }, exams_v1: [{ id: 9, subject: 'MTH166', name: 'MTE', date: '2027-01-17', topics: [{ id: 'tp1', name: 'Limits', confidence: 'high' }, { id: 'tp2', name: 'Series', confidence: 'low' }] }] });
        const r = await run(() => { const x = Study.recommend(); return { rows: x.map(a => [a.key, a.tier]), more: x.more, first: Study.taskOrder()[0].task.id, failed: x.failed, reasons: x.find(a => a.kind === 'topic').reasons.map(z => z.text) }; });
        assert.deepEqual(r.rows.map(x => x[1]), [1, 2, 2, 3]); assert.equal(r.rows[1][0], 'task:' + r.first);
        assert.equal(r.rows[3][0], 'topic:tp2'); assert.equal(r.more[2], 2); assert.deepEqual(r.failed, []);
        assert.match(r.reasons[0], /MTE/);
    });
    await check('a pick leads, Not now hides for the day and both undo', async () => {
        const r = await run(() => {
            const top = () => Study.recommend()[0].key, out = [top()];
            Study.today.pick('task:4'); out.push(top()); Study.today.notNow('task:4'); out.push(Study.recommend().some(a => a.key === 'task:4'));
            Study.undo.last(); out.push(top()); return out;
        });
        assert.match(r[0], /^class:/); assert.deepEqual(r.slice(1), ['task:4', false, 'task:4']);
    });
    await check('lengths shrink to fit before the next block', async () => {
        const a = await run(() => Study.recommend({ for: 'focus' }).find(a => a.kind === 'topic'));
        assert.equal(a.minutes, 60);
        await page.clock.setSystemTime(new Date('2027-01-13T10:35:00'));
        assert.equal(await run(() => Study.recommend({ for: 'focus' }).find(a => a.kind === 'topic').minutes), 25);
        await page.clock.setSystemTime(new Date('2027-01-13T10:00:00'));
    });
    await check('exam readiness compares work with free time', async () => {
        const r = await run(() => { const e = exams[0], a = Study.planner.readiness(e); e.topics = []; const b = Study.planner.readiness(e).label; return [a.work, a.label, a.free, b]; });
        assert.equal(r[0], 215); assert.equal(r[1], r[2] >= 215 * 1.5 ? 'On track' : 'Tight'); assert.equal(r[3], 'No topics');
    });
    await check('a year of data stays fast', async () => {
        await seed({ todosState_v4: { todos: Array.from({ length: 400 }, (_, i) => task(i + 1, { dueDate: '2027-01-' + String(13 + i % 18).padStart(2, '0') })) } });
        const start = Date.now();
        for (let i = 0; i < 5; i++) await run(() => { Study.write('study_today_v1', { date: localDate(), pick: null, notNow: [], pins: [], n: Math.random() }); Study.recommend(); });
        const ms = (Date.now() - start) / 5;
        console.log('    recommend with 400 tasks', Math.round(ms), 'ms');
        assert.ok(ms < 100, ms + ' ms');
    });
    await check('no page errors', async () => assert.deepEqual(errors, []));
    await browser.close();
    process.exit(results.every(Boolean) ? 0 : 1);
})();
