# Web cards

How to design and run one card on the website of the test environment. Commands run from the repo root.
Rules for every surface: [rules.md](shared/rules.md). Checks for every screen: [screen-checks.md](shared/screen-checks.md).
The tester runs cases; it does not design them, and it never writes to the tracker.

## 1. Before you start

**You need:** the brief (`briefs/<CARD>.web.md`) or the design (`work/<CARD>/cases.web.md`), the depth, the actor and state of each case, the fixture plan, the fixtures already built, the languages and the browser.

In this order:

1. **Live line.** `node tools/live.mjs <CARD> start <model-id> "<card title>" --surface web`. More: [live lines](shared/backend.md#live-lines).
2. **Resuming a card?** Read `work/<CARD>/run.md` first, claim the fixtures it lists again, and read each one back.
3. **Claim the browser.** Cards on one machine share one browser session, so one card holds it at a time:

   ```sh
   node tools/claims.mjs claim <CARD> --type browser-identity --mode write
   ```

   Exit 3 means another card holds it. Do the work that does not need it, wait, then claim again. Hold it until the last case and the cleanup.
4. **Claim every record a case writes**, before the write. Claim every account you sign in, always with `--mode write`: two cards never use one signed-in account at the same time, not even to read. Commands and modes: [claims](shared/backend.md#claims).
5. **Write the identity plan** at the top of `run.md`: for each case the actor and the state it needs.
6. **Read each actor's state back** through the gate before its first case and note the receipt in `run.md`.

**Files of a card**

| Path | Content |
|---|---|
| `briefs/<CARD>.web.md` | the brief |
| `work/<CARD>/cases.web.md` | the design |
| `work/<CARD>/run.md` | the run log, identity plan on top |
| `work/screenshots/` | screenshots of the browser tools |
| `results/<CARD>.web.md` | the result file |

Each card writes only its own files.

## 2. Tools

**Hosts.** Only the `web` hosts of `qe.config.json`. A production host is never opened, not even to read. The browser tools do not enforce this list: check the address before you open it and after every link that leaves the page. A card that can only be proven on production is `blocked`.

**Ids.** `<PREFIX>-<id>` is a card and `EX-<n>` an explore run. Case ids are letters and digits: `H1`, `E2`, `V1`, `J1`.

Two servers in `.mcp.json`, both headless, both starting at 1440×900 with an empty session:

| Server | Tools | Use |
|---|---|---|
| `playwright` | `mcp__playwright__browser_*` | Chrome, the default |
| `playwright-safari` | `mcp__playwright-safari__browser_*` | a case that says `browser: Safari` |

- Safari here is WebKit, the Safari engine, not the Safari app. Saved-password autofill and real iPhone hardware are not covered. Check a Safari-only failure in Chrome before you report where it happens. Write the browser in the case row.
- Never use `browser_evaluate`, `browser_run_code_unsafe` or any other tool that runs code. A verdict never comes from injected JavaScript.

**Limits of the tools (not product bugs)**

- A wait inside the browser tools is short. For a longer one, such as an expiry, wait outside the browser, then reload.
- Timers run on the server's clock. Read the result back after the wait.
- The browser cannot prove that an email, SMS or push arrived, that a bank took a payment, or what is in server logs and queues. These are developer-verification gaps, not cases.
- A case that needs a request to be intercepted, mocked or blocked is `blocked (tooling)`.
- The web tools do not know the [protected records](shared/rules.md#hard-limits): never start a write on one.

## 3. Fixtures and actors

**Data** is built by the [fixture recipes](shared/backend.md#fixtures), never by clicking through setup pages, unless the case is about that page. Read a new fixture back before the browser test starts. Write each fixture (kind, id, actor, recipe step) into `run.md` the moment it exists, before you use it, and claim it. A destructive case gets a fresh one.

**Actors.** An actor is a QA account registered by name; `guest` is a signed-out browser. The Admin API actor is never signed into the website as a user. What a person may do depends on the account's state, so a case names the actor **and** the state: [actors](shared/backend.md#actors).

- Use the actor the case names, never a stronger one. "Another account's record" needs two real QA accounts.
- A case that names no actor or state is `blocked`: "case names no actor or state — brief needs fixing".
- A wrong starting state is fixed with the recipe that builds it, or the case is `blocked` (test setup). It is never a product failure.

**Sign an actor in** on the site's own sign-in page. The values live in `secrets/browser.env` as `CUSTOMER_EMAIL`, `CUSTOMER_PASSWORD` and so on. Type the **name** (`CUSTOMER_PASSWORD`) into the field: the browser server replaces it with the value, so the value enters no prompt. A name with no value there → that actor's cases are `blocked` ("browser sign-in not prepared"); the QA lead fills the file. Take no screenshot of a filled sign-in form.

**Switch identity** by signing out, then `browser_close`, then opening the page again and signing in. An old tab keeps the old session; never trust one.

**Prove the identity before an actor's first case:** open the site, reload, and record in `run.md` what the header shows, as the actor name, never an email or a phone. Still wrong after one more sign-in: that actor's cases are `blocked`, "browser session not established".

## 4. Design

For the designer. The depth, the FAST rules, the full method, the sources and the review are in [case-design.md](shared/case-design.md). This section adds what is specific to the website.
Input: the card's evidence, `work/<CARD>/evidence.md` (no tracker, no search for more), and the card's module and shared rows in `knowledge/SYSTEM.md`. Output: `work/<CARD>/cases.web.md`. The designer runs nothing and writes no verdict and no explanation.
In full coverage, also read earlier work on the card: `cases*.md` in its work folder, its brief and its result file. Never overwrite an earlier design; write to the path you were given.

**Rules for a website case**

- Steps are doable by hand with mouse and keyboard. No hidden cookie, script or direct API call in a step. Write each step in the plain form [Retest](shared/workflow.md#retest) accepts: a case is repeated only when every step is one plain reading action. The language is changed with the site's control or the language part of the address.
- Each case names its actor (`guest`, `provider`, `customer`, `customer-2`, `fx-customer-1`) and the state its expected result depends on. A case that compares two accounts gives each its own state. If the evidence does not say what state is needed, it is a dev question, not an assumption. A case about sign-in, registration, a password or a code says in its Preconditions that it types them.
- Every case says `lang: all`, or `lang: one — <why>` where the shared rule allows it.
- Chrome is the default. When the card names Safari, write `browser: Safari` in Preconditions.
- Write an expected result the tester can observe: page text, a wait, the console, the network list, a screenshot for a defect. "Exactly one save request" and "no request before the confirm" are valid, read from the network list (route and status only). Write about the logical operation: a read can appear there as a POST.
- `visual:` names the row or area, not "the page", at 1440×900 and 375×812. `skeleton:` names the load and what it settles into, or `N/A: <why>`.
- When a requirement is a stored value, an amount or a refusal, say under `Proven better by API` (FAST: `Not run here`) which route proves it, and keep the page case for what the person sees.

**FAST output**

```
# <CARD> — Test cases (fast)
Depth: FAST — <why no full-coverage rule applies>
Environment: <Staging web, actors used, languages, browser>

### Happy path
| # | Case | Preconditions (actor + state + data + lang) | Steps | Expected | Visual · skeleton | Source | Priority |
|---|------|----------------------------------------------|-------|----------|-------------------|--------|----------|
| H1 | … | customer, verified, balance funded; lang: all | 1. … 2. … | … | visual: amount row at 1440 and 375 · skeleton: the list on first load | card AC1 | P1 |

### Edge cases
| # | Case | Type | Axis | Preconditions | Steps | Expected | Visual · skeleton | Source | Priority |
|---|------|------|------|---------------|-------|----------|-------------------|--------|----------|
| E1 | … | negative | access | guest | … | … | … | card AC2 (a guest sees the sign-in prompt) | P1 |
(at most five rows; E1 = blocked role or guest, E2 = another account's record)

### Open questions
- <what the card does not say>, or "none"
### Not run here
- <developer verification / needs a human>, or "none"
```

**Full coverage: what the design must hold**

- `H`: one per acceptance criterion, at least 3 unless the card has fewer.
- `E`: the floor first, then what the "always ask" list and the risk list add; at least 6, no upper limit. A card too small for 6 says so in one line. `Axis` is `boundary`, `missing/invalid`, `access`, `another account`, `state`, `repeat/timing`, `interrupted flow`, `language`, `money`, `regression` or a risk id (`RK-09`). `Type` is `negative` (must be refused or stay unchanged) or `edge` (unusual but allowed).
- `V`: for every happy case, `reload` and `second tab` always (one row may hold both), plus each other variation of section 6 the page can show; `double submit` on the control that starts the feature. The source is the happy case's.
- `J`: at least one journey with one expected result at the end. A card that touches one read-only page may have none; write why.

**Full-coverage output**

```
# <CARD> — Test cases (full coverage)
Depth: FULL COVERAGE — rule <n>: <one line from the card>
Environment: <Staging web, actors used, languages, browser>

### Requirements
- R1: <condensed requirement> (card AC1)
- R2: … (comment <author> 2030-01-10)

### Happy path
(the FAST columns)

### Edge cases
(the FAST columns)

### State variations
| # | Varies | Variation | Steps | Expected | Visual · skeleton | Source | Priority |
|---|--------|-----------|-------|----------|-------------------|--------|----------|
| V1 | H1 | reload | after H1's save, open the same address again | the saved value is still shown | … | card AC1 | P1 |

### Journeys
| # | Goal | Steps (page · actor → action → expected) | End expected | Visual · skeleton | Source | Priority |
|---|------|------------------------------------------|--------------|-------------------|--------|----------|
| J1 | … | 1. Product · customer → place the order → listed as pending 2. Orders · provider → confirm 3. My orders · customer → reload | the order is confirmed | … | card AC2 | P1 |

### Floor
| Floor axis | Cases | or n/a: why the card does not touch it |
|---|---|---|
(one row each: Acceptance criteria · Boundary values · Missing / null / wrong type · Access (allowed, guest, account without the right) ·
 Another account · State · Wrong state · The opposite · Concurrency · State variation · Languages, RTL and long text ·
 Money · Network · Visual check · Loading skeleton · Regression · Risk list · Journey)

### Could each happy case fail
- H1 — Before the change: <what the page showed> · Fixture separates them by: <what in the data makes old and new differ>

### Coverage
- R1 → H1, V1, E2
- R2 → developer verification: <what to check> (NX)
- Risk list: RK-02 → E5; not applicable: the rest
- Numbers: requirements 5 of 6 (R5 not coverable: real payment); boundaries 2 of 2; outcomes 3 of 3; states n/a; languages 2 of 2; factors n/a

### Earlier cases
| Old id (file) | New id | Note |
|---|---|---|
| E9 (`cases.md`) | E11 | kept |
("none: first design of this card" when nothing earlier exists)

### Proven better by API
- <requirement or case id> — <route and what its response proves>, or "none"
### Needs a human
- <case ids> — why (real payment, real inbox, real phone, `blocked (tooling)`), or "none"
### Dev questions
| # | What to try | What to record | Question for the developer |
|---|---|---|---|
(or "none"; these are not cases and do not count toward the minimums)
### Not coverable
- <case ids or requirement> — why (only a developer can seed it, production only, a wait with no shortcut), or "none"
```

Keep the `H`, `E`, `V`, `J` ids and the column names exactly: the reviewer and the tester read them. No email, password, token or code in the file.
Reply `DONE <path>`, the Depth line, and one line of counts (H / E / V / J / questions / needs a human), with the risks covered in full coverage.
Evidence missing or empty: `BLOCKED <path> not found`. Title only: design what it supports and name the missing criterion. Path not writable: `DONE (inline)` with the tables. An example: [web cases](shared/examples.md#web-cases).

## 5. Run

- Run the cases in the order given: happy path, edge, variations, journeys.
- Before each case: `node tools/live.mjs <CARD> tc <TC-ID> running "<case title>"`. Right after it: `… tc <TC-ID> done` or `… tc <TC-ID> failed`. There is no blocked status; a blocked case is recorded in the result file only.
- **Languages.** Use the site's own language control or the language part of the address. A `lang: all` case runs once in each configured language and gets one result line and live id each: `H1-en`, `H1-ar`. `lang: one` runs once. A signed-in page may save its language on the account: claim that account with `--mode write` and finish on a page in the main language.
- **Verdicts come from the page as read** in the snapshot: an element appears, a row updates, a message's text, a list refreshes. The console and network lists support it. After a toast, reload and check the change is still there.
- **Wait before judging.** Use `browser_wait_for` on the expected text. Right after a navigation an empty search means "not loaded yet".
- **Read the page only when your next step depends on it.** Every snapshot returns the whole page. Always take a full one for: proving identity, the record read before a delete, edit, save, buy or pay, the observation a failed case rests on, and the first load of a page new to this run. Budget: about 6 reads a case. Past 15 you are polling: say what you are trying to see and take one read that shows it.
- Before any control that changes a record, do [the record check](shared/screen-checks.md#before-changing-a-record).
- **Side findings.** Before every `browser_close`, read the console errors once. Page errors, console errors and 5xx lines go into `run.md` (first line only, no query string, token, email or customer data) and under `### Side findings`. They never decide a case.
- **A sign-in, registration or code card** types secrets as part of its cases: use names from `secrets/browser.env`, save no screenshot of a filled form, and delete a recording that shows a value.
- **Finish the card:** sign out, `browser_close`, then

  ```sh
  node tools/claims.mjs release <CARD> --all
  node tools/claims.mjs check <CARD>          # must say it holds nothing
  node tools/live.mjs <CARD> end <VERDICT>
  ```

`run.md` is the raw log, with times: claims, the identity plan and proofs, fixtures as they are created, and per case the id, language, actions, what was seen, the two checks and screenshot paths. Example: [run log](shared/examples.md#run-log).

### Exploring

The run, its charters and its report are in [workflow.md, Explore](shared/workflow.md#explore). In the browser:

- Write the charter and its rule into `work/EX-<n>/run.md` before the first action. Each distinct observation is a case, `X1`, `X2`…, with its actor.
- Stay on the charter's page and risk. A lead outside it goes under `### Not reached`.
- Prefer the cheapest look that can show the risk: an empty list, the last page, a second tab, a guest, another account's id, a double click, a right-to-left page, the narrow width.
- At least half the page reads go to journeys. Stop a charter at about 40 reads, or once its risk is covered.
- A mismatch is `fail` only with the charter's written rule, after the [checks](shared/screen-checks.md#before-any-fail) and [Retest](shared/workflow.md#retest); otherwise `needs-dev`.
- Return the section 9 table as `### Results — EX-<n>`, the risk id first in each Observed cell, then `### Not reached`.

## 6. Checks

Every case gets the [visual check](shared/screen-checks.md#visual-check) and the [loading skeleton check](shared/screen-checks.md#loading-skeleton-check). On the web:

- **Widths: 1440×900 and 375×812.** After the case's main state change, take one screenshot of the named area with its surroundings, `browser_resize` to 375×812, take the same frame, and go back to 1440×900.
- `browser_take_screenshot` returns only a link. Open the file before you say anything about it.
- Write `visual: ok @1440, ok @375`, or the finding with its width.
- Name a finding's picture `work/screenshots/<CARD>-<case>-visual-<slug>.png`. Delete frames that show nothing wrong.
- Skeleton: look once with `browser_find` for the placeholder or the first content, then `browser_wait_for` the settled state.

**Variations** (what they are for: [variations and journeys](shared/screen-checks.md#variations-and-journeys)). Run the brief's rows; without them, at least `reload` and `second tab` for every happy case that changes data.

| Variation | How | Pass means |
|---|---|---|
| reload | open the same address again after the action | the saved value is still there |
| second tab | `browser_tabs`, same actor, same page | after its own reload it shows the change; no stale copy silently overwrites it |
| back button | `browser_navigate_back` right after the save | the previous page agrees with the save; nothing is sent again |
| sign out, sign in | sign out in the page, then sign in again | the change survived; nothing cached from the old session shows |
| interrupted | start the action, leave half-way | nothing half-saved, no phantom row |
| double submit | click submit twice fast, or Enter twice | one record, one message, one movement of money |
| empty state | the page with zero rows | an empty message, not a spinner, a crash or stale rows |
| weaker actor | the same read as a guest or another account | the same public data or the written refusal, never partial private data |

## 7. Evidence

The rules for every screen are in [Evidence on a screen](shared/screen-checks.md#evidence-on-a-screen). On the web:

- **Pass:** the snapshot observation in words. No screenshot.
- **Fail or finding:** what you did, expected and saw, plus a screenshot saved as `work/screenshots/<CARD>-<case>-<slug>.png`, plus the console error or failing request when there is one.
- Crop to the defect with its surroundings. Take the full window only when the layout itself is the defect.
- Before and after: the same slug, `<CARD>-E2-total-before.png` and `<CARD>-E2-total-after.png`.
- Of a failing request record only the method, the route, the status and the server's message text. Never another header, a body or a customer's data.
- Never save a full network or console transcript to disk, and never open a recorded browser session: it holds every page and what was typed. The browser server may write console logs and page snapshots (`console-*.log`, `page-*.yml`) into `work/screenshots/` by itself: do not open them, and delete the ones of your run when the card ends.

## 8. Verdicts

Values: `pass`, `flaky-pass`, `fail`, `blocked`, `skip`, `needs-dev`. Nothing else, also for variations, journey steps and findings.

- `pass`: the page showed the expected result, with the right identity proven.
- `flaky-pass`: it failed once and passed its clean [retest](shared/workflow.md#retest). Note both attempts.
- `fail`: evidence, a written source for the expected result, and the actor check. Do the [checks before any fail](shared/screen-checks.md#before-any-fail) first.
- `blocked`: not the product's fault. No browser tool, "browser session not established", "rate-limited", "test account lacks <state>", "would touch pre-existing data", a protected record, a fixture that could not be built, a refused claim, a tooling limit.
- `skip`: a precondition truly cannot be built. Give the reason.
- `needs-dev`: it ran, but no written source says what is right. Give the question. Never a bug draft.

Sandbox payments and top-ups in a QA account are allowed ([rules](shared/rules.md#hard-limits)). A form that asks for real card or bank details, or a destination you cannot prove is sandbox, ends the case: `blocked` (needs a human).
For the card, apply the [card verdict rules](shared/reporting.md#verdicts) in order.

## 9. Return

Return exactly this (example: [web return](shared/examples.md#web-return)). The result file is `results/<CARD>.web.md`; it and the bug drafts follow [reporting.md](shared/reporting.md).

```
### Results — <CARD>
| Case | Lang | Verdict | Observed (one line) | Visual | Skeleton | Evidence | Actor |
|------|------|---------|---------------------|--------|----------|----------|-------|
| H1 | en | pass | … | ok @1440, ok @375 | first load — observable yes — settled into content | row still listed after reload (snapshot) | fx-customer-1 |
| E2 | en | fail | … | ok | N/A | expected X, got Y; <screenshot path>; console: "…" | fx-customer-2 |
| H4 | en | blocked | provider sees no Approve control | — | — | test account lacks verified phone (receipt <id>) | fx-provider |
| E7 | en | needs-dev | the total shows two decimals | ok | N/A | no written source; question: how many decimals? | fx-customer-1 |

### Findings (from the visual and skeleton checks)
- F1 — H1, ar, 375×812, fx-customer-1, message shown: the text is clipped at the dialog edge; <path>; steps: … — fail

### Identity
- <actor>, state read back at <time> (receipt <id>); header proof at <time>

### Journeys
- J1 — <title>: <worst step>; <each failing step with its frame, or "all steps passed">

### Fixtures created
- order <id> by fx-customer-1, recipe <name> (state: kept | removed)

### Fixtures removed
### Side findings
### Notes
```

Every heading is required; write "none" under an empty one, and `none run — <reason>` under Journeys. Name Safari in the row when it was used.

## 10. Regression

There is no saved replay in this harness. To run a card again, use its reviewed design with fresh fixtures and collect fresh evidence. If the project has its own automated suite, its result is a pointer, never a verdict: confirm a failure by hand first, against its written source.
