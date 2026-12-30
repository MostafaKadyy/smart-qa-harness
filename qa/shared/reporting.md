# Reporting: verdicts, the result file and bugs

All paths are from the repo root. Filled-in samples: [examples.md](examples.md).

## Verdicts

Take the first line that fits:

| Verdict | When |
|---|---|
| **FAIL** | at least one confirmed happy-path failure |
| **BLOCKED** | no confirmed happy-path failure, and a required case is blocked or did not run, or the proof is inconclusive. A stale or unknown mobile build is BLOCKED. Its confirmed edge failures and findings are still reported and drafted |
| **PARTIAL** | every required case ran, the happy paths passed, and at least one edge failure or finding is confirmed |
| **NEEDS-DEV** | no confirmed failure, but at least one case that ran has no written source for its expected result. No bug draft; the report lists each question |
| **PASS** | every required happy and edge case ran and finally passed, with no confirmed failure or finding and no unresolved error. Name a `flaky-pass` explicitly |

Used for a card that was parked or cannot be proven by us: **NEEDS TESTER** (it can be verified, but by a person: a real
payment, a real inbox, a physical phone), **UNCLEAR** (evidence too thin, or no surface), **NON-TESTABLE** (nothing
observable on Staging). NEEDS TESTER is not a blocker: pair it with numbered steps for the QA lead in plain English: what
to do, where to stop, what to tell us afterwards.

- A card on several surfaces takes the worst verdict of its surfaces.
- In a FAIL or PARTIAL card, `needs-dev` cases stay in the report as questions, never in a bug draft.
- **Actor check before a FAIL.** A refusal, a hidden control or a missing screen is a FAIL only once the account used is
  shown to be allowed: signed in, email and phone verified, the owner, a funded balance, a saved address, the Admin
  permission the route names. Say it in plain words: "The customer account is verified and owns this order." If it lacked
  something, the case is BLOCKED (test setup) and never counts toward FAIL or PARTIAL.
