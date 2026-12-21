# Friction audit · pass 3

Ten auditors drove the running app (`outputs/Study-Schedule-Pro.html`) in Playwright at 390 and 1440 px, dark first with light spot checks.
They recorded videos in `rework/audit/video/` and wrote one file per feature in `rework/audit/` (F01+F12, F02, F03, F04, F05, F06, F07, F08, F09+F10, F11).
Counts are for the scripted minimum path. Desktop numbers are used unless the Mobile Δ column says otherwise. IDs (`T-<FID>-n`, `F03-4`, `BUG-n`) are stable and meant for reuse in later passes.

Scope note. Audit files follow APP_MAP IDs. The F01+F12 audit covers Today (F01) and global navigation (F12). F09+F10 covers Analytics (F09) and Logs (F10). Some audits cite neighbours by older numbers (for example F06 calls Marks "F07" correctly but Analytics "F10"). This doc uses APP_MAP IDs throughout.

## Core tasks

"Keys" counts typed characters plus special keys. "Waits" lists only delays over 300 ms. Video links are relative to `docs/upgrade/`. "Not possible" rows give the workaround cost in the Task or Worst issue cell.

| ID | Feature | Task | Clicks | Keys | Screens / containers | Decisions | Waits | Video | Worst issue | Mobile Δ |
|---|---|---|---|---|---|---|---|---|---|---|
| T-F01-1 | F01 | Start the recommended subject | 1 | 0 | Today → Plan/Timer (1 switch) | 0–1 | none | [w1440](rework/audit/video/F01-F12/T01-start-recommended-w1440.webm) | Always leaves Today. Only first reason chip visible. Runs a 30 min Lobdell session | same |
| T-F01-2 | F01 | Quick 25 | 1 | 0 | Today → Timer | 0 | none | [w1440](rework/audit/video/F01-F12/T01b-quick25-w1440.webm) | No break/process phase, button relabels to "Focus" | same |
| T-F01-3 | F01 | Start a different subject (PHY110) | 3 | 0 | Today → modal → Today → Timer | 1 | none | [w1440](rework/audit/video/F01-F12/T01c-change-subject-w1440.webm) | One-field choice in a modal. Pick is sticky until reload and hides the reason | same |
| T-F01-4 | F01 | Capture task with due date (`cse205: Finish Unit 2 assignment due fri`) | 0 | 42 | Today only | 0 (grammar from memory) | none | [w1440](rework/audit/video/F01-F12/T02-capture-task-due-w1440.webm) | Toast has no Undo and no "open it" | 2 taps, 42 keys |
| T-F01-5 | F01 | Log 45 min via capture (`logged 45m cse205`) | 0 | 19 | Today only | 0 | none | [w1440](rework/audit/video/F01-F12/T03-log-45min-w1440.webm) | Recommendation stays stale ("5.0h behind"). No Undo. Streak stays 0 | 2 taps |
| T-F01-6 | F01 | Add flashcard via capture (`card cse205 \| What is a stack? \| LIFO`) | 0 | 39 | Today only | 0 | none | [w1440](rework/audit/video/F01-F12/T04-card-via-capture-w1440.webm) | Pipe syntax by hand. No deck picker, no Undo | 2 taps |
| T-F02-1 | F02 | Build a Monday with 3 classes + 2 study blocks | 12 | 193 | 1 page + 1 modal | 5 blocks × 4 fields | 0 | [1440](rework/audit/video/F02/T1_build_monday_1440.webm) | Esc/× discards the whole draft silently. Overlaps save silently | 390: time fields clip to "09:00 A" |
| T-F02-2 | F02 | Copy Monday to Wednesday | 4 | 0 | page + menu + modal | 1 | 0 | [1440](rework/audit/video/F02/T2_copy_monday_to_wednesday_1440.webm) | Replaces target day with no confirm and no Undo. Mon→Fri = 16 clicks | same |
| T-F02-3 | F02 | Move a block 30 min later via ±5 buttons | 7 | 0 | 1 page | 1 | 0 | [1440](rework/audit/video/F02/T3a_move_30min_via_adjust_1440.webm) | Row still shows old time plus "(+30m)". Buttons disable at +30 | same |
| T-F02-4 | F02 | Move a block 30 min later via edit modal | 5 | 4 | page + modal | 2 | 0 | [1440](rework/audit/video/F02/T3b_move_30min_via_edit_1440.webm) | Save wipes every skip, adjustment and buffer choice for that day | same |
| T-F02-5 | F02 | Skip a block today and restore it | 2 | 0 | 1 page | 1 | 0 | [1440](rework/audit/video/F02/T4_skip_and_restore_1440.webm) | Skip is weekday-keyed, not dated. It recurs every week. Skipping a class drops its name | same |
| T-F02-6 | F02 | Mark a block followed | not possible | n/a | none | n/a | n/a | [1440](rework/audit/video/F02/T5_mark_followed_and_planner_1440.webm) | `markBlockFollowed()` has no UI caller | n/a |
| T-F02-7 | F02 | Change the subject of an existing block | 4 | 14–30 | page + modal | 1 | 0 | [1440](rework/audit/video/F02/M_misc_1440.webm) | No subject field. Activity is free text with no link | same |
| T-F02-8 | F02 | Export ICS | 3 | 0 | page + menu + download | 0 | 0 | [1440](rework/audit/video/F02/T6_export_ics_1440.webm) | One weekday on its next date, no recurrence, adjustments ignored, random UIDs | same |
| T-F02-9 | F02 | Planned hours per subject vs weekly targets | not available (≈10 clicks + hand sums) | 0 | 2 pages | 7 agendas summed by hand | 0 | [1440](rework/audit/video/F02/T7_planned_hours_vs_targets_1440.webm) | Planned hours per subject appear nowhere | same |
| T-F03-1 | F03 | Add task with subject, due date, priority, estimate | 10 | 39 | page + Details disclosure | 4 | 0 | [t1](rework/audit/video/F03/t1-add-task.webm) | Subject defaults to "Other". List filter silently flips Today → All | same |
| T-F03-2 | F03 | Add weekly recurring task | 7 | 18 | 2 | 2 | 0 | [t2](rework/audit/video/F03/t2-weekly-recurring.webm) | Anchored to today with no weekday picker and no notice | same |
| T-F03-3 | F03 | Edit title, due date, subject of a task | not possible. Workaround: delete + re-add = 11 clicks, 31 keys | n/a | 2 | 4 | 0 | [t3](rework/audit/video/F03/t3-edit-title-due-subject.webm), [workaround](rework/audit/video/F03/t3-edit-workaround-delete-readd.webm) | Workaround destroys tracked time and subtasks | same |
| T-F03-4 | F03 | Add two subtasks | 2 | 46 | page + native `prompt()` ×2 | 0 | 0 | [t4](rework/audit/video/F03/t4-two-subtasks.webm) | Native prompt each. No rename or reorder, ✕ has no Undo | same |
| T-F03-5 | F03 | Complete a task and undo | 2 | 0 | 1 | 0 | toast 11 s | [t5](rework/audit/video/F03/t5-complete-undo.webm) | Any row click completes the task | same |
| T-F03-6 | F03 | Reorder tasks | 2 | 0 | 1 | 1 | 0 | [t6](rework/audit/video/F03/t6-reorder.webm) | HTML5 drag only. No touch or keyboard. Template tasks cannot drag | not possible by touch |
| T-F03-7 | F03 | Bulk-complete three tasks | 6 | 0 | page + nested disclosure | 0 | 0 | [t7](rework/audit/video/F03/t7-bulk-complete-three.webm) | Select sits two disclosures deep | same |
| T-F03-8 | F03 | Find overdue CSE205 tasks (route A: Overdue + search) | 2 | 6 | 1 | 0 | 0 | [t8](rework/audit/video/F03/t8-overdue-cse205.webm) | Routes B (3 clicks, single-select pills) and C (subject chip, 3 clicks) exist. Route C is broken (BUG) | same |
| T-F03-9 | F03 | Start tracking time on a task | 2 | 0 | page → cycle modal → full-screen Focus | 1 (12 choices) | 0 | [t9](rework/audit/video/F03/t9-start-tracking.webm) | Start control is a 71×24 px subject tag with no play icon. Always takes over the screen | same |
| T-F04-1 | F04 | Start 25 min on chosen subject (Timer tab → Focus → chip → Start) | 6 | 0 | Timer tab + Focus | 3 | 0 | [video](rework/audit/video/F04/T1-start-25min-chosen-subject-via-Focus.webm) | Focus has no subject control. Skipping the select silently uses the first subject | same |
| T-F04-2 | F04 | Quick 25 from Today | 1 | 0 | Today → Timer | 0 | 0 | [video](rework/audit/video/F04/T1b-start-via-Today-Quick25.webm) | Subject is the recommendation. "Change subject" then Start gives 30 min | same |
| T-F04-3 | F04 | Start 25 min via Pomodoro method | 6 | 0 | Timer tab | 3 | 0 | none (`f04_dbg8.cjs`) | Gives 25 + 5 break, not a bare 25 | same |
| T-F04-4 | F04 | Start a task-tied session via Focus | 6 | 0 | Timer tab + Focus | 3 | 0 | [video](rework/audit/video/F04/T2-task-session-via-Focus.webm) | Task list is a native `<select>` | same |
| T-F04-5 | F04 | Start a task session from the task row | 2 | 0 | row → 13-button picker → Focus | 2 | 0 | [video](rework/audit/video/F04/T2b-task-session-via-task-row-picker.webm) | Picker has 13 buttons. Break minutes count on the task clock | same |
| T-F04-6 | F04 | Pause and resume | 2 | 0–2 | Focus | 0 | 0 | [video](rework/audit/video/F04/T3-pause-resume.webm) | Not available from Today | same |
| T-F04-7 | F04 | Finish a subject-only session | 0 | 0 | Focus | 0 | 10 s forced countdown | [video](rework/audit/video/F04/T4-finish-subject-session.webm) | No rating or note step. Card then ends task timer and routes to Todos | same |
| T-F04-8 | F04 | Finish a task Pomodoro (focus then break) | 0 | 0 | Focus | 0 | 0 | [video](rework/audit/video/F04/T4b-finish-task-session-break-phase.webm) | Completion card appears only after the break | same |
| T-F04-9 | F04 | "End session" with a task attached | 1 | 0 | Focus | 1 | 0 | [video](rework/audit/video/F04/T4c-end-session-with-task.webm) | Task stopwatch keeps running | same |
| T-F04-10 | F04 | Rate and note a task session (End task, star, Save) | 3 | 33 | Focus + modal | 3 | 0 | [video](rework/audit/video/F04/T4d-end-task-rate-note.webm) | Needs 5+ min or a "Short Session" modal. Countdown keeps running. Notes never shown anywhere | same |
| T-F04-11 | F04 | Log a distraction via command palette | 0 | 8 | palette over Focus | 2 | 0 | [video](rework/audit/video/F04/T5b-distraction-via-palette.webm) | First match "Enter Focus Mode" exits Focus | keyboard-only, no palette on touch |
| T-F04-12 | F04 | Log a distraction via Review → Analytics | 3 + Esc | 1 | Focus → Review → Analytics | 1 | 0 | [video](rework/audit/video/F04/T5-distraction-via-analytics.webm) | Pulls the student out of the session | only route on a phone |
| T-F04-13 | F04 | Switch subject mid-cycle (end and restart) | 4 | 0 | Timer tab | 3 | 0 | [video](rework/audit/video/F04/T6-switch-subject-end-restart.webm) | Native `confirm()` on Stop. Cycle position lost | same |
| T-F04-14 | F04 | Attach a task to a free session mid-session | 1 | 0 | Focus | 1 | 0 | [video](rework/audit/video/F04/T6b-attach-task-mid-session.webm) | One-way. Cannot swap or detach | same |
| T-F04-15 | F04 | Enter and exit Focus | 1 + 1 | 1 + 1 | Focus | 0 | 0 | [video](rework/audit/video/F04/T7-enter-exit-focus.webm) | Esc collides with the palette | same |
| T-F04-16 | F04 | Correct a session logged on the wrong subject | not possible | n/a | none | n/a | n/a | [video](rework/audit/video/F04/T8-wrong-subject-correction.webm) | Only workaround is double-entering time via capture | n/a |
| T-F04-17 | F04 | Custom interval from Focus (More timers → Custom → Apply) | 4 + 6 keys | ~6 | Focus + picker + modal | 4 | 0 | none (`f04_dbg7.cjs`) | Applies but never starts (BUG) | same |
| T-F04-18 | F04 | Set a session goal | 1 + typing | n/a | native `prompt()` | 1 | 0 | none | Global string, tied to nothing | same |
| T-F04-19 | F04 | Stopwatch with laps | 2 + 1 per lap | 0 | modal | 0 | 0 | none | Time not saved or credited | same |
| T-F05-1 | F05 | Add MTE for CSE205, typed date | 4 | 8 | page + modal | 4 | 0 | [video](rework/audit/video/F05/T1T2-add-mte-ete-1440.webm) | Subject defaults to the first subject. Nothing carried over | 390: typed date did not take (emulation) |
| T-F05-2 | F05 | Add exam via calendar day | 4 | 0 | page + modal | 4 | 0 | [video](rework/audit/video/F05/T1b-add-via-calendar-1440.webm) | Cheapest path but not an obvious affordance | same |
| T-F05-3 | F05 | Add ETE (second component) | 4 | 8 | page + modal | 4 | 0 | [video](rework/audit/video/F05/T1T2-add-mte-ete-1440.webm) | MTE + ETE costs 8 clicks and 16 keys | same |
| T-F05-4 | F05 | Change an exam's date | 3 | 8 | page + modal | 1 | 0 | [video](rework/audit/video/F05/T3-change-date-1440.webm) | Linked plan does not move | same |
| T-F05-5 | F05 | Add 5 topics, tick 2 | 5 | 40 | page + modal | 0 | 0 | [video](rework/audit/video/F05/T4-topics-1440.webm) | No paste-a-list, no rename, × has no Undo | same |
| T-F05-6 | F05 | Generate a study plan | 1 | 0 | toast only | 0 | 0 | [video](rework/audit/video/F05/T5-plan-1440.webm) | Silent. Four generic tasks. Nothing lands on Schedule | same |
| T-F05-7 | F05 | Which exam needs attention most | 0 | 0 | 3 stacked blocks | 1 | 0 | [video](rework/audit/video/F05/T6T7-attention-delete-390.webm) | Only "soonest" is answered. No readiness | list starts ~1,400 px down |
| T-F05-8 | F05 | Delete and restore an exam | 2 | 0 | page + native `confirm()` + toast | 1 | toast life | [video](rework/audit/video/F05/T3b-plan-redate-delete-undo-1440.webm) | Native confirm. Undo toast says "Changes saved" | same |
| T-F06-1 | F06 | Add 4 courses with baseline and goal 75 | 8 | ~130 | 1 inline form | 4 per course | 0 | [video](rework/audit/video/F06/F06-core-tasks-1440.webm) | Goal defaults to 85. Name format `CODE: Title` unexplained | same |
| T-F06-2 | F06 | Set up timetable so check-in knows today | 2 + 6 selects | 6 picks | inline editor, 7 columns | 6 | 0 | [video](rework/audit/video/F06/F06-core-tasks-1440.webm) | A real week ≈ 50 actions, duplicating F02 | columns stack at 390 |
| T-F06-3 | F06 | Add time + room to one class | 2 | ~12 | 2 native `prompt()` | 2 | 0 | [video](rework/audit/video/F06/F06-card-actions-1440.webm) | Native prompts | same |
| T-F06-4 | F06 | Mark today's 4 classes, 2 missed | 4 | 0 | inline check-in | 4 | 0 | [video](rework/audit/video/F06/F06-core-tasks-1440.webm) | Best flow in the feature (all present = 1 click) | same |
| T-F06-5 | F06 | Fix yesterday's wrong mark | 3 | 0 | inline | 1 | 0 | [video](rework/audit/video/F06/F06-core-tasks-1440.webm) | Pill colour is the only cue | same |
| T-F06-6 | F06 | "How many can I skip in PHY110 and stay ≥ 75%?" | 1 + 2 scrolls | 3 | `prompt()` then card | 2 | 0 | [video](rework/audit/video/F06/F06-core-tasks-1440.webm) | Needs the user to type remaining classes. Fixed 90/85/80/75 ladder | card ~966 px tall |
| T-F06-7 | F06 | Change PHY110 threshold 75 → 80 | not possible. Workaround: delete + re-add, history lost | n/a | none | n/a | n/a | none | No edit of goal, name or baseline | n/a |
| T-F06-8 | F06 | See today's classes without retyping the timetable | not possible | n/a | none | n/a | n/a | none | Check-in never reads F02 | n/a |
| T-F06-9 | F06 | Mark one class from a course card | 1 + scroll | 0 | inline | 1 | 0 | [video](rework/audit/video/F06/F06-card-actions-1440.webm) | Parallel to day check-in, can double count | card ~900 px down |
| T-F06-10 | F06 | Turn an absence into duty leave | 3 | 0 | modal list | 2 | 0 | [video](rework/audit/video/F06/F06-card-actions-1440.webm) | Absent-first, three steps for one fact | same |
| T-F06-11 | F06 | Archive, restore, delete a course | 2 / 3 / 2 | 0 | native `confirm()` + modal | 1 | 0 | [video](rework/audit/video/F06/F06-card-actions-1440.webm) | Redundant confirm plus Undo toast | same |
| T-F06-12 | F06 | Resync a course to the portal | 2 | ~8 | native `prompt()` | 1 | 0 | [video](rework/audit/video/F06/F06-card-actions-1440.webm) | Typed `a/d/dl` string. No preview, no Undo | same |
| T-F07-1 | F07 | Create a semester with 5 courses (one theory+practical) | 33 | 163 | Marks page + native `prompt()` | 5 presets + hand weights | 1 blocking prompt | [video](rework/audit/video/F07/T1_create_semester_5_courses.webm) | Page opens in Simple mode with no add row. No theory+practical preset | same |
| T-F07-2 | F07 | Enter CA and MTE marks for one course | 6 | 16 | inline editor | 0 | 0 | [video](rework/audit/video/F07/T2-3_enter_CA_MTE_and_ete_fail_case.webm) | "Out of" typed per row. Attendance typed by hand, not read from F06 | same |
| T-F07-3 | F07 | Find the ETE score needed to pass and to reach an A | no direct surface (workaround 3 clicks + 1 key) | 1 | Term target input | which grade the planner picks | 0 | [video](rework/audit/video/F07/T4_target_and_ETE_needed.webm) | Answer is "47 more marks for O". No "needs X/50 to pass" | same |
| T-F07-4 | F07 | See projected TGPA and CGPA | 2 (11 for per-course picks) | 0 | What-If inline | 1 per course | 0 | [video](rework/audit/video/F07/T8_whatif_save_discard_import_calibrate.webm) | Pending courses skipped with no "N of M credits counted" | same |
| T-F07-5 | F07 | Record an actual grade | 2 (+1 in Simple) | 0 | row select | 0 | 0 | [video](rework/audit/video/F07/T5-7_improvement_manual_grade_credits.webm) | E/F silently sets Reappear. G and I do not exist | same |
| T-F07-6 | F07 | Edit a course's credits | 2 | 2 | row input, Advanced only | 0 | 0 | [video](rework/audit/video/F07/T5-7_improvement_manual_grade_credits.webm) | Hidden in Simple mode | same |
| T-F07-7 | F07 | Record a reappear / improvement attempt | 3 | ~6 | component editor | 1 | 0 | [video](rework/audit/video/F07/T5-7_improvement_manual_grade_credits.webm) | Ticking the box deletes first-attempt ETE marks. Worse retake lowers grade | same |
| T-F07-8 | F07 | Run a what-if and discard | 2 (4 with fills) | 0 | inline | 1 | save uses native `prompt()` | [video](rework/audit/video/F07/T8_whatif_save_discard_import_calibrate.webm) | Exit clears with no confirm or Undo | same |
| T-F08-1 | F08 | Create a deck for CSE205 | n/a in F08 (go to Settings) | n/a | none | 1 | 0 | none | Decks exist only through F11 subjects plus "Other" | n/a |
| T-F08-2 | F08 | Add 10 cards via modal | 10 | ~280 | page → deck modal | per card, deck implicit | 0 | [1440](rework/audit/video/F08/add10-modal-1440.webm), [390](rework/audit/video/F08/add10-modal-390.webm) | Form hides after each save. Always targets first subject. No bulk add | same |
| T-F08-3 | F08 | Add 1 card via quick capture | 1 | 49 | inline bar | syntax | 0 | [video](rework/audit/video/F08/add-card-capture2.webm) | No Undo. Palette does not create cards ([video](rework/audit/video/F08/add-card-ctrlK-palette-no-card.webm)) | same |
| T-F08-4 | F08 | Review 10 due cards, keyboard only | 0 | 26 | page → modal | rating per card | 0 | [video](rework/audit/video/F08/review-keyboard.webm) | 4 Tabs to open. No global shortcut. No rating Undo | same |
| T-F08-5 | F08 | Edit a card's back after a typo | not possible. Workaround: delete + re-add resets progress | n/a | none | n/a | n/a | [video](rework/audit/video/F08/edit-delete-undo.webm) | No edit control anywhere | n/a |
| T-F08-6 | F08 | Move a card to another deck | not possible (same workaround) | n/a | none | n/a | n/a | [video](rework/audit/video/F08/edit-delete-undo.webm) | Cards added to the wrong deck are stuck | n/a |
| T-F08-7 | F08 | Delete a card and undo | 2 | 0 | modal + toast | 0 | 0 | [video](rework/audit/video/F08/edit-delete-undo.webm) | Good pattern, restores scheduling state | same |
| T-F08-8 | F08 | See how many cards are due tomorrow | 1 | 0 | Review page | 0 | 0 | [video](rework/audit/video/F08/edit-delete-undo.webm) | Labelled by weekday, "1 cards due", not clickable | same |
| T-F08-9 | F08 | Link cards to an exam topic | not possible | n/a | none | n/a | n/a | none | F08 never reads `exam.topics` | n/a |
| T-F09-1 | F09 | Am I behind on any subject, by how much | 2 + scroll | 0 | Analytics, 3 cards | 1 | 0 | [video](rework/audit/video/F09-F10/T1-am-i-behind.webm) | Everything reads CRITICAL on day 2. Four weekly targets disagree | 390: page 4,108 px |
| T-F09-2 | F09 | When do I study best | 2 + 1–2 scrolls | 0 | Heatmap + Best hours cards | 1 | 0 | [video](rework/audit/video/F09-F10/T2-best-hours.webm) | "Peak productivity: —" for anyone who logs via capture | same |
| T-F09-3 | F09 | Log 40 min of past study | 1 | 11 | Analytics → forced jump to Today | 3 | toast ~0.5 s | [video](rework/audit/video/F09-F10/T3-log-40min.webm) | Cannot be backdated. Stamped "now" | same |
| T-F09-4 | F09 | Export a weekly report | 1 | 0 | download | 0 | 0 | [video](rework/audit/video/F09-F10/T7-export-report.webm) | 4-column CSV of current week per subject only | same |
| T-F10-1 | F10 | Fix a session logged with the wrong duration | not possible. Workaround: week reset | n/a | none | n/a | n/a | [video](rework/audit/video/F09-F10/T4-fix-duration.webm) | Sessions are read-only. Largest gap in F09/F10 | n/a |
| T-F10-2 | F10 | Write a note | 4 | ~52 | Logs inline | 1 | 0 | [video](rework/audit/video/F09-F10/T5-note-write-find.webm) | Not linked to session, task or card | same |
| T-F10-3 | F10 | Find a note later | 1–2 | 1 term | same card | 0 | 0 | [video](rework/audit/video/F09-F10/T5-note-write-find.webm) | No edit, no date filter | same |
| T-F10-4 | F10 | Weekly review | scroll + 1 + 3 | free text | Logs, page bottom (y≈2,200) | 3 blank prompts | 1 s debounce | [video](rework/audit/video/F09-F10/T6-weekly-review.webm) | Week's numbers not shown. Overwritten each week | same |
| T-F11-1 | F11 | First run: add 5 subjects with targets | 7 | 40 | Today → Settings editor | 10 free values | 300 ms + full page reload | [video](rework/audit/video/F11/first-run-add-5-subjects.webm) | Save button hidden until first edit. Reloads the page | same |
| T-F11-2 | F11 | Same 5 subjects via "Paste a list" | 5 | 44 | 2 | 1 | 300 ms + reload | [video](rework/audit/video/F11/paste-5-subjects.webm) | Paste replaces the whole draft | same |
| T-F11-3 | F11 | Rename CSE205 to CSE205A | 3 | 2 | Settings | 0 | 300 ms + reload | [video](rework/audit/video/F11/rename-subject.webm) | Silently orphans records in 5 of 7 features | same |
| T-F11-4 | F11 | Change a subject colour | not possible | n/a | none | n/a | n/a | none | `setSubjectColor` has no caller | n/a |
| T-F11-5 | F11 | Change today's daily goal 8h → 6h | 3 (2 from Settings) | 3 | Today → Settings | 0 | 0 | [video](rework/audit/video/F11/change-daily-goal.webm) | Pencil is a full navigation. Typing without select-all gives "86" | same |
| T-F11-6 | F11 | Find a setting by search ("haptic") | 2 | 7 | Settings | 1 | 0 | [video](rework/audit/video/F11/find-a-setting.webm) | Palette does not index settings. Misses "dark", "name" | same |
| T-F11-7 | F11 | Export a backup | 3 | 0 | Settings | 0 | 0 | [video](rework/audit/video/F11/export-backup.webm) | None serious | same |
| T-F11-8 | F11 | Import a backup into a fresh context | 3 + OS dialog + 1 confirm | 0 | app → OS picker → native `confirm()` | 2 | ~0.4 s + reload | [video](rework/audit/video/F11/import-backup-fresh-context.webm) | No preview. Silent second download | same |
| T-F11-9 | F11 | Reset settings | 3 + native `confirm()` | 0 | 2 | 1 | 0 | [video](rework/audit/video/F11/reset-settings-and-clear-all.webm) | Partial reset. Toast says "Changes saved" | same |
| T-F11-10 | F11 | Clear all data | 1 + native `prompt()` (type DELETE) | 6 | 2 | 1 | reload | [video](rework/audit/video/F11/reset-settings-and-clear-all.webm) | Typed word is the only guard. No in-app undo | same |
| T-F12-1 | F12 | Open Marks from Today via nav | 2 | 0 | Today → Plan/Schedule → Plan/Marks | 1 | none | [video](rework/audit/video/F01-F12/T05a-marks-via-nav-w1440.webm) | Marks is the sixth pill of Plan | same |
| T-F12-2 | F12 | Open Marks via command palette | 0 (unreachable on touch) | 7 | palette → Marks | 0 | none | [1440](rework/audit/video/F01-F12/T05b-marks-via-palette-w1440.webm), [390](rework/audit/video/F01-F12/T05b-marks-via-palette-w390.webm) | `#studyCommands` hidden at 390 px, 30 s timeout | not reachable |
| T-F12-3 | F12 | Open Marks via Hub search | 1 | 8 | overlay → Marks | 1 | none | [1440](rework/audit/video/F01-F12/T05c-marks-via-hub-search-w1440.webm), [390](rework/audit/video/F01-F12/T05c-marks-via-hub-search-w390.webm) | Enter does nothing without ArrowDown. Overlay stays open | works at 390 |
| T-F12-4 | F12 | Palette → Exams | 0 | 7 | palette → Exams | 0 | none | [video](rework/audit/video/F01-F12/T06-palette-exams-w1440.webm) | Default selection is "Daily review". Duplicate "Navigation" groups | not reachable |
| T-F12-5 | F12 | Hide one section and move another | 7 | 0 | Today → Plan → arrange panel → native `confirm()` | 3 | none | [video](rework/audit/video/F01-F12/T07-hide-reorder-section-w1440.webm) | Panel closes after every move. Re-enable uses native confirm. Hide has no Undo | same |
| T-F12-6 | F12 | Reload and confirm last view | 2 + F5 | 1 | reload lands on Plan/Marks | 0 | none | [video](rework/audit/video/F01-F12/T08-reload-last-view-w1440.webm) | `#marks` deep link ignored. Inner state not restored | same |

