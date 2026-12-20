import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from './process.mjs';
import { root, packPackages } from './release.mjs';

const windows = process.platform === 'win32';
const platform = windows ? 'windows' : process.platform;
const temporary = await mkdtemp(join(tmpdir(), 'mink-portable-'));
const stage = join(temporary, 'app');
const output = join(root, 'work', 'portable');
const archive = join(output, `mink-${platform}-${process.arch}.${windows ? 'zip' : 'tar.gz'}`);
try {
  const artifacts = await packPackages(join(temporary, 'packages'));
  await mkdir(stage);
  await mkdir(output, { recursive: true });
  await writeFile(join(stage, 'package.json'), '{"private":true}');
  run(
    'npm',
    [
      'install',
      '--no-save',
      '--ignore-scripts',
      '--no-audit',
      '--no-fund',
      '--no-bin-links',
      ...artifacts.map((item) => item.file),
    ],
    { cwd: stage, stdio: 'inherit' },
  );
  const license = await fetch(
    `https://raw.githubusercontent.com/nodejs/node/${process.version}/LICENSE`,
  );
  assert.ok(license.ok, 'Cannot retrieve the Node.js license');
  await writeFile(join(stage, 'NODE-LICENSE'), await license.text());
  await copyFile(join(root, 'LICENSE'), join(stage, 'LICENSE'));
  await copyFile(process.execPath, join(stage, windows ? 'node.exe' : 'node'));
  if (windows) {
    const compiler = join(
      process.env.WINDIR,
      'Microsoft.NET',
      'Framework64',
      'v4.0.30319',
      'csc.exe',
    );
    run(
      compiler,
      ['/nologo', '/target:exe', '/out:mink.exe', join(root, 'packaging', 'launcher.cs')],
      { cwd: stage, stdio: 'inherit' },
    );
  } else {
    await writeFile(
      join(stage, 'mink'),
      `#!/bin/sh
root=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd) || exit 1
exec "$root/node" "$root/node_modules/@yaroslavlky/mink/dist/index.js" "$@"
`,
      { mode: 0o755 },
    );
  }
  // Windows ships bsdtar, which supports ZIP creation with -a.
  run('tar', [windows ? '-acf' : '-czf', archive, '-C', stage, '.'], { stdio: 'inherit' });
  const extracted = join(temporary, 'Mink smoke test');
  await mkdir(extracted);
  run('tar', ['-xf', archive, '-C', extracted], { stdio: 'inherit' });
  const bin = join(extracted, windows ? 'mink.exe' : 'mink');
  assert.equal(run(bin, ['--version'], { cwd: temporary }).trim(), artifacts.at(-1).version);
  const config = join(temporary, 'test project.yml');
  await writeFile(config, 'version: 1\ncommands: {}\n');
  assert.ok(
    JSON.parse(
      run(bin, ['check', '--json', '--no-discovery', '--config', config], { cwd: temporary }),
    ).valid,
  );
  console.log(`Verified ${archive}`);
} finally {
  await rm(temporary, { recursive: true, force: true, maxRetries: 5 });
}
