// Backlog checks for flashcards: notices, bulk actions, search, the due rule, touch and layout.
const { assert, chromium, start, suite, card, at } = require('./bl-fixture.cjs');
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    try {
        const app = await start(browser); apps.push(app);
        const { page: p, run, tick, press } = app, SRS = 'studypro_v7_srs';
        const deck = list => Object.fromEntries(list.map(c => [c.id, c]));
        const cards = async code => (await app.store(SRS))[code] || {};
        const seed = async more => { await app.seed(more); await app.view('srs'); };
        const openDeck = async code => { await p.locator('[data-deck="' + code + '"]').click(); await tick(); };
        const more = async (front, item) => { await p.getByRole('button', { name: 'More for ' + front }).click(); await p.getByRole('menuitem', { name: item, exact: true }).click(); await tick(); };
        const toast = async () => (await app.toast()).join(' | ');
        const five = { [SRS]: { SKYTEST: deck(['Cirrus', 'Cumulus', 'Stratus', 'Nimbus', 'Résumé of fog'].map((n, i) => card('k' + i, n + '?', 'Cloud ' + i))) } };

        await check('BL-G5 topic and exam link notices name the card, the topic and the exam', async () => {
            await seed(); await openDeck('MTH401');
            await more('Define a bijection', 'Set topic'); await p.getByRole('menuitem', { name: /^Graphs/ }).click(); await tick(); assert.match(await toast(), /"Define a bijection" linked to Graphs/);
            await more('Define a bijection', 'Set topic'); await p.getByRole('menuitem', { name: 'No topic' }).click(); await tick(); assert.match(await toast(), /Graphs removed from "Define a bijection"/);
            await app.undo(); assert.equal((await app.store('study_links_v1')).filter(l => l.type === 'card-topic').length, 1);
            await p.locator('[data-link=MTH401]').click(); await p.getByRole('menuitem', { name: /Olympiad/ }).click(); await tick(); assert.match(await toast(), /MTH401 cards linked to .*Olympiad Qualifier/);
            await p.locator('[data-link=MTH401]').click(); await p.getByRole('menuitem', { name: 'No exam' }).click(); await tick(); assert.match(await toast(), /MTH401 cards unlinked from .*Olympiad Qualifier/);
        });
        await check('BL-G5 card actions name the card', async () => {
            await seed(); await openDeck('SKYTEST'); const was = await cards('SKYTEST');
            for (const [item, text] of [['Suspend', /"What is a stratus\?" suspended/], ['Resume', /"What is a stratus\?" resumed/], ['Postpone 1 week', /"What is a stratus\?" postponed to .*20/], ['Review now', /"What is a stratus\?" is due now/], ['Reset progress', /Progress reset for "What is a stratus\?"/], ['Leave out of exam timing', /"What is a stratus\?" left out of exam timing/]]) {
                await more('What is a stratus?', item); assert.match(await toast(), text); assert.doesNotMatch(await app.focus(), /^BODY/, item);
            }
            for (let i = 0; i < 6; i++) await app.undo();
            assert.deepEqual(await cards('SKYTEST'), was);
            await p.locator('[data-edit="card:c1:back"]').click(); await p.locator('.st-inline textarea').fill('A puffy cloud'); await press('Control+Enter'); await tick();
            assert.match(await toast(), /"What is a cumulus\?": answer changed/); assert.match(await app.focus(), /A puffy cloud/);
        });
        await check('BL-G5 a bulk delete names the deck and the first cards, cancels, deletes and undoes', async () => {
            await seed(five); await openDeck('SKYTEST'); const was = await cards('SKYTEST');
            await p.getByRole('button', { name: 'Select', exact: true }).click(); await p.locator('[data-bulk=all]').click(); await tick(); await p.locator('[data-bulk=delete]').click(); await tick();
            const text = await app.text('dialog.st-ask'); assert.match(text, /Delete 5 cards in SKYTEST\?/); assert.match(text, /"Cirrus\?", "Cumulus\?", "Stratus\?" and 2 more\. Their review progress goes too/);
            await press('Escape'); await tick(); assert.deepEqual(await cards('SKYTEST'), was); assert.match(await app.focus(), /Delete/);
            await p.locator('[data-bulk=delete]').click(); await tick(); await p.locator('.st-ask').getByRole('button', { name: 'Delete' }).click(); await tick();
            assert.deepEqual(await cards('SKYTEST'), {}); assert.match(await toast(), /5 cards in SKYTEST deleted/); assert.match(await app.focus(), /f08-toggle SKYTEST/);
            await app.undo(); assert.deepEqual(await cards('SKYTEST'), was);
        });
        await check('BL-D25 selecting inside a search takes only the cards it shows', async () => {
            await seed(five); await openDeck('SKYTEST'); await p.locator('[name=search]').fill('stratus'); await tick();
            await p.getByRole('button', { name: 'Select', exact: true }).click(); await p.getByRole('button', { name: 'Select matches' }).click(); await tick();
            assert.match(await app.text('.f08-bulk'), /1 selected/);
            await p.locator('[data-bulk=suspend]').click(); await tick(); assert.match(await toast(), /"Stratus\?" suspended/); assert.match(await app.focus(), /Select matches/);
            assert.deepEqual(Object.values(await cards('SKYTEST')).filter(c => c.suspended).map(c => c.front), ['Stratus?']);
        });
        await check('BL-D25 an empty search quotes it, names the deck and clears, and accents do not matter', async () => {
            await seed(five); await openDeck('SKYTEST'); await p.locator('[name=search]').fill('resume'); await tick(); assert.equal(await p.locator('.f08-item').count(), 1);
            await p.locator('[name=search]').fill('zebra <b>'); await tick(); assert.match(await app.text('.f08-inside .fx-empty'), /No card in SKYTEST matches "zebra <b>"\./);
            await p.getByRole('button', { name: 'Clear search' }).click(); await tick();
            assert.equal(await p.locator('.f08-item').count(), 5); assert.equal(await run(() => document.activeElement.name), 'search'); assert.equal(await p.locator('[name=search]').inputValue(), '');
        });
        await check('BL-D25 one rule says which cards are due, with and without a date', async () => {
            const now = at('2027-01-13', '10:00');
            await seed({ [SRS]: { SKYTEST: deck([{ id: 'n', front: 'No date', back: 'b' }, card('p', 'Past', 'b', { due: now - 1 }), card('e', 'Exactly now', 'b', { due: now }), card('f', 'Future', 'b', { due: now + 36e5 }), card('s', 'Held', 'b', { due: 1, suspended: true })]) } });
            assert.deepEqual(await run(t => Study.cards.due(t).map(e => e.id).sort(), now), ['e', 'n', 'p']);
            assert.deepEqual(await run(t => [Study.cards.count(t), Study.cards.count(t - 1), f08.dueCount(), getDueCardsCount(), +document.querySelector('.f08-big strong').textContent], now), [3, 2, 3, 3, 3]);
            assert.match(await run(() => document.querySelector('.craft-recall-forecast .craft-current')?.getAttribute('aria-label') || ''), /, 4 cards due/);
        });
        await check('BL-D25 cancelling an edit in place or in a run changes nothing', async () => {
            await seed(); const was = await app.store(SRS); await openDeck('SKYTEST');
            await p.locator('[data-edit="card:c1:front"]').click(); await p.locator('.st-inline textarea').fill('x'); await press('Escape');
            await press('r', 'e'); await p.locator('.f08-edit [name=front]').fill('y'); await press('Escape'); assert.match(await app.focus(), /f08-card/); await press('Escape'); await tick();
            assert.deepEqual(await app.store(SRS), was);
        });
        const LONG = 'What does the ' + 'Averylongunbrokenword'.repeat(4) + ' question ask about clouds and rain ';
        for (const [width, theme] of [[390, 'dark'], [390, 'light'], [820, 'dark'], [1024, 'dark'], [1440, 'light'], [1440, 'dark']]) await check('BL-G1 the deck, run and settings fit at ' + width + ' in ' + theme, async () => {
            const a = await start(browser, { width, theme, height: { 390: 844, 1024: 640 }[width], extra: { [SRS]: { SKYTEST: deck([card('a', LONG, LONG, { lapses: 8 }), card('c1', 'What is a cumulus?', 'A heap cloud'), card('c2', 'What is a stratus?', 'A layer cloud')]) }, settings_v4: { dailyGoal: 4, cards: { timing: 'memory', offered: true } } } }); apps.push(a);
            const shot = name => process.env.SHOTS && a.page.screenshot({ path: process.env.SHOTS + '/cards-' + width + '-' + theme + '-' + name + '.png' });
            const fits = async () => assert.deepEqual(await a.run(() => [document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll('.st-dialog .st-body')].every(x => x.scrollWidth <= x.clientWidth + 1), [...document.querySelectorAll('.f08-rate')].every(x => x.scrollWidth <= x.clientWidth + 1)]), [true, true, true]);
            if (width === 390) {
                const c = await a.page.context().newCDPSession(a.page); await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 }); await c.send('Emulation.setEmitTouchEventsForMouse', { enabled: false }).catch(() => {});
            }
            await a.view('srs'); await a.page.locator('[data-deck=SKYTEST]').click(); await a.tick(); await fits(); await a.page.locator('.f08-library').scrollIntoViewIfNeeded(); await a.page.locator('.f08-tools').evaluate(e => e.scrollIntoView({ block: 'start' })); await shot('deck');
            const box = await a.page.locator('.f08-item [data-editcard]').first().boundingBox(); if (width === 390) assert.ok(box.width >= 44 && box.height >= 44, JSON.stringify(box));
            await a.page.locator('.f08-go').click(); await a.tick(); await a.press('Space'); await fits(); await shot('run');
            const r = await a.page.locator('.f08-g1').boundingBox(); assert.ok(r.height >= 44 && r.y + r.height <= a.page.viewportSize().height, JSON.stringify(r));
            if (await a.run(() => matchMedia('(pointer:coarse) and (not (any-pointer:fine))').matches)) { assert.match(await a.text('.f08-hard'), /Hard to hold/); assert.doesNotMatch(await a.text('.f08-hard'), /Press E/); }
            else { assert.notEqual(width, 390); assert.match(await a.text('.f08-hard'), /Press E/); }
            await a.press('1'); await a.press('z'); await shot('undone'); await a.press('1', 'Escape'); await a.tick(3000); await fits();
            await a.page.locator('.f08-last').evaluate(e => e.scrollIntoView({ block: 'center' })); await shot('last');
            await a.page.locator('[data-settings]').click(); await a.tick(); await fits(); await shot('settings'); await a.press('Escape');
            await a.page.locator('[data-editcard]').first().click(); await a.tick(); await fits(); await shot('edit');
            await a.close();
        });
        finish(...apps);
    } finally { await browser.close(); }
})();
