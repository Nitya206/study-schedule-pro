// Two made-up devices share one made-up cloud. SYNC_ENGINE=path tests another engine.
const assert = require('node:assert/strict');
const { chromium } = require('./walk.cjs');
const { cloud, CODE, HOST } = require('./sync-cloud.cjs');
const parts = [], part = (name, fn) => parts.push([name, fn]);
const clone = x => JSON.parse(JSON.stringify(x));
const ids = list => list.map(x => x.id).sort();
const todo = (id, more = {}) => ({ id, task: 'Task ' + id, completed: false, createdAt: '2027-01-08T08:00:00.000Z', accumulatedSeconds: 0, ...more });
const day = '2027-01-13';

// Both devices start from the same synced data, then lose touch.
async function pair(browser, data, options) {
    const c = cloud(), a = await c.device(browser, { data, ...options }), b = await c.device(browser, options);
    await a.open(); await a.calm(); await b.open(); await b.calm();
    for (const k in data) assert.deepEqual(await b.get(k), data[k], k + ' reaches the second device');
    c.live = false;
    return { c, a, b };
}
// The first device uploads, then the second. Both end with the same data.
async function meet({ a, b }) {
    await a.sync(); await a.calm(); await b.sync(); await b.calm(); await b.sync(); await a.sync(); await a.calm();
}
async function agree(x, k) { const one = await x.a.get(k), two = await x.b.get(k); assert.deepEqual(one, two, k + ' is the same on both devices'); assert.deepEqual(x.c.get(k), one, k + ' is the same in the cloud'); return one; }

