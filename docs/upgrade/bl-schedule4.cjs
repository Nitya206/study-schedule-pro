// Backlog checks for Schedule, round 3: every pair of typed times, full storage, an unknown code, large text and Clash in Hours.
const { assert, chromium, start, suite, block } = require('./bl-fixture.cjs');
const W = '2027-01-13', F = '[data-feature=F02] ', H = Array.from({ length: 12 }, (_, i) => i + 1);
const LARGE = { fontSize: 'large', settings_v4: { dailyGoal: 4, dailyGoalByDay: { 0: 4, 1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 4 }, fontSize: 'large', planning: { start: '08:00', end: '22:00' } } };
const clock = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), after = (s, e) => (e - s + 1440) % 1440;
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    try {
        const app = await start(browser); apps.push(app);
        const { run, page: p } = app, empty = { scheduleState_v4: { currentDay: 'wednesday', slotsByDay: {} }, exams_v1: [] };
        const seed = async more => { await app.seed(more); await app.view('schedule'); }, click = async t => { await (typeof t === 'string' ? p.locator(t).first() : t).click(); await app.tick(); };
        const blocks = date => run(d => Study.planner.on(d).blocks.map(b => ({ time: b.time, activity: b.activity, title: b.title, subject: b.subjectId, len: b.end - b.start })), date || W);
        // Types each time into the schedule line and collects the ones the preview reads another way.
        const wrong = async list => {
            await p.locator('#f02-line').fill('SKYTEST'); await app.tick(100);
            const said = await run(list => { const box = document.querySelector('#f02-line'); return list.map(([text]) => { box.value = 'SKYTEST ' + text + ' study'; box.dispatchEvent(new Event('input', { bubbles: true })); const t = document.querySelector('#f02-preview .f02-reading').textContent; return /same as the start/.test(t) ? 'same' : (/(\d\d:\d\d) to (\d\d:\d\d)/.exec(t) || []).slice(1).join('-') || t.trim(); }); }, list);
            return list.flatMap(([text, want], i) => said[i] === want ? [] : [text + ' reads ' + said[i] + ', not ' + want]);
        };
        // With no am, pm or 24-hour form, 1 to 6 start in the afternoon and the end is the next such time.
        const bare = (h, m) => (h < 7 ? h + 12 : h) * 60 + m, next = (s, h, m) => { const e = h * 60 + m, d = after(s, e); return d > 720 || d === 0 ? (e + 720) % 1440 : e % 1440; };
        const table = (a, b) => H.flatMap(x => H.map(y => { const s = bare(x, a.m), text = x + a.t + '-' + y + b.t; return [text, x === y && a.m === b.m ? 'same' : clock(s) + '-' + clock(next(s, y, b.m))]; }));
        const N = { t: '', m: 0 }, O = { t: ':00', m: 0 }, Q = { t: ':30', m: 30 };
        await seed(empty);
        for (const [name, a, b] of [['no minutes', N, N], ['minutes on both', O, O], ['half past to the hour', Q, O], ['the hour to half past', O, Q], ['minutes on the start alone', Q, N], ['minutes on the end alone', N, Q]])
            await check('BL-D23 every start and end from 1 to 12 stays within 12 hours: ' + name, async () => { const list = table(a, b); for (const [text, want] of list) if (want !== 'same') { const [s, e] = want.split('-').map(t => +t.slice(0, 2) * 60 + +t.slice(3)); assert.ok(after(s, e) <= 720, text); } assert.deepEqual(await wrong(list), []); });
        const half = (h, x) => h % 12 * 60 + (x === 'pm' ? 720 : 0), apart = (x, y) => x !== y;
        await check('BL-D23 an am or pm on one side sets the other, within 12 hours', async () => {
            const list = ['am', 'pm'].flatMap(z => H.flatMap(x => H.filter(y => apart(x, y)).flatMap(y => { const s = half(x, z), e = half(y, z), from = [x * 60 % 1440, (x * 60 + 720) % 1440].sort((a, b) => after(a, e) - after(b, e))[0]; return [[x + z + '-' + y, clock(s) + '-' + clock(next(s, y, 0))], [x + '-' + y + z, clock(from) + '-' + clock(e)], [x + ':00' + z + '-' + y + ':30', clock(s) + '-' + clock(next(s, y, 30))]]; })));
            assert.deepEqual(await wrong(list), []);
        });
        await check('BL-D23 an am or pm on both sides is read as typed', async () => { const list = ['am', 'pm'].flatMap(a => ['am', 'pm'].flatMap(b => H.flatMap(x => H.filter(y => a !== b || apart(x, y)).map(y => [x + a + '-' + y + b, clock(half(x, a)) + '-' + clock(half(y, b))])))); assert.deepEqual(await wrong(list), []); });
        await check('BL-D23 24-hour times are read as typed, night blocks too', async () => {
            // 10 to 12 look the same on both clocks, so a pair of them follows the table above.
            const all = Array.from({ length: 24 }, (_, i) => i), plain = h => h >= 10 && h <= 12, list = all.flatMap(x => all.filter(y => apart(x, y) && !(plain(x) && plain(y))).map(y => [clock(x * 60) + '-' + clock(y * 60), clock(x * 60) + '-' + clock(y * 60)]));
            assert.deepEqual(await wrong(list), []);
            assert.deepEqual(await wrong([['22:00-02:00', '22:00-02:00'], ['23:30-00:30', '23:30-00:30'], ['22:00-6:00', '22:00-06:00'], ['10:00-09:30', '10:00-09:30'], ['14:00-15:30', '14:00-15:30']]), []); await click('[data-do=clearLine]');
        });
        await check('BL-D23 6:00-10:00 saves four hours from the line, the form and the time in a row', async () => {
            for (const [text, want] of [['6:00-10:00', '18:00-22:00'], ['6:30-11:30', '18:30-23:30'], ['5:00-10:30', '17:00-22:30'], ['4:00-10:00', '16:00-22:00'], ['3:00-11:00', '15:00-23:00']]) {
                const [a, b] = text.split('-'); await seed(empty);
                await p.locator('#f02-line').fill('SKYTEST ' + text + ' study'); await app.tick(100); await click('[data-do=lines]'); assert.deepEqual((await blocks()).map(x => x.time), [want], text); await app.undo(); assert.deepEqual(await blocks(), []);
                await click(F + '[data-do=add]'); await p.locator('#f02-name').fill('SKYTEST'); await p.locator('#f02-start').fill(a); await p.locator('#f02-end').fill(b); await app.tick(100); assert.match(await app.text('.f02-add [data-night]'), new RegExp('Read as ' + want.replace('-', ' to '))); await p.locator('#f02-end').press('Enter'); await app.tick();
                assert.deepEqual((await blocks()).map(x => x.time), [want], 'form ' + text);
            }
            await seed(); const row = p.locator(`${F}[data-ref="block:${W}~w4"]`); await click(row.locator('[data-edit$=":time"]')); await row.locator('input').fill('6:00-10:00'); await app.press('Enter'); await app.tick(); assert.equal(await run(() => Study.planner.block('2027-01-13', 'w4').time), '18:00-22:00');
        });

        // Leaves no room in this browser's storage, and gives it back.
        const fill = () => run(() => { let part = 'x'.repeat(1 << 20), n = 0; while (part.length) { try { localStorage.setItem('zz-filler-' + n, part); n++; } catch { part = part.slice(0, part.length >> 1); } } }), free = () => run(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('zz-filler-')) localStorage.removeItem(k); });
        const refused = async () => { const t = await app.toast(); assert.match(t.join('|'), /Not saved, because this browser has no storage left/); assert.doesNotMatch(t.join('|'), /No storage left|planned|copied|moved to|left out|matched/); };
        await check('BL-P4 with full storage, Accept all, Accept and Leave out keep every suggestion', async () => {
            await seed(); await click(F + '[data-do=plan]'); const ids = () => run(() => [...document.querySelectorAll('#f02-plan [data-accept]')].length), n = await ids(), was = await app.store('study_schedule_dates_v1'); assert.ok(n > 1);
            await fill(); for (const s of ['[data-do=acceptAll]', '[data-accept]', '[data-drop]']) { await click('#f02-plan ' + s); assert.equal(await ids(), n, s); await refused(); assert.deepEqual(await app.store('study_schedule_dates_v1'), was); assert.ok(await run(() => document.activeElement !== document.body), s); }
            await free(); await click('#f02-plan [data-do=acceptAll]'); assert.equal(await ids(), 0); assert.match((await app.toast()).join('|'), /blocks planned/); await app.undo(); assert.deepEqual(await app.store('study_schedule_dates_v1'), was);
        });
        await check('BL-P4 with full storage, a typed line, the form and the copy sheet stay open with their text', async () => {
            await seed(); await fill(); await p.locator('#f02-line').fill('SKYTEST 17-18 study'); await app.tick(); await click('[data-do=lines]'); assert.equal(await p.locator('#f02-line').inputValue(), 'SKYTEST 17-18 study'); await refused();
            await click('[data-do=clearLine]'); await click(F + '[data-do=add]'); await p.locator('#f02-name').fill('SKYTEST'); await p.locator('#f02-start').fill('17:00'); await p.locator('#f02-end').fill('18:00'); await p.locator('#f02-end').press('Enter'); await app.tick(); assert.deepEqual(await run(() => ['name', 'start', 'end'].map(k => document.querySelector('#f02-' + k)?.value)), ['SKYTEST', '17:00', '18:00']); await refused(); await app.press('Escape');
            await click(F + '[data-do=copy]'); await p.locator('dialog [name=day][value="5"]').check(); await click(p.locator('dialog footer .primary')); assert.equal(await p.locator('dialog[open] [name=day][value="5"]:checked').count(), 1); await refused();
            await free(); await click(p.locator('dialog footer .primary')); assert.equal(await p.locator('dialog[open]').count(), 0); assert.ok((await blocks('2027-01-15')).length > 1);
        });
        await check('BL-P4 with full storage, moving a one-off block leaves the open day as it was', async () => {
            await seed({ ...empty, study_schedule_dates_v1: { days: { [W]: { blocks: [{ ...block('z1', '17:00-18:00', 'Sky club', 'other'), kind: 'other' }] } } } }); await fill(); await click(`${F}[data-pop="${W}~z1"]`); await p.locator('.f02-pop [data-f=date]').fill('2027-01-20'); await app.tick();
            await refused(); assert.equal(await p.locator(F + `[data-day="${W}"][aria-pressed=true]`).count(), 1); assert.equal((await blocks()).length, 1); await free();
        });

        const pick = async (line, label) => { await seed(empty); await p.locator('#f02-line').fill(line); await app.tick(); await click('#f02-preview [data-pick]'); await click(p.getByRole('menuitem', { name: label })); };
        await check('BL-D23 an unknown code fills the Add subject dialog, and is not the title as well', async () => {
            for (const line of ['CSE205 fri 9-10 class', 'cse205 fri 9-10 class']) {
                await pick(line, /Add subject/); assert.equal(await p.locator('dialog[open] [name=code]').inputValue(), 'CSE205'); await click(p.locator('dialog[open] footer .primary')); assert.equal(await p.locator('#f02-line').inputValue(), 'CSE205 fri 9-10 class');
                await click('[data-do=lines]'); const [b] = await blocks('2027-01-15'); assert.deepEqual([b.time, b.activity, b.title ?? null, await run(id => Study.subjects.get(id)?.code, b.subject)], ['09:00-10:00', 'CSE205', null, 'CSE205']);
            }
        });
        await check('BL-D23 another subject takes the place of an unknown code, and a plain name stays the title', async () => {
            await pick('CSE205 Trees fri 9-10 class', /^MTH401/); await click('[data-do=lines]'); let [b] = await blocks('2027-01-15'); assert.deepEqual([b.activity, b.title], ['MTH401', 'Trees']);
            await pick('Study group fri 9-10 class', /Add subject/); assert.equal(await p.locator('dialog[open] [name=code]').inputValue(), ''); await app.press('Escape'); assert.equal(await p.locator('#f02-line').inputValue(), 'Study group fri 9-10 class');
        });

        for (const [width, theme] of [[390, 'dark'], [820, 'light'], [1440, 'dark']]) await check(`BL-D23 large text fits the day list, the strip and Hours at ${width} ${theme}`, async () => {
            const a = await start(browser, { width, theme, extra: { ...LARGE, exams_v1: [{ id: 24, subject: 'SKYTEST', subjectId: 's-skytest', name: 'Lab test', date: '2027-01-15', time: '09:30', cat: 'regular', kind: 'custom', v: 2, topics: [] }] } }); apps.push(a); await a.view('schedule');
            const m = () => a.run(() => { const box = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, all = s => [...document.querySelectorAll('[data-feature=F02] ' + s)]; return {
                size: getComputedStyle(document.documentElement).fontSize, wide: document.documentElement.scrollWidth - innerWidth, seg: all('.f02-outcome').map(s => s.getBoundingClientRect().right - box(s.lastElementChild).right), scroll: all('.f02-outcome').map(s => s.scrollWidth - s.clientWidth),
                gap: all('.f02-row').map(r => box(r.querySelector('.f02-body .title')).left - box(r.querySelector('.f02-time')).right), exam: all('.f02-strip em').map(e => e.closest('button').getBoundingClientRect().right - box(e).right), maps: new Set(all('.f02-map').map(e => Math.round(e.getBoundingClientRect().top))).size }; });
            const x = await m(); assert.equal(x.size, '18px'); assert.ok(x.wide <= 0); assert.ok(x.seg.length && x.seg.every(n => n >= 2) && x.scroll.every(n => n <= 0), 'Missed ' + JSON.stringify([x.seg, x.scroll])); if (width > 560) assert.ok(x.gap.every(n => n >= 12), 'names ' + x.gap); assert.ok(x.exam.length === 1 && x.exam[0] >= 6, 'Exam ' + x.exam); assert.equal(x.maps, 1);
        });
        for (const large of [false, true]) for (const theme of ['dark', 'light']) await check(`BL-D23 Clash on a running block shows whole in Hours at 390 ${theme}${large ? ' with large text' : ''}`, async () => {
            const a = await start(browser, { width: 390, theme, extra: large ? LARGE : {} }); apps.push(a); await a.view('schedule'); await a.page.locator(F + '[data-view=hours]').click(); await a.tick();
            const x = await a.run(() => { const e = document.querySelector('.f02-block.now'), w = e.querySelector('.f02-when'), t = w.firstChild, i = t.data.indexOf('Clash'), g = document.createRange(); g.setStart(t, i); g.setEnd(t, i + 5); const b = e.getBoundingClientRect(), c = g.getBoundingClientRect(), v = w.getBoundingClientRect(); return { i, clash: b.bottom - c.bottom, text: b.bottom - v.bottom, right: v.right - c.right }; });
            assert.ok(x.i >= 0 && x.clash >= 2 && x.text >= 0 && x.right >= 0, JSON.stringify(x)); if (process.env.SHOTS) await a.page.screenshot({ path: `${process.env.SHOTS}/schedule4-${theme}-${large}.png` });
        });
        finish(...apps);
    } finally { await browser.close(); }
})();
