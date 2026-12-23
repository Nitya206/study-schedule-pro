// Backlog checks for exam topics, dialogs, filters, ratings and the unrated list (D13, D15).
const { assert, chromium, data, start, suite } = require('./bl-fixture.cjs');
const OLY = 'MTH401 Olympiad Qualifier';
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    try {
        const app = await start(browser), { page, run, tick } = app;
        const on = (p = page) => id => p.locator(`:is(.f05-exam,.f05-past)[data-id="${id}"]`), row = on(), ask = () => page.locator('dialog[open]').last(), primary = () => page.locator('dialog[open] footer .primary').last();
        const words = async l => (await l.innerText()).replace(/\s+/g, ' ').trim();
        const ex = (id, date, more = {}) => ({ id, subject: 'SKYTEST', subjectId: 's-skytest', name: 'Class Test ' + id, date, time: null, cat: 'regular', kind: 'other', mode: null, v: 2, topics: [], ...more });
        const [oly, mid, ca] = data().exams_v1;
        const seed = async (list, more = {}) => { await app.seed({ ...(list && { exams_v1: list }), ...more }); await app.view('exams'); };
        const topics = () => run(() => exams.find(x => x.id === 21).topics.map(t => t.name));
        const open = async id => { await row(id).locator('[data-topics]').last().click(); await tick(); };
        const pick = async name => { await page.locator('.f05-bar [data-filter]').click(); await tick(); await page.getByRole('menuitem', { name }).click(); await tick(); };
        const shut = async () => { for (let i = 0; i < 4 && await page.locator('dialog[open]').count(); i++) await app.press('Escape'); };

        await app.view('exams');
        await check('BL-D13 a blank topic says so beside the field and keeps focus', async () => {
            await open(21); const field = page.locator('#f05-topic-21');
            for (const text of ['', '   ']) for (const way of ['button', 'Enter']) {
                await field.fill(text); if (way === 'button') await page.locator('[data-addtopic="21"]').click(); else await field.press('Enter');
                await tick(); const id = await field.getAttribute('aria-describedby');
                assert.equal(await words(page.locator('#' + id)), 'Type a topic name'); assert.equal(await field.getAttribute('aria-invalid'), 'true');
                assert.equal(await run(() => document.activeElement.id), 'f05-topic-21'); assert.equal((await topics()).length, 2);
                await field.pressSequentially('T'); assert.equal(await field.getAttribute('aria-invalid'), null);
            }
            await field.fill('Trees'); await field.press('Enter'); await tick();
            assert.deepEqual(await topics(), ['Graphs', 'Logic', 'Trees']); assert.equal(await run(() => document.activeElement.id), 'f05-topic-21');
        });
        await check('BL-D13 a repeated topic is added with a named notice and undo, typed or pasted', async () => {
            await seed(); await open(21); await page.locator('#f05-topic-21').fill('graphs'); await page.keyboard.press('Enter'); await tick();
            assert.deepEqual(await topics(), ['Graphs', 'Logic', 'graphs']);
            assert.match((await app.toast()).join(' '), /graphs is on the list twice/); assert.match(await words(row(21)), /graphs is on the list twice/);
            await app.undo(); assert.equal((await topics()).length, 2);
            await page.locator('#f05-topic-21').evaluate(el => { const d = new DataTransfer(); d.setData('text', '1. Trees\n2. Graphs\nTrees'); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }); await tick();
            assert.deepEqual(await topics(), ['Graphs', 'Logic', 'Trees', 'Graphs', 'Trees']); assert.match((await app.toast()).join(' '), /Trees and Graphs are on the list more than once/);
            assert.equal(await run(() => new Set(exams.find(x => x.id === 21).topics.map(t => t.id)).size), 5);
        });
        await check('BL-D13 a rename to a repeated name says so, and both tick on their own', async () => {
            await seed(); await open(21); await page.locator('[data-edit="topic:x2:name"]').click(); await page.locator('#st-edit').fill('Graphs'); await page.keyboard.press('Enter'); await tick(600);
            assert.match((await app.toast()).join(' '), /Logic is now Graphs.*Graphs is on the list twice/);
            await page.locator('[data-done=x1]').click(); await tick(); assert.deepEqual(await run(() => exams.find(x => x.id === 21).topics.map(t => t.done)), [true, true]);
            await page.locator('[data-done=x2]').click(); await tick(); assert.deepEqual(await run(() => exams.find(x => x.id === 21).topics.map(t => t.done)), [true, false]);
        });
        await check('BL-D13 every dialog and menu names the exam and its subject', async () => {
            await seed(); const head = () => words(ask().locator('h2')), act = async name => { await row(21).locator('[data-more^="exam:"]').first().click(); await page.getByRole('menuitem', { name }).click(); await tick(); };
            await act('Edit all details'); assert.equal(await head(), 'Edit ' + OLY); await shut();
            await act('Plan study time'); assert.equal(await head(), 'Plan ' + OLY);
            await page.locator('dialog[open] [data-change]').first().click(); await tick(); assert.equal(await head(), 'Change a step for ' + OLY); await shut();
            await row(23).locator('[data-more^="exam:"]').first().click(); await page.getByRole('menuitem', { name: 'How did it go?' }).click(); await tick();
            assert.match(await words(page.locator('.st-menu')), /^SKYTEST CA 1/); assert.equal(await page.locator('.st-menu').getAttribute('aria-label'), 'Rating for SKYTEST CA 1'); await app.press('Escape');
        });
        await check('BL-D13 a date edit names the exam', async () => {
            await seed(); await page.locator('[data-edit="exam:22:date"]').click(); await page.locator('#st-edit').fill('2027-02-12'); await page.keyboard.press('Enter'); await tick(600);
            assert.match((await app.toast()).join(' '), /SKYTEST Mid Term.* moved to Fri/);
        });

        const mixed = [oly, mid, ca, ex(31, '2027-01-02', { cat: 'competitive', rating: 4 }), ex(32, '2027-01-03', { rating: 2 })];
        await check('BL-D15 the type menu counts current and past exams apart, All included', async () => {
            await seed(mixed); await page.locator('.f05-bar [data-filter]').click(); await tick();
            const menu = await page.getByRole('menuitem').evaluateAll(l => l.map(e => e.innerText.replace(/\s+/g, ' ')));
            assert.deepEqual(menu, ['✓ All types 2 current, 3 past', 'Regular 1 current, 2 past', 'Competitive 1 current, 1 past']); await app.press('Escape');
        });
        await check('BL-D15 with a filter on, the summary and the dial say that they cover all types', async () => {
            await seed(mixed); assert.doesNotMatch(await words(page.locator('.f05-next')), /all types/);
            await pick(/^Regular/); assert.match(await words(page.locator('.f05-next')), /Next exam, all types MTH401/); assert.match(await words(page.locator('[data-feature=F05] .fx-head p')), /^All types: /);
        });
        await check('BL-D15 deleting the last exam of a filtered type leaves the filter in view and a way out', async () => {
            for (const rest of [[oly, ex(32, '2027-01-03', { rating: 2 })], [oly, mid]]) {
                await seed(rest); await pick(/^Competitive/); await row(21).locator('[data-delete]').click(); await tick(); await page.getByRole('button', { name: 'Delete exam' }).click(); await tick();
                assert.equal(await words(page.locator('.f05-bar [data-filter]')), 'Competitive · 0 current');
                assert.match(await words(page.locator('.f05-main')), /No current competitive exams\./); assert.match(await app.focus(), /Show all types/);
                await app.press('Enter'); assert.equal(await run(() => examFilter), 'all'); assert.doesNotMatch(await app.focus(), /^(BODY|H2|)( |$)/);
                assert.equal(await page.locator('.f05-main').getByText(rest[1].name.replace(' (Theory)', '')).count() > 0, true);
            }
        });

        const soon = ex(60, '2027-01-15', { name: 'Quiz soon', time: '09:00' }), old = Array.from({ length: 8 }, (_, i) => ex(40 + i, '2027-01-0' + (2 + i)));
        await check('BL-D15 coming exams stand before the unrated list in every sort, and the list opens and closes', async () => {
            await seed([...old, soon, oly, mid]);
            const box = page.locator('.f05-queue'); assert.equal(await words(box.locator('summary')), 'How did they go? 8'); assert.equal(await box.getAttribute('open'), null);
            for (const sort of ['attention', 'subject', 'category', 'date']) {
                await page.locator(`[data-feature=F05] [data-sort=${sort}]`).click(); await tick();
                assert.ok(await run(() => [...document.querySelectorAll('.f05-exam')].length === 3 && [...document.querySelectorAll('.f05-exam')].every(e => e.compareDocumentPosition(document.querySelector('.f05-queue')) & 4)), sort);
            }
            await box.locator('summary').click(); await tick(); assert.equal(await page.locator('.f05-asked:visible').count(), 8);
            await run(() => renderExamCountdown()); await tick(); assert.equal(await page.locator('.f05-asked:visible').count(), 8);
            await box.locator('summary').click(); await tick(60000); assert.equal(await page.locator('.f05-asked:visible').count(), 0);
        });
        await check('BL-D15 an exam that is going on stays in the current list', async () => {
            await seed([ex(61, '2027-01-13', { name: 'Lab viva', time: '09:30' }), oly]); assert.equal(await page.locator('.f05-list .f05-exam[data-id="61"]').count(), 1); assert.match(await words(row(61)), /In progress/);
        });
        await check('BL-D15 after a rating, focus goes to the next exam that asks, then to Past exams', async () => {
            await seed([ex(41, '2027-01-04'), ex(42, '2027-01-05'), oly]);
            await row(42).locator('[data-rate="4"]').focus(); await app.press('Enter');
            assert.equal(await run(() => document.activeElement.dataset.id), '41'); assert.equal(await run(() => exams.find(x => x.id === 42).rating), 4);
            await row(41).locator('[data-rate="2"]').focus(); await app.press('Enter'); assert.match(await app.focus(), /Past exams/);
            await page.locator('.f05-pastbox>summary').click(); await tick(); await row(42).locator('[data-ratemenu]').focus(); await app.press('Enter');
            await page.getByRole('menuitem', { name: 'Clear rating' }).click(); await tick(); assert.equal(await run(() => document.activeElement.dataset.id), '42'); assert.equal(await row(42).locator('[data-rate]').count(), 5);
            await app.undo(); assert.equal(await run(() => exams.find(x => x.id === 42).rating), 4);
        });
        await check('BL-D15 a result for an exam without a Marks link says so and links in place', async () => {
            const gone = { ...oly, date: '2027-01-10' }; await seed([gone, mid]);
            await row(21).locator('[data-marks]').click(); await tick();
            assert.match(await words(ask()), /MTH401 Olympiad Qualifier is not linked to Marks/); assert.equal(await run(() => document.body.dataset.activeSub), 'exams');
            await page.getByRole('button', { name: 'Cancel' }).click(); await tick(); assert.equal(await run(() => Study.links.all().length), 0);
            await row(21).locator('[data-marks]').click(); await tick(); await ask().locator('select').selectOption({ label: await ask().locator('option', { hasText: 'Mid Term' }).first().innerText() });
            await page.getByRole('button', { name: 'Link to Marks', exact: true }).last().click(); await tick(900);
            assert.deepEqual(await run(() => [Study.links.all().filter(l => l.type === 'exam-component').map(l => [l.from.id, l.to.id]), document.body.dataset.activeSub]), [[[21, 222]], 'marks']);
        });
        await check('BL-D15 an actual grade decides if a reappear exam is offered', async () => {
            const end = (id, subject, more = {}) => ({ id, subject, subjectId: 's-' + subject.toLowerCase(), name: 'End Term (Theory)', date: '2027-01-11', time: null, cat: 'regular', kind: 'end', mode: 'theory', v: 2, topics: [], ...more });
            const marks = grade => { const m = data().marksState_v1; Object.assign(m.semesters[1].subjects[0], grade ? { grade } : {}); return { marksState_v1: m }; };
            for (const [grade, offered] of [['E', 1], ['A', 0], ['', 0]]) { await seed([end(70, 'SKYTEST')], marks(grade)); assert.equal(await page.locator('[data-reappear="70"]').count(), offered, 'grade ' + grade); }
        });

        const phone = await start(browser, { width: 390, height: 844, extra: { exams_v1: [...old, soon, oly, mid] } }), at390 = on(phone.page);
        await check('BL-D15 at 390 the next exam shows near the top with eight unrated exams', async () => {
            await phone.view('exams'); const top = await at390(60).evaluate(e => e.getBoundingClientRect().top + scrollY); assert.ok(top < 844, 'starts at ' + Math.round(top));
            await phone.page.locator('.f05-queue>summary').click(); await phone.tick();
            assert.ok(await phone.run(() => document.documentElement.scrollWidth <= innerWidth));
            assert.deepEqual(await phone.run(() => [...document.querySelectorAll('.f05-queue :is(button,summary)')].filter(e => e.getClientRects().length && e.getBoundingClientRect().height < 44).map(e => e.className)), []);
        });
        await check('BL-D13 the topics sheet on a phone keeps the blank message and focus', async () => {
            await at390(21).locator('[data-topics]').last().click(); await phone.tick(); await phone.page.locator('dialog[open] [data-addtopic]').click(); await phone.tick();
            assert.match(await phone.text('dialog[open] .f05-topicnote'), /Type a topic name/); assert.equal(await phone.run(() => document.activeElement.id), 'f05-topic-21'); assert.match(await phone.text('dialog[open] h2'), /Topics for MTH401 Olympiad Qualifier/);
        });
        finish(app, phone);
    } finally { await browser.close(); }
})();
