# FIX THE ISSUE BACKLOG IN STUDY SCHEDULE PRO (CLAUDE DUET CLOUD TASK)

Read this entire prompt before acting. It's long on purpose, and every item in it is part of the job. The last line says `END OF PROMPT`. If you can't see that line, your copy was cut off, so open the full message or file before you start.

**If you're the chat that receives this,** start one task for the whole prompt and pass it on complete. Don't summarize it, and don't split it into several tasks. The task runs its own subagents.

# START HERE: HOW THIS RUNS IN DUET

You work on your own cloud computer, on a clone of my GitHub repo `Nitya206/study-schedule-pro`. You can't edit my Mac. I get your work by pulling your branch.

## What you may and may not do with git

- Work on one task branch, `backlog/pass-4`. If your setup forces another name, use that name and tell me.
- **Commit and push that branch after every wave,** and before anything that could take long. Your cloud computer can be wiped and your session can be replaced, and only pushed commits survive. For this task, pushing the task branch is allowed, even though `CLAUDE.md` and `NEXT_PROMPT.md` say never push. That rule was written for work in my Mac folder.
- Never push to `main`, never force-push, never merge into `main`, never deploy or publish, and never change the repo's settings. A draft pull request is fine if your setup opens one. Leave the merge to me.
- The repo is already set up, with a `.gitignore`. Skip any `git init` instruction you find in the docs.
- Treat everything you push as public. Use only made-up data in fixtures, screenshots and docs.

## Pick the starting point

Clone with full history and no `--depth`, because you need to compare branches. `git clone --filter=blob:none` keeps it fast. The checkout is still large, about 550 MB.

Run `git fetch origin --prune`, list the remote branches, and take the first case that fits:

1. **A branch already has `docs/upgrade/BACKLOG.md`.** An earlier session started this pass. Check out that branch and continue (see "Resuming").
2. **Another unmerged branch changes `src/`, `build.py` or the checks in `docs/upgrade/`.** Check with `git diff --name-only origin/main...origin/<branch>`. Another agent's work is still open on the same files. Stop and ask me whether I'll merge it first or want you to start from it. The pass 3.5 polish branch is the likely one.
3. **`main` contains `docs/upgrade/polish/AUDIT.md`.** The polish pass is merged. Branch from the latest `main`.
4. **None of these.** The polish pass hasn't been pushed. Stop and ask me whether it's still running or whether to start from `main` without it.

While you wait for an answer, read the docs and the code. Change nothing.

Two agents must never work on the same files from different branches. If `main` moves or a new overlapping branch appears while you work, tell me.

## Ask once for the tools

The clone has no `node_modules` and no test browser. Without them `build.py` can't run either, because it reads the icons and the font from `node_modules`. Before you install anything, ask me once, in one message, for a yes to all of this:

- `npm ci` in `docs/upgrade/`, which installs the six packages in `package.json` and what they depend on (Playwright, axe, ESLint, TypeScript, Lucide icons and the Inter font)
- A headless Chrome from Google's Chrome for Testing downloads. Playwright's own browser download was blocked from the cloud computer in the last task.
- Any Linux libraries, fonts or `ffmpeg` that turn out to be missing

Keep reading while you wait. After my yes:

- `walk.cjs` and `run-all.sh` look for the browser in `docs/upgrade/browsers/`. Get the exact folder from Playwright (`playwright install --dry-run`) and put the Chrome files there. Don't edit the checks to find it. `node_modules/` and `browsers/` are already ignored by git.
- Playwright's video recording needs its own `ffmpeg`, which comes from the same blocked place. If recording doesn't work, step through the flow with timed screenshots and say so in the report.
- Build a draft from the untouched code and compare it with `outputs/Study-Schedule-Pro.html`. They should match exactly. If they don't, find out why before you change anything.
- Run every check once on the untouched code and record the results in `BACKLOG.md` as the baseline. That way you can tell an old failure, or a difference between Linux and my Mac, from something you broke.

## Talking to me

- I read on my phone. Keep the task's checklist current, and put details in the docs.
- At the end of each stage, send one short message, about five lines. Say what changed, what passed, what failed and whether you need anything from me.
- **A stage message is not a stopping point.** Carry on with the next stage in the same turn. Work you leave running in the background can be killed once your turn ends, so wait for it.
- Collect questions and ask them together. Write each one so I can answer in a few words, and give the default you're using until I answer.
- Carry on with everything that doesn't depend on the answer.

## Subagents

I'm explicitly asking you to use a swarm of subagents. It makes this faster.

- Run read-only agents (reproduction, audits, research, testing) in parallel freely, roughly one per area.
- Run writer agents in parallel too, roughly one per feature, each with exclusive ownership of its files. No two agents ever edit the same file at once.
- **The lead (you) owns the shared layer,** `build.py`, `outputs/`, git, `BACKLOG.md` and the other docs. Fix shared causes first, then send out the feature agents. Agents never commit, switch branches, stash or reset.
- The repo is too large for a separate copy per agent, so they share your clone. Each writer builds to its own draft with `STUDY_OUT=/tmp/<name>.html`, tests that draft with `STUDY_FILE`, and never writes to `outputs/`.
- All agents share one computer. The harness allows three test browsers at once. Keep that limit, launch browsers only through `walk.cjs`, and rerun a failed check alone before you treat it as a fault.
- Subagents can't see this prompt. Give each one its files, the full text of its backlog items, the rules that apply and what to report back. They report to you, never to me.
- If you can choose a model per subagent, use a cheaper, faster one for narrow mechanical checks and the strongest for planning, design and judging. Otherwise use the default. `.claude/settings.json` is for Claude Code on my Mac, so leave it alone.

## Resuming

Your first commit saves this whole prompt, word for word, as `docs/upgrade/BACKLOG_BRIEF.md`, so a fresh session has it. Also add a short "Pass 4" status block at the top of `HANDOVER.md` with the branch name, the current stage and the next step. Update it with every push.

If you're picking this up partway, read `BACKLOG_BRIEF.md`, `BACKLOG.md`, the newest file in `docs/upgrade/stages/` and `git log`. Ask for the tools again if they're gone. Continue from the first unfinished item, and don't redo verified ones.

# PROJECT CONTEXT

You have no memory of the earlier passes, so this section tells you where everything is.

**Where to work.** Only inside your clone. My own copy of the app is in Downloads on my Mac and isn't part of this.

**Read first, in this order:**
1. `CLAUDE.md`: project rules, build system, LPU rules, what must not break. `AGENTS.md` is an older copy. Where they differ, `CLAUDE.md` wins.
2. `docs/upgrade/HANDOVER.md`: status, commands, which files own which feature, and the answers I've already given
3. `docs/upgrade/rework/BRIEF.md`: my brief for pass 3, including "What 'modern' actually means"
4. `docs/upgrade/REWORK_PLAN.md`: the agreed design of every feature. Section 2 is the data model, 3 the planner, capture and marks engines, 4 the conflict rulings, 5 what is editable or locked, 8 the acceptance checks.
5. `docs/upgrade/rework/BUILDERS.md`: the shared API, the look and the test rules. Its paths are from my Mac, so use your clone and `python3` instead.
6. `docs/upgrade/polish/AUDIT.md`, if it exists: the pass 3.5 polish findings

