Continue pass 3 of Study Schedule Pro, a local-first study planner that runs as one HTML file. Another AI model did the work so far. Work in this folder and use its git history.

Before changing anything, read these files in order:
1. CLAUDE.md
2. docs/upgrade/HANDOVER.md
3. docs/upgrade/rework/BRIEF.md
4. docs/upgrade/rework/BUILD_LOG.md

HANDOVER.md has the current status, the commands and the list of work left. Treat its status as a claim. Run `git status`, build a draft and run the checks to confirm it before you continue.

Your job is to complete every unticked item under "Work left" in HANDOVER.md, in order, until the brief's definition of done is met.

Rules:
- Work only inside this folder. Never touch my own copy of the app in Downloads. Never push, deploy or publish.
- Never edit outputs/Study-Schedule-Pro.html by hand. Change src/, then run build.py.
- Keep every saved-data key and shape in docs/upgrade/IDENTITY.md. Test only with made-up data.
- Don't redesign or break the other apps in outputs/.
- Don't redo the finished features. Fix faults and clashes in them.
- Never weaken or delete a check to make it pass. If a capability is missing, restore it.
- Don't guess LPU rules. Use CLAUDE.md, and keep the listed defaults for anything unconfirmed.
- Leave no placeholders, TODOs or dead buttons.
- Commit after each finished piece of work, and tick it off in HANDOVER.md in the same commit.
- Work without stopping for questions, unless a step can't be undone or only I can decide it.

After each stage, tell me in plain words what changed, what you tested and what failed. At the end, give me a short summary, the known problems and the questions only I can answer.