- **Written source before a FAIL.** A mismatch with no [valid source](rules.md#expected-results) is NEEDS-DEV with a
  question.
- Never a guessed PASS. Anything unverifiable is NON-TESTABLE or NEEDS TESTER with an exact developer question. Zero
  failures is not a PASS when required cases did not run.

**`flaky-pass`.** Keep both attempts when a failed case passes its clean retest, write `flaky-pass`, and use the table
above.

## Result file

One file per card **and surface**. Never overwrite another surface's file; keep earlier evidence.

| Surface | File |
|---|---|
| API | `results/<CARD>.api.md` |
| Web | `results/<CARD>.web.md` |
| Android | `results/<CARD>.android.md` |
| iOS | `results/<CARD>.ios.md` |

Result files are local, never committed. The QA lead reads the file, then decides what goes to the tracker. **Assume the reader is not an engineer:** they
know the product, not the code.

Two rules matter most:

1. **Plain words in the prose,** a sentence a provider could read out loud. Technical strings appear only as quoted
   literals inside evidence (an error message, a status, a response field), never as the way you explain something.
2. **Every case shows its receipt:** what was done (the request, or the screen and the action), the data, and which
   account did it. Without those it is a claim, not evidence.

No [secret](rules.md#secrets) goes in: name roles and actor names only, and nothing copied from `secrets/`.

### Sections, in this order

```
# <CARD> — <plain-language title of the real problem>

Verdict: PASS | FAIL | PARTIAL | BLOCKED | NEEDS TESTER | NEEDS-DEV | UNCLEAR | NON-TESTABLE
Depth: FAST | FULL COVERAGE — <the design's reason> · Surface: API | Web | Android | iOS

## Bottom line
## ملخص الكارت (بالعربي)
## Summary in plain English
## Where I tested
## Test results at a glance
## Test cases in detail
## Findings from the visual and skeleton checks   ← API files write "Not a UI surface"
## Journeys                                       ← API files write "No journeys in this scope"
## Coverage matrix
## What was not tested
## Questions for the developer      ← only when something is unproven
## What I changed on Staging
## Tracker
## ملاحظات جانبية                   ← side findings; "none" when there are none
```

`Verdict:` is alone on the third line and `Depth:` is on the fourth, so that a person or a script finds them at once. Never
reword the verdicts. The two Arabic headings and their text are for `explainIn: "ar"` in `qe.config.json`; for another language
translate them, and write both sections in that language. The
**title** says what broke or what is new for a human ("A customer could not tell why a payment was refused"), not the
card's own name verbatim.

- **Bottom line.** Two or three lines: the verdict and the single strongest proof.
- **ملخص الكارت (بالعربي).** The blocks of [card-brief.md](card-brief.md#explain), in order: الوضع، الغلط، ليه ده غلط،
  النتيجة، الإصلاح. When the card is blocked or only partly provable, go on with ليه مقدرتش أختبره، الإثبات، إيه اللي
  ناقص، إيه اللي جهزته، ضمانات السلامة، الحاجة الوحيدة اللي مش هتتختبر. Do not translate product terms, and add none
  the explanation does not need. This section is longer than the English one: the QA lead reads it first.
- **Summary in plain English.** Three to five lines, the same content, no jargon at all.
- **Where I tested.** A two-column table: Environment (Staging, with the address or "the Staging app") · Surface
  (browser for Web, emulator for Android, simulator or device for iOS) · Accounts
  used (by role; the data is synthetic; only accounts a gate receipt or a verified sign-in proves, the others as "a
  request was tried, its result is not known" or "planned, no proof of use") · Languages (a case run in English only is named, with why) · Date · Models. A
  mobile file states the installed build and that it was confirmed as the latest Staging build, or that the build was
  the blocker.
- **Test results at a glance.** One row per case and language (`H1-en`, `H1-ar`, …), and per platform on mobile:
  number, what was checked in plain words, ✅ PASS / ❌ FAIL / ⏸ BLOCKED / ❓ NEEDS-DEV. Nothing else.
- **Findings.** One line each (`F1, F2…`): the screen, the width or device, the language, the actor, what is wrong in
  plain words, the evidence path, the steps to see it again, and its outcome (confirmed on retest / not confirmed /
  developer question). None: `No findings: every case's visual and loading checks were clean`. Never leave this section
  out on a UI surface.
- **Journeys.** One block each: the goal in plain words, then the steps in order with screen, actor, what was done and
  ✅ / ❌ / ⏸, and the evidence of a failing step. A journey's result is its worst step. Planned but not run: say which
  and why. FAST: `No journeys: fast design`.
- **What was not tested.** Every blocked, skipped or unplanned case with its reason and what would unblock it; every
  `developer verification` requirement; the card's other surfaces. `Everything planned was run` only when true. Never
  leave it out.
- **Questions for the developer.** Numbered, exact, answerable: what you tried, what you observed, the one thing you
  need. Never "please clarify". Every `needs-dev` case has its question here.
- **What I changed on Staging.** A small table: what was created or changed (accounts, products, orders, payment
  movements, an Admin setting), by which actor and recipe, removed or left. State that the protected records were not
  written and that no real customer data, payment or funds were used. A `wide` change names its revert and the
  read-back that proved it.
- **Tracker.** A card session writes `pending — main session`. The main session adds the verified changes, the exact
  status and the verification time; for local drafts, their paths and pending decisions. Tell an unchanged card from an
  unverified write.
- **ملاحظات جانبية.** Side findings seen but not tested (a console error, a crash dialog, an odd message): one line
  each, in the language of `explainIn`, with where. They never change the verdict.

### Test cases in detail

One block per case, the same lines every time. **API:**

```
### <n>. <the case as a question?> ✅ PASS
- **In plain words:** <why this case matters>
- **Call:** `<METHOD> <path>`
- **Data sent:** <plain words, or none>
- **Sent as:** <actor> (<what that actor is>)
- **Expected:** <result> — source: <where it is written>
- **What happened:** `<status>` — <the values seen>
- **Receipt:** <receipt id or path>
- **Type:** happy path
```

**Web and mobile** replace Call, Data sent, Sent as and Receipt:

```
### <n>. <the case as a question?> ✅ PASS (<language>) · ✅ PASS (<language>)
- **In plain words:** <why this case matters>
- **Screen and action:** <screen → control → what was typed → button>
- **Where:** Web, Chrome   ← Android, <emulator label>, app <version (build)> · iOS, <simulator or device label>, app <version (build)>
- **Signed in as:** <actor> (<what that actor is>)
- **Expected:** <result> — source: <where it is written>
- **What happened:** <what the screen showed>
- **Visual check:** <in words, or the finding id>
- **Loading check:** <in words, or N/A>
- **Type:** happy path
```

- The heading is a **question** with its marker, so the headings alone read as the test plan.
- **Call**: the real method and path, as sent through the gate. Never a signature, a token or a device header.
- **Data sent**: plain words, not JSON ("an order id and an amount", "the same request twice"). Use a JSON block
  only when the exact shape is the thing under test.
- **Sent as / Signed in as**: the actor and what it represents: `provider (the record's owner)`, `customer-2 (another
  customer)`, `guest (not signed in)`, `admin`.
- **Expected**: with its source: the card, a named comment, or a `knowledge/SYSTEM.md` row id with its level.
- **What happened**: the real status and values, or what the screen showed. Trim long bodies to the fields that carry
  the argument. A failed case names its evidence: the receipt; the screenshot path; on Android the set of three
  (screenshot, element dump, build); on iOS the screenshot with the screen's text written out, and the build.
- **Type**: happy path / negative / edge case / state variation.
- A retested case shows both attempts; a `flaky-pass` says so.
- Every card shows at least the two fixed cases, or why they do not apply.

After the blocks, one or two sentences say **why these cases together prove the verdict**: which pair is the argument.

### Coverage matrix

`| Area | Cases | Result | Why not executed |`, with fixed rows so an area never reached is visible: Happy path · Access
(guest, account without the right) · Another account's record · Boundaries / validation · Money (before, movement,
after) · State variations · Journeys · Concurrency / double submit · Languages (each configured one, RTL included) · Visual check · Loading skeleton · Platforms · Network / reload / back · Risks touched · Needs a human.

- `Platforms` in a mobile file names this file's platform, and points to the other file (`iOS: see <CARD>.ios.md`).
- API files write `not a UI surface` in the Visual check, Loading skeleton and Platforms rows.
- `Result` is the worst case in the row: ✅ / ❌ / ⏸ / not run / not planned.
- `Why not executed` is mandatory for every row that is not ✅ or ❌: `not planned` with the designer's reason, `⏸` with
  the blocker, `not run` with what ran out. An empty reason is a missing answer.
- The matrix adds no verdict; it shows the verdict's edges. Sample: [examples.md](examples.md#coverage-matrix).

## Bug comment

A card session prepares the local draft, the same one wherever the bug will go. Read a [sample](examples.md#bug-comments) before
writing a new one.

### Where the bug goes

`tracker.bugAs` in `qe.config.json` is the project's normal place. The QA lead's word for one bug or card overrides it.

| `bugAs` | The bug is | Good when |
|---|---|---|
| `comment` | a comment on the original card | the card goes back to its developer with what is still wrong |
| `linked` | its own card, linked to the original | bugs are planned, assigned and closed on their own |
| `subtask` | a child of the original card | the original may not close before its bugs do |

- An additional defect found while testing a card follows the same setting, tied to **that same card**.
- A bug from [explore](workflow.md#explore) has no original card: a card of its own, with no link, whatever the setting.
- The setting is only a place. It authorizes nothing: every bug still needs the QA lead's yes ([Publishing](#publishing)).
- An edited description of the original card needs the QA lead's explicit request.

### Four checks before any draft

A draft needs all four, and carries the proof of each.

1. **Finish first.** Every case of the card has run. A case the failure made impossible is recorded as blocked by it.
2. **Actor check.** A refused or failed step is an account question first. Prove, through the gate, that the account was
   allowed: signed in, active, email and phone verified, the owner, a funded balance, a saved address, the Admin
   permission the route names. Keep the receipt. It lacked something and the step was expected to succeed → **not a
   bug**: fix the plan and run it again when that is safe. It held everything → a real failure; the proof goes in **Actual result**.
3. **Written source.** The expected result has a [valid source](rules.md#expected-results). **No source = not a bug; it
   is a question** for the developer or for the QA lead.
4. **Retest and confirmation.** A failure that is safe to repeat failed again on its clean [retest](workflow.md#retest). One
   that is not has its original evidence, the reason it was not repeated and its reconciled read-back. Both need a cold
   review that answered CONFIRMED. On mobile the evidence shows the recorded latest Staging build.

Never drafted as a bug: a `flaky-pass`, a blocked retest, a NOT CONFIRMED review, a fix that is not on Staging yet, a
fixture that could not be built, a stale or unknown build, a rate limit, a case that needs a human, a `needs-dev`
question.

### One bug per distinct defect

- Three unrelated defects are three drafts, each with its own steps and evidence. Two cases failing from one cause are
  ONE bug that lists both case ids. Never one draft per failing case.
- A failure in one language only, or a right-to-left failure, is a real bug. Say which of the configured languages show it;
  the same defect in several languages is one bug.
- A confirmed visual or loading-skeleton finding is a defect like any other. A side finding becomes a draft only when
  the main session decides so.
- First look for a card that already covers it (the original's links; a search by the title's key words). If one does,
  tell the QA lead and recommend using it. That is a sentence, not a write.
- **Compare with the original card.** Read its bug details and the QA comments that apply. Say in the draft whether this
  is a reproduction of the original bug or a related finding, and what differs, also in Description. Keep the current actual result
  separate from historical behavior.
- **The fix was never deployed to Staging** → say "this work is not on Staging", not "this fix is broken", and quote the
  developer's comment if it says so. That is a blocked card for the QA lead.
- **The card was openly waiting** on a human step or another card → report the blocker and let the QA lead decide.
- A defect outside the card's scope is still drafted for the original card, and placed by [the same setting](#where-the-bug-goes).

### The draft file

`work/<CARD>/bug-<N>.md`:

```markdown
<!-- not part of the card -->
Original card: <CARD> — <name>
Surface: API | Web | Android | iOS      Case(s): H3, V2      Case type: happy | negative | edge | finding
Relation: reproduction of the original bug | related finding — <what differs>
Checks: actor proof <receipt>, source <where>, retest <failed again at time | not repeated, reason and read-back receipt>, confirmation CONFIRMED — <reason>
Proposed placement: comment on <CARD> | new card linked to <CARD> | subtask of <CARD> | new card, no original.

---
<the five-section body, below>
---

## Local evidence (files on disk)
- <path> — <one line: what it shows>
```

The evidence list stays local. Attach only specifically authorized, sanitized files.

### The body: exactly five sections, in this order

English, simple words, short sentences. Nothing else is added.

```markdown
## Title
<The action and what went wrong, in plain words. No mechanism or ids.>

## Description
<2–4 lines. Who hits it, what they see, what it costs the customer, the provider or the product. The original card's reference
as the tracker shows it (never a harness id with an added prefix), the platform, role, state and preconditions that matter. For a release card: whether this reproduces the original bug or is a
related finding, and what differs from the historical behavior. The current observation belongs in Actual result.>
Environment: Staging.

## Steps to reproduce
<The API, Web or Mobile form below, with the test inputs.>

## Expected result
<What should happen. One or two lines.>

**Source:** <the exact place the expectation comes from>
> "<short exact quote from that place>"

## Actual result
<What was seen, exact. Wrong value in **bold**. Staging and the date.>
```

Put **Staging** in Description. Leave out browser names, versions, build numbers and execution details unless the QA lead
asks for them. For a card of its own, the Title is its name and the other four sections are its body. A request for the
text only returns the five sections and keeps the file local.

**Steps.** Every step is something a person can do by hand.

- **API**: one request per step, with method and path: ``As a provider (QA account), `POST /path` with body `{...}` →
  capture `recordId`.`` Short inline body or query, or "no body". Name who sends each step by role; a change of sender
  is its own step. Reuse captured values by name. Never write "signed request", a signature, token, device id or header
  value. Synthetic data only, never a protected record or a real person.
- **Web**: one mouse or keyboard action per step. The first step gives the address with its language part:
  `Sign in as a customer (QA account) on https://staging.example.com/en`. Name the label the user sees, not the component.
  A layout defect names the window width ("at a phone-size window, 375 wide") and the language.
- **Mobile**: tap, type, swipe, long press or the back gesture; no device command or script. The first step names the
  platform: `Open the product Staging app on Android and sign in as a customer (QA account).` A defect on both platforms is
  one bug that says so. On one platform, say which, and whether the other was checked and is fine or was not checked.
  Name the app language when the defect depends on it.

**Expected result.** The Source line is mandatory: it turns an opinion into a bug. Always follow it with a short exact
quote. Most to least preferred:

| Source | Write it as |
|---|---|
| The original card | `Card "<name>" › <section> › <bullet>` |
| A comment or reply on it | `<Name>'s comment on the card, <date>` |
| A confirmed decision | `Product reference <row id> (confirmed decision, <date>)` |
| A documented contract | `Product reference <row id> (documented)` |
| A standing rule | `Standing isolation rule: an account sees and changes only its own records.` |
| The standing visual rule | `Standing visual rule`, with the exact sentence of [screen-checks.md](screen-checks.md#visual-check). Only for the defects it names |
| The standing skeleton rule | `Standing skeleton rule`, with the exact sentence of [screen-checks.md](screen-checks.md#loading-skeleton-check). Only for the defects it names as `fail` |
| Any other visual or loading defect | The written screen requirement or product decision that applies, with its reference |

It must apply to the tested platform, role and state. Missing, ambiguous or contradicted: settle the expectation before
declaring a failure. A screenshot or observed behavior documents the actual result only.

**Actual result.** The status and the decisive part of the response, or the words on the screen, with the wrong value in
**bold**; Staging and the date; the affected platform on mobile; the actor check in one line ("The customer account is
verified and funded"); one line on a read-back that confirmed the wrong state. Numbers stay exact.

**Plain language.** A non-technical reader understands the title and Description without asking. Exact values live only
in Steps (API) and Actual result.

| Don't | Do |
|---|---|
| "The validation error is rendered in a transient toast and not bound to the amount input" | "The reason for the refusal flashes and disappears, and the Amount box looks fine" |
| "Non-owner can PATCH the record" | "A customer can change someone else's record" |
| "Duplicate order submissions on double tap" | "Tapping Order twice places the order twice" |

**Never in a bug:** any [secret](rules.md#secrets), a QA account's email or phone, real customer data, or a screenshot or
element dump that shows one; local file links or a list of evidence files; impact scores, a suspected code area, a root
cause or a severity label; progress or status notes.

## Publishing

Only the main session, only what the QA lead authorized for that card, through the tracker connector. A verdict or a draft
authorizes nothing. The general rules are in [workflow.md](workflow.md#authorized-changes). When you ask for the yes, name the place:
"a comment on SHOP-42", "a new Bug linked to SHOP-42", "a new Bug in the Web project". For an authorized bug:

1. Verify the original card's id, title and current status. Read the relevant comments and replies for duplicates and changed
   requirements. For any new card, also search the linked cards and the title's key words. A card that already covers
   it → stop and tell the QA lead.
2. Write it in the place that was authorized. Leave out the draft header, evidence paths and review notes.
   - **Comment:** exactly the five sections on the original card.
   - **Linked card or subtask:** in the original's project or list, of the type in `tracker.bugType` (for a subtask, the tracker's own
     child type when it needs one). The name is the Title. The body is Description, Steps to reproduce, Expected result and
     Actual result; Description names the original card. When the type has its own field for the steps (Azure DevOps
     `Repro Steps`), put the whole body there, because its form may not show a description. Give a
     subtask its parent in the create call when the tracker takes it there (Jira requires it); add a link right after. The original
     cannot have a child (it is a subtask itself) → ask the QA lead for another place.
   - **No original card (explore):** ask which project or list, and name it in the yes. Search it for duplicates, create the card
     there with the same type and body, and skip the original-card and link steps.
   - Leave priority, severity, assignee, sprint and labels as the tracker sets them. A required field you have no value for →
     ask the QA lead, never guess.
3. **Use the tracker's own format.** The draft is Markdown. ClickUp, GitHub and Linear show it as it is; Jira and Azure DevOps may
   need the connector's rich text, wiki or HTML form, by field. Headings, numbered steps, bold and the quote must survive.
4. Read it again. Verify the complete text is there once, in the right place and in the field's own format: tags in an HTML
   field and `##` in a Markdown field are correct; `##` in an HTML or rich-text field, or escaped tags, are wrong. For a new card also verify its type and that the link or parent shows from the original card. Wrong format →
   correct that same comment or card, never a second one. Save the result and the new card's id in the report and the ledger.
5. Any other authorized change (a link, attachment, field or status) is verified right after it is made. If a bug and a move
   were both asked for, verify the bug first.
6. Uncertain outcome → look before retrying: read the original card, and for a new card search its exact title. The card exists
   and only the link failed → add the link, do not create it again. Not found → search can lag: report it as pending, and
   create again only on the QA lead's new yes. Tell the QA lead which changes were verified and
   which are pending.
