// Backlog checks, round 3, for exams with Marks: a retake exam reaches its attempt and never the first sitting (P1, D17, D14).
// STUDY_FILE=/tmp/marks.html node docs/upgrade/bl-exams4.cjs
const { assert, chromium, data, course, theory, start, suite } = require('./bl-fixture.cjs');
const FAILS = theory([4, 5], [10, 25], [4, 20], [8, 50]);
const re = (id, more = {}) => ({ id, subject: 'MTH401', subjectId: 's-mth401', name: 'Reappear End Term (Theory)', date: '2027-02-10', time: null, cat: 'reappear', kind: 'end', mode: 'theory', v: 2, topics: [], ...more });
const link = (exam, kind, id) => ({ id: 'ln-' + exam + id, type: 'exam-component', from: { kind: 'exam', id: exam }, to: { kind, id }, createdAt: 1 });
const at = (id, kind, scored = null) => ({ id, kind, papers: { ete: { scored, total: scored === null ? null : 100 } }, source: 'entered', createdAt: 1 });
const FILL = () => { let cur = ''; for (let s = 1 << 20; s >= 1; s >>= 1) for (;;) { try { localStorage.setItem('filler', cur + 'x'.repeat(s)); cur += 'x'.repeat(s); } catch { break; } } };
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    try {
        const app = await start(browser), { page, run, tick } = app, PAST = '2027-02-11T10:00:00', NOW = '2027-01-13T10:00:00';
        const flat = t => t.replace(/\s+/g, ' ').trim(), row = id => page.locator(`:is(.f05-exam,.f05-past)[data-id="${id}"]`), words = async l => flat(await l.innerText()), toasts = async () => (await app.toast()).join(' | ');
        const marks = (more, list = FAILS) => { const m = data().marksState_v1; m.semesters[1].subjects[1] = course(22, 'MTH401: Discrete Mathematics', 4, list, more); return m; };
        const seed = async (exams, marksState, links = [], now = NOW) => { await page.clock.setSystemTime(new Date(now)); await app.seed({ exams_v1: exams, marksState_v1: marksState, study_links_v1: links }); await app.view('exams'); };
        const mth = async () => (await app.store('marksState_v1')).semesters.flatMap(t => t.subjects).find(c => c.id === 22), first = async () => { const p = (await mth()).components.find(c => c.label === 'End Term'); return [p.scored, p.total]; };
        const links = async () => (await app.store('study_links_v1') || []).filter(l => l.type === 'exam-component').map(l => [l.from.id, l.to.kind, l.to.id]);
        const items = async () => (await page.locator('.st-menu [role=menuitem]').allInnerTexts()).map(flat), item = name => page.getByRole('menuitem', { name });
        const type = async t => { await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type(t); await page.keyboard.press('Enter'); await tick(700); };
        const field = () => run(() => document.activeElement.dataset.score || '');
        const dialog = () => page.locator('dialog[open]').last();

        await check('BL-P1 a retake exam offers a new attempt, links to it, and its mark leaves the first sitting alone', async () => {
            await seed([re(30)], marks()); await row(30).locator('[data-link]').click(); await tick();
            const list = await items(); assert.equal(list.length, 1, list.join(' / ')); assert.match(list[0], /^Add MTH401 Reappear 1 A new attempt\. The first sitting stays as it is$/);
            await item(/Add MTH401 Reappear 1/).click(); await tick(700); const [a] = (await mth()).attempts;
            assert.deepEqual([a.kind, await links()], ['reappear', [[30, 'attempt', a.id]]]); assert.match(await toasts(), /MTH401 Reappear 1 added and linked to MTH401 .*The first sitting stays as it is/);
            assert.match(await words(row(30)), /ETE \d+\/70 to pass/); assert.doesNotMatch(await words(row(30)), /8\/50/); assert.equal(await run(() => document.activeElement.closest('[data-ref]')?.dataset.ref), 'exam:30');
            await page.clock.setSystemTime(new Date(PAST)); await app.reload(); await app.view('exams'); await row(30).locator('[data-marks]').click(); await tick(900);
            assert.equal(await field(), 'att:' + a.id + ':ete'); await type('40');
            assert.deepEqual([await first(), (await mth()).attempts[0].papers.ete.scored, (await mth()).attempts[0].kind], [[8, 50], 40, 'reappear']);
            await app.view('exams'); assert.match(await words(row(30)), /Reappear 1 40\/70 entered in Marks/); await app.reload(); assert.deepEqual(await first(), [8, 50]);
        });
        await check('BL-P1 one Undo takes back the new attempt and its link together', async () => {
            await seed([re(30)], marks()); const was = await app.store('marksState_v1'); await row(30).locator('[data-link]').click(); await tick(); await item(/Add MTH401 Reappear 1/).click(); await tick(700);
            await app.undo(); assert.deepEqual([await links(), (await mth()).attempts.length], [[], 0]); assert.deepEqual((await mth()).components, was.semesters[1].subjects[1].components); assert.equal(await row(30).locator('[data-link]').count(), 1);
        });
        await check('BL-D17 an attempt that waits is offered, and no second one beside it', async () => {
            await seed([re(30)], marks({ attempts: [at('a1', 'reappear', 20), at('a2', 'reappear')], attemptsBefore: 0 })); await row(30).locator('[data-link]').click(); await tick();
            assert.deepEqual(await items(), ['MTH401 Reappear 2 ETE waits for its mark', 'MTH401 Reappear 1 ETE 20/100 entered']);
            await item(/Reappear 2/).focus(); await app.press('Enter'); await tick(600); assert.deepEqual(await links(), [[30, 'attempt', 'a2']]); assert.equal((await mth()).attempts.length, 2);
        });
        await check('BL-D14 Enter marks without a link reaches the open attempt, or adds the first one', async () => {
            for (const attempts of [[at('a1', 'reappear')], []]) {
                await seed([re(30)], marks({ attempts, attemptsBefore: 0 }), [], PAST); await row(30).locator('[data-marks]').click(); await tick(900);
                const list = (await mth()).attempts; assert.equal(list.length, 1); assert.equal(await field(), 'att:' + list[0].id + ':ete'); assert.deepEqual(await links(), [[30, 'attempt', list[0].id]]);
                await type('45/100'); assert.deepEqual([await first(), (await mth()).attempts[0].papers.ete.scored], [[8, 50], 45]);
            }
        });
        await check('BL-D14 with more than one possible attempt it asks, and Cancel changes nothing', async () => {
            await seed([re(30)], marks({ attempts: [at('a1', 'reappear', 20)], attemptsBefore: 0 }), [], PAST); await row(30).locator('[data-marks]').click(); await tick(700);
            assert.match(await words(dialog()), /Which attempt is MTH401 .*\?.*The first sitting stays as it is/); const said = (await dialog().locator('option').allInnerTexts()).map(flat);
            assert.match(said[0], /^Add MTH401 Reappear 2/); assert.match(said[1], /^MTH401 Reappear 1 · ETE 20\/100 entered/); await page.getByRole('button', { name: 'Cancel' }).click(); await tick(); assert.deepEqual([await links(), (await mth()).attempts.length], [[], 1]);
            await row(30).locator('[data-marks]').click(); await tick(700); await page.getByRole('button', { name: 'Enter marks' }).last().click(); await tick(900); const c = await mth(); assert.equal(c.attempts.length, 2); assert.equal(await field(), 'att:' + c.attempts[1].id + ':ete'); assert.equal(c.attempts[0].papers.ete.scored, 20);
        });
        await check('BL-P1 a retake exam that was linked to the first End Term says so, and its mark goes to an attempt', async () => {
            await seed([re(30)], marks(), [link(30, 'component', 223)]); assert.match(await words(row(30)), /Linked to the first sitting\. Choose the attempt/); assert.doesNotMatch(await words(row(30)), /entered in Marks/); assert.equal(await run(() => Study.marks.needFor(30)), null);
            await page.clock.setSystemTime(new Date(PAST)); await app.reload(); await app.view('exams'); assert.match(await words(row(30)), /Linked to the first sitting/); await row(30).locator('[data-marks]').click(); await tick(900); assert.match(await field(), /^att:/);
            assert.deepEqual([(await links()).length, (await links())[0][1]], [1, 'attempt']); await type('40/100'); assert.deepEqual([await first(), (await mth()).attempts[0].papers.ete.scored], [[8, 50], 40]);
            // An attempt that waits takes the link over, and the notice names the mark that stays.
            await seed([re(30)], marks({ attempts: [at('a1', 'reappear')], attemptsBefore: 0 }), [link(30, 'component', 223)], PAST); await row(30).locator('[data-marks]').click(); await tick(900);
            assert.deepEqual(await links(), [[30, 'attempt', 'a1']]); assert.match(await toasts(), /linked to MTH401 Reappear 1, not to the first sitting\. End Term 8\/50 stays as it is/); await app.undo(); assert.deepEqual(await links(), [[30, 'component', 223]]);
        });
        await check('BL-P1 Marks lists attempts, not first-sitting parts, for a retake exam, and its public link refuses them', async () => {
            await seed([re(30)], marks({ attempts: [at('a1', 'reappear')], attemptsBefore: 0 })); await app.view('marks'); await page.locator('.f07-tips [data-id="marks-link:30"] [data-do="tip:edit"]').click(); await tick();
            const list = await items(); assert.deepEqual(list, ['MTH401 Reappear 1 ETE waits for its mark']); await app.press('Escape');
            assert.equal(await run(() => Study.marks.link(30, { kind: 'component', id: 223 }).ok), false); assert.deepEqual(await links(), []);
        });
        await check('BL-D17 at the attempt limit it says why and offers the limit, and adds nothing', async () => {
            await seed([re(30)], marks({ attemptsBefore: 5, attempts: [] }), [], PAST); await row(30).locator('[data-marks]').click(); await tick(900);
            assert.match(await toasts(), /All 5 reappear attempts are used for MTH401, so no other one was added/); assert.equal((await mth()).attempts.length, 0); await page.locator('#toastContainer').getByRole('button', { name: 'Change limit' }).click(); await tick(600); assert.equal(await run(() => document.activeElement.name), 'limit'); await app.press('Escape');
        });
        await check('BL-D17 a passed course gets an improvement, a pending one keeps the kind of the exam, a practical exam finds its paper', async () => {
            const add = async (exam, m) => { await seed([exam], m, [], PAST); await row(30).locator('[data-marks]').click(); await tick(900); return (await mth()).attempts.map(a => a.kind).concat((await field()).split(':').pop()); };
            assert.deepEqual(await add(re(30, { cat: 'improvement' }), marks({}, theory([5, 5], [20, 25], [14, 20], [30, 50]))), ['improvement', 'ete']);
            assert.deepEqual(await add(re(30), marks({}, theory([4, 5], [], [], []))), ['reappear', 'ete']);
            const both = [['Attendance', 5, 5, 5], ['CA', 20, 8, 20], ['Mid Term', 15, 3, 15], ['End Term', 35, 5, 35], ['Practical End Term', 25, 5, 25]];
            assert.deepEqual(await add(re(30, { mode: 'practical' }), marks({}, both)), ['reappear', 'practical']);
        });
        await check('BL-D14 an exam without a course in Marks says what is missing', async () => {
            await seed([re(30, { subject: 'SKYTEST', subjectId: 's-skytest' })], { semesters: [{ id: 1, name: 'Term 1', targetSGPA: null, subjects: [] }] }, [], PAST);
            await run(() => Study.marks.openEntry(30)); await tick(500); assert.match(await toasts(), /SKYTEST is not in Marks yet\. Add the course first/); assert.deepEqual(await links(), []);
        });
        await check('BL-P1 a first-sitting exam still links to its part, and can also stand for an attempt', async () => {
            await seed([re(30, { cat: 'regular', name: 'End Term (Theory)' })], marks()); await row(30).locator('[data-link]').click(); await tick(); const list = await items();
            assert.deepEqual(list.map(t => t.split(' ').slice(0, 2).join(' ')), ['Attendance MTH401:', 'CA MTH401:', 'Mid Term', 'End Term', 'Add MTH401']); await item(/^End Term/).click(); await tick(600);
            assert.deepEqual(await links(), [[30, 'component', 223]]); assert.match(await words(row(30)), /8\/50 entered in Marks/);
        });
        await check('BL-P1 with a full store a new attempt and its link are both refused', async () => {
            await seed([re(30)], marks(), [], PAST); await run(FILL); await row(30).locator('[data-marks]').click(); await tick(900); assert.match(await toasts(), /Not saved/); assert.doesNotMatch(await toasts(), /Reappear 1 added/); assert.deepEqual([await links(), (await mth()).attempts?.length || 0], [[], 0]);
        });

        await check('BL-D14 a topic task that cannot be saved keeps its form and text, and saves on the next try', async () => {
            await seed(data().exams_v1, marks()); await row(21).locator('[data-topics]').last().click(); await tick(); await page.locator('[data-more="topic:x1"]').first().click(); await item('Add task').click(); await tick();
            await dialog().locator('[name=title]').fill('Practise Graphs with the long sheet'); await run(FILL); await page.getByRole('button', { name: 'Add task', exact: true }).last().click(); await tick(600);
            assert.equal(await dialog().locator('[name=title]').inputValue(), 'Practise Graphs with the long sheet'); assert.match(await words(dialog()), /Not saved\. What you typed is still here/); assert.doesNotMatch(await toasts(), /added to Tasks/); const n = (await app.store('todosState_v4')).todos.length; assert.equal(await run(() => todos.length), n);
            await run(() => localStorage.removeItem('filler')); await page.getByRole('button', { name: 'Add task', exact: true }).last().click(); await tick(600); assert.equal(await page.locator('dialog[open]').count(), 0);
            assert.equal((await app.store('todosState_v4')).todos.filter(t => t.task === 'Practise Graphs with the long sheet').length, 1); assert.equal((await app.store('todosState_v4')).todos.length, n + 1); assert.match(await toasts(), /added to Tasks/); await app.undo(); assert.equal((await app.store('todosState_v4')).todos.length, n);
        });
        await check('BL-D15 weak topics that cannot be saved stay ticked in the form', async () => {
            const [oly] = data().exams_v1; await seed([{ ...oly, date: '2027-01-10' }], marks()); await row(21).locator('[data-weaktopics]').click(); await tick(); await dialog().getByLabel('Logic').check(); await run(FILL); await dialog().locator('footer .primary').click(); await tick(500);
            assert.equal(await dialog().getByLabel('Logic').isChecked(), true); await run(() => localStorage.removeItem('filler')); await dialog().locator('footer .primary').click(); await tick(500); assert.deepEqual((await app.store('exams_v1'))[0].topics.map(t => t.confidence), ['low', 'low']);
        });
        await check('BL-D14 every plan type fits inside the plan panel, at each width', async () => {
            await seed(data().exams_v1, marks());
            for (const [wide, high] of [[390, 844], [820, 1180], [1024, 640], [1440, 900]]) {
                await page.setViewportSize({ width: wide, height: high }); await tick(500); await row(21).focus(); await app.press('p'); await tick(500);
                const r = await run(() => { const b = document.querySelector('dialog[open] .fx-seg'), box = b.getBoundingClientRect(), last = b.lastElementChild.getBoundingClientRect(); return [last.right <= box.right + .5, b.scrollWidth <= b.clientWidth + 1, box.right <= innerWidth]; });
                assert.deepEqual(r, [true, true, true], wide + ''); if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/plan-' + wide + '.png' }); await app.press('Escape'); await tick(400);
            }
        });
        finish(app);
    } finally { await browser.close(); }
})();
