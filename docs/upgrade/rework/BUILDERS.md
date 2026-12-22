# Builder guide

You build one feature of Study Schedule Pro, pass 3. Read this file first, then your section of `docs/upgrade/REWORK_PLAN.md`, then sections 0, 2, 3, 5 and 8 there, then your proposal in `docs/upgrade/rework/proposals/`.

## Rules

| Topic | Rule |
|---|---|
| Files | Create and edit only the files listed for your feature in plan section 7.2. Never edit another file, even briefly |
| Git | No commit, stash, checkout, reset or branch. The lead commits |
| Original | Never touch the user's copy of the app in Downloads |
| Output | Never write to `outputs/`. Build to your own file with `STUDY_OUT` |
| Network | The app makes no external request. Add no dependency |
| Scope | Build every item in your section, with its States table, small fixes, keyboard and 390 px rules. No placeholder, TODO, fake data or dead button |
| Capability | Everything the old feature could do stays possible. List each old function in 7.3 and say where its job went |
| Data | Changes are additive. Keep legacy fields written. Migrations run once, are deterministic, and write nothing on a second load |
| Dialogs | No `prompt`, `confirm` or `alert`. Use `Study.ui` |
| Missing owner | When another feature is not built yet, leave its control out. Check `Study.capture.savers`, `Study.marks`, `Study.actions.for` and `Study.replaced.has('F05')` |
| Processes | Stop every process you start. Do not kill processes you did not start. Keep at most 2 browsers open at once, because other builders share this computer |

If you need a change in a shared file, work around it in your own file, and name the change in your report. If the work cannot go on without it, finish everything else and report it.

## Build and test

```
cd /Users/ntyamehta/Documents/Codex/2026-12-20/mission-you-are-the-lead-engineer
STUDY_ONLY=F02 STUDY_OUT=<scratch>/F02.html /opt/homebrew/bin/python3 build.py
cd docs/upgrade && STUDY_FILE=<scratch>/F02.html node f02.cjs
```

- `<scratch>` is `/private/tmp/claude-501/s/415007735428/scratchpad/<your feature id>`. Create it.
- `STUDY_ONLY` leaves other new features out, so half-built files of other builders never reach your build.
- `walk.cjs` serves `STUDY_FILE` at the normal address. `open(browser, width, theme)` opens the page and `go(page, tab, sub)` changes section.
- Copy the structure of `planner.cjs` for your check: fixed clock, seeded fixtures, one `check` per behaviour, page errors collected.
- Your check covers your rows in plan section 8, each data rule, undo of every write, keyboard paths, 390, 820 and 1440 px, and a second load that writes nothing.
- Keep each script under about a minute. Split it when it grows.
- Also run `regression.cjs`, `surfaces.cjs` and any check that names your feature with `STUDY_FILE` set. Report each existing check your change breaks, and why.
- Take screenshots at 390, 820 and 1440, light and dark, with realistic fixtures, and look at them with Read. Fix what looks wrong. Check empty, full and long-text states.

## How your files load

- `build.py` adds your `.css` and `.js` after all older parts, once your `.js` exists. Your `.py` exports `patch(s)` and runs last.
- `mount.js` puts `<div data-feature="Fxx">` at the top of your section and hides the old body with `hidden inert`. Render into `Study.host('F02')`.
- Your new body replaces the old heading, so start with `kit.head`.
- Replace a top-level legacy function with `window.name = ...`. Functions inside the v7 and v8 closures need `replace_function` from `src/patching.py`, which swaps the whole function by name.
- Other legacy code still calls your listed functions. Each keeps its name, arguments and return value, and forwards to the new code.
- Legacy render functions you replace become your redraw.
- Scripts are classic scripts. Wrap your file in `;(()=>{ ... })()` and publish only what others need.

## Shared layer

The code is the reference. Read `src/connect.js`, `src/surfaces.js`, `src/kit.js`, `src/planner.js` and `src/capture.js`.

