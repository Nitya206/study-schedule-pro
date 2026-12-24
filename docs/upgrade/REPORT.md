# Study Schedule Pro · Upgrade report

## Touch layout, accent colour and density

### Touch layout
- `.has-touch button` in the original gives every button a 44 px minimum width. Controls that are smaller by design set `min-width:0`.
- Fixed on Tasks, Attendance, Analytics and Settings.
- The top and bottom bars are solid on a phone. Page text showed through them before.

### Accent colour
- `applyVisual` in `src/setup.js` sets `data-accent` on the root. `src/looks.css` holds the colours.
- The stored value `blue` is the default look and is now named Mint. The new value `azure` is Blue.
- High contrast and the Focus scene keep their own colours.

### Density
- Compact tightens spacing, headings and rows. Text size stays the same, and touch controls stay 44 px high.

### Late sessions
- The question about a session that ended on another day now names the day.

### Checks
- `node docs/upgrade/touch.cjs` presses one button of each kind in every section on a touch screen. `COMPACT=1` repeats it in Compact.
- `node docs/upgrade/looks.cjs` tests both settings in every section.
- `merged.cjs` waited a fixed 400 ms for six animation frames, which failed on a busy Mac. It now waits until they arrive.
- `f11.cjs` compared stored data before the Hub had written its search index. It now waits for that index.

### Limits
- The two checks above use Chromium.
- WebKit on macOS, at 393 px with the touch rules on, found 0 faults in every Study section, after 175 button presses, and on the opening screens of the other apps. Switching apps in `app.html` worked there too.
- Safari in the iPhone simulator (iOS 27.3) showed 0 layout faults in every Study section. App switching in `app.html` worked there.
- A physical iPhone and the Home Screen version are still untested.

## Tidy, notifications and demos

### Name
- The app is called Tidy on screen, in the page title, on the Hub card and in notifications.
- File names, links, storage keys and old backups are unchanged.

### Notifications from the Hub
| When | What it says |
| --- | --- |
| Morning (`digestHour`) | One message. The title holds the most important thing, and the text holds up to three more. |
| Start of a part of the day | One message for tasks, planned sessions and rituals together. It is left out when the morning or evening message already said it. |
| Same minute | Tasks with the same time share one message. |
| Evening | Zen and money share one message when they share an hour. |
| Nothing to say | No message. |

- Low attendance joins another message. On Mondays it can come alone.
- A timer gives one message, at its end.
- Every switch still turns off its own part.

### Reminders in Tidy
- Each block gives one alert, the earliest reminder that is on. A break is announced when it starts.
- Settings, Reminders and sounds, Alerts for each block, All brings back one alert for every switch.

### Demos
- Every section has 4 to 6 short demos, 57 in all. A small D beside the title opens them.
- A demo plays in a practice copy of the real app with made-up data. After it, "Try it yourself" lets the user use the copy.
- The copy runs in a sandboxed frame. It keeps its data in memory, has no network and cannot reach the user's own data.
- Once a section's demos were closed, the D leaves the title. "How Tasks works" at the end of the section opens them again, and search finds them under "Demos".
- With reduced motion on, the demo waits for Next step.
- Demos are lists of steps in `src/demo-<section>.js`. `src/demos.js` explains the actions.

### Checks
| Check | What it covers |
| --- | --- |
| `notify.cjs` | One message for each moment, short text, every switch, nothing sent when there is nothing to say |
| `demos.cjs` | Plays every demo to its end, own data unchanged, the D moves after first use. `REAL=1` plays at normal speed and checks the length. |

## Typing, fonts and load

### Typing on an iPhone
- Safari zooms in on a field with text under 16 px. Fields on touch screens are now at least 16 px, at every Text size.
- The bottom menu hides while the keyboard is open (`st-typing` in `src/kit.js`).
- The Zen journal box (12 px) and two Shopping quick-add fields (14.5 px) still cause the zoom.

