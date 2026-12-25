<p align="center">
  <img src="assets/banner.svg" alt="rules-to-tests" width="880">
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT"></a>
  <img src="https://img.shields.io/badge/node-%E2%89%A518-green.svg" alt="Node 18+">
  <img src="https://img.shields.io/badge/dependencies-0-brightgreen.svg" alt="zero dependencies">
</p>

<p align="center"><b>English</b> · <a href="README.vi.md">Tiếng Việt</a></p>

# rules-to-tests

**A rule broken for the third time should stop being written down and start being red.** A Claude Code plugin that
turns such a rule into a check your CI runs - with zero dependencies.

> **Demo GIF — not recorded yet.** Record a 15–20 second clip following
> [docs/demo-script.md](docs/demo-script.md), save it as `assets/demo.gif`, and replace this
> block with the image line that file shows.

## The problem

Some rules get forgotten over and over. Familiar examples: *only one place may write to the shared
ledger* · *never search a code column with a wildcard pattern* · *two hand-copied config files must
stay identical*.

You remind people. You write it in the docs. Three weeks later it is broken again.

Not because anyone is lazy — because **nothing goes red when it is violated.** A rule that lives in
memory competes with everything else living in memory, and it loses.

| Times broken | What to do |
|---|---|
| 1 | mention it in the session |
| 2 | write it in the project rules |
| **3** | **stop writing. Make it red.** |

## What this does

| Command | What it does |
|---|---|
| `/rules-to-tests:choose` | Decides whether a rule is worth automating at all, and which of four checkable shapes it fits. Blocks both failure modes: nailing down a rule nobody has broken, and trying to check a rule that needs intent to judge |
| `/rules-to-tests:lint` | Runs the rules declared in `rules.json` and explains each violation — where, why the rule exists, how to fix it, and when an exception is more honest than a fix |
| `/rules-to-tests:new <rule in plain words>` | Turns a sentence into something runnable, then **forces the reverse check**: break it on purpose, watch the test go red, restore |

Four checkable shapes, and only four:

| Shape | Example |
|---|---|
| **forbid a pattern** | only `ledger.js` may write to the ledger table |
| **require a pattern** | every migration declares `created_at` and `created_by` |
| **two files identical** | shared config copied into two packages must not drift |
| **threshold** | a pointer rule file stays under 10 lines |

A rule that needs *intent* to judge ("name things clearly") is not on this list, on purpose.
Nailing those down produces false alarms, and false alarms tend to get switched off.

## The part that actually matters

```bash
/rules-to-tests:new "only ledger.js may write to the ledger"
```

generates the test — and then makes you prove it works:

```
1. run it now        → RED, points at src/returns.js:4
2. fix the violation → GREEN
3. break it again    → RED again
```

**Step 3 is the product.** A test that has never been red looks exactly like a test that is
protecting you. The difference only shows up the day it should have caught something.

The tools refuse every path to a false green: an empty scan scope, an `--only` that matches no
rule id, a malformed pattern, a `maxLines` that is not a number — all of these go **red at config
load**, never quietly pass.

## Install

```bash
claude plugin marketplace add datonefeed/rules-to-tests
claude plugin install rules-to-tests@rule-tests-marketplace
```

One step, Claude Code 2.1.275+ — inside a session:

```
/plugin install rules-to-tests --marketplace datonefeed/rules-to-tests
```

or from a shell:

```bash
claude plugin install rules-to-tests --marketplace datonefeed/rules-to-tests
```

Try it without installing:

```bash
git clone https://github.com/datonefeed/rules-to-tests
claude --plugin-dir ./rules-to-tests
```

Needs Node 18 or newer. No npm install.

### "Host key verification failed" when installing or updating

Claude Code fetches the plugin with git. It tries SSH first and falls back to HTTPS when SSH fails -
but not when your machine has never seen GitHub's SSH host key: then it stops at
`No ED25519 host key is known for github.com … Host key verification failed`. Add the key once,
after checking its fingerprint against GitHub's official page ("GitHub's SSH key fingerprints"):

