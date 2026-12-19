/**
 * Agent CLIs on this computer as what runs a bot: Claude Code (`claude`) and
 * the Antigravity CLI (`agy`).
 *
 * A bot whose model is one of these is run by the CLI itself, started as the
 * unmodified program the person installed and signed in to: its own agent loop,
 * its own system prompt, its own tools for files, commands and the web, under
 * its own permission rules. Bots never reads or copies the CLI's login. What
 * Bots adds goes through the CLI's supported extension points only:
 *
 * - the bot's instructions are appended to the CLI's system prompt
 *   (`--append-system-prompt-file`, ACP `systemPrompt.append`);
 * - the Harness tools the CLI has no equivalent of (messaging other bots,
 *   tasks, memory, handing over files, asking the person, connected apps) are
 *   offered as one MCP server (lib/cli-bridge.mjs). A call to one of them is
 *   held open while Harness runs the tool, so it is logged, approved and shown
 *   like any other tool call of the conversation;
 * - the conversation continues in the CLI's own saved session (`--resume`,
 *   ACP `session/resume`), so the CLI remembers what its own tools did.
 *
 * This is the shape both vendors document for other programs: `claude -p` with
 * stream-json, and `agy acp`. The CLI is not used as a bare model behind
 * Harness's loop; Google's terms forbid exactly that for Antigravity.
 *
 * To Harness this is a provider route per CLI (`claude-code`, `antigravity`),
 * so a bot picks it in the same model list as everything else.
 *
 * @module @kadaliao/dsh-bots/lib/cli-agents
 */

