# Connections

This document maps how data moves between features today and how it should move after pass 3. Feature IDs come from `APP_MAP.md`. Audit IDs come from `rework/audit/`. `EC`, `EV` and `ES` IDs come from `rework/expect/`. Some audits number features differently in cross-references, so this document uses the `APP_MAP.md` numbers throughout.

## Entities and storage

### Current state

| Entity | Storage key | Identity today | Written by | Read by |
|---|---|---|---|---|
| Subject | `study_subjects_v1` `[{code, weeklyHours}]` | `code` string | F11 `saveSubjects` | All features, through the load-time `subjectList` and `allocation` |
| Subject colour | `subjectColors_v1` | `code` string, else list index | No reachable UI (F11-B3) | `subjectColorFor` |
| Schedule block | `scheduleState_v4.slotsByDay[day][]` | Weekday and array index | F02 | F01, F02, F12 ICS export |
| Block skips and adjustments | `scheduleState_v4.skippedSlots`, `.adjustments`, `.bufferChoices` | `day-index`, undated | F02 | F01, F02 |
| Block to task placement | `studypro_v7_planned` `{slotKey: [todoId]}` | DOM slot key, falls back to `slot-<Date.now()>` | F02 drag and drop | F02 `v7DecoratePlannedBlocks` |
| Task | `todosState_v4.todos[]` | Numeric `id`, subject by string | F03, F01 capture, F05 plans, Hub bridges | F01, F03, F04, Hub apps, push digest |
| Task timer | `activeTimer`, `todo.accumulatedSeconds` | Task `id` | F03, F04 | F03, F04 |
| Subject time this week | `todosState_v4.allocation[code].studied` | `code` string | `commitStats` | F01, F09 |
| Study time today | `todosState_v4.todayStats` | Date string | `commitStats`, `changeTaskCompletion` | F01, Hub index, Hub gate push |
| Session, store A | `analyticsState_v4.currentWeekSessions[]`, `.dailyHistory[]` | None | `addSession` | F09, F10 |
| Session, store B | `studypro_v7_session_history[]` | None | `captureSession` hook | F01 ranking, F09 |
| Session, store C | `timerHistory_v1[]` | None | `addToTimerHistory` (task timer only) | F10 |
| Session, store D | `hourlyStudyData_v1` | `date-hour` | `recordStudyHour` (task timer only) | F09 |
| Session note and rating | `todo.sessionNotes[]` | Array position in the task | F04 `saveSessionNotes` | Nothing (F04-B10) |
| Focus timer state | `lobdellState_v4`, `study_custom_timer` | Singleton | F04 | F01, F04 |
| Exam | `exams_v1[]` | `id`, subject by string | F05 `addExam` | F05, Hub index, push digest and exam alerts |
| Exam topic | `exams_v1[].topics[]` `{name, done}` | Array index | F05 | F05 |
| Exam plan task | `todos[].examPlanId`, `.examPlanStep` | Exam `id` | F05 `createExamStudyPlan` | F03, F05 |
| Deadline | `studypro_v7_deadlines[]` | `id`, subject by string | F09 smart section `v7AddDeadline` | F01 ranking `calcDeadline` |
| Attendance course | `attendanceState_v1.subjects[]` | `id`, free-text `name` | F06 | F06, Hub index, attendance push |
| Attendance class | `attendanceState_v1.timetable`, `.makeups` | Course `id` plus slot index | F06 | F06 `ttClassesOn` |
| Attendance mark | `.subjects[].history[]`, `.dayLog` | Date plus slot index | F06 | F06 |
| Marks course | `marksState_v1.semesters[].subjects[]` | `id`, free-text `name` | F07 | F07 |
| Marks component | `.subjects[].components[]` | `id`, type guessed from `label` | F07 | F07 |
| Marks attempt | None | Retake mode reuses the components (F07-8) | F07 | F07 |
| Deck | `studypro_v7_srs` `{[code]: {...}}` | `code` string as object key | F08, F01 capture | F01, F08, `hub-nav.js`, push digest |
| Flashcard | `studypro_v7_srs[code][id]` | `id` inside the deck | F08 | F01, F08 |
| Card review | None (F08) | Only the card's next state survives | F08 | None |
| Note | `quickNotes_v1[]` | `id`, subject by string | F10 | F10 |
| Distraction | `distractions_v1` `{count, date, log[]}` | None, cleared daily | F04 | F04, F10 |
| Daily and weekly review | `dailyReviews_v1`, `analyticsState_v4.weeklyReview` | Date, singleton | F10 | F10 |
| Targets | `study_subjects_v1[].weeklyHours`, `settings_v4.weeklyGoal`, `settings_v4.dailyGoalByDay`, `weeklyGoals_v1` | Four separate stores (F09-2) | F09, F11 | F01, F09, F11 |
| Settings | `settings_v4` and loose keys in `IDENTITY.md` | Singleton | F11 | All |

### External readers

These sibling apps read study keys directly, so their shapes must stay stable.

| Reader | Keys |
|---|---|
| `outputs/index.html` | `todosState_v4`, `attendanceState_v1`, `exams_v1`, `settings_v4` |
| `outputs/Procrastination-Hub.html` | `todosState_v4.todayStats`, `settings_v4` daily goals |
| `outputs/push-client.js` | `todosState_v4`, `exams_v1`, `attendanceState_v1`, `studypro_v7_srs` |
| `outputs/hub-nav.js` | `studypro_v7_srs` |

### Identity problems

- `code` is both the label and the foreign key, so a rename orphans tasks, exams, decks, notes and history (F11-2).
- `commitStats` ignores a subject missing from `allocation`, so time on a task with a renamed subject is lost from every store except store B.
- A block has no stable id, so a reorder moves its skip and adjustment to another block.
- A block has no subject field, so Today cannot match the block to a subject (F01-6).
- Exam topics have no id, so nothing can link to them.
- Attendance and marks courses never refer to `study_subjects_v1` (F06, F07).

### Additive target shapes

Each row keeps every existing field and value.

| Entity | Added fields or key |
|---|---|
| Subject | `id`, `name`, `color`, `credits`, `type`, `aliases[]`, `archived` |
| Schedule block | `id`, `subjectId`, `kind` (`class`, `study`, `revision`, `other`), `room`, `source`, `dates` for one-off blocks |
| Task | `subjectId` |
| Exam | `subjectId` |
| Exam topic | `id` |
| Deadline, note | `subjectId` |
| Attendance course | `subjectId` |
| Marks course | `subjectId`, `attempts[]` |
| Marks component | `role` (`attendance`, `ca`, `mte`, `ete`, `practical`) |
| Flashcard | `createdAt`, `noteId` |
| Session | New key `study_sessions_v1` |
| Explicit link | New key `study_links_v1` |
| Card review | New key `study_reviews_v1` |

