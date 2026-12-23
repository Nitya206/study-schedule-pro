// Backlog checks for Analytics, part 1: counts, targets, dates, cycles, the report and the empty page.
// STUDY_FILE=build.html node bl-insights.cjs. SHOTS=dir also saves screenshots.
const { assert, chromium, start, suite, data, session, at } = require('./bl-fixture.cjs');
const grouped = [
    session('g1', 'SKYTEST', '2027-01-11', '23:40', 19.98, { groupId: 'run-a' }), session('g2', 'SKYTEST', '2027-01-12', '00:00', 30, { groupId: 'run-a' }),
    session('g3', 'SKYTEST', '2027-01-12', '18:00', 30, { groupId: 'run-b' }), session('g4', 'MTH401', '2027-01-12', '18:30', 30, { groupId: 'run-b' }),
    session('g5', 'PHY110', '2027-01-13', '08:00', 20), session('g6', 'PHY110', '2027-01-06', '17:00', 25),
    session('g7', 'SKYTEST', '2027-01-13', '07:00', 30, { groupId: 'run-c', removed: at('2027-01-13', '07:40') })];
// One session kept its row through midnight, as an import can.
const across = session('x1', 'MTH401', '2027-01-11', '23:50', 30, { source: 'log' });

(async () => {
    const browser = await chromium.launch(), { check, finish } = suite(), apps = [];
    try {
        const app = await start(browser), { page, run, tick } = app;
        apps.push(app);
        const host = page.locator('[data-feature=F09]');
        const open = async extra => { await app.seed(extra); await app.view('analytics'); };
        const click = async (selector, root = host) => { await root.locator(selector).first().click(); await tick(); };
        const statOf = label => host.locator('.f09-stat').filter({ hasText: label });

        await open({ study_sessions_v1: grouped, lobdellSessions_v1: [
            { id: 'run-a', timestamp: at('2027-01-12', '00:30'), completed: true, duration: 3000 }, { id: 'run-c', timestamp: at('2027-01-13', '07:30'), completed: true, duration: 1800 }] });
        await check('BL-INV1 a run with several rows counts as one session in stats, bars, goal and report', async () => {
            const n = await run(() => Study.sessions.count({ from: '2027-01-11', to: '2027-01-13' }));
            assert.equal(n, 3);
            assert.match(await host.locator('[data-group=week]').innerText(), /3 sessions in 5 entries this week/);
            assert.match(await host.locator('.f09-bars-week button[data-id="2027-01-12"]').getAttribute('aria-label'), /2 sessions/);
            assert.match(await host.locator('.f09-goal').filter({ hasText: 'Sessions' }).innerText(), /^Sessions\s*3 of 25/);
            const r = await run(() => { const x = Study.f09.report(); return { text: Study.f09.text(x), csv: Study.f09.csv(x), day: x.days[1].sessions }; });
            assert.match(r.text, /^Sessions: 3$/m); assert.match(r.csv, /^Sessions,3$/m); assert.equal(r.day, 2);
            await click('[data-measure=sessions]');
            assert.equal(await host.locator('.f09-bars-week button[data-id="2027-01-12"] .f09-value').innerText(), '2');
            await click('[data-measure=hours]');
        });
        await check('BL-D27 both average sessions name their window and divide by whole sessions', async () => {
            const names = (await host.locator('.f09-stat small').allInnerTexts()).filter(x => /average/i.test(x));
            assert.deepEqual(names, ['Average session this week', 'Average session, 7 days']);
            // 130 minutes over 3 sessions.
            assert.match(await statOf('Average session this week').innerText(), /43m/);
        });
        await check('BL-D27 a cycle whose session was removed is not counted', async () => {
            assert.match(await statOf('Cycles completed').innerText(), /1 of 1/);
            await statOf('Cycles completed').click(); await tick();
            assert.equal(await page.locator('.f09-pop li').count(), 1);
            await app.press('Escape');
        });

        await open({ study_sessions_v1: [...data().study_sessions_v1, across, session('p1', 'PHY110', '2027-01-12', '15:00', 20)] });
        await check('BL-D27 a session across midnight shows the date it started, and the day it counts on', async () => {
            const line = (await run(() => Study.f09.text(Study.f09.report()))).split('\n').find(l => /23:50/.test(l));
            assert.match(line, /^Mon, Jan 11 \| 23:50, counted on Tue, Jan 12 \| MTH401 \| 30m/);
            await click('.f09-bars-week button[data-id="2027-01-12"]');
            assert.match(await host.locator('[data-ref="session:x1"]').innerText(), /Mon, Jan 11, 23:50, counted on Tue, Jan 12/);
            await app.press('Escape'); await click('[data-f09=week-clear]');
            assert.match(await app.focus(), /Tue, Jan 12/);
        });
        await check('BL-INV6 a subject without a target shows no bar, and Set target opens that subject', async () => {
            const row = host.locator('.f09-subject').filter({ hasText: 'PHY110' });
            assert.match(await row.innerText(), /20m done[\s\S]*No target set[\s\S]*Set target/);
            assert.equal(await row.locator('.fx-meter').count(), 0);
            assert.equal(await host.locator('.f09-subject .fx-meter').count(), 2);
            assert.doesNotMatch(await host.innerHTML(), /0m expected/);
            await run(() => { window.__asked = []; Study.setup.__focus = Study.setup.focusTarget; Study.setup.focusTarget = id => window.__asked.push(id ?? 'week'); });
            await row.locator('[data-f09=targets]').press('Enter'); await click('.f09-facts [data-f09=targets]');
            assert.deepEqual(await run(() => window.__asked), ['s-phy110', 'week']);
            await run(() => { if (Study.setup.__focus) Study.setup.focusTarget = Study.setup.__focus; else delete Study.setup.focusTarget; });
        });
        await check('BL-INV6 the CSV and the report say No target set, with no percentage', async () => {
            const r = await run(() => { const x = Study.f09.report(); return { csv: Study.f09.csv(x), text: Study.f09.text(x) }; });
            assert.match(r.csv, /^PHY110,0\.33,No target set,$/m); assert.doesNotMatch(r.csv, /0\.0%/);
            assert.match(r.csv, /^SKYTEST,1\.40,6,23\.3%$/m);
            assert.match(r.text, /^PHY110 \| 20m \| No target set$/m);
        });
        await check('BL-INV6 an archived subject keeps its time and is never behind', async () => {
            await open({ study_subjects_v1: [...data().study_subjects_v1, { id: 's-old1', code: 'OLD1', name: 'Older', weeklyHours: 9, archived: true }], study_sessions_v1: [...data().study_sessions_v1, session('o1', 'OLD1', '2027-01-12', '15:30', 20)] });
            const row = host.locator('.f09-subject').filter({ hasText: 'OLD1' });
            assert.match(await row.innerText(), /20m done\s*Archived/); assert.equal(await row.locator('.fx-meter, [data-f09=targets], [data-f09=start]').count(), 0);
            assert.match(await run(() => Study.f09.csv(Study.f09.report())), /^OLD1,0\.33,Archived,$/m);
        });
        await check('BL-D28 without any target the page says so and opens Settings', async () => {
            await open({ study_subjects_v1: data().study_subjects_v1.map(x => ({ ...x, weeklyHours: 0 })) });
            assert.equal(await host.locator('.f09-subject .fx-meter').count(), 0);
            assert.match(await host.locator('[data-group=goals]').innerText(), /Study hours · 2h 14m\s*No target set/);
            assert.match(await run(() => Study.f09.text(Study.f09.report())), /^Weekly target: No target set$/m);
            await click('[data-f09=targets]');
            assert.equal(await run(() => document.body.dataset.activeSub), 'settings');
        });
        await check('BL-D28 an override that differs from the subjects is explained beside the total', async () => {
            await open({ settings_v4: { ...data().settings_v4, weeklyTargetMode: 'override', weeklyGoal: 56 }, study_sessions_v1: [...data().study_sessions_v1, session('m9', 'MTH401', '2027-01-12', '14:00', 40)] });
            assert.match(await host.locator('.f09-apart').innerText(), /Your override is 56h, subjects add to 11h/);
            assert.match(await host.locator('.f09-sentence').innerText(), /behind your 56h override\. No subject is behind its own target\./);
            assert.equal(await host.locator('.f09-apart button').innerText(), 'Change weekly target');
            // Undo and a matching override both take the note away.
            await run(() => Study.settings.set('weeklyGoal', 11, 'Weekly target is 11h')); await tick();
            assert.equal(await host.locator('.f09-apart').count(), 0);
            await app.undo(); assert.equal(await host.locator('.f09-apart').count(), 1);
        });
        await check('BL-G7 the goals panel names each kind of goal and what it drives', async () => {
            const text = await host.locator('.f09-kinds').innerText();
            for (const part of [/Daily goal · 4h today/, /Weekly target · 56h, your override/, /Subject targets · add to 11h/, /Weekly goals · tasks, sessions and streak/, /streak/, /catch-up/]) assert.match(text, part);
            await click('.f09-kinds [data-f09=daily-goal]');
            assert.equal(await run(() => document.body.dataset.activeSub), 'settings');
        });

        await open();
        await check('BL-D23 planned time names the part that overlaps', async () => {
            const load = await run(() => Study.planner.load('2027-01-13'));
            assert.equal(load.overlap, 30);
            assert.match(await host.locator('.f09-bars-week button[data-id="2027-01-13"]').getAttribute('aria-label'), /planned, 30m of it overlapping/);
            assert.match(await host.locator('[data-group=week]').innerText(), /Planned time adds every block\. 30m overlaps on Wed\./);
            assert.match(await run(() => Study.f09.text(Study.f09.report())), /Wed, Jan 13 \| \S+( \S+)? \(30m overlaps\)/);
            assert.doesNotMatch(await host.locator('.f09-bars-week button[data-id="2027-01-11"]').getAttribute('aria-label'), /overlapping/);
        });
        await check('BL-D30 a download names its week and claims only that it started', async () => {
            const get = async (from, kind) => {
                await click('[data-f09=export]'); if (from) await page.locator('.f09-export select').selectOption(from);
                const [file] = await Promise.all([page.waitForEvent('download'), click('[data-export=' + kind + ']', page.locator('.f09-export'))]);
                return file.suggestedFilename();
            };
            assert.equal(await get('', 'csv'), 'time-report-2027-01-11-to-2027-01-17.csv');
            assert.ok((await app.toast()).some(t => t.includes('Download started: time-report-2027-01-11-to-2027-01-17.csv')), String(await app.toast()));
            assert.equal(await get('2027-01-04', 'csv'), 'time-report-2027-01-04-to-2027-01-10.csv');
            const [file] = await Promise.all([page.waitForEvent('download'), run(() => downloadWeeklyReport())]);
            assert.equal(file.suggestedFilename(), 'weekly-report-2027-01-11-to-2027-01-17.txt'); await tick();
            assert.doesNotMatch((await app.toast()).join(' '), /downloaded|saved/i);
        });
        await check('BL-D30 csv, weekly report and export report find the report in search', async () => {
            await app.view('today');
            for (const [text, title] of [['weekly report', 'Weekly report'], ['export report', 'Weekly report'], ['csv', 'Download this week as CSV']]) {
                await run(() => document.getElementById('studyCommands').focus()); await app.press('ControlOrMeta+k');
                await page.locator('#commandInput').fill(text); await tick();
                assert.ok((await page.locator('#commandOverlay .f12-row').first().innerText()).includes(title), text);
                if (text === 'export report') { await app.press('Enter'); await tick(); break; }
                await app.press('Escape', 'Escape');
            }
            assert.match(await page.locator('dialog[open]').innerText(), /Weekly report[\s\S]*Study report, Mon, Jan 11 to Sun, Jan 17/);
            await app.press('Escape');
            await run(() => document.getElementById('studyCommands').focus()); await app.press('ControlOrMeta+k');
            await page.locator('#commandInput').fill('csv'); await tick();
            assert.match(await page.locator('#commandOverlay .f12-row').first().innerText(), /Download this week as CSV/);
            await app.press('Escape', 'Escape');
        });
        await check('BL-G7 an empty page offers Log time once and one primary action', async () => {
            await open({ study_sessions_v1: [], lobdellSessions_v1: [], scheduleState_v4: { slotsByDay: {} } });
            assert.equal(await host.getByRole('button', { name: 'Log time' }).count(), 1);
            assert.equal(await host.locator('.fx-btn.primary').count(), 1);
            assert.match(await host.innerText(), /Nothing to chart for this week yet[\s\S]*0 sessions so far/);
            await click('.f09-answer [data-f09=log]');
            assert.equal(await page.locator('dialog[open]').count(), 1);
            await app.press('Escape');
        });
        await check('BL-D27 analytics survives a reload with the same numbers', async () => {
            await open({ study_sessions_v1: grouped });
            const all = () => host.locator('.f09-stat').allInnerTexts(), first = await all();
            await app.reload(); await app.view('analytics');
            assert.deepEqual(await all(), first);
        });
        finish(...apps);
    } finally { await browser.close(); }
})();
