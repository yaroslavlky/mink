# Publishing Mink

Mink publishes four public packages from this repository:

- `@yaroslavlky/mink-core`
- `@yaroslavlky/mink-tui`
- `@yaroslavlky/mink-mcp`
- `@yaroslavlky/mink`, which installs the `mink` command

The npm name `mink` belongs to a different project. The scope above follows the
GitHub owner; verify that the maintainer owns this npm scope before the first
publication. npm and pnpm consume the same npm registry publication.

## One-time setup

1. Enable GitHub Actions and allow Actions to create pull requests in repository
   settings. Create the GitHub environment `npm`.
2. npm trusted publishers are configured per package. If the packages do not yet
   exist, bootstrap them from an authenticated maintainer session. Build and
   inspect the actual release tarballs first:

   ```sh
   pnpm install --frozen-lockfile
   pnpm build:packages
   pnpm check
   pnpm schema:check
   pnpm release:check
   pnpm test:pack
   pnpm release:pack
   ```

   Publish the tarballs in `work/release/` in dependency order: core, TUI, MCP, CLI.
   Use `npm publish <tarball> --access public` from an npm session with publishing
   permission and the account's required authentication. Do not publish directly
   from workspace folders: `pnpm pack` resolves `workspace:` and `catalog:` ranges.

3. For **each** package, configure an npm GitHub Actions trusted publisher with:
   owner `yaroslavlky`, repository `mink`, workflow `release.yml`, environment `npm`.
   The filename is case-sensitive. No long-lived `NPM_TOKEN` is needed afterward.
4. After the bootstrap, use the release workflow for subsequent versions. It uses
   Node 24 and its modern npm CLI, `id-token: write`, and `npm publish --provenance`.

Publication to the public registry is not performed by local tests.

## Normal release

Run `pnpm changeset` with a user-facing change. Changesets keeps all four runtime
packages in one fixed version group and updates their changelogs. Pushes to `main`
run the full reusable CI matrix. Pending changesets open or update a version PR.
After a version PR merges and CI passes, two jobs run independently.

- `github-release` publishes a source release using the version in
  `packages/cli/package.json`. It needs only the repository token with
  `contents: write`. A delayed or failed npm upload does not block this job.
- `release` builds and inspects the tarballs, then publishes core → TUI → MCP →
  CLI through the `npm` environment. Check this job for npm availability.

## GitHub Releases

Each verified push at the tip of `main` checks whether the current version
already has a release. If it is missing, the job targets the first-parent
commit that last changed the CLI version, even if a later documentation change
triggered the run. The release includes the matching CLI changelog section
and GitHub-generated notes. Stable versions become **Latest**. Versions such as
`1.0.0-rc.1` are marked as prereleases and leave **Latest** unchanged.

The job leaves existing releases intact and refuses a conflicting tag. After
fixing an error, run **Release packages** on `main` to recover the current
version. Earlier versions are not backfilled. A push without a version bump
does not create another release. Manual runs on other branches skip publication.

## npm publication

Prerelease versions use npm's `next` dist-tag. Normal versions use `latest`.
Use Changesets prerelease mode (`pnpm changeset pre enter next`) when preparing a
prerelease train; leave it with `pnpm changeset pre exit` when appropriate.

The two jobs use separate concurrency groups. On a partial publication failure,
rerun the workflow on the current `main` branch. Both jobs skip superseded commits.
Existing versions must have matching
tarball integrity to be reused. A mismatching published version requires a new
version; the script will never overwrite or unpublish it.

## Recovering from a partial release

If npm returns `E404` on a publish PUT, check that the named package exists and
the maintainer has publishing rights. Verify the trusted publisher on that exact
package, including the GitHub environment `npm`. Each of the four packages has
its own settings. The error alone does not distinguish an absent package from
a permissions problem. Check `npm view @yaroslavlky/mink-mcp dist-tags` and
the corresponding versions for core, TUI and CLI. Never rebuild a changed
package under a version that has already been published.

`pnpm release:check` verifies that the Changesets group matches the release
script. After publishing, the script installs the exact CLI from public npm in
a temporary project, checks all four installed versions and runs `--version`
and `check --json`. Only a successful verification produces the release result
included in the `npm-packages` artifact.

## Portable builds

Run **Portable archives** on the release tag. The read-only workflow packages
the current workspace tarballs with Node 24, unpacks each archive and checks
the launcher. Linux and macOS support x64 and arm64. Windows targets x64.
The `portable-release` artifact includes all five archives, `SHA256SUMS` and
generated Homebrew, Scoop and WinGet manifests. Verify the tag and checksums
before attaching the archives to the matching GitHub release. Submit manifests
only once their download URLs are live. These steps are separate from npm
publication and the archives are unsigned.

For local builds run `pnpm build:packages` followed by `node scripts/portable.mjs`.
The script needs npm access, the Node license on GitHub and system tar. Windows
also needs the .NET Framework compiler. With all five archives in `work/portable`,
run `node scripts/portable-manifests.mjs` to generate the manifests and digests.

## Installation verification

`pnpm test:pack` starts a temporary authenticated Verdaccio registry, publishes the
four tarballs there, then installs them **globally** using both npm and pnpm into
isolated prefixes. It checks the generated executable, version, portable arguments,
doctor, plan JSON, type declarations, and rendering with the installed React/Ink.
Internal packages resolve through the registry; there are no workspace overrides.
Registry state, credentials, installed files and processes are removed afterward.

CI targets Linux, macOS and Windows on x64 and ARM64. Windows process ownership uses
PowerShell/.NET and a suspended process assigned to a kill-on-close Job Object;
no npm native-addon compilation is required. Linux/macOS use POSIX process groups.