import { execFile as nodeExecFile, spawn as nodeSpawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { accessSync, constants, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';

import { ABILITIES } from './abilities.mjs';

export const BRIDGE = 'harness';

/** The CLIs Bots can start, by Harness provider route. */
export const CLI_AGENTS = Object.freeze([
  Object.freeze({ id: 'claude-code', route: 'claude-code', name: 'Claude Code', product: 'Claude', bin: 'claude', driver: 'claude' }),
  Object.freeze({ id: 'antigravity', route: 'antigravity', name: 'Antigravity CLI', product: 'Antigravity', bin: 'agy', driver: 'acp' }),
]);

export const cliAgent = (idOrRoute) => CLI_AGENTS.find((a) => a.id === idOrRoute || a.route === idOrRoute);

const CLAUDE_MODELS = [
  { id: 'default', name: 'Claude Code default' },
  { id: 'fable', name: 'Claude Fable', efforts: true },
  { id: 'opus', name: 'Claude Opus', efforts: true },
  { id: 'sonnet', name: 'Claude Sonnet', efforts: true },
  { id: 'haiku', name: 'Claude Haiku' },
];
const CLAUDE_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];

/** Harness tools the CLI does with its own: these are not offered over the bridge. */
const OWN = Object.fromEntries(['files', 'code', 'web', 'delegate'].map((id) => [id, ABILITIES.find((a) => a.id === id)?.tools ?? []]));
const OWN_TOOLS = new Set(Object.values(OWN).flat());

const IDLE_MS = 30 * 60_000;
const MODELS_TTL_MS = 10 * 60_000;
const MAX_SESSIONS = 400;
/** A picture larger than this is not sent as bytes (the services refuse it): the CLI is told where it is saved. */
const MAX_IMAGE_BYTES = 4_500_000;

// --- finding the program --------------------------------------------------------------------------

/** `v26.13.0` before `v22.1.0`: the newest version first. */
function newestFirst(a, b) {
  const n = (v) => String(v).replace(/^v/, '').split('.').map((x) => Number.parseInt(x, 10) || 0);
  const [x, y] = [n(a), n(b)];
  for (let i = 0; i < 3; i += 1) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (y[i] ?? 0) - (x[i] ?? 0);
  return 0;
}

/**
 * Where a Node version manager keeps what `npm install -g` put there. A desktop app's PATH names the
 * manager's folder as it was for one shell (fnm makes one per shell and they are cleaned away), so a
 * `claude` installed with npm is not on it for long.
 */
function managedDirs(home, env, list) {
  const versions = (root, ...tail) => list(root).sort(newestFirst).map((v) => join(root, v, ...tail));
  const out = [];
  for (const fnm of [env.FNM_DIR, join(home, '.local', 'share', 'fnm'), join(home, 'Library', 'Application Support', 'fnm'), join(home, '.fnm')]) {
    if (fnm) out.push(join(fnm, 'aliases', 'default', 'bin'), ...versions(join(fnm, 'node-versions'), 'installation', 'bin'));
  }
  out.push(...versions(join(env.NVM_DIR || join(home, '.nvm'), 'versions', 'node'), 'bin'));
  out.push(env.PNPM_HOME, join(home, 'Library', 'pnpm'), join(home, '.local', 'share', 'pnpm'), join(home, '.local', 'share', 'mise', 'shims'), join(home, '.asdf', 'shims'));
  return out.filter(Boolean);
}

/** The absolute path of `name` on PATH or where these CLIs (or npm, under a version manager) install it, or ''. */
export function findBinary(name, { env = process.env, home = homedir(), platform = process.platform, isFile, listDir } = {}) {
  const runnable =
    isFile ??
    ((p) => {
      try {
        accessSync(p, constants.X_OK);
        return true;
      } catch {
        return false;
      }
    });
  const list =
    listDir ??
    ((d) => {
      try {
        return readdirSync(d);
      } catch {
        return [];
      }
    });
  const dirs = String(env.PATH ?? '')
    .split(delimiter)
    .filter(Boolean);
  // A desktop app started from the Dock has a short PATH: look where the installers put things.
  const more = [join(home, '.local', 'bin'), join(home, '.claude', 'local'), '/opt/homebrew/bin', '/usr/local/bin', join(home, '.npm-global', 'bin'), join(home, '.bun', 'bin'), join(home, '.volta', 'bin'), ...(platform === 'win32' ? [] : managedDirs(home, env, list))];
  for (const d of more) if (!dirs.includes(d)) dirs.push(d);
  const names = platform === 'win32' ? [`${name}.exe`, `${name}.cmd`, name] : [name];
  for (const d of dirs) for (const n of names) if (runnable(join(d, n))) return join(d, n);
  return '';
}

/**
 * The environment a CLI found at `bin` is started with: its own folder is on PATH, so that one which
 * is a script (`#!/usr/bin/env node`, as npm installs it) finds the `node` beside it.
 */
export function envFor(bin, env = process.env) {
  const dir = dirname(bin);
  const path = String(env.PATH ?? '')
    .split(delimiter)
    .filter(Boolean);
  return path.includes(dir) ? env : { ...env, PATH: [dir, ...path].join(delimiter) };
}

// --- the conversation as the CLI is told it --------------------------------------------------------

/**
 * The text of a message's content blocks. A picture is whatever `image(block)` says of it (by default
 * that there was one); a file is named, Harness having put its path in the text already.
 */
export function blockText(content, image = () => '[image]') {
  const out = [];
  for (const b of Array.isArray(content) ? content : []) {
    if (b?.type === 'text' && b.text) out.push(b.text);
    else if (b?.type === 'image') out.push(image(b));
    else if (b?.type === 'file') out.push('[file]');
  }
  return out.join('\n');
}

const CHAIN_ROLES = new Set(['user', 'assistant', 'tool']);

/** The conversation proper: what a CLI session can have seen (system and developer messages are not part of it). */
export const chainOf = (messages) => (Array.isArray(messages) ? messages : []).filter((m) => CHAIN_ROLES.has(m?.role));

/** The system prompt of a request: its own `system`, else its system-role messages. */
export function systemOf(options) {
  if (typeof options?.system === 'string' && options.system) return options.system;
  return (options?.messages ?? [])
    .filter((m) => m?.role === 'system')
    .map((m) => blockText(m.content))
    .filter(Boolean)
    .join('\n\n');
}

/** A fingerprint of the first `n` messages of a chain, by id: tells a continued conversation from a rewritten one. */
export function chainHash(chain, n = chain.length) {
  const h = createHash('sha256');
  for (let i = 0; i < n; i += 1) h.update(`${chain[i]?.id ?? ''}\n`);
  return h.digest('hex').slice(0, 32);
}

function toolNames(chain) {
  const names = new Map();
  for (const m of chain) if (m.role === 'assistant') for (const b of m.content ?? []) if (b?.type === 'tool-call') names.set(b.id, b.name);
  return names;
}

function renderOne(m, names, image) {
  if (m.role === 'user') return `## user\n${blockText(m.content, image)}`;
  if (m.role === 'tool') return `## result of ${names.get(m.toolCallId) ?? 'a tool'}${m.isError ? ' (failed)' : ''}\n${blockText(m.content, image)}`;
  const parts = [];
  const text = blockText(m.content, image);
  if (text) parts.push(text);
  for (const b of m.content ?? []) if (b?.type === 'tool-call') parts.push(`(called ${b.name}: ${b.arguments || '{}'})`);
  return `## assistant\n${parts.join('\n')}`;
}

/** A stretch of the host's log as text, for a CLI session that was not there for it. */
export function renderLog(chain, all = chain, image = undefined) {
  const names = toolNames(all);
  return chain
    .map((m) => renderOne(m, names, image))
    .filter((s) => s.split('\n').length > 1 && s.split('\n').slice(1).join('').trim() !== '')
    .join('\n\n');
}

const FROM_LOG = "[From the host's conversation log. Earlier tool calls are shown for the record only.]";
/** Pictures sent with one prompt, at most: the rest are named with where they are saved. */
export const MAX_PROMPT_IMAGES = 8;

/** What is said of a picture that is not sent itself: its name and, when Harness keeps it as a file, where. */
export function imageNote(block, pathOf) {
  const ref = block?.attachment ?? {};
  const name = ref.name ? ` ${JSON.stringify(ref.name)}` : '';
  let path;
  try {
    path = pathOf?.(ref);
  } catch {
    path = undefined;
  }
  return path ? `[image${name}, saved at ${JSON.stringify(path)}: open that file with your own tools to look at it]` : `[image${name}, not available here]`;
}

/**
 * What to tell the CLI for one request.
 *
 * `state` is what the CLI session saw last (`{n, h}`: the length and fingerprint of the chain then);
 * `waiting` are the bridge calls a live process is held on. Returns
 * - `fresh`: the CLI session cannot be continued (first request, or the log was rewritten);
 * - `results`: answers for held calls, by call id; a picture in one is `{type: 'image', ref}`;
 * - `prompt`: what else to say (new messages; results nobody is waiting for), or '';
 * - `images`: the pictures of what is new, sent with the prompt; it names them `[image 1]`, `[image 2]`…
 *
 * Pictures in a log that is only retold (a rewritten conversation) are not sent again: `imagePath`
 * says where Harness keeps each, for the CLI to open itself.
 */
export function planTurn({ chain, state, route, waiting = new Set(), imagePath }) {
  const continued = Boolean(state) && state.n <= chain.length && chainHash(chain, state.n) === state.h;
  const tail = continued ? chain.slice(state.n) : chain;
  const results = new Map();
  const images = [];
  const named = (b) => imageNote(b, imagePath);
  const sent = (b) => {
    if (b.offloaded || !b.attachment || images.length >= MAX_PROMPT_IMAGES) return named(b);
    images.push(b.attachment);
    return `[image ${images.length}${b.attachment.name ? `: ${JSON.stringify(b.attachment.name)}` : ''}, attached to this message]`;
  };
  if (!continued) {
    const only = chain.length === 1 && chain[0].role === 'user';
    const prompt = only ? blockText(chain[0].content, sent) : `${FROM_LOG}\n\n${renderLog(chain, chain, named)}\n\n[End of the log. Carry on from its last entry.]`;
    return { fresh: true, results, prompt, images };
  }
  const rest = [];
  for (const m of tail) {
    // What this CLI said itself is in its own session already.
    if (m.role === 'assistant' && m.source?.provider === route) continue;
    if (m.role === 'tool' && waiting.has(m.toolCallId)) {
      const content = [];
      for (const b of m.content ?? []) {
        if (b?.type === 'text' && b.text) content.push({ type: 'text', text: b.text });
        else if (b?.type === 'image') content.push(b.offloaded || !b.attachment ? { type: 'text', text: named(b) } : { type: 'image', ref: b.attachment });
        else if (b?.type === 'file') content.push({ type: 'text', text: '[file]' });
      }
      results.set(m.toolCallId, { content: content.length ? content : [{ type: 'text', text: '' }], ...(m.isError ? { isError: true } : {}) });
      continue;
    }
    rest.push(m);
  }
  let prompt = '';
  if (rest.length === 1 && rest[0].role === 'user') prompt = blockText(rest[0].content, sent);
  else if (rest.length > 0) prompt = `${FROM_LOG}\n\n${renderLog(rest, chain, sent)}`;
  return { fresh: false, results, prompt, images };
}

/** What the CLI is told about where it is running, ahead of the host's own instructions. */
export function hostPreamble(agent, bridged) {
  const how = agent.driver === 'claude' ? `They are listed with your tools as mcp__${BRIDGE}__<name>.` : `They are on the MCP server "${BRIDGE}".`;
  return [
    'You are running as a bot inside DeepSeek Harness (the host). The host\'s instructions for this bot follow.',
    bridged > 0 ? `Where they name a host tool, call it through the MCP server "${BRIDGE}". ${how}` : '',
    'For reading, writing and searching files, running commands, browsing the web and delegating to sub-agents, use your own tools: the host\'s versions of those are not offered to you, and its notes about them do not apply.',
  ]
    .filter(Boolean)
    .join(' ');
}

/** The Harness tools of a request that go over the bridge, as MCP tools. */
export function bridgedTools(tools) {
  return (Array.isArray(tools) ? tools : [])
    .filter((t) => t?.name && !OWN_TOOLS.has(t.name))
    .map((t) => ({ name: t.name, description: String(t.description ?? ''), inputSchema: t.parameters && typeof t.parameters === 'object' ? t.parameters : { type: 'object', properties: {} } }));
}

/** Which of the CLI's own abilities the host allows this conversation: an ability turned off for the bot stays off. */
export function allowedAbilities(tools) {
  const has = new Set((Array.isArray(tools) ? tools : []).map((t) => t?.name));
  return {
    read: has.has('read'),
    write: has.has('write') || has.has('edit'),
    code: has.has('bash') || has.has('pwsh'),
    web: has.has('web_search') || has.has('web_fetch'),
    delegate: has.has('subagent'),
  };
}

// --- a queue of what the CLI does -------------------------------------------------------------------

function createQueue() {
  const items = [];
  let wake;
  return {
    push(ev) {
      items.push(ev);
      wake?.();
    },
    get size() {
      return items.length;
    },
    peek: () => items[0],
    async next(signal) {
      while (items.length === 0) {
        if (signal?.aborted) throw abortError();
        await new Promise((resolve) => {
          const done = () => {
            signal?.removeEventListener('abort', done);
            wake = undefined;
            resolve();
          };
          wake = done;
          signal?.addEventListener('abort', done, { once: true });
        });
      }
      return items.shift();
    },
  };
}

const abortError = () => Object.assign(new Error('the request was stopped'), { name: 'AbortError', code: 'ABORTED' });

function lines(stream, onLine) {
  let buf = '';
  stream.setEncoding?.('utf8');
  stream.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 1);
      if (line.trim()) onLine(line);
    }
  });
}

