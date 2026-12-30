---
description: Run the QA cycle on the ready cards - brief, triage, test on each card's surface, retest, report. The tracker changes only when the QA lead authorizes it
argument-hint: "[prep | explore [area] | api | web | android | ios | card ids…]"
---

Arguments: $ARGUMENTS

`npm run doctor` first: a `WRONG` line, or no hosts yet → stop and offer the `setup` skill.

Follow `qa/shared/workflow.md` (`CLAUDE.md` has loaded the rules). Its `## Modes` table says what each argument means:

- none → full: the whole ready queue.
- `prep` → queue, briefs and triage; nothing is executed.
- `api`, `web`, `android` or `ios` → full, for the queue's cards of that surface. Say how many first.
- card ids → full, for those cards only.
- `explore [area]` → its `## Explore`. No card and no tracker.

Before the first card send the QA lead one line per card, then go on without waiting. Each card session gets the brief
rules of `## Sessions` and its surface file. Show the report before any tracker step.
