# Upgrade plan
Evidence line numbers reference original.html. The three worker slots require scheduling lens reviews in batches within a single read-only wave.

ID | Features | Problem | Evidence | Impact | Upgrade | Identity risk | Effort
---|---|---|---|---|---|---|---
D1 | F01 F03 | Sentinel subject and wrong task field | 29702–46 | Misleading totals | Validate recommendation and live tasks | none | S
I1 | F01 F08 F11 | Setup toast disappears | 14974 | No clear start | Persistent setup and no-setup session | none | S
D2 | F01 F03 | Raw interpolation, stale form, UTC dates | 29548–70,16748 | Unsafe text, wrong dates | Isolate capture and escape output | none | M
D5 | F04 | Tick drift and duplicate starts | 17971,30159 | Wrong time | Wall clock and active-session guard | low | M
D3 | F02 | Empty schedule and invalid slots | 15320,23162 | Silent loss | First block action and validation | none | S
D4 | F03 | Filters disagree and zero target invalid | 16063,16900 | Missed tasks | Consistent list and safe totals | none | M
P1 | F03 F12 | Bulk bypasses recurrence, no undo | 23449–500 | Data loss | Shared transitions and recovery | none | M
R1 | F08 | Empty decks and pointer-only review | 28771–804 | Cannot start | Include persisted decks, keyboard review | none | M
R2 | F09 | False weekly deficit and inert recovery | 22393–416 | False advice | Pace from remaining days and route to plan | none | S
R3 | F10 | Notes capped and unescaped | 22241–75 | Loss and unsafe output | Keep, search and recover notes | none | S
A1 | F05 F03 | Repeated exam plan duplicates | 22149 | Duplicate work | Stable exam step keys | none | S
A2 | F05 | Orphaned topics | 22100,24513 | Checklist unreachable | Link both views | none | S
A3 | F06 | Invalid counts and no preview | 26118,26240 | Wrong projections | Validate and preview | none | S
A4 | F07 | Invalid marks and weights | 21064,21329 | Unreliable GPA | Guard inputs and clarify incomplete totals | none | M
R4 | F11 | Incomplete backup, theme ignored | 25852,25776 | Lost records | Validated complete restore and auto theme | none | M
R5 | F12 | Palette targets hidden sections | 28039,28161 | Dead ends | Route via active tab API | none | S
N1 | F12 | Stale links, phone labels hidden | 12367,30514 | Lost orientation | Visible destinations and focus | none | S
V1 | All | Dim labels and flat hierarchy | before/dark-1440-today.png | Slow scanning | Stronger type, color and hierarchy | none | M
J1 | F01 F04 | Staged start delays navigation | 30156 | False success | Immediate confirmed transition | none | S
B1 | All | Bad shapes abort startup | 17504,19994,26096 | Data inaccessible | Validate and retain damaged state | none | M
L1 | F02 F04 F09 F12 | Duplicate clock refreshes | 24785,24814 | Battery drain | Single update | none | S
M1 | F03 | Oversized mobile form | before/dark-390-todos.png | Tasks below fold | Optional details | none | M
K1 | All | Missing dialog focus, labels | 23125,12414 | Keyboard escapes | Shared dialog and field handling | none | M
C1 | F01 F03 F08 F09 | Capture writes divergent models | 29559 | Invalid task shape | Canonical mutation and validation | none | M

## Ownership and gates
- Wave 1 · lead owns build.py, foundation.css, shell.js, design documentation and assembly. V1 N1 L1 R5 K1 and appearance in R4. Check all eleven routes in light/dark at 390, 820, 1440, active controls and system color. Keep native HTML and classic scripts.
- Wave 2 · daily work comes first. Tasks owner src/tasks.py handles D2 D4 M1 P1 C1 (capture and tasks), check isolated capture, recurrence, safe rendering, undo and quick entry. Time owner src/timework.py handles D3 D5 J1, check invalid/valid slot, start, pause and reload. Academic owner src/academic.py handles A1–A4, check repeat planning, reachable topics, invalid counts and scores. Lead owns src/home.py, home.css, art and home.js for D1 I1, check blank and configured states, timers, progress and links.
- Wave 3 · review owner src/review.py handles R1–3, check card creation, rating, notes and recovery. Data owner src/data.py handles R4 B1, check old/new backups, bad data, reload. Lead owns global recovery, accessibility, QA and final integration.
- Each module exports patch(s) returning HTML. Only lead builds outputs/Study-Schedule-Pro.html after each wave and owns shared styles, routing and integration changes. Tests under docs/upgrade. No external publishing. Exclude new social, account and scoring systems. Changes keep the original student decisions and make them quicker or recoverable.

