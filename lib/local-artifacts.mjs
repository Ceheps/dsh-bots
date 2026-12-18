/**
 * Private, on-demand Open Agent Artifacts for one local Bots installation.
 * Store only page ids in messages. The listener and signing key live for one Host lifetime.
 */
import { createHmac, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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
  let example;
  const api = {
    // One persistent, editable example per local library, created only by a user's click.
    async example() {
      if (!example) example = (async () => {
        const path = join(dir, 'artifacts', 'example-id');
        try {
          const id = readFileSync(path, 'utf8').trim();
          checkId(id);
          return id;
        } catch (e) {
          if (e.code !== 'ENOENT') throw e;
        }
        const page = await api.run({ action: 'create', title: '周末旅行预算', html: EXAMPLE });
        writeFileSync(path, page.id, { mode: 0o600 });
        return page.id;
      })().catch((err) => { example = null; throw err; });
      const id = await example;
      return { ...await api.view(id), id };
    },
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
  return api;
}

const EXAMPLE = `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box}body{margin:0;background:#f1f5ee;color:#113c33;font:15px/1.55 system-ui,sans-serif}
main{padding:clamp(16px,6vw,34px);max-width:560px;margin:auto}h1{font-size:25px;letter-spacing:-.7px;margin:10px 0 20px}
small{font-size:12px;color:#56796a}section{background:#124e44;color:white;padding:20px;border-radius:14px;margin-bottom:24px}
strong{display:block;font-size:35px;font-weight:600;letter-spacing:-1px;font-variant-numeric:tabular-nums}
#each{color:#c6e5d5}label{display:block;font-weight:500;margin:14px 0}output{float:right;font-variant-numeric:tabular-nums}
input{display:block;width:100%;margin:12px 0;accent-color:#157160}button{border:1px solid #c1d6c8;background:transparent;border-radius:20px;padding:7px 14px;color:#164c40;cursor:pointer}
</style><main><small>本机交互示例　/　人民币</small><h1>周末旅行预算</h1>
<section>预计总费用<strong id="sum"></strong><div id="each"></div></section>
<form><label>出行人数<output></output><input type="range" min="1" max="8" value="2"></label>
<label>旅行天数<output></output><input type="range" min="1" max="7" value="3"></label>
<label>每人每日预算<output></output><input type="range" min="100" max="1200" step="50" value="350"></label>
<label>每人往返交通<output></output><input type="range" min="0" max="3000" step="100" value="600"></label>
<button type="reset">恢复默认值</button></form></main>
<script>
const money=n=>'¥'+n.toLocaleString('zh-CN');
function draw(){const [people,days,cost,travel]=Array.from(document.querySelectorAll('input'),(node,i)=>{
const n=Number(node.value);node.previousElementSibling.value=i<2?n+[' 人',' 天'][i]:money(n);return n});
const unit=days*cost+travel;document.getElementById('sum').textContent=money(people*unit);
document.getElementById('each').textContent='每人 '+money(unit)+' · '+(days-1)+' 晚 '+days+' 天'}
document.addEventListener('input',draw);document.addEventListener('reset',()=>setTimeout(draw,0));draw()
</script></html>`;
