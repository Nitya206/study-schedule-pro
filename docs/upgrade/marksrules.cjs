// Runs every worked case of the LPU marks rules in Node. No browser is needed.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const study = {};
new Function('Study', fs.readFileSync(path.join(__dirname, '../../src/marksrules.js'), 'utf8'))(study);
const R = study.marksRules, B = R.BANDS;
let passed = 0, broken = 0;
const test = (id, fn) => {
    try { fn(); passed++; }
    catch (error) { broken++; console.log('FAIL', id, error.message.split('\n').slice(0, 12).join(' | ')); }
};
const near = (a, b, tolerance = .005) => assert.ok(Math.abs(a - b) <= tolerance, `${a} is not ${b}`);
const paper = text => { if (text == null) return { scored: null, total: null }; const [scored, total] = String(text).split('/').map(x => x === '' ? null : Number(x)); return { scored, total }; };
const build = (shape, scores, more = {}) => ({ id: 1, name: 'T', credits: 4, components: shape.map(([label, weight], i) => ({ id: i + 1, label, weight, ...paper(scores[i]) })), ...more });
const THEORY = [['Attendance', 5], ['CA', 25], ['MTE', 20], ['ETE', 50]];
const BOTH = [['Attendance', 5], ['CA', 20], ['MTE', 15], ['ETE', 35], ['Practical End Term', 25]];
const LAB = [['Attendance', 5], ['CA', 45], ['Practical End Term', 50]];
const theory = (...s) => build(THEORY, s), both = (...s) => build(BOTH, s), lab = (...s) => build(LAB, s);
const grade = (course, rules, cutoffs = B) => R.evaluate(course, null, cutoffs, rules);
const check = (result, id) => result.checks.find(c => c.id === id);
const attempt = (id, papers, kind = 'improvement') => ({ id, kind, papers: Object.fromEntries(Object.entries(papers).map(([k, v]) => [k, paper(v)])), createdAt: 0 });

// Pass checks and grades: [test, course, total, grade, rules]
for (const [id, course, total, expected, rules] of [
    [1, theory('4/5', '10/25', '5/20', '20/50'), 39, 'E'], [2, theory('5/5', '10/25', '5/20', '20/50'), 40, 'D'],
    [3, theory('5/5', '15/25', '5/20', '20/50'), 45, 'D'], [4, theory('5/5', '15/25', '6/20', '20/50'), 46, 'C'],
    ['5 exact', theory('5/5', '15.5/25', '5/20', '20/50'), 45.5, 'D'], ['5 round', theory('5/5', '15.5/25', '5/20', '20/50'), 45.5, 'C', { boundary: 'round' }],
    [6, theory('5/5', '9.5/25', '5/20', '20/50'), 39.5, 'E', { boundary: 'round' }], [7, theory('5/5', '25/25', '5/20', '29.9/100'), 49.95, 'E'],
    [8, theory('5/5', '25/25', '5/20', '30/100'), 50, 'C'], [9, theory('5/5', '22/25', '16/20', '3/50'), 46, 'E'],
    [10, theory('5/5', '25/25', '8/20', '14/50'), 52, 'B'], [11, theory('5/5', '25/25', '14/20', '20/100'), 54, 'B'],
    [12, theory('5/5', '25/25', '14/20', '20/100'), 54, 'E', { combinedMethod: 'raw' }], [13, theory('5/5', '20/25', '15/20', '30/50'), 70, 'B+'],
    [14, theory('5/5', '20/25', '15/20', '31/50'), 71, 'A'], [15, theory('5/5', '25/25', '20/20', '40/50'), 90, 'A+'], [16, theory('5/5', '25/25', '20/20', '41/50'), 91, 'O'],
    [17, both('5/5', '18/20', '10/15', '20/35', '7/25'), 60, 'E'], [18, both('5/5', '18/20', '10/15', '20/35', '7.5/25'), 60.5, 'B'],
    [19, both('5/5', '18/20', '2/15', '3/35', '24/25'), 52, 'E'], [20, lab('5/5', '40/45', '14/50'), 59, 'E'],
    [21, lab('5/5', '20/45', '15/50'), 40, 'D'], [22, lab('4/5', '20/45', '15/50'), 39, 'E']
]) test(id, () => { const e = grade(course, rules); near(e.total, total); assert.equal(e.grade, expected); });
test('7 to 12 percentages', () => {
    const at = (course, rules) => { const c = check(grade(course, rules), 'theory-30'); return [c.alone * 100, c.combined * 100]; };
    const same = (a, b) => a.forEach((x, i) => near(x, b[i], .01));
    same(at(theory('5/5', '25/25', '5/20', '29.9/100')), [29.9, 28.5]); same(at(theory('5/5', '25/25', '5/20', '30/100')), [30, 28.57]);
    same(at(theory('5/5', '22/25', '16/20', '3/50')), [6, 27.14]); same(at(theory('5/5', '25/25', '8/20', '14/50')), [28, 31.43]);
    same(at(theory('5/5', '25/25', '14/20', '20/100')), [20, 34.29]); same(at(theory('5/5', '25/25', '14/20', '20/100'), { combinedMethod: 'raw' }), [20, 28.33]);
    same(at(both('5/5', '18/20', '2/15', '3/35', '24/25')), [8.57, 10]);
});
test(23, () => {
    const c = build([['CA', 45], ['ETE', 50]], ['40/45', '40/50']), e = grade(c);
    assert.equal(e.grade, null); assert.deepEqual(e.issues, [{ code: 'weights-not-100', total: 95, blank: 0 }]);
});

