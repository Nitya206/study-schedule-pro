# Judgement · pass 3

An independent judge scored the 36 proposals in `rework/proposals/`. The judge wrote none of them.

## Result

| Feature | Winner | Level | Deciding reason |
|---|---|---|---|
| F01 Today | B | Smarter | It lists next actions with a reason and one verb each |
| F02 Schedule | B | Smarter | It is the only proposal that plans the week into free gaps |
| F03 Tasks | B | Smarter | It explains the order, and C costs more on search and bulk work |
| F04 Focus | B | Smarter | One segment list replaces two clocks that can disagree |
| F05 Exams | B | Smarter | It compares work left with free time and repairs the plan |
| F06 Attendance | B | Smarter | It answers "can I skip Monday" before Monday |
| F07 Marks | B | Smarter | It answers pass, aim and projection in one plan |
| F08 Flashcards | B | Smarter | Timing depends on the rating and the exam date |
| F09 Analytics | B | Smarter | It turns a gap into blocks the student can accept |
| F10 Logs | B | Smarter | It finds missing sessions, which the student cannot recall unaided |
| F11 Settings | B | Smarter | It drafts a term from one paste and adds restore points |
| F12 Navigation | B | Smarter | One input finds, runs and captures from any screen |

- B wins every feature. Each C fails at least one criterion on its own page, and the tables name the failure.
- No Easier proposal wins, so no level exception is needed.
- Every B builds on its A. The grafts name the A steps that B leaves implicit.

## How to read the scores

| Mark | Meaning |
|---|---|
| P | The proposal passes |
| P* | The proposal passes once the listed required changes are made |
| F | The proposal fails |

- Criteria are 1 Job and expectations, 2 Effort, 3 New and returning users, 4 Smart behaviour, 5 Shared connections, 6 Identity and design.
- "A3" cites step 3 of Proposal A in that feature's file. Other citations name the section.

## Step count check

Most "Now" counts match `FRICTION.md`. These counts are wrong, incomplete or not comparable.

| Feature | Claim | Finding |
|---|---|---|
| F01, F11 | Editing the goal takes 2 clicks in F01 and 1 click with 2 keys in F11 | The same popover has two counts. Use 1 click, 2 keys |
| F02 B | Monday takes 2 clicks, 67 keys | This assumes registered subjects, short codes and a repeated type. It holds for a returning user only |
| F02 C | Skip and restore takes 3 clicks | This is worse than 2 today |
| F03 B | T1 takes 1 click, 53 keys | Clicks fall from 10, but keys rise from 39 |
| F03 C | T8 takes 4 clicks | This is worse than 2 clicks and 6 keys today |
| F04 all | T1 falls from 6 to 2 | "Now" starts on the Timer tab and "Proposed" starts on Today. The saving is real but smaller than it looks |
| F04 C | T6b takes 3 clicks | This is worse than 1 today |
| F05 A, B | Delete and restore takes 3 clicks | This is worse than 2 today, although the native dialog goes |
| F05 B | T1 takes 1 click, 23 keys | Clicks fall from 4, but keys rise from 8 |
| F05 B | T6 takes 0 clicks | Date stays the default sort, so the attention sort costs 1 click the first time |
| F06 B, C | Planning two days off takes 4 clicks | The reason is listed as mental work and not counted. Expect 5 in B |
| F06 C | T3 takes 5 clicks | This is worse than 4 today on the most frequent task |
| F07 A, C | T1 takes about 175 keys | Clicks fall from 33, but keys rise from 163 |
| F07 B | T1 takes 3 clicks, 0 keys from the registry | Theory + practical weights start blank, so the typing is missing. A states it |
| F07 B | T1 takes 2 clicks, 1 key by paste | SF-6 asks for unknown credits, and those answers are missing |
| F07 B | T5 and T6 match A | At 390 the ledger is collapsed, so each costs 1 more click |
| F09 A, B | The report takes 3 clicks | This is worse than 1 today, in exchange for a choice of format |
| F09 C | Best hours takes 3 clicks | This is worse than 2 clicks and a scroll today |
| F10 B | A flagged duration takes 2 clicks | The student must still enter the right length unless the app suggests one. Use 3 clicks, 2 keys |
| F10 C | The weekly review takes 6 clicks | This is worse than 4 clicks and a scroll today |

The F12 C counts for T02, T03 and T04 were rebuilt key by key and are right.

---

## F01 Today

**Winner** B · Smarter

| # | A Easier | B Smarter | C Reinvented |
|---|---|---|---|
| 1 | P. It shows all reasons and daily records (A1, A5) | P. It answers with actions beyond subjects (B1) | P. The suggestion sits in the current gap (C3) |
| 2 | P. A task completes in 1 click (A counts) | P. A listed subject starts in 1 click (B counts) | P. A task completes in 1 click, but another subject still takes 3 (C counts) |
| 3 | P. The hero stays familiar (A Look) | P. Each row has one verb (B6) | F. A new user gets List first because the line is empty (C Risks) |
| 4 | P. "Back to suggestion" clears a pick (A User control) | P*. Tiers are fixed, listed and switchable (B2, B User control) | P. Placements are previewed and undoable (C User control) |
| 5 | P. It reads C-3, C-8 and C-19 (A Connections) | P. It adds C-5, C-6 and C-15 (B Connections) | F. It repeats the F02 day view (C Risks) |
| 6 | P. The hero becomes the dial (A Look) | P. Connected marks join hero and queue (B Look) | P. It uses planned and measured fills (C Look) |