The new key names are proposals. The foundation wave fixes the final names and adds them to `IDENTITY.md`.

## Data flow map

Connection types used below.

| Type | Meaning |
|---|---|
| Live | Both features read one record |
| Derived | The app computes the value and recomputes it when the source changes |
| Suggested | The app proposes a change and the student accepts it |
| Explicit link | The student or a create action stores a link that can be removed |

| From | To | Data | Exists today | Should be |
|---|---|---|---|---|
| F11 Subjects | F01, F03, F04, F05, F08, F10 | Code, target, colour | Partial, by string with a reload | Live |
| F11 Subjects | F02 Schedule | Subject of a block | No | Live |
| F11 Subjects | F06 Attendance | Course identity | No | Live |
| F11 Subjects | F07 Marks | Course identity, credits | No | Live |
| F02 Schedule | F06 Attendance | Today's classes | No | Derived |
| F02 Schedule | F01 Today | Current and next block | Partial, text only | Live |
| F02 Schedule | F04 Focus | Subject and length of the current block | No | Derived |
| F02 Schedule | F09 Analytics | Planned hours per subject | No (F02-15) | Derived |
| F02 Schedule | F03 Tasks | Free gaps for a task | Partial, fragile drag store | Suggested, then explicit link |
| F03 Tasks | F01 Today | Due and overdue tasks | Partial, count and title | Live |
| F03 Tasks | F04 Focus | Task being timed | Partial, one way (F04-8) | Explicit link on the session |
| F03 Tasks | F01 ranking | Due dates | No (F01-B3) | Derived |
| F04 Focus | F09, F10 | Session time | Partial, four stores (F09-4) | Live from the ledger |
| F04 Focus | F03 Tasks | Actual minutes against estimate | Partial | Derived |
| F04 Focus | F10 Logs | Rating, note, distractions | No (F04-16) | Live |
| F05 Exams | F01 Today | Next exam, readiness | No (F05-13) | Live |
| F05 Exams | F01 ranking | Exam dates | No (F01-B3) | Derived |
| F05 Exams | F02 Schedule | Exam on its date | No (F05-13) | Derived |
| F05 Exams | F03 Tasks | Study plan | Partial, stale after a date edit (F05-10) | Explicit link |
| F05 Exams | F07 Marks | Paper and component | No (F05-12) | Explicit link |
| F07 Marks | F05 Exams | ETE marks needed | No | Derived |
| F05 Topics | F08 Flashcards | Cards for a topic | No (F08-11) | Explicit link |
| F05 Topics | F03 Tasks | Task for a topic | No (F03-15) | Explicit link |
| F06 Attendance | F07 Marks | Attendance component | No | Suggested |
| F06 Attendance | F01 Today | Courses below goal | No (F06-15) | Derived |
| F08 Flashcards | F01 Today | Cards due | Yes | Live |
| F08 Flashcards | F04, F09 | Review time | No | Live from the ledger |
| F10 Notes | F03, F05, F08 | Source note | No (F10-2) | Explicit link |
| All records | F12 Palette | Search results | No (F12-3) | Live |

### Target graph

```
                      Subject registry (F11)
        ┌──────────┬────────┼─────────┬──────────┐
        v          v        v         v          v
   Schedule     Tasks     Exams   Attendance   Marks
     (F02)      (F03)     (F05)     (F06)      (F07)
       │          ^        │  ^       │          ^ │
       │ classes  │ plan   │  │ need  │ suggested│ │
       ├──────────┼────────┼──┼──────>│──────────┘ │
       │ gaps     │        │  └────────┼────────────┘
       └─────────>┤<───────┤ topics    │
                  │        v           │
                  │   Flashcards (F08) │
                  v        │           │
              Focus (F04)  │           │
                  └───┬────┘           │
                      v                │
              Session ledger           │
                 │         │           │
                 v         v           v
         Analytics, Logs     Today (F01)
            (F09, F10)       reads every record

         Command palette (F12) searches every record
```

## Manual carrying today

| # | What the student carries by hand | From → To | Audit IDs |
|---|---|---|---|
| M-1 | Retypes each subject name when adding an attendance course | F11 → F06 | F11-1, F06-1 |
| M-2 | Retypes each subject name and credits in Marks | F11 → F07 | F11-1, F07-13 |
| M-3 | Repeats a rename in every feature | F11 → all | F11-2 |
| M-4 | Rebuilds the class timetable inside Attendance, about 50 actions for 25 periods | F02 → F06 | F06-3 |
| M-5 | Types the number of future classes to project attendance | F02 → F06 | F06-4 |
| M-6 | Reads the attendance percentage and types attendance marks | F06 → F07 | F07 data notes |
| M-7 | Keeps exam dates and marks components in step from memory | F05 → F07 | F05-12 |
| M-8 | Works out the ETE marks needed to pass or reach a grade | F07 → F05 | F07-6, F07-B7 |
| M-9 | Retypes an exam as a deadline to change the recommendation | F05 → F01 | F01-B3 |
| M-10 | Retypes a task due date as a deadline for the same reason | F03 → F01 | F01-B3 |
| M-11 | Adds exam blocks to the schedule by hand | F05 → F02 | F05-13 |
| M-12 | Edits every plan task after an exam date moves | F05 → F03 | F05-10 |
| M-13 | Finds and deletes plan tasks after deleting an exam | F05 → F03 | F05-11 |
| M-14 | Sums planned hours per subject and compares them with targets | F02 → F11 | F02-15 |
| M-15 | Finds free gaps by eye and places tasks in them | F02 → F03 | F02-12, F03-15 |
| M-16 | Picks the subject again when a scheduled block starts | F02 → F04 | F01-6, F04-1 |
| M-17 | Logs flashcard review as separate study time | F08 → F04 | F08 data notes |
| M-18 | Logs a forgotten session against now, then remembers the real time | F04 → F10 | F09-8, F04-9 |
| M-19 | Retypes exam topics as tasks and as cards | F05 → F03, F08 | F03-15, F08-11 |
| M-20 | Copies a note into a card or a task | F10 → F08, F03 | F10-2, F08-11 |
| M-21 | Re-selects the subject on arrival in Flashcards, Exams and Tasks | F01 → all | F08-3, F03-4 |
| M-22 | Reconciles four weekly targets and four session totals | F09 ↔ F11 | F09-2, F09-4, F11-9 |
| M-23 | Remembers low attendance, because no other view shows it | F06 → F01 | F06-15 |
| M-24 | Writes down the first attempt before entering a retake | F07 → outside the app | F07-8 |

