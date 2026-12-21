# Step 2 designer brief

Read only what you need. Do not open a browser or read original.html end to end. Grep it when feasibility depends on a function.

Read
- CLAUDE.md (product rules, LPU marks rules, document style)
- docs/upgrade/IDENTITY.md, DESIGN.md
- docs/upgrade/CONNECTIONS.md (C-n connections, J-n journeys, L-n shared layer)
- Your feature's audit in docs/upgrade/rework/audit/
- Rows for your feature in docs/upgrade/rework/expect/*.md

Write only docs/upgrade/rework/proposals/<FID>.md. Keep it under 2,200 words.

Constraints
- Same job, same soul, no lost capability. Vanilla JS in src/, single file, localStorage, no network, no AI service.
- Data changes are additive with legacy reads. External readers listed in CONNECTIONS.md keep their shapes.
- Build on the shared layer L-1 to L-11. Do not invent a rival dialog, undo, link or navigation system.
- Smart behaviour is visible, explained in a few words, overridable and undoable. Predictable beats clever.
- Session corrections are append-only: the original stays stored, the row says Corrected, totals use the correction.
- Unconfirmed LPU rules stay a labelled setting.
- Tide Glass at 390, 820 and 1440, light and dark. Lightest container that fits.

Sections
1. `## Qualities` The two or three "what modern means" qualities this feature needs most, with a reason each.
2. `## Proposal A · Easier`, `## Proposal B · Smarter`, `## Proposal C · Reinvented`. B and C must change the mechanism, not only the steps. Each has: How it works (numbered steps, marking what the app does by itself); Core task counts (table with audit task, now, proposed clicks/keys, mental work); Expectations closed (EC/ES/EV ids); Connections used (C ids); Look and motion; User control; Capabilities kept (and where anything removed went); Data and migration; Risks.
3. `## Small fixes` Applied whichever proposal wins. Table: ID | Fix | Audit item | Kind (working/presentation).
4. `## Editability` Table: Thing | Field | Editable or Locked | One-line reason.

State facts, not advocacy. Do not say which proposal you prefer, in the file or in your reply. A separate judge decides.
Final reply: three lines, one per proposal, naming its mechanism.