**Grafts**

- A3 joins B. Start runs on Today, and the hero becomes a countdown with Pause, End and Open timer.
- A4 joins B. The hero names the scheduled subject when a pick differs from it, with Use.

**Required changes**

1. Add one facts line for the next exam with marks needed and for attendance risk. No B tier shows attendance risk, and C-10 requires it.
2. Show "3 more overdue" when the two-row cap hides items.
3. Class check-in rows open the F06 "Confirm day" control. Today keeps no attendance record of its own.
4. Keep the "never changes under focus" rule for the whole queue as well as the hero.
5. Show a first-run row that starts a session without subjects. `IDENTITY.md` requires study without setup.

**Small fixes**

| Decision | IDs |
|---|---|
| Accepted | F01-S2, F01-S3, F01-S5 |
| Accepted with a change | F01-S1 stores its minimum beside the single F09 streak function. F01-S4 opens the F11 setup card inline |

**Rejected ideas**

| Idea | Reason |
|---|---|
| C day line | F02 owns the day view |
| A expanding cards | Queue rows and the facts line cover them |

---

## F02 Schedule

**Winner** B · Smarter

| # | A Easier | B Smarter | C Reinvented |
|---|---|---|---|
| 1 | F. The student fills gaps by hand, so EC-7 stays open (A8) | P. It closes EC-7 and ES-3 (B Expectations) | F. Placement is manual, so EC-7 stays open (C Expectations) |
| 2 | P. Monday falls to 4 clicks, 46 keys (A counts) | P. Followed marks need no click with a session (B counts) | F. Skip and restore rises to 3 clicks (C counts) |
| 3 | P. The agenda is the editor (A5) | P*. "Add with fields" serves a new user (B Capabilities) | F. The scope switch is a mode, and it invites mistakes (C Risks) |
| 4 | P. Scope is offered in the toast (A6) | P. No block exists before acceptance (B8) | P. Clashes show before release (C4) |
| 5 | P. Attendance reads blocks (A Data) | P. It adds C-5 and C-6 (B Connections) | P. It uses C-7 and C-17 (C Connections) |
| 6 | P. It uses hatched and solid time (A Look) | P. Proposals use a dashed rim and a label (B Look) | P. Blocks keep a subject edge and label (C Look) |

**Grafts**

- A1 to A7 and A9 become the base editor under B. The inline row is the default way in, and the typed line sits beside it.
- The A data model, ICS rules and attendance rules apply in full.
- C5 joins the Hours view at 820 and wider for mouse input. Dragging moves or resizes a block, and it writes the same dated change as the popover.

**Required changes**

1. Move `slotNo` out of the make-up range. F02 starts it at 500000, but C-3 reserves 100000 and above for make-ups. Use the F06 range of 10000 to 99999.
2. Keep "This date" as the default scope for a drag, and offer "Every Monday" in the toast. Do not add the C scope switch.
3. Flag an unresolved subject chip and block Enter until the student confirms or picks one.
4. Leave shifts, skips and one-off blocks in the dated store. `saveScheduleState` rebuilds its object from fixed fields, so extra top-level fields are lost.
5. Switch every legacy reader to `schedule.on(date)` in one change, and test Today, Timer, notifications, ICS and attendance together.

**Small fixes**

| Decision | IDs |
|---|---|
| Accepted | SF-2 to SF-8, SF-10 to SF-15 |
| Accepted with a change | SF-1 applies to the Hours view that replaces Planner. SF-9 clears schedule changes only once C-2 dates the weeks |

**Rejected ideas**

| Idea | Reason |
|---|---|
| C tray and board | It leaves planning to the student and adds three input paths |
| C hold-to-drag on phones | It competes with scrolling, as C Risks says |

---

## F03 Tasks

**Winner** B · Smarter

| # | A Easier | B Smarter | C Reinvented |
|---|---|---|---|
| 1 | F. ES-5 and EC-10 are musts and stay open (A Expectations) | P. It closes ES-1, ES-5 and ES-20 (B Expectations) | F. Nothing is scored, so ES-5 stays open (C Expectations) |
| 2 | P. Editing falls from 11 clicks to 5 (A counts) | P. Adding falls from 10 clicks to 1 (B counts) | F. T8 rises to 4 clicks, and bulk work needs List first (C counts) |
| 3 | P. Each value edits in place (A3) | P. Three groups explain themselves (B4) | F. Due day and do day can confuse (C Risks) |
| 4 | P. Defaults are labelled (A2) | P*. Order changes only on open or request (B Ranking) | P. Suggested days stay dashed (C User control) |
| 5 | P. It uses C-5, C-6 and C-14 (A Connections) | P. It adds C-8 and C-16 (B Connections) | F. It overlaps the F02 week view (C Risks) |
| 6 | P. Rows follow Tide Glass (A Look) | P. The first task is a raised card (B Look) | P. Cards use hatched time (C Look) |

