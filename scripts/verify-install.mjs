import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { run } from './process.mjs';

// Exercise the exact published CLI, including its transitive runtime packages,
// without access to the workspace's node_modules or a developer's global mink.
export async function verifyInstall(packages) {
  const cli = packages.at(-1);
  const cwd = await mkdtemp(join(tmpdir(), 'mink-public-'));
  try {
    await writeFile(join(cwd, 'package.json'), '{"private":true}');
    await writeFile(join(cwd, 'mink.yml'), 'version: 1\ncommands: {}\n');
    for (let attempt = 0; ; attempt++) {
      try {
        run(
          'npm',
          [
            'install',
            '--ignore-scripts',
            '--no-audit',
            '--no-fund',
            '--prefer-online',
            '--registry=https://registry.npmjs.org/',
            `${cli.name}@${cli.version}`,
          ],
          { cwd },
        );
        break;
      } catch (error) {
        if (attempt >= 3 || !/E404|ETARGET/.test(error.stderr ?? '')) throw error;
        await delay(5000 * (attempt + 1));
      }
    }
    const tree = JSON.parse(
      run('npm', ['ls', '--json', '--all', ...packages.map((pkg) => pkg.name)], { cwd }),
    );
    const installed = new Map();
    function visit(node) {
      for (const [name, info] of Object.entries(node.dependencies ?? {})) {
        if (packages.some((pkg) => pkg.name === name)) {
          assert.equal(info.version, cli.version, `Unexpected version for ${name}`);
          installed.set(name, info.version);
        }
        visit(info);
      }
    }
    visit(tree);
    for (const pkg of packages) assert.equal(installed.get(pkg.name), pkg.version, pkg.name);
    const bin = join(
      cwd,
      'node_modules',
      '.bin',
      process.platform === 'win32' ? 'mink.cmd' : 'mink',
    );
    assert.equal(run(bin, ['--version'], { cwd }).trim(), cli.version);
    assert.equal(JSON.parse(run(bin, ['check', '--json', '--no-discovery'], { cwd })).valid, true);
  } finally {
    await rm(cwd, { recursive: true, force: true, maxRetries: 5 });
  }
}
