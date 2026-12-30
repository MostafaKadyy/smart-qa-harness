# Backend: the gate, claims, live lines, fixtures, actors, lessons

What every surface uses: an API card for its verdict, a website or app card for its data and its read-backs.
Paths are from the repo root.

| Section | Read it when you |
|---|---|
| [Gate](#gate) | send any request to the test environment |
| [Claims](#claims) | are about to touch a record, an account, the browser or a device |
| [Live lines](#live-lines) | start, run and end a card |
| [Fixtures](#fixtures) | need an account, a record or an order in a given state |
| [Actors](#actors) | choose or register the account a case runs as |
| [Lessons](#lessons) | meet a route or a trap an earlier card may have met |

## Gate

Every request a test sends goes through one tool: tests, setup, read-backs and cleanup. It checks the request against
`qe.config.json`, adds the identity, paces it and writes a receipt. No raw curl, no Postman runner, no ad-hoc script.

```
node tools/gate.mjs --card <CARD> --case-id <TC-ID|setup|cleanup> --as <guest|actor> [options] <one URL>
```

```sh
node tools/gate.mjs --card APP-123 --case-id H1-en --as customer --lang en --max-time 30 "https://staging-api.example.com/api/v1/orders?page=1"
node tools/gate.mjs --card APP-123 --case-id H2-ar --as customer --lang ar --data-file work/APP-123/h2.json "https://staging-api.example.com/api/v1/orders"
```

| Option | Effect |
|---|---|
| `--as <name>` | `guest` sends no token. An actor's token comes from `secrets/actors/<name>.json` ([Actors](#actors)) |
| `-X <METHOD>` | GET without a body, POST with one, unless you say otherwise |
| `--data <text>`, `--data-file <file>` | the body: JSON, or url-encoded text. A file comes from `work/` or `fixtures/`. On Windows prefer the file: the shell changes quotes |
| `--form name=value`, `--form name=@file` | a multipart form; may repeat |
| `--lang <code>` | the language header. Only a configured language |
| `--idempotency-key <value>` | this key, to prove a repeated write is not applied twice. `none` sends no key. Without the option every POST gets a fresh one when `api.idempotencyHeader` is set |
| `-H "Name: value"` | one more header, for what the route needs. Never an identity header |
| `--probe wrong-role` | access case on an Admin path: send this non-Admin identity, to prove it is refused |
| `--max-time <seconds>` | 1 to 300; 60 when left out |
| `-i`, `-o <file in work/>` | show the answer's headers; save the raw body to a file |
| `--dry-run` | check the request and send nothing |
| `--actors` | names and ids of the prepared actors, offline |
| `--verify <CARD>` | compare the card's receipts with the gate's own copy |

What the gate adds, so you never write it: the token, the language and idempotency headers, the fixed `api.headers`, and a
signature when `api.signer` names a module (`adapters/sign.example.mjs`). On the screen it hides the whole
value (text, number, list or object) under keys such as `token`, `password`, `otp`, `pin` and `verification_code`. A plain
`code` stays visible, because it is usually an error code, and so does a secret under a name that does not say so, or
inside a longer text: never copy one onward. A validation message under `password` is hidden too; save the answer with `-o` to read it. A file saved
with `-o` is raw: read what you need and delete it when it holds a secret.

### What the gate refuses

A refusal prints `gate: REFUSED — <reason>` and sends nothing.

| Exit | Refusal |
|---|---|
| 2 | `qe.config.json` is missing or wrong, or the signer it names fails |
| 40 | not one clear request: no URL or two, `http:` (localhost excepted), two slashes in a row in the path, a body on a GET, two kinds of body, a malformed value, a method override in the query, a language that is not configured |
| 41 | a host that is not listed, a production host, a path outside the host's `paths` |
| 43 | a write that names a [protected record](#protected-records) |
| 44 | the pacing lock stayed busy. Look for a hung gate process, then run the request again |
| 47 | no valid `--card` or `--case-id` |
| 48 | no `--as`, an actor that is not prepared, an Admin path without an Admin actor, an Admin actor anywhere else, a token to a website host, a hand-written identity, signature, timestamp, API-key or method-override header |
| 49 | an option the gate does not know; a body or output file outside its folders, or an output path that is a folder or cannot be written. If saving still fails after the request was sent, the gate says so and prints the answer |

**A refusal is never weakened or worked around.** Fix the request. If a case truly needs something the gate refuses,
the case is `blocked` and the QA lead decides.

### Protected records

Reading them is allowed. A write is refused when a protected id appears anywhere in its path, query, body or `-H` headers as a whole
word. A short numeric id can therefore also stop an innocent amount: use another amount. The gate cannot see inside an
uploaded file, or know that a request without the id would still change the record. The rule stays yours.

### Receipts, pacing, limits

- Every request appends one line to `work/<CARD>/requests.jsonl` and to the gate's own copy in `state/receipts/`: id, card,
  case, time, method, host, path, the names of the query fields, actor, language, probe, a hash of the body, and the status. No
  token, value or body is stored.
- **A case is proven by its own receipt; a case with no receipt did not run.** Never invent, edit or copy a receipt. The
  second copy shows a careless change; it is not a seal against someone who edits both.
- Requests of all sessions on this machine are spaced start to start (`pacing.gapMs`). A 429 opens a cooldown in which the
  spacing is four times longer. A 429 on a rate-limit case is the expected result; anywhere else it is a wait, not a bug.
- **An unknown outcome.** When a request times out or its answer is cut, the exit code is 5 and the receipt says
  `"outcome":"unknown"`. It proves that a request was tried, not what it did. Read the state back before you send anything
  again. The gate never repeats a request and never follows a redirect by itself.

## Claims

Card sessions run in parallel on one shared environment and a small set of devices. Every session claims what it will
touch before it touches it, and releases it after cleanup. The tool refuses a claim that clashes with another card's.
The monitor: [workflow.md](workflow.md#monitor). Claims live on this machine: two computers do not see each other's.

```
node tools/claims.mjs claim <CARD> --type <type> [--id <id>] --mode read|write|wide [--ttl 60] [--note "…"]
node tools/claims.mjs release <CARD> --type <type> [--id <id>]
node tools/claims.mjs release <CARD> --all
node tools/claims.mjs renew <CARD>
node tools/claims.mjs check <CARD>
node tools/claims.mjs open
```

- **`--type`** is one of `claims.types` in `qe.config.json`. `claims.sameAs` maps a type onto another: with
  `"balance": "account"`, claiming a balance claims its account.
- **`--id`**: one record. Leave it out to mean every record of that type.
- **An account is named by its id.** A prepared actor's name is accepted and written under its id, so two names for one
  account clash. A name the tool does not know is taken as it is: prefer the id.
- **`--mode read`**: you only read it. **`write`**: you create, change or delete it. **`wide`**: you change something every
  card feels (an Admin setting, a global fee, a rate limit, a shared account's state).
- **A signed-in account is always claimed `--mode write`**, also for a pass that only reads: a signed-in request or page
  may save its language on the account. Two cards never use one account at the same time.
- **Your own new records** are claimed as `write` with their type; give the id when you have it.
- **Exit 3 means REFUSED: another card holds it. Do not touch it.** Do the cases that do not need it, then claim again.
  Never work around a refusal, and never write a claim line by hand.
- **A `WATCH:` line is a warning**: a number you read may move while the other card works. Do not assert exact counts.
- **A claim lasts `--ttl` minutes** (default 60, at most 720). Run `renew` when a card runs long; an expired claim stops
  protecting you. `renew` answers exit 3 when another card took a record meanwhile: stop, read the state back, claim again.
- **Release after cleanup.** `check` must say the card holds nothing before `live.mjs … end` (exit 4 = it still holds claims).
- **Leftovers**: anything you could not remove goes in one line in `state/leftovers.md`.
- The same card never conflicts with itself in the tool, so never run one card in two sessions.

| One card | Another card | Result |
|---|---|---|
| write | write, same record (or either one on every record of that type) | refused |
| wide | write or wide, any record of that type | refused, in both directions |
| write | read, same record | allowed, with a warning |
| wide | read | allowed, with a warning |
| read | read; or different records without `wide` | no clash |

## Live lines

Every card session reports as it works.

```
node tools/live.mjs <CARD> start <model-id> "<card title>" --surface api|web|android|ios      first
node tools/live.mjs <CARD> tc <TC-ID> running "<case title>"    before each case
node tools/live.mjs <CARD> tc <TC-ID> done                      right after it (or: failed)
node tools/live.mjs <CARD> end <VERDICT>                        last
node tools/live.mjs board                                       every card, at a glance
```

- Each language run has its own id: `H1-en`, `H1-ar`; on an app also the platform (`H1-android-ar`).
- A card on several surfaces gets one `start` … `end` per surface, one after the other.
- There is no blocked status. Record a blocked case in the result file only.
- `end` warns when the card still holds claims. Clean up, then `release <CARD> --all`.
- A card that writes no line for 20 minutes shows as `SILENT` to the monitor.

## Fixtures

Test data for every surface comes from reviewed recipes in `fixtures/`, never from clicking or tapping through setup
screens (unless the case is about that screen) and never from an improvised request that a recipe already covers. How to
write one: [fixtures/README.md](../../fixtures/README.md).

- **Claim first** the records the recipe will create or change, as `write`.
- **Every request goes through the gate**, with `--case-id setup`, and later `--case-id cleanup`.
- **Two sides of a deal are two QA accounts.** The customer and the provider are never one account.
- **A write is sent once.** After an uncertain result, verify the persisted state before you repeat a step.
- **Read a created fixture back** through the gate, as the actor who will use it, before any platform test starts.
- **A fixture that cannot be built is a blocker, never a bug.** First try the other safe setup paths, then write down the
  exact missing condition.
- No recipe yet? Build the fixture step by step through the gate, then save what worked as a recipe for the next card.

## Actors

An actor is one synthetic QA account under a short name. Its file is `secrets/actors/<name>.json`; the shape is in
`templates/actor.example.json`. The QA lead fills these files by hand: an agent does not open them. An Admin session has
`"role": "admin"`. Name the actor everywhere; never show its email, phone, password or token.

- `node tools/gate.mjs --actors` prints names, ids and roles only.
- Names are lower-case letters, digits and dashes. `guest` is reserved: signed out, no file.
- A token that expired answers 401 on every route: the case is `blocked` ("actor token expired"), not failed.

**What a person may do depends on the account's state**, so a case names an actor and the state it needs. This table is a
checklist, not a source of expected results; those come from the card or `knowledge/SYSTEM.md`.

| State | Why it matters |
|---|---|
| Guest (signed out) | Browsing usually works; an action usually asks for sign-in |
| Signed in, email or phone not verified | Some actions are locked until verification |
| Verified, profile complete | The normal user |
| Balance or subscription | A purchase needs funds; a paid feature needs a plan |
| Owner of the record | Only the owner edits or deletes it |
| Admin | Works in the Admin area only. It never stands in for a user |

- Use the actor the case names. Never swap in a stronger or more convenient one.
- "Another account's record" needs two real QA accounts: one owns the record, the other tries to reach it. It is never
  run as Admin.
- A case that names no actor or state is `blocked`: the brief needs fixing. Do not guess.
- Before an actor's first case, read its state back through the gate and note the receipt in the run log.
- Before parallel cards are scheduled, resolve every actor to its account id: two names for one account are one account.

## Lessons

Traps earlier cards hit, kept in `knowledge/LESSONS.md`. The search is local and read-only.

```sh
node tools/lessons.mjs search "<words or a route>" [--limit 10] [--all]
```

- Search before you design a card, on any surface, and before you run a route you do not know. Try other words, a route, an error key.
- Superseded lessons are hidden; `--all` shows them.
- A lesson is context, never an expected result.
- A trap worth remembering goes in `knowledge/LESSONS.md`, dated, with its route or screen and the card it came from. A
  lasting product fact goes to `knowledge/SYSTEM.md` instead ([workflow.md](workflow.md#report)).
