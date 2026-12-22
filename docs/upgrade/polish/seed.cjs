// Made-up fixtures for the micro polish pass. The clock is fixed at Wednesday 13 January 2027, 10:20.
// full: long names, full lists, overdue items. empty: a fresh install with subjects only.
const { open, chromium } = require('../walk.cjs');
const NOW = '2027-01-13T10:20:00', ms = s => new Date(s).getTime();
const subs = [
  ['CSE205', 'Data Structures and Algorithms', 4, 7], ['MTH166', 'Differential Equations and Transform Techniques', 4, 6],
  ['PHY110', 'Engineering Physics: Waves, Optics and Quantum Mechanics', 3, 4], ['INT306', 'Database Management Systems', 4, 5],
  ['CSE202', 'Object Oriented Programming', 3, 5], ['PEL136', 'Advanced Communication Skills II', 2, 2]
];
const subjects = subs.map(([code, name, credits, weeklyHours]) => ({ id: 's-' + code.toLowerCase(), code, name, credits, weeklyHours, type: code === 'PHY110' ? 'theory_practical' : 'theory' }));
const slot = (id, time, activity, type, more = {}) => ({ id, time, activity, type, ...more });
const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const dayPlan = d => [
  slot(d + '1', '09:00-10:00', subs[d.length % 6][0], 'class', { classType: 'L', slotNo: 100 + d.length }),
  slot(d + '2', '10:00-11:00', 'MTH166', 'study'),
  slot(d + '3', '11:00-12:00', subs[(d.length + 2) % 6][0], 'class', { classType: 'L', slotNo: 200 + d.length }),
  slot(d + '4', '14:00-16:00', 'PHY110', 'class', { classType: 'P', slotNo: 300 + d.length }),
  slot(d + '5', '16:30-18:00', 'CSE205', 'study'),
  slot(d + '6', '19:00-20:00', 'INT306', 'study')
];
const task = (id, name, subject, dueDate, more = {}) => ({ id, task: name, subject, completed: false, dueDate, createdAt: '2027-01-05T08:00:00Z', accumulatedSeconds: 0, ...more });
const session = (id, code, start, min, source = 'focus', more = {}) => ({ id, subject: code, subjectId: 's-' + code.toLowerCase(), start: ms(start), durationSec: min * 60, source, createdAt: ms(start), ...more });
const parts = (id, list) => list.map(([label, weight, scored = null, total = null], i) => ({ id: id * 10 + i, label, weight, scored, total }));
const course = (id, name, credits, list, more = {}) => ({ id, name, credits, grade: '', reappear: false, reappearMode: false, chancesUsed: 0, chancesTotal: 5, locked: false, difficulty: 3, plannedRetake: null, components: parts(id, list), ...more });
const theory = (a, ca, mte, ete) => [['Attendance', 5, ...a], ['CA', 25, ...ca], ['Mid Term', 20, ...mte], ['End Term', 50, ...ete]];
const card = (id, front, more = {}) => ({ id, front, back: 'Answer to ' + front, ef: 2.5, interval: 1, reps: 1, lapses: 0, due: ms(NOW) - 3600e3, ...more });
const deck = list => Object.fromEntries(list.map(c => [c.id, c]));
const att = (id, code, present, total, more = {}) => ({ id, name: code + ': ' + subs.find(s => s[0] === code)[1], present, total, goal: 75, currentPresent: present, currentTotal: total, futureTotal: 30, history: [], ...more });
const exam = (id, subject, kind, date, more = {}) => ({ id, subject, name: { mid: 'Mid Term (Theory)', end: 'End Term (Theory)', ca1: 'CA 1', ca2: 'CA 2', prac: 'End Term (Practical)' }[kind], date, time: '10:00', cat: 'regular', kind, mode: kind.startsWith('ca') ? null : kind === 'prac' ? 'practical' : 'theory', v: 2, topics: [], ...more });
const topics = (p, names, done = 0) => names.map((n, i) => ({ id: p + i, name: n, done: i < done, confidence: i % 3 === 0 ? 'low' : i % 3 === 1 ? 'medium' : 'high' }));
const sessions = [];
for (let d = 1; d <= 13; d++) {
  const date = '2027-01-' + String(d).padStart(2, '0');
  sessions.push(session('sa' + d, subs[d % 6][0], date + 'T08:00:00', 30 + (d * 7) % 60));
  if (d % 2) sessions.push(session('sb' + d, subs[(d + 3) % 6][0], date + 'T18:00:00', 45 + (d * 11) % 70, 'log', { note: d === 11 ? 'Worked through the whole priority queue chapter and two heap problems from the sheet' : '' }));
}
const full = {
  study_subjects_v1: subjects,
  settings_v4: { dailyGoal: 4, dailyGoalByDay: { 0: 3, 1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 3 }, weeklyGoal: 26, planning: { start: '08:00', end: '22:00' }, weekStart: 'monday' },
  study_term_v1: { current: 't', terms: [{ id: 't', name: 'Spring 2027', start: '2027-01-04', end: '2027-04-30', holidays: [{ id: 'h', start: '2027-01-26', end: '2027-01-26', name: 'Republic Day', kind: 'holiday' }], overrides: [] }] },
  scheduleState_v4: { currentDay: 'wednesday', slotsByDay: Object.fromEntries(days.map(d => [d, d === 'sunday' ? [] : dayPlan(d)])) },
  todosState_v4: { todos: [
    task(11, 'Trees problem set: AVL rotations, red-black insert cases and the B-tree split exercises from chapter 12', 'CSE205', '2027-01-11', { priority: 'High', estimatedMinutes: 90 }),
    task(12, 'Integrals sheet', 'MTH166', '2027-01-13', { estimatedMinutes: 40 }),
    task(13, 'Lab record: diffraction grating', 'PHY110', '2027-01-10', { priority: 'High' }),
    task(14, 'Read chapter 4 on normalisation', 'INT306', '2027-01-15', { priority: 'Medium', estimatedMinutes: 60 }),
    task(15, 'Revise inheritance and virtual functions', 'CSE202', '2027-01-16'),
    task(16, 'Group discussion prep', 'PEL136', '2027-01-14', { priority: 'Low' }),
    task(17, 'Laplace transform practice', 'MTH166', '2027-01-18', { recurring: 'weekly' }),
    task(18, 'SQL joins worksheet', 'INT306', '2027-01-20'),
    task(19, 'Graph traversal notes', 'CSE205', null),
    task(20, 'Quantum tunnelling derivation', 'PHY110', '2027-01-22', { estimatedMinutes: 30 }),
    task(21, 'Linked list quiz', 'CSE205', '2027-01-08', { completed: true, completedAt: '2027-01-08T19:00:00' }),
    task(22, 'Resume draft', 'PEL136', '2027-01-09', { completed: true, completedAt: '2027-01-12T21:00:00' })
  ] },
  exams_v1: [
    exam(31, 'CSE205', 'mid', '2027-01-18', { topics: topics('a', ['Trees', 'Graphs', 'Heaps and priority queues', 'Hashing with open addressing and chaining', 'Sorting'], 2) }),
    exam(32, 'MTH166', 'ca1', '2027-01-15', { topics: topics('b', ['First order ODEs', 'Exact equations'], 1) }),
    exam(33, 'PHY110', 'prac', '2027-01-27', { time: '14:00' }),
    exam(34, 'INT306', 'mid', '2027-02-03', { topics: topics('c', ['ER model', 'Relational algebra', 'Normal forms'], 0) }),
    exam(35, 'CSE202', 'ca1', '2027-01-06', { topics: topics('d', ['Classes'], 1) })
  ],
  attendanceState_v1: { subjects: [att(1, 'CSE205', 18, 24), att(2, 'MTH166', 20, 22), att(3, 'PHY110', 12, 18), att(4, 'INT306', 21, 24), att(5, 'CSE202', 16, 20), att(6, 'PEL136', 9, 10)], timetable: {}, dayLog: {}, makeups: {} },
  marksState_v1: { currentSemester: 2, improveThreshold: 7, cutoffsVersion: 3, seedVersion: 5, semesters: [
    { id: 1, name: 'Term 1', targetSGPA: null, subjects: [course(11, 'CSE101: Programming', 4, theory([5, 5], [20, 25], [10, 20], [31, 50])), course(12, 'MTH165: Maths', 4, theory([5, 5], [15, 25], [2, 20], [10, 50])), course(13, 'CHE110: Environment', 2, theory([5, 5], [20, 25], [14, 20], [36, 50]), { grade: 'A' })] },
    { id: 2, name: 'Term 3', targetSGPA: 7.5, subjects: [course(21, 'CSE205: Data Structures and Algorithms', 4, theory([5, 5], [22, 25], [16, 20], [])), course(22, 'MTH166: Differential Equations and Transform Techniques', 4, theory([4, 5], [18, 25], [], [])), course(23, 'PHY110: Physics', 3, [['Attendance', 5, 4, 5], ['CA', 20, 14, 20], ['Mid Term', 15, 8, 15], ['End Term', 35], ['Practical End Term', 25]]), course(24, 'INT306: Database Management Systems', 4, theory([5, 5], [], [], [])), course(25, 'PEL136: Communication', 2, [['CA', 50, 41, 50], ['End Term', 50]])] }
  ] },
  study_sessions_v1: sessions,
  study_ledger_meta_v1: { v: 1, week: '2027-01-11' },
  analyticsState_v4: { currentWeekSessions: [], dailyHistory: [], weeklyReview: { workedWell: '', improve: '', focus: '' } },
  studypro_v7_srs: {
    CSE205: deck([card('k1', 'What is the height of an AVL tree with n nodes?'), card('k2', 'Define a min-heap'), card('k3', 'Amortised cost of union-find with path compression', { due: ms(NOW) + 4 * 864e5, interval: 4, reps: 3 })]),
    MTH166: deck([card('m1', 'Laplace transform of t^n'), card('m2', 'Integrating factor for y\' + Py = Q', { due: ms(NOW) + 9 * 864e5, interval: 9, reps: 4 })])
  },
  quickNotes_v1: [{ id: 101, text: 'Binary trees need revision before the mid term, especially deletion in AVL trees', subject: 'CSE205', createdAt: '2027-01-12T09:05:00.000Z' }, { id: 102, text: 'Ask about the lab viva date', subject: 'PHY110', createdAt: '2027-01-11T15:00:00.000Z' }],
  dailyReviews_v1: Array.from({ length: 10 }, (_, i) => ({ date: '2027-01-' + String(i + 1).padStart(2, '0'), wentWell: 'Finished the planned blocks on day ' + (i + 1), toImprove: i % 2 ? 'Start earlier' : '' })),
  distractions_v1: { count: 2, date: '2027-01-12', log: [{ time: '2027-01-12T15:00:00.000Z', hour: 15 }, { time: '2027-01-12T21:10:00.000Z', hour: 21 }] },
  study_task_prefs_v1: { hintSeen: true }
};
const empty = { study_subjects_v1: subjects.slice(0, 3), settings_v4: { dailyGoal: 4, planning: { start: '08:00', end: '22:00' }, setup: { skipped: true } } };
const variants = { full, empty };
// Opens the app with a variant seeded. Pass deviceScaleFactor through scale.
async function seeded(browser, width = 1440, theme = 'dark', variant = 'full', scale = 1) {
  const page = await open(browser, width, theme, undefined, scale);
  page.setDefaultTimeout(6000);
  await page.clock.install({ time: new Date(NOW) });
  await page.evaluate(([all, theme]) => { localStorage.clear(); localStorage.setItem('theme', theme); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, JSON.stringify(v)); }, [variants[variant], theme]);
  await page.reload(); await page.clock.runFor(1500);
  return page;
}
const pages = { today: ['today', 'today'], schedule: ['plan', 'schedule'], todos: ['plan', 'todos'], timer: ['plan', 'timer'], exams: ['plan', 'exams'], attendance: ['plan', 'attendance'], marks: ['plan', 'marks'], srs: ['review', 'srs'], analytics: ['review', 'analytics'], logs: ['review', 'logs'], settings: ['more', 'settings'] };
async function visit(page, name) {
  const [tab, sub] = pages[name];
  await page.locator('#v8Nav [data-tab=' + tab + ']').click({ timeout: 3000 });
  if (await page.locator('#v8SubNav [data-sub=' + sub + ']:visible').count()) await page.locator('#v8SubNav [data-sub=' + sub + ']').click();
  await page.clock.runFor(700);
}
module.exports = { seeded, visit, pages, variants, NOW, chromium };
