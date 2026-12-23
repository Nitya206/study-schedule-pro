// Checks for F07 Marks. Run with STUDY_FILE set to a build that holds F07.
// The clock is fixed at Wednesday 13 January 2027, 10:00.
const assert = require('node:assert/strict');
const { open, chromium } = require('./walk.cjs');
const parts = (id, list) => list.map(([label, weight, scored = null, total = null], i) => ({ id: id * 10 + i, label, weight, scored, total }));
const course = (id, name, credits, list, more = {}) => ({ id, name, credits, grade: '', reappear: false, reappearMode: false, chancesUsed: 0, chancesTotal: 5, locked: false, difficulty: 3, plannedRetake: null, components: parts(id, list), ...more });
const theory = (a, ca, mte, ete) => [['Attendance', 5, ...a], ['CA', 25, ...ca], ['Mid Term', 20, ...mte], ['End Term', 50, ...ete]];
const subjects = [['CSE205', 'Data Structures', 4, 'theory'], ['MTH166', 'Equations', 4, 'theory'], ['PHY110', 'Physics', 3, 'theory_practical'], ['INT108', 'Python', 2, 'theory'], ['PEL121', 'Communication', 2, 'theory']]
    .map(([code, name, credits, type]) => ({ id: 's-' + code.toLowerCase(), code, name, credits, type, weeklyHours: 3 }));
