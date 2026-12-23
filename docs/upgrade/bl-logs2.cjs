// Backlog checks for Logs, part 2: notes, filters and review drafts (D26, P8, G1, G5).
const { assert, chromium, start, suite } = require('./bl-fixture.cjs');
const longText = 'Résumé of the pigeonhole principle with every example from the lecture and the three exercises that need another look before the qualifier';
const more = { quickNotes_v1: [
    { id: 31, text: 'Ask about cloud charts', subject: 'SKYTEST', subjectId: 's-skytest', createdAt: '2027-01-12T09:05:00.000Z' },
    { id: 32, text: 'Pigeonhole proof idea', subject: 'MTH401', subjectId: 's-mth401', createdAt: '2027-01-11T09:05:00.000Z' },
    { id: 33, text: longText, subject: 'MTH401', subjectId: 's-mth401', createdAt: '2027-01-10T09:05:00.000Z' }] };

(async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    try {
        const app = await start(browser, { extra: more }), { page, run, store } = app;
        const host = page.locator('[data-feature=F10]'), note = id => host.locator('.f10-timeline [data-ref="note:' + id + '"]');
        const search = host.locator('[name=query]'), empty = host.locator('.f10-timeline .fx-empty'), panel = host.locator('[data-review]');
        const kind = name => host.locator('.f10-timeline [data-kind=' + name + ']'), subject = host.locator('[name=fsubject]'), date = host.locator('[name=fdate]');
        const sheet = page.locator('dialog[open]'), daily = host.locator('.fx-head [data-act=daily]');
        const button = (at, name) => at.getByRole('button', { name, exact: true });
        const active = () => run(() => document.activeElement.name || document.activeElement.dataset.ref || document.activeElement.tagName);
        const week = async () => (await store('study_week_reviews_v1') || []).find(r => r.id === '2027-01-11');
        await app.view('logs');

        await check('BL-D26.1 the empty state names every filter in use', async () => {
            await kind('notes').click(); await subject.selectOption('PHY110'); await search.fill('pigeon');
            assert.match(await empty.innerText(), /No PHY110 note matches "pigeon"/);
            await date.fill('2027-01-12'); await date.dispatchEvent('change'); await app.tick(50);
            assert.match(await empty.innerText(), /No PHY110 note matches "pigeon" on Tue.*12/);
        });
        await check('BL-D26.2 each filter clears alone, the tab stays and focus goes to the search', async () => {
            await empty.getByRole('button', { name: 'Any date' }).click(); await app.tick(50);
            assert.equal(await active(), 'query');
            assert.deepEqual([await date.inputValue(), await subject.inputValue(), await search.inputValue()], ['', 'PHY110', 'pigeon']);
            await empty.getByRole('button', { name: 'Search all subjects (2)' }).click(); await app.tick(50);
            assert.equal(await note(32).count(), 1); assert.equal(await active(), 'query');
            assert.equal(await kind('notes').getAttribute('aria-pressed'), 'true');
            await subject.selectOption('PHY110'); await button(empty, 'Clear all').click(); await app.tick(50);
            assert.deepEqual([await search.inputValue(), await subject.inputValue(), await kind('notes').getAttribute('aria-pressed'), await active()], ['', '', 'true', 'query']);
            assert.equal(await host.locator('.f10-timeline .f10-note').count(), 3);
        });
        await check('BL-D26.2 a match under another tab is offered, and reviews explain a subject filter', async () => {
            await kind('sessions').click(); await search.fill('cloud');
            await empty.getByRole('button', { name: 'Search all records (1)' }).click(); await app.tick(50);
            assert.equal(await note(31).count(), 1);
            await search.fill(''); await kind('reviews').click(); await subject.selectOption('SKYTEST');
            assert.match(await empty.innerText(), /Reviews have no subject, so the SKYTEST filter hides them/);
            await button(host, 'Clear filters').click(); await kind('notes').click();
        });
        await check('BL-D26.7 search ignores accents and word order', async () => {
            await search.fill('RESUME pigeonhole'); assert.equal(await note(33).count(), 1); assert.equal(await note(32).count(), 0);
            await search.fill('');
        });
        await check('BL-D26.3 a note that a filter hides says so, and Show opens it', async () => {
            await subject.selectOption('SKYTEST');
            await host.locator('[name=noteSubject]').selectOption('General');
            await host.locator('[name=f10note]').fill('Buy graph paper'); await host.locator('[name=f10note]').press('Control+Enter'); await app.tick(50);
            assert.match((await app.toast()).at(-1), /Note saved\. The SKYTEST filter hides it/);
            const id = (await store('quickNotes_v1'))[0].id;
            assert.equal(await note(id).count(), 0);
            await button(page.locator('#toastContainer .toast').last(), 'Show').click(); await app.tick(50);
            assert.equal(await note(id).count(), 1); assert.equal(await active(), 'note:' + id);
            assert.equal(await kind('notes').getAttribute('aria-pressed'), 'true');
            await app.undo(); assert.equal((await store('quickNotes_v1')).length, 3);
        });
        await check('BL-D26.4 the note menu edits and retags, and its text names the action', async () => {
            assert.equal(await note(31).locator('.f10-body').getAttribute('aria-label'), 'Edit note: Ask about cloud charts');
            assert.ok(await note(31).locator('.f10-pen').isVisible(), 'the cue shows at rest');
            await note(31).getByRole('button', { name: 'More note actions' }).click();
            assert.deepEqual((await page.locator('.st-menu button').allInnerTexts()).map(x => x.split('\n')[0]), ['Edit', 'Change subject', 'Pin', 'Link', 'Remove']);
            await app.press('Enter');
            await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type('Ask about radar charts'); await app.press('Control+Enter');
            assert.equal((await store('quickNotes_v1'))[0].text, 'Ask about radar charts');
            assert.match((await app.toast()).at(-1), /Note "Ask about radar charts" changed/);
            assert.match(await app.focus(), /f10-body/);
            await app.undo(); assert.equal((await store('quickNotes_v1'))[0].text, 'Ask about cloud charts');
            await note(31).getByRole('button', { name: 'More note actions' }).click(); await app.press('Enter');
            await page.keyboard.type('zzz'); await app.press('Escape');
            assert.equal((await store('quickNotes_v1'))[0].text, 'Ask about cloud charts', 'Escape keeps the saved text');
        });
        await check('BL-D26.3 a retag out of the filter says so and keeps focus in the list', async () => {
            await subject.selectOption('MTH401');
            await note(32).getByRole('button', { name: 'More note actions' }).click(); await app.press('ArrowDown', 'Enter');
            assert.equal(await run(() => document.activeElement.tagName), 'SELECT');
            await run(() => { const s = document.activeElement; s.value = 'PHY110'; }); await app.press('Enter'); await app.tick(300);
            assert.match((await app.toast()).at(-1), /Note "Pigeonhole proof idea" moved to PHY110\. The MTH401 filter hides it/);
            assert.equal(await active(), 'note:33');
            const n = (await store('quickNotes_v1')).find(x => x.id === 32);
            assert.deepEqual([n.subject, n.subjectId], ['PHY110', 's-phy110']);
            await button(page.locator('#toastContainer .toast').last(), 'Show').click(); await app.tick(50);
            assert.equal(await active(), 'note:32');
            await app.undo(); assert.equal((await store('quickNotes_v1')).find(x => x.id === 32).subject, 'MTH401');
        });
        await check('BL-D26.8 removals name the note or distraction, and focus goes to the next row', async () => {
            await button(note(31), 'Remove note').focus(); await app.press('Enter');
            assert.match((await app.toast()).at(-1), /Note "Ask about cloud charts" removed/);
            assert.equal(await active(), 'note:32');
            await app.undo(); await app.reload(); await app.view('logs');
            assert.equal((await store('quickNotes_v1')).length, 3);
            await kind('distractions').click(); await button(host, 'Remove distraction').click(); await app.tick(50);
            assert.match((await app.toast()).at(-1), /Distraction at \d\d:\d\d, Wed.*13.* removed/);
            assert.equal(await active(), 'query');
            await app.undo(); assert.equal((await store('distractions_v1')).log.length, 1);
            await kind('all').click();
        });
        await check('BL-D26.8 record actions say Edit, Change subject and Remove', async () => {
            const list = await run(() => Study.actions.for('note', 31).map(a => [a.label, a.letter]));
            for (const x of [['Edit', 'E'], ['Change subject', 'S'], ['Remove', 'D']]) assert.ok(list.some(y => y.join() === x.join()), x[0]);
            assert.ok(!list.some(x => x[0] === 'Delete'));
            await app.view('todos');
            await run(() => Study.actions.for('note', 32).find(a => a.label === 'Edit').run()); await app.tick(400);
            assert.deepEqual(await run(() => [document.body.dataset.activeSub, document.activeElement.tagName, document.activeElement.value]), ['logs', 'TEXTAREA', 'Pigeonhole proof idea']);
            await app.press('Escape');
        });

        await check('BL-P8.4 Escape in the daily review keeps a draft and says so, before and after a reload', async () => {
            await daily.focus(); await app.press('Enter');
            assert.equal(await run(() => document.activeElement.id), 'reviewWentWell');
            for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); assert.ok(await run(() => document.activeElement === document.body || !!document.activeElement.closest('dialog[open]')), 'Tab stays inside'); }
            await page.locator('#reviewWentWell').fill('Finished the lab'); await app.press('Escape');
            assert.equal(await sheet.count(), 0);
            assert.match(await app.focus(), /Daily review/);
            assert.match((await app.toast()).at(-1), /Daily review for Wed.*13.* is kept as a draft/);
            assert.equal((await store('dailyReviews_v1')).length, 0, 'a draft is not a saved review');
            await app.reload(); await app.view('logs');
            await daily.click();
            assert.equal(await page.locator('#reviewWentWell').inputValue(), 'Finished the lab');
            assert.match(await sheet.innerText(), /Draft from .*, not saved yet/);
            await button(sheet, 'Save review').click(); await app.tick(50);
            assert.equal((await store('dailyReviews_v1'))[0].wentWell, 'Finished the lab');
            assert.equal(await store('study_log_drafts_v1'), null);
            await daily.click(); assert.ok(!/not saved yet/.test(await sheet.innerText())); await app.press('Escape');
        });
        await check('BL-P8.4 a daily draft can be discarded and brought back, and undoing a save keeps the text', async () => {
            await daily.click(); await page.locator('#reviewToImprove').fill('Start at eight'); await app.press('Escape');
            await daily.click(); await button(sheet, 'Discard draft').click();
            assert.equal(await page.locator('#reviewToImprove').inputValue(), '');
            assert.equal(await page.locator('#reviewWentWell').inputValue(), 'Finished the lab', 'the saved text stays');
            await button(page.locator('#toastContainer .toast').last(), 'Undo').click();
            assert.equal(await page.locator('#reviewToImprove').inputValue(), 'Start at eight');
            await button(sheet, 'Save review').click(); await app.undo();
            assert.equal((await store('dailyReviews_v1'))[0].toImprove, '');
            await daily.click(); assert.equal(await page.locator('#reviewToImprove').inputValue(), 'Start at eight');
            await button(sheet, 'Discard draft').click(); await app.press('Escape');
        });
        await check('BL-P8 a draft of an earlier day stays within reach', async () => {
            await app.seed({ study_log_drafts_v1: { week: {}, daily: { '2027-01-12': { wentWell: 'Late words', toImprove: '', at: 1799800000000 } } } }); await app.view('logs');
            await host.locator('details[data-key=dailies] > summary').click();
            const row = host.locator('[data-key=dailies] li button');
            assert.match(await row.innerText(), /draft, not saved[\s\S]*Late words/);
            await row.click(); await button(sheet, 'Save review').click(); await app.tick(50);
            assert.deepEqual((await store('dailyReviews_v1')).map(r => [r.date, r.wentWell]), [['2027-01-12', 'Late words']]);
        });
        await check('BL-P8 an unsaved edit to a saved weekly review survives a reload', async () => {
            await panel.locator('[name=workedWell]').fill('Mornings'); await button(panel, 'Save review').click(); await app.tick(50);
            await panel.locator('[name=improve]').fill('Sleep');
            assert.match(await panel.innerText(), /Not saved yet\. Your answers are kept as a draft/);
            await app.reload(); await app.view('logs');
            assert.equal(await panel.locator('[name=improve]').inputValue(), 'Sleep');
            assert.match(await panel.innerText(), /Not saved yet/);
            assert.equal((await week()).answers.improve, '', 'the saved review is unchanged');
            await button(panel, 'Discard draft').click(); await app.tick(50);
            assert.equal(await panel.locator('[name=improve]').inputValue(), '');
            await button(page.locator('#toastContainer .toast').last(), 'Undo').click(); await app.tick(50);
            assert.equal(await panel.locator('[name=improve]').inputValue(), 'Sleep');
            await button(panel, 'Save changes').click(); await app.tick(50);
            assert.equal((await week()).answers.improve, 'Sleep'); assert.equal(await store('study_log_drafts_v1'), null);
        });
        await check('BL-D26.6 Clear answers clears a saved review, says so, keeps its versions and undoes', async () => {
            await app.tick(1000); await button(panel, 'Clear answers').click(); await app.tick(50); // The guard against a double click has passed.
            assert.match((await app.toast()).at(-1), /Answers cleared for .*11.* to .*17/);
            assert.equal(await active(), 'workedWell');
            const r = await week();
            assert.deepEqual([r.answers.workedWell, r.answers.improve, r.versions.length, r.versions[1].answers.improve], ['', '', 3, 'Sleep']);
            assert.equal((await store('analyticsState_v4')).weeklyReview.workedWell, '');
            await app.undo();
            assert.equal(await panel.locator('[name=improve]').inputValue(), 'Sleep'); assert.equal((await week()).versions.length, 2);
        });
        await check('BL-D26.6 clearing an unsaved review brings the typed text back on undo', async () => {
            await app.seed(); await app.view('logs');
            assert.equal(await button(panel, 'Clear answers').isVisible(), false, 'nothing to clear yet');
            await panel.locator('[name=focus]').fill('Graphs'); await button(panel, 'Clear answers').click(); await app.tick(1000);
            assert.equal(await panel.locator('[name=focus]').inputValue(), '');
            await button(page.locator('#toastContainer .toast').last(), 'Undo').click(); await app.tick(50);
            assert.equal(await panel.locator('[name=focus]').inputValue(), 'Graphs');
        });
        await check('BL-P8 a saved review with missing totals opens, and clearing all data drops the drafts', async () => {
            // Such rows can arrive from another device while the page is open.
            await app.seed(); await app.view('logs');
            await run(() => Study.write('study_week_reviews_v1', [
                { id: '2027-01-04', from: '2027-01-04', to: '2027-01-10', facts: {}, answers: { workedWell: 'Labs' } },
                { id: '2026-12-28', from: '2026-12-28', to: '2027-01-03', facts: { totalSec: 3600 }, versions: [{}, {}] }]));
            await app.tick(200);
            assert.match(await host.innerText(), /Past reviews/i);
            await host.locator('details[data-key="w-2027-01-04"] > summary').click();
            const text = await host.locator('details[data-key="w-2027-01-04"]').innerText();
            assert.match(text, /25m/); assert.match(text, /Some saved totals are missing/); assert.match(text, /Labs/); assert.doesNotMatch(text, /NaN|undefined|Invalid/);
            await panel.locator('[data-week="2027-01-04"]').first().click(); await app.tick(50);
            assert.doesNotMatch(await panel.innerText(), /NaN|undefined|Invalid/);
            await daily.click(); await page.locator('#reviewWentWell').fill('private'); await app.press('Escape');
            assert.ok(await store('study_log_drafts_v1'));
            await run(() => studyBackup.apply(Object.fromEntries(studyKeys.map(k => [k, null])))); await app.reload();
            assert.equal(await store('study_log_drafts_v1'), null);
        });
        finish(app);
    } finally { await browser.close(); }
})();
