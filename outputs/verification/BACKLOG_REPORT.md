# Backlog report, pass 4

Branch `backlog/pass-4`, build `46eb5c5`, tested 24 December 2026 on a Mac.

## Result

- 59 of 59 items are verified. 58 were fixed in this pass, and BL-INV5 was fixed before it.
- 96 of 96 checks pass on the final build. Types report 0 errors.
- `BACKLOG.md` names the checks for each item.

## The full run

| Group | Count |
|---|---|
| Passed at the first try | 92 |
| Passed at the second try, alone | 3: `bl-attendance2`, `bl-schedule`, `f04` |
| Passed after the check was corrected | 1: `bl-cards3` |

- The three second tries came from the local test server, which dropped connections (`ERR_CONNECTION_RESET`, `ERR_SOCKET_NOT_CONNECTED`).
- `bl-cards3` expected the old macOS menu on the Deck list. The app did not change after the run.

## Fixed while testing

| Fault | Where |
|---|---|
| Search opened again during its closing fade lost the next keys | `finder.js` |
| Reopening a task of an earlier day lowered today's done count | `tasklist.js` |
| Undoing an own weekly target could store an old sum | `setup.js` |
| A new subject code was lost from its field when storage was full | `setup.js` |
| Undoing a rename added an empty `allocation` field | `connect.js` |

## Changed at the owner's request

- Focus fits without scrolling from 1024 by 700 and 1090 by 525 up to 1728 by 1000.
- Every dropdown opens a menu in the look of the app (`picker.css`). Browsers without support keep their own menu.
- Keys pressed in an open menu stay in the menu (`kit.js`).
- A list edited in place stays open while its menu is used (`surfaces.js`).

## Checks changed

No assertion was removed or loosened to get a pass.

| Check | Change | Reason |
|---|---|---|
| `bl-logs2`, `bl-settings3`, `bl-shared2` | Select all uses the key of the system | Control+A selects nothing on a Mac |
| `bl-logs2`, `bl-logs4` | Wait before Clear answers | The app ignores a double click for 0.8 seconds |
| `bl-shared2` | Data is reset before one part, and three parts are new | The part depended on earlier parts |
| `bl-timer4` | Waits for the browser to report a scroll, and five parts are new | The test clock does not drive scrolling |
| `bl-cards3` | Tests letters, arrows, Enter and Escape on the Deck list | An arrow key now opens the menu, so the focus is on a row |
| `bl-picker` | New | Covers the dropdowns |

## Seen in the owner's Chrome

All 11 sections were viewed with made-up data in dark and light, on pages from 1090 by 525 to 1280 by 744. Nothing was cut off or ran sideways. This was before the last dropdown change, which was checked in Chrome for Testing only.

## Open

- Focus still scrolls on a phone.
- After an update, Chrome can show the saved copy once. A second reload shows the new one.
- Not tested: a real phone, real notifications, sound, a real screen reader, live sync, Safari and Firefox.
- Never finished: the last independent review of keyboard use, typed lines and data safety.
- Seven rules wait for the owner. `RULES.md` lists them, and the app keeps its present behaviour.
