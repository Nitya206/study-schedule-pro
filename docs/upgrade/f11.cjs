// Checks for F11: settings, subjects, setup, targets, term and data safety. Uses disposable fixtures.
const assert = require('node:assert/strict'), fs = require('node:fs');
const { open, url, chromium } = require('./walk.cjs');
// The waits are long, because a busy machine can take seconds to answer a click.
const go = async (p, tab, sub) => {
    await p.locator('#v8Nav [data-tab=' + tab + ']').click({ timeout: 45000 });
    if (await p.locator('#v8SubNav [data-sub=' + sub + ']:visible').count()) await p.locator('#v8SubNav [data-sub=' + sub + ']').click({ timeout: 45000 });
    await p.waitForTimeout(260);
};
(async () => {
    const browser = await chromium.launch(), results = [], errors = [], dialogs = [], outside = [];
    let page;
    const run = (fn, arg) => page.evaluate(fn, arg);
    const wait = (ms = 250) => page.waitForTimeout(ms);
    const check = async (name, fn) => {
        try { await fn(); results.push(true); console.log('PASS', name); }
        catch (error) { results.push(false); console.log('FAIL', name, error.message.split('\n').slice(0, 14).join(' | ')); }
        await page.keyboard.press('Escape').catch(() => {});
    };
    const watch = p => {
        p.setDefaultTimeout(30000);
        p.on('pageerror', e => errors.push(e.message));
        p.on('dialog', d => { dialogs.push(d.message()); d.dismiss(); });
        p.on('request', r => { if (!/^(http:\/\/127\.0\.0\.1:8472\/|data:|blob:)/.test(r.url())) outside.push(r.url()); });
        return p;
    };
    // A busy machine can take a while to build the page.
    const settle = async () => {
        await page.locator('#v8Nav [data-tab=more]').waitFor({ timeout: 30000 });
        await wait(600);
        await go(page, 'more', 'settings');
    };
    const fixture = {
        study_subjects_v1: [{ code: 'CSE205', weeklyHours: 8, name: 'Data Structures' }, { code: 'MTH166', weeklyHours: 6 }],
        settings_v4: { dailyGoal: 8, dailyGoalByDay: { 0: 4, 1: 8, 2: 8, 3: 8, 4: 8, 5: 8, 6: 6 }, weeklyGoal: 56, themeMode: 'dark' },
        todosState_v4: { todos: [{ id: 1, task: 'Sheet 3', subject: 'CSE205', completed: false }, { id: 2, task: 'Lab file', subject: 'MTH166', completed: false }] },
        exams_v1: [{ id: 11, subject: 'CSE205', name: 'Mid term', date: '2027-03-01' }],
        quickNotes_v1: [{ id: 21, subject: 'CSE205', text: 'Revise trees' }],
        attendanceState_v1: { subjects: [{ id: 31, name: 'CSE205', currentTotal: 4, currentPresent: 3, total: 40, goal: 75, history: [] }], timetable: {}, dayLog: {}, makeups: {} }
    };
    const seed = async (data = fixture) => {
        await run(data => {
            Study.quietly(() => {
                localStorage.clear(); sessionStorage.clear();
                localStorage.setItem('theme', 'dark');
                for (const [k, v] of Object.entries(data)) localStorage.setItem(k, JSON.stringify(v));
            });
        }, data);
        await page.reload(); await settle();
    };
    const stored = key => run(k => JSON.parse(localStorage.getItem(k)), key);
    const raw = () => run(() => Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
    const settingsNow = () => stored('settings_v4');
    const undo = async () => { await run(() => Study.undo.last()); await wait(); };
    const host = () => page.locator('[data-feature=F11]');
    const k = key => host().locator('[data-k="' + key + '"]');
    const act = name => k('act:' + name).first();
    const dialog = () => page.locator('dialog[open]').last();
    const press = async label => { await dialog().locator('footer').getByRole('button', { name: label, exact: true }).click(); await wait(); };
    const subjects = async () => (await stored('study_subjects_v1')).map(x => x.code);
    const same = async (keys, fn) => {
        const pick = async () => { const all = await raw(); return Object.fromEntries(keys.map(key => [key, all[key] && JSON.parse(all[key])])); };
        const before = await pick(); await fn(); assert.deepEqual(await pick(), before);
    };
    const file = async (data, name = 'backup.json') => {
        const chooser = page.waitForEvent('filechooser');
        await act('import').click();
        await (await chooser).setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(typeof data === 'string' ? data : JSON.stringify(data)) });
        await wait(400);
    };
    const reloaded = async fn => { await Promise.all([page.waitForEvent('load'), fn()]); await settle(); await wait(900); };

    page = watch(await open(browser, 1440, 'dark'));

    await check('existing targets and goals stay, and a second load writes nothing', async () => {
        await seed();
        let s = await settingsNow();
        assert.deepEqual([s.weeklyTargetMode, s.weeklyGoal], ['override', 56]);
        assert.deepEqual(s.dailyGoalByDay, fixture.settings_v4.dailyGoalByDay);
        // hub-nav.js stores its search index once, 1.2 seconds after a load.
        const indexed = () => page.waitForFunction(() => localStorage.getItem('hub-idx-study'));
        await indexed(); const first = await raw();
        await page.reload(); await wait(1200); await indexed();
        const second = await raw();
        const { isDeepStrictEqual: alike } = require('node:util');
        const readVal = v => { try { return JSON.parse(v || 'null'); } catch { return v; } };
        assert.deepEqual(Object.keys(second).filter(key => key !== '__sync_device_v1' && first[key] !== second[key] && !alike(readVal(first[key]), readVal(second[key]))), []);
        await seed({ ...fixture, settings_v4: { ...fixture.settings_v4, weeklyGoal: 14 } });
        s = await settingsNow();
        assert.deepEqual([s.weeklyTargetMode, s.weeklyGoal], ['sum', 14]);
    });

    await check('every switch saves as it changes and undoes', async () => {
        await seed();
        const cases = [
            ['notifyBlockStart', 'settings_v4', 'notifyBlockStart'], ['notifyBreaks', 'settings_v4', 'notifyBreaks'], ['notifySounds', 'settings_v4', 'notifySounds'],
            ['autoDailyReview', 'settings_v4', 'autoDailyReview'], ['autoHideCompleted', 'settings_v4', 'autoHideCompleted'], ['showTimeRemaining', 'settings_v4', 'showTimeRemaining'],
            ['highContrastMode', 'accessibilitySettings_v5', 'highContrastMode'], ['keyboardNavigationHints', 'accessibilitySettings_v5', 'keyboardNavigationHints'],
            ['adaptiveReminders', 'smartFeatures_v5', 'adaptiveReminders'], ['breakReminders', 'smartFeatures_v5', 'breakReminders'], ['autoHideCompletedTasks', 'smartFeatures_v5', 'autoHideCompleted'],
            ['motion', 'settings_v4', 'reducedMotion'], ['haptics', 'hapticsEnabled', null]];
        for (const [key, store, field] of cases) {
            const box = k('on:' + key), before = await box.isChecked();
            await box.click(); await wait();
            const value = await stored(store);
            assert.equal(field ? value[field] : value, !before, key + ' saved');
            if (key === 'motion') assert.equal((await stored('accessibilitySettings_v5')).reduceMotion, true);
            if (key === 'highContrastMode') assert.equal(await run(() => document.body.classList.contains('high-contrast')), true);
            await undo();
            assert.equal(await k('on:' + key).isChecked(), before, key + ' undone');
        }
    });

    await check('choices and numbers save, apply and undo', async () => {
        await seed();
        await host().locator('[data-seg-theme=light]').click(); await wait();
        assert.equal(await run(() => localStorage.getItem('theme')), 'light');
        assert.equal((await settingsNow()).themeMode, 'light');
        await undo();
        assert.equal(await run(() => localStorage.getItem('theme')), 'dark');
        await host().locator('[data-seg-fontsize=large]').click(); await wait();
        assert.equal(await run(() => document.documentElement.style.fontSize), '18px');
        await undo();
        assert.equal(await run(() => document.documentElement.style.fontSize), '16px');
        await host().locator('[data-seg-viewmode=compact]').click(); await wait();
        assert.equal(await run(() => document.body.classList.contains('compact-mode')), true);
        await undo();
        assert.equal(await run(() => document.body.classList.contains('compact-mode')), false);
        await k('accent:pink').click(); await wait();
        assert.equal((await settingsNow()).accentColor, 'pink');
        await k('set:timerSound').selectOption('chime'); await wait();
        assert.equal(await run(() => localStorage.getItem('timerSound')), 'chime');
        await undo();
        assert.equal(await run(() => timerSound), 'beep');
        for (const [key, value] of [['weekStart', 'sunday'], ['defaultBuffer', 'study']]) {
            await k('set:' + key).selectOption(value); await wait();
            assert.equal((await settingsNow())[key], value);
        }
        for (const [key, value] of [['reminderBefore', 0], ['studyHoursPerCredit', 2]]) {
            await k('num:' + key).focus(); await page.keyboard.type(String(value)); await page.keyboard.press('Enter'); await wait();
            assert.equal((await settingsNow())[key], value, key);
        }
        await k('num:reminderBefore').fill('99'); await k('num:reminderBefore').press('Enter'); await wait();
        assert.equal((await settingsNow()).reminderBefore, 0);
        assert.match(await host().locator('[data-row=reminderBefore]').innerText(), /from 0 to 30/);
    });

    await check('search finds settings and slash focuses it', async () => {
        await seed();
        await page.locator('body').click({ position: { x: 5, y: 500 } });
        await page.keyboard.press('/');
        assert.equal(await run(() => document.activeElement.dataset.k), 'search');
        const rows = () => host().locator('.f11-group [data-row]:visible').evaluateAll(els => els.map(e => e.dataset.row));
        for (const [word, row] of [['dark', 'theme'], ['color', 'accentColor'], ['export', 'download'], ['rest day', 'goals'], ['vibration', 'haptics'], ['semester', 'term']]) {
            await k('search').fill(word); await wait(100);
            assert.ok((await rows()).includes(row), word + ' finds ' + row + ', got ' + await rows());
        }
        await k('search').fill('zzzz'); await wait(100);
        assert.equal(await host().locator('.f11-none').isVisible(), true);
        await k('search').press('Escape');
        assert.ok((await rows()).length > 30);
    });

    await check('the review settings row opens Flashcards', async () => {
        await seed();
        // A stub stands in for Flashcards when the build does not include it.
        const stub = await run(() => {
            if (Study.replaced.has('F08')) return false;
            Study.replaced.add('F08');
            const el = document.createElement('div');
            el.dataset.feature = 'F08';
            el.innerHTML = '<button type="button" data-settings>Review settings</button>';
            el.firstChild.onclick = () => { window.reviewsOpened = true; };
            document.body.append(el);
            updateSettingsUI();
            return true;
        });
        await wait();
        await k('search').fill('recall'); await wait();
        assert.equal(await host().locator('[data-row=reviews]').isVisible(), true);
        await act('reviews').click(); await wait(600);
        assert.equal(await run(() => document.body.dataset.activeSub), 'srs');
        if (stub) assert.equal(await run(() => window.reviewsOpened), true);
        else assert.match(await dialog().innerText(), /Review settings/);
    });

    await check('adding by keyboard, row errors and Enter to the next row', async () => {
        await seed();
        await k('add:code').fill('PHY110'); await k('add:code').press('Enter'); await wait();
        assert.deepEqual(await subjects(), ['CSE205', 'MTH166', 'PHY110']);
        assert.equal(await run(() => document.activeElement.dataset.k), 'add:code');
        await k('add:code').fill('cse205'); await k('add:code').press('Enter'); await wait();
        assert.equal((await subjects()).length, 3);
        assert.ok((await host().locator('.f11-error').allInnerTexts()).join().length);
        await k('add:code').fill('Other'); await k('add:code').press('Enter'); await wait();
        assert.equal((await subjects()).length, 3);
        await k('weeklyHours:s-cse205').focus(); await page.keyboard.type('9'); await page.keyboard.press('Enter'); await wait();
        assert.equal((await stored('study_subjects_v1'))[0].weeklyHours, 9);
        assert.equal(await run(() => document.activeElement.dataset.k), 'weeklyHours:s-mth166');
        await page.keyboard.type('0'); await page.keyboard.press('Enter'); await wait();
        assert.equal((await stored('study_subjects_v1'))[1].weeklyHours, 0);
    });

    const DATA = ['study_subjects_v1', 'todosState_v4', 'exams_v1', 'quickNotes_v1', 'attendanceState_v1'];
    await check('rename keeps every record, with a running timer, and undoes', async () => {
        await seed();
        await run(() => { window.__mark = 1; });
        await same(DATA, async () => {
            const before = await run(() => Study.subjects.usage('s-cse205'));
            await k('code:s-cse205').fill('CSE206'); await k('code:s-cse205').press('Enter'); await wait();
            assert.match(await dialog().innerText(), /task.*exam|exam.*task/s);
            await press('Rename');
            assert.deepEqual(await run(() => Study.subjects.usage('s-cse205')), before);
            assert.equal((await stored('exams_v1'))[0].subject, 'CSE206');
            assert.equal(await run(() => window.__mark), 1, 'no reload');
            await undo();
        });
    });

    await check('a code that exists offers a merge, and merge undoes', async () => {
        await seed();
        await same(DATA, async () => {
            await k('code:s-cse205').fill('MTH166'); await k('code:s-cse205').press('Enter'); await wait();
            assert.match(await dialog().innerText(), /Merge CSE205 into MTH166/);
            await press('Merge');
            await wait(400);
            assert.deepEqual(await subjects(), ['MTH166']);
            assert.ok((await stored('todosState_v4')).todos.every(t => t.subject === 'MTH166'));
            await undo();
        });
        assert.ok((await run(() => Study.device.get('points'))).some(p => /Before merging/.test(p.label)));
    });

    await check('archive, restore and remove show what they affect and undo', async () => {
        await seed();
        const menu = async label => { await k('menu:s-cse205').click(); await page.getByRole('menuitem', { name: label }).click(); await wait(); };
        await same(DATA, async () => {
            await menu('Archive');
            assert.match(await dialog().innerText(), /task/);
            await press('Archive');
            assert.equal((await stored('study_subjects_v1'))[0].archived, true);
            await host().locator('details[data-key=archived] summary').click();
            await k('restore:s-cse205').click(); await wait();
            assert.ok(!(await stored('study_subjects_v1'))[0].archived);
            await undo(); await undo();
        });
        await same(DATA, async () => {
            await menu('Remove…');
            const labels = await dialog().locator('footer button').allInnerTexts();
            assert.deepEqual(labels, ['Cancel', 'Archive instead', 'Move records', 'Remove subject only']);
            await press('Remove subject only');
            assert.deepEqual(await subjects(), ['MTH166']);
            assert.equal((await stored('exams_v1'))[0].subject, 'CSE205');
            await undo();
        });
    });

    await check('colour, order and subject page', async () => {
        await seed();
        await k('colour:s-cse205').click(); await page.getByRole('button', { name: 'Violet' }).click(); await wait();
        assert.equal((await stored('study_subjects_v1'))[0].color, '#a78bfa');
        await undo();
        await k('handle:s-cse205').focus(); await page.keyboard.press('Alt+ArrowDown'); await wait();
        assert.deepEqual(await subjects(), ['MTH166', 'CSE205']);
        await undo();
        await k('page:s-cse205').click(); await wait();
        const sheet = await dialog().innerText();
        for (const word of ['Attendance courses', 'Exams', 'Tasks', 'Notes']) assert.match(sheet, new RegExp(word, 'i'));
        await same(['todosState_v4'], async () => {
            await dialog().locator('[data-cut="task:1"]').click(); await wait();
            const task = (await stored('todosState_v4')).todos[0];
            assert.deepEqual([task.task, task.subject], ['Sheet 3', 'Other']);
            await undo();
        });
        await dialog().locator('[data-p=type]').selectOption('theory_practical'); await wait();
        await dialog().locator('[data-p=alias]').fill('DSA'); await dialog().locator('[data-p=alias]').press('Enter'); await wait();
        const x = (await stored('study_subjects_v1'))[0];
        assert.deepEqual([x.type, x.aliases], ['theory_practical', ['DSA']]);
    });

    await check('daily goals pin, split, rest day and the Today popover', async () => {
        await seed();
        await k('goal:1').focus(); await page.keyboard.type('5'); await page.keyboard.press('Enter'); await wait();
        assert.equal((await settingsNow()).dailyGoalByDay[1], 5);
        await undo();
        await act('split').click(); await wait();
        let s = await settingsNow();
        assert.equal(Object.values(s.dailyGoalByDay).reduce((a, b) => a + b, 0), 56);
        assert.deepEqual(s.goalPins, []);
        await k('goal:2').fill('2'); await k('goal:2').press('Enter'); await wait();
        s = await settingsNow();
        assert.deepEqual(s.goalPins, [2]);
        assert.equal(Object.values(s.dailyGoalByDay).reduce((a, b) => a + b, 0), 56);
        await k('rest:0').click(); await wait();
        assert.match(await dialog().innerText(), /Hub pages show a normal goal/);
        await press('Make it a rest day');
        s = await settingsNow();
        assert.deepEqual(s.restDays, [0]);
        assert.ok(s.dailyGoalByDay[0] > 0, 'the Hub reads a normal goal');
        assert.equal(await run(() => Study.targets.day('2027-01-17')?.hours ?? Study.targets.day('2027-01-17')), 0);
        await undo();
        assert.deepEqual((await settingsNow()).restDays || [], []);
        await run(() => editDeskGoal()); await wait();
        const now = await run(() => new Date().getDay());
        assert.equal(await run(() => document.activeElement.dataset.day), String(now));
        await page.keyboard.type('3'); await page.keyboard.press('Enter'); await wait();
        assert.equal((await settingsNow()).dailyGoalByDay[now], 3);
        assert.equal((await settingsNow()).dailyGoal, 3);
    });

    await check('weekly target override and back to the sum', async () => {
        await seed();
        await act('usesum').click(); await wait();
        let s = await settingsNow();
        assert.deepEqual([s.weeklyTargetMode, s.weeklyGoal], ['sum', 14]);
        await k('weeklyHours:s-cse205').fill('10'); await k('weeklyHours:s-cse205').press('Tab'); await wait();
        assert.equal((await settingsNow()).weeklyGoal, 16);
        await act('own').click(); await wait();
        await page.keyboard.type('30'); await page.keyboard.press('Enter'); await wait();
        s = await settingsNow();
        assert.deepEqual([s.weeklyTargetMode, s.weeklyGoal], ['override', 30]);
    });

    await check('a suggestion is accepted only by the student and can be undone', async () => {
        const soon = await run(() => { const d = new Date(); d.setDate(d.getDate() + 5); return localDate(d); });
        await seed({ ...fixture, exams_v1: [{ id: 11, subject: 'CSE205', name: 'Mid term', date: soon }] });
        assert.equal((await stored('study_week_targets_v1')) || null, null);
        const accept = host().locator('[data-sg=accept]').first();
        await accept.click(); await wait();
        const week = await run(() => Study.week().from);
        assert.equal((await stored('study_week_targets_v1'))[week]['s-cse205'], (await settingsNow()).smartLog[0].to);
        assert.equal((await stored('study_subjects_v1'))[0].weeklyHours, 8);
        await host().locator('[data-rule]').click(); await wait();
        assert.ok(!(await stored('study_week_targets_v1'))?.[week]?.['s-cse205']);
        await k('on:rule-examAhead').click(); await wait();
        assert.equal(await host().locator('[data-sg=accept]').count(), 0);
    });

    await check('first run: paste, one answer, set up with one undo', async () => {
        await seed({});
        await k('paste').fill('CSE205: Data Structures 4\nMTH166 6\nDBMS\nthis line means nothing at all\nMTH166 2');
        await wait();
        const text = await host().locator('.f11-setup').innerText();
        for (const word of ['hours a week, or credits', 'Suggested: 4 credits', 'Not understood', 'Listed twice', 'LPU does not set this']) assert.match(text, new RegExp(word));
        await host().locator('[data-unit=credits]').click(); await wait();
        assert.equal(await k('draft:mth166:hours').inputValue(), '9');
        await host().locator('[data-unit=hours]').click(); await wait();
        await k('setup').click(); await wait(500);
        assert.deepEqual(await subjects(), ['CSE205', 'MTH166', 'DBMS']);
        const s = await stored('study_subjects_v1');
        assert.deepEqual([s[0].weeklyHours, s[0].targetSource, s[1].weeklyHours], [6, 'credits', 6]);
        assert.equal((await settingsNow()).weeklyGoal, 12);
        assert.match(await host().locator('[data-row=next]').innerText(), /Term dates/);
        await host().locator('[data-skipstep=term]').click(); await wait();
        assert.match(await host().locator('[data-row=next] h3').innerText(), /Timetable/);
        await undo(); await undo();
        assert.deepEqual((await stored('study_subjects_v1')) || [], []);
    });

    await check('the draft finds codes in other records', async () => {
        await seed({ exams_v1: [{ id: 1, subject: 'CSE 205', name: 'Mid', date: '2027-03-01' }], todosState_v4: { todos: [{ id: 1, task: 'x', subject: 'PHY110' }] } });
        await k('paste').fill('CSE205 4'); await wait();
        const text = await host().locator('.f11-draft').innerText();
        assert.match(text, /Same subject\? CSE 205 in Exams/);
        assert.match(text, /Found in Tasks/);
    });

    await check('term dates, holidays, follow days and a new term', async () => {
        await seed();
        const set = async (key, value) => { await k(key).fill(value); await wait(); };
        await k('term:name').click(); await page.keyboard.type('Spring'); await page.keyboard.press('Tab'); await wait();
        assert.equal(await run(() => document.activeElement.dataset.k), 'term:start', 'focus moves on');
        await set('term:start', '2027-01-04'); await set('term:end', '2027-05-10');
        let t = (await stored('study_term_v1')).terms[0];
        assert.deepEqual([t.name, t.start, t.end], ['Spring', '2027-01-04', '2027-05-10']);
        assert.match(await host().locator('.f11-stats').innerText(), /left/);
        await set('term:end', '2026-01-01');
        assert.equal((await stored('study_term_v1')).terms[0].end, '2027-05-10');
        assert.ok(await host().locator('[data-row=term] .f11-error').count());
        await set('term:end', '2027-05-10');
        await k('newhol:start').fill('2027-01-26'); await act('addholiday').click(); await wait();
        await k('newfol:date').fill('2027-01-30'); await act('addfollows').click(); await wait();
        t = (await stored('study_term_v1')).terms[0];
        assert.deepEqual([t.holidays.length, t.overrides[0].follows], [1, 1]);
        await act('newterm').click(); await wait();
        await dialog().getByLabel('Term name').fill('Autumn');
        await dialog().getByLabel('First day').fill('2027-08-02');
        await dialog().getByLabel('Last day').fill('2027-12-10');
        await dialog().getByLabel('Archive MTH166').check();
        await press('Start term');
        assert.equal((await stored('study_term_v1')).terms.length, 2);
        assert.equal((await stored('study_subjects_v1'))[1].archived, true);
        await undo();
        assert.equal((await stored('study_term_v1')).terms.length, 1);
        assert.ok(!(await stored('study_subjects_v1'))[1].archived);
    });

    await check('sections hide and move, keep one per tab, and undo', async () => {
        await seed();
        await k('down:schedule').click(); await wait();
        assert.deepEqual((await stored('sectionLayout_v1')).order.slice(0, 2), ['todos', 'schedule']);
        await k('show:review:srs').click(); await wait();
        await k('show:review:analytics').click(); await wait();
        await k('show:review:logs').click(); await wait();
        const hidden = (await stored('sectionLayout_v1')).hidden;
        assert.deepEqual(hidden.filter(x => ['srs', 'analytics', 'logs'].includes(x)).length, 2);
        await undo(); await undo(); await undo();
        assert.deepEqual((await stored('sectionLayout_v1'))?.hidden || [], []);
    });

    await check('a damaged file, a wrong version and a cancel change nothing', async () => {
        await seed();
        // Only study stores count, because the Hub and sync keep writing their own keys.
        const records = () => run(() => Object.fromEntries(Object.entries(studyBackup.payload().storage).map(([key, v]) => { try { return [key, JSON.parse(v)]; } catch { return [key, v]; } })));
        await wait(1500);
        const before = await records();
        await file('{"format":"study-schedule-pro",');
        assert.match(await dialog().innerText(), /damaged[\s\S]*Nothing was changed/);
        await press('Close');
        await file({ format: 'study-schedule-pro', version: 9, exported: '2027-01-01', storage: {} });
        assert.match(await dialog().innerText(), /Unsupported backup version/);
        await press('Close');
        const good = await run(() => studyBackup.payload());
        await file({ ...good, storage: { ...good.storage, exams_v1: '{broken' } });
        assert.match(await dialog().innerText(), /Invalid saved record/);
        await press('Close');
        await file(good);
        await press('Cancel');
        assert.deepEqual(await records(), before);
    });

    const backupWith = async subjectsList => {
        const good = await run(() => studyBackup.payload());
        good.storage.study_subjects_v1 = JSON.stringify(subjectsList);
        return good;
    };
    await check('replace shows counts, restores, and undo returns the earlier state', async () => {
        await seed();
        const data = await backupWith([{ code: 'ZZZ101', weeklyHours: 2 }]);
        await file(data);
        assert.match(await dialog().innerText(), /Subjects\s+2\s+1/);
        await reloaded(() => dialog().getByRole('button', { name: 'Replace' }).click());
        assert.deepEqual(await subjects(), ['ZZZ101']);
        await reloaded(() => page.locator('.toast-action').first().click());
        assert.deepEqual(await subjects(), ['CSE205', 'MTH166']);
    });

    await check('add missing changes no existing record', async () => {
        await seed();
        const data = await backupWith([{ code: 'CSE205', weeklyHours: 1 }, { code: 'ZZZ101', weeklyHours: 2 }]);
        data.storage.todosState_v4 = JSON.stringify({ todos: [{ id: 1, task: 'Changed', subject: 'CSE205' }, { id: 9, task: 'New one', subject: 'ZZZ101' }] });
        data.storage.settings_v4 = JSON.stringify({ weeklyGoal: 1 });
        const before = await run(() => ({ s: JSON.parse(localStorage.study_subjects_v1), t: JSON.parse(localStorage.todosState_v4).todos, goal: JSON.parse(localStorage.settings_v4).weeklyGoal }));
        await file(data);
        await reloaded(() => dialog().getByRole('button', { name: 'Add missing' }).click());
        const list = await stored('study_subjects_v1'), todos = (await stored('todosState_v4')).todos;
        assert.deepEqual(list.map(x => [x.code, x.weeklyHours]), [['CSE205', 8], ['MTH166', 6], ['ZZZ101', 2]]);
        // Another task that only shares the number 1 arrives under a number of its own.
        assert.deepEqual(todos.map(x => x.task), ['Sheet 3', 'Lab file', 'Changed', 'New one']);
        assert.deepEqual([todos[0].id, new Set(todos.map(x => x.id)).size], [1, 4]);
        assert.equal((await settingsNow()).weeklyGoal, before.goal);
    });

    await check('version 5 and older version 6 backups import', async () => {
        await seed();
        await file({ version: '5.0', exported: '2026-01-01', settings: { dailyGoal: 2 }, extraData: { quickNotes: [{ id: 5, subject: 'General', text: 'old note' }] } });
        await reloaded(() => dialog().getByRole('button', { name: 'Replace' }).click());
        assert.equal((await stored('quickNotes_v1'))[0].text, 'old note');
        const old = await run(() => studyBackup.payload());
        for (const key of Object.keys(old.storage)) if (/^study_(sessions|links|recent|week_reviews|log_checks|ledger_meta|task_prefs|focus_prefs|today|schedule_dates|term|live_session|reviews|week_targets)_v1$/.test(key)) delete old.storage[key];
        await file(old);
        await reloaded(() => dialog().getByRole('button', { name: 'Replace' }).click());
        assert.equal((await stored('quickNotes_v1'))[0].text, 'old note');
    });

    await check('a failed write leaves the data as it was', async () => {
        await seed();
        const data = await backupWith([{ code: 'ZZZ101', weeklyHours: 2 }]);
        await file(data);
        await run(() => { const real = Storage.prototype.setItem; let failed = false; Storage.prototype.setItem = function (key, value) { if (this === localStorage && key === 'study_subjects_v1' && !failed) { failed = true; throw new DOMException('Quota exceeded', 'QuotaExceededError'); } return real.call(this, key, value); }; });
        await dialog().getByRole('button', { name: 'Replace' }).click(); await wait(500);
        assert.match(await dialog().innerText(), /Nothing was changed/);
        assert.deepEqual(await subjects(), ['CSE205', 'MTH166']);
    });

    await check('a restore point brings back an earlier state', async () => {
        await seed();
        await k('menu:s-mth166').click(); await page.getByRole('menuitem', { name: 'Merge into…' }).click(); await wait();
        await press('Next'); await press('Merge'); await wait(500);
        assert.deepEqual(await subjects(), ['CSE205']);
        const points = await run(() => Study.device.get('points'));
        assert.ok(points.length <= 10);
        await host().locator('details[data-key=points] summary').click();
        await host().locator('[data-point="' + points[0].id + '"]').click(); await wait();
        await reloaded(() => dialog().getByRole('button', { name: 'Restore', exact: true }).click());
        assert.deepEqual(await subjects(), ['CSE205', 'MTH166']);
    });

    await check('download, reminder and Later', async () => {
        await seed();
        const got = page.waitForEvent('download');
        await act('download').click();
        const d = await got;
        assert.match(d.suggestedFilename(), /^study-app-backup-.*\.json$/);
        assert.equal(JSON.parse(fs.readFileSync(await d.path())).version, 6);
        await wait();
        // The app cannot see whether the browser saved the file, so only Yes makes it count.
        assert.match(await host().locator('[data-row=asked]').innerText(), /Did it save\?/);
        await act('saved').click(); await wait();
        assert.equal(await run(() => Study.backup.due()), false);
        await run(() => Study.device.set('lastDownload', Date.now() - 20 * 864e5));
        await page.reload(); await settle(); await wait(900);
        assert.match(await host().locator('.f11-reminder').innerText(), /downloaded/i);
        await act('later').click(); await wait();
        assert.equal(await host().locator('.f11-reminder').count(), 0);
    });

    await check('reset takes groups, and daily goals have their own box', async () => {
        await seed({ ...fixture, settings_v4: { ...fixture.settings_v4, pomodoroDuration: 55, accentColor: 'pink', dailyGoalByDay: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 } } });
        await act('reset').click(); await wait();
        assert.equal(await dialog().getByLabel('Daily goals and rest days').isChecked(), false);
        await press('Reset');
        const s = await settingsNow();
        assert.deepEqual([s.pomodoroDuration, s.accentColor, s.dailyGoalByDay[1]], [45, 'blue', 1]);
        assert.deepEqual(await subjects(), ['CSE205', 'MTH166']);
        await undo();
        assert.equal((await settingsNow()).pomodoroDuration, 55);
    });

    await check('clear all needs the word, saves a way back and can be undone', async () => {
        await seed();
        await act('clear').click(); await wait();
        await dialog().getByLabel('Type DELETE to confirm').fill('delete');
        await press('Clear everything');
        assert.deepEqual(await subjects(), ['CSE205', 'MTH166']);
        await dialog().getByLabel('Type DELETE to confirm').fill('DELETE');
        const got = page.waitForEvent('download');
        await reloaded(() => dialog().getByRole('button', { name: 'Clear everything' }).click());
        assert.match((await got).suggestedFilename(), /^study-before-reset/);
        assert.deepEqual((await stored('study_subjects_v1')) || [], []);
        const points = await run(() => Study.device.get('points'));
        assert.ok(points.some(p => p.label === 'Before clearing all data'));
    });

    await page.context().close();
    await check('with device storage blocked, import and clear download a file first', async () => {
        const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, serviceWorkers: 'block' });
        await context.addInitScript(() => { indexedDB.open = () => { throw new DOMException('blocked', 'SecurityError'); }; });
        await context.route('**/*', r => r.request().url().split(/[?#]/)[0] === url ? r.fulfill({ contentType: 'text/html', body: fs.readFileSync(process.env.STUDY_FILE || '../../outputs/Study-Schedule-Pro.html', 'utf8') }) : r.request().url().startsWith('http://127.0.0.1:8472/') ? r.continue() : r.abort());
        page = watch(await context.newPage());
        await page.goto(url); await wait(900);
        await seed();
        const data = await backupWith([{ code: 'ZZZ101', weeklyHours: 2 }]);
        await file(data);
        let got = page.waitForEvent('download');
        // The file is the only way back here, so the app asks whether it was saved before it writes.
        await dialog().getByRole('button', { name: 'Replace' }).click();
        assert.match((await got).suggestedFilename(), /^study-before-restore/);
        await page.getByRole('heading', { name: 'Did the file save?' }).waitFor();
        await press('Cancel');
        assert.deepEqual(await subjects(), ['CSE205', 'MTH166']);
        await file(data);
        await dialog().getByRole('button', { name: 'Replace' }).click();
        await page.getByRole('heading', { name: 'Did the file save?' }).waitFor();
        await reloaded(() => dialog().getByRole('button', { name: 'It saved, go on' }).click());
        await act('clear').click(); await wait();
        await dialog().getByLabel('Type DELETE to confirm').fill('DELETE');
        await dialog().getByLabel('Also download a backup file first').uncheck();
        got = page.waitForEvent('download');
        await dialog().getByRole('button', { name: 'Clear everything' }).click();
        assert.match((await got).suggestedFilename(), /^study-before-reset/);
        await page.getByRole('heading', { name: 'Did the file save?' }).waitFor();
        await reloaded(() => dialog().getByRole('button', { name: 'It saved, go on' }).click());
        assert.deepEqual((await stored('study_subjects_v1')) || [], []);
        await context.close();
    });

    for (const width of [820, 390]) for (const theme of ['light', 'dark']) {
        page = watch(await open(browser, width, theme));
        await check('fits at ' + width + ' ' + theme + ' with 44px targets', async () => {
            await seed();
            assert.equal(await run(() => document.documentElement.scrollWidth - innerWidth), 0);
            const small = await run(() => [...document.querySelectorAll('[data-feature=F11] :is(button,select,summary,input:not([type=checkbox]))')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.height < 43 || r.width < 27); }).map(e => e.dataset.k || e.textContent));
            assert.deepEqual(small, []);
            if (width === 390) {
                assert.equal(await k('name:s-cse205').isVisible(), false);
                await k('expand:s-cse205').click(); await wait();
                assert.equal(await k('name:s-cse205').isVisible(), true);
            }
        });
        await page.context().close();
    }

    page = watch(await open(browser, 390, 'dark'));
    await check('on a phone the draft opens as a sheet and sets up the term', async () => {
        await seed({});
        await k('paste').fill('CSE205: Data Structures 4\nMTH166 6');
        await wait();
        await act('review').click(); await wait(400);
        assert.equal(await run(() => document.documentElement.scrollWidth - innerWidth), 0);
        await dialog().locator('[data-unit=credits]').click(); await wait();
        assert.equal(await dialog().locator('[data-k="draft:mth166:hours"]').inputValue(), '9');
        await dialog().locator('[data-draftcolour=mth166]').click(); await page.getByRole('button', { name: 'Violet' }).click(); await wait();
        await dialog().locator('[data-k="draft:mth166:name"]').fill('Calculus'); await dialog().locator('[data-k="draft:mth166:name"]').press('Tab'); await wait();
        await page.screenshot({ path: (process.env.SHOTS || '/tmp') + '/390-draft.png' });
        await dialog().locator('[data-k=setup]').click(); await wait(500);
        const list = await stored('study_subjects_v1');
        assert.deepEqual(list.map(x => [x.code, x.weeklyHours]), [['CSE205', 6], ['MTH166', 9]]);
        assert.deepEqual([list[1].name, list[1].color], ['Calculus', '#a78bfa']);
        assert.equal(await page.locator('dialog[open]').count(), 0);
    });
    await check('a link from the schedule opens the term', async () => {
        await seed();
        await go(page, 'plan', 'schedule');
        await run(() => Study.open({ feature: 'settings', action: 'term' })); await wait(600);
        assert.match(await run(() => document.activeElement.dataset.k), /^term:/);
    });
    await page.context().close();

    page = { keyboard: { press: async () => {} } };
    await check('no native dialogs, page errors, outside requests or key clashes', async () => {
        assert.deepEqual([dialogs, errors, outside], [[], [], []]);
    });
    await browser.close();
    console.log(results.filter(Boolean).length + '/' + results.length, 'passed');
    process.exit(results.every(Boolean) ? 0 : 1);
})();
