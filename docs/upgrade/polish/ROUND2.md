# Round 2 brief: pass 3.5 leftovers

The user asked for everything pass 3.5 left behind: the ten findings marked `[~]` in `AUDIT.md`, the "For the next pass" items in `AUDIT.md`, and the failing `planner.cjs` speed check.

Read `FIXERS.md` first. Its rules, scale, build and test steps and report format all still apply. This file changes only what it says below.

## What changes from round 1
- **Scope widens for these items only.** Bugs, flow problems and small copy choices listed for your area may now be fixed, including small JS behaviour changes. Features, steps, navigation, saved data, keys and shortcuts still stay as they are.
- **Reproduce first.** Some items may already be fixed. Reproduce each one on a fresh draft before changing anything, and report "already fixed" with how you checked.
- **Product and copy choices.** Where an item is a decision, make the choice that `DESIGN.md`, `BUILDERS.md`, `CLAUDE.md` and the scale support, keep it small and reversible, and list it under a new report heading "Choices made", in one line each, so the user can reverse it.
- **Checks.** If a check pins the old behaviour, you may change only the expected value, and only if the check still tests the same thing (for example an accessible name that changed from "Delete note" to "Remove note"). Name every check line you changed in your report. Never weaken, skip or delete a check.
- **If something can't be done well,** say why in your report instead of forcing it.
- **Overlays.** The lead is changing `surfaces.*` so sheets and popovers fade out, and popovers close when focus leaves them. Don't patch overlay timing in feature files.

## Build and test
Same as `FIXERS.md`, with your draft at `/tmp/r2-<id>/draft.html`. The full build includes other agents' files; if the page throws from a file you don't own, wait a minute and rebuild.

## Report
The `FIXERS.md` items, plus "Choices made" and "Check lines changed".