### Fonts
- The Hub, Procrastination, Zen, Rituals and Shopping pages draw at once and take the Google fonts when they arrive.
- With the fonts held back, their first picture took 0.3 to 0.8 seconds. It took 4.2 to 5.1 seconds before, with fonts 4 seconds late.

### Four years of data
- Session rows, subject lookups and deck lookups are parsed once and kept until the stored text changes (`src/connect.js`, `src/cards.js`). Callers still get copies.
- Session date filters compare times. Logs builds search text only during a search.
- A second tap on Save correction or Remove session after the sheet has closed does nothing. It raised an error before.

### Checks
- `load.cjs` opens every section with a busy term and with four years of data, at quarter speed, and compares the amounts after a reload.
- `monkey.cjs` presses and types at random from fixed seeds. It looks for page errors, native dialogs and broken stored data.
- `sync-load.cjs` syncs four years of data between two devices and edits both while the server is out of reach.
- `fonts.cjs` holds the fonts back and requires a first picture from every app.

### Limits
- Study is 939 KB compressed. On slow internet with a slow phone, it took 6.2 seconds to load fully and 2.7 seconds to show its first picture. The other apps showed theirs in about 1 second.

## Speed

### Study
- Sections that are not on screen are built while the page rests, one at a time (`ui.prepare` in `src/surfaces.js`).
- Analytics, Logs and Settings keep their page when nothing changed.
- Schedule and Attendance draw again when they were built in an earlier minute.
- Date formatters are kept and reused.

### Merged app (trial)
- `outputs/app.html` keeps up to three apps open, each in its own frame, and shows one at a time. `index.html` is unchanged.
- A switch is a message from `hub-nav.js` to `app.html`. Pages opened alone navigate as before.
- A change made in one app reaches the other open apps through the `storage` event in `sync-engine.js`.
- Hidden apps pause their animations and animation frames.
- The app that was used longest ago closes first. Another open app sends its unsent edits.
- It has its own manifest, `app.webmanifest`, and stores no new keys.

### Limits
- It was tested in Chromium. It was not tested on an iPhone or in Safari.
- Text typed in an app that closes is lost, as it is when a page is left.

### Check
- `node docs/upgrade/merged.cjs` runs the cases of the merged app.
- Two checks looked for controls in the whole page and also found those of hidden sections. `bl-cards4` and `bl-exams3` now look in their own section.

## Sync between devices

`outputs/sync-engine.js` merges edits from two devices and downloads only what changed. The server needs no change.

### How it works
- Each device keeps the copy it last shared, in IndexedDB `trackers_sync_v1`. That copy shows what changed on each side.
- An upload names the server copy it was made from. The server refuses it when another device was faster, and the engine merges and sends again.
- Lists merge item by item, and items merge field by field. An edit beats a removal.
- When both devices change the same field, the device that syncs last keeps its value.
- Attendance counts follow the marked classes, and a class marked on both devices counts once.
- A flashcard keeps its latest review whole. Repeating tasks, subscriptions and bought items are not doubled.
- Timers and single values are taken whole from one device.
- First pairing with Merge keeps the items of both sides. The cloud copy wins where one item differs.

### Limits
- Every device needs the new file. A device with the older file still replaces whole lists.
- An item made separately on two devices before pairing has two ids and appears twice.

### Check
- `node docs/upgrade/sync.cjs` runs 27 cases on made-up devices and a made-up server. `SYNC_ENGINE=path` tests another engine.
- The older engine failed 13 of the first 23 cases.
- Requests were compared with supabase-js 2.45.4. No real account was used.

## Issue backlog (pass 4)

Pass 4 fixes the 59 items of `BACKLOG_BRIEF.md`. All are verified, and 96 of 96 checks pass. Details are in `BACKLOG_REPORT.md`.

- Data keys and shapes are kept.
- Focus fits a laptop screen without scrolling.
- Every dropdown opens a menu in the look of the app, where the browser allows it.
- On a Mac with an x86 build of Node, run the checks with `PYTHON=/opt/homebrew/bin/python3`.

## Micro polish (pass 3.5)

