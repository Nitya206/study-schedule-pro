// Layout on a touch screen. The app adds .has-touch and (pointer:coarse) rules there, which no plain window shows.
const { chromium } = require('./walk.cjs'), { cloud } = require('./sync-cloud.cjs'), fx = require('./bl-fixture.cjs');
const VIEWS = ['today', 'schedule', 'todos', 'timer', 'exams', 'attendance', 'marks', 'srs', 'analytics', 'logs', 'settings'], shots = process.env.SHOTS;

// Runs in the page. Returns one line for every fault it sees.
const faults = () => {
    const out = new Set(), name = e => e.tagName.toLowerCase() + '.' + String(e.getAttribute('class') || '').trim().split(/\s+/).slice(0, 2).join('.') + ' "' + (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 28) + '"';
    const scope = [...document.querySelectorAll('dialog[open],.st-menu,.st-popover')].pop() || document.body, clipped = e => { for (let p = e; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p); if (/auto|scroll|hidden|clip/.test(o.overflowX) || o.position === 'fixed') return true; } return false; };
    if (document.documentElement.scrollWidth > innerWidth + 1) out.add('page is ' + (document.documentElement.scrollWidth - innerWidth) + ' px too wide');
    for (const e of scope.querySelectorAll('input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file]),select,textarea')) if (e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && parseFloat(getComputedStyle(e).fontSize) < 16) out.add('an iPhone zooms in on the ' + getComputedStyle(e).fontSize + ' text of ' + name(e));
    for (const e of scope.querySelectorAll('*')) {
        if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('svg')) continue;
        const r = e.getBoundingClientRect(), s = getComputedStyle(e); if (r.width < 4 || r.height < 4) continue;
        if (s.borderRadius === '50%' && parseFloat(s.borderTopWidth) && Math.abs(r.width - r.height) > 1.5) out.add('not round ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + name(e));
        const own = [...e.childNodes].filter(n => n.nodeType === 3 && n.data.trim()); if (!own.length) continue;
        for (const n of own) { const g = document.createRange(); g.selectNodeContents(n); const t = g.getBoundingClientRect(); if (!t.width) continue;
            const b = e.closest('button,a,label,.fx-badge,.st-fact') || e, q = b.getBoundingClientRect(); if ((t.right > q.right + 1.5 || t.left < q.left - 1.5) && s.overflowX === 'visible') out.add('text spills ' + Math.round(Math.max(t.right - q.right, q.left - t.left)) + ' px out of ' + name(b));
            if ((t.right > innerWidth + 1 || t.left < -1) && !clipped(e)) out.add('text leaves the screen ' + name(e));
            for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p); if (/auto|scroll/.test(o.overflowX)) break; const left = parseFloat(o.borderLeftWidth) && !/transparent|, 0\)/.test(o.borderLeftColor), right = parseFloat(o.borderRightWidth) && !/transparent|, 0\)/.test(o.borderRightColor); if (!(left && right) || parseFloat(o.borderTopLeftRadius) < 8) continue; const c = p.getBoundingClientRect(); if (t.left - c.left < 4 || c.right - t.right < 2) out.add('text touches the border (' + Math.round(t.left - c.left) + '/' + Math.round(c.right - t.right) + ' px) ' + name(e) + ' in ' + name(p).slice(0, 40)); break; }
        }
    }
    return [...out];
};

(async () => {
    const browser = await chromium.launch(), jobs = [[360, 740, VIEWS], [820, 1180, VIEWS], ...[0, 1, 2].map(i => [393, 852, VIEWS.filter((_, n) => n % 3 === i), true])], lines = []; let looked = 0;
    await Promise.all(jobs.map(async ([width, height, views, press]) => {
        const a = await cloud().device(browser, { data: fx.data(), paired: false, options: { viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } }), p = a.page;
        const fresh = async () => { await p.goto('http://app.test/Study-Schedule-Pro.html'); await p.waitForTimeout(1200); if (process.env.COMPACT) await p.evaluate(() => { localStorage.setItem('viewMode', 'compact'); document.body.classList.add('compact-mode'); }); }; await fresh();
        const look = async where => { looked++; for (const f of await p.evaluate(faults)) lines.push(width + ' ' + where + ': ' + f); };
        for (const v of views) {
            await p.evaluate(v => jump(v), v); await p.waitForTimeout(350); await look(v); if (shots) await p.screenshot({ path: shots + '/' + width + '-' + v + '.png' });
            if (!press) continue;
            // Presses one button of each kind in the section. The data is made up, so any of them may be pressed.
            const kinds = await p.evaluate(() => { const kinds = new Set(); for (const e of document.querySelectorAll('.section.v8-show :is(button,summary)')) if (e.checkVisibility() && !e.disabled) kinds.add(e.dataset.touchKind = [...e.classList].slice(0, 3).join('.') + '|' + Object.keys(e.dataset).filter(k => k !== 'touchKind').map(k => k + (/^(act|menu|do|f04Do)$/.test(k) ? '=' + e.dataset[k] : '')).join() + '|' + (Object.keys(e.dataset).some(k => k !== 'touchKind') ? '' : e.innerText.slice(0, 12))); return [...kinds]; });
            for (const kind of kinds) {
                const label = await p.evaluate(kind => { let e = [...document.querySelectorAll('.section.v8-show :is(button,summary)')].find(e => e.checkVisibility() && !e.disabled && [...e.classList].slice(0, 3).join('.') === kind.split('|')[0] && (e.dataset.touchKind === kind || !e.dataset.touchKind && Object.keys(e.dataset).map(k => k + (/^(act|menu|do|f04Do)$/.test(k) ? '=' + e.dataset[k] : '')).join() === kind.split('|')[1] && (!kind.split('|')[2] || e.innerText.startsWith(kind.split('|')[2])))); if (!e) return null; e.click(); return (e.getAttribute('aria-label') || e.innerText || e.className).trim().replace(/\s+/g, ' ').slice(0, 24); }, kind);
                if (label == null) continue; await p.waitForTimeout(140); await look(v + ' > ' + label);
                for (let i = 0; i < 3 && await p.evaluate(() => !!document.querySelector('dialog[open],.st-menu,.st-popover')); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(60); }
                if (await p.evaluate(v => document.body.dataset.activeSub !== v || !!document.querySelector('dialog[open]'), v)) { await fresh(); await p.evaluate(v => jump(v), v); await p.waitForTimeout(250); }
            }
        }
        for (const e of a.errors) lines.push(width + ' page error: ' + e); await p.context().close();
    }));
    await browser.close(); const seen = new Set(), short = lines.filter(l => { const k = l.replace(/ >[^:]*:/, ':'); return !seen.has(k) && seen.add(k); }); short.sort().forEach(l => console.log('FAIL ' + l));
    console.log(short.length ? short.length + ' faults' : 'No faults', 'in ' + looked + ' looks'); process.exit(short.length ? 1 : 0);
})();
