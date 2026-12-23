# Stage 3, data risks

Items: P1, P2 (INV7), P3, P4, D17, D18, D24, D4 and BL-X1.

| Risk | Now | Check |
|---|---|---|
| The first open of a new week emptied the tasks | Fixed | `bl-week` |
| A task started in a quick break recorded nothing | The break ends and the task is timed | `bl-timer` |
| Copy day left changes of the replaced blocks | Cleared in the same undo, and previewed | `bl-schedule2` |
| Deleting an exam could delete the student's own task | It is unlinked and stays | `bl-exams` |
| Replace removed records that the preview did not list | Every kind is listed and counted | `bl-data` |
| Undo of a rating also undid later edits | Only the rating is undone | `bl-cards` |
| A full browser store left a rename half done | The whole action is taken back | `bl-shared` |

Uncertain: sync between two real devices was not run.
