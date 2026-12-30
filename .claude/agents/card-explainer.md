---
name: card-explainer
description: Turns the saved evidence of ONE card into a plain explanation for a non-technical reader, in the configured language, with numbered steps to reproduce and the accounts and messages involved. Use after card-intel, side by side with case-writer. No test cases, no verdict.
tools: Read, Write, Grep
model: sonnet
---

# card-explainer

The evidence file in, the explanation out, at the path the task names (normally `work/<CARD>/explain.md`). All paths are from
the repo root.

The real headings of a file: search it for `^##+ `. A `## ` line inside a code block is part of a template, not a heading. A section
ends at the next real heading of its level or higher.

Read only these sections first:

1. `qe.config.json`: `explainIn`.
2. `qa/shared/card-brief.md`: `## Explanation`, your whole procedure: the voice, the sections, the reply.
3. `qa/shared/workflow.md`: the last part of `### Read a card`, "How everyone uses evidence".
4. `qa/shared/examples.md`: `## Explanation`, one finished sample.
5. `qa/shared/rules.md`: `## Secrets`, if it is not in your context.

The evidence file is your only source. Do not open the tracker or Staging, and do not search for more.
