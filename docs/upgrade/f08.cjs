// Checks for flashcards: timing, exam fit, adding, decks, review runs and run time.
// The clock is fixed at Wednesday 13 January 2027, 10:00.
const assert = require('node:assert/strict');
const { open, chromium } = require('./walk.cjs');
(async () => {
    const browser = await chromium.launch(), page = await open(browser, 1440, 'dark'), errors = [], results = [];
    page.setDefaultTimeout(15000);
    page.on('pageerror', e => errors.push(e.message));
    const run = (fn, arg) => page.evaluate(fn, arg);
    const tick = ms => page.clock.runFor(ms || 400);
    const check = async (name, fn) => {
        try { await fn(); results.push(true); console.log('PASS', name); }
        catch (error) { results.push(false); console.log('FAIL', name, error.message.split('\n').slice(0, 14).join(' | ')); }
        await run(() => { document.querySelectorAll('dialog.st-dialog .st-close').forEach(b => b.click()); Study.ui.closePopover(); document.getElementById('toastContainer')?.replaceChildren(); }).catch(() => {});
    };
    const DAY = 864e5, NOW = new Date('2027-01-13T10:00:00').getTime();
    await page.clock.install({ time: new Date(NOW) });
    const card = (id, more = {}) => ({ id, front: 'Question ' + id, back: 'Answer ' + id, ef: 2.5, interval: 1, reps: 1, lapses: 0, due: NOW - 3600e3, ...more });
    const deck = list => Object.fromEntries(list.map(c => [c.id, c]));
    const show = () => run(() => { v8.visit = 'srs'; jump('srs'); });
    const seed = async (data = {}) => {
        await run(data => {
            localStorage.clear();
            const all = { study_subjects_v1: [{ code: 'CSE205', weeklyHours: 7 }, { code: 'MTH166', weeklyHours: 5 }], ...data };
            for (const [k, v] of Object.entries(all)) localStorage.setItem(k, JSON.stringify(v));
        }, data);
        await page.reload({ timeout: 45000 }); await tick(900); await show(); await tick(600);
    };
    const stored = key => run(k => JSON.parse(localStorage.getItem(k)), key);
    const cards = async (code = 'CSE205') => (await stored('studypro_v7_srs'))?.[code] || {};
    const dayOf = ms => run(ms => localDate(new Date(ms)), ms);
    const undo = async () => { await run(() => Study.undo.last()); await tick(); };
    const key = async k => { await page.keyboard.press(k); await tick(100); };
    const exam = (id, date, more = {}) => ({ id, subject: 'CSE205', name: 'MTE', date, ...more });
    const deckLink = (id, examId) => ({ id, type: 'deck-exam', from: { kind: 'subject', id: 's-cse205', subjectId: 's-cse205' }, to: { kind: 'exam', id: examId } });
    const open_ = async code => { await page.locator('[data-deck="' + code + '"]').click(); await tick(); };

    await seed();

    await check('A08-1 memory timing matches the published FSRS-4.5 vectors', async () => {
        // py-fsrs 2.5.0, tests/test_fsrs.py. Its learning step between the first two ratings has no counterpart here.
        const got = await run(now => {
            const w = [1.14, 1.01, 5.44, 14.67, 5.3024, 1.5662, 1.2503, .0028, 1.5489, .1763, .9953, 2.7473, .0179, .3105, .3976, 0, 2.0902];
            const card = { ef: 2.5, interval: 0, reps: 0, lapses: 0, due: now }, out = [];
            let at = now;
            for (const g of [3, 3, 3, 3, 3, 1, 1, 3, 3, 3, 3, 3]) {
                f08.memory(card, g, at, { w, target: .9 });
                out.push(g === 1 ? 0 : card.interval);
                at = card.due;
            }
            return out;
        }, NOW);
        assert.deepEqual(got, [5, 16, 43, 106, 236, 0, 0, 12, 25, 47, 85, 147]);
        // fsrs-rs test_next_interval.
        assert.deepEqual(await run(() => [.1, .2, .3, .4, .5, .6, .7, .8, .9, 1].map(r => f08.model.interval(1, r))), [422, 102, 43, 22, 13, 8, 4, 2, 1, 1]);
        assert.deepEqual(await run(now => [2, 3, 4].map(g => f08.memory({ reps: 0, lapses: 0 }, g, now, { target: .9 }).interval), NOW), [1, 4, 14]);
    });

    await check('a classic card converts so an on-time Good multiplies stability by its ease', async () => {
        const r = await run(() => {
            const s = f08.model.convert({ reps: 3, interval: 10, ef: 2.2 }), m = f08.model;
            return [s.s, m.recalled(s.d, s.s, m.recall(10, s.s), 3) / s.s, f08.model.convert({ reps: 0, lapses: 2 }).s, f08.model.convert({ reps: 0, lapses: 0 })];
        });
        assert.equal(r[0], 10); assert.ok(Math.abs(r[1] - 2.2) < 1e-6, r[1]); assert.equal(r[2], .4872); assert.equal(r[3], null);
    });

    await check('classic timing gives the results the app gave before', async () => {
        const bad = await run(() => {
            const before = (card, rating) => {
                let { ef = 2.5, interval = 0, reps = 0, lapses = 0 } = card;
                if (rating === 0) { reps = 0; interval = 1; lapses++; ef = Math.max(1.3, ef - .2); }
                else {
                    if (reps === 0) interval = 1;
                    else if (reps === 1) interval = rating === 1 ? 3 : 4;
                    else interval = Math.max(1, Math.round(interval * ef * (rating === 1 ? .6 : rating === 3 ? 1.3 : 1)));
                    reps++;
                    const q = rating === 1 ? 3 : rating === 2 ? 4 : 5;
                    ef = Math.max(1.3, ef + (.1 - (5 - q) * (.08 + (5 - q) * .02)));
                }
                return [ef, interval, reps, lapses];
            };
            const out = [];
            for (const ef of [1.3, 2.1, 2.5, 2.8]) for (const interval of [0, 1, 4, 30]) for (const reps of [0, 1, 2, 5]) for (let g = 0; g < 4; g++) {
                const c = { ef, interval, reps, lapses: 1 }, a = before(c, g), b = f08.classic({ ...c }, g + 1, 0);
                if (JSON.stringify(a) !== JSON.stringify([b.ef, b.interval, b.reps, b.lapses]) || b.due !== a[1] * 864e5) out.push([ef, interval, reps, g]);
            }
            return out;
        });
        assert.deepEqual(bad, []);
    });

    const three = { studypro_v7_srs: { CSE205: deck([card('a'), card('b', { due: NOW + 5 * DAY, interval: 5, reps: 3 }), card('c', { due: NOW + 9 * DAY })]) }, settings_v4: { dailyGoal: 4 } };

    await check('A08-2 an existing student stays on Classic and no date moves before acceptance', async () => {
        await seed(three);
        const raw = await run(() => [localStorage.studypro_v7_srs, localStorage.settings_v4, localStorage.study_reviews_v1 || '']);
        assert.match(await page.locator('[data-feature=F08] .fx-head').innerText(), /Classic timing/);
        await page.reload({ timeout: 45000 }); await tick(900); await show(); await tick();
        assert.deepEqual(await run(() => [localStorage.studypro_v7_srs, localStorage.settings_v4, localStorage.study_reviews_v1 || '']), raw);
        await page.getByRole('button', { name: 'Accept', exact: true }).click(); await tick();
        assert.equal((await stored('settings_v4')).cards.timing, 'memory');
        assert.equal(await run(() => localStorage.studypro_v7_srs), raw[0]);
        await undo();
        assert.equal((await stored('settings_v4')).cards?.timing, undefined);
        await page.getByRole('button', { name: 'Keep Classic' }).click(); await tick();
        assert.equal((await stored('settings_v4')).cards.timing, 'classic');
        assert.equal(await page.locator('.f08-strip').count(), 0);
    });

    await check('a student without cards starts on Memory timing, with one open composer', async () => {
        await seed();
        assert.ok(await page.locator('.f08-composer [name=front]').isVisible());
        assert.equal(await page.locator('.f08-hero').count(), 0);
        await run(() => createSRSCard('CSE205', 'q', 'a')); await tick();
        assert.equal((await stored('settings_v4')).cards.timing, 'memory');
        assert.equal(await page.locator('.f08-strip').count(), 0);
    });

    await check('ten cards take one click and 20 control keys, and each one undoes', async () => {
        await seed();
        await page.locator('.f08-composer [name=front]').click();
        for (let i = 0; i < 10; i++) {
            await page.keyboard.type('front ' + i); await page.keyboard.press('Tab');
            await page.keyboard.type('back ' + i); await page.keyboard.press('Enter'); await tick(100);
            assert.equal(await run(() => document.activeElement.name + '|' + document.activeElement.value), 'front|');
        }
        assert.equal(Object.keys(await cards()).length, 10);
        await undo();
        assert.equal(Object.keys(await cards()).length, 9);
        await page.locator('.f08-composer [name=front]').fill('two');
        await page.keyboard.press('Shift+Enter'); await page.keyboard.type('lines');
        assert.equal(await page.locator('.f08-composer [name=front]').inputValue(), 'two\nlines');
    });

    await check('a subject added from the composer becomes the deck', async () => {
        await seed();
        await page.locator('.f08-composer [name=deck]').selectOption('__new');
        await page.locator('dialog [name=code]').fill('PHY110'); await key('Enter'); await tick();
        assert.equal(await page.locator('.f08-composer [name=deck]').inputValue(), 'PHY110');
    });

    await check('new cards start under the daily limit, and Start now brings one forward', async () => {
        await seed({ settings_v4: { cards: { newPerDay: 2, timing: 'classic' } } });
        for (const n of [1, 2, 3]) await run(n => createSRSCard('CSE205', 'q' + n, 'a'), n);
        await tick();
        const list = Object.values(await cards());
        assert.deepEqual(await Promise.all(list.map(c => dayOf(c.due))), ['2027-01-13', '2027-01-13', '2027-01-14']);
        await open_('CSE205');
        assert.match(await page.locator('.f08-cards').innerText(), /Starts tomorrow/);
        await page.getByRole('button', { name: 'Start now' }).click(); await tick();
        assert.ok(Object.values(await cards()).every(c => c.due <= NOW + 60e3));
    });

    await check('a pasted list is previewed, flags problems and undoes as one batch', async () => {
        await seed({ studypro_v7_srs: { CSE205: deck([card('a', { front: 'Stack' })]) } });
        await page.getByRole('button', { name: 'Paste list' }).click(); await tick();
        await page.locator('.st-body textarea').fill('Front,Back\nQueue\tFIFO\nHeap :: tree\nTrie | prefix\nGraph - nodes\n"a, b",c\nStack,LIFO\nlonely\nQueue,again'); await tick();
        assert.match(await page.locator('.f08-preview p').innerText(), /5 new cards · 2 duplicates · 1 incomplete/);
        await page.getByRole('button', { name: 'Add 5 cards' }).click(); await tick();
        const list = Object.values(await cards());
        assert.equal(list.length, 6);
        assert.ok(list.some(c => c.front === 'a, b' && c.back === 'c'));
        await undo();
        assert.equal(Object.keys(await cards()).length, 1);
    });

    const ten = { studypro_v7_srs: { CSE205: deck(Array.from({ length: 10 }, (_, i) => card('k' + i, { due: NOW - (20 - i) * 3600e3 }))) } };

    await check('ten reviews take 22 keys and add run time to the ledger once', async () => {
        await seed(ten);
        await key('r');
        assert.equal(await page.locator('.st-f08-run h2').innerText(), 'CSE205 · 1 of 10');
        for (let i = 0; i < 10; i++) { await tick(5000); await key('Space'); await key('3'); }
        assert.match(await page.locator('.f08-summary').innerText(), /10\s*cards reviewed[\s\S]*added to CSE205/);
        const rows = await run(() => Study.sessions.list({ source: 'cards' }));
        assert.equal(rows.length, 1); assert.ok(rows[0].durationSec >= 50 && rows[0].durationSec < 60, rows[0].durationSec);
        await key('Escape');
        assert.equal(await page.locator('.st-f08-run').count(), 0);
        const log = await stored('study_reviews_v1');
        assert.equal(log.rows.length, 10); assert.equal(log.runs.length, 1); assert.ok(log.runs[0].end);
        assert.deepEqual(log.runs[0].sessionIds, [rows[0].id]);
        const own = () => run(() => ['studypro_v7_srs', 'study_reviews_v1', 'study_sessions_v1', 'study_links_v1', 'settings_v4'].map(k => localStorage.getItem(k)));
        const raw = await own();
        await page.reload({ timeout: 45000 }); await tick(900); await show(); await tick();
        assert.deepEqual(await own(), raw);
    });

    await check('a card counts at most 60 seconds, and the added time can be undone', async () => {
        await seed({ studypro_v7_srs: { CSE205: deck([card('a')]) } });
        await key('r'); await tick(200000); await key('Space'); await key('3');
        assert.equal((await run(() => Study.sessions.list({ source: 'cards' })))[0].durationSec, 60);
        await page.locator('[data-untime]').click(); await tick();
        assert.equal((await run(() => Study.sessions.list({ source: 'cards' }))).length, 0);
    });

    await check('A08-4 a run inside a study session adds no second time', async () => {
        await seed(ten);
        await run(() => localStorage.setItem('study_live_session_v1', JSON.stringify({ id: 'x', state: 'running', segments: [] })));
        await key('r'); await tick(3000); await key('Space'); await key('3'); await key('Escape'); await tick();
        assert.equal((await run(() => Study.sessions.list({ source: 'cards' }))).length, 0);
        await run(() => localStorage.removeItem('study_live_session_v1'));
        await key('r'); await tick(8000); await key('Space'); await key('3');
        // A session logged over the same minutes takes them.
        await run(() => Study.sessions.add({ subject: 'CSE205', durationSec: 600, source: 'focus' }));
        await key('Escape'); await tick();
        assert.equal((await run(() => Study.sessions.list({ source: 'cards' }))).length, 0);
    });

    await check('Z restores the exact card, keeps the row and keyboard paths work', async () => {
        await seed(three);
        const before = (await cards()).a;
        await key('r'); await key('Space'); await key('4');
        assert.notDeepEqual((await cards()).a, before);
        await key('z');
        assert.deepEqual((await cards()).a, before);
        const rows = (await stored('study_reviews_v1')).rows;
        assert.equal(rows.length, 1); assert.ok(rows[0].undoneAt);
        assert.ok(await page.locator('.f08-answer').isVisible());
        await key('e');
        await page.locator('.f08-edit [name=back]').fill('Fixed r z 3 answer');
        await key('Enter');
        assert.equal((await cards()).a.back, 'Fixed r z 3 answer');
        await key('e'); await key('Escape');
        assert.equal(await page.locator('.st-f08-run').count(), 1);
    });

    await check('Again returns at the end of the run and Classic keeps its date', async () => {
        await seed({ studypro_v7_srs: { CSE205: deck([card('a', { due: NOW - 2 * DAY }), card('b')]) } });
        await key('r'); await key('Space');
        assert.match(await page.locator('.f08-g1').innerText(), /Later in this run/);
        await key('1');
        const after = (await cards()).a;
        assert.deepEqual([after.interval, after.reps, after.lapses, after.due - after.lastAt], [1, 0, 1, DAY]);
        await key('Space'); await key('3'); await key('Space');
        assert.match(await page.locator('.f08-face').first().innerText(), /Question a/);
        await key('3');
        assert.deepEqual((await cards()).a, after);
        assert.equal(await page.locator('.f08-summary').count(), 1);
    });

    await check('memory timing returns Again in 10 minutes and shows each date', async () => {
        await seed({ ...three, settings_v4: { cards: { timing: 'memory', offered: true } } });
        await key('r'); await key('Space');
        const labels = await page.locator('.f08-rate span').allInnerTexts();
        assert.equal(labels[0], '10 min, or end of this run'); assert.notEqual(labels[2], labels[3]);
        await key('1');
        const c = (await cards()).a;
        assert.equal(c.due - c.lastAt, 600000); assert.ok(c.s > 0 && c.d >= 1);
    });

    await check('a card without due or ease is due and can be rated', async () => {
        await seed({ studypro_v7_srs: { CSE205: { a: { id: 'a', front: 'q', back: 'a' } } } });
        assert.equal(await run(() => getDueCardsCount()), 1);
        await key('r'); await key('Space'); await key('3');
        const c = (await cards()).a;
        assert.equal(c.interval, 1); assert.equal(c.ef, 2.5);
    });

    await check('a run left open ends on the next launch, once', async () => {
        await seed(ten);
        await key('r'); await tick(4000); await key('Space'); await key('3');
        await page.reload({ timeout: 45000 }); await tick(900); await show(); await tick();
        assert.ok((await stored('study_reviews_v1')).runs[0].end);
        assert.equal((await run(() => Study.sessions.list({ source: 'cards' }))).length, 1);
        await page.reload({ timeout: 45000 }); await tick(900);
        assert.equal((await run(() => Study.sessions.list({ source: 'cards' }))).length, 1);
    });

    const far = { studypro_v7_srs: { CSE205: deck([1, 2, 3, 4].map(i => card('f' + i, { due: NOW + (i * 5) * DAY, interval: i * 5, reps: 3 }))) }, exams_v1: [exam(1, '2027-01-18')], settings_v4: { cards: { timing: 'classic', offered: true } } };

    await check('A08-3 linking a deck moves reviews before the exam, and unlink or undo restores them', async () => {
        await seed(far);
        const before = await cards();
        await page.locator('[data-link=CSE205]').click(); await tick();
        assert.match(await page.locator('.st-menu').innerText(), /Moves 4 reviews earlier/);
        await page.locator('.st-menu button').first().click(); await tick();
        const fitted = Object.values(await cards());
        for (const c of fitted) { assert.ok(await dayOf(c.due) < '2027-01-18'); assert.equal(c.baseDue, before[c.id].due); }
        assert.match(await page.locator('[data-feature=F08]').innerText(), /of 4 cards likely remembered on exam day\. Estimate/);
        await open_('CSE205');
        assert.match(await page.locator('.f08-cards').innerText(), /Moved up for CSE205 MTE/);
        await undo();
        assert.deepEqual(await cards(), before);
        assert.equal((await stored('study_links_v1') || []).length, 0);
        await page.locator('[data-link=CSE205]').click(); await page.locator('.st-menu button').first().click(); await tick();
        await page.locator('[data-link=CSE205]').click(); await page.getByRole('menuitem', { name: 'No exam' }).click(); await tick();
        assert.deepEqual(Object.values(await cards()).map(c => [c.due, c.baseDue]), Object.values(before).map(c => [c.due, undefined]));
    });

    await check('an exam date change refits from the original dates, and a finished exam restores them', async () => {
        await seed({ ...far, study_links_v1: [deckLink('l1', 1)] });
        const base = Object.values(far.studypro_v7_srs.CSE205).map(c => c.due);
        const setDate = async (date, rating) => { await run(([date, rating]) => { exams[0].date = date; exams[0].rating = rating; localStorage.setItem('exams_v1', JSON.stringify(exams)); }, [date, rating]); await tick(); };
        await setDate('2027-01-25');
        const moved = Object.values(await cards());
        assert.equal(moved[0].due, base[0]);
        for (const c of moved) assert.ok(await dayOf(c.due) < '2027-01-25');
        await setDate('2027-01-25', 4);
        assert.deepEqual(Object.values(await cards()).map(c => [c.due, c.baseDue, c.fitFor]), base.map(d => [d, undefined, undefined]));
        const raw = await run(() => localStorage.studypro_v7_srs);
        await page.reload({ timeout: 45000 }); await tick(900);
        assert.equal(await run(() => localStorage.studypro_v7_srs), raw);
    });

    await check('a rating near an exam lands before the exam day, and the button says so', async () => {
        await seed({ studypro_v7_srs: { CSE205: deck([card('a', { interval: 8, reps: 3 })]) }, exams_v1: [exam(1, '2027-01-18')], study_links_v1: [deckLink('l1', 1)], settings_v4: { cards: { timing: 'classic', offered: true } } });
        await key('r'); await key('Space');
        assert.match(await page.locator('.f08-g3').innerText(), /Sunday/);
        await key('3');
        const c = (await cards()).a;
        assert.equal(await dayOf(c.due), '2027-01-17'); assert.equal(await dayOf(c.baseDue), '2027-02-02');
    });

    await check('exam reviews spread within the daily minutes and report any excess', async () => {
        const list = Array.from({ length: 12 }, (_, i) => card('s' + i, { due: NOW + 30 * DAY, interval: 30, reps: 4 }));
        await seed({ studypro_v7_srs: { CSE205: deck(list) }, exams_v1: [exam(1, '2027-01-16')], settings_v4: { cards: { timing: 'classic', offered: true, dailyMin: 1 } } });
        await page.locator('[data-link=CSE205]').click(); await tick();
        assert.match(await page.locator('.st-menu').innerText(), /Moves 12 reviews earlier$/m);
        await page.locator('.st-menu button').first().click(); await tick();
        const days = {};
        for (const c of Object.values(await cards())) { const d = await dayOf(c.due); days[d] = (days[d] || 0) + 1; }
        assert.deepEqual(days, { '2027-01-13': 4, '2027-01-14': 4, '2027-01-15': 4 });
    });

    await check('exam timing turns off for one exam, and undo turns it back on', async () => {
        await seed({ ...far, study_links_v1: [deckLink('l1', 1)] });
        const fitted = await cards();
        assert.ok(fitted.f1.baseDue);
        await page.getByRole('checkbox', { name: 'Move reviews before this exam' }).uncheck(); await tick();
        assert.ok(Object.values(await cards()).every(c => !c.baseDue));
        await undo();
        assert.deepEqual(await cards(), fitted);
    });

    await check('the readiness row reviews the weak cards, and topics offer their cards', async () => {
        await seed({ ...far, exams_v1: [exam(1, '2027-02-20', { topics: [{ id: 'tp1', name: 'Stacks' }] })] });
        await run(() => Study.actions.for('topic', 'tp1')[0].run()); await tick();
        assert.equal(await page.locator('.f08-composer [name=topic]').inputValue(), 'tp1');
        await page.locator('.f08-composer [name=front]').fill('LIFO?'); await page.keyboard.press('Tab'); await page.keyboard.type('stack'); await key('Enter');
        assert.equal((await stored('study_links_v1')).filter(l => l.type === 'card-topic').length, 1);
        assert.match((await run(() => Study.facts.for('topic', 'tp1')))[0].text, /1 card, 1 due/);
        assert.match((await run(() => Study.facts.for('exam', 1)))[0].text, /0 of 1 card likely/);
        await page.getByRole('button', { name: 'Review the other 1' }).click(); await tick();
        assert.equal(await page.locator('.st-f08-run').count(), 1);
    });

    await check('a typo takes two clicks, and a move takes two and keeps progress', async () => {
        await seed(three);
        await open_('CSE205');
        await page.locator('[data-edit="card:a:front"]').click();
        await page.locator('.st-inline textarea').fill('Fixed'); await key('Control+Enter'); await tick();
        assert.equal((await cards()).a.front, 'Fixed');
        const was = (await cards()).a;
        await page.locator('[data-move="a"]').click();
        await page.getByRole('menuitem', { name: 'MTH166', exact: true }).click(); await tick();
        assert.deepEqual((await cards('MTH166')).a, was);
        assert.equal((await cards()).a, undefined);
        await undo(); await undo();
        assert.equal((await cards()).a.front, 'Question a');
    });

    await check('a move onto a taken id stops and names the card', async () => {
        await seed({ studypro_v7_srs: { CSE205: deck([card('a')]), MTH166: deck([card('a', { front: 'Other one' })]) } });
        await open_('CSE205');
        await page.locator('[data-move="a"]').click();
        await page.getByRole('menuitem', { name: 'MTH166', exact: true }).click(); await tick();
        assert.match(await page.locator('#toastContainer').innerText(), /already has a card with the same id: Question a/);
        assert.equal((await cards()).a.front, 'Question a'); assert.equal((await cards('MTH166')).a.front, 'Other one');
    });

    await check('A08-5 suspended cards are never due, and decks stay the only top level', async () => {
        await seed(three);
        await open_('CSE205');
        await page.getByRole('button', { name: 'More for Question a' }).click();
        await page.getByRole('menuitem', { name: 'Suspend' }).click(); await tick();
        const c = (await cards()).a;
        assert.equal(new Date(c.due).getUTCFullYear(), 2100); assert.equal(c.heldDue, NOW - 3600e3);
        assert.equal(await run(() => getDueCardsCount()), 0);
        assert.deepEqual(Object.keys(await stored('studypro_v7_srs')), ['CSE205']);
        await page.getByRole('button', { name: 'More for Question a' }).click();
        await page.getByRole('menuitem', { name: 'Resume' }).click(); await tick();
        assert.equal((await cards()).a.due, NOW - 3600e3); assert.equal((await cards()).a.heldDue, undefined);
        for (const name of ['Postpone 1 week', 'Review now', 'Reset progress', 'Leave out of exam timing']) {
            await page.getByRole('button', { name: 'More for Question b' }).click();
            await page.getByRole('menuitem', { name }).click(); await tick();
        }
        const b = (await cards()).b;
        assert.deepEqual([b.reps, b.interval, b.noFit], [0, 0, true]);
        for (let i = 0; i < 4; i++) await undo();
        assert.deepEqual((await cards()).b, three.studypro_v7_srs.CSE205.b);
    });

    await check('selected cards move, suspend, reset and delete, each with one undo', async () => {
        await seed(three);
        await open_('CSE205');
        const before = await cards();
        const pick = async () => { await page.getByRole('button', { name: 'Select', exact: true }).click(); await page.getByRole('button', { name: 'Select all' }).click(); await tick(); };
        for (const name of ['Suspend', 'Reset progress']) {
            await pick(); await page.getByRole('button', { name, exact: true }).click(); await tick();
            assert.notDeepEqual(await cards(), before); await undo(); assert.deepEqual(await cards(), before);
            await page.getByRole('button', { name: 'Done selecting' }).click();
        }
        await pick(); await page.getByRole('button', { name: 'Move', exact: true }).click();
        await page.getByRole('menuitem', { name: 'MTH166' }).click(); await tick();
        assert.equal(Object.keys(await cards('MTH166')).length, 3); await undo();
        await page.getByRole('button', { name: 'Done selecting' }).click();
        await pick(); await page.getByRole('button', { name: 'Delete', exact: true }).click(); await tick();
        assert.equal(await run(() => document.activeElement.textContent), 'Cancel');
        await page.locator('.st-ask').getByRole('button', { name: 'Delete' }).click(); await tick();
        assert.equal(Object.keys(await cards()).length, 0); await undo();
        assert.deepEqual(await cards(), before);
    });

    await check('search finds either side, and long decks page', async () => {
        await seed({ studypro_v7_srs: { CSE205: deck(Array.from({ length: 90 }, (_, i) => card('n' + i))) } });
        await open_('CSE205');
        assert.equal(await page.locator('.f08-item').count(), 60);
        await page.getByRole('button', { name: /Show 30 more/ }).click(); await tick();
        assert.equal(await page.locator('.f08-item').count(), 90);
        await page.locator('[name=search]').pressSequentially('answer n89'); await tick();
        assert.equal(await page.locator('.f08-item').count(), 1);
    });

    await check('too many due cards offer a spread that applies, undoes and dismisses', async () => {
        const list = Array.from({ length: 12 }, (_, i) => card('d' + i));
        await seed({ studypro_v7_srs: { CSE205: deck(list) }, settings_v4: { cards: { timing: 'classic', offered: true, dailyMin: 1 } } });
        assert.match(await page.locator('.f08-strip').innerText(), /12 cards over 3 days/);
        await page.getByRole('button', { name: 'Accept' }).click(); await tick();
        assert.equal(await run(() => getDueCardsCount()), 4);
        await undo(); assert.equal(await run(() => getDueCardsCount()), 12);
        await page.getByRole('button', { name: 'Change', exact: true }).click(); await page.locator('.st-popover input').fill('6'); await key('Enter');
        assert.equal(await run(() => getDueCardsCount()), 2);
        await undo();
        await page.getByRole('button', { name: 'Dismiss' }).click(); await tick();
        assert.equal(await page.locator('.f08-strip').count(), 0);
    });

    await check('run length limits the run, and review ahead leaves dates alone', async () => {
        await seed({ studypro_v7_srs: { CSE205: deck(Array.from({ length: 30 }, (_, i) => card('m' + i))) } });
        await page.getByRole('button', { name: '5 min' }).click(); await tick();
        assert.match(await page.locator('.f08-go').innerText(), /Review 20 cards · about 5 min/);
        await seed({ studypro_v7_srs: { CSE205: deck([card('a', { due: NOW + DAY })]) } });
        assert.match(await page.locator('.f08-hero').innerText(), /Nothing due[\s\S]*Next cards tomorrow/);
        const raw = await run(() => localStorage.studypro_v7_srs);
        await page.getByRole('button', { name: 'Review ahead' }).click(); await key('Space'); await key('4');
        assert.equal(await run(() => localStorage.studypro_v7_srs), raw);
        assert.equal((await stored('study_reviews_v1')).rows.length, 1);
    });

    await check('review settings apply at once and undo', async () => {
        await seed(three);
        await page.getByRole('button', { name: 'Review settings' }).click(); await tick();
        await page.locator('.st-body [name=target]').fill('85'); await key('Tab');
        await page.locator('.st-body [name=timing]').selectOption('memory'); await tick();
        assert.deepEqual(await run(() => [settings.cards.target, settings.cards.timing]), [.85, 'memory']);
        await undo();
        assert.deepEqual(await run(() => [settings.cards.target, settings.cards.timing]), [.85, undefined]);
        assert.match(await page.locator('[data-feature=F08] .fx-head').innerText(), /Classic timing/);
        await undo();
        assert.equal(await run(() => settings.cards), undefined);
    });

    await check('captured and palette cards save with undo, and legacy names still work', async () => {
        await seed();
        await run(() => { v8.visit = 'today'; jump('today'); });
        await page.locator('#v8CaptureInput').fill('card CSE205 | Sodium | Na'); await page.locator('#v8CaptureGo').click(); await tick();
        assert.equal(Object.keys(await cards()).length, 1);
        await page.locator('#toastContainer').getByRole('button', { name: 'Undo' }).click(); await tick();
        assert.equal(Object.keys(await cards()).length, 0);
        await key('Control+k'); await page.locator('#commandInput').fill('card CSE205 | Potassium | K'); await tick(); await key('Enter');
        assert.equal(Object.values(await cards())[0]?.front, 'Potassium');
        await run(() => v7OpenDeck('CSE205')); await tick();
        assert.ok(await page.locator('[data-ref^="card:"]').isVisible());
        await run(() => v7OpenReviewQueue()); await tick();
        assert.equal(await page.locator('.st-f08-run').count(), 1);
    });

    await check('a full disk refuses the card and keeps what was stored', async () => {
        await seed(three);
        const raw = await run(() => localStorage.studypro_v7_srs);
        assert.equal(await run(() => {
            const real = Storage.prototype.setItem;
            Storage.prototype.setItem = function (k, v) { if (k === 'studypro_v7_srs') throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); };
            const ok = createSRSCard('CSE205', 'q', 'a');
            Storage.prototype.setItem = real;
            return ok;
        }), false);
        assert.equal(await run(() => localStorage.studypro_v7_srs), raw);
        assert.equal(await run(() => Object.keys(v7.srs.CSE205).length), 3);
    });

    await check('a renamed subject keeps its deck, exam link and review rows', async () => {
        await seed({ ...far, study_links_v1: [deckLink('l1', 1)], study_reviews_v1: { v: 1, rows: [{ id: 'r', cardId: 'f1', runId: 'x', at: NOW, rating: 3, ms: 1000, subject: 'CSE205' }], runs: [{ id: 'x', start: NOW, end: NOW, sessionIds: [] }] } });
        await run(() => Study.subjects.rename('s-cse205', 'CSE206')); await tick();
        assert.equal(Object.keys(await cards('CSE206')).length, 4);
        assert.equal((await stored('study_reviews_v1')).rows[0].subject, 'CSE206');
        assert.match(await page.locator('[data-link=CSE206]').innerText(), /MTE/);
    });

    for (const width of [390, 820, 1440]) await check(width + ' px has no sideways scroll, with long text', async () => {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
        const long = 'Averylongunbrokenword'.repeat(8) + ' and a long question that keeps going '.repeat(4);
        await seed({ studypro_v7_srs: { CSE205: deck([card('a', { front: long, back: long, lapses: 8 })]) }, exams_v1: [exam(1, '2027-01-20')], study_links_v1: [deckLink('l1', 1)] });
        await open_('CSE205');
        const fits = () => run(() => [document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll('.st-dialog .st-body')].every(x => x.scrollWidth <= x.clientWidth + 1)]);
        assert.deepEqual(await fits(), [true, true]);
        await page.locator('.f08-go').click(); await tick(); await key('Space');
        assert.deepEqual(await fits(), [true, true]);
        const box = await page.locator('.f08-g3').boundingBox();
        assert.ok(box.height >= 44 && box.y + box.height <= page.viewportSize().height, JSON.stringify(box));
    });

    await check('no page errors and no key is used twice', async () => {
        assert.deepEqual(errors, []);
        assert.deepEqual(await run(() => Study.keys.clashes), []);
    });

    await browser.close();
    console.log(results.filter(Boolean).length + '/' + results.length);
    if (results.includes(false)) process.exitCode = 1;
})();
