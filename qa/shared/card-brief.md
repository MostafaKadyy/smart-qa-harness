# Card brief: explain one card and design its tests

One card id in, one reviewed brief per path out: a plain explanation, steps to reproduce, the accounts
and messages involved, and reviewed test cases. **Nothing is executed.** All paths are from the repo root.

## Pipeline

**0. The id.** Accept `APP-123`, a bare card id or a tracker task link; the harness id is always
`<CARD>`. No id in the message → ask for one, never pick from the queue. Several ids → the whole pipeline
per card, one brief file each.

**1. Evidence.** Read the card by [workflow.md](workflow.md#read-a-card), one card at a time, and wait for it:
everything after needs it. Reuse only a current one. A status other than the ready status is carried into
the brief; keep going.

**1b. Surface.** Read the evidence's `surface (as stated)` line, the list name, the tags and the title.

| The card says | Path | Design file | Proven through |
|---|---|---|---|
| API, Backend, an endpoint | API | `designs/<CARD>.api.md` | the request gate |
| Web, Frontend, the website | Web | `work/<CARD>/cases.web.md` | the browser |
| Android, iOS, Mobile, the app | Mobile (name the platforms) | `work/<CARD>/cases.mobile.md` | the emulator and the chosen [iOS target](../ios.md) |
| several of them | one design per path | each file | each surface, one at a time |

Android and iOS share one mobile writer and one design with a Platform column. The files above are the working designs;
the reviewed one is the design file (API) or the brief (web, mobile).

Nothing says where it applies → do not guess. For a standalone brief, ask the QA lead in one line which surface, and stop
until they answer. In a queue run, park the card as UNCLEAR, record the question, go on with the other cards and
ask once the other cards are done.

**2. Drafts, in parallel.** Give the explainer and each designer the evidence **path**, their output path
(`work/<CARD>/explain.md`; the design file above) and card-specific notes only: the surface, the platforms,
the depth when the QA lead set it. Do not restate their rules. They have no access to the tracker and do not go looking. Each
designer replies with its `Depth:` line. Rules: [Explanation](#explanation), [case-design.md](case-design.md) and section 4 of
the surface file.

**3. Review.**

- **API design:** reviewed row by row by [case-design.md](case-design.md#review). FAST gets the quick review, full
  coverage the full one. `CHANGES REQUIRED` → one fix round by the writer, then one more review (full coverage only).
  A design still `CHANGES REQUIRED` after that is not run: the findings go to the main session and the QA lead decides.
- **Every path:** the reviewer gets the path name, the three file paths and the output path, and does
  [Review](#review). It fixes the drafts, merges them and writes the brief: `briefs/<CARD>.web.md` (web),
  `briefs/<CARD>.mobile.md` (mobile), `briefs/<CARD>.api.md` (API).
- `WRONG DEPTH` from any reviewer → the designer redoes the design at full coverage.

**4. Hand it over** (only when the QA lead asked for the brief, not inside a queue run). Print the brief in the reply (for
an API card: the brief, then the design file) and attach the file when a tool can. No summary of the steps you ran.

Claude agents: `card-intel` reads and `card-explainer` writes the explanation (Sonnet); `case-writer` designs and
`case-reviewer` reviews (Opus). If a sub-agent returns thin work or
contradicts the evidence, the reviewer says so in `Reviewer notes`; never smooth it over.

## Explanation

Write it in the language of `explainIn` in `qe.config.json`. The headings below are the Egyptian-Arabic set, the default.
For another language keep the same sections in the same order, and translate the headings, the labels and the voice.

One card's evidence file in, a plain explanation with numbered steps out. The evidence file is the only
source. No test cases, no verdict, no tracker or Staging call.

The reader is a business person who knows the product, its users and its money. They do
**not** know the code, the class names, the field names or the endpoints.

- Plain Egyptian Arabic (مصري مبسّط) or the plain everyday form of the language in `explainIn`, short sentences. Say what broke **for a human**, not what the developer wrote in
  the title.
- Product terms and roles stay in English: the names on the screens, Checkout, Invoice, Admin,
  API, Staging, Android, iOS, OTP; Provider, Customer, Guest, Admin.
- No class names, method signatures or stack traces. A quoted error string is allowed only as evidence inside a step.
- When the card is about text, translation or layout, say which language shows the problem, and write the on-screen
  wording exactly as the card quotes it.

Write `# <CARD> — شرح بالعربي`, then exactly these sections:

**`## ١. الكارت ده عن إيه؟`** 3–5 bullets, one line each: **المشكلة** / **السبب** (بلغة بسيطة) / **مين اللي بيتأثر** /
**الضرر** / **الحل اللي اتعمل**. A feature card uses **الميزة الجديدة** / **ليه محتاجينها** in place of
المشكلة/السبب. Add **فين** when the card names where it applies (الموقع / تطبيق Android / تطبيق iOS / الـ API).

**`## ٢. خطوات إظهار المشكلة (Steps to reproduce)`** Numbered, imperative, one action per step, each doable by a person in
a browser or by hand on a phone. No curl unless the card is API-only; then the endpoint goes on its own line. End with
**المتوقع** and **اللي بيحصل فعلاً**. A feature card titles it `٢. خطوات تجربة الميزة`. Several surfaces: one set each
under **على الموقع** / **على Android** / **على iOS**, only where the steps really differ.

**`## ٣. الحسابات والإيميلات المطلوبة`** Accounts by role only: Customer, a second Customer, Provider, Guest (not signed in), Admin.
Never an email, phone, password, token or the test code; one line says they come from the Staging test setup. Say the
state each account needs when the card depends on it: verified email and phone, a funded balance, a saved address, a
record of a given type that it owns. One line per message the flow sends (code, email, SMS, push): **مين بيستقبله /
المتوقع يوصله إيه / المفروض يعمل إيه**. Nothing is sent: `مفيش رسائل أو إيميلات في السيناريو ده.`

Last line, `مش متأكد:` — everything the evidence does not support. Never put it into the steps as fact. Quote, do not
paraphrase, anything you rely on ([how to use evidence](workflow.md#read-a-card)).

Reply `DONE <path>` plus at most 2 lines (bug or feature; messages involved or not). Evidence missing or empty →
`BLOCKED <path> not found`; do not search or open the tracker. Only a title → write what exists, the rest under `مش متأكد:`,
and say so in the reply. Asked for test cases, a verdict or a tracker call → decline that part in one line, do the
rest. Output not writable → `DONE (inline)`. Sample: [examples.md](examples.md#explanation).

## Explain

The mandatory shape whenever a card is explained to the QA lead: in chat, in the result file's explanation, or in a
message to a developer.

**The voice.** Business nouns only in the story: "العميل", "مقدّم الخدمة", "الطلب", "الدفع",
"الفاتورة", "الشحن", "الشكوى". No endpoint paths, status codes, field names or exception names in the explanation; they
belong in the evidence lines under it. Short labelled paragraphs, one idea each, a blank line between them. The language is
`explainIn` (the labels below are the Egyptian-Arabic set; translate them for another one); a technical term with no plain
equivalent stays in English.

**The blocks, in this order.** Skip one only when it genuinely does not apply, never because it is uncomfortable.

1. **الوضع.** The normal, working situation in one or two lines: who asks us for what.
2. **الغلط.** What we actually do wrong, in the concrete case, as plainly as it can be said.
3. **ليه ده غلط.** Why it is wrong on its own terms; say the quiet part out loud ("وده غلط. العميل دفع
   والطلب ماتسجلش"). When two outcomes mean two different things to the people involved, spell out what each one makes
   them see, pay or lose. That contrast is usually the whole bug.
4. **النتيجة.** The damage: to the customer, to the provider, to the product, and the cost: money held or lost, and how the
   product looks to them.
5. **الإصلاح.** What the fix does, one or two lines, in the same plain words.
6. **ليه مقدرتش أختبره.** Only when blocked: the obstacle in one sentence, in business terms.
7. **الإثبات.** Never just assert the obstacle; prove it with what you ran. Give the count and the identical outcome
   ("بعتّ 4 طلبات، كل واحد غلطان بشكل مختلف تمامًا، والمفروض كل واحد يجيب رد مختلف — الأربعة رجعوا نفس الرد بالحرف").
8. **إيه اللي ناقص.** The exact permission, login, fixture, build or decision you need and who gives it. Say plainly
   that you stopped and did not go on without it.
9. **إيه اللي جهزته.** What is already staged and waiting, so a "yes" costs one minute: the accounts, the
   record, the exact requests, and what each one proves either way.
10. **ضمانات السلامة.** When the ask carries any risk: the independent reasons it cannot do harm, counted ("تلات أسباب
    مستقلة تمنع ده"), then one literal stop rule, the single observation that means abort immediately.
11. **الحاجة الوحيدة اللي مش هتتختبر.** The honest residue, what you will not prove even with permission, written as a
    question for the developer. Always its own line, never buried at the end of a paragraph.

**Never** open with the endpoint, the payload or the status code; call something untestable without block 7; dress a
guess as a finding; or soften a wrong thing the app tells the user.

## Skeleton

The brief every path shares. Headings are exact for `explainIn: "ar"`; for another language keep their order and translate
them. The line under each says what it must carry.

```
# <CARD> — <عنوان بسيط بالعربي>

**Status:** <the tracker status> · **Surface:** <API | Web | Android | iOS | several> · **Priority:** <x> · **Depth:** <FAST | FULL COVERAGE>

> **فجوات في الأدلة — اقرأها قبل ما تبدأ**        ← only when the evidence has a real gap
> 1. <no comments / contradictory comments / no acceptance criteria / no stated surface / a fixture nobody can build>

## ١. الكارت ده عن إيه؟
The bullets of the explanation above, plus فين when the card names where it applies.

## ٢. خطوات إظهار المشكلة (Steps to reproduce)
A preconditions block first when fixtures are needed (which recipe builds them); numbered imperative steps a person can
do by hand; then **المتوقع** and **اللي بيحصل فعلاً**. Feature cards: «٢. خطوات تجربة الميزة». Several surfaces: one
labelled set of steps per surface, only where they differ.

## ٣. الحسابات والإيميلات المطلوبة
Accounts by role with the actor name used in the tables, the state each needs and the recipe that builds it; a missing
mapping is explicit. One line: the accounts and the test code come from the Staging test setup. One line per message
the flow sends, or «مفيش رسائل أو إيميلات في السيناريو ده.» Then the `مش متأكد:` list.

## ٤. Happy path test cases
The designer's table, reviewed, risk-ordered. Web: # / Case / Preconditions / Steps / Expected / Visual · skeleton /
Source / Priority. Mobile: the same with Platform after Case. API: one line pointing to
`designs/<CARD>.api.md` with the count of happy rows and the reviewer's verdict.

## ٥. Edge case test cases
The edge table, reviewed (web and mobile: with Type, Axis and the Visual · skeleton cell; the two fixed cases first).
API: one line pointing to the design file with the count of negative and edge rows.

## ٥ب. State variations and journeys
`### State variations` (V rows: the happy case each varies, the variation, expected, source) and `### Journeys` (J rows:
goal, ordered steps with screen and actor, end expected, source), reviewed. Reject one whose expected result has no
written source unless it is phrased as a dev question. FAST: «تصميم FAST: مفيش variations ولا journeys». A
full-coverage card with no journey says why here.

## ٦. Needs a human / not coverable
Case ids with the reason: real payment, real inbox, real push or SMS on a physical phone, a camera stream, a fixture
only a developer can seed, a wait with no shortcut, `blocked (tooling)` with its unblock note, a production-only
surface, the other platform not in scope.

## ٧. Evidence & sources
Table: source → what it contributed (the tracker fields, description, each comment and reply, linked cards, each
`knowledge/SYSTEM.md` row cited, with its id and level).

## ٨. Open questions for the developer          ← only if there are any
Numbered, each one answerable.

## Reviewer notes (brain)
3–6 blunt English bullets for the QA lead: what changed in the drafts and why; what the drafts got wrong.
```

"With emails" in a brief means which message the flow sends and what the person does with it, never a credential.

## Review

The reviewer is the product's senior QA. It gets the evidence, the explanation draft and the cases of ONE path, reads all three,
**reviews, then merges**; it does not rewrite from scratch. The evidence is the only truth for what the card says; the
drafts are proposals. Run every item, adversarially:

1. **Grounding.** Every claim in the explanation traces to the description, another card field, a comment or a reply. Delete
   or demote anything invented. When a comment and the description disagree: [how to use evidence](workflow.md#read-a-card).
2. **Reader test.** A customer or a support agent would understand every sentence. A leaked class name, field name, stack
   trace or endpoint in the prose → plain words, by [Explanation](#explanation).
3. **Repro steps really reproduce.** Ordered, no missing precondition, no fixture nobody created, doable by hand.
   **المتوقع** and **اللي بيحصل فعلاً** both present and different.
4. **Accounts and messages.** Any email, phone, password, token or test code → strip it, use the actor's role. When the
   flow sends something, the section says who receives it and what they do with it.
5. **Coverage.** Check the `Depth:` line against the card first, then review the cases by
   [case-design.md](case-design.md#review): quick for FAST, full for full coverage. Fix a wrong case and add a missing
   happy one.
6. **Risk order.** Money, a critical flow, personal data and access cases sit at P1, at the top.
7. **Executable.** An expected result that cannot be false ("works fine") → rewrite or cut. A write to a protected
   record or another person's record → cut and note it. A fixture built by clicking through setup screens that a recipe
   already builds → use the recipe.
8. **Honesty.** Unknowns go in `مش متأكد` and `Open questions`, never hidden. A real gap in the evidence (no comments,
   contradictory comments, no acceptance criteria, no stated surface) is said at the top.

**On the API path** the design has its own row-by-row review. Here run items 1–4, 6 and 8, check only the design's
`Depth:` line, and do not edit the design file. Sections ٤ and ٥ get one line each, pointing to it with its row counts.

Reply `DONE <path>` plus the status line; no output path → the full brief is the reply. Evidence missing →
`BLOCKED <path> not found`. A draft missing → do not fabricate it: ground what you can in the evidence and name the
missing draft at the top and in the notes. Drafts that contradict each other or the evidence → the evidence wins; say
so in the notes. Asked to run a test, touch a device or write to the tracker → decline that part in one line. Output not
writable → `DONE (inline)`.