const clipNote = (s, n = 240) => {
  const one = String(s ?? '').replace(/\s+/g, ' ').trim();
  return one.length > n ? `${one.slice(0, n - 1)}…` : one;
};

function stopChild(child) {
  if (!child || child.exitCode !== null || child.signalCode) return;
  try {
    child.stdin?.end();
  } catch {
    // Closed already.
  }
  try {
    child.kill('SIGTERM');
  } catch {
    return;
  }
  const t = setTimeout(() => {
    try {
      if (child.exitCode === null && !child.signalCode) child.kill('SIGKILL');
    } catch {
      // Gone.
    }
  }, 2000);
  t.unref?.();
}

const zeroUsage = () => ({ inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 });

/** Whether a CLI's own words say it is not signed in, or out of quota. */
export function failureCode(text) {
  const s = String(text ?? '');
  if (/not logged in|please run \/login|invalid api key|authentication required|log ?in (required|with)|keyring is locked/i.test(s)) return 'AUTH';
  if (/usage limit|rate limit|quota|limit reached|too many requests|\b429\b/i.test(s)) return 'QUOTA';
  return 'UNKNOWN';
}

// --- Claude Code: `claude -p` with stream-json ------------------------------------------------------

/** The arguments Claude Code is started with. */
export function claudeArgs({ model, effort, systemFile, mcp, resume, sessionId, tools, oneShot }) {
  const a = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages'];
  if (model && model !== 'default') a.push('--model', model);
  if (effort && CLAUDE_EFFORTS.includes(effort)) a.push('--effort', effort);
  if (systemFile) a.push('--append-system-prompt-file', systemFile, '--system-prompt-snapshot', 'off');
  // Only the bridge: the person's other MCP servers would start (and be paid for) on every turn.
  a.push('--strict-mcp-config');
  if (oneShot) {
    a.push('--tools', '', '--no-session-persistence', '--disable-slash-commands');
    return a;
  }
  if (mcp) a.push('--mcp-config', JSON.stringify(mcp), '--allowedTools', `mcp__${BRIDGE}`);
  // Nobody sits at this terminal: Claude Code's own review decides what its tools may do.
  a.push('--permission-mode', 'auto');
  const off = [];
  const can = allowedAbilities(tools);
  if (!can.code) off.push('Bash', 'PowerShell');
  if (!can.write) off.push('Edit', 'Write', 'NotebookEdit');
  if (!can.read) off.push('Read', 'Glob', 'Grep');
  if (!can.web) off.push('WebSearch', 'WebFetch');
  if (!can.delegate) off.push('Agent', 'Task', 'Workflow');
  if (off.length) a.push('--disallowedTools', off.join(','));
  if (resume) a.push('--resume', resume);
  else if (sessionId) a.push('--session-id', sessionId);
  return a;
}

