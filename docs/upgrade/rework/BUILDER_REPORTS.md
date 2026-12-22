# Builder reports

Each builder wrote its report when it finished. Shared faults listed here may be fixed since. `BUILD_LOG.md` has the current state.

---

# F02 Schedule

F02 Schedule is built. `docs/upgrade/f02.cjs` passes 37 of 37, alone and in builds with F04 and with F05 plus F11. My build has zero TypeScript diagnostics.

`surfaces`, `planner`, `capture`, `connect` and `layer` showed no failures, and `contrast` is clean for Schedule. I ran them just before my last edit, which changed only how typed hours are read. `regression.cjs` ran earlier still and fails in two places (item 5).

### 1. Files

| File | Lines |
|---|---|
| `src/schedule.js` | about 1,015 |
| `src/schedule.css` | 216 |
| `src/schedule.py` | 17 |
| `docs/upgrade/f02.cjs` | about 408 |

### 2. Plan items

All of these are done:
- **Layout:** week strip with real dates, agenda, Hours view, plan panel and balance per subject.
- **Adding:** inline row, typed and pasted lines, Build from attendance, tap on a free time.
- **Changing:** edit in place, options popover (a sheet at 390), drag and resize at 820 and up, keys, clash choices, one replacement time, Copy day.
- **Planning:** Plan my week, with accept, edit, drop, split and Accept all.
- **Outcomes:** Followed and Missed, with a session deciding first.
- **Rules:** three matching weeks offer a weekly rule with "Never ask". Older undated changes get This week only, Every week or Clear.
- **Other:** planning hours and protected times, calendar export, print, reminders that follow dated changes.

| Fix | State |
|---|---|
| SF-1 to SF-15 | Done |
| Core (skips carry a date) | Done |
| A02-1 to A02-5 | Pass |

- **ICS:** the check expands the file and compares it with `P.on` for every date. It covers `RRULE`, `EXDATE`, `RECURRENCE-ID`, a holiday, a class that follows another weekday, and one-off blocks. I have not opened the file in a real calendar app.
- **"Add term dates":** this link shows only when F11 is built.
- **Attend badges:** these show only when F06 publishes facts for blocks. I tested neither the badges nor the link.

### 3. Steps against section 8

| Job | Target | Result |
|---|---|---|
| Monday, 3 classes and 2 study, inline | 4 clicks, 46 keys | 3 clicks, 20 keys |
| The same, typed | 2 clicks, 67 keys | 2 clicks, 57 keys |
| Copy Monday to Wednesday | 4 clicks | 4, or 3 for Tue to Fri with the preset |
| Move 30 min | 3 clicks | 2 |
| Skip and restore | 2 clicks | 2 |
| Followed | 0 with a session, 1 without | 0 and 1 |
| Change subject | 2 clicks, 4 keys | 1 click, 4 keys |
| Export term | 3 clicks | 3 |
| Plan against targets | 0 | 0 |
| Plan the week's gap | 2 clicks | 2 |

The script measured the inline, typed, preset-copy and export rows. I counted the others from the flow.

### 4. Old functions

All 34 names still exist.

| Functions | Where the job went |
|---|---|
| `renderDayNav`, `renderSchedule`, `renderTimeSlots`, `updateScheduleStats` | Redraw the page. `renderDayNav` also follows `currentDay`. |
| `selectScheduleDay`, `showDailyPlanner` | Open that day. The second opens Hours. |
| `calculateDayStats` | Same return shape, read from `P.on` |
| `renderSlotActions`, `renderBufferChoices` | Return the new row controls |
| `adjustSlot`, `skipSlot`, `unskipSlot`, `chooseBuffer`, `undoBuffer` | Change one date through `P.change` |
| `toggleCompletedBlocks` | Tools menu |
| `resetWeek`, `showWeeklyResetSummary`, `confirmWeeklyReset` | Clear changes this week. The third skips the dialog. |
| `updateCurrentActivity` | Fills the same Today elements |
| `downloadICS`, `formatDateForICS`, `formatDateTimeForICS` | Export calendar |
| `copyDaySchedule`, `executeCopyDay` | Copy day |
| `openEditScheduleModal`, `addEditSlotRow`, `editSlotRowHtml`, `saveEditScheduleModal` | Inline add row |
| `printSchedule` | Prints at once |
| `markBlockFollowed`, `getScheduleAccuracyPercent`, `updateScheduleAccuracyDisplay` | Dated outcomes, plus the old counts |
| `initSmartDnD`, `v7DecoratePlannedBlocks` | Empty now. Linking a task to a block and the row chips do this. |
| `checkNotifications`, `scheduleEnhancedNotifications` | Read `P.on(today)` |

- **Planned tasks:** `studypro_v7_planned` moves into links once, and the old key stays.
- **Loading:** `schedule.py` also makes `loadScheduleState` start from empty days. Without that, undoing the first block ever added left it on screen.

### 5. Existing checks that changed

`regression.cjs` scored 23 of 25 in each of its four runs. "F02 create schedule block" clicks the old modal, which is gone. "F11 reload retains feature data" then fails only because that block was never made. The F02 step needs rewriting to use the inline row.

### 6. Shared changes needed

- **`src/surfaces.js`, `ui.editable`:** a list saves on its first typed letter, and the next letters then trigger page shortcuts. I worked around it in F02, but other features with list fields will meet it.
- **`src/planner.js`:** a single date cannot override an old undated skip or buffer. Those blocks therefore show "Restore every Monday".
- **`src/capture.js`:** "2-3" reads as 02:00 and "11-1" ends at 01:00. F02 corrects both to the afternoon and marks them as assumed. Other callers still get the night times.
- **`REPORT.md` and `BACKLOG.md`:** neither is updated, because they are not my files.

### 7. Known faults

- On touch screens and at 390, type and room are edited in the options sheet, because the small text cannot hold a 44 px target.
- A one-off block moves to another date only through the Date field. Dragging works within one day.
- My `regression.cjs` run rewrote images and JSON in `docs/upgrade/future/walk/`. Other builders write there too, so do not take those files as F02 evidence.

---

# F03 Tasks

F03 Tasks is finished. The last full `f03.cjs` runs passed 39 of 39, both with F03 alone and with every feature except F01 and F10. Those two were still being edited, so I left them out.

The F03 and F04 pair also passed 39 of 39. That run came before the last CSS edits, which only affect phones. An earlier run on the F03 build missed one check, "finish and undo". It then passed six times on its own and in a full rerun, so I put the miss down to load.

### 1. Files

| File | Lines |
|---|---|
| `src/tasklist.js` | 1185 |
| `src/tasklist.css` | 159 |
| `src/tasklist.py` | 18 |
| `docs/upgrade/f03.cjs` | 393 |

The type check reports nothing for the F03 build. `usability.cjs` also rewrote `docs/upgrade/after/active-*.png` when I ran it.

### 2. Plan items

| Item | Status |
|---|---|
| Adding 1 to 6 | Done. The wording of the "high" offer comes from the shared chips. |
| Rows 1 to 7 | Done, with one difference at 390 px. Tapping a title or value opens the task sheet, and the value is edited there. |
| Order 1 to 7 | Done. Only "Do next" rows move by hand. In "My order", every row moves. |
| Placing 1 to 4 | Done. Split parts are at least 25 minutes. |
| Overdue banner | Done. It folds to one line at 390 px. |
| Bar, saved views and bulk | Done |
| All five states | Done |
| Keyboard | Done |
| 390 px rules | Done. The first task shows above the nav even with the hint and the banner. |
| SF-1 to SF-16 | Done |

