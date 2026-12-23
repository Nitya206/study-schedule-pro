// Backlog checks for flashcards: undo of ratings, what Again does, and correcting a card.
const { assert, chromium, start, suite, card, at } = require('./bl-fixture.cjs');
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    try {
        const app = await start(browser), { page: p, run, tick, press } = app;
        const DAY = 864e5, NOW = at('2027-01-13', '10:00'), SRS = 'studypro_v7_srs', LOG = 'study_reviews_v1';
        const deck = list => Object.fromEntries(list.map(c => [c.id, c]));
        const cards = async code => (await app.store(SRS))[code] || {};
        const mode = timing => ({ settings_v4: { dailyGoal: 4, cards: { timing, offered: true } } });
        const one = (c = card('a', 'What is a nimbus?', 'A rain cloud', { interval: 6, reps: 2, ef: 2.4, lastAt: NOW - 6 * DAY })) => ({ [SRS]: { SKYTEST: deck([c]) }, [LOG]: null });
        const seed = async more => { await app.seed(more); await app.view('srs'); };
        const openDeck = async code => { await p.locator('[data-deck="' + code + '"]').click(); await tick(); };
        const more = async (front, item) => { await p.getByRole('button', { name: 'More for ' + front }).click(); await p.getByRole('menuitem', { name: item, exact: true }).click(); await tick(); };
        const rates = () => p.locator('.f08-rate span').allInnerTexts();
        const toast = async () => (await app.toast()).join(' | ');
        const row = id => p.locator('.f08-item[data-ref="card:' + id + '"]');

        for (const timing of ['classic', 'memory']) await check('BL-D25 undoing a rating keeps a later edit, in ' + timing, async () => {
            await seed({ ...one(), ...mode(timing) });
            const was = (await cards('SKYTEST')).a;
            await press('r', 'Space', '1', 'e'); await p.locator('.f08-edit [name=back]').fill('A cloud that brings rain'); await press('Enter', 'z');
            assert.deepEqual((await cards('SKYTEST')).a, { ...was, back: 'A cloud that brings rain' });
            await press('Escape'); await app.reload();
            assert.deepEqual((await cards('SKYTEST')).a, { ...was, back: 'A cloud that brings rain' });
        });
        await check('BL-D25 the first rating can be undone after the run closes, and older steps stay in reach', async () => {
            await seed({ ...one(), ...mode('classic') });
            const was = (await cards('SKYTEST')).a;
            await run(() => Study.undo.run('Task renamed', () => { todos[0].task = 'Renamed'; saveTodosState(); })); await tick();
            await press('r', 'Space'); await tick(4000); await press('3', 'Escape'); await tick();
            assert.equal(await p.locator('.st-f08-run').count(), 0);
            assert.notDeepEqual((await cards('SKYTEST')).a, was);
            await app.undo(); assert.match(await toast(), /review time in SKYTEST/); assert.equal((await run(() => Study.sessions.list({ source: 'cards' }))).length, 0);
            await app.undo(); assert.match(await toast(), /Good on "What is a nimbus\?"/); assert.deepEqual((await cards('SKYTEST')).a, was);
            const log = await app.store(LOG); assert.equal(log.rows.length, 1); assert.ok(log.rows[0].undoneAt); assert.ok(log.runs[0].end);
            await app.undo(); assert.equal(await run(() => todos[0].task), 'Undated reading');
        });
        await check('BL-D25 the latest rating can be undone after a reload, and undo brings it back', async () => {
            await seed({ ...one(), ...mode('classic') });
            const was = (await cards('SKYTEST')).a;
            await press('r', 'Space', '1', 'Escape'); await app.reload(); await app.view('srs');
            assert.match(await app.text('.f08-last'), /Last rating: Again on "What is a nimbus\?"/);
            const rated = (await cards('SKYTEST')).a;
            await p.getByRole('button', { name: 'Undo last rating' }).click(); await tick();
            assert.deepEqual((await cards('SKYTEST')).a, was); assert.match(await toast(), /Again on "What is a nimbus\?" undone/);
            assert.ok((await app.store(LOG)).rows[0].undoneAt); assert.equal(await p.locator('.f08-last').count(), 0);
            assert.doesNotMatch(await app.focus(), /^BODY/);
            await app.undo(); assert.deepEqual((await cards('SKYTEST')).a, rated);
        });
        await check('BL-D25 the last rating is not offered once the card has a new date', async () => {
            await seed({ ...one(), ...mode('classic') });
            await press('r', 'Space', '3', 'Escape'); assert.equal(await p.locator('.f08-last').count(), 1);
            await openDeck('SKYTEST'); await more('What is a nimbus?', 'Postpone 1 week');
            assert.equal(await p.locator('.f08-last').count(), 0);
        });
        await check('BL-D25 a rating that cannot be stored changes neither the card nor the log', async () => {
            for (const full of [SRS, LOG]) {
                await seed({ ...one(), ...mode('classic') }); const was = (await cards('SKYTEST')).a; await press('r', 'Space');
                await run(full => { const real = Storage.prototype.setItem; window.unfill = () => { Storage.prototype.setItem = real; }; Storage.prototype.setItem = function (k, v) { if (k === full) throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); }; }, full);
                await press('3'); await run(() => unfill());
                assert.deepEqual((await cards('SKYTEST')).a, was); assert.equal((await app.store(LOG))?.rows?.length || 0, 0); assert.match(await toast(), /Not saved, because this browser has no storage left/);
                assert.match(await app.text('.f08-face'), /nimbus/); await press('3'); assert.equal((await app.store(LOG)).rows.length, 1); assert.equal((await cards('SKYTEST')).a.reps, 3); await press('Escape');
            }
        });
        await check('BL-INV3 Classic says Again comes back in this run, and the repeat says it is practice', async () => {
            await seed({ ...one(), ...mode('classic') });
            await press('r', 'Space');
            assert.equal((await rates())[0], 'Later in this run'); assert.doesNotMatch((await rates()).join(), /10 min/);
            await press('1');
            assert.match(await app.text('.f08-why'), /Practice after Again\. The next date stays tomorrow, whatever you pick/);
            const kept = (await cards('SKYTEST')).a;
            await press('Space'); assert.deepEqual(await rates(), ['Later in this run', 'Tomorrow', 'Tomorrow', 'Tomorrow']);
            await press('4'); assert.deepEqual((await cards('SKYTEST')).a, kept); assert.equal(await p.locator('.f08-summary').count(), 1);
        });
        await check('BL-INV3 Memory says when Again returns, and it does', async () => {
            await seed({ ...one(), ...mode('memory') });
            await press('r', 'Space'); assert.equal((await rates())[0], '10 min, or end of this run');
            await press('1'); assert.match(await app.text('.f08-face'), /nimbus/); assert.equal(await app.text('.f08-why'), '');
            const c = (await cards('SKYTEST')).a; assert.equal(c.due - c.lastAt, 6e5);
        });
        await check('BL-INV3 Again keeps every rating in the log, and undo returns the exact schedule', async () => {
            for (const timing of ['classic', 'memory']) {
                await seed({ ...one(), ...mode(timing) }); const was = (await cards('SKYTEST')).a;
                await press('r', 'Space', '1', 'Space', '1', 'Space', '3');
                const rows = (await app.store(LOG)).rows; assert.deepEqual(rows.map(r => r.rating), [1, 1, 3]); assert.equal(rows[0].from, 6);
                const c = (await cards('SKYTEST')).a; assert.ok(c.lapses >= 1); assert.equal(c.front, was.front);
                await press('z', 'z', 'z'); assert.match(await app.text('.f08-why'), /^Again undone/); assert.deepEqual((await cards('SKYTEST')).a, was);
                const kept = (await app.store(LOG)).rows; assert.equal(kept.length, 3); assert.ok(kept.every(r => r.undoneAt)); await press('Escape');
            }
        });
        await check('BL-INV3 review settings explain Again and the first intervals of both timings', async () => {
            await seed(mode('memory')); await p.getByRole('button', { name: 'Review settings' }).click(); await tick();
            const text = await app.text('.f08-explain');
            assert.match(text, /Again brings the card back later in the same run/); assert.match(text, /In Classic its date becomes tomorrow/);
            assert.match(text, /waits 1, 4 or 14 days after Hard, Good or Easy\. In Classic every first rating gives 1 day\. The second gives 3 days for Hard and 4/);
            await p.locator('.st-body [name=target]').fill('80'); await press('Tab');
            assert.doesNotMatch(await app.text('.f08-explain'), /waits 1, 4 or 14/); assert.match(await toast(), /Target recall is now 80%/);
            await p.locator('.st-body [name=order]').selectOption('due'); await tick(); assert.match(await toast(), /Run order: due order/);
            await press('Escape');
        });
        await check('BL-G1 the menu edits both sides and the deck in one step, and undo restores them', async () => {
            await seed(mode('classic')); await openDeck('SKYTEST'); const was = await app.store(SRS), log = await app.store(LOG);
            await more('What is a stratus?', 'Edit card');
            const form = p.locator('dialog.st-ask'); await form.locator('[name=front]').fill(''); await form.getByRole('button', { name: 'Save card' }).click();
            assert.match(await form.innerText(), /Enter question/);
            await press('Escape'); assert.deepEqual(await app.store(SRS), was); assert.match(await app.focus(), /More for What is a stratus/);
            await row('c2').getByRole('button', { name: 'Edit card' }).click(); await tick();
            await form.locator('[name=front]').fill('Define a stratus'); await form.locator('[name=back]').fill('A flat cloud'); await form.locator('[name=deck]').selectOption('MTH401');
            await form.getByRole('button', { name: 'Save card' }).click(); await tick();
            assert.deepEqual((await cards('MTH401')).c2, { ...was.SKYTEST.c2, front: 'Define a stratus', back: 'A flat cloud' }); assert.equal((await cards('SKYTEST')).c2, undefined);
            assert.deepEqual(await app.store(LOG), log); assert.match(await toast(), /"Define a stratus" edited and moved to MTH401/); assert.match(await app.focus(), /What is a cumulus/);
            await app.undo(); assert.deepEqual(await app.store(SRS), was);
        });
        await check('BL-G1 every card row shows an edit button and marks its text at rest', async () => {
            await seed(); await openDeck('SKYTEST');
            assert.equal(await p.locator('.f08-item [data-editcard]').count(), 2); assert.match(await p.locator('.f08-item .f08-back').first().evaluate(e => getComputedStyle(e).textDecoration), /underline dotted/);
        });
        await check('BL-D25 a move names the card and deck, and focus goes to the next card, then the deck', async () => {
            await seed(); await openDeck('SKYTEST');
            await row('c1').locator('.f08-deckchip').focus(); await press('Enter'); await p.getByRole('menuitem', { name: 'MTH401', exact: true }).click(); await tick();
            assert.match(await toast(), /"What is a cumulus\?" moved to MTH401/); assert.match(await app.focus(), /f08-front.*What is a stratus/);
            await more('What is a stratus?', 'Move to another deck'); await p.getByRole('menuitem', { name: 'MTH401', exact: true }).click(); await tick();
            assert.match(await toast(), /"What is a stratus\?" moved to MTH401/); assert.match(await app.focus(), /f08-toggle SKYTEST/);
            assert.equal(Object.keys(await cards('MTH401')).length, 3);
            await app.undo(); await app.undo(); assert.deepEqual(Object.keys(await cards('SKYTEST')).sort(), ['c1', 'c2']);
        });
        await check('BL-D25 a delete names the card, moves focus on and undoes', async () => {
            await seed(); await openDeck('SKYTEST'); const was = await app.store(SRS);
            await more('What is a cumulus?', 'Delete');
            assert.match(await toast(), /"What is a cumulus\?" deleted/); assert.match(await app.focus(), /What is a stratus/);
            await p.locator('#toastContainer').getByRole('button', { name: 'Undo' }).last().click(); await tick(); assert.deepEqual(await app.store(SRS), was);
        });
        finish(app);
    } finally { await browser.close(); }
})();
