// Backlog checks for Logs, part 4: full storage, two open tabs, and undo after Clear answers.
const { assert, chromium, url, start, suite } = require('./bl-fixture.cjs');
const WEEK = '2027-01-11', DRAFTS = 'study_log_drafts_v1', WEEKS = 'study_week_reviews_v1', DAILY = 'dailyReviews_v1';

(async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    try {
        const app = await start(browser), { page, run, store } = app;
        const parts = p => ({ host: p.locator('[data-feature=F10]'), panel: p.locator('[data-feature=F10] [data-review]'), sheet: p.locator('dialog[open]') });
        const { host, panel, sheet } = parts(page);
        const button = (box, name) => box.getByRole('button', { name, exact: true });
        const answer = (name, p = page) => parts(p).panel.locator('[name=' + name + ']');
        const type = async (box, text) => { await box.click(); await box.page().keyboard.press('Control+End'); await box.page().keyboard.type(text); };
        const row = async () => (await store(WEEKS) || []).find(r => r.id === WEEK);
        const undo = () => button(page.locator('#toastContainer .toast').last(), 'Undo').click();
        // Uses up the storage to the last character.
        const fill = () => run(() => { let cur = localStorage.getItem('filler') || ''; for (let n = 1 << 22; n >= 1; n >>= 1) for (;;) { try { localStorage.setItem('filler', cur + 'x'.repeat(n)); cur += 'x'.repeat(n); } catch { break; } } });
        const free = () => run(() => localStorage.removeItem('filler'));
        const refusedOnly = async () => { const t = await app.toast(); assert.ok(t.length && t.every(x => /^! ?Not saved/.test(x)), JSON.stringify(t)); };
        const fresh = async (extra) => { await free(); await app.seed(extra); await app.view('logs'); };
        const settle = async () => { for (let i = 0; i < 4; i++) { await app.tick(400); await page.waitForTimeout(60); } };
        const second = async () => { const q = await page.context().newPage(); q.on('pageerror', e => app.errors.push(e.message)); await q.goto(url); await settle(); await q.evaluate(() => { v8.visit = 'logs'; jump('logs'); }); await settle(); return q; };

        await app.view('logs');
        await check('BL-R3.1 a weekly review keeps its answers when storage is full, and says where they are', async () => {
            await fill();
            await type(answer('workedWell'), 'Early mornings before class'); await app.tick(1200);
            await type(answer('focus'), 'Graph theory'); await app.tick(1200);
            assert.equal(app.errors.length, 0, app.errors.join());
            assert.match(await panel.innerText(), /no storage left\. Your answers stay only while this page is open/);
            assert.doesNotMatch(await panel.innerText(), /kept as a draft/);
            await button(panel, 'Save review').click(); await app.tick(1200);
            const shown = async () => [await answer('workedWell').inputValue(), await answer('focus').inputValue()];
            assert.deepEqual(await shown(), ['Early mornings before class', 'Graph theory']);
            await refusedOnly(); assert.equal(await row(), undefined);
            assert.equal(await run(() => document.activeElement.textContent), 'Save review');
            await app.view('today'); await app.view('logs'); assert.deepEqual(await shown(), ['Early mornings before class', 'Graph theory']);
        });
        await check('BL-R3.1 the answers are stored once there is room, and Save works', async () => {
            // Coming back to the page runs the minute clock.
            await free(); await run(() => document.dispatchEvent(new Event('visibilitychange'))); await app.tick(100);
            assert.ok(await store(DRAFTS)); assert.match(await panel.innerText(), /kept as a draft/);
            await button(panel, 'Save review').click(); await app.tick(50);
            const r = await row(); assert.equal(r.answers.workedWell, 'Early mornings before class'); assert.equal(r.answers.focus, 'Graph theory'); assert.ok(r.facts);
            assert.equal(await store(DRAFTS), null);
        });
        await check('BL-R3.1 the daily review stays open with its text when storage is full', async () => {
            await fresh(); await fill();
            await host.locator('.fx-head [data-act=daily]').click();
            await page.locator('#reviewWentWell').fill('Finished the lab file'); await page.locator('#reviewToImprove').fill('Start earlier');
            assert.match(await sheet.innerText(), /no storage left/);
            await button(sheet, 'Save review').click(); await app.tick(300);
            assert.equal(await sheet.count(), 1); await refusedOnly();
            assert.deepEqual([await page.locator('#reviewWentWell').inputValue(), await page.locator('#reviewToImprove').inputValue()], ['Finished the lab file', 'Start earlier']);
            await app.press('Escape'); assert.equal(await sheet.count(), 0);
            assert.match((await app.toast()).at(-1), /no room to be stored/); assert.doesNotMatch((await app.toast()).at(-1), /kept as a draft/);
            await host.locator('.fx-head [data-act=daily]').click();
            assert.equal(await page.locator('#reviewToImprove').inputValue(), 'Start earlier');
            await free(); await button(sheet, 'Save review').click(); await app.tick(50);
            assert.equal(await sheet.count(), 0); assert.deepEqual((await store(DAILY)).map(r => [r.wentWell, r.toImprove]), [['Finished the lab file', 'Start earlier']]);
            assert.equal(await store(DRAFTS), null); assert.equal(await run(() => localStorage.getItem('lastDailyReview')), '2027-01-13');
        });
        await check('BL-R3.1 Skip closes the daily review when storage is full', async () => {
            await fresh(); await run(() => localStorage.removeItem('lastDailyReview')); await fill();
            await host.locator('.fx-head [data-act=daily]').click(); await button(sheet, 'Skip').click(); await app.tick(100);
            assert.equal(await sheet.count(), 0); assert.equal(app.errors.length, 0, app.errors.join());
        });

        await check('BL-R3.3 a refused Clear answers claims nothing and keeps the text', async () => {
            await fresh(); await type(answer('workedWell'), 'Labs'); await app.tick(1200); await button(panel, 'Save review').click(); await app.tick(5000);
            await run(() => document.querySelectorAll('#toastContainer .toast').forEach(t => t.remove())); await fill();
            // The cleared version is longer than the answers it replaces, so there is no room for it.
            await button(panel, 'Clear answers').click(); await app.tick(1200);
            await refusedOnly(); assert.equal((await app.toast()).length, 1);
            assert.equal(await answer('workedWell').inputValue(), 'Labs'); assert.equal((await row()).answers.workedWell, 'Labs');
        });
        await check('BL-R3.3 a note and a logged session stay in their forms when storage is full', async () => {
            await fresh(); await fill();
            const box = host.locator('[name=f10note]');
            await box.fill('Ask about cirrus'); await button(host, 'Save note').click(); await app.tick(300);
            assert.equal(await box.inputValue(), 'Ask about cirrus'); await refusedOnly(); assert.equal((await store('quickNotes_v1')).length, 2);
            assert.equal(await run(() => document.activeElement.textContent), 'Save note');
            await button(host.locator('.fx-head'), 'Log time').click();
            await sheet.locator('[data-min="30"]').click(); await sheet.locator('[name=note]').fill('Cloud types');
            await button(sheet, 'Save').click(); await app.tick(300);
            assert.equal(await sheet.count(), 1); assert.equal(await sheet.locator('[name=note]').inputValue(), 'Cloud types');
            assert.match(await sheet.locator('[data-error]').innerText(), /Not saved/); assert.equal(app.errors.length, 0, app.errors.join());
            await free(); await button(sheet, 'Save').click(); await app.tick(300);
            assert.equal(await sheet.count(), 0); assert.equal((await store('study_sessions_v1')).at(-1).note, 'Cloud types');
            await button(host, 'Save note').click(); await app.tick(50);
            assert.equal(await box.inputValue(), ''); assert.equal((await store('quickNotes_v1')).length, 3);
        });
        await check('BL-R3.3 logging a planned block keeps its form when storage is full', async () => {
            await fresh({ scheduleState_v4: { currentDay: 'wednesday', slotsByDay: { wednesday: [{ id: 'b1', time: '05:00-06:00', activity: 'MTH401', type: 'study' }] } } });
            await button(host.locator('.f10-checks'), 'Log it').first().click(); await fill();
            const form = host.locator('[data-form=logit]'); await form.locator('[name=minutes]').fill('45'); await button(form, 'Save').click(); await app.tick(300);
            assert.equal(await form.locator('[name=minutes]').inputValue(), '45'); assert.match(await form.innerText(), /no storage left/); await refusedOnly();
        });

        await check('BL-R3.2 two tabs write different weekly answers and all of them stay', async () => {
            await fresh(); const q = await second();
            await type(answer('workedWell'), 'One'); await settle();
            assert.equal(await answer('workedWell', q).inputValue(), 'One', 'the other tab shows it');
            await type(answer('improve', q), 'Two'); await settle();
            await type(answer('focus'), 'Three'); await settle();
            const want = { workedWell: 'One', improve: 'Two', focus: 'Three' };
            assert.deepEqual((await row()).answers, want);
            for (const p of [page, q]) for (const k in want) assert.equal(await answer(k, p).inputValue(), want[k]);
            await button(parts(q).panel, 'Save review').click(); await settle();
            assert.deepEqual((await row()).answers, want); assert.ok((await row()).facts);
            // An edit of a saved review waits as a draft, and both tabs add to the same one.
            await type(answer('workedWell'), ' more'); await type(answer('improve', q), ' more'); await settle();
            await button(panel, 'Save changes').click(); await settle();
            assert.deepEqual((await row()).answers, { workedWell: 'One more', improve: 'Two more', focus: 'Three' });
            await q.close();
        });
        await check('BL-R3.2 without a pause between the tabs no weekly answer goes', async () => {
            await fresh(); const q = await second();
            await type(answer('workedWell'), 'One'); await type(answer('improve', q), 'Two'); await type(answer('focus'), 'Three'); await settle();
            await page.reload(); await settle(); await app.view('logs');
            assert.deepEqual((await row()).answers, { workedWell: 'One', improve: 'Two', focus: 'Three' });
            await q.close();
        });
        await check('BL-R3.2 a daily draft of one tab outlives weekly answers and daily answers of another', async () => {
            await fresh(); const q = await second();
            const open = p => parts(p).host.locator('.fx-head [data-act=daily]').click();
            await open(page); await type(page.locator('#reviewWentWell'), 'Long daily answer'); await app.press('Escape'); await settle();
            await type(answer('workedWell', q), 'Weekly words'); await settle();
            assert.equal((await store(DRAFTS)).daily['2027-01-13'].wentWell, 'Long daily answer');
            await open(page); await open(q); await settle();
            await type(q.locator('#reviewToImprove'), 'Sleep'); await settle();
            assert.equal(await page.locator('#reviewToImprove').inputValue(), 'Sleep');
            await type(page.locator('#reviewWentWell'), ' and more'); await settle();
            await button(sheet, 'Save review').click(); await settle();
            assert.deepEqual((await store(DAILY)).map(r => [r.wentWell, r.toImprove]), [['Long daily answer and more', 'Sleep']]);
            await button(parts(q).sheet, 'Save review').click(); await settle();
            assert.equal((await store(DAILY)).length, 1, 'one review per day'); await q.close();
        });

        for (const saved of [true, false]) await check('BL-R3.4 the notice brings cleared answers back and they stay stored, ' + (saved ? 'after Save' : 'before Save'), async () => {
            await fresh(); await type(answer('workedWell'), 'Early mornings'); await app.tick(1200);
            if (saved) { await button(panel, 'Save review').click(); await app.tick(1300); } // The guard against a double click has passed.
            await button(panel, 'Clear answers').click(); await app.tick(300);
            assert.equal(await answer('workedWell').inputValue(), '');
            await undo(); await app.tick(300);
            assert.equal(await answer('workedWell').inputValue(), 'Early mornings');
            await answer('workedWell').click(); await app.press('Tab'); await page.keyboard.type('Fewer tabs'); await app.tick(1200);
            await button(panel, saved ? 'Save changes' : 'Save review').click(); await app.tick(300);
            assert.deepEqual((await row()).answers, { workedWell: 'Early mornings', improve: 'Fewer tabs', focus: '' });
            await app.reload(); await app.view('logs'); assert.equal(await answer('workedWell').inputValue(), 'Early mornings');
        });
        await check('BL-R3.4 an answer typed after Clear stays beside the ones Undo brings back', async () => {
            await fresh(); await type(answer('workedWell'), 'Labs'); await app.tick(1200); await button(panel, 'Save review').click(); await app.tick(1300);
            await button(panel, 'Clear answers').click(); await app.tick(300); await type(answer('focus'), 'Sleep'); await app.tick(300);
            await undo(); await app.tick(1200);
            assert.deepEqual([await answer('workedWell').inputValue(), await answer('focus').inputValue()], ['Labs', 'Sleep']);
            assert.equal((await row()).answers.workedWell, 'Labs');
        });
        finish(app);
    } finally { await browser.close(); }
})();