Totals. 104 tasks (F01 6, F02 9, F03 9, F04 19, F05 8, F06 12, F07 8, F08 9, F09 4, F10 4, F11 10, F12 6). 13 are not possible or not available in the app: T-F02-6, T-F02-9, T-F03-3, T-F04-16, T-F06-7, T-F06-8, T-F07-3 (no direct answer), T-F08-1, T-F08-5, T-F08-6, T-F08-9, T-F10-1, T-F11-4.

Other measured behaviors (F01/F12, no video) are kept under Per feature.

## Cross-cutting friction

The audit files list 179 numbered friction items (F08-15 is a positive note and is not counted). The patterns below recur across features. "Count" is the number of features affected.

| # | Pattern | Features affected | Count | Evidence |
|---|---|---|---|---|
| X-1 | Things the user creates cannot be edited afterwards (delete + re-add loses history) | F01, F03, F04, F05, F06, F07, F08, F09, F10, F11 | 10 | F03-1 task edit (11 clicks, loses tracked time); F08-1/2 cards; F06-1 course goal and name; F04-9 session subject; F10-1 sessions; F10-2 notes; F05-7 topics; F07 course and scenario names; F11 subject colour; F01-2 captured items |
| X-2 | Native `prompt()` / `confirm()` still in use (30 functions, see Native dialogs) | F02, F03, F04, F05, F06, F07, F11, F12 | 8 | F03-2, F04-7, F05-4, F06-5, F07-2, F02-11, F11-10, F12-5 |
| X-3 | Undo missing, partial or lossy | F01, F02, F03, F04, F05, F06, F07, F08, F09, F10, F11, F12 | 12 | F01-2 capture; F02-4 Copy Day, F02-11 Reset Week; F03 subtask ✕, Sort; F04 distraction; F05-7 topic ×, rating; F06 sync, +More; F07 course/component/scenario delete; F08-7 rating; F09-9 manual log; F11 settings toggles; F12-6 hide |
| X-4 | Undo or save reloads the whole page | F11 | 1 | F11-3 subjects Save reloads after 300 ms and Undo reloads again. F11 import also reloads |
| X-5 | Subject is a typed string copied into each feature, no shared entity | F02, F03, F04, F05, F06, F07, F08, F10, F11 | 9 | F11-1/2, F11-B1/B2. Rename orphans records in 5 of 7 features. F06 and F07 ask for hand-typed names. F02 has no subject field |
| X-6 | No session ledger. Sessions live in four or five stores that disagree | F01, F04, F08, F09, F10 | 5 | F09-4 (`currentWeekSessions`, `studypro_v7_session_history`, `hourlyStudyData_v1`, `timerHistory_v1`); F04-16 and F04-9 no correction; F08 writes no review log; F01-7 capture logs are not sessions |
| X-7 | Attendance runs its own timetable, separate from Schedule | F02, F06, F01 | 3 | F06-3 / T-F06-8 retype the week. F02-18 plan accuracy never connects. F01 has no attendance signal |
| X-8 | Exams, Marks, Attendance and Tasks do not read each other | F01, F02, F03, F05, F06, F07, F08 | 7 | F05-12/13, F07 consumes only its own state, F06-15, F03-15, F08-11, F01-B3 |
| X-9 | Quick action opens a modal or full view (too heavy or pulls out of context) | F01, F02, F03, F04, F05, F06, F08, F09, F11 | 9 | F01-9 change subject modal; F02 edit modal; F03 cycle picker; F04-11 13-button picker; F05 add/topics modals; F06 Duty and Archive Hub; F08-14; F09-7 log jumps to Today; F11 first run |
| X-10 | Rigid capture grammar with no autocomplete or editable chips | F01, F03, F08, F09, F10 | 5 | F01-4, F03-3, F08-10, F09-7 (`logged 40m CSE205`, no dates). Free text fails with a generic message |
| X-11 | Mobile gaps (controls hidden, drag-only, long pages) | F02, F03, F04, F05, F06, F07, F09, F11, F12 | 9 | F12-1 palette hidden at 390; F03-10 drag only; F04-6 no distraction control; F06 cards 5,437 px; F07-15 table sideways scroll; F09-5 page 4,108 px; F02-17 |
| X-12 | Dead or unreachable capabilities | F01, F02, F03, F04, F06, F07, F11 | 7 | F02 mark followed; F03 reminders, progress, links, dependency; F04 ratings (`sessionRatings_v1`); F06 header Undo; F07 `showGradeEditor`; F11 `setSubjectColor`; F01 heat cells |
| X-13 | Same number shown differently on one screen (targets, streaks, totals) | F01, F02, F09, F10, F11 | 5 | F09-2 four weekly targets (50/56/37/30 h); F09-12 three streak rules; F11-9; F02-16 vs strip; F01-7 |
| X-14 | Silent data loss or overwrite without warning | F02, F03, F04, F05, F06, F07, F08, F11 | 8 | F02-4/5/11 (Copy Day, Save wipes skips, Reset Week); F03-1 delete + re-add; F05-11 orphan plan tasks; F06 sync; F07 improvement toggle, import; F08-1 re-add resets SRS; F11-6/7 paste and Save |
| X-15 | Smart behavior is invisible, not explained or mislabeled | F01, F03, F04, F05, F11 | 5 | F01-5 hidden chips; F03 Next strip ignores estimate; F04-13; F05-8 silent plan; F11-14 "AI" label on fixed thresholds |
| X-16 | Duplicate or overlapping surfaces for one job | F02, F11, F12 | 3 | Two search surfaces (palette, Hub search) F12-7; ICS in Day tools and Settings F02-13; two reduce-motion checkboxes F11-13; two what-if tools F07-10 |
| X-17 | Context loss on action (starts clock, switches screen, closes panel) | F01, F04, F09, F12 | 4 | F01-3 bare text starts timer; F01-8; F04-5 completion card; F09-7; F12-6 arrange panel closes |