- **Hub:** Ritual, Zen, Sleep, shopping and budget tasks each tick through to their own store and undo. Undoing a budget tick removes only its own payment.
- **Repeats:** A finished repeat makes one successor, also after undo and reload. A successor that was deleted stays deleted.
- **Migration:** It saves a copy of the old data first. A second load writes nothing.
- **Not checked:** I tested reordering with Alt and the arrow keys, but not with a pointer drag.

### 3. Step counts

| Task | Target | Measured |
|---|---|---|
| Add a task | 1 click, 53 keys | 1 click, 38 keys (shorter sample text) |
| Add a weekly task | 1 click, 36 keys | 1 click, 32 keys |
| Edit title, date and subject | 5 clicks | 4 clicks |
| Add two steps | 1 click, 46 keys | 1 click, 32 keys |
| Finish and undo | 2 | 2 |
| Finish three tasks in bulk | 5 | 5 |
| Overdue CSE205 | 3, then 1 | 3, then 1 |
| Start time | 1 | 1 |
| Fit today | 2 | 2 |
| Reorder | 0, or 1 drag | 1 Alt and arrow press |

With 400 tasks, a redraw takes about 10 ms, a tick about 55 ms and a search about 20 ms.

### 4. Old functions

Every name in section 7.3 still exists.

| Old functions | Where the job went |
|---|---|
| `addTodo`, form defaults, multi-subject, `todoWhenChanged`, `todoEstChanged` | Add line and its More panel |
| `parseTodoEstimate` | Unchanged, and used by the estimate field |
| `todoEstHint` | Unchanged. The "usually take" chip does its job. |
| `createTasks`, `changeTaskCompletion`, `removeTasks`, `toggleComplete`, `deleteTodo` | Same arguments, ids and Hub flags. `createTasks` still returns true or false. |
| `nextRecurringOccurrence`, `processRecurringTodos` | Weekday repeats, with `recurring` still written |
| Search, tag, subject, kind and `v7` filters | One filter state behind the bar |
| Subtasks, links, reminder, progress, dependency | The open row |
| Focus task functions | Main focus strip and the row menu |
| Bulk functions | Select mode |
| Template and archive functions | Sheets under Tools |
| `togglePinTodo` | Row menu |
| `autoSortTodos` | Sort menu |
| `sortTodosWithPinned` | Kept as a helper |
| Drag handlers, `v7DecorateTodos`, `v7ApplyFilter`, `injectSmartFilterBar` | Now empty. `ui.reorder` and the new rows do the work. |
| `openDeskTasks`, `searchEveryTask` | Same jobs. An empty search offers "Search all lists". |

### 5. Existing checks

These pass on the F03 build: surfaces, planner, capture, connect, compat, chaos, usability, keyboard and contrast. Regression passes 25 of 25 at each width and theme.

Four scripts need edits, because they name parts of the old page:

| Script | Edit | Tested |
|---|---|---|
| `tasks.cjs` | Type "every day" instead of using `#taskDetails` and `#todoRecurring`. Use `button.task-add:visible` and `.f03-row .title`. | Passes in a scratch copy |
| `desk.cjs` | `.todo-text` becomes `.f03-row .title`. `#todoSearchInput` becomes `#f03Search`. | Passes in a scratch copy |
| `layer.cjs` | Read the last task action with `.at(-1)`, because F03 now registers actions first. | Passes in a scratch copy |
| `file-open.cjs` | `.todo-text` becomes `.f03-row .title`. | Not run |

### 6. Shared changes needed

1. **`src/setup.js`, `syncTarget` (F12):** On a profile with subjects but no saved settings, it writes the whole settings object at load, including `themeMode: 'dark'`. This switches Auto users on a light system to dark. It should write only its own fields.
2. **`contracts.d.ts`:** Add `also?: () => void` to `StudyUndoOptions`. I used a cast for now.
3. **`planner.js`:** Cache `P.tracked` and `P.estimate`, and make `taskOrder` skip tasks marked not done. `tasklist.js` overrides all three today.

### 7. Known faults

- A shopping task leaves the list once its tick syncs, so a late undo can be refused.
- Without F04, Stop still opens the old notes dialog before it saves. With F04 it saves at once.
- Reminders fire only while the app is open. The control says so.

---

# F04 Focus and timer

F04 Focus and timers is finished. All 61 of its checks pass with only F04 built, and again with every feature built. The page has no type or lint errors. A real laptop sleep, real notifications and two physical devices were simulated, not tried.

### 1. Files written

| File | Lines |
|---|---|
| `src/session.js` | 1168 |
| `src/session.css` | 164 |
| `src/session.py` | 26 |
| `docs/upgrade/f04.cjs` | 428 |

`Study.session` is documented at the top of `session.js`. `Study.scene.html()` returns the lake scene as still markup.

### 2. Plan items

| Item | Status |
|---|---|
| Start strip, reason chip, "Not this", lengths, fit chip, usual length | Done |
| Task estimate chip | Done, no check of its own |
| Live session, segments, switching, dial, skip, marks, goal, sounds | Done |
| Return after sleep or reload | Done |
| Finish strip, topic question, "Don't count this", undo, under a minute | Done |
| Ledger rows, midnight split, shared `groupId` | Done |
| Two devices and Take over | Done |
| No subject, full disk, no Wake Lock, older timers | Done |
| Keyboard, 390 px layout, options and suggestion rules | Done |
| S-1 to S-16 and one Finish | Done |
| A04-1 to A04-7 | Done |

- **Time cases tested:** reload in each step, a hidden tab, five hours asleep, a pause across midnight, and a second tab.
- **Older timers tested:** a running cycle, a paused cycle, a task clock with a cycle, and a task clock alone.

### 3. Step counts

| Task | Target | Result |
|---|---|---|
| 25 min from Timer, subject filled in | 2 | 2 |
| 25 min from Timer, other subject | 4 | 4 |
| Quick 25 from Today | 1 | 1 |
| Start from a task row | 1 | 1 |
| Pause and resume | 2 | 2 |
| Finish at the planned end | 1, or 2 with rating | 1, or 2 |
| Finish, rate and complete the task | 3 | 3 |
| Log a distraction | 1 click or key | 1 |
| Switch subject | 2 | 2 |
| Custom length | 2 clicks + 2 keys | 1 click + 2 digits + Enter |
| Correct the subject after Finish | 2 | 2 |
| Close a forgotten timer | 1 | 1 |

- I measured the subject switch and custom length on Timer. Focus uses the same strip.
- I did not count 25 min on a chosen subject from Today, or correcting a subject in Logs. Those pages belong to F01 and F10.

### 4. Old functions

All 76 names in plan 7.3 still exist.

| Old group | Where the job went |
|---|---|
| `lobdell*`, `fm*`, `startTimer` family, presets, stopwatch, breaks | `Study.session` |
| `v8StartSession`, and through it `v8StartNow` and `v8Quick25` | `Study.session.start` |
| Rating, notes and summary windows | Finish strip |
| `loadLobdellState`, `saveLobdellState`, `restoreActiveTimers` | The live session record |
| `lobdellState_v4`, `activeTimer` | Still written, as copies of the live session |

