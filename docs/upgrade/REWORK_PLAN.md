# Rework plan · pass 3

This plan turns the twelve winners in `rework/JUDGEMENT.md` into one system. A builder can work from this file, `contracts.d.ts` and `DESIGN.md` alone. The one exception is the marks engine, whose worked cases stay in `rework/proposals/F07.md`.

| Section | Content |
|---|---|
| 0 | Shared conventions and additions to the shared layer |
| 1 | Feature specifications F01 to F12 |
| 2 | Data model |
| 3 | Planner, recommend, capture and marks engine |
| 4 | Conflict rulings |
| 5 | Editable and locked fields |
| 6 | Rejected ideas and unmet expectations |
| 7 | Build waves and file ownership |
| 8 | Acceptance checks and journeys |
| 9 | Questions for the user |

---

# 0 Shared conventions

## 0.1 Rules for every feature

- Every write to user data runs inside `Study.undo.run(label, fn)`. The label names the item, such as "Moved Stack lab to Fri".
- `fn` is synchronous. A dialog collects input first, and the write starts after it closes.
- Views redraw through `Study.on(keys, fn)`. A listener never writes the key that called it.
- A redraw keeps open fields, focus and scroll.
- Values the app computed carry a visible source. Proposals are hatched and say "Suggested" or "Auto". Accepted values are solid.
- No feature places, moves, logs or marks anything before the student accepts it.
- Every record chip carries `data-open="kind:id"`, so it opens its source.
- Subjects are stored as `subjectId` beside the legacy string. Both are written.
- New element ids and classes use the feature prefix, such as `f02-`. Legacy ids stay unique.
- Time uses `Study.ui.hours`, and dates use `Study.ui.date`. Counts use `Study.ui.plural`.

## 0.2 Containers

| Need | 390 px | 820 px and wider |
|---|---|---|
| One value | Inline edit through `data-edit` | Same |
| Two to eight choices | `ui.menu` or `ui.popover` | Same |
| A record with many fields | `ui.sheet` at full width | Row expands in place |
| A preview the student accepts | `ui.sheet`, with actions fixed at the foot | `ui.sheet` with `kind: 'panel'` at the side |
| A wide or destructive change | `ui.confirm`, with Cancel focused first | Same |

- Touch targets are at least 44 px. The phone navigation never covers the last row.
- At 390 px no page scrolls sideways. Tables become stacked rows.
- Escape closes the top layer only. Focus returns to the opener.

## 0.3 Common states

Feature sections list only what differs from this table.

| State | Behaviour |
|---|---|
| Empty | One sentence says what belongs here, with one primary action |
| Loading | Stored data renders in the first paint. Work over 200 ms keeps the old value and shows "Updating" |
| Field error | The message sits under the field, and the input stays |
| Write refused | `undo.run` returns `ok: false`, and an error toast shows `problem` |
| Undo refused | The toast says that a later change affects the same field, and nothing changes |
| Missing record | "This item was removed" appears, and the page stays usable |
| Success | The changed row pulses once through `studyPulse`, and the toast offers Undo |
| Reduced motion | The change appears at once without movement |

## 0.4 One problem, one primary place

Each problem has a stable key. Its suggestion controls appear only in the primary place. Other places may show the fact with a link.

| Problem | Key | Primary place | Elsewhere |
|---|---|---|---|
| Overdue task needs a date | `overdue:<taskId>` | F03 banner | F01 lists the task itself and "3 more overdue" |
| Exam plan is short or broken | `exam-plan:<examId>` | F05 row | F01 facts line links to it |
| Subject is behind | `behind:<subjectId>:<weekStart>` | F09 answer panel holds the catch-up plan | F01 offers Start only |
| Attendance risk | `attendance:<courseId>` | F06 row | F01 facts line, F02 "Attend" badge |
| Planned block has no session | `unlogged:<date>:<blockId>` | F10 "Check your record" | Weekly review shows the count |
| Skipped or clashing study block | `replace:<date>:<blockId>` | F02 toast and block popover | None |
| Too many cards due | `cards-load:<weekStart>` | F08 catch-up strip | F01 shows the cards row |
| Weekly target may change | `target:<subjectId>:<weekStart>` | F11 Week plan | F10 review shows the same proposal and calls the same Accept |
| No recent backup | `backup` | F11 Data group | F10 review shows one line |

- "Not now" on an action, such as a task or subject, calls `Study.today.notNow(key)`. It lasts for today.
- "Not now" on a suggestion in this table calls `Study.links.dismiss(key, {until})`. The default is the end of today.
- A dismissed key hides the suggestion in every place until then. The underlying record stays visible.
- Today shows each task, exam, course and subject at most once.

## 0.5 Additions to the shared layer

The lead finishes these before wave 1. The names below are the contract, and the lead adds them to `contracts.d.ts`. The State column was read on 22 December 2026 from the working tree, while the lead was still building.

| ID | State | Addition | File | Contract |
|---|---|---|---|---|
| A-1 | Built | Ledger fields | `connect.js` | `sessions.add` also accepts `id`, `segments`, `groupId`, `topicId`, `fromPlan` and `markers`. An existing `id` returns the stored row and writes nothing |
| A-2 | Built | Ledger corrections | `connect.js` | `correct` also accepts `blockId`, `topicId` and `distractions`. Each correction stores the old values |
| A-3 | Partly built. `study_task_prefs_v1` and `study_focus_prefs_v1` are missing | Key registry | `data.py`, `types.py` | Every key in section 2.1 gets a validator, a line in `newer` and a refresh entry. Version 5 and 6 backups still import |
| A-4 | Built | Row ids | `connect.js` | A migration gives ids to subtasks, exam topics, blocks, attendance history, `dayLog` classes, distractions and daily reviews. New rows get an id when they are made. In-place undo needs an id on every array row |
| A-5 | Built | Sibling undo | `connect.js` | `undo.run(label, fn, {also})`. `also` is a function that reverses one sibling row, such as a `budget_v1` payment. It runs only when undo runs |
| A-6 | Built | Timed dismissal | `connect.js` | `links.dismiss(key, {until?: 'YYYY-MM-DD'})`. No date means forever. `dismissed(key)` reads the date |
| A-7 | Built | Settings setter | `connect.js` | `Study.settings.get(path)` and `Study.settings.set(path, value, label)`. It updates the live `settings` object and `settings_v4` with undo |
| A-8 | Partly built. Marks attempts are open | Record kinds | `surfaces.js` | `block`, `topic`, `term` and `course` attempts join `Study.records`. A dated block uses the id `<date>~<blockId>` |
| A-9 | Built | Record actions | `surfaces.js` | `Study.actions.register(kind, fn)` and `Study.actions.for(kind, id)` return `{id, label, letter, run, danger?, disabled?}` rows. More buttons, F12 rows and `ui.menu` share them |
| A-10 | Built | Record facts | `surfaces.js` | `Study.facts.register(kind, name, fn)` and `Study.facts.for(kind, id)` return `{text, tone, open, why?}`. `open` is a `kind:id` string. One feature can show a fact on another feature's row |
| A-11 | Built | Commands | `surfaces.js` | `Study.commands.register({id, title, words, args?, preview, run})` |
| A-12 | Built | Side panel | `surfaces.js`, `surfaces.css` | `ui.sheet({kind: 'panel'})` docks right at 820 px and wider, and fills the width at 390 px |
| A-13 | Built | Reorder helper | `surfaces.js` | `ui.reorder(list, {onMove})` supports a pointer handle, Alt + ↑ or ↓, and a Move menu |
| A-14 | Open | Chip row | `surfaces.js` | `ui.chips(host, reading, {onChange})` draws capture chips. A tap opens a picker, and × returns the words to the title |
| A-15 | Built | Key map | `surfaces.js` | `Study.keys.register({key, scope, label, run, when?})`. Scopes are `global`, a feature id, `focus` and `run`. The narrowest open scope wins. Keys are off inside fields and dialogs. A duplicate in one scope lands in `Study.keys.clashes`, and a check requires that list to be empty |
| A-16 | Built | Device store | `connect.js` | `Study.device.get(name)`, `.set(name, value)` and `.id()` use IndexedDB `study_device_v1`. It never syncs. Each call resolves to `null` when IndexedDB is blocked |
| A-17 | Built | Minute tick | `connect.js` | `Study.tick(fn)` runs on load, each minute through the current worker, and when the page becomes visible |
| A-18 | Partly built. `study_reviews_v1` is an object, and the merge expects an array. It must merge `rows` | Remote merge | `connect.js` | Ledger, link and review rows created here stay in a pending list until a remote copy contains them. A remote replacement that lacks a pending row gets that row back. A row undone here leaves the list |
| A-19 | Built | Streak | `connect.js` | `Study.streak()` returns `{current, longest, todayMet, rule}`. Every streak display calls it |
| A-20 | Open. The legacy session function still cuts at 14 days | Projection fix | `connect.js` | `dailyHistory` is no longer cut to 14 days |
| A-21 | Partly built. Each feature key needs its refresh entry | Refresh and rename | `connect.js` | Each new key with a subject code or id joins `places` and `S.refresh`. Rename and merge tests cover it |
| A-22 | Partly built. The `v8Render` hook is open | Closure hooks | `connect.py` | The v8 `getCurrentBlock`, `getNextBlock` and `calcDeadline` call the planner. `v8Render` calls `window.v8Render` when F01 replaces it |
| A-23 | Open | Feature gate | `build.py` | `STUDY_REPLACED` lists every feature whose new file exists. Old craft blocks and `safety.js` wrappers skip those features. The old section body stays in the DOM as `hidden inert`, because legacy code still reads its ids |
| A-24 | Open | Patch helper | `src/patching.py` | `replace_function(s, name, body)` swaps one whole legacy function by name and fails when the name is missing or appears twice. Feature `.py` files use it after every existing patch |
| A-25 | Open | Build target | `build.py` | `STUDY_OUT=<path>` writes the build elsewhere, so parallel builders never share one output file |
| A-26 | Open | New file slots | `build.py` | Every file name in section 7.2 is registered before wave 1 and loads only when it exists |

---

# 1 Feature specifications

Every winner is level B, Smarter. Each one includes its own Easier proposal as the base.

## F01 Today

| Item | Decision |
|---|---|
| Job | Tell the student what to do next, why, and let them do it here |
| Winner | B · Smarter, with A3 countdown and A4 schedule line |
| Old mechanism | `v8Render` scrapes a hidden widget for one subject. Three cards link away |
| New mechanism | `Study.recommend()` returns a ranked list of actions. Today draws the first as the hero and the next four as a queue |
| Qualities | Live, explained, actionable in place |
| Closes | EC-64, ES-6, ES-8, ES-14, EC-33 (in-app part). ES-15 in part |

**Layout**

| Part | 390 | 820 | 1440 |
|---|---|---|---|
| Hero | Full width | Full width | Left two thirds |
| Queue of four | Under the hero | Under the hero | Right third |
| Facts line | Under the queue | Under the queue | Under the hero |
| Goal, free study, trends, capture field | Below | Below | Below |

**Behaviour**

1. The hero shows the first action, its length, its verb and all its reasons as chips. A chip opens its source record.
2. Each queue row shows a title, one tier reason, a length and one verb. The rest sits in a More menu from `Study.actions`.
3. Verbs depend on the record.

| Record | Verb | Result |
|---|---|---|
| Study block, exam topic, subject | Start | Starts a session on Today |
| Task | Done, with Start in More | Completes the task in place with undo |
| Class today | Check in | Opens the F06 Confirm day control in a sheet or popover |
| Cards due | Review | Opens an F08 run |

4. Start turns the hero into a countdown with Pause, Finish and Open timer. The page does not change.
5. Finish shows the F04 rating strip in the hero. The next action then appears, and the student starts it.
6. A pick through Change subject lasts for the day. "Back to suggestion" clears it.
7. When the pick differs from the current study block, one line reads "MTH166 is scheduled until 13:00", with Use.
8. Lengths shrink to fit before the next block, such as "25 min before PHY110". Under 10 minutes the action waits below the next block.
9. The queue never reorders while focus, a pointer press or a popover is inside it. A "New suggestions" chip applies the change.
10. Move up and drag pin a row for today. "Not now" hides it for today everywhere.
11. "Why this order" lists the five tiers with a switch for each.
12. The facts line shows the next exam with its marks need, and the riskiest course below goal or with a budget of 0 or 1. It hides when neither exists.
13. More than two rows in one tier collapse into a link such as "3 more overdue".
14. After three or more days without a session or a completed task, a summary says "Since Thu: 4 tasks overdue, 2 classes unmarked". Each part opens its place.
15. The goal pencil opens the F11 seven-day popover with today selected.

**States**

| State | Behaviour |
|---|---|
| No subjects | The hero is a free session with Start 25 min. The F11 setup card sits below with Paste, Add one by one and Skip |
| Nothing due | The hero offers the subject with the lowest share of its target, or free study without targets |
| All tiers off | The hero uses the last used subject and says "Suggestions are off" |
| Source error | The failed tier is left out, and "Some items could not load" links to that section |

**Keyboard** Enter starts the hero when it has focus. Alt + ↑ or ↓ moves a queue row. `N` on a focused row is "Not now". `/` focuses capture.

**Data**

| Reads | Writes |
|---|---|
| `recommend()`, tasks, exams, dated blocks, attendance, cards, ledger, `study_today_v1` | `study_today_v1`, `settings_v4.todayTiers`. Other writes go through the owner feature |

**Connections** C-2, C-3, C-5, C-6, C-8, C-10, C-13, C-15, C-19.

**Small fixes**

| ID | Fix | Refs |
|---|---|---|
| F01-S1 | Show the streak rule. Offer a minimum-minutes setting, off by default, stored for `Study.streak()` | F01-7, BUG-95 |
| F01-S2 | Count logged time as a session, tagged Logged | BUG-2 |
| F01-S3 | A heat cell opens its sessions, and a balance row opens the subject page | F01-12 |
| F01-S4 | The F11 setup card opens inline | F01-13 |
| F01-S5 | One focus length source, `settings_v4.focusMethod` | BUG-4 |
| Core | Live recommendation and real deadlines | BUG-1, BUG-3 |

**Added steps** None.

## F02 Schedule

| Item | Decision |
|---|---|
| Job | Hold the week, show what really happens on a date, and fill free time |
| Winner | B · Smarter, on A1 to A7 and A9, with C5 mouse drag in Hours view |
| Old mechanism | Weekly slots by index, a full modal draft, and undated skips that repeat |
| New mechanism | A weekly pattern with block ids, a dated change store, and `Study.planner.on(date)` as the only reader |
| Qualities | Dated truth, direct change, visible balance |
| Closes | EC-1, EC-3 (mouse), EC-4, EC-5, EC-6 (one-off), EC-7, EC-31 (source), ES-3, ES-4, ES-18, EV-5, EV-9, EV-24, EV-26, EV-27 |

**Layout** A week strip with real dates sits on top. Under it are the entry line, then the agenda. A List or Hours switch sits at the right. At 390 the strip scrolls inside itself and the agenda is full width. At 1440 the plan panel sits beside the agenda.

**Adding blocks**

1. "Add block" opens an inline row with subject, start, end and type. This row is the default for a new user.
2. Type, start and length come from the previous block. The start is that block's end.
3. Enter saves and opens the next row. Escape closes it and keeps the draft for the page visit.
4. The typed line accepts `205 mon wed fri 9-10 class 26-307`. Pasted text gives one reading per line.
5. Chips show the reading. An unresolved subject shows "Pick subject" and blocks Enter until the student confirms or picks one.
6. An omitted day means the open day. An omitted type repeats the last one.
7. A tap on empty time in Hours view opens the inline row with that start filled in.
8. "Build from attendance" makes lines from an existing attendance timetable. Assumed lengths of 60 minutes are labelled.

**Changing blocks**

1. A tap on time, subject, title or room edits it in place.
2. A tap elsewhere opens a popover, or a sheet at 390. It holds −15, +15, +30, Repeat, Duplicate, Start, Skip, Adjustable, Skippable and Delete.
3. A move, shift or skip changes that date only. The toast offers "Every Monday" and Undo.
4. A skip asks nothing. Its popover then offers a reason of Skip or Class cancelled.
5. Field edits to subject, title, room and type change the weekly block, because they describe the class.
6. In Hours view at 820 and wider, a mouse drag moves a block in 5 minute steps and an edge drag resizes it. Both write the dated change and offer "Every Monday".
7. A clash saves and shows a badge. The badge offers Keep both and Shift.
8. Skip on a study block, or a new clash, offers one replacement gap. The offer uses `replace:` as its key.
9. Copy day offers day ticks, a Tue to Fri preset, Merge or Replace, and a clash count.

**Planning the week**

1. "Plan my week" calls `planner.propose` from now to the end of the week.
2. Proposals appear with a dashed rim, an Auto label and a reason, such as "DBMS is 2 h under target".
3. The student accepts, edits or drops each one, or accepts all. Accept all is one undo.
4. A list names each item that does not fit, with the reason.
5. Planning again replaces pending proposals only. A dropped proposal stays away that week.
6. Three matching weeks of the same move or skip offer a weekly rule, with "Never ask".

**Outcomes** A linked session fills the outcome. A past block without one shows Followed and Missed. A session always wins over a tap.

**Balance strip** One row shows planned time hatched and measured time solid per subject, against the target.

**Rules**

| Topic | Rule |
|---|---|
| Hours | Study and revision blocks count after skips and shifts. Class hours show separately |
| Buffer | It counts as study or break by choice, as today |
| Overnight | The block belongs to its start date and fills the next morning |
| No end time | It is a marker with no hours |
| Holiday or exam week | Classes are suspended, and study blocks stay |
| Shift limit | ±60 min from the pattern time through buttons. Exact time entry has no limit |
| ICS | Weekly blocks use `RRULE:FREQ=WEEKLY` with `UNTIL` from the term end. Skips, cancellations and suspensions become `EXDATE`. A shift is an event with the same `UID` and a `RECURRENCE-ID` |
| ICS without a term end | The form asks for an end date or "No end" |
| ICS time | `DTSTAMP` is UTC with `Z`. A `VTIMEZONE` is written when the zone offset is constant for the term. Otherwise time floats |

**States**

| State | Behaviour |
|---|---|
| Empty day | "Nothing planned on Wed" with Add block and Copy a day |
| No term dates | The agenda works. A quiet line offers "Add term dates" through F11 |
| Suspended day | The date shows "Holiday, Diwali", and each class reads Suspended with "Class is on" |
| No free gap | The plan panel says "No free gap of 30 min before Fri" and links to the study window setting |
| Unread text line | The line stays with "Could not read the time" beside it |

**Keyboard** ← and → change the day. `A` opens Add block. On a block, Enter opens it, `S` skips, `[` and `]` shift by 15 minutes. Every drag has these keys and the popover as alternatives.

**390 px** Full times show on one line. Popovers become sheets. Drag is off.

**Data** Reads and writes `scheduleState_v4.slotsByDay` and `study_schedule_dates_v1`. Reads `study_term_v1`, exams, make-ups, targets, tasks and the ledger. Writes task and topic links.

**Connections** C-1, C-3, C-5, C-6, C-7, C-13, C-16, C-17, C-19, C-22.

**Small fixes**

| ID | Fix | Refs |
|---|---|---|
| SF-1 | Hours view replaces Planner and reads real blocks | BUG-12 |
| SF-2 | Followed and Missed controls | BUG-13 |
| SF-3 | Edits keep skips, shifts, buffers and unknown fields | BUG-14 |
| SF-4 | Copy day has undo | BUG-15, F02-4 |
| SF-5 | A skipped block reads Skipped and keeps its name | BUG-16, BUG-21 |
| SF-6 | One shift limit | BUG-18 |
| SF-7 | Shifted times show everywhere, including ICS | BUG-19 |
| SF-8 | Clashes show | BUG-22 |
| SF-9 | "Clear changes this week" clears dated changes only | BUG-23, BUG-97 |
| SF-10 | Closing an editor keeps the draft | BUG-24 |
| SF-11 | Full times at 390 | BUG-25 |
| SF-12 | One labelled hours rule | BUG-26 |
| SF-13 | Print skips the 500 ms wait | F02-14 |
| SF-14 | Valid `DTSTAMP` | BUG-20 |
| SF-15 | Tide Glass replaces emoji and legacy modals | F02-19 |
| Core | Skips carry a date | BUG-17 |

