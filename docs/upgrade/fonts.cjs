// The apps show at once while Google Fonts is slow, and take the fonts when they arrive.
const { chromium } = require('./walk.cjs'), { cloud } = require('./sync-cloud.cjs'), fx = require('./bl-fixture.cjs');
(async () => {
    const browser = await chromium.launch(), fails = [];
    for (const app of ['index', 'Procrastination-Hub', 'zen-garden-tracker', 'rituals-tracker', 'Shopping-List', 'Study-Schedule-Pro']) {
        const device = await cloud().device(browser, { data: fx.data(), paired: false }), page = device.page;
        let release; const held = new Promise(r => release = r);
        await page.route(/fonts\.(googleapis|gstatic)\.com/, async r => { await held; await r.fulfill({ contentType: 'text/css', body: ':root{--font-check:1}' }).catch(() => {}); });
        await page.goto('http://app.test/' + app + '.html', { waitUntil: 'commit' });
        const shown = await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime, null, { timeout: 15000, polling: 100 }).then(h => h.jsonValue(), () => 0);
        release();
        const taken = await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--font-check').trim() === '1', null, { timeout: 8000, polling: 100 }).then(() => true, () => false);
        console.log(app, shown ? 'shown at ' + Math.round(shown) + ' ms' : 'blank', taken ? 'fonts taken' : 'fonts not taken');
        if (!shown) fails.push(app + ' waits for the fonts');
        if (!taken && app !== 'Study-Schedule-Pro') fails.push(app + ' never takes the fonts');
        fails.push(...device.errors.map(e => app + ': ' + e));
        await page.context().close();
    }
    await browser.close(); fails.forEach(f => console.log('FAIL', f)); console.log(fails.length ? fails.length + ' failed' : 'No app waits for its fonts'); process.exit(fails.length ? 1 : 0);
})();