### 5. Existing checks that changed

| Check | Result and reason |
|---|---|
| `regression.cjs`, `craft-check.cjs` | 2 of 25 fail in the sizes I saw, because they click the old `#lobdellPauseBtn`. With the new selector, `regression.cjs` passes 25 of 25 at every size and theme. I did not rerun `craft-check.cjs` that way. |
| `focus.cjs`, `focus-access.cjs`, `focus-edges.cjs`, `focus-extended.cjs` | Fail on replaced Focus markup. `f04.cjs` covers pause, reload, finish, keys, axe and Tab order. |
| `timework.cjs` | Its normal pass proves nothing here, because it always loads the published page. Pointed at my build, it fails because it sets `lobdellState.deadline`, which no longer drives the clock. |

- **Still passing:** planner, tasks, connect, surfaces, data, desk, keyboard, contrast and compat. Most of these ran before my last small edits.
- **Not run:** `check.cjs`. I ran its type check and most of its lint rules through a scratch script.

### 6. Shared changes needed

- Update the seven checks above to the new controls, and make `timework.cjs` use `STUDY_FILE`.
- Remove `src/focus.*` when you are ready. F04 no longer needs its scene.

### 7. Known faults and notes

- **Session goal:** it is cleared at Finish and not kept in the ledger, because the plan's row has no field for it.
- **Toasts at 390 px:** a toast covers part of the tools row for a few seconds. Its position is shared.
- **Other features, full build:** `f01.cjs` had 4 failures while `today.js` was being edited. `f03.cjs` had 1, where a points total came out as `NaN`. It passed with only F03 and F04 built. I did not trace either.
- **A write outside my files:** `focus-extended.cjs` overwrote `docs/upgrade/refinement/focus/dark-474-focus.webm` and left a stray video. I restored the first from the last commit and deleted the second.

---

# F05 Exams

F05 Exams is built and working, both alone and beside F02, F03, F04, F07 and F08. My 30 checks pass at 1440 dark, 820 light and 390 dark (29 at 820). The old exam steps in four existing check files no longer match the page and need updating (item 5).

### 1. Files

| File | Lines |
|---|---|
| `src/exams.js` | 1032 |
| `src/exams.css` | 184 |
| `docs/upgrade/f05.cjs` | 333 |

I did not create `src/exams.py`. Every old function is a global that `exams.js` replaces, so the original page needs no patch. ESLint and TypeScript report 0 errors for this build.

### 2. Plan items

**Done**
- **Adding:** typed line, component chips, datesheet table, full form, and copying MTE topics to the ETE. `Study.capture.savers.exam` is registered.
- **Rows:** readiness with its sum, facts, in-place edits, topics, and all four sorts. "Needs attention" puts the neediest exam first.
- **Marks need:** shows `needFor` text, or the weight with "No separate pass rule", or "Link to Marks".
- **Planning:** timed blocks, due dates only, and classic steps. One undo clears the whole plan.
- **Repair:** covers a moved exam, a missed block and a class clash. Done tasks, locked blocks and student dates stay put.
- **Old plans:** they follow the exam. When a date's origin is unclear, the row starts unticked and asks.
- **After the exam:** rating, weak topics, Enter marks, and "Add reappear exam" after a certain fail.
- **Small fixes:** SF-1 to SF-13 and the core fix.
- **Other:** delete choices, keyboard, all states, and the 390 px rules.

**Partly done or not checked**
- "Link to Marks" lists components only, not retake attempts. F07's own menu links those.
- I did not test high contrast, reduced motion, v5/v6 backup import, or subject rename and merge on this page.
- An accessibility scan of the page and its sheets found no violations at 1440 and 390 in both themes. I did not scan 820.

### 3. Steps against section 8

I counted these from the flows and did not log them with a counter.

| Job | Target | Now |
|---|---|---|
| Add one exam | 1 click, 23 keys | Same |
| Add through the calendar | 3 clicks | 2 when the subject has a chip |
| Six exams from a datesheet | 3 clicks, 1 paste | 2 clicks, 1 paste |
| Change a date, then repair | 1 click, 9 keys, 2 clicks | Same (+1 day or +1 week needs no keys) |
| Five topics, two ticked | 3 clicks, 1 paste | Same |
| Create a plan | 2 clicks | Same |
| Find the neediest exam | 1 click, then 0 | Same |
| Delete and restore | 3 with a plan, 2 without | Same |
| Enter a result | 1 click and digits | Same |

### 4. Old functions

| Old function | Where the job went |
|---|---|
| `showAddExamModal`, `renderExamForm`, `examPreview`, `addExam`, `examFormFromExam` | "More details" form, still `#addExamModal` |
| `examSetCat`, `examPick`, `examComposeSubject`, `examComposeName`, `examCurrentSubjects` | Unchanged, used by the form and typed lines |
| `renderExamCountdown` | Redraws the page |
| `setExamFilter`, `setExamSort`, `setExamView` | Bar above the list |
| `createExamStudyPlan` | Opens the plan preview |
| `showExamTopicsChecklist`, `addExamTopic`, `toggleExamTopic`, `removeExamTopic` | Topics under the row, or a sheet at 390 |
| `rateExam`, `deleteExam` | Same names, now with undo |

### 5. Existing checks that changed

| Check | Result | Reason |
|---|---|---|
| `regression.cjs` | 23 of 25 at each width | The F05 step clicks the old Add button. The F11 reload step then finds no exam. |
| `craft-check.cjs` | Same two failures | It runs the same steps. It also looks for the old `.record-calendar`. |
| `academic.cjs` | Stops at Plan | Plan now opens a preview, and the old topics modal is gone. |
| `signatures.cjs` | Stops at the calendar | It uses the old calendar classes. |

- All four pass on a build without F05.
- `layer`, `planner`, `capture`, `connect`, `data` and `surfaces` pass with F05.

### 6. Shared changes needed

- **Undo notices in dialogs:** at 1440 a notice covered the sheet's main button and blocked the click. I moved it up inside the exam sheets only. `surfaces.css` should do this for every sheet.
- **Typed exam lines:** `Study.capture.read` returns an exam only with `context:'exam'`. The palette's "Add an exam" command works, but a general line such as "cse205 mte 12 jan" does not.
- **Existing checks:** update the four files in item 5.
- **Docs:** `REPORT.md` still needs the F05 changes. It is outside my files.

### 7. Known faults

- A shorter topic can sit earlier in the day than a Low topic when only it fits a small gap. The planner still places the Low topic first.
- Each exam counts free time on its own, so two close exams can both claim the same hours. The readiness popover states how much earlier exams need.
- I viewed the boxes layout only at 1440 light. I did not take new screenshots after two last small edits, which were tighter plan tabs at 390 and a redraw retry.

---

# F06 Attendance

F06 Attendance is finished. `f06.cjs` passes 34 of 34 on the newest F06-only build and on a combined build without F01. `academic.cjs` and `regression.cjs` still fail because they fill in the old form (item 5).

### 1. Files written

| File | Lines |
|---|---|
| `src/attendance.js` | 848 |
| `src/attendance.css` | 144 |
| `src/attendance.py` | 24 |
| `docs/upgrade/f06.cjs` | 327 |