const OLD = { O: 90, 'A+': 80, A: 65, 'B+': 59, B: 50, C: 40, D: 35 };
const book = () => ({
    semesters: [
        { id: 1, name: 'Term 1', targetSGPA: null, subjects: [course(11, 'CSE101: Programming', 4, theory([5, 5], [20, 25], [10, 20], [31, 50])), course(12, 'MTH165: Maths', 4, theory([5, 5], [15, 25], [2, 20], [10, 50])), course(13, 'CHE110: Environment', 2, theory([5, 5], [20, 25], [14, 20], [36, 50]), { grade: 'A' })] },
        { id: 2, name: 'Term 2', targetSGPA: null, subjects: [course(21, 'CSE205: Data Structures', 4, theory([5, 5], [22, 25], [16, 20], [])), course(22, 'MTH166: Equations', 4, theory([4, 5], [], [], [])), course(23, 'PHY110: Physics', 3, [['Attendance', 5, 5, 5], ['CA', 20, 18, 20], ['Mid Term', 15, 10, 15], ['End Term', 35], ['Practical End Term', 25]])] }
    ], improveThreshold: 7, cutoffs: OLD, cutoffsVersion: 2, seedVersion: 5
});
const exam = (id, subject, kind, date, more = {}) => ({ id, subject, name: subject + ' ' + kind, date, cat: 'regular', kind, mode: 'theory', topics: [], v: 2, ...more });
(async () => {
    const browser = await chromium.launch(), errors = [], results = [];
    let page, clicks = 0, typed = 0;
    const run = (fn, arg) => page.evaluate(fn, arg);
    const check = async (name, fn) => {
        try { await fn(); results.push(true); console.log('PASS', name); }
        catch (error) { results.push(false); console.log('FAIL', name, error.message.split('\n').slice(0, 12).join(' | ')); }
    };
    const start = async width => {
        if (page) await page.context().close();
        page = await open(browser, width, 'dark');
        page.setDefaultTimeout(5000); page.setDefaultNavigationTimeout(30000);
        page.on('pageerror', e => errors.push(e.message));
        page.on('dialog', d => { errors.push('native dialog ' + d.message()); d.dismiss(); });
        await page.clock.install({ time: new Date('2027-01-13T10:00:00') });
    };
    const reload = async () => {
        await page.reload(); await page.clock.runFor(1500);
        await page.locator('#v8Nav [data-tab=plan]').click(); await page.clock.runFor(300);
        await page.locator('#v8SubNav [data-sub=marks]').click(); await page.clock.runFor(700);
    };
    const seed = async (values = {}) => {
        await run(v => { localStorage.clear(); for (const [k, x] of Object.entries(v)) localStorage.setItem(k, JSON.stringify(x)); }, { study_subjects_v1: subjects, marksState_v1: book(), ...values });
        await reload();
    };
    const settle = () => page.clock.runFor(400);
    const host = selector => page.locator('[data-feature=F07] ' + selector);
    const click = async (target, options) => { await (typeof target === 'string' ? host(target) : target).first().click(options); clicks++; await settle(); };
    const type = async text => { await page.keyboard.type(text); typed += text.length; };
    const key = async name => { await page.keyboard.press(name); typed++; await settle(); };
    const count = () => { clicks = 0; typed = 0; };
    const saved = () => run(() => JSON.parse(localStorage.marksState_v1));
    const find = async id => (await saved()).semesters.flatMap(t => t.subjects).find(c => String(c.id) === String(id));
    const text = selector => host(selector).first().innerText();
    // Runs one write, then proves that a single undo restores the stored marks.
    const undone = async (name, fn) => {
        const before = await run(() => localStorage.marksState_v1);
        await fn(); await settle();
        assert.notEqual(await run(() => localStorage.marksState_v1), before, name + ' wrote nothing');
        await run(() => Study.undo.last()); await settle();
        assert.deepEqual(JSON.parse(await run(() => localStorage.marksState_v1)), JSON.parse(before), name + ' did not undo');
    };
    try {
    await start(1440); await seed();

    await check('migration names every changed estimate, keeps old fields and runs once (A07-7)', async () => {
        const s = await saved(), old = book();
        assert.deepEqual(s.migration.rows.map(r => [r.courseId, r.was, r.now]), [[11, 'A', 'B+']]);
        assert.match(await text('.f07-review'), /1 estimate changed[\s\S]*CSE101[\s\S]*A → B\+[\s\S]*starts at 61/);
        for (const [i, t] of old.semesters.entries()) for (const [j, c] of t.subjects.entries()) for (const k of Object.keys(c)) if (k !== 'components') assert.deepEqual(s.semesters[i].subjects[j][k], c[k], k);
        assert.equal(s.cutoffs.O, 91); assert.equal(s.cutoffsBefore.cutoffs.O, 90);
        const raw = await run(() => localStorage.marksState_v1);
        await reload(); assert.equal(await run(() => localStorage.marksState_v1), raw);
        const kept = await run(async () => { const db = await new Promise(r => { const q = indexedDB.open('study_device_v1', 1); q.onsuccess = () => r(q.result); }); return new Promise(r => { const q = db.transaction('values').objectStore('values').getAllKeys(); q.onsuccess = () => r(q.result.filter(k => String(k).startsWith('snapshot-marks-')).length); }); });
        assert.ok(kept >= 1);
    });
    await check('old bands can come back, and undo restores LPU', async () => {
        await undone('old bands', () => click('[data-do=oldBands]'));
        await undone('close review', () => click('[data-do=seen]'));
    });
    await check('the first view answers with no goal and the plan off keeps chips (A07-2)', async () => {
        assert.match(await text('.f07-stand'), /MTH166 ETE needs 36\/50 to pass[\s\S]*Total of 40\. Assumes CA is 0, MTE is 0/);
        assert.match(await text('.f07-stand'), /TGPA so far[\s\S]*0 of 11 credits graded/);
        assert.match(await text('.f07-plan'), /CSE205[\s\S]*Pass[\s\S]*ETE 5\/50[\s\S]*30% rule, ETE \+ MTE by weightage/);
        await click('[data-do=planOff]');
        assert.equal(await host('.f07-line').count(), 0); assert.ok(await host('.f07-chip').count() > 10);
        await click('[data-do=planOn]'); assert.ok(await host('.f07-line').count());
    });
    await check('need chips name rule and method, and open the sum', async () => {
        const chips = await host('[data-ref="mark:21"] .f07-chip').allInnerTexts();
        assert.match(chips[0], /Pass 5\/50\s+30% rule, ETE \+ MTE by weightage/); assert.match(chips[4], /A 28\/50\s+total 71/);
        count(); await click('[data-ref="mark:21"] [data-do="chip:ete:A"]'); assert.equal(clicks, 1);
        assert.match(await page.locator('.f07-why').innerText(), /\(71 − 43\) × 50 ÷ 50 = 28[\s\S]*Rules used here[\s\S]*by weightage\. Confirmed/);
        await undone('set as aim', () => page.locator('.f07-why [data-p=aim]').click());
    });
    await check('theory + practical shows both papers and what each assumes', async () => {
        const t = await text('.f07-line[data-id="23"]');
        assert.match(t, /ETE \d+\/35[\s\S]*assumes practical 7.5\/25[\s\S]*Practical 8\/25[\s\S]*30% rule, practical, assumes ETE 10.5\/35/);
    });
    await check('CA and MTE take 1 click and 8 keys, Enter moves on, and the change is told', async () => {
        count(); await click('[data-score="comp:221"]'); await type('18'); await key('Tab'); await type('15/20'.slice(0, 2)); await key('Enter');
        console.log('  steps CA + MTE', clicks, typed); assert.ok(clicks === 1 && typed <= 8);
        const c = await find(22); assert.deepEqual([c.components[1].scored, c.components[1].total, c.components[1].totalAssumed, c.components[2].scored], [18, 25, true, 15]);
        assert.match(await text('.f07-news'), /MTH166 Mid Term 15\/20\. ETE need falls from \d+ to \d+/);
        assert.match(await text('[data-ref="mark:22"]'), /max assumed/);
        await click('[data-do=max][data-id="221"]'); await page.locator('.st-popover button[type=submit]').click(); await settle();
        assert.equal((await find(22)).components[1].totalAssumed, undefined);
    });
    await check('a score accepts 22/25, refuses bad text, and undoes', async () => {
        await undone('score', async () => { await click('[data-score="comp:221"]'); await page.keyboard.type('30/40'); await page.keyboard.press('Enter'); });
        for (const [bad, why] of [['99', /Above 25/], ['abc', /Type a mark/], ['30/20', /above its maximum/]]) {
            await click('[data-score="comp:221"]'); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type(bad); await page.keyboard.press('Enter'); await settle();
            assert.match(await text('[data-ref="component:221"]'), why); assert.equal((await find(22)).components[1].scored, 18);
        }
        await host('[data-score="comp:221"]').focus(); await page.keyboard.press('Escape'); await settle();
        assert.equal(await host('[data-score="comp:221"]').inputValue(), '18');
        await undone('clear', async () => { await host('[data-score="comp:221"]').fill(''); await page.keyboard.press('Enter'); });
    });
    await check('typing survives a redraw, and a click right after typing still lands', async () => {
        await host('[data-score="comp:213"]').focus(); await page.keyboard.type('3');
        await run(() => Study.refresh(['exams_v1'])); await settle(); assert.equal((await find(21)).components[3].scored, null); await page.keyboard.type('1');
        assert.equal(await host('[data-score="comp:213"]').inputValue(), '31');
        await host('[data-ref="mark:21"] [data-more]').click(); await settle();
        assert.ok(await page.locator('.st-menu').count()); await page.keyboard.press('Escape');
        assert.equal((await find(21)).components[3].scored, 31); await run(() => Study.undo.last()); await settle(); assert.equal((await find(21)).components[3].scored, null);
    });
    await check('a goal gives aims, pins move the rest, and Reset discards in 2 clicks', async () => {
        await host('[data-goalvalue]').fill('7'); await page.keyboard.press('Enter'); await settle();
        assert.match(await text('.f07-foot'), /If every aim is met, TGPA is 7/);
        const aims = () => host('.f07-aim > span').allInnerTexts(), before = await aims(), raw = await run(() => localStorage.marksState_v1);
        count(); await click('.f07-line[data-id="21"] [data-do="aim:down"]');
        assert.match(await text('.f07-moved'), /aim .+ → /);
        await click('[data-do="aim:reset"]'); console.log('  steps what-if', clicks, typed); assert.equal(clicks, 2);
        assert.deepEqual(await aims(), before); assert.equal(await run(() => localStorage.marksState_v1), raw);
        await undone('pin', () => click('.f07-line[data-id="21"] [data-do="aim:down"]'));
        await undone('all aims', async () => { await click('[data-do=aimAll]'); await page.locator('.st-menu button').first().click(); });
        await click('.f07-line[data-id="21"] [data-do=why]'); assert.match(await page.locator('.f07-why').innerText(), /4 credits, normal difficulty/); await page.keyboard.press('Escape');
    });
    await check('a goal out of reach offers the highest possible', async () => {
        await host('[data-goalvalue]').fill('10'); await page.keyboard.press('Enter'); await settle();
        const m = /Highest possible is ([\d.]+)/.exec(await text('.f07-reach')); assert.ok(m);
        await click('[data-do=useTop]'); assert.equal((await saved()).semesters[1].targetSGPA, Number(m[1])); assert.equal(await host('.f07-reach').count(), 0);
        await undone('goal', async () => { await host('[data-goalvalue]').fill('6'); await page.keyboard.press('Enter'); });
    });
    await check('saved plans recompute and name deleted courses', async () => {
        await click('[data-do=savePlan]'); await page.keyboard.press('Enter'); await settle();
        const p = (await saved()).scenarios[0]; assert.ok(p.cgpa && p.names['21'] === 'CSE205');
        const was = await text('[data-key=saved]');
        await run(() => deleteMarksSubject(2, 22)); await settle();
        assert.match(await text('[data-key=saved]'), /MTH166 was deleted/); assert.notEqual(await text('[data-key=saved]'), was);
        await run(() => Study.undo.last()); await settle();
        await undone('use plan', () => click('[data-do="plan:use"]')); await undone('delete plan', () => click('[data-do="plan:remove"]'));
    });
    await check('actual grade is 2 clicks at most, keeps history, and beats the estimate', async () => {
        const grade = g => host('[data-grade="21"]').selectOption(g);
        await grade('B'); await settle(); await grade('A'); await settle();
        const c = await find(21); assert.equal(c.grade, 'A'); assert.deepEqual(c.gradeHistory.map(x => x.grade), ['B']);
        assert.match(await text('[data-ref="mark:21"]'), /Actual/);
        for (const g of ['G', 'I']) assert.equal(await host('[data-grade="21"] option[value="' + g + '"]').count(), 1);
        await undone('grade', () => grade('O')); await grade(''); await settle();
    });
    await check('credits take 1 click and 2 keys', async () => {
        count(); await click('[data-edit="mark:21:credits"]'); await type('5'); await key('Enter');
        console.log('  steps credits', clicks, typed); assert.ok(clicks === 1 && typed === 2); assert.equal((await find(21)).credits, 5);
        await run(() => Study.undo.last()); await settle(); assert.equal((await find(21)).credits, 4);
    });
    await check('an attempt keeps the first sitting, and the better one counts (A07-6)', async () => {
        await host('[data-term="1"] > summary').click(); await settle();
        const first = JSON.stringify((await find(12)).components);
        count(); await click('[data-ref="mark:12"] [data-do=attempt]'); await type('40/100'); await key('Enter');
        console.log('  steps attempt', clicks, typed); assert.ok(clicks === 1 && typed === 7);
        let c = await find(12); assert.equal(c.attempts[0].kind, 'reappear'); assert.equal(JSON.stringify(c.components), first); assert.equal(c.chancesUsed, 1); assert.equal(c.reappear, false);
        assert.match(await text('[data-ref="mark:12"] .f07-attempts'), /First sitting[\s\S]*≈ E, total 32[\s\S]*Reappear 1[\s\S]*Counts[\s\S]*≈ C, total 48/);
        await click('[data-ref="mark:11"] [data-do=attempt]'); await page.keyboard.type('10/100'); await page.keyboard.press('Enter'); await settle();
        assert.match(await text('[data-ref="mark:11"] .f07-attempts'), /First sitting[\s\S]*Counts[\s\S]*Improvement 1/);
        await undone('delete attempt', () => click('[data-ref="mark:11"] [data-do=dropAttempt]'));
    });
    await check('CGPA is weighted by credits and is not the mean of TGPAs (A07-5)', async () => {
        const r = await run(() => { const s = structuredClone(marksState); marksState.semesters = [['O', 4, 'A', 4, 'E', 2], ['B', 20]].map((l, i) => ({ id: i, name: 'T' + i, subjects: Array.from({ length: l.length / 2 }, (_, j) => ({ id: i * 10 + j, name: 'X' + i + j, credits: l[j * 2 + 1], grade: l[j * 2], components: [] })) })); const v = [computeOverallCGPA(), ...marksState.semesters.map(t => computeSGPA(t.subjects))]; marksState = s; return v; });
        assert.deepEqual(r.map(x => +x.toFixed(4)), [6.4, 7.2, 6]);
    });
    await check('each rule changes its result and shows the choice (A07-4)', async () => {
        const read = () => run(() => { const base = { credits: 4, components: [] }, C = (list, more) => ({ ...base, id: 1, name: 'Z', components: list.map(([label, weight, scored, total], i) => ({ id: i, label, weight, scored, total })), ...more });
            const T = (a, b, c, d, more) => C([['Attendance', 5, a, 5], ['CA', 25, b, 25], ['MTE', 20, c, 20], ['ETE', 50, d[0], d[1]]], more), tries = (n, s) => Array.from({ length: n }, (_, i) => ({ id: 'a' + i, kind: 'reappear', papers: { ete: { scored: s, total: 100 } } }));
            const PP = C([['Attendance', 5, 5, 5], ['CA', 20, 18, 20], ['MTE', 15, 3, 15], ['ETE', 35, 5, 35], ['Practical End Term', 25, 15, 25]], { attempts: [{ id: 'q', kind: 'reappear', papers: { ete: { scored: 40, total: 100 }, practical: { scored: 15, total: 25 } } }] });
            const g = marksEffectiveGrade; return { combinedMethod: g(T(5, 25, 14, [20, 100])), boundary: g(T(5, 15.5, 5, [20, 50])), retake30: g(T(5, 15, 2, [10, 50], { attempts: tries(1, 29) })), attemptsAllowed: g(T(5, 15, 2, [10, 50], { attempts: tries(3, 20) })), gpaDisplay: Study.marksRules.showGpa(26 / 3, marksState.rules), practicalRetakeMte: Study.marksRules.courseResult(PP, marksState.cutoffs, marksState.rules).total.toFixed(2) }; });
        await host('.f07-rules > summary').click(); await settle();
        const base = await read(), line = await text('.f07-rulesline');
        for (const [k, v] of Object.entries({ combinedMethod: 'raw', boundary: 'round', retake30: 'waive', attemptsAllowed: '3', gpaDisplay: 'round', practicalRetakeMte: 'exclude' })) {
            await host('[data-rule=' + k + ']').selectOption(v); await settle();
            assert.notEqual((await read())[k], base[k], k); assert.notEqual(await text('.f07-rulesline'), line, k);
            await run(() => Study.undo.last()); await settle(); assert.deepEqual(await read(), base, k);
        }
        assert.match(line, /Confirmed\.[\s\S]*Not confirmed by LPU rules/); assert.equal(await host('.f07-rule small:text-is("Not confirmed by LPU rules")').count(), 1); assert.equal(await host('.f07-rule small:text-is("Confirmed")').count(), 5);
    });
    await check('grade bands stay in order and D is fixed', async () => {
        const put = async (g, v) => { await host('[data-cut="' + g + '"]').fill(v); await page.keyboard.press('Enter'); await settle(); };
        await put('A', '95'); assert.match(await text('.f07-bands'), /between 61 and 81/); assert.equal((await saved()).cutoffs.A, 71);
        await undone('band', () => put('A', '68')); assert.equal(await host('[data-cut=D]').count(), 0);
    });
    await check('reorder, rename, move and delete undo in place', async () => {
        await undone('reorder', async () => { await host('[data-ref="mark:21"] [data-handle]').focus(); await page.keyboard.press('Alt+ArrowDown'); });
        await undone('rename term', async () => { await click('[data-edit="term:2:name"]'); await page.keyboard.type('Spring'); await page.keyboard.press('Enter'); });
        for (const item of ['Move to Term 1', 'Delete course']) await undone(item, async () => { await click('[data-more="mark:21"]'); await page.locator('.st-menu').getByText(item).click(); if (item.startsWith('Delete')) await page.locator('dialog[open] footer .danger').click(); });
        await undone('delete term', async () => { await click('[data-more="term:2"]'); await page.locator('.st-menu').getByText('Delete term').click(); await page.locator('dialog[open] footer .danger').click(); });
        await undone('planning details', async () => { await click('[data-more="mark:21"]'); await page.locator('.st-menu').getByText('Planning details').click(); await page.locator('dialog[open] select').selectOption('5'); await page.locator('dialog[open] footer .primary').click(); });
    });
    await check('components edit in a sheet and undo', async () => {
        await undone('component', async () => { await click('[data-more="mark:21"]'); await page.locator('.st-menu').getByText('Edit components').click(); await page.locator('dialog[open] [data-f=weight]').first().fill('10'); await page.keyboard.press('Tab'); await settle(); await page.locator('dialog[open] footer .primary').click(); });
    });
    await check('registry courses add in one click, dismissals stay', async () => {
        await undone('add all', () => click('[data-do=tipAll]'));
        await click('.f07-tips [data-id="marks-subject:s-int108"] [data-do="tip:dismiss"]'); await reload();
        assert.equal(await host('[data-id="marks-subject:s-int108"]').count(), 0);
        await undone('type a course', async () => { await host('[data-add="2"] [name=name]').fill('ECE249'); await page.keyboard.press('Tab'); await page.keyboard.type('3'); await page.keyboard.press('Enter'); });
    });
    await check('no predicted or expected wording (A07-3) and no page overflow', async () => {
        assert.doesNotMatch(await run(() => document.querySelector('[data-feature=F07]').innerText), /expected|predicted/i);
        assert.equal(await run(() => document.documentElement.scrollWidth > innerWidth), false);
    });

    // Setup states
    await seed({ marksState_v1: null }); await run(() => localStorage.removeItem('marksState_v1')); await reload();
    await check('a term of five registry courses takes 1 click plus weights', async () => {
        count(); await click('.f07-start button[type=submit]'); console.log('  steps five courses', clicks, typed); assert.ok(clicks <= 3);
        assert.equal((await saved()).semesters[0].subjects.length, 5); assert.match(await text('[data-issue=weights-not-100]'), /5 blank weights/);
        for (const w of ['5', '20', '15', '35', '25']) { await page.keyboard.type(w); await page.keyboard.press('Enter'); await settle(); }
        assert.equal(await host('[data-issue]').count(), 0); const raw = await run(() => localStorage.marksState_v1); await reload(); assert.equal(await run(() => localStorage.marksState_v1), raw);
    });
    const portal = ['CSE205 : Data Structures', 'Attendance', 'Marks Obtained : 5 / 5', 'Weighted Marks : 5 / 5', 'CA', 'Marks Obtained : 24 / 30', 'Weighted Marks : 20 / 25', 'Mid Term', 'Marks Obtained : 16 / 20', 'Weighted Marks : 16 / 20', 'End Term', 'Marks Obtained : Awaited / ', 'Weighted Marks : Awaited / 50', 'ECE300 : Circuits', 'Attendance', 'Marks Obtained : 4 / 5', 'Weighted Marks : 4 / 5', 'CA', 'Marks Obtained : 40 / 50', 'Weighted Marks : 40 / 50', 'End Term', 'Marks Obtained : Awaited / ', 'Weighted Marks : Awaited / 45'].join('\n');
    const paste = value => run(t => { const d = new DataTransfer(); d.setData('text/plain', t); (document.activeElement || document.body).dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, value);
    await seed();
    await check('portal paste previews, keeps typed marks, asks credits and undoes once', async () => {
        await run(() => { document.activeElement?.blur(); }); await undone('import', async () => {
            await paste(portal); await settle();
            const rows = page.locator('dialog[open] .f07-diff'), all = await rows.allInnerTexts(), at = all.findIndex(t => /22\/25/.test(t));
            assert.match(all[at], /24\/30[\s\S]*replaces a mark you typed/); assert.equal(await rows.nth(at).locator('input').isChecked(), false);
            await page.locator('dialog[open] [data-c=ECE300]').fill('3'); await page.locator('dialog[open] footer .primary').click(); await settle();
            const s = await saved(), c = s.semesters[1].subjects.find(x => x.name.startsWith('ECE300')); assert.equal(c.credits, 3); assert.equal(c.type, 'theory');
            assert.equal((await find(21)).components[1].scored, 22); assert.equal(s.importLog.length, 1);
        });
    });
    await check('unrecognised text stays with a message', async () => {
        await click('[data-do=paste]'); await page.locator('dialog[open] textarea').fill('hello there'); await settle();
        assert.match(await page.locator('dialog[open]').innerText(), /No course found in this text/); assert.equal(await page.locator('dialog[open] textarea').inputValue(), 'hello there'); await page.keyboard.press('Escape');
    });
    await check('a merged end-term weight becomes a new attempt', async () => {
        await undone('merged import', async () => {
            await paste('MTH165 : Maths\nAttendance\nMarks Obtained : 5 / 5\nWeighted Marks : 5 / 5\nCA\nMarks Obtained : 15 / 25\nWeighted Marks : 15 / 25\nEnd Term\nMarks Obtained : 40 / 100\nWeighted Marks : 28 / 70'); await settle();
            assert.match(await page.locator('dialog[open]').innerText(), /New attempt/); await page.locator('dialog[open] footer .primary').click(); await settle();
            const c = await find(12); assert.equal(c.attempts[0].papers.ete.scored, 40); assert.equal(c.components[3].scored, 10);
        });
    });

    await seed({ exams_v1: [exam(901, 'CSE205', 'end', '2027-01-18'), exam(902, 'MTH166', 'mid', '2027-01-08'), exam(903, 'MTH166', 'ca1', '2027-02-01')], attendanceState_v1: { subjects: [{ id: 1, name: 'MTH166', currentTotal: 40, currentPresent: 33, present: 33, total: 40, goal: 75, history: [] }, { id: 2, name: 'CSE205', currentTotal: 40, currentPresent: 36, present: 36, total: 40, goal: 75, history: [] }], timetable: {}, dayLog: {}, makeups: {} } });
    await check('exams link, show the need, and open the score field', async () => {
        assert.equal(await run(() => Study.marks.needFor(901)), null);
        await click('.f07-tips [data-id="marks-link:901"] [data-do="tip:accept"]');
        const n = await run(() => Study.marks.needFor(901)); assert.match(n.text, /ETE 5\/50 to pass · 30% rule, ETE \+ MTE by weightage/); assert.equal(n.componentId, 213);
        assert.match((await run(() => Study.marks.needFor(901, 'A'))).text, /ETE 28\/50 for A · A starts at 71/);
        assert.match(await text('[data-ref="component:213"]'), /18/);
        await run(() => { jump('exams'); Study.marks.openEntry(902); }); await settle(); await settle();
        assert.equal(await run(() => document.activeElement.dataset.score), 'comp:222'); assert.equal(await run(() => Study.marks.needFor(902)), null);
        await click('[data-ref="component:213"] [data-unlink]'); assert.equal(await run(() => Study.marks.needFor(901)), null); assert.equal(await run(() => exams.length), 3);
    });
    await check('attendance marks come only from the student\'s table and never replace a typed mark', async () => {
        await run(() => { const p = marksState.semesters[1].subjects[1].components[0]; p.scored = null; saveMarksState(); }); await settle();
        assert.equal((await run(() => Study.marks.suggestAttendance(22))).marks, null);
        await run(() => Study.marks.openAttendanceTable()); await page.locator('dialog[open] [data-a=from]').fill('80'); await page.locator('dialog[open] [data-a=marks]').fill('3'); await page.locator('dialog[open] footer .primary').click(); await settle();
        assert.equal(await host('[data-id^="marks-attendance:21"]').count(), 0);
        await undone('attendance', () => click('[data-id="marks-attendance:22:3"] [data-do="tip:accept"]'));
        await click('[data-id="marks-attendance:22:3"] [data-do="tip:accept"]'); assert.match(await text('[data-ref="component:220"]'), /From attendance/);
    });

    await seed({ marksState_v1: { ...book(), semesters: [{ id: 5, name: 'Odd', targetSGPA: null, subjects: [course(51, 'AAA101', 4, [['CA', 50], ['Practical', 45]]), course(52, 'BBB101', 3, []), course(53, 'CCC101: ' + 'Very long course title '.repeat(5), 4, theory([5, 5], [15, 25], [2, 20], [10, 50]), { chancesUsed: 5 }), course(54, 'DDD101', 4, theory([5, 5], [15, 25], [2, 20], [40, 100]), { reappearMode: true, chancesUsed: 1, reappear: true })] }], cutoffs: { ...OLD, A: 68 } } });
    await check('repair rows fix a role, weights, a type and an attempt count', async () => {
        assert.match(await text('[data-ref="mark:51"]'), /Which paper is "Practical"\?[\s\S]*Weights add to 95/);
        await click('[data-do="role:practical"][data-id="511"]'); await click('[data-ref="mark:51"] [data-do=weights]');
        await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type('55'); await page.keyboard.press('Enter'); await settle();
        assert.equal(await host('[data-ref="mark:51"] [data-issue]').count(), 0); assert.equal((await find(51)).type, 'practical');
        await click('[data-ref="mark:52"] [data-do="type:theory"]'); assert.equal((await find(52)).components.length, 4);
        assert.match(await text('[data-ref="mark:53"] .f07-grade'), /Est/); assert.equal(await run(() => marksEffectiveGrade(marksState.semesters[0].subjects[2])), 'E');
        await click('[data-ref="mark:53"] [data-do="before:yes"]'); assert.equal(await run(() => marksEffectiveGrade(marksState.semesters[0].subjects[2])), 'F');
        assert.match(await text('[data-ref="mark:54"]'), /First sitting not stored[\s\S]*Reappear 1/);
    });
    await check('customised bands are kept and compared', async () => {
        const s = await saved(); assert.deepEqual([s.cutoffs.A, s.cutoffs.O, s.cutoffsSource], [68, 90, 'custom']); assert.match(await text('.f07-review'), /Your own grade bands were kept/); await undone('LPU bands', () => click('.f07-review [data-do=lpuAll]'));
    });
    await check('Tab and Enter reach a score without a mouse, and the calculator saves nothing', async () => {
        await host('[data-score="comp:510"]').focus(); await page.keyboard.type('30'); await page.keyboard.press('Enter'); await settle(); assert.equal(await run(() => document.activeElement.dataset.score), 'comp:511');
        await run(() => document.activeElement.blur()); await page.keyboard.press('g'); await page.waitForFunction(() => 'goalvalue' in (document.activeElement?.dataset || {}), { timeout: 1500 }); assert.ok(await run(() => 'goalvalue' in document.activeElement.dataset));
        const raw = await run(() => localStorage.marksState_v1); await click('[data-do=page]'); await page.locator('.st-menu button').first().click();
        const inputs = page.locator('dialog[open] [data-k]'); for (const [i, v] of [[0, '3'], [1, '8'], [3, '4'], [4, '10']]) await inputs.nth(i).fill(v);
        assert.match(await page.locator('dialog[open] [data-out=tgpa]').innerText(), /9\.14/); await page.keyboard.press('Escape'); assert.equal(await run(() => localStorage.marksState_v1), raw);
    });
    const blank = book(); blank.semesters[1].subjects.push(course(26, 'CHE111: Chemistry', 3, [['Attendance', null], ['CA', null], ['Mid Term', null], ['End Term', null], ['Practical End Term', null]], { type: 'theory_practical' }));
    await seed({ marksState_v1: blank });
    await check('weights copy from another course of the same type', async () => {
        await undone('copy weights', async () => { await click('[data-ref="mark:26"] [data-do=copy]'); await page.locator('.st-menu').getByText('PHY110').click(); await settle(); assert.deepEqual((await find(26)).components.map(p => p.weight), [5, 20, 15, 35, 25]); });
    });
    await seed({ marksState_v1: { ...book(), cutoffs: { O: 60, 'A+': 80, A: 71, 'B+': 61, B: 51, C: 46, D: 40 }, cutoffsVersion: 3, cutoffsSource: 'custom' } });
    await check('cutoffs out of order pause estimates and name the rows', async () => {
        assert.equal(await run(() => marksEffectiveGrade(marksState.semesters[0].subjects[0])), null);
        await run(() => { document.querySelector('.f07-rules').open = true; }); await settle(); assert.ok(await host('.f07-bands tr.bad').count() >= 1);
        assert.match(await text('[data-issue=cutoffs-invalid]'), /out of order/i);
    });
    await seed();
    await check('a failed course offers its reappear exam only when Exams can take it', async () => {
        await host('[data-term="1"] > summary').click(); await settle();
        const button = '[data-ref="mark:12"] [data-do=reexam]', had = await run(() => Study.replaced.has('F05'));
        if (!had) { assert.equal(await host(button).count(), 0); await run(() => { Study.replaced.add('F05'); renderMarks(); }); await settle(); }
        assert.equal(await host('[data-ref="mark:11"] [data-do=reexam]').count(), 0);
        await run(() => { window.realOpen = Study.open; Study.open = target => { window.sent = target; }; });
        await click(button);
        assert.deepEqual(await run(() => window.sent), { feature: 'exams', action: 'add', fields: { subject: 'MTH165', cat: 'reappear', kind: 'end', mode: 'theory' } });
        await run(had => { Study.open = window.realOpen; if (!had) Study.replaced.delete('F05'); }, had);
    });
    for (const width of [820, 390]) {
        await start(width); await seed();
        await check(width + ' px has no overflow' + (width === 390 ? ', 44 px targets, and the ledger one tap away' : ''), async () => {
            assert.equal(await run(() => document.documentElement.scrollWidth > innerWidth), false);
            if (width > 390) return;
            assert.equal(await host('.f07-ledger[open]').count(), 0); count(); await click('.f07-ledger > summary'); await click('[data-score="comp:221"]'); await type('18'); await key('Enter'); assert.equal(clicks, 2); assert.equal((await find(22)).components[1].scored, 18);
            assert.equal(await run(() => document.documentElement.scrollWidth > innerWidth), false);
            const low = await run(() => [...document.querySelectorAll('[data-feature=F07] :is(button,select,summary,input:not([type=checkbox]))')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.className + ' ' + e.textContent.slice(0, 20) + ' ' + e.getBoundingClientRect().height)); assert.deepEqual(low, []);
        });
    }
    } finally { await browser.close(); }
    if (errors.length) console.log('Page errors:', [...new Set(errors)].join(' || '));
    console.log(results.filter(Boolean).length + ' passed, ' + results.filter(x => !x).length + ' failed, ' + errors.length + ' page errors');
    process.exitCode = results.every(Boolean) && !errors.length ? 0 : 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