## Futuristic pass
The lead owns wave 1, src/vision.css, src/vision.js, shared shell and build.py. Apply the selected direction, load the populated view before unveiling, clear stale notices and honor both reduced-motion switches. Build and run the matrix after each wave. In wave 2 each owner edits only its indicated pair under src. The lead integrates, checks metrics and resolves cross-cutting findings.

ID | Signature moment | Practical check | Owner
---|---|---|---
F01 | Capture resolves into a live task or review count beside the focus sculpture | No page jump and pause label stays accurate | Lead, desk.css/js
F02 | A day plotted as intervals on a calibrated time scale | Empty day, saved blocks and weekday changes agree | Daily, daily.css/js
F03 | Task completion advances a live completion reading | Add, complete, undo and keyboard filters | Daily
F04 | The orbital dial settles into its running or paused state | Controls above presets, reload and reduced motion | Lead, desk.css/js
F05 | Countdown plotted toward the actual exam date | Add first exam and build a plan | Academic, records.css/js
F06 | An attendance threshold gauge responds to baseline edits | Counts and goal change the projection | Academic
F07 | Semester progress instrument updates as records change | Support import, create and empty state | Academic
F08 | A physical stack opens to reveal the answer | Reveal and rate with keyboard | Review, journal.css/js
F09 | A weekly profile draws from tracked study | Real values and actionable zero case | Review
F10 | A new note enters a chronological journal | Save, search, delete and undo | Review
F11 | A live appearance preview and fast settings index | Navigate to a group, change theme, persist on reload | Lead, desk.css/js
F12 | Search moves the active command marker as results change | Shortcut opens one palette and returns focus | Lead, desk.css/js

## Refinement wave
After independent reviews, Daily owns next-block and deadline readings in daily.js and daily.css. Academic owns the interactive preparation window and weighted projection in records.js and records.css. Review owns the activity timeline and keyboard dismissal in journal.js and journal.css. The lead owns the live focus shortcut, full-screen countdown repair and Settings search in desk.js, desk.css and build.py. The lead assembles only after handoff. Verify date prefills, targets, keyboard return, stable paused time and unsaved calculations alongside the full matrix.

The lead integrated a final whole-page review. Search now reveals folded settings, Logs keeps the notebook visible above secondary sections, and chart panels guide a first-time user to subjects or time capture. The keyboard suite exercises all nine disclosures and checks the returned focus after Daily Review.

## Refinement and dedicated Focus view
The lead owns shared navigation, Today, Timer, build integration and the full-screen focus.js and focus.css. Three feature owners handle daily.js/css (Schedule and Tasks), records.js/css (Exams, Attendance, Marks), and journal.js/css (Review). A separate owner handles preferences.js/css and a test owner handles focus-extended.cjs. Reviewers examine rendered desktop and phone states. Verify that Focus supports choosing a task, direct untied study, task attachment during an interval, pausing, ending, and keyboard exit while timing continues. Compare the selected duration with the running clock and check the dial position.

## Refinement wave

The lead owns the full-screen F04 scene, keyboard and session integration in src/focus.js and src/focus.css, F12 navigation in src/desk.css, and build.py. The task reviewer owns src/taskfinish.css for F03, the ledger reviewer owns src/ledger.css for F06–F07, and the charts reviewer owns src/chartfinish.css for F09. Integrate after all three return. Recheck all six viewport and theme combinations, compare the idle, active, paused and linked timer, and confirm that task attachment preserves the countdown deadline. Recheck the app and gallery from extracted archives.