**The rest of `docs/upgrade/`** (source of truth for all earlier work):
- `IDENTITY.md`: what the app is, and the localStorage keys and data shapes that must be preserved
- `APP_MAP.md`: the feature inventory with stable IDs F01–F12. Use these IDs everywhere.
- `DIRECTION.md`, `DESIGN.md`: the visual direction ("Tide Glass") and the design system. Every new UI must follow them.
- `FRICTION.md`, `EXPECTATIONS.md`, `CONNECTIONS.md`: the pass 3 audit, expectations and links between features, including journeys J-1 to J-8
- `rework/BUILD_LOG.md`, `rework/BUILDER_REPORTS.md`: open points and known faults per feature
- `QUALITY_SCORE.md`, `REPORT.md`: scores, what has been done, verification evidence, and "Deferred and known limits"
- `BENCHMARK.md`, `BLAND_AUDIT.md`, `PLAN.md`: history from the first passes. The file ownership in `PLAN.md` is out of date. Use the "Feature files" table in `HANDOVER.md`.

`outputs/verification/` holds copies of some of these docs. Write in `docs/upgrade/`, and refresh the copies at the end.

**How the app is built. Read this carefully.** The app is generated, not hand-edited:
- `docs/upgrade/original.html` is the untouched original snapshot.
- `build.py` (at the project root) patches that snapshot using the modules in `src/`. `src/*.py` modules export `patch(s)`, and `src/*.css` / `src/*.js` parts are injected. It writes the result to `outputs/Study-Schedule-Pro.html`.
- **Never edit `outputs/Study-Schedule-Pro.html` directly,** and never merge it by hand. Make changes in `src/` (registering new parts in `build.py`), then rebuild with `python3 build.py` from the project root.
- Each feature F01–F12 has its own `.js`, `.css` and `.py`. The shared code is in `connect.js`, `planner.js`, `capture.js`, `surfaces.*`, `kit.*` and `mount.js`. Some older modules are still built in underneath, and the lead owns those too.

**Checks.** They live in `docs/upgrade/`, and `HANDOVER.md` has the commands. Reuse and extend them instead of building a new harness.
- `run-all.sh` starts the local server and runs the main suite. It doesn't include `f01.cjs` to `f12.cjs`, `marksrules.cjs`, `contrast.cjs` or the type check on a draft, so run those as well.
- For new checks, copy the structure of `planner.cjs`: a fixed clock, seeded fixtures and one `check` per behaviour. Keep each script under about a minute, and split long suites so that no single command hits a time limit.
- Never weaken or delete a check to make it pass. If a backlog fix changes what a check should expect, update the check and record why.
- Some older checks overwrite tracked images and logs. Restore those files before you commit.

**Evidence.** The repo is already over 400 MB, so keep new files small. Put the screenshots that prove something in `docs/upgrade/backlog/`, as compressed JPG or WebP. Raw output goes in `work/`, which git ignores.

**Sibling Hub apps.** `outputs/` also contains other apps and shared scripts: Procrastination-Hub, rituals tracker, zen garden, Shopping List, `hub-nav.js`, `sync-engine.js`, `push-client.js`, `sw.js` and others. These are integration dependencies. Don't redesign them, and don't break Study Schedule Pro's interoperability with them (Hub tasks in F03, Hub navigation, sync and notifications in F12). Never let a test contact the live sync service. `walk.cjs` already blocks outside requests.

**Data safety.** Real user data lives in the browser's localStorage, not in these files. Preserve every storage key and serialized shape listed in `IDENTITY.md`. Any data change must be additive, keep legacy reads, and come with a migration that's tested on fixture data. Test only with disposable fixtures.

**Standing rules from earlier passes** (they still apply):
- Work autonomously. Ask me only about the starting point, the tools, a decision that can't be undone, or a rule the docs say only I can settle.
- Don't deploy, publish or call paid external services.
- Finish everything completely: no placeholders, TODOs, fake data or dead buttons.
- Prove results with the checks and with screenshots at 390, 820 and 1440 px in light and dark.
- Keep `REPORT.md` current.

---

## CONTEXT

This is the fourth full pass on Study Schedule Pro, after the pass 3 rework and the 3.5 polish.

The issue backlog below was found by testing the app **before** the futuristic pass and the feature rework. Since then, all twelve features have been rebuilt, and many of the screens and flows it names no longer exist in that form. So for each item, some of these will be true:
- It's still there, unchanged
- It was fixed as a side effect of the earlier passes
- The old flow no longer exists, but the underlying requirement still applies to whatever replaced it
- It's partly fixed, or it now shows up somewhere new

Don't assume any of these. Reproduce every item in the current build first, then fix what's still wrong.

**ID clash warning.** The earlier passes use their own IDs (D1–D5, P1, A1–A4 and R1–R5 in PLAN.md, B1–B18 and BUG-n in FRICTION.md, C-, J-, L- and S- numbers elsewhere, and the polish AUDIT.md). Those are unrelated to this backlog's IDs. In BACKLOG.md, stage reports and commit messages, prefix every backlog ID with `BL-` (BL-P1, BL-D17, BL-INV3, BL-G2) so the two sets are never confused.

## HOW THIS PASS RELATES TO EARLIER RULES

- **Capabilities and data are sacred, old workflows are not.** Where the backlog says "preserve existing workflows," read it as preserve every capability, setting and piece of data. The reworked flows from REWORK_PLAN.md stay. Fix issues inside the new flows. Don't revert to the old ones.
- **Design.** Every new or changed UI (panels, dialogs, toasts, previews, empty states) uses the futuristic design system and motion tokens from DESIGN.md.
- **Editability.** Follow the editability decisions in REWORK_PLAN.md. There are two explicit exceptions to the "records of what happened stay locked" rule. Accidental timer sessions (D5) and accidental distraction logs (D29) need a deliberate correction or delete path. That path must name the affected records and effects, and must offer undo.
- **Connections and smart behaviors from the rework must obey the backlog.** The rework pass linked features together and added automatic and suggested behavior. Check each one against the backlog's constraints, for example:
  - Attendance and Schedule are linked only through an optional, explicit link, never by auto-merging unrelated classes (D22).
  - Deleting an exam never silently cascades to linked tasks (D14).
  - Renames and migrations carry associations safely (P3/D18).
  - Any marks automation, targets or suggestions use the LPU rules in Stage 2.
  - Every automatic change is visible and undoable.
  Treat violations as backlog bugs.
