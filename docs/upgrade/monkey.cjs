// Random fast taps, typing, reloads and going back, from a fixed seed. Finds crashes, stuck sheets, broken saved data and native dialogs.
const { chromium } = require('./walk.cjs'), { cloud } = require('./sync-cloud.cjs'), fx = require('./bl-fixture.cjs'), make = require('./load-data.cjs');
const STEPS = +process.env.STEPS || 220, SEEDS = process.argv.slice(2).map(Number); if (!SEEDS.length) SEEDS.push(1, 2, 3);
const TEXT = ['cse205 lab fri 90m', '205 mon 9-10 class', '"><img src=x onerror=alert(1)>', '🎓'.repeat(20), '-1', '99999999999', '31 feb', '   ', 'a'.repeat(300), "Robert'); DROP TABLE", 'mte 12 jan 10am', '0'];
(async () => {
    const browser = await chromium.launch(), fails = [];
    await Promise.all(SEEDS.map(async seed => {
        let n = seed * 7919; const rnd = () => (n = n * 16807 % 2147483647) / 2147483647, trail = [], phone = seed % 2 === 1;
        const device = await cloud().device(browser, { data: seed % 3 === 0 ? make('term') : fx.data(), paired: false, options: phone ? { viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 744 } } }), page = device.page;
        const fail = why => fails.push('seed ' + seed + ' step ' + trail.length + ': ' + why + ' | after ' + trail.slice(-4).join(' > ')); let seenErrors = 0;
        page.on('dialog', d => { fail('native ' + d.type() + ' "' + d.message().slice(0, 60) + '"'); d.dismiss().catch(() => {}); }); page.on('popup', p => p.close().catch(() => {}));
        await page.goto('http://app.test/Study-Schedule-Pro.html'); await page.waitForTimeout(1500);
        for (let i = 0; i < STEPS; i++) {
            if (!page.url().includes('Study-Schedule-Pro.html')) { await page.goto('http://app.test/Study-Schedule-Pro.html'); await page.waitForTimeout(900); }
            const roll = rnd(), at = rnd(), text = TEXT[Math.floor(rnd() * TEXT.length)];
            try {
                if (roll < .03) { trail.push('reload'); await page.reload(); await page.waitForTimeout(700); }
                else if (roll < .06) { trail.push('back'); await page.goBack({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(150); }
                else if (roll < .12) { trail.push('Escape'); await page.keyboard.press('Escape'); }
                else if (roll < .16) { trail.push('Enter'); await page.keyboard.press('Enter'); }
                else trail.push(await page.evaluate(({ at, text, type }) => {
                    const box = [...document.querySelectorAll('dialog[open]')].pop() || document, all = [...box.querySelectorAll(type ? 'input:not([type=file]):not([type=checkbox]):not([type=radio]),textarea,select' : 'button,summary,[role=button],input[type=checkbox],a[href^="#"]')].filter(e => e.checkVisibility({ visibilityProperty: true }) && !e.disabled && e.getClientRects().length); if (!all.length) return 'nothing';
                    const e = all[Math.floor(at * all.length)], name = (e.getAttribute('aria-label') || e.innerText || e.placeholder || e.id || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
                    if (type) { e.focus(); if (e.tagName === 'SELECT') e.selectedIndex = Math.floor(at * 97) % e.options.length; else try { e.value = text; } catch {} e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return 'type in ' + name; }
                    e.click(); if (at > .8 && e.isConnected) e.click(); return name;
                }, { at, text, type: roll < .32 }));
            } catch (e) { if (/navigation|destroyed|detached/i.test(e.message)) await page.waitForTimeout(500); else { fail('test stopped: ' + e.message.slice(0, 90)); break; } }
            await page.waitForTimeout(rnd() < .3 ? 120 : 15);
            for (const e of device.errors.slice(seenErrors)) fail('page error ' + e.slice(0, 160)); seenErrors = device.errors.length;
            if (i % 10 === 9) { const bad = await page.evaluate(() => { const out = []; for (const k of ['todosState_v4', 'study_sessions_v1', 'exams_v1', 'marksState_v1', 'attendanceState_v1', 'scheduleState_v4', 'settings_v4', 'study_subjects_v1', 'studypro_v7_srs']) { const v = localStorage.getItem(k); if (v) try { JSON.parse(v); if (/:NaN|"NaN|Invalid Date|\[object Object\]/.test(v)) out.push(k + ' holds a broken value'); } catch { out.push(k + ' does not parse'); } } if (document.body && /\bNaN\b|undefined|\[object Object\]|Invalid Date/.test(document.body.innerText)) out.push('the screen shows "' + document.body.innerText.match(/.{0,30}(\bNaN\b|undefined|\[object Object\]|Invalid Date).{0,20}/)[0] + '"'); return out; }).catch(() => []); for (const b of bad) fail(b); }
        }
        await page.goto('http://app.test/Study-Schedule-Pro.html').catch(() => {}); await page.waitForTimeout(1500);
        const drawn = await page.evaluate(async () => { try { jump('todos'); jump('today'); const start = performance.now(); while (document.querySelector('#v8Today').innerText.length < 100) { if (performance.now() - start > 5000) return 'Today stays empty'; await new Promise(requestAnimationFrame); } return performance.now() - start; } catch (e) { return e.message; } }).catch(e => e.message);
        if (typeof drawn !== 'number') fail('Study does not open afterwards: ' + drawn); else if (drawn > 1000) fail('Today is empty for ' + Math.round(drawn) + ' ms');
        console.log('seed', seed, phone ? 'phone' : 'computer', trail.length + ' steps, Today drawn in ' + Math.round(drawn) + ' ms'); await page.context().close();
    }));
    await browser.close(); const kinds = new Map(); for (const f of fails) { const k = f.replace(/^[^:]*: /, '').replace(/ \| .*/, ''); if (!kinds.has(k)) kinds.set(k, f); } for (const f of kinds.values()) console.log('FAIL', f); console.log(kinds.size ? kinds.size + ' kinds of fault, ' + fails.length + ' in all' : 'No fault'); process.exit(kinds.size ? 1 : 0);
})();