**Added steps** "Every Monday" costs one click after a move that should repeat. A default of one date prevents a one-off change from rewriting the term.

## F03 Tasks

| Item | Decision |
|---|---|
| Job | Capture work, show what to do next and place it in real time |
| Winner | B · Smarter, on the A row editor, bar, bulk edit and reorder, with C8 Drop |
| Old mechanism | A long add form, no editing, five filter systems and a row tap that completes |
| New mechanism | One typed line, rows that edit in place, and an explained order from `Study.taskOrder()` |
| Qualities | Direct manipulation, explained assistance, forgiveness |
| Closes | EV-1, EV-8, EV-13, EV-26, EV-27, EV-28, EV-37, EV-38, EC-9 to EC-12, EC-15, ES-1, ES-2, ES-3, ES-5, ES-17, ES-19, ES-20. EC-13, EC-14, ES-4 and ES-21 in part |

**Adding**

1. The add line uses `Study.capture.read(text, {context: 'task'})`. `CSE205 stack lab fri 7pm 90m !high every tue` gives chips for each part.
2. A bare "high" stays in the title. A chip offers "Set High priority".
3. Without a subject, the last used one appears as a chip labelled "Last used". One tap clears it.
4. Without an estimate, a chip may offer "Labs in CSE205 usually take 85 min. Use".
5. Enter saves and clears the line. The filter stays, and the toast says "Added to Fri. View".
6. A More chip holds multi-subject copies, category, day window, exact time and templates.

**Rows**

1. A row shows ✓, title, one meta line, Play and More. Only ✓ completes.
2. A tap on a value edits it. A tap on empty row space opens the row. It expands in place at 820 and wider, and opens a sheet at 390.
3. The open row holds steps, After, reminder, links, category, repeat, sessions and Duplicate.
4. "+ Step" adds a step with Enter. Progress comes from steps. A task without steps has a slider, and 100% offers Done.
5. Play starts a session at once through `Study.focus.start`. Its caret holds the timer choices.
6. A time bar reads "35 of 60 min", then "74 min, 14 over". It opens the sessions.
7. Repeat offers weekdays and an end date, shows the next date, and has "Skip this one".

**Order**

1. Groups are Do next, Waiting and Later. Waiting holds tasks blocked by another task.
2. Do next follows `taskOrder()` in section 3.3. The first task is a raised card with its reasons.
3. Each row shows its top two reasons.
4. "Why this order" lists every factor with its points and weight. Weights edit there, with Reset beside them.
5. A manual move sets `rankPin` and shows "Placed by you", with Reset.
6. The order changes on open, on "Update order" and after the student completes a task.
7. With ranking off, the chosen sort applies.

**Placing**

1. "Fit today" calls the planner with today as its range, then shows a preview.
2. "Place" on one task lists up to three gaps.
3. A split needs acceptance, and each part is at least 25 minutes.
4. A task that does not fit offers Shorten, Change due date and Leave unplaced.

**Overdue banner** On a new day one banner lists each overdue task with a proposed date from the planner. Each row offers Move, Drop and Keep. "Move all" is one undo. Drop archives the task. Keep dismisses the key for today.

**Bar and bulk**

- One bar holds search, subject, status, sort and saved views. The sort label names its rule. Study, Other and Money form a list switch.
- Select mode sets due date, subject, priority, estimate, repeat, Done, Archive and Delete. Locked Hub fields are skipped, and the toast says "7 changed, 2 Hub tasks skipped".

**States**

| State | Behaviour |
|---|---|
| No tasks | "Add the next thing you must hand in" with the add line focused at 820 and wider |
| Filter finds nothing | "No CSE205 tasks are overdue" with Clear filters |
| Subject is Other | A warning chip offers "Pick subject" |
| First visit after release | One hint says "Tap a row to open it. Tap ✓ to finish it" |
| Blocked by a removed task | The chip reads "Earlier task was removed" with Clear |

**Keyboard** `A` focuses the add line. On a row, Enter opens, Space completes, `E` edits the title, `P` starts, `S` selects, Alt + ↑ or ↓ moves. Delete removes with undo.

**390 px** Add chips appear when the line has focus. Filters open in a sheet. The open row is a sheet.

**Data** Reads and writes `todosState_v4.todos` and `study_task_prefs_v1`. Reads ledger, exams, free time and targets. Writes dated blocks through the planner, and links.

**Connections** C-1, C-2, C-5, C-6, C-7, C-8, C-12, C-14, C-16, C-17, C-20.

**Small fixes**

| ID | Fix | Refs |
|---|---|---|
| SF-1 | Dependencies compare numbers, reject cycles and clear when done | BUG-28 |
| SF-2 | Dragged ids use `Number` | BUG-30, F03-12 |
| SF-3 | Subject chips filter the list | BUG-27 |
| SF-4 | Reminder, progress and link controls. `Study.tick` checks reminders. The control says the app must be open | BUG-29 |
| SF-5 | 100% offers Done through `changeTaskCompletion` | BUG-29 |
| SF-6 | Undoing a Budget tick removes only the payment row that tick added, through A-5 | New |
| SF-7 | Field-level undo, built in the shared layer | BUG-36, F03-1 |
| SF-8 | `&` shows correctly in ritual and shopping titles | New |
| SF-9 | Templates pick tasks and subjects, match by id, and undo deletes | BUG-32 |
| SF-10 | Inline fields, L-8 dialogs or undo replace native dialogs | F03-2 |
| SF-11 | Weekday, next date and Skip this one | BUG-35, F03-14 |
| SF-12 | The filter stays after Add | F03-5 |
| SF-13 | Warning chip for Other | BUG-31, F03-4 |
| SF-14 | Archive from the row. Restore keeps scroll | BUG-34, F03-13 |
| SF-15 | "Fri 25 Dec" and "1 task" | BUG-33, F03-11 |
| SF-16 | Labelled icons, 44 px targets, a task visible above the phone nav | F03-16, F03-17 |

**Added steps** Opening a task takes one tap where completion used to happen, because an accidental completion was easy to miss. Typing rises from 39 to 53 keys while clicks fall from 10 to 1.

## F04 Timer and Focus

| Item | Decision |
|---|---|
| Job | Start a session in one step and record it truthfully |
| Winner | B · Smarter, with A4 change in Focus, A5 rating strip and A6 one Finish |
| Old mechanism | A countdown and a task clock that stop separately |
| New mechanism | One live session with timestamped segments. Clocks and totals derive from it |
| Qualities | Ready to go, trustworthy record, calm |
| Closes | EC-17 to EC-20, EC-21 (page open), ES-16, ES-17, ES-22 (F04), EV-12 (F04) |

**Start strip**

1. One raised row shows subject, task and length, such as "MTH166 · Problem set 3 · 30/12/5". It mounts on Timer, in Focus and in the F01 hero.
2. Values come from the origin control first. Without one, the first startable row of `recommend()` fills them. Without that, last used values do.
3. A reason chip names the source and opens the rule order. "Not this" writes `study_today_v1.notNow`.
4. Lengths are 30/12/5, 15, 25, 50, Open-ended, a minutes field and More methods.
5. If a block starts sooner, the strip offers the study step that fits, such as "18 min before PHY110".
6. The task estimate and "Your usual 35 min" show as chips. "Your usual" is the median of the last 15 finished sessions for the subject, and it needs 5.
7. Play on a task row starts at once with undo.

**Running**

1. Start writes `study_live_session_v1` with a fixed id and its first segment.
2. Each step, pause and switch closes one segment and opens the next. Study and process segments count. Break and paused segments do not.
3. Subject and task stay editable. A switch applies from now, keeps the countdown position and has undo.
4. The dial shows study as solid arcs, breaks as gaps and unconfirmed time as a hatched arc. Text gives the same minutes.
5. Skip step, distraction, session goal, sounds and laps stay available. Laps become timed markers.
6. The screen stays awake while a session runs, with a switch.
7. The chosen sound plays at each step end. A notification follows when permission exists. The setting says that a closed app cannot alert.

**Return after sleep or reload**

1. The app replays the plan from timestamps.
2. Time after the planned end is "not confirmed". For Open-ended, the limit is the task estimate, or 90 minutes.
3. One question reads "Planned end 4:42 pm. It is now 6:10 pm." The choices are End at 4:42, Kept studying and Set time. The first has focus.
4. Unconfirmed time never reaches the ledger without an answer.

**Finish**

1. One Finish stops everything at any point and writes the ledger at once.
2. The strip then shows actual and planned minutes, stars, a note, distractions and an unticked "Task done". It saves while the student types and has no timeout.
3. A topic session adds one question, "How well do you know Trees now?", with Not yet, Partly and Yes. The answers set topic confidence to Low, Medium and High. No review date is set.
4. Open-ended sessions offer "Don't count this", which removes the rows with undo.
5. Undo after Finish restores the running session.
6. Sessions under one minute save nothing and say so, with "Keep anyway".

**Ledger rows** Finish writes one row per subject and task pair. A row id is `<liveId>-<n>`. Study across midnight becomes two rows. All rows share `groupId`.

**Two devices** `study_live_session_v1` holds a device id. Another device shows "Running on another device" with Take over. A second Finish writes the same ids, so nothing doubles.

**States**

| State | Behaviour |
|---|---|
| No subject | The strip shows Free study, and Start works |
| Storage write fails at Finish | The live session stays, and the strip says "Not saved. Try again" |
| Wake Lock unavailable | The switch is off and says "Not supported in this browser" |
| Timer keys from the old version | A session running at upgrade converts once |

**Keyboard** Space pauses, `F` toggles Focus, `D` logs a distraction in the Focus overlay only, `S` skips the step there, and Ctrl or ⌘ + Enter finishes. Escape closes the palette first, then Focus.

**390 px** The strip stacks in two rows. Finish and Pause stay in thumb reach. The return question is a sheet.

**Data** Reads `recommend()`, blocks, tasks, ledger and prefs. Writes `study_live_session_v1`, `study_focus_prefs_v1`, the ledger, and the legacy timer keys as projections.

**Connections** C-1, C-2, C-8, C-11, C-13, C-14, C-23.

**Small fixes**

| ID | Fix | Refs |
|---|---|---|
| S-1 | Break time stays out of the task clock, through segments | BUG-41, F04-12 |
| S-2 | No 10 second redirect | BUG-44, F04-5 |
| S-3 | Undo and inline edit replace `confirm` and `prompt` | F04-7 |
| S-4 | Save with undo replaces the Short Session modal | BUG-44 |
| S-5 | A custom length starts the session | BUG-37 |
| S-6 | The first distraction keeps its date | BUG-38 |
| S-7 | Escape closes the palette before Focus | BUG-39, F04-14 |
| S-8 | "distract" ranks Log Distraction first | BUG-40 |
| S-9 | Live minutes at the end | BUG-43, F04-18 |
| S-10 | Change subject on Today switches the running session | BUG-47, F04-17 |
| S-11 | Separate labels for sessions and full cycles | F04-19 |
| S-12 | Skip step in Focus | F04-10 |
| S-13 | Wake Lock | EC-20 |
| S-14 | Sound, notification and the closed-app note | EC-21 |
| S-15 | A closed countdown restores at its real step | EC-21 |
| S-16 | Ratings and notes show on tasks and in Logs | BUG-45, BUG-46, F04-16 |
| Core | One Finish | BUG-42 |

**Added steps** A student who studies past the plan answers one question. That answer keeps a forgotten timer out of the record.

## F05 Exams

| Item | Decision |
|---|---|
| Job | Get ready for each exam in the time that is left |
| Winner | B · Smarter, on A1 to A4 and A10, with C1 topic copy and C5 confidence question |
| Old mechanism | A countdown list, and a plan of four fixed tasks that never moves |
| New mechanism | Work left is compared with free time. The planner drafts dated blocks and offers repairs |
| Qualities | Explainable, plans stay true, connected in context |
| Closes | EC-25, EC-26, EC-27, ES-7, ES-12, EV-2, EV-9, EV-24, EV-26, EV-37. EC-44 and ES-4 in part |

**Layout** The list comes first. The calendar and next-exam dial follow it. At 1440 they sit beside it.

**Adding**

1. The composer reads `cse205 mte 12 jan 10am` through `Study.capture.read(text, {context: 'exam'})`.
2. Chips offer components without an exam, such as "CSE205 · End Term". The subject stays after each add.
3. A pasted datesheet opens a check table. Unclear rows start unticked and name the problem.
4. "More details" holds the full form with category, type, mode, custom name, duration, room and seat.
5. A new ETE offers to copy open MTE topics for the same subject. Each copy gets its own id.

**Rows**

1. A row shows subject, type, date, time, the readiness label, the marks need and facts. Each fact opens its source.
2. Date, time, type, subject, room and seat edit in place. +1 day and +1 week chips sit in the date field.
3. Topics expand under the row, or in a sheet at 390. A pasted list becomes one topic per line.
4. Each topic has a tick, confidence, minutes, Review, Add card, Add task and Move. Creating from a topic adds the link.
5. A topic never ticks itself. When all its linked tasks are done, the row offers "Mark done".

**Readiness**

| Label | Rule | Example |
|---|---|---|
| On track | Free time ≥ 1.5 × work | "3 h 20 left · 6 h free" |
| Tight | Work ≤ free time < 1.5 × work | "5 h left · 6 h free" |
| Short | Work > free time | "Short by 1 h 40" |
| No topics | The checklist is empty | "Add topics to check readiness" |
| Timetable not set | No weekly block exists | "Add your timetable to check free time" |

- Work is the open topics, a 90 minute past paper and a 45 minute final revision, minus accepted plan blocks already done.
- Topic minutes are 60 for Low, 45 for Medium or none, and 20 for High. Each is editable and labelled an estimate.
- The label shows in every sort. Date stays the default sort. Needs attention orders Short, Tight, No topics, then On track, with earlier dates first.

**Marks need** The row calls `Study.marks.needFor(examId)` and shows the text it returns.

| Exam | Text |
|---|---|
| End term, theory | "Need 11 of 50 to pass · ETE + MTE rule · weightage method" |
| Practical | The larger of the total need and 30% of the practical paper |
| CA or MTE | Its weight, with "No separate pass rule" |
| Retake | The need on the replacement paper, with the 30% rule labelled "Not confirmed" |
| No linked component | "Link to Marks" |

**Planning**

1. Plan calls `planner.propose` with the exam's items and a range up to the day before.
2. Low confidence topics come first. The past paper follows the topics, and final revision takes the last gap.
3. The preview lists each day. Items can be edited, dropped or left undated. "Due dates only" skips the schedule. "Classic steps" keeps the four old steps.
4. Apply writes tasks and dated Auto blocks with one undo.
5. An existing student task joins only when the student ticks it.

**Repair**

1. A moved exam date, a missed plan block or a clash with a new class shows "Plan needs a change". One notice shows per exam per day.
2. The preview shows before and after. The student accepts all, some or none.
3. Completed tasks, locked blocks and tasks with a student date never move.
4. A task has a student date when `dueDate` differs from `examPlanDue`. A legacy task compares with its 7, 5, 3 or 1 day offset. When no offset matches, the app asks.

**After the exam** The row offers a rating, weak topics and Enter marks. Enter marks opens the F07 field. A certain fail offers "Add reappear exam" as a prefilled form.

**Deleting** An exam without plan tasks deletes with undo. One with open plan tasks asks Keep tasks or Remove open tasks. Done tasks always stay.

**States** An empty list offers the composer and "Paste a datesheet". A past exam list stays collapsed. A clash with a class shows a warning chip.

**Keyboard** `A` focuses the composer. On a row, Enter opens topics, `P` opens the plan and `E` edits the date.

**390 px** Rows stack in three lines. The preview is a sheet with Apply fixed at the foot.

**Data** Reads and writes `exams_v1` and links. Reads planner, marks, cards, ledger and tasks. Writes tasks through `createTasks`, and blocks through `planner.accept`.

**Connections** C-1, C-4 to C-8, C-10, C-13, C-16, C-18, C-22.

**Small fixes**

| ID | Fix | Refs |
|---|---|---|
| SF-1 | Undo replaces the native delete confirm | BUG-53, F05-4 |
| SF-2 | The undo toast names the exam | BUG-53, F05-5 |
| SF-3 | Ratings can change and clear. Old ones go to `ratingHistory` | BUG-50, F05-14 |
| SF-4 | Topic rename, reorder and remove with undo | BUG-51, F05-7 |
| SF-5 | The topics title names type and date | BUG-52, F05-6 |
| SF-6 | Ask before adopting a student task | BUG-56 |
| SF-7 | Keep or Remove plan tasks on delete | BUG-49, F05-11 |
| SF-8 | Short-notice work spreads through the planner | BUG-54 |
| SF-9 | Edit and Delete sit apart, at 44 px | F05-17 |
| SF-10 | Default to a subject with a missing component | F05-2 |
| SF-11 | +1 day and +1 week chips | BUG-55, F05-18 |
| SF-12 | Undo for edits, ratings and plans | F05 editability |
| SF-13 | Ids stay unique on rapid adds | `addExam` |
| Core | Plans follow the exam date | BUG-48, F05-10 |

**Added steps** Deleting an exam with a plan takes one more click, because the choice protects linked tasks. The attention sort costs one click the first time.

## F06 Attendance

| Item | Decision |
|---|---|
| Job | Record classes in one tap and say what can still be missed |
| Winner | B · Smarter, on A1 to A5, A7 and A8, with C6 and C7 in the sync preview |
| Old mechanism | A second timetable, manual future counts and marks that can double |
| New mechanism | Classes come from the planner. A dated forecast gives the budget, and Confirm day saves the marks |
| Qualities | Connected, anticipatory, trustworthy |
| Closes | EC-28, EC-29, EC-30, EC-31, EC-33 (in-app), ES-13, ES-14, EV-4, EV-9. EC-32 in part |

**Check-in**

1. Today's classes list in time order with "From schedule". Each has Present, Absent, Duty leave and Cancelled.
2. Classes start as Present with a hatched mark and the word Proposed. Classes inside a saved plan start as Absent.
3. The button states the result, such as "Confirm 2 present, 2 absent". Nothing saves before it.
4. A tap on one class changes it before confirmation. "Confirm this class" sits in its More menu.
5. Unconfirmed past days show "2 unmarked", and those classes stay outside every percentage.
6. A setting turns proposed marks off. Each class then starts blank.
7. A class skipped in F02 appears unmarked. A cancelled one proposes Cancelled.
8. The app asks once when two courses match one block.

**Course rows**

1. A row shows code, percentage, goal and budget, such as "Can miss 3 of 18 left by 30 Apr, if you attend the other 15". It also has "+ Mark".
2. "+ Mark" fills today's unmarked class first. If none is left, it asks "Add an extra class?".
3. A tap expands history, make-ups, upcoming count, plans, goal selector and "How this is calculated".
4. A line path shows recorded classes as solid marks and forecast ones as hatched marks. The goal is a labelled line.
5. Goal, title, upcoming count and starting numbers edit in place.

**Budget rules**

| Rule | Definition |
|---|---|
| Percentage | (present + duty leave) ÷ held |
| Budget | `floor((100 × (P + R) − goal × (H + R)) / 100)` with a whole-number goal. A decimal goal uses a 1e-9 tolerance |
| Negative budget | "80% not reachable. Best possible 77.4%" |
| Recovery | The smallest n where 100 × (P + n) ≥ goal × (H + n). 14 of 20 at 75% needs 4 |
| Effect now | One miss today is shown beside the budget |
| Classes left | `planner.classesBetween`, times `units`. A typed count overrides it and reads Entered |
| Risk | Below goal, or a budget of 0 or 1 |

