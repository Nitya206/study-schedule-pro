// Checks for navigation, search and capture. The clock is fixed at Wednesday 13 January 2027, 10:00.
// PART=1..5 runs one part. SHOTS=<folder> saves screenshots. Checks that need another feature are skipped without it.
const assert = require('node:assert/strict');
const { open, chromium, url } = require('./walk.cjs');
const shots = process.env.SHOTS, part = process.env.PART;
const RECENT = 'study_recent_v1', LEDGER = 'study_sessions_v1', LIVE = 'study_live_session_v1';
const fixture = {
    study_subjects_v1:[{id:'s-cse205',code:'CSE205',name:'Data Structures',weeklyHours:7},{id:'s-mth166',code:'MTH166',name:'Differential Equations',weeklyHours:5},{id:'s-phy110',code:'PHY110',name:'Engineering Physics',weeklyHours:3}],
    settings_v4:{dailyGoal:4,dailyGoalByDay:{0:4,1:4,2:4,3:4,4:4,5:4,6:4},planning:{start:'08:00',end:'22:00'}},
    todosState_v4:{todos:[{id:11,task:'Trees problem set',subject:'CSE205',subjectId:'s-cse205',completed:false,priority:'High',createdAt:'2027-01-10T08:00:00Z',dueDate:'2027-01-15',estimatedMinutes:40,accumulatedSeconds:0},{id:12,task:'Lab file',subject:'PHY110',subjectId:'s-phy110',completed:false,priority:'Medium',createdAt:'2027-01-10T08:00:00Z',accumulatedSeconds:0}]},
    exams_v1:[{id:21,subject:'CSE205',name:'MTE',date:'2027-02-01',topics:[{id:'t1',name:'Heaps',done:false}]}],
    quickNotes_v1:[{id:31,text:'Ask about lab groups',subject:'PHY110',createdAt:'2027-01-12T08:00:00Z'}],
    scheduleState_v4:{currentDay:'wednesday',slotsByDay:{wednesday:[{id:'w1',time:'09:00-10:00',activity:'CSE205',type:'class'},{id:'w2',time:'11:00-12:00',activity:'PHY110',type:'class',classType:'L'},{id:'w3',time:'14:00-15:00',activity:'MTH166',type:'study'}],thursday:[{id:'t1',time:'09:00-10:00',activity:'MTH166',type:'class'}]}},
    attendanceState_v1:{subjects:[{id:1,name:'CSE205',currentTotal:20,currentPresent:16,present:16,total:20,goal:75,history:[]},{id:2,name:'PHY110',currentTotal:12,currentPresent:8,present:8,total:12,goal:75,history:[]}],timetable:{},dayLog:{},makeups:{}},
    studypro_v7_srs:{CSE205:{c1:{id:'c1',front:'Big O of heap insert',back:'O(log n)',s:0,d:0,ef:2.5,interval:0,reps:0,lapses:0,due:Date.parse('2027-01-13T00:00:00'),createdAt:1}}},
    studypro_v7_deadlines:[{id:'d1',label:'Physics assignment',subject:'PHY110',date:'2027-01-20'}],
    marksState_v1:{semesters:[{id:'sem3',name:'Semester 3',subjects:[{id:'m1',name:'CSE205',credits:4,components:[{id:'k1',name:'CA1',max:30,weight:10,obtained:22}]}]}]},
    study_sessions_v1:[{id:'x1',subject:'CSE205',subjectId:'s-cse205',start:Date.parse('2027-01-12T17:00:00'),durationSec:2700,source:'timer'}]
};