**Grafts**

- The A row editor, filter bar, bulk edit and reorder paths are already part of B.
- C8 joins the B overdue banner. Drop archives the task with undo. J-7 needs Move, Drop and Keep.

**Required changes**

1. The points table orders tasks inside the F01 tiers. Tasks and Today must never name different top tasks.
2. "Fit today" calls the shared planner, with today as its range.
3. Use one default length for a task without an estimate. F03 says 30 min and F02 says 45 min.
4. Show the ranking weights under "Why this order", and keep Reset beside them.
5. Rename `task_prefs_v1` to `study_task_prefs_v1` to match the other new keys.
6. Show a one-time hint that a row tap now opens the task.

**Small fixes**

| Decision | IDs |
|---|---|
| Accepted | SF-1 to SF-6, SF-8 to SF-16 |
| Accepted with a change | SF-7 moves into the shared layer, because every feature that writes `todosState_v4` needs field-level undo |

SF-6 writes `budget_v1`, a sibling app key. Restore only the row that the tick added.

**Rejected ideas**

| Idea | Reason |
|---|---|
| C day columns and `doDate` | A second date adds upkeep, and dated blocks already hold the plan |
| C capacity line | The planner reports what does not fit |

---

## F04 Timer and Focus

**Winner** B · Smarter

| # | A Easier | B Smarter | C Reinvented |
|---|---|---|---|
| 1 | P. It closes EC-17 to EC-20 (A Expectations) | P. It adds ES-16 and ES-22 (B Expectations) | P. It plans a whole sitting (C1) |
| 2 | P. Start takes 2 clicks when prefilled (A counts) | P. A task starts in 1 click (B counts) | F. T6b rises from 1 to 3, and a wrong draft saves nothing (C counts, C Risks) |
| 3 | P. One strip starts a session (A1) | P. The same strip states its reason (B1) | F. The student reads a plan before starting (C counts) |
| 4 | F. Two engines can drift (A Risks) | P. Time derives from one segment list (B4, B5) | P. Drafted blocks show Auto and a reason (C User control) |
| 5 | P. It writes ledger rows (A Data) | P*. It needs three more ledger fields (B Data) | F. It overlaps the F02 schedule and the F10 sessions (C Risks) |
| 6 | P. The lake and dial stay (A Look) | P. The dial rim draws study and breaks (B Look) | P. It uses connected marks (C Look) |

**Grafts**

- A4 to A6 belong to B. They cover changing subject in Focus, the rating strip and one Finish.
- No part of C is grafted.

**Required changes**

1. Replace the B1 order with the shared `recommend()` after the origin control. B1 puts a due task above the recommendation, so it could disagree with Today.
2. Offer "Don't count this" at Finish for Open-ended sessions. The stopwatch counts nothing today, and the replacement would log its time.
3. Limit the `D` key to the Focus overlay. `D` opens Today elsewhere.
4. Add `plannedSec`, `segments[]` and `groupId` to L-6 before this feature starts.
5. Run a parity test on Start, Pause, Switch, Finish, reload and midnight against the legacy projections.
6. Keep process time as study time, as today.

**Small fixes**

| Decision | IDs |
|---|---|
| Accepted | S-2, S-3, S-4, S-6 to S-14, S-16 |
| Absorbed by B | S-1, S-5, S-15 |

S-14 must say that a closed app cannot alert, as proposed.

**Rejected ideas**

| Idea | Reason |
|---|---|
| C session track | It is a third editor for dated blocks |
| C automatic run through several study blocks | Starting each study block stays the student's action |

---

## F05 Exams

**Winner** B · Smarter

| # | A Easier | B Smarter | C Reinvented |
|---|---|---|---|
| 1 | F. EC-25 is a must and closes only in part (A Expectations) | P. It closes EC-25 (B Expectations) | F. EC-25 closes only in part (C Expectations) |
| 2 | P. Topics paste in one step (A counts) | P*. Six exams fall from 24 clicks to 3 (B counts) | P. Topics carry over (C counts) |
| 3 | P. The row is the workspace (A intro) | P. A label states work and free time (B5) | F. The page opens on a runway, and the list moves to a tab (C Capabilities) |
| 4 | P. Facts carry no score (A5) | P*. Repairs show before and after (B10) | P. States have stated rules (C6) |
| 5 | P. It uses C-4 to C-8 (A Connections) | P. It adds C-13 and C-22 (B Connections) | F. Topic names live in two stores, against one live record (C Risks) |
| 6 | P. Expansion uses `--settle` (A Look) | P. It pairs a text pill with two bars (B Look) | P. The runway uses connected marks (C Look) |

**Grafts**

- A1 to A4 and A10 are the base of B. They cover list position, component chips, in-place edits, topic rows and result entry.
- C1 joins as an offer. A new ETE offers to copy the MTE topics, and each copy gets its own id.
- C5 joins as one question after a topic session. Not yet, Partly and Yes set Low, Medium and High confidence, with undo. The question sets no future date.

**Required changes**

