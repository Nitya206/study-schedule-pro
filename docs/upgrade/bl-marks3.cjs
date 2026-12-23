// Backlog checks for Marks, second round. bl-marks.cjs and bl-marks2.cjs cover the first.
// STUDY_FILE=/tmp/marks.html node docs/upgrade/bl-marks3.cjs
const { assert, chromium, start, suite, theory, course } = require('./bl-fixture.cjs');
const { check, finish } = suite();
const state = (...terms) => ({ semesters: terms.map((subjects, i) => ({ id: i + 1, name: 'Term ' + (i + 1), targetSGPA: null, subjects })), improveThreshold: 7 });
const portal = (code, name, parts) => `${code} : ${name}\n` + parts.map(([label, scored, total, weight]) => `${label}\nMarks Obtained : ${scored} / ${total}\nWeighted Marks : ${scored} / ${weight ?? total}`).join('\n') + '\n';
// A course from the original app, whose End Term held the marks of the retake.
const OLD = (id, name, more) => course(id, name, 4, theory([5, 5], [20, 25], [10, 20], [30, 50]), { reappearMode: true, chancesUsed: 1, ...more });

(async () => {
    const browser = await chromium.launch(), apps = [];
    try {
        const app = await start(browser); apps.push(app);
        const { page, run, tick, press } = app;
        const show = async () => { await app.view('marks'); await run(() => document.querySelectorAll('.f07-ledger,.f07-ledger details.f07-term,.f07-rules').forEach(d => { d.open = true; })); await tick(); };
        const load = async (marks, more = {}) => { await app.seed({ marksState_v1: marks, ...more }); await show(); };
        const flat = t => t.replace(/\s+/g, ' ').trim(), at = s => page.locator('[data-feature=F07] ' + s).first(), text = async s => flat(await at(s).innerText());
        const dialog = () => page.locator('dialog[open]').last(), said = async () => flat(await dialog().innerText()), toast = async () => (await app.toast()).at(-1) || '';
        const raw = () => run(() => localStorage.marksState_v1);
        const find = async id => (await app.store('marksState_v1')).semesters.flatMap(t => t.subjects).find(x => String(x.id) === String(id));
        const ete = async id => { const p = (await find(id)).components.find(x => x.label === 'End Term'); return [p.scored, p.total]; };
        const tied = s => run(s => { const e = document.querySelector(s), note = document.getElementById(e.getAttribute('aria-describedby') || '-'); return [e.getAttribute('aria-invalid'), note?.textContent.trim() || '', document.activeElement === e]; }, s);
        const button = async t => { await dialog().locator('footer button', { hasText: t }).click(); await tick(700); };
        const paste = async t => { await app.view('marks'); await at('[data-do=paste]').click(); await tick(); await dialog().locator('textarea').fill(t); await tick(); };

        await load(state([OLD(1, 'AAA101: Old retake'), course(2, 'BBB101: Stored', 4, theory([5, 5], [20, 25], [10, 20], [25, 50]))]));
        await check('BL-P1 deleting a retake from the original app leaves the End Term blank and not stored, and undo brings all of it back', async () => {
            assert.match(await text('[data-ref="mark:1"]'), /First sitting not stored/); const was = await find(1);
            await at('[data-do=dropAttempt]').click(); await tick(500);
            assert.match(await toast(), /AAA101 Improvement 1 \(ETE 30\/50\) deleted\. The first sitting is not stored, so End Term stays blank/);
            const gone = async () => { const c = await find(1); assert.deepEqual([await ete(1), c.firstAttempt, c.attempts.length], [[null, null], 'not-stored', 0]); assert.match(await text('[data-ref="mark:1"]'), /First sitting not stored/); assert.equal(await at('[data-ref="mark:1"] .f07-part:last-child [data-score]').inputValue(), ''); assert.equal(await run(() => marksEffectiveGrade(marksState.semesters[0].subjects[0])), null); };
            await gone(); await app.reload(); await show(); await gone();
            await app.seed({ marksState_v1: state([OLD(1, 'AAA101: Old retake')]) }); await show(); await at('[data-do=dropAttempt]').click(); await tick(); await app.undo();
            const back = await find(1); assert.deepEqual([back.components, back.attempts, back.firstAttempt], [was.components, was.attempts, 'not-stored']);
        });
        await check('BL-P1 a first End Term typed after that is stored and counts', async () => {
            await at('[data-do=dropAttempt]').click(); await tick(); const f = at('[data-ref="mark:1"] .f07-part:last-child [data-score]'); await f.fill('35/50'); await f.press('Enter'); await tick();
            assert.deepEqual([await ete(1), (await find(1)).firstAttempt], [[35, 50], undefined]); assert.equal(await run(() => marksEffectiveGrade(marksState.semesters[0].subjects[0])), 'B+');
        });
        await check('BL-P1 a portal End Term for a sitting that was not stored counts, and Restore takes it back to blank', async () => {
            const text_ = n => portal('AAA101', 'Old retake', [['Attendance', 5, 5], ['CA', 20, 25], ['Mid Term', 10, 20], ['End Term', n, 50]]);
            await load(state([OLD(1, 'AAA101: Old retake')])); await paste(text_(30)); assert.match(await said(), /Nothing new here/); await button('Cancel');
            await paste(text_(15)); assert.match(await said(), /fills 1 mark/); await button('Apply'); assert.deepEqual([await ete(1), (await find(1)).firstAttempt, (await find(1)).attempts.length], [[15, 50], undefined, 1]);
            await show(); await at('[data-do=restore]').click(); await tick(); assert.match(await said(), /End Term 15\/50 → blank/); await button('Restore'); assert.deepEqual([await ete(1), (await find(1)).firstAttempt], [[null, null], 'not-stored']);
        });

        await load(state([course(1, 'AAA101: One', 4, theory([5, 5], [20, 25], [14, 20], [])), course(2, 'BBB101: Two', 4, theory([5, 5], [20, 25], [14, 20], [40, 50]))]));
        await check('BL-D16 the goal calculator refuses impossible values beside the field, with the range', async () => {
            const was = await raw(); await at('[data-do=page]').click(); await tick(); await page.getByRole('menuitem', { name: 'Try a goal without courses' }).click(); await tick(500);
            const put = async o => { for (const [k, v] of Object.entries(o)) await dialog().locator(`[data-past=${k}]`).fill(v); await tick(100); }, need = async () => flat(await dialog().locator('[data-out=need]').innerText());
            const why = async k => (await tied(`dialog[open] [data-past=${k}]`)).slice(0, 2);
            await put({ cgpa: '12', done: '40', next: '20', goal: '8' }); assert.deepEqual(await why('cgpa'), ['true', 'Use a CGPA from 0 to 10']); assert.match(await need(), /Correct the marked field/);
            await put({ cgpa: '-5' }); assert.deepEqual(await why('cgpa'), ['true', 'Use a CGPA from 0 to 10']); await put({ cgpa: '7.5' }); assert.deepEqual(await why('cgpa'), [null, '']); assert.equal(await need(), 'You need TGPA 9.00');
            for (const v of ['11', '0', 'abc']) { await put({ goal: v }); assert.deepEqual(await why('goal'), ['true', 'Use a goal above 0, up to 10'], v); assert.match(await need(), /Correct/); }
            await put({ goal: '10', done: '-1' }); assert.deepEqual(await why('done'), ['true', 'Use credits from 0 to 400']); await put({ done: '0', next: '0' }); assert.deepEqual(await why('next'), ['true', 'Use credits above 0, up to 60']); await put({ next: '20' }); assert.equal(await need(), 'You need TGPA 10.00');
            await dialog().locator('[data-row="0"] [data-k=credits]').fill('4'); await dialog().locator('[data-row="0"] [data-k=points]').fill('11'); await tick(100);
            assert.deepEqual((await tied('dialog[open] [data-row="0"] [data-k=points]')).slice(0, 2), ['true', 'Use points from 0 to 10']); await dialog().locator('[data-row="0"] [data-k=points]').fill('9'); assert.match(await dialog().locator('[data-out=tgpa]').innerText(), /TGPA 9\.00 over 4 credits/);
            await press('Escape'); await tick(700); assert.equal(await raw(), was);
        });
        await check('BL-D19 the import preview warns before Apply when the weights pass 100, and follows the ticks', async () => {
            await paste(portal('AAA101', 'One', [['CA', 20, 25], ['End Term', 40, 50], ['Quiz', 8, 10, 20]])); assert.match(await said(), /Its weights will add to 120 of 100, so it gets no estimate until they are corrected/);
            await dialog().locator('.f07-diff', { hasText: 'Quiz' }).locator('input').uncheck(); await tick(); assert.equal(await dialog().locator('.f07-over').count(), 0);
            await dialog().locator('textarea').fill(portal('NEW101', 'Fresh', [['CA', 20, 25, 60], ['End Term', 40, 50]])); await tick(); assert.match(await said(), /add to 110 of 100/); await button('Cancel');
        });
        await check('BL-D33 Escape in a score, goal or band field puts the value back and keeps focus there', async () => {
            await show();
            for (const [s, bad, value] of [['[data-ref="mark:2"] .f07-part:last-child [data-score]', '60', '40'], ['[data-goalvalue]', '11', ''], ['[data-cut="A"]', '99', '71']]) {
                const f = at(s), here = () => run(s => document.querySelector('[data-feature=F07] ' + s) === document.activeElement, s);
                await f.fill('3'); await press('Escape'); await tick(500); assert.equal(await f.inputValue(), value, s); assert.ok(await here(), s + ' ' + await app.focus());
                await f.fill(bad); await press('Enter'); await tick(500); assert.equal(await f.getAttribute('aria-invalid'), 'true', s);
                await f.focus(); await press('Escape'); await tick(500); assert.deepEqual([await f.inputValue(), await f.getAttribute('aria-invalid')], [value, null], s); assert.ok(await here(), s + ' after an error ' + await app.focus());
            }
            const was = await raw(); await press('Tab'); await tick(400); assert.equal(await raw(), was);
        });
        await check('BL-D33 add course and grade band errors are tied to their field', async () => {
            await show(); const add = '[data-feature=F07] [data-add="1"] ', send = async () => { await page.locator(add + 'button[type=submit]').click(); await tick(500); };
            await send(); assert.deepEqual(await tied(add + '[name=name]'), ['true', 'Type a course name', true]);
            await page.locator(add + '[name=name]').fill('CCC101: Three'); await page.locator(add + '[name=credits]').fill('99'); await send(); assert.deepEqual(await tied(add + '[name=credits]'), ['true', 'Use credits from 0 to 40', true]); assert.equal(await at('[data-add="1"] [name=name]').getAttribute('aria-invalid'), null);
            await page.locator(add + '[name=name]').fill('AAA101'); await page.locator(add + '[name=credits]').fill('4'); await send(); assert.deepEqual(await tied(add + '[name=name]'), ['true', 'AAA101 is already in Term 1', true]);
            await page.locator(add + '[name=name]').fill('CCC101: Three'); await send(); assert.equal((await app.store('marksState_v1')).semesters[0].subjects.length, 3); assert.equal(await at('[data-add="1"] [aria-invalid]').count(), 0);
            await at('[data-cut="A+"]').fill('50'); await press('Enter'); await tick(400); assert.deepEqual((await tied('[data-cut="A+"]')).slice(0, 2), ['true', 'Keep it between 71 and 91']); await at('[data-cut="A+"]').focus(); await press('Escape');
        });
        await check('BL-D16 the words for old features find the right Marks action', async () => {
            await app.seed(); await app.view('today');
            const go = async q => { await run(q => Study.finder.open(q), q); await tick(300); const title = flat(await app.text('.f12-row.selected')); await press('Enter'); await tick(900); return title; };
            assert.match(await go('what if'), /Try other grades in the plan/); assert.match(await app.focus(), /aim for MTH401/); assert.equal(await run(() => document.body.dataset.activeSub), 'marks');
            await app.view('today'); assert.match(await go('simple mode'), /Enter marks in the ledger/); assert.match(await app.focus(), /score/);
            for (const q of ['retake', 'improvement']) {
                await app.view('today'); assert.match(await go(q), /Add a reappear or improvement attempt/); const items = (await dialog().locator('select option').allTextContents()).map(flat);
                assert.match(items[0], /^MTH165 ≈ E, reappear, 5 left, Term 1$/); assert.ok(items.some(t => /, improvement, /.test(t))); if (q === 'retake') { const was = await raw(); await button('Cancel'); assert.equal(await raw(), was); }
            }
            await button('Add attempt'); assert.match(await app.focus(), /MTH165 Reappear 1 ETE score/); await app.undo();
            await app.view('today'); assert.match(await go('improve a grade'), /Plan a retake of an old grade/); assert.match(await app.focus(), /Improve an old grade/);
            await app.view('today'); assert.match(await go('gpa calculator'), /Try a goal without courses/); assert.match(await said(), /Nothing here is saved/); await press('Escape'); await tick(700);
        });
        await check('BL-J1 a course shows the colour of its subject in the plan and the ledger, and follows a change', async () => {
            await show(); const colours = () => run(() => ['.f07-line[data-id="22"]', '[data-ref="mark:22"]'].map(s => getComputedStyle(document.querySelector(s + ' .f07-dot')).backgroundColor)), want = () => run(() => { const e = document.createElement('i'); e.style.color = Study.subjects.color('MTH401'); document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; });
            const a = await want(); assert.deepEqual(await colours(), [a, a]); await run(() => Study.subjects.update('s-mth401', { color: '#ff0088' })); await tick(500); assert.deepEqual(await colours(), ['rgb(255, 0, 136)', 'rgb(255, 0, 136)']); await app.undo();
        });
        await check('BL-P2 the TGPA range reads the same to a screen reader as on the screen', async () => {
            await load(state([course(1, 'AAA101: One', 4, theory([5, 5], [24, 25], [18, 20], [40, 50])), course(2, 'BBB101: Two', 7, theory([], [], [], []))]));
            assert.match(await text('.f07-range'), /and 9\.63/); assert.match(await at('.f07-range [role=img]').getAttribute('aria-label'), /and 9\.63$/);
        });
        await app.close();

        const phone = await start(browser, { width: 390 }); apps.push(phone);
        await check('BL-P2 at 390 px a need shows all of its text', async () => {
            await phone.view('marks'); const list = await phone.run(() => [...document.querySelectorAll('.f07-need small')].map(e => [e.textContent, e.scrollHeight - e.clientHeight]));
            assert.ok(list.some(([t]) => /assumes practical 7\.5\/25/.test(t)), JSON.stringify(list)); for (const [t, cut] of list) assert.ok(cut <= 1, t + ' is cut by ' + cut);
            assert.ok(await phone.run(() => document.documentElement.scrollWidth <= innerWidth));
        });
        await phone.close(); finish(...apps);
    } finally { await browser.close(); }
})();
