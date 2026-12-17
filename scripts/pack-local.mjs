// Make an offline, single-platform tarball from the pinned packages already installed here.
// The universal npm release keeps the optional dependency so installers pick their own platform.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = dirname(dirname(fileURLToPath(import.meta.url)));
const destination = resolve(process.argv[2] ?? process.cwd());
const require = createRequire(import.meta.url);
const runtime = '@open-agent-artifacts/server';
const platform = runtime + '-' + process.platform + '-' + process.arch;
const server = require.resolve(runtime + '/package.json');
const native = createRequire(server).resolve(platform);
const pack = (cwd, target) => JSON.parse(execFileSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', target], { cwd, encoding: 'utf8' }))[0];
const temp = mkdtempSync(join(tmpdir(), 'bots-offline-'));
try {
  const tar = pack(repo, temp);
  execFileSync('tar', ['xzf', tar.filename], { cwd: temp });
  const root = join(temp, 'package');
  const file = join(root, 'package.json');
  const meta = JSON.parse(readFileSync(file));
  for (const [name, entry] of [[runtime, server], [platform, native]]) {
    const dep = JSON.parse(readFileSync(join(dirname(entry), 'package.json')));
    if (dep.name !== name || dep.version !== meta.optionalDependencies[runtime]) throw new Error('Install the pinned version of ' + name);
    const to = join(root, 'node_modules', name);
    cpSync(dirname(entry), to, { recursive: true, filter: (p) => !p.endsWith('/node_modules') });
    // Both projects have the same author and MIT license.
    cpSync(join(repo, 'LICENSE'), join(to, 'LICENSE'));
  }
  meta.os = [process.platform];
  meta.cpu = [process.arch];
  meta.bundleDependencies = [runtime];
  writeFileSync(file, JSON.stringify(meta, null, 2) + '\n');
  const result = pack(root, temp);
  const paths = execFileSync('tar', ['tzf', result.filename], { cwd: temp, encoding: 'utf8' }).split('\n');
  for (const entry of [runtime + '/index.js', platform + '/oad-server.node']) {
    if (!paths.includes('package/node_modules/' + entry)) throw new Error('Incomplete bundle: ' + entry);
  }
  const output = join(destination, 'dsh-bots-' + meta.version + '-' + process.platform + '-' + process.arch + '.tgz');
  mkdirSync(destination, { recursive: true });
  cpSync(join(temp, result.filename), output);
  console.log(output);
} finally {
  rmSync(temp, { recursive: true });
}