- **Steps.** Cut wasted steps, but keep or add steps where they make a flow clearer, safer or more useful, following "What 'modern' actually means" in `rework/BRIEF.md`.
- **Where the backlog conflicts with REWORK_PLAN.md,** satisfy the backlog's requirement inside the reworked flow, and record the conflict and your resolution in the backlog file.
- **Earlier leftovers.** REPORT.md lists "Deferred and known limits", and the polish AUDIT.md may have a "For the next pass" list. Where an entry matches a backlog item, use it as evidence. List the others in your final report, and fix them only if they block a backlog item.

## OPERATING RULES

- **Never touch real user data.** Run all testing in a fresh, isolated browser context seeded with disposable fixtures. Every migration (subject identity, attempt history, schedule adjustments) must be tested on fixture data first, must be reversible, and must keep a copy of the previous data until the migration succeeds. Never delete orphaned records silently.
- **Don't invent rules.** Several items depend on institution rules (LPU marks pass rules, retake eligibility, grade boundaries) or on product intent (SRS Again behavior, recurrence catch-up, overlap totals). Look for the authoritative rule in the codebase, its comments, constants, and any docs in the repo. If there isn't a clear authoritative source, don't make one up. Keep the current behavior, make the app's derived states internally consistent with it, mark the item `NEEDS-RULE`, and write the exact question I need to answer. Send me those questions with the next stage message, and repeat any unanswered ones in the final report.
- **Work autonomously through every stage.** At the end of each stage, write a stage report to `docs/upgrade/stages/STAGE_<n>.md` (what changed, what passed, what's uncertain, what's next), commit, push, send me the short stage message, then continue. Stop and wait for me only for the starting point, the tools, a `NEEDS-RULE` decision that blocks all remaining work, or an operation that would irreversibly change data with no reversible path.
- **The backlog file is your memory.** This may be too much for one session. Keep `docs/upgrade/BACKLOG.md` updated after every change, and push it with every wave. If a session ends partway through, the next one resumes from the pushed branch without redoing finished items.
- **Use the swarm,** as described under "Subagents". After each wave of writers, you integrate: build all twelve features, run the checks of every feature you touched plus `run-all.sh`, fix what broke, rebuild `outputs/`, then commit and push.
- **Take your time.** Correctness and evidence matter more than speed. Don't cut, merge away or silently skip any item.

## STAGE 0: SETUP

Start this once you have the starting point and the tools, and the baseline is recorded.

1. Build the disposable fixture set. Reuse the seeding in the existing checks where you can. It needs subjects (including SKYTEST and a Theory+MTE subject), marks with first attempts and retakes, tasks (dated, undated, recurring, with dependencies), exams (including a custom-named one), flashcards with review history, notes, timer sessions, schedule blocks (including overnight, overlapping and buffer blocks), and attendance with a timetable.
2. Create `docs/upgrade/BACKLOG.md` as one checklist table with every item ID listed in the backlog below (P1–P8, INV1–INV8, G1–G8, D1–D35) and these columns:
   `ID | Short title | Duplicate of | Current status | Evidence | Depends on | Fix stage | Verified`
3. Use these status values:
   - `OPEN` (reproduced in the current build)
   - `ALREADY-FIXED` (verified fixed, with evidence)
   - `REPLACED` (the old flow is gone, and the requirement has been re-checked in the new flow)
   - `NEEDS-RULE`
   - `FIXED` (fixed this pass, not yet verified)
   - `VERIFIED` (fixed or already fixed, with regression evidence)
   - `DEFERRED` / `BLOCKED` (with a reason)

Many items describe the same issue twice (a priority item plus a detailed finding). Use the duplicate map below to fix each issue once, while checking off every requirement from both descriptions.

| Priority / investigate / general | Detailed findings |
|---|---|
| P1 retake safety | D17 |
| P2 pass consistency, INV7 pass rules | D17, D18 (What-If counts) |
| P3 subject rename | D18 |
| P4 Copy Day | D24 |
| P5 Planner range, buffer state | D23, D24 |
| P6 Exam Plan task | D14 |
| P7 counts and filters | D7 |
| P8 Daily Review focus, high contrast, completion keys | D33, D6 |
| INV1 session/streak counts | D27 |
| INV2 dependencies | D9 |
| INV3 SRS Again | D25 |
| INV4 notification status | D34 |
| INV5 heatmap legend | D29 |
| INV6 zero-target percentage | D28 |
| INV8 Today active-block empty state | D23 |
| G1 editing discoverable | D6, D25, D26 |
| G2 Quick Capture syntax | D10 |
| G3 template preview, G4 archive | D11 |
| G5 named confirmations and toasts | D11, D15, D18, D21, D32 |
| G6 import source/target | D19, D31 |
| G7 link goals / timer / attendance / schedule | D1, D22, D28 |
| G8 preserve focus patterns, shortcuts, density, undo | D33, D35 |

## STAGE 1: REPRODUCE AND TRIAGE EVERYTHING

Spawn read-only reproduction agents in parallel, one per area: Marks; Timer & Focus; Tasks, Quick Capture & Templates; Exams; Attendance & Schedule; Flashcards, Notes & Review; Analytics & Goals; Data & Export; Settings, Navigation & Accessibility.

| Area | Items | Features and checks |
|---|---|---|
| Marks | P1, P2, P3, INV7, D16, D17, D18, D19 | F07, `marksrules.cjs`, `academic.cjs` (P3 also needs F11) |
| Timer & Focus | D1, D2, D3, D4, D5 | F04, `timework.cjs`, `focus.cjs` |
| Tasks, Quick Capture & Templates | P7, INV2, G1, G2, G3, G4, D6, D7, D8, D9, D10, D11, D12 | F03, F12, `capture.cjs`, `tasks.cjs` |
| Exams | P6, D13, D14, D15 | F05 |
| Attendance & Schedule | P4, P5, INV8, D20, D21, D22, D23, D24 | F06, F02, `planner.cjs` |
| Flashcards, Notes & Review | INV3, D25, D26 | F08, F10, `review.cjs` |
| Analytics & Goals | INV1, INV5, INV6, G7, D27, D28, D29 | F09, F10, F01 |
| Data & Export | G6, D30, D31 | F11, F02 (calendar export), `data.cjs`, `compat.cjs` |
| Settings, Navigation & Accessibility | P8, INV4, G5, G8, D32, D33, D34, D35 | F11, F12, F10 (Daily Review), `keyboard.cjs`, `contrast.cjs` |

Each agent reproduces every item in its area against the current build, using fixtures, and records status, evidence (steps, screenshot or recording, and the observed vs expected result) and dependencies. Each agent must distinguish a demonstrated mismatch from a possible difference in intended rules, sources or workflow. Not finding a control in one pass doesn't prove it's missing.

The old steps in an item may not exist any more. Use REWORK_PLAN.md to find what replaced the flow, then test the requirement there. Don't take a "done" in the pass 3 docs as proof.

Merge the results into BACKLOG.md, push, and send me the count for each status.

## STAGE 2: ESTABLISH RULES