## Per feature

Friction counts per feature: F01 13, F02 20, F03 17, F04 19, F05 18, F06 15, F07 16, F08 14 (+1 positive), F09 13, F10 5, F11 18, F12 11 (sum 179). Bug IDs refer to the consolidated list under Bugs.

### F01 Today

Job. Open the app and within seconds know what to study next, start it, record what just happened, and reach any section.

Top friction
- F01-1 Recommendation goes stale after every capture, log or session (BUG-1).
- F01-2 Capture actions have no Undo and no pointer to where the item went.
- F01-3 Bare subject text starts a 47 min timer on Enter. `#start` and `#subject=` also start with no confirm.
- F01-4 Capture grammar is rigid (`logged 1h30m` fails, five date forms, no subject autocomplete).
- F01-5 Only the first reason chip is visible. Runner-up and score are hidden.
- F01-6 Schedule and recommendation do not talk (slot has no subject).
- F01-7 Streak depends on the 8 h default goal. 45 min gives "0 day streak".
- F01-8 Starting a session always leaves Today.
- F01-9 Change subject is a modal for a one-field choice. F01-10 Cards are links only. F01-11 Goal pencil jumps to Settings. F01-12 Heat cells look clickable and are dead. F01-13 First-run empty state starts an unlabeled session.