**I also changed files that aren't mine.** My first baseline run of `regression.cjs` overwrote tracked screenshots and json in `docs/upgrade/future/walk/`. I left them because checkout isn't allowed. Other builders write there too, so I can't say which changes are mine. Later runs wrote to scratch.

### 2. Plan items

| Item | State |
|---|---|
| Check-in 1 to 8 | Done |
| Course rows 1 to 5 | Done |
| Budget rules | Done |
| Plan absence 1 to 5 | Done. The "Attend" badge goes out through `Study.facts` |
| Portal sync 1 to 4 | Done |
| Schedule hand-over | Done |
| All six states | Done |
| Keyboard, 390 px, "Show on schedule" | Done |
| A06-1 to A06-6 | Done, each covered in `f06.cjs` |
| S-1 to S-9, S-11 to S-13 | Done |
| S-10 class kind | F02 owns it for scheduled classes. F06 edits it on extra classes |
| S-14 marks row | Done. It shows marks only when `marksState_v1.attendanceTable` is filled. The "Set your marks table" link needs F07 |

- **Exact counts:** the random check runs 400 steps of marks, corrections, removals, syncs and undos. Every step matches a recount.
- **Two-hour lab:** it counts as one class, labelled "Counts as 1 class. Not confirmed", with a control per block.
- **State key outside the plan:** `unmarkedFrom` stores the date set by "Stop asking about these".
- **Fields outside the plan:** marks can carry `dutyApprovedAt`, plans can carry `except`, and old timetable rows gain a `slot` when first edited.

### 3. Step counts

The check measures the two-miss day without a plan and yesterday's fix. I counted the rest from the screens.

| Task | Target | Now |
|---|---|---|
| Track four courses | 3 clicks, about 23 keys | 1 click after opening, plus typed counts |
| Set up the timetable | 0 or 1 | 0 or 1 |
| Four classes, two missed | 1 with a plan, 3 without | 1 and 3 |
| Fix yesterday | 2 | 2 |
| Read the skip budget | 0 | 0 |
| Change a goal | 1 click, 3 keys | 1 click, 3 keys |
| Absence to duty leave | 1 pending, 2 otherwise | 1 and 2 |
| Plan two days off, with a reason | 5 | About 5 |
| Sync one course | 2 clicks, 7 keys | 2 clicks; keys not counted |

### 4. Old functions

Every F06 name in 7.3 still exists on `window`. `attendance.py` keeps empty stubs for the nine that other code wraps.

| Old job | New place |
|---|---|
| Marking | Confirm day and "+ Mark" |
| Undo | Header Undo, Undo day, notices |
| Make-ups | "Add an extra class" |
| Timetable editor | "Classes not in Schedule" |
| UMS sync | Sync preview |
| Duty leave picker | Course history |
| Upcoming counts | "Classes left", edited in place |
| Archive hub | "Archived" list |
| Rail and milestones | Course rows and goal choices |

`ttClassesFor` and `ttMakeupsOn` stay as they were because Schedule and the planner use them.

### 5. Existing checks

I edited no existing check. These need new steps:

- **`academic.cjs`** stops at `#subjectName`, which is now hidden.
- **`regression.cjs`** gives 23 of 25 in all six runs, against 25 of 25 on the baseline. "F06 track course attendance" fills the same hidden form. "F11 reload retains feature data" then fails because no course was added.

| Build | Passing |
|---|---|
| 14:35, F06 only | `f06`, `layer` |
| 14:24, F06 only | `connect`, `surfaces` |
| 14:12, F06 only | `planner`, `compat`, `data`, `keyboard`, `contrast` |

- **`layer.cjs`** failed on my older builds, and the baseline failed the same way. Your new checks were newer than those builds.
- **`check.cjs`** wasn't run, because it writes logs into `outputs/`.

### 6. Shared changes needed

1. Fix the F09 type errors below.
2. Move the F06 class matching into `planner.unmarkedClasses`. I override it at run time for now.
3. Have F01 call `Study.attendance.openCheckIn()`. It already works over Today.
4. Update the F06 and F11 steps in `regression.cjs`, and `academic.cjs`.
5. Make `regression.cjs` write to an untracked folder by default.
6. Let `S.undo` match rows by more than `id`. `makeups` and `timetable` rows use the course ID.

#### F09 errors
These are type-check errors. I saw no runtime failure from F09. The build command was `STUDY_OUT=/private/tmp/claude-501/s/415007735428/scratchpad/F06/all.html /opt/homebrew/bin/python3 build.py`, run at 14:12 without `STUDY_ONLY`.

`src/insights.py` lines 7 and 8 write these stubs into the page:
```
(10583,57) TS2339: Property 'healthFor' does not exist on type 'Window & typeof globalThis'.
(10614,51) (10616,53) (10618,49) (10620,47) (10622,56)
           TS2339: Property 'f09Redraw' does not exist on type 'Window & typeof globalThis'.
```
`src/insights.js`, by source line:
```
282, 283, 284  TS2339: Property 'q' does not exist on type '{ w: number; now: number; }'.
282, 283       TS2339: Property 'rest' does not exist on type '{ w: number; now: number; }'.
444            TS2554: Expected 0-1 arguments, but got 2.
627            TS2339: Property 'apply' does not exist on type 'never'.
631            TS2339: Property 'f09Redraw' does not exist on type 'Window & typeof globalThis'.
638            TS2339: Property 'healthFor' does not exist on type 'Window & typeof globalThis'.
654            TS2365: Operator '>' cannot be applied to types 'string | number' and 'number'.
```
A build from about 14:30 adds one more, at line 653:
```
TS2339: Property 'value' does not exist on type 'HTMLDialogElement'.
```

**F09 isn't the only source.** The 14:12 build also has 14 errors in `src/setup.js` and one in `src/exams.js` line 704 (`Cannot find name 'marksPassFailVerdict'`). The later build adds errors in `src/finder.js`, `src/finder.py`, `src/records.js` and `src/academiccraft.js`, and more in `src/exams.js`. F06 has none.

### 7. Known faults

- Undo on an old notice can be refused as "edited again" after later marks on that course. Header Undo still works in order.
- If a course has two extra classes on one day, an out-of-order undo could merge them. Shared change 6 fixes this.
- Typing 0 in "Classes left" counts as not entered.
- Small buttons are under 44 px at 390 px with a mouse, which is how the shared kit sizes them.
- F06 hasn't been tested with a finished F01. My one build with F01 didn't parse because `today.js` was still being written. All `src/*.js` files parsed when I checked again.

None of my processes are still running.

---

# F07 Marks

F07 Marks is built and working. `f07.cjs` passes 35 of 35 checks, alone and in a build with F05 and F06. `marksrules.cjs` passes 69 of 69. Four existing checks still fail because they test the old page (item 5), and you need to update them.

**Worked cases against CLAUDE.md.** All of cases 1 to 56, including 44b, pass, and none disagrees with CLAUDE.md.

### 1. Files

All paths are under `the project root`.

| File | Lines |
|---|---|
| `/src/marksrules.js` | 356 |
| `/src/marks.js` | 1187 |
| `/src/marks.css` | 208 |
| `/src/marks.py` | 39 |
| `/docs/upgrade/marksrules.cjs` | 149 |
| `/docs/upgrade/f07.cjs` | 329 |

### 2. Plan items

