<div align="center">
  <img src="assets/logo-rounded.png" alt="Mink logo" width="112" height="112">

# Mink

**Your repository's command centre, in the terminal.**

Find commands, fill in parameters, run pipelines, and manage local services from one palette.

[English](README.md) · [Русский](https://yaroslavlky.github.io/mink/ru/) · [Deutsch](https://yaroslavlky.github.io/mink/de/) · [Français](https://yaroslavlky.github.io/mink/fr/) · [中文](https://yaroslavlky.github.io/mink/zh/)

<a href="https://yaroslavlky.github.io/mink/"><img src="https://raw.githubusercontent.com/yaroslavlky/mink/main/apps/docs/public/og.png" alt="Mink — terminal command palette" width="720"></a>
</div>

Mink is a terminal command centre for **Windows, Linux, and macOS** on **Node.js 24+**. It discovers the scripts and task files already in a repository, then gives them typed inputs, previews, execution plans, logs, and service controls. Windows uses Windows PowerShell and Job Objects for process ownership. Licensed under MIT.

## Install

Mink is published to npm and works with npm, pnpm, Bun, and Yarn. Install it globally with your preferred package manager:

```sh
npm install --global @yaroslavlky/mink
# pnpm add --global @yaroslavlky/mink
# bun add --global @yaroslavlky/mink
# yarn global add @yaroslavlky/mink

mink doctor
mink
```

The command is always `mink`. The unscoped `mink` package belongs to another project.

## Start in an existing repository

```sh
cd your-repository
mink init
mink
```

`mink init` creates `mink.yml` without overwriting an existing configuration. Even without a file, Mink discovers scripts in the nearest `package.json`, npm/pnpm/yarn workspaces, `scripts/*.sh`, Makefiles, Taskfiles, and Compose files.

Use `mink init --interactive` to choose which discovered commands to save.
Try a project template with `mink init --template node`, `python`, `rust`, `go`,
`monorepo` or `compose-stack` in a directory without an existing configuration.

### Try a workflow

From a checkout with the CLI installed, try the [demo](examples/demo/mink.yml).
It only needs Node.js. The [store example](examples/clothing-store.mink.yml)
shows a larger project with services and pipelines.

```sh
cd examples/demo
mink list --no-discovery
mink run verify --dry-run --json --no-discovery
mink run verify --no-discovery
```

Read the [0.9 upgrade notes and compatibility policy](apps/docs/content/compatibility.mdx).
For a complete guide, visit [the documentation](https://yaroslavlky.github.io/mink/quickstart/).

## Give this prompt to an agent

```text
You are configuring [Mink](https://yaroslavlky.github.io/mink/), a terminal command centre for repository tasks and local services. Before editing, read the [configuration guide](https://yaroslavlky.github.io/mink/configuration/) and use the [Mink JSON Schema](https://github.com/yaroslavlky/mink/blob/main/packages/core/schema/mink.schema.json) as the source of truth.

Explore this repository before changing anything. Identify its package manager, scripts, Makefile/Taskfile/Compose services, test and build commands, and local development workflow. Create or improve `mink.yml` with `version: 1` and a `commands` map. Give commands stable IDs and clear names. Prefer `kind: command` with direct `exec` and `args` for portable execution; use `command` only for trusted shell code. Model multi-step workflows as `kind: pipeline` with named `steps`, `uses`, dependencies, and bounded parallelism. Add typed parameters, defaults, presets, and HTTP/TCP/process readiness checks only where they reflect the repository's real workflow.

Do not put secrets in `mink.yml`; reference them through secret parameters or environment variables. Do not replace an existing configuration blindly: preserve useful entries and explain any change. Validate with `mink check --no-discovery`, inspect at least one safe plan with `mink plan <command> --json`, and explain the resulting commands, parameters, and assumptions.
```

## What it does

- A CLI with cached workflows, graph and environment inspection, and a per-project supervisor for detached services, logs, events, scaling, and run history.
- A permission-aware stdio MCP server with redacted plans, bounded runs, resources, prompts, reports, and structured failure explanations.
- Workspace dependency graphs, affected/filter selection, namespaced config composition, deep dry-runs, critical-chain analysis, signed remote-cache providers, and repository pruning.
- Trusted plugin contracts, broad static task discovery, portable runners, typed configuration helpers, Git hooks, tool requirements, imports, and starter templates.
- Non-interactive CI with JUnit, GitHub summaries and explicit OpenTelemetry export; experimental portable archives and a thin VS Code client.

Mink performs no anonymous telemetry. Network activity only occurs for explicit configured features.

- Fuzzy command search, favourites, history, typed forms, command previews, and foreground stdin.
- YAML and JSON Schema validation before execution, with cycle and reference checks.
- Typed `string`, `number`, `boolean`, `select`, `port`, `path`, and `secret` parameters, defaults, conditions, and presets.
- Nested DAG pipelines with shared prerequisites, bounded concurrency, retries, timeouts, and failed-branch reruns.
- Streamed stdout and stderr, cancellation, timeouts, JSONL logs with secret redaction, and POSIX process groups or Windows Job Objects.
- Services with process/TCP/HTTP readiness, continuous health checks, bounded restarts, logs, stop/restart/kill, and health URLs.
- Content-addressed local caching for commands that declare `sources`, with `mink why`, `mink cache`, and `--force`.
- Profiles, layered env files, per-OS overrides, aliases, selectors, confirmations, matrices, hooks, conditions, locks, and passthrough arguments.
- Graph, environment, formatting, linting, explanation, summary, fuzzy choice, shell completion, upgrade, and global-config commands with JSON output.

## Example configuration

```yaml
version: 1
repository:
  name: My project
commands:
  greet:
    kind: command
    name: Greet the team
    exec: node
    args: ['-e', "console.log('Hello, ' + process.env.PERSON)"]
    params:
      person: { type: string, env: PERSON, default: team }
  check:
    kind: pipeline
    name: Check the project
    max_parallel: 2
    steps:
      greeting: { uses: greet, with: { person: Mink } }
```

Use `exec` and `args` for portable commands: arguments are passed directly, without a shell. `command` remains available for trusted shell code and uses `/bin/sh` on Linux/macOS or Windows PowerShell on Windows.

## Develop from a checkout

```sh
corepack enable
corepack prepare pnpm@11.28.0 --activate
pnpm install
pnpm build:packages
pnpm check
pnpm test:pack
pnpm docs:build
```

The [demo project](examples/demo/mink.yml) runs without external dependencies. The full release and trusted-publishing setup is in [docs/releasing.md](docs/releasing.md).
