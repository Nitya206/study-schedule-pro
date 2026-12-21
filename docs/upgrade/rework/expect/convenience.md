# Expectations: everyday convenience and interaction quality

Angle: what a 2026 user of Things, Todoist, Linear, Notion, Apple Reminders, TickTick and Structured takes for granted.
Method: read `outputs/Study-Schedule-Pro.html` (built, read-only) and drove it with Playwright at 1440 and 390 px (dark). Fresh storage, disposable data only.
Meets: Fully / Partly / Not at all. Feature IDs follow APP_MAP.md.

## Findings that matter most

- 32 browser-native `prompt()`/`confirm()` call sites remain (15 confirm, 17 prompt, 0 alert). Product rules forbid them.
- Tasks cannot be edited after creation. Title, due date, priority, subject and estimate are locked once added.
- The command palette only navigates and fires a few fixed actions. It finds no records, and it has no button on a 390 px screen.
- Task delete has real Undo. Exam, semester, template and subject-archive deletes do not.
- Touch reorder, swipe and long-press do not exist. Reordering uses HTML5 drag-and-drop, which phones do not fire.

## Expectation table

| ID | Area | Feature IDs | Expectation | Meets | What's missing | Priority |
|---|---|---|---|---|---|---|
| EV-1 | Inline edit | F03 | Click a task title, due date, priority or subject chip to edit in place. | Not at all | Row click toggles done. No edit surface for title, due, priority, subject, estimate, tags. Only pin, subtask, focus, dependency, delete. Breaks the "editable after creation" rule. | must |
| EV-2 | Inline edit | F05 | Edit an exam in place or in a sheet. | Partly | `showAddExamModal(editId)` edits in a modal. No inline date or name change. Works, but is heavy for a quick date shift. | should |
| EV-3 | Inline edit | F08 | Edit a flashcard front/back after creating it. | Not at all | No edit function found. Only add, rate, delete. | must |
| EV-4 | Inline edit | F06 | Rename a tracked subject, change goal %, edit attended/total in place. | Partly | Room and time of a class edit through `prompt()`. No in-place edit of name or goal. Baseline count edit not found. | should |
| EV-5 | Inline edit | F02 | Tap a schedule block to edit time, subject, note. | Partly | Slot editor exists. It is a modal form. No drag-resize or inline time edit. | should |
| EV-6 | Inline edit | F10 | Edit a logged note or session. | Partly | Notes capture and delete. Edit of an existing note not confirmed. Logs of what happened stay locked by design. | could |
| EV-7 | Undo | F03 | Delete a task and undo it with a toast. | Fully | Works (`removeTasks`, restores ritual/shopping dismissals). Ctrl/Cmd+Z does not trigger it. | should |
| EV-8 | Undo | F03 | Undo for edits, done/not-done, pin, reorder, bulk actions. | Partly | "Marked not done" has Undo. Pin, reorder, bulk complete/archive/delete and priority changes have none found. | must |
| EV-9 | Undo | F05 F07 F11 F06 | Deletes use toast Undo, never a confirm. | Partly | Subject delete, note delete, card delete and schedule changes have Undo. Exam delete, semester delete, custom template delete, subject archive, clear archive, reset week, reset settings use `confirm()` with no undo. | must |
| EV-10 | Undo | all | Global Ctrl/Cmd+Z for the last change. | Not at all | `lastAction` undo exists for schedule only (Settings area). No shared undo stack. Ctrl+Z does nothing on Today, Tasks, Exams. | should |
| EV-11 | Undo | F11 | Restore from backup is reversible. | Fully | A "before-restore" backup downloads first. Gated by a native confirm. | should |
| EV-12 | Native dialogs | all | Named in-app dialogs, not browser dialogs. | Not at all | 32 call sites. See "Native dialogs still in use". | must |
| EV-13 | Drag | F03 | Drag to reorder tasks. | Partly | Desktop HTML5 drag with a grab handle. No touch fallback. No keyboard move (Alt+Up/Down). | must |
| EV-14 | Drag | F02 F03 | Drag a task onto a day or block to schedule it. Drag a block to a new time. | Not at all | No cross-surface drag. Schedule blocks do not drag. | should |
| EV-15 | Drag | F11 F12 | Reorder sections. | Partly | Section list drags. Arrange button exists. Touch and keyboard alternatives not confirmed. | could |
| EV-16 | Drag | F08 | Drag flashcards between decks. | Partly | Card dragstart handlers exist (line ~33601). Touch not supported. | could |
| EV-17 | Keyboard | F12 | Single-key shortcuts for add, search, complete, move. | Partly | Works: `/` focus capture, `F` focus mode, `1`–`6` tabs, arrows for day, `H` hide completed, Esc. Missing: `N` new task, `C` complete, `E` edit, `?` help, `G` then letter. The `?` key does nothing. Help lists only a few keys. | should |
| EV-18 | Command palette | F12 | Cmd/Ctrl+K opens a palette that does things. | Partly | Opens. 28 fixed commands, 5 act (start timer, add todo, export, log distraction, break). It does not take arguments. "add task", "new exam", "mark present", "dark", "backup" return nothing. Fuzzy match is weak (needs the exact label word). | must |
| EV-19 | Global search | F12 | One search across tasks, exams, cards, notes, subjects, logs. | Not at all | Palette found no records ("physics", "note" gave no results). Task list has its own filter. Hub search is a separate path. | must |
| EV-20 | Quick capture | F01 | Natural-language add ("read OS ch5 tomorrow 45m"). | Partly | Capture box works with `todo: title due tue` and `mth 30`. The plain sentence fails with "Couldn't parse". Dates like "tomorrow" and durations are not read in free text. | should |
| EV-21 | Mobile | F12 | Reach palette and search on a phone. | Not at all | `#studyCommands` is `display:none` at 390 px. No touch trigger. Capture box is the only path. | must |
| EV-22 | Mobile | F02 F03 F05 | Swipe a row to complete or delete. | Not at all | No swipe handlers. Small trash icon only. | should |
| EV-23 | Mobile | all | Long-press for a context menu. | Not at all | No long-press. Right-click opens nothing app-specific. | could |
| EV-24 | Mobile | F05 F02 | Forms open as bottom sheets. | Partly | Add-exam modal fills 51–793 px of 844, centred, 354 px wide. It is a modal, not a draggable sheet. No swipe-down to close. | should |
| EV-25 | Feedback | all | Instant optimistic feedback on every action. | Partly | Toasts for most saves (`showToast`). Max two stack. Some actions (palette, capture parse) give a clear status. `aria-live` regions: 10. Strong for tasks, thinner elsewhere. | could |
| EV-26 | Defaults | F03 F02 F05 | Remember last-used values (subject, priority, buffer, view). | Partly | Last route, exam sort/view (`exam_view_v1`), buffer choice and view mode persist. No evidence that the add-task form remembers last subject or priority. | should |
| EV-27 | Duplicate | F02 F03 | Duplicate a task, block or exam. | Partly | Copy day and templates exist. No "duplicate task" or "duplicate exam". | should |
| EV-28 | Bulk | F03 | Multi-select and edit many. | Partly | Bulk mode: select visible, complete, archive, delete, clear. No bulk change of subject, priority, due date. Not offered on exams, cards, notes. | should |
| EV-29 | Empty states | F01–F10 | Empty views teach the next step. | Fully | Tasks ("Start with one task"), Exams, SRS, Attendance, Schedule all give a message and a primary button. | could |
| EV-30 | Offline/PWA | F12 | Install and run offline. | Partly | Local-first, so data works offline. Service worker and manifest live in the Hub (`sw.js`, "Trackers Hub" manifest). No in-app install prompt or "Add to Home Screen" hint. Manifest names the hub, not this app. | should |
| EV-31 | Backup | F11 | Export and import all data. | Fully | Export All Data (JSON), Import with restore, pre-restore backup, per-store count. Both gated by native dialogs (EV-12). | should |
| EV-32 | Backup | F11 | Auto-backup reminder, or a file-system or cloud save. | Not at all | Manual download only. No reminder when the last backup is old. | could |
| EV-33 | Notifications | F11 F12 | Local reminders for blocks, tasks and reviews. | Partly | Block start, break, daily review and test notification exist behind a permission request. Task due and SRS due reminders not found. Needs the page open or the Hub worker. | should |
| EV-34 | Share/export | F02 F09 | Export and share schedule or report. | Partly | ICS export, print, weekly report, time export. No Web Share, no copy-as-text for a day or a task list. | could |
| EV-35 | A11y | all | Keyboard operable, focus visible, skip link, live regions. | Partly | Skip link, `aria-live` (10), dialog roles (6), palette uses `aria-activedescendant`. Row click-to-complete has a keyboard-reachable tick button. Drag has no keyboard path (EV-13). | should |
| EV-36 | A11y | F11 | Text size, reduced motion, high contrast. | Fully | Font size select (small/normal/large), Reduce motion, High contrast, `prefers-reduced-motion` in 20 places. Text size has three steps only. | could |
| EV-37 | Date input | F03 F05 | Fast date entry (today, tomorrow, +1w). | Partly | Capture box takes `due tue`. Task form uses native date field. No quick chips. | could |
| EV-38 | Recurrence | F03 | Edit or skip a single repeat; end rule. | Partly | Recurrence set at creation. Cannot change after (EV-1). | should |