## Missing connections

Every connection follows these common rules.

- The student sees where a value came from through a source chip that opens the source.
- An automatic value can be overridden, and the override is labelled.
- Unlinking keeps both records.
- A connection never deletes or overwrites a record the student entered.
- Completion times, logs and grades never change automatically.
- Every write runs through the shared undo.

### Priority

| Priority | Connections |
|---|---|
| Must | C-1 to C-12 |
| Should | C-13 to C-19 |
| Could | C-20 to C-23 |

### C-1 Subject registry (must)

| Field | Spec |
|---|---|
| Links | One subject record to every feature |
| Direction | F11 → all |
| Trigger | Live |
| Student sees | One subject list, with the same name and colour in every picker, and "Add subject" inside each picker |
| Visible and reversible | Subject page lists linked courses, exams, decks and tasks, each with Unlink. Rename has undo |
| Must never | Merge two subjects without confirmation, drop time from an orphan subject, or delete linked records with the subject |
| Fixes | F11-1, F11-2, F11-3, F11-7, F11-8, M-1, M-2, M-3 |

Rename steps

1. `subjects.rename(id, newCode)` checks that the new code is free.
2. A dialog lists the affected record counts by feature.
3. One transaction updates `code` and appends the old code to `aliases[]`.
4. The transaction rewrites the subject string in tasks, exams, deadlines, notes, all session stores and `subjectColors_v1`.
5. The transaction moves the `studypro_v7_srs` deck key and the `allocation` entry, including `studied`.
6. An attendance or marks name changes only when its leading code equals the old code.
7. The app updates `subjectList` and `allocation` in place, then refreshes pickers, CSS and capture aliases.

Delete steps

1. The dialog shows linked record counts.
2. The student picks Archive, Move records to another subject, or Remove subject only.
3. Archive is the default. It hides the subject from pickers and keeps history.

Migration from code strings

1. Save a snapshot of every affected key.
2. Give each `study_subjects_v1` row an `id`. Leave `code` and `weeklyHours` unchanged.
3. Add `subjectId` beside the existing string on an exact match, ignoring case and outer spaces.
4. Match attendance and marks names on the text before the first `:`, as `marksCode` does.
5. Send near matches and unmatched strings to a "Link these subjects" review. Do not guess.
6. Offer schedule blocks as suggestions, because `activity` is free text.
7. Create an archived subject for an unmatched string only if the student accepts it.
8. Keep `Other` as a reserved subject with a fixed id.
9. Run the migration again safely, because rows that already have an `id` or `subjectId` are skipped.
10. Roll back by restoring the snapshot. Legacy code ignores the added fields.

Two devices can migrate before they sync. The first `id` must therefore be deterministic from the normalised code, so both devices produce the same value. A rename never changes the `id`. Subjects created after migration get a random `id`, so a reused code cannot collide with a renamed subject.

### C-2 Session ledger (must)

| Field | Spec |
|---|---|
| Links | Focus, task timer, capture log, card review → Analytics, Logs, Today, Tasks |
| Direction | F01, F03, F04, F08 → F01, F03, F09, F10 |
| Trigger | On action, when a session ends or is logged |
| Student sees | One session list with subject, task, exam, start, length, rating, note and distractions |
| Visible and reversible | Each session shows its source. Add, correct and remove have undo |
| Must never | Count one session twice, drop time for an unknown subject, or hide a correction |
| Fixes | F04-3, F04-4, F04-9, F04-16, F09-4, F09-8, F09-9, F10-1, M-17, M-18, M-22 |

- `commitStats` becomes a wrapper over `sessions.add`.
- `addSession`, `captureSession`, `addToTimerHistory` and `recordStudyHour` become projections written from the ledger.
- `todayStats.studied` keeps its shape, because the Hub index, Hub gate and push client read it.
- The backfill reads stores A, B and C, then merges rows with the same subject, near-equal start and equal length.
- The v7 `migrate` function multiplies store A durations by 60, although `addSession` already stores seconds. The backfill must prefer store A and discard inflated store B copies.
- Store D has counts without subjects, so it stays as legacy history and never creates sessions.
- Week totals derive from `settings_v4.weekStart`. `resetWeek` stops being required for a new week and stops deleting history (F10-4).

`CLAUDE.md` locks records of what happened, but F04-9 and F10-1 ask for correction. The proposal is an append-only correction. The original values stay in `corrections[]`, the row shows "Corrected", and totals use the corrected values. The user confirmed on 2026-12-22 that corrections are allowed.

### C-3 Schedule → attendance check-in (must)

| Field | Spec |
|---|---|
| Links | Class blocks to attendance courses |
| Direction | F02 → F06 |
| Trigger | Derived for each date |
| Student sees | Today's classes with Present, Absent, Duty leave and Cancelled, with no second timetable |
| Visible and reversible | Each class shows "From schedule". "Not tracked" removes the block from check-in |
| Must never | Mark attendance by itself, change `history[]` after a timetable edit, or remove an existing attendance timetable |
| Fixes | F06-3, F06-4, F06-8, M-4, M-5 |

- `ttClassesOn(key)` is the only insertion point.
- A day with entries in `attendanceState_v1.timetable` keeps using them until the student accepts "Use schedule".
- A derived class carries the block `id`. It needs a slot range apart from array indexes and from `TT_MAKEUP_SLOT0` (100000 and above).
- `dayLog` and `history[]` store the block `id` beside the legacy `slot`.
- A mark on a course card resolves to today's class first, so check-in cannot count it again (F06-8).
- Future class counts come from class blocks up to the term end, minus holidays (EC-5).
- A one-time import can also create class blocks from an existing attendance timetable.

### C-4 Exam ↔ marks component (must)

| Field | Spec |
|---|---|
| Links | An exam to one marks component or retake attempt |
| Direction | F05 ↔ F07 |
| Trigger | Explicit link, suggested from subject and `kind` (`ca1`, `mid`, `end`) |
| Student sees | "ETE needed" on the exam card, the exam date on the component, and "Enter marks" after the exam |
| Visible and reversible | Link chip on both sides with Change and Unlink |
| Must never | Write a score from the exam rating, overwrite an entered score, or replace a first attempt |
| Fixes | F05-12, F07-6, F07-8, F07-B7, M-7, M-8, M-24 |

