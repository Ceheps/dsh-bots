import assert from 'node:assert/strict';
import test from 'node:test';
import { spawn as nodeSpawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createToolBridge } from '../lib/cli-bridge.mjs';
import { acpAllows, acpMode, allowedAbilities, blockText, bridgedTools, chainHash, chainOf, claudeArgs, cliAgent, createCliAdapter, createCliSessions, envFor, failureCode, findBinary, hostPreamble, imageNote, MAX_PROMPT_IMAGES, parseAgyModels, planTurn, renderLog, systemOf } from '../lib/cli-agents.mjs';

const tmp = () => mkdtempSync(join(tmpdir(), 'bots-cli-'));
const text = (t) => [{ type: 'text', text: t }];
const user = (id, t) => ({ id, role: 'user', content: text(t), source: { kind: 'user' } });
const said = (id, provider, blocks) => ({ id, role: 'assistant', content: blocks, source: { kind: 'model', provider, model: 'm' } });
const result = (id, callId, t, isError) => ({ id, role: 'tool', toolCallId: callId, content: text(t), source: { kind: 'tool', callId }, ...(isError ? { isError: true } : {}) });
const tool = (name) => ({ name, description: `the ${name} tool`, parameters: { type: 'object', properties: { text: { type: 'string' } } } });

// --- what the CLI is told ----------------------------------------------------------------------------

