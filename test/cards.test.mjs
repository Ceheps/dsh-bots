import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ASSIGNMENT_CHARS,
  PAGE_CHARS,
  REPORT_CHARS,
  assignmentText,
  clip,
  failedNoticeText,
  followUpNoticeText,
  nudgeText,
  openTasksText,
  readResource,
  recoveryNoteText,
  reminderText,
  reportRelayText,
  retryText,
  shownNoticeText,
  stalledNoticeText,
  ticketCard,
  ticketScope,
} from '../lib/cards.mjs';

const NOW = Date.parse('2026-11-17T12:00:00Z');
const at = (min) => NOW - min * 60_000;

const bots = [
  { id: 'b-atlas', handle: 'atlas', name: 'Atlas', role: 'primary', bio: 'Runs the team' },
  { id: 'b-coder', handle: 'coder', name: 'Coder', role: 'bot' },
  { id: 'b-writer', handle: 'writer', name: 'Writer', role: 'bot' },
];

const SLACK = 'slack:acme:C1:1700.1';
const TG = 'telegram:tg:42';

function ticket(id, over = {}) {
  return {
    id,
    title: `Title of ${id}`,
    text: `Do the thing for ${id}.`,
    botId: 'b-coder',
    sessionId: `ticket-${id}`,
    requester: { kind: 'session', sessionId: 'home-atlas', botId: 'b-atlas' },
    origin: { threadKey: SLACK, via: 'Slack', who: 'Kada' },
    threads: [SLACK],
    reports: [],
    createdAt: at(60),
    updatedAt: at(30),
    retries: 0,
    ...over,
  };
}

/** A small world: a parent with two children, a sibling, an ended one, an archived one, a queued one. */
function world() {
  const list = [
    ticket('t0000par1', { reports: [{ at: at(40), status: 'progress', text: 'Started.' }], updatedAt: at(40) }),
    ticket('t0000kid1', { parentId: 't0000par1', botId: 'b-writer', requester: { kind: 'session', sessionId: 'ticket-t0000par1', botId: 'b-coder', ticketId: 't0000par1' }, updatedAt: at(5) }),
    ticket('t0000kid2', { parentId: 't0000par1', requester: { kind: 'session', sessionId: 'ticket-t0000par1', botId: 'b-coder', ticketId: 't0000par1' }, updatedAt: at(6), threads: [SLACK, TG] }),
    ticket('t0000sib1', { origin: { threadKey: TG, via: 'Telegram', who: 'Lee' }, threads: [TG], updatedAt: at(1) }),
    ticket('t0000end1', { ended: { at: at(10), by: 'worker', outcome: 'done' }, reports: [{ at: at(10), status: 'done', text: 'All done.' }], updatedAt: at(2) }),
    ticket('t0000arc1', { ended: { at: at(3000), by: 'worker', outcome: 'done' }, archivedAt: at(1500), updatedAt: at(1500) }),
    ticket('t0000que1', { sessionId: null, updatedAt: at(20) }),
  ];
  const stages = { t0000par1: 'working', t0000kid1: 'working', t0000kid2: 'question', t0000sib1: 'working', t0000end1: 'done', t0000arc1: 'done', t0000que1: 'queued' };
  const tickets = { get: (id) => list.find((t) => t.id === id), list: () => list };
  const threadList = [
    { key: SLACK, kind: 'slack', appKey: 'acme', chatId: 'C1', rootId: '1700.1', label: '#general', tickets: list.filter((t) => t.threads.includes(SLACK)).map((t) => t.id), lastAt: at(1) },
    { key: TG, kind: 'telegram', appKey: 'tg', chatId: '42', label: 'Lee (DM)', tickets: ['t0000sib1', 't0000kid2'], lastAt: at(1) },
  ];
  const threads = {
    get: (key) => threadList.find((t) => t.key === key),
    recent: async (key) => (key === SLACK ? [{ at: at(2), who: 'Kada', text: 'Any news?' }] : []),
  };
  const stageOf = (t, opts) => {
    assert.equal(typeof opts.now, 'number', 'stageOf gets {now}');
    return stages[t.id];
  };
  return { list, tickets, threads, stageOf, opts: { tickets, threads, bots, stageOf, now: NOW } };
}