| Item | Status |
|---|---|
| Header, To confirm, Plan 1 to 9 | Done |
| Ledger 1 to 9 | Done. "+ Term" adds the next term at once, and its name edits in place |
| Import 1 to 4 | Done. `parseUMSMarks` is unchanged |
| Rule settings, migration review | Done |
| SF-1 to SF-14, Core | Done |
| All six states | Done |
| Keyboard, 390 px, data, links | Done |

- An aim that depends on marks still open says so, for example "ETE 48/50, only with full Attendance".
- `needFor`, `openEntry` and the attendance table editor all work with the real F05 and F06.
- I tested "Add reappear exam" with the real F05. The form opened prefilled and saved the exam. Marks then offered to link the exam to the new attempt, showed "ETE 26/70 to pass", and `openEntry` put focus in the right score field.

### 3. Step counts

| Task | Target | Result |
|---|---|---|
| Five registry courses | 3 clicks plus weights | 1 click plus weights |
| Portal paste | 2 clicks, 1 paste | 1 click, 1 paste, plus unknown credits (counted from the flow) |
| CA and MTE | 1 click, 8 keys | 1 click, 6 keys |
| One score at 390 | 2 clicks | 2 clicks |
| ETE to pass | 0 | 0 |
| ETE for an A | 1 click | 1 click |
| Projected TGPA | 0 | 0 once a goal is set |
| Projected CGPA | 0 | 0 with a CGPA goal. With a TGPA goal, the plan shows TGPA only |
| Actual grade | 2 clicks, 3 at 390 | Same, counted from the flow |
| Credits | 1 click, 2 keys | 1 click, 2 keys |
| Record an attempt | 2 clicks, 7 keys | 1 click, 7 keys, with the term already open |
| What-if and discard | 2 clicks | 2 clicks |

### 4. Old functions

| Old functions | Where the job went |
|---|---|
| Weight, contribution, progress, grade, verdict, SGPA and CGPA | `Study.marksRules` |
| Planner, scenarios and retake ladder | Plan, saved plans, "Improve an old grade" |
| Cutoff editor and calibration | "Rules and grade bands". Calibration is shown beside each band and never applied unasked |
| Term, course, component and grade edits | Inline fields, More menus and the components sheet |
| Reappear flag and mode | "Add attempt" |
| Import modal | Portal paste preview |
| Simple mode | Removed, because one ledger replaces both modes |
| `showGradeEditor` | Removed after a caller check |

All other old names from plan 7.3 still exist on `window` and call the new code.

### 5. Existing checks

`compat`, `connect`, `surfaces`, `planner` and `data` pass. The four failures below repeated in a later rerun, so machine load did not cause them.

| Check | Reason it fails |
|---|---|
| `regression.cjs`, 23/25 at every width and theme | The F07 step uses the old "+ Semester" button and native prompt. F11 then looks for the term that step never made |
| `craft-check.cjs`, 23/25 | It fills the old on-page calculator, and F11 fails for the same reason as above |
| `signatures.cjs` | It fills the same old calculator, now More → "Try a goal without courses" |
| `academic.cjs` | Its only component is called "Exam", so no end-term paper is identified and no estimate is given |

`f07.cjs` covers the new versions of these jobs, including saved marks after a reload.

### 6. Shared changes needed

- Update those four checks. In `academic.cjs`, naming the component "End Term" should be enough.
- `K.draw` in `/src/kit.js` can save half-typed text, because replacing a focused field makes Chrome fire `change`. Marks now waits until typing ends. Other pages that save on `change` have the same risk, so a fix in `kit.js` would be better.
- `REPORT.md` and `BACKLOG.md` still need the F07 entries. They are not my files.

### 7. Known limits

- With both terms open at 390 px, the ledger is very long. It starts collapsed.
- Undo messages can cover part of an open sheet at 390 px for a few seconds.
- I did not run `contrast.cjs`. I looked at both themes, but not every width in each.
- ESLint and TypeScript report nothing in my two JS files under a scratch harness. `check.cjs` itself reads `outputs/`, so I did not run it.

### Changes to saved estimates

Typed scores and actual grades do not change. I can't list the user's own courses, because I only tested with made-up data. On first load the page names each changed course with its old grade, new grade and reason. A copy of the old marks is kept in the device store first.

An estimate changes only for these reasons:

| Cause | Effect |
|---|---|
| The old default bands become the LPU bands | O 90→91, A+ 80→81, A 65→71, B+ 59→61, B 50→51, C 40→46, D 35→40 |
| Total below 40 | E. Totals of 35 to 39 used to earn D |
| ETE rule or practical 30% rule not met | E |
| Weights not 100, or end-term paper unclear | No estimate until fixed |
| Old names such as "End-Term" are now recognised | The estimate can change, mainly on retakes |

- "Use my old bands" restores the old bands, except that D stays at 40.
- Bands the user had customised are kept.
- Old attempt counts cannot produce F until the user confirms them.
- In the test fixtures, the changes were CSE101 A → B+ and CHE110 D → E.

---

# F08 Flashcards

## F08 Flashcards report

F08 is built and all 38 checks in `f08.cjs` pass with only F08 present. 37 of them also passed with every feature built together; the 38th (adding a subject from the composer) was added after that run.

**FSRS constants.** They are confirmed, so Memory timing ships. The 17 weights and formulas match plan 3.7 in the open-spaced-repetition material: the "The Algorithm" page of the awesome-fsrs wiki and the py-fsrs v2.5.0 source. The code reproduces 12 of the 13 intervals in the py-fsrs `test_repeat` vector. The first value is a learning step the app does not have. It also matches the fsrs-rs interval vector. The requests carried nothing about the project or its owner. The plan caps stability after a lapse with `min(s, …)`, which py-fsrs 2.5.0 does not; I kept the plan's cap.

### 1. Files written

| File | Lines |
|---|---|
| `src/cards.js` | 948 |
| `src/cards.css` | 151 |
| `src/cards.py` | 25 |
| `docs/upgrade/f08.cjs` | 521 |

### 2. Plan items