// Marks needed
const needs = (course, role, target, rules, a = null) => R.need(course, a, role, target, B, rules);
test(24, () => { const n = needs(theory('5/5', '22/25', '16/20', '/50'), 'ete', 'D'); assert.deepEqual([n.byTotal, n.by30, n.marks, n.max, n.binding, n.route].map(x => typeof x === 'number' ? Math.round(x * 100) / 100 : x), [-3, 5, 5, 50, '30', 'combined']); });
test(25, () => {
    const c = theory('5/5', '22/25', '16/20', '/50'), all = ['C', 'B', 'B+', 'A', 'A+', 'O'].map(g => needs(c, 'ete', g));
    assert.deepEqual(all.map(n => n.marks), [5, 8, 18, 28, 38, 48]); assert.deepEqual(all.map(n => n.binding), ['30', 'cutoff', 'cutoff', 'cutoff', 'cutoff', 'cutoff']);
});
const simple = (id, course, role, target, marks, max, binding, route, rules) => test(id, () => { const n = needs(course, role, target, rules); assert.deepEqual([n.status, n.marks, n.max, n.binding, binding === '30' ? n.route : null], ['needed', marks, max, binding, binding === '30' ? route : null]); });
simple(26, theory('4/5', '8/25', '4/20', '/50'), 'ete', 'D', 24, 50, 'total');
simple(27, theory('5/5', '25/25', '5/20', '/50'), 'ete', 'D', 15, 50, '30', 'alone');
simple('28 weightage', theory('5/5', '20/25', '14/20', '/100'), 'ete', 'D', 14, 100, '30', 'combined');
simple('28 raw', theory('5/5', '20/25', '14/20', '/100'), 'ete', 'D', 22, 100, '30', 'combined', { combinedMethod: 'raw' });
simple(29, build([['Attendance', 5], ['CA', 50], ['ETE', 45]], ['5/5', '40/50', '/100']), 'ete', 'D', 30, 100, '30', 'alone');
simple(30, both('5/5', '18/20', '10/15', '20/35', '/25'), 'practical', 'D', 8, 25, '30', 'alone');
test('30 exact', () => near(needs(both('5/5', '18/20', '10/15', '20/35', '/25'), 'practical', 'D').exact, 7.5));
test(31, () => { const n = needs(both('5/5', '18/20', '10/15', '/35', '/25'), 'ete', 'D'); assert.deepEqual([n.marks, n.max, n.assumes], [5, 35, ['practical 7.5/25']]); });
test(32, () => { const n = needs(both('5/5', '18/20', '10/15', '/35', '7/25'), 'ete', 'D'); assert.deepEqual([n.status, n.marks, n.blockedBy.id], ['blocked', null, 'practical-30']); });
simple(33, lab('4/5', '12/45', '/50'), 'practical', 'D', 24, 50, 'total');
test(34, () => { const n = needs(theory('3/5', '15/25', '10/20', '/50'), 'ete', 'O'); near(n.exact, 63); assert.equal(n.status, 'not-reachable'); });
test(35, () => { const n = needs(theory('5/5', '/25', '10/20', '/50'), 'ete', 'A'); near(n.exact, 56); assert.equal(n.status, 'not-reachable-as-assumed'); assert.deepEqual(n.waiting, ['CA is 0']); });