"ETE needed" follows the LPU rules in `CLAUDE.md`.

- The value is the larger of the marks needed for a total of 40 and the marks needed for the 30% rule.
- The 30% rule passes through ETE alone or through ETE and MTE combined, so the app uses the easier of the two paths.
- The card names the binding rule and shows the target grade value beside the pass value.
- The combined method (raw marks or weightage) comes from a setting, and the card shows which method applies.
- Practical papers show their own 30% requirement.
- The card says "Not reachable" when the need exceeds the paper maximum.
- Missing components appear as assumptions, such as "assumes CA 2 is 0".
- A retake writes to `attempts[]`, and the first attempt stays stored.

`marksPassFailVerdict` gives a verdict only after the ETE is entered, so the need calculation is new work. It also depends on fixes for F07-4 and F07-B1.

### C-5 Exam ↔ study plan tasks (must)

| Field | Spec |
|---|---|
| Links | An exam to its plan tasks |
| Direction | F05 ↔ F03 |
| Trigger | On action to create, suggested on a date edit |
| Student sees | A plan preview before creation, and "Move 3 open tasks?" after a date edit |
| Visible and reversible | Task shows its exam chip. Unlink keeps the task |
| Must never | Move a completed task, move a task whose date the student changed, or delete tasks with the exam without a choice |
| Fixes | F05-8, F05-9, F05-10, F05-11, M-12, M-13 |

- `examPlanId` and `examPlanStep` stay as legacy reads.
- An existing user task joins a plan only when the student accepts it (F05-B10).
- Exam deletion offers Keep tasks and Remove open tasks.

### C-6 Exam topics ↔ flashcards ↔ tasks (must)

| Field | Spec |
|---|---|
| Links | A topic to cards, tasks and notes |
| Direction | F05 ↔ F08, F05 ↔ F03, F05 ↔ F10 |
| Trigger | Explicit link, or automatic link when the item is created from the topic |
| Student sees | Topic row with due cards, open tasks, and the actions Review, Add card and Add task |
| Visible and reversible | Chips on each item with Unlink |
| Must never | Tick a topic because its cards or tasks are done, or delete cards with a topic |
| Fixes | F03-15, F05-6, F08-11, M-19 |

- Topics need stable ids first.
- The app can suggest "Mark topic done" when all linked tasks are complete.

### C-7 Schedule gaps ↔ tasks and revision (must)

| Field | Spec |
|---|---|
| Links | A task or exam topic to a dated block |
| Direction | F02 ↔ F03, F02 ↔ F05 |
| Trigger | Suggested, then explicit link on acceptance |
| Student sees | Free gaps with "Fits: DBMS problem set, 45 min", a preview, and Accept or Change |
| Visible and reversible | Pending proposals read `Suggested`. Accepted blocks live in `study_schedule_dates_v1.days[date].blocks[]` with `source: "auto"`, `locked: false` and an `Auto` label. Remove returns the task to unplaced |
| Must never | Place a block over a class, move a block the student made, or repeat a one-off block each week |
| Fixes | F02-12, F02-15, F03-15, F04-13, M-15 |

- Placement needs dated blocks, because current slots only repeat by weekday (F02-20).
- Length comes from `P.left(task)` / `P.estimate(task)` (with `tasklist.js` overriding the base helpers in `planner.js`).
- `studypro_v7_planned` migration (`schedule.js`) moves only weekday-index keys (`/^[a-z]+-\d+$/`) — legacy `slot-<timestamp>` keys are ignored — resolving each to its next occurrence within 7 days and writing `{id: 'ln-pl-'+t+'-'+slot.id, type: 'task-block', from: {kind: 'task', id}, to: {kind: 'block', id: date+'~'+slot.id}, createdAt}` into `study_links_v1`. A snapshot is stored in `Study.device` key `snapshot-planned`, and `study_schedule_dates_v1.planned = 1` marks migration done. The old key stays readable.

### C-8 Deadlines, exams and tasks → recommendation (must)

| Field | Spec |
|---|---|
| Links | Exam dates, task due dates and the current block to the Today recommendation |
| Direction | F02, F03, F05 → F01 |
| Trigger | Derived on `study:change` |
| Student sees | A subject with every reason that affected it, such as "Exam in 3 days" |
| Visible and reversible | Reasons open their source. "Not now" and Change subject override it for the day |
| Must never | Start a session by itself, or hide why the schedule and the recommendation differ |
| Fixes | F01-1, F01-5, F01-6, F01-B3, M-9, M-10 |

- `calcDeadline` reads `studypro_v7_deadlines`, unfinished `exams_v1` and open task due dates.
- `studypro_v7_deadlines` stays editable and can be converted to an exam or a task.
- A current study block outranks the score, and the card says so.

### C-9 Attendance % → marks attendance component (must)

| Field | Spec |
|---|---|
| Links | An attendance course to the `attendance` component of a marks course |
| Direction | F06 → F07 |
| Trigger | Suggested when the percentage changes the suggested marks |
| Student sees | "Attendance 82% suggests 4 of 5", with Use and Edit, once a conversion table is set |
| Visible and reversible | Component shows From attendance or Entered. Unlink keeps the last value |
| Must never | Overwrite an entered score or present an unconfirmed conversion as an LPU rule |
| Fixes | M-6 |

The percentage to marks table is not in the project rules. The app shows the raw percentage until the student enters or confirms the table in settings.

### C-10 Today aggregation (must)

| Field | Spec |
|---|---|
| Links | All daily records to F01 |
| Direction | F02, F03, F04, F05, F06, F08 → F01 |
| Trigger | Live on `study:change` |
| Student sees | Now and next, classes to check in, due tasks, next exam with need, cards due, attendance risk and time studied |
| Visible and reversible | Each item can be acted on in place and opens its source |
| Must never | Show a stale copy, or keep its own record of another feature's data |
| Fixes | F01-1, F01-10, F05-13, F06-15, M-23 |

### C-11 Analytics and logs → ledger (must)

| Field | Spec |
|---|---|
| Links | All totals, streaks and charts to one source |
| Direction | Ledger → F01, F09, F10 |
| Trigger | Derived |
| Student sees | The same weekly total everywhere, with "to date" labels on partial weeks |
| Visible and reversible | A chart segment opens the sessions behind it |
| Must never | Prune stored history to 14 days, or compare a partial week with a full week without a label |
| Fixes | F09-1, F09-2, F09-3, F09-4, F09-12, F11-9, M-22 |

