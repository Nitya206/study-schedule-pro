# 2026 user expectations

Three research angles produced these expectations. Core features (`rework/expect/core.md`, EC-), smart behaviors (`smart.md`, ES-) and everyday convenience (`convenience.md`, EV-). Every behavior must run locally with no account, no external AI and no paid API.
Duplicates are merged and list every original ID. "Meets" was cross-checked against the feature audits in `rework/audit/`. Where an audit contradicts the researcher, the audit wins (it ran the app) and the cell says so. Friction and bug IDs refer to `FRICTION.md`.

## Expectations

Meets key. Fully, Partly, No. Priority key. must, should, could.

| ID | Area | Features | Expectation (2026 user's view) | Meets | What's missing | Priority |
|---|---|---|---|---|---|---|
| EC-1, EV-5 | Timetable | F02 | Weekly timetable with class, study and break blocks, tap a block to edit time, subject and note | Partly | Every edit is a full modal (5 clicks + 4 keys for a 30 min move). No subject field, no drag-resize. Audit confirms (T-F02-4, T-F02-7). Researchers rated EC-1 Fully | must |
| EC-2 | Timetable | F02 | Day view with a time axis and tap-to-add on a time | Fully | Tap opens the legacy modal. Timeline bars are tooltip-only | must |
| EC-3 | Timetable | F02 | Drag to move or resize a block | No | Audit: timeline bars are not interactive and nothing drags. Researcher said Partly | should |
| EC-4, EV-34 | Timetable | F02, F11 | Export the timetable to calendar (ICS) with weekly repeat, plus copy or share as text | Partly | Audit: one weekday on its next date, no RRULE, adjustments ignored, random UIDs, no alarms, two entry points (BUG-20). No Web Share or copy-as-text | must |
| EC-5 | Timetable | F02, F11 | Term setup with start and end dates, holidays and exam weeks that suspend classes | No | No term object or holiday list. Attendance and timetable cannot skip a holiday | must |
| EC-6 | Timetable | F02 | Rotating (A/B week) schedules and one-off events | Partly | Adjust, skip and makeup exist, but skip is weekday-keyed with no date (BUG-17). No A/B pattern | could |
| EC-7, ES-3 | Smart planning | F02, F03, F01 | Auto-place tasks and revision into free gaps, with reasons shown and one-step Undo | No | No free-gap finder, no clash or gap hint (audit S-11), no placement action. Ranked suggestions only | must |
| ES-4 | Timetable | F02, F03 | Conflict detection for overlapping slots, exam vs class, task on a no-study day | No | Audit: overlaps save silently, even class on class (BUG-22) | should |
| EC-8 | Timetable | F02 | Printable timetable | Fully | Print lives in Settings and waits 500 ms (F02-14) | could |
| EV-14 | Timetable | F02, F03 | Drag a task onto a day or block to schedule it, drag a block to a new time | No | No cross-surface drag. Schedule blocks do not drag | should |
| EC-9 | Tasks | F03 | Quick add with due date, subject, estimate, priority | Partly | Audit: 10 clicks and 39 keys, subject defaults to "Other" (BUG-31), list filter flips Today → All. Researcher said Fully | must |
| EC-10, ES-1, EV-20, EV-37 | Capture | F01, F03, F12 | Natural-language capture ("revise DBMS ch3 tomorrow 7pm 45m every mon") and quick date chips | Partly | No clock time, recurrence phrase, "next fri / in 3 days", `#tag`, `@room`. `logged 1h30m` fails. No subject autocomplete. Plain sentence fails. Plan form still uses a native date field | must |
| ES-2 | Capture | F01, F03 | Parsed result shown as editable chips and undoable before or after commit | Partly | Preview exists only after `/`. Chips are not editable. Capture toast has no Undo (F01-2) | must |
| EC-11 | Tasks | F03 | Subtasks, tags, pin, dependencies, bulk archive | Partly | Audit: dependency does nothing (BUG-28), subtasks via native prompt with no rename, archive only via bulk. Researcher said Fully | must |
| EC-12, EV-38 | Tasks | F03 | Recurring tasks (daily, weekly, weekdays, custom), edit or skip one repeat, end rule | Partly | Anchored to today with no weekday picker (BUG-35). No edit after creation. Next copy only on completion (F03-14) | should |
| EC-13, ES-21, EV-33 | Notifications | F03, F05, F11, F12 | Reliable local reminders (due, exam eve, class start, review due) that fire when the app is closed | Partly | Block-start and break reminders exist. Task reminders cannot be created (BUG-29) and use `setTimeout`. No exam-eve or review-due nudge. Bell is a dead end unpaired (F12-9) | must |
| EC-14 | Tasks | F03 | Board and calendar views of tasks, plus saved smart lists | No | Five overlapping filter systems (F03-6). No kanban, no calendar, no saved views | should |
| EC-15, ES-19 | Tasks | F03 | Overdue handling with one-tap reschedule and rollover triage | Partly | Banner "tap to see" only. No suggested date or sweep | should |
| EC-16 | Tasks | F03, F07 | Assignment tracking with weight and grade tied to a Marks component | No | Tasks link to nothing (F03-15) | should |
| ES-5 | Tasks | F01, F03 | Deadline-aware task ranking with a visible score | Partly | Audit: Next strip ignores estimate, exams, weak subjects, free time. Weights fixed and hidden | must |
| ES-6 | Tasks | F01 | Explainable "next up" with reasons the user can override | Partly | Audit: only the first reason chip is visible (F01-5) and the hero goes stale after capture (BUG-1). Researcher said Fully | could |
| ES-15 | Analytics | F01, F09, F11 | Behind-target warnings by subject with a realistic catch-up | Partly | Recovery plan is not capped by free time. Subject Health reads CRITICAL for all subjects on day 2 (BUG-92) | must |
| ES-17, EV-26 | Tasks | F03, F04, F10 | Remember last-used values (subject, duration, priority, estimate, buffer, view) | No | Audit: Add task forgets last subject (F03-4). Only route, exam sort/view, buffer and view mode persist | should |
| ES-20 | Tasks | F03 | Estimate learning from actual vs estimated time | No | Both values are stored and never compared | could |
| EV-13 | Tasks | F03, F11, F12 | Drag to reorder tasks and sections, with touch and keyboard alternatives | Partly | Desktop HTML5 drag only (T-F03-6). No touch, no Alt+Arrow. Template tasks cannot drag (BUG-30). Arrange panel closes after each move (BUG-7) | must |
| EV-27 | Editing and undo | F02, F03, F05 | Duplicate a task, block or exam | Partly | Copy Day and templates exist. No duplicate task, exam or card | should |
| EV-28 | Editing and undo | F03 | Multi-select and bulk edit | Partly | Complete, archive, delete only. No bulk subject, priority or due date. Not on exams, cards, notes | should |
| EC-17 | Focus timer | F04 | Pomodoro and custom intervals, pause, resume, break, auto-advance | Partly | Audit: Custom from Focus never starts (BUG-37). Timer tab starts 30 min only. Break time counts on the task clock (BUG-41). Researcher said Fully | must |
| EC-18 | Focus timer | F04 | Full-screen focus mode with ambient sound and an attached task | Fully | Task attach is one-way. Subject cannot be changed in Focus (F04-1, F04-8) | must |
| EC-19 | Focus timer | F04 | Distraction log, stopwatch with laps, session rating | Partly | Audit: first distraction lost on reload (BUG-38), no control in Focus, ratings never shown (BUG-46), stopwatch time not saved. Researcher said Fully | should |
| EC-20 | Focus timer | F04 | Screen stays awake during a session | No | No Wake Lock API use (code) | must |
| EC-21 | Focus timer | F04 | Timer survives reload and tab suspension and ends with a sound or notification | Partly | `activeTimer` persists. Backgrounded mobile alert not guaranteed | must |
| EC-22 | Focus timer | F04, F09 | Visible reward that grows with focused time | Partly | Streak and heatmap only. Zen Garden is a sibling app and must not be redesigned | could |
| ES-16 | Focus timer | F04 | Adaptive focus length from the student's own history | No | Fixed 45/90/120 break thresholds. Session history has `completed` and duration | could |
| EC-23 | Exams | F05 | Exam list with countdown, month calendar, categories | Fully | List sits below two other blocks (F05-3) | must |
| EC-24 | Exams | F05 | Topic checklist per exam with progress | Fully | Audit: no rename, reorder or paste, × has no Undo (BUG-51). Core checklist works | must |
| EC-25, ES-7 | Exams | F05, F03, F02 | Study plan that spreads unchecked topics over the days left, lands in the schedule and re-plans when the date moves | Partly | Audit: four generic tasks, topics ignored, nothing on Schedule, stale after date change (BUG-48), orphaned on delete (BUG-49) | must |
| EC-26, ES-12 | Exams | F05, F07 | Exam shows the Marks component and the score needed | No | Exams read nothing from Marks (F05-12) | should |
| EC-27 | Exams | F05 | Datesheet entry with time, room, seat | Partly | Date, category, subject, type, time. Room and seat unconfirmed | could |
| ES-8 | Exams | F05, F01 | Exam countdown drives Today (revision share rises inside 7 days) | No | Audit: nothing reads `exams_v1` outside F05, and the deadline signal reads a separate list (BUG-3). Researcher said Partly | should |
| EV-2 | Exams | F05 | Edit an exam in place | Partly | Edit is a modal that reopens the full create form | should |
| EC-28 | Attendance | F06 | Per-subject attended/held with a goal and a safe-to-miss count | Partly | Audit: name, goal and baseline cannot be edited (T-F06-7), goal defaults to 85. Researcher said Fully | must |
| EC-29 | Attendance | F06 | Mark present, absent, duty leave, makeup per class with undo | Partly | Audit: header UNDO permanently disabled (BUG-57), day undo asks a native confirm, card and day marks can double count (BUG-61) | must |
| EC-30, ES-13 | Attendance | F06, F02 | Projection and what-if over a future date range ("skip Mon and Tue labs") | Partly | Audit: user types remaining classes, fixed 90/85/80/75 ladder, no planned-absence list, no timetable-aware forecast. Researcher said Fully for EC-30 | must |
| EC-31 | Attendance | F06, F02, F01 | Auto-list today's classes from the timetable with one-tap marking | Partly | Own timetable works but never reads F02 (T-F06-8). Today shows nothing | must |
| EC-32 | Attendance | F06 | LPU attendance rules (lecture vs practical split, marks band) | Partly | Goal is a free percent. No marks band, no component split | should |
| EC-33, ES-14 | Notifications | F06, F01, F12 | Morning class nudge and a warning before the threshold is breached | No | Warning is visual only. No chip on Today | should |
| EV-4 | Attendance | F06 | Rename a course, change goal %, edit attended/total in place | No | Audit: delete + re-add is the only route. Time and room use native prompts | should |
| EC-34 | Marks | F07 | Semester ledger with credits, components, SGPA and CGPA following LPU formulas | Partly | Audit: cutoffs differ from LPU bands (BUG-68), no G/I (BUG-69), pending courses mixed into SGPA with no "N of M credits" label. Researcher said Fully | must |
| EC-35, ES-11 | Marks | F07 | What-if SGPA and "what do I need on the ETE" per subject, naming the deciding rule | Partly | Audit: no direct need answer without a term target (T-F07-3), planner can plan a fail (BUG-74), which 30% route decides is not shown. Researcher said Fully | must |
| EC-36 | Marks | F07 | Pass rules (total ≥ 40, ETE 30% or combined, practical 30%), reappear and improvement | No | Audit: B1 to B8 (BUG-66 to BUG-73). Pass rule does not gate the grade, theory+practical not modelled, improvement discards the first attempt, no raw-vs-weightage setting. Researcher said Fully | must |
| EC-37 | Marks | F07 | Import from the portal by paste | Partly | Credits default to 3 and matching courses are overwritten silently (BUG-77) | should |
| EC-38 | Marks | F07, F09 | Grade distribution and trend across terms | Partly | Charts appear only after data. No cross-term trend | could |
| EC-39 | Marks | F07 | Degree progress (credits earned vs required, backlog list) | Partly | Backlog and reappear states exist. No credits-to-degree tracker | could |
| EC-40 | Flashcards | F08 | Decks per subject, add, edit and delete cards | Partly | Audit: no edit and no move (BUG-84). Delete has Undo. Researcher said Fully | must |
| EV-3 | Flashcards | F08 | Edit a flashcard front and back after creating it | No | Delete + re-add resets reps, interval and ease | must |
| EC-41, ES-9 | Flashcards | F08 | Modern scheduler (FSRS or tuned SM-2), retention target, fuzz, four ratings | Partly | Audit: first interval is 1 d for every rating and Again does not requeue (BUG-85). No retention setting, no leech handling, no fuzz | should |
| EC-42 | Flashcards | F08 | Cloze, reversed cards, images | No | Front and back text only | should |
| EC-43 | Flashcards | F08 | Bulk import and export of cards (CSV, Anki text) | No | Only whole-app backup. 10 cards need 10 round trips | should |
| EC-44 | Flashcards | F08, F05, F10 | Make cards from a note or exam topics in one step | No | Audit F08-11: no link to exams or notes | could |
| EC-45, ES-10 | Flashcards | F08, F01 | Daily new-card cap, suspend, bury, forecast, cram mode | Partly | Forecast exists but is not interactive and labels tomorrow by weekday. No caps, suspend or cram | should |
| EV-16 | Flashcards | F08 | Move cards between decks (drag or otherwise) | No | Audit: move is impossible (T-F08-6). Drag handlers exist for rating piles only. Researcher said Partly | could |
| EC-46 | Analytics | F09 | Weekly hours vs target, per-subject balance, streak, heatmap, best hours | Partly | Audit: four weekly targets on one screen (BUG-94), three streak rules (BUG-95), best hours empty for capture loggers (BUG-90). Researcher said Fully | must |
| EC-47 | Analytics | F09 | Week-over-week comparison and pace to goal | Partly | Compares a partial week with a full one (BUG-93). Researcher said Fully | should |
| EC-48 | Analytics | F09 | Insight sentences that lead to an action that edits the schedule | Partly | Ranked suggestions and pace text exist. No link to an edit | should |
| EC-49 | Analytics | F09 | Export reports (time report, weekly report) | Partly | One CSV of the current week per subject. No last-week delta, no print or copy-as-text. Researcher said Fully | could |
| EC-50 | Analytics | F09, F06, F07 | One academic dashboard (attendance risk, GPA trend, exam load, study hours) | No | Each area has its own screen | should |
| ES-18 | Smart planning | F02, F03, F09 | Detect repeated behavior and offer a rule | No | History holds weekday and hour but is used only for best hours | could |
| ES-23 | Analytics | F09, F01 | Weekly review that drafts next week's targets | Partly | Reviews are blank forms and one record per week, overwritten at reset (F10-3) | could |
| EC-51 | Notes and logs | F10 | Quick notes with subject filter and a daily record | Fully | Notes cannot be edited or linked (F10-2) | must |
| EC-52 | Notes and logs | F10 | Lecture notes with formatting, links, cross-note search | Partly | Plain 2000-character field. Search is text + subject only | should |
| EC-53 | Notes and logs | F10 | Daily and weekly review prompts | Fully | Blank forms with no numbers, weekly review has no archive (BUG-97) | could |
| EC-54 | Notes and logs | F10 | Attach files, photos or voice notes | No | Not supported. localStorage limits size | could |
| EV-6 | Notes and logs | F10, F04 | Edit a logged note or session (fix a wrong subject or duration) | No | Audit: sessions have no controls (T-F10-1, T-F04-16), notes cannot be edited. Researcher said Partly | should |
| EC-55 | Settings and data | F11 | Subjects with colours, weekly targets, daily goals | Partly | Audit: colour cannot be changed (BUG-101), rename orphans records (BUG-99), three weekly totals disagree. Researcher said Fully | must |
| EC-56, EV-36 | Settings and data | F11 | Light, dark, system theme, text size, reduced motion, high contrast | Fully | Duplicate controls (two reduce-motion boxes, BUG-104). Three font steps | must |
| EC-57, EV-11, EV-31 | Settings and data | F11 | JSON export and import, reset, clear, with a pre-restore backup | Fully | Import and Reset use native dialogs, no preview, silent second download | must |
| EC-58, EV-32 | Settings and data | F11 | Backup reminder and local snapshots with restore points | Partly | Manual download only. No nudge when the last backup is old, no restore-point list | must |
| EC-59 | Settings and data | F11 | Persistent-storage request and low-space warning | No | No `navigator.storage.persist()` (code) | should |
| EC-60 | Settings and data | F11 | Hindi and other locales, DD/MM, 24-hour option | Partly | UI is English only | could |
| ES-22 | Settings and data | F11, F01 | Smart features labelled honestly with explanations, switches and reset | Partly | Audit: "AI suggests breaks" is fixed thresholds (BUG-107). Reset leaves smart toggles (BUG-105). Nothing shows what it decided | must |
| EC-61 | Navigation and search | F12 | Four destinations, deep links, keyboard shortcuts, command palette | Partly | Audit: palette unreachable at 390 px (BUG-5), `#marks`/`#exams` ignored (BUG-10), no keys for Exams, Marks, Flashcards, Logs. Researcher said Fully | must |
| EC-62, EV-19 | Navigation and search | F12 | One search across tasks, exams, cards, notes, subjects, logs | No | Palette finds no records. Hub search is a separate static list of 14 sections | must |
| EV-18 | Navigation and search | F12 | Command palette that takes arguments and does things ("add task", "log 45 phy", "mark present") | Partly | 28 fixed commands, 5 act. Default selection is "Daily review". Duplicate Navigation groups (BUG-9) | must |
| EV-21 | Mobile and touch | F12 | Reach the palette and search on a phone | No | `#studyCommands` is `display:none` at 390 px (T-F12-2) | must |
| EV-17 | Navigation and search | F12 | Single-key shortcuts for add, search, complete, move | Partly | `/`, `F`, `1`–`6`, `P/R/M` work. `N`, `C`, `E` missing. Help is stale (BUG-11) | should |
| EC-63, EV-30 | Navigation and search | F12 | Installable PWA that works offline | Partly | Service worker and manifest belong to the Hub and name the Hub. No in-app install hint | should |
| EC-64 | Navigation and search | F01 | Today answers "what next" with current block, next block and one recommendation | Partly | Audit: recommendation goes stale after capture or session (BUG-1), schedule and recommendation can disagree (F01-6). Researcher said Fully | must |
| EV-35 | Navigation and search | All | Keyboard operable, focus visible, skip link, live regions | Partly | Skip link and live regions exist. Drag has no keyboard path | should |
| EV-15 | Navigation and search | F11, F12 | Reorder sections with touch and keyboard | Partly | Drag only, arrange panel breaks after each move (BUG-7) | could |
| EV-29 | Navigation and search | F01–F10 | Empty states that teach the next step | Fully | First-run is a detour to the full Settings page (F11-18) | could |
| EV-24 | Mobile and touch | F02, F03, F05 | Forms open as bottom sheets with swipe-down close | Partly | Centered modals only | should |
| EV-25 | Editing and undo | All | Instant optimistic feedback on every action | Partly | Toasts for most saves. "Theme applied" noise (F11-15). Several actions give none | could |
| EV-22 | Mobile and touch | F02, F03, F05 | Swipe a row to complete or delete | No | No swipe handlers | should |
| EV-23 | Mobile and touch | All | Long-press for a context menu | No | None | could |
| EV-1 | Editing and undo | F03, F01 | Click a task title, due date, priority or subject to edit in place | No | Audit: no edit control exists. Workaround costs 11 clicks and 31 keys and loses tracked time (T-F03-3). Row click completes | must |
| EV-7 | Editing and undo | F03 | Delete a task and undo with a toast | Fully | Ctrl/Cmd+Z does not trigger it | should |
| EV-8 | Editing and undo | F03, F04, F08 | Undo for edits, done/not-done, pin, reorder, bulk actions, ratings | Partly | "Marked not done" and bulk complete have Undo. Pin, Sort, subtask ✕, card rating, distraction have none | must |
| EV-9, EV-12 | Editing and undo | F02, F03, F04, F05, F06, F07, F11, F12 | Named in-app dialogs and toast Undo, never browser `confirm()`/`prompt()` | No | 30 native call sites remain (see FRICTION.md Native dialogs). Several guard actions that already have an Undo toast | must |
| EV-10 | Editing and undo | All | Global Ctrl/Cmd+Z for the last change | No | Schedule-only `lastAction`. No shared undo stack | should |

Totals. 100 merged rows from 124 source expectations (EC 64, ES 23, EV 38; EC-65 moved to Out of scope). Meets: Fully 11, Partly 56, No 33. Priority: must 44, should 35, could 21.

Audit overrides. The audits changed 26 source ratings, all toward a lower rating. EC-1, EC-3, EC-9, EC-11, EC-17, EC-19, EC-28, EC-29, EC-30, EC-34, EC-35, EC-36, EC-37, EC-40, EC-44, EC-46, EC-47, EC-49, EC-55, EC-61, EC-64, ES-6, ES-8, EV-4, EV-6 and EV-16. The largest swing is EC-36 (pass rules) from Fully to No, backed by B1 to B8 in `FRICTION.md`. EC-54 (attachments) stays "could" for notes only, because the convenience researcher rules out attachments on tasks (see Out of scope).

## Beyond standard

Merged from all three angles. "Target" items go past the benchmark apps and each runs locally. "Present" items already exist in the build.

Targets

1. Marks-aware revision and exam planning. An exam card shows the marks still needed on the ETE, the study hours that implies from past rates, and the topics left. Revision weight follows the gap between current marks and the grade target (EC-25, EC-26, ES-7, ES-12).
2. Attendance that reads the timetable. Today lists the classes due, one tap marks them, and "safe to miss tomorrow" updates. Holidays and exam weeks skip classes. At-threshold subjects get their class slots protected from auto-planning with a "do not skip" tag (EC-31, EC-5, ES-13).
3. Rule-true LPU grade engine shown openly. The ETE 30% and combined test appear as a checklist per course with the cheaper path highlighted and the raw-vs-weightage method named. Reappear-aware plans follow the single-paper rule for an E-grade retake (EC-36, ES-11).
4. Visible local auto-planner. A "fill my free time" action places study blocks from deficits, deadlines and best hours, lists why each landed there, flags blocks `source: "auto"` for bulk removal, and undoes in one step (EC-7, ES-3).
5. Term dashboard. One screen with attendance risk per subject, SGPA gap, days to the next exam and weekly pace, each linking to its view (EC-50).
6. Safe data layer. Rolling local snapshots, restore points, a persistent-storage request and a backup nudge before a device change turn the local-first weakness into a strength (EC-58, EC-59).
7. FSRS-style scheduling with a retention slider, leech detection and a daily cap, written additively so old `ef/interval/reps/due` fields stay valid (EC-41, ES-9).
8. Cards from anywhere. Select text in a note or task, or turn exam topics into a deck (EC-44).
9. Whole-term ICS with weekly repeats, holidays excluded, exam events and alarms (EC-4).
10. Explain-your-day. A "Why is my day shaped like this?" panel lists every automatic decision with its switch and one-tap "don't do this again" (ES-22).
11. Self-calibrating ranking. After four weeks, suggest weight changes from what the student followed, shown as a diff the student approves (ES-5).

Present

- Pre-restore and pre-reset backups download automatically before destructive data actions.
- Capture box shows a live preview before Enter runs it.
- Task delete restores Hub ritual, shopping and budget dismissals.
- Hub sync, push client and service worker are shared across sibling apps.
- Attendance projections and LPU marks rules have no counterpart in general task apps (with the gaps listed above).
- Haptic feedback and a keyboard-hints toggle.

## Out of scope

Merged from all three angles. Where two researchers named the same idea the IDs are combined.

| ID | Expectation | Reason |
|---|---|---|
| OS-1 | Accounts, login and a built-in cross-device cloud sync service. Cross-device live undo | Local-first with no account. Optional Hub sync stays and is not redesigned. Live undo needs a server |
| OS-2 | Social and collaborative features (study rooms, leaderboards, shared lists, assignees, shared study plans) | Needs a server and accounts. Single local student |
| OS-3 | AI tutors, AI card generation, cloud-model parsing, scheduling or palette assistant | No external AI or paid APIs. Local rule-based versions are in scope (ES-1, ES-3) |
| OS-4 | LMS or university portal live sync (UMS, Moodle, Classroom), auto-sync of marks or attendance | Needs network and credentials. Paste import covers it |
| OS-5 | Two-way Google or Outlook calendar sync, email-in, Slack or Telegram integrations, calendar-cloud or location triggers | Needs OAuth and network. ICS export is the local substitute |
| OS-6 | Real-money or tree-planting rewards | Needs payments and a backend |
| OS-7, EC-65 | Native widgets, home-screen widgets, Apple Watch, Live Activities, Siri/Shortcuts, app-store packaging | Needs a native shell. A PWA manifest can still add shortcuts |
| OS-8 | Shared decks or a marketplace (AnkiWeb, Quizlet) | Needs a hosted service |
| OS-9 | Handwriting and OCR note capture | Heavy on-device models, weak payoff |
| OS-10 | Silent auto-rescheduling of the timetable | Breaks "visible, overridable, undoable". Proposals only |
| OS-11 | Predicted final grade from relative-grading curves | LPU cutoffs are unknown. Estimates stay labelled as estimates |
| OS-12 | Changing rounding or the 30% rule on retake papers | Unconfirmed by the user. Keep current behavior and ask |
| OS-13 | Redesign of sibling Hub apps (Procrastination-Hub, rituals, zen, shopping) | CLAUDE.md forbids it. Keep interoperability only |
| OS-14 | Attachments and file uploads on tasks | Would break the localStorage-only model and size limits. Small photos on notes stay a could (EC-54) |

## Guardrails for smart behavior

Every smart row above must be visible (chip or badge shows it acted), explained (one sentence names the rule and data), overridable (per-feature switch plus inline "not this time") and undoable (scoped Undo for changes to user-created data; suggestions stay proposals until accepted). Auto-placed blocks carry `source: "auto"`. Logs, completion times and grade computations never change automatically. New SRS fields are additive. All heuristics are pure functions over localStorage state and testable with fixtures.

## Gap summary

Counts are merged rows with Meets = No or Partly, split by priority. "Must gaps" and "should gaps" are the numbers to plan against. "Could" rows are excluded.

| Area | Must · No | Must · Partly | Should · No | Should · Partly | Must + should gaps |
|---|---|---|---|---|---|
| Timetable | 1 | 2 | 3 | 0 | 6 |
| Smart planning | 1 | 0 | 0 | 0 | 1 |
| Tasks | 0 | 4 | 3 | 2 | 9 |
| Capture | 0 | 2 | 0 | 0 | 2 |
| Notifications | 0 | 1 | 1 | 0 | 2 |
| Analytics | 0 | 2 | 1 | 2 | 5 |
| Editing and undo | 2 | 1 | 1 | 2 | 6 |
| Focus timer | 1 | 2 | 0 | 1 | 4 |
| Exams | 0 | 1 | 2 | 1 | 4 |
| Attendance | 0 | 4 | 1 | 1 | 6 |
| Marks | 1 | 2 | 0 | 1 | 4 |
| Flashcards | 1 | 1 | 2 | 2 | 6 |
| Notes and logs | 0 | 0 | 1 | 1 | 2 |
| Settings and data | 0 | 3 | 1 | 0 | 4 |
| Navigation and search | 1 | 3 | 0 | 3 | 7 |
| Mobile and touch | 1 | 0 | 1 | 1 | 3 |
| Total | 9 | 28 | 17 | 17 | 71 |

Biggest gaps, in priority order.

1. Editing and Undo. No edit for tasks, cards, sessions, notes, course goals (EV-1, EV-3, EV-4, EV-6), 30 native dialogs (EV-9, EV-12), no global undo (EV-10).
2. LPU correctness. Pass rules do not gate the grade, theory+practical is not modelled, improvement loses the first attempt (EC-36, EC-34, EC-35).
3. One schedule. Attendance and timetable are separate, no term or holiday calendar, no free-gap planner (EC-31, EC-5, EC-7).
4. Reach. No palette or search on a phone, no global search, no record-level commands (EV-21, EC-62, EV-18).
5. Reliability of a local-first app. Reminders die with the tab, no Wake Lock, no persistent storage, no restore points (EC-13, EC-20, EC-58, EC-59).
6. Joined-up data. Exams, Marks, Attendance, Tasks and Today read none of each other (EC-26, ES-8, EC-16, EC-50).
7. Flashcards. Edit, move, import, cloze and a real first-review interval (EV-3, EC-42, EC-43, EC-41).