Editability

| Thing | Create-only fields that should be editable | Missing |
|---|---|---|
| Task / log / card made by capture | all fields (edited only in F03, F10, F08) | no link to the created row, no Undo |
| Logged time via capture | subject, minutes (a mistyped `logged 450m` is permanent) | Undo, edit |
| Selected subject | session-only, not persisted, cannot be cleared except by reload | clear, persist |
| Daily goal | full-page jump to change one number | inline popover |
| Section prefs (`v8_nav_prefs`) | move left/right only | drag, keyboard, Undo on Hide, bulk |

Surface flags (too heavy / pulls out of context)
- Start session, Quick 25, Free study: full view, should start in place with a running strip.
- Change subject: modal, should be popover.
- Daily goal pencil, Manage subjects gear: full view, should be popover.
- Up next, Open tasks, Balance row: pull out of context, should expand in place.
- Heat-map cells: dead.
- Notification bell: dead end when unpaired.

Mental work
- Which subject now, with no view of the runner-up or hours the day still needs.
- Capture grammar and subject codes from memory.
- Hours arithmetic against an 8 h default.
- Where things live (Marks, Exams, Attendance under Plan; Flashcards, Logs under Review; Subjects under Settings).
- Reconciling "Up next" with "Best next move".
- Re-reading cards to confirm a capture worked.

Bugs. BUG-1 to BUG-4.

Data dependencies. Reads F11 subjects/allocation, F02 slots, F03 todos, F08 SRS, F09 streak/goal/deadlines, F04 `lobdellState`. Writes `todosState_v4`, `studypro_v7_srs`, `studypro_v7_session_history`, `v8_*` keys. Exam dates (F05) never reach the deadline signal (BUG-3).

### F02 Schedule

Job. Know what I am doing at every hour of the week, change it quickly, and see whether the plan gives each subject its time.

Top friction
- F02-1 Every block edit goes through a full modal (5 clicks + 4 keys for a 30 min move).
- F02-2 Time entry needs a double Tab per field. Five blocks cost 193 keys.
- F02-3 No templates, repeat or recent-name suggestions.
- F02-4 Copy Day replaces silently, one target at a time (BUG-15).
- F02-5 Save wipes skips, adjustments and buffers (BUG-14).
- F02-6 Esc discards the draft. F02-7 Overlaps save silently. F02-8 Skip is weekday-keyed. F02-9 Adjusted time not shown.
- F02-11 Reset Week is two dialogs and wipes subject progress and the reflection.
- F02-12 Planner empty (BUG-12). F02-13 ICS is one day. F02-15 No planned-vs-target view. F02-18 Mark followed unreachable. F02-20 Single undated recurring template.
- F02-10, F02-14, F02-16, F02-17, F02-19 are button clutter, Print location, buried weekly total, 390 px layout and legacy modal styling.

Editability

| Thing | Create-only fields that should be editable | Missing |
|---|---|---|
| Block | all fields editable, but only in a modal | inline edit, manual order, duplicate, bulk (Copy Day replaces), repeat |
| Block subject | no field exists | subject link |
| Day plan | title/subtitle hidden | Copy Day has no Undo |
| Adjustment | ±5 buttons only | reset to 0, show adjusted time |
| Followed flag | cannot be created | UI |

Surface flags
- Planner: broken modal.
- Edit schedule / Add first block, Copy Day, Reset Week: modal, too heavy (Reset ends in native `confirm()`).
- Timeline hour buttons and plot click: pull out of context (open the modal).
- Settings → Print, Settings → Export ICS: pull out of context, duplicate.
- Manage Subjects reloads the page.

Mental work
- Sum planned hours per subject across 7 days from free-text names.
- Remember which blocks are skipped or shifted (weekday-keyed).
- Convert "+30m" into a clock time.
- Spot clashes.
- Retype class names weekly.
- Know Reset Week also zeroes progress and the reflection.

Bugs. BUG-12 to BUG-26.

Data dependencies. Writes `scheduleState_v4`, `scheduleAccuracy_v1`. Consumed by F01 (Up next), F04 (focus block). Reset Week writes `allocation`, `currentWeekSessions`, `weeklyReview` (F03, F09). Subjects Save reloads and drops an open draft.

### F03 Tasks

Job. Capture what I need to do for each subject, see what is due, work through it in the right order, and know how long it took.

Top friction
- F03-1 No edit anywhere (largest gap). F03-2 Subtasks, links, templates use native `prompt()`/`confirm()`.
- F03-3 Core fields hide behind Details. F03-4 Default subject "Other" (BUG-31). F03-5 Filter silently flips Today → All.
- F03-6 Five overlapping filter systems in two disclosure levels. F03-7 Any row click completes the task. F03-8 Subject chips are dead (BUG-27).
- F03-9 Starting time needs a 12-choice modal then full screen. F03-10 Drag reorder is mouse-only and Sort has no Undo.
- F03-11 Raw ISO date badges. F03-12 Template ids break drag. F03-13 Archive only via bulk. F03-14 Recurring successor only on completion. F03-15 No link to exams, schedule, cards, notes. F03-16 Mobile layout. F03-17 Five unlabeled icon buttons.

Editability

| Thing | Create-only fields that should be editable | Missing |
|---|---|---|
| Task | title, subject, kind, priority, due date, window, exact time, estimate, recurrence, category | edit UI, duplicate, bulk change of subject/date/priority, reminder/progress/links UI, Undo for pin, focus, dependency |
| Subtask | text | rename, reorder, delete Undo |
| Custom template | name, task list | edit, choose tasks, delete Undo |
| Resource link | none creatable | create UI |
| Archived task | restore only | per-row archive, Clear All Undo |

Surface flags
- More filters & tools (nested disclosure), Templates, Archive: too heavy.
- Create/Delete template, Clear All, Add subtask: native dialogs.
- Subject tag (start timer), cycle-picker: too heavy.
- Dependency picker: too heavy and broken.
- Sort: no Undo, changes stored order.
- Row click: accidental completion.

Mental work
- Pick list and subject every time; convert "3 days from now" to a date; estimate from nothing; remember subtasks come from prompts only.
- Choose among five filter systems whose counts disagree.
- Work out what is blocked (dependency broken) and what to do next (Next strip ignores estimate, exams, targets, free time).
- Track habit streaks by hand.

Bugs. BUG-27 to BUG-36.

Data dependencies. Writes `todosState_v4`, `customTemplates_v1`, `activeTimer`. Reads `study_subjects_v1`, `subjectColors_v1`, `weeklyGoals_v1`, Hub app stores (`rituals_v1`, `zen_*`, `shopping_list_v1`, `budget_v1`). Readers are F01, F04, F09, `push-client.js`, Hub search.

### F04 Timer and Focus

Job. Study a chosen subject or task for a set stretch without watching the clock, have the time land on the right subject, and record how it went.