```bash
ssh-keyscan -t ed25519 github.com > github.key
ssh-keygen -lf github.key        # must print the ED25519 fingerprint published by GitHub
cat github.key >> ~/.ssh/known_hosts
```

Do not add the key if the fingerprint differs. Then run the install or `claude plugin update` again.

## Quick start

There is a worked exercise in [`examples/loyalty-service/`](examples/loyalty-service/): two rules
written in prose, and **two real violations** planted in the source. Turn the rules into something
runnable, watch them go red on the right lines, fix, and break them again.

## Prove a rule, don't trust it

`rule-lint` tells you whether the code breaks a rule. It cannot tell you whether your pattern means
anything. Two tools can:

```bash
node scripts/rule-history.mjs --files "src/**/*.js" --forbid "points_ledger"   # how often was it broken, and where
node scripts/rule-proof.mjs                                                    # can every rule actually go red
```

`rule-proof` keeps real violations next to the rules, in `rules.proof.json`. It rewrites each one the
way a colleague or a formatter would (other quotes, line breaks, a call split into a variable,
`node:fs` vs `fs`) and fails if the result changes. On its first run here it found that our own
`HOOK-02` had been green on `import { execSync } from 'child_process'` since v0.2.0.

Format and gradual adoption: [references/proof-and-history.md](references/proof-and-history.md).

## This repo runs its own tool on itself

`rules.json` at the root declares four rules about this package, and CI runs `rule-lint` against
this repository on every push:

| Rule | What it guards |
|---|---|
| `HOOK-01` | no hook may ever exit non-zero, on any branch |
| `HOOK-02` | no hook may touch the network or spawn a process |
| `DOC-01` | a pointer rule file stays short and names the real source |
| `CLI-01` | every script accepts `--exit-zero` |

That last one caught a brand-new script during v0.3 development, on its first run. This is not
decoration: before v0.3 this repo had **no** `rules.json`, which an independent reviewer called
"a hook that is clinically dead at home".

## Benchmark

