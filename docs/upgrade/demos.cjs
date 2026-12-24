// Plays every demo to its end and fails when a step finds no control, the page reports an error, or own data changes.
// node demos.cjs [section ...]   WIDTH=390 THEME=dark REAL=1 (normal speed) SHOTS=folder ROOT=folder LIVE=1 takes the demo files from src/ without a build.
const { chromium } = require('./walk.cjs'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const home = path.resolve(__dirname, '../..'), root = path.resolve(process.env.ROOT || path.join(home, 'outputs')), only = process.argv.slice(2), W = +process.env.WIDTH || 390, SHOTS = process.env.SHOTS;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/json', '.png': 'image/png' };
(async () => {
    const live = process.env.LIVE ? fs.readdirSync(path.join(home, 'src')).filter(f => /^demo-.*\.js$/.test(f) && (!only.length || only.includes(f.slice(5, -3)))).map(f => fs.readFileSync(path.join(home, 'src', f), 'utf8')).join('\n') : '';
    const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const url = 'http://127.0.0.1:' + server.address().port + '/Study-Schedule-Pro.html', browser = await chromium.launch(), fails = [], times = [];
    const context = await browser.newContext({ viewport: { width: W, height: W < 700 ? 844 : 900 }, colorScheme: process.env.THEME || 'light', serviceWorkers: 'block', ...(W < 700 && { isMobile: true, hasTouch: true }) });
    await context.route(u => u.hostname !== '127.0.0.1', r => r.abort());
    const setup = await context.newPage(); await setup.goto(url); await setup.evaluate(({ theme, still }) => { localStorage.setItem('theme', theme); localStorage.setItem('study_demos_test', 'own data'); if (still) localStorage.setItem('settings_v4', JSON.stringify({ reducedMotion: true })); }, { theme: process.env.THEME || 'light', still: !process.env.REAL }); await setup.reload(); await setup.waitForTimeout(1200);
    if (live) await setup.evaluate(live);
    const plan = (await setup.evaluate(() => Object.values(Study.demos.sections).map(s => ({ id: s.id, list: s.list.map(d => ({ id: d.id, steps: d.steps.length })) })))).filter(s => !only.length || only.includes(s.id)); await setup.close();
    if (!plan.length) fails.push('no demos found');
    const queue = [...plan];
    await Promise.all([0, 1].map(async () => { for (let s; (s = queue.shift());) {
        const page = await context.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('framenavigated', f => { if (f !== page.mainFrame() && !f.name().startsWith('tidy-demo:')) errors.push('a frame without the practice set-up was opened'); }); page.on('dialog', d => { errors.push('native ' + d.type()); d.dismiss().catch(() => {}); });
        await page.goto(url); await page.waitForTimeout(800); if (live) await page.evaluate(live); await page.evaluate(() => { Study.demos.debug = true; });
        const own = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => !/^(study_demos_v1|hub-|v8_|__sync|study_recent)/.test(k)).sort())), before = await own();
        for (const d of s.list) {
            const start = Date.now(); let last = '', shot = 0;
            await page.evaluate(([s, d]) => Study.demos.open(s, d), [s.id, d.id]);
            for (;;) {
                await page.waitForTimeout(150); const now = await page.evaluate(() => Study.demos.state());
                if (now.say !== last && now.state !== 'load') { last = now.say; if (SHOTS) { await page.waitForTimeout(!process.env.REAL ? 300 : 1500); fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, d.id + '-' + ++shot + '.png') }); } }
                if (now.state === 'step') await page.evaluate(() => [...document.querySelectorAll('.st-demo-do button')].find(b => /Next step/.test(b.innerText)).click());
                if (now.state === 'fail') { if (!process.env.REAL) console.log('stopped', d.id, now.say); fails.push(d.id + ' (' + s.id + '): ' + now.say + ' after "' + last + '"'); if (SHOTS) await page.screenshot({ path: path.join(SHOTS, d.id + '-fail.png') }); break; }
                if (now.state === 'done') { times.push([d.id, (Date.now() - start) / 1000]); if (SHOTS) await page.screenshot({ path: path.join(SHOTS, d.id + '-end.png') }); break; }
                if (Date.now() - start > 45000) { fails.push(d.id + ': did not finish, ' + JSON.stringify(now)); break; }
            }
            await page.evaluate(() => document.querySelector('.st-demo-sheet .st-close').click()); await page.waitForTimeout(150);
        }
        if (await own() !== before) fails.push(s.id + ': a demo changed own data');
        const kept = await page.evaluate(s => { jump(s); return new Promise(r => setTimeout(() => r({ button: !!document.querySelector('.st-demo-d[data-demos="' + s + '"]'), foot: !!document.querySelector('.st-demo-foot [data-demos="' + s + '"]') }), 500)); }, s.id);
        if (kept.button || !kept.foot) fails.push(s.id + ': after its first use the D button has to move to the end of the section, found ' + JSON.stringify(kept));
        for (const e of new Set(errors)) fails.push(s.id + ' page error: ' + e); await page.close();
    } }));
    await browser.close(); server.close(); console.log(times.map(([id, s]) => id + ' ' + s.toFixed(1) + ' s').join(', '));
    for (const [id, s] of times) if (s > 26 && !!process.env.REAL && !SHOTS) fails.push(id + ' takes ' + s.toFixed(1) + ' s');
    fails.forEach(f => console.log('FAIL', f)); console.log(fails.length ? fails.length + ' failed' : times.length + ' demos play to the end'); process.exit(fails.length ? 1 : 0);
})();
