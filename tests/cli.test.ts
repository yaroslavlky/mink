import { Ajv2020 } from 'ajv/dist/2020.js';
import { spawn } from 'node:child_process';
import { writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { directory, command } from './helpers.js';
const cli = fileURLToPath(new URL('../packages/cli/dist/index.js', import.meta.url));
const children: { child: ReturnType<typeof spawn>; done: Promise<unknown> }[] = [];
afterEach(async () => {
  for (const run of children) if (run.child.exitCode === null) run.child.kill('SIGTERM');
  await Promise.all(children.splice(0).map((run) => run.done));
});
async function fixture() {
  const dir = await directory();
  await writeFile(
    join(dir, 'mink.yml'),
    JSON.stringify({
      version: 1,
      commands: {
        greet: command(
          'process.stdout.write(process.env.NAME+":"+process.env.COUNT);process.stderr.write("raw-error\\n")',
          {
            params: {
              name: { type: 'string', env: 'NAME', default: 'team' },
              count: { type: 'number', env: 'COUNT', default: 1 },
            },
          },
        ),
        fail: command('process.exit(7)'),
        fast: {
          kind: 'command',
          name: 'Fast service failure',
          command: 'exit 7',
          run: { mode: 'service' },
        },
        workflow: {
          kind: 'pipeline',
          name: 'Failed workflow',
          steps: { service: { uses: 'service' }, fail: { uses: 'fail', needs: ['service'] } },
        },
        timeout: command('setInterval(()=>{},100)', { run: { timeout_ms: 100 } }),
        secret: command('process.stdout.write(process.env.TOKEN==="private"?"ok":"bad")', {
          params: { token: { type: 'secret', env: 'TOKEN' } },
        }),
        service: command('process.stdout.write("started");setInterval(()=>{},100)', {
          run: { mode: 'service' },
        }),
      },
    }),
  );
  return dir;
}
function start(dir: string, args: string[], env: NodeJS.ProcessEnv = {}) {
  const child = spawn(process.execPath, [cli, ...args], {
    cwd: dir,
    env: { ...process.env, XDG_STATE_HOME: join(dir, 'state'), ...env },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let stdout = '',
    stderr = '';
  child.stdout.on('data', (c) => {
    stdout += c;
  });
  child.stderr.on('data', (c) => {
    stderr += c;
  });
  const done = new Promise<{ code: number | null; stdout: string; stderr: string }>(
    (resolve, reject) => {
      child.on('error', reject);
      child.on('close', (code) => resolve({ code, stdout, stderr }));
    },
  );
  const run = { child, done, output: () => stdout + stderr };
  children.push(run);
  return run;
}
it('lists JSON without opening TUI and runs repeated typed parameters', async () => {
  const dir = await fixture();
  const list = await start(dir, ['list', '--json', '--no-discovery']).done;
  expect(list.code).toBe(0);
  expect(JSON.parse(list.stdout)).toHaveLength(7);
  const run = await start(dir, [
    'run',
    'greet',
    '--param',
    'name=Ada',
    '--param',
    'count=3',
    '--no-discovery',
  ]).done;
  expect(run.code).toBe(0);
  expect(run.stdout).toBe('Ada:3');
  expect(run.stderr).toContain('raw-error\n');
});
it('propagates exit codes, timeouts, preflight failures and unknown arguments', async () => {
  const dir = await fixture();
  expect((await start(dir, ['run', 'fail']).done).code).toBe(7);
  expect((await start(dir, ['run', 'timeout']).done).code).toBe(124);
  expect((await start(dir, ['run', 'greet', '--param', 'count=no']).done).code).toBe(1);
  expect((await start(dir, ['list', '--nonsense']).done).code).toBe(1);
  const root = await start(dir, []).done;
  expect(root.code).toBe(1);
  expect(root.stderr).toContain('TTY');
});
it('uses secret env indirection and local presets', async () => {
  const dir = await fixture();
  expect(
    (
      await start(dir, ['run', 'secret', '--secret-env', 'token=TEST_TOKEN'], {
        TEST_TOKEN: 'private',
      }).done
    ).stdout,
  ).toBe('ok');
  expect((await start(dir, ['run', 'secret', '--param', 'token=private']).done).code).toBe(1);
  expect((await start(dir, ['preset', 'greet', 'morning', '--param', 'name=Ada']).done).code).toBe(
    0,
  );
  expect((await start(dir, ['preset', 'greet', 'morning']).done).code).toBe(1);
  expect(
    (await start(dir, ['run', 'greet', '--preset', 'morning', '--param', 'count=2']).done).stdout,
  ).toBe('Ada:2');
});
it('initializes once without changing an existing configuration', async () => {
  const dir = await directory();
  await writeFile(join(dir, 'package.json'), JSON.stringify({ scripts: { test: 'echo test' } }));
  expect((await start(dir, ['init']).done).code).toBe(0);
  const original = await readFile(join(dir, 'mink.yml'), 'utf8');
  expect((await start(dir, ['init']).done).code).toBe(1);
  expect(await readFile(join(dir, 'mink.yml'), 'utf8')).toBe(original);
});
it('offers JSON diagnostics and plans without running tasks', async () => {
  const dir = await fixture();
  const plan = await start(dir, ['plan', 'secret', '--secret-env', 'token=TEST_TOKEN', '--json'], {
    TEST_TOKEN: 'private',
  }).done;
  expect(plan.code).toBe(0);
  expect(JSON.parse(plan.stdout).plan.env.TOKEN).toBe('[hidden]');
  expect(plan.stdout).not.toContain('private');
  const dryRun = await start(dir, ['run', 'fail', '--dry-run', '--json']).done;
  expect(dryRun.code).toBe(0);
  expect(JSON.parse(dryRun.stdout).plan.id).toBe('fail');
  const report = await start(dir, ['doctor', '--json']).done;
  expect(report.code).toBe(0);
  expect(JSON.parse(report.stdout).ok).toBe(true);
});
it.skipIf(process.platform === 'win32')(
  'handles SIGTERM while owning a foreground service',
  async () => {
    const dir = await fixture(),
      run = start(dir, ['run', 'service']);
    await expect.poll(run.output).toContain('Services ready');
    run.child.kill('SIGTERM');
    expect((await run.done).code).toBe(143);
  },
);

it('reports a fast service failure and disposes services when a workflow fails', async () => {
  const dir = await fixture();
  expect((await start(dir, ['run', 'fast']).done).code).toBe(1);
  expect((await start(dir, ['run', 'workflow']).done).code).toBe(1);
});

it('previews selectors and detached runs without dispatching tasks or restoring cached files', async () => {
  const dir = await directory();
  const task = command('require("fs").writeFileSync("out","executed")', {
    tags: ['safe'],
    sources: ['input'],
    outputs: ['out'],
  });
  await writeFile(join(dir, 'input'), 'test');
  await writeFile(
    join(dir, 'mink.yml'),
    JSON.stringify({ version: 1, commands: { first: task, final: task } }),
  );
  expect((await start(dir, ['run', 'first']).done).code).toBe(0);
  await writeFile(join(dir, 'out'), 'local changes');
  for (const flags of [
    ['f*', '--dry-run', '--json'],
    ['*', '--tag', 'safe', '--dry', 'json'],
    ['first', '-D', '--dry-run', '--json'],
  ]) {
    const r = await start(dir, ['run', ...flags]).done;
    expect(r.code, r.stderr).toBe(0);
    const preview = JSON.parse(r.stdout);
    if (flags[0] === 'first') expect(preview.plan.id).toBe('first');
    else expect(preview.previews).toHaveLength(2);
    expect(await readFile(join(dir, 'out'), 'utf8')).toBe('local changes');
  }
});

it.each([
  ['list'],
  ['check'],
  ['doctor'],
  ['plan', 'greet'],
  ['run', 'greet'],
  ['run', 'greet', '--dry-run'],
  ['run', 'fail', '--explain-failure'],
  ['run', 'f*', '--dry-run'],
  ['ci', 'run', 'greet'],
])('validates %s JSON against the published schema', async (...args: string[]) => {
  const dir = await fixture();
  const [schema, actual] = await Promise.all([
    start(dir, ['schema', 'output', args[0]]).done,
    start(dir, [...args, '--json']).done,
  ]);
  expect(schema.code, schema.stderr).toBe(0);
  expect(actual.code, actual.stderr).toBe(args.includes('fail') ? 7 : 0);
  const validate = new Ajv2020().compile(JSON.parse(schema.stdout));
  const ok = validate(JSON.parse(actual.stdout));
  expect(ok, JSON.stringify(validate.errors)).toBe(true);
  if (args[0] === 'ci') expect(actual.stderr).toContain('team:1');
});

it('never runs an explicit task excluded by a workspace filter', async () => {
  const dir = await fixture();
  await writeFile(join(dir, 'package.json'), JSON.stringify({ name: 'root' }));
  const result = await start(dir, ['run', 'greet', '--filter', 'absent']).done;
  expect(result.code).toBe(1);
  expect(result.stdout).not.toContain('team:1');
  expect(result.stderr).toContain('Selector matched no commands');
});

it('reports JSON preflight failures on stderr without printing help or a stack trace', async () => {
  const dir = await fixture();
  const result = await start(dir, ['run', 'unknown', '--json']).done;
  expect(result.code).toBe(1);
  expect(result.stdout).toBe('');
  expect(JSON.parse(result.stderr)).toMatchObject({
    formatVersion: 1,
    error: { code: 'MINK_ERROR', message: expect.stringMatching(/unknown command/i) },
  });
});