Pass 3.5 changes how existing things look, line up, respond and read. Features, flows, data, keys and shortcuts are unchanged. Work happened on the `polish/pass-3.5` branch of a clone, with made-up data only.

### How it was done
- `polish.cjs` measured every page, a form, a confirm and a menu at 390, 820 and 1440 px in both themes (about 10,900 visible controls per run). `polish/shots.cjs` cropped full screens and 2x component sheets from the real app.
- Four agents audited in parallel: Exams and Attendance, Marks and Logs, the daily screens and shell, then Flashcards, Analytics, Settings and the shared overlays. They logged 163 findings (30 priority 1, 87 priority 2, 46 priority 3). The table and evidence are in `polish/AUDIT.md` and `polish/audit/`.
- The lead fixed the shared layer alone (`kit.*`, `surfaces.*`, `vision.css`, `build.py`). Ten agents then fixed one feature each, never sharing a file. `polish/FIXERS.md` is their brief.
- 153 findings are fixed and 10 are partly fixed or left, each with a reason in `AUDIT.md`.

### Changes most people will notice
1. Padding returns on Flashcards, Analytics, Settings and every kit row. The legacy `* {margin:0;padding:0}` reset now sits in the lowest cascade layer (`@layer reset`), so it stops zeroing spacing declared in `@layer vision`.
2. One chip everywhere (`.fx-chip`): 32 px, radius 16, dashed for suggestions, warm for overdue. On touch screens chips keep the 32 px look and get a 44 px target.
3. Pressing Done on Today no longer pushes the page down. Up next buttons share one width.
4. Logs on phones: Save note and its counter are back on screen, and the five filters fit.
5. Attendance on phones: the four results form a 2×2 grid. Editing a goal no longer crushes the course name.
6. Every time reads in 24-hour form (Timer, Analytics, Logs, Settings), matching the planner.
7. One 2 px focus ring, inset inside scrollers and segments, so rings are never cut off.
8. Buttons, segments, chips, fact chips and summaries all react to hover and press. Primary buttons darken on hover.
9. The light theme uses an off-white panel (`#fafbfa`) instead of pure white.
10. Sheets, menus and popovers fade and rise in. Popovers stay beside their control while the page scrolls. Invalid fields turn warm.

### Measurement runs
`polish/run1` is before and `polish/run2` is after. Counts are distinct values over every screen, width and theme.

| Kind | Count before → after | h variants | radius variants | pad variants | font variants | weight variants |
|---|---|---|---|---|---|---|
| button.primary | 170 → 170 | 9 → 7 | 3 → 3 | 6 → 4 | 3 → 3 | 1 → 1 |
| button.default | 158 → 158 | 4 → 4 | 2 → 2 | 5 → 4 | 2 → 2 | 1 → 1 |
| button.quiet | 1216 → 1146 | 3 → 3 | 2 → 2 | 3 → 3 | 2 → 2 | 1 → 1 |
| button.small | 518 → 520 | 3 → 3 | 2 → 2 | 4 → 4 | 3 → 3 | 1 → 1 |
| button.icon | 256 → 544 | 3 → 3 | 2 → 3 | 2 → 2 | 4 → 4 | 2 → 2 |
| button.danger | 12 → 104 | 2 → 3 | 1 → 2 | 2 → 2 | 1 → 2 | 1 → 1 |
| segment | 310 → 310 | 3 → 3 | 1 → 2 | 2 → 3 | 1 → 1 | 1 → 1 |
| field | 972 → 972 | 10 → 10 | 3 → 3 | 7 → 9 | 4 → 4 | 5 → 5 |
| checkbox | 216 → 216 | 6 → 6 | 2 → 2 | 1 → 1 | 1 → 1 | 1 → 1 |
| chip | 198 → 198 | 3 → 2 | 1 → 1 | 1 → 2 | 1 → 1 | 1 → 1 |
| badge | 138 → 132 | 5 → 4 | 3 → 1 | 2 → 1 | 1 → 1 | 1 → 1 |
| row | 318 → 318 | 30 → 37 | 2 → 3 | 7 → 7 | 1 → 1 | 1 → 1 |
| menuitem | 18 → 18 | 4 → 4 | 1 → 1 | 1 → 1 | 1 → 1 | 1 → 1 |
| dialog | 12 → 12 | 4 → 4 | 2 → 2 | 1 → 1 | 1 → 1 | 1 → 1 |
| popover | 6 → 6 | 2 → 2 | 1 → 1 | 1 → 1 | 1 → 1 | 1 → 1 |
| nav | 714 → 714 | 5 → 5 | 3 → 3 | 6 → 6 | 4 → 4 | 4 → 4 |
| other-button | 5386 → 5074 | 86 → 79 | 15 → 12 | 27 → 24 | 13 → 13 | 8 → 9 |

