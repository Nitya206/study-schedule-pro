# The brief for pass 3, as the user wrote it

FOLLOW-UP: REINVENT HOW FEATURES WORK
Two earlier passes have been done on this app: a full first upgrade, then a futuristic redesign ("Tide Glass") with a Focus refinement. See START HERE below for where everything is. This is pass 3.
The app now looks futuristic, but the features still work exactly the way they did before. Same mechanics, same flows, same logic, just with a new skin. That happened because you read the identity rule too strictly. This pass fixes that.
This pass isn't about shaving steps off old flows. It's about rethinking how each feature does its job. Every feature should end up smarter, more capable, easier and more efficient, and the features should work together as one connected system instead of separate tools sitting side by side.
START HERE: PROJECT CONTEXT AND CONTINUITY
This continues earlier upgrade passes run by a different agent session. You have no memory of them, so this section tells you where everything is. Read it fully before doing anything else.
Project root. The folder this session is opened in (`mission-you-are-the-lead-engineer`). Work only inside it. The user's original copy of the app lives elsewhere (in Downloads) and must not be touched.
Upgrade docs (source of truth). All earlier work is documented in `docs/upgrade/`:

* `IDENTITY.md`: what the app is, its soul, its architecture and the localStorage keys and data shapes that must be preserved
* `APP_MAP.md`: the feature inventory with stable IDs F01–F12. Use these IDs everywhere.
* `BENCHMARK.md`, `BLAND_AUDIT.md`, `PLAN.md`: earlier findings, plans and the module ownership model
* `DIRECTION.md`, `DESIGN.md`: the chosen visual direction ("Tide Glass") and the design system. Every new UI must follow them.
* `QUALITY_SCORE.md`, `REPORT.md`: current scores, what has been done, verification evidence, known limits, and how to run the checks

`outputs/verification/` holds copies of some of these docs. Treat `docs/upgrade/` as the source of truth, write all new docs there, and refresh the copies in `outputs/verification/` at the end.
How the app is built. Read this carefully. The app is generated, not hand-edited:

* `docs/upgrade/original.html` is the untouched original snapshot.
* `build.py` (at the project root) patches that snapshot using the modules in `src/`. Each `src/*.py` module exports `patch(s)`, and `src/*.css` / `src/*.js` parts are injected. It writes the result to `outputs/Study-Schedule-Pro.html`.
* Never edit `outputs/Study-Schedule-Pro.html` directly. Make changes in `src/` (adding new modules or parts where needed, registered in `build.py`), then rebuild with `python3 build.py` from the project root.
* `PLAN.md` ("Ownership and gates") describes which `src/` modules own which areas. Use that split for subagent file ownership. Only the lead edits `build.py`, shared styles, routing and integration, and runs the build.

Test harness. `docs/upgrade/` already contains a working Playwright setup (`node_modules/`, `browsers/`, `package.json`) and many checks (`check.cjs`, `test-wave.sh`, `regression.cjs`, `walk.cjs`, `contrast.cjs`, `film.cjs`, `folds.cjs` and more). The exact commands are in REPORT.md under "Running this release" and "Reproduce the checks". Reuse and extend these instead of building a new harness. If the harness doesn't run in your environment, fix it or set up an equivalent before continuing.
Sibling Hub apps. `outputs/` also contains other apps and shared scripts: Procrastination-Hub, rituals tracker, zen garden, Shopping List, `hub-nav.js`, `sync-engine.js`, `push-client.js`, `sw.js` and others. These are integration dependencies. Don't redesign them, and don't break Study Schedule Pro's interoperability with them (Hub tasks in F03, Hub navigation, sync and notifications in F12).
Data safety. Real user data lives in the browser's localStorage, not in these files. Preserve every storage key and serialized shape listed in IDENTITY.md. Any data change must be additive, keep legacy reads, and come with a migration that's tested on fixture data. Test only with disposable fixtures.
Checkpoints. This folder may not be a git repository yet. First, check with `git status`. If there's no repo, run `git init`, add a `.gitignore` covering `docs/upgrade/node_modules/`, `docs/upgrade/browsers/`, `work/`, `*.zip` and `.DS_Store`, then commit everything as `checkpoint: before this pass`. After that, commit after every completed wave, so any wave can be rolled back. Never push anywhere.
Standing rules from earlier passes (they still apply):

