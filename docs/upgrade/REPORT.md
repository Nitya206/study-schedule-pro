# Study Schedule Pro · Upgrade report

## Full-screen Focus and planner refinements

Press **F** or use **Focus view** beside the timer heading. Pick an interval or use the configured method, select a task if desired, and start. Escape returns to the planner without stopping the timer. The original countdown, schedule and task records still drive the overlay.

[Previous Focus](refinement/focus/dark-474-previous.png) · [New Focus](refinement/focus/dark-474-idle.png) · [Linked task](refinement/focus/dark-474-task-linked.png) · [Daylight](refinement/focus/light-1440-running.png) · [Recording](refinement/focus/dark-474-focus.webm) · [All screens](future/Gallery.html)

A layered alpine lake marks the transition from planning to studying. The clock face stays in place as controls change. The current phase, finishing time and daily progress replace unrelated missing-data messages. Existing timers can be linked to a task while running. Ending the task leaves the countdown in place. Sound selection is available inside Focus. Study time before attaching a task and after detaching it is counted separately from task time. The planner saves this offset with the interval and defaults to zero for older records.

### What changed in the planner

- **F01–F03** share a calmer home summary, consistent task counts, a compact time ruler and a denser task list. Day labels count study blocks when there are no classes.
- **F04** pairs the larger dial with subject and phase controls. The current timer stays in the header and Today links directly into Focus during a session.
- **F05–F07** put the exam timeline below the countdown on phones, refine attendance projections and bring course entry into the empty semester. The grade planner still works without changing saved marks.
- **F08–F10** show the next due question, distinguish weekly goals from actual study, and place the notebook ahead of long history sections on phones.
- **F11–F12** add miniature appearance previews, distinguish the sum of daily targets from the weekly goal, keep the brand and timer visible together and clarify the active section.

### Independent review

The goal was strictly above 9 for every screen. Independent reviewers rated the rendered phone and desktop layouts. Only Timer exceeded 9 on both measures. Reviewers revisited Today, Tasks, navigation, Attendance, Marks and Analytics after integration and saw no visible layout defects. The Focus reviewer raised their assessment from 8.2 and 8.5 to 9.1 and 8.7 after verifying the linked task controls, theme consistency, phase spacing and focus outlines. Two additional changes adjust the narrow-screen shoreline and distinguish the shape of the duration selector from session actions. Ratings reflect the last independent review of each area. They are subjective.

|Surface|Visual polish|Memorability|
|---|---:|---:|
|F01 Today|9.1|9.0|
|F02 Schedule|8.8|8.5|
|F03 Tasks|8.8|8.2|
|F04 Timer|9.3|9.5|
|F04 Focus|9.1|8.7|
|F05 Exams|8.5|8.5|
|F06 Attendance|8.5|8.5|
|F07 Marks|8.5|8.0|
|F08 Flashcards|9.0|9.0|
|F09 Analytics|9.0|8.5|
|F10 Logs|8.5|8.5|
|F11 Settings|8.7|8.0|
|F12 Navigation|9.0|8.0|

Marks and navigation still score lowest for memorability. The semester ledger remains dense and the phone version of Today places the glance cards below the fold. The final wave grouped mobile sections with icons, made task completion more prominent, simplified the grade calculator and distinguished study targets with hatching. This pass kept the existing feature set and storage format. The historical reports below describe earlier iterations and their original targets.

### Verification

[Regression checks](refinement/matrix.log) · [Focused suites](refinement/focused.log) · [Build and types](refinement/check.log) · [Four Focus viewport sizes](refinement/focus.log) · [Task and completion cases](refinement/edges.log) · [Focus accessibility](refinement/focus-access.log)

All 150 regression checks passed across the six combinations of theme and viewport width. The [closing rerun](refinement/closing.log) covers the affected suites after the final CSS changes. The Focus tests use Chromium at 390, 474, 820 and 1440 pixels in both themes. Checks cover start, tick, pause, resume, Escape and continuation after exit. Additional tests verify linked sessions, the short-session prompt, completion and stable dial position. Accessibility checks include Tab navigation and automated scans of the dialog and document. Layered backgrounds also need visual inspection. Performance runs are local emulation, without a physical phone. The previous Downloads build remains untouched. Keep all extracted companion files together and back up existing browser data before switching paths.

