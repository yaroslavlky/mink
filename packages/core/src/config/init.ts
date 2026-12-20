import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, link, unlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { dump } from 'js-yaml';
import { discover } from './discover.js';
import { validateConfig } from './load.js';
export async function initConfig(
  file = 'mink.yml',
  cwd = process.cwd(),
  select?: (ids: string[]) => Promise<string[]>,
): Promise<string> {
  const target = resolve(cwd, file),
    directory = dirname(target);
  await mkdir(directory, { recursive: true });
  const commands = await discover(directory);
  if (select) {
    const ids = await select(Object.keys(commands));
    if (!ids.length || ids.some((id) => !Object.hasOwn(commands, id)))
      throw new Error('Choose at least one valid command');
    const keep = new Set(ids);
    for (const id of Object.keys(commands)) if (!keep.has(id)) delete commands[id];
  }
  const config = { version: 1, commands };
  validateConfig(config);
  const temporary = target + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(temporary, dump(config, { noRefs: true, lineWidth: 100 }), {
      flag: 'wx',
      mode: 0o600,
    });
    await link(temporary, target);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST')
      throw new Error(`${target} already exists; it was not changed`);
    throw error;
  } finally {
    await unlink(temporary).catch(() => {});
  }
  return target;
}
