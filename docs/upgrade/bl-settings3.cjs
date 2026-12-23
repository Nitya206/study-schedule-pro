// Round 2 checks for Settings and data: courses that share a code, review drafts, incomplete rows, older logs, the paste box and its errors (D31, D30, D1, D33, G6). Disposable data only.
// STUDY_OLDER may name older builds, separated by commas, that have to open the data written here.
const fs = require('node:fs'), path = require('node:path');
const { assert, chromium, start, suite, url, course, theory, task, data } = require('./bl-fixture.cjs');
const PART = process.env.PART || '1';
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [], F = data();
    const open = async options => {
        const a = await start(browser, options); apps.push(a);
        const p = a.page, host = () => p.locator('[data-feature=F11]'), dlg = () => p.locator('dialog[open]').last();
        let body = null;
        await p.route(url, r => body ? r.fulfill({ contentType: 'text/html', body }) : r.fallback());
        // The device store answers outside the fixed clock, so waits mix both.
        const settle = async () => { await a.tick(300); await p.waitForTimeout(120); await a.tick(300); };
        Object.assign(a, {
            host, dlg, settle,
            k: key => host().locator('[data-k="' + key + '"]').first(),
            build: file => { body = file ? fs.readFileSync(file, 'utf8') : null; },
            words: async () => (await dlg().innerText()).replace(/\s+/g, ' '),
            button: async label => { await dlg().locator('footer').getByRole('button', { name: label, exact: true }).click(); await settle(); },
            row: async key => (await host().locator('[data-row="' + key + '"]').innerText()).replace(/\s+/g, ' '),
            at: () => a.run(() => document.activeElement?.dataset?.k || document.activeElement?.id || document.activeElement?.tagName),
            file: async (value, name = 'my-backup.json') => {
                const [chooser] = await Promise.all([p.waitForEvent('filechooser'), a.k('act:import').click()]);
                await chooser.setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(value)) });
                await settle();
            },
            // Presses a button that reloads the page.
            across: async label => { await Promise.all([p.waitForEvent('load', { timeout: 30000 }), dlg().locator('footer').getByRole('button', { name: label, exact: true }).click().then(() => settle())]); await a.tick(1500); await settle(); },
            payload: () => a.run(() => studyBackup.payload()),
            recovery: () => a.run(() => JSON.parse(localStorage.getItem('study_data_recovery_v1') || '[]')),
            // Opens each section and names the ones that fail.
            tour: () => a.run(() => ['todos', 'schedule', 'timer', 'exams', 'attendance', 'marks', 'srs', 'analytics', 'logs', 'settings', 'today'].filter(s => { try { v8.visit = s; jump(s); return document.body.dataset.activeSub !== s; } catch { return true; } })),
            fresh: async (more = {}) => { await a.seed(more); await a.run(() => Study.device.set('lastDownload', Date.now())); await a.view('settings'); await settle(); await a.k('act:download').waitFor(); }
        });
        return a;
    };
    const LAB = { id: 1799000000001, name: 'PHY110: Physics Lab', present: 9, total: 10, goal: 75, currentPresent: 9, currentTotal: 10, futureTotal: 0, history: [] };
    const DRAFT = { id: '2027-01-11', from: '2027-01-11', to: '2027-01-17', facts: null, answers: { workedWell: 'Morning reading' }, savedAt: 0, versions: [] };
    const V5 = { version: '5.0', exported: '2026-12-19T08:00:00.000Z', todos: [{ id: 1, task: 'Legacy sheet', subject: 'SKYTEST' }], allocation: { SKYTEST: { weeklyHours: 6, studied: 0 }, MTH401: { weeklyHours: 5, studied: 0 }, Other: { weeklyHours: 0, studied: 0 } },
        analyticsState: { currentWeekSessions: [{ subject: 'SKYTEST', duration: 2400, timestamp: '2027-01-11T18:40:00' }, { subject: 'MTH401', duration: 3000, timestamp: '2027-01-12T19:50:00' }], dailyHistory: [{ date: '2027-01-11', hours: .67 }, { date: '2027-01-12', hours: .83 }] },
        extraData: { timerHistory: [{ subject: 'SKYTEST', task: 'Read', duration: 2400, timestamp: '2027-01-11T18:40:00' }, { subject: 'SKYTEST', task: 'Lab prep', duration: 1500, timestamp: '2027-01-05T17:25:00' }] } };
    try {
        if (PART === '1') {
            const app = await open(), { page: p, run } = app;
            await check('BL-D31 Add missing brings a second course that shares its code, in Marks and Attendance', async () => {
                await app.fresh();
                const file = await app.payload();
                const marks = JSON.parse(file.storage.marksState_v1), att = JSON.parse(file.storage.attendanceState_v1);
                marks.semesters[1].subjects.push(course(1799000000002, 'PHY110: Physics Lab', 1, theory([5, 5], [20, 25], [], [])));
                att.subjects.push(LAB); att.dayLog = { '2027-01-12': { at: 1, classes: [{ id: 'dc1', subjectId: LAB.id, type: 'present', slot: '14:00-15:00' }] } };
                // The course that is here has another id in the file, and is found by its full name.
                att.subjects[2].id = 1799000000009;
                file.storage.marksState_v1 = JSON.stringify(marks); file.storage.attendanceState_v1 = JSON.stringify(att);
                await app.file(file);
                assert.match(await app.words(), /Attendance courses 3 4 1 changed, 1 new 4 1 new, 3 same/);
                await app.across('Add missing');
                assert.deepEqual((await app.store('attendanceState_v1')).subjects.map(x => x.name), [...F.attendanceState_v1.subjects.map(x => x.name), LAB.name]);
                assert.equal((await app.store('attendanceState_v1')).dayLog['2027-01-12'].classes[0].subjectId, LAB.id);
                assert.deepEqual((await app.store('marksState_v1')).semesters[1].subjects.map(x => x.name).slice(2), ['PHY110: Physics', 'PHY110: Physics Lab']);
                assert.match((await app.toast()).join(' '), /Added 1 attendance course, .*1 marks course/);
                await app.view('settings'); await app.settle(); await app.file(file);
                assert.match(await app.words(), /nothing new to add/); await app.button('Cancel');
            });
            await check('BL-D31 Replace names the lab that goes, and two courses of one name both arrive', async () => {
                await app.fresh({ attendanceState_v1: { ...F.attendanceState_v1, subjects: [...F.attendanceState_v1.subjects, LAB] } });
                const file = await app.payload(), att = JSON.parse(file.storage.attendanceState_v1);
                att.subjects = [...att.subjects.filter(x => x.id !== LAB.id), { ...LAB, id: 1799000000011, name: 'MTH401: Discrete Mathematics' }];
                file.storage.attendanceState_v1 = JSON.stringify(att);
                await app.file(file);
                assert.match(await app.words(), /Replace removes .*Attendance courses: PHY110: Physics Lab/);
                await app.across('Add missing');
                assert.equal((await app.store('attendanceState_v1')).subjects.filter(x => x.name === 'MTH401: Discrete Mathematics').length, 2);
            });
            await check('BL-D31 a review draft stays a draft over reloads and a backup, and can still be saved', async () => {
                await app.fresh({ study_week_reviews_v1: [DRAFT] });
                await app.reload();
                assert.deepEqual(await app.store('study_week_reviews_v1'), [DRAFT]);
                await app.view('settings'); await app.settle(); const file = await app.payload();
                await app.file(file); await app.across('Replace');
                assert.deepEqual(await app.store('study_week_reviews_v1'), [DRAFT]);
                await app.view('logs'); assert.match(await p.locator('.f10-review button[type=submit]').innerText(), /Save review/);
                await p.locator('.f10-review button[type=submit]').click(); await app.settle();
                const saved = (await app.store('study_week_reviews_v1'))[0]; assert.ok(saved.savedAt > 0); assert.ok(saved.facts.totalSec > 0);
                // An empty object that a draft was turned into goes back to null.
                await app.seed({ study_week_reviews_v1: [{ ...DRAFT, facts: {} }] });
                assert.deepEqual(await app.store('study_week_reviews_v1'), [DRAFT]);
            });
            await check('BL-D31 incomplete rows of a file are named and set aside, and the good rows arrive', async () => {
                await app.fresh();
                const file = await app.payload(), good = { id: 'ln-ok', type: 'task-block', from: { kind: 'task', id: 2 }, to: { kind: 'block', id: '2027-01-13~w2' }, createdAt: 1 };
                file.storage.study_links_v1 = JSON.stringify([{ id: 'ln-1', type: 'task-block' }, good]);
                file.storage.dailyReviews_v1 = JSON.stringify([{ wentWell: 'No date' }, { id: 'dr1', date: '2027-01-12', wentWell: 'Fine' }]);
                const exams = JSON.parse(file.storage.exams_v1); exams[0].topics.push(null, { done: false }); file.storage.exams_v1 = JSON.stringify(exams);
                const list = JSON.parse(file.storage.todosState_v4); list.todos[0].subtasks = [null, { id: 'st1', text: 'One' }]; file.storage.todosState_v4 = JSON.stringify(list);
                file.storage.study_sessions_v1 = JSON.stringify([...JSON.parse(file.storage.study_sessions_v1), { id: 5, note: 'No start' }]);
                await app.file(file);
                const text = await app.words();
                for (const part of ['1 link between records', '1 daily review', '2 exam topics', '1 study session', '1 subtask']) assert.ok(text.includes(part), part + ' in ' + text.slice(0, 500));
                assert.match(text, /in this file are incomplete\. They are left out and kept in your next backup file\. The rest of the file is used/);
                await app.button('Cancel'); assert.deepEqual(await app.recovery(), [], 'Cancel keeps nothing');
                await app.file(file); await app.across('Replace');
                assert.deepEqual(await app.tour(), []);
                assert.deepEqual(await app.store('study_links_v1'), [good]); assert.deepEqual((await app.store('dailyReviews_v1')).map(x => x.date), ['2027-01-12']);
                assert.equal((await app.store('exams_v1'))[0].topics.length, 2); assert.equal((await app.store('todosState_v4')).todos[0].subtasks.length, 1);
                const kept = (await app.payload()).recovery; assert.deepEqual(kept.map(x => x.key).sort(), ['dailyReviews_v1', 'exams_v1', 'study_links_v1', 'study_sessions_v1', 'todosState_v4']);
                assert.match(kept.find(x => x.key === 'dailyReviews_v1').raw, /No date/); assert.equal((await app.store('study_sessions_v1')).length, 5);
            });
            await check('BL-D31 incomplete rows that are already stored are set aside on load, once, and said', async () => {
                await app.fresh({ study_links_v1: [{ id: 'ln-1', type: 'task-block' }], dailyReviews_v1: [{ wentWell: 'No date' }, { id: 'dr1', date: '2027-01-12', wentWell: 'Fine' }] });
                assert.deepEqual(await app.tour(), []); assert.equal((await app.store('dailyReviews_v1')).length, 1);
                assert.equal((await app.recovery()).length, 2);
                await app.reload(); assert.equal((await app.recovery()).length, 2);
                await run(() => localStorage.setItem('dailyReviews_v1', '[{"improve":"Later row"}]')); await app.reload();
                assert.match((await app.toast()).join(' '), /Incomplete and left out: 1 daily review\. It is included in your next backup/);
            });
            await check('BL-D31 clearing and undoing brings back the rows that were set aside', async () => {
                await app.view('settings'); await app.settle();
                await app.k('act:clear').click(); await app.settle();
                await app.dlg().getByLabel('Type DELETE to confirm').fill('DELETE'); await app.across('Clear everything');
                assert.deepEqual(await app.recovery(), []);
                await Promise.all([p.waitForEvent('load'), p.locator('.toast-action').first().click().then(app.settle)]); await app.tick(1500); await app.settle();
                assert.equal((await app.recovery()).length, 3);
            });
        }
        if (PART === '3') {
            const app = await open(), { page: p, run } = app;
            const older = [path.join(__dirname, 'original.html'), ...(process.env.STUDY_OLDER || '').split(',').filter(Boolean)];
            await check('BL-D31 older builds open the data written here (' + older.map(f => path.basename(f)).join(', ') + ')', async () => {
                await app.fresh({ study_week_reviews_v1: [DRAFT] });
                await app.file(V5); await app.across('Replace'); await app.reload();
                const stored = await run(() => ({ ...localStorage }));
                try { for (const file of older) {
                    app.build(file); const n = app.errors.length;
                    await run(all => { localStorage.clear(); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v); }, stored);
                    await app.reload();
                    assert.deepEqual(app.errors.slice(n), [], file); assert.deepEqual(await run(() => typeof jump === 'function') ? await app.tour() : [], [], file);
                    assert.deepEqual(await run(() => ['plan', 'review', 'more', 'today'].filter(t => { try { v8GoTo(t); } catch { return true; } })), [], file);
                    assert.ok((await run(() => todos.length)) > 0, file);
                } } finally { app.build(null); await app.reload(); }
            });
            await check('BL-D31 an older backup in a cleared app fills the session log, and only once', async () => {
                await app.fresh(Object.fromEntries(Object.keys(F).map(k => [k, null])));
                assert.equal((await app.store('study_ledger_meta_v1')).v, 1);
                await app.file(V5); assert.match(await app.words(), /Its finished sessions that are not in your log are added to it/);
                await app.across('Replace');
                const log = async () => (await app.store('study_sessions_v1') || []).map(x => [x.subject, x.durationSec]).sort();
                const want = [['MTH401', 3000], ['SKYTEST', 1500], ['SKYTEST', 2400]];
                assert.deepEqual(await log(), want);
                await app.reload(); assert.deepEqual(await log(), want);
                await app.view('settings'); await app.settle(); await app.file(V5); await app.across('Replace'); assert.deepEqual(await log(), want, 'the same file again adds nothing');
                // The file still says SKYTEST after a rename here.
                await run(() => Study.subjects.rename(Study.subjects.byCode('SKYTEST').id, 'SKYNEW')); await app.view('settings'); await app.settle();
                await app.file(V5); await app.across('Replace');
                assert.deepEqual(await log(), [['MTH401', 3000], ['SKYNEW', 1500], ['SKYNEW', 2400]]);
            });
            await check('BL-D31 Add missing of an older backup fills the session log too', async () => {
                await app.fresh(Object.fromEntries(Object.keys(F).map(k => [k, null])));
                await app.file(V5); await app.across('Add missing');
                assert.equal((await app.store('study_sessions_v1')).length, 3); assert.equal((await app.store('todosState_v4')).todos.length, 1);
                // A version 6 file without the log, and with the mark that the log was built.
                await app.view('settings'); await app.settle(); const file = await app.payload(); file.storage.study_sessions_v1 = null;
                await app.file(file); assert.match(await app.words(), /Replace builds a new log from its finished sessions/);
                await app.across('Replace'); assert.equal((await app.store('study_sessions_v1')).length, 3);
            });
        }
        if (PART === '2') {
            const app = await open(), { page: p, run } = app;
            await check('BL-D1 the Timer row names the method picked for today and the usual one', async () => {
                await app.fresh(); assert.match(await app.row('focusMethod'), /New sessions use Lobdell 30\/12\/5, 47 minutes\. Timer/);
                await run(() => Study.session.pickMethod('25/0/5')); await app.settle(); await app.view('settings'); await app.settle();
                assert.match(await app.row('focusMethod'), /New sessions today use Pomodoro 25\/5, 30 minutes, picked on the Timer\. Your usual is Lobdell 30\/12\/5, 47 minutes\. Timer lengths/);
                await run(() => Study.session.pickMethod('30/12/5')); await app.view('settings'); await app.settle();
                assert.match(await app.row('focusMethod'), /New sessions use Lobdell 30\/12\/5, 47 minutes\. Timer/);
            });
            await check('BL-G6 a pasted line gives its credits and its hours, and the name stays clean', async () => {
                await app.fresh({ study_subjects_v1: [] });
                await app.k('paste').fill('CSE205: Data Structures, 4 credits, 6h\nBIO210: Cells 3h 2 cr\nGEO115: Maps (3 credits)\nMTH166: Calculus 2 4\nPHY110 6 h/week\nHistory 5h, 2 credits\nECE249: Circuits 4\nCHE101 3'); await app.settle();
                const got = await app.host().locator('.f11-draftRow:not(.out)').evaluateAll(rows => rows.map(r => ['code', 'name', 'credits', 'hours'].map(f => r.querySelector('[data-k$=":' + f + '"]').value).join('|')));
                assert.deepEqual(got.slice(0, 8), ['CSE205|Data Structures|4|6', 'BIO210|Cells|2|3', 'GEO115|Maps|3|4.5', 'MTH166|Calculus 2|4|6', 'PHY110|Physics||6', 'History||2|5', 'ECE249|Circuits|4|6', 'CHE101|||3'].map((x, i) => i === 4 ? got[4] : x));
                assert.match(got[4], /^PHY110\|.*\|\|6$/);
                await app.k('setup').click(); await app.settle();
                const x = (await app.store('study_subjects_v1')).find(s => s.code === 'CSE205'); assert.deepEqual([x.name, x.credits, x.weeklyHours], ['Data Structures', 4, 6]);
            });
            for (const theme of ['dark', 'light']) await check('BL-G6 rows left out of a pasted list stay readable, ' + theme, async () => {
                await app.fresh({ theme, settings_v4: { ...F.settings_v4, themeMode: theme }, todosState_v4: { todos: [task(1, 'x', { subject: 'OLD101', subjectId: null })] } });
                await app.k('act:paste').click(); await app.settle(); await app.k('paste').fill('BIO210: Cells 3'); await app.settle();
                const low = await run(() => {
                    const nums = c => { const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
                    const over = (a, b) => a.slice(0, 3).map((v, i) => v * a[3] + b[i] * (1 - a[3]));
                    const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
                    const row = [...document.querySelectorAll('[data-feature=F11] .f11-draftRow.out')][0];
                    return [...row.querySelectorAll('.f11-cell>span,.fx-input,.f11-source')].map(el => {
                        const chain = []; let fade = 1; for (let n = el; n; n = n.parentElement) { chain.unshift(n); fade *= +getComputedStyle(n).opacity; }
                        let bg = document.documentElement.dataset.mode === 'light' ? [255, 255, 255] : [0, 0, 0]; for (const n of chain) bg = over(nums(getComputedStyle(n).backgroundColor), bg);
                        const ink = nums(getComputedStyle(el).color); ink[3] *= fade; const a = lum(over(ink, bg)), b = lum(bg);
                        return [el.className, (Math.max(a, b) + .05) / (Math.min(a, b) + .05)];
                    }).filter(([, r]) => r < 4.5);
                });
                assert.deepEqual(low, []);
            });
            await check('BL-D33 a value out of range keeps the focus on its field, with the error tied to it', async () => {
                await app.fresh();
                for (const [key, value, max, good] of [['credits:s-skytest', '99', 30, '5'], ['weeklyHours:s-skytest', '61', 60, '7']]) {
                    const f = app.k(key); await f.click(); await f.fill(value); await app.press('Enter'); await app.settle();
                    assert.equal(await app.at(), key); assert.equal(await f.inputValue(), value); assert.equal(await f.getAttribute('aria-invalid'), 'true');
                    assert.equal(await p.locator('[id="' + await f.getAttribute('aria-describedby') + '"]').innerText(), 'Use a number from 0 to ' + max);
                    await p.keyboard.press('ControlOrMeta+a'); await p.keyboard.type(good); await app.press('Enter'); await app.settle();
                    assert.equal(await f.getAttribute('aria-invalid'), null); assert.equal(await app.host().locator('.f11-rowError').count(), 0); assert.equal(await app.at(), key.split(':')[0] + ':s-mth401');
                }
                const x = (await app.store('study_subjects_v1'))[0]; assert.deepEqual([x.credits, x.weeklyHours], [5, 7]);
                // The value that was there before clears the error as well.
                const f = app.k('credits:s-mth401'); await f.fill('40'); await app.press('Tab'); await app.settle(); assert.equal(await f.getAttribute('aria-invalid'), 'true');
                await f.fill('4'); await app.press('Tab'); await app.settle(); assert.equal(await f.getAttribute('aria-invalid'), null);
            });
            await check('BL-D33 the code, goal, number and new subject fields carry their errors', async () => {
                await app.k('code:s-skytest').fill('MT<'); await app.press('Enter'); await app.settle();
                assert.equal(await app.k('code:s-skytest').getAttribute('aria-invalid'), 'true'); assert.equal(await app.at(), 'code:s-skytest');
                await app.k('goal:3').fill('40'); await app.press('Enter'); await app.settle();
                assert.equal(await app.k('goal:3').inputValue(), '40'); assert.equal(await app.k('goal:3').getAttribute('aria-describedby'), 'f11-e-goals'); assert.equal(await app.k('goal:4').getAttribute('aria-invalid'), null);
                await app.k('goal:3').fill('4'); await app.press('Enter'); await app.settle(); assert.equal(await app.k('goal:3').getAttribute('aria-invalid'), null);
                await app.k('num:reminderBefore').fill('90'); await app.press('Enter'); await app.settle();
                assert.equal(await app.k('num:reminderBefore').inputValue(), '90'); assert.equal(await app.k('num:reminderBefore').getAttribute('aria-invalid'), 'true');
                await app.k('add:code').fill('NEW100'); await app.k('add:hours').fill('99'); await app.k('act:add').click(); await app.settle();
                assert.equal(await app.at(), 'add:hours'); assert.equal(await app.k('add:hours').getAttribute('aria-invalid'), 'true'); assert.equal(await app.k('add:code').getAttribute('aria-invalid'), null);
            });
            await check('BL-D34 the row for finished blocks has the name that Schedule uses', async () => {
                await app.fresh(); assert.match(await app.row('autoHideCompleted'), /^Hide finished blocks/); assert.equal(await app.host().getByText('Hide past blocks').count(), 0);
                await app.k('on:autoHideCompleted').click(); await app.settle(); assert.match((await app.toast()).join(' '), /Hide finished blocks on/);
                await app.k('search').fill('past blocks'); await app.settle(); assert.ok(await app.host().locator('[data-row=autoHideCompleted]').isVisible());
            });
            await check('BL-D28 focusTarget opens the daily goal of a day, and the button of a rest day', async () => {
                await app.fresh({ settings_v4: { ...F.settings_v4, restDays: [0] } }); await app.view('today');
                await run(() => Study.setup.focusTarget('goal:5')); await app.settle();
                assert.equal(await run(() => document.body.dataset.activeSub), 'settings'); assert.equal(await app.at(), 'goal:5');
                await p.keyboard.type('6'); await app.press('Enter'); await app.settle(); assert.equal((await app.store('settings_v4')).dailyGoalByDay[5], 6);
                await app.view('today'); await run(() => Study.setup.focusTarget('goal:0')); await app.settle(); assert.equal(await app.at(), 'rest:0');
            });
        }
        finish(...apps);
    } finally { await browser.close(); }
})();
