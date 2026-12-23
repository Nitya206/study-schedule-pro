// Checks for Analytics: pace, the catch-up draft, charts, goals, deadlines and the weekly report.
// The clock is fixed at Wednesday 13 January 2027, 10:00. SHOTS=dir also saves screenshots.
const assert = require('node:assert/strict'), fs = require('node:fs');
const { open, chromium } = require('./walk.cjs');
const slot = (id, time, activity, type) => ({ id, time, activity, type });
// Local time, as [day of January or a full date, hour, minutes of study].
const rows = list => list.map(([day, hour, min, subject = 'CSE205', more = {}], i) => {
    const date = typeof day === 'string' ? day : '2027-01-' + String(day).padStart(2, '0');
    return { id: 'ss-' + i, subject, subjectId: subject === 'Other' ? 's-other' : 's-' + subject.toLowerCase(), start: new Date(date + 'T' + String(hour).padStart(2, '0') + ':00:00').getTime(), durationSec: min * 60, source: 'log', createdAt: 1, ...more };
});
const usual = rows([[11, 17, 30], [12, 17, 80, 'MTH166', { note: 'Stack, "queue" =SUM(A1)' }], [12, 19, 130, 'PHY110'], [13, 8, 40, 'MTH166'], [4, 17, 60], [5, 18, 60, 'MTH166'], [6, 17, 45], [8, 20, 90], ['2026-12-28', 17, 60]]);
const fixture = extra => ({
    study_subjects_v1: [{ code: 'CSE205', weeklyHours: 7 }, { code: 'MTH166', weeklyHours: 7 }, { code: 'PHY110', weeklyHours: 7 }],
    settings_v4: { dailyGoal: 3, dailyGoalByDay: { 0: 3, 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3 }, planning: { start: '08:00', end: '22:00' }, weekStart: 'monday' },
    scheduleState_v4: { currentDay: 'wednesday', slotsByDay: { wednesday: [slot('w1', '11:00-12:00', 'MTH166', 'class')], thursday: [slot('t1', '09:00-17:00', 'PHY110', 'class')] } },
    study_sessions_v1: usual,
    study_ledger_meta_v1: { v: 1, week: '2027-01-11' },
    todosState_v4: { todos: [{ id: 5, task: 'Lab record', subject: 'CSE205', completed: true, completedAt: '2027-01-12T10:00:00' }], todayStats: { studied: 0, tasksDone: 0, date: 'Wed Jan 13 2027' } },
    studypro_v7_deadlines: [{ id: 'd1', subject: 'CSE205', label: 'Stack assignment', date: '2027-01-18' }, { id: 'd0', subject: 'MTH166', label: 'Old quiz', date: '2026-12-01' }],
    ...extra
});
async function seed(page, extra) {
    await page.evaluate(all => { localStorage.clear(); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, JSON.stringify(v)); }, fixture(extra));
    await page.reload(); await page.clock.runFor(1200);
    await page.evaluate(() => jump('analytics')); await page.clock.runFor(600);
}
async function start(browser, width, theme) {
    const page = await open(browser, width, theme);
    page.setDefaultTimeout(4000);
    await page.clock.install({ time: new Date('2027-01-13T10:00:00') });
    await page.reload(); await page.clock.runFor(900);
    return page;
}
module.exports = { rows, fixture, seed, start };

