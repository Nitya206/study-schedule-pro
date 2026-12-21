from pathlib import Path
import json, re
d=Path('refinement')
scores=(d/'ratings.md').read_text()
note="""The goal was strictly above 9 for every screen. Independent reviewers rated the rendered phone and desktop layouts. Only Timer exceeded 9 on both measures. Reviewers revisited Today, Tasks, navigation, Attendance, Marks and Analytics after integration and saw no visible layout defects. The Focus reviewer raised their assessment from 8.2 and 8.5 to 9.1 and 8.7 after verifying the linked task controls, theme consistency, phase spacing and focus outlines. Two additional changes adjust the narrow-screen shoreline and distinguish the shape of the duration selector from session actions. Ratings reflect the last independent review of each area. They are subjective."""
q=Path('QUALITY_SCORE.md')
q.write_text('# Refinement review\n\n'+note+'\n\n'+scores+'\n## Earlier reviews\n\n'+q.read_text().replace('Memorability final','Tide Glass review').replace('# Feature quality','### Feature quality'))
r=Path('REPORT.md')
source=r.read_text()
report="""## Full-screen Focus and planner refinements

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

"""+note+"\n\n"+scores+"""
Marks and navigation still score lowest for memorability. The semester ledger remains dense and the phone version of Today places the glance cards below the fold. The final wave grouped mobile sections with icons, made task completion more prominent, simplified the grade calculator and distinguished study targets with hatching. This pass kept the existing feature set and storage format. The historical reports below describe earlier iterations and their original targets.

### Verification

[Regression checks](refinement/matrix.log) · [Focused suites](refinement/focused.log) · [Build and types](refinement/check.log) · [Four Focus viewport sizes](refinement/focus.log) · [Task and completion cases](refinement/edges.log) · [Focus accessibility](refinement/focus-access.log)

All 150 regression checks passed across the six combinations of theme and viewport width. The [closing rerun](refinement/closing.log) covers the affected suites after the final CSS changes. The Focus tests use Chromium at 390, 474, 820 and 1440 pixels in both themes. Checks cover start, tick, pause, resume, Escape and continuation after exit. Additional tests verify linked sessions, the short-session prompt, completion and stable dial position. Accessibility checks include Tab navigation and automated scans of the dialog and document. Layered backgrounds also need visual inspection. Performance runs are local emulation, without a physical phone. The previous Downloads build remains untouched. Keep all extracted companion files together and back up existing browser data before switching paths.

The latest [load comparison](refinement/speed.log) uses the version immediately before the Focus refinements. The performance section below instead compares the final app to the original clean build.

From docs/upgrade with the local server running, use `node focus-extended.cjs`, `node focus-edges.cjs` and `node focus-access.cjs` for the new flows. The complete suite and server commands appear below.

"""
r.write_text(source.replace('## Futuristic pass',report+'## Futuristic pass',1))
