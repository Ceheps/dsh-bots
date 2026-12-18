/**
 * Private, on-demand Open Agent Artifacts for one local Bots installation.
 * Store only page ids in messages. The listener and signing key live for one Host lifetime.
 */
import { createHmac, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const serverOverrides = (env) => Object.keys(env).some((key) => /^OA[AD]_/i.test(key) && env[key]);

// Resolve the optional native dependency without loading Rust on every DSH startup.
export const nativeAvailable = (() => {
  try {
    if (serverOverrides(process.env)) return false;
    const require = createRequire(import.meta.url);
    createRequire(require.resolve('@open-agent-artifacts/server/package.json')).resolve(
      `@open-agent-artifacts/server-${process.platform}-${process.arch}`,
    );
    return true;
  } catch { return false; }
})();

const ID = /^[a-zA-Z0-9_-]{1,128}$/;
const LIMIT = 512 * 1024;
const loopback = new Set(['127.0.0.1', 'localhost', '[::1]']);
const encode = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');

export function localOrigin(server) {
  try {
    const u = new URL(server.getOrigin());
    if (loopback.has(u.hostname) && ['http:', 'https:'].includes(u.protocol)) return u.origin;
  } catch { /* Headless or not yet listening. */ }
  return null;
}

// Electron forwards only its own dsh-app://app requests to a private loopback
// listener. It strips Origin and sets its private session cookie. DSH has already
// authenticated the peer before entering this handler. Web keeps its exact-origin check.
export function viewerAllowed(server, desktop, headers, peer) {
  const origin = localOrigin(server);
  if (!origin || headers.host !== new URL(origin).host || peer?.principal?.kind !== 'owner') return false;
  return desktop ? headers.origin === undefined : headers.origin === origin;
}

export function createLocalArtifacts({ dir, getOrigin, desktop = false, start, now = Date.now, env = process.env }) {
  let pending;
  let disposed = false;
  async function boot() {
    const origin = getOrigin();
    if (!origin || localOrigin({ getOrigin: () => origin }) !== origin) throw new Error('Local artifacts require DSH Web on localhost.');
    // OAA reads its own process environment too. Never inherit settings for an external database,
    // login provider, web directory, storage bucket or network access from another installation.
    if (serverOverrides(env)) throw new Error('Local artifacts require a Host without OAA_* or OAD_* server overrides.');
    const dataDir = join(dir, 'artifacts');
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const secret = randomBytes(32).toString('hex');
    const sign = (claims) => {
      const iat = Math.floor(now() / 1000);
      const value = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + encode({ ...claims, iat, exp: iat + 600 });
      return value + '.' + createHmac('sha256', secret).update(value).digest('base64url');
    };
    let instance;
    try {
      const launch = start ?? (await import('@open-agent-artifacts/server')).start;
      instance = await launch({ host: '127.0.0.1', port: 0, dataDir, auth: 'jwt', jwtSecret: secret,
        allowedOrigins: desktop ? ['dsh-app://app'] : [origin], contentCspSources: 'none' });
    } catch {
      throw new Error('Local artifact runtime unavailable. Check the native package for this platform or deliver a static HTML file.');
    }
    const request = async (path, body, raw = false) => {
      const response = await fetch(instance.url + '/api/v1' + path, {
        headers: { authorization: 'Bearer ' + sign({ sub: 'bots-writer', name: 'Bots' }), 'content-type': 'application/json' },
        redirect: 'error', method: body ? 'POST' : 'GET', body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        await response.body?.cancel();
        if (response.status === 409) throw new Error('Version conflict. Read the current artifact and revise its latest version before retrying.');
        throw new Error('Local artifact request failed (' + response.status + ').');
      }
      return raw ? response.text() : response.json();
    };
    try {
      const ws = (await request('/me')).workspaces[0].id;
      if (!ID.test(ws)) throw new Error('No local workspace');
      return { instance, origin, ws, request, viewer: () => sign({ sub: 'bots-reader', name: 'Bots preview', workspaces: [{ id: ws, role: 'viewer' }] }) };
    } catch (err) {
      await instance.close();
      throw err;
    }
  }
  async function ready() {
    if (disposed) throw new Error('The artifact host is closed.');
    pending ??= boot().catch((e) => { pending = null; throw e; });
    const live = await pending;
    if (disposed || live.origin !== getOrigin()) throw new Error('The artifact host changed. Reopen Bots.');
    return live;
  }
  function checkId(id) {
    if (typeof id !== 'string' || !ID.test(id)) throw new Error('Invalid local artifact id.');
  }
  return {
    async view(id) {
      checkId(id);
      const { request, instance, viewer } = await ready();
      await request('/artifacts/' + id);
      return { ok: true, origin: instance.url, token: viewer() };
    },
    async run({ action, id, title, html, base_version }) {
      if (!['create', 'read', 'update'].includes(action)) throw new Error('Choose create, read or update.');
      if (action !== 'create') checkId(id);
      if (action === 'update' && !(Number.isSafeInteger(base_version) && base_version > 0)) throw new Error('A revision requires base_version from read.');
      if (action !== 'read' && (typeof html !== 'string' || !html.trim() || Buffer.byteLength(html) > LIMIT)) throw new Error('Provide one complete HTML page up to 512 KiB.');
      if (action === 'create' && !String(title ?? '').trim()) throw new Error('Give the artifact a title.');
      const { ws, request } = await ready();
      const files = [{ path: 'index.html', content: html }];
      let page;
      if (action === 'create') page = await request('/workspaces/' + ws + '/artifacts', { title: String(title).trim().slice(0, 100), files });
      else {
        page = await request('/artifacts/' + id);
        if (action === 'update') {
          const version = await request('/artifacts/' + id + '/versions', { base_version, files });
          page.live_version = version.seq;
        }
      }
      checkId(page.id);
      const name = page.title.replace(/[\[\]|\r\n]/g, ' ').trim().slice(0, 100) || page.id;
      const marker = '[[artifact:' + page.id + '|' + name + ']]';
      const result = { id: page.id, version: page.live_version, marker };
      if (action === 'read') {
        const content = await request('/artifacts/' + id + '/files/index.html?version=' + page.live_version, null, true);
        return { ...result, text: marker + '\nbase_version: ' + page.live_version + '\n' + content };
      }
      return { ...result, text: 'Saved locally as v' + page.live_version + '. Include this exact marker in the reply or report:\n' + marker };
    },
    async close() {
      if (disposed) return;
      disposed = true;
      const live = await pending?.catch(() => null);
      if (live) await live.instance.close();
    },
  };
}
