// Backlog checks for the portal import in Marks: D19. bl-marks.cjs covers the rest.
// STUDY_FILE=/tmp/marks.html node docs/upgrade/bl-marks2.cjs
const { assert, chromium, start, suite } = require('./bl-fixture.cjs');
const { check, finish } = suite();
const portal = (code, name, parts) => `${code} : ${name}\n` + parts.map(([label, scored, total, weight]) => `${label}\nMarks Obtained : ${scored} / ${total}\nWeighted Marks : ${scored} / ${weight ?? total}`).join('\n') + '\n';
const mth = ete => portal('MTH401', 'Discrete Mathematics', [['Attendance', 4, 5], ['CA', 20, 25], ['Mid Term', 12, 20], ['End Term', ete, 50]]);
const oop = portal('CSE202', 'OOP', [['Attendance', 5, 5], ['CA', 20, 25], ['Mid Term', 'Awaited', 20], ['End Term', 'Awaited', 50]]);
const cse = portal('CSE101', 'Programming', [['Attendance', 5, 5], ['CA', 22, 25], ['Mid Term', 10, 20], ['End Term', 31, 50]]);

(async () => {
    const browser = await chromium.launch();
    let app;
    try {
        app = await start(browser);
        const { page, run, tick } = app;
        const flat = t => t.replace(/\s+/g, ' ').trim(), dialog = () => page.locator('dialog[open]').last(), said = async () => flat(await dialog().innerText());
        const raw = () => run(() => localStorage.marksState_v1), toast = async () => (await app.toast()).at(-1) || '';
        const find = async code => (await app.store('marksState_v1')).semesters.flatMap(t => t.subjects.map(c => ({ ...c, term: t.name }))).filter(c => c.name.startsWith(code));
        const scores = async code => (await find(code))[0].components.map(p => p.scored);
        const paste = async (t, term) => { if (await page.locator('dialog[open]').count()) { await page.keyboard.press('Escape'); await tick(700); } await app.view('marks'); await page.locator('[data-do=paste]').first().click(); await tick(); if (term) await dialog().locator('[data-i=term]').selectOption(term); await dialog().locator('textarea').fill(t); await tick(); };
        const button = async t => { await dialog().locator('footer button', { hasText: t }).click(); await tick(700); };
        const box = label => dialog().locator('.f07-diff', { hasText: label }).locator('input');

        await check('BL-D19.1 marks above the maximum, below 0 or not a number are flagged and cannot be applied', async () => {
            const was = await raw();
            await paste(portal('MTH401', 'Discrete Mathematics', [['CA', 60, 25], ['Mid Term', -3, 20], ['End Term', 'AB', 50]]));
            const t = await said(); assert.match(t, /CA Above its maximum of 25\. It is left out until you correct it/); assert.match(t, /Mid Term A mark cannot be below 0/); assert.match(t, /End Term Not a number/); assert.equal(await dialog().locator('.f07-diff').count(), 0);
            await button('Apply'); assert.equal(await raw(), was); assert.match(await toast(), /Nothing was ticked/);
        });
        await check('BL-D19.1 a corrected mark can be applied, and the rest is left out by name', async () => {
            await paste(portal('MTH401', 'Discrete Mathematics', [['CA', 60, 25], ['End Term', 70, 50]]));
            const fix = dialog().locator('[data-fix]').first(); await fix.fill('26'); await fix.press('Enter'); await tick(); assert.match(await said(), /Above its maximum of 25/); assert.equal(await fix.getAttribute('aria-invalid'), 'true');
            await fix.fill('22/25'); await fix.press('Enter'); await tick(); assert.match(await said(), /fills 1 mark CA Corrected.*CA 22\/25 Unticked/); assert.match(await run(() => document.activeElement.dataset.fix), /^0:0$/);
            await button('Apply'); assert.deepEqual(await scores('MTH401'), [4, 22, null, null]); assert.match(await toast(), /Portal marks added to MTH401 in Term 2\. 1 mark left out, because it needs a correction/); await app.undo(); assert.deepEqual(await scores('MTH401'), [4, null, null, null]);
        });
        await check('BL-D19.2 the same course twice waits for a choice, and only that copy is used', async () => {
            const was = await raw(); await paste(mth(30) + mth(45)); assert.match(await said(), /MTH401 is in this text 2 times with different marks\. Choose the one to use/);
            await button('Apply'); assert.equal(await raw(), was); assert.match(await toast(), /Choose which copy of MTH401 to use first/); assert.equal(await run(() => document.activeElement.dataset.copy), 'MTH401');
            await dialog().getByLabel('Copy 1').check(); await tick(); await button('Apply'); assert.deepEqual(await scores('MTH401'), [4, 20, 12, 30]); assert.equal((await app.store('marksState_v1')).importLog[0].fields, 3); await app.undo();
            await paste(mth(30) + mth(45)); await dialog().getByLabel('Neither').check(); await tick(); await button('Apply'); assert.equal(await raw(), was); await page.keyboard.press('Escape'); await tick(700);
        });
        await check('BL-D19.2 a new course twice makes one course', async () => {
            await paste(oop + oop); assert.match(await said(), /The same marks again, so this copy is skipped/); await dialog().locator('[data-c=CSE202]').fill('4'); await button('Apply'); assert.equal((await find('CSE202')).length, 1); await app.undo();
        });
        await check('BL-D19.3 cut and incomplete lines are listed', async () => {
            await paste('MTH401 : Discrete Mathematics\nAttendance\nMarks Obtained : 4 / 5\nCA\nMarks Obtained : 20 / 25\nWeighted Marks : 20 / 25\nMid Term\nMarks Obt');
            assert.match(await said(), /2 lines not used.*MTH401 "Attendance, 4 \/ 5" the Weighted Marks line is missing.*MTH401 "Mid Term, Marks Obt" this line is cut off/); await button('Cancel');
        });
        await check('BL-D19.6 every course says which term changes and how, and what stays', async () => {
            await paste(mth(30) + oop + cse); let t = await said();
            assert.match(t, /MTH401: Discrete Mathematics Already in Term 2: fills 3 marks/); assert.match(t, /CSE202: OOP New course in Term 2/); assert.match(t, /CSE101: Programming Already in Term 1, not in Term 2\. Nothing ticked, so nothing changes/); assert.match(t, /Unticked changes, and marks missing from the text, stay as they are/);
            await box('CA 20/25').last().check(); await box('CA 20/25 → 22/25').check(); await tick(); assert.match(await said(), /Term 1 changes and not Term 2: replaces 1 mark/);
            await dialog().locator('[data-i=term]').selectOption('new'); await tick(); assert.match(await said(), /New course in Term 3/); await button('Cancel');
        });
        await check('BL-D19.5 the notice names courses and terms, and undo is exact', async () => {
            const was = await raw(); await paste(mth(30) + oop + cse); await box('CA 20/25 → 22/25').check(); await tick(); await dialog().locator('[data-c=CSE202]').fill('4'); await button('Apply');
            assert.match(await toast(), /Portal marks added to CSE101 in Term 1, and MTH401 and CSE202 in Term 2/); await app.undo(); assert.equal(await raw(), was);
        });
        const openLog = async () => { await app.view('marks'); await run(() => { document.querySelector('.f07-rules').open = true; }); await tick(); };
        await check('BL-D19.4 an import can be restored after a reload, with a preview, cancel and undo', async () => {
            await app.seed(); await paste(mth(30) + oop + cse); await box('CA 20/25 → 22/25').check(); await tick(); await dialog().locator('[data-c=CSE202]').fill('4'); await button('Apply');
            await app.view('marks'); await run(() => { document.querySelector('.f07-ledger').open = true; }); await tick(); const late = page.locator('[data-score="comp:222"]'); await late.fill('15'); await late.press('Enter'); await tick(500);
            await app.reload(); await openLog(); const was = await raw(); assert.match(flat(await page.locator('.f07-import').innerText()), /CSE101, MTH401, CSE202|MTH401, CSE202, CSE101/);
            await page.locator('[data-do=restore]').click(); await tick(); const t = await said();
            assert.match(t, /MTH401 in Term 2 CA 20\/25 → blank Mid Term 15\/20 → blank changed again after the import End Term 30\/50 → blank/); assert.match(t, /CSE101 in Term 1 CA 22\/25 → 20\/25/); assert.match(t, /CSE202 in Term 2 The course, added by the import, is deleted, with its 2 scores/);
            await button('Cancel'); assert.equal(await raw(), was); await page.locator('[data-do=restore]').click(); await tick(); await button('Restore');
            assert.deepEqual(await scores('MTH401'), [4, null, 15, null]); assert.deepEqual(await scores('CSE101'), [5, 20, 10, 31]); assert.equal((await find('CSE202')).length, 0); assert.match(await toast(), /Marks from before the [^.]*2027 import are back in MTH401 in Term 2, CSE101 in Term 1 and CSE202 in Term 2/);
            assert.match(flat(await page.locator('.f07-import').innerText()), /Restored/); assert.equal(await page.locator('[data-do=restore]').count(), 0); assert.notEqual(await app.focus(), ''); assert.ok(await run(() => document.activeElement !== document.body));
            await app.undo(); assert.equal(await raw(), was);
        });
        await check('BL-D19.4 a record from before this version restores the marks it kept', async () => {
            const s = await app.store('marksState_v1'), old = structuredClone(s.semesters[1].subjects[0].components); old[1].scored = 11;
            await app.seed({ marksState_v1: { ...s, importLog: [{ id: 'im-old', at: 1799000000000, courses: 1, fields: 1, previous: [{ id: 'ip', courseId: 21, components: old }] }] } }); await openLog();
            await page.locator('[data-do=restore]').click(); await tick(); assert.match(await said(), /SKYTEST in Term 2 CA 22\/25 → 11\/25/); await button('Restore'); assert.deepEqual(await scores('SKYTEST'), [5, 11, 16, 40]); await app.undo(); assert.deepEqual(await scores('SKYTEST'), [5, 22, 16, 40]);
        });
        await check('BL-D19 a merged retake at the attempt limit is not appliable', async () => {
            const s = await app.store('marksState_v1'); Object.assign(s.semesters[0].subjects[1], { attemptsBefore: 5 }); delete s.semesters[0].subjects[1].attemptsReview; await app.seed({ marksState_v1: s });
            await paste(portal('MTH165', 'Maths', [['Attendance', 5, 5], ['CA', 15, 25], ['End Term', 40, 100, 70]])); assert.match(await said(), /New attempt, ETE 40\/100 All 5 reappear attempts are used/); assert.equal(await dialog().locator('[data-t="0:a"]').isDisabled(), true); await button('Cancel');
        });
        await check('BL-D19 a mark that was saved above its maximum is pointed out in the ledger', async () => {
            const s = await app.store('marksState_v1'); Object.assign(s.semesters[1].subjects[1].components[1], { scored: 60, total: 25 }); await app.seed({ marksState_v1: s }); await app.view('marks'); await run(() => { document.querySelector('.f07-ledger').open = true; }); await tick();
            assert.match(flat(await page.locator('[data-ref="component:221"]').innerText()), /Not counted, because it is not from 0 to 25/);
        });
        await check('BL-D19 empty and unknown text change nothing', async () => {
            const was = await raw(); await paste('hello world'); assert.match(await said(), /No course found in this text/); await button('Apply'); assert.equal(await raw(), was); await page.keyboard.press('Escape'); await tick(700);
        });
    } finally { if (app) finish(app); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