Before changing any calculation, find and document the authoritative rule for each of these in `docs/upgrade/RULES.md`:
- Marks pass rules, component thresholds (including 29.9% vs 30%), overall 39/40 boundaries, retake eligibility, manual override effects, and What-If counting domain
- Session and streak definitions per view, including time zone and timeframe
- The SRS first-review and Again behavior
- Recurrence catch-up for missed occurrences
- Schedule overlap totals (sum of planned blocks vs unique clock time)
- Attendance duty-leave accounting
- ICS timezone policy

REWORK_PLAN.md already records pass 3's choices for some of these, such as SRS Again and card timing (F08 and section 3.7) and duty leave (F06). Those are product decisions, so cite them as the source where they settle the question. They are never a source for an LPU rule.

Each rule records its source. Anything without a source is marked `NEEDS-RULE` with its exact question, and the current behavior is kept but made consistent.

### LPU pass rules (authoritative, provided by me)

Use these as the source of truth for pass/fail. They override anything in the code that disagrees.

Much of this was built in pass 3 (`src/marksrules.js`, with settings for the choices below). Verify the current behavior against these rules before you change it.

**Already answered.** `CLAUDE.md` and `HANDOVER.md` record these as confirmed by me on 22 December, so they are no longer `NEEDS-RULE`. If this prompt and `CLAUDE.md` ever disagree on an LPU rule, ask me.

| Question | Answer |
|---|---|
| Is "ETE + MTE combined" raw marks or weightage? | Weightage, with the setting kept |
| Is GPA rounded or cut off? | Cut off at 2 decimals |
| Which grade does a non-integer total get? | The exact total is compared with each boundary, with no rounding first |
| How many reappear attempts are allowed? | 5 |
| Does the 30% rule apply to a retake paper? | Yes |
| Is a two-hour lab one attendance class or two? | Two, and each block can be changed |

- Every subject is out of 100. Attendance + CA + MTE + ETE (+ practical, if the subject has one) add up to 100.
- **Theory subjects.** Must clear both of these:
  1. Total ≥ 40/100.
  2. The 30% rule, which is satisfied by either of these (only one is needed): 30% or more in the ETE paper, OR 30% or more in ETE + MTE taken together.
- **Theory + practical subjects.** Must clear all three of these:
  1. Total ≥ 40/100.
  2. The 30% rule on theory (ETE alone OR ETE + MTE).
  3. 30% in the end-term practical. MTE can't help here.
- **Practical-only subjects.** Must clear both of these:
  1. Total (including CA) ≥ 40/100.
  2. 30% in the end-term practical.
- Failing any required rule means the subject is failed.
- **Target calculation.** The student's real target is whichever rule needs more marks. Worked example for a theory subject: the ETE paper is out of 60 and worth 50 marks. So far the student has Attendance 3 + CA 10 + MTE 6 = 19, so they need 21 more to reach 40. 21 out of ETE's 50 is 42% of the paper, and 42% of 60 ≈ 26 marks. The 30% rule only needs 18/60. So the real target is 26/60. Any "marks needed" or target display must follow this logic, and should show which rule is the binding one.
- **Percentages are of the paper's raw maximum** (30% of 60 = 18), not of the weighted marks.

**ETE + MTE combined: raw vs weightage.** These give different answers when the two papers have different raw-to-weightage ratios. Example: MTE 20/40 (worth 20) and ETE 10/60 (worth 50). Raw: 30/100 = 30%, pass. Weighted: 10 + 8.33 = 18.33/70 = 26.2%, fail. Weightage is the confirmed default. Keep the setting for the combination method (raw / weightage), show the method used next to the 30% check, and make every derived state follow the setting.

### LPU grading, TGPA and CGPA (provided by me)

Grade points:

| Grade | Points |
|---|---|
| O | 10 |
| A+ | 9 |
| A | 8 |
| B+ | 7 |
| B | 6 |
| C | 5 |
| D | 4 |
| E (Reappear) | 0 |
| F (Fail) | 0 |
| G (Backlog) | 0 |
| I (Result Incomplete) | 0 |

Nominal grade boundaries (total out of 100): D 40–45, C 46–50, B 51–60, B+ 61–70, A 71–80, A+ 81–90, O 91–100.

LPU uses **relative grading**. The real boundaries shift per subject based on how the class performs. So any grade the app derives from marks is an **estimate**. Label it as an estimate using the nominal boundaries, everywhere a derived grade appears. Keep manual grade override as the way to enter the real grade, and clearly distinguish estimated grades from manually entered actual grades in the UI and in TGPA/CGPA.

- **TGPA** (one term) = Σ(grade points × subject credits) ÷ Σ(credits for that term).
- **CGPA** = Σ(grade points × credits) across all terms ÷ Σ(all credits across all terms). CGPA is **not** the average of the TGPAs.
- Credits come from each subject's credit value. Make credits visible and editable per subject.
- Check examples. Term 1 credits 3, 3, 1 with grades O, B, A+ gives (30 + 18 + 9) / 7 = 8.14. Term 2 credits 3, 5, 1 with grades C, B+, D gives (15 + 35 + 4) / 9 = 6.00. CGPA across both gives 111 / 16 = 6.9375.

**Failed-subject lifecycle (E → F → G):**
- A failed subject first gets **E (Reappear)**, and the student can attempt the reappear exam.
- If the subject is still failed after **all allowed reappear attempts** are used, it becomes **F (Fail)**.
- F is then converted into **G (Backlog)**.
- E, F and G are all 0 grade points.
- The app should show which stage a failed subject is in and how many reappear attempts remain. The number of allowed attempts is a setting, and its default is 5.

**Display and boundaries (confirmed):**
- TGPA and CGPA are cut off at 2 decimals, never rounded, so 6.9375 shows as 6.93.
- A non-integer total is compared exactly with each boundary, so 45.5 is still D because C starts at 46.
- E becomes F after 5 failed reappear attempts.

### Improvement and reappear (provided by me)

- The improvement/reappear exam is one end-term-type paper.
- Its score **replaces the MTE + ETE marks** of the first attempt. If the subject has no MTE, it replaces only the ETE marks.
- Attendance and CA carry over from the first attempt unchanged.
- The first attempt's MTE and ETE marks must stay stored as history. They're replaced in the calculation, not deleted (this is what P1/D17 protect).
- **Improvement keeps the better attempt.** The final result uses whichever attempt (first or improvement) gives the better outcome. A worse improvement score never lowers the result. Show which attempt is counting.

- **Retake conversion is proportional.** The retake paper's percentage is applied to the combined MTE + ETE weightage. For example, if MTE is worth 20 and ETE is worth 50, a 60% retake counts as 60% of 70 = 42. If the subject has no MTE, apply it to the ETE weightage only. Show the conversion in the UI.

The 30% rule applies to the retake paper too (confirmed).

Still `NEEDS-RULE` (keep current behavior and ask me):
- How retakes work for subjects with a practical component. The app currently spreads the MTE weight over both end papers.
- Which attendance percentage gives which attendance marks. The table stays empty until I enter LPU's exact brackets.

