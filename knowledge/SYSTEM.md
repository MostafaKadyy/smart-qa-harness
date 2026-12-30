# Product reference

What we know about the product, and how sure we are. A test may expect only what a **CONFIRMED DECISION** or **DOCUMENTED**
row says. This file starts almost empty: fill it from the product's documents, and after every card
([how](../qa/shared/workflow.md#report)).

## How to use this reference

Every row has five columns: ID, type, scenario or scope, behavior or contract, source. Take the next free number inside the
module (`AUTH-0001`). Name the role, state and platform when they matter. The source has a date.

| Type | Means | May it be an expected result? |
|---|---|---|
| CONFIRMED DECISION | the QA lead, the product owner or a developer's answer settled it, with name and date | yes |
| DOCUMENTED | a written requirement or contract of this product says it | yes |
| OBSERVED | we saw it on Staging on that date | no, context only |
| COLLECTION | it is in an API collection or a contract example | no: routes and payloads only |
| GAP | nobody has said what is right, or two sources conflict | no: a question |
| SUPERSEDED | a later decision replaced it; it names the new row | no |

## Shared API contract

Fill these in first: every API design cites them. Until a row is DOCUMENTED or CONFIRMED DECISION, an API refusal case is a
question, not a failure.

| ID | Type | Scenario or scope | Behavior or contract | Source |
|---|---|---|---|---|
| `API-0001` | GAP | A guest calls a route that needs sign-in | status and error key? | — |
| `API-0002` | GAP | A signed-in account without the right | status and error key? | — |
| `API-0003` | GAP | Another account's record | 403 or 404, and the body? | — |
| `API-0004` | GAP | Validation error | status and the shape of the body? | — |
| `API-0005` | GAP | Success | the shape of the body? | — |
| `API-0006` | GAP | Language of the messages | which header, and the fallback language? | — |

## Modules

Copy this block for each module of the product: sign-in, search, orders, payments, …

### MODULE NAME

| ID | Type | Scenario or scope | Behavior or contract | Source |
|---|---|---|---|---|

## Project risks

This product's own weak spots, learned from real bugs. They are walked together with the general
[risk list](../qa/shared/case-design.md#risk-list).

| Id | What goes wrong | Where to look | Learned from |
|---|---|---|---|
