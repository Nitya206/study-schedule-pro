# Core feature expectations (2026)

Scope is the core student workflow across F01–F12. Benchmarks are MyStudyLife, Power Planner, Notion student templates, Todoist, TickTick, Structured, Motion/Reclaim, Anki, RemNote, Forest/Flora, Bunk Manager style attendance apps and CGPA calculators. Judgements come from the running app (empty fixture, 1440 px) and from reading the built HTML for code paths. Where a verdict rests on a code search only, the cell says "code".

Meets key: Fully, Partly, No, Out of scope. Priority key: must, should, could.

## Expectations table

| ID | Area | Feature IDs | Expectation (2026 user view) | Meets | What's missing | Priority |
|---|---|---|---|---|---|---|
| EC-1 | Timetable | F02 | Weekly timetable with class, study, break and other blocks, editable per slot | Fully | Nothing core | must |
| EC-2 | Timetable | F02 | Day view with a time axis and tap-to-add on a time | Fully | Nothing core | must |
| EC-3 | Timetable | F02 | Drag to move or resize a block on a week grid | Partly | Day timeline exists. No evidence of a true week grid with drag resize across days | should |
| EC-4 | Timetable | F02 | Export to calendar (ICS) for the whole timetable with weekly repeat | Partly | ICS export builds events for the current day only. No RRULE, no term date range, no alarms (code) | must |
| EC-5 | Timetable | F02, F11 | Term setup with start and end dates, holidays and exam weeks that suspend classes | No | No term object, no holiday list. Attendance and timetable cannot skip a holiday | must |
| EC-6 | Timetable | F02 | Rotating or odd-week schedules and one-off events (guest lecture, lab shift) | Partly | Adjust, skip and makeup exist per day. No A/B week pattern | could |
| EC-7 | Timetable | F02 | Auto-plan study blocks into free gaps from tasks, exams and subject deficits, with the reasoning shown and an undo | Partly | Ranked suggestions and weekly targets exist. No "fill my free time" action that places blocks and can be reverted | should |
| EC-8 | Timetable | F02 | Printable timetable | Fully | Nothing core | could |
| EC-9 | Tasks | F03 | Quick add with due date, subject, estimate, priority | Fully | Nothing core | must |
| EC-10 | Tasks | F03, F01 | Natural-language date capture ("tomorrow 6pm", "fri") in the quick add | Partly | Quick capture on Today previews subject and time. The Plan add form still uses a date picker and window select | should |
| EC-11 | Tasks | F03 | Subtasks, tags, pin, dependencies, bulk archive | Fully | Nothing core | must |
| EC-12 | Tasks | F03 | Recurring tasks (daily, weekly, weekdays, custom) | Partly | A `recurring` field exists. Rules look limited and there is no "skip this one" or end date (code) | should |
| EC-13 | Tasks | F03 | Reminders that fire on time even when the app is closed | Partly | Reminders use `setTimeout` plus Notification, so they fire only while the tab is open. Push client exists in the Hub but is not a guarantee | must |
| EC-14 | Tasks | F03 | Board and calendar views of tasks, plus saved filters | No | List and library filters only. No kanban, no task calendar, no saved smart lists (Today, Overdue, This week) | should |
| EC-15 | Tasks | F03 | Overdue handling with reschedule in one tap and a "plan my day" triage | Partly | Due windows exist. No one-tap overdue sweep | should |
| EC-16 | Tasks | F03 | Assignment tracking with weight and grade tied to Marks | No | Tasks do not link to a marks component. No "assignment 2 of CA" record | should |
| EC-17 | Focus timer | F04 | Pomodoro and custom intervals, pause, resume, break, auto-advance | Fully | Nothing core | must |
| EC-18 | Focus timer | F04 | Full-screen focus mode with ambient sound and a task attached | Fully | Nothing core | must |
| EC-19 | Focus timer | F04 | Distraction log, stopwatch with laps, session rating | Fully | Nothing core | should |
| EC-20 | Focus timer | F04 | Screen stays awake during a session | No | No Wake Lock API use (code). Phone screen sleeps mid-session | must |
| EC-21 | Focus timer | F04 | Timer survives reload and tab suspension, ends with a sound or notification | Partly | `activeTimer` persists. A completion alert while the tab is backgrounded on mobile is not guaranteed | must |
| EC-22 | Focus timer | F04, F09 | Forest/Flora style visible reward that grows with focused time and shows abandoned sessions | Partly | Streak and heatmap exist. No growing garden, no abandon penalty view. Zen Garden is a sibling app and must not be redesigned | could |
| EC-23 | Exams | F05 | Exam list with countdown, month calendar, categories | Fully | Nothing core | must |
| EC-24 | Exams | F05 | Topic checklist per exam with progress | Fully | Nothing core | must |
| EC-25 | Exams | F05 | Generated study plan that spreads topics across the days left and lands in the schedule | Partly | A Plan action exists. Whether it respects free time, weights topics by confidence and can be re-run after slipping is unconfirmed | should |
| EC-26 | Exams | F05, F07 | Exam links to the Marks component (MTE, ETE, practical) and shows what score is needed | No | Exams and Marks are separate records. No "ETE in 9 days, need 42/70" card | should |
| EC-27 | Exams | F05 | Datesheet entry for the full exam block (date, time, room, seat) | Partly | Date, category, subject, type. Room and time slot are unconfirmed | could |
| EC-28 | Attendance | F06 | Per-subject attended/held with a goal percent and a safe-to-miss count | Fully | Nothing core | must |
| EC-29 | Attendance | F06 | Mark present, absent, duty leave, makeup per class with undo | Fully | Nothing core | must |
| EC-30 | Attendance | F06 | Projection ("attend next N to reach 75%") and what-if on future classes | Fully | Nothing core | must |
| EC-31 | Attendance | F06, F02 | Auto-listing of today's classes from the timetable, with one-tap marking | Partly | Attendance has its own weekly timetable, separate from F02. Entering classes twice is the likely friction | must |
| EC-32 | Attendance | F06 | LPU rules (75% bar, duty leave and medical handling, per-component for theory and practical) | Partly | Goal is a free percent. LPU specific rules, such as separate lecture and practical attendance and the attendance marks band, are not built in | should |
| EC-33 | Attendance | F06 | Notification on the morning of a class and a low-margin warning | No | No scheduled class nudge. Warning is visual only | should |
| EC-34 | Marks | F07 | Semester ledger with credits, components, SGPA and CGPA | Fully | Nothing core. Follows the LPU formulas in CLAUDE.md | must |
| EC-35 | Marks | F07 | What-if SGPA calculator and target planning ("marks needed for A") | Fully | Nothing core | must |
| EC-36 | Marks | F07 | Pass rules with the ETE 30% and MTE-plus-ETE test, reappear and improvement | Fully | Method setting for combined marks is an open question for the user | must |
| EC-37 | Marks | F07 | Import from the university portal by paste | Fully | Nothing core. Needs a live portal sample to keep the parser honest | should |
| EC-38 | Marks | F07 | Grade distribution, trend and credit-weighted charts across terms | Partly | Semester readings and ledger exist. Charts appear only after data, and a cross-term trend is the main gap | could |
| EC-39 | Marks | F07 | Eligibility and degree progress (credits earned vs required, backlog list) | Partly | Backlog and reappear states exist. No total-credits-to-degree tracker | could |
| EC-40 | Flashcards | F08 | Decks per subject, add, edit and delete cards | Fully | Nothing core | must |
| EC-41 | Flashcards | F08 | Spaced repetition with a modern scheduler (FSRS or tuned SM-2) and four ratings | Partly | SM-2. No FSRS, no per-user retention target, no leech handling | should |
| EC-42 | Flashcards | F08 | Cloze deletion, reversed cards, images | No | Front and back text only (no cloze, no reverse option; images unconfirmed) | should |
| EC-43 | Flashcards | F08 | Bulk import and export (CSV, Anki text) | No | Backup covers all data, but no card-level import or export | should |
| EC-44 | Flashcards | F08, F05 | Make cards from a note or task in one step, and tie decks to exam topics | Partly | Subject decks exist. No "make card from note" shortcut | could |
| EC-45 | Flashcards | F08 | Daily new-card cap, suspend, bury, and a forecast | Partly | Forecast exists. Caps, suspend and bury are not visible | should |
| EC-46 | Analytics | F09 | Weekly hours vs target, per-subject balance, streak, heatmap, best hours | Fully | Nothing core | must |
| EC-47 | Analytics | F09 | Week-over-week comparison and pace to weekly goal | Fully | Nothing core | should |
| EC-48 | Analytics | F09 | Insight sentences that say what to change ("Physics is 3h behind, move Thu block") | Partly | Ranked suggestions and pace text exist. No link from an insight to an action that edits the schedule | should |
| EC-49 | Analytics | F09 | Export reports (time report, weekly report) | Fully | Nothing core | could |
| EC-50 | Analytics | F09, F06, F07 | One academic dashboard (attendance risk, GPA trend, exam load, study hours) | No | Each area has its own screen. No cross-feature "how am I doing this term" view | should |
| EC-51 | Notes and logs | F10 | Quick notes with subject filter and a daily record | Fully | Nothing core | must |
| EC-52 | Notes and logs | F10 | Lecture notes with formatting, links and search across notes | Partly | Plain note field, 2000 character limit. No markdown, no checklists, no cross-note search | should |
| EC-53 | Notes and logs | F10 | Daily and weekly review prompts | Fully | Nothing core | could |
| EC-54 | Notes and logs | F10 | Attach files, photos or voice notes | No | Not supported. Local-only storage limits size, so keep it to small photos if added | could |
| EC-55 | Settings and data | F11 | Subjects with colors, weekly targets, daily goals | Fully | Nothing core | must |
| EC-56 | Settings and data | F11 | Light, dark, system theme, text size, reduced motion, accessibility options | Fully | Nothing core | must |
| EC-57 | Settings and data | F11 | JSON export and import, reset, clear | Fully | Nothing core | must |
| EC-58 | Settings and data | F11 | Backup reminder and automatic local snapshots with restore points | Partly | A backup module exists. Scheduled nudges and a restore-point list are unconfirmed. Browser storage loss is the biggest risk for a local-first app | must |
| EC-59 | Settings and data | F11 | Persistent storage request and low-space warning | No | No `navigator.storage.persist()` use seen (code) | should |
| EC-60 | Settings and data | F11 | Hindi and other locale support, DD/MM date format, 24-hour option | Partly | UI is English only (`lang="en"`). Date and clock format options are unconfirmed | could |
| EC-61 | Navigation | F12 | Four destinations, deep links, keyboard shortcuts, command palette | Fully | Nothing core | must |
| EC-62 | Navigation | F12 | Global search across tasks, notes, cards, exams and subjects | Partly | Palette and Hub search exist. A single result list across all record types is unconfirmed | should |
| EC-63 | Navigation | F12 | Installable PWA that works offline | Partly | Service worker and manifest exist in the Hub. Offline behavior is tested in the repo, but install prompt handling is unconfirmed | should |
| EC-64 | Navigation | F01 | Today answers "what next" with the current block, next block and one recommendation | Fully | Nothing core | must |
| EC-65 | Navigation | F01 | Widgets and home-screen shortcuts for Today | Out of scope | Needs a native shell. The PWA manifest can still add shortcuts | could |

