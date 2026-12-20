# Contributing to Mink

Start with the [demo](examples/demo/mink.yml) if you want to explore how the CLI, terminal UI and task runner fit together. For larger changes, [open an issue](https://github.com/yaroslavlky/mink/issues/new/choose) to discuss the workflow you want to improve.

## Run a local build

Use Node.js 24+ and the pnpm version pinned in [package.json](package.json). On Windows, use Windows PowerShell for process management. From the repository root, run the following commands.

```sh
corepack enable
corepack prepare pnpm@11.28.0 --activate
pnpm install --frozen-lockfile
pnpm build:packages
node packages/cli/dist/index.js list --config examples/demo/mink.yml --no-discovery
node packages/cli/dist/index.js ui --config examples/demo/mink.yml --no-discovery
```

Rebuild after editing a package to test your changes with the local CLI. The global `mink` command still uses the installed npm version.

## Find the right package

| Area                                               | Source                    |
| -------------------------------------------------- | ------------------------- |
| Configuration, discovery, execution and services   | [Core](packages/core/src) |
| Commands, flags and output                         | [CLI](packages/cli/src)   |
| Interactive screens, key bindings and translations | [TUI](packages/tui/src)   |
| Agent tools and permissions                        | [MCP](packages/mcp/src)   |
| Documentation website                              | [Docs](apps/docs)         |
| Regression and integration tests                   | [Tests](tests)            |

## Check your change

- For Markdown, run `pnpm format:check` and try any new examples. For the website, run `pnpm docs:dev` for a local preview and `pnpm docs:build` before opening a PR.
- For code, add a focused regression test and run `pnpm check` for linting, formatting, types and tests. Run `pnpm schema:check` if configuration changes.
- For packaging or CLI entry points, run `pnpm release:check` and `pnpm test:pack` after building the packages. These checks do not publish to npm.
- For a user-facing package change, run `pnpm changeset` and describe the effect on users. Repository-only documentation changes do not need a changeset. See the [release process](docs/releasing.md).

Describe how to reproduce the original problem and how you verified the fix. For terminal UI changes, include a screenshot or a short keyboard sequence. Remove tokens, private paths and environment values from examples and logs.