* Work autonomously and don't stop to ask questions, except for a decision that can't be undone or a rule the docs say only the user can settle.
* Use a swarm of subagents. Run read-only agents (audits, research, testing) in parallel freely. Writer agents get exclusive file ownership, with an integration and build step after each wave. If your tool lets you choose models per subagent, use a cheaper, faster model for narrow mechanical checks and the strongest model for planning, design and judging.
* Stay inside this folder. Don't deploy, publish, push or call paid external services.
* Finish everything completely: no placeholders, TODOs, fake data or dead buttons.
* Prove results with the test harness, screenshots and recordings at 390, 820 and 1440 px in light and dark.
* Post a short progress update after each phase. Keep REPORT.md current.

Resuming. If files from this pass already exist in `docs/upgrade/` (named in the steps below), an earlier session started this pass and was interrupted. Read them, work out what's finished, and continue from there instead of restarting.
THE IDENTITY RULE, CLARIFIED
This replaces the identity rule from the earlier prompts.
Sacred (don't change):

* The app's purpose, genre and soul (IDENTITY.md)
* The job each feature does for the user, meaning the outcome they come to it for
* Every capability a user relies on. If you replace how something works, the new way must still let them achieve everything the old way did.
* Existing saved user data, which must still load (migrate it if formats change)

Free to change (and I want you to):

* The mechanism itself: the logic, model and approach a feature uses to get its job done
* How much work the app does for the user vs the user doing it by hand
* How many steps a task takes, and what those steps are
* The interaction model: forms vs inline editing, modals vs in-place panels, pages vs drawers, click vs drag, typing vs picking
* Flow order, screen structure, and which screens exist. Merge screens, split them, or remove ones that only exist because of old limitations.
* Defaults, automation, and things the app can infer or remember instead of asking
* How features connect, share data and feed each other
* The data model and code structure behind a feature, if a better mechanic needs it

THE NORTH STAR: WHAT WOULD A 2026 USER EXPECT?
Picture a real person who uses the best apps of 2026 every day, and who opens this app to do what it's for. Ask yourself:

* What would they expect this app to do for them, without being told how?
* What would make them say "this is genuinely useful, I don't need another app for this"?
* What would make them think "this feels outdated" or "why can't it just…?"

Every feature, and the app as a whole, should meet what that person expects from a current-year app in this category. That means the full set of features and behaviors they'd consider standard, in how it works as well as how it looks. The app should feel complete and fully useful, not like a basic version.
What "modern" actually means
Modern doesn't mean more advanced-looking, more complex, or more features. A feature can feel outdated for many different reasons, and the fix depends on the feature. Judge each one on all of these and decide what matters most for it:

* Does its job reliably. It gets the right result every time, handles edge cases, and never loses or corrupts data. A feature that's sometimes wrong feels broken, however it looks.
* Respects the user's time. No waiting, no hunting, no repeated input, nothing the app could have done itself. The user thinks as little as possible about how to use it.
* Feels instant and smooth. Fast responses, immediate feedback on every action, no jank, no uncertainty about whether something worked.
* Takes the right number of steps. Usually that means fewer. But more steps are better when they make a feature clearer, more interactive, more engaging or safer. Examples: breaking a long form into focused steps, a guided flow that teaches while you use it, an interactive review instead of a static list, or a deliberate pause before something destructive or hard to undo. Cut steps that waste time. Keep or add steps that add value.
* Stays clear and calm. Simple when that's enough, with more power available when the user wants it (progressive disclosure). No clutter, no noise, no feature showing off.
* Anticipates and adapts. It remembers, suggests and personalizes based on what the user does, and explains what it's doing.
* Keeps the user in control. Smart behavior is visible, explainable, reversible and never pushy.
* Is consistent. It behaves like the rest of the app, so nothing has to be relearned.
* Works for everyone, everywhere. Accessible (keyboard, screen reader, contrast, text size), and just as good on a phone as on desktop.
* Is honest. It tells the truth about what happened, what it saved and what it can't do.

For each feature, decide which of these it most needs. Sometimes that's a bold new mechanism. Sometimes it's just making it reliable and fast. Sometimes it's adding an interactive step. Don't default to "more advanced". Default to "more useful for this specific feature".
Only add what fits this app's purpose (IDENTITY.md). Meeting 2026 expectations means doing this app's job the way a modern user expects, not bolting on unrelated features.
A test for every feature: "If this app were designed from scratch today, by the best team in its category, using our new design language, would this feature work this way?" If the answer is no, redesign how it works.
GO BEYOND STEPS: THREE LEVELS OF UPGRADE
For every feature, think at all three levels, and aim for the highest one that stays reliable and understandable:

1. Easier. Same mechanism, less effort. Fewer steps, better defaults, inline editing, keyboard access. This is the minimum, not the goal.
2. Smarter. The feature does more of the thinking. It infers, suggests, prefills, predicts, warns early, adapts to the user's history, and catches mistakes before they happen. Example shapes (adapt to what the feature actually is): a planner that suggests where things fit instead of making the user place everything, a tracker that tells you what you need to do to hit a goal instead of only showing a number, a form that understands natural input instead of making you fill every field.
3. Reinvented. A different, more advanced way of achieving the same outcome. The feature becomes proactive instead of passive, works from what the user already did elsewhere in the app, or turns a manual process into a guided or automatic one. The outcome stays the same, but how the app gets there is fundamentally better.

Guardrails for smart and automatic behavior:

* The user stays in control. Anything the app infers or does automatically is visible, explained in a word or two ("suggested because…"), easy to override and undoable.
* No surprise actions on the user's data. Suggest first, or act with clear feedback and undo.
* Predictable beats clever. If a smart behavior would confuse a user or behave inconsistently, use a simpler version.
* Everything runs locally inside the app. No external AI services, paid APIs or network dependencies, unless the app already uses them.

UPGRADES AT EVERY SCALE, BIG AND SMALL
The main target of this pass is how features work: their logic, behavior and capability. Design changes come along with that, but a feature that only looks different hasn't been upgraded. Improvements at every size count, in both how a feature works and how it's presented, and you should find all of them.
How it works (the main focus):

* Small. The feature remembers the user's last values, picks smarter defaults, calculates something automatically instead of making the user work it out, sorts or groups more usefully, fixes or interprets input instead of rejecting it, warns before a problem instead of after, or handles an edge case it currently gets wrong.
* Medium. The feature gains a genuinely useful ability it lacks, takes over a manual multi-step process, pulls in data from a related feature, or reacts automatically when something it depends on changes.
* Large. The feature's whole mechanism is replaced with a more advanced, efficient or proactive way of reaching the same outcome.

How it's presented (comes along with the working changes):

* Small. For example: a click that opens a whole new window or page, when a small sticky popover, inline expansion, side sheet or hover preview would keep the user in place. Also: a modal that could be a dismissible mini panel, a separate settings screen for one option that could be a toggle right where it's used, a confirmation that could be undo, a dropdown that could be one-tap chips, or a hidden action that could sit directly on the item.
* Medium. For example: merging two related screens, combining a multi-step wizard into one smart form, or adding a quick-action path alongside the full one.
* Large. A complete redesign of the feature's interface to match its new mechanism.

Choose the right container for every action. Small, quick actions stay in context: inline, popover, sticky mini panel or bottom sheet. Medium tasks get a side panel or drawer that keeps the main view visible. Only complex, focused work gets a full view or page. Opening a full window for something small is a bug.
A feature can get many small fixes and a large redesign at the same time. Don't skip the small ones because they seem minor. They add up to how polished the app feels.
MAKE THE FEATURES ONE CONNECTED SYSTEM
Right now, features probably work in isolation, so the user carries information from one to another by hand. Fix that.

* Every piece of data should be entered once and flow everywhere it's useful.
* Each feature should know about related features and act on them: show relevant context, offer the next logical action, and update automatically when something it depends on changes.
* Moving between related features should be one action, and the user should keep their context (the subject, item or date they were working on).
* Connections must be visible and reversible. The user can see what's linked, why, and unlink it.
* Connections must never silently delete or overwrite data in another feature.

RULE: WHAT SHOULD BE EDITABLE, IS EDITABLE
The user should never have to delete something and add it again just to fix a typo or change one field. That's the problem to solve. Editability is the default for anything the user authors or configures (items, entries, notes, tasks, settings, tags, categories, schedules, whatever this app has).
But not everything should be editable. Use judgment per item. Keep something locked when editing it would break trust, integrity or meaning, for example:

* Records of what happened: history, logs, activity feeds, completed transactions, timestamps of when something was created or done
* Earned or computed values: scores, streaks, stats, totals derived from other data. Fix the source data instead, and let these recompute.
* Things already sent to or shared with other people, where silently changing them would mislead someone. Allow it only with a visible "edited" marker.
* System-assigned values such as IDs

For each kind of user-created thing, decide what's editable and what's locked, and record the decision with a one-line reason in REWORK_PLAN.md. When in doubt, ask whether a user would reasonably expect to change it later. If yes, make it editable.
For everything that should be editable:

* Every field that makes sense to change can be edited after creation, not just the title. That includes text, dates, categories, attachments, colors, priority and status.
* Editing happens where the item is. Prefer inline editing (click or tap the text and change it) or an in-place panel over a separate edit page. Editing should be as fast as viewing.
* Changes save automatically or with one obvious action. Don't make users hunt for a save button.
* Mistakes are cheap. Undo works for edits and deletes, not just for creation.
* Where it makes sense: reorder (drag), duplicate, move between groups, and bulk edit several items at once.

This applies across the whole app, not just list-style features. Any input or choice the user makes anywhere should be changeable later without starting over, unless it falls into the locked categories above. That includes onboarding answers, profile details, preferences, configurations, imported or uploaded content, saved filters and layouts, and anything generated from the user's input.
Treat any create-only item that should be editable as a bug.
The standing rules in START HERE apply throughout this pass.
Also use QUALITY_SCORE.md. The surfaces that scored lowest after the last pass (Marks, Navigation, Settings, Tasks, Exams, Attendance, Logs) need the most rethinking. Their low scores are mostly about how they work and feel, not about the visuals.
STEP 1: JOBS, FRICTION AND CONNECTIONS
Spawn one read-only agent per feature (or tight feature group) from APP_MAP. Each agent:

1. Writes the feature's job in one sentence, as an outcome. ("Get a task into my list without breaking focus" is a job. "Fill in the add-task form" is not.)
2. Performs the feature's main tasks in the running app with browser automation and measures each one by counting clicks, keystrokes, screens visited, decisions the user must make, and waits. Records the task as a short video.
3. Lists the mental work the feature leaves to the user: calculations they do in their head, things they must remember, information they copy from elsewhere, judgments the app could help with.
4. Lists every kind of thing a user can create in this feature, and for each one, checks which fields can be edited after creation, how many steps an edit takes, and whether reorder, duplicate, bulk edit and undo exist.
5. Lists every point of friction: unnecessary steps, confirmations that could be undo, questions the app could answer itself, context switches, repeated input, dead ends, and places where the mechanic fights the new futuristic design.
6. Runs a surface audit. Every click, button and action in the feature is recorded along with what it opens (page, full window, modal, popover, inline). The agent flags each one where the container is heavier than the action needs, or where it pulls the user out of their context.
7. Lists what data the feature produces and uses, and where it relies on information that lives in another feature.

Merge the results into `docs/upgrade/FRICTION.md` (with a table of every core task and its current step counts).
At the same time, spawn 2–3 expectations agents. Each researches the best current apps in this app's category (use web access if available, otherwise your own knowledge) from a different angle: core features, smart/automatic behaviors, and everyday convenience. Together they write `docs/upgrade/EXPECTATIONS.md` from the point of view of a 2026 user, covering:

* What that user would expect from an app like this: features, behaviors, conveniences and integrations they'd consider standard today
* For each expectation, whether this app meets it fully, partly or not at all, and what's missing
* What would take the app beyond standard, to genuinely impressive
* Expectations that don't fit this app's purpose, marked as out of scope with a reason

Then spawn one systems agent that reads all the step 1 results and writes `docs/upgrade/CONNECTIONS.md`. It covers:

* A map of how data could flow between features
* Every place the user currently carries information between features by hand
* Missing connections that would make the app feel like one system
* The main end-to-end journeys a user goes through, and where each one breaks across features today

STEP 2: REIMAGINE EACH FEATURE
For each feature, spawn a designer agent that proposes 3 genuinely different ways the feature could work, all serving the same job. Use one proposal per level:

* Easier: the current mechanism, streamlined
* Smarter: the feature does more of the thinking
* Reinvented: a fundamentally better way to reach the same outcome

The smarter and reinvented proposals must each change how the feature works, not just its steps.
Separately, every feature gets a list of small fixes from the step 1 findings. That covers working fixes (smarter defaults, auto-calculation, remembered values, better input handling, edge cases) and presentation fixes (lighter containers, inline actions, fewer interruptions). These are applied whichever proposal wins.
Each proposal states:

* How it works, step by step, including what the app does automatically
* Step counts and mental work for the same core tasks, compared with the current version
* Which gaps from EXPECTATIONS.md it closes
* How it connects to other features (using CONNECTIONS.md)
* How it uses the new design language and motion (DIRECTION.md), so the mechanic and the look feel like one thing
* How the user stays in control of anything automatic
* Which capabilities it keeps, and how anything removed is still possible
* Any data model change and how it handles migration

Then a judge agent picks the best proposal for each feature, or a deliberate combination of proposals. It hasn't seen the designers' reasoning. It picks based on:

1. Does it serve the job better? Is the outcome better, not just faster? Does it meet what a 2026 user expects (EXPECTATIONS.md)?
2. Does it cut wasted effort (steps, time and mental work)? Are any added steps there because they make it clearer, more interactive, more useful or safer?
3. Is it obvious to a new user and fast for a returning one?
4. Is any smart behavior reliable, predictable and controllable?
5. Does it connect the feature to the rest of the app?
6. Does it fit the app's identity and design language?

The judge should prefer the highest level that passes all six. It may only pick "easier" when it explains why "smarter" or "reinvented" would be worse for that feature.
Then run a system pass across all winners. A systems agent checks that the reworked features connect as one app, share interaction patterns, and that the main end-to-end journeys from CONNECTIONS.md now flow without manual hand-offs. It adjusts the winners where they conflict.
Record everything in `docs/upgrade/REWORK_PLAN.md`, including the chosen level per feature, the connections, the rejected ideas and why they lost.
STEP 3: BUILD
Build in waves, with file ownership enforced and an integration step after each wave, the same as before. Shared data model changes, the connection layer and shared interaction patterns come first, from a single owner. Feature waves follow.
Finish each reworked feature completely, styled in the futuristic language, with polished empty, loading, error and success states. If a new mechanic needs onboarding (a new gesture, a smart behavior, a hidden shortcut), add a light, skippable hint, not a tutorial wall.
STEP 4: VERIFY
Spawn verification agents in parallel:

* Task timer. Re-runs every core task from FRICTION.md in the new app and records the new step counts, time taken and mental work. Wasted effort must go down meaningfully. A task may take more steps only where REWORK_PLAN.md states the value those steps add (clarity, interactivity, safety, learning), and the timer confirms they feel worth it rather than slow.
* 2026 user test. Uses the app as a demanding everyday user of current top apps in this category, with EXPECTATIONS.md in hand. It reports anything that feels outdated, missing or "why can't it just…", and confirms each in-scope expectation is met.
* Surface check. Re-runs the surface audit on the new app. No small action opens a full window or page, users stay in context, and every popover, panel and sheet has proper focus handling, Escape and click-outside dismissal.
* Smart-behavior check. Tests every inference, suggestion and automation with normal, edge-case and messy data. It confirms each one is correct, explained, overridable and undoable, and flags anything that guessed wrong or surprised the user.
* Journey check. Runs every end-to-end journey from CONNECTIONS.md and confirms data flows between features without the user re-entering it. It also confirms that changing or deleting something in one feature updates connected features correctly and never silently loses data.
* Edit check. For every kind of user-created thing, creates one, then edits every field marked editable in REWORK_PLAN.md, reorders it, duplicates it (where relevant), deletes it and undoes the delete. It confirms edits persist after a reload. It also flags any locked field where locking seems wrong, and any editable field that should have been locked.
* Capability check. For every capability the old version had, shows how to do it in the new version. Anything that can't be done is a bug.
* New-user test. Sees only the running app, no docs, and tries to complete each feature's job. It reports where it got confused, including by any smart behavior.
* Returning-user test. Is given the old flow's steps, then uses the new app. It reports anything that feels like a loss rather than an upgrade.
* Regression and data. Build and tests pass, old saved data loads, and every feature works in both themes and at three widths.
* Motion and design check. Confirms the new mechanics use the motion system and still look like the futuristic pass.
* Identity judge. Is it still unmistakably the same app?

Fix what they find and repeat.
DEFINITION OF DONE

* Every feature has been reconsidered at all three levels. Each one reached "smarter" or "reinvented", or REWORK_PLAN.md explains why "easier" was the right call for it.
* Every in-scope expectation in EXPECTATIONS.md is fully met, or REWORK_PLAN.md explains why not. The 2026 user test finds nothing that feels outdated.
* Every flagged item from the surface audit is fixed: each action uses the lightest container that fits it.
* Common tasks waste meaningfully less time and mental work than before, with measured numbers. Any added steps have a recorded reason and add real value.
* Each feature was judged against the "What modern actually means" list, and REWORK_PLAN.md records which qualities it most needed and how they were met.
* The main end-to-end journeys flow across features with no manual re-entry of data.
* Every smart or automatic behavior is correct in testing, visible, explained, overridable and undoable.
* Everything a user would reasonably expect to change is editable in place after creation, edits persist, and edits and deletes can be undone. Every locked item has a recorded reason.
* No capability lost, no regressions, and old data still loads.
* REPORT.md gains a "Feature rework" section. Per feature, it covers the job, the chosen level, how the old mechanism worked vs how the new one works, step counts and mental work before/after, its connections, recordings of the new flows, and anything deferred.