## Beyond standard

These go past what the benchmark apps do. Each runs locally.

1. **Marks-aware exam planning.** An exam card shows the marks still needed in ETE, the study hours that implies from past rates, and the topics left. No benchmark app joins exams, marks rules and study time.
2. **Attendance that reads the timetable.** Today lists the classes due, one tap marks them, and the margin updates with a "safe to miss tomorrow" line. Holidays and exam weeks skip classes automatically.
3. **Rule-true LPU grade engine, shown openly.** The ETE 30% and combined-MTE test appear as a checklist per subject, with the cheaper path to pass highlighted and the method setting named on screen.
4. **Visible local auto-planner.** A "fill my free time" button places study blocks from deficits, deadlines and best hours. It lists why each block went where it did and undoes in one step. Reclaim and Motion do this behind a cloud service and an account.
5. **Term dashboard.** One screen with attendance risk per subject, SGPA target gap, days to the next exam and weekly study pace, each linking to the owning view.
6. **Safe data layer.** Rolling local snapshots, restore points, a persistent-storage request and a backup nudge before the user changes devices. This turns the main weakness of local-first into a selling point.
7. **FSRS-style scheduling with a retention slider.** Retention target, leech detection and a daily cap, computed in a small local function.
8. **Cards from anywhere.** Select text in a note or task and make a card, or turn exam topics into a deck.
9. **Whole-term ICS.** One file with weekly repeats, holidays excluded, exam events and alarms.

