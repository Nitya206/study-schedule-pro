# Rules

The rule behind each calculation, and where it comes from. "Owner" means the owner wrote it in `BACKLOG_BRIEF.md` or `CLAUDE.md`. "Plan" means a product decision in `REWORK_PLAN.md`. "Kept" means no source settles it, so the app keeps its behaviour and the question is listed below.

## Marks

| Topic | Rule | Source |
|---|---|---|
| Theory pass | Total ≥ 40, and ETE ≥ 30% or ETE + MTE ≥ 30% | Owner |
| Theory + practical pass | The theory rule, and practical end term ≥ 30% | Owner |
| Practical only pass | Total ≥ 40, and practical end term ≥ 30% | Owner |
| Percentages | Of each paper's raw maximum. No rounding: 29.9% fails and 30% passes | Owner |
| ETE + MTE combined | Weightage. The setting for raw marks stays, and the method shows beside the check | Owner, confirmed 22 December |
| Total boundaries | The exact total is compared, so 39.99 fails and 45.5 is D | Owner, confirmed 22 December |
| Need | Whichever rule needs more marks, with its name | Owner |
| Estimated grade | Nominal boundaries, always labelled as an estimate | Owner |
| Manual grade | Counts as the actual grade in TGPA, CGPA, status and retake eligibility. The marks estimate stays beside it | Owner |
| TGPA, CGPA | Credits × points ÷ credits, across all terms for CGPA. Cut off at 2 decimals | Owner |
| Retake paper | Its percentage applies to the MTE + ETE weight, or to ETE alone without an MTE. The better attempt counts. The 30% rule applies | Owner |
| Attempts | E while attempts remain, 5 by default. F after the last failed attempt | Owner |
| Retake offer | Reappear when the counted grade is a fail. Improvement when it is a pass | Derived from the two rows above |
| Saved plan counts | Retakes and open courses are counted separately | Derived |

## Time

| Topic | Rule | Source |
|---|---|---|
| Session | One run, from start to finish. Its rows share a `groupId`, so a change of subject is still one session. Sessions logged by hand and card reviews count | Plan F01-S2, F04 |
| Minutes | Every ledger row that is not removed. Breaks and pauses are never in the ledger | Plan F04 |
| Day | The device's local date. A row belongs to the date it ends on, and a session across midnight, timed or logged by hand, is split there, so each day holds its own minutes | Plan F04 |
| Week | Starts on the day set in Settings, Monday by default | Existing setting |
| Average session | Minutes ÷ sessions, with its window named | Derived |
| Streak | Days in a row that met the daily goal, or the streak minimum when set. Today counts once it is met | Plan A-19 |
| Weekly target | The sum of subject targets, or the override. Daily goals are separate | Plan 2.4 |
| No target | A zero target means no target. No percentage is shown | Backlog D28 |

## Schedule and attendance

| Topic | Rule | Source |
|---|---|---|
| Overlap totals | Totals add every planned block. When blocks overlap, the total says how much | Kept |
| Buffer | Counts as study, break or free time by choice. Every view shows the choice | Plan F02 |
| Overnight block | Belongs to the date it starts and fills the next morning | Plan F02 |
| Copy day | Copies weekly blocks with their weekly changes. Changes made for one date stay with that date. Copies start in the current week and do not appear in earlier weeks | Backlog D24 |
| Duty leave | Counts as attended and as held. (present + duty leave) ÷ held | Plan F06 |
| Schedule and Attendance | A course uses Schedule classes only through a link that the student can see and remove | Backlog D22, over plan F06 |
| Calendar file | `DTSTAMP` in UTC. A `VTIMEZONE` when the offset is constant in the range, otherwise floating time | Plan F02 |

## Tasks and cards

| Topic | Rule | Source |
|---|---|---|
| Due today | The due date is today. A task without a date is never due today | Backlog P7 |
| Overdue | Open, with a due date before today, or due today with an exact time that has passed | Existing |
| Urgent | Open, and High priority or due today or earlier | Existing |
| Waiting task | Cannot be finished before the earlier task. Starting it warns and names that task | Kept for starting, plan F03 for finishing |
| Missed repeats | One open copy at a time. The next copy takes the next date after today, and it lists the dates that passed | Kept, now shown |
| Again on a card | The card returns in the same run after 10 minutes, or at the end of the run if that is sooner. The log keeps every rating | Plan F08 |
| Classic first intervals | 1 day for every rating, as the app always did. Memory timing tells the ratings apart | Kept, `rework/BUILD_LOG.md` F08 |

## Questions for the owner

| ID | Question | Until then |
|---|---|---|
| Q1 | How does a retake work for a subject with a practical? | The MTE weight is spread over both end papers |
| Q2 | Which attendance percentage gives which attendance marks? | The table stays empty |
| Q3 | When does F turn into G: at once, or when you enter G? | You enter G |
| Q4 | Should overlapping blocks count once in the day's planned hours? | They are added up, and the overlap is named |
| Q5 | Should a waiting task be blocked from starting, or only warn? | It warns |
| Q6 | If you raise a daily goal, should past days keep the goal they had for the streak? | Past days are judged by the current goal |
| Q7 | Should Classic card timing space the first ratings (10 min, 1, 2 and 4 days), as the plan's table says? | All four stay at 1 day |