part('new tasks from two devices both stay', async browser => {
    const x = await pair(browser, { todosState_v4: { todos: [todo(1), todo(2)] } });
    x.c.down = true;
    await x.a.edit('todosState_v4', s => { s.todos.push({ id: 10, task: 'From the phone' }); });
    await x.b.edit('todosState_v4', s => { s.todos.unshift({ id: 20, task: 'From the laptop' }); });
    x.c.down = false; await meet(x);
    assert.deepEqual(ids((await agree(x, 'todosState_v4')).todos), [1, 10, 2, 20].sort());
});
part('different fields of one task both stay, and a deleted task stays deleted', async browser => {
    const x = await pair(browser, { todosState_v4: { todos: [todo(1), todo(2), todo(3)] } });
    x.c.down = true;
    await x.a.edit('todosState_v4', s => { s.todos[0].completed = true; s.todos = s.todos.filter(t => t.id !== 2); return s; });
    await x.b.edit('todosState_v4', s => { s.todos[0].task = 'Renamed'; });
    x.c.down = false; await meet(x);
    const { todos } = await agree(x, 'todosState_v4');
    assert.deepEqual(ids(todos), [1, 3]); assert.equal(todos[0].completed, true); assert.equal(todos[0].task, 'Renamed');
});
part('a task edited on one device survives its deletion on the other', async browser => {
    const x = await pair(browser, { todosState_v4: { todos: [todo(1), todo(2)] } });
    x.c.down = true;
    await x.a.edit('todosState_v4', s => { s.todos.pop(); });
    await x.b.edit('todosState_v4', s => { s.todos[1].task = 'Still needed'; });
    x.c.down = false; await meet(x);
    assert.equal((await agree(x, 'todosState_v4')).todos.find(t => t.id === 2)?.task, 'Still needed');
});
part('attendance adds up, and one class marked on both devices counts once', async browser => {
    const course = { id: 1, name: 'SKYTEST', present: 14, total: 20, currentPresent: 14, currentTotal: 20, futureTotal: 0, history: [] };
    const x = await pair(browser, { attendanceState_v1: { subjects: [course], dayLog: {} } });
    const mark = (s, [tag, list]) => { for (const [slot, type] of list) { const c = s.subjects[0]; c.currentPresent += type === 'present' ? 1 : 0; c.currentTotal++; c.present = c.currentPresent; c.total = c.currentTotal; const id = tag + slot; c.history.push({ id: 'ah-' + id, type, day: '2027-01-13', blockId: slot, fut: 0 }); (s.dayLog['2027-01-13'] ??= { at: 1, classes: [] }).classes.push({ id: 'dc-' + id, subjectId: 1, type, blockId: slot }); } };
    x.c.down = true;
    await x.a.edit('attendanceState_v1', mark, ['a', [['m1', 'present'], ['m2', 'present']]]);
    await x.b.edit('attendanceState_v1', mark, ['b', [['m1', 'present'], ['m3', 'absent']]]);
    x.c.down = false; await meet(x);
    const s = await agree(x, 'attendanceState_v1'), c = s.subjects[0];
    assert.deepEqual([c.currentPresent, c.currentTotal, c.present, c.total], [16, 23, 16, 23]);
    assert.deepEqual(c.history.map(h => h.blockId).sort(), ['m1', 'm2', 'm3']); assert.equal(s.dayLog[day].classes.length, 3);
});
part('marks of two papers both stay', async browser => {
    const x = await pair(browser, { marksState_v1: { semesters: [{ id: 1, subjects: [{ id: 11, name: 'CSE101', components: [{ id: 1, label: 'CA', scored: null, total: null }, { id: 2, label: 'Mid Term', scored: null, total: null }] }] }] } });
    x.c.down = true;
    await x.a.edit('marksState_v1', s => { Object.assign(s.semesters[0].subjects[0].components[0], { scored: 18, total: 25 }); });
    await x.b.edit('marksState_v1', s => { Object.assign(s.semesters[0].subjects[0].components[1], { scored: 31, total: 40 }); s.semesters[0].subjects.push({ id: 12, name: 'MTH401', components: [] }); });
    x.c.down = false; await meet(x);
    const list = (await agree(x, 'marksState_v1')).semesters[0].subjects;
    assert.deepEqual(list[0].components.map(p => [p.scored, p.total]), [[18, 25], [31, 40]]); assert.equal(list.length, 2);
});
part('a flashcard keeps its latest review as a whole', async browser => {
    const card = { id: 'c1', front: 'Q', back: 'A', ef: 2.5, interval: 1, reps: 1, lapses: 0, due: 100, lastAt: 100 };
    const x = await pair(browser, { studypro_v7_srs: { SKYTEST: { c1: card } } });
    x.c.down = true;
    await x.a.edit('studypro_v7_srs', s => { Object.assign(s.SKYTEST.c1, { ef: 2.6, interval: 6, reps: 2, due: 900, lastAt: 300 }); });
    await x.b.edit('studypro_v7_srs', s => { Object.assign(s.SKYTEST.c1, { front: 'Better Q', ef: 1.9, interval: 0, reps: 0, lapses: 1, due: 210, lastAt: 200 }); });
    x.c.down = false; await meet(x);
    assert.deepEqual((await agree(x, 'studypro_v7_srs')).SKYTEST.c1, { ...card, front: 'Better Q', ef: 2.6, interval: 6, reps: 2, due: 900, lastAt: 300 });
});
part('one repeating task completed on both devices makes one next copy', async browser => {
    const x = await pair(browser, { todosState_v4: { todos: [todo(1)] } });
    const done = (s, id) => { s.todos[0].completed = true; s.todos.push({ id, task: 'Task 1', previousRecurringId: 1, dueDate: '2027-01-14', completed: false }); };
    x.c.down = true;
    await x.a.edit('todosState_v4', done, 50); await x.b.edit('todosState_v4', done, 60);
    x.c.down = false; await meet(x);
    assert.equal((await agree(x, 'todosState_v4')).todos.length, 2);
});
part('money: one bought item or subscription is charged once, and two expenses both stay', async browser => {
    const x = await pair(browser, { budget_v1: { expenses: [], goals: [{ id: 'g', target: 900, saved: 100 }], savedOut: 0 }, shopping_list_v1: [{ id: 'i1', text: 'Lamp', price: 300 }] });
    const buy = (b, [tag, amt]) => { b.expenses.push({ id: tag + '-shop', amt: 300, shopId: 'i1' }, { id: tag + '-sub', amt: 99, subId: 's', subYM: '2027-01' }, { id: tag + '-chai', amt, note: 'chai' }); b.goals[0].saved += amt; };
    const tick = (l, tag) => { l[0].done = true; l[0].expenseId = tag + '-shop'; };
    x.c.down = true;
    await x.a.edit('budget_v1', buy, ['a', 20]); await x.a.edit('shopping_list_v1', tick, 'a');
    await x.b.edit('budget_v1', buy, ['b', 30]); await x.b.edit('shopping_list_v1', tick, 'b');
    x.c.down = false; await meet(x);
    const b = await agree(x, 'budget_v1'), l = await agree(x, 'shopping_list_v1');
    assert.equal(b.expenses.reduce((n, e) => n + e.amt, 0), 300 + 99 + 50); assert.equal(b.goals[0].saved, 150);
    assert.ok(b.expenses.some(e => e.id === l[0].expenseId), 'the item points at the charge that stayed');
});
part('episodes, rituals and habit days from two devices both stay', async browser => {
    const x = await pair(browser, { phub_library: [{ id: 'show', watchedEpisodes: [1, 2], timerMinutes: 10 }], rituals_v1: { routines: [{ id: 'r', name: 'Read' }], log: {} }, zen_garden_data: { days: {}, skipped: {}, journal: {} } });
    x.c.down = true;
    await x.a.edit('phub_library', l => { l[0].watchedEpisodes.push(3); l[0].timerMinutes += 20; }); await x.b.edit('phub_library', l => { l[0].watchedEpisodes.push(4); l[0].timerMinutes += 5; });
    await x.a.edit('rituals_v1', s => { s.log.d1 = { 'r|0': { done: true } }; }); await x.b.edit('rituals_v1', s => { s.log.d1 = { 'r|1': { done: true } }; });
    await x.a.edit('zen_garden_data', s => { s.days.d1 = true; }); await x.b.edit('zen_garden_data', s => { s.days.d2 = true; s.skipped.d1 = true; });
    x.c.down = false; await meet(x);
    const show = (await agree(x, 'phub_library'))[0], zen = await agree(x, 'zen_garden_data');
    assert.deepEqual([...show.watchedEpisodes].sort(), [1, 2, 3, 4]); assert.equal(show.timerMinutes, 35);
    assert.deepEqual(Object.keys((await agree(x, 'rituals_v1')).log.d1).sort(), ['r|0', 'r|1']);
    assert.deepEqual([zen.days, zen.skipped], [{ d1: true, d2: true }, {}]);
});
part('a running timer is never mixed from two devices', async browser => {
    const x = await pair(browser, { study_live_session_v1: { id: 'l0', state: 'ended', p: 0 } }), one = { id: 'l1', state: 'running', p: 1, device: 'a' }, two = { id: 'l2', state: 'paused', p: 2, device: 'b' };
    x.c.down = true;
    await x.a.edit('study_live_session_v1', (_, v) => v, one); await x.b.edit('study_live_session_v1', (_, v) => v, two);
    x.c.down = false; await meet(x);
    const got = await agree(x, 'study_live_session_v1'); assert.ok([one, two].some(v => JSON.stringify(v) === JSON.stringify(got)), JSON.stringify(got));
});
part('edits made at the same moment while online all stay', async browser => {
    const x = await pair(browser, { todosState_v4: { todos: [todo(1)] } }); x.c.live = true; x.c.delay = 40;
    const add = (s, id) => { s.todos.push({ id, task: 'T' + id }); };
    for (let i = 0; i < 6; i++) await Promise.all([x.a.edit('todosState_v4', add, 100 + i), x.b.edit('todosState_v4', add, 200 + i)]);
    await x.a.calm(); await x.b.calm(); await meet(x);
    assert.equal((await agree(x, 'todosState_v4')).todos.length, 13);
});
part('an edit made offline is sent after the page was closed', async browser => {
    const x = await pair(browser, { quickNotes_v1: [{ id: 1, text: 'One' }] });
    x.c.down = true; await x.a.edit('quickNotes_v1', l => { l.push({ id: 2, text: 'Offline' }); }); await x.a.leave(); x.c.down = false;
    x.c.put('quickNotes_v1', [{ id: 1, text: 'One' }, { id: 3, text: 'Elsewhere' }]);
    await x.a.open(); await x.a.calm();
    assert.deepEqual(ids(x.c.get('quickNotes_v1')), [1, 2, 3]); assert.deepEqual(ids(await x.a.get('quickNotes_v1')), [1, 2, 3]);
});
part('opening a page downloads values only for what changed', async browser => {
    const data = Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['made_up_' + i, { text: 'x'.repeat(20000) }]));
    const x = await pair(browser, data); await x.a.leave();
    x.c.log.length = 0; await x.a.open(); await x.a.calm();
    assert.ok(x.c.bytes() < 5000, 'nothing changed: ' + x.c.bytes() + ' bytes');
    await x.a.leave(); x.c.put('made_up_3', { text: 'new' }); x.c.log.length = 0; await x.a.open(); await x.a.calm();
    assert.deepEqual(await x.a.get('made_up_3'), { text: 'new' }); assert.ok(x.c.bytes() < 5000, 'one change: ' + x.c.bytes() + ' bytes');
});
part('first pairing keeps the items of both sides, and the cloud wins where one item differs', async browser => {
    const c = cloud(); c.put('todosState_v4', { todos: [todo(1, { task: 'Cloud title' }), todo(2)] }); c.put('phub_suggest_idx', '7');
    const a = await c.device(browser, { data: { todosState_v4: { todos: [todo(1, { task: 'Old title' }), todo(3)] }, quickNotes_v1: [{ id: 5, text: 'Only here' }], phub_suggest_idx: '2' } });
    await a.page.goto('http://app.test/bare.html'); await a.page.click('.tsync-overlay [data-a="merge"]'); await a.online(); await a.calm();
    const s = await a.get('todosState_v4');
    assert.deepEqual(ids(s.todos), [1, 2, 3]); assert.equal(s.todos.find(t => t.id === 1).task, 'Cloud title'); assert.deepEqual(c.get('todosState_v4'), s);
    assert.equal(c.get('phub_suggest_idx'), 7); assert.equal(c.get('quickNotes_v1')[0].text, 'Only here');
});
part('first pairing can still take one side whole', async browser => {
    for (const side of ['upload', 'download']) {
        const c = cloud(); c.put('quickNotes_v1', [{ id: 1, text: 'Cloud' }]);
        const a = await c.device(browser, { data: { quickNotes_v1: [{ id: 2, text: 'Device' }] } });
        await a.page.goto('http://app.test/bare.html'); await a.page.click('.tsync-overlay [data-a="' + side + '"]'); await a.online(); await a.calm();
        const want = side === 'upload' ? 'Device' : 'Cloud';
        assert.deepEqual([c.get('quickNotes_v1').map(n => n.text), (await a.get('quickNotes_v1')).map(n => n.text)], [[want], [want]], side);
    }
});
part('a new device with starter data takes the cloud copy', async browser => {
    const c = cloud(); c.put('settings_v4', { dailyGoal: 6 });
    const a = await c.device(browser); await a.page.addInitScript(() => { if (location.pathname === '/bare.html') addEventListener('DOMContentLoaded', () => localStorage.getItem('settings_v4') || localStorage.setItem('settings_v4', '{"dailyGoal":4}')); });
    await a.open(); await a.calm();
    assert.deepEqual([await a.get('settings_v4'), c.get('settings_v4')], [{ dailyGoal: 6 }, { dailyGoal: 6 }]);
});
part('a device that used the older engine moves over without loss', async browser => {
    const c = cloud(), r1 = c.put('quickNotes_v1', [{ id: 1, text: 'Same' }]), r2 = c.put('exams_v1', [{ id: 9, name: 'Newer' }]);
    const a = await c.device(browser, { data: { quickNotes_v1: [{ id: 1, text: 'Same' }, { id: 2, text: 'Unsent' }], exams_v1: [{ id: 9, name: 'Older' }], __sync_meta_v1: { quickNotes_v1: Date.parse(r1.updated_at), exams_v1: Date.parse(r2.updated_at) - 5000 } } });
    await a.open(); await a.calm();
    assert.deepEqual(ids(c.get('quickNotes_v1')), [1, 2]); assert.equal((await a.get('exams_v1'))[0].name, 'Newer');
});
part('removed keys travel, and a wiped browser never empties the cloud', async browser => {
    const x = await pair(browser, { quickNotes_v1: [{ id: 1 }], phub_debt_score: 3 });
    await x.a.page.evaluate(() => localStorage.removeItem('phub_debt_score')); await x.a.calm(); await x.b.sync();
    assert.equal(await x.b.get('phub_debt_score'), null);
    await x.a.leave(); await x.a.page.evaluate(() => { const c = localStorage.__sync_cred_v1; localStorage.clear(); localStorage.__sync_cred_v1 = c; });
    await x.a.open(); await x.a.calm();
    assert.deepEqual([x.c.get('quickNotes_v1'), await x.a.get('quickNotes_v1')], [[{ id: 1 }], [{ id: 1 }]]);
});
part('two tabs of one browser do not double a count', async browser => {
    const x = await pair(browser, { phub_library: [{ id: 's', watchedEpisodes: [], timerMinutes: 10 }] }); x.c.live = true;
    const tab = await x.a.context.newPage(); await tab.goto('http://app.test/bare.html'); await tab.waitForFunction(() => window.__TRACKERS_SYNC__?.status().status === 'online');
    x.c.down = true; await x.a.edit('phub_library', l => { l[0].timerMinutes += 5; }); x.c.down = false;
    await x.b.edit('phub_library', l => { l[0].timerMinutes += 7; }); await x.b.calm();
    await Promise.all([x.a.sync(), tab.evaluate(() => window.__TRACKERS_SYNC__.forceSync())]); await x.a.calm(); await tab.evaluate(() => window.__TRACKERS_SYNC__.forceSync()); await meet(x);
    assert.equal((await agree(x, 'phub_library'))[0].timerMinutes, 22);
});
part('an answer lost on the way does not double a count', async browser => {
    const x = await pair(browser, { phub_library: [{ id: 's', watchedEpisodes: [], timerMinutes: 10 }] });
    const real = x.c.answer; let lost = 0;
    x.c.answer = async route => { if (route.request().method() === 'GET' || route.request().method() === 'OPTIONS' || lost) return real(route); lost++; return real({ request: () => route.request(), fulfill: () => route.abort(), abort: () => route.abort() }); };
    await x.a.edit('phub_library', l => { l[0].timerMinutes += 5; }); await x.a.page.waitForTimeout(250);
    await x.a.edit('phub_library', l => { l[0].timerMinutes += 1; }); await x.a.sync(); await x.a.calm(); await meet(x);
    assert.equal(lost, 1); assert.equal((await agree(x, 'phub_library'))[0].timerMinutes, 16);
});
part('a full browser keeps the newer cloud copy safe', async browser => {
    const x = await pair(browser, { quickNotes_v1: [{ id: 1, text: 'Small' }] });
    await x.a.page.evaluate(() => { const set = Storage.prototype.setItem; window.__sync_fill = 1; let s = 'x'.repeat(1 << 20); for (; s.length;) try { set.call(localStorage, '__sync_fill' + Math.random(), s); } catch { s = s.slice(0, s.length >> 1); } });
    const big = [{ id: 1, text: 'Big ' + 'y'.repeat(40000) }]; x.c.put('quickNotes_v1', big);
    await x.a.sync(); await x.a.sync(); assert.deepEqual(x.c.get('quickNotes_v1'), big, 'the cloud keeps it');
    await x.a.page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('__sync_fill')) localStorage.removeItem(k); });
    await x.a.sync(); assert.deepEqual(await x.a.get('quickNotes_v1'), big);
});
part('Study: a task typed while another device adds one keeps both', async browser => {
    const fx = require('./bl-fixture.cjs'), c = cloud(), data = clone(fx.data());
    const a = await c.device(browser, { data }); await a.open('Study-Schedule-Pro.html'); await a.calm();
    await a.page.evaluate(() => { const i = document.createElement('input'); i.id = 'hold'; document.body.append(i); i.focus(); });
    const s = c.get('todosState_v4'); s.todos.push({ ...todo(777), task: 'From the phone', subject: 'SKYTEST', priority: 'Medium' }); c.put('todosState_v4', s);
    await a.page.waitForFunction(() => localStorage.todosState_v4.includes('From the phone'));
    // The page still holds its older list, as it does while someone types.
    await a.page.evaluate(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' })); todos.push({ ...structuredClone(todos[0]), id: 888, task: 'From the laptop' }); saveTodosState(); });
    await a.calm();
    const names = c.get('todosState_v4').todos.map(t => t.task); assert.ok(names.includes('From the phone') && names.includes('From the laptop'), names.join());
    await a.page.evaluate(() => document.getElementById('hold').remove());
    await a.page.waitForFunction(() => todos.some(t => t.id === 777) && todos.some(t => t.id === 888));
    assert.deepEqual(a.errors, []);
});
part('a value made on one device reaches the other, and is not removed there', async browser => {
    const x = await pair(browser, { quickNotes_v1: [{ id: 1 }] });
    x.c.put('phub_suggest_idx', '4'); await x.b.sync(); await x.b.calm();
    assert.deepEqual([x.c.get('phub_suggest_idx'), await x.b.get('phub_suggest_idx')], [4, 4]);
    const c = cloud(); c.put('phub_suggest_idx', '4'); c.put('quickNotes_v1', [{ id: 9 }]);
    const a = await c.device(browser, { data: { quickNotes_v1: [{ id: 2 }] } });
    await a.page.goto('http://app.test/bare.html'); await a.page.click('.tsync-overlay [data-a="upload"]'); await a.online(); await a.calm();
    assert.deepEqual([c.get('phub_suggest_idx'), await a.get('phub_suggest_idx'), c.get('quickNotes_v1')], [4, 4, [{ id: 2 }]]);
});
part('a full browser with an unsent edit does not keep asking the server', async browser => {
    const x = await pair(browser, { quickNotes_v1: [{ id: 1, text: 'Small' }] });
    x.c.put('quickNotes_v1', [{ id: 1, text: 'Small' }, { id: 2, text: 'y'.repeat(40000) }]);
    await x.a.page.evaluate(() => { const set = Storage.prototype.setItem; let s = 'x'.repeat(1 << 20); for (; s.length;) try { set.call(localStorage, '__sync_fill' + Math.random(), s); } catch { s = s.slice(0, s.length >> 1); } });
    await x.a.page.evaluate(() => { dispatchEvent(new KeyboardEvent('keydown')); localStorage.setItem('quickNotes_v1', '[{"id":1,"text":"Tiny"}]'); });
    await x.a.page.waitForTimeout(300); x.c.log.length = 0; await x.a.page.waitForTimeout(1500);
    assert.ok(x.c.log.length <= 6, x.c.log.length + ' requests in 1.5 seconds');
    assert.equal(x.c.get('quickNotes_v1').length, 2, 'the cloud keeps both notes');
    await x.a.page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('__sync_fill')) localStorage.removeItem(k); });
    await x.a.sync(); await x.a.calm(); assert.deepEqual(x.c.get('quickNotes_v1').map(n => n.text.slice(0, 4)), ['Tiny', 'yyyy']);
});
part('a page opened as a file syncs and merges', async browser => {
    const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
    const x = await pair(browser, { quickNotes_v1: [{ id: 1 }] }), f = await x.c.device(browser);
    const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'sync-')), page = await f.context.newPage();
    fs.copyFileSync(process.env.SYNC_ENGINE || path.resolve(__dirname, '../../outputs/sync-engine.js'), path.join(dir, 'sync-engine.js'));
    fs.writeFileSync(path.join(dir, 'page.html'), `<!doctype html><script>localStorage.__sync_cred_v1='${CODE}';window.TRACKERS_SYNC_CONFIG={supabaseUrl:'${HOST}',supabaseAnonKey:'made-up',sdkUrl:'http://app.test/sdk.js',debounceMs:60}</script><script src="sync-engine.js"></script>`);
    const open = async () => { await page.goto(pathToFileURL(path.join(dir, 'page.html')).href); await page.waitForFunction(() => window.__TRACKERS_SYNC__?.status().status === 'online', null, { timeout: 15000 }); };
    await open(); assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.quickNotes_v1)), [{ id: 1 }]);
    x.c.down = true; await page.evaluate(() => { dispatchEvent(new KeyboardEvent('keydown')); localStorage.quickNotes_v1; localStorage.setItem('quickNotes_v1', '[{"id":1},{"id":2}]'); }); await page.goto('about:blank'); x.c.down = false;
    x.c.put('quickNotes_v1', [{ id: 1 }, { id: 3 }]); await open(); await page.waitForTimeout(400);
    assert.deepEqual(ids(x.c.get('quickNotes_v1')), [1, 2, 3]); fs.rmSync(dir, { recursive: true });
});
part('300 random pairs of edits lose nothing', async browser => {
    const c = cloud(), a = await c.device(browser); await a.open();
    const wrong = await a.page.evaluate(() => {
        let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n, merge = window.__TRACKERS_SYNC__._internal.resolve;
        for (let run = 0; run < 300; run++) {
            const base = Array.from({ length: rnd(8) }, (_, i) => ({ id: i, a: 0, b: 0 })), want = new Map(base.map(x => [x.id, { ...x }]));
            const side = (tag, field) => { const touched = new Set(); let list = structuredClone(base); for (let i = rnd(6); i-- > 0;) { const at = rnd(list.length + 1), x = list[at], kind = rnd(3); if (kind === 0 || !x) list.splice(at, 0, { id: tag + run + '-' + i, a: 1, b: 1 }); else if (kind === 1) { x[field] = tag; touched.add(x.id); } else list.splice(at, 1); } return { list, touched }; };
            const l = side('L', 'a'), r = side('R', 'b'), kept = s => new Map(s.list.map(x => [x.id, x]));
            for (const [s, o] of [[l, r], [r, l]]) for (const x of base) if (!kept(s).has(x.id) && !o.touched.has(x.id)) want.delete(x.id);
            for (const [s, f] of [[l, 'a'], [r, 'b']]) for (const x of s.list) { if (!base.some(b => b.id === x.id)) want.set(x.id, x); else if (s.touched.has(x.id) && want.has(x.id)) want.get(x.id)[f] = x[f]; }
            const got = JSON.parse(merge('quickNotes_v1', JSON.stringify(base), JSON.stringify(l.list), JSON.stringify(r.list), 'local'));
            const flat = xs => JSON.stringify([...xs].map(x => [x.id, x.a, x.b]).sort((p, q) => String(p[0]) < String(q[0]) ? -1 : 1));
            if (flat(got) !== flat(want.values())) return { run, base, l: l.list, r: r.list, got, want: [...want.values()] };
        }
        return null;
    });
    assert.equal(wrong, null, JSON.stringify(wrong));
});
part('every app page opens and syncs without errors', async browser => {
    const fx = require('./bl-fixture.cjs'), c = cloud(), a = await c.device(browser, { data: clone(fx.data()) });
    for (const name of ['Study-Schedule-Pro.html', 'index.html', 'Shopping-List.html', 'rituals-tracker.html', 'zen-garden-tracker.html', 'Procrastination-Hub.html']) { await a.open(name); await a.calm(); assert.deepEqual(a.errors, [], name); }
    assert.equal(c.get('todosState_v4').todos.length, fx.data().todosState_v4.todos.length);
});

(async () => {
    const only = process.argv[2], list = parts.filter(([n]) => !only || n.includes(only)); let failed = 0;
    const browser = await chromium.launch();
    const work = async () => { for (let x; (x = list.shift());) { const [name, fn] = x; const from = Date.now(); try { await Promise.race([fn(browser), new Promise((_, no) => setTimeout(() => no(new Error('took over 40 seconds')), 40000).unref())]); console.log('PASS ' + name + ' (' + (Date.now() - from) + ' ms)'); } catch (e) { failed++; console.log('FAIL ' + name + ' ' + String(e.message).replace(/\s+/g, ' ').slice(0, 300)); } } };
    await Promise.all([work(), work(), work()]);
    await browser.close(); console.log(failed ? failed + ' failed' : 'All sync checks pass'); process.exit(failed ? 1 : 0);
})();