- One weekly target is the sum of subject targets. `settings_v4.weeklyGoal` becomes a labelled override.
- One streak function replaces `updateStreak`, `calculateStreak` and the v7 ring, with its rule shown.

### C-12 Global search and commands (must)

| Field | Spec |
|---|---|
| Links | Every record and common action to one surface |
| Direction | All → F12 |
| Trigger | Live, on query |
| Student sees | Results grouped by type, with subject and date, on phone and desktop |
| Visible and reversible | Opening a result only navigates. Actions use the same undo as their feature |
| Must never | Delete from a result without a named dialog or undo, or change sibling app data |
| Fixes | F12-1, F12-3, F12-7 |

- `commandPaletteCommands` stays as the action source.
- Records come from a search provider registered by each feature.

### C-13 Schedule → focus (should)

| Field | Spec |
|---|---|
| Links | The current block to a session |
| Direction | F02 → F04 → F02 |
| Trigger | On action, Start on a block |
| Student sees | Subject and length filled in, then planned against actual time on the block |
| Visible and reversible | Session shows the block chip with Unlink |
| Must never | Mark a block as followed without a session or a tap |
| Fixes | F01-8, F02-18, F04-1, M-16 |

### C-14 Task ↔ session (should)

| Field | Spec |
|---|---|
| Links | A task to all sessions on it |
| Direction | F03 ↔ F04 |
| Trigger | Explicit link at start or later |
| Student sees | Actual against estimate, and past session notes on the task |
| Visible and reversible | Session task can be changed or cleared |
| Must never | Complete the task when the session ends |
| Fixes | F04-3, F04-8, F04-13, F04-16, F03-9 |

### C-15 Flashcard review → ledger (should)

| Field | Spec |
|---|---|
| Links | A review run to a session |
| Direction | F08 → F04, F09 |
| Trigger | On action, when a review run ends |
| Student sees | "12 cards, 9 min added to DBMS" with Undo |
| Visible and reversible | Session source is Cards. A setting turns this off |
| Must never | Add time while another timer already covers the same period |
| Fixes | F08 data notes, M-17 |

### C-16 Exam → schedule (should)

| Field | Spec |
|---|---|
| Links | An exam to its date on the schedule |
| Direction | F05 → F02 |
| Trigger | Derived |
| Student sees | A read-only exam block, and a warning on clashes |
| Visible and reversible | Block opens the exam. A toggle hides exams |
| Must never | Write a repeating slot into `slotsByDay` |
| Fixes | F05-13, M-11 |

### C-17 Planned hours ↔ targets (should)

| Field | Spec |
|---|---|
| Links | Block hours to weekly subject targets |
| Direction | F02 ↔ F11 |
| Trigger | Derived |
| Student sees | "DBMS 4 of 6 h planned, 2.5 h done" beside the schedule |
| Visible and reversible | Tapping the row filters the blocks. "Set target to 4 h" has undo |
| Must never | Change a target because the plan changed |
| Fixes | F02-15, F02-16, M-14 |

### C-18 Exam result → marks → plan (should)

| Field | Spec |
|---|---|
| Links | An entered result to pass status, GPA and the next step |
| Direction | F07 → F05, F01 |
| Trigger | Derived, with suggested actions |
| Student sees | Updated need for the remaining papers, and "Add reappear exam" after a fail |
| Visible and reversible | Estimates are labelled. The reappear exam is created only on acceptance |
| Must never | Replace an actual grade with an estimate, or register a retake by itself |
| Fixes | F05-14, F07-8, F07-B10 |

### C-19 Attendance risk → schedule and exams (should)

| Field | Spec |
|---|---|
| Links | A course below goal to its next classes |
| Direction | F06 → F01, F02 |
| Trigger | Derived |
| Student sees | "Attend the next 4 classes", with those classes marked on the schedule |
| Visible and reversible | The badge opens the calculation. The goal is editable |
| Must never | Assume a future class was attended |
| Fixes | F06-4, F06-15, M-23 |

### C-20 Notes ↔ everything (could)

| Field | Spec |
|---|---|
| Links | A note to a task, exam topic, card or session |
| Direction | F10 ↔ F03, F04, F05, F08 |
| Trigger | Explicit link, or automatic link on "Make card" and "Make task" |
| Student sees | Source note on the card, and linked items on the note |
| Visible and reversible | Unlink on both sides |
| Must never | Change a card when its note changes |
| Fixes | F10-2, F08-11, M-20 |

### C-21 Weekly review ← all records (could)

| Field | Spec |
|---|---|
| Links | Ledger, tasks, attendance and exams to the review |
| Direction | F03, F05, F06, F09 → F10 |
| Trigger | Derived, then stored on save |
| Student sees | A filled review with facts, and next week's suggestions to accept |
| Visible and reversible | Saved reviews form an archive |
| Must never | Rewrite a saved review after a later correction |
| Fixes | F10-3, F10-4 |

### C-22 Holidays and term → schedule, attendance and plans (could)

| Field | Spec |
|---|---|
| Links | Term dates to class counts, blocks and plans |
| Direction | F11 → F02, F05, F06 |
| Trigger | Derived |
| Student sees | No check-in on a holiday, and "18 classes left" |
| Visible and reversible | A holiday can be removed or overridden for one class |
| Must never | Change attendance already marked on that date |
| Fixes | F02-20, F06-4 |

`rework/expect/core.md` rates term dates and holidays (EC-5) as a must. C-3 needs the term end and holiday list, so the coordinator should schedule that part with C-3.

### C-23 Distractions → session (could)

| Field | Spec |
|---|---|
| Links | A distraction to the running session |
| Direction | F04 → F09, F10 |
| Trigger | On action |
| Student sees | Distraction count per session and by hour |
| Visible and reversible | A distraction has undo and an optional reason |
| Must never | Lower a score without showing it |
| Fixes | F04-6, F04-B2, F10-5 |

## Journeys

Verification agents run these with disposable fixtures. Each journey passes when the connected steps work without retyping and the checks hold.

### J-1 Term setup

