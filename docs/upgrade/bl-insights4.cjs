// Backlog checks for Analytics, round 3: forms with full browser storage, and the contrast of past days in Catch up.
// STUDY_FILE=build.html node bl-insights4.cjs. SHOTS=dir also saves screenshots.
const { assert, chromium, start, suite, data } = require('./bl-fixture.cjs');
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    try {
        const app = await start(browser); apps.push(app);
        const { page: p, run, tick } = app, DEADLINES = 'studypro_v7_deadlines', behind = { study_subjects_v1: data().study_subjects_v1.map(x => x.code === 'MTH401' ? { ...x, weeklyHours: 14 } : x) }, host = p.locator('[data-feature=F09]');
        const open = async more => { await app.seed(more); await app.view('analytics'); };
        const fill = () => run(() => { let cur = ''; for (let s = 1 << 20; s >= 1; s >>= 1) for (;;) { try { localStorage.setItem('filler', cur + 'x'.repeat(s)); cur += 'x'.repeat(s); } catch { break; } } });
        const free = () => run(() => localStorage.removeItem('filler'));
        const clear = () => run(() => document.querySelectorAll('#toastContainer .toast').forEach(t => t.remove()));
        const one = async () => { const notes = await app.toast(); assert.equal(notes.length, 1, JSON.stringify(notes)); assert.match(notes[0], /^.{0,3}Not saved/); };
        const field = name => p.locator('dialog[open] [name=' + name + ']'), save = async () => { await p.locator('dialog[open] footer .primary').click(); await tick(); };
        const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: process.env.SHOTS + '/insights4-' + name + '.png' });

        await check('BL-R3 Add deadline with full storage keeps its form and shows one notice', async () => {
            await open(); await host.locator('[data-f09=deadline-add]').click(); await tick(); await field('label').fill('Cloud atlas'); await field('date').fill('2027-01-22');
            await clear(); await fill(); await save(); await one();
            assert.deepEqual([await field('label').inputValue(), await field('date').inputValue()], ['Cloud atlas', '2027-01-22']); assert.match(await p.locator('dialog[open] .st-formError').innerText(), /still here/);
            assert.equal((await app.store(DEADLINES)).length, 1); assert.equal(await run(() => v7.deadlines.length), 1); await shot(p, 'deadline-1440');
            await free(); await save(); assert.equal(await p.locator('dialog[open]').count(), 0); assert.equal((await app.store(DEADLINES)).filter(d => d.label === 'Cloud atlas').length, 1);
            await p.waitForFunction(() => /^deadline:/.test(document.activeElement.dataset.ref || '')); assert.match((await app.toast()).join(), /Deadline "Cloud atlas" added/);
            await app.undo(); assert.equal((await app.store(DEADLINES)).length, 1);
        });
        await check('BL-R3 a past date still asks once before the refused save', async () => {
            await open(); await host.locator('[data-f09=deadline-add]').click(); await tick(); await field('label').fill('Late file'); await field('date').fill('2027-01-11');
            await fill(); await save(); assert.match(await p.locator('dialog[open] .st-formError').innerText(), /has passed/); assert.deepEqual(await app.toast(), []); await save(); await one(); assert.equal(await field('label').inputValue(), 'Late file');
            await free(); await save(); assert.equal((await app.store(DEADLINES)).length, 2);
        });
        await check('BL-R3 editing a deadline and the weekly goals keep their forms too', async () => {
            await open(); await run(() => { Study.actions.for('deadline', 'd1').find(x => x.id === 'edit').run(); }); await tick(); const name = 'Sky report with every annexure '.repeat(4).trim();
            await field('label').fill(name); await clear(); await fill(); await save(); await one(); assert.equal(await field('label').inputValue(), name); await free(); await save(); assert.equal((await app.store(DEADLINES))[0].label, name); await open();
            await host.locator('[data-f09=goals]').first().click(); await tick(); await field('sessions').fill('199'); await clear(); await fill(); await save(); await one(); assert.equal(await field('sessions').inputValue(), '199');
            await free(); await save(); assert.equal(await p.locator('dialog[open]').count(), 0); assert.match(await host.locator('.f09-goals').innerText(), /199/); assert.match(await app.focus(), /Edit weekly goals/);
            await host.locator('[data-f09=goals]').first().click(); await tick(); await save(); assert.equal(await p.locator('dialog[open]').count(), 0, 'nothing changed closes the form');
        });
        await check('BL-R3 the catch-up plan on a phone stays open until its blocks are stored', async () => {
            const a = await start(browser, { width: 390, height: 844, theme: 'light', extra: behind }); apps.push(a);
            await a.view('analytics'); await a.page.locator('[data-f09=review]').click(); await a.tick(); const was = await a.store('study_schedule_dates_v1'), rows = await a.page.locator('.f09-review .f09-draft-row').count(); assert.ok(rows);
            await a.run(() => { let cur = ''; for (let s = 1 << 20; s >= 1; s >>= 1) for (;;) { try { localStorage.setItem('filler', cur + 'x'.repeat(s)); cur += 'x'.repeat(s); } catch { break; } } });
            await a.page.locator('dialog[open] footer .primary').click(); await a.tick(); assert.equal(await a.page.locator('.f09-review .f09-draft-row').count(), rows); assert.equal((await a.toast()).length, 1); assert.deepEqual(await a.store('study_schedule_dates_v1'), was); await shot(a.page, 'plan-390');
            await a.run(() => localStorage.removeItem('filler')); await a.page.locator('dialog[open] footer .primary').click(); await a.tick(); assert.equal(await a.page.locator('dialog[open]').count(), 0); assert.match((await a.toast()).join(), /catch-up block.* added/); assert.doesNotMatch(await a.focus(), /^BODY/);
        });
        await check('BL-R3 a distraction that is not stored offers no reason for an earlier one', async () => {
            await open(); await clear(); await fill(); await host.locator('[data-f09=distract]').click(); await tick(); await one(); assert.equal(await host.locator('[data-edit^="distraction:"]').count(), 0);
            await free(); await host.locator('[data-f09=distract]').click(); await tick(); assert.equal(await host.locator('[data-edit^="distraction:"]').count(), 1);
        });

        // The colour a reader sees: every ancestor's fill and opacity laid over each other.
        const ratios = page => page.evaluate(() => {
            const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
            const rgba = c => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
            const over = (top, under, a) => under.map((v, i) => v + (top[i] - v) * a);
            const light = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
            return [...document.querySelectorAll('.f09-strip small')].filter(e => e.checkVisibility()).map(e => {
                const chain = []; for (let x = e; x; x = x.parentElement) chain.unshift(x);
                const paint = (i, under, text) => { if (i === chain.length) { if (!text) return under; const c = rgba(getComputedStyle(e).color); return over(c, under, c[3]); } const s = getComputedStyle(chain[i]), bg = rgba(s.backgroundColor); return over(paint(i + 1, over(bg, under, bg[3]), text), under, +s.opacity); };
                const [a, b] = [paint(0, [255, 255, 255], true), paint(0, [255, 255, 255], false)].map(light).sort((x, y) => y - x);
                return { day: e.textContent, past: e.parentElement.classList.contains('past'), ratio: +((a + .05) / (b + .05)).toFixed(2) };
            });
        });
        for (const theme of ['dark', 'light']) for (const high of [false, true]) await check('BL-R3 past days in Catch up reach 4.5:1, ' + theme + (high ? ', High contrast' : ''), async () => {
            const a = await start(browser, { theme, extra: { ...behind, ...(high && { accessibilitySettings_v5: { highContrastMode: true } }) } }); apps.push(a);
            await a.view('analytics'); const days = await ratios(a.page); await a.page.locator('.f09-catch').scrollIntoViewIfNeeded(); await shot(a.page, 'past-' + theme + (high ? '-hc' : ''));
            assert.equal(days.filter(d => d.past).length, 2); if (process.env.SHOTS) console.log(JSON.stringify(days)); for (const d of days) assert.ok(d.ratio >= 4.5, JSON.stringify(d));
            await a.close();
        });
    } finally { finish(...apps); await browser.close(); }
})();