Top friction
- F04-1 Subject chosen on a different screen, first subject used silently. F04-2 Timer tab only starts 30 min.
- F04-3 "End session" and "End task" sit side by side and each leaves the other clock running (BUG-42).
- F04-4 No rating or note for subject-only sessions. F04-5 Forced 10 s completion card routes to Todos.
- F04-6 No distraction control in Focus. F04-7 Native `confirm()`/`prompt()` and silent stop differ by surface.
- F04-8 Task attach is one-way. F04-9 No way to correct a mislogged session.
- F04-10 Skip Step missing in Focus. F04-11 Picker is three layers deep. F04-12 Break counts toward the task (BUG-41).
- F04-13 Estimate never used. F04-14 Esc collides with palette. F04-15 Stopwatch is a separate modal. F04-16 Ratings write-only. F04-17 Change subject dead while running. F04-18 "0m logged". F04-19 Early-ended sessions do not count.

Editability

| Thing | Create-only fields that should be editable | Missing |
|---|---|---|
| Focus session | subject, duration | edit, delete, Undo (timestamp stays locked) |
| Task-session note and rating | text, rating | edit, any UI that reads them |
| Distraction | count, time | remove, note, session link, Undo |
| Custom timer | work/process/break | Undo (one slot only) |
| Linked task | task | swap, detach |
| Session goal | text | tied to nothing, native prompt |

Surface flags
- 13-button method picker and Custom modal: too heavy.
- 5-min break overlay, Short Session modal, Session notes modal: too heavy for the task.
- Stop (native `confirm()`), Session goal (native `prompt()`): too heavy.
- Stopwatch: pulls out of context.
- Completion card Continue/Switch Task: pulls out of context.
- Review → Log Distraction: pulls out of the session.
- Today "Change subject" / "Free study": dead while a session runs.

Mental work
- Which method to use, with no guidance although exams, estimates and ratings are known.
- How long a Lobdell cycle takes (47 min) and whether the task fits.
- That break minutes land on the task clock.
- That End session and End task are different.
- Tracking distractions until the session ends, then leaving Focus to log them.

Bugs. BUG-37 to BUG-47.

Data dependencies. Writes `lobdellState_v4`, `activeTimer`, `analyticsState_v4.currentWeekSessions`, `dailyHistory`, `todosState_v4.allocation`, `timerHistory_v1` (task sessions only), `distractions_v1`, `study_custom_timer`, `pomodoroVariant`, `sessionGoal`, `timerSound`. Dead keys `sessionRatings_v1`, `lobdellSessions_v1` (read by analytics, never written). Reads F03 tasks, F11 subjects, F01/F02 for recommendation and next block.

### F05 Exams

Job. Know which exams are coming, how long remains, and have a preparation path for each one.

Top friction
- F05-1 Add exam is a 4-click form every time, nothing carried over. F05-2 Subject defaults to the first subject.
- F05-3 Three stacked blocks above the list (list ~1,400 px down at 390).
- F05-4 Native `confirm()` on delete. F05-5 Undo toast says "Changes saved".
- F05-6 Topics in a modal with an ambiguous title. F05-7 Topics cannot be renamed, reordered or restored after ×.
- F05-8 Plan is silent, F05-9 generic and identical for every subject, F05-10 goes stale on date change, F05-11 orphans on delete.
- F05-12 Not linked to Marks. F05-13 Not on Schedule or Today. F05-14 Rating feeds nothing. F05-15 No readiness number. F05-16 Three views, none says what to do next. F05-17 Touch targets. F05-18 Date entry depends on native control.

Editability

| Thing | Create-only fields that should be editable | Missing |
|---|---|---|
| Exam | rating (no re-rate or clear) | duplicate / "add another component", Undo for edits and rating |
| Topic | name | rename, reorder, bulk paste, × Undo |
| Study plan | unit has no UI | re-plan, Undo of creation |

Surface flags
- Add Exam, calendar day, Agenda ↗, Hero "Open exam", ✏️, Past ✏️: modal, too heavy (should be inline).
- 🗑️ and Past 🗑️: native confirm.
- Topics, Topic ×: too heavy / pulls out of context.
- Plan: ok but invisible.

Mental work
- Know which components exist and when the datesheet puts them.
- Judge readiness (never computed).
- Prioritise among close exams (only countdown shown).
- Turn plan steps into calendar time.
- Re-plan after moving a date.
- Re-derive marks context from F07.

Bugs. BUG-48 to BUG-56.

Data dependencies. Writes `exams_v1`, `exam_view_v1`, tasks into `todosState_v4` (`examPlanId`, `examPlanStep`). Reads `study_subjects_v1`/`allocation`. Nothing reads `exams_v1` outside F05 (not Today, Schedule, Marks, notifications).

### F06 Attendance

Job. Know at any moment whether I am above my threshold in each course, record today's classes in seconds, and learn how many I can still skip.

Top friction
- F06-1 Name, goal, baseline cannot be edited. F06-2 Goal defaults to 85, LPU is 75.
- F06-3 Check-in timetable duplicates F02. F06-4 Skip calculator needs typed remaining classes and shows a fixed ladder.
- F06-5 Native dialogs on routine tasks. F06-6 Redundant confirms. F06-7 Course cards ~966 px tall.
- F06-8 Card and day marking are parallel mechanisms (double count, BUG-61). F06-9 No "class not happening" quick action.
- F06-10 Time/room visible only after typing. F06-11 Archive Hub is a full modal. F06-12 Timetable editor is second-class. F06-13 Hard-coded colours bypass Tide Glass. F06-14 DL is absent-first. F06-15 No attendance signal elsewhere.

Editability

| Thing | Create-only fields that should be editable | Missing |
|---|---|---|
| Course | name, goal %, baseline | in-place edit, duplicate, bulk, drag (▲▼ swap only), Undo for sync and future-class edits |
| Weekly timetable slot | subject (remove + re-add), kind (no UI) | reorder, copy day |
| Make-up class | all fields | edit (delete + re-add) |
| Day check-in | per class editable | whole-day Undo without confirm |

Surface flags
- Header UNDO: dead.
- Archive Hub: too heavy for a rare action.
- Time chip, Room chip, + Add/More/Remove future classes, Sync with portal, Archive, Delete, Undo today: native dialogs.
- DUTY: modal, too heavy.
- Make-up class: heavy for five fields.

Mental work
- Count remaining classes for the skip calculator.
- Remember `CODE: Title` and retype 75 on every course.
- Pick the right row of the ladder.
- Translate "N of upcoming" into "can I skip tomorrow".
- Know that DL counts toward percentage but not "Attended".
- Compute attendance marks for F07 by hand.
- Type portal numbers to reconcile.

Bugs. BUG-57 to BUG-65.

Data dependencies. Writes `attendanceState_v1` (own timetable, dayLog, makeups). Consumes nothing from other features. No other feature reads it. Should read F02 slots, supply F07 attendance component and F05 eligibility.

### F07 Marks

Job. Get a trustworthy answer to "am I passing, what do I need on the end-term paper, and where will TGPA and CGPA land".

Top friction
- F07-1 Opens in Simple mode, hiding credits, grade, add row. F07-2 Native dialogs (5 prompts, 2 confirms).
- F07-3 Add course costs 5 clicks each. F07-4 No theory+practical or practical-only type.
- F07-5 "Out of" typed per component. F07-6 No "what do I need" without a term target.
- F07-7 SGPA/CGPA mix graded and pending courses with no label. F07-8 Improvement destroys the first attempt.
- F07-9 Inconsistent delete safety. F07-10 Two what-if tools. F07-11 Footer cites the original author's terms.
- F07-12 Blur re-renders and drops focus. F07-13 Import defaults credits to 3 and overwrites silently. F07-14 Calibrate buried. F07-15 390 px table scrolls sideways. F07-16 Copy bugs.

Editability

| Thing | Create-only fields that should be editable | Missing |
|---|---|---|
| Semester | name editable; order fixed | reorder, duplicate, delete Undo |
| Course | name; `chancesTotal` has no UI; preset changes wipe | reorder, duplicate to next term, delete Undo/confirm consistency |
| Component | all editable | delete Undo, bulk (preset replaces all) |
| Cutoffs / improve threshold | native `prompt()` only | inline table with validation |
| Scenario | name, grades (stale `cgpa`) | rename, delete Undo |
| Portal import | credits default 3, overwrites components | diff, Undo |

Surface flags
- + Semester, Delete semester, Apply preset, (change) improve threshold, Edit cutoffs, Save scenario: native dialogs.
- Advanced / Simple: hides core functions.
- Reappear/Improvement checkbox: destroys data.
- 🗑️ course and component: too light (no Undo).
- Calibrate: buried.

Mental work
- The pass rule (total ≥ 40, ETE ≥ 30%, combined test) and raw ETE marks needed.
- Reading "x more marks, y% of what's left", which aggregates all pending components.
- Choosing grade targets with no regard to the pass floor.
- Keeping weights at 100 and credits from the portal.
- Telling estimated from actual grades.
- Tracking attempts by hand.
- Splitting 30% rules for theory+practical.

Bugs. BUG-66 to BUG-83 (LPU rule discrepancies B1 to B18, listed in full below).

Data dependencies. Writes `marksState_v1`. Reads nothing from other features. Should read F06 attendance %, F05 exam dates, F11 subjects.

### F08 Flashcards

Job. Turn what I just studied into cards in seconds, clear each day's due cards quickly, and see what is coming.

Top friction
- F08-1 Cards cannot be edited. F08-2 Cards cannot move between decks. F08-3 "+ Add flashcard" always targets the first subject.
- F08-4 Add form hides after each save. F08-5 No bulk add or import.
- F08-6 Same first interval for every rating, Again not requeued (BUG-85). F08-7 No Undo for a rating.
- F08-8 Completion screen empty. F08-9 No global start-review shortcut. F08-10 Capture needs exact syntax, no Undo.
- F08-11 No link to exams or notes. F08-12 Forecast labels and not interactive. F08-13 Deck list shows front only. F08-14 Review and add are modals.

Editability

| Thing | Create-only fields that should be editable | Missing |
|---|---|---|
| Card | front, back, deck | edit UI, move, duplicate, bulk (move/delete/suspend/reset), rating Undo |
| Deck | name = subject code | rename, create (lives in F11), colour |
| Review session | n/a | rating Undo |

Surface flags
- Review queue, + Add flashcard, Deck row: modal (form inside modal), too heavy.
- Card row click: dead.
- Forecast day cells: non-interactive.
- Quick capture `card …`: no Undo, palette does not create cards.

Mental work
- Pick the deck by hand.
- Type `card CSE205 | … | …` exactly.
- Know which topics matter for exams.
- Decide Again/Hard/Good/Easy with no guidance.
- Estimate weekly review load from the 7-day strip.
- Copy note content in by hand.
- Remember an Again card does not return in the session.

Bugs. BUG-84 to BUG-89.

Data dependencies. Writes `studypro_v7_srs`. Reads F11 subjects. Read by F01 (due count, capture), `reviewcraft.js` forecast. Does not read `exam.topics` (F05), notes (F10) or write a review log for F09.