test('clip keeps short text and cuts long text with the full length', () => {
  assert.deepEqual(clip('hello', 10), { text: 'hello' });
  assert.deepEqual(clip('', 10), { text: '' });
  assert.deepEqual(clip(undefined, 10), { text: '' });
  const long = 'x'.repeat(1000);
  const c = clip(long, 600);
  assert.equal(c.chars, 1000);
  assert.ok(c.text.length <= 600);
  assert.ok(c.text.endsWith('…'));
  // A surrogate pair at the cut is not split.
  const emoji = `${'a'.repeat(8)}😀😀😀`;
  const e = clip(emoji, 10);
  assert.ok(e.text.length <= 10);
  assert.doesNotMatch(e.text, /[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
});

test('a ticket card is compact and names bots by handle', () => {
  const { list, opts } = world();
  const parent = list[0];
  const card = ticketCard(parent, { ...opts, tickets: opts.tickets });
  assert.equal(card.id, 't0000par1');
  assert.equal(card.title, 'Title of t0000par1');
  assert.equal(card.bot, '@coder');
  assert.equal(card.stage, 'working');
  assert.equal(card.requester, '@atlas');
  assert.deepEqual(card.children, ['t0000kid1', 't0000kid2']);
  assert.deepEqual(card.origin, { thread: SLACK, label: '#general', via: 'Slack', who: 'Kada' });
  assert.equal(card.threads, undefined, 'the origin thread is not repeated');
  assert.deepEqual(card.last_report, { status: 'progress', at: new Date(at(40)).toISOString(), preview: 'Started.' });
  assert.equal(card.parent, undefined);
  assert.equal(card.error, undefined);

  const kid = ticketCard(list[2], { stage: 'question', bots, threads: opts.threads });
  assert.equal(kid.parent, 't0000par1');
  assert.deepEqual(kid.threads, [TG]);
  assert.equal(kid.stage, 'question');
  assert.equal(kid.children, undefined);

  const failed = ticketCard(ticket('t0000fai1', { error: 'HTTP 503 '.repeat(100) }), { stage: 'failed', bots });
  assert.ok(failed.error.length <= 200);
  const user = ticketCard(ticket('t0000usr1', { requester: { kind: 'user' }, origin: {} }), { bots });
  assert.equal(user.requester, 'user');
  assert.equal(user.origin, undefined);
  assert.equal(user.stage, undefined, 'no stage without stage or stageOf');
  assert.equal(ticketCard(ticket('t0000gon1', { botId: 'gone' }), { bots }).bot, '(removed bot)');
});

test('a card preview is clipped and long reports never inline whole', () => {
  const t = ticket('t0000lng1', { reports: [{ at: at(1), status: 'done', text: 'word '.repeat(400) }] });
  const card = ticketCard(t, { stage: 'done', bots });
  assert.ok(card.last_report.preview.length <= 200);
  assert.ok(JSON.stringify(card).length < 900);
});

test('every id on a card can be read with readResource', async () => {
  const { list, opts } = world();
  for (const t of list) {
    const card = ticketCard(t, opts);
    const refs = [`ticket/${card.id}`, `bot/${card.bot.slice(1)}`];
    if (card.parent) refs.push(`ticket/${card.parent}`);
    for (const c of card.children ?? []) refs.push(`ticket/${c}`);
    if (card.origin?.thread) refs.push(`thread/${card.origin.thread}`);
    for (const k of card.threads ?? []) refs.push(`thread/${k}`);
    for (const ref of refs) {
      const r = await readResource(ref, { ...opts, viewer: { kind: 'router' } });
      assert.equal(r.ref, ref, ref);
    }
    // A ticket can read everything on its own card.
    for (const ref of refs.filter((x) => !x.startsWith('bot/'))) {
      const r = await readResource(ref, { ...opts, viewer: { kind: 'ticket', ticketId: t.id } });
      assert.equal(r.ref, ref, `${t.id} reads ${ref}`);
    }
  }
});

test('a relayed report shows up to 600 characters and points to the rest', () => {
  const { list, opts } = world();
  const t = list[4];
  const short = reportRelayText(t, { status: 'done', text: 'Fixed and deployed.' }, { ...opts, stage: 'done' });
  assert.match(short, /^Report from @coder on task t0000end1 — status: done\nFixed and deployed\./);
  assert.doesNotMatch(short, /characters shown/);
  assert.match(short, /Task: \{"id":"t0000end1"/);
  assert.match(short, /Pass the result on/);

  const text = `${'a'.repeat(2000)}END`;
  const long = reportRelayText(t, { status: 'done', text }, { ...opts, stage: 'done' });
  assert.doesNotMatch(long, /END/);
  assert.match(long, /\[600 of 2003 characters shown\. Read the whole report with bot_recall \{"ref":"ticket\/t0000end1\/reports"\}\.\]/);
  const body = long.split('\n')[1];
  assert.ok(body.length <= REPORT_CHARS);

  const q = reportRelayText(list[2], { status: 'question', text: 'Which branch?' }, { ...opts, stage: 'question' });
  assert.match(q, /@coder needs an answer/);
  assert.match(q, /bot_send_message \(ticket: "t0000kid2"\)/);
  const b = reportRelayText(list[2], { status: 'blocked', text: 'No access.' }, { bots });
  assert.match(b, /@coder is blocked/);
  assert.match(b, /bot_ticket/);
});

test('the assignment a worker reads: task, who asked, where from, how to report', () => {
  const { list, opts } = world();
  const text = assignmentText(list[0], opts);
  assert.match(text, /^New task t0000par1 from @atlas: Title of t0000par1/);
  assert.match(text, /It started with Kada in #general \(Slack\)\./);
  assert.match(text, /Do the thing for t0000par1\./);
  assert.match(text, /bot_send_message \(leave out "to"\)/);
  for (const s of ['done', 'progress', 'question', 'blocked']) assert.match(text, new RegExp(`"${s}"`));
  assert.match(text, /plain text reaches no one/);
  assert.doesNotMatch(text, /characters shown/);

  const sub = assignmentText(list[1], opts);
  assert.match(sub, /^New task t0000kid1 from @coder \(task t0000par1\)/);

  const huge = ticket('t0000big1', { text: `${'b'.repeat(3000)}TAIL`, origin: {}, requester: { kind: 'user' } });
  const big = assignmentText(huge, { bots });
  assert.match(big, /^New task t0000big1 from the user:/);
  assert.doesNotMatch(big, /TAIL/);
  assert.doesNotMatch(big, /It started with/);
  assert.match(big, /\[1500 of 3004 characters shown\. Read the rest with bot_recall \{"ref":"ticket\/t0000big1\/text"\}\.\]/);
  const bodyLine = big.split('\n').find((l) => l.startsWith('b'));
  assert.ok(bodyLine.length <= ASSIGNMENT_CHARS);
});

test('the follow-up notice tells the router it needs no reply', () => {
  const { list, opts } = world();
  const one = followUpNoticeText({ tickets: [list[0]], thread: SLACK, who: 'Kada', via: 'Slack', text: 'Also add tests please.' }, opts);
  assert.match(one, /^\[follow_up\] Kada in #general \(Slack\) wrote about task t0000par1 \(@coder, working: Title of t0000par1\) on thread slack:acme:C1:1700\.1:/);
  assert.match(one, /"Also add tests please\."/);
  assert.match(one, /needs no reply/);
  assert.match(one, /only if the person asks to stop/);
  const two = followUpNoticeText({ tickets: [list[0], list[2]], thread: { key: TG, label: 'Lee (DM)' }, text: 'x'.repeat(500) }, opts);
  assert.match(two, /^\[follow_up\] Someone in Lee \(DM\) wrote about tasks t0000par1 .*, t0000kid2 \(@coder, question:/);
  assert.ok(two.split('\n')[1].length <= 202);
});

test('a notice that wakes the requester names the chat its answer goes to; a [Shown] note stays out of later answers', () => {
  const { list, opts } = world();
  const t = list[0];
  const where = /It came from #general: what you say about it goes there, so say nothing there about other tasks\./;
  assert.match(failedNoticeText({ ...t, error: 'DNS' }, opts), where);
  assert.match(stalledNoticeText(t, opts), where);
  assert.match(reportRelayText(t, { status: 'done', text: 'Ready.' }, opts), where);
  assert.match(reportRelayText(list[3], { status: 'question', text: 'Which?' }, opts), /It came from Lee \(DM\)/);
  // A sub-task's requester answers no one.
  assert.doesNotMatch(failedNoticeText(list[1], opts), /It came from/);
  assert.doesNotMatch(stalledNoticeText(t, { bots }), /It came from/, 'no thread store, no label');
  // A task from the panel as a whole, or from no chat at all, is answered in the panel; a chat in the turn gets bot_reply.
  assert.match(failedNoticeText({ ...t, origin: { threadKey: 'panel:home-atlas' } }, opts), /It came from the panel: what you say about it stays in the panel\. If someone wrote from a chat in this turn too, answer them with bot_reply\./);
  assert.match(stalledNoticeText({ ...t, origin: { who: 'the user', via: 'schedule' } }, opts), /It came from no chat: what you say about it stays in the panel\./);
  assert.match(reportRelayText({ ...t, origin: { who: 'the user' } }, { status: 'done', text: 'Ready.' }, opts), /It came from no chat/);

  const shown = shownNoticeText(list[3], { status: 'done', text: 'The yearly list is out.' }, { ...opts, where: 'Telegram · Lee' });
  assert.match(shown, /needs no reply: do not repeat the result/);
  assert.match(shown, /Do not bring it up when you next answer someone, unless they ask about it/);
});

test('recovery, nudge, stall, failure, retry and reminder texts', () => {
  const { list, opts } = world();
  const t = list[0];
  const rec = recoveryNoteText(t);
  assert.match(rec, /restarted while you were working on task t0000par1/);
  assert.match(rec, /check what you already did/);
  assert.match(rec, /Do not repeat an outside action/);
  const nudge = nudgeText(t);
  assert.match(nudge, /\[Status check\] Task t0000par1/);
  assert.match(nudge, /bot_send_message/);
  assert.match(nudge, /marked stalled/);
  const stalled = stalledNoticeText(t, { bots });
  assert.match(stalled, /\[Stalled\] Task t0000par1 \(@coder: Title of t0000par1\)/);
  assert.match(stalled, /bot_send_message \(ticket: "t0000par1"\)/);
  assert.match(stalledNoticeText(t), /\(removed bot\)/, 'works without bots');
  assert.match(failedNoticeText({ ...t, error: 'HTTP 503' }, { bots }), /failed\. Last error: HTTP 503/);
  assert.match(retryText(t, { attempt: 2, error: 'ECONNRESET' }), /^\[Retry 2\] The last step of task t0000par1 failed with a temporary error \(ECONNRESET\)/);
  const rem = reminderText([list[4], list[2]], opts);
  assert.match(rem, /t0000end1 \(@coder, done: Title of t0000end1\), t0000kid2 \(@coder, question:/);
});

test('cards say what an open task\'s conversation does right now, asked only for the cards shown (#41)', async () => {
  const { opts } = world();
  const asked = [];
  const runOf = async (t) => {
    asked.push(t.id);
    return t.ended || t.id === 't0000que1' ? undefined : { state: t.id === 't0000par1' ? 'idle' : 'running', at: at(12) };
  };
  const { card } = await readResource('ticket/t0000par1', { ...opts, runOf });
  assert.deepEqual([card.stage, card.run_state, card.last_activity_at], ['working', 'idle', new Date(at(12)).toISOString()]);
  assert.deepEqual(asked, ['t0000par1']);
  for (const ref of ['tickets', 'bot/coder', `thread/${SLACK}`]) {
    const { items } = await readResource(ref, { ...opts, runOf });
    const by = Object.fromEntries(items.map((c) => [c.id, c]));
    assert.equal(by.t0000par1.run_state, 'idle', ref);
    assert.equal(by.t0000kid2.run_state, 'running', ref);
    for (const id of ['t0000que1', 't0000end1']) assert.deepEqual([by[id].run_state, by[id].last_activity_at], [undefined, undefined], `${ref} ${id}`);
  }
  asked.length = 0;
  await readResource('tickets', { ...opts, runOf, limit: 2 });
  assert.equal(asked.length, 2);
  asked.length = 0;
  await readResource('ticket/t0000par1/text', { ...opts, runOf });
  assert.deepEqual(asked, []);
  // Notices carry no run state: it would be out of date when they are read.
  assert.doesNotMatch(reportRelayText(world().list[0], { status: 'progress', text: 'Half.' }, opts), /run_state/);
});

test('a bot\'s open tasks in one phrase: what runs, what waits, and how long the idle ones have been quiet (#41)', () => {
  const task = (state, min, stage = 'working') => ({ stage, run: state && { state, at: at(min) } });
  assert.equal(openTasksText([], NOW), '');
  assert.equal(openTasksText([task('running', 0)], NOW), '1 open task: 1 running');
  assert.equal(openTasksText([task('idle', 12), task('running', 0)], NOW), '2 open tasks: 1 running, 1 idle for 12 min');
  assert.equal(openTasksText([task('idle', 12), task('idle', 40)], NOW), '2 open tasks: 2 idle, the longest for 40 min');
  assert.equal(openTasksText([task('idle', 0)], NOW), '1 open task: 1 idle for less than a minute');
  assert.equal(
    openTasksText([task('background', 1), task('waiting_subtasks', 1), task('waiting_person', 1), task('retrying', 1), task('', 0, 'queued')], NOW),
    '5 open tasks: 1 with a command or sub-agent running in the background, 1 waiting for sub-tasks, 1 waiting for the person, 1 retrying after an error, 1 queued',
  );
  // An idle task that reported why counts as that, not as one that stopped; one running again is running.
  assert.equal(
    openTasksText([task('idle', 5, 'question'), task('idle', 5, 'failed'), task('idle', 50, 'stalled'), task('running', 0, 'stalled')], NOW),
    '4 open tasks: 1 running, 1 with an unanswered question, 1 blocked, 1 stalled',
  );
});

test('tickets: open ones first, newest first, 20 a page, at most 50', async () => {
  const { opts } = world();
  const r = await readResource('tickets', opts);
  assert.equal(r.ref, 'tickets');
  assert.equal(r.total, 7);
  assert.deepEqual(
    r.items.map((i) => i.id),
    ['t0000sib1', 't0000kid1', 't0000kid2', 't0000que1', 't0000par1', 't0000end1', 't0000arc1'],
  );
  assert.equal(r.next_offset, undefined);
  assert.equal(r.items[6].archived, true);
  assert.equal(r.items[0].children, undefined, 'rows stay small');

  const many = Array.from({ length: 75 }, (_, i) => ticket(`t${String(i).padStart(8, '0')}`, { updatedAt: at(i) }));
  const page1 = await readResource('tickets', { tickets: many, bots });
  assert.equal(page1.items.length, 20);
  assert.equal(page1.next_offset, 20);
  const page2 = await readResource('tickets', { tickets: many, bots, offset: 20, limit: 500 });
  assert.equal(page2.items.length, 50);
  assert.equal(page2.next_offset, 70);
  const last = await readResource('tickets', { tickets: many, bots, offset: 70 });
  assert.equal(last.items.length, 5);
  assert.equal(last.next_offset, undefined);
  const none = await readResource('tickets', { tickets: [] });
  assert.deepEqual(none, { ref: 'tickets', items: [], total: 0 });
});

test('ticket/<id>: card, assignment preview and where to read more', async () => {
  const { opts } = world();
  const r = await readResource('ticket/t0000par1', opts);
  assert.equal(r.card.id, 't0000par1');
  assert.equal(r.card.stage, 'working');
  assert.equal(r.text, 'Do the thing for t0000par1.');
  assert.deepEqual(r.more, ['ticket/t0000par1/text', 'ticket/t0000par1/reports', 'ticket/t0000par1/transcript']);
  // Aliases: a bare id, task/…, a leading slash.
  assert.equal((await readResource('t0000par1', opts)).card.id, 't0000par1');
  assert.equal((await readResource('/task/t0000par1/', opts)).card.id, 't0000par1');
});

test('text, reports and transcript come in 4000-character pages', async () => {
  const long = `${'x'.repeat(5000)}END`;
  const t = ticket('t0000pag1', {
    text: long,
    reports: [
      { at: at(20), status: 'progress', text: 'first' },
      { at: at(1), status: 'done', text: `last ${'y'.repeat(4500)}` },
    ],
  });
  const opts = { tickets: [t], bots };
  const p1 = await readResource('ticket/t0000pag1/text', opts);
  assert.equal(p1.text.length, PAGE_CHARS);
  assert.equal(p1.chars, 5003);
  assert.equal(p1.offset, 0);
  assert.equal(p1.next_offset, 4000);
  const p2 = await readResource('ticket/t0000pag1/text', { ...opts, offset: p1.next_offset });
  assert.ok(p2.text.endsWith('END'));
  assert.equal(p2.next_offset, undefined);

  const reports = await readResource('ticket/t0000pag1/reports', opts);
  assert.match(reports.text, /^--- [^\n]+ · done ---\nlast y/, 'newest first');
  assert.equal(reports.next_offset, 4000);
  const rest = await readResource('ticket/t0000pag1/reports', { ...opts, offset: 4000 });
  assert.match(rest.text, /· progress ---\nfirst$/);
  assert.match((await readResource('ticket/t0000emp1/reports', { tickets: [ticket('t0000emp1')] })).text, /No reports on task t0000emp1 yet/);

  const transcript = async (tk) => [{ role: 'user', text: `Assignment of ${tk.id}` }, { role: 'assistant', text: 'z'.repeat(4100) }];
  const tr = await readResource('ticket/t0000pag1/transcript', { ...opts, transcript });
  assert.match(tr.text, /^user: Assignment of t0000pag1\n\nassistant: z/);
  assert.equal(tr.next_offset, 4000);
  const trs = await readResource('ticket/t0000pag1/transcript', { ...opts, transcript: () => 'plain transcript' });
  assert.equal(trs.text, 'plain transcript');
  await assert.rejects(readResource('ticket/t0000pag1/transcript', opts), /cannot be read here/);
  await assert.rejects(readResource('ticket/t0000que1/transcript', { tickets: [ticket('t0000que1', { sessionId: null })], transcript }), /has not started yet/);
});

test('thread/<key>: label, subscribed tickets and recent messages', async () => {
  const { opts } = world();
  const r = await readResource(`thread/${SLACK}`, opts);
  assert.deepEqual(r.thread, { key: SLACK, kind: 'slack', label: '#general', last_at: new Date(at(1)).toISOString() });
  assert.equal(r.total, 6);
  assert.ok(r.items.every((i) => i.id && i.stage));
  assert.deepEqual(r.recent, [{ at: new Date(at(2)).toISOString(), who: 'Kada', text: 'Any news?' }]);
  const tg = await readResource(`thread/${TG}`, opts);
  assert.equal(tg.recent, undefined);
  assert.deepEqual(tg.items.map((i) => i.id), ['t0000sib1', 't0000kid2']);
  await assert.rejects(readResource('thread/slack:acme:nope', opts), /no thread slack:acme:nope/);
});

test('bot/<handle>: its tickets, open ones first', async () => {
  const { opts } = world();
  const r = await readResource('bot/@writer', opts);
  assert.deepEqual(r.bot, { handle: '@writer', name: 'Writer' });
  assert.deepEqual(r.items.map((i) => i.id), ['t0000kid1']);
  const atlas = await readResource('@atlas', opts);
  assert.equal(atlas.bot.dispatcher, true);
  assert.equal(atlas.total, 0);
  const coder = await readResource('bot/CODER', opts);
  assert.equal(coder.items[0].stage, 'working');
  assert.equal(coder.items.at(-1).id, 't0000arc1');
  await assert.rejects(readResource('bot/nobody', opts), /no bot @nobody/);
});

test('a ticket reads only itself, its parent, its children, its threads and their other tasks', async () => {
  const { opts } = world();
  // t0000sib1 is on Lee's Telegram DM only; kid2 is on Lee's DM and the Slack thread, like every other task.
  const asSib = { ...opts, viewer: { kind: 'ticket', ticketId: 't0000sib1' } };
  assert.equal((await readResource('ticket/t0000sib1', asSib)).card.id, 't0000sib1');
  assert.equal((await readResource('ticket/t0000kid2/reports', asSib)).ref, 'ticket/t0000kid2/reports', 'a task of its thread');
  await assert.rejects(readResource('ticket/t0000par1', asSib), /task t0000par1 is outside this task\. From task t0000sib1 you can read that task, its parent and its sub-tasks, the threads it belongs to, the other tasks of those threads, and those of their chats a paired person asked for\./);
  await assert.rejects(readResource('ticket/t0000end1/transcript', asSib), /outside this task/, 'a task of another chat');
  await assert.rejects(readResource('ticket/tnotthere', asSib), /outside this task/, 'existence is not revealed');
  await assert.rejects(readResource(`thread/${SLACK}`, asSib), /thread slack:acme:C1:1700\.1 is outside this task/);
  const mine = await readResource('tickets', asSib);
  assert.deepEqual(mine.items.map((i) => i.id).sort(), ['t0000kid2', 't0000sib1']);
  const coder = await readResource('bot/coder', asSib);
  assert.deepEqual(coder.items.map((i) => i.id).sort(), ['t0000kid2', 't0000sib1']);
  const tg = await readResource(`thread/${TG}`, asSib);
  assert.deepEqual(tg.items.map((i) => i.id), ['t0000sib1', 't0000kid2']);

  // A sibling task of the same chat (asked by the same requester there): the follow-up reads the earlier one.
  const asKid = { ...opts, viewer: { kind: 'ticket', ticketId: 't0000kid2' } };
  assert.match((await readResource('ticket/t0000end1/reports', asKid)).text, /All done\./);
  assert.equal((await readResource('ticket/t0000kid1', asKid)).card.id, 't0000kid1');

  // Cards it gets carry only ids it can read: not a task of another chat, not the parent's threads it is not on.
  const lonely = ticket('t0000lon1', { parentId: 't0000par1', threads: [], origin: {} });
  const other = ticket('t0000oth1', { parentId: 't0000par1', threads: [TG], origin: { threadKey: TG } });
  const all = [...opts.tickets.list(), lonely, other];
  const view = { get: (id) => all.find((t) => t.id === id), list: () => all };
  const seen = await readResource('ticket/t0000par1', { ...opts, tickets: view, viewer: { kind: 'ticket', ticketId: 't0000lon1' } });
  assert.equal(seen.card.origin.thread, undefined);
  assert.deepEqual(seen.card.children, ['t0000lon1'], 'a task on no thread reads no other');
  const fromOther = await readResource('ticket/t0000par1', { ...opts, tickets: view, viewer: { kind: 'ticket', ticketId: 't0000oth1' } });
  assert.equal(fromOther.card.origin.thread, undefined, 'the parent came from a thread it is not on');
  assert.deepEqual(fromOther.card.children.sort(), ['t0000kid2', 't0000oth1'], 'its own, and a sibling of its thread');
  const fromKid2 = (await readResource('ticket/t0000kid2', asSib)).card;
  assert.deepEqual(fromKid2.threads, [TG], 'its threads the reader is not on are left out');

  const asParent = { ...opts, viewer: { kind: 'ticket', ticketId: 't0000par1' } };
  const fam = await readResource('tickets', asParent);
  assert.deepEqual(fam.items.map((i) => i.id).sort(), ['t0000arc1', 't0000end1', 't0000kid1', 't0000kid2', 't0000par1', 't0000que1'], 'every task of its Slack thread, not Lee\'s DM');

  // Router and home viewers read everything.
  assert.equal((await readResource('ticket/t0000sib1', { ...opts, viewer: { kind: 'router' } })).card.id, 't0000sib1');
  assert.equal((await readResource('ticket/t0000sib1', { ...opts, viewer: { kind: 'home' } })).card.id, 't0000sib1');
  await assert.rejects(readResource('tickets', { ...opts, viewer: { kind: 'ticket', ticketId: 'tmissing0' } }), /task tmissing0 is not on record/);
});

test('in a group, a task reads the tasks of its other threads that a person paired now asked for, without their chat', async () => {
  const A = 'feishu:app1:oc_grp:om_a';
  const B = 'feishu:app1:oc_grp:om_b';
  const L = 'feishu:app1:oc_grp:om_l';
  const O = 'feishu:app1:oc_grp:om_o';
  const C = 'feishu:app1:oc_other:om_c';
  const from = (key, who, user, extra = {}) => ({ origin: { threadKey: key, via: 'feishu', who, said: `${who} asks`, ...(user ? { ids: { chat: key.split(':')[2], user } } : {}), ...extra }, threads: [key] });
  const list = [
    ticket('t0000grpa', { ...from(A, 'Kada', 'ou_kada', { context: 'May (not paired): the list is in the doc' }), reports: [{ at: at(9), status: 'done', text: 'Top five: …' }] }),
    ticket('t0000grpb', from(B, 'Kada', 'ou_kada')),
    ticket('t0000grpl', from(L, 'Lee', 'ou_lee')),
    ticket('t0000grpo', from(O, 'Kada', '')),
    ticket('t0000oth1', from(C, 'Kada', 'ou_kada')),
  ];
  const tickets = { get: (id) => list.find((t) => t.id === id), list: () => list };
  const paired = (t) => (t.origin?.ids?.user ? t.origin.ids.user === 'ou_kada' : t.origin?.who === 'Kada');
  const asB = { tickets, bots, now: NOW, paired, viewer: { kind: 'ticket', ticketId: 't0000grpb' } };

  assert.match((await readResource('ticket/t0000grpa/reports', asB)).text, /Top five/, 'an earlier request of the group, by a paired person');
  const source = (await readResource('ticket/t0000grpa/source', asB)).text;
  assert.match(source, /Kada asks/);
  assert.doesNotMatch(source, /May/, 'not the chat around it');
  assert.equal((await readResource('ticket/t0000grpo', asB)).card.id, 't0000grpo', 'a task from before ids were kept: by name');
  await assert.rejects(readResource('ticket/t0000grpl', asB), /outside this task/, 'asked by someone not paired now');
  await assert.rejects(readResource('ticket/t0000oth1', asB), /outside this task/, 'another group');
  await assert.rejects(readResource(`thread/${A}`, asB), /outside this task/, 'the other thread\'s messages stay out');
  assert.deepEqual((await readResource('tickets', asB)).items.map((i) => i.id).sort(), ['t0000grpa', 't0000grpb', 't0000grpo']);

  // Without the pairing check, only its own thread.
  await assert.rejects(readResource('ticket/t0000grpa', { ...asB, paired: undefined }), /outside this task/);
  // A task of its own thread keeps its whole source.
  const sameThread = ticket('t0000grpc', from(A, 'Kada', 'ou_kada'));
  const all = [...list, sameThread];
  const own = await readResource('ticket/t0000grpa/source', { ...asB, tickets: { get: (id) => all.find((t) => t.id === id), list: () => all }, viewer: { kind: 'ticket', ticketId: 't0000grpc' } });
  assert.match(own.text, /May/);
  assert.deepEqual([...ticketScope(list[1], tickets, { paired }).viaChat].sort(), ['t0000grpa', 't0000grpo']);
});

test('unknown refs and tickets get a clear error', async () => {
  const { opts } = world();
  await assert.rejects(readResource('everything', opts), /unknown ref "everything"\. Use tickets, ticket\/<id>/);
  await assert.rejects(readResource('', opts), /unknown ref/);
  await assert.rejects(readResource('ticket/t9999zzz9', opts), /no task t9999zzz9/);
  await assert.rejects(readResource('ticket/t0000par1/secrets', opts), /unknown ref/);
});

test('the ticket store itself serves as the thread source (thread() before get())', async () => {
  const t = ticket('t0000sto1');
  const thread = { key: SLACK, kind: 'slack', label: '#general', tickets: ['t0000sto1'] };
  const store = {
    get: (id) => (id === t.id ? t : undefined),
    list: () => [t],
    children: () => [],
    thread: (key) => (key === SLACK ? thread : undefined),
    subscribers: (key) => (key === SLACK ? [t] : []),
  };
  assert.equal(ticketCard(t, { bots, threads: store }).origin.label, '#general');
  const r = await readResource(`thread/${SLACK}`, { tickets: store, threads: store, bots });
  assert.equal(r.thread.label, '#general');
  assert.deepEqual(r.items.map((i) => i.id), ['t0000sto1']);
});

test('children come from the store when it has them', async () => {
  const parent = ticket('t0000pp01');
  const kid = ticket('t0000kk01', { parentId: 't0000pp01' });
  const store = { get: (id) => [parent, kid].find((t) => t.id === id), list: () => [parent, kid], children: (id) => (id === 't0000pp01' ? [kid] : []) };
  const r = await readResource('ticket/t0000pp01', { tickets: store, bots });
  assert.deepEqual(r.card.children, ['t0000kk01']);
  assert.deepEqual(ticketCard(parent, { bots, children: ['t0000kk01'] }).children, ['t0000kk01']);
});