The latest [load comparison](refinement/speed.log) uses the version immediately before the Focus refinements. The performance section below instead compares the final app to the original clean build.

From docs/upgrade with the local server running, use `node focus-extended.cjs`, `node focus-edges.cjs` and `node focus-access.cjs` for the new flows. The complete suite and server commands appear below.

## Futuristic pass

Tide Glass uses a luminous pearl and overlapping curves around the study timer. A similar shape marks daily progress, while time plots and dated activity replace many of the empty boxes. Slate and mint give night study a quiet foreground. White surfaces and deeper jade keep the same hierarchy in daylight. Both themes follow the system until changed.

[Compare all 11 screens](future/Gallery.html) · [Watch the study loop](future/film/dark-390.webm) · [Reduced motion](future/film/dark-390-reduced.webm) · [Focus view](future/screens/dark-390-focus.png)

Three critics covered the [starting build](BLAND_AUDIT.md). The blind judge initially favored Observatory. After trying it throughout the planner I chose the third direction for its softer surfaces and more legible study controls. The phone layout now keeps artwork away from the text. [Direction decision](DIRECTION.md) and [design rules](DESIGN.md) cover the tradeoffs. Losing prototypes were removed.

### Signature moments

The gallery compares identical viewports in both themes with empty and populated data. These direct links show dark desktop examples and populated phone views. Navigation shares the Today shell.

|ID|Screen|Interaction and benefit|Evidence|
|---|---|---|---|
|F01|Today|Quick capture updates the appropriate count beside the focus sculpture. Start a session even without subjects.|[Before](future/baseline/screens/dark-1440-today.png) · [After](future/screens/dark-1440-today.png) · [With records](future/walk/light-390-today.png)|
|F02|Schedule|The day plot previews the hour under the pointer. Choose an hour to open the editor at that time and see the next block.|[Before](future/baseline/screens/dark-1440-schedule.png) · [After](future/screens/dark-1440-schedule.png) · [With records](future/walk/light-390-schedule.png)|
|F03|Tasks|The next task and completion reading change as deadlines and completions change. Enter captures a task without opening extra options.|[Before](future/baseline/screens/dark-1440-todos.png) · [After](future/screens/dark-1440-todos.png) · [With records](future/walk/light-390-todos.png)|
|F04|Timer|The orbital dial follows each phase. The header keeps the running or paused clock within reach, including after leaving Timer.|[Before](future/baseline/screens/dark-1440-timer.png) · [After](future/screens/dark-1440-timer.png) · [With records](future/walk/light-390-timer.png)|
|F05|Exams|Explore dates to see preparation time, start an exam with its date filled in or open an upcoming exam from the agenda.|[Before](future/baseline/screens/dark-1440-exams.png) · [After](future/screens/dark-1440-exams.png) · [With records](future/walk/light-390-exams.png)|
|F06|Attendance|Changing the baseline moves a threshold gauge and updates the projected margin. Check-in stays close to the course.|[Before](future/baseline/screens/dark-1440-attendance.png) · [After](future/screens/dark-1440-attendance.png) · [With records](future/walk/light-390-attendance.png)|
|F07|Marks|Calculate weighted SGPA live before saving a semester. Three credits at 8 and four at 10 give 9.14 without changing saved marks.|[Before](future/baseline/screens/dark-1440-marks.png) · [After](future/screens/dark-1440-marks.png) · [With records](future/walk/light-390-marks.png)|
|F08|Flashcards|Reveal a card from the deck stack. Space for the ratings stays reserved so the answer does not move the dialog.|[Before](future/baseline/screens/dark-1440-srs.png) · [After](future/screens/dark-1440-srs.png) · [With records](future/walk/light-390-srs.png)|
|F09|Analytics|Switch between hours and tasks on the weekly profile. Select a weekday to open its schedule.|[Before](future/baseline/screens/dark-1440-analytics.png) · [After](future/screens/dark-1440-analytics.png) · [With records](future/walk/light-390-analytics.png)|
|F10|Logs|Saved notes and reflections join study sessions on one timeline. Escape closes Daily Review and returns focus.|[Before](future/baseline/screens/dark-1440-logs.png) · [After](future/screens/dark-1440-logs.png) · [With records](future/walk/light-390-logs.png)|
|F11|Settings|The appearance sample changes with the theme. Daily goal columns respond to edits. Search highlights a setting and Enter takes you there.|[Before](future/baseline/screens/dark-1440-settings.png) · [After](future/screens/dark-1440-settings.png) · [With records](future/walk/light-390-settings.png)|
|F12|Navigation|Type in the keyboard palette to move its active marker, then jump directly to the result. Arrange sections from the planner.|[Before](future/baseline/screens/dark-1440-today.png) · [After](future/screens/dark-1440-today.png) · [With records](future/walk/light-390-today.png)|

