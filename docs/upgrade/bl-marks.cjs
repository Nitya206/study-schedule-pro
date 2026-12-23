// Backlog checks for Marks: P1, P2, INV7, D16, D17 and D18. bl-marks2.cjs covers the portal import, D19.
// STUDY_FILE=/tmp/marks.html node docs/upgrade/bl-marks.cjs
const { assert, chromium, start, suite, theory, course } = require('./bl-fixture.cjs');
const { check, finish } = suite();
const state = (...terms) => ({ semesters: terms.map((subjects, i) => ({ id: i + 1, name: 'Term ' + (i + 1), targetSGPA: null, subjects })), improveThreshold: 7 });
const c4 = (id, name, list, more) => course(id, name, 4, list, more);
const graded = (id, name, grade, more) => c4(id, name, [], { grade, type: 'theory', ...more });
const PASS = theory([5, 5], [20, 25], [10, 20], [40, 50]), FAIL = theory([5, 5], [15, 25], [2, 20], [10, 50]), BLANK = theory([], [], [], []);
const BOTH = (ete, practical) => [['Attendance', 5, 5, 5], ['CA', 20, 18, 20], ['Mid Term', 15, 10, 15], ['End Term', 35, ...ete], ['Practical End Term', 25, ...practical]];

(async () => {
    const browser = await chromium.launch();
    let app;
    try {
        app = await start(browser);
        const { page, run, tick } = app;
        const show = async () => { await app.view('marks'); await run(() => document.querySelectorAll('.f07-ledger,.f07-ledger details.f07-term,.f07-plan details,.f07-rules').forEach(d => { d.open = true; })); await tick(); };
        const load = async (marks, more = {}) => { await app.seed({ marksState_v1: marks, ...more }); await show(); };
        const flat = t => t.replace(/\s+/g, ' ').trim();
        const text = async s => flat(await page.locator('[data-feature=F07] ' + s).first().innerText());
        const row = id => text(`[data-ref="mark:${id}"]`);
        const has = s => page.locator('[data-feature=F07] ' + s).count();
        const click = async s => { await page.locator('[data-feature=F07] ' + s).first().click(); await tick(500); };
        const menu = async t => { await page.locator('.st-menu button', { hasText: t }).first().click(); await tick(300); };
        const dialog = () => page.locator('dialog[open]').last(), said = async () => flat(await dialog().innerText());
        const button = async t => { await dialog().locator('footer button', { hasText: t }).click(); await tick(500); };
        const toast = async () => (await app.toast()).at(-1) || '';
        const find = async id => (await app.store('marksState_v1')).semesters.flatMap(t => t.subjects).find(x => String(x.id) === String(id));
        const put = async (key, v) => { const f = page.locator(`[data-score="${key}"]`); await f.fill(v); await f.press('Enter'); await tick(500); };
        const tryId = async (id, i = 0) => (await find(id)).attempts[i].id;
        const onPage = () => run(() => document.activeElement !== document.body);

        await load(state([
            c4(1, 'AAA101: Combined', theory([5, 5], [25, 25], [20, 20], [14, 50])), c4(2, 'BBB101: Alone', theory([5, 5], [25, 25], [0, 20], [15, 50])),
            c4(3, 'CCC101: Short', theory([5, 5], [14, 25], [5, 20], [15, 50])), c4(4, 'DDD101: Neither', theory([5, 5], [25, 25], [5, 20], [10, 50])),
            c4(5, 'EEE101: Edge', theory([5, 5], [25, 25], [0, 20], [29.9, 100])), c4(6, 'FFF101: Exact', theory([5, 5], [25, 25], [0, 20], [30, 100])),
            c4(7, 'GGG101: Lab', BOTH([20, 35], [7, 25])), c4(8, 'HHH101: Lab', BOTH([20, 35], [7.5, 25])),
            c4(9, 'III101: Actual A', theory([5, 5], [14, 25], [5, 20], [15, 50]), { grade: 'A' }), c4(10, 'JJJ101: Actual E', PASS, { grade: 'E' }),
            c4(11, 'KKK101: Hair', theory([5, 5], [14.995, 25], [5, 20], [15, 50]))]), {
            exams_v1: [9, 10].map((n, i) => ({ id: 500 + i, subject: ['III101', 'JJJ101'][i], name: 'End Term', date: '2027-01-05', time: '10:00', cat: 'regular', kind: 'end', mode: 'theory', v: 2, topics: [] })),
            study_subjects_v1: ['III101', 'JJJ101'].map(x => ({ id: 's-' + x.toLowerCase(), code: x, name: x, weeklyHours: 1, credits: 4 })) });
        await check('BL-P2.1 a passing row names the route that met the 30% rule, its value, the method and the route that failed', async () => {
            assert.match(await row(1), /Total 64, needs 40 30% rule met by ETE \+ MTE at 48\.5% by weightage\. ETE alone is 28%, below 30%/);
            assert.match(await row(2), /30% rule met by ETE alone at 30%\. ETE \+ MTE by weightage is 21\.4%, below 30%/);
            assert.match(await row(8), /30% rule met by the practical at 30%/);
        });
        await check('BL-INV7 failing rows name every rule at the boundaries 29.9, 30, 39 and just under 40', async () => {
            assert.match(await row(3), /Est\..*Total 39, needs 40/); assert.match(await row(4), /Total 45, needs 40 ETE 20%, ETE \+ MTE 21\.4% by weightage, needs 30%/);
            assert.match(await row(5), /ETE 29\.9%.*needs 30%/); assert.match(await row(7), /Practical 28%, needs 30%/); assert.match(await row(11), /Total 39\.99, needs 40/);
            const grade = id => run(id => marksEffectiveGrade(marksState.semesters[0].subjects.find(c => c.id === id)), id);
            assert.deepEqual([await grade(3), await grade(5), await grade(6), await grade(7), await grade(8), await grade(11)], ['E', 'E', 'D', 'E', 'B', 'E']);
        });
        await check('BL-P2.1 the raw method is named when it is chosen, and undo brings weightage back', async () => {
            await page.locator('[data-rule=combinedMethod]').selectOption('raw'); await tick(500);
            assert.match(await row(1), /by raw marks/); assert.match(await text('.f07-rule:has([data-rule=combinedMethod]) small'), /Your choice, the confirmed rule is by weightage/i);
            await app.undo(); assert.match(await row(1), /by weightage/);
        });
        await check('BL-P2.2 the actual grade decides every retake label, in Marks, in its API and in the older verdict', async () => {
            assert.equal(await has('[data-ref="mark:9"] [data-do=reexam]'), 0); assert.match(await row(9), /Add improvement attempt/);
            assert.equal(await has('[data-ref="mark:10"] [data-do=reexam]'), 1); assert.match(await row(10), /Add reappear attempt/);
            const both = await run(() => [9, 10].map(id => { const s = Study.marks.standing(id), v = marksPassFailVerdict(marksState.semesters[0].subjects.find(c => c.id === id)); return [s.grade, s.actual, s.fail, s.stage, s.kind, s.left, v.pass, v.complete]; }));
            assert.deepEqual(both, [['A', true, false, null, 'improvement', 5, true, true], ['E', true, true, 'E', 'reappear', 5, false, true]]);
            assert.equal(await run(() => Study.marks.standing('s-jjj101').courseId), 10); assert.equal(await run(() => Study.marks.standing('nothing')), null); assert.equal(await run(() => Study.marks.standing().term), 'Term 1');
            await click('[data-do=attempt][data-id="10"]'); assert.equal((await find(10)).attempts[0].kind, 'reappear'); await app.undo();
        });
        await check('BL-P2.3 an actual grade that differs from the marks names the failed rule', async () => {
            assert.match(await row(9), /Marks suggest E, and your actual A counts instead Total 39, needs 40/);
        });
        await check('BL-P2.4 five rules read as confirmed and only the practical split does not', async () => {
            const notes = await page.locator('[data-feature=F07] .f07-ruleslist .f07-rule small').allInnerTexts();
            assert.equal(notes.filter(x => x === 'Confirmed').length, 5); assert.equal(notes.filter(x => /Not confirmed/.test(x)).length, 1);
            const line = await text('.f07-rulesline'); assert.match(line, /cut at 2 decimals\. Confirmed\./); assert.match(line, /MTE weight is shared by both papers\. Not confirmed by LPU rules/);
            await click('[data-more="mark:9"]'); await menu('Planning details'); assert.doesNotMatch(await said(), /Not confirmed/); await button('Cancel');
        });

        await load(state([c4(1, 'AAA101: First', PASS), c4(2, 'BBB101: Failing', FAIL), c4(3, 'CCC101: Both', BOTH([5, 35], [15, 25])), c4(4, 'DDD101: Four gone', FAIL, { attemptsBefore: 4, attempts: [], type: 'theory' })]));
        await check('BL-P1 the first sitting stays the same through add, delete, marks, reload, undo and a second attempt', async () => {
            const was = JSON.stringify((await find(1)).components), same = async step => assert.equal(JSON.stringify((await find(1)).components), was, step);
            await click('[data-do=attempt][data-id="1"]'); await same('add'); assert.match(await toast(), /AAA101 improvement attempt added\. The first sitting stays as it is/); assert.match(await app.focus(), /score/);
            await click(`[data-do=dropAttempt][data-id="${await tryId(1)}"]`); await same('blank delete'); assert.match(await toast(), /AAA101 Improvement 1 deleted\. The first sitting stays/); assert.ok(await onPage());
            await app.undo(); assert.equal((await find(1)).attempts.length, 1);
            const a = await tryId(1); await put(`att:${a}:ete`, '30/100'); await same('worse'); assert.equal((await run(() => Study.marks.standing(1))).grade, 'A');
            await put(`att:${a}:ete`, '95/100'); await same('better'); assert.equal((await run(() => Study.marks.standing(1))).grade, 'O');
            await app.reload(); await show(); await same('reload'); await click('[data-do=attempt][data-id="1"]'); await put(`att:${await tryId(1, 1)}:ete`, '50/100'); await same('second'); assert.equal((await run(() => Study.marks.standing(1))).grade, 'O');
            await click(`[data-do=dropAttempt][data-id="${await tryId(1, 1)}"]`); assert.match(await toast(), /AAA101 Improvement 2 \(ETE 50\/100\) deleted/);
        });
        await check('BL-D17.1 a blank attempt follows a corrected first sitting, and undo turns it back', async () => {
            await click('[data-do=attempt][data-id="2"]'); assert.match(await row(2), /Reappear 1/);
            await put('comp:23', '40/50'); assert.match(await row(2), /Improvement 1/); assert.equal((await find(2)).attempts[0].kind, 'improvement'); assert.equal(await has('[data-ref="mark:2"] .f07-stage'), 0);
            await app.undo(); assert.match(await row(2), /Reappear 1/); assert.equal((await find(2)).attempts[0].kind, 'reappear');
        });
        await check('BL-D17.1 an attempt with a mark keeps its kind until the student changes it', async () => {
            const a = await tryId(2); await put(`att:${a}:ete`, '20/100'); await put('comp:23', '40/50');
            assert.match(await row(2), /Reappear 1.*had passed before this attempt/); assert.equal((await run(() => Study.marks.standing(2))).used, 1);
            await click('[data-ref="mark:2"] [data-do^=kindTo]'); assert.match(await toast(), /BBB101 Reappear 1 is now an improvement/); assert.equal((await run(() => Study.marks.standing(2))).used, 0); assert.ok(await onPage());
            await click(`[data-do=kind][data-id="${a}"]`); await menu('Reappear'); assert.equal((await find(2)).attempts[0].kind, 'reappear');
            for (let i = 0; i < 3; i++) await app.undo(); assert.equal((await find(2)).components[3].scored, 10);
        });
        await check('BL-D17.2 a failed course shows its stage with the attempts used and left', async () => {
            assert.match(await row(2), /E \(reappear\) · 1 of 5 used, 4 left/); assert.match(await row(2), /turns F after the last failed one, and becomes G when you enter/);
            assert.match(await row(4), /E \(reappear\) · 4 of 5 used, 1 left/); assert.equal(await run(() => document.querySelector('[data-ref="mark:4"] .f07-steps [aria-current]').innerText.trim()[0]), 'E');
        });
        await check('BL-D17.5 the retake sum is written out', async () => {
            await click('[data-do=attempt][data-id="4"]'); const a = await tryId(4); assert.match(await row(4), /Carries 70, 50 \+ 20 from the MTE/);
            await put(`att:${a}:ete`, '29/100'); assert.match(await row(4), /29% of 70 = 20\.3/);
            await click('[data-do=attempt][data-id="3"]'); assert.match(await row(3), /Carries 43\.75, 35 \+ 8\.75 from the MTE.*Carries 31\.25, 25 \+ 6\.25 from the MTE.*shared by both papers\. Not confirmed by LPU rules/);
        });
        await check('BL-D17.3 a sixth reappear is refused with the reason, and a new limit allows it', async () => {
            assert.match(await row(4), /F \(fail\) · 5 of 5 used, none left/); assert.match(await row(4), /All 5 reappear attempts are used, so another one is not added/);
            assert.equal(await has('[data-ref="mark:4"] [data-do=attempt]') + await has('[data-ref="mark:4"] [data-do=reexam]'), 0); assert.equal(await run(() => Study.marks.standing(4).kind), null);
            await run(() => toggleReappear(1, 4)); await tick(); assert.equal((await find(4)).attempts.length, 1); assert.match(await toast(), /All 5 reappear attempts of DDD101 are used/);
            await click('[data-ref="mark:4"] [data-do=limit]'); assert.match(await app.focus(), /limit/i); await dialog().locator('[name=limit]').fill('6'); await button('Save'); assert.match(await row(4), /E \(reappear\) · 5 of 6 used, 1 left/); assert.equal(await has('[data-ref="mark:4"] [data-do=attempt]'), 1);
            await app.undo(); assert.match(await row(4), /F \(fail\)/);
        });
        await check('BL-D17.4 G is explained at F and entered from there, with undo', async () => {
            assert.match(await row(4), /becomes G when LPU moves it to the backlog\. The app never does that by itself/);
            await click('[data-ref="mark:4"] [data-do="grade:G"]'); assert.equal((await find(4)).grade, 'G'); assert.match(await row(4), /G \(backlog\).*A backlog, as you entered it/); assert.match(await app.focus(), /Grade for DDD101/);
            await app.undo(); assert.equal((await find(4)).grade, '');
        });

        const FIVE = ['E', 'F', 'E', 'G', 'A'].map((g, i) => graded(20 + i, 'FFF' + (100 + i) + ': Old ' + g, g, i === 1 ? { locked: true } : {}));
        await load(state([...FIVE, c4(31, 'QQQ100: Estimated', FAIL)], [c4(30, 'PPP100: Open', theory([5, 5], [20, 25], [10, 20], []))]));
        await check('BL-D18.1 a saved plan counts retakes and open courses apart, with codes and as an estimate', async () => {
            for (const id of [20, 22, 23, 31]) { await page.locator(`[data-retake="${id}"]`).selectOption('C'); await tick(400); }
            await click('[data-do=savePlan]'); assert.match(await said(), /never changes actual grades/); await button('Save plan'); assert.match(await toast(), /"Plan 1" saved/);
            const saved = await text('[data-key=saved]'); assert.match(saved, /Est\. CGPA [\d.]+ with 4 retakes \(FFF100 C, FFF102 C, FFF103 C, QQQ100 C\), 1 open course \(PPP100 D\)/); assert.match(saved, /A saved plan never changes actual grades/);
            await click('[data-do="plan:remove"]'); assert.match(await toast(), /"Plan 1" deleted/); assert.ok(await onPage()); await app.undo(); assert.equal((await app.store('marksState_v1')).scenarios.length, 1);
        });
        await check('BL-D18.2 a locked course is listed with its reason, and an estimate is marked', async () => {
            const list = await text('[data-key=retakes]'); assert.match(list, /FFF101 F Actual Locked in planning details/); assert.match(list, /QQQ100 ≈ E → \S+ Est\./); assert.match(list, /5 courses|4 courses, 1 not suggested/);
            await click('[data-do=unlock][data-id="21"]'); assert.equal(await has('[data-retake="21"]'), 1); await app.undo();
        });
        await check('BL-D16.4 the plan says what saving, aims and planned retakes do', async () => {
            assert.match(await text('.f07-plan'), /Save plan keeps these aims and planned retakes to compare later\. It never changes actual grades/); assert.match(await text('[data-key=retakes]'), /A planned retake only changes the CGPA in this plan/); assert.match(await text('[data-key=saved]'), /Use as aims copies a plan into the aims/);
        });

        await load(state([c4(41, 'MTH401: Sky Studies', PASS), c4(42, 'MTH401: Discrete Mathematics', FAIL), c4(43, 'CHE110: Chemistry', PASS)]));
        await check('BL-D18.3 two courses of one subject in a term are pointed out, and can be opened, deleted and kept', async () => {
            assert.match(await text('.f07-twin'), /Term 1 has 2 MTH401 courses: Sky Studies \(≈ A\) and Discrete Mathematics \(≈ E\)\. Each one counts in the TGPA/);
            await click('.f07-twin [data-do=goto][data-id="42"]'); assert.equal(await run(() => document.activeElement.dataset.ref), 'mark:42');
            await click('.f07-twin [data-do=drop][data-id="42"]'); assert.match(await said(), /Delete MTH401 \(Discrete Mathematics\) from Term 1\?/); await button('Delete course'); assert.equal(await has('.f07-twin'), 0); await app.undo(); assert.equal(await has('.f07-twin'), 1);
            await click('[data-do=keepTwins]'); assert.equal(await has('.f07-twin'), 0); await app.undo(); assert.equal(await has('.f07-twin'), 1);
        });

        await app.seed({ study_links_v1: [{ id: 'l1', type: 'exam-component', from: { kind: 'exam', id: 22 }, to: { kind: 'component', id: 212 }, createdAt: 1 }] }); await show();
        await check('BL-D18.4 deleting a course asks with its term, scores and exam, cancel keeps it, undo restores the link too', async () => {
            const was = await run(() => localStorage.marksState_v1), links = await run(() => localStorage.study_links_v1);
            await click('[data-more="mark:21"]'); await menu('Delete course'); assert.match(await said(), /Delete SKYTEST \(Sky Studies\) from Term 2\?.*deletes its 4 scores.*SKYTEST Mid Term \(Theory\) stays in Exams, without a link/);
            await button('Cancel'); assert.equal(await run(() => localStorage.marksState_v1), was);
            await click('[data-more="mark:21"]'); await menu('Delete course'); await button('Delete course'); assert.match(await toast(), /SKYTEST deleted from Term 2, with its 4 scores/); assert.ok(await onPage()); assert.equal((await app.store('study_links_v1')).length, 0);
            await app.undo(); assert.equal(await run(() => localStorage.marksState_v1), was); assert.equal(await run(() => localStorage.study_links_v1), links);
        });
        await check('BL-D18.4 deleting a term names its courses, in the dialog and the notice', async () => {
            await click('[data-more="term:1"]'); await menu('Delete term'); assert.match(await said(), /Delete Term 1\?.*CSE101, MTH165 and CHE110 go with it, with 12 scores and 1 actual grade/); await button('Delete term');
            assert.match(await toast(), /Term 1 deleted, with 3 courses and 12 scores/); await app.undo(); assert.equal((await app.store('marksState_v1')).semesters.length, 2);
        });
        const rename = async (id, name) => { await click(`[data-edit="mark:${id}:name"]`); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type(name); await page.keyboard.press('Enter'); await tick(600); };
        await check('BL-D18.5 a new code says that the subject link is gone, and offers to keep it', async () => {
            await rename(21, 'SKYNEW: Sky Studies'); assert.match(await toast(), /SKYTEST renamed to SKYNEW: Sky Studies\. It is no longer linked to the subject SKYTEST/);
            assert.match(await row(21), /SKYNEW is no longer linked to the subject SKYTEST/); assert.equal(await has('[data-do=quick][data-id="s-skytest"]') + await has('[data-id="marks-subject:s-skytest"]'), 0);
            await click('[data-ref="mark:21"] [data-do=relink]'); let c = await find(21); assert.deepEqual([c.name, c.subjectId, 'unlinkedFrom' in c], ['SKYTEST: Sky Studies', 's-skytest', false]); assert.ok(await onPage());
            await app.undo(); await click('[data-ref="mark:21"] [data-do=renameSubject]'); assert.equal(await run(() => Study.subjects.get('s-skytest').code), 'SKYNEW'); assert.equal((await find(21)).subjectId, 's-skytest'); assert.equal((await app.store('todosState_v4')).todos[0].subject, 'SKYNEW');
            await app.undo(); assert.equal(await run(() => Study.subjects.get('s-skytest').code), 'SKYTEST');
            await click('[data-ref="mark:21"] [data-do=unlinked]'); assert.equal(await has('[data-ref="mark:21"] [data-do=relink]'), 0); await app.undo(); await app.undo(); assert.equal((await find(21)).name, 'SKYTEST: Sky Studies');
        });
        await check('BL-D16.1 an actual grade on open marks explains the TGPA and the plan, in one step with undo', async () => {
            await page.locator('[data-grade="22"]').selectOption('A'); await tick(500);
            assert.match(await toast(), /MTH401 actual grade A\. It replaces the estimate\. Term 2 TGPA 9\.00 to 8\.50, and the plan for MTH401 ends/);
            assert.match(await row(22), /You entered A\. It counts in the TGPA in place of an estimate, so this course is not in the plan/); await app.undo(); assert.equal((await find(22)).grade, '');
        });
        await check('BL-D16.2 a goal outside the range is explained beside the field, and Escape restores it', async () => {
            const goal = page.locator('[data-goalvalue]'), goals = async () => (await app.store('marksState_v1')).semesters.map(t => t.targetSGPA);
            for (const bad of ['11', '0', '-1', 'abc']) { await goal.fill(bad); await goal.press('Enter'); await tick(); assert.equal(await goal.inputValue(), bad); assert.equal(await text('#f07-goal-why'), 'Use a goal above 0, up to 10'); assert.equal(await goal.getAttribute('aria-describedby'), 'f07-goal-why'); assert.deepEqual(await goals(), [null, null]); }
            await goal.press('Escape'); await tick(); assert.equal(await has('#f07-goal-why'), 0); assert.equal(await goal.inputValue(), '');
            await goal.fill('10'); await goal.press('Enter'); await tick(); assert.deepEqual(await goals(), [null, 10]); assert.ok(await onPage()); await app.undo();
        });
        await check('BL-D16.3 an open course shows banked, open and highest possible marks', async () => {
            assert.match(await row(23), /Banked 33 of 100, still open 60, highest possible 93 \(O\)/); assert.match(await row(22), /Banked 4 of 100, still open 95, highest possible 99/); assert.doesNotMatch(await row(21), /Banked/);
        });
        await check('BL-D16.5 a weight is explained where it is typed, and the plan result is an estimate', async () => {
            await click('[data-more="mark:22"]'); await menu('Edit components'); assert.match(await said(), /A weight is how many of the 100 course marks a component carries/);
            await dialog().locator('[data-f=delete]').first().click(); await tick(); assert.match(await toast(), /MTH401 Attendance deleted, with its 4\/5/); await button('Done'); assert.match(await row(22), /Weights add to 95 of 100\. A weight is how many/); await app.undo();
            await page.locator('[data-goalvalue]').fill('8'); await page.keyboard.press('Enter'); await tick(500); assert.match(await text('.f07-foot'), /TGPA is \d\.\d\d Est\./);
        });
    } finally { if (app) finish(app); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
