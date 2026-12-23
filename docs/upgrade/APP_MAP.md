# Regression inventory
One document. Select a main destination, then a section where applicable. Dialogs return to their owning view. File names in before/ and after/ use theme-width-section.png.

|ID|Screen|Module (`src/`)|Flows|
|---|---|---|---|
|F01|Today · today|`today.js` → `Study.home`|Read ranked hero action + queue of four (with reasons, length and tier switch) → Start/Done/Check in/Review in place, Quick 25, Change subject, Not now, reorder, facts line, goal popover, setup card, or typed capture.|
|F02|Plan · schedule|`schedule.js` → `Study.schedule`|Week strip with real dates, List & Hours views → inline add/edit, typed/pasted lines, tap free time, copy day, dated skip/shift/buffer/outcome, Plan my week (accept/edit/drop/split), weekly rule prompts, calendar ICS export and print.|
|F03|Plan · todos|`tasklist.js` → `Study.tasks`|Typed add line with chips/repeats → Do next, Waiting, Later groups, inline edit, subtasks/links/dependencies/reminders, overdue banner, saved views, bulk select, Fit today/Place, Hub task tick-through and undo.|
|F04|Plan · timer|`session.js` → `Study.session`, `Study.scene`|Start strip with method/length/reason → live segmented session, switch subject, distractions, marks/laps, wake lock, return-after-sleep sheet, single Finish strip with topic confidence and undo, plus full-screen Focus overlay.|
|F05|Plan · exams|`exams.js` → `Study.exams`|Typed composer, component chips, datesheet paste → readiness with free hours and marks need, sorts (incl. Needs attention), in-place edit, topics checklist, study plan preview and repair, post-exam rating and Add reappear exam.|
|F06|Plan · attendance|`attendance.js` → `Study.attendance`|Schedule-derived check-in and Confirm day → course rows with skip budget/outlook/marks table row, Plan absence (emits Attend badges), portal sync preview, extra classes, course history, duty leave and archive.|
|F07|Plan · marks|`marksrules.js`, `marks.js` → `Study.marksRules`, `Study.marks`|Unified term/course ledger with portal paste preview, inline scores/credits/actual grades, LPU pass/fail & TGPA/CGPA rules, aim planning, saved plans, retake attempts, grade band rules and migration review.|
|F08|Review · srs|`cards.js`|Inline composer and paste list → deck rows, search, move/multi-select, Memory (FSRS) or Classic timing, exam-fit scheduling, catch-up strip, focused run sheet with rating drag/keys/Undo and review time in ledger.|
|F09|Review · analytics|`insights.js` → `Study.f09`|Answer panel with behind-target sentence, subject rows and catch-up draft → HTML Week/Habits/Goals charts with tables, ledger-based totals, deadlines editable in place, CSV/text/print report export.|
|F10|Review · logs|`logbook.js` → `Study.logbook`|Check your record (missed block, overlap, long session, Ignore) → searchable timeline, Log time sheet (`Study.logbook.open`), inline Correct/Remove with undo, notes, daily review, versioned weekly review with target proposals, distractions and milestones.|
|F11|Settings · settings|`setup.js` → `Study.setup`, `Study.backup`|First-run setup card and paste draft → Subjects with rename/merge/remove/Subject page, Term dates/holidays/overrides, Study targets & smart rules, Appearance, Reminders, Timer & schedule, Sections, Backup & restore points, Search.|
|F12|Global|`finder.js` → `Study.finder`|Unified palette/capture on every width (`Search study`, Ctrl/⌘+K, Today field, `#capture?q=`) → readings, records, commands, settings, Actions key (→), learned places with Forget, `G` sequences, hashes, scroll/open restore, arrange panel, theme System mode and live `?` help.|

### Pass 3 shared layer
- `connect.js`: `Study.read`, `write`, `uid`, `version`, `on`, `quietly`, `track`, `device` (`get`, `set`, `id`), `tick`, `onRefresh`, `refresh`, `undo` (`run`, `last`, `list`), `settings`, `places`, `subjects`, `week`, `parseDay`, `sessions`, `links`, `isRest`, `streak`, `giveIds`, `start`.
- `planner.js`: `Study.planner`, `targets`, `taskWeights`, `taskOrder` (extended by `tasklist.js`), `today`, `recommend`, `records.block`.
- `capture.js`: `Study.capture`, `Study.ui.chips`.
- `surfaces.js`: `Study.ui`, `records` (`subject`, `task`, `exam`, `deadline`, `note`, `card`, `course`, `mark`, `topic`, `term`, `session`, plus `block`), `record`, `onOpen`, `open`, `featureName`, `back`, `links.chips`, `actions`, `facts`, `commands`, `keys`, `search`.
- `kit.js` & `mount.js`: Tide Glass UI helpers (`Study.kit`), section mounting (`Study.sections`, `replaced`, `host`).
- `shell.js`: theme mode, section chrome and navigation helpers.

### Pass 4 changes to the map

|ID|What is different|
|---|---|
|F01|Names everything running now, overnight blocks included, splits the queue footer by what each link opens, and explains the Plan badge|
|F02|Copy day previews every block, buffers show their use, times can be extended, and the export dialog shows scope and time zone|
|F03|Defaults show as chips before saving, the earlier-task picker searches and refuses loops, and the archive has search|
|F04|The method and its steps always show, Take a break is on the page, and a start during a session switches with undo|
|F05|Unrated past exams sit in a compact list below the coming ones, and plan tasks name their exam|
|F06|A course joins Schedule only when the student links it, and archived courses are offered back|
|F07|Each row prints the total and the 30% line, attempts show used and left, and imports can be restored|
|F08|One rule for due cards, Undo of the last rating after a reload, and one edit form|
|F09|Counts sessions by run, places distractions by day, and opens the exact target field|
|F10|Removed sessions can be restored, reviews keep drafts, and empty lists name every filter|
|F11|Backups are compared record by record before anything changes, and one dialog lists what a rename touches|
|F12|Choices show as chips, unknown subjects get real options, the bell lists what is on, and "What you can type" is a guide|

Shared additions: `Study.sessions.count`, `runs`, `name`, `restore`; `Study.planner.active`, `nearClashes`, `typeLabel`, `load`, `waitsFor`; `Study.subjects.impact`; `Study.ui.say`, `fold`; `Study.weekStartDay`; `Study.session.methods`, `pickMethod`, `cycles`, `running`; `Study.tasks.counts`; `Study.cards.due`, `count`, `isDue`; `Study.marks.standing`; `Study.schedule.reminderPlan`; `Study.setup.focusTarget`.

### F04 full-screen Focus

Use F or Focus view from Timer. Choose the configured method or a preset, optionally choose an open task, and start. During a session, adjust sound, pause or resume, and attach or end a task independently of the interval. Exit with Escape or the close control. Return via F or the active session on Today. Check both full-screen completion and its Continue action.
