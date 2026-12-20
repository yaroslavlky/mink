import { EventLog } from '../packages/core/src/runtime/event-log.js';
import { expect, it } from 'vitest';
import { join } from 'node:path';
import { writeFile } from 'node:fs/promises';
import {
  createMink,
  supervisorEndpoint,
  SupervisorClient,
  SupervisorServer,
} from '../packages/core/src/index.js';
import { command, directory } from './helpers.js';

it.runIf(process.platform !== 'win32' && !process.env.CODEX_CI)(
  'serves status and history over the local supervisor socket',
  async () => {
    const dir = await directory();
    await writeFile(
      join(dir, 'mink.yml'),
      JSON.stringify({ version: 1, commands: { check: command('') } }),
    );
    const mink = await createMink({
      cwd: dir,
      discover: false,
      stateDirectory: join(dir, 'state'),
    });
    const server = new SupervisorServer(mink, join(dir, 'supervisor.sock'));
    await server.listen();
    const client = new SupervisorClient(server.endpoint);
    expect(await client.ping()).toEqual({ pid: process.pid });
    expect(await client.request<{ configFile: string }>({ action: 'status' })).toMatchObject({
      configFile: join(dir, 'mink.yml'),
    });
    expect(await client.request<unknown[]>({ action: 'history' })).toEqual([]);
    await server.close();
  },
);

it('normalizes conditional dependencies and replica service plans', async () => {
  const dir = await directory();
  await writeFile(
    join(dir, 'mink.yml'),
    JSON.stringify({
      version: 1,
      commands: {
        prepare: command(''),
        api: command('', {
          depends_on: [{ id: 'prepare', condition: 'completed_successfully', optional: true }],
          run: { mode: 'service', replicas: 2, ready_log_line: 'ready' },
        }),
      },
    }),
  );
  const mink = await createMink({ cwd: dir, discover: false, stateDirectory: join(dir, 'state') });
  const plan = mink.plan('api');
  expect(plan.dependencies.map((dependency) => dependency.id)).toEqual(['prepare']);
  expect(plan.dependencyRules[0]).toMatchObject({
    condition: 'completed_successfully',
    optional: true,
  });
  expect(plan.entry?.run?.replicas).toBe(2);
  await mink.dispose();
});

it.skipIf(!!process.env.CODEX_CI)(
  'reconnects, pages beyond the initial log tail, and stops a background service',
  async () => {
    const dir = await directory();
    const file = join(dir, 'mink.yml');
    await writeFile(
      file,
      JSON.stringify({
        version: 1,
        commands: {
          say: command('process.stdout.write("one")'),
          server: command('setInterval(()=>{},100)', { run: { mode: 'service' } }),
        },
      }),
    );
    const mink = await createMink({
      cwd: dir,
      discover: false,
      stateDirectory: join(dir, 'state'),
    });
    const server = new SupervisorServer(
      mink,
      process.platform === 'win32' ? supervisorEndpoint(file) : join(dir, 'test.sock'),
    );
    await server.listen();
    try {
      const client = new SupervisorClient(server.endpoint);
      await client.run('say');
      const [last] = await client.request<{ sequence: number }[]>({
        action: 'logs',
        owner: 'say',
        limit: 1,
      });
      await client.run('server');
      const next = new SupervisorClient(server.endpoint);
      for (let i = 0; i < 3; i++) await next.run('say');
      const page = async (after: number) =>
        next.request<{ sequence: number; chunk: string }[]>({
          action: 'logs',
          owner: 'say',
          limit: 2,
          after,
        });
      const first = await page(last.sequence);
      expect(first.map((e) => e.chunk)).toEqual(['one', 'one']);
      const second = await page(first[1].sequence);
      expect(second).toHaveLength(1);
      expect(await page(second[0].sequence)).toEqual([]);
      expect(await next.request({ action: 'stop', all: true })).toMatchObject({
        stopped: [expect.any(String)],
      });
    } finally {
      await server.close();
    }
  },
);

it('preserves order at equal timestamps across tail rollover and filtered bursts', () => {
  const log = new EventLog(4);
  const write = (id: string, chunk: string) =>
    log.push({ id, chunk, instance: 'i', runId: 'r', time: 42, type: 'stdout' });
  const query = { action: 'logs' as const, owner: 'api', limit: 2 };
  write('api', 'a');
  write('api', 'b');
  const initial = log.read(query);
  write('db', 'ignored');
  write('api', 'c');
  write('api', 'd');
  write('api', 'e');
  const first = log.read({ ...query, after: initial[1].sequence });
  const next = log.read({ ...query, after: first[1].sequence });
  expect([...initial, ...first, ...next].map((event) => event.chunk)).toEqual([
    'a',
    'b',
    'c',
    'd',
    'e',
  ]);
  expect(log.read({ ...query, after: next[0].sequence })).toEqual([]);
});