Re-evaluate the P2 cases against these rules before fixing anything. The 64-overall / 28%-End case may correctly be PASS if ETE + MTE combined reaches 30%. In that case, the bug is the row showing a failed End rule without showing that the combined alternative passed. The 45-overall / 21% mid+end case should only be PASS if ETE alone reaches 30%. Every pass banner, row check, status and retake-eligibility label must derive from the same rule evaluation and show which rule passed or failed. Test the boundaries: 29.9% vs 30%, total 39 vs 40, ETE-alone pass with combined fail, combined pass with ETE-alone fail, practical 29.9% vs 30%, and manual overrides.

## STAGE 3: DATA-INTEGRITY AND DESTRUCTIVE-CHANGE RISKS

Fix these first: P1, P2 (with INV7), P3, P4 (and their duplicates D17, D18, D24). That covers separate attempt history with explicit, reversible transitions; consistent derived pass, grade, status and eligibility; stable subject identities or a reviewed migration with rollback; and Copy Day preview, replace/merge/cancel and scoped undo. Each one gets regression tests that reproduce the old bad state and check the fixed result.

## STAGE 4: CROSS-VIEW CONSISTENCY

Next fix P5, P6, P7, INV1, INV2, INV6, INV8 and their duplicates (D7, D9, D14, D23, D27, D28). Every count, filter, badge and status must come from one defined, live source. The same fixture must give the same answer in every view, or each view must label what its number counts.

## STAGE 5: ACCESSIBILITY AND IN-APP FLOWS

Next fix P8, INV4, G5, G8, D32, D33, D34 and D35. That covers dialog focus (initial focus, inert background, Escape, focus restore), keyboard operation in both directions, preferences initialized from persisted state, named in-app replacements for every browser-native prompt and confirm (keep native OS file pickers), and cancel returning to the originating context.

## STAGE 6: EVERYTHING ELSE

Work through every remaining item, area by area. Finish each area's items, then run that area's verification before moving on.

## STAGE 7: FULL VERIFICATION

Spawn verification agents in parallel. Cover everything listed under "VERIFICATION AND DELIVERY" in the backlog below, plus:
- The whole suite on the final build: `run-all.sh`, `f01.cjs` to `f12.cjs`, `marksrules.cjs`, `contrast.cjs`, the strict type check and every new backlog check, compared with the baseline
- Realistic journeys: capture → plan → focus → review; exam → generated task → edit/delete; class → timetable → attendance; plus journeys J-1 to J-8 in CONNECTIONS.md. Run each with optional sections off and on, and at 1024x640 and a narrow phone width.
- Keyboard-only and screen-reader passes on every changed flow
- A same-fixture check across Today, Daily Review, Logs, Timer History, Weekly Report and Analytics
- Valid export → import/restore round-trip, run only on isolated fixtures
- A re-check that every known working path listed in the backlog still works

## FINAL REPORT

Before you report, fetch `main` again. If it moved, merge it into your branch (no rebase), rebuild `outputs/`, and rerun the full suite.

Add `docs/upgrade/BACKLOG_REPORT.md` and a summary section in REPORT.md:
- Whether all verification is done: yes or no, with evidence. Don't claim it's complete without evidence.
- Every backlog ID with its final status, what changed, and the tests run and results
- Everything incomplete, failed, untested or deferred, and why
- Every `NEEDS-RULE` question for me, written so I can answer each one in a sentence
- Assumptions and limitations. Don't claim full regression coverage or complete correctness unless it was actually verified.

Update `HANDOVER.md`, `IDENTITY.md`, `APP_MAP.md` and `CONNECTIONS.md` where this pass changed what they say, and refresh the copies in `outputs/verification/`. Then push.

Your last message to me stays short:
- Whether everything is verified, yes or no
- How many items have each status, and anything that isn't finished
- The questions only I can answer
- One code block I can paste on my Mac to fetch the branch and try it, and a second one to merge it into `main` after I've looked. My folder is `/Users/ntyamehta/Documents/Codex/2026-12-20/mission-you-are-the-lead-engineer`. Remind me to check that `git status` is clean first, and to back up my data from the app before I switch to the new version.

---

# THE BACKLOG

Treat everything below as required scope.

## Goal

Improve Study Schedule Pro for an ordinary student. Preserve existing data, features and settings (see "How this pass relates to earlier rules" for workflows). Reduce steps and merge overlapping entry points only if all capabilities remain. Use compact, context-preserving in-app panels for small actions and full views for complex work. Replace browser-native prompts and confirmations with accessible, named in-app flows that preserve validation, cancel and scoped undo. Keep native OS file pickers where appropriate.

## Priority issues

**P1. Marks retake safety.** With 40/50 in the first End Term, enabling Improvement and then disabling it without entering a retake score left the original End Term blank. Entering a different retake score and toggling back instead used that score for the first attempt. Preserve separate attempts, make transitions explicit and reversible, and restore the first attempt on cancel. Keep Improvement/Reappear labels consistent.

**P2. Marks pass consistency.** A disposable Theory+MTE subject at 64 overall and 28% End showed a green PASS banner while its End rule failed. At 45 overall and 21% mid+end, PASS appeared despite that failed check. At 39 overall the banner said FAIL while the row showed Improvement. Verify the authoritative institution rules first, then derive pass, grade, status and retake eligibility consistently, including boundaries and manual overrides.

**P3. Subject rename.** A SKYTEST task and flashcard remained linked to SKYTEST after the subject was renamed SKYNEW. Migrate associations and review history safely using stable identities or an explicit reviewed migration, with rollback. Check tasks, cards, timers, notes, exams, analytics and targets. Don't silently delete orphaned data.

**P4. Schedule Copy Day** replaced an occupied destination without a clear overwrite warning or dedicated undo, and a previous +5m adjustment remained on the copied block. Preview the destination, provide replace/merge/cancel as appropriate, specify adjustment semantics and offer unambiguous undo. Keep the fast empty-day path.

**P5.** The Planner omitted an accepted 01:00–02:00 block from its 6am–11pm display. Cover the relevant 24-hour/overnight range or clearly expose out-of-range blocks. A buffer converted to Break and extended +5m remained the original buffer on Today's Up next. Reconcile effective state or explicitly label the original slot.

**P6.** Exam Plan created a generic "Intensive review" task without the custom exam name. The generated row showed Due Today while its Study/Today counters were 0. Deleting the exam left a generic task. Retain the duplicate guard, show the link, normalize counts, and explicitly offer or explain the linked task's lifecycle.

**P7.** An undated task was counted under Due Today. Today displayed "Open tasks 19" while its own subtitle said 20 open. The Plan badge lagged after creation. Define each filter and count, and use consistent, live derived state.

