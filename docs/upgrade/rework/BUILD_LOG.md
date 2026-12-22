# Build log

Open points from each builder. The lead clears them during joining.

## F09 Analytics (done, f09.cjs 19/19 alone)

- Compare the same week total in Today, Analytics, Logs and review (A09-1)
- Test redraw after a change on another page (G-7) and old backup import (G-9)
- Run contrast.cjs and the full suite
- Full build at 09:27 threw `moveSubject`, `v7` and `v8 is not defined`. Other files were half built then. Find the cause if it remains
- Rerun surfaces.cjs, which had one Undo toast timeout at 1440 light under load
- Best-hours bars are 17 px wide at 390 px
- Record `Study.logbook.open(prefill)` in contracts.d.ts

## F08 Flashcards (done, f08.cjs 38/38 alone)

- FSRS weights and formulas confirmed against awesome-fsrs and py-fsrs 2.5.0. Memory timing ships. Lapse stability keeps the plan's cap
- Classic keeps today's intervals exactly, so BUG-85 is fixed in Memory timing only
- New students with no cards start on Memory timing
- `loadSettings` merges over memory, so a key removed by undo stays. Fix in the shared layer
- regression.cjs F08 step and review.cjs use old selectors. New ones are `.f08-library`, `.f08-go`, `.st-f08-run`
- F01's due pill calls `v7OpenReviewQueue()` (C-10)
- F12 must keep typed `card ...` lines, which F08 adds by wrapping `renderCommands`
- F11 should link to the review settings on the Flashcards page
- Sync replaces the whole deck store, so offline reviews on two devices can lose one side's dates. Merge by card and latest review
- The review log has no size limit
- Restore docs/upgrade/future/walk before each commit

## F02 Schedule (done, f02.cjs 37/37 alone, with F04, and with F05+F11)

- regression.cjs F02 step uses the old modal. Rewrite it for the inline row, which also fixes the F11 reload step
- Shared faults to fix: list editor saves on the first typed letter, a date cannot override an old undated skip or buffer, "2-3" reads as night
- Test the "Add term dates" link with F11, and the Attend badges with F06
- The calendar file was checked by expanding it, and has not been opened in a calendar app

### Shared fixes made after F02

- Typing in a list editor saves on Enter or on leaving, and a pointer choice saves at once
- Bare hours from 1 to 6 read as afternoon and are marked as assumed
- One date can clear an older weekly buffer choice. An older weekly skip still restores for every week, and its button says so

## F05 Exams (done, f05.cjs 30 checks, alone and with F02, F03, F04, F07, F08)

- regression.cjs, craft-check.cjs, academic.cjs and signatures.cjs use the old exam controls. Update them
- Undo notices cover the main button of a sheet at 1440. Fix in surfaces.css for every sheet
- `Study.capture.read` gives an exam only with `context:'exam'`. F12 needs "cse205 mte 12 jan" to work in general
- Not tested: high contrast, reduced motion, old backups, subject rename and merge, axe at 820
- Two close exams can both count the same free hours. The popover says so
- "Link to Marks" lists components only. Retakes link from Marks

### Shared fixes made after F05

- Sync keeps the later review of each card, whichever device made it (layer.cjs)
- Undo notices sit above the buttons of any open sheet
- A joined build of all ten features opened every page at 1440 dark with no page errors and no key clashes

## F07 Marks (done, f07.cjs 35/35 alone and with F05+F06, marksrules.cjs 69/69)

- regression.cjs, craft-check.cjs, signatures.cjs and academic.cjs use the old marks page. Update them once every builder is done, because solo builds still use them
- `kit.draw` saved half-typed text when a focused field was replaced. Fixed in kit.js, tested in layer.cjs
- Run contrast.cjs on Marks
- User note for REPORT: estimates change on first load (LPU bands, total under 40 is E, 30% rules). The page lists every changed course, and a copy of the old marks is kept

## F10 Logs (done, f10.cjs 28/28 alone and with nine features)

- Undo of a session correction or removal now keeps sessions made later that day. Totals are treated as sums (layer.cjs)
- F04 already counts only today's distractions
- regression, craft-check, review, folds and plots use the old Logs page. Update them at joining
- connect.cjs "subject editor saves a swap" and data.cjs line 63 fail with F11 present. Check them after F11 reports
- Not checked: contrast, reduced motion, `logged 40m CSE205 yesterday 6pm`

## F06 Attendance (done, f06.cjs 34/34 alone and joined)

- Undo now tells extra classes of one course apart (layer.cjs)
- F01 calls `Study.attendance.openCheckIn()`
- Move F06 class matching into `planner.unmarkedClasses`
- academic.cjs and the F06 step of regression.cjs fill the old form
- regression.cjs should write its screenshots outside tracked folders
- Type errors to clear at joining: insights.js and insights.py, setup.js, exams.js 704 (`marksPassFailVerdict`), then finder, records and academiccraft
- Undo from an old notice can be refused after later marks on that course. The header Undo works in order

## F11 Settings (done, f11.cjs 34/34 alone, with F08 and joined)

- Old checks to update: regression, data, usability, signatures, craft-interactions, folds
- Unlink is missing for attendance courses, marks courses and decks, because they link by name
- Settings has no row for the streak minimum, Today tiers, focus method, log checks and learned places. Add rows that open them
- The old settings markup and the desk.js code that arranges it can go
- "walk.cjs" go() allows 2 s for a click, which is short under load
- Not tested: granted notification permission, sync between two devices, Safari, Firefox

## F03 Tasks (done, f03.cjs 39/39 alone, with F04 and with most features)

- Fixed in shell.js. The default theme was stored as dark, so the first saved setting turned Auto off (layer.cjs)
- Old checks to update: tasks, desk, file-open. The edits are in the builder's scratch copies under scratchpad/F03
- Not checked: a pointer drag in the task list
- `StudyUndoOptions` needs `also`. Move the cached `P.tracked` and `P.estimate` from tasklist.js into planner.js

## F04 Focus and timers (done, f04.cjs 61/61 alone and joined)

- Ten features joined have 0 type errors, and f03.cjs passes 39/39 there. A `NaN` points total was seen once while today.js was being edited. Rerun f03.cjs with all twelve
- Remove src/focus.* at cleanup. session.js has its own scene
- The session goal is cleared at Finish and not kept
- Not tried for real: laptop sleep, system notifications, two devices

## State at handover

- All twelve build together. `tools/types.cjs` reports 11 errors on that build, and 0 with F02 to F11. Start with `window.v8Nav` and the `f05-line` element, which the checker now sees as a dialog
- F01 Today: the builder was looking into why a ritual task is passed over when it stopped. `f01.cjs` had failures earlier
- F12 Navigation: the final check results were not reported
- `regression.next.cjs` and `craft-check.next.cjs` are unfinished. No other older check is updated