| Step | Features | Today | Connected version |
|---|---|---|---|
| 1. Enter 6 subjects with code, name, credits and target | F11 | Code and target only, save reloads the app (F11-1, F11-3) | One form or paste with a preview, no reload (C-1) |
| 2. Set term dates and holidays | F11 | Missing (EC-5) | Stored once (C-22) |
| 3. Enter the weekly timetable | F02 | No subject field and no repeat (F02-3) | Class blocks pick a subject |
| 4. Start attendance | F06 | Retype names and about 50 timetable actions (F06-3) | Courses and classes offered from steps 1 and 3 (C-3) |
| 5. Start marks | F07 | Retype names and credits (F07-13) | Term courses offered with credits and a component preset (C-1) |

Checks

- Each subject name is typed once.
- The same colour appears in F02, F03, F05, F06, F07 and F08.
- Undo after step 4 removes the created courses in place.

### J-2 Normal study day

| Step | Features | Today | Connected version |
|---|---|---|---|
| 1. Open Today | F01 | Exams, attendance and task dates do not affect the advice (F01-B3, F06-15) | One view with classes, tasks, exam, cards and risk (C-8, C-10) |
| 2. Check in to classes | F06 | Leave Today and maintain a second timetable (F06-3) | Mark each class on Today (C-3) |
| 3. Start the current block | F02, F04 | Pick the subject again (F01-6, F04-1) | Subject and length filled in (C-13) |
| 4. Finish with a rating and note | F04 | Subject sessions cannot be rated, notes are hidden (F04-4, F04-16) | Saved on the session (C-2) |
| 5. Review due cards | F08 | Review time is not counted | Time added once (C-15) |
| 6. Check totals | F09, F10 | Totals can disagree (F09-4) | Same total in F01, F09 and F10 (C-11) |

Checks

- One 25 minute session adds exactly 25 minutes to Today, Analytics, Logs and the Hub study total.
- The recommendation changes after step 4 without a reload.

### J-3 Exam from announcement to result

| Step | Features | Today | Connected version |
|---|---|---|---|
| 1. Add the end term for a subject | F05 | Nothing outside F05 shows it inside the app (F05-13) | Exam appears on Today and the schedule, with a suggested marks link (C-4, C-16) |
| 2. Add topics and create cards and tasks | F05, F03, F08 | Retype in three places (F03-15, F08-11) | Created from the topic row (C-6) |
| 3. Create the study plan | F05, F03 | Fixed steps with no preview (F05-8, F05-9) | Preview, then placement in free gaps (C-5, C-7) |
| 4. Exam date moves | F05 | Plan stays on old dates (F05-10) | Offer to move open, unedited tasks (C-5) |
| 5. See ETE marks needed | F05, F07 | No answer (F07-6) | Need and binding rule on the exam card (C-4) |
| 6. Enter the result | F07 | Separate entry with no link (F05-12) | "Enter marks" opens the linked component (C-4, C-18) |

Checks

- Completed plan tasks keep their dates after step 4.
- The need matches a hand calculation for theory, theory with practical, and practical-only courses.
- Unlinking the exam keeps the exam, the score and the tasks.

### J-4 Attendance danger

| Step | Features | Today | Connected version |
|---|---|---|---|
| 1. Miss two classes | F06 | Marked by hand against a separate timetable (F06-3) | Marked from schedule classes (C-3) |
| 2. Notice the risk | F01 | No warning outside F06 without paired push (F06-15, F12-9) | Risk shown on Today (C-10, C-19) |
| 3. Find classes needed | F06 | Type future class count (F06-4) | Count comes from the schedule and term dates (C-3, C-22) |
| 4. Plan to attend | F02 | No link | The needed classes are marked on the schedule (C-19) |
| 5. See the marks effect | F07 | Type attendance marks (M-6) | Suggested component value (C-9) |

Checks

- A cancelled class changes neither present nor total.
- Editing the timetable leaves past marks unchanged.
- An entered attendance score is never overwritten.

### J-5 Result day and GPA

| Step | Features | Today | Connected version |
|---|---|---|---|
| 1. Paste portal marks | F07 | Import replaces components and sets new subjects to 3 credits (F07-13) | Preview of changes, matched to subjects, with registry credits (C-1) |
| 2. Read pass or fail | F07 | The pass rule does not gate the grade (F07-B1) | Verdict names the rule that decided it (C-18) |
| 3. Enter actual grades | F07 | Manual grades exist, G and I are missing (F07-B4) | All grades available, actual grades labelled |
| 4. Read TGPA and CGPA | F07 | Shown in F07 | Same values wherever shown, marked estimated or actual |
| 5. Plan a reappear | F07, F05 | Retake destroys the first attempt (F07-8) | New attempt plus an optional linked exam (C-4, C-18) |

Checks

- CGPA is credit weighted over all terms and differs from the average of TGPAs in the fixture.
- The first attempt remains visible after a retake.
- Undo after the import restores the earlier components.

### J-6 Weekly review

| Step | Features | Today | Connected version |
|---|---|---|---|
| 1. Compare planned, done and target hours | F02, F09, F11 | Sum by hand across three totals (F02-15, F09-2) | One row per subject (C-11, C-17) |
| 2. Add a forgotten session | F10 | Cannot backdate, and no undo (F09-8, F09-9) | Add with a past start time (C-2) |
| 3. Write the review | F10 | Blank form and no archive (F10-3) | Facts filled in, then saved (C-21) |
| 4. Start the new week | F02, F10 | Manual reset destroys history (F10-4) | Week changes by date and history stays (C-2) |
| 5. Accept next week's plan | F02, F03 | Manual placement | Suggested placement with preview (C-7) |

Checks

- A session dated last Tuesday appears in last week's total only.
- All prior sessions remain after the week changes, in both Monday and Sunday week settings.

### J-7 Recovering from a bad week

| Step | Features | Today | Connected version |
|---|---|---|---|
| 1. Open the app after five missed days | F01, F03 | Overdue pile and a broken streak (F01-7) | Short summary of what changed |
| 2. Triage overdue tasks | F03 | Edit each task by delete and recreate (F03-1) | Bulk Move, Drop and Keep, with one undo |
| 3. Rebuild the plan | F02, F05 | Manual (M-12, M-15) | Suggested plan around classes and exams (C-5, C-7) |
| 4. Check attendance and exam needs | F06, F07 | Three separate checks | Risks listed on Today (C-4, C-19) |
| 5. Start small | F04 | Bare subject starts 47 minutes (F01-3) | Suggested short session with a visible reason (C-8) |

Checks

- No task moves before the student accepts the plan.
- One undo restores every moved task in place.
- The plan never overlaps a class.

### J-8 Correcting a mistake anywhere