## Out of scope

| ID | Expectation | Reason |
|---|---|---|
| OS-1 | Accounts, login and cross-device cloud sync as a built-in service | The app is local-first with no account. Hub sync stays optional and is not redesigned |
| OS-2 | Social features such as study rooms, friends and leaderboards (Forest, Flora, Notion shared pages) | Needs a server and accounts |
| OS-3 | AI tutors, AI-generated cards, AI auto-scheduling through a cloud model (Motion, RemNote AI) | No external AI or paid APIs. Local rule-based versions are listed under Beyond standard |
| OS-4 | LMS or university portal live sync (UMS, Moodle, Google Classroom) | Needs network access and credentials. Paste import covers the need |
| OS-5 | Two-way Google or Outlook calendar sync | Needs OAuth and network. ICS export is the local substitute |
| OS-6 | Real-money or tree-planting rewards (Forest partner programs) | Needs payments and a backend |
| OS-7 | Native widgets, Apple Watch and Live Activities | Needs a native shell. A PWA cannot provide them |
| OS-8 | Shared decks or marketplace (AnkiWeb, Quizlet) | Needs a hosted service |
| OS-9 | Handwriting and OCR note capture | Heavy on-device models and weak payoff for this app |

## Biggest gaps, in priority order

1. Attendance and timetable are two separate schedules (EC-31), and there is no term, holiday or exam-week calendar (EC-5).
2. Reminders and timer alerts do not survive a closed or sleeping tab, and the screen can sleep mid-focus (EC-13, EC-20, EC-21).
3. Backup safety for a local-first app is thin. No persistent-storage request and no confirmed restore points (EC-58, EC-59).
4. ICS export covers one day with no repeats (EC-4).
5. Exams, Marks and Tasks do not link, so no "marks needed" card on an exam (EC-16, EC-26).
6. Flashcards lack cloze, reverse, import and a modern scheduler (EC-41 to EC-45).
7. No kanban, calendar or saved smart lists for tasks (EC-14), and no single term dashboard (EC-50).