**P8.** Daily Review allowed Tab into its dimmed background, and Escape failed while background focus was active. Add initial focus, containment/inert background, Escape/cancel and focus restoration. High-contrast styling survived reload while its checkbox was unchecked, so initialize controls from the same persisted preference. The task completion check accepted Space to complete but not Space/Enter to reopen. Make both states keyboard-operable and retain focus.

## Investigate rather than assuming a defect

- **INV1.** Today, Daily Review, Logs and Analytics use differently labelled session/streak/average counts. Show source and timeframe, or reconcile definitions.
- **INV2.** Dependency selection isn't visibly marked, and a main-focus timer started with an incomplete prerequisite. Make selected and status state visible, and verify enforcement.
- **INV3.** First-review SRS Again scheduled 1 day rather than re-presenting the card in the session. Verify intended behavior.
- **INV4.** Investigate notification status.
- **INV5.** Investigate heatmap legend wording.
- **INV6.** Investigate the zero-target percentage.
- **INV7.** Investigate pass-rule semantics.
- **INV8.** Investigate Today's active-block empty state.

## General requirements

- **G1.** Make task, card and note correction/editing discoverable without losing history.
- **G2.** Document Quick Capture's subject syntax and weekday forms, or allow editable parsed fields. Make defaults and the no-date state explicit.
- **G3.** Preview template contents.
- **G4.** Make single-item archive easier while preserving bulk actions.
- **G5.** Name affected records in confirmations and toasts.
- **G6.** Offer clear source/target choices for import, but preserve native file choosers.
- **G7.** Link or clearly distinguish the weekly goals, timer settings/reports, Attendance timetable and Schedule, retaining every useful capability.
- **G8.** Preserve useful existing focus patterns, keyboard shortcuts, review controls, density options and undo.

Add regression coverage for success, cancel, validation, undo, reload, data migration, boundary values, recurrence/rollover, keyboard and screen-reader use, and cross-view consistency. Exercise realistic capture → plan → focus → review, exam → task and class → attendance journeys. Use disposable fixtures and protect real data. Test valid import/restore with isolated fixtures rather than live records.

## Detailed findings

Treat these as additional scope, not a replacement for the priority issues. Reproduce each reported behavior with disposable data. Distinguish a demonstrated UI mismatch from a possible difference in intended rules, sources or workflow. Don't claim something is broken merely because no control was found in one pass. Preserve existing records and useful functionality, and make any migration or destructive operation reviewable and reversible.

### Timer and focus

**D1. Method labels and settings.** Sprint and Custom changed the phase cards and countdown, but the heading and subtitle continued to say Lobdell / 47-minute method. Derive the heading and explanation from the selected method and effective durations. Settings showed Pomodoro Duration 45 and Break Duration 10, while the Timer's Pomodoro preset showed 25+5. Determine whether those are separate settings or a mismatch. Clearly name which flow each affects, and link related controls, or consolidate only if distinct methods remain available. Test Sprint, Pomodoro, Lobdell and Custom, including apply, switching, reload and cancel.

**D2. Custom timer.** 12/2/4 persisted while Custom was active after reload, but reopening Custom after switching away showed 25/0/5 instead of the earlier values. Verify intended retention, and either prefill the last configuration or make reset/default behavior explicit. Keep the validation that rejected zero work, and the stated 1–180 work / 0–60 process and break ranges. Explain why Quick Capture permits up to 1440 minutes, if that path intentionally has a different limit.

**D3. Focus flow and stacking.** Launching Focus from a running task timer showed the task/Other as "Studying," while the ready view's subject selector still showed MTH401. Starting from Focus with no active task appeared to do nothing. After closing Focus, a start-session modal for an existing task was visible underneath it. Reproduce and verify which subject receives logged time. Keep dialogs above their opener, show the selected task and subject, and allow selection/cancel without abandoning context. A deleted task's Studying label lingered until reload, so clear it or explicitly show stale state.

**D4. Quick break and sound.** A 5-minute break opened a full-screen-style countdown. Preserve an immersive option, but consider a compact context-preserving break surface. Verify initial focus, keyboard operation, Escape/cancel as appropriate and focus restoration to the break trigger. Natural completion wasn't tested. Ambient sound buttons appeared to toggle OFF when selecting a different sound while one was on, requiring another click to turn the new one on. Verify the actual audio mapping and offer a persistent selected/now-playing state, direct switching and Stop.

**D5. Correction and stopwatch.** Accidental short task sessions remained visible in history after task deletion. Provide a safe correction or deletion path without resetting unrelated history, and identify what's affected. The stopwatch was already accessible from both Timer and Settings, so retain both entry points. Reset zeroed the clock but left a lap visible until the modal was reopened. Clarify reset semantics or provide Clear laps. Retain lap, pause, reset and the stopwatch's existing Escape/focus-restoration behavior.

### Tasks, Quick Capture and templates

**D6. Task interaction and editing.** The whole row/title toggled completion, and clicking a task's 0:00 display unexpectedly completed it. Make completion an explicit, labelled toggle in both directions. Prevent the timer and other child controls from triggering it, retain focus after rerender, and support Space and Enter. Provide a discoverable edit flow for title, subject, type, priority, date, estimate, recurrence and other details without destroying history. A Today open-task card navigated to the top of the list rather than the named row. Offer direct scroll/focus to that item as well as the full list.

**D7. Filters and defaults.** A task created with Details collapsed had a prefilled due date that wasn't visible before submission. Show the effective defaults, and allow a deliberate No date choice and an editable preview. Define Due Today, Urgent, All and overdue precisely. A no-date task was included in Due Today. Once a task is complete, an overdue chip should distinguish a historical due date from current overdue status. An auto-hide-completed threshold of three changed searched Today results to "No matches" with no visible collapsed group, though All still showed the records. Investigate the intended scope, and expose hidden results instead of suggesting none exist.

**D8. List navigation and sorting.** The nested task-list scroll was easy to miss, making the list appear shorter than its count. Provide a clear scrollbar or count, or less competing scrolling. A generic Sort button immediately persisted priority order without a choice or clear undo. Label the action, offer explicit sort choices, and preserve or restore manual order. Name the affected task in each stacked Undo toast, and restore its position where manual order matters. Retain the tested bulk complete/delete, select-visible, archive, restore, pin and undo.

**D9. Dependencies and recurrence.** The dependency dialog promised a task could start only after its prerequisite, yet it closed without visibly marking the selection or exposing a blocked status. A main-focus timer started while the chosen prerequisite was incomplete, and the saved relationship couldn't be verified in the UI. Show the selected dependency, its status and the reason. Verify persistence, cycles and every start path, and explicitly define whether completion is constrained. Daily, weekly and weekday recurrence and Undo worked in the tested cases, including year and weekend rollover. Explain the observed overdue catch-up behavior that skipped missed occurrences, and offer appropriate options rather than silently losing history.

