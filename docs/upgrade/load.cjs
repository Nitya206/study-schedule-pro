// Speed, layout and safety of saved data with a busy term and with four years of use.
const { chromium } = require('./walk.cjs'), { cloud } = require('./sync-cloud.cjs'), make = require('./load-data.cjs');
const VIEWS = ['today', 'schedule', 'todos', 'timer', 'exams', 'attendance', 'marks', 'srs', 'analytics', 'logs', 'settings'], LEVELS = process.argv[2] ? [process.argv[2]] : ['term', 'years'];
const count = () => { const g = k => JSON.parse(localStorage.getItem(k) || 'null'); return { tasks: g('todosState_v4').todos.length, sessions: g('study_sessions_v1').length, cards: Object.values(g('studypro_v7_srs')).reduce((n, x) => n + Object.keys(x).length, 0), reviews: g('study_reviews_v1').rows.length, notes: g('quickNotes_v1').length, exams: g('exams_v1').length, terms: g('marksState_v1').semesters.length, courses: g('attendanceState_v1').subjects.length }; };
(async () => {
    const browser = await chromium.launch(), fails = [];
    for (const level of LEVELS) {
        const data = make(level), size = JSON.stringify(data).length, device = await cloud().device(browser, { data, paired: false, options: { viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true } }), page = device.page, net = await page.context().newCDPSession(page);
        await net.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        const start = Date.now(); await page.goto('http://app.test/Study-Schedule-Pro.html'); await page.waitForFunction(() => document.querySelector('#v8Today')?.innerText.length > 50, null, { timeout: 40000, polling: 100 }); const ready = Date.now() - start; await page.waitForTimeout(2500);
        const before = await page.evaluate(count), times = [];
        for (const pass of [1, 2]) for (const v of VIEWS) { const t = await page.evaluate(v => new Promise(done => { const t = performance.now(); jump(v); requestAnimationFrame(() => setTimeout(() => done(performance.now() - t))); }), v); times.push([v, Math.round(t), pass]); await page.waitForTimeout(150); }
        const act = async (what, f, arg) => { const t = await page.evaluate(({ f, arg }) => new Promise(done => { const t = performance.now(); (0, eval)('(' + f + ')')(arg); requestAnimationFrame(() => setTimeout(() => done(performance.now() - t))); }), { f: String(f), arg }); times.push([what, Math.round(t), 2]); };
        await page.evaluate(() => jump('todos')); await page.waitForTimeout(500);
        await act('type in task search', () => { const e = document.querySelector('.f03-search'); e.focus(); e.value = 'matrix'; e.dispatchEvent(new Event('input', { bubbles: true })); });
        await page.waitForTimeout(600); await act('clear task search', () => { const e = document.querySelector('.f03-search'); e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); }); await page.waitForTimeout(600);
        await act('finish a task', () => document.querySelector('.section.v8-show .f03-check').click()); await page.waitForTimeout(900);
        await page.reload(); await page.waitForTimeout(4000); const after = await page.evaluate(count);
        for (const k in before) if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) fails.push(level + ': ' + k + ' went from ' + before[k] + ' to ' + after[k]);
        fails.push(...device.errors.map(e => level + ' page error: ' + e));
        console.log(level, Math.round(size / 1024) + ' KB', JSON.stringify(before)); console.log('  ready in', ready, 'ms at quarter speed'); console.log('  first / again ms:', VIEWS.map(v => v + ' ' + times.filter(t => t[0] === v).map(t => t[1]).join('/')).join(', ')); console.log(' ', times.slice(-3).map(t => t[0] + ' ' + t[1]).join(', '));
        for (const [v, ms, pass] of times) if (ms > (pass === 1 ? 1500 : 1000)) fails.push(level + ': ' + v + ' took ' + ms + ' ms'); await page.context().close();
    }
    await browser.close(); fails.forEach(f => console.log('FAIL', f)); console.log(fails.length ? fails.length + ' failed' : 'Holds up under load'); process.exit(fails.length ? 1 : 0);
})();