1. Read free time from the shared planner. F05 keeps no study window of its own.
2. Show the readiness label in every sort, so the Date sort still answers T6 without a click.
3. Store Auto blocks in the F02 dated store. F05 names a `dates` field on the block, and F02 does not.
4. Ask before treating a legacy plan task as unedited when its offset does not match, as A Data says.
5. Take the marks need from the F07 `need()` function. The A example of 11/50 was recomputed and is right.

**Small fixes**

| Decision | IDs |
|---|---|
| Accepted | SF-1 to SF-7, SF-9 to SF-13 |
| Absorbed by B | SF-8, because the planner spreads short-notice work |

**Rejected ideas**

| Idea | Reason |
|---|---|
| C `study_topics_v1` | It duplicates `exams_v1[].topics[]`, which sync and older code read |
| C recall dates of 1, 3 and 7 days | They form a second review scheduler beside F08 |
| C runway as the opening view | It hides the list that most tasks start from |

---

## F06 Attendance

**Winner** B · Smarter

| # | A Easier | B Smarter | C Reinvented |
|---|---|---|---|
| 1 | F. EC-30 needs a date range, and A offers only a stepper (A6) | P. It plans dates and closes ES-13 (B2, B Expectations) | P. It plans on the map and closes ES-13 (C4) |
| 2 | P. Marking falls to 3 clicks (A counts) | P. A planned day takes 1 click (B counts) | F. Marking rises to 5 clicks (C counts) |
| 3 | P. Rows show one budget (A3) | P. The budget reads without a click (B counts) | F. The map takes more learning (C Risks) |
| 4 | P. It saves nothing from a what-if (A6) | P*. An untapped day stays unmarked (B7) | P. Reconciliation never edits a mark (C User control) |
| 5 | P. Classes come from F02 (A1) | P. It marks "Attend" on needed blocks (B Connections) | P. It matches A (C Connections) |
| 6 | P. It uses a bar with a goal tick (A Look) | P. Solid and hatched marks carry words (B Look) | P. Marks carry letters (C Look) |

**Grafts**

- A1 to A5, A7 and A8 are the base of B.
- C6 and C7 join the portal sync preview. The app keeps each sync as a dated record and lists unmarked classes that could explain a gap. The student decides.

**Required changes**

1. Keep prefilled classes hatched until "Confirm day". C-3 forbids marking attendance without the student.
2. Leave derived upcoming classes out of `currentTotal`. `push-client.js` divides by it.
3. Compute the budget with whole-number percentages, or a tolerance. A binary fraction can lose one class in `floor`.
4. Read "Class is on" from one store, and support "this Saturday follows Monday". B Risks names the need, and no proposal supplies it.
5. Store "Not tracked" once. F02 and F06 both define it.
6. Keep `units` at 1 with the label "Not confirmed" until the user answers.

The shared budget rule and the 14/20 recovery example were checked and are right.

**Small fixes**

| Decision | IDs |
|---|---|
| Accepted | S-1, S-2, S-4 to S-13 |
| Accepted with a change | S-3 needs a test on Hub and push output. S-14 shares one conversion table with F07 |

**Rejected ideas**

| Idea | Reason |
|---|---|
| C term map as the main view | It slows daily check-in |
| C opening balance and derived totals | A wrong balance shifts every total, as C Risks says |

---

## F07 Marks

**Winner** B · Smarter

| # | A Easier | B Smarter | C Reinvented |
|---|---|---|---|
| 1 | P. The need shows without a click (A6) | P. It answers need, aim and projection (B1, B2) | P. Notches show need and range (C2, C5) |
| 2 | P. Setup falls from 33 clicks to 4 (A counts) | P*. Projection needs no click once a goal is set (B counts) | P. The range needs no click (C counts) |
| 3 | P. The ledger has one mode (A1) | P*. The plan has one line per course (B2) | F. The handle has no meaning while several papers are pending (C2, C3) |
| 4 | P. Chips open the sum and rule (A User control) | P. Pins, Reset and Plan off stay visible (B User control) | F. Track position and raw score differ (C Risks) |
| 5 | P. It uses C-1, C-4, C-9 and C-18 (A Connections) | P. "To confirm" gathers the same links (B4) | P. The exam card shows the track (C Connections) |
| 6 | P. Rows sit on the ledger panel (A Look) | P. An orbital dial holds the goal (B Look) | P. The track extends connected marks (C Look) |

C3 says the student "drags the open end", and C2 notches count one "next end paper". In mid-term a course can still lack a CA, the MTE and the ETE. C names no rule for which paper a drag fills. A wrong reading there breaks the first quality, Trustworthy.

**Grafts**

- A1 to A6 and A8 form the ledger under the plan. The per-grade need chips give "ETE for an A" without a click.
- C5 joins the plan header. It shows TGPA so far and the lowest and highest TGPA still possible.
- C6 joins saved plans. They recompute when marks change.

**Required changes**

1. Open without a goal. The plan then shows each course's pass need and offers a goal field.
2. State the tie rule in `planTargets`. Credits ÷ difficulty ties go to the course that is furthest behind, as the current code does. Without it, test 54 has a second valid answer of O, A and D.
3. Show migrated `chancesUsed` for review before it can produce F. The current field counts reappear and improvement attempts together, but the F step must count reappears only.
4. Keep the planner's improvement options, which name the retake grade that reaches a target. B does not list them.
5. Count blank theory + practical weights and unknown credits as setup steps, and ask for them in the preview.
6. Keep "aim" as the label. A plan never reads as a prediction.
7. Ask the user about MTE weight on a practical retake. The engine stops spreading MTE into the practical paper, which changes current behaviour. Label it "Not confirmed" until then.
8. Keep Accept unticked for any row that would replace an entered score (B6).

