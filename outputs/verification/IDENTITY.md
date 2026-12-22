# Study Schedule Pro
A local-first academic planner for students managing coursework, exams, grades and attendance. Today answers what to study next. Plan combines a weekly timetable, tasks and timed study with academic records. Review closes the loop with retrieval practice and measured progress. Preserve the four destinations, fast text capture, flexible subjects and weekly targets, 30/12/5 Lobdell cycle, detailed academic calculators and Hub interoperability. A student should be able to study immediately with no account or setup.

The submitted file is a browser-saved HTML snapshot. Inline CSS, classic JavaScript, DOM templates and event handlers layer v8 routing over v7 ranking and SRS and earlier scheduling, settings and logging engines. Local Chart.js loads on demand. Adjacent Hub scripts provide navigation, shared task sources, optional sync, notifications and service worker caching. These sibling apps are integration dependencies, outside the redesign.

Local dates, weekday slot arrays and adjustments live in scheduleState_v4 and custom day data. study_subjects_v1 drives allocation. todosState_v4 holds tasks, source dismissals, seconds per subject, streak and daily totals. lobdellState_v4 and activeTimer track timers. analyticsState_v4 stores sessions, daily history and reflection. exams_v1, marksState_v1, attendanceState_v1 and studypro_v7_srs hold academic records. settings_v4, v8_nav_prefs, last routes, theme and separate preference/history keys share origin-scoped localStorage. Preserve serialized shapes and legacy reads. A copied HTML does not contain the browser's storage.

## Pass 3 additions (additive; legacy keys and shapes preserved)

### New `localStorage` keys (registered in `src/data.py`)
- Arrays: `study_sessions_v1` (session ledger), `study_links_v1` (links and timed dismissals), `study_recent_v1` (up to 60 recently opened/used items), `study_week_reviews_v1` (saved weekly reviews archive), `study_log_checks_v1` (resolved/ignored log check entries).
- Objects: `study_ledger_meta_v1` (ledger migration version and current week start), `study_task_prefs_v1` (sort, saved views, weights, switches, `last`, `hintSeen`), `study_focus_prefs_v1` (`last`, `checkMin`, `rules`, `wake`, `sound`, `done`, `know`), `study_today_v1` (`{date, pick, notNow[], pins[]}`), `study_schedule_dates_v1` (dated overrides/blocks plus `confirmed` and `planned`), `study_term_v1` (terms, holidays, overrides), `study_live_session_v1` (active segmented timer session), `study_reviews_v1` (`{v: 1, rows: [], runs: []}` flashcard review log), `study_week_targets_v1` (`{[weekStart]: {[subjectId]: hours}}`).
- Existing/companion keys kept alongside the above: `study_data_recovery_v1` (quarantine for malformed records), `exam_view_v1` (saved exam sort), `study_custom_timer`, `themeMode` (read/written alongside `theme` and `settings_v4.themeMode`), and sibling Hub key `budget_v1` (referenced by Tasks undo for budget items).

### Device-only IndexedDB store (never syncs)
- `study_device_v1` (object store `values`): `id` (device id), `pending` (unsynced row ids for `study_sessions_v1`, `study_links_v1`, `study_reviews_v1`), `points` (restore points, last 10), `lastDownload`, `firstSeen`, `f09-groups` (Analytics collapsed groups), `f10-before-weeks` (pre-migration `analyticsState_v4`), `snapshot-marks-<timestamp>`, `snapshot-planned`, `before-F03-todosState_v4`, `before-F03-templates`.

### Added `settings_v4` fields
- `planning` (including `hideExams`), `todayTiers`, `streakMinMinutes`, `focusMethod`, `weeklyTargetMode`, `studyHoursPerCredit`, `goalPins`, `restDays`, `smartRules`, `cards`, `logChecks`, `hideCatchUp`, `learnPlaces`, and `setup` (`{started?, skipped?}`).