P is present plus duty leave, H is classes held and R is classes left.

**Plan absence**

1. The button opens a panel with dates, a range or single classes, and a reason.
2. Each affected course shows before and after, such as "PHY110 budget 3 → 1".
3. A course that would fall below goal is flagged, with the classes to attend.
4. Save stores a plan and marks nothing. F02 shows an "Attend" badge on the needed blocks through `Study.facts`.
5. A planned duty leave saves as Absent with "Duty leave pending". Approved converts it in one tap.

**Portal sync**

1. Three fields take attended, held and duty leave. A preview shows old and new values.
2. Each sync is a dated record, and earlier numbers stay stored.
3. The preview lists unmarked classes that could explain a gap. The student decides.
4. Extra portal duty leave adds rows marked `synced`. Lower duty leave removes `synced` rows first, then asks which leave to change to Absent.

**Schedule hand-over** A weekday with entries in the old `timetable` keeps using them until the student accepts "Use schedule". The old editor moves to "Classes not in Schedule".

**States**

| State | Behaviour |
|---|---|
| No courses | "Track these 5 subjects from your schedule" with ticks, or Add course |
| No class today | "No classes on Sun" with "Add an extra class" |
| No term end | The budget line asks for the date inline. A typed count works |
| Holiday | "Holiday, Diwali", with "Class is on" for each class |
| Units unknown | A lab shows "Counts as 1 class. Not confirmed" |

**Keyboard** On a class, `P`, `A`, `D` and `C` set the result. Ctrl or ⌘ + Enter confirms the day. ↑ and ↓ move between classes.

**390 px** A course takes two lines. Confirm day stays visible above the phone nav. Plan absence is a sheet.

**Data** Reads and writes `attendanceState_v1`. Reads the planner and `study_term_v1`. Writes overrides through `planner.term`.

**External readers** `currentTotal` is classes held. `total` is `currentTotal` plus the typed upcoming count. Schedule-derived classes never enter either value, because `push-client.js` divides by `currentTotal`.

**Connections** C-1, C-3, C-9, C-10, C-19, C-22.

**Small fixes**

| ID | Fix | Refs |
|---|---|---|
| S-1 | Sync previews, keeps history and has undo | BUG-58, BUG-60, F06-5 |
| S-2 | Duty leave rows survive a sync | BUG-58 |
| S-3 | `total` follows the rule above. Test Hub and push output | BUG-59 |
| S-4 | A course mark resolves to today's class first | BUG-61, F06-8 |
| S-5 | Header Undo runs the last F06 action | BUG-57 |
| S-6 | Inline fields, popovers or undo replace nine native dialogs | BUG-63, BUG-64, F06-5, F06-6 |
| S-7 | Duty leave can be marked directly | F06-14 |
| S-8 | The default goal is a setting that starts at 75. Existing goals stay | F06-2 |
| S-9 | "Class cancelled" sits on each class | F06-9 |
| S-10 | Class kind is editable, in F02 | BUG-62 |
| S-11 | Classes sort by time | F06-10 |
| S-12 | Code and title are separate fields, saved as `CODE: Title` | BUG-65 |
| S-13 | Tide Glass tokens replace fixed colours | F06-13 |
| S-14 | The marks row shows the percentage and "Set your marks table", stored with F07 | C-9 |

**Added steps** Confirm day is one tap for a full day, because the app may never mark attendance alone.

## F07 Marks

| Item | Decision |
|---|---|
| Job | Say what each course needs, and show TGPA and CGPA that follow LPU rules |
| Winner | B · Smarter, on the A1 to A6 and A8 ledger, with C5 header range and C6 live plans |
| Old mechanism | A cutoff table without pass checks, two modes and a retake that erases the first attempt |
| New mechanism | One pure rules engine in `src/marksrules.js`. A goal plan sits above one editable ledger |
| Qualities | Trustworthy, anticipatory, forgiving |
| Closes | EC-26, EC-34 to EC-37, ES-11, ES-12, EV-9, EV-12 |

**Header** The page opens without a goal. It shows TGPA so far with "4 of 16 credits graded", the lowest and highest TGPA still possible, CGPA, and a goal field for TGPA or CGPA.

**To confirm** A quiet strip gathers registry courses, attendance marks, finished exams awaiting marks and matching exams. Each line has Accept, Edit and Dismiss. A dismissed line does not return. The strip hides when empty.

**Plan**

1. Each course has one line, such as `CSE205 · aim B+ · ETE 18/50`. Without a goal, the line shows the pass need.
2. "Aim" is the only label. The words expected and predicted never appear.
3. `planTargets` first gives every course a pass, then raises grades by credits ÷ difficulty.
4. A pin holds a grade. The plan recomputes the others and lists what moved. Reset clears pins.
5. "Why" lists credits, difficulty, the binding rule and assumptions.
6. Improvement options name the retake grade that reaches the target, and the gain.
7. Plan off hides the plan and keeps every need chip.
8. After a result, one line says what changed, such as "MTE 16/20. ETE need falls from 24 to 18".
9. Saved scenarios become saved plans. They recompute when marks change and name deleted courses.

**Ledger**

1. "+ Term" adds an inline row with the next term name.
2. "Add course" takes name, credits and type. Enter saves and opens the next row. Registry subjects show as one-tap rows.
3. The type sets the components. Theory + practical weights start blank with a running total. "Copy weights from" reuses another course.
4. Blank weights and unknown credits count as setup steps, and the preview asks for them.
5. A score field accepts `22` or `22/25`. The filled maximum reads "assumed" until confirmed.
6. Each course shows chips for Pass and each grade, such as `Pass 5/50 · 30% rule, ETE + MTE`. A chip opens the sum and offers "Set as aim".
7. "Add attempt" adds a row below the first sitting. The better attempt says "Counts". The first sitting stays.
8. Actual grades include G and I. An actual grade shows "Actual", and an estimate shows `≈ B+` with "Est.".
9. Difficulty, lock, attempt limit and attempts before this app sit under More.

**Import**

1. Portal text can be pasted anywhere on the page. A preview matches courses and shows before and after for each field.
2. A row that replaces an entered score starts unticked.
3. A merged end-term weight without an MTE is offered as a new attempt.
4. Unknown credits are asked for in the preview. Apply has one undo and keeps an import record.

**Rule settings** Each unconfirmed rule in section 3.6 is a setting labelled "Not confirmed by LPU rules". The active choice shows where the rule applies.

**Migration review** The first visit lists courses whose estimate changed, with old grade, new grade and reason. Migrated attempt counts show for review before they can produce F.

**States**

| State | Behaviour |
|---|---|
| No term | "Start with this term" with registry courses ticked, or paste portal marks |
| Weights total 95 | No estimate. "Weights add to 95. Fix" opens the weight field |
| Role unclear | "Which component is the end-term paper?" with one tap per component |
| Cutoffs out of order | Estimates pause, and the cutoff table names the rows |
| Paste not recognised | The text stays, with "No course found in this text" |
| Goal out of reach | "Highest possible is 7.85" with Use 7.85 |

**Keyboard** Tab moves through scores in component order. Enter saves and moves down. Alt + ↑ or ↓ reorders courses.

**390 px** The ledger is a collapsed heading below the plan. Each course stacks into name and grade, need chips, then components.

**Data** Reads and writes `marksState_v1`. Reads registry, exams and attendance percentage. Writes links.

**Connections** C-1, C-4, C-9, C-18.

**Small fixes**

| ID | Fix | Refs |
|---|---|---|
| SF-1 | Seven live native dialogs go | F07-2, EV-12 |
| SF-2 | Focus and open fields survive a redraw | F07-12 |
| SF-3 | Undo deletes in place | F07-9 |
| SF-4 | A validated cutoff table that cannot drop a grade | BUG-76 |
| SF-5 | Saved plans recompute | BUG-75 |
| SF-6 | Import preview, credits, kept scores and undo | BUG-77, F07-13 |
| SF-7 | "TGPA so far, 4 of 16 credits graded" | F07-7 |
| SF-8 | The Reappear flag derives from grade and attempts | BUG-79 |
| SF-9 | The original author's figures leave the help text | F07-11 |
| SF-10 | Copy errors | BUG-82, F07-16 |
| SF-11 | Registry code in messages | BUG-83 |
| SF-12 | A stacked ledger at 390 | F07-15 |
| SF-13 | Calibration brackets beside each cutoff, never applied unasked | F07-14 |
| SF-14 | Remove `showGradeEditor` after a caller check | EV-12 |
| Core | Engine corrections | BUG-66 to BUG-74, BUG-78, BUG-80, BUG-81 |

**Added steps** Theory + practical weights and unknown credits need typing, because no confirmed source exists. At 390 a ledger edit costs one tap to open the ledger.

## F08 Flashcards

| Item | Decision |
|---|---|
| Job | Remember course content up to and on exam day |
| Winner | B · Smarter, on A1 to A10, with C6 short runs |
| Old mechanism | SM-2 with one day for every first rating, a modal per card and no editing |
| New mechanism | A local memory model, a page composer, and reviews fitted before exams |
| Qualities | Fast entry, forgiving, meaningful timing |
| Closes | EC-40, EC-41, EC-43 (import), EC-45, EV-3, EV-16, ES-9, ES-10. EC-44 for topics |

**Adding**

1. The composer sits on the page with a deck chip, an optional topic chip, Front and Back.
2. The deck comes from the opening context, then the last used deck, then the nearest exam's subject.
3. Tab moves to Back. Enter saves and returns to an empty Front. Shift + Enter adds a line.
4. "Paste list" splits by tab, `::`, `|`, ` - ` or CSV. A preview flags duplicates and incomplete rows. One undo removes the batch.
5. A new card gets a start day under the daily limit of 15. It reads "Starts Thu" with "Start now".

**Decks** A row expands with search and both sides of each card. A tap edits text, and the deck chip moves the card. Select offers Move, Suspend, Reset progress and Delete. A move keeps the card id and progress.

**Run**

1. `R` or Review opens a run with a count and an estimated time. All due is the default, and 5, 10 and 20 minutes are options.
2. Exam cards come first by days left, then by lowest predicted recall. Other cards follow by oldest due. "Due order" turns this off.
3. Space or a tap shows the answer. Each rating button shows the date it will set.
4. Again returns after 10 minutes, or at the end of the run if that comes sooner.
5. `Z` undoes the last rating. `E` edits the card.
6. The summary shows ratings, tomorrow's count and time added.

**Timing**

| Mode | Rule |
|---|---|
| Memory timing | FSRS-4.5, section 3.7. Target recall is 90%, adjustable from 80 to 95% |
| Classic timing | SM-2 with the intervals below |

| Review | Again | Hard | Good | Easy |
|---|---|---|---|---|
| First | 10 min | 1 d | 2 d | 4 d |
| Second | 10 min | max(3, interval × ef × 0.6) | max(4, interval × ef) | max(4, interval × ef × 1.3) |
| Later | 10 min | Current rule | Current rule | Current rule |

- A student with existing cards stays on Classic. One offer explains Memory timing, with Accept, Keep Classic and a link to Settings.
- A student without cards starts on Memory timing.
- Existing cards convert at their first rating after acceptance.

**Exam fit**

1. A deck or a topic links to an exam.
2. A review due after the exam moves to a day before it. Reviews spread over the days left within the daily minutes, as section 3.7 states.
3. The first fit shows a count and applies with one undo.
4. A moved card reads "Moved up for CSE205 MTE".
5. The exam row shows "31 of 40 cards likely remembered on exam day. Estimate", with "Review the other 9".
6. An exam date change, unlink or finished exam restores dates from `baseDue`.

**Load** When due work exceeds the daily minutes, one strip proposes a spread such as "60 cards over 4 days" with Accept, Change and Dismiss. After 6 lapses a card reads "Hard to hold" and suggests a rewrite.

**Time** Each card counts from display to rating, up to 60 seconds. A run adds one ledger row per subject with source `cards`. Time covered by a running session is left out, and the summary says so. The next launch closes an abandoned run from its rows.

**States**

| State | Behaviour |
|---|---|
| No cards | The composer is open with one example in the placeholder |
| Nothing due | "Next cards on Thu" with Review ahead. Review ahead leaves dates unchanged |
| Card without `due` | It counts as due now, and a missing `ef` is 2.5 |
| Id clash on a move | The move stops and names the card |

**Keyboard** On this page `R` starts a run and `N` focuses Front. In a run, Space shows, 1 to 4 rate, `Z` undoes and `E` edits.

**390 px** The run fills the screen with ratings at thumb height. Composer fields stack.

**Data** Reads and writes `studypro_v7_srs` and `study_reviews_v1`. Reads exams, links and settings. Writes the ledger.

**External readers** `studypro_v7_srs` holds decks only, because `hub-nav.js` lists every top-level key as a deck. Suspend sets `due` to the year 2100 and keeps the real date in `heldDue`. `v7OpenDeck` and `v7OpenReviewQueue` stay global.

**Connections** C-1, C-2, C-6, C-8, C-10, C-12, C-15.

**Small fixes**

| ID | Fix | Refs |
|---|---|---|
| S1 | Undo on the captured card toast | F08-10 |
| S2 | `card …` works in the palette | BUG-87 |
| S3 | "Tomorrow" and "1 card due" | BUG-88, F08-12 |
| S4 | Ratings and tomorrow's count at the end, without an emoji | F08-8 |
| S5 | `R` and `N` on this page only | F08-9 |
| S6 | Missing `due` and `ef` defaults | Source reading |
| S7 | Deck counts come from card data | Source reading |
| S8 | New, Learning or a date replaces `2r · 4d` | F08-13 |
| Core | Editing, first intervals, focus and stable queue | BUG-84, BUG-85, BUG-86, BUG-89 |

**Added steps** None. The length choice has a default.

## F09 Analytics

| Item | Decision |
|---|---|
| Job | Say whether the week is on pace, and offer a way to catch up |
| Winner | B · Smarter, on A1 to A5, with C4 bar filters |
| Old mechanism | Four targets, four session stores and absolute Critical labels |
| New mechanism | The ledger gives one pace per subject. The planner drafts a catch-up |
| Qualities | Answers first, trustworthy, actionable |
| Closes | EC-46 to EC-49, ES-3, ES-15, EC-7 (through the planner), EV-34 |

**Answer panel**

1. The page opens on one sentence, such as "3.1h behind pace. CSE205 is furthest behind, by 1.8h".
2. Subject rows follow, worst first, with done, due and gap. Status is Ahead, On pace, Behind or Done, always with hours.
3. A row expands to its sessions, with Start and Log. The gap opens its formula.
4. When a subject is at least 30 minutes behind, the panel drafts a catch-up from `planner.propose` with that subject filter.
5. The draft reads "CSE205 needs 3h. Thu 5 to 6:30 and Sat 10 to 11:30 are free". Each block has a reason, Edit and Drop.
6. Accept adds dated Auto blocks with one undo.
7. If the gap does not fit, the panel says how much does not. It offers a lower target for this week through `Study.targets.setWeek`.
8. "Hide suggestions" is a setting.

**Charts**

1. Charts sit below in Week, Habits and Goals groups. Each has one sentence above it.
2. Groups collapse and keep their state.
3. A tap on a bar, day or hour filters the session list under the chart.
4. Best hours and the heatmap read the ledger. The text says "study most" until 5 rated sessions support "focus best".
5. Last week is compared over the same elapsed days.
6. Old day totals without sessions read "day total only" and stay out of best hours.

**Export** The popover lists CSV first, with the old columns kept. Copy text, Print or PDF and a week picker follow. The report holds daily hours, subject gaps, the equal-day change, streak, sessions, plan beside actual, and review answers.

**States**

| State | Behaviour |
|---|---|
| No sessions | "Start one session to see your week" with Start |
| No targets | Hours show without a gap. "Set weekly targets" opens F11 |
| Empty schedule | Gaps show, and the panel asks for free hours in place of a draft |
| Chart library missing | The sentence and a table show |

**Keyboard** Charts take focus, ← and → move between bars, and Enter filters.

**390 px** The answer panel comes first. Charts stack. The draft is a sheet.

**Data** Reads ledger, targets, planner and reviews. Writes accepted blocks through the planner, `weeklyGoals_v1`, `studypro_v7_deadlines` and `study_week_targets_v1` through `Study.targets`.

**Connections** C-2, C-7, C-11, C-16, C-17.

**Small fixes**

| ID | Fix | Refs |
|---|---|---|
| S9-1 | Pace status replaces Critical | BUG-92, F09-1 |
| S9-2 | One weekly target, with an undoable "Match daily targets" | BUG-94, F09-2, F09-13 |
| S9-3 | Equal elapsed days | BUG-93, F09-3 |
| S9-4 | Best hours from the ledger | BUG-90, BUG-98, F09-4, F09-6 |
| S9-5 | One streak with its rule shown | BUG-95, F09-12 |
| S9-6 | The F10 log sheet opens in place | F09-7 to F09-9 |
| S9-7 | The report covers one week | F09-10 |
| S9-8 | Fuller report contents | F09-10 |
| S9-9 | The heatmap keeps its height and has an empty message | F09-6 |
| S9-10 | A day opens in a popover | Surface audit |

**Added steps** The report takes 3 clicks where it took 1, because it now offers week and format. CSV stays first, so the default needs no reading.

## F10 Logs

| Item | Decision |
|---|---|
| Job | Keep a correct record and look back on the week |
| Winner | B · Smarter, on A1 to A5, with C4 note links and the C6 closed-week line |
| Old mechanism | Read-only sessions, blank reviews and a week reset that erases both |
| New mechanism | Ledger rows accept corrections. Checks compare the plan with the record. Reviews are saved per week |
| Qualities | Correctable, connected, durable |
| Closes | EC-51, EC-53, ES-17, ES-18 (through F02), ES-23, EV-6 |

**Check your record**

1. A quiet panel with a count appears only when it has items. It covers the last seven days and skips backfilled rows.
2. A missed block reads "CSE205 was planned 6 to 7 PM, nothing logged", with Log it, Didn't study and Ignore.
3. "Log it" shows the planned start and length as editable fields, with Save focused. Enter saves the row.
4. The row has source `log`, `fromPlan: true` and the label "Confirmed from plan".
5. "Didn't study" writes the F02 outcome as missed.
6. Overlaps and sessions over three times the subject's median, and over 90 minutes, are flagged. The medians need 5 sessions.
7. Each check type has a switch. Ignore is remembered.

**Timeline**

1. Each session shows subject, start, length, source, task, rating and note, with Correct and Remove.
2. Correct opens the row in place. The row then reads Corrected and lists the original.
3. Log time opens one sheet with subject, length, day and start. It fills the last subject and "ended just now". F09 and F12 use this sheet.
4. A future time is rejected under the field. An overlap warns and still saves.

**Notes** A note edits in place, pins and links to a session, task, topic or card. A note started on a session links to it. A note written during or within 10 minutes after a session offers that link.

**Weekly review**

1. The review moves to the top on the last two days of the week.
2. A draft shows facts, short subjects and up to three target changes from `Study.targets.suggest()`. The student accepts each change separately.
3. Three prompts follow. Text in them is the student's.
4. Save stores the facts as they are. A later edit to an answer saves a new version.
5. When totals change afterwards, one line reads "18.5h when closed, 19.2h now".
6. Weeks change by date. No Close week step exists.
7. Past weeks and past daily reviews list below. Both can be opened, and daily reviews can be edited.

**States**

| State | Behaviour |
|---|---|
| No sessions | "Finished sessions appear here" with Start and Log time |
| Nothing to check | The panel is absent |
| No plan for the week | The review shows measured time only |
| Search finds nothing | "No note matches trees" with Clear |

**Keyboard** Ctrl or ⌘ + Enter saves a note. On a session, Enter opens it, `C` corrects it and Delete removes it with undo.

**390 px** Session rows take two lines. Correct opens a sheet.