| Rendered inventory (distinct values on visible elements) | Before | After |
|---|---|---|
| radius | 27 | 25 |
| font | 79 | 78 |
| shadow | 44 | 36 |
| transition | 12 | 12 |

| Findings from the measurement script | Before | After |
|---|---|---|
| Icon/label misalignments over 1 px (distinct) | 2 | 7 |
| Touch targets under 44 px at 390 (distinct) | 77 | 76 |
| Clipped, wrapped or overflowing (distinct) | 38 | 34 |
| Page or element past the right edge (all screens) | 12 | 4 |

The `chip` row counts `.st-fact` only; the new `.fx-chip` instances count under `other-button`.

Remaining differences within one kind, and why:
- **Primary 34/44/50/52:** 34 small, 44 default and 50 large are the scale. The 52 px Attendance confirm bar and Flashcards hero start are the two leftovers; they belong on `.large` next pass.
- **Icon buttons 34/44:** 34 on fine pointers, 44 on touch and for the sheet close. The 0 radius rows are F02 row actions that sit in a square column so every row lines up.
- **Danger 34/44:** small row actions and sheet actions.
- **Segments 36 inside 44, phone 44:** the control is 44 px tall everywhere; phones drop the inner padding to keep a 44 px target.
- **Fields 39/42/58:** 39 is the sibling Hub search (out of scope), 42 is the borderless capture input and the deck picker inside their bars, 58 is a textarea.
- **Checkbox 20/22/28:** 20 is a checkbox, 28 is a switch, 22 is the Timer option switch.
- **Badges 32/44:** Analytics gap badges are buttons, so they take control sizes.
- **Menu item 44/49:** items with a detail line are two lines tall.
- **Dialog radius 18/22:** phones show a bottom sheet with 22 px top corners.
- **Rows:** row height follows content; padding comes from the kit.
- **Icon and label offsets (7):** the Tasks timer split control (30×34 by design) and the Schedule options button, which is 56 px wide so row columns line up.

### Checks
- Full suite on the final build (`run-all.sh` plus `f01`–`f12` and `marksrules`, 37 checks): 36 pass. `check.cjs` reports 0 syntax failures, 0 new ESLint errors, 0 TypeScript diagnostics and published HTML matching source.
- `planner` "a year of data stays fast" times `Study.recommend()` against 100 ms by wall clock. It fails on this cloud machine before and after the pass (172–202 ms on the untouched build, 112 ms on the final one).
- `usability` failed twice inside the full parallel run, at two different timing-sensitive steps (a 90 ms wait after a colour-scheme change), and passed both times when rerun alone, as `run-all.sh` does.
- Two checks pinned the old 12-hour wording and now expect 24-hour text: `f04.cjs` line 68 and `f09.cjs` lines 100, 162, 176 and 179. Their strength is unchanged.
- `walk.cjs` `open()` takes an optional device scale factor for 2x crops.
- Contrast (`contrast.cjs` at 390, 820, 1440, both themes): no new violations. The `.brand` button-name note at 820 exists on the baseline too.
- 200% zoom (720 and 480 px layouts): no page scrolls sideways.
- Keyboard focus: `focus.cjs`, `keyboard.cjs` and `focus-access` style rings use the shared token.
- Blind review: an agent that had not seen the work compared 16 unlabelled pairs in random order. It preferred the new version 14 times, saw no difference once (fields), and preferred the old confirm because its delete button was a solid red. The delete button is solid again (`--danger`).