// Attempts and labels
const first = theory('5/5', '20/25', '10/20', '20/50'), failed = theory('5/5', '15/25', '2/20', '10/50');
const result = (course, rules) => R.courseResult(course, B, rules);
test(36, () => { const r = result({ ...first, attempts: [attempt('a', { ete: '10/100' })] }); near(r.first.total, 55); near(r.attempts[0].total, 32); assert.deepEqual([r.first.grade, r.attempts[0].grade, r.counted, r.from], ['B', 'E', 'B', 'first']); });
test(37, () => { const c = { ...first, attempts: [attempt('a', { ete: '60/100' })] }, r = result(c); near(r.total, 67); assert.deepEqual([r.counted, r.from, c.components[3].scored, r.first.grade], ['B+', 'a', 20, 'B']); });
test(38, () => { const a = attempt('a', { ete: '/100' }), n = needs({ ...first, attempts: [a] }, 'ete', 'B+', {}, a); near(n.exact, 51.43); assert.deepEqual([n.marks, n.max], [52, 100]); assert.equal(result({ ...first, attempts: [a] }).counted, 'B'); });
test(39, () => { const r = result({ ...failed, attempts: [attempt('a', { ete: '40/100' }, 'reappear')] }); near(r.first.total, 32); near(r.total, 48); assert.deepEqual([r.first.grade, r.counted, r.label], ['E', 'C', 'Est.']); });
test(40, () => { const c = { ...failed, attempts: [attempt('a', { ete: '29/100' }, 'reappear')] }, r = result(c); near(r.total, 40.3); assert.equal(r.counted, 'E'); assert.equal(result(c, { retake30: 'waive' }).counted, 'D'); });
test(41, () => {
    const c = n => ({ ...failed, attempts: Array.from({ length: n }, (_, i) => attempt('a' + i, { ete: '20/100' }, 'reappear')) });
    assert.deepEqual([4, 5].map(n => result(c(n)).counted), ['E', 'F']); assert.equal(result(c(3), { attemptsAllowed: 3 }).counted, 'F');
    assert.equal(result({ ...c(3), chancesTotal: 3 }).counted, 'F'); assert.equal(result({ ...c(3), chancesTotal: 5, limitSet: true }, { attemptsAllowed: 3 }).counted, 'E');
});
test(42, () => { const r = result({ ...failed, grade: 'E', attempts: [attempt('a', { ete: '40/100' }, 'reappear')] }); assert.deepEqual([r.counted, r.label, r.estimate], ['E', 'Actual', 'C']); });
test(43, () => { const r = result({ ...theory('5/5', '20/25', '12/20', '32/50'), grade: 'A' }); near(r.total, 69); assert.deepEqual([r.counted, r.label, r.estimate], ['A', 'Actual', 'B+']); });
const lost = { ...both('5/5', '18/20', '3/15', '5/35', '15/25'), attempts: [attempt('a', { ete: '40/100', practical: '15/25' }, 'reappear')] };
test(44, () => { const r = result(lost, { practicalRetakeMte: 'exclude' }); near(r.first.total, 46); assert.equal(r.first.grade, 'E'); near(r.total, 58); assert.equal(r.counted, 'B'); });
test('44b', () => { const parts = R.sitting(lost, lost.attempts[0], {}); near(parts.find(p => p.role === 'ete').weight, 43.75); near(parts.find(p => p.role === 'practical').weight, 31.25); const r = result(lost); near(r.total, 59.25); assert.equal(r.counted, 'B'); });