function startClaude({ bin, cwd, env, spawn, args, prompt, images, bridge, log }) {
  const q = createQueue();
  const held = new Map(); // call id -> resolve
  const parked = []; // bridge calls whose message is still streaming
  const seen = new Set(); // tool_use ids the stream has shown
  const blocks = new Map(); // index -> {type, name, json}
  let streaming = false;
  let ended = false;
  let usage;
  let stderr = '';
  const child = spawn(bin, args, { cwd, env: { ...envFor(bin, env), MCP_TOOL_TIMEOUT: '86400000', ENABLE_TOOL_SEARCH: 'false' }, stdio: ['pipe', 'pipe', 'pipe'] });
  const end = (ev) => {
    if (ended) return;
    ended = true;
    q.push(ev);
  };
  const flush = () => {
    for (let i = parked.length - 1; i >= 0; i -= 1) {
      const c = parked[i];
      if (streaming || (c.toolUseId && !seen.has(c.toolUseId))) continue;
      parked.splice(i, 1);
      q.push({ type: 'tool', id: c.id, name: c.name, args: JSON.stringify(c.args ?? {}) });
    }
  };
  bridge?.handler((call) => {
    const id = call.toolUseId ?? `call_${randomUUID()}`;
    return new Promise((resolve) => {
      held.set(id, resolve);
      parked.unshift({ ...call, id });
      flush();
      // A stream that never shows the call (an older CLI) must not hold it forever.
      const t = setTimeout(() => {
        seen.add(id);
        flush();
      }, 1500);
      t.unref?.();
    });
  });
  child.stderr?.on('data', (d) => {
    stderr = (stderr + d).slice(-4000);
  });
  lines(child.stdout, (line) => {
    let o;
    try {
      o = JSON.parse(line);
    } catch {
      return;
    }
    if (o.type === 'stream_event') {
      // A sub-agent's stream is its parent's business.
      if (o.parent_tool_use_id) return;
      const e = o.event ?? {};
      if (e.type === 'message_start') {
        streaming = true;
        usage = { ...(e.message?.usage ?? {}) };
      } else if (e.type === 'content_block_start') {
        const b = e.content_block ?? {};
        blocks.set(e.index, { type: b.type, name: b.name, json: '' });
        if (b.type === 'tool_use' && b.id) seen.add(b.id);
      } else if (e.type === 'content_block_delta') {
        const d = e.delta ?? {};
        if (d.type === 'text_delta' && d.text) q.push({ type: 'text', text: d.text });
        else if (d.type === 'thinking_delta' && d.thinking) q.push({ type: 'reasoning', text: d.thinking });
        else if (d.type === 'input_json_delta') {
          const b = blocks.get(e.index);
          if (b) b.json += d.partial_json ?? '';
        }
      } else if (e.type === 'content_block_stop') {
        const b = blocks.get(e.index);
        blocks.delete(e.index);
        // What the CLI does with its own tools is shown as its working notes.
        if (b?.type === 'tool_use' && !String(b.name).startsWith(`mcp__${BRIDGE}__`)) q.push({ type: 'reasoning', text: `\n› ${b.name} ${clipNote(b.json)}\n` });
      } else if (e.type === 'message_delta') {
        usage = { ...(usage ?? {}), ...(e.usage ?? {}) };
      } else if (e.type === 'message_stop') {
        streaming = false;
        if (usage) {
          q.push({ type: 'usage', usage: { inputTokens: Number(usage.input_tokens) || 0, outputTokens: Number(usage.output_tokens) || 0, cacheReadTokens: Number(usage.cache_read_input_tokens) || 0, cacheWriteTokens: Number(usage.cache_creation_input_tokens) || 0 } });
          usage = undefined;
        }
        flush();
      }
    } else if (o.type === 'result') {
      if (o.is_error) {
        const text = typeof o.result === 'string' && o.result ? o.result : `Claude Code stopped: ${o.subtype ?? 'error'}`;
        end({ type: 'error', error: Object.assign(new Error(text), { code: failureCode(text) }) });
      } else end({ type: 'end', text: typeof o.result === 'string' ? o.result : '' });
      try {
        child.stdin.end();
      } catch {
        // Closed already.
      }
    }
  });
  child.on('error', (error) => end({ type: 'error', error: new Error(`could not start Claude Code: ${error.message}`) }));
  child.on('close', (code) => {
    const text = clipNote(stderr, 600) || `Claude Code exited (${code ?? 'killed'}) before it answered`;
    end({ type: 'error', error: Object.assign(new Error(text), { code: failureCode(text) }) });
  });
  // Writing to a CLI that has gone is reported by its `close`, not here.
  child.stdin.on('error', () => {});
  const say = (text, pictures = []) => {
    const content = [{ type: 'text', text }, ...pictures.map((i) => ({ type: 'image', source: { type: 'base64', media_type: i.mimeType, data: i.data } }))];
    if (child.stdin.writable) child.stdin.write(`${JSON.stringify({ type: 'user', message: { role: 'user', content } })}\n`);
  };
  say(prompt, images);
  return {
    next: (signal) => q.next(signal),
    peek: () => q.peek(),
    waiting: () => new Set(held.keys()),
    answer(id, result) {
      const resolve = held.get(id);
      if (!resolve) return false;
      held.delete(id);
      resolve(result);
      return true;
    },
    say,
    stop() {
      ended = true;
      stopChild(child);
      log?.(`claude: stopped${stderr ? `: ${clipNote(stderr, 200)}` : ''}`);
    },
  };
}

// --- Antigravity: `agy acp` (Agent Client Protocol over stdio) --------------------------------------

/**
 * The Antigravity approval mode for what the host allows this conversation: its own review of
 * edits and commands (`auto`) when both are allowed, edits only, or asking for everything.
 */
export function acpMode(can) {
  if (can.code && can.write) return 'auto';
  return can.write ? 'accept-edits' : 'default';
}