| Item | State |
|---|---|
| Composer, deck default, Tab and Enter, paste list, start day | Done |
| Deck rows, search, edit in place, move, multi-select | Done |
| Run, run lengths, exam-first order, Again, `Z`, `E`, summary | Done |
| Memory timing, target 80–95%, one-time offer, conversion | Done |
| Classic timing | Done, with one departure (below) |
| Exam fit, readiness row, restore from `baseDue` | Done. It can be turned off per card, per exam or for the whole app |
| Catch-up strip, "Hard to hold" | Done |
| Run time in the ledger, abandoned runs, Undo, setting | Done |
| States, keyboard, 390 px | Done |
| Small fixes S1–S8 | Done |
| BUG-84, 86, 89 | Done |
| BUG-85 (first intervals) | **Fixed in Memory timing only** |
| Connections C-1, C-2, C-6, C-12, C-15 | Done on the F08 side |
| C-8 (cards as a reason on Today) | Not mine to build. The planner already counts due cards |
| C-10 (Today's due pill starts a run) | **Not done.** It still opens the page, and F01 owns it |

Two choices differ from a plan or task line:
- **Classic timing keeps today's results exactly**, as your task said. The plan's table gives first intervals of 1, 2 and 4 days and returns Again after 10 minutes. If you want the plan's table, it is a small change.
- **A student with no cards starts on Memory timing**, as the plan says. Your task said Memory starts only after acceptance. I applied that to students who already have cards.

### 3. Step counts

| Task | Target (8.4) | Measured |
|---|---|---|
| Add ten cards | 1 click, text, 20 keys | Same |
| Paste ten | 2 clicks, 1 paste | Same |
| Review ten | 22 keys | 22 keys |
| Fix a typo | 2 clicks | 2 clicks, then type and save |
| Move a card | 3 clicks | 3 clicks |
| Link a deck to an exam | 2 clicks | 2 clicks |
| Start exam preparation | 1 click | 1 click |

### 4. Old functions

| Old function | Where the job went |
|---|---|
| `renderSRSDecks` | Redraws the new page |
| `srsRate`, `srsPreviewIntervals` | Same names, now using the chosen timing |
| `v7OpenDeck` | Expands the deck row |
| `v7ShowAddCard`, `addDeskCard` | Open the composer |
| `v7SaveCard`, `createSRSCard` | Save a card, with Undo |
| `v7DeleteCard` | Deletes, with Undo |
| `v7StartReviewDeck`, `v7OpenReviewQueue` | Start a run |
| `v7RenderReviewCard`, `v7FlipCard`, `v7RateCard`, `v7CloseSRS` | The run sheet, including drag onto a rating |
| `getDueCardsCount` | Counts due cards and skips suspended ones |

The old recall panel is hidden. Its due count and next card are at the top of the page, and learned counts are on each deck row. Its per-deck progress bar is gone.

### 5. Existing checks

| Check | Result |
|---|---|
| `regression.cjs` | 24 of 25 in all six layouts. The F08 step reads the hidden `#srsDeckList` and `#srsReviewBtn` |
| `review.cjs` | Fails at the old "+ Add card" button |
| `surfaces.cjs`, `connect.cjs` | Pass |
| `check.cjs` | It reads `outputs/`, so I ran a scratch copy on my build. 0 new ESLint errors and 0 TypeScript diagnostics |

I did not edit these checks. For the F08 step, use `.f08-library`, `.f08-go` and `.st-f08-run`. F10 also uses `data-review`, so don't select on that attribute.

**My `regression.cjs` run overwrote tracked screenshots** in `docs/upgrade/future/walk`. Other runs may have changed them too. Please restore that folder before committing, since I was not allowed to use git checkout. Setting `SHOTS` avoids this.

### 6. Shared changes needed

- **Settings reload after undo.** `loadSettings` merges stored settings over memory, so a key that undo removed stays in memory. I work around it for `cards` only.
- **Checks.** Update `regression.cjs` and `review.cjs` as above.
- **Today's due pill.** F01 can call `v7OpenReviewQueue()` to start a run.
- **Docs.** `REPORT.md` and `BACKLOG.md` need F08's changes, including the Classic timing choice.

### 7. Known faults

- Review settings live on the Flashcards page only. F11's Settings does not show them.
- Reviews done offline on two devices can lose one side's card dates, because sync replaces each deck store whole.
- The review log has no size limit.
- Review ahead takes at most 20 cards.
- A rating can be undone only while its run is open.
- A typed `card …` line works in Ctrl+K because I wrap `window.renderCommands`. If F12 replaces the palette, check it again.

---

# F09 Analytics

**1. Files written** (I edited no other project file)

| File | Lines |
|---|---|
| `src/insights.js` | 662 |
| `src/insights.css` | 118 |
| `src/insights.py` | 10 |
| `docs/upgrade/f09.cjs` | 299 |

`f09.cjs` passes 19/19 on the F09-only build. It passed 18/18 on a combined F04+F09+F10+F11 build, before I added the A09-2/A09-3 check and made a one-label fix to the empty state.

**2. Plan items**

| Item | Status |
|---|---|
| Answer panel 1–8 (sentence, rows worst first, expand and formula, draft, Edit/Drop, Accept with undo, lower target, Hide suggestions) | Done |
| Charts 1–6 (Week, Habits, Goals, kept collapse state, filtering, ledger-based hours, same-days comparison, "day total only") | Done |
| Export (CSV first with old columns, Copy text, Print or PDF, week picker, fuller contents) | Done. I also kept a text-file download |
| States (no sessions, no targets, empty schedule) | Done |
| State "chart library missing" | Does not arise, because the charts are plain HTML. Each chart has a table |
| Keyboard, and draft as a sheet at 390 px | Done |
| S9-1 to S9-5 and S9-7 to S9-10 | Done |
| S9-6 (F10 log sheet opens in place) | Done through `Study.logbook.open`. Tested with a stub and against the real F10 sheet |
| A09-1 (same total in Today, Analytics, Logs and review) | Only partly checked. Analytics matches a recount of the ledger, but I did not compare the other three views |
| A09-2, A09-3, A09-4 | Done and tested |

I looked at screenshots at 390, 820 and 1440 px in light and dark. An axe contrast and accessibility pass on my panels at 390 and 1440 px found nothing.

**3. Step counts**

| Task | Target | Measured |
|---|---|---|
| See which subject is behind | 2 clicks from Today, no scroll | Meets it. At most 2 clicks, and the sentence is in the first screen |
| Accept a catch-up plan | 1 click after that | Meets it. The button is in view at 1440 and 390 |
| See best hours | 2 clicks from Today | 2 clicks, but it still needs a scroll to the Habits group |
| Export a weekly report | 3 clicks | 2 on the page (Report, then CSV) |

**4. Old functions and where each job went**

| Old functions | Job now |
|---|---|
| `initCharts`, `updateCharts`, `renderWeekOverview`, `setWeekView`, `updateWeeklyComparison` | Week group |
| `renderBestHoursChart`, `renderStreakHeatmap`, `renderHeatmap`, `renderStreakAndQuality`, `renderTimeReport` | Habits group |
| `renderSubjectHealth`, `healthFor`, `updateSubjectDeficit`, `renderSuggestList` | Subject rows and pace status |
| `updateRecoveryPlan`, `applyRecoveryPlan` | Catch-up draft |
| `updateWeeklyGoalsDisplay`, `editWeeklyGoals`, `saveWeeklyGoalsFromModal` | Weekly goals |
| `renderDeadlines`, `v7AddDeadline`, `v7DeleteDeadline` | Deadlines, editable in place with undo |
| `exportTimeReport`, `generateWeeklyReport`, `downloadWeeklyReport` | Report |

The old names still work. While F10 or F03 is not in the build, `insights.js` still draws what their old views need.

**5. Existing checks changed**

None.

**6. Shared changes needed**

- `.fx-btn.small` is 34 px tall at narrow widths. I raised it to 44 px inside F09 only, so `kit.css` should probably do this for everyone.
- The log sheet's published name is `Study.logbook.open(prefill)`. Please record it in the contracts if it is not there.

**7. Known faults and open points**

- **Full build is broken in this snapshot.** With every feature included (built about 09:27), the page threw `moveSubject is not defined`, `v7 is not defined` and `v8 is not defined`, and my check could not run. The F09-only and F04+F09+F10+F11 builds did not show these. I did not trace which module causes them.
- **`regression.cjs` on the F09-only build** had failures in F10, F11 and F12 steps, mostly timeouts. The F09 steps did not appear among the failures. Load average was very high, which I suspect but have not confirmed as the cause.
- **`surfaces.cjs`** had one failure, a timeout clicking the Undo toast at 1440 light. `connect.cjs` passed.
- **Not run or not tested.** I did not run `run-all.sh` or `contrast.cjs`. I did not specifically test that a change made on another page redraws Analytics (G-7), or that old backups import (G-9).
- **Narrow bars on phones.** The best-hours bars are about 17 px wide at 390 px, under the 44 px target size. I chose to show the whole day at once over a sideways scroll, and the table below holds the same figures.

---

# F10 Logs and reviews

**F10 Logs is built, and its 28 checks pass.** They pass on a build with F10 alone and on a build with the other nine reworked features available then (F01 and F12 were still being written). Some older checks now fail because the old Logs controls are hidden (section 5).

### 1. Files

The project root is `the project root`. Git shows all three files as already committed, and I made no commit.

| File | Lines |
|---|---|
| `src/logbook.js` | 882 |
| `src/logbook.css` | 130 |
| `docs/upgrade/f10.cjs` | 405 |

I did not write `src/logbook.py`, because F10 needs no patch to the old page. Screenshots are in `/private/tmp/claude-501/s/415007735428/scratchpad/F10/`.

### 2. Plan items

| Item | State |
|---|---|
| Check your record (missed block, overlap, long session, a switch for each, Ignore) | Done |
| Log it, Didn't study | Done |
| Timeline, Correct in place with first values kept, Remove with undo | Done |
| Log time sheet (`Study.logbook.open`, which F09 calls) | Done |
| Notes (edit, pin, link, offered session link) | Done |
| Daily review, no 30-entry cap | Done |
| Weekly review (saved facts, "when saved / now", versions, target proposals, Plan next week) | Done |
| Search, subject and date filters | Done |
| Distractions (reason, hour view, undo) | Done |
| Milestones, timer stats, older timer history | Done |
| Empty and no-match states | Done |
| Keys (Ctrl/⌘+Enter, Enter, C, Delete) | Done |
| Old weekly review migrated once, second load writes nothing | Done |

**Small fixes**
- S10-1, S10-3 and S10-5 to S10-9 are done.
- S10-2 (no 14-day pruning) is shared code. My checks show old sessions stay on the timeline.
- S10-4 (`logged 40m CSE205 yesterday 6pm`) belongs to the shared parser, and I did not test it.

**Acceptance**
- A10-1, A10-3 and A10-5 are checked.
- A10-2 is checked up to the planner reporting the block as missed. I did not look at the schedule page for the "Missed" label.
- A10-4 is checked for the timeline only, not for charts or streaks.

**Not run**
- I did not run `check.cjs` or `contrast.cjs`, and I did not test reduced motion. A separate TypeScript pass over my code showed no errors.

**Two differences from the plan**
- The missed-block check ignores days before the first recorded session, so a new timetable raises no false prompts.
- On a phone, a session row shows Correct, and Remove appears once the row is opened.

### 3. Step counts

I counted these from the flows the checks drive.

| Task | Result |
|---|---|
| Log 40 minutes just ended | 4 clicks (3 if the subject is already right) |
| Log an earlier day | 5 to 6 clicks, plus typing the start time |
| Log a missed block | 2 clicks |
| Fix a duration, flagged or not | 1 click, the number, Enter |
| Write a note | 1 click, typing, Ctrl/⌘+Enter |
| Weekly review with a draft | 1 click on the Logs page |
| Weekly review with new answers | 3 fields and Save |

All meet the section 8 targets.

### 4. Old functions

| Old function | Where the job went |
|---|---|
| `renderSessionLog`, `renderSubjectNotes`, `renderTimerHistory`, `renderMilestones`, `updatePomodoroStats`, `loadWeeklyReview` | Redraw the new page |
| `saveWeeklyReview`, `debounceSaveReview` | Save the review, keep the draft |
| `checkDailyReview`, `showDailyReviewPrompt`, `saveDailyReview`, `skipDailyReview` | Daily review prompt and sheet |
| `saveQuickNote`, `deleteNote`, `updateCharCount` | Note box and note rows |
| `filterNotesBySubject`, `findNotes`, `moreNotes` | Timeline filters and "Show earlier days" |
| `updateDistractionDisplay` | Keeps every day's log and today's count |

The old weekly charts and streak calendar on Logs are now hidden. F09 owns them.

### 5. Existing checks

I changed no existing check.

**Failing because of F10**
- `regression.cjs`, `craft-check.cjs` and `review.cjs` type into the hidden `#quickNotesInput`. The new selectors are `[data-feature=F10] [name=f10note]` and `[data-feature=F10] [data-form=note] [type=submit]`. On a scratch copy of `regression.cjs` with those selectors, all six size and theme runs passed 25/25.
- `review.cjs` also reads `.subject-note-content`, so it needs that line updated too.
- `folds.cjs` expects the old Logs fold groups.
- `plots.cjs` expects the old charts on Logs.

**Failing with or without F10** (in the build of the other reworked features)
- `connect.cjs` fails "subject editor saves a swap of two names without a reload".
- `data.cjs` times out at line 63.

Both passed on the F10-only build. `compat.cjs` and `surfaces.cjs` pass.

### 6. Shared changes needed

1. **Undo of a new setting.** The settings loader merges stored values over memory, so undoing a newly added key leaves it in place. I work around this for `logChecks`.
2. **Undo after a later session.** If another session lands on the same day, undoing a correction can answer "This was edited again". The daily totals are plain numbers, and undo in `connect.js` treats both changes as a clash.
3. **Distraction count (F04).** `editDistraction` in `session.js` sets the count to the length of the whole log. F10 corrects the count afterwards, but `session.js` should count today's rows only.
4. **Old checks.** Update the five checks listed in section 5.

### 7. Known faults

- The undo clash in item 2 above affects session corrections.
- A note written inside two overlapping sessions is offered only the one that started later.

---

# F11 Settings and setup

F11 Settings and setup is built in `the project root`. `f11.cjs` passed 34/34 on the F11-only build, on F08 with F11, and on a full build taken at 14:35 today. I did not commit, but `git diff HEAD` shows nothing for my three files, so your last commit holds them.

### 1. Files written

| File | Lines |
|---|---|
| `src/setup.js` | 1347 |
| `src/setup.css` | 183 |
| `docs/upgrade/f11.cjs` | 607 |

I did not create `src/setup.py`. `src/types.py` already lets version 6 backups without the newer keys import, so there was nothing to patch.

### 2. Plan items

**First run**

| Item | State |
|---|---|
| 1 Setup card with paste box, "Add one by one", Skip | Done. `Study.setup` gives Today the same entry points. |
| 2 Portal marks and the three line formats, "Not understood" | Done |
| 3 One "hours or credits" answer, Hours by default | Done |
| 4 "Found in …" and "Same subject?" | Done |
| 5 Draft with code, name, credits, colour, target, daily goals and sources | Done. It is a sheet on phones. |
| 6 Credits × 1.5, labelled as the app's starting value | Done |
| 7 "Set up term" with one undo | Done |
| 8 Next steps to term dates, timetable, attendance, marks | Done for the steps and links. Arriving with subjects filled in depends on F02, F06 and F07. |

**Subjects**

| Item | State |
|---|---|
| 1 Rows that save on blur or Enter, with order and menu | Done |
| 2 Code change shows counts; an existing code offers Merge | Done |
| 3 Remove offers Archive, Move records, Remove subject only | Done |
| 4 Subject page with Open and Unlink | Partly done. Open works everywhere. Unlink works for tasks, exams, notes, sessions and timetable blocks. It is **not done** for attendance courses, marks courses and flashcard decks, because they link by name. |
| 5 "Create CSE205" in subject pickers | Already in the shared pickers. I changed nothing and did not test it. |

**Term, targets, data**

| Item | State |
|---|---|
| Term 1–3 (dates, holidays, exam weeks, weeks and days left, follow-day row, new term) | Done |
| Targets 1–6 (sum or own target, seven days, split and pins, rest days, warning, nothing changes unasked, smart rules with history and Undo) | Done |
| Data 1 Restore points, daily and before import, reset, merge, clear; last 10 | Done |
| Data 2 "On this device only", counts, undo | Done |
| Data 3 Download first when device storage is blocked | Done |
| Data 4 Replace or Add missing | Done |
| Data 5 Persistent storage request and low-space warning | Done. I did not test a granted request or a nearly full store. |
| Data 6 14-day reminder, Later, "Downloaded" | Done |
| Data 7 Sync limit text | Done |

**States and keyboard**

All are done. These are the duplicate or reserved code, the invalid file, an end date before the start, an unavailable storage estimate, Enter to the next row, `/` for search, and the phone row and draft sheet.

**Small fixes**

- S1 to S10 and S12 to S16 are done.
- S11 was already handled by `src/types.py`, and I tested it.
- Rename and delete keep records.
- Reset takes one more click, as planned.

**Your added request** is done. A "Flashcard reviews" row appears when Flashcards is built, search finds it, and it opens the review settings on the Flashcards page.

**Acceptance A11-1 to A11-6** are covered by `f11.cjs`. The 820 and 390 px runs check for sideways scroll and 44px targets.

#### Where every old setting went

| Old setting | New place |
|---|---|
| Subject list, hours, paste, Manage Subjects | Subjects |
| Seven daily goals, weekly target | Study targets (weekly total now follows subjects, or your own number) |
| Theme (Dark, Light, System), accent | Appearance |
| Both font size controls | Appearance › Text size |
| View mode | Appearance › Density |
| Both motion switches | Appearance › Reduce motion |
| High contrast, keyboard hints | Appearance ("Screen reader focus announcements") |
| Block start, early reminder, break reminders, sound effects, timer sound, daily review reminder | Reminders and sounds |
| Enhanced notifications, adaptive reminders | Reminders and sounds ("Class warnings", "Break nudges while studying") |
| Notification permission and test | Reminders and sounds |
| Pomodoro and break length, week start, buffer default, hide past blocks, time remaining, collapse finished tasks, haptics | Timer and schedule |
| Stopwatch, calendar export, print | Timer and schedule › Tools |
| Section show, hide, order | Sections (drag, arrows, Alt+arrows) |
| Export, import, reset, clear, weekly report | Backup and data |
| Keyboard shortcuts | Button in the page header |
| Refresh List, Refresh Layout | Removed, as planned |

### 3. Steps against section 8

I counted these from the flows with Settings as the starting screen, plus the tab click where marked. The checks exercise the flows but do not count clicks.

| Task | Result | Target | Met |
|---|---|---|---|
| Five subjects with targets | 1 click, about 45 keys | 3 clicks, 35–45 keys | Yes |
| Paste five | 2 clicks, 1 paste, 1 more click only for credits | 2 clicks, 1 paste, 1 answer | Yes on desktop. A phone needs 3 clicks because the draft is a sheet. |
| Rename | 2 clicks, about 3 keys | 3 clicks, 2 keys | 1 key over |
| Change colour | 2 clicks | 3 clicks | Yes |
| Today's goal | 1 click, 2 keys | 1 click, 2 keys | Yes |
| Export | 2 clicks with the tab | 2 clicks | Yes |
| Import | 3 clicks and the file dialog | same | Yes |
| Reset | 3 clicks with the tab | 4 clicks | Yes |
| Clear all | 2 clicks, 6 keys | 2 clicks, 6 keys | Yes |

### 4. Old functions

| Function | Where its job went |
|---|---|
| `renderSubjectsEditor`, `subjectDraftStart/Edit/Add/Remove`, `saveSubjects` | Subject rows, which save through `Study.subjects` |
| `toggleSubjectPaste`, `applySubjectPaste` | The paste draft |
| `openSubjects` | Opens Settings at the new-code box |
| `saveSettings`, `updateSettingsUI` | Each control saves itself; these keep old hidden fields in step |
| `resetSettings` | Reset sheet with tick boxes |
| `importData`, `studyImportData` | File preview with Replace or Add missing |
| `clearAllData`, `studyClearAllData` | In-app "type DELETE" form |
| `studyExportData` | Download, which also records the date (`exportData` is unchanged) |
| `renderSectionLayoutManager` | Sections group |
| `showSubjectColorPicker`, `setSubjectColor` | Colour popover and the subject registry |
| `toggleReduceMotion`, `toggleSmartFeature`, `applyTheme` | The new writers for the same stores |
| `editDeskGoal` | Seven-day goal popover |
| `sendTestNotification` | Unchanged, now behind "Send test" |

### 5. Existing checks

I changed none of them. On the F11-only build, `surfaces`, `planner`, `layer`, `reopen`, `plots` and `contrast` passed. `check.cjs --strict-types` shows no new ESLint or TypeScript findings. Its one "failure" is that `outputs/` does not match source, which is expected since I never write there.

These fail because they drive the old Settings page:

| Check | What to change |
|---|---|
| `regression.cjs` | The "create subject" step must use `[data-k="add:code"]` and `[data-k="add:hours"]`. It passed 25/25 (dark, 1440) with that change in a scratch copy. The unchanged baseline also passes 25/25. |
| `data.cjs` | Import now shows a preview with Replace. A file downloads first only when device storage is blocked. Clear uses an in-app form. |
| `usability.cjs` | `#tideModes` is gone |
| `signatures.cjs`, `craft-interactions.cjs` | `#settingFinder` is gone |
| `folds.cjs` | The 7 old Settings fold groups are gone |

The last five stopped at their first old Settings step, so I have not verified anything after it.

### 6. Shared changes needed

- Update the checks above.
- The old Settings markup and the `desk.js` code that rearranges it now sit hidden, and can be removed.
- `walk.cjs` `go()` allows only 2 seconds per click, which gave false timeouts under load. `f11.cjs` uses its own longer version.
- **Tracked screenshots and video were rewritten.** `git status` shows changes under `docs/upgrade/future/walk/`, `future/screens/`, `after/` and `refinement/focus/`. My runs of the old checks wrote at least some of them. Other builders ran too, so I can't tell which, and I did not restore any. Please check them before committing.

### 7. Known faults and limits

- Unlink is missing for attendance courses, marks courses and decks (see Subjects 4).
- Settings owned by other features have no row here. These are the streak minimum, Today tiers, focus method, log checks and learned places.
- Import, restore and clear reload the page, as the backup engine requires.
- After a restore, Undo depends on a restore point. With device storage blocked you get the downloaded file and no Undo button.
- "Add missing" adds records only. It leaves settings and single-value stores as they are.
- Screen reader focus announcements still take effect only after a reload.
- I did not test a granted notification permission, sync between two real devices, or Safari and Firefox.