## Native dialogs still in use

32 call sites. 15 `confirm()`, 17 `prompt()`, 0 `alert()`. Line numbers refer to `outputs/Study-Schedule-Pro.html`. Source of the fix is `src/`, not the output.

| Function | Trigger | Feature | Kind | Line |
|---|---|---|---|---|
| studyImportData | Settings, Import Data, after choosing a file | F11 | confirm | 289 |
| studyClearAllData | Settings, Clear All Data. Needs typed DELETE | F11 | prompt | 301 |
| resetWeek | Schedule, start fresh week | F02 | confirm | 20221 |
| addLink | Task links. Defined once, no caller found (likely dead) | F03 | prompt x2 | 20791, 20799 |
| addSubtask | Task row, 📋 button | F03 | prompt | 21464 |
| lobdellStop | Timer, stop session while running | F04 | confirm | 22898 |
| initializeKeyboardShortcuts | Keyboard shortcut path to delete a todo | F03 | confirm | 24312 |
| marksScenarioSave | Marks, save what-if scenario | F07 | prompt | 25439 |
| showAddSemesterModal | Marks, add semester | F07 | prompt | 25630 |
| deleteSemester | Marks, delete semester | F07 | confirm | 25645 |
| applyComponentPreset | Marks, pick a component preset | F07 | confirm | 25815 |
| changeMarksThreshold | Marks, "needs improvement" threshold | F07 | prompt | 25822 |
| editCutoffs | Marks, edit grade cutoffs | F07 | prompt | 25833 |
| applyImportMarks | Marks, apply portal paste, new semester name | F07 | prompt | 25965 |
| deleteExam | Exams, delete on a card | F05 | confirm | 26680 |
| createCustomTemplate | Tasks, save a custom template | F03 | prompt | 27497 |
| deleteCustomTemplate | Tasks, remove a custom template | F03 | confirm | 27534 |
| editSessionGoal | Timer or Focus, change session goal | F04 | prompt | 28064 |
| clearArchive | Tasks, delete all archived | F03 | confirm | 28319 |
| showGradeEditor | Marks, enter grade. Defined once, no caller found (likely dead) | F07 | prompt | 29114 |
| resetSettings | Settings, Reset Settings | F11 | confirm | 30633 |
| ttEditRoom | Attendance timetable, edit room | F06 | prompt | 31070 |
| ttEditTime | Attendance timetable, edit start time | F06 | prompt | 31082 |
| ttUndoDay | Attendance, Undo today or day | F06 | confirm | 31308 |
| syncSubjectWithUMS | Attendance, sync with UMS | F06 | prompt | 31602 |
| addFutureClasses | Attendance, add future classes | F06 | prompt | 31766 |
| removeFutureClasses | Attendance, remove future classes | F06 | prompt | 31808 |
| archiveSubject | Attendance, archive subject | F06 | confirm | 31858 |
| deleteSubject | Attendance, delete subject (a toast Undo also exists, so the confirm is redundant) | F06 | confirm | 31870 |
| deleteArchivedSubject | Attendance, Archive Hub delete (same redundancy) | F06 | confirm | 31902 |
| v8GoSub | Navigating to a section that is switched off | F12 | confirm | 34650 |