**LPU rule check**

| Rule in `CLAUDE.md` | Engine | Verdict |
|---|---|---|
| Total ≥ 40 for every type | `total-40` check | Matches |
| ETE ≥ 30% or ETE + MTE ≥ 30% | `theory-30`, easier route | Matches |
| Practical ≥ 30%, MTE excluded | `practical-30` | Matches |
| Target is the rule that needs more | `max(byTotal, by30, 0)` | Matches |
| Grade bands and points | Default cutoff table | Matches |
| Fail gives E, F and G carry 0 | Grade steps and E to F to G | Matches |
| Manual grade overrides and is labelled | Actual and estimated table | Matches |
| CGPA is credit weighted | TGPA and CGPA section | Matches |
| Retake replaces MTE + ETE, better attempt counts | Attempts 1 to 8 | Matches |
| Raw or weightage method | `combinedMethod` setting, weightage first | Labelled setting |
| GPA rounding, band edges, attempt count, 30% on retakes | Four settings | Defaults match current behaviour |
| Practical retakes | Note only | Changes current behaviour, see change 7 |

**Worked cases**

The judge recomputed tests 1 to 22, 24 to 41, 43 to 48 and 54 from `CLAUDE.md`, without using the F07 prototype. A separate script ran all of them and searched mark by mark for the need cases. The table shows eleven worked by hand. No case is wrong.

| Test | Hand calculation | Result |
|---|---|---|
| 9 | Total is 5 + 22 + 16 + 3 = 46. ETE is 6%. Combined is 19 ÷ 70 = 27.14% | E, right |
| 12 | Raw combined is (20 + 14) ÷ 120 = 28.33%, and ETE is 20% | E, right |
| 19 | Total is 52. Theory combined is 5 ÷ 50 = 10% | E, right |
| 24 | Fixed marks are 43. ETE alone needs 15. Combined needs 21 − 16 = 5 | 5/50, right |
| 26 | Fixed marks are 16, so the total needs 24. The 30% rule needs 15 | 24/50, right |
| 28 | Weightage needs 21 − 14 = 7 of 50, or 14/100. Raw needs 36 − 14 = 22 | 14 and 22, right |
| 31 | Combined needs 15 − 10 = 5. The total is already 40.5 with 7.5 assumed | 5/35, right |
| 38 | B+ needs 61 − 25 = 36 of 70, which is 51.43% | 52/100, right |
| 44 | First sitting is 46 with 16% combined. Retake is 23 + 20 + 15 = 58 | E, then B, right |
| 45 | CGPA is (72 + 120) ÷ 30 = 6.40. The mean of TGPAs is 6.60 | Right |
| 54 | Points are 36 + 36 + 8 = 80 | Right under the current tie rule |

Test 23 follows from its weights. Test 42 follows from the override rule. Tests 49 to 53 follow from the cutoff migration table. The judge read these five groups against the rules and did not run them.

**Small fixes**

| Decision | IDs |
|---|---|
| Accepted | SF-1 to SF-14 |

SF-3 depends on the in-place undo in L-4.

**Rejected ideas**

| Idea | Reason |
|---|---|
| C draggable track | It is undefined while several papers are pending |
| C two handles for theory + practical | Each handle depends on an assumption about the other |

---

## F08 Flashcards

**Winner** B · Smarter

| # | A Easier | B Smarter | C Reinvented |
|---|---|---|---|
| 1 | P. It closes EC-40 and EV-3 (A Expectations) | P. It adds EC-41, ES-9 and the new-card cap (B Expectations) | P. It closes EC-44 for topics (C Expectations) |
| 2 | P. Ten cards take 1 click (A counts) | P. Exam preparation takes 1 click (B counts) | P. Topic links cost nothing extra (C counts) |
| 3 | P. The composer sits on the page (A1) | P. Entry matches A (B intro) | P. The sheet reads like a document (C1) |
| 4 | P. Order can be turned off (A7) | P*. Each card shows why it moved (B5, B6) | P. Off-date practice leaves dates alone (C intro to counts) |
| 5 | P. It uses C-6 and C-15 (A Connections) | P. It adds C-8 (B Connections) | F. Headings come from exam topics, which repeat for each exam (C1) |
| 6 | P. The composer is one raised panel (A Look) | P. The forecast uses connected marks (B Look) | P. The dial shows time left (C Look) |

Topics belong to an exam in `exams_v1[].topics[]`. "Unit 1" in the MTE and the ETE would make two headings, and a row sits under only one. C needs the F05 C topic store, which lost.

**Grafts**

- A1 to A10 are the base of B.
- C6 joins the run. The student can pick 5, 10 or 20 minutes, and "All due" stays the default so the choice adds no step.

**Required changes**

