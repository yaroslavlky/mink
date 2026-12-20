import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const { version } = JSON.parse(await readFile(join(root, 'packages/cli/package.json'), 'utf8'));
const targets = ['darwin-arm64', 'darwin-x64', 'linux-arm64', 'linux-x64', 'windows-x64'];
const templates = ['homebrew/mink.rb', 'scoop/mink.json', 'winget/Yaroslavlky.Mink.yaml'];

export async function renderManifests(directory) {
  const sums = [];
  const fields = new Map([
    ['VERSION', version],
    ['URL', `https://github.com/yaroslavlky/mink/releases/download/v${version}`],
  ]);
  for (const target of targets) {
    const file = `mink-${target}.${target.startsWith('windows') ? 'zip' : 'tar.gz'}`;
    const hash = createHash('sha256');
    const stream = createReadStream(join(directory, file));
    for await (const chunk of stream) hash.update(chunk);
    if (!stream.bytesRead) throw new Error(`Empty archive: ${file}`);
    const digest = hash.digest('hex');
    sums.push(`${digest}  ${file}`);
    fields.set(target, digest);
  }
  for (const template of templates) {
    const input = await readFile(join(root, 'packaging', template + '.in'), 'utf8');
    const output = input.replace(/@([\w-]+)@/g, (_, key) => {
      if (!fields.has(key)) throw new Error(`Unknown manifest variable: ${key}`);
      return fields.get(key);
    });
    await writeFile(join(directory, basename(template)), output);
  }
  await writeFile(join(directory, 'SHA256SUMS'), sums.join('\n') + '\n');
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await renderManifests(resolve(process.argv[2] ?? 'work/portable'));
