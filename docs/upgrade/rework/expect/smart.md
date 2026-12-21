# Expectations: smart and automatic behaviors

Scope is local, deterministic heuristics only. No network, no external AI, no paid APIs.
Evidence comes from `outputs/Study-Schedule-Pro.html` (read-only) and the v7/v8 engines inside it.

## What the app already does

| Piece | Where | Notes |
|---|---|---|
| Quick-capture parser | `parseCapture`, `parseDue`, `parseDuration`, `resolveSubject` | Handles `mth 30`, `phy: task due tue !high`, `logged 45m mth`, `card mth \| front \| back`. Subject aliases supported. No time of day, no recurrence, no `#tags`. |
| Next-subject ranking | `v7SmartEngine` | Weights `deficit .40, recency .20, timeFit .15, deadline .25`, hard-coded. Reason chips shown on Today. Manual subject overrides it. |
| SRS | `srsRate` | SM-2 simplified (ef, interval, reps, lapses). Previews Again/Hard/Good/Easy intervals. |
| Attendance | `attendanceProjection` | Shows "Can miss N classes" or "Attend N consecutive classes", plus next-class attended/missed percentages. |
| Marks | `marksAllocateTargets`, `requiredPct` | Grade targets per component, CGPA/SGPA targets, retake planning, what-if scenarios. |
| Exam plan | `createExamStudyPlan` | Four fixed offsets (7/5/3/1 days) as todos. Idempotent per exam. |
| Weekly pace | `recoveryPlan` | "You're X behind. Study Y extra per day." |
| Reminders | `checkNotifications`, `setTodoReminder` | Block-start reminders by minute match. Todo reminders use `setTimeout`. |
| Break nudges | `smartFeatures.adaptiveReminders` | Fixed 45/90/120 min thresholds. The UI labels it "AI", which is untrue and should be reworded. |

## Expectation table

