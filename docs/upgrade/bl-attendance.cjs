// Backlog checks for attendance: the link to Schedule (D22) and the figures (D20).
const { start, suite, assert, chromium, data, block } = require('./bl-fixture.cjs');
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), base = data();
    const app = await start(browser), { page, run, tick } = app, KEY = 'attendanceState_v1', F = '[data-feature=F06] ';
    const course = (id, name, present, held, more = {}) => ({ id, name, present, total: held, goal: 75, currentPresent: present, currentTotal: held, futureTotal: 0, history: [], ...more });
    const state = (subjects, more = {}) => ({ [KEY]: { subjects, timetable: {}, dayLog: {}, makeups: {}, scheduleLinkV: 1, ...more } });
    const week = (...slots) => ({ scheduleState_v4: { currentDay: 'wednesday', slotsByDay: { wednesday: slots } } });
    const cls = (id, time, activity, more = {}) => block(id, time, activity, 'class', { classType: 'L', ...more });
    const seed = async extra => { await app.seed(extra); await app.view('attendance'); };
    const click = async sel => { await page.locator(sel).first().click(); await tick(); };
    const saved = () => app.store(KEY), link = async i => (await saved()).subjects[i].scheduleLink;
    const row = id => `[data-ref="course:${id}"]`, text = sel => page.locator(sel).first().innerText().then(t => t.replace(/\s+/g, ' '));
    const lastToast = async () => (await app.toast()).at(-1) || '';
    const yoga = [cls('y1', '09:00-10:00', 'YOGA'), cls('y2', '14:00-15:00', 'YOGA'), cls('w1', '11:00-12:00', 'SKYTEST')];

    // ---------- D22 ----------

    await check('BL-D22 records saved before the link keep their classes, shown as linked, and a second load writes nothing', async () => {
        await seed(); const s = await saved();
        assert.deepEqual([s.scheduleLinkV, s.subjects.map(c => c.scheduleLink)], [1, ['on', 'on', 'on']]);
        assert.match(await text(F + row(1)), /Linked to Schedule, 2 classes a week/);
        assert.equal(await run(() => Study.attendance.outlook(1).source), 'schedule');
        const raw = await run(k => localStorage.getItem(k), KEY); await app.reload(); assert.equal(await run(k => localStorage.getItem(k), KEY), raw);
    });
    await check('BL-D22 old records link only the courses that Schedule classes matched, dated classes and chosen courses included', async () => {
        await seed({ ...week(yoga[0], cls('w9', '16:00-17:00', 'Seminar')), study_schedule_dates_v1: { days: { '2027-01-20': { blocks: [cls('d1', '12:00-13:00', 'MTH401')] } } },
            [KEY]: { subjects: [course(1, 'SKYTEST', 5, 6), course(2, 'MTH401', 5, 6), course(3, 'YOGA: Club', 5, 6, { archived: true }), course(4, 'PHY110', 5, 6)], timetable: {}, dayLog: {}, makeups: {}, blockPrefs: { w9: { tracked: true, courseId: 4 } } } });
        assert.deepEqual((await saved()).subjects.map(c => c.scheduleLink || ''), ['', 'on', 'on', 'on']);
    });
    await check('BL-D22 a restored backup from before the link keeps its classes too', async () => {
        await seed(state([])); await run(old => { localStorage.setItem('attendanceState_v1', JSON.stringify(old)); Study.refresh(['attendanceState_v1', 'scheduleState_v4']); }, base[KEY]); await tick();
        const s = await saved(); assert.deepEqual([s.scheduleLinkV, s.subjects.map(c => c.scheduleLink)], [1, ['on', 'on', 'on']]); assert.equal(await page.locator(F + '.f06-class').count(), 2);
    });
    await check('BL-D22 an unrelated class with the same name is not joined, and the course asks once in its row', async () => {
        await seed({ ...week(...yoga), ...state([course(9, 'YOGA: My own weekend club', 0, 0), course(1, 'SKYTEST', 14, 20, { scheduleLink: 'on' })]) });
        assert.match(await text(F + row(9)), /Use YOGA classes from Schedule here\? Schedule has 2 classes a week\. The budget leaves them out until you choose\./);
        assert.equal(await page.locator(F + '.f06-choice').count(), 1);
        assert.equal(await page.locator(F + '.f06-class').count(), 1);
        assert.match(await text(F + '[data-do=confirm]'), /Confirm 1 present/);
        assert.match(await text(F + '.f06-checkin'), /YOGA is in Schedule but not linked yet, so its classes are left out/);
        assert.deepEqual(await run(() => { const o = Study.attendance.outlook(9); return [o.R, o.source]; }), [null, 'none']);
        assert.deepEqual(await run(() => Study.planner.unmarkedClasses('2027-01-06').map(b => b.courseId)), [1]);
        assert.doesNotMatch(await text(F + '.f06-courses'), /not tracked/);
        await click(F + '[data-choose]'); assert.equal(await run(() => document.activeElement.dataset.linkon), '9');
    });
    await check('BL-D22 Keep separate settles it: no question, no classes, and the answer can change later', async () => {
        await click(F + '[data-linkoff="9"]');
        assert.equal(await link(0), 'off'); assert.match(await lastToast(), /YOGA kept separate from Schedule/);
        assert.equal(await run(() => document.activeElement.dataset.expand), '9');
        assert.equal(await page.locator(F + '.f06-choice').count(), 0); assert.equal(await page.locator(F + '.f06-class').count(), 1);
        await app.reload(); await app.view('attendance'); assert.equal(await page.locator(F + '.f06-choice').count(), 0);
        await click(F + '[data-expand="9"]'); assert.match(await text(F + '.f06-facts'), /Schedule Kept separate Link/);
        await click(F + '[data-linkon="9"]'); assert.equal(await link(0), 'on'); assert.equal(await page.locator(F + '.f06-class').count(), 3);
        assert.match(await text(F + '.f06-facts'), /Linked to Schedule, 2 classes a week Unlink/);
        await app.undo(); assert.equal(await link(0), 'off');
    });
    await check('BL-D22 Unlink keeps recorded marks, names the course and is undoable', async () => {
        await seed(week(...yoga)); await click(F + '[data-do=confirm]'); const before = (await saved()).subjects[0];
        await click(F + '[data-expand="1"]'); await click(F + '[data-linkoff="1"]');
        const after = (await saved()).subjects[0]; assert.equal(after.scheduleLink, 'off');
        assert.deepEqual([after.currentPresent, after.currentTotal, after.history], [before.currentPresent, before.currentTotal, before.history]);
        assert.match(await lastToast(), /SKYTEST unlinked from Schedule\. Its marks stay/);
        assert.match(await text(F + '.f06-class.marked'), /SKYTEST/); assert.equal(await run(() => Study.attendance.outlook(1).R), null);
        assert.equal(await run(() => document.activeElement.dataset.expand), '1');
        await app.undo(); assert.equal(await link(0), 'on');
    });
    await check('BL-D22 courses tracked from the schedule are linked, and a course added by hand asks', async () => {
        await seed({ ...week(...yoga), ...state([]) }); await click(F + '[data-track] [type=submit]');
        assert.deepEqual((await saved()).subjects.map(c => c.scheduleLink), ['on', 'on']);
        await seed(state([])); await click(F + '[data-do=add]');
        await page.locator('dialog[open] select[name=code]').selectOption('SKYTEST'); await click('dialog[open] footer .primary');
        const s = await saved(); assert.deepEqual([s.subjects.length, s.subjects[0].scheduleLink, s.scheduleLinkV], [1, undefined, 1]);
        assert.equal(await page.locator(F + '.f06-choice').count(), 1);
        await app.reload(); await app.view('attendance'); assert.equal(await page.locator(F + '.f06-choice').count(), 1);
    });
    await check('BL-D22 the first course of a new record still asks after a reload', async () => {
        await seed({ [KEY]: null }); await click(F + '[data-do=add]');
        await page.locator('dialog[open] select[name=code]').selectOption('SKYTEST'); await click('dialog[open] footer .primary');
        await app.reload(); await app.view('attendance'); assert.equal(await link(0), undefined); assert.equal(await page.locator(F + '.f06-choice').count(), 1);
    });
    await check('BL-D22 a new code asks again', async () => {
        await seed(); await click(F + '[data-expand="1"]'); await page.locator(F + '[data-edit="f06c:1:code"]').click(); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type('MTH401X'); await page.keyboard.press('Enter'); await tick();
        assert.deepEqual([(await saved()).subjects[0].name, await link(0)], ['MTH401X: Sky Studies', undefined]); assert.match(await lastToast(), /SKYTEST code changed to MTH401X/);
        await app.undo(); assert.equal(await link(0), 'on');
    });
    await check('BL-D22 the class menu changes the course after a choice, before and after a mark', async () => {
        await seed({ ...week(yoga[2]), ...state([course(1, 'SKYTEST: Theory', 0, 0, { scheduleLink: 'on' }), course(4, 'SKYTEST: Lab', 0, 0, { scheduleLink: 'on' })]) });
        await click(F + '[data-which=w1][data-course="4"]'); assert.equal((await saved()).blockPrefs.w1.courseId, 4);
        assert.match(await lastToast(), /SKYTEST Lab takes the class on Wednesday 11:00/);
        await click(F + '[data-classmore=w1]'); await page.getByRole('menuitem', { name: /Change course to SKYTEST Theory/ }).click(); await tick();
        assert.equal((await saved()).blockPrefs.w1.courseId, 1); assert.equal(await run(() => document.activeElement.dataset.id), 'w1');
        await click(F + '[data-do=confirm]'); await click(F + '[data-classmore=w1]'); await page.getByRole('menuitem', { name: /Change course to SKYTEST Lab.*This mark stays/ }).click(); await tick();
        const s = await saved(); assert.deepEqual([s.blockPrefs.w1.courseId, s.dayLog['2027-01-13'].classes[0].subjectId, s.subjects.map(c => c.history.length)], [4, 1, [1, 0]]);
        assert.equal(await run(() => Study.attendance.day('2027-01-20')[0].courseId), 4);
    });
    await check('BL-D22 an unlinked choice does not pass its class to another course', async () => {
        await run(() => Study.actions.for('course', 4).find(a => a.id === 'f06-unlink').run()); await tick();
        assert.deepEqual(await run(() => Study.attendance.day('2027-01-20').length), 0);
    });
    await check('BL-D22 the explanation shows once and stays in settings, and the old list has its line', async () => {
        const at = new Date('2027-01-06T17:00:00').getTime();
        await seed({ ...week(...yoga), [KEY]: { ...base[KEY], timetable: { 3: [{ id: 2, time: '12:00' }] }, dayLog: { '2027-01-06': { at, classes: [] } } } });
        assert.match(await text(F + '.f06-help'), /Schedule holds your week\. Attendance holds what happened\./);
        await click(F + '[data-do=helped]'); await app.reload(); await app.view('attendance'); assert.equal(await page.locator(F + '.f06-help').count(), 0);
        await click(F + 'details[data-key=settings] summary'); assert.match(await text(F + '.f06-settings'), /unlinking keeps every mark/);
        await click(F + 'details[data-key=old] summary'); assert.match(await text(F + 'details[data-key=old]'), /a weekly list kept apart from Schedule/);
    });
    await check('BL-D22 the check-in on Today leads to the question, which fits every width', async () => {
        await app.seed({ ...week(...yoga), ...state([course(9, 'YOGA: ' + 'My own weekend club for long names '.repeat(3), 0, 0), course(1, 'SKYTEST', 14, 20, { scheduleLink: 'on' })]) });
        await run(() => Study.attendance.openCheckIn()); await tick(); await click('dialog[open] [data-choose]'); await tick(600);
        assert.deepEqual(await run(() => [document.body.dataset.activeSub, document.activeElement.dataset.linkon, document.querySelectorAll('dialog[open]').length]), ['attendance', '9', 0]);
        for (const width of [390, 820, 1024, 1440]) { await page.setViewportSize({ width, height: 844 }); await tick(); assert.deepEqual(await run(() => [document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll('.f06-choice *')].filter(e => e.getBoundingClientRect().right > innerWidth).length]), [0, 0], String(width)); }
        await page.setViewportSize({ width: 1440, height: 960 });
    });
    await check('BL-D22 Use schedule on a weekday links the undecided courses of its old list', async () => {
        await seed({ ...week(...yoga), ...state([course(1, 'SKYTEST', 5, 6), course(2, 'YOGA', 5, 6, { scheduleLink: 'off' })], { timetable: { 3: [{ id: 1, time: '11:00' }, { id: 2, time: '09:00' }] } }) });
        await click(F + '[data-do=useall]'); assert.deepEqual((await saved()).subjects.map(c => c.scheduleLink), ['on', 'off']); assert.match(await lastToast(), /Wednesday uses Schedule/);
    });

    // ---------- D20 ----------

    const budget = async (present, held, left, goal) => {
        await seed(state([course(1, 'SKYTEST', present, held, { goal, futureTotal: left, total: held + left, scheduleLink: 'off' })]));
        if (!await page.locator(F + '.f06-more').count()) await click(F + '[data-expand="1"]');
        return (await text(F + row(1))).replace(/ \d+ recorded class.*$/, '');
    };
    await check('BL-D20 8 of 10 at 85% with 10 left can miss 1, and says nothing against it', async () => {
        const t = await budget(8, 10, 10, 85); assert.match(t, /80\.0%/); assert.match(t, /Can miss 1 of 10 left, if you attend the other 9\. Attend the next 4 to reach 85%/); assert.doesNotMatch(t, /not reachable/);
    });
    await check('BL-D20 17 of 20 at 85% is exactly at the goal', async () => {
        assert.match(await budget(17, 20, 0, 85), /85\.0%.*The next miss drops it below 85%/);
        assert.match(await budget(17, 20, 20, 85), /Can miss 3 of 20 left, if you attend the other 17/);
        assert.equal(await run(() => Study.attendance.outlook(1).below), false);
    });
    await check('BL-D20 2 of 10 at 85% is not reachable and names the best possible', async () => {
        const t = await budget(2, 10, 10, 85); assert.match(t, /85% not reachable\. Best possible 60\.0%/); assert.doesNotMatch(t.split('Goal 75%')[0], /Can miss/);
    });
    await check('BL-D20 skip cases: none, some and all of the classes left', async () => {
        assert.match(await budget(15, 20, 4, 75), /Can miss 1 of 4 left/); assert.match(await budget(6, 8, 1, 75), /Attend all 1 left/); assert.match(await budget(20, 20, 5, 75), /Can miss all 5 left/);
    });
    await check('BL-D20 100% and decimal goals', async () => {
        assert.match(await budget(10, 10, 5, 100), /Attend all 5 left/); assert.match(await budget(9, 10, 5, 100), /100% not reachable\. Best possible 93\.3%/); assert.match(await budget(9, 10, 0, 100), /100% not reachable after a miss/);
        assert.match(await budget(33, 40, 0, 82.5), /The next miss drops it below 82\.5%/); assert.match(await budget(32, 40, 40, 82.5), /Can miss 6 of 40 left/);
    });
    await check('BL-D20 0 of 0 says No classes yet everywhere, the goal steps included', async () => {
        const t = await budget(0, 0, 0, 75); assert.match(t, /No classes yet/); assert.doesNotMatch(t, /0\.0%|Can miss 0|Not reachable/);
        assert.deepEqual(await page.locator(F + '.f06-ladder button span').allInnerTexts(), Array(4).fill('No classes yet'));
        assert.match(await text(F + '.fx-head'), /No classes yet in 1 course/); assert.equal(await run(() => Study.attendance.outlook(1).risk), false);
    });
    await check('BL-D20 a miss changed to duty leave moves one class, and the rule is stated', async () => {
        await seed({ ...week(yoga[2]), ...state([course(1, 'SKYTEST', 14, 20, { scheduleLink: 'on' })]) });
        await click(F + '[data-id=w1] [data-set=absent]'); await click(F + '[data-do=confirm]'); await click(F + '[data-expand="1"]');
        assert.match(await text(F + '.f06-facts'), /14 attended, 0 duty leave, 7 missed, 21 held/);
        await click(F + '[data-id=w1] [data-set=duty]'); assert.match(await text(F + '.f06-facts'), /14 attended, 1 duty leave, 6 missed, 21 held/);
        await click(F + 'details[data-key="calc-1"] summary'); const t = await text(F + '.f06-calc');
        assert.match(t, /Attended 14 and duty leave 1 make 15\. Held is 21, so 6 missed and attendance is 71\.4%/); assert.match(t, /Duty leave counts as attended\. The class stays in classes held and is not a miss\./);
        assert.deepEqual(await run(() => { const n = Study.attendance.numbers(1); return [n.percent.toFixed(2), n.held, n.present, n.duty, n.missed, Study.attendance.numbers(404)]; }), ['71.43', 21, 14, 1, 6, null]);
        await app.undo(); assert.match(await text(F + '.f06-facts'), /0 duty leave, 7 missed/);
    });
    finish(app); await browser.close();
})();