### Verification and limits

The identity review found the four destinations, weekly schedule, Lobdell cycle, academic records and study loop intact. The implementation still uses local HTML, CSS and JavaScript. There is no new runtime dependency or storage migration. The additional interface code increases the HTML size. The small app archive omits screenshots, source and recordings.

**Independent design review.** The final fresh reviewer found Today and Flashcards closest to flagship quality. Attendance led with a conventional form, the Timer felt isolated on desktop and utility pages still felt repetitive. That reviewer scored whole pages, including long content below the fold. Settings improved from 4.5 to 7 and Logs from 5 to 6.5 after shortening both pages. The subsequent Logs chart repair has no new subjective score. The earlier reviewer gave Today and Timer 8.8. These differences show how much the result depends on the reviewer and viewing context. The requested bar was above 8.5 on every surface. These ratings fall short — Today (8.5), Schedule (7.5), Tasks (7.5), Timer (6.5), Exams (6.5), Attendance (5.5), Marks (6.5), Flashcards (8), Analytics (6.5), Logs (6.5), Settings (7), Navigation (7.5). See [quality scores](QUALITY_SCORE.md).

After the whole-page review, Settings lost its duplicate jump menu and seven advanced groups became expandable. Logs now folds long milestone and weekly review sections. [Keyboard checks](future/tests/folds.log) opened and closed all nine groups at three widths. At 390px the Settings page now measures 2164px and Logs measures 1966px. The [empty charts](future/screens/390-plots.png) now explain how to start, then show [real activity](future/screens/390-graph.png) after logging time. Both actions and [populated graphs](future/tests/plots.log) passed on phone and desktop. [Fresh scans of Logs](future/tests/logs-final.log) cover the last change.

The [matrix](future/tests/matrix.log) covers 25 checks at each of 390, 820 and 1440 CSS pixels in light and dark. Individual results are in [the populated walkthrough](future/walk/). The matrix passed 150 of 150 checks. Running two browser contexts at once avoided click timeouts seen under six-way parallel load. The [focused suites](future/tests/focused.log) include legacy data, offline startup, keyboard access, timer state, date prefills, grade arithmetic and file persistence. [Build checks](future/tests/check.log) include assembly, script parsing, lint and type checks. Automated WCAG A/AA scans cover [phone](future/tests/axe-390.log), [tablet](future/tests/axe-820.log) and [desktop](future/tests/axe-1440.log). They do not certify every modal, custom accent or screen reader.

Baseline median in milliseconds for load / first contentful paint / synchronous route work was 115.3 / 100.0 / 6.1. Current median in milliseconds for load / first contentful paint / synchronous route work was 138.1 / 108.0 / 1.3. [Seven alternating measured runs](future/tests/final-speed.log) used a 390px Chromium viewport after warm-up. Route work excludes rendering.

[dark-390 frames](future/film/dark-390.jpg) · Across 13 steps, the largest step p95 frame interval was 33.3 ms and the longest single interval was 33.4 ms. [dark-390-reduced frames](future/film/dark-390-reduced.jpg) · Across 13 steps, the largest step p95 frame interval was 16.8 ms and the longest single interval was 116.7 ms. 

