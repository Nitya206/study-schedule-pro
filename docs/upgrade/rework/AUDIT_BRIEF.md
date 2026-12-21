# Step 1 audit brief (shared by every feature auditor)

Project root: /Users/ntyamehta/Documents/Codex/2026-12-20/mission-you-are-the-lead-engineer
App: Study Schedule Pro, a local-first study planner for an LPU B.Tech student (single HTML file, all data in localStorage).
Read first: CLAUDE.md, docs/upgrade/IDENTITY.md, APP_MAP.md, DESIGN.md, QUALITY_SCORE.md.

## Rules
- READ-ONLY on src/, build.py, outputs/, and every existing doc. Write only inside docs/upgrade/rework/audit/ (your report, your scripts in scripts/, your videos in video/).
- Never touch the user's real copy in Downloads. Use disposable browser contexts only.
- No browser-native prompt/confirm counts as friction; note them.

## Running the app
- A static server is already running: http://127.0.0.1:8472/Study-Schedule-Pro.html (if it is down, start it: `python3 -m http.server 8472 --bind 127.0.0.1 --directory outputs` from the project root, in the background).
- Playwright is installed in docs/upgrade. Run scripts with `cd docs/upgrade && PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers node rework/audit/scripts/<file>.cjs`. Node is an Intel binary; if a script must call Python use /opt/homebrew/bin/python3.
- Helper: `require('../../../walk.cjs')` (path relative to rework/audit/scripts) exports `open(browser,width,theme,videoDir)` and `go(page,tab,sub)`. Tabs and subs: today/today, plan/schedule|todos|timer|exams|attendance|marks, review/srs|analytics|logs, more/settings. Record video by passing a videoDir (use docs/upgrade/rework/audit/video/<FID>/). Rename the resulting .webm files to say which task they show.
- A fresh context starts with empty data. Create realistic data through the UI as part of measuring tasks (LPU subjects such as CSE205 Data Structures, MTH166 Differential Equations, PHY110 Physics, CSE121 Programming in C, ECE249 Electrical Engineering). Seed localStorage directly only for preconditions you are not measuring, and say so.
- Check at least 390 px and 1440 px. Note anything theme-specific.
- Source to read for mechanism: docs/upgrade/original.html (the original ~30k-line app; search by function name) plus the override layers in src/*.js and src/*.py. Cite function names, not long excerpts.

## What to measure per core task
Count clicks/taps, keystrokes (typed characters + special keys), screens or containers visited, decisions the user must make, and waits (any delay > 300 ms or a forced timeout). Record each core task as a short video.

## Report: docs/upgrade/rework/audit/<FID>.md (FID like F03, or F09-F10 for a group)
Use these sections, with headers exactly as written:
1. `## Job` — one sentence, phrased as an outcome for the student.
2. `## Core tasks` — table: Task | Clicks | Keys | Screens/containers | Decisions | Waits | Video file | Notes.
3. `## Mental work left to the user` — calculations done in the head, things to remember, info copied from elsewhere, judgments the app could help with.
4. `## Creatable things and editability` — table: Thing | Fields | Editable after creation (per field) | Steps to edit | Reorder | Duplicate | Bulk edit | Undo (edit/delete). Mark every create-only field that should be editable as BUG.
5. `## Friction` — numbered `<FID>-n` items: unnecessary steps, confirms that could be undo, questions the app could answer, context switches, repeated input, dead ends, mechanics that fight the Tide Glass design.
6. `## Surface audit` — table of EVERY click/button/action: Control | What it opens | Container (page, full view, modal, popover, sheet, inline) | Verdict (ok / too heavy / pulls out of context) | Lighter option.
7. `## Data` — data produced (storage key + fields), data consumed, and anything it relies on that lives in another feature (name the feature ID).
8. `## Bugs found` — anything wrong or broken, with repro.
9. `## Opportunities` — up to 8 concrete ideas, each tagged easier / smarter / reinvented, that would make the feature do its job better for a 2026 user. Use the LPU marks rules in CLAUDE.md where relevant.

Keep the report factual and dense; numbers over adjectives. Finish with a final reply of at most 10 lines summarizing the worst friction and the top 3 opportunities.