**Data** Reads and writes the ledger, `quickNotes_v1`, `dailyReviews_v1`, `distractions_v1`, `study_week_reviews_v1` and `study_log_checks_v1`. It still writes `analyticsState_v4.weeklyReview` for the current week. Writes block outcomes through the planner.

**Connections** C-2, C-7, C-13, C-20, C-21, C-23.

**Small fixes**

| ID | Fix | Refs |
|---|---|---|
| S10-1 | Weeks change by date | BUG-97, F10-4 |
| S10-2 | No 14-day prune, through A-20 | BUG-96 |
| S10-3 | "day total only" label | F09-4 |
| S10-4 | `logged 40m CSE205 yesterday 6pm` works through the shared parser | BUG-91, F09-8 |
| S10-5 | Ctrl or ⌘ + Enter saves notes | T5a |
| S10-6 | Filter notes by date | T5b |
| S10-7 | Past daily reviews list, without the 30 cap | F10 editability |
| S10-8 | Distractions have undo, an optional reason and an hour view | F10-5 |
| S10-9 | The logged row shows after saving | F09-9 |

**Added steps** "Log it" takes a second click to save, because a planned time can differ from what happened. A flagged duration takes 3 clicks and 2 keys for the same reason.

## F11 Settings, subjects and first run

| Item | Decision |
|---|---|
| Job | Set up a term once, keep targets realistic and keep data safe |
| Winner | B · Smarter, on A1 Skip and A5 to A13, with C2, C5 and C12 |
| Old mechanism | A nine-group page, a subject list that reloads the app and an orphaning rename |
| New mechanism | One paste box drafts a term. The registry saves live. Restore points protect risky actions |
| Qualities | Forgiving, connected, quick to start |
| Closes | EC-5, EC-55, EC-57, EC-58, EC-59, ES-22, ES-23 (rules), EV-9, EV-11, EV-12, EV-15, EV-31, EV-32. ES-15 in part |

**First run**

1. While no subject exists, a card offers one box, "Add one by one" and Skip. F01 shows the same card.
2. The box reads portal marks through `parseUMSMarks`, `CODE: Name`, `CODE Name credits` and `CODE number` lines. Unread lines stay under "Not understood".
3. `CSE205 6` asks whether the number is hours or credits. Hours is the default, and one answer covers the paste.
4. Codes found in other records read "Found in Marks". Near matches ask "Same subject?".
5. The draft lists code, name, credits, colour, target and daily goals. Each value shows its source.
6. A suggested target is credits × hours per credit. The factor starts at 1.5 and reads "App starting value. LPU does not set this".
7. "Set up term" writes all accepted rows with one undo.
8. Next steps link to term dates, timetable, attendance and marks. Each arrives with the subjects filled in.

**Subjects**

1. Rows hold colour, code, name, credits, hours, order and a menu with Archive, Merge and Remove. Each field saves on blur or Enter without a reload.
2. A code change opens a dialog with record counts. An existing code offers Merge, and names the kept subject and the moved records.
3. Remove offers Archive first, then Move records, then Remove subject only.
4. A subject page opens from any subject chip. It lists linked courses, exams, decks, tasks, blocks and sessions, each with Open and Unlink.
5. Every subject picker offers "Create CSE205" for an unknown code, through `ui.addSubject`.

**Term** Start, end, holidays and exam weeks are dates or ranges. The app shows weeks and study days left. "This Saturday follows Monday" is one row with a date and a weekday. "Start new term" archives chosen subjects and keeps earlier terms readable.

**Targets**

1. The weekly target is the sum of subject targets. "Set a different target" stores a labelled override.
2. The Today goal popover shows seven days. "Split from target" shares the total across study days. An edited day is pinned, and the others absorb the difference.
3. A rest day counts as zero inside this app. The setting says "Hub pages show a normal goal on this day".
4. A daily goal change warns when it affects the Hub study gate or the streak.
5. Existing targets start as `student` and existing daily goals start pinned. Neither changes without acceptance.
6. "Smart behaviour" lists each rule with its switch and its last five actions with Undo.

**Data safety**

1. A restore point saves once per active day, and before import, reset, merge and clear. The last 10 stay.
2. The list says "On this device only". Restore previews counts and has undo.
3. When IndexedDB is blocked, a risky action downloads a file first.
4. Import previews file date and counts beside this device. The choices are Replace and Add missing. Add missing adds records with absent ids only.
5. The app asks for persistent storage after setup and warns when space is low.
6. After 14 days without a download, one reminder shows. Later hides it for a week. The label says "Downloaded".
7. The sync text says that two offline devices keep rows they created, and that other edits follow the last save.

**States**

| State | Behaviour |
|---|---|
| Duplicate or reserved code | The row says so and is left out of the count |
| Import file invalid | The dialog names the problem and changes nothing |
| Term end before start | The field shows the error, and the old date stays |
| Storage estimate unavailable | The line is absent |

**Keyboard** Enter saves a field and moves to the same field in the next row. Search focuses with `/` on this page.

**390 px** A subject row shows dot, code and hours, then expands. The draft is a sheet.

**Data** Reads and writes `study_subjects_v1`, `study_term_v1`, `settings_v4` and `study_week_targets_v1`. Restore points and the last download time live in the device store.

**Connections** C-1, C-4, C-11, C-12, C-17, C-22.

**Small fixes**

| ID | Fix | Refs |
|---|---|---|
| S1 | Colour lives on the subject | BUG-101, BUG-102, F11-5, F11-8 |
| S2 | Paste appends with a preview | BUG-103, F11-6 |
| S3 | Duplicate, reserved and blank rows show inline | BUG-103, F11-7 |
| S4 | One motion toggle writes both fields | BUG-104, F11-13 |
| S5 | Reset groups with tick boxes. Subjects, term and records stay | BUG-105 |
| S6 | Daily goals have their own reset box. The toast says "Settings reset, Undo" | BUG-105 |
| S7 | A number selects on focus | BUG-106 |
| S8 | 0 h no longer saves as 8 h. Zero opens the rest day choice | New |
| S9 | In-app dialogs. Clear says that synced devices also lose the data | F11-10 |
| S10 | Import counts only stores with data | F11-11 |
| S11 | Version 6 backups without new keys import, through A-3 | L-1 |
| S12 | "Fixed at 45, 90 and 120 minutes" replaces "AI" | BUG-107, F11-15 |
| S13 | Search synonyms, and settings in the palette | F11-16 |
| S14 | Permission state and a test button beside reminders | Mental work 8 |
| S15 | Up and Down for section order | F11 editability |
| S16 | "Refresh List" and "Refresh Layout" go | F11-17 |
| Core | Rename and delete keep records | BUG-99, BUG-100 |

**Added steps** Reset takes one more click, because the scope is now chosen.

## F12 Navigation, search and capture

| Item | Decision |
|---|---|
| Job | Reach, find or record anything from any screen |
| Winner | B · Smarter, with A5 readings, C3 Actions key and C7 More button |
| Old mechanism | A fixed palette hidden on phones, and a capture bar on Today only |
| New mechanism | One input that lists every reading of the text as a named row |
| Qualities | Reachable, complete, forgiving |
| Closes | EC-10, EC-61, EC-62, ES-1, ES-2, EV-15, EV-17 to EV-21. ES-1 lacks tags and rooms |

**Opening**

| Width | Control |
|---|---|
| 390 | A thumb-area button labelled "Search study" opens a full-height sheet |
| 820 and wider | A header field labelled "Search study" |
| Any | Ctrl or ⌘ + K. The Today field opens the same input. `#capture?q=` fills it |

**Rows**

1. An empty input shows recent places, sections, then actions.
2. Text produces rows for capture readings, records, commands and settings. Each row names its action, such as "Add task", "Open" or "Start 30 min".
3. The first row follows section 3.4. Use never changes it.
4. Learning reorders rows below the first, inside each group. "Forget" removes a learned place. A setting turns learning off.
5. "Add task" is always the last row, and Ctrl or ⌘ + Enter runs it.
6. Bare `mth` offers Open, Start and Add task, in that order. `mth 30` starts 30 minutes.
7. Commands take arguments, such as `goal 5h`. `absent phy` shows "PHY110 lecture, today 11:00" before Enter.
8. A record row has an Actions key (→) and a button. The list shows `Study.actions` with letters.
9. After a capture, the toast offers Undo and Open.

**Navigation**

1. `G` then a letter opens a section. Old keys stay.
2. Hashes such as `#marks` open sections, and `#open=kind:id` opens records.
3. `#start` and `#subject=` still start a session. The toast offers Cancel, which removes the live session and writes no row.
4. A hidden section opens for that visit with "Turn back on".
5. Reload restores the section, scroll and open item.
6. The arrange panel stays open, lists every section, and supports drag, Up and Down. Hide has undo.
7. The theme control offers Light, Dark and System.
8. The sync count reads in words, such as "3 changes waiting to sync".

**States**

| State | Behaviour |
|---|---|
| No match | "Add task" is the only row and is highlighted |
| Unknown subject in capture | The chip reads "No subject", and Create is offered |
| Command cannot run | The row says why, such as "No class for PHY110 today", and Enter does nothing |
| Provider error | Other groups still show |

**Keyboard** ↑ and ↓ move, Enter runs, → at the end of the text opens Actions, Escape clears text, then closes. `?` opens help built from `Study.keys`.

**390 px** Rows take two lines with chips on the second. The keyboard never covers the highlighted row.

**Data** Reads every provider. Writes `study_recent_v1`. Unsent text uses session storage. Hub search stays unedited.

**Connections** C-1, C-2, C-3, C-8, C-12.

**Small fixes**

| ID | Fix | Refs |
|---|---|---|
| F12-S1 | The arrange panel stays open and lists all sections | BUG-7, F12-6 |
| F12-S2 | Undo on Hide, inline "Turn back on" | F12-5, F12-6 |
| F12-S3 | A hidden section opens without a dialog | BUG-6 |
| F12-S4 | Section hashes | BUG-10, F12-8 |
| F12-S5 | Cancel discards the started session fully | F01-3, BUG-10 |
| F12-S6 | One Navigation group and correct descriptions | BUG-9 |
| F12-S7 | Help from live bindings | BUG-11, F12-4 |
| F12-S8 | `G` sequences in the shared key map | F12-4 |
| F12-S9 | Reminders without pairing while the app is open | F12-9 |
| F12-S10 | Sync count in words | F12-9 |
| F12-S11 | Scroll and open item survive reload | F12-10 |
| F12-S12 | System in the theme control | F12-11 |
| Core | Palette on phones | BUG-5 |

BUG-8 is inside `hub-nav.js`, a sibling file, so it stays open.

**Added steps** None.

---

# 2 Data model

Rules for all changes

- No existing key or field is removed or renamed.
- A field left undefined means the default in the tables below.
- Each migration runs once, saves a snapshot of its keys to the device store first, and writes nothing on a second run. When the device store is blocked, the app offers a file download before the first migration.
- Migrated ids are deterministic, so two devices agree. New ids come from `Study.uid`.
- The id migration (A-4) only adds ids, so it takes no snapshot.
- Every new key gets an A-3 validator, a refresh entry and a line in `IDENTITY.md`.

## 2.1 New keys

| Key | Shape and defaults | Writer | Readers | Legacy read or migration |
|---|---|---|---|---|
| `study_sessions_v1` (built) | Array of session rows. Added fields are in 2.3 | Shared layer | F01, F03 to F05, F08 to F10 | Backfill is built |
| `study_links_v1` (built) | Array of link and dismissal rows | Shared layer | All | `studypro_v7_planned` rows that resolve are copied. The old key stays |
| `study_ledger_meta_v1` (built) | Object | Shared layer | Shared layer | None |
| `study_today_v1` | `{date: 'YYYY-MM-DD', pick: {kind, id} \| null, notNow: [{id: 'kind:id', kind, ref}], pins: [{id: 'kind:id', kind, ref}]}` | F01, F04 | Planner | Absent or another date means empty |
| `study_recent_v1` | `[{id: 'kind:id', kind, ref, count: number, lastUsed: ms}]`, up to 60 rows | F12 | F12 | Absent means empty |
| `study_schedule_dates_v1` | See 2.2 | Planner | F01, F02, F04 to F06, F09, F10, ICS, notifications | Undated `skippedSlots`, `adjustments` and `bufferChoices` keep working until the student picks This week, Every week or Clear. The old maps stay stored |
| `study_term_v1` | See 2.2 | Planner term API, used by F06 and F11 | Planner, F02, F05, F06, F11 | Absent means no term. Classes then never stop |
| `study_task_prefs_v1` | `{last: {subjectId, minutes, priority}, sort: 'rank', views: [{id, name, filters}], weights: {...3.3 defaults}, switches: {ranking: true, estimates: true, overdue: true}, hintSeen: false}` | F03 | F03, planner | Absent means defaults |
| `study_focus_prefs_v1` | `{last: {subjectId, taskId, method}, checkMin: 90, rules: {block: true, recommend: true, usual: true, fit: true}, wake: true, sound: 'current timerSound'}` | F04 | F04 | Reads `timerSound` and `pomodoroVariant` once |
| `study_live_session_v1` | See 2.2 | F04 | F01, F04, F12 | A running `lobdellState_v4` or `activeTimer` converts once |
| `study_reviews_v1` | `{v: 1, rows: [{id, cardId, runId, at, rating: 1-4, ms, from, to, undoneAt?}], runs: [{id, start, end?, sessionIds: []}]}` | F08 | F08, F09 | Starts empty |
| `study_week_targets_v1` | `{[weekStart]: {[subjectId]: hours}}` | `Study.targets` | F01, F09 to F11, planner | Absent means the base target |
| `study_week_reviews_v1` | `[{id: weekStart, from, to, facts: {}, answers: {}, savedAt, versions: [{at, answers}]}]` | F10 | F09, F10 | The current `analyticsState_v4.weeklyReview` becomes the first row when it holds text |
| `study_log_checks_v1` | `[{id: check key, action: 'ignored' \| 'logged' \| 'missed', at}]` | F10 | F10 | Starts empty |

The device store `study_device_v1` is IndexedDB. It holds the device id, up to 10 restore points, the last download time, migration snapshots and pending row ids. It never syncs.

## 2.2 Shapes

Dated changes

```
study_schedule_dates_v1 = { days: { 'YYYY-MM-DD': {
  skips:    { [blockId]: { reason: 'skip' | 'cancelled', at } },
  shifts:   { [blockId]: { time: '09:30-10:30', at } },
  buffers:  { [blockId]: 'study' | 'break' },
  outcomes: { [blockId]: { followed: boolean, at, corrections: [{at, was}] } },
  blocks:   [ Block ]
} } }
```

Block, in `slotsByDay[day][]` and in `blocks[]`

```
Block = legacy { time, activity, type, adjustable?, skippable?, overnight? }
      + { id, subjectId?, kind, title?, room?, source, reason?, classType?, seriesId?, slotNo?, locked? }
```

| Field | Values | Default for old blocks |
|---|---|---|
| `id` | String | Hash of weekday and content, set by A-4 |
| `kind` | `class`, `study`, `revision`, `break`, `buffer`, `other` | From `type` |
| `source` | `student`, `auto`, `timetable` | `student` |
| `classType` | `L`, `P`, `T` | None. The app shows "Set type" |
| `seriesId` | Joins one class across weekdays | None |
| `slotNo` | 10000 to 99999 | 10000 plus the block's position in weekday and index order |
| `locked` | Boolean. The planner never proposes moving it | `false` for auto, `true` for others |

- `subjectId` fills only on an exact registry match. Other matches wait in a review list with nothing ticked.
- `type` and `activity` stay written, so older code still reads the block. `revision` writes `type: 'study'`.
- `slotNo` is assigned once by `planner.saveBlock` and never reused.

Term

```
study_term_v1 = { current: id | null, terms: [{ id, name, start, end,
  holidays:  [{ id, start, end, name, kind: 'holiday' | 'exam' }],
  overrides: [{ id, date, blockId?, runs?: true, follows?: 0-6 }] }] }
```

- `{date, blockId, runs: true}` means "Class is on".
- `{date, follows: 1}` means that date uses Monday's classes. Study blocks keep the real weekday.

Live session

```
study_live_session_v1 = { id, device, state: 'running' | 'paused' | 'ended', startedAt, plan: [{step, sec}],
  method, origin, reason, goal?, plannedSec, confirmedUntil?, distractions: [], markers: [],
  segments: [{ id, step: 'study' | 'process' | 'break' | 'pause', subjectId, taskId?, topicId?, examId?, blockId?, start, end? }] }
```

The key is removed after Finish or Cancel.

## 2.3 Added fields on existing keys

| Record and key | Field | Type | Default | Writer | Readers |
|---|---|---|---|---|---|
| Subject, `study_subjects_v1` | `name`, `credits`, `type`, `targetSource` | text, number or null, course type, `student` \| `credits` \| `accepted` | none, null, none, `student` | F11 | F02, F06, F07, F09 |
| Session, `study_sessions_v1` | `segments` | `[{step, start, end}]` | none | F04 | F04, F10 |
| Session | `groupId`, `topicId`, `markers` | text, text, `[{id, at, label}]` | none | F04, F08 | F05, F10 |
| Session | `fromPlan` | boolean | false | F10 | F09, F10 |
| Task, `todosState_v4.todos[]` | `subjectId` | text | exact match | F03 | All |
| Task | `repeat` | `{days: number[], until?: date, every?: 1}` | read from `recurring` | F03 | F03 |
| Task | `reminderAt`, `remindedFor` | ISO text | read from the old reminder field | F03 | F03 |
| Task | `rankPin` | number | none | F03 | Planner |
| Task | `examPlanDue` | date | none | F05 | F05 |
| Subtask | `id` | text | hash of task id, position and text | A-4 | F03 |
| Exam, `exams_v1[]` | `subjectId`, `durationMin`, `room`, `seat` | text, number, text, text | exact match, 180 for end and 90 for mid when unset and labelled assumed, none, none | F05 | F02, F05, planner |
| Exam | `ratingHistory` | `[{id, rating, at}]` | empty | F05 | F05 |
| Exam | `pastPaperDone`, `revisionDone` | boolean | false | F05, when the matching plan task is completed or the student ticks it | Planner readiness |
| Exam | `planPrefs` | `{classic, datesOnly, repairs: true}` | defaults | F05 | F05 |
| Topic, `exams_v1[].topics[]` | `id` | text | hash of exam id, name and position | A-4 | F05, F08 |
| Topic | `confidence`, `estimatedMinutes` | `low` \| `medium` \| `high`, number | none, from confidence | F04, F05 | F05, planner |
| Course, `attendanceState_v1.subjects[]` | `subjectId` | text | exact match on the leading code | F06 | F01, F07 |
| Attendance state | `blockPrefs` | `{[blockId]: {courseId?, tracked: true, units: 1}}` | empty | F06 | F06, planner |
| Attendance state | `plans` | `[{id, from, to, blockIds, reason, note, createdAt}]` | empty | F06 | F02, F06 |
| Attendance state | `syncs` | `[{id, courseId, at, was, now}]` | empty | F06 | F06 |
| Attendance state | `defaultGoal`, `prefill`, `useSchedule` | 75, true, `{[weekday]: true}` | as shown | F06 | F06 |
| Mark, `history[]` and `dayLog` classes | `id`, `blockId`, `time`, `kind`, `dutyPending`, `synced`, `corrections` | text, text, text, text, boolean, boolean, `[{at, was}]` | hash, none | F06 | F06 |
| Marks course, `marksState_v1` | `subjectId`, `type`, `attempts`, `firstAttempt`, `attemptsBefore`, `attemptsReview`, `gradeHistory`, `goal`, `pinnedGoal` | As typed in `F07.md` "Types". `attemptsReview` is boolean | See 3.6 migration | F07 | F05, F07 |
| Marks component | `role`, `totalAssumed` | role, boolean | `roleOf(label)`, false | F07 | F05, F07 |
| Marks semester | `planOn` | boolean | true | F07 | F07 |
| Marks state | `rules` | Rules object, 3.6 | 3.6 defaults | F07 | F05, F07 |
| Marks state | `attendanceTable` | `[{id, from: percent, marks}]` | empty | F06, F07 | F06, F07 |
| Marks state | `importLog`, `cutoffsSource`, `cutoffsReview`, `cutoffsBefore`, `cutoffsFilled` | As in `F07.md` | See 3.6 | F07 | F07 |
| Card, `studypro_v7_srs` | `createdAt`, `noteId`, `lastAt`, `suspended`, `heldDue` | ms, text, ms, boolean, ms | none | F08 | F08 |
| Card | `s`, `d`, `baseDue`, `startDue` | number, number, ms, ms | none | F08 | F08 |
| Note, `quickNotes_v1[]` | `subjectId`, `editedAt`, `pinned` | text, ms, boolean | exact match, none, false | F10 | F10 |
| Daily review, `dailyReviews_v1[]` | `id`, `editedAt` | text, ms | from date, none | F10 | F10 |
| Distraction, `distractions_v1.log[]` | `id`, `reason`, `sessionId` | text | hash, none, none | F04, F10 | F10 |
| Link, `study_links_v1` | `until` | date | none, so a dismissal is permanent | Shared layer | Shared layer |