| ID | Area | Feature IDs | Expectation | Meets | What's missing | Local heuristic sketch | Priority |
|---|---|---|---|---|---|---|---|
| ES-1 | Capture | F01, F03, F12 | Natural-language capture: "revise DBMS ch3 tomorrow 7pm 45m every mon" | Partly | Parser has no clock time, no recurrence phrase, no "next fri / in 3 days / end of week", no `#tag`, no `@room`. No live preview chips showing what was understood. Preview exists only after `/`. | Extend token pipeline with ordered regex passes (time, recurrence, relative dates, duration), each emitting a chip the user can click to correct before Run. | must |
| ES-2 | Capture | F01, F03 | Parsed result is shown, editable and undoable before commit | Partly | Preview exists for slash capture, but chips are not individually editable and the Add path has no undo toast. | Render chips as inline editable tokens. Add scoped undo on commit. | must |
| ES-3 | Planning | F02, F03, F01 | "Fit my tasks into free gaps": auto-place tasks and revision into open timetable time (Motion, Reclaim) | Not at all | No free-gap finder, no task-to-slot placement beyond manual `planned` assignments. | Compute free intervals = waking window minus slots minus attendance classes. Greedy fill by priority score and estimate. Show as a proposed plan the user accepts per block or all at once. | must |
| ES-4 | Planning | F02, F03 | Conflict detection: overlapping slots, exam vs class, task due on a no-study day | Not at all | No overlap check in the weekly editor, no warning when a slot overlaps a class or a custom day. | Sort intervals per day and flag pairs with start < prior end. Inline amber badge with "keep both / shift". | should |
| ES-5 | Prioritization | F01, F03 | Deadline-aware task ranking with a visible score | Partly | Subject ranking uses deadlines. Task order does not combine due date, estimate, priority and dependency. Weights are fixed and hidden. | `score = w1*urgency(due-now vs estimate) + w2*priority + w3*blocked? + w4*aging`. Show "Why this order" popover. Weights editable in Settings, with Reset. | must |
| ES-6 | Prioritization | F01 | Explainable "next up" with reasons the user can override | Fully | Reason chips and manual subject exist. Missing only a link from each chip to the numbers behind it. | Tap a chip to see its term and weight. | could |
| ES-7 | Exams | F05, F03 | Revision plan driven by exam date, topics, subject weakness and free time | Partly | Plan is four fixed tasks. It ignores topic count, days left beyond 7, marks risk, free-gap capacity and the Topics checklist. Cannot be re-planned if the date moves. | Spread unchecked topics over days left, weight by weakness (low marks or low review ratings), cap by daily free minutes from ES-3. Offer "Re-plan" when the exam date edits, keeping done items. | must |
| ES-8 | Exams | F05, F01 | Exam countdown drives Today (taper new work, raise revision share inside 7 days) | Partly | Cards go urgent at 3 days and soon at 7. The allocation does not change. | Add `examWindow` boost to the deadline term. Show "Exam mode: revision first" banner with off switch. | should |
| ES-9 | SRS | F08 | Spaced repetition with modern scheduling (FSRS-style) | Partly | SM-2 simplified: no retrievability model, no target retention, fixed ladder (1d, 3-4d). Hard is 0.6x and Easy 1.3x with no tuning. No fuzz, so cards cluster on the same day. No daily new/review caps. | Implement a light FSRS-4.5 step (stability, difficulty, power-law retrievability) with default weights, a "desired retention" setting (default 0.9), and interval fuzz. Keep `ef/interval/reps/due` fields written so old reads work. | should |
| ES-10 | SRS | F08, F01 | Daily review load control and pre-exam cram mode | Not at all | No new-card cap, no overdue backlog smoothing, no "exam in N days" compress mode. | Cap new cards per day (setting). When overdue exceeds N, show a catch-up spread. Cram mode shortens intervals to fit before the exam date. | could |
| ES-11 | Marks | F07 | "What do I need on the ETE" solver per subject, under LPU rules | Fully | Solver exists (`requiredPct`, allocation across subjects, retake path). Gap is the visible statement of which of the two 30% routes (ETE alone vs ETE+MTE) decides the target, and the raw-versus-weightage setting. | Reuse solver. Print "Needs X/60 on ETE (route: ETE alone)" and the active method. | should |
| ES-12 | Marks | F07, F05 | Exam-linked: show the needed score on the exam card and the Today countdown | Not at all | The needed score lives only in Marks. Exam cards show date and countdown only. | Join `exams_v1` subject to `marksState_v1` and render "Need 38/60 to hold B+" on the card. | should |
| ES-13 | Attendance | F06 | Bunk calculator with projection over a future date range | Partly | Gives "can miss N" and next-class effect. No planned-absence what-if ("I skip Mon and Tue labs"), no weekly timetable-aware forecast to a term end, no duty-leave handling in the forecast. | Walk the timetable forward to term end, count remaining classes per subject, and solve the max skips that keep the threshold. Accept a list of dates to skip and show the result. | must |
| ES-14 | Attendance | F06, F01, F12 | Warning when a subject nears the threshold, before it is breached | Partly | The projection strip is passive. No Today warning, no notification. | If `can_miss <= 1`, add a reason chip on Today and a morning nudge on class days. | should |
| ES-15 | Pace | F01, F09, F11 | Behind-target warnings by subject with a realistic catch-up | Partly | Recovery plan exists but the sample text ("65.0h behind... 16.2h extra per day") shows the math is not capped by free time. | Cap catch-up per day by free minutes (ES-3), and say "cannot be caught up this week, move target to X". | must |
| ES-16 | Timer | F04 | Adaptive focus length from the student's own completion history | Not at all | Break reminders use fixed 45/90/120. Presets never adapt. Session history already records `completed` and duration. | Take the median length of the last 15 completed sessions per subject and suggest it as "Your usual: 35 min". Never change the preset silently. | could |
| ES-17 | Defaults | F03, F04, F10 | Smart defaults that remember the last used values (subject, duration, priority, estimate) | Not at all | No memory of last values in task add, log time or timer. | Store `lastUsed` per form in a new additive key. Prefill, show "last used" label, one-tap clear. | should |
| ES-18 | Patterns | F02, F03, F09 | Detect repeated behavior and offer a rule ("You study Physics Tue 7 pm most weeks. Add a slot?") | Not at all | `v7.history` already holds `dayOfWeek` and `hourOfDay`, and unused for suggestions beyond best hours chart. | Count (subject, weekday, hour) over 4 weeks. If ≥3 hits and no slot exists, show a dismissible suggestion with Add and Never ask. | could |
| ES-19 | Tasks | F03 | Overdue rollover: unfinished tasks move forward with a visible tag, with one-tap reschedule to the next free gap | Partly | Recurrence exists. Overdue is flagged. No suggested new date. | On day change, list overdue items in a sheet with "Move to tomorrow / next gap / drop". | should |
| ES-20 | Tasks | F03 | Estimate learning: "Your 'assignment' tasks take 1.6x your estimate" | Not at all | Estimates exist, and actual time is logged per task, but they are never compared. | Ratio of logged to estimated by subject and tag, median of last 10. Offer to scale future defaults. | could |
| ES-21 | Notifications | F12, F03, F05 | Reliable local reminders: due, exam eve, class start, review due | Partly | Todo reminders use `setTimeout`, lost on reload, tab sleep or close. Block reminders match by exact minute, so a throttled tab misses them. No exam-eve or review-due nudge. | On load and every minute, compute due notifications from stored data with a `lastNotified` map, fire once, catch up missed ones inside a grace window. Service worker `showNotification` when available. Quiet hours setting. | must |
| ES-22 | Trust | F11 | Smart features are labeled honestly with explanations, toggles and reset | Partly | Settings has toggles, but "AI suggests breaks" is a fixed timer, and ranking weights are not shown. | Rename to "Rule-based". Add a Smart page listing each behavior, its rule in one line, its switch, and "Undo last auto change". | must |
| ES-23 | Weekly | F09, F01 | Weekly review with auto-drafted next week (carry gaps, rebalance targets) | Partly | Weekly review and reports exist. They do not propose next week's targets. | From last week's actual vs target per subject, propose ±10% target nudges the user accepts one by one. | could |

