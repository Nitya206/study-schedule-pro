# Handover: Study Schedule Pro

## Touch, accent and density (24 December)

- Test new controls with `docs/upgrade/touch.cjs`. A plain window does not show the touch rules.
- A new accent needs dark and light values in `src/looks.css`, an entry in `ACCENTS`, and 4.5:1 contrast.
- A new section with its own spacing needs a `body.compact-mode` rule in `src/looks.css`.

## Speed and merged app (24 December)

- A new section that is slow to build calls `ui.prepare`, and `ui.prepareLayout` for its first layout.
- `app.html`, `app.webmanifest`, `hub-nav.js`, `push-client.js` and `sw.js` are edited by hand.
- Code for the merged app runs only when `window.name` starts with `hub-app`.
- Playwright waits need `polling: 100` in a hidden app, because its animation frames are paused.
- Check: `docs/upgrade/merged.cjs`. Details are in `REPORT.md`.

## Sync (24 December)

- `outputs/sync-engine.js` is edited by hand. `build.py` does not write it.
- A new key that holds records needs its name in `MERGED`, and in `SUMS` when it holds totals. Other keys are taken whole.
- Bump `VERSION` in `outputs/sw.js` with every change, or installed copies keep the older file.
- Check: `docs/upgrade/sync.cjs`. Details are in `REPORT.md`.

## Pass 4, issue backlog (finished 24 December)

Branch `backlog/pass-4`, started from `polish/pass-3.5` at `0f7c98e`. The brief is `BACKLOG_BRIEF.md`. `BACKLOG.md` lists all 59 items, and all are verified. `BACKLOG_REPORT.md` is the result: 96 of 96 checks pass on build `46eb5c5`.

### Progress of the last session (24 December, on the owner's Mac)

- Build and types pass. The newest checks ran, and their faults are fixed in `src/`:
  - `finder.js`: search opened again during its 120 ms closing fade had no cursor in its field, so the next keys were lost. This was the cause of `bl-finder4`.
  - `tasklist.js`: reopening a task of an earlier day no longer lowers today's done count.
  - `setup.js`: undoing an own weekly target stores the present sum, and a new code typed for a subject stays in its field when storage is full.
  - `connect.js`: undoing a rename no longer adds an empty `allocation` field.
