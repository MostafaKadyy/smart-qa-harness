# Smart QE

A QA harness for AI agents (Claude Code, Codex and others). It takes a card from your tracker and carries it all the way:
evidence → plain explanation → reviewed test design → run → one clean retest → cold confirmation → result file and bug draft.
API, web, Android and iOS. It is about how to test, not about one product: yours goes in one settings file and one
knowledge folder.

## Map of the repo

[![Map of the files and how they connect](docs/map/map.png)](docs/map/index.html)

[docs/map/index.html](docs/map/index.html) is an interactive map, in Arabic: what each file does, why it exists and what it is
connected to. GitHub shows only its source, so open the file from your clone in a browser. It needs no server and no
network. It is a snapshot of 2026-12-30 and does not follow later changes.

## Start in a new project

You need Node 22.16 or newer, git and Chrome. Android needs the Android SDK, iOS needs a Mac with Xcode.

1. Use this repo as a template (or clone it) and open it in Claude Code.
2. Install and prepare. `setup` creates the local folders and turns the leak check before each commit on:

   ```sh
   npm install
   npm run setup
   ```

   Safari cases need one more command, after `npm install` so that it fits the installed version: `npx playwright install webkit`.

3. Type `/setup`. It asks about your product and fills `qe.config.json`.
4. Fill `secrets/` yourself; no agent reads it. One file per test account in `secrets/actors/`
   ([the shape](templates/actor.example.json)), and the values typed on the website in `secrets/browser.env`.
5. Restart the session so the browser and mobile servers start, then try one real card: `/card APP-123`. Not on Claude Code?
   Register the servers first: [Codex and other agents](#codex-and-other-agents).

`npm run doctor` tells you at any time what is wrong and what is still empty. **Until you list your test hosts, the gate
refuses every request.** That is on purpose.

### Codex and other agents

Only Claude Code reads `.mcp.json`. Another agent needs the same three servers (`playwright`, `playwright-safari`, `mobile`) in
its own settings: copy each command, its arguments and its `env` from `.mcp.json`, and run them from the repo root, because the
paths are relative. In Codex that is `~/.codex/config.toml`:

```toml
[mcp_servers.playwright]
command = "node"
args = ["node_modules/@playwright/mcp/cli.js", "--browser", "chrome"]  # and the other arguments of .mcp.json
cwd = "/full/path/of/this/repo"
```

Without them the agent can still prepare cards and test the API; web and mobile cards are blocked.

## Use it

| Say | What happens |
|---|---|
| `/card APP-123` | explanation, steps to reproduce, reviewed test cases. Nothing runs |
| `/start APP-123` | brief, run, retest, result file, bug drafts |
| `/start` · `/start prep` · `/start api` | the whole ready queue · only prepare it · one surface of it |
| `/start explore checkout` | look for defects no card asked about |
| «عايز نتيجة الكارت» | the saved result, without running again |

Nothing is written to your tracker until you say so for that card.

## Your tracker

Any tracker your agent can reach through a connector or a CLI, or a card you paste. These settings in `qe.config.json` fit it:

| Setting | What it takes |
|---|---|
| `project.cardPrefix` | `"SHOP"`, or `["SHOP", "MY_PROJ"]` for several projects |
| `tracker.readyStatus` | one status, or a list when it differs by project or card type |
| `tracker.bugAs` | where a confirmed bug goes: `comment` on the card, a `linked` card, or a `subtask` |
| `tracker.bugType` | the card type of a linked bug, `Bug` if you do not say |

| Tracker | A card is written |
|---|---|
| Jira `SHOP-42` | `SHOP-42` |
| ClickUp `86c1abcde` | `APP-86c1abcde`, with `APP` as your prefix |
| Azure DevOps `12345` | `APP-12345` |

## What to change for your project

| Yours | Where |
|---|---|
| hosts, languages, critical flows, protected records, card prefix, tracker, app ids | `qe.config.json` ([a filled example](templates/qe.config.example.json)) |
| what the product must do, with its source | [knowledge/SYSTEM.md](knowledge/SYSTEM.md) |
| your product's own weak spots | the "Project risks" table there |
| how to build test data | [fixtures/](fixtures/README.md) |
| how your API signs requests, if it does | a copy of `adapters/sign.example.mjs` |
| accounts and tokens | `secrets/` (never in git) |

The method in `qa/` should not need a change. When it does, change it there once: every agent reads the same page.

## What is where

| Path | Content |
|---|---|
| [qa/shared/rules.md](qa/shared/rules.md) | the rules, read first by every agent |
| [qa/shared/](qa/shared/workflow.md) | workflow, case design, brief, screen checks, reporting, backend tools, samples |
| [qa/api.md](qa/api.md) · [web](qa/web.md) · [android](qa/android.md) · [ios](qa/ios.md) | how to design and run a card on each surface |
| `.claude/` | the skills `smart-qe` and `setup`, five agents, `/card` and `/start` |
| `.agents/`, [AGENTS.md](AGENTS.md) | the same entry for Codex and other agents |
| `tools/` | `gate` (the one door to the backend), `claims` (who touches what), `live`, `lessons`, `leak`, `doctor` |
| `tests/` | the tests of those tools |
| `knowledge/` | what you learn about the product: facts, lessons, open questions |
| `fixtures/`, `templates/`, `adapters/` | test data recipes, empty shapes to copy, the signing example |
| `docs/map/` | the map above |
| `secrets/`, `work/`, `results/`, `briefs/`, `designs/`, `state/` | accounts, and what runs leave behind; local only |

## Good to know

- The gate checks what goes **through it**. The browser and mobile tools do not know the host list or the protected records;
  there the rules rely on the agent following them. Give the harness test accounts only.
- The leak check knows the values in the `.json` and `.env` files of `secrets/` and the shapes of common tokens; it says which
  other values it could not check. It cannot recognise every secret or a real
  person's name: look at what you commit.
- `qe.config.json`, `knowledge/` and `fixtures/` are in git. Once they describe your product, keep the repo private.
- Claims work between sessions on one computer, not between two.
- There is no saved replay, dashboard or scheduler, and no built-in tracker client: the tracker is reached through the
  connector you already use.

## Change the harness

```sh
npm run verify
```

Tests, links and leak check. It is offline and takes a few seconds.

## License and credits

[MIT](LICENSE).

The map's viewer is an adapted copy of the one in [code-graph](https://github.com/jsnavarroc/code-graph) (MIT,
[license](docs/map/LICENSE-code-graph.txt)).
