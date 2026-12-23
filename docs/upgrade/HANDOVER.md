# Handover: Study Schedule Pro

## Pass 4, issue backlog (in progress)

| Item | Now |
|---|---|
| Branch | `backlog/pass-4`, started from `polish/pass-3.5` at `0f7c98e` because that branch is not in `main` yet. The owner okayed this on 23 December |
| Brief | `BACKLOG_BRIEF.md`, word for word |
| Progress | `BACKLOG.md` lists every item. Stage reports are in `stages/` |
| Stage | 3 to 6 run together. The shared files are fixed and checked by `bl-shared.cjs` and `bl-week.cjs`. One writer per feature works next |
| Next step | The twelve work orders in `backlog/work/`, each with its own `bl-<feature>.cjs` check |
| Tools on a fresh machine | `npm ci` in `docs/upgrade`, and Chrome for Testing in `docs/upgrade/browsers`. Ask the owner first |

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