test('the first request of a conversation is the message itself; a log with history is told as a log', () => {
  const first = planTurn({ chain: [user('m1', 'hello')], state: undefined, route: 'claude-code' });
  assert.deepEqual([first.fresh, first.prompt], [true, 'hello']);
  const chain = [user('m1', 'hello'), said('m2', 'magpie', [...text('hi'), { type: 'tool-call', id: 'c1', name: 'bot_reply', arguments: '{"text":"x"}' }]), result('m3', 'c1', 'sent'), user('m4', 'and now?')];
  const told = planTurn({ chain, state: undefined, route: 'claude-code' });
  assert.equal(told.fresh, true);
  assert.match(told.prompt, /## user\nhello/);
  assert.match(told.prompt, /## assistant\nhi\n\(called bot_reply: \{"text":"x"\}\)/);
  assert.match(told.prompt, /## result of bot_reply\nsent/);
  assert.match(told.prompt, /## user\nand now\?/);
});

test('a continued conversation is told only what is new; results go to the calls that wait for them', () => {
  const before = [user('m1', 'hello')];
  const state = { n: 1, h: chainHash(before) };
  const ours = said('m2', 'claude-code', [...text('one moment'), { type: 'tool-call', id: 'c1', name: 'bot_reply', arguments: '{}' }]);
  // The CLI is held on c1: its result is the answer, nothing else is said.
  let plan = planTurn({ chain: [...before, ours, result('m3', 'c1', 'sent')], state, route: 'claude-code', waiting: new Set(['c1']) });
  assert.equal(plan.fresh, false);
  assert.deepEqual(plan.results.get('c1'), { content: text('sent') });
  assert.equal(plan.prompt, '');
  // A failed tool says so, and words that came in meanwhile are passed on.
  plan = planTurn({ chain: [...before, ours, result('m3', 'c1', 'no such bot', true), user('m4', 'also: be brief')], state, route: 'claude-code', waiting: new Set(['c1']) });
  assert.equal(plan.results.get('c1').isError, true);
  assert.equal(plan.prompt, 'also: be brief');
  // Nobody waits (the CLI was stopped meanwhile): the result is told as part of the log; what the CLI said itself is not repeated.
  plan = planTurn({ chain: [...before, ours, result('m3', 'c1', 'sent'), user('m4', 'next')], state, route: 'claude-code' });
  assert.equal(plan.results.size, 0);
  assert.match(plan.prompt, /## result of bot_reply\nsent/);
  assert.match(plan.prompt, /## user\nnext/);
  assert.doesNotMatch(plan.prompt, /one moment/);
  // Another model answered in between: the CLI is told what it missed.
  plan = planTurn({ chain: [...before, said('m2', 'magpie', text('from another model')), user('m3', 'next')], state, route: 'claude-code' });
  assert.match(plan.prompt, /from another model/);
  // The log was rewritten (compacted, forked): the CLI session cannot be continued.
  plan = planTurn({ chain: [user('x1', 'summary of earlier talk'), user('m9', 'go on')], state, route: 'claude-code' });
  assert.equal(plan.fresh, true);
  assert.match(plan.prompt, /summary of earlier talk/);
});

test('system and developer messages are not part of the conversation a CLI session follows', () => {
  const messages = [{ id: 's1', role: 'system', content: text('You are Atlas.'), source: { kind: 'system-prompt' } }, user('m1', 'hi'), { id: 'd1', role: 'developer', content: [{ type: 'tool-addition', toolName: 'x' }], source: { kind: 'user' } }];
  assert.deepEqual(chainOf(messages).map((m) => m.id), ['m1']);
  assert.equal(systemOf({ messages }), 'You are Atlas.');
  assert.equal(systemOf({ system: 'One-shot.', messages }), 'One-shot.');
  assert.equal(blockText([...text('a'), { type: 'image' }, { type: 'file' }, { type: 'reasoning', text: 'hidden' }]), 'a\n[image]\n[file]');
  assert.equal(renderLog([said('m2', 'x', [{ type: 'reasoning', text: 'thinking only' }])]), '', 'a message with nothing to say is left out');
});

test('pictures of a new message are sent with it; older ones are named by where they are saved', () => {
  const pic = (id, name, extra = {}) => ({ type: 'image', attachment: { attachmentId: `sha256:${id}`, mediaType: 'image/png', bytes: 10, width: 1, height: 1, ...(name ? { name } : {}) }, ...extra });
  const imagePath = (ref) => (ref.attachmentId === 'sha256:gone' ? undefined : `/store/${ref.attachmentId.slice(7)}.png`);
  // The first message: its pictures ride along, numbered in the text where they stood.
  let plan = planTurn({ chain: [{ ...user('m1', 'what is this?'), content: [...text('what is this?'), pic('a', 'cat.png'), pic('b')] }], route: 'claude-code', imagePath });
  assert.equal(plan.prompt, 'what is this?\n[image 1: "cat.png", attached to this message]\n[image 2, attached to this message]');
  assert.deepEqual(plan.images.map((r) => r.attachmentId), ['sha256:a', 'sha256:b']);
  // A continued conversation: a new message's picture is sent; one Harness set aside is named by its file.
  const before = [user('m1', 'hello')];
  const state = { n: 1, h: chainHash(before) };
  plan = planTurn({ chain: [...before, { ...user('m2', 'and this'), content: [...text('and this'), pic('c'), pic('d', 'old.png', { offloaded: true })] }], state, route: 'claude-code', imagePath });
  assert.deepEqual(plan.images.map((r) => r.attachmentId), ['sha256:c']);
  assert.match(plan.prompt, /\[image "old\.png", saved at "\/store\/d\.png": open that file with your own tools/);
  // A tool's result with a picture answers the held call as a picture.
  const ours = said('m2', 'claude-code', [{ type: 'tool-call', id: 'c1', name: 'generate_image', arguments: '{}' }]);
  plan = planTurn({ chain: [...before, ours, { ...result('m3', 'c1', 'done'), content: [...text('done'), pic('e')] }], state, route: 'claude-code', waiting: new Set(['c1']), imagePath });
  assert.deepEqual(plan.results.get('c1').content, [{ type: 'text', text: 'done' }, { type: 'image', ref: pic('e').attachment }]);
  // A log that is retold sends no pictures again: each is named, with its file when there is one.
  plan = planTurn({ chain: [{ ...user('x1', 'look'), content: [...text('look'), pic('f', 'f.png'), pic('gone')] }, user('x2', 'well?')], route: 'claude-code', imagePath });
  assert.deepEqual(plan.images, []);
  assert.match(plan.prompt, /\[image "f\.png", saved at "\/store\/f\.png"/);
  assert.match(plan.prompt, /\[image, not available here\]/);
  // No more than a handful ride on one message.
  plan = planTurn({ chain: [{ ...user('m1', 'many'), content: Array.from({ length: MAX_PROMPT_IMAGES + 2 }, (_, i) => pic(`p${i}`)) }], route: 'claude-code', imagePath });
  assert.equal(plan.images.length, MAX_PROMPT_IMAGES);
  assert.match(plan.prompt, /saved at "\/store\/p9\.png"/);
  assert.equal(imageNote(pic('z'), () => { throw new Error('bad reference'); }), '[image, not available here]');
});

test('the host offers the tools a CLI lacks, and keeps an ability the bot has off turned off', () => {
  const tools = ['bash', 'read', 'write', 'edit', 'glob', 'web_search', 'subagent', 'bot_reply', 'present', 'ask_user_question'].map(tool);
  assert.deepEqual(bridgedTools(tools).map((t) => t.name), ['bot_reply', 'present', 'ask_user_question']);
  assert.deepEqual(bridgedTools(tools)[0].inputSchema, tool('bot_reply').parameters);
  assert.deepEqual(allowedAbilities(tools), { read: true, write: true, code: true, web: true, delegate: true });
  assert.deepEqual(allowedAbilities(['read', 'bot_reply'].map(tool)), { read: true, write: false, code: false, web: false, delegate: false });
  const full = claudeArgs({ model: 'opus', effort: 'high', systemFile: '/t/i.md', mcp: { mcpServers: {} }, tools, sessionId: 'abc' });
  assert.deepEqual(full.slice(0, 7), ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages']);
  for (const want of [['--model', 'opus'], ['--effort', 'high'], ['--append-system-prompt-file', '/t/i.md'], ['--permission-mode', 'auto'], ['--allowedTools', 'mcp__harness'], ['--session-id', 'abc']]) assert.equal(full[full.indexOf(want[0]) + 1], want[1], want[0]);
  assert.ok(full.includes('--strict-mcp-config'));
  assert.ok(!full.includes('--disallowedTools') && !full.includes('--resume') && !full.includes('--tools'));
  // The CLI's own system prompt is added to, never replaced.
  assert.ok(!full.includes('--system-prompt'));
  const limited = claudeArgs({ model: 'default', tools: ['read', 'bot_reply'].map(tool), resume: 'abc' });
  assert.ok(!limited.includes('--model'));
  assert.equal(limited[limited.indexOf('--disallowedTools') + 1], 'Bash,PowerShell,Edit,Write,NotebookEdit,WebSearch,WebFetch,Agent,Task,Workflow');
  assert.equal(limited[limited.indexOf('--resume') + 1], 'abc');
  const side = claudeArgs({ model: 'haiku', oneShot: true });
  assert.equal(side[side.indexOf('--tools') + 1], '');
  assert.ok(side.includes('--no-session-persistence') && !side.includes('--permission-mode'));
  assert.match(hostPreamble(cliAgent('claude-code'), 3), /mcp__harness__<name>/);
  assert.match(hostPreamble(cliAgent('antigravity'), 3), /MCP server "harness"/);
  assert.doesNotMatch(hostPreamble(cliAgent('antigravity'), 0), /MCP server/);
});

test('a CLI bot with only pwsh still has the code ability on Windows', () => {
  const tools = ['pwsh', 'read', 'write', 'edit', 'bot_reply', 'present', 'ask_user_question'].map(tool);
  // pwsh is the CLI's own shell, so it is not bridged; the HOST's tools still are.
  assert.deepEqual(bridgedTools(tools).map((t) => t.name), ['bot_reply', 'present', 'ask_user_question']);
  const can = allowedAbilities(tools);
  assert.deepEqual(can, { read: true, write: true, code: true, web: false, delegate: false });
  // Claude Code must not disable its own PowerShell while the bot's code ability is on.
  const args = claudeArgs({ model: 'opus', tools });
  const off = args.includes('--disallowedTools') ? args[args.indexOf('--disallowedTools') + 1].split(',') : [];
  assert.ok(!off.includes('Bash') && !off.includes('PowerShell'));
  // Antigravity gets auto approval when both its code and write abilities are on.
  assert.equal(acpMode(can), 'auto');
  // Without either shell the code ability is off for both CLI integrations.
  const noShell = ['read', 'write', 'edit', 'job_list'].map(tool);
  assert.equal(allowedAbilities(noShell).code, false);
  assert.equal(acpMode(allowedAbilities(noShell)), 'accept-edits');
});

test('Antigravity reviews its own tools; what it would ask a person is refused, host tools pass', () => {
  const all = { read: true, write: true, code: true, web: true, delegate: true };
  assert.equal(acpMode(all), 'auto');
  assert.equal(acpMode({ ...all, code: false }), 'accept-edits');
  assert.equal(acpMode({ ...all, write: false }), 'default');
  const mcp = { name: 'call_mcp_tool', kind: 'execute', rawInput: { ServerName: 'harness', ToolName: 'bot_reply' } };
  assert.equal(acpAllows(mcp, all, 'auto'), true);
  assert.equal(acpAllows({ ...mcp, rawInput: { ServerName: 'other' } }, all, 'auto'), false);
  assert.equal(acpAllows({ name: 'run_command', kind: 'execute' }, all, 'auto'), false, 'its review did not approve this by itself');
  assert.equal(acpAllows({ name: 'run_command', kind: 'execute' }, { ...all, code: false }, 'accept-edits'), false);
  assert.equal(acpAllows({ name: 'read_file', kind: 'read' }, { ...all, write: false }, 'default'), true);
  assert.equal(acpAllows({ name: 'write_file', kind: 'edit' }, { ...all, write: false }, 'default'), false);
  assert.equal(acpAllows({ name: 'read_url', kind: 'fetch' }, { ...all, web: false, write: false }, 'default'), false);
});

test('small parsers: the model list, a failure in the CLI\'s own words, the program on disk', () => {
  assert.deepEqual(parseAgyModels('Fetching available models...\ngemini-4-neon-high\tGemini 4 Neon (High)\nclaude-opus-5-5-low\tClaude Opus 5.5 (Low)\ngemini-4-neon-high\tagain\n'), [
    { id: 'gemini-4-neon-high', name: 'Gemini 4 Neon (High)' },
    { id: 'claude-opus-5-5-low', name: 'Claude Opus 5.5 (Low)' },
  ]);
  assert.equal(failureCode('Not logged in · Please run /login'), 'AUTH');
  assert.equal(failureCode('Authentication required'), 'AUTH');
  assert.equal(failureCode('Claude usage limit reached. Your limit will reset at 3pm.'), 'QUOTA');
  assert.equal(failureCode('something else'), 'UNKNOWN');
  const isFile = (p) => p === '/home/k/.local/bin/agy' || p === '/usr/bin/claude';
  assert.equal(findBinary('claude', { env: { PATH: '/bin:/usr/bin' }, home: '/home/k', platform: 'linux', isFile }), '/usr/bin/claude');
  // A desktop app's short PATH: where the installer puts it is looked at too.
  assert.equal(findBinary('agy', { env: { PATH: '/bin' }, home: '/home/k', platform: 'linux', isFile }), '/home/k/.local/bin/agy');
  assert.equal(findBinary('codex', { env: { PATH: '/bin' }, home: '/home/k', platform: 'linux', isFile }), '');
  // `npm install -g` under a Node version manager: the PATH a desktop app was started with names a
  // folder fnm made for one shell, long gone, so the manager's own folders are looked at.
  const dirs = { '/home/k/.local/share/fnm/node-versions': ['v22.1.0', 'v26.13.0', 'v9.9.9'], '/home/k/.nvm/versions/node': ['v20.0.0'] };
  const listDir = (d) => dirs[d] ?? [];
  const stale = { PATH: '/home/k/.local/state/fnm_multishells/1_2/bin:/bin' };
  const at = (...have) => findBinary('claude', { env: stale, home: '/home/k', platform: 'linux', listDir, isFile: (p) => have.includes(p) });
  assert.equal(at('/home/k/.local/share/fnm/aliases/default/bin/claude', '/home/k/.local/share/fnm/node-versions/v22.1.0/installation/bin/claude'), '/home/k/.local/share/fnm/aliases/default/bin/claude');
  assert.equal(at('/home/k/.local/share/fnm/node-versions/v9.9.9/installation/bin/claude', '/home/k/.local/share/fnm/node-versions/v26.13.0/installation/bin/claude'), '/home/k/.local/share/fnm/node-versions/v26.13.0/installation/bin/claude', 'the newest Node that has it');
  assert.equal(at('/home/k/.nvm/versions/node/v20.0.0/bin/claude'), '/home/k/.nvm/versions/node/v20.0.0/bin/claude');
  assert.equal(findBinary('claude', { env: { PATH: '/bin', FNM_DIR: '/data/fnm' }, home: '/home/k', platform: 'linux', listDir, isFile: (p) => p === '/data/fnm/aliases/default/bin/claude' }), '/data/fnm/aliases/default/bin/claude');
  // The CLI is started with its own folder on PATH: one that is a node script finds the node beside it.
  assert.equal(envFor('/x/bin/claude', { PATH: '/bin:/usr/bin', A: '1' }).PATH, '/x/bin:/bin:/usr/bin');
  assert.equal(envFor('/x/bin/claude', { PATH: '/bin', A: '1' }).A, '1');
  const same = { PATH: '/bin:/x/bin' };
  assert.equal(envFor('/x/bin/claude', same), same);
});

test('remembered CLI sessions survive a restart, and a broken file starts empty', () => {
  const file = join(tmp(), 'cli-sessions.json');
  const a = createCliSessions(file, { now: () => 5 });
  a.set('s1', { route: 'claude-code', cli: 'u-1', cwd: '/w', n: 3, h: 'abc' });
  assert.deepEqual(createCliSessions(file).get('s1'), { route: 'claude-code', cli: 'u-1', cwd: '/w', n: 3, h: 'abc', at: 5 });
  a.drop('s1');
  assert.equal(createCliSessions(file).get('s1'), undefined);
  writeFileSync(file, 'not json');
  assert.equal(createCliSessions(file).get('s1'), undefined);
});

// --- the bridge ----------------------------------------------------------------------------------------

async function rpc(run, body, token = run.token) {
  const res = await fetch(run.url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  const raw = await res.text();
  if (!res.ok || !raw) return { status: res.status };
  const data = String(res.headers.get('content-type')).includes('event-stream') ? raw.split('\n').filter((l) => l.startsWith('data: ')).map((l) => JSON.parse(l.slice(6))) : [JSON.parse(raw)];
  return { status: res.status, type: res.headers.get('content-type'), data };
}

test('the bridge lists a run\'s tools, holds a call until it is answered, and lets nobody else in', async () => {
  const bridge = createToolBridge({ keepaliveMs: 20 });
  const calls = [];
  let answer;
  const run = await bridge.open({
    tools: [{ name: 'bot_reply', description: 'reply', inputSchema: { type: 'object' } }],
    onCall: (c) => (calls.push(c), new Promise((resolve) => (answer = resolve))),
  });
  try {
    assert.match(run.url, /^http:\/\/127\.0\.0\.1:\d+\/mcp\/[a-f0-9]{24}$/);
    const init = await rpc(run, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } });
    assert.equal(init.data[0].result.protocolVersion, '2025-06-18');
    assert.deepEqual(init.data[0].result.capabilities, { tools: {} });
    assert.equal((await rpc(run, { jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);
    assert.deepEqual((await rpc(run, { jsonrpc: '2.0', id: 2, method: 'tools/list' })).data[0].result.tools.map((t) => t.name), ['bot_reply']);
    assert.equal((await rpc(run, { jsonrpc: '2.0', id: 3, method: 'resources/list' })).data[0].error.code, -32601);
    // The call stays open (kept alive) while the host runs the tool.
    const pending = rpc(run, { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'bot_reply', arguments: { text: 'hi' }, _meta: { 'claudecode/toolUseId': 'toolu_9' } } });
    await new Promise((r) => setTimeout(r, 80));
    assert.deepEqual(calls, [{ name: 'bot_reply', args: { text: 'hi' }, toolUseId: 'toolu_9' }]);
    answer({ content: text('delivered') });
    const done = await pending;
    assert.match(done.type, /event-stream/);
    assert.deepEqual(done.data, [{ jsonrpc: '2.0', id: 4, result: { content: text('delivered') } }]);
    // Another run's token, a made-up path, another method.
    assert.equal((await rpc(run, { jsonrpc: '2.0', id: 5, method: 'tools/list' }, 'wrong')).status, 401);
    assert.equal((await fetch(run.url.replace(/[a-f0-9]{24}$/, 'a'.repeat(24)), { method: 'POST', body: '{}' })).status, 404);
    assert.equal((await fetch(run.url, { headers: { authorization: `Bearer ${run.token}` } })).status, 405);
    run.close();
    assert.equal((await rpc(run, { jsonrpc: '2.0', id: 6, method: 'tools/list' })).status, 404, 'a closed run is gone');
  } finally {
    bridge.close();
  }
});

// --- the adapter, with stand-ins for the two programs ------------------------------------------------

const FAKES = tmp();
const MCP_CLIENT = `
async function mcp(server, body) {
  const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
  for (const [k, v] of Object.entries(server.headers ?? {})) headers[k] = v;
  const res = await fetch(server.url, { method: 'POST', headers, body: JSON.stringify(body) });
  const raw = await res.text();
  if (!raw) return undefined;
  if (String(res.headers.get('content-type')).includes('event-stream')) return JSON.parse(raw.split('\\n').filter((l) => l.startsWith('data: ')).at(-1).slice(6));
  return JSON.parse(raw);
}
`;
// Claude Code: reads one stream-json message, answers in stream events; "use-tool" makes it call the host.
const FAKE_CLAUDE = join(FAKES, 'claude.mjs');
writeFileSync(
  FAKE_CLAUDE,
  `import { readFileSync } from 'node:fs';
${MCP_CLIENT}
const args = process.argv.slice(2);
const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const out = (o) => process.stdout.write(JSON.stringify(o) + '\\n');
const ev = (event) => out({ type: 'stream_event', event, parent_tool_use_id: null });
if (arg('--resume') === 'gone') { process.stderr.write('No conversation found with session ID: gone\\n'); process.exit(1); }
const server = arg('--mcp-config') ? JSON.parse(arg('--mcp-config')).mcpServers.harness : undefined;
function message(blocks, stop) {
  ev({ type: 'message_start', message: { usage: { input_tokens: 10, cache_read_input_tokens: 5, cache_creation_input_tokens: 2 } } });
  blocks.forEach((b, index) => {
    if (b.text !== undefined) {
      ev({ type: 'content_block_start', index, content_block: { type: 'text', text: '' } });
      for (const part of b.text.match(/.{1,6}/gs) ?? []) ev({ type: 'content_block_delta', index, delta: { type: 'text_delta', text: part } });
    } else {
      ev({ type: 'content_block_start', index, content_block: { type: 'tool_use', id: b.id, name: b.name, input: {} } });
      ev({ type: 'content_block_delta', index, delta: { type: 'input_json_delta', partial_json: JSON.stringify(b.input) } });
    }
    ev({ type: 'content_block_stop', index });
  });
  ev({ type: 'message_delta', delta: { stop_reason: stop }, usage: { output_tokens: 7 } });
  ev({ type: 'message_stop' });
}
async function turn(text) {
  out({ type: 'system', subtype: 'init' });
  if (text.includes('fail-auth')) return out({ type: 'result', subtype: 'success', is_error: true, result: 'Not logged in · Please run /login' });
  if (text.includes('use-tool') && server) {
    message([{ text: 'Working. ' }, { id: 'toolu_own', name: 'Bash', input: { command: 'ls' } }, { id: 'toolu_1', name: 'mcp__harness__bot_reply', input: { text: 'hi' } }], 'tool_use');
    await mcp(server, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } });
    const names = (await mcp(server, { jsonrpc: '2.0', id: 2, method: 'tools/list' })).result.tools.map((t) => t.name);
    const r = await mcp(server, { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'bot_reply', arguments: { text: 'hi' }, _meta: { 'claudecode/toolUseId': 'toolu_1' } } });
    message([{ text: 'tool said: ' + r.result.content.map((c) => (c.type === 'image' ? '<' + c.mimeType + ':' + c.data + '>' : c.text)).join('') + (r.result.isError ? ' (failed)' : '') + '; tools: ' + names.join(',') }], 'end_turn');
    return out({ type: 'result', subtype: 'success', is_error: false, result: 'done' });
  }
  const file = arg('--append-system-prompt-file');
  message([{ text: JSON.stringify({ prompt: text, resume: arg('--resume'), session: arg('--session-id'), model: arg('--model'), effort: arg('--effort'), off: arg('--disallowedTools'), mode: arg('--permission-mode'), tools: arg('--tools'), system: file ? readFileSync(file, 'utf8') : '', cwd: process.cwd(), pictures }) }], 'end_turn');
  out({ type: 'result', subtype: 'success', is_error: false, result: 'done' });
}
let buf = '';
let started = false;
let pictures = [];
process.stdin.on('data', (d) => {
  buf += d;
  const i = buf.indexOf('\\n');
  if (i < 0 || started) return;
  started = true;
  const content = JSON.parse(buf.slice(0, i)).message.content;
  pictures = content.filter((c) => c.type === 'image').map((c) => c.source.media_type + ':' + c.source.data);
  void turn(content[0].text);
});
process.stdin.on('end', () => process.exit(0));
`,
);
// The Antigravity CLI: the Agent Client Protocol over stdio.
const FAKE_AGY = join(FAKES, 'agy.mjs');
writeFileSync(
  FAKE_AGY,
  `${MCP_CLIENT}
const send = (o) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...o }) + '\\n');
const note = (update) => send({ method: 'session/update', params: { update } });
const waits = new Map();
let seq = 1000;
const ask = (method, params) => new Promise((resolve) => { const id = (seq += 1); waits.set(id, resolve); send({ id, method, params }); });
const seen = { model: '', mode: 'default', system: '', resumed: '' };
let server;
async function handle(m) {
  if (m.id !== undefined && !m.method) return waits.get(m.id)?.(m.result);
  const ok = (result) => send({ id: m.id, result });
  if (m.method === 'initialize') return ok({ protocolVersion: 1, agentCapabilities: { mcpCapabilities: { http: true } } });
  if (m.method === 'session/new' || m.method === 'session/resume') {
    if (m.params.sessionId === 'gone') return send({ id: m.id, error: { code: -32002, message: 'session not found' } });
    const s = m.params.mcpServers?.[0];
    server = s ? { url: s.url, headers: Object.fromEntries(s.headers.map((h) => [h.name, h.value])) } : undefined;
    seen.system = m.params._meta?.systemPrompt?.append ?? '';
    seen.resumed = m.method === 'session/resume' ? m.params.sessionId : '';
    seen.cwd = m.params.cwd;
    return ok(m.method === 'session/new' ? { sessionId: 'acp-1' } : {});
  }
  if (m.method === 'session/set_model') return m.params.modelId === 'nope' ? send({ id: m.id, error: { code: -32602, message: 'unknown model' } }) : ((seen.model = m.params.modelId), ok({}));
  if (m.method === 'session/set_mode') return (seen.mode = m.params.modeId), ok({});
  if (m.method === 'session/prompt') {
    const text = m.params.prompt[0].text;
    if (text.startsWith('use-tool') && server) {
      note({ sessionUpdate: 'agent_thought_chunk', content: { type: 'text', text: 'Thinking. ' } });
      note({ sessionUpdate: 'tool_call', toolCallId: 't0', name: 'run_command', kind: 'execute', title: 'rm -rf build', status: 'pending' });
      const own = await ask('session/request_permission', { sessionId: m.params.sessionId, toolCall: { toolCallId: 't0', name: 'run_command', kind: 'execute' }, options: [{ optionId: 'allow', kind: 'allow_once' }, { optionId: 'deny', kind: 'reject_once' }] });
      note({ sessionUpdate: 'tool_call', toolCallId: 't1', name: 'call_mcp_tool', kind: 'execute', title: 'MCP Tool bot_reply' });
      const host = await ask('session/request_permission', { sessionId: m.params.sessionId, toolCall: { toolCallId: 't1', name: 'call_mcp_tool', kind: 'execute', rawInput: { ServerName: 'harness', ToolName: 'bot_reply' } }, options: [{ optionId: 'allow', kind: 'allow_once' }, { optionId: 'deny', kind: 'reject_once' }] });
      await mcp(server, { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
      const r = await mcp(server, { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'bot_reply', arguments: { text: 'hi' } } });
      note({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'tool said: ' + r.result.content.map((c) => c.text).join('') + '; own=' + own.outcome.optionId + ' host=' + host.outcome.optionId + ' mode=' + seen.mode } });
    } else note({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: JSON.stringify({ prompt: text, ...seen, pictures: m.params.prompt.filter((c) => c.type === 'image').map((c) => c.mimeType + ':' + c.data) }) } });
    return ok({ stopReason: 'end_turn', usage: { inputTokens: 100, outputTokens: 20, cachedReadTokens: 50, cachedWriteTokens: 0, thoughtTokens: 4 } });
  }
  if (m.id !== undefined) send({ id: m.id, error: { code: -32601, message: 'no' } });
}
let buf = '';
process.stdin.on('data', (d) => {
  buf += d;
  let i;
  while ((i = buf.indexOf('\\n')) >= 0) {
    const line = buf.slice(0, i);
    buf = buf.slice(i + 1);
    if (line.trim()) void handle(JSON.parse(line));
  }
});
process.stdin.on('end', () => process.exit(0));
`,
);

class LlmAdapter {}
function setup(over = {}) {
  const dir = tmp();
  const bridge = createToolBridge();
  const sessions = createCliSessions(join(dir, 'cli-sessions.json'));
  const spawned = [];
  const cli = createCliAdapter({
    LlmAdapter,
    bridge,
    sessions,
    folderOf: () => join(dir, 'work'),
    scratch: join(dir, 'scratch'),
    find: (bin) => bin,
    spawn: (bin, args, opts) => (spawned.push({ bin, args }), nodeSpawn(process.execPath, [bin === 'claude' ? FAKE_CLAUDE : FAKE_AGY, ...args], opts)),
    execFile: (bin, args, opts, done) => done(null, 'gemini-4-neon-high\tGemini 4 Neon (High)\n'),
    ...over,
  });
  return { dir, bridge, sessions, spawned, cli, adapter: cli.adapter, end: () => (cli.close(), bridge.close()) };
}
async function step(adapter, options) {
  const chunks = [];
  for await (const c of adapter.stream(options)) chunks.push(c);
  return { chunks, blocks: chunks.filter((c) => c.type === 'block-end').map((c) => c.block), finish: chunks.at(-1).reason.kind, usage: chunks.find((c) => c.type === 'usage')?.usage };
}
const SYSTEM = { id: 'sys', role: 'system', content: text('You are Atlas, a careful bot.'), source: { kind: 'system-prompt' } };
const TOOLS = ['bash', 'read', 'write', 'edit', 'web_search', 'subagent', 'bot_reply', 'present'].map(tool);
const echo = (s) => JSON.parse(s.blocks.find((b) => b.type === 'text').text);

test('Claude Code runs a turn: its own tools as working notes, a host tool through Harness, then its answer', async () => {
  const h = setup();
  try {
    const messages = [SYSTEM, user('m1', 'please use-tool')];
    const base = { provider: 'claude-code', model: 'opus', tools: TOOLS, sessionId: 'S1' };
    const one = await step(h.adapter, { ...base, messages });
    assert.equal(one.finish, 'tool-calls');
    assert.deepEqual(one.blocks, [
      { type: 'text', text: 'Working. ' },
      { type: 'reasoning', text: '\n› Bash {"command":"ls"}\n' },
      { type: 'tool-call', id: 'toolu_1', name: 'bot_reply', arguments: '{"text":"hi"}' },
    ]);
    // Each block opens before its words and is closed before the next: the order Harness assembles by.
    assert.deepEqual(one.chunks.map((c) => `${c.type}${c.index ?? ''}`).filter((t) => !t.endsWith('-delta0')), ['block-start0', 'block-end0', 'block-start1', 'reasoning-delta1', 'block-end1', 'block-start2', 'tool-call-delta2', 'block-end2', 'usage', 'finish']);
    assert.deepEqual(one.usage, { inputTokens: 10, outputTokens: 7, cacheReadTokens: 5, cacheWriteTokens: 2 });
    assert.equal(h.cli.liveCount(), 1, 'the program is held on the call');
    // Harness ran the tool; the same program goes on with its result.
    messages.push(said('m2', 'claude-code', one.blocks), result('m3', 'toolu_1', 'delivered'));
    const two = await step(h.adapter, { ...base, messages });
    assert.equal(two.finish, 'stop');
    assert.deepEqual(two.blocks, [{ type: 'text', text: 'tool said: delivered; tools: bot_reply,present' }]);
    assert.equal(h.spawned.length, 1);
    assert.equal(h.cli.liveCount(), 0);
    const saved = h.sessions.get('S1');
    assert.equal(saved.route, 'claude-code');
    assert.equal(saved.n, 3);
    assert.match(saved.cli, /^[0-9a-f-]{36}$/);
    assert.equal(h.spawned[0].args[h.spawned[0].args.indexOf('--session-id') + 1], saved.cli);
  } finally {
    h.end();
  }
});

test('Claude Code continues its own session, starts over when the log was rewritten or its session is gone', async () => {
  const h = setup();
  try {
    const base = { provider: 'claude-code', model: 'sonnet', reasoningEffort: 'high', tools: TOOLS, sessionId: 'S1' };
    const messages = [SYSTEM, user('m1', 'first')];
    const one = echo(await step(h.adapter, { ...base, messages }));
    assert.equal(one.prompt, 'first');
    assert.equal(one.resume, undefined);
    assert.deepEqual([one.model, one.effort, one.mode, one.off, one.tools], ['sonnet', 'high', 'auto', undefined, undefined]);
    assert.match(one.system, /^You are running as a bot inside DeepSeek Harness/);
    assert.match(one.system, /\n\nYou are Atlas, a careful bot\.$/);
    assert.equal(one.cwd.endsWith('/work'), true, 'it works in the conversation\'s folder');
    // The next turn: only the new message, into the session it already has.
    messages.push(said('m2', 'claude-code', text('ok')), user('m3', 'second'));
    const two = echo(await step(h.adapter, { ...base, messages }));
    assert.deepEqual([two.prompt, two.resume, two.session], ['second', one.session, undefined]);
    // Harness compacted the log: that session no longer matches, a new one is told the log.
    const compacted = [SYSTEM, user('c1', 'Summary: we said first and second.'), user('m5', 'third')];
    const three = echo(await step(h.adapter, { ...base, messages: compacted }));
    assert.equal(three.resume, undefined);
    assert.notEqual(three.session, one.session);
    assert.match(three.prompt, /## user\nSummary: we said first and second\.\n\n## user\nthird/);
    // The CLI lost the session (its files were cleaned up): one try, then a new one from the log.
    h.sessions.set('S1', { ...h.sessions.get('S1'), cli: 'gone' });
    compacted.push(said('m6', 'claude-code', text('ok')), user('m7', 'fourth'));
    const four = echo(await step(h.adapter, { ...base, messages: compacted }));
    assert.equal(four.resume, undefined);
    assert.match(four.prompt, /## user\nfourth/);
    assert.match(four.prompt, /Summary: we said/);
    assert.equal(h.sessions.get('S1').cli, four.session);
    // An ability the bot has off stays off in the CLI.
    const limited = echo(await step(h.adapter, { ...base, sessionId: 'S2', tools: ['read', 'bot_reply'].map(tool), messages: [SYSTEM, user('m1', 'hi')] }));
    assert.equal(limited.off, 'Bash,PowerShell,Edit,Write,NotebookEdit,WebSearch,WebFetch,Agent,Task,Workflow');
  } finally {
    h.end();
  }
});

test('a side request is one question with no tools and no session; a failure is said in the CLI\'s words', async () => {
  const h = setup();
  try {
    const side = echo(await step(h.adapter, { provider: 'claude-code', model: 'haiku', system: 'Answer in JSON.', messages: [{ role: 'user', content: text('summarize') }], purpose: 'memory', sessionId: 'S1' }));
    assert.deepEqual([side.prompt, side.tools, side.session, side.resume, side.mode], ['summarize', '', undefined, undefined, undefined]);
    assert.equal(side.system, 'Answer in JSON.');
    assert.equal(side.cwd.endsWith('/scratch'), true);
    assert.equal(h.sessions.get('S1'), undefined);
    await assert.rejects(step(h.adapter, { provider: 'claude-code', model: 'opus', tools: TOOLS, sessionId: 'S3', messages: [SYSTEM, user('m1', 'fail-auth')] }), (e) => e.code === 'AUTH' && /Please run \/login/.test(e.message));
    assert.equal(h.cli.liveCount(), 0);
    const missing = setup({ find: () => '' });
    await assert.rejects(step(missing.adapter, { provider: 'antigravity', model: 'x', tools: TOOLS, sessionId: 'S1', messages: [SYSTEM, user('m1', 'hi')] }), /Antigravity CLI is not installed/);
    missing.end();
  } finally {
    h.end();
  }
});

test('stopping a request lets go of the program held for it', async () => {
  const h = setup();
  try {
    const base = { provider: 'claude-code', model: 'opus', tools: TOOLS, sessionId: 'S1' };
    const messages = [SYSTEM, user('m1', 'use-tool')];
    const one = await step(h.adapter, { ...base, messages });
    assert.equal(h.cli.liveCount(), 1);
    messages.push(said('m2', 'claude-code', one.blocks), result('m3', 'toolu_1', 'delivered'));
    const stop = new AbortController();
    const going = step(h.adapter, { ...base, messages, signal: stop.signal });
    stop.abort();
    await assert.rejects(going, (e) => e.code === 'ABORTED');
    assert.equal(h.cli.liveCount(), 0);
    // A held program nobody comes back for is let go after a while.
    const idle = setup({ idleMs: 30 });
    await step(idle.adapter, { ...base, messages: [SYSTEM, user('m1', 'use-tool')] });
    assert.equal(idle.cli.liveCount(), 1);
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(idle.cli.liveCount(), 0);
    idle.end();
  } finally {
    h.end();
  }
});

test('the Antigravity CLI runs a turn over ACP: model, mode, instructions, a host tool, usage', async () => {
  const h = setup();
  try {
    const base = { provider: 'antigravity', model: 'gemini-4-neon-high', tools: TOOLS, sessionId: 'S1' };
    const messages = [SYSTEM, user('m1', 'use-tool')];
    const one = await step(h.adapter, { ...base, messages });
    assert.equal(one.finish, 'tool-calls');
    assert.deepEqual(one.blocks.slice(0, 1), [{ type: 'reasoning', text: 'Thinking. \n› rm -rf build\n' }]);
    const call = one.blocks.at(-1);
    assert.deepEqual([call.type, call.name, call.arguments], ['tool-call', 'bot_reply', '{"text":"hi"}']);
    assert.deepEqual(h.spawned[0].args, ['acp', '--process-per-session']);
    messages.push(said('m2', 'antigravity', one.blocks), result('m3', call.id, 'delivered'));
    const two = await step(h.adapter, { ...base, messages });
    assert.equal(two.finish, 'stop');
    // Its own review runs its tools (auto); what it asked a person about was refused, the host's tool let through.
    assert.deepEqual(two.blocks, [{ type: 'text', text: 'tool said: delivered; own=deny host=allow mode=auto' }]);
    assert.deepEqual(two.usage, { inputTokens: 100, outputTokens: 20, cacheReadTokens: 50, cacheWriteTokens: 0, reasoningTokens: 4 });
    assert.equal(h.sessions.get('S1').cli, 'acp-1');
    // The next turn resumes that conversation with the same model and instructions.
    messages.push(said('m4', 'antigravity', two.blocks), user('m5', 'again'));
    const three = echo(await step(h.adapter, { ...base, messages }));
    assert.deepEqual([three.prompt, three.resumed, three.model, three.mode], ['again', 'acp-1', 'gemini-4-neon-high', 'auto']);
    assert.match(three.system, /MCP server "harness"[^]*You are Atlas, a careful bot\.$/);
    // A conversation the CLI no longer has is started again from the log.
    h.sessions.set('S1', { ...h.sessions.get('S1'), cli: 'gone' });
    messages.push(said('m6', 'antigravity', text('ok')), user('m7', 'once more'));
    const four = echo(await step(h.adapter, { ...base, messages }));
    assert.equal(four.resumed, '');
    assert.match(four.prompt, /## user\nonce more/);
    await assert.rejects(step(h.adapter, { ...base, model: 'nope', sessionId: 'S9', messages: [SYSTEM, user('m1', 'hi')] }), /does not offer the model "nope"/);
  } finally {
    h.end();
  }
});

test('a picture reaches both programs as its bytes, with a message and in a tool\'s result', async () => {
  const bytes = { 'sha256:a': Buffer.from('AAA'), 'sha256:b': Buffer.from('BBB') };
  const h = setup({ readImage: async (ref) => (bytes[ref.attachmentId] ? { data: new Uint8Array(bytes[ref.attachmentId]) } : Promise.reject(new Error('no such image'))), imagePath: () => undefined });
  const pic = (id) => ({ type: 'image', attachment: { attachmentId: `sha256:${id}`, mediaType: 'image/png', bytes: 3, width: 1, height: 1 } });
  const b64 = (t) => Buffer.from(t).toString('base64');
  try {
    const look = [SYSTEM, { ...user('m1', 'what is this?'), content: [...text('what is this?'), pic('a'), pic('lost')] }];
    const claude = echo(await step(h.adapter, { provider: 'claude-code', model: 'opus', tools: TOOLS, sessionId: 'S1', messages: look }));
    assert.deepEqual(claude.pictures, [`image/png:${b64('AAA')}`]);
    assert.equal(claude.prompt, 'what is this?\n[image 1, attached to this message]\n[image 2, attached to this message]\n\n[image 2 could not be read and is not attached]');
    const agy = echo(await step(h.adapter, { provider: 'antigravity', model: 'gemini-4-neon-high', tools: TOOLS, sessionId: 'S2', messages: look }));
    assert.deepEqual(agy.pictures, [`image/png:${b64('AAA')}`]);
    // A host tool that answers with a picture (a generated image, a screenshot).
    const base = { provider: 'claude-code', model: 'opus', tools: TOOLS, sessionId: 'S3' };
    const messages = [SYSTEM, user('m1', 'use-tool')];
    const one = await step(h.adapter, { ...base, messages });
    messages.push(said('m2', 'claude-code', one.blocks), { ...result('m3', 'toolu_1', 'drawn'), content: [...text('drawn'), pic('b')] });
    const two = await step(h.adapter, { ...base, messages });
    assert.equal(two.blocks[0].text, `tool said: drawn<image/png:${b64('BBB')}>; tools: bot_reply,present`);
    assert.deepEqual((await h.adapter.resolveModel('claude-code', 'opus')).inputModalities, ['text', 'image']);
  } finally {
    h.end();
  }
});

test('each CLI lists its models: Claude Code by alias, Antigravity from `agy models`', async () => {
  const h = setup();
  try {
    assert.deepEqual((await h.adapter.listModels('claude-code')).map((m) => m.id), ['default', 'fable', 'opus', 'sonnet', 'haiku']);
    assert.deepEqual(await h.adapter.listModels('antigravity'), [{ provider: 'antigravity', id: 'gemini-4-neon-high', name: 'Gemini 4 Neon (High)', inputModalities: ['text', 'image'] }]);
    const opus = await h.adapter.resolveModel('claude-code', 'opus');
    assert.deepEqual(opus.reasoning.efforts.map((e) => e.id), ['low', 'medium', 'high', 'xhigh', 'max']);
    assert.equal((await h.adapter.resolveModel('claude-code', 'haiku')).reasoning, undefined);
    assert.deepEqual(h.adapter.providerInfo('antigravity'), { id: 'antigravity', name: 'Antigravity CLI' });
    assert.ok(!existsSync(join(h.dir, 'scratch')), 'nothing is started to answer these');
    assert.equal(readFileSync(FAKE_AGY, 'utf8').length > 0, true);
  } finally {
    h.end();
  }
});