## 2.4 Added settings

All sit in `settings_v4` and go through `Study.settings.set`.

| Field | Default | Owner | Readers |
|---|---|---|---|
| `planning` | `{start: '08:00', end: '22:00', capMin: null, minGapMin: 30, taskMin: 45, protected: []}` | F02 control, F11 link | Planner |
| `todayTiers` | `{now: true, due: true, exam: true, cards: true, pace: true}` | F01 | Planner |
| `streakMinMinutes` | `null`, which keeps the daily goal rule | F01 | `Study.streak` |
| `focusMethod` | `30/12/5` | F04 | F01, F04 |
| `weeklyTargetMode` | `sum`. A stored `weeklyGoal` that differs from the sum is kept as `override` until the student chooses | F11 | F01, F09, F10 |
| `studyHoursPerCredit` | 1.5 | F11 | F11 |
| `goalPins` | All seven days pinned for existing data | F11 | F11 |
| `restDays` | `[]` | F11 | Planner, F01, F09, streak |
| `smartRules` | `{examAhead: true, steadyGap: true}` | F11 | F10, F11 |
| `cards` | `{timing: 'classic' \| 'memory', offered: false, target: 0.9, newPerDay: 15, dailyMin: 30, examFit: true, order: 'exam', addTime: true}` | F08 | F01, F08 |
| `logChecks` | `{missed: true, overlap: true, long: true}` | F10 | F10 |
| `hideCatchUp` | `false` | F09 | F09 |
| `learnPlaces` | `true` | F12 | F12 |

- `protected` rows are `{id, days, start, end, label}`.
- `weeklyGoal` always holds the effective number, because older code reads it.
- `dailyGoalByDay` keeps its shape and is written in full. A rest day stores the last nonzero goal there.

## 2.5 Shapes that sibling apps read

| Reader | Value that keeps its meaning |
|---|---|
| Hub index, Hub gate, push client | `todosState_v4.todayStats`, `todos[]`, `dailyGoalByDay` |
| Hub index, push client | `exams_v1[]` fields in use today |
| Hub index, push client | Attendance `currentTotal`, `total`, `goal`, `history[].type` |
| Push client, `hub-nav.js` | Card `due`, and decks as the only top level of `studypro_v7_srs` |
| `hub-nav.js` | Globals `v7OpenDeck` and `v7OpenReviewQueue` |
| Hub task bridges | `recurring`, ids and Hub flags on tasks |

---

# 3 Planner, recommend, capture and marks

## 3.1 Planner

`src/planner.js` defines `Study.planner`, `Study.targets`, `Study.recommend` and `Study.taskOrder`. Reads are pure. Writes run in `undo.run`. Minutes count from midnight of the block's start date, so an overnight end exceeds 1440.

```
planner.on(date)                          -> Day
planner.current(now?) / next(now?)        -> DayBlock | null
planner.classesOn(date)                   -> DayBlock[]
planner.classesBetween(from, to, {subjectId?, blockIds?}) -> DayBlock[]
planner.gaps(date, {from?, until?, min?}) -> [{date, start, end, minutes}]
planner.capacity(from, to)                -> {minutes, days: [{date, gapMin, capMin, plannedMin, freeMin}]}
planner.estimate(task)                    -> {minutes, source: 'typed'|'default', suggestion?: {minutes|ratio, n, scope}}
planner.propose({items, from, to, subjectId?, replace?}) -> {placed: Proposal[], unplaced: [{item, why}]}
planner.replacement(date, blockId)        -> Proposal | null
planner.accept(proposals, {label, extra?}) -> UndoResult
planner.saveBlock(target, block)          // target is {weekday} or {date}
planner.removeBlock(ref)
planner.change(date, blockId, {skip?: 'skip'|'cancelled', shift?: '09:30-10:30', buffer?: 'study'|'break', outcome?: boolean})
                                          // null clears one change
planner.outcome(date, blockId)            -> {followed: boolean | null, source: 'session'|'tap'|null}
planner.term                              -> {current, get, save, setHoliday, setOverride, remove, dayKind(date), weeksLeft()}
planner.settings()                        -> settings_v4.planning with defaults
planner.block(date, blockId) / weekly(weekday) / hasTimetable()
planner.unmarkedClasses(date?)            -> DayBlock[]
planner.tracked(task) / left(task)        -> minutes
planner.topicMinutes(topic)               -> minutes
planner.exams()                           -> upcoming exams by date and time
planner.readiness(exam)                   -> {label, tone, text, work, free, rank, planned?}
planner.split(item, parts)                -> Item[]
planner.problem(block)                    -> string

Day      = { date, weekday, classWeekday, kind: 'normal'|'holiday'|'exam'|'outside-term', label?, blocks: DayBlock[] }
DayBlock = Block & { origin: 'weekly'|'dated'|'exam'|'makeup', start, end, patternTime?, state, cancelled,
                     suspended, clashes: id[], outcome }          // state is 'on'|'skipped'|'shifted'
// replace is [{date, start, end}], the times of pending proposals to keep free
Item     = { key, kind: 'task'|'topic'|'paper'|'revision'|'subject', ref, subjectId, minutes, before?: datetime,
             after?: datetime, window?, tier, order: number[], reason, split?: boolean, last?: boolean }
Proposal = { id, item, date, start, end, reason }
```

**Resolving a date**

1. Take the weekly blocks of the real weekday. With a `follows` override, take classes from that weekday and other blocks from the real one.
2. Outside the term, classes are suspended. Without a term, no date is outside it.
3. On a holiday or in an exam week, classes are suspended unless an override says the class runs.
4. Apply dated skips, shifts and buffers. An undated legacy change applies when no dated change exists for that block.
5. Add dated blocks, attendance make-ups and exams. An exam without a time shows as an all-day marker and takes no free time.
6. Sort by start, then end, then id. Mark clashes between blocks that take time.

**Free time**

1. Start with the study window. Today starts at the next 5 minute mark.
2. Remove classes, study blocks, breaks, exams, make-ups, protected times and "Other" blocks. Skipped, cancelled and suspended blocks take no time.
3. A buffer set to study counts as busy. An unset buffer also counts as busy.
4. Drop gaps under `minGapMin`.
5. Day capacity is the smaller of gap minutes and cap minus study already planned or done that day. `capMin: null` uses that day's goal. A rest day has zero capacity.

**Estimates**

- A typed estimate wins. Otherwise the length is 45 minutes, labelled "Default".
- A suggestion for an empty estimate is the median actual time of the last 10 similar tasks. A typed estimate gets the median overrun, such as "Usually 1.4×".
- Similar means the same subject and category. With fewer than 3 matches, category alone is used. Below 3 again, no suggestion shows.
- The planner uses the suggestion only after the student accepts it.

**Placing**

1. Sort items by `tier`, then `order`, then earliest `before`, then `key`.
2. The tiers match 3.2. An overdue or due-today task is 2, an exam item within 7 days is 3, and everything else is 5.
3. Inside a tier, each feature supplies `order`.

| Caller | Items and `order` |
|---|---|
| F02 Plan my week | Tasks by due date then points, then exam topics by exam date then confidence, then subjects by hours under target. Those hours leave out study blocks already planned for the rest of the week |
| F03 Fit today | `taskOrder()` position |
| F05 Plan and repair | Low, Medium or none, High topics, then the past paper. Final revision has `last: true` |
| F09 Catch-up | One subject item per 60 minutes of gap, after planned study blocks are taken off |

4. Give each item the earliest gap that holds its whole length before its `before` time and inside its window. A `last` item takes the latest gap that fits.
5. A subject or topic without a due time prefers the hour band with the most measured study when two gaps start on the same day.
6. Never move, shorten or cross an existing block. Never exceed day capacity.
7. A task longer than any gap offers a split. Parts are at least 25 minutes and need acceptance.
8. An item with no place goes to `unplaced` with one of "No gap before Fri", "Daily limit reached", "Longer than any gap" or "Due date has passed".
9. Items already placed, or whose key is dismissed, are left out. One item appears in one proposal, whichever feature asks.

`accept` checks every gap again. A proposal whose gap has gone returns to the preview with "This time is taken now". The others wait for the student. Accept writes dated blocks with `source: 'auto'`, `reason` and `locked: false`. A task gets a `task-block` link, a topic a `topic-block` link, and a past paper or final revision an `exam-block` link.

**Outcomes** A session counts for a block when `blockId` matches, or when the subject matches and at least half of the block's time overlaps. Any such session makes `followed` true. Otherwise the stored tap applies.

**Targets**

```
Study.targets.week(date, subjectId?)  -> {hours, base, source: 'sum'|'override'|'this-week'}
Study.targets.day(date)               -> hours            // 0 on a rest day
Study.targets.pace(date, subjectId?)  -> {doneSec, expectedSec, targetSec, gapSec, dueTonightSec, status}
Study.targets.setWeek(weekStart, subjectId, hours) / clearWeek(weekStart, subjectId)
Study.targets.suggest(weekStart)      -> [{key, subjectId, from, to, rule, data}]
```

- Expected time is the target × the goals of finished days ÷ the goals of all seven days. Today shows separately as "due tonight".
- Status is Done at the target, Behind at a gap of 30 minutes or more, Ahead at 30 minutes or more above expected, and On pace otherwise.

| Suggest rule | Condition | Proposal |
|---|---|---|
| Exam ahead | An exam is within 14 days | Raise that subject by 20% for each week until the exam, as one-week targets |
| Steady gap | Three full weeks over 25% off target in one direction | Move the base target 10% towards the median, rounded to 0.5 h |

When both rules match one subject, Exam ahead wins. At most three proposals show, with the largest gap first.

**Streak** The default rule counts days that met that day's goal. With `streakMinMinutes`, a day counts at that many minutes. Today never breaks a streak. A rest day neither adds nor breaks.

**Open differences in the code** `src/planner.js` was read while the lead was building it. These points still differ from this section.

| Point | This plan | Code as read |
|---|---|---|
| Past paper and final revision | `accept` adds an `exam-block` link, so a second plan skips them | No link, so a second plan places them again |
| Task weights | Read from `study_task_prefs_v1.weights` | Fixed defaults |
| "Not now" on a task | `taskOrder()` moves it to Later for today | `recommend()` hides it and `taskOrder()` still lists it first |
| Order inside tier 3 | Exam order first, then points | Points only, so Today and Tasks can name different first tasks |
| A placed task below the top | It takes the tier of the task above it | It and every task above it join tier 2 |

## 3.2 Recommend

```
Study.recommend({limit = 5, for = 'today' | 'focus', origin?, now?}) -> Action[]
Action = { key: 'kind:id', kind: 'block'|'class'|'task'|'topic'|'exam'|'cards'|'subject', id, tier, subjectId?,
           title, minutes?, verb, reasons: [{text, open}], start?: {subjectId, taskId?, topicId?, examId?, blockId?, minutes} }
```

| Tier | Name | Members | Order inside |
|---|---|---|---|
| 1 | Now | Current study block, then unconfirmed classes that have started today | Start time |
| 2 | Due | Tasks overdue, due today or pinned | `taskOrder()` |
| 3 | Exam | Exams within 7 days. The action is the exam's first tier 3 task in `taskOrder()`, else the lowest-confidence open topic, else revision | Exam date and time, then readiness Short first |
| 4 | Cards | One row for all due cards | One row only |
| 5 | Pace | Subjects at least 30 minutes behind | The current v7 score, highest first |

1. An `origin` wins in Focus. A pick for today wins next, then pinned rows in their pin order, then the tiers.
2. A pick or pin that is done, deleted or dismissed drops out.
3. A tier adds at most two rows. The rest become one "more" link.
4. A task tied to an exam within 7 days appears once, in its highest tier.
5. A subject already named by a higher row does not get a pace row.
6. Lengths come from the block, the estimate, the topic minutes or the focus method. They shrink to end before the next block that takes time.
7. Reasons include every matching fact. The order is tier fact, exam, deadline, pace, then open age.
8. `calcDeadline` keeps its bands of 2, 5, 10 and 21 days. It reads `studypro_v7_deadlines`, unfinished exams and open task due dates.
9. Ties end with the earlier due time, then registry order, then id. The same data always gives the same list.
10. `for: 'focus'` leaves out class check-ins and card runs.
11. `Study.today` holds the day's choices through `get()`, `pick(key)`, `notNow(key)`, `pin(key, index)` and `unpin(key)`.
12. The returned array also has `more`, a count per tier, and `failed`, the sources left out.
13. Results are not stored. The function runs on `study:change`, at block edges and at midnight.

## 3.3 Task order

```
Study.taskOrder({filter?}) -> [{task, group: 'next'|'waiting'|'later', tier, points, factors: [{name, points, max, text}]}]
```

| Factor | Default weight | Points |
|---|---|---|
| Overdue or due today | 50 | Full |
| Due later | 45 | min(1, minutes left ÷ free minutes before due) × weight. Zero free minutes gives full weight |
| Priority | 20 | Urgent and High full, Medium half, Low none |
| Subject exam within 14 days | 15 | (15 − days left) ÷ 15 × weight, from 0 to 14 days |
| Subject behind target | 10 | min(1, gap ÷ weekly target) × weight |
| Open longer than 7 days | 5 | 1 point for each full week past day 7, up to the weight |

1. The tiers are Due (2), Exam (3) and other work (5). An exam task has an `examPlanId`, or shares a subject with an exam, within 7 days.
2. Pinned tasks come first and belong to tier 2.
3. Inside tier 3, the exam order of 3.2 comes first. Inside every tier, higher points then come first. Ties use due date and time, then legacy `priority` with Urgent first, then manual order, then id.
4. A task with `rankPin` takes that position in the finished list. At the top it joins tier 2. Elsewhere it takes the tier of the task above it.
5. Waiting holds blocked tasks. Later holds tasks without a due date and exam, and tasks due after 14 days, unless pinned.
6. Minutes left are the estimate minus tracked time, with a floor of 10.
7. Scores are never stored.

8. A task under "Not now" moves to Later with "Not today" until tomorrow.

Without a pick or pin on Today, the first task in `recommend()` is always `taskOrder()[0]`. When tiers 2 and 3 hold no task, Today names no task.

## 3.4 Capture

`src/capture.js` holds one parser. The add line, schedule line, exam composer, F12 input and log field all call it.

```
Study.capture.read(text, {context: 'any'|'task'|'block'|'exam'|'log'|'card'|'course', date?}) -> Reading[]
Study.capture.lines(text, options)   -> [{line, readings, problem?}]
Study.capture.commit(reading)        -> UndoResult with result {kind, ids}
Reading = { kind, title, chips: [{type, value, text, from, to, state: 'sure'|'assumed'|'unclear'}], problem?, first: boolean }
```

| Token | Accepts | Result |
|---|---|---|
| Subject | Code, alias, or name through `subjects.resolve`. `205` matches one code that ends in it | `subjectId`. A near match is `unclear` |
| Date | `today`, `tomorrow`, `yesterday`, `fri`, `next fri`, `in 3 days`, `25/12`, `12 jan`, with or without `due` | Local date, read as DD/MM |
| Time | `7pm`, `19:00`, `9-10`, `10am` | Time or range |
| Length | `45m`, `1h30m`, `1.5h`, `90 min` | Minutes |
| Repeat | `every day`, `every weekday`, `every mon`, `mon wed fri` in a block | `repeat`, or block days |
| Priority | `!low`, `!medium`, `!high`, `!urgent` | `priority` |
| Type | `class`, `lecture`, `lab`, `tutorial`, `study`, `mte`, `ete`, `ca1` | Block or exam type |
| Room | `26-307`, in the block context only | `room` |

Rules

1. `fri` means the next Friday, and today counts when today is Friday. `next fri` means the Friday of next week.
2. A bare hour range from 1 to 6 counts as afternoon, and one at 7 does when the previous block ends after it. A leading zero keeps the night hour. The chip is `assumed`.
3. The text `HH-HH` is a time in a block. A token with three digits after the hyphen is a room.
4. Words inside quotes stay in the title. Unknown words stay in the title.
5. A bare `high` stays in the title, with an offered chip.
6. A past year or an impossible date is `unclear`. A log in the future is refused.
7. Legacy forms `code: title due …`, `todo:`, `logged 45m mth`, `card mth | front | back` and `mth 30` keep their meaning.
8. A missing subject shows "No subject" and saves as `Other`.
9. A repeat writes `repeat` as the source and the nearest legacy `recurring`. Every day gives `daily`, one weekday gives `weekly`, Monday to Friday gives the current weekday value, and other sets give `weekly`.

First row for F12, in order

1. An opening `log`, `logged`, `card`, `todo`, `todo:` or `code:` gives that capture.
2. A subject with a length gives Start for that length.
3. An exact command name or alias, with valid arguments, gives the command.
4. An exact title, code or alias gives Open on that record.
5. A subject plus a date, or text with a date, length, repeat or `!priority`, gives Add task.
6. A title that starts with the text gives Open on the best record. Ties use the nearest date, then the title.
7. Anything else gives Add task.

## 3.5 Class facts for attendance

- `classesOn` returns blocks of kind `class` and make-ups. It keeps skipped and cancelled ones with their state, and leaves suspended ones out unless "Class is on".
- `ttClassesOn(key)` stays the legacy entry point and wraps `classesOn`. A weekday with old timetable entries uses them until `useSchedule[weekday]` is true.
- A mark matches a class by `blockId`, then `slotNo`, then the legacy day and slot.
- `units` multiplies both held and left counts for that block. It never changes past marks.

## 3.6 Marks engine

`src/marksrules.js` follows `rework/proposals/F07.md`, from "Rules engine" to "Unconfirmed rules". Its types, signatures, guards, pass checks, need steps, attempts, grade labels, migrations and tests 1 to 54 are adopted by reference. The corrections below replace the matching text there.

```
roleOf(label)                                     -> Role | null
courseType(course)                                -> CourseType | null
courseIssues(course, cutoffs)                     -> Issue[]
sitting(course, attempt | null, rules)            -> Component[]
passChecks(course, parts, rules)                  -> {checks, total, complete, status}
gradeBand(total, cutoffs, rules)                  -> Grade
evaluate(course, attempt | null, cutoffs, rules)  -> {...passChecks, grade, issues}
courseResult(course, cutoffs, rules)              -> {from, total, estimate, counted, label, used}
need(course, attempt | null, paper, target, cutoffs, rules, expected?) -> Need
gpa(rows, rules)                                  -> {value, display, points, graded, credits, excluded, label}
planTargets(rows, fixedPoints, requiredPoints)    -> {grades, points, feasible}
retakeOptions(rows, target, cutoffs, rules)       -> [{courseId, from, to, gain, reaches}]
gpaRange(rows, cutoffs, rules)                    -> {low, high}
migrateCutoffs(state) / migrateCourse(course)
suggestAttendance(percent, table | null, outOf)   -> {marks, row} | null
Study.marks.needFor(examId, target?)              -> {need, text, courseId, componentId | attemptId} | null
Study.marks.openEntry(examId)                     // opens the linked score field
```

