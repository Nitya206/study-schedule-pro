# Stage 1, reproduce and sort

Nine read-only checkers tested all 59 items in the running build. Their findings are in `backlog/work/`, one file per feature.

| Status | Items |
|---|---|
| OPEN | 58 |
| ALREADY-FIXED | 1 (BL-INV5) |

Most items are partly met. The reworked flows solved the main complaint, and smaller requirements were left. BL-P1 keeps every attempt safely, and only its label is open.

One fault outside the list erased all tasks on the first open of a new week. It is fixed and has its own check, `bl-week.cjs`.
