# Screen checks: Web, Android and iOS

The checks every screen case makes, whatever the surface. The surface file says how to do them there: [web](../web.md#6-checks), [Android](../android.md#6-checks), [iOS](../ios.md#6-checks).
The visual check and the loading skeleton check are part of every case, not extra cases. All paths are from the repo root.

## Visual check

The case's `Visual · skeleton` cell names the area to look at.

1. Look at the control **with its surroundings** (the whole row, sheet, dialog, form or bottom bar), before, during and after the action.
   Do it at the widths your surface file names. A picture may be taken to look; that alone does not make it evidence.
2. Look for: clipped text or fields, sideways scroll that should not exist, overlapping controls, an action that cannot be reached,
   unexplained whitespace, a label or an amount that breaks its row. Look with long labels, empty and filled fields, and several badges or avatars.
3. By language:
   - every language: no untranslated text and no raw translation key (`section.button_label`);
   - right-to-left languages: mirroring is correct and no text runs the wrong way;
   - languages with long words (German, French, Turkish…): words that clip.
4. Write the result in words: `visual: ok`, or the finding. Never describe a picture you did not open.
5. Do not look twice at the same thing: a state already checked in this card, on the same surface, in the same language, at the same widths and with the same kind of data is written `visual: as H1`.
6. A suspected defect is a **finding** (`F1`, `F2`…), not the case's verdict. The case keeps the result of its own Expected.
   Record: the screen, the width or device, the language, the actor, the state that triggers it, the evidence path and the steps to see it again.
7. **Standing visual rule:**

   > Clipped text or fields, unintended sideways scroll, overlapping controls, unreachable actions, untranslated text and raw translation keys are defects.

   - It is the written source for those six: the finding is `fail`, and the report cites this rule.
   - Anything that may be intended (stacking, wrapping, truncation, spacing, wording, capitals) needs a card or design source for that screen, else `needs-dev`.

A failure in one language only is a real failure ([languages](rules.md#languages)).

## Loading skeleton check

Do this for each load the case triggers, on each screen, page and tab it visits: first load, tab change, filter, sort, refresh, next page of a list, retry.

1. Right after the trigger, look once. Was loading visible? A fast answer is fine: write `loading not observable` and go to step 2.
2. Wait for the settled state the cell names and confirm it: the right content for the current filter or tab, or the empty state, or the error state with its retry action.
   No placeholder is left, no placeholder lies over content, and no row from the previous filter or tab remains.
3. Write: `skeleton: <trigger> — observable yes/no — settled into <content | empty | error>`.
   Write `N/A: <why>` only when nothing loads asynchronously.
4. These are findings, recorded like a visual finding. **Standing skeleton rule:** a skeleton clears, and the screen settles into the right content, the empty state or the error state.
   - `fail`, and the report cites this rule: a placeholder still there after 10 seconds, placeholders over content, rows left from the previous filter or tab.
   - `needs-dev`, unless a card line or a design says the screen has one: no skeleton during a load you could see.

## Variations and journeys

A screen that works once, right after a fresh start, has shown very little. A full-coverage card carries two more kinds of work.
Both are required when the brief lists them. A fast design has neither; run what the brief lists.

**Variations** (`V1`, `V2`…) repeat a happy case while the state moves under the screen. The set for each surface is in its section 6.

- Use the id from the brief. Without a brief row, log it as `V<n>` with the happy case it varies and the variation's name.
- Report it in the results table like any case.
- No written source for its expected result: `needs-dev`, not `fail`.

**Journeys** (`J1`, `J2`…) follow one person's goal across two or more screens, or two accounts handing work to each other. The cases prove the screens; the journey proves the hand-offs.
Log a journey as one header line and indented step lines:

```
- 10:02 JOURNEY J1 — customer orders, provider confirms, customer sees the confirmed order
  - step 1 Product (fx-customer-1): place the order, confirm — pass, order shown as pending
  - step 2 confirm the order as fx-provider through the gate (receipt <id>) — pass
  - step 3 My orders (fx-customer-1), refresh: order confirmed — fail, list empty; <evidence path>
```

- Each step is judged like a case: `pass`, `fail`, `blocked` or `needs-dev`, with what was seen. A failed step gets evidence and follows [Retest](workflow.md#retest).
- The journey's verdict is its worst step. A failed step ends neither the journey nor the card.
- A second account's step that the card is not about may be done through the gate or a recipe. Say so in the step.
- Switch identity exactly as the surface file says. Never reuse a stale session.

## Before changing a record

Before you press delete, edit, save, submit, buy or pay on a record (an order, a document, an address, an account):

1. Read the record's name and id on the screen.
2. Go on only when this run created it (it is in the run log) and it is not a [protected record](rules.md#hard-limits).
3. Otherwise the case is `blocked`: "would touch pre-existing data".

These are `blocked` with the reason even when a case asks for them: a write to a protected record, a change to a record this run did not create, anything on production, a real payment, any tracker write.
Money moves only between QA accounts, in the sandbox.
An uncertain write (a timeout, a tap whose result never showed) is never repeated blindly. Read the state back through the gate first.
Restore what is cheap to restore. Never "clean up" data you did not create. What you could not remove goes in one line in `state/leftovers.md`.

## Evidence on a screen

- A verdict comes from what the screen **says** (its text and elements), not from a picture. A picture shows that a defect is present, never that none is.
- A passing case gets no saved picture. Its evidence is what you read, in words, with the actor, the language and the time. Write what you saw, not what you expected.
- A message that disappears by itself (a toast) is weak proof. Reload or reopen the screen and check that the change is still there.
- When a case says a record changed, read it back: on the screen as the other account, or through the gate.
- A fail or a finding needs its evidence **before anything else is pressed**: what you did, what you expected, what showed, and the files your surface file names. A fail without evidence is worthless.
- Describe the picture in words too, so the report stands for a reader who never opens the file.
- A before/after pair only where the defect is a change. Two pictures, no more. Never take pictures to poll.
- No secret and no private data in evidence, logs, labels or file names: no password, code, token, cookie, signature, account email or phone, no customer's data, and of a real phone no UDID, serial, IMEI or device name ([secrets](rules.md#secrets)). Name accounts by actor. A picture or dump that shows one is not kept; take it again without it.
- Never invent or edit a proof, a receipt or a screenshot. Nothing from `secrets/` is copied into a file.

## Before any fail

The gates every surface shares (the actor, the written source, the build), when a case may be repeated and when not, and the cold confirmation are in [workflow.md, Retest](workflow.md#retest). On a screen, check these first:

1. **Right account?** The screen shows the actor you think is signed in. If something was refused, hidden or missing, read the account's state through the gate (verified email and phone, owner of the record, balance, address) and put the receipt in the evidence.
   If the account lacks what the flow needs, the case is `blocked`: "test account lacks <state>". It is a test-setup error, not a product defect, and gets no bug draft.
2. **Right data?** Read the fixture back. A fixture that is missing or cannot be built is `blocked`, never a product failure.
3. **Too early?** A read taken while the screen is still loading is not a fail. Wait for the settled state and read again.
4. **Written expected result?** The [standing visual rule](#visual-check) and the [standing skeleton rule](#loading-skeleton-check) are two, for the defects they name. When the case's Source is `none — dev question`, an OBSERVED or COLLECTION row or a GAP, or you cannot point to where it is written, the verdict is `needs-dev` with the question. Never `fail`, never a bug draft.
5. **Product reason or environment reason?**
   - Product: a control is missing, the page or app shows an error or crashes, against the case's Expected. That is a `fail` with evidence.
   - Environment: a rate limit, Staging down, the gate answering 5xx, no session, a dead device, a missing tool, a gesture the tool cannot do. That is `blocked` with the reason.
   - A rate-limit answer ("too many requests") is environment trouble unless the card is about the limit: wait 3–5 minutes, retry once, then `blocked`: "rate-limited". An uncertain write is read back first.

**A failure never ends the card.** Run every later case that can still run. One that the failure makes impossible is `blocked` by it, with the failing case's id.
Zero failures is not a pass when a required case did not run.
