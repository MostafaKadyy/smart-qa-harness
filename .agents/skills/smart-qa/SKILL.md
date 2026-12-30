---
name: smart-qa
description: Everything about testing the product on its test environment (API, web, Android, iOS). Finds the right qa/ file for the request. Use when the user sends a bare card id or tracker link, says «ابدأ», "start", «شغل التستات», "test the queue", «جهز بس», "prep only", «اختبر الكارت», «اختبر الباك اند», «اختبر الويب», "run test the APIs", «استكشف», "explore", «اشرح», "review this card", "explain this card", "make test cases for", asks for a result («عايز نتيجة الكارت»), or asks to write a result or a bug («اكتب النتيجة», "write the result", «اعمل الباج», "write the bug").
---

# Smart QA (Codex and other agents)

A router. Read `qa/shared/rules.md` first, then only the file and sections the request needs. All paths are from the repo root.

| Request | Mode | Open |
|---|---|---|
| a bare card id or link, «اشرح», "review this card", "explain this card", "make test cases for", `/card` | brief: nothing is executed | `qa/shared/card-brief.md` |
| «جهز بس», "prep only", `/start prep` | prep: queue, briefs, triage; nothing is executed | `qa/shared/workflow.md`, Queue and Triage |
| «ابدأ», "start", «شغل التستات», "test the queue", `/start` | full: the whole ready queue | `qa/shared/workflow.md`, from Queue to Ledger |
| «اختبر الكارت», "test <CARD>", `/start <CARD>` | scoped: only those cards | the same, without the queue read |
| «اختبر الباك اند», "run test the APIs", «اختبر الويب», `/start api`, `web`, `android`, `ios` | one surface of the queue | the same, plus that surface's file |
| «استكشف», "explore", `/start explore [area]` | explore: no card, no tracker | `qa/shared/workflow.md#explore` |
| «عايز نتيجة الكارت», any question about a result | answer from the ledger and result files, never by rerunning | `qa/shared/workflow.md#ledger` |
| «اكتب النتيجة», "write the result" | the result file | `qa/shared/reporting.md#result-file` |
| «اعمل الباج», "write the bug" | a local bug draft | `qa/shared/reporting.md#bug-comment` |

A setup, code, review or status request starts no run. `qe.config.json` with empty hosts → set the project up first.

**Testing a card:** `qa/api.md`, `qa/web.md`, `qa/android.md` or `qa/ios.md`, with `qa/shared/backend.md` for the gate, claims,
live lines and fixtures, and `qa/shared/screen-checks.md` on web and mobile.

**Roles.** Where a page names an agent (`card-intel`, `card-explainer`, `case-writer`, `case-reviewer`, `card-tester`), give the job to
a separate session with the file `.claude/agents/<name>.md` as its instructions. The one who reviews a design or confirms a failure
is never the one who wrote or ran it. No separate session available → say so: the review is open, and no failure is confirmed.

**Setup of a new project:** follow `.claude/skills/setup/SKILL.md`.