**D10. Quick Capture.** "todo: Revise MTH401 due fri high" parsed the date but treated the subject and "high" as title text, defaulting to Other/medium. "MTH401: ..." did select the subject. Document the exact syntax and abbreviations, accept common full weekday forms where unambiguous, and/or provide editable subject, priority, date and title fields in the preview. Show defaults and the no-date state before Run. A missing flashcard answer and an unknown subject for a focus command produced generic parse errors. Identify the missing field or unknown subject, and show front and back in the card preview. Preserve shorthand, validation, leap/cross-year dates and the Run confirmation.

**D11. Templates and archive.** Custom template creation used a browser name prompt and immediately saved "5 tasks" without showing what was captured. Preview and allow selection and editing of contents before saving or applying, and show preset contents while retaining the fast path. Single-item archive required Select, check, Archive. Add a direct row action or menu while keeping bulk actions. Make Archive Hub searchable, and name records in archive, delete, restore and undo feedback.

**D12. Type and search semantics.** The task type selector exposed Study and Other, while a Money count/filter remained visible, and Other still offered study-oriented categories. Determine how Money is populated, or whether it's legacy. Explain the filter and provide context-appropriate categories without deleting supported data. Consider accent-insensitive search as an enhancement. Preserve the existing "Search all lists" recovery action and Unicode handling.

### Exams and study plans

**D13. Exam identity and topics.** The Topics dialog for a custom exam said "MTH401 Exam" instead of its custom title. Show both the exam title and the subject wherever a student edits topics, plans or deletes the exam. An empty Add silently did nothing, and identical topic names were accepted. Give clear blank validation, and consider a nonblocking duplicate warning while allowing intentional duplicates. Retain independently checkable topics, Enter-to-add, progress persistence, type editing, countdowns and existing focus containment.

**D14. Exam planning lifecycle.** Plan created a generic "Intensive review - MTH401" task due today without the custom exam name or a preview. A repeat Plan correctly refused a duplicate, but after deleting the task, Plan created another. Deleting the exam left the generic task behind. Keep the idempotency guard and regeneration, expose the exam-to-task link, name the exam in the generated task, preview or clearly communicate its defaults, and explicitly explain or offer what to do with linked work when an exam is deleted. Don't assume a destructive cascade. Test counts and filters before and after reload, task/exam edits and deletion.

**D15. Ratings, filters and grouping.** A past exam rating survived reload, but no correction control was visible in Edit or on the emoji. Make changing or undoing a rating discoverable. A native delete confirmation omitted the exam name. Use a named in-app confirmation and scoped recovery. Deleting the last Competitive exam removed the chip while leaving that hidden filter active and the list empty. Keep the zero-count filter, or reset it. Clarify which statuses All and the category counts include, including the separately collapsed rated history. Label a global Next summary as global when a filter is empty. Make the unrated queue compact or collapsible so imminent exams stay easy to reach, and consider a Today upcoming-exam shortcut.

### Marks, retakes and import

**D16. Marks interface.** Make Simple mode easy to find and use it as progressive disclosure, while preserving Advanced editing and the tested What-If simulator. Explain weights, banked marks, remaining marks, ceiling, projected vs actual GPA, manual grades, and the difference between Save scenario and Commit retakes. A manual A override on a subject with blank components changed it from Pending to Final and affected SGPA. This may be intentional, but identify it as a manual override and explain its consequences. An overall target of 11 was silently clamped to 10. Show the valid range and explain any correction.

**D17. Retake safety and classification.** Protect separate first-attempt and improvement/reappear values. In the observed 80-mark example, simply enabling then disabling Improvement left the original 40/50 End Term blank. Using 30/50 as the retake and switching off used 30/50 for the normal attempt. Offer explicit cancel/restore, persist attempt history independently, and keep pending labels and improvement-use counts clear. Reproduce original, blank retake, changed retake, cancel, reload, undo and multiple attempts. Verify authoritative pass rules before fixing the observed failed-check/PASS and row/banner conflicts described above. Test 29.9%, 30%, overall 39/40 and manual overrides without inventing institution policy.

**D18. Scenario and subject lifecycle.** What-If Fails-to-C changed three visible reappear subjects while the summary said four. Investigate the counting domain and effective/manual grade semantics rather than assuming a calculation defect. Make scenario changes and eligibility transparent. Renaming SKYTEST to SKYNEW left a task and card on the old name/deck, and an empty old deck remained after cleanup. Use stable subject identities or an explicit reviewed migration with rollback across tasks, SRS, notes, timers, exams, analytics and targets. Retain history and don't silently discard orphaned records. Name the subject/semester and dependent counts in the removal confirmation and in action-specific Undo.

**D19. Portal import.** The existing in-app modal already provides live recognition guidance and rejects empty or invalid text. Extend it with a named semester and a reviewable per-subject parse/change preview, explicit match/merge/replace semantics and rollback before applying to existing marks. A valid portal fixture wasn't tested, so don't infer how it currently resolves conflicts. Test valid, malformed, partial and duplicate input in an isolated fixture, including cancel and undo.

### Attendance and schedule

**D20. Attendance calculations and corrections.** A test subject at 8/10 with 10 future classes showed 85% "Below target - attend all!" and "SKIP 1" at the same time, even though 17/20 is 85%. Use result-specific, consistent copy, and test impossible, exact-boundary and skip cases. A 0/0 subject displayed 0.0%. Use a neutral "No classes yet" state rather than implying poor attendance. A duty-leave change affected Duty and Missed in a way that may reflect intentional accounting. Verify and explain it. Preserve duplicate-name validation, present/missed/duty handling, make-up classes and full-day Undo.

**D21. Attendance workflow.** Inputs shifted horizontally as validation messages appeared, making entry error-prone. Reserve stable space. Archive/restore preserved test counts, but Archive Hub wasn't found via global search. Provide a direct or searchable hub, and a named in-app confirmation with scoped Undo. "Undo today" used a native confirmation. Preserve its full-day rollback and affected class count in the replacement. Keep the timetable, one-off make-up and future-class capabilities.

**D22. Attendance timetable vs Schedule.** A same-named class block in Schedule didn't automatically appear in Attendance's Today panel, which has its own timetable. This may be intentional. Explain the distinction, and offer an optional explicit link or one-entry flow rather than auto-merging unrelated classes. Preserve both sets of controls and historical attendance.

**D23. Schedule overlap and active state.** Two blocks, 10:00–11:00 and 10:30–11:30, were accepted and summed to 2.00h, although their clock-time union is 1.5h. Overlap may be allowed, so flag it and explain whether totals sum planned blocks or unique time. A currently active overnight block produced "No upcoming blocks / Plan a study block" on Today. Distinguish active from truly empty, or name the upcoming-only scope. Keep overnight validation and expose accepted early/late blocks in the Planner.

**D24. Copy Day and buffer.** On an occupied destination, Copy Day replaced the edited block without a clear overwrite warning or dedicated undo, while a prior +5m adjustment remained on the replacement. Preview source/destination and affected blocks, offer replace/merge/cancel where sensible, define whether adjustments travel with the source or the destination, and provide unambiguous scoped undo. Keep a fast empty-day copy. After converting a buffer to Break and adding 5m, Today still displayed the original BUFFER and base range after reload. Either synchronize effective state and duration, or clearly label it as the original planned slot.

