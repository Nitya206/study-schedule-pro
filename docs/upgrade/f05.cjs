// Checks for Exams. The clock is fixed at Wednesday 13 January 2027, 10:00.
const assert = require('node:assert/strict');
const { open, chromium } = require('./walk.cjs');
async function suite(browser, width, theme) {
    const page = await open(browser, width, theme), errors = [], results = [], outside = [], label = theme + '-' + width;
    page.setDefaultTimeout(4000); page.setDefaultNavigationTimeout(30000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => { errors.push('native dialog ' + d.message()); d.dismiss(); });
    page.on('request', r => { if (!/^(http:\/\/127\.0\.0\.1:8472|data:|blob:)/.test(r.url())) outside.push(r.url()); });
    const run = (fn, arg) => page.evaluate(fn, arg);
    const tick = (ms = 400) => page.clock.runFor(ms);
    const check = async (name, fn) => {
        try { await fn(); results.push(true); }
        catch (error) {
            results.push(false); console.log('FAIL', label, name, error.message.split('\n').slice(0, 14).join(' | '));
            await run(() => document.querySelectorAll('dialog[open] .st-close').forEach(b => b.click()));
        }
    };
    await page.clock.install({ time: new Date('2027-01-13T10:00:00') });
    const exam = (id, subject, kind, date, more = {}) => ({ id, subject, name: { mid: 'Mid Term (Theory)', end: 'End Term (Theory)', ca1: 'CA 1' }[kind], date, time: null, cat: 'regular', kind, mode: kind === 'ca1' ? null : 'theory', v: 2, topics: [], ...more });
    const topics = [{ id: 't1', name: 'Trees', done: false, confidence: 'low' }, { id: 't2', name: 'Graphs', done: false }, { id: 't3', name: 'Arrays', done: true }];
    const seed = async (exams = [], extra = {}) => {
        await run(([exams, extra]) => {
            localStorage.clear();
            const all = {
                study_subjects_v1: [{ code: 'CSE205', name: 'Data Structures', weeklyHours: 7 }, { code: 'MTH166', weeklyHours: 6 }],
                settings_v4: { dailyGoal: 4, dailyGoalByDay: { 0: 4, 1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 4 }, planning: { start: '08:00', end: '20:00' } },
                scheduleState_v4: { currentDay: 'wednesday', slotsByDay: { monday: [{ id: 'c1', time: '09:00-11:00', activity: 'MTH166', type: 'class' }], wednesday: [{ id: 'c2', time: '11:00-12:00', activity: 'MTH166', type: 'class' }] } },
                exams_v1: exams, ...extra
            };
            for (const [k, v] of Object.entries(all)) localStorage.setItem(k, JSON.stringify(v));
        }, [exams, extra]);
        await page.reload(); await tick(900);
        await run(() => { v8.visit = 'exams'; jump('exams'); }); await tick(600);
    };
    const saved = () => run(() => JSON.parse(localStorage.exams_v1));
    const list = () => run(() => exams.map(x => JSON.parse(JSON.stringify(x))));
    const row = id => page.locator(`:is(.f05-exam,.f05-past)[data-id="${id}"]`);
    const primary = () => page.locator('dialog[open] footer .primary');
    const topicsOpen = async id => { await row(id).locator('[data-topics]').last().click(); await tick(200); };
    const closeSheet = async () => { if (await page.locator('dialog[open]').count()) await page.locator('dialog[open] .st-close').click(); await tick(100); };

    await check('empty list offers the composer and a datesheet', async () => {
        await seed();
        assert.ok(await page.locator('#f05-line').isVisible());
        assert.equal(await page.locator('[data-feature=F05] .fx-btn.primary').innerText(), 'Paste a datesheet');
        assert.ok(await page.locator('.f05-offer').count() >= 3);
    });
    await check('a typed line adds an exam with focus kept', async () => {
        if (width === 1440) { await page.keyboard.press('a'); assert.equal(await run(() => document.activeElement.id), 'f05-line'); }
        else await page.locator('#f05-line').click();
        await page.keyboard.type('cse205 mte 18 jan 10am');
        assert.match(await page.locator('#f05-say').innerText(), /^Adds CSE205 · Mid Term · .*Jan.* · 10:00$/);
        await page.keyboard.press('Enter'); await tick();
        const [x] = await saved();
        assert.deepEqual([x.subject, x.kind, x.mode, x.name, x.date, x.time, x.cat, x.v, x.subjectId], ['CSE205', 'mid', 'theory', 'Mid Term (Theory)', '2027-01-18', '10:00', 'regular', 2, 's-cse205']);
        assert.equal(await run(() => document.activeElement.id), 'f05-line');
        assert.match(await page.locator('#toastContainer').innerText(), /CSE205 Mid Term added/);
    });
    await check('the next line keeps the subject, and rapid adds have their own ids', async () => {
        await page.keyboard.type('ete 30 apr'); await page.keyboard.press('Enter');
        await page.keyboard.type('ca2 3 feb'); await page.keyboard.press('Enter'); await tick();
        const all = await saved();
        assert.deepEqual(all.map(x => x.subject + x.kind), ['CSE205mid', 'CSE205end', 'CSE205ca2']);
        assert.equal(new Set(all.map(x => x.id)).size, 3);
    });
    await check('a line without a date explains itself and saves nothing', async () => {
        await page.locator('#f05-line').fill('mth166 mte'); await page.keyboard.press('Enter');
        assert.match(await page.locator('#f05-say').innerText(), /date/i);
        assert.equal((await saved()).length, 3);
        await page.locator('#f05-line').press('Escape');
    });
    await check('the calendar adds in three clicks', async () => {
        await page.locator('.f05-days [data-day="2027-01-29"]').click(); await tick(100);
        await page.locator('.f05-offer', { hasText: 'MTH166 · Mid Term' }).click(); await tick();
        assert.ok((await saved()).some(x => x.subject === 'MTH166' && x.date === '2027-01-29' && x.kind === 'mid'));
    });
    await check('the saver works for lines typed elsewhere', async () => {
        const r = await run(() => { const u = Study.capture.commit(Study.capture.read('mth166 reappear practical end term 5 may 2pm', { context: 'exam' })[0]); return [u.ok, u.result, exams.at(-1)]; });
        assert.equal(r[0], true); assert.equal(r[1].kind, 'exam'); assert.deepEqual(r[1].ids, [r[2].id]);
        assert.deepEqual([r[2].cat, r[2].mode, r[2].kind, r[2].name, r[2].time], ['reappear', 'practical', 'end', 'Reappear End Term (Practical)', '14:00']);
        await run(() => Study.undo.last());
        assert.equal((await saved()).length, 4);
    });
    await check('a datesheet is checked before it is saved', async () => {
        await seed([exam(1, 'CSE205', 'mid', '2027-01-18')]);
        await page.locator('.f05-composer [data-sheet]').click();
        await page.locator('#f05-paste').fill('CSE205\tMid Term\t18 Jan 2027\t10:00\nMTH166 mid term 19-01-2027 14:00\nMTH166 end term\nCSE205 end term 28 Apr 2027'); await tick(100);
        assert.deepEqual(await page.locator('.f05-check input').evaluateAll(l => l.map(i => [i.checked, i.disabled])), [[false, false], [true, false], [false, true], [true, false]]);
        assert.match(await page.locator('.f05-check').nth(0).innerText(), /Already added/);
        await primary().click(); await tick();
        assert.deepEqual((await saved()).map(x => [x.subject, x.kind, x.date]), [['CSE205', 'mid', '2027-01-18'], ['MTH166', 'mid', '2027-01-19'], ['CSE205', 'end', '2027-04-28']]);
        await run(() => Study.undo.last()); assert.equal((await saved()).length, 1);
    });
    await check('the full form keeps every option and names errors', async () => {
        await page.locator('[data-feature=F05] [data-form]').click();
        await primary().click();
        assert.match(await page.locator('#f05-e-date').innerText(), /date/);
        await page.locator('[data-formcat=competitive]').click();
        await page.locator('#f05-f-subject').selectOption('GATE');
        await page.locator('[data-formkind=mock]').click();
        await page.locator('#f05-f-date').fill('2027-02-10'); await page.locator('#f05-f-room').fill('12'); await page.locator('#f05-f-nameText').fill('Mock one');
        await primary().click(); await tick();
        const x = (await saved()).at(-1);
        assert.deepEqual([x.subject, x.cat, x.kind, x.mode, x.name, x.room], ['GATE', 'competitive', 'mock', null, 'Mock one', '12']);
    });

    await check('readiness equals a hand sum in every sort', async () => {
        const e = [exam(1, 'CSE205', 'mid', '2027-01-18', { topics }), exam(2, 'MTH166', 'mid', '2027-01-15', { topics: Array.from({ length: 12 }, (_, i) => ({ id: 'm' + i, name: 'Unit ' + i, done: false, confidence: 'low' })) }), exam(3, 'MTH166', 'end', '2027-04-30')];
        await seed(e);
        const expected = await run(() => exams.map(x => {
            const open = x.topics.filter(t => !t.done).reduce((n, t) => n + ({ low: 60, high: 20 }[t.confidence] || 45), 0), work = open + 135, free = Study.planner.capacity('2027-01-13', Study.planner.addDays(x.date, -1)).minutes;
            return [String(x.id), !x.topics.length ? 'No topics' : work > free ? 'Short' : free >= work * 1.5 ? 'On track' : 'Tight', !x.topics.length ? 'Add topics to check readiness' : work > free ? Study.ui.hours((work - free) * 60) + ' more work than free time' : Study.ui.hours(work * 60) + ' left · ' + Study.ui.hours(free * 60) + ' free'];
        }));
        assert.deepEqual(expected.map(x => x[1]), ['On track', 'Short', 'No topics']);
        for (const sort of ['date', 'attention', 'subject', 'category']) {
            await page.locator(`[data-sort=${sort}]`).click(); await tick(100);
            for (const [id, name, text] of expected) assert.equal((await row(id).locator('.f05-verdict').innerText()).replace(/\s*\n\s*/, '|'), name + '|' + text, sort);
        }
        await page.locator('[data-sort=attention]').click(); await tick(100);
        assert.deepEqual(await page.locator('.f05-exam').evaluateAll(l => l.map(x => x.dataset.id)), ['2', '3', '1']);
        await page.reload(); await tick(900);
        assert.equal(await page.locator('[data-sort=attention]').getAttribute('aria-pressed') ?? await page.locator('[data-sort=attention]').getAttribute('aria-selected'), 'true');
    });
    await check('date edits in place, moves by a week and undoes', async () => {
        await seed([exam(1, 'CSE205', 'mid', '2027-01-18', { topics }), exam(2, 'MTH166', 'mid', '2027-01-25')]);
        await row(1).locator('[data-edit$=":date"]').click();
        await page.locator('.f05-bump button', { hasText: '+1 week' }).click(); await tick();
        assert.equal((await saved())[0].date, '2027-01-25');
        assert.match(await page.locator('#toastContainer').innerText(), /CSE205 Mid Term moved to Mon, Jan 25/);
        await run(() => { exams[1].room = 'B2'; saveExams(); Study.undo.last(); }); await tick();
        const all = await saved();
        assert.equal(all[0].date, '2027-01-18'); assert.equal(all[1].room, 'B2');
    });
    await check('topics paste as a list, tick, rename, reorder and undo', async () => {
        await seed([exam(1, 'CSE205', 'mid', '2027-01-18')]);
        await topicsOpen(1);
        await page.locator('[data-newtopic="1"]').evaluate(el => { const d = new DataTransfer(); d.setData('text', '1. Trees\n2. Graphs\n- Hashing\nTrees\nSorting'); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }); await tick();
        let t = (await saved())[0].topics;
        assert.deepEqual(t.map(x => x.name), ['Trees', 'Graphs', 'Hashing', 'Trees', 'Sorting']); assert.equal(new Set(t.map(x => x.id)).size, 5);
        assert.match(await page.locator('#toastContainer').innerText(), /Trees is on the list twice/);
        await run(() => removeExamTopic(1, 3)); await tick(100); t = (await saved())[0].topics;
        await page.locator(`[data-done="${t[0].id}"]`).click(); await tick(100); await page.locator(`[data-done="${t[1].id}"]`).click(); await tick(100);
        await page.locator(`[data-conf="${t[2].id}"]`).click(); await page.getByRole('menuitem', { name: /Low/ }).click(); await tick(100);
        await page.locator(`[data-edit="topic:${t[3].id}:name"]`).click(); await page.locator('.st-inline input').fill('Sorting and searching'); await page.keyboard.press('Enter'); await tick(200);
        await page.locator(`[data-edit="topic:${t[3].id}:minutes"]`).click(); await page.locator('.st-inline input').fill('30'); await page.keyboard.press('Enter'); await tick(200);
        t = (await saved())[0].topics;
        assert.deepEqual(t.map(x => [x.name, x.done, x.confidence, x.estimatedMinutes]), [['Trees', true, undefined, undefined], ['Graphs', true, undefined, undefined], ['Hashing', false, 'low', undefined], ['Sorting and searching', false, undefined, 30]]);
        await page.locator(`[data-more="topic:${t[0].id}"]`).click(); await page.getByRole('menuitem', { name: 'Move down' }).click(); await tick(100);
        assert.equal((await saved())[0].topics[1].name, 'Trees');
        await run(() => removeExamTopic(1, 0)); assert.equal((await saved())[0].topics.length, 3);
        await run(() => Study.undo.last()); assert.equal((await saved())[0].topics.length, 4);
        await closeSheet();
    });
    await check('a topic offers Mark done only when its tasks are done, and never ticks itself', async () => {
        await seed([exam(1, 'CSE205', 'mid', '2027-01-18', { topics })], { todosState_v4: { todos: [{ id: 5, task: 'Practise trees', subject: 'CSE205', completed: false }] }, study_links_v1: [{ id: 'l1', type: 'task-topic', from: { kind: 'task', id: 5 }, to: { kind: 'topic', id: 't1' } }] });
        await topicsOpen(1); assert.equal(await page.locator('[data-markdone]').count(), 0);
        await run(() => { changeTaskCompletion(todos[0], true); saveTodosState(); renderTodos(); }); await tick();
        assert.equal((await list())[0].topics[0].done, false);
        await page.locator('[data-markdone=t1]').click(); await tick(100);
        assert.equal((await saved())[0].topics[0].done, true); await closeSheet();
    });
    await check('topics copied to the end term keep their own ids and ticks', async () => {
        await seed([exam(1, 'CSE205', 'mid', '2027-01-18', { topics }), exam(2, 'CSE205', 'end', '2027-04-30')]);
        await row(2).locator('[data-copy]').first().click(); await tick();
        let all = await saved();
        assert.deepEqual(all[1].topics.map(t => [t.name, t.done, t.confidence]), [['Trees', false, 'low'], ['Graphs', false, undefined]]);
        assert.ok(all[1].topics.every(t => !['t1', 't2'].includes(t.id)));
        await run(() => toggleExamTopic(2, 0)); all = await saved();
        assert.deepEqual([all[0].topics[0].done, all[1].topics[0].done], [false, true]);
    });

    const planned = async (more = {}, extra = {}) => { await seed([exam(1, 'CSE205', 'mid', '2027-01-20', { topics, ...more })], extra); await row(1).locator('[data-plan]').click(); await tick(100); };
    await check('nothing is written before Apply, then one undo clears the plan', async () => {
        await planned();
        assert.deepEqual(await run(() => [todos.length, Object.keys(Study.read('study_schedule_dates_v1', {}).days || {}).length]), [0, 0]);
        assert.equal(await page.locator('.f05-step').count(), 4);
        await primary().click(); await tick();
        const r = await run(() => ({ tasks: todos.map(t => [t.task, t.examPlanId, t.examPlanStep, t.examPlanDue === t.dueDate, t.subject]), blocks: Object.entries(Study.read('study_schedule_dates_v1', {}).days || {}).flatMap(([d, v]) => (v.blocks || []).map(b => ({ d, ...b }))), last: '2027-01-20' }));
        assert.equal(r.tasks.length, 4); assert.ok(r.tasks.every(t => t[1] === 1 && t[3] && t[4] === 'CSE205'));
        assert.equal(r.blocks.length, 4); assert.ok(r.blocks.every(b => b.d < r.last && b.source === 'auto'));
        const at = n => { const b = r.blocks.find(b => b.title.startsWith(n)); return b.d + b.time; };
        assert.ok(at('Trees') < at('Past paper') && at('Graphs') < at('Past paper') && at('Past paper') < at('Final revision'), JSON.stringify(r.blocks.map(b => [b.title, b.d, b.time])));
        assert.match(await page.locator('#toastContainer').innerText(), /4 steps planned for CSE205 Mid Term/);
        await run(() => Study.undo.last());
        assert.deepEqual(await run(() => [todos.length, Object.values(Study.read('study_schedule_dates_v1', {}).days || {}).flatMap(d => d.blocks || []).length, Study.links.all().length]), [0, 0, 0]);
    });
    await check('steps can be dropped, edited or left with a due date', async () => {
        await planned();
        await page.locator('[data-tick="topic:t2"]').click(); await tick(100);
        await page.locator('[data-change="topic:t1"]').click(); await page.locator('dialog[open]').last().getByLabel('Minutes', { exact: true }).fill('30'); await page.locator('dialog[open]').last().getByLabel('When', { exact: true }).selectOption('due'); await page.locator('dialog[open]').last().getByLabel('Due date').fill('2027-01-15');
        await primary().last().click(); await tick(100); await primary().click(); await tick();
        const t = await run(() => todos.map(t => [t.task, t.dueDate, t.estimatedMinutes]));
        assert.equal(t.length, 3); assert.deepEqual(t.find(x => x[0].startsWith('Trees')), ['Trees for CSE205 Mid Term', '2027-01-15', 30]);
        assert.equal(await run(() => Object.values(Study.read('study_schedule_dates_v1', {}).days || {}).flatMap(d => d.blocks || []).length), 2);
    });
    await check('classic steps keep the old four, and a student task joins only when ticked', async () => {
        await seed([exam(1, 'CSE205', 'mid', '2027-01-30', { topics })], { todosState_v4: { todos: [{ id: 7, task: 'Trees', subject: 'CSE205', completed: false, dueDate: '2027-01-14' }] } });
        await row(1).locator('[data-plan]').click(); await page.locator('[data-mode=classic]').click(); await tick(100);
        await primary().click(); await tick();
        const t = await run(() => todos.filter(t => t.examPlanId === 1).sort((a, b) => a.examPlanStep - b.examPlanStep).map(t => [t.task, t.dueDate]));
        assert.deepEqual(t, [['Review all notes for CSE205 Mid Term', '2027-01-23'], ['Practice problems for CSE205 Mid Term', '2027-01-25'], ['Past papers for CSE205 Mid Term', '2027-01-27'], ['Final revision for CSE205 Mid Term', '2027-01-29']]);
        assert.equal(await run(() => todos.find(t => t.id === 7).examPlanId), undefined);
    });
    await check('a moved exam repairs only what the app placed', async () => {
        await planned(); await primary().click(); await tick();
        const before = await run(() => {
            const by = n => todos.find(t => t.task.startsWith(n)), dates = Study.read('study_schedule_dates_v1', {});
            changeTaskCompletion(by('Trees'), true); by('Graphs').dueDate = '2027-01-19'; saveTodosState();
            for (const d of Object.values(dates.days)) for (const b of d.blocks || []) if (b.title.startsWith('Past paper')) b.locked = true;
            Study.write('study_schedule_dates_v1', dates);
            return { blocks: Object.fromEntries(Object.entries(dates.days).flatMap(([d, v]) => (v.blocks || []).map(b => [b.title, d + b.time]))), due: Object.fromEntries(todos.map(t => [t.task, t.dueDate])) };
        }); await tick();
        await row(1).locator('[data-edit$=":date"]').click();
        await page.locator('.st-inline input').fill('2027-01-17'); await page.keyboard.press('Enter'); await tick();
        const now = () => run(() => ({ blocks: Object.fromEntries(Object.entries(Study.read('study_schedule_dates_v1', {}).days || {}).flatMap(([d, v]) => (v.blocks || []).map(b => [b.title, d + b.time]))), due: Object.fromEntries(todos.map(t => [t.task, t.dueDate])) }));
        assert.deepEqual(await now(), before);
        assert.match(await row(1).locator('.f05-notice').innerText(), /Plan needs a change/);
        await row(1).locator('[data-repair]').click(); await tick(100);
        assert.deepEqual(await page.locator('.f05-step .title').allInnerTexts(), ['Final revision for CSE205 Mid Term']);
        await primary().click(); await tick();
        const after = await now();
        for (const name of Object.keys(before.blocks)) if (name.startsWith('Final')) { assert.ok(after.blocks[name] < '2027-01-17'); assert.ok(after.due[name] < '2027-01-17'); } else { assert.equal(after.blocks[name], before.blocks[name]); assert.equal(after.due[name], before.due[name]); }
        assert.equal(await row(1).locator('.f05-notice').count(), 0);
        await run(() => Study.undo.last()); assert.deepEqual(await now(), before);
        await tick(); await row(1).locator('[data-notnow]').click(); await tick(100);
        assert.equal(await row(1).locator('.f05-notice').count(), 0); assert.deepEqual(await now(), before);
    });
    await check('a missed block is offered a new time', async () => {
        await planned(); await primary().click(); await tick();
        await run(() => { const all = Study.read('study_schedule_dates_v1', {}), day = Object.keys(all.days).sort()[0], b = all.days[day].blocks.sort((a, b) => a.time < b.time ? -1 : 1)[0]; b.time = '08:00-09:00'; Study.write('study_schedule_dates_v1', all); }); await tick();
        assert.match(await row(1).locator('.f05-notice').innerText(), /1 planned block was missed/);
    });
    await check('a new class over a planned block asks for a change', async () => {
        await planned(); await primary().click(); await tick();
        const title = await run(() => { const [date, d] = Object.entries(Study.read('study_schedule_dates_v1', {}).days).find(([, d]) => d.blocks?.some(b => b.title.startsWith('Trees'))), b = d.blocks.find(b => b.title.startsWith('Trees')), day = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][Study.parseDay(date).getDay()]; Study.planner.saveBlock({ weekday: Study.parseDay(date).getDay() }, { time: b.time, activity: 'MTH166', type: 'class', kind: 'class' }); return b.time; });
        await tick();
        assert.match(await row(1).locator('.f05-notice').innerText(), /1 block clashes with your schedule/);
        await row(1).locator('[data-repair]').click(); await primary().click(); await tick();
        const now = await run(() => Object.entries(Study.read('study_schedule_dates_v1', {}).days).flatMap(([d, v]) => (v.blocks || []).filter(b => b.title.startsWith('Trees')).map(b => b.time)));
        assert.equal(now.length, 1); assert.notEqual(now[0], title); assert.equal(await row(1).locator('.f05-notice').count(), 0);
    });
    await check('a full disk leaves the exam as it was and says so', async () => {
        await seed([exam(1, 'CSE205', 'mid', '2027-01-20', { topics })]);
        await run(() => { window.realSet = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
        await run(() => toggleExamTopic(1, 0)); await run(() => { Storage.prototype.setItem = window.realSet; }); await tick();
        assert.equal((await list())[0].topics[0].done, false);
        assert.match(await page.locator('#toastContainer').innerText(), /not saved|storage/i);
    });
    const step = (id, n, due, more = {}) => ({ id, task: ['Review all CSE205 notes', 'Practice problems - CSE205', 'Past papers - CSE205', 'Final revision - CSE205'][n], subject: 'CSE205', completed: false, dueDate: due, examPlanId: 1, examPlanStep: n, ...more });
    await check('a plan from the old version follows the exam and keeps a student date', async () => {
        await seed([exam(1, 'CSE205', 'mid', '2027-01-25', { topics })], { todosState_v4: { todos: [step(1, 0, '2027-01-18', { completed: true }), step(2, 1, '2027-01-20'), step(3, 2, '2027-01-14'), step(4, 3, '2027-01-24')] } });
        assert.equal(await row(1).locator('.f05-notice').count(), 0);
        await row(1).locator('[data-edit$=":date"]').click(); await page.locator('.st-inline input').fill('2027-01-27'); await page.keyboard.press('Enter'); await tick();
        await row(1).locator('[data-repair]').click(); await tick(100);
        assert.deepEqual(await page.locator('.f05-step input').evaluateAll(l => l.map(i => i.checked)), [true, false, true]);
        await primary().click(); await tick();
        assert.deepEqual(await run(() => todos.sort((a, b) => a.id - b.id).map(t => t.dueDate)), ['2027-01-18', '2027-01-22', '2027-01-14', '2027-01-26']);
    });
    await check('deleting asks about open plan tasks and done tasks stay', async () => {
        const todo = { todosState_v4: { todos: [step(1, 0, '2027-01-18', { completed: true }), step(2, 1, '2027-01-20')] } };
        await seed([exam(1, 'CSE205', 'mid', '2027-01-25')], todo);
        await row(1).locator('[data-delete]').click(); await page.getByRole('button', { name: 'Remove open tasks' }).click(); await tick();
        assert.deepEqual(await run(() => [exams.length, todos.map(t => t.id)]), [0, [1]]);
        await run(() => Study.undo.last()); assert.deepEqual(await run(() => [exams.length, todos.length, todos.find(t => t.id === 2).examPlanId]), [1, 2, 1]);
        await tick(); await row(1).locator('[data-delete]').click(); await page.getByRole('button', { name: 'Keep tasks' }).click(); await tick();
        assert.deepEqual(await run(() => [exams.length, todos.length]), [0, 2]);
        await seed([exam(1, 'CSE205', 'mid', '2027-01-25')]);
        await row(1).locator('[data-delete]').click(); await tick(); assert.equal((await saved()).length, 1);
        await page.getByRole('button', { name: 'Delete exam' }).click(); await tick(); assert.equal((await saved()).length, 0);
        await page.locator('#toastContainer').getByRole('button', { name: 'Undo' }).last().click(); await tick(); assert.equal((await saved()).length, 1);
    });
    await check('ratings change and clear with a history', async () => {
        await seed([exam(1, 'CSE205', 'mid', '2027-01-12', { topics })]);
        await row(1).locator('[data-rate="4"]').click(); await tick();
        assert.equal((await saved())[0].rating, 4);
        await run(() => { rateExam(1, 2); rateExam(1, null); });
        const [x] = await saved(); assert.deepEqual([x.rating, x.ratedAt, x.ratingHistory.map(r => r.rating)], [undefined, undefined, [4, 2]]);
    });
    await check('the need comes from Marks, and results open there', async () => {
        await seed([exam(1, 'CSE205', 'end', '2027-01-20', { topics }), exam(2, 'CSE205', 'mid', '2027-01-12')], { marksState_v1: { currentSemester: 1, semesters: [{ id: 1, name: 'Sem 3', subjects: [{ id: 11, name: 'CSE205: Data Structures', credits: 4, components: [{ id: 101, label: 'Mid Term', weight: 20, scored: null, total: 20 }, { id: 102, label: 'End Term', weight: 50, scored: null, total: 50 }] }] }] } });
        await run(() => { window.opened = null; Study.marks = { needFor: id => id === 1 ? { need: {}, text: 'ETE 18/50 to pass', courseId: 11, componentId: 102 } : null, openEntry: id => { window.opened = id; } }; renderExamCountdown(); }); await tick();
        assert.equal(await row(1).locator('.f05-need').innerText(), await run(() => Study.marks.needFor(1).text));
        await row(2).locator('[data-marks]').click(); assert.equal(await run(() => window.opened), 2);
        await row(2).locator('[data-more^="exam:"]').click(); await page.getByRole('menuitem', { name: 'Link to Marks' }).click(); await tick(100); await page.getByRole('menuitem', { name: /Mid Term/ }).click(); await tick();
        assert.match(await row(2).locator('.f05-need').innerText(), /Counts for 20 of 100. No separate pass rule/);
    });
    await check('weak topics reach the next exam', async () => {
        await seed([exam(1, 'CSE205', 'mid', '2027-01-12', { topics }), exam(2, 'CSE205', 'end', '2027-04-30')]);
        await row(1).locator('[data-weaktopics]').click(); await page.locator('dialog[open]').getByLabel('Arrays').check(); await primary().click(); await tick();
        assert.deepEqual((await saved())[1].topics.map(t => [t.name, t.confidence]), [['Trees', 'low'], ['Arrays', 'low']]);
    });
    await check('finishing the past paper task counts, and reopening it takes that back', async () => {
        await planned(); await primary().click(); await tick();
        const flip = on => run(on => { changeTaskCompletion(todos.find(t => t.task.startsWith('Past paper')), on); saveTodosState(); renderTodos(); return !!exams[0].pastPaperDone; }, on);
        await flip(true); await tick(); assert.equal((await list())[0].pastPaperDone, true);
        await flip(false); await tick(); assert.equal((await list())[0].pastPaperDone, false);
    });
    await check('old data loads and a second load writes nothing', async () => {
        await seed([{ id: 9, name: 'Old exam', subject: 'Physics', date: '2027-02-02', topics: ['Waves', { name: 'Optics', done: true }] }, { id: 10, subject: 'CSE205', name: 'MTE', date: '2026-10-01' }]);
        assert.ok(await row(9).isVisible());
        const one = await run(() => localStorage.exams_v1); await page.reload(); await tick(1500);
        assert.equal(await run(() => localStorage.exams_v1), one);
    });
    await check('text from the student is shown as text', async () => {
        await seed([exam(1, '<img src=x onerror=window.bad=1>', 'mid', '2027-01-20', { topics: [{ id: 'x', name: '<b onclick=1>Long</b> ' + 'word'.repeat(40), done: false }], room: '"><i>' })]);
        await topicsOpen(1); assert.equal(await run(() => window.bad), undefined);
        assert.ok(await run(() => document.documentElement.scrollWidth <= innerWidth)); await closeSheet();
    });
    if (width === 1440) await check('row keys open topics, the plan and the date', async () => {
        await seed([exam(1, 'CSE205', 'mid', '2027-01-20', { topics })]);
        await row(1).focus(); await page.keyboard.press('Enter'); await tick(100); assert.equal(await page.locator('.f05-topiclist').count(), 1);
        await row(1).focus(); await page.keyboard.press('p'); await tick(100); assert.match(await page.locator('dialog[open] h2').innerText(), /^Plan CSE205/); await page.keyboard.press('Escape');
        await row(1).focus(); await page.keyboard.press('e'); await tick(100); assert.equal(await run(() => document.activeElement.type), 'date'); await page.keyboard.press('Escape');
        assert.deepEqual(await run(() => Study.keys.clashes), []);
    });
    if (width === 390) await check('touch targets are 44 px and nothing scrolls sideways', async () => {
        await seed([exam(1, 'CSE205', 'mid', '2027-01-20', { topics, time: '10:00', room: 'A1' }), exam(2, 'MTH166', 'mid', '2027-01-12'), exam(3, 'CSE205', 'ca1', '2026-12-01', { rating: 3 })]);
        const small = root => run(root => [...document.querySelectorAll(root + ' :is(button,input:not([type=checkbox]),summary)')].filter(e => e.getClientRects().length && !e.matches('.f05-link:not(.strong),.f05-grip')).map(e => { const b = e.getBoundingClientRect(); return [e.className || e.tagName, Math.round(b.width), Math.round(b.height)]; }).filter(x => x[2] < 44), root);
        assert.deepEqual(await small('[data-feature=F05]'), []);
        assert.ok(await run(() => document.documentElement.scrollWidth <= innerWidth));
        await topicsOpen(1); assert.deepEqual(await small('dialog[open]'), []); await closeSheet();
        await row(1).locator('[data-plan]').click(); await tick(100); assert.deepEqual(await small('dialog[open]'), []);
        const foot = await primary().boundingBox(); assert.ok(foot.y + foot.height <= 844); await closeSheet();
    });
    await check('no page errors, native dialogs or outside requests', async () => { assert.deepEqual(errors, []); assert.deepEqual(outside, []); });
    await page.context().close();
    console.log(label, results.filter(Boolean).length + '/' + results.length);
    return results.every(Boolean);
}
(async () => {
    const browser = await chromium.launch(), all = [];
    for (const [w, t] of [[1440, 'dark'], [820, 'light'], [390, 'dark']]) if (!process.env.WIDTHS || process.env.WIDTHS.split(',').includes(String(w))) all.push(await suite(browser, w, t));
    await browser.close();
    process.exit(all.every(Boolean) ? 0 : 1);
})();
