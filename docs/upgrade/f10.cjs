// Checks for Logs: record checks, the timeline, corrections, the log sheet, notes and reviews.
// The clock is fixed at Wednesday 13 January 2027, 10:00.
const assert = require('node:assert/strict');
const { open, go, chromium } = require('./walk.cjs');
const NOW = '2027-01-13T10:00:00';
const at = (date, time) => new Date(date + 'T' + time + ':00').getTime();
const row = (id, subject, date, time, minutes, more = {}) => ({ id, subjectId: 's-' + subject.toLowerCase(), subject, start: at(date, time), durationSec: minutes * 60, source: 'log', createdAt: at(date, time), ...more });
const fixtures = () => ({
    study_subjects_v1: [{ code: 'CSE205', weeklyHours: 7 }, { code: 'MTH166', weeklyHours: 5 }],
    settings_v4: { dailyGoal: 2 },
    study_ledger_meta_v1: { v: 1, week: '2027-01-11' },
    scheduleState_v4: { currentDay: 'wednesday', slotsByDay: {
        monday: [{ id: 'm1', time: '18:00-19:00', activity: 'CSE205', type: 'study' }],
        tuesday: [{ id: 'u1', time: '18:00-19:00', activity: 'MTH166', type: 'study' }],
        thursday: [{ id: 'h1', time: '16:00-17:00', activity: 'CSE205', type: 'study' }] } },
    study_sessions_v1: [
        row('s1', 'CSE205', '2027-01-04', '18:00', 30), row('s2', 'CSE205', '2027-01-05', '18:00', 30), row('s3', 'CSE205', '2027-01-06', '18:00', 30),
        row('s4', 'CSE205', '2027-01-07', '20:00', 30), row('s5', 'CSE205', '2027-01-08', '18:00', 30),
        row('long', 'CSE205', '2027-01-09', '10:00', 200),
        row('old', 'MTH166', '2026-12-01', '10:00', 45),
        row('a', 'CSE205', '2027-01-12', '08:00', 60, { note: 'trees practice' }), row('b', 'MTH166', '2027-01-12', '08:40', 40)],
    analyticsState_v4: { currentWeekSessions: [], dailyHistory: [{ date: '2026-11-03', hours: 2 }], weeklyReview: { workedWell: '', improve: '', focus: '' } },
    quickNotes_v1: [{ id: 101, text: 'Binary trees need revision', subject: 'CSE205', createdAt: new Date('2027-01-12T09:05:00').toISOString() }],
    dailyReviews_v1: Array.from({ length: 32 }, (_, i) => ({ date: new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10), wentWell: 'day ' + i, toImprove: '' })),
    distractions_v1: { count: 1, date: '2027-01-12', log: [{ time: new Date('2027-01-12T15:00:00').toISOString(), hour: 15 }] }
});

