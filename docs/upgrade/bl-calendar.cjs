// Backlog checks for the calendar file (D30): scope, honesty, later exams, make-ups, old times and RFC 5545 form.
const { assert, chromium, start, suite, block, data } = require('./bl-fixture.cjs');
const F = '[data-feature=F02] ';

// ---------- A strict iCalendar reader ----------

const num = v => Date.UTC(+v.slice(0, 4), +v.slice(4, 6) - 1, +v.slice(6, 8), +(v.slice(9, 11) || 0), +(v.slice(11, 13) || 0), +(v.slice(13, 15) || 0));
const DATE = /^\d{8}$/, LOCAL = /^\d{8}T\d{6}$/, UTC = /^\d{8}T\d{6}Z$/;
/** Reads a file and refuses anything RFC 5545 does not allow in it. */
function strict(text) {
    assert.ok(text.endsWith('END:VCALENDAR\r\n')); assert.ok(!/[^\r]\n|\r[^\n]/.test(text), 'CRLF only'); assert.ok(!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text), 'control characters');
    for (const l of text.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, 'folded at 75 octets: ' + l);
    const events = [], stack = []; let e = null, zone = null, offset = null;
    for (const line of text.replace(/\r\n /g, '').split('\r\n').filter(Boolean)) {
        const m = /^([A-Z-]+)((?:;[A-Z-]+=[^:;]+)*):(.*)$/.exec(line); assert.ok(m, 'readable line: ' + line);
        const [, name, params, value] = m, par = Object.fromEntries(params.split(';').filter(Boolean).map(x => x.split('=')));
        if (name === 'BEGIN') { stack.push(value); if (value === 'VEVENT') e = { ex: [] }; continue; }
        if (name === 'END') { assert.equal(stack.pop(), value); if (value === 'VEVENT') { events.push(e); e = null; } continue; }
        if (!e) { if (name === 'TZID') zone = value; if (name === 'TZOFFSETTO') offset = (value[0] === '-' ? -1 : 1) * (+value.slice(1, 3) * 60 + +value.slice(3, 5)); continue; }
        if (['DTSTART', 'DTEND', 'EXDATE', 'RECURRENCE-ID'].includes(name)) { assert.match(value, par.VALUE === 'DATE' ? DATE : LOCAL, line); if (par.VALUE !== 'DATE') assert.equal(par.TZID || null, zone, 'zone of ' + line); }
        if (['SUMMARY', 'LOCATION', 'CATEGORIES'].includes(name)) assert.doesNotMatch(value.replace(/\\[\\,;n]/g, ''), /[\\,;]/, 'escaped: ' + line);
        if (name === 'EXDATE') e.ex.push({ value, day: par.VALUE === 'DATE' }); else { assert.equal(e[name], undefined, 'one ' + name); e[name] = value; e[name + ':day'] = par.VALUE === 'DATE'; }
    }
    assert.deepEqual(stack, []);
    const seen = new Set();
    for (const x of events) {
        assert.ok(x.UID && x.DTSTART && x.SUMMARY); assert.match(x.DTSTAMP, UTC);
        const k = x.UID + '|' + (x['RECURRENCE-ID'] || ''); assert.ok(!seen.has(k), 'one event for ' + k); seen.add(k);
        if (x.DTEND) { assert.equal(x['DTEND:day'], x['DTSTART:day']); assert.ok(num(x.DTEND) > num(x.DTSTART), x.UID + ' ends after it starts'); }
        const master = x['RECURRENCE-ID'] ? events.find(y => y.UID === x.UID && y.RRULE) : x; assert.ok(master, 'a series for ' + k);
        if (x['RECURRENCE-ID']) assert.equal(x['RECURRENCE-ID:day'], master['DTSTART:day']); for (const d of x.ex) assert.equal(d.day, x['DTSTART:day']);
        const until = /UNTIL=(\w+)/.exec(x.RRULE || '')?.[1]; if (until) assert.match(until, x['DTSTART:day'] ? DATE : zone ? UTC : LOCAL);
    }
    return { events, zone, offset };
}
const local = ms => new Date(ms).toISOString().slice(0, 16);
/** Every occurrence between two dates as "start end". */
function expand(text, from, to) {
    const { events, offset } = strict(text), out = [], a = num(from.replace(/-/g, '')), z = num(to.replace(/-/g, '')) + 864e5;
    const put = (e, t) => { if (t >= a && t < z) out.push(e['DTSTART:day'] ? local(t).slice(0, 10) : local(t) + (e.DTEND ? ' ' + local(t + num(e.DTEND) - num(e.DTSTART)) : '')); };
    for (const e of events) {
        if (!e.RRULE) { put(e, num(e.DTSTART)); continue; }
        const until = /UNTIL=(\w+)/.exec(e.RRULE)?.[1], last = !until ? z : until.endsWith('Z') ? num(until) + offset * 6e4 : num(until), moved = events.filter(o => o.UID === e.UID && o['RECURRENCE-ID']).map(o => num(o['RECURRENCE-ID'])), ex = e.ex.map(d => num(d.value));
        for (const t of [...ex, ...moved]) assert.equal((t - num(e.DTSTART)) % (7 * 864e5), 0, 'EXDATE and RECURRENCE-ID name a real occurrence');
        for (let t = num(e.DTSTART); t <= last && t < z; t += 7 * 864e5) if (!ex.includes(t) && !moved.includes(t)) put(e, t);
    }
    return out.sort();
}
// Browsers may answer with the older name of the same zone.
const NAMES = ['Asia/Kolkata', 'Asia/Calcutta'];
const zoned = (browser, timezoneId) => ({ newContext: o => browser.newContext({ ...o, timezoneId }) });