## Guardrails (apply to every row)

Each behavior must be
- **Visible.** A chip, banner or badge shows that it acted.
- **Explained.** One plain sentence names the rule and the data used.
- **Overridable.** A per-feature switch in Settings, and an inline "not this time".
- **Undoable.** Scoped undo toast for any change to user-created data. Suggestions stay as proposals until accepted.

Additional rules
- Auto-placed blocks carry a `source: "auto"` flag so the student can bulk-remove them.
- Logs, completion times, and grade computations never change automatically.
- FSRS or any new SRS fields are additive. Old `ef/interval/reps/due/lapses` stay written.
- Nothing runs off-device. All heuristics are pure functions over localStorage state and are testable with fixtures.

## Beyond standard

- **Marks-aware revision.** Weight exam revision by the gap between current marks and the grade target (ES-7 with ES-11). Few apps connect timetable, marks and SRS.
- **Attendance-aware planning.** If a subject is at the threshold, protect its class slots from auto-planning and surface "do not skip" in the schedule.
- **Reappear-aware plans.** For an E-grade subject with an ETE-only retake, generate a plan keyed to the single-paper rule in CLAUDE.md.
- **Explain-your-day.** A "Why is my day shaped like this?" panel listing every automatic decision with its toggle (ES-22).
- **Self-calibrating ranking.** After four weeks, suggest weight changes from what the student actually followed, shown as a diff the student approves.

## Out of scope

| Idea | Reason |
|---|---|
| LLM or cloud NLP for capture, card generation, or plan writing | Violates local-only and no-external-AI rules. The regex pipeline in ES-1 covers the need. |
| Auto-sync from the LPU portal (marks, attendance) | Needs credentials and network. Paste-preview already exists in F07. |
| Silent auto-rescheduling of the timetable | Breaks "visible, overridable, undoable". Only proposals are allowed. |
| Wearable, calendar-cloud or location-based triggers | Needs network or permissions beyond local-first scope. |
| Predicted final grade from relative-grading curves | LPU grading is relative and the cutoffs are unknown. Estimates stay labeled as estimates, as CLAUDE.md requires. |
| Rounding or 30%-rule changes for retake papers | Unconfirmed by the user. Keep current behavior and ask. |
| Collaborative or shared study plans | Needs a server. Hub sync is outside the redesign. |
