from pathlib import Path
import json,re
f=Path('future')
base=f/'baseline'
tests=f/'tests'
names='Today Schedule Tasks Timer Exams Attendance Marks Flashcards Analytics Logs Settings Navigation'.split()
slugs='today schedule todos timer exams attendance marks srs analytics logs settings today'.split()
moments=[
'Quick capture updates the appropriate count beside the focus sculpture. Start a session even without subjects.',
'The day plot previews the hour under the pointer. Choose an hour to open the editor at that time and see the next block.',
'The next task and completion reading change as deadlines and completions change. Enter captures a task without opening extra options.',
'The orbital dial follows each phase. The header keeps the running or paused clock within reach, including after leaving Timer.',
'Explore dates to see preparation time, start an exam with its date filled in or open an upcoming exam from the agenda.',
'Changing the baseline moves a threshold gauge and updates the projected margin. Check-in stays close to the course.',
'Calculate weighted SGPA live before saving a semester. Three credits at 8 and four at 10 give 9.14 without changing saved marks.',
'Reveal a card from the deck stack. Space for the ratings stays reserved so the answer does not move the dialog.',
'Switch between hours and tasks on the weekly profile. Select a weekday to open its schedule.',
'Saved notes and reflections join study sessions on one timeline. Escape closes Daily Review and returns focus.',
'The appearance sample changes with the theme. Daily goal columns respond to edits. Search highlights a setting and Enter takes you there.',
'Type in the keyboard palette to move its active marker, then jump directly to the result. Arrange sections from the planner.'
]
scores=list(map(float,(tests/'ratings.txt').read_text().split()))
assert len(scores)==12
prior=[8.8,8.4,7.7,8.8,7,7.8,8.1,8.3,8,7.1,7.5,8.2]
old=[7,3,2,3,1,3,3,2,4,2,2,'—']
quality=(base/'QUALITY_SCORE.md').read_text().replace('|ID|Before|After|','|ID|Original|First upgrade|Memorability before (dark)|Previous review|Memorability final|').replace('|---|---|---|','|---|---|---|---|---|---|')
for i,score in enumerate(scores):
 quality=re.sub(rf'(?m)^\|F{i+1:02}\|.*$',lambda m:m[0]+f'{old[i]}|{prior[i]}|{score}|',quality)
miss=', '.join(f'{n} ({v:g})' for n,v in zip(names,scores) if v<=8.5)
quality+='\n## Tide Glass\n\nThe six-part vectors above are historical. The final column is a separate independent product review of the running app. Different reviewers may weight familiarity, density and visual impact differently. The requested threshold is strictly above 8.5 for each surface. Remaining at or below it are '+(miss or 'none')+'. Passing functional tests cannot establish a visual rating.\n'
Path('QUALITY_SCORE.md').write_text(quality)
report='''# Study Schedule Pro · Upgrade report

## Futuristic pass

Tide Glass uses a luminous pearl and overlapping curves around the study timer. A similar shape marks daily progress, while time plots and dated activity replace many of the empty boxes. Slate and mint give night study a quiet foreground. White surfaces and deeper jade keep the same hierarchy in daylight. Both themes follow the system until changed.

[Compare all 11 screens](future/Gallery.html) · [Watch the study loop](future/film/dark-390.webm) · [Reduced motion](future/film/dark-390-reduced.webm) · [Focus view](future/screens/dark-390-focus.png)

Three critics covered the [starting build](BLAND_AUDIT.md). The blind judge initially favored Observatory. After trying it throughout the planner I chose the third direction for its softer surfaces and more legible study controls. The phone layout now keeps artwork away from the text. [Direction decision](DIRECTION.md) and [design rules](DESIGN.md) cover the tradeoffs. Losing prototypes were removed.

### Signature moments

The gallery compares identical viewports in both themes with empty and populated data. These direct links show dark desktop examples and populated phone views. Navigation shares the Today shell.

|ID|Screen|Interaction and benefit|Evidence|
|---|---|---|---|
'''
for i,(name,slug,detail) in enumerate(zip(names,slugs,moments)):
 report+=f'|F{i+1:02}|{name}|{detail}|[Before](future/baseline/screens/dark-1440-{slug}.png) · [After](future/screens/dark-1440-{slug}.png) · [With records](future/walk/light-390-{slug}.png)|\n'
report+='''
### Verification and limits

The identity review found the four destinations, weekly schedule, Lobdell cycle, academic records and study loop intact. The implementation still uses local HTML, CSS and JavaScript. There is no new runtime dependency or storage migration. The additional interface code increases the HTML size. The small app archive omits screenshots, source and recordings.

'''
report+='**Independent design review.** '+(tests/'verdict.txt').read_text().strip()+' The requested bar was above 8.5 on every surface. These ratings fall short — '+(miss or 'none')+'. See [quality scores](QUALITY_SCORE.md).\n\n'
report+='''After the whole-page review, Settings lost its duplicate jump menu and seven advanced groups became expandable. Logs now folds long milestone and weekly review sections. [Keyboard checks](future/tests/folds.log) opened and closed all nine groups at three widths. At 390px the Settings page now measures {settingsheight}px and Logs measures {logheight}px. The [empty charts](future/screens/390-plots.png) now explain how to start, then show [real activity](future/screens/390-graph.png) after logging time. Both actions and [populated graphs](future/tests/plots.log) passed on phone and desktop. [Fresh scans of Logs](future/tests/logs-final.log) cover the last change.

The [matrix](future/tests/matrix.log) covers 25 checks at each of 390, 820 and 1440 CSS pixels in light and dark. Individual results are in [the populated walkthrough](future/walk/). The matrix passed 150 of 150 checks. Running two browser contexts at once avoided click timeouts seen under six-way parallel load. The [focused suites](future/tests/focused.log) include legacy data, offline startup, keyboard access, timer state, date prefills, grade arithmetic and file persistence. [Build checks](future/tests/check.log) include assembly, script parsing, lint and type checks. Automated WCAG A/AA scans cover [phone](future/tests/axe-390.log), [tablet](future/tests/axe-820.log) and [desktop](future/tests/axe-1440.log). They do not certify every modal, custom accent or screen reader.

'''
for line in (tests/'final-speed.log').read_text().splitlines():
 vals=re.findall(r'(?:load|paint|route): ([\d.]+)',line)
 report+=line.split()[0].capitalize()+' median in milliseconds for load / first contentful paint / synchronous route work was '+' / '.join(f'{float(v):.1f}' for v in vals)+'. '
report+='[Seven alternating measured runs](future/tests/final-speed.log) used a 390px Chromium viewport after warm-up. Route work excludes rendering.\n\n'
for run in ['dark-390','dark-390-reduced']:
 data=json.loads((f/'film'/(run+'.json')).read_text())
 assert len(data)==13 and all(r['pass'] for r in data)
 report+=f'[{run} frames](future/film/{run}.jpg) · Across 13 steps, the largest step p95 frame interval was {max(r["p95"] for r in data):.1f} ms and the longest single interval was {max(r["max"] for r in data):.1f} ms. '
report+='\n\n'+(tests/'performance.txt').read_text().strip()+'''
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
'''
report=report.replace('{settingsheight}',next(l.split()[-1] for l in (tests/'folds.log').read_text().splitlines() if l.startswith('390 settings'))).replace('{logheight}',next(l.split()[-1] for l in (tests/'folds.log').read_text().splitlines() if l.startswith('390 logs')))
Path('REPORT.md').write_text(report+(base/'REPORT.md').read_text().split('\n',1)[1])