### Crops
Before on the left, after on the right, in `polish/report/`: every screen at 1440 dark and 390 light, the form, confirm and menu at 390 dark, and component sheets (`part-*.jpg`). Full screens for every width and theme are in `polish/before/screens` and `polish/after/screens`.

### Left alone, and why
- Exit animations for sheets and popovers: checks and focus return rely on the dialog leaving the DOM at once. Arrivals animate; exits are instant.
- One shared row-menu icon across Today, Tasks and Schedule (N11): needs the three files together. The `ellipsis` icon is now in the build for the next pass.
- The Exams date editor still wraps the time on narrow rows; it needs a layout decision.
- Native date and time pickers follow the browser locale.

### Not tested
- Real touch devices, Safari and Firefox. Only Chromium headless was used.
- Real motion timing: the fake clock freezes CSS animations, so motion was checked by reading the CSS and stepping frames, not by watching it run.
- Your own data. Everything used made-up fixtures.

### For the next pass
Bugs and flow problems found during the audit are listed under "For the next pass" in `polish/AUDIT.md`. The most useful: the Hub app switcher keeps hidden links focusable (`outputs/hub-nav.js`), focus returns to the page body after a toast Undo, a merged end-term paste in Marks opens no preview, the `e` key on an exam row doesn't open the date editor, and two primaries show in the Exams plan sheet while a step is being edited.

### Round 2: the left issues (Dec 23)

Same branch, same scope rules. Three groups were asked for.

| Group | Fixed | Left |
|---|---|---|
| The 10 partly fixed findings (E15, E19, M01, L12, L13, T03, N11, N13, O04, P02) | 10 | 0 |
| "For the next pass" items in AUDIT.md (23) | 12 fixed, 8 decided as choices, 2 already fixed by round 1 | 0; 1 was a measurement artifact, not a bug |
| Planner check "a year of data stays fast" | Passes: Study.recommend() 33 ms → 2.5 ms; the check's timed write 172–202 ms → 55 ms | 0 |

**Why the planner was slow.** recommend() recomputed the same per-task numbers for every comparison, and every write redrew views that were not on screen (Analytics about 19 ms, the Timer about 18 ms). Now one ranking reuses its numbers (results are byte-identical), and hidden Analytics and Timer views are marked stale and drawn when shown.

**Sheet and menu exit (O04).** The real sheet or menu still leaves at once, because checks, focus return and keys rely on it. An inert copy with no ids or names fades for 150 ms in its place. Reduced motion turns it off.

**Choices made (all reversible):**
- Native date and time pickers stay, with the app's own date and 24-hour time shown beside them (exams).
- An assumed maximum in Marks shows a dashed underline and a hint; no calculation changed.
- Logs filters stay hidden until something is recorded.
- Both searches stay in the header; the Hub one is named "Search all apps".
- "New suggestions" takes the place of the Up next header actions.
- Facts are solid chips, reasons and suggestions are dashed.
- Task priority shows once, as the chip.
- Keyboard shortcuts button hidden on touch-only devices.
- Notes say Remove, like sessions and distractions.

**Checks changed (same thing tested):**
- `f05.cjs:113`: new readiness wording.
- `f10.cjs:218`, `review.cjs:50`: "Delete note" → "Remove note".
- `keyboard.cjs:24`: Hub search's new name.
- `usability.cjs:29`: waits up to 1 s for the system theme to apply instead of a fixed 90 ms. The round-1 build also missed 90 ms on this machine (150–270 ms measured for both builds).

**Shared Hub file.** `outputs/hub-nav.js` now makes the closed app switcher and Hub search inert and hidden after their fade, so Tab no longer walks into them. It is shared by every Hub app, so it is worth a look when merging.

