# Examples

The sample project is an online shop whose languages are English and Arabic.

**Illustrative only.** Every card, id, name, route, amount, message and behaviour here is made up. Nothing in this file
is a product fact or a source for an expected result. Use it for the shape and the level of detail, not as text to
copy. All samples follow one invented card, `APP-example01`. Replace a sample with a trimmed real one when a good one
exists. All paths are from the repo root.

## Evidence file

`work/<CARD>/evidence.md`, by [workflow.md](workflow.md#read-a-card). Notice: fields copied as stated, the
description verbatim, every comment and reply in order with author and date, the surface as the card states it, links
with their status, and a GAPS block that says plainly what is missing.

````markdown
## CARD

| Field | Value |
|---|---|
| Id | APP-example01 |
| Name | Balance: show the refusal under the amount field when a withdrawal is above the available balance |
| Status | Ready for QA |
| Type | Task |
| Priority | normal |
| Surface (as stated) | tag `web`; title says "Balance" |
| List | <list name> |
| Assignees | <developer> |
| Creator | <reporter> |
| Tags | web |
| Parent | none |
| Updated | 2030-01-14T10:12:00+02:00 |

### Description

When a withdrawal request is refused because the amount is above the available balance, the reason
now appears under the amount field instead of only in a passing message.

**Acceptance criteria**

* Asking to withdraw more than the available balance shows the reason under the Amount field, with
  the field marked.
* The message stays until the amount is changed.
* Correcting the amount and sending again clears it and the request is created.
* Every other error behaves as before, with no field marked.
* A guest who opens the Balance address sees the sign-in prompt.

(… "How to test" cut …)

### Comments (oldest → newest)

- <developer> — 2030-01-12 — Deployed to Staging. The message text comes from the server.
  - reply: <qa> — 2030-01-12 — Does the held amount count as available?
  - reply: <developer> — 2030-01-13 — No. Available balance excludes held amounts.
- <developer> — 2030-01-13 — Arabic text added for the same message.

### Links

- APP-example00 — Balance withdrawal API: refuse above available balance — Ready for Release — linked

### Attachments

- withdraw-error.png (image) — on the card

### GAPS

- The exact message text is not quoted anywhere in the card.
- No comment says which build carries the Arabic text.
````

## Explanation

`work/<CARD>/explain.md`, by [card-brief.md](card-brief.md#explanation). It shows the shape and the register.

````markdown
# APP-example01 — شرح بالعربي

## ١. الكارت ده عن إيه؟

- **المشكلة**: لما الـ Customer أو الـ Provider يطلب يسحب مبلغ أكبر من الرصيد المتاح في الـ Balance، الرفض كان بيظهر كرسالة عابرة وبتختفي، من غير ما يوضح إن المشكلة في خانة المبلغ.
- **السبب**: الرفض كان بيرجع صح، لكن الشاشة مكنتش بتربطه بالخانة اللي سببه، فالمستخدم مكنش عارف يغيّر إيه.
- **مين اللي بيتأثر**: أي حساب عنده Balance وبيطلب سحب.
- **الضرر**: المستخدم بيكرر نفس الطلب الغلط، وبيفتكر إن السحب نفسه بايظ.
- **الحل اللي اتعمل**: دلوقتي سبب الرفض بيظهر تحت خانة المبلغ، والخانة بتتعلّم، والرسالة بتفضل لحد ما المبلغ يتغيّر.
- **فين**: الموقع.

## ٢. خطوات إظهار المشكلة (Steps to reproduce)

1. سجّل دخول بحساب Customer عنده رصيد متاح معروف في الـ Balance.
2. افتح صفحة الـ Balance واختار طلب سحب.
3. اكتب مبلغ أكبر من الرصيد المتاح.
4. اضغط إرسال.
5. بصّ تحت خانة المبلغ.
(… الخطوات 6–8 اتشالت من المثال …)

**المتوقع**: سبب الرفض يظهر تحت خانة المبلغ، والخانة تتعلّم إن فيها مشكلة، والرسالة تفضل ظاهرة لحد ما المبلغ يتغيّر.

**اللي بيحصل فعلاً (قبل الإصلاح)**: الرفض كان بيظهر كرسالة عابرة وتختفي لوحدها، وخانة المبلغ شكلها سليم.

## ٣. الحسابات والإيميلات المطلوبة

- محتاج حساب **Customer** واحد: الإيميل والموبايل متأكدين، وفي الـ Balance رصيد متاح معروف، ومبلغ محجوز لو هنجرّب الفرق بين المتاح والمحجوز. الحسابات والـ OTP من إعدادات اختبار الـ Staging، ومش هتتكتب هنا.
- مفيش رسائل أو إيميلات في السيناريو ده.

مش متأكد: نص رسالة الرفض نفسه مش مكتوب في الكارت. وكمان مش واضح أي build فيه النص العربي.
````

## Web cases

A web design at full coverage, trimmed, by [case-design.md](case-design.md) and [web.md](../web.md#4-design): the
environment line, three happy rows, four edge rows, one variation and the closing blocks.

````markdown
# APP-example01 — Test cases (full coverage)
Depth: FULL COVERAGE — rule 3: "withdrawal request refused when the amount is above the available balance"
Environment: Staging web, actors fx-customer-1 and fx-customer-2 (new verified accounts, funded by the funding recipe) and guest; every configured language; Chrome.

### Happy path
| # | Case | Preconditions (actor + state + data + lang) | Steps | Expected | Visual · skeleton | Source | Priority |
|---|------|----------------------------------------------|-------|----------|-------------------|--------|----------|
| H1 | A withdrawal above the available balance marks the Amount field | fx-customer-1, verified, available balance B read back through the API; lang: all | 1. Open the Balance page. 2. Start a withdrawal. 3. Type B+1 in Amount. 4. Send. | The refusal text appears under the Amount field, the field is marked, and no request is listed in the withdrawals | visual: the Amount row and the Send button at 1440 and 375, before sending and with the message shown; no clipped message, no overlap with the button; mirrored in Arabic · skeleton: balance entries on first load settle into the list | card AC1 | P1 |
| H2 | The message stays until the amount changes | fx-customer-1, continuing H1's state; lang: all | 1. Wait 10 seconds without touching the form. 2. Click another field, then look back. | The message and the field mark are still visible | visual: the message does not push the form out of the dialog at 375 · skeleton: N/A, nothing loads | card AC2 | P1 |
| H3 | Correcting the amount clears the message and creates the request | fx-customer-1, the form showing H1's message; lang: all | 1. Type an amount at or below B. 2. Send. | The message and the mark are gone and the request appears in the withdrawals list | visual: the new row in the list at both widths, long amount not clipped · skeleton: the withdrawals list reloads and settles with the new row | card AC3 | P1 |

### Edge cases
| # | Case | Type | Axis | Preconditions | Steps | Expected | Visual · skeleton | Source | Priority |
|---|------|------|------|---------------|-------|----------|-------------------|--------|----------|
| E1 | A guest cannot reach the withdrawal form | negative | access | guest; lang: all | Open the Balance address signed out | A sign-in prompt; no balance and no form shown | visual: the sign-in prompt at both widths · skeleton: N/A | card AC5 (a guest sees the sign-in prompt) | P1 |
| E2 | One account cannot open another account's withdrawal | negative | another account | fx-customer-2 signed in; the request id created by fx-customer-1 in H3; lang: all | Open that request's address as fx-customer-2 | Not found or refused; nothing of fx-customer-1's request is shown | visual: the not-found state at both widths · skeleton: settles into the not-found state, no stuck placeholder | standing isolation rule | P1 |
| E3 | The amount exactly equal to the available balance is accepted | edge | boundary | fx-customer-1, available balance B; lang: all | Type B, send | The request is created; no message under the field | visual: as H3 · skeleton: as H3 | card AC1 (above, not equal) | P2 |
| E4 | RK-01 · a held amount is not counted as available | edge | money | fx-customer-1 with an amount held by a pending order; available A, held D; lang: all | Type A+1 (below A+D), send | The refusal appears under Amount, as in H1 | visual: as H1 · skeleton: as H1 | reply <developer> 2030-01-13 | P1 |

(… E5–E9 cut …)

### State variations
| # | Varies | Variation | Steps | Expected | Visual · skeleton | Source | Priority |
|---|--------|-----------|-------|----------|-------------------|--------|----------|
| V1 | H3 | reload + second tab | after H3, open the Balance address again, and in a second tab | the new request is listed in both | visual: the list at 375 · skeleton: the list settles in both tabs | card AC3 | P1 |

### Proven better by API
- H3 — the withdrawals read as fx-customer-1 proves the stored amount and status; the page case keeps what the person sees.

### Needs a human
- none

### Dev questions
| # | What to try | What to record | Question for the developer |
|---|---|---|---|
| Q1 | type an amount with three decimals, send | the message and where it appears | Is there a decimals rule for this field? Not written. |

### Not coverable
- The exact message text: the card does not quote it, so no case asserts the wording; H1 asserts that a refusal text is shown under the field in each language.
````

## Run log

The head of a `work/<CARD>/run.md`, trimmed. Notice: claims first, the identity plan, fixtures written down the
moment they exist with the recipe that built them, facts as observed, the two checks on every case, a request as method +
path + status + message text only, screenshot paths, and a *State restoration* block at the end of the real file.

````markdown
# APP-example01 — raw run log (web, 2030-01-15)

Host: https://staging.example.com · Playwright MCP headless Chrome · depth FULL COVERAGE.

## Claims
- 09:58 claim browser-identity (write) — ok
- 10:01 claim account fx-customer-1 (write), account fx-customer-2 (write) — ok
- 10:03 claim balance fx-customer-1 (write) — ok

## Identity plan
- H1–H3, E3, E4, V1: fx-customer-1 — verified email and phone, balance funded, available balance known
- E1: guest
- E2: fx-customer-2 — verified, not the owner of fx-customer-1's request

## Fixture work
1. 10:00 recipe account → fx-customer-1 created (id <id>), verified; read back through the gate
   (receipt <id>): email verified, phone verified.
2. 10:02 recipe account → fx-customer-2 created (id <id>), verified; read back (receipt <id>).
3. 10:04 recipe funding → fx-customer-1 balance funded; read back (receipt <id>): available 500.

## Cases

### H1 (en) — a withdrawal above the available balance marks the Amount field
- 10:06 signed in as fx-customer-1, opened /en again. Header shows the account name: identity ok.
- Balance → Withdraw → Amount 501 → Send.
- Observed: text under the Amount field, field marked; withdrawals list unchanged (snapshot).
- Network list: one request for the withdrawal, status 422; message text as shown under the field.
- visual: frames of the Amount row + Send at 1440 and 375 read: ok @1440, ok @375.
- skeleton: first load of the balance entries — observable yes — settled into content.
- PASS.

### H1 (ar)
- 10:11 opened /ar, same steps.
- Observed: Arabic text under the field, field marked.
- visual: ok @1440; @375 the message is cut at the dialog edge →
  F1, work/screenshots/APP-example01-H1-visual-clipped.png.
- skeleton: as en.
- PASS (the case's own Expected is met). Finding F1 recorded. Not repeated: the steps press
  Send. The screenshot goes to the confirmation review.

(… H2–V1, *State restoration* and the claim releases cut …)
````

## Web return

The same run in the return shape of [web.md](../web.md#9-return).

````markdown
### Results — APP-example01
| Case | Lang | Verdict | Observed (one line) | Visual | Skeleton | Evidence | Actor |
|------|------|---------|---------------------|--------|----------|----------|-------|
| H1 | en | pass | refusal text under Amount, field marked, no new request listed | ok @1440, ok @375 | first load — observable yes — settled into content | snapshot | fx-customer-1 |
| H1 | ar | pass | Arabic refusal text under Amount, field marked | ok @1440, F1 @375 | as en | snapshot | fx-customer-1 |
| H2 | en | pass | message still shown after 10 s and after clicking another field | as H1 | N/A: nothing loads | snapshot | fx-customer-1 |
| H3 | en | pass | message gone; new request in the withdrawals list | ok @1440, ok @375 | list reload — observable no — settled into content with the new row | snapshot; gate read receipt <id> | fx-customer-1 |
| E1 | en | pass | signed out: sign-in prompt, no balance shown | ok @1440, ok @375 | N/A | snapshot | guest |
| E2 | en | pass | another account's request address shows "not found" | ok @1440, ok @375 | settled into the not-found state | snapshot | fx-customer-2 |
| E3 | en | pass | an amount equal to the available balance was accepted and listed | ok | as H3 | snapshot; gate read receipt <id> | fx-customer-1 |
| E4 | en | fail | an amount above the available balance, but below available + held, was accepted | ok | as H3 | expected the refusal under Amount (reply <developer> 2030-01-13: held amounts are excluded); work/screenshots/APP-example01-E4-held-accepted.png; gate read receipt <id> shows the request; not repeated: it moves money | fx-customer-1 |
| V1 | en | pass | the new request is listed after reopening and in a second tab | ok @375 | settled in both tabs | snapshot | fx-customer-1 |
(… the ar rows of H2, H3, E1 to E4 and V1, and the rows of E5 to E9, are cut …)

### Findings (from the visual and skeleton checks)
- F1 — H1, ar, 375×812, fx-customer-1, refusal message shown: the last word of the message is cut at the dialog edge; work/screenshots/APP-example01-H1-visual-clipped.png; steps: sign in, open /ar Balance, Withdraw, amount above the balance, Send — fail (not repeated, because the steps press Send; the screenshot goes to the confirmation review)

### Identity
- fx-customer-1, state read back at 10:05 (receipt <id>); header proof at 10:06
- fx-customer-2, state read back at 10:20 (receipt <id>); header proof at 10:21
- guest, header proof at 10:18

### Journeys
- none run — the brief's J1 needs an Admin approval step that this run had no actor for; reported as blocked (test setup)

### Fixtures created
- account fx-customer-1, recipe account (state: kept)
- account fx-customer-2, recipe account (state: kept)
- withdrawal request <id> by fx-customer-1, case H3 (state: kept, listed in leftovers)
- withdrawal request <id> by fx-customer-1, case E3 (state: kept, listed in leftovers)
- withdrawal request <id> by fx-customer-1, case E4, which should have been refused (state: kept, listed in leftovers)

### Fixtures removed
- none

### Side findings
- none

### Notes
- H1 passed in both languages on its own Expected; F1 is a separate layout finding in Arabic at the narrow width.
- E4 has a written source, the developer's dated reply, so it is a fail and not a question. It moves money, so it was read back and not sent again.
````

## Android return

A mobile run in the return shape of [android.md](../android.md#9-return). Notice: one line per case and language, the
build recorded, a case blocked by its test setup reported as blocked, and a failure carrying its set of three.

````markdown
### Results — APP-example01
| Case | Platform | Lang | Verdict | Observed (one line) | Visual | Skeleton | Evidence | Actor |
|------|----------|------|---------|---------------------|--------|----------|----------|-------|
| H1 | Android | en | pass | refusal text under Amount, field marked, no new request listed | ok | first load — observable yes — settled into content | elements | fx-customer-1 |
| H1 | Android | ar | pass | Arabic refusal text under Amount, field marked | F1 | as en | elements | fx-customer-1 |
| H3 | Android | en | fail | after a correct amount the message stayed and no request was created | ok | list reload — observable no — settled into the old content | expected the message cleared and a new request listed (card AC3); work/APP-example01/H3/<time>-android-after-send.png, .elements.txt and .build.txt; gate read receipt <id> shows no request | fx-customer-1 |
| E1 | Android | en | pass | not signed in: the Balance tab asks to sign in | ok | N/A | elements | guest |
| E2 | Android | en | blocked | the second QA account could not be built | — | — | registration answered 429 twice; test setup, no bug | not executed |
(… the ar rows of H3, E1 and E2 and the rows of H2, E3, E4 and V1 are cut …)

### Builds
- Android: com.example.app.staging 1.4.0 (57), device emulator-5554; latest Staging build per the card's comment of 2030-01-14

### Findings (from the visual and skeleton checks)
- F1 — H1, Android, ar, emulator-5554 (medium_phone), fx-customer-1, message shown with the keyboard open: the Send button is hidden under the keyboard and the sheet does not scroll; screenshot <path>; elements <path>; build <path>; steps: sign in, Balance, Withdraw, type an amount above the balance, Send — fail (not repeated, because the steps press Send; the evidence set goes to the confirmation review)

### Identity
- fx-customer-1, state read back at 10:05 (receipt <id>); profile-screen proof at 10:07, Android
- guest, profile-screen proof at 10:31, Android

### Journeys
- none run — the brief's J1 needs an Admin approval step that this run had no actor for; reported as blocked (test setup)

### Fixtures created
- account fx-customer-1, recipe account (state: kept)

### Fixtures removed
- none

### Side findings
- none

### Notes
- E2 is blocked by the test setup, not failed; it needs a run once a second account exists.
- H3 was not repeated: it sends a withdrawal, a write that moves money. The outcome was read back through the gate (no request exists) and goes with the evidence to the confirmation review. The actor check passed (verified, funded).
````

## Result case blocks

Two filled case blocks of a [result file](reporting.md#test-cases-in-detail), API then web.

````markdown
### 3. Can a customer read one of their own orders by its id? ✅ PASS
- **In plain words:** this is the exact request that used to fail.
- **Call:** `GET /orders/{id}`
- **Data sent:** none
- **Sent as:** customer (the customer who owns the order)
- **Expected:** the order comes back — source: card AC2
- **What happened:** `200` — the order with status "paid"
- **Receipt:** <receipt id or path>
- **Type:** happy path

### 3. Does the refusal show under the Amount field? ✅ PASS (English) · ✅ PASS (Arabic)
- **In plain words:** asking to withdraw more than the balance must explain itself where the mistake is.
- **Screen and action:** Balance → Withdraw → an amount above the balance → Send
- **Where:** Web, Chrome   ← mobile: Android, <device>, app <version (build)>
- **Signed in as:** fx-customer-1 (a verified customer with a funded balance)
- **Expected:** the reason appears under the Amount field and the field is marked — source: card AC1
- **What happened:** the reason appeared under the field; no request was created
- **Visual check:** English: nothing clipped or overlapping at either width. Arabic: F1, the message is cut at the narrow width
- **Loading check:** the balance list showed its placeholder, then settled into the entries
- **Type:** happy path
````

## Coverage matrix

The filled matrix of a [result file](reporting.md#coverage-matrix), for the web run above. E5 to E9 are the rows the design sample cuts:
E5 is a double submit, E6 a real payout.

| Area | Cases | Result | Why not executed |
|---|---|---|---|
| Happy path | H1–H3 | ✅ | — |
| Access (guest, account without the right) | E1 | ✅ | — |
| Another account's record | E2 | ✅ | — |
| Boundaries / validation | E3 | ✅ | — |
| Money (before, movement, after) | H3, E4 | ❌ | E4: a held amount can be withdrawn |
| State variations | V1 | ✅ | — |
| Journeys | J1 | ⏸ | the Admin approval step has no prepared actor |
| Concurrency / double submit | E5 | ✅ | — |
| Languages (English, Arabic with RTL) | every case in both; E5 in English only | ❌ | F1 in Arabic. E5: a double submit, no language can change it |
| Visual check | every case | ❌ | F1 |
| Loading skeleton | every case | ✅ | — |
| Platforms | Web, Chrome | ✅ | — |
| Network / reload / back | V1 | ✅ | — |
| Risks touched | RK-01 (E4), RK-14 (F1) | ❌ | — |
| Needs a human | E6 | not run | a real payout to a bank account |

## Bug comments

The five-section body in its three forms, the same for a comment, a linked card or a subtask, by
[reporting.md](reporting.md#bug-comment). Use confirmed facts and evidence in
real reports. Placement, status, priority and assignment stay outside the report.

### API

```markdown
## Title
A customer can read another customer's withdrawal request

## Description
A signed-in customer asks for a withdrawal request that belongs to someone else, and the server returns it with the amount and the bank details. Any account can read other people's money requests by trying ids.
Original card: APP-example01. Related finding: the card is about the refusal message, not about who can read a request.
Environment: Staging.

## Steps to reproduce
1. As a customer (QA account), `POST /balance/withdrawals` with body `{"amount":100}` → capture `requestId`.
2. As a second customer (another QA account), `GET /balance/withdrawals/{requestId}`.
3. As the first customer, `GET /balance/withdrawals/{requestId}` to compare.

## Expected result
Step 2 is refused or answers "not found". Nothing of the first customer's request is returned.

**Source:** Standing isolation rule
> "An account sees and changes only its own records."

## Actual result
Step 2 returned **200** with the first customer's request: **amount 100** and the bank account's last digits. Step 3 returned the same record.
The second customer account is verified and is not the owner. Staging, 2030-01-15.
```

### Web

```markdown
## Title
The reason for a refused withdrawal is cut off on a phone-size window in Arabic

## Description
A customer asks to withdraw more than the balance on the Arabic site. The reason appears under the Amount box, but on a narrow window its last words are cut at the edge of the dialog and cannot be read. The customer does not know why the request was refused.
Original card: APP-example01. Related finding: the reason is now shown under the field, but it is cut in Arabic.
Environment: Staging.

## Steps to reproduce
1. Sign in as a customer (QA account) on https://staging.example.com/ar
2. Make the browser window phone-size (375 wide).
3. Open Balance → press Withdraw.
4. Type an amount above the available balance and press Send.
5. Look at the message under the Amount box.

## Expected result
The whole message is readable inside the dialog, on one or more lines.

**Source:** Standing visual rule
> Clipped text or fields, unintended sideways scroll, overlapping controls, unreachable actions, untranslated text and raw translation keys are defects.

## Actual result
The message is shown on one line and **cut at the dialog's left edge**; the last words are not visible and the dialog does not scroll sideways. In English at the same width the message wraps and is fully readable.
Staging, 2030-01-15. Screenshot attached.
```

### Mobile

```markdown
## Title
After fixing the amount, the withdrawal request is not sent and the error stays

## Description
A customer types an amount above the balance, sees the refusal, corrects the amount and taps Send again. Nothing happens: the old error stays and no request is created. The customer cannot withdraw without closing the screen and starting over.
Original card: APP-example01. Related finding: the reason now shows as asked, but it does not clear.
Environment: Staging.

## Steps to reproduce
1. Open the product Staging app on Android and sign in as a customer (QA account) with money in the balance.
2. Tap Balance → tap Withdraw.
3. Type an amount above the available balance and tap Send. The refusal shows under Amount.
4. Change the amount to a value below the balance and tap Send.
5. Look at the Amount field, then open the withdrawals list.

## Expected result
The error disappears and the request is created and listed.

**Source:** Card "Balance: show the refusal under the amount field…" › Acceptance criteria › bullet 3
> "Correcting the amount and sending again clears it and the request is created."

## Actual result
The error **stayed under the field** and the withdrawals list shows **no new request**. A read of the account's withdrawals confirms nothing was created.
The customer account is verified and funded. Seen on Android. iOS was not checked. Staging, 2030-01-15. Screenshot attached.
```
