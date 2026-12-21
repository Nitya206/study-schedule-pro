# Study Schedule Pro · Upgrade report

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
