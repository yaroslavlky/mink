# Releases

Run `pnpm changeset` for user-facing changes. The four runtime packages share
one version. The release workflow opens a version PR with changelogs. After
the version PR merges and CI passes, separate jobs create the GitHub source
release and publish the npm packages. Prereleases use the `next` dist-tag.

See [publishing and recovery](../docs/releasing.md) for setup and troubleshooting.