(async () => {
    const browser = await chromium.launch(), errors = [], results = [];
    let page, dialogs = 0;
    const run = (fn, arg) => page.evaluate(fn, arg);
    const check = async (name, fn) => {
        try { await fn(); results.push(true); console.log('PASS', name); }
        catch (error) { results.push(false); console.log('FAIL', name, error.message.split('\n').slice(0, 14).join(' | ')); }
    };
    const start = async (width = 1440, extra = {}, theme = 'dark', now = NOW) => {
        if (page) await page.context().close();
        page = await open(browser, width, theme);
        page.setDefaultTimeout(4000);
        page.on('pageerror', e => errors.push(e.message));
        page.on('dialog', d => { dialogs++; d.dismiss(); });
        await page.clock.install({ time: new Date(now) });
        await run(all => { localStorage.clear(); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, JSON.stringify(v)); }, { ...fixtures(), ...extra });
        await reload();
    };
    const reload = async () => { await page.reload(); await page.clock.runFor(1500); await go(page, 'review', 'logs'); await page.clock.runFor(400); };
    const host = () => page.locator('[data-feature=F10]');
    const read = key => run(k => JSON.parse(localStorage.getItem(k)), key);
    const sessions = async () => (await read('study_sessions_v1')).filter(s => !s.removed);
    const undo = () => run(() => Study.undo.last());
    const shown = () => host().innerText();
    const item = id => host().locator('[data-session="' + id + '"]');

    await start();
    await check('the first view holds record checks above the timeline', async () => {
        const t = await shown();
        assert.match(t, /Check your record/i);
        assert.match(t, /MTH166 was planned .*nothing logged/);
        assert.match(t, /overlap by 20m/);
        assert.match(t, /ran 3h 20m, and it is usually/);
        assert.ok(t.indexOf('Check your record') < t.indexOf('Write a note') || t.indexOf('Check your record') < t.indexOf('Yesterday'));
        const kinds = await run(() => Study.logbook.checks().map(c => c.key));
        assert.ok(kinds.includes('unlogged:2027-01-12:u1'));
        assert.ok(kinds.includes('unlogged:2027-01-11:m1'), 'Monday has nothing logged');
    });
    await check('old day totals read as day total only, and old sessions stay', async () => {
        for (let i = 0; i < 3; i++) if (await host().locator('[data-act=more]').count()) await host().locator('[data-act=more]').click();
        assert.match(await shown(), /day total only/);
        assert.equal(await item('old').count(), 1);
    });
    await check('Log it saves the planned block on Enter, and undo removes the row and the answer', async () => {
        await start();
        const li = host().locator('[data-id="unlogged:2027-01-12:u1"]');
        await li.getByRole('button', { name: 'Log it' }).click();
        assert.equal(await li.locator('[name=start]').inputValue(), '18:00');
        assert.equal(await li.locator('[name=minutes]').inputValue(), '60');
        assert.equal(await run(() => document.activeElement.textContent.trim()), 'Save');
        await page.keyboard.press('Enter');
        const r = (await sessions()).find(s => s.blockId === 'u1');
        assert.deepEqual([r.source, r.fromPlan, r.subject, r.durationSec, r.start], ['log', true, 'MTH166', 3600, at('2027-01-12', '18:00')]);
        assert.match(await item(r.id).innerText(), /Confirmed from plan/);
        assert.equal(await li.count(), 0);
        await undo();
        assert.equal((await sessions()).filter(s => s.blockId === 'u1').length, 0);
        await page.clock.runFor(100);
        assert.equal(await li.count(), 1);
    });
    await check('Didn’t study writes a missed outcome, Ignore is remembered, and both undo', async () => {
        const li = host().locator('[data-id="unlogged:2027-01-12:u1"]');
        await li.getByRole('button', { name: 'Didn’t study' }).click();
        assert.equal((await read('study_schedule_dates_v1')).days['2027-01-12'].outcomes.u1.followed, false);
        assert.deepEqual(await run(() => Study.planner.outcome('2027-01-12', 'u1')), { followed: false, source: 'tap' });
        await undo(); await page.clock.runFor(100);
        assert.equal(await li.count(), 1);
        assert.equal(await read('study_log_checks_v1'), null);
        await host().locator('[data-id="long:long"]').getByRole('button', { name: 'It is right' }).click();
        await reload();
        assert.equal(await host().locator('[data-id="long:long"]').count(), 0);
        assert.equal((await read('study_log_checks_v1'))[0].action, 'ignored');
    });
    await check('each check type has a switch, with undo', async () => {
        await host().getByText('Record checks', { exact: true }).click();
        await host().locator('[data-switch=overlap]').last().uncheck();
        assert.equal(await run(() => settings.logChecks.overlap), false);
        assert.doesNotMatch(await shown(), /overlap by/);
        await undo(); await page.clock.runFor(100);
        assert.match(await shown(), /overlap by/);
    });
    await check('a correction by keyboard keeps the first values and updates every total', async () => {
        await start();
        const total = () => run(() => [Study.sessions.total({ from: '2027-01-12', to: '2027-01-12' }), Math.round(dailyHistory.find(d => d.date === '2027-01-12')?.hours * 3600 || 0), allocation.CSE205.studied]);
        await run(() => { Study.sessions.add({ id: 'fresh', subject: 'CSE205', durationSec: 3600, start: new Date('2027-01-12T12:00:00').getTime() }); });
        const before = await total();
        await item('fresh').focus();
        await page.keyboard.press('c');
        assert.equal(await run(() => document.activeElement.name), 'minutes');
        await page.keyboard.type('30'); await page.keyboard.press('Enter');
        const after = await total();
        assert.deepEqual(before.map((v, i) => v - after[i]), [1800, 1800, 1800]);
        const r = (await sessions()).find(s => s.id === 'fresh');
        assert.equal(r.corrections[0].was.durationSec, 3600);
        assert.match(await item('fresh').innerText(), /Corrected/);
        assert.equal(await run(() => document.activeElement.dataset.session), 'fresh');
        assert.match(await item('fresh').innerText(), /First recorded[\s\S]*1h/);
        await undo(); await page.clock.runFor(100);
        assert.deepEqual(await total(), before);
    });
    await check('subject, task, rating and note correct in place, and a future time is refused', async () => {
        await item('a').getByRole('button', { name: 'Correct CSE205 session' }).click();
        const form = item('a').locator('form');
        await form.locator('[name=date]').fill('2027-01-13'); await form.locator('[name=start]').fill('09:50');
        await form.getByRole('button', { name: 'Save correction' }).click();
        assert.match(await form.innerText(), /cannot be in the future/);
        await form.locator('[name=date]').fill('2027-01-12'); await form.locator('[name=start]').fill('08:00');
        await form.locator('[name=subject]').selectOption('MTH166');
        await form.locator('[name=rating]').selectOption('4');
        await run(() => Study.sessions.add({ id: 'other-edit', subject: 'CSE205', durationSec: 600, start: new Date('2027-01-12T13:00:00').getTime() }));
        await page.clock.runFor(100);
        assert.equal(await form.locator('[name=subject]').inputValue(), 'MTH166', 'a redraw keeps the open fields');
        await form.getByRole('button', { name: 'Save correction' }).click();
        const r = (await sessions()).find(s => s.id === 'a');
        assert.deepEqual([r.subject, r.rating, r.note, r.corrections[0].was.subject], ['MTH166', 4, 'trees practice', 'CSE205']);
        await undo();
        const back = await sessions();
        assert.equal(back.find(s => s.id === 'a').subject, 'CSE205');
    });
    await check('Delete removes a row with undo, and the removal stays readable', async () => {
        await start();
        await item('a').focus(); await page.keyboard.press('Delete');
        assert.equal((await sessions()).some(s => s.id === 'a'), false);
        assert.match(await shown(), /1 removed session/);
        await undo(); await page.clock.runFor(100);
        assert.equal(await item('a').count(), 1);
    });
    await check('Log time takes four clicks for a session that just ended', async () => {
        await host().locator('.fx-head [data-act=log]').click();
        const sheet = page.locator('dialog[open]');
        await sheet.getByRole('button', { name: '40m' }).click();
        await sheet.locator('[name=subject]').selectOption('MTH166');
        await sheet.getByRole('button', { name: 'Save', exact: true }).click();
        const r = (await sessions()).at(-1);
        assert.deepEqual([r.subject, r.durationSec, r.start, r.source], ['MTH166', 2400, at('2027-01-13', '10:00') - 2400000 + (r.start - (at('2027-01-13', '10:00') - 2400000)), 'log']);
        assert.ok(Math.abs(r.start + 2400000 - at('2027-01-13', '10:00')) < 10000);
        assert.ok(await item(r.id).evaluate(el => el.classList.contains('f10-new')));
        await undo();
        assert.equal((await sessions()).some(s => s.id === r.id), false);
    });
    await check('an earlier day needs a start, the future is refused, an overlap warns and saves', async () => {
        await run(() => Study.logbook.open({ subject: 'CSE205' }));
        const sheet = page.locator('dialog[open]'), save = sheet.getByRole('button', { name: 'Save', exact: true });
        await sheet.locator('[name=minutes]').fill('40');
        await sheet.getByRole('button', { name: 'Yesterday' }).click();
        await save.click();
        assert.match(await sheet.innerText(), /Enter a start time/);
        await sheet.getByRole('button', { name: 'Today' }).click();
        await sheet.locator('[name=start]').fill('09:50'); await save.click();
        assert.match(await sheet.innerText(), /cannot be in the future/);
        await sheet.getByRole('button', { name: 'Yesterday' }).click();
        await sheet.locator('[name=start]').fill('08:30');
        assert.match(await sheet.innerText(), /Overlaps .*You can still save/);
        await save.click();
        const r = (await sessions()).at(-1);
        assert.equal(r.start, at('2027-01-12', '08:30'));
        assert.equal(await page.locator('#toastContainer').getByRole('button', { name: 'Weekly review' }).count(), 1);
        await page.locator('#toastContainer').getByRole('button', { name: 'Weekly review' }).click();
        assert.equal(await run(() => document.activeElement.name), 'workedWell');
        await undo();
    });
    await check('a note saves with Ctrl+Enter and offers the session it was written after', async () => {
        await start();
        const box = host().locator('[name=f10note]');
        await box.fill('Heaps tomorrow'); await box.press('Control+Enter');
        let notes = await read('quickNotes_v1');
        assert.equal(notes[0].text, 'Heaps tomorrow');
        assert.equal(await box.inputValue(), '');
        await undo(); await page.clock.runFor(100);
        assert.equal((await read('quickNotes_v1')).length, 1);
        const li = host().locator('.f10-timeline [data-ref="note:101"]');
        assert.match(await li.innerText(), /just after/);
        await li.getByRole('button', { name: 'Link', exact: true }).first().click();
        assert.equal((await read('study_links_v1')).filter(l => l.type === 'note-link').length, 1);
        assert.match(await item('b').innerText(), /Binary trees/, 'the session running at that time is offered');
        await undo();
    });
    await check('notes edit in place, pin, link from a sheet, delete and undo', async () => {
        const li = host().locator('.f10-timeline [data-ref="note:101"]');
        await li.locator('.f10-body').click();
        await li.locator('textarea').fill('Binary trees and heaps'); await li.locator('textarea').press('Control+Enter');
        await page.clock.runFor(100);
        let n = (await read('quickNotes_v1'))[0];
        assert.equal(n.text, 'Binary trees and heaps'); assert.ok(n.editedAt);
        await li.getByRole('button', { name: 'Pin' }).click(); await page.clock.runFor(100);
        assert.equal((await read('quickNotes_v1'))[0].pinned, true);
        assert.match(await shown(), /Pinned notes/);
        await li.getByRole('button', { name: 'Link note' }).click();
        await page.locator('dialog[open] [data-pick^="session:"]').first().click(); await page.clock.runFor(100);
        assert.equal((await read('study_links_v1')).filter(l => l.type === 'note-link').length, 1);
        await li.getByRole('button', { name: 'Remove note' }).click();
        assert.equal((await read('quickNotes_v1')).length, 0);
        await undo();
        assert.equal((await read('quickNotes_v1'))[0].id, 101);
    });
    await check('a note started on a session links to it in one undo', async () => {
        await item('a').click();
        await item('a').getByRole('button', { name: 'Add note' }).click();
        await page.keyboard.type('From the session'); await page.keyboard.press('Control+Enter');
        const id = (await read('quickNotes_v1'))[0].id;
        assert.ok((await read('study_links_v1')).some(l => l.from.id === id && l.to.id === 'a'));
        await undo();
        assert.equal((await read('quickNotes_v1')).length, 1);
        assert.ok(!(await read('study_links_v1')).some(l => l.from.id === id));
    });
    await check('search, subject and date filter the timeline, and a miss can be cleared', async () => {
        const search = host().locator('[name=query]');
        await search.fill('trees');
        assert.deepEqual(await run(() => [...document.querySelectorAll('[data-feature=F10] .f10-timeline [data-session]')].map(x => x.dataset.session)), ['a']);
        assert.equal(await run(() => document.activeElement.name), 'query');
        await host().getByRole('button', { name: 'Notes', exact: true }).click();
        await search.fill('graphs');
        assert.match(await shown(), /No note matches "graphs"/);
        await host().locator('.f10-timeline .fx-empty').getByRole('button', { name: 'Clear' }).click();
        assert.equal(await host().locator('.f10-timeline [data-kind=notes]').getAttribute('aria-pressed'), 'true', 'clearing keeps the tab');
        await host().locator('.f10-timeline [data-kind=all]').click();
        await host().locator('[name=fdate]').fill('2027-01-12');
        assert.equal(await host().locator('.f10-timeline .f10-day:not(.f10-pinned)').count(), 1);
        await host().getByRole('button', { name: 'Clear filters' }).click();
    });
    await check('every daily review is listed past 30, and an old one edits with undo', async () => {
        await host().getByText('Daily reviews', { exact: true }).click();
        assert.equal(await host().locator('[data-key=dailies] li').count(), 32);
        await host().locator('[data-key=dailies] li button').last().click();
        await page.locator('#reviewToImprove').fill('start earlier');
        await page.locator('dialog[open]').getByRole('button', { name: 'Save review' }).click();
        let rows = await read('dailyReviews_v1');
        assert.equal(rows.length, 32); assert.equal(rows[0].toImprove, 'start earlier'); assert.ok(rows[0].editedAt);
        await undo();
        assert.equal((await read('dailyReviews_v1'))[0].toImprove, '');
        await host().locator('.fx-head [data-act=daily]').click();
        await page.locator('#reviewWentWell').fill('steady');
        await page.locator('#reviewWentWell').press('Control+Enter');
        rows = await read('dailyReviews_v1');
        assert.equal(rows.length, 33); assert.equal(rows.at(-1).date, '2027-01-13');
    });
    await check('distractions keep earlier days, take a reason, show hours and undo', async () => {
        await start();
        await host().getByRole('button', { name: 'Distractions', exact: true }).click();
        assert.match(await shown(), /Most distractions start around/);
        await host().getByRole('button', { name: 'Log distraction' }).click(); await page.clock.runFor(100);
        assert.equal((await read('distractions_v1')).log.length, 2);
        await host().getByRole('button', { name: 'Add a reason' }).first().click();
        await page.keyboard.type('phone'); await page.keyboard.press('Enter'); await page.clock.runFor(100);
        assert.equal((await read('distractions_v1')).log.find(d => d.reason)?.reason, 'phone');
        await host().getByRole('button', { name: 'Remove distraction' }).first().click();
        assert.equal((await read('distractions_v1')).log.length, 1);
        assert.equal((await read('distractions_v1')).count, 0, 'the count covers today only');
        await undo(); await undo(); await undo();
        assert.equal((await read('distractions_v1')).log.length, 1);
    });
    await check('a weekly review stores facts, keeps them after a correction and versions its answers', async () => {
        await start(1440, { study_sessions_v1: fixtures().study_sessions_v1.filter(s => s.start > at('2027-01-10', '00:00')) });
        const panel = host().locator('[data-review]');
        await panel.locator('[name=workedWell]').fill('Mornings');
        await panel.getByRole('button', { name: 'Save review' }).click();
        let r = (await read('study_week_reviews_v1'))[0];
        assert.deepEqual([r.id, r.facts.totalSec, r.answers.workedWell, r.versions.length], ['2027-01-11', 6000, 'Mornings', 1]);
        assert.equal((await read('analyticsState_v4')).weeklyReview.workedWell, 'Mornings');
        await run(() => Study.sessions.correct('a', { durationSec: 1800 })); await page.clock.runFor(100);
        assert.match(await panel.innerText(), /1h 40m when saved, 1h 10m now/);
        assert.equal((await read('study_week_reviews_v1'))[0].facts.totalSec, 6000);
        await panel.locator('[name=improve]').fill('Sleep');
        await panel.getByRole('button', { name: 'Save changes' }).click();
        r = (await read('study_week_reviews_v1'))[0];
        assert.deepEqual([r.versions.length, r.versions[0].answers.improve, r.answers.improve, r.facts.totalSec], [2, '', 'Sleep', 6000]);
        await undo();
        assert.equal((await read('study_week_reviews_v1'))[0].answers.improve, '');
    });
    await check('typing is kept as a draft for its week, and old answers become the first row once', async () => {
        await start(1440, { analyticsState_v4: { currentWeekSessions: [], dailyHistory: [], weeklyReview: { workedWell: 'Old words', improve: '', focus: '' } } });
        const panel = host().locator('[data-review]');
        assert.equal(await panel.locator('[name=workedWell]').inputValue(), 'Old words');
        await panel.locator('[name=focus]').fill('Graphs'); await page.clock.runFor(1200);
        const r = (await read('study_week_reviews_v1'))[0];
        assert.deepEqual([r.facts, r.answers.workedWell, r.answers.focus], [null, 'Old words', 'Graphs']);
        await reload();
        assert.equal(await panel.locator('[name=focus]').inputValue(), 'Graphs');
        assert.equal((await read('study_week_reviews_v1')).length, 1);
    });
    await check('the review moves to the top on the last two days and can review last week early', async () => {
        const top = () => run(() => !!document.querySelector('[data-feature=F10] .f10-main [data-review]'));
        assert.equal(await top(), false);
        await start(1440, {}, 'dark', '2027-01-16T10:00:00');
        assert.equal(await top(), true);
        await start(1440, {}, 'dark', '2027-01-11T10:00:00');
        assert.equal(await run(() => document.querySelector('[data-review]').dataset.review), '2027-01-04');
        await host().locator('[data-week="2027-01-11"][aria-pressed]').click();
        assert.equal(await run(() => document.querySelector('[data-review]').dataset.review), '2027-01-11');
    });
    await check('target proposals go through Study.targets.accept and undo as one', async () => {
        await start();
        if (!(await run(() => !!Study.targets.accept))) assert.equal(await host().locator('.f10-proposals').count(), 0, 'no control without F11');
        await run(() => {
            Study.targets.suggest = start => Study.links.dismissed('target:s-cse205:' + start) ? [] : [{ key: 'target:s-cse205:' + start, subjectId: 's-cse205', from: 7, to: 8, rule: 'steady', data: { weeks: [9, 9, 9] } }];
            Study.targets.accept = (x, start, value = x.to) => Study.undo.run('accept', () => Study.targets.setWeek(start, x.subjectId, value));
            window.renderSessionLog();
        });
        await page.clock.runFor(100);
        await host().getByRole('button', { name: 'Accept CSE205 target' }).click();
        assert.equal((await read('study_week_targets_v1'))['2027-01-18']['s-cse205'], 8);
        await undo(); await page.clock.runFor(100);
        assert.equal((await read('study_week_targets_v1') || {})['2027-01-18'], undefined);
        assert.equal(await host().locator('.f10-proposals').count(), 1);
    });
    await check('legacy names forward, and records list milestones and timer stats', async () => {
        await run(() => { filterNotesBySubject('CSE205'); findNotes(); moreNotes(); renderSessionLog(); renderTimerHistory(); renderMilestones(); updatePomodoroStats(); loadWeeklyReview(); updateCharCount(); renderSubjectNotes(); });
        await host().getByText('Milestones', { exact: true }).click();
        assert.match(await shown(), /Task Champion/);
        await host().getByText('Timer stats', { exact: true }).click();
        assert.match(await shown(), /Average rating/i);
        await run(() => { quickNotes; deleteNote(101); });
        assert.equal((await read('quickNotes_v1')).length, 0);
        await undo();
    });
    await check('a removed or renamed record stays usable, and opening one finds it', async () => {
        await start();
        await run(() => Study.subjects.rename('s-cse205', 'CSE205A')); await page.clock.runFor(200);
        assert.match(await item('a').innerText(), /CSE205A/);
        await undo(); await page.clock.runFor(200);
        await run(() => Study.open({ kind: 'note', id: 101 })); await page.clock.runFor(200);
        assert.equal(await run(() => document.activeElement.dataset.ref), 'note:101');
    });
    await check('Plan next week opens the schedule on that week with the planner', async () => {
        await start();
        await host().locator('[data-review]').getByRole('button', { name: 'Save review' }).click();
        const button = host().locator('[data-review] [data-act=plan]');
        if (!(await run(() => Study.replaced.has('F02')))) return assert.equal(await button.count(), 0);
        await button.click(); await page.clock.runFor(600);
        assert.equal(await run(() => document.body.dataset.activeSub), 'schedule');
    });
    await check('a new week keeps every session and review, with Monday and Sunday starts', async () => {
        for (const [weekStart, before, after] of [['monday', '2027-01-17T23:58:00', '2027-01-18'], ['sunday', '2027-01-16T23:58:00', '2027-01-17']]) {
            await start(1440, { settings_v4: { dailyGoal: 2, weekStart } }, 'dark', before);
            const ids = (await sessions()).map(s => s.id).sort();
            await page.clock.runFor(5 * 60000); await reload();
            assert.equal(await run(() => Study.week().from), after);
            assert.deepEqual((await sessions()).map(s => s.id).sort(), ids);
            assert.match(await shown(), /Nothing recorded this week yet/);
            assert.ok(await item('a').count(), 'last week stays on the timeline');
        }
    });
    await check('a second load writes nothing', async () => {
        await start();
        const dump = () => run(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => !k.startsWith('v8_last') && k !== 'marksState_v1' && !k.startsWith('hub-idx')).sort()));
        const first = await dump();
        await reload();
        const second = await dump();
        assert.deepEqual(Object.keys({ ...first, ...second }).filter(k => first[k] !== second[k]), []);
    });
    await check('empty state offers Start and Log time, with no check panel', async () => {
        await start(1440, { study_sessions_v1: [], quickNotes_v1: [], dailyReviews_v1: [], distractions_v1: { count: 0, date: null, log: [] }, analyticsState_v4: { currentWeekSessions: [], dailyHistory: [], weeklyReview: {} } });
        const t = await shown();
        assert.match(t, /Finished sessions appear here/);
        assert.doesNotMatch(t, /Check your record/i);
        assert.equal(await host().locator('.f10-timeline [data-act=start]').count(), 1);
    });
    await check('390 and 820 px fit, targets are 44 px, and Correct opens a sheet on a phone', async () => {
        for (const width of [390, 820, 1440]) {
            await start(width, {}, 'light');
            assert.ok(await run(() => document.documentElement.scrollWidth <= innerWidth), width + ' scrolls sideways');
        }
        await start(390);
        // The kit gives .small buttons 34 px for a mouse and 44 px for touch.
        const small = await run(() => [...document.querySelectorAll('[data-feature=F10] :is(button:not(.small),input:not([type=checkbox]),select,textarea,summary)')].filter(el => el.offsetParent && el.getBoundingClientRect().height < 43.5).map(el => el.className + ' ' + el.textContent.slice(0, 20)));
        assert.deepEqual(small, []);
        await item('a').getByRole('button', { name: 'Correct CSE205 session' }).click();
        const sheet = page.locator('dialog[open]');
        await sheet.locator('[name=minutes]').fill('45');
        await sheet.getByRole('button', { name: 'Save correction' }).click();
        assert.equal((await sessions()).find(s => s.id === 'a').durationSec, 2700);
    });
    await check('no page errors, native dialogs or key clashes', async () => {
        assert.deepEqual(errors, []); assert.equal(dialogs, 0);
        assert.deepEqual(await run(() => Study.keys.clashes), []);
    });
    await browser.close();
    console.log(results.filter(Boolean).length + '/' + results.length + ' passed');
    process.exitCode = results.every(Boolean) ? 0 : 1;
})();