// TGPA, CGPA, cutoffs and planning
const row = (credits, g, label = 'Actual') => ({ credits, grade: g, label });
test(45, () => {
    const one = [row(4, 'O'), row(4, 'A'), row(2, 'E')], two = [row(20, 'B')], a = R.gpa(one), b = R.gpa(two), all = R.gpa([...one, ...two]);
    assert.deepEqual([a.display, b.display, all.display], ['7.20', '6.00', '6.40']); near((a.value + b.value) / 2, 6.6); assert.equal(all.label, 'Actual');
});
test(46, () => { const g = R.gpa([row(4, 'A'), row(3, 'I'), row(3, null), row(2, 'S')]); assert.deepEqual([g.display, g.text, g.label], ['4.57', 'so far, 7 of 10 credits graded', 'So far']); });
test(47, () => { const g = R.gpa([row(4, 'O'), row(4, 'B', 'Est.')]); assert.deepEqual([g.display, g.label], ['8.00', 'Est.']); });
test(48, () => { const rows = [row(1, 'A'), row(1, 'A+'), row(1, 'A+')]; assert.deepEqual([R.gpa(rows).display, R.gpa(rows, { gpaDisplay: 'round' }).display], ['8.66', '8.67']); });
const banded = (cutoffs, more) => R.migrateCutoffs({ semesters: [], cutoffs, cutoffsVersion: 2, ...more });
test(49, () => { const s = banded({ ...R.OLD_BANDS }); assert.deepEqual([s.cutoffs, s.cutoffsVersion, s.cutoffsSource], [B, 3, 'lpu']); assert.deepEqual(s.cutoffsBefore, { cutoffs: R.OLD_BANDS, version: 2 }); assert.equal(R.migrateCutoffs(s), s); });
test(50, () => { const own = { ...R.OLD_BANDS, A: 68 }, s = banded(own); assert.deepEqual([s.cutoffs, s.cutoffsVersion, s.cutoffsSource, s.cutoffsReview], [own, 3, 'custom', true]); });
test(51, () => { const { O, ...own } = { ...R.OLD_BANDS, A: 68 }, s = banded(own); assert.deepEqual([s.cutoffs, s.cutoffsFilled], [{ ...own, O: 91 }, ['O']]); assert.deepEqual(R.cutoffProblems(s.cutoffs), []); });
test(52, () => { const { O, ...own } = { ...R.OLD_BANDS, 'A+': 93 }, s = banded(own), e = grade(theory('5/5', '20/25', '15/20', '31/50'), {}, s.cutoffs); assert.equal(s.cutoffs.O, 91); assert.equal(e.grade, null); assert.deepEqual(e.issues, [{ code: 'cutoffs-invalid', grades: ['O', 'A+'] }]); });
test(53, () => assert.equal(grade(theory('4/5', '10/25', '5/20', '20/50'), {}, { ...B, D: 35 }).grade, 'E'));
test(54, () => { const p = R.planTargets([4, 4, 2].map((credits, i) => ({ id: i, credits, difficulty: 3, floor: 'E', ceil: 'O' })), 0, 80); assert.deepEqual([p.grades, p.points, p.feasible], [{ 0: 'A+', 1: 'A+', 2: 'D' }, 80, true]); });
test(55, () => { const c = R.migrateCourse({ ...failed, chancesUsed: 5, chancesTotal: 5 }); assert.deepEqual([c.attemptsBefore, c.attemptsReview, result(c).counted], [5, true, 'E']); assert.equal(result({ ...c, attemptsReview: false }).counted, 'F'); });
test(56, () => { const r = result({ ...failed, grade: 'F', attempts: [attempt('a', { ete: '40/100' }, 'reappear')] }); assert.deepEqual([r.counted, r.label, r.estimate], ['F', 'Actual', 'C']); });