**Rules object**

| Setting | Default | Other values | Status |
|---|---|---|---|
| `combinedMethod` | `weightage` | `raw` | Not confirmed |
| `boundary` | `exact` | `round` | Not confirmed |
| `retake30` | `apply` | `waive` | Not confirmed |
| `attemptsAllowed` | 5 | 1 to 10, with a limit per course | Not confirmed |
| `gpaDisplay` | `round` | `truncate` | Not confirmed |
| `practicalRetakeMte` | `spread` | `exclude` | Not confirmed |

**Corrections to the proposal**

1. `practicalRetakeMte` replaces "Attempts" rule 4. With `spread`, a retake shares the MTE weight across all end papers by weight, as today. Each paper gets `w ÷ Σ end weights × (Σ end weights + MTE weight)`. With `exclude`, the whole MTE weight moves to the theory ETE. The pass check for the practical uses its raw percentage in both modes.
2. `planTargets` breaks a credits ÷ difficulty tie in favour of the course at the lowest grade step. A further tie uses more credits, then course order.
3. Migrated `attemptsBefore` sets `attemptsReview: true`. It counts towards F only after the student confirms it.
4. `retakeOptions` keeps the current improvement advice.
5. `goal` and `pinnedGoal` are optional. The plan works with neither.
6. The D cutoff is always 40. A stored D cutoff is ignored.

**Worked cases**

| Tests | Use |
|---|---|
| 1 to 43 and 45 to 53 | As written |
| 44 | Run with `practicalRetakeMte: 'exclude'`. Expect 58, B |
| 44b | The same input with `spread`. ETE weight becomes 43.75 and practical 31.25. The retake is 23 + 17.5 + 18.75 = 59.25, B |
| 54 | Expect A+, A+ and D under correction 2 |
| 55 | A course migrated with `chancesUsed: 5` and a failed sitting stays E until the attempt count is confirmed, then reads F |
| 56 | Actual F and a later passing retake estimate. Counted stays F, Actual, with the estimate beside it |

The judge read tests 23, 42 and 49 to 53 without running them, so the build must run them.

## 3.7 Card timing

FSRS-4.5 with default weights, computed locally in `src/cards.js`.

```
w = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474,
     0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755]
recall(t, s)       = (1 + 19/81 × t / s) ^ −0.5
interval(s, r)     = s × 81/19 × (r ^ −2 − 1)
first s(G)         = w[G−1]
first d(G)         = clamp(w4 − (G − 3) × w5, 1, 10)
next d             = clamp(w7 × first d(3) + (1 − w7) × (d − w6 × (G − 3)), 1, 10)
s after recall     = s × (1 + e^w8 × (11 − d) × s^−w9 × (e^(w10 × (1 − R)) − 1) × hard × easy)
s after a lapse    = min(s, w11 × d^−w12 × ((s + 1)^w13 − 1) × e^(w14 × (1 − R)))
```

- G is 1 Again, 2 Hard, 3 Good and 4 Easy. `hard` is w15 for Hard, and `easy` is w16 for Easy. Both are 1 otherwise.
- These values were written from memory. The F08 builder checks them against published test vectors. If they cannot be checked, Memory timing stays off and Classic ships as the default.
- Intervals round to whole days with a minimum of 1. Hard ≤ Good ≤ Easy always holds, and Good is at least one day above Hard after the first review.
- Existing cards convert at their first rating after acceptance. `s = max(1, interval)`. `d` is solved so an on-time Good multiplies `s` by `ef`, then limited to 1 to 10. A lapsed card with `reps` 0 starts at `s` 0.4872.
- Ratings still write `interval`, `reps`, `lapses`, `ef` and `due`, so Classic can resume.

**Exam fit**

1. Collect linked cards whose `baseDue` falls after the exam day.
2. Sort by predicted recall on exam day, highest first.
3. Give each card the latest day before the exam that has room under `dailyMin`, counting reviews already due.
4. When no day has room, use the least loaded day and say "Over your daily limit by 12 min".
5. `due` becomes the earlier of `baseDue` and the fitted day. It never falls before today.

---

# 4 Conflict rulings

| # | Conflict | Ruling |
|---|---|---|
| 1 | Four planners | One planner in `src/planner.js`, owned by the lead. F02, F03, F05 and F09 pass items, a range and a filter |
| 2 | Planner settings differ | One `settings_v4.planning` group. The task default is 45 min. The window starts at 08:00 to 22:00, is labelled "App starting value" and is question 3 |
| 3 | Placement order differs | Tiers from 3.2 come first. Each feature's `order` applies inside its own items |
| 4 | Three orders for what comes next | `recommend()` owns the order for Today, Tasks and Focus. F03 points sort tasks inside a tier |
| 5 | Separate "Not now" and "Not this" | Both write `study_today_v1.notNow` |
| 6 | One-off blocks in two places | `study_schedule_dates_v1` holds them. Blocks have no `dates` field. The lead corrects C-7 in `CONNECTIONS.md` |
| 7 | "Class is on" stored twice | `study_term_v1.overrides` holds it, and also holds "follows Monday". The dated store has no `held` map |
| 8 | Attendance slot numbers | 10000 to 99999, assigned once by `planner.saveBlock` |
| 9 | "Not tracked" and class type | F02 owns class type on the block. F06 owns tracking and `units` in `blockPrefs`. F06 adds its controls to the block popover through `Study.actions` |
| 10 | Four parsers | `Study.capture` is the only parser and takes a context. `!high` sets priority. A bare `high` stays in the title with an offered chip |
| 11 | Two repeat shapes | `repeat` is the source. The nearest `recurring` value is written beside it for Hub apps |
| 12 | Three places change targets | F11 owns targets and the two rules through `Study.targets`. F09 and F10 call it |
| 13 | A running timer blocks undo | Settled in the built layer, which reverses single fields. A-4 adds the missing row ids |
| 14 | The ledger lacks fields | A-1 extends it once, before wave 1 |
| 15 | The 14-day prune | A-20 stops it. The lead corrects L-6 in `CONNECTIONS.md` |
| 16 | Single keys collide | `Study.keys` holds one map with scopes. `D` and `R` keep their global meaning outside Focus and Flashcards. F12 owns global keys |
| 17 | Two attendance conversion tables | `marksState_v1.attendanceTable` is the only table. It starts empty. F06 and F07 both open the same editor, built by F07 |
| 18 | A crowded end strip | F04 owns it. Order is time, rating, note, Task done. The topic question shows for topic sessions only. Card runs use the F08 summary |
| 19 | Three result entry points | F07 writes scores. F05 and F12 call `Study.marks.openEntry` |
| 20 | Three writers of block outcomes | The dated store holds them, through `planner.change`. A session always wins over a tap |
| 21 | Rest days read as missing | Study features read `restDays`. The Hub shows a normal goal, and the setting says so |
| 22 | Whole-key sync loses rows | Rows have stable ids. A-18 puts back rows created on this device that a remote copy never contained. Settings states the limit |
| 23 | Suggestions pile up | Section 0.4 gives one primary place per problem. One dismissal hides it everywhere for the day |

Two more rulings came up while joining the winners

| Topic | Ruling |
|---|---|
| MTE weight on a practical retake | F07 stops spreading it, and the task keeps current behaviour. `practicalRetakeMte` therefore starts at `spread` |
| Memory timing for current users | F08 converts cards at the first rating, and the judge asks for consent. Classic stays until the student accepts |

---

# 5 Editable and locked fields

Every edit has undo. Reasons for locks sit in the last column.

| Record | Editable | Locked | Reason for the lock |
|---|---|---|---|
| Today action | Pick, pin, Not now, tier switches | Reasons, order inside a tier, length shown | Computed from source records |
| Weekly block | Subject, title, kind, time, type, room, repeat days, Adjustable, Skippable | `id`, `seriesId`, `slotNo`, `source` | Links and past marks depend on them |
| Dated change | Skip, reason, shift, buffer | Date it was made | History |
| Dated block | All block fields, date, lock | `id`, `source`, `reason` | Identity, and a record of why the app proposed it |
| Block outcome from a tap | Followed or Missed, as a correction | First value | History |
| Block outcome from a session | None | Value | Computed from the ledger |
| Exam or make-up on the schedule | None here | Position | F05 or F06 owns it |
| Task | Title, subject, list, priority, dates, window, time, estimate, category, repeat, steps, links, reminder, dependency, pin, order, placement | `id`, created and completed times, previous repeat id | Identity and history |
| Task progress | Value, without steps | Value, with steps | Computed from steps |
| Task actual time | Through sessions | Total | Computed from the ledger |
| Task score and suggestion | Weights, switches | Points, reasons, suggested length | Computed |
| Hub task | Tick, cross, pin, priority, estimate, steps, placement, hide | Title, due date, window | The owner app rewrites them |
| Archived task | None until restored | All | It is history |
| Task template | Name, tasks, order | Contents of built-in templates | Duplicate one to edit it |
| Saved view | Name, filters | `id` | Identity |
| Live session | Subject, task, length, goal, segment edges | `id`, start of the first segment | Identity and history |
| Saved session | Subject, start, length, by correction. Task, exam, topic, rating, note | `id`, `source`, `groupId`, created time, original values | They record what happened |
| Distraction | Reason, removal | Time | History |
| Focus preferences | All | Lengths of 30/12/5 | It is a named method. Custom sits beside it |
| Exam | Subject, category, type, mode, name, date, time, duration, room, seat, rating | `id`, days left, `ratedAt`, earlier ratings | Identity, computed value and history |
| Exam topic | Name, order, tick, confidence, minutes | `id` | Links depend on it |
| Plan task | All task fields, exam link | `examPlanDue` | It tells the student's date from the app's date |
| Readiness and marks need | Target grade, method, topic minutes | Label, sums, binding rule | Computed |
| Attendance course | Code, title, goal, order, archive, starting numbers, upcoming count | Percentage, budget, recovery | Computed |
| Attendance mark | Result, by correction. Duty leave state, note | `id`, time, first value | History |
| Planned absence | Dates, classes, reason, until confirmed | `id`, created time | Identity and history |
| Portal sync | Entered numbers, by correction | Date, earlier numbers | History |
| Old timetable class, make-up | Subject, day or date, time, room, kind | `slot` | Past marks point at it |
| Marks term | Name, goal, order, plan switch | `id` | Identity |
| Marks course | Name, code, credits, type, order, term, aim, pin, difficulty, lock, attempt limit, attempts before | `id`, estimate, total, verdict, need | Identity and computed values |
| Component | Name, role, weight, score, maximum, order | `id` | Links depend on it |
| Attempt | Score, maximum, date, linked exam | Number, kind, first sitting record | History |
| Actual grade | Grade | `gradeHistory` | History |
| TGPA and CGPA | None | Value | Computed |
| Cutoffs | O to C | D at 40 | It is the pass rule |
| Marks rule settings | Each choice | "Not confirmed" label | Only the user can confirm the rule |
| Saved plan | Name, pins | Result, changed count | Computed |
| Import record | None | Time, previous values | History |
| Flashcard | Front, back, deck, topic, order, suspended. Next date through Review now, Postpone and Suspend | `id`, `ef`, `interval`, `reps`, `lapses`, `s`, `d` | The timing rule sets them |
| Card review | Undo of the last one | Rating, time | History. Undo marks the row and keeps it |
| Card settings | Mode, target, limits, exam fit, order | Predicted recall, forecast | Computed |
| Weekly goals | Tasks, sessions, streak | Hours | It mirrors the weekly target |
| Deadline | Subject, label, date | `id` | Identity |
| Quick note | Text, subject, pin, links | `id`, created time | Identity and history |
| Daily review | Both answers | Date | It names the day |
| Weekly review | Answers, as a new version | Saved facts, earlier versions | C-21 forbids rewriting them |
| Record check | Ignore, switches | Finding | Computed |
| Subject | Code, name, colour, credits, type, target, order, aliases, archived | `id`, time studied | Links and the ledger own them |
| Term | Name, start, end, holidays, overrides | Weeks and classes left, `id` | Computed, identity |
| Target and daily goal | Hours, override, pins, rest days | Expected time, gap, status | Computed |
| Suggestion | Proposed value | Reason, data used | It records why the app suggested it |
| Link | Add, unlink, change target | `id`, type, created time | Identity and history |
| Recent place | Forget | Count, last used | Computed |
| Backup and restore point | None | Contents, time | A changed backup would not restore the past |
| Achievement and streak | Streak minimum | Value, date earned | Computed and history |

---

# 6 Rejected ideas and unmet expectations

## 6.1 Rejected ideas

| Feature | Idea | Reason |
|---|---|---|
| F01 | C day line | F02 owns the day view |
| F01 | A expanding cards | Queue rows and the facts line cover them |
| F02 | C tray and board | It leaves planning to the student and adds three input paths |
| F02 | C hold-to-drag on phones | It competes with scrolling |
| F02 | C scope switch | It is a mode that invites wrong edits |
| F03 | C day columns and `doDate` | Dated blocks already hold the plan |
| F03 | C capacity line | The planner reports what does not fit |
| F04 | A two engines with a coordinator | Two clocks can drift |
| F04 | C session track | It is a third editor for dated blocks |
| F04 | C automatic run through study blocks | Starting a block stays the student's action |
| F05 | C `study_topics_v1` | It duplicates `exams_v1[].topics[]` |
| F05 | C recall dates of 1, 3 and 7 days | They form a second review scheduler |
| F05 | C runway as the opening view | It hides the list that most tasks start from |
| F06 | C term map as the main view | It slows daily check-in |
| F06 | C opening balance and derived totals | One wrong balance shifts every total |
| F07 | C draggable track | It is undefined while several papers are pending |
| F07 | C two handles for theory + practical | Each handle depends on an assumption about the other |
| F08 | C recall sheet | It depends on one topic list per subject |
| F08 | C rating rows in place | Nearby rows can reveal answers |
| F09 | C question view | It hides charts that students compare today |
| F09 | C pins | Collapsible groups cover the need |
| F10 | C day page with a time axis | It is another day view beside F02 |
| F10 | C edge drag on sessions | Typed correction is exact and works on phones |
| F11 | C Tune popovers | Four features would share one control, and locations would move |
| F11 | C 200-entry timeline | Restore points, undo and the rule log cover recovery |
| F11 | C day drag for holidays | Date fields work on every device |
| F12 | C thing-first flow as the only path | It demotes text capture |
| F12 | A two inputs | One field covers both jobs |

## 6.2 Unmet expectations

| ID | Expectation | State | Reason |
|---|---|---|---|
| EC-3, EV-14 | Drag blocks by touch, or drag a task onto a day | Mouse block drag only | Touch drag competes with scrolling. Place and exact times do the job |
| EC-6 | A/B week rotation | One-off changes only | No LPU timetable in the audit uses it |
| EC-13, EC-21, EC-33, ES-21, EV-33 | Alerts while the app is closed | Page open only | A closed page cannot alert without a push server. The existing paired push stays |
| EC-14 | Board and calendar views of tasks | Saved views only | The schedule and the ordered list cover both jobs |
| EC-16 | Task tied to a marks component | Open | It needs a new link type and no winner supplies it. It goes to `BACKLOG.md` |
| EC-22 | A growing visual reward | Streak and heatmap | Zen Garden is a sibling app |
| EC-32 | LPU attendance rules by class type and marks band | Percentage, type and an empty table | The table is unconfirmed |
| EC-38 | Grade trend across terms | Open | It needs a second term of data. It goes to `BACKLOG.md` |
| EC-39 | Credits to degree | Open | The degree credit total is unknown |
| EC-42 | Cloze, reversed cards and images | Open | Images exceed local storage, and card types change the shape Hub reads |
| EC-44 | Cards from a note | Topics only | Note selection has no winner |
| EC-50 | One academic dashboard | Today facts line and subject page | A separate dashboard would repeat four pages |
| EC-52, EC-54 | Rich notes and attachments | Open | Storage limits, and no winner supplies them |
| EC-60 | Hindi and other languages | Open | Every text would need translation |
| EC-63, EV-30 | Install prompt | Open | The manifest and service worker belong to the Hub |
| ES-1 | Tags and rooms in task capture | Rooms in blocks only | `#` and `@` already appear in student titles |
| EV-22, EV-23 | Swipe and long press | Open | The visible ✓ and More button do the same work without a hidden gesture |
| BUG-8 | Hub search keyboard faults | Open | `hub-nav.js` is a sibling file |

## 6.3 Expectations kept or met by the shared layer

| ID | Expectation | Where |
|---|---|---|
| EC-2 | Day view with a time axis and tap to add | F02 Hours view |
| EC-8 | Printable timetable | F02 SF-13 |
| EC-23, EC-24 | Exam list, calendar and topic checklist | F05 keeps all three |
| EC-56, EV-36 | Theme, text size, motion and contrast settings | F11 S4, F12-S12 |
| EV-7, EV-10 | Undo after delete, and one global Ctrl or ⌘ + Z | `Study.undo` |
| EV-25 | Feedback on every action | Section 0.3, Success |
| EV-29 | Empty states that name the next step | Section 0.3 and each States table |
| EV-35 | Keyboard access, focus and live regions | Check G-3 |
| EC-65 | Native widgets and store packaging | Out of scope with OS-1 to OS-14 |

---

# 7 Build waves

## 7.1 Order

| Step | Who | Work | Exit check |
|---|---|---|---|
| Wave 1, lead step | Lead | A-1 to A-26, `src/planner.js`, `src/capture.js`, migrations for ids, new checks for both files | Foundation tests in `CONNECTIONS.md`, the planner and capture tables in 8.3, and `run-all.sh` pass |
| Wave 1, builders | 5 in parallel | F02, F04, F07, F08, F11 | Feature checks pass with only that feature present, then together |
| Wave 2, builders | 5 in parallel | F03, F05, F06, F09, F10 | Same, plus J-1, J-3, J-4, J-5 and J-6 |
| Wave 3, builders | 2 in parallel | F01, F12 | Same, plus J-2, J-7 and J-8 |
| Wave 3, lead step | Lead | Remove hidden legacy bodies and dead craft files, final contrast, print, offline and Hub checks, docs | Every check in section 8 passes |

Why the features sit in these waves

- F02, F04, F07, F08 and F11 need only the lead step.
- F03, F05, F06, F09 and F10 use the F04 session start, the F07 need, the F02 block popover or the F11 targets.
- F01 and F12 show and call every other feature.

Until a later wave lands, an earlier feature must not show a dead control. `Study.actions.for`, `Study.facts.for`, `Study.commands` and `Study.marks` return nothing when their owner is absent, and the caller then leaves the control out.

## 7.2 File ownership