### Flashcards, notes and review

**D25. SRS.** The deck list showed front, repetitions, interval and delete, but no visible edit/retag or back-side preview in the tested path. Make correcting the front, back and deck discoverable without destroying review history, with cancel and undo. On a first review, all ratings displayed 1 day, and Again ended the session instead of re-presenting the card. Verify the intended algorithm and communicate it. If Again is meant to retry now, support that without losing scheduling history. Retain cross-deck queues, keyboard rating, due counts and undo.

**D26. Notes and empty states.** Quick Notes correctly respected subject filters, but a blank-search CSE202 view excluded an MTH401 note while saying "Try a different search." Name the active filter and offer clear/change filter. Provide discoverable edit and retag for saved notes without deleting history. Preserve weekly review's working retention, and allow correction and clearing. In Logs, a long list of all milestone thresholds preceded the charts and notes. Offer a compact next-milestone summary with an expand-all option, not removal.

### Analytics, goals and reporting

**D27. Session and streak definitions.** Today showed 42m and 1 session. Logs listed five entries, including short test stops. Daily Review showed 5, and Weekly Report/Analytics showed 2 sessions. Weekly Report and Today showed a 0-day streak, while Analytics showed 1. Analytics also showed 8m and 5m average session on different cards. These may use different populations or time windows. Trace sources and calculations, reconcile them if they should match, or explicitly label inclusion criteria, time zone and timeframe. Test the same fixture across Today, Daily Review, Logs, Timer History, Weekly Report and Analytics.

**D28. Targets.** Settings had a 56h weekly study goal, and Analytics had a separate 30h Study Hours Target. The 55.3h remaining pace was based on the former. Daily and per-subject targets are additional. Clearly distinguish and link these settings, or offer a unified model only if all useful goal types remain available. A subject with time logged and a zero target showed 0%. Use "No target set" with a direct setup link rather than an undefined percentage. Keep direct links and the weekly report details/download.

**D29. Analytics clarity and correction.** The heatmap text said darker means more focused, while the legend ran dark/less to bright/more. Verify the actual color scale, and make the wording, legend and accessible labels agree. A past deadline was accepted and displayed "1d ago". Label it as overdue/history if that's intended. Log Distraction incremented immediately without a visible per-entry undo. Add immediate correction/undo and optional context, without requiring extra steps for a quick log.

### Data, export and recovery

**D30. Export honesty and scope.** Export Calendar appeared to depend on the selected day, although its global label suggested a whole calendar. Ask for, or clearly show, day/week scope. In a valid test, the UI reported success before the native Save dialog was accepted, and Export All Data did the same even after cancel. If the browser can't observe save completion, say "download initiated" rather than asserting success. The sample ICS had a floating DTSTART/DTEND and a DTSTAMP without Z. Verify RFC 5545 UTC DTSTAMP requirements and the intended timezone policy, including overnight, DST and year boundaries. Preserve the appropriate native OS save chooser.

**D31. Import and restore.** Data Management opened a native OS file chooser. It was canceled, and no valid restore was tested. Keep the chooser, but explain the supported format, source and target, consequences, conflicts, preview and rollback in the app. Test a valid export/import round-trip with isolated disposable fixtures, not live user records. Avoid resets. For any action that replaces or deletes data, name the records and effects, and make sure cancel and scoped recovery are available.

### Settings, navigation and accessibility

**D32. In-app flows.** Replace the observed browser-native prompts and confirmations for subtasks, template names, semester creation/deletion, attendance archive / Undo today / future classes, exam deletion and enabling hidden sections with accessible, named in-app panels or dialogs. Preserve all validation, cancel, affected-record details and scoped Undo. For small actions, keep the surrounding context visible. Keep full views where complexity warrants them. When Today → Analytics was disabled, Cancel navigated to Logs instead of staying on Today. Preserve the originating context on cancel.

**D33. Accessibility.** Daily Review allowed Tab into the dimmed background, and Escape didn't close it when background focus was active. Use initial focus, inert background/focus containment, Escape or explicit cancel, and restore focus to the opener. Reuse the working focus patterns observed in Add Exam, Make-up Class, Templates, Stopwatch and portal import. High-contrast styling survived reload while its checkbox was unchecked. Initialize the control from the same persisted state. Verify keyboard and screen-reader labels, visible focus and controls at 1024x640 and smaller views. Large-font settings appeared not to enlarge some Today text, so verify all views. Offer keyboard-accessible section reorder, with announcements, alongside drag.

**D34. Related settings and reminders.** Group ordinary/adaptive breaks, early block alerts and enhanced notifications in a coherent place. Explain timing, overlap, and whether duplicate alerts can occur. "Reduce animations" and "Reduce motion" appear related. Distinguish their effects or unify their entry point while retaining accessibility controls. The bell produced no visible panel or status in the exploratory pass, but delivery and permissions weren't verified. Investigate its purpose, and provide an accessible name, current state and permission/empty guidance. Make sure a settings toast names the setting that was actually changed.

**D35. Navigation and discoverability.** Global search for Attendance returned both Attendance and "More (Attendance + Settings)," but the latter opened Settings. Update stale labels or make the destination explicit. The Trackers Hub menu didn't visibly close with Escape in one path. Verify menu focus and dismissal. Make optional Schedule, SRS and Analytics discoverable, with a clear enable/cancel path. Preserve Settings' direct links, the documented shortcuts and their existing protection against triggering while typing. Consider shared components or direct links between Weekly Report and Analytics without dropping reports or downloads.

## Verification and delivery

For every confirmed mismatch, add a regression test that reproduces the observed state before the fix and checks the intended result after it. For uncertain behaviors, first establish the product or institution rule, document the decision, then test it. Cover success, validation, cancel, undo, reload, navigation, cross-view derived state, keyboard focus and screen-reader use. Include:
- Task completion and reopening, dependencies and cycles
- Recurrence, including missed occurrences, weekends, leap days and year boundaries
- Exam → generated task → edit/delete
- Class → timetable/attendance
- Schedule overlaps, overnight blocks and copy replace/undo
- Marks pass boundaries, manual override, retake cancel and subject migration
- SRS review and correction

Exercise a normal student's capture → plan → focus → review journey using disposable fixtures, including optional sections off and on, and a narrow viewport. Preserve these known working paths: bulk and stacked undo, pin, archive/restore, recurrence undo, topic progress, validated attendance, Simple/Advanced Marks, scenario save/load without changing actual grades, keyboard shortcuts outside inputs, and existing in-app focus containment. Test valid import/restore and timezone exports only on isolated data.

Report each change, the evidence and tests run, untested paths, assumptions and limitations. Don't claim full regression coverage or complete correctness unless it was actually verified.

END OF PROMPT