| Step | Features | Today | Connected version |
|---|---|---|---|
| 1. Rename a subject | F11 | Orphans linked records and restarts week time (F11-2) | Rename reaches all records (C-1) |
| 2. Fix a session logged to the wrong subject | F10 | Sessions are read-only (F10-1) | Correct subject, with original kept (C-2) |
| 3. Fix a wrong attendance mark | F06 | Some paths use native dialogs (F06-5) | Change the mark in place |
| 4. Fix a task title and date | F03 | No edit (F03-1) | Inline edit, with time and subtasks kept |
| 5. Unlink the wrong exam from a component | F05, F07 | No link exists (F05-12) | Unlink keeps both records (C-4) |
| 6. Undo each step | All | Generic undo reloads the page | Undo restores in place and keeps scroll, view and timer |

Checks

- Counts of tasks, exams, cards, notes and sessions match before and after the rename.
- A running timer survives every undo.
- No native dialog opens during the journey.

## Shared layer requirements

One owner builds this layer before feature waves start. Feature waves use it and do not add private versions.

### Order

1. Backup compatibility and validators
2. Change events
3. Rerender coverage
4. Shared undo
5. Subject registry and migration
6. Session ledger and backfill
7. Link store
8. Dialog, sheet, popover and inline-edit primitives
9. Context navigation and search providers

Items 8 and 9 can run beside items 5 to 7.

### L-1 Storage and backup

- New keys need validators in `src/data.py` and shapes in `src/types.py`.
- `studyBackup.prepare` requires every key in `studyKeys` for a version 6 file. Adding a key would therefore reject existing version 6 backups.
- `prepare` must accept an older file with missing newer keys.
- After an older import, the app runs migration on the imported strings. The import preview lists new-key data that the older file does not contain.
- A failed write to any key rolls the whole transaction back.
- `sync-engine.js` syncs unknown keys by default. Migration must tolerate one key arriving before another.
- `push-client.js`, `hub-nav.js`, `index.html` and `Procrastination-Hub.html` keep reading the current shapes.
- `sync-engine.js` and the sibling apps stay unedited.

### L-2 Change events

```
study:change  detail { keys: string[], source: 'local' | 'remote' | 'undo' | 'migration' }
```

- The app wraps `Storage.prototype.setItem` and `removeItem` after `sync-engine.js` loads, then calls through to the sync version.
- The wrapper compares old and new strings and ignores equal values.
- It queues keys and emits once per microtask, so one legacy save produces one event.
- Legacy `saveX` functions need no edits.
- The app also listens to `storage` for other tabs and for the synthetic events from `sync-engine.js`. These emit with `source: 'remote'`.
- `trackers-sync` cannot serve this need, because its detail has no key.
- `loadMarksState`, `loadExams` and `calculateStreakOnLoad` save while loading. A batch flag must suppress events during `TRACKERS_SYNC_RERENDER`, so a listener cannot cause a loop.
- Listeners may render or recompute. They may not write the key that triggered them.

### L-3 Rerender coverage

`window.TRACKERS_SYNC_RERENDER(keys)` is the in-place refresh for undo, import and sync. These gaps need closing first.

| Gap | Effect | Requirement |
|---|---|---|
| `study_subjects_v1` calls `location.reload()` | Subject undo reloads | In-place registry refresh |
| `studypro_v7_*` keys have no loader | The next v7 `save()` overwrites restored data | Expose a v7 reload and register the four keys |
| No renderer for logs, analytics, notes, distractions, timer history, weekly goals, achievements, focus or colours | Restored data stays off screen | Register a renderer for each |
| Several loaders ignore a missing key | Undo to "absent" leaves stale memory | Reset to defaults when the key is null |
| `loadTodosState` skips subjects without a saved value | Old `studied` time stays | Zero `allocation` before loading |
| `study_custom_timer`, `dailyReviews_v1`, `activeTimer`, `v8_nav_prefs`, `sectionLayout_v1` are unmapped | No refresh | Map them, and never restart a running timer |
| New keys | No refresh | Register loader and renderer with the key |

### L-4 Shared undo

```
studyUndo.run(label, keys, fn)   -> { ok, undo }
```

- It extends `recoverableAction` in `src/safety.js`, which already snapshots keys and shows an Undo toast.
- Undo writes the snapshot, then calls `TRACKERS_SYNC_RERENDER(changedKeys)`. It replaces the current `location.reload()`.
- Undo keeps scroll position, focus, open view and the running timer.
- Undo refuses when a later edit changed the same keys, and it says so.
- Async actions and multi-step dialogs take the snapshot at commit time.
- A wrapper must cover the function that writes. `safety.js` wraps `copyDaySchedule`, but `executeCopyDay` does the write, so Copy Day has no undo (F02-4).
- Two layers must not show two toasts for one action.
- The session keeps a short undo history that the palette can open.

### L-5 Subject registry API

```
subjects.list({ archived })       subjects.get(id)
subjects.resolve(text)            -> { id, match: 'exact' | 'alias' | 'near' | 'none' }
subjects.add(fields)              subjects.update(id, fields)
subjects.rename(id, code)         subjects.archive(id)
subjects.usage(id)                -> counts per feature
subjects.move(fromId, toId)       subjects.remove(id)
subjects.picker(options)          -> shared picker with "Add subject"
```

- Every write runs in `studyUndo.run`.
- `subjectList` and `allocation` keep their object identity, because legacy code holds references to them.
- `resolve` returns near matches as suggestions only.
- `subjectColorFor` reads `color` first, then `subjectColors_v1`, then the palette. Existing colours stay stable after a reorder.
- Codes keep the current `saveSubjects` character rules, because legacy markup inserts codes into handlers.

### L-6 Session ledger API

```
sessions.add({ id?, subjectId, subject?, start, durationSec, source?, taskId?, examId?, blockId?, topicId?, groupId?, plannedSec?, segments?, fromPlan?, markers?, rating?, note?, distractions? })
sessions.correct(id, fields, options?)   sessions.remove(id)
sessions.get(id)                         sessions.day(session)   sessions.end(session)
sessions.list({ from?, to?, subject?, subjectId?, taskId?, examId?, source?, removed? })
sessions.totals({ from?, to?, subject?, subjectId?, taskId?, examId?, source?, removed?, by? })
sessions.total(filter?)                  // week ranges come from Study.week(date)
```

Stored row in `study_sessions_v1`