**Results.** Full suite 37 of 37 (f12 and usability needed a solo rerun under load; both pass alone). check.cjs: published HTML matches source, 0 TypeScript diagnostics, 0 new ESLint errors. Contrast clean in both themes, including the header brand button that was flagged before. Before/after crops: `polish/round2/`.

**Left for the next pass** (noticed during round 2, not on the list): see "Left after round 2" in AUDIT.md.

## Feature rework (pass 3)

Pass 3 replaced how each feature works (not only how it looks) while keeping every saved-data key and legacy read intact in [IDENTITY.md](IDENTITY.md). All twelve reworked features build together into `outputs/Study-Schedule-Pro.html` with `0` ESLint errors, `0` TypeScript errors, strict backup/recovery passing, and `0` contrast violations across all 11 views in light and dark.

Flow recordings: [Today start/pause (390 dark)](rework/flows/today-start-pause-390.webm) · [Palette capture → Marks (1440 dark)](rework/flows/palette-capture-1440.webm) · [Exams → Marks (1440 dark)](rework/flows/exams-to-marks-1440.webm).

### Per-feature summary

|ID|Feature|Level|Old mechanism → New mechanism|Steps & mental work (before → after)|Connections|
|---|---|---|---|---|---|
|F01|Today|Smarter|Scraped hidden widget for one subject → `Study.recommend()` ranked hero + queue of four with reasons, inline verbs (`Start`, `Done`, `Check in`, `Review`), live countdown, tier switches, `Not now`, drag/Alt-arrow pin|Start/pause/finish stay on Today in 1 click each; zero hunting for overdue or class items|Reads F02/F03/F05/F06/F07/F08/F09; launches F04/F06/F08 in place|
|F02|Schedule|Smarter|Old modal with undated weekly skips → Week strip with real dates, List & Hours views, inline add/edit, typed/pasted lines, dated overrides/outcomes, `Plan my week`, weekly rule prompts, ICS export|Monday 3 classes + 2 study: 3 clicks / 20 keys inline (target 4 / 46); Copy day 3–4 clicks; Move 30m 2 clicks|Feeds F01/F06/F10/F09; accepts F03/F05 blocks; links F11 term dates|
|F03|Tasks|Smarter|Multi-field modal + static list → Typed add line with chips/repeats, `Do next`/`Waiting`/`Later` groups, inline edit, overdue banner, saved views, bulk select, `Fit today`/`Place`, Hub tick-through + undo|Add task: 10 clicks / 39 keys → 1 click / 35 keys; Finish+undo: 2 clicks; Bulk 3 tasks: 5 clicks|Places into F02; links F05 exams; starts F04; ticks Hub Ritual/Zen/Sleep/Shopping/Budget|
|F04|Focus and timers|Reinvented|Separate Lobdell/task/stopwatch modals → Single live segmented session (`Study.session`), method strip with reason chip, distractions, laps, wake lock, return-after-sleep sheet, single Finish strip, lake Focus overlay|Start prefilled: 6 clicks → 2 clicks; Quick 25 from Today: 1 click; Pause/Finish: 2 clicks|Writes shared ledger for F01/F09/F10; updates F03 tasks & F05 topic confidence|
|F05|Exams|Smarter|Separate modal + static list → Typed composer, datesheet paste, readiness against free hours & Marks `needFor`, `Needs attention` sort, study plan preview & repair, post-exam rating + `Add reappear exam`|Add exam: 4 clicks / 8 keys → 1 click / 23 keys; Plan: 2 clicks; Datesheet paste: 2 clicks + 1 paste|Links F02 calendar/clashes, F07 `needFor`, F08 exam fit, F01 facts line|
|F06|Attendance|Smarter|Manual course form + duplicate timetable → Schedule-derived check-in, `Confirm day`, course rows with skip budget/outlook/marks-table row, `Plan absence` emitting `Attend` badges, portal sync preview|Confirm 4 classes: 4 clicks → 1 click; Fix yesterday: 2 clicks; Goal edit: 1 click + 3 keys|Pulls F02 classes; feeds F01 hero/risk fact; reads F07 attendance marks table|
|F07|Marks|Smarter|Two-mode manual calculator → Unified term/course ledger, portal paste preview, inline scores/credits/actual grades, authoritative LPU pass/fail & TGPA/CGPA rules, aim planning, saved plans, retake attempts, migration review|CA score: 6 clicks / 16 keys → 1 click / 3 keys; ETE to pass: 0 clicks; TGPA goal live|Publishes `needFor` to F05/F01 and attendance table editor to F06|
|F08|Flashcards|Smarter|Basic deck modal → Inline composer & paste list, deck rows, Memory (FSRS-4.5) or Classic timing, exam-fit scheduling, catch-up spread strip, run sheet with drag/keys/Undo, review time in ledger|Add 10 cards: 1 click + text; Review 10: 22 keys; Link to exam: 2 clicks|Links F05 exams/topics; writes ledger time; launches from F01 due pill|
|F09|Analytics|Smarter|Chart.js canvases + manual math → Answer panel sentence, worst-first subject rows, catch-up draft with undo, ledger-based HTML Week/Habits/Goals charts with accessible tables, CSV/text/print export|See behind subject: ≤2 clicks no scroll; Report CSV: 2 clicks|Reads ledger for exact agreement with F01 & F10; opens F10 log sheet|
|F10|Logs and reviews|Smarter|Passive lists + 30-entry cap → `Check your record` (missed block/overlap/long session + Ignore), searchable timeline, `Study.logbook.open` sheet, inline Correct/Remove preserving originals, daily & versioned weekly reviews|Log missed block: 2 clicks; Fix duration: 1 click + digits + Enter; Note: 1 click + Ctrl/⌘+Enter|Shares ledger with F01/F04/F09; sends target proposals & missed-block outcomes to F02/F11|
|F11|Settings and setup|Smarter|Long static form + batch draft → First-run paste setup card, live Subjects rows with rename/merge/remove/Subject page, Term dates/holidays/overrides, Targets & smart rules, Backup/restore points, searchable Settings|Add 5 subjects: 1 click; Rename: 2 clicks; Today's goal: 1 click + 2 keys; Export: 2 clicks|Propagates rename/merge across F01–F12; links F01/F04/F08/F10/F12 settings rows|
|F12|Navigation and capture|Smarter|Desktop-only palette + Today-only capture → Unified `Search study` input on every width (390 thumb button, `Ctrl/⌘+K`, Today field, `#capture?q=`), named capture readings, Actions key (`→`), learned places with Forget, `G` sequences, hashes, scroll/open restore, System theme, live `?` help|Marks by keyboard: 0 clicks / 7 keys (desktop) or 2 taps + 5 keys (390)|Routes capture directly into F02/F03/F05/F06/F08/F10/F11 with Undo & Open|

