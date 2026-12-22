# Fixer brief: pass 3.5 micro polish

You fix the polish findings for one feature of Study Schedule Pro. Read this file, then `CLAUDE.md`, `docs/upgrade/DESIGN.md`, `docs/upgrade/rework/BUILDERS.md` ("Look", "Shared layer", "Code"), then your findings file in `docs/upgrade/polish/`.

## Goal
Nobody should be able to name one big change afterwards. They should feel that everything fits. Each change must remove an inconsistency, fix something visibly off, or make an action feel clearer at normal zoom. No decoration.

## Rules
| Topic | Rule |
|---|---|
| Files | Edit only the files your prompt lists. Never edit another file, even briefly. Legacy files that several features share (`records.css`, `academiccraft.css`, `ledger.css`, `polish.css`, `foundation.css`, `vision.css`, `home.css` unless listed) are off limits: override from your own file with a scoped selector and `!important` where an old rule wins |
| Shared layer | `kit.*`, `surfaces.*`, `vision.css` and `build.py` belong to the lead. If a fix belongs there, don't patch around it badly: name it under "Shared requests" in your report |
| Scope | Look, alignment, spacing, sizes, colour use, borders, shadows, icons, type, states, transitions, scrollbars and short interface text. No change to features, flows, steps, navigation, page structure, logic, calculations, saved data, keys or shortcuts |
| Bugs | A real bug or flow problem goes under "For the next pass" in your report. Fix it only if this pass caused it |
| Git | No commit, stash, checkout, reset or branch |
| Output | Never write to `outputs/`. Build to `/tmp/fix-<your id>/draft.html` |
| Tools | Do not call any `mcp__hearthbot__` tool. Install nothing |
| Checks | Never weaken, skip or edit a check. A newly failing check is yours until you prove otherwise |
| Data | Test only with the made-up fixtures |
| Processes | Stop every process you start. Don't kill processes you didn't start |

## What the lead already changed in the shared layer
Build on these. Many findings marked Shared are already fixed; verify them on your screens and skip them.

- **Legacy reset** (`* {margin:0;padding:0}` in the original) now sits in `@layer reset`, the lowest layer. Padding and margin declared inside `@layer vision` without `!important` now apply. Look for places that changed because of this (newly padded rows, cards, panels) and correct any that now look wrong.
- **Focus ring:** one recipe, `--ring` (2px solid `--blue`) with `--ring-off` (2px). Use `outline:var(--ring)!important;outline-offset:var(--ring-off)!important` in local focus rules, or delete local focus rules that only repeat it. Inside scrolling containers and full-bleed rows use an inset offset (`-2px`).
- **Buttons:** `.fx-btn` default 44 px, `.small` 34 px on fine pointers, `.large` 50 px (r14, 16 px) for the one hero action of a screen, `.quiet.flush` pulls a quiet button's label onto the text column. Primary hover darkens. Busy state: set `aria-busy="true"` on a `.fx-btn`, the label hides, a spinner shows, the width stays.
- **Chip:** `.fx-chip` (32 px desktop, 44 px phone or coarse pointer, radius 16, 500 13 px, `--well`, 1 px `--line`; `.auto` dashed `--rim` for suggestions, `.warn`, `.good`, `[aria-pressed=true]` selected). Helper `Study.kit.chip(text,{tone,attrs,html})` returns a button when `attrs` is given and a span otherwise. `.st-fact` now has the same metrics. Replace one-off chip and pill styles (`.f01-chip`, `.f03-reason`, `.f05-offer`, `.f05-bump`, `.f05-rate button`, `.f05-picks button`, `.f06-chip`, `.f07-chip`, Timer `.fx-badge.auto` chips) with `.fx-chip`, keeping their data attributes and behaviour.
- **Text link:** `.st-link` (inline, `--blue`, 560, underline in `--rim`, 44 px tall on coarse pointers). Use it for inline text actions such as "Link to Marks".
- **Segmented control:** 44 px total on desktop (36 px buttons inside 3 px padding, radius 12 outer / 8 inner); on phones the buttons are 44 px with no inner padding. Unpressed buttons have hover. Focus is inset.
- **Fields:** `.fx-input` uses tabular digits, has a hover border and a disabled look. Number inputs have no spinners. Invalid fields turn `--warm`.
- **Checkbox:** `[data-feature] input[type=checkbox]` is 20 px with `accent-color:var(--action)`. Remove local sizes that differ.
- **Kit:** `.fx-stat` aligns to the top. `.fx-dial strong` scales with the dial. `kit.empty()` wraps its action markup in `.fx-actions` (centred). `.fx-head h2` and `.fx-empty p` use balanced wrapping.
- **Overlays:** sheets, popovers and menus fade and rise in (spring) and fade out faster (110–130 ms). Popovers follow their control on scroll and flip origin when they open above. Close is an 18 px icon. Danger buttons in sheets are outlined in `--warm`. Overlay radius token `--r-float` (18 px). Toasts are 14 px radius and span the gutters on phones.
- **Global:** themed `::selection`, scrollbars, placeholder and caret. `scroll-padding` keeps focused items clear of the sticky header and the phone nav. Light theme `--panel` is `#fafbfa` (the user finds pure white hard on the eyes; never introduce `#fff` surfaces).