There is no benchmark for rules-to-tests yet, so this README makes no measured claim about how much it helps. What backs the
behaviour described here is the test suite (`node --test "tests/*.test.mjs"`, no Claude, no network). The one plugin in
the trio with a measured benchmark is html-to-code-handoff - see its
[`benchmarks/`](https://github.com/datonefeed/html-to-code-handoff/tree/main/benchmarks).

## Part of a trio

Three plugins that each run alone and connect through **versioned files**, never by calling each
other:

```
  design file
       │
       ▼
  ① scan  ② convert  ③ review   html-to-code-handoff   →  parity-table v1
       │  ↘ a repeated mistake?
  ④ new                          rules-to-tests  (this one)  →  rules.json v1
       │  ↘ a lesson worth keeping?
  ⑤ memory                       ai-rules-setup        →  lessons v1
```

| Repo | Use it when |
|---|---|
| [html-to-code-handoff](https://github.com/datonefeed/html-to-code-handoff) | A design has to become code, and every gap - including places where the design contradicts itself - must reach a person instead of being settled quietly |
| **rules-to-tests** (this one) | The same mistake keeps coming back and writing it down again has stopped working |
| [ai-rules-setup](https://github.com/datonefeed/ai-rules-setup) | Agent rules have sprawled, or two rule files have drifted apart |

Each arrow is **one two-line suggestion** (what to do next; how to install it and how to turn hints off), never an automatic call. Turn the suggestions off
with `PLUGIN_TRIO_HINTS=0`. File formats: [docs/interop.md](docs/interop.md) — identical in all
three repos. Install all three: [datonefeed/claude-plugins](https://github.com/datonefeed/claude-plugins).

> **About the cross-plugin hints.** `PLUGIN_TRIO_HINTS=0` turns off the **generated hint line**.
> It does not remove the prose in the skill that says a next step exists — that is instruction for
> the model, not a switch. Set the variable in the shell environment you launch Claude Code from.
>
> **Do not register two marketplaces for the same plugin.** Pick **one**: either this repo's own
> marketplace, or the shared `datonefeed/claude-plugins`.

## Running in CI without a database

The most common reason a project runs no tests in CI is *"our tests need a seeded database"*. That
is true **only of functional tests**. Architecture rules read source files, run in seconds, and
need nothing — and they catch a class of mistake people forget often.

[references/ci-without-db.md](references/ci-without-db.md) ·
[templates/ci.template.yml](templates/ci.template.yml)

## What the hooks do, and how to turn them off

Two hooks. Both look for `rules.json` in the working directory, then upwards to the root of the git repo, and only speak
when something violates it. A broken `rules.json` is reported once per session, because silence would look like a pass:

| | After Claude writes a file (`PostToolUse`) | At the end of a turn (`Stop`) |
|---|---|---|
| File | `hooks/edit-feedback.mjs` | `hooks/rule-lint-warning.mjs` |
| Tells | **Claude**, plus one line so you know it did | **you** |
| Checks | the one file just written | the whole project |

They **never block** (always exit 0, on every branch including errors), **never write** anything
into your project, and **never touch the network** — `HOOK-01` and `HOOK-02` above are the tests
that keep that true. Installing changes nothing until a `rules.json` exists.

Turn it off: `/plugin disable rules-to-tests`, or delete `hooks/hooks.json` from your copy.

## Limits — read this before trusting it

- **It guards against accidental violations, not deliberate evasion.** A rule catches the code people
  write when they forget the rule. It does not try to stop someone determined to slip past it: a
  comment inserted inside a forbidden name, a name built from concatenated strings, an indirect call.
  Some of those happen to be caught, but a deliberate bypass that gets through is a **stated limit, not
  a bug**. If you need to stop deliberate evasion, that is a code review and access-control problem.
- **Pattern matching, not a parsed syntax tree.** It reads text. A rule that needs real parsing is
  out of scope on purpose — see [references/beyond-grep.md](references/beyond-grep.md).
- **It cannot judge intent.** Four shapes, listed above. Anything else belongs in a review, not in
  a linter.
- **A green run means the declared rules held**, not that your architecture is sound.
- **An exception is a feature, not a defeat** — but it must carry a reason and a date. See
  [references/allow-list.md](references/allow-list.md).
- `claude plugin eval` ships with 5 cases but **has never been run**; see `CHANGELOG.md`.

**Non-interactive runs (`claude -p`, CI, one agent calling another).** Nobody is there to approve
anything, so three things behave differently - seen in independent trial runs (CHANGELOG), not assumed:

- **Writing files is refused by default.** `new` writes into your project. Run with `--permission-mode acceptEdits`, or
  approve interactively. This plugin deliberately does **not** pre-grant `Write` or `Edit`: that
  would let it write anywhere in your project without asking, every time a skill runs.
- **Your project's own test command is refused** (`npm test`, `node --test`…). The plugin does not
  grant itself permission to run your code. To let a skill run your tests, grant exactly that, for
  example `--allowedTools "Bash(npm test *)"`.
- **The plugin's own scripts are pre-approved**, as single Bash commands. Its reference docs sit
  outside your working directory, so reading them directly is refused too; skills print them with
  `scripts/read-doc.mjs` instead.

## Known issues

Open medium and minor issues for this version - each with what happens, why it is not fixed yet, and
how to work around it - are listed in [docs/known-issues.md](docs/known-issues.md). Severe issues
(a green result on something broken, lost or overwritten user data, a main command that does not run)
are fixed before a release, not listed there. Decisions behind recent changes, with the measurements
and the dissent, are in [docs/decisions/](docs/decisions/).

## Contributing

Start with [docs/issues-draft.md](docs/issues-draft.md) — five scoped tasks with the file to change
and the condition for done.

One rule above all others: **new behaviour needs a test, and the test must be able to fail.** Break
the thing your new test guards, run it, confirm it goes red, and paste that red run into the pull
request. `node --check` passing is not evidence — this repo's CI generates a test, runs it, and
*requires it to be red*.

- [CONTRIBUTING.md](CONTRIBUTING.md) · [AGENTS.md](AGENTS.md) (the real rules of this repo)
- [docs/roadmap.md](docs/roadmap.md) — ten things deliberately **not** built, each with its reason
- [SECURITY.md](SECURITY.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)

## Licence

MIT.
