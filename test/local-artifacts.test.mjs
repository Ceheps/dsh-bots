import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLocalArtifacts, localOrigin, nativeAvailable } from '../lib/local-artifacts.mjs';

const getOrigin = () => 'http://127.0.0.1:48719';

test('local artifacts: reject remote listeners, external OAA configuration and unsafe inputs before launch', async () => {
  assert.equal(localOrigin({ getOrigin }), getOrigin());
  assert.equal(localOrigin({ getOrigin: () => 'https://example.org' }), null);
  assert.equal(localOrigin(undefined), null);
  let boots = 0;
  const svc = createLocalArtifacts({ getOrigin, start: () => { boots++; }, env: { OAA_DATABASE_URL: 'other' } });
  await assert.rejects(svc.view('../outside'), /Invalid/);
  await assert.rejects(svc.run({ action: 'update', id: 'abc' }), /base_version/);
  await assert.rejects(svc.run({ action: 'create', html: '🦋'.repeat(140000) }), /512 KiB/);
  await assert.rejects(svc.view('valid'), /overrides/);
  assert.equal(boots, 0);
  await svc.close();
  await assert.rejects(svc.view('valid'), /closed/);
});

test('local artifacts: real native service shares startup, checks versions, closes and recovers across restarts', { skip: !nativeAvailable || Object.keys(process.env).some((k) => /^OA[AD]_/.test(k)) }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bots-artifacts-'));
  const { start } = await import('@open-agent-artifacts/server');
  let starts = 0;
  const options = { dir, getOrigin, start(opts) { starts++; return start(opts); } };
  let svc = createLocalArtifacts(options);
  try {
    const [a, b] = await Promise.all([svc.example(), svc.example()]);
    assert.equal(a.id, b.id);
    assert.match((await svc.run({ action: 'read', id: a.id })).text, /周末旅行预算/);
    const args = { action: 'create', html: '<b>First</b>', title: 'Weekend' };
    const [one, two] = await Promise.all([svc.run(args), svc.run(args)]);
    assert.notEqual(one.id, two.id);
    assert.equal(starts, 1);
    const id = one.id;
    const update = { action: 'update', id, base_version: 1, html: '<b>Revised</b>' };
    const next = await svc.run(update);
    assert.equal(next.version, 2);
    assert.equal(next.marker, one.marker);
    await assert.rejects(svc.run(update), /conflict/);
    const v = await svc.view(id);
    assert.equal((await fetch(v.origin + '/api/v1/me')).status, 401);
    const me = await fetch(v.origin + '/api/v1/me', { headers: { authorization: 'Bearer ' + v.token } }).then((r) => r.json());
    assert.equal(me.workspaces[0].role, 'viewer');
    await svc.close();
    svc = createLocalArtifacts(options);
    assert.equal((await svc.example()).id, a.id);
    const read = await svc.run({ action: 'read', id });
    assert.equal(read.version, 2);
    assert.match(read.text, /<b>Revised/);
    const v2 = await svc.view(id);
    assert.equal((await fetch(v2.origin + '/api/v1/me', { headers: { authorization: 'Bearer ' + v.token } })).status, 401);
    assert.equal(starts, 2);
  } finally {
    await svc.close();
    rmSync(dir, { recursive: true });
  }
});

test('viewer grants: require the owner and the exact Host, stripping Origin only on Desktop', async () => {
  const { viewerAllowed } = await import('../lib/local-artifacts.mjs');
  const server = { getOrigin };
  const owner = { principal: { kind: 'owner' } };
  const host = '127.0.0.1:48719';
  assert.equal(viewerAllowed(server, true, { host }, owner), true);
  assert.equal(viewerAllowed(server, true, { host }, undefined), false);
  assert.equal(viewerAllowed(server, true, { host }, { principal: { kind: 'guest' } }), false);
  assert.equal(viewerAllowed(server, true, { host, origin: 'http://other.test' }, owner), false);
  assert.equal(viewerAllowed(server, false, { host }, owner), false);
  assert.equal(viewerAllowed(server, false, { host, origin: getOrigin() }, owner), true);
  assert.equal(viewerAllowed(server, false, { host: 'other.test', origin: getOrigin() }, owner), false);
});