The recordings include a reload after saving a subject. The observer recorded layout changes during that reload. A [reduced-motion recording during concurrent tests](refinement/concurrent-motion.log) measured a single interval of 183.4 ms. The reduced-motion figures above are from the isolated rerun. Continuous 60 fps on a physical phone remains unverified.

For the Focus refinement alone, [median load / first contentful paint / synchronous route work](refinement/speed.log) changed from 141.7 / 104.0 / 1.1 to 139.6 / 108.0 / 1.3 ms. HTML size went from 1,608,590 bytes for the clean build to 1,837,870 for the initial redesign and 1,991,864 for the current version. The app archive also carries the offline companion files. The HTML still includes the original styling along with the redesign. Size reduction was deferred as requested.
Browser emulation does not establish sustained 60 fps on physical phones. Live sync, real notifications and external delivery were outside this local verification.

### Running this release

Keep the companion files beside Study-Schedule-Pro.html. Use the same origin and profile for existing data, and export a backup first. The prior report below gives the local server, dependencies and compatibility details. After starting the server, run the following from docs/upgrade.

```sh
node check.cjs --strict-types
bash test-wave.sh signatures focus file-open tasks timework academic review data compat chaos usability reopen keyboard offline desk
node regression.cjs
node walk.cjs future/screens
for width in 390 820 1440; do node contrast.cjs "$width"; done
node film.cjs
REDUCE=1 node film.cjs
node compare.cjs
node plots.cjs
node folds.cjs
node gallery-test.cjs
```

---

## First upgrade · historical report

These details and screenshots describe the preceding release.

Students can start a session on an empty planner, capture work without leaving Today and return to their notes, grades and review queue in the same four destinations. The design puts the next decision first. A local backup now covers academic records and flashcards alongside the timetable and tasks.

**150 of 150 regression checks passed.** The matrix covers 12 feature groups at 390, 820 and 1440 pixels in light and dark. The identity reviewer confirmed that the study loop, Lobdell cycle, academic tools and Hub connections remain recognizable. No critical or major finding remains open in the tested flows.

## Open and retain existing records