1. Offer Memory timing once to a student with existing cards. Classic timing stays until acceptance. B converts each card at its first rating without asking.
2. Spread exam-fitted reviews over the days before the exam, within the daily minutes. B5 moves each one to the last day, which could stack a whole deck there.
3. Preview the first exam fit with a count, then apply it with one undo.
4. Run the FSRS formulas against published test vectors before release.
5. Show on each rating button the date it will set.

First intervals of 1, 4 and 14 days match the FSRS-4.5 default weights at 90% recall. The judge checked these from memory, so change 4 still stands.

**Small fixes**

| Decision | IDs |
|---|---|
| Accepted | S1 to S4, S6 to S8 |
| Accepted with a change | S5 applies only on the Flashcards page. `R` already opens the last Review section elsewhere |

**Rejected ideas**

| Idea | Reason |
|---|---|
| C recall sheet | It depends on one topic list per subject |
| C rating rows in place | Nearby rows can reveal answers, as C7 says |

---

## F09 Analytics

**Winner** B · Smarter

| # | A Easier | B Smarter | C Reinvented |
|---|---|---|---|
| 1 | F. ES-15 is a must, and the student still plans the catch-up (A Risks) | P. It drafts the catch-up from free time (B2) | F. It offers no catch-up plan (C Expectations) |
| 2 | P. The answer needs no scroll (A counts) | P. Accepting a plan takes 1 click (B counts) | F. Best hours rises to 3 clicks (C counts) |
| 3 | P. One sentence opens the page (A1) | P*. It needs the A opening (B1) | F. Unasked questions may go unseen (C Risks) |
| 4 | P. The gap opens its formula (A User control) | P*. Nothing is placed before acceptance (B User control) | P. The student sets range and subject (C User control) |
| 5 | P. It uses the ledger (A Connections) | P. It adds C-7, C-16 and C-17 (B Connections) | P. Bars open sessions (C4) |
| 6 | P. Fills match the design rules (A Look) | P. Proposed blocks are hatched (B Look) | F. Side-by-side reading is lost (C Risks) |

**Grafts**

- A1 to A5 form the page. They cover the opening sentence, worst-first rows, chart sentences and the export popover.
- C4 joins the charts. Tapping a bar or hour filters the sessions behind it, as C-11 requires.

**Required changes**

1. The catch-up plan calls the shared planner with a subject filter. F09 keeps no planner of its own.
2. A lower target for one week goes through the single target owner in F11.
3. Read `restDays` from F11 when sharing out the week. A stored `0` in `dailyGoalByDay` reads as missing.
4. Keep the old CSV download as the first item in the export popover.
5. Show the plan only when a gap is at least 30 minutes, which matches the Behind rule.

**Small fixes**

| Decision | IDs |
|---|---|
| Accepted | S9-1 to S9-5, S9-7 to S9-10 |
| Accepted with a change | S9-6 uses the same log sheet as F10 |

**Rejected ideas**

| Idea | Reason |
|---|---|
| C question view | It hides charts that students compare today |
| C pins | Collapsible groups in A cover the need |

---

## F10 Logs

**Winner** B · Smarter

| # | A Easier | B Smarter | C Reinvented |
|---|---|---|---|
| 1 | P. Sessions become correctable (A1) | P. It also finds gaps and drafts the review (B1, B5) | P. A journal joins sessions and notes (C1, C2) |
| 2 | P. The review needs no scroll (A counts) | P. A missed block takes 1 click (B counts) | F. The review rises to 6 clicks (C counts) |
| 3 | P. The timeline stays (A1) | P. The check list disappears when empty (B Look) | F. The layout is new to current users, and untimed notes lack a place (C Risks) |
| 4 | P. Overlaps warn and still save (A User control) | P*. Nothing is logged without a tap (B User control) | P. Closed weeks never change (C6) |
| 5 | P. It uses C-2, C-20 and C-21 (A Connections) | P. It adds C-7 and C-13 (B Connections) | P. It adds C-23 (C Connections) |
| 6 | P. Rows expand in place (A Look) | P. It is one quiet panel (B Look) | P. Marks run down the axis (C Look) |

**Grafts**

- A1 to A5 are the base of B.
- C6 joins saved reviews as one line, such as "18.5h when closed, 19.2h now". C-21 forbids rewriting the saved facts.
- C4 joins notes. A note started on a session links to that session.

**Required changes**

1. "Log it" shows the planned start and length and lets the student edit both before saving.
2. "Didn't study" writes the F02 block outcome, so the plan and the record agree.
3. Weeks change by date. No "Close week" step is added.
4. Target changes in the draft review come from the F11 rules. F10 displays them and does not compute its own.
5. Add a field to the ledger row for "Confirmed from plan", so an export can separate it from timed study.

**Small fixes**

| Decision | IDs |
|---|---|
| Accepted | S10-1, S10-3, S10-5 to S10-9 |
| Accepted with a change | S10-2 needs a ruling against L-6, listed under conflicts. S10-4 uses the shared parser |

**Rejected ideas**

| Idea | Reason |
|---|---|
| C day page with a time axis | It is another day view beside F02 |
| C edge drag on sessions | Typed correction is exact and works on phones |

---

## F11 Settings and first run

**Winner** B · Smarter

