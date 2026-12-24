# Issue backlog, pass 4

Every item of `BACKLOG_BRIEF.md`. IDs carry the prefix `BL-` because earlier passes use the same letters. The full findings and the plan for each feature are in `backlog/work/`. The rules are in `RULES.md`.

Status values: `OPEN`, `ALREADY-FIXED`, `REPLACED`, `NEEDS-RULE`, `FIXED`, `VERIFIED`, `DEFERRED`, `BLOCKED`.

## Baseline

Read on 23 December 2026 at `0f7c98e`, on Linux with Chrome for Testing 161. The build matched the committed app byte for byte. All 38 checks passed: the 24 in `run-all.sh`, `f01` to `f12`, `marksrules` and `contrast`. `focus-access.cjs` and `focus-edges.cjs` are not in the suite and fail, because they wait for a Focus screen that pass 3 replaced.

## Verification

Verified means that every check named for the item passed on the final build of 24 December 2026 (`46eb5c5`, macOS, Chrome for Testing). The run is described in `BACKLOG_REPORT.md`.

## Found outside the list

| ID | Problem | Status |
|---|---|---|
| BL-X1 | The first open of a new week emptied the task list, daily history and weekly review text | FIXED in `230011f`, verified by `bl-week` |

## Items

| ID | Short title | Duplicate of | Current status | Evidence | Depends on | Fix stage | Verified |
|---|---|---|---|---|---|---|---|
| BL-P1 | Retake safety | BL-D17 | FIXED | The first sitting stays exactly as it was through add, delete, marks, undo and reload. An attempt with marks keeps its kind, with a Kind menu. Checks: `bl-marks` | - | 3 | Yes |
| BL-P2 | Pass, grade and status agree | BL-INV7, BL-D17, BL-D18 | FIXED | One evaluation drives rows, stages, labels and status. Each row prints the total and the 30% line, and names the rule that failed. Checks: `bl-marks`, `marksrules` | RULES | 3 | Yes |
| BL-P3 | Subject rename | BL-D18 | FIXED | A rename reaches every store in one undo. One dialog lists what follows, and one restore point is made first. Checks: `bl-shared`, `bl-settings` | - | 3 | Yes |
| BL-P4 | Copy day | BL-D24 | FIXED | The preview names each added, kept and replaced block. Replace clears leftovers in the same undo, and copies start this week. Checks: `bl-schedule2` | - | 3 | Yes |
| BL-P5 | Out-of-range blocks and buffer state | BL-D23, BL-D24 | FIXED | The strip map covers 24 hours with night blocks. A buffer reads Break (buffer) in every view, the default use included. Checks: `bl-schedule`, `bl-shared`, `bl-today` | - | 4 | Yes |
| BL-P6 | Exam plan task names | BL-D14 | FIXED | Plan tasks name their exam and follow its edits. The delete dialog says what happens to each task. Checks: `bl-exams` | BL-D14 | 4 | Yes |
| BL-P7 | Counts and filters | BL-D7 | FIXED | Only a due date counts as due. One counter feeds the headings, tabs and the Plan badge, and each filter has a definition. Checks: `bl-tasks`, `bl-today` | - | 4 | Yes |
| BL-P8 | Daily review focus, contrast, completion keys | BL-D33, BL-D6 | FIXED | Escape works after a popover, focus returns to the opener, a completed task keeps focus, and a closed review keeps a draft. Checks: `bl-shared`, `bl-tasks`, `bl-logs` | - | 5 | Yes |
| BL-INV1 | Session, streak and average counts | BL-D27 | FIXED | One counting rule for sessions in every view. The streak falls when its session is removed. Checks: `bl-shared`, `bl-insights`, `bl-logs` | RULES | 4 | Yes |
| BL-INV2 | Dependencies | BL-D9 | FIXED | Every start names an open earlier task and offers it instead. The picker shows status and refuses loops. Checks: `bl-timer`, `bl-tasks`, `bl-shared` | RULES Q5 | 4 | Yes |
| BL-INV3 | Again on a card | BL-D25 | FIXED | Again says when the card returns, in both timings, and the settings explain the first intervals. Intervals are unchanged. Checks: `bl-cards` | RULES Q7 | 6 | Yes |
| BL-INV4 | Notification status | BL-D34 | FIXED | The bell says blocked, allowed or not set up, lists the reminders that are on, and keeps focus. Checks: `bl-finder`, `bl-shared` | - | 5 | Yes |
| BL-INV5 | Heatmap legend | BL-D29 | ALREADY-FIXED | Already right. The Analytics calendar now has the same key. Checks: `bl-insights2` | - | 6 | Yes |
| BL-INV6 | Zero target percentage | BL-D28 | FIXED | No percentage without a target. The row says No target set and links to it. Checks: `bl-insights`, `bl-today` | - | 4 | Yes |
| BL-INV7 | Pass rule meaning | BL-D17, BL-D18 | FIXED | See P2. Confirmed rules and unconfirmed ones are marked. Checks: `bl-marks` | BL-P2 | 3 | Yes |
| BL-INV8 | Active block on Today | BL-D23 | FIXED | A block that started yesterday shows as running, with the right minutes left. Checks: `bl-today`, `bl-shared` | - | 4 | Yes |
| BL-G1 | Editing is easy to find | BL-D6, BL-D25, BL-D26 | FIXED | Cards, notes and tasks show an edit cue at rest and Edit in the row menu. Checks: `bl-cards2`, `bl-logs2`, `bl-tasks` | - | 6 | Yes |
| BL-G2 | Quick Capture syntax | BL-D10 | FIXED | What you can type lists every form, and each example is read by the real parser in a check. Checks: `bl-finder`, `bl-today2` | BL-D10 | 6 | Yes |
| BL-G3 | Template preview | BL-D11 | FIXED | The template preview edits subject, date, priority and category before adding. Checks: `bl-tasks2` | BL-D11 | 6 | Yes |
| BL-G4 | Archive one task | BL-D11 | FIXED | The archive has search and a count, and one task can be archived or restored with undo. Checks: `bl-tasks2` | BL-D11 | 6 | Yes |
| BL-G5 | Named confirmations and toasts | BL-D11, BL-D15, BL-D18, BL-D21, BL-D32 | FIXED | Notices and dialogs name the record and the effect, and keep the name after a page change. Checks: all bl checks | - | 5 | Yes |
| BL-G6 | Import source and target | BL-D19, BL-D31 | FIXED | A pasted list adds only what was pasted. The import row names file, target and way back. Checks: `bl-settings`, `bl-data` | BL-D31 | 6 | Yes |
| BL-G7 | Goals, timer, attendance and schedule linked | BL-D1, BL-D22, BL-D28 | FIXED | Goals, targets, Timer and Schedule link to the exact field. Analytics explains what each goal does. Checks: `bl-insights`, `bl-timer2`, `bl-attendance` | BL-D22, BL-D28 | 6 | Yes |
| BL-G8 | Focus patterns, shortcuts, density, undo | BL-D33, BL-D35 | FIXED | Moves are announced, density and shortcuts hold, and hidden sections undo in any order. Checks: `bl-settings2`, `bl-shared` | BL-P8 | 5 | Yes |
| BL-D1 | Method labels and settings | BL-G7 | FIXED | The method, its steps and total show while ready and running. The two settings that did nothing are gone from the screen. Checks: `bl-timer`, `bl-settings2` | - | 6 | Yes |
| BL-D2 | Custom timer | - | FIXED | Custom steps are kept, ranges show first, and starts over 180 minutes are refused with a reason. Checks: `bl-timer`, `bl-shared` | BL-D10 | 6 | Yes |
| BL-D3 | Focus flow and stacking | - | FIXED | Every start during a session switches it, names both tasks and offers undo. Checks: `bl-timer` | - | 6 | Yes |
| BL-D4 | Quick break and sound | - | FIXED | A start during a quick break times the task. Take a break is on the Timer, and a playing sound has a Stop everywhere. Checks: `bl-timer`, `bl-timer2` | - | 3 | Yes |
| BL-D5 | Session correction and stopwatch | - | FIXED | Removed sessions leave cycles and history, and can be restored after a reload. Stopwatch has a command and Lap. Checks: `bl-timer2`, `bl-logs` | BL-INV1 | 6 | Yes |
| BL-D6 | Task interaction and editing | BL-P8, BL-G1 | FIXED | The tick keeps focus, and a row that leaves hands focus on without finishing another task. Checks: `bl-tasks` | BL-P8 | 5 | Yes |
| BL-D7 | Filters and defaults | BL-P7 | FIXED | Defaults show as chips before saving. Finished tasks fold away. Checks: `bl-tasks` | BL-P7 | 4 | Yes |
| BL-D8 | List navigation and sorting | - | FIXED | Undo out of order puts each row back in its place. Checks: `bl-shared`, `bl-tasks` | - | 6 | Yes |
| BL-D9 | Dependencies and recurrence | BL-INV2 | FIXED | Missed repeats are named and kept on the copy, with Set to today. Dependencies follow the next copy. Checks: `bl-tasks` | BL-INV2 | 4 | Yes |
| BL-D10 | Quick Capture | BL-G2 | FIXED | Weekday forms, no date and missing parts are read. Choices show as chips, and an unknown subject gets real options. Checks: `bl-finder`, `bl-shared` | - | 6 | Yes |
| BL-D11 | Templates and archive | BL-G3, BL-G4, BL-G5 | FIXED | See G3 and G4. Delete all asks with number and names. Checks: `bl-tasks2` | - | 6 | Yes |
| BL-D12 | Types and search | - | FIXED | Tab no longer changes a Money task. New Other and Money tasks have their own categories. Search ignores accents. Checks: `bl-tasks` | - | 6 | Yes |
| BL-D13 | Exam identity and topics | - | FIXED | A blank topic is explained in place. A repeated topic is allowed with a warning. Checks: `bl-exams2` | - | 6 | Yes |
| BL-D14 | Exam plan lifecycle | BL-P6 | FIXED | The student's own task that joined a plan is never deleted with it. Regeneration skips gone tasks. Checks: `bl-exams` | - | 4 | Yes |
| BL-D15 | Ratings, filters, grouping | BL-G5 | FIXED | Filters show counts and never hide the way back. Coming exams stay on top of unrated ones. Checks: `bl-exams2` | - | 6 | Yes |
| BL-D16 | Marks interface | - | FIXED | A set grade says its effect on the TGPA. Banked, open and highest possible marks show per course. Checks: `bl-marks2` | BL-P2 | 6 | Yes |
| BL-D17 | Retake classification | BL-P1, BL-P2 | FIXED | Used and left attempts show, a sixth reappear is refused with the reason, and E, F and G are explained. Checks: `bl-marks` | BL-P2 | 3 | Yes |
| BL-D18 | Scenario and subject lifecycle | BL-P3 | FIXED | Plans count retakes and open courses apart. A course that is there twice is flagged. Deletes name what goes. Checks: `bl-marks`, `bl-settings` | BL-P3 | 3 | Yes |
| BL-D19 | Portal import | BL-G6 | FIXED | Impossible marks stop until corrected, repeated courses wait for a choice, and an import can be restored. Checks: `bl-marks2` | - | 6 | Yes |
| BL-D20 | Attendance calculations | - | FIXED | One set of numbers in every view, with duty leave explained and 0 of 0 named. Checks: `bl-attendance`, `bl-shared` | - | 6 | Yes |
| BL-D21 | Attendance workflow | BL-G5 | FIXED | Delete asks by name with counts and takes the course's marks with it, undo included. The archive is found by search. Checks: `bl-attendance2` | - | 6 | Yes |
| BL-D22 | Attendance timetable and Schedule | BL-G7 | FIXED | A course joins Schedule only after the student links it. Older records keep their link. Checks: `bl-attendance` | - | 6 | Yes |
| BL-D23 | Overlap and active state | BL-P5, BL-INV8 | FIXED | Overlaps are named and the total says they count twice. Two running blocks both show. Unclear times are refused. Checks: `bl-schedule`, `bl-today`, `bl-shared` | RULES Q4 | 4 | Yes |
| BL-D24 | Copy day and buffer | BL-P4, BL-P5 | FIXED | See P4 and P5. Extend and class settings travel as the preview says. Checks: `bl-schedule`, `bl-schedule2` | BL-P4 | 3 | Yes |
| BL-D25 | Card review and correction | BL-INV3, BL-G1 | FIXED | Undoing a rating keeps later edits and works after a reload. One rule says which cards are due. Checks: `bl-cards` | - | 6 | Yes |
| BL-D26 | Notes and empty states | BL-G1 | FIXED | The empty state names every filter and clears each one. A hidden new note says so. Checks: `bl-logs2` | - | 6 | Yes |
| BL-D27 | Session and streak definitions | BL-INV1 | FIXED | Counts, averages, cycles and midnight follow one rule in every view. Checks: `bl-insights`, `bl-logs`, `bl-shared` | BL-INV1 | 4 | Yes |
| BL-D28 | Targets | BL-INV6, BL-G7 | FIXED | Each target link opens its field. An override says what the subjects add up to. Checks: `bl-insights`, `bl-settings2`, `bl-today2` | BL-INV6 | 4 | Yes |
| BL-D29 | Analytics clarity | BL-INV5 | FIXED | Distractions today counts today only, and each can be edited. Past deadlines are marked. Checks: `bl-insights2` | - | 6 | Yes |
| BL-D30 | Export honesty and scope | - | FIXED | Messages say Download started. The calendar file holds later exams, dated changes and time zones. Checks: `bl-calendar`, `bl-insights`, `bl-data` | - | 6 | Yes |
| BL-D31 | Import and restore | BL-G6 | FIXED | The preview lists every kind of record with new, same, different and removed counts. Rollback compares and reports. Checks: `bl-data`, `bl-data2`, `bl-data3` | - | 6 | Yes |
| BL-D32 | In-app flows | BL-G5 | FIXED | No function the page can call opens a native dialog. Delete all and Clear ask in the app. Checks: `bl-shared`, `bl-tasks2`, `bl-settings` | BL-G5 | 5 | Yes |
| BL-D33 | Accessibility | BL-P8, BL-G8 | FIXED | Text size changes every view, focus stays near after each action, and dialogs hold and return focus. Checks: `bl-shared`, `contrast`, `keyboard` | - | 5 | Yes |
| BL-D34 | Reminders and related settings | BL-INV4 | FIXED | Each reminder switch works alone, one alert per block and moment, and break nudges count real study time. Checks: `bl-reminders`, `bl-settings2` | - | 5 | Yes |
| BL-D35 | Navigation and discoverability | BL-G8 | FIXED | The Apps menu and Hub search keep focus and close on Escape. Every section, action and setting is found by search. Checks: `bl-finder`, `bl-shared` | - | 5 | Yes |