- Checks corrected, with no assertion loosened: `bl-logs2`, `bl-settings3` and `bl-shared2` pressed Control+A, which does not select text on a Mac. `bl-logs2` and `bl-logs4` clicked Clear answers inside the 0.8 second double-click guard. One part of `bl-shared2` used a subject that an earlier part had left behind.
- Focus at laptop size (owner's report, screen 1280 by 800):
  - Focus had to scroll. The dial and the controls now stand side by side, and nothing scrolls from 1024 by 700 and 1090 by 525 up to 1728 by 1000.
  - Every dropdown in the app opens a menu in the app's look in Chrome (`src/picker.css`, asked by the owner). Other browsers keep their own menu. A list edited in place stays open while its menu is used (`surfaces.js`). Checked by `bl-picker`.
  - Keys pressed in an open menu stay in the menu (`kit.js`), so Escape no longer leaves Focus and a letter runs no shortcut.
- `bl-timer4` waits for the browser to report a scroll, and has five new parts for the points above.
- `bl-cards3` tests the Deck list with its new menu.
- Next: the owner pushes the branch and merges it.

### What is fixed

- Rounds 1 and 2 (up to `10bcbd8`): all 58 items, plus a data loss where the task list was emptied on the first open of a new week.
- A second review of `10bcbd8` passed 55 of 59 items and found gaps in BL-G8, D10, D26 and D28, plus about 40 smaller faults. Round 3 fixes them (list: `backlog/work/round3.md`). Review texts lost when storage is full or two tabs are open, a retake that overwrote the first End Term, 16-hour blocks from `6:00-10:00`, and Undo faults are among them.
- A third review stopped early. Its notes gave these last fixes, and their checks pass:
  - `src/connect.js`: undoing a rename no longer touches records of a removed subject (`recode`, `taken`). Lists of numbers can be undone out of order.
  - `src/capture.js`: `2pm-4` ends at 16:00, `5-1` ends at 01:00, `start 205` and `study 205` find the subject, a log dated tomorrow is refused.
  - `src/logbook.js`: a double click on Save review no longer clears the answers.
  - `src/setup.js`: pasted subjects, a new subject, a holiday and term dates keep their text when storage is full.

### Open

- Focus still scrolls on a phone.
- Never finished: the last review of keyboard use, of typed lines and of data safety.
- Not tested: a real phone, real notifications, sound, a real screen reader, live sync, Safari and Firefox.

### Running the checks

- Build with `python3 build.py`. Types: `node docs/upgrade/tools/types.cjs outputs/Study-Schedule-Pro.html`.
- Run named checks with `docs/upgrade/run-all.sh bl-picker f04`. A Mac with an x86 build of Node needs `PYTHON=/opt/homebrew/bin/python3`.
- `check` rewrites `typecheck-*` files. Restore them with `git checkout -- <file>` before a commit.
- The checks need `npm ci` in `docs/upgrade` and Chrome for Testing in `docs/upgrade/browsers`. Ask the owner before installing.

### Questions only the owner can answer (present behaviour is kept until then)

1. How does a retake work for a subject with a practical?
2. Which attendance percentage gives which marks?
3. Does F turn into G at once, or when he enters G?
4. Should overlapping blocks count once in the planned hours of a day?
5. Should a waiting task be blocked from starting, or only warn?
6. If a daily goal is raised, do past days keep the goal they had for the streak?
7. Should Classic card timing space the first ratings as the plan's table says?

## Pass 3

Pass 3 changes how each feature works. This file says what is done, what is left and how to work here. Read `CLAUDE.md` in the project root first. Its rules apply to every AI model.

## Status

| Step | State |
|---|---|
| 1. Audit, expectations, connections | Done |
| 2. Rework plan | Done |
| 3a. Shared layer | Done |
| 3b. Twelve features | Done (`f01`–`f12` all pass on the full 12-feature build) |
| 3c. Join all twelve | Done |
| 4. Verification review and fixes | Done |
| 5. Final documents | Done |
| Pass 3.5 micro polish | Done on branch `polish/pass-3.5`, rounds 1 and 2 (see `polish/AUDIT.md`, REPORT "Micro polish" and "Round 2", DESIGN "Scale"). Waits for the owner to merge. |

`outputs/Study-Schedule-Pro.html` holds all twelve reworked features (0 ESLint errors, 0 TypeScript errors, 0 contrast violations).

## Read in this order

1. `CLAUDE.md`: rules, LPU marks rules, what must not break
2. `docs/upgrade/rework/BRIEF.md`: the user's brief for this pass, word for word
3. `docs/upgrade/rework/BUILD_LOG.md`: open points per feature. This is the joining checklist
4. `docs/upgrade/REWORK_PLAN.md`: the agreed design of every feature
5. `docs/upgrade/rework/BUILDERS.md`: shared API, look, test rules
6. `docs/upgrade/rework/BUILDER_REPORTS.md`: what each builder did, measured steps, known faults
7. `docs/upgrade/IDENTITY.md`: storage keys and data shapes to keep

## Feature files

| ID | Feature | Files in `src/` | Check in `docs/upgrade/` |
|---|---|---|---|
| F01 | Today | today | f01.cjs |
| F02 | Schedule | schedule | f02.cjs |
| F03 | Tasks | tasklist | f03.cjs |
| F04 | Focus and timers | session | f04.cjs |
| F05 | Exams | exams | f05.cjs |
| F06 | Attendance | attendance | f06.cjs |
| F07 | Marks | marksrules, marks | marksrules.cjs, f07.cjs |
| F08 | Flashcards | cards | f08.cjs |
| F09 | Analytics | insights | f09.cjs |
| F10 | Logs and reviews | logbook | f10.cjs |
| F11 | Settings and setup | setup | f11.cjs |
| F12 | Navigation and capture | finder | f12.cjs |

Each feature has a `.js`, `.css` and `.py` part. Shared code is in `connect.js`, `planner.js`, `capture.js`, `surfaces.js`, `kit.js` and `mount.js`.

## Commands

Run these from the project root.

| Job | Command |
|---|---|
| Build the real app | `python3 build.py` |
| Build a draft | `STUDY_OUT=/tmp/draft.html python3 build.py` |
| Build some features | `STUDY_ONLY=F02,F03 STUDY_OUT=/tmp/draft.html python3 build.py` |
| Check types of a build | `node docs/upgrade/tools/types.cjs /tmp/draft.html` |
| Take a screenshot | `STUDY_FILE=/tmp/draft.html node docs/upgrade/tools/shot.cjs out.png 390 dark plan todos` |
| One check on a draft | `cd docs/upgrade && STUDY_FILE=/tmp/draft.html node f03.cjs` |
| Every check on the real app | `docs/upgrade/run-all.sh` |
| Measure controls for polish | `cd docs/upgrade && node polish.cjs polish/runN` |
| Before/after crops | `cd docs/upgrade && node polish/shots.cjs polish/<name>` |
| Round 2 before/after pairs | `STUDY_FILE=<old build> OUT=<dir> node polish/r2shots.cjs` (seeded made-up data) |

- Set `PYTHON` to a Python 3 path if `python3` is not found.
- Three test browsers run at once. More overload the computer and cause false timeouts. `BROWSER_SLOTS` changes the number.
- Rerun a failed check alone before treating it as a fault.
- `docs/upgrade/node_modules` and `docs/upgrade/browsers` are needed for tests and are not in git. Keep this folder rather than cloning it.
- Some older checks overwrite tracked images. Restore those files before a commit.

## Work left

### Join the features
- [x] Finish F01 and F12. Compare `src/today.*` and `src/finder.*` with `REWORK_PLAN.md`, run `f01.cjs` and `f12.cjs`, and fix what fails
- [x] Finish updating the older checks. `*.next.cjs` files are started and unverified. Starting copies are in `docs/upgrade/rework/drafts/`. `BUILD_LOG.md` and `BUILDER_REPORTS.md` list which checks need new selectors
- [x] Build all twelve, with 0 type errors and no key clashes
- [x] Clear each open point in `BUILD_LOG.md` (remaining items documented in `REPORT.md` under Deferred and known limits)
- [x] Swap each `*.next.cjs` in for its original once it passes
- [x] Pass `run-all.sh` and `f01` to `f12` on the full build
- [x] Build into `outputs/`

### Verify
- [x] Run the twelve STEP 4 reviews in `BRIEF.md` with realistic data, at 390, 820 and 1440 px, light and dark
- [x] Fix what they find, then review again
- [x] Record the new flows

### Finish the documents
- [x] `REPORT.md`: "Feature rework" section, as the brief describes it
- [x] `IDENTITY.md` and `APP_MAP.md`: new keys and pages
- [x] `CONNECTIONS.md`: correct C-7 and L-6
- [x] Refresh the copies in `outputs/verification/`

## Questions for the user

Confirmed answers are now applied as defaults.

| Question | Default now | Status |
|---|---|---|
| Is "ETE + MTE combined" raw or by weightage? | Weightage, with a setting | Confirmed |
| Is GPA rounded or cut off? | Truncated (cut off at 2 decimals) | Confirmed |
| Which grade does a total such as 60.5 get? | Exact comparison with the boundary | Confirmed |
| How many reappear attempts are allowed? | 5 | Confirmed |
| Does the 30% rule apply to retake papers? | Yes | Confirmed |
| How does a retake work for theory + practical? | MTE weight is spread | Still open |
| Is a two-hour lab one attendance or two? | Two (by block duration, overridable per block) | Confirmed |
| Which attendance % gives which marks? | Empty until you enter LPU's exact brackets | Still open |
| Which hours suit study suggestions? | 08:00 to 22:00 | Confirmed |

## Not tested for real

Laptop sleep, system notifications, sync between two physical devices, and a pointer drag in the task list were simulated or skipped.
