// Checks the messages that outputs/push-client.js books: one in the morning, one in the evening, one for each part of the day, all short.
// PUSH=file takes another copy of the client. SAY=1 prints the messages.
const { chromium } = require('./walk.cjs'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const code = fs.readFileSync(process.env.PUSH || path.join(__dirname, '../../outputs/push-client.js'), 'utf8'), WED = '2027-01-13';
const todo = (id, task, more) => ({ id, task, subject: 'CSE205', completed: false, priority: 'Medium', ...more });
const busy = {
    todosState_v4: { todos: [todo(1, 'Linked list practice', { dueDate: WED, priority: 'High' }), todo(2, 'Matrices worksheet', { dueDate: WED }), todo(3, 'Lab file', { dueDate: '2027-01-10' }), todo(4, 'Read chapter 3', { dueDate: WED, dueWindow: 'afternoon' }), todo(5, 'Call the bank', { dueDate: WED, dueTime: '15:30' }), todo(6, 'Send the form', { dueDate: WED, dueTime: '15:30' })] },
    exams_v1: [{ id: 1, subject: 'MTH174', name: 'Mid Term', date: '2027-01-14' }],
    attendanceState_v1: { subjects: [{ name: 'PHY110: Physics', currentPresent: 6, currentTotal: 10, goal: 75, history: [] }, { name: 'MTH174: Maths', currentPresent: 7, currentTotal: 10, goal: 75, history: [] }] },
    studypro_v7_srs: { CSE205: { a: { id: 'a', due: 1 }, b: { id: 'b', due: 1 } } },
    zen_garden_data: { days: { '2027-01-12': 1, '2027-01-11': 1 } },
    budget_v1: { months: { '2027-01': { income: 10000, savePct: 0 } }, expenses: [{ date: WED, amt: 120 }], plans: [{ name: 'Phone bill', amt: 299, date: WED }] },
    rituals_v1: { parts: {}, log: {}, routines: [{ id: 'r', name: 'Stretch', created: '2027-01-01', schedule: { type: 'days', days: [0, 1, 2, 3, 4, 5, 6] }, times: ['afternoon'] }] }
};
(async () => {
    const browser = await chromium.launch(), context = await browser.newContext({ timezoneId: 'Asia/Kolkata' }), results = [];
    await context.route('**/*', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>x</title>' }));
    const page = await context.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message)); await page.clock.install({ time: new Date(WED + 'T06:00:00+05:30') });
    const plan = async (data, prefs = {}, now = WED + 'T06:00:00+05:30') => {
        await page.clock.setFixedTime(new Date(now)); await page.goto('http://notify.test/'); await page.evaluate(d => { localStorage.clear(); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, JSON.stringify(v)); }, data); await page.addScriptTag({ content: code });
        const rows = await page.evaluate(p => window.TrackersPush.preview(p).map(r => { const d = new Date(r.send_at); return { ...r, day: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), time: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') }; }), prefs);
        if (process.env.SAY) for (const r of rows) console.log(r.day, r.time, '|', r.title, '|', r.body); return rows;
    };
    const check = async (name, fn) => { try { await fn(); results.push(true); console.log('PASS', name); } catch (e) { results.push(false); console.log('FAIL', name, String(e.message).split('\n').slice(0, 10).join(' | ')); } };
    const on = (rows, day = WED) => rows.filter(r => r.day === day);

    await check('a full day gives one morning message, one for the afternoon, one for tasks at the same minute and one in the evening', async () => {
        const rows = on(await plan(busy)); assert.deepEqual(rows.map(r => r.time).sort(), ['08:00', '12:00', '15:30', '21:00']);
        const by = t => rows.find(r => r.time === t); assert.equal(by('08:00').title, 'MTH174 Mid Term is tomorrow'); assert.match(by('08:00').body, /things due, Linked list practice first/);
        assert.match(by('12:00').body, /Read chapter 3/); assert.match(by('12:00').body, /Stretch/); assert.equal(by('15:30').title, '2 things due now'); assert.equal(by('21:00').title, 'Two quick things before bed'); assert.match(by('21:00').body, /2-day Zen streak/);
    });
    await check('every message is short, has a title and a text, and names each moment once', async () => {
        const rows = await plan(busy); for (const r of rows) { assert.ok(r.title && r.body && r.title.length <= 60 && r.body.length <= 180, r.title + ' | ' + r.body); assert.doesNotMatch(r.title + r.body, /undefined|null|NaN|\.\.|!/); }
        assert.equal(new Set(rows.map(r => r.key)).size, rows.length); assert.equal(new Set(rows.map(r => r.send_at)).size, rows.length); for (const day of new Set(rows.map(r => r.day))) assert.ok(on(rows, day).length <= 4, day);
    });
    await check('nothing to say means no message', async () => { assert.deepEqual(await plan({}, { zenStreak: false }), []); assert.deepEqual((await plan({ todosState_v4: { todos: [todo(1, 'Done', { dueDate: WED, completed: true })] } }, { zenStreak: false })), []); });
    await check('each switch still turns its own part off', async () => {
        const text = async p => (await plan(busy, p)).map(r => r.title + ' ' + r.body).join('\n');
        assert.doesNotMatch(await text({ exams: false }), /Mid Term/); assert.doesNotMatch(await text({ attendance: false }), /attendance/); assert.doesNotMatch(await text({ rituals: false }), /Stretch/); assert.doesNotMatch(await text({ zenStreak: false }), /Zen/); assert.doesNotMatch(await text({ budget: false }), /₹|log /); assert.doesNotMatch(await text({ windows: false }), /15:30|due now/); assert.doesNotMatch(await text({ digest: false }), /things due,|to review/);
    });
    await check('low attendance speaks alone on Mondays only', async () => {
        const rows = (await plan({ attendanceState_v1: busy.attendanceState_v1 }, { zenStreak: false }, '2027-01-16T06:00:00+05:30')); assert.deepEqual(rows.map(r => r.day), ['2027-01-18']); assert.match(rows[0].title, /PHY110 attendance is 60%/);
    });
    await check('Zen and money keep their own message when their hours differ', async () => {
        const rows = on(await plan(busy, { budgetHour: 20 })).filter(r => r.time >= '20:00'); assert.deepEqual(rows.map(r => r.time).sort(), ['20:00', '21:00']); assert.equal(rows.find(r => r.time === '21:00').title, 'Keep your 2-day Zen streak');
    });
    await check('a timer gives one message, at its end', async () => {
        const start = new Date(WED + 'T10:00:00+05:30').getTime(), rows = (await plan({ activeTimer: { startTimestamp: start, targetMinutes: 45 } }, { zenStreak: false }, WED + 'T10:01:00+05:30')); assert.deepEqual(rows.map(r => [r.time, r.title]), [['10:45', '45 min done']]);
    });
    await browser.close(); errors.forEach(e => console.log('ERROR', e)); const bad = results.filter(x => !x).length; console.log(`${results.length - bad} passed, ${bad} failed, ${errors.length} page errors`); process.exit(bad || errors.length ? 1 : 0);
})();
