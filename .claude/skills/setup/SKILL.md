---
name: setup
description: Fits this QA harness to a project - fills qe.config.json, the product reference, the first actors and fixtures, and checks the result offline. Use on the first run in a new project, when the doctor prints "fill" lines, or when the user says "set up the harness", "customize it for my project", «جهز الهارنس», «ظبطها على المشروع».
---

# Fit the harness to a project

Goal: `npm run doctor` prints no `WRONG` and no `fill` line, and the first real card can be briefed. Ask only for what you
cannot find. Never ask for a password, token or code in chat, and never open `secrets/`.

1. **Look first.** `npm run doctor`. Read `qe.config.json`, `templates/qe.config.example.json`, and any documents the user
   points to (an API file, a README, requirements).
2. **Ask in one message** for what is missing, with a suggested answer for each:
   - the product's name, the card prefix (`SHOP` in `SHOP-42`; several projects, several prefixes; ids with no
     prefix, as in ClickUp and Azure DevOps, get one you choose), the QA lead, the reply language;
   - the test hosts, and **the production hosts** so they can be refused by name;
   - the app's languages; the platforms in scope and the test app ids;
   - the critical flows: the three to seven outcomes the product exists for;
   - records nobody may change on the test environment;
   - the tracker, the status or statuses that mean "ready for QA", and its lists or projects;
   - where a confirmed bug goes: a comment on the card, a linked bug card or a subtask, and the card type for bugs
     ([the choice](../../../qa/shared/reporting.md#where-the-bug-goes)).
3. **Write `qe.config.json`.** Hosts are exact, without `https://`. An API that signs its requests gets its own signer,
   copied from `adapters/sign.example.mjs`. Show the user the hosts you wrote and get a yes: the gate trusts this list.
4. **Local setup.** `npm install`, then `npm run setup` (local folders, the pre-commit hook).
5. **Actors.** Tell the user which files to fill by hand: `secrets/actors/customer.json` and a second customer, from
   `templates/actor.example.json`; `secrets/browser.env` for the website. They must be synthetic accounts.
   `node tools/gate.mjs --actors` shows what is there, without secrets.
6. **Knowledge.** Put the API file in `knowledge/sources/`. Fill the "Shared API contract" rows and one module per area of the
   product in `knowledge/SYSTEM.md`, only from written documents, each with its source. What is not written is a GAP row.
7. **Check.** `npm run verify`. Then one harmless guest GET on the test API with `--dry-run`, and, on the user's yes, for real.
8. **Say what is ready and what is not,** and offer to brief one real card with `/card`.

Do not rewrite the method pages in `qa/` to fit the product: product facts go in the settings and the knowledge.