| Wave | Owner | New files | Patches |
|---|---|---|---|
| 1, lead step | Lead | `src/planner.js`, `src/capture.js`, `src/patching.py`, `docs/upgrade/planner.cjs`, `docs/upgrade/capture.cjs` | `build.py`, `src/connect.*`, `src/surfaces.*`, `src/data.py`, `src/types.py`, `docs/upgrade/contracts.d.ts` |
| 1 | F02 | `src/schedule.js`, `src/schedule.css`, `src/schedule.py`, `docs/upgrade/f02.cjs` | Its functions in 7.3 |
| 1 | F04 | `src/session.js`, `src/session.css`, `src/session.py`, `docs/upgrade/f04.cjs` | Its functions in 7.3 |
| 1 | F07 | `src/marksrules.js`, `src/marks.js`, `src/marks.css`, `src/marks.py`, `docs/upgrade/f07.cjs`, `docs/upgrade/marksrules.cjs` | Its functions in 7.3 |
| 1 | F08 | `src/cards.js`, `src/cards.css`, `src/cards.py`, `docs/upgrade/f08.cjs` | Its functions in 7.3 |
| 1 | F11 | `src/setup.js`, `src/setup.css`, `src/setup.py`, `docs/upgrade/f11.cjs` | Its functions in 7.3 |
| 2 | F03 | `src/tasklist.js`, `src/tasklist.css`, `src/tasklist.py`, `docs/upgrade/f03.cjs` | Its functions in 7.3 |
| 2 | F05 | `src/exams.js`, `src/exams.css`, `src/exams.py`, `docs/upgrade/f05.cjs` | Its functions in 7.3 |
| 2 | F06 | `src/attendance.js`, `src/attendance.css`, `src/attendance.py`, `docs/upgrade/f06.cjs` | Its functions in 7.3 |
| 2 | F09 | `src/insights.js`, `src/insights.css`, `src/insights.py`, `docs/upgrade/f09.cjs` | Its functions in 7.3 |
| 2 | F10 | `src/logbook.js`, `src/logbook.css`, `src/logbook.py`, `docs/upgrade/f10.cjs` | Its functions in 7.3 |
| 3 | F01 | `src/today.js`, `src/today.css`, `src/today.py`, `docs/upgrade/f01.cjs` | Its functions in 7.3 |
| 3 | F12 | `src/finder.js`, `src/finder.css`, `src/finder.py`, `docs/upgrade/f12.cjs` | Its functions in 7.3 |
| All | Lead | None | Every existing file in `src/`, every existing check, `REPORT.md`, `IDENTITY.md`, `APP_MAP.md`, `CONNECTIONS.md`, `BACKLOG.md`, `outputs/` |

Rules for builders

1. Edit only your own files. Ask the lead for any change elsewhere.
2. Override a top-level legacy function by assigning `window.<name>` in your `.js`. Use your `.py` with `replace_function` for functions inside the v7 and v8 closures, and for markup.
3. Replace only the functions listed for your feature. A function in no list belongs to the lead.
4. Each builder works in its own worktree and builds with `STUDY_OUT`. The lead merges, builds `outputs/` and commits.
5. Mount into `<div data-feature="Fxx">`, which the lead adds to each section.
6. Report each existing check that your change breaks, with the reason. The lead updates it.
7. A listed function that other code still calls keeps its name and forwards to the new code.

## 7.3 Legacy functions by owner

Wave 1, lead step

| Owner | Functions |
|---|---|
| Lead | `getCurrentBlock`, `getNextBlock`, `calcDeadline`, `getTodayGoal`, `updateStreak`, `calculateStreak`, `calculateStreakOnLoad`, `commitStats`, `addSession`, `recordStudyHour`, `captureSession`, `ttClassesOn`, `resolveSubject`, `parseDue`, `parseDuration`, `parseCapture`, `startNotificationChecks`, `loadScheduleState`, `saveScheduleState` |

`parseCapture` keeps its return shape and forwards to `Study.capture`, because the old Today field uses it until wave 3.

Wave 1

| Owner | Functions |
|---|---|
| F02 | `renderDayNav`, `renderSchedule`, `selectScheduleDay`, `calculateDayStats`, `updateScheduleStats`, `renderTimeSlots`, `renderSlotActions`, `renderBufferChoices`, `adjustSlot`, `skipSlot`, `unskipSlot`, `chooseBuffer`, `undoBuffer`, `toggleCompletedBlocks`, `resetWeek`, `updateCurrentActivity`, `downloadICS`, `formatDateForICS`, `formatDateTimeForICS`, `showWeeklyResetSummary`, `confirmWeeklyReset`, `showDailyPlanner`, `copyDaySchedule`, `executeCopyDay`, `openEditScheduleModal`, `addEditSlotRow`, `editSlotRowHtml`, `saveEditScheduleModal`, `printSchedule`, `markBlockFollowed`, `getScheduleAccuracyPercent`, `updateScheduleAccuracyDisplay`, `initSmartDnD`, `v7DecoratePlannedBlocks`, `checkNotifications`, `scheduleEnhancedNotifications` |
| F04 | `startTimer`, `startTimerInterval`, `pauseTimer`, `resumeTimer`, `stopTimer`, `finalizeStopTimer`, `restoreActiveTimers`, `showSessionNotesModal`, `setSessionRating`, `saveSessionNotes`, `skipSessionNotes`, `lobdellStart`, `updateLobdellClock`, `logLobdellPhase`, `startLobdellInterval`, `lobdellNextStep`, `lobdellComplete`, `lobdellPause`, `lobdellResume`, `lobdellSkipStep`, `lobdellStop`, `updateLobdellUI`, `updateLobdellControls`, `updateLobdellStepIndicators`, `loadLobdellState`, `saveLobdellState`, `fmShowCompletionCard`, `fmOnContinue`, `fmOnSwitchTask`, `fmTapStartTodo`, `fmDismissCyclePicker`, `fmStartCycle`, `fmStopCycle`, `fmPause`, `fmResume`, `fmRenderState`, `fmUpdateLobdellStrip`, `updateLobdellUIWithFocus`, `toggleFocusMode`, `updateFocusMode`, `startFocusTimer`, `stopFocusTimer`, `updateFocusTimer`, `focusStartTodoTimer`, `startTimerWithCyclePicker`, `focusOpenLobdell`, `toggleFirstTimer`, `startPresetTimer`, `selectPomodoroVariant`, `loadPomodoroVariant`, `showCustomTimerModal`, `applyCustomTimer`, `applyTimerSettings`, `showStopwatch`, `closeStopwatch`, `updateStopwatchUI`, `toggleStopwatch`, `resetStopwatch`, `lapStopwatch`, `logDistraction`, `startBreakTimer`, `updateBreakTimer`, `endBreak`, `checkMinSessionWarning`, `showSessionRatingModal`, `saveSessionRating`, `editSessionGoal`, `updateSessionGoalDisplay`, `showTimerSummary`, `v8StartSession`, `v8StartNow`, `v8FreeFlow`, `startStudySession`, `endStudySession`, `suggestBreak`, `renderFocusMiniTodos` |
| F07 | `loadMarksState`, `marksEffectiveWeight`, `marksComponentContribution`, `marksComponentEntered`, `marksSubjectProgress`, `deriveGradeFromMarks`, `marksNeededForGrade`, `marksEffectiveGrade`, `computeSGPA`, `computeOverallCGPA`, `marksPassFailVerdict`, `marksGradeOptions`, `marksChancesLeft`, `marksAttemptKind`, `marksAttemptWord`, `marksIsImprovable`, `marksIsSettled`, `marksRetakeLadder`, `setPlannedRetake`, `setSubjectDifficulty`, `marksPlannedGrade`, `marksCalibrateCutoffs`, `showCalibrateModal`, `applyCalibration`, `marksAllocateTargets`, `marksBuildOpenRows`, `marksPlanSemester`, `marksPlanOverall`, `marksScenarioEligible`, `marksScenarioGradeOf`, `marksScenarioCompute`, `toggleScenarioMode`, `marksScenarioSet`, `marksScenarioReset`, `marksScenarioPreset`, `marksScenarioSave`, `marksScenarioLoad`, `marksScenarioDelete`, `marksScenarioApply`, `renderScenarioPanel`, `marksCode`, `marksNextAction`, `toggleMarksSimpleMode`, `setOverallTarget`, `togglePlanWithRetakes`, `showAddSemesterModal`, `renameSemester`, `deleteSemester`, `setSemesterTarget`, `addSubject`, `deleteMarksSubject`, `toggleSubjectLocked`, `updateChancesUsed`, `updateSubjectCredits`, `setManualGrade`, `toggleReappear`, `toggleSubjectExpand`, `toggleReappearMode`, `updateComponent`, `addComponent`, `deleteComponent`, `applyComponentPreset`, `changeMarksThreshold`, `editCutoffs`, `showImportMarksModal`, `previewImportMarks`, `applyImportMarks`, `statusBadgeForSubject`, `renderComponentEditor`, `renderMarks`, `showGradeEditor` |
| F08 | `renderSRSDecks`, `srsRate`, `srsPreviewIntervals`, `v7OpenDeck`, `v7ShowAddCard`, `v7SaveCard`, `createSRSCard`, `v7DeleteCard`, `v7StartReviewDeck`, `v7OpenReviewQueue`, `v7RenderReviewCard`, `v7FlipCard`, `v7RateCard`, `v7CloseSRS`, `addDeskCard`, `getDueCardsCount` |
| F11 | `renderSubjectsEditor`, `subjectDraftStart`, `subjectDraftEdit`, `subjectDraftAdd`, `subjectDraftRemove`, `toggleSubjectPaste`, `applySubjectPaste`, `saveSubjects`, `saveSettings`, `updateSettingsUI`, `resetSettings`, `importData`, `clearAllData`, `renderSectionLayoutManager`, `showSubjectColorPicker`, `setSubjectColor`, `toggleReduceMotion`, `toggleSmartFeature`, `applyTheme`, `openSubjects`, `editDeskGoal`, `sendTestNotification` |

Wave 2

| Owner | Functions |
|---|---|
| F03 | `resetTodoFormDefaults`, `todoWhenChanged`, `todoEstChanged`, `parseTodoEstimate`, `todoEstHint`, `toggleMultiSubjectMode`, `toggleTodoMultiSubjectChip`, `addTodo`, `nextRecurringOccurrence`, `processRecurringTodos`, `createTasks`, `changeTaskCompletion`, `toggleComplete`, `removeTasks`, `deleteTodo`, `handleSearch`, `clearSearch`, `handleTodoSearch`, `filterByTag`, `updateTagFilters`, `addLink`, `removeLink`, `filterTodos`, `canCompleteTodo`, `renderTodos`, `addSubtask`, `toggleSubtask`, `deleteSubtask`, `setAsFocusTodo`, `updateFocusTodoSection`, `startFocusTodoTimer`, `clearFocusTodo`, `renderTodoKinds`, `setTodoKind`, `showTodoTemplates`, `applyTemplate`, `createCustomTemplate`, `deleteCustomTemplate`, `initTodoDragDrop`, `handleDragStart`, `handleDragOver`, `handleDrop`, `handleDragEnd`, `switchSubjectFilter`, `toggleBulkMode`, `toggleTodoSelection`, `handleTodoRowClick`, `renderBulkActionsBar`, `selectVisibleTasks`, `bulkComplete`, `bulkDelete`, `bulkArchive`, `clearSelection`, `showArchive`, `unarchiveTodo`, `clearArchive`, `autoSortTodos`, `setTodoReminder`, `setTodoProgress`, `renderTodoProgressBar`, `setTodoDependency`, `showDependencyPicker`, `togglePinTodo`, `sortTodosWithPinned`, `v7DecorateTodos`, `injectSmartFilterBar`, `v7SetFilter`, `v7ApplyFilter`, `openDeskTasks`, `searchEveryTask` |
| F05 | `rateExam`, `examCurrentSubjects`, `examComposeSubject`, `examComposeName`, `examFormFromExam`, `showAddExamModal`, `examSetCat`, `examPick`, `examPreview`, `renderExamForm`, `addExam`, `deleteExam`, `setExamFilter`, `setExamSort`, `setExamView`, `renderExamCountdown`, `createExamStudyPlan`, `showExamTopicsChecklist`, `addExamTopic`, `toggleExamTopic`, `removeExamTopic` |
| F06 | `updateAttendancePreview`, `undoLastAttendance`, `disableAllUndoButtons`, `enableAllUndoButtons`, `trackSubject`, `ttShiftCheckInDate`, `ttJumpToToday`, `ttOpenMakeup`, `ttSaveMakeup`, `ttRemoveMakeup`, `ttMakeupClose`, `ttMarkExtra`, `ttAddClass`, `ttRemoveClass`, `ttEditRoom`, `ttEditTime`, `ttToggleEditor`, `ttApplyOne`, `attUsedUpcoming`, `attRemoveResult`, `attAddResult`, `attReclassify`, `ttFindHistory`, `ttSyncDayLog`, `ttEditRec`, `ttSetRecordType`, `ttMarkAllDuty`, `ttStartPick`, `ttSetChoice`, `ttCancelPick`, `ttMarkDay`, `ttUndoDay`, `renderAttendanceCheckIn`, `attScrollToOverall`, `attScrollToSubject`, `attSetRailActive`, `renderSubjectRail`, `syncSubjectWithUMS`, `markPresent`, `markAbsent`, `markDutyLeave`, `attDutyPickerClose`, `attOpenDutyPicker`, `attAbsenceToDuty`, `addFutureClasses`, `removeFutureClasses`, `moveSubject`, `openArchiveHub`, `closeArchiveHub`, `archiveSubject`, `deleteSubject`, `restoreDeletedSubject`, `restoreSubject`, `deleteArchivedSubject`, `renderArchiveHub`, `calculateMultiThresholdSkips`, `calculateClassesNeededForMilestones`, `renderMilestoneSection`, `renderTrackedSubjects` |
| F09 | `initCharts`, `updateCharts`, `renderWeekOverview`, `setWeekView`, `updateWeeklyComparison`, `updateRecoveryPlan`, `applyRecoveryPlan`, `renderBestHoursChart`, `renderStreakHeatmap`, `updateSubjectDeficit`, `healthFor`, `renderSubjectHealth`, `renderHeatmap`, `renderStreakAndQuality`, `renderDeadlines`, `v7AddDeadline`, `v7DeleteDeadline`, `renderSuggestList`, `renderTimeReport`, `exportTimeReport`, `generateWeeklyReport`, `downloadWeeklyReport`, `updateWeeklyGoalsDisplay`, `editWeeklyGoals`, `saveWeeklyGoalsFromModal` |
| F10 | `renderSessionLog`, `loadWeeklyReview`, `saveWeeklyReview`, `debounceSaveReview`, `checkDailyReview`, `showDailyReviewPrompt`, `saveDailyReview`, `skipDailyReview`, `renderTimerHistory`, `updatePomodoroStats`, `saveQuickNote`, `deleteNote`, `filterNotesBySubject`, `findNotes`, `moreNotes`, `renderSubjectNotes`, `updateCharCount`, `renderMilestones`, `updateDistractionDisplay` |

Wave 3

| Owner | Functions |
|---|---|
| F01 | `v8Render`, `v8RenderProgress`, `v8PickDifferent`, `renderSuggestNext`, `v7StartSuggested`, `updateDesk`, `deskInit`, `getTodoSummary`, `updateDailyGoalProgress` |
| F12 | `describeParse`, `executeCapture`, `v8RunCapture`, `handleDeepLink`, `v8LoadNavPrefs`, `v8SaveNavPrefs`, `renderSubNav`, `v8GoSub`, `v8NavDisable`, `v8NavEnable`, `v8NavMove`, `openCommandPalette`, `closeCommandPalette`, `filterCommands`, `renderCommands`, `runCommand`, `upgradeCommandPalette`, `initializeKeyboardShortcuts`, `initAccessibilityKeyboardNavigation`, `toggleShortcutsHelp`, `showKeyboardShortcuts`, `toggleNotificationMenu`, `closeNotificationMenu`, `updateNotificationUI`, `toggleTheme`, `runDeskCapture`, `capturedReading` |

Points that need care

- `parseUMSMarks` stays with the lead unchanged. F07 and F11 both call it.
- `createTasks`, `changeTaskCompletion` and `removeTasks` keep their arguments and return values, because Hub bridges, F04 and F05 call them.
- F04 forwards `startTimer(id)` and the other timer names, because task rows and the old palette call them until waves 2 and 3.
- Hub bridges for rituals, zen, sleep, shopping and budget are not replaced.

## 7.4 Old craft files

The lead gates each part by feature, then removes the file once no part is live.

| File | Features it serves | Last live after |
|---|---|---|
| `daily.*` | F02, F03 | Wave 2 |
| `plannercraft.*` | F02, F03 | Wave 2 |
| `records.*` | F05, F06, F07 | Wave 2 |
| `academiccraft.*` | F05, F06, F07 | Wave 2 |
| `journal.*` | F08, F09, F10 | Wave 2 |
| `reviewcraft.*` | F08, F09, F10 | Wave 2 |
| `desk.*` | F01, F04, F11, F12 | Wave 3 |
| `focus.*` | F04. The lake scene moves to `Study.scene` in `surfaces.js` during the lead step | Wave 1 |
| `preferences.*` | F11 | Wave 1 |
| `ledger.css`, `taskfinish.css`, `chartfinish.css` | F07, F03, F09 | Wave 2 |
| `home.*` | F01 | Wave 3 |
| `tasks.py`, `timework.py`, `academic.py`, `review.py`, `finalize.py`, `verification.py` | Several | They stay. A later `replace_function` wins |
| `shell.*`, `safety.js`, `vision.*`, `foundation.css`, `polish.css` | All | They stay |

---

# 8 Acceptance checks

## 8.1 How to count

- A click is one press or tap. A key is one key press. Text typed inside a field counts each character.
- "Now" values come from `FRICTION.md`. Both columns start on the feature's own section with fixture data, unless the Start column says otherwise.
- Scrolling and a system file dialog are noted and not counted.
- A target is a ceiling. A higher count fails the check.
- **Bold** targets are higher than today. The reason is under "Added steps" in section 1.

## 8.2 Checks for every feature

| ID | Check |
|---|---|
| G-1 | The feature works at 390, 820 and 1440 px, in light and dark |
| G-2 | No page scrolls sideways at 390 px, and targets are at least 44 px there |
| G-3 | Every mouse action has a keyboard path, and focus returns to the opener |
| G-4 | `prompt`, `confirm` and `alert` are never called |
| G-5 | Each write can be undone in place, with scroll, view and a running timer kept |
| G-6 | An unrelated edit made between an action and its undo survives |
| G-7 | A change on another page of the app shows without a reload |
| G-8 | Fixtures from before pass 3 load, and a second load writes nothing |
| G-9 | A version 5 and a version 6 backup without the new keys import |
| G-10 | Values in section 2.5 keep their shape and meaning |
| G-11 | Rename and merge of a subject reach every key in section 2 |
| G-12 | No external request is made with the network off |
| G-13 | `Study.keys.clashes` is empty |
| G-14 | Every state in the feature's States table appears with its text |
| G-15 | Reduced motion removes movement, and contrast passes `contrast.cjs` |
| G-16 | `run-all.sh` passes |

## 8.3 Planner, recommend and capture

| ID | Input | Expected |
|---|---|---|
| P-1 | Window 08:00 to 22:00, class 09:00 to 10:00, study 14:00 to 15:00, on a future day | Gaps are 08:00 to 09:00, 10:00 to 14:00 and 15:00 to 22:00 |
| P-2 | The class in P-1 is skipped on that date only | The first gap is 08:00 to 14:00 that day. The next week is unchanged |
| P-3 | A holiday covers the date | Classes are suspended, and study blocks stay |
| P-4 | "Class is on" for one class on that holiday | That class takes time and appears in `classesBetween` |
| P-5 | A Saturday follows Monday | Monday's classes appear, with Saturday's study blocks |
| P-6 | A 60 min task due Friday 12:00 | The block ends by Friday 12:00 |
| P-7 | A 3 h task with a longest gap of 90 min | One split offer, with parts of 25 min or more. Nothing is placed before acceptance |
| P-8 | No gap before the due date | `unplaced` holds the task with its reason |
| P-9 | F02, F03 and F09 propose in turn, with each result accepted | No item is placed twice and no blocks overlap |
| P-10 | A gap is filled between preview and accept | The affected proposal returns to the preview |
| P-11 | An overnight block from 23:00 to 01:00 | It takes time on both dates and counts once in hours |
| P-12 | A rest day | Capacity is 0, and the streak neither grows nor breaks |
| R-1 | Current study block, overdue task, exam in 3 days, 5 due cards, a subject 2 h behind | Five rows in tier order 1 to 5 |
| R-2 | The student picks another subject | The pick is first, and tomorrow it is gone |
| R-3 | Four overdue tasks | Two rows and "2 more overdue" |
| R-4 | An overdue task for an exam in 3 days | One row, in tier 2 |
| R-5 | No pick or pin | The first task on Today is the first task in Do next |
| R-6 | A task is dismissed on Tasks | It leaves Today and Focus until tomorrow |
| R-7 | The same data on two loads | The same order |
| R-8 | 40 min pace gap and a class in 8 min | The row waits below the class |
| C-1c | `CSE205 stack lab fri 7pm 90m !high every tue` | Subject, date, time, 90 min, High and weekly on Tuesday. The title is "stack lab" |
| C-2c | `read high voltage notes` | "high" stays in the title, with an offered chip |
| C-3c | `205 mon wed fri 9-10 class 26-307` in a block | Three class blocks from 09:00 to 10:00 in room 26-307 |
| C-4c | `5/1` on 22 December 2026 | 5 January 2027 |
| C-5c | `mth 30` | Start 30 min is the first row |
| C-6c | `logged 40m CSE205 yesterday 6pm` | A row dated yesterday that starts at 18:00 |
| C-7c | `card cse205 \| What is a stack? \| LIFO` | One card in CSE205 |
| C-8c | The text `next fri` on Tuesday 22 December 2026 | 1 January 2027. Plain `fri` gives 25 December |
| C-9c | Any first row, after 20 uses of another row | The first row is unchanged |

