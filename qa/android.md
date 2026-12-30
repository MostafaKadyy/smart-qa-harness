# Android cards

How to design and run one card in the test build of the Android app, on the emulator. Commands run from the repo root.
Rules for every surface: [rules.md](shared/rules.md). Checks for every screen: [screen-checks.md](shared/screen-checks.md).
The tester does not design cases and never writes to the tracker.

## 1. Before you start

**You need:** the brief (`briefs/<CARD>.mobile.md`) or the design (`work/<CARD>/cases.mobile.md`), the depth, the actor and state of each case, the fixture plan, the fixtures already built, and the languages.

In this order:

1. **Live line.** `node tools/live.mjs <CARD> start <model-id> "<card title>" --surface android`. More: [live lines](shared/backend.md#live-lines). Resuming a card? Read `work/<CARD>/run.md` first, claim its fixtures again and read each one back.
2. **The emulator.** The QA lead or the main session starts it (Android Studio, or `emulator -avd <name>`). `adb devices` shows its serial, for example `emulator-5554`. A serial that is not an emulator is a personal phone: leave it alone. When one screen read takes over 60 seconds twice in a row, the emulator is unusable: stop and report it.
3. **Claim the device before the first tap.** One tester per device. Exit 3 means another card is on it: do not tap, launch or install there.

   ```sh
   node tools/claims.mjs claim <CARD> --type android-device --id emulator-5554 --mode write
   ```

4. **Record the build.** `adb -s <serial> shell dumpsys package <app id>` prints `versionName` and `versionCode`; the app id is `mobile.androidAppId` in `qe.config.json`. Write both at the top of `run.md`: this is the proof of what was tested.
5. **Is it the latest test build?** The card, its comments or the team's distribution tool say which build carries the change. Missing, another app id, older, or you cannot tell: every Android case is `blocked`: "Staging build missing", "stale" or "unknown". Never a silent pass, never a guess.
6. **Claim every record a case writes**, before the write, and every account you sign in, always with `--mode write`. Commands and modes: [claims](shared/backend.md#claims).
7. **Write the identity plan** at the top of `run.md`: for each case the actor and the state it needs. Read each actor's state back before its first case and note the receipt.

**Getting the build.** The QA lead installs it from the team's distribution tool, or gives an APK and says it may be installed (`adb -s <serial> install -r <file>`). No agent signs in to a store or a Google account. The production app is never installed, opened or signed into, not even to compare.

## 2. Tools

`adb` starts, stops and installs; the `mobile` server of `.mcp.json` reads and taps the screen.

- There is no "current device". Call `mobile_list_available_devices` first and pass the id it returns in every call. It may be the emulator's name, while the claim and `adb` use the serial. Never point a tool at a device whose type is not an emulator, and never at a cloud or remote one.
- Read elements, not pictures: `mobile_list_elements_on_screen`, then tap by what it returned. The list is stale once the screen changes: read again after a navigation, a dialog or a scroll.
- Launch with `adb -s <serial> shell monkey -p <app id> -c android.intent.category.LAUNCHER 1` and stop with `adb -s <serial> shell am force-stop <app id>`, with the configured app id written out: the MCP does not check which app it opens.
- Opening an address on the device is for setup only, and only for a host in `qe.config.json`.
- Never uninstall the app or wipe the emulator.

## 3. Fixtures and actors

**Data** is built by the [fixture recipes](shared/backend.md#fixtures), never by tapping through setup screens, unless the case is about that screen. Read a new fixture back before the device test starts. Write each fixture (kind, id, actor, recipe step) into `run.md` the moment it exists, before you use it, and claim it. A fixture that cannot be built is a blocker, never a product failure.

**Actors.** A case names `guest` (not signed in) or a QA account by actor name, and the state it needs: [actors](shared/backend.md#actors).

- No actor or state in the case: `blocked`, "case names no actor or state — brief needs fixing".
- "Another account's record" needs two real QA accounts. The Admin API actor is never an app actor.
- A wrong starting state is fixed with the recipe that builds it, or the case is `blocked` (test setup).

**Signing in.** The mobile tools have no way to hide a typed value from the model. So the QA lead signs the QA account in on the emulator, or gives a sign-in helper that reads `secrets/` by itself. Without either, signed-in cases are `blocked` ("app sign-in not prepared"); guest cases go on.

- QA accounts and the test build only, never a real person's account. No password or code enters a log, result, evidence file, chat or git ([secrets](shared/rules.md#secrets)).
- **Prove the identity** after each sign-in and switch, and before a case that changes data: open the account screen, read it, and record it as the actor name, never an email or a phone.
- If the app keeps something of the old account after a normal sign-out, note it as an observation; do not wipe it silently.

## 4. Design

For the designer. The depth, the FAST rules, the full method, the sources and the review are in [case-design.md](shared/case-design.md). This section adds what is specific to the Android app.
Input: the card's evidence, `work/<CARD>/evidence.md` (no tracker, no search for more), and the card's module and shared rows in `knowledge/SYSTEM.md`. A rule documented for iOS is not a rule for Android unless a row says so. Output: `work/<CARD>/cases.mobile.md`. The designer runs nothing, touches no device, and writes no verdict and no explanation.
In full coverage, also read earlier work on the card: `cases*.md` in its work folder, its brief and its result files. Never overwrite an earlier design; write to the path you were given.

**The Platform column.** A card on both platforms has one design file.

- The card names one platform: its cases say `Android` or `iOS`. The other goes under `Not run here` or `Not coverable`: "other platform: not in the card's scope".
- The card says "mobile" or "app", names both, or does not say: `both`. If it does not say, write that in the first line of your reply and as an open question. A `both` case is one row, run once on each platform, each with its own result.
- A case only Android can show (the system Back button) says `Android` and why, in Preconditions.
- "Android and iOS show the same" is a case only with a source: a confirmed-decision row that covers it, or the card's words. Screen size may change sizes and wrapping, never content, values or which actions exist.

**Rules for an Android case**

- Steps are doable by hand on a phone: tap, type, swipe, long press, system Back, the app switcher. No script, direct API call or device command in a step. Write each step in the plain form [Retest](shared/workflow.md#retest) accepts: a case is repeated only when every step is one plain reading action.
- Each case names its actor and the state its expected result depends on. A case about sign-in, registration, a password or a code says so in Preconditions.
- Every case says `lang: all`, or `lang: one — <why>` where the shared rule allows it. The tester does one whole language at a time because changing it restarts the app, so no case depends on state a restart loses.
- Wording is judged by spelling, grammar, meaning and the active language. Different capitals from a design file are not a defect on their own.
- Write an expected result the screen can show. There is no network list on a device: "exactly one save" goes under `Proven better by API` (FAST: `Not run here`), like a stored value, an amount or a refusal; keep the device case for what the person sees.
- The design names the platform, never a build number.
- `visual:` names the control and its neighbours, with the keyboard open when the case types; `portrait`, or `portrait + landscape` when the card touches layout. `skeleton:` names the load (first load, tab change, filter, sort, pull to refresh, next page, retry) and what it settles into, or `N/A: <why>`.
- **Always ask** (full coverage only), for each screen the card adds or changes: with the keyboard open, do the field and the action button stay reachable? Does Back go one step and lose nothing it should keep? A system prompt (photos, camera, notifications), allowed and refused? The app sent to the background half-way? A long value, a large amount, many items on the smallest screen? A link or notification that opens the app: does it land on its record? With no written expected result it is a dev question, not a dropped case.
- `Needs a human` (FAST: `Not run here`): a real push on a physical phone, a real SMS, a real payment, a real camera stream, a store update. A gesture the tools lack is `blocked (tooling)` with what would unblock it.

**FAST output**

```
# <CARD> — Test cases (fast)
Depth: FAST — <why no full-coverage rule applies>
Environment: <Staging app, platforms, actors used, languages>

### Happy path
| # | Case | Platform | Preconditions (actor + state + data + lang) | Steps | Expected | Visual · skeleton | Source | Priority |
|---|------|----------|----------------------------------------------|-------|----------|-------------------|--------|----------|
| H1 | … | Android | customer, verified, balance funded; lang: all | 1. … 2. … | … | visual: … · skeleton: … | card AC1 | P1 |

### Edge cases
| # | Case | Platform | Type | Axis | Preconditions | Steps | Expected | Visual · skeleton | Source | Priority |
|---|------|----------|------|------|---------------|-------|----------|-------------------|--------|----------|
| E1 | … | Android | negative | access | guest | … | … | … | card AC2 (a guest sees the sign-in prompt) | P1 |
(at most five rows; E1 = blocked role or guest, E2 = another account's record)

### Open questions
- <what the card does not say>, or "none"
### Not run here
- <developer verification / needs a human / other platform: not in the card's scope>, or "none"
```

**Full coverage: what the design must hold**

- `H`: one per acceptance criterion, at least 3 unless the card has fewer.
- `E`: the floor first, then what "always ask" and the risk list add; at least 6. `Axis` is `boundary`, `missing/invalid`, `access`, `another account`, `state`, `repeat/timing`, `interrupted flow`, `language`, `money`, `platform`, `regression` or a risk id (`RK-14`). `Type` is `negative` or `edge`.
- `V`: for every happy case, `leave and return` and `close and reopen` always, plus each other variation of section 6 the screen can show; `double tap` on the control that starts the feature. The source is the happy case's.
- `J`: at least one journey with one expected result at the end. A card that touches one read-only screen may have none; write why.

**Full-coverage output**

```
# <CARD> — Test cases (full coverage)
Depth: FULL COVERAGE — rule <n>: <one line from the card>
Environment: <Staging app, platforms, actors used, languages>

### Requirements
- R1: <condensed requirement> (card AC1)

### Happy path
(the FAST columns)
### Edge cases
(the FAST columns)

### State variations
| # | Varies | Platform | Variation | Steps | Expected | Visual · skeleton | Source | Priority |
|---|--------|----------|-----------|-------|----------|-------------------|--------|----------|
| V1 | H1 | Android | close and reopen | after H1's save, close the app, open it, go back to the screen | the saved value is still shown | … | card AC1 | P1 |

### Journeys
| # | Goal | Platform | Steps (screen · actor → action → expected) | End expected | Visual · skeleton | Source | Priority |
|---|------|----------|--------------------------------------------|--------------|-------------------|--------|----------|

### Floor
| Floor axis | Cases | or n/a: why the card does not touch it |
|---|---|---|
(one row each: Acceptance criteria · Boundary values · Missing / null / wrong type · Access (allowed, guest, account without the right) ·
 Another account · State · Wrong state · The opposite · Concurrency · State variation · Languages, RTL and long text ·
 Money · Network (background and reopen, connection lost and restored) · Platform (cases per platform) · Visual check · Loading skeleton ·
 Regression · Risk list · Journey)

### Could each happy case fail
- H1 — Before the change: <what the screen showed> · Fixture separates them by: <what in the data makes old and new differ>

### Coverage
- R1 → H1, V1, E2
- R2 → developer verification: <what to check> (NX)
- Risk list: RK-02 → E5; not applicable: the rest
- Numbers: requirements 5 of 6 (R5 not coverable: real payment); boundaries 2 of 2; outcomes 3 of 3; states n/a; languages 2 of 2; factors n/a; platforms 1 of 1

### Earlier cases
| Old id (file) | New id | Note |
|---|---|---|
("none: first design of this card" when nothing earlier exists)
### Proven better by API
- <requirement or case id> — <route and what its response proves>, or "none"
### Needs a human
- <case ids> — why, or "none"
### Dev questions
| # | What to try | What to record | Question for the developer |
|---|---|---|---|
(or "none"; these are not cases and do not count toward the minimums)
### Not coverable
- <case ids or requirement> — why, or "none"
```

Keep the `H`, `E`, `V`, `J` ids and the column names exactly: the reviewer and the tester read them. No email, password, token or code in the file.
Reply `DONE <path>`, the Depth line, one line of counts (H / E / V / J / questions / needs a human), the platforms, and in full coverage the risks covered.
Evidence missing or empty: `BLOCKED <path> not found`. Title only: design what it supports and name the missing criterion. Path not writable: `DONE (inline)` with the tables.

## 5. Run

- Order: happy path, edge, variations, journeys. Start from a known screen: stop, then launch, when the case says "open the app".
- `node tools/live.mjs <CARD> tc <TC-ID> running "<case title>"` before each case, `… tc <TC-ID> done` or `… tc <TC-ID> failed` right after. There is no blocked status; a blocked case is recorded in the result file only.
- The verdict comes from the element list, not from a picture. Wait for the intended element and read again instead of using a fixed pause.
- **One tap, then wait for the destination.** A timeout, a missing element or an unclear result never means tap again: look at the foreground app, dialogs and state first. Before a control that changes a record, do [the record check](shared/screen-checks.md#before-changing-a-record).
- Read when your next step depends on it: about 6 reads a case; past 15 you are polling.
- Reach every screen as a user does. A deep link or a typed coordinate is for setup, never a step of a case or a bug, unless the case is about that link.

**Languages.** One whole language at a time, changed inside the app as a user does it. Check the language on the screen again after the change, and read the elements again: in a right-to-left language the positions are mirrored. Live ids and result lines: `H1-en`, `H1-ar`; for a `both` case `H1-android-en`. `lang: one` runs once. Leave the app and the account in the main language.

**System dialogs and permissions.** A system prompt can lie over the app while the element list still shows the controls under it. Check the foreground window at first launch, after a restart, before a form is submitted, and whenever a tap seems to do nothing.

- Answer a prompt the flow raises as the case says; when it does not say, allow that one and note it. Never grant all permissions as a shortcut.
- A dialog that covered a submitted action: read the state back before anything else.
- A push notification may not reach an emulator. Make one honest try, then `blocked`.

**Not allowed, even if a case asks:** signing in to a store, uninstalling the app, changing a device setting the case does not name (the [screen profiles](#screen-profiles) are the exception).

**Finish the card:** put back the orientation, screen size and language; sign out; stop the app; then

```sh
node tools/claims.mjs release <CARD> --all
node tools/claims.mjs check <CARD>          # must say it holds nothing
node tools/live.mjs <CARD> end <VERDICT>
```

`run.md` is the raw log, with times: device and claim, build, identity plan and proofs, fixtures as they are created, and per case the id, language, actions, what was seen, the two checks and evidence paths.

### Exploring

The run and its charters: [workflow.md, Explore](shared/workflow.md#explore). Write the charter and its rule into `work/EX-<n>/run.md` first. Each distinct observation is a case, `X1`, `X2`…, with its actor. Stay on the charter's screen and risk; other leads go under `### Not reached`. At least half the reads go to journeys; stop a charter at about 40 reads. A mismatch is `fail` only with the charter's written rule, else `needs-dev`.

## 6. Checks

Every case gets the [visual check](shared/screen-checks.md#visual-check) and the [loading skeleton check](shared/screen-checks.md#loading-skeleton-check). On Android also look for an action hidden under the keyboard, the notch or the system bars. The loads include pull to refresh and the next page of a list.

- Look with `mobile_take_screenshot`. Save a file only for a finding.
- `portrait + landscape` in the case: rotate with `mobile_set_orientation`, look again, put it back.
- Three screen sizes: [Screen profiles](#screen-profiles).
- A screen recording is good extra evidence for a skeleton or animation defect.

**Variations** (what they are for: [variations and journeys](shared/screen-checks.md#variations-and-journeys)). Run the brief's rows:

| Variation | How | Pass means |
|---|---|---|
| leave and return | open another tab of the app and come back, or pull to refresh | the saved value is still there |
| close and reopen | stop, launch, go back to the screen as a user | the change survived; nothing stale shows first |
| system back | Back right after the action | the previous screen agrees with the save; nothing is sent again |
| background and reopen | leave the app half-way, reopen it from the app switcher | it continues or restarts cleanly; nothing half-saved |
| sign out, sign in | in the app | the change survived; nothing of the old account shows |
| interrupted | start the action, close the sheet or go back | nothing half-saved, no phantom row |
| double tap | tap submit twice fast | one record, one message, one movement of money |
| empty state | the screen with zero rows | an empty message, not a spinner, a crash or stale rows |
| weaker actor | the same read as a guest or another account | the same public data, or the written refusal |
| second door | the same record as the same account through the gate, the website or iOS | the same facts |

### Screen profiles

Test the screen sizes `qe.config.json` lists in `mobile.profiles`. On an emulator set one with `adb -s <serial> shell wm size
<w>x<h>` and `wm density <dpi>`; write down the original first and put it back with `wm size reset` and `wm density reset`.
Report them as simulated sizes, never as a real phone. Default: every language on the first profile, the other profiles in
one right-to-left language (or the main one). Never repeat a write just to see another size.

## 7. Evidence

The rules for every screen are in [Evidence on a screen](shared/screen-checks.md#evidence-on-a-screen). On Android:

- **Pass:** what the elements showed, in words. No files.
- **Fail or finding:** a screenshot **plus** the element list of the same screen **plus** the build proof, taken while the failing state is on screen, before anything else is tapped. Save them in `work/<CARD>/<TC-ID>/` as `<name>.png`, `<name>.elements.txt` and `<name>.build.txt`.
- Before and after: take it twice, named `before` and `after`.
- **A crash** also gets its crash report and the app's log lines (`adb -s <serial> logcat -d`), saved in the same folder after you removed tokens and private data.
- An element list with a filled password or a customer's phone is not kept.
- **Side findings:** a crash, a "not responding" dialog, a system error, an unexpected sign-out or raw error text, on any screen, even when no case is about it. Save it under `SIDE-<n>` at once with one line in `run.md`. It never decides a case.

## 8. Verdicts

Values: `pass`, `flaky-pass`, `fail`, `blocked`, `skip`, `needs-dev`. Nothing else, also for variations, journey steps and findings. An Android result never stands for iOS.

- `pass`: the screen showed the expected result, on the recorded Staging build, with the identity proven.
- `flaky-pass`: it failed once and passed its clean [retest](shared/workflow.md#retest). Note both attempts.
- `fail`: the evidence set, a written source, the actor check and the build check. Do the [checks before any fail](shared/screen-checks.md#before-any-fail) first. If the build changed during the run, record it again; [Retest](shared/workflow.md#retest) says what may be repeated. A rule documented only for iOS is not a source: `needs-dev`.
- `blocked`: not the product's fault. No mobile tool, a dead emulator, low host memory, a missing, stale or unknown build, a refused claim, a gate refusal, "rate-limited", "test account lacks <state>", "would touch pre-existing data", a protected record, a fixture that could not be built, a gesture the tools cannot do.
- `skip`: a precondition truly cannot be built. Give the reason.
- `needs-dev`: it ran, but no written source says what is right. Give the question. Never a bug draft.

Sandbox payments and top-ups in a QA account are allowed ([rules](shared/rules.md#hard-limits)). A form that asks for real card or bank details, or a destination you cannot prove is sandbox, ends the case: `blocked` (needs a human).
For the card, apply the [card verdict rules](shared/reporting.md#verdicts) in order.

## 9. Return

Return exactly this (example: [Android return](shared/examples.md#android-return)). The result file is `results/<CARD>.android.md`; it and the bug drafts follow [reporting.md](shared/reporting.md).

```
### Results — <CARD>
| Case | Platform | Lang | Verdict | Observed (one line) | Visual | Skeleton | Evidence | Actor |
|------|----------|------|---------|---------------------|--------|----------|----------|-------|
| H1 | Android | en | pass | … | ok | first load — observable yes — settled into content | message under the field (elements) | fx-customer-1 |
| E2 | Android | en | fail | … | ok | N/A | expected X, got Y; <the three evidence paths> | fx-customer-2 |
| E7 | Android | en | needs-dev | the total shows two decimals | ok | N/A | no written source; question: how many decimals? | fx-customer-1 |

### Builds
- Android: <appId> <versionName> (<versionCode>), device <serial>; latest Staging build per <card line, or comment>, or why that could not be confirmed

### Findings (from the visual and skeleton checks)
- F1 — H1, ar, <profile>, portrait, fx-customer-1, message shown: the text is clipped at the sheet edge; <evidence paths>; steps: … — fail

### Identity
- <actor>, state read back at <time> (receipt <id>); profile-screen proof at <time>

### Journeys
- J1 — <title>: <worst step>; <each failing step with its evidence, or "all steps passed">

### Fixtures created
- order <id> by fx-customer-1, recipe <name> (state: kept | removed)

### Fixtures removed
### Side findings
### Notes
```

Every heading is required; write "none" under an empty one, and `none run — <reason>` under Builds and Journeys. In Notes say which tools ran, which screen profiles were measured, and what was driven by hand.

## 10. Regression

As on the [web](web.md#10-regression): the reviewed design, fresh fixtures, fresh evidence.