const names = ['today', 'schedule', 'todos', 'timer', 'exams', 'attendance', 'marks', 'srs', 'analytics', 'logs', 'settings'];
async function setup(browser, width = 1440, theme = 'dark') {
    const page = await open(browser, width, theme), errors = [], results = [], label = width + '-' + theme;
    page.setDefaultTimeout(4000); page.setDefaultNavigationTimeout(30000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => { errors.push('native dialog ' + d.message()); d.dismiss(); });
    await page.clock.install({ time: new Date('2027-01-13T10:00:00') });
    const run = (fn, arg) => page.evaluate(fn, arg);
    const t = {
        page, run, errors, results, label,
        settle: (ms = 400) => page.clock.runFor(ms),
        reload: async () => { await page.reload(); await page.clock.runFor(1500); },
        seed: async (extra = {}) => {
            await run(() => { window.onpagehide = null; localStorage.clear(); sessionStorage.clear(); });
            await page.goto(url);
            await run(all => { localStorage.clear(); sessionStorage.clear(); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, { ...fixture, theme, ...extra });
            await t.reload();
        },
        find: async text => { await run(q => Study.finder.open(q), text ?? ''); await t.settle(200); },
        rows: (text, kind) => run(([a, b]) => Study.finder.rows(a, b), [text, kind]),
        first: async text => (await t.rows(text))[0],
        sub: () => run(() => document.body.dataset.activeSub),
        store: key => run(k => JSON.parse(localStorage.getItem(k) || 'null'), key),
        press: async key => { await page.keyboard.press(key); await t.settle(200); },
        hash: async h => { await run(x => { location.hash = x; }, h); await t.settle(900); },
        undo: async () => { await run(() => Study.undo.last()); await t.settle(); },
        shot: async name => shots && page.screenshot({ path: `${shots}/${label}-${name}.png` }),
        check: async (name, fn, needs = []) => {
            const missing = await run(list => list.filter(f => !Study.replaced.has(f)), needs);
            if (missing.length) return console.log('SKIP', name, 'needs ' + missing.join(' '));
            try { await fn(); results.push(true); console.log('PASS', name); }
            catch (error) { results.push(false); console.log('FAIL', label, name, error.message.split('\n').slice(0, 9).join(' | ')); }
        }
    };
    return t;
}
const verbs = rows => rows.map(r => r.verb + ' ' + r.title);
// The Hub index and the marks seed are rewritten on each load by older code.
const mine = () => JSON.stringify(Object.entries(localStorage).filter(([k]) => !/^(hub-idx-study|marksState_v1|__sync)/.test(k)).sort());

const parts = {
    // Reading a line and ordering the rows
    async 1(browser) {
        const t = await setup(browser), { page, run, check } = t; await t.seed();
        const lead = async (text, want) => { const r = await t.first(text); assert.equal(r.verb + '|' + r.title + '|' + r.reading, want, text); };
        await check('a bare subject offers Open, Start and Add task in that order', async () => {
            assert.deepEqual(verbs(await t.rows('mth')).slice(0, 2), ['Open MTH166 · Differential Equations', 'Start MTH166']);
            assert.equal((await t.rows('mth')).at(-1).verb, 'Add task');
        });
        await check('a subject with a length starts for that length', () => lead('mth 30', 'Start 30 min|MTH166|start'));
        await check('a task line reads its subject, date and priority', () => lead('cse205 lab report fri !high', 'Add task|lab report|task'));
        await check('a log line leads', () => lead('log cse205 45m heaps', 'Log 45 min|heaps|log'));
        await check('a card line leads and shows once', async () => {
            await lead('card cse205 | What is a heap | A tree', 'Add card|What is a heap|card');
            assert.equal((await t.rows('card cse205 | What is a heap | A tree')).filter(r => /card/i.test(r.verb + r.title)).length, 1);
        });
        await check('a note line leads', () => lead('note bring the lab file', 'Add note|bring the lab file|note'));
        await check('"cse205 mte 12 jan" offers an exam', () => lead('cse205 mte 12 jan', 'Add exam|CSE205 MTE|exam'), ['F05']);
        await check('a weekly time range offers a class', () => lead('mth166 class tue 10-11', 'Add class|MTH166|block'));
        await check('an attendance line names the class before Enter', () => lead('absent phy', 'Mark absent|PHY110 lecture, today 11:00|attendance'), ['F06']);
        await check('no class today is explained and Enter does nothing', async () => {
            const before = await run(mine); await t.find('absent mth166');
            const r = await t.first('absent mth166'); assert.equal(r.problem, 'No class for MTH166 today');
            await t.press('Enter'); assert.equal(await page.locator('#commandOverlay.active').count(), 1);
            assert.match(await page.locator('.f12-note').innerText(), /No class for MTH166 today/);
            await run(() => { Study.finder.close(); sessionStorage.clear(); }); assert.equal(await run(mine), before);
        }, ['F06']);
        await check('every section name opens its section', async () => {
            const bad = await run(list => list.filter(id => { const r = Study.finder.rows(Study.featureName(id))[0]; return r.id !== 'section:' + id; }), names);
            assert.deepEqual(bad, []);
        });
        await check('an exact title opens the record', async () => {
            assert.equal((await t.first('Trees problem set')).id, 'task:11'); assert.equal((await t.first('trees pro')).id, 'task:11');
        });
        await check('text with no match gives Add task only', async () => { assert.deepEqual(verbs(await t.rows('zzqq')), ['Add task zzqq']); });
        await check('Add task is last whenever it is not first', async () => {
            for (const q of ['mth', 'goal 5h', 'att', 'phy', 'heap', 'absent phy', 'log cse205 45m']) { const rows = await t.rows(q); assert.equal(rows.at(-1).id, 'add:task', q); assert.equal(rows.filter(r => r.id === 'add:task').length, 1, q); }
        });
        await check('each record kind opens from the input', async () => {
            const missing = await run(() => Object.keys(Study.records).filter(k => Study.records[k].search !== false).flatMap(k => {
                const x = Study.records[k].list()[0]; if (!x) return [];
                const title = String(Study.records[k].title(x)); return Study.finder.rows(title).some(r => r.id === k + ':' + x.id) ? [] : [k + ' ' + title];
            }));
            assert.deepEqual(missing, []);
        });
        await check('each command and setting is found by its title', async () => {
            const missing = await run(() => Study.commands.list().filter(c => !/^f0[58]-(card|exam)$/.test(c.id) && !Study.finder.rows(c.title).some(r => r.id === 'command:' + c.id)).map(c => c.title));
            assert.deepEqual(missing, []);
        });
        await check('a command list shows no job twice', async () => {
            const titles = (await t.rows('')).filter(r => r.kind === 'command').map(r => r.title.toLowerCase());
            assert.deepEqual(titles.filter((x, i) => titles.indexOf(x) !== i), []);
        });
        await check('a failing search group leaves the others', async () => {
            const rows = await run(() => { const old = Study.records.note.list; Study.records.note.list = () => { throw Error('test'); }; try { return Study.finder.rows('phy'); } finally { Study.records.note.list = old; } });
            assert.ok(rows.some(r => r.id === 'subject:s-phy110')); assert.equal(rows.at(-1).id, 'add:task');
        });
        await check('learning never changes the first row', async () => {
            const queries = ['phy', 'mth', 'heap', 'att', 'set', 're', 'goal'], before = [];
            for (const q of queries) before.push((await t.rows(q)));
            await run(rows => { const seen = []; for (const list of rows) for (const r of list.slice(1)) if (/^(section|command|task|exam|note|deadline|card|subject|course):/.test(r.id)) seen.push(r.id); localStorage.setItem('study_recent_v1', JSON.stringify([...new Set(seen)].slice(0, 60).map(id => ({ id, kind: id.split(':')[0], ref: id.slice(id.indexOf(':') + 1), count: 20, lastUsed: Date.now() })))); Study.bump?.(); }, before);
            await t.reload();
            for (const [i, q] of queries.entries()) assert.equal((await t.first(q)).id, before[i][0].id, q);
        });
        return t;
    },
    // Using the input
    async 2(browser) {
        const t = await setup(browser), { page, run, check } = t; await t.seed();
        const input = page.locator('#commandInput');
        await check('Ctrl or Command K opens and closes, and focus returns', async () => {
            await page.locator('#studyCommands').focus(); await t.press('ControlOrMeta+k');
            assert.equal(await run(() => document.activeElement.id), 'commandInput');
            await t.press('ControlOrMeta+k'); assert.equal(await run(() => document.activeElement.id), 'studyCommands');
        });
        await check('Marks opens by keyboard in 7 keys', async () => {
            await t.press('ControlOrMeta+k'); await page.keyboard.type('marks'); await t.press('Enter'); assert.equal(await t.sub(), 'marks');
        });
        await check('Escape clears the text, then closes', async () => {
            await t.find('phy'); await t.press('Escape'); assert.equal(await input.inputValue(), ''); assert.equal(await page.locator('#commandOverlay.active').count(), 1);
            await t.press('Escape'); assert.equal(await page.locator('#commandOverlay.active').count(), 0);
        });
        await check('unsent text comes back', async () => {
            await t.find(''); await page.keyboard.type('half a line'); await run(() => Study.finder.close()); await t.press('ControlOrMeta+k');
            assert.equal(await input.inputValue(), 'half a line'); await t.press('Escape'); await t.press('Escape');
        });
        await check('arrows move and the highlighted row is announced', async () => {
            await t.find('phy'); await t.press('ArrowDown'); assert.equal(await page.locator('.f12-row[aria-selected=true]').getAttribute('data-index'), '1');
            assert.equal(await input.getAttribute('aria-activedescendant'), 'studyCommand1'); await run(() => Study.finder.close());
        });
        await check('Tab changes the kind of a line', async () => {
            await t.find('bring the lab file'); const kind = () => page.locator('.f12-kinds [aria-pressed=true]').innerText();
            assert.equal(await kind(), 'Task'); await t.press('Tab'); assert.notEqual(await kind(), 'Task');
            await page.locator('.f12-kinds [data-kind=note]').click(); await t.settle(); assert.equal(await kind(), 'Note'); await t.press('Enter');
            assert.equal((await run(() => quickNotes[0].text)), 'bring the lab file');
            await t.undo(); assert.equal(await run(() => quickNotes.some(n => n.text === 'bring the lab file')), false);
        });
        await check('Command Enter adds a task from any row, with Undo and Open', async () => {
            const n = await run(() => todos.length);
            await t.find('mth'); await run(() => { const i = document.getElementById('commandInput'); i.value = 'mth166 practice sheet fri'; i.dispatchEvent(new Event('input')); });
            await t.press('ControlOrMeta+Enter'); assert.equal(await run(() => todos.length), n + 1);
            assert.equal(await page.locator('#toastContainer .toast-action').last().innerText(), 'Undo');
            await page.locator('.f12-open').last().click(); await t.settle(); assert.equal(await t.sub(), 'todos');
            await t.undo(); assert.equal(await run(() => todos.length), n);
        });
        await check('an exam line saves an exam and undo removes it', async () => {
            const n = await run(() => exams.length); await t.find('phy110 mte 20 feb'); await t.press('Enter');
            assert.equal(await run(() => exams.length), n + 1); await t.undo(); assert.equal(await run(() => exams.length), n);
        }, ['F05']);
        await check('an attendance line marks the class and undo clears it', async () => {
            const before = JSON.stringify(await t.store('attendanceState_v1')); await t.find('absent phy'); await t.press('Enter');
            assert.notEqual(JSON.stringify(await t.store('attendanceState_v1')), before);
            assert.equal((await t.first('absent phy')).problem, 'PHY110 is already marked absent today');
            await t.undo(); assert.equal((await t.first('absent phy')).problem, '');
        }, ['F06']);
        await check('a log line saves 45 minutes', async () => {
            const n = (await t.store(LEDGER)).length; await t.find('log mth 45m'); await t.press('Enter');
            const rows = await t.store(LEDGER); assert.equal(rows.length, n + 1); assert.ok(rows.some(r => r.subject === 'MTH166' && r.durationSec === 2700)); await t.undo();
        });
        await check('goal 5h sets the goal and undo restores it', async () => {
            await t.find('goal 5h'); await t.press('Enter'); assert.equal((await t.store('settings_v4')).dailyGoalByDay[3], 5);
            await t.undo(); assert.equal((await t.store('settings_v4')).dailyGoalByDay[3], 4);
            assert.match((await t.rows('goal 40h')).find(r => r.id === 'command:f12-goal').problem, /16 h/);
        });
        await check('an unknown code reads No subject and offers Create', async () => {
            await t.find('ece101 lab notes'); assert.equal(await page.locator('.f12-row [data-f12=pick]').innerText(), 'No subject');
            await page.locator('[data-f12=create]').click(); await t.settle();
            const form = page.locator('dialog.st-dialog[open]').last(); assert.equal(await form.locator('[name=code]').inputValue(), 'ECE101');
            await form.getByRole('button', { name: 'Add subject' }).click(); await t.settle();
            assert.match(await page.locator('.f12-row').first().innerText(), /ECE101/); assert.equal(await page.locator('[data-f12=create]').count(), 0);
            await run(() => Study.finder.close());
        });
        await check('the actions of a record open with the right arrow and run by letter', async () => {
            await t.find('mth'); await t.press('ArrowRight');
            const letters = await page.locator('.f12-row .f12-icon kbd').allInnerTexts(); assert.ok(letters.length > 1); assert.equal(new Set(letters).size, letters.length);
            await t.press('ArrowLeft'); assert.equal(await page.locator('.f12-back').count(), 0);
            await page.locator('.f12-more').first().click(); await t.settle(); assert.equal(await page.locator('.f12-back').count(), 1);
            await t.press('Escape'); await t.press('Escape'); await t.press('Escape');
        });
        await check('a used place is listed first and Forget removes it, with undo', async () => {
            await t.find('marks'); await t.press('Enter'); assert.equal((await t.rows(''))[0].id, 'section:marks');
            await t.find(''); await t.press('ArrowRight'); await page.locator('.f12-row', { hasText: 'Forget this place' }).click(); await t.settle();
            assert.equal((await t.store(RECENT)).some(x => x.id === 'section:marks'), false); await t.undo();
            assert.equal((await t.store(RECENT)).some(x => x.id === 'section:marks'), true); await run(() => Study.finder.close());
        });
        await check('learning can be turned off', async () => {
            await run(() => Study.settings.set('learnPlaces', false)); const before = JSON.stringify(await t.store(RECENT));
            await t.find('logs'); await t.press('Enter'); assert.equal(JSON.stringify(await t.store(RECENT)), before); assert.notEqual((await t.rows(''))[0].group, 'Recent'); await t.undo();
        });
        await check('the Today field gives the same first row and runs it', async () => {
            await run(() => v8GoTo('today')); await t.settle();
            for (const q of ['mth 30', 'cse205 lab report fri', 'zzqq']) {
                await page.fill('#v8CaptureInput', q); const r = await t.first(q);
                assert.match(await page.locator('#v8CapturePreview').innerText(), new RegExp(r.verb));
            }
            const n = await run(() => todos.length); await page.fill('#v8CaptureInput', 'todo: field task'); await page.locator('#v8CaptureInput').press('Enter'); await t.settle();
            assert.equal(await run(() => todos.length), n + 1); assert.equal(await page.locator('#v8CaptureInput').inputValue(), '');
        });
        await check('typing in the Today field moves to the same input', async () => {
            await run(() => document.activeElement.blur()); await t.press('/'); assert.equal(await run(() => document.activeElement.id), 'v8CaptureInput');
            await page.keyboard.type('phy'); await t.settle(); assert.equal(await input.inputValue(), 'phy'); assert.equal(await run(() => document.activeElement.id), 'commandInput');
            await t.press('Escape'); await t.press('Escape');
        });
        return t;
    },
    // Links and history
    async 3(browser) {
        const t = await setup(browser), { page, run, check } = t; await t.seed();
        await check('section hashes open their section', async () => {
            for (const [h, want] of [['marks', 'marks'], ['tasks', 'todos'], ['flashcards', 'srs'], ['attendance', 'attendance'], ['today', 'today'], ['plan', null], ['more', 'settings']]) { await t.hash(h); if (want) assert.equal(await t.sub(), want, h); }
            assert.equal(await run(() => location.hash), '');
        });
        await check('a record link opens the record', async () => { await t.hash('open=task:11'); assert.equal(await t.sub(), 'todos'); });
        await check('#capture fills the input and keeps capitals', async () => {
            await t.hash('capture?q=Read%20Chapter%20Two'); assert.equal(await page.locator('#commandInput').inputValue(), 'Read Chapter Two'); await run(() => { Study.finder.close(); sessionStorage.clear(); });
        });
        await check('#start starts a session and Cancel leaves no row', async () => {
            const n = (await t.store(LEDGER)).length; await t.hash('start'); assert.ok(await t.store(LIVE));
            await page.locator('.toast-action', { hasText: 'Cancel' }).click(); await t.settle();
            assert.equal(await t.store(LIVE), null); assert.equal((await t.store(LEDGER)).length, n);
        }, ['F04']);
        await check('#subject= starts that subject', async () => {
            await t.hash('subject=mth166'); assert.equal((await run(() => Study.session.current())).subjectId, 's-mth166'); await run(() => Study.session.cancel()); await t.settle();
        }, ['F04']);
        await check('Back returns to the section and scroll', async () => {
            await run(() => jump('settings')); await t.settle(); await run(() => scrollTo(0, 420)); await page.waitForTimeout(80); await t.settle(); const top = await run(() => scrollY);
            assert.ok(top > 200); await run(() => jump('logs')); await t.settle(); await page.goBack(); await page.waitForTimeout(80); await t.settle(1200);
            assert.equal(await t.sub(), 'settings'); assert.ok(Math.abs(await run(() => scrollY) - top) < 3, 'scroll ' + await run(() => scrollY) + ' of ' + top);
            await page.goForward(); await page.waitForTimeout(80); await t.settle(1200); assert.equal(await t.sub(), 'logs');
        });
        await check('Back closes the open input first', async () => {
            await t.find('phy'); await page.goBack(); await page.waitForTimeout(80); await t.settle(900);
            assert.equal(await page.locator('#commandOverlay.active').count(), 0); assert.equal(await t.sub(), 'logs');
        });
        await check('the app Back button returns to the record place', async () => {
            await run(() => jump('attendance')); await t.settle(); await run(() => Study.open({ kind: 'task', id: 11 })); await t.settle(); assert.equal(await t.sub(), 'todos');
            await page.locator('.st-back').click(); await page.waitForTimeout(80); await t.settle(900); assert.equal(await t.sub(), 'attendance');
        });
        await check('reload keeps the section and scroll', async () => {
            await run(() => jump('settings')); await t.settle(); await run(() => scrollTo(0, 380)); await page.waitForTimeout(80); await t.settle(); const top = await run(() => scrollY);
            await t.reload(); await t.settle(1200); assert.equal(await t.sub(), 'settings'); assert.ok(Math.abs(await run(() => scrollY) - top) < 3, 'scroll ' + await run(() => scrollY) + ' of ' + top);
        });
        await check('a second load writes nothing', async () => {
            await run(() => v8GoTo('today')); await t.settle(); await t.reload(); const before = await run(mine); await t.reload(); await t.settle(1500); assert.equal(await run(mine), before);
        });
        return t;
    },
    // Sections, keys, theme and reminders
    async 4(browser) {
        const t = await setup(browser), { page, run, check } = t; await t.seed();
        await check('hiding one section and moving another takes 5 clicks', async () => {
            await run(() => jump('schedule')); await t.settle(); let clicks = 0; const click = async s => { clicks++; await page.locator(s).click(); await t.settle(); };
            await click('#arrangeSections'); assert.equal(await page.locator('#v8NavTools li').count(), 9); await t.shot('arrange');
            await click('#v8NavTools [data-k="hide:marks"]'); await click('#v8NavTools [data-k="up:exams"]'); await click('#v8NavTools [data-k="up:exams"]');
            assert.equal(await page.locator('#v8NavTools').count(), 1); await page.locator('dialog[open]').getByRole('button', { name: 'Done' }).click(); clicks++; await t.settle();
            assert.equal(clicks, 5); const p = await t.store('v8_nav_prefs'); assert.equal(p.off.marks, true); assert.deepEqual(p.order.plan.slice(0, 3), ['schedule', 'exams', 'todos']);
            assert.equal(await page.locator('#v8SubNav [data-sub=marks]').count(), 0);
        });
        await check('a hidden section opens for the visit and turns back on', async () => {
            await t.find('marks'); await t.press('Enter'); assert.equal(await t.sub(), 'marks'); assert.match(await page.locator('#f12Visit').innerText(), /Marks is hidden/); await t.shot('hidden');
            await run(() => jump('todos')); await t.settle(); assert.equal(await page.locator('#v8SubNav [data-sub=marks]').count(), 0); assert.equal(await page.locator('#f12Visit').isVisible(), false);
            await run(() => jump('marks')); await t.settle(); await page.locator('#f12Visit button').click(); await t.settle();
            assert.equal(await page.locator('#v8SubNav [data-sub=marks]').count(), 1); assert.equal((await t.store('v8_nav_prefs')).off.marks || false, false);
        });
        await check('Hide and Move undo one at a time', async () => {
            await run(() => { v8NavDisable('logs'); v8NavMove('timer', -1); }); await t.settle(); await t.undo(); assert.equal((await t.store('v8_nav_prefs')).off.logs, true);
            await t.undo(); assert.equal((await t.store('v8_nav_prefs')).off.logs || false, false);
        });
        await check('the last section of a tab stays on', async () => {
            await run(() => { v8NavDisable('srs'); v8NavDisable('analytics'); v8NavDisable('logs'); }); await t.settle(); assert.equal((await t.store('v8_nav_prefs')).off.logs || false, false); await t.undo(); await t.undo();
        });
        await check('G and a letter opens each section', async () => {
            await run(() => document.activeElement.blur());
            for (const [k, id] of [['t', 'today'], ['s', 'schedule'], ['k', 'todos'], ['i', 'timer'], ['e', 'exams'], ['a', 'attendance'], ['m', 'marks'], ['c', 'srs'], ['n', 'analytics'], ['l', 'logs'], ['o', 'settings']]) { await page.keyboard.press('g'); await t.press(k); assert.equal(await t.sub(), id, 'g ' + k); }
        });
        await check('old single keys still open their page', async () => {
            for (const [k, id] of [['1', 'schedule'], ['3', 'timer'], ['4', 'attendance'], ['5', 'analytics'], ['6', 'settings'], ['d', 'today'], ['m', 'settings']]) { await run(() => document.activeElement.blur()); await t.press(k); assert.equal(await t.sub(), id, k); }
        });
        await check('no single key acts in a field or a dialog', async () => {
            await run(() => jump('today')); await t.settle(); await t.find(''); await page.keyboard.type('gm1?d'); await t.settle(); assert.equal(await page.locator('#commandInput').inputValue(), 'gm1?d'); assert.equal(await t.sub(), 'today');
            await t.press('Escape'); await t.press('Escape'); await run(() => { document.activeElement.blur(); Study.finder.arrange(); }); await t.settle();
            for (const k of ['5', 'g', 'm']) await t.press(k); assert.equal(await t.sub(), 'today'); await t.press('Escape');
        });
        await check('? lists the live keys and no key clashes', async () => {
            await run(() => document.activeElement.blur()); await t.press('?'); const text = await page.locator('.f12-help').innerText();
            const labels = await run(() => Study.keys.list().map(k => k.label)); assert.deepEqual(labels.filter(l => !text.includes(l)), []); assert.deepEqual(await run(() => Study.keys.clashes), []); await t.shot('help'); await t.press('Escape');
        });
        await check('the theme control offers Light, Dark and System, with undo', async () => {
            await page.locator('#colorSwitch').click(); await t.settle(); assert.match(await page.locator('.st-popover').innerText(), /Light[\s\S]*Dark[\s\S]*System/);
            await page.locator('.st-popover').getByText('Light', { exact: true }).click(); await t.settle(); assert.equal(await run(() => document.documentElement.dataset.mode), 'light');
            await t.undo(); assert.equal(await run(() => document.documentElement.dataset.mode), 'dark');
        });
        await check('the bell explains local reminders without pairing', async () => {
            await run(() => toggleNotificationMenu()); await t.settle(); assert.match(await page.locator('.st-popover').innerText(), /While the app is open/); await t.shot('reminders'); await t.press('Escape');
        });
        await check('the sync count reads in words', async () => {
            const text = await run(async () => { const d = document.createElement('span'); d.className = 'tsync-navdot'; d.title = 'Synced · 3 pending · click to open'; document.getElementById('utilities').append(d); await Promise.resolve(); const out = d.title; d.remove(); return out; });
            assert.match(text, /3 changes waiting to sync/);
        });
        await check('a result command names the past exam, or says why not', async () => {
            assert.equal((await t.rows('result cse205')).find(r => r.id === 'command:f12-result').problem, 'No past exam for CSE205');
            await t.seed({ exams_v1: [{ ...fixture.exams_v1[0], date: '2027-01-10' }] }); assert.match((await t.first('result cse205')).detail, /CSE205 MTE/);
            await t.find('result cse205'); await t.press('Enter'); assert.equal(await t.sub(), 'marks');
        }, ['F05', 'F07']);
        await check('reduced motion stops the opening movement', async () => {
            await page.emulateMedia({ reducedMotion: 'reduce' }); await t.find(''); assert.equal(await run(() => getComputedStyle(document.querySelector('.command-palette')).animationName), 'none');
            await run(() => Study.finder.close()); await page.emulateMedia({ reducedMotion: null });
        });
        await check('old names still work', async () => {
            await run(() => openCommandPalette()); assert.equal(await page.locator('#commandOverlay.active').count(), 1); await run(() => filterCommands('marks')); assert.match(await page.locator('.command-item').first().innerText(), /Marks/);
            await run(() => closeCommandPalette()); assert.equal(await page.locator('#commandOverlay.active').count(), 0);
            await run(() => runCommand('exams')); await t.settle(); assert.equal(await t.sub(), 'exams');
        });
        return t;
    },
    // Three widths in both themes
    async 5(browser) {
        const all = { results: [], errors: [] };
        for (const [w, theme] of [[390, 'light'], [390, 'dark'], [820, 'light'], [820, 'dark'], [1440, 'light'], [1440, 'dark']]) {
            const t = await setup(browser, w, theme), { page, run, check } = t; await t.seed();
            const problems = scope => run(([sel, w]) => {
                const parse = c => { const cv = document.createElement('canvas'); cv.width = cv.height = 1; const x = cv.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; };
                const lum = c => { const f = c.slice(0, 3).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; }, out = [];
                if (document.documentElement.scrollWidth > innerWidth) out.push('page scrolls sideways');
                for (const el of document.querySelectorAll(sel + ' *')) {
                    if (!el.getClientRects().length || el.closest('svg,[disabled],[aria-disabled=true],.f12-legend')) continue;
                    const b = el.getBoundingClientRect();
                    if (w === 390 && el.matches('button,input') && (b.height < 43.5 || b.width < 24)) out.push('small ' + (el.getAttribute('aria-label') || el.textContent) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
                    if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
                    let bg, at = el; while (at) { const c = parse(getComputedStyle(at).backgroundColor); if (c[3] > 250) { bg = c; break; } at = at.parentElement; } if (!bg) continue;
                    const x = lum(parse(getComputedStyle(el).color)), y = lum(bg), r = (Math.max(x, y) + .05) / (Math.min(x, y) + .05); if (r < 4.5) out.push('contrast ' + el.textContent.slice(0, 30) + ' ' + r.toFixed(2));
                }
                return [...new Set(out)];
            }, [scope, w]);
            await check(t.label + ' opens from the visible control', async () => {
                const opener = page.getByRole('button', { name: 'Search study' }).filter({ visible: true }); assert.equal(await opener.count(), 1); await t.shot('page');
                await opener.click(); await t.settle(); assert.equal(await run(() => document.activeElement.id), 'commandInput'); await t.shot('empty'); assert.deepEqual(await problems('#commandOverlay'), []);
            });
            for (const [name, text] of [['exam', 'cse205 mte 12 feb'], ['records', 'phy'], ['unknown', 'ece101 lab notes'], ['long', 'finish the very long reading about concurrency control and two phase locking for the lab submission fri !high 90m'], ['none', 'zzqq']]) await check(t.label + ' ' + name, async () => { await t.find(text); await t.shot(name); assert.deepEqual(await problems('#commandOverlay'), []); });
            await check(t.label + ' the highlighted row stays in view', async () => {
                await t.find(''); for (let i = 0; i < 14; i++) await page.keyboard.press('ArrowDown'); await t.settle();
                assert.ok(await run(() => { const r = document.querySelector('.f12-row.selected').getBoundingClientRect(), b = document.getElementById('commandResults').getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1; }));
                await run(() => { Study.finder.close(); sessionStorage.clear(); });
            });
            await check(t.label + ' arrange panel and hidden notice', async () => {
                await run(() => Study.finder.arrange()); await t.settle(); await t.shot('arrange'); assert.deepEqual(await problems('#v8NavTools'), []); await t.press('Escape');
                await run(() => { v8NavDisable('marks'); jump('marks'); }); await t.settle(); await t.shot('hidden'); assert.deepEqual(await problems('#f12Visit'), []);
            });
            await check(t.label + ' help', async () => { await run(() => Study.finder.help()); await t.settle(); assert.deepEqual(await problems('.f12-help'), []); await t.press('Escape'); });
            if (w === 390) await check(t.label + ' the four destinations stay and Marks takes 2 taps and 5 keys', async () => {
                assert.deepEqual(await page.locator('#v8Nav button[data-tab]').evaluateAll(l => l.map(b => b.dataset.tab)), ['today', 'plan', 'review', 'more']);
                await run(() => v8GoTo('today')); await t.settle(); await page.locator('#f12Find').click(); await page.keyboard.type('marks'); await t.settle(); await page.locator('.f12-row').first().click(); await t.settle(); assert.equal(await t.sub(), 'marks');
            });
            all.results.push(...t.results); all.errors.push(...t.errors); await page.context().close();
        }
        return { ...all, page: null };
    }
};
(async () => {
    const browser = await chromium.launch(); let bad = 0, n = 0;
    try {
        for (const key of Object.keys(parts)) if (!part || part.split(',').includes(key)) {
            const t = await parts[key](browser);
            if (t.errors.length) { bad++; console.log('PAGE ERRORS', [...new Set(t.errors)].join('\n')); }
            n += t.results.length; bad += t.results.filter(x => !x).length; if (t.page) await t.page.context().close();
        }
    } finally { await browser.close(); }
    console.log(n + ' checks, ' + bad + ' failed'); process.exitCode = bad ? 1 : 0;
})();
