<div align="center">
  <img src="assets/logo-rounded.png" alt="" width="80" height="80">

# Mink

**A terminal command palette and task runner for your repository.**

[![npm version](https://img.shields.io/npm/v/@yaroslavlky/mink?color=168799)](https://www.npmjs.com/package/@yaroslavlky/mink)
[![CI](https://github.com/yaroslavlky/mink/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/yaroslavlky/mink/actions/workflows/ci.yml)
[![Node.js 24+](https://img.shields.io/badge/Node.js-24%2B-43853d)](https://nodejs.org/)
[![MIT license](https://img.shields.io/badge/license-MIT-64748b)](LICENSE)

[Quick start](#quick-start) · [Try the demo](#try-the-demo) · [Documentation](https://yaroslavlky.github.io/mink/) · [Contributing](CONTRIBUTING.md)

</div>

Mink finds the scripts, Make targets and Compose services in your project. Type a few letters to find a task, fill in its inputs and preview the command before running it. Run the same tasks in CI with the Mink CLI.

[![Mink demo showing nine commands and the person and excited inputs for the selected greeting](assets/demo.png)](examples/demo/mink.yml)

<div align="center">

[English](README.md) · [Русский](README.ru.md) · [Deutsch](https://yaroslavlky.github.io/mink/de/) · [Français](https://yaroslavlky.github.io/mink/fr/) · [中文](https://yaroslavlky.github.io/mink/zh/)

</div>

## Quick start

Install the [scoped npm package](https://www.npmjs.com/package/@yaroslavlky/mink) with **Node.js 24+** on macOS, Linux or Windows. Windows also needs Windows PowerShell.

```sh
npm install --global @yaroslavlky/mink
```

In a project you trust, list the tasks Mink discovered and open the palette. You can start without a `mink.yml` file.

```sh
mink list
mink
```

Type to filter, then press <kbd>Enter</kbd> to configure the selected task. Use <kbd>Ctrl</kbd> + <kbd>O</kbd> for output and <kbd>Ctrl</kbd> + <kbd>S</kbd> for services.

Run `mink init` to save discovered commands to `mink.yml`. It leaves existing configurations intact. If a tool is missing, run `mink doctor` to check your environment.

The [quick start guide](https://yaroslavlky.github.io/mink/quickstart/) also covers pnpm, Bun, Yarn and interactive setup. For a new project, try `mink init --template node` in a directory without a configuration.

## Try the demo

The [demo project](examples/demo) uses only Node.js built-ins. With the CLI installed, start at the root of a Mink checkout.

```sh
cd examples/demo
mink run greet --param person=Ada --no-discovery
mink plan verify --no-discovery
mink run verify --no-discovery
```

The first command prints `Hello, Ada.` The plan shows what will run without starting any tasks. Running `verify` starts `lint` and `test` in parallel, then runs `build` only if both pass. The `--no-discovery` flag limits the demo to the commands in [mink.yml](examples/demo/mink.yml).

To try service management, open `mink --no-discovery` in the same folder and select `develop`. Mink starts a local HTTP server on port `4317`, waits for its health check and sends a request. Open **Services** to stop the server.

## Add a command to your project

Save this as `mink.yml` in an empty directory, or add `greet` to an existing `commands` map.

```yaml
version: 1
commands:
  greet:
    kind: command
    name: Greet a teammate
    exec: node
    args: ['-e', "console.log('Hello, ' + process.env.PERSON + '!')"]
    params:
      person: { type: string, env: PERSON, default: team }
```

Run `mink run greet` for `Hello, team!` or `mink run greet --param person=Ada` for `Hello, Ada!`. The palette turns `person` into a form field. Using `exec` and `args` passes arguments directly to Node.js across platforms.

## Explore Mink

| Goal                                                          | Guide                                                        |
| ------------------------------------------------------------- | ------------------------------------------------------------ |
| Find scripts in packages, workspaces, Makefiles and Taskfiles | [Discovery](https://yaroslavlky.github.io/mink/discovery/)   |
| Give tasks typed inputs, defaults and presets                 | [Parameters](https://yaroslavlky.github.io/mink/parameters/) |
| Share prerequisites, set timeouts and retry failed steps      | [Pipelines](https://yaroslavlky.github.io/mink/pipelines/)   |
| Check readiness, follow logs and restart processes            | [Services](https://yaroslavlky.github.io/mink/services/)     |
| Run only affected workspaces and reuse cached results         | [Monorepos](https://yaroslavlky.github.io/mink/monorepos/)   |
| Automate runs and consume JSON output                         | [CLI reference](https://yaroslavlky.github.io/mink/cli/)     |
| Connect an MCP client and restrict what it can run            | [Agents and MCP](https://yaroslavlky.github.io/mink/agents/) |

For a larger example, see the [store configuration](examples/clothing-store.mink.yml). The [configuration guide](https://yaroslavlky.github.io/mink/configuration/) and [JSON Schema](packages/core/schema/mink.schema.json) cover the available fields.

<details>
<summary>Copy a prompt for an agent to set up Mink in your repository</summary>

```text
You are configuring [Mink](https://yaroslavlky.github.io/mink/), a terminal command centre for repository tasks and local services. Before editing, read the [configuration guide](https://yaroslavlky.github.io/mink/configuration/) and use the [Mink JSON Schema](https://github.com/yaroslavlky/mink/blob/main/packages/core/schema/mink.schema.json) as the source of truth.

Explore this repository before changing anything. Identify its package manager, scripts, Makefile/Taskfile/Compose services, test and build commands, and local development workflow. Create or improve `mink.yml` with `version: 1` and a `commands` map. Give commands stable IDs and clear names. Prefer `kind: command` with direct `exec` and `args` for portable execution. Use `command` only for trusted shell code. Model multi-step workflows as `kind: pipeline` with named `steps`, `uses`, dependencies, and bounded parallelism. Add typed parameters, defaults, presets, and HTTP/TCP/process readiness checks only where they reflect the repository's real workflow.

Do not put secrets in `mink.yml`. Reference them through secret parameters or environment variables. Do not replace an existing configuration blindly. Preserve useful entries and explain any change. Validate with `mink check --no-discovery`, inspect at least one safe plan with `mink plan <command> --json`, and explain the resulting commands, parameters, and assumptions.
```

</details>

## Compatibility and privacy

Mink is preparing for 1.0. Projects use `version: 1` in `mink.yml`. The docs track `main`, which can include changes ahead of npm. See the [upgrade notes](https://yaroslavlky.github.io/mink/compatibility/) and [CLI changelog](packages/cli/CHANGELOG.md).

Mink sends no usage telemetry by default. Review commands and plugins before running them, and keep credentials out of configuration files. Read the [security guide](https://yaroslavlky.github.io/mink/security/).

## Contribute

[Report a bug or suggest a feature](https://github.com/yaroslavlky/mink/issues/new/choose) · [Build and test locally](CONTRIBUTING.md) · [Release process](docs/releasing.md) · [MIT license](LICENSE)