## 8.4 Step counts

F01 Today, starting on Today

| Task | Now | Target |
|---|---|---|
| Start the suggestion | 1 click | 1 click |
| Quick 25 | 1 click | 1 click |
| Start another subject | 3 clicks | 1 click when listed, 3 when not |
| Edit today's goal | 3 clicks, 3 keys | 1 click, 2 keys |
| Complete a listed task | Not possible on Today | 1 click |

F02 Schedule

| Task | Now | Target |
|---|---|---|
| Monday with 3 classes and 2 study blocks, new user with inline rows | 12 clicks, 193 keys | 4 clicks, 46 keys |
| Same Monday, returning user with registered subjects and typed lines | 12 clicks, 193 keys | 2 clicks, 67 keys |
| Copy Monday to Wednesday | 4 clicks | 4 clicks |
| Move a block 30 min | 7 clicks | 3 clicks |
| Skip and restore | 2 clicks | 2 clicks |
| Mark a block followed | Not possible | 0 with a session, 1 click without |
| Change a block's subject | 4 clicks, 14 to 30 keys | 2 clicks, 4 keys |
| Export the term to ICS | 3 clicks | 3 clicks |
| See the plan against targets | About 10 clicks and sums | 0 |
| Plan the open gap of a week | Not possible | 2 clicks |

F03 Tasks

| Task | Now | Target |
|---|---|---|
| Add with subject, date, priority and estimate | 10 clicks, 39 keys | 1 click, **53 keys** |
| Add a weekly task | 7 clicks, 18 keys | 1 click, **36 keys** |
| Edit title, date and subject | 11 clicks, 31 keys | 5 clicks |
| Add two steps | 2 clicks, 46 keys | 1 click, 46 keys |
| Complete and undo | 2 clicks | 2 clicks |
| Reorder | 2 clicks | 0 when the order is right, else 1 drag |
| Complete three in bulk | 6 clicks | 5 clicks |
| Find overdue CSE205 tasks | 2 clicks, 6 keys | 3 clicks the first time, then 1 through a saved view |
| Start time on a task | 2 clicks | 1 click |
| Fit today | Not possible | 2 clicks |

F04 Timer and Focus

| Task | Start | Now | Target |
|---|---|---|---|
| 25 min on a chosen subject | Timer | 6 clicks | 2 when prefilled, 4 when not |
| 25 min on a chosen subject | Today | 8 clicks | 2 when prefilled, 4 when not |
| Quick 25 | Today | 1 click | 1 click |
| Start from a task row | Tasks | 2 clicks | 1 click |
| Pause and resume | Running | 2 clicks | 2 clicks |
| Finish and rate a subject session | Running | Rating not possible | 1 click to save at the planned end or 2 with a rating |
| Finish, rate and complete a task | Running | 3 clicks and a separate tick | 3 clicks |
| Log a distraction | Focus | 8 keys | 1 click or 1 key |
| Switch subject | Focus | 4 clicks | 2 clicks |
| Custom length | Focus | 4 clicks, about 6 keys | 2 clicks, 2 keys |
| Correct the subject | After Finish | Not possible | 2 clicks in the strip, 4 in Logs |
| Close a forgotten timer | On return | Not possible | 1 click |

F05 Exams

| Task | Now | Target |
|---|---|---|
| Add one exam | 4 clicks, 8 keys | 1 click, **23 keys** |
| Add through the calendar | 4 clicks | 3 clicks |
| Add six exams from a datesheet | 24 clicks, 48 keys | 3 clicks and 1 paste |
| Change a date | 3 clicks, 8 keys | 1 click, 9 keys, plus 2 clicks to repair a plan |
| Five topics, two ticked | 5 clicks, 40 keys | 3 clicks and 1 paste (2 keys) |
| Create a plan | 1 click | **2 clicks** |
| Find the neediest exam | 0 clicks | **1 click the first time**, then 0 |
| Delete and restore an exam with a plan | 2 clicks | **3 clicks** |
| Delete and restore an exam without a plan | 2 clicks | 2 clicks |
| Enter a result | Not linked | 1 click and the digits |

F06 Attendance

| Task | Now | Target |
|---|---|---|
| Track four courses | 8 clicks, about 130 keys | 3 clicks, about 23 keys |
| Set up the timetable | 2 clicks, 6 picks | 0 when linked, 1 to accept the schedule |
| Mark four classes, two missed | 4 clicks | 1 with a saved plan, 3 without |
| Fix yesterday's mark | 3 clicks | 2 clicks |
| Read the skip budget | 1 click, 3 keys | 0 |
| Change a goal | Not possible | 1 click, 3 keys |
| Absence to duty leave | 3 clicks | 1 when pending, 2 otherwise |
| Plan Monday and Tuesday off, with a reason | Not possible | 5 clicks |
| Sync one course | 2 clicks, about 8 keys | 2 clicks, 7 keys |

F07 Marks

| Task | Now | Target |
|---|---|---|
| Term of five registry courses, one theory + practical | 33 clicks, 163 keys | 3 clicks, plus typed theory + practical weights and any unknown credits |
| Same term by portal paste | Not comparable | 2 clicks, 1 paste, plus any unknown credits |
| Enter CA and MTE marks | 6 clicks, 16 keys | 1 click, 8 keys. At 390, 2 clicks |
| ETE needed to pass | No direct view | 0 |
| ETE needed for an A | 3 clicks, 1 key | 1 click |
| See projected TGPA and CGPA | 2 clicks | 0 once a goal is set |
| Record an actual grade | 2 clicks | 2 clicks. At 390, 3 clicks |
| Edit credits | 2 clicks, 2 keys | 1 click, 2 keys. At 390, 2 clicks |
| Record an attempt | 3 clicks, about 6 keys | 2 clicks, 7 keys |
| Run a what-if and discard it | 2 clicks | 2 clicks |

F08 Flashcards

| Task | Now | Target |
|---|---|---|
| Add ten cards | 10 clicks, about 280 keys | 1 click, card text plus 20 keys |
| Paste ten cards | Not possible | 2 clicks, 1 paste |
| Review ten cards | 26 keys | 22 keys |
| Fix a typo | Not possible | 2 clicks |
| Move a card | Not possible | 3 clicks |
| Link a deck to an exam | Not possible | 2 clicks |
| Start exam preparation | Not possible | 1 click |

F09 Analytics and F10 Logs

| Task | Now | Target |
|---|---|---|
| See which subject is behind | 2 clicks and a scroll from Today | 2 clicks from Today, no scroll |
| Accept a catch-up plan | Not possible | 1 click after that |
| See best hours | 2 clicks and scrolls from Today | 2 clicks from Today |
| Log 40 min that just ended | 1 click, 11 keys | 4 clicks |
| Log 40 min from an earlier day | Not possible | 6 clicks |
| Export a weekly report | 1 click | **3 clicks** |
| Log a missed planned block | Not possible | 2 clicks |
| Fix a flagged duration | Not possible | 3 clicks, 2 keys |
| Fix any duration | Not possible | 3 clicks, 2 keys |
| Write a note | 4 clicks | 1 click and Ctrl or ⌘ + Enter |
| Weekly review | 4 clicks and typing | 2 clicks with the draft, 5 with rewritten answers |

The 4 clicks for logging replace 11 typed keys. The typed form still works through F12.

F11 Settings

| Task | Now | Target |
|---|---|---|
| Five subjects with targets | 7 clicks, 40 keys | 3 clicks, 35 to 45 keys |
| Five subjects by paste | 5 clicks, 44 keys | 2 clicks, 1 paste, and 1 answer when a number is unclear |
| Rename a subject | 3 clicks, 2 keys | 3 clicks, 2 keys, with records kept |
| Change a colour | Not possible | 3 clicks |
| Change today's goal | 3 clicks, 3 keys | 1 click, 2 keys |
| Export a backup | 3 clicks | 2 clicks |
| Import a backup | 4 clicks and a file dialog | 3 clicks and a file dialog |
| Reset settings | 3 clicks and a native dialog | **4 clicks** |
| Clear all data | 1 click, 6 keys, native dialog | **2 clicks**, 6 keys |

F12 Navigation, search and capture

| Task | Start | Now | Target |
|---|---|---|---|
| Open Marks by keyboard | Any | 7 keys | 7 keys |
| Open Marks on a phone | Any | 2 taps through menus | 2 taps, 5 keys, or the same menus |
| Hide one section and move another | Any | 7 clicks | 5 clicks |
| Capture a task | Any | Today only, 42 keys | 38 to 42 keys |
| Log 45 min | Any | Today only, 19 keys | 16 to 19 keys |
| Add a card | Any | Today only, 1 click, 49 keys | 39 keys |

## 8.5 Feature checks

| Feature | ID | Check |
|---|---|---|
| F01 | A01-1 | A block change, completed task or finished session updates the hero without a reload |
| F01 | A01-2 | The queue does not move while a row has focus. The chip appears |
| F01 | A01-3 | Start, Pause and Finish keep Today open |
| F01 | A01-4 | With all tiers off, Start still works |
| F02 | A02-1 | A one-day skip leaves the next week unchanged. "Every Monday" changes it |
| F02 | A02-2 | An old schedule keeps its hours, skips, shifts and buffers after migration |
| F02 | A02-3 | The ICS file opens with correct times, exclusions, moved classes and term end |
| F02 | A02-4 | Drag at 1440, `[` `]` keys and exact entry give the same stored time |
| F02 | A02-5 | Exams and make-ups show without being editable |
| F03 | A03-1 | A row tap never completes a task |
| F03 | A03-2 | An edit keeps steps, sessions, links and Hub flags |
| F03 | A03-3 | Every reason chip matches the factor list, and the points sum to the shown total |
| F03 | A03-4 | Ritual, zen, sleep, shopping and budget tasks still tick through to their app |
| F03 | A03-5 | Undo of a Budget tick removes one payment and keeps a payment added in between |
| F03 | A03-6 | "Move all" on five overdue tasks is one undo |
| F04 | A04-1 | A parity list covers every control in the old timers, including stopwatch, laps and Free flow |
| F04 | A04-2 | 25 min with a 5 min pause and a 5 min break adds exactly 25 min |
| F04 | A04-3 | Sleep past the planned end adds nothing until the student answers |
| F04 | A04-4 | Study from 23:50 to 00:20 writes two rows and correct day totals |
| F04 | A04-5 | Finish on two devices leaves one set of rows |
| F04 | A04-6 | A reload during each step restores the step and the time |
| F04 | A04-7 | A full disk at Finish keeps the live session |
| F05 | A05-1 | Repair never moves a done task, a locked block or a date the student set |
| F05 | A05-2 | Readiness text equals a hand sum, in all sorts |
| F05 | A05-3 | Topics copied to the ETE keep separate ids and ticks |
| F05 | A05-4 | The need on the row equals the need in Marks for each course type |
| F06 | A06-1 | Unconfirmed classes change no percentage, Hub value or push value |
| F06 | A06-2 | 14 of 20 at 75% gives 4 classes to recover |
| F06 | A06-3 | Hub index and push output match the values from before, with and without schedule classes |
| F06 | A06-4 | A timetable edit leaves past marks unchanged |
| F06 | A06-5 | Marks from the old timetable never double after "Use schedule" |
| F06 | A06-6 | A sync followed by undo restores numbers and rows |
| F07 | A07-1 | All cases in section 3.6 pass |
| F07 | A07-2 | The page works with no goal, and Plan off keeps need chips |
| F07 | A07-3 | The words "expected grade" and "predicted" never appear |
| F07 | A07-4 | Each unconfirmed rule changes its result, and the label shows the active choice |
| F07 | A07-5 | CGPA differs from the mean of TGPAs in the fixture and equals the credit-weighted value |
| F07 | A07-6 | The first attempt stays after an improvement and a reappear |
| F07 | A07-7 | The migration list names every changed estimate |
| F08 | A08-1 | Memory timing matches published FSRS-4.5 vectors, or the mode is off |
| F08 | A08-2 | An existing user's dates do not change before acceptance |
| F08 | A08-3 | Exam fit places no linked review on or after the exam day, and unlink restores `baseDue` |
| F08 | A08-4 | A run inside a focus session adds no second study time |
| F08 | A08-5 | Hub search lists decks only, and suspended cards never count as due |
| F09 | A09-1 | The same total shows in Today, Analytics, Logs and the review |
| F09 | A09-2 | Mid-week pace equals a hand calculation with uneven day goals |
| F09 | A09-3 | The draft crosses no class, exam or existing block |
| F09 | A09-4 | Old day totals stay out of best hours |
| F10 | A10-1 | A correction keeps the first values and updates every total |
| F10 | A10-2 | "Didn't study" shows on the schedule as Missed |
| F10 | A10-3 | A saved review keeps its facts after a later correction, and shows the "now" line |
| F10 | A10-4 | Sessions older than 14 days stay in charts and streaks |
| F10 | A10-5 | Week change keeps all rows for Monday and Sunday starts |
| F11 | A11-1 | A rename and a merge keep all counts, with no reload and a running timer |
| F11 | A11-2 | Existing targets and goals stay the same until accepted |
| F11 | A11-3 | With IndexedDB blocked, import and clear download a file first |
| F11 | A11-4 | Restore returns the state from before import, and undo returns the import |
| F11 | A11-5 | "Add missing" changes no existing record |
| F11 | A11-6 | A rest day shows zero here, while the Hub gate reads a normal goal |
| F12 | A12-1 | Every section, record kind and setting opens from the input at 390 and 1440 |
| F12 | A12-2 | Learning never changes the first row |
| F12 | A12-3 | `#start`, `#subject=`, section hashes and `#capture?q=` work. Cancel after `#start` writes no row |
| F12 | A12-4 | No single key acts inside a field or dialog |
| F12 | A12-5 | The Today field and the header input give the same rows |

## 8.6 Journeys

Each step ends with a control that leads to the next one. A tester follows the Exit column only.

| Journey | Step | Feature | Exit to the next step |
|---|---|---|---|
| J-1 | Paste six subjects, then "Set up term" | F11 | Next step "Term dates" |
| J-1 | Set dates and holidays | F11 | Next step "Timetable" |
| J-1 | Enter the timetable with registry subjects | F02 | "Back to Settings", then Next step "Attendance" |
| J-1 | Tick "Track these subjects from your schedule" | F06 | Next step "Marks" |
| J-1 | Tick registry courses for this term | F07 | End. Setup shows complete |
| J-2 | Read the hero and queue | F01 | Check in on the class row |
| J-2 | Confirm classes in the sheet | F06 in F01 | The sheet closes on Today |
| J-2 | Start the current block | F01, F04 | The countdown in the hero |
| J-2 | Finish, then rate and note | F04 | The next action in the hero |
| J-2 | Review due cards | F08 | Run summary, then "Back to Today" |
| J-2 | Compare totals | F09, F10 | End |
| J-3 | Add the end term | F05 | Topics on the new row |
| J-3 | Add topics, with cards and tasks from them | F05, F03, F08 | Plan on the row |
| J-3 | Preview and apply the plan | F05, planner | The date on the row |
| J-3 | Move the date and accept the repair | F05 | The marks need on the row |
| J-3 | Read the need and its rule | F05, F07 | After the exam, Enter marks |
| J-3 | Type the score in the linked field | F07 | End. The need and TGPA update |
| J-4 | Confirm a day with two misses | F06 | The course row |
| J-4 | See the risk | F01 facts line | Opens the course |
| J-4 | Read the classes needed, from the schedule | F06 | "Plan absence", or "Show on schedule" |
| J-4 | See the "Attend" badges | F02 | A badge opens the course |
| J-4 | See the percentage beside the attendance mark | F07 | "Set your marks table" when it is empty. End |
| J-5 | Paste portal marks and apply the preview | F07 | The changed courses |
| J-5 | Read the verdict and its rule | F07 | The grade field |
| J-5 | Enter actual grades | F07 | The header shows TGPA and CGPA |
| J-5 | Read TGPA and CGPA | F07 | Add attempt on a failed course |
| J-5 | Add a reappear | F07, F05 | "Add reappear exam", prefilled. End |
| J-6 | Read planned, done and target hours | F09 | Log on a subject row |
| J-6 | Add last Tuesday's session | F10 sheet | "Weekly review" in the toast's Open target |
| J-6 | Save the review | F10 | "Plan next week" |
| J-6 | New week starts by date | F02 | The plan panel |
| J-6 | Accept the plan | F02, planner | End |
| J-7 | Read "Since Thu: 4 tasks overdue" | F01 | Opens the overdue banner |
| J-7 | Move, drop or keep | F03 | "Fit today", or "Plan my week" |
| J-7 | Accept a plan | F02, F05 | "Back to Today" |
| J-7 | Read risks | F01 facts line | The hero |
| J-7 | Start a short session | F04 | End |
| J-8 | Rename a subject | F11 | The subject page lists its sessions |
| J-8 | Correct a session | F10 | "Back to Settings" |
| J-8 | Fix an attendance mark | F06 | End of step. The mark reads Corrected |
| J-8 | Fix a task title and date | F03 | End of step. Steps and time stay |
| J-8 | Unlink an exam from a component | F05, F07 | Both records stay |
| J-8 | Undo each step | All | The same view and scroll |

Two exits were missing in the winners, so these builders add them.

| Owner | Addition |
|---|---|
| F06 | "Show on schedule" on a course row, which opens the next needed class |
| F10 | "Plan next week" after a saved review, which opens F02 on the next week with the plan panel open |

J-1 step 3 relies on the shared Back button. F11 keeps the setup steps open until every step is done or skipped.

The checks listed under each journey in `CONNECTIONS.md` also apply. Their one change is J-4, where the suggested marks value shows only after the student fills the attendance table.

---

# 9 Questions for the user

Work does not wait for these answers. Each interim behaviour is labelled in the app.

| # | Question | Until answered | Owner |
|---|---|---|---|
| 1 | When a theory + practical course has a retake, does the MTE weight spread over both end papers, or move to the theory paper only? | It spreads by weight, as today. `practicalRetakeMte` can change it | F07 |
| 2 | Does a two-hour lab count as one class or two in the portal? | One, labelled "Not confirmed", with a control per block | F06 |
| 3 | Between which hours may the app suggest study? | 08:00 to 22:00, labelled "App starting value" | Planner |
| 4 | Does "ETE + MTE combined" use weightage or raw marks? | Weightage | F07 |
| 5 | Is the displayed GPA rounded or truncated? | Rounded | F07 |
| 6 | Which grade does a total such as 60.5 get? | The exact total is compared with each cutoff | F07 |
| 7 | How many reappear attempts are allowed? | 5, with a limit per course | F07 |
| 8 | Does the 30% rule apply to a reappear or improvement paper? | It applies | F07 |
| 9 | Which attendance percentage gives which marks? | The table is empty, and only the percentage shows | F06, F07 |
| 10 | When does a repeated E become F, and who sets it? | The app estimates F after the confirmed limit. An actual grade always wins | F07 |
| 11 | What are the usual weights for a theory + practical course? | The student types them, or copies another course | F07 |