/**
 * Whether a permission request of the Antigravity CLI is answered with yes. Nobody sits at this
 * terminal: what the CLI's own review would not approve by itself is refused, as `agy -p` does.
 * Calls to the host's tools are always let through; Harness decides about those.
 */
export function acpAllows(toolCall, can, mode) {
  const name = String(toolCall?.name ?? '');
  const input = toolCall?.rawInput ?? toolCall?.args ?? {};
  if (name === 'call_mcp_tool') return input?.ServerName === BRIDGE;
  if (mode === 'auto') return false;
  const kind = String(toolCall?.kind ?? '');
  if (kind === 'read' || kind === 'search') return can.read;
  if (kind === 'fetch') return can.web;
  return false;
}

function startAcp({ bin, cwd, env, spawn, model, system, resume, mcp, tools, prompt, images = [], bridge, oneShot, onSession, log }) {
  const q = createQueue();
  const held = new Map();
  const can = oneShot ? { read: false, write: false, code: false, web: false, delegate: false } : allowedAbilities(tools);
  let mode = 'default';
  let ended = false;
  let stderr = '';
  let seq = 0;
  let sessionId = '';
  const waits = new Map();
  const child = spawn(bin, ['acp', '--process-per-session'], { cwd, env: envFor(bin, env), stdio: ['pipe', 'pipe', 'pipe'] });
  const end = (ev) => {
    if (ended) return;
    ended = true;
    q.push(ev);
  };
  // Writing to a CLI that has gone is reported by its `close`, not here.
  child.stdin.on('error', () => {});
  const write = (o) => {
    if (child.stdin.writable) child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...o })}\n`);
  };
  const call = (method, params) =>
    new Promise((resolve, reject) => {
      const id = (seq += 1);
      waits.set(id, { resolve, reject });
      write({ id, method, params });
    });
  bridge?.handler((c) => {
    const id = `call_${randomUUID()}`;
    return new Promise((resolve) => {
      held.set(id, resolve);
      // The CLI announces the call on stdout as it makes it: let that text arrive first.
      const t = setTimeout(() => q.push({ type: 'tool', id, name: c.name, args: JSON.stringify(c.args ?? {}) }), 30);
      t.unref?.();
    });
  });
  child.stderr?.on('data', (d) => {
    stderr = (stderr + d).slice(-4000);
  });
  lines(child.stdout, (line) => {
    let o;
    try {
      o = JSON.parse(line);
    } catch {
      return;
    }
    if (o.method === 'session/update') {
      const u = o.params?.update ?? {};
      if (u.sessionUpdate === 'agent_message_chunk' && u.content?.text) q.push({ type: 'text', text: u.content.text });
      else if (u.sessionUpdate === 'agent_thought_chunk' && u.content?.text) q.push({ type: 'reasoning', text: u.content.text });
      else if (u.sessionUpdate === 'tool_call' && u.name !== 'call_mcp_tool') q.push({ type: 'reasoning', text: `\n› ${clipNote(u.title || u.name)}\n` });
      return;
    }
    if (o.method === 'session/request_permission' && o.id !== undefined) {
      const ok = acpAllows(o.params?.toolCall, can, mode);
      const options = Array.isArray(o.params?.options) ? o.params.options : [];
      const pick = options.find((x) => x.kind === (ok ? 'allow_once' : 'reject_once')) ?? (ok ? undefined : options.find((x) => String(x.kind).startsWith('reject')));
      write({ id: o.id, result: { outcome: pick ? { outcome: 'selected', optionId: pick.optionId } : { outcome: 'cancelled' } } });
      return;
    }
    if (o.method && o.id !== undefined) {
      write({ id: o.id, error: { code: -32601, message: 'not supported by this client' } });
      return;
    }
    if (o.id !== undefined) {
      const w = waits.get(o.id);
      waits.delete(o.id);
      if (!w) return;
      if (o.error) w.reject(Object.assign(new Error(String(o.error.message ?? 'the Antigravity CLI refused the request')), { rpc: o.error.code }));
      else w.resolve(o.result ?? {});
    }
  });
  child.on('error', (error) => end({ type: 'error', error: new Error(`could not start the Antigravity CLI: ${error.message}`) }));
  child.on('close', (code) => {
    const text = clipNote(stderr, 600) || `the Antigravity CLI exited (${code ?? 'killed'}) before it answered`;
    for (const w of waits.values()) w.reject(new Error(text));
    waits.clear();
    end({ type: 'error', error: Object.assign(new Error(text), { code: failureCode(text) }) });
  });
  const meta = system ? { systemPrompt: { append: system }, antigravity: { systemPrompt: { append: system } } } : undefined;
  const servers = mcp ? [{ type: 'http', name: BRIDGE, url: mcp.url, headers: [{ name: 'Authorization', value: `Bearer ${mcp.token}` }] }] : [];
  (async () => {
    await call('initialize', { protocolVersion: 1, clientCapabilities: {}, clientInfo: { name: 'dsh-bots', version: '1' } });
    let opened;
    if (resume) {
      try {
        opened = await call('session/resume', { sessionId: resume, cwd, mcpServers: servers, ...(meta ? { _meta: meta } : {}) });
        sessionId = resume;
      } catch (error) {
        throw Object.assign(new Error(`the saved Antigravity conversation could not be reopened: ${error.message}`), { code: 'CLI_SESSION_LOST' });
      }
    } else {
      opened = await call('session/new', { cwd, mcpServers: servers, ...(meta ? { _meta: meta } : {}) });
      sessionId = String(opened.sessionId ?? '');
      if (!sessionId) throw new Error('the Antigravity CLI opened no conversation');
    }
    onSession?.(sessionId);
    if (model && model !== 'default') {
      await call('session/set_model', { sessionId, modelId: model }).catch((error) => {
        throw Object.assign(new Error(`the Antigravity CLI does not offer the model "${model}": ${error.message}`), { code: 'UNKNOWN_MODEL' });
      });
    }
    const want = oneShot ? 'default' : acpMode(can);
    if (want !== 'default') {
      // A CLI without this mode keeps asking; every such request is then answered by `acpAllows`.
      await call('session/set_mode', { sessionId, modeId: want }).then(
        () => (mode = want),
        () => {},
      );
    }
    const r = await call('session/prompt', { sessionId, prompt: [{ type: 'text', text: prompt }, ...images.map((i) => ({ type: 'image', mimeType: i.mimeType, data: i.data }))] });
    const u = r.usage ?? {};
    q.push({ type: 'usage', usage: { inputTokens: Number(u.inputTokens) || 0, outputTokens: Number(u.outputTokens) || 0, cacheReadTokens: Number(u.cachedReadTokens) || 0, cacheWriteTokens: Number(u.cachedWriteTokens) || 0, ...(Number(u.thoughtTokens) > 0 ? { reasoningTokens: Number(u.thoughtTokens) } : {}) } });
    end({ type: 'end', text: '' });
    try {
      child.stdin.end();
    } catch {
      // Closed already.
    }
  })().catch((error) => {
    const text = String(error?.message ?? error);
    end({ type: 'error', error: Object.assign(error instanceof Error ? error : new Error(text), { code: error?.code ?? (error?.rpc === -32000 ? 'AUTH' : failureCode(text)) }) });
    stopChild(child);
  });
  return {
    next: (signal) => q.next(signal),
    peek: () => q.peek(),
    waiting: () => new Set(held.keys()),
    answer(id, result) {
      const resolve = held.get(id);
      if (!resolve) return false;
      held.delete(id);
      resolve(result);
      return true;
    },
    // A turn in progress takes no second prompt: the caller folds extra words into a tool result.
    say: undefined,
    stop() {
      ended = true;
      if (sessionId) write({ method: 'session/cancel', params: { sessionId } });
      stopChild(child);
      log?.('agy: stopped');
    },
  };
}

// --- which models a CLI offers ----------------------------------------------------------------------

/** Parse `agy models`: one `id<TAB>name` per line. */
export function parseAgyModels(text) {
  const out = [];
  for (const line of String(text ?? '').split('\n')) {
    const m = /^([A-Za-z0-9][\w.:-]*)\t+(.+)$/.exec(line.trim());
    if (m && !out.some((x) => x.id === m[1])) out.push({ id: m[1], name: m[2].trim() });
  }
  return out;
}

// --- where a conversation's CLI session is remembered -----------------------------------------------

/** `{[harnessSessionId]: {route, cli, cwd, n, h, at}}` in one small file. */
export function createCliSessions(file, { now = Date.now } = {}) {
  let data;
  const load = () => {
    if (data) return data;
    data = {};
    try {
      if (file && existsSync(file)) {
        const raw = JSON.parse(readFileSync(file, 'utf8'));
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) data = raw;
      }
    } catch {
      data = {};
    }
    return data;
  };
  const save = () => {
    if (!file) return;
    const keys = Object.keys(data);
    if (keys.length > MAX_SESSIONS) for (const k of keys.sort((a, b) => (data[a].at ?? 0) - (data[b].at ?? 0)).slice(0, keys.length - MAX_SESSIONS)) delete data[k];
    try {
      mkdirSync(dirname(file), { recursive: true });
      const tmp = `${file}.${process.pid}.tmp`;
      writeFileSync(tmp, JSON.stringify(data), { encoding: 'utf8', mode: 0o600 });
      renameSync(tmp, file);
    } catch {
      // Kept in memory; the next conversation starts a new CLI session at worst.
    }
  };
  return {
    get: (id) => load()[id],
    set(id, value) {
      load()[id] = { ...value, at: now() };
      save();
    },
    drop(id) {
      if (load()[id]) {
        delete data[id];
        save();
      }
    },
  };
}

// --- the Harness adapter ----------------------------------------------------------------------------

/**
 * Chunks of one model step, as Harness's stream protocol wants them.
 * Text and working notes open and close their blocks as they alternate.
 */
function createChunker() {
  let index = -1;
  let open;
  let buf = '';
  const close = () => {
    if (!open) return [];
    const c = [{ type: 'block-end', index, block: { type: open, text: buf } }];
    open = undefined;
    buf = '';
    return c;
  };
  return {
    words(kind, text) {
      if (!text) return [];
      const c = [];
      if (open !== kind) {
        c.push(...close());
        index += 1;
        open = kind;
        c.push({ type: 'block-start', index, blockType: kind });
      }
      buf += text;
      c.push({ type: kind === 'text' ? 'text-delta' : 'reasoning-delta', index, text });
      return c;
    },
    tool(id, name, args) {
      const c = close();
      index += 1;
      c.push({ type: 'block-start', index, blockType: 'tool-call' }, { type: 'tool-call-delta', index, id, name, argumentsDelta: args }, { type: 'block-end', index, block: { type: 'tool-call', id, name, arguments: args } });
      return c;
    },
    close,
    get count() {
      return index + 1;
    },
  };
}

/**
 * The provider adapter that runs requests in an agent CLI.
 *
 * @param {object} io
 * @param {Function} io.LlmAdapter Harness's adapter base class.
 * @param {Function} [io.LlmError] Harness's error class (codes Harness routes on).
 * @param {{open: Function}} io.bridge lib/cli-bridge.mjs.
 * @param {{get: Function, set: Function, drop: Function}} io.sessions Remembered CLI sessions.
 * @param {(sessionId: string) => string} io.folderOf The folder a conversation works in.
 * @param {string} io.scratch A folder for requests that belong to no conversation.
 */
export function createCliAdapter(io) {
  const spawn = io.spawn ?? nodeSpawn;
  const execFile = io.execFile ?? nodeExecFile;
  const env = io.env ?? process.env;
  const log = io.log;
  const live = new Map(); // harness session id -> {run, route, handle, timer, chain}
  const models = new Map(); // route -> {at, list}
  const where = (agent) => io.find?.(agent.bin) ?? findBinary(agent.bin, { env, ...(io.home ? { home: io.home } : {}) });
  const fail = (message, code = 'UNKNOWN') => {
    if (io.LlmError) {
      try {
        return new io.LlmError(message, code);
      } catch {
        // A code this Harness does not know: the plain error below.
      }
    }
    return Object.assign(new Error(message), { code });
  };

  /** The bytes of pictures, as the CLIs take them; one that cannot be read (or is too large to send) is left out. */
  async function loadImages(refs) {
    const out = [];
    for (const ref of refs ?? []) {
      let data;
      try {
        data = (await io.readImage?.(ref))?.data;
      } catch {
        data = undefined;
      }
      out.push(data && data.byteLength <= MAX_IMAGE_BYTES ? { mimeType: String(ref.mediaType ?? 'image/png'), data: Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('base64') } : undefined);
    }
    return out;
  }
  /** A prompt and its pictures: one that could not be loaded is said to be missing, by its number. */
  async function withImages(prompt, refs) {
    const loaded = await loadImages(refs);
    const missing = loaded.map((x, i) => (x ? 0 : i + 1)).filter(Boolean);
    return { prompt: missing.length ? `${prompt}\n\n[${missing.map((n) => `image ${n}`).join(', ')} could not be read and ${missing.length > 1 ? 'are' : 'is'} not attached]` : prompt, images: loaded.filter(Boolean) };
  }
  /** A tool result as the MCP answer: its pictures as image content. */
  async function mcpResult(r) {
    const refs = r.content.filter((c) => c.type === 'image').map((c) => c.ref);
    if (refs.length === 0) return r;
    const loaded = await loadImages(refs);
    let i = 0;
    return { ...r, content: r.content.map((c) => (c.type !== 'image' ? c : loaded[i++] ? { type: 'image', ...loaded[i - 1] } : { type: 'text', text: imageNote({ attachment: c.ref }, io.imagePath) })) };
  }

  function drop(sessionId) {
    const l = live.get(sessionId);
    if (!l) return;
    live.delete(sessionId);
    clearTimeout(l.timer);
    l.run.stop();
    l.handle?.close();
    l.cleanup?.();
  }

  async function listModels(route) {
    const agent = cliAgent(route);
    if (!agent) return [];
    if (agent.driver === 'claude') return CLAUDE_MODELS;
    const cached = models.get(route);
    if (cached && Date.now() - cached.at < MODELS_TTL_MS) return cached.list;
    const bin = where(agent);
    if (!bin) return cached?.list ?? [];
    const list = await new Promise((resolve) => {
      execFile(bin, ['models'], { env: envFor(bin, env), timeout: 30_000, maxBuffer: 1024 * 1024 }, (error, stdout) => resolve(error ? [] : parseAgyModels(stdout)));
    });
    if (list.length > 0) models.set(route, { at: Date.now(), list });
    return list.length > 0 ? list : (cached?.list ?? []);
  }

  class CliAdapter extends io.LlmAdapter {
    providerInfo(provider) {
      return { id: provider, name: cliAgent(provider)?.name ?? provider };
    }

    async listModels(provider) {
      return (await listModels(provider)).map((m) => ({ provider, id: m.id, name: m.name, inputModalities: ['text', 'image'] }));
    }

    async resolveModel(provider, model) {
      const agent = cliAgent(provider);
      const known = agent?.driver === 'claude' ? CLAUDE_MODELS.find((m) => m.id === model) : (models.get(provider)?.list ?? []).find((m) => m.id === model);
      return {
        provider,
        id: model,
        name: known?.name ?? model,
        inputModalities: ['text', 'image'],
        context: { contextWindow: agent?.driver === 'claude' ? 200_000 : 1_000_000 },
        ...(known?.efforts ? { reasoning: { efforts: CLAUDE_EFFORTS.map((id) => ({ id, name: id })) } } : {}),
      };
    }

    async *stream(options) {
      const agent = cliAgent(options.provider);
      if (!agent) throw fail(`no agent CLI serves "${options.provider}"`, 'NO_ADAPTER');
      const signal = options.signal;
      if (signal?.aborted) throw abortError();
      const chain = chainOf(options.messages);
      // A side request (a title, a memory note) is one question with no tools and no session to keep.
      const sessionId = !options.purpose && options.sessionId && Array.isArray(options.tools) && options.tools.length > 0 && chain.every((m) => m.id) ? String(options.sessionId) : '';
      const oneShot = !sessionId;
      const chunker = createChunker();
      const usage = zeroUsage();
      const saved = sessionId ? io.sessions.get(sessionId) : undefined;
      // What the CLI's own session has seen of this conversation: {cli, cwd, n, h}.
      let state = saved && saved.route === agent.route ? saved : undefined;
      let resumed = false;
      const remember = () => {
        if (sessionId && state?.cli) io.sessions.set(sessionId, { route: agent.route, cli: state.cli, cwd: state.cwd, n: chain.length, h: chainHash(chain) });
      };

      /** Start the CLI for this request, continuing its saved session when `from` still matches the log. */
      const open = async (from) => {
        const bin = where(agent);
        if (!bin) throw fail(`${agent.name} is not installed on this computer (no "${agent.bin}" command was found)`, 'MISSING_CREDENTIAL');
        const cwd = oneShot ? io.scratch : io.folderOf(sessionId) || io.scratch;
        mkdirSync(cwd, { recursive: true });
        let st = from && from.cwd === cwd ? from : undefined;
        const plan = oneShot ? { fresh: true, images: [], prompt: chain.length === 1 ? blockText(chain[0].content) : renderLog(chain) } : planTurn({ chain, state: st, route: agent.route, imagePath: io.imagePath });
        if (plan.fresh) st = undefined;
        resumed = Boolean(st?.cli);
        const { prompt, images } = await withImages(plan.prompt || 'Carry on from where you stopped.', plan.images);
        const tools = oneShot ? [] : bridgedTools(options.tools);
        const system = [oneShot ? '' : hostPreamble(agent, tools.length), systemOf(options)].filter(Boolean).join('\n\n');
        const slot = { fn: undefined };
        const gone = { content: [{ type: 'text', text: 'the conversation has ended' }], isError: true };
        const handle = tools.length > 0 ? await io.bridge.open({ tools, onCall: (c) => (slot.fn ? slot.fn(c) : Promise.resolve(gone)) }) : undefined;
        const bridge = handle ? { handler: (fn) => (slot.fn = fn) } : undefined;
        let cleanup;
        let run;
        if (agent.driver === 'claude') {
          const tmp = mkdtempSync(join(tmpdir(), 'dsh-bots-cli-'));
          const systemFile = system ? join(tmp, 'instructions.md') : '';
          if (systemFile) writeFileSync(systemFile, system, { encoding: 'utf8', mode: 0o600 });
          cleanup = () => rmSync(tmp, { recursive: true, force: true });
          const cli = st?.cli || (oneShot ? '' : randomUUID());
          state = oneShot ? undefined : { cli, cwd };
          const mcp = handle ? { mcpServers: { [BRIDGE]: { type: 'http', url: handle.url, headers: { Authorization: `Bearer ${handle.token}` } } } } : undefined;
          run = startClaude({ bin, cwd, env, spawn, log, bridge, prompt, images, args: claudeArgs({ model: options.model, effort: options.reasoningEffort, systemFile, mcp, tools: options.tools, oneShot, ...(st?.cli ? { resume: st.cli } : { sessionId: cli }) }) });
        } else {
          state = oneShot || !st?.cli ? undefined : { cli: st.cli, cwd };
          run = startAcp({ bin, cwd, env, spawn, log, bridge, prompt, images, oneShot, system, resume: st?.cli, model: options.model, tools: options.tools, mcp: handle ? { url: handle.url, token: handle.token } : undefined, onSession: (cli) => (state = oneShot ? undefined : { cli, cwd }) });
        }
        const l = { run, route: agent.route, handle, cleanup, timer: undefined, said: false };
        if (sessionId) live.set(sessionId, l);
        return l;
      };
      const close = (l) => {
        if (sessionId && live.get(sessionId) === l) drop(sessionId);
        else {
          l.run.stop();
          l.handle?.close();
          l.cleanup?.();
        }
      };

      let l = sessionId ? live.get(sessionId) : undefined;
      if (l && l.route === agent.route) {
        // The CLI is held on tool calls of this conversation: hand it their results and let it go on.
        clearTimeout(l.timer);
        const waiting = l.run.waiting();
        const plan = planTurn({ chain, state, route: agent.route, waiting, imagePath: io.imagePath });
        if (!plan.fresh && waiting.size > 0 && [...waiting].every((id) => plan.results.has(id))) {
          const extra = plan.prompt ? await withImages(plan.prompt, plan.images) : undefined;
          const ids = [...waiting];
          const answers = await Promise.all(ids.map((id) => mcpResult(plan.results.get(id))));
          if (extra && l.run.say) l.run.say(extra.prompt, extra.images);
          // Words that came in meanwhile ride on the last result when the CLI takes no second prompt.
          else if (extra) answers[answers.length - 1] = { ...answers.at(-1), content: [...answers.at(-1).content, { type: 'text', text: `\n\n${extra.prompt}` }, ...extra.images.map((i) => ({ type: 'image', ...i }))] };
          ids.forEach((id, i) => l.run.answer(id, answers[i]));
          remember();
        } else {
          drop(sessionId);
          l = undefined;
        }
      } else if (l) {
        drop(sessionId);
        l = undefined;
      }
      if (!l) l = await open(state);

      try {
        for (;;) {
          const ev = await l.run.next(signal);
          if (ev.type === 'text' || ev.type === 'reasoning') {
            l.said = true;
            yield* chunker.words(ev.type, ev.text);
          } else if (ev.type === 'usage') {
            for (const k of Object.keys(ev.usage)) usage[k] = (usage[k] ?? 0) + ev.usage[k];
          } else if (ev.type === 'tool') {
            l.said = true;
            yield* chunker.tool(ev.id, ev.name, ev.args);
            // Calls made side by side belong to the same step.
            while (l.run.peek()?.type === 'tool') {
              const more = await l.run.next(signal);
              yield* chunker.tool(more.id, more.name, more.args);
            }
            remember();
            yield { type: 'usage', usage };
            yield { type: 'finish', reason: { kind: 'tool-calls' } };
            // Held until Harness comes back with the results; a conversation that never does is let go.
            const held = l;
            held.timer = setTimeout(() => {
              if (live.get(sessionId) === held) drop(sessionId);
            }, io.idleMs ?? IDLE_MS);
            held.timer.unref?.();
            return;
          } else if (ev.type === 'end') {
            if (!l.said && ev.text) yield* chunker.words('text', ev.text);
            yield* chunker.close();
            remember();
            close(l);
            yield { type: 'usage', usage };
            yield { type: 'finish', reason: { kind: 'stop' } };
            return;
          } else if (ev.type === 'error') {
            const message = String(ev.error?.message ?? ev.error);
            close(l);
            // The CLI no longer has the session it was to continue: start a new one and tell it the whole log.
            if (resumed && !l.said && (ev.error?.code === 'CLI_SESSION_LOST' || /no conversation found|session[^.]*not found/i.test(message))) {
              log?.(`${agent.bin}: its saved session is gone (${clipNote(message, 160)}); starting a new one from the log`);
              io.sessions.drop(sessionId);
              l = await open(undefined);
              continue;
            }
            throw fail(message, ev.error?.code && ev.error.code !== 'CLI_SESSION_LOST' ? ev.error.code : 'UNKNOWN');
          }
        }
      } catch (error) {
        if (error?.name === 'AbortError' || signal?.aborted) {
          close(l);
          throw abortError();
        }
        throw error;
      }
    }
  }

  const adapter = new CliAdapter();
  return {
    adapter,
    listModels,
    /** Whether the CLI's program is on this computer, and where. */
    found: (agent) => where(agent),
    /** Stop every CLI this adapter started. */
    close() {
      for (const id of [...live.keys()]) drop(id);
    },
    /** Conversations a CLI is held for right now (for tests and diagnostics). */
    liveCount: () => live.size,
  };
}
