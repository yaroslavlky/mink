import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { publishGitHubRelease, releaseSource } from './github-release.mjs';

function fixture(t, version = '1.2.3') {
  const previous = process.cwd();
  const cwd = mkdtempSync(join(tmpdir(), 'mink-release-'));
  t.after(() => {
    process.chdir(previous);
    rmSync(cwd, { recursive: true, force: true, maxRetries: 5 });
  });
  process.chdir(cwd);
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.org');
  git('config', 'commit.gpgSign', 'false');
  mkdirSync('packages/cli', { recursive: true });
  writeFileSync('packages/cli/package.json', JSON.stringify({ version }, null, 2));
  writeFileSync(
    'packages/cli/CHANGELOG.md',
    `## ${version}\n\nNew feature\n\n## 1.2.2\n\nOlder notes\n`,
  );
  git('add', 'packages');
  git('commit', '-qm', 'Version packages');
  const target = git('rev-parse', 'HEAD');
  git('commit', '--allow-empty', '-qm', 'Update docs');
  const context = { repo: { owner: 'example', repo: 'mink' }, sha: git('rev-parse', 'HEAD') };
  const created = [];
  const repos = {
    getBranch: async () => ({ data: { commit: { sha: context.sha } } }),
    getReleaseByTag: async () => {
      if (created.length) return { data: created[0] };
      throw Object.assign(new Error('Missing release'), { status: 404 });
    },
    createRelease: async (release) => {
      created.push(release);
      return { data: { html_url: 'https://example.org/release' } };
    },
  };
  return { repos, context, target, git, created };
}

test('backfills the version commit once and includes only the current notes', async (t) => {
  const { repos, context, target, created } = fixture(t);
  await publishGitHubRelease(repos, context);
  await publishGitHubRelease(repos, context);
  assert.equal(created.length, 1);
  const [release] = created;
  assert.equal(release.tag_name, 'v1.2.3');
  assert.equal(release.target_commitish, target);
  assert.equal(release.make_latest, 'true');
  assert.equal(release.prerelease, false);
  assert.equal(release.generate_release_notes, true);
  assert.match(release.body, /New feature/);
  assert.doesNotMatch(release.body, /Older notes/);
});

test('accepts a matching annotated tag and keeps previews off Latest', async (t) => {
  const { repos, context, target, git, created } = fixture(t, '1.3.0-rc.1');
  git('tag', '-a', 'v1.3.0-rc.1', '-m', 'Preview', target);
  await publishGitHubRelease(repos, context);
  assert.equal(created[0].prerelease, true);
  assert.equal(created[0].make_latest, 'false');
});

test('refuses to publish a tag pointing at another commit', async (t) => {
  const { repos, context, git, created } = fixture(t);
  git('tag', 'v1.2.3', context.sha);
  await assert.rejects(publishGitHubRelease(repos, context), /Conflicting tag/);
  assert.equal(created.length, 0);
});

test('skips superseded runs and propagates API errors', async (t) => {
  const { repos, context, target, created } = fixture(t);
  repos.getReleaseByTag = async () => {
    throw Object.assign(new Error('Forbidden'), { status: 403 });
  };
  await publishGitHubRelease(repos, { ...context, sha: target });
  await assert.rejects(publishGitHubRelease(repos, context), /Forbidden/);
  assert.equal(created.length, 0);
});

test('does not construct a tag from an invalid package version', (t) => {
  fixture(t, 'not-a-version');
  assert.throws(() => releaseSource(), /did not match/);
});
