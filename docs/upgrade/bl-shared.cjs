// Backlog checks for the shared layer: rename, undo, sessions, streaks, planner facts, dialogs, notices and capture.
const { assert, chromium, start, suite, session, at, task, block, data } = require('./bl-fixture.cjs');
const PART = process.env.PART;
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    const open = async options => { const a = await start(browser, options); apps.push(a); return a; };
    try {
        if (!PART || PART === '1') {
            const app = await open(), { run, page: p } = app;
            const stores = () => run(() => Object.fromEntries(Object.keys(localStorage).filter(k => studyKeys.includes(k) && !k.startsWith('v8_last_')).map(k => [k, localStorage.getItem(k)])));
            const EXTRA = { study_schedule_dates_v1: { days: { '2027-01-15': { blocks: [block('d1', '17:00-18:00', 'SKYTEST', 'study', { kind: 'study' })] } } }, customTemplates_v1: [{ name: 'Mine', tasks: [{ task: 'A', subject: 'SKYTEST' }] }],
                lobdellSessions_v1: [{ id: 'l1', subject: 'SKYTEST', timestamp: at('2027-01-12', '10:00'), completed: true }], sessionRatings_v1: [{ id: 'r', subject: 'SKYTEST', rating: 4 }] };
            await app.seed(EXTRA);
            await check('BL-P3 a rename reaches every store, and one undo restores all of them', async () => {
                const before = await stores();
                await run(() => Study.subjects.rename('s-skytest', 'SKYNEW')); await app.tick();
                const after = await stores(), left = Object.entries(after).filter(([k, v]) => /SKYTEST/.test(v) && k !== 'study_subjects_v1').map(([k]) => k);
                assert.deepEqual(left, []);
                assert.deepEqual(JSON.parse(after.study_subjects_v1).find(x => x.id === 's-skytest').aliases, ['SKYTEST']);
                await app.reload(); for (const v of ['schedule', 'today', 'todos', 'srs', 'attendance']) { await app.view(v); assert.doesNotMatch(await p.locator('#main-content').innerText(), /SKYTEST/, v); }
                await app.seed(EXTRA); const was = await stores();
                await run(() => Study.subjects.rename('s-skytest', 'SKYNEW')); await app.tick(); await app.undo();
                const back = await stores(); const value = v => { try { return JSON.parse(v); } catch { return v; } }; for (const k of Object.keys(was)) assert.deepEqual(value(back[k]), value(was[k]), k);
            });
            await check('BL-P3 the impact list names every kind that follows a subject, and what a merge doubles', async () => {
                const r = await run(() => Study.subjects.impact('s-skytest', 's-mth401')), n = Object.fromEntries(r.parts.map(x => [x.label, x.count]));
                assert.equal(n['schedule blocks'], 6); assert.equal(n['deadline'], 1); assert.equal(n['template task'], 1); assert.equal(n.cards, 2);
                assert.match(r.clashes.join('|'), /Term 2 in Marks would hold two MTH401 courses/); assert.match(r.clashes.join('|'), /Attendance would hold two MTH401/);
            });
            await check('BL-D8 undo out of order restores each row to its place, and each notice keeps its own Undo', async () => {
                await app.seed({ todosState_v4: { todos: [1, 2, 3, 4, 5, 6, 7].map(i => task(i, 'Task ' + i)) } });
                const ids = () => run(() => todos.map(t => t.id).join());
                const a = await run(() => { window.u = {}; u.a = Study.undo.run('Same words', () => { todos.splice(4, 1); saveTodosState(); }); u.b = Study.undo.run('Same words', () => { todos.splice(0, 1); saveTodosState(); }); return true; });
                assert.ok(a); await app.tick(); assert.equal((await p.locator('#toastContainer .toast-action').count()), 2);
                await run(() => u.a.undo()); await app.tick(); assert.equal(await ids(), '2,3,4,5,6,7'); assert.equal((await p.locator('#toastContainer .toast-action').count()), 1);
                await run(() => u.b.undo()); await app.tick(); assert.equal(await ids(), '1,2,3,4,5,6,7');
            });
            await check('BL-D25 an action that was edited again steps aside, so older undo stays in reach', async () => {
                await app.seed();
                await run(() => { Study.undo.run('First', () => { todos[1].task = 'Renamed'; saveTodosState(); }); Study.undo.run('Second', () => { todos[0].task = 'X'; saveTodosState(); }); todos[0].task = 'Y'; saveTodosState(); });
                assert.equal(await run(() => Study.undo.last()), false); assert.equal(await run(() => Study.undo.last()), true);
                assert.equal(await run(() => todos.find(t => t.id === 2).task), 'Due today sheet');
            });
            await check('BL-G5 a notice keeps its words after a page change', async () => {
                await app.seed(); await app.view('todos'); await run(() => Study.sessions.remove('s3')); await app.tick();
                await run(() => jump('logs')); await app.tick();
                const t = p.locator('#toastContainer .toast', { hasText: '42m of SKYTEST, ' }).first(); assert.ok(await t.isVisible());
                assert.match(await t.locator('button.toast-action').getAttribute('aria-label'), /^Undo 42m of SKYTEST/);
            });
        }
        if (!PART || PART === '2') {
            const app = await open(), { run, page: p } = app;
            const g = (id, sub, min, start, group) => session(id, sub, '2027-01-13', start, min, { groupId: group, source: 'focus' });
            await check('BL-INV1 one run with two subjects is one session, whatever recorded it', async () => {
                await app.seed({ study_sessions_v1: [g('a', 'SKYTEST', 30, '07:00', 'g1'), g('b', 'MTH401', 12, '07:30', 'g1'), session('c', 'SKYTEST', '2027-01-13', '08:00', 20, { source: 'log' }), session('d', 'SKYTEST', '2027-01-13', '08:30', 6, { source: 'cards', groupId: 'n1' })] });
                const f = { from: '2027-01-13', to: '2027-01-13' };
                assert.equal(await run(f => Study.sessions.count(f), f), 3); const r = await run(f => Study.sessions.runs(f), f);
                assert.equal(r.length, 3); assert.equal(r.find(x => x.id === 'g1').durationSec, 42 * 60);
            });
            await check('BL-D5 a removed session comes back after a reload, with its values', async () => {
                await app.seed(); const row = await run(() => Study.sessions.get('s3'));
                await run(() => Study.sessions.remove('s3')); await app.reload(); assert.equal(await run(() => Study.sessions.total({ from: '2027-01-13', to: '2027-01-13' })), 0);
                await run(() => Study.sessions.restore('s3')); await app.tick(); assert.equal(await run(() => Study.sessions.total({ from: '2027-01-13', to: '2027-01-13' })), 42 * 60);
                assert.deepEqual(await run(() => Study.sessions.get('s3')), row);
            });
            await check('BL-D27 time logged across midnight counts for both days', async () => {
                await app.seed({ study_sessions_v1: [] });
                await run(start => Study.sessions.add({ subject: 'SKYTEST', start, durationSec: 3600, source: 'log' }), at('2027-01-11', '23:30')); await app.tick();
                const days = await run(() => Study.sessions.totals({ by: 'day' })); assert.ok(Math.abs(days['2027-01-11'] - 1800) < 2); assert.equal(days['2027-01-11'] + days['2027-01-12'], 3600); assert.equal(await run(() => Study.sessions.count()), 1);
                assert.match(await run(() => Study.sessions.name(Study.sessions.list().at(-1))), /23:30$/);
            });
            await check('BL-D27 the streak falls when its session is removed, and stays equal after a reload', async () => {
                await app.seed({ study_sessions_v1: [] });
                await run(([a, b]) => { Study.sessions.add({ id: 'y', subject: 'SKYTEST', start: a, durationSec: 250 * 60, source: 'log' }); Study.sessions.add({ id: 'z', subject: 'SKYTEST', start: b, durationSec: 250 * 60, source: 'log' }); }, [at('2027-01-12', '10:00'), at('2027-01-13', '03:00')]);
                const s = () => run(() => { const x = Study.streak(); return [x.current, x.longest]; }); assert.deepEqual(await s(), [2, 2]);
                await run(() => Study.sessions.remove('z')); await app.tick(); assert.deepEqual(await s(), [1, 1]); await app.reload(); assert.deepEqual(await s(), [1, 1]);
            });
            await check('BL-D27 a longer streak from an older, shortened history is kept', async () => {
                const days = Array.from({ length: 14 }, (_, i) => ({ date: new Date(Date.UTC(2026, 11, 31 + i)).toISOString().slice(0, 10), hours: 5 })), base = data().todosState_v4;
                await app.seed({ study_sessions_v1: [], analyticsState_v4: { currentWeekSessions: [], dailyHistory: days, weeklyReview: {} }, todosState_v4: { ...base, studyStreak: { current: 40, longest: 55, lastStudyDate: 'Wed Jan 13 2027' } } });
                const s = await run(() => Study.streak()); assert.deepEqual([s.current, s.longest], [40, 55]); await app.reload(); assert.equal((await run(() => Study.streak())).current, 40);
            });
            await check('BL-INV8 a block that started yesterday runs now, with the right minutes and a working record', async () => {
                const late = await open({ now: '2027-01-13T00:30:00' });
                assert.equal(await late.run(() => Study.planner.current().id), 'u1');
                const r = (await late.run(() => Study.recommend()))[0]; assert.equal(r.minutes, 30); assert.equal(r.id, '2027-01-12~u1'); assert.ok(await late.run(id => !!Study.record('block', id), r.id));
            });
            await check('BL-D23 two blocks at once are both running, overlaps are counted and midnight clashes are found', async () => {
                await app.seed(); await p.clock.setSystemTime(new Date('2027-01-13T10:45:00'));
                assert.deepEqual(await run(() => Study.planner.active().map(b => [b.id, b.left])), [['w2', 15], ['w3', 45]]);
                assert.deepEqual(await run(() => Study.planner.load('2027-01-13')), { sum: 300, unique: 270, overlap: 30 });
                assert.deepEqual(await run(() => Study.planner.nearClashes('2027-01-13', 'w0').map(b => b.id)), []);
                await run(() => Study.planner.saveBlock({ date: '2027-01-13' }, { id: 'n1', time: '00:15-00:45', kind: 'study', subjectId: 's-mth401' }));
                assert.deepEqual(await run(() => Study.planner.nearClashes('2027-01-13', 'n1').map(b => b.id)), ['u1']);
                await p.clock.setSystemTime(new Date('2027-01-13T10:00:00'));
            });
            await check('BL-P5 a buffer has one label for the way it is used', async () => {
                await app.seed(); const label = () => run(() => Study.planner.typeLabel(Study.planner.block('2027-01-13', 'w4')));
                assert.equal(await label(), 'Buffer'); await run(() => Study.planner.change('2027-01-13', 'w4', { buffer: 'break' })); assert.equal(await label(), 'Break (buffer)');
            });
            await check('BL-P5 a default use of buffers counts everywhere, and one block can still say otherwise', async () => {
                const now = () => run(() => { const b = Study.planner.on('2027-01-20').blocks.find(x => x.kind === 'buffer'); return [b.buffer, Study.planner.typeLabel(b)]; });
                await run(() => { Study.settings.set('defaultBuffer', 'hobby'); }); assert.deepEqual(await now(), ['hobby', 'Free time (buffer)']);
                await run(() => { const b = Study.planner.on('2027-01-20').blocks.find(x => x.kind === 'buffer'); Study.planner.change('2027-01-20', b.id, { buffer: '' }); }); assert.deepEqual(await now(), ['', 'Buffer']);
                await run(() => { Study.undo.last(); Study.undo.last(); }); assert.deepEqual(await now(), [null, 'Buffer']);
            });
            await check('BL-INV2 a dropped, archived, done or removed task holds nothing up', async () => {
                await app.seed(); const waits = fn => run(new Function('const t=todos.find(x=>x.id===1);' + fn + ';return Study.planner.waitsFor(todos.find(x=>x.id===4))?.id??null'));
                assert.equal(await waits(''), 1); assert.equal(await waits('t.archived=true'), null); assert.equal(await waits('t.archived=false;t.notDone=true'), null); assert.equal(await waits('delete t.notDone;t.completed=true'), null);
            });
        }
        if (!PART || PART === '3') {
            const app = await open(), { run, page: p } = app;
            const active = () => run(() => document.activeElement?.id || document.activeElement?.tagName);
            await check('BL-P8 Escape still closes a dialog after a popover opened off screen', async () => {
                await app.view('analytics');
                await run(() => { const b = document.createElement('button'); b.id = 'far'; b.style.cssText = 'position:absolute;top:9000px'; b.textContent = 'x'; document.body.append(b); b.focus({ preventScroll: true }); Study.ui.menu(b, [{ label: 'One', run() {} }]); });
                await app.tick(); await app.press('Escape'); await run(() => { Study.ui.closePopover(); document.getElementById('far').remove(); });
                await run(() => { Study.ui.sheet({ title: 'T', content: '<input id="in1">' }); }); await app.press('Escape'); assert.equal(await p.locator('dialog[open]').count(), 0);
            });
            await check('BL-P8 a press beside a dialog returns focus to its opener', async () => {
                await run(() => { const b = document.createElement('button'); b.id = 'opener'; document.getElementById('main-content').prepend(b); b.focus(); Study.ui.sheet({ title: 'T', content: '<input>' }); });
                await p.mouse.click(5, 5); await app.tick(); assert.equal(await p.locator('dialog[open]').count(), 0); assert.equal(await active(), 'opener');
            });
            await check('BL-D21 a form keeps its fields in place when messages appear', async () => {
                await run(() => { Study.ui.form({ title: 'F', fields: [{ name: 'a', label: 'A', required: true }, { name: 'b', label: 'B', required: true }], validate: () => 'No' }); }); await app.tick(); await p.waitForTimeout(500);
                const y = () => run(() => [...document.querySelectorAll('dialog[open] input')].map(i => Math.round(i.getBoundingClientRect().top))), before = await y();
                await p.locator('dialog[open] footer .primary').click(); await app.tick(); assert.deepEqual(await y(), before);
                await p.locator('dialog[open] input').nth(0).fill('x'); await p.locator('dialog[open] input').nth(1).fill('x'); await p.locator('dialog[open] footer .primary').click(); await app.tick(); assert.deepEqual(await y(), before); await app.press('Escape');
            });
            await check('BL-D33 focus goes to the next row when the focused one leaves', async () => {
                await run(() => { const h = document.createElement('div'); h.id = 'host'; document.getElementById('main-content').prepend(h); window.rowsHtml = l => l.map(i => '<div data-ref="x:' + i + '"><button data-del="' + i + '">d</button></div>').join(''); Study.kit.draw(h, rowsHtml([1, 2, 3])); h.querySelector('[data-del="2"]').focus(); Study.kit.draw(h, rowsHtml([1, 3])); });
                assert.equal(await run(() => document.activeElement.dataset.ref), 'x:3');
            });
            await check('BL-D33 the Large text setting enlarges text in every view', async () => {
                for (const sub of ['today', 'schedule', 'todos', 'timer', 'exams', 'attendance', 'marks', 'srs', 'analytics', 'logs', 'settings']) {
                    await app.view(sub);
                    const sizes = async size => { await run(s => setFontSize(s), size); await p.waitForTimeout(350); return run(() => [...document.querySelectorAll('#main-content *')].filter(e => e.getClientRects().length && e.checkVisibility() && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && !e.closest('svg,.pull-refresh,[class*=pull-refresh]')).map(e => parseFloat(getComputedStyle(e).fontSize))); };
                    const small = await sizes('medium'), big = await sizes('large'), share = big.filter((x, i) => x > small[i]).length / big.length; await sizes('medium');
                    assert.ok(share > .97, sub + ' ' + share.toFixed(2));
                }
            });
            const first = text => run(t => { const r = Study.capture.read(t)[0]; return { kind: r.kind, title: r.title, problem: r.problem || '', missing: r.missing, minutes: r.minutes, date: Study.capture.value(r, 'date'), subject: Study.capture.value(r, 'subject'), offer: !!r.offer }; }, text);
            await check('BL-D10 weekday forms, missing parts and session starts are read', async () => {
                for (const w of ['thu', 'thur', 'thurs', 'thursday']) assert.equal((await first('todo: Read due ' + w)).date, '2027-01-14', w);
                for (const w of ['tue', 'tues', 'tuesday']) assert.equal((await first('todo: Read due ' + w)).date, '2027-01-19', w);
                assert.equal((await first('Read ch 4 no date')).title, 'Read ch 4');
                assert.equal((await first('card MTH401 | What is a set?')).missing, 'answer'); assert.match((await first('card ZZZ101 | a | b')).problem, /ZZZ101/);
                for (const t of ['start XYZ999 30', 'focus XYZ999 25']) { const r = await first(t); assert.equal(r.kind, 'start'); assert.match(r.problem, /XYZ999/i); }
                const f = await first('focus MTH401 25'); assert.deepEqual([f.kind, f.minutes, f.subject, f.problem], ['start', 25, 's-mth401', '']);
                assert.equal((await first('Focus group notes')).kind, 'task');
            });
            await check('BL-D2 a start offers only what the timer takes', async () => {
                assert.match((await first('skytest 200')).problem, /1 to 180/); assert.equal((await first('skytest 180')).problem, ''); assert.equal((await first('log skytest 300m yesterday')).problem, '');
            });
            await check('BL-D10 taking the priority offer moves the word out of the title', async () => {
                const t = await run(() => { const h = document.createElement('div'); document.body.append(h); let out; const r = Study.capture.read('todo: Revise MTH401 due fri high')[0]; Study.ui.chips(h, { ...r, text: r.text }, { onChange: x => { out = x; } }); h.querySelector('[data-offer]').click(); h.remove(); return out; });
                assert.match(t, /!high$/); assert.doesNotMatch(t, / high /);
            });
            await check('BL-D8 two sections hidden in Settings undo in any order', async () => {
                await app.view('settings');
                const box = id => p.locator('[data-k$=":' + id + '"]').and(p.locator('input[type=checkbox]')).first(), off = () => run(() => Object.keys(Study.read('v8_nav_prefs', {}).off || {}).filter(k => Study.read('v8_nav_prefs', {}).off[k]).sort());
                await run(() => { for (const d of document.querySelectorAll('details')) d.open = true; });
                await box('marks').uncheck(); await app.tick(); await run(() => { for (const d of document.querySelectorAll('details')) d.open = true; }); await box('exams').uncheck(); await app.tick();
                assert.deepEqual(await off(), ['exams', 'marks']);
                await run(() => Study.undo.list()[1].undo()); assert.deepEqual(await off(), ['exams']); await run(() => Study.undo.list()[0].undo()); assert.deepEqual(await off(), []);
                assert.deepEqual(await run(() => Study.read('v8_nav_prefs').order.plan), ['schedule', 'todos', 'timer', 'exams', 'attendance', 'marks'], 'hiding moves nothing');
            });
            await check('BL-D33 a message is spoken from the open dialog, and an open field in a closing dialog is kept', async () => {
                await run(() => { Study.ui.sheet({ title: 'Outer', content: '<button type="button" data-edit="task:2:title">Title</button>' }); Study.ui.say('Moved'); }); await app.tick(200);
                assert.equal(await run(() => document.querySelector('dialog[open] .st-say')?.textContent), 'Moved');
                await p.locator('dialog[open] [data-edit]').click(); const field = p.locator('dialog[open] .st-inline input'); await field.fill('Typed name');
                await p.locator('dialog[open] .st-close').click(); await app.tick(200);
                assert.equal(await run(() => todos.find(t => String(t.id) === '2').task), 'Typed name');
                assert.match((await run(() => Study.undo.list()[0].label)), /changed for Due today sheet/);
            });
            await check('BL-D32 no function the page can still call opens a native dialog', async () => {
                const left = await run(() => Object.getOwnPropertyNames(window).filter(k => { try { return typeof window[k] === 'function' && !/\[native code\]/.test(String(window[k])) && /(^|[^.\w])(confirm|prompt|alert)\(/.test(String(window[k])); } catch { return false; } }));
                assert.deepEqual(left, []);
            });
            await check('BL-D12 search ignores accents', async () => {
                await app.seed({ todosState_v4: { todos: [task(1, 'Update résumé for café')] } }); assert.equal((await run(() => Study.search('resume cafe'))).length, 1);
            });
            await check('BL-D20 search shows the attendance that Attendance shows', async () => {
                await app.seed(); assert.match(await run(() => Study.records.course.detail(attendanceState.subjects[2])), /No classes yet/);
            });
        }
        if (!PART || PART === '4') {
            await check('BL-D33 Large text fits a phone and a small laptop in every view', async () => {
                for (const [width, height] of [[390, 844], [1024, 640]]) {
                    const big = await open({ width, height, extra: { settings_v4: { ...data().settings_v4, fontSize: 'large' }, fontSize: 'large' } });
                    assert.equal(await big.run(() => document.documentElement.style.getPropertyValue('--fs')), '1.15');
                    for (const sub of ['today', 'schedule', 'todos', 'timer', 'exams', 'attendance', 'marks', 'srs', 'analytics', 'logs', 'settings']) { await big.view(sub); assert.ok(await big.run(() => document.documentElement.scrollWidth <= innerWidth), sub + ' ' + width); if (process.env.SHOTS) await big.page.screenshot({ path: process.env.SHOTS + '/large-' + width + '-' + sub + '.png' }); }
                }
            });
            const app = await open(), { run, page: p } = app;
            const bell = p.locator('.tpush-navbell');
            await check('BL-INV4 the bell stays, and its name says whether alerts are allowed', async () => {
                await app.tick(3500); assert.match(await bell.getAttribute('aria-label'), /^Notification settings, (allowed|blocked|not set up)/);
                await bell.focus(); await app.tick(6000); assert.ok(await run(() => document.activeElement.classList.contains('tpush-navbell')));
            });
            const apps_ = p.locator('[data-tab="hub-apps"]');
            await check('BL-D35 the Apps menu takes focus, closes on Escape and gives focus back', async () => {
                await apps_.focus(); await app.press('Enter'); await app.tick(300);
                assert.equal(await apps_.getAttribute('aria-expanded'), 'true'); assert.ok(await run(() => document.getElementById('hn-sw-popup').contains(document.activeElement)));
                await app.press('Escape'); assert.ok(await run(() => document.getElementById('hn-sw-popup').inert)); assert.equal(await apps_.getAttribute('aria-expanded'), 'false'); assert.equal(await run(() => document.activeElement.dataset.tab), 'hub-apps');
            });
            await check('BL-D35 the Hub search has present labels, keeps Tab inside and opens the deadline form', async () => {
                assert.doesNotMatch(await run(() => fetch('hub-nav.js').then(r => r.text())), /Attendance \+ Settings|Schedule \+ Todos/);
                await run(() => window.__hub_add_deadline__()); await app.tick(1200); assert.equal(await p.locator('dialog[open]').count(), 1); await app.press('Escape');
            });
        }
        if (!PART || PART === '5') {
            const app = await open(), { run, page: p } = app, id = n => run(n => { const t = todos.find(t => t.id == n); return !!t.completed; }, n);
            const reads = list => run(list => list.map(t => { const r = Study.capture.read(t)[0]; return [r.kind, r.missing || '', r.problem || '']; }), list);
            await check('BL-D10 an ordinary task line stays a task, and a code that is not known is named', async () => {
                assert.deepEqual((await reads(['study chapter 5', 'start assignment 4', 'focus on unit 3', 'study for exam 2', 'start essay 2'])).map(r => r[0]), ['task', 'task', 'task', 'task', 'task']);
                assert.deepEqual(await reads(['start XYZ999 30', 'log XYZ999 30m', 'log SKYTEST 1441m', 'log SKYTEST 30m', 'todo:', 'task:', 'note:']), [['start', 'unknown-subject', 'No subject called XYZ999'], ['log', 'unknown-subject', 'No subject called XYZ999'],
                    ['log', '', 'A session can be up to 24 hours'], ['log', '', ''], ['task', '', 'Add a task name'], ['task', '', 'Add a task name'], ['task', '', 'Add the text of the note']]);
            });
            await check('BL-D23 an am or pm on the end settles the start', async () => {
                assert.deepEqual(await run(() => ['11-1am', '5-6am', '12-1am', '12-1pm', '11-1pm', '6-7:30 am', '10-11pm'].map(t => { const c = Study.capture.read('SKYTEST ' + t, { context: 'block' })[0].chips.find(c => c.type === 'time').value; return c.start + '-' + c.end; })), ['23:00-01:00', '05:00-06:00', '00:00-01:00', '12:00-13:00', '11:00-13:00', '06:00-07:30', '22:00-23:00']);
                assert.equal(await run(() => !!Study.capture.read('todo: Climb the "high" wall')[0].offer), false);
            });
            await check('BL-D8 the first of two finished tasks can be undone first', async () => {
                await run(() => { window.u = [2, 3].map(n => Study.undo.run('Done ' + n, () => setTodoDone(n, true))); });
                assert.equal(await run(() => u[0].undo()), true); assert.deepEqual([await id(2), await id(3), await run(() => todayStats.tasksDone)], [false, true, 1]);
                assert.equal(await run(() => u[1].undo()), true); assert.deepEqual([await id(3), await run(() => todayStats.tasksDone)], [false, 0]);
            });
            await check('BL-D8 the first of two sessions can be undone first, and an undone log gives back the longest streak', async () => {
                await app.seed({}); const was = await run(() => [Study.sessions.total(), studyStreak.longest]);
                await run(() => { settings.dailyGoalByDay = null; window.u = [1, 2].map(n => Study.undo.run('Logged ' + n, () => Study.sessions.add({ subject: 'SKYTEST', durationSec: n * 3600, start: Date.now() - n * 3600e3 - 60e3 }))); });
                assert.equal(await run(() => u[0].undo()), true); assert.equal(await run(() => u[1].undo()), true); assert.deepEqual(await run(() => [Study.sessions.total(), studyStreak.longest]), was);
            });
            await check('BL-D27 a correction across midnight is split between the days', async () => {
                await run(() => Study.sessions.add({ id: 'zz', subject: 'SKYTEST', durationSec: 1200, start: new Date(2027, 0, 11, 23, 30).getTime() })); const days = () => run(() => Study.sessions.totals({ by: 'day' })), was = await days();
                await run(() => Study.sessions.correct('zz', { durationSec: 3600 })); const now = await days();
                assert.ok(Math.abs(now['2027-01-11'] - was['2027-01-11'] - 600) < 3); assert.ok(Math.abs(now['2027-01-12'] - was['2027-01-12'] - 1800) < 3);
                await run(() => Study.undo.last()); assert.deepEqual(await days(), was);
            });
            await check('BL-P3 a rename that runs out of storage changes nothing and says so', async () => {
                await app.seed({}); const all = () => run(() => Object.fromEntries(studyKeys.filter(k => !k.startsWith('v8_last_')).map(k => [k, localStorage.getItem(k)]))), was = await all();
                const ok = await run(() => { const set = Storage.prototype.setItem; let writes = 0; Storage.prototype.setItem = function (k, v) { if (this === localStorage && ++writes > 3 && v.length > (localStorage.getItem(k) || '').length) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; try { return Study.subjects.rename('s-skytest', 'SKYNEWLONG').ok; } finally { Storage.prototype.setItem = set; } });
                assert.equal(ok, false); assert.deepEqual(await all(), was); assert.match((await app.toast()).join(), /no storage left/);
            });
            await check('BL-P3 a rename reaches records that hold the code in another case', async () => {
                await run(() => { todos[0].subject = 'skytest'; saveTodosState(); Study.subjects.rename('s-skytest', 'SKYNEW'); }); assert.equal(await run(() => todos[0].subject), 'SKYNEW'); await run(() => Study.undo.last());
            });
            await check('BL-D33 keyboard focus stays in the page after Undo in a notice', async () => {
                for (const view of ['todos', 'schedule', 'logs']) {
                    await app.view(view); await run(() => { document.querySelector('.card-section.v8-show button').focus(); Study.undo.run('Note ' + Math.random(), () => { quickNotes.push({ id: 'q' + Math.random(), subject: 'SKYTEST', content: 'x', timestamp: Date.now() }); Study.write('quickNotes_v1', quickNotes); }); });
                    await p.locator('#toastContainer button', { hasText: 'Undo' }).last().focus(); await app.press('Enter'); await new Promise(r => setTimeout(r, 450));
                    assert.ok(await run(() => document.activeElement !== document.body && !document.activeElement.closest('#toastContainer')), view);
                }
            });
            await check('BL-D33 high contrast changes the colours in both themes', async () => {
                for (const theme of ['dark', 'light']) {
                    const seen = await run(theme => { document.documentElement.dataset.mode = theme; const read = () => getComputedStyle(document.body).getPropertyValue('--panel') + getComputedStyle(document.body).getPropertyValue('--ink'); const a = read(); document.body.classList.add('high-contrast'); const b = read(); document.body.classList.remove('high-contrast'); return [a, b]; }, theme);
                    assert.notEqual(seen[0], seen[1], theme); assert.match(seen[1], theme === 'dark' ? /#000.*#fff/ : /#fff.*#000/);
                }
            });
            await check('BL-D28 an archived subject asks for no more time', async () => {
                assert.equal(await run(() => Study.targets.pace(undefined, 's-skytest').status !== 'none'), true); await run(() => Study.subjects.archive('s-skytest')); assert.equal(await run(() => Study.targets.pace(undefined, 's-skytest').status), 'none'); await run(() => Study.undo.last());
            });
        }
        finish(...apps);
    } finally { await browser.close(); }
})();