Extract the package and keep the contents of outputs together. Open Study-Schedule-Pro.html directly for local use. For service worker support, run the following from the extracted project root and visit [Study Schedule Pro](http://127.0.0.1:8472/Study-Schedule-Pro.html).

```sh
python3 -m http.server 8472 --bind 127.0.0.1 --directory outputs
```

**Back up the old planner in Settings first.** The original download is untouched. Browser storage belongs to a browser profile and origin. Different ports, hostnames and local file paths can have separate storage. For full continuity use the same profile and original origin or file path, keeping a separate copy of the original files. A new location may start empty. Import the previous JSON backup through Settings to transfer the records it contains. Versions 4 and 5 omitted some data, including marks, cards and some schedule edits. Keep the original storage until you verify those records. Export a version 6 backup after the upgrade. It covers known Study keys and excludes unrelated Hub and authentication data.

## Feature changes

The first two links compare the original dark desktop with the refreshed light desktop. The third shows the dark phone during a populated test run. For like-for-like comparisons open the [original](before/), [new](after/) and [populated](regression/) folders. Filenames use theme-width-section. F12 shares the Today shell across the app.

|Feature|What changed|Evidence|
|---|---|---|
|F01 · Today|Start free study immediately, choose a subject or resume the live timer. Quick capture previews the entry. The task card counts open work across lists and clears stale filters.|[Before](before/dark-1440-today.png) · [After](after/light-1440-today.png) · [Phone](regression/dark-390-today.png)|
|F02 · Schedule|Create the first block from an empty day. Guard invalid time ranges, render labels safely, respect skipped blocks and recover a copied day.|[Before](before/dark-1440-schedule.png) · [After](after/light-1440-schedule.png) · [Phone](regression/dark-390-schedule.png)|
|F03 · Tasks|Add a task in one field, expand optional details, search across lists and undo mistakes. Capture uses local dates and keeps the full form separate. Recurring work carries forward.|[Before](before/dark-1440-todos.png) · [After](after/light-1440-todos.png) · [Phone](regression/dark-390-todos.png)|
|F04 · Timer|Start Quick 25 directly or use the familiar 30/12/5 cycle. The deadline survives backgrounding, pause and reload. Duplicate starts are guarded. Focus and stopwatch controls are easier to reach.|[Before](before/dark-1440-timer.png) · [After](after/light-1440-timer.png) · [Phone](regression/dark-390-timer.png)|
|F05 · Exams|Reach topic checklists from exam views and regenerate a study plan without duplicating its steps. Recover deleted exams.|[Before](before/dark-1440-exams.png) · [After](after/light-1440-exams.png) · [Phone](regression/dark-390-exams.png)|
|F06 · Attendance|Preview attendance as baseline counts change, reject impossible totals and retain history corrections and threshold projections.|[Before](before/dark-1440-attendance.png) · [After](after/light-1440-attendance.png) · [Phone](regression/dark-390-attendance.png)|
|F07 · Marks|Validate score ranges and weights, flag incomplete grades, retain focus through edits and recover removed records. Semester, scenario and GPA tools remain together.|[Before](before/dark-1440-marks.png) · [After](after/light-1440-marks.png) · [Phone](regression/dark-390-marks.png)|
|F08 · Flashcards|Begin with a general deck, retain decks independently of active subjects, capture cards from Today and reveal and rate by keyboard.|[Before](before/dark-1440-srs.png) · [After](after/light-1440-srs.png) · [Phone](regression/dark-390-srs.png)|
|F09 · Analytics|Estimate the pace needed over the remaining days and jump to the schedule. Compare recent activity against subject targets.|[Before](before/dark-1440-analytics.png) · [After](after/light-1440-analytics.png) · [Phone](regression/dark-390-analytics.png)|
|F10 · Logs|Keep notes beyond the old display limit, search and undo deletion. Treat pasted markup as text. Time capture updates session history.|[Before](before/dark-1440-logs.png) · [After](after/light-1440-logs.png) · [Phone](regression/dark-390-logs.png)|
|F11 · Settings|Save appearance and navigation choices. Validate backups, isolate damaged data and download a safety copy before restore or reset.|[Before](before/dark-1440-settings.png) · [After](after/light-1440-settings.png) · [Phone](regression/dark-390-settings.png)|
|F12 · Navigation and Hub|Keep Today, Plan, Review and Settings visible. Restore the last view, jump directly to a section and return focus after Study or Hub search. Refresh the cached navigation script.|[Before](before/dark-1440-today.png) · [After](after/light-1440-today.png) · [Phone](regression/dark-390-today.png)|

## Design and scope

A mountain lake illustration frames the start button. The daily goal ring, next block, task count and review queue have their own reading order. Light and dark palettes follow the system until overridden. Phone navigation sits near the thumb. A focus outline, labels, short transitions and reduced motion carry across screens. See [design tokens](DESIGN.md) and [interaction references](BENCHMARK.md).

The additions each remove a recurring obstacle. Free study removes setup before a first session. Search across lists finds captures hidden by a prior filter. A general deck keeps revision possible before subjects exist. Undo and backup recovery protect records that can take a semester to rebuild. The underlying student workflow stays the same.

The supplied app was a browser snapshot. The project retains classic HTML, CSS, JavaScript, localStorage, local Chart.js and the companion Hub files. Python assembles the snapshot with scoped modules in src. The pinned snapshot is required because transformations depend on its structure. Locally bundled Inter and Lucide provide typography and icons without a font service. Their licenses ship with the app. Playwright, axe, ESLint and TypeScript are development tools. No runtime framework migration or deployment took place.

## Evidence and limits

- [Build](check.log) reproduced the distributed HTML byte for byte. All 38 scripts parsed. ESLint errors fell from 14 to zero and JavaScript type diagnostics from 113 to zero using project contracts. Backup and recovery also passed a separate strict type check.
- [Regression](final-matrix.log) runs 25 checks per configuration, including one core workflow per ID, data retention and route captures. [Focused tests](focused.log) cover timer deadlines, recurrence, repeated exam plans, counts, marks, review, search, restore, keyboard and offline reload. [Compatibility](compat.log) created records with the old code in an isolated profile and read them in the new app on the same origin.
- Automated axe checks found zero violations under the selected WCAG 2 A, AA and 2.1 AA tags across [phone](final-axe-390.log), [tablet](final-axe-820.log) and [desktop](final-axe-1440.log). Keyboard review uncovered a conflict between the two command palettes. The fix restores focus and allows continued typing. This is limited browser evidence, not accessibility certification.
- [Stress tests](chaos.log) exercised unusual text, rapid taps, 1,000 tasks, a 320 px viewport, offline changes and delayed local requests. Browser Back leaves the single document. Use the four destinations for in-app navigation.
- In one local Chromium run, load changed from 380 ms to 155 ms and first contentful paint from 376 ms to 108 ms. The synchronous route refresh probe took 0.7–2.9 ms versus 0.2–0.9 ms before. The richer views add work. These readings vary with machine load and exclude the cost of painting after a route change. See [baseline](baseline.txt) and [current](speed.log).
- [Normal](motion/no-preference.webm) and [reduced motion](motion/reduce.webm) recordings cover capture, session start, pause and navigation. [Frame timings](motion/metrics.json) show roughly 17 ms at the 95th percentile for normal motion. The capture hint and changing sections move some content. An occasional frame took 33 ms. Reduced motion removes the primary button transition.
- Verification used isolated Chromium profiles and simulated viewports. Physical phones, Safari, live account sync, push delivery and every secondary dialog combination remain unverified. No real user data was accessed for tests. A legacy timer lacking a reliable timestamp can only resume from its saved state. Some long academic forms require scrolling. Sibling trackers retain their own UI.

## Quality

The average across 72 judgments moved from **5.2 to 8.7 out of 10**.

Each vector is depth / ease / visual quality / interaction feel / robustness / accessibility. Scale 0–10. Baselines are feature auditors’ judgments after using the supplied snapshot in Chrome.

|ID|Before|After|
|---|---|---|
|F01|7/5/6/5/4/4|9/9/9/9/9/9|
|F02|7/5/5/5/4/5|9/8/9/9/9/8|
|F03|9/4/5/5/4/4|9/9/9/9/9/8|
|F04|8/7/6/6/4/5|9/9/9/9/9/9|
|F05|7/7/6/6/5/6|9/9/8/9/9/8|
|F06|9/6/6/6/5/5|9/8/8/9/9/8|
|F07|9/5/6/5/4/5|9/8/8/8/9/8|
|F08|6/3/5/5/4/3|9/9/9/9/9/9|
|F09|7/5/5/5/3/4|9/8/8/8/8/8|
|F10|6/4/5/5/3/4|8/9/8/9/9/8|
|F11|8/4/5/5/3/4|9/8/8/8/9/8|
|F12|7/4/5/5/4/4|9/9/9/9/9/9|

The lead rescored the features after checking the regression matrix, screenshots and targeted tests. An 8 represents a complete core flow with remaining friction such as a long form, an extra navigation step or limited device coverage. A 9 represents a direct, well-supported flow with explicit feedback and recovery. These are product judgments. Automated tests measure a separate set of observable behaviors. Complex forms and secondary controls warrant more physical device and assistive technology testing.


## Reproduce the checks

Use Python 3, Node.js with npm, and ffmpeg on the path for the video contact sheets. Keep the local server running as described above. In another terminal at the project root run

```sh
cd docs/upgrade
npm ci
PLAYWRIGHT_BROWSERS_PATH="$PWD/browsers" ./node_modules/.bin/playwright install chromium --only-shell
python3 ../../build.py
node check.cjs --strict-types
bash test-wave.sh tasks timework academic review data compat chaos usability reopen keyboard offline desk
node regression.cjs
node walk.cjs after
for width in 390 820 1440; do node contrast.cjs "$width"; done
node motion.cjs
node measure.cjs
```

The [inventory](APP_MAP.md), [identity](IDENTITY.md), [plan and findings](PLAN.md) and [quality table](QUALITY_SCORE.md) document scope and ownership.