if (require.main === module) (async () => {
    const browser = await chromium.launch(), results = [], errors = [], outside = [];
    const page = await start(browser, 1440, 'dark');
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => { errors.push('native dialog ' + d.type()); d.dismiss(); });
    page.on('request', r => { if (!/^(http:\/\/127\.0\.0\.1:8472|blob:|data:)/.test(r.url())) outside.push(r.url()); });
    const run = (fn, arg) => page.evaluate(fn, arg);
    const tick = () => page.clock.runFor(400);
    const check = async (name, fn) => {
        try { await fn(); results.push(true); console.log('PASS', name); }
        catch (error) { results.push(false); console.log('FAIL', name, error.message.split('\n').slice(0, 14).join(' | ')); }
    };
    const host = page.locator('[data-feature=F09]');
    const say = () => host.locator('.f09-sentence').innerText();
    const click = async (selector, root = host) => { await root.locator(selector).first().click(); await tick(); };
    const undo = async () => { await run(() => Study.undo.last()); await tick(); };
    const stored = key => run(k => localStorage.getItem(k), key);
    await seed(page);

    await check('the sentence, rows and ledger agree', async () => {
        const r = await run(() => {
            const all = JSON.parse(localStorage.study_sessions_v1), mon = new Date(2027, 0, 11).getTime();
            const week = all.filter(s => !s.removed && s.start >= mon);
            return { recount: week.reduce((n, s) => n + s.durationSec, 0), pace: Study.targets.pace(), ledger: Study.sessions.total({ from: "2027-01-11", to: "2027-01-13" }), cse: Study.targets.pace('2027-01-13', 's-cse205') };
        });
        assert.equal(r.recount, 280 * 60, JSON.stringify(r)); assert.equal(r.pace.doneSec, r.recount); assert.equal(r.ledger, r.recount);
        assert.equal(r.pace.expectedSec, 6 * 3600);
        assert.equal(await say(), '1h 20m behind pace. CSE205 is furthest behind, by 1h 30m.');
        assert.match(await host.locator('.f09-facts').innerText(), /4h 40m done of 21h · 6h expected by now · 3h due tonight/);
        assert.deepEqual(await host.locator('.f09-subject .title').allInnerTexts(), ['CSE205', 'MTH166', 'PHY110']);
        assert.match(await host.locator('.f09-subject').first().innerText(), /Behind by 1h 30m/);
        assert.doesNotMatch(await host.innerText(), /Critical/);
    });
    await check('a subject row opens its sessions and the gap opens its formula', async () => {
        await click('.f09-subject .f09-expand');
        assert.equal(await host.locator('.f09-subject').first().locator('.f09-session').count(), 1);
        await click('.f09-subject .f09-gap');
        assert.match(await page.locator('.f09-pop').innerText(), /Finished days hold 6h of 21h[\s\S]*Expected by now 2h/);
        await page.keyboard.press('Escape'); await tick();
        assert.ok(await run(() => document.activeElement.classList.contains('f09-gap')));
        await click('.f09-subject .f09-expand');
    });
    await check('the draft covers the gap, accepts in one click and undoes in one step', async () => {
        const before = await stored('study_schedule_dates_v1');
        assert.match(await host.locator('.f09-catch').innerText(), /CSE205 needs 1h 30m\. [\s\S]*free/);
        const n = await host.locator('.f09-draft-row').count();
        assert.ok(n >= 1);
        await click('[data-f09=accept]');
        const made = await run(() => Object.entries(JSON.parse(localStorage.study_schedule_dates_v1).days).flatMap(([d, v]) => (v.blocks || []).map(b => [d, b.source, b.reason, b.subjectId])));
        assert.ok(made.length >= 1 && made.every(b => b[1] === 'auto' && b[2]));
        assert.equal(await host.locator('.f09-draft-row').count(), 0);
        assert.match(await host.locator('.f09-catch').innerText(), /already has 1h 30m/);
        await undo();
        assert.equal(await run(() => Object.values(JSON.parse(localStorage.study_schedule_dates_v1 || '{"days":{}}').days).flatMap(v => v.blocks || []).length), 0);
        assert.equal(await host.locator('.f09-draft-row').count(), n);
    });
    await check('a draft block can be edited and dropped without writing', async () => {
        const before = await stored('study_schedule_dates_v1');
        await click('[data-f09=draft-edit]');
        const dialog = page.locator('dialog[open]');
        await dialog.locator('[name=start]').fill('11:00'); await dialog.locator('[name=date]').selectOption('2027-01-13');
        await click('.st-btn.primary', dialog);
        assert.match(await dialog.innerText(), /That time is not free/);
        await dialog.locator('[name=start]').fill('15:00'); await click('.st-btn.primary', dialog);
        assert.match(await host.locator('.f09-draft-row').first().innerText(), /15:00[\s\S]*edited by you/i);
        const n = await host.locator('.f09-draft-row').count();
        await click('[data-f09=draft-drop]');
        assert.equal(await host.locator('.f09-draft-row').count(), n - 1);
        await click('[data-f09=restore-drops]');
        assert.equal(await host.locator('.f09-draft-row').count(), n);
        assert.equal(await stored('study_schedule_dates_v1'), before);
    });
    await check('Not now and Hide suggestions are undoable', async () => {
        await click('[data-f09=not-now]');
        assert.equal(await host.locator('.f09-catch').count(), 0);
        assert.ok(await run(() => Study.links.dismissed('behind:s-cse205:2027-01-11')));
        await undo(); assert.equal(await host.locator('.f09-catch').count(), 1);
        await click('[data-f09=hide-suggestions]');
        assert.match(await host.innerText(), /suggestions are hidden/);
        await click('[data-f09=show-suggestions]');
        assert.equal(await host.locator('.f09-catch').count(), 1);
    });
    await check('time that does not fit offers a lower target for this week', async () => {
        await seed(page, { settings_v4: { dailyGoal: 3, dailyGoalByDay: { 0: 3, 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3 }, planning: { start: '08:00', end: '22:00', capMin: 0 } } });
        assert.match(await host.locator('.f09-catch').innerText(), /1h 30m of CSE205 does not fit this week\. Daily limit reached/);
        await click('[data-f09=lower]');
        await click('.st-btn.primary', page.locator('dialog[open]'));
        assert.equal(await run(() => Study.targets.week('2027-01-13', 's-cse205').hours), 5.5);
        assert.equal(await run(() => Study.targets.week('2027-01-20', 's-cse205').hours), 7);
        await undo(); assert.equal(await run(() => Study.targets.week('2027-01-13', 's-cse205').hours), 7);
        await seed(page);
    });
    await check('A09-2 and A09-3: uneven day goals pace by hand and the draft stays in free time', async () => {
        // Goals total 24h, and Monday and Tuesday hold 8h of them.
        await seed(page, { settings_v4: { dailyGoal: 3, dailyGoalByDay: { 0: 3, 1: 6, 2: 2, 3: 4, 4: 3, 5: 3, 6: 3 }, planning: { start: '08:00', end: '22:00' } } });
        const pace = await run(() => Study.targets.pace());
        assert.equal(pace.expectedSec, 21 * 3600 * 8 / 24); assert.equal(pace.dueTonightSec, 21 * 3600 * 4 / 24);
        await click('[data-f09=accept]');
        const blocks = await run(() => ['13', '14', '15', '16', '17'].flatMap(d => Study.planner.on('2027-01-' + d).blocks.filter(b => b.source === 'auto').map(b => ['2027-01-' + d, b.start, b.end])));
        assert.ok(blocks.length);
        const classes = { '2027-01-13': [660, 720], '2027-01-14': [540, 1020] };
        for (const [date, start, end] of blocks) {
            if (classes[date]) assert.ok(end <= classes[date][0] || start >= classes[date][1], date + ' ' + start);
            assert.equal(blocks.filter(([d, a, z]) => d === date && a < end && z > start).length, 1);
        }
        await undo(); await seed(page);
    });
    await check('bars filter the list, arrows move and Enter filters', async () => {
        const week = host.locator('.f09-bars-week');
        await week.locator('button[data-id="2027-01-12"]').click(); await tick();
        const list = host.locator('[data-group=week] .f09-session');
        assert.equal(await list.count(), 2);
        await week.locator('button[data-id="2027-01-12"]').focus();
        await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Enter'); await tick();
        assert.equal(await list.count(), 1);
        assert.equal(await run(() => document.activeElement.dataset.id), '2027-01-11');
        await click('[data-f09=week-clear]');
        assert.equal(await list.count(), 4);
        await click('[data-f09=last-week]'); assert.equal(await list.count(), 3);
        assert.match(await host.locator('[data-group=week]').innerText(), /4h 40m this week, 1h 55m more than Mon to Wed last week/);
        await click('[data-measure=tasks]');
        assert.equal(await host.locator('.f09-bars-week button[data-id="2027-01-12"] .f09-value').innerText(), '1');
        await click('[data-measure=hours]');
    });
    await check('best hours, heatmap and calendar read the ledger and filter', async () => {
        const habits = host.locator('[data-group=habits]');
        assert.match(await habits.innerText(), /You study most 18:00–21:00|You study most 15:00–18:00/i);
        await habits.locator('.f09-bars-hours button[data-id="17"]').click(); await tick();
        assert.equal(await habits.locator('.f09-session').count(), 5);
        await click('[data-f09=habit-clear]');
        await habits.locator('.f09-heat button[data-id="2-6"]').click(); await tick();
        assert.ok(await habits.locator('.f09-session').count() >= 1);
        await click('[data-f09=habit-clear]');
        await click('.f09-calendar button[data-id="2027-01-12"]');
        assert.equal(await page.locator('.f09-pop li').count(), 2);
        await click('[data-f09=day-filter]', page.locator('.f09-pop'));
        assert.equal(await habits.locator('.f09-session').count(), 2);
    });
    await check('focus best needs 5 rated sessions, and old totals stay labelled', async () => {
        await seed(page, { study_sessions_v1: rows([[5, 9, 30, 'CSE205', { rating: 5 }], [6, 9, 30, 'CSE205', { rating: 4 }], [7, 9, 30, 'CSE205', { rating: 5 }], [8, 9, 30, 'CSE205', { rating: 4 }]]), analyticsState_v4: { currentWeekSessions: [], dailyHistory: [{ date: '2027-01-02', hours: 5 }], weeklyReview: {} } });
        assert.match(await host.locator('[data-group=habits]').innerText(), /You study most 09:00/i);
        assert.match(await host.locator('.f09-calendar button[data-id="2027-01-02"]').getAttribute('aria-label'), /5h, day total only/);
        await run(() => Study.sessions.add({ subject: 'CSE205', durationSec: 1800, start: new Date('2027-01-09T09:00').getTime(), rating: 5 })); await tick();
        assert.match(await host.locator('[data-group=habits]').innerText(), /You focus best 09:00–12:00, rated 4\.6 of 5 over 5/i);
        await undo(); await seed(page);
    });
    await check('goals edit in place and daily goals match the weekly target', async () => {
        await click('[data-edit="goal:week:tasks"]');
        await host.locator('.st-inline input').fill('6'); await page.keyboard.press('Enter'); await tick();
        assert.deepEqual(await run(() => JSON.parse(localStorage.weeklyGoals_v1)), { hours: 21, tasks: 6, sessions: 25, streak: 7 });
        await undo(); assert.equal(await stored('weeklyGoals_v1'), null);
        await run(() => Study.settings.set('dailyGoalByDay', { 0: 0, 1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 2 })); await tick();
        await click('[data-f09=match]');
        const goals = await run(() => settings.dailyGoalByDay);
        assert.equal(Object.values(goals).reduce((a, b) => a + +b, 0), 21); assert.equal(+goals[0], 0);
        assert.equal(await host.locator('[data-f09=match]').count(), 0);
        await undo(); assert.equal(await run(() => +settings.dailyGoalByDay[1]), 4);
        await seed(page);
    });
    await check('deadlines are added, edited in place, deleted and restored', async () => {
        const labels = () => run(() => JSON.parse(localStorage.studypro_v7_deadlines).map(d => d.label));
        assert.equal(await host.locator('.f09-deadline').count(), 1);
        await click('[data-f09=deadline-add]');
        const dialog = page.locator('dialog[open]');
        await dialog.locator('[name=label]').fill('<b>Viva</b>'); await dialog.locator('[name=date]').fill('2027-01-20'); await click('.st-btn.primary', dialog);
        assert.deepEqual(await labels(), ['Stack assignment', 'Old quiz', '<b>Viva</b>']);
        assert.equal(await host.locator('.f09-deadline b').count(), 0);
        await click('[data-edit="deadline:d1:label"]');
        await host.locator('.st-inline input').fill('Queue assignment'); await page.keyboard.press('Enter'); await tick();
        assert.equal((await labels())[0], 'Queue assignment');
        assert.equal(await run(() => v7.deadlines[0].label), 'Queue assignment');
        await undo(); assert.equal((await labels())[0], 'Stack assignment');
        await click('[data-f09=deadline-delete][data-id=d1]');
        assert.equal((await labels()).length, 2);
        await undo(); assert.equal((await labels()).length, 3);
        await click('[data-f09=past]'); assert.equal(await host.locator('.f09-deadline').count(), 3);
        await run(() => Study.open({ kind: 'deadline', id: 'd1' })); await tick();
        assert.ok(await host.locator('[data-ref="deadline:d1"]').isVisible());
        await seed(page);
    });
    await check('the report covers one week, keeps the old columns and matches the page', async () => {
        const r = await run(() => { const x = Study.f09.report(); return { total: x.total, was: x.was, n: x.list.length, csv: Study.f09.csv(x), text: Study.f09.text(x), past: Study.f09.report('2027-01-04').total }; });
        assert.deepEqual([r.total, r.was, r.n, r.past], [280 * 60, 165 * 60, 4, 255 * 60]);
        assert.equal(r.csv.split('\n')[0], 'Subject,Hours Studied,Weekly Target,Percentage');
        assert.match(r.csv, /^CSE205,0\.50,7,7\.1%$/m);
        assert.match(r.csv, /"Stack, ""queue"" =SUM\(A1\)"/);
        for (const part of ['SUMMARY', 'SUBJECTS', 'PLAN BESIDE ACTUAL', 'SESSIONS', 'against the same days last week', 'Current streak']) assert.ok(r.text.includes(part), part);
        await click('[data-f09=export]');
        const [file] = await Promise.all([page.waitForEvent('download'), click('[data-export=csv]', page.locator('.f09-export'))]);
        assert.equal(file.suggestedFilename(), 'time-report-2027-01-11-to-2027-01-17.csv');
        await click('[data-f09=export]'); await page.locator('.f09-export select').selectOption('2027-01-04'); await click('[data-export=preview]', page.locator('.f09-export'));
        assert.match(await page.locator('dialog[open]').innerText(), /(4 Jan|Jan 4)[\s\S]*4h 15m/);
        await page.keyboard.press('Escape'); await tick();
        await run(() => { window.print = () => { window.printed = document.getElementById('f09-print').innerText; dispatchEvent(new Event('afterprint')); }; });
        await click('[data-f09=export]'); await click('[data-export=print]', page.locator('.f09-export'));
        assert.match(await run(() => window.printed), /Study report/);
        assert.equal(await run(() => !!document.getElementById('f09-print')), false);
    });
    await check('Log time opens the published log sheet for the right subject', async () => {
        // A stub stands in for F10's sheet.
        await run(() => { window.__real = Study.logbook; window.__log = []; Study.logbook = { open: p => window.__log.push(p) }; f09Redraw(); }); await tick();
        await click('[data-f09=log-head]');
        await click('.f09-subject .f09-expand'); await click('.f09-subject [data-f09=log]'); await click('.f09-subject .f09-expand');
        assert.deepEqual(await run(() => window.__log), [{}, { subject: 'CSE205', subjectId: 's-cse205' }]);
        await run(() => { Study.logbook = window.__real; f09Redraw(); }); await tick();
    });
    await check('older entry points still work', async () => {
        await run(() => generateWeeklyReport()); await tick();
        assert.match(await page.locator('dialog[open]').innerText(), /Weekly report/);
        await page.keyboard.press('Escape'); await tick();
        await run(() => editWeeklyGoals()); await tick();
        assert.equal(await page.locator('dialog[open] [name=sessions]').inputValue(), '25');
        await page.keyboard.press('Escape'); await tick();
        const h = await run(() => healthFor('CSE205'));
        assert.deepEqual([h.studied, h.target, h.label], [.5, 7, 'Behind']);
        await run(() => { setWeekView('sessions'); renderDeadlines(); renderSubjectHealth(); updateCharts(); updateSubjectDeficit(); updateWeeklyComparison(); }); await tick();
        assert.equal(await host.locator('[data-measure=sessions]').getAttribute('aria-pressed'), 'true');
        await click('[data-measure=hours]');
        await click('[data-f09=distract]');
        assert.equal(await run(() => JSON.parse(localStorage.distractions_v1).log.length), 1);
        await undo();
    });
    await check('empty states say what is missing', async () => {
        await seed(page, { study_sessions_v1: [], studypro_v7_deadlines: [] });
        assert.equal(await say(), 'Start one session to see your week');
        const text = await host.innerText();
        for (const part of ['Nothing to chart', 'Best hours appear after 3 sessions. 0 sessions', 'No upcoming deadlines']) assert.ok(text.includes(part), part);
        await seed(page, { study_subjects_v1: [{ code: 'CSE205', weeklyHours: 0 }] });
        assert.match(await say(), /studied this week/);
        assert.ok(await host.locator('[data-f09=targets]').count());
        await seed(page, { scheduleState_v4: { slotsByDay: {} } });
        assert.match(await host.locator('.f09-catch').innerText(), /Add your timetable/);
        await seed(page);
    });
    await check('a second load writes nothing', async () => {
        const all = () => run(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => !/^(v8_|__sync|hub-)/.test(k)).sort()));
        await page.reload(); await page.clock.runFor(1500);
        const first = await all();
        await page.reload(); await page.clock.runFor(1500); await run(() => jump('analytics')); await tick();
        assert.equal(await all(), first);
    });
    await check('phone and tablet fit, targets are 44 px and the draft opens as a sheet', async () => {
        for (const width of [390, 820]) {
            await page.setViewportSize({ width, height: 844 }); await tick();
            assert.ok(await run(() => document.documentElement.scrollWidth <= innerWidth), 'sideways at ' + width);
        }
        await page.setViewportSize({ width: 390, height: 844 }); await tick();
        const small = await run(() => [...document.querySelectorAll('[data-feature=F09] button')].filter(b => b.offsetParent && !b.closest('.f09-bars,.f09-calendar,.f09-heat') && b.getBoundingClientRect().height < 43.5).map(b => b.outerHTML.slice(0, 90)));
        assert.deepEqual(small, []);
        await click('[data-f09=review]');
        assert.ok(await page.locator('dialog[open] .f09-draft-row').count() >= 1);
        await click('.st-btn.primary', page.locator('dialog[open]'));
        assert.ok(await run(() => Object.values(JSON.parse(localStorage.study_schedule_dates_v1).days).flatMap(v => v.blocks || []).length >= 1));
        await undo();
        await page.setViewportSize({ width: 1440, height: 960 }); await tick();
    });
    await check('no key clash, page error, native dialog or outside request', async () => {
        assert.deepEqual(await run(() => Study.keys.clashes), []);
        assert.deepEqual(errors, []); assert.deepEqual(outside, []);
    });
    console.log(results.filter(Boolean).length + '/' + results.length);
    await browser.close();
    process.exitCode = results.every(Boolean) ? 0 : 1;
})();
