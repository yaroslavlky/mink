import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { generateCi, writeJunit } from '../packages/core/src/index.js';
import { directory } from './helpers.js';

it('generates deterministic GitHub and GitLab CI using Node 24', () => {
  expect(generateCi('github', 'verify')).toContain('mink ci run verify --github-summary');
  expect(generateCi('github')).toContain('node-version: 24');
  expect(generateCi('gitlab', 'verify')).toContain('junit: mink-junit.xml');
});

it('writes escaped JUnit without overwriting an existing report', async () => {
  const dir = await directory();
  const file = join(dir, 'junit.xml');
  await writeJunit(file, 'test<&', {
    state: 'failed',
    exitCode: 1,
    signal: null,
    durationMs: 1250,
    timedOut: false,
    error: 'bad <value>',
  });
  expect(await readFile(file, 'utf8')).toContain('name="test&lt;&amp;"');
  await expect(
    writeJunit(file, 'test', {
      state: 'succeeded',
      exitCode: 0,
      signal: null,
      durationMs: 1,
      timedOut: false,
    }),
  ).rejects.toMatchObject({ code: 'EEXIST' });
});

it('renders versioned install manifests from all five archive digests', async () => {
  const dir = await directory();
  const render = () =>
    promisify(execFile)(process.execPath, ['scripts/portable-manifests.mjs', dir]);
  await expect(render()).rejects.toThrow(/ENOENT/);
  const { version } = JSON.parse(await readFile('packages/cli/package.json', 'utf8'));
  const files = ['darwin-arm64', 'darwin-x64', 'linux-arm64', 'linux-x64', 'windows-x64'].map(
    (id) => `mink-${id}.${id.startsWith('windows') ? 'zip' : 'tar.gz'}`,
  );
  for (const file of files) await writeFile(join(dir, file), file);
  await render();
  const formula = await readFile(join(dir, 'mink.rb'), 'utf8');
  const scoop = JSON.parse(await readFile(join(dir, 'mink.json'), 'utf8'));
  const winget = await readFile(join(dir, 'Yaroslavlky.Mink.yaml'), 'utf8');
  const sums = await readFile(join(dir, 'SHA256SUMS'), 'utf8');
  expect(scoop.version).toBe(version);
  for (const file of files) {
    const digest = createHash('sha256').update(file).digest('hex');
    expect(sums).toContain(`${digest}  ${file}\n`);
    const url = `https://github.com/yaroslavlky/mink/releases/download/v${version}/${file}`;
    for (const manifest of file.endsWith('.zip') ? [winget, JSON.stringify(scoop)] : [formula]) {
      expect(manifest).toContain(url);
      expect(manifest).toContain(digest);
    }
  }
});

it('can resolve the built VS Code extension entry point', async () => {
  const { main } = JSON.parse(await readFile('packages/vscode/package.json', 'utf8'));
  expect(await readFile(join('packages/vscode', main), 'utf8')).toContain('activate');
});