| Need | Use |
|---|---|
| Write | `Study.undo.run(label, syncFn, {toast, message, also})`. It returns `{ok, result, undo}`. Nested calls join the outer one |
| Redraw after changes | `Study.on(keys, fn)` for events, and `Study.onRefresh(keys, fn)` for undo, sync and restore |
| Storage | `Study.read(key, default)` and `Study.write(key, value)` |
| Subjects | `Study.subjects` |
| Study time | `Study.sessions`. The ledger is the only source of measured time |
| Links between records | `Study.links` |
| Settings | `Study.settings.get(path)` and `.set(path, value, label)` |
| Dates, free time, plans, exams | `Study.planner` |
| Targets, pace | `Study.targets` |
| What comes next | `Study.recommend()`, `Study.taskOrder()`, `Study.today` |
| Typed lines | `Study.capture.read / lines / commit`, with `ui.chips` |
| Dialogs, sheets, menus | `Study.ui.sheet / confirm / form / popover / menu` |
| In-place edit | `data-edit="kind:id:field"` with `Study.ui.editable` |
| Open a record | `data-open="kind:id"`. Mark each row with `data-ref="kind:id"` |
| Facts and actions across features | `Study.facts.register / html`, `Study.actions.register / for` |
| Keys | `Study.keys.register({key, scope, label, run})` |
| Reorder | `Study.ui.reorder` |
| Subject rename | Add your key to `Study.places` when it stores subject codes |
| Device-only values | `Study.device` |
| Minute clock | `Study.tick(fn)` |

## Look

- The system is Tide Glass. Read `docs/upgrade/DESIGN.md`. Use `Study.kit` and the `fx-` classes for heads, panels, rows, buttons, badges, meters, dials and empty states, so all features match.
- Draw through `kit.draw(host, html)`. It keeps focus, caret, scroll and open details.
- Your own classes start with your prefix, such as `f02-`. Put all CSS inside `@layer vision { }`. Old rules use `!important`, so add it where an old rule wins.
- Use the colour variables, never raw colours. Check both themes.
- Give the page one clear focal point. Keep secondary controls quiet. Avoid a wall of equal cards.
- Planned is hatched. Measured is solid. Suggestions are dashed and carry a reason.
- Motion uses `--press`, `--settle` and `--spring`, and stops under reduced motion.
- Words are plain and short. Use the same word for the same action everywhere. No emoji.
- Labels sit in sentence case. Dates show weekday, day and month.

## Code

- Vanilla JavaScript in the compact style of `src/connect.js`. Reuse shared helpers before writing new ones.
- Escape every user value with `Study.ui.esc`.
- Comments are short, state the present behaviour, and sit on their own line.
- TypeScript checks run on the whole page through `check.cjs`. Add JSDoc where inference fails.

## Report

Reply with these items only.

1. Files written, with line counts
2. Each plan item, small fix and state, marked done or not done with the reason
3. Step counts, measured against the targets in section 8
4. Old functions and where each job went
5. Existing checks that changed, with the reason
6. Shared changes you need
7. Known faults

## Working beside other builders

Waves 1 and 2 are built at the same time.

- Never wait for another feature. Check for what it publishes at run time, inside a function, because load order differs. Examples are `Study.session?.start`, `Study.marks?.needFor` and `Study.capture.savers.exam`.
- When it is absent, use the present behaviour, such as `startTimer(id)` or `v8StartSession(code, minutes, true)`. When there is none, leave the control out.
- Names and shapes come from the plan. If another builder's file already exists in `src/`, read it for the real name. Do not edit it.
- Test with only your feature first. Test the connection with a small stub in your check. If the other file builds by the time you finish, run once with both, such as `STUDY_ONLY=F03,F04`.
- Use one browser at a time.
- `Study.session` is published by F04, `Study.marks` by F07, the attendance table editor by F07, and block actions by F02 through `Study.actions.for('block', id)`.

## Browser queue

- `chromium.launch()` from `walk.cjs` waits until one of 3 shared browser slots is free. Launch browsers only through `walk.cjs`.
- A script killed by `timeout` while it waits is not a failure. Allow 10 minutes, and run it in the background when it may take longer than 2.
- Close the browser as soon as the script is done, because others are waiting.