### Fixes completed during joining and Step 4 verification

- Fixed `Study.planner.on()` stale empty cache on reload before `loadScheduleState()` (`src/planner.js`), resolving all 3 `f01.cjs` failures.
- Cleared all 11 TypeScript errors and 2 ESLint errors → **0 TS, 0 ESLint** (`src/records.js`, `src/academiccraft.js`, `src/exams.js`, `src/insights.js`, `src/setup.js`, `docs/upgrade/contracts.d.ts`).
- Fixed `card Other | Front | Back` capture error (`"Pick a subject or create undefined"`) in `src/capture.js` and `src/finder.js`.
- Kept Marks `More` menu visible with 0 semesters so *"Try a goal without courses"*, *"Attendance marks table"*, and *"Rules and grade bands"* stay reachable (`src/marks.js`).
- Added the 5 missing Settings rows (`streakMin`, `todayTiers`, `focusMethod`, `logChecks`, `learnPlaces` + *Forget all*) in `src/setup.js` and `src/setup.css`.
- Fixed 400-task `Study.recommend()` perf spike (220 ms → 75–84 ms) and non-transitive `P.propose` sort in `src/planner.js`.
- Wrapped bare `S.links.dismiss` calls in `S.undo.run()`, added smart settings to `Reset settings` (`src/attendance.js`, `src/setup.js`), guarded `linkDeck` Undo toast on `change().ok` (`src/cards.js`), and added Hub-lock validators to `time`, `window`, and `list` (`src/tasklist.js`).
- Deduplicated repeated subject code prefixes on exam titles (`src/exams.js`, `src/surfaces.js`) and restored focus to `Open Focus` when closing the F04 Focus overlay with Escape (`src/session.js`).
- Updated and swapped all legacy checks (`regression.cjs`, `craft-check.cjs`, `review.cjs`, `folds.cjs`, `plots.cjs`, `usability.cjs`, `craft-interactions.cjs`, `signatures.cjs`, `tasks.cjs`, `desk.cjs`, `file-open.cjs`, `academic.cjs`, `data.cjs`, `timework.cjs`, `focus.cjs`, `connect.cjs`).

