/**
 * sync-engine.js · TRACKERS HUB — Cross-Device Sync Layer
 * ============================================================================
 * Makes every tracker app sync across every device, in real time, WITHOUT
 * touching a single one of the ~223 existing `localStorage` call sites.
 *
 * HOW IT WORKS
 * ------------
 * localStorage stays the local source of truth. Every app keeps reading and
 * writing it synchronously exactly as before — nothing about their logic
 * changes. This layer patches `Storage.prototype.setItem/removeItem/clear`
 * so that after each native write completes, the key is queued for upload.
 * Remote changes arrive over a Supabase realtime websocket, get written into
 * localStorage through the *native* (unpatched) setter, and then trigger the
 * host app's own re-render function.
 *
 * Two devices can edit the same data at once. Each device remembers the copy
 * it last shared, so it knows what changed on each side, and lists are merged
 * item by item. Only keys that changed are downloaded.
 *
 * That means:
 *   • Reads stay synchronous and native — zero behaviour change, zero risk.
 *   • Offline still works. Everything queues and flushes on reconnect.
 *   • If Supabase is unreachable or unconfigured, the apps behave EXACTLY
 *     as they did before this file existed. Sync is strictly additive.
 *
 * LOAD ORDER: must be in <head>, before the app's own inline <script>, so the
 * write interception is installed before any app code runs.
 *
 * See SYNC-SETUP.md for the one-time Supabase setup.
 */