(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    try {
        const app = await start(browser); apps.push(app);
        const { run, page: p } = app;
        const seed = async (more, a = app) => { await a.seed(more); await a.view('schedule'); };
        const click = async t => { await (typeof t === 'string' ? p.locator(t).first() : t).click(); await app.tick(); };
        const file = (range, a = app) => a.run(r => Study.schedule.calendar(r), range);
        const wanted = (from, to, a = app) => a.run(([from, to]) => { const P = Study.planner, out = [], at = (d, m) => P.addDays(d, Math.floor(m / 1440)) + 'T' + P.clock(m); for (let d = from; d <= to; d = P.addDays(d, 1)) for (const b of P.on(d).blocks) if (b.state !== 'skipped' && !b.cancelled && !b.suspended) out.push(b.start == null ? d : at(d, b.start) + (b.end == null ? '' : ' ' + at(d, b.end))); return out.sort(); }, [from, to]);
        const open = async () => { await click(F + '[data-do=tools]'); await click(p.getByRole('menuitem', { name: 'Export calendar' })); }, dialog = p.locator('dialog[open]'), about = () => app.text('dialog[open] [data-about]');
        const save = async () => { const [f] = await Promise.all([p.waitForEvent('download'), dialog.getByRole('button', { name: 'Export' }).click()]); await app.tick(); return { name: f.suggestedFilename(), text: require('node:fs').readFileSync(await f.path(), 'utf8') }; };
        const mk = (id, date, slot, time) => ({ [date]: [{ id, slot, time }] });
        await app.view('schedule');

        await check('BL-D30 the dialog shows dates, events and zone for the chosen scope, and asks for a last date only with weekly blocks', async () => {
            await open(); assert.ok(await p.locator('#f02-x-end').isVisible()); assert.match(await about(), /Dates\s+Mon, Jan 4, 2027 to Fri, Apr 30, 2027\s+Events\s+\d+ events from 11 weekly blocks and 3 exams/);
            await p.locator('#f02-x-what').selectOption('day'); await app.tick(); assert.equal(await p.locator('#f02-x-end').isVisible(), false); assert.match(await about(), /Wed, Jan 13, 2027\s+Events\s+7 blocks/);
            await p.locator('#f02-x-what').selectOption('week'); await app.tick(); assert.equal(await p.locator('#f02-x-end').isVisible(), false); assert.match(await about(), /Mon, Jan 11, 2027 to Sun, Jan 17, 2027\s+Events\s+11 blocks/);
            await p.locator('#f02-x-what').selectOption('term'); await p.locator('#f02-x-end').fill('2027-01-05'); await app.tick(); await dialog.getByRole('button', { name: 'Export' }).click(); await app.tick(); assert.match(await dialog.innerText(), /Choose a later date/); assert.match(await app.focus(), /f02-x-end/); await click(dialog.getByRole('button', { name: 'Cancel' })); assert.deepEqual(await app.toast(), []);
        });
        await check('BL-D30 the notice says the download started, with the file, the scope and the count', async () => {
            await open(); await p.locator('#f02-x-what').selectOption('week'); await app.tick(); const f = await save(); assert.equal(f.name, 'study-schedule-week-2027-01-11.ics');
            const t = (await app.toast()).join(); assert.match(t, /Download started: study-schedule-week-2027-01-11\.ics\. Check your browser.s downloads\. Week of Mon, Jan 11, 11 events\./); assert.doesNotMatch(t, /exported/i); assert.equal(strict(f.text).events.length, 11);
            await open(); await p.locator('#f02-x-what').selectOption('day'); await app.tick(); assert.equal((await save()).name, 'study-schedule-day-2027-01-13.ics');
        });
        await check('BL-D30 exams and one-off blocks after the last date stay in the file, and the dialog says so', async () => {
            await seed({ study_schedule_dates_v1: { days: { '2027-05-20': { blocks: [{ ...block('late', '10:00-11:00', 'Viva', 'other'), kind: 'other' }] } } } });
            await open(); await p.locator('#f02-x-end').fill('2027-01-20'); await app.tick(); assert.match(await about(), /to Thu, May 20, 2027/); assert.match(await about(), /Weekly blocks end on Wed, Jan 20, 2027\. One-off blocks and exams after that date are included/);
            const { events } = strict((await save()).text); for (const s of ['Viva', 'MTH401 Olympiad Qualifier', 'SKYTEST Mid Term (Theory)']) assert.ok(events.some(e => e.SUMMARY === s), s);
            assert.equal(expand(await file({ from: '2027-01-11', to: '2027-01-20' }), '2027-01-21', '2027-12-31').length, 3);
        });
        await check('BL-D30 make-ups that share a number keep their own UID', async () => {
            const att = data().attendanceState_v1; await seed({ attendanceState_v1: { ...att, makeups: { ...mk(1, '2027-01-15', 0, '16:00'), ...mk(2, '2027-01-16', 0, '11:00'), ...mk(2, '2027-06-05', 0, '11:00') } } });
            const uids = strict(await file({ from: '2027-01-04', to: '2027-04-30' })).events.map(e => e.UID).filter(u => u.startsWith('mk-')); assert.deepEqual(uids, ['mk-0-2027-01-15@study-schedule-pro', 'mk-0-2027-01-16@study-schedule-pro', 'mk-0-2027-06-05@study-schedule-pro']);
            const week = strict(await file({ from: '2027-01-11', to: '2027-01-17', only: true })).events.map(e => e.UID).filter(u => u.startsWith('mk-')); assert.deepEqual(week, uids.slice(0, 2));
        });
        const odd = slots => ({ exams_v1: [], scheduleState_v4: { currentDay: 'wednesday', ...slots } });
        await check('BL-D30 an old move to before midnight starts the evening before', async () => {
            await seed(odd({ slotsByDay: { wednesday: [block('q', '00:05-00:35', 'SKYTEST', 'study')] }, adjustments: { 'wednesday-0': -15 } })); await run(() => Study.planner.change('2027-01-20', 'q', { skip: 'skip' }));
            const text = await file({ from: '2027-01-11', to: '2027-02-10' }); assert.deepEqual(expand(text, '2027-01-11', '2027-02-10'), ['2027-01-12T23:50 2027-01-13T00:20', '2027-01-26T23:50 2027-01-27T00:20', '2027-02-02T23:50 2027-02-03T00:20', '2027-02-09T23:50 2027-02-10T00:20']);
        });
        await check('BL-D30 times in AM and PM are read, unreadable ones become whole days and are named', async () => {
            await seed(odd({ slotsByDay: { wednesday: [block('x', '9:00 AM - 10:00 AM', 'SKYTEST', 'class'), block('y', 'TBD', 'Workshop', 'other')] } })); await run(() => { Study.planner.change('2027-01-20', 'y', { skip: 'skip' }); Study.planner.change('2027-01-27', 'y', { shift: '15:00-16:00' }); });
            const text = await file({ from: '2027-01-11', to: '2027-01-31' }); assert.deepEqual(expand(text, '2027-01-11', '2027-01-31'), ['2027-01-13', '2027-01-13T09:00 2027-01-13T10:00', '2027-01-20T09:00 2027-01-20T10:00', '2027-01-27T09:00 2027-01-27T10:00', '2027-01-27T15:00 2027-01-27T16:00']);
            assert.match(text, /RECURRENCE-ID;VALUE=DATE:20270127\r\n/); await open(); assert.match(await about(), /Saved as whole days, because the time could not be read: Workshop “TBD”\./); await app.press('Escape');
        });
        await check('BL-D30 an export that fails says so and downloads nothing', async () => {
            await seed(); await open(); await run(() => { window.__url = URL.createObjectURL; URL.createObjectURL = () => { throw new Error('no space'); }; }); await click(dialog.getByRole('button', { name: 'Export' })); await run(() => { URL.createObjectURL = window.__url; }); assert.match((await app.toast()).join(), /could not be saved\. Nothing was downloaded/);
            await open(); await run(async () => { const on = Study.planner.on; Study.planner.on = () => { throw new Error('broken'); }; [...document.querySelectorAll('dialog[open] footer button')].find(b => b.textContent === 'Export').click(); await null; Study.planner.on = on; }); assert.match((await app.toast()).join(), /could not be made\. Nothing was downloaded/); await app.press('Escape');
        });
        await check('BL-D30 a buffer used as a break is named as one, on that date only', async () => {
            await seed(); await run(() => { Study.planner.change('2027-01-20', 'w4', { buffer: 'break' }); }); const w4 = strict(await file({ from: '2027-01-11', to: '2027-02-10' })).events.filter(e => e.UID.startsWith('w4@'));
            assert.deepEqual(w4.map(e => [e.SUMMARY, e.CATEGORIES, e['RECURRENCE-ID'] || '']), [['Buffer', 'Buffer', ''], ['Break (buffer)', 'Break (buffer)', '20270120T120000']]);
        });
        const hard = { study_term_v1: { current: 't', terms: [{ id: 't', name: 'Winter', start: '2026-12-01', end: '2027-04-30', holidays: [{ id: 'h', start: '2027-01-01', end: '2027-01-03', name: 'New Year' }], overrides: [{ id: 'o', date: '2027-02-06', follows: 1 }] }] },
            study_schedule_dates_v1: { days: { '2027-01-20': { skips: { w1: { reason: 'cancelled', at: 1 } }, shifts: { w6: { time: '22:15-00:15', at: 1 } } }, '2027-01-16': { blocks: [{ ...block('one', '10:00-11:00', 'Revise, plan; \\ rest ' + 'é'.repeat(60) + '\nline two', 'other'), kind: 'other', room: 'A;1' }] } } } };
        hard.scheduleState_v4 = { currentDay: 'wednesday', slotsByDay: { ...data().scheduleState_v4.slotsByDay, thursday: [block('t1', '09:00-10:00', 'MTH401', 'class', { classType: 'L' }), block('ny', '23:30-00:30', 'SKYTEST', 'study')] } };
        for (const [tz, constant] of [['Asia/Kolkata', true], ['Europe/London', false]]) await check(`BL-D30 the file reads back as the app shows it in ${tz}, over nights, New Year and clock changes`, async () => {
            const a = await start(zoned(browser, tz), { extra: hard }); apps.push(a); const { run } = a; await a.view('schedule');
            const text = await file({ from: '2026-12-28', to: '2027-04-30' }, a), { zone, events } = strict(text); assert.ok(constant ? NAMES.includes(zone) : zone === null, zone);
            assert.deepEqual(expand(text, '2026-12-28', '2027-04-30'), await wanted('2026-12-28', '2027-04-30', a)); assert.ok(expand(text, '2026-12-28', '2027-01-01').includes('2026-12-31T23:30 2027-01-01T00:30'));
            assert.ok(events.some(e => e.UID.startsWith('w1@') && e.ex.length)); assert.ok(events.some(e => e.UID.startsWith('w6@') && e['RECURRENCE-ID'])); assert.ok(events.some(e => e.LOCATION === 'A\\;1' && e.SUMMARY.endsWith('\\nline two')));
            const week = await file({ from: '2027-01-11', to: '2027-01-17', only: true }, a); assert.deepEqual(expand(week, '2027-01-11', '2027-01-17'), await wanted('2027-01-11', '2027-01-17', a)); assert.ok((constant ? NAMES : [tz]).includes(strict(week).zone));
            const endless = await file({ from: '2027-01-04' }, a); assert.deepEqual(expand(endless, '2027-01-04', '2027-05-31'), await wanted('2027-01-04', '2027-05-31', a));
            await run(() => Study.open({ feature: 'schedule', action: 'export' })); await a.tick(); const t = await a.text('dialog[open] [data-about]'); assert.match(t, constant ? /Time zone\s+Asia\/(Kolkata|Calcutta)/ : /The clocks change in these dates, so times are saved without a time zone/);
        });
        for (const [width, theme] of [[390, 'light'], [1440, 'dark']]) await check(`the export dialog fits at ${width} ${theme}`, async () => {
            const a = await start(browser, { width, theme }); apps.push(a); await a.run(() => Study.open({ feature: 'schedule', action: 'export' })); await a.tick();
            assert.ok(await a.run(() => { const d = document.querySelector('dialog[open]'); return d && d.scrollWidth <= d.clientWidth + 1; })); if (process.env.SHOTS) await a.page.screenshot({ path: `${process.env.SHOTS}/export-${width}-${theme}.png` }); await a.close();
        });
        finish(...apps);
    } finally { await browser.close(); }
})();