### Verification results

- `check.cjs --strict-types`: assembly matches source, 38 scripts parsed, **0 ESLint errors** (14 baseline), **0 TypeScript diagnostics** (113 baseline), strict backup/recovery contract **PASS**.
- `run-all.sh`: all 24 entries pass (`regression` 390/820/1440, `surfaces`, `layer`, `planner`, `capture`, `check`, `connect`, `focus`, `file-open`, `tasks`, `timework`, `signatures`, `academic`, `review`, `data`, `compat`, `reopen`, `chaos`, `keyboard`, `offline`, `usability`, `desk`).
- `marksrules.cjs`: **69/69 PASS**. `contrast.cjs`: **0 violations** across all 11 views × dark and light.
- Feature checks `f01`–`f12`: all 12 pass on the full 12-feature build.
- Live Step 4 verification (realistic made-up LPU CSE data at 390, 820, 1440 px × dark and light): **0 overflow** across 66 view × width × theme combos, **0 page errors**, **0 native dialogs**, **0 external requests**, `prefers-reduced-motion: reduce` stops animations, all cross-feature journeys and subject rename pass end-to-end.

### Deferred and known limits

- **Unlink for attendance courses, marks courses, and flashcard decks**: they still match by name/code across `connect.js`, `attendance.js`, `marks.js`, `cards.js`, and `setup.js`; needs an explicit opt-out sentinel.
- **F11 4-token paste (`CODE Name Credits WeeklyHours`)**: paste supports the 3 documented line formats (`CODE Name Credits`, `CODE Credits`, `CODE WeeklyHours`) with one global hours/credits choice.
- **Minor polish left open**: legacy `src/focus.*` and hidden old Settings markup (`desk.js` still queries `#settingsContent`); a few small 390 px chip/link targets (24–36 px tall) and bottom-right toast occasionally overlapping Today's Daily goal card on 1440 px; F04 `0s` Finish toast pairs `"nothing was saved"` with an Undo that restores the stopped timer; F02 `13:00 → 12:00` parses as a 23-hour overnight block; `marks.js` legacy `applyCalibration()` shim runs multiple undo steps; `cards.js` `syncFit` runs silently on load/day rollover (mitigated by `Moved up for <exam>` badge and `baseDue`).
- **Marks estimates change on first load** for legacy data (LPU grade bands, total < 40 = E, 30% rules); the page lists every changed course and keeps a snapshot in the device store.
- **Not tested on real hardware**: laptop sleep, OS notifications, sync between two physical devices, Safari/Firefox, real calendar app ICS import.
- **User-confirmed rules applied**: ETE+MTE combined uses weightage (with setting), GPA display is **truncated** to 2 decimals (changed from rounded), exact boundary comparison for decimal totals, 5 reappear attempts, 30% rule on retakes, 2-hour labs count as **2 attendance classes** by default (changed from 1), and study suggestion hours stay `08:00`–`22:00`. Still open: theory+practical retake split (default: MTE weight spread) and attendance % → marks brackets (default: empty until entered).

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
