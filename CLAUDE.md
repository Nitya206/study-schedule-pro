# Study Schedule Pro: project guide for AI agents

Read this before changing anything in this folder.

## What this is
Study Schedule Pro is a local-first study planner for an LPU B.Tech student. It covers Today, the weekly schedule, tasks, a focus timer, exams, attendance, marks/GPA, flashcards (SRS), analytics, logs and settings. It runs as a single HTML file in the browser and keeps all user data in localStorage.

The user's own copy of the app lives elsewhere (in Downloads). Don't touch it.

## Where things are
- `docs/upgrade/`: source of truth for all upgrade work.
  - `IDENTITY.md`: what the app is, plus the storage keys and data shapes that must be preserved
  - `APP_MAP.md`: feature IDs F01–F12. Use these IDs.
  - `DESIGN.md`, `DIRECTION.md`: the "Tide Glass" design system. All new UI follows it, with dark mode first-class.
  - `PLAN.md`, `QUALITY_SCORE.md`, `REPORT.md`: plans, scores, what's done, and how to run the checks
  - Later passes add `FRICTION.md`, `EXPECTATIONS.md`, `CONNECTIONS.md`, `REWORK_PLAN.md`, `RULES.md` and `BACKLOG.md` when they exist. `BACKLOG.md` tracks the issue backlog. Its IDs use a `BL-` prefix.
- `outputs/verification/`: copies of some docs. Refresh them after updating `docs/upgrade/`.

## How the app is built (important)
- `docs/upgrade/original.html` is the untouched original snapshot.
- `build.py` patches it with the modules in `src/` (`src/*.py` export `patch(s)`, and `src/*.css` / `src/*.js` parts are injected) and writes `outputs/Study-Schedule-Pro.html`.
- **Never edit `outputs/Study-Schedule-Pro.html` directly.** Change `src/` (register new parts in `build.py`), then run `python3 build.py` from the project root.
- Tests: `docs/upgrade/` has a Playwright setup and checks (`check.cjs`, `test-wave.sh`, `regression.cjs`, `walk.cjs`, `contrast.cjs` and more). The commands are in REPORT.md under "Running this release". Reuse them. Verify at 390, 820 and 1440 px in light and dark.

## Don't break
- **Sibling Hub apps** in `outputs/` (Procrastination-Hub, rituals tracker, zen garden, Shopping List, `hub-nav.js`, `sync-engine.js`, `push-client.js`, `sw.js`). Don't redesign them, and keep interoperability (Hub tasks, navigation, sync, notifications).
- **User data.** Keep every localStorage key and serialized shape in IDENTITY.md. Changes must be additive, keep legacy reads, and come with tested, reversible migrations. Test only with disposable fixtures.
- **Capabilities.** How a feature works may change. What it lets the user do must not be lost.

## Product rules
- Anything the user creates or configures should be editable in place afterwards, with undo. Records of what happened (history, logs, completion times), computed values (scores, streaks, totals) and IDs stay locked.
- Quick actions stay in context (inline, popover, sheet). Only complex work gets a full view. No browser-native `prompt` / `confirm` dialogs. Use named in-app dialogs with cancel and scoped undo.
- Smart or automatic behavior must be visible, explained, overridable and undoable, and must run locally (no external AI or paid APIs).

## LPU marks rules (authoritative, from the user)
- Every subject is out of 100 (attendance + CA + MTE + ETE + practical if any).
- **Theory:** total ≥ 40, AND (ETE ≥ 30% of the ETE paper OR ETE + MTE combined ≥ 30%).
- **Theory + practical:** the theory rules above AND end-term practical ≥ 30% (MTE doesn't count toward the practical).
- **Practical-only:** total (including CA) ≥ 40 AND end-term practical ≥ 30%.
- Percentages are of each paper's raw maximum. The target to show is whichever rule needs more marks.
- Whether "ETE + MTE combined" uses raw marks or weightage is unconfirmed. Keep it as a setting, and show which method is used.
- **Grades** (relative grading, so marks-based grades are estimates): O 10 (91–100), A+ 9 (81–90), A 8 (71–80), B+ 7 (61–70), B 6 (51–60), C 5 (46–50), D 4 (40–45), E (reappear) / F (fail) / G (backlog) / I (incomplete) all 0. Manual grade entry overrides the estimate and is labeled as actual.
- **TGPA** = Σ(points × credits) ÷ term credits. **CGPA** = Σ over all terms ÷ all credits. CGPA is not the average of TGPAs.
- **Improvement/reappear:** one end-term-type paper whose percentage replaces MTE + ETE (or ETE only if there's no MTE), converted proportionally to their combined weightage. Attendance and CA carry over. Improvement keeps the better attempt. First attempts stay stored as history. A failed subject goes E → (all reappear attempts used) F → G.
- Unconfirmed: retakes for practical subjects, and exact attendance % to marks brackets. Confirmed by user: ETE + MTE combined uses weightage (setting kept), GPA display is truncated to 2 decimals, exact boundary comparison for decimal totals, 5 reappear attempts allowed, 30% rule applies on retake papers, and a 2-hour lab counts as 2 attendance classes by default.

## Working rules
- Work only inside this folder. Never push, deploy or publish.
- Check `git status` first. If this isn't a repo, run `git init` with a `.gitignore` covering `docs/upgrade/node_modules/`, `docs/upgrade/browsers/`, `work/`, `*.zip` and `.DS_Store`, then commit a checkpoint before changing anything. Commit after each completed piece of work.
- Finish things completely: no placeholders, TODOs or dead buttons. Update REPORT.md (and BACKLOG.md if relevant) when you change behavior.
