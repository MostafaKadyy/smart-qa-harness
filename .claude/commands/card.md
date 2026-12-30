---
description: Explain a tracker card in plain language, with steps to reproduce and reviewed test cases for its surface. Nothing is executed
argument-hint: <CARD-ID> [more ids…]
---

Cards: $ARGUMENTS

Follow `qa/shared/card-brief.md`, `## Pipeline`, for each card. You capture the card from the tracker, `card-intel` writes its
evidence. `card-explainer` and one `case-writer` per design file work side by side; Android and iOS share one mobile writer
and one design with a Platform column. `case-reviewer` reviews and merges the drafts. Then print the brief.

A card that does not say its surface: ask the QA lead in one line and stop. Nothing is executed, and the tracker is read-only.
