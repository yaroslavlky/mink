import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const manifest = 'packages/cli/package.json';

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

// Follow main's merge history so a later docs push can recover the original release commit.
export function releaseSource() {
  const { version } = JSON.parse(readFileSync(manifest, 'utf8'));
  assert.match(version, /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/);
  const sha = git(
    'log',
    '--first-parent',
    '-1',
    '--format=%H',
    '-G',
    '^[[:space:]]*"version":',
    '--',
    manifest,
  );
  assert.match(sha, /^[0-9a-f]{40}$/);
  assert.equal(JSON.parse(git('show', `${sha}:${manifest}`)).version, version);

  const changelog = readFileSync('packages/cli/CHANGELOG.md', 'utf8');
  const section = changelog.split(/^## /m).find((entry) => entry.startsWith(`${version}\n`));
  const notes = section?.slice(version.length).trim();
  const links = `[Documentation](https://yaroslavlky.github.io/mink/) · [CLI changelog](https://github.com/yaroslavlky/mink/blob/${sha}/packages/cli/CHANGELOG.md)`;
  return { version, sha, body: notes ? `${notes}\n\n${links}` : links };
}

export async function publishGitHubRelease(repos, context) {
  const { version, sha, body } = releaseSource();
  const tag = `v${version}`;
  const repo = context.repo;
  const main = await repos.getBranch({ ...repo, branch: 'main' });
  if (main.data.commit.sha !== context.sha) {
    console.log(`Skipping superseded run for ${context.sha}`);
    return;
  }
  try {
    await repos.getReleaseByTag({ ...repo, tag });
    console.log(`Release ${tag} already exists`);
    return;
  } catch (error) {
    if (error.status !== 404) throw error;
  }

  // GitHub ignores target_commitish if a tag already exists.
  const refs = git('tag', '--list', tag);
  if (refs)
    assert.equal(git('rev-parse', `refs/tags/${tag}^{commit}`), sha, `Conflicting tag ${tag}`);

  const prerelease = version.includes('-');
  const { data } = await repos.createRelease({
    ...repo,
    tag_name: tag,
    target_commitish: sha,
    name: `Mink ${version}`,
    prerelease,
    make_latest: prerelease ? 'false' : 'true',
    generate_release_notes: true,
    body,
  });
  console.log(`Created ${data.html_url}`);
}