### F09 Analytics

Job. See at a glance whether I am behind this week, on which subjects, learn when I study best, and share a weekly report.

Top friction
- F09-1 Subject Health labels are absolute (BUG-92). F09-2 Four weekly targets disagree (BUG-94). F09-3 This vs Last Week compares partial with full week (BUG-93).
- F09-4 Four stores feed four charts (BUG-90). F09-5 Eight stacked cards, answer below the fold. F09-6 Heatmap has no summary or empty state.
- F09-7 Log study time ejects the user to Today. F09-8 No backdating. F09-9 Manual log has no Undo.
- F09-10 Export is a CSV of one week. F09-11 Native confirm on week reset. F09-12 Three streak implementations. F09-13 Chart units change without a legend.

Editability

| Thing | Create-only fields that should be editable | Missing |
|---|---|---|
| Study session / manual log | subject, duration, time | edit, delete, Undo, date on create |
| Weekly review | archived per week | history, Undo |
| Weekly goals / daily targets | editable | Undo |
| Deadline (analytics card) | edit not found | edit |

Surface flags
- Log study time (three places): full tab switch, too heavy.
- Week card click, Open schedule: pull out of context.
- Subject Health row: dead.
- Weekly Review at page bottom: too far down.

Mental work
- Hours owed per subject; which weekly target is real; prorating week-over-week; reading best study time from the heatmap; retyping numbers in the weekly review; remembering the log syntax; reconciling three streaks.

Bugs. BUG-90 to BUG-98.

Data dependencies. Writes `analyticsState_v4`, `weeklyGoals`, `studypro_v7_session_history`, `hourlyStudyData_v1`. Reads F11 targets, `allocation.studied`, F01 `studyStreak`, F04 `lobdellSessions_v1` (never written), `studypro_v7_deadlines`, F08 due counts, F03 done counts.

### F10 Logs

Job. Correct the record when it is wrong and close each day and week with a short review.

Top friction
- F10-1 Sessions are read-only (largest gap). F10-2 Notes cannot be edited and are not linked.
- F10-3 Reviews are blank forms with no archive. F10-4 Weekly rollover is manual, native confirm, and prunes history to 14 days.
- F10-5 Distraction counter has no undo, reason or hour view.

Editability

| Thing | Create-only fields that should be editable | Missing |
|---|---|---|
| Session / manual log | duration, subject, time | edit, delete, Undo |
| Note | text, subject | edit, pin, tags, session link |
| Daily review | wentWell, toImprove | edit after save, list of past reviews |
| Weekly review | all | per-week archive |
| Distraction | count, time | decrement, reason, Undo |

Surface flags
- Log study time: jumps to Today.
- Weekly Review: placed at page bottom.
- Daily review modal: acceptable but blank.

Mental work. Retype the week's numbers; remember `logged 40m CSE205` syntax and that dates cannot be given; interpret a bare distraction count.

Bugs. See BUG-90 to BUG-98 (shared with F09) and BUG-97.

Data dependencies. Writes `quickNotes_v1`, `dailyReviews_v1`, `lastDailyReview`, `distractions_v1`, `timerHistory_v1` (read). Reads session stores from F04/F09, subjects from F11.

### F11 Settings and first-run

Job. Get a term set up in under a minute and change any of it later without breaking the planner, losing history, or hunting for the control.

Top friction
- F11-1 Subjects are strings copied into each feature (BUG-99, BUG-100). F11-2 Rename costs the week's progress.
- F11-3 Save reloads the whole page after 300 ms. F11-4 Save button hidden until the first edit.
- F11-5 No subject colour in Settings. F11-6 Paste replaces the draft. F11-7 Silent cleaning on Save. F11-8 Colour follows list position.
- F11-9 Three weekly totals disagree. F11-10 Native dialogs on Import, Reset, Clear. F11-11 Import has no preview.
- F11-12 Daily goal edit is a full navigation. F11-13 Duplicate controls (reduce motion, theme, reminders). F11-14 Smart features described, not shown.
- F11-15 "Theme applied" toast noise. F11-16 Search by label only. F11-17 "Refresh List" leaks mechanism. F11-18 First run is a detour to the full Settings page.

Editability

| Thing | Create-only fields that should be editable | Missing |
|---|---|---|
| Subject | code (destructive), colour (no field), id (none) | reorder (list position drives colour and default), duplicate, append-paste, Undo that survives navigation |
| Daily/weekly goals, timings, toggles | all editable | Undo (only Reset has it), "set all weekdays" |
| Section layout | order drag-only | keyboard and touch move |
| Backup | n/a | in-app undo of import |

Surface flags
- Today "Add subjects" and toast Open: full view, too heavy for first run.
- Daily goal pencil: full view.
- Save subjects: page reload.
- Import Data, Reset Settings, Clear All Data: native dialogs.
- Drag handle: weak for touch and keyboard.
- Refresh List, Refresh Layout, Manage Subjects: dead weight.
- Export Calendar, Weekly Report, Print Schedule, Stopwatch: wrong group (belong to F02, F09, F04).

