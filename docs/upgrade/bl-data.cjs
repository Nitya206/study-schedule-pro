// Backlog checks for backup, import, restore points and clearing (D31, D30, G6). Disposable data only.
const { assert, chromium, start, suite, at, task, block, session, data } = require('./bl-fixture.cjs');
// Part 1 runs here. bl-data2.cjs and bl-data3.cjs run the other two.
const PART = process.env.PART || '1';
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    const F = data();
    const RICH = {
        study_term_v1: { current: 't', terms: [{ id: 't', name: 'Spring', start: '2027-01-04', end: '2027-04-30', holidays: [{ id: 'hd-1', name: 'Republic Day', start: '2027-01-26', end: '2027-01-26', kind: 'holiday' }], overrides: [{ id: 'ov-1', date: '2027-01-30', follows: 1 }] }] },
        study_schedule_dates_v1: { days: { '2027-01-18': { skips: { m1: { reason: 'cancelled', at: 1 } }, shifts: { m2: { time: '19:00-20:00', at: 1 } } }, '2027-01-15': { blocks: [block('d1', '17:00-18:00', 'SKYTEST', 'study', { kind: 'study' })] } } },
        study_links_v1: [{ id: 'ln-1', type: 'task-block', from: { kind: 'task', id: 2 }, to: { kind: 'block', id: '2027-01-13~w2' }, createdAt: 1 }],
        study_week_targets_v1: { '2027-01-11': { 's-skytest': 8 } },
        study_week_reviews_v1: [{ id: '2027-01-04', from: '2027-01-04', to: '2027-01-10', facts: null, answers: { workedWell: 'Mornings' }, savedAt: 0, versions: [] }],
        customTemplates_v1: [{ id: 'tp1', name: 'Lab prep', tasks: [{ task: 'Read sheet', subject: 'SKYTEST' }] }]
    };
    const open = async options => {
        const a = await start(browser, options); apps.push(a);
        // The page counts days without a backup from the real clock, which is years before the fixed one.
        await a.run(() => Study.device.set('lastDownload', Date.now()));
        const p = a.page, dlg = () => p.locator('dialog[open]').last();
        // The device store answers outside the fixed clock, so waits mix both.
        const settle = async () => { await a.tick(300); await p.waitForTimeout(120); await a.tick(300); };
        Object.assign(a, {
            dlg, settle,
            words: async () => (await dlg().innerText()).replace(/\s+/g, ' '),
            button: async label => { await dlg().locator('footer').getByRole('button', { name: label, exact: true }).click(); await settle(); },
            file: async (value, name = 'my-backup.json') => {
                const chooser = p.waitForEvent('filechooser');
                await p.locator('[data-feature=F11] [data-k="act:import"]').click();
                await (await chooser).setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)) });
                await settle();
            },
            // Presses a button that reloads the page.
            across: async label => { await Promise.all([p.waitForEvent('load', { timeout: 30000 }), dlg().locator('footer').getByRole('button', { name: label, exact: true }).click().then(() => settle())]); await a.tick(1500); await settle(); },
            payload: () => a.run(() => studyBackup.payload()),
            row: label => dlg().locator('.f11-compare tbody tr', { has: p.locator('th', { hasText: new RegExp('^' + label + '$') }) }).innerText().then(t => t.replace(/\s+/g, ' ')),
            fresh: async (more = {}) => { await a.seed(more); await a.view('settings'); await settle(); await p.locator('[data-feature=F11] [data-k="act:download"]').waitFor(); }
        });
        return a;
    };
    const V5 = (more = {}) => ({ version: '5.0', exported: '2026-12-19T08:00:00.000Z', ...more });
    try {
        if (PART === '1') {
            const app = await open(), { page: p, run } = app;
            await check('BL-D31 the preview lists every kind of record that Replace removes, and names them', async () => {
                await app.fresh(RICH);
                const file = await app.payload();
                for (const key of [...Object.keys(RICH), 'studypro_v7_deadlines', 'distractions_v1', 'study_reviews_v1']) file.storage[key] = null;
                await app.file(file);
                const text = await app.words();
                for (const kind of ['Terms', 'Holidays and exam weeks', 'Changed days', 'Skipped blocks', 'Moved blocks', 'One-off blocks', 'Links between records', 'Targets for one week', 'Weekly reviews', 'Task templates', 'Deadlines', 'Distractions', 'Card reviews']) assert.match(text, new RegExp(kind + ':? 1 0 1 removed'), kind);
                for (const name of ['Republic Day', 'Lab prep', 'Sky report', 'Spring', 'SKYTEST 8 h']) assert.ok(text.includes(name), name + ' is named');
                assert.match(text, /No change: subjects 3, tasks 7/);
                await app.button('Cancel');
            });
            await check('BL-D31 every key of the registry is named when it changes', async () => {
                await app.fresh(RICH);
                // Each key gets another valid value, or loses the one it has.
                const { file, keys } = await run(() => {
                    const file = studyBackup.payload(), arrays = new Set(['study_subjects_v1']);
                    for (const k of studyKeys) {
                        if (file.storage[k] !== null) { file.storage[k] = null; continue; }
                        for (const v of ['[{"id":"row-zz-1","name":"New row","text":"x","code":"ZZ1","date":"2027-01-01","subject":"SKYTEST","start":1,"durationSec":60,"tasks":[]}]', '{"zz":[],"terms":[],"segments":[],"rows":[],"runs":[],"id":"x","date":"x","notNow":[],"pins":[],"order":[],"hidden":[]}', '{"off":{"srs":true}}', 'zz']) {
                            const trial = structuredClone(file); trial.storage[k] = v;
                            try { studyBackup.prepare(trial); file.storage[k] = v; break; } catch { }
                        }
                    }
                    return { file, keys: studyKeys.filter(k => file.storage[k] === localStorage.getItem(k)) };
                });
                assert.deepEqual(keys, [], 'each key differs');
                await app.file(file);
                const text = await app.words();
                assert.doesNotMatch(text, /Other saved data/);
                for (const word of ['Settings and goals', 'Appearance', 'Section order', 'Timer options', 'Custom timer', 'Smart options']) assert.ok(text.includes(word), word);
                await app.button('Cancel');
            });
            await check('BL-D31 Add missing counts new, same and different, names what it leaves, and gives an unrelated row its own id', async () => {
                await app.fresh();
                await app.file(V5({ todos: [
                    { id: 1, task: 'Legacy chemistry sheet', subject: 'Other', createdAt: '2025-03-01T08:00:00.000Z' },
                    { id: 50, task: 'Follow up', subject: 'Other', dependsOn: '1' },
                    { ...F.todosState_v4.todos[1] },
                    { ...F.todosState_v4.todos[2], priority: 'Low' }] }), 'old-laptop.json');
                const row = await app.row('Tasks'), text = await app.words();
                assert.match(row, /^Tasks 7 4 5 removed, 1 changed, 2 new 9 2 new, 1 same, 1 different$/);
                assert.match(text, /Add missing keeps your version of 1 record Tasks: Overdue lab file/);
                assert.match(text, /“Legacy chemistry sheet” has the same number as “Undated reading” here/);
                await app.across('Add missing');
                const todos = (await app.store('todosState_v4')).todos;
                assert.equal(todos.length, 9); assert.equal(new Set(todos.map(t => t.id)).size, 9);
                assert.equal(todos.find(t => t.id === 1).task, 'Undated reading');
                assert.equal(todos.find(t => t.id === 3).priority, 'Medium');
                const legacy = todos.find(t => t.task === 'Legacy chemistry sheet');
                assert.equal(String(todos.find(t => t.task === 'Follow up').dependsOn), String(legacy.id), 'the link follows the new number');
                assert.match((await app.toast()).join(' '), /Added 2 tasks\. 1 record that differs stays as here/);
            });
            await check('BL-D31 a file made before a rename finds the renamed subject, and nothing is doubled', async () => {
                await app.fresh();
                const old = await app.payload();
                await run(() => Study.subjects.rename('s-skytest', 'SKYNEW')); await app.settle();
                const list = JSON.parse(old.storage.todosState_v4); list.todos.push(task(90, 'Only in the file')); old.storage.todosState_v4 = JSON.stringify(list);
                await app.file(old);
                assert.match(await app.row('Tasks'), /8 1 new, 7 same$/);
                await app.across('Add missing');
                assert.deepEqual((await app.store('study_subjects_v1')).map(x => x.code), ['SKYNEW', 'MTH401', 'PHY110']);
                assert.equal((await app.store('todosState_v4')).todos.find(t => t.id === 90).subject, 'SKYNEW');
                assert.equal((await app.store('attendanceState_v1')).subjects.length, 3);
                assert.deepEqual(Object.keys(await app.store('studypro_v7_srs')).sort(), ['MTH401', 'SKYNEW']);
            });
            await check('BL-D31 a backup of the same data changes nothing, and Replace brings everything back', async () => {
                await app.fresh(RICH);
                const file = await app.payload();
                await app.file(file);
                assert.match(await app.words(), /are the same.*nothing new to add/);
                await app.button('Cancel');
                await run(() => { todos.splice(0, 3); saveTodosState(); exams.splice(0, 1); localStorage.setItem('exams_v1', JSON.stringify(exams)); });
                await app.file(file); await app.across('Replace');
                assert.equal((await app.store('todosState_v4')).todos.length, 7);
                const back = await app.payload(), value = v => { try { return JSON.parse(v); } catch { return v; } };
                for (const key of [...Object.keys(RICH), 'todosState_v4', 'exams_v1', 'study_sessions_v1', 'marksState_v1', 'attendanceState_v1', 'studypro_v7_srs']) assert.deepEqual(value(back.storage[key]), value(file.storage[key]), key);
                await Promise.all([p.waitForEvent('load'), p.locator('.toast-action').first().click().then(app.settle)]); await app.tick(1500); await app.settle();
                assert.equal((await app.store('todosState_v4')).todos.length, 4, 'undo returns the state before the import');
            });
        }
        if (PART === '2') {
            const app = await open(), { page: p, run } = app;
            const running = async () => { await app.fresh(); await run(() => Study.session.start({ taskId: 2, minutes: 45 })); await app.tick(12 * 60000); await app.view('settings'); await app.settle(); };
            const total = async () => (await app.store('study_sessions_v1')).filter(s => !s.removed && s.taskId === 2 && s.start > at('2027-01-13', '09:59')).reduce((n, s) => n + s.durationSec, 0);
            await check('BL-D31 a running session is named, and finishing it first keeps its time in the new data', async () => {
                await app.fresh(); const file = await app.payload();
                await running(); await app.file(file);
                assert.match(await app.words(), /A session is running: 12m of SKYTEST, “Due today sheet”\. Replace would end it/);
                await app.across('Replace');
                assert.ok(Math.abs(await total() - 720) < 30, 'about 12 minutes, got ' + await total());
                assert.equal(await app.store('study_live_session_v1'), null);
                const day = (await app.store('analyticsState_v4')).dailyHistory.find(d => d.date === '2027-01-13');
                assert.ok(day.hours > .15, 'the day total has it');
            });
            await check('BL-D31 a running session can stay on the clock or be dropped, and Cancel leaves it alone', async () => {
                await app.fresh(); const file = await app.payload();
                await running(); await app.file(file); await app.button('Cancel');
                assert.equal(await run(() => Study.session.current().state), 'running');
                await app.file(file); await app.dlg().locator('[data-running]').selectOption('keep'); await app.across('Replace');
                assert.equal(await run(() => Study.session.current()?.taskId), 2);
                await app.view('settings'); await app.settle();
                await app.file(file); await app.dlg().locator('[data-running]').selectOption('drop'); await app.across('Replace');
                assert.equal(await run(() => Study.session.current()), null); assert.equal(await total(), 0);
            });
            await check('BL-D31 Clear all counts each kind, names the running session, and undoes', async () => {
                await running();
                await p.locator('[data-feature=F11] [data-k="act:clear"]').click(); await app.settle();
                const text = await app.words();
                for (const part of ['3 subjects', '7 tasks', '3 exams', '3 flashcards', '2 notes', '4 study sessions', '1 term', '1 deadline', '1 distraction']) assert.ok(text.includes(part) || part.startsWith('4 '), part + ' in ' + text);
                assert.match(text, /\d+ study sessions/); assert.match(text, /Finish the running session first \(12m of SKYTEST/);
                await app.dlg().getByLabel('Type DELETE to confirm').fill('DELETE'); await app.across('Clear everything');
                assert.equal(await app.store('todosState_v4').then(x => x?.todos?.length || 0), 0);
                await Promise.all([p.waitForEvent('load'), p.locator('.toast-action').first().click().then(app.settle)]); await app.tick(1500); await app.settle();
                assert.equal((await app.store('todosState_v4')).todos.length, 7); assert.ok(await total() > 600);
            });
            await check('BL-D30 a download only counts as a backup after Yes', async () => {
                await app.fresh();
                await run(() => Study.device.set('lastDownload', Date.now() - 20 * 864e5)); await app.reload(); await app.view('settings'); await app.settle();
                assert.equal(await run(() => Study.backup.due()), true);
                await p.locator('[data-feature=F11] [data-k="act:download"]').click(); await app.settle();
                assert.match((await app.toast()).join(' '), /Download started: study-app-backup-2027-01-13\.json\. Check your browser.s downloads\./);
                assert.equal(await run(() => Study.backup.due()), true, 'still due');
                await app.reload(); await app.view('settings'); await app.settle();
                const row = p.locator('[data-row=asked]');
                assert.match(await row.innerText(), /Did it save\?/);
                await row.getByRole('button', { name: 'Not saved' }).click(); await app.settle();
                assert.equal(await run(() => Study.backup.due()), true); assert.equal(await row.count(), 0);
                assert.match(await app.focus(), /Download backup/);
                await p.locator('[data-feature=F11] [data-k="act:download"]').click(); await app.settle();
                await row.getByRole('button', { name: 'Yes' }).click(); await app.settle();
                assert.equal(await run(() => Study.backup.due()), false);
                assert.match(await p.locator('[data-row=download]').innerText(), /Last saved Wed/);
            });
        }
        if (PART === '3') {
            const app = await open(), { page: p, run } = app;
            // Writes to one key fail for good once `after` of them went through.
            const jam = (key, after = 0) => run(([key, after]) => { const real = Storage.prototype.setItem; let n = 0; Storage.prototype.setItem = function (k, v) { if (this === localStorage && k === key && n++ >= after) throw new DOMException('Quota exceeded', 'QuotaExceededError'); return real.call(this, k, v); }; }, [key, after]);
            const changed = async () => { const f = await app.payload(); f.storage.study_subjects_v1 = JSON.stringify([{ id: 's-new1', code: 'NEW101', weeklyHours: 1 }]); f.storage.todosState_v4 = JSON.stringify({ todos: [] }); f.storage.quickNotes_v1 = null; return f; };
            await check('BL-D31 a refused write is put back and compared before the app says so', async () => {
                await app.fresh(); const file = await changed(), before = (await app.payload()).storage;
                await jam('todosState_v4'); await app.file(file); await app.button('Replace');
                assert.match(await app.words(), /Nothing was changed.*Every record was compared, and your data is as it was/);
                const now = (await app.payload()).storage; for (const k of ['study_subjects_v1', 'todosState_v4', 'quickNotes_v1']) assert.equal(now[k], before[k], k);
                await app.button('Close');
            });
            await check('BL-D31 when a value cannot be put back, the parts are named and the restore point is offered', async () => {
                await app.fresh(); const file = await changed();
                // The first write to subjects works, the second (putting it back) does not.
                await jam('study_subjects_v1', 1); await run(() => { const real = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this === localStorage && k === 'todosState_v4') throw new DOMException('Quota exceeded', 'QuotaExceededError'); return real.call(this, k, v); }; });
                await app.file(file); await app.button('Replace');
                const text = await app.words();
                assert.match(text, /Some data could not be put back.*These parts differ from before: Subjects\./);
                assert.match(text, /The restore point of Wed.*holds all of it/); assert.match(text, /Restore Wed/);
                await app.button('Close');
            });
            await check('BL-D31 a weekly review without its parts opens, on import and on load, and no total is made up', async () => {
                await app.fresh();
                const file = await app.payload();
                file.storage.study_week_reviews_v1 = JSON.stringify([{ id: '2027-01-04', facts: { totalSec: 3600 }, answers: { workedWell: 'Early start' }, savedAt: 1 }]);
                await app.file(file); await app.across('Replace');
                const row = (await app.store('study_week_reviews_v1'))[0];
                assert.deepEqual([row.facts.totalSec, row.facts.sessions, row.facts.subjects, row.versions, row.answers.workedWell], [3600, undefined, undefined, [], 'Early start']);
                await app.view('logs'); await run(() => Study.open({ feature: 'logs', action: 'review' })); await app.settle();
                assert.deepEqual(app.errors, []);
                await app.seed({ study_week_reviews_v1: [{ id: '2027-01-04', facts: {}, savedAt: 1 }] });
                assert.deepEqual((await app.store('study_week_reviews_v1'))[0].facts, {});
                const once = await run(() => localStorage.getItem('study_week_reviews_v1')); await app.reload();
                assert.equal(await run(() => localStorage.getItem('study_week_reviews_v1')), once, 'a second load writes nothing');
                assert.equal((await app.payload()).recovery.length, 0, 'nothing went to recovery');
            });
            await check('BL-D31 an older file says what it replaces, and the rest stays', async () => {
                await app.fresh({ settings_v4: { dailyGoal: 4, goalPins: [1], accentColor: 'pink' } });
                await app.file(V5({ settings: { dailyGoal: 2 }, extraData: { quickNotes: [{ id: 700, text: 'Old note', subject: 'Other', createdAt: '2025-01-01T00:00:00Z' }] } }), 'old-laptop.json');
                const text = await app.words();
                assert.match(text, /From old-laptop\.json, made .*version 5\.0 Into This device\. Devices that sync with this one get the same data/);
                assert.match(text, /Replace swaps only what this older file holds: settings and goals and notes\. Everything else stays/);
                assert.match(await app.row('Notes'), /2 1 2 removed, 1 new/); assert.match(text, /restore point is saved first, and you can undo right after/);
                await app.across('Replace');
                const s = await app.store('settings_v4'); assert.equal(s.dailyGoal, 2); assert.deepEqual([s.accentColor, s.goalPins], ['pink', [1]], 'fields the file cannot describe stay');
                assert.equal((await app.store('todosState_v4')).todos.length, 7);
            });
            await check('BL-D31 other records with a number that is taken arrive under new numbers, and their links follow', async () => {
                await app.fresh();
                const file = await app.payload(), S = file.storage, set = (k, v) => { S[k] = JSON.stringify(v); };
                set('study_subjects_v1', [{ id: 's-chem9', code: 'CHE900', weeklyHours: 2 }]);
                set('exams_v1', [{ id: 21, subject: 'CHE900', subjectId: 's-chem9', name: 'Chemistry viva', date: '2027-02-01', cat: 'regular', kind: 'custom', v: 2, topics: [] }]);
                set('todosState_v4', { todos: [task(70, 'Plan the viva', { subject: 'CHE900', subjectId: 's-chem9', examPlanId: 21 })] });
                set('marksState_v1', { semesters: [{ id: 2, name: 'Term 2', subjects: [{ id: 21, name: 'CHE900: Chemistry', credits: 3, components: [{ id: 213, label: 'End Term', weight: 50 }] }] }] });
                set('attendanceState_v1', { subjects: [{ id: 1, name: 'CHE900: Chemistry', currentPresent: 1, currentTotal: 1, goal: 75, history: [] }], dayLog: { '2027-01-11': { classes: [{ id: 'k9', subjectId: 1, type: 'present' }] } }, makeups: {}, timetable: {} });
                set('studypro_v7_srs', { SKYTEST: { c1: { id: 'c1', front: 'What is a base?', back: 'x' } } });
                set('study_links_v1', [{ id: 'ln-exam-part', type: 'exam-marks', from: { kind: 'exam', id: 21 }, to: { kind: 'component', id: 213 }, createdAt: 1 }]);
                for (const k of ['study_sessions_v1', 'scheduleState_v4', 'study_reviews_v1', 'quickNotes_v1', 'studypro_v7_deadlines', 'distractions_v1']) S[k] = null;
                await app.file(file); await app.across('Add missing');
                const exams = await app.store('exams_v1'), viva = exams.find(x => x.name === 'Chemistry viva'), marks = (await app.store('marksState_v1')).semesters.find(t => t.id === 2).subjects, course = marks.find(x => /^CHE900/.test(x.name));
                assert.equal(exams.length, 4); assert.notEqual(viva.id, 21); assert.equal(exams.find(x => x.id === 21).name, 'Olympiad Qualifier');
                assert.equal((await app.store('todosState_v4')).todos.find(t => t.id === 70).examPlanId, viva.id);
                assert.equal(marks.length, 4); assert.notEqual(course.id, 21);
                assert.deepEqual((await app.store('study_links_v1')).find(l => l.id === 'ln-exam-part'), { id: 'ln-exam-part', type: 'exam-marks', from: { kind: 'exam', id: viva.id }, to: { kind: 'component', id: course.components[0].id }, createdAt: 1 });
                const att = await app.store('attendanceState_v1'), chem = att.subjects.find(x => /^CHE900/.test(x.name));
                assert.equal(att.subjects.length, 4); assert.equal(att.dayLog['2027-01-11'].classes[0].subjectId, chem.id); assert.equal(att.subjects.find(x => x.id === 1).present, 14);
                const deck = (await app.store('studypro_v7_srs')).SKYTEST; assert.equal(Object.keys(deck).length, 3); assert.equal(deck.c1.front, 'What is a cumulus?');
                assert.deepEqual(app.errors, []);
            });
            await check('BL-G6 the import row names the format, the target and the way back, and a wrong file is named', async () => {
                await app.fresh();
                assert.match(await p.locator('[data-row=import]').innerText(), /\.json backup from this app, version 4, 5 or 6.*this device.*restore point.*undo/s);
                await app.file('{"a":', 'timetable.json');
                assert.match(await app.words(), /“timetable\.json” could not be imported.*damaged.*Nothing was changed.*version 4, 5 or 6/);
                await app.button('Close');
            });
            await check('BL-D31 no page errors or native dialogs', async () => assert.deepEqual([app.errors, app.dialogs], [[], []]));
        }
    } finally { for (const a of apps) await a.close().catch(() => {}); await browser.close(); }
    finish();
})();
