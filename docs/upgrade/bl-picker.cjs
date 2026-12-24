// Checks for the shared look and behaviour of every dropdown.
const { assert, chromium, start, suite } = require('./bl-fixture.cjs');

(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    try {
        for (const [theme, width, height] of [['dark', 1280, 744], ['light', 390, 844]]) await check('every dropdown opens the menu of the app, fits its text and stays on screen, ' + theme + ' ' + width, async () => {
            const a = await start(browser, { theme, width, height }); apps.push(a); let seen = 0;
            for (const view of ['timer', 'marks', 'srs', 'logs', 'settings']) {
                await a.view(view); const all = a.page.locator('select:visible');
                for (let i = 0; i < await all.count(); i++) {
                    const field = all.nth(i); await field.scrollIntoViewIfNeeded(); await field.click(); await a.tick(200); await a.page.waitForTimeout(60);
                    const r = await field.evaluate(e => {
                        const c = getComputedStyle(e), x = document.createElement('canvas').getContext('2d'), rows = [...e.options].map(o => o.getBoundingClientRect()); x.font = c.font;
                        return { open: e.matches(':open'), look: c.appearance, fits: x.measureText(e.selectedOptions[0].text).width <= e.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) + 1, left: Math.min(...rows.map(r => r.left)), right: Math.max(...rows.map(r => r.right)) };
                    });
                    assert.deepEqual([r.open, r.look, r.fits, r.left >= 0, r.right <= width], [true, 'base-select', true, true, true], view + ' ' + i);
                    await a.page.keyboard.press('Escape'); await a.tick(200); seen++;
                }
            }
            assert.ok(seen > 8, seen + ' dropdowns');
        });
        const a = await start(browser, { width: 1280, height: 744 }); apps.push(a); const { page, run, tick } = a;
        const button = page.locator('[data-edit="note:31:subject"]').first(), field = page.locator('.st-inline select'), subject = async () => (await a.store('quickNotes_v1')).find(n => n.id === 31).subject, open = () => field.evaluate(e => e.matches(':open'));
        await check('a list edited in place stays open for a pointer and saves the choice', async () => {
            await a.view('logs'); await button.click(); await tick(); await field.click(); await tick(500); assert.equal(await open(), true);
            await field.locator('option', { hasText: 'MTH401' }).click(); await tick(); assert.equal(await subject(), 'MTH401'); assert.equal(await field.count(), 0);
            await a.undo(); assert.equal(await subject(), 'SKYTEST');
        });
        await check('the same list works from the keyboard and gives the focus back', async () => {
            await button.focus(); await a.press('Enter'); await tick(); await a.press('Space'); assert.equal(await open(), true);
            await a.press('ArrowDown', 'Enter'); await tick(500); assert.equal(await subject(), 'MTH401'); assert.equal(await run(() => document.activeElement.dataset.edit), 'note:31:subject');
            await a.undo(); assert.equal(await subject(), 'SKYTEST');
        });
        await check('Escape closes the menu first, then the field, and changes nothing', async () => {
            await button.focus(); await a.press('Enter'); await tick(); await a.press('Space'); assert.equal(await open(), true);
            await a.press('ArrowDown', 'Escape'); await tick(); assert.equal(await field.count(), 1); assert.equal(await open(), false);
            await a.press('Escape'); await tick(); assert.equal(await field.count(), 0); assert.equal(await subject(), 'SKYTEST');
        });
        await check('Escape in a menu of a dialog leaves the dialog open', async () => {
            await a.view('attendance'); await page.getByRole('button', { name: 'Add an extra class' }).first().click(); await tick();
            const list = page.locator('dialog[open] select').first(); await list.click(); await tick(); assert.equal(await list.evaluate(e => e.matches(':open')), true);
            await a.press('Escape'); await tick(); assert.equal(await page.locator('dialog[open]').count(), 1); assert.equal(await list.evaluate(e => e.matches(':open')), false);
            await a.press('Escape'); await tick(); assert.equal(await page.locator('dialog[open]').count(), 0);
        });
        finish(...apps);
    } finally { await browser.close(); }
})();
