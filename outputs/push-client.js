/**
 * push-client.js · TRACKERS HUB — notifications
 * ============================================================================
 * Two jobs:
 *
 *  1. SUBSCRIBE this device for push (permission → subscription → Supabase).
 *
 *  2. PLAN what deserves a notification, and write those rows to Supabase so
 *     the server can deliver them while your phone is locked.
 *
 * Why the planning happens here and not on the server: your apps already
 * implement the attendance maths, the streak rules and the skip calculator.
 * Re-implementing all of that in a Deno function would mean two copies of the
 * same logic drifting apart. So the client — which has the real data in
 * localStorage — decides, and the server just delivers on time.
 *
 * Every notification carries a stable `key`. Re-planning upserts on it, so
 * opening the app fifty times refreshes the plan rather than queuing fifty
 * copies of the same reminder.
 *
 * iOS: push only works when the site is added to the Home Screen. In a Safari
 * tab the permission prompt may appear but nothing will ever be delivered.
 */
(function () {
  'use strict';

  if (window.__TRACKERS_PUSH__) return;

  var CFG        = window.TRACKERS_SYNC_CONFIG || {};
  var VAPID      = CFG.vapidPublicKey || '';
  var PREFS_KEY  = 'push_prefs_v1';     // device-local: permission is per device
  var PLAN_DAYS   = 7;   // dated one-offs (exams) — safe to book well ahead
  // Recurring daily reminders get a SHORT horizon on purpose. The plan is
  // rebuilt every time you open any tracker, so a long horizon just means
  // queuing five identical "3 overdue" messages for days you'll never see
  // them in that form. Short horizon = always current, never nagging.
  var RECUR_DAYS  = 3;

  /* ── preferences (never synced — each device opts in separately) ──────── */
  var DEFAULTS = {
    enabled:        false,
    digest:         true,   // one morning message
    digestHour:     8,
    attendance:     true,   // subjects below goal
    zenStreak:      true,   // evening nudge if today isn't marked
    zenHour:        21,
    exams:          true,   // 7 / 3 / 1 / 0 days out
    gate:           true,   // procrastination unlock earned
    timers:         true,   // when a timer ends
    rituals:        true,   // a reminder as each Rituals window opens
    windows:        true,   // todos & sessions planned for a window, as it opens
    budget:         true,   // evening money check-in, plus 80% / 100% of the month
    budgetHour:     21
  };
  function prefs() {
    try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')); }
    catch (_) { return Object.assign({}, DEFAULTS); }
  }
  function setPrefs(p) {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(Object.assign(prefs(), p))); } catch (_) {}
  }

  function log()  { if (CFG.debug) console.log.apply(console, ['%c[push]', 'color:#f5b800;font-weight:600'].concat([].slice.call(arguments))); }
  function warn() { console.warn.apply(console, ['%c[push]', 'color:#f5b800;font-weight:600'].concat([].slice.call(arguments))); }

  /* ── small helpers ────────────────────────────────────────────────────── */
  function LS(k, fallback) {
    try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; }
    catch (_) { return fallback; }
  }
  function localDate(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function atHour(daysAhead, hour) {
    var d = new Date();
    d.setDate(d.getDate() + daysAhead);
    d.setHours(hour, 0, 0, 0);
    return d;
  }
  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true || window.name === 'hub-app-standalone';
  }
  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
           (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function urlB64ToUint8Array(b64) {
    var pad = '='.repeat((4 - (b64.length % 4)) % 4);
    var raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }

  /** The sync layer already holds an authenticated Supabase client — reuse it. */
  function sync() { return window.__TRACKERS_SYNC__; }
  function client() {
    var s = sync();
    return (s && s._internal && s._internal.client) || null;
  }
  function userId() {
    var s = sync();
    return (s && s._internal && s._internal.userId) || null;
  }

  /* ══════════════════════════════════════════════════════════════════
     SUBSCRIPTION
  ══════════════════════════════════════════════════════════════════ */
  async function enable() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      throw new Error('This browser cannot receive push notifications.');
    }
    if (!VAPID) throw new Error('vapidPublicKey is missing from sync-config.js');
    if (isIOS() && !isStandalone()) {
      throw new Error('On iPhone you must first add this site to your Home Screen — Safari tabs never receive notifications.');
    }
    if (!client() || !userId()) {
      throw new Error('Pair this device for sync first — notifications are delivered to your synced account.');
    }

    var perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error('Notification permission was ' + perm + '.');

    var reg = await navigator.serviceWorker.ready;
    var sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlB64ToUint8Array(VAPID)
      });
    }
    await saveSubscription(sub);
    setPrefs({ enabled: true });
    log('enabled');
    await plan();                       // schedule immediately, don't wait for a reload
    return true;
  }

  async function saveSubscription(sub) {
    var j = sub.toJSON();
    var r = await client().from('push_subscriptions').upsert({
      user_id:    userId(),
      endpoint:   j.endpoint,
      p256dh:     j.keys.p256dh,
      auth:       j.keys.auth,
      device:     localStorage.getItem('__sync_device_v1') || null,
      user_agent: navigator.userAgent.slice(0, 300)
    }, { onConflict: 'user_id,endpoint' });
    if (r.error) {
      // By far the most common first-run failure: the schema was never run.
      // A raw "relation does not exist" tells you nothing actionable.
      if (/does not exist|schema cache|relation/i.test(r.error.message || '')) {
        throw new Error('The push tables are missing. Run supabase-push-schema.sql in the Supabase SQL editor (setup step 1), then try again.');
      }
      throw r.error;
    }
  }

  async function disable() {
    setPrefs({ enabled: false });
    try {
      var reg = await navigator.serviceWorker.ready;
      var sub = await reg.pushManager.getSubscription();
      if (sub) {
        if (client() && userId()) {
          await client().from('push_subscriptions')
            .delete().eq('user_id', userId()).eq('endpoint', sub.endpoint);
        }
        await sub.unsubscribe();
      }
      // Drop anything still queued for this account.
      if (client() && userId()) {
        await client().from('scheduled_pushes').delete().eq('user_id', userId()).is('sent_at', null);
      }
    } catch (e) { warn('disable failed', e); }
    log('disabled');
  }

  /** Fires a notification immediately, to prove the pipeline works. */
  async function test() {
    var c = client();
    if (!c) throw new Error('Not connected to Supabase.');
    var sess = await c.auth.getSession();
    var token = sess.data.session && sess.data.session.access_token;
    if (!token) throw new Error('No auth session.');
    var res = await fetch((CFG.supabaseUrl || '').replace(/\/+$/, '') + '/functions/v1/push-dispatch', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ test: true })
    });
    var out = await res.json().catch(function () { return {}; });
    if (res.status === 404) {
      throw new Error('The push-dispatch function is not deployed yet. Run: npx supabase functions deploy push-dispatch (setup step 3).');
    }
    if (res.status === 500 && /VAPID/i.test(out.error || '')) {
      throw new Error('The function is deployed but its VAPID secrets are missing (setup step 2).');
    }
    if (!res.ok) throw new Error((out.error || ('Function returned ' + res.status)) + (out.detail ? ' — ' + out.detail : ''));
    if (!out.sent) throw new Error('No devices are subscribed on this account yet — turn the toggle above on first.');
    return out;
  }

  /* ══════════════════════════════════════════════════════════════════
     THE PLANNER
     Reads the same localStorage the apps use, and works out what is
     worth interrupting you for over the next few days.
  ══════════════════════════════════════════════════════════════════ */

  /* Small talk helpers. Every message reads as one short sentence. */
  function names(list, max) {
    max = max || 3;
    if (list.length > max) return list.slice(0, max).join(', ') + ' +' + (list.length - max) + ' more';
    return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
  }
  function first(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function rupees(n) { return '₹' + Math.round(n).toLocaleString('en-IN'); }
  function hm(m) { m = m % 1440; var h = Math.floor(m / 60) % 12 || 12, mm = m % 60; return h + (mm ? ':' + String(mm).padStart(2, '0') : '') + (m < 720 ? ' am' : ' pm'); }
  function dayAt(day) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + day); return d; }

  /** The subject furthest below its attendance goal, and how many others are. */
  function lowAttendance() {
    var att = LS('attendanceState_v1', {}) || {}, risky = [];
    (att.subjects || []).forEach(function (s) {
      if (!s || s.archived) return;
      var present = parseInt(s.currentPresent != null ? s.currentPresent : s.present || 0) || 0;
      var held    = parseInt(s.currentTotal   != null ? s.currentTotal   : s.total   || 0) || 0;
      if (held < 3) return;                                 // too early to judge
      var duty = (s.history || []).filter(function (h) { return h && h.type === 'duty'; }).length;
      var pct  = ((present + duty) / held) * 100, goal = parseFloat(s.goal) || 75;
      if (pct < goal) risky.push({ name: String(s.name || 'One course').split(':')[0].trim(), pct: pct, gap: goal - pct });
    });
    risky.sort(function (a, b) { return a.pct - b.pct; });
    return risky.length ? { worst: risky[0], more: risky.length - 1 } : null;
  }

  /** What belongs to one part of the day: Study todos, planned sessions and rituals. */
  var WIN_DEF = { dawn: ['Early morning', 360, 480], morning: ['Morning', 480, 720], afternoon: ['Afternoon', 720, 1020],
                  evening: ['Evening', 1020, 1260], night: ['Night', 1260, 1440] };
  function windowsOf(dk, p) {
    var R = LS('rituals_v1', {}) || {}, parts = R.parts || {}, log = (R.log || {})[dk] || {}, found = {};
    function win(t) {
      if (/^\d{1,2}:\d{2}$/.test(t)) { var q = t.split(':'); return { id: t, from: +q[0] * 60 + +q[1] }; }   // older rituals hold a clock time
      var d = WIN_DEF[t]; if (!d) return null;
      var o = parts[t] || {}, from = o.from != null ? o.from : d[1], to = o.to != null ? o.to : d[2];
      return { id: t, name: d[0], from: from, to: to <= from ? to + 1440 : to };
    }
    function put(t, text, app) {
      var w = win(t); if (!w) return;
      var g = found[w.id] || (found[w.id] = { w: w, items: [], apps: {} });
      if (g.items.indexOf(text) < 0) g.items.push(text);
      g.apps[app] = true;
    }
    function parseD(s) { var q = s.split('-'); return new Date(+q[0], +q[1] - 1, +q[2], 12); }
    function due(r) {
      if (r.paused || (r.created && dk < r.created)) return false;
      var sc = r.schedule || {};
      if (sc.type === 'every') {
        var n = Math.round((parseD(dk) - parseD(sc.start || r.created || dk)) / 86400000);
        return n >= 0 && n % Math.max(1, sc.every || 1) === 0;
      }
      return (sc.days || []).indexOf(parseD(dk).getDay()) !== -1;
    }
    if (p.windows) {
      ((LS('todosState_v4', {}) || {}).todos || []).forEach(function (t) {
        if (t && !t.ritual && !t.completed && !t.archived && t.dueDate === dk && t.dueWindow && !(t.notDone && t.notDoneDate === dk)) put(t.dueWindow, t.task, 'Study-Schedule-Pro');
      });
      ((LS('phub_schedule', {}) || {})[dk] || []).forEach(function (e) { if (e && e.win) put(e.win, e.title + (e.eps ? ' ' + e.eps : ''), 'Procrastination-Hub'); });
    }
    if (p.rituals) (Array.isArray(R.routines) ? R.routines : []).forEach(function (r) {
      if (!r || !due(r)) return;
      (r.times || []).forEach(function (t, i) {
        var e = log[r.id + '|' + i];
        if (!e || ['done', 'skip', 'miss'].indexOf(e.s) < 0) put(t, r.name, 'rituals-tracker');
      });
    });
    return Object.keys(found).map(function (id) { return found[id]; }).sort(function (a, b) { return a.w.from - b.w.from; });
  }
  function pageOf(apps) { var a = Object.keys(apps); return a.length === 1 ? './' + a[0] + '.html' : './index.html'; }

  /** The morning message. The title carries the one thing that matters most. */
  function planMorning(rows, p, taken) {
    var todos = (LS('todosState_v4', {}) || {}).todos || [], exams = LS('exams_v1', []) || [], srs = LS('studypro_v7_srs', {}) || {};
    var low = p.attendance ? lowAttendance() : null;
    for (var day = 0; day < PLAN_DAYS; day++) {
      var when = atHour(day, p.digestHour), dk = localDate(when), said = [], reason = false, study = false;
      if (when <= new Date()) continue;

      if (p.exams) {
        var next = null;
        exams.forEach(function (e) {
          if (!e || !e.date || e.rating || e.archived) return;
          var days = Math.round((new Date(e.date + 'T12:00:00') - dayAt(day)) / 86400000);
          if (days >= 0 && days <= 14 && (!next || days < next.days)) next = { days: days, e: e };
        });
        if (next) {
          study = true;
          if ([0, 1, 3, 7].indexOf(next.days) >= 0) reason = true;
          said.push({ rank: next.days < 2 ? 0 : 2, text: ((next.e.subject || '') + ' ' + (next.e.name || 'exam')).trim() + (next.days === 0 ? ' is today' : next.days === 1 ? ' is tomorrow' : ' in ' + next.days + ' days') });
        }
      }

      if (day < RECUR_DAYS) {
        if (p.digest) {
          var open = todos.filter(function (t) { return t && !t.ritual && !t.completed && !t.archived && t.dueDate; });
          var due = open.filter(function (t) { return t.dueDate === dk; }), late = open.filter(function (t) { return !t.notDone && t.dueDate < dk; });
          due.sort(function (a, b) { var r = { High: 0, Medium: 1, Low: 2 }; return (r[a.priority] != null ? r[a.priority] : 1) - (r[b.priority] != null ? r[b.priority] : 1); });
          if (due.length) { reason = study = true; said.push({ rank: 1, text: due.length === 1 ? due[0].task + ' is due today' : due.length + ' things due, ' + due[0].task + ' first' }); }
          // Old tasks alone are worth a message today and tomorrow only.
          if (late.length) { study = true; if (day < 2) reason = true; said.push({ rank: 4, text: late.length === 1 ? late[0].task + ' is still open' : late.length + ' older ones still open' }); }
          var cards = 0;
          Object.keys(srs).forEach(function (s) { Object.keys(srs[s] || {}).forEach(function (id) { var c = srs[s][id]; if (c && c.due && !c.suspended && new Date(c.due) <= when) cards++; }); });
          if (cards) { reason = study = true; said.push({ rank: 5, text: cards + (cards === 1 ? ' card' : ' cards') + ' to review' }); }
          var loose = ((LS('phub_schedule', {}) || {})[dk] || []).filter(function (e) { return e && !e.win; }).length;
          if (loose) { reason = true; said.push({ rank: 7, text: loose + ' planned for your break' }); }
        }
        if (p.budget) ((LS('budget_v1', {}) || {}).plans || []).forEach(function (pl) {
          if (!pl.done && pl.date === dk) { reason = true; said.push({ rank: 3, text: pl.name + ' ' + rupees(pl.amt) + ' is planned today', money: true }); }
        });
        // Low attendance joins any message, and speaks alone on Mondays.
        if (low) {
          study = true; if (when.getDay() === 1) reason = true;
          said.push({ rank: 3, text: low.worst.name + ' attendance is ' + Math.floor(low.worst.pct) + '%' + (low.more ? ' (+' + low.more + ' more low)' : '') + ', so don’t skip today' });
        }
        windowsOf(dk, p).forEach(function (g) {
          if (Math.abs(g.w.from - p.digestHour * 60) > 30) return;
          reason = true; taken[dk + g.w.id] = true;
          said.push({ rank: 6, text: 'This morning: ' + names(g.items) });
        });
      }
      if (!reason) continue;
      said.sort(function (a, b) { return a.rank - b.rank; });
      var rest = said.slice(1, 4).map(function (x) { return first(x.text) + '.'; }).join(' ');
      rows.push({ key: 'morning:' + dk, send_at: when.toISOString(), title: first(said[0].text), body: rest || 'That’s the only thing this morning.',
                  url: study ? './Study-Schedule-Pro.html' : said.every(function (x) { return x.money; }) ? './Shopping-List.html' : './index.html', tag: 'morning' });
    }
  }

  /** The evening message. Zen and money share it when they share an hour. */
  function planEvening(rows, p, taken) {
    var zen = LS('zen_garden_data', { days: {} }) || {}, marked = zen.days || {}, b = LS('budget_v1', null), today = localDate();
    var spent = b ? (b.expenses || []).filter(function (e) { return e.date === today; }).reduce(function (s, e) { return s + (+e.amt || 0); }, 0) : 0;
    for (var day = 0; day < RECUR_DAYS; day++) {
      var hours = {}, dk = localDate(dayAt(day));
      function put(hour, x) { (hours[hour] = hours[hour] || []).push(x); }
      if (p.budget && b && b.months) put(p.budgetHour, spent && day === 0
        ? { say: 'log anything after the ' + rupees(spent) + ' you spent', title: rupees(spent) + ' logged today', body: 'Anything else to add?', url: './Shopping-List.html#log' }
        : { say: 'log what you spent', title: 'Spend anything today?', body: 'Log it now while you remember.', url: './Shopping-List.html#log' });
      if (p.zenStreak && !marked[dk] && !(zen.skipped || {})[dk]) {
        // The streak of a later evening depends on days that have not happened yet.
        var streak = 0, cur = dayAt(-1);
        if (day === 0) while (marked[localDate(cur)]) { streak++; cur.setDate(cur.getDate() - 1); }
        put(p.zenHour, streak ? { say: 'keep your ' + streak + '-day Zen streak', title: 'Keep your ' + streak + '-day Zen streak', body: 'Mark today before midnight.', url: './zen-garden-tracker.html' }
          : { say: 'mark today in Zen', title: 'How did today go?', body: 'Mark it in Zen before midnight.', url: './zen-garden-tracker.html' });
      }
      Object.keys(hours).forEach(function (hour) {
        var when = atHour(day, +hour), list = hours[hour];
        if (when <= new Date()) return;
        windowsOf(dk, p).forEach(function (g) {
          if (Math.abs(g.w.from - hour * 60) > 30) return;
          taken[dk + g.w.id] = true;
          list.push({ say: 'do ' + names(g.items), title: names(g.items), body: 'Before you sleep.', url: pageOf(g.apps) });
        });
        var one = list.length === 1 && list[0];
        rows.push({ key: 'evening:' + dk + ':' + hour, send_at: when.toISOString(), title: one ? one.title : (['', '', 'Two', 'Three', 'Four'][list.length] || 'A few') + ' quick things before bed',
                    body: one ? one.body : first(names(list.map(function (x) { return x.say; }))) + '.', url: one ? one.url : './index.html', tag: 'evening' });
      });
    }
  }

  /** One message as each part of the day opens, unless the morning or evening one already said it. */
  function planWindows(rows, p, taken) {
    for (var day = 0; day < RECUR_DAYS; day++) {
      var base = dayAt(day), dk = localDate(base);
      windowsOf(dk, p).forEach(function (g) {
        var when = new Date(base); when.setHours(Math.floor(g.w.from / 60), g.w.from % 60, 0, 0);
        if (taken[dk + g.w.id] || when <= new Date()) return;
        var many = g.items.length > 1, end = g.w.to != null ? 'Any time before ' + hm(g.w.to) + '.' : 'Time for it now.';
        rows.push({ key: 'window:' + dk + 'T' + g.w.id, send_at: when.toISOString(), title: many ? (g.w.name || hm(g.w.from)) + ': ' + g.items.length + ' things' : g.items[0],
                    body: many ? names(g.items, 4) + '. ' + end : end, url: pageOf(g.apps), tag: 'window-' + g.w.id });
      });
    }
  }

  /** Todos with an exact time. Those due at the same minute share one message. */
  function planTimes(rows, p) {
    if (!p.windows) return;
    var todos = (LS('todosState_v4', {}) || {}).todos || [];
    for (var day = 0; day < RECUR_DAYS; day++) {
      var base = dayAt(day), dk = localDate(base), at = {};
      todos.forEach(function (t) {
        if (!t || t.completed || t.archived || t.dueDate !== dk || !/^\d{1,2}:\d{2}$/.test(t.dueTime || '') || (t.notDone && t.notDoneDate === dk)) return;
        (at[t.dueTime] = at[t.dueTime] || []).push(t);
      });
      Object.keys(at).forEach(function (time) {
        var q = time.split(':'), when = new Date(base), list = at[time]; when.setHours(+q[0], +q[1], 0, 0);
        if (when <= new Date()) return;
        var subject = list[0].subject && list[0].subject !== 'Other' ? list[0].subject + ', ' : '';
        rows.push({ key: 'todo-time:' + dk + 'T' + time, send_at: when.toISOString(), title: list.length > 1 ? list.length + ' things due now' : (list[0].task || 'Task') + ' is due now',
                    body: list.length > 1 ? names(list.map(function (t) { return t.task || 'Task'; }), 4) : subject + hm(+q[0] * 60 + +q[1]), url: './Study-Schedule-Pro.html', tag: 'todo-time-' + time });
      });
    }
  }

  /** The month's money at 80% and when it runs out, once each per month. */
  function planBudget(rows, p) {
    var b = LS('budget_v1', null), ym = localDate().slice(0, 7), m = b && b.months && b.months[ym];
    if (!p.budget || !m || !m.income) return;
    var pct = m.savePct != null ? m.savePct : (b.savePct || 0);
    var extra = (b.incomes || []).filter(function (x) { return !x.toSavings && (x.date || '').slice(0, 7) === ym; })
      .reduce(function (s, x) { return s + x.amt; }, 0);
    var spendable = m.income - Math.round(m.income * pct / 100) + (m.topUp || 0) + extra;
    var used = (b.expenses || []).filter(function (e) { return (e.date || '').slice(0, 7) === ym; })
      .reduce(function (s, e) { return s + (+e.amt || 0); }, 0)
      + (b.owed || []).filter(function (o) { return !o.paid; }).reduce(function (s, o) { return s + o.amt; }, 0);
    if (spendable <= 0) return;
    // Skipped once the Budget app has already shown the same alert this month
    var seen = (b.alerted || {})[ym] || {}, soon = new Date(Date.now() + 60000).toISOString();
    if (used >= spendable && !seen.m100) {
      rows.push({ key: 'budget:100:' + ym, send_at: soon, title: 'This month’s money is used up', body: rupees(used) + ' of ' + rupees(spendable) + ' spent.', url: './Shopping-List.html', tag: 'budget-alert' });
    } else if (used >= spendable * 0.8 && used < spendable && !seen.m80) {
      rows.push({ key: 'budget:80:' + ym, send_at: soon, title: rupees(spendable - used) + ' left this month', body: 'You’ve used ' + Math.floor(used / spendable * 100) + '% of it.', url: './Shopping-List.html', tag: 'budget-alert' });
    }
  }

  /**
   * A reward, not a nag. The procrastination hub unlocks budget once you've
   * studied enough; telling you the moment it happens is the whole point.
   */
  function planGate(rows, p) {
    if (!p.gate) return;
    var CYCLE = 3.5 * 3600;                       // must match STUDY_SECS_CYCLE in Procrastination-Hub.html
    var data  = LS('todosState_v4', {}) || {};
    var ts    = data.todayStats || {};
    if (ts.date && ts.date !== new Date().toDateString()) return;
    var studied = parseFloat(ts.studied) || 0;
    var into    = studied % CYCLE;
    var left    = CYCLE - into;
    if (left <= 0 || left > 3600) return;         // only when it's genuinely close
    var when = new Date(Date.now() + left * 1000);
    rows.push({
      key: 'gate:' + localDate() + ':' + Math.floor(studied / CYCLE),
      send_at: when.toISOString(),
      title: 'Break unlocked',
      body: 'You studied for it. 1 more hour is yours.',
      url: './Procrastination-Hub.html',
      tag: 'gate'
    });
  }

  /**
   * Timers are the odd one out. iOS freezes a backgrounded web app, so an
   * in-page countdown can never fire once you leave — the push has to be
   * booked with the server the moment the timer starts.
   */
  function planTimer(rows, p) {
    if (!p.timers) return;
    var t = LS('activeTimer', null);
    if (!t || t.isPaused || !t.startTimestamp) return;
    var targetMins = parseFloat(t.targetMinutes || t.durationMinutes || 0);
    if (!targetMins) return;

    var endsAt  = t.startTimestamp + targetMins * 60000;
    var now     = Date.now();

    if (endsAt > now) {
      rows.push({
        key: 'timer:end', send_at: new Date(endsAt).toISOString(),
        title: Math.round(targetMins) + ' min done', body: 'Take a break.',
        url: './Study-Schedule-Pro.html', tag: 'timer'
      });
    }
  }

  function build(p) {
    var rows = [], taken = {};
    planMorning(rows, p, taken);
    planEvening(rows, p, taken);
    planWindows(rows, p, taken);
    planTimes(rows, p);
    planGate(rows, p);
    planTimer(rows, p);
    planBudget(rows, p);
    return rows;
  }

  /* ── build the plan and hand it to the server ─────────────────────────── */
  var planning = false;
  async function plan() {
    var p = prefs();
    if (!p.enabled) return;
    var c = client(), uid = userId();
    if (!c || !uid) return;
    if (planning) return;
    planning = true;

    try {
      var rows = build(p);

      // Clear anything still pending that this plan no longer wants — a todo
      // you finished shouldn't still produce a reminder tonight.
      var keep = rows.map(function (r) { return r.key; });
      var del = c.from('scheduled_pushes').delete().eq('user_id', uid).is('sent_at', null);
      if (keep.length) del = del.not('key', 'in', '(' + keep.map(function (k) { return '"' + k + '"'; }).join(',') + ')');
      await del;

      if (rows.length) {
        var payload = rows.map(function (r) { return Object.assign({ user_id: uid }, r); });
        var res = await c.from('scheduled_pushes').upsert(payload, { onConflict: 'user_id,key' });
        if (res.error) throw res.error;
      }
      log('planned', rows.length, 'notification(s)');
      return rows;
    } catch (e) {
      if (/does not exist|schema cache|relation/i.test((e && e.message) || '')) {
        warn('planning skipped — push tables not created yet (run supabase-push-schema.sql)');
      } else {
        warn('planning failed', e);
      }
    } finally {
      planning = false;
    }
  }

  /* ══════════════════════════════════════════════════════════════════
     WIRING
  ══════════════════════════════════════════════════════════════════ */
  // Re-plan when synced data changes, so a todo ticked off on the laptop stops
  // the phone reminding you about it. Debounced — data can change in bursts.
  var replanTimer = null;
  function schedulePlan() {
    if (replanTimer) clearTimeout(replanTimer);
    replanTimer = setTimeout(function () { replanTimer = null; plan(); }, 4000);
  }
  window.addEventListener('trackers-sync', function (e) {
    var t = e.detail && e.detail.type;
    if (t === 'push' || t === 'remote' || t === 'pull') schedulePlan();
  });

  navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', function (e) {
    if (e.data && e.data.type === 'resubscribe') enable().catch(function () {});
  });

  // First plan once sync is actually connected — through the same debounce as
  // the sync events, so startup's first pull and this coalesce into ONE plan
  // (it used to run twice), a few seconds in, after the page has settled.
  var waited = 0;
  var boot = setInterval(function () {
    waited += 1000;
    if (userId() && prefs().enabled) { clearInterval(boot); schedulePlan(); }
    else if (waited > 30000) clearInterval(boot);
  }, 1000);

  /**
   * Probes each part of the setup so the sheet can show a checklist instead of
   * making you infer the problem from whichever error surfaced first.
   */
  async function diagnose() {
    var out = {
      tables: 'unknown', functionDeployed: 'unknown',
      subscribed: false, permission: api.permission(),
      standalone: isStandalone(), synced: !!userId(), vapid: !!VAPID
    };

    var reg = navigator.serviceWorker ? await navigator.serviceWorker.getRegistration() : null;
    out.serviceWorker = !!reg;
    var sub = reg ? await reg.pushManager.getSubscription() : null;
    out.subscribed = !!sub;

    var c = client();
    if (c && userId()) {
      var r = await c.from('push_subscriptions').select('endpoint').limit(1);
      out.tables = r.error
        ? (/does not exist|schema cache|relation/i.test(r.error.message || '') ? 'missing' : 'error')
        : 'ok';
      if (out.tables === 'ok') {
        var mine = await c.from('push_subscriptions').select('endpoint')
                          .eq('user_id', userId());
        out.devicesRegistered = (mine.data || []).length;
      }
    }

    try {
      var sess = c ? await c.auth.getSession() : null;
      var tok = sess && sess.data.session && sess.data.session.access_token;
      if (tok) {
        var res = await fetch((CFG.supabaseUrl || '').replace(/\/+$/, '') + '/functions/v1/push-dispatch', {
          method: 'POST',
          headers: { 'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json' },
          body: '{}'                       // empty body = dispatch, sends nothing if nothing is due
        });
        out.functionDeployed = res.status === 404 ? 'missing' : (res.ok ? 'ok' : 'error ' + res.status);
      }
    } catch (e) { out.functionDeployed = 'unreachable'; }

    return out;
  }

  var api = {
    enable: enable, disable: disable, test: test, plan: plan, diagnose: diagnose,
    // The messages these settings would book, without sending any.
    preview: function (p) { return build(Object.assign(prefs(), p)); },
    prefs: prefs, setPrefs: function (p) { setPrefs(p); schedulePlan(); },
    isStandalone: isStandalone, isIOS: isIOS,
    permission: function () { return (typeof Notification !== 'undefined') ? Notification.permission : 'unsupported'; },
    status: async function () {
      var reg = navigator.serviceWorker ? await navigator.serviceWorker.getRegistration() : null;
      var sub = reg ? await reg.pushManager.getSubscription() : null;
      return {
        enabled: prefs().enabled,
        permission: api.permission(),
        subscribed: !!sub,
        standalone: isStandalone(),
        ios: isIOS(),
        syncedAccount: !!userId(),
        vapidConfigured: !!VAPID
      };
    }
  };
  window.__TRACKERS_PUSH__ = api;
  window.TrackersPush = api;

  /* ══════════════════════════════════════════════════════════════════
     UI · a bell beside the sync dot, and a settings sheet
     Permission must be requested from a real user gesture, so there has
     to be something to tap — this is it.
  ══════════════════════════════════════════════════════════════════ */
  var CSS = '\
.tpush-bell{position:fixed;left:8px;z-index:2147483000;width:9px;height:9px;padding:6px;\
border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;\
background:rgba(6,8,15,.72);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);\
box-shadow:0 0 0 1px rgba(255,255,255,.07),0 2px 10px rgba(0,0,0,.45);\
bottom:calc(112px + env(safe-area-inset-bottom,0px));font-size:10px;line-height:1;\
-webkit-tap-highlight-color:transparent;user-select:none;opacity:.75;transition:opacity .2s}\
.tpush-bell:hover{opacity:1}\
.tpush-navbell{display:flex;align-items:center;justify-content:center}\
.tpush-hubbell{display:inline-flex;align-items:center;justify-content:center;\
margin-left:4px;cursor:pointer;font-size:11px;opacity:.55;padding:3px;order:2;\
transition:opacity .2s,transform .2s}\
.tpush-hubbell:hover{opacity:1;transform:scale(1.15)}\
@media(min-width:769px){.tpush-bell{bottom:46px;left:14px}}\
.tpush-sheet{position:fixed;inset:0;z-index:2147483646;background:rgba(6,8,15,.86);\
-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);display:flex;align-items:center;\
justify-content:center;padding:20px;font-family:"Space Grotesk","DM Sans",system-ui,sans-serif}\
.tpush-card{width:100%;max-width:420px;background:#12141c;border:1px solid rgba(255,255,255,.1);\
border-radius:18px;padding:22px;color:#e8eef8;max-height:86vh;overflow-y:auto}\
.tpush-h{font-size:16px;font-weight:600;margin:0 0 4px}\
.tpush-sub{font-size:12px;color:rgba(232,238,248,.55);line-height:1.6;margin-bottom:16px}\
.tpush-row{display:flex;align-items:center;justify-content:space-between;gap:12px;\
padding:10px 0;border-top:1px solid rgba(255,255,255,.06);font-size:13px}\
.tpush-row small{display:block;color:rgba(232,238,248,.4);font-size:11px;margin-top:2px}\
.tpush-sw{width:38px;height:22px;border-radius:100px;background:rgba(255,255,255,.12);\
position:relative;flex-shrink:0;cursor:pointer;transition:background .2s;border:none}\
.tpush-sw::after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;\
border-radius:50%;background:#fff;transition:transform .2s}\
.tpush-sw[data-on="1"]{background:#4ade80}\
.tpush-sw[data-on="1"]::after{transform:translateX(16px)}\
.tpush-btn{width:100%;padding:11px;border-radius:10px;border:1px solid rgba(255,255,255,.13);\
background:rgba(255,255,255,.05);color:#e8eef8;font-size:13px;font-weight:500;cursor:pointer;\
font-family:inherit;margin-top:8px}\
.tpush-btn.primary{background:#4f8ef7;border-color:#4f8ef7;color:#fff}\
.tpush-msg{font-size:12px;line-height:1.6;margin-top:12px;padding:10px;border-radius:9px;display:none}\
.tpush-msg.show{display:block}\
.tpush-msg.ok{background:rgba(74,222,128,.1);color:#4ade80}\
.tpush-msg.bad{background:rgba(255,107,138,.1);color:#ff6b8a}\
.tpush-num{width:52px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);\
border-radius:7px;color:#fff;padding:5px 7px;font-size:12px;font-family:inherit;text-align:center}';

  function style() {
    if (document.getElementById('tpush-style')) return;
    var el = document.createElement('style');
    el.id = 'tpush-style'; el.textContent = CSS;
    (document.head || document.documentElement).appendChild(el);
  }

  var TOGGLES = [
    ['digest',     'Morning digest',      'One message with what is due, late and ready to review'],
    ['attendance', 'Low attendance',      'Added to the morning message. Alone on Mondays only'],
    ['exams',      'Exam countdown',      'In the morning message 7, 3 and 1 days before, and on the day'],
    ['zenStreak',  'Zen streak',          'In the evening message if the day is unmarked'],
    ['gate',       'Break unlocked',      'When you earn procrastination budget'],
    ['timers',     'Timer alerts',        'When a timer ends'],
    ['rituals',    'Ritual reminders',    'As each Rituals window opens — skipped once ticked'],
    ['windows',    'Planned times',       'Todos and sessions you put in a window (as it opens) or at an exact time (when it is due)'],
    ['budget',     'Money check-in',      'In the evening message, plus alerts at 80% and 100% of the month']
  ];

  async function sheet() {
    style();
    var st = await api.status();
    var p  = prefs();
    var el = document.createElement('div');
    el.className = 'tpush-sheet';

    var blocked = '';
    if (st.ios && !st.standalone) {
      blocked = 'On iPhone, notifications only work once this site is on your Home Screen. Tap Share → <b>Add to Home Screen</b>, open it from there, then come back.';
    } else if (!st.vapidConfigured) {
      blocked = 'vapidPublicKey is missing from sync-config.js.';
    } else if (!st.syncedAccount) {
      blocked = 'Pair this device for sync first — notifications go to your synced account.';
    } else if (st.permission === 'denied') {
      blocked = 'Notifications are blocked for this site in your browser settings. You will need to allow them there first.';
    }

    el.innerHTML =
      '<div class="tpush-card">' +
        '<p class="tpush-h">Notifications</p>' +
        '<p class="tpush-sub">' +
          (blocked ? blocked
                   : 'Delivered even when the app is closed. Choose what is worth interrupting you for.') +
        '</p>' +
        (blocked ? '' :
          '<div class="tpush-row"><div><b>Enabled on this device</b>' +
          '<small>Each device is turned on separately</small></div>' +
          '<button class="tpush-sw" data-k="enabled" data-on="' + (p.enabled ? 1 : 0) + '"></button></div>' +
          TOGGLES.map(function (t) {
            return '<div class="tpush-row"><div>' + t[1] + '<small>' + t[2] + '</small></div>' +
                   '<button class="tpush-sw" data-k="' + t[0] + '" data-on="' + (p[t[0]] ? 1 : 0) + '"></button></div>';
          }).join('') +
          '<div class="tpush-row"><div>Times<small>Digest hour · zen hour · money check-in hour</small></div><div>' +
          '<input class="tpush-num" id="tpush-dh" type="number" min="0" max="23" value="' + p.digestHour + '"> ' +
          '<input class="tpush-num" id="tpush-zh" type="number" min="0" max="23" value="' + p.zenHour + '"> ' +
          '<input class="tpush-num" id="tpush-bh" type="number" min="0" max="23" value="' + p.budgetHour + '"></div></div>' +
          '<button class="tpush-btn primary" id="tpush-test">Send a test notification</button>' +
          '<button class="tpush-btn" id="tpush-check">Check setup</button>') +
        '<button class="tpush-btn" id="tpush-close">Close</button>' +
        '<div class="tpush-msg" id="tpush-msg"></div>' +
      '</div>';

    document.body.appendChild(el);
    var msg = el.querySelector('#tpush-msg');
    function say(kind, text) { msg.className = 'tpush-msg show ' + kind; msg.innerHTML = text; }

    el.addEventListener('click', function (e) { if (e.target === el) el.remove(); });
    el.querySelector('#tpush-close').onclick = function () { el.remove(); };

    el.querySelectorAll('.tpush-sw').forEach(function (sw) {
      sw.onclick = async function () {
        var k = sw.dataset.k, on = sw.dataset.on !== '1';
        if (k === 'enabled') {
          try {
            if (on) { say('ok', 'Asking for permission…'); await enable(); say('ok', 'Notifications are on.'); }
            else    { await disable(); say('ok', 'Notifications are off.'); }
          } catch (err) { say('bad', err.message); return; }
        } else {
          api.setPrefs(JSON.parse('{"' + k + '":' + on + '}'));
        }
        sw.dataset.on = on ? '1' : '0';
      };
    });

    var dh = el.querySelector('#tpush-dh'), zh = el.querySelector('#tpush-zh');
    if (dh) dh.onchange = function () { api.setPrefs({ digestHour: Math.max(0, Math.min(23, +dh.value || 8)) }); };
    if (zh) zh.onchange = function () { api.setPrefs({ zenHour:    Math.max(0, Math.min(23, +zh.value || 21)) }); };
    var bh = el.querySelector('#tpush-bh');
    if (bh) bh.onchange = function () { api.setPrefs({ budgetHour: Math.max(0, Math.min(23, +bh.value || 21)) }); };

    var cb = el.querySelector('#tpush-check');
    if (cb) cb.onclick = async function () {
      cb.disabled = true; say('ok', 'Checking…');
      try {
        var d = await diagnose();
        var mark = function (ok) { return ok ? '✅' : '❌'; };
        // Both of these can only be checked once signed in (diagnose() needs an
        // authenticated client to reach them) — showing them as failures on top
        // of "Signed in to sync" made a single logged-out device look like it
        // had three separate broken things, when there's really just one.
        var needsSync = function (label) { return '⏳ ' + label + ' — checked once you\'re signed in to sync'; };
        var lines = [
          mark(d.vapid)                     + ' VAPID key in sync-config.js',
          mark(d.synced)                    + ' Signed in to sync',
          mark(d.standalone)                + ' Opened from Home Screen',
          mark(d.permission === 'granted')  + ' Notification permission (' + d.permission + ')',
          mark(d.serviceWorker)             + ' Service worker',
          !d.synced ? needsSync('Database tables')
            : mark(d.tables === 'ok')           + ' Database tables' + (d.tables === 'missing' ? ' — run supabase-push-schema.sql (step 1)' : ''),
          !d.synced ? needsSync('push-dispatch function')
            : mark(d.functionDeployed === 'ok') + ' push-dispatch function' + (d.functionDeployed === 'missing' ? ' — deploy it (step 3)' : ''),
          mark(d.subscribed)                + ' This device subscribed' +
            (d.devicesRegistered != null ? ' (' + d.devicesRegistered + ' on account)' : '')
        ];
        var bad = lines.filter(function (l) { return l.indexOf('❌') === 0; });
        say(bad.length ? 'bad' : 'ok', lines.join('<br>'));
      } catch (err) { say('bad', err.message); }
      cb.disabled = false;
    };

    var tb = el.querySelector('#tpush-test');
    if (tb) tb.onclick = async function () {
      tb.disabled = true; say('ok', 'Sending…');
      try { var r = await test(); say('ok', 'Sent to ' + r.sent + ' device' + (r.sent === 1 ? '' : 's') + '. It should appear in a second.'); }
      catch (err) { say('bad', err.message); }
      tb.disabled = false;
    };
  }

  /** Same hosts the sync dot uses: nav pill on Study/Proc, footer on the Hub. */
  function findNav() {
    return document.getElementById('v8Nav')
        || document.getElementById('bottom-nav')
        || document.querySelector('.hub-footer')
        || null;
  }

  var bell = null;
  /** The bell's name says whether the browser lets alerts through. */
  function nameBell() {
    var state = !('Notification' in window) ? 'not supported here'
      : ({ granted: 'allowed', denied: 'blocked' })[Notification.permission] || 'not set up';
    var name = 'Notification settings, ' + state;
    if (bell && bell.getAttribute('aria-label') !== name) { bell.setAttribute('aria-label', name); bell.title = name; }
  }
  function mountBell() {
    if (CFG.hideIndicator || !document.body) return;
    style();

    // Page supplies its own button (Zen) — nothing to add.
    if (document.querySelector('[data-tpush-baked]')) {
      if (bell) { try { bell.remove(); } catch (_) {} bell = null; }
      return;
    }

    var nav = findNav();

    if (nav) {
      // Already sitting in the current nav — nothing to do.
      // The study app moves the bell beside its nav, so any place on the page counts.
      if (bell && bell.classList.contains('tpush-navbell') && bell.isConnected) { nameBell(); return; }
      if (bell) { try { bell.remove(); } catch (_) {} }

      if (nav.classList && nav.classList.contains('hub-footer')) {
        bell = document.createElement('span');
        bell.className = 'tpush-hubbell';
        bell.textContent = '🔔';
        bell.title = 'Notification settings';
      } else if (nav.id === 'v8Nav') {
        bell = document.createElement('button');
        bell.type = 'button';
        bell.className = 'v8-nav-item tpush-navbell';
        bell.innerHTML = '<span class="v8-nav-icon">🔔</span>';
      } else {
        bell = document.createElement('div');
        bell.className = 'bn-item tpush-navbell';
        bell.innerHTML = '<div class="bn-tip">Alerts</div><div class="bn-icon-wrap">🔔</div>';
      }
      bell.setAttribute('role', 'button');
      bell.setAttribute('aria-haspopup', 'dialog');
      nameBell();
      bell.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); sheet(); });
      nav.appendChild(bell);
      return;
    }

    // No bottom pill here — keep the floating bell.
    if (bell && bell.classList.contains('tpush-bell')) { nameBell(); return; }
    if (bell) { try { bell.remove(); } catch (_) {} }
    bell = document.createElement('div');
    bell.className = 'tpush-bell';
    bell.textContent = '🔔';
    bell.title = 'Notification settings';
    bell.setAttribute('role', 'button');
    bell.setAttribute('aria-haspopup', 'dialog');
    nameBell();
    bell.onclick = sheet;
    document.body.appendChild(bell);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountBell);
  else mountBell();
  // The host navs are rebuilt on navigation, dropping our item with them.
  setInterval(mountBell, 1500);

  api.openSettings = sheet;
  log('ready');
})();
