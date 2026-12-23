// Backlog checks for attendance: names, confirmations, search, stable fields, focus and layout (D21).
const { start, suite, assert, chromium, data, block } = require('./bl-fixture.cjs');
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), base = data();
    const app = await start(browser), { page, run, tick } = app, KEY = 'attendanceState_v1', F = '[data-feature=F06] ';
    const seed = async extra => { await app.seed(extra); await app.view('attendance'); };
    const click = async sel => { await page.locator(sel).first().click(); await tick(); };
    const saved = () => app.store(KEY), text = sel => page.locator(sel).first().innerText().then(t => t.replace(/\s+/g, ' '));
    const lastToast = async () => (await app.toast()).at(-1) || '';
    const press = async label => { await page.locator('dialog[open] footer button', { hasText: label }).click(); await tick(); };
    const active = () => run(() => { const e = document.activeElement, r = e.closest('[data-ref]'); return { tag: e.tagName, ref: r?.dataset.ref || '', do: e.dataset.do || '', key: e.closest('details')?.dataset.key || '' }; });
    const subjects = base[KEY].subjects;
    const rich = { [KEY]: { ...base[KEY], subjects: subjects.map((c, i) => i ? c : { ...c, history: [{ id: 'h1', date: '2027-01-11T10:00:00.000Z', type: 'present', day: '2027-01-11', blockId: 'm1', time: '09:00', fut: 0 }] }), dayLog: { '2027-01-11': { at: 1, classes: [{ id: 'd1', subjectId: 1, type: 'present', blockId: 'm1', time: '09:00' }] } },
        makeups: { '2027-01-15': [{ id: 1, slot: 100001, time: '12:00', kind: 'L', room: '' }] }, makeupSeq: 1, plans: [{ id: 'p1', from: '2027-01-20', to: '2027-01-20', reason: 'Travel', blockIds: [], except: [] }] } };

    await check('BL-D21 deleting a course asks by name with its records, and Cancel keeps it', async () => {
        await seed(rich); await click(F + '[data-expand="1"]'); await click(F + '[data-delete="1"]');
        const t = await text('dialog[open]'); assert.match(t, /Delete SKYTEST: Sky Studies\?/); assert.match(t, /Attendance of 14 in 20 classes 1 marked class 1 extra class/); assert.match(t, /1 planned absence will no longer cover it/); assert.match(t, /undo a delete until you reload/);
        assert.equal(await run(() => document.activeElement.textContent), 'Cancel');
        await page.keyboard.press('Escape'); await tick(); assert.equal((await saved()).subjects.length, 3); assert.equal(await run(() => document.activeElement.dataset.delete), '1');
    });
    await check('BL-D21 Archive instead keeps the classes and says so', async () => {
        await click(F + '[data-delete="1"]'); await press('Archive instead');
        const c = (await saved()).subjects[0]; assert.deepEqual([c.archived, c.currentTotal, c.history.length], [true, 20, 1]);
        assert.match(await lastToast(), /SKYTEST archived\. Its 20 classes are kept/); assert.equal((await active()).ref, 'course:2');
        await app.undo(); assert.ok(!(await saved()).subjects[0].archived);
    });
    await check('BL-D21 Delete removes the course with its records, focus moves on, and undo restores all of it', async () => {
        const before = await saved(); if (!await page.locator(F + '[data-delete="1"]').count()) await click(F + '[data-expand="1"]');
        await click(F + '[data-delete="1"]'); await press('Delete course');
        const s = await saved(); assert.deepEqual([s.subjects.map(c => c.id), s.dayLog, s.makeups], [[2, 3], {}, {}]); assert.match(await lastToast(), /SKYTEST deleted/); assert.equal((await active()).ref, 'course:2');
        await app.undo(); assert.deepEqual(await saved(), before);
    });
    await check('BL-D21 focus reaches Add course when the last course leaves, and a neighbour after a restore', async () => {
        await seed({ [KEY]: { ...base[KEY], subjects: [subjects[2]] }, scheduleState_v4: null }); await click(F + '[data-expand="3"]'); await click(F + '[data-archive="3"]'); await press('Archive');
        assert.equal((await active()).do, 'add');
        await seed({ [KEY]: { ...base[KEY], subjects: subjects.map((c, i) => i ? { ...c, archived: true } : c) } });
        await click(F + 'details[data-key=archived] summary'); await click(F + '[data-restore="2"]'); assert.match(await lastToast(), /MTH401 restored/); assert.deepEqual((({ ref, key }) => [ref, key])(await active()), ['course:3', 'archived']);
        await click(F + 'details[data-key=archived] [data-delete="3"]'); assert.doesNotMatch(await text('dialog[open]'), /Archive instead/); await press('Delete course'); assert.match((await active()).ref, /^course:/);
    });
    await check('BL-D21 Undo day names the day and how many classes', async () => {
        await seed(); await click(F + '[data-do=confirm]'); await click(F + '[data-do=undoday]'); assert.match(await lastToast(), /2 classes unmarked on Wed, Jan 13/);
        await click(F + '[data-id=w1] [data-set=present]'); await click(F + '[data-id=w1] [data-set=present]'); await click(F + '[data-do=undo]'); assert.equal((await saved()).dayLog['2027-01-13'].classes.length, 2);
    });
    await check('BL-D21 notices name the record they change', async () => {
        await seed(rich); await click(F + '[data-expand="1"]');
        await click(F + '[data-unextra]'); assert.match(await lastToast(), /Extra SKYTEST class on Fri, Jan 15 removed/); await app.undo();
        await click(F + '[data-unplan]'); assert.match(await lastToast(), /Planned absence on Wed, Jan 20 removed/); await app.undo();
        await click(F + '[data-id=w5] [data-units]'); await page.getByRole('menuitem', { name: /Count as 1 class/ }).click(); await tick(); assert.match(await lastToast(), /PHY110 on Wednesday 14:00 counts as 1 class/);
        await click(F + '[data-classmore=w5]'); await page.getByRole('menuitem', { name: /Ignore this class/ }).click(); await tick(); assert.match(await lastToast(), /PHY110 on Wednesday 14:00 ignored every week/);
        await page.locator(F + '[data-edit="f06c:1:goal"]').click(); await page.keyboard.type('80'); await page.keyboard.press('Enter'); await tick(); assert.match(await lastToast(), /SKYTEST goal set to 80%/);
        await seed({ [KEY]: { ...base[KEY], timetable: { 3: [{ id: 2, time: '12:00' }, { id: 1, time: '13:00' }] } } }); await click(F + 'details[data-key=old] summary'); await click(F + '[data-oldremove="3|0"]');
        assert.match(await lastToast(), /MTH401 on Wednesday 12:00 removed/); assert.equal((await active()).ref, 'old:3-0');
    });
    await check('BL-D21 search finds the archive and opens it, archived courses included', async () => {
        await seed({ [KEY]: { ...base[KEY], subjects: subjects.map((c, i) => i ? c : { ...c, archived: true }) } }); await app.view('today');
        for (const words of ['archive', 'archive hub', 'attendance archive', 'archived courses']) {
            await run(() => openCommandPalette()); await page.locator('#commandInput').fill(words); await tick(); assert.match(await page.locator('#commandResults').innerText(), /Archived courses/, words); await page.keyboard.press('Escape'); await tick();
        }
        await run(() => openCommandPalette()); await page.locator('#commandInput').fill('attendance archive'); await tick(); await page.keyboard.press('Enter'); await tick(900);
        assert.equal(await run(() => document.body.dataset.activeSub), 'attendance'); assert.ok(await page.locator(F + 'details[data-key=archived]').evaluate(d => d.open));
        assert.deepEqual([(await active()).tag, (await active()).key], ['SUMMARY', 'archived']);
        assert.match(await run(() => Study.records.course.detail(attendanceState.subjects[0])), /^Archived\. 70\.0% attended/);
    });
    for (const width of [1440, 390]) await check(`BL-D21 errors move no field at ${width}`, async () => {
        const wide = width === 1440 ? app : await start(browser, { width }), p = wide.page, where = async sel => { await p.waitForTimeout(400); return p.locator(sel).evaluateAll(list => list.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top + (e.closest('.st-body')?.scrollTop ?? scrollY), r.width].map(Math.round); })); };
        const go = async extra => { await wide.seed(extra); await wide.view('attendance'); };
        await go(); await p.locator(F + '[data-do=syncall]').click(); await wide.tick();
        const fields = 'dialog[open] .f06-sync input', a = await where(fields);
        await p.locator(fields).first().fill('99'); await wide.tick(); assert.match(await p.locator('dialog[open] .f06-sync').first().innerText(), /more than held/); assert.deepEqual(await where(fields), a);
        await p.locator(fields).first().fill('15'); await wide.tick(); assert.deepEqual(await where(fields), a); await p.locator('dialog[open] .st-close').click(); await wide.tick();
        await p.locator(F + '[data-do=add]').first().click(); await wide.tick(); const form = 'dialog[open] :is(input,select)', b = await where(form);
        await p.locator('dialog[open] [name=code]').selectOption('SKYTEST'); await p.locator('dialog[open] [name=title]').fill('Lab'); await p.locator('dialog[open] [name=present]').fill('9'); await p.locator('dialog[open] footer .primary').click(); await wide.tick(); assert.match(await p.locator('dialog[open]').innerText(), /Attended is more than held/); assert.deepEqual(await where(form), b);
        await p.locator('dialog[open] .st-close').click(); await wide.tick();
        await p.locator(F + '[data-do=plan]').click(); await wide.tick(); const plan = 'dialog[open] .f06-plan input:not([type=checkbox]),dialog[open] .f06-plan [data-pick]', c = await where(plan);
        for (const x of await p.locator('dialog[open] [data-pick]').all()) await x.uncheck(); await p.locator('dialog[open] footer .primary').click(); await wide.tick(); assert.match(await p.locator('dialog[open]').innerText(), /Choose at least one class/); assert.deepEqual((await where(plan)).slice(0, 3), c.slice(0, 3));
        await p.locator('dialog[open] .st-close').click(); await wide.tick();
        await p.locator(F + '[data-expand="1"]').click(); await wide.tick(); await p.locator(F + '[data-edit="f06c:1:startPresent"]').click(); await wide.tick();
        const around = F + '.f06-facts dt,' + F + '.st-inline input', d = await where(around); await p.keyboard.press('ControlOrMeta+a'); await p.keyboard.type('99'); await p.keyboard.press('Enter'); await wide.tick();
        assert.match(await p.locator(F + '.st-inline .st-error').innerText(), /More than held/); assert.deepEqual(await where(around), d);
        const e = await p.locator(F + '.st-inline .st-error').boundingBox(); assert.ok(e.x >= 0 && e.x + e.width <= width); await p.keyboard.press('Escape');
        await go({ [KEY]: { ...base[KEY], subjects: [] } }); const t = F + '[data-track] :is(input,button)', f = await where(t);
        await p.locator(F + '[name=p0]').fill('9'); await p.locator(F + '[data-track] [type=submit]').click(); await wide.tick(); assert.match(await p.locator(F + '[data-track] [role=alert]').innerText(), /more attended than held/); assert.deepEqual(await where(t), f);
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
        if (wide !== app) { assert.deepEqual(wide.errors, []); await wide.close(); }
    });
    finish(app); await browser.close();
})();
