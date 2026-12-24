// Backlog checks for schedule reminders (D34): each switch alone, one alert per block and moment, nights and names.
const { assert, chromium, start, suite, block } = require('./bl-fixture.cjs');
const W = '2027-01-13';
(async () => {
    const browser = await chromium.launch(), { check, finish } = suite();
    try {
        const app = await start(browser), { run, page: p } = app;
        const base = { dailyGoal: 4, planning: { start: '08:00', end: '22:00' } }, slotsByDay = { wednesday: [block('c', '10:30-11:30', 'SKYTEST', 'class', { classType: 'L' }), block('k', '12:00-12:30', 'Buffer', 'buffer'), block('r', '15:00-15:15', 'Tea', 'break'), block('n', '23:00-00:40', 'SKYTEST', 'study')], thursday: [block('e', '00:05-00:50', 'MTH401', 'study')] };
        const set = async (on, more = {}) => { await app.seed({ scheduleState_v4: { currentDay: 'wednesday', slotsByDay }, settings_v4: { ...base, notifyBlockStart: !!on.start, notifyBreaks: !!on.breaks, reminderBefore: on.early || 0, blockAlerts: on.one ? 'one' : 'all' }, smartFeatures_v5: { breakReminders: !!on.warnings, adaptiveReminders: false }, ...more }); };
        // Runs both minute clocks for a stretch of the day and lists what was sent.
        const sent = (from, to, date = W) => run(([date, from, to]) => { const out = [], was = window.sendNotification, R = Date; notificationsEnabled = true; let t = 0; window.sendNotification = (a, b) => out.push(a + '|' + b); window.Date = class extends R { constructor(...a) { super(...(a.length ? a : [t])); } static now() { return t; } }; try { for (let m = from; m <= to; m++) { t = new R(date + 'T00:00:00').getTime() + m * 6e4; checkNotifications(); scheduleEnhancedNotifications(); } } finally { window.Date = R; window.sendNotification = was; } return out; }, [date, from, to]);
        const ALL = { start: 1, breaks: 1, early: 5, warnings: 1 };

        await check('BL-D34 one alert per block at a moment, the more specific one', async () => {
            await set(ALL); assert.deepEqual(await sent(625, 625), ['SKYTEST in 5 min|Class at 10:30']); assert.deepEqual(await sent(900, 900), ['Break time|Tea until 15:15']); assert.deepEqual(await sent(630, 630), ['SKYTEST now|Class until 11:30']);
        });
        await check('BL-D34 Class warnings off stops the warnings and leaves the early reminder', async () => {
            await set({ early: 10 }); assert.deepEqual(await sent(610, 700), ['SKYTEST in 10 min|Class at 10:30']);
            await set({ start: 1 }); assert.deepEqual(await sent(610, 700), ['SKYTEST now|Class until 11:30']);
        });
        await check('BL-D34 Class warnings work with every other switch off', async () => {
            await set({ warnings: 1 }); assert.deepEqual(await sent(610, 700), ['SKYTEST in 10 min|Class at 10:30', 'SKYTEST in 5 min|Class at 10:30', 'SKYTEST ends in 5 min|Class until 11:30']);
        });
        await check('BL-D34 no switch means no alert, and break reminders alone cover breaks only', async () => {
            await set({}); assert.deepEqual(await sent(0, 1439), []); await set({ breaks: 1 }); assert.deepEqual(await sent(0, 1439), ['Break time|Tea until 15:15']);
        });
        await check('BL-D34 a block just after midnight gets its early alert the evening before', async () => {
            await set({ early: 10 }); assert.deepEqual(await sent(1435, 1435), ['MTH401 in 10 min|Study at 00:05']);
            await set({ warnings: 1 }); assert.deepEqual(await sent(35, 35, '2027-01-14'), ['SKYTEST ends in 5 min|Study until 00:40']);
        });
        await check('BL-D34 a buffer used as a break is announced as one, and a skipped block is silent', async () => {
            await set({ ...ALL, warnings: 0 }); await run(() => Study.planner.change('2027-01-13', 'k', { buffer: 'break' })); assert.deepEqual(await sent(715, 720), ['Break (buffer) in 5 min|Break at 12:00', 'Break time|Break (buffer) until 12:30']);
            await run(() => Study.planner.change('2027-01-13', 'k', { skip: 'skip' })); assert.deepEqual(await sent(715, 720), []);
        });
        await check('BL-D34 the reminder plan lists exactly what the clocks send', async () => {
            await set(ALL); const plan = await run(() => Study.schedule.reminderPlan('2027-01-13')); assert.deepEqual(await sent(0, 1439), plan.map(x => x.title + '|' + x.body));
            assert.equal(new Set(plan.map(x => x.block + x.at)).size, plan.length); assert.ok(plan.every(x => /^\d\d:\d\d$/.test(x.at) && ['notifyBlockStart', 'notifyBreaks', 'reminderBefore', 'breakReminders'].includes(x.source)));
        });
        await check('one alert for each block is the default: the earliest one that is on, and a break when it starts', async () => {
            await set({ ...ALL, one: 1 }); assert.deepEqual(await sent(600, 1000), ['SKYTEST in 10 min|Class at 10:30', 'Buffer in 10 min|Block at 12:00', 'Break time|Tea until 15:15']);
            assert.equal(await run(() => { delete settings.blockAlerts; return Study.schedule.reminderPlan('2027-01-13').filter(x => x.min >= 600 && x.min <= 700).length; }), 1);
            await set({ start: 1, one: 1 }); assert.deepEqual(await sent(600, 700), ['SKYTEST now|Class until 11:30']); await set({ start: 1, early: 30, warnings: 1, one: 1 }); assert.deepEqual(await sent(590, 685), ['SKYTEST in 30 min|Class at 10:30']);
            await set({ ...ALL, one: 1 }); assert.deepEqual(await sent(1435, 1435), ['MTH401 in 10 min|Study at 00:05']); const plan = await run(() => Study.schedule.reminderPlan('2027-01-13')); assert.equal(new Set(plan.map(x => x.block)).size, plan.length);
        });
        await check('BL-D34 the gate opens on permission alone, before and after Allow', async () => {
            await set({ warnings: 1 }); assert.deepEqual(await run(async () => {
                const was = window.Notification, out = [], fake = state => { window.Notification = /** @type {any} */(Object.assign(function () {}, { permission: state, requestPermission: async () => { window.Notification.permission = 'granted'; return 'granted'; } })); };
                fake('granted'); initializeNotifications(); out.push(notificationsEnabled); fake('default'); initializeNotifications(); out.push(notificationsEnabled); requestNotificationPermission(); await new Promise(r => queueMicrotask(() => queueMicrotask(() => queueMicrotask(r)))); out.push(notificationsEnabled); stopNotificationChecks(); window.Notification = was; return out;
            }), [true, false, true]);
        });
        finish(app);
    } finally { await browser.close(); }
})();