// Cases beyond the worked list
test('names decide roles, and doubtful ones ask', () => assert.deepEqual(['End-Term', 'ETE', 'Practical End Term', 'ETP', 'Mid-Term', 'MTE', 'Practical', 'Lab', 'Viva', 'Final', 'Attendance', 'CA 2'].map(R.roleOf), ['ete', 'ete', 'practical', 'practical', 'mte', 'mte', null, null, null, null, 'attendance', 'ca']));
test('repair issues are named', () => {
    const codes = c => R.courseIssues(c, B).map(i => i.code);
    assert.deepEqual([codes({ components: [] }), codes(build([['CA', 50], ['Practical', 50]], [])), codes(build([['CA', 100]], [])), codes({ ...theory(), type: 'practical' })], [['no-components'], ['role-unclear'], ['no-end-paper'], ['type-mismatch']]);
});
test('need agrees with a search over every mark', () => {
    let seed = 7; const rand = n => (seed = seed * 16807 % 2147483647) % n;
    for (let i = 0; i < 12000; i++) {
        const type = rand(3), rules = { combinedMethod: rand(2) ? 'raw' : 'weightage', boundary: rand(2) ? 'round' : 'exact', retake30: rand(2) ? 'waive' : 'apply', practicalRetakeMte: rand(2) ? 'exclude' : 'spread' };
        const shape = [THEORY, BOTH, LAB][type], c = build(shape, shape.map(([, w]) => rand(w + 1) + '/' + w)), retake = rand(3) === 0, max = [25, 50, 60, 100][rand(4)];
        const role = type === 2 || type === 1 && rand(2) ? 'practical' : 'ete', target = R.TARGETS[rand(7)];
        const a = retake ? { id: 'a', kind: 'improvement', papers: { ete: { scored: rand(101), total: 100 }, practical: { scored: rand(26), total: 25 } } } : null;
        const put = scored => { if (a) { a.papers[role] = { scored, total: max }; return; } Object.assign(c.components.find(x => R.roleIn(x) === role), { scored, total: max }); };
        put(null); const n = R.need(c, a, role, target, B, rules);
        let least = null; for (let m = 0; m <= max && least === null; m++) { put(m); const e = R.evaluate(c, a, B, rules); if (e.status === 'pass' && R.step(e.grade) >= R.step(target)) least = m; }
        assert.equal(['needed', 'secured'].includes(n.status) ? n.marks : null, least, JSON.stringify({ i, type, role, target, rules, n }));
    }
});
test('range, pins and an impossible course', () => {
    const open = theory('5/5', '20/25', '10/20', '/50'), g = R.gpaRange([{ credits: 4, grade: null, course: open }, { credits: 4, grade: 'A' }], B); assert.deepEqual([g.low, g.high], [4, 8.5]);
    const p = R.planTargets([{ id: 'a', credits: 4, floor: 'E', ceil: 'O', pin: 'C' }, { id: 'b', credits: 4, floor: 'E', ceil: 'O' }, { id: 'c', credits: 2, floor: 'E', ceil: 'E' }], 0, 56); assert.deepEqual(p.grades, { a: 'C', b: 'A+', c: 'E' });
});
test('a retake option names the least grade that reaches the target', () => {
    const o = R.retakeOptions([{ courseId: 1, credits: 4, grade: 'C' }, { courseId: 2, credits: 4, grade: 'A' }], 7.5, B)[0]; assert.deepEqual([o.courseId, o.to, o.gain, o.reaches], [1, 'B+', 1, true]);
});
test('attendance marks need the student\'s own table', () => {
    const table = [{ from: 75, marks: 2 }, { from: 90, marks: 5 }, { from: 80, marks: 3 }];
    assert.deepEqual([null, [], table].map(t => R.suggestAttendance(82, t, 5)?.marks ?? null), [null, null, 3]); assert.equal(R.suggestAttendance(60, table, 5), null);
});
test('an old retake moves to an attempt with the same total, and migration runs once', () => {
    const old = { ...theory('5/5', '15/25', '2/20', '40/100'), reappearMode: true, reappear: true, chancesUsed: 2 }, was = JSON.stringify(old), state = { semesters: [{ id: 1, subjects: [old] }], cutoffs: { ...R.OLD_BANDS }, cutoffsVersion: 2 };
    const next = R.migrateState(state), c = next.semesters[0].subjects[0], r = R.courseResult(c, next.cutoffs);
    near(r.total, R.oldEstimate(old, R.OLD_BANDS).total); assert.equal(JSON.stringify(old), was); assert.deepEqual([c.firstAttempt, c.attemptsBefore, c.attempts[0].kind, r.first.grade], ['not-stored', 1, 'reappear', null]);
    assert.equal(R.migrateState(next), next); assert.deepEqual(R.migrateState(state), next);
});
test('no function changes its input', () => {
    const c = Object.freeze({ ...lost, components: Object.freeze(lost.components.map(Object.freeze)), attempts: Object.freeze(lost.attempts.map(Object.freeze)) });
    R.courseResult(c, B); R.need(c, null, 'ete', 'A', B); R.bounds(c, null, B); R.migrateCourse(c);
});
test('a blank attempt follows the result before it, a marked or chosen one keeps its kind', () => {
    const kinds = c => result(c).attempts.map(t => t.kind), blank = (id, more) => ({ ...attempt(id, { ete: null }, 'reappear'), ...more }), pass = theory('5/5', '20/25', '10/20', '40/50');
    assert.deepEqual([kinds({ ...failed, attempts: [blank('a')] }), kinds({ ...pass, attempts: [blank('a')] }), kinds({ ...pass, attempts: [blank('a', { kindSet: true })] }), kinds({ ...pass, attempts: [attempt('a', { ete: '20/100' }, 'reappear')] })], [['reappear'], ['improvement'], ['reappear'], ['reappear']]);
    assert.deepEqual(kinds({ ...failed, attempts: [attempt('a', { ete: '60/100' }, 'reappear'), blank('b')] }), ['reappear', 'improvement']); assert.deepEqual(kinds({ ...pass, grade: 'E', attempts: [blank('a')] }), ['reappear']);
});
test('standing gives one answer for grade, stage and attempts', () => {
    const at = (c, rules) => { const s = R.standing(c, B, rules); return [s.grade, s.fail, s.stage, s.left, s.kind]; }, used = n => ({ ...failed, attempts: Array.from({ length: n }, (_, i) => attempt('a' + i, { ete: '20/100' }, 'reappear')) });
    assert.deepEqual([at(used(2)), at(used(5)), at({ ...used(5), grade: 'G' }), at({ ...failed, grade: 'A' }), at({ ...first, grade: 'E' }), at(theory()), at({ ...first, grade: 'S' })], [['E', true, 'E', 3, 'reappear'], ['F', true, 'F', 0, null], ['G', true, 'G', 0, null], ['A', false, null, 5, 'improvement'], ['E', true, 'E', 5, 'reappear'], [null, false, null, 5, null], ['S', false, null, 5, null]]);
    assert.equal(R.standing(used(2), B).text, 'E (reappear) · 2 of 5 used, 3 left');
});
test('a met 30% rule names its route and the other one', () => {
    const t = (c, rules) => R.passText(check(grade(c, rules), 'theory-30'));
    assert.equal(t(theory('5/5', '25/25', '20/20', '14/50')), '30% rule met by ETE + MTE at 48.5% by weightage. ETE alone is 28%, below 30%');
    assert.equal(t(theory('5/5', '25/25', '0/20', '30/100')), '30% rule met by ETE alone at 30%. ETE + MTE by weightage is 21.4%, below 30%');
    assert.match(t(theory('5/5', '25/25', '20/20', '40/50'), { combinedMethod: 'raw' }), /ETE \+ MTE by raw marks also meets it at 85\.7%/);
});
test('portal text keeps good lines, flags wrong marks and lists the rest', () => {
    const p = R.readPortal('noise\nMarks Obtained : 1 / 2\nMTH401 : Maths\nCA\nMarks Obtained : 60 / 25\nWeighted Marks : 60 / 25\nMid Term\nMarks Obtained : Awaited / \nWeighted Marks : Awaited / 20\nQuiz\nMarks Obtained : 5 / 10\nEnd Term');
    assert.deepEqual(p.courses[0].components.map(c => [c.label, c.scored, c.weight, c.problem || '']), [['CA', null, 25, 'Above its maximum of 25'], ['Mid Term', null, 20, '']]);
    assert.deepEqual(p.unread.map(u => u.text + ', ' + u.why), ['Marks Obtained : 1 / 2, no course above it', 'Quiz, 5 / 10, the Weighted Marks line is missing', 'End Term, no marks under it']); assert.deepEqual(R.readPortal(''), { courses: [], unread: [] });
});
console.log(`${passed} passed, ${broken} failed`);
process.exitCode = broken ? 1 : 0;