(function () {
  'use strict';

  if (window.__TRACKERS_SYNC__) return;             // never double-install

  /* ══════════════════════════════════════════════════════════════════
     0 · CAPTURE NATIVE STORAGE METHODS
     Done first, before anything can patch or shadow them.
  ══════════════════════════════════════════════════════════════════ */
  var SP           = Storage.prototype;
  var nativeSet    = SP.setItem;
  var nativeGet    = SP.getItem;
  var nativeRemove = SP.removeItem;
  var nativeClear  = SP.clear;
  var nativeKey    = SP.key;

  function rawGet(k)    { try { return nativeGet.call(localStorage, k); }     catch (_) { return null; } }
  function rawSet(k, v) { try { nativeSet.call(localStorage, k, v); return true; } catch (_) { return false; } }
  function rawDel(k)    { try { nativeRemove.call(localStorage, k); }         catch (_) {} }
  function rawKeys() {
    var out = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = nativeKey.call(localStorage, i);
        if (k !== null) out.push(k);
      }
    } catch (_) {}
    return out;
  }

  /* ══════════════════════════════════════════════════════════════════
     1 · CONFIG
  ══════════════════════════════════════════════════════════════════ */
  var CFG = window.TRACKERS_SYNC_CONFIG || {};
  var SUPABASE_URL = (CFG.supabaseUrl || '').replace(/\/+$/, '');
  var SUPABASE_KEY = CFG.supabaseAnonKey || '';
  var TABLE        = CFG.table || 'sync_kv';
  var DEBOUNCE_MS  = CFG.debounceMs != null ? CFG.debounceMs : 600;
  var SDK_URL      = CFG.sdkUrl || 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
  var DEBUG        = !!CFG.debug;

  // Internal keys — these live only on this device and are NEVER synced.
  var CRED_KEY   = '__sync_cred_v1';    // the pairing code for this device
  var META_KEY   = '__sync_meta_v1';    // per-key last-known-remote timestamps
  var DEVICE_KEY = '__sync_device_v1';  // this device's random id
  var PAIRED_KEY = '__sync_paired_v1';  // when this device last paired (ms)
  var CTL_LOGOUT = '__sync_ctl_logout'; // server row: "log out every device except mine"

  /**
   * Keys that stay device-local by design.
   *
   * Everything else — all tracker DATA — syncs. These are excluded because
   * they describe *this screen*, not your data: syncing a phone's font size
   * or collapsed-panel state onto a desktop makes both worse, and the search
   * index (`hub-idx-*`) is rebuilt locally on every visit anyway.
   *
   * Edit this list freely; it is the single place that governs what is local.
   */
  var LOCAL_ONLY_EXACT = [
    CRED_KEY, META_KEY, DEVICE_KEY, PAIRED_KEY,
    'theme',                   // light/dark, per device
    'fontSize',                // per device
    'viewMode',                // per device
    'hapticsEnabled',          // phone-only concept
    'accessibilitySettings_v5',// per device
    'collapsedSections_v5',    // per-screen UI state
    'sectionLayout_v1',        // per-screen UI state
    'v8_nav_prefs',            // per-screen nav layout
    'v8_last_tab',             // "where I was" — per device
    'v8_last_sub_plan', 'v8_last_sub_review', 'v8_last_sub_more', 'v8_last_sub_',
    'phub_last_location',      // "where I was" — per device
    'phub_kb_hint_shown',      // one-time UI hint, per device
    'exam_view_v1',            // Exams list layout (sort + strips/boxes) — a phone and a laptop can differ
    'todo_kind_v1'             // which todo tab (Study / Other / All) this device is on
  ];
  var LOCAL_ONLY_PREFIX = ['hub-idx-', '__sync_'];

  if (Array.isArray(CFG.localOnlyKeys))    LOCAL_ONLY_EXACT  = LOCAL_ONLY_EXACT.concat(CFG.localOnlyKeys);
  if (Array.isArray(CFG.localOnlyPrefixes)) LOCAL_ONLY_PREFIX = LOCAL_ONLY_PREFIX.concat(CFG.localOnlyPrefixes);

  function isSyncable(k) {
    if (typeof k !== 'string' || !k) return false;
    if (LOCAL_ONLY_EXACT.indexOf(k) !== -1) return false;
    for (var i = 0; i < LOCAL_ONLY_PREFIX.length; i++) {
      if (k.indexOf(LOCAL_ONLY_PREFIX[i]) === 0) return false;
    }
    return true;
  }

  function log() {
    if (!DEBUG) return;
    var a = ['%c[sync]', 'color:#4ade80;font-weight:600'];
    console.log.apply(console, a.concat([].slice.call(arguments)));
  }
  function warn() {
    var a = ['%c[sync]', 'color:#f5b800;font-weight:600'];
    console.warn.apply(console, a.concat([].slice.call(arguments)));
  }

  /* ══════════════════════════════════════════════════════════════════
     2 · STATE
  ══════════════════════════════════════════════════════════════════ */
  var state = {
    status: 'init',   // init|unconfigured|unpaired|connecting|online|offline|error
    detail: '',
    client: null,
    userId: null,
    channel: null,
    dirty: Object.create(null),   // key -> true, awaiting upload
    pendingKeys: Object.create(null), // key -> true, changed remotely, not yet re-rendered
    applying: false,              // true while writing remote data locally
    pushTimer: null,
    lastPushAt: 0,
    lastPullAt: 0,
    booted: false,
    queueCount: 0,
    bootOnly: Object.create(null),    // key -> true, dirty only from the app's own startup saves
    bootCreated: Object.create(null), // key -> true, didn't exist until the app created it on startup
    replaced: Object.create(null),    // key -> { old, at, seen }: the copy the last remote update overwrote
    full: false,                      // the browser had no room for a newer copy
    resolve: resolve,                 // the merge rules, for the checks
    reconciled: false                 // no uploads until the first compare with the server is done
  };

  /* Who wrote it — the user, or the app on its own?
     Apps re-save their state as they open, before sync has connected, from
     whatever copy this device last had (and create starter data on a fresh
     device). Counting that as a fresh edit let "unsent local edits win"
     upload a stale copy over newer data from another device: a todo added on
     the laptop vanished when the phone opened; removed content came back.
     A write with no tap/click/keypress before it can't be the user's edit. */
  var lastInputAt = 0;
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (t) {
    window.addEventListener(t, function () { lastInputAt = Date.now(); }, true);
  });

  var deviceId = rawGet(DEVICE_KEY);
  if (!deviceId) {
    deviceId = 'dev_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    rawSet(DEVICE_KEY, deviceId);
  }

  function loadMeta() {
    try { return JSON.parse(rawGet(META_KEY) || '{}') || {}; } catch (_) { return {}; }
  }
  function saveMeta(m) {
    try { rawSet(META_KEY, JSON.stringify(m)); } catch (_) {}
  }
  var meta = loadMeta();   // { key: remoteUpdatedAtMs }

  /* ══════════════════════════════════════════════════════════════════
     3 · WRITE INTERCEPTION  ← installed synchronously, right now
     The native write always runs first and its result is preserved, so app
     behaviour (including quota errors) is bit-for-bit unchanged.
  ══════════════════════════════════════════════════════════════════ */
  SP.setItem = function (k, v) {
    var watch = this === window.localStorage && !state.applying && isSyncable(k);
    var prev = watch ? rawGet(k) : null;
    // A save that leaves the value exactly as it was is not an edit.
    var same = watch && prev === String(v);
    // An app that kept an old copy in memory writing it straight back over an
    // update that just arrived — with no input from you since — is not an
    // edit either. Keep the update and have the page reload it instead.
    var rep = watch && !same && state.replaced[k];
    // A page that keeps its data in memory has not loaded the last update yet.
    // Its save is merged with that update.
    if (rep && !rep.seen && MERGED[k] && prev !== null && typeof window.TRACKERS_SYNC_RERENDER === 'function') {
      var both = resolve(k, rep.old, String(v), prev, 'local', true);
      if (both !== prev) { nativeSet.call(this, k, both); markDirty(k); }
      rep.old = String(v);
      state.pendingKeys[k] = true;
      scheduleRerender();
      return;
    }
    if (rep && String(v) === rep.old && lastInputAt < rep.at) {
      warn('blocked stale write-back of', k);
      state.pendingKeys[k] = true;
      scheduleRerender();
      return;
    }
    var r = nativeSet.apply(this, arguments);
    if (watch && !same) { delete state.replaced[k]; markDirty(k, prev === null); }
    return r;
  };
  // app.html keeps several apps open. A change made in one of them reaches the
  // others here, and they redraw as they do for a change from another device.
  if (window.parent !== window && /^hub-app/.test(window.name)) {
    window.addEventListener('storage', function (e) {
      if (!e.isTrusted || !e.key || e.storageArea !== window.localStorage || !isSyncable(e.key)) return;
      var rep = state.replaced[e.key];
      if (e.oldValue !== null) state.replaced[e.key] = { old: rep && !rep.seen ? rep.old : e.oldValue, at: Date.now() };
      state.pendingKeys[e.key] = true;
      scheduleRerender();
      // The app that made the change may close before it is sent. An upload
      // that is no longer needed is skipped.
      setTimeout(function () {
        if (!state.reconciled) return;
        state.dirty[e.key] = true;
        schedulePush();
      }, 4000);
    });
  }
  SP.removeItem = function (k) {
    var watch = this === window.localStorage && !state.applying && isSyncable(k);
    var existed = watch && rawGet(k) !== null;
    var r = nativeRemove.apply(this, arguments);
    if (watch && existed) markDirty(k);
    return r;
  };
  SP.clear = function () {
    var before = (this === window.localStorage && !state.applying) ? rawKeys() : null;
    var r = nativeClear.apply(this, arguments);
    if (before) before.forEach(function (k) { if (isSyncable(k)) markDirty(k); });
    return r;
  };

  function markDirty(k, created) {
    if (!state.reconciled && !lastInputAt) {
      // The app saving on its own before the first sync: provisional.
      if (!state.dirty[k]) {
        state.bootOnly[k] = true;
        if (created) state.bootCreated[k] = true;
      }
    } else {
      delete state.bootOnly[k]; delete state.bootCreated[k];
    }
    state.dirty[k] = true;
    state.queueCount = Object.keys(state.dirty).length;
    emit('change');
    schedulePush();
  }

  function schedulePush(wait) {
    if (state.pushTimer) clearTimeout(state.pushTimer);
    state.pushTimer = setTimeout(function () {
      state.pushTimer = null;
      push();
    }, Math.max(DEBOUNCE_MS, wait || 0));
  }

  /* ══════════════════════════════════════════════════════════════════
     4 · EVENTS + STATUS
  ══════════════════════════════════════════════════════════════════ */
  var listeners = [];
  function emit(type, payload) {
    listeners.forEach(function (fn) { try { fn(type, payload, api.status()); } catch (_) {} });
    try {
      window.dispatchEvent(new CustomEvent('trackers-sync', {
        detail: { type: type, payload: payload, status: api.status() }
      }));
    } catch (_) {}
  }
  function setStatus(s, detail) {
    state.status = s;
    state.detail = detail || '';
    log('status →', s, detail || '');
    emit('status');
  }

  /* ══════════════════════════════════════════════════════════════════
     5a · MERGING
     Three copies of a key meet here: `base` is what this device last shared
     with the server, `local` is what it has now, `remote` is the server's.
     A side that still equals the base has not changed, so the other side is
     taken. When both changed, record lists are merged item by item.
  ══════════════════════════════════════════════════════════════════ */

  // Keys that hold records. Every other key (timers, single values, unknown
  // shapes) is always taken whole from one side.
  var MERGED = {};
  ['study_subjects_v1', 'settings_v4', 'scheduleState_v4', 'study_schedule_dates_v1', 'study_term_v1',
   'attendanceState_v1', 'todosState_v4', 'exams_v1', 'marksState_v1', 'studypro_v7_srs', 'study_reviews_v1',
   'study_sessions_v1', 'study_links_v1', 'quickNotes_v1', 'studypro_v7_deadlines', 'distractions_v1',
   'dailyReviews_v1', 'study_week_reviews_v1', 'study_log_checks_v1', 'study_week_targets_v1',
   'customTemplates_v1', 'timerHistory_v1', 'lobdellSessions_v1', 'sessionRatings_v1', 'subjectColors_v1',
   'study_today_v1', 'study_task_prefs_v1', 'budget_v1', 'shopping_list_v1', 'rituals_v1',
   'zen_garden_data', 'zen_sleep_data', 'phub_library', 'phub_tasks', 'phub_log', 'phub_schedule',
   'phub_queued_eps', 'phub_budget', 'phub_settings'
  ].forEach(function (k) { MERGED[k] = true; });

  // Totals that grow on both devices. Each device's own share is added.
  var SUMS = {
    todosState_v4: ['accumulatedSeconds', 'studied', 'tasksDone'], distractions_v1: ['count'],
    phub_library: ['timerMinutes'], phub_tasks: ['timerMinutes'], phub_budget: ['usedMinutes'],
    budget_v1: ['saved', 'savedOut']
  };
  // Records about one day. The later day replaces the earlier one.
  var DAY_FIELD = { distractions_v1: 'date', study_today_v1: 'date', phub_budget: 'resetDate' };
  // One review sets all of these together, so they stay together.
  var REVIEW_FIELDS = ['s', 'd', 'ef', 'interval', 'reps', 'lapses', 'due', 'baseDue', 'lastAt'];
  var LATEST_FIELDS = ['lastActivityAt', 'updatedAt'];
  var ID_FIELDS = ['id', 'number', 'date', 'week', 'key'];

  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function num(x) { return Number(x) || 0; }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function same(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    var ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every(function (k) { return has(b, k) && same(a[k], b[k]); });
  }

  // `undefined` stands for "not there".
  function mergeValue(b, l, r, ctx, name) {
    if (same(l, r)) return l;
    if (b !== undefined) { if (same(b, l)) return r; if (same(b, r)) return l; }
    if (l === undefined) return r;        // an edit or a new item beats a removal
    if (r === undefined) return l;
    if (Array.isArray(l) && Array.isArray(r)) return mergeList(Array.isArray(b) ? b : undefined, l, r, ctx, name);
    if (isObj(l) && isObj(r)) return mergeObject(isObj(b) ? b : undefined, l, r, ctx, name);
    return ctx.prefer === 'remote' ? r : l;
  }

  function mergeObject(b, l, r, ctx, name) {
    var dayField = name === 'todayStats' ? 'date' : name === undefined && DAY_FIELD[ctx.key];
    if (dayField && l[dayField] !== r[dayField]) {
      return (Date.parse(l[dayField]) || 0) > (Date.parse(r[dayField]) || 0) ? l : r;
    }
    var out = {}, sums = SUMS[ctx.key] || [];
    Object.keys(l).concat(Object.keys(r).filter(function (k) { return !has(l, k); })).forEach(function (k) {
      var v;
      if (b && sums.indexOf(k) !== -1 && [b[k], l[k], r[k]].every(function (n) { return typeof n === 'number'; })) {
        // A page writing over an update may already hold that update's share.
        v = ctx.rewrite ? (l[k] === b[k] ? r[k] : r[k] === b[k] ? l[k] : Math.max(l[k], r[k]))
                        : Math.max(0, Math.round((l[k] + r[k] - b[k]) * 1e6) / 1e6);
      } else {
        v = mergeValue(b && has(b, k) ? b[k] : undefined, has(l, k) ? l[k] : undefined, has(r, k) ? r[k] : undefined, ctx, k);
      }
      if (v !== undefined) out[k] = v;
    });
    if (ctx.key === 'studypro_v7_srs' && (has(l, 'ef') || has(r, 'ef'))) {
      var latest = num(l.lastAt) > num(r.lastAt) ? l : r;
      REVIEW_FIELDS.forEach(function (f) { if (has(latest, f)) out[f] = latest[f]; else delete out[f]; });
    }
    LATEST_FIELDS.forEach(function (f) {
      if (typeof l[f] === 'string' && typeof r[f] === 'string') out[f] = l[f] > r[f] ? l[f] : r[f];
    });
    return out;
  }

  // Finds what tells the items of these lists apart.
  function keyOf(lists) {
    var all = [].concat.apply([], lists);
    if (all.every(isObj)) {
      for (var i = 0; i < ID_FIELDS.length; i++) {
        var f = ID_FIELDS[i];
        var unique = lists.every(function (list) {
          var seen = Object.create(null);
          return list.every(function (x) {
            var id = x[f];
            if (id == null || typeof id === 'object' || seen[id]) return false;
            return (seen[id] = true);
          });
        });
        if (unique) return (function (field) { return function (x) { return String(x[field]); }; })(f);
      }
    }
    return function (x) { return JSON.stringify(x); };
  }

  function mergeList(b, l, r, ctx, name) {
    // A short list of numbers is one setting, such as the steps of a timer.
    if (name !== 'watchedEpisodes' && l.concat(r).length && l.concat(r).every(function (x) { return typeof x === 'number'; })) {
      return ctx.prefer === 'remote' ? r : l;
    }
    var key = keyOf([b || [], l, r]);
    function index(list) {
      var map = new Map(), seen = Object.create(null);
      (list || []).forEach(function (x) {
        var k = key(x); seen[k] = (seen[k] || 0) + 1;
        map.set(seen[k] > 1 ? k + '#' + seen[k] : k, x);
      });
      return map;
    }
    var B = index(b), L = index(l), R = index(r);
    function order(m) { return Array.from(m.keys()); }
    // The side that moved its items sets the order. New items of the other
    // side go after the item they followed there.
    var moved = b && order(L).filter(function (k) { return B.has(k); }).join('\n') !== order(B).filter(function (k) { return L.has(k); }).join('\n');
    var lead = order(moved ? L : R), other = order(moved ? R : L), taken = new Set(lead);
    var follow = new Map(), prev = null;
    other.forEach(function (k) {
      if (!taken.has(k)) { if (!follow.has(prev)) follow.set(prev, []); follow.get(prev).push(k); }
      else prev = k;
    });
    var keys = (follow.get(null) || []).slice();
    lead.forEach(function (k) { keys.push(k); (follow.get(k) || []).forEach(function (n) { keys.push(n); }); });
    var out = [];
    keys.forEach(function (k) {
      var v = mergeValue(B.get(k), L.get(k), R.get(k), ctx, 'item');
      if (v !== undefined) out.push(v);
    });
    return out;
  }

  // Both devices can make the same record by themselves, each with its own id:
  // the next copy of a repeating task, or the charge of a subscription.
  // `mark` names such a record. Returns the ids to leave out.
  function twins(b, l, r, mark, pick) {
    var old = {}, mine = {}, gone = {};
    (b || []).forEach(function (x) { old[x.id] = true; });
    (l || []).forEach(function (x) { var m = !old[x.id] && mark(x); if (m) mine[m] = x; });
    (r || []).forEach(function (x) {
      var m = !old[x.id] && mark(x), y = m && mine[m];
      if (y && y.id !== x.id) { var drop = pick(y, x); if (drop) gone[drop.id] = true; }
    });
    return gone;
  }
  function without(list, gone) { return list.filter(function (x) { return !gone[x.id]; }); }
  function higherId(x, y) { return String(x.id) > String(y.id) ? x : y; }
  function byId(list, id) { return (list || []).filter(function (x) { return x && x.id === id; })[0]; }

  var AFTER = {
    todosState_v4: function (out, b, l, r, ctx) {
      if (!Array.isArray(out.todos)) return;
      out.todos = without(out.todos, twins(b.todos, l.todos, r.todos,
        function (t) { return t.previousRecurringId != null && String(t.previousRecurringId); },
        function (mine, theirs) {
          var drop = ctx.prefer === 'remote' ? mine : theirs, keep = drop === mine ? theirs : mine;
          return !drop.completed ? drop : !keep.completed ? keep : null;
        }));
    },

    // The counts follow from the marked classes, plus what was typed by hand.
    attendanceState_v1: function (out, b, l, r, ctx) {
      if (!Array.isArray(out.subjects)) return;
      var dropMine = ctx.prefer === 'remote';
      function slot(x, day) { return day && (x.blockId != null || x.slot != null) ? day + '|' + (x.blockId != null ? x.blockId : x.slot) : ''; }
      function drop(x, y) { return dropMine ? x : y; }
      // One mark can count for two classes, so rows of one slot are compared as a group.
      function doubled(B, L, R) {
        var old = {}, mine = {}, theirs = {}, gone = {};
        (B || []).forEach(function (h) { old[h.id] = true; });
        function group(list, into) { (list || []).forEach(function (h) { var s = !old[h.id] && slot(h, h.day); if (s) (into[s] = into[s] || []).push(h); }); }
        group(L, mine); group(R, theirs);
        Object.keys(mine).forEach(function (s) {
          if (!theirs[s]) return;
          var ids = {}; (dropMine ? theirs : mine)[s].forEach(function (h) { ids[h.id] = true; });
          drop(mine, theirs)[s].forEach(function (h) { if (!ids[h.id]) gone[h.id] = true; });
        });
        return gone;
      }
      function counts(c) {
        var old = c.currentPresent === undefined || c.currentTotal === undefined;
        return { currentPresent: num(old ? c.present : c.currentPresent), currentTotal: num(old ? c.total : c.currentTotal), futureTotal: old ? 0 : num(c.futureTotal) };
      }
      var weigh = {
        currentPresent: function (h) { return h.type === 'present' ? 1 : 0; },
        currentTotal: function (h) { return h.type === 'cancelled' ? 0 : 1; },
        futureTotal: function (h) { return h.fut ? -1 : 0; }
      };
      function marked(c, f) { return (c.history || []).reduce(function (n, h) { return n + weigh[f](h); }, 0); }

      out.subjects = out.subjects.map(function (c) {
        var B = byId(b.subjects, c.id), L = byId(l.subjects, c.id), R = byId(r.subjects, c.id);
        if (!L || !R || same(L, R)) return c;
        if (!B) return dropMine ? R : L;
        if (same(B, L) || same(B, R)) return c;
        c.history = without(c.history || [], doubled(B.history, L.history, R.history));
        Object.keys(weigh).forEach(function (f) {
          function typed(x) { return counts(x)[f] - marked(x, f); }
          c[f] = Math.max(0, mergeValue(typed(B), typed(L), typed(R), ctx) + marked(c, f));
        });
        c.currentTotal = Math.max(c.currentTotal, c.currentPresent);
        c.present = c.currentPresent;
        c.total = c.currentTotal + c.futureTotal;
        return c;
      });
      Object.keys(out.dayLog || {}).forEach(function (day) {
        function classes(s) { return ((s.dayLog || {})[day] || {}).classes; }
        var log = out.dayLog[day];
        if (!log || !Array.isArray(log.classes)) return;
        log.classes = without(log.classes, twins(classes(b), classes(l), classes(r),
          function (x) { var s = slot(x, day); return s && x.subjectId + '|' + s; }, drop));
      });
    },

    budget_v1: function (out, b, l, r, ctx) {
      if (Array.isArray(out.expenses)) {
        // Every device drops the same twin, so a bought item keeps its charge.
        out.expenses = without(out.expenses, twins(b.expenses, l.expenses, r.expenses,
          function (e) { return e.shopId ? 'shop|' + e.shopId : e.subId ? 'sub|' + e.subId + '|' + e.subYM : ''; }, higherId));
      }
      // Both devices can move the same month's leftover into a goal.
      if (ctx.rewrite) return;
      var before = b.rolled || {}, twice = 0;
      Object.keys(l.rolled || {}).forEach(function (ym) {
        if (!has(before, ym) && has(r.rolled || {}, ym)) twice += Math.min(num(l.rolled[ym]), num(r.rolled[ym]));
      });
      var g = twice && byId(out.goals, out.leftoverTo), was = g && byId(b.goals, g.id);
      if (was) {
        var a = byId(l.goals, g.id), z = byId(r.goals, g.id);
        if (a && z) g.saved = Math.max(num(was.saved), num(g.saved) - Math.min(twice, Math.max(0, a.saved - num(was.saved)), Math.max(0, z.saved - num(was.saved))));
      }
    },

    shopping_list_v1: function (out, b, l, r) {
      out.forEach(function (x) {
        var L = byId(l, x.id), R = byId(r, x.id), B = byId(b, x.id);
        if (L && R && L.expenseId && R.expenseId && !(B && B.expenseId)) x.expenseId = L.expenseId < R.expenseId ? L.expenseId : R.expenseId;
      });
    },

    zen_garden_data: function (out) {
      Object.keys(out.days || {}).forEach(function (d) { if (out.days[d] && out.skipped) delete out.skipped[d]; });
    }
  };
  AFTER.zen_sleep_data = AFTER.zen_garden_data;

  /** `base` is undefined when it is not known, and null when the key was absent. */
  function resolve(k, base, local, remote, prefer, rewrite) {
    if (local === remote) return local;
    if (base !== undefined) { if (local === base) return remote; if (remote === base) return local; }
    // Without a base, a missing value was never here rather than removed.
    else if (local === null) return remote;
    else if (remote === null) return local;
    var pick = prefer === 'remote' ? remote : local;
    if (!MERGED[k]) return pick;
    if (local === null) return remote;
    if (remote === null) return local;
    try {
      var l = JSON.parse(local), r = JSON.parse(remote), b = base == null ? undefined : JSON.parse(base);
      if (!l || !r || typeof l !== 'object' || typeof r !== 'object' || Array.isArray(l) !== Array.isArray(r)) return pick;
      if (b !== undefined && (!b || typeof b !== 'object' || Array.isArray(b) !== Array.isArray(l))) b = undefined;
      var ctx = { key: k, prefer: prefer, rewrite: !!rewrite };
      // Copies keep the three sides apart while the result is adjusted.
      var out = JSON.parse(JSON.stringify(mergeValue(b, l, r, ctx)));
      if (AFTER[k]) AFTER[k](out, b || (Array.isArray(l) ? [] : {}), l, r, ctx);
      return same(out, r) ? remote : same(out, l) ? local : JSON.stringify(out);
    } catch (e) {
      warn('merge failed for', k, e);
      return pick;
    }
  }

  /* ══════════════════════════════════════════════════════════════════
     5b · THE LAST SHARED COPY OF EACH KEY
     Kept in IndexedDB, because localStorage has no room for a second copy.
     Without IndexedDB the copies live as long as the page, and the next page
     downloads everything once.
  ══════════════════════════════════════════════════════════════════ */
  var CURSOR = '\u0000cursor';
  var bases = (function () {
    var memory = new Map(), opening = null;
    function open() {
      return opening || (opening = new Promise(function (done) {
        try {
          var req = indexedDB.open('trackers_sync_v1', 1);
          req.onupgradeneeded = function () { req.result.createObjectStore('base'); };
          req.onsuccess = function () { done(req.result); };
          req.onerror = req.onblocked = function () { done(null); };
        } catch (_) { done(null); }
      }));
    }
    async function run(mode, fn) {
      var db = await open();
      if (!db) return undefined;
      return new Promise(function (done, fail) {
        var tx = db.transaction('base', mode), req = fn(tx.objectStore('base'));
        tx.oncomplete = function () { done(req.result); };
        tx.onerror = tx.onabort = function () { fail(tx.error || new Error('storage failed')); };
      });
    }
    function id(k) { return state.userId + '|' + k; }
    return {
      get: async function (k) {
        if (memory.has(id(k))) return memory.get(id(k));
        try { return await run('readonly', function (s) { return s.get(id(k)); }); } catch (_) { return undefined; }
      },
      put: async function (k, rec) {
        try { if (await open()) { await run('readwrite', function (s) { return s.put(rec, id(k)); }); memory.delete(id(k)); return; } } catch (_) {}
        memory.set(id(k), rec);
        // An outdated copy is worse than none.
        try { await run('readwrite', function (s) { return s.delete(id(k)); }); } catch (_) {}
      },
      all: async function () {
        var out = new Map(), start = id('');
        try {
          var keys = await run('readonly', function (s) { return s.getAllKeys(); }) || [];
          var values = await run('readonly', function (s) { return s.getAll(); }) || [];
          keys.forEach(function (k, i) { if (k.indexOf(start) === 0) out.set(k.slice(start.length), values[i]); });
        } catch (_) {}
        memory.forEach(function (v, k) { if (k.indexOf(start) === 0) out.set(k.slice(start.length), v); });
        out.delete(CURSOR);
        return out;
      },
      remove: async function (k) { memory.delete(id(k)); try { await run('readwrite', function (s) { return s.delete(id(k)); }); } catch (_) {} },
      clear: async function () { memory.clear(); try { await run('readwrite', function (s) { return s.clear(); }); } catch (_) {} }
    };
  })();

  // Server times carry microseconds, and two edits can share a millisecond.
  function micro(t) {
    var f = (/\.(\d+)/.exec(t) || [])[1] || '';
    return Math.floor(Date.parse(t) / 1000) * 1e6 + Number((f + '000000').slice(0, 6));
  }

  // One tab of this browser syncs at a time.
  var chain = Promise.resolve();
  function locked(fn) {
    function run() { meta = loadMeta(); return fn(); }
    if (navigator.locks && window.isSecureContext && location.origin !== 'null') return navigator.locks.request('trackers-sync', run);
    var turn = chain.then(run);
    chain = turn.catch(function () {});
    return turn;
  }

  /* ══════════════════════════════════════════════════════════════════
     5c · WRITING REMOTE DATA
     Writes go through the NATIVE setter with `applying` set, so they are not
     mistaken for local edits and echoed straight back to the server.
  ══════════════════════════════════════════════════════════════════ */
  function writeLocal(k, next, cur) {
    var ok = true;
    state.applying = true;
    try {
      if (next === null) rawDel(k); else ok = rawSet(k, next);
    } finally {
      state.applying = false;
    }
    if (!ok) return false;
    // The page may still hold an even older copy from before the last update.
    var rep = state.replaced[k];
    if (cur !== null) state.replaced[k] = { old: rep && !rep.seen ? rep.old : cur, at: Date.now() };
    state.pendingKeys[k] = true;

    // Let same-page listeners react. Native `storage` events only fire in
    // OTHER tabs, so apps in THIS tab would otherwise never hear about it.
    try {
      window.dispatchEvent(new StorageEvent('storage', {
        key: k, newValue: next, oldValue: cur,
        storageArea: window.localStorage, url: location.href
      }));
    } catch (_) {}
    return true;
  }

  /* ══════════════════════════════════════════════════════════════════
     6 · RE-RENDER BRIDGE
     Each app is told to redraw itself using its own public entry points.
     Debounced, and deliberately conservative: we never reload the page out
     from under a running timer or an open modal.
  ══════════════════════════════════════════════════════════════════ */
  var rerenderTimer = null;
  function scheduleRerender() {
    if (rerenderTimer) clearTimeout(rerenderTimer);
    rerenderTimer = setTimeout(function () {
      rerenderTimer = null;
      doRerender();
    }, 180);
  }

  function busy() {
    // Don't redraw while the user is mid-interaction — it would steal focus,
    // close their dialog, or wipe half-typed text.
    if (document.querySelector('.day-popup-backdrop')) return true;
    if (window.__mediaTimerRunning) return true;
    var ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return true;
    if (ae && ae.isContentEditable) return true;
    return false;
  }

  function doRerender() {
    if (busy()) { scheduleRerender(); return; }   // try again shortly
    var changed = Object.keys(state.pendingKeys);
    state.pendingKeys = Object.create(null);
    changed.forEach(function (k) { if (state.replaced[k]) state.replaced[k].seen = true; });
    // Nothing actually arrived from another device — don't redraw. The first
    // sync after every page load used to redraw unconditionally, which in the
    // Procrastination Hub means re-navigating to the page you're already on.
    if (!changed.length) return;

    // An app that caches state in memory (rather than reading localStorage on
    // every render) has to re-hydrate before it redraws, and only it knows how.
    // It gets the list of keys that actually changed so it can reload just those.
    var custom = window.TRACKERS_SYNC_RERENDER;
    if (typeof custom === 'function') {
      try { custom(changed); emit('rerender', { keys: changed }); return; }
      catch (e) { warn('custom rerender failed', e); }
    }
    var ran = false;
    function tryCall(fn, args) {
      if (typeof window[fn] !== 'function') return;
      try { window[fn].apply(window, args || []); ran = true; } catch (e) { warn(fn + '() failed', e); }
    }

    // Zen Garden — single global render()
    tryCall('render');
    // Trackers Hub — recomputes every card from localStorage
    tryCall('syncHubData');
    // Study Schedule Pro
    tryCall('v8Render');
    tryCall('renderSchedule');
    tryCall('renderTodos');
    tryCall('v7Refresh');
    // Procrastination Hub — redraw the section the user is actually on
    if (typeof window.navigateTo === 'function' && window.__syncProcSection) {
      try { window.navigateTo(window.__syncProcSection(), window.__syncProcDetail && window.__syncProcDetail(), true); ran = true; }
      catch (e) { warn('proc rerender failed', e); }
    } else {
      tryCall('renderDashboard');
    }

    if (ran) emit('rerender');
    else log('no rerender hook found on this page');
  }

  /* ══════════════════════════════════════════════════════════════════
     7 · SUPABASE TRANSPORT
  ══════════════════════════════════════════════════════════════════ */

  /**
   * The pairing code IS the credential.
   *
   * It decodes to a real Supabase email+password, so the data sits behind
   * Row Level Security rather than behind a client-side check anyone could
   * bypass by opening devtools. One paste per device, real protection.
   */
  function decodeCode(code) {
    try {
      var json = atob(String(code).trim().replace(/\s+/g, ''));
      var o = JSON.parse(json);
      if (o && o.e && o.p) return { email: o.e, password: o.p };
    } catch (_) {}
    return null;
  }
  function encodeCode(email, password) {
    return btoa(JSON.stringify({ e: email, p: password }));
  }

  function getStoredCode() { return rawGet(CRED_KEY) || CFG.pairingCode || ''; }

  async function connect() {
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      setStatus('unconfigured', 'Set supabaseUrl + supabaseAnonKey in sync-config.js');
      return;
    }
    var code = getStoredCode();
    if (!code) { setStatus('unpaired', 'This device is not paired yet'); return; }
    var cred = decodeCode(code);
    if (!cred) { setStatus('error', 'Pairing code is malformed'); return; }

    setStatus('connecting');
    var createClient;
    try {
      var mod = await import(/* webpackIgnore: true */ SDK_URL);
      createClient = mod.createClient;
    } catch (e) {
      setStatus('offline', 'Could not load the Supabase library');
      warn('SDK load failed', e);
      retryLater();
      return;
    }

    try {
      state.client = createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, storageKey: 'sb-trackers-auth' }
      });

      // The client keeps its session in localStorage, so reuse it rather than
      // signing in from scratch on every open — that was a full extra round
      // trip before the first pull, felt most on a phone cold-starting the
      // installed app. getSession() refreshes an expired token by itself; the
      // password is only the fallback (first run, or a revoked session).
      var sess = null;
      if (!state.forcePassword) {
        try { sess = (await state.client.auth.getSession()).data.session; } catch (_) {}
        if (sess && !(sess.user && String(sess.user.email || '').toLowerCase() === String(cred.email).toLowerCase())) sess = null;
      }
      if (sess) {
        state.userId = sess.user.id;
        state.usedStoredSession = true;
        // supabase-js 2.45 only hands the user's token to realtime on SIGNED_IN
        // or TOKEN_REFRESHED — a resumed session is neither, and realtime would
        // stay on the anon key, where row-level security hides every change.
        try { state.client.realtime.setAuth(sess.access_token); } catch (_) {}
        log('resumed session', state.userId);
      } else {
        var res = await state.client.auth.signInWithPassword({
          email: cred.email, password: cred.password
        });
        if (res.error) throw res.error;
        state.userId = res.data.user.id;
        state.usedStoredSession = false;
        log('signed in', state.userId);
      }

      if (!rawGet(PAIRED_KEY)) markPaired();
      await initialSync();
      if (state.kicked) return;
      subscribeRealtime();
      setStatus('online');
      state.booted = true;
    } catch (e) {
      warn('connect failed', e);
      // A stored session that turned out bad (e.g. revoked) must not be
      // retried forever — fall back to a real sign-in next attempt.
      if (state.usedStoredSession) state.forcePassword = true;
      setStatus('offline', (e && e.message) || 'Connection failed');
      retryLater();
    }
  }

  var retryDelay = 4000;
  var retryTimer = null;
  function retryLater() {
    if (retryTimer) return;
    retryTimer = setTimeout(function () {
      retryTimer = null;
      retryDelay = Math.min(retryDelay * 1.6, 60000);
      connect();
    }, retryDelay);
  }

  /* ── Requests ────────────────────────────────────────────────────── */
  async function ask(query) {
    var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 25000);
    try {
      var r = await query.abortSignal(stop.signal);
      if (r.error) throw r.error;
      return r.data || [];
    } finally { clearTimeout(timer); }
  }
  async function askAll(build) {
    var out = [], size = 1000;
    for (;;) {
      var page = await ask(build().order('updated_at').range(out.length, out.length + size - 1));
      out = out.concat(page);
      if (page.length < size) return out;
    }
  }
  var COLUMNS = 'k,v,updated_at,device';
  async function fetchKeys(keys) {
    var out = [];
    for (var i = 0; i < keys.length; i += 40) {
      out = out.concat(await ask(state.client.from(TABLE).select(COLUMNS).in('k', keys.slice(i, i + 40))));
    }
    return out;
  }

  /* ── Taking in one server row ────────────────────────────────────── */
  // `mode` is 'take' (the server wins whole) or 'first' (first pairing).
  // Returns false when the browser had no room for the value.
  async function takeRow(row, mode) {
    var k = row.k;
    if (!isSyncable(k)) return true;
    var rec = await bases.get(k);
    if (rec && mode !== 'take' && micro(row.updated_at) <= micro(rec.u)) return true;

    // No waiting from here to the write, so no edit can slip in between.
    var remote = row.v == null ? null : String(row.v), local = rawGet(k), time = new Date(row.updated_at).getTime();
    var base = row.device === deviceId ? remote : rec ? rec.v : undefined;
    if (mode === 'take' || state.bootCreated[k]) base = local;
    else if (base === undefined && mode !== 'first' && meta[k] != null) {
      // Synced by an older version of this file, which kept only the time.
      if (time <= meta[k]) base = remote;
      else if (!state.dirty[k] || state.bootOnly[k]) base = local;
    }
    var next = resolve(k, base, local, remote, mode === 'first' || state.bootOnly[k] ? 'remote' : 'local');
    if (next !== local && !writeLocal(k, next, local)) return false;

    meta[k] = time;
    if (next === remote) { delete state.dirty[k]; delete state.bootOnly[k]; delete state.bootCreated[k]; }
    else state.dirty[k] = true;
    state.queueCount = Object.keys(state.dirty).length;
    await bases.put(k, { v: remote, u: row.updated_at });
    return true;
  }

  async function takeRows(rows, mode) {
    var room = true, n = 0;
    for (var i = 0; i < rows.length; i++) {
      var before = Object.keys(state.pendingKeys).length;
      if (!(await takeRow(rows[i], mode))) room = false;
      if (Object.keys(state.pendingKeys).length > before) n++;
    }
    saveMeta(meta);
    if (n) scheduleRerender();
    if (!room) { state.full = true; warn('no room in this browser for newer data'); }
    else state.full = false;
    return { room: room, count: n };
  }

  // Asks which keys changed since the last time, then downloads only those.
  async function pull(mode) {
    var cursor = mode ? undefined : await bases.get(CURSOR), rows, seen;
    if (!cursor) {
      rows = seen = await askAll(function () { return state.client.from(TABLE).select(COLUMNS); });
    } else {
      // A minute of overlap covers server writes that finished out of order.
      var since = new Date(cursor.at / 1000 - 60000).toISOString(), need = [];
      seen = await askAll(function () { return state.client.from(TABLE).select('k,updated_at').gte('updated_at', since); });
      for (var i = 0; i < seen.length; i++) {
        var rec = await bases.get(seen[i].k);
        if (seen[i].k === CTL_LOGOUT || (isSyncable(seen[i].k) && !(rec && micro(rec.u) >= micro(seen[i].updated_at)))) need.push(seen[i].k);
      }
      rows = need.length ? await fetchKeys(need) : [];
    }
    if (rows.some(checkKick)) return null;
    var done = await takeRows(rows, mode);
    if (done.room) {
      var at = seen.reduce(function (n, r) { return Math.max(n, micro(r.updated_at)); }, cursor ? cursor.at : 0);
      if (at) await bases.put(CURSOR, { at: at });
    }
    state.lastPullAt = Date.now();
    return done;
  }

  /* ── Initial reconcile ───────────────────────────────────────────── */
  async function initialSync() {
    var mode;
    // A browser that lost its data starts over. Old copies must not make the
    // missing keys look like deletions.
    if (!rawGet(META_KEY)) {
      var remote = await askAll(function () { return state.client.from(TABLE).select('k'); });
      remote = remote.filter(function (r) { return isSyncable(r.k); });
      var here = rawKeys().filter(isSyncable);
      // Starter data the app created on this very load isn't "your data on
      // this device" — a fresh phone meeting a full cloud should just download.
      var hasLocal = here.some(function (k) { return !state.bootCreated[k]; });
      mode = hasLocal && remote.length ? await askReconcile(here.length, remote.length) : 'merge';
    }

    await locked(async function () {
      var first = !rawGet(META_KEY), localKeys = rawKeys().filter(isSyncable);
      if (first) {
        await bases.clear();
        if (mode === 'upload') await overwrite(localKeys);
      }
      var done = await pull(first ? (mode === 'download' ? 'take' : mode === 'upload' ? undefined : 'first') : undefined);
      if (!done) return;

      // Whatever differs from the last shared copy was changed here, also
      // when the page closed before it could be sent.
      var known = await bases.all();
      rawKeys().filter(isSyncable).forEach(function (k) {
        if (known.has(k)) return;
        if (first && mode === 'download' && !state.bootCreated[k]) { writeLocal(k, null, rawGet(k)); delete state.dirty[k]; }
        else state.dirty[k] = true;
      });
      if (!state.full) known.forEach(function (rec, k) {
        if (isSyncable(k) && rawGet(k) !== rec.v) state.dirty[k] = true;
        else delete state.dirty[k];
      });
      saveMeta(meta);
      finishReconcile();
      emit('pull', { count: done.count });
    });
    if (state.kicked) return;
    if (Object.keys(state.dirty).length) await push();
    scheduleRerender();
  }

  // From here on every write is a real edit, and uploads may flow.
  function finishReconcile() {
    state.bootOnly = Object.create(null);
    state.bootCreated = Object.create(null);
    state.reconciled = true;
  }

  function outgoing(k, v) {
    return { user_id: state.userId, k: k, v: v, device: deviceId, updated_at: new Date().toISOString() };
  }

  // The person chose this device over the cloud.
  async function overwrite(keys) {
    for (var i = 0; i < keys.length; i += 100) {
      var rows = keys.slice(i, i + 100).map(function (k) { return outgoing(k, rawGet(k)); });
      var sent = await ask(state.client.from(TABLE).upsert(rows, { onConflict: 'user_id,k' }).select('k,updated_at'));
      for (var j = 0; j < sent.length; j++) {
        var row = rows.filter(function (x) { return x.k === sent[j].k; })[0];
        await stored(row.k, row.v, sent[j].updated_at);
      }
    }
  }

  /* ── Upload ──────────────────────────────────────────────────────── */
  async function stored(k, v, time) {
    await bases.put(k, { v: v, u: time });
    meta[k] = new Date(time).getTime();
    // An edit made during the upload still has to be sent.
    if (rawGet(k) === v) delete state.dirty[k];
  }

  var pushing = false, pushWait = 0;
  async function push() {
    if (pushing) { schedulePush(); return; }
    if (!state.client || !state.userId) return;
    // Before the first compare, a pending key may be a stale startup save that
    // the server is about to supersede — initialSync pushes what's really new.
    if (!state.reconciled) return;
    if (!Object.keys(state.dirty).length) return;

    pushing = true;
    try {
      var sent = await locked(sendDirty);
      pushWait = 0;
      state.lastPushAt = Date.now();
      state.queueCount = Object.keys(state.dirty).length;
      if (state.status !== 'online') setStatus('online');
      emit('push', { count: sent });
      log('pushed', sent, 'key(s)');
      if (state.queueCount) schedulePush();   // more waiting
    } catch (e) {
      warn('push failed', e);
      setStatus('offline', (e && e.message) || 'Upload failed');
      pushWait = Math.min(60000, pushWait * 2 || 2000);
      schedulePush(pushWait);
    } finally {
      pushing = false;
    }
  }

  // An upload names the server copy it was made from. If another device was
  // faster, the server refuses it, and both changes are merged first.
  async function sendDirty() {
    var keys = Object.keys(state.dirty).slice(0, 100), fresh = [], changed = [], lost = [], sent = 0;
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], rec = await bases.get(k), v = rawGet(k);
      if (rec && rec.v === v) delete state.dirty[k];
      else if (rec) changed.push({ row: outgoing(k, v), from: rec.u });
      else fresh.push(outgoing(k, v));
    }
    if (fresh.length) {
      var made = await ask(state.client.from(TABLE).upsert(fresh, { onConflict: 'user_id,k', ignoreDuplicates: true }).select('k,updated_at'));
      for (var f = 0; f < fresh.length; f++) {
        var mine = made.filter(function (r) { return r.k === fresh[f].k; })[0];
        if (mine) { await stored(mine.k, fresh[f].v, mine.updated_at); sent++; }
        else lost.push({ k: fresh[f].k });
      }
    }
    async function worker() {
      for (var x; (x = changed.shift());) {
        var got = await ask(state.client.from(TABLE)
          .update({ v: x.row.v, device: deviceId, updated_at: x.row.updated_at })
          .eq('user_id', state.userId).eq('k', x.row.k).eq('updated_at', x.from).select('k,updated_at'));
        if (got.length) { await stored(x.row.k, x.row.v, got[0].updated_at); sent++; }
        else lost.push({ k: x.row.k, from: x.from });
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);

    if (lost.length) {
      var rows = await fetchKeys(lost.map(function (x) { return x.k; }));
      for (var n = 0; n < lost.length; n++) {
        var row = rows.filter(function (r) { return r.k === lost[n].k; })[0];
        if (!row) await bases.remove(lost[n].k);
        else if (row.updated_at === lost[n].from) throw new Error('The server refused an upload');
      }
      if (!(await takeRows(rows)).room) throw new Error('This browser has no room for newer data');
    }
    saveMeta(meta);
    return sent;
  }

  /* ── Realtime ────────────────────────────────────────────────────── */
  /* ── Remote log-out ─────────────────────────────────────────────────
     "Log out other devices" revokes their sessions, but an access token
     keeps working for up to an hour. So the sender also writes a signal row,
     and every open device that sees it logs itself out right away. A device
     that paired after the signal was sent ignores it. */
  function markPaired() { rawSet(PAIRED_KEY, String(Date.now())); }

  function checkKick(row) {
    if (!row || row.k !== CTL_LOGOUT || !row.v) return false;
    var sig;
    try { sig = JSON.parse(row.v); } catch (_) { return false; }
    if (!sig || sig.from === deviceId) return false;
    if (!(sig.at > (+rawGet(PAIRED_KEY) || 0))) return false;
    if (state.kicked) return true;
    state.kicked = true;
    kickedOut();
    return true;
  }

  async function kickedOut() {
    try { if (window.TrackersPush && window.TrackersPush.prefs().enabled) await window.TrackersPush.disable(); } catch (_) {}
    await api.unpair();
    state.kicked = false;
    document.querySelectorAll('.tsync-overlay').forEach(function (el) { el.remove(); });
    overlay(
      '<div class="tsync-title">Logged out</div>' +
      '<div class="tsync-body">Another of your devices logged this one out of sync. Your data is still here. ' +
        'It stops syncing and notifications are off until you pair again.</div>' +
      '<div class="tsync-btns">' +
        '<button class="tsync-btn tsync-primary" id="tsync-kick-pair">Pair again</button>' +
        '<button class="tsync-btn" id="tsync-kick-ok">OK</button>' +
      '</div>',
      function (root) {
        root.querySelector('#tsync-kick-pair').addEventListener('click', function () { root.remove(); promptPairing(); });
        root.querySelector('#tsync-kick-ok').addEventListener('click', function () { root.remove(); });
      }
    );
  }

  function subscribeRealtime() {
    if (state.channel) { try { state.client.removeChannel(state.channel); } catch (_) {} }
    state.channel = state.client
      .channel('sync_kv_' + state.userId)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: TABLE, filter: 'user_id=eq.' + state.userId },
        function (payload) {
          var row = payload.new || payload.old;
          if (!row || !row.k) return;
          if (checkKick(row)) return;
          if (row.device === deviceId) return;              // our own echo
          if (payload.eventType === 'DELETE') return;       // removals arrive as rows without a value
          // The server leaves out a value that is too large for a live message.
          if (row.v === undefined) { pullOnce(); return; }
          locked(function () { return takeRows([row]); }).then(function (done) {
            if (done.count) emit('remote', { key: row.k });
            if (Object.keys(state.dirty).length) schedulePush();
          }).catch(function (e) { warn('live change failed', e); });
        })
      .subscribe(function (st) {
        log('realtime:', st);
        // Changes made while the live connection was opening are fetched now.
        if (st === 'SUBSCRIBED') { setStatus('online'); pullOnce(); }
        else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { setStatus('offline', 'Realtime dropped'); retryLater(); }
      });
  }

  /* ── Safety nets ─────────────────────────────────────────────────── */
  // Realtime can silently miss messages after a laptop sleeps, so re-pull on
  // wake/refocus and flush anything the tab never got a chance to upload.
  window.addEventListener('online', function () { retryDelay = 4000; if (state.client) { pullOnce(); push(); } else connect(); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && state.client) { pullOnce(); push(); }
    // A phone may stop the page soon after this, so edits leave now.
    else if (Object.keys(state.dirty).length) push();
  });
  window.addEventListener('pagehide', function () { if (Object.keys(state.dirty).length) push(); });

  async function pullOnce() {
    if (!state.client || !state.userId || !state.reconciled) return;
    try {
      var done = await locked(function () { return pull(); });
      if (!done) return;
      if (done.count) log('catch-up pull applied', done.count);
      if (Object.keys(state.dirty).length) schedulePush();
      if (state.full) setStatus('offline', 'This browser has no room for newer data');
      else if (state.status !== 'online') setStatus('online');
    } catch (e) { warn('pull failed', e); }
  }

  /* ══════════════════════════════════════════════════════════════════
     8 · PAIRING + RECONCILE UI
  ══════════════════════════════════════════════════════════════════ */
  function overlay(html, onMount) {
    var el = document.createElement('div');
    el.className = 'tsync-overlay';
    el.innerHTML =
      '<div class="tsync-card">' + html + '</div>';
    (document.body || document.documentElement).appendChild(el);
    if (onMount) onMount(el);
    return el;
  }

  function askReconcile(localCount, remoteCount) {
    return new Promise(function (resolve) {
      var done = false;
      function finish(v) { if (done) return; done = true; try { el.remove(); } catch (_) {} resolve(v); }
      var el = overlay(
        '<div class="tsync-title">This device already has data</div>' +
        '<div class="tsync-body">' +
          'This device has <b>' + localCount + '</b> saved item' + (localCount === 1 ? '' : 's') +
          ', and the cloud has <b>' + remoteCount + '</b>. Choose once — the answer is remembered.' +
        '</div>' +
        '<div class="tsync-btns">' +
          '<button class="tsync-btn tsync-primary" data-a="merge">Merge — keep the items of both</button>' +
          '<button class="tsync-btn" data-a="upload">Use this device — overwrite the cloud</button>' +
          '<button class="tsync-btn" data-a="download">Use the cloud — overwrite this device</button>' +
        '</div>' +
        '<div class="tsync-note">Merge is safest. It never deletes an item. Where the same item differs, the cloud copy is kept.</div>',
        function (root) {
          root.querySelectorAll('[data-a]').forEach(function (b) {
            b.addEventListener('click', function () { finish(b.dataset.a); });
          });
        }
      );
    });
  }

  function promptPairing() {
    if (document.querySelector('.tsync-overlay')) return;
    overlay(
      '<div class="tsync-title">Pair this device</div>' +
      '<div class="tsync-body">Paste your pairing code to sync this device with your other devices.</div>' +
      '<input class="tsync-input" id="tsync-code" placeholder="Paste pairing code…" autocomplete="off" spellcheck="false">' +
      '<div class="tsync-err" id="tsync-err"></div>' +
      '<div class="tsync-btns">' +
        '<button class="tsync-btn tsync-primary" id="tsync-go">Pair device</button>' +
        '<button class="tsync-btn" id="tsync-skip">Not now — stay offline</button>' +
      '</div>' +
      '<div class="tsync-note">Your data stays on this device either way. Pairing just keeps it in step with your other devices.</div>',
      function (root) {
        var input = root.querySelector('#tsync-code');
        var err   = root.querySelector('#tsync-err');
        setTimeout(function () { input.focus(); }, 60);
        function go() {
          var code = input.value.trim();
          if (!decodeCode(code)) { err.textContent = 'That code is not valid. Copy it again from your first device.'; return; }
          rawSet(CRED_KEY, code);
          markPaired();
          root.remove();
          connect();
        }
        root.querySelector('#tsync-go').addEventListener('click', go);
        input.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
        root.querySelector('#tsync-skip').addEventListener('click', leave);
        // Tab stays inside while the page behind is covered, and Escape means not now.
        var opener = document.activeElement;
        function leave() { root.remove(); if (opener && opener.isConnected) opener.focus(); }
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-modal', 'true');
        root.setAttribute('aria-label', 'Pair this device');
        input.setAttribute('aria-label', 'Pairing code');
        input.setAttribute('aria-describedby', 'tsync-err');
        err.setAttribute('role', 'alert');
        root.addEventListener('keydown', function (e) {
          e.stopPropagation();
          if (e.key === 'Escape') { e.preventDefault(); leave(); return; }
          if (e.key !== 'Tab') return;
          var stops = [].slice.call(root.querySelectorAll('input,button'));
          var at = stops.indexOf(document.activeElement);
          e.preventDefault();
          stops[(at + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
        });
      }
    );
  }

  /* ══════════════════════════════════════════════════════════════════
     9 · STATUS INDICATOR
  ══════════════════════════════════════════════════════════════════ */
  var STYLE = '\
.tsync-overlay{position:fixed;inset:0;z-index:2147483646;background:rgba(6,8,15,.86);\
-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);display:flex;align-items:center;justify-content:center;padding:24px;\
font-family:"Space Grotesk","DM Sans",system-ui,sans-serif}\
.tsync-card{width:100%;max-width:460px;background:#12141c;border:1px solid rgba(255,255,255,.1);border-radius:18px;padding:26px 26px 22px;\
box-shadow:0 30px 90px rgba(0,0,0,.6);color:#e8eef8}\
.tsync-title{font-size:17px;font-weight:600;margin-bottom:8px}\
.tsync-body{font-size:13px;line-height:1.6;color:rgba(232,238,248,.62);margin-bottom:16px}\
.tsync-body b{color:#e8eef8}\
.tsync-input{width:100%;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:10px;\
padding:11px 13px;color:#fff;font-size:13px;font-family:ui-monospace,"JetBrains Mono",monospace;outline:none;margin-bottom:6px}\
.tsync-input:focus{border-color:#4f8ef7}\
.tsync-err{color:#ff6b8a;font-size:11.5px;min-height:16px;margin-bottom:8px}\
.tsync-btns{display:flex;flex-direction:column;gap:8px}\
.tsync-btn{width:100%;padding:11px 14px;border-radius:10px;border:1px solid rgba(255,255,255,.13);\
background:rgba(255,255,255,.04);color:#e8eef8;font-size:13px;font-weight:500;cursor:pointer;\
font-family:inherit;transition:background .15s,border-color .15s;text-align:center}\
.tsync-btn:hover{background:rgba(255,255,255,.09);border-color:rgba(255,255,255,.25)}\
.tsync-primary{background:#4f8ef7;border-color:#4f8ef7;color:#fff}\
.tsync-primary:hover{background:#3d7ce8;border-color:#3d7ce8}\
.tsync-danger{color:#ff6b8a;border-color:rgba(255,107,138,.3);background:rgba(255,107,138,.06)}\
.tsync-danger:hover{background:rgba(255,107,138,.12);border-color:rgba(255,107,138,.5)}\
.tsync-note{font-size:11px;color:rgba(232,238,248,.35);line-height:1.55;margin-top:14px}\
/* Status indicator: a bare dot, no pill, no text. Colour carries the state;\
   hover for the full status. Padding is on the element so it stays easy to\
   hit on touch without making the dot itself bigger. */\
.tsync-chip{position:fixed;left:14px;bottom:14px;z-index:2147483000;\
display:flex;align-items:center;justify-content:center;\
width:9px;height:9px;padding:8px;box-sizing:content-box;\
cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent;\
background:none;border:none}\
.tsync-dot{width:9px;height:9px;border-radius:50%;background:#4a5568;flex-shrink:0;\
transition:background .3s,box-shadow .3s,opacity .3s;opacity:.85}\
.tsync-chip:hover .tsync-dot{opacity:1;transform:scale(1.1)}\
[data-tsync][data-s="online"] .tsync-dot{background:#4ade80;box-shadow:0 0 10px #4ade80}\
[data-tsync][data-s="connecting"] .tsync-dot{background:#f5b800;box-shadow:0 0 10px #f5b800;animation:tsyncPulse 1.2s ease infinite}\
[data-tsync][data-s="offline"] .tsync-dot,[data-tsync][data-s="error"] .tsync-dot{background:#ff6b8a;box-shadow:0 0 10px #ff6b8a}\
[data-tsync][data-s="unpaired"] .tsync-dot,[data-tsync][data-s="unconfigured"] .tsync-dot{background:#718096;opacity:.55}\
@keyframes tsyncPulse{0%,100%{opacity:1}50%{opacity:.3}}\
/* On phones the top-left corner belongs to the apps (hero text, tab strips,\
   sci-fi corner brackets), so the dot stays bottom-left but lifts clear of\
   the floating bottom nav instead. Every corner has *some* content behind it\
   at some scroll position, so it also gets a small dark bezel — that way it\
   reads as a deliberate badge rather than a smudge over the text. */\
@media(max-width:768px){\
.tsync-chip{top:auto;left:8px;bottom:calc(74px + env(safe-area-inset-bottom,0px));\
padding:6px;border-radius:50%;background:rgba(6,8,15,.72);\
-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);\
box-shadow:0 0 0 1px rgba(255,255,255,.07),0 2px 10px rgba(0,0,0,.45)}\
.tsync-dot{width:8px;height:8px}}\
/* Mounted inside an app\'s own bottom nav pill: no positioning of its own,\
   it just sits in the row like any other nav item. */\
.tsync-navdot{display:flex;align-items:center;justify-content:center}\
.tsync-hubdot{display:inline-flex;align-items:center;justify-content:center;\
margin-left:8px;cursor:pointer;padding:3px;order:1}\
.tsync-hubdot .tsync-dot{width:8px;height:8px}\
.tsync-hubdot:hover .tsync-dot{transform:scale(1.4)}\
.tsync-navdot .tsync-dot{width:9px;height:9px}\
@media print{.tsync-chip{display:none}}';

  function injectStyle() {
    if (document.getElementById('tsync-style')) return;
    var s = document.createElement('style');
    s.id = 'tsync-style';
    s.textContent = STYLE;
    (document.head || document.documentElement).appendChild(s);
  }

  var chip = null;
  var LABEL = {
    init: 'Sync…', unconfigured: 'Sync off', unpaired: 'Pair device',
    connecting: 'Syncing…', online: 'Synced', offline: 'Offline', error: 'Sync error'
  };

  /**
   * Where this dot belongs, per app:
   *   Study / Proc — their bottom nav pill
   *   Hub          — the footer that already shows the three tracker dots
   *   Zen          — nothing suitable, so it floats
   */
  function findNav() {
    return document.getElementById('v8Nav')
        || document.getElementById('bottom-nav')
        || document.querySelector('.hub-footer')
        || null;
  }

  function onClickDot() {
    if (state.status === 'unpaired' || state.status === 'unconfigured') { promptPairing(); return; }
    showSyncStatus();
  }

  // Clicking the dot while paired used to just force a silent sync with no
  // feedback — this shows what's going on instead, and is the only way to
  // log this device out (unpair) from the UI.
  function showSyncStatus() {
    if (document.querySelector('.tsync-overlay')) return;
    var q = Object.keys(state.dirty).length;
    var when = state.lastPushAt || state.lastPullAt;
    var whenText = when ? new Date(when).toLocaleString(undefined, { hour: 'numeric', minute: '2-digit', month: 'short', day: 'numeric' }) : null;
    overlay(
      '<div class="tsync-title">Sync status</div>' +
      '<div class="tsync-body"><b>' + (LABEL[state.status] || state.status) + '</b>' + (q ? ' · ' + q + ' pending' : '') +
        (whenText ? '<br>Last synced ' + whenText : '') +
        (state.detail ? '<br>' + state.detail : '') +
      '</div>' +
      '<div class="tsync-btns">' +
        '<button class="tsync-btn tsync-primary" id="tsync-now">Sync now</button>' +
        '<button class="tsync-btn" id="tsync-logout-others">Log out other devices</button>' +
        '<button class="tsync-btn tsync-danger" id="tsync-logout">Log out — stop syncing this device</button>' +
        '<button class="tsync-btn" id="tsync-close">Close</button>' +
      '</div>' +
      '<div class="tsync-note">Logging out keeps everything already on this device — it just stops sending or receiving updates, and turns off push notifications here too (they\'re delivered through this same account). Pairing again turns both back on. "Log out other devices" leaves this one signed in and syncing, but every other device paired with this same code will need to pair again.</div>',
      function (root) {
        root.querySelector('#tsync-now').addEventListener('click', function () { root.remove(); api.forceSync(); });
        root.querySelector('#tsync-close').addEventListener('click', function () { root.remove(); });
        root.querySelector('#tsync-logout-others').addEventListener('click', async function () {
          if (!confirm('Log out every other device paired with this account?\n\nThis device stays signed in and syncing. Every other device that\'s open right now is logged out immediately. Closed ones are logged out the next time they open. Each will need to pair again.')) return;
          var btn = this, original = btn.textContent;
          btn.disabled = true; btn.textContent = 'Logging out other devices…';
          try {
            var instant = await api.signOutOthers();
            btn.textContent = instant ? 'Done — other devices logged out' : 'Done — others drop off within an hour';
          } catch (e) {
            btn.disabled = false; btn.textContent = original;
            alert('Could not log out other devices: ' + ((e && e.message) || e));
          }
        });
        root.querySelector('#tsync-logout').addEventListener('click', async function () {
          if (!confirm('Log out this device from sync?\n\nYour data stays right here. It stops syncing, and turns off push notifications on this device too, since they\'re delivered through the same account — pair again any time to turn both back on.')) return;
          root.remove();
          // Notifications are tied to this same account (see push-client.js) — clear that
          // subscription first, while still signed in, so nothing is left half-configured.
          try { if (window.TrackersPush && window.TrackersPush.prefs().enabled) await window.TrackersPush.disable(); } catch (_) {}
          await api.unpair();
        });
      }
    );
  }

  /**
   * Build a dot that looks native to whichever nav it's going into, so it
   * reads as part of the app rather than something bolted on.
   */
  function buildNavItem(nav) {
    var el;
    if (nav.classList && nav.classList.contains('hub-footer')) {
      // Match the footer's own dots rather than inventing a new shape.
      el = document.createElement('span');
      el.className = 'tsync-hubdot';
      el.innerHTML = '<span class="tsync-dot"></span>';
    } else if (nav.id === 'v8Nav') {
      el = document.createElement('button');
      el.type = 'button';
      el.className = 'v8-nav-item tsync-navdot';
      el.innerHTML = '<span class="v8-nav-icon tsync-dot"></span>';
    } else {
      el = document.createElement('div');
      el.className = 'bn-item tsync-navdot';
      el.innerHTML = '<div class="bn-tip">Sync</div><div class="bn-icon-wrap"><span class="tsync-dot"></span></div>';
    }
    el.setAttribute('data-tsync', '1');
    el.setAttribute('role', 'button');
    el.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); onClickDot(); });
    return el;
  }

  function renderChip() {
    if (CFG.hideIndicator) return;
    if (!document.body) return;

    // A page may declare its own indicator in its template (Zen does, because
    // it rebuilds its DOM on every render and anything injected is wiped).
    // When it does, just keep it painted — don't add a second one.
    var baked = document.querySelectorAll('[data-tsync-baked]');
    if (baked.length) {
      if (chip && !chip.hasAttribute('data-tsync-baked')) { try { chip.remove(); } catch (_) {} chip = null; }
      for (var i = 0; i < baked.length; i++) baked[i].dataset.s = state.status;
      return;
    }

    var nav = findNav();

    // Preferred home: inside the app's own nav pill. These navs get re-rendered
    // on navigation, so verify our item is still attached rather than assuming.
    if (nav) {
      if (chip && chip.classList.contains('tsync-navdot') && nav.contains(chip)) {
        // still in place
      } else {
        if (chip) { try { chip.remove(); } catch (_) {} }
        chip = buildNavItem(nav);
        nav.appendChild(chip);
      }
    } else {
      // No bottom pill (Zen, the Hub) — fall back to the floating dot.
      if (!chip || !chip.classList.contains('tsync-chip')) {
        if (chip) { try { chip.remove(); } catch (_) {} }
        chip = document.createElement('div');
        chip.className = 'tsync-chip';
        chip.setAttribute('data-tsync', '1');
        chip.innerHTML = '<span class="tsync-dot"></span>';
        chip.setAttribute('role', 'button');
        chip.addEventListener('click', onClickDot);
        document.body.appendChild(chip);
      }
    }
    chip.dataset.s = state.status;
    var q = state.queueCount;
    // The dot carries no text, so the status lives in the tooltip and the
    // accessible name — hover (or a screen reader) still gets the full story.
    var text = (LABEL[state.status] || state.status) + (q ? ' · ' + q + ' pending' : '');
    chip.title = (state.detail ? state.detail + ' — ' : '') + text +
                 (state.status === 'unpaired' || state.status === 'unconfigured'
                    ? ' · click to set up' : ' · click to sync now');
    chip.setAttribute('aria-label', 'Sync: ' + text);
  }

  /* ══════════════════════════════════════════════════════════════════
     10 · PUBLIC API
  ══════════════════════════════════════════════════════════════════ */
  var api = {
    status: function () {
      return {
        status: state.status, detail: state.detail, pending: Object.keys(state.dirty).length,
        userId: state.userId, deviceId: deviceId,
        lastPushAt: state.lastPushAt, lastPullAt: state.lastPullAt
      };
    },
    on: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (f) { return f !== fn; }); }; },
    forceSync: async function () { await pullOnce(); await push(); },
    pair: function (code) {
      if (!decodeCode(code)) throw new Error('Invalid pairing code');
      rawSet(CRED_KEY, code);
      markPaired();
      return connect();
    },
    unpair: async function () {
      rawDel(CRED_KEY); rawDel(META_KEY);
      if (state.channel) { try { state.client.removeChannel(state.channel); } catch (_) {} }
      if (state.client) {
        // scope:'local' — the default is 'global', which revokes the refresh
        // token for every session on the account, not just this device (this
        // pairing code is shared across every paired device on purpose).
        // Awaited so a quick re-pair right after can't race the sign-out and
        // get its own brand-new session invalidated along with it — that's
        // what produced "invalid token" right after pairing again.
        try { await state.client.auth.signOut({ scope: 'local' }); } catch (_) {}
      }
      await bases.clear();
      state.client = null; state.userId = null; state.reconciled = false; meta = {};
      setStatus('unpaired', 'Device unpaired');
    },
    /** scope:'others' — every session on the account except this one. Handy
     *  when the same pairing code has ended up on more devices than meant to. */
    signOutOthers: async function () {
      if (!state.client) throw new Error('Not connected.');
      var res = await state.client.auth.signOut({ scope: 'others' });
      if (res && res.error) throw res.error;
      // Returns false when the sessions are revoked but the live signal failed
      try {
        var sig = await state.client.from(TABLE).upsert([{
          user_id: state.userId, k: CTL_LOGOUT, device: deviceId, updated_at: new Date().toISOString(),
          v: JSON.stringify({ from: deviceId, at: Date.now() })
        }], { onConflict: 'user_id,k' });
        if (sig.error) throw sig.error;
        return true;
      } catch (e) { warn('log-out signal failed', e); return false; }
    },
    showPairing: promptPairing,
    /** Build a pairing code from the account you created in Supabase. */
    makeCode: encodeCode,
    /** Which keys are syncing right now — handy for debugging. */
    syncedKeys: function () { return rawKeys().filter(isSyncable).sort(); },
    localOnlyKeys: function () { return rawKeys().filter(function (k) { return !isSyncable(k); }).sort(); },
    config: CFG,
    _internal: state
  };
  window.__TRACKERS_SYNC__ = api;
  window.TrackersSync = api;

  /* ══════════════════════════════════════════════════════════════════
     11 · BOOT
  ══════════════════════════════════════════════════════════════════ */
  listeners.push(function () { renderChip(); });

  function boot() {
    injectStyle();
    renderChip();
    // Both host navs are rebuilt on navigation, which silently discards our
    // item. Cheap re-check keeps it present without fighting the app.
    setInterval(renderChip, 1500);
    connect();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  log('write interception installed');
})();