| # | A Easier | B Smarter | C Reinvented |
|---|---|---|---|
| 1 | F. EC-58 is a must and lacks restore points (A Expectations) | P. It closes EC-58 and EC-59 (B Expectations) | P. It closes EC-58 and adds a timeline (C10, C11) |
| 2 | P. Paste takes 2 clicks (A counts) | P. Targets fill from credits (B counts) | P. Paste takes 1 click (C counts) |
| 3 | P. The layout stays (A intro) | P*. One box starts the term (B1) | F. Returning students must relearn locations (C Risks) |
| 4 | P. The reminder can be turned off (A User control) | P*. Each value shows its source, and pins hold (B4, B User control) | P. Undo asks when a field changed again (C10) |
| 5 | P. It uses the registry (A Connections) | P. It adds C-4 and C-17 (B Connections) | F. Setup through use can leave the term empty, which weakens C-3 and C-22 (C Risks) |
| 6 | P. Rows sit in the current panel (A Look) | P. Suggested values are hatched and worded (B Look) | P. Tiles pair colour and code (C Look) |

**Grafts**

- A1 "Skip" and A5 to A13 are the base of B.
- C2 joins every picker. An unknown subject offers "Create CSE205", which matches L-5.
- C5 joins as the subject page that C-1 requires. Any subject chip opens it.
- C12 joins the Term group. "Start new term" archives chosen subjects and keeps earlier terms readable.

**Required changes**

1. Keep existing targets and daily goals untouched until the student accepts a change. B already starts them as `student` and pinned.
2. Label the 1.5 hours per credit "App starting value, not an LPU rule".
3. Warn before a daily goal change that affects the Hub study gate or the streak.
4. Keep the A question for `CSE205 6`, because B1 also accepts marks pages and mixed lists.
5. Say that restore points live on this device only.
6. Run one restore-point test with IndexedDB blocked, where the app must download a file first.

**Small fixes**

| Decision | IDs |
|---|---|
| Accepted | S1 to S16 |

- S11 is part of L-1 and lands before any new key.
- S16 waits for L-3.
- S6 lists daily goals as their own tick box, because the Hub reads them.

**Rejected ideas**

| Idea | Reason |
|---|---|
| C Tune popovers in place of settings groups | Four features would need to agree on one control, and locations would move |
| C 200-entry timeline | Restore points, shared undo and the rule log cover recovery |
| C day drag for holidays | Date fields do the job on every device |

---

## F12 Global navigation

**Winner** B · Smarter

| # | A Easier | B Smarter | C Reinvented |
|---|---|---|---|
| 1 | P. It finds records and shows chips (A2, A4) | P. It works from any screen and takes arguments (B1, B7) | F. EC-10 needs sentence capture, and C supports it only through step 8 (C Expectations) |
| 2 | P. Capture keys fall slightly (A counts) | P. The same keys work anywhere (B counts) | P. A log falls to 10 keys (C counts) |
| 3 | F. The student chooses between two inputs (A Risks) | P. Each row names its action (B5) | P. No grammar is needed (C1) |
| 4 | P. Chips can be removed (shared parts) | P*. Fixed rules pick the first row (B3) | P. Slots stay editable (C User control) |
| 5 | P. It uses C-12 (A Connections) | P. It adds C-3 and C-8 (B Connections) | P. It uses the L-11 `actions` field (C Data) |
| 6 | P. Capture stays on Today (A4) | P. The Today field stays (B Capabilities) | F. `IDENTITY.md` preserves fast text capture, and C makes it a fallback (C8) |

**Grafts**

- C3 joins record rows. An Actions key or button on a highlighted record lists its actions with letters.
- C7 joins as a More button that opens the same list on any task, exam, subject or card.
- A5 joins the reading rows. Bare `mth` offers Start, Add task and Open, and `mth 30` still starts.

**Required changes**

1. Never let learning change the first highlighted row. It reorders only the rows below.
2. A bare subject never starts a timer unless the highlighted row says Start.
3. Commands that change attendance, such as `absent phy`, show the class and date before Enter.
4. Give `log`, `card` and `todo` titles an "Add as task" row, which B4 already supplies.
5. Hub search stays unedited, and the app labels its own field "Search study".

**Small fixes**

| Decision | IDs |
|---|---|
| Accepted | F12-S1 to F12-S4, F12-S6, F12-S7, F12-S9 to F12-S12 |
| Accepted with a change | F12-S5 keeps the start but must discard a cancelled session fully. F12-S8 needs the shared key map |

**Rejected ideas**

| Idea | Reason |
|---|---|
| C thing-first flow as the only path | It demotes text capture |
| A two inputs | One field covers both jobs |

---

## Capability and data check

| Check | Result |
|---|---|
| Existing capabilities | None is lost once the F04 "Don't count this" and F07 improvement options are added |
| Fine time shifts in F02 | The ±5 buttons go, and exact time editing replaces them |
| Saved shapes | All winners add fields or keys. No legacy key is removed |
| External readers | `todayStats`, `dailyGoalByDay`, `exams_v1`, `currentTotal` and card `due` keep their meaning |
| New keys | Each needs an L-1 validator, an L-3 refresh and a line in `IDENTITY.md` |