Mental work
- Which of three weekly numbers is real.
- Weekly hours from nothing (credits, exams and last week's actuals are not offered).
- Typing subject names identically in Attendance, Marks, Exams.
- That rename erases the week's progress.
- Which controls save on blur and which need Save plus reload.
- Which of five reminder controls matters.
- Whether Reset also resets smart and accessibility toggles (it does not).
- That notification permission lives under the header bell.

Bugs. BUG-99 to BUG-107.

Data dependencies. Writes `study_subjects_v1`, `subjectColors_v1`, `settings_v4`, `smartFeatures_v5`, `accessibilitySettings_v5`, `theme`, `fontSize`, `viewMode`, `v8_nav_prefs`, `sectionLayout_v1`, `allocation` (derived). Backup covers 47 keys. Consumed by F01, F03, F04, F05, F08, F09, F10 as string copies. Not linked to F02, F06, F07.

### F12 Global navigation

Job. Switch sections, reorder or hide them, reload to the last view, and reach anything by keyboard, palette, Hub search or deep link.

Top friction
- F12-1 Palette unreachable by touch (BUG-5). F12-2 Default selection "Daily review", duplicate Navigation groups.
- F12-3 Palette has no capture actions, subjects or deep targets. F12-4 Keyboard help stale and partial.
- F12-5 Hidden section targeted traps the user in a native `confirm()` (BUG-6). F12-6 Arrange panel closes after each move (BUG-7).
- F12-7 Hub search needs ArrowDown, stays open (BUG-8), duplicates the palette. F12-8 Deep links cover few targets.
- F12-9 Notification bell and sync dot are dead ends unpaired. F12-10 Reload restores tab but not inner state. F12-11 Labels do not match code ("Settings" = `more`, key `M`).

Editability

| Thing | Create-only fields that should be editable | Missing |
|---|---|---|
| Section prefs | order, hidden flag | drag, keyboard move, bulk, Undo on Hide, inline re-enable |
| Theme mode | cycles dark/light only | System in header |
| Last view | computed, locked | inner state |

Surface flags
- Click a greyed section: native `confirm()`.
- Arrange: breaks after each action.
- Notification bell: dead end when unpaired.
- Palette: missing on touch.
- Hub Search: duplicates palette.
- `?` shortcuts: full dialog for a reference card, stale.

Mental work. Remember where sections live; the capture grammar; that Enter needs ArrowDown in Hub search; that `P/R/M` keys exist; which hidden sections can be re-enabled.

Bugs. BUG-5 to BUG-11.

Data dependencies. Writes `v8_last_tab`, `v8_last_sub_*`, `v8_nav_prefs`, `theme`. Reads F11 section layout. Hub: `hub-idx-study`, `__sync_device_v1`, `push-client.js`, `sw.js`.

Other measured F01/F12 behaviors (no video)

| Behavior | Result |
|---|---|
| Deep links | `#start` starts the recommendation at once. `#capture?q=` fills and previews. `#review`, `#plan`, `#more`, `#today` route. `#subject=mth166` starts a session. `#marks`, `#exams` ignored |
| Number keys | `1`–`6` Schedule, Todos, Timer, Attendance, Analytics, Settings. `D` Today, `L` Timer, `T` Todos + focus add box, `P`/`R`/`M` last section. No key reaches Exams, Marks, Flashcards, Logs |
| Today cards | Up next, Open tasks, Review queue each one click to their feature. Goal pencil → Settings. Heat cells do nothing |
| Capture while session runs | `mth` + Enter routes to Timer with "existing focus session is running" |

## Native dialogs

30 functions (15 `confirm()`, 17 `prompt()` sites counting `addLink` twice, 0 `alert()`) from `expect/convenience.md`, checked against the audits. Line numbers refer to `outputs/Study-Schedule-Pro.html`; fix in `src/`. "Replace with" follows the product rule (named in-app dialog with cancel, or Undo toast with no dialog).

| Function | Trigger | Feature | Kind | Line | Replace with |
|---|---|---|---|---|---|
| studyImportData | Settings → Import Data, after choosing a file | F11 | confirm | 289 | Named dialog with preview, merge/replace, 30 s Undo |
| studyClearAllData | Settings → Clear All Data (type DELETE) | F11 | prompt | 301 | Named dialog listing what is lost, download first |
| resetSettings | Settings → Reset Settings | F11 | confirm | 30633 | Named dialog listing what resets, Undo toast |
| resetWeek | Schedule → Reset Week (after summary modal) | F02 | confirm | 20221 | One named dialog with scope list, Undo toast |
| addLink | Task links. No caller found (likely dead) | F03 | prompt ×2 | 20791, 20799 | Remove or inline field |
| addSubtask | Task row 📋 button | F03 | prompt | 21464 | Inline "+ step" field |
| initializeKeyboardShortcuts | Keyboard path to delete a todo | F03 | confirm | 24312 | Delete + Undo toast |
| createCustomTemplate | Tasks → save custom template | F03 | prompt | 27497 | Named dialog (name, choose tasks) |
| deleteCustomTemplate | Tasks → remove custom template | F03 | confirm | 27534 | Delete + Undo toast |
| clearArchive | Tasks → Archive → Clear All | F03 | confirm | 28319 | Undoable bulk delete |
| lobdellStop | Timer tab → Stop while running | F04 | confirm | 22898 | Stop + Undo toast |
| editSessionGoal | Timer/Focus → session goal | F04 | prompt | 28064 | Inline edit field |
| deleteExam | Exams → delete on a card | F05 | confirm | 26680 | Delete + Undo toast (already exists) |
| ttEditRoom | Attendance timetable → edit room | F06 | prompt | 31070 | Inline text input in chip |
| ttEditTime | Attendance timetable → edit start time | F06 | prompt | 31082 | Inline time input in chip |
| ttUndoDay | Attendance → Undo today / day | F06 | confirm | 31308 | Undo toast, no dialog |
| syncSubjectWithUMS | Attendance → Sync with portal | F06 | prompt | 31602 | Three-field popover with before/after preview |
| addFutureClasses | Attendance → add future classes | F06 | prompt | 31766 | Stepper or derived from F02 |
| removeFutureClasses | Attendance → remove future classes | F06 | prompt | 31808 | Stepper |
| archiveSubject | Attendance → archive course | F06 | confirm | 31858 | Archive + Undo toast |
| deleteSubject | Attendance → delete course (toast Undo also fires) | F06 | confirm | 31870 | Delete + Undo toast only |
| deleteArchivedSubject | Attendance → Archive Hub delete | F06 | confirm | 31902 | Delete + Undo toast only |
| marksScenarioSave | Marks → save what-if scenario | F07 | prompt | 25439 | Inline name field |
| showAddSemesterModal | Marks → + Semester | F07 | prompt | 25630 | Inline "Term N" row, Undo toast |
| deleteSemester | Marks → delete semester | F07 | confirm | 25645 | Delete + Undo toast |
| applyComponentPreset | Marks → pick a component preset | F07 | confirm | 25815 | Apply + Undo toast |
| changeMarksThreshold | Marks → improvement threshold | F07 | prompt | 25822 | Inline stepper |
| editCutoffs | Marks → edit grade cutoffs | F07 | prompt | 25833 | Inline 7-field table with validation |
| applyImportMarks | Marks → apply portal paste, new semester name | F07 | prompt | 25965 | Inline name in import dialog |
| showGradeEditor | Marks → enter grade. No caller found (likely dead) | F07 | prompt | 29114 | Remove |
| v8GoSub | Navigating to a section that is switched off (palette, Hub search) | F12 | confirm | 34650 | Inline "Turn back on" chip or auto re-enable with Undo |

Counts by feature: F06 9, F07 8, F03 7 (`addLink` counted twice), F11 3, F04 2, F02 1, F05 1, F12 1. `addLink` and `showGradeEditor` appear once in the file and are probably dead code. Confirm before spending effort.

## LPU marks rule discrepancies

Authoritative rules are in CLAUDE.md. All 18 come from the F07 audit (`B1`–`B18`). B1 to B8 are direct rule violations. Items marked "unconfirmed" in CLAUDE.md stay as current behavior and need a question to the user.

| ID | Discrepancy | Repro or evidence |
|---|---|---|
| B1 | Pass rule does not gate the grade. `deriveGradeFromMarks` and `marksEffectiveGrade` use only the cutoff table | Data Structures with Att 5/5, CA 22/25, MTE 16/20, ETE 3/50 gives total 46. Editor says "FAIL — back (ETE 6%)" while the row shows grade C and SGPA/CGPA read 5.00. MTH166 with ETE 20/100 (total 54) shows FAIL yet counts as B (SGPA 6.00). Should be E |
| B2 | Total 35–39 earns D. The default D cutoff is 35, but any pass needs total ≥ 40 and E applies below | Default cutoffs |
| B3 | Cutoff defaults differ from the rules | App: O 90, A+ 80, A 65, B+ 59, B 50, C 40, D 35. Rules: O 91, A+ 81, A 71, B+ 61, B 51, C 46, D 40. A student at 65–70 sees "A" but the rules say B+ |
| B4 | Grades G (backlog) and I (incomplete) do not exist. The E → F → G progression is not implemented | E and F both 0 with no state change after attempts run out. `marksAttemptKind` treats E and F alike. Grade options are O…F plus S |
| B5 | Theory+practical is not modelled | `marksIsEndComp` matches both "End Term" and "Practical End Term", so `marksPassFailVerdict` pools theory ETE and practical ETE into one `etePct`. The rule needs the theory rules AND end-term practical ≥ 30% separately, with MTE excluded from the practical. On reappear/improvement the MTE weight is folded into every end component, including the practical ETE |
| B6 | "ETE + MTE combined" always uses weightage pooling (`combinedPct`). CLAUDE.md needs a raw-vs-weightage setting and a label of the method in use | Neither exists |
| B7 | "Target to show is whichever rule needs more marks" is not implemented | `marksNeededForGrade` returns only the cutoff. The planner never raises the target to cover the 40-total or 30%-ETE floor |
| B8 | Improvement does not keep the better attempt and does not store the first attempt | `toggleReappearMode` nulls ETE scored/total. A worse retake (ETE 10/100 vs 20/100) moved B → C. No attempt history, `chancesUsed` stays 0. Attempt total is a hard-coded 5 (unconfirmed) with no UI to change `chancesTotal` |
| B9 | Planner can plan a fail | Three courses (4 + 4 + 2 credits) with 8.0 target: plan says O for both big courses and "already on E, no push needed" for the 2-credit lab with no marks entered. A pending course is treated as E |
| B10 | Saved scenarios keep a stored `cgpa` that never updates, so the compare table goes stale. They reference course ids and silently drop deleted ones | Save scenario, change marks, reopen |
| B11 | `editCutoffs` replaces the whole cutoff object with only the parsed keys | Omit "O" and `deriveGradeFromMarks` skips it, so nobody can get O. No monotonic or range check |
| B12 | Portal import hard-codes credits to 3 for new courses and silently replaces the component list of a matching course | Hand-entered marks lost, no Undo |
| B13 | Improvement toggle removes the course from SGPA/CGPA while its retaken ETE is empty | CGPA jumps by the whole course (observed "—" for a lone course) |
| B14 | The "R" reappear checkbox and `reappearMode` are separate. E/F grade sets one and not the other | Overview "Reappear" count and editor disagree |
| B15 | Component-type detection by regex fails on "End-Term", "Mid-Term", "Practical" (no "end term") and unusual portal labels, so they count as plain CA with full weight | Practical-only courses depend on the exact label "Practical End Term" |
| B16 | Rounding uses `toFixed(2)` (round-half-up on binary floats). Unconfirmed in CLAUDE.md, so kept, but nothing tells the user which rule applies | SGPA/CGPA display |
| B17 | Copy bugs | "If you improvement this", "FAIL — back", "0.0/0 in" on a pending course |
| B18 | Subject names with ":" are split for the code. A name without ":" uses the whole string as its "code" in planner messages | Planner messages |

Related confirmed gaps from the same audit that CLAUDE.md lists as unconfirmed and that the app should not silently change. GPA rounding vs truncation (B16), grade at non-integer boundaries, number of reappear attempts (B8), the 30% rule on retake papers, and retakes for practical subjects. Keep current behavior and ask the user.

## Bugs

IDs are stable. Severity. critical = data loss or a wrong LPU result shown as fact; major = broken or misleading capability; minor = cosmetic, edge case or code-read only. "Src" gives the audit's own ID.

| ID | Feature | Repro | Severity | Src |
|---|---|---|---|---|
| BUG-1 | F01 | `logged 300m cse205` on Today. Goal ring updates, hero still says "CSE205 · 5.0h behind" until Analytics or reload (`v8Render` scrapes hidden v7 widget) | major | F01-B1 |
| BUG-2 | F01 | `logged 45m cse205`. Ring shows 45m but sessions 0 and streak 0 | minor | F01-B2 |
| BUG-3 | F01 | Deadline weight reads `studypro_v7_deadlines`, not `exams_v1` or task due dates. Signal is inert with default data | major | F01-B3 |
| BUG-4 | F01 | Card hint says 30/12/5 min, bare-subject capture starts 47 min | minor | F01-B4 |
| BUG-5 | F12 | At 390 px `#studyCommands` is `display:none`. Palette unreachable by touch (30 s timeout in script) | major | F12-B1 |
| BUG-6 | F12 | Palette "Go to Exams" with Exams hidden shows native confirm, cancel lands on Schedule | major | F12-B2 |
| BUG-7 | F12 | Arrange panel collapses after each Move/Hide click | minor | F12-B3 |
| BUG-8 | F12 | Hub search: Enter does nothing until ArrowDown. Overlay stays open after navigation | minor | F12-B4 |
| BUG-9 | F12 | Duplicate "Navigation" groups in palette with mixed icon styles. Stale descriptions ("47-minute focused study") | minor | F12-B5 |
| BUG-10 | F12 | `#marks`, `#exams` hashes ignored silently. `#start` and `#subject=` start timers with no confirm | minor | F12-B7, F01-3 |
| BUG-11 | F12 | Keyboard help omits `P/R/M`. `T` documented as "Add New Todo" but also navigates | minor | F12-B6 |
| BUG-12 | F02 | Seed 5 blocks, click Planner. 18 empty hour rows (`showDailyPlanner` reads `scheduleData['Tuesday']`, wrong shape) | major | S-1 |
| BUG-13 | F02 | `markBlockFollowed` and `#scheduleAccuracyDisplay` have no UI. `scheduleAccuracy_v1` can never be written | major | S-2 |
| BUG-14 | F02 | Edit and Save a day deletes unrelated skips, adjustments and buffer choices (verified) | critical | S-3 |
| BUG-15 | F02 | Copy Monday to Wednesday destroys Wednesday's blocks with no confirm or Undo | major | S-4 |
| BUG-16 | F02 | Skip on a non-class block changes nothing on screen but persists, and ICS omits the block | minor | S-5 |
| BUG-17 | F02 | Skip and adjust keyed `day-index` with no date. A skip recurs every week until Reset Week | major | S-6 |
| BUG-18 | F02 | Buttons disable at ±30 while `adjustSlot` clamps at ±60 | minor | S-7 |
| BUG-19 | F02 | Adjusted time never displays (row shows original + "(+30m)"). ICS ignores adjustments | major | S-8 |
| BUG-20 | F02 | ICS exports one weekday on its next date (Monday on Tue 22 Dec gives 28 Dec), random UIDs, floating times, no recurrence. Two entry points | major | S-9 |
| BUG-21 | F02 | Skipping a class turns it into "Study Time" and loses the class name | minor | S-10 |
| BUG-22 | F02 | Overlapping blocks (even class on class) save silently | minor | S-11 |
| BUG-23 | F02 | Reset Week ends in native confirm, wipes subject progress, session log and reflection, no Undo | major | S-12 |
| BUG-24 | F02 | Esc, backdrop or × discards the typed draft in the edit modal | minor | S-13 |
| BUG-25 | F02 | At 390 px time fields truncate ("09:00 A") and timeline sits below the agenda | minor | S-14 |
| BUG-26 | F02 | Weekly study total counts only `study` blocks. Week strip counts all, so the two numbers disagree | minor | S-15 |
| BUG-27 | F03 | More filters → CSE205 chip lights up, toast says "Showing CSE205", list unfiltered (`renderTodos` ignores `currentSubjectFilter`) | major | F03 BUG-1 |
| BUG-28 | F03 | Dependency picker does nothing (string vs numeric id compare in `setTodoDependency`). Archived/deleted dependency treated as unblocked | major | F03 BUG-2 |
| BUG-29 | F03 | Reminders, progress percent and links cannot be created (`setTodoReminder`, `setTodoProgress`, `addLink` have no caller). Reminder is a `setTimeout` lost on reload | major | F03 BUG-3 |
| BUG-30 | F03 | Apply "Daily Practice" template and drag a row. Fractional ids make `handleDrop` do nothing | minor | F03 BUG-4 |
| BUG-31 | F03 | Enter on a title alone creates a Study task with subject "Other", invisible to subject-hour accounting | major | F03 BUG-5 |
| BUG-32 | F03 | Custom template saves "first 5 open tasks". Same-name templates delete the wrong stored copy | minor | F03 BUG-6 |
| BUG-33 | F03 | Bulk archive toast reads "1 tasks archived" | minor | F03 BUG-7 |
| BUG-34 | F03 | Restore in Archive modal closes and reopens it each time, resetting scroll | minor | F03 BUG-8 |
| BUG-35 | F03 | Weekly recurrence with no date anchors to today with no way to see or change the weekday | minor | F03 BUG-9 |
| BUG-36 | F03 | Subtask ✕ has no Undo or confirm, next to the checkbox | minor | F03 BUG-10 |
| BUG-37 | F04 | Focus → More timers → Custom → Apply. Toast "Custom timer applied!" but session stays "Ready" (`applyCustomTimer` never returns true) | major | F04-B1 |
| BUG-38 | F04 | First distraction on a fresh install is lost on reload (`date: null` treated as stale) | major | F04-B2 |
| BUG-39 | F04 | Esc with palette open inside Focus exits Focus and leaves palette open | minor | F04-B3 |
| BUG-40 | F04 | Palette query "distract" ranks "Enter Focus Mode" above "Log Distraction" | minor | F04-B4 |
| BUG-41 | F04 | Break phase time counts on the task clock, inflating `allocation` | major | F04-B5 |
| BUG-42 | F04 | "End session" leaves task stopwatch running. "End task" leaves countdown running | major | F04-B6 |
| BUG-43 | F04 | Completion card shows "0m logged" (uses `todo.timeSpent`, not live elapsed) | minor | F04-B7 |
| BUG-44 | F04 | Completion card's 10 s auto-timer calls `stopTimer`, which can open the Short Session modal over Todos | minor | F04-B8 |
| BUG-45 | F04 | `showSessionRatingModal`/`saveSessionRating` dead. `sessionRatings_v1` and `lobdellSessions_v1` exported but never filled. Analytics focus quality reads the empty key | major | F04-B9 |
| BUG-46 | F04 | Session notes and ratings stored but shown nowhere | minor | F04-B10 |
| BUG-47 | F04 | Today "Change subject" while a session runs silently does nothing | minor | F04-B11 |
| BUG-48 | F05 | Plan on an exam 21 days out, change date to 30 days. Task due dates unchanged, Plan says "already exists" | major | F05-1 |
| BUG-49 | F05 | Plan, then delete the exam. 4 tasks remain with a dead `examPlanId` | major | F05-2 |
| BUG-50 | F05 | A rating cannot be changed or cleared once set | minor | F05-3 |
| BUG-51 | F05 | Topics have no rename or reorder. × has no Undo | minor | F05-4 |
| BUG-52 | F05 | Topics modal title "Topics for MTH166 Exam" does not name the type | minor | F05-5 |
| BUG-53 | F05 | Delete uses native `confirm()`. Undo toast reads "Changes saved" with no exam name | minor | F05-6, 7 |
| BUG-54 | F05 | Exam under 7 days gets one task due today even at 6 days | minor | F05-8 |
| BUG-55 | F05 | At 390 px the typed date input stayed empty in emulation (likely emulation only, needs real device) | minor | F05-9 |
| BUG-56 | F05 | Plan silently adopts hand-made tasks with identical text and date | minor | F05-10 |
| BUG-57 | F06 | Header UNDO permanently disabled (`enableAllUndoButtons` never called) | major | F06-1 |
| BUG-58 | F06 | Sync with portal rebuilds duty history and orphans day records that point at it (code read, not reproduced) | major | F06-2 |
| BUG-59 | F06 | Sync sets `total = del` and keeps `futureTotal`, inconsistent with `addFutureClasses` (code read) | minor | F06-3 |
| BUG-60 | F06 | Sync, "+ More", "− Remove" have no Undo and no preview. A typed `5/12/1` silently replaces numbers | major | F06-4 |
| BUG-61 | F06 | Card PRESENT/ABSENT writes history without `day`/`slot`, then "Attended all" adds the class again (code read) | major | F06-5 |
| BUG-62 | F06 | `kind` (Lecture/Practical/Tutorial) cannot be set for weekly classes, only make-ups | minor | F06-6 |
| BUG-63 | F06 | Undo day uses `confirm()` with no toast Undo | minor | F06-7 |
| BUG-64 | F06 | Archive and Delete fire a native confirm and an Undo toast (redundant, confirmed) | minor | F06-8 |
| BUG-65 | F06 | Course names without ":" show the whole name in the rail and break its width | minor | F06-9 |
| BUG-66 | F07 | Pass rule does not gate the grade (see B1) | critical | B1 |
| BUG-67 | F07 | Total 35–39 earns D (B2) | critical | B2 |
| BUG-68 | F07 | Cutoff defaults differ from LPU bands (B3) | critical | B3 |
| BUG-69 | F07 | G and I grades missing, E → F → G not implemented (B4) | major | B4 |
| BUG-70 | F07 | Theory+practical not modelled, practical ETE ≥ 30% not checked (B5) | critical | B5 |
| BUG-71 | F07 | No raw-vs-weightage setting or label for ETE+MTE (B6) | major | B6 |
| BUG-72 | F07 | Target not the larger of the rules (B7) | major | B7 |
| BUG-73 | F07 | Improvement discards first attempt and does not keep the better (B8) | critical | B8 |
| BUG-74 | F07 | Planner can plan a fail, pending treated as E (B9) | major | B9 |
| BUG-75 | F07 | Scenario `cgpa` goes stale (B10) | minor | B10 |
| BUG-76 | F07 | `editCutoffs` drops omitted grades, no validation (B11) | major | B11 |
| BUG-77 | F07 | Import defaults credits to 3 and overwrites components silently (B12) | major | B12 |
| BUG-78 | F07 | Improvement toggle drops the course from SGPA/CGPA (B13) | major | B13 |
| BUG-79 | F07 | Reappear flag and mode are two states (B14) | minor | B14 |
| BUG-80 | F07 | Component-type regex misses "End-Term", "Mid-Term", "Practical" (B15) | major | B15 |
| BUG-81 | F07 | Rounding rule unlabeled (B16, unconfirmed) | minor | B16 |
| BUG-82 | F07 | Copy bugs "If you improvement this", "FAIL — back" (B17) | minor | B17 |
| BUG-83 | F07 | Names without ":" used whole as code (B18) | minor | B18 |
| BUG-84 | F08 | Add card, open deck, click row or ×. No editor exists | major | F08 #1 |
| BUG-85 | F08 | New card shows "1d" for Again/Hard/Good/Easy (`Math.max(1,…)` in review.py). Again does not requeue | major | F08 #4 |
| BUG-86 | F08 | After Save, focus goes to "Review", not the front field | minor | F08 #5 |
| BUG-87 | F08 | Ctrl+K palette "Quick capture" with `card …` stores 0 cards (capture bar works) | minor | F08 #6 |
| BUG-88 | F08 | Forecast reads "1 cards due" and labels tomorrow by weekday | minor | F08 #3 |
| BUG-89 | F08 | Closing a review mid-way reopens from the first still-due card, queue order not stable | minor | F08 #7 |
| BUG-90 | F09 | Seed or log 40m, open Analytics. "Peak productivity: —". `renderBestHoursChart` reads only `hourlyStudyData_v1`, written by timer runs | major | F09 #1 |
| BUG-91 | F09 | `logged 40m CSE205 yesterday` fails with "Unknown subject". Entries land in the current hour | major | F09 #2 |
| BUG-92 | F09 | All subjects Critical at 25% on day 2 (`healthFor` ratio only) | major | F09 #3 |
| BUG-93 | F09 | This Week vs Last Week shows −14.0h with 2 days elapsed | major | F09 #4 |
| BUG-94 | F09 | Weekly target shown as 50, 56, 37 and 30 h on one screen | major | F09 #5 |
| BUG-95 | F09 | Streak ring reads 0 with seeded `studyStreak` 2 (different rules) | major | F09 #6 |
| BUG-96 | F09 | `addSession` prunes `dailyHistory` to 14 days. The 5-week calendar silently loses older data | major | F09 #7 |
| BUG-97 | F10 | `resetWeek` clears weekly sessions and review with no archive, native confirm | major | F09 #8 |
| BUG-98 | F09 | Seeded or upgraded sessions miss heatmap, ring and avg-session stats until a one-time backfill (not confirmed with real data) | minor | F09 #9 |
| BUG-99 | F11 | Rename CSE205 → CSE205A. Task, exam, attendance, marks, deck and notes keep the old code. Analytics shows 0.0h/6h | critical | F11-B1 |
| BUG-100 | F11 | Delete a subject. Tasks, decks and exams keep the old text. Colour falls back to grey. No stable id | major | F11-B2 |
| BUG-101 | F11 | Subject colour cannot be changed (`setSubjectColor` has no caller) | major | F11-B3 |
| BUG-102 | F11 | Removing MTH166 changes three other subjects' colours (index-based palette) | major | F11-B4 |
| BUG-103 | F11 | Paste wipes the draft. Save silently drops duplicates, blanks and "Other" | major | F11-B5 |
| BUG-104 | F11 | Two reduce-motion checkboxes with separate state | minor | F11-B6 |
| BUG-105 | F11 | Reset Settings leaves smart features and high contrast. Toast reads "Changes saved" | major | F11-B7 |
| BUG-106 | F11 | Filled daily-goal field does not select on click, typing appends ("86") and errors | minor | F11-B8 |
| BUG-107 | F11 | "AI suggests breaks" label is wrong (fixed 45/90/120 min thresholds) | minor | F11-B9 |

Counts. 107 bugs. Critical 7 (BUG-14, 66, 67, 68, 70, 73, 99), major 49, minor 51. By feature. F07 18, F02 15, F04 11, F03 10, F05 9, F06 9, F11 9, F09 8, F12 7, F08 6, F01 4, F10 1.