Counts by feature: F06 has 9, F07 has 8, F03 has 7 (addLink counted twice), F11 has 3, F04 has 2, F02 has 1, F05 has 1, F12 has 1.
Some confirms (ttUndoDay, deleteSubject, deleteArchivedSubject, deleteTodo shortcut) guard actions that already have, or could have, a toast Undo. Replace those with Undo and no dialog. Typed-DELETE reset and restore-from-backup deserve a named in-app dialog with Cancel.

## Beyond standard

Things a 2026 user would not expect from a local single-file planner.

- Pre-restore and pre-reset backups download automatically before any destructive data action.
- Capture box shows a live preview of what it will create (subject, time, due, card) before Enter runs it.
- Task deletes restore ritual, shopping and budget dismissals as well, so Hub-sourced tasks come back correctly.
- Hub sync, push client and service worker are shared across sibling apps.
- Attendance projections and LPU marks rules (relative grading, improvement attempts) have no counterpart in general task apps.
- Haptic feedback setting and a "Keyboard navigation hints" toggle.

## Out of scope

| Item | Reason |
|---|---|
| Real-time collaboration, shared lists, assignees | Single local student, no account or server. |
| Cloud account sync as a new service | Optional Hub sync already exists. The rules forbid external paid APIs. |
| AI task parsing or an AI assistant in the palette | Rules require smart behavior to run locally, with no external AI. A rule-based parser is in scope (EV-20). |
| Email-in, calendar two-way sync, Slack or Telegram integrations | Needs external services. ICS export covers the local need. |
| Native app store packaging, widgets, Siri/Shortcuts | Single HTML file by design. |
| Redesign of sibling Hub apps (Procrastination-Hub, rituals, zen, shopping) | CLAUDE.md forbids it. Only keep interoperability. |
| Attachments and file uploads on tasks | Would break the localStorage-only model and size limits. |
| Cross-device live undo | Needs a server. |

## Notes on what was and was not verified

- Verified live: palette open/search, shortcut keys, capture parse, task add, delete with Undo toast, row click, 390 px palette visibility, exam modal geometry.
- Read from source only: all dialog call sites, exam edit modal, bulk actions, drag handlers, manifest, notification code. `addLink` and `showGradeEditor` appear only once in the file, so they are probably dead code. Confirm before spending effort on them.
- Not tested: real touch gestures (Playwright runs mouse), screen reader output, PWA install, actual notification delivery (headless permission is denied).
