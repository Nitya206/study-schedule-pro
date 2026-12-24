// app.html keeps the apps open side by side. Made-up data and the made-up cloud of sync-cloud.cjs.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const { chromium } = require('./walk.cjs'), { cloud } = require('./sync-cloud.cjs'), fx = require('./bl-fixture.cjs');
const parts = [], part = (name, fn) => parts.push([name, fn]), root = path.resolve(__dirname, '../../outputs');
const FILE = { hub: 'index.html', study: 'Study-Schedule-Pro.html', proc: 'Procrastination-Hub.html', zen: 'zen-garden-tracker.html', rituals: 'rituals-tracker.html', shopping: 'Shopping-List.html' };
const data = () => ({ ...structuredClone(fx.data()), rituals_v1: { routines: [], log: {} } });

async function start(browser, options = {}, hash = '') {
    const c = cloud(), a = await c.device(browser, { data: data(), ...options });
    await a.page.goto('http://app.test/app.html' + hash);
    return tools(a.page, { c, a });
}
function tools(page, more = {}) {
    const x = {
        page, ...more,
        frame: id => page.frames().find(f => f.parentFrame() && f.url().includes(FILE[id])),
        shown: id => page.waitForFunction(f => { const on = document.querySelector('iframe.on'); return on && decodeURIComponent(on.contentWindow.location.pathname).endsWith(f) && getComputedStyle(on).opacity === '1'; }, FILE[id], { timeout: 12000 }),
        go: async (from, id) => { await x.frame(from).evaluate(f => document.querySelector('#hn-sw-popup a[href="' + f + '"]').click(), FILE[id]); await x.shown(id); },
        alone: async () => { await page.waitForTimeout(3200); }
    };
    return x;
}

