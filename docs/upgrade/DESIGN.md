# Tide Glass

A luminous study surface. A pearl held in translucent ribbons frames the session. Carry the curves, edge light and material into the actual academic instruments. Preserve the four destinations and keep all controls explicitly labeled.

## Surfaces, light and type
- The plane behind the page is dark slate or pale sea glass. Raise a graphite or white panel using a fine rim, a top highlight and a short contact shadow. Fields sit one level inside it. Elevated search, capture previews and dialogs cast a wider shadow. Use translucency only where underlying context matters.
- --blue is the inherited accent token, now mint or deep jade. --action carries white text. --warm signals an approaching date or threshold. Use --ink for content and --muted for secondary text. Pair every color signal with a label or value.
- Inter variable display 38–54 px at 540–620 weight with tight spacing. Section titles 27–38 px. Body 14–16 px. Use --instrument with tabular figures for clocks, small labels and axis readings. Keep text zoomable. Use a 4px rhythm, 12px controls, 18–28px surfaces, 1152px maximum work area. Both themes follow system preference until explicitly selected.
- Three motifs recur. The orbital dial measures progress. Connected marks plot a path through time. A mint pill identifies the current destination or value. Keep decorative geometry out of hit testing and the accessibility tree.

## Interaction
Define the earliest important layer in src/vision.css. Feature files use @layer vision with scoped selectors. Use --press for contact, --settle for release, --spring for short arrivals. A changed route moves the heading into position while keeping the shell and text visible. A departing view releases focus immediately. The studyPulse helper animates a small changed element using transform keyframes and a damped overshoot. Stagger only related parts, never delay input. Avoid continuous decorative motion. Listen to studyview on document for active sections. Both OS and app motion preferences take precedence.
Hover highlights an edge, press compresses the target, keyboard focus gets a high-contrast outline, dragging marks the moving row. Use local status for success, keep actionable undo notifications when navigating and retain errors until acknowledged or timed out. Reserve layout space during initialization. Show known values immediately while derived charts initialize. Never invent data to fill a graph.

## Long content
Keep Subjects and study targets visible. Advanced groups, milestones and weekly reflections use keyboard-operable headings with an explicit expanded state. Settings search opens matching categories. Chart areas show an action when empty, then switch to study data. Use separate axis colors on slate and white, and one chart per row on phones.

## Focus and the planner

The planner uses neutral slate or pale mineral surfaces. The mint accent marks active tools, study time and the primary next action. On compact screens the section buttons share one surface. At 381–760 CSS pixels the section icons return beside the labels. Narrower layouts retain the full labels.

Focus uses the same dial and phase language at a larger scale. Five ridges around an alpine lake frame the minutes. The horizon moves higher on narrow screens so it clears the duration selector. The scene is a static, locally generated SVG. Its reflection requires no per-frame work. A rounded rectangular selector groups intervals. Full capsules are reserved for session actions. The current phase changes in place, with a 300 ms eased lift when motion is enabled. Color and text convey pause and keyboard focus independently. Keep alerts that need action above the scene.

In records, use the shared raised material for measured results. Give academic inputs and task completion a clear reading order. In Analytics, a hatched outline represents planned time and a solid fill represents measured work. Retain the numeric labels in both themes.

## Scale (pass 3.5)

Later passes stay on this scale. The shared parts live in `src/kit.css`, `src/kit.js`, `src/surfaces.css`, `src/surfaces.js` and the tokens at the top of `src/vision.css`.

| Token | Values |
|---|---|
| Control height | 34 small (fine pointer), 44 default, 50 large. Chips draw at 32 and reach 44 on touch through an invisible band. Badges 24 (not interactive) |
| Radius | 8 inner segment, 10 small button, 12 control and field, 16 chip, 18 overlay (`--r-float`), 20 panel (18 on phones) |
| Inner radius | Outer radius minus the gap between the edges |
| Spacing | 4 px rhythm: 4, 8, 12, 16, 18 page gap, 22 panel padding (16 on phones) |
| Type | 38/30 page title, 18 panel title, 15 body, 14 control, 13 meta, 12 caption. Weights 400, 560, 600 |
| Icons | Lucide, 18 px in controls, 16 px in chips and dense rows, 28 px in empty states |
| Shadow | `--lift` for panels, `--float` for overlays, none on controls |
| Focus | `--ring` (2 px `--blue`) at `--ring-off` (2 px). Inset (−2 to −4 px) inside scrollers, segments and full-bleed rows |
| Motion | `--press` on contact, `--settle` on hover and release, `--spring` for arrivals. Transform and opacity only. Nothing under reduced motion |
| Numbers | Tabular figures for anything that changes or lines up |
| Time | 24-hour `HH:MM`. Dates show weekday, day and month |
| Light surfaces | `--panel` `#fafbfa`, never pure white |

## Component rules (pass 3.5)

| Component | Rule |
|---|---|
| Button | `.fx-btn` default, `.primary` once per view, `.quiet` for secondary text actions, `.danger` warm text, `.small` in dense rows, `.large` for the one hero action, `.only` square icon button with an `aria-label`. `.quiet.flush` puts a quiet label on the text column. `aria-busy="true"` shows a spinner and keeps the width |
| Chip | `.fx-chip` or `Study.kit.chip()`. `.auto` dashed for suggestions, `.warn`, `.good`, `[aria-pressed=true]` selected, `.tall` for two-line chips that draw at full height. Colours go through `--chip-bg` and `--chip-line` so touch layouts can paint them |
| Fact | `.st-fact` matches the chip and opens a record |
| Link | `.st-link` for inline text actions |
| Segmented control | `Study.kit.seg()`: 44 px total, inset focus, hover on unpressed buttons |
| Field | `.fx-input` and `.st-field` controls: 44 px, radius 12, tabular digits, warm border when invalid, no number spinners |
| Checkbox | 20 px with `accent-color:var(--action)` |
| Overlay | `Study.ui.sheet/form/confirm/popover/menu`: radius `--r-float`, arrive with a fade and rise on `--spring`, close at once. Popovers stay beside their control while the page scrolls. Close is the 18 px `x` icon. Danger actions are outlined in `--warm` |
| Empty state | `Study.kit.empty()` centres its actions in a row. One primary on screen |
| Toast | Radius 14, action radius 10, spans the gutters on phones |