```
{ id, subjectId, subject, subjectText?, start, durationSec, plannedSec?, source,
  taskId?, examId?, blockId?, topicId?, groupId?, segments?, fromPlan?, markers?,
  rating?, note?, distractions[]?, createdAt, corrections[]?, removed? }
```

- `source` is one of `focus`, `task`, `log`, `cards` or `backfill` (`add` defaults to `'log'`). If `fields.id` already exists in the ledger, `add` returns the stored row without writing.
- `add` never rejects a positive duration because of its subject. An unknown subject goes to `Other`, keeps `subjectText`, and shows a prompt to link it.
- `correct` accepts an optional 3rd `options` arg (`{toast, message, also}`), supports `subject`, `topicId` and `distractions`, returns `{ok, undo?, problem?}`, and rejects `durationSec <= 0` or end time `> now + 60s`.
- `list` defaults `removed` to `false`; `totals` defaults `by` to `'subject'`.
- `add`, `correct` and `remove` update `allocation.studied`, `todayStats.studied`, `dailyHistory`, `currentWeekSessions` (store A), `v7.history` (store B) and `updateStreak()`. They do **not** recompute `timerHistory_v1` (store C) or `hourlyStudyData_v1` (store D).
- `remove` sets `removed` (timestamp) so the row stays hidden and recoverable.
- Backfill converts store B string timestamps to numbers (skipping rows matched in store A/C; dividing `durationSec` by 60 when divisible by 60).
- Any store that caps its rows keeps its cap. The ledger has no silent cap, and it reports storage pressure instead.

### L-7 Link store

```
links.add({ type, from: { kind, id }, to: { kind, id }, createdBy })
links.remove(id)      links.for(kind, id)      links.suggest(kind, id)
```

- Rows live in `study_links_v1` with `id`, `type`, `from`, `to`, `createdBy` and `createdAt`.
- `subjectId` stays on each record. The link store holds only links between other records.
- `examPlanId` and `studypro_v7_planned` stay as legacy reads and are copied into the store.
- A rejected suggestion is stored, so the app does not repeat it.
- Deleting a record leaves its links dormant, so undo restores them. A dormant link never renders as a dead chip.
- One shared chip component shows the link, opens the target and offers Unlink.

### L-8 Dialog, sheet and popover

- `EV-12` counts 32 native dialogs in the app, with 15 `confirm` calls and 17 `prompt` calls.
- The primitives replace all of them.

| Primitive | Use | Contract |
|---|---|---|
| `ui.confirm` | Destructive or wide changes | Names the item and the effect, returns a promise, Cancel has first focus |
| `ui.form` | Replaces `prompt` | Labelled fields, inline errors, keeps input after an error |
| `ui.sheet` | Quick work on phones | Full width at 390, side or centre panel at 820 and 1440 |
| `ui.popover` | Small choices near the source | Escape and outside tap close it |

- They follow `DESIGN.md` in light and dark.
- They reuse the focus trap, Escape handling and opener focus in `src/shell.js`.
- Callers must become async. A `confirm` inside a function wrapped by `recoverableAction` breaks its synchronous snapshot, so each such caller moves to `studyUndo.run` at the same time.
- Reversible actions use undo and skip the confirmation.

### L-9 Inline edit

- `ui.inlineEdit(el, { get, set, validate, type })` turns a value into its field in place.
- Enter and blur save, and Escape restores.
- A rerender from sync must not discard an open field.
- Supported types are text, number, date, time, select and subject.
- Computed values and ids cannot use it. Their tooltip names the source.

### L-10 Context navigation

```
study.open({ feature, subjectId, kind, id, date, action })
```

- It uses `jump` in `src/shell.js`, then calls a handler registered by the feature.
- The handler selects the subject, scrolls to the item, marks it briefly and moves focus.
- Back returns to the origin with its scroll and filters.
- Opening a hidden section shows it for that visit, without a native dialog (F12-5).
- `handleDeepLink` accepts the same fields, and existing hashes keep working.
- A missing target shows "This item was removed" and stays on the feature.

### L-11 Search providers

- Each feature registers `search(query)` and returns `kind`, `id`, `title`, `subjectId`, `date` and `actions`.
- F12 merges, ranks and groups the results.
- Results open through `study.open`.
- `hub-nav.js` search stays separate. The app labels its own search clearly to resolve F12-7.

### Foundation tests

| Test | Pass condition |
|---|---|
| Migration on a legacy fixture | Every legacy field is unchanged, except for added fields |
| Migration run twice | The second run writes nothing |
| Migration rollback | Snapshot restore gives byte-identical keys |
| Version 5 and version 6 backup import | Both succeed without the new keys |
| Rename with records in all features | No orphan, and time and card counts match |
| Rename to an existing code | Blocked with a merge offer |
| Ledger parity | Stores A to D match their former output for the same session, except for time legacy code dropped |
| Backfill with overlapping stores | Each real session appears once with the right length |
| Undo for each wrapped action | No page reload, and a running timer continues |
| Change events | One event per save, with no loop during load |
| Remote sync during an open edit | The open field keeps its text |
| Sibling apps | Study total, exams, attendance and decks still read correctly |

### Open questions

| Question | Behaviour until answered |
|---|---|
| Does "ETE + MTE combined" use raw marks or weightage? | Setting, with the method shown |
| What is the attendance percentage to marks table? | Show the percentage and suggest nothing |
| Does the 30% rule apply to retake papers? | Keep current behaviour and label it |
| How do practical subjects handle retakes? | Keep current behaviour |
| How many reappear attempts are allowed? | Keep the current default |
| Are GPAs rounded or truncated, and how are boundary totals graded? | Keep current behaviour |
| Can a student correct a logged session? | Yes, confirmed by the user on 2026-12-22. Append-only correction (C-2) |

## Pass 4 changes to the connections

| Connection | Change |
|---|---|
| C-1 | A rename also reaches schedule blocks, focus sessions, ratings and records that hold the code in another case. When storage runs out, nothing changes |
| C-2 | One session is one run, whatever records it. Time across midnight is split between the days, also in a correction |
| C-3 | Classes join an attendance course only after the student links it. Records from before keep their link |
| C-5 | Plan tasks carry the exam's name and follow its edits. A task the student already had stays when the exam is deleted |
| C-7 | Renaming a task renames its planned blocks |
| C-8 | An archived subject no longer counts as behind |
| C-13 | Starting a planned block from Today times its task |
| C-14 | A start names an open earlier task and offers to start that one |
| C-4, C-18 | Exams ask `Study.marks.standing` before offering a reappear |