part('a card opens its app, and Back returns to the hub that was left open', async browser => {
    const x = await start(browser); await x.shown('hub');
    await x.frame('hub').evaluate(() => { window.__same = 1; });
    await x.frame('hub').locator('a[href="Study-Schedule-Pro.html"]:visible').first().click(); await x.shown('study');
    assert.equal(new URL(x.page.url()).hash, '#study'); assert.match(await x.page.title(), /Tidy|Study/);
    await x.page.goBack(); await x.shown('hub');
    assert.equal(await x.frame('hub').evaluate(() => window.__same), 1, 'the hub did not start again');
    await x.page.goForward(); await x.shown('study'); assert.deepEqual(x.a.errors, []);
});
part('an app keeps its place, its open section and half-typed text', async browser => {
    const x = await start(browser, {}, '#study'); await x.shown('study');
    const f = x.frame('study'); await f.evaluate(() => { jump('settings'); const i = document.querySelector('.f11-search input'); i.focus(); i.value = 'goa'; scrollTo(0, 300); });
    await x.go('study', 'zen'); await x.go('zen', 'study');
    assert.equal(x.frame('study'), f); assert.deepEqual(await f.evaluate(() => [document.body.dataset.activeSub, document.querySelector('.f11-search input').value, scrollY]), ['settings', 'goa', 300]);
});
part('a change in one app shows in the others, and none writes old data back', async browser => {
    const x = await start(browser, {}, '#rituals'); await x.shown('rituals'); await x.go('rituals', 'hub');
    await x.frame('hub').evaluate(() => { const r = JSON.parse(localStorage.rituals_v1); r.routines.push({ id: 'made-up', name: 'Made-up walk', emoji: 'W', steps: [], time: '08:00', days: [0, 1, 2, 3, 4, 5, 6] }); localStorage.setItem('rituals_v1', JSON.stringify(r)); });
    await x.page.waitForTimeout(600); await x.go('hub', 'rituals');
    assert.ok((await x.frame('rituals').evaluate(() => JSON.parse(localStorage.rituals_v1).routines.map(r => r.id))).includes('made-up'));
    await x.go('rituals', 'study'); await x.go('study', 'hub');
    await x.frame('hub').evaluate(() => { const s = JSON.parse(localStorage.todosState_v4); s.todos.push({ ...s.todos[0], id: 9191, task: 'Added elsewhere', completed: false }); localStorage.setItem('todosState_v4', JSON.stringify(s)); });
    await x.page.waitForTimeout(600);
    assert.ok(await x.frame('study').evaluate(() => todos.some(t => t.id === 9191)), 'Study loaded the new task while hidden');
    await x.frame('study').evaluate(() => { todos.push({ ...todos[0], id: 9292, task: 'Added in Study' }); saveTodosState(); });
    const ids = await x.frame('hub').evaluate(() => JSON.parse(localStorage.todosState_v4).todos.map(t => t.id)); assert.ok(ids.includes(9191) && ids.includes(9292));
    assert.deepEqual(x.a.errors, []);
});
part('three apps stay open at most, and an edit of a closed app is still sent', async browser => {
    const x = await start(browser, {}, '#shopping'); await x.shown('shopping');
    await x.frame('shopping').waitForFunction(() => window.__TRACKERS_SYNC__.status().status === 'online');
    await x.go('shopping', 'zen'); await x.go('zen', 'rituals'); x.c.down = true;
    await x.frame('shopping').evaluate(() => { dispatchEvent(new KeyboardEvent('keydown')); localStorage.setItem('shopping_list_v1', JSON.stringify([{ id: 'm1', text: 'Made-up lamp' }])); });
    await x.go('rituals', 'hub'); await x.page.waitForTimeout(400);
    assert.equal(await x.page.locator('iframe').count(), 3); assert.equal(x.frame('shopping'), undefined, 'the oldest app closed');
    x.c.down = false; for (let i = 0; i < 60 && x.c.get('shopping_list_v1')?.[0]?.id !== 'm1'; i++) await x.page.waitForTimeout(200);
    assert.equal(x.c.get('shopping_list_v1')[0].id, 'm1');
});
part('apps open together count a change once and all get a change from another device', async browser => {
    const x = await start(browser, { data: { ...data(), phub_library: [{ id: 's', title: 'Made-up show', watchedEpisodes: [], timerMinutes: 10 }] } }, '#study'); await x.shown('study');
    await x.go('study', 'hub'); await x.go('hub', 'rituals');
    for (const id of ['study', 'hub', 'rituals']) await x.frame(id).waitForFunction(() => window.__TRACKERS_SYNC__.status().status === 'online', null, { polling: 100 });
    await x.frame('hub').evaluate(() => { dispatchEvent(new KeyboardEvent('keydown')); const l = JSON.parse(localStorage.phub_library); l[0].timerMinutes += 5; localStorage.setItem('phub_library', JSON.stringify(l)); });
    await x.page.waitForTimeout(5500); assert.equal(x.c.get('phub_library')[0].timerMinutes, 15);
    const s = x.c.get('todosState_v4'); s.todos.push({ ...s.todos[0], id: 5151, task: 'From the phone' }); x.c.put('todosState_v4', s);
    await x.frame('study').waitForFunction(() => todos.some(t => t.id === 5151), null, { timeout: 8000, polling: 100 });
    assert.equal(x.c.get('todosState_v4').todos.length, s.todos.length); assert.deepEqual(x.a.errors, []);
});
part('a link into an app works while that app is open', async browser => {
    const x = await start(browser, {}, '#shopping'); await x.shown('shopping'); await x.go('shopping', 'hub');
    await x.frame('hub').evaluate(() => parent.postMessage({ hub: 'open', href: 'Study-Schedule-Pro.html#hn-call~jump~marks' }, '*')); await x.shown('study');
    await x.frame('study').waitForFunction(() => document.body.dataset.activeSub === 'marks');
    await x.go('study', 'hub'); await x.frame('hub').evaluate(() => parent.postMessage({ hub: 'open', href: 'Study-Schedule-Pro.html#hn-call~jump~exams' }, '*')); await x.shown('study');
    await x.frame('study').waitForFunction(() => document.body.dataset.activeSub === 'exams');
    await x.go('study', 'hub'); await x.frame('hub').evaluate(() => { location.href = 'Shopping-List.html#log'; }); await x.shown('shopping');
    // The page reports itself once it is drawn, and the older frame closes then.
    for (let i = 0; i < 50 && x.page.frames().filter(f => f.url().includes(FILE.shopping)).length > 1; i++) await x.page.waitForTimeout(100);
    assert.equal(x.page.frames().filter(f => f.url().includes(FILE.shopping)).length, 1, 'a frame that moved by itself takes the place of the older one');
});
part('only the apps of the hub can be opened', async browser => {
    const x = await start(browser); await x.shown('hub');
    for (const href of ['https://example.test/x.html', '//example.test', 'javascript:alert(1)', '../index.html', 'pair.html', 'toString', '%E0%A4%A']) await x.frame('hub').evaluate(h => parent.postMessage({ hub: 'open', href: h }, '*'), href);
    await x.page.evaluate(() => postMessage({ hub: 'open', href: 'Study-Schedule-Pro.html' }, '*')); await x.page.waitForTimeout(300);
    assert.equal(await x.page.locator('iframe').count(), 1); assert.deepEqual(x.a.errors, []);
});
part('a hidden app rests, and an app opened ahead of time does not take the focus', async browser => {
    const x = await start(browser); await x.shown('hub'); await x.page.waitForFunction(() => document.querySelectorAll('iframe').length === 2, null, { timeout: 8000 });
    await x.page.waitForTimeout(2500); assert.equal(await x.page.evaluate(() => document.activeElement.className), 'on'); assert.ok(await x.page.evaluate(() => document.querySelector('iframe:not(.on)').inert));
    const frames = await x.frame('study').evaluate(async () => { let n = 0; const f = () => { n++; requestAnimationFrame(f); }; f(); await new Promise(r => setTimeout(r, 400)); return n; }); assert.ok(frames <= 1, frames + ' frames while hidden');
    await x.go('hub', 'study'); await x.page.waitForTimeout(300); assert.ok(await x.frame('study').evaluate(async () => { let n = 0; const f = () => { n++; requestAnimationFrame(f); }; f(); for (let i = 0; i < 50 && n < 6; i++) await new Promise(r => setTimeout(r, 100)); return n > 5; }), 'it moves again on screen');
});
part('switching to an open app is quick', async browser => {
    const x = await start(browser, {}, '#study'); await x.shown('study'); await x.go('study', 'hub'); await x.go('hub', 'study');
    const s = await x.page.context().newCDPSession(x.page); await s.send('Emulation.setCPUThrottlingRate', { rate: 4 }); const times = [];
    for (const id of ['hub', 'study', 'hub', 'study', 'hub', 'study']) times.push(await x.page.evaluate(async f => { const t = performance.now(), from = document.querySelector('iframe.on'); from.contentDocument.querySelector('#hn-sw-popup a[href="' + f + '"]').click(); while (document.querySelector('iframe.on') === from) await new Promise(requestAnimationFrame); await new Promise(r => requestAnimationFrame(() => setTimeout(r))); return Math.round(performance.now() - t); }, FILE[id]));
    console.log('     switch at quarter speed: ' + times.join(', ') + ' ms'); assert.ok(times.sort((a, b) => a - b)[3] < 150, times.join());
});
for (const width of [390, 820, 1440]) part('every app fits its frame at ' + width + ' px', async browser => {
    { const x = await start(browser, { options: { viewport: { width, height: 844 } }, paired: false }); await x.shown('hub'); let from = 'hub';
        for (const id of ['study', 'proc', 'zen', 'rituals', 'shopping']) { await x.go(from, id); from = id; const box = await x.frame(id).evaluate(() => [innerWidth, innerHeight, document.documentElement.scrollWidth - innerWidth]); assert.deepEqual([box[0], box[1]], [width, 844]); assert.ok(box[2] <= 0, id + ' is ' + box[2] + ' px too wide at ' + width); }
        assert.deepEqual(x.a.errors, []); await x.page.context().close(); }
});
part('app.html works as a file', async browser => {
    const c = await browser.newContext({ viewport: { width: 1280, height: 744 } }), page = await c.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
    await c.route(/^https?:/, r => r.abort()); await page.goto(pathToFileURL(path.join(root, 'app.html')).href);
    const on = f => page.waitForFunction(() => document.querySelector('iframe.on')).then(async () => { for (let i = 0; i < 80; i++) { if (await page.evaluate(() => document.querySelector('iframe.on').src).then(s => decodeURIComponent(s).includes(f))) return; await page.waitForTimeout(100); } throw new Error(f + ' did not open'); });
    await on(FILE.hub); const hub = page.frames().find(f => f.url().includes(FILE.hub)); await hub.evaluate(() => { localStorage.setItem('phub_suggest_idx', '4'); document.querySelector('#hn-sw-popup a[href="zen-garden-tracker.html"]').click(); }); await on(FILE.zen);
    assert.equal(await page.frames().find(f => f.url().includes(FILE.zen)).evaluate(() => localStorage.phub_suggest_idx), '4'); assert.deepEqual(errors, []); await c.close();
});
part('the pages still work alone, and a notification opens its app in either form', async browser => {
    const c = await browser.newContext({ viewport: { width: 1280, height: 744 } }), page = await c.newPage(), base = 'http://127.0.0.1:8472/'; await c.route(/^https:/, r => r.abort());
    await page.goto(base + 'index.html'); await page.locator('a[href="rituals-tracker.html"]:visible').first().click(); await page.waitForURL('**/rituals-tracker.html');
    const worker = c.serviceWorkers()[0] || await c.waitForEvent('serviceworker'); await page.waitForFunction(() => navigator.serviceWorker.controller);
    const tap = url => worker.evaluate(url => { const e = new ExtendableEvent('notificationclick'); Object.defineProperty(e, 'notification', { value: { close() {}, data: { url } } }); self.dispatchEvent(e); }, url).catch(() => {});
    await tap('./zen-garden-tracker.html'); await page.waitForURL('**/zen-garden-tracker.html');
    await page.goto(base + 'app.html'); const x = tools(page); await x.shown('hub'); await tap('./Shopping-List.html#log'); await x.shown('shopping'); assert.equal(new URL(page.url()).pathname, '/app.html'); await c.close();
});

(async () => {
    const only = process.argv[2], list = parts.filter(([n]) => !only || n.includes(only)); let failed = 0;
    let browser = await chromium.launch();
    const work = async () => { for (let x; (x = list.shift());) { const [name, fn] = x, from = Date.now(); try { await Promise.race([fn(browser), new Promise((_, no) => setTimeout(() => no(new Error('took over 45 seconds')), 45000).unref())]); console.log('PASS ' + name + ' (' + (Date.now() - from) + ' ms)'); } catch (e) { failed++; console.log('FAIL ' + name + ' ' + String(e.message).replace(/\s+/g, ' ').slice(0, 300)); } } };
    // The timed case needs the machine for itself.
    const timed = list.filter(([n]) => n.includes('is quick')); for (const t of timed) list.splice(list.indexOf(t), 1);
    await Promise.all([work(), work()]);
    await browser.close(); browser = await chromium.launch(); list.push(...timed); await work();
    await browser.close(); console.log(failed ? failed + ' failed' : 'All merged app checks pass'); process.exit(failed ? 1 : 0);
})();
