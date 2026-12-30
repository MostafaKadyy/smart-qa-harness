# QA harness in Claude Code

The rules live in one file that every assistant reads. It is loaded here:

@qa/shared/rules.md

This page adds only what is special to Claude. Sessions open at the repo root. What is where: [README.md](README.md).

## Start

- First time in a project, or `npm run doctor` still prints `fill` lines: `/setup`.
- `/start` or «ابدأ»: the QA cycle. `/start prep`, `explore [area]`, `api`, `web`, `android`, `ios` or card ids narrow it
  ([modes](qa/shared/workflow.md#modes)).
- `/card <CARD>`, or a bare card id: the brief and the reviewed design. Nothing is executed.
- Any other QA request: the `smart-qe` skill names the `qa/` file to open. Open only the sections the step needs.

## Agents and models

| Agent | Job | Model |
|---|---|---|
| `card-intel` | writes the evidence file from one saved card | Sonnet |
| `card-explainer` | the plain explanation | Sonnet |
| `case-writer` | the test design, for one named surface | Opus |
| `case-reviewer` | reviews a design and the brief; confirms a failure without the tester's conclusion | Opus |
| `card-tester` | runs one card on one named surface: API, web or Android | Sonnet |

- The main session hands out the work, reads the tracker and runs iOS. At most 4 card sessions at once
  ([sessions](qa/shared/workflow.md#sessions)).
- Pass an agent paths, the surface and card-specific notes. Do not paste contents or repeat its rules.

## Tools

- `.mcp.json` starts `playwright` (Chrome), `playwright-safari` (WebKit) and `mobile` (emulator and simulator). They need
  `npm install` and a restart of the session.
- `.claude/settings.json` blocks reading `secrets/` and the usual request commands in Bash and PowerShell (`curl`, `wget`,
  `Invoke-WebRequest`, `Invoke-RestMethod`). It is a help, not a full barrier: a script can still send a request. The rule
  stands without it: every request goes through [the gate](qa/shared/backend.md#gate).

## Changing the harness

- Edit, then run `npm run verify` (tests, links, leak check). It is offline. Report it as passed only when you saw it pass.
- A rule is written once, in `qa/`. A project fact goes in `qe.config.json` or `knowledge/`, never into the method pages.