## Scale to stay on
| Token | Values |
|---|---|
| Control height | 34 small (fine pointer), 44 default, 50 large. 32 chips on desktop, 44 on touch. 24 badges (not interactive) |
| Radius | 8 inner segment, 10 small button, 12 control and field, 16 chip, 18 overlay (`--r-float`), 20 panel (18 on phones) |
| Inner radius | outer radius minus the gap between the edges |
| Spacing | 4 px rhythm: 4, 8, 12, 16, 22 (panel), 18 (page gap) |
| Type | 38/30 page title, 18 panel title, 15 body, 14 control, 13 meta, 12 caption. Weights 400, 560, 600 |
| Icons | Lucide, 18 px in controls, 16 px in chips and dense rows, 28 px in empty states |
| Shadow | `--lift` for panels, `--float` for overlays, none on controls |
| Motion | `--press` on contact, `--settle` on release and hover, `--spring` for arrivals. Transform and opacity only. Nothing under reduced motion |
| Numbers | Tabular figures for anything that changes or lines up in columns |
| Time | 24-hour `HH:MM`, like the rest of the app (`Study.planner` uses it). Dates show weekday, day and month |

## Build and test
```
cd /home/claude/study-schedule-pro
mkdir -p /tmp/fix-<id> && STUDY_OUT=/tmp/fix-<id>/draft.html python3 build.py
cd docs/upgrade && STUDY_FILE=/tmp/fix-<id>/draft.html node fXX.cjs
```
- The full build includes other fixers' half-done files. If the page throws an error from a file you don't own, wait a minute and rebuild.
- Screenshots: `docs/upgrade/polish/seed.cjs` exports `seeded(browser,width,theme,'full'|'empty',scale)`, `visit(page,name)` and `chromium`. Set `STUDY_FILE` to your draft. Pass `animations:'disabled'` to `page.screenshot`, because the fake clock freezes CSS animations. Use `page.clock.runFor(ms)` instead of waits.
- Only 3 browsers may run at once across the machine (`chromium.launch` queues). Use one browser with several contexts and close it quickly. Batch your screenshots.
- `polish.cjs` measures controls: `cd docs/upgrade && STUDY_FILE=/tmp/fix-<id>/draft.html PAGES=exams node polish.cjs /tmp/fix-<id>/measure` writes a `summary.md` you can compare with `polish/run1/summary.md`.
- Look at your screens at 390, 820 and 1440 px in both themes, full and empty, before you report. Check hover, press, focus and disabled, and that nothing jumps when a row is added, a mark is saved, a timer ticks or a message appears.
- Run your feature's check (and any check your prompt names) on your final draft. Report the pass and fail counts.

## Report
Reply with these items only.
1. Files changed
2. Each finding ID: fixed, partly fixed or left, with a one-line reason for anything not fixed
3. Checks run and their results
4. Shared requests (file, selector, change, why)
5. For the next pass (bugs or flow problems)
