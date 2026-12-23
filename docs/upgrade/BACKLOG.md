# Issue backlog, pass 4

Every item of `BACKLOG_BRIEF.md`. IDs carry the prefix `BL-` because earlier passes use the same letters. The full findings and the plan for each feature are in `backlog/work/`. The rules are in `RULES.md`.

Status values: `OPEN`, `ALREADY-FIXED`, `REPLACED`, `NEEDS-RULE`, `FIXED`, `VERIFIED`, `DEFERRED`, `BLOCKED`.

## Baseline

Read on 23 December 2026 at `0f7c98e`, on Linux with Chrome for Testing 161. The build matched the committed app byte for byte. All 38 checks passed: the 24 in `run-all.sh`, `f01` to `f12`, `marksrules` and `contrast`. `focus-access.cjs` and `focus-edges.cjs` are not in the suite and fail, because they wait for a Focus screen that pass 3 replaced.

## Found outside the list

| ID | Problem | Status |
|---|---|---|
| BL-X1 | The first open of a new week emptied the task list, daily history and weekly review text | FIXED in `230011f`, checked by `bl-week.cjs` |

## Items

| ID | Short title | Duplicate of | Current status | Evidence | Depends on | Fix stage | Verified |
|---|---|---|---|---|---|---|---|
| BL-P1 | Retake safety | BL-D17 | OPEN | Attempts are stored apart and survive add, cancel, undo and reload. The kind of an attempt goes stale | - | 3 | No |
| BL-P2 | Pass, grade and status agree | BL-INV7, BL-D17, BL-D18 | OPEN | The maths is right in 12 boundary cases. Passing rows never say which rule passed, and manual grades give conflicting offers | RULES | 3 | No |
| BL-P3 | Subject rename | BL-D18 | OPEN | Schedule blocks, focus sessions and ratings keep the old code. Enter opens two confirmations | - | 3 | No |
| BL-P4 | Copy day | BL-D24 | OPEN | Preview names nothing, Replace leaves changes for a date behind, copies reach into the past | - | 3 | No |
| BL-P5 | Out-of-range blocks and buffer state | BL-D23, BL-D24 | OPEN | List and Hours show every hour. A buffer used as break still reads Buffer | - | 4 | No |
| BL-P6 | Exam plan task names | BL-D14 | OPEN | Classic steps and topic tasks do not name the exam | BL-D14 | 4 | No |
| BL-P7 | Counts and filters | BL-D7 | OPEN | An undated task counts as due today. Counts cover different lists without saying so | - | 4 | No |
| BL-P8 | Daily review focus, contrast, completion keys | BL-D33, BL-D6 | OPEN | Contrast and reopening work. Escape can die after a popover opens off screen, and completing moves focus | - | 5 | No |
| BL-INV1 | Session, streak and average counts | BL-D27 | OPEN | One session with a subject switch reads as 1 or 2. The streak stays high after a removal | RULES | 4 | No |
| BL-INV2 | Dependencies | BL-D9 | OPEN | No start path names an open earlier task | RULES Q5 | 4 | No |
| BL-INV3 | Again on a card | BL-D25 | OPEN | The card returns in the run, but the label says Tomorrow and nothing explains it | RULES Q7 | 6 | No |
| BL-INV4 | Notification status | BL-D34 | OPEN | The bell has no state in its name, loses focus, and says reminders arrive when all are off | - | 5 | No |
| BL-INV5 | Heatmap legend | BL-D29 | ALREADY-FIXED | "Stronger colour means more time" holds in both themes. Legend and cells match at five levels | - | 6 | Yes |
| BL-INV6 | Zero target percentage | BL-D28 | OPEN | The export writes 0.0%, and Tasks shows 20m of 0m | - | 4 | No |
| BL-INV7 | Pass rule meaning | BL-D17, BL-D18 | OPEN | See P2 | BL-P2 | 3 | No |
| BL-INV8 | Active block on Today | BL-D23 | OPEN | A block that started yesterday reads "Nothing scheduled today" and 24 h 30 min left | - | 4 | No |
| BL-G1 | Editing is easy to find | BL-D6, BL-D25, BL-D26 | OPEN | Tasks are fine. Cards and notes have only a hover underline | - | 6 | No |
| BL-G2 | Quick Capture syntax | BL-D10 | OPEN | Four examples, nothing on priority, weekdays or dates | BL-D10 | 6 | No |
| BL-G3 | Template preview | BL-D11 | OPEN | The editor previews. Applying hides date, priority and category | BL-D11 | 6 | No |
| BL-G4 | Archive one task | BL-D11 | OPEN | The row menu archives. The archive has no search | BL-D11 | 6 | No |
| BL-G5 | Named confirmations and toasts | BL-D11, BL-D15, BL-D18, BL-D21, BL-D32 | OPEN | About 35 messages name no record | - | 5 | No |
| BL-G6 | Import source and target | BL-D19, BL-D31 | OPEN | Subject paste adds courses that were not pasted. Backups list no conflicts | BL-D31 | 6 | No |
| BL-G7 | Goals, timer, attendance and schedule linked | BL-D1, BL-D22, BL-D28 | OPEN | Target links land on another field. The Timer has no link to goals | BL-D22, BL-D28 | 6 | No |
| BL-G8 | Focus patterns, shortcuts, density, undo | BL-D33, BL-D35 | OPEN | Undo of a hidden section can show another one | BL-P8 | 5 | No |
| BL-D1 | Method labels and settings | BL-G7 | OPEN | Phases follow the method. Two Settings rows control nothing | - | 6 | No |
| BL-D2 | Custom timer | - | OPEN | Capture offers up to 1440 minutes that the timer refuses | BL-D10 | 6 | No |
| BL-D3 | Focus flow and stacking | - | OPEN | Stacking and logged subject are right. Starting a second task behaves in three ways | - | 6 | No |
| BL-D4 | Quick break and sound | - | OPEN | A task started during a quick break records nothing | - | 3 | No |
| BL-D5 | Session correction and stopwatch | - | OPEN | Correct and Remove work. Cycles still count a removed session, and there is no restore | BL-INV1 | 6 | No |
| BL-D6 | Task interaction and editing | BL-P8, BL-G1 | OPEN | Only the tick completes. Focus moves to another task's tick | BL-P8 | 5 | No |
| BL-D7 | Filters and defaults | BL-P7 | OPEN | Defaults are not shown, and Collapse finished tasks does nothing | BL-P7 | 4 | No |
| BL-D8 | List navigation and sorting | - | OPEN | Undo out of order loses the position | - | 6 | No |
| BL-D9 | Dependencies and recurrence | BL-INV2 | OPEN | Rollover dates are right. Missed repeats are skipped without a word | BL-INV2 | 4 | No |
| BL-D10 | Quick Capture | BL-G2 | OPEN | "thurs" is refused, "high" stays in the title, a card without an answer gets a generic message | - | 6 | No |
| BL-D11 | Templates and archive | BL-G3, BL-G4, BL-G5 | OPEN | See G3 and G4 | - | 6 | No |
| BL-D12 | Types and search | - | OPEN | A Money task can turn into Study by pressing Tab | - | 6 | No |
| BL-D13 | Exam identity and topics | - | OPEN | A blank topic does nothing. A duplicate is refused | - | 6 | No |
| BL-D14 | Exam plan lifecycle | BL-P6 | OPEN | Deleting an exam can delete the student's own task | - | 4 | No |
| BL-D15 | Ratings, filters, grouping | BL-G5 | OPEN | A hidden filter can hide every exam. Unrated exams push the next one down | - | 6 | No |
| BL-D16 | Marks interface | - | OPEN | A manual grade does not explain its effect. Banked and open marks are hard to find | BL-P2 | 6 | No |
| BL-D17 | Retake classification | BL-P1, BL-P2 | OPEN | Attempts left never show, and a sixth attempt is accepted | BL-P2 | 3 | No |
| BL-D18 | Scenario and subject lifecycle | BL-P3 | OPEN | A plan with 4 retakes says 5 changed grades | BL-P3 | 3 | No |
| BL-D19 | Portal import | BL-G6 | OPEN | Scores above the maximum and duplicates are saved | - | 6 | No |
| BL-D20 | Attendance calculations | - | OPEN | Budgets are right. Search shows another percentage, and duty leave is not explained | - | 6 | No |
| BL-D21 | Attendance workflow | BL-G5 | OPEN | Deleting a course asks nothing. The archive cannot be found by search | - | 6 | No |
| BL-D22 | Attendance timetable and Schedule | BL-G7 | OPEN | Schedule classes join a course by code without asking | - | 6 | No |
| BL-D23 | Overlap and active state | BL-P5, BL-INV8 | OPEN | Totals add overlaps without saying so. 10:00-09:30 saves as 21:30 | RULES Q4 | 4 | No |
| BL-D24 | Copy day and buffer | BL-P4, BL-P5 | OPEN | See P4 and P5 | BL-P4 | 3 | No |
| BL-D25 | Card review and correction | BL-INV3, BL-G1 | OPEN | Undoing a rating also undoes an edit made after it | - | 6 | No |
| BL-D26 | Notes and empty states | BL-G1 | OPEN | The empty state names one filter of several | - | 6 | No |
| BL-D27 | Session and streak definitions | BL-INV1 | OPEN | See INV1 | BL-INV1 | 4 | No |
| BL-D28 | Targets | BL-INV6, BL-G7 | OPEN | One weekly model already. Links and the override text mislead | BL-INV6 | 4 | No |
| BL-D29 | Analytics clarity | BL-INV5 | OPEN | "Distractions today" counts every stored day | - | 6 | No |
| BL-D30 | Export honesty and scope | - | OPEN | Exams after the last date are left out. Messages claim a finished save | - | 6 | No |
| BL-D31 | Import and restore | BL-G6 | OPEN | Replace removes kinds of records that the preview does not list | - | 6 | No |
| BL-D32 | In-app flows | BL-G5 | OPEN | No native dialog can be reached. Delete all in the archive asks nothing | BL-G5 | 5 | No |
| BL-D33 | Accessibility | BL-P8, BL-G8 | OPEN | Large text changes almost nothing. Focus is lost after removals | - | 5 | No |
| BL-D34 | Reminders and related settings | BL-INV4 | OPEN | Class warnings cannot be turned off, alerts arrive twice, break nudges misfire | - | 5 | No |
| BL-D35 | Navigation and discoverability | BL-G8 | OPEN | The Hub search labels are stale, and the Apps menu ignores Escape | - | 5 | No |