New local keys from the winners

- `study_today_v1`, `study_recent_v1`
- `study_schedule_dates_v1`, `study_term_v1`
- `study_task_prefs_v1`, `study_focus_prefs_v1`, `study_live_session_v1`
- `study_reviews_v1`
- `study_week_targets_v1`, `study_week_reviews_v1`, `study_log_checks_v1`
- `study_sessions_v1` and `study_links_v1` from the shared layer

## Conflicts for the system pass

| # | Conflict | Features | Suggested ruling |
|---|---|---|---|
| 1 | Four planners place blocks: F02 "Plan my week", F03 "Fit today", F05 plan and repair, F09 catch-up | F02, F03, F05, F09 | Build one planner service in F02. The others pass a filter and a range |
| 2 | Planner settings differ. The window is 06:00–23:00 in F02 and 8:00–22:00 in F03. Default task length is 45 or 30 min. Daily caps are separate | F02, F03, F05, F09 | Keep one settings group. Use 45 min as the labelled default, and let the user pick the window |
| 3 | Placement order differs. F02 uses due date, F03 uses points and F05 puts low confidence first | F02, F03, F05 | Order by the F01 tiers, then by each feature's rule inside its own items |
| 4 | Three orders decide what comes next. F01 uses tiers, F03 uses points and F04 has its own list | F01, F03, F04 | `recommend()` owns the order. F03 points sort tasks inside a tier |
| 5 | "Not now" in F01 and "Not this" in F04 store separate dismissals | F01, F04 | Share `study_today_v1` |
| 6 | One-off blocks live in the F02 dated store, but CONNECTIONS and F05 describe a `dates` field on the block | F02, F05, C-7 | Use the dated store, and correct CONNECTIONS |
| 7 | "Class is on" is stored in F02 `held` and in F11 `overrides` | F02, F06, F11 | Keep it in `study_term_v1`, and add "follows Monday" there |
| 8 | Attendance slot numbers start at 500000 in F02 and use 10000–99999 in F06 | F02, F06 | Use the F06 range, and assign it once |
| 9 | "Not tracked" and class type are stored in both features | F02, F06 | F02 owns type. F06 owns tracking and `units` |
| 10 | Four typed lines parse subjects, dates and times. F12 needs `!high`, and F03 reads bare `high` | F02, F03, F05, F10, F12 | Build one parser with a context hint. Use `!high`, and offer a chip for the bare word |
| 11 | Repeat has two shapes, `recurring` in F12 and `repeat {days, until}` in F03 | F03, F12 | Write both, with `repeat` as the source |
| 12 | Three places change targets. F09 lowers one week, F10 drafts three changes and F11 suggests two rules | F09, F10, F11 | F11 owns targets and rules. F09 and F10 call it |
| 13 | A running timer rewrites `todosState_v4`, so key-level undo refuses for tasks, sessions and subjects | All, L-4 | Add field-level undo to L-4 first |
| 14 | The ledger row lacks `plannedSec`, `segments[]`, `groupId` and a "from plan" mark | F04, F08, F10, L-6 | Extend L-6 once before any feature wave |
| 15 | S10-2 stops the 14-day prune, but L-6 says a capped store keeps its cap | F10, L-6 | Follow C-11 and stop the prune. Correct L-6 |
| 16 | Single keys collide. `D` is Today and distraction. `R` is Review and start review | F04, F08, F12 | F12 owns one key map with page scope |
| 17 | The attendance conversion table appears in F06 S-14 and F07 C-9 | F06, F07 | Store it once with the marks rules. It starts empty |
| 18 | The session end strip gains a rating, a task tick, an exam topic question and a card summary | F04, F05, F08 | F04 owns the strip. Show the topic question only for a topic session |
| 19 | Result entry exists in F05, F07 and the F12 commands | F05, F07, F12 | F07 writes scores. The others open its field |
| 20 | Block outcomes are written by F02, F04 sessions and F10 "Didn't study" | F02, F04, F10 | F02 stores the outcome. A session always wins over a tap |
| 21 | Rest days are new in F11, but F01, F09 and the Hub read `0` as missing | F01, F09, F11 | Study features read `restDays`. The Hub shows a normal goal, and the setting says so |
| 22 | `sync-engine.js` replaces whole keys, so two offline devices can lose ledger or review rows | F04, F08, F10 | Give rows stable ids, and merge by id on a remote change where the shared layer can. State the limit in Settings |
| 23 | Suggestions can pile up on Today, Tasks, Exams, Analytics and Logs for one problem | F01, F03, F05, F09, F10 | Show each problem once on Today, and let a dismissal in one place hide it everywhere that day |

**Build order that the conflicts imply**

1. Field-level undo, ledger fields, link store and the parser
2. Subject registry, term dates and `schedule.on(date)`
3. The F07 rules engine, the F02 planner and `recommend()`
4. F04, F06 and F08
5. F03, F05, F09 and F10
6. F01, F12 and the remaining F11 work

## Questions for the user

- How does MTE weight apply on a practical retake?
- Does a two-hour lab count as one class or two?
- Which study window should the planner use first?
- The unconfirmed LPU points in `CLAUDE.md` stay open.
