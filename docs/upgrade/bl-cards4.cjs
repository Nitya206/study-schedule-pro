// Backlog checks for flashcards, round 3: with full browser storage every form keeps its text and nothing claims success.
const { assert, chromium, start, suite, card, at } = require('./bl-fixture.cjs');
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    try {
        const app = await start(browser); apps.push(app);
        const { page: p, run, tick, press } = app, SRS = 'studypro_v7_srs', LOG = 'study_reviews_v1', LINKS = 'study_links_v1';
        const deck = list => Object.fromEntries(list.map(c => [c.id, c]));
        const seed = async more => { await app.seed(more); await app.view('srs'); };
        // Fills the storage to its last character, then leaves `room` characters free.
        const fill = (room = 0) => run(room => {
            let cur = '';
            for (let s = 1 << 20; s >= 1; s >>= 1) for (;;) { try { localStorage.setItem('filler', cur + 'x'.repeat(s)); cur += 'x'.repeat(s); } catch { break; } }
            if (room) localStorage.setItem('filler', cur.slice(room));
        }, room);
        const free = () => run(() => localStorage.removeItem('filler'));
        const clear = () => run(() => document.querySelectorAll('#toastContainer .toast').forEach(t => t.remove()));
        const stored = () => run(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /^(study|settings_v4|exams_v1|todos)/.test(k) && !/^study_recent/.test(k)).sort()));
        const memory = () => run(() => JSON.stringify(v7.srs));
        const open = () => p.locator('dialog[open]').count();
        const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: process.env.SHOTS + '/cards4-' + name + '.png' });
        // Runs an action with no storage left: one notice, the stored data and the cards in memory stay as they were.
        const refused = async (act, room) => {
            const was = [await stored(), JSON.stringify(JSON.parse(await memory()))];
            await clear(); await fill(room); await act(); await tick();
            const notes = await app.toast();
            assert.equal(notes.length, 1, 'one notice: ' + JSON.stringify(notes)); assert.match(notes[0], /not saved|no storage left/i);
            assert.equal(await stored(), was[0], 'stored data'); assert.equal(await memory(), was[1], 'cards in memory');
        };
        const primary = () => p.locator('dialog[open] footer .primary').click();

        await check('BL-R3 Link exam with full storage says so once and links nothing', async () => {
            await seed(); await p.locator('[data-link=MTH401]').click(); await tick();
            await refused(() => p.getByRole('menuitem', { name: /Olympiad/ }).click());
            assert.equal(await p.locator('[data-link=MTH401]').innerText(), 'Link exam'); assert.deepEqual(app.errors, []);
            await free(); await p.locator('[data-link=MTH401]').click(); await tick(); await p.getByRole('menuitem', { name: /Olympiad/ }).click(); await tick();
            assert.equal((await app.store(LINKS)).filter(l => l.type === 'deck-exam').length, 1); assert.match((await app.toast()).join(), /MTH401 cards linked to/);
        });
        for (const [width, theme] of [[1440, 'dark'], [390, 'light']]) await check('BL-R3 Paste list keeps the list until its cards are stored, at ' + width, async () => {
            const a = await start(browser, { width, theme }); apps.push(a);
            const full = () => a.run(() => { let cur = ''; for (let s = 1 << 20; s >= 1; s >>= 1) for (;;) { try { localStorage.setItem('filler', cur + 'x'.repeat(s)); cur += 'x'.repeat(s); } catch { break; } } });
            const list = 'What is hail? | Ice balls\nWhat is sleet? | Rain and snow', count = () => a.run(() => Object.values(v7.srs).reduce((n, d) => n + Object.keys(d).length, 0));
            await a.view('srs'); await a.page.locator('[data-paste]').click(); await a.page.locator('dialog[open] textarea').fill(list); await a.tick();
            const had = await count(); await full(); await a.page.locator('dialog[open] footer .primary').click(); await a.tick();
            assert.equal(await a.page.locator('dialog[open] textarea').inputValue(), list); assert.equal(await a.page.locator('dialog[open] [data-row]:checked').count(), 2);
            assert.equal(await count(), had); assert.equal((await a.toast()).length, 1); assert.match((await a.toast())[0], /Not saved/); await shot(a.page, 'paste-' + width);
            await a.run(() => localStorage.removeItem('filler')); await a.page.locator('dialog[open] footer .primary').click(); await a.tick();
            assert.equal(await a.page.locator('dialog[open]').count(), 0); assert.equal(await count(), had + 2); assert.match((await a.toast()).join(), /2 cards added to/); assert.match(await a.focus(), /Paste list/);
            await a.undo(); assert.equal(await count(), had);
        });
        await check('BL-R3 the composer and a card made from a topic keep their text, and leave no card in memory', async () => {
            await seed();
            for (const topic of [undefined, 'x1']) {
                await run(t => f08.openComposer('MTH401', t), topic); await p.locator('.f08-composer [name=front]').fill('What is a graph?'); await p.locator('.f08-composer [name=back]').fill('Nodes and edges');
                await refused(() => p.locator('.f08-composer [data-add]').click());
                assert.deepEqual([await p.locator('.f08-composer [name=front]').inputValue(), await p.locator('.f08-composer [name=back]').inputValue()], ['What is a graph?', 'Nodes and edges']);
                await free();
            }
            await p.locator('.f08-composer [data-add]').click(); await tick(); assert.equal(await p.locator('.f08-composer [name=front]').inputValue(), '');
            assert.ok((await app.store(LINKS)).some(l => l.type === 'card-topic' && l.to.id === 'x1'));
        });
        await check('BL-R3 Edit card stays open with its text, then saves, moves and undoes in one step', async () => {
            await seed(); await p.locator('[data-deck=SKYTEST]').click(); await tick(); await p.locator('[data-editcard=c1]').click(); await tick();
            const answer = 'A heap cloud, ' + 'bright on top and flat below. '.repeat(20).trim();
            await p.locator('dialog[open] [name=back]').fill(answer); await p.locator('dialog[open] [name=deck]').selectOption('MTH401');
            await refused(primary);
            assert.equal(await p.locator('dialog[open] [name=back]').inputValue(), answer); assert.equal(await p.locator('dialog[open] [name=deck]').inputValue(), 'MTH401');
            assert.match(await p.locator('dialog[open] .st-formError').innerText(), /still here/); await shot(p, 'edit-1440');
            await free(); await primary(); await tick(); assert.equal(await open(), 0);
            assert.equal((await app.store(SRS)).MTH401.c1.back, answer); assert.equal((await app.store(SRS)).SKYTEST.c1, undefined); assert.doesNotMatch(await app.focus(), /^BODY/);
            await app.undo(); assert.equal((await app.store(SRS)).SKYTEST.c1.back, 'A heap cloud');
        });
        await check('BL-R3 Edit card closes without a save when nothing changed, and on Cancel', async () => {
            await seed(); await p.locator('[data-deck=SKYTEST]').click(); await tick(); const was = await stored();
            for (const button of ['.primary', 'button:not(.primary)']) { await p.locator('[data-editcard=c1]').click(); await tick(); if (button !== '.primary') await p.locator('dialog[open] [name=back]').fill('Other'); await p.locator('dialog[open] footer ' + button).first().click(); await tick(); assert.equal(await open(), 0); assert.match(await app.focus(), /f08-more/); }
            assert.equal(await stored(), was);
        });
        await check('BL-R3 moving, a topic, suspending and postponing change nothing and keep the selection', async () => {
            await seed(); await p.locator('[data-deck=SKYTEST]').click(); await tick(); await p.locator('[data-selecting]').click(); await p.locator('[data-bulk=all]').click(); await tick();
            await refused(() => p.locator('[data-bulk=suspend]').click()); assert.match(await p.locator('.f08-bulk').innerText(), /2 selected/);
            await refused(async () => { await p.locator('[data-bulk=move]').click(); await tick(); await p.getByRole('menuitem', { name: 'PHY110' }).click(); }); assert.match(await p.locator('.f08-bulk').innerText(), /2 selected/);
            await refused(async () => { await p.locator('[data-more="card:c1"]').click(); await tick(); await p.getByRole('menuitem', { name: 'Postpone 1 week' }).click(); });
        });
        await check('BL-R3 a rating that is not stored leaves its card on screen, at any amount of room', async () => {
            let kept = 0, passed = 0;
            for (const room of [0, 60, 120, 180, 240, 300, 360, 420, 480, 560, 700, 1200]) {
                await seed(); await p.locator('.f08-go').click(); await tick(); await press('Space');
                const face = await p.locator('.f08-face').first().innerText(), was = [await app.store(SRS), (await app.store(LOG))];
                await clear(); await fill(room); await press('3'); await tick();
                const now = await app.store(LOG), notes = await app.toast();
                if (now.rows.length > was[1].rows.length) { passed++; assert.notEqual(await p.locator('.f08-face').first().innerText(), face); assert.deepEqual(notes, []); }
                else { kept++; assert.equal(await p.locator('.f08-face').first().innerText(), face, 'card at room ' + room); assert.equal(await p.locator('.st-f08-run [data-rate]').count(), 4); assert.deepEqual([await app.store(SRS), now], was, 'data at room ' + room); assert.equal(notes.length, 1, JSON.stringify(notes)); }
                await free(); if (now.rows.length === was[1].rows.length) { await press('3'); assert.equal((await app.store(LOG)).rows.length, was[1].rows.length + 1); }
                await press('Escape'); await tick();
            }
            assert.ok(kept > 2 && passed > 0, kept + ' kept, ' + passed + ' passed');
        });
        await check('BL-R3 an edit in a run stays open with its text', async () => {
            await seed(); await p.locator('.f08-go').click(); await tick(); await press('e'); await p.locator('.f08-edit [name=back]').fill('A puffy cloud that grows upward on warm days');
            await refused(() => p.locator('.f08-edit [data-save]').click()); assert.equal(await p.locator('.f08-edit [name=back]').inputValue(), 'A puffy cloud that grows upward on warm days');
            await free(); await p.locator('.f08-edit [data-save]').click(); assert.equal(await p.locator('.f08-edit').count(), 0); await press('Escape'); await tick();
        });
        await check('BL-R3 review time that has no room is not claimed, and is added once there is room', async () => {
            const one = { [SRS]: { SKYTEST: deck([card('a', 'One?', 'Yes')]) }, [LOG]: null, study_sessions_v1: null };
            const cardsTime = async () => ((await app.store('study_sessions_v1')) || []).filter(s => s.source === 'cards').length;
            let later = 0;
            for (const room of [500, 640, 780, 920]) {
                await seed(one); await p.locator('.f08-go').click(); await tick(20000); await press('Space'); await fill(room); await press('3'); await tick();
                if (!await p.locator('.f08-summary').count() || await cardsTime()) { await free(); await press('Escape'); await tick(); continue; }
                later++; assert.match(await p.locator('.f08-time').innerText(), /not saved yet/); await clear();
                await p.locator('.st-f08-run [data-close]').click(); await tick(); assert.equal(await open(), 0); assert.doesNotMatch((await app.toast()).join(), /added to/); assert.equal(await cardsTime(), 0);
                await free(); await app.reload(); assert.equal(await cardsTime(), 1); await app.reload(); assert.equal(await cardsTime(), 1);
            }
            assert.ok(later, 'no room size reached the summary without the time');
        });
        await check('BL-R3 Review settings go back to the stored value', async () => {
            await seed(); await p.locator('[data-settings]').click(); await tick(); const was = await p.locator('dialog[open] [name=newPerDay]').inputValue();
            await refused(async () => { await p.locator('dialog[open] [name=newPerDay]').fill('123'); await press('Tab'); }); assert.equal(await p.locator('dialog[open] [name=newPerDay]').inputValue(), was);
            await free(); await p.locator('dialog[open] [name=newPerDay]').fill('12'); await press('Tab'); assert.equal((await app.store('settings_v4')).cards.newPerDay, 12); await primary();
        });
    } finally { finish(...apps); await browser.close(); }
})();
