// Backlog checks for flashcards, round 2: the composer over a sheet, focus after a run, names for screen readers.
const { assert, chromium, start, suite, card, at } = require('./bl-fixture.cjs');
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    try {
        const app = await start(browser); apps.push(app);
        const { page: p, run, tick, press } = app, SRS = 'studypro_v7_srs';
        const deck = list => Object.fromEntries(list.map(c => [c.id, c]));
        const seed = async more => { await app.seed(more); await app.view('srs'); };
        const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: process.env.SHOTS + '/cards3-' + name + '.png' });
        const toast = async () => (await app.toast()).join(' | ');
        // The name, state and description the browser gives to assistive technology for the focused element.
        const heard = async page => {
            const c = await page.context().newCDPSession(page);
            const { result } = await c.send('Runtime.evaluate', { expression: 'document.activeElement' });
            const { nodes } = await c.send('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false });
            await c.detach(); const n = nodes[0], prop = k => n.properties.find(x => x.name === k)?.value.value;
            return { role: n.role.value, name: n.name.value.replace(/\s+/g, ' ').trim(), description: n.description?.value || '', invalid: String(prop('invalid') ?? 'false'), expanded: prop('expanded') };
        };

        for (const theme of ['dark', 'light']) await check('BL-D25 Add card from a topic sheet on a phone closes the sheet and types in Front, in ' + theme, async () => {
            const a = await start(browser, { width: 390, height: 844, theme }); apps.push(a);
            await a.view('exams'); await a.page.locator('[data-topics="21"]:visible').first().click(); await a.tick();
            assert.equal(await a.page.locator('dialog.st-dialog[open] .f05-topicsheet').count(), 1);
            await a.page.getByRole('button', { name: 'More for Graphs' }).click(); await a.page.getByRole('menuitem', { name: 'Add card', exact: true }).click(); await a.tick();
            assert.equal(await a.page.locator('dialog[open]').count(), 0);
            assert.equal(await a.run(() => document.body.dataset.activeSub), 'srs');
            await a.page.keyboard.type('What is a tree?'); assert.equal(await a.page.locator('.f08-composer [name=front]').inputValue(), 'What is a tree?');
            const box = await a.page.locator('.f08-composer [name=front]').boundingBox(); assert.ok(box.y >= 0 && box.y + box.height <= 844, JSON.stringify(box));
            await a.press('Enter'); await a.page.keyboard.type('A connected graph without cycles'); await a.press('Enter'); await a.tick();
            const made = Object.values((await a.store(SRS)).MTH401).find(c => c.front === 'What is a tree?'); assert.ok(made);
            assert.ok((await a.store('study_links_v1')).some(l => l.type === 'card-topic' && l.from.id === made.id && l.to.id === 'x1'));
            await a.page.locator('.f08-composer [data-add]').click(); await a.tick(); assert.equal(await a.text('#f08-front-e'), 'Enter the front of the card'); await shot(a.page, 'empty-390-' + theme);
            assert.ok(await a.run(() => document.documentElement.scrollWidth <= innerWidth));
        });

        // Two cards are due and three wait, so the Review button is still there after one rating.
        for (const [name, leave] of [['Escape', () => press('Escape')], ['the close button', () => p.locator('.st-f08-run .st-close').click()], ['a click outside', () => p.mouse.click(4, 4)]])
            await check('BL-D33 leaving a run after a rating with ' + name + ' returns to its button', async () => {
                await seed(); await p.locator('.f08-go').focus(); await press('Enter', 'Space', '3'); await leave(); await tick();
                assert.equal(await p.locator('.st-f08-run').count(), 0); assert.match(await app.focus(), /Review 2 cards/);
            });
        await check('BL-D33 an edit and an undone rating in a run return to its button too', async () => {
            await seed(); await p.locator('.f08-go').focus(); await press('Enter', 'e'); await p.locator('.f08-edit [name=back]').fill('A puffy cloud'); await press('Enter', 'Escape'); await tick(); assert.match(await app.focus(), /Review 3 cards/);
            await press('Enter', 'Space', '3', 'z', 'Escape'); await tick(); assert.match(await app.focus(), /Review 3 cards/);
        });
        await check('BL-D33 Done on a finished run returns to the opener, its deck, or the section', async () => {
            await seed(); await p.locator('[data-deck=SKYTEST]').click(); await tick(); await p.locator('[data-deckrun]').focus();
            await press('Enter', 'Space', '3', 'Escape'); await tick(); assert.match(await app.focus(), /Review 1 due/);
            await press('Enter', 'Space', '3'); assert.equal(await p.locator('.f08-summary').count(), 1); await p.locator('.st-f08-run [data-close]').click(); await tick();
            assert.match(await app.focus(), /f08-toggle SKYTEST/);
            await p.locator('.f08-go').click(); await tick(); await press('Space', '3', 'Enter'); await tick(); assert.equal(await p.locator('.st-f08-run').count(), 0); assert.match(await app.focus(), /Flashcards/);
            await p.locator('[data-ahead]').focus(); await press('Enter', 'Escape'); await tick(); assert.match(await app.focus(), /Review ahead/);
        });
        await check('BL-D33 Back to Today after a run puts focus on Today', async () => {
            await seed({ [SRS]: { SKYTEST: deck([card('a', 'One?', 'Yes')]) } }); await p.locator('.f08-go').click(); await tick(); await press('Space', '3'); await p.locator('[data-today]').click(); await tick();
            assert.equal(await run(() => document.body.dataset.activeSub), 'today'); assert.doesNotMatch(await app.focus(), /^BODY/);
            assert.ok(await run(() => document.activeElement.getClientRects().length > 0));
        });
        await check('BL-D33 a run opened from a topic sheet returns to that sheet', async () => {
            const a = await start(browser, { width: 390, height: 844, extra: { study_links_v1: [{ id: 'l1', type: 'card-topic', from: { kind: 'card', id: 'c3' }, to: { kind: 'topic', id: 'x1' } }] } }); apps.push(a);
            await a.view('exams'); await a.page.locator('[data-topics="21"]:visible').first().click(); await a.tick();
            await a.page.getByRole('button', { name: 'More for Graphs' }).click(); await a.page.getByRole('menuitem', { name: 'Review cards', exact: true }).click(); await a.tick();
            await a.press('Space', '3'); await a.press('Escape'); await a.tick();
            assert.equal(await a.page.locator('dialog.st-dialog[open]').count(), 1); assert.match(await a.focus(), /More for Graphs/);
        });

        await check('BL-D33 a screen reader gets the question, then the answer', async () => {
            await seed(); await press('r'); await tick();
            let h = await heard(p); assert.equal(h.role, 'button'); assert.match(h.name, /^Question: What is a cumulus\?$/); assert.equal(h.expanded, false);
            await press('Space'); h = await heard(p); assert.match(h.name, /^Question: What is a cumulus\? Answer: A heap cloud$/); assert.equal(h.expanded, true);
            await press('1', 'Space', '3', 'Space', '3'); h = await heard(p); assert.match(h.name, /cumulus/); assert.match(h.description, /Practice after Again/);
            await press('Escape');
        });

        await check('BL-D33 Add card with an empty side says so by the field', async () => {
            await seed(); const was = await app.store(SRS), error = side => p.locator('#f08-' + side + '-e');
            await p.locator('.f08-composer [data-add]').focus(); await press('Enter');
            assert.equal(await error('front').innerText(), 'Enter the front of the card'); assert.equal(await error('back').innerText(), 'Enter the back of the card');
            assert.equal(await run(() => document.activeElement.name), 'front'); let h = await heard(p); assert.equal(h.invalid, 'true'); assert.equal(h.description, 'Enter the front of the card');
            await shot(p, 'empty-1440'); await p.keyboard.type('What is fog?'); assert.equal(await error('front').textContent(), ''); assert.equal((await heard(p)).invalid, 'false');
            assert.equal(await error('back').innerText(), 'Enter the back of the card');
            await press('Tab', 'Enter'); assert.equal(await run(() => document.activeElement.name), 'back'); assert.equal((await heard(p)).description, 'Enter the back of the card');
            await p.keyboard.type('   '); assert.equal(await error('back').innerText(), 'Enter the back of the card'); assert.deepEqual(await app.store(SRS), was);
            await p.keyboard.type('Cloud on the ground'); await press('Enter'); await tick(); assert.match(await toast(), /"What is fog\?" added to/); assert.equal(await p.locator('.f08-composer .st-error:not(:empty)').count(), 0);
            // Enter on a filled front goes on to the back, with nothing wrong yet.
            await p.keyboard.type('What is dew?'); await press('Enter'); assert.equal(await run(() => document.activeElement.name), 'back'); assert.equal(await p.locator('.f08-composer .st-error:not(:empty)').count(), 0);
        });

        await check('BL-D25 the label of today says what is due now and what comes later', async () => {
            const now = at('2027-01-13', '10:00'), later = card('e', 'E?', 'e', { due: at('2027-01-13', '15:00') });
            const says = () => run(() => [document.querySelector('.craft-recall-forecast .craft-current').getAttribute('aria-label'), document.querySelector('.f08-chart li.now').title, document.querySelector('.f08-chart li.now .f08-sr').textContent]);
            await seed({ [SRS]: { SKYTEST: deck([...['a', 'b', 'c', 'd'].map(x => card(x, x + '?', x, { due: now - 1 })), later]) } });
            assert.deepEqual(await says(), ['Jan 13, 5 cards due today, 4 now and 1 later', 'Today, 5 cards: 4 due now, 1 later today', 'Today, 5 cards: 4 due now, 1 later today']);
            await seed({ [SRS]: { SKYTEST: deck([later]) } }); assert.deepEqual((await says()).slice(0, 2), ['Jan 13, 1 card due later today', 'Today, 1 card later today']);
            await seed({ [SRS]: { SKYTEST: deck([card('a', 'a?', 'a')]) } }); assert.deepEqual((await says()).slice(0, 2), ['Jan 13, 1 card due now', 'Today, 1 card']);
            await seed({ [SRS]: { SKYTEST: deck([...['a', 'b', 'c', 'd'].map(x => card(x, x + '?', x, { due: now - 1 })), later]) } });
            await p.clock.runFor(5 * 36e5 + 6e4); await run(() => document.dispatchEvent(new Event('visibilitychange'))); await tick(); assert.deepEqual((await says()).slice(0, 2), ['Jan 13, 5 cards due now', 'Today, 5 cards']);
        });

        await check('BL-D33 arrow keys on the Deck list keep focus there', async () => {
            await seed(); await p.locator('.f08-composer [name=deck]').focus(); const seen = [];
            // A letter changes a closed list. An arrow key opens its menu, Enter chooses there, and Escape changes nothing.
            const at = () => run(() => { const e = document.activeElement, s = e.closest('select'); return (s?.name || e.tagName) + ':' + s?.value + (s?.matches(':open') ? ' open' : ''); });
            for (const k of ['m', 'p', 'm', 'ArrowDown', 'ArrowDown', 'Enter', 'ArrowDown', 'ArrowUp', 'Enter', 'ArrowDown', 'ArrowDown', 'Escape']) { await press(k); await tick(400); seen.push(await at()); }
            assert.deepEqual(seen, ['deck:MTH401', 'deck:PHY110', 'deck:MTH401', 'deck:MTH401 open', 'deck:MTH401 open', 'deck:PHY110', 'deck:PHY110 open', 'deck:PHY110 open', 'deck:MTH401', 'deck:MTH401 open', 'deck:MTH401 open', 'deck:MTH401']);
            await p.locator('[data-paste]').click(); await p.locator('.st-body [name=deck]').focus(); const was = await at();
            await press('ArrowDown'); assert.equal(await at(), was + ' open'); await press('Escape'); assert.equal(await at(), was); assert.equal(await p.locator('.st-body [name=deck]').count(), 1); await press('Escape');
        });
        finish(...apps);
    } finally { await browser.close(); }
})();
