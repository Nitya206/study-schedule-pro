// Backlog checks for attendance, round 2: archived courses, named confirmations, words, targets, errors and colour.
const { start, suite, assert, chromium, data, block } = require('./bl-fixture.cjs');
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), base = data();
    const app = await start(browser), { page, run, tick } = app, KEY = 'attendanceState_v1', F = '[data-feature=F06] ';
    const seed = async extra => { await app.seed(extra); await app.view('attendance'); };
    const click = async sel => { await page.locator(sel).first().click(); await tick(); };
    const saved = () => app.store(KEY), text = sel => page.locator(sel).first().innerText().then(t => t.replace(/\s+/g, ' '));
    const lastToast = async () => (await app.toast()).at(-1) || '', count = sel => page.locator(sel).count();
    const press = async label => { await page.locator('dialog[open] footer button', { hasText: label }).click(); await tick(); };
    const active = () => run(() => { const e = document.activeElement; return { id: e.id, tag: e.tagName, name: e.getAttribute('name') || '', label: e.getAttribute('aria-label') || '', text: e.textContent.trim(), expand: e.dataset.expand || '', row: e.dataset.id || '' }; });
    const width = async w => { await page.setViewportSize({ width: w, height: w === 390 ? 844 : 960 }); await tick(); };
    const subjects = base[KEY].subjects, archived = (...ids) => ({ [KEY]: { ...base[KEY], subjects: subjects.map(c => ids.includes(c.id) ? { ...c, archived: true, archivedDate: '2027-01-12T10:00:00.000Z' } : c) } });
    // The fields in error, each with the message its description points at.
    const faults = () => run(() => [...document.querySelectorAll('[aria-invalid=true]')].filter(e => e.getClientRects().length).map(e => [e.name, (e.getAttribute('aria-describedby') || '').split(' ').map(id => document.getElementById(id)?.textContent || '').join(' ').trim()]));

    // ---------- Archived courses still in Schedule ----------

    await check('BL-D21 an archived course that Schedule still has is offered back, not tracked a second time', async () => {
        await seed(archived(1));
        assert.match(await text(F + '.f06-back'), /SKYTEST is archived, and its classes are still in your schedule\. Restore Not now/); assert.doesNotMatch(await text(F), /not tracked/i);
        assert.match(await text(F + '[data-id=w1]'), /Archived Restore Ignore/); assert.equal(await count(F + '[data-trackone],' + F + '[data-do=trackmore]'), 0);
        await click(F + '.f06-back [data-bringback="1"]');
        const s = await saved(); assert.deepEqual([s.subjects.length, s.subjects[0].archived, s.subjects[0].currentTotal, s.subjects[0].scheduleLink], [3, false, 20, 'on']);
        assert.match(await lastToast(), /SKYTEST restored/); assert.equal((await active()).expand, '1'); assert.equal(await count(F + '.f06-back'), 0);
        await app.undo(); assert.equal((await saved()).subjects[0].archived, true);
        await click(F + '[data-id=w1] [data-bringback="1"]'); assert.equal((await active()).row, 'w1'); assert.equal(await count(F + '[data-id=w1] .f06-set'), 1);
    });
    await check('BL-D21 Not now hides the offer, and several archived courses lead to the archive', async () => {
        await seed(archived(1)); await click(F + '.f06-back [data-do=noreturn]'); assert.equal(await count(F + '.f06-back'), 0); await app.reload(); await app.view('attendance'); assert.equal(await count(F + '.f06-back'), 0);
        await seed(archived(1, 2, 3)); assert.match(await text(F + '.f06-back'), /are archived, and their classes are still in your schedule/); assert.equal(await count(F + '[data-track]'), 0);
        await click(F + '.f06-back [data-do=archive]'); assert.ok(await page.locator(F + 'details[data-key=archived]').evaluate(d => d.open)); assert.equal((await active()).tag, 'SUMMARY');
    });
    await check('BL-D21 a subject without any course is still offered to track beside an archived one', async () => {
        await seed({ [KEY]: { ...base[KEY], subjects: [{ ...subjects[0], archived: true }] } });
        assert.match(await text(F + '[data-track]'), /PHY110.*MTH401/); assert.doesNotMatch(await text(F + '[data-track]'), /SKYTEST/); await click(F + '[data-track] [type=submit]');
        assert.deepEqual((await saved()).subjects.map(c => c.name.split(':')[0]).sort(), ['MTH401', 'PHY110', 'SKYTEST']);
    });
    await check('BL-D21 Add course says that a course of that name is archived', async () => {
        await seed(archived(1)); await click(F + '[data-do=add]'); await page.locator('dialog[open] [name=code]').selectOption('SKYTEST'); await click('dialog[open] footer .primary');
        assert.deepEqual(await faults(), [['title', 'Archived already. Restore it, or change this title']]); assert.equal((await active()).name, 'title');
    });

    // ---------- Archiving asks ----------

    await check('BL-D21 archiving asks by name and says what stays, and Cancel or Escape keeps the course', async () => {
        await seed(); await click(F + '[data-expand="1"]'); await click(F + '[data-archive="1"]');
        assert.match(await text('dialog[open]'), /Archive SKYTEST: Sky Studies\? Its 20 classes, marks and goal stay as they are\. You can restore it under Archived\. Its classes stay in Schedule, and Attendance stops asking about them\. Cancel Archive/);
        assert.equal((await active()).text, 'Cancel'); await page.keyboard.press('Escape'); await tick(); assert.ok(!(await saved()).subjects[0].archived); assert.equal(await run(() => document.activeElement.dataset.archive), '1');
        await click(F + '[data-archive="1"]'); await press('Archive'); assert.equal((await saved()).subjects[0].archived, true); assert.match(await lastToast(), /SKYTEST archived\. Its 20 classes are kept Undo/); assert.equal(await run(() => document.activeElement.dataset.ref), 'course:2');
        await app.undo(); assert.ok(!(await saved()).subjects[0].archived);
        await click(F + '[data-more="course:3"]'); await page.getByRole('menuitem', { name: 'Archive' }).click(); await tick(); assert.match(await text('dialog[open]'), /Archive PHY110: Physics\? Its goal and settings stay/); await press('Cancel');
    });

    // ---------- Names and words ----------

    await check('BL-G5 confirming a day names the courses', async () => {
        await seed(); await click(F + '[data-do=confirm]'); assert.match(await lastToast(), /Today saved\. SKYTEST and PHY110 present Undo/); await app.undo();
        await click(F + '[data-id=w5] [data-set=absent]'); await click(F + '[data-do=confirm]'); assert.match(await lastToast(), /Today saved\. SKYTEST present, PHY110 absent/);
        const cls = (id, h, c) => block(id, `${h}:00-${h}:50`, c, 'class', { classType: 'L' }), names = ['SKYTEST', 'SKYTEST', 'MTH401', 'PHY110', 'AAA101', 'BBB101'];
        await seed({ scheduleState_v4: { currentDay: 'wednesday', slotsByDay: { wednesday: names.map((c, i) => cls('n' + i, i + 10, c)) } }, [KEY]: { ...base[KEY], subjects: [...subjects, ...['AAA101', 'BBB101'].map((name, i) => ({ ...subjects[2], id: 8 + i, name }))] } });
        await click(F + '[data-do=confirm]'); assert.match(await lastToast(), /Today saved\. SKYTEST \(2\), MTH401, PHY110 and 2 more present/);
    });
    await check('BL-D22 a class type has the word that Schedule uses, and the stored value stays', async () => {
        await seed({ [KEY]: { ...base[KEY], timetable: { 3: [{ id: 3, time: '14:00', kind: 'P' }], 4: [{ id: 3, time: '14:00', kind: 'P' }] } } }); assert.match(await text(F), /Lab/); assert.doesNotMatch(await page.locator(F).first().textContent(), /Practical/);
        await click(F + '[data-do=extra]'); assert.deepEqual(await page.locator('dialog[open] [name=kind] option').evaluateAll(l => l.map(o => o.value + '=' + o.textContent)), ['L=Lecture', 'P=Lab', 'T=Tutorial', '=Other']); await press('Cancel');
        assert.equal((await saved()).timetable[3][0].kind, 'P');
        await app.seed(); await app.view('schedule'); assert.match(await text('[data-feature=F02]'), /Lab/);
    });
    await check('BL-J1 each course shows the colour of its subject', async () => {
        await seed(); const got = await run(() => [...document.querySelectorAll('[data-feature=F06] .f06-course')].map(r => { const probe = document.createElement('i'); probe.style.background = Study.subjects.color(r.querySelector('b').textContent.trim()); return getComputedStyle(r.querySelector('.f06-dot')).backgroundColor === probe.style.backgroundColor; }));
        assert.deepEqual(got, [true, true, true]); assert.equal(new Set(await page.locator(F + '.f06-course .f06-dot').evaluateAll(l => l.map(x => x.style.background))).size, 3); assert.equal(await count(F + '[data-id=w1] .f06-dot'), 1);
    });

    // ---------- Keyboard and phone ----------

    await check('BL-D33 the day arrows keep focus, on the page and in the sheet', async () => {
        await seed(); const prev = F + '[aria-label="Previous day"]';
        await page.locator(prev).focus(); await app.press('Enter', 'Enter'); assert.equal((await active()).label, 'Previous day'); assert.match(await text(F + '.f06-day h3'), /Mon, Jan 11/);
        await page.locator(F + '[aria-label="Next day"]').focus(); await app.press('Enter'); assert.equal((await active()).label, 'Next day'); await app.press('Enter'); await tick(500); assert.match(await text(F + '.f06-day h3'), /Today/); assert.equal((await active()).label, 'Previous day');
        await page.locator(F + '.f06-chip').first().focus(); await app.press('Enter'); await tick(500); assert.equal((await active()).tag, 'H3'); assert.match((await active()).text, /Jan 1[12]/);
        await click(F + '.f06-day [data-day="2027-01-13"]'); assert.equal((await active()).label, 'Previous day');
        await app.view('today'); await run(() => Study.attendance.openCheckIn()); await tick(); await page.locator('dialog[open] [aria-label="Previous day"]').focus(); await app.press('Enter'); assert.equal((await active()).label, 'Previous day'); assert.ok(await run(() => !!document.activeElement.closest('dialog'))); assert.equal(await run(() => { const ids = [...document.querySelectorAll('[id^=f06-prev]')].map(e => e.id); return ids.length - new Set(ids).size; }), 0);
        await page.keyboard.press('Escape'); await tick();
    });
    await check('BL-D33 at 390 px the marks table link lines up and course names are 44 px targets', async () => {
        await width(390); await seed(); await click(F + '[data-expand="1"]');
        const r = await run(() => { const b = document.querySelector('[data-feature=F06] [data-do=table]'), dd = b.closest('dd'), range = document.createRange(); range.selectNodeContents(b); return { off: Math.max(...[...range.getClientRects()].map(x => Math.abs(x.left - dd.getBoundingClientRect().left))), align: getComputedStyle(b).textAlign, low: Math.min(...[...document.querySelectorAll('[data-feature=F06] .f06-name')].map(e => e.getBoundingClientRect().height)), wide: document.documentElement.scrollWidth - innerWidth }; });
        assert.ok(['left', 'start'].includes(r.align), r.align); assert.ok(r.low >= 44, String(r.low)); assert.equal(r.wide, 0);
        await width(1440);
    });

    // ---------- Errors belong to their field ----------

    await check('BL-D33 Sync errors are tied to the fields they are about', async () => {
        await seed(); await click(F + '[data-expand="1"]'); await click(F + '[data-sync="1"]');
        const field = n => page.locator(`dialog[open] [name=${n}]`); await field('present').fill('30'); await tick(); const over = 'Attended and duty leave are more than held';
        assert.deepEqual(await faults(), [['present', over], ['held', over]]); await press('Save sync'); assert.equal((await active()).name, 'present'); assert.equal(await count('dialog[open]'), 1);
        await field('present').fill('15'); await field('held').fill('x'); await tick(); assert.deepEqual(await faults(), [['held', 'Use whole numbers']]); await field('present').focus(); await page.keyboard.press('Enter'); await tick(); assert.equal((await active()).name, 'held');
        await field('held').fill('21'); await tick(); assert.deepEqual(await faults(), []); assert.equal(await run(() => document.querySelectorAll('dialog[open] .f06-sync [aria-describedby]').length), 0); await press('Save sync'); assert.equal((await saved()).subjects[0].currentTotal, 21);
    });
    for (const w of [1440, 390]) await check(`BL-D33 Add course errors are tied to their field and move nothing at ${w}`, async () => {
        await width(w); await seed(); await click(F + '[data-do=add]'); await page.waitForTimeout(400);
        const field = n => page.locator(`dialog[open] [name=${n}]`), where = () => page.locator('dialog[open] :is(input,select)').evaluateAll(l => l.map(e => Math.round(e.getBoundingClientRect().top + e.closest('.st-body').scrollTop))), at = await where();
        await field('code').selectOption('SKYTEST'); await click('dialog[open] footer .primary'); assert.deepEqual(await faults(), [['title', 'Tracked already. Give this one another title']]); assert.equal((await active()).name, 'title'); assert.deepEqual(await where(), at);
        await field('title').fill('Lab'); await field('present').fill('9'); await field('held').fill('8'); await click('dialog[open] footer .primary'); assert.deepEqual(await faults(), [['present', 'Attended is more than held']]); assert.equal((await active()).name, 'present'); assert.deepEqual(await where(), at);
        await field('held').fill('9'); await click('dialog[open] footer .primary'); assert.equal((await saved()).subjects.at(-1).name, 'SKYTEST: Lab'); await width(1440);
    });
    await check('BL-D33 errors in the track list, an extra class and a planned absence are tied too', async () => {
        await seed({ [KEY]: { ...base[KEY], subjects: [] } }); await page.locator(F + '[name=p1]').fill('5'); await click(F + '[data-track] [type=submit]');
        const f = await faults(); assert.deepEqual(f.map(x => x[0]), ['p1', 'h1']); assert.match(f[0][1], /has more attended than held/); assert.equal((await active()).name, 'p1'); assert.match((await active()).label, /^Attended, [A-Z]+\d*$/);
        await seed(); await click(F + '[data-do=extra]'); await page.locator('dialog[open] [name=date]').fill('2027-01-20'); await page.locator('dialog[open] [name=type]').selectOption('present'); await click('dialog[open] footer .primary'); assert.deepEqual(await faults(), [['type', 'A future class can only be marked later']]); await press('Cancel');
        await click(F + '[data-do=plan]'); await page.locator('dialog[open] [name=from]').fill('2027-01-20'); await page.locator('dialog[open] [name=to]').fill('2027-01-18'); await tick(); assert.deepEqual(await faults(), [['to', 'The last day is before the first']]);
        await page.locator('dialog[open] [name=to]').fill('2027-01-20'); await tick(); assert.deepEqual(await faults(), []); for (const x of await page.locator('dialog[open] [data-pick]').all()) await x.uncheck(); await press('Save plan'); assert.match((await faults())[0][1], /Choose at least one class/); assert.ok(await run(() => !!document.activeElement.dataset.pick)); await press('Cancel');
    });

    // ---------- Looks ----------

    if (process.env.SHOTS) for (const theme of ['dark', 'light']) for (const w of [390, 1440]) {
        const long = { ...subjects[1], name: 'MTH401: Discrete Mathematics and its many applications in computer science' }, shot = n => page.screenshot({ path: `${process.env.SHOTS}/${n}-${w}-${theme}.png`, fullPage: n[0] !== 'd' });
        await width(w); await seed({ theme, [KEY]: { ...base[KEY], subjects: [{ ...subjects[0], archived: true }, long, subjects[2]] } }); await click(F + '[data-expand="2"]'); await shot('page');
        await click(F + '[data-archive="2"]'); await page.waitForTimeout(300); await shot('d-archive'); await press('Cancel');
        await click(F + '[data-do=add]'); await page.locator('dialog[open] [name=code]').selectOption('SKYTEST'); await click('dialog[open] footer .primary'); await page.waitForTimeout(300); await shot('d-add'); await press('Cancel');
        await click(F + '[data-do=syncall]'); await page.locator('dialog[open] input').first().fill('99'); await tick(); await page.waitForTimeout(300); await shot('d-sync');
    }
    finish(app); await browser.close();
})();
