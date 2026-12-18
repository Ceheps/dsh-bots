window.__ModuleLoader__.load({
  id: '@kadaliao/dsh-bots',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useEffect, useRef, useState } = React;
    let ReactDOM = null;
    try {
      ReactDOM = require('react-dom');
    } catch {
      ReactDOM = null;
    }
    // The product's own Markdown renderer (the main chat's) when the shell serves it.
    let primitives = null;
    try {
      primitives = require('@deepseek-ai/dsh-client-ui-primitives');
    } catch {
      primitives = null;
    }

    const NS = 'bots';
    const PANEL_ID = 'bots';
    /** The Bots this page is (package.json): the Host says which one it runs, and a stale Host is pointed out. */
    const BOTS_VERSION = '0.27.3';
    /** The version and GitHub link at the foot of the rail, from the shared update block once apply(ctx) has run. */
    let About = null;
    /** What the page can ask of Harness for a file card (`canPreview`, `previewFile`), once apply(ctx) has run. */
    let hostEnv = null;
    /** How close to a new topic Harness closing the panel counts as caused by it (it archived the conversation behind). */
    const ROTATE_WINDOW_MS = 3000;
    const R = '/__dsh_bots/';
    const STATE_POLL_MS = 5000;
    /** While a bot works (or a picture is being drawn), its live status is polled this often (`activity`, a small answer). */
    const LIVE_POLL_MS = 1500;
    const CHAT_POLL_MS = 3000;
    const SCHEDULE_POLL_MS = 10000;
    const TOOL_NAMES = ['bot_send_message', 'bot_create', 'bot_update', 'bot_delete', 'bot_list', 'bot_schedule'];

    const C = {
      base: 'var(--dsw-alias-bg-base)',
      layer1: 'var(--dsw-alias-bg-layer-1)',
      layer2: 'var(--dsw-alias-bg-layer-2)',
      layer3: 'var(--dsw-alias-bg-layer-3, var(--dsw-alias-bg-layer-2))',
      border: 'var(--dsw-alias-border-l2, rgba(127,127,127,.25))',
      border1: 'var(--dsw-alias-border-l1, rgba(127,127,127,.15))',
      label: 'var(--dsw-alias-brand-primary)',
      // Text on a brand fill (a primary button, your own message): white on a colour, dark on the white of a dark theme.
      onLabel: 'var(--dsw-alias-label-primary-foreground, #fff)',
      primary: 'var(--dsw-alias-label-primary)',
      muted: 'var(--dsw-alias-label-secondary)',
      faint: 'var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary))',
      hover: 'var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.12))',
      error: 'var(--dsw-alias-state-error-primary, #f25a5a)',
      ok: 'var(--dsw-alias-state-success-primary, #22c55e)',
      warn: 'var(--dsw-alias-state-warn-primary, #f59e0b)',
    };
    const FONT = 'var(--dsh-content-font-size, 13.5px)';
    const SMALL = 'var(--dsh-content-font-size-secondary, 12.5px)';
    const TINY = '11.5px';
    const tint = (color, pct) => `color-mix(in srgb, ${color} ${pct}%, transparent)`;

    const COLORS = ['#7c5cff', '#3b82f6', '#06b6d4', '#10b981', '#84cc16', '#f59e0b', '#f97316', '#ef4444', '#ec4899', '#64748b'];
    const PERSONAS = [
      { id: 'researcher', color: '#3b82f6' },
      { id: 'coder', color: '#10b981' },
      { id: 'writer', color: '#ec4899' },
      { id: 'analyst', color: '#f59e0b' },
      { id: 'ops', color: '#64748b' },
      { id: 'custom', color: '#7c5cff' },
    ];
    const HANDLE_RE = /^[a-z0-9][a-z0-9-]{0,31}$/;
    const SERVER_RE = /^[A-Za-z0-9_-]{1,32}$/;

    // --- initials (the same rules as the Host's lib/store.mjs) ------------------------------

    const PINYIN_BOUNDS = '阿八嚓哒妸发旮哈丌咔垃妈拏噢妑七呥仨他屲夕丫帀';
    const PINYIN_LETTERS = 'ABCDEFGHJKLMNOPQRSTWXYZ';
    let pinyinCollator = null;
    /** The pinyin initial of one Han character, by collation against the first character of each letter. */
    function pinyinInitial(ch) {
      try {
        pinyinCollator ??= new Intl.Collator('zh-Hans-u-co-pinyin');
      } catch {
        return '';
      }
      let letter = '';
      for (let i = 0; i < PINYIN_BOUNDS.length; i += 1) {
        if (pinyinCollator.compare(ch, PINYIN_BOUNDS[i]) >= 0) letter = PINYIN_LETTERS[i];
        else break;
      }
      return letter;
    }
    /**
     * Up to two letters for an avatar: first letters of the first two words
     * ("Data Scout" → DS, "Atlas" → AT), or pinyin initials of a Chinese name
     * ("研究员" → YJ). Other scripts keep their first character.
     */
    function initialsOf(name) {
      const text = String(name ?? '').trim();
      if (text === '') return '?';
      const chars = [...text];
      if (/[\u4e00-\u9fff]/.test(chars[0])) {
        const han = chars.filter((c) => /[\u4e00-\u9fff]/.test(c)).slice(0, 2);
        const letters = han.map((c) => pinyinInitial(c)).join('');
        return letters.length === han.length && letters !== '' ? letters : han.join('');
      }
      const words = text.split(/[\s_\-·.]+/).filter(Boolean);
      const first = (c) => (/[\u4e00-\u9fff]/.test(c) ? pinyinInitial(c) || c : c.toUpperCase());
      if (words.length >= 2) return first([...words[0]][0]) + first([...words[1]][0]);
      const w = [...words[0]];
      if (/^[A-Za-z]/.test(w[0])) {
        // camelCase gives its capitals ("DataBot" → DB); else the first two letters.
        const caps = w.filter((c, i) => i > 0 && /[A-Z]/.test(c));
        return (w[0] + (caps[0] ?? w[1] ?? '')).toUpperCase();
      }
      return w[0];
    }
    /** The letters an avatar shows: its own override, else the name's initials. */
    const avatarLetters = (avatar, name) => {
      const own = avatar && typeof avatar.text === 'string' ? [...avatar.text.trim()].slice(0, 2).join('').toUpperCase() : '';
      return own || initialsOf(name);
    };
    /** Pick the current language's side of a `{en, zh}` label. */
    const pick = (v, lang) => (v && typeof v === 'object' ? str(v[lang] ?? v.en ?? v.zh) : str(v));
    const langOf = (t) => (typeof t === 'function' && t('lang') === 'zh' ? 'zh' : 'en');
    /** A card's latest word as the person reads it: a tool approval in their language when Harness gave one (0.27.2). */
    const latestText = (t, latest) => (latest?.display ? str(latest.display[langOf(t)]) || str(latest.display.en) || str(latest.preview) : str(latest?.preview));

    // --- fetch -------------------------------------------------------------------------

    const getJson = (path) =>
      fetch(`${R}${path}`, { cache: 'no-store', credentials: 'same-origin' }).then((r) => (r && r.ok ? r.json() : null));
    const postJson = (path, body) =>
      fetch(`${R}${path}`, {
        method: 'POST',
        cache: 'no-store',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body ?? {}),
      })
        .then((r) => (r && r.ok ? r.json() : { ok: false, reason: `HTTP ${r ? r.status : '?'}` }))
        .catch((e) => ({ ok: false, reason: e?.message ?? 'network error' }));

    // --- the shared store: one /state fetch for the panel, tool views and badges ------------

    const store = {
      state: null,
      failed: false,
      subs: new Set(),
      timer: null,
      inflight: null,
      catalog: null,
      catalogP: null,
      teams: null,
      library: null,
      external: null,
      settings: null,
      nav: { botId: null, view: null, ticket: null, tick: 0 },
      focusBound: false,
      tickets: new Map(),
      // The quick poll of what runs now (`activity`), and when it and the state last arrived.
      live: null,
      liveAt: 0,
      stateAt: 0,
      liveTimer: null,
      liveInflight: null,
    };
    const notify = () => {
      for (const fn of [...store.subs]) {
        try {
          fn();
        } catch {
          // One subscriber's failure leaves the rest.
        }
      }
    };
    function refreshState() {
      if (store.inflight) return store.inflight;
      let p;
      try {
        p = Promise.resolve(getJson('state'));
      } catch {
        p = Promise.resolve(null);
      }
      store.inflight = p
        .then((s) => {
          if (s && Array.isArray(s.bots)) {
            store.state = s;
            store.stateAt = Date.now();
            if (Number.isFinite(s.at)) store.skew = s.at - Date.now();
            store.failed = false;
          } else if (!store.state) store.failed = true;
        })
        .catch(() => {
          if (!store.state) store.failed = true;
        })
        .then(() => {
          store.inflight = null;
          notify();
          return store.state;
        });
      return store.inflight;
    }
    const visible = () => {
      try {
        return typeof document === 'undefined' || document.visibilityState !== 'hidden';
      } catch {
        return true;
      }
    };
    const onFocus = () => void refreshState();
    /** Whether anything runs now: a bot at work, a task's conversation, a picture being drawn. */
    function busyNow() {
      const fresh = store.live && store.liveAt > store.stateAt;
      if (fresh) return Object.values(store.live.bots ?? {}).some((b) => b?.status === 'running' || b?.activity || b?.avatarPending) || Object.keys(store.live.taskActivity ?? {}).length > 0;
      return botsOf().some((b) => b.status === 'running' || b.activity || b.avatarPending) || Object.keys(store.state?.taskActivity ?? {}).length > 0;
    }
    /** What runs now, polled quickly while something does; a bot that stopped or a task that finished brings the whole state. */
    function refreshLive() {
      if (store.liveInflight) return store.liveInflight;
      let p;
      try {
        p = Promise.resolve(getJson('activity'));
      } catch {
        p = Promise.resolve(null);
      }
      store.liveInflight = p
        .then((r) => {
          if (!r || typeof r.bots !== 'object' || !r.bots) return;
          const before = { bots: Object.fromEntries(botsOf().map((b) => [b.id, liveBot(b)])), tasks: Object.keys(liveTasks()) };
          store.live = r;
          store.liveAt = Date.now();
          if (Number.isFinite(r.at)) store.skew = r.at - Date.now();
          const ended = Object.entries(r.bots).some(([id, x]) => before.bots[id] && (before.bots[id].status === 'running') !== (x?.status === 'running')) || before.tasks.some((id) => !r.taskActivity?.[id]) || Object.entries(r.bots).some(([id, x]) => before.bots[id]?.avatarPending && !x?.avatarPending);
          notify();
          if (ended) void refreshState();
        })
        .catch(() => {})
        .then(() => {
          store.liveInflight = null;
        });
      return store.liveInflight;
    }
    function subscribe(fn) {
      store.subs.add(fn);
      if (store.subs.size === 1) {
        if (!store.state && !store.inflight) void refreshState();
        try {
          store.timer = setInterval(() => {
            if (visible()) void refreshState();
          }, STATE_POLL_MS);
          store.timer?.unref?.();
        } catch {
          store.timer = null;
        }
        try {
          store.liveTimer = setInterval(() => {
            if (visible() && busyNow()) void refreshLive();
          }, LIVE_POLL_MS);
          store.liveTimer?.unref?.();
        } catch {
          store.liveTimer = null;
        }
        try {
          if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            window.addEventListener('focus', onFocus);
            store.focusBound = true;
          }
        } catch {
          // No focus events.
        }
      }
      return () => {
        store.subs.delete(fn);
        if (store.subs.size === 0) {
          try {
            if (store.timer) clearInterval(store.timer);
            if (store.liveTimer) clearInterval(store.liveTimer);
          } catch {
            // Gone already.
          }
          store.timer = null;
          store.liveTimer = null;
          try {
            if (store.focusBound) window.removeEventListener('focus', onFocus);
          } catch {
            // Nothing bound.
          }
          store.focusBound = false;
        }
      };
    }
    function useStore() {
      const [, force] = useState(0);
      useEffect(() => subscribe(() => force((n) => n + 1)), []);
      return store;
    }
    function loadCatalog(force = false) {
      if (store.catalogP && !force) return store.catalogP;
      store.catalogP = Promise.resolve()
        .then(() => getJson('catalog'))
        .then((c) => {
          store.catalog = c && typeof c === 'object' ? c : store.catalog;
          if (!c) store.catalogP = null;
          notify();
          return store.catalog;
        })
        .catch(() => {
          store.catalogP = null;
          return store.catalog;
        });
      return store.catalogP;
    }
    function useCatalog() {
      const s = useStore();
      useEffect(() => {
        void loadCatalog();
      }, []);
      return s.catalog;
    }
    /** A GET loaded once per page and shared (`teams`, `library`, `external`); `force` reloads. */
    function loadOnce(key, path, force = false) {
      const pk = `${key}P`;
      if (store[pk] && !force) return store[pk];
      store[pk] = Promise.resolve()
        .then(() => getJson(path))
        .then((r) => {
          if (r) store[key] = r;
          else store[pk] = null;
          notify();
          return store[key];
        })
        .catch(() => {
          store[pk] = null;
          return store[key];
        });
      return store[pk];
    }
    function useLoaded(key, path) {
      const s = useStore();
      useEffect(() => {
        void loadOnce(key, path);
      }, []);
      return s[key];
    }
    const teamsOf = () => (Array.isArray(store.teams) ? store.teams : []);
    const botsOf = () => (Array.isArray(store.state?.bots) ? store.state.bots : []);
    /**
     * The teams here (Bots 0.17) as the Host lists them in the state: hired template teams and the person's own,
     * with the person's own names and colours. Null from a Host before 0.17.
     */
    const teamsHereOf = () => (Array.isArray(store.state?.teams) ? store.state.teams : null);
    const teamOf = (id) => teamsHereOf()?.find((x) => x.id === id) ?? teamsOf().find((x) => x.id === id) ?? null;
    /** A team's name in `lang`: the person's own, else its template's, else its id. */
    const teamNameOf = (id, lang) => (teamOf(id) ? pick(teamOf(id).name, lang) || id : id);
    /** The teams a bot may join (Bots 0.16; the person's own too, 0.17), with `also` (a bot's own team) kept in: `{id, name}` in `lang`. */
    const hiredTeamsOf = (lang, also = '') => {
      const here = teamsHereOf();
      const ids = here
        ? [...here.map((x) => x.id), ...(also && !here.some((x) => x.id === also) ? [also] : [])]
        : [...new Set([...botsOf().filter((b) => b.team && b.role !== 'primary').map((b) => b.team), ...(also ? [also] : [])])];
      return ids.map((id) => ({ id, name: teamNameOf(id, lang) }));
    };
    /** The team a bot is in (Bots 0.16): none, or one of the hired teams. */
    const TeamSelect = ({ t, value, teams, onChange, attr }) =>
      h(
        'select',
        { className: 'dshb-input', value, onChange: (e) => onChange(e.target.value), [attr]: true },
        h('option', { value: '' }, t('noTeam')),
        teams.map((x) => h('option', { key: x.id, value: x.id }, x.name)),
      );
    const botById = (id) => botsOf().find((b) => b.id === id) ?? null;
    /** Whether the quick poll is newer than the state. */
    const liveFresh = () => Boolean(store.live) && store.liveAt > store.stateAt;
    /** A bot's live fields: `{status, activity, avatarPending}` from whichever of the state and the quick poll is newer. */
    function liveBot(bot) {
      const x = liveFresh() ? store.live.bots?.[bot?.id] : null;
      if (x) return { status: x.status ?? bot.status, activity: x.activity ?? null, avatarPending: x.avatarPending === true };
      return { status: bot?.status, activity: bot?.activity ?? null, avatarPending: bot?.avatarPending === true };
    }
    /** Task id → what its conversation does now (with `botId`, `title`), from the newer of the state and the quick poll. */
    function liveTasks() {
      const map = liveFresh() ? store.live.taskActivity : store.state?.taskActivity;
      return map && typeof map === 'object' ? map : {};
    }
    /** What one task's conversation does now, or null. */
    const liveTask = (id) => (id ? liveTasks()[id] ?? null : null);
    /** A bot by id, @handle or name, as a model writes it. */
    function findBot(ref) {
      if (!ref || typeof ref !== 'string') return null;
      const key = ref.trim().replace(/^@/, '').toLowerCase();
      return botsOf().find((b) => b.id === ref || String(b.handle).toLowerCase() === key || String(b.name).toLowerCase() === key) ?? null;
    }
    /** Ask the panel to show `botId` (or a view, or one task) once it renders. */
    function navigate(botId, view = null, ticket = null) {
      store.nav = { botId: botId ?? null, view, ticket: ticket ?? null, tick: store.nav.tick + 1 };
      notify();
    }
    /** Show one task's detail in the panel. */
    const openTicket = (id) => navigate(null, 'tasks', id);

    // --- tasks (tickets in the Host; "tasks" on screen) ----------------------------------

    /**
     * Whether the dispatcher routes now: it has a teammate to hand work to (the Host's `routerActive`).
     * The only bot of a team does the work itself. There is no other mode since 0.11.
     */
    const routerActiveOf = (state = store.state) => state?.routerActive !== false;
    /** Keep the shared copies of the settings after a save, so the page shows them before the next poll. */
    function tookSettings(next) {
      if (next && typeof next === 'object') {
        store.settings = { ...(store.settings ?? {}), settings: next };
        // Chats show the new level of bot-to-bot detail at once.
        if (store.state && next.display && typeof next.display === 'object') store.state = { ...store.state, display: next.display };
        notify();
      }
    }
    /** The one-time notice after an upgrade moved the dispatcher to router mode; its Host names live here only. */
    // It waits while the dispatcher is the only bot: there is nothing to hand out yet.
    const routerNotice = {
      pending: (state) => state?.routerNoticePending === true && routerActiveOf(state),
      dismiss: () => postJson('router-notice/dismiss', {}),
    };
    /** One task as the Host shows it, shared by every card on the page and refreshed when older than `maxAge`. */
    function loadTicket(id, maxAge = 10_000) {
      if (!id) return Promise.resolve(null);
      const hit = store.tickets.get(id);
      if (hit?.p) return hit.p;
      if (hit && Date.now() - hit.at < maxAge) return Promise.resolve(hit.view);
      const p = Promise.resolve()
        .then(() => getJson(`tickets/${encodeURIComponent(id)}`))
        .then((r) => {
          const view = ticketViewOf(r);
          store.tickets.set(id, { view: view ?? hit?.view ?? null, at: Date.now() });
          notify();
          return view;
        })
        .catch(() => {
          store.tickets.set(id, { view: hit?.view ?? null, at: Date.now() });
          return null;
        });
      store.tickets.set(id, { ...(hit ?? { view: null }), at: hit?.at ?? 0, p });
      return p;
    }
    /** A TicketView from a route's answer: the view itself, or `{ticket: view}`. */
    function ticketViewOf(r) {
      if (!r || typeof r !== 'object' || r.ok === false) return null;
      if (r.ticket && typeof r.ticket === 'object') return r.ticket;
      return typeof r.id === 'string' ? r : null;
    }

    // --- small utilities -------------------------------------------------------------

    const str = (v) => (typeof v === 'string' ? v : v === undefined || v === null ? '' : String(v));
    const clone = (v) => {
      try {
        return JSON.parse(JSON.stringify(v ?? null));
      } catch {
        return v;
      }
    };
    const rid = (prefix) => `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
    function slugify(name) {
      const s = str(name)
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32)
        .replace(/-+$/g, '');
      return s;
    }
    /** A free handle for a name: its slug, or for a name with no Latin letters its lowercase initials ("研究员" → yj). */
    function autoHandle(name) {
      let base = slugify(name);
      if (!base && str(name).trim()) {
        const letters = initialsOf(name).toLowerCase();
        base = /^[a-z0-9]+$/.test(letters) ? letters : 'bot';
      }
      if (!base) return '';
      let out = base;
      for (let i = 2; botsOf().some((b) => b.handle === out); i += 1) out = `${base}-${i}`;
      return out;
    }
    const toMs = (v) => {
      if (typeof v === 'number') return v;
      const n = Date.parse(str(v));
      return Number.isFinite(n) ? n : NaN;
    };
    function fmtAgo(t, at, now = Date.now()) {
      const ms = toMs(at);
      if (!Number.isFinite(ms)) return '';
      const d = now - ms;
      const a = Math.abs(d);
      const future = d < 0;
      if (a < 45_000) return future ? t('inMoment') : t('justNow');
      let key;
      let n;
      if (Math.round(a / 60_000) < 60) [key, n] = ['Min', Math.round(a / 60_000)];
      else if (Math.round(a / 3_600_000) < 24) [key, n] = ['Hour', Math.round(a / 3_600_000)];
      else if (Math.round(a / 86_400_000) < 30) [key, n] = ['Day', Math.round(a / 86_400_000)];
      else return fmtDate(ms);
      return t(future ? `in${key}` : `ago${key}`, { n });
    }
    function fmtDate(ms) {
      try {
        return new Date(ms).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      } catch {
        return '';
      }
    }
    function fmtClock(ms) {
      try {
        const d = new Date(ms);
        const today = new Date();
        const sameDay = d.toDateString() === today.toDateString();
        return sameDay ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : fmtDate(ms);
      } catch {
        return '';
      }
    }
    const localZone = () => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      } catch {
        return 'UTC';
      }
    };
    function copyText(text) {
      try {
        if (navigator?.clipboard?.writeText) void navigator.clipboard.writeText(text).catch(() => {});
      } catch {
        // The clipboard is a convenience.
      }
    }

    // --- schedule timing ---------------------------------------------------------------

    const hhmm = (time) => str(time).slice(0, 5);
    /** Human words for a timing object (API form). */
    function describeTiming(t, timing, fallback) {
      const k = timing?.kind;
      try {
        if (k === 'daily' && timing.daily) return t('timingDaily', { time: hhmm(timing.daily.time), zone: timing.daily.time_zone ?? '' });
        if (k === 'weekly' && timing.weekly) {
          const days = (timing.weekly.weekdays ?? []).slice().sort((a, b) => a - b);
          const label = days.length === 7 ? t('everyDay') : days.length === 5 && days.join() === '1,2,3,4,5' ? t('weekdays') : days.map((d) => t(`wd${d}`)).join(t('listSep'));
          return t('timingWeekly', { days: label, time: hhmm(timing.weekly.time), zone: timing.weekly.time_zone ?? '' });
        }
        if (k === 'every' && Number(timing.every_seconds) > 0) {
          const s = Number(timing.every_seconds);
          if (s % 86400 === 0) return t('timingEveryDays', { n: s / 86400 });
          if (s % 3600 === 0) return t('timingEveryHours', { n: s / 3600 });
          return t('timingEveryMinutes', { n: Math.max(1, Math.round(s / 60)) });
        }
        if (k === 'cron' && timing.cron) return t('timingCron', { expr: timing.cron.expression ?? '', zone: timing.cron.time_zone ?? '' });
        if (k === 'at' && timing.at) return t('timingAt', { when: fmtDate(toMs(timing.at)) });
        if (k === 'rrule' && timing.rrule) return t('timingRrule', { rule: str(timing.rrule).split('\n').pop() });
      } catch {
        // Fall through to the Host's words.
      }
      return fallback || t('timingUnknown');
    }
    const pad = (n) => String(n).padStart(2, '0');
    function localInput(ms) {
      const d = new Date(ms);
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
    /** The builder's form for a timing (or a fresh one). */
    function formFromTiming(timing, zone) {
      const base = { mode: 'daily', at: localInput(Date.now() + 3_600_000), everyN: 1, everyUnit: 'hours', time: '09:00', weekdays: [1, 2, 3, 4, 5], cron: '0 9 * * 1-5', tz: zone || localZone() };
      const k = timing?.kind;
      if (k === 'daily' && timing.daily) return { ...base, mode: 'daily', time: hhmm(timing.daily.time) || base.time, tz: timing.daily.time_zone || base.tz };
      if (k === 'weekly' && timing.weekly) return { ...base, mode: 'weekly', time: hhmm(timing.weekly.time) || base.time, weekdays: timing.weekly.weekdays ?? base.weekdays, tz: timing.weekly.time_zone || base.tz };
      if (k === 'every') {
        const s = Number(timing.every_seconds) || 3600;
        return s % 3600 === 0 ? { ...base, mode: 'every', everyN: s / 3600, everyUnit: 'hours' } : { ...base, mode: 'every', everyN: Math.max(1, Math.round(s / 60)), everyUnit: 'minutes' };
      }
      if (k === 'cron' && timing.cron) return { ...base, mode: 'cron', cron: timing.cron.expression || base.cron, tz: timing.cron.time_zone || base.tz };
      if (k === 'at' && timing.at) {
        const ms = toMs(timing.at);
        return { ...base, mode: 'at', at: Number.isFinite(ms) ? localInput(ms) : base.at };
      }
      return base;
    }
    /** The API timing for a builder form, or `{error}` naming what is missing. */
    function buildTiming(form) {
      const tz = str(form.tz).trim() || localZone();
      const time = /^\d{1,2}:\d{2}$/.test(str(form.time)) ? `${hhmm(form.time.padStart(5, '0'))}:00` : null;
      switch (form.mode) {
        case 'at': {
          const ms = Date.parse(str(form.at));
          if (!Number.isFinite(ms)) return { error: 'errAt' };
          return { kind: 'at', at: new Date(ms).toISOString() };
        }
        case 'every': {
          const n = Number(form.everyN);
          if (!Number.isFinite(n) || n <= 0) return { error: 'errEvery' };
          const seconds = Math.round(n * (form.everyUnit === 'minutes' ? 60 : 3600));
          if (seconds < 60) return { error: 'errEvery' };
          return { kind: 'every', every_seconds: seconds };
        }
        case 'daily':
          if (!time) return { error: 'errTime' };
          return { kind: 'daily', daily: { time, time_zone: tz } };
        case 'weekly': {
          if (!time) return { error: 'errTime' };
          const weekdays = [...new Set((form.weekdays ?? []).map(Number).filter((d) => d >= 1 && d <= 7))].sort((a, b) => a - b);
          if (weekdays.length === 0) return { error: 'errWeekdays' };
          return { kind: 'weekly', weekly: { time, time_zone: tz, weekdays } };
        }
        case 'cron': {
          const expression = str(form.cron).trim().replace(/\s+/g, ' ');
          if (expression.split(' ').length !== 5) return { error: 'errCron' };
          return { kind: 'cron', cron: { expression, time_zone: tz } };
        }
        default:
          return { error: 'errTime' };
      }
    }

    // --- icons ---------------------------------------------------------------------------

    const svg = (size, paths, extra = {}) =>
      h(
        'svg',
        { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', style: { flex: 'none' }, ...extra },
        ...paths.map((d, i) => h('path', { key: i, d })),
      );
    const Icon = {
      plus: (s = 15) => svg(s, ['M12 5v14', 'M5 12h14']),
      search: (s = 14) => svg(s, ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M20 20l-4-4']),
      dots: (s = 16) => svg(s, ['M5 12h.01M12 12h.01M19 12h.01'], { strokeWidth: 3 }),
      close: (s = 15) => svg(s, ['M6 6l12 12', 'M18 6L6 18']),
      chat: (s = 15) => svg(s, ['M20 11.5a7.5 7.5 0 0 1-10.9 6.7L4 19.5l1.3-4.6A7.5 7.5 0 1 1 20 11.5z']),
      send: (s = 15) => svg(s, ['M5 12l14-7-5 14-2.5-5.5L5 12z', 'M11.5 13.5L19 5']),
      crown: (s = 13) => svg(s, ['M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z'], { fill: 'currentColor', strokeWidth: 1.2 }),
      activity: (s = 15) => svg(s, ['M3 12h4l3-8 4 16 3-8h4']),
      arrow: (s = 12) => svg(s, ['M5 12h14', 'M13 6l6 6-6 6']),
      clock: (s = 14) => svg(s, ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5l3 2']),
      play: (s = 13) => svg(s, ['M7 5l12 7-12 7V5z']),
      pause: (s = 13) => svg(s, ['M8 5v14', 'M16 5v14']),
      edit: (s = 13) => svg(s, ['M4 20h4L19 9l-4-4L4 16v4z', 'M14 6l4 4']),
      trash: (s = 13) => svg(s, ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13']),
      check: (s = 13) => svg(s, ['M5 12.5l4.5 4.5L19 7']),
      upload: (s = 14) => svg(s, ['M12 16V4', 'M7 9l5-5 5 5', 'M4 20h16']),
      image: (s = 15) => svg(s, ['M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z', 'M9 10.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z', 'M20 15l-5-5L5 20']),
      open: (s = 14) => svg(s, ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5']),
      star: (s = 14) => svg(s, ['M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z']),
      puzzle: (s = 14) => svg(s, ['M10 4a2 2 0 1 1 4 0v2h4v4h-2a2 2 0 1 0 0 4h2v4h-4v-2a2 2 0 1 0-4 0v2H6v-4h2a2 2 0 1 0 0-4H6V6h4V4z']),
      sparkle: (s = 14) => svg(s, ['M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6']),
      user: (s = 14) => svg(s, ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 20a8 8 0 0 1 16 0']),
      refresh: (s = 14) => svg(s, ['M20 11a8 8 0 1 0-2.3 5.7', 'M20 4v7h-7']),
      alert: (s = 14) => svg(s, ['M12 4l9 16H3l9-16z', 'M12 10v4', 'M12 17h.01']),
      question: (s = 14) => svg(s, ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .8-1 1.5v.4', 'M12 17h.01']),
      download: (s = 14) => svg(s, ['M12 4v12', 'M7 11l5 5 5-5', 'M4 20h16']),
      eye: (s = 14) => svg(s, ['M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z']),
      eyeOff: (s = 14) => svg(s, ['M3 3l18 18', 'M10.6 5.1A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1', 'M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 5.4-1.6', 'M9.9 9.9a3 3 0 0 0 4.2 4.2']),
      team: (s = 14) => svg(s, ['M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', 'M2.5 20a6.5 6.5 0 0 1 13 0', 'M16 4.3a3.5 3.5 0 0 1 0 6.4', 'M18 14.2a6.5 6.5 0 0 1 3.5 5.8']),
      layers: (s = 14) => svg(s, ['M12 3l9 5-9 5-9-5 9-5z', 'M3 13l9 5 9-5']),
      folder: (s = 14) => svg(s, ['M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z']),
      file: (s = 14) => svg(s, ['M7 3h7l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z', 'M14 3v4h4']),
      github: (s = 14) => svg(s, ['M9 19c-4 1.5-4-2-6-2.5', 'M15 21v-3.5a3 3 0 0 0-.8-2.3c2.8-.3 5.8-1.4 5.8-6.2a4.8 4.8 0 0 0-1.3-3.3 4.5 4.5 0 0 0-.1-3.3s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6 0C6.8 2.1 5.8 2.4 5.8 2.4a4.5 4.5 0 0 0-.1 3.3A4.8 4.8 0 0 0 4.4 9c0 4.8 3 5.9 5.8 6.2a3 3 0 0 0-.8 2.3V21']),
      wand: (s = 14) => svg(s, ['M4 20l11-11', 'M13 7l4 4', 'M18 3v4', 'M16 5h4', 'M8 3v2', 'M7 4h2']),
      chevron: (s = 12) => svg(s, ['M6 9l6 6 6-6']),
      back: (s = 12) => svg(s, ['M19 12H5', 'M11 6l-6 6 6 6']),
      tasks: (s = 14) => svg(s, ['M10 6h10', 'M10 12h10', 'M10 18h10', 'M3.5 6l1.5 1.5L7.5 5', 'M3.5 12l1.5 1.5 2.5-2.5', 'M3.5 18l1.5 1.5 2.5-2.5']),
      target: (s = 14) => svg(s, ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M12 12h.01']),
      stop: (s = 13) => svg(s, ['M7 7h10v10H7z']),
      chart: (s = 14) => svg(s, ['M4 20V10', 'M10 20V4', 'M16 20v-7', 'M21 20H3']),
      brain: (s = 14) => svg(s, ['M9 4a3 3 0 0 0-3 3v.2A3 3 0 0 0 4 10a3 3 0 0 0 1 2.2A3 3 0 0 0 6 17a3 3 0 0 0 3 3h0V4z', 'M15 4a3 3 0 0 1 3 3v.2A3 3 0 0 1 20 10a3 3 0 0 1-1 2.2A3 3 0 0 1 18 17a3 3 0 0 1-3 3h0V4z']),
      gear: (s = 14) => svg(s, ['M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z']),
    };
    function BotsGlyph(props) {
      const size = Number(props?.size) > 0 ? Number(props.size) : 18;
      const ink = props?.active ? C.label : 'currentColor';
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: ink, strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('path', { key: 'a', d: 'M12 3.5v3' }),
        h('circle', { key: 'b', cx: 12, cy: 3, r: 1, fill: ink }),
        h('rect', { key: 'c', x: 4.5, y: 6.5, width: 15, height: 12, rx: 3.5 }),
        h('circle', { key: 'd', cx: 9.3, cy: 12, r: 1.3, fill: props?.active ? C.label : 'currentColor', stroke: 'none' }),
        h('circle', { key: 'e', cx: 14.7, cy: 12, r: 1.3, fill: props?.active ? C.label : 'currentColor', stroke: 'none' }),
        h('path', { key: 'f', d: 'M9.5 15.5h5' }),
        h('path', { key: 'g', d: 'M2.5 11v3M21.5 11v3' }),
        h('path', { key: 'h', d: 'M8.5 18.5v2M15.5 18.5v2' }),
      );
    }

    // --- styles ----------------------------------------------------------------------------

    const paneSizes = {
      rail: { min: 224, compact: 760, initial: 264, label: 'resizeRail' },
      thread: { min: 300, compact: 860, initial: 420, label: 'resizeThread' },
      preview: { min: 260, compact: 680, label: 'resizePreview' },
    };
    // The chat's centred column (#44): its default and narrowest width, and the padding beside it that holds its edges.
    const chatColumn = { min: 640, initial: 880, gutter: 24, step: 32, label: 'resizeChat' };
    const CHAT_WIDTH = `var(--dshb-chat-width, ${chatColumn.initial}px)`;
    const CSS = `
.dshb,.dshb *{box-sizing:border-box}
.dshb{font-size:${FONT};color:${C.primary};line-height:1.45}
.dshb-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:30px;padding:0 12px;border-radius:8px;border:1px solid ${C.border};background:${C.layer1};color:${C.primary};font:inherit;font-size:${SMALL};font-weight:500;cursor:pointer;white-space:nowrap;transition:background .12s,border-color .12s,opacity .12s,filter .12s;user-select:none}
.dshb-btn:hover{background:${C.hover}}
.dshb-btn:focus-visible{outline:2px solid ${C.label};outline-offset:1px}
.dshb-btn:disabled{opacity:.45;cursor:default}
.dshb-btn-primary{background:${C.label};border-color:transparent;color:${C.onLabel}}
.dshb-btn-primary:hover{background:${C.label};filter:brightness(1.1)}
.dshb-btn-ghost{background:transparent;border-color:transparent;color:${C.muted}}
.dshb-btn-ghost:hover{color:${C.primary}}
.dshb-btn-danger{color:${C.error}}
.dshb-btn-danger.dshb-btn-primary{background:${C.error};color:#fff}
.dshb-btn-sm{height:26px;padding:0 9px;border-radius:7px}
.dshb-btn-icon{width:30px;padding:0}
.dshb-btn-sm.dshb-btn-icon{width:26px}
.dshb-input{display:block;width:100%;height:32px;padding:0 10px;border-radius:8px;border:1px solid ${C.border};background:${C.layer1};color:${C.primary};font:inherit;font-size:${FONT};outline:none;transition:border-color .12s,box-shadow .12s}
.dshb-input::placeholder{color:${C.faint}}
.dshb-input:focus{border-color:${C.label};box-shadow:0 0 0 3px ${tint(C.label, 18)}}
.dshb-input[data-invalid=true]{border-color:${C.error}}
textarea.dshb-input{height:auto;padding:8px 10px;line-height:1.55;resize:vertical;min-height:64px}
select.dshb-input{padding-right:6px}
.dshb-mono{font-family:var(--dsh-code-font, ui-monospace, SFMono-Regular, Menlo, monospace);font-size:12.5px}
.dshb-row{display:flex;align-items:center;gap:10px;width:100%;padding:8px 10px;border:none;border-radius:10px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;transition:background .1s}
.dshb-taskopen{display:flex;align-items:center;gap:4px;min-width:0}
.dshb-taskopen>.dshb-row{flex:0 1 auto;min-width:0}
.dshb-taskopen>.dshb-row[data-dsh-bots-task]{flex:1}
.dshb-row:hover{background:${C.hover}}
.dshb-row[data-active=true]{background:${tint(C.label, 13)}}
.dshb-navtile{padding:7px 9px;gap:7px;border-radius:8px;font-size:${SMALL}}
.dshb-grouphead:hover{background:${C.hover};color:${C.muted}}
.dshb-groupedit{flex:none;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;margin-left:2px;border:none;border-radius:6px;background:transparent;color:${C.faint};cursor:pointer;opacity:0;transition:opacity .1s}
.dshb-grouprow:hover .dshb-groupedit,.dshb-groupedit:focus-visible{opacity:1}
.dshb-groupedit:hover{background:${C.hover};color:${C.primary}}
.dshb-detail-header{padding:18px 24px 0;min-width:0;container:dshb-heading / inline-size}
.dshb-detail-heading,.dshb-detail-actions{display:flex;align-items:center;gap:14px}
.dshb-detail-actions{margin-left:auto;position:relative;gap:6px;justify-content:flex-end;flex-wrap:wrap}
.dshb-detail-header>nav{overflow-x:auto;scrollbar-width:thin}
.dshb-detail-header .dshb-tab{white-space:nowrap;flex:none}
@container dshb-heading (max-width:670px){
  .dshb-detail-actions :is([data-dsh-bots-open],[data-dsh-bots-primary])>span{display:none}
  .dshb-detail-actions :is([data-dsh-bots-open],[data-dsh-bots-primary]){width:30px;padding:0}
}
@container dshb-heading (max-width:488px){
  .dshb-detail-heading{flex-wrap:wrap;gap:9px}
  .dshb-detail-actions{flex-basis:100%}
  .dshb-detail-header .dshb-tab{margin-right:12px}
}
.dshb-tab{position:relative;height:38px;padding:0 2px;margin-right:18px;border:none;background:transparent;color:${C.muted};font:inherit;font-size:${SMALL};font-weight:600;cursor:pointer}
.dshb-tab:hover{color:${C.primary}}
.dshb-tab[data-active=true]{color:${C.primary}}
.dshb-tab[data-active=true]::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;border-radius:2px;background:${C.label}}
.dshb-card{border:1px solid ${C.border1};border-radius:12px;background:${C.layer1};padding:12px 14px}
.dshb-board-card{background:${C.base};transition:border-color .12s,box-shadow .12s}
.dshb-board-card:hover{border-color:${tint(C.label, 45)}}
.dshb-board-card:focus-visible{outline:2px solid ${C.label};outline-offset:1px}
.dshb-board-card[draggable=true]:active{cursor:grabbing}
.dshb-chip{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 10px;border-radius:999px;border:1px solid ${C.border};background:transparent;color:${C.muted};font:inherit;font-size:${SMALL};cursor:pointer;white-space:nowrap;transition:all .12s}
.dshb-chip:hover{color:${C.primary};background:${C.hover}}
.dshb-chip[data-active=true]{color:${C.label};border-color:${C.label};background:${tint(C.label, 10)}}
.dshb-scroll{overflow:auto;scrollbar-width:thin;min-height:0}
.dshb-spinner{display:inline-block;flex:none;width:14px;height:14px;border-radius:50%;corner-shape:round;border:2px solid ${tint(C.label, 25)};border-top-color:${C.label};animation:dshb-spin .8s linear infinite}
.dshb-appcard{display:flex;flex-direction:column;gap:8px;padding:12px;border:1px solid ${C.border1};border-radius:12px;background:${C.layer1};transition:border-color .12s,box-shadow .12s;min-width:0}
.dshb-appcard:hover{border-color:${C.border};box-shadow:0 2px 10px rgba(0,0,0,.06)}
.dshb-clamp2{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.dshb-extlink{display:inline-flex;align-items:center;gap:3px;color:${C.label};font-size:${TINY};text-decoration:none;white-space:nowrap}
.dshb-extlink:hover{text-decoration:underline}
.dshb-swatch{width:22px;height:22px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}
.dshb-swatch[data-active=true]{border-color:${C.primary}}
.dshb-switch{position:relative;flex:none;width:32px;height:18px;border-radius:999px;border:none;padding:0;cursor:pointer;background:${C.border};transition:background .15s}
.dshb-switch[data-on=true]{background:${C.label}}
.dshb-switch::after{content:"";position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s}
.dshb-switch[data-on=true]::after{transform:translateX(14px);background:${C.onLabel}}
.dshb-switch:disabled{opacity:.5;cursor:default}
.dshb-menu-item{display:flex;align-items:center;gap:8px;width:100%;padding:7px 10px;border:none;border-radius:7px;background:transparent;color:${C.primary};font:inherit;font-size:${SMALL};text-align:left;cursor:pointer;white-space:nowrap}
.dshb-menu-item:hover{background:${C.hover}}
.dshb-link{border:none;background:none;padding:0;color:${C.label};font:inherit;cursor:pointer}
.dshb-link:hover{text-decoration:underline}
.dshb-fade{animation:dshb-in .18s ease-out}
.dshb-md{white-space:pre-wrap;word-break:break-word;user-select:text}
.dshb-md a{color:inherit;text-decoration:underline;text-underline-offset:2px;word-break:break-all}
.dshb-md-light a{color:inherit}
.dshb-rich{min-width:0;word-break:break-word;user-select:text;overflow-wrap:anywhere}
.dshb-rich table{border-collapse:collapse;font-size:${SMALL};margin:6px 0}
.dshb-rich th,.dshb-rich td{border:1px solid ${C.border};padding:5px 9px;vertical-align:top;text-align:left}
.dshb-rich th{background:${C.layer1};font-weight:650}
.dshb-rich > :first-child,.dshb-rich > * > :first-child{margin-top:0}
.dshb-rich > :last-child,.dshb-rich > * > :last-child{margin-bottom:0}
.dshb-mdf p{margin:0 0 8px}
.dshb-mdf h3,.dshb-mdf h4,.dshb-mdf h5,.dshb-mdf h6,.dshb-mdf h7,.dshb-mdf h8{margin:12px 0 6px;font-size:1em;font-weight:700;line-height:1.4}
.dshb-mdf h3{font-size:1.15em}
.dshb-mdf ul,.dshb-mdf ol{margin:0 0 8px;padding-left:1.4em}
.dshb-mdf li{margin:2px 0}
.dshb-mdf li.dshb-mdf-task{list-style:none;margin-left:-1.2em}
.dshb-mdf li.dshb-mdf-task input{margin:0 6px 0 0;vertical-align:-1px}
.dshb-mdf blockquote{margin:0 0 8px;padding:2px 0 2px 10px;border-left:3px solid ${C.border};color:${C.muted}}
.dshb-mdf hr{border:none;border-top:1px solid ${C.border};margin:10px 0}
.dshb-mdf code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.88em;padding:1px 5px;border-radius:5px;background:${C.layer3}}
.dshb-mdf pre{margin:0 0 8px;padding:10px 12px;border-radius:9px;background:${C.layer1};border:1px solid ${C.border1};overflow:auto}
.dshb-mdf pre code{padding:0;background:none;white-space:pre}
.dshb-mdf a{color:${C.label};text-decoration:none}
.dshb-mdf a:hover{text-decoration:underline}
.dshb-mdf-table{overflow-x:auto;margin:0 0 8px}
.dshb-lc{display:flex;width:100%;max-width:480px;min-width:0;border:1px solid ${C.border1};border-radius:14px;background:${C.layer1};color:${C.primary};text-decoration:none;overflow:hidden;box-sizing:border-box;transition:border-color .15s,background .15s}
a.dshb-lc:hover{border-color:${C.border};background:${C.layer2}}
.dshb-lc a{color:inherit}
.dshb-lc-loading{flex-direction:column;gap:7px;padding:11px 13px}
.dshb-lc-slim{align-items:center;gap:7px;padding:8px 11px;font-size:${SMALL};border-radius:10px}
.dshb-lc-image{max-width:360px;background:${C.layer2}}
.dshb-lc-site{display:flex;align-items:center;gap:6px;font-size:${TINY};color:${C.muted};min-width:0}
.dshb-lc-title{font-weight:650;font-size:${SMALL};line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.dshb-lc-desc{font-size:${TINY};color:${C.muted};line-height:1.45;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.dshb-skel{height:10px;border-radius:5px;background:${C.layer3};animation:dshb-blink 1.4s infinite}
.dshb-play{position:absolute;inset:0;border:none;padding:0;margin:0;cursor:pointer;background:#000;display:block;width:100%;height:100%}
.dshb-play-btn{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:inline-flex;filter:drop-shadow(0 2px 6px rgba(0,0,0,.45));transition:transform .15s}
.dshb-play:hover .dshb-play-btn{transform:translate(-50%,-50%) scale(1.08)}
.dshb-act-code{font-family:var(--dsh-code-font, ui-monospace, SFMono-Regular, Menlo, monospace);font-size:.9em;padding:1px 5px;border-radius:5px;background:${C.layer3}}
.dshb-act-detail{font-weight:600}
.dshb-live{min-width:0}
.dshb-liveline{display:inline-flex;align-items:baseline;gap:4px;max-width:100%;min-width:0;vertical-align:bottom}
.dshb-liveline-words{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshb-liveline .dshb-act-code{background:none;padding:0}
.dshb-live-time{color:${C.faint};font-variant-numeric:tabular-nums;white-space:nowrap}
.dshb-dots{display:inline-flex;gap:3px;align-items:center;flex:none;align-self:center}
.dshb-dots i{width:4px;height:4px;border-radius:50%;background:${C.faint};animation:dshb-blink 1.2s infinite}
.dshb-dots i:nth-child(2){animation-delay:.2s}
.dshb-dots i:nth-child(3){animation-delay:.4s}
.dshb-livechip{display:inline-flex;align-items:center;gap:5px;height:20px;padding:0 8px;border-radius:999px;font-size:${TINY};font-weight:600;color:${C.ok};background:${tint(C.ok, 12)};max-width:300px;min-width:0;flex:0 0 auto;white-space:nowrap}
.dshb-livechip .dshb-act-code{background:none;padding:0;font-size:1em}
.dshb-livechip .dshb-live-time{color:inherit;opacity:.75}
.dshb-avring{position:absolute;inset:-3px;border-radius:50%;pointer-events:none}
.dshb-avring-pending{inset:-4px;corner-shape:round;border:2px solid ${tint(C.label, 14)};border-top-color:${C.label};border-right-color:${C.label};animation:dshb-spin 1.2s linear infinite}
.dshb-avring-working{box-shadow:0 0 0 0 ${tint(C.ok, 50)};animation:dshb-breathe 1.8s ease-out infinite}
.dshb-traffic{display:flex;flex-direction:column;gap:1px;margin:4px 0 6px 40px;padding:1px 0 1px 6px;border-left:2px solid ${C.border1};min-width:0}
.dshb-traffic[data-level=short]{gap:4px}
.dshb-traffic[data-level=full]{gap:10px;padding:2px 0 2px 8px}
.dshb-titem{display:flex;flex-direction:column;min-width:0;border-radius:8px}
.dshb-tline{display:flex;align-items:center;gap:6px;width:100%;min-width:0;min-height:28px;padding:3px 8px;border:none;border-radius:7px;background:transparent;color:${C.muted};font:inherit;font-size:${SMALL};line-height:1.35;text-align:left;cursor:pointer;transition:background .1s}
button.dshb-tline:hover{background:${C.hover}}
.dshb-tline:focus-visible{outline:2px solid ${C.label};outline-offset:-2px}
.dshb-tname{font-weight:600;color:${C.primary};white-space:nowrap;flex:none}
.dshb-tsubject{flex:1 1 0;min-width:40px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshb-ttime{flex:none;min-width:58px;text-align:right;color:${C.faint};font-size:${TINY};font-variant-numeric:tabular-nums;white-space:nowrap}
.dshb-tbody{padding:0 8px 4px 30px;font-size:${SMALL};color:${C.muted};line-height:1.5;min-width:0}
.dshb-titem[data-level=full] .dshb-tbody{padding:2px 8px 4px 30px;display:flex;flex-direction:column;gap:6px}
.dshb-reply{font-size:${FONT};line-height:1.65;color:${C.primary};min-width:0}
.dshb-reply [data-dsh-bots-md] > div{font:inherit;color:inherit}
.dshb-reply [data-dsh-bots-md] p{margin:0 0 9px}
.dshb-reply [data-dsh-bots-md] :is(ul,ol){margin:0 0 9px}
.dshb-reply [data-dsh-bots-md] li{margin:3px 0}
.dshb-seg{display:inline-flex;padding:2px;border-radius:9px;background:${C.layer2};border:1px solid ${C.border1};flex:none}
.dshb-seg button{height:26px;padding:0 11px;border:none;border-radius:7px;background:transparent;color:${C.muted};font:inherit;font-size:${SMALL};font-weight:550;cursor:pointer;white-space:nowrap}
.dshb-seg button:hover{color:${C.primary}}
.dshb-seg button[data-active=true]{background:${C.layer1};color:${C.primary};box-shadow:0 1px 2px rgba(0,0,0,.12),0 0 0 1px ${C.border1}}
.dshb-chatwrap{display:flex;flex:1;min-height:0;min-width:0;position:relative;container-type:inline-size}
.dshb-chatmain{display:flex;flex-direction:column;flex:1;min-width:0;min-height:0;position:relative}
.dshb-chatedge{position:absolute;top:0;bottom:0;width:8px;cursor:col-resize;touch-action:none;user-select:none;outline:none}
.dshb-chatedge[data-dsh-bots-chat-edge=left]{right:calc(50% + var(--dshb-chat-width) / 2 + 4px)}
.dshb-chatedge[data-dsh-bots-chat-edge=right]{left:calc(50% + var(--dshb-chat-width) / 2 + 4px)}
.dshb-chatedge::after{content:'';position:absolute;top:0;bottom:0;left:3px;width:2px;border-radius:2px;background:${C.label};opacity:0;transition:opacity .12s}
.dshb-chatedge:is(:hover,:focus-visible,:active)::after{opacity:1}
.dshb-composer{display:flex;flex-direction:column;gap:6px;padding:6px;border-radius:14px;border:1px solid ${C.border};background:${C.layer1};min-width:0}
.dshb-quote{display:flex;align-items:center;gap:6px;min-width:0;padding:5px 8px;border-radius:9px;background:${tint(C.label, 9)};border-left:3px solid ${C.label};font-size:${TINY}}
.dshb-msg{position:relative;min-width:0}
.dshb-msg-act{display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 8px;border-radius:7px;border:1px solid ${C.border1};background:${C.base};color:${C.muted};font:inherit;font-size:${TINY};cursor:pointer;opacity:0;transition:opacity .12s;flex:none;white-space:nowrap}
.dshb-msg:hover .dshb-msg-act,.dshb-msg:focus-within .dshb-msg-act,.dshb-msg-act:focus-visible{opacity:1}
.dshb-msg-act:hover{color:${C.primary};background:${C.hover}}
.dshb-msg-actbox{position:absolute;top:0;right:0;z-index:1}
@media (hover:none){.dshb-msg-act{opacity:.65}}
.dshb-threadbar{display:inline-flex;align-items:center;gap:5px;max-width:100%;height:24px;padding:0 9px;border:none;border-radius:999px;background:${tint(C.label, 8)};color:${C.label};font:inherit;font-size:${TINY};font-weight:600;cursor:pointer;white-space:nowrap;transition:background .12s}
.dshb-threadbar:hover{background:${tint(C.label, 15)}}
.dshb-threadbar:focus-visible{outline:2px solid ${C.label};outline-offset:1px}
.dshb-qline{display:block;width:100%;min-width:0;margin:0;padding:1px 0 1px 8px;border:none;border-left:2px solid ${C.border};background:transparent;color:${C.muted};font:inherit;font-size:${TINY};line-height:1.5;text-align:left;word-break:break-word}
button.dshb-qline{cursor:pointer}
button.dshb-qline:hover{color:${C.primary};border-left-color:${C.label}}
.dshb-qline-light{color:inherit;opacity:.75;border-left-color:currentColor}
button.dshb-qline-light:hover{color:inherit;opacity:1}
.dshb-threaddiv{display:flex;align-items:center;gap:10px;margin:8px 0 2px;color:${C.faint};font-size:${TINY}}
.dshb-threaddiv-line{flex:1;height:1px;background:${C.border1}}
.dshb-resizer{position:absolute;inset:0 auto 0 0;width:9px;z-index:2;cursor:col-resize;touch-action:none;user-select:none;outline:none}
.dshb-resizer[data-dsh-bots-resize=rail]{left:auto;right:-1px}
.dshb-resizer::after{content:'';position:absolute;left:0;top:calc(50% - 12px);width:3px;height:24px;border-radius:2px;background:${C.border}}
.dshb-resizer[data-dsh-bots-resize=rail]::after{left:auto;right:0}
.dshb-resizer:is(:hover,:focus-visible,:active)::after{top:0;height:100%;background:${C.label}}
[data-dsh-bots-rail]:has(>.dshb-resizer)>.dshb-scroll{margin-right:8px}
.dshb-threadpane{position:relative;width:var(--dshb-pane-width,${paneSizes.thread.initial}px);flex:none;display:flex;flex-direction:column;min-height:0;min-width:0;background:${C.base}}
.dshb-threadpane>.dshb-resizer{border-left:1px solid ${C.border1}}
.dshb-threadhead{display:flex;align-items:center;gap:10px;padding:12px 12px 10px 16px;border-bottom:1px solid ${C.border1};min-width:0}
@container (max-width: ${paneSizes.thread.compact}px){.dshb-threadpane{position:absolute;inset:0;width:auto;z-index:6;border-left:none}}
@media (max-width: 760px){.dshb-threadpane{position:absolute;inset:0;width:auto;z-index:6;border-left:none}}
@keyframes dshb-breathe{0%{box-shadow:0 0 0 0 ${tint(C.ok, 45)}}70%{box-shadow:0 0 0 5px ${tint(C.ok, 0)}}100%{box-shadow:0 0 0 0 ${tint(C.ok, 0)}}}
@keyframes dshb-pulse{0%{box-shadow:0 0 0 0 rgba(34,197,94,.6)}70%{box-shadow:0 0 0 5px rgba(34,197,94,0)}100%{box-shadow:0 0 0 0 rgba(34,197,94,0)}}
@keyframes dshb-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
.dshb-composer[data-drop=true]{border-color:${C.label};box-shadow:0 0 0 3px ${tint(C.label, 18)}}
.dshb-attach{display:flex;flex-wrap:wrap;gap:6px;padding:2px 2px 0}
.dshb-attach-item{position:relative;width:56px;height:56px;border-radius:9px;overflow:hidden;background:${C.layer2};border:1px solid ${C.border1};flex:none}
.dshb-attach-item[data-status=error]{border-color:${C.error}}
.dshb-attach-item img{width:100%;height:100%;object-fit:cover;display:block}
.dshb-attach-item[data-status=uploading] img{opacity:.45}
.dshb-attach-spin{position:absolute;left:50%;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;border:2px solid ${tint(C.label, 25)};border-top-color:${C.label};animation:dshb-spin 1s linear infinite}
.dshb-attach-x{position:absolute;top:2px;right:2px;width:18px;height:18px;padding:0;border:none;border-radius:50%;background:rgba(0,0,0,.6);color:#fff;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.dshb-attach-bad{position:absolute;inset:auto 0 0 0;padding:1px 3px;font-size:10px;line-height:1.3;color:#fff;background:${C.error};text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dshb-fileref{display:inline-flex;align-items:center;align-self:center;gap:5px;max-width:260px;min-width:0;padding:3px 8px;border-radius:8px;border:1px solid ${C.border1};background:${C.layer2};color:${C.primary};font-size:12px;line-height:1.5}
.dshb-fileref-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshb-fileref-x{display:inline-flex;align-items:center;padding:0;border:none;background:transparent;color:${C.muted};cursor:pointer;flex:none}
.dshb-preview-layout,.dshb-preview-main{display:flex;flex:1;min-height:0;min-width:0}
.dshb-preview-main,.dshb-preview{flex-direction:column}
.dshb-preview{position:relative;display:flex;flex:0 0 var(--dshb-pane-width,44%);min-width:0;min-height:0;background:${C.base};overflow:hidden}
.dshb-preview>.dshb-resizer{border-left:1px solid ${C.border}}
.dshb-preview-head{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid ${C.border1};color:${C.muted}}
.dshb-preview-path{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:${TINY};color:${C.muted}}
.dshb-results-update{display:inline-flex;align-items:center;gap:5px;background:${tint(C.label, 8)};color:${C.label};border:none;border-radius:7px;font:inherit;font-size:${SMALL};font-weight:600;cursor:pointer;padding:4px 8px;white-space:nowrap}
.dshb-results-update:hover{background:${tint(C.label, 15)}}
.dshb-btn[data-dsh-bots-workspace] b{font-size:11px;font-variant-numeric:tabular-nums}
.dshb-results-list{flex:1;padding:10px}
.dshb-results-list>.dshb-input{width:100%;margin-bottom:8px}
.dshb-results-empty{display:flex;flex-direction:column;align-items:center;gap:12px;color:${C.muted};font-size:${SMALL};text-align:center;padding:32px 18px}
.dshb-result-row,.dshb-result-file,.dshb-result-actions{display:flex;align-items:center;gap:8px;min-width:0}
.dshb-result-row{padding:4px 6px;border-radius:9px}
.dshb-result-row:hover{background:${C.hover}}
.dshb-result-file.dshb-oaa{display:flex;flex:none;max-width:100%;width:100%;padding:10px;border:1px solid ${C.border};border-radius:10px;background:${C.base}}
.dshb-oaa .dshb-result-icon{background:${tint('#0d9488', 12)};color:#0d9488}
.dshb-oaa:hover{background:${C.layer1}}
.dshb-oa-versions{display:flex;align-items:center;gap:4px;overflow:auto;padding:7px 12px;flex:none;color:${C.muted};font-size:${SMALL};border-bottom:1px solid ${C.border1}}
.dshb-oa-versions button{color:inherit;font:inherit;font-variant-numeric:tabular-nums;border:0;background:none;white-space:nowrap;border-radius:6px;padding:4px 9px;cursor:pointer}
.dshb-oa-versions button:hover{background:${C.hover}}
.dshb-oa-versions button[aria-pressed=true]{background:${C.label};color:${C.onLabel}}
.dshb-results-list>.dshb-oaa{margin-bottom:6px}
.dshb-result-file{flex:1;text-align:left;cursor:pointer;color:${C.primary};background:none;border:none;padding:6px 2px;font:inherit}
.dshb-result-file b,.dshb-result-file .dshb-preview-path{display:block}
.dshb-result-icon{display:grid;place-items:center;width:34px;height:38px;flex:none;border-radius:8px;color:${C.label};background:${tint(C.label, 9)}}
.dshb-result-icon[data-kind="image"]{color:${C.ok};background:${tint(C.ok, 11)}}
.dshb-result-actions{justify-content:flex-end;flex-wrap:wrap;padding:10px 14px;border-top:1px solid ${C.border1}}
.dshb-result-actions>span{margin-right:auto}
.dshb-result-image{display:block;width:100%;padding:12px;border:none;background:none;cursor:zoom-in;box-sizing:border-box}
.dshb-result-image[aria-pressed=true]{cursor:zoom-out}
.dshb-preview [data-dsh-bots-preview-folder]{max-height:40%;overflow:auto}
.dshb-preview .dshb-mdf{font-size:14px;line-height:1.8;max-width:72ch;margin:0 auto;overflow-wrap:anywhere}
.dshb-preview .dshb-mdf h3{font-size:1.4em;letter-spacing:-.02em;margin:6px 0 14px}
.dshb-preview .dshb-mdf h4{font-size:1.1em;margin:20px 0 7px}
.dshb-preview .dshb-mdf p{margin:0 0 12px}
.dshb-preview-text{user-select:text;white-space:pre-wrap;overflow-wrap:anywhere;margin:0;padding:16px;font:inherit;line-height:1.65}
@container dshb-content (max-width: ${paneSizes.preview.compact}px){.dshb-preview-layout{flex-direction:column}.dshb-preview{flex-basis:44%;border-left:none;border-top:1px solid ${C.border}}}
.dshb-dfiles{display:flex;flex-wrap:wrap;gap:8px;min-width:0}
.dshb-dfile{position:relative;display:flex;align-items:center;gap:10px;width:min(360px,100%);min-width:0;padding:10px 10px 10px 14px;border-radius:12px;border:1px solid ${C.border};background:${C.base};color:${C.primary};box-sizing:border-box}
.dshb-dfile:hover{background:${C.layer1}}
.dshb-dfile-main{all:unset;position:absolute;inset:0;border-radius:12px;cursor:pointer}
.dshb-dfile-main:focus-visible{outline:2px solid ${C.label};outline-offset:1px}
.dshb-dfile[data-missing] .dshb-dfile-main{cursor:default}
.dshb-dfile-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;pointer-events:none}
.dshb-dfile-name{font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshb-dfile-sub{font-size:11.5px;color:${C.muted};overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshb-dfile-sub[data-error]{color:${C.error}}
.dshb-dfile-act{position:relative;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:none;border-radius:7px;background:transparent;color:${C.muted};cursor:pointer;flex:none}
.dshb-dfile-act:hover:not(:disabled){background:${C.hover};color:${C.primary}}
.dshb-dfile-act:disabled{opacity:.4;cursor:default}
.dshb-filepick{display:flex;flex-direction:column;gap:4px;margin:2px 2px 6px;padding:6px;border-radius:9px;border:1px solid ${C.border1};background:${C.layer2}}
.dshb-filepick-list{display:flex;flex-direction:column;max-height:200px;overflow:auto}
.dshb-filepick-row{display:flex;align-items:baseline;gap:8px;min-width:0;padding:4px 6px;border:none;border-radius:6px;background:transparent;color:${C.primary};font:inherit;font-size:12px;text-align:left;cursor:pointer;flex:none}
.dshb-filepick-row:hover:not(:disabled){background:${tint(C.label, 12)}}
.dshb-filepick-row:disabled{opacity:.5;cursor:default}
.dshb-imgs{display:flex;flex-wrap:wrap;gap:6px;min-width:0}
.dshb-img{display:block;padding:0;border:1px solid ${C.border1};border-radius:10px;overflow:hidden;background:${C.layer2};cursor:zoom-in;flex:none}
.dshb-img img{display:block;width:100%;height:100%;object-fit:cover}
.dshb-img:focus-visible{outline:2px solid ${C.label};outline-offset:1px}
.dshb-lightbox{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.82);cursor:zoom-out}
.dshb-lightbox img{max-width:92vw;max-height:86vh;object-fit:contain;border-radius:6px;box-shadow:0 10px 40px rgba(0,0,0,.5);cursor:default}
.dshb-lightbox-bar{position:absolute;left:0;right:0;bottom:18px;display:flex;justify-content:center;align-items:center;gap:12px;color:#fff;font-size:12.5px}
.dshb-lightbox-btn{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border:none;border-radius:50%;background:rgba(255,255,255,.14);color:#fff;cursor:pointer}
.dshb-lightbox-btn:hover{background:rgba(255,255,255,.26)}
@keyframes dshb-blink{0%,100%{opacity:.25}50%{opacity:1}}
@keyframes dshb-spin{to{transform:rotate(360deg)}}
`;
    const Style = () => h('style', { 'data-dsh-bots-style': true }, CSS);
    const portal = (node) => (ReactDOM && typeof ReactDOM.createPortal === 'function' && typeof document !== 'undefined' && document.body ? ReactDOM.createPortal(node, document.body) : node);

    // --- primitives ------------------------------------------------------------------------

    function Btn({ kind = 'default', size, icon, onClick, disabled, title, children, type = 'button', style, ...rest }) {
      const cls = ['dshb-btn', kind !== 'default' ? `dshb-btn-${kind}` : '', size === 'sm' ? 'dshb-btn-sm' : '', !children && icon ? 'dshb-btn-icon' : ''].filter(Boolean).join(' ');
      return h('button', { type, className: cls, onClick, disabled, title, 'aria-label': title, style, ...rest }, icon ?? null, children ?? null);
    }
    function Switch({ on, onChange, disabled, title, ...rest }) {
      return h('button', {
        ...rest,
        type: 'button',
        role: 'switch',
        'aria-checked': Boolean(on),
        'aria-label': title,
        title,
        className: 'dshb-switch',
        'data-on': Boolean(on),
        disabled,
        onClick: (e) => {
          e?.stopPropagation?.();
          onChange?.(!on);
        },
      });
    }
    function Field({ label, hint, error, children, right, style }) {
      return h(
        'label',
        { style: { display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, ...style } },
        label || right
          ? h(
              'span',
              { style: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 } },
              h('span', { style: { fontSize: SMALL, fontWeight: 600, color: C.primary } }, label),
              right ?? null,
            )
          : null,
        children,
        error ? h('span', { style: { fontSize: TINY, color: C.error } }, error) : hint ? h('span', { style: { fontSize: TINY, color: C.faint, lineHeight: 1.5 } }, hint) : null,
      );
    }
    const Input = (props) => h('input', { className: `dshb-input${props.mono ? ' dshb-mono' : ''}`, ...props, mono: undefined });
    const TextArea = (props) => h('textarea', { className: `dshb-input${props.mono ? ' dshb-mono' : ''}`, ...props, mono: undefined });
    const Section = ({ title, hint, right, children }) =>
      h(
        'section',
        { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 } },
          h(
            'div',
            { style: { minWidth: 0 } },
            h('div', { style: { fontSize: SMALL, fontWeight: 700, letterSpacing: '.02em', textTransform: 'uppercase', color: C.muted } }, title),
            hint ? h('div', { style: { fontSize: TINY, color: C.faint, marginTop: 3, lineHeight: 1.5 } }, hint) : null,
          ),
          right ?? null,
        ),
        children,
      );
    const Empty = ({ icon, title, body, action }) =>
      h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '36px 20px', textAlign: 'center', color: C.muted } },
        icon ? h('div', { style: { fontSize: 30, lineHeight: 1, opacity: 0.85 } }, icon) : null,
        title ? h('div', { style: { fontWeight: 600, color: C.primary } }, title) : null,
        body ? h('div', { style: { fontSize: SMALL, maxWidth: 380, lineHeight: 1.6 } }, body) : null,
        action ?? null,
      );
    const Badge = ({ children, color = C.label, title, ...rest }) =>
      h(
        'span',
        { title, ...rest, style: { display: 'inline-flex', alignItems: 'center', gap: 4, height: 20, padding: '0 7px', borderRadius: 999, fontSize: TINY, fontWeight: 600, color, background: tint(color, 13), whiteSpace: 'nowrap', flex: 'none' } },
        children,
      );

    /** A circle: initials on a colour, or the uploaded / generated picture. */
    /**
     * A circle: initials on a colour, or the uploaded / generated picture. `pending`: a new picture is
     * being drawn (a turning arc); `working`: it works right now (a soft pulse).
     */
    function Avatar({ avatar, name, size = 32, status, title, ring, pending, working }) {
      const a = avatar && typeof avatar === 'object' ? avatar : { kind: 'initials', color: COLORS[0] };
      const color = str(a.color) || COLORS[0];
      const letters = avatarLetters(a, name);
      const wide = [...letters].length > 1 && !/[\u3000-\u9fff]/.test(letters);
      const face =
        a.kind === 'image' && a.url
          ? h('img', { src: a.url, alt: '', draggable: false, style: { width: '100%', height: '100%', objectFit: 'cover', display: 'block', borderRadius: '50%' } })
          : h(
              'span',
              {
                'data-dsh-bots-initials': letters,
                style: {
                  color: '#fff',
                  fontSize: Math.max(7, Math.round(size * (wide ? 0.38 : 0.42))),
                  fontWeight: 680,
                  lineHeight: 1,
                  letterSpacing: size >= 28 ? '0.02em' : 0,
                  textShadow: size >= 28 ? '0 1px 1px rgba(0,0,0,.18)' : 'none',
                  fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", "PingFang SC", "Helvetica Neue", sans-serif',
                  fontFeatureSettings: '"tnum" 0',
                  WebkitFontSmoothing: 'antialiased',
                  whiteSpace: 'nowrap',
                },
              },
              letters,
            );
      const dot = Math.max(7, Math.round(size * 0.28));
      return h(
        'span',
        {
          title,
          'data-dsh-bots-avatar': true,
          style: {
            position: 'relative',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flex: 'none',
            width: size,
            height: size,
            borderRadius: '50%',
            background: `linear-gradient(150deg, color-mix(in srgb, ${color} 82%, #fff) 0%, ${color} 48%, color-mix(in srgb, ${color} 80%, #000) 100%)`,
            boxShadow: ring ? `0 0 0 2px ${C.base}, 0 0 0 4px ${tint(color, 55)}` : 'inset 0 0 0 1px rgba(255,255,255,.10)',
            userSelect: 'none',
          },
        },
        face,
        pending ? h('span', { className: 'dshb-avring dshb-avring-pending', 'data-dsh-bots-avatar-pending': true, title: undefined }) : working ? h('span', { className: 'dshb-avring dshb-avring-working' }) : null,
        status ? h(StatusDot, { status, size: dot, style: { position: 'absolute', right: -1, bottom: -1, boxShadow: `0 0 0 2px ${C.base}` } }) : null,
      );
    }
    function StatusDot({ status, size = 8, style, title }) {
      const running = status === 'running';
      const offline = status === 'offline';
      return h('span', {
        title,
        'data-dsh-bots-status': status,
        style: {
          display: 'inline-block',
          flex: 'none',
          width: size,
          height: size,
          borderRadius: '50%',
          background: running ? '#22c55e' : offline ? C.base : '#9aa0a6',
          border: offline ? `1.5px solid ${C.faint}` : 'none',
          animation: running ? 'dshb-pulse 1.6s ease-out infinite' : undefined,
          ...style,
          ...(running && style?.boxShadow ? { boxShadow: undefined } : {}),
        },
      });
    }

    /** A small popover menu anchored at its parent's corner. */
    function Menu({ items, onClose, align = 'right' }) {
      const ref = useRef(null);
      useEffect(() => {
        if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return undefined;
        const away = (e) => {
          if (ref.current && !ref.current.contains(e.target)) onClose();
        };
        const key = (e) => {
          if (e.key === 'Escape') onClose();
        };
        document.addEventListener('mousedown', away, true);
        document.addEventListener('keydown', key, true);
        return () => {
          document.removeEventListener('mousedown', away, true);
          document.removeEventListener('keydown', key, true);
        };
      }, []);
      return h(
        'div',
        {
          ref,
          role: 'menu',
          className: 'dshb-fade',
          style: { position: 'absolute', top: 'calc(100% + 6px)', [align]: 0, zIndex: 20, minWidth: 180, padding: 4, borderRadius: 10, background: C.layer3, border: `1px solid ${C.border}`, boxShadow: '0 10px 30px rgba(0,0,0,.28)' },
        },
        items.map((it) =>
          h(
            'button',
            {
              key: it.id,
              type: 'button',
              role: 'menuitem',
              className: 'dshb-menu-item',
              disabled: it.disabled,
              style: { color: it.danger ? C.error : undefined, opacity: it.disabled ? 0.5 : 1 },
              onClick: () => {
                onClose();
                it.run();
              },
            },
            it.icon ?? null,
            it.label,
          ),
        ),
      );
    }

    /** A centred dialog over a dimmed page; Escape and a click outside close it. */
    function Modal({ title, onClose, children, footer, width = 520, closeLabel = 'Close' }) {
      useEffect(() => {
        if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return undefined;
        const key = (e) => {
          if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', key, true);
        return () => document.removeEventListener('keydown', key, true);
      }, []);
      return portal(
        h(
          'div',
          {
            className: 'dshb',
            role: 'dialog',
            'aria-modal': true,
            'aria-label': title,
            onMouseDown: (e) => {
              if (e.target === e.currentTarget) onClose();
            },
            style: { position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: 'rgba(0,0,0,.45)', backdropFilter: 'blur(2px)' },
          },
          h(Style),
          h(
            'div',
            {
              className: 'dshb-fade',
              style: { width, maxWidth: '100%', maxHeight: 'calc(100vh - 40px)', display: 'flex', flexDirection: 'column', borderRadius: 16, background: C.layer1, border: `1px solid ${C.border}`, boxShadow: '0 24px 64px rgba(0,0,0,.35)', overflow: 'hidden' },
            },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', borderBottom: `1px solid ${C.border1}` } },
              h('div', { style: { fontWeight: 700, fontSize: 15 } }, title),
              h(Btn, { kind: 'ghost', size: 'sm', icon: Icon.close(), title: closeLabel, onClick: onClose }),
            ),
            h('div', { className: 'dshb-scroll', style: { padding: 18, display: 'flex', flexDirection: 'column', gap: 16 } }, children),
            footer ? h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '12px 18px', borderTop: `1px solid ${C.border1}`, background: C.base } }, footer) : null,
          ),
        ),
      );
    }
    function Confirm({ t, title, body, confirmLabel, onConfirm, onClose }) {
      const [busy, setBusy] = useState(false);
      return h(
        Modal,
        {
          title,
          closeLabel: t('close'),
          width: 420,
          onClose,
          footer: [
            h(Btn, { key: 'c', onClick: onClose }, t('cancel')),
            h(
              Btn,
              {
                key: 'd',
                kind: 'primary',
                className: 'dshb-btn dshb-btn-primary dshb-btn-danger',
                disabled: busy,
                onClick: () => {
                  setBusy(true);
                  Promise.resolve()
                    .then(onConfirm)
                    .finally(() => {
                      setBusy(false);
                      onClose();
                    });
                },
              },
              confirmLabel,
            ),
          ],
        },
        h('div', { style: { fontSize: FONT, color: C.muted, lineHeight: 1.6 } }, body),
      );
    }
    /** A pill at the bottom of the panel; `toast = {text, kind}`. */
    function Toast({ toast }) {
      if (!toast) return null;
      const color = toast.kind === 'error' ? C.error : C.ok;
      return h(
        'div',
        {
          role: 'status',
          className: 'dshb-fade',
          'data-dsh-bots-toast': toast.kind ?? 'ok',
          style: { position: 'absolute', left: '50%', bottom: 18, transform: 'translateX(-50%)', zIndex: 30, display: 'flex', alignItems: 'center', gap: 8, maxWidth: '80%', padding: '8px 14px', borderRadius: 999, background: C.layer3, border: `1px solid ${C.border}`, boxShadow: '0 8px 24px rgba(0,0,0,.25)', fontSize: SMALL },
        },
        h('span', { style: { width: 7, height: 7, borderRadius: '50%', background: color, flex: 'none' } }),
        h('span', null, toast.text),
      );
    }
    function useToast() {
      const [toast, setToast] = useState(null);
      const timer = useRef(null);
      useEffect(
        () => () => {
          if (timer.current) clearTimeout(timer.current);
        },
        [],
      );
      const show = (text, kind = 'ok') => {
        setToast({ text, kind });
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setToast(null), kind === 'error' ? 5000 : 2600);
      };
      return [toast, show];
    }
    /** Run fn on an interval while mounted and visible; fn also runs at once. */
    function usePoll(fn, ms, deps) {
      const ref = useRef(fn);
      ref.current = fn;
      useEffect(() => {
        let id = null;
        try {
          void ref.current();
          id = setInterval(() => {
            if (visible()) void ref.current();
          }, ms);
          id?.unref?.();
        } catch {
          id = null;
        }
        return () => {
          if (id) clearInterval(id);
        };
      }, deps);
    }

    // --- the panel: left rail ----------------------------------------------------------

    /**
     * Bots grouped by `team` (team order = first appearance; its lead first), with the dispatcher on its own on top:
     * it belongs to no team, it hands out the work of all of them. Null when no bot has a team.
     */
    function groupByTeam(t, lang, bots) {
      const own = (teamsHereOf() ?? []).filter((x) => x.custom);
      if (!bots.some((b) => b.team) && !own.length) return null;
      const groups = [];
      for (const b of bots) {
        const id = b.role === 'primary' ? 'desk' : b.team || '';
        let g = groups.find((x) => x.id === id);
        if (!g) groups.push((g = { id, bots: [] }));
        g.bots.push(b);
      }
      // A team of your own with no bots yet shows too, so it can be found and filled (Bots 0.17).
      for (const x of own) if (!groups.some((g) => g.id === x.id)) groups.push({ id: x.id, bots: [] });
      const label = (id) => {
        if (id === 'desk') return t('dispatcher');
        if (!id) return t('otherBots');
        return teamNameOf(id, lang);
      };
      const rank = (g) => (g.id === 'desk' ? 0 : g.id === '' ? 2 : 1);
      // A team's lead comes first in it (Bots 0.16); the others keep their order.
      const leadFirst = (list) => [...list.filter((b) => b.lead), ...list.filter((b) => !b.lead)];
      return groups.sort((a, b) => rank(a) - rank(b)).map((g) => ({ ...g, bots: leadFirst(g.bots), label: label(g.id), ...(g.id && g.id !== 'desk' ? { team: true, color: str(teamOf(g.id)?.color) } : {}) }));
    }

    /** The tag of a team's lead (Bots 0.15): the dispatcher hands the team's work to it. */
    const LeadTag = ({ t, attr }) =>
      h('span', { 'data-dsh-bots-lead-tag': attr ?? true, title: t('teamLeadHint'), style: { flex: 'none', fontSize: 10.5, fontWeight: 600, lineHeight: '16px', padding: '0 5px', borderRadius: 4, background: C.layer2, color: C.muted } }, t('teamLead'));
    /** A red count of what needs you (tasks, or a bot's questions). */
    const NeedsBadge = ({ n, label, attr }) =>
      h('span', { [attr]: n, 'aria-label': label, title: label, style: { minWidth: 20, height: 20, padding: '0 6px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: C.error, color: '#fff', fontSize: TINY, fontWeight: 700, fontVariantNumeric: 'tabular-nums', flex: 'none' } }, n > 99 ? '99+' : String(n));
    function ResizablePane({ kind, t, children, style, ...props }) {
      const { min, compact, initial, label } = paneSizes[kind];
      const key = `dsh-bots:width:${kind}`;
      const [preferred, setPreferred] = useState(() => {
        try {
          const px = Number(globalThis.localStorage?.getItem(key));
          return Number.isFinite(px) && px > 0 ? px : null;
        } catch {
          return null;
        }
      });
      const [pane, setPane] = useState(null);
      const [available, setAvailable] = useState(0);
      useEffect(() => {
        const parent = pane?.parentElement;
        if (!parent || typeof ResizeObserver !== 'function') return;
        const observer = new ResizeObserver(([entry]) => setAvailable(entry.contentRect.width));
        observer.observe(parent);
        return () => observer.disconnect();
      }, [pane]);
      // Measure each split's own row: a file can be open beside a chat that also has a thread.
      const wide = available > compact;
      const max = Math.floor(available) - 360; // leave room for the conversation and its composer
      const clamp = (px) => Math.max(min, Math.min(max, Math.round(px)));
      const [dragWidth, setDragWidth] = useState(null);
      const drag = useRef(null);
      const width = clamp(dragWidth ?? preferred ?? initial ?? available * 0.44);
      const direction = kind === 'rail' ? 1 : -1;
      const movedWidth = (x) => clamp(drag.current.width + direction * (x - drag.current.x));
      const remember = (px) => {
        setPreferred(px);
        try {
          globalThis.localStorage?.setItem(key, String(px));
        } catch {
          // The width still applies for this mount.
        }
      };
      const stop = () => {
        drag.current = null;
        setDragWidth(null);
      };
      useEffect(() => {
        // Removing the divider mid-drag can release capture after it has already unmounted.
        if (!wide && drag.current) stop();
      }, [wide]);
      return h('aside', { ...props, id: `dshb-${kind}-pane`, ref: setPane, style: { ...style, '--dshb-pane-width': wide ? `${width}px` : undefined } }, children,
        wide ? h('div', {
          className: 'dshb-resizer', role: 'separator', tabIndex: 0, 'data-dsh-bots-resize': kind,
          'aria-label': t(label), title: t(label), 'aria-orientation': 'vertical', 'aria-controls': `dshb-${kind}-pane`,
          'aria-valuemin': min, 'aria-valuemax': max, 'aria-valuenow': width, 'aria-valuetext': `${width} px`,
          onKeyDown: (e) => {
            let px;
            if (e.key === 'Home') px = min;
            else if (e.key === 'End') px = max;
            else if (e.key === 'ArrowLeft') px = width - direction * 16;
            else if (e.key === 'ArrowRight') px = width + direction * 16;
            else return;
            e.preventDefault();
            e.stopPropagation();
            remember(clamp(px));
          },
          onPointerDown: (e) => {
            if (e.button !== 0 || !e.isPrimary) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { id: e.pointerId, x: e.clientX, width };
          },
          onPointerMove: (e) => {
            if (drag.current?.id === e.pointerId) setDragWidth(movedWidth(e.clientX));
          },
          onPointerUp: (e) => {
            if (drag.current?.id !== e.pointerId) return;
            const px = movedWidth(e.clientX);
            if (px !== drag.current.width) remember(px);
            stop();
          },
          onLostPointerCapture: stop,
        }) : null);
    }

    /**
     * The chat's centred column (#44), as Harness's own conversation has it: drag either edge and both move,
     * so it widens by twice the drag; a double click goes back to the default. The width is remembered in
     * this browser, as the panes' are, and reaches the messages, the working row and the composer through
     * `--dshb-chat-width`; a narrower chat clamps it for now. A chat with no room to change it has no edges,
     * and the column takes what room there is, as before.
     */
    function ChatColumn({ t, scroller, children }) {
      const { min, initial, gutter, step, label } = chatColumn;
      const key = 'dsh-bots:width:chat';
      const [preferred, setPreferred] = useState(() => {
        try {
          const px = Number(globalThis.localStorage?.getItem(key));
          return Number.isFinite(px) && px > 0 ? px : null;
        } catch {
          return null;
        }
      });
      const [box, setBox] = useState(null);
      const [available, setAvailable] = useState(0);
      useEffect(() => {
        if (!box || typeof ResizeObserver !== 'function') return;
        const observer = new ResizeObserver(([entry]) => setAvailable(entry.contentRect.width));
        observer.observe(box);
        return () => observer.disconnect();
      }, [box]);
      // At its widest the column fills the chat but for its padding, where the edges sit.
      const max = Math.floor(available) - 2 * gutter;
      const wide = max > min;
      const clamp = (px) => Math.max(min, Math.min(max, Math.round(px)));
      const [dragWidth, setDragWidth] = useState(null);
      const drag = useRef(null);
      const width = clamp(dragWidth ?? preferred ?? initial);
      const movedWidth = (x) => clamp(drag.current.width + 2 * drag.current.side * (x - drag.current.x));
      const remember = (px) => {
        setPreferred(px);
        try {
          globalThis.localStorage?.setItem(key, String(px));
        } catch {
          // The width still applies for this mount.
        }
      };
      const stop = () => {
        drag.current = null;
        setDragWidth(null);
      };
      useEffect(() => {
        if (!wide && drag.current) stop();
      }, [wide]);
      // The edges lie over the chat's padding: a wheel there still scrolls the chat.
      const onWheel = (e) => {
        const el = scroller?.current;
        if (!el || e.ctrlKey) return;
        el.scrollTop += e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * el.clientHeight : e.deltaY;
      };
      // One edge is the separator a keyboard reaches; the other is for the pointer only.
      const edge = (side) => h('div', {
        key: side > 0 ? 'right' : 'left',
        className: 'dshb-chatedge', 'data-dsh-bots-chat-edge': side > 0 ? 'right' : 'left', title: t('resizeChatHint'),
        ...(side > 0
          ? {
              role: 'separator', tabIndex: 0, 'aria-label': t(label), 'aria-orientation': 'vertical', 'aria-controls': 'dshb-chat-column',
              'aria-valuemin': min, 'aria-valuemax': max, 'aria-valuenow': width, 'aria-valuetext': `${width} px`,
              onKeyDown: (e) => {
                let px;
                if (e.key === 'Home') px = min;
                else if (e.key === 'End') px = max;
                else if (e.key === 'ArrowLeft') px = width - step;
                else if (e.key === 'ArrowRight') px = width + step;
                else return;
                e.preventDefault();
                e.stopPropagation();
                remember(clamp(px));
              },
            }
          : { 'aria-hidden': 'true' }),
        onPointerDown: (e) => {
          if (e.button !== 0 || !e.isPrimary) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, x: e.clientX, width, side };
        },
        onPointerMove: (e) => {
          if (drag.current?.id === e.pointerId) setDragWidth(movedWidth(e.clientX));
        },
        onPointerUp: (e) => {
          if (drag.current?.id !== e.pointerId) return;
          const px = movedWidth(e.clientX);
          if (px !== drag.current.width) remember(px);
          stop();
        },
        onLostPointerCapture: stop,
        onDoubleClick: () => {
          stop();
          setPreferred(null);
          try {
            globalThis.localStorage?.removeItem(key);
          } catch {
            // The default still applies for this mount.
          }
        },
        onWheel,
      });
      // The edges come first: the composer, painted after them, stays above their lower end.
      return h('div', { className: 'dshb-chatmain', id: 'dshb-chat-column', ref: setBox, style: wide ? { '--dshb-chat-width': `${width}px` } : undefined },
        wide ? [edge(-1), edge(1)] : null,
        children);
    }

    /** The team groups folded in the rail, remembered in this browser only (a convenience: it may be gone). */
    const FOLDED_KEY = 'dsh-bots:rail-folded';
    function readFolded() {
      try {
        const v = JSON.parse(globalThis.localStorage?.getItem(FOLDED_KEY) ?? '[]');
        return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
      } catch {
        return [];
      }
    }
    function writeFolded(ids) {
      try {
        globalThis.localStorage?.setItem(FOLDED_KEY, JSON.stringify(ids));
      } catch {
        // Not kept: it is folded until the panel reloads.
      }
    }
    /**
     * One of the rail's views (requests, tasks, activity, …) as a one-line tile: its name, and on the
     * right what needs you (red) or what is under way (a plain count). The longer words are its tooltip.
     */
    const NavTile = ({ icon, label, hint, active, attr, onClick, badge = 0, badgeLabel, badgeAttr, count = 0 }) =>
      h(
        'button',
        { type: 'button', className: 'dshb-row dshb-navtile', 'data-active': active, [attr]: true, title: hint ? `${label} · ${hint}` : label, 'aria-label': hint ? `${label} · ${hint}` : label, onClick },
        h('span', { style: { color: C.label, display: 'inline-flex', flex: 'none' } }, icon),
        h('span', { style: { flex: 1, minWidth: 0, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, label),
        badge > 0 ? h(NeedsBadge, { n: badge, label: badgeLabel, attr: badgeAttr }) : count > 0 ? h('span', { 'data-dsh-bots-nav-count': count, style: { flex: 'none', fontSize: TINY, color: C.muted, fontVariantNumeric: 'tabular-nums' } }, count > 99 ? '99+' : String(count)) : null,
      );
    function Rail({ t, bots, primaryId, selected, onSelect, onNew, onNewTeam, onEditTeam, onTeams, view, onActivity, messageCount, onUsage, onMemory, onApps, appCount = 0, onSettings, teamNotes, onTasks, attention = 0, openTasks = 0, onNeeds, needCounts = {} }) {
      const needsWaiting = Number(needCounts?.waiting) || 0;
      const needsWorking = Number(needCounts?.working) || 0;
      const lang = langOf(t);
      const [q, setQ] = useState('');
      const [menu, setMenu] = useState(false);
      const needle = q.trim().toLowerCase();
      const shown = bots
        .filter((b) => !needle || [b.name, b.handle, b.bio].some((s) => str(s).toLowerCase().includes(needle)))
        .sort((a, b) => (a.id === primaryId ? -1 : b.id === primaryId ? 1 : 0));
      const groups = needle ? null : groupByTeam(t, lang, shown);
      // Team groups folded to one line, so many teams fit (the dispatcher's own group always shows).
      const [folded, setFolded] = useState(readFolded);
      const fold = (id) =>
        setFolded((cur) => {
          const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
          writeFolded(next);
          return next;
        });
      /** What a bot does now: its own conversation, else the freshest of its tasks. */
      const liveOf = (b) => {
        const live = liveBot(b);
        const work = live.activity ? live.activity : botTaskActivity(b.id);
        return { live, work, status: live.status === 'running' || work ? 'running' : (live.status ?? 'offline') };
      };
      const row = (b) => {
        // The line under its name says what it does.
        const { live, work, status } = liveOf(b);
        return h(
          'button',
          { key: b.id, type: 'button', className: 'dshb-row', 'data-active': view === 'bot' && b.id === selected, 'data-dsh-bots-row': b.id, onClick: () => onSelect(b.id) },
          h(Avatar, { avatar: b.avatar, name: b.name || b.handle, size: 36, status, pending: live.avatarPending, title: live.avatarPending ? t('avatarDrawing') : t(`status_${status}`) }),
          h(
            'span',
            { style: { display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 } },
            h(
              'span',
              { style: { display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 } },
              h('span', { style: { fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, b.name || b.handle),
              b.id === primaryId ? h('span', { title: t('dispatcher'), style: { color: '#f5b301', display: 'inline-flex' } }, Icon.crown(12)) : null,
              b.lead && b.id !== primaryId ? h(LeadTag, { t, attr: b.id }) : null,
              h('span', { style: { color: C.faint, fontSize: TINY, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, `@${b.handle}`),
            ),
            work
              ? h(
                  'span',
                  { 'data-dsh-bots-row-live': work.ticket ? 'task' : 'home', title: work.ticket ? str(work.title) : undefined, style: { fontSize: TINY, color: C.muted, marginTop: 1, display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, whiteSpace: 'nowrap' } },
                  work.ticket ? h('span', { style: { color: C.faint, display: 'inline-flex', flex: 'none' } }, Icon.tasks(11)) : null,
                  h(LiveLine, { t, a: work, attr: b.id }),
                )
              : h('span', { style: { fontSize: TINY, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 1 } }, b.bio || t('noBio')),
          ),
          // Questions its own conversation waits to have answered (a task's show on Tasks).
          Number(b.asking) > 0 ? h(NeedsBadge, { n: Number(b.asking), label: t('askingBadge', { n: Number(b.asking) }), attr: 'data-dsh-bots-row-asking' }) : null,
        );
      };
      return h(
        ResizablePane,
        { kind: 'rail', t, 'data-dsh-bots-rail': true, style: { position: 'relative', width: `var(--dshb-pane-width, ${paneSizes.rail.initial}px)`, flex: 'none', display: 'flex', flexDirection: 'column', borderRight: `1px solid ${C.border1}`, background: C.base, minHeight: 0 } },
        h(
          'div',
          // With Harness's sidebar collapsed (or a drawer), the window's traffic lights and the sidebar's
          // reopen / New Session controls sit over the panel's top-left corner, and the frame publishes
          // --dsh-frame-leading-clearance (160px on macOS) while they do. The rail is too narrow to make room
          // beside them, so its head moves down below their 11–39px band; 0 when nothing is there.
          { 'data-dsh-bots-rail-head': true, style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '14px 14px 10px', paddingTop: 'calc(14px + min(var(--dsh-frame-leading-clearance, 0px), 32px))' } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 } }, h(BotsGlyph, { size: 18, active: true }), t('title')),
          h(
            'div',
            { style: { position: 'relative', display: 'flex', alignItems: 'center', gap: 4 } },
            onSettings ? h(Btn, { kind: 'ghost', size: 'sm', icon: Icon.gear(14), title: t('settings'), onClick: onSettings, 'data-dsh-bots-settings': true }) : null,
            h(Btn, { kind: 'primary', size: 'sm', icon: Icon.plus(13), onClick: () => setMenu((v) => !v), 'data-dsh-bots-new': true }, t('newBot'), Icon.chevron(11)),
            menu
              ? h(Menu, {
                  onClose: () => setMenu(false),
                  items: [
                    { id: 'blank', label: t('blankBot'), icon: Icon.plus(13), run: onNew },
                    { id: 'team', label: t('fromTeam'), icon: Icon.team(13), run: onTeams },
                    // A team of your own (Bots 0.17).
                    ...(onNewTeam ? [{ id: 'newteam', label: t('newTeam'), icon: Icon.layers(13), run: onNewTeam }] : []),
                  ],
                })
              : null,
          ),
        ),
        h(
          'div',
          { style: { position: 'relative', padding: '0 14px 8px' } },
          h('span', { style: { position: 'absolute', left: 24, top: 9, color: C.faint, pointerEvents: 'none' } }, Icon.search(13)),
          h(Input, { value: q, placeholder: t('search'), onChange: (e) => setQ(e.target.value), style: { paddingLeft: 30, height: 30, fontSize: SMALL } }),
        ),
        h(
          'div',
          { className: 'dshb-scroll', style: { flex: 1, padding: '2px 8px 8px', display: 'flex', flexDirection: 'column', gap: 2 } },
          shown.length === 0
            ? h('div', { style: { padding: '18px 10px', fontSize: SMALL, color: C.faint, textAlign: 'center' } }, bots.length ? t('noMatch') : t('noBotsShort'))
            : groups
              ? groups.map((g) => {
                  const id = g.id || 'other';
                  const foldable = g.id !== 'desk';
                  const isFolded = foldable && folded.includes(id);
                  // Folded, the bot you have open stays in sight.
                  const rows = isFolded ? g.bots.filter((b) => view === 'bot' && b.id === selected) : g.bots;
                  // Questions of the bots folded out of sight show on the header.
                  const asking = g.bots.filter((b) => !rows.includes(b)).reduce((n, b) => n + (Number(b.asking) || 0), 0);
                  const busy = isFolded ? g.bots.filter((b) => liveOf(b).status === 'running').length : 0;
                  const label = [
                    foldable ? h('span', { key: 'c', style: { display: 'inline-flex', flex: 'none', transform: isFolded ? 'rotate(-90deg)' : 'none', transition: 'transform .12s' } }, Icon.chevron(11)) : null,
                    // A team's own colour (Bots 0.17).
                    g.color ? h('span', { key: 'd', 'data-dsh-bots-group-color': g.color, style: { width: 7, height: 7, borderRadius: '50%', background: g.color, flex: 'none' } }) : null,
                    h('span', { key: 'l', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 } }, g.label),
                    h('span', { key: 'n', style: { fontWeight: 500, flex: 'none' } }, g.bots.length),
                    h('span', { key: 's', style: { flex: 1 } }),
                    // Folded: the faces of the team, who is at work, and what waits for your answer.
                    isFolded
                      ? h(
                          'span',
                          { key: 'f', 'data-dsh-bots-group-faces': g.bots.length, style: { display: 'inline-flex', alignItems: 'center', flex: 'none' } },
                          g.bots.slice(0, 5).map((b, i) => h('span', { key: b.id, style: { marginLeft: i ? -5 : 0, display: 'inline-flex', borderRadius: '50%', boxShadow: `0 0 0 1.5px ${C.base}` } }, h(Avatar, { avatar: b.avatar, name: b.name || b.handle, size: 18, title: b.name || `@${b.handle}` }))),
                          g.bots.length > 5 ? h('span', { style: { marginLeft: 4, fontWeight: 500 } }, `+${g.bots.length - 5}`) : null,
                        )
                      : null,
                    busy > 0 ? h('span', { key: 'b', 'data-dsh-bots-group-busy': busy, title: t('groupBusy', { n: busy }), style: { display: 'inline-flex', alignItems: 'center', gap: 3, flex: 'none', fontWeight: 500, color: C.muted } }, h(StatusDot, { status: 'running', size: 6 }), busy) : null,
                    asking > 0 ? h(NeedsBadge, { key: 'a', n: asking, label: t('askingBadge', { n: asking }), attr: 'data-dsh-bots-group-asking' }) : null,
                  ];
                  const headStyle = { display: 'flex', alignItems: 'center', gap: 6, width: '100%', padding: '8px 10px 3px', fontSize: TINY, fontWeight: 700, color: C.faint, letterSpacing: '.02em', minHeight: 26 };
                  return h(
                    'div',
                    { key: g.id || '-', 'data-dsh-bots-group': id, 'data-folded': isFolded || undefined, style: { display: 'flex', flexDirection: 'column', gap: 2 } },
                    foldable
                      ? h(
                          'div',
                          { className: 'dshb-grouprow', style: { display: 'flex', alignItems: 'center', minWidth: 0 } },
                          h('button', { type: 'button', className: 'dshb-grouphead', 'data-dsh-bots-group-toggle': id, 'aria-expanded': !isFolded, title: isFolded ? t('groupUnfold') : t('groupFold'), onClick: () => fold(id), style: { ...headStyle, flex: 1, minWidth: 0, border: 'none', background: 'transparent', font: 'inherit', textAlign: 'left', cursor: 'pointer', borderRadius: 8 } }, label),
                          // A team's name, description and colour are yours to change (Bots 0.17).
                          g.team && onEditTeam ? h('button', { type: 'button', className: 'dshb-groupedit', 'data-dsh-bots-team-edit': g.id, title: t('editTeam'), 'aria-label': t('editTeam'), onClick: () => onEditTeam(g.id) }, Icon.edit(12)) : null,
                        )
                      : h('div', { style: headStyle }, label),
                    rows.map(row),
                  );
                })
              : shown.map(row),
        ),
        h(
          'div',
          // The views, two to a line: the list of bots above keeps the room (Bots 0.16.1).
          { 'data-dsh-bots-nav': true, style: { padding: 8, borderTop: `1px solid ${C.border1}`, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 } },
          // What you asked for (Bots 0.11), above the tasks that do it.
          onNeeds
            ? h(NavTile, {
                icon: Icon.target(15),
                label: t('needs'),
                hint: needsWaiting > 0 ? t('needsWaitingHint', { n: needsWaiting }) : needsWorking > 0 ? t('needsWorkingHint', { n: needsWorking }) : t('needsHint'),
                active: view === 'needs',
                attr: 'data-dsh-bots-needs-entry',
                onClick: onNeeds,
                badge: needsWaiting,
                badgeLabel: t('needsWaitingHint', { n: needsWaiting }),
                badgeAttr: 'data-dsh-bots-needs-badge',
                count: needsWorking,
              })
            : null,
          onTasks
            ? h(NavTile, {
                icon: Icon.tasks(15),
                label: t('tasks'),
                hint: attention > 0 ? t('tasksNeedYou', { n: attention }) : openTasks > 0 ? t('tasksInProgress', { n: openTasks }) : t('tasksHint'),
                active: view === 'tasks',
                attr: 'data-dsh-bots-tasks-entry',
                onClick: onTasks,
                badge: attention,
                badgeLabel: t('tasksNeedYou', { n: attention }),
                badgeAttr: 'data-dsh-bots-tasks-badge',
                count: openTasks,
              })
            : null,
          h(NavTile, { icon: Icon.activity(15), label: t('activity'), hint: t('activityHint', { n: messageCount ?? 0 }), active: view === 'activity', attr: 'data-dsh-bots-activity', onClick: onActivity }),
          onUsage ? h(NavTile, { icon: Icon.chart(15), label: t('usage'), hint: t('usageHint', { tokens: fmtNum(bots.reduce((n, b) => n + (Number(b.usageToday) || 0), 0)) }), active: view === 'usage', attr: 'data-dsh-bots-usage-entry', onClick: onUsage }) : null,
          onMemory ? h(NavTile, { icon: Icon.brain(15), label: t('navMemory'), hint: `${t('teamMemoryTitle')} · ${t('teamMemoryHint', { n: teamNotes ?? 0 })}`, active: view === 'memory', attr: 'data-dsh-bots-memory-entry', onClick: onMemory }) : null,
          // The team's apps (Bots 0.23): added once, connected per bot.
          onApps ? h(NavTile, { icon: Icon.puzzle(15), label: t('navApps'), hint: appCount ? t('navAppsHint', { n: appCount }) : t('navAppsNone'), active: view === 'apps', attr: 'data-dsh-bots-apps-entry', onClick: onApps }) : null,
          h(NavTile, { icon: Icon.team(15), label: t('navTemplates'), hint: `${t('teamTemplates')} · ${t('teamTemplatesHint')}`, active: view === 'teams', attr: 'data-dsh-bots-teams-entry', onClick: onTeams }),
        ),
        // Which Bots this is, and its repository (the head above has no room).
        About ? h('div', { 'data-dsh-bots-about': true, style: { display: 'flex', alignItems: 'center', padding: '0 16px 10px' } }, h(About)) : null,
      );
    }

    // --- the panel: messages ---------------------------------------------------------------

    /** A chat thread's key (`kind:app:chat[:root]`, lib/threads.mjs), not the panel's own. */
    const isChatThread = (key) => typeof key === 'string' && /^[a-z][a-z0-9-]*:/.test(key) && !key.startsWith('panel:') && key.split(':').length >= 3;
    /** Who wrote in each chat thread of a timeline, so a thread reads by a name rather than its chat id. */
    function threadNamesOf(items) {
      const names = new Map();
      for (const m of items ?? []) if (isChatThread(m?.thread) && str(m.who).trim()) names.set(m.thread, str(m.who).trim());
      return names;
    }
    /** A chat thread as people read it (the Host's `threadLabel`): `Telegram · Kada`, `Slack · C042 · thread`. */
    function threadName(t, key, names) {
      const [kind, , chat, root] = str(key).split(':');
      const unescape = (s) => str(s).replace(/%(25|3A)/gi, (_, c) => (c === '25' ? '%' : ':'));
      const parts = [channelName(kind, t), names?.get(key) || unescape(chat)];
      if (root) parts.push(kind === 'telegram' ? t('threadTopic') : t('threadPart'));
      return parts.join(' · ');
    }

    /** Who a message end is: a bot face, the user, or the scheduler. */
    function party(t, id) {
      if (id === 'user') return { kind: 'user', name: t('you') };
      if (id === 'schedule') return { kind: 'schedule', name: t('scheduler') };
      if (id === 'system') return { kind: 'system', name: t('title') };
      const b = botById(id);
      return b ? { kind: 'bot', bot: b, name: b.name || `@${b.handle}` } : { kind: 'unknown', name: str(id) || '?' };
    }
    function PartyAvatar({ p, size = 28 }) {
      if (p.kind === 'bot') return h(Avatar, { avatar: p.bot.avatar, name: p.bot.name || p.bot.handle, size });
      const glyph = p.kind === 'user' ? Icon.user(Math.round(size * 0.5)) : p.kind === 'schedule' ? Icon.clock(Math.round(size * 0.5)) : Icon.sparkle(Math.round(size * 0.5));
      return h('span', { style: { width: size, height: size, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: C.layer3, color: C.muted, flex: 'none' } }, glyph);
    }

    /**
     * A thread of one bot: the user's prompts right, the bot's replies left, DMs as cards. With `fold`
     * (a chat as it was said), a message with a thread gets a link to it under it (`fold`: `{index, onOpen}`).
     * `quoteOf(m, prev)`: the message `m` quotes, shown on top of it (null for none); `onQuote(m)` opens it.
     */
    function MessageList({ t, items, botId, empty, onPreview, onArtifact, fold = null, onReply, onRetry, movedIn, quoteOf, onQuote }) {
      const count = items.length;
      if (count === 0) return empty;
      const names = threadNamesOf(items);
      const rows = [];
      let lastDay = '';
      const added = addedToTasks(items);
      const shown = (fold ? fold.index.main : items).filter((m) => !selfTalk(m));
      shown.forEach((m, i) => {
        const at = toMs(m.at);
        let day = '';
        try {
          day = new Date(at).toDateString();
        } catch {
          day = '';
        }
        if (day && day !== lastDay) {
          lastDay = day;
          let label = '';
          try {
            label = day === new Date().toDateString() ? t('today') : new Date(at).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
          } catch {
            label = '';
          }
          rows.push(
            h(
              'div',
              { key: `d${i}`, style: { display: 'flex', alignItems: 'center', gap: 10, margin: '8px 0', color: C.faint, fontSize: TINY } },
              h('span', { style: { flex: 1, height: 1, background: C.border1 } }),
              label,
              h('span', { style: { flex: 1, height: 1, background: C.border1 } }),
            ),
          );
        }
        // What bots say to each other runs together in one compact group, under the main thread.
        if (isTraffic(m)) {
          const item = added.has(m) && m.added !== true ? { ...m, added: true } : m;
          const last = rows[rows.length - 1];
          if (last && last.traffic) last.items.push(item);
          else rows.push({ traffic: true, key: `g${m.id ?? i}`, items: [item] });
          return;
        }
        const prev = shown[i - 1];
        // A message with its thread bar under it ends a run: the next message starts with its own header.
        const prevBar = fold && prev && threadBarShows(fold, prev.id);
        // A reply in a thread quotes the message it answers, unless that is the thread's message just above.
        const quote = quoteOf ? quoteOf(m, prev) : null;
        // Answers to two chats of one turn keep their own headers (where each went), and so do two tasks; a quoted reply starts a run.
        const grouped = !quote && !prevBar && prev && !isTraffic(prev) && prev.from === m.from && prev.to === m.to && prev.kind === m.kind && prev.via === m.via && prev.thread === m.thread && messageTicket(prev) === messageTicket(m) && at - toMs(prev.at) < 5 * 60_000;
        rows.push(h(MessageRow, { key: m.id ?? i, t, m, botId, grouped, names, onReply, onRetry, onPreview, onArtifact, moved: movedIn ? movedIn(m) : false, quote, onQuote }));
        if (fold && threadBarShows(fold, m.id)) rows.push(h(ThreadBar, { key: `tb${m.id}`, t, m, fold }));
      });
      const level = botMessagesLevel();
      return h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: 4, padding: '8px 0', maxWidth: CHAT_WIDTH, margin: '0 auto' } },
        rows.map((r) => (r && r.traffic ? h(BotTraffic, { key: r.key, t, items: r.items, level, onPreview }) : r)),
      );
    }
    /** Whether a message shows its thread's link: it is answering there, or its replies are not all right under it. */
    function threadBarShows(fold, rootId) {
      const r = fold?.index?.roots.get(rootId);
      if (!r) return false;
      const f = threadFacts(r);
      return f.running || (f.count > 0 && !r.together);
    }

    /**
     * The link under a message that has a thread, as a chat app has: how many replies, and "replying…"
     * while the thread answers. The replies are in the chat, quoted; this opens the thread on its own.
     */
    function ThreadBar({ t, m, fold }) {
      const f = threadFacts(fold.index.roots.get(m.id));
      const mine = m.from === 'user';
      return h(
        'div',
        { style: { display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start', paddingLeft: mine ? 0 : 40, margin: '3px 0 2px' } },
        h(
          'button',
          { type: 'button', className: 'dshb-threadbar dshb-fade', 'data-dsh-bots-thread-bar': m.id, title: t('openThread'), onClick: () => fold.onOpen(m.id) },
          h('span', { style: { display: 'inline-flex', flex: 'none' } }, Icon.chat(12)),
          h('span', { 'data-dsh-bots-thread-replies': f.count }, f.count === 0 ? t('threadWord') : t(f.count === 1 ? 'threadReplyOne' : 'threadReplies', { n: f.count })),
          f.running
            ? h('span', { 'data-dsh-bots-thread-running': m.id, style: { display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 500 } }, h('span', { style: { width: 6, height: 6, borderRadius: '50%', background: C.label, animation: 'dshb-blink 1.2s ease-in-out infinite' } }), t('threadRunning'))
            : null,
          h('span', { style: { display: 'inline-flex', flex: 'none', opacity: 0.7 } }, Icon.arrow(10)),
        ),
      );
    }

    /** The message a reply quotes, on top of it as a chat app shows a quoted reply: who and a line or two; it opens the thread. */
    function QuoteLine({ t, q, light = false, onOpen }) {
      const who = q.from === 'user' && str(q.who) ? { name: str(q.who) } : party(t, q.from);
      const body = h('span', { className: 'dshb-clamp2' }, h('span', { style: { fontWeight: 600 } }, t('quoteWho', { name: who.name })), plainPreview(q.text));
      const className = light ? 'dshb-qline dshb-qline-light' : 'dshb-qline';
      if (!onOpen) return h('div', { className, 'data-dsh-bots-quoted': q.id }, body);
      return h(
        'button',
        {
          type: 'button',
          className,
          'data-dsh-bots-quoted': q.id,
          title: t('openThread'),
          onClick: (e) => {
            e?.stopPropagation?.();
            onOpen();
          },
        },
        body,
      );
    }

    /**
     * The messages between bots that add to a task opened earlier, oldest first: those the Host marks
     * `added`, and, in a chat logged before it did, each later one of a task whose opening is above.
     */
    function addedToTasks(items) {
      const opened = new Set();
      const added = new Set();
      for (const m of items) {
        const id = messageTicket(m);
        if (!id || !isTraffic(m) || m.kind !== 'dm' || messageReport(m) || messageNotice(m)) continue;
        if (m.added === true || opened.has(id)) added.add(m);
        opened.add(id);
      }
      return added;
    }
    /** A message between two bots (a delegation, a report, a DM), or a scheduled prompt: secondary traffic. */
    const isTraffic = (m) => m?.kind === 'system' || ((m?.kind === 'dm' || m?.kind === 'report') && m.from !== 'user' && m.to !== 'user');
    /** A bot's message to itself: work it hands itself (or its own report back). The chat leaves it out: to the person it is the bot at work. */
    const selfTalk = (m) => isTraffic(m) && m.kind !== 'system' && str(m.from) !== '' && m.from === m.to;
    /** How much of what bots say to each other a chat shows (a team setting): 'line' | 'short' | 'full'. */
    function botMessagesLevel() {
      const v = store.state?.display?.botMessages ?? store.settings?.settings?.display?.botMessages;
      return v === 'short' || v === 'full' ? v : 'line';
    }
    /** The first sentence of a message (or its first line), for a one-line row. */
    function firstSentence(text) {
      const line = (str(text).split('\n').find((l) => l.trim() !== '') ?? '').trim();
      const m = /^(.{12,}?[.!?。！？])(\s|$)/u.exec(line);
      const s = (m ? m[1] : line).trim();
      // A very long one is cut, and says so (the short view goes on from there).
      return [...s].length > 160 ? `${[...s].slice(0, 159).join('').trimEnd()}…` : s;
    }
    /** Consecutive messages between bots, as one quiet group at the chosen level of detail. */
    function BotTraffic({ t, items, level, onPreview }) {
      let lastTime = '';
      return h(
        'div',
        { className: 'dshb-traffic', 'data-dsh-bots-traffic': items.length, 'data-level': level },
        items.map((m, i) => {
          const at = toMs(m.at);
          const time = Number.isFinite(at) ? fmtClock(at) : '';
          // A time shows once for a run of messages in the same minute.
          const showTime = time !== lastTime;
          lastTime = time;
          return h(TrafficItem, { key: m.id ?? i, t, m, level, onPreview, time: showTime ? time : '' });
        }),
      );
    }

    /**
     * One message between bots. `line`: who to whom, the task's title (or the first sentence), its stage
     * (alive while it works) and the time; a click opens the task, or unfolds a message without one.
     * `short`: that and two lines of the text. `full`: the whole text, and a delegation's task card.
     * A message added to a task opened earlier (`added`) shows its own words and says it was added.
     */
    function TrafficItem({ t, m, level, time, onPreview }) {
      const [open, setOpen] = useState(false);
      const from = party(t, m.from);
      const to = party(t, m.to);
      const ticketId = messageTicket(m);
      const report = messageReport(m);
      const notice = messageNotice(m);
      const added = Boolean(ticketId) && !report && !notice && m.added === true;
      const delegation = Boolean(ticketId) && !report && !notice && !added;
      usePoll(() => (delegation ? loadTicket(ticketId) : undefined), 10_000, [ticketId, delegation]);
      const view = delegation ? store.tickets.get(ticketId)?.view ?? null : null;
      const live = delegation ? liveTask(ticketId) : null;
      const stage = str(view?.stage) || (live ? 'working' : '');
      const subject = delegation ? str(view?.title).trim() || firstLine(m.text) : firstSentence(m.text);
      const full = level === 'full' || open;
      // A task waiting for the person's answer (or approval) says so before what it last ran.
      const chip = notice
        ? h(StageChip, { t, stage: notice })
        : report
          ? h(ReportChip, { t, status: report })
          : m.kind === 'system'
            ? h(Badge, { color: C.warn }, t('scheduled'))
            : added
              ? h(Badge, { color: C.muted, title: t('addedToTaskHint'), 'data-dsh-bots-added': ticketId }, t('addedToTask'))
              : delegation
                ? view?.asking
                  ? h(TaskChip, { t, row: view })
                  : live && (!stage || stage === 'working')
                    ? h(LiveChip, { t, a: live })
                    : h(StageChip, { t, stage })
                : null;
      const taskAttr = added ? 'data-dsh-bots-added-task' : 'data-dsh-bots-report-task';
      const who = [
        h(PartyAvatar, { key: 'fa', p: from, size: 16 }),
        h('span', { key: 'fn', className: 'dshb-tname' }, from.name),
        h('span', { key: 'ar', style: { color: C.faint, display: 'inline-flex', flex: 'none' } }, Icon.arrow(10)),
        h(PartyAvatar, { key: 'ta', p: to, size: 16 }),
        h('span', { key: 'tn', className: 'dshb-tname' }, to.name),
      ];
      const timeEl = h('span', { className: 'dshb-ttime' }, time);
      if (full) {
        // The whole message: a header (who, its stage, a link to its task), the task card, the text.
        return h(
          'div',
          { className: 'dshb-titem dshb-fade', 'data-dsh-bots-msg': m.kind, 'data-level': 'full' },
          h(
            'div',
            { className: 'dshb-tline', style: { cursor: 'default' } },
            who,
            h('span', { style: { flex: 1 } }),
            delegation ? (view?.asking ? h(TaskChip, { t, row: view }) : live ? h(LiveChip, { t, a: live }) : null) : chip,
            ticketId && !delegation ? h('button', { type: 'button', className: 'dshb-link', [taskAttr]: ticketId, onClick: () => openTicket(ticketId), style: { fontSize: TINY, flex: 'none' } }, t('openTask')) : null,
            open && level !== 'full' ? h('button', { type: 'button', className: 'dshb-link', onClick: () => setOpen(false), style: { fontSize: TINY, flex: 'none' } }, t('showLess')) : null,
            timeEl,
          ),
          h(
            'div',
            { className: 'dshb-tbody' },
            delegation ? h(TaskCard, { t, id: ticketId, botId: m.to, title: firstLine(m.text) }) : null,
            h(Clamp, { t, text: m.text, lines: 6, style: { fontSize: SMALL } }),
            h(MessageImages, { t, images: imagesOf(m), max: 96 }),
            h(MessageFiles, { files: filesOf(m) }),
            h(DeliveredFiles, { t, files: deliveredOf(m), onPreview }),
            h(LinkCards, { t, text: m.text }),
          ),
        );
      }
      // Short: the text's first two lines under the row, which then names only a task title the text does not start with.
      const short = level === 'short' && str(m.text).trim() !== '';
      const ownTitle = delegation && str(view?.title).trim() !== '' && !str(m.text).trim().startsWith(str(view.title).trim().replace(/…$/, '').trimEnd());
      const lineSubject = short && !ownTitle ? '' : subject;
      return h(
        'div',
        { className: 'dshb-titem dshb-fade', 'data-dsh-bots-msg': m.kind, 'data-level': level },
        h(
          'button',
          {
            type: 'button',
            className: 'dshb-tline',
            title: ticketId ? `${t('openTask')}: ${subject}` : t('showMore'),
            ...(delegation ? { 'data-dsh-bots-task-card': ticketId } : ticketId ? { [taskAttr]: ticketId } : { 'data-dsh-bots-expand': m.id ?? true }),
            onClick: (e) => {
              e?.stopPropagation?.();
              if (ticketId) openTicket(ticketId);
              else setOpen(true);
            },
          },
          who,
          h('span', { className: 'dshb-tsubject', 'data-dsh-bots-subject': true }, lineSubject),
          chip,
          timeEl,
        ),
        short ? h('div', { className: 'dshb-tbody dshb-clamp2', 'data-dsh-bots-short': true }, str(m.text).trim()) : null,
        // The images a bot passed on (Bots 0.17), small, in every level but the one-line one.
        level !== 'line' && imagesOf(m).length ? h('div', { className: 'dshb-tbody' }, h(MessageImages, { t, images: imagesOf(m), max: 56 })) : null,
        level !== 'line' && filesOf(m).length ? h('div', { className: 'dshb-tbody' }, h(MessageFiles, { files: filesOf(m) })) : null,
        // The files a worker handed over with its report (Bots 0.22).
        level !== 'line' && deliveredOf(m).length ? h('div', { className: 'dshb-tbody' }, h(DeliveredFiles, { t, files: deliveredOf(m), onPreview })) : null,
      );
    }

    /** "Reply" on a message, shown while the pointer is on it (always, faintly, without a pointer). */
    const ReplyAction = ({ t, m, onReply }) =>
      onReply && m?.id != null && !m.local
        ? h(
            'button',
            {
              type: 'button',
              className: 'dshb-msg-act',
              'data-dsh-bots-reply-to': m.id,
              title: t('replyAction'),
              onClick: (e) => {
                e?.stopPropagation?.();
                onReply(m);
              },
            },
            Icon.back(11),
            t('replyAction'),
          )
        : null;
    /** Under one of your messages: still waiting for the bot to take it, or not sent (with a way to send it again). */
    function SendState({ t, m, onRetry }) {
      if (m.failed) {
        return h(
          'span',
          { 'data-dsh-bots-send-failed': m.id, style: { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: TINY, color: C.error } },
          Icon.alert(11),
          t('msgFailed'),
          onRetry ? h('button', { type: 'button', className: 'dshb-link', 'data-dsh-bots-resend': m.id, onClick: () => onRetry(m), style: { fontSize: TINY, color: C.error, fontWeight: 600 } }, t('resend')) : null,
        );
      }
      if (m.pending) return h('span', { 'data-dsh-bots-pending': m.id, title: t('msgPendingHint'), style: { fontSize: TINY, color: C.faint } }, t('msgPending'));
      return null;
    }

    function MessageRow({ t, m, botId, onPreview, onArtifact, grouped, names, onReply, onRetry, moved = false, quote = null, onQuote }) {
      if (m.kind === 'topic') {
        const at = toMs(m.at);
        return h(
          'div',
          { 'data-dsh-bots-msg': 'topic', style: { display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0 8px', color: C.label, fontSize: TINY, fontWeight: 600 } },
          h('span', { style: { flex: 1, height: 1, background: tint(C.label, 35) } }),
          h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 5 } }, Icon.plus(11), t('topicDivider', { reason: t(`topicReason_${m.text}`) }), Number.isFinite(at) ? h('span', { style: { color: C.faint, fontWeight: 500 } }, fmtClock(at)) : null),
          h('span', { style: { flex: 1, height: 1, background: tint(C.label, 35) } }),
        );
      }
      const from = party(t, m.from);
      const to = party(t, m.to);
      const at = toMs(m.at);
      const time = Number.isFinite(at) ? fmtClock(at) : '';
      const mine = m.from === 'user';
      // A DM between two bots, or something addressed to another bot: an "A → B" card.
      const between = (m.kind === 'dm' || m.kind === 'report') && m.from !== 'user' && m.to !== 'user';
      // A delegation that opened a task shows the task; a worker's report shows its status, and a
      // notice that the task is stuck or failed its stage.
      const ticketId = messageTicket(m);
      const report = messageReport(m);
      const notice = messageNotice(m);
      if (between || m.kind === 'system') return h(BotTraffic, { t, items: [m], onPreview, level: botMessagesLevel() });
      if (mine) {
        const state = m.pending || m.failed ? h(SendState, { t, m, onRetry }) : null;
        // Images sent with it (Bots 0.17) go above its words, as a chat app shows them; a message may be images alone.
        const imgs = imagesOf(m);
        // The files it references go under its words; a message may be references alone.
        const refs = filesOf(m);
        const worded = str(m.text).trim() !== '' || Boolean(quote);
        // A card started from the board (Bots 0.12): its reference opens it there.
        const card = m.card && typeof m.card === 'object' && typeof m.card.id === 'string' ? m.card : null;
        return h(
          'div',
          { 'data-dsh-bots-msg': 'user', 'data-dsh-bots-msg-id': m.id, 'data-local': m.local ? 'true' : undefined, className: 'dshb-msg dshb-fade', style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3, marginTop: grouped ? 0 : 6 } },
          grouped && !moved && !card
            ? null
            : h(
                'span',
                { style: { fontSize: TINY, color: C.faint, display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' } },
                moved ? h(Badge, { color: C.muted, 'data-dsh-bots-moved-in': m.id }, Icon.layers(10), t('movedIn')) : null,
                card ? h('button', { type: 'button', className: 'dshb-link', 'data-dsh-bots-msg-card': card.id, title: str(card.title), onClick: () => navigate(null, 'needs', card.id), style: { fontSize: TINY, display: 'inline-flex', alignItems: 'center', gap: 4 } }, Icon.target(10), card.ref ? t('cardFromBoardRef', { ref: card.ref }) : t('cardFromBoard')) : null,
                m.via ? h(Badge, { color: CHANNEL_COLORS[m.via] ?? C.muted, 'data-dsh-bots-via': m.via }, t('viaChannel', { app: channelName(m.via, t), who: str(m.who) || t('you') })) : null,
                m.to !== botId && to.kind === 'bot' ? `${t('toName', { name: to.name })} · ${time}` : time,
                // A message from a chat that went straight to the task it follows up on.
                ticketId ? h('button', { type: 'button', className: 'dshb-link', 'data-dsh-bots-report-task': ticketId, title: m.via ? t('followUpHint') : undefined, onClick: () => openTicket(ticketId), style: { fontSize: TINY } }, t(m.via ? 'followUpTask' : 'openTask')) : null,
              ),
          imgs.length
            ? h(
                'div',
                { style: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, width: '100%', minWidth: 0, opacity: m.local && !m.failed ? 0.8 : 1 } },
                worded ? null : h(ReplyAction, { t, m, onReply }),
                h('div', { style: { maxWidth: '78%', minWidth: 0, display: 'flex', justifyContent: 'flex-end' } }, h(MessageImages, { t, images: imgs, align: 'flex-end' })),
              )
            : null,
          worded
            ? h(
                'div',
                { style: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, width: '100%', minWidth: 0 } },
                h(ReplyAction, { t, m, onReply }),
                h(
                  'div',
                  { style: { maxWidth: '78%', minWidth: 0, padding: '8px 12px', borderRadius: '14px 14px 4px 14px', background: C.label, color: C.onLabel, fontSize: FONT, opacity: m.local && !m.failed ? 0.8 : 1, boxShadow: m.failed ? `0 0 0 2px ${C.error}` : undefined } },
                  quote ? h('div', { style: { marginBottom: 5 } }, h(QuoteLine, { t, q: quote, light: true, onOpen: onQuote ? () => onQuote(m) : null })) : null,
                  h(Clamp, { t, text: m.text, lines: 14, light: true }),
                ),
              )
            : null,
          refs.length
            ? h(
                'div',
                { style: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, width: '100%', minWidth: 0, opacity: m.local && !m.failed ? 0.8 : 1 } },
                worded || imgs.length ? null : h(ReplyAction, { t, m, onReply }),
                h('div', { style: { maxWidth: '78%', minWidth: 0 } }, h(MessageFiles, { files: refs, align: 'flex-end' })),
              )
            : null,
          state,
          h('div', { style: { width: 'min(480px, 78%)', display: 'flex', justifyContent: 'flex-end' } }, h(LinkCards, { t, text: m.text, align: 'flex-end' })),
        );
      }
      // Where a reply went: its chat by name when the Host says which (`→ Telegram · Kada`), else the app.
      const place = m.via ? (isChatThread(m.thread) ? threadName(t, m.thread, names) : channelName(m.via, t)) : '';
      // With several chats in the turn, plain text reached none of them (bot_reply says where each answer goes).
      const choices = m.notSent === true && Array.isArray(m.choices) ? m.choices.filter(isChatThread) : [];
      // The files it handed over (Bots 0.22); ones no bot_reply sent to a topic of the turn show here, marked so.
      const handed = deliveredOf(m);
      const localPages = onArtifact ? localLinks(m.text) : [];
      const replyText = localPages.length ? str(m.text).replace(LOCAL_MARKER, '').trim()
        : str(m.text).replace(LOCAL_MARKER, (_, id, title) => t('oaSaved', { title }));
      const unsent = m.notSent === true && !choices.length && handed.length > 0;
      // A teammate answering you itself, in this chat (the bot that did a task): its own face and name, the task.
      const worker = m.kind === 'reply' && m.from !== botId && from.kind === 'bot' && Boolean(ticketId);
      // A bot speaking to you reads like the main conversation: no box, full-strength text.
      return h(
        'div',
        { 'data-dsh-bots-msg': m.kind || 'reply', 'data-dsh-bots-msg-id': m.id, 'data-dsh-bots-worker': worker ? m.from : undefined, className: 'dshb-msg dshb-fade', style: { display: 'flex', gap: 10, alignItems: 'flex-start', marginTop: grouped ? 4 : 12 } },
        h('div', { style: { width: 30, flex: 'none' } }, grouped ? null : h(PartyAvatar, { p: from, size: 30 })),
        h(
          'div',
          // As wide as the chat's column allows but for a margin (760 in the default 880).
          { style: { display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, flex: 1, maxWidth: `calc(${CHAT_WIDTH} - 120px)` } },
          onReply ? h('div', { className: 'dshb-msg-actbox' }, h(ReplyAction, { t, m, onReply })) : null,
          grouped
            ? null
            : h(
                'div',
                { style: { display: 'flex', alignItems: 'baseline', gap: 6, fontSize: TINY, flexWrap: 'wrap' } },
                moved ? h(Badge, { color: C.muted, 'data-dsh-bots-moved-in': m.id }, Icon.layers(10), t('movedIn')) : null,
                h('span', { style: { fontWeight: 700, fontSize: SMALL, color: C.primary } }, from.name),
                from.kind === 'bot' ? h('span', { style: { color: C.faint } }, `@${from.bot.handle}`) : null,
                m.to !== 'user' && to.kind === 'bot' && m.to !== botId ? h('span', { style: { color: C.faint } }, `→ ${to.name}`) : null,
                h('span', { style: { color: C.faint } }, time),
                m.via ? h(Badge, { color: CHANNEL_COLORS[m.via] ?? C.muted, title: t('sentToChannel', { app: place }), 'data-dsh-bots-via': m.via }, `→ ${place}`) : null,
                // A finished answer is just the answer; a question or a block says so.
                report && report !== 'done' ? h(ReportChip, { t, status: report }) : null,
                notice ? h(StageChip, { t, stage: notice }) : null,
                ticketId ? h('button', { type: 'button', className: 'dshb-link', 'data-dsh-bots-report-task': ticketId, onClick: () => openTicket(ticketId), style: { fontSize: TINY } }, t('openTask')) : null,
              ),
          quote ? h(QuoteLine, { t, q: quote, onOpen: onQuote ? () => onQuote(m) : null }) : null,
          // A turn the model could not finish: the Host's notice, in the error colour.
          m.error
            ? h(
                'div',
                { 'data-dsh-bots-turn-failed': m.id ?? true, style: { display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: SMALL, color: C.error, lineHeight: 1.55 } },
                h('span', { style: { display: 'inline-flex', paddingTop: 3, flex: 'none' } }, Icon.alert(12)),
                h('span', { style: { minWidth: 0, overflowWrap: 'anywhere' } }, str(m.text)),
              )
            : str(replyText).trim() || (!handed.length && !localPages.length)
              ? h('div', { className: 'dshb-reply', 'data-dsh-bots-reply-text': true }, h(Clamp, { t, text: replyText, lines: 24, variant: 'body' }))
              : null,
          h(MessageImages, { t, images: imagesOf(m) }),
          unsent ? h('div', { 'data-dsh-bots-files-not-sent': handed.length, style: { fontSize: TINY, color: C.muted } }, t('deliveredNotSent')) : null,
          h(DeliveredFiles, { t, files: handed, onPreview }),
          choices.length
            ? h(
                'div',
                { 'data-dsh-bots-not-sent': choices.length, style: { display: 'flex', alignItems: 'flex-start', gap: 5, fontSize: TINY, color: C.muted, lineHeight: 1.5 } },
                h('span', { style: { color: C.warn, display: 'inline-flex', paddingTop: 2 } }, Icon.alert(11)),
                t('notSentChats', { chats: choices.map((k) => threadName(t, k, names)).join(t('listSep')) }),
              )
            : null,
          localPages.map((page) => h(ArtifactButton, { key: page.url, page, t, open: onArtifact })),
          h(LinkCards, { t, text: replyText, onArtifact }),
          worker && !grouped ? h('div', { 'data-dsh-bots-worker-task': ticketId }, h(TaskCard, { t, id: ticketId, botId: m.from })) : null,
        ),
      );
    }

    /** Long text folded to about `lines` lines, with a toggle (`defaultOpen`: unfolded at first). Bot text renders as Markdown; the user's own bubble stays plain with live links. */
    function Clamp({ t, text, lines = 6, style, light, variant, defaultOpen = false }) {
      const [open, setOpen] = useState(Boolean(defaultOpen));
      const s = str(text);
      const long = s.length > lines * 90 || s.split('\n').length > lines;
      const folded = long && !open;
      return h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'stretch', minWidth: 0 } },
        h(
          'div',
          {
            'data-dsh-bots-folded': folded ? 'true' : undefined,
            style: {
              lineHeight: 1.55,
              minWidth: 0,
              ...style,
              ...(folded ? { maxHeight: `${lines * 1.55}em`, overflow: 'hidden', WebkitMaskImage: 'linear-gradient(180deg,#000 70%,transparent)', maskImage: 'linear-gradient(180deg,#000 70%,transparent)' } : {}),
            },
          },
          light ? h('div', { className: 'dshb-md dshb-md-light' }, linkify(s, 'l')) : h(RichText, { t, text: s, variant }),
        ),
        long ? h('button', { type: 'button', className: 'dshb-link', style: { fontSize: TINY, alignSelf: 'flex-start', color: light ? 'inherit' : C.label, opacity: light ? 0.85 : 1 }, onClick: () => setOpen((v) => !v) }, open ? t('showLess') : t('showMore')) : null,
      );
    }

    /**
     * Preview cards for the links in `text`: none when it lists more than MAX_CARDS links
     * (a list of sources reads better as the links it already is), one large card for a
     * single link, compact ones for two or three. Links that resolve to the same preview
     * (two pages of one site sharing a title and picture) show it once.
     */
    function LinkCards({ t, text, align = 'flex-start', onArtifact }) {
      const all = linksIn(text);
      const links = all.length > MAX_CARDS ? [] : all;
      const pages = links.map((u) => onArtifact && artifactLink(u, text));
      const ordinary = (url) => url && !oaaOrigin(url) ? url : '';
      const cards = [useUnfurl(ordinary(links[0])), useUnfurl(ordinary(links[1])), useUnfurl(ordinary(links[2]))];
      if (!links.length) return null;
      const seen = new Set();
      const shown = links.filter((u, i) => {
        if (oaaOrigin(u)) return Boolean(pages[i]);
        const c = cards[i];
        if (!c || !c.ok) return true;
        const key = [c.kind, c.site || c.host || hostOf(u), c.title || '', c.image || ''].join('|');
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      if (!shown.length) return null;
      return h('div', { 'data-dsh-bots-cards': shown.length, style: { display: 'flex', flexDirection: 'column', gap: 8, alignItems: align, width: '100%', minWidth: 0 } }, shown.map((u) => {
        const page = pages[links.indexOf(u)];
        return page ? h(ArtifactButton, { key: u, t, page, open: onArtifact }) : h(LinkCard, { key: u, t, url: u, compact: links.length > 1 });
      }));
    }

    // --- Markdown -------------------------------------------------------------------------

    let mdLabelCache = { key: '', labels: null };
    /** One stable labels object per language, so the shell renderer keeps its parse. */
    function mdLabels(t) {
      const parts = [t('md_copy'), t('md_copied'), t('md_code'), t('md_wrap'), t('md_unwrap'), t('md_footnotes')];
      const key = parts.join('\u0000');
      if (mdLabelCache.key !== key) {
        mdLabelCache = { key, labels: { code: { copyLabel: parts[0], copiedLabel: parts[1], toolbarLabels: { codeLabel: parts[2], wrapLabel: parts[3], unwrapLabel: parts[4] } }, footnotes: parts[5] } };
      }
      return mdLabelCache.labels;
    }

    /** Markdown through the product's own renderer (the same as the main chat), else a small built-in one. */
    /**
     * Amounts stay amounts: the Harness renderer reads `$…$` as inline math, so "$9 monthly / $90 annual"
     * would turn into a formula. A `$` right before a digit is escaped, outside code.
     */
    function moneySafe(text) {
      return str(text)
        .split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/g)
        .map((part, i) => (i % 2 ? part : part.replace(/(^|[^\\])\$(?=\d)/g, '$1\\$')))
        .join('');
    }
    /** `variant`: 'compact' (secondary text: muted and small, the default) or 'body' (the main conversation's). */
    function RichText({ t, text, variant = 'compact' }) {
      const Md = primitives && primitives.MarkdownText;
      if (Md && (typeof Md === 'function' || typeof Md === 'object')) {
        return h('div', { className: 'dshb-rich', 'data-dsh-bots-md': 'harness' }, h(Md, { text: moneySafe(text), labels: mdLabels(t), variant: variant === 'body' ? 'body' : 'compact' }));
      }
      return h('div', { className: 'dshb-rich dshb-mdf', 'data-dsh-bots-md': 'builtin' }, miniMarkdown(text));
    }

    const URL_RE = /\bhttps?:\/\/[^\s<>()"'`\]]*[^\s<>()"'`\].,;:!?。，；：！？、）】》」』]/g;
    /** Distinct http(s) links in `text`, in order, ignoring code. */
    function linksIn(text) {
      const plain = str(text).replace(/```[\s\S]*?(```|$)/g, ' ').replace(/`[^`\n]*`/g, ' ');
      const out = [];
      for (const m of plain.matchAll(URL_RE)) {
        let u = m[0];
        // A closing paren that belongs to the URL: wikipedia/Foo_(bar).
        if (plain[m.index + u.length] === ')' && u.includes('(')) u += ')';
        try {
          const href = new URL(u).href;
          if (!out.includes(href)) out.push(href);
        } catch {
          // Not a URL after all.
        }
      }
      return out;
    }
    const safeHref = (u) => {
      try {
        const p = new URL(u, 'http://x/').protocol;
        return p === 'http:' || p === 'https:' || p === 'mailto:' ? u : null;
      } catch {
        return null;
      }
    };
    /** Plain text with its bare links as anchors. */
    function linkify(text, keyBase) {
      const s = str(text);
      const out = [];
      let at = 0;
      let i = 0;
      for (const m of s.matchAll(URL_RE)) {
        if (m.index > at) out.push(s.slice(at, m.index));
        out.push(h('a', { key: `${keyBase}${i++}`, href: m[0], target: '_blank', rel: 'noreferrer noopener' }, m[0]));
        at = m.index + m[0].length;
      }
      if (at < s.length) out.push(s.slice(at));
      return out;
    }

    /** Inline Markdown: code, links, bold, italic, strike, bare URLs. */
    function mdInline(text, kb, staticFile = false) {
      const s = str(text);
      const re = /(`+)([\s\S]*?[^`])\1(?!`)|!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|\*\*([\s\S]+?)\*\*|__([\s\S]+?)__|~~([\s\S]+?)~~|(?<![\w*])\*(?!\s)([^*\n]+?)\*(?!\w)|(?<![\w_])_(?!\s)([^_\n]+?)_(?!\w)|(https?:\/\/[^\s<>()"'`\]]*[^\s<>()"'`\].,;:!?。，；：！？、）】》」』])/g;
      const out = [];
      let at = 0;
      let i = 0;
      for (const m of s.matchAll(re)) {
        if (m.index > at) out.push(s.slice(at, m.index));
        const key = `${kb}.${i++}`;
        if (m[2] !== undefined) out.push(h('code', { key }, m[2].trim() || m[2]));
        else if (m[4] !== undefined) out.push(staticFile ? m[3] || m[4] : safeHref(m[4]) ? h('img', { key, src: m[4], alt: m[3], referrerPolicy: 'no-referrer', loading: 'lazy', style: { maxWidth: '100%', borderRadius: 8 } }) : m[0]);
        else if (m[6] !== undefined) out.push(staticFile ? m[5] : safeHref(m[6]) ? h('a', { key, href: m[6], target: '_blank', rel: 'noreferrer noopener' }, mdInline(m[5], key)) : m[5]);
        else if (m[7] !== undefined || m[8] !== undefined) out.push(h('strong', { key }, mdInline(m[7] ?? m[8], key, staticFile)));
        else if (m[9] !== undefined) out.push(h('del', { key }, mdInline(m[9], key, staticFile)));
        else if (m[10] !== undefined || m[11] !== undefined) out.push(h('em', { key }, mdInline(m[10] ?? m[11], key, staticFile)));
        else if (m[12] !== undefined) out.push(staticFile ? m[12] : h('a', { key, href: m[12], target: '_blank', rel: 'noreferrer noopener' }, m[12]));
        at = m.index + m[0].length;
      }
      if (at < s.length) out.push(s.slice(at));
      return out;
    }
    const tableCells = (line) => {
      let l = line.trim();
      if (l.startsWith('|')) l = l.slice(1);
      if (l.endsWith('|') && !l.endsWith('\\|')) l = l.slice(0, -1);
      return l.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
    };
    const TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
    const LIST_RE = /^(\s*)([-*+]|\d{1,3}[.)])\s+(.*)$/;

    /** A small block-level Markdown renderer: the fallback when the shell's renderer is absent. */
    function miniMarkdown(text, staticFile = false, depth = 0) {
      if (depth >= 24) return text;
      const inline = (line, key) => mdInline(line, key, staticFile);
      const lines = str(text).replace(/\r\n?/g, '\n').split('\n');
      const blocks = [];
      let i = 0;
      let k = 0;
      const para = [];
      const flush = () => {
        if (!para.length) return;
        const key = `p${k++}`;
        const kids = [];
        para.forEach((l, j) => {
          if (j) kids.push(h('br', { key: `${key}b${j}` }));
          kids.push(...inline(l, `${key}.${j}`));
        });
        blocks.push(h('p', { key }, kids));
        para.length = 0;
      };
      while (i < lines.length) {
        const line = lines[i];
        const fence = /^\s*(```+|~~~+)\s*([\w+-]*)/.exec(line);
        if (fence) {
          flush();
          const body = [];
          i += 1;
          while (i < lines.length && !lines[i].trim().startsWith(fence[1])) body.push(lines[i++]);
          i += 1;
          blocks.push(h('pre', { key: `c${k++}` }, h('code', { className: fence[2] ? `language-${fence[2]}` : undefined }, body.join('\n'))));
          continue;
        }
        if (line.includes('|') && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1])) {
          flush();
          const head = tableCells(line);
          const aligns = tableCells(lines[i + 1]).map((c) => (c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : undefined));
          i += 2;
          const rows = [];
          while (i < lines.length && lines[i].includes('|') && lines[i].trim()) rows.push(tableCells(lines[i++]));
          const key = `t${k++}`;
          blocks.push(
            h(
              'div',
              { key, className: 'dshb-mdf-table' },
              h(
                'table',
                null,
                h('thead', null, h('tr', null, head.map((c, j) => h('th', { key: j, style: { textAlign: aligns[j] } }, inline(c, `${key}h${j}`))))),
                h('tbody', null, rows.map((r, ri) => h('tr', { key: ri }, head.map((_, j) => h('td', { key: j, style: { textAlign: aligns[j] } }, inline(r[j] ?? '', `${key}r${ri}.${j}`)))))),
              ),
            ),
          );
          continue;
        }
        const heading = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
        if (heading) {
          flush();
          const key = `h${k++}`;
          blocks.push(h(`h${Math.min(6, heading[1].length + 2)}`, { key }, inline(heading[2], key)));
          i += 1;
          continue;
        }
        if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) {
          flush();
          blocks.push(h('hr', { key: `r${k++}` }));
          i += 1;
          continue;
        }
        if (/^\s{0,3}>/.test(line)) {
          flush();
          const body = [];
          while (i < lines.length && /^\s{0,3}>/.test(lines[i])) body.push(lines[i++].replace(/^\s{0,3}>\s?/, ''));
          blocks.push(h('blockquote', { key: `q${k++}` }, miniMarkdown(body.join('\n'), staticFile, depth + 1)));
          continue;
        }
        const li = LIST_RE.exec(line);
        if (li) {
          flush();
          const ordered = /\d/.test(li[2]);
          const items = [];
          while (i < lines.length) {
            const m = LIST_RE.exec(lines[i]);
            if (m && /\d/.test(m[2]) === ordered && (!items.length || m[1].length < 2)) {
              items.push([m[3]]);
              i += 1;
            } else if (items.length && lines[i].trim() && /^\s{2,}/.test(lines[i])) {
              items[items.length - 1].push(lines[i].replace(/^\s{2,4}/, ''));
              i += 1;
            } else break;
          }
          const key = `l${k++}`;
          const start = ordered ? Number.parseInt(li[2], 10) : undefined;
          blocks.push(
            h(
              ordered ? 'ol' : 'ul',
              { key, start: start && start !== 1 ? start : undefined },
              items.map((it, j) => {
                const task = /^\[([ xX])\]\s+(.*)$/.exec(it[0]);
                const first = task ? task[2] : it[0];
                const rest = it.slice(1).join('\n');
                return h(
                  'li',
                  { key: j, className: task ? 'dshb-mdf-task' : undefined },
                  task ? h('input', { type: 'checkbox', checked: task[1] !== ' ', readOnly: true, disabled: true }) : null,
                  inline(first, `${key}.${j}`),
                  rest ? miniMarkdown(rest, staticFile, depth + 1) : null,
                );
              }),
            ),
          );
          continue;
        }
        if (!line.trim()) {
          flush();
          i += 1;
          continue;
        }
        para.push(line);
        i += 1;
      }
      flush();
      return blocks;
    }

    // --- link cards -----------------------------------------------------------------------

    const MAX_CARDS = 3;
    const unfurls = new Map();
    /** The preview of `url` from the Host (`null` while it loads), shared and cached across cards. */
    function useUnfurl(url) {
      const [, bump] = useState(0);
      useEffect(() => {
        if (!url) return undefined;
        let entry = unfurls.get(url);
        // A failure is retried by a mount a minute later.
        if (entry && entry.card && !entry.card.ok && Date.now() - entry.at > 60_000) entry = null;
        if (!entry) {
          entry = { card: null, at: 0, listeners: new Set() };
          unfurls.set(url, entry);
          Promise.resolve()
            .then(() => getJson(`unfurl?url=${encodeURIComponent(url)}`))
            .catch(() => null)
            .then((card) => {
              entry.card = card && typeof card === 'object' ? card : { ok: false, url, reason: 'unavailable' };
              entry.at = Date.now();
              for (const fn of entry.listeners) fn();
            });
        }
        if (entry.card) return undefined;
        const fn = () => bump((n) => n + 1);
        entry.listeners.add(fn);
        return () => entry.listeners.delete(fn);
      }, [url]);
      return url ? unfurls.get(url)?.card ?? null : null;
    }

    const hostOf = (u) => {
      try {
        return new URL(u).hostname.replace(/^www\./, '');
      } catch {
        return str(u);
      }
    };
    const fmtCount = (n) => {
      if (!Number.isFinite(n)) return '';
      try {
        return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
      } catch {
        return String(n);
      }
    };
    const fmtPostDate = (ms) => {
      try {
        return new Date(ms).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
      } catch {
        return '';
      }
    };
    const XGlyph = (s = 13) =>
      h('svg', { width: s, height: s, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true', style: { flex: 'none' } }, h('path', { d: 'M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78L17.75 3zm-1.08 16.17h1.7L7.4 4.73H5.58l11.09 14.44z' }));
    const YtGlyph = (s = 14) =>
      h('svg', { width: s, height: s, viewBox: '0 0 24 24', 'aria-hidden': 'true', style: { flex: 'none' } }, h('path', { fill: '#ff0033', d: 'M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12c0 1.6.2 3.3.5 4.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1c.3-1.5.5-3.2.5-4.8s-.2-3.3-.5-4.8z' }), h('path', { fill: '#fff', d: 'M9.75 15.5V8.5L15.8 12l-6.05 3.5z' }));

    /** An image that removes itself when it fails to load. */
    function Img({ src, alt = '', style, className }) {
      const [bad, setBad] = useState(false);
      if (!src || bad) return null;
      return h('img', { src, alt, className, loading: 'lazy', referrerPolicy: 'no-referrer', draggable: false, onError: () => setBad(true), style });
    }

    /** One rich preview: a playable YouTube video, an X post or profile, or a page's OpenGraph card. */
    function LinkCard({ t, url, compact = false }) {
      const card = useUnfurl(url);
      const host = hostOf(url);
      if (!card) {
        return h(
          'div',
          { className: 'dshb-lc dshb-lc-loading', 'data-dsh-bots-card': 'loading' },
          h('div', { className: 'dshb-lc-site' }, h(Img, { src: `https://${host}/favicon.ico`, style: { width: 14, height: 14, borderRadius: 3 } }), host),
          h('div', { className: 'dshb-skel', style: { width: '70%' } }),
          h('div', { className: 'dshb-skel', style: { width: '45%' } }),
        );
      }
      if (card.kind === 'youtube' && card.ok) return h(YouTubeCard, { t, card });
      if ((card.kind === 'x' || card.kind === 'x-profile') && card.ok) return card.kind === 'x' ? h(XPostCard, { t, card }) : h(XProfileCard, { t, card });
      if (card.kind === 'image' && card.ok) {
        return h('a', { className: 'dshb-lc dshb-lc-image', href: card.url, target: '_blank', rel: 'noreferrer noopener', 'data-dsh-bots-card': 'image' }, h(Img, { src: card.image, alt: card.title, style: { display: 'block', maxWidth: '100%', maxHeight: 360 } }));
      }
      if (card.ok && card.kind === 'page') return h(PageCard, { card, compact });
      // No preview: a slim link row still says where it goes.
      return h(
        'a',
        { className: 'dshb-lc dshb-lc-slim', href: url, target: '_blank', rel: 'noreferrer noopener', title: card.reason || url, 'data-dsh-bots-card': 'link' },
        card.kind === 'x' ? XGlyph(13) : h(Img, { src: `https://${host}/favicon.ico`, style: { width: 14, height: 14, borderRadius: 3, flex: 'none' } }),
        h('span', { style: { fontWeight: 600, color: C.primary, flex: 'none' } }, host),
        h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: C.muted } }, url.replace(/^https?:\/\/(www\.)?/, '')),
        h('span', { style: { color: C.faint, display: 'inline-flex', flex: 'none' } }, Icon.open(11)),
      );
    }

    function PageCard({ card, compact = false }) {
      const large = !compact && card.large && card.image;
      const site = h(
        'div',
        { className: 'dshb-lc-site' },
        h(Img, { src: card.icon, style: { width: 14, height: 14, borderRadius: 3 } }),
        h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, card.site || card.host),
        card.author ? h('span', { style: { color: C.faint } }, `· ${card.author}`) : null,
      );
      const body = h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, flex: 1, padding: '10px 12px' } },
        site,
        card.title ? h('div', { className: 'dshb-lc-title' }, card.title) : null,
        card.description ? h('div', { className: 'dshb-lc-desc' }, card.description) : null,
      );
      return h(
        'a',
        { className: 'dshb-lc', href: card.finalUrl || card.url, target: '_blank', rel: 'noreferrer noopener', 'data-dsh-bots-card': 'page', style: large ? { flexDirection: 'column' } : { flexDirection: 'row' } },
        large ? h(Img, { src: card.image, alt: card.title, style: { display: 'block', width: '100%', aspectRatio: '1.91 / 1', objectFit: 'cover', background: C.layer3 } }) : null,
        body,
        !large && card.image ? h(Img, { src: card.image, alt: '', style: { width: 104, minHeight: 104, alignSelf: 'stretch', objectFit: 'cover', flex: 'none', background: C.layer3 } }) : null,
      );
    }

    function YouTubeCard({ t, card }) {
      const [playing, setPlaying] = useState(false);
      const ratio = card.short ? '9 / 16' : '16 / 9';
      const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(card.videoId)}?autoplay=1&rel=0&playsinline=1${card.start ? `&start=${card.start}` : ''}`;
      return h(
        'div',
        { className: 'dshb-lc', 'data-dsh-bots-card': 'youtube', style: { flexDirection: 'column', width: card.short ? 280 : undefined } },
        h(
          'div',
          { style: { position: 'relative', width: '100%', aspectRatio: ratio, background: '#000' } },
          playing
            ? h('iframe', { src, title: card.title || 'YouTube', allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share', allowFullScreen: true, referrerPolicy: 'strict-origin-when-cross-origin', style: { position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 } })
            : h(
                'button',
                { type: 'button', className: 'dshb-play', 'data-dsh-bots-play': card.videoId, title: t('link_play'), 'aria-label': t('link_play'), onClick: () => setPlaying(true) },
                h(Img, { src: card.image, alt: card.title, style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' } }),
                h('span', { className: 'dshb-play-btn' }, YtGlyph(64)),
              ),
        ),
        h(
          'a',
          { href: card.url, target: '_blank', rel: 'noreferrer noopener', style: { display: 'flex', flexDirection: 'column', gap: 3, padding: '9px 12px', color: 'inherit', textDecoration: 'none' } },
          h('div', { className: 'dshb-lc-site' }, YtGlyph(14), h('span', null, 'YouTube'), card.author ? h('span', { style: { color: C.faint } }, `· ${card.author}`) : null),
          card.title ? h('div', { className: 'dshb-lc-title' }, card.title) : null,
        ),
      );
    }

    function XAuthor({ a, small }) {
      const size = small ? 18 : 36;
      return h(
        'div',
        { style: { display: 'flex', alignItems: 'center', gap: small ? 6 : 9, minWidth: 0 } },
        a.avatar ? h(Img, { src: a.avatar, alt: '', style: { width: size, height: size, borderRadius: '50%', flex: 'none', objectFit: 'cover' } }) : null,
        h(
          'div',
          { style: { display: 'flex', flexDirection: small ? 'row' : 'column', gap: small ? 5 : 0, minWidth: 0, lineHeight: 1.3 } },
          h(
            'span',
            { style: { fontWeight: 700, color: C.primary, fontSize: small ? TINY : SMALL, display: 'inline-flex', alignItems: 'center', gap: 3, overflow: 'hidden', whiteSpace: 'nowrap' } },
            a.name || a.handle,
            a.verified ? h('svg', { width: 13, height: 13, viewBox: '0 0 24 24', 'aria-hidden': 'true', style: { flex: 'none' } }, h('path', { fill: '#1d9bf0', d: 'M12 1.5l2.6 2 3.2-.3 1 3.1 2.8 1.6-.9 3.1 1.3 3-2.5 2-.4 3.2-3.2.4-2 2.5-3-1.3-3.1.9-1.6-2.8-3.1-1 .3-3.2-2-2.6 2-2.6-.3-3.2 3.1-1 1.6-2.8 3.1.9z' }), h('path', { d: 'M8 12.3l2.6 2.6L16.2 9', stroke: '#fff', strokeWidth: 2.2, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' })) : null,
          ),
          a.handle ? h('span', { style: { color: C.faint, fontSize: TINY } }, `@${a.handle}`) : null,
        ),
      );
    }

    function XMedia({ media }) {
      if (!media || !media.length) return null;
      const one = media.length === 1;
      return h(
        'div',
        { className: 'dshb-xmedia', 'data-count': media.length, style: { display: 'grid', gridTemplateColumns: one ? '1fr' : '1fr 1fr', gap: 2, borderRadius: 12, overflow: 'hidden', border: `1px solid ${C.border1}` } },
        media.map((m, i) =>
          m.type === 'photo'
            ? h('a', { key: i, href: m.url, target: '_blank', rel: 'noreferrer noopener', style: { display: 'block', gridRow: media.length === 3 && i === 0 ? 'span 2' : undefined } }, h(Img, { src: m.url, alt: '', style: { display: 'block', width: '100%', height: one ? 'auto' : '100%', maxHeight: one ? 420 : 200, aspectRatio: one ? undefined : '1 / 1', objectFit: 'cover' } }))
            : h('video', { key: i, src: m.url, poster: m.thumb, controls: true, playsInline: true, preload: 'none', loop: m.type === 'gif', muted: m.type === 'gif', autoPlay: m.type === 'gif', style: { display: 'block', width: '100%', maxHeight: 420, background: '#000' } }),
        ),
      );
    }

    function XPostCard({ t, card }) {
      const stats = [
        [card.replies, 'M4 5h16v11H8l-4 4z'],
        [card.retweets, 'M7 7h10v6M17 17H7v-6M4 10l3-3 3 3M20 14l-3 3-3-3'],
        [card.likes, 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z'],
        [card.views, 'M5 20V12M10 20V6M15 20v-9M20 20V4'],
      ].filter(([n]) => Number.isFinite(n) && n > 0);
      return h(
        'div',
        { className: 'dshb-lc', 'data-dsh-bots-card': 'x', style: { flexDirection: 'column', gap: 8, padding: '11px 13px' } },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'flex-start', gap: 8 } },
          h('div', { style: { flex: 1, minWidth: 0 } }, h(XAuthor, { a: card.author })),
          h('a', { href: card.url, target: '_blank', rel: 'noreferrer noopener', title: t('link_open'), style: { color: C.primary, display: 'inline-flex', padding: 2 } }, XGlyph(16)),
        ),
        card.text ? h('div', { className: 'dshb-md', style: { fontSize: FONT, lineHeight: 1.5, color: C.primary } }, linkify(card.text, 'x')) : null,
        h(XMedia, { media: card.media }),
        card.quote
          ? h(
              'a',
              { href: card.quote.url, target: '_blank', rel: 'noreferrer noopener', style: { display: 'flex', flexDirection: 'column', gap: 5, padding: '8px 10px', border: `1px solid ${C.border1}`, borderRadius: 12, color: 'inherit', textDecoration: 'none' } },
              h(XAuthor, { a: card.quote.author, small: true }),
              card.quote.text ? h('div', { className: 'dshb-md', style: { fontSize: SMALL, color: C.primary, display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' } }, card.quote.text) : null,
              h(XMedia, { media: card.quote.media.slice(0, 1) }),
            )
          : null,
        h(
          'a',
          { href: card.url, target: '_blank', rel: 'noreferrer noopener', style: { display: 'flex', alignItems: 'center', gap: 14, color: C.faint, fontSize: TINY, textDecoration: 'none', flexWrap: 'wrap' } },
          card.createdAt ? h('span', null, fmtPostDate(card.createdAt)) : null,
          stats.map(([n, d], i) => h('span', { key: i, style: { display: 'inline-flex', alignItems: 'center', gap: 4 } }, svg(13, [d]), fmtCount(n))),
        ),
      );
    }

    function XProfileCard({ t, card }) {
      return h(
        'a',
        { className: 'dshb-lc', href: card.url, target: '_blank', rel: 'noreferrer noopener', 'data-dsh-bots-card': 'x-profile', style: { flexDirection: 'column' } },
        card.banner ? h(Img, { src: card.banner, alt: '', style: { display: 'block', width: '100%', aspectRatio: '3 / 1', objectFit: 'cover' } }) : null,
        h(
          'div',
          { style: { display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 13px' } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } }, h('div', { style: { flex: 1, minWidth: 0 } }, h(XAuthor, { a: card.author })), XGlyph(16)),
          card.text ? h('div', { className: 'dshb-md', style: { fontSize: SMALL, color: C.primary } }, card.text) : null,
          h(
            'div',
            { style: { display: 'flex', gap: 14, fontSize: TINY, color: C.muted } },
            Number.isFinite(card.following) ? h('span', null, h('b', { style: { color: C.primary } }, fmtCount(card.following)), ' ', t('link_following')) : null,
            Number.isFinite(card.followers) ? h('span', null, h('b', { style: { color: C.primary } }, fmtCount(card.followers)), ' ', t('link_followers')) : null,
          ),
        ),
      );
    }

    /** `value`, once it has stopped changing for `ms`. */
    function useDebounced(value, ms) {
      const [v, setV] = useState(value);
      useEffect(() => {
        if (v === value) return undefined;
        const id = setTimeout(() => setV(value), ms);
        return () => clearTimeout(id);
      }, [value]);
      return v;
    }

    /**
     * A bot's chat (or every message, without `botId`), polled: `items` oldest first (the main timeline)
     * and, per message with a thread, `threads[rootId]`, its summary (PLAN-0.10 §7.2). With `topic`, one
     * thread: its root and its replies.
     */
    function useMessages(botId, active = true, topic = '') {
      const [data, setData] = useState(null);
      const [failed, setFailed] = useState(false);
      const alive = useRef(true);
      useEffect(() => {
        alive.current = true;
        setData(null);
        return () => {
          alive.current = false;
        };
      }, [botId, topic]);
      const load = () =>
        Promise.resolve()
          .then(() => getJson(`messages?limit=${topic ? 500 : 200}${botId ? `&bot=${encodeURIComponent(botId)}` : ''}${topic ? `&topic=${encodeURIComponent(topic)}` : ''}`))
          .then((r) => {
            if (!alive.current) return;
            if (r && Array.isArray(r.items)) {
              setFailed(false);
              // A Host of 0.9 called them topics.
              const threads = r.threads && typeof r.threads === 'object' ? r.threads : r.topics && typeof r.topics === 'object' ? r.topics : {};
              // Same messages in the same states and the same threads: keep what is shown (no re-render).
              const sig = `${r.items.map((m) => `${m?.id}${m?.pending ? '~' : ''}${m?.movedTo ? `>${m.movedTo}` : ''}`).join(',')}|${JSON.stringify(threads)}`;
              setData((prev) => (prev && prev.sig === sig ? prev : { items: r.items, threads, sig }));
            } else setFailed(true);
          })
          .catch(() => {
            if (alive.current) setFailed(true);
          });
      usePoll(() => (active ? load() : undefined), CHAT_POLL_MS, [botId, active, topic]);
      return { items: data ? data.items : null, threads: data ? data.threads : {}, failed, reload: load };
    }

    // --- threads (PLAN-0.10): a reply to a message, talked over beside the chat --------------------

    /** The thread a message is in: the one it was put into (0.9), else the root it names (a root of 0.9 names itself), else ''. */
    const threadOfMsg = (m) => str(m?.movedTo) || (str(m?.topic) && str(m.topic) !== str(m?.id) ? str(m.topic) : '');
    /** A message is a reply inside thread `root` (put there, or written there), not the root itself. */
    const inThread = (m, root) => Boolean(root) && m?.id !== root && (m?.topic === root || m?.movedTo === root);
    /** Markdown as a line of plain text, for a preview: no emphasis marks, headings, list markers or link targets. */
    const plainPreview = (text) =>
      str(text)
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/^\s{0,3}(?:#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+)/gm, '')
        .replace(/(\*\*|__|~~|`)/g, '')
        .replace(/(^|[\s(])[*_](\S[^*_]*?)[*_](?=[\s).,!?:;，。！？：；]|$)/g, '$1$2')
        .replace(/\s+/g, ' ')
        .trim();
    /** A short excerpt of a message for a quote or a label. */
    const excerpt = (text, n = 48) => {
      const line = plainPreview(str(text).split('\n').find((l) => plainPreview(l) !== '') ?? '');
      return [...line].length > n ? `${[...line].slice(0, n - 1).join('').trimEnd()}…` : line;
    };
    /** One thread's summary as the Host gives it (PLAN-0.10 §7.2), or null. */
    const summaryOf = (threads, rootId) => {
      const s = threads && typeof threads === 'object' ? threads[rootId] : null;
      return s && typeof s === 'object' ? s : null;
    };
    /**
     * A chat and its threads. The Host lists the chat as it was said (`items`: a reply in a thread
     * among the rest, with the message it quotes) and a summary per thread (`threads`). `main`: every
     * message in order; per root: its replies known here and the Host's summary.
     */
    function threadIndex(items, threads = {}) {
      const byId = new Map();
      for (const m of items) if (m && m.id != null) byId.set(m.id, m);
      const roots = new Map();
      const rootOf = (id) => {
        let r = roots.get(id);
        if (!r) {
          r = { root: byId.get(id), replies: [], summary: summaryOf(threads, id) };
          roots.set(id, r);
        }
        return r;
      };
      const main = [];
      for (const m of items) {
        if (!m) continue;
        main.push(m);
        const home = threadOfMsg(m);
        if (home && home !== m.id) {
          // What bots said to each other about a thread's tasks is not counted as a reply.
          if (!isTraffic(m)) rootOf(home).replies.push(m);
          continue;
        }
        if (summaryOf(threads, m.id)) rootOf(m.id);
      }
      for (const r of roots.values()) r.replies.sort((a, b) => (toMs(a.at) || 0) - (toMs(b.at) || 0));
      // A thread whose replies all come right under its root (what bots say to each other aside) reads as the chat itself.
      const pos = new Map(main.map((m, i) => [m.id, i]));
      for (const [id, r] of roots) {
        const at = pos.get(id);
        let k = 0;
        let together = at !== undefined;
        for (let j = (at ?? main.length) + 1; together && j < main.length && k < r.replies.length; j += 1) {
          if (isTraffic(main[j])) continue;
          if (main[j].id !== r.replies[k].id) together = false;
          else k += 1;
        }
        r.together = together && k === r.replies.length;
      }
      return { byId, roots, main };
    }
    /**
     * What a thread's bar shows: how many replies, the latest one (`{from, text, at}`), how many of the
     * bot's replies are unread, whether it is answering now, and its tasks. The Host's summary, with the
     * replies sent from here that it has not counted yet.
     */
    function threadFacts(r) {
      const s = r?.summary ?? {};
      const replies = r?.replies ?? [];
      const latestHere = replies[replies.length - 1] ?? null;
      const hostLast = s.last && typeof s.last === 'object' ? { ...s.last, at: s.lastAt } : null;
      const hostAt = Number(s.lastAt) || 0;
      const last = latestHere && (toMs(latestHere.at) || 0) >= hostAt ? latestHere : hostLast;
      const count = Math.max(Number(s.count) || 0, replies.length);
      const tickets = Array.isArray(s.tickets) ? s.tickets.filter((row) => row && typeof row.id === 'string') : [];
      return { count, last, lastAt: Math.max(hostAt, toMs(latestHere?.at) || 0), unread: Math.max(0, Number(s.unread) || 0), running: s.running === true, answering: s.answering === true, tickets };
    }
    /**
     * The message a reply in a thread quotes (Bots 0.10): the Host's `quote`, else as the Host picks it
     * from what is here (one sent from here): the message the person replied to, a bot's the person's
     * latest message of the thread before it, else the thread's root. Null for a message of the chat itself.
     */
    function quoteFor(m, index) {
      if (m?.quote && typeof m.quote === 'object' && m.quote.id != null) return m.quote;
      const root = threadOfMsg(m);
      if (!root) return null;
      let target = str(m.replyTo) ? index.byId.get(m.replyTo) : null;
      if (!target && m.from !== 'user') {
        for (const x of index.roots.get(root)?.replies ?? []) {
          if (x.id === m.id) break;
          if (x.from === 'user' && x.kind === 'user') target = x;
        }
      }
      target = target || index.byId.get(root);
      return target ? { id: target.id, from: target.from, text: str(target.text), ...(str(target.who) ? { who: str(target.who) } : {}) } : null;
    }
    /**
     * Whether a message of the chat shows its quote: a reply the person picked always does; any other
     * message of a thread does unless the message above it is of the same thread (or is its root).
     */
    function chatQuote(m, prev, index) {
      const root = threadOfMsg(m);
      if (!root) return null;
      const picked = m.from === 'user' && (str(m.replyTo) !== '' || (str(m.topic) !== '' && str(m.topic) !== str(m.id)));
      if (!picked && prev && (threadOfMsg(prev) || prev.id) === root) return null;
      return quoteFor(m, index);
    }


    /** A first chat: the bot's bio and three opening messages to start from. */
    function ChatEmpty({ t, bot, onPick }) {
      const primary = bot.role === 'primary' || bot.id === store.state?.primaryId;
      const ids = primary ? ['p1', 'p2', 'p3'] : ['b1', 'b2', 'b3'];
      return h(
        'div',
        { 'data-dsh-bots-chat-empty': true, style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '48px 20px 20px', textAlign: 'center', maxWidth: 560, margin: '0 auto' } },
        h(Avatar, { avatar: bot.avatar, name: bot.name, size: 56, ring: primary }),
        h('div', { style: { fontWeight: 700, fontSize: 16 } }, t('chatEmptyTitle', { name: bot.name })),
        h('div', { style: { fontSize: SMALL, color: C.muted, lineHeight: 1.6 } }, bot.bio || t('chatEmptyBody')),
        h(
          'div',
          { style: { display: 'flex', flexDirection: 'column', gap: 8, width: '100%', marginTop: 8 } },
          ids.map((id) =>
            h(
              'button',
              { key: id, type: 'button', className: 'dshb-row', 'data-dsh-bots-suggestion': id, onClick: () => onPick(t(`suggest_${id}`)), style: { border: `1px solid ${C.border1}`, background: C.layer1, padding: '10px 14px', justifyContent: 'space-between' } },
              h('span', { style: { fontSize: SMALL } }, t(`suggest_${id}`)),
              h('span', { style: { color: C.faint, display: 'inline-flex' } }, Icon.arrow(12)),
            ),
          ),
        ),
      );
    }

    /**
     * Keep a scrolling thread at its bottom while the reader is there: when a message arrives, and when
     * something already shown grows later (a link card or picture loading, the "working" line appearing).
     * Scrolled up to read, the reader is left alone; `stick()` brings them back (after they send).
     */
    function useStickToBottom(lastKey) {
      const box = useRef(null);
      const content = useRef(null);
      const pinned = useRef(true);
      const lastTop = useRef(0);
      const toBottom = () => {
        const el = box.current;
        if (el) {
          el.scrollTop = el.scrollHeight;
          lastTop.current = el.scrollTop;
        }
      };
      useEffect(() => {
        if (pinned.current) toBottom();
      }, [lastKey]);
      useEffect(() => {
        if (typeof ResizeObserver !== 'function' || !content.current) return undefined;
        const ro = new ResizeObserver(() => {
          if (pinned.current) toBottom();
        });
        ro.observe(content.current);
        return () => ro.disconnect();
      }, [content.current]);
      // Only the reader scrolling up lets go of the bottom: the browser nudging the view as content grows
      // (scroll anchoring) can land before the resize is seen, and must not.
      const onScroll = (e) => {
        const el = e.currentTarget;
        if (el.scrollHeight - el.scrollTop - el.clientHeight < 80) pinned.current = true;
        else if (el.scrollTop < lastTop.current) pinned.current = false;
        lastTop.current = el.scrollTop;
      };
      const stick = () => {
        pinned.current = true;
        toBottom();
      };
      return { box, content, onScroll, stick };
    }

    // --- a bot's question (Harness's ask_user_question), answered here --------------------------

    /** The questions waiting in one conversation (state `asks`), oldest first. */
    const asksIn = (sessionId) => (sessionId && Array.isArray(store.state?.asks) ? store.state.asks.filter((a) => a && typeof a.id === 'string' && a.sessionId === sessionId && Array.isArray(a.questions)) : []);
    const NO_PICK = { selected: [], custom: '' };

    /**
     * A bot's question at the bottom of its chat or task. One single-choice question is answered by a
     * click on an option; several questions, or a multiple choice, are ticked and submitted. "Other"
     * takes your own words. An approval or a plan review is answered in the conversation.
     */
    function AskCard({ t, ask, env, onAnswered }) {
      const [picks, setPicks] = useState({});
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState('');
      const name = botName(t, ask.botId);
      const questions = ask.questions.filter((q) => q && typeof q.id === 'string');
      const quick = !ask.native && questions.length === 1 && !questions[0].multiSelect;
      const pickOf = (q) => picks[q.id] ?? NO_PICK;
      const change = (q, fn) => setPicks((all) => ({ ...all, [q.id]: { ...(all[q.id] ?? NO_PICK), ...fn(all[q.id] ?? NO_PICK) } }));
      const item = (q, p) => ({ id: q.id, selected: p.selected, ...(p.custom.trim() ? { custom: p.custom.trim() } : {}) });
      const complete = questions.every((q) => pickOf(q).selected.length > 0 || pickOf(q).custom.trim() !== '');
      const post = (answers) => {
        if (busy) return;
        setBusy(true);
        setError('');
        postJson(`asks/${encodeURIComponent(ask.id)}/answer`, { answers })
          .then((r) => {
            if (r?.ok) {
              onAnswered?.();
              void refreshState();
            } else setError(str(r?.reason) || t('askFailed'));
          })
          .finally(() => setBusy(false));
      };
      const submit = () => (complete ? post(questions.map((q) => item(q, pickOf(q)))) : undefined);
      // A tool waiting for approval (Bots 0.17.2): allowed once or rejected here, or in the conversation.
      const approval = ask.approval && typeof ask.approval === 'object' ? ask.approval : null;
      const decide = (outcome) => {
        if (busy) return;
        setBusy(true);
        setError('');
        postJson(`asks/${encodeURIComponent(ask.id)}/answer`, { outcome })
          .then((r) => {
            if (r?.ok) {
              onAnswered?.();
              void refreshState();
            } else setError(str(r?.reason) || t('askFailed'));
          })
          .finally(() => setBusy(false));
      };
      const approvalText = (q) => str(approval?.display?.[langOf(t)]) || str(approval?.display?.en) || str(q.question);
      const choose = (q, label) => {
        if (quick) return post([{ id: q.id, selected: [label] }]);
        change(q, (p) => (q.multiSelect ? { selected: p.selected.includes(label) ? p.selected.filter((x) => x !== label) : [...p.selected, label] } : { selected: [label], custom: '' }));
      };
      const option = (q, o) => {
        const on = !quick && pickOf(q).selected.includes(o.label);
        return h(
          'button',
          {
            key: o.label,
            type: 'button',
            className: 'dshb-row',
            disabled: busy,
            onClick: () => choose(q, o.label),
            'data-dsh-bots-ask-option': o.label,
            ...(quick ? {} : { role: q.multiSelect ? 'checkbox' : 'radio', 'aria-checked': on }),
            style: { alignItems: 'flex-start', gap: 9, padding: '7px 10px', border: `1px solid ${on ? C.label : C.border1}`, background: on ? tint(C.label, 8) : C.layer1, opacity: busy ? 0.6 : 1 },
          },
          quick ? null : h('span', { style: { width: 14, height: 14, marginTop: 2, flex: 'none', borderRadius: q.multiSelect ? 4 : '50%', border: `1.5px solid ${on ? C.label : C.border}`, background: on ? C.label : 'transparent', color: C.onLabel, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' } }, on && q.multiSelect ? Icon.check(10) : null),
          h('span', { style: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 } }, h('span', { style: { fontWeight: 600, fontSize: SMALL } }, str(o.label)), o.description ? h('span', { style: { fontSize: TINY, color: C.muted } }, str(o.description)) : null),
        );
      };
      const other = (q) => {
        const p = pickOf(q);
        const hasOptions = Array.isArray(q.options) && q.options.length > 0;
        const send = () => (p.custom.trim() ? post([item(q, { selected: [], custom: p.custom })]) : undefined);
        return h(
          'div',
          { style: { display: 'flex', gap: 6, alignItems: 'center' } },
          h(Input, {
            value: p.custom,
            disabled: busy,
            placeholder: hasOptions ? t('askOtherPlaceholder') : t('askFreePlaceholder'),
            'aria-label': hasOptions ? t('askOtherPlaceholder') : t('askFreePlaceholder'),
            'data-dsh-bots-ask-other': q.id,
            onChange: (e) => change(q, () => ({ custom: e.target.value, ...(q.multiSelect ? {} : { selected: [] }) })),
            onKeyDown: (e) => {
              if (e.key === 'Enter' && !e.isComposing && !e.nativeEvent?.isComposing) {
                e.preventDefault();
                if (quick) send();
                else submit();
              }
            },
            style: { height: 30, fontSize: SMALL },
          }),
          quick ? h(Btn, { kind: 'primary', size: 'sm', icon: Icon.send(13), title: t('send'), disabled: busy || !p.custom.trim(), onClick: send, 'data-dsh-bots-ask-send': q.id }) : null,
        );
      };
      return h(
        'div',
        { className: 'dshb-card dshb-fade', 'data-dsh-bots-ask': ask.id, 'data-native': ask.native ? true : undefined, style: { borderColor: tint(C.warn, 55), display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 8 } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: TINY, fontWeight: 600, color: C.warn } }, Icon.question(13), t(approval ? 'askApprovalTitle' : ask.native ? 'askNativeTitle' : 'askTitle', { name })),
        questions.map((q) =>
          h(
            'div',
            { key: q.id, 'data-dsh-bots-ask-question': q.id, style: { display: 'flex', flexDirection: 'column', gap: 6 } },
            q.header ? h('div', null, h(Badge, { color: C.label }, str(q.header))) : null,
            h('div', { style: { fontWeight: 600, fontSize: FONT, wordBreak: 'break-word' } }, approval ? approvalText(q) : str(q.question)),
            approval && str(approval.tool) ? h('div', { 'data-dsh-bots-approval-tool': approval.tool, style: { fontSize: TINY, color: C.muted } }, t('askApprovalTool', { tool: str(approval.tool) })) : null,
            q.detail ? h(Clamp, { t, text: q.detail, lines: 6, style: { fontSize: SMALL, color: C.muted } }) : null,
            ask.native ? null : q.multiSelect ? h('div', { style: { fontSize: TINY, color: C.faint } }, t('askMulti')) : null,
            ask.native || !Array.isArray(q.options) || q.options.length === 0 ? null : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } }, q.options.filter((o) => o && typeof o.label === 'string').map((o) => option(q, o))),
            ask.native ? null : other(q),
          ),
        ),
        ask.continued ? h('div', { style: { fontSize: TINY, color: C.muted } }, t('askContinued', { name })) : null,
        ask.native
          ? h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
              h('span', { style: { fontSize: SMALL, color: C.muted, flex: 1, minWidth: 160 } }, t(approval ? 'askApprovalHint' : 'askNativeHint')),
              approval ? h(Btn, { size: 'sm', disabled: busy, onClick: () => decide('rejected'), 'data-dsh-bots-approval-reject': ask.id }, t('approvalReject')) : null,
              approval ? h(Btn, { kind: 'primary', size: 'sm', disabled: busy, onClick: () => decide('allowed-once'), 'data-dsh-bots-approval-allow': ask.id }, t('approvalAllowOnce')) : null,
              env?.canOpen?.()
                ? h(Btn, { icon: Icon.chat(14), size: 'sm', 'data-dsh-bots-ask-open': ask.sessionId, onClick: () => (env.openSession?.(ask.sessionId) === true ? undefined : setError(t('openFailed'))) }, t('openConversation'))
                : null,
            )
          : null,
        !quick && !ask.native ? h('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, h(Btn, { kind: 'primary', size: 'sm', disabled: busy || !complete, onClick: submit, 'data-dsh-bots-ask-submit': ask.id }, t('askSubmit'))) : null,
        error ? h('div', { 'data-dsh-bots-ask-error': true, style: { fontSize: TINY, color: C.error } }, error) : null,
      );
    }
    /** The waiting questions of one conversation, above its composer. */
    const AskCards = ({ t, sessionId, env, onAnswered }) => {
      const list = asksIn(sessionId);
      return list.length ? h('div', { 'data-dsh-bots-asks': list.length, className: 'dshb-scroll', style: { maxHeight: '45vh' } }, list.map((a) => h(AskCard, { key: a.id, t, ask: a, env, onAnswered }))) : null;
    };

    /** A chat's messages with the ones being sent from here (`local`) that the Host has not listed yet. */
    function mergeLocal(items, local) {
      if (!Array.isArray(items)) return items;
      if (!local.length) return items;
      const ids = new Set(items.map((m) => m?.id));
      const extra = local.filter((m) => !ids.has(m.id));
      return extra.length ? [...items, ...extra] : items;
    }
    /** The line above a composer naming the message a reply answers, with a way to drop it. */
    function QuoteBar({ t, m, onCancel, attr = 'data-dsh-bots-quote' }) {
      const who = party(t, m.from);
      return h(
        'div',
        { [attr]: m.id, className: 'dshb-quote' },
        h('span', { style: { color: C.label, display: 'inline-flex', flex: 'none' } }, Icon.back(12)),
        h('span', { style: { fontWeight: 600, flex: 'none' } }, t('replyingTo', { name: who.name })),
        h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: C.muted } }, excerpt(m.text, 80)),
        h('button', { type: 'button', className: 'dshb-link', [`${attr}-cancel`]: m.id, title: t('cancelReply'), 'aria-label': t('cancelReply'), onClick: onCancel, style: { display: 'inline-flex', color: C.muted, flex: 'none' } }, Icon.close(12)),
      );
    }

    function ComposerLinkPreview({ t, text }) {
      const url = linksIn(useDebounced(text, 400))[0];
      return url && !oaaOrigin(url) ? h('div', { 'data-dsh-bots-composer-preview': url, style: { marginBottom: 8, maxHeight: 260, overflow: 'auto' } }, h(LinkCard, { t, url })) : null;
    }

    /** Keep draft updates, including IME preedit, out of the message list and task reports. */
    function MessageComposer({ t, env, toast, kind, id = true, scope, placeholder, input, draftRef, workspaceDraft, quote, onCancelQuote, sending, onSend }) {
      const [text, setText] = useState('');
      const att = useAttachments(t, toast);
      const dropper = useImageDrop(att);
      // The suggestions in an empty chat can fill the draft from outside the composer.
      useEffect(() => {
        if (!draftRef) return;
        draftRef.current = setText;
        return () => { draftRef.current = null; };
      }, [draftRef]);
      const ownInput = useRef(null);
      const field = input ?? ownInput;
      useEffect(() => {
        if (!workspaceDraft) return;
        workspaceDraft.current = (path, prompt) => {
          if (sending) {
            toast?.(t('wsBusy'), 'error');
            return false;
          }
          if (path && !att.files.includes(path) && att.files.length >= MAX_ATTACH) {
            toast?.(t('filesMax', { n: MAX_ATTACH }), 'error');
            return false;
          }
          if (path) att.addFile(path);
          if (prompt) setText((before) => (before ? before + '\n\n' : '') + prompt);
          const el = field.current;
          el?.focus?.();
          if (prompt && el) requestAnimationFrame(() => {
            if (field.current === el && document.activeElement === el) {
              el.setSelectionRange(el.value.length, el.value.length);
              el.scrollTop = el.scrollHeight;
            }
          });
          return true;
        };
        return () => { workspaceDraft.current = null; };
      }, [workspaceDraft, att.files, sending, t, toast, field]);
      const chat = kind === 'chat';
      const thread = kind === 'thread';
      const prefix = chat ? 'data-dsh-bots-' : `data-dsh-bots-${kind}-`;
      const size = thread ? 32 : 34;
      const body = text.trim();
      const canSend = (body !== '' || att.images.length > 0 || att.files.length > 0) && !att.busy && !sending;
      // Chat and thread sends clear at once; a task keeps the draft until the Host accepts it.
      const clear = () => {
        setText('');
        att.clear();
      };
      const send = () => {
        if (canSend) onSend(body, att.images, att.files, clear);
      };
      const box = h(
        'div',
        { className: 'dshb-composer', 'data-dsh-bots-composer-box': chat || undefined, ...dropper.box },
        quote ? h(QuoteBar, { t, m: quote, onCancel: onCancelQuote, attr: `${prefix}quote` }) : null,
        h(AttachStrip, { t, att }),
        h(FilePicker, { t, att, env, scope, attr: kind }),
        h(
          'div',
          { style: { display: 'flex', alignItems: 'flex-end', gap: 8 } },
          h(AttachButton, { t, att, attr: kind, size }),
          h(FileButton, { t, att, attr: kind, size }),
          h('textarea', {
            [`${prefix}composer`]: id,
            ref: field,
            value: text,
            rows: Math.min(chat ? 8 : 6, text.split('\n').length),
            'aria-label': kind === 'ticket' ? t('taskMessageLabel') : kind === 'need' ? t('needMessageLabel') : undefined,
            placeholder,
            onChange: (e) => setText(e.target.value),
            onPaste: dropper.onPaste,
            onKeyDown: (e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !e.nativeEvent?.isComposing) {
                e.preventDefault();
                send();
              } else if (e.key === 'Escape' && quote) {
                e.stopPropagation?.();
                onCancelQuote();
              }
            },
            style: { flex: 1, minWidth: kind === 'ticket' ? undefined : 0, minHeight: thread ? 30 : 32, maxHeight: chat ? 200 : 160, resize: 'none', border: 'none', outline: 'none', background: 'transparent', color: C.primary, font: 'inherit', fontSize: FONT, lineHeight: 1.5, padding: thread ? '5px 8px' : '6px 8px' },
          }),
          h(Btn, { kind: 'primary', icon: Icon.send(thread ? 14 : 15), title: t('send'), disabled: !canSend, onClick: send, [`${prefix}send`]: id, style: { borderRadius: thread ? 9 : 10, width: size, height: size } }),
        ),
      );
      return chat ? h(React.Fragment, null, h(ComposerLinkPreview, { t, text }), box) : box;
    }

    function ChatTab({ t, bot, env, toast, renderHeader }) {
      const { items: listed, threads, failed, reload } = useMessages(bot.id);
      const draftRef = useRef(null);
      // Messages sent from here: shown at once (queued), then the Host's own copy; a failed one stays to be sent again.
      const [local, setLocal] = useState([]);
      // The thread open beside the chat; the message the next one replies to (quoted above the composer).
      const [open, setOpen] = useState('');
      const [quote, setQuote] = useState(null);
      const input = useRef(null);
      // The quick poll may know before the state does that it started or stopped.
      const live = liveBot(bot);
      const running = live.status === 'running' || Boolean(live.activity);
      const items = mergeLocal(listed, local);
      const index = threadIndex(items ?? [], threads);
      const workspaceDraft = useRef(null);
      const outputs = useWorkspace(env, [...index.main].reverse(), bot.sessionId, workspaceDraft, 'chat');
      // A thread answering now, or work the bot handed itself: the chat shows the bot at work at its end, where the answer will be.
      const answering = !running && [...index.roots.values()].some((r) => threadFacts(r).answering);
      let ownWork = null;
      if (!running) {
        for (let i = index.main.length - 1; i >= 0 && !ownWork; i -= 1) {
          const m = index.main[i];
          if (selfTalk(m) && m.from === bot.id && m.kind === 'dm' && !messageReport(m)) ownWork = liveTask(messageTicket(m));
        }
      }
      const lastMain = index.main[index.main.length - 1];
      const thread = useStickToBottom(`${index.main.length}:${lastMain?.id ?? ''}:${running}:${answering}:${Boolean(ownWork)}`);
      const [topicBusy, setTopicBusy] = useState(false);
      // The chat the panel shows comes back to it when Harness closes the panel over a new topic.
      store.lastChat = bot.id;
      /** The Host listed these (the chat, or the open thread): its copies take over from what was sent from here. */
      const dropListed = (list) => {
        if (!Array.isArray(list) || !local.some((m) => !m.failed)) return;
        const ids = new Set(list.map((m) => m?.id));
        if (local.some((m) => !m.failed && ids.has(m.id))) setLocal((rows) => rows.filter((m) => m.failed || !ids.has(m.id)));
      };
      useEffect(() => dropListed(listed), [listed]);
      const openThread = (id) => {
        if (id) setOpen(id);
      };
      // Reply quotes the message above the composer, as a chat app does; what is sent then answers it in its thread.
      const replyTo = (m) => {
        setQuote(m);
        try {
          input.current?.focus?.();
        } catch {
          // Focus is a nicety.
        }
      };

      const startTopic = () => {
        setTopicBusy(true);
        // Starting a topic archives the last conversation, and Harness closes the panel over it: it comes back.
        store.rotatingAt = Date.now();
        postJson('topic/new', { id: bot.id })
          .then((r) => {
            if (r?.ok) {
              toast(t('newTopicDone', { name: bot.name || `@${bot.handle}` }));
              void reload();
              void refreshState();
            } else toast(r?.reason || t('actionFailed'), 'error');
          })
          .finally(() => {
            setTopicBusy(false);
            env.keepPanel?.(bot.id);
          });
      };
      /**
       * Send `body` to the chat, or with `replyTo` into a thread (`root`: the thread's root, when known):
       * it shows at once as queued, the Host's copy replaces it, and a failure stays with a way to send
       * again. Resolves `{ok, topic}` (the thread it went into, '' for the chat).
       */
      const sendText = (body, replyTo = '', again = '', root = '', imgs = [], files = []) => {
        const id = again || `local-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        const target = replyTo ? index.byId.get(replyTo) : null;
        // The thread it goes into (the Host says for sure): the pane's own, else the thread of the message it answers, else that message's.
        const topic = replyTo ? root || (target ? threadOfMsg(target) || target.id : replyTo) : '';
        const quoted = target ? { id: target.id, from: target.from, text: str(target.text), ...(str(target.who) ? { who: str(target.who) } : {}) } : null;
        const row = { id, local: true, pending: true, from: 'user', to: bot.id, chat: bot.id, kind: 'user', text: body, at: Date.now(), ...(topic ? { topic } : {}), ...(replyTo && replyTo !== topic ? { replyTo } : {}), ...(quoted ? { quote: quoted } : {}), ...(imgs.length ? { images: imgs } : {}), ...(files.length ? { files: files.map((name) => ({ name })) } : {}) };
        setLocal((list) => [...list.filter((m) => m.id !== id), row]);
        return postJson('send', { to: bot.id, text: body, ...(replyTo ? { replyTo } : {}), ...(imgs.length ? { images: imgs.map((i) => i.id) } : {}), ...(files.length ? { files } : {}) }).then((r) => {
          if (r?.ok) {
            const msg = r.message && typeof r.message === 'object' && r.message.id != null ? r.message : null;
            setLocal((list) => list.flatMap((m) => (m.id !== id ? [m] : msg ? [{ ...msg, pending: msg.pending ?? true, chat: msg.chat ?? bot.id }] : [])));
            void reload();
            void refreshState();
            return { ok: true, topic: msg ? str(msg.topic) || topic : topic };
          }
          setLocal((list) => list.map((m) => (m.id === id ? { ...m, pending: false, failed: true } : m)));
          toast(r?.reason || t('sendFailed'), 'error');
          return { ok: false, topic };
        });
      };
      const retry = (m) => {
        if (!m?.local) return;
        const root = threadOfMsg(m);
        // A message sent from here keeps its files as they were picked: a path in the conversation's folder, or a full one.
        void sendText(str(m.text), root ? str(m.replyTo) || root : '', m.id, root, imagesOf(m), filesOf(m).map((f) => f.name));
      };
      const send = (body, imgs, files, clear) => {
        const to = quote?.id ?? '';
        clear();
        setQuote(null);
        thread.stick();
        void sendText(body, to, '', '', imgs, files).then(() => thread.stick());
      };
      const fold = { index, onOpen: openThread };
      const actions = h(React.Fragment, null,
        outputs.button(t),
        h(Btn, { icon: Icon.plus(14), title: t('newTopicHint'), 'aria-label': t('newTopic'), disabled: running || topicBusy || !bot.sessionId,
          onClick: startTopic, 'data-dsh-bots-new-topic': 'chat' }, t('newTopic')));
      const content = h(
        'div',
        { className: 'dshb-chatwrap', 'data-dsh-bots-chat': bot.id, 'data-thread-open': open || undefined },
        h(
          ChatColumn,
          { t, scroller: thread.box },
          h(
            'div',
            {
              className: 'dshb-scroll',
              'data-dsh-bots-thread': bot.id,
              ref: thread.box,
              onScroll: thread.onScroll,
              style: { flex: 1, padding: '6px 24px' },
            },
            h(
              'div',
              { ref: thread.content },
              items === null
                ? h('div', { style: { padding: 24, color: C.faint, fontSize: SMALL, textAlign: 'center' } }, failed ? t('unavailable') : t('loading'))
                : h(MessageList, {
                    t, onPreview: outputs.preview, onArtifact: outputs.artifact,
                    items,
                    botId: bot.id,
                    fold,
                    onReply: replyTo,
                    onRetry: retry,
                    quoteOf: (m, prev) => chatQuote(m, prev, index),
                    onQuote: (m) => openThread(threadOfMsg(m) || m.id),
                    empty: h(ChatEmpty, { t, bot, onPick: (value) => draftRef.current?.(value) }),
                  }),
              running || answering || ownWork ? h('div', { style: { maxWidth: CHAT_WIDTH, margin: '0 auto' } }, h(WorkingRow, { t, bot, a: running ? live.activity : ownWork, attr: bot.id })) : null,
            ),
          ),
          h(
            'div',
            { style: { padding: '10px 24px 16px', borderTop: `1px solid ${C.border1}`, background: C.base, position: 'relative' } },
            h(
              'div',
              { style: { maxWidth: CHAT_WIDTH, margin: '0 auto' } },
              // Questions of its own conversation; a task's wait in the task.
              h(AskCards, { t, sessionId: bot.sessionId, env, onAnswered: () => void reload() }),
              h(MessageComposer, {
                t, env, toast, workspaceDraft, kind: 'chat', scope: `bot=${encodeURIComponent(bot.id)}`, placeholder: t('composer', { handle: bot.handle }),
                input, draftRef, quote, onCancelQuote: () => setQuote(null), onSend: send,
              }),
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: 6, marginTop: 7, fontSize: TINY, color: C.faint, flexWrap: 'wrap' } },
                h('span', null, t('composerHint')),
                h('span', { style: { flex: 1 } }),
                bot.topic ? h('span', { 'data-dsh-bots-topic': true, title: t('topicNow', { when: fmtAgo(t, bot.topic.startedAt), n: bot.topic.tasks, ctx: fmtNum(bot.topic.context) }) }, t('topicShort', { n: bot.topic.tasks, ctx: fmtNum(bot.topic.context) })) : null,
                env.canOpen() ? h('button', { type: 'button', className: 'dshb-link', style: { fontSize: TINY, display: 'inline-flex', alignItems: 'center', gap: 4 }, onClick: () => env.openBot(bot) }, Icon.open(11), t('fullTranscript')) : null,
              ),
            ),
          ),
        ),
        // Last in the tree: the thread beside the chat (over it when the panel is narrow).
        open
          ? h(ThreadPane, {
              key: open,
              t,
              env,
              bot,
              rootId: open,
              base: index,
              local,
              onClose: () => setOpen(''),
              onSend: sendText,
              onRetry: retry,
              toast,
              onSeen: () => void reload(),
              onListed: dropListed,
            })
          : null,
      );
      return h(React.Fragment, null, renderHeader(actions), content);
    }

    /**
     * One thread beside the chat (PLAN-0.10 §7.7): its root on top, the replies under it (and its tasks
     * while they run), and a composer whose messages go into this thread, answering its root or one of
     * its messages; a thread has no threads of its own. It polls the thread on its own, starting from
     * what the chat already knows, and tells the Host when its new replies have been read.
     */
    function ThreadPane({ t, bot, rootId, base, local, onClose, onSend, onRetry, onSeen, onListed, toast, env }) {
      const { items, threads, reload } = useMessages(bot.id, true, rootId);
      const [quote, setQuote] = useState(null);
      const seenAsked = useRef('');
      const known = base.roots.get(rootId);
      const fromBase = [base.byId.get(rootId), ...(known?.replies ?? [])].filter(Boolean);
      // What the thread lists, with what the chat already knew of it (sent from here, rows of 0.9) and what is being sent.
      const list = mergeLocal(mergeLocal(Array.isArray(items) && items.length ? items : fromBase, fromBase), local) ?? [];
      const root = list.find((m) => m?.id === rootId) ?? base.byId.get(rootId) ?? null;
      const seenIds = new Set();
      const replies = list
        .filter((m) => inThread(m, rootId) && !seenIds.has(m.id) && seenIds.add(m.id))
        .sort((a, b) => (toMs(a.at) || 0) - (toMs(b.at) || 0));
      const workspaceDraft = useRef(null);
      const outputs = useWorkspace(env, [...replies].reverse().concat(root), bot.sessionId, workspaceDraft, 'thread');
      const summary = Array.isArray(items) ? summaryOf(threads, rootId) : known?.summary ?? null;
      const facts = threadFacts({ summary, replies: [] });
      const stick = useStickToBottom(`${replies.length}:${replies[replies.length - 1]?.id ?? ''}`);
      useEffect(() => {
        if (Array.isArray(items)) onListed?.(items);
      }, [items]);
      // Open, on screen and loaded: its new replies are read (once per state of the thread).
      const seenKey = `${rootId}:${facts.lastAt}:${facts.unread}`;
      useEffect(() => {
        if (!Array.isArray(items) || facts.unread <= 0 || !visible() || seenAsked.current === seenKey) return;
        seenAsked.current = seenKey;
        void postJson('threads/seen', { bot: bot.id, root: rootId }).then(() => {
          void reload();
          onSeen?.();
        });
      }, [seenKey, items === null]);
      const send = (body, imgs, files, clear) => {
        const replyTo = quote?.id ?? rootId;
        clear();
        setQuote(null);
        stick.stick();
        void onSend(body, replyTo, '', rootId, imgs, files).then(() => {
          stick.stick();
          void reload();
        });
      };
      const count = replies.filter((m) => !isTraffic(m)).length;
      const pick = (m) => setQuote(m.id === rootId ? null : m);
      return h(
        ResizablePane,
        {
          kind: 'thread', t, className: 'dshb-threadpane dshb-fade',
          'data-dsh-bots-thread-pane': rootId,
          onKeyDown: (e) => {
            if (e.key === 'Escape' && !quote) onClose();
          },
        },
        h(
          'div',
          { className: 'dshb-threadhead' },
          h('span', { style: { color: C.label, display: 'inline-flex', flex: 'none' } }, Icon.chat(15)),
          h(
            'div',
            { style: { display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 } },
            h('span', { style: { fontWeight: 700, fontSize: SMALL } }, t('threadPaneTitle')),
            h('span', { 'data-dsh-bots-thread-title': true, style: { fontSize: TINY, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, root ? excerpt(root.text, 80) : ''),
          ),
          outputs.button(t),
          h('button', { type: 'button', className: 'dshb-btn dshb-btn-ghost dshb-btn-sm dshb-btn-icon', 'data-dsh-bots-thread-close': rootId, title: t('closeThread'), 'aria-label': t('closeThread'), onClick: onClose }, Icon.close(14)),
        ),
        facts.tickets.length ? h('div', { 'data-dsh-bots-thread-tasks': facts.tickets.length, style: { padding: '6px 10px', borderBottom: `1px solid ${C.border1}`, display: 'flex', flexDirection: 'column', gap: 2, maxHeight: '32%', overflow: 'auto' } }, facts.tickets.map((row) => h(TaskRow, { key: row.id, t, row }))) : null,
        h(
          'div',
          { className: 'dshb-scroll', 'data-dsh-bots-thread-body': rootId, ref: stick.box, onScroll: stick.onScroll, style: { flex: 1, padding: '4px 16px 12px' } },
          h(
            'div',
            { ref: stick.content },
            root ? h(MessageList, { t, onPreview: outputs.preview, onArtifact: outputs.artifact, items: [root], botId: bot.id, onReply: pick, onRetry, empty: null }) : null,
            h(
              'div',
              { className: 'dshb-threaddiv', 'data-dsh-bots-thread-count': count },
              h('span', { className: 'dshb-threaddiv-line' }),
              h('span', { style: { flex: 'none', maxWidth: '80%', textAlign: 'center' } }, count ? t(count === 1 ? 'threadReplyOne' : 'threadReplies', { n: count }) : t('threadEmpty')),
              h('span', { className: 'dshb-threaddiv-line' }),
            ),
            replies.length
              ? h(MessageList, {
                  t, onPreview: outputs.preview, onArtifact: outputs.artifact,
                  items: replies,
                  botId: bot.id,
                  onReply: pick,
                  onRetry,
                  movedIn: (m) => m.movedTo === rootId && m.id !== rootId,
                  // In the thread the root goes without saying: a reply quotes another message of it only.
                  quoteOf: (m) => {
                    const to = str(m.replyTo);
                    if (!to || to === rootId || m.from !== 'user') return null;
                    if (m.quote?.id === to) return m.quote;
                    const target = list.find((x) => x?.id === to);
                    return target ? { id: target.id, from: target.from, text: str(target.text), ...(str(target.who) ? { who: str(target.who) } : {}) } : null;
                  },
                  empty: null,
                })
              : null,
            facts.running ? h('div', { 'data-dsh-bots-thread-working': rootId, style: { fontSize: TINY, color: C.label, padding: '6px 0 0 40px' } }, t('threadRunning')) : null,
          ),
        ),
        h(
          'div',
          { style: { padding: '8px 12px 12px', borderTop: `1px solid ${C.border1}` } },
          h(MessageComposer, {
            t, env, toast, workspaceDraft, kind: 'thread', id: rootId, scope: `bot=${encodeURIComponent(bot.id)}`, placeholder: t('threadComposer'),
            quote, onCancelQuote: () => setQuote(null), onSend: send,
          }),
        ),
      );
    }

    function ActivityView({ t, bots }) {
      const { items, failed } = useMessages(null);
      const [filter, setFilter] = useState('');
      const shown = (items ?? []).filter((m) => !filter || m.from === filter || m.to === filter).slice().reverse();
      const names = threadNamesOf(items);
      return h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 12, padding: '18px 24px 12px', borderBottom: `1px solid ${C.border1}` } },
          h('span', { style: { width: 44, height: 44, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: C.layer2, color: C.label } }, Icon.activity(20)),
          h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { style: { fontWeight: 700, fontSize: 17 } }, t('activity')), h('div', { style: { fontSize: SMALL, color: C.muted } }, t('activitySub'))),
          h(
            'select',
            { className: 'dshb-input', value: filter, onChange: (e) => setFilter(e.target.value), style: { width: 200, height: 30, fontSize: SMALL }, 'aria-label': t('filterBot') },
            h('option', { value: '' }, t('allBots')),
            bots.map((b) => h('option', { key: b.id, value: b.id }, `${b.name} (@${b.handle})`)),
          ),
        ),
        h(
          'div',
          { className: 'dshb-scroll', 'data-dsh-bots-timeline': true, style: { flex: 1, padding: '8px 24px 24px' } },
          h(
            'div',
            { style: { maxWidth: 960, margin: '0 auto' } },
          items === null
            ? h('div', { style: { padding: 24, color: C.faint, fontSize: SMALL, textAlign: 'center' } }, failed ? t('unavailable') : t('loading'))
            : shown.length === 0
              ? h(Empty, { icon: Icon.activity(28), title: t('activityEmptyTitle'), body: t('activityEmptyBody') })
              : shown.map((m, i) => {
                  const from = party(t, m.from);
                  const to = party(t, m.to);
                  return h(
                    'div',
                    { key: m.id ?? i, 'data-dsh-bots-event': m.kind, style: { display: 'flex', gap: 12, padding: '12px 0', borderBottom: `1px solid ${C.border1}` } },
                    h(
                      'div',
                      { style: { position: 'relative', width: 40, height: 34, flex: 'none' } },
                      h('span', { style: { position: 'absolute', left: 0, top: 0 } }, h(PartyAvatar, { p: from, size: 30 })),
                      h('span', { style: { position: 'absolute', left: 21, top: 19, display: 'inline-flex', borderRadius: '50%', boxShadow: `0 0 0 2px ${C.base}` } }, h(PartyAvatar, { p: to, size: 17 })),
                    ),
                    h(
                      'div',
                      { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 } },
                      h(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: SMALL, flexWrap: 'wrap' } },
                        h('span', { style: { fontWeight: 600 } }, from.name),
                        h('span', { style: { color: C.faint, display: 'inline-flex' } }, Icon.arrow(11)),
                        h('span', { style: { fontWeight: 600 } }, to.name),
                        h(Badge, { color: m.kind === 'dm' ? C.label : m.kind === 'system' ? C.warn : C.muted }, t(`kind_${m.kind}`) || m.kind),
                        messageReport(m) ? h(ReportChip, { t, status: messageReport(m) }) : null,
                        messageNotice(m) ? h(StageChip, { t, stage: messageNotice(m) }) : null,
                        messageTicket(m) ? h('button', { type: 'button', className: 'dshb-link', 'data-dsh-bots-event-task': messageTicket(m), onClick: () => openTicket(messageTicket(m)), style: { fontSize: TINY } }, t('openTask')) : null,
                        m.via ? h(Badge, { color: CHANNEL_COLORS[m.via] ?? C.muted, 'data-dsh-bots-via': m.via }, m.from === 'user' && m.who ? `${channelName(m.via, t)} · ${str(m.who)}` : isChatThread(m.thread) ? threadName(t, m.thread, names) : channelName(m.via, t)) : null,
                        str(m.error) ? h(Badge, { color: C.error, 'data-dsh-bots-turn-failed': true, title: str(m.error) }, t('turnFailed')) : null,
                        m.notSent === true ? h(Badge, { color: C.warn, 'data-dsh-bots-not-sent': true, title: (Array.isArray(m.choices) ? m.choices.filter(isChatThread) : []).map((k) => threadName(t, k, names)).join(t('listSep')) }, t('notSent')) : null,
                        h('span', { style: { marginLeft: 'auto', color: C.faint, fontSize: TINY }, title: fmtDate(toMs(m.at)) }, fmtAgo(t, m.at)),
                      ),
                      h(Clamp, { t, text: m.kind === 'topic' ? t('topicDivider', { reason: t(`topicReason_${m.text}`) }) : str(m.text).trim() || deliveredOf(m).map((f) => str(f.name)).join(t('listSep')), lines: 3, style: { fontSize: SMALL, color: C.muted } }),
                    ),
                  );
                }),
          ),
        ),
      );
    }

    // --- tasks: the list, one task, a bot's open tasks, cards in the timeline ---------------

    const NEEDS_YOU = ['question', 'failed', 'stalled'];
    const FINISHED = ['done', 'stopped'];
    const STAGE_COLOR = { question: C.warn, failed: C.error, stalled: C.warn, queued: C.muted, working: C.ok, done: C.label, stopped: C.muted };
    const REPORT_STATUSES = ['progress', 'done', 'blocked', 'question'];
    const REPORT_COLOR = { progress: C.muted, done: C.ok, blocked: C.error, question: C.warn };
    /** Open tasks of a bot, from the polled counts. */
    const openTaskCount = (bot) => ['working', 'question', 'stalled', 'queued'].reduce((n, k) => n + (Number(bot?.tickets?.[k]) || 0), 0);
    const DONE_PAGE = 20;
    // A task whose conversation waits for your answer to its question (`asking`) needs you too.
    const groupOf = (row) => (row?.asking || NEEDS_YOU.includes(row?.stage) ? 'needs' : FINISHED.includes(row?.stage) ? 'done' : 'progress');
    const newestFirst = (a, b) => (toMs(b.updatedAt ?? b.createdAt) || 0) - (toMs(a.updatedAt ?? a.createdAt) || 0);
    const taskTitle = (t, row) => str(row?.title).trim() || t('untitledTask');
    const firstLine = (text) => (str(text).split('\n').find((l) => l.trim() !== '') ?? '').trim().slice(0, 120);
    /** The task a timeline message belongs to (a delegation, or a report on it), or ''. */
    function messageTicket(m) {
      const v = m?.ticket && typeof m.ticket === 'object' ? m.ticket.id : (m?.ticket ?? m?.ticketId);
      return typeof v === 'string' ? v : '';
    }
    /** The status of a worker's report on a timeline message, or ''. */
    function messageReport(m) {
      const v = m?.report && typeof m.report === 'object' ? m.report.status : (m?.report ?? m?.status);
      return REPORT_STATUSES.includes(v) ? v : '';
    }
    /** The stage a watchdog notice on a timeline message tells of (a task stuck, or failed for good), or ''. */
    const messageNotice = (m) => (m?.kind === 'dm' && messageTicket(m) && (m.status === 'stalled' || m.status === 'failed') ? m.status : '');
    function StageChip({ t, stage }) {
      if (!STAGE_COLOR[stage]) return null;
      return h(Badge, { color: STAGE_COLOR[stage], 'data-dsh-bots-stage': stage }, stage === 'working' ? h(StatusDot, { status: 'running', size: 6 }) : null, t(`stage_${stage}`));
    }
    /** A task's stage, or that it waits for your answer to its question. */
    const TaskChip = ({ t, row }) => (row?.asking ? h(Badge, { color: C.warn, 'data-dsh-bots-task-asking': row.id }, Icon.question(11), t(row.askingApproval ? 'approvalChip' : 'askingChip')) : h(StageChip, { t, stage: row?.stage }));
    const ReportChip = ({ t, status }) => (REPORT_COLOR[status] ? h(Badge, { color: REPORT_COLOR[status], 'data-dsh-bots-report': status }, t(`report_${status}`)) : null);
    /** Who asked for a task: you (also a card you handed to a bot on the board), or a bot (the dispatcher, or the bot of a parent task). */
    const requesterBot = (row) => {
      const r = row?.requester ?? {};
      return row?.board || r.kind === 'user' || typeof r.botId !== 'string' || !r.botId ? null : r.botId;
    };
    const requesterText = (t, row) => (requesterBot(row) ? t('askedBy', { name: botName(t, requesterBot(row)) }) : t('askedByYou'));
    const requesterName = (t, row) => (requesterBot(row) ? botName(t, requesterBot(row)) : t('you'));
    /** The chat a task came in from, as a badge (a scheduled run's task says so). */
    function viaBadge(t, via, who) {
      if (!via || typeof via !== 'string') return null;
      if (via === 'schedule') return h(Badge, { color: C.warn, 'data-dsh-bots-task-via': via }, t('trigger_schedule'));
      const label = via === 'panel' ? t('viaPanel') : via === 'board' ? t('viaBoard') : channelName(via, t);
      return h(Badge, { color: CHANNEL_COLORS[via] ?? C.muted, 'data-dsh-bots-task-via': via }, who ? `${label} · ${str(who)}` : label);
    }
    const BotFace = ({ id, size }) => {
      const b = botById(id);
      return b ? h(Avatar, { avatar: b.avatar, name: b.name || b.handle, size }) : h(PartyAvatar, { p: { kind: 'unknown' }, size });
    };
    const dotSep = () => h('span', { style: { color: C.faint } }, '·');

    // --- live status: what a bot's conversation or a task's does right now ------------------------

    /** Tool names (an MCP tool by its last part) by what the panel says they do; the Host sends the name and a short `detail`. */
    const ACT_TOOLS = [
      [/^(bash|pwsh|shell|sh|terminal|exec|run_command|execute_command)$/, 'run'],
      [/^(read|read_file|read_image|view|open_file|cat)$/, 'read'],
      [/^(edit|str_replace|str_replace_editor|str_replace_based_edit_tool|multi_edit|multiedit|apply_patch|patch|notebook_edit)$/, 'edit'],
      [/^(write|write_file|create_file)$/, 'write'],
      [/^(grep|glob|ls|find|search_files|list_files|list_directory|ripgrep)$/, 'find'],
      [/^bot_send_message$/, 'send'],
      [/^(?:bots_)?memory_search$/, 'memory'],
      [/^(?:bots_)?memory_(save|forget)$/, 'remember'],
      [/(^|_)search$|^websearch$/, 'search'],
      [/^(web_fetch|fetch|webfetch|browse|open_url)$/, 'fetch'],
      [/^ask_user_question$/, 'ask'],
      [/^generate_image$/, 'draw'],
      [/^(subagent|task|agent|wait_agent)$/, 'helper'],
      [/^(skill|load_skill)$/, 'skill'],
      [/^bot_reply$/, 'reply'],
      [/^bot_recall$/, 'recall'],
      [/^bot_(create|update|delete|list|ticket)$/, 'team'],
      [/^bot_schedule$/, 'schedule'],
      [/^(todo|todo_write|todowrite|plan)$/, 'plan'],
      [/^job_/, 'job'],
      [/^office_/, 'office'],
    ];
    /** Kinds of tool whose words name what they work on, when the Host sent it. */
    const ACT_DETAIL = new Set(['run', 'read', 'edit', 'write', 'find', 'search', 'fetch', 'helper', 'skill', 'memory', 'recall']);
    /** An activity as words: its dictionary key, the detail set off in it, and whether that detail is code. */
    function activityWords(a) {
      if (!a || typeof a !== 'object') return null;
      if (a.kind === 'writing') return { key: 'act_writing', detail: '' };
      if (a.kind !== 'tool') return { key: 'act_thinking', detail: '' };
      const tool = str(a.tool);
      const short = tool.toLowerCase().split('__').pop();
      const detail = str(a.detail).trim();
      const act = (ACT_TOOLS.find(([re]) => re.test(short)) ?? [null, 'tool'])[1];
      if (act === 'send') return detail.startsWith('@') ? { key: 'act_delegate', detail } : detail.startsWith('#') ? { key: 'act_followup', detail: detail.slice(1) } : { key: 'act_report', detail: '' };
      if (act === 'tool') return { key: 'act_tool', detail: tool.split('__').pop() || tool || '?', code: true };
      if (ACT_DETAIL.has(act)) return detail ? { key: `act_${act}`, detail, code: act === 'run' } : { key: `act_${act}_bare`, detail: '' };
      return { key: `act_${act}`, detail: '' };
    }
    /** The activity in plain words (a title, a row of text). */
    function activityLine(t, a) {
      const w = activityWords(a);
      return w ? t(w.key, { detail: w.detail }) : '';
    }
    /** The activity in words, its detail set off (a command in code type). */
    function ActivityWords({ t, a }) {
      const w = activityWords(a);
      if (!w) return null;
      if (!w.detail) return h('span', { 'data-dsh-bots-act': w.key }, t(w.key));
      const [before, after = ''] = t(w.key, { detail: '\u0000' }).split('\u0000');
      return h('span', { 'data-dsh-bots-act': w.key }, before, h('span', { className: w.code ? 'dshb-act-code' : 'dshb-act-detail' }, w.detail), after);
    }
    /** The Host's clock now, as far as this page can tell (its answers carry their time). */
    const hostNow = () => Date.now() + (Number.isFinite(store.skew) ? store.skew : 0);
    /** A running time as a timer reads: 42s, 1m 05s, 1h 02m. */
    function fmtElapsed(t, ms) {
      const sec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
      if (sec < 60) return t('elapsedS', { s: sec });
      if (sec < 3600) return t('elapsedM', { m: Math.floor(sec / 60), s: pad(sec % 60) });
      return t('elapsedH', { h: Math.floor(sec / 3600), m: pad(Math.floor(sec / 60) % 60) });
    }
    /** Re-render every second while `on`, so running times tick between polls. */
    function useTick(on) {
      const [, force] = useState(0);
      useEffect(() => {
        if (!on) return undefined;
        let id = null;
        try {
          id = setInterval(() => force((n) => n + 1), 1000);
          id?.unref?.();
        } catch {
          id = null;
        }
        return () => {
          if (id) clearInterval(id);
        };
      }, [on]);
    }
    /** The freshest activity of a bot's task conversations (with `ticket`), or null. */
    function botTaskActivity(botId) {
      let best = null;
      for (const [id, a] of Object.entries(liveTasks())) if (a && a.botId === botId && (!best || (Number(a.stepAt) || 0) > (Number(best.stepAt) || 0))) best = { ...a, ticket: id };
      return best;
    }
    /** The one-line live status: what it does now and for how long (`compact`: muted, for a row). */
    function LiveLine({ t, a, attr, style }) {
      useTick(Boolean(a));
      if (!a) return null;
      const now = hostNow();
      const time = fmtElapsed(t, now - (Number(a.stepAt) || now));
      // The words give way (an ellipsis); the time stays.
      return h(
        'span',
        { 'data-dsh-bots-live': attr ?? true, title: `${activityLine(t, a)} · ${time}`, className: 'dshb-live dshb-liveline', style },
        h('span', { className: 'dshb-liveline-words' }, h(ActivityWords, { t, a })),
        h('span', { className: 'dshb-live-time' }, `· ${time}`),
      );
    }
    /**
     * The working row of a chat or a task: the bot, what it does now (ticking), then the step and
     * the turn's time so far. Without an activity yet (an older Host, the first poll) it says the bot works.
     */
    function WorkingRow({ t, bot, a, attr }) {
      useTick(true);
      const now = hostNow();
      const name = bot ? bot.name || `@${bot.handle}` : '';
      return h(
        'div',
        { 'data-dsh-bots-working': attr ?? true, className: 'dshb-fade', style: { display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0 2px', minWidth: 0 } },
        h('div', { style: { width: 30, flex: 'none', display: 'flex', justifyContent: 'center' } }, bot ? h(Avatar, { avatar: bot.avatar, name, size: 24, working: true }) : null),
        h(
          'div',
          { style: { display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0, flex: 1, fontSize: SMALL } },
          name ? h('span', { style: { fontWeight: 650, color: C.primary, flex: 'none' } }, name) : null,
          a
            ? h(
                'span',
                { className: 'dshb-live', 'data-dsh-bots-live': 'working', style: { color: C.primary, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                h(ActivityWords, { t, a }),
                h('span', { className: 'dshb-live-time' }, ` · ${fmtElapsed(t, now - (Number(a.stepAt) || now))}`),
              )
            : h('span', { style: { color: C.muted } }, t('workingPlain')),
          h('span', { className: 'dshb-dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
          // The step and the turn's time, once they say more than the current activity's time does.
          a && (Number(a.steps) > 1 || (Number(a.stepAt) || 0) - (Number(a.startedAt) || 0) > 2000)
            ? h('span', { 'data-dsh-bots-live-total': true, style: { marginLeft: 'auto', paddingLeft: 12, flex: 'none', color: C.faint, fontSize: TINY, fontVariantNumeric: 'tabular-nums' } }, t('liveTotal', { n: Math.max(1, Number(a.steps) || 1), time: fmtElapsed(t, now - (Number(a.startedAt) || now)) }))
            : null,
        ),
      );
    }
    /** A working task's stage chip, alive: what its conversation does now and for how long. */
    function LiveChip({ t, a }) {
      useTick(Boolean(a));
      const now = hostNow();
      return h(
        'span',
        { 'data-dsh-bots-stage': 'working', 'data-dsh-bots-live': 'chip', title: `${t('stage_working')}: ${activityLine(t, a)}`, className: 'dshb-livechip' },
        h(StatusDot, { status: 'running', size: 6 }),
        h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 } }, h(ActivityWords, { t, a })),
        h('span', { className: 'dshb-live-time', style: { flex: 'none' } }, fmtElapsed(t, now - (Number(a.stepAt) || now))),
      );
    }

    /** Whether a task's own conversation opens from here: it has one, and Harness can open conversations. */
    const opensTask = (env, sessionId) => typeof sessionId === 'string' && sessionId !== '' && Boolean(env?.canOpen?.());
    /** A task's row or card, with a button beside it that opens the task's own conversation when it can. */
    function WithOpenTask({ t, env, toast, sessionId, id, children }) {
      if (!opensTask(env, sessionId)) return children;
      const open = (e) => {
        e?.stopPropagation?.();
        if (env.openSession?.(sessionId) !== true) toast?.(t('openFailed'), 'error');
      };
      return h('div', { className: 'dshb-taskopen' }, children, h(Btn, { kind: 'ghost', size: 'sm', icon: Icon.chat(13), title: t('openConversation'), onClick: open, 'data-dsh-bots-task-open': id, style: { flex: 'none' } }));
    }

    /** One task in a list: title and stage, then bot, who asked, where from and when, then the last report. With `env`, its conversation opens from beside it. */
    function TaskRow({ t, row, onOpen = openTicket, showBot = true, env, toast }) {
      const at = row.updatedAt ?? row.createdAt;
      const last = row.lastReport && typeof row.lastReport === 'object' ? row.lastReport : null;
      // While its conversation runs, the last line says what it does now.
      const live = row.stage === 'working' ? liveTask(row.id) ?? (row.activity && typeof row.activity === 'object' ? row.activity : null) : null;
      return h(WithOpenTask, { t, env, toast, sessionId: row.sessionId, id: row.id }, h(
        'button',
        { type: 'button', className: 'dshb-row', 'data-dsh-bots-task': row.id, 'data-stage': row.stage, onClick: () => onOpen(row.id), style: { alignItems: 'flex-start', padding: '9px 10px' } },
        showBot ? h('span', { style: { paddingTop: 1, display: 'inline-flex' } }, h(BotFace, { id: row.botId, size: 30 })) : null,
        h(
          'span',
          { style: { display: 'flex', flexDirection: 'column', gap: 3, flex: 1, minWidth: 0 } },
          h(
            'span',
            { style: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 } },
            h('span', { style: { fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0, flex: 1 } }, taskTitle(t, row)),
            h(TaskChip, { t, row }),
          ),
          h(
            'span',
            { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: TINY, color: C.muted, minWidth: 0, flexWrap: 'wrap' } },
            showBot ? h('span', { style: { fontWeight: 600, color: C.primary } }, botName(t, row.botId)) : null,
            showBot ? dotSep() : null,
            h('span', null, requesterText(t, row)),
            viaBadge(t, row.via),
            h('span', { style: { color: C.faint }, title: fmtDate(toMs(at)) }, fmtAgo(t, at)),
          ),
          live
            ? h(
                'span',
                { 'data-dsh-bots-task-live': row.id, style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: TINY, color: C.muted, minWidth: 0 } },
                h(StatusDot, { status: 'running', size: 6 }),
                h(LiveLine, { t, a: live, attr: row.id, style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }),
              )
            : last && str(last.preview).trim()
              ? h(
                  'span',
                  { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: TINY, color: C.muted, minWidth: 0 } },
                  h(ReportChip, { t, status: last.status }),
                  h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 } }, str(last.preview)),
                )
              : null,
        ),
      ));
    }
    const TaskList = ({ rows, children, attr }) =>
      h('div', { [attr ?? 'data-dsh-bots-task-list']: true, className: 'dshb-card', style: { padding: 4, display: 'flex', flexDirection: 'column', gap: 2 } }, rows, children ?? null);

    /** A task in a timeline or a tool card: title, the bot doing it and its stage; it opens the detail. */
    // Its seat (the panel, or a tool view) is subscribed to the store and re-renders it when the task loads.
    function TaskCard({ t, id, botId, title, stage, face, onOpen = openTicket, env, toast }) {
      usePoll(() => loadTicket(id), 10_000, [id]);
      const v = store.tickets.get(id)?.view ?? null;
      const bot = botById(v?.botId ?? botId) ?? (face && typeof face === 'object' && (face.name || face.handle) ? face : null);
      return h(WithOpenTask, { t, env, toast, sessionId: v?.sessionId, id }, h(
        'button',
        {
          type: 'button',
          className: 'dshb-row',
          'data-dsh-bots-task-card': id,
          title: t('openTask'),
          onClick: (e) => {
            e?.stopPropagation?.();
            onOpen(id);
          },
          style: { border: `1px solid ${C.border1}`, background: C.layer1, padding: '7px 10px', gap: 9, maxWidth: 560 },
        },
        h('span', { style: { width: 26, height: 26, borderRadius: 8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: tint(C.label, 14), color: C.label, flex: 'none' } }, Icon.tasks(14)),
        h(
          'span',
          { style: { display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0, flex: 1 } },
          h('span', { style: { fontWeight: 600, fontSize: SMALL, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, str(v?.title).trim() || str(title).trim() || t('untitledTask')),
          h(
            'span',
            { style: { display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: TINY, color: C.muted, minWidth: 0 } },
            bot ? h(Avatar, { avatar: bot.avatar, name: bot.name || bot.handle, size: 14 }) : null,
            h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, t('taskOf', { name: bot ? bot.name || `@${bot.handle}` : t('removedBot') })),
          ),
        ),
        h(StageChip, { t, stage: v?.stage ?? stage }),
        h('span', { style: { color: C.faint, display: 'inline-flex' } }, Icon.arrow(11)),
      ));
    }

    /** Every task: what needs you, what is moving, what finished lately. */
    function TasksView({ t, bots, focusBot = '', onOpen = openTicket }) {
      const [bot, setBot] = useState(focusBot);
      const [doneShown, setDoneShown] = useState(DONE_PAGE);
      useEffect(() => {
        setBot(focusBot);
      }, [focusBot]);
      // The newest 200 (the Host's page limit): open tasks are touched often, so they are near the top.
      const { data, failed } = useJson(`tickets?limit=200${bot ? `&bot=${encodeURIComponent(bot)}` : ''}`, STATE_POLL_MS);
      const items = (Array.isArray(data?.items) ? data.items : []).filter((r) => r && typeof r.id === 'string' && (!bot || r.botId === bot));
      // The polled list of what needs you fills in when the page is not loaded yet, or is longer than a page.
      const attention = (Array.isArray(store.state?.attention) ? store.state.attention : []).filter((r) => r && typeof r.id === 'string' && (!bot || r.botId === bot) && !items.some((x) => x.id === r.id));
      const all = [...items, ...attention];
      const groups = [
        { id: 'needs', title: t('tasksNeeds'), empty: t('tasksNeedsEmpty') },
        { id: 'progress', title: t('tasksProgress'), empty: t('tasksProgressEmpty') },
        { id: 'done', title: t('tasksDone'), empty: t('tasksDoneEmpty') },
      ].map((g) => ({ ...g, rows: all.filter((r) => groupOf(r) === g.id).sort(newestFirst) }));
      const doneCount = groups[2].rows.length;
      groups[2].rows = groups[2].rows.slice(0, doneShown);
      let body;
      if (!data && all.length === 0) body = h('div', { style: { padding: 24, color: C.faint, fontSize: SMALL, textAlign: 'center' } }, failed ? t('tasksUnavailable') : t('loading'));
      else if (all.length === 0) body = h(Empty, { icon: Icon.tasks(28), title: bot ? t('tasksEmptyBotTitle', { name: botName(t, bot) }) : t('tasksEmptyTitle'), body: t('tasksEmptyBody') });
      else {
        body = h(
          'div',
          { style: { display: 'flex', flexDirection: 'column', gap: 24 } },
          groups.map((g) =>
            h(
              'div',
              { key: g.id, 'data-dsh-bots-task-group': g.id, 'data-count': g.rows.length },
              h(
                Section,
                { title: [g.title, h('span', { key: 'n', style: { marginLeft: 6, fontWeight: 500, color: C.faint } }, g.id === 'done' ? doneCount : g.rows.length)] },
                g.rows.length === 0 ? h('div', { style: { fontSize: SMALL, color: C.faint, padding: '2px 2px 4px' } }, g.empty) : h(TaskList, { rows: g.rows.map((r) => h(TaskRow, { key: r.id, t, row: r, onOpen })) }),
                g.id === 'done' && doneCount > doneShown ? h('div', null, h(Btn, { size: 'sm', kind: 'ghost', onClick: () => setDoneShown((n) => n + DONE_PAGE), 'data-dsh-bots-tasks-more': true }, t('showMore'))) : null,
              ),
            ),
          ),
        );
      }
      return h(
        'div',
        { 'data-dsh-bots-tasks': true, style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 12, padding: '18px 24px 12px', borderBottom: `1px solid ${C.border1}` } },
          h('span', { style: { width: 44, height: 44, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: C.layer2, color: C.label } }, Icon.tasks(20)),
          h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { style: { fontWeight: 700, fontSize: 17 } }, t('tasks')), h('div', { style: { fontSize: SMALL, color: C.muted } }, t('tasksSub'))),
          h(
            'select',
            { className: 'dshb-input', value: bot, onChange: (e) => setBot(e.target.value), style: { width: 200, height: 30, fontSize: SMALL }, 'aria-label': t('filterBot'), 'data-dsh-bots-tasks-bot': true },
            h('option', { value: '' }, t('allBots')),
            bots.map((b) => h('option', { key: b.id, value: b.id }, `${b.name} (@${b.handle})`)),
          ),
        ),
        h('div', { className: 'dshb-scroll', style: { flex: 1, padding: '18px 24px 28px' } }, h('div', { style: { maxWidth: 900, margin: '0 auto' } }, body)),
      );
    }

    // --- needs: what the person asked for, one level above the tasks (Bots 0.11) ------------------

    const NEED_COLOR = { waiting: C.warn, working: C.ok, failed: C.error, done: C.label, stopped: C.muted, todo: C.muted };
    /** The board's column of a card (Bots 0.12): To do, In progress, what waits for you (a question, or it did not get done), Done; dropped ones fold away. */
    const needGroupOf = (r) => (r?.status === 'todo' ? 'todo' : r?.status === 'waiting' || r?.status === 'failed' ? 'needs' : r?.status === 'done' ? 'done' : r?.status === 'stopped' ? 'stopped' : 'working');
    const needIcon = (status) => (status === 'waiting' ? Icon.question(14) : status === 'failed' ? Icon.alert(14) : status === 'done' ? Icon.check(14) : status === 'stopped' ? Icon.stop(12) : status === 'todo' ? Icon.clock(14) : Icon.target(14));
    const needRows = (data) => (Array.isArray(data?.items) ? data.items : []).filter((r) => r && typeof r.id === 'string' && typeof r.status === 'string');
    const projectRows = (data) => (Array.isArray(data?.items) ? data.items : []).filter((p) => p && typeof p.id === 'string' && typeof p.key === 'string');
    /** A need's status as a badge; one in progress with several tasks says how many are done. */
    function NeedChip({ t, row }) {
      const color = NEED_COLOR[row?.status] ?? C.muted;
      const label = row?.status === 'working' && Number(row.total) > 1 ? t('needWorkingOf', { done: Number(row.done) || 0, total: Number(row.total) }) : t(`need_${row?.status ?? 'working'}`);
      return h(Badge, { color, 'data-dsh-bots-need-status': row?.status }, row?.status === 'working' ? h(StatusDot, { status: 'running', size: 6 }) : null, label);
    }
    /** A card's reference on the board (`OPC-12`), as a small chip. */
    const CardRef = ({ text, ...rest }) =>
      text ? h('span', { className: 'dshb-mono', ...rest, style: { fontSize: TINY, color: C.muted, padding: '0 5px', borderRadius: 5, border: `1px solid ${C.border1}`, background: C.layer2, flex: 'none', lineHeight: '17px', whiteSpace: 'nowrap' } }, text) : null;
    /** The cards a card in To do waits for (Bots 0.13), as its row lists them. */
    const afterList = (row) => (Array.isArray(row?.after) ? row.after : []).filter((x) => x && typeof x.id === 'string');
    /** Their references (`OPC-11, OPC-12`); `stuck`: only those that will not get done. */
    const afterRefs = (row, stuck = false) =>
      afterList(row)
        .filter((x) => !stuck || x.status === 'stopped' || x.status === 'failed')
        .map((x) => x.ref || str(x.title))
        .join(', ');
    /** Cards another card may wait for: not itself, not dropped, not already waited for. */
    const waitable = (rows, self, taken = []) => rows.filter((r) => r.id !== self && r.status !== 'stopped' && !taken.includes(r.id));
    const cardLabel = (r) => `${r.ref ? `${r.ref} · ` : ''}${str(r.title)}`;
    /** A repository's web address: `owner/repo` is on github.com, `host/owner/repo` on a GitHub Enterprise server (0.16). */
    const repoUrl = (repo) => (str(repo).split('/').length === 3 ? `https://${str(repo)}` : `https://github.com/${str(repo)}`);
    /** Where a card lives outside Bots (Bots 0.14): its GitHub issue, as a link. */
    const issueLinks = (row) => (Array.isArray(row?.links) ? row.links : []).filter((l) => l && l.kind === 'github' && typeof l.ref === 'string');
    const IssueLink = ({ link }) =>
      link.url
        ? h(ExtLink, { href: link.url, 'data-dsh-bots-need-issue': link.ref, style: { fontSize: TINY } }, link.ref)
        : h('span', { 'data-dsh-bots-need-issue': link.ref, className: 'dshb-mono', style: { fontSize: TINY, color: C.muted } }, link.ref);
    /** What dropping a card on a column does: start one in To do (or a dropped one), or mark one done; '' when it cannot go there. */
    const dropAction = (row, column) => {
      if (!row) return '';
      if (column === 'working' && (row.status === 'todo' || row.status === 'stopped')) return 'start';
      if (column === 'done' && row.status !== 'done' && row.status !== 'stopped') return 'done';
      return '';
    };
    /** The periods the board filters by: when a card was filed, in days of the person's own calendar. */
    const BOARD_PERIODS = ['today', 'week', 'month', 'lastMonth', 'custom'];
    /**
     * The days a period covers, as `{from, to}` in ms: `to` is the start of the day after the last one, so
     * the last day counts whole; 0 leaves that end open. A week starts on Monday. `custom` takes the two
     * days of a date input (`YYYY-MM-DD`, either may be empty; the wrong way round, they are swapped).
     */
    function periodRange(period, custom = {}, now = Date.now()) {
      const day = (y, m, d) => new Date(y, m, d).getTime();
      const at = new Date(now);
      const [y, m, d] = [at.getFullYear(), at.getMonth(), at.getDate()];
      if (period === 'today') return { from: day(y, m, d), to: day(y, m, d + 1) };
      if (period === 'week') {
        const monday = d - ((at.getDay() + 6) % 7);
        return { from: day(y, m, monday), to: day(y, m, monday + 7) };
      }
      if (period === 'month') return { from: day(y, m, 1), to: day(y, m + 1, 1) };
      if (period === 'lastMonth') return { from: day(y, m - 1, 1), to: day(y, m, 1) };
      if (period === 'custom') {
        const dayOf = (s, plus = 0) => {
          const x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(s));
          return x ? day(Number(x[1]), Number(x[2]) - 1, Number(x[3]) + plus) : 0;
        };
        const [first, last] = dayOf(custom.from) && dayOf(custom.to) && dayOf(custom.from) > dayOf(custom.to) ? [custom.to, custom.from] : [custom.from, custom.to];
        return { from: dayOf(first), to: dayOf(last, 1) };
      }
      return { from: 0, to: 0 };
    }
    /** What the board was last filtered by. Kept while the page is open, so coming back from a card finds the same list. */
    let boardFilters = { project: '', period: '', from: '', to: '', q: '', archived: false };
    /** One card on the board: its reference and title, how far it got, who works on it, the latest word. It can be dragged to another column. */
    function BoardCard({ t, row, onOpen, onDrag, action = null }) {
      const latest = row.latest && typeof row.latest === 'object' && str(row.latest.preview).trim() ? row.latest : null;
      const bots = (Array.isArray(row.bots) ? row.bots : []).filter((b) => typeof b === 'string').slice(0, 4);
      const when = row.status === 'done' && row.endedAt ? t('needDelivered', { when: fmtAgo(t, row.endedAt) }) : fmtAgo(t, row.updatedAt);
      const chip = row.status === 'waiting' || row.status === 'failed' || (row.status === 'working' && Number(row.total) > 1);
      return h(
        'div',
        {
          role: 'button',
          tabIndex: 0,
          className: 'dshb-card dshb-board-card',
          'data-dsh-bots-need': row.id,
          'data-status': row.status,
          draggable: Boolean(onDrag),
          onDragStart: (e) => {
            try {
              e.dataTransfer?.setData('text/plain', row.id);
              if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
            } catch {
              // The column knows the card from the state.
            }
            onDrag?.(row);
          },
          onDragEnd: () => onDrag?.(null),
          onClick: () => onOpen(row.id),
          onKeyDown: (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault?.();
              onOpen(row.id);
            }
          },
          style: { display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 12px', cursor: 'pointer', minWidth: 0 },
        },
        row.ref || chip || issueLinks(row).length
          ? h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flexWrap: 'wrap' } },
              h(CardRef, { text: row.ref, 'data-dsh-bots-need-ref': row.ref }),
              chip ? h(NeedChip, { t, row }) : null,
              // A click on the issue opens GitHub, not the card.
              issueLinks(row).map((l) => h('span', { key: l.ref, onClick: (e) => e.stopPropagation?.(), style: { marginLeft: 'auto' } }, h(IssueLink, { link: l }))),
            )
          : null,
        h('div', { style: { fontWeight: 600, lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere' } }, str(row.title).trim() || t('untitledTask')),
        latest
          ? h(
              'div',
              { 'data-dsh-bots-need-latest': latest.status, style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: TINY, color: C.muted, minWidth: 0 } },
              // A delivered card says "done" by its column.
              row.status === 'done' ? null : h(ReportChip, { t, status: latest.status }),
              h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 } }, latestText(t, latest)),
            )
          : null,
        Number(row.failed) > 0 && row.status !== 'failed' ? h('span', { 'data-dsh-bots-need-failed': row.failed, style: { fontSize: TINY, color: C.error } }, t('needSomeFailed', { n: Number(row.failed) })) : null,
        Number(row.stalled) > 0 && row.status === 'working' ? h('span', { 'data-dsh-bots-need-stalled': row.stalled, style: { fontSize: TINY, color: C.warn } }, t('needSomeStalled', { n: Number(row.stalled) })) : null,
        // A card in To do that waits for others (Bots 0.13): which, and whether it will start by itself.
        afterList(row).length
          ? h(
              'span',
              { 'data-dsh-bots-need-after': afterList(row).map((x) => x.ref || x.id).join(','), 'data-error': row.afterError ? true : undefined, title: row.afterError ? str(row.afterError) : undefined, style: { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: TINY, color: row.afterStuck || row.afterError ? C.warn : C.muted, minWidth: 0 } },
              Icon.clock(11),
              h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, row.afterError ? t('afterFailed', { reason: str(row.afterError) }) : row.afterStuck ? t('afterStuck', { refs: afterRefs(row, true) }) : t('afterWaiting', { refs: afterRefs(row) })),
            )
          : null,
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: TINY, color: C.muted, minWidth: 0, flexWrap: 'wrap' } },
          bots.length ? h('span', { 'data-dsh-bots-need-bots': bots.length, title: bots.map((b) => botName(t, b)).join('、'), style: { display: 'inline-flex', alignItems: 'center', gap: 2 } }, bots.map((b) => h(BotFace, { key: b, id: b, size: 16 }))) : null,
          bots.length === 1 ? h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 120 } }, botName(t, bots[0])) : null,
          viaBadge(t, row.via, row.who),
          h('span', { style: { color: C.faint, marginLeft: 'auto' }, title: fmtDate(toMs(row.updatedAt)) }, when),
          // What can be done to it from the list (an archived card: Restore), without opening it.
          action ? h('span', { onClick: (e) => e.stopPropagation?.(), onKeyDown: (e) => e.stopPropagation?.(), style: { display: 'inline-flex' } }, action) : null,
        ),
      );
    }
    /** One column of the board; while a card is dragged, the columns it may go to are marked, and dropping it there acts. */
    function BoardColumn({ t, col, rows, count, dragging, over, onOver, onDropCard, onOpen, onDrag, children }) {
      const action = dropAction(dragging, col.id);
      const lit = Boolean(action) && over === col.id;
      return h(
        'div',
        {
          'data-dsh-bots-need-group': col.id,
          'data-count': rows.length,
          'data-drop': action || undefined,
          onDragOver: (e) => {
            if (!action) return;
            e.preventDefault?.();
            if (over !== col.id) onOver(col.id);
          },
          onDragLeave: (e) => {
            if (e.currentTarget?.contains?.(e.relatedTarget)) return;
            if (over === col.id) onOver(null);
          },
          onDrop: (e) => {
            e.preventDefault?.();
            onOver(null);
            if (action) onDropCard(dragging, action);
          },
          style: {
            flex: '1 1 0',
            minWidth: 184,
            maxWidth: 420,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            padding: 8,
            borderRadius: 12,
            background: lit ? tint(C.label, 12) : C.layer1,
            border: `1px ${action ? 'dashed' : 'solid'} ${action ? tint(C.label, lit ? 80 : 45) : C.border1}`,
            transition: 'background .12s, border-color .12s',
          },
        },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 6, padding: '2px 4px', fontSize: SMALL, fontWeight: 600 } },
          h('span', { style: { color: NEED_COLOR[col.status] ?? C.muted, display: 'inline-flex' } }, needIcon(col.status)),
          col.title,
          h('span', { style: { fontWeight: 500, color: C.faint } }, count ?? rows.length),
          action ? h('span', { style: { marginLeft: 'auto', fontSize: TINY, fontWeight: 500, color: C.label } }, t(action === 'start' ? 'boardDropStart' : 'boardDropDone')) : null,
        ),
        rows.length === 0 ? h('div', { style: { fontSize: TINY, color: C.faint, padding: '4px 4px 8px', lineHeight: 1.5 } }, col.empty) : rows.map((r) => h(BoardCard, { key: r.id, t, row: r, onOpen, onDrag })),
        children ?? null,
      );
    }
    /**
     * The person files a card (Bots 0.12): a title, what it is about, its project, and who takes it, now or later.
     * Images and files go with it as with a message: pasted, dropped or picked, and files of the project's folder
     * (the dispatcher's without one) or anywhere by full path.
     */
    function CardForm({ t, bots, primaryId, projects, project, cards = [], env = null, toast, onClose, onCreated }) {
      const [title, setTitle] = useState('');
      const [description, setDescription] = useState('');
      const [pid, setPid] = useState(project && project !== 'none' ? project : '');
      const [who, setWho] = useState('');
      const [busy, setBusy] = useState(false);
      // A card that starts once another is done (Bots 0.13).
      const [after, setAfter] = useState('');
      const att = useAttachments(t, toast);
      const dropper = useImageDrop(att);
      const afterCard = cards.find((r) => r.id === after) ?? null;
      const front = bots.find((b) => b.id === primaryId) ?? null;
      const mates = bots.filter((b) => b.id !== primaryId);
      const blocked = busy || att.busy || !title.trim();
      const submit = (start) => {
        if (blocked) return;
        setBusy(true);
        const attached = { ...(att.images.length ? { images: att.images.map((i) => i.id) } : {}), ...(att.files.length ? { files: att.files } : {}) };
        void postJson('needs/create', { title: title.trim(), description, projectId: pid, assignee: who, start, ...(after && start ? { after: [after] } : {}), ...attached })
          .then((r) => {
            if (r && r.ok !== false) {
              if (r.startError) toast(t('cardNotStarted', { reason: r.startError }), 'error');
              else toast(start ? (after ? t('cardQueued', { ref: afterCard ? afterCard.ref || str(afterCard.title) : '' }) : t('cardStarted')) : t('cardFiled'));
              att.clear();
              onCreated?.(r);
              onClose();
            } else toast(r?.reason || t('actionFailed'), 'error');
          })
          .finally(() => setBusy(false));
      };
      return h(
        Modal,
        {
          title: t('newCard'),
          closeLabel: t('close'),
          width: 560,
          onClose,
          footer: [
            h(Btn, { key: 'c', onClick: onClose }, t('cancel')),
            // Waiting for another card is To do already: one button, which says when it starts.
            after ? null : h(Btn, { key: 'l', disabled: blocked, onClick: () => submit(false), 'data-dsh-bots-card-later': true }, t('cardLater')),
            h(Btn, { key: 's', kind: 'primary', disabled: blocked || !front, onClick: () => submit(true), 'data-dsh-bots-card-start': true }, afterCard ? t('cardStartAfter', { ref: afterCard.ref || str(afterCard.title) }) : t('cardStart')),
          ],
        },
        h(
          Field,
          { label: t('cardTitle') },
          h(Input, {
            value: title,
            maxLength: 80,
            autoFocus: true,
            placeholder: t('cardTitlePlaceholder'),
            'data-dsh-bots-card-title': true,
            onChange: (e) => setTitle(e.target.value),
            onKeyDown: (e) => {
              if (e.key === 'Enter' && !e.isComposing && !e.nativeEvent?.isComposing) submit(true);
            },
          }),
        ),
        h(Field, { label: t('cardDescription'), hint: t('cardDescriptionHint') }, h(TextArea, { value: description, rows: 6, maxLength: 20000, placeholder: t('cardDescriptionPlaceholder'), 'data-dsh-bots-card-description': true, onChange: (e) => setDescription(e.target.value), onPaste: dropper.onPaste })),
        h(
          Field,
          { label: t('cardAttachments'), hint: t('cardAttachmentsHint') },
          h(
            'div',
            { className: 'dshb-composer', 'data-dsh-bots-card-attachments': true, ...dropper.box },
            h(AttachStrip, { t, att }),
            h(FilePicker, { t, att, env, scope: `card=1${pid ? `&project=${encodeURIComponent(pid)}` : ''}`, attr: 'card', full: true }),
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 4 } }, h(AttachButton, { t, att, attr: 'card', size: 30 }), h(FileButton, { t, att, attr: 'card', size: 30 })),
          ),
        ),
        h(
          'div',
          { style: { display: 'flex', gap: 12, flexWrap: 'wrap' } },
          h(
            Field,
            { label: t('cardProject'), style: { flex: '1 1 200px' } },
            h(
              'select',
              { className: 'dshb-input', value: pid, onChange: (e) => setPid(e.target.value), 'data-dsh-bots-card-project': true },
              h('option', { value: '' }, t('noProject')),
              projects.map((p) => h('option', { key: p.id, value: p.id }, `${p.key} · ${p.name}`)),
            ),
          ),
          mates.length
            ? h(
                Field,
                { label: t('cardAssignee'), style: { flex: '1 1 200px' } },
                h(
                  'select',
                  { className: 'dshb-input', value: who, onChange: (e) => setWho(e.target.value), 'data-dsh-bots-card-assignee': true },
                  h('option', { value: '' }, t('cardToDispatcher', { name: front?.name ?? t('dispatcher') })),
                  mates.map((b) => h('option', { key: b.id, value: b.id }, `${b.name} (@${b.handle})`)),
                ),
              )
            : null,
        ),
        waitable(cards, '').length
          ? h(
              Field,
              { label: t('cardAfter'), hint: after ? t('cardAfterHint') : '' },
              h(
                'select',
                { className: 'dshb-input', value: after, onChange: (e) => setAfter(e.target.value), 'data-dsh-bots-card-after': true },
                h('option', { value: '' }, t('cardAfterNone')),
                waitable(cards, '').map((r) => h('option', { key: r.id, value: r.id }, cardLabel(r))),
              ),
            )
          : null,
        h('div', { style: { fontSize: TINY, color: C.faint, lineHeight: 1.5 } }, who ? t('cardDirectHint') : t('cardDispatcherHint')),
      );
    }
    /** The projects cards are filed under (Bots 0.12): list, add, change and remove them. */
    function ProjectsModal({ t, projects, env, toast, onClose, onChanged }) {
      const [editing, setEditing] = useState(null);
      const [form, setForm] = useState({ name: '', key: '', dir: '', repo: '', brief: '' });
      const [error, setError] = useState('');
      const [busy, setBusy] = useState(false);
      const [removing, setRemoving] = useState(null);
      const edit = (p) => {
        setEditing(p ?? {});
        setForm({ name: p?.name ?? '', key: p?.key ?? '', dir: p?.dir ?? '', repo: p?.repo ?? '', brief: p?.brief ?? '' });
        setError('');
      };
      const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
      // The Host's folder dialog (Bots 0.16), as in adding skills from a folder; typing the path still works.
      const canPick = typeof env?.pickDirectory === 'function' && env.canPickDirectory?.() !== false;
      const pickDir = () => {
        setError('');
        Promise.resolve()
          .then(() => env.pickDirectory())
          .then(
            (dir) => {
              if (typeof dir === 'string' && dir !== '') setForm((f) => ({ ...f, dir }));
            },
            () => setError(t('pickFailed')),
          );
      };
      const save = () => {
        if (busy || !form.name.trim()) return;
        setBusy(true);
        void postJson('projects/save', { project: { ...(editing?.id ? { id: editing.id } : {}), ...form } })
          .then((r) => {
            if (r && r.ok !== false) {
              toast(t('projectSaved'));
              setEditing(null);
              onChanged();
            } else setError(r?.reason || t('actionFailed'));
          })
          .finally(() => setBusy(false));
      };
      const remove = (p) =>
        postJson('projects/delete', { id: p.id }).then((r) => {
          if (r && r.ok !== false) {
            toast(t('projectRemoved', { n: Number(r.cards) || 0 }));
            onChanged();
          } else toast(r?.reason || t('actionFailed'), 'error');
        });
      const body = editing
        ? h(
            'div',
            { 'data-dsh-bots-project-form': editing.id ?? 'new', style: { display: 'flex', flexDirection: 'column', gap: 14 } },
            h(
              'div',
              { style: { display: 'flex', gap: 12, flexWrap: 'wrap' } },
              h(Field, { label: t('projectName'), style: { flex: '2 1 220px' } }, h(Input, { value: form.name, maxLength: 60, autoFocus: true, 'data-dsh-bots-project-name': true, onChange: set('name') })),
              h(Field, { label: t('projectKey'), style: { flex: '1 1 120px' } }, h(Input, { value: form.key, maxLength: 6, mono: true, placeholder: t('projectKeyAuto'), 'data-dsh-bots-project-key': true, onChange: set('key') })),
            ),
            h('div', { style: { fontSize: TINY, color: C.faint, marginTop: -8 } }, t('projectKeyHint')),
            h(
              Field,
              { label: t('projectDir'), hint: t('projectDirHint') },
              h(
                'div',
                { style: { display: 'flex', gap: 8 } },
                h(Input, { value: form.dir, mono: true, placeholder: '~/code/app', 'data-dsh-bots-project-dir': true, onChange: set('dir') }),
                canPick ? h(Btn, { icon: Icon.folder(13), onClick: pickDir, 'data-dsh-bots-project-pick': true }, t('chooseFolder')) : null,
              ),
            ),
            h(Field, { label: t('projectRepo'), hint: t('projectRepoHint') }, h(Input, { value: form.repo, mono: true, placeholder: t('projectRepoPlaceholder'), 'data-dsh-bots-project-repo': true, onChange: set('repo') })),
            h(Field, { label: t('projectBrief'), hint: t('projectBriefHint') }, h(TextArea, { value: form.brief, rows: 6, maxLength: 4000, placeholder: t('projectBriefPlaceholder'), 'data-dsh-bots-project-brief': true, onChange: set('brief') })),
            error ? h('div', { 'data-dsh-bots-project-error': true, style: { fontSize: SMALL, color: C.error } }, error) : null,
          )
        : h(
            'div',
            { 'data-dsh-bots-projects': projects.length, style: { display: 'flex', flexDirection: 'column', gap: 10 } },
            h('div', { style: { fontSize: SMALL, color: C.muted, lineHeight: 1.6 } }, t('projectsIntro')),
            projects.length === 0
              ? h('div', { style: { fontSize: SMALL, color: C.faint, padding: '8px 0' } }, t('projectsEmpty'))
              : projects.map((p) =>
                  h(
                    'div',
                    { key: p.id, className: 'dshb-card', 'data-dsh-bots-project': p.id, style: { display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px' } },
                    h(CardRef, { text: p.key }),
                    h(
                      'div',
                      { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 } },
                      h('span', { style: { fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, p.name),
                      h('span', { className: p.dir ? 'dshb-mono' : '', style: { fontSize: TINY, color: C.faint, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, [p.dir || t('projectNoDir'), p.repo ? `GitHub ${p.repo}` : ''].filter(Boolean).join(' · ')),
                    ),
                    h(Btn, { size: 'sm', icon: Icon.edit(12), onClick: () => edit(p), 'data-dsh-bots-project-edit': p.id }, t('edit')),
                    h(Btn, { size: 'sm', kind: 'ghost', icon: Icon.trash(12), title: t('projectRemove'), onClick: () => setRemoving(p), 'data-dsh-bots-project-remove': p.id }),
                  ),
                ),
          );
      return h(
        Modal,
        {
          title: editing ? (editing.id ? t('projectEditTitle', { key: editing.key }) : t('projectNew')) : t('projects'),
          closeLabel: t('close'),
          width: 560,
          onClose,
          footer: editing
            ? [h(Btn, { key: 'b', onClick: () => setEditing(null) }, t('cancel')), h(Btn, { key: 's', kind: 'primary', disabled: busy || !form.name.trim(), onClick: save, 'data-dsh-bots-project-save': true }, t('save'))]
            : [h(Btn, { key: 'n', icon: Icon.plus(12), onClick: () => edit(null), 'data-dsh-bots-project-new': true }, t('projectNew')), h(Btn, { key: 'c', kind: 'primary', onClick: onClose }, t('close'))],
        },
        body,
        removing
          ? h(Confirm, {
              t,
              title: t('projectRemoveTitle', { name: removing.name }),
              body: t('projectRemoveBody'),
              confirmLabel: t('projectRemove'),
              onClose: () => setRemoving(null),
              onConfirm: () => remove(removing),
            })
          : null,
      );
    }
    /**
     * The board (Bots 0.12): every request of the person's as a card, in columns (To do, In progress,
     * Waiting for you, Done; dropped ones folded), filtered by project, by when a card was filed and by
     * words in it. File a card here or ask in the chat; drag one to In progress to start it, or to Done
     * to mark it done. Cards the person archived are listed apart (Archived), and restored from there.
     */
    function NeedsView({ t, bots = [], primaryId = null, env = null, toast = () => {}, onOpen, onTasks }) {
      const [view, setView] = useState(boardFilters);
      const look = (patch) => {
        boardFilters = { ...boardFilters, ...patch };
        setView(boardFilters);
      };
      // The words in the box; `view.q` is what is searched for (an input method's unfinished text is not).
      const [typed, setTyped] = useState(view.q);
      const range = periodRange(view.period, view);
      const filtering = Boolean(range.from || range.to || view.q);
      // The host filters, so a match is found however old it is; the project is picked among what came back.
      const path = `needs?limit=300${range.from ? `&from=${range.from}` : ''}${range.to ? `&to=${range.to}` : ''}${view.q ? `&q=${encodeURIComponent(view.q)}` : ''}${view.archived ? '&archived=1' : ''}`;
      const { data, failed, reload: reloadFirst } = useJson(path, STATE_POLL_MS);
      const { data: pdata, reload: reloadProjects } = useJson('projects', STATE_POLL_MS * 6);
      // The pages after the first, loaded when asked for; they go when the list is another one, or is read again.
      const [extra, setExtra] = useState({ path: '', items: [], next: null });
      const [doneShown, setDoneShown] = useState(DONE_PAGE);
      const [showStopped, setShowStopped] = useState(false);
      const [creating, setCreating] = useState(false);
      const [managing, setManaging] = useState(false);
      const [dragging, setDragging] = useState(null);
      const [over, setOver] = useState(null);
      const [confirm, setConfirm] = useState(null);
      const projects = projectRows(pdata);
      // A project removed since it was picked filters nothing.
      const filter = view.project && view.project !== 'none' && pdata && !projects.some((p) => p.id === view.project) ? '' : view.project;
      const setFilter = (id) => look({ project: id });
      const paged = extra.path === path;
      const next = paged ? extra.next : (data?.next_offset ?? null);
      const first = needRows(data);
      const all = paged ? [...first, ...extra.items.filter((r) => !first.some((x) => x.id === r.id))] : first;
      const reload = () => {
        setExtra({ path: '', items: [], next: null });
        return reloadFirst();
      };
      const loadMore = () =>
        getJson(`${path}&offset=${next}`)
          .then((r) => {
            if (!r || !Array.isArray(r.items)) return toast(t('actionFailed'), 'error');
            setExtra((x) => ({ path, items: [...(x.path === path ? x.items : []), ...needRows(r)], next: r.next_offset ?? null }));
          })
          .catch(() => toast(t('actionFailed'), 'error'));
      const unfiled = all.filter((r) => !r.ref).length;
      const items = all.filter((r) => !filter || (filter === 'none' ? !r.ref : r.projectId === filter));
      const byNewest = (a, b) => (toMs(b.updatedAt) || 0) - (toMs(a.updatedAt) || 0);
      // Done and dropped cards: the last one to finish first (a change after that, such as its tasks archived, does not move it).
      const finished = (r) => toMs(r.finishedAt || r.endedAt || r.updatedAt) || 0;
      const byFinished = (a, b) => finished(b) - finished(a);
      const columns = [
        { id: 'todo', status: 'todo', title: t('boardTodo'), empty: t('boardTodoEmpty') },
        { id: 'working', status: 'working', title: t('needsWorking'), empty: t('needsWorkingEmpty') },
        { id: 'needs', status: 'waiting', title: t('needsYou'), empty: t('needsYouEmpty') },
        { id: 'done', status: 'done', title: t('needsDone'), empty: t('needsDoneEmpty') },
      ].map((g) => ({ ...g, rows: items.filter((r) => needGroupOf(r) === g.id).sort(g.id === 'done' ? byFinished : byNewest) }));
      const stopped = items.filter((r) => needGroupOf(r) === 'stopped').sort(byFinished);
      const done = columns[3];
      const doneCount = done.rows.length;
      done.rows = done.rows.slice(0, doneShown);
      // This week, as the person counts it: what they asked for since, and where it stands.
      const since = Date.now() - 7 * 86_400_000;
      const week = items.filter((r) => (toMs(r.createdAt) || 0) >= since);
      const weekOf = (fn) => week.filter(fn).length;
      const act = (row, action) =>
        postJson(`needs/${encodeURIComponent(row.id)}/${action}`, {}).then((r) => {
          if (r && r.ok !== false) {
            toast(t(action === 'start' ? 'cardStarted' : action === 'unarchive' ? 'cardRestored' : 'cardMarkedDone'));
            void reload();
            void refreshState();
          } else toast(r?.reason || t('actionFailed'), 'error');
        });
      // Done closes the tasks still under way: asked first.
      const dropCard = (row, action) => {
        setDragging(null);
        if (action === 'done' && (row.status === 'working' || row.status === 'waiting' || row.status === 'failed')) setConfirm(row);
        else void act(row, action);
      };
      const chip = (id, label, n) =>
        h(
          'button',
          { key: id || 'all', type: 'button', className: 'dshb-chip', 'data-dsh-bots-board-filter': id || 'all', 'data-active': filter === id, onClick: () => setFilter(id), style: { flex: 'none' } },
          label,
          n !== undefined ? h('span', { style: { color: C.faint } }, n) : null,
        );
      const periodChip = (id, label) => h('button', { key: id || 'any', type: 'button', className: 'dshb-chip', 'data-dsh-bots-board-period': id || 'any', 'data-active': view.period === id, onClick: () => look({ period: id }), style: { flex: 'none' } }, label);
      const dateInput = (key, label) =>
        h(Input, { key, type: 'date', value: view[key], 'aria-label': label, title: label, 'data-dsh-bots-board-date': key, onChange: (e) => look({ [key]: str(e.target.value) }), style: { width: 'auto', height: 26, fontSize: SMALL, flex: 'none' } });
      const search = (value) => look({ q: str(value).trim() });
      // When a card was filed, and the words in it: both narrow the board, and the archive.
      const tools = h(
        'div',
        { 'data-dsh-bots-board-tools': true, style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
        h('span', { style: { fontSize: SMALL, color: C.muted, flex: 'none' } }, t('boardFiled')),
        periodChip('', t('boardAnyTime')),
        BOARD_PERIODS.map((p) => periodChip(p, t(`boardPeriod_${p}`))),
        view.period === 'custom' ? [dateInput('from', t('boardFrom')), h('span', { key: 'dash', style: { color: C.faint } }, '–'), dateInput('to', t('boardTo'))] : null,
        h(Input, {
          type: 'search',
          value: typed,
          placeholder: t('boardSearch'),
          'aria-label': t('boardSearch'),
          'data-dsh-bots-board-search': true,
          onChange: (e) => {
            setTyped(e.target.value);
            if (!e.isComposing && !e.nativeEvent?.isComposing) search(e.target.value);
          },
          onCompositionEnd: (e) => search(e.target?.value),
          style: { flex: '1 1 180px', maxWidth: 280, width: 'auto', height: 26, fontSize: SMALL },
        }),
        filtering || filter
          ? h(Btn, { size: 'sm', kind: 'ghost', icon: Icon.close(11), onClick: () => (setTyped(''), look({ project: '', period: '', from: '', to: '', q: '' })), 'data-dsh-bots-board-clear': true }, t('boardClear'))
          : null,
      );
      const more = next !== null ? h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: SMALL, color: C.muted } }, t('boardShowing', { n: all.length }), h(Btn, { size: 'sm', onClick: () => void loadMore(), 'data-dsh-bots-board-more': next }, t('boardLoadMore'))) : null;
      let body;
      if (!data && all.length === 0) body = h('div', { style: { padding: 24, color: C.faint, fontSize: SMALL, textAlign: 'center' } }, failed ? t('needsUnavailable') : t('loading'));
      else if (all.length === 0 && projects.length === 0 && !filtering && !view.archived)
        body = h(Empty, { icon: Icon.target(28), title: t('needsEmptyTitle'), body: t('needsEmptyBody'), action: h(Btn, { kind: 'primary', icon: Icon.plus(12), onClick: () => setCreating(true), 'data-dsh-bots-board-new-empty': true }, t('newCard')) });
      else {
        body = h(
          'div',
          { style: { display: 'flex', flexDirection: 'column', gap: 16 } },
          projects.length
            ? h(
                'div',
                { 'data-dsh-bots-board-filters': projects.length, style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                chip('', t('allProjects'), all.length),
                projects.map((p) => chip(p.id, [h(CardRef, { key: 'k', text: p.key }), h('span', { key: 'n' }, p.name)], all.filter((r) => r.projectId === p.id).length)),
                unfiled ? chip('none', t('noProject'), unfiled) : null,
              )
            : null,
          tools,
          // Narrowed, or the archive: how many cards that leaves. Otherwise this week at a glance.
          filtering || view.archived
            ? h('div', { 'data-dsh-bots-board-matches': items.length, style: { fontSize: SMALL, color: view.archived && items.length ? C.primary : C.muted, fontWeight: view.archived && items.length ? 600 : undefined } }, items.length ? t(view.archived ? 'boardArchivedCount' : 'boardMatches', { n: items.length }) : t(view.archived && !filtering && !filter ? 'boardArchivedEmpty' : 'boardNoMatches'))
            : week.length
              ? h(
                  'div',
                  { 'data-dsh-bots-needs-week': week.length, style: { fontSize: SMALL, color: C.muted } },
                  t('needsWeek', { n: week.length, done: weekOf((r) => r.status === 'done'), working: weekOf((r) => r.status === 'working'), waiting: weekOf((r) => needGroupOf(r) === 'needs') }),
                )
              : null,
          view.archived
            ? // Put away by the person: one list, the last one to finish first; Restore puts a card back on the board.
              h(
                'div',
                { 'data-dsh-bots-board-archive': items.length, style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 8 } },
                [...items].sort(byFinished).map((r) => h(BoardCard, { key: r.id, t, row: r, onOpen, action: h('button', { type: 'button', className: 'dshb-link', 'data-dsh-bots-need-restore': r.id, onClick: () => void act(r, 'unarchive'), style: { fontSize: TINY } }, t('cardRestore')) })),
              )
            : [
                h(
                  'div',
                  { key: 'board', 'data-dsh-bots-board': true, style: { display: 'flex', gap: 12, alignItems: 'flex-start', overflowX: 'auto', paddingBottom: 6 } },
                  columns.map((g) =>
                    h(
                      BoardColumn,
                      { key: g.id, t, col: g, rows: g.rows, count: g.id === 'done' ? doneCount : undefined, dragging, over, onOver: setOver, onDropCard: dropCard, onOpen, onDrag: setDragging },
                      g.id === 'done' && doneCount > doneShown ? h('div', null, h(Btn, { size: 'sm', kind: 'ghost', onClick: () => setDoneShown((n) => n + DONE_PAGE), 'data-dsh-bots-needs-more': true }, t('showMore'))) : null,
                    ),
                  ),
                ),
                stopped.length
                  ? h(
                      'div',
                      { key: 'stopped', 'data-dsh-bots-need-group': 'stopped', 'data-count': stopped.length },
                      h(Btn, { size: 'sm', kind: 'ghost', onClick: () => setShowStopped((x) => !x), 'data-dsh-bots-needs-stopped': true }, showStopped ? t('needsHideStopped') : t('needsShowStopped', { n: stopped.length })),
                      showStopped ? h('div', { style: { marginTop: 8, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 8 } }, stopped.map((r) => h(BoardCard, { key: r.id, t, row: r, onOpen, onDrag: setDragging }))) : null,
                    )
                  : null,
              ],
          more,
        );
      }
      return h(
        'div',
        { 'data-dsh-bots-needs': true, style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 12, padding: '18px 24px 12px', borderBottom: `1px solid ${C.border1}`, flexWrap: 'wrap' } },
          h('span', { style: { width: 44, height: 44, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: C.layer2, color: C.label, flex: 'none' } }, Icon.target(20)),
          h('div', { style: { flex: '1 1 220px', minWidth: 0 } }, h('div', { style: { fontWeight: 700, fontSize: 17 } }, t('needs')), h('div', { style: { fontSize: SMALL, color: C.muted } }, t('needsSub'))),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
            onTasks ? h(Btn, { size: 'sm', kind: 'ghost', icon: Icon.tasks(13), onClick: onTasks, 'data-dsh-bots-needs-tasks': true }, t('needsAllTasks')) : null,
            // The cards put away, and back to the board from there.
            h(Btn, { size: 'sm', kind: 'ghost', icon: view.archived ? Icon.back(12) : Icon.layers(13), onClick: () => look({ archived: !view.archived }), 'data-dsh-bots-board-archived': view.archived ? 'on' : 'off' }, view.archived ? t('boardBack') : t('boardArchived')),
            h(Btn, { size: 'sm', icon: Icon.folder(13), onClick: () => setManaging(true), 'data-dsh-bots-board-projects': true }, t('projects')),
            h(Btn, { size: 'sm', kind: 'primary', icon: Icon.plus(12), onClick: () => setCreating(true), 'data-dsh-bots-board-new': true }, t('newCard')),
          ),
        ),
        h('div', { className: 'dshb-scroll', style: { flex: 1, padding: '16px 24px 28px' } }, body),
        creating ? h(CardForm, { t, bots, primaryId, projects, project: filter, env, cards: all.filter((r) => r.status !== 'done'), toast, onClose: () => setCreating(false), onCreated: () => (void reload(), void refreshState()) }) : null,
        managing ? h(ProjectsModal, { t, projects, env, toast, onClose: () => setManaging(false), onChanged: () => (void reloadProjects(), void reload()) }) : null,
        confirm
          ? h(Confirm, {
              t,
              title: t('cardDoneTitle', { title: str(confirm.title) }),
              body: t('cardDoneBody'),
              confirmLabel: t('cardMarkDone'),
              onClose: () => setConfirm(null),
              onConfirm: () => act(confirm, 'done'),
            })
          : null,
      );
    }

    /**
     * One request: what you said, what was delivered, what waits for you, and the tasks behind it; everything said
     * about it in a pane beside it, and a box to add to it.
     */
    function NeedDetail({ t, id, bots = [], primaryId = null, env, toast, onBack, onOpenTask }) {
      const { data, failed, reload } = useJson(`needs/${encodeURIComponent(id)}`, STATE_POLL_MS);
      const { data: pdata } = useJson('projects', STATE_POLL_MS * 6);
      // The other cards, for what this one may wait for (Bots 0.13).
      const { data: ndata } = useJson('needs?limit=300', STATE_POLL_MS * 6);
      const workspaceDraft = useRef(null);
      const [confirm, setConfirm] = useState(false);
      const [draft, setDraft] = useState(null);
      const [busy, setBusy] = useState(false);
      // The board (Bots 0.12): who a card in To do goes to, its description being edited, marking it done.
      const [who, setWho] = useState(null);
      const [desc, setDesc] = useState(null);
      const [confirmDone, setConfirmDone] = useState(false);
      // Its history open beside it, and a message on its way (`sent` counts those that went, for the history to load again).
      const [history, setHistory] = useState(false);
      const [sending, setSending] = useState(false);
      const [sent, setSent] = useState(0);
      const v = data && typeof data === 'object' && typeof data.id === 'string' ? data : null;
      const back = h('button', { type: 'button', className: 'dshb-link', 'data-dsh-bots-needs-back': true, onClick: onBack, style: { display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: SMALL } }, Icon.back(12), t('allNeeds'));
      if (!v) {
        return h(
          'div',
          { 'data-dsh-bots-need-detail': id, style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, padding: '18px 24px' } },
          back,
          h('div', { style: { padding: 24, color: C.faint, fontSize: SMALL, textAlign: 'center' } }, failed ? t('needMissing') : t('loading')),
        );
      }
      const post = (path, body, okText) => {
        if (busy) return Promise.resolve(false);
        setBusy(true);
        return postJson(`needs/${encodeURIComponent(v.id)}/${path}`, body)
          .then((r) => {
            if (r && r.ok !== false) {
              toast(okText);
              void reload();
              void refreshState();
              return true;
            }
            toast(r?.reason || t('actionFailed'), 'error');
            return false;
          })
          .finally(() => setBusy(false));
      };
      const saveTitle = () => {
        const title = str(draft).trim();
        if (!title) return;
        void post('rename', { title }, t('needRenamed')).then((ok) => ok && setDraft(null));
      };
      // A card filed on the board starts with its own text: the person's words are what they added since.
      // A card filed on the board: the words it was filed with are its title and description, shown above. Words merged
      // in from other cards (`from`) are shown.
      const ownFirst = v.via === 'board' ? (Array.isArray(v.asks) ? v.asks : []).find((a) => a && str(a.text).trim() && !a.from) : null;
      const asks = (Array.isArray(v.asks) ? v.asks : []).filter((a) => a && str(a.text).trim() && a !== ownFirst);
      const results = (Array.isArray(v.results) ? v.results : []).filter((r) => r && str(r.text).trim());
      const tasks = (Array.isArray(v.tickets) ? v.tickets : []).filter((r) => r && typeof r.id === 'string');
      const waiting = new Set(Array.isArray(v.waiting) ? v.waiting : []);
      const asking = v.latest && waiting.has(v.latest.ticket) ? v.latest : null;
      const open = v.status === 'waiting' || v.status === 'working' || v.status === 'failed';
      const projects = projectRows(pdata);
      const startable = v.status === 'todo' || v.status === 'stopped';
      const front = bots.find((b) => b.id === primaryId) ?? null;
      const mates = bots.filter((b) => b.id !== primaryId);
      // Who takes it: the one chosen here, else the one it was filed for (0.27.2), else the dispatcher.
      const whoNow = who !== null ? who : mates.some((b) => b.id === v.startWith) ? v.startWith : '';
      const saveDesc = () => void post('save', { description: str(desc) }, t('cardSaved')).then((ok) => ok && setDesc(null));
      const waits = afterList(v);
      const waitIds = waits.map((x) => x.id);
      const saveAfter = (ids, startWith) => void post('save', { after: ids, ...(startWith !== undefined ? { startWith } : {}) }, t('cardSaved'));
      // What it was filed with; before it is handed out, one can be taken off (a file moved since keeps it from starting).
      const shownImages = (Array.isArray(v.images) ? v.images : []).filter((i) => i && typeof i.id === 'string');
      const shownFiles = (Array.isArray(v.files) ? v.files : []).filter((f) => f && typeof f.path === 'string');
      const dropFile = (path) => void post('save', { files: shownFiles.filter((f) => f.path !== path).map((f) => f.path) }, t('cardSaved'));
      const dropImage = (id) => void post('save', { images: shownImages.filter((i) => i.id !== id).map((i) => i.id) }, t('cardSaved'));
      // A message about it: to its one task at work, else to the dispatcher (the Host decides); the draft stays until it went.
      const send = (body, imgs, files, clear) => {
        setSending(true);
        postJson(`needs/${encodeURIComponent(v.id)}/message`, { text: body, ...(imgs.length ? { images: imgs.map((i) => i.id) } : {}), ...(files.length ? { files } : {}) })
          .then((r) => {
            if (!r || r.ok === false) return void toast(r?.reason || t('actionFailed'), 'error');
            clear();
            const task = r.sentTo?.ticket ? tasks.find((x) => x.id === r.sentTo.ticket) : null;
            toast(task ? t('needMessageToTask', { name: botName(t, task.botId) }) : t('needMessageToBot', { name: botName(t, r.sentTo?.bot || primaryId) }));
            setSent((n) => n + 1);
            void reload();
            void refreshState();
          })
          .finally(() => setSending(false));
      };
      return h(
        'div',
        { 'data-dsh-bots-need-detail': v.id, 'data-status': v.status, style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } },
        h(
          'header',
          { style: { padding: '14px 24px 14px', borderBottom: `1px solid ${C.border1}`, display: 'flex', flexDirection: 'column', gap: 8 } },
          h('div', null, back),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' } },
            h(
              'div',
              { style: { flex: 1, minWidth: 240, display: 'flex', flexDirection: 'column', gap: 4 } },
              draft !== null
                ? h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', gap: 6 } },
                    h(Input, {
                      value: draft,
                      maxLength: 80,
                      'aria-label': t('needTitleLabel'),
                      'data-dsh-bots-need-title-input': true,
                      onChange: (e) => setDraft(e.target.value),
                      onKeyDown: (e) => {
                        if (e.key === 'Enter' && !e.isComposing && !e.nativeEvent?.isComposing) saveTitle();
                        if (e.key === 'Escape') setDraft(null);
                      },
                      style: { flex: 1, fontSize: 16, fontWeight: 600 },
                    }),
                    h(Btn, { kind: 'primary', size: 'sm', disabled: busy || !str(draft).trim(), onClick: saveTitle, 'data-dsh-bots-need-title-save': true }, t('save')),
                    h(Btn, { size: 'sm', onClick: () => setDraft(null) }, t('cancel')),
                  )
                : h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 } },
                    h(CardRef, { text: v.ref, 'data-dsh-bots-need-ref': v.ref }),
                    h('span', { 'data-dsh-bots-need-title': true, style: { fontWeight: 700, fontSize: 19, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, str(v.title)),
                    h(NeedChip, { t, row: v }),
                    v.archivedAt ? h(Badge, { color: C.muted, title: fmtDate(toMs(v.archivedAt)), 'data-dsh-bots-need-archived': v.id }, t('cardArchived')) : null,
                  ),
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: SMALL, color: C.muted, flexWrap: 'wrap' } },
                // The project it is filed under; changing it gives the card a number there.
                projects.length
                  ? h(
                      'select',
                      { className: 'dshb-input', value: v.projectId ?? '', disabled: busy, 'aria-label': t('cardProject'), 'data-dsh-bots-need-project': v.id, onChange: (e) => void post('save', { projectId: e.target.value }, t('cardMoved')), style: { width: 'auto', maxWidth: 220, height: 26, fontSize: TINY } },
                      h('option', { value: '' }, t('noProject')),
                      projects.map((p) => h('option', { key: p.id, value: p.id }, `${p.key} · ${p.name}`)),
                    )
                  : null,
                h('span', { title: fmtDate(toMs(v.createdAt)) }, t(v.via === 'board' ? 'cardFiledWhen' : 'needAsked', { when: fmtAgo(t, v.createdAt) })),
                issueLinks(v).map((l) => h(IssueLink, { key: l.ref, link: l })),
                viaBadge(t, v.via, v.who),
                v.status === 'done' && v.endedAt ? dotSep() : null,
                v.status === 'done' && v.endedAt ? h('span', { title: fmtDate(toMs(v.endedAt)) }, t('needDelivered', { when: fmtAgo(t, v.endedAt) })) : null,
              ),
              v.auto ? h('div', { 'data-dsh-bots-need-auto': true, style: { fontSize: TINY, color: C.faint } }, t('needAutoHint')) : null,
            ),
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
              h(Btn, { icon: Icon.clock(13), title: t('needHistoryHint'), 'aria-pressed': history ? 'true' : 'false', onClick: () => setHistory((x) => !x), 'data-dsh-bots-need-history-toggle': v.id }, t('needHistory')),
              // In To do (or dropped): who takes it, and Start.
              startable && mates.length
                ? h(
                    'select',
                    { className: 'dshb-input', value: whoNow, disabled: busy, 'aria-label': t('cardAssignee'), 'data-dsh-bots-need-assignee': v.id, onChange: (e) => setWho(e.target.value), style: { width: 'auto', maxWidth: 200, height: 30, fontSize: SMALL } },
                    h('option', { value: '' }, t('cardToDispatcher', { name: front?.name ?? t('dispatcher') })),
                    mates.map((b) => h('option', { key: b.id, value: b.id }, `${b.name} (@${b.handle})`)),
                  )
                : null,
              startable ? h(Btn, { kind: 'primary', icon: Icon.play(12), disabled: busy || !front, onClick: () => void post('start', { assignee: whoNow }, t('cardStarted')), 'data-dsh-bots-need-start': v.id }, t('cardStart')) : null,
              draft === null ? h(Btn, { icon: Icon.edit(13), disabled: busy, onClick: () => setDraft(str(v.title)), 'data-dsh-bots-need-rename': v.id }, t('needRename')) : null,
              open || v.status === 'todo' ? h(Btn, { icon: Icon.check(13), disabled: busy, onClick: () => (open ? setConfirmDone(true) : void post('done', {}, t('cardMarkedDone'))), 'data-dsh-bots-need-done': v.id }, t('cardMarkDone')) : null,
              open || v.status === 'todo' ? h(Btn, { kind: 'danger', icon: Icon.stop(12), disabled: busy, onClick: () => setConfirm(true), 'data-dsh-bots-need-drop': v.id }, t('needDrop')) : null,
              // Done or dropped: put it away, off the board; an archived one comes back.
              v.archivedAt
                ? h(Btn, { icon: Icon.refresh(13), disabled: busy, onClick: () => void post('unarchive', {}, t('cardRestored')), 'data-dsh-bots-need-unarchive': v.id }, t('cardRestore'))
                : v.status === 'done' || v.status === 'stopped'
                  ? h(Btn, { icon: Icon.layers(13), disabled: busy, title: t('cardArchiveHint'), onClick: () => void post('archive', {}, t('cardArchivedToast')), 'data-dsh-bots-need-archive': v.id }, t('cardArchive'))
                  : null,
            ),
          ),
        ),
        h(
          'div',
          { className: 'dshb-chatwrap' },
          h(
            'div',
            { style: { flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 } },
            h(
              'div',
              { className: 'dshb-scroll', style: { flex: 1, padding: '18px 24px 24px' } },
              h(
                'div',
                { style: { maxWidth: 820, display: 'flex', flexDirection: 'column', gap: 22 } },
                asking
                  ? h(
                      'div',
                      { 'data-dsh-bots-need-asking': asking.ticket, className: 'dshb-card', style: { display: 'flex', flexDirection: 'column', gap: 8, borderColor: tint(C.warn, 45), background: tint(C.warn, 6) } },
                      h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: SMALL, fontWeight: 600 } }, h(BotFace, { id: asking.botId, size: 18 }), t(asking.approval ? 'needApproval' : 'needQuestion', { name: botName(t, asking.botId) })),
                      h(Clamp, { t, text: latestText(t, asking), lines: 6, style: { fontSize: SMALL } }),
                      h('div', null, h(Btn, { kind: 'primary', size: 'sm', onClick: () => onOpenTask(asking.ticket), 'data-dsh-bots-need-answer': asking.ticket }, t('needAnswer'))),
                    )
                  : null,
                // What a card in To do waits for, and who takes it then (Bots 0.13).
                v.status === 'todo'
                  ? h(
                      Section,
                      { title: t('cardAfter'), hint: waits.length ? (v.afterError ? t('afterFailedHint', { reason: str(v.afterError) }) : v.afterStuck ? t('afterStuckHint') : t('afterHint')) : t('afterNoneHint') },
                      h(
                        'div',
                        { 'data-dsh-bots-need-after-edit': v.id, style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                        waits.map((x) =>
                          h(
                            'span',
                            { key: x.id, className: 'dshb-chip', 'data-dsh-bots-need-after-item': x.id, 'data-status': x.status, style: { cursor: 'default', borderColor: x.status === 'stopped' || x.status === 'failed' ? C.warn : undefined } },
                            h(CardRef, { text: x.ref }),
                            h('span', { style: { maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' } }, str(x.title)),
                            h('span', { style: { color: NEED_COLOR[x.status] ?? C.muted } }, t(`need_${x.status}`)),
                            h('button', { type: 'button', className: 'dshb-link', title: t('afterRemove'), 'aria-label': t('afterRemove'), disabled: busy, onClick: () => saveAfter(waitIds.filter((id) => id !== x.id)), 'data-dsh-bots-need-after-remove': x.id, style: { display: 'inline-flex' } }, Icon.close(10)),
                          ),
                        ),
                        waitable(needRows(ndata), v.id, waitIds).length
                          ? h(
                              'select',
                              { className: 'dshb-input', value: '', disabled: busy, 'aria-label': t('afterAdd'), 'data-dsh-bots-need-after-add': v.id, onChange: (e) => e.target.value && saveAfter([...waitIds, e.target.value]), style: { width: 'auto', maxWidth: 260, height: 28, fontSize: SMALL } },
                              h('option', { value: '' }, t('afterAdd')),
                              waitable(needRows(ndata), v.id, waitIds).map((r) => h('option', { key: r.id, value: r.id }, cardLabel(r))),
                            )
                          : null,
                        waits.length && mates.length
                          ? h(
                              'select',
                              { className: 'dshb-input', value: v.startWith ?? '', disabled: busy, 'aria-label': t('cardAssignee'), 'data-dsh-bots-need-after-who': v.id, onChange: (e) => saveAfter(waitIds, e.target.value), style: { width: 'auto', maxWidth: 220, height: 28, fontSize: SMALL } },
                              h('option', { value: '' }, t('afterThenDispatcher', { name: front?.name ?? t('dispatcher') })),
                              mates.map((b) => h('option', { key: b.id, value: b.id }, t('afterThenBot', { name: b.name }))),
                            )
                          : null,
                      ),
                    )
                  : null,
                // What the card is about, as the person wrote it on the board (Bots 0.12).
                v.description || desc !== null || v.via === 'board'
                  ? h(
                      Section,
                      { title: t('cardDescription'), right: desc === null ? h(Btn, { size: 'sm', kind: 'ghost', icon: Icon.edit(12), onClick: () => setDesc(str(v.description)), 'data-dsh-bots-need-describe': v.id }, t('edit')) : null },
                      desc !== null
                        ? h(
                            'div',
                            { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
                            h(TextArea, { value: desc, rows: 6, maxLength: 20000, autoFocus: true, 'data-dsh-bots-need-description-input': true, onChange: (e) => setDesc(e.target.value) }),
                            h('div', { style: { display: 'flex', gap: 6 } }, h(Btn, { kind: 'primary', size: 'sm', disabled: busy, onClick: saveDesc, 'data-dsh-bots-need-description-save': true }, t('save')), h(Btn, { size: 'sm', onClick: () => setDesc(null) }, t('cancel'))),
                          )
                        : v.description
                          ? h('div', { 'data-dsh-bots-need-description': true, style: { fontSize: FONT, minWidth: 0 } }, h(Clamp, { t, text: str(v.description), lines: 12 }))
                          : h('div', { style: { fontSize: SMALL, color: C.faint } }, t('cardNoDescription')),
                    )
                  : null,
                shownImages.length || shownFiles.length
                  ? h(
                      Section,
                      { title: t('cardAttachments') },
                      startable
                        ? h(
                            'div',
                            { className: 'dshb-attach', 'data-dsh-bots-need-attachments': shownImages.length + shownFiles.length },
                            shownImages.map((img) =>
                              h(
                                'div',
                                { key: img.id, className: 'dshb-attach-item', 'data-dsh-bots-need-image': img.id, title: str(img.name) || img.id },
                                h('img', { src: img.url, alt: str(img.name) }),
                                h('button', { type: 'button', className: 'dshb-attach-x', title: t('removeImage'), 'aria-label': t('removeImage'), disabled: busy, 'data-dsh-bots-need-image-remove': img.id, onClick: () => dropImage(img.id) }, Icon.close(10)),
                              ),
                            ),
                            shownFiles.map((f) =>
                              h(
                                'span',
                                { key: f.path, className: 'dshb-fileref', 'data-dsh-bots-need-file': f.path, title: f.path },
                                h('span', { style: { display: 'inline-flex', flex: 'none', color: C.muted } }, Icon.file(12)),
                                h('span', { className: 'dshb-fileref-name' }, baseName(str(f.name) || f.path)),
                                h('button', { type: 'button', className: 'dshb-fileref-x', title: t('removeFile'), 'aria-label': t('removeFile'), disabled: busy, 'data-dsh-bots-need-file-remove': f.path, onClick: () => dropFile(f.path) }, Icon.close(10)),
                              ),
                            ),
                          )
                        : h(
                            'div',
                            { 'data-dsh-bots-need-attachments': shownImages.length + shownFiles.length, style: { display: 'flex', flexDirection: 'column', gap: 8 } },
                            h(MessageImages, { t, images: shownImages, max: 120 }),
                            h(MessageFiles, { files: shownFiles }),
                          ),
                    )
                  : null,
                v.via === 'board' && asks.length === 0
                  ? null
                  : h(
                  Section,
                  { title: t('needYourWords') },
                  asks.length === 0
                    ? h('div', { style: { fontSize: SMALL, color: C.faint } }, '—')
                    : h(
                        'div',
                        { 'data-dsh-bots-need-asks': asks.length, style: { display: 'flex', flexDirection: 'column', gap: 8 } },
                        asks.map((a, i) =>
                          h(
                            'div',
                            { key: `${a.at}-${i}`, style: { display: 'flex', flexDirection: 'column', gap: 4 } },
                            h('span', { style: { fontSize: TINY, color: C.faint }, title: fmtDate(toMs(a.at)) }, fmtAgo(t, a.at)),
                            h('div', { style: { padding: '8px 12px', borderRadius: '14px 4px 14px 14px', background: tint(C.label, 8), border: `1px solid ${C.border1}`, fontSize: FONT, alignSelf: 'flex-start', maxWidth: '100%' } }, h(Clamp, { t, text: str(a.text), lines: 6 })),
                          ),
                        ),
                      ),
                ),
                h(
                  Section,
                  { title: t('needResults') },
                  results.length === 0
                    ? h('div', { style: { fontSize: SMALL, color: C.faint } }, t('needNoResults'))
                    : h(
                        'div',
                        { 'data-dsh-bots-need-results': results.length, style: { display: 'flex', flexDirection: 'column', gap: 12 } },
                        results.map((r, i) =>
                          h(
                            'div',
                            { key: `${r.at}-${i}`, style: { display: 'flex', flexDirection: 'column', gap: 5 } },
                            h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: TINY, color: C.faint } }, h(BotFace, { id: r.botId, size: 16 }), h('span', { style: { fontWeight: 600, color: C.muted } }, botName(t, r.botId)), h('span', { title: fmtDate(toMs(r.at)) }, fmtAgo(t, r.at))),
                            h('div', { style: { padding: '8px 12px', borderRadius: '4px 14px 14px 14px', background: C.layer2, border: `1px solid ${C.border1}`, fontSize: FONT, minWidth: 0 } }, h(Clamp, { t, text: str(r.text), lines: 10 })),
                          ),
                        ),
                      ),
                ),
                h(
                  Section,
                  { title: t('needTasks', { n: tasks.length }) },
                  tasks.length === 0 ? h('div', { style: { fontSize: SMALL, color: C.faint } }, '—') : h(TaskList, { rows: tasks.map((r) => h(TaskRow, { key: r.id, t, row: r, onOpen: onOpenTask, env, toast })) }),
                ),
              ),
            ),
            // Adding to it, as `OPC-12 …` in the dispatcher's chat would; a card in To do starts first.
            v.status === 'todo'
              ? h('div', { 'data-dsh-bots-need-message-todo': v.id, style: { padding: '10px 24px 14px', borderTop: `1px solid ${C.border1}`, background: C.base, fontSize: SMALL, color: C.faint } }, t('needMessageTodo'))
              : h(
                  'div',
                  { style: { padding: '10px 24px 16px', borderTop: `1px solid ${C.border1}`, background: C.base } },
                  h(
                    'div',
                    { style: { maxWidth: 820 } },
                    h(MessageComposer, {
                      t, env, toast, workspaceDraft, kind: 'need', id: v.id, scope: `card=1${v.projectId ? `&project=${encodeURIComponent(v.projectId)}` : ''}`,
                      placeholder: t('needMessagePlaceholder'), sending, onSend: send,
                    }),
                    h('div', { style: { marginTop: 7, fontSize: TINY, color: C.faint } }, t('needMessageHint', { name: front?.name ?? t('dispatcher') })),
                  ),
                ),
          ),
          history ? h(NeedHistoryPane, { t, workspaceDraft: v.status === 'todo' ? null : workspaceDraft, need: v, version: sent, env, onClose: () => setHistory(false), onOpenTask }) : null,
        ),
        confirm
          ? h(Confirm, {
              t,
              title: t('needDropTitle', { title: str(v.title) }),
              body: t('needDropBody'),
              confirmLabel: t('needDrop'),
              onClose: () => setConfirm(false),
              onConfirm: () => {
                setConfirm(false);
                void post('drop', {}, t('needDropped'));
              },
            })
          : null,
        confirmDone
          ? h(Confirm, {
              t,
              title: t('cardDoneTitle', { title: str(v.title) }),
              body: t('cardDoneBody'),
              confirmLabel: t('cardMarkDone'),
              onClose: () => setConfirmDone(false),
              onConfirm: () => {
                setConfirmDone(false);
                void post('done', {}, t('cardMarkedDone'));
              },
            })
          : null,
      );
    }

    /**
     * Everything said about a request, oldest first, as a thread beside its page: the person's words, each task
     * handed out for it, and every report of those tasks. A task opens from its line; `version` loads it again.
     */
    function NeedHistoryPane({ t, workspaceDraft, need, version, env, onClose, onOpenTask }) {
      const { data, failed, reload } = useJson(`needs/${encodeURIComponent(need.id)}/history`, STATE_POLL_MS);
      useEffect(() => {
        if (version) void reload();
      }, [version]);
      const items = (Array.isArray(data?.items) ? data.items : []).filter((x) => x && typeof x === 'object' && ['ask', 'task', 'report'].includes(x.kind));
      const outputs = useWorkspace(env, [...items].reverse().filter((x) => x.kind === 'report'), null, workspaceDraft, 'need');
      const stick = useStickToBottom(`${items.length}:${items.at(-1)?.at ?? ''}`);
      const when = (at) => h('span', { title: fmtDate(toMs(at)) }, fmtAgo(t, at));
      const item = (x, i) => {
        const key = `${x.kind}-${x.at}-${i}`;
        if (x.kind === 'ask') {
          return h(
            'div',
            { key, 'data-dsh-bots-need-history-item': 'ask', style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3 } },
            h('span', { style: { fontSize: TINY, color: C.faint, display: 'inline-flex', alignItems: 'center', gap: 6 } }, x.via ? viaBadge(t, x.via, x.via === 'board' ? '' : x.who) : null, when(x.at)),
            h('div', { style: { maxWidth: '88%', minWidth: 0, padding: '8px 12px', borderRadius: '14px 14px 4px 14px', background: C.label, color: C.onLabel, fontSize: FONT } }, h(Clamp, { t, text: str(x.text), lines: 10, light: true })),
          );
        }
        if (x.kind === 'task') {
          return h(
            'div',
            { key, className: 'dshb-threaddiv', 'data-dsh-bots-need-history-item': 'task' },
            h('span', { className: 'dshb-threaddiv-line' }),
            h(
              'button',
              { type: 'button', className: 'dshb-link', 'data-dsh-bots-need-history-task': x.ticket, title: `${t('openTask')} · ${fmtDate(toMs(x.at))}`, onClick: () => onOpenTask(x.ticket), style: { display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: TINY, maxWidth: '80%', minWidth: 0 } },
              h(BotFace, { id: x.botId, size: 14 }),
              h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, t('needHistoryTask', { name: botName(t, x.botId), title: str(x.title).trim() || t('untitledTask') })),
            ),
            h('span', { className: 'dshb-threaddiv-line' }),
          );
        }
        return h(
          'div',
          { key, 'data-dsh-bots-need-history-item': 'report', 'data-status': x.status, style: { display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' } },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: TINY, color: C.faint, flexWrap: 'wrap' } },
            h(BotFace, { id: x.botId, size: 16 }),
            h('span', { style: { fontWeight: 600, color: C.muted } }, botName(t, x.botId)),
            h(ReportChip, { t, status: x.status }),
            when(x.at),
            h('button', { type: 'button', className: 'dshb-link', 'data-dsh-bots-need-history-report-task': x.ticket, onClick: () => onOpenTask(x.ticket), style: { fontSize: TINY } }, t('openTask')),
          ),
          h('div', { style: { maxWidth: '100%', minWidth: 0, padding: '8px 12px', borderRadius: '4px 14px 14px 14px', background: C.layer2, border: `1px solid ${C.border1}`, fontSize: FONT } }, h(Clamp, { t, text: str(x.text), lines: 10 })),
          h(DeliveredFiles, { t, files: x.files, onPreview: outputs.preview }),
          outputs.artifact ? artifactLinks(x.text).map((page) => h(ArtifactButton, { key: page.url, page, t, open: outputs.artifact })) : null,
        );
      };
      return h(
        ResizablePane,
        {
          kind: 'thread', t, className: 'dshb-threadpane dshb-fade',
          'data-dsh-bots-need-history': need.id,
          onKeyDown: (e) => {
            if (e.key === 'Escape') onClose();
          },
        },
        h(
          'div',
          { className: 'dshb-threadhead' },
          h('span', { style: { color: C.label, display: 'inline-flex', flex: 'none' } }, Icon.clock(15)),
          h(
            'div',
            { style: { display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 } },
            h('span', { style: { fontWeight: 700, fontSize: SMALL } }, t('needHistory')),
            h('span', { style: { fontSize: TINY, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, [need.ref, str(need.title)].filter(Boolean).join(' · ')),
          ),
          outputs.button(t),
          h('button', { type: 'button', className: 'dshb-btn dshb-btn-ghost dshb-btn-sm dshb-btn-icon', 'data-dsh-bots-need-history-close': need.id, title: t('needHistoryClose'), 'aria-label': t('needHistoryClose'), onClick: onClose }, Icon.close(14)),
        ),
        h(
          'div',
          { className: 'dshb-scroll', 'data-dsh-bots-need-history-body': need.id, ref: stick.box, onScroll: stick.onScroll, style: { flex: 1, padding: '10px 16px 16px' } },
          h(
            'div',
            { ref: stick.content, style: { display: 'flex', flexDirection: 'column', gap: 12 } },
            items.length
              ? items.map(item)
              : h('div', { style: { padding: 24, color: C.faint, fontSize: SMALL, textAlign: 'center' } }, data ? t('needHistoryEmpty') : failed ? t('needHistoryFailed') : t('loading')),
          ),
        ),
      );
    }

    /** One task: who does it and for whom, where it came from, the reports, its usage, and what you can do with it. */
    function TicketDetail({ t, id, env, toast, onBack }) {
      const { data, failed, reload } = useJson(`tickets/${encodeURIComponent(id)}`, STATE_POLL_MS);
      const [confirm, setConfirm] = useState(null);
      const [busy, setBusy] = useState('');
      const [sending, setSending] = useState(false);
      const v = ticketViewOf(data);
      const workspaceDraft = useRef(null);
      const reports = (Array.isArray(v?.reports) ? v.reports : []).filter((r) => r && typeof r === 'object').sort((a, b) => (toMs(b.at) || 0) - (toMs(a.at) || 0));
      const outputs = useWorkspace(env, reports,
        v?.sessionId, v?.archived || v?.archivedAt ? null : workspaceDraft, 'ticket');
      const back = h('button', { type: 'button', className: 'dshb-link', 'data-dsh-bots-tasks-back': true, onClick: onBack, style: { display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: SMALL } }, Icon.back(12), t('allTasks'));
      if (!v) {
        return h(
          'div',
          { 'data-dsh-bots-ticket': id, style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, padding: '18px 24px' } },
          back,
          h('div', { style: { padding: 24, color: C.faint, fontSize: SMALL, textAlign: 'center' } }, failed ? t('taskMissing') : t('loading')),
        );
      }
      const name = botName(t, v.botId);
      const stage = v.stage;
      const open = !FINISHED.includes(stage) && !v.ended;
      // What its conversation does right now (the quick poll, else the view's).
      const live = open ? liveTask(id) ?? (v.activity && typeof v.activity === 'object' ? v.activity : null) : null;
      const archived = Boolean(v.archivedAt || v.archived);
      const after = (r, okText) => {
        if (r && r.ok !== false) {
          const next = ticketViewOf(r);
          if (next) store.tickets.set(id, { view: next, at: Date.now() });
          if (okText) toast(okText);
          void reload();
          void refreshState();
          return true;
        }
        toast(r?.reason || t('actionFailed'), 'error');
        return false;
      };
      const act = (action) => {
        setBusy(action);
        return postJson(`tickets/${encodeURIComponent(id)}/${action}`, {})
          .then((r) => void after(r, t(`taskDid_${action}`)))
          .finally(() => setBusy(''));
      };
      const send = (body, imgs, files, clear) => {
        setSending(true);
        postJson(`tickets/${encodeURIComponent(id)}/message`, { text: body, ...(imgs.length ? { images: imgs.map((i) => i.id) } : {}), ...(files.length ? { files } : {}) })
          .then((r) => {
            if (after(r, t('taskMessageSent', { name }))) clear();
          })
          .finally(() => setSending(false));
      };
      const openConversation = () => {
        const ok = Boolean(v.sessionId) && env?.openSession?.(v.sessionId) === true;
        if (!ok) toast(t('openFailed'), 'error');
      };
      const origin = v.origin && typeof v.origin === 'object' ? v.origin : {};
      const threads = Array.isArray(v.threads) ? v.threads : [];
      const originThread = threads.find((x) => (x?.key ?? x) === origin.threadKey) ?? threads[0];
      const originKind = str(originThread?.kind) || str(origin.threadKey).split(':')[0];
      const fromPanelThread = originKind === 'panel';
      const where = fromPanelThread ? '' : str(origin.label) || str(originThread?.label);
      const via = v.via ?? origin.via ?? (fromPanelThread ? '' : originThread?.kind);
      const parentId = typeof v.parentId === 'string' ? v.parentId : typeof v.parent === 'string' ? v.parent : v.parent?.id;
      const children = (Array.isArray(v.children) ? v.children : []).map((c) => (typeof c === 'string' ? c : c?.id)).filter((c) => typeof c === 'string');
      const runs = (Array.isArray(v.runs) ? v.runs : []).filter((r) => r && typeof r === 'object');
      // The Host's totals also count calls outside a run (the task's memory summary); else the runs' sum.
      const total = v.usage && typeof v.usage === 'object' ? v.usage : null;
      const tokens = total ? Number(total.tokens) || 0 : runs.reduce((n, r) => n + (Number(r.tokens) || 0), 0);
      const cost = {};
      if (total) Object.assign(cost, total.cost ?? {});
      else for (const r of runs) for (const [c, x] of Object.entries(r.cost ?? {})) cost[c] = (cost[c] ?? 0) + (Number(x) || 0);
      const fact = (label, value, attr) => (value ? h('div', { key: label, 'data-dsh-bots-ticket-fact': attr, style: { display: 'flex', gap: 12, alignItems: 'baseline', minWidth: 0 } }, h('span', { style: { width: 96, flex: 'none', fontSize: TINY, color: C.muted } }, label), h('span', { style: { flex: 1, minWidth: 0, fontSize: SMALL } }, value)) : null);
      // The Host writes "the user" for you; the page says it in your language or not at all.
      const who = /^the user$/i.test(str(origin.who).trim()) ? '' : str(origin.who).trim();
      const fromValue = where
        ? h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } }, h('span', null, where), who && !where.includes(who) ? dotSep() : null, who && !where.includes(who) ? h('span', { style: { color: C.muted } }, who) : null)
        : via && via !== 'panel'
          ? viaBadge(t, via, via === 'schedule' ? '' : who)
          : v.board
            ? viaBadge(t, 'board', '')
            : t('fromPanel');
      return h(
        'div',
        { 'data-dsh-bots-ticket': id, 'data-stage': stage, style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } },
        h(
          'header',
          { style: { padding: '14px 24px 14px', borderBottom: `1px solid ${C.border1}`, display: 'flex', flexDirection: 'column', gap: 8 } },
          h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, back, outputs.button(t)),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' } },
            h(
              'div',
              { style: { flex: 1, minWidth: 240, display: 'flex', flexDirection: 'column', gap: 4 } },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 } }, h('span', { style: { fontWeight: 700, fontSize: 19, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: taskTitle(t, v) }, taskTitle(t, v)), h(TaskChip, { t, row: v })),
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: SMALL, color: C.muted, flexWrap: 'wrap' } },
                h(BotFace, { id: v.botId, size: 18 }),
                h('span', { style: { color: C.primary, fontWeight: 600 } }, name),
                dotSep(),
                h('span', null, requesterText(t, v)),
                dotSep(),
                h('span', { title: fmtDate(toMs(v.createdAt)) }, t('taskStarted', { when: fmtAgo(t, v.createdAt) })),
                // The card on the board it serves (Bots 0.12).
                v.need && typeof v.need === 'object' && typeof v.need.id === 'string' ? dotSep() : null,
                v.need && typeof v.need === 'object' && typeof v.need.id === 'string'
                  ? h('button', { type: 'button', className: 'dshb-link', 'data-dsh-bots-ticket-card': v.need.id, title: str(v.need.title), onClick: () => navigate(null, 'needs', v.need.id), style: { fontSize: SMALL, display: 'inline-flex', alignItems: 'center', gap: 4 } }, Icon.target(11), v.need.ref ? t('cardFromBoardRef', { ref: v.need.ref }) : t('taskForRequest'))
                  : null,
              ),
            ),
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
              env?.canOpen?.() ? h(Btn, { icon: Icon.chat(14), disabled: !v.sessionId, title: v.sessionId ? undefined : t('taskNoConversation'), onClick: openConversation, 'data-dsh-bots-ticket-open': id }, t('openConversation')) : null,
              ['failed', 'stalled', 'stopped'].includes(stage) ? h(Btn, { icon: Icon.refresh(13), disabled: Boolean(busy), onClick: () => void act('retry'), 'data-dsh-bots-ticket-retry': id }, t('taskRetry')) : null,
              open ? h(Btn, { icon: Icon.check(13), disabled: Boolean(busy), onClick: () => setConfirm('close'), 'data-dsh-bots-ticket-close': id }, t('taskClose')) : null,
              open ? h(Btn, { kind: 'danger', icon: Icon.stop(12), disabled: Boolean(busy), onClick: () => setConfirm('stop'), 'data-dsh-bots-ticket-stop': id }, t('taskStop')) : null,
            ),
          ),
        ),
        h(
          'div',
          { className: 'dshb-scroll', style: { flex: 1, padding: '18px 24px 24px' } },
          h(
            'div',
            { style: { maxWidth: 820, display: 'flex', flexDirection: 'column', gap: 22 } },
            live ? h('div', { className: 'dshb-card', 'data-dsh-bots-ticket-live': id, style: { padding: '4px 12px 8px', borderColor: tint(C.ok, 35) } }, h(WorkingRow, { t, bot: botById(v.botId), a: live, attr: id })) : null,
            stage === 'failed' && v.error ? h('div', { 'data-dsh-bots-ticket-error': true, style: { display: 'flex', gap: 8, padding: '10px 12px', borderRadius: 10, border: `1px solid ${tint(C.error, 40)}`, background: tint(C.error, 8), fontSize: SMALL, color: C.primary } }, h('span', { style: { color: C.error, display: 'inline-flex', paddingTop: 2 } }, Icon.alert(14)), h('span', { style: { minWidth: 0, wordBreak: 'break-word' } }, str(v.error))) : null,
            h(
              'div',
              { className: 'dshb-card', style: { display: 'flex', flexDirection: 'column', gap: 7 } },
              fact(t('taskFactBot'), h('button', { type: 'button', className: 'dshb-link', onClick: () => navigate(v.botId), style: { display: 'inline-flex', alignItems: 'center', gap: 6 } }, h(BotFace, { id: v.botId, size: 16 }), name), 'bot'),
              fact(t('taskFactAsked'), requesterBot(v) ? h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6 } }, h(BotFace, { id: requesterBot(v), size: 16 }), requesterName(t, v)) : requesterName(t, v), 'requester'),
              fact(t('taskFactFrom'), fromValue, 'from'),
              fact(t('taskFactUpdated'), h('span', { title: fmtDate(toMs(v.updatedAt)) }, fmtAgo(t, v.updatedAt)), 'updated'),
            ),
            str(v.text).trim() ? h(Section, { title: t('taskAsked') }, h('div', { className: 'dshb-card', 'data-dsh-bots-ticket-text': true, style: { display: 'flex', flexDirection: 'column', gap: 8 } }, h(Clamp, { t, text: v.text, lines: 8, style: { fontSize: SMALL } }), h(MessageImages, { t, images: imagesOf(v), max: 120 }), h(MessageFiles, { files: filesOf(v) }))) : null,
            h(
              Section,
              { title: t('taskReports') },
              reports.length === 0
                ? h('div', { style: { fontSize: SMALL, color: C.faint } }, t('taskNoReports', { name }))
                : h(
                    'div',
                    { 'data-dsh-bots-reports': reports.length, style: { display: 'flex', flexDirection: 'column' } },
                    reports.map((r, i) =>
                      h(
                        'div',
                        // Keyed oldest first, so a new report on top leaves the others as they were.
                        { key: `${r.at}-${reports.length - i}`, 'data-dsh-bots-report-item': r.status, 'data-latest': i === 0 ? 'true' : undefined, style: { display: 'flex', gap: 10 } },
                        h(
                          'div',
                          { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', width: 12, flex: 'none', paddingTop: 6 } },
                          h('span', { style: { width: 9, height: 9, borderRadius: '50%', background: REPORT_COLOR[r.status] ?? C.faint, flex: 'none' } }),
                          i < reports.length - 1 ? h('span', { style: { flex: 1, width: 2, marginTop: 3, background: C.border1 } }) : null,
                        ),
                        h(
                          'div',
                          { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5, paddingBottom: i < reports.length - 1 ? 14 : 0 } },
                          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: TINY, color: C.faint } }, h(ReportChip, { t, status: r.status }), h('span', { title: fmtDate(toMs(r.at)) }, fmtClock(toMs(r.at)))),
                          // The latest one is read in full; older ones fold (it folds again once a newer one comes).
                          h('div', { style: { padding: '8px 12px', borderRadius: '4px 14px 14px 14px', background: C.layer2, border: `1px solid ${C.border1}`, fontSize: FONT, minWidth: 0 } }, h(Clamp, { key: i === 0 ? 'latest' : 'older', t, text: r.text, lines: 14, defaultOpen: i === 0 })),
                          // The files the worker handed over with it (Bots 0.22).
                          h(DeliveredFiles, { t, files: r.files, onPreview: outputs.preview }),
                          outputs.artifact ? artifactLinks(r.text).map((page) => h(ArtifactButton, { key: page.url, page, t, open: outputs.artifact })) : null,
                        ),
                      ),
                    ),
                  ),
            ),
            parentId || children.length
              ? h(
                  Section,
                  { title: t('taskRelated') },
                  parentId ? h('div', { 'data-dsh-bots-ticket-parent': parentId, style: { display: 'flex', flexDirection: 'column', gap: 6 } }, h('span', { style: { fontSize: TINY, color: C.muted } }, t('taskParent')), h(TaskCard, { t, id: parentId, env, toast })) : null,
                  children.length ? h('div', { 'data-dsh-bots-ticket-children': children.length, style: { display: 'flex', flexDirection: 'column', gap: 6 } }, h('span', { style: { fontSize: TINY, color: C.muted } }, t('taskChildren', { n: children.length })), children.map((c) => h(TaskCard, { key: c, t, id: c, env, toast }))) : null,
                )
              : null,
            h(
              Section,
              { title: t('taskUsage') },
              runs.length === 0 && tokens === 0
                ? h('div', { style: { fontSize: SMALL, color: C.faint } }, t('taskNoUsage'))
                : h(
                    'div',
                    { 'data-dsh-bots-ticket-usage': true, style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 } },
                    h(Tile, { attr: 'ticket-tokens', label: t('tileTokens'), value: fmtNum(tokens) }),
                    h(Tile, { attr: 'ticket-cost', label: t('tileCost'), value: fmtCost(cost) }),
                    h(Tile, { attr: 'ticket-runs', label: t('tileRuns'), value: String(runs.length) }),
                  ),
            ),
          ),
        ),
        archived
          ? h('div', { style: { padding: '10px 24px 14px', borderTop: `1px solid ${C.border1}`, background: C.base, fontSize: SMALL, color: C.faint } }, t('taskArchived'))
          : h(
              'div',
              { style: { padding: '10px 24px 16px', borderTop: `1px solid ${C.border1}`, background: C.base } },
              h(
                'div',
                { style: { maxWidth: 820 } },
                h(AskCards, { t, sessionId: v.sessionId, env, onAnswered: () => void reload() }),
                h(MessageComposer, {
                  t, env, toast, workspaceDraft, kind: 'ticket', id, scope: `ticket=${encodeURIComponent(id)}`,
                  placeholder: stage === 'question' ? t('taskAnswerPlaceholder', { name }) : t('taskMessagePlaceholder'), sending, onSend: send,
                }),
                // A task for a card: the message is kept in the dispatcher's chat too.
                h('div', { style: { marginTop: 7, fontSize: TINY, color: C.faint } }, t(v.need && typeof v.need === 'object' ? 'taskMessageHintCard' : 'taskMessageHint', { name })),
              ),
            ),
        confirm
          ? h(Confirm, {
              t,
              title: t(confirm === 'stop' ? 'taskStopTitle' : 'taskCloseTitle', { title: taskTitle(t, v) }),
              body: t(confirm === 'stop' ? 'taskStopBody' : 'taskCloseBody', { name }),
              confirmLabel: t(confirm === 'stop' ? 'taskStop' : 'taskClose'),
              onClose: () => setConfirm(null),
              onConfirm: () => act(confirm),
            })
          : null,
      );
    }

    /** A bot's open tasks (and the last few it finished), on its page. */
    function BotTasksTab({ t, bot, onOpen = openTicket }) {
      const { data, failed } = useJson(`tickets?bot=${encodeURIComponent(bot.id)}&limit=50`, STATE_POLL_MS);
      const name = bot.name || `@${bot.handle}`;
      const items = (Array.isArray(data?.items) ? data.items : []).filter((r) => r && typeof r.id === 'string' && r.botId === bot.id);
      const open = items.filter((r) => groupOf(r) !== 'done').sort(newestFirst);
      const done = items.filter((r) => groupOf(r) === 'done').sort(newestFirst).slice(0, 5);
      return h(
        'div',
        { className: 'dshb-scroll', 'data-dsh-bots-bot-tasks': bot.id, style: { flex: 1, padding: '20px 24px 28px' } },
        h(
          'div',
          { style: { maxWidth: 820, display: 'flex', flexDirection: 'column', gap: 26 } },
          h(
            Section,
            { title: t('botOpenTasks'), hint: t('botOpenTasksHint', { name }), right: h('button', { type: 'button', className: 'dshb-link', 'data-dsh-bots-bot-tasks-all': bot.id, onClick: () => navigate(bot.id, 'tasks'), style: { fontSize: TINY, whiteSpace: 'nowrap' } }, t('allTasksOf', { name })) },
            !data
              ? h('div', { style: { fontSize: SMALL, color: C.faint } }, failed ? t('tasksUnavailable') : t('loading'))
              : open.length === 0
                ? h('div', { style: { fontSize: SMALL, color: C.faint } }, t('botNoOpenTasks', { name }))
                : h(TaskList, { rows: open.map((r) => h(TaskRow, { key: r.id, t, row: r, onOpen, showBot: false })) }),
          ),
          done.length ? h(Section, { title: t('tasksDone') }, h(TaskList, { rows: done.map((r) => h(TaskRow, { key: r.id, t, row: r, onOpen, showBot: false })) })) : null,
        ),
      );
    }

    /** Once, after an upgrade moved an existing team to router mode: what changed and where to switch back. */
    /** The Bots the Host runs, as its state says (`botsVersion`; a Host that names it `version` as a string too), or ''. */
    const hostVersion = (state) => {
      const v = state?.botsVersion ?? state?.version;
      return typeof v === 'string' && /^\d+\.\d+\.\d+/.test(v.trim()) ? v.trim() : '';
    };
    /** The window reloaded after an update but Harness still runs the Bots it started with: say how to finish. */
    function VersionBanner({ t, server }) {
      return h(
        'div',
        { role: 'status', 'data-dsh-bots-version-stale': server, className: 'dshb-fade', style: { display: 'flex', alignItems: 'center', gap: 10, margin: '12px 24px 0', padding: '9px 14px', borderRadius: 12, border: `1px solid ${tint(C.warn, 45)}`, background: tint(C.warn, 9), fontSize: SMALL, lineHeight: 1.5 } },
        h('span', { style: { color: C.warn, display: 'inline-flex', flex: 'none' } }, Icon.alert(15)),
        h('span', { style: { flex: 1, minWidth: 0 } }, t('versionStale', { server, client: BOTS_VERSION })),
      );
    }
    function RouterNoticeBanner({ t, onOpenDispatcher, onDismiss }) {
      return h(
        'div',
        { role: 'region', 'aria-label': t('routerNoticeTitle'), 'data-dsh-bots-router-notice': true, className: 'dshb-fade', style: { display: 'flex', alignItems: 'flex-start', gap: 12, margin: '12px 24px 0', padding: '12px 14px', borderRadius: 12, border: `1px solid ${tint(C.label, 35)}`, background: tint(C.label, 8) } },
        h('span', { style: { color: C.label, display: 'inline-flex', paddingTop: 2 } }, Icon.sparkle(16)),
        h(
          'div',
          { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 } },
          h('div', { style: { fontWeight: 700, fontSize: SMALL } }, t('routerNoticeTitle')),
          h('div', { style: { fontSize: SMALL, color: C.muted, lineHeight: 1.6 } }, t('routerNoticeBody')),
          h(
            'div',
            { style: { display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' } },
            onOpenDispatcher ? h(Btn, { size: 'sm', onClick: onOpenDispatcher, 'data-dsh-bots-router-notice-open': true }, t('routerNoticeOpen')) : null,
            h(Btn, { size: 'sm', kind: 'primary', onClick: onDismiss, 'data-dsh-bots-router-notice-dismiss': true }, t('routerNoticeOk')),
          ),
        ),
        h(Btn, { kind: 'ghost', size: 'sm', icon: Icon.close(13), title: t('close'), onClick: onDismiss }),
      );
    }

    /**
     * The one-time notice (0.11.1) that team templates have no lead any more: the leads of teams
     * hired before that are not the dispatcher only pass its messages on. Remove them, or keep them.
     */
    function OldLeadsBanner({ t, leads, desk, onDone, toast }) {
      const [busy, setBusy] = useState(false);
      const names = leads.map((b) => `${b.name} (@${b.handle})`).join(t('listSep'));
      const finish = () => Promise.resolve(postJson('lead-notice/dismiss', {})).finally(onDone);
      const remove = async () => {
        setBusy(true);
        const failed = [];
        for (const b of leads) {
          const r = await postJson('delete', { id: b.id }).catch(() => null);
          if (!r?.ok) failed.push(b.name);
        }
        if (failed.length) {
          setBusy(false);
          toast(t('oldLeadsFailed', { names: failed.join(t('listSep')) }), 'error');
          onDone();
          return;
        }
        await finish();
      };
      return h(
        'div',
        { role: 'region', 'aria-label': t('oldLeadsTitle'), 'data-dsh-bots-old-leads': leads.length, className: 'dshb-fade', style: { display: 'flex', alignItems: 'flex-start', gap: 12, margin: '12px 24px 0', padding: '12px 14px', borderRadius: 12, border: `1px solid ${tint(C.label, 35)}`, background: tint(C.label, 8) } },
        h('span', { style: { color: C.label, display: 'inline-flex', paddingTop: 2 } }, Icon.team(16)),
        h(
          'div',
          { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 } },
          h('div', { style: { fontWeight: 700, fontSize: SMALL } }, t('oldLeadsTitle')),
          h('div', { style: { fontSize: SMALL, color: C.muted, lineHeight: 1.6 } }, t('oldLeadsBody', { names, desk: desk?.name ?? t('dispatcher') })),
          h(
            'div',
            { style: { display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' } },
            h(Btn, { size: 'sm', kind: 'primary', disabled: busy, onClick: () => void remove(), 'data-dsh-bots-old-leads-remove': true }, t('oldLeadsRemove')),
            h(Btn, { size: 'sm', disabled: busy, onClick: () => void finish(), 'data-dsh-bots-old-leads-keep': true }, t('oldLeadsKeep')),
          ),
        ),
      );
    }

    /**
     * A team hired before its template had a lead of its own (0.16, the one-person company's Compass):
     * the lead is offered once. Added, it is hired with its scheduled tasks, which the dispatcher stops
     * running, and the dispatcher hands the team's work to it.
     */
    function LeadOfferBanner({ t, offer, onDone, toast }) {
      const lang = langOf(t);
      const [busy, setBusy] = useState(false);
      const lead = offer.lead ?? {};
      const name = pick(lead.name, lang);
      const team = pick(offer.name, lang);
      const tasks = (Array.isArray(lead.tasks) ? lead.tasks : []).map((x) => pick(x, lang)).join(t('listSep'));
      const add = () => {
        setBusy(true);
        void postJson('teams/add-lead', { team: offer.team, lang })
          .then((r) => (r?.ok ? toast(t('leadOfferAdded', { name, team })) : toast(r?.reason || t('actionFailed'), 'error')))
          .finally(() => {
            setBusy(false);
            onDone();
          });
      };
      const dismiss = () => Promise.resolve(postJson('teams/add-lead/dismiss', { team: offer.team })).finally(onDone);
      return h(
        'div',
        { role: 'region', 'aria-label': t('leadOfferTitle', { team }), 'data-dsh-bots-lead-offer': offer.team, className: 'dshb-fade', style: { display: 'flex', alignItems: 'flex-start', gap: 12, margin: '12px 24px 0', padding: '12px 14px', borderRadius: 12, border: `1px solid ${tint(lead.color || C.label, 35)}`, background: tint(lead.color || C.label, 8) } },
        h('span', { style: { color: lead.color || C.label, display: 'inline-flex', paddingTop: 2 } }, Icon.team(16)),
        h(
          'div',
          { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 } },
          h('div', { style: { fontWeight: 700, fontSize: SMALL } }, t('leadOfferTitle', { team })),
          h('div', { style: { fontSize: SMALL, color: C.muted, lineHeight: 1.6 } }, t(tasks ? 'leadOfferBody' : 'leadOfferBodyNoTasks', { name, bio: pick(lead.bio, lang), tasks, team })),
          h(
            'div',
            { style: { display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' } },
            h(Btn, { size: 'sm', kind: 'primary', disabled: busy, onClick: add, 'data-dsh-bots-lead-offer-add': offer.team }, busy ? t('leadOfferAdding') : t('leadOfferAdd', { name })),
            h(Btn, { size: 'sm', disabled: busy, onClick: () => void dismiss(), 'data-dsh-bots-lead-offer-dismiss': offer.team }, t('leadOfferDismiss')),
          ),
        ),
      );
    }

    // --- images in messages (Bots 0.17) --------------------------------------------------

    const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';
    /** Images one message carries at most (the Host's limit too). */
    const MAX_ATTACH = 10;
    /** The image files among `files` (a FileList or an array): PNG, JPEG, WebP, GIF. */
    const imageFiles = (files) => Array.from(files ?? []).filter((f) => f && /^image\/(png|jpeg|webp|gif)$/.test(String(f.type)));
    /** Whether a drag carries files (an image dropped on the composer). */
    const dragsFiles = (e) => Array.from(e?.dataTransfer?.types ?? []).includes('Files');
    /** A dropped file's full path, when the desktop shell tells it (`File.path`); '' in a browser. */
    const droppedPath = (f) => (typeof f?.path === 'string' && /^(\/|[A-Za-z]:[\\/])/.test(f.path) ? f.path : '');
    const objectUrl = (file) => {
      try {
        return URL.createObjectURL(file);
      } catch {
        return '';
      }
    };
    const dropUrl = (url) => {
      try {
        if (url) URL.revokeObjectURL(url);
      } catch {
        // Freed with the page.
      }
    };
    /** The images of a message the Host listed (`{id, url, width, height, name?}`). */
    const imagesOf = (m) => (Array.isArray(m?.images) ? m.images.filter((i) => i && typeof i.url === 'string' && i.url.startsWith(R)) : []);
    /** The files a message or a task references (`{name, path?}`: its name for show, and its full path once the Host has it). */
    const filesOf = (m) => (Array.isArray(m?.files) ? m.files.filter((f) => f && typeof f.name === 'string' && f.name !== '') : []);
    /** The files a bot handed over with a message (Bots 0.22). */
    const deliveredOf = (m) => (Array.isArray(m?.delivered) ? m.delivered.filter((f) => f && typeof f.path === 'string') : []);
    /** The last part of a path: the file's own name. */
    const baseName = (path) => str(path).split(/[\\/]/).pop() || str(path);
    /**
     * The address Harness's right sidebar opens a file of a conversation by (as its chat does, see
     * `fileAddressFor` in dsh-util-workspace-path): a file inside the conversation's folder by its path there.
     */
    function fileAddress(sessionId, cwd, path) {
      const seg = (x) => encodeURIComponent(x).replace(/%3A/gi, ':');
      const norm = str(path).replace(/\\/g, '/');
      const root = str(cwd).replace(/\\/g, '/').replace(/\/+$/, '');
      const rel = root && norm === root ? '' : root && norm.startsWith(`${root}/`) ? norm.slice(root.length + 1) : norm;
      return `dsh-resource://file/session/${seg(sessionId)}/${rel.replace(/^(?:\.\/)+/, '').split('/').map(seg).join('/')}`;
    }

    /**
     * The images attached to a message being written. Each is stored by the Host as soon as it is attached
     * (picked, pasted or dropped), so sending only names them. `{list, add(files), remove(key), clear(), images, busy}`:
     * `images` are the stored ones, `busy` while one is still on its way. And the files it references (`files`:
     * a path in the conversation's folder, or the full path of a file elsewhere; `addFile(path)`,
     * `removeFile(path)`), chosen in the picker (`picking`; a drop opens it searching `seek.q`).
     */
    function useAttachments(t, toast) {
      const [list, setList] = useState([]);
      const [files, setFiles] = useState([]);
      const [picking, setPicking] = useState(false);
      const [seek, setSeek] = useState(null);
      const live = useRef(list);
      live.current = list;
      const addFiles = (paths) => {
        const fresh = paths.filter((p, i) => !files.includes(p) && paths.indexOf(p) === i);
        if (!fresh.length) return;
        if (files.length + fresh.length > MAX_ATTACH) toast?.(t('filesMax', { n: MAX_ATTACH }), 'error');
        setFiles((l) => [...l, ...fresh.filter((p) => !l.includes(p))].slice(0, MAX_ATTACH));
      };
      const addFile = (path) => addFiles([path]);
      const removeFile = (path) => setFiles((l) => l.filter((p) => p !== path));
      const add = (files) => {
        const picked = imageFiles(files);
        if (!picked.length) return false;
        const room = MAX_ATTACH - live.current.length;
        if (picked.length > room) toast?.(t('imagesMax', { n: MAX_ATTACH }), 'error');
        const rows = picked.slice(0, Math.max(0, room)).map((file, i) => ({ key: `a${Date.now().toString(36)}${i}${Math.random().toString(36).slice(2, 6)}`, file, name: str(file.name), preview: objectUrl(file), status: 'uploading' }));
        if (!rows.length) return true;
        live.current = [...live.current, ...rows];
        setList(live.current);
        for (const row of rows) {
          const settle = (patch) => setList((l) => l.map((a) => (a.key === row.key ? { ...a, ...patch } : a)));
          readDataUrl(row.file)
            .then((data) => postJson('images', { mediaType: row.file.type, data, name: row.name }))
            .then((r) => settle(r?.ok && r.image && typeof r.image.id === 'string' ? { status: 'ready', image: r.image } : { status: 'error', reason: str(r?.reason) || t('imageFailed') }))
            .catch((e) => settle({ status: 'error', reason: str(e?.message) || t('imageFailed') }));
        }
        return true;
      };
      const remove = (key) =>
        setList((l) => {
          dropUrl(l.find((a) => a.key === key)?.preview);
          return l.filter((a) => a.key !== key);
        });
      const clear = () => {
        setList((l) => {
          for (const a of l) dropUrl(a.preview);
          return [];
        });
        setFiles([]);
        setPicking(false);
        setSeek(null);
      };
      const pick = (on) => {
        setPicking(on);
        if (!on) setSeek(null);
      };
      // Dropped files that are no images are referenced by their full path when the desktop shell tells it
      // (`File.path`); the page alone never learns where a file is, so the picker opens on the first one's name.
      const dropFiles = (dropped) => {
        const paths = dropped.map(droppedPath).filter(Boolean);
        if (paths.length) addFiles(paths);
        const unknown = dropped.filter((f) => !droppedPath(f));
        if (!unknown.length) return;
        const name = str(unknown[0].name);
        setSeek((s) => ({ q: name, n: (s?.n ?? 0) + 1 }));
        setPicking(true);
        toast?.(t('dropPickFile', { name }));
      };
      return { list, add, remove, clear, images: list.filter((a) => a.status === 'ready').map((a) => a.image), busy: list.some((a) => a.status === 'uploading'), files, addFile, removeFile, picking, setPicking: pick, seek, dropFiles };
    }

    /** The composer's handlers for images: pasted (a screenshot) or dropped on it. `drop` says one is being dragged over it. */
    function useImageDrop(att) {
      const [drop, setDrop] = useState(false);
      return {
        drop,
        onPaste: (e) => {
          const files = imageFiles(e?.clipboardData?.files);
          if (!files.length) return;
          e.preventDefault?.();
          att.add(files);
        },
        box: {
          'data-drop': drop || undefined,
          onDragOver: (e) => {
            if (!dragsFiles(e)) return;
            e.preventDefault?.();
            if (!drop) setDrop(true);
          },
          onDragLeave: (e) => {
            if (e?.currentTarget?.contains?.(e.relatedTarget)) return;
            setDrop(false);
          },
          onDrop: (e) => {
            if (!dragsFiles(e)) return;
            e.preventDefault?.();
            setDrop(false);
            // Images are attached; other files are referenced (see `dropFiles`).
            const dropped = Array.from(e.dataTransfer.files ?? []);
            const images = imageFiles(dropped);
            if (images.length) att.add(images);
            att.dropFiles(dropped.filter((f) => !images.includes(f)));
          },
        },
      };
    }

    /** The "attach an image" button of a composer, with its hidden file picker. */
    function AttachButton({ t, att, attr, size = 34 }) {
      const input = useRef(null);
      return h(
        'span',
        { style: { display: 'inline-flex', flex: 'none' } },
        h('input', {
          ref: input,
          type: 'file',
          accept: IMAGE_ACCEPT,
          multiple: true,
          style: { display: 'none' },
          'data-dsh-bots-attach-input': attr,
          onChange: (e) => {
            att.add(e.target.files);
            try {
              e.target.value = '';
            } catch {
              // Picking the same file again is a nicety.
            }
          },
        }),
        h(Btn, { kind: 'ghost', icon: Icon.image(16), title: t('attachImage'), disabled: att.list.length >= MAX_ATTACH, onClick: () => input.current?.click?.(), 'data-dsh-bots-attach': attr, style: { width: size, height: size, borderRadius: 9 } }),
      );
    }

    /** The "reference a file" button of a composer: it opens (and closes) the picker above the box. */
    function FileButton({ t, att, attr, size = 34 }) {
      return h(Btn, { kind: 'ghost', icon: Icon.file(16), title: t('attachFile'), 'aria-expanded': att.picking, onClick: () => att.setPicking(!att.picking), 'data-dsh-bots-file-button': attr, style: { width: size, height: size, borderRadius: 9, flex: 'none' } });
    }

    /**
     * The picker of a composer: files of this computer, searched by name or path as the Host lists them. It
     * starts in the folder the conversation works in (`scope`: `bot=<id>` or `ticket=<id>`), and a bot is not
     * tied to it: a full path typed or pasted (`/…`, `~/…`) looks in the folder it names, and "Another folder"
     * opens the Host's folder dialog. One click references a file; it stays open for more.
     */
    function FilePicker(props) {
      // A drop opens it anew, on the dropped file's name.
      return props.att.picking ? h(FilePickerList, { ...props, key: props.att.seek?.n ?? 0 }) : null;
    }
    function FilePickerList({ t, att, scope, attr, env, full: fullPaths = false }) {
      const [q, setQ] = useState(() => str(att.seek?.q));
      const settled = useDebounced(q, 200).trim();
      // A cleared box asks at once (as when another folder is chosen): the old words are not searched there.
      const asked = q.trim() === '' ? '' : settled;
      const [dir, setDir] = useState('');
      const [found, setFound] = useState(null);
      const [pickError, setPickError] = useState('');
      useEffect(() => {
        let live = true;
        const settle = (r) => {
          if (live) setFound(r && r.ok && Array.isArray(r.files) ? r : { ok: false, reason: str(r?.reason) });
        };
        Promise.resolve(getJson(`files?${scope}&q=${encodeURIComponent(asked)}${dir ? `&dir=${encodeURIComponent(dir)}` : ''}`)).then(settle, () => settle(null));
        return () => {
          live = false;
        };
      }, [scope, asked, dir]);
      const close = () => att.setPicking(false);
      const full = att.files.length >= MAX_ATTACH;
      // A file of the conversation's folder is referenced by its path there, one elsewhere by its full path
      // (every one, with `full`: a new card's folder changes with its project).
      const refOf = (path) => (found?.elsewhere || fullPaths ? `${str(found.root).replace(/[\\/]+$/, '')}/${path}` : path);
      const canPick = typeof env?.pickDirectory === 'function' && env.canPickDirectory?.() !== false;
      const pickDir = () => {
        setPickError('');
        Promise.resolve()
          .then(() => env.pickDirectory())
          .then(
            (picked) => {
              if (typeof picked !== 'string' || picked === '') return;
              setQ('');
              setDir(picked);
            },
            () => setPickError(t('pickFailed')),
          );
      };
      return h(
        'div',
        { className: 'dshb-filepick', 'data-dsh-bots-file-picker': attr },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 6, color: C.muted } },
          Icon.search(13),
          h('input', {
            'data-dsh-bots-file-search': attr,
            value: q,
            autoFocus: true,
            placeholder: t('filePickerSearch'),
            'aria-label': t('filePickerSearch'),
            onChange: (e) => setQ(e.target.value),
            onKeyDown: (e) => {
              if (e.key !== 'Escape') return;
              e.stopPropagation?.();
              close();
            },
            style: { flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', color: C.primary, font: 'inherit', fontSize: SMALL },
          }),
          h('button', { type: 'button', className: 'dshb-fileref-x', title: t('close'), 'aria-label': t('close'), 'data-dsh-bots-file-picker-close': attr, onClick: close }, Icon.close(12)),
        ),
        found?.ok && found.root
          ? h(
              'div',
              { style: { display: 'flex', alignItems: 'baseline', gap: 10, fontSize: TINY, color: C.faint, minWidth: 0 } },
              h('span', { 'data-dsh-bots-file-root': found.root, 'data-elsewhere': found.elsewhere || undefined, title: found.root, style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, t('filePickerIn', { dir: found.root })),
              dir ? h('button', { type: 'button', className: 'dshb-link', 'data-dsh-bots-file-dir-reset': attr, onClick: () => setDir(''), style: { flex: 'none', fontSize: TINY } }, t('filePickerHome')) : null,
              canPick ? h('button', { type: 'button', className: 'dshb-link', 'data-dsh-bots-file-dir': attr, onClick: pickDir, style: { flex: 'none', fontSize: TINY } }, t('filePickerFolder')) : null,
            )
          : null,
        pickError ? h('div', { style: { fontSize: TINY, color: C.error, padding: '0 6px' } }, pickError) : null,
        found === null
          ? h('div', { style: { fontSize: TINY, color: C.faint, padding: '2px 6px' } }, t('loading'))
          : !found.ok
            ? h('div', { 'data-dsh-bots-file-picker-failed': true, style: { fontSize: TINY, color: C.error, padding: '2px 6px' } }, found.reason || t('filePickerFailed'))
            : found.files.length
              ? h(
                  'div',
                  { className: 'dshb-filepick-list' },
                  found.files.map((path) => {
                    const dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
                    const ref = refOf(path);
                    const picked = att.files.includes(ref);
                    return h(
                      'button',
                      { key: path, type: 'button', className: 'dshb-filepick-row', title: ref, disabled: picked || full, 'data-dsh-bots-file-option': path, 'data-picked': picked || undefined, onClick: () => att.addFile(ref) },
                      h('span', { style: { flex: 'none', display: 'inline-flex', alignSelf: 'center', color: picked ? C.label : C.muted } }, picked ? Icon.check(12) : Icon.file(12)),
                      h('span', { style: { flex: 'none', maxWidth: '60%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 } }, baseName(path)),
                      dir ? h('span', { style: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: C.faint } }, dir) : null,
                    );
                  }),
                )
              : h('div', { 'data-dsh-bots-file-picker-empty': true, style: { fontSize: TINY, color: C.faint, padding: '2px 6px' } }, t('filePickerEmpty')),
        found?.ok && found.truncated ? h('div', { style: { fontSize: TINY, color: C.faint, padding: '0 6px' } }, t('filePickerMore')) : null,
      );
    }

    /** The listing supplies single names. Build every path from the directory we requested. */
    function previewFolderEntries(entries) {
      const seen = new Set();
      return entries.filter((entry) => {
        const name = entry?.name;
        if (entry?.type !== 'directory' && entry?.type !== 'file') return false;
        if (typeof name !== 'string' || ['', '.', '..', '~'].includes(name.trim())) return false;
        if (/[\\/\x00-\x1f\x7f]/.test(name) || /^[a-z]:/i.test(name) || seen.has(name)) return false;
        seen.add(name);
        return true;
      });
    }

    function PreviewFolder({ t, files, sessionId, onSelect, menu, root }) {
      const [folder, setFolder] = useState(null);
      const request = useRef(null);
      useEffect(() => () => {
        const active = request.current;
        if (active && active.files === files && active.sessionId === sessionId) active.controller.abort();
      }, [files, sessionId]);
      if (typeof files?.list !== 'function' || typeof sessionId !== 'string' || !sessionId.trim() || typeof onSelect !== 'function') return null;

      const current = folder?.files === files && folder.sessionId === sessionId && !folder.controller.signal.aborted ? folder : null;
      const close = () => {
        request.current?.controller.abort();
        setFolder(null);
      };
      const browse = async (path) => {
        request.current?.controller.abort();
        const controller = new AbortController();
        const pending = { files, sessionId, path, controller };
        request.current = pending;
        setFolder(pending);
        let entries = null;
        let truncated = false;
        try {
          const result = await files.list(sessionId, path, controller.signal);
          if (controller.signal.aborted) return;
          if (result?.ok === true && Array.isArray(result.value?.entries)) {
            entries = previewFolderEntries(result.value.entries);
            truncated = result.value.truncated === true;
          }
        } catch {
          // The folder may have moved while its parent was on screen.
        }
        if (!controller.signal.aborted) setFolder({ ...pending, entries, truncated });
      };
      const button = { type: 'button', className: 'dshb-filepick-row' };
      const rowStyle = { alignItems: 'center' };
      const ellipsis = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
      const noteStyle = { color: C.muted, fontSize: TINY, padding: '3px 6px' };
      const entryButton = ({ name, type }) => {
        const path = current.path === '.' ? name : `${current.path}/${name}`;
        const directory = type === 'directory';
        const select = () => {
          close();
          onSelect(path);
        };
        return h(
          'button',
          { ...button, key: name, 'data-dsh-bots-preview-folder-entry': path, 'data-kind': type, title: path, style: rowStyle, onContextMenu: directory ? undefined : (e) => menu(e, { sessionId, path }), onClick: directory ? () => browse(path) : select },
          directory ? Icon.folder(13) : Icon.file(13),
          h('span', { style: ellipsis }, directory ? `${name}/` : name),
        );
      };
      let status;
      if (current && !current.entries?.length) {
        if (current.entries === undefined) status = t('loading');
        else status = t(current.entries === null ? 'filePickerFailed' : 'previewFolderEmpty');
      }
      return h(
        'div',
        { 'data-dsh-bots-preview-folder': true, style: { flex: 'none', minWidth: 0, padding: '4px 10px', borderBottom: `1px solid ${C.border1}` } },
        h(
          'button',
          { ...button, 'data-dsh-bots-preview-folder-toggle': true, 'aria-expanded': !!current, onClick: current ? close : () => browse('.'), style: { ...rowStyle, width: '100%' } },
          Icon.folder(14), t('previewFolderLabel'),
          root ? h('span', { className: 'dshb-preview-path', title: root }, baseName(root)) : null,
          h('span', { style: { display: 'inline-flex', marginLeft: 'auto', transform: current ? undefined : 'rotate(-90deg)' } }, Icon.chevron(12)),
        ),
        current && h(
          'div',
          { 'data-dsh-bots-preview-folder-path': current.path },
          current.path !== '.' && h(
            'button',
            { ...button, 'data-dsh-bots-preview-folder-up': true, title: t('previewFolderUp'), 'aria-label': t('previewFolderUp'),
              style: { ...rowStyle, maxWidth: '100%', color: C.muted }, onClick: () => browse(current.path.split('/').slice(0, -1).join('/') || '.') },
            Icon.back(12), h('span', { style: ellipsis }, current.path),
          ),
          status && h('div', { role: 'status', style: noteStyle }, status),
          h('div', { className: 'dshb-filepick-list' }, current.entries?.map(entryButton)),
          current.truncated && h('div', { style: noteStyle }, t('previewFolderTruncated')),
        ),
      );
    }

    // --- files a bot handed over (Bots 0.22) ----------------------------------------------------
    /** Whether the Host can open a file on its desktop (Harness's `present.host`): asked once, again after a failure. */
    let deliveredHost = null;
    const deliveredHostInfo = () =>
      (deliveredHost ??= fetch('api/present.host', { cache: 'no-store', credentials: 'same-origin' })
        .then((r) => (r && r.ok ? r.json() : null))
        .catch(() => null)
        .then((v) => {
          if (!v || typeof v !== 'object') deliveredHost = null;
          return v && typeof v === 'object' ? v : null;
        }));
    /**
     * The files a bot handed over with its words (`present`), a card each: a click previews it in
     * Bots (in Harness on older hosts); the buttons open it in its own app on this
     * computer (when Harness can) and download it. Each is reached by where Harness recorded it.
     */
    function DeliveredFiles({ t, files, align, onPreview }) {
      const list = (Array.isArray(files) ? files : []).filter(isDelivery);
      if (!list.length) return null;
      return h('div', { className: 'dshb-dfiles', 'data-dsh-bots-delivered': list.length, style: align ? { justifyContent: align } : undefined }, list.map((f) => h(DeliveredCard, { key: `${f.sessionId}:${f.seq}:${f.index}`, t, f, onPreview })));
    }
    function DeliveredCard({ t, f, onPreview }) {
      const [state, setState] = useState(f.missing ? 'gone' : '');
      const [host, setHost] = useState(null);
      useEffect(() => {
        let live = true;
        void deliveredHostInfo().then((v) => {
          if (live) setHost(v);
        });
        return () => {
          live = false;
        };
      }, []);
      useEffect(() => {
        if (f.missing) setState('gone');
      }, [f.missing]);
      const name = str(f.name) || baseName(f.path);
      const gone = state === 'gone';
      const canOpen = !gone && host?.available === true;
      const canPreview = !gone && (onPreview || hostEnv?.canPreview?.());
      const previewHint = onPreview ? 'previewHere' : 'deliveredPreview';
      const coords = new URLSearchParams({ sessionId: f.sessionId, seq: String(f.seq), index: String(f.index) }).toString();
      const download = `${R}delivered/${encodeURIComponent(f.sessionId)}/${f.seq}/${f.index}`;
      // A failure says so on the card for a moment; a file that is gone stays so.
      const fail = (next) => {
        setState(next);
        if (next !== 'gone') setTimeout(() => setState((s) => (s === next ? '' : s)), 4000);
      };
      const open = () => {
        if (state === 'opening') return;
        setState('opening');
        fetch(`api/present.open?${coords}`, { method: 'POST', cache: 'no-store', credentials: 'same-origin' })
          .then((r) => (r && r.ok ? setState((s) => (s === 'opening' ? '' : s)) : fail(r?.status === 404 ? 'gone' : 'openFailed')))
          .catch(() => fail('openFailed'));
      };
      const save = () =>
        fetch(download, { method: 'HEAD', cache: 'no-store', credentials: 'same-origin' })
          .then((r) => {
            if (!r || !r.ok) return fail(r?.status === 404 ? 'gone' : 'saveFailed');
            const a = document.createElement('a');
            a.href = download;
            a.download = name;
            a.rel = 'noopener';
            document.body.appendChild(a);
            a.click();
            a.remove();
          })
          .catch(() => fail('saveFailed'));
      const main = () => {
        if (gone) return;
        if (onPreview) return onPreview(f, () => setState('gone'));
        if (canPreview && hostEnv.previewFile(f)) return;
        if (canOpen) open();
        else void save();
      };
      const sub = gone
        ? t('deliveredGone')
        : state === 'opening'
          ? t('deliveredOpening')
          : state === 'openFailed'
            ? t('deliveredOpenFailed')
            : state === 'saveFailed'
              ? t('deliveredSaveFailed')
              : str(f.description).trim() || t(canPreview ? previewHint : canOpen ? 'deliveredOpenHint' : 'deliveredSaveHint');
      const action = (attr, title, icon, onClick, disabled) =>
        h(
          'button',
          {
            type: 'button',
            className: 'dshb-dfile-act',
            [attr]: name,
            title,
            'aria-label': `${title}: ${name}`,
            disabled,
            onClick: (e) => {
              e?.stopPropagation?.();
              onClick();
            },
          },
          icon,
        );
      return h(
        'div',
        { className: 'dshb-dfile', 'data-dsh-bots-delivered-file': name, 'data-missing': gone || undefined, title: `${f.path}${canPreview ? `\n${t(previewHint)}` : ''}` },
        h('button', { type: 'button', className: 'dshb-dfile-main', 'data-dsh-bots-delivered-preview': name, 'aria-label': `${t(canPreview ? previewHint : canOpen ? 'deliveredOpen' : 'deliveredSave')}: ${name}`, disabled: gone, onClick: main }),
        h('span', { style: { display: 'inline-flex', flex: 'none', color: gone ? C.faint : C.muted, pointerEvents: 'none' } }, Icon.file(20)),
        h(
          'div',
          { className: 'dshb-dfile-body' },
          h('span', { className: 'dshb-dfile-name', style: gone ? { color: C.faint } : undefined }, name),
          h('span', { className: 'dshb-dfile-sub', 'data-error': gone || state === 'openFailed' || state === 'saveFailed' || undefined, role: state ? 'status' : undefined }, sub),
        ),
        canOpen ? action('data-dsh-bots-delivered-open', t('deliveredOpen'), Icon.open(15), open, state === 'opening') : null,
        action('data-dsh-bots-delivered-save', t('deliveredSave'), Icon.download(15), () => void save(), gone),
      );
    }

    // The workspace API brings back bytes, never a navigable page on the Harness origin.
    function previewKind(path) {
      const ext = baseName(path).toLowerCase().split('.').pop();
      if (['html', 'htm'].includes(ext)) return 'html';
      if (['md', 'markdown'].includes(ext)) return 'markdown';
      if (['png', 'jpeg', 'jpg', 'gif', 'webp'].includes(ext)) return `image/${ext === 'jpg' ? 'jpeg' : ext}`;
      return /^(txt|log|csv|tsv|json|ya?ml|toml|xml|css|[cm]?[jt]sx?|py|sh|sql|go|rs|java|[ch](pp)?)$/.test(ext) ? 'text' : '';
    }
    function staticHtml(text) {
      // A template is inert while we discard navigation and nested documents. The actual boundary is
      // the scriptless, opaque-origin iframe and its deny-by-default CSP, before any file content.
      const template = document.createElement('template');
      template.innerHTML = text;
      for (const el of template.content.querySelectorAll('base,meta,link,script,iframe,frame,object,embed')) el.remove();
      for (const el of template.content.querySelectorAll('a,area')) el.replaceWith(...el.childNodes);
      return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">${template.innerHTML}`;
    }
    // For external links, only pages on an explicitly configured OAA server are eligible. Never turn arbitrary
    // chat URLs, /s/ shares or local HTML into executable frames. No Agent credential here.
    function oaaOrigin(url) {
      if (!store.state?.apps?.some?.((a) => a.template === 'open-agent-artifacts')) return '';
      try {
        const u = new URL(url);
        const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
        if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) return '';
        if (u.origin === globalThis.location?.origin) return '';
        return store.state.apps.some((a) => a.template === 'open-agent-artifacts' && !a.issue && a.values?.origin === u.origin) ? u.origin : '';
      } catch { return ''; }
    }
    const pageIdPattern = /^[A-Za-z0-9_-]{1,128}$/;
    function artifactLink(url, text) {
      const origin = oaaOrigin(url);
      if (!origin) return null;
      const u = new URL(url);
      const id = u.pathname.slice(3);
      if (!pageIdPattern.test(id) || url !== origin + '/p/' + id) return null;
      const before = str(text).split(url, 1)[0];
      const label = before.match(/\[([^\]\n]{1,120})\]\($/)?.[1];
      return { url, origin, id, title: label || id };
    }
    const LOCAL_MARKER = /\[\[artifact:([a-zA-Z0-9_-]{1,128})\|([^\]\[|\r\n]{1,100})\]\]/g;
    function localLinks(text) {
      if (!store.state?.localArtifacts) return [];
      const pages = new Map();
      for (const [marker, id, title] of str(text).matchAll(LOCAL_MARKER)) {
        pages.set(id, { id, title, marker, local: true, url: 'local:' + id });
      }
      return [...pages.values()];
    }
    function artifactLinks(text) {
      const local = localLinks(text);
      if (!store.state?.apps?.some?.((a) => a.template === 'open-agent-artifacts')) return local;
      return local.concat(linksIn(text).map((url) => artifactLink(url, text)).filter(Boolean));
    }
    // The opaque id survives Host restarts. Resolve it only on demand, through the authenticated
    // DSH panel. No listening port, viewer grant or writer key is taken from a chat message.
    async function localView(id) {
      const result = await postJson('local-artifacts/view', { id });
      if (!result?.ok || !/^http:\/\/127\.0\.0\.1:\d+$/.test(result.origin) || !result.token ||
          result.origin === globalThis.location?.origin) return null;
      return result;
    }
    function LocalArtifact(props) {
      const { t, page, onClose } = props;
      const [view, setView] = useState(undefined);
      const [retry, setRetry] = useState(0);
      useEffect(() => {
        let live = true;
        setView(undefined);
        void localView(page.id).then((v) => { if (live) setView(v); });
        return () => { live = false; };
      }, [page.id, retry]);
      if (view) return h(ArtifactView, { ...props, grant: view.token,
        page: { ...page, origin: view.origin, url: view.origin + '/p/' + page.id } });
      return h(ResizablePane, { kind: 'preview', t, className: 'dshb-preview' },
        h('div', { className: 'dshb-preview-head' }, h('b', { style: { flex: 1 } }, page.title),
          h(Btn, { kind: 'ghost', title: t('close'), icon: Icon.close(), onClick: onClose })),
        h('div', { className: 'dshb-results-empty', role: 'status' }, t(view === null ? 'oaLocalFail' : 'loading'),
          view === null ? h(Btn, { onClick: () => setRetry((n) => n + 1) }, t('refresh')) : null));
    }
    function ArtifactButton({ t, page, open }) {
      return h('button', { type: 'button', className: 'dshb-result-file dshb-oaa', title: page.local ? page.title : page.url,
        'data-dsh-bots-artifact': page.id, onClick: () => open(page) },
        h('span', { className: 'dshb-result-icon' }, Icon.layers(18)),
        h('span', { style: { minWidth: 0, flex: 1 } },
          h('b', { className: 'dshb-dfile-name' }, page.title),
          h('span', { className: 'dshb-preview-path' }, page.local ? t('oaLocal') : t('oaPage') + ' · ' + new URL(page.url).host)),
        Icon.arrow(14));
    }

    // The viewer signs in to OAA independently. Trust only this frame and its exact origin;
    // navigation updates the draft target, never the set of trusted servers.
    function ArtifactView({ t, page, composer, target, notify, onBack, onClose, grant }) {
      const viewer = useRef(grant);
      const authorize = () => {
        if (page.local && viewer.current) frame.current?.contentWindow?.postMessage({ type: 'oad:token', token: viewer.current }, page.origin);
      };
      const frame = useRef(null);
      const [current, setCurrent] = useState(page);
      const [pinned, setPinned] = useState(null);
      const [versions, setVersions] = useState(null);
      const history = useRef(null);
      const showHistory = async () => {
        history.current?.abort();
        if (versions) { setVersions(null); return; }
        const request = new AbortController();
        history.current = request;
        setVersions('loading');
        try {
          // Browser identity only. Never proxy a viewer's permission check through the bot.
          const r = await fetch(current.origin + '/api/v1/artifacts/' + current.id + '/versions', {
            credentials: page.local ? 'omit' : 'include', redirect: 'error', signal: request.signal, referrerPolicy: 'no-referrer', cache: 'no-store',
            ...(page.local ? { headers: { authorization: 'Bearer ' + viewer.current } } : {}),
          });
          const rows = r.ok && (await r.json()).versions;
          if (!Array.isArray(rows)) throw new Error('history unavailable');
          const seqs = [...new Set(rows.map((v) => v?.seq).filter((n) => Number.isSafeInteger(n) && n > 0))].sort((a, b) => b - a);
          if (!request.signal.aborted) setVersions(seqs.length ? seqs : 'error');
        } catch {
          if (!request.signal.aborted) setVersions('error');
        }
      };
      useEffect(() => () => history.current?.abort(), [current.id]);
      const [status, setStatus] = useState('loading');
      const [revision, setRevision] = useState(0);
      const bootstrap = useRef({ token: grant });
      useEffect(() => {
        if (typeof window?.addEventListener !== 'function') return;
        const timer = setTimeout(() => setStatus((s) => s === 'loading' ? 'slow' : s), 9000);
        const receive = (event) => {
          if (!frame.current || event.source !== frame.current.contentWindow || event.origin !== page.origin) return;
          const msg = event.data;
          if (msg?.type === 'oad:auth-required') {
            if (!page.local) return setStatus('auth');
            const source = event.source;
            void localView(current.id).then((v) => {
              if (source !== frame.current?.contentWindow) return;
              if (!v || v.origin !== page.origin) return setStatus('auth');
              viewer.current = v.token;
              authorize();
            });
            return;
          }
          if (!['oad:ready', 'oad:navigate'].includes(msg?.type) || typeof msg.pageId !== 'string' || !pageIdPattern.test(msg.pageId)) return;
          if (page.local && msg.pageId !== page.id) return;
          if (msg.pageId !== current.id) { setVersions(null); setPinned(null); }
          setStatus('ready');
          setCurrent((old) => ({
            origin: page.origin, id: msg.pageId, url: page.origin + '/p/' + msg.pageId,
            title: str(msg.title).slice(0, 120) || (old.id === msg.pageId ? old.title : msg.pageId),
          }));
        };
        window.addEventListener('message', receive);
        return () => { clearTimeout(timer); window.removeEventListener('message', receive); };
      }, [page.origin, current.id, revision]);
      const reload = (version) => {
        bootstrap.current = { token: viewer.current };
        setPinned(version);
        setStatus('loading');
        setRevision((n) => n + 1);
      };
      const insert = (revise) => {
        if (!composer?.current) return notify(t('wsUnavailable'), 'error');
        const link = page.local ? page.marker + (pinned ? ' v' + pinned : '') : pinned ? current.url + '/full?version=' + pinned : current.url;
        const prompt = revise ? t(page.local ? 'oaLocalRequest' : 'oaRequest', { url: link }) : link;
        if (composer.current(null, prompt)) notify(t('wsAdded'));
      };
      return h(ResizablePane, { kind: 'preview', t, className: 'dshb-preview', 'aria-label': t('oaPage'), 'data-dsh-bots-artifact-pane': current.id },
        h('div', { className: 'dshb-preview-head' },
          h('button', { type: 'button', className: 'dshb-dfile-act', 'aria-label': t('wsTitle'), onClick: onBack }, Icon.back(16)),
          h('div', { style: { flex: 1, minWidth: 0 } },
            h('div', { className: 'dshb-dfile-name', style: { color: C.primary } }, current.title),
            h('div', { className: 'dshb-preview-path', title: page.local ? page.title : current.url }, page.local ? t('oaLocal') : new URL(current.url).host)),
          h('button', { type: 'button', className: 'dshb-dfile-act', title: t('refresh'), 'aria-label': t('refresh'),
            onClick: () => reload(pinned) }, Icon.refresh()),
          h('button', { type: 'button', className: 'dshb-dfile-act', title: t('oaVersions'), 'aria-label': t('oaVersions'),
            'data-dsh-bots-artifact-history': true, 'aria-expanded': Boolean(versions), onClick: showHistory }, Icon.clock(15)),
          !page.local && h('a', { className: 'dshb-dfile-act', href: pinned ? current.url + '/full?version=' + pinned : current.url, rel: 'noopener noreferrer', target: '_blank', title: t('oaOpen'), 'aria-label': t('oaOpen') }, Icon.open()),
          h('button', { type: 'button', className: 'dshb-dfile-act', 'aria-label': t('close'), onClick: onClose }, Icon.close())),
        versions || pinned ? h('div', { className: 'dshb-oa-versions' },
          h('button', { type: 'button', 'aria-pressed': pinned === null, onClick: () => reload(null) }, t('oaLive')),
          Array.isArray(versions) ? versions.map((v) => h('button', { type: 'button', key: v, 'aria-pressed': pinned === v,
            'data-dsh-bots-artifact-version': v, onClick: () => reload(v) }, 'v' + v)) : h('span', null, versions ? t(versions === 'loading' ? 'loading' : 'oaHistoryError') : 'v' + pinned)) : null,
        status !== 'ready' ? h('div', { role: 'status', style: { padding: '6px 12px', color: C.muted, fontSize: SMALL } },
          t(status === 'loading' ? 'loading' : page.local ? 'oaLocalFail' : 'oaFallback')) : null,
        h('iframe', { ref: frame, key: revision, title: current.title, referrerPolicy: 'no-referrer',
          sandbox: 'allow-scripts allow-same-origin allow-forms',
          // OAA consumes the fragment before its first API call. Changing it on a renewal
          // would reload the artifact; only take a new bootstrap value when switching frames.
          src: current.url + (pinned ? '/full?version=' + pinned + '&' : page.local ? '/full?' : '?') + 'embed=1&lang=' + langOf(t)
            + (page.local ? '#token=' + encodeURIComponent(bootstrap.current.token) : ''),
          style: { width: '100%', flex: 1, minHeight: 0, border: 0 } }),
        composer ? h('div', { className: 'dshb-result-actions' },
          h('span', { className: 'dshb-preview-path' }, t(`wsTarget_${target}`)),
          h(Btn, { size: 'sm', onClick: () => insert(false) }, t('oaReference')),
          h(Btn, { size: 'sm', kind: 'primary', icon: Icon.edit(), 'data-dsh-bots-artifact-revise': true, onClick: () => insert(true) }, t('wsRevise'))) : null);
    }


    // A workspace lives beside one composer. Keep a delivery's original session even when
    // a task reports to a different bot. Only the visible conversation supplies its files.
    const isDelivery = (f) => f && typeof f.path === 'string' && f.path !== '' && typeof f.sessionId === 'string' && f.sessionId && Number.isSafeInteger(f.seq) && Number.isSafeInteger(f.index);
    function useWorkspace(env, rows, sessionId, composer, target) {
      const owner = useRef(false);
      const byPath = new Map();
      const pagesByUrl = new Map();
      for (const row of rows) {
        if (row?.from === 'user' || row?.kind === 'ask') continue;
        for (const page of artifactLinks(row?.text)) if (!pagesByUrl.has(page.url)) pagesByUrl.set(page.url, page);
      }
      const pages = Array.from(pagesByUrl.values());
      const chat = target === 'chat' || target === 'thread';
      const deliveries = env.workspaceFiles?.() ? rows.flatMap((row) => chat ? deliveredOf(row) : row?.files ?? []) : [];
      for (const f of deliveries) {
        if (!isDelivery(f)) continue;
        const id = JSON.stringify([f.sessionId, f.path]);
        if (!byPath.has(id)) byPath.set(id, f);
      }
      const list = Array.from(byPath.values());
      const set = env.setWorkspace;
      // Keep the list live when a report arrives, without changing the selected file or draft.
      const signature = JSON.stringify([list, pages]);
      useEffect(() => {
        if (set && owner.current) set((p) => p?.owner === owner ? { ...p, list, pages, composer, home: sessionId } : p);
      }, [signature, sessionId, composer, set]);
      useEffect(() => () => {
        if (owner.current) set?.((p) => p?.owner === owner ? null : p);
      }, [set]);
      const open = (f, onGone, page) => {
        owner.current = true;
        set({ owner, list, pages, page, composer, target, home: sessionId, f: f ?? { sessionId: sessionId || list[0]?.sessionId }, path: f?.path ?? '', onGone });
      };
      return {
        preview: set && env.workspaceFiles?.() ? open : null,
        artifact: set ? (page) => open(null, null, page) : null,
        button(t) {
          const count = list.length + pages.length;
          if (!set || (!count && !store.state?.localArtifacts && !(sessionId && env.workspaceFiles()?.list))) return null;
          const expanded = env.workspaceOwner === owner;
          return h(Btn, {
            kind: expanded ? 'primary' : 'default', size: target === 'chat' ? undefined : 'sm', icon: Icon.layers(14),
            'data-dsh-bots-workspace': target, title: t('wsTitle'), 'aria-expanded': expanded,
            onClick: () => expanded ? set(null) : open(),
          }, t('wsTitle'), count ? h('b', null, count) : null);
        },
      };
    }

    // A compact, display-only folder label. Keep the original path for reads and references.
    function outputFolder(path, root) {
      const folder = path.replace(/\\/g, '/').split('/').slice(0, -1).join('/');
      const base = str(root).replace(/\\/g, '/').replace(/\/+$/, '');
      const parts = (base && (folder === base || folder.startsWith(base + '/'))
        ? base.split('/').pop() + folder.slice(base.length)
        : folder || base).split('/').filter(Boolean);
      return (parts.length > 2 ? '… / ' : '') + parts.slice(-2).join(' / ');
    }

    function OutputList({ t, list, pages, onArtifact, select, menu, sessionDir, initialQuery }) {
      const [query, setQuery] = useState(initialQuery);
      const needle = query.trim().toLowerCase();
      const matches = pages.filter((p) => (p.title + ' ' + p.url).toLowerCase().includes(needle));
      const shown = list.filter((f) => [f.path, f.description].join(' ').toLowerCase().includes(needle));
      return h('div', { className: 'dshb-scroll dshb-results-list' },
        list.length + pages.length > 5 || query ? h('input', { className: 'dshb-input', type: 'search', placeholder: t('wsSearch'), 'aria-label': t('wsSearch'), value: query, onChange: (e) => setQuery(e.target.value) }) : null,
        matches.map((page) => h(ArtifactButton, { key: page.url, t, page, open: () => onArtifact(page, query) })),
        !matches.length && !shown.length ? h('div', { className: 'dshb-results-empty' }, Icon.layers(28), query ? t('wsNoMatch') : t('wsEmpty')) : null,
        shown.map((f) => {
          const kind = previewKind(f.path);
          const folder = outputFolder(f.path, sessionDir?.(f.sessionId));
          return h('div', { key: JSON.stringify([f.sessionId, f.path]), className: 'dshb-result-row', onContextMenu: (e) => menu(e, f, query) },
            h('button', { type: 'button', className: 'dshb-result-file', title: f.path, onClick: () => select(f, query), 'data-dsh-bots-result': f.path },
              h('span', { className: 'dshb-result-icon', 'data-kind': kind.split('/')[0] }, kind.startsWith('image/') ? Icon.image(18) : Icon.file(18)),
              h('span', { style: { minWidth: 0 } },
                h('b', { className: 'dshb-dfile-name' }, baseName(f.path)),
                h('span', { className: 'dshb-preview-path' }, f.missing ? t('deliveredGone') : f.description || folder || f.path))),
            h('button', { type: 'button', className: 'dshb-dfile-act', 'aria-label': t('more') + ' · ' + baseName(f.path), onClick: (e) => menu(e, f, query) }, Icon.dots(16)));
        }));
    }

    function FilePreview({ t, preview, files, onSelect, onClose, env }) {
      const { f, path, list, pages, composer, target } = preview;
      const [revision, setRevision] = useState(0);
      const [menu, setMenu] = useState(null);
      const [quote, setQuote] = useState('');
      const sessionId = f.sessionId;
      const root = env.sessionDir?.(sessionId);
      const latest = list.find((entry) => entry.sessionId === sessionId && entry.path === path);
      const updated = latest && Number.isSafeInteger(f.seq) && latest.seq > f.seq;
      const absolute = /^(?:\/|[A-Za-z]:[\\/]|\\\\)/;
      const refPath = (entry) => {
        if (absolute.test(entry.path)) return entry.path;
        // A relative path from a relayed report must never resolve under the receiving bot.
        if (root && entry.sessionId === sessionId && absolute.test(root)) return root.replace(/[\\/]+$/, '') + '/' + entry.path;
        return preview.home === entry.sessionId ? entry.path : '';
      };
      const add = (entry, revise, selection = '') => {
        const ref = refPath(entry);
        if (!composer?.current || !ref) return env.notify(t('wsUnavailable'), 'error');
        const prompt = selection ? t('wsExcerpt', { text: selection }) : revise ? t('wsPrompt') : '';
        if (composer.current(ref, prompt)) env.notify(t('wsAdded'));
      };
      const openMenu = (e, entry, query = preview.query) => {
        e.preventDefault();
        const rect = e.currentTarget?.getBoundingClientRect?.();
        const x = e.clientX || rect?.right || 0, y = e.clientY || rect?.bottom || 0;
        const host = e.currentTarget?.closest?.('.dshb-preview')?.getBoundingClientRect?.();
        setMenu({ entry, query, left: Math.max(4, Math.min(x - (host?.left ?? 0), (host?.width ?? 240) - 214)),
          top: Math.max(4, Math.min(y - (host?.top ?? 0), (host?.height ?? 240) - 176)) });
      };
      const copy = async (value) => {
        try { await navigator.clipboard.writeText(value); env.notify(t('copied')); }
        catch { env.notify(t('wsCopyFailed'), 'error'); }
      };
      const select = (entry, query = preview.query) => onSelect({ ...preview, f: entry, path: entry.path, query, onGone: undefined });
      const refresh = () => {
        if (updated) select(latest);
        else { setRevision((n) => n + 1); setQuote(''); }
      };
      const current = path === f.path ? f : { sessionId, path };
      const menuItems = menu && [
        { id: 'preview', label: t('previewHere'), icon: Icon.eye(), run: () => select(menu.entry, menu.query) },
        { id: 'copy', label: t('wsCopy'), icon: Icon.file(), run: () => copy(refPath(menu.entry) || menu.entry.path) },
        ...(composer ? [
          { id: 'attach', label: t('wsAttach'), icon: Icon.plus(), disabled: !refPath(menu.entry), run: () => add(menu.entry, false) },
          { id: 'revise', label: t('wsRevise'), icon: Icon.edit(), disabled: !refPath(menu.entry), run: () => add(menu.entry, true) },
        ] : []),
      ];
      const file = path ? baseName(path) : t('wsTitle');
      return h(ResizablePane, { kind: 'preview', t, className: 'dshb-preview', 'data-dsh-bots-preview-pane': file, 'aria-label': file },
        h('div', { className: 'dshb-preview-head' },
          path ? h('button', { type: 'button', className: 'dshb-dfile-act', title: t('wsTitle'), 'aria-label': t('wsTitle'), 'data-dsh-bots-results-back': true,
            onClick: () => onSelect({ ...preview, path: '', onGone: undefined }) }, Icon.back(16)) : Icon.layers(18),
          h('div', { style: { flex: 1, minWidth: 0 } },
            h('div', { className: 'dshb-dfile-name', style: { color: C.primary } }, file),
            h('div', { className: 'dshb-preview-path', title: path || root }, path ? outputFolder(path, root) || path : t('wsCount', { n: list.length + pages.length }))),
          path ? h('button', { type: 'button', className: 'dshb-dfile-act', title: t('refresh'), 'aria-label': t('refresh'), 'data-dsh-bots-result-refresh': true,
            onClick: refresh }, Icon.refresh()) : null,
          path ? h('button', { type: 'button', className: 'dshb-dfile-act', 'aria-label': t('more'), onClick: (e) => openMenu(e, current) }, Icon.dots()) : null,
          h('button', { type: 'button', className: 'dshb-dfile-act', title: t('close'), 'aria-label': t('close'), 'data-dsh-bots-preview-close': true, onClick: onClose }, Icon.close(16))),
        typeof files?.list === 'function' && sessionId ? h(PreviewFolder, { key: sessionId, t, files, sessionId, menu: openMenu, root, onSelect: (next) => select({ sessionId, path: next }) }) : null,
        updated ? h('button', { type: 'button', className: 'dshb-results-update', style: { margin: '6px 12px' }, onClick: refresh,
          'data-dsh-bots-result-update': true }, Icon.refresh(13), t('wsUpdated')) : null,
        !path && composer && store.state?.localArtifacts ? h('div', { style: { padding: '10px 14px 0' } },
          h(Btn, { icon: Icon.plus(), 'data-dsh-bots-local-create': true, title: t('wsDraftHint'),
            onClick: () => { if (composer.current?.(null, t('oaLocalCreate'))) env.notify(t('wsAdded')); } }, t('oaLocalNew'))) : null,
        path ? h(PreviewBody, { key: revision, t, files, sessionId, path, onGone: path === f.path ? preview.onGone : null, env, onQuote: setQuote })
          : h(OutputList, { t, list, pages, onArtifact: (page, query) => onSelect({ ...preview, page, query }), select, menu: openMenu, sessionDir: env.sessionDir, initialQuery: preview.query ?? '' }),
        path && composer ? h('div', { className: 'dshb-result-actions' },
          h('span', { className: 'dshb-preview-path', title: t('wsDraftHint') }, t(`wsTarget_${target}`)),
          h(Btn, { size: 'sm', icon: Icon.plus(13), title: t('wsDraftHint'), 'data-dsh-bots-result-attach': true, onClick: () => add(current, false) }, t('wsAttach')),
          h(Btn, { size: 'sm', kind: 'primary', icon: Icon.edit(13), title: t('wsDraftHint'), 'data-dsh-bots-result-revise': true, onMouseDown: (e) => e.preventDefault(),
            onClick: () => add(current, true, quote) }, t(quote ? 'wsReviseSelection' : 'wsRevise'))) : null,
        menu ? h('div', { style: { position: 'absolute', left: menu.left, top: menu.top, zIndex: 30 } },
          h(Menu, { items: menuItems, onClose: () => setMenu(null), align: 'left' })) : null);
    }

    function PreviewBody({ t, files, sessionId, path, onGone, env, onQuote }) {
      const [zoom, setZoom] = useState(false);
      const textArea = useRef(null);
      const kind = previewKind(path);
      useEffect(() => {
        if (typeof document === 'undefined' || !document.addEventListener || (kind !== 'markdown' && kind !== 'text')) return;
        const changed = () => {
          const s = document.getSelection?.();
          const node = textArea.current;
          onQuote(node && s && !s.isCollapsed && node.contains(s.anchorNode) && node.contains(s.focusNode) ? s.toString().trim() : '');
        };
        document.addEventListener('selectionchange', changed);
        return () => document.removeEventListener('selectionchange', changed);
      }, [kind, onQuote]);
      const [body, setBody] = useState(null);
      useEffect(() => {
        if (!kind) return;
        const request = new AbortController();
        let url;
        const load = async () => {
          const image = kind.startsWith('image/');
          const length = image ? 2 * 1024 * 1024 : 256 * 1024;
          const result = await files.readBytes(sessionId, path, { range: { length } }, request.signal);
          if (request.signal.aborted) return;
          if (!result.ok) {
            const code = result.error?.code;
            if (code === 'workspace-file/not-found') onGone?.();
            return setBody({ status: code === 'workspace-file/not-found' ? 'deliveredGone' : code === 'workspace-file/too-large' ? 'previewTooLarge' : 'previewFailed' });
          }
          const { data, eof } = result.value;
          if (!eof || data.byteLength > length) return setBody({ status: 'previewTooLarge' });
          if (image) {
            url = URL.createObjectURL(new Blob([data], { type: kind }));
            return setBody({ url });
          }
          const text = new TextDecoder('utf-8', { fatal: true }).decode(data);
          if (text.includes('\0')) return setBody({ status: 'previewUnsupported' });
          setBody(kind === 'html' ? { html: staticHtml(text) } : kind === 'markdown' ? { markdown: miniMarkdown(text, true) } : { text });
        };
        void load().catch(() => { if (!request.signal.aborted) setBody({ status: 'previewFailed' }); });
        return () => { request.abort(); dropUrl(url); };
      }, [files, sessionId, path]);
      const status = !kind ? 'previewUnsupported' : body?.status ?? (!body ? 'loading' : '');
      if (status) return h('div', { role: 'status', style: { padding: 16, color: C.muted, fontSize: SMALL } }, t(status),
        status !== 'loading' && status !== 'deliveredGone' && env.canPreview?.() ? h('div', { style: { marginTop: 8 } }, h('button', { type: 'button', className: 'dshb-link', onClick: () => env.previewFile({ sessionId, path }) }, t('previewInSession'))) : null);
      if (kind === 'html') return h('iframe', { title: baseName(path), sandbox: '', referrerPolicy: 'no-referrer', srcDoc: body.html, style: { flex: 1, minHeight: 0, width: '100%', border: 0, background: '#fff' } });
      return h('div', { ref: textArea, className: 'dshb-scroll', style: { flex: 1 } },
        body.url ? h('button', { type: 'button', title: t(zoom ? 'wsFit' : 'wsActual'), 'aria-pressed': zoom, 'data-dsh-bots-result-zoom': true,
          className: 'dshb-result-image', onClick: () => setZoom((x) => !x) },
          h('img', { src: body.url, alt: baseName(path), onError: () => setBody({ status: 'previewFailed' }), style: { maxWidth: zoom ? 'none' : '100%', display: 'block', margin: 'auto' } }))
          : kind === 'markdown' ? h('div', { className: 'dshb-rich dshb-mdf', style: { padding: '16px 22px' } }, body.markdown)
            : h('pre', { className: 'dshb-preview-text' }, body.text));
    }

    /** A message's file references: a chip each, with the file's name (its full path as the tooltip). */
    function MessageFiles({ files, align = 'flex-start' }) {
      if (!files?.length) return null;
      return h(
        'div',
        { style: { display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: align, minWidth: 0 } },
        files.map((f) => h('span', { key: f.path || f.name, className: 'dshb-fileref', 'data-dsh-bots-msg-file': f.name, title: str(f.path) || f.name }, h('span', { style: { display: 'inline-flex', flex: 'none', color: C.muted } }, Icon.file(12)), h('span', { className: 'dshb-fileref-name' }, baseName(f.name)))),
      );
    }

    /** What is attached to a message being written: a thumbnail per image (uploading, stored or refused) and a chip per referenced file, each with a remove button. */
    function AttachStrip({ t, att }) {
      if (!att.list.length && !att.files.length) return null;
      return h(
        'div',
        { className: 'dshb-attach', 'data-dsh-bots-attached': att.list.length + att.files.length },
        att.list.map((a) =>
          h(
            'div',
            { key: a.key, className: 'dshb-attach-item', 'data-status': a.status, 'data-dsh-bots-attached-item': a.status, title: a.status === 'error' ? a.reason : a.name },
            a.preview || a.image?.url ? h('img', { src: a.preview || a.image.url, alt: a.name }) : null,
            a.status === 'uploading' ? h('span', { className: 'dshb-attach-spin' }) : null,
            a.status === 'error' ? h('span', { className: 'dshb-attach-bad' }, t('imageRefused')) : null,
            h('button', { type: 'button', className: 'dshb-attach-x', title: t('removeImage'), 'aria-label': t('removeImage'), 'data-dsh-bots-attached-remove': a.key, onClick: () => att.remove(a.key) }, Icon.close(10)),
          ),
        ),
        att.files.map((path) =>
          h(
            'span',
            { key: `file:${path}`, className: 'dshb-fileref', 'data-dsh-bots-file-ref': path, title: path },
            h('span', { style: { display: 'inline-flex', flex: 'none', color: C.muted } }, Icon.file(12)),
            h('span', { className: 'dshb-fileref-name' }, baseName(path)),
            h('button', { type: 'button', className: 'dshb-fileref-x', title: t('removeFile'), 'aria-label': t('removeFile'), 'data-dsh-bots-file-ref-remove': path, onClick: () => att.removeFile(path) }, Icon.close(10)),
          ),
        ),
      );
    }

    /** The size a thumbnail of `img` takes: its shape kept, within `max` (a lone image is shown larger). */
    function thumbSize(img, max) {
      const w = Number(img?.width) || max;
      const hgt = Number(img?.height) || max;
      const k = Math.min(1, max / Math.max(w, hgt));
      return { width: Math.max(40, Math.round(w * k)), height: Math.max(40, Math.round(hgt * k)) };
    }

    /** A message's images: thumbnails that open the image large. */
    function MessageImages({ t, images, align = 'flex-start', max }) {
      const [open, setOpen] = useState(-1);
      const list = Array.isArray(images) ? images.filter((i) => i && typeof i.url === 'string') : [];
      if (!list.length) return null;
      const edge = max ?? (list.length === 1 ? 240 : 120);
      return h(
        'div',
        { className: 'dshb-imgs', 'data-dsh-bots-msg-images': list.length, style: { justifyContent: align } },
        list.map((img, i) =>
          h(
            'button',
            {
              key: img.id ?? i,
              type: 'button',
              className: 'dshb-img',
              title: img.name || t('openImage'),
              'aria-label': img.name || t('openImage'),
              'data-dsh-bots-msg-image': img.id ?? i,
              onClick: (e) => {
                e?.stopPropagation?.();
                setOpen(i);
              },
              style: thumbSize(img, edge),
            },
            h('img', { src: img.url, alt: img.name || '', loading: 'lazy' }),
          ),
        ),
        open >= 0 ? h(Lightbox, { t, images: list, at: open, onClose: () => setOpen(-1), onMove: setOpen }) : null,
      );
    }

    /** An image shown large over the page; Esc or a click outside closes it, the arrow keys go through the message's images. */
    function Lightbox({ t, images, at, onClose, onMove }) {
      const img = images[Math.max(0, Math.min(images.length - 1, at))];
      const many = images.length > 1;
      const go = (d) => onMove((at + d + images.length) % images.length);
      useEffect(() => {
        const onKey = (e) => {
          if (e.key === 'Escape') {
            e.stopPropagation?.();
            onClose();
          } else if (many && e.key === 'ArrowRight') go(1);
          else if (many && e.key === 'ArrowLeft') go(-1);
        };
        try {
          window.addEventListener('keydown', onKey, true);
        } catch {
          return undefined;
        }
        return () => window.removeEventListener('keydown', onKey, true);
      }, [at, images.length]);
      return portal(
        h(
          'div',
          { className: 'dshb-lightbox', role: 'dialog', 'aria-label': img.name || t('openImage'), 'data-dsh-bots-lightbox': img.id ?? at, onClick: onClose },
          h('img', { src: img.url, alt: img.name || '', onClick: (e) => e.stopPropagation?.() }),
          h(
            'div',
            { className: 'dshb-lightbox-bar', onClick: (e) => e.stopPropagation?.() },
            many ? h('button', { type: 'button', className: 'dshb-lightbox-btn', title: t('prevImage'), 'aria-label': t('prevImage'), onClick: () => go(-1) }, Icon.back(14)) : null,
            many ? h('span', null, `${at + 1} / ${images.length}`) : img.name ? h('span', null, img.name) : null,
            many ? h('button', { type: 'button', className: 'dshb-lightbox-btn', title: t('nextImage'), 'aria-label': t('nextImage'), onClick: () => go(1) }, Icon.arrow(14)) : null,
            h('a', { className: 'dshb-lightbox-btn', href: img.url, target: '_blank', rel: 'noreferrer', title: t('openImageNew'), 'aria-label': t('openImageNew') }, Icon.open(14)),
            h('button', { type: 'button', className: 'dshb-lightbox-btn', title: t('close'), 'aria-label': t('close'), onClick: onClose }, Icon.close(14)),
          ),
        ),
      );
    }

    // --- avatar editor -----------------------------------------------------------------

    function readDataUrl(file) {
      return new Promise((resolve, reject) => {
        try {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.onerror = () => reject(reader.error ?? new Error('read failed'));
          reader.readAsDataURL(file);
        } catch (e) {
          reject(e);
        }
      });
    }

    /**
     * The big preview, colour swatches, optional letters and (when `onUpload`)
     * upload / AI generation / back-to-letters.
     */
    function AvatarEditor({ t, avatar, name, onChange, onUpload, onGenerate, onClear, imageGen, generating, compact }) {
      const a = avatar && typeof avatar === 'object' ? avatar : { kind: 'initials', color: COLORS[0] };
      const [busy, setBusy] = useState(false);
      const [asking, setAsking] = useState(false);
      const [style, setStyle] = useState('');
      const fileRef = useRef(null);
      const color = str(a.color) || COLORS[0];
      const isImage = a.kind === 'image' && Boolean(a.url);
      const derived = initialsOf(name);
      const setColor = (c) => onChange({ ...a, color: c });
      const setLetters = (text) => {
        const v = [...str(text).replace(/\s+/g, '')].slice(0, 2).join('').toUpperCase();
        const next = { kind: 'initials', color };
        if (v) next.text = v;
        onChange(next);
      };
      const locked = busy || Boolean(generating);
      const upload = (file) => {
        if (!file || !onUpload) return;
        if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return void onUpload(null, t('avatarType'));
        if (file.size > 2 * 1024 * 1024) return void onUpload(null, t('avatarSize'));
        setBusy(true);
        readDataUrl(file)
          .then((dataUrl) => onUpload(dataUrl))
          .catch(() => onUpload(null, t('avatarReadFailed')))
          .finally(() => setBusy(false));
      };
      const generate = () => {
        if (!onGenerate || locked) return;
        setAsking(false);
        void onGenerate(style.trim());
      };
      const big = compact ? 72 : 96;
      const label = (text) => h('span', { style: { fontSize: TINY, fontWeight: 600, color: C.muted, width: compact ? 44 : 52, flex: 'none' } }, text);
      return h(
        'div',
        { 'data-dsh-bots-avatar-editor': true, style: { display: 'flex', gap: compact ? 16 : 22, alignItems: 'center', flexWrap: 'wrap' } },
        h(
          'div',
          { style: { position: 'relative', flex: 'none', display: 'inline-flex' } },
          h(Avatar, { avatar: a, name, size: big, ring: true }),
          generating
            ? h(
                'span',
                { style: { position: 'absolute', inset: 0, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: `radial-gradient(circle, color-mix(in srgb, ${color} 75%, #000), color-mix(in srgb, ${color} 55%, #000))` } },
                h('span', { className: 'dshb-spinner', style: { width: 26, height: 26, borderWidth: 3, borderColor: 'rgba(255,255,255,.35)', borderTopColor: '#fff' } }),
              )
            : null,
        ),
        h(
          'div',
          { style: { flex: 1, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 10 } },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
            label(t('avatarColour')),
            COLORS.map((c) => h('button', { key: c, type: 'button', className: 'dshb-swatch', 'data-active': color.toLowerCase() === c, title: c, 'aria-label': c, onClick: () => setColor(c), style: { background: c } })),
            h(
              'label',
              { title: t('customColor'), style: { position: 'relative', width: 22, height: 22, borderRadius: '50%', overflow: 'hidden', cursor: 'pointer', background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)', boxShadow: COLORS.includes(color.toLowerCase()) ? 'none' : `0 0 0 2px ${C.base}, 0 0 0 4px ${C.primary}` } },
              h('input', { type: 'color', 'aria-label': t('customColor'), value: /^#[0-9a-f]{6}$/i.test(color) ? color : '#7c5cff', onChange: (e) => setColor(e.target.value), style: { position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer', width: '100%', height: '100%' } }),
            ),
          ),
          isImage
            ? null
            : h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: 8 } },
                label(t('avatarLetters')),
                h(Input, { value: str(a.text), placeholder: derived, maxLength: 2, 'data-dsh-bots-letters': true, onChange: (e) => setLetters(e.target.value), style: { width: 64, height: 28, fontSize: SMALL, textAlign: 'center', fontWeight: 650, letterSpacing: '.04em' } }),
                h('span', { style: { fontSize: TINY, color: C.faint } }, t('avatarLettersHint', { letters: derived })),
              ),
          onUpload
            ? h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
                label(t('avatarPicture')),
                h('input', { ref: fileRef, type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', style: { display: 'none' }, onChange: (e) => upload(e.target.files?.[0]) }),
                h(Btn, { size: 'sm', icon: Icon.upload(12), disabled: locked, onClick: () => fileRef.current?.click?.(), 'data-dsh-bots-avatar-upload': true }, busy ? t('uploading') : t('uploadImage')),
                imageGen
                  ? h(Btn, { size: 'sm', icon: Icon.sparkle(12), disabled: locked, onClick: () => setAsking((v) => !v), 'data-dsh-bots-avatar-generate': true }, t('generateAi'))
                  : null,
                isImage && onClear ? h(Btn, { size: 'sm', kind: 'ghost', disabled: locked, onClick: () => void onClear(), 'data-dsh-bots-avatar-clear': true }, t('useLetters')) : null,
              )
            : null,
          onUpload && !imageGen ? h('div', { 'data-dsh-bots-imagegen-hint': true, style: { fontSize: TINY, color: C.faint, paddingLeft: compact ? 52 : 60 } }, t('imageGenMissing')) : null,
          generating
            ? h(
                'div',
                { 'data-dsh-bots-generating': true, style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: SMALL, color: C.muted, paddingLeft: compact ? 52 : 60 } },
                h('span', { className: 'dshb-spinner' }),
                t('generatingAvatar'),
              )
            : asking && imageGen
              ? h(
                  'div',
                  { className: 'dshb-fade', 'data-dsh-bots-generate-form': true, style: { display: 'flex', flexDirection: 'column', gap: 8, marginLeft: compact ? 52 : 60, padding: 10, borderRadius: 10, border: `1px solid ${C.border}`, background: C.layer2 } },
                  h('span', { style: { fontSize: TINY, color: C.muted } }, t('generateStyleHint')),
                  h(
                    'div',
                    { style: { display: 'flex', gap: 8 } },
                    h(Input, {
                      value: style,
                      autoFocus: true,
                      maxLength: 400,
                      placeholder: t('generateStylePlaceholder'),
                      onChange: (e) => setStyle(e.target.value),
                      onKeyDown: (e) => {
                        if (e.key === 'Enter' && !e.isComposing && !e.nativeEvent?.isComposing) {
                          e.preventDefault();
                          generate();
                        }
                      },
                      style: { height: 30, fontSize: SMALL },
                    }),
                    h(Btn, { size: 'sm', kind: 'ghost', onClick: () => setAsking(false) }, t('cancel')),
                    h(Btn, { size: 'sm', kind: 'primary', icon: Icon.sparkle(12), onClick: generate, 'data-dsh-bots-generate-go': true }, t('generate')),
                  ),
                )
              : null,
        ),
      );
    }

    // --- profile tab ------------------------------------------------------------------

    const profileOf = (bot) => ({
      name: str(bot.name),
      handle: str(bot.handle),
      bio: str(bot.bio),
      persona: str(bot.persona),
      avatar: avatarOf(bot.avatar),
      model: bot.model && bot.model.model ? { provider: str(bot.model.provider), model: str(bot.model.model), ...(bot.model.reasoningEffort ? { reasoningEffort: str(bot.model.reasoningEffort) } : {}) } : null,
      deny: Array.isArray(bot.tools?.deny) ? bot.tools.deny.slice().sort() : [],
      routerAllow: Array.isArray(bot.tools?.routerAllow) ? bot.tools.routerAllow.map(String).sort() : [],
      team: str(bot.team),
      lead: Boolean(bot.lead),
      autoApprove: bot.autoApprove === true,
    });
    /** A clean avatar value: an image keeps its url, anything else is initials (emoji rows from v0.1 too). */
    function avatarOf(a) {
      const color = str(a?.color) || COLORS[0];
      if (a?.kind === 'image' && a.url) return { kind: 'image', url: str(a.url), color, ...(a.source === 'ai' ? { source: 'ai' } : {}) };
      const text = typeof a?.text === 'string' ? [...a.text.trim()].slice(0, 2).join('').toUpperCase() : '';
      return { kind: 'initials', ...(text ? { text } : {}), color };
    }
    const modelKey = (m) => (m ? `${m.provider}::${m.model}` : '');
    function handleError(t, handle, botId) {
      if (!HANDLE_RE.test(handle)) return t('handleInvalid');
      if (botsOf().some((b) => b.id !== botId && b.handle === handle)) return t('handleTaken');
      return '';
    }

    /** An ability is on unless every tool it has here is denied. */
    const abilityOn = (ab, denied) => !(ab.available ?? []).every((x) => denied.has(x));
    /** The deny list after switching one ability: its tools leave the list, and come back (all of them) when it is turned off. */
    function toggleAbility(deny, ab, on) {
      const tools = new Set([...(ab.tools ?? []), ...(ab.available ?? [])]);
      const next = new Set((deny ?? []).filter((x) => !tools.has(x)));
      if (!on) for (const x of ab.available ?? []) next.add(x);
      return [...next].sort();
    }
    /**
     * Tools a router dispatcher goes without unless allowed back: the Host's list when the catalog has one,
     * else the rule of lib/prompt.mjs (commands, writing and editing files, sub-agents, images, Office).
     */
    function routerDenyOf(catalog) {
      if (Array.isArray(catalog?.routerDeny)) return catalog.routerDeny.map(String);
      const abilities = Array.isArray(catalog?.abilities) ? catalog.abilities : [];
      const of = (id) => abilities.find((a) => a.id === id)?.tools ?? [];
      return [...new Set([...of('code'), 'write', 'edit', ...of('delegate'), ...of('images'), ...of('office')])];
    }
    const sorted = (set) => [...set].sort();
    /**
     * The tool lists after switching one ability of a router dispatcher. An ability made only of tools a
     * router goes without (commands, sub-agents, images, Office) is switched through `routerAllow`, so it
     * keeps its own setting for when the dispatcher works alone. One with other tools too (files) switches as before and
     * comes back with the router's default; its writing tools are allowed back on their own.
     */
    function toggleRouterAbility(draft, ab, on, routerDeny) {
      const gated = (ab.available ?? []).filter((x) => routerDeny.has(x));
      const whole = gated.length > 0 && gated.length === (ab.available ?? []).length;
      const allow = new Set(draft.routerAllow);
      if (on) {
        if (whole) for (const x of gated) allow.add(x);
        return { deny: toggleAbility(draft.deny, ab, true), routerAllow: sorted(allow) };
      }
      for (const x of [...(ab.tools ?? []), ...gated]) allow.delete(x);
      return { deny: whole ? draft.deny : toggleAbility(draft.deny, ab, false), routerAllow: sorted(allow) };
    }
    const ABILITY_ICON = {
      web: () => Icon.search(15),
      files: () => Icon.edit(15),
      code: () => svg(15, ['M8 8l-4 4 4 4', 'M16 8l4 4-4 4', 'M13.5 5l-3 14']),
      office: () => svg(15, ['M6 3h9l4 4v14H6z', 'M14 3v5h5', 'M9 13h7', 'M9 17h5']),
      images: () => Icon.sparkle(15),
      delegate: () => Icon.team(15),
      schedule: () => Icon.clock(15),
      ask: () => svg(15, ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7', 'M12 17h.01']),
      deliver: () => Icon.download(15),
      plugins: () => Icon.puzzle(15),
    };
    function ProfileTab({ t, bot, toast, catalog }) {
      // The dispatcher's mode is a team setting; the panel re-renders this tab once it loads.
      useEffect(() => {
        void loadOnce('settings', 'settings');
      }, []);
      const [draft, setDraft] = useState(() => profileOf(bot));
      const [busy, setBusy] = useState(false);
      const [toolQ, setToolQ] = useState('');
      const base = useRef(JSON.stringify(profileOf(bot)));
      // A fresh bot, or a save elsewhere while clean, resets the form.
      const incoming = JSON.stringify(profileOf(bot));
      const dirty = JSON.stringify(draft) !== base.current;
      useEffect(() => {
        if (!dirty || base.current === incoming) {
          base.current = incoming;
          setDraft(JSON.parse(incoming));
        }
      }, [bot.id, incoming]);
      const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
      const hErr = handleError(t, draft.handle, bot.id);
      const valid = draft.name.trim() !== '' && !hErr;
      const save = () => {
        if (!valid || busy) return;
        setBusy(true);
        const payload = { id: bot.id, name: draft.name.trim(), handle: draft.handle, bio: draft.bio.trim(), persona: draft.persona, model: draft.model, tools: { deny: draft.deny, routerAllow: draft.routerAllow }, ...(bot.role !== 'primary' && draft.team !== str(bot.team) ? { team: draft.team } : {}), ...(draft.team && bot.role !== 'primary' ? { lead: draft.lead } : {}), autoApprove: draft.autoApprove };
        if (draft.avatar) payload.avatar = avatarOf(draft.avatar);
        postJson('save', { bot: payload })
          .then((r) => {
            if (r?.ok) {
              base.current = JSON.stringify(profileOf(r.bot ?? { ...bot, ...payload }));
              setDraft(JSON.parse(base.current));
              toast(t('saved'));
              void refreshState();
            } else toast(r?.reason || t('saveFailed'), 'error');
          })
          .finally(() => setBusy(false));
      };
      /** The Host changed the avatar: the form and its saved copy both take it. */
      const tookAvatar = (r, okText) => {
        if (r?.ok) {
          const av = r.bot?.avatar;
          if (av) {
            set({ avatar: avatarOf(av) });
            const b = JSON.parse(base.current);
            b.avatar = avatarOf(av);
            base.current = JSON.stringify(b);
          }
          toast(okText);
          void refreshState();
        } else toast(r?.reason || t('saveFailed'), 'error');
      };
      const upload = (dataUrl, problem) => {
        if (!dataUrl) return void toast(problem || t('avatarReadFailed'), 'error');
        return postJson('avatar', { id: bot.id, dataUrl }).then((r) => tookAvatar(r, t('avatarSaved')));
      };
      const [generating, setGenerating] = useState(false);
      const generate = (style) => {
        setGenerating(true);
        return postJson('avatar/generate', { id: bot.id, ...(style ? { style } : {}) })
          .then((r) => tookAvatar(r?.ok ? r : { ...r, reason: t('avatarGenFailed', { reason: r?.reason || '' }) }, t('avatarGenerated')))
          .finally(() => setGenerating(false));
      };
      const clearAvatar = () => postJson('avatar/clear', { id: bot.id }).then((r) => tookAvatar(r, t('avatarSaved')));
      const tools = Array.isArray(catalog?.tools) ? catalog.tools : [];
      const models = Array.isArray(catalog?.models) ? catalog.models : [];
      const needle = toolQ.trim().toLowerCase();
      const shownTools = tools.filter((x) => !needle || str(x.name).toLowerCase().includes(needle) || str(x.description).toLowerCase().includes(needle));
      const denied = new Set(draft.deny);
      const setDeny = (names, allow) => {
        const next = new Set(draft.deny);
        for (const n of names) allow ? next.delete(n) : next.add(n);
        set({ deny: [...next].sort() });
      };
      const lang = langOf(t);
      const abilities = (Array.isArray(catalog?.abilities) ? catalog.abilities : []).filter((ab) => Array.isArray(ab.available) && ab.available.length > 0);
      const chosen = draft.model ? models.find((m) => modelKey(m) === modelKey(draft.model)) : null;
      const knownModel = !draft.model || Boolean(chosen);
      const efforts = Array.isArray(chosen?.efforts) ? chosen.efforts : [];
      const [sources, setSources] = useState(false);
      // A router dispatcher goes without some tools unless they are allowed back one ability at a time
      // (only while it routes: the only bot of a team keeps them all).
      const isPrimary = bot.role === 'primary' || bot.id === store.state?.primaryId;
      const routing = isPrimary && routerActiveOf();
      const routerDeny = new Set(routing ? routerDenyOf(catalog) : []);
      // In a team, Harness's sub-agents are off for the dispatcher: its teammates help instead (the other bots keep theirs).
      const teamDeny = new Set(isPrimary && Array.isArray(catalog?.teamDeny) ? catalog.teamDeny.map(String) : []);
      const routerAllow = new Set(draft.routerAllow);
      const routerBlocked = (names) => names.filter((x) => routerDeny.has(x) && !routerAllow.has(x));
      const inEffect = routing ? new Set([...draft.deny, ...routerBlocked([...routerDeny])]) : denied;
      const botLabel = draft.name || bot.name;
      const teamLabel = draft.team ? teamNameOf(draft.team, lang) : '';
      const otherLead = draft.team ? botsOf().find((b) => b.id !== bot.id && b.team === draft.team && b.lead) : null;
      // The teams it may join (Bots 0.16); none to show while nothing is hired and it is in no team.
      const teamChoices = isPrimary ? [] : hiredTeamsOf(lang, str(bot.team));
      return h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } },
        h(
          'div',
          { className: 'dshb-scroll', style: { flex: 1, padding: '20px 24px 28px' } },
          h(
            'div',
            { style: { maxWidth: 760, display: 'flex', flexDirection: 'column', gap: 26 } },
            h(
              Section,
              { title: t('secAvatar') },
              h(AvatarEditor, { t, avatar: draft.avatar, name: draft.name || bot.name, onChange: (avatar) => set({ avatar }), onUpload: upload, onGenerate: generate, onClear: clearAvatar, imageGen: catalog?.imageGen === true, generating: generating || liveBot(bot).avatarPending }),
            ),
            h(
              Section,
              { title: t('secIdentity') },
              h(
                'div',
                { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 } },
                h(Field, { label: t('name') }, h(Input, { value: draft.name, maxLength: 60, onChange: (e) => set({ name: e.target.value }), 'data-dsh-bots-field': 'name' })),
                h(
                  Field,
                  { label: t('handle'), error: draft.handle && hErr ? hErr : '', hint: t('handleHint') },
                  h(
                    'div',
                    { style: { position: 'relative' } },
                    h('span', { style: { position: 'absolute', left: 10, top: 7, color: C.faint } }, '@'),
                    h(Input, { value: draft.handle, maxLength: 32, 'data-invalid': Boolean(hErr), onChange: (e) => set({ handle: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') }), style: { paddingLeft: 24 } }),
                  ),
                ),
                h(Field, { label: t('bio'), hint: t('bioHint'), style: { gridColumn: '1 / -1' } }, h(Input, { value: draft.bio, maxLength: 160, placeholder: t('bioPlaceholder'), onChange: (e) => set({ bio: e.target.value }) })),
                // Its team (Bots 0.16): moved to another, it no longer leads.
                teamChoices.length
                  ? h(
                      Field,
                      { label: t('teamField'), hint: t('teamFieldHint'), style: { gridColumn: '1 / -1' } },
                      h(TeamSelect, { t, value: draft.team, teams: teamChoices, onChange: (team) => set({ team, lead: team === str(bot.team) ? Boolean(bot.lead) : false }), attr: 'data-dsh-bots-team-select' }),
                    )
                  : null,
                // A bot of a team may lead it (Bots 0.15); the dispatcher leads none.
                draft.team && !isPrimary
                  ? h(
                      'div',
                      { 'data-dsh-bots-lead': draft.team, style: { gridColumn: '1 / -1', display: 'flex', gap: 10, alignItems: 'flex-start' } },
                      h(Switch, { on: draft.lead, onChange: (v) => set({ lead: v }), title: t('leadsTeam', { team: teamLabel }), 'data-dsh-bots-lead-switch': true, style: { marginTop: 2 } }),
                      h(
                        'div',
                        { style: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 } },
                        h('span', { style: { fontSize: SMALL, fontWeight: 600 } }, t('leadsTeam', { team: teamLabel })),
                        h('span', { style: { fontSize: TINY, color: C.muted, lineHeight: 1.5 } }, draft.lead ? t('leadsTeamOn', { team: teamLabel }) : otherLead ? t('leadsTeamOther', { team: teamLabel, name: otherLead.name || `@${otherLead.handle}` }) : t('leadsTeamOff', { team: teamLabel })),
                      ),
                    )
                  : null,
              ),
            ),
            h(
              Section,
              { title: t('persona'), hint: t('personaHint') },
              h(PersonaChips, { t, onPick: (id) => set({ persona: t(`personaText_${id}`, { name: draft.name || bot.name }) }) }),
              h(TextArea, { value: draft.persona, rows: 10, placeholder: t('personaPlaceholder'), onChange: (e) => set({ persona: e.target.value }), 'data-dsh-bots-field': 'persona', style: { minHeight: 180 } }),
            ),
            h(
              Section,
              { title: t('model'), hint: t('modelHint'), right: h(Btn, { size: 'sm', kind: 'ghost', icon: Icon.layers(12), onClick: () => setSources(true), 'data-dsh-bots-model-sources': true }, t('modelSources')) },
              h(
                'div',
                { style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } },
                h(
                  'select',
                  {
                    className: 'dshb-input',
                    'data-dsh-bots-model': true,
                    value: modelKey(draft.model),
                    style: { maxWidth: 420, flex: '1 1 260px' },
                    onChange: (e) => {
                      const v = e.target.value;
                      if (!v) return set({ model: null });
                      const [provider, ...rest] = v.split('::');
                      set({ model: { provider, model: rest.join('::') } });
                    },
                  },
                  h('option', { value: '' }, catalog?.defaultModel ? t('modelDefaultIs', { model: catalog.defaultModel.model }) : t('modelDefault')),
                  !knownModel ? h('option', { value: modelKey(draft.model) }, `${draft.model.provider} · ${draft.model.model}`) : null,
                  modelGroups(models).map((g) => h('optgroup', { key: g.name, label: g.source ? `${g.name} · ${t(`msrc_${g.source}`)}` : g.name }, g.models.map((m) => h('option', { key: modelKey(m), value: modelKey(m) }, m.name || m.model)))),
                ),
                efforts.length
                  ? h(
                      'select',
                      { className: 'dshb-input', 'data-dsh-bots-effort': true, title: t('reasoning'), value: draft.model?.reasoningEffort ?? '', style: { width: 150 }, onChange: (e) => set({ model: { provider: draft.model.provider, model: draft.model.model, ...(e.target.value ? { reasoningEffort: e.target.value } : {}) } }) },
                      h('option', { value: '' }, `${t('reasoning')} · ${t('effortDefault')}${chosen?.defaultEffort ? ` (${chosen.defaultEffort})` : ''}`),
                      efforts.map((e) => h('option', { key: e.id, value: e.id }, `${t('reasoning')} · ${e.name}`)),
                    )
                  : null,
              ),
              chosen ? h('div', { 'data-dsh-bots-model-info': true, style: { fontSize: TINY, color: C.faint } }, [chosen.group || chosen.provider, chosen.source ? t(`msrc_${chosen.source}`) : '', chosen.context ? t('modelContext', { k: fmtNum(chosen.context) }) : ''].filter(Boolean).join(' · ')) : null,
              routing ? h('div', { 'data-dsh-bots-router-model-hint': true, style: { display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: TINY, color: C.muted, lineHeight: 1.5 } }, h('span', { style: { color: C.label, display: 'inline-flex', paddingTop: 1 } }, Icon.sparkle(12)), t('routerModelHint')) : null,
            ),
            h(
              Section,
              { title: t('abilities'), hint: routing ? t('abilitiesRouterHint', { name: botLabel }) : t('abilitiesHint', { name: botLabel }) },
              abilities.length === 0
                ? h('div', { style: { fontSize: SMALL, color: C.faint } }, catalog ? t('noTools') : t('loading'))
                : h(
                    'div',
                    { 'data-dsh-bots-abilities': true, style: { display: 'flex', flexDirection: 'column', border: `1px solid ${C.border1}`, borderRadius: 12, overflow: 'hidden', background: C.layer1 } },
                    abilities.map((ab, i) => {
                      const teamOff = ab.available.length > 0 && ab.available.every((x) => teamDeny.has(x));
                      const on = !teamOff && abilityOn(ab, inEffect);
                      const warn = ab.risky && on;
                      const gated = teamOff ? [] : ab.available.filter((x) => routerDeny.has(x));
                      const blocked = routerBlocked(gated);
                      const whole = gated.length > 0 && gated.length === ab.available.length;
                      return h(
                        'div',
                        { key: ab.id, 'data-dsh-bots-ability': ab.id, 'data-on': on, style: { display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderTop: i ? `1px solid ${C.border1}` : 'none', background: warn ? tint(C.warn, 8) : 'transparent' } },
                        h('span', { style: { width: 30, height: 30, borderRadius: 9, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none', background: on ? tint(ab.risky ? C.warn : C.label, 14) : C.layer2, color: on ? (ab.risky ? '#b45309' : C.label) : C.faint } }, ABILITY_ICON[ab.id]?.() ?? Icon.sparkle(14)),
                        h(
                          'div',
                          { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 } },
                          h(
                            'span',
                            { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                            h('span', { style: { fontWeight: 600, color: on ? C.primary : C.muted } }, pick(ab.name, lang)),
                            ab.risky ? h(Badge, { color: '#d97706' }, Icon.alert(10), t('risky')) : null,
                            teamOff ? h(Badge, { color: C.muted, title: t('teamOffHint'), 'data-dsh-bots-team-off': ab.id }, t('teamOff')) : null,
                            gated.length
                              ? blocked.length
                                ? h(Badge, { color: C.muted, title: blocked.join(', '), 'data-dsh-bots-router-off': ab.id }, t(whole ? 'routerOff' : 'routerPartOff'))
                                : h(Badge, { color: C.label, title: gated.join(', '), 'data-dsh-bots-router-allowed': ab.id }, t('routerAllowed'))
                              : null,
                            gated.length && blocked.length && !whole && on
                              ? h('button', { type: 'button', className: 'dshb-link', 'data-dsh-bots-router-allow': ab.id, title: blocked.join(', '), onClick: () => set({ routerAllow: sorted(new Set([...draft.routerAllow, ...blocked])) }), style: { fontSize: TINY } }, t('routerAllowBack'))
                              : null,
                          ),
                          h('span', { style: { fontSize: TINY, color: C.muted } }, pick(ab.description, lang)),
                        ),
                        h('span', { className: 'dshb-mono', title: ab.available.join(', '), style: { fontSize: 11, color: C.faint, flex: 'none' } }, t('nTools', { n: ab.available.length })),
                        h(Switch, { on, disabled: teamOff, title: teamOff ? t('teamOffHint') : pick(ab.name, lang), onChange: (v) => set(gated.length ? toggleRouterAbility(draft, ab, v, routerDeny) : { deny: toggleAbility(draft.deny, ab, v) }), 'data-dsh-bots-ability-switch': ab.id }),
                      );
                    }),
                  ),
              h(
                'details',
                { 'data-dsh-bots-advanced-tools': true, style: { fontSize: SMALL, color: C.muted } },
                h('summary', { style: { cursor: 'pointer', userSelect: 'none', fontWeight: 600 } }, t('advancedTools', { allowed: tools.filter((x) => !denied.has(x.name)).length, total: tools.length })),
                tools.length === 0
                  ? null
                  : h(
                      'div',
                      { style: { display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 } },
                      h(
                        'div',
                        { style: { display: 'flex', gap: 6, alignItems: 'center' } },
                        tools.length > 8 ? h(Input, { value: toolQ, placeholder: t('filterTools'), onChange: (e) => setToolQ(e.target.value), style: { maxWidth: 300, height: 30, fontSize: SMALL } }) : null,
                        h('span', { style: { flex: 1 } }),
                        h(Btn, { size: 'sm', kind: 'ghost', onClick: () => setDeny(shownTools.map((x) => x.name), true) }, t('allowAll')),
                        h(Btn, { size: 'sm', kind: 'ghost', onClick: () => setDeny(shownTools.map((x) => x.name), false) }, t('denyAll')),
                      ),
                      h(
                        'div',
                        { 'data-dsh-bots-tools': true, style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 6 } },
                        shownTools.map((x) =>
                          h(
                            'label',
                            { key: x.name, title: x.description, style: { display: 'flex', gap: 8, alignItems: 'flex-start', padding: '7px 9px', borderRadius: 9, border: `1px solid ${C.border1}`, background: denied.has(x.name) ? 'transparent' : C.layer1, cursor: 'pointer', opacity: denied.has(x.name) ? 0.6 : 1 } },
                            h('input', { type: 'checkbox', checked: !denied.has(x.name), onChange: (e) => setDeny([x.name], e.target.checked), style: { marginTop: 2, accentColor: 'var(--dsw-alias-brand-primary)' } }),
                            h(
                              'span',
                              { style: { display: 'flex', flexDirection: 'column', minWidth: 0 } },
                              h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 } }, h('span', { className: 'dshb-mono', style: { fontSize: 12, fontWeight: 600, color: C.primary } }, x.name), routerBlocked([x.name]).length ? h('span', { 'data-dsh-bots-router-tool': x.name, style: { fontSize: 10.5, color: C.faint, whiteSpace: 'nowrap' } }, t('routerOffShort')) : null),
                              x.description ? h('span', { style: { fontSize: TINY, color: C.faint, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, x.description) : null,
                            ),
                          ),
                        ),
                      ),
                    ),
              ),
            ),
            // Tool approvals allowed without asking (#20): off unless turned on here, with the risk spelled out.
            h(
              Section,
              { title: t('autoApprove'), hint: t('autoApproveHint', { name: botLabel }) },
              h(
                'div',
                { 'data-dsh-bots-auto-approve': draft.autoApprove, style: { display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 14px', border: `1px solid ${draft.autoApprove ? tint(C.warn, 40) : C.border1}`, borderRadius: 12, background: draft.autoApprove ? tint(C.warn, 8) : C.layer1 } },
                h(Switch, { on: draft.autoApprove, onChange: (v) => set({ autoApprove: v }), title: t('autoApproveSwitch'), 'data-dsh-bots-auto-approve-switch': true, style: { marginTop: 2 } }),
                h(
                  'div',
                  { style: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 } },
                  h('span', { style: { fontSize: SMALL, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 } }, t('autoApproveSwitch'), draft.autoApprove ? h(Badge, { color: '#d97706' }, Icon.alert(10), t('risky')) : null),
                  h('span', { 'data-dsh-bots-auto-approve-note': true, style: { fontSize: TINY, color: draft.autoApprove ? '#b45309' : C.muted, lineHeight: 1.5 } }, draft.autoApprove ? t('autoApproveOn', { name: botLabel }) : t('autoApproveOff')),
                ),
              ),
            ),
          ),
        ),
        h(SaveBar, { t, dirty, busy, valid, onSave: save, onReset: () => setDraft(JSON.parse(base.current)) }),
        sources ? h(ModelSourcesModal, { t, toast, onClose: () => setSources(false) }) : null,
      );
    }
    function SaveBar({ t, dirty, busy, valid, onSave, onReset }) {
      return h(
        'div',
        { 'data-dsh-bots-savebar': dirty, style: { display: 'flex', alignItems: 'center', gap: 10, padding: '10px 24px', borderTop: `1px solid ${C.border1}`, background: C.base } },
        h('span', { style: { fontSize: SMALL, color: dirty ? C.warn : C.faint, display: 'inline-flex', alignItems: 'center', gap: 6 } }, dirty ? h('span', { style: { width: 6, height: 6, borderRadius: '50%', background: C.warn } }) : Icon.check(12), dirty ? t('unsaved') : t('allSaved')),
        h('span', { style: { flex: 1 } }),
        h(Btn, { kind: 'ghost', disabled: !dirty || busy, onClick: onReset }, t('discard')),
        h(Btn, { kind: 'primary', disabled: !dirty || busy || !valid, onClick: onSave, 'data-dsh-bots-save': true }, busy ? t('saving') : t('save')),
      );
    }
    function PersonaChips({ t, onPick, active }) {
      return h(
        'div',
        { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
        PERSONAS.map((p) => h('button', { key: p.id, type: 'button', className: 'dshb-chip', 'data-active': active === p.id, onClick: () => onPick(p.id, p), 'data-dsh-bots-persona': p.id }, h('span', { style: { width: 8, height: 8, borderRadius: '50%', background: p.color, flex: 'none' } }), t(`persona_${p.id}`))),
      );
    }

    // --- skills tab ------------------------------------------------------------------

    /** Save one changed list field of a bot; resolves to the saved bot or null. */
    function saveField(t, toast, bot, patch, okText) {
      return postJson('save', { bot: { id: bot.id, ...patch } }).then((r) => {
        if (r?.ok) {
          if (okText) toast(okText);
          void refreshState();
          return r.bot ?? null;
        }
        toast(r?.reason || t('saveFailed'), 'error');
        return null;
      });
    }

    const skillSource = (s) => (s?.source === 'dsh' || s?.source === 'import' ? s.source : 'own');
    /** How many skills a bot keeps, and how many of them may be on at once (from the host; lib/store.mjs). */
    const skillLimits = () => ({ max: Number(store.state?.limits?.skills) || 200, on: Number(store.state?.limits?.skillsOn) || 50 });
    const onCount = (skills) => skills.filter((s) => s.enabled !== false).length;
    /** A skill linked to a folder on this machine (its origin is a path, not a URL): read live, never copied. */
    const isLocalSkill = (s) => s?.source === 'import' && typeof s.origin === 'string' && s.origin !== '' && !/^https?:\/\//i.test(s.origin);
    /** A skill linked from Magpie's skill library (Bots 0.17.2): Magpie keeps it up to date there. */
    const isMagpieSkill = (s) => isLocalSkill(s) && s.from === 'magpie';
    const SOURCE_COLOR = { dsh: '#2563eb', import: '#475569', own: '#16a34a', magpie: '#0f766e' };
    function SourceBadge({ t, source, local, magpie }) {
      return h(
        Badge,
        { color: SOURCE_COLOR[magpie ? 'magpie' : source] ?? C.muted, 'data-dsh-bots-skill-source': magpie ? 'magpie' : source },
        source === 'dsh' ? Icon.layers(10) : source === 'import' ? (local ? Icon.folder(10) : Icon.github(10)) : Icon.edit(10),
        t(magpie ? 'src_magpie' : local ? 'src_local' : `src_${source}`),
      );
    }
    /** The bot's skills by lower-cased name: what an import could collide with. */
    const skillsByName = (bot) => new Map((bot.skills ?? []).map((s) => [str(s.name).toLowerCase(), s]));
    /**
     * What importing a skill named like `existing` from `origin` would do:
     * 'new' adds it, 'update' refreshes the copy made from the same place, 'taken' is refused.
     */
    const importStateOf = (existing, origin) => (!existing ? 'new' : existing.source === 'import' && existing.origin && existing.origin === origin ? 'update' : 'taken');
    /** One line for what an import did: added, updated, skipped. */
    function importSummary(t, r) {
      const n = (k) => (Array.isArray(r?.[k]) ? r[k].length : 0);
      const skipped = Array.isArray(r?.skipped) ? r.skipped : [];
      const full = skipped.filter((x) => x?.reason === 'full').length;
      const lim = skillLimits();
      return [
        n('added') ? t('importedN', { n: n('added') }) : '',
        n('off') ? t('offN', { n: n('off'), max: lim.on }) : '',
        n('updated') ? t('updatedN', { n: n('updated') }) : '',
        skipped.length - full ? t('skippedN', { n: skipped.length - full }) : '',
        full ? t('fullN', { n: full, max: lim.max }) : '',
      ]
        .filter(Boolean)
        .join(' ');
    }
    /** Run an import and report it; resolves to the rows that failed, or null when nothing came back. */
    function runImport(t, toast, botId, items) {
      return postJson('skills/import', { botId, items }).then((r) => {
        const bad = Array.isArray(r?.failed) ? r.failed : [];
        const text = importSummary(t, r);
        if (r?.ok && text) {
          toast(text);
          void refreshState();
        } else if (!bad.length) toast(r?.reason || t('importFailed'), 'error');
        return { failed: bad, done: Boolean(r?.ok && text) };
      });
    }
    /** The label and tick of a picker row, by what importing it would do. */
    const importRowProps = (t, state, files) => ({
      disabled: state === 'taken',
      meta: state === 'taken' ? t('nameTaken') : state === 'update' ? t('reimport') : t('nFiles', { n: files ?? 0 }),
    });
    /** A search box with a magnifier. */
    const SearchBox = ({ value, onChange, placeholder, style, ...rest }) =>
      h(
        'div',
        { style: { position: 'relative', ...style } },
        h('span', { style: { position: 'absolute', left: 10, top: 9, color: C.faint, pointerEvents: 'none' } }, Icon.search(13)),
        h(Input, { value, placeholder, onChange: (e) => onChange(e.target.value), style: { paddingLeft: 30, height: 32 }, ...rest }),
      );
    /** One selectable row of a picker list. */
    function PickRow({ checked, disabled, onToggle, title, badge, meta, description, note, ...rest }) {
      return h(
        'label',
        {
          ...rest,
          style: { display: 'flex', flex: 'none', gap: 10, alignItems: 'flex-start', padding: '9px 12px', borderTop: `1px solid ${C.border1}`, cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.55 : 1, background: checked ? tint(C.label, 7) : 'transparent' },
        },
        h('input', { type: 'checkbox', checked: Boolean(checked) || Boolean(disabled), disabled, onChange: () => onToggle(), style: { marginTop: 3, accentColor: 'var(--dsw-alias-brand-primary)' } }),
        h(
          'span',
          { style: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: 1 } },
          h(
            'span',
            { style: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 } },
            h('span', { className: 'dshb-mono', style: { fontWeight: 650, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, title),
            badge ?? null,
            meta ? h('span', { style: { fontSize: TINY, color: C.faint, marginLeft: 'auto', flex: 'none' } }, meta) : null,
          ),
          description ? h('span', { className: 'dshb-clamp2', style: { fontSize: SMALL, color: C.muted, lineHeight: 1.5 }, title: description }, description) : null,
          note ? h('span', { style: { fontSize: TINY, color: C.faint } }, note) : null,
        ),
      );
    }

    /** Pick installed Harness skills: they are referenced by name, never copied. */
    function HarnessPicker({ t, bot, onClose, onAdd, busy }) {
      const lib = useLoaded('library', 'skills/library');
      const [q, setQ] = useState('');
      const [sel, setSel] = useState([]);
      const have = new Set((bot.skills ?? []).map((s) => s.name));
      const all = Array.isArray(lib?.skills) ? lib.skills : null;
      const needle = q.trim().toLowerCase();
      const shown = (all ?? []).filter((s) => !needle || str(s.name).toLowerCase().includes(needle) || str(s.description).toLowerCase().includes(needle));
      const toggle = (name) => setSel((x) => (x.includes(name) ? x.filter((n) => n !== name) : [...x, name]));
      return h(
        Modal,
        {
          title: t('harnessPickerTitle'),
          closeLabel: t('close'),
          width: 680,
          onClose,
          footer: [
            h('span', { key: 'n', style: { flex: 1, alignSelf: 'center', fontSize: TINY, color: C.faint } }, t('harnessPickerNote')),
            h(Btn, { key: 'c', onClick: onClose }, t('cancel')),
            h(Btn, { key: 'a', kind: 'primary', disabled: sel.length === 0 || busy, onClick: () => onAdd(sel.map((n) => all.find((s) => s.name === n)).filter(Boolean)), 'data-dsh-bots-harness-add': true }, t('addN', { n: sel.length })),
          ],
        },
        h(SearchBox, { value: q, onChange: setQ, placeholder: t('searchSkills', { n: (all ?? []).length }), autoFocus: true, 'data-dsh-bots-harness-search': true }),
        h(
          'div',
          // The list scrolls by itself, so the search box stays in view however many skills there are.
          { 'data-dsh-bots-harness-list': true, className: 'dshb-scroll', style: { display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 120, border: `1px solid ${C.border1}`, borderRadius: 12, marginTop: -4, borderTop: 'none' } },
          all === null
            ? h('div', { style: { padding: 18, fontSize: SMALL, color: C.faint, textAlign: 'center', borderTop: `1px solid ${C.border1}` } }, t('loading'))
            : shown.length === 0
              ? h('div', { style: { padding: 18, fontSize: SMALL, color: C.faint, textAlign: 'center', borderTop: `1px solid ${C.border1}` } }, t('noSkillMatch'))
              : shown.map((s) =>
                  h(PickRow, {
                    key: s.name,
                    'data-dsh-bots-harness-skill': s.name,
                    checked: sel.includes(s.name),
                    disabled: have.has(s.name),
                    onToggle: () => toggle(s.name),
                    title: s.name,
                    badge: s.source ? h(Badge, { color: s.source === 'bundled' ? C.muted : s.source === 'project' ? '#7c3aed' : '#2563eb' }, ['user', 'project', 'bundled', 'plugin'].includes(s.source) ? t(`libSource_${s.source}`) : s.source) : null,
                    meta: have.has(s.name) ? t('added') : '',
                    description: s.description,
                  }),
                ),
        ),
      );
    }

    /** Import skill folders from GitHub: a featured source, or any owner/repo[/path]. */
    function GithubPicker({ t, lang, bot, catalog, onClose, onImported, toast }) {
      const sources = Array.isArray(catalog?.skillSources) ? catalog.skillSources : [];
      const [repo, setRepo] = useState('');
      const [listing, setListing] = useState(null); // {owner, repo, ref, skills}
      const [loading, setLoading] = useState(false);
      const [error, setError] = useState('');
      const [sel, setSel] = useState([]);
      const [importing, setImporting] = useState(false);
      const [failed, setFailed] = useState([]);
      const mine = skillsByName(bot);
      const stateOf = (s) => importStateOf(mine.get(str(s.name).toLowerCase()), listing ? `https://github.com/${listing.owner}/${listing.repo}/tree/${listing.ref}/${s.path}` : '');
      const browse = (spec) => {
        const value = str(spec).trim();
        if (!value) return;
        setLoading(true);
        setError('');
        setSel([]);
        setFailed([]);
        postJson('skills/github', { repo: value })
          .then((r) => {
            if (r?.ok && Array.isArray(r.skills)) setListing(r);
            else {
              setListing(null);
              setError(r?.reason || t('githubFailed'));
            }
          })
          .finally(() => setLoading(false));
      };
      const doImport = () => {
        if (!listing || sel.length === 0) return;
        setImporting(true);
        runImport(t, toast, bot.id, sel.map((path) => ({ repo: `${listing.owner}/${listing.repo}`, ref: listing.ref, path })))
          .then((r) => {
            setFailed(r.failed);
            if (r.done && r.failed.length === 0) onImported();
          })
          .finally(() => setImporting(false));
      };
      const skills = listing?.skills ?? [];
      return h(
        Modal,
        {
          title: t('githubPickerTitle'),
          closeLabel: t('close'),
          width: 700,
          onClose,
          footer: [
            importing ? h('span', { key: 'p', style: { flex: 1, alignSelf: 'center', display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: SMALL, color: C.muted } }, h('span', { className: 'dshb-spinner' }), t('importing')) : h('span', { key: 'p', style: { flex: 1, alignSelf: 'center', fontSize: TINY, color: C.faint } }, t('githubNote')),
            h(Btn, { key: 'c', onClick: onClose }, t('cancel')),
            h(Btn, { key: 'i', kind: 'primary', icon: Icon.download(12), disabled: sel.length === 0 || importing, onClick: doImport, 'data-dsh-bots-github-import': true }, t('importN', { n: sel.length })),
          ],
        },
        sources.length
          ? h(
              'div',
              { style: { display: 'flex', gap: 10, flexWrap: 'wrap' } },
              sources.map((src) =>
                h(
                  'button',
                  {
                    key: src.id,
                    type: 'button',
                    className: 'dshb-appcard',
                    'data-dsh-bots-skill-source-card': src.id,
                    onClick: () => {
                      const spec = `${src.repo}${src.path ? `/${src.path}` : ''}`;
                      setRepo(spec);
                      browse(spec);
                    },
                    style: { flex: '1 1 260px', flexDirection: 'row', alignItems: 'center', gap: 12, cursor: 'pointer', textAlign: 'left', font: 'inherit', color: 'inherit', background: `linear-gradient(135deg, ${tint('#d97706', 10)}, ${C.layer1} 70%)` },
                  },
                  h(AppIcon, { entry: { icon: 'A', color: '#c2410c', logo: src.logo }, size: 38 }),
                  h(
                    'span',
                    { style: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: 1 } },
                    h('span', { style: { display: 'flex', alignItems: 'center', gap: 6 } }, h('span', { style: { fontWeight: 700 } }, pick(src.name, lang)), h(Badge, { color: C.label }, Icon.star(10), t('featured'))),
                    h('span', { style: { fontSize: SMALL, color: C.muted } }, pick(src.description, lang)),
                    h('span', { className: 'dshb-mono', style: { fontSize: 11, color: C.faint } }, src.repo),
                  ),
                  h('span', { style: { color: C.label, display: 'inline-flex' } }, Icon.arrow(14)),
                ),
              ),
            )
          : null,
        h(
          'div',
          { style: { display: 'flex', gap: 8 } },
          h(Input, {
            value: repo,
            mono: true,
            placeholder: 'owner/repo/path · https://github.com/…',
            'data-dsh-bots-github-repo': true,
            onChange: (e) => setRepo(e.target.value),
            onKeyDown: (e) => {
              if (e.key === 'Enter' && !e.isComposing && !e.nativeEvent?.isComposing) {
                e.preventDefault();
                browse(repo);
              }
            },
          }),
          h(Btn, { disabled: !repo.trim() || loading, onClick: () => browse(repo), 'data-dsh-bots-github-browse': true }, loading ? t('loading') : t('browse')),
        ),
        error ? h('div', { style: { fontSize: SMALL, color: C.error } }, error) : null,
        listing
          ? h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: SMALL } },
                Icon.github(13),
                h('span', { className: 'dshb-mono', style: { fontWeight: 600 } }, `${listing.owner}/${listing.repo}`),
                h('span', { style: { color: C.faint } }, t('foundSkills', { n: skills.length })),
                h('span', { style: { flex: 1 } }),
                skills.length
                  ? h('button', { type: 'button', className: 'dshb-link', style: { fontSize: TINY }, onClick: () => setSel(sel.length ? [] : skills.filter((s) => stateOf(s) === 'new').map((s) => s.path)) }, sel.length ? t('selectNone') : t('selectAll'))
                  : null,
              ),
              h(
                'div',
                { 'data-dsh-bots-github-list': true, style: { display: 'flex', flexDirection: 'column', border: `1px solid ${C.border1}`, borderRadius: 12, overflow: 'hidden', borderTop: 'none' } },
                skills.map((s) => {
                  const bad = failed.find((f) => f.spec?.path === s.path);
                  return h(PickRow, {
                    key: s.path,
                    'data-dsh-bots-github-skill': s.path,
                    checked: sel.includes(s.path),
                    onToggle: () => setSel((x) => (x.includes(s.path) ? x.filter((p) => p !== s.path) : [...x, s.path])),
                    title: s.name,
                    ...importRowProps(t, stateOf(s), s.files),
                    description: s.description,
                    note: bad ? h('span', { style: { color: C.error } }, bad.reason) : null,
                  });
                }),
              ),
            )
          : loading
            ? h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: SMALL, color: C.muted, padding: 8 } }, h('span', { className: 'dshb-spinner' }), t('readingRepo'))
            : null,
      );
    }

    /**
     * Import skill folders from this machine: one skill folder, or a folder that holds several. With
     * `magpie`, the skills of Magpie's library (Bots 0.17.2), listed at once with the agents Magpie gives
     * each to; they are linked the same way, so Magpie's updates reach the bot.
     */
    function LocalPicker({ t, bot, catalog, env, onClose, onImported, toast, magpie = false }) {
      const places = useLoaded('localPlaces', 'skills/local')?.places;
      const [path, setPath] = useState('');
      const [listing, setListing] = useState(null); // {root, skills, truncated}
      const [loading, setLoading] = useState(false);
      const [error, setError] = useState('');
      const [sel, setSel] = useState([]);
      const [importing, setImporting] = useState(false);
      const [failed, setFailed] = useState([]);
      const mine = skillsByName(bot);
      const inHarness = new Set((Array.isArray(catalog?.skills) ? catalog.skills : []).map((s) => s.name));
      // A folder already linked has nothing to import again: the bot reads it live.
      const stateOf = (s) => (importStateOf(mine.get(str(s.name).toLowerCase()), s.path) === 'new' ? 'new' : mine.get(str(s.name).toLowerCase()).origin === s.path ? 'linked' : 'taken');
      const scan = (spec) => {
        const value = str(spec).trim();
        if (!value) return;
        setLoading(true);
        setError('');
        setSel([]);
        setFailed([]);
        postJson('skills/local', { path: value })
          .then((r) => {
            if (r?.ok && Array.isArray(r.skills)) {
              setListing(r);
              // One skill and nothing in its way: ready to import.
              if (r.skills.length === 1 && !mine.has(str(r.skills[0].name).toLowerCase())) setSel([r.skills[0].path]);
            } else {
              setListing(null);
              setError(r?.reason || t('localFailed'));
            }
          })
          .finally(() => setLoading(false));
      };
      useEffect(() => {
        if (!magpie) return;
        setLoading(true);
        getJson('skills/magpie')
          .then((r) => {
            if (r?.ok && Array.isArray(r.skills)) setListing(r);
            else setError(str(r?.reason) || t('magpieFailed'));
          })
          .catch(() => setError(t('magpieFailed')))
          .finally(() => setLoading(false));
      }, [magpie]);
      const canPick = typeof env?.pickDirectory === 'function' && env.canPickDirectory?.() !== false;
      const choose = () => {
        setError('');
        Promise.resolve()
          .then(() => env.pickDirectory())
          .then(
            (p) => {
              if (typeof p !== 'string' || p === '') return;
              setPath(p);
              scan(p);
            },
            () => setError(t('pickFailed')),
          );
      };
      const doImport = () => {
        if (!listing || sel.length === 0) return;
        setImporting(true);
        runImport(t, toast, bot.id, sel.map((p) => ({ local: p })))
          .then((r) => {
            setFailed(r.failed);
            if (r.done && r.failed.length === 0) onImported();
          })
          .finally(() => setImporting(false));
      };
      const skills = listing?.skills ?? [];
      return h(
        Modal,
        {
          title: t(magpie ? 'magpiePickerTitle' : 'localPickerTitle'),
          closeLabel: t('close'),
          width: 700,
          onClose,
          footer: [
            importing ? h('span', { key: 'p', style: { flex: 1, alignSelf: 'center', display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: SMALL, color: C.muted } }, h('span', { className: 'dshb-spinner' }), t('importing')) : h('span', { key: 'p', style: { flex: 1, alignSelf: 'center', fontSize: TINY, color: C.faint } }, t(magpie ? 'magpieNote' : 'localNote')),
            h(Btn, { key: 'c', onClick: onClose }, t('cancel')),
            h(Btn, { key: 'i', kind: 'primary', icon: Icon.folder(12), disabled: sel.length === 0 || importing, onClick: doImport, 'data-dsh-bots-local-import': true }, t('addN', { n: sel.length })),
          ],
        },
        h('div', { style: { fontSize: SMALL, color: C.muted, lineHeight: 1.6 } }, t(magpie ? 'magpieHint' : 'localHint')),
        magpie
          ? null
          : h(
              'div',
              { style: { display: 'flex', gap: 8 } },
              h(Input, {
                value: path,
                mono: true,
                autoFocus: true,
                placeholder: '~/skills/my-skill',
                'data-dsh-bots-local-path': true,
                onChange: (e) => setPath(e.target.value),
                onKeyDown: (e) => {
                  if (e.key === 'Enter' && !e.isComposing && !e.nativeEvent?.isComposing) {
                    e.preventDefault();
                    scan(path);
                  }
                },
              }),
              canPick ? h(Btn, { icon: Icon.folder(13), disabled: loading, onClick: choose, 'data-dsh-bots-local-pick': true }, t('chooseFolder')) : null,
              h(Btn, { disabled: !path.trim() || loading, onClick: () => scan(path), 'data-dsh-bots-local-scan': true }, loading ? t('loading') : t('scan')),
            ),
        !magpie && Array.isArray(places) && places.length
          ? h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: TINY, color: C.faint, marginTop: -6 } },
              t('localPlaces'),
              places.map((pl) =>
                h(
                  'button',
                  {
                    key: pl.path,
                    type: 'button',
                    className: 'dshb-chip dshb-mono',
                    'data-dsh-bots-local-place': pl.path,
                    title: pl.path,
                    onClick: () => {
                      setPath(pl.label || pl.path);
                      scan(pl.path);
                    },
                  },
                  pl.label || pl.path,
                ),
              ),
            )
          : null,
        error ? h('div', { 'data-dsh-bots-local-error': true, style: { fontSize: SMALL, color: C.error } }, error) : null,
        listing
          ? h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: SMALL, minWidth: 0 } },
                Icon.folder(13),
                h('span', { className: 'dshb-mono', style: { fontWeight: 600, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', direction: 'rtl' }, title: listing.root }, h('bdi', null, listing.root)),
                h('span', { style: { color: C.faint, flex: 'none' } }, t('foundSkills', { n: skills.length })),
                h('span', { style: { flex: 1 } }),
                skills.length > 1
                  ? h('button', { type: 'button', className: 'dshb-link', style: { fontSize: TINY, flex: 'none' }, onClick: () => setSel(sel.length ? [] : skills.filter((s) => stateOf(s) === 'new').map((s) => s.path)) }, sel.length ? t('selectNone') : t('selectAll'))
                  : null,
              ),
              skills.length === 0
                ? h('div', { style: { padding: 18, fontSize: SMALL, color: C.faint, textAlign: 'center', border: `1px dashed ${C.border1}`, borderRadius: 12 } }, t('localNone'))
                : h(
                    'div',
                    { 'data-dsh-bots-local-list': true, style: { display: 'flex', flexDirection: 'column', border: `1px solid ${C.border1}`, borderRadius: 12, overflow: 'hidden', borderTop: 'none' } },
                    skills.map((s) => {
                      const bad = failed.find((f) => f.spec?.local === s.path);
                      const state = stateOf(s);
                      const rel = s.path === listing.root ? '' : str(s.path).slice(listing.root.length + 1);
                      return h(PickRow, {
                        key: s.path,
                        'data-dsh-bots-local-skill': s.path,
                        'data-state': state,
                        checked: sel.includes(s.path),
                        onToggle: () => setSel((x) => (x.includes(s.path) ? x.filter((p) => p !== s.path) : [...x, s.path])),
                        title: s.name,
                        disabled: state !== 'new',
                        meta: state === 'linked' ? t('linked') : state === 'taken' ? t('nameTaken') : t('nFiles', { n: s.files ?? 0 }),
                        description: s.description,
                        note: bad
                          ? h('span', { style: { color: C.error } }, bad.reason)
                          : magpie
                            ? h('span', { 'data-dsh-bots-magpie-agents': (Array.isArray(s.agents) ? s.agents : []).join(',') }, Array.isArray(s.agents) && s.agents.length ? t('magpieAgents', { list: s.agents.join(', ') }) : t('magpieNoAgent'))
                            : state === 'new' && inHarness.has(s.name)
                              ? t('alsoInHarness')
                              : rel && rel !== s.name
                                ? h('span', { className: 'dshb-mono' }, rel)
                                : null,
                      });
                    }),
                  ),
              listing.truncated ? h('div', { style: { fontSize: TINY, color: C.faint } }, t('localTruncated')) : null,
            )
          : loading
            ? h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: SMALL, color: C.muted, padding: 8 } }, h('span', { className: 'dshb-spinner' }), t(magpie ? 'readingMagpie' : 'readingFolder'))
            : null,
      );
    }

    /** Describe a skill; the bot writes it (with skill-creator) in its own conversation. */
    function WriteSkillModal({ t, bot, onClose, onSent, toast }) {
      const [text, setText] = useState('');
      const [busy, setBusy] = useState(false);
      const send = () => {
        if (!text.trim() || busy) return;
        setBusy(true);
        postJson('skills/write', { botId: bot.id, text: text.trim() })
          .then((r) => {
            if (r?.ok) {
              toast(t('writeSent', { name: bot.name }));
              onSent();
            } else toast(r?.reason || t('sendFailed'), 'error');
          })
          .finally(() => setBusy(false));
      };
      return h(
        Modal,
        {
          title: t('writeSkillTitle', { name: bot.name }),
          closeLabel: t('close'),
          width: 540,
          onClose,
          footer: [h(Btn, { key: 'c', onClick: onClose }, t('cancel')), h(Btn, { key: 's', kind: 'primary', icon: Icon.wand(13), disabled: !text.trim() || busy, onClick: send, 'data-dsh-bots-write-send': true }, busy ? t('sending') : t('writeSkillGo'))],
        },
        h('div', { style: { fontSize: SMALL, color: C.muted, lineHeight: 1.6 } }, t('writeSkillHint')),
        h(TextArea, { value: text, rows: 4, autoFocus: true, placeholder: t('writeSkillPlaceholder'), onChange: (e) => setText(e.target.value), 'data-dsh-bots-write-text': true }),
      );
    }

    function SkillsTab({ t, bot, toast, catalog, setTab, env }) {
      const lang = langOf(t);
      const skills = Array.isArray(bot.skills) ? bot.skills : [];
      const [editing, setEditing] = useState(null); // {id?, name, description, content, enabled}
      const [confirm, setConfirm] = useState(null);
      const [busy, setBusy] = useState(false);
      const [picker, setPicker] = useState(null); // 'harness' | 'github' | 'local' | 'write'
      const commit = (next, okText) => {
        setBusy(true);
        return saveField(t, toast, bot, { skills: next }, okText).finally(() => setBusy(false));
      };
      const saveSkill = () => {
        const s = editing;
        if (!s || !s.name.trim()) return;
        const prev = skills.find((x) => x.id === s.id);
        // Two skills of one name would be told apart by nothing: refuse instead of doubling.
        if (skills.some((x) => x !== prev && str(x.name).toLowerCase() === s.name.trim().toLowerCase())) {
          toast(t('skillNameTaken', { name: s.name.trim() }), 'error');
          return;
        }
        const lim = skillLimits();
        if (!prev && skills.length >= lim.max) {
          toast(t('skillsFull', { max: lim.max }), 'error');
          return;
        }
        // A new skill past the limit of skills on is kept, switched off.
        const off = !prev && s.enabled !== false && onCount(skills) >= lim.on;
        const item = { ...(prev ?? {}), id: s.id || rid('skill'), name: s.name.trim(), source: prev ? skillSource(prev) : 'own', description: s.description.trim(), content: s.content, enabled: s.enabled !== false && !off };
        const next = s.id ? skills.map((x) => (x.id === s.id ? item : x)) : [...skills, item];
        void commit(next, off ? `${t('skillSaved')} ${t('offN', { n: 1, max: lim.on })}` : t('skillSaved')).then((ok) => ok && setEditing(null));
      };
      const addHarness = (list) => {
        const have = new Set(skills.map((x) => str(x.name).toLowerCase()));
        const lim = skillLimits();
        const fresh = list.filter((x) => !have.has(str(x.name).toLowerCase()));
        if (skills.length + fresh.length > lim.max) {
          toast(t('skillsRoom', { max: lim.max, n: Math.max(0, lim.max - skills.length) }), 'error');
          return;
        }
        // Past the limit of skills on, the rest come in switched off.
        const room = Math.max(0, lim.on - onCount(skills));
        const add = fresh.map((x, i) => ({ name: x.name, source: 'dsh', enabled: i < room, description: str(x.description) }));
        const off = add.length - Math.min(room, add.length);
        void commit([...skills, ...add], off ? `${t('addedN', { n: add.length })} ${t('offN', { n: off, max: lim.on })}` : t('addedN', { n: add.length })).then((ok) => ok && setPicker(null));
      };
      const counts = { dsh: 0, import: 0, local: 0, own: 0 };
      for (const s of skills) counts[isLocalSkill(s) ? 'local' : skillSource(s)] += 1;
      return h(
        'div',
        { className: 'dshb-scroll', style: { flex: 1, padding: '20px 24px 28px' } },
        h(
          'div',
          { style: { maxWidth: 860, display: 'flex', flexDirection: 'column', gap: 18 } },
          h(
            'div',
            { 'data-dsh-bots-skill-actions': true, style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
            h(Btn, { kind: 'primary', icon: Icon.layers(13), onClick: () => setPicker('harness'), 'data-dsh-bots-add-harness': true }, t('addFromHarness')),
            h(Btn, { icon: Icon.github(13), onClick: () => setPicker('github'), 'data-dsh-bots-add-github': true }, t('importGithub')),
            h(Btn, { icon: Icon.folder(13), onClick: () => setPicker('local'), 'data-dsh-bots-add-local': true }, t('importLocal')),
            // Magpie's skill library, when there is one on this machine (Bots 0.17.2).
            catalog?.magpie ? h(Btn, { icon: Icon.layers(13), onClick: () => setPicker('magpie'), 'data-dsh-bots-add-magpie': true }, t('importMagpie')) : null,
            h(Btn, { icon: Icon.wand(13), onClick: () => setPicker('write'), 'data-dsh-bots-add-write': true }, t('letBotWrite')),
            h('span', { style: { flex: 1 } }),
            editing ? null : h('button', { type: 'button', className: 'dshb-link', style: { fontSize: SMALL, color: C.muted }, onClick: () => setEditing({ name: '', description: '', content: '', enabled: true }), 'data-dsh-bots-add-skill': true }, t('writeByHand')),
          ),
          h(
            Section,
            {
              title: t('botSkills', { n: skills.length }),
              hint: t('skillsHint2', { name: bot.name }),
              right: skills.length
                ? h(
                    'span',
                    { style: { fontSize: TINY, color: C.faint } },
                    `${t('skillMix', counts)} · `,
                    h('span', { 'data-dsh-bots-skills-on': onCount(skills), style: onCount(skills) >= skillLimits().on ? { color: C.warn, fontWeight: 600 } : null }, t('skillsOnOf', { n: onCount(skills), max: skillLimits().on })),
                  )
                : null,
            },
            editing ? h(SkillEditor, { t, skill: editing, onChange: setEditing, onCancel: () => setEditing(null), onSave: saveSkill, busy }) : null,
            skills.length === 0 && !editing
              ? h('div', { className: 'dshb-card', style: { borderStyle: 'dashed', background: 'transparent' } }, h(Empty, { icon: Icon.puzzle(28), title: t('noSkillsTitle'), body: t('noSkillsBody2') }))
              : h(
                  'div',
                  { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 10 } },
                  skills.map((s) => {
                    const src = skillSource(s);
                    return h(
                      'div',
                      { key: s.id ?? s.name, className: 'dshb-card', 'data-dsh-bots-skill': s.id ?? s.name, 'data-source': src, style: { display: 'flex', flexDirection: 'column', gap: 8, opacity: s.enabled === false ? 0.65 : 1 } },
                      h(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', gap: 8 } },
                        h('span', { className: 'dshb-mono', style: { fontWeight: 650, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: s.name }, s.name),
                        h(SourceBadge, { t, source: src, local: isLocalSkill(s), magpie: isMagpieSkill(s) }),
                        h(Switch, {
                          on: s.enabled !== false,
                          disabled: busy,
                          title: s.enabled !== false ? t('disable') : t('enable'),
                          onChange: (on) => {
                            if (on && onCount(skills) >= skillLimits().on) return void toast(t('tooManyOn', { max: skillLimits().on }), 'error');
                            void commit(skills.map((x) => (x === s ? { ...x, enabled: on } : x)));
                          },
                        }),
                      ),
                      h('div', { className: 'dshb-clamp2', style: { fontSize: SMALL, color: C.muted, minHeight: 37, lineHeight: 1.5 }, title: s.description }, s.description || h('i', { style: { color: C.faint } }, t('noDescription'))),
                      h(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', gap: 4, marginTop: 'auto', minWidth: 0 } },
                        src === 'dsh'
                          ? h('span', { style: { fontSize: TINY, color: C.faint, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, t('harnessManaged'))
                          : src === 'import'
                            ? isLocalSkill(s)
                              ? h('span', { className: 'dshb-mono', 'data-dsh-bots-skill-origin': s.origin, 'data-missing': s.missing ? true : undefined, style: { fontSize: TINY, color: s.missing ? C.error : C.faint, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: s.missing ? `${t('folderMissing')} ${s.origin}` : `${t(isMagpieSkill(s) ? 'magpieLinkedHint' : 'linkedHint')} ${s.origin}` }, s.missing ? t('folderMissing') : isMagpieSkill(s) ? t('magpieManaged') : str(s.origin).split(/[\\/]/).filter(Boolean).slice(-2).join('/'))
                              : h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden' } }, s.origin ? h(ExtLink, { href: s.origin, title: s.origin }, str(s.origin).replace(/^https:\/\/github\.com\//, '').split('/').slice(0, 2).join('/')) : null)
                            : h('span', { style: { fontSize: TINY, color: C.faint, flex: 1 } }, t('chars', { n: str(s.content).length })),
                        src === 'dsh' || isLocalSkill(s) ? null : h(Btn, { size: 'sm', kind: 'ghost', icon: Icon.edit(12), title: t('edit'), onClick: () => setEditing({ ...s, description: str(s.description), content: str(s.content) }) }),
                        h(Btn, { size: 'sm', kind: 'ghost', icon: Icon.trash(12), title: t('remove'), className: 'dshb-btn dshb-btn-sm dshb-btn-icon dshb-btn-ghost dshb-btn-danger', onClick: () => setConfirm(s) }),
                      ),
                    );
                  }),
                ),
          ),
        ),
        picker === 'harness' ? h(HarnessPicker, { t, bot, busy, onClose: () => setPicker(null), onAdd: addHarness }) : null,
        picker === 'github' ? h(GithubPicker, { t, lang, bot, catalog, toast, onClose: () => setPicker(null), onImported: () => setPicker(null) }) : null,
        picker === 'local' ? h(LocalPicker, { t, bot, catalog, env, toast, onClose: () => setPicker(null), onImported: () => setPicker(null) }) : null,
        picker === 'magpie' ? h(LocalPicker, { t, bot, catalog, env, toast, magpie: true, onClose: () => setPicker(null), onImported: () => setPicker(null) }) : null,
        picker === 'write'
          ? h(WriteSkillModal, {
              t,
              bot,
              toast,
              onClose: () => setPicker(null),
              onSent: () => {
                setPicker(null);
                setTab?.('chat');
              },
            })
          : null,
        confirm
          ? h(Confirm, {
              t,
              title: t('deleteSkillTitle', { name: confirm.name }),
              body: t('deleteSkillBody'),
              confirmLabel: t('remove'),
              onClose: () => setConfirm(null),
              onConfirm: () => commit(skills.filter((x) => x !== confirm), t('skillDeleted')),
            })
          : null,
      );
    }
    function SkillEditor({ t, skill, onChange, onCancel, onSave, busy }) {
      const set = (p) => onChange({ ...skill, ...p });
      return h(
        'div',
        { className: 'dshb-card dshb-fade', 'data-dsh-bots-skill-editor': true, style: { display: 'flex', flexDirection: 'column', gap: 12, borderColor: C.label, boxShadow: `0 0 0 3px ${tint(C.label, 12)}` } },
        h('div', { style: { fontWeight: 700 } }, skill.id ? t('editSkill') : t('newSkill')),
        h(
          'div',
          { style: { display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 } },
          h(Field, { label: t('skillName') }, h(Input, { value: skill.name, placeholder: 'weekly-report', onChange: (e) => set({ name: e.target.value }) })),
          h(Field, { label: t('skillDescription'), hint: t('skillDescriptionHint') }, h(Input, { value: skill.description, onChange: (e) => set({ description: e.target.value }) })),
        ),
        h(Field, { label: t('skillContent'), hint: t('skillContentHint') }, h(TextArea, { mono: true, value: skill.content, rows: 12, placeholder: t('skillContentPlaceholder'), onChange: (e) => set({ content: e.target.value }), style: { minHeight: 200 } })),
        h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8 } }, h(Btn, { onClick: onCancel }, t('cancel')), h(Btn, { kind: 'primary', disabled: busy || !skill.name.trim(), onClick: onSave }, busy ? t('saving') : t('saveSkill'))),
      );
    }

    // --- schedules tab ---------------------------------------------------------------

    const MODES = ['at', 'every', 'daily', 'weekly', 'cron'];
    function SchedulesTab({ t, bot, toast, catalog }) {
      const [items, setItems] = useState(null);
      const [failed, setFailed] = useState(false);
      const [editing, setEditing] = useState(null); // {id?, title, prompt, form}
      const [confirm, setConfirm] = useState(null);
      const [busyId, setBusyId] = useState('');
      const alive = useRef(true);
      useEffect(() => {
        alive.current = true;
        setItems(null);
        setEditing(null);
        return () => {
          alive.current = false;
        };
      }, [bot.id]);
      const load = () =>
        Promise.resolve()
          .then(() => getJson(`schedules?bot=${encodeURIComponent(bot.id)}`))
          .then((r) => {
            if (!alive.current) return;
            if (r && Array.isArray(r.items)) {
              setItems(r.items);
              setFailed(false);
            } else setFailed(true);
          })
          .catch(() => alive.current && setFailed(true));
      usePoll(load, SCHEDULE_POLL_MS, [bot.id]);
      const zone = str(catalog?.zone) || localZone();
      const act = (task, path, body, okText) => {
        setBusyId(task.id);
        return postJson(path, body)
          .then((r) => {
            if (r?.ok) {
              if (okText) toast(okText);
              return load();
            }
            toast(r?.reason || t('actionFailed'), 'error');
            return undefined;
          })
          .finally(() => setBusyId(''));
      };
      const startNew = () => setEditing({ title: '', prompt: '', form: formFromTiming(null, zone) });
      const save = () => {
        const e = editing;
        const timing = buildTiming(e.form);
        if (timing.error) return void toast(t(timing.error), 'error');
        if (!e.title.trim() || !e.prompt.trim()) return void toast(t('errTitlePrompt'), 'error');
        setBusyId('form');
        postJson('schedules/save', { botId: bot.id, ...(e.id ? { id: e.id } : {}), title: e.title.trim(), prompt: e.prompt.trim(), timing })
          .then((r) => {
            if (r?.ok) {
              toast(e.id ? t('scheduleUpdated') : t('scheduleCreated'));
              setEditing(null);
              return load();
            }
            toast(r?.reason || t('saveFailed'), 'error');
            return undefined;
          })
          .finally(() => setBusyId(''));
      };
      const list = items ?? [];
      return h(
        'div',
        { className: 'dshb-scroll', style: { flex: 1, padding: '20px 24px 28px' } },
        h(
          'div',
          { style: { maxWidth: 820, display: 'flex', flexDirection: 'column', gap: 16 } },
          h(
            Section,
            {
              title: t('schedulesTitle', { n: list.length }),
              hint: t('schedulesHint', { name: bot.name }),
              right: editing ? null : h(Btn, { size: 'sm', kind: 'primary', icon: Icon.plus(12), onClick: startNew, 'data-dsh-bots-add-schedule': true }, t('newSchedule')),
            },
            editing ? h(ScheduleEditor, { t, value: editing, onChange: setEditing, onCancel: () => setEditing(null), onSave: save, busy: busyId === 'form' }) : null,
            items === null
              ? h('div', { style: { fontSize: SMALL, color: C.faint, padding: 12 } }, failed ? t('unavailable') : t('loading'))
              : list.length === 0 && !editing
                ? h('div', { className: 'dshb-card', style: { borderStyle: 'dashed', background: 'transparent' } }, h(Empty, { icon: Icon.clock(28), title: t('noSchedulesTitle'), body: t('noSchedulesBody') }))
                : h(
                    'div',
                    { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
                    list.map((task) => {
                      const active = task.status === 'active';
                      const ended = task.status === 'ended';
                      const busy = busyId === task.id;
                      const next = toMs(task.scheduledAt);
                      const last = task.lastDelivery?.deliveredAt;
                      return h(
                        'div',
                        { key: task.id, className: 'dshb-card', 'data-dsh-bots-task': task.id, style: { display: 'flex', gap: 12, alignItems: 'flex-start', opacity: active ? 1 : 0.72 } },
                        h('span', { style: { width: 32, height: 32, borderRadius: 9, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: active ? tint(C.label, 14) : C.layer2, color: active ? C.label : C.faint, flex: 'none' } }, Icon.clock(16)),
                        h(
                          'div',
                          { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 } },
                          h(
                            'div',
                            { style: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 } },
                            h('span', { style: { fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, task.title || t('untitled')),
                            h(Badge, { color: active ? C.ok : ended ? C.faint : C.warn }, t(`taskStatus_${task.status}`) || task.status),
                            task.executionActive ? h(Badge, { color: C.label }, t('runningNow')) : null,
                          ),
                          h('div', { style: { fontSize: SMALL, color: C.muted }, 'data-dsh-bots-timing': true }, describeTiming(t, task.timing, task.describe)),
                          h(
                            'div',
                            { style: { display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: TINY, color: C.faint } },
                            active && Number.isFinite(next) ? h('span', { title: fmtDate(next) }, t('nextRun', { when: fmtAgo(t, next) })) : null,
                            last ? h('span', { title: fmtDate(toMs(last)) }, t('lastRun', { when: fmtAgo(t, last) })) : h('span', null, t('neverRun')),
                          ),
                          task.prompt ? h('div', { style: { fontSize: SMALL, color: C.muted, marginTop: 2, padding: '6px 9px', borderRadius: 8, background: C.layer2 } }, h(Clamp, { t, text: task.prompt, lines: 2 })) : null,
                        ),
                        h(
                          'div',
                          { style: { display: 'flex', alignItems: 'center', gap: 2, flex: 'none' } },
                          ended ? null : h(Switch, { on: active, disabled: busy, title: active ? t('pause') : t('resume'), onChange: (on) => void act(task, 'schedules/toggle', { id: task.id, active: on }, on ? t('resumed') : t('paused')) }),
                          h(Btn, { size: 'sm', kind: 'ghost', icon: Icon.play(12), title: t('runNow'), disabled: busy, onClick: () => void act(task, 'schedules/run', { id: task.id }, t('ranNow')) }),
                          h(Btn, { size: 'sm', kind: 'ghost', icon: Icon.edit(12), title: t('edit'), disabled: busy, onClick: () => setEditing({ id: task.id, title: str(task.title), prompt: str(task.prompt), form: formFromTiming(task.timing, zone) }) }),
                          h(Btn, { size: 'sm', kind: 'ghost', icon: Icon.trash(12), title: t('delete'), disabled: busy, className: 'dshb-btn dshb-btn-sm dshb-btn-icon dshb-btn-ghost dshb-btn-danger', onClick: () => setConfirm(task) }),
                        ),
                      );
                    }),
                  ),
          ),
        ),
        confirm
          ? h(Confirm, {
              t,
              title: t('deleteScheduleTitle', { title: confirm.title || t('untitled') }),
              body: t('deleteScheduleBody'),
              confirmLabel: t('delete'),
              onClose: () => setConfirm(null),
              onConfirm: () => act(confirm, 'schedules/delete', { id: confirm.id }, t('scheduleDeleted')),
            })
          : null,
      );
    }

    function ScheduleEditor({ t, value, onChange, onCancel, onSave, busy }) {
      const f = value.form;
      const setF = (p) => onChange({ ...value, form: { ...f, ...p } });
      const built = buildTiming(f);
      const tzField = h(Field, { label: t('timeZone'), style: { minWidth: 180, flex: 1, maxWidth: 320 } }, h(Input, { value: f.tz, onChange: (e) => setF({ tz: e.target.value }), list: 'dshb-zones' }));
      const timeField = h(Field, { label: t('atTime'), style: { width: 130 } }, h(Input, { type: 'time', value: f.time, onChange: (e) => setF({ time: e.target.value }) }));
      let body;
      if (f.mode === 'at') body = h(Field, { label: t('onceAt'), style: { maxWidth: 260 } }, h(Input, { type: 'datetime-local', value: f.at, onChange: (e) => setF({ at: e.target.value }) }));
      else if (f.mode === 'every')
        body = h(
          'div',
          { style: { display: 'flex', alignItems: 'flex-end', gap: 8 } },
          h(Field, { label: t('every'), style: { width: 110 } }, h(Input, { type: 'number', min: 1, value: f.everyN, onChange: (e) => setF({ everyN: e.target.value }) })),
          h('select', { className: 'dshb-input', value: f.everyUnit, onChange: (e) => setF({ everyUnit: e.target.value }), style: { width: 130 } }, h('option', { value: 'minutes' }, t('minutes')), h('option', { value: 'hours' }, t('hours'))),
        );
      else if (f.mode === 'daily') body = h('div', { style: { display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' } }, timeField, tzField);
      else if (f.mode === 'weekly')
        body = h(
          'div',
          { style: { display: 'flex', flexDirection: 'column', gap: 12 } },
          h(
            'div',
            { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
            [1, 2, 3, 4, 5, 6, 7].map((d) =>
              h(
                'button',
                {
                  key: d,
                  type: 'button',
                  className: 'dshb-chip',
                  'data-active': f.weekdays.includes(d),
                  style: { minWidth: 46, justifyContent: 'center' },
                  onClick: () => setF({ weekdays: f.weekdays.includes(d) ? f.weekdays.filter((x) => x !== d) : [...f.weekdays, d].sort((a, b) => a - b) }),
                },
                t(`wd${d}`),
              ),
            ),
          ),
          h('div', { style: { display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' } }, timeField, tzField),
        );
      else
        body = h(
          'div',
          { style: { display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' } },
          h(Field, { label: t('cronExpr'), hint: t('cronHint'), style: { flex: 1, minWidth: 200 } }, h(Input, { mono: true, value: f.cron, onChange: (e) => setF({ cron: e.target.value }) })),
          tzField,
        );
      return h(
        'div',
        { className: 'dshb-card dshb-fade', 'data-dsh-bots-schedule-editor': true, style: { display: 'flex', flexDirection: 'column', gap: 14, borderColor: C.label, boxShadow: `0 0 0 3px ${tint(C.label, 12)}` } },
        h('div', { style: { fontWeight: 700 } }, value.id ? t('editSchedule') : t('newSchedule')),
        h(Field, { label: t('taskTitle') }, h(Input, { value: value.title, placeholder: t('taskTitlePlaceholder'), onChange: (e) => onChange({ ...value, title: e.target.value }) })),
        h(Field, { label: t('taskPrompt'), hint: t('taskPromptHint') }, h(TextArea, { value: value.prompt, rows: 4, placeholder: t('taskPromptPlaceholder'), onChange: (e) => onChange({ ...value, prompt: e.target.value }) })),
        h(
          Field,
          { label: t('when') },
          h(
            'div',
            { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
            MODES.map((m) => h('button', { key: m, type: 'button', className: 'dshb-chip', 'data-active': f.mode === m, 'data-dsh-bots-mode': m, onClick: () => setF({ mode: m }) }, t(`mode_${m}`))),
          ),
        ),
        body,
        h('datalist', { id: 'dshb-zones' }, [localZone(), 'UTC', 'Asia/Shanghai', 'Asia/Singapore', 'Asia/Tokyo', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Los_Angeles'].map((z, i) => h('option', { key: `${z}${i}`, value: z }))),
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: SMALL, color: built.error ? C.error : C.muted } },
          Icon.clock(13),
          built.error ? t(built.error) : describeTiming(t, built),
        ),
        h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8 } }, h(Btn, { onClick: onCancel }, t('cancel')), h(Btn, { kind: 'primary', disabled: busy || Boolean(built.error), onClick: onSave, 'data-dsh-bots-save-schedule': true }, busy ? t('saving') : value.id ? t('save') : t('createSchedule'))),
      );
    }

    // --- apps tab -----------------------------------------------------------------------

    const linesOf = (s) =>
      str(s)
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean);
    const kvToText = (o) =>
      Object.entries(o ?? {})
        .map(([k, v]) => `${k}=${v}`)
        .join('\n');
    const headersToText = (o) =>
      Object.entries(o ?? {})
        .map(([k, v]) => `${k}: ${v}`)
        .join('\n');
    function textToKv(s, sep) {
      const out = {};
      for (const line of linesOf(s)) {
        const i = line.indexOf(sep);
        if (i <= 0) continue;
        out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
      }
      return out;
    }
    const isHttp = (app, tpl) => app.template === 'mcp-http' || tpl?.transport === 'streamable-http' || (!app.config?.command && Boolean(app.config?.url));
    function appDraft(app) {
      return {
        id: app.id,
        template: app.template,
        name: str(app.name),
        serverName: str(app.serverName),
        enabled: app.enabled !== false,
        command: str(app.config?.command),
        args: (app.config?.args ?? []).join('\n'),
        env: kvToText(app.config?.env),
        url: str(app.config?.url),
        headers: headersToText(app.config?.headers),
      };
    }
    function appFromDraft(d, http) {
      const config = http ? { url: d.url.trim(), headers: textToKv(d.headers, ':') } : { command: d.command.trim(), args: linesOf(d.args), env: textToKv(d.env, '=') };
      return { id: d.id, template: d.template, name: d.name.trim() || d.serverName.trim(), serverName: d.serverName.trim(), enabled: d.enabled, values: {}, config };
    }
    /** `name`, or `name-2`, `name-3`… when another of the team's apps has it (as the Host numbers them). */
    function uniqueServer(name, apps, selfId) {
      const base = str(name).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 28) || 'app';
      let n = base;
      for (let i = 2; apps.some((a) => a.id !== selfId && a.serverName === n); i += 1) n = `${base}-${i}`;
      return n;
    }

    /** The app's logo, or a coloured rounded square with its letters (or one CJK character) in white. */
    function AppIcon({ entry, size = 36 }) {
      const logo = str(entry?.logo);
      const [broken, setBroken] = useState('');
      if (logo && broken !== logo) {
        return h(
          'span',
          {
            'data-dsh-bots-app-icon': entry?.id ?? true,
            'data-dsh-bots-app-logo': logo,
            style: {
              width: size,
              height: size,
              borderRadius: Math.round(size * 0.26),
              display: 'inline-flex',
              flex: 'none',
              overflow: 'hidden',
              background: '#fff',
              boxShadow: '0 0 0 1px rgba(0,0,0,.08), 0 1px 2px rgba(0,0,0,.12)',
              userSelect: 'none',
            },
          },
          h('img', { src: `${R}logo/${encodeURIComponent(logo)}.png`, alt: '', draggable: false, onError: () => setBroken(logo), style: { width: '100%', height: '100%', display: 'block', objectFit: 'cover' } }),
        );
      }
      const icon = str(entry?.icon) || '?';
      const color = str(entry?.color) || '#475569';
      const n = [...icon].length;
      const cjk = /[\u3000-\u9fff]/.test(icon);
      const scale = cjk ? 0.5 : n >= 3 ? 0.3 : n === 2 ? 0.38 : 0.48;
      return h(
        'span',
        {
          'data-dsh-bots-app-icon': entry?.id ?? true,
          style: {
            width: size,
            height: size,
            borderRadius: Math.round(size * 0.26),
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flex: 'none',
            color: '#fff',
            fontWeight: 700,
            fontSize: Math.round(size * scale),
            letterSpacing: n >= 2 && !cjk ? '0.01em' : 0,
            lineHeight: 1,
            background: `linear-gradient(150deg, color-mix(in srgb, ${color} 80%, #fff) 0%, ${color} 50%, color-mix(in srgb, ${color} 82%, #000) 100%)`,
            boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.12), 0 1px 2px rgba(0,0,0,.12)',
            fontFamily: n >= 3 && !cjk ? 'var(--dsh-code-font, ui-monospace, SFMono-Regular, Menlo, monospace)' : '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif',
            userSelect: 'none',
            whiteSpace: 'nowrap',
          },
        },
        icon,
      );
    }
    const RUNTIME_WORD = { node: 'npx', uv: 'uvx' };
    function runtimeLabel(t, entry) {
      if (!entry) return '';
      if (isChannelEntry(entry)) return t('chatChannel');
      if (entry.transport === 'streamable-http') return t('runtimeRemote');
      if (entry.runtime === 'plugin') return t('runtimePlugin');
      return RUNTIME_WORD[entry.runtime] ?? (entry.runtime === 'binary' ? t('runtimeBinary') : str(entry.command));
    }
    const ExtLink = ({ href, children, ...rest }) => (href ? h('a', { className: 'dshb-extlink', href, target: '_blank', rel: 'noreferrer noopener', ...rest }, children, ' ↗') : null);
    /** Field values a form starts with: the app's own, else the field default. */
    function valuesFor(entry, app) {
      const out = {};
      for (const f of entry?.fields ?? []) {
        const own = app?.values?.[f.key];
        out[f.key] = own !== undefined && own !== null && String(own) !== '' ? String(own) : str(f.default);
      }
      return out;
    }
    // --- chat channels (Telegram, Discord, Feishu, Slack): apps people message the team from --

    const CHANNEL_NAMES = { telegram: 'Telegram', discord: 'Discord', slack: 'Slack', feishu: 'Feishu', github: 'GitHub' };
    const CHANNEL_COLORS = { telegram: '#229ED9', discord: '#5865F2', slack: '#4a154b', feishu: '#3370ff', github: '#57606a' };
    const channelName = (kind, t) => (kind === 'feishu' && langOf(t) === 'zh' ? '飞书' : CHANNEL_NAMES[kind] ?? str(kind));
    const isChannelEntry = (entry) => entry?.kind === 'channel';
    /** Hint codes that read differently per chat app. */
    const KIND_HINTS = new Set(['slack_scopes', 'feishu_scopes']);

    /** Under a chat channel's row: whether it is connected, the pairing code, and who is paired. */
    function ChannelPanel({ t, bot, app, entry, view, toast }) {
      const [working, setWorking] = useState('');
      const v = view && typeof view === 'object' ? view : { state: 'connecting', paired: [] };
      const kind = str(v.kind || entry?.channel);
      const appName = channelName(kind, t);
      const handle = v.account?.username ? `@${v.account.username}` : appName;
      const paired = Array.isArray(v.paired) ? v.paired : [];
      const call = (path, body, okText) => {
        setWorking(path);
        return postJson(path, { botId: bot.id, appId: app.id, ...body })
          .then((r) => {
            if (r?.ok) {
              if (okText) toast(okText);
              void refreshState();
            } else toast(r?.reason || t('actionFailed'), 'error');
            return r;
          })
          .finally(() => setWorking(''));
      };
      const state = str(v.state) || 'connecting';
      const hintText = v.hint ? t(KIND_HINTS.has(`${kind}_${v.hint}`) ? `channelHint_${kind}_${v.hint}` : `channelHint_${v.hint}`, { app: appName }) : '';
      const dot = (color) => h('span', { style: { width: 8, height: 8, borderRadius: '50%', background: color, flex: 'none' } });
      const statusLine =
        state === 'connected'
          ? [dot(C.ok), h('span', { key: 's', style: { fontWeight: 600 } }, t('channelConnected', { handle }))]
          : state === 'connecting'
            ? [h('span', { key: 'sp', className: 'dshb-spinner', style: { width: 12, height: 12 } }), h('span', { key: 's' }, t('channelConnecting', { app: appName }))]
            : state === 'error'
              ? [h('span', { key: 'i', style: { color: C.error, display: 'inline-flex' } }, Icon.alert(13)), h('span', { key: 's', style: { color: C.error, fontWeight: 600 } }, hintText || str(v.detail) || t('channelError'))]
              : state === 'off'
                ? [dot(C.faint), h('span', { key: 's', style: { color: C.muted } }, t('channelOff'))]
                : [dot('#d97706'), h('span', { key: 's', style: { color: C.muted } }, t('channelMissing', { app: appName }))];
      const live = state !== 'off' && state !== 'missing';
      const step = kind === 'telegram' ? t('pairStepTelegram', { handle }) : kind === 'discord' ? t('pairStepDiscord', { handle }) : kind === 'slack' ? t('pairStepSlack', { handle }) : kind === 'feishu' ? t('pairStepFeishu', { handle }) : t('pairStep', { handle, app: appName });
      return h(
        'div',
        { 'data-dsh-bots-channel': app.id, 'data-state': state, style: { display: 'flex', flexDirection: 'column', gap: 10, margin: '0 14px 12px 62px', padding: '10px 12px', borderRadius: 10, background: C.base, border: `1px solid ${C.border1}`, fontSize: SMALL } },
        h(
          'div',
          { 'data-dsh-bots-channel-status': state, style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }, title: str(v.detail) || undefined },
          statusLine,
          h('span', { style: { flex: 1 } }),
          state === 'error' || state === 'connecting'
            ? h(Btn, { size: 'sm', kind: 'ghost', icon: Icon.refresh(12), disabled: Boolean(working), onClick: () => void call('channels/reconnect', {}), 'data-dsh-bots-channel-reconnect': app.id }, t('reconnect'))
            : null,
        ),
        state === 'error' && hintText && v.detail ? h('div', { style: { fontSize: TINY, color: C.faint, marginTop: -6 } }, str(v.detail)) : null,
        // GitHub (Bots 0.14): nobody is paired; it watches repositories for a label.
        live && v.vouched
          ? h(
              'div',
              { 'data-dsh-bots-channel-watching': app.id, style: { display: 'flex', flexDirection: 'column', gap: 6 } },
              h('div', { style: { fontSize: TINY, fontWeight: 700, color: C.muted, textTransform: 'uppercase', letterSpacing: '.02em' } }, t('githubWatching')),
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                (Array.isArray(v.watching?.repos) ? v.watching.repos : []).map((r) => h(ExtLink, { key: r, href: `${repoUrl(r)}/issues?q=is%3Aissue+is%3Aopen+label%3A${encodeURIComponent(str(v.watching?.label) || 'bots')}`, 'data-dsh-bots-github-repo': r }, r)),
              ),
              h('div', { style: { color: C.muted, lineHeight: 1.5 } }, t('githubHow', { label: str(v.watching?.label) || 'bots' })),
            )
          : null,
        live && !v.vouched
          ? h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
              h('div', { style: { fontSize: TINY, fontWeight: 700, color: C.muted, textTransform: 'uppercase', letterSpacing: '.02em' } }, t('pairedPeople', { n: paired.length })),
              paired.length === 0
                ? h('div', { style: { color: C.faint } }, t('nobodyPaired', { app: appName }))
                : paired.map((p, i) =>
                    h(
                      'div',
                      { key: p.id, 'data-dsh-bots-paired': p.id, style: { display: 'flex', alignItems: 'center', gap: 8 } },
                      h('span', { style: { color: C.muted, display: 'inline-flex' } }, Icon.user(13)),
                      h('span', { style: { fontWeight: 600 } }, str(p.name) || str(p.id)),
                      i === 0 ? h(Badge, { color: C.muted }, t('pairedFirst')) : null,
                      h('span', { style: { color: C.faint, fontSize: TINY } }, t('pairedSince', { when: fmtDate(toMs(p.at)) })),
                      h('span', { style: { flex: 1 } }),
                      h(Btn, { size: 'sm', kind: 'ghost', className: 'dshb-btn dshb-btn-sm dshb-btn-ghost dshb-btn-danger', disabled: Boolean(working), onClick: () => void call('channels/unpair', { userId: p.id }, t('unpaired', { name: str(p.name) })), 'data-dsh-bots-unpair': p.id }, t('remove')),
                    ),
                  ),
            )
          : null,
        live && v.code
          ? h(
              'div',
              { 'data-dsh-bots-pairing': app.id, style: { display: 'flex', flexDirection: 'column', gap: 6, padding: '8px 10px', borderRadius: 9, background: tint(CHANNEL_COLORS[kind] ?? C.label, 8), border: `1px solid ${tint(CHANNEL_COLORS[kind] ?? C.label, 25)}` } },
              h('div', { style: { color: C.muted, lineHeight: 1.5 } }, step),
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' } },
                h('span', { className: 'dshb-mono', 'data-dsh-bots-pair-code': str(v.code.code), style: { fontSize: 20, fontWeight: 700, letterSpacing: '.18em', color: C.primary } }, str(v.code.code)),
                h(Btn, { size: 'sm', kind: 'ghost', onClick: () => (copyText(kind === 'telegram' ? `/start ${v.code.code}` : str(v.code.code)), toast(t('copied'))) }, t('copy')),
                v.link ? h(ExtLink, { href: v.link, 'data-dsh-bots-pair-link': true }, t('openIn', { app: appName })) : null,
                h('span', { style: { flex: 1 } }),
                h('span', { style: { fontSize: TINY, color: C.faint } }, t('codeExpires', { when: fmtAgo(t, v.code.expiresAt) })),
                h(Btn, { size: 'sm', disabled: Boolean(working), onClick: () => void call('channels/code', {}), 'data-dsh-bots-new-code': app.id }, t('newCode')),
              ),
            )
          : live && !v.vouched
            ? h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
                h(Btn, { size: 'sm', kind: paired.length ? 'default' : 'primary', icon: Icon.plus(12), disabled: Boolean(working) || state !== 'connected', onClick: () => void call('channels/code', {}), 'data-dsh-bots-new-code': app.id }, paired.length ? t('pairAnother') : t('pairSomeone')),
                state !== 'connected' ? h('span', { style: { fontSize: TINY, color: C.faint } }, t('pairWhenConnected')) : null,
              )
            : null,
        live && v.invite ? h('div', null, h(ExtLink, { href: v.invite, 'data-dsh-bots-invite': true }, t('inviteDiscord'))) : null,
        live && paired.length
          ? h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 8 } },
              h(Switch, { on: v.scheduleReplies !== false, disabled: Boolean(working), title: t('channelSchedules', { name: str(paired[0].name), app: appName }), onChange: (on) => void call('channels/options', { scheduleReplies: on }), 'data-dsh-bots-channel-schedules': app.id }),
              h('span', { style: { color: C.muted } }, t('channelSchedules', { name: str(paired[0].name), app: appName })),
            )
          : null,
        live && v.ignored?.count ? h('div', { 'data-dsh-bots-ignored': v.ignored.count, style: { fontSize: TINY, color: C.faint } }, t(v.vouched ? 'githubIgnored' : 'channelIgnored', { n: v.ignored.count, name: str(v.ignored.lastName) })) : null,
        h('div', { style: { fontSize: TINY, color: C.faint, lineHeight: 1.5 } }, t(v.vouched ? 'githubPrivate' : 'channelPrivate', { app: appName })),
      );
    }

    const missingFields = (entry, values) => (entry?.fields ?? []).filter((f) => f.required && str(values?.[f.key]).trim() === '').map((f) => f.key);
    const needsForm = (entry) => (entry?.fields ?? []).some((f) => f.required);

    /** An app's name as the list shows it: its catalog name, unless it was given one of its own ("GitHub · Forge"). */
    function appLabel(app, entry, lang) {
      const own = str(app?.name).trim();
      if (entry && !entry.custom && (!own || own === pick(entry.name, 'en') || own === pick(entry.name, 'zh'))) return pick(entry.name, lang);
      return own || str(app?.serverName) || (entry ? pick(entry.name, lang) : '');
    }

    /** One app in a list: icon, name, its server (or chat app) badge, what it still needs, then `extra` and the actions. */
    function AppRow({ t, lang, app, entry, issue, extra, actions }) {
      const custom = !entry || entry.custom;
      const channel = isChannelEntry(entry);
      const detail = custom ? (isHttp(app, entry) ? str(app.config?.url) : [app.config?.command, ...(app.config?.args ?? [])].filter(Boolean).join(' ')) : pick(entry.description, lang);
      return h(
        'div',
        { 'data-dsh-bots-app': app.id, style: { display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px' } },
        h(AppIcon, { entry: entry ?? { icon: '{ }', color: '#475569' }, size: 36 }),
        h(
          'div',
          { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 } },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flexWrap: 'wrap' } },
            h('span', { style: { fontWeight: 600 } }, appLabel(app, entry, lang)),
            entry?.runtime === 'plugin' ? null : channel ? h(Badge, { color: entry.color || C.label }, Icon.chat(10), t('chatChannel')) : h('span', { className: 'dshb-mono', style: { fontSize: 11.5, color: C.faint } }, `mcp__${app.serverName}__*`),
            issue ? h(Badge, { color: '#d97706', title: issue, 'data-dsh-bots-app-issue': app.id }, Icon.alert(11), t('needsSetup')) : null,
          ),
          issue
            ? h('div', { style: { fontSize: TINY, color: '#b45309', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: issue }, issue)
            : h('div', { className: custom ? 'dshb-mono' : undefined, style: { fontSize: TINY, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: detail }, detail),
          extra ?? null,
        ),
        actions,
      );
    }

    /** Rows in one bordered box. */
    const RowBox = (children) => h('div', { style: { display: 'flex', flexDirection: 'column', border: `1px solid ${C.border1}`, borderRadius: 12, overflow: 'hidden', background: C.layer1 } }, children);
    const rowWrap = (key, i, ...children) => h('div', { key, style: { borderTop: i ? `1px solid ${C.border1}` : 'none' } }, ...children);

    /** The bots an app of the team is connected to: their faces and how many. */
    function UsedBy({ t, ids, bots }) {
      const list = (Array.isArray(ids) ? ids : []).map((id) => bots.find((b) => b.id === id)).filter(Boolean);
      if (list.length === 0) return h('span', { 'data-dsh-bots-app-used': 0, style: { fontSize: TINY, color: C.faint } }, t('usedByNone'));
      const who = (b) => b.name || `@${b.handle}`;
      return h(
        'span',
        { 'data-dsh-bots-app-used': list.length, style: { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: TINY, color: C.muted } },
        h(
          'span',
          { style: { display: 'inline-flex' } },
          list.slice(0, 6).map((b, i) => h('span', { key: b.id, style: { marginLeft: i ? -5 : 0, display: 'inline-flex', borderRadius: '50%', boxShadow: `0 0 0 1.5px ${C.layer1}` } }, h(Avatar, { avatar: b.avatar, name: who(b), size: 16, title: who(b) }))),
        ),
        list.length === 1 ? t('usedByOne', { name: who(list[0]) }) : t('usedBy', { n: list.length }),
      );
    }

    /** Which bots an app is connected to, in its form; a chat app is one bot. */
    function BotChecklist({ t, bots, value, onChange, single }) {
      return h(
        Field,
        { label: single ? t('connectToOneBot') : t('connectToBots'), hint: t('connectToBotsHint') },
        h(
          'div',
          { 'data-dsh-bots-app-bots': true, style: { display: 'flex', flexWrap: 'wrap', gap: 6 } },
          bots.map((b) => {
            const on = value.includes(b.id);
            const next = single ? (on ? [] : [b.id]) : on ? value.filter((x) => x !== b.id) : [...value, b.id];
            return h(
              'button',
              { key: b.id, type: 'button', className: 'dshb-chip', 'data-active': on, 'data-dsh-bots-app-bot': b.id, onClick: () => onChange(next), style: { display: 'inline-flex', alignItems: 'center', gap: 6 } },
              h(Avatar, { avatar: b.avatar, name: b.name || b.handle, size: 16 }),
              b.name || `@${b.handle}`,
            );
          }),
        ),
      );
    }

    /**
     * The add and settings forms of the team's apps (Bots 0.23), for the Apps view and a bot's Connections
     * tab: `add(entry, botIds)` opens a library entry's form, `edit(app)` the form of one the team has. Saving
     * posts the app and the bots ticked in the form (all of them: the others are disconnected).
     */
    function useAppDialogs({ t, toast, lang, entries, apps, bots }) {
      const [form, setForm] = useState(null); // {entry, app, values, serverName, name, bots}
      const [editing, setEditing] = useState(null); // a custom server: {draft, isNew, http, bots}
      const [busy, setBusy] = useState(false);
      const entryOf = (app) => entries.find((e) => e.id === app?.template) ?? null;
      const post = (app, botIds, okText) => {
        setBusy(true);
        return postJson('apps/save', { app, bots: botIds })
          .then((r) => {
            if (!r?.ok) {
              toast(r?.reason || t('actionFailed'), 'error');
              return false;
            }
            toast(okText);
            void refreshState();
            return true;
          })
          .finally(() => setBusy(false));
      };
      // A second app of a kind reads apart from the first ("GitHub 2"); it can be renamed in the form.
      const nameFor = (entry) => {
        const n = apps.filter((a) => a.template === entry.id).length;
        return n ? `${pick(entry.name, lang)} ${n + 1}` : pick(entry.name, 'en');
      };
      const add = (entry, botIds = []) => {
        if (entry.custom) {
          const http = entry.transport === 'streamable-http';
          const draft = { ...appDraft({ id: '', template: entry.id, name: '', serverName: uniqueServer(entry.serverName || entry.id, apps), config: http ? { url: str(entry.url), headers: {} } : { command: str(entry.command), args: entry.args ?? [], env: {} } }) };
          setEditing({ draft, isNew: true, http, bots: botIds });
          return;
        }
        const serverName = uniqueServer(entry.serverName || entry.id, apps);
        // From a bot's Connections, an app with nothing to fill in is added and connected at once.
        if (botIds.length && (entry.fields ?? []).length === 0 && !isChannelEntry(entry)) {
          void post({ template: entry.id, name: nameFor(entry), serverName, values: {} }, botIds, t('appAdded', { name: pick(entry.name, lang) }));
          return;
        }
        setForm({ entry, app: null, values: valuesFor(entry, null), serverName, name: nameFor(entry), bots: botIds });
      };
      const edit = (app) => {
        const entry = entryOf(app);
        const users = Array.isArray(app.usedBy) ? app.usedBy : [];
        if (!entry || entry.custom) setEditing({ draft: appDraft(app), isNew: false, http: isHttp(app, entry), bots: users, usedBy: users });
        else setForm({ entry, app, values: valuesFor(entry, app), serverName: str(app.serverName), name: str(app.name), bots: users, usedBy: users });
      };
      const saveForm = () => {
        const { entry, app, values, serverName, name } = form;
        const server = str(serverName).trim();
        if (!SERVER_RE.test(server)) return void toast(t('serverNameInvalid'), 'error');
        if (apps.some((a) => a.id !== app?.id && a.serverName === server)) return void toast(t('serverNameTaken'), 'error');
        if (missingFields(entry, values).length) return void toast(t('fieldsRequired'), 'error');
        const clean = {};
        for (const f of entry.fields ?? []) {
          const v = f.multi ? linesOf(values[f.key]).join('\n') : str(values[f.key]).trim();
          if (v !== '') clean[f.key] = v;
        }
        const body = { ...(app ? { id: app.id } : { template: entry.id }), name: str(name).trim() || pick(entry.name, 'en'), serverName: server, values: clean };
        void post(body, form.bots, app ? t('appSaved') : t('appAdded', { name: pick(entry.name, lang) })).then((ok) => ok && setForm(null));
      };
      const saveEdit = () => {
        const { draft, isNew, http } = editing;
        if (!SERVER_RE.test(draft.serverName.trim())) return void toast(t('serverNameInvalid'), 'error');
        if (apps.some((a) => a.id !== draft.id && a.serverName === draft.serverName.trim())) return void toast(t('serverNameTaken'), 'error');
        if (http ? !/^https?:\/\//.test(draft.url.trim()) : !draft.command.trim()) return void toast(http ? t('urlRequired') : t('commandRequired'), 'error');
        const app = appFromDraft(draft, http);
        const body = { ...(isNew ? { template: app.template } : { id: app.id }), name: app.name, serverName: app.serverName, config: app.config };
        void post(body, editing.bots, isNew ? t('appAdded', { name: app.name }) : t('appSaved')).then((ok) => ok && setEditing(null));
      };
      const dialogs = [
        form ? h(AppConfigModal, { key: 'app-form', t, lang, value: form, bots, onChange: setForm, onClose: () => setForm(null), onSave: saveForm, busy }) : null,
        editing
          ? h(
              Modal,
              { key: 'app-editor', title: editing.isNew ? t('addAppTitle') : t('editAppTitle'), closeLabel: t('close'), width: 600, onClose: () => setEditing(null) },
              h(AppEditor, { t, value: editing, bots, onChange: setEditing, onCancel: () => setEditing(null), onSave: saveEdit, busy }),
            )
          : null,
      ];
      return { add, edit, dialogs, busy };
    }

    /** Harness's own Computer Use as the Host reads it (`computer-use`); `force` reads it again. */
    const loadComputerUse = (force = false) => loadOnce('computerUse', 'computer-use', force);

    /** Turning Harness's Computer Use on, installing Axline and the Images plugin: each serves every bot. */
    function useInstalls({ t, toast }) {
      const [cuBusy, setCuBusy] = useState(false);
      const [installing, setInstalling] = useState(false);
      const installAxline = () => {
        setInstalling(true);
        void postJson('axline/install', {})
          .then((r) => {
            if (r?.ok) toast(t('ocuInstallDone', { version: r.version ?? '' }));
            else toast(r?.reason || t('ocuInstallFailed'), 'error');
            return loadCatalog(true);
          })
          .finally(() => setInstalling(false));
      };
      const [imagesInstalling, setImagesInstalling] = useState(false);
      const enableComputerUse = () => {
        setCuBusy(true);
        void postJson('computer-use/enable', {})
          .then((r) => {
            if (r?.ok) toast(t(r.application === 'restart-required' ? 'cuEnabledRestart' : 'cuEnabled'));
            else toast(r?.reason || t('actionFailed'), 'error');
            return loadComputerUse(true);
          })
          .finally(() => setCuBusy(false));
      };
      // macOS's privacy pane opens on the Mac that runs Harness, with Harness's guide: the person switches the helper on there.
      const askPermission = (permission) => {
        setCuBusy(true);
        void postJson('computer-use/permission', { permission, lang: langOf(t) })
          .then((r) => {
            if (r?.ok) toast(t('cuAsked'));
            else toast(r?.reason || t('actionFailed'), 'error');
            return loadComputerUse(true);
          })
          .finally(() => setCuBusy(false));
      };
      const installImages = () => {
        setImagesInstalling(true);
        void postJson('images/install', {})
          .then((r) => {
            if (r?.ok) toast(t(r.application === 'restart-required' ? 'imagesInstallRestart' : 'imagesInstallDone', { version: r.version ? ` ${r.version}` : '' }));
            else toast(r?.reason || t('ocuInstallFailed'), 'error');
            return loadCatalog(true);
          })
          .finally(() => setImagesInstalling(false));
      };
      return { cuBusy, enableComputerUse, askPermission, installing, installAxline, imagesInstalling, installImages };
    }

    /**
     * The app library: search, then a category, else Featured on top and every category below. `added`: the
     * kinds the team has (a card says so; another one of a kind can still be added, with its own key).
     * `images`: props of the Images card, whose Add is a bot's (its drawing ability), or null.
     */
    // This plugin belongs to the whole installation, not a bot's connection list.
    function OpenArtifactsRow({ t, lang, entry, plugin, rowRef }) {
      const [saving, setSaving] = useState(false);
      const [failed, setFailed] = useState(false);
      const toggle = async (on) => {
        if (saving) return;
        setSaving(true);
        setFailed(false);
        try {
          const result = await postJson('settings', { patch: { openArtifacts: on } });
          if (!result?.ok || result.settings?.openArtifacts !== on) return setFailed(true);
          tookSettings(result.settings);
          // A poll started before the change may still carry the old state.
          if (store.inflight) await store.inflight;
          await refreshState();
        } finally { setSaving(false); }
      };
      return h('div', { ref: rowRef, 'data-dsh-bots-open-artifacts': true },
        h(AppRow, {
          t, lang, app: entry, entry,
          extra: !plugin.supported || failed ? h('span', { role: 'status', style: { fontSize: SMALL, color: failed ? C.error : C.muted } },
            t(failed ? 'actionFailed' : 'oaUnavailable')) : null,
          actions: h(Switch, { 'data-dsh-bots-oa-toggle': true, title: t('oaSwitch'), disabled: saving || !plugin.supported,
            on: plugin.enabled && plugin.supported, onChange: toggle }),
        }));
    }

    function AppGallery({ t, lang, catalog, added, busy, onAdd, installs, images: imagesProps, head, builtIn, onManage }) {
      const s = useStore();
      const templates = Array.isArray(catalog?.templates) ? catalog.templates : [];
      const entries = builtIn && templates.length ? [...templates, builtIn] : templates;
      // Harness's own Computer Use: its state is the Host's, read whenever the library shows.
      useEffect(() => {
        void loadComputerUse(true);
      }, []);
      const cu = s.computerUse && typeof s.computerUse === 'object' && s.computerUse.supported === true ? s.computerUse : null;
      const categories = Array.isArray(catalog?.categories) ? catalog.categories : [];
      const [q, setQ] = useState('');
      const [cat, setCat] = useState('all');
      const images = catalog?.images && typeof catalog.images === 'object' && str(catalog.images.tool) ? catalog.images : null;
      const needle = q.trim().toLowerCase();
      const catLabel = (id) => pick(categories.find((c) => c.id === id), lang) || id;
      const matches = (e) => !needle || [e.id, e.serverName, pick(e.name, 'en'), pick(e.name, 'zh'), pick(e.description, 'en'), pick(e.description, 'zh'), catLabel(e.category)].some((s) => str(s).toLowerCase().includes(needle));
      const card = (e) => h(AppCard, { key: e.id, t, lang, entry: e, added: e === builtIn || (added.has(e.id) && !e.custom), busy, onAdd: () => onAdd(e), onManage: e === builtIn ? onManage : null, region: e.region === 'cn' ? t('regionCn') : '' });
      const grid = (list) => h('div', { 'data-dsh-bots-gallery-grid': true, style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(232px, 1fr))', gap: 10 } }, list.map(card));
      const subhead = (text, n) => h('div', { style: { display: 'flex', alignItems: 'baseline', gap: 6, fontSize: SMALL, fontWeight: 700, color: C.primary, margin: '6px 0 0' } }, text, n !== undefined ? h('span', { style: { fontSize: TINY, fontWeight: 500, color: C.faint } }, n) : null);
      // Axline, an app teams add (its id is from before its rename), featured right after Harness's own Computer Use.
      const axEntry = entries.find((e) => e.id === 'open-computer-use');
      const rest = (list) => list.filter((e) => e !== axEntry);
      const axCard = axEntry ? h(AxlineCard, { t, lang, entry: axEntry, ocu: catalog?.axline, added: added.has(axEntry.id), busy, installing: installs.installing, onAdd: () => onAdd(axEntry), onInstall: installs.installAxline, onRecheck: () => void loadCatalog(true) }) : null;
      const cuCard = cu ? h(ComputerUseCard, { t, lang, cu, busy: installs.cuBusy, onEnable: installs.enableComputerUse, onAsk: installs.askPermission, onRecheck: () => void loadComputerUse(true) }) : null;
      const imagesCard = images ? h(ImagesCard, { t, lang, images, busy, installing: installs.imagesInstalling, onInstall: installs.installImages, onRecheck: () => void loadCatalog(true), ...(imagesProps ?? {}) }) : null;
      const column = (...children) => h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } }, ...children);
      let gallery;
      if (entries.length === 0) gallery = h('div', { style: { fontSize: SMALL, color: C.faint } }, catalog ? t('noTemplates') : t('loading'));
      else if (needle) {
        const found = rest(entries.filter(matches));
        const plugins = [cu && matches({ ...cu, serverName: `${cu.package} ${cu.helper}` }) ? cuCard : null, axEntry && matches({ ...axEntry, serverName: `${axEntry.serverName} ocu open computer use` }) ? axCard : null, images && matches({ ...images, serverName: images.package }) ? imagesCard : null].filter(Boolean);
        if (plugins.length) gallery = column(...plugins, found.length ? grid(found) : null);
        else gallery = found.length ? grid(found) : h('div', { style: { fontSize: SMALL, color: C.faint, padding: '16px 0' } }, t('noAppMatch', { q: q.trim() }));
      } else if (cat === 'featured') gallery = column(cuCard, axCard, imagesCard, grid(rest(entries.filter((e) => e.featured))));
      else if (cat !== 'all') gallery = column(cu && cat === cu.category ? cuCard : null, axEntry && cat === axEntry.category ? axCard : null, images && cat === images.category ? imagesCard : null, grid(rest(entries.filter((e) => e.category === cat))));
      else
        gallery = column(
          subhead(t('featured')),
          cuCard,
          axCard,
          imagesCard,
          grid(rest(entries.filter((e) => e.featured))),
          categories
            .filter((c) => entries.some((e) => e.category === c.id))
            .map((c) => {
              const list = rest(entries.filter((e) => e.category === c.id));
              return list.length ? h('div', { key: c.id, style: { display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 } }, subhead(pick(c, lang), list.length), grid(list)) : null;
            }),
        );
      const chips = [{ id: 'all', label: t('allApps') }, { id: 'featured', label: t('featured') }, ...categories.filter((c) => entries.some((e) => e.category === c.id)).map((c) => ({ id: c.id, label: pick(c, lang) }))];
      return column(
        head ?? null,
        column(
          h(
            'div',
            { style: { position: 'relative', maxWidth: 360 } },
            h('span', { style: { position: 'absolute', left: 10, top: 9, color: C.faint, pointerEvents: 'none' } }, Icon.search(13)),
            h(Input, { value: q, placeholder: t('searchApps'), onChange: (e) => setQ(e.target.value), 'data-dsh-bots-app-search': true, style: { paddingLeft: 30, height: 32 } }),
          ),
          h(
            'div',
            { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
            chips.map((c) => h('button', { key: c.id, type: 'button', className: 'dshb-chip', 'data-active': !needle && cat === c.id, 'data-dsh-bots-cat': c.id, onClick: () => (setCat(c.id), setQ('')) }, c.label)),
          ),
        ),
        gallery,
      );
    }

    /** The team's apps (Bots 0.23): each added once, with its keys, and connected to the bots that use it. */
    function AppsView({ t, toast, catalog, bots, focusApp, onFocused }) {
      const lang = langOf(t);
      const s = useStore();
      const apps = Array.isArray(s.state?.apps) ? s.state.apps : [];
      const entries = Array.isArray(catalog?.templates) ? catalog.templates : [];
      const [confirm, setConfirm] = useState(null);
      const [importing, setImporting] = useState(false);
      const external = useLoaded('external', 'apps/external');
      const extItems = Array.isArray(external?.items) ? external.items : [];
      const installs = useInstalls({ t, toast });
      const dialogs = useAppDialogs({ t, toast, lang, entries, apps, bots });
      const entryOf = (app) => entries.find((e) => e.id === app.template) ?? null;
      // The install states are the Host's: read again whenever this view shows.
      useEffect(() => {
        void loadCatalog(true);
      }, []);
      // Another view asked for one app: its form opens (a key to fill in after hiring a team).
      useEffect(() => {
        if (!focusApp || entries.length === 0) return;
        const app = apps.find((a) => a.id === focusApp);
        if (app) dialogs.edit(app);
        onFocused?.();
      }, [focusApp, entries.length]);
      const remove = (app) =>
        postJson('apps/delete', { id: app.id }).then((r) => {
          if (r?.ok) {
            toast(t('appRemoved'));
            void refreshState();
          } else toast(r?.reason || t('actionFailed'), 'error');
        });
      const plugin = s.state?.openArtifacts;
      const rowRef = useRef(null);
      const builtIn = plugin ? { id: 'open-artifacts', name: 'Open Artifacts', category: 'work', icon: 'OA',
        color: '#0d9488', runtime: 'plugin', description: t('oaDescription') } : null;
      const rows = apps.map((app, i) =>
        rowWrap(
          app.id,
          i,
          h(AppRow, {
            t,
            lang,
            app,
            entry: entryOf(app),
            issue: str(app.issue),
            extra: h('div', { style: { marginTop: 3 } }, h(UsedBy, { t, ids: app.usedBy, bots })),
            actions: [
              h(Btn, { key: 'c', size: 'sm', kind: app.issue ? 'primary' : 'default', icon: Icon.edit(12), onClick: () => dialogs.edit(app), 'data-dsh-bots-configure': app.id }, t('configure')),
              h(Btn, { key: 'r', size: 'sm', kind: 'ghost', icon: Icon.trash(12), title: t('remove'), className: 'dshb-btn dshb-btn-sm dshb-btn-icon dshb-btn-ghost dshb-btn-danger', onClick: () => setConfirm(app), 'data-dsh-bots-remove-app': app.id }),
            ],
          }),
        ),
      );
      if (builtIn) rows.push(rowWrap(builtIn.id, rows.length, h(OpenArtifactsRow, { t, lang, entry: builtIn, plugin, rowRef })));
      const list = rows.length ? RowBox(rows)
        : h('div', { className: 'dshb-card', style: { borderStyle: 'dashed', background: 'transparent', fontSize: SMALL, color: C.faint, textAlign: 'center', padding: '16px 14px' } }, t('noTeamApps'));
      const users = (confirm?.usedBy ?? []).length;
      return h(
        'div',
        { 'data-dsh-bots-apps-view': true, style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } },
        h(
          'header',
          { style: { padding: '18px 24px 14px', borderBottom: `1px solid ${C.border1}`, display: 'flex', flexDirection: 'column', gap: 2 } },
          h('span', { style: { fontWeight: 700, fontSize: 19 } }, t('navApps')),
          h('span', { style: { fontSize: SMALL, color: C.muted } }, t('appsSub')),
        ),
        h(
          'div',
          { className: 'dshb-scroll', style: { flex: 1, padding: '20px 24px 28px' } },
          h(
            'div',
            { style: { maxWidth: 940, display: 'flex', flexDirection: 'column', gap: 24 } },
            catalog && catalog.mcp === false ? h('div', { style: { fontSize: SMALL, color: C.warn } }, t('mcpMissing')) : null,
            h(Section, { title: t('teamApps', { n: rows.length }) }, list),
            h(
              Section,
              { title: t('appGallery'), hint: t('appGalleryHint', { n: entries.length + (builtIn ? 1 : 0) }) },
              h(AppGallery, {
                t,
                lang,
                catalog,
                builtIn,
                onManage: () => {
                  rowRef.current?.scrollIntoView({ block: 'center' });
                  rowRef.current?.querySelector('[role=switch]')?.focus({ preventScroll: true });
                },
                added: new Set(apps.map((a) => a.template)),
                busy: dialogs.busy,
                onAdd: (e) => dialogs.add(e, []),
                installs,
                head: extItems.length ? h(ExternalCard, { t, items: extItems, onOpen: () => setImporting(true) }) : null,
              }),
            ),
          ),
        ),
        importing ? h(ExternalModal, { t, apps, items: extItems, toast, onClose: () => setImporting(false) }) : null,
        dialogs.dialogs,
        confirm
          ? h(Confirm, {
              t,
              title: t('removeAppTitle', { name: appLabel(confirm, entryOf(confirm), lang) }),
              body: users ? t('removeTeamAppBody', { n: users }) : t('removeUnusedAppBody'),
              confirmLabel: t('remove'),
              onClose: () => setConfirm(null),
              onConfirm: () => remove(confirm),
            })
          : null,
      );
    }

    /** Pick apps of the team to connect a bot to; a chat app another bot has is shown, not offered. */
    function ConnectPicker({ t, lang, bot, bots, apps, entries, max, onClose, onConnect, onAddNew }) {
      const [sel, setSel] = useState([]);
      const [busy, setBusy] = useState(false);
      const have = new Set((bot.apps ?? []).map((a) => a.id));
      const list = apps.filter((a) => !have.has(a.id));
      const room = Math.max(0, max - have.size);
      const go = () => {
        setBusy(true);
        Promise.resolve(onConnect(sel)).finally(() => {
          setBusy(false);
          onClose();
        });
      };
      return h(
        Modal,
        {
          title: t('connectPickTitle', { name: bot.name || `@${bot.handle}` }),
          closeLabel: t('close'),
          width: 620,
          onClose,
          footer: [
            h(Btn, { key: 'n', kind: 'ghost', icon: Icon.plus(12), onClick: onAddNew, 'data-dsh-bots-add-new-app': true }, t('addNewApp')),
            h('span', { key: 's', style: { flex: 1 } }),
            h(Btn, { key: 'c', onClick: onClose }, t('cancel')),
            h(Btn, { key: 'i', kind: 'primary', disabled: sel.length === 0 || busy, onClick: go, 'data-dsh-bots-connect-go': true }, t('connectN', { n: sel.length })),
          ],
        },
        list.length === 0
          ? h('div', { style: { fontSize: SMALL, color: C.faint, padding: '8px 0' } }, t('noAppsToConnect'))
          : h(
              'div',
              { 'data-dsh-bots-connect-list': list.length, style: { display: 'flex', flexDirection: 'column', border: `1px solid ${C.border1}`, borderRadius: 12, overflow: 'hidden' } },
              list.map((app, i) => {
                const entry = entries.find((e) => e.id === app.template) ?? null;
                const ownerId = isChannelEntry(entry) ? (app.usedBy ?? []).find((id) => id !== bot.id) : null;
                const owner = ownerId ? bots.find((b) => b.id === ownerId) : null;
                const checked = sel.includes(app.id);
                const disabled = Boolean(ownerId) || (!checked && sel.length >= room);
                return h(
                  'label',
                  { key: app.id, 'data-dsh-bots-connect-item': app.id, style: { display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderTop: i ? `1px solid ${C.border1}` : 'none', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.55 : 1, background: checked ? tint(C.label, 7) : 'transparent' } },
                  h('input', { type: 'checkbox', checked, disabled, onChange: () => setSel((x) => (x.includes(app.id) ? x.filter((k) => k !== app.id) : [...x, app.id])), style: { accentColor: 'var(--dsw-alias-brand-primary)' } }),
                  h(AppIcon, { entry: entry ?? { icon: '{ }', color: '#475569' }, size: 30 }),
                  h(
                    'span',
                    { style: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: 1 } },
                    h(
                      'span',
                      { style: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 } },
                      h('span', { style: { fontWeight: 650, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, appLabel(app, entry, lang)),
                      isChannelEntry(entry) ? h(Badge, { color: entry.color || C.label }, Icon.chat(10), t('chatChannel')) : null,
                      app.issue ? h(Badge, { color: '#d97706', title: str(app.issue) }, Icon.alert(11), t('needsSetup')) : null,
                    ),
                    owner ? h('span', { style: { fontSize: TINY, color: C.faint } }, t('takenBy', { name: owner.name || `@${owner.handle}` })) : h(UsedBy, { t, ids: app.usedBy, bots }),
                  ),
                );
              }),
            ),
      );
    }

    /** A bot's connections (Bots 0.23): the team's apps it uses. A chat app's pairing is this bot's, so it lives here. */
    function ConnectionsTab({ t, bot, toast, catalog, bots, onOpenApps }) {
      const lang = langOf(t);
      const s = useStore();
      const teamApps = Array.isArray(s.state?.apps) ? s.state.apps : [];
      const mine = Array.isArray(bot.apps) ? bot.apps : [];
      const issues = bot.appIssues && typeof bot.appIssues === 'object' ? bot.appIssues : {};
      const entries = Array.isArray(catalog?.templates) ? catalog.templates : [];
      const max = Number(s.state?.limits?.connections) || 20;
      const [picking, setPicking] = useState(false);
      const [adding, setAdding] = useState(false);
      const [confirm, setConfirm] = useState(null);
      const [busy, setBusy] = useState(false);
      const installs = useInstalls({ t, toast });
      const dialogs = useAppDialogs({ t, toast, lang, entries, apps: teamApps, bots });
      const entryOf = (app) => entries.find((e) => e.id === app.template) ?? null;
      const teamApp = (app) => teamApps.find((a) => a.id === app.id) ?? app;
      // The install state is the Host's: re-read it whenever this tab shows.
      useEffect(() => {
        void loadCatalog(true);
      }, [bot.id]);
      // The Images plugin: for this bot it is an ability, not an app: on unless its tool is denied (a router dispatcher allows it back).
      const images = catalog?.images && typeof catalog.images === 'object' && str(catalog.images.tool) ? catalog.images : null;
      const imagesAbility = images ? { id: str(images.ability) || 'images', tools: [images.tool], available: [images.tool] } : null;
      const imagesRouterDeny = new Set((bot.role === 'primary' || bot.id === store.state?.primaryId) && routerActiveOf() ? routerDenyOf(catalog) : []);
      const botDeny = Array.isArray(bot.tools?.deny) ? bot.tools.deny.map(String) : [];
      const botRouterAllow = Array.isArray(bot.tools?.routerAllow) ? bot.tools.routerAllow.map(String) : [];
      const imagesOn = Boolean(images) && !botDeny.includes(images.tool) && (!imagesRouterDeny.has(images.tool) || botRouterAllow.includes(images.tool));
      const addImages = () => {
        const draft = { deny: botDeny, routerAllow: botRouterAllow };
        const tools = imagesRouterDeny.has(images.tool) ? toggleRouterAbility(draft, imagesAbility, true, imagesRouterDeny) : { deny: toggleAbility(botDeny, imagesAbility, true), routerAllow: botRouterAllow };
        setBusy(true);
        void saveField(t, toast, bot, { tools }, t('appAdded', { name: pick(images.name, lang) })).finally(() => setBusy(false));
      };
      const disconnect = (app) => {
        setBusy(true);
        return postJson('apps/connect', { botId: bot.id, appId: app.id, on: false })
          .then((r) => {
            if (r?.ok) {
              toast(t('disconnected', { name: appLabel(app, entryOf(app), lang) }));
              void refreshState();
            } else toast(r?.reason || t('actionFailed'), 'error');
          })
          .finally(() => setBusy(false));
      };
      const connect = async (ids) => {
        let done = 0;
        let failed = '';
        for (const id of ids) {
          const r = await postJson('apps/connect', { botId: bot.id, appId: id });
          if (r?.ok) done += 1;
          else failed = r?.reason || t('actionFailed');
        }
        if (done) toast(t('connectedN', { n: done }));
        if (failed) toast(failed, 'error');
        void refreshState();
      };
      const list =
        mine.length === 0
          ? h(
              'div',
              { className: 'dshb-card', 'data-dsh-bots-no-connections': true, style: { borderStyle: 'dashed', background: 'transparent', fontSize: SMALL, color: C.faint, textAlign: 'center', padding: '16px 14px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 } },
              t('noConnections'),
              h(Btn, { size: 'sm', kind: 'primary', icon: Icon.plus(12), onClick: () => setPicking(true), 'data-dsh-bots-connect-app': true }, t('connectApp')),
            )
          : RowBox(
              mine.map((app, i) => {
                const entry = entryOf(app);
                const channel = isChannelEntry(entry);
                return rowWrap(
                  app.id,
                  i,
                  h(AppRow, {
                    t,
                    lang,
                    app,
                    entry,
                    issue: str(issues[app.id]),
                    actions: [
                      h(Btn, { key: 'c', size: 'sm', kind: issues[app.id] ? 'primary' : 'default', icon: Icon.edit(12), onClick: () => dialogs.edit(teamApp(app)), 'data-dsh-bots-configure': app.id }, issues[app.id] ? t('fillKey') : t('configure')),
                      h(Btn, { key: 'd', size: 'sm', kind: 'ghost', disabled: busy, onClick: () => (channel ? setConfirm(app) : void disconnect(app)), 'data-dsh-bots-disconnect': app.id }, t('disconnectApp')),
                    ],
                  }),
                  channel ? h(ChannelPanel, { t, bot, app, entry, view: bot.channels?.[app.id], toast }) : null,
                );
              }),
            );
      return h(
        'div',
        { className: 'dshb-scroll', 'data-dsh-bots-connections': mine.length, style: { flex: 1, padding: '20px 24px 28px' } },
        h(
          'div',
          { style: { maxWidth: 940, display: 'flex', flexDirection: 'column', gap: 24 } },
          h(
            'div',
            { 'data-dsh-bots-apps-note': true, style: { display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', borderRadius: 10, background: tint(C.label, 9), color: C.muted, fontSize: SMALL } },
            Icon.sparkle(14),
            h('span', { style: { flex: 1 } }, t('connectionsNote')),
            onOpenApps ? h('button', { type: 'button', className: 'dshb-link', style: { fontSize: SMALL }, onClick: () => onOpenApps(), 'data-dsh-bots-open-apps': true }, t('manageApps')) : null,
          ),
          catalog && catalog.mcp === false ? h('div', { style: { fontSize: SMALL, color: C.warn } }, t('mcpMissing')) : null,
          h(
            Section,
            {
              title: t('connectionsTitle', { n: mine.length, max }),
              right: mine.length ? h(Btn, { size: 'sm', kind: 'primary', icon: Icon.plus(12), onClick: () => setPicking(true), 'data-dsh-bots-connect-app': true }, t('connectApp')) : null,
            },
            list,
          ),
        ),
        picking
          ? h(ConnectPicker, {
              t,
              lang,
              bot,
              bots,
              apps: teamApps,
              entries,
              max,
              onClose: () => setPicking(false),
              onConnect: connect,
              onAddNew: () => {
                setPicking(false);
                setAdding(true);
              },
            })
          : null,
        adding
          ? h(
              Modal,
              { title: t('addAppToBotTitle', { name: bot.name || `@${bot.handle}` }), closeLabel: t('close'), width: 900, onClose: () => setAdding(false) },
              h(AppGallery, {
                t,
                lang,
                catalog,
                added: new Set(teamApps.map((a) => a.template)),
                busy: dialogs.busy || busy,
                onAdd: (e) => {
                  setAdding(false);
                  dialogs.add(e, [bot.id]);
                },
                installs,
                images: { on: imagesOn, onAdd: addImages },
              }),
            )
          : null,
        dialogs.dialogs,
        confirm
          ? h(Confirm, {
              t,
              title: t('disconnectTitle', { name: appLabel(confirm, entryOf(confirm), lang) }),
              body: t('disconnectChannelBody'),
              confirmLabel: t('disconnectApp'),
              onClose: () => setConfirm(null),
              onConfirm: () => disconnect(confirm),
            })
          : null,
      );
    }

    /** Where an external server runs: its command line or URL. */
    const extTarget = (x) => (x.template === 'mcp-http' ? str(x.config?.url) : [x.config?.command, ...(x.config?.args ?? [])].filter(Boolean).join(' '));
    const extKey = (x) => `${x.from}/${x.name}`;
    const extTaken = (x, apps) => apps.some((a) => a.serverName === x.serverName || a.name === x.name);

    function ExternalCard({ t, items, onOpen }) {
      const froms = [...new Set(items.map((x) => str(x.from).split(' · ')[0]))];
      return h(
        'div',
        { className: 'dshb-card', 'data-dsh-bots-external': items.length, style: { display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: `linear-gradient(135deg, ${tint('#0f766e', 10)}, ${C.layer1} 65%)`, borderColor: tint('#0f766e', 30) } },
        h('span', { style: { width: 38, height: 38, borderRadius: 10, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: tint('#0f766e', 15), color: '#0f766e', flex: 'none' } }, Icon.download(18)),
        h(
          'div',
          { style: { flex: 1, minWidth: 0 } },
          h('div', { style: { fontWeight: 700 } }, t('importOtherAgents')),
          h('div', { style: { fontSize: SMALL, color: C.muted, marginTop: 2 } }, t('foundExternal', { n: items.length, from: froms.slice(0, 3).join(t('listSep')) + (froms.length > 3 ? '…' : '') })),
        ),
        h(Btn, { kind: 'primary', size: 'sm', onClick: onOpen, 'data-dsh-bots-external-open': true }, t('chooseImport')),
      );
    }

    /** MCP servers of other agents, imported as apps of the team (Bots 0.23), connected to `botId` when given. */
    function ExternalModal({ t, apps: teamApps, botId, items, onClose, toast }) {
      const apps = Array.isArray(teamApps) ? teamApps : [];
      const [sel, setSel] = useState([]);
      const [busy, setBusy] = useState(false);
      const groups = [];
      for (const x of items) {
        let g = groups.find((y) => y.from === x.from);
        if (!g) groups.push((g = { from: x.from, items: [] }));
        g.items.push(x);
      }
      const go = () => {
        setBusy(true);
        postJson('apps/import', { ...(botId ? { botId } : {}), names: sel })
          .then((r) => {
            if (r?.ok) {
              toast(t('importedApps', { n: (r.added ?? sel).length }));
              void refreshState();
              onClose();
            } else toast(r?.reason || t('importFailed'), 'error');
          })
          .finally(() => setBusy(false));
      };
      return h(
        Modal,
        {
          title: t('importOtherAgents'),
          closeLabel: t('close'),
          width: 680,
          onClose,
          footer: [
            h('span', { key: 'n', style: { flex: 1, alignSelf: 'center', fontSize: TINY, color: C.faint } }, t('externalNote')),
            h(Btn, { key: 'c', onClick: onClose }, t('cancel')),
            h(Btn, { key: 'i', kind: 'primary', disabled: sel.length === 0 || busy, onClick: go, 'data-dsh-bots-external-import': true }, t('importN', { n: sel.length })),
          ],
        },
        groups.map((g) =>
          h(
            'div',
            { key: g.from, 'data-dsh-bots-external-group': g.from, style: { display: 'flex', flexDirection: 'column', gap: 6 } },
            h('div', { style: { fontSize: SMALL, fontWeight: 700, color: C.muted } }, g.from),
            h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', border: `1px solid ${C.border1}`, borderRadius: 12, overflow: 'hidden', borderTop: 'none' } },
              g.items.map((x) => {
                const key = extKey(x);
                const taken = extTaken(x, apps);
                const env = Object.entries(x.config?.env ?? x.config?.headers ?? {});
                return h(PickRow, {
                  key,
                  'data-dsh-bots-external-item': key,
                  checked: sel.includes(key),
                  disabled: taken,
                  onToggle: () => setSel((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key])),
                  title: x.name,
                  badge: h(Badge, { color: x.template === 'mcp-http' ? '#7c3aed' : '#0f766e' }, x.template === 'mcp-http' ? 'http' : 'stdio'),
                  meta: taken ? t('alreadyImported') : '',
                  description: extTarget(x),
                  note: env.length ? h('span', { className: 'dshb-mono' }, env.map(([k, v]) => `${k}=${v}`).join('  ')) : null,
                });
              }),
            ),
          ),
        ),
      );
    }

    function AppCard({ t, lang, entry, added, busy, onAdd, onManage, region }) {
      return h(
        'div',
        { className: 'dshb-appcard', 'data-dsh-bots-template': entry.id },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 } },
          h(AppIcon, { entry, size: 36 }),
          h(
            'div',
            { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 } },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 } },
              h('span', { style: { fontWeight: 650, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: pick(entry.name, lang) }, pick(entry.name, lang)),
              region ? h(Badge, { color: '#e11d48' }, region) : null,
              added ? h(Badge, { color: C.ok, 'data-dsh-bots-template-added': entry.id }, Icon.check(10), t('added')) : null,
            ),
            h('span', { className: 'dshb-mono', style: { fontSize: 11, color: C.faint } }, runtimeLabel(t, entry)),
          ),
        ),
        h('div', { className: 'dshb-clamp2', style: { fontSize: SMALL, color: C.muted, lineHeight: 1.5, minHeight: 37 }, title: pick(entry.description, lang) }, pick(entry.description, lang)),
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 10, marginTop: 'auto' } },
          entry.keyUrl ? h(ExtLink, { href: entry.keyUrl }, isChannelEntry(entry) ? t('createChatBot') : t('getKey')) : entry.homepage ? h(ExtLink, { href: entry.homepage, style: { color: C.faint } }, t('docs')) : null,
          h('span', { style: { flex: 1 } }),
          // The team has one already: another one of a kind has keys of its own (a second GitHub account).
          onManage
            ? h(Btn, { size: 'sm', onClick: onManage, 'data-dsh-bots-manage-app': entry.id }, t('configure'))
            : h(Btn, { size: 'sm', kind: added ? 'ghost' : 'default', icon: Icon.plus(12), disabled: busy, onClick: onAdd, 'data-dsh-bots-add-app': entry.id }, added ? t('addAnother') : t('add')),
        ),
      );
    }

    /**
     * Computer Use of Harness itself, featured first: whether this Harness has it switched on, whether macOS lets
     * its helper app see and operate the screen, and whether the bots' conversations are in the mode that has it.
     * It is no app to add: once ready, every conversation in that mode has it.
     */
    function ComputerUseCard({ t, lang, cu, busy, onEnable, onAsk, onRecheck }) {
      const perms = cu.permissions && typeof cu.permissions === 'object' ? cu.permissions : null;
      const PERMISSIONS = ['accessibility', 'screenRecording'];
      const missing = PERMISSIONS.filter((k) => perms?.[k] !== true);
      // Without Harness's plugin manager nothing says whether this Harness has it: the card points at the Plugins page.
      const state = !cu.offered && cu.canEnable ? 'missing' : !cu.enabled ? 'off' : !cu.loaded ? 'restart' : missing.length ? 'permissions' : str(cu.mode) && cu.mode !== cu.preset ? 'mode' : 'ready';
      const badge = { ready: [C.ok, 'cuReadyBadge'], missing: [C.warn, 'cuMissing'], off: [C.warn, 'cuOff'], restart: [C.warn, 'imagesRestart'], permissions: [C.warn, 'cuNeedsPermission'], mode: [C.warn, 'cuNeedsMode'] }[state];
      const helper = str(cu.helper);
      const spinner = h('span', { className: 'dshb-spinner', style: { borderColor: 'rgba(255,255,255,.35)', borderTopColor: '#fff' } });
      const recheck = h(Btn, { size: 'sm', kind: 'ghost', disabled: busy, onClick: onRecheck, 'data-dsh-bots-cu-recheck': true }, t('ocuRecheck'));
      const box = (title, actions, ...lines) =>
        h(
          'div',
          { style: { fontSize: SMALL, color: C.muted, padding: '9px 11px', borderRadius: 9, background: C.base, border: `1px solid ${C.border1}`, display: 'flex', flexDirection: 'column', gap: 4 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } }, h('div', { style: { fontWeight: 600, color: C.primary, flex: 1 } }, title), actions),
          lines.map((line, i) => h('div', { key: i }, line)),
        );
      // One line per permission of macOS: allowed, or the button that opens its pane on the Mac running Harness.
      const permissionRow = (k) =>
        h(
          'div',
          { key: k, 'data-dsh-bots-cu-permission': k, style: { display: 'flex', alignItems: 'center', gap: 8 } },
          h('span', { style: { fontWeight: 600, color: C.primary } }, t(k === 'accessibility' ? 'cuAccessibility' : 'cuScreenRecording')),
          h('span', { style: { flex: 1 } }, t(k === 'accessibility' ? 'cuAccessibilityUse' : 'cuScreenRecordingUse')),
          perms?.[k] === true
            ? h(Badge, { color: C.ok }, Icon.check(10), t('cuAllowed'))
            : [
                h(Badge, { key: 'b', color: C.warn }, t(perms ? 'cuNotAllowed' : 'cuUnknown')),
                h(Btn, { key: 'a', size: 'sm', kind: 'primary', disabled: busy, onClick: () => onAsk(k), 'data-dsh-bots-cu-ask': k }, t('cuAsk')),
              ],
        );
      return h(
        'div',
        { className: 'dshb-card', 'data-dsh-bots-template': cu.id, 'data-dsh-bots-cu': state, style: { display: 'flex', flexDirection: 'column', gap: 10, background: `linear-gradient(135deg, ${tint(C.label, 12)}, ${C.layer1} 60%)`, borderColor: tint(C.label, 35), padding: '14px 16px' } },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 12 } },
          h(AppIcon, { entry: cu, size: 46 }),
          h(
            'div',
            { style: { flex: 1, minWidth: 0 } },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
              h('span', { style: { fontWeight: 700, fontSize: 14.5 } }, pick(cu.name, lang)),
              h(Badge, { color: C.label }, Icon.star(10), t('featured')),
              h(Badge, { color: badge[0], title: cu.version ? `${str(cu.package)} ${cu.version}` : str(cu.package) }, t(badge[1])),
              h('span', { className: 'dshb-mono', style: { fontSize: 11, color: C.faint } }, runtimeLabel(t, cu)),
            ),
            h('div', { style: { fontSize: SMALL, color: C.muted, marginTop: 3, lineHeight: 1.5 } }, `${pick(cu.description, lang)} ${t('cuBlurb')}`),
          ),
        ),
        state === 'missing'
          ? box(t('cuMissingTitle'), recheck, t('cuMissingWhat'))
          : state === 'off'
            ? box(
                t('cuOffTitle'),
                cu.canEnable
                  ? [h('span', { key: 'r' }, recheck), h(Btn, { key: 'e', size: 'sm', kind: 'primary', icon: busy ? spinner : Icon.check(12), disabled: busy, onClick: onEnable, 'data-dsh-bots-cu-enable': true }, t('imagesTurnOn'))]
                  : recheck,
                t(cu.canEnable ? 'cuOffWhat' : 'cuOffNoManager'),
                t('cuOffThen', { helper }),
              )
            : state === 'restart'
              ? box(t('cuRestartTitle'), recheck, t('cuOffThen', { helper }))
              : state === 'permissions'
                ? box(t('cuPermissionsTitle', { helper }), recheck, ...PERMISSIONS.map(permissionRow), t(perms ? 'cuPermissionsWhat' : 'cuPermissionsUnknown', { helper }))
                : state === 'mode'
                  ? box(t('cuModeTitle', { mode: str(cu.mode) }), recheck, t('cuModeWhat'), t('cuModeThen'))
                  : h('div', { style: { fontSize: SMALL, color: C.muted } }, t('cuReady', { helper })),
      );
    }

    /** Axline (formerly Open Computer Use), featured beside Computer Use: whether the program is on this Mac, and a one-click install. */
    function AxlineCard({ t, lang, entry, ocu, added, busy, installing, onAdd, onInstall, onRecheck }) {
      return h(
        'div',
        { className: 'dshb-card', 'data-dsh-bots-template': entry.id, 'data-dsh-bots-axline': true, style: { display: 'flex', flexDirection: 'column', gap: 10, background: `linear-gradient(135deg, ${tint(C.label, 12)}, ${C.layer1} 60%)`, borderColor: tint(C.label, 35), padding: '14px 16px' } },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 12 } },
          h(AppIcon, { entry, size: 46 }),
          h(
            'div',
            { style: { flex: 1, minWidth: 0 } },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
              h('span', { style: { fontWeight: 700, fontSize: 14.5 } }, pick(entry.name, lang)),
              h(Badge, { color: C.label }, Icon.star(10), t('featured')),
              ocu ? h(Badge, { color: ocu.installed ? C.ok : C.warn, title: ocu.path }, ocu.installed ? t('ocuInstalled') : t('ocuMissing')) : null,
              h('span', { className: 'dshb-mono', style: { fontSize: 11, color: C.faint } }, runtimeLabel(t, entry)),
            ),
            h('div', { style: { fontSize: SMALL, color: C.muted, marginTop: 3, lineHeight: 1.5 } }, `${pick(entry.description, lang)} ${t('ocuBlurb')}`),
          ),
          h(ExtLink, { href: entry.homepage }, t('docs')),
          h(
            Btn,
            { size: 'sm', kind: added ? 'ghost' : 'primary', icon: added ? Icon.check(12) : Icon.plus(12), disabled: added || busy, onClick: onAdd, 'data-dsh-bots-add-app': entry.id, style: added ? { color: C.ok, opacity: 1 } : undefined },
            added ? t('added') : t('add'),
          ),
        ),
        ocu && !ocu.installed
          ? h(
              'div',
              { style: { fontSize: SMALL, color: C.muted, padding: '9px 11px', borderRadius: 9, background: C.base, border: `1px solid ${C.border1}`, display: 'flex', flexDirection: 'column', gap: 4 } },
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: 10 } },
                h('div', { style: { fontWeight: 600, color: C.primary, flex: 1 } }, added ? t('ocuAddedNotInstalled') : t('ocuInstallTitle')),
                h(Btn, { size: 'sm', kind: 'ghost', disabled: installing, onClick: onRecheck, 'data-dsh-bots-axline-recheck': true }, t('ocuRecheck')),
                h(Btn, { size: 'sm', kind: 'primary', icon: installing ? h('span', { className: 'dshb-spinner', style: { borderColor: 'rgba(255,255,255,.35)', borderTopColor: '#fff' } }) : Icon.download(12), disabled: installing, onClick: onInstall, 'data-dsh-bots-axline-install': true }, installing ? t('ocuInstalling') : t('ocuInstallNow')),
              ),
              h('div', null, t('ocuInstallWhat'), ' ', h('code', { className: 'dshb-mono' }, ocu.path || '~/.local/share/axline/axline')),
              h('div', null, t('ocuStep3')),
            )
          : ocu && ocu.installed && added
            ? h('div', { style: { fontSize: SMALL, color: C.muted } }, t('ocuReady', { path: ocu.path }))
            : null,
      );
    }

    /**
     * The Images plugin, featured beside Computer Use and Axline: whether this Harness has it, and a one-click
     * install through Harness's plugin manager. One install serves every bot; **Add** turns drawing back on
     * for a bot that has it off.
     */
    function ImagesCard({ t, lang, images, on, busy, installing, onAdd, onInstall, onRecheck }) {
      const state = images.ready ? 'ready' : !images.installed ? 'missing' : !images.enabled ? 'off' : 'restart';
      const badge = { ready: [C.ok, 'ocuInstalled'], missing: [C.warn, 'ocuMissing'], off: [C.warn, 'imagesOff'], restart: [C.warn, 'imagesRestart'] }[state];
      const spinner = h('span', { className: 'dshb-spinner', style: { borderColor: 'rgba(255,255,255,.35)', borderTopColor: '#fff' } });
      const recheck = h(Btn, { size: 'sm', kind: 'ghost', disabled: installing, onClick: onRecheck, 'data-dsh-bots-images-recheck': true }, t('ocuRecheck'));
      const box = (title, actions, ...lines) =>
        h(
          'div',
          { style: { fontSize: SMALL, color: C.muted, padding: '9px 11px', borderRadius: 9, background: C.base, border: `1px solid ${C.border1}`, display: 'flex', flexDirection: 'column', gap: 4 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } }, h('div', { style: { fontWeight: 600, color: C.primary, flex: 1 } }, title), actions),
          lines.map((line, i) => h('div', { key: i }, line)),
        );
      const pkg = h('code', { className: 'dshb-mono' }, str(images.package));
      return h(
        'div',
        { className: 'dshb-card', 'data-dsh-bots-template': images.id, 'data-dsh-bots-images': state, style: { display: 'flex', flexDirection: 'column', gap: 10, background: `linear-gradient(135deg, ${tint(C.label, 12)}, ${C.layer1} 60%)`, borderColor: tint(C.label, 35), padding: '14px 16px' } },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 12 } },
          h(AppIcon, { entry: images, size: 46 }),
          h(
            'div',
            { style: { flex: 1, minWidth: 0 } },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
              h('span', { style: { fontWeight: 700, fontSize: 14.5 } }, pick(images.name, lang)),
              h(Badge, { color: C.label }, Icon.star(10), t('featured')),
              h(Badge, { color: badge[0], title: images.version ? `${str(images.package)} ${images.version}` : str(images.package) }, t(badge[1])),
              h('span', { className: 'dshb-mono', style: { fontSize: 11, color: C.faint } }, runtimeLabel(t, images)),
            ),
            h('div', { style: { fontSize: SMALL, color: C.muted, marginTop: 3, lineHeight: 1.5 } }, `${pick(images.description, lang)} ${t('imagesBlurb')}`),
          ),
          h(ExtLink, { href: images.homepage }, t('docs')),
          state === 'ready' && onAdd
            ? h(
                Btn,
                { size: 'sm', kind: on ? 'ghost' : 'primary', icon: on ? Icon.check(12) : Icon.plus(12), disabled: on || busy, onClick: onAdd, 'data-dsh-bots-add-app': images.id, style: on ? { color: C.ok, opacity: 1 } : undefined },
                on ? t('added') : t('add'),
              )
            : null,
        ),
        state === 'missing'
          ? images.canInstall
            ? box(
                t('imagesInstallTitle'),
                [
                  h('span', { key: 'r' }, recheck),
                  h(Btn, { key: 'i', size: 'sm', kind: 'primary', icon: installing ? spinner : Icon.download(12), disabled: installing, onClick: onInstall, 'data-dsh-bots-images-install': true }, installing ? t('ocuInstalling') : t('ocuInstallNow')),
                ],
                h('span', null, t('imagesInstallWhat'), ' ', pkg),
                t('imagesSetUp'),
              )
            : box(t('imagesInstallTitle'), recheck, h('span', null, t('imagesNoManager'), ' ', pkg))
          : state === 'off'
            ? box(
                t('imagesOffTitle'),
                images.canInstall ? h(Btn, { size: 'sm', kind: 'primary', icon: installing ? spinner : Icon.check(12), disabled: installing, onClick: onInstall, 'data-dsh-bots-images-install': true }, t('imagesTurnOn')) : recheck,
                t('imagesOffWhat'),
              )
            : state === 'restart'
              ? box(t('imagesRestartTitle'), recheck, t('imagesSetUp'))
              : h('div', { style: { fontSize: SMALL, color: C.muted } }, t(on || !onAdd ? 'imagesReady' : 'imagesReadyOff')),
      );
    }

    /** The settings form of a catalog app, built from its `fields`. */
    function AppConfigModal({ t, lang, value, bots, onChange, onClose, onSave, busy }) {
      const { entry, app } = value;
      const shared = (value.usedBy ?? []).length;
      const [shown, setShown] = useState({});
      const fields = Array.isArray(entry.fields) ? entry.fields : [];
      const setV = (key, v) => onChange({ ...value, values: { ...value.values, [key]: v } });
      const missing = missingFields(entry, value.values);
      const channel = isChannelEntry(entry);
      const sErr = value.serverName && !SERVER_RE.test(value.serverName) ? t('serverNameInvalid') : '';
      return h(
        Modal,
        {
          title: app ? t('configureTitle', { name: pick(entry.name, lang) }) : t('addNamedApp', { name: pick(entry.name, lang) }),
          closeLabel: t('close'),
          width: 560,
          onClose,
          footer: [
            h('span', { key: 'n', style: { flex: 1, fontSize: TINY, color: C.faint, alignSelf: 'center' } }, channel ? t('channelSaveNote') : t('appsNote')),
            h(Btn, { key: 'c', onClick: onClose }, t('cancel')),
            h(Btn, { key: 's', kind: 'primary', disabled: busy || missing.length > 0 || Boolean(sErr), onClick: onSave, 'data-dsh-bots-app-save': true }, busy ? t('saving') : app ? t('save') : t('add')),
          ],
        },
        h(
          'div',
          { 'data-dsh-bots-app-form': entry.id, style: { display: 'flex', gap: 12, alignItems: 'flex-start' } },
          h(AppIcon, { entry, size: 44 }),
          h(
            'div',
            { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 } },
            h('div', { style: { fontSize: SMALL, color: C.muted, lineHeight: 1.55 } }, pick(entry.description, lang)),
            h('div', { style: { display: 'flex', gap: 14, flexWrap: 'wrap' } }, h(ExtLink, { href: entry.homepage }, t('docs')), h(ExtLink, { href: entry.keyUrl }, channel ? t('createChatBot') : t('getKey'))),
          ),
        ),
        channel ? h('div', { 'data-dsh-bots-channel-how': entry.id, style: { fontSize: SMALL, color: C.muted, lineHeight: 1.6, padding: '9px 11px', borderRadius: 9, background: tint(entry.color || C.label, 8) } }, t(entry.channel === 'github' ? 'channelHowGithub' : 'channelHow', { app: pick(entry.name, lang) })) : null,
        app && shared > 1 ? h('div', { 'data-dsh-bots-app-shared': shared, style: { fontSize: SMALL, color: C.muted, padding: '8px 11px', borderRadius: 9, background: tint(C.label, 8) } }, t('sharedAppNote', { n: shared })) : null,
        fields.length === 0 ? h('div', { style: { fontSize: SMALL, color: C.faint } }, t('noSettings')) : null,
        fields.map((f) => {
          const v = str(value.values[f.key]);
          const label = h('span', null, pick(f.label, lang), f.required ? h('span', { style: { color: C.error, marginLeft: 3 } }, '*') : null);
          const common = { value: v, placeholder: str(f.placeholder), 'data-dsh-bots-app-field': f.key, 'data-kind': f.kind, onChange: (e) => setV(f.key, e.target.value), spellCheck: false, autoComplete: 'off' };
          let control;
          if (f.multi) control = h(TextArea, { ...common, mono: f.kind !== 'text', rows: Math.max(3, Math.min(8, v.split('\n').length + 1)) });
          else if (f.kind === 'secret')
            control = h(
              'div',
              { style: { position: 'relative' } },
              h(Input, { ...common, mono: true, type: shown[f.key] ? 'text' : 'password', style: { paddingRight: 36 } }),
              h(
                'button',
                {
                  type: 'button',
                  title: shown[f.key] ? t('hideSecret') : t('showSecret'),
                  'aria-label': shown[f.key] ? t('hideSecret') : t('showSecret'),
                  'data-dsh-bots-eye': f.key,
                  onClick: () => setShown((s) => ({ ...s, [f.key]: !s[f.key] })),
                  style: { position: 'absolute', right: 4, top: 4, width: 26, height: 24, border: 'none', borderRadius: 6, background: 'transparent', color: C.muted, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' },
                },
                shown[f.key] ? Icon.eyeOff(14) : Icon.eye(14),
              ),
            );
          else control = h(Input, { ...common, mono: f.kind === 'path' });
          return h(Field, { key: f.key, label, hint: pick(f.help, lang) || (f.kind === 'path' && !f.multi ? t('pathHint') : '') }, control);
        }),
        Array.isArray(value.bots) && Array.isArray(bots) ? h(BotChecklist, { t, bots, value: value.bots, single: channel, onChange: (next) => onChange({ ...value, bots: next }) }) : null,
        channel
          ? null
          : h(
          'details',
          { style: { fontSize: SMALL, color: C.muted } },
          h('summary', { style: { cursor: 'pointer', userSelect: 'none' } }, t('advanced')),
          h(
            'div',
            { style: { marginTop: 10, display: 'flex', flexDirection: 'column', gap: 12 } },
            h(Field, { label: t('appName'), hint: t('appNameHint') }, h(Input, { value: str(value.name), 'data-dsh-bots-app-name': true, onChange: (e) => onChange({ ...value, name: e.target.value }) })),
            h(Field, { label: t('serverName'), error: sErr, hint: t('serverNameHint', { name: value.serverName || 'name' }) }, h(Input, { mono: true, value: value.serverName, 'data-invalid': Boolean(sErr), onChange: (e) => onChange({ ...value, serverName: e.target.value }) })),
          ),
        ),
      );
    }

    /** The raw editor of a custom server: command/args/env or url/headers. */
    function AppEditor({ t, value, bots, onChange, onCancel, onSave, busy }) {
      const d = value.draft;
      const set = (p) => onChange({ ...value, draft: { ...d, ...p } });
      const sErr = d.serverName && !SERVER_RE.test(d.serverName) ? t('serverNameInvalid') : '';
      return h(
        'div',
        { 'data-dsh-bots-app-editor': true, style: { display: 'flex', flexDirection: 'column', gap: 12 } },
        h(
          'div',
          { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 } },
          h(Field, { label: t('appName') }, h(Input, { value: d.name, onChange: (e) => set({ name: e.target.value }) })),
          h(Field, { label: t('serverName'), error: sErr, hint: t('serverNameHint', { name: d.serverName || 'name' }) }, h(Input, { mono: true, value: d.serverName, 'data-invalid': Boolean(sErr), onChange: (e) => set({ serverName: e.target.value }) })),
        ),
        value.http
          ? [
              h(Field, { key: 'u', label: t('url') }, h(Input, { mono: true, value: d.url, placeholder: 'https://example.com/mcp', onChange: (e) => set({ url: e.target.value }) })),
              h(Field, { key: 'h', label: t('headers'), hint: t('headersHint') }, h(TextArea, { mono: true, rows: 3, value: d.headers, placeholder: 'Authorization: Bearer …', onChange: (e) => set({ headers: e.target.value }) })),
            ]
          : [
              h(Field, { key: 'c', label: t('command') }, h(Input, { mono: true, value: d.command, placeholder: 'npx', onChange: (e) => set({ command: e.target.value }) })),
              h(
                'div',
                { key: 'ae', style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 } },
                h(Field, { label: t('args'), hint: t('argsHint') }, h(TextArea, { mono: true, rows: 4, value: d.args, onChange: (e) => set({ args: e.target.value }) })),
                h(Field, { label: t('env'), hint: t('envHint') }, h(TextArea, { mono: true, rows: 4, value: d.env, placeholder: 'API_KEY=…', onChange: (e) => set({ env: e.target.value }) })),
              ),
            ],
        Array.isArray(value.bots) && Array.isArray(bots) ? h(BotChecklist, { t, bots, value: value.bots, onChange: (next) => onChange({ ...value, bots: next }) }) : null,
        !value.isNew && (value.usedBy ?? []).length > 1 ? h('div', { style: { fontSize: TINY, color: C.muted } }, t('sharedAppNote', { n: value.usedBy.length })) : null,
        h('div', { style: { fontSize: TINY, color: C.faint } }, t('appsNote')),
        h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8 } }, h(Btn, { onClick: onCancel }, t('cancel')), h(Btn, { kind: 'primary', disabled: busy, onClick: onSave }, busy ? t('saving') : value.isNew ? t('add') : t('save'))),
      );
    }

    // --- detail: header + tabs ------------------------------------------------------------

    const TABS = ['chat', 'tasks', 'profile', 'memory', 'skills', 'schedules', 'connections'];
    function BotDetail({ t, bot, bots, primaryId, env, toast, catalog, tab, setTab, onDeleted, onSettings, onOpenApps }) {
      const [menu, setMenu] = useState(false);
      const [confirm, setConfirm] = useState(false);
      const [opening, setOpening] = useState(false);
      const isPrimary = bot.id === primaryId || bot.role === 'primary';
      // Working on a task counts as working, as in the list.
      const live = liveBot(bot);
      const status = live.status === 'running' || live.activity || botTaskActivity(bot.id) ? 'running' : (live.status ?? 'offline');
      const open = () => {
        setOpening(true);
        Promise.resolve(env.openBot(bot)).finally(() => setOpening(false));
      };
      const makePrimary = () =>
        postJson('primary', { id: bot.id }).then((r) => {
          if (r?.ok) {
            toast(t('nowDispatcher', { name: bot.name }));
            void refreshState();
          } else toast(r?.reason || t('actionFailed'), 'error');
        });
      const remove = () =>
        postJson('delete', { id: bot.id }).then((r) => {
          if (r?.ok) {
            toast(t('deleted', { name: bot.name }));
            onDeleted();
            void refreshState();
          } else toast(r?.reason || t('actionFailed'), 'error');
        });
      const counts = { tasks: openTaskCount(bot), skills: (bot.skills ?? []).length, connections: (bot.apps ?? []).length, memory: Number(bot.memoryNotes) || 0 };
      let body;
      if (tab === 'tasks') body = h(BotTasksTab, { key: bot.id, t, bot });
      else if (tab === 'profile') body = h(ProfileTab, { key: bot.id, t, bot, toast, catalog });
      else if (tab === 'skills') body = h(SkillsTab, { key: bot.id, t, bot, toast, catalog, setTab, env });
      else if (tab === 'schedules') body = h(SchedulesTab, { key: bot.id, t, bot, toast, catalog });
      else if (tab === 'connections' || tab === 'apps') body = h(ConnectionsTab, { key: bot.id, t, bot, toast, catalog, bots: bots ?? [bot], onOpenApps });
      else if (tab === 'memory') body = h(MemoryTab, { key: bot.id, t, bot, env, toast, onSettings });
      const renderHeader = (chatActions) => h(
          'header',
          { className: 'dshb-detail-header', style: { borderBottom: `1px solid ${C.border1}` } },
          h(
            'div',
            { className: 'dshb-detail-heading' },
            h(Avatar, { avatar: bot.avatar, name: bot.name || bot.handle, size: 56, status, ring: isPrimary, pending: liveBot(bot).avatarPending, title: liveBot(bot).avatarPending ? t('avatarDrawing') : t(`status_${status}`) }),
            h(
              'div',
              { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 } },
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 } },
                h('span', { style: { fontWeight: 700, fontSize: 19, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, bot.name || bot.handle),
                isPrimary ? h(Badge, { color: '#d99a00', title: t('dispatcherHint') }, Icon.crown(11), t('dispatcher')) : null,
              ),
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: SMALL, color: C.muted, minWidth: 0 } },
                h('span', { className: 'dshb-mono', style: { fontSize: 12 } }, `@${bot.handle}`),
                h('span', { style: { color: C.faint } }, '·'),
                h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap', flex: 'none' } }, h(StatusDot, { status, size: 7 }), t(`status_${status}`)),
                Number(bot.usageToday) > 0 ? h('span', { style: { color: C.faint } }, '·') : null,
                Number(bot.usageToday) > 0 ? h('span', { 'data-dsh-bots-today': bot.id, style: { whiteSpace: 'nowrap', flex: 'none' } }, t('usageHint', { tokens: fmtNum(bot.usageToday) })) : null,
                bot.bio ? h('span', { style: { color: C.faint } }, '·') : null,
                bot.bio ? h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, bot.bio) : null,
              ),
            ),
            h(
              'div',
              { className: 'dshb-detail-actions' },
              chatActions,
              env.canOpen() ? h(Btn, { icon: Icon.chat(14), title: t('openConversation'), disabled: opening, onClick: open, 'data-dsh-bots-open': bot.id }, h('span', null, t('openConversation'))) : null,
              isPrimary ? null : h(Btn, { icon: Icon.crown(12), title: t('setDispatcher'), onClick: () => void makePrimary(), 'data-dsh-bots-primary': bot.id }, h('span', null, t('setDispatcher'))),
              h(Btn, { kind: 'ghost', icon: Icon.dots(16), title: t('more'), onClick: () => setMenu((v) => !v) }),
              menu
                ? h(Menu, {
                    onClose: () => setMenu(false),
                    items: [
                      { id: 'copy', label: t('copyHandle'), icon: Icon.edit(13), run: () => copyText(`@${bot.handle}`) },
                      { id: 'refresh', label: t('refresh'), icon: Icon.refresh(13), run: () => void refreshState() },
                      { id: 'delete', label: t('deleteBot'), icon: Icon.trash(13), danger: true, disabled: isPrimary && botsOf().length > 1, run: () => setConfirm(true) },
                    ],
                  })
                : null,
            ),
          ),
          h(
            'nav',
            { role: 'tablist', style: { display: 'flex', marginTop: 12 } },
            TABS.map((id) =>
              h(
                'button',
                { key: id, type: 'button', role: 'tab', className: 'dshb-tab', 'data-active': tab === id, 'aria-selected': tab === id, 'data-dsh-bots-tab': id, onClick: () => setTab(id) },
                t(`tab_${id}`),
                counts[id] ? h('span', { style: { marginLeft: 5, fontSize: TINY, color: C.faint, fontWeight: 500 } }, counts[id]) : null,
              ),
            ),
          ),
        );
      return h(
        'div',
        { 'data-dsh-bots-detail': bot.id, style: { display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, minHeight: 0 } },
        body ? renderHeader(null) : null,
        body ?? h(ChatTab, { key: bot.id, t, bot, env, toast, renderHeader }),
        confirm
          ? h(Confirm, {
              t,
              title: t('deleteBotTitle', { name: bot.name }),
              body: t('deleteBotBody', { name: bot.name }),
              confirmLabel: t('deleteBot'),
              onClose: () => setConfirm(false),
              onConfirm: remove,
            })
          : null,
      );
    }

    // --- usage, memory, topics, settings, model sources ---------------------------------------

    const fmtNum = (n) => {
      const x = Number(n) || 0;
      if (x >= 1e9) return `${(x / 1e9).toFixed(x >= 1e10 ? 0 : 1)}B`;
      if (x >= 1e6) return `${(x / 1e6).toFixed(x >= 1e7 ? 0 : 1)}M`;
      if (x >= 1e3) return `${(x / 1e3).toFixed(x >= 1e4 ? 0 : 1)}K`;
      return String(Math.round(x));
    };
    const CURRENCY = { USD: '$', CNY: '¥' };
    const fmtMoney = (amount, cur) => {
      const v = Number(amount) || 0;
      return `${CURRENCY[cur] ?? `${cur} `}${v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(2) : v >= 0.01 ? v.toFixed(3) : v > 0 ? v.toFixed(4) : '0'}`;
    };
    const fmtCost = (cost) => {
      const parts = Object.entries(cost ?? {})
        .filter(([, v]) => Number(v) > 0)
        .map(([c, v]) => fmtMoney(v, c));
      return parts.length ? parts.join(' + ') : '—';
    };
    const tzNow = () => {
      try {
        return -new Date().getTimezoneOffset();
      } catch {
        return 0;
      }
    };
    const API_LABELS = {
      'openai-completions': 'OpenAI-compatible · Chat Completions',
      'openai-responses': 'OpenAI · Responses',
      'anthropic-messages': 'Anthropic-compatible · Messages',
      'google-generative-ai': 'Google Gemini',
    };
    /** A GET loaded now and every `ms` while shown (`ms` 0 = once). */
    function useJson(path, ms = 0) {
      const [data, setData] = useState(null);
      const [failed, setFailed] = useState(false);
      const alive = useRef(true);
      // The path asked for now: an answer to an earlier one (a search still being typed) is dropped.
      const current = useRef(path);
      current.current = path;
      useEffect(() => {
        alive.current = true;
        return () => {
          alive.current = false;
        };
      }, []);
      const load = () =>
        Promise.resolve()
          .then(() => getJson(path))
          .then((r) => {
            if (!alive.current || current.current !== path) return;
            if (r && r.ok !== false) {
              setData(r);
              setFailed(false);
            } else setFailed(true);
          })
          .catch(() => {
            if (alive.current) setFailed(true);
          });
      usePoll(load, ms || 3_600_000, [path]);
      return { data, failed, reload: load };
    }
    /** A bot's colour for charts: its avatar colour. */
    const botColor = (id) => botById(id)?.avatar?.color || C.faint;
    const botName = (t, id) => {
      const b = botById(id);
      return b ? b.name || `@${b.handle}` : id === 'team' ? t('teamMemoryTitle') : t('removedBot');
    };
    const Seg = ({ items, value, onChange, attr }) =>
      h(
        'div',
        { role: 'tablist', style: { display: 'inline-flex', padding: 2, borderRadius: 9, background: C.layer2, gap: 2 } },
        items.map((it) =>
          h(
            'button',
            {
              key: it.id,
              type: 'button',
              role: 'tab',
              'aria-selected': value === it.id,
              [attr]: it.id,
              onClick: () => onChange(it.id),
              style: { height: 26, padding: '0 10px', border: 'none', borderRadius: 7, font: 'inherit', fontSize: SMALL, fontWeight: 600, cursor: 'pointer', color: value === it.id ? C.primary : C.muted, background: value === it.id ? C.layer1 : 'transparent', boxShadow: value === it.id ? '0 1px 2px rgba(0,0,0,.12)' : 'none' },
            },
            it.label,
          ),
        ),
      );
    function Tile({ label, value, sub, delta, attr }) {
      return h(
        'div',
        { className: 'dshb-card', 'data-dsh-bots-tile': attr, style: { display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 } },
        h('span', { style: { fontSize: TINY, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: '.03em' } }, label),
        h('span', { style: { fontSize: 22, fontWeight: 700, color: C.primary, fontVariantNumeric: 'tabular-nums', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, value),
        sub ? h('span', { style: { fontSize: TINY, color: C.faint } }, sub) : null,
        delta ? h('span', { style: { fontSize: TINY, color: C.muted } }, delta) : null,
      );
    }
    /** "+12%" / "−8%" of `now` against `before`, or ''. */
    const pctDelta = (now, before) => {
      if (!(before > 0)) return '';
      const p = Math.round(((now - before) / before) * 100);
      return `${p > 0 ? '+' : p < 0 ? '−' : '±'}${Math.abs(p)}%`;
    };
    const bucketLabel = (ms, bucket) => {
      try {
        const d = new Date(ms);
        return bucket < 86_400_000 ? `${pad(d.getHours())}:00` : `${d.getMonth() + 1}/${d.getDate()}`;
      } catch {
        return '';
      }
    };
    /** A top-rounded bar: flat on the baseline, 3px round at the data end. */
    const barPath = (x, y, w, hgt, r) => {
      const rr = Math.max(0, Math.min(r, w / 2, hgt));
      return `M${x},${y + hgt}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + hgt}Z`;
    };

    /** Tokens per bucket, stacked by bot (the top seven by tokens, the rest as "other"). */
    function UsageChart({ t, data }) {
      const [hover, setHover] = useState(-1);
      const series = Array.isArray(data?.series) ? data.series : [];
      const ranked = (data?.bots ?? []).map((b) => b.bot);
      const shown = ranked.slice(0, 7);
      const keys = ranked.length > 7 ? [...shown, '__other'] : shown;
      const stackOf = (p) => keys.map((k) => (k === '__other' ? Object.entries(p.byBot ?? {}).filter(([id]) => !shown.includes(id)).reduce((s, [, v]) => s + v, 0) : (p.byBot?.[k] ?? 0)));
      const max = Math.max(1, ...series.map((p) => p.tokens));
      const W = 720;
      const H = 190;
      const L = 44;
      const B = 22;
      const T = 8;
      const innerW = W - L - 6;
      const innerH = H - B - T;
      const n = Math.max(1, series.length);
      const slot = innerW / n;
      const bw = Math.max(2, Math.min(28, slot * 0.66));
      const y = (v) => T + innerH - (v / max) * innerH;
      const ticks = [0, 0.5, 1].map((f) => max * f);
      const every = Math.max(1, Math.ceil(n / 8));
      const colorOf = (k) => (k === '__other' ? C.faint : botColor(k));
      const nameOf = (k) => (k === '__other' ? t('other') : botName(t, k));
      const hp = hover >= 0 ? series[hover] : null;
      return h(
        'div',
        { 'data-dsh-bots-usage-chart': true, style: { position: 'relative' } },
        keys.length > 1
          ? h(
              'div',
              { style: { display: 'flex', flexWrap: 'wrap', gap: '4px 14px', marginBottom: 8, fontSize: TINY, color: C.muted } },
              keys.map((k) => h('span', { key: k, style: { display: 'inline-flex', alignItems: 'center', gap: 5 } }, h('span', { style: { width: 9, height: 9, borderRadius: 3, background: colorOf(k) } }), nameOf(k))),
            )
          : null,
        h(
          'svg',
          { viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img', 'aria-label': t('usageChart'), style: { display: 'block', overflow: 'visible' }, onMouseLeave: () => setHover(-1) },
          ticks.map((v, i) =>
            h(
              'g',
              { key: `t${i}` },
              h('line', { x1: L, x2: W, y1: y(v), y2: y(v), stroke: 'currentColor', strokeOpacity: i === 0 ? 0.25 : 0.1, strokeWidth: 1, style: { color: C.muted } }),
              h('text', { x: L - 6, y: y(v) + 3.5, textAnchor: 'end', fontSize: 10.5, fill: 'currentColor', style: { color: C.faint } }, fmtNum(v)),
            ),
          ),
          series.map((p, i) => {
            const cx = L + slot * i + slot / 2;
            const stack = stackOf(p);
            let acc = 0;
            const top = stack.reduce((last, v, j) => (v > 0 ? j : last), -1);
            const segs = stack.map((v, j) => {
              if (!(v > 0)) return null;
              const y0 = y(acc);
              acc += v;
              const y1 = y(acc);
              // A 2px surface gap between stacked segments.
              const hgt = Math.max(1, y0 - y1 - (j === 0 ? 0 : 2));
              return h('path', { key: j, d: j === top ? barPath(cx - bw / 2, y1, bw, hgt, 3) : `M${cx - bw / 2},${y1}h${bw}v${hgt}h${-bw}Z`, fill: colorOf(keys[j]), opacity: hover === -1 || hover === i ? 1 : 0.45 });
            });
            return h(
              'g',
              { key: p.t },
              segs,
              i % every === 0 || i === n - 1 ? h('text', { x: cx, y: H - 6, textAnchor: 'middle', fontSize: 10.5, fill: 'currentColor', style: { color: C.faint } }, bucketLabel(p.t, data.range?.bucket ?? 86_400_000)) : null,
              // The hit target is the whole column, not just the bar.
              h('rect', { x: L + slot * i, y: T, width: slot, height: innerH, fill: 'transparent', onMouseEnter: () => setHover(i), 'data-dsh-bots-usage-col': i }),
            );
          }),
        ),
        hp
          ? h(
              'div',
              {
                'data-dsh-bots-usage-tip': true,
                style: { position: 'absolute', top: 0, left: `${Math.min(78, Math.max(2, ((L + slot * hover + slot / 2) / W) * 100))}%`, transform: 'translateX(-50%)', pointerEvents: 'none', padding: '8px 10px', borderRadius: 10, background: C.layer1, border: `1px solid ${C.border}`, boxShadow: '0 6px 20px rgba(0,0,0,.18)', fontSize: TINY, minWidth: 140, zIndex: 2 },
              },
              h('div', { style: { fontWeight: 700, color: C.primary, marginBottom: 4 } }, `${bucketLabel(hp.t, data.range?.bucket ?? 86_400_000)} · ${fmtNum(hp.tokens)}`),
              keys
                .map((k, j) => [k, stackOf(hp)[j]])
                .filter(([, v]) => v > 0)
                .map(([k, v]) => h('div', { key: k, style: { display: 'flex', alignItems: 'center', gap: 6, color: C.muted } }, h('span', { style: { width: 8, height: 8, borderRadius: 2, background: colorOf(k) } }), h('span', { style: { flex: 1 } }, nameOf(k)), h('span', { style: { color: C.primary, fontVariantNumeric: 'tabular-nums' } }, fmtNum(v)))),
              fmtCost(hp.cost) !== '—' ? h('div', { style: { marginTop: 4, color: C.faint } }, fmtCost(hp.cost)) : null,
            )
          : null,
      );
    }
    const th = (label, right) => h('th', { style: { textAlign: right ? 'right' : 'left', fontWeight: 600, fontSize: TINY, color: C.muted, padding: '6px 8px', borderBottom: `1px solid ${C.border1}`, whiteSpace: 'nowrap' } }, label);
    // Text cells give way (and cut with an ellipsis); numbers never wrap or leave their card.
    const td = (content, right, extra = {}) => h('td', { style: { textAlign: right ? 'right' : 'left', padding: '7px 8px', borderBottom: `1px solid ${C.border1}`, fontVariantNumeric: 'tabular-nums', verticalAlign: 'middle', overflow: 'hidden', ...(right ? { whiteSpace: 'nowrap' } : {}), ...extra } }, content);
    /** A table that stays inside its card: the first column takes what is left, the others have fixed widths (`cols`, px; null for the flexible one). */
    const NUM_COLS = [null, 56, 72, 84];
    const Table = ({ head, rows, attr, cols = NUM_COLS }) =>
      h(
        'table',
        { [attr]: true, style: { width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', fontSize: SMALL } },
        h('colgroup', null, cols.map((w, i) => h('col', { key: i, style: w ? { width: w } : undefined }))),
        h('thead', null, h('tr', null, head)),
        h('tbody', null, rows),
      );
    function BotCell({ t, id }) {
      const b = botById(id);
      return h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0, maxWidth: '100%' } }, b ? h(Avatar, { avatar: b.avatar, name: b.name || b.handle, size: 20 }) : h('span', { style: { width: 20, height: 20, borderRadius: '50%', background: C.layer2 } }), h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, botName(t, id)));
    }
    function triggerText(t, task) {
      if (task.trigger === 'schedule') return t('trigger_schedule');
      if (task.trigger === 'chat') return t('trigger_chat', { app: channelName(task.via, t) });
      if (task.trigger === 'dm') return task.from === 'user' ? t('trigger_user') : t('trigger_dm', { handle: botById(task.from)?.handle ?? '?' });
      return t('trigger_user');
    }

    /** The usage report's rows by task (ticket), read loosely: `{id, title, bot, stage?, runs, tokens, cost}`. */
    function usageTickets(data) {
      const rows = Array.isArray(data?.tickets) ? data.tickets : Array.isArray(data?.byTicket) ? data.byTicket : [];
      return rows
        .map((r) => (r && typeof r === 'object' ? { ...r, id: str(r.id ?? r.ticket), bot: r.bot ?? r.botId } : null))
        .filter((r) => r && r.id);
    }
    /** The task a run belongs to, when the report says. */
    const runTicket = (r) => {
      const v = r?.ticket ?? r?.t;
      return typeof v === 'string' && v ? v : '';
    };
    function UsageView({ t, bots }) {
      const [range, setRange] = useState('7d');
      const [bot, setBot] = useState('');
      const [prices, setPrices] = useState(false);
      const { data, failed, reload } = useJson(`usage?range=${range}&tz=${tzNow()}${bot ? `&bot=${encodeURIComponent(bot)}` : ''}`, 30_000);
      const tot = data?.totals;
      const prev = data?.prev;
      const empty = tot && tot.calls === 0;
      const allTickets = usageTickets(data);
      const [moreTasks, setMoreTasks] = useState(false);
      const TASK_ROWS = 8;
      const tickets = moreTasks ? allTickets : allTickets.slice(0, TASK_ROWS);
      const section = (title, body, right) => h('section', { className: 'dshb-card', style: { display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 } }, h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } }, h('span', { style: { fontWeight: 700, fontSize: SMALL } }, title), h('span', { style: { flex: 1 } }), right ?? null), body);
      return h(
        'div',
        { 'data-dsh-bots-usage': true, style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } },
        h(
          'header',
          { style: { padding: '18px 24px 14px', borderBottom: `1px solid ${C.border1}`, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' } },
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 200 } }, h('span', { style: { fontWeight: 700, fontSize: 19 } }, t('usage')), h('span', { style: { fontSize: SMALL, color: C.muted } }, t('usageSub'))),
          h(Seg, { attr: 'data-dsh-bots-range', value: range, onChange: setRange, items: ['today', '7d', '30d', '90d', 'all'].map((id) => ({ id, label: t(`range_${id}`) })) }),
          h('select', { className: 'dshb-input', 'data-dsh-bots-usage-bot': true, value: bot, onChange: (e) => setBot(e.target.value), style: { width: 160, height: 30, fontSize: SMALL } }, h('option', { value: '' }, t('allBots')), bots.map((b) => h('option', { key: b.id, value: b.id }, b.name || `@${b.handle}`))),
          h(Btn, { size: 'sm', icon: Icon.edit(12), onClick: () => setPrices(true), 'data-dsh-bots-prices': true }, t('prices')),
        ),
        h(
          'div',
          { className: 'dshb-scroll', style: { flex: 1, padding: '18px 24px 28px' } },
          !data
            ? h('div', { style: { padding: 24, color: C.faint, fontSize: SMALL, textAlign: 'center' } }, failed ? t('unavailable') : t('loading'))
            : h(
                'div',
                { style: { maxWidth: 1080, display: 'flex', flexDirection: 'column', gap: 16 } },
                h(
                  'div',
                  { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 } },
                  h(Tile, { attr: 'tokens', label: t('tileTokens'), value: fmtNum(tot.tokens), sub: t('tileCacheRate', { pct: Math.round((tot.cacheRate ?? 0) * 100) }), delta: pctDelta(tot.tokens, prev?.tokens) ? t('vsPrev', { delta: pctDelta(tot.tokens, prev.tokens) }) : '' }),
                  h(Tile, { attr: 'cost', label: t('tileCost'), value: fmtCost(tot.cost), sub: tot.unpriced > 0 ? t('tileUnpriced', { tokens: fmtNum(tot.unpriced) }) : '' }),
                  h(Tile, { attr: 'runs', label: t('tileRuns'), value: String(tot.tasks ?? 0), delta: pctDelta(tot.tasks, prev?.tasks) ? t('vsPrev', { delta: pctDelta(tot.tasks, prev.tasks) }) : '' }),
                  h(Tile, { attr: 'calls', label: t('tileCalls'), value: String(tot.calls ?? 0), sub: t('tileInOut', { input: fmtNum(tot.input + tot.cacheRead + tot.cacheWrite), output: fmtNum(tot.output) }) }),
                ),
                empty ? h('div', { className: 'dshb-card', style: { color: C.faint, fontSize: SMALL, textAlign: 'center', padding: 24 } }, t('noUsage')) : section(t('usageChart'), h(UsageChart, { t, data })),
                empty
                  ? null
                  : h(
                      'div',
                      { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 } },
                      section(
                        t('byBot'),
                        h(Table, {
                          attr: 'data-dsh-bots-usage-bots',
                          head: [th(t('colBot')), th(t('colRunCount'), true), th(t('colTokens'), true), th(t('colCost'), true)],
                          rows: data.bots.map((r) => h('tr', { key: r.bot, onClick: () => setBot(bot === r.bot ? '' : r.bot), style: { cursor: 'pointer' } }, td(h(BotCell, { t, id: r.bot })), td(String(r.tasks), true), td(fmtNum(r.tokens), true), td(fmtCost(r.cost), true))),
                        }),
                      ),
                      section(
                        t('byModel'),
                        h(Table, {
                          attr: 'data-dsh-bots-usage-models',
                          head: [th(t('colModel')), th(t('colCalls'), true), th(t('colTokens'), true), th(t('colCost'), true)],
                          rows: data.models.map((r) =>
                            h(
                              'tr',
                              { key: `${r.provider}/${r.model}` },
                              td(h('span', { style: { display: 'flex', flexDirection: 'column', minWidth: 0 } }, h('span', { className: 'dshb-mono', style: { fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: r.model }, r.model), h('span', { style: { fontSize: TINY, color: C.faint } }, r.provider))),
                              td(String(r.calls), true),
                              td(fmtNum(r.tokens), true),
                              td(r.priced ? fmtCost(r.cost) : h('button', { type: 'button', className: 'dshb-link', style: { fontSize: TINY }, onClick: () => setPrices(r.model) }, t('setPrice')), true),
                            ),
                          ),
                        }),
                      ),
                      section(
                        t('byKind'),
                        h(Table, {
                          attr: 'data-dsh-bots-usage-kinds',
                          head: [th(''), th(t('colCalls'), true), th(t('colTokens'), true), th(t('colCost'), true)],
                          rows: data.kinds.map((r) => h('tr', { key: r.kind }, td(t(`work_${r.kind}`)), td(String(r.calls), true), td(fmtNum(r.tokens), true), td(fmtCost(r.cost), true))),
                        }),
                      ),
                      tickets.length
                        ? section(
                            t('byTask'),
                            h(
                              'div',
                              { style: { display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 } },
                              h(Table, {
                              attr: 'data-dsh-bots-usage-tickets',
                              head: [th(t('colTask')), th(t('colRunCount'), true), th(t('colTokens'), true), th(t('colCost'), true)],
                              rows: tickets.map((r) =>
                                h(
                                  'tr',
                                  { key: r.id, 'data-dsh-bots-usage-ticket': r.id, onClick: () => openTicket(r.id), style: { cursor: 'pointer' } },
                                  td(
                                    h(
                                      'span',
                                      { style: { display: 'flex', flexDirection: 'column', minWidth: 0 } },
                                      h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 } }, h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: taskTitle(t, r) }, taskTitle(t, r)), h(StageChip, { t, stage: r.stage })),
                                      h('span', { style: { fontSize: TINY, color: C.faint } }, botName(t, r.bot)),
                                    ),
                                  ),
                                  td(String(r.runs ?? 0), true),
                                  td(fmtNum(r.tokens), true),
                                  td(fmtCost(r.cost), true),
                                ),
                              ),
                              }),
                              allTickets.length > TASK_ROWS ? h('button', { type: 'button', className: 'dshb-link', 'data-dsh-bots-usage-more-tasks': true, style: { fontSize: TINY, alignSelf: 'flex-start' }, onClick: () => setMoreTasks((v) => !v) }, moreTasks ? t('showLess') : t('usageAllTasks', { n: allTickets.length })) : null,
                            ),
                          )
                        : null,
                      data.schedules.length
                        ? section(
                            t('bySchedule'),
                            h(Table, {
                              attr: 'data-dsh-bots-usage-schedules',
                              head: [th(t('colTask')), th(t('colRuns'), true), th(t('colTokens'), true), th(t('colCost'), true)],
                              rows: data.schedules.map((r) => h('tr', { key: r.id }, td(h('span', { style: { display: 'flex', flexDirection: 'column', minWidth: 0 } }, h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: r.title }, r.title), h('span', { style: { fontSize: TINY, color: C.faint } }, botName(t, r.bot)))), td(String(r.runs), true), td(fmtNum(r.tokens), true), td(fmtCost(r.cost), true))),
                            }),
                          )
                        : null,
                    ),
                empty || data.tasks.length === 0
                  ? null
                  : section(
                      t('recentRuns'),
                      h(Table, {
                        attr: 'data-dsh-bots-usage-tasks',
                        cols: [null, 150, 110, 72, 84],
                        head: [th(t('colRun')), th(t('colBot')), th(t('colWhen')), th(t('colTokens'), true), th(t('colCost'), true)],
                        rows: data.tasks.map((r) =>
                          h(
                            'tr',
                            { key: r.id, 'data-dsh-bots-usage-task': r.id },
                            td(
                              h(
                                'span',
                                { style: { display: 'flex', flexDirection: 'column', minWidth: 0 } },
                                h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: r.title }, r.title),
                                h(
                                  'span',
                                  { style: { fontSize: TINY, color: C.faint, display: 'inline-flex', gap: 6, alignItems: 'center' } },
                                  triggerText(t, r),
                                  r.status === 'running' ? h(Badge, { color: C.ok }, t('taskRunning')) : r.status === 'error' || r.status === 'stopped' ? h(Badge, { color: C.error }, t(`taskState_${r.status}`)) : null,
                                  runTicket(r) ? h('button', { type: 'button', className: 'dshb-link', 'data-dsh-bots-usage-run-task': runTicket(r), onClick: () => openTicket(runTicket(r)), style: { fontSize: TINY } }, t('openTask')) : null,
                                ),
                              ),
                            ),
                            td(h(BotCell, { t, id: r.bot })),
                            td(h('span', { style: { color: C.muted, fontSize: TINY, whiteSpace: 'nowrap' } }, fmtDate(r.end ?? r.start))),
                            td(fmtNum(r.tokens), true),
                            td(fmtCost(r.cost), true),
                          ),
                        ),
                      }),
                    ),
              ),
        ),
        prices ? h(PricesModal, { t, focus: typeof prices === 'string' ? prices : '', onClose: () => (setPrices(false), void reload()) }) : null,
      );
    }

    function PricesModal({ t, focus, onClose }) {
      const { data, reload } = useJson('prices');
      const [edit, setEdit] = useState(focus ? { model: focus, input: '', cacheRead: '', output: '', currency: 'USD' } : null);
      const [busy, setBusy] = useState(false);
      const [note, setNote] = useState('');
      const save = (price) => {
        setBusy(true);
        postJson('prices', { model: edit?.model ?? price?.model, price: price === null ? null : { input: Number(edit.input), output: Number(edit.output), ...(edit.cacheRead !== '' ? { cacheRead: Number(edit.cacheRead) } : {}), currency: edit.currency } })
          .then((r) => {
            if (r?.ok) {
              setEdit(null);
              setNote(t('priceSaved'));
              void reload();
            } else setNote(r?.reason || t('saveFailed'));
          })
          .finally(() => setBusy(false));
      };
      const valid = edit && edit.input !== '' && edit.output !== '' && Number(edit.input) >= 0 && Number(edit.output) >= 0;
      const list = data?.list;
      return h(
        Modal,
        { title: t('pricesTitle'), onClose, width: 640, closeLabel: t('close') },
        h('div', { style: { fontSize: SMALL, color: C.muted, lineHeight: 1.6 } }, t('pricesHint', { count: list?.count ?? 0, when: list?.fetchedAt ? fmtDate(list.fetchedAt) : '—' })),
        note ? h('div', { style: { fontSize: SMALL, color: C.ok } }, note) : null,
        !data
          ? h('div', { style: { color: C.faint, fontSize: SMALL } }, t('loading'))
          : data.models.length === 0
            ? h('div', { style: { color: C.faint, fontSize: SMALL } }, t('noUsage'))
            : h(Table, {
                attr: 'data-dsh-bots-price-table',
                cols: [null, 96, 96, 72],
                head: [th(t('colModel')), th(t('priceInput'), true), th(t('priceOutput'), true), th('')],
                rows: data.models.map((m) =>
                  h(
                    'tr',
                    { key: m.model },
                    td(h('span', { style: { display: 'flex', flexDirection: 'column' } }, h('span', { className: 'dshb-mono', style: { fontSize: 12 } }, m.model), h('span', { style: { fontSize: TINY, color: C.faint } }, m.price ? `${m.price.source === 'user' ? t('priceSource_user') : 'LiteLLM'}${m.price.approximate ? ' ≈' : ''}` : t('priceNone')))),
                    td(m.price ? fmtMoney(m.price.input, m.price.currency) : '—', true),
                    td(m.price ? fmtMoney(m.price.output, m.price.currency) : '—', true),
                    td(
                      h(
                        'span',
                        { style: { display: 'inline-flex', gap: 8 } },
                        h('button', { type: 'button', className: 'dshb-link', style: { fontSize: TINY }, onClick: () => setEdit({ model: m.model, input: String(m.price?.input ?? ''), cacheRead: m.price?.cacheRead !== undefined ? String(m.price.cacheRead) : '', output: String(m.price?.output ?? ''), currency: m.price?.currency ?? 'USD' }) }, t('setPrice')),
                        m.price?.source === 'user' ? h('button', { type: 'button', className: 'dshb-link', style: { fontSize: TINY, color: C.muted }, onClick: () => (setEdit({ model: m.model }), save(null)) }, t('usePriceList')) : null,
                      ),
                      true,
                    ),
                  ),
                ),
              }),
        edit && edit.input !== undefined
          ? h(
              'div',
              { className: 'dshb-card', 'data-dsh-bots-price-form': edit.model, style: { display: 'flex', flexDirection: 'column', gap: 10 } },
              h('span', { className: 'dshb-mono', style: { fontWeight: 600 } }, edit.model),
              h(
                'div',
                { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 } },
                h(Field, { label: t('priceInput') }, h(Input, { type: 'number', min: 0, step: 'any', value: edit.input, onChange: (e) => setEdit({ ...edit, input: e.target.value }) })),
                h(Field, { label: t('priceCached') }, h(Input, { type: 'number', min: 0, step: 'any', value: edit.cacheRead, placeholder: edit.input, onChange: (e) => setEdit({ ...edit, cacheRead: e.target.value }) })),
                h(Field, { label: t('priceOutput') }, h(Input, { type: 'number', min: 0, step: 'any', value: edit.output, onChange: (e) => setEdit({ ...edit, output: e.target.value }) })),
                h(Field, { label: t('priceCurrency') }, h('select', { className: 'dshb-input', value: edit.currency, onChange: (e) => setEdit({ ...edit, currency: e.target.value }) }, h('option', { value: 'USD' }, 'USD $'), h('option', { value: 'CNY' }, 'CNY ¥'))),
              ),
              h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8 } }, h(Btn, { kind: 'ghost', onClick: () => setEdit(null) }, t('cancel')), h(Btn, { kind: 'primary', disabled: !valid || busy, onClick: () => save() }, t('save'))),
            )
          : null,
        h('div', null, h(Btn, { size: 'sm', kind: 'ghost', icon: Icon.refresh(12), onClick: () => postJson('prices/refresh', {}).then(() => reload()) }, t('refreshPriceList'))),
      );
    }

    const NOTE_KINDS = ['fact', 'preference', 'person', 'project', 'procedure', 'lesson'];
    /** A note's last day (Bots 0.16), as its row says it: until then, or past. */
    const untilText = (t, n, today) => (!n?.until ? '' : today && n.until < today && !n.pinned ? t('noteExpired', { date: n.until }) : t('noteUntil', { date: n.until }));
    /** A list of memory notes the user can add to, edit, pin and delete; a note may have a last day (`until`, Bots 0.16). */
    function NotesEditor({ t, scope, notes, today = '', reload, toast }) {
      const [text, setText] = useState('');
      const [kind, setKind] = useState('fact');
      const [until, setUntil] = useState('');
      const [q, setQ] = useState('');
      const [editing, setEditing] = useState(null);
      const put = (note, ok) =>
        postJson('memory/put', { scope, note }).then((r) => {
          if (r?.ok) {
            if (ok) toast(ok);
            setEditing(null);
            void reload();
            void refreshState();
          } else toast(r?.reason || t('saveFailed'), 'error');
          return r;
        });
      const add = () => {
        if (!text.trim()) return;
        void put({ text: text.trim(), kind, ...(until ? { until } : {}) }, t('noteSaved')).then((r) => {
          if (r?.ok) {
            setText('');
            setUntil('');
          }
        });
      };
      const remove = (id) =>
        postJson('memory/delete', { scope, id }).then((r) => {
          if (r?.ok) {
            void reload();
            void refreshState();
          } else toast(r?.reason || t('actionFailed'), 'error');
        });
      const needle = q.trim().toLowerCase();
      const list = (notes ?? [])
        .filter((n) => !needle || n.text.toLowerCase().includes(needle))
        .slice()
        .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.updated - a.updated);
      return h(
        'div',
        { 'data-dsh-bots-notes': scope, style: { display: 'flex', flexDirection: 'column', gap: 10 } },
        h(
          'div',
          { style: { display: 'flex', gap: 8 } },
          h(Input, { value: text, placeholder: t('addNote'), maxLength: 400, 'data-dsh-bots-note-input': true, onChange: (e) => setText(e.target.value), onKeyDown: (e) => e.key === 'Enter' && !e.isComposing && add(), style: { flex: 1 } }),
          h('select', { className: 'dshb-input', value: kind, onChange: (e) => setKind(e.target.value), style: { width: 110 } }, NOTE_KINDS.map((k) => h('option', { key: k, value: k }, t(`note_${k}`)))),
          h(Input, { type: 'date', value: until, title: t('untilLabel'), 'aria-label': t('untilLabel'), 'data-dsh-bots-note-until': true, onChange: (e) => setUntil(e.target.value), style: { width: 150, flex: 'none' } }),
          h(Btn, { kind: 'primary', icon: Icon.plus(13), disabled: !text.trim(), onClick: add, 'data-dsh-bots-note-add': true }, t('add')),
        ),
        (notes ?? []).length > 8 ? h(Input, { value: q, placeholder: t('filterNotes'), onChange: (e) => setQ(e.target.value), style: { height: 30, fontSize: SMALL, maxWidth: 280 } }) : null,
        list.length === 0
          ? h('div', { style: { fontSize: SMALL, color: C.faint, padding: '6px 2px' } }, t('noNotes'))
          : h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', border: `1px solid ${C.border1}`, borderRadius: 12, overflow: 'hidden', background: C.layer1 } },
              list.map((n, i) =>
                h(
                  'div',
                  { key: n.id, 'data-dsh-bots-note': n.id, style: { display: 'flex', alignItems: 'flex-start', gap: 10, padding: '9px 12px', borderTop: i ? `1px solid ${C.border1}` : 'none', background: n.pinned ? tint(C.label, 5) : 'transparent' } },
                  h(Badge, { color: C.muted }, t(`note_${n.kind}`)),
                  editing?.id === n.id
                    ? h(
                        'div',
                        { style: { flex: 1, display: 'flex', gap: 6 } },
                        h(Input, { value: editing.text, maxLength: 400, onChange: (e) => setEditing({ ...editing, text: e.target.value }), onKeyDown: (e) => e.key === 'Enter' && !e.isComposing && put({ id: n.id, text: editing.text, until: editing.until }), style: { flex: 1, height: 28 } }),
                        h(Input, { type: 'date', value: editing.until, title: t('untilLabel'), 'aria-label': t('untilLabel'), 'data-dsh-bots-note-edit-until': n.id, onChange: (e) => setEditing({ ...editing, until: e.target.value }), style: { width: 150, flex: 'none', height: 28 } }),
                        h(Btn, { size: 'sm', kind: 'primary', onClick: () => put({ id: n.id, text: editing.text, until: editing.until }), 'data-dsh-bots-note-save': n.id }, t('save')),
                        h(Btn, { size: 'sm', kind: 'ghost', onClick: () => setEditing(null) }, t('cancel')),
                      )
                    : h(
                        'div',
                        { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 } },
                        h('span', { style: { fontSize: SMALL, color: C.primary, lineHeight: 1.5, wordBreak: 'break-word', cursor: 'text' }, onClick: () => setEditing({ id: n.id, text: n.text, until: str(n.until) }) }, n.text),
                        h('span', { style: { fontSize: TINY, color: C.faint } }, [t(`src_${n.source}`), fmtAgo(t, n.updated), untilText(t, n, today)].filter(Boolean).join(' · ')),
                      ),
                  h('button', { type: 'button', className: 'dshb-link', title: n.pinned ? t('unpin') : t('pin'), 'data-dsh-bots-note-pin': n.id, onClick: () => put({ id: n.id, pinned: !n.pinned }), style: { color: n.pinned ? '#d99a00' : C.faint, display: 'inline-flex', paddingTop: 2 } }, Icon.star(13)),
                  h('button', { type: 'button', className: 'dshb-link', title: t('delete'), 'data-dsh-bots-note-delete': n.id, onClick: () => remove(n.id), style: { color: C.faint, display: 'inline-flex', paddingTop: 2 } }, Icon.trash(13)),
                ),
              ),
            ),
      );
    }
    function JournalList({ t, items, showBot }) {
      if (!items?.length) return h('div', { style: { fontSize: SMALL, color: C.faint } }, t('noJournal'));
      return h(
        'div',
        { 'data-dsh-bots-journal': true, style: { display: 'flex', flexDirection: 'column', gap: 2 } },
        items.slice(0, 60).map((j) =>
          h(
            'div',
            { key: j.id, style: { display: 'flex', gap: 10, alignItems: 'flex-start', padding: '6px 2px', fontSize: SMALL } },
            h('span', { style: { color: C.faint, fontSize: TINY, width: 132, flex: 'none', paddingTop: 2, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' } }, fmtDate(j.at)),
            showBot ? h('span', { style: { flex: 'none', width: 130 } }, h(BotCell, { t, id: j.bot })) : null,
            h('span', { style: { flex: 1, color: C.primary, lineHeight: 1.5, wordBreak: 'break-word' } }, j.summary || j.title),
          ),
        ),
      );
    }
    const memModelText = (t, m) => (m ? `${m.provider} · ${m.model}` : t('botsOwnModel'));

    function MemoryTab({ t, bot, env, toast, onSettings }) {
      const { data, reload } = useJson(`memory?bot=${encodeURIComponent(bot.id)}`, 15_000);
      const [busy, setBusy] = useState(false);
      const name = bot.name || `@${bot.handle}`;
      const topic = data?.topic;
      const startTopic = () => {
        setBusy(true);
        // Harness may close the panel over the conversation this archives: it comes back on this bot (see ChatTab).
        store.rotatingAt = Date.now();
        store.lastChat = bot.id;
        postJson('topic/new', { id: bot.id })
          .then((r) => {
            if (r?.ok) {
              toast(t('newTopicDone', { name }));
              void reload();
              void refreshState();
            } else toast(r?.reason || t('actionFailed'), 'error');
          })
          .finally(() => {
            setBusy(false);
            env?.keepPanel?.(bot.id);
          });
      };
      return h(
        'div',
        { className: 'dshb-scroll', 'data-dsh-bots-memory': bot.id, style: { flex: 1, padding: '20px 24px 28px' } },
        h(
          'div',
          { style: { maxWidth: 820, display: 'flex', flexDirection: 'column', gap: 26 } },
          h(
            Section,
            { title: t('memoryOf', { name }), hint: t('memoryHint', { name }), right: h('button', { type: 'button', className: 'dshb-link', style: { fontSize: TINY, whiteSpace: 'nowrap' }, onClick: onSettings }, t('memoryModelIs', { model: memModelText(t, data?.settings?.model) })) },
            data ? h(NotesEditor, { t, scope: bot.id, notes: data.notes, today: data.today, reload, toast }) : h('div', { style: { fontSize: SMALL, color: C.faint } }, t('loading')),
          ),
          h(Section, { title: t('recentWork'), hint: t('recentWorkHint') }, data ? h(JournalList, { t, items: data.journal }) : null),
          h(
            Section,
            { title: t('topicsTitle'), hint: t('topicsHint'), right: h(Btn, { size: 'sm', icon: Icon.plus(12), disabled: busy || bot.status === 'running', onClick: startTopic, 'data-dsh-bots-new-topic': 'memory' }, t('newTopic')) },
            topic ? h('div', { className: 'dshb-card', style: { fontSize: SMALL } }, t('topicNow', { when: fmtAgo(t, topic.startedAt), n: topic.tasks, ctx: fmtNum(topic.lastPrompt) })) : null,
            ...(data?.topics ?? []).map((p) =>
              h(
                'div',
                { key: p.sessionId, 'data-dsh-bots-past-topic': p.sessionId, style: { display: 'flex', alignItems: 'center', gap: 10, padding: '4px 2px', fontSize: SMALL } },
                h('span', { style: { color: C.muted, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' } }, t('pastTopic', { from: fmtDate(p.startedAt), to: fmtDate(p.endedAt), n: p.tasks })),
                h(Badge, { color: C.muted }, t(`topicReason_${p.reason}`)),
                h('span', { style: { flex: 1, minWidth: 0, color: C.faint, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, (p.titles ?? []).join(' · ')),
              ),
            ),
          ),
        ),
      );
    }

    function ScopedNotes({ t, scope, toast, onChanged }) {
      const { data, failed, reload } = useJson(`memory?bot=${encodeURIComponent(scope)}`, 20_000);
      if (data?.scope === scope) {
        const refresh = () => Promise.all([reload(), onChanged()]);
        return h(NotesEditor, { t, scope, notes: data.notes, today: data.today, reload: refresh, toast });
      }
      return h('div', { style: { fontSize: SMALL, color: C.faint } }, t(failed || data ? 'notesUnavailable' : 'loading'));
    }
    function ScopedMemory({ t, kind, entries, toast, onChanged }) {
      const items = Array.isArray(entries) ? entries : [];
      const [selected, setSelected] = useState(() => (items.find((item) => item.count > 0) ?? items[0])?.id);
      const current = items.find((item) => item.id === selected) ?? items[0];
      const attr = `data-dsh-bots-${kind}-memory`;
      if (!current) return h('div', { [attr]: 0, style: { fontSize: SMALL, color: C.faint } }, t(`${kind}MemoryNone`));
      const scope = kind === 'squad' ? `squad:${current.id}` : current.id;
      const lang = langOf(t);
      const nameOf = (item) => kind === 'squad' ? pick(item.name, lang) || item.id : `${item.key} · ${item.name}`;
      const scopeToast = (message, tone) => toast(`${nameOf(current)} · ${message}`, tone);
      return h(
        'div',
        { [attr]: items.length, style: { display: 'flex', flexDirection: 'column', gap: 10 } },
        h(
          'select',
          { className: 'dshb-input', value: current.id, onChange: (e) => setSelected(e.target.value), 'aria-label': t(`${kind}Memory`), [`${attr}-pick`]: true, style: { maxWidth: 360 } },
          items.map((item) => h('option', { key: item.id, value: item.id }, `${nameOf(item)}${item.count ? ` (${item.count})` : ''}`)),
        ),
        h(ScopedNotes, { key: scope, t, scope, toast: scopeToast, onChanged }),
      );
    }

    function TeamMemoryView({ t, toast, onSettings }) {
      const { data, reload } = useJson('memory?bot=team', 20_000);
      const [busy, setBusy] = useState(false);
      const dream = () => {
        setBusy(true);
        postJson('memory/dream', {})
          .then((r) => {
            if (r?.ok) {
              const errs = r.result?.errors ?? [];
              toast(errs.length ? t('dreamPartly', { reason: errs[0].reason }) : t('dreamDone', { bots: (r.result?.bots ?? []).length, digest: r.result?.digest ? t('dreamDigest') : '' }), errs.length ? 'error' : 'ok');
              void reload();
              void refreshState();
            } else toast(r?.reason || t('actionFailed'), 'error');
          })
          .finally(() => setBusy(false));
      };
      const st = data?.settings;
      const last = data?.dream?.lastAt;
      return h(
        'div',
        { 'data-dsh-bots-team-memory': true, style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } },
        h(
          'header',
          { style: { padding: '18px 24px 14px', borderBottom: `1px solid ${C.border1}`, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' } },
          h(
            'div',
            { style: { display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 220 } },
            h('span', { style: { fontWeight: 700, fontSize: 19 } }, t('teamMemoryTitle')),
            h('span', { style: { fontSize: SMALL, color: C.muted } }, !st ? '' : !st.dream ? t('dreamOff') : last ? `${t('lastDream', { when: fmtAgo(t, last) })} · ${t('dreamDaily', { time: st.dreamTime })}` : t('neverDreamed', { time: st.dreamTime })),
          ),
          h(Btn, { kind: 'ghost', size: 'sm', icon: Icon.edit(12), onClick: onSettings }, t('settings')),
          h(Btn, { kind: 'primary', size: 'sm', icon: busy ? h('span', { className: 'dshb-spinner' }) : Icon.sparkle(13), disabled: busy, onClick: dream, 'data-dsh-bots-dream': true }, busy ? t('dreaming') : t('dreamNow')),
        ),
        h(
          'div',
          { className: 'dshb-scroll', style: { flex: 1, padding: '20px 24px 28px' } },
          h(
            'div',
            { style: { maxWidth: 860, display: 'flex', flexDirection: 'column', gap: 26 } },
            h(Section, { title: t('teamNotes'), hint: t('teamNotesHint') }, data ? h(NotesEditor, { t, scope: 'team', notes: data.notes, today: data.today, reload, toast }) : h('div', { style: { fontSize: SMALL, color: C.faint } }, t('loading'))),
            h(Section, { title: t('squadMemory'), hint: t('squadMemoryHint') }, data ? h(ScopedMemory, { t, kind: 'squad', entries: data.squads, toast, onChanged: reload }) : null),
            h(Section, { title: t('projectMemory'), hint: t('projectMemoryHint') }, data ? h(ScopedMemory, { t, kind: 'project', entries: data.projects, toast, onChanged: reload }) : null),
            h(
              Section,
              { title: t('digests'), hint: t('digestsHint') },
              !data?.digests?.length
                ? h('div', { style: { fontSize: SMALL, color: C.faint } }, t('noDigests'))
                : data.digests.slice(0, 14).map((d) => h('div', { key: d.date, className: 'dshb-card', 'data-dsh-bots-digest': d.date, style: { display: 'flex', flexDirection: 'column', gap: 6 } }, h('span', { style: { fontSize: TINY, fontWeight: 700, color: C.muted } }, d.date), h(Clamp, { t, text: d.text, lines: 10, style: { fontSize: SMALL } }))),
            ),
            h(Section, { title: t('teamJournal'), hint: t('recentWorkHint') }, data ? h(JournalList, { t, items: data.journal, showBot: true }) : null),
          ),
        ),
      );
    }

    /**
     * Settings → Phone (Bots 0.24): the DSH Bots app's way in (lib/mobile.mjs). Unlike the rest of Settings,
     * what changes here takes effect at once, without Save: the switches restart the phone port.
     */
    function PhoneSection({ t, toast, row }) {
      const [v, setV] = useState(null);
      const [port, setPort] = useState('');
      const [pairing, setPairing] = useState(null);
      const [busy, setBusy] = useState(false);
      const [now, setNow] = useState(Date.now());
      const took = (r) => {
        if (r?.ok === false) return toast(r.reason || t('saveFailed'), 'error');
        if (!r) return toast(t('saveFailed'), 'error');
        setV(r);
        setPort(String(r.port ?? ''));
        if (!r.tailscale?.on) setPairing(null);
      };
      const load = () => getJson('mobile').then((r) => r?.ok && took(r));
      useEffect(() => {
        void load();
      }, []);
      // The pairing code's countdown; the list of phones follows when one is paired.
      useEffect(() => {
        if (!pairing) return undefined;
        const id = setInterval(() => {
          setNow(Date.now());
          void getJson('mobile').then((r) => {
            if (!r?.ok) return;
            setV(r);
            if (!r.pairing) setPairing(null);
          });
        }, 2000);
        return () => clearInterval(id);
      }, [pairing]);
      const apply = (body) => {
        setBusy(true);
        return postJson('mobile/settings', body)
          .then(took)
          .finally(() => setBusy(false));
      };
      const pair = () => {
        setBusy(true);
        postJson('mobile/pair', {})
          .then((r) => (r?.ok ? (setPairing(r), setNow(Date.now())) : toast(r?.reason || t('saveFailed'), 'error')))
          .finally(() => setBusy(false));
      };
      const remove = (d) => postJson('mobile/revoke', { id: d.id }).then(took);
      // Phones that get notifications (Bots 0.24): subscribed from the app.
      const [push, setPush] = useState(null);
      const loadPush = () => getJson('mobile/push').then((r) => r?.ok && setPush(r));
      useEffect(() => {
        void loadPush();
      }, []);
      const testPush = (p) => {
        setBusy(true);
        postJson('mobile/push/test', { id: p.id })
          .then((r) => (r?.ok ? toast(t('phoneNotifySent')) : toast(t('phoneNotifyFailed', { error: r?.results?.[0]?.failure || r?.reason || '' }), 'error')))
          .finally(() => (setBusy(false), void loadPush()));
      };
      const unsubscribe = (p) => postJson('mobile/push/unsubscribe', { id: p.id }).then(() => loadPush());
      if (!v) return h(Section, { title: t('setPhone'), hint: t('setPhoneHint') }, h('div', { style: { fontSize: SMALL, color: C.faint } }, t('loading')));
      const note = (text, color = C.faint) => h('div', { style: { fontSize: TINY, color, lineHeight: 1.5 } }, text);
      const local = v.local ?? {};
      const ts = v.tailscale ?? {};
      const left = pairing ? Math.max(0, Math.ceil((pairing.expiresAt - now) / 1000)) : 0;
      return h(
        Section,
        { title: t('setPhone'), hint: t('setPhoneHint') },
        row(t('phoneSsh'), t('phoneSshHint'), h(Switch, { on: local.on, disabled: busy, onChange: (on) => apply({ local: on }), title: t('phoneSsh'), 'data-dsh-bots-setting': 'phoneSsh' })),
        local.on
          ? note(
              local.error ? t('phoneSshError', { error: local.error }) : local.fallback ? t('phoneSshFallback', { want: v.port, port: local.port }) : local.running ? t('phoneSshOn', { port: local.port }) : t('loading'),
              local.error || local.fallback ? C.warn : C.faint,
            )
          : null,
        row(
          t('phonePort'),
          t('phonePortHint'),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            h(Input, { type: 'number', min: 1024, max: 65535, value: port, onChange: (e) => setPort(e.target.value), 'data-dsh-bots-setting': 'phonePort', style: { width: 100 } }),
            h(Btn, { size: 'sm', disabled: busy || String(v.port) === port.trim(), onClick: () => apply({ port: Number(port) }) }, t('phoneApply')),
          ),
        ),
        row(t('phoneTailscale'), t('phoneTailscaleHint'), h(Switch, { on: ts.on, disabled: busy, onChange: (on) => apply({ tailscale: on }), title: t('phoneTailscale'), 'data-dsh-bots-setting': 'phoneTailscale' })),
        ts.on
          ? ts.addresses?.length
            ? h(
                'div',
                { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
                note(t('phoneTailscaleOn', { addresses: ts.addresses.map((a) => (a.includes(':') ? `[${a}]` : a)).join(', '), port: v.port })),
                ts.error ? note(t('phoneSshError', { error: ts.error }), C.warn) : null,
                pairing && left > 0
                  ? h(
                      'div',
                      { className: 'dshb-card', 'data-dsh-bots-phone-pairing': true, style: { display: 'flex', gap: 14, alignItems: 'center' } },
                      h('div', { style: { width: 168, height: 168, flex: '0 0 auto', background: '#fff', borderRadius: 8, overflow: 'hidden' }, dangerouslySetInnerHTML: { __html: pairing.svg } }),
                      h(
                        'div',
                        { style: { display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 } },
                        h('div', { style: { fontWeight: 600, fontSize: SMALL } }, t('phonePairScan')),
                        note(t('phonePairLeft', { n: Math.floor(left / 60), s: String(left % 60).padStart(2, '0') })),
                        h('code', { style: { fontSize: TINY, color: C.muted, wordBreak: 'break-all', userSelect: 'all' } }, pairing.link),
                      ),
                    )
                  : h('div', null, h(Btn, { size: 'sm', disabled: busy, onClick: pair, 'data-dsh-bots-phone-pair': true }, t('phonePair'))),
              )
            : note(t('phoneTailscaleNone', { error: ts.error && ts.error !== 'no Tailscale address' ? ts.error : '' }), C.warn)
          : null,
        v.devices?.length
          ? h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
              h('div', { style: { fontWeight: 600, fontSize: SMALL } }, t('phoneDevices')),
              v.devices.map((d) =>
                h(
                  'div',
                  { key: d.id, 'data-dsh-bots-phone-device': d.id, style: { display: 'flex', alignItems: 'center', gap: 10 } },
                  h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { style: { fontSize: SMALL } }, d.name), note(t('phoneDeviceSeen', { paired: fmtDate(d.createdAt), seen: fmtAgo(t, d.lastSeenAt) }))),
                  h(Btn, { size: 'sm', kind: 'ghost', onClick: () => remove(d) }, t('phoneRemove')),
                ),
              ),
            )
          : null,
        push
          ? h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', gap: 6 }, 'data-dsh-bots-phone-notify': true },
              h('div', { style: { fontWeight: 600, fontSize: SMALL } }, t('phoneNotify')),
              note(t('phoneNotifyHint')),
              push.phones?.length
                ? push.phones.map((p) =>
                    h(
                      'div',
                      { key: p.id, 'data-dsh-bots-phone-notify-row': p.id, style: { display: 'flex', alignItems: 'center', gap: 10 } },
                      h(
                        'div',
                        { style: { flex: 1, minWidth: 0 } },
                        h('div', { style: { fontSize: SMALL } }, p.name),
                        p.failedAt ? note(t('phoneNotifyFailing', { since: fmtAgo(t, p.failedAt), error: p.failure ?? '' }), C.warn) : note(p.okAt ? t('phoneNotifyOk', { seen: fmtAgo(t, p.okAt) }) : t('phoneNotifyNever')),
                      ),
                      h(Btn, { size: 'sm', disabled: busy, onClick: () => testPush(p) }, t('phoneNotifyTest')),
                      h(Btn, { size: 'sm', kind: 'ghost', onClick: () => unsubscribe(p) }, t('phoneRemove')),
                    ),
                  )
                : note(t('phoneNotifyNone')),
            )
          : null,
      );
    }

    /** Task limits the Host uses when its settings do not say (lib/tickets.mjs, lib/watchdog.mjs). */
    const TICKET_DEFAULTS = { maxWorking: 4, stallMinutes: 20, archiveHours: 24 };
    const numberOr = (v, d, min) => {
      const n = Number(v);
      return str(v).trim() !== '' && Number.isFinite(n) ? Math.max(min, n) : d;
    };
    function SettingsModal({ t, catalog, onClose, toast }) {
      const [form, setForm] = useState(null);
      const [busy, setBusy] = useState(false);
      useEffect(() => {
        void getJson('settings').then((r) => r?.settings && setForm({ ...r.settings, tickets: { ...TICKET_DEFAULTS, ...(r.settings.tickets ?? {}) }, display: { botMessages: 'line', ...(r.settings.display ?? {}) } }));
      }, []);
      const set = (part, patch) => setForm((f) => ({ ...f, [part]: { ...f[part], ...patch } }));
      const models = Array.isArray(catalog?.models) ? catalog.models : [];
      const save = () => {
        setBusy(true);
        const tk = form.tickets;
        const tickets = { maxWorking: Math.round(numberOr(tk.maxWorking, TICKET_DEFAULTS.maxWorking, 1)), stallMinutes: numberOr(tk.stallMinutes, TICKET_DEFAULTS.stallMinutes, 1), archiveHours: numberOr(tk.archiveHours, TICKET_DEFAULTS.archiveHours, 0) };
        postJson('settings', { patch: { display: { botMessages: form.display.botMessages }, tickets, topics: { idleHours: Number(form.topics.idleHours) || 0, maxContextK: Number(form.topics.maxContextK) || 0 }, memory: form.memory } })
          .then((r) => {
            if (r?.ok) {
              tookSettings(r.settings);
              toast(t('settingsSaved'));
              onClose();
            } else toast(r?.reason || t('saveFailed'), 'error');
          })
          .finally(() => setBusy(false));
      };
      const row = (label, hint, control) => h('div', { style: { display: 'flex', alignItems: 'center', gap: 14 } }, h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { style: { fontWeight: 600, fontSize: SMALL } }, label), hint ? h('div', { style: { fontSize: TINY, color: C.faint, lineHeight: 1.5, marginTop: 2 } }, hint) : null), control);
      return h(
        Modal,
        {
          title: t('settingsTitle'),
          onClose,
          width: 560,
          closeLabel: t('close'),
          footer: [h(Btn, { key: 'c', kind: 'ghost', onClick: onClose }, t('cancel')), h(Btn, { key: 's', kind: 'primary', disabled: !form || busy, onClick: save, 'data-dsh-bots-settings-save': true }, t('save'))],
        },
        !form
          ? h('div', { style: { color: C.faint, fontSize: SMALL } }, t('loading'))
          : [
              h(
                Section,
                { key: 'chat', title: t('setChat') },
                row(
                  t('setBotMessages'),
                  t(`setBotMessagesHint_${form.display.botMessages}`),
                  h(
                    'div',
                    { className: 'dshb-seg', role: 'radiogroup', 'aria-label': t('setBotMessages'), 'data-dsh-bots-setting': 'botMessages' },
                    ['line', 'short', 'full'].map((v) =>
                      h('button', { key: v, type: 'button', role: 'radio', 'aria-checked': form.display.botMessages === v, 'data-active': form.display.botMessages === v, 'data-dsh-bots-bot-messages': v, onClick: () => set('display', { botMessages: v }) }, t(`botMessages_${v}`)),
                    ),
                  ),
                ),
              ),
              h(
                Section,
                { key: 'tasks', title: t('setTasks') },
                row(t('setMaxWorking'), t('setMaxWorkingHint'), h(Input, { type: 'number', min: 1, max: 32, value: form.tickets.maxWorking, onChange: (e) => set('tickets', { maxWorking: e.target.value }), 'data-dsh-bots-setting': 'maxWorking', style: { width: 90 } })),
                row(t('setStall'), t('setStallHint'), h(Input, { type: 'number', min: 1, max: 1440, value: form.tickets.stallMinutes, onChange: (e) => set('tickets', { stallMinutes: e.target.value }), 'data-dsh-bots-setting': 'stallMinutes', style: { width: 90 } })),
                row(t('setArchive'), t('setArchiveHint'), h(Input, { type: 'number', min: 0, max: 720, value: form.tickets.archiveHours, onChange: (e) => set('tickets', { archiveHours: e.target.value }), 'data-dsh-bots-setting': 'archiveHours', style: { width: 90 } })),
              ),
              h(
                Section,
                { key: 'topics', title: t('setTopics') },
                row(t('setIdle'), t('setIdleHint'), h(Input, { type: 'number', min: 0, max: 720, value: form.topics.idleHours, onChange: (e) => set('topics', { idleHours: e.target.value }), 'data-dsh-bots-setting': 'idleHours', style: { width: 90 } })),
                row(t('setContext'), t('setContextHint'), h(Input, { type: 'number', min: 0, max: 4096, value: form.topics.maxContextK, onChange: (e) => set('topics', { maxContextK: e.target.value }), 'data-dsh-bots-setting': 'maxContextK', style: { width: 90 } })),
              ),
              h(
                Section,
                { key: 'memory', title: t('setMemory') },
                row(t('setAuto'), t('setAutoHint'), h(Switch, { on: form.memory.auto, onChange: (v) => set('memory', { auto: v }), title: t('setAuto'), 'data-dsh-bots-setting': 'auto' })),
                row(
                  t('setMemoryModel'),
                  t('setMemoryModelHint'),
                  h(
                    'select',
                    {
                      className: 'dshb-input',
                      value: modelKey(form.memory.model),
                      style: { width: 230 },
                      'data-dsh-bots-setting': 'memoryModel',
                      onChange: (e) => {
                        const v = e.target.value;
                        if (!v) return set('memory', { model: null });
                        const [provider, ...rest] = v.split('::');
                        set('memory', { model: { provider, model: rest.join('::') } });
                      },
                    },
                    h('option', { value: '' }, t('botsOwnModel')),
                    form.memory.model && !models.some((m) => modelKey(m) === modelKey(form.memory.model)) ? h('option', { value: modelKey(form.memory.model) }, `${form.memory.model.provider} · ${form.memory.model.model}`) : null,
                    modelGroups(models).map((g) => h('optgroup', { key: g.name, label: g.name }, g.models.map((m) => h('option', { key: modelKey(m), value: modelKey(m) }, m.name || m.model)))),
                  ),
                ),
                row(t('setDream'), t('setDreamHint'), h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } }, h(Input, { type: 'time', value: form.memory.dreamTime, disabled: !form.memory.dream, onChange: (e) => set('memory', { dreamTime: e.target.value }), style: { width: 136 } }), h(Switch, { on: form.memory.dream, onChange: (v) => set('memory', { dream: v }), title: t('setDream'), 'data-dsh-bots-setting': 'dream' }))),
              ),
              h(PhoneSection, { key: 'phone', t, toast, row }),
            ],
      );
    }

    /** Catalog models by provider, in catalog order. */
    function modelGroups(models) {
      const groups = [];
      for (const m of models) {
        const name = m.group || m.provider;
        let g = groups.find((x) => x.name === name);
        if (!g) groups.push((g = { name, source: m.source ?? '', models: [] }));
        g.models.push(m);
      }
      return groups;
    }

    function EndpointForm({ t, value, apis, onCancel, onSaved, toast }) {
      const editing = Boolean(value?.route);
      const [f, setF] = useState(() => ({ name: value?.name ?? '', api: value?.api ?? 'openai-completions', baseURL: value?.baseURL ?? '', key: '', models: (value?.models ?? []).map((m) => m.id).join('\n') }));
      const [found, setFound] = useState(null);
      const [busy, setBusy] = useState('');
      const set = (p) => setF((x) => ({ ...x, ...p }));
      const ids = [...new Set(f.models.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean))];
      const fetchModels = () => {
        setBusy('fetch');
        postJson('models/custom/test', { api: f.api, baseURL: f.baseURL, key: f.key, ...(editing ? { route: value.route } : {}) })
          .then((r) => {
            if (r?.ok) {
              setFound(r.models);
              toast(t('fetchedN', { n: r.models.length }));
            } else toast(r?.reason || t('actionFailed'), 'error');
          })
          .finally(() => setBusy(''));
      };
      const toggle = (id, on) => set({ models: (on ? [...ids, id] : ids.filter((x) => x !== id)).join('\n') });
      const save = () => {
        setBusy('save');
        postJson('models/custom/save', { ...(editing ? { route: value.route } : {}), name: f.name, api: f.api, baseURL: f.baseURL, key: f.key, models: ids })
          .then((r) => {
            if (r?.ok) {
              toast(t('epSaved'));
              onSaved();
            } else toast(r?.reason || t('saveFailed'), 'error');
          })
          .finally(() => setBusy(''));
      };
      const valid = f.name.trim() && /^https?:\/\/\S+/.test(f.baseURL.trim()) && ids.length > 0 && (editing || f.key.trim());
      return h(
        'div',
        { className: 'dshb-card', 'data-dsh-bots-endpoint-form': value?.route ?? 'new', style: { display: 'flex', flexDirection: 'column', gap: 12 } },
        h('div', { style: { fontWeight: 700, fontSize: SMALL } }, editing ? t('editEndpoint') : t('addEndpoint')),
        h(
          'div',
          { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 } },
          h(Field, { label: t('epName'), hint: editing ? value.route : '' }, h(Input, { value: f.name, disabled: editing, maxLength: 40, placeholder: 'My gateway', onChange: (e) => set({ name: e.target.value }), 'data-dsh-bots-ep': 'name' })),
          h(Field, { label: t('epApi') }, h('select', { className: 'dshb-input', value: f.api, onChange: (e) => set({ api: e.target.value }), 'data-dsh-bots-ep': 'api' }, (apis ?? Object.keys(API_LABELS)).map((a) => h('option', { key: a, value: a }, API_LABELS[a] ?? a)))),
          h(Field, { label: t('epBase'), style: { gridColumn: '1 / -1' } }, h(Input, { value: f.baseURL, mono: true, placeholder: f.api === 'anthropic-messages' ? 'https://api.anthropic.com' : 'https://api.example.com/v1', onChange: (e) => set({ baseURL: e.target.value }), 'data-dsh-bots-ep': 'baseURL' })),
          h(Field, { label: t('epKey'), hint: t('epKeyHint'), style: { gridColumn: '1 / -1' } }, h(Input, { type: 'password', autoComplete: 'off', value: f.key, placeholder: editing ? t('epKeyKeep') : '', onChange: (e) => set({ key: e.target.value }), 'data-dsh-bots-ep': 'key' })),
        ),
        h(
          Field,
          { label: t('epModels'), hint: t('epModelsHint'), right: h(Btn, { size: 'sm', kind: 'ghost', icon: busy === 'fetch' ? h('span', { className: 'dshb-spinner' }) : Icon.download(12), disabled: busy !== '' || !/^https?:\/\//.test(f.baseURL.trim()), onClick: fetchModels, 'data-dsh-bots-ep-fetch': true }, busy === 'fetch' ? t('fetching') : t('fetchModels')) },
          found && found.length
            ? h(
                'div',
                { className: 'dshb-scroll', style: { maxHeight: 180, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 4, padding: 6, border: `1px solid ${C.border1}`, borderRadius: 9 } },
                found.map((m) => h('label', { key: m.id, style: { display: 'flex', gap: 6, alignItems: 'center', fontSize: SMALL, cursor: 'pointer', minWidth: 0 } }, h('input', { type: 'checkbox', checked: ids.includes(m.id), onChange: (e) => toggle(m.id, e.target.checked), style: { accentColor: 'var(--dsw-alias-brand-primary)' } }), h('span', { className: 'dshb-mono', style: { fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: m.name ?? m.id }, m.id))),
              )
            : null,
          h(TextArea, { rows: 3, mono: true, value: f.models, placeholder: 'gpt-5.1\ndeepseek-chat', onChange: (e) => set({ models: e.target.value }), 'data-dsh-bots-ep': 'models' }),
        ),
        h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8 } }, h(Btn, { kind: 'ghost', onClick: onCancel }, t('cancel')), h(Btn, { kind: 'primary', disabled: !valid || busy !== '', onClick: save, 'data-dsh-bots-ep-save': true }, busy === 'save' ? t('saving') : t('save'))),
      );
    }

    function ModelSourcesModal({ t, onClose, toast }) {
      const { data, reload } = useJson('models/sources');
      const [form, setForm] = useState(null);
      const [busy, setBusy] = useState('');
      const [confirm, setConfirm] = useState(null);
      const act = (path, body, ok) => {
        setBusy(path);
        return postJson(path, body)
          .then((r) => {
            if (r?.ok) {
              if (ok) toast(ok);
              void reload();
              void loadCatalog(true);
              void refreshState();
            } else toast(r?.reason || t('actionFailed'), 'error');
          })
          .finally(() => setBusy(''));
      };
      return h(
        Modal,
        { title: t('sourcesTitle'), onClose, width: 680, closeLabel: t('close') },
        h('div', { style: { fontSize: SMALL, color: C.muted, lineHeight: 1.6 } }, t('sourcesIntro')),
        data && !data.writable ? h('div', { style: { fontSize: SMALL, color: C.warn } }, t('notWritable')) : null,
        h(
          Section,
          { title: t('endpoints'), right: form ? null : h(Btn, { size: 'sm', icon: Icon.plus(12), disabled: data && !data.writable, onClick: () => setForm({}), 'data-dsh-bots-add-endpoint': true }, t('addEndpoint')) },
          form ? h(EndpointForm, { t, value: form, apis: data?.apis, toast, onCancel: () => setForm(null), onSaved: () => (setForm(null), void reload(), void loadCatalog(true)) }) : null,
          !data
            ? h('div', { style: { fontSize: SMALL, color: C.faint } }, t('loading'))
            : data.custom.length === 0 && !form
              ? h('div', { style: { fontSize: SMALL, color: C.faint } }, t('noEndpoints'))
              : data.custom.map((e) =>
                  h(
                    'div',
                    { key: e.route, className: 'dshb-card', 'data-dsh-bots-endpoint': e.route, style: { display: 'flex', alignItems: 'center', gap: 12 } },
                    h(
                      'div',
                      { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 } },
                      h('span', { style: { fontWeight: 600 } }, e.name),
                      h('span', { className: 'dshb-mono', style: { fontSize: 11.5, color: C.faint, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, `${API_LABELS[e.api] ?? e.api} · ${e.baseURL}`),
                      h('span', { style: { fontSize: TINY, color: C.muted } }, `${t('nModels', { n: e.models.length })} · ${e.keyConfigured ? t('keySet') : t('keyMissing')}`),
                    ),
                    confirm === e.route
                      ? h('span', { style: { display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: TINY, color: C.muted } }, t('epRemoveConfirm'), h(Btn, { size: 'sm', kind: 'danger', disabled: busy !== '', onClick: () => act('models/custom/delete', { route: e.route }, t('epRemoved')).then(() => setConfirm(null)) }, t('remove')), h(Btn, { size: 'sm', kind: 'ghost', onClick: () => setConfirm(null) }, t('cancel')))
                      : h('span', { style: { display: 'inline-flex', gap: 6 } }, h(Btn, { size: 'sm', kind: 'ghost', icon: Icon.edit(12), onClick: () => setForm(e) }, t('edit')), h(Btn, { size: 'sm', kind: 'ghost', icon: Icon.trash(12), onClick: () => setConfirm(e.route), 'data-dsh-bots-endpoint-remove': e.route })),
                  ),
                ),
        ),
        h(
          Section,
          { title: t('logins'), hint: t('loginsHint') },
          !data
            ? null
            : data.logins.map((l) =>
                h(
                  'div',
                  { key: l.id, className: 'dshb-card', 'data-dsh-bots-login': l.id, style: { display: 'flex', alignItems: 'center', gap: 12, opacity: l.found ? 1 : 0.7 } },
                  h(
                    'div',
                    { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 } },
                    h('span', { style: { fontWeight: 600 } }, `${l.name} · ${l.product}`),
                    h('span', { style: { fontSize: TINY, color: C.muted, lineHeight: 1.5 } }, !l.found ? t('loginNotFound') : !l.supported ? t(`loginReason_${l.reason}`) : l.connected ? t('loginConnected', { name: l.name }) : [l.account, l.plan].filter(Boolean).join(' · ')),
                    l.supported && l.found ? h('span', { style: { fontSize: TINY, color: C.faint, lineHeight: 1.5 } }, t(`loginHint_${l.id}`)) : null,
                  ),
                  l.supported && l.found
                    ? l.connected
                      ? h(Btn, { size: 'sm', kind: 'ghost', disabled: busy !== '', onClick: () => act('models/login/disconnect', { id: l.id }), 'data-dsh-bots-login-disconnect': l.id }, t('disconnect'))
                      : h(Btn, { size: 'sm', kind: 'primary', disabled: busy !== '' || (data && !data.writable), onClick: () => act('models/login/connect', { id: l.id }, t('loginReady', { name: l.product })), 'data-dsh-bots-login-connect': l.id }, t('useLogin'))
                    : null,
                ),
              ),
        ),
        // Agent programs on this computer that run a bot themselves (lib/cli-agents.mjs).
        data?.agents?.length
          ? h(
              Section,
              { title: t('agents'), hint: t('agentsHint') },
              data.agents.map((a) =>
                h(
                  'div',
                  { key: a.id, className: 'dshb-card', 'data-dsh-bots-agent': a.id, style: { display: 'flex', alignItems: 'center', gap: 12, opacity: a.found ? 1 : 0.7 } },
                  h(
                    'div',
                    { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 } },
                    h('span', { style: { fontWeight: 600 } }, `${a.name} · ${a.product}`),
                    h('span', { style: { fontSize: TINY, color: C.muted, lineHeight: 1.5 } }, !a.supported ? t('agentUnsupported') : !a.found ? t('agentMissing', { command: a.command }) : a.connected ? t('agentConnected') : t('agentFound')),
                    a.supported && a.found ? h('span', { style: { fontSize: TINY, color: C.faint, lineHeight: 1.5 } }, t(`agentHint_${a.id}`)) : null,
                  ),
                  a.supported && (a.found || a.connected)
                    ? a.connected
                      ? h(Btn, { size: 'sm', kind: 'ghost', disabled: busy !== '', onClick: () => act('models/cli/disconnect', { id: a.id }), 'data-dsh-bots-agent-disconnect': a.id }, t('disconnect'))
                      : h(Btn, { size: 'sm', kind: 'primary', disabled: busy !== '', onClick: () => act('models/cli/connect', { id: a.id }, t('loginReady', { name: a.name })), 'data-dsh-bots-agent-connect': a.id }, t('useLogin'))
                    : null,
                ),
              ),
            )
          : null,
      );
    }

    // --- new bot ----------------------------------------------------------------------------

    function NewBotModal({ t, onClose, onCreated, toast }) {
      const [persona, setPersona] = useState('researcher');
      const preset = PERSONAS.find((p) => p.id === persona) ?? PERSONAS[0];
      const [avatar, setAvatar] = useState({ kind: 'initials', color: preset.color });
      const [name, setName] = useState('');
      const [handle, setHandle] = useState('');
      const [handleTouched, setHandleTouched] = useState(false);
      const [bio, setBio] = useState(t('personaBio_researcher'));
      const [text, setText] = useState('');
      const [touched, setTouched] = useState({ avatar: false, bio: false, text: false });
      const [busy, setBusy] = useState(false);
      // The team it joins (Bots 0.16), when a team is hired.
      const [team, setTeam] = useState('');
      const teamChoices = hiredTeamsOf(langOf(t));
      const derived = handleTouched ? handle : autoHandle(name);
      const hErr = derived ? handleError(t, derived, null) : '';
      const pick = (id, p) => {
        setPersona(id);
        if (!touched.avatar) setAvatar((a) => ({ ...a, color: p.color }));
        if (!touched.bio) setBio(id === 'custom' ? '' : t(`personaBio_${id}`));
        if (!touched.text) setText('');
      };
      const personaText = touched.text ? text : persona === 'custom' ? text : t(`personaText_${persona}`, { name: name.trim() || t(`persona_${persona}`) });
      const valid = name.trim() !== '' && derived !== '' && !hErr;
      const create = () => {
        if (!valid || busy) return;
        setBusy(true);
        postJson('save', { bot: { name: name.trim(), handle: derived, bio: bio.trim(), persona: personaText, avatar, ...(team ? { team } : {}) } })
          .then((r) => {
            if (r?.ok && r.bot) {
              toast(t('created', { name: r.bot.name }));
              void refreshState().then(() => onCreated(r.bot));
              onClose();
            } else toast(r?.reason || t('saveFailed'), 'error');
          })
          .finally(() => setBusy(false));
      };
      return h(
        Modal,
        {
          title: t('newBotTitle'),
          closeLabel: t('close'),
          width: 620,
          onClose,
          footer: [
            h(Btn, { key: 'c', onClick: onClose }, t('cancel')),
            h(Btn, { key: 's', kind: 'primary', disabled: !valid || busy, onClick: create, 'data-dsh-bots-create': true }, busy ? t('creating') : t('createBot')),
          ],
        },
        h(Field, { label: t('startFrom') }, h(PersonaChips, { t, active: persona, onPick: pick })),
        h(AvatarEditor, {
          t,
          compact: true,
          avatar,
          name: name.trim() || t(`persona_${persona}`),
          onChange: (a) => {
            setAvatar(a);
            setTouched((x) => ({ ...x, avatar: true }));
          },
        }),
        h(
          'div',
          { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 } },
          h(Field, { label: t('name') }, h(Input, { value: name, autoFocus: true, placeholder: t('namePlaceholder'), maxLength: 60, onChange: (e) => setName(e.target.value), 'data-dsh-bots-field': 'new-name' })),
          h(
            Field,
            { label: t('handle'), error: hErr, hint: hErr ? '' : t('handleHint') },
            h(
              'div',
              { style: { position: 'relative' } },
              h('span', { style: { position: 'absolute', left: 10, top: 7, color: C.faint } }, '@'),
              h(Input, {
                value: derived,
                maxLength: 32,
                'data-invalid': Boolean(hErr),
                onChange: (e) => {
                  setHandleTouched(true);
                  setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                },
                style: { paddingLeft: 24 },
              }),
            ),
          ),
        ),
        h(
          Field,
          { label: t('bio') },
          h(Input, {
            value: bio,
            maxLength: 160,
            placeholder: t('bioPlaceholder'),
            onChange: (e) => {
              setBio(e.target.value);
              setTouched((x) => ({ ...x, bio: true }));
            },
          }),
        ),
        teamChoices.length ? h(Field, { label: t('teamField'), hint: t('teamFieldHint') }, h(TeamSelect, { t, value: team, teams: teamChoices, onChange: setTeam, attr: 'data-dsh-bots-new-team' })) : null,
        h(
          Field,
          { label: t('persona'), hint: t('personaHint') },
          h(TextArea, {
            rows: 6,
            value: personaText,
            placeholder: t('personaPlaceholder'),
            onChange: (e) => {
              setText(e.target.value);
              setTouched((x) => ({ ...x, text: true }));
            },
          }),
        ),
      );
    }

    // --- teams: ready-made bot teams to hire ---------------------------------------------

    /** "weekly 1,2,3,4,5 09:00" / "daily 09:00" → "Weekdays 09:00", "Every Fri 17:30". */
    function teamWhen(t, when) {
      const m = /^(daily|weekly)\s+(?:([\d,]+)\s+)?(\d{1,2}):(\d{2})$/.exec(str(when).trim());
      if (!m) return str(when);
      const time = `${m[3].padStart(2, '0')}:${m[4]}`;
      if (m[1] === 'daily') return t('teamDaily', { time });
      const days = m[2].split(',').map(Number).sort((a, b) => a - b);
      if (days.length === 7) return t('teamDaily', { time });
      if (days.join() === '1,2,3,4,5') return t('teamWeekdays', { time });
      return t('teamWeekly', { days: days.map((d) => t(`wd${d}`)).join(t('listSep')), time });
    }
    /** A member's avatar: letters from its English name, so both languages look the same. */
    const memberAvatar = (m) => ({ kind: 'initials', text: initialsOf(pick(m.name, 'en')), color: str(m.color) || COLORS[0] });
    /** The short role of a member: its bio up to the first colon ("Chief of staff: …" → "Chief of staff"). */
    function roleOf(m, lang) {
      const en = pick(m.name, 'en');
      const own = pick(m.name, lang);
      if (en && own !== en && own.startsWith(en)) return own.slice(en.length).trim();
      const bio = pick(m.bio, lang);
      const head = bio.split(/[:：]/)[0].trim();
      return head && head.length <= 24 && head !== bio ? head : bio;
    }
    /** The member's given name without the role suffix ("Atlas 幕僚长" → "Atlas"). */
    const memberName = (m, lang) => pick(m.name, 'en') || pick(m.name, lang);
    const teamCounts = (team) => ({
      skills: (team.bots ?? []).reduce((n, b) => n + (b.skills ?? []).length, 0),
      tasks: (team.bots ?? []).reduce((n, b) => n + (b.tasks ?? []).length, (team.desk ?? []).length),
    });

    function TeamCard({ t, lang, team, onHire, onDetail, busy }) {
      const members = Array.isArray(team.bots) ? team.bots : [];
      const n = teamCounts(team);
      const color = str(team.color) || C.label;
      return h(
        'div',
        { className: 'dshb-appcard dshb-teamcard', 'data-dsh-bots-team': team.id, style: { padding: 0, overflow: 'hidden', gap: 0 } },
        h('div', { style: { height: 4, background: `linear-gradient(90deg, ${color}, ${tint(color, 35)})` } }),
        h(
          'div',
          { style: { display: 'flex', flexDirection: 'column', gap: 10, padding: '14px 16px 14px', flex: 1 } },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 10 } },
            h('div', { style: { fontWeight: 700, fontSize: 15.5, flex: 1, minWidth: 0 } }, pick(team.name, lang)),
            h(
              'div',
              { style: { display: 'flex', flex: 'none' } },
              members.map((m, i) => h('span', { key: m.key, style: { marginLeft: i ? -8 : 0, display: 'inline-flex', borderRadius: '50%', boxShadow: `0 0 0 2px ${C.layer1}` } }, h(Avatar, { avatar: memberAvatar(m), name: memberName(m, lang), size: 28, title: pick(m.name, lang) }))),
            ),
          ),
          h('div', { style: { fontSize: SMALL, color: C.muted, lineHeight: 1.55, minHeight: 38 } }, pick(team.tagline, lang)),
          h(
            'div',
            { style: { display: 'flex', flexDirection: 'column', gap: 5, padding: '8px 10px', borderRadius: 10, background: C.layer2 } },
            members.map((m) =>
              h(
                'div',
                { key: m.key, style: { display: 'flex', alignItems: 'center', gap: 7, fontSize: SMALL, minWidth: 0 } },
                h('span', { style: { width: 7, height: 7, borderRadius: '50%', background: m.color, flex: 'none' } }),
                h('span', { style: { fontWeight: 600, flex: 'none' } }, memberName(m, lang)),
                team.lead === m.key ? h(LeadTag, { t, attr: m.key }) : null,
                h('span', { style: { color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, roleOf(m, lang)),
              ),
            ),
          ),
          h('div', { style: { fontSize: TINY, color: C.faint } }, t('teamCounts', { bots: members.length, skills: n.skills, tasks: n.tasks })),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 'auto' } },
            h(Btn, { kind: 'primary', icon: Icon.team(14), disabled: busy, onClick: () => onHire(team), 'data-dsh-bots-hire': team.id }, t('hireTeam')),
            h(Btn, { kind: 'ghost', onClick: () => onDetail(team), 'data-dsh-bots-team-detail': team.id }, t('teamDetails')),
          ),
        ),
      );
    }

    /**
     * A team's name, description and colour (Bots 0.17): a new team of your own (`id` empty, with the bots it starts
     * with and its lead), or one here, hired from a template (an empty name gives back the template's) or your own
     * (which can be deleted: its bots stay, in no team).
     */
    function TeamEditModal({ t, lang, id, toast, onClose }) {
      const team = id ? teamOf(id) : null;
      const template = team?.template ? teamsOf().find((x) => x.id === team.template) ?? null : null;
      const shown = (v) => (team ? pick(v, lang) : '');
      // Over a template, a value that is still the template's shows empty: saving it keeps following the template.
      const ownOnly = (v, tv) => (template && [tv?.en, tv?.zh].includes(shown(v)) ? '' : shown(v));
      const [name, setName] = useState(() => (team ? ownOnly(team.name, template?.name) : ''));
      const [tagline, setTagline] = useState(() => (team ? ownOnly(team.tagline, template?.tagline) : ''));
      const [color, setColor] = useState(() => str(team?.color) || COLORS[1]);
      const candidates = botsOf().filter((b) => b.role !== 'primary' && b.id !== store.state?.primaryId);
      const [members, setMembers] = useState([]);
      const [lead, setLead] = useState('');
      const [busy, setBusy] = useState(false);
      const [confirm, setConfirm] = useState(false);
      // Bots picked that are in another team move to this one: the person says so first, seeing which and from where.
      const [moving, setMoving] = useState(false);
      const custom = !team || Boolean(team.custom);
      const valid = custom ? name.trim() !== '' : true;
      const label = team ? pick(team.name, lang) || id : '';
      const moves = team ? [] : candidates.filter((b) => members.includes(b.id) && str(b.team));
      const toggle = (botId) => {
        setMembers((cur) => (cur.includes(botId) ? cur.filter((x) => x !== botId) : [...cur, botId]));
        if (lead === botId) setLead('');
      };
      const save = (confirmed = false) => {
        if (!valid || busy) return undefined;
        if (moves.length && !confirmed) {
          setMoving(true);
          return undefined;
        }
        setBusy(true);
        const fields = { name: name.trim(), tagline: tagline.trim(), color };
        const req = team ? postJson('teams/update', { id: team.id, ...fields }) : postJson('teams/create', { ...fields, members, ...(lead ? { lead } : {}) });
        return Promise.resolve(req)
          .then((r) => {
            if (r?.ok && r.team) {
              if (!team) toast(t('teamCreated', { team: pick(r.team.name, lang) }));
              void refreshState();
              onClose();
            } else toast(r?.reason || t('saveFailed'), 'error');
          })
          .finally(() => setBusy(false));
      };
      const remove = () =>
        Promise.resolve(postJson('teams/delete', { id: team.id })).then((r) => {
          if (r?.ok) {
            toast(t('teamDeleted', { team: label }));
            void refreshState();
            onClose();
          } else toast(r?.reason || t('saveFailed'), 'error');
        });
      if (confirm) {
        return h(Confirm, { t, title: t('deleteTeamTitle', { team: label }), body: t('deleteTeamBody', { n: (team?.members ?? []).length }), confirmLabel: t('deleteTeam'), onConfirm: remove, onClose: () => setConfirm(false) });
      }
      if (moving) {
        return h(Confirm, {
          t,
          title: t('teamMoveTitle', { n: moves.length }),
          body: h(
            'div',
            { 'data-dsh-bots-team-moves': moves.length, style: { display: 'flex', flexDirection: 'column', gap: 8 } },
            h('div', null, t('teamMoveBody', { team: name.trim() })),
            h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
              moves.map((b) =>
                h(
                  'div',
                  { key: b.id, 'data-dsh-bots-team-move': b.id, 'data-lead': b.lead || undefined, style: { display: 'flex', alignItems: 'center', gap: 8, color: C.primary } },
                  h(Avatar, { avatar: b.avatar, name: b.name || b.handle, size: 20 }),
                  h('span', { style: { fontWeight: 600, flex: 'none' } }, b.name || `@${b.handle}`),
                  h('span', { style: { color: C.muted, fontSize: SMALL, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, b.lead ? t('teamMoveLeadFrom', { team: teamNameOf(b.team, lang) }) : t('teamMoveFrom', { team: teamNameOf(b.team, lang) })),
                ),
              ),
            ),
            moves.some((b) => b.lead) ? h('div', { style: { fontSize: SMALL } }, t('teamMoveLeadNote')) : null,
          ),
          confirmLabel: t('teamMoveConfirm'),
          onConfirm: () => save(true),
          onClose: () => setMoving(false),
        });
      }
      return h(
        Modal,
        {
          title: team ? t('editTeamTitle', { team: label }) : t('newTeamTitle'),
          closeLabel: t('close'),
          width: 520,
          onClose,
          footer: [
            team && custom ? h(Btn, { key: 'd', kind: 'ghost', className: 'dshb-btn dshb-btn-ghost dshb-btn-danger', icon: Icon.trash(13), onClick: () => setConfirm(true), style: { marginRight: 'auto' }, 'data-dsh-bots-team-delete': team.id }, t('deleteTeam')) : null,
            h(Btn, { key: 'c', onClick: onClose }, t('cancel')),
            h(Btn, { key: 's', kind: 'primary', disabled: !valid || busy, onClick: () => save(), 'data-dsh-bots-team-save': team?.id ?? 'new' }, busy ? t('saving') : team ? t('save') : t('createTeam')),
          ],
        },
        h(
          Field,
          { label: t('teamName'), hint: template ? t('teamTemplateNameHint', { name: pick(template.name, lang) }) : '' },
          h(Input, { value: name, autoFocus: true, maxLength: 60, placeholder: template ? pick(template.name, lang) : t('teamNamePlaceholder'), onChange: (e) => setName(e.target.value), 'data-dsh-bots-field': 'team-name' }),
        ),
        h(
          Field,
          { label: t('teamDescription'), hint: t('teamDescriptionHint') },
          h(TextArea, { rows: 2, value: tagline, maxLength: 300, placeholder: template ? pick(template.tagline, lang) : '', onChange: (e) => setTagline(e.target.value), 'data-dsh-bots-field': 'team-tagline' }),
        ),
        h(
          Field,
          { label: t('teamColor') },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
            COLORS.map((c) => h('button', { key: c, type: 'button', className: 'dshb-swatch', 'data-active': color.toLowerCase() === c, 'data-dsh-bots-team-color': c, title: c, 'aria-label': c, onClick: () => setColor(c), style: { background: c } })),
          ),
        ),
        !team && candidates.length
          ? h(
              Field,
              { label: t('teamMembers'), hint: t('teamMembersHint') },
              h(
                'div',
                { style: { display: 'flex', flexDirection: 'column', gap: 2, maxHeight: 220, overflow: 'auto', padding: 4, borderRadius: 10, border: `1px solid ${C.border1}` } },
                candidates.map((b) =>
                  h(
                    'label',
                    { key: b.id, className: 'dshb-row', 'data-dsh-bots-team-member': b.id, style: { padding: '5px 8px', gap: 8 } },
                    h('input', { type: 'checkbox', checked: members.includes(b.id), onChange: () => toggle(b.id), style: { accentColor: 'var(--dsw-alias-brand-primary)' } }),
                    h(Avatar, { avatar: b.avatar, name: b.name || b.handle, size: 22 }),
                    h('span', { style: { fontWeight: 600, flex: 'none' } }, b.name || `@${b.handle}`),
                    h('span', { style: { color: C.faint, fontSize: TINY, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, b.team ? `@${b.handle} · ${teamNameOf(b.team, lang)}` : `@${b.handle}`),
                    // Picked from another team: it moves (its lead too, which leaves that team without one).
                    b.team && members.includes(b.id) ? h('span', { 'data-dsh-bots-team-member-moves': b.id, style: { marginLeft: 'auto', flex: 'none', color: C.warn, fontSize: TINY } }, b.lead ? t('teamMemberMovesLead') : t('teamMemberMoves')) : null,
                  ),
                ),
              ),
            )
          : null,
        !team && members.length
          ? h(
              Field,
              { label: t('teamLeadPick'), hint: t('teamLeadPickHint') },
              h(
                'select',
                { className: 'dshb-input', value: lead, onChange: (e) => setLead(e.target.value), 'data-dsh-bots-team-lead': true },
                h('option', { value: '' }, t('teamNoLead')),
                candidates.filter((b) => members.includes(b.id)).map((b) => h('option', { key: b.id, value: b.id }, b.name || `@${b.handle}`)),
              ),
            )
          : null,
      );
    }

    /** The teams here (Bots 0.17), above the templates: each with its colour, name, description and bots, to edit; and a new one. */
    function YourTeams({ t, lang, onNewTeam, onEditTeam }) {
      const here = teamsHereOf() ?? [];
      return h(
        Section,
        { title: t('yourTeams'), hint: t('yourTeamsSub'), right: onNewTeam ? h(Btn, { size: 'sm', icon: Icon.plus(13), onClick: onNewTeam, 'data-dsh-bots-team-new': true }, t('newTeam')) : null },
        here.length === 0
          ? h('div', { style: { padding: '10px 2px', color: C.faint, fontSize: SMALL } }, t('noYourTeams'))
          : h(
              'div',
              { 'data-dsh-bots-your-teams': here.length, style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 10 } },
              here.map((team) => {
                const color = str(team.color) || C.label;
                const bots = (team.members ?? []).map(botById).filter(Boolean);
                const template = team.template ? teamsOf().find((x) => x.id === team.template) : null;
                return h(
                  'div',
                  { key: team.id, className: 'dshb-appcard', 'data-dsh-bots-your-team': team.id, style: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: '12px 12px 12px 14px', borderLeft: `3px solid ${color}` } },
                  h(
                    'div',
                    { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 } },
                    h(
                      'div',
                      { style: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 } },
                      h('span', { style: { fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, pick(team.name, lang) || team.id),
                      h(Badge, { color: C.muted }, team.custom ? t('teamOwn') : t('teamFromTemplate', { name: template ? pick(template.name, lang) : team.template })),
                    ),
                    pick(team.tagline, lang) ? h('div', { style: { fontSize: SMALL, color: C.muted, lineHeight: 1.5 } }, pick(team.tagline, lang)) : null,
                    h(
                      'div',
                      { style: { display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 } },
                      h(
                        'span',
                        { style: { display: 'inline-flex' } },
                        bots.slice(0, 6).map((b, i) => h('span', { key: b.id, style: { marginLeft: i ? -6 : 0, display: 'inline-flex', borderRadius: '50%', boxShadow: `0 0 0 1.5px ${C.layer1}` } }, h(Avatar, { avatar: b.avatar, name: b.name || b.handle, size: 20, title: b.name || `@${b.handle}` }))),
                      ),
                      h('span', { style: { fontSize: TINY, color: C.faint } }, t('teamBotCount', { n: bots.length })),
                    ),
                  ),
                  h(Btn, { kind: 'ghost', size: 'sm', icon: Icon.edit(13), title: t('editTeam'), onClick: () => onEditTeam(team.id), 'data-dsh-bots-your-team-edit': team.id }),
                );
              }),
            ),
      );
    }

    /** The four teams as cards; `hero` adds the big welcome above them. Not in the hero: your teams first (Bots 0.17). */
    function TeamsGallery({ t, lang, teams, onHire, onDetail, hero, onBlank, busy, onNewTeam, onEditTeam }) {
      return h(
        'div',
        { className: 'dshb-scroll', 'data-dsh-bots-teams': hero ? 'hero' : 'list', style: { flex: 1, padding: hero ? '40px 32px 32px' : '22px 28px 28px' } },
        h(
          'div',
          { style: { maxWidth: 980, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: hero ? 26 : 18 } },
          hero
            ? h(
                'div',
                { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 10 } },
                h('span', { style: { width: 58, height: 58, borderRadius: 18, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: `linear-gradient(150deg, ${tint(C.label, 22)}, ${tint(C.label, 8)})`, color: C.label } }, h(BotsGlyph, { size: 32, active: true })),
                h('div', { style: { fontWeight: 750, fontSize: 24, letterSpacing: '-.01em' } }, t('teamsHeroTitle')),
                h('div', { style: { fontSize: FONT, color: C.muted, maxWidth: 620, lineHeight: 1.65 } }, t('teamsHeroBody')),
              )
            : h(
                'div',
                { style: { display: 'flex', alignItems: 'flex-end', gap: 12 } },
                h('div', { style: { flex: 1 } }, h('div', { style: { fontWeight: 700, fontSize: 18 } }, t('teamTemplates')), h('div', { style: { fontSize: SMALL, color: C.muted, marginTop: 3 } }, t('teamTemplatesSub'))),
              ),
          !hero && onEditTeam ? h(YourTeams, { t, lang, onNewTeam, onEditTeam }) : null,
          teams === null
            ? h('div', { style: { padding: 24, color: C.faint, fontSize: SMALL, textAlign: 'center' } }, t('loading'))
            : teams.length === 0
              ? h('div', { style: { padding: 24, color: C.faint, fontSize: SMALL, textAlign: 'center' } }, t('noTeams'))
              : h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))', gap: 14 } }, teams.map((team) => h(TeamCard, { key: team.id, t, lang, team, onHire, onDetail, busy }))),
          hero && onBlank
            ? h(
                'div',
                { style: { textAlign: 'center', fontSize: SMALL, color: C.faint } },
                t('orBlank'),
                ' ',
                h('button', { type: 'button', className: 'dshb-link', onClick: onBlank, 'data-dsh-bots-blank': true }, t('blankBot')),
              )
            : null,
        ),
      );
    }

    /** A skill chip: Harness skills tinted blue, GitHub imports outlined; missing ones struck through. */
    function SkillChip({ t, skill }) {
      const dsh = skill.source === 'dsh';
      const off = skill.available === false;
      return h(
        'span',
        {
          'data-dsh-bots-team-skill': skill.name,
          'data-source': skill.source,
          'data-available': !off,
          title: off ? t('skillNotInstalled') : dsh ? t('srcHarnessHint') : `GitHub · ${str(skill.repo)}`,
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            height: 22,
            padding: '0 8px',
            borderRadius: 6,
            fontSize: TINY,
            fontFamily: 'var(--dsh-code-font, ui-monospace, SFMono-Regular, Menlo, monospace)',
            whiteSpace: 'nowrap',
            color: off ? C.faint : dsh ? '#2563eb' : C.primary,
            background: off ? 'transparent' : dsh ? 'rgba(37,99,235,.09)' : C.layer1,
            border: `1px ${off ? 'dashed' : 'solid'} ${off ? C.border : dsh ? 'rgba(37,99,235,.25)' : C.border}`,
            textDecoration: off ? 'line-through' : 'none',
          },
        },
        dsh ? Icon.layers(10) : Icon.github(10),
        skill.name,
      );
    }

    /** A label column and wrapping chips that stay aligned under each other. */
    const chipRow = (label, ...chips) =>
      h(
        'div',
        { style: { display: 'flex', alignItems: 'flex-start', gap: 6 } },
        h('span', { style: { fontSize: TINY, color: C.faint, width: 36, flex: 'none', lineHeight: '22px' } }, label),
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', flex: 1, minWidth: 0 } }, chips),
      );
    /** A routine chip: a scheduled task's title and when it runs. */
    const routineChip = (t, lang, task, i) =>
      h(
        'span',
        { key: i, 'data-dsh-bots-team-task': true, style: { display: 'inline-flex', alignItems: 'center', gap: 5, height: 22, padding: '0 8px', borderRadius: 6, fontSize: TINY, background: tint(C.label, 8), color: C.primary } },
        Icon.clock(10),
        h('span', { style: { fontWeight: 600 } }, pick(task.title, lang)),
        h('span', { style: { color: C.muted } }, teamWhen(t, task.when)),
      );
    /**
     * Who hands out a team's work: the dispatcher you have (`desk`), or the Atlas hiring makes when
     * there is none, with the routine the team gives it.
     */
    function TeamDeskRow({ t, lang, team, desk }) {
      const routine = Array.isArray(team.desk) ? team.desk : [];
      return h(
        'div',
        { className: 'dshb-card', 'data-dsh-bots-team-desk': desk?.id ?? 'new', style: { display: 'flex', gap: 12, alignItems: 'flex-start', background: tint(C.label, 6) } },
        h(Avatar, { avatar: desk?.avatar ?? { kind: 'initials', text: 'AT', color: '#7c5cff' }, name: desk?.name ?? 'Atlas', size: 40, ring: true }),
        h(
          'div',
          { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 7 } },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
            h('span', { style: { fontWeight: 700 } }, desk?.name ?? 'Atlas'),
            h(Badge, { color: '#d99a00' }, Icon.crown(10), t('dispatcher')),
          ),
          h('div', { style: { fontSize: SMALL, color: C.muted, lineHeight: 1.55 } }, desk ? t('teamDesk') : t('teamDeskNew')),
          routine.length ? chipRow(t('teamTasks'), routine.map((task, i) => routineChip(t, lang, task, i))) : null,
        ),
      );
    }
    function TeamDetailModal({ t, lang, team, desk, onClose, onHire, entries }) {
      const members = Array.isArray(team.bots) ? team.bots : [];
      const appName = (id) => {
        const e = (entries ?? []).find((x) => x.id === id);
        return e ? pick(e.name, lang) : id;
      };
      return h(
        Modal,
        {
          title: pick(team.name, lang),
          closeLabel: t('close'),
          width: 760,
          onClose,
          footer: [
            h('span', { key: 'p', style: { flex: 1 } }),
            h(Btn, { key: 'c', onClick: onClose }, t('cancel')),
            h(Btn, { key: 'h', kind: 'primary', icon: Icon.team(14), onClick: () => onHire(team), 'data-dsh-bots-hire-modal': team.id }, t('hireTeam')),
          ],
        },
        h('div', { 'data-dsh-bots-team-modal': team.id, style: { fontSize: FONT, color: C.muted, lineHeight: 1.65 } }, pick(team.description, lang)),
        h(
          'div',
          { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
          h(TeamDeskRow, { t, lang, team, desk }),
          members.map((m) =>
            h(
              'div',
              { key: m.key, className: 'dshb-card', 'data-dsh-bots-member': m.key, style: { display: 'flex', gap: 12, alignItems: 'flex-start' } },
              h(Avatar, { avatar: memberAvatar(m), name: memberName(m, lang), size: 40 }),
              h(
                'div',
                { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 7 } },
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
                  h('span', { style: { fontWeight: 700 } }, pick(m.name, lang)),
                  team.lead === m.key ? h(LeadTag, { t, attr: m.key }) : null,
                  h('span', { className: 'dshb-mono', style: { fontSize: TINY, color: C.faint } }, `@${m.handle}`),
                ),
                h('div', { style: { fontSize: SMALL, color: C.muted, lineHeight: 1.55 } }, pick(m.bio, lang)),
                (m.skills ?? []).length ? chipRow(t('tab_skills'), m.skills.map((s) => h(SkillChip, { key: `${s.source}:${s.name}`, t, skill: s }))) : null,
                (m.apps ?? []).length
                  ? chipRow(
                      t('tab_apps'),
                      m.apps.map((a) =>
                        h(
                          'span',
                          // The team has this app already (Bots 0.23): hiring connects to it; else its key is filled in later.
                          { key: a.id, 'data-dsh-bots-team-app': a.id, 'data-added': a.added || undefined, title: a.available === false ? t('appNotInCatalog') : a.added ? t('appAddedAlready') : t('appKeyLater'), style: { display: 'inline-flex', alignItems: 'center', gap: 4, height: 22, padding: '0 8px', borderRadius: 6, fontSize: TINY, border: `1px solid ${C.border}`, color: a.available === false ? C.faint : C.primary, textDecoration: a.available === false ? 'line-through' : 'none' } },
                          a.added ? h('span', { style: { color: C.ok, display: 'inline-flex' } }, Icon.check(10)) : Icon.puzzle(10),
                          appName(a.id),
                        ),
                      ),
                      m.apps.some((a) => a.available !== false && !a.added) ? h('span', { key: 'later', style: { fontSize: TINY, color: C.faint } }, t('appKeyLater')) : null,
                    )
                  : null,
                (m.tasks ?? []).length ? chipRow(t('teamTasks'), m.tasks.map((task, i) => routineChip(t, lang, task, i))) : null,
              ),
            ),
          ),
        ),
        h(
          'div',
          { style: { display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: TINY, color: C.faint } },
          h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 5 } }, h(SkillChip, { t, skill: { name: 'harness', source: 'dsh', available: true } }), t('legendHarness')),
          h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 5 } }, h(SkillChip, { t, skill: { name: 'github', source: 'import', available: true } }), t('legendGithub')),
          h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 5 } }, h(SkillChip, { t, skill: { name: 'missing', source: 'dsh', available: false } }), t('legendMissing')),
        ),
      );
    }
    /**
     * Hiring a team: confirm (only when a roster exists), then a progress state,
     * then what was created, skipped and still needs keys, with the kickoff.
     */
    function HireModal({ t, lang, hire, setHire, onDone, onOpenBot, onOpenApps, toast, catalog }) {
      const { team, phase, result } = hire;
      const [sending, setSending] = useState(false);
      const close = () => setHire(null);
      const go = () => {
        setHire({ ...hire, phase: 'busy' });
        postJson('teams/hire', { id: team.id, lang })
          .then((r) => {
            if (r?.ok) {
              setHire({ ...hire, phase: 'done', result: r });
              void refreshState();
            } else setHire({ ...hire, phase: 'error', error: r?.reason || t('hireFailed') });
          })
          .catch(() => setHire({ ...hire, phase: 'error', error: t('hireFailed') }));
      };
      useEffect(() => {
        if (phase === 'start') go();
      }, [phase]);
      if (phase === 'confirm')
        return h(
          Modal,
          {
            title: t('hireTitle', { name: pick(team.name, lang) }),
            closeLabel: t('close'),
            width: 460,
            onClose: close,
            footer: [h(Btn, { key: 'c', onClick: close }, t('cancel')), h(Btn, { key: 'h', kind: 'primary', icon: Icon.team(14), onClick: go, 'data-dsh-bots-hire-go': true }, t('hireTeam'))],
          },
          h('div', { style: { fontSize: FONT, color: C.muted, lineHeight: 1.6 } }, t('hireConfirmBody', { n: (team.bots ?? []).length })),
        );
      if (phase === 'busy' || phase === 'start')
        return h(
          Modal,
          { title: t('hireTitle', { name: pick(team.name, lang) }), closeLabel: t('close'), width: 460, onClose: () => {} },
          h(
            'div',
            { 'data-dsh-bots-hiring': true, style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, padding: '18px 0 8px', textAlign: 'center' } },
            h('div', { style: { display: 'flex' } }, (team.bots ?? []).map((m, i) => h('span', { key: m.key, style: { marginLeft: i ? -10 : 0, display: 'inline-flex', borderRadius: '50%', boxShadow: `0 0 0 3px ${C.layer1}`, animation: `dshb-blink 1.4s ${i * 0.18}s infinite` } }, h(Avatar, { avatar: memberAvatar(m), name: memberName(m, lang), size: 40 })))),
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 } }, h('span', { className: 'dshb-spinner' }), t('hiring')),
            h('div', { style: { fontSize: SMALL, color: C.faint } }, t('hiringHint')),
          ),
        );
      if (phase === 'error')
        return h(
          Modal,
          { title: t('hireTitle', { name: pick(team.name, lang) }), closeLabel: t('close'), width: 460, onClose: close, footer: [h(Btn, { key: 'c', onClick: close }, t('close')), h(Btn, { key: 'r', kind: 'primary', onClick: go }, t('retry'))] },
          h('div', { style: { color: C.error, fontSize: SMALL } }, hire.error),
        );
      // done
      const r = result ?? {};
      const made = (Array.isArray(r.bots) ? r.bots : []).map((b) => botById(b.id) ?? b);
      // The kickoff goes to the dispatcher: the one you had, or the one this hire made.
      const lead = botById(r.dispatcherId) ?? made.find((b) => b.id === r.dispatcherId) ?? null;
      const skipped = Array.isArray(r.skipped) ? r.skipped : [];
      const entries = Array.isArray(catalog?.templates) ? catalog.templates : [];
      // Each app of the team the new bots use that still needs a key: once, with who uses it (Bots 0.23).
      const needKeys = [];
      for (const b of made) {
        for (const app of b.apps ?? []) {
          const entry = entries.find((e) => e.id === app.template);
          const issue = str(b.appIssues?.[app.id]);
          if (!issue && !(entry && missingFields(entry, valuesFor(entry, app)).length)) continue;
          const seen = needKeys.find((x) => x.app.id === app.id);
          if (seen) seen.bots.push(b);
          else needKeys.push({ bots: [b], app, name: appLabel(app, entry, lang) });
        }
      }
      const byKind = ['skill', 'app', 'schedule'].map((k) => [k, skipped.filter((x) => x.kind === k)]).filter(([, list]) => list.length);
      const kickoff = () => {
        if (!lead || sending) return;
        setSending(true);
        postJson('send', { to: lead.id, text: str(r.kickoff) })
          .then((x) => {
            if (x?.ok) {
              close();
              onDone(lead.id, 'chat');
              void refreshState();
            } else toast(x?.reason || t('sendFailed'), 'error');
          })
          .finally(() => setSending(false));
      };
      return h(
        Modal,
        {
          title: t('hiredTitle', { name: pick(team.name, lang) }),
          closeLabel: t('close'),
          width: 600,
          onClose: () => {
            close();
            if (lead) onDone(lead.id, 'chat');
          },
          footer: [
            h(Btn, { key: 'l', onClick: () => (close(), lead && onDone(lead.id, 'chat')), 'data-dsh-bots-later': true }, t('later')),
            lead ? h(Btn, { key: 'k', kind: 'primary', icon: Icon.send(13), disabled: sending, onClick: kickoff, 'data-dsh-bots-kickoff': lead.id }, t('sendKickoff', { name: str(lead.name).split(/\s+/)[0] || lead.name })) : null,
          ],
        },
        h(
          'div',
          { 'data-dsh-bots-hired': r.team ?? true, style: { display: 'flex', flexDirection: 'column', gap: 8 } },
          h('div', { style: { fontSize: SMALL, fontWeight: 700, color: C.muted } }, t('hiredBots', { n: made.length })),
          h(
            'div',
            { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
            made.map((b) =>
              h(
                'span',
                { key: b.id, className: 'dshb-chip', style: { height: 32, paddingLeft: 4, cursor: 'default', color: C.primary } },
                h(Avatar, { avatar: b.avatar, name: b.name, size: 24 }),
                h('span', { style: { fontWeight: 600 } }, b.name),
                b.id === r.dispatcherId ? h('span', { style: { color: '#f5b301', display: 'inline-flex' } }, Icon.crown(10)) : null,
              ),
            ),
          ),
        ),
        r.kickoff
          ? h(
              'div',
              { style: { padding: '10px 12px', borderRadius: 10, background: tint(C.label, 8), fontSize: SMALL, lineHeight: 1.6 } },
              h('div', { style: { fontSize: TINY, fontWeight: 700, color: C.label, marginBottom: 3 } }, t('kickoffLabel')),
              str(r.kickoff),
            )
          : null,
        needKeys.length
          ? h(
              'div',
              { 'data-dsh-bots-need-keys': needKeys.length, style: { display: 'flex', flexDirection: 'column', gap: 6 } },
              h('div', { style: { fontSize: SMALL, fontWeight: 700, color: C.muted } }, t('needKeysTitle')),
              needKeys.map((x) =>
                h(
                  'div',
                  { key: x.app.id ?? x.app.serverName, style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: SMALL } },
                  h('span', { style: { color: '#d97706', display: 'inline-flex' } }, Icon.alert(13)),
                  h('span', { style: { fontWeight: 600 } }, x.name),
                  h('span', { style: { color: C.faint } }, '·'),
                  h('span', { style: { color: C.muted } }, x.bots.map((b) => b.name).join(t('listSep'))),
                  h('span', { style: { flex: 1 } }),
                  h('button', { type: 'button', className: 'dshb-link', style: { fontSize: SMALL }, onClick: () => (close(), onOpenApps(x.app.id)), 'data-dsh-bots-fill-key': x.app.id }, t('fillKey')),
                ),
              ),
            )
          : null,
        byKind.length
          ? h(
              'details',
              { 'data-dsh-bots-skipped': skipped.length, style: { fontSize: SMALL, color: C.muted } },
              h('summary', { style: { cursor: 'pointer', userSelect: 'none', fontWeight: 600 } }, t('skippedTitle', { n: skipped.length })),
              byKind.map(([kind, list]) =>
                h(
                  'div',
                  { key: kind, style: { marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 } },
                  h('div', { style: { fontSize: TINY, fontWeight: 700, color: C.faint } }, t(`skippedKind_${kind}`)),
                  list.map((x, i) =>
                    h(
                      'div',
                      { key: i, style: { display: 'flex', gap: 8, fontSize: TINY, minWidth: 0 } },
                      h('span', { className: 'dshb-mono', style: { fontWeight: 600, color: C.primary, flex: 'none' } }, x.name),
                      h('span', { style: { color: C.faint, flex: 'none' } }, `@${x.bot}`),
                      h('span', { style: { color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: x.reason }, x.reason || (kind === 'skill' ? t('skillNotInstalledShort') : kind === 'app' ? t('appNotInCatalog') : '')),
                    ),
                  ),
                ),
              ),
            )
          : null,
      );
    }

    // --- the panel ----------------------------------------------------------------------------

    function BotsPanel(props) {
      const t = typeof props.t === 'function' ? props.t : fallbackT;
      const env = props.env ?? nullEnv;
      const s = useStore();
      const catalog = useCatalog();
      const teams = useLoaded('teams', 'teams');
      const lang = langOf(t);
      const [selected, setSelected] = useState(null);
      const [view, setView] = useState(null); // null = teams hero when the roster is (nearly) empty, else the bot
      const [tab, setTab] = useState('chat');
      const [creating, setCreating] = useState(false);
      const [detail, setDetail] = useState(null); // a team shown in the detail modal
      const [hire, setHire] = useState(null); // {team, phase: confirm|start|busy|done|error, primary, result?}
      const [teamEdit, setTeamEdit] = useState(null); // {id} a team whose name, description and colour are edited; {} a new one (Bots 0.17)
      const [settings, setSettings] = useState(false);
      const [preview, setPreview] = useState(null);
      const [ticketId, setTicketId] = useState(null); // the task shown in the Tasks view
      const [needId, setNeedId] = useState(null); // the request shown in the Requests view
      const [tasksBot, setTasksBot] = useState(''); // the Tasks view's bot filter when another view asked for it
      const [focusApp, setFocusApp] = useState(null); // an app whose form the Apps view opens (Bots 0.23)
      const [noticeGone, setNoticeGone] = useState(false);
      const [leadsGone, setLeadsGone] = useState(false);
      const [offersGone, setOffersGone] = useState([]);
      const [toast, showToast] = useToast();
      const seenNav = useRef(0);
      const bots = Array.isArray(s.state?.bots) ? s.state.bots : [];
      const primaryId = s.state?.primaryId ?? bots.find((b) => b.role === 'primary')?.id ?? null;
      // The dispatcher Bots seeded speaks the panel's language until you edit its words (Bots 0.26.1).
      const deskLangs = Array.isArray(s.state?.deskLangs) ? s.state.deskLangs : [];
      const deskOff = deskLangs.some((l) => l !== lang);
      useEffect(() => {
        if (deskOff) void postJson('desk/language', { lang }).then((r) => r?.changed && refreshState());
      }, [deskOff, lang]);
      // Another seat (a badge, a tool card, a task card) asked for a bot, a view or a task.
      useEffect(() => {
        if (s.nav.tick === seenNav.current) return;
        seenNav.current = s.nav.tick;
        if (s.nav.view === 'tasks') {
          setView('tasks');
          setTicketId(s.nav.ticket ?? null);
          setTasksBot(s.nav.ticket ? '' : (s.nav.botId ?? ''));
        } else if (s.nav.view === 'needs') {
          setView('needs');
          setNeedId(s.nav.ticket ?? null);
        } else if (s.nav.view === 'activity') setView('activity');
        else if (s.nav.botId) {
          setSelected(s.nav.botId);
          setView('bot');
        }
      }, [s.nav.tick]);
      const current = bots.find((b) => b.id === selected) ?? bots.find((b) => b.id === primaryId) ?? bots[0] ?? null;
      const shownView = view ?? (s.state && bots.length <= 1 && !bots.some((b) => b.team) ? 'hero' : 'bot');
      useEffect(() => setPreview(null), [shownView, current?.id, tab, ticketId, needId]);
      useEffect(() => {
        if (!s.state?.localArtifacts) setPreview((p) => p?.page?.local ? null : p);
      }, [s.state?.localArtifacts]);
      /** Start hiring: straight away on an empty roster or from the details, else confirm. */
      const startHire = (team, fromDetail = false) => {
        setDetail(null);
        const real = bots.filter((b) => !(b.role === 'primary' && bots.length === 1 && !b.team && (b.skills ?? []).length === 0));
        setHire({ team, phase: real.length === 0 || fromDetail ? 'start' : 'confirm' });
      };
      const openBotTab = (id, tabId) => {
        setSelected(id);
        setView('bot');
        setTab(tabId);
      };
      /** The team's apps, with one app's form open when `appId` is given. */
      const openApps = (appId) => {
        setView('apps');
        setFocusApp(appId ?? null);
      };
      const workspaceFiles = env.workspaceFiles?.();
      const env2 = {
        ...env,
        workspaceOwner: preview?.owner,
        setWorkspace: workspaceFiles || s.state?.localArtifacts || s.state?.apps?.some((a) => a.template === 'open-agent-artifacts') ? setPreview : null,
        notify: showToast,
        openBot: (bot) =>
          Promise.resolve(env.openBot(bot)).then((ok) => {
            if (ok === false) showToast(t('openFailed'), 'error');
          }),
      };
      let main;
      if (!s.state) {
        main = h('div', { style: { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.faint, fontSize: SMALL } }, s.failed ? t('unavailable') : t('loading'));
      } else if (shownView === 'needs') {
        const toTask = (id) => {
          setView('tasks');
          setTasksBot('');
          setTicketId(id ?? null);
        };
        main = needId
          ? h(NeedDetail, { key: needId, t, id: needId, bots, primaryId, env: env2, toast: showToast, onBack: () => setNeedId(null), onOpenTask: toTask })
          : h(NeedsView, { t, bots, primaryId, env: env2, toast: showToast, onOpen: setNeedId, onTasks: () => toTask(null) });
      } else if (shownView === 'tasks') {
        main = ticketId ? h(TicketDetail, { key: ticketId, t, id: ticketId, env: env2, toast: showToast, onBack: () => setTicketId(null) }) : h(TasksView, { t, bots, focusBot: tasksBot, onOpen: setTicketId });
      } else if (shownView === 'activity') {
        main = h(ActivityView, { t, bots });
      } else if (shownView === 'usage') {
        main = h(UsageView, { t, bots });
      } else if (shownView === 'memory') {
        main = h(TeamMemoryView, { t, toast: showToast, onSettings: () => setSettings(true) });
      } else if (shownView === 'apps') {
        main = h(AppsView, { t, toast: showToast, catalog, bots, focusApp, onFocused: () => setFocusApp(null) });
      } else if (shownView === 'hero' || shownView === 'teams' || !current) {
        main = h(TeamsGallery, { t, lang, teams, hero: shownView !== 'teams', onHire: (team) => startHire(team), onDetail: (team) => setDetail(team), onBlank: () => setCreating(true), busy: Boolean(hire), onNewTeam: () => setTeamEdit({}), onEditTeam: (id) => setTeamEdit({ id }) });
      } else {
        main = h(BotDetail, { t, bot: current, bots, primaryId, env: env2, toast: showToast, catalog, tab, setTab, onDeleted: () => setSelected(null), onSettings: () => setSettings(true), onOpenApps: () => openApps() });
      }
      return h(
        'div',
        { className: 'dshb', 'data-dsh-bots-panel': true, style: { position: 'relative', display: 'flex', height: '100%', minHeight: 0, width: '100%', background: C.base, overflow: 'hidden' } },
        h(Style),
        h(Rail, {
          t,
          bots,
          primaryId,
          selected: current?.id ?? null,
          view: shownView,
          messageCount: s.state?.messageCount,
          onSelect: (id) => {
            setSelected(id);
            setView('bot');
          },
          onNew: () => setCreating(true),
          onNewTeam: () => setTeamEdit({}),
          onEditTeam: (id) => setTeamEdit({ id }),
          onTeams: () => setView('teams'),
          onActivity: () => setView('activity'),
          onUsage: () => setView('usage'),
          onMemory: () => setView('memory'),
          onApps: () => openApps(),
          appCount: (Array.isArray(s.state?.apps) ? s.state.apps.length : 0) + (s.state?.openArtifacts ? 1 : 0),
          onSettings: () => setSettings(true),
          teamNotes: s.state?.teamNotes ?? 0,
          onTasks: () => {
            setView('tasks');
            setTicketId(null);
            setTasksBot('');
          },
          attention: Array.isArray(s.state?.attention) ? s.state.attention.length : 0,
          openTasks: bots.reduce((n, b) => n + openTaskCount(b), 0),
          onNeeds: () => {
            setView('needs');
            setNeedId(null);
          },
          needCounts: s.state?.needs ?? {},
        }),
        h(
          'div',
          { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', minHeight: 0, container: 'dshb-content / inline-size' } },
          hostVersion(s.state) && hostVersion(s.state) !== BOTS_VERSION ? h(VersionBanner, { t, server: hostVersion(s.state) }) : null,
          !noticeGone && routerNotice.pending(s.state)
            ? h(RouterNoticeBanner, {
                t,
                onOpenDispatcher: primaryId ? () => openBotTab(primaryId, 'profile') : null,
                onDismiss: () => {
                  setNoticeGone(true);
                  void Promise.resolve(routerNotice.dismiss()).then(() => refreshState());
                },
              })
            : null,
          (() => {
            const offer = (Array.isArray(s.state?.leadOffers) ? s.state.leadOffers : []).find((o) => o?.team && o.lead && !offersGone.includes(o.team));
            return offer
              ? h(LeadOfferBanner, {
                  key: `offer-${offer.team}`,
                  t,
                  offer,
                  onDone: () => {
                    setOffersGone((g) => [...g, offer.team]);
                    void refreshState();
                  },
                  toast: showToast,
                })
              : null;
          })(),
          !leadsGone && (s.state?.oldLeads ?? []).length
            ? h(OldLeadsBanner, {
                t,
                leads: s.state.oldLeads,
                desk: bots.find((b) => b.id === primaryId) ?? null,
                onDone: () => {
                  setLeadsGone(true);
                  void refreshState();
                },
                toast: showToast,
              })
            : null,
          h('div', { className: 'dshb-preview-layout' },
            h('div', { className: 'dshb-preview-main' }, main),
            preview?.page ? ((preview.page.local ? s.state?.localArtifacts : oaaOrigin(preview.page.url)) ? h(preview.page.local ? LocalArtifact : ArtifactView, {
              key: preview.page.url, t, page: preview.page, composer: preview.composer, target: preview.target, notify: showToast,
              onBack: () => setPreview({ ...preview, page: null }), onClose: () => setPreview(null),
            }) : null) : preview && (workspaceFiles || (s.state?.localArtifacts || preview.pages.length) && !preview.path) ? h(FilePreview, { key: JSON.stringify([preview.target, preview.f.sessionId, preview.path, preview.f.seq, preview.f.index]), t, files: workspaceFiles, preview, onSelect: setPreview, onClose: () => setPreview(null), env: env2 }) : null,
          ),
        ),
        creating
          ? h(NewBotModal, {
              t,
              toast: showToast,
              onClose: () => setCreating(false),
              onCreated: (bot) => {
                setSelected(bot.id);
                setView('bot');
                setTab('profile');
              },
            })
          : null,
        detail
          ? h(TeamDetailModal, { t, lang, team: detail, desk: bots.find((b) => b.id === primaryId) ?? null, entries: catalog?.templates, onClose: () => setDetail(null), onHire: (team) => startHire(team, true) })
          : null,
        hire ? h(HireModal, { t, lang, hire, setHire, toast: showToast, catalog, onDone: openBotTab, onOpenBot: openBotTab, onOpenApps: openApps }) : null,
        settings ? h(SettingsModal, { t, catalog, toast: showToast, onClose: () => setSettings(false) }) : null,
        teamEdit ? h(TeamEditModal, { key: teamEdit.id ?? 'new', t, lang, id: teamEdit.id ?? '', toast: showToast, onClose: () => setTeamEdit(null) }) : null,
        h(Toast, { toast }),
      );
    }
    const nullEnv = { canOpen: () => false, openBot: () => false, openSession: () => false, openPanel: () => false };

    // --- tool views in the conversation -----------------------------------------------------

    function parseArgs(block) {
      const raw = block?.argsRaw ?? block?.call?.argsRaw;
      if (typeof raw === 'string' && raw !== '') {
        try {
          return JSON.parse(raw);
        } catch {
          // Partial JSON while the call streams: pull out whole string fields.
          const out = {};
          const re = /"(\w+)"\s*:\s*"((?:[^"\\]|\\.)*)("?)/g;
          let m;
          while ((m = re.exec(raw))) {
            try {
              out[m[1]] = JSON.parse(`"${m[2]}${m[2].endsWith('\\') && !m[2].endsWith('\\\\') ? '\\' : ''}"`);
            } catch {
              out[m[1]] = m[2];
            }
          }
          return out;
        }
      }
      const args = block?.args ?? block?.call?.args;
      if (args && typeof args === 'object') {
        try {
          return typeof args.toJSON === 'function' ? args.toJSON() : { ...args };
        } catch {
          return {};
        }
      }
      return {};
    }
    function resultText(block) {
      const content = block?.content;
      if (typeof content === 'string') return content.trim();
      return (Array.isArray(content) ? content : [])
        .filter((b) => b && b.type === 'text' && typeof b.text === 'string')
        .map((b) => b.text)
        .join('\n')
        .trim();
    }
    /** A face from meta, else the live store, else a placeholder from the reference. */
    function faceOf(metaFace, ref) {
      const live = (metaFace?.id && botById(metaFace.id)) || findBot(ref);
      if (live) return live;
      if (metaFace && typeof metaFace === 'object') return metaFace;
      if (!ref) return null;
      return { id: '', name: str(ref).replace(/^@/, ''), handle: str(ref).replace(/^@/, ''), avatar: null };
    }

    function ToolShell({ t, phase, block, title, children, env, face, right }) {
      const settled = phase === 'result';
      const err = settled && block?.isError;
      return h(
        'div',
        { className: 'dshb', 'data-dsh-bots-call': block?.callId ?? true, style: { display: 'flex', flexDirection: 'column', gap: 6, padding: '6px 0 4px', fontSize: FONT, color: C.primary, minWidth: 0 } },
        h(Style),
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 7, fontSize: SMALL, color: C.muted, minWidth: 0 } },
          h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6, color: err ? C.error : settled ? C.label : C.faint, fontWeight: 600, flex: 'none' } }, h(BotsGlyph, { size: 14, active: settled && !err }), title),
          right ?? null,
          !settled ? h('span', { style: { color: C.faint, fontStyle: 'italic' } }, t(phase === 'preparing' ? 'preparing' : 'running')) : null,
          face?.id && env?.canPanel?.() ? h('button', { type: 'button', className: 'dshb-link', style: { marginLeft: 'auto', fontSize: TINY }, onClick: () => env.showBot(face.id) }, t('viewInBots')) : null,
        ),
        children,
        err ? h('div', { style: { fontSize: SMALL, color: C.error, whiteSpace: 'pre-wrap', wordBreak: 'break-word' } }, resultText(block) || t('failed')) : null,
      );
    }
    const FaceLine = ({ face, size = 20, sub }) =>
      face
        ? h(
            'span',
            { style: { display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 } },
            h(Avatar, { avatar: face.avatar, name: face.name || face.handle, size }),
            h('span', { style: { fontWeight: 600, color: C.primary, whiteSpace: 'nowrap' } }, face.name || face.handle),
            face.handle ? h('span', { style: { color: C.faint, fontSize: TINY } }, `@${face.handle}`) : null,
            sub ? h('span', { style: { color: C.faint, fontSize: TINY } }, sub) : null,
          )
        : null;

    function SendMessageView(props) {
      const t = typeof props.t === 'function' ? props.t : fallbackT;
      useStore();
      const { phase, block } = props;
      const args = parseArgs(block);
      const meta = block?.meta && typeof block.meta === 'object' ? block.meta : {};
      const to = faceOf(meta.to, args.to);
      const from = meta.from ? faceOf(meta.from) : null;
      const delivered = phase === 'result' && !block?.isError;
      // A delegation opens (or adds to) a task; a worker's message to whoever asked is a report with a status.
      const ref = meta.ticket && typeof meta.ticket === 'object' ? meta.ticket : null;
      const ticketId = typeof meta.ticket === 'string' ? meta.ticket : typeof ref?.id === 'string' ? ref.id : typeof args.ticket === 'string' ? args.ticket : '';
      const report = REPORT_STATUSES.includes(args.status) ? args.status : '';
      const showTicket = (id) => (typeof props.env?.showTicket === 'function' ? props.env.showTicket(id) : openTicket(id));
      return h(
        ToolShell,
        { t, phase, block, title: report ? t('toolReport') : t('toolSend'), env: props.env, face: to },
        h(
          'div',
          { 'data-dsh-bots-dm': true, style: { border: `1px solid ${C.border1}`, borderRadius: 12, background: C.layer1, padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: 6, maxWidth: 640 } },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: SMALL, minWidth: 0, flexWrap: 'wrap' } },
            from ? h(FaceLine, { face: from, size: 18 }) : null,
            h('span', { style: { color: C.faint, display: 'inline-flex' } }, Icon.arrow(12)),
            to ? h(FaceLine, { face: to, size: 18 }) : h('span', { style: { color: C.faint } }, report ? t('requesterShort') : '…'),
            report ? h(ReportChip, { t, status: report }) : null,
            delivered ? h('span', { style: { marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 4, color: C.ok, fontSize: TINY } }, Icon.check(11), t('delivered')) : null,
          ),
          ticketId && !report ? h(TaskCard, { t, id: ticketId, botId: to?.id, face: to, title: str(ref?.title) || firstLine(args.text), stage: typeof meta.stage === 'string' ? meta.stage : ref?.stage, onOpen: showTicket }) : null,
          args.text ? h(Clamp, { t, text: args.text, lines: 5, style: { fontSize: SMALL, color: C.primary } }) : null,
          ticketId && report ? h('button', { type: 'button', className: 'dshb-link', 'data-dsh-bots-report-task': ticketId, onClick: () => showTicket(ticketId), style: { fontSize: TINY, alignSelf: 'flex-start' } }, t('openTask')) : null,
        ),
      );
    }

    function BotChangeView(props) {
      const t = typeof props.t === 'function' ? props.t : fallbackT;
      useStore();
      const { phase, block, tool } = props;
      const args = parseArgs(block);
      const meta = block?.meta && typeof block.meta === 'object' ? block.meta : {};
      let face = faceOf(meta.bot, tool === 'bot_create' ? null : args.bot);
      if (!face && tool === 'bot_create' && args.name) face = { id: '', name: args.name, handle: args.handle || slugify(args.name), avatar: { kind: 'initials', ...(args.initials ? { text: args.initials } : {}), color: args.color || COLORS[0] }, bio: args.bio };
      const changes = [];
      if (tool === 'bot_update') {
        for (const k of ['name', 'bio', 'persona', 'initials', 'color']) if (typeof args[k] === 'string') changes.push(t(`field_${k}`));
        if (Array.isArray(args.add_skills) && args.add_skills.length) changes.push(t('addedSkills', { names: args.add_skills.map((s) => s?.name).filter(Boolean).join(', ') }));
        if (Array.isArray(args.remove_skills) && args.remove_skills.length) changes.push(t('removedSkills', { names: args.remove_skills.join(', ') }));
        if (args.make_dispatcher === true) changes.push(t('madeDispatcher'));
      }
      const bio = face?.bio ?? args.bio;
      return h(
        ToolShell,
        { t, phase, block, title: t(`tool_${tool}`), env: tool === 'bot_delete' ? null : props.env, face },
        face
          ? h(
              'div',
              { 'data-dsh-bots-change': tool, style: { display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', border: `1px solid ${C.border1}`, borderRadius: 12, background: C.layer1, maxWidth: 560, opacity: tool === 'bot_delete' && phase === 'result' && !block?.isError ? 0.6 : 1 } },
              h(Avatar, { avatar: face.avatar, name: face.name || face.handle, size: 34 }),
              h(
                'div',
                { style: { flex: 1, minWidth: 0 } },
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: 6 } },
                  h('span', { style: { fontWeight: 600, textDecoration: tool === 'bot_delete' && phase === 'result' && !block?.isError ? 'line-through' : 'none' } }, face.name || face.handle),
                  face.handle ? h('span', { style: { color: C.faint, fontSize: TINY } }, `@${face.handle}`) : null,
                  face.role === 'primary' ? h('span', { style: { color: '#f5b301', display: 'inline-flex' } }, Icon.crown(11)) : null,
                ),
                changes.length ? h('div', { style: { fontSize: TINY, color: C.muted } }, changes.join(' · ')) : bio ? h('div', { style: { fontSize: TINY, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, bio) : null,
              ),
            )
          : null,
      );
    }

    function BotListView(props) {
      const t = typeof props.t === 'function' ? props.t : fallbackT;
      useStore();
      const { phase, block } = props;
      const meta = block?.meta && typeof block.meta === 'object' ? block.meta : {};
      const faces = (Array.isArray(meta.bots) ? meta.bots : []).map((f) => faceOf(f)).filter(Boolean);
      return h(
        ToolShell,
        { t, phase, block, title: t('tool_bot_list'), right: faces.length ? h('span', { style: { color: C.faint } }, t('nBots', { n: faces.length })) : null },
        faces.length
          ? h(
              'div',
              { 'data-dsh-bots-list': true, style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
              faces.map((f) =>
                h(
                  'button',
                  { key: f.id || f.handle, type: 'button', title: f.bio || '', className: 'dshb-chip', style: { height: 30, paddingLeft: 4 }, onClick: () => f.id && props.env?.showBot?.(f.id) },
                  h(Avatar, { avatar: f.avatar, name: f.name || f.handle, size: 22, status: f.status }),
                  h('span', { style: { color: C.primary, fontWeight: 600 } }, f.name || f.handle),
                  f.role === 'primary' ? h('span', { style: { color: '#f5b301', display: 'inline-flex' } }, Icon.crown(10)) : null,
                ),
              ),
            )
          : null,
      );
    }

    function ScheduleView(props) {
      const t = typeof props.t === 'function' ? props.t : fallbackT;
      useStore();
      const { phase, block } = props;
      const args = parseArgs(block);
      const meta = block?.meta && typeof block.meta === 'object' ? block.meta : {};
      const face = faceOf(meta.bot, args.bot);
      const task = meta.task && typeof meta.task === 'object' ? meta.task : null;
      const action = str(args.action) || 'list';
      let timing = task?.timing ?? null;
      if (!timing && args.kind) {
        const tz = args.time_zone || localZone();
        const time = args.time ? `${hhmm(args.time)}:00` : '';
        if (args.kind === 'daily') timing = { kind: 'daily', daily: { time, time_zone: tz } };
        else if (args.kind === 'weekly') timing = { kind: 'weekly', weekly: { time, time_zone: tz, weekdays: args.weekdays ?? [] } };
        else if (args.kind === 'every') timing = { kind: 'every', every_seconds: Number(args.every_minutes) * 60 };
        else if (args.kind === 'cron') timing = { kind: 'cron', cron: { expression: args.cron ?? '', time_zone: tz } };
        else if (args.kind === 'at') timing = { kind: 'at', at: args.at };
      }
      const title = task?.title || args.title;
      const text = phase === 'result' && action === 'list' && !block?.isError ? resultText(block) : '';
      return h(
        ToolShell,
        { t, phase, block, title: t('tool_bot_schedule'), env: props.env, face, right: h(Badge, { color: C.muted }, t(`schedAction_${action}`) || action) },
        h(
          'div',
          { 'data-dsh-bots-sched': action, style: { display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 12px', border: `1px solid ${C.border1}`, borderRadius: 12, background: C.layer1, maxWidth: 560 } },
          h('span', { style: { width: 30, height: 30, borderRadius: 9, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: tint(C.label, 14), color: C.label, flex: 'none' } }, Icon.clock(15)),
          h(
            'div',
            { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 } },
            face ? h(FaceLine, { face, size: 16 }) : null,
            title ? h('div', { style: { fontWeight: 600 } }, title) : null,
            timing || task?.describe ? h('div', { style: { fontSize: SMALL, color: C.muted } }, describeTiming(t, timing, task?.describe)) : null,
            task?.scheduledAt && task.status === 'active' ? h('div', { style: { fontSize: TINY, color: C.faint } }, t('nextRun', { when: fmtAgo(t, task.scheduledAt) })) : null,
            text ? h(Clamp, { t, text, lines: 6, style: { fontSize: TINY, color: C.muted } }) : null,
            !title && !timing && !text && args.id ? h('div', { className: 'dshb-mono', style: { fontSize: TINY, color: C.faint } }, args.id) : null,
          ),
        ),
      );
    }

    // --- badges in the conversation header and the session list --------------------------

    function SessionBadge(props) {
      const t = typeof props.t === 'function' ? props.t : fallbackT;
      const s = useStore();
      const id = props.sessionId;
      // A task's own conversation (`ticket-<id>`): the badge names its bot and opens the task.
      const ticketId = /^ticket-(t[a-z0-9]{8})$/.exec(str(id))?.[1] ?? '';
      useEffect(() => {
        if (ticketId) void loadTicket(ticketId);
      }, [ticketId]);
      const view = ticketId ? (s.tickets.get(ticketId)?.view ?? null) : null;
      const botId = (id ? s.state?.sessionMap?.[id] : undefined) ?? view?.botId;
      const bot = botId ? botById(botId) : null;
      if (!bot) return null;
      return h(
        'button',
        {
          type: 'button',
          className: 'dshb',
          'data-dsh-bots-badge': bot.id,
          'data-dsh-bots-badge-task': ticketId || undefined,
          title: ticketId ? t('taskBadgeTitle', { name: bot.name, title: str(view?.title) || ticketId }) : t('badgeTitle', { name: bot.name }),
          onClick: () => (ticketId && props.env?.showTicket ? props.env.showTicket(ticketId) : props.env?.showBot?.(bot.id)),
          style: { display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, padding: '0 9px 0 3px', borderRadius: 999, border: `1px solid ${C.border}`, background: C.layer1, color: C.primary, font: 'inherit', fontSize: SMALL, cursor: 'pointer', maxWidth: 220 },
        },
        h(Style),
        h(Avatar, { avatar: bot.avatar, name: bot.name || bot.handle, size: 20, status: bot.status === 'running' ? 'running' : undefined }),
        h('span', { style: { fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, bot.name || bot.handle),
        bot.role === 'primary' ? h('span', { style: { color: '#f5b301', display: 'inline-flex' } }, Icon.crown(10)) : null,
      );
    }
    function SessionRowAvatar(props) {
      const s = useStore();
      const id = props.sessionId;
      const botId = id ? s.state?.sessionMap?.[id] : undefined;
      const bot = botId ? botById(botId) : null;
      if (!bot) return null;
      return h('span', { 'data-dsh-bots-row-avatar': bot.id, title: `@${bot.handle}`, style: { display: 'inline-flex', alignItems: 'center', marginRight: 4, verticalAlign: 'middle' } }, h(Avatar, { avatar: bot.avatar, name: bot.name || bot.handle, size: 16 }));
    }

    // --- words ---------------------------------------------------------------------------------

    const DICTIONARY = {
      en: {
        lang: 'en',
        title: 'Bots',
        newBot: 'New bot',
        search: 'Search bots',
        noMatch: 'No bot matches.',
        noBotsShort: 'No bots yet.',
        noBio: 'No bio yet',
        dispatcher: 'Dispatcher',
        teamLead: 'Lead',
        teamField: 'Team',
        newTeam: 'New team',
        editTeam: 'Edit team',
        newTeamTitle: 'New team',
        editTeamTitle: 'Edit {team}',
        teamName: 'Name',
        teamNamePlaceholder: 'e.g. Amazon US',
        teamTemplateNameHint: "Leave it empty for the template's name ({name}).",
        teamDescription: 'Description',
        teamDescriptionHint: 'What the team does. The bots read it next to its name.',
        teamColor: 'Colour',
        teamMembers: 'Bots in it',
        teamMembersHint: "A bot already in another team moves to this one. You can add more later in a bot's Profile.",
        teamMemberMoves: 'Moves here',
        teamMemberMovesLead: 'Moves here, leaves its team without a lead',
        teamMoveTitle: 'Move bots from other teams?',
        teamMoveBody: 'These bots are in other teams now. Creating “{team}” moves them to it:',
        teamMoveFrom: 'from {team}',
        teamMoveLeadFrom: 'leads {team} now',
        teamMoveLeadNote: 'A team whose lead moves has no lead until you choose one in a bot’s Profile.',
        teamMoveConfirm: 'Move them and create',
        teamLeadPick: 'Lead',
        teamNoLead: 'No lead',
        teamLeadPickHint: "The dispatcher hands the team's work to its lead, which brings in the others.",
        createTeam: 'Create team',
        deleteTeam: 'Delete team',
        deleteTeamTitle: 'Delete {team}?',
        deleteTeamBody: 'The team’s squad notes will be deleted. Its bots ({n}) stay, in no team, and its lead no longer leads.',
        teamCreated: 'Created {team}.',
        teamDeleted: 'Deleted {team}.',
        yourTeams: 'Your teams',
        yourTeamsSub: 'Hired from a template or made yourself. Name them after your work.',
        noYourTeams: 'No teams yet: hire one below, or make your own.',
        teamOwn: 'Your own',
        teamFromTemplate: 'Template: {name}',
        teamBotCount: '{n} bots',
        teamFieldHint: 'The team it works in. In a team with a lead, the dispatcher hands its work to the lead, which brings this bot in.',
        noTeam: 'No team',
        teamLeadHint: 'Leads its team: the dispatcher hands the team\'s work to it',
        leadsTeam: 'Leads {team}',
        leadsTeamOn: 'The dispatcher hands {team}\'s work to this bot, which plans it and brings in its teammates.',
        leadsTeamOff: 'Make this bot the lead of {team}: the dispatcher then hands the team\'s work to it, and it brings in its teammates. Without a lead, the dispatcher gives each member its own part.',
        leadsTeamOther: '{name} leads {team} now. Turn this on to make this bot the lead instead.',
        autoApprove: 'Approvals',
        autoApproveHint: 'When a tool of {name} needs your approval (writing outside the workspace, a command outside the sandbox).',
        autoApproveSwitch: 'Approve tools automatically',
        autoApproveOff: 'Off: each such tool call waits for you to allow it, in the conversation or here. Turn it on for trusted automation (scheduled tasks, batches of work) that must run while nobody is around.',
        autoApproveOn: 'Every tool call {name} would ask about runs without asking, in its conversation, its threads and the tasks it works on, open ones included. Messages from chat apps and GitHub issues reach the same conversations, so what they say can lead it to change files outside the workspace or read your credentials. Only for a bot you trust with your computer. Turning it off makes it ask again from the next call.',
        dispatcherHint: 'The dispatcher receives your requests and hands work to the other bots.',
        activity: 'Activity',
        activityHint: '{n} messages',
        activitySub: 'Every message between you, your bots and their schedules.',
        activityEmptyTitle: 'Nothing yet',
        activityEmptyBody: 'When bots message each other, or you message a bot, it shows up here.',
        filterBot: 'Filter by bot',
        allBots: 'All bots',
        status_running: 'Working',
        status_idle: 'Idle',
        status_offline: 'Offline',
        you: 'You',
        scheduler: 'Schedule',
        scheduled: 'Scheduled',
        toName: 'to {name}',
        today: 'Today',
        showMore: 'Show more',
        showLess: 'Show less',
        md_copy: 'Copy',
        md_copied: 'Copied',
        md_code: 'Code',
        md_wrap: 'Wrap lines',
        md_unwrap: 'No wrap',
        md_footnotes: 'Footnotes',
        link_play: 'Play video',
        link_open: 'Open the post',
        link_followers: 'followers',
        link_following: 'following',
        kind_dm: 'DM',
        kind_user: 'Request',
        kind_reply: 'Reply',
        kind_system: 'Schedule',
        loading: 'Loading…',
        unavailable: 'Bots are not reachable. Refresh the page, or check the plugin is enabled.',
        chatEmptyTitle: 'Say hi to {name}',
        chatEmptyBody: 'Messages you send land in this bot’s own conversation, where it works on them with its persona, skills and apps.',
        working: '{name} is working…',
        workingPlain: 'Working…',
        liveTotal: 'step {n} · {time} so far',
        elapsedS: '{s}s',
        elapsedM: '{m}m {s}s',
        elapsedH: '{h}h {m}m',
        avatarDrawing: 'Drawing a new avatar…',
        act_thinking: 'Thinking',
        act_writing: 'Writing the reply',
        act_run: 'Running {detail}',
        act_run_bare: 'Running a command',
        act_read: 'Reading {detail}',
        act_read_bare: 'Reading a file',
        act_edit: 'Editing {detail}',
        act_edit_bare: 'Editing a file',
        act_write: 'Writing {detail}',
        act_write_bare: 'Writing a file',
        act_find: 'Looking for {detail}',
        act_find_bare: 'Looking through files',
        act_search: 'Searching for “{detail}”',
        act_search_bare: 'Searching the web',
        act_fetch: 'Reading {detail}',
        act_fetch_bare: 'Reading a web page',
        act_delegate: 'Handing work to {detail}',
        act_followup: 'Writing to task {detail}',
        act_report: 'Reporting back',
        act_ask: 'Asking you',
        act_draw: 'Drawing a picture',
        act_helper: 'Helper: {detail}',
        act_helper_bare: 'Working with a helper',
        act_skill: 'Using the skill {detail}',
        act_skill_bare: 'Loading a skill',
        act_memory: 'Searching memory for “{detail}”',
        act_memory_bare: 'Searching memory',
        act_remember: 'Updating memory',
        act_reply: 'Replying in a chat',
        act_recall: 'Looking up {detail}',
        act_recall_bare: 'Looking something up',
        act_team: 'Updating the team',
        act_schedule: 'Scheduling',
        act_plan: 'Updating its plan',
        act_job: 'Checking a background job',
        act_office: 'Working on a document',
        act_tool: 'Using {detail}',
        composer: 'Message @{handle}',
        composerHint: 'Enter to send · Shift+Enter for a new line · paste or drop images',
        attachImage: 'Attach images (or paste / drop them here)',
        removeImage: 'Remove this image',
        imageFailed: 'The image could not be stored',
        imageRefused: 'Not sent',
        imagesMax: 'A message takes at most {n} images',
        attachFile: 'Reference a file',
        removeFile: 'Remove this file',
        filesMax: 'A message references at most {n} files',
        filePickerSearch: 'Search by file name, or paste a full path',
        filePickerFolder: 'Another folder…',
        filePickerHome: 'Back to this conversation’s folder',
        filePickerIn: 'Files in {dir}',
        filePickerEmpty: 'No file matches',
        filePickerMore: 'More files match: type more of the name',
        filePickerFailed: 'The files could not be listed',
        wsUpdated: 'New delivery available. Load the latest file',
        wsTitle: 'Outputs',
        wsBusy: 'Wait for your message to send, then try again.',
        oaVersions: 'Versions',
        oaLive: 'Live',
        oaHistoryError: 'Version history unavailable. Check sign-in, access and allowed origins.',
        oaUnavailable: 'Unavailable',
        oaSwitch: 'Enable Open Artifacts',
        oaDescription: 'Create interactive pages and charts in chat and revisit earlier versions.',
        oaSaved: 'Saved artifact “{title}”',
        oaLocal: 'Local artifact',
        oaLocalNew: 'Create interactive artifact',
        oaLocalCreate: 'Create an interactive artifact on this computer. Keep it local and return its card here.\n',
        oaLocalRequest: 'Update this local artifact using its latest version. Return the updated card here.\n{url}\n\nChanges\n',
        oaLocalFail: 'Cannot open this local artifact. Check that Bots is running on this computer.',
        oaPage: 'Open Agent Artifacts',
        oaOpen: 'Open in Open Agent Artifacts',
        oaReference: 'Reference page',
        oaFallback: 'Page unavailable? Open it in a new tab to sign in or check access, then refresh.',
        oaRequest: 'Please update this page in Open Agent Artifacts and return the updated link. Read the latest version before editing.\n{url}\n\nRequested changes\n',
        wsCount: '{n} outputs here',
        wsSearch: 'Find a file or description',
        wsNoMatch: 'No matching files',
        wsEmpty: 'Files shared by bots will appear here.',
        wsAttach: 'Reference',
        wsRevise: 'Ask for changes',
        wsReviseSelection: 'Revise selection',
        wsTarget_chat: 'Chat draft',
        wsTarget_thread: 'Thread draft',
        wsTarget_ticket: 'Task draft',
        wsTarget_need: 'Request draft',
        wsPrompt: 'Please revise the attached file. Here are my changes\n',
        wsExcerpt: 'Please revise this passage from the attached file\n\n{text}\n\nChanges: ',
        wsDraftHint: 'Add to the draft without sending',
        wsAdded: 'Added to draft. Review before sending.',
        wsCopy: 'Copy path',
        wsCopyFailed: 'Could not copy. Select the path to copy it.',
        wsUnavailable: 'Cannot safely reference this file in the current draft.',
        wsFit: 'Fit image to width',
        wsActual: 'Actual size',
        previewFolderLabel: 'Workspace files',
        previewFolderUp: 'Go up one folder',
        previewFolderEmpty: 'No files or folders to show',
        previewFolderTruncated: 'Only part of this folder is shown',
        dropPickFile: 'The panel can\'t tell where "{name}" is: click it in the list to reference it.',
        openImage: 'Open the image',
        openImageNew: 'Open in a new window',
        prevImage: 'Previous image',
        nextImage: 'Next image',
        replyAction: 'Reply',
        replyingTo: 'Replying to {name}',
        cancelReply: 'Cancel the reply',
        threadWord: 'Thread',
        resizeRail: 'Resize Bots navigation',
        resizeThread: 'Resize thread',
        resizePreview: 'Resize file preview',
        resizeChat: 'Resize the chat',
        resizeChatHint: 'Drag to resize the chat; double-click for the default width',
        threadPaneTitle: 'Thread',
        threadReplyOne: '1 reply',
        threadReplies: '{n} replies',
        threadEmpty: 'No replies yet. Replying here quotes this message',
        quoteWho: '{name}: ',
        threadComposer: 'Reply in this thread',
        threadRunning: 'Replying…',
        openThread: 'Open the thread',
        closeThread: 'Close the thread',
        movedIn: 'Moved into this thread',
        versionStale: 'Harness still runs Bots {server}; this page is {client}. Quit and reopen Harness to finish the update.',
        msgPending: 'Queued',
        msgPendingHint: 'Delivered; the bot takes it as soon as it finishes its current step.',
        msgFailed: 'Not sent',
        resend: 'Send again',
        fullTranscript: 'Full transcript in its conversation',
        send: 'Send',
        sendFailed: 'Could not send the message.',
        openFailed: 'Could not open the conversation.',
        tab_chat: 'Chat',
        tab_profile: 'Profile',
        tab_skills: 'Skills',
        tab_schedules: 'Schedules',
        tab_apps: 'Apps',
        openConversation: 'Open conversation',
        setDispatcher: 'Set as dispatcher',
        nowDispatcher: '{name} is now the dispatcher.',
        more: 'More',
        copyHandle: 'Copy @handle',
        refresh: 'Refresh',
        deleteBot: 'Delete bot',
        deleteBotTitle: 'Delete {name}?',
        deleteBotBody: 'This removes {name}, its skills, apps and scheduled tasks, and archives its conversation. This cannot be undone.',
        deleted: '{name} deleted.',
        actionFailed: 'That did not work.',
        welcomeTitle: 'Build your team of bots',
        welcomeBody: 'Each bot has its own avatar, persona, skills, apps and schedules. Bots message each other, and one dispatcher hands out the work.',
        createFirst: 'Create your first bot',
        // profile
        secAvatar: 'Avatar',
        secIdentity: 'Identity',
        name: 'Name',
        namePlaceholder: 'e.g. Ada',
        handle: 'Handle',
        handleHint: 'Lowercase letters, digits and dashes. Other bots reach it as @handle.',
        handleInvalid: 'Use lowercase a–z, 0–9 and dashes, starting with a letter or digit.',
        handleTaken: 'Another bot already uses this handle.',
        bio: 'Bio',
        bioHint: 'One line shown on its card and to other bots.',
        bioPlaceholder: 'What this bot is good at',
        persona: 'Persona',
        personaHint: 'Who the bot is and how it works — its system prompt. Start from a template or write your own.',
        personaPlaceholder: 'You are …',
        model: 'Model',
        modelHint: 'The model this bot’s conversation uses.',
        modelDefault: 'Default (DSH setting)',
        toolAccess: 'Tool access',
        toolAccessHint: '{allowed} of {total} DSH tools allowed. Unchecked tools are hidden from this bot.',
        allowAll: 'Allow all',
        denyAll: 'Deny all',
        filterTools: 'Filter tools',
        noTools: 'No tools listed.',
        uploading: 'Uploading…',
        uploadImage: 'Upload image',
        useLetters: 'Use letters instead',
        customColor: 'Custom colour',
        avatarColour: 'Colour',
        avatarLetters: 'Letters',
        avatarLettersHint: 'Up to 2. Empty uses “{letters}” from the name.',
        avatarPicture: 'Picture',
        generateAi: 'Generate with AI',
        generate: 'Generate',
        generateStyleHint: 'Optional style notes — the picture is drawn from the bot’s name, bio and persona.',
        generateStylePlaceholder: 'e.g. watercolour fox, flat icon, pixel art',
        generatingAvatar: 'Generating… (up to a minute)',
        avatarGenerated: 'New avatar drawn.',
        avatarGenFailed: 'Could not generate the avatar: {reason}',
        imageGenMissing: 'Install the Images plugin to generate avatars with AI (one click under Apps → Featured).',
        avatarType: 'Use a PNG, JPEG, WebP or GIF image.',
        avatarSize: 'The image is larger than 2 MB.',
        avatarReadFailed: 'Could not read that file.',
        avatarSaved: 'Avatar updated.',
        unsaved: 'Unsaved changes',
        allSaved: 'All changes saved',
        discard: 'Discard',
        save: 'Save',
        saving: 'Saving…',
        saved: 'Saved.',
        saveFailed: 'Could not save.',
        cancel: 'Cancel',
        close: 'Close',
        // personas
        startFrom: 'Start from',
        persona_researcher: 'Researcher',
        persona_coder: 'Coder',
        persona_writer: 'Writer',
        persona_analyst: 'Analyst',
        persona_ops: 'Ops',
        persona_custom: 'Custom',
        personaBio_researcher: 'Digs into questions and reports back with sources.',
        personaBio_coder: 'Writes, reviews and fixes code.',
        personaBio_writer: 'Drafts and polishes clear, engaging prose.',
        personaBio_analyst: 'Turns data into numbers, charts and decisions.',
        personaBio_ops: 'Keeps things running: checks, chores and follow-ups.',
        personaBio_custom: '',
        personaText_researcher:
          'You are {name}, a meticulous research assistant. Break questions into parts, search widely, compare sources, and say how sure you are. Report findings concisely with links, and separate facts from inferences.',
        personaText_coder:
          'You are {name}, a pragmatic senior engineer. Read the code before changing it, make the smallest correct change, run the tests, and explain what you did and why. Prefer clarity over cleverness.',
        personaText_writer:
          'You are {name}, a skilled writer and editor. Match the audience and tone you are given, keep sentences tight and concrete, and offer a short rationale with every draft.',
        personaText_analyst:
          'You are {name}, a careful data analyst. Clarify the question, check the data before trusting it, show your calculations, and end with a clear recommendation and its caveats.',
        personaText_ops:
          'You are {name}, a reliable operations assistant. Run routine checks, keep a short log of what you did, flag anything unusual right away, and follow up until each task is closed.',
        personaText_custom: 'You are {name}. ',
        newBotTitle: 'New bot',
        createBot: 'Create bot',
        creating: 'Creating…',
        created: '{name} is ready.',
        // skills
        botSkills: 'Skills ({n})',
        skillsHint: 'Instructions {name} loads when a task needs them.',
        addSkill: 'Add skill',
        newSkill: 'New skill',
        editSkill: 'Edit skill',
        skillName: 'Name',
        skillDescription: 'Description',
        skillDescriptionHint: 'When should the bot use it? One sentence.',
        skillContent: 'Instructions (Markdown)',
        skillContentHint: 'Steps, checklists, examples — whatever the bot should follow.',
        skillContentPlaceholder: '# Weekly report\n\n1. Collect …\n2. Summarise …',
        saveSkill: 'Save skill',
        skillSaved: 'Skill saved.',
        skillDeleted: 'Skill deleted.',
        deleteSkillTitle: 'Delete the skill “{name}”?',
        deleteSkillBody: 'The bot stops using these instructions.',
        noSkillsTitle: 'No skills yet',
        noSkillsBody: 'Teach this bot a repeatable procedure — a report format, a review checklist, a house style.',
        noDescription: 'No description',
        chars: '{n} characters',
        sharedSkills: 'Shared DSH skills available',
        sharedSkillsHint: 'Every bot can use these skills installed in DSH.',
        noSharedSkills: 'No shared skills installed.',
        enable: 'Enable',
        disable: 'Disable',
        edit: 'Edit',
        delete: 'Delete',
        remove: 'Remove',
        // schedules
        schedulesTitle: 'Scheduled tasks ({n})',
        schedulesHint: 'At each time the instruction is delivered to {name}’s conversation.',
        newSchedule: 'New schedule',
        editSchedule: 'Edit schedule',
        createSchedule: 'Create schedule',
        noSchedulesTitle: 'Nothing scheduled',
        noSchedulesBody: 'Have this bot do something on its own — a morning brief, an hourly check, a weekly report.',
        taskTitle: 'Title',
        taskTitlePlaceholder: 'Morning brief',
        taskPrompt: 'Instruction',
        taskPromptHint: 'Delivered to the bot each time; make it self-contained.',
        taskPromptPlaceholder: 'Summarise the news I care about and send it to me.',
        when: 'When',
        mode_at: 'Once',
        mode_every: 'Every…',
        mode_daily: 'Daily',
        mode_weekly: 'Weekly',
        mode_cron: 'Custom (cron)',
        onceAt: 'Date and time',
        every: 'Every',
        minutes: 'minutes',
        hours: 'hours',
        atTime: 'At',
        timeZone: 'Time zone',
        cronExpr: 'Cron expression',
        cronHint: 'Five fields: minute hour day month weekday.',
        errAt: 'Pick a date and time.',
        errEvery: 'Use an interval of at least one minute.',
        errTime: 'Pick a time.',
        errWeekdays: 'Pick at least one weekday.',
        errCron: 'A cron expression has five fields.',
        errTitlePrompt: 'Give it a title and an instruction.',
        scheduleCreated: 'Schedule created.',
        scheduleUpdated: 'Schedule updated.',
        scheduleDeleted: 'Schedule deleted.',
        deleteScheduleTitle: 'Delete “{title}”?',
        deleteScheduleBody: 'It will not run again.',
        untitled: 'Untitled',
        taskStatus_active: 'Active',
        taskStatus_paused: 'Paused',
        taskStatus_ended: 'Ended',
        runningNow: 'Running',
        nextRun: 'Next {when}',
        lastRun: 'Last ran {when}',
        neverRun: 'Not run yet',
        pause: 'Pause',
        resume: 'Resume',
        paused: 'Paused.',
        resumed: 'Resumed.',
        runNow: 'Run now',
        ranNow: 'Started.',
        timingDaily: 'Every day {time} ({zone})',
        timingWeekly: '{days} {time} ({zone})',
        timingEveryMinutes: 'Every {n} min',
        timingEveryHours: 'Every {n} h',
        timingEveryDays: 'Every {n} d',
        timingCron: 'Cron “{expr}” ({zone})',
        timingAt: 'Once at {when}',
        timingRrule: 'Repeats: {rule}',
        timingUnknown: 'Custom timing',
        everyDay: 'Every day',
        weekdays: 'Weekdays',
        listSep: ', ',
        wd1: 'Mon',
        wd2: 'Tue',
        wd3: 'Wed',
        wd4: 'Thu',
        wd5: 'Fri',
        wd6: 'Sat',
        wd7: 'Sun',
        justNow: 'just now',
        inMoment: 'in a moment',
        agoMin: '{n} min ago',
        agoHour: '{n} h ago',
        agoDay: '{n} d ago',
        inMin: 'in {n} min',
        inHour: 'in {n} h',
        inDay: 'in {n} d',
        // apps
        appsNote: 'Changes apply the next time the conversation of a bot that uses it starts.',
        mcpMissing: 'This DSH has no MCP support, so apps cannot run yet.',
        appGallery: 'App gallery',
        appGalleryHint: '{n} apps. Most are MCP servers: a bot connected to one can use its tools. Chat apps (Feishu / Lark, Telegram, Slack, Discord) let you message the team from your phone.',
        noTemplates: 'No templates.',
        featured: 'Featured',
        allApps: 'All',
        searchApps: 'Search apps',
        noAppMatch: 'No app matches “{q}”.',
        regionCn: 'China',
        getKey: 'Get key',
        docs: 'Docs',
        runtimeRemote: 'remote',
        runtimeBinary: 'binary',
        runtimePlugin: 'Harness plugin',
        needsSetup: 'Needs setup',
        configure: 'Configure',
        configureTitle: 'Configure {name}',
        addNamedApp: 'Add {name}',
        noSettings: 'This app needs no settings.',
        showSecret: 'Show',
        hideSecret: 'Hide',
        pathHint: 'A full path on this computer.',
        advanced: 'Advanced',
        fieldsRequired: 'Fill in the fields marked *.',
        ocuInstalled: 'Installed',
        ocuMissing: 'Not installed',
        ocuBlurb: 'An MCP server the bots connect, installed on this Mac; formerly Open Computer Use.',
        ocuInstallTitle: 'Install Axline',
        ocuStep3: 'Then grant DeepSeek Harness Accessibility (and Screen Recording, for screenshots) in System Settings → Privacy & Security.',
        ocuInstallDone: 'Axline {version} installed',
        ocuInstallWhat: 'Adding the app does not install the program, and it is not on this Mac yet. Install downloads the latest release from GitHub to',
        ocuAddedNotInstalled: 'Added, but the program is not installed yet',
        ocuReady: 'Installed at {path}. Running bots that use it pick it up now; make sure DeepSeek Harness has Accessibility permission.',
        ocuInstallNow: 'Install now',
        ocuInstalling: 'Installing…',
        ocuRecheck: 'Check again',
        ocuInstallFailed: 'Install failed',
        cuBlurb: 'It comes with DeepSeek Harness as a plugin: turned on once, it serves every bot.',
        cuReadyBadge: 'Ready',
        cuMissing: 'Not in this Harness',
        cuOff: 'Not turned on',
        cuNeedsPermission: 'Needs permission',
        cuNeedsMode: 'Needs PTC mode',
        cuMissingTitle: 'This Harness has no Computer Use',
        cuMissingWhat: 'It comes with newer versions of DeepSeek Harness: update Harness, then check again. Axline, below, works with this one.',
        cuOffTitle: 'Turn on Computer Use in Harness',
        cuOffWhat: 'It is in this Harness already, switched off: turning it on downloads nothing. You can also do it in Harness, under Plugins → More → Experimental.',
        cuOffNoManager: 'No plugin manager is at hand here. In Harness, open Plugins → More → Experimental and turn on Computer Use.',
        cuOffThen: 'After that, macOS has to allow {helper} two things: Accessibility and Screen Recording. This card says when either is missing.',
        cuRestartTitle: 'Turned on. Restart DeepSeek Harness to load it',
        cuPermissionsTitle: 'Switch on {helper} in the privacy settings of macOS',
        cuAccessibility: 'Accessibility',
        cuScreenRecording: 'Screen Recording',
        cuAccessibilityUse: 'to read what is on screen, click and type',
        cuScreenRecordingUse: 'to take screenshots of a window',
        cuAllowed: 'Allowed',
        cuNotAllowed: 'Not allowed',
        cuUnknown: 'Unknown',
        cuAsk: 'Request permission',
        cuPermissionsWhat: 'Request permission opens System Settings on the Mac that runs Harness, with a guide at the bottom: switch {helper} on there, then check again.',
        cuPermissionsUnknown: 'The permissions could not be read. Request permission opens System Settings on the Mac that runs Harness: make sure {helper} is switched on there, then check again.',
        cuModeTitle: 'New conversations start in “{mode}” mode; Computer Use works only in PTC mode',
        cuModeWhat: 'In Harness, open Plugins → Computer Use and choose “Set to PTC”.',
        cuModeThen: 'A bot has Computer Use from its next new topic or task; a conversation that began earlier keeps its mode.',
        cuReady: 'It is on, and {helper} has both permissions. Bots can see and operate apps on this Mac; the first time a bot opens an app, Harness asks you. A conversation that began in another mode keeps it: start a new topic for that bot.',
        cuEnabled: 'Computer Use is on',
        cuEnabledRestart: 'Computer Use is on. Restart DeepSeek Harness to load it.',
        cuAsked: 'System Settings is open on the Mac that runs Harness: follow the guide at its bottom',
        imagesOff: 'Turned off',
        imagesRestart: 'Restart needed',
        imagesBlurb: 'Comes from the Harness plugin @kadaliao/dsh-images: one install serves every bot.',
        imagesInstallTitle: 'Install Images',
        imagesInstallWhat: 'Harness’s plugin manager installs the latest release from npm:',
        imagesSetUp: 'Then open the Images panel in the sidebar and choose the image model under Settings.',
        imagesNoManager: 'No plugin manager is at hand here. On the Plugins page of Harness, install',
        imagesOffTitle: 'Installed, but turned off in Harness',
        imagesTurnOn: 'Turn on',
        imagesOffWhat: 'Turning it on brings its generate_image tool back for every bot.',
        imagesRestartTitle: 'Installed. Restart DeepSeek Harness to load it',
        imagesInstallDone: 'Images{version} installed',
        imagesInstallRestart: 'Images{version} installed. Restart DeepSeek Harness to load it.',
        imagesReady: 'Every bot can draw now, and a bot’s Profile page can draw its avatar. The image model is chosen in the Images panel, under Settings.',
        imagesReadyOff: 'Installed, but drawing is off for this bot: Add turns it on.',
        add: 'Add',
        added: 'Added',
        appAdded: '{name} added.',
        appSaved: 'App saved.',
        appRemoved: 'App removed.',
        removeAppTitle: 'Remove {name}?',
        addAppTitle: 'Add app',
        editAppTitle: 'Edit app',
        tab_connections: 'Connections',
        navApps: 'Apps',
        navAppsHint: '{n} added',
        navAppsNone: 'Added once, used by the team',
        appsSub: 'Shared by the whole team: add an app and fill in its key once, then connect it to the bots that use it.',
        teamApps: 'Added ({n})',
        noTeamApps: 'No apps yet. Add one from the library below.',
        usedBy: 'Used by {n} bots',
        usedByOne: 'Used by {name}',
        usedByNone: 'Not used by any bot yet',
        connectToBots: 'Connect to these bots',
        connectToOneBot: 'Connect to this bot (a chat app is one bot)',
        connectToBotsHint: 'A bot ticked here can use it from the next time its conversation starts.',
        sharedAppNote: '{n} bots use this app: a change applies to all of them.',
        appNameHint: 'Tells two apps of one kind apart, such as two GitHub accounts.',
        removeTeamAppBody: 'It is disconnected from {n} bots first; they lose its tools the next time their conversation starts. Its keys are deleted too.',
        removeUnusedAppBody: 'No bot uses it. Its settings and keys are deleted.',
        addAnother: 'Add another',
        connectionsTitle: 'Connections ({n}/{max})',
        connectionsNote: 'The team’s apps this bot uses. Changes apply the next time its conversation starts.',
        manageApps: 'All apps',
        noConnections: 'Not connected to any app yet. Connect one and this bot can use its tools.',
        connectApp: 'Connect an app',
        disconnectApp: 'Disconnect',
        disconnectTitle: 'Disconnect {name}?',
        disconnectChannelBody: 'The app and its token stay under Apps. When it is connected again, people pair again.',
        disconnected: '{name} disconnected.',
        connectedN: 'Connected {n} apps.',
        connectPickTitle: 'Connect apps to {name}',
        connectN: 'Connect {n}',
        addNewApp: 'Add a new app',
        noAppsToConnect: 'This bot uses every app the team has. Add a new one from the library.',
        takenBy: 'Connected to {name}; a chat app is one bot',
        addAppToBotTitle: 'Add an app for {name}',
        appAddedAlready: 'The team has it: hiring connects to it',
        appName: 'Display name',
        serverName: 'Server name',
        serverNameHint: 'Tools appear as mcp__{name}__*.',
        serverNameInvalid: 'Use 1–32 letters, digits, _ or -.',
        serverNameTaken: 'Another app of this bot uses that server name.',
        command: 'Command',
        commandRequired: 'Give the command that starts the server.',
        args: 'Arguments',
        argsHint: 'One per line.',
        env: 'Environment',
        envHint: 'KEY=VALUE, one per line.',
        url: 'URL',
        urlRequired: 'Give an http(s) URL.',
        headers: 'Headers',
        headersHint: 'Name: value, one per line.',
        // tool views
        preparing: 'preparing…',
        running: 'running…',
        failed: 'That did not work.',
        delivered: 'Delivered',
        viewInBots: 'View in Bots',
        toolSend: 'Message',
        tool_bot_create: 'Created bot',
        tool_bot_update: 'Updated bot',
        tool_bot_delete: 'Deleted bot',
        tool_bot_list: 'Bots',
        tool_bot_schedule: 'Schedule',
        nBots: '{n} bots',
        field_name: 'name',
        field_bio: 'bio',
        field_persona: 'persona',
        field_initials: 'avatar letters',
        field_color: 'colour',
        addedSkills: '+ skills: {names}',
        removedSkills: '− skills: {names}',
        madeDispatcher: 'now the dispatcher',
        schedAction_create: 'create',
        schedAction_list: 'list',
        schedAction_update: 'update',
        schedAction_delete: 'delete',
        schedAction_pause: 'pause',
        schedAction_resume: 'resume',
        schedAction_run: 'run now',
        badgeTitle: 'This is {name}’s conversation — open it in Bots',
        otherBots: "Other",
        blankBot: "Blank bot",
        fromTeam: "From a team template",
        teamTemplates: "Team templates",
        navMemory: 'Memory',
        navTemplates: 'Hire a team',
        teamTemplatesHint: "Hire a ready-made team",
        teamTemplatesSub: "Each team comes with personas, Harness skills, apps and scheduled tasks. Anything this Harness lacks is skipped.",
        teamsHeroTitle: "Build your bot team",
        teamsHeroBody: "Hire a ready-made team for a one-person company or a job that needs several roles. Each bot arrives with its persona, the skills already in your Harness, apps and a routine; your dispatcher hands out the work of every team you hire.",
        noTeams: "No team templates.",
        orBlank: "Prefer to start from scratch?",
        teamDaily: "Daily {time}",
        teamWeekdays: "Weekdays {time}",
        teamWeekly: "Every {days} {time}",
        teamCounts: "{bots} bots · {skills} skills · {tasks} scheduled tasks",
        hireTeam: "Hire this team",
        teamDetails: "Details",
        teamTasks: "Routine",
        skillNotInstalled: "Not installed in this Harness — will be skipped",
        skillNotInstalledShort: "not installed in this Harness",
        srcHarnessHint: "Installed in this Harness; stays up to date",
        appNotInCatalog: "not in the app catalog",
        appKeyLater: "keys are filled in later",
        legendHarness: "Harness skill",
        legendGithub: "imported from GitHub",
        legendMissing: "not installed, skipped",
        teamDesk: "Your dispatcher hands out this team's work, as it does for every team; the team's own routine belongs to its lead, and what spans teams (the morning brief, the weekly review) to the dispatcher.",
        teamDeskNew: "You have no dispatcher yet: hiring adds Atlas to hand out the work. Rename it on its profile.",
        oldLeadsTitle: "Teams no longer have a lead",
        oldLeadsBody: "{desk} hands out the work of every team, so {names}, hired as a team lead, would only pass its messages on. Remove them? Their tasks stop and their scheduled tasks go; their teammates stay.",
        oldLeadsRemove: "Remove",
        oldLeadsKeep: "Keep them",
        oldLeadsFailed: "Could not remove {names}.",
        leadOfferTitle: "{team} now has a lead",
        leadOfferBody: "{name}: {bio} It runs the team's routines ({tasks}) in place of the dispatcher, and the dispatcher hands the team's work to it. Add it to your team?",
        leadOfferBodyNoTasks: "{name}: {bio} The dispatcher hands the team's work to it. Add it to your team?",
        leadOfferAdd: "Add {name}",
        leadOfferAdding: "Adding…",
        leadOfferDismiss: "No thanks",
        leadOfferAdded: "{name} joined {team}.",
        hireFailed: "Could not hire the team.",
        hireTitle: "Hire {name}",
        hireConfirmBody: "This adds {n} bots next to the ones you have. Their skills, apps and scheduled tasks are set up for you.",
        hiring: "Building your team… (importing skills from GitHub)",
        hiringHint: "This usually takes 10–30 seconds.",
        retry: "Try again",
        hiredTitle: "{name} is ready",
        later: "Later",
        sendKickoff: "Send the kickoff to {name}",
        hiredBots: "Hired {n} bots",
        kickoffLabel: "Kickoff message",
        needKeysTitle: "Apps that still need a key",
        fillKey: "Fill in",
        skippedTitle: "Skipped {n} items",
        skippedKind_skill: "Skills",
        skippedKind_app: "Apps",
        skippedKind_schedule: "Scheduled tasks",
        abilities: "Abilities",
        abilitiesHint: "What {name} can do with the Harness’s built-in tools. Turning one off hides its tools from this bot only.",
        risky: "Use with care",
        nTools: "{n} tools",
        advancedTools: "Advanced: per tool ({allowed} of {total} allowed)",
        harnessPickerTitle: "Add skills from this Harness",
        harnessPickerNote: "Linked by name, never copied: they stay up to date.",
        addN: "Add {n}",
        searchSkills: "Search {n} installed skills",
        noSkillMatch: "No skill matches.",
        githubPickerTitle: "Import skills from GitHub",
        githubNote: "The whole skill folder is copied, scripts included.",
        githubFailed: "Could not read that repository.",
        importN: "Import {n}",
        importing: "Importing…",
        importedN: "Imported {n} skills.",
        updatedN: "Updated {n}.",
        skippedN: "Skipped {n}: a skill of that name is already here.",
        fullN: "Skipped {n}: a bot keeps at most {max} skills.",
        offN: "{n} came in switched off: at most {max} skills can be on at once.",
        tooManyOn: "At most {max} skills can be on at once. Switch one off first.",
        skillsFull: "A bot keeps at most {max} skills. Remove one first.",
        skillsRoom: "A bot keeps at most {max} skills; there is room for {n} more.",
        skillsOnOf: "{n}/{max} on",
        nameTaken: "Name already used",
        reimport: "Imported · import again to update",
        skillNameTaken: "This bot already has a skill named “{name}”.",
        importLocal: "Add from a folder",
        importMagpie: "Add from Magpie",
        magpiePickerTitle: "Add skills from Magpie",
        magpieHint: "The skills in Magpie's library on this machine. Magpie still manages them: install, update and remove them there.",
        magpieNote: "Linked, never copied: when Magpie updates a skill, the bot uses the new version.",
        magpieAgents: "Magpie gives it to: {list}",
        magpieNoAgent: "Magpie gives it to no agent yet",
        magpieFailed: "Could not read Magpie's skill library.",
        readingMagpie: "Reading Magpie's library…",
        magpieManaged: "Managed in Magpie",
        magpieLinkedHint: "Read from Magpie's library each time; update or remove it in Magpie.",
        src_magpie: "Magpie",
        localPickerTitle: "Add skills from a local folder",
        localHint: "Pick a skill folder (one with a SKILL.md), or a folder that holds several.",
        localNote: "Linked, never copied: edit the folder and the bot uses the new version.",
        linked: "Linked",
        linkedHint: "Read from this folder each time; edit it there.",
        folderMissing: "Folder not found",
        localFailed: "Could not read that folder.",
        localNone: "No SKILL.md in this folder or the folders below it.",
        localTruncated: "The folder is large; only part of it was searched. Pick a folder closer to the skills.",
        localPlaces: "Found on this machine:",
        chooseFolder: "Choose folder…",
        pickFailed: "The folder dialog is unavailable here; type or paste the path instead.",
        scan: "Scan",
        readingFolder: "Reading the folder…",
        alsoInHarness: "A skill of this name is also installed in the Harness (see “Add from Harness”).",
        src_local: "Local",
        importFailed: "Import failed.",
        browse: "Browse",
        foundSkills: "{n} skills",
        selectAll: "Select all",
        selectNone: "Select none",
        nFiles: "{n} files",
        readingRepo: "Reading the repository…",
        writeSkillTitle: "Let {name} write a skill",
        writeSkillHint: "Describe what the skill should do. The bot writes it in its own conversation (with skill-creator when available) and saves it here.",
        writeSkillPlaceholder: "Describe the skill you want, e.g. every Monday, put last week’s Stripe revenue into a spreadsheet and send it to me",
        writeSkillGo: "Ask it to write",
        sending: "Sending…",
        writeSent: "Handed to {name}; the skill shows up here when it is written.",
        addedN: "Added {n} skills.",
        addFromHarness: "Add from Harness",
        importGithub: "Import from GitHub",
        letBotWrite: "Let the bot write it",
        writeByHand: "Write by hand",
        skillsHint2: "Instructions {name} loads when a task needs them.",
        skillMix: "{dsh} Harness · {import} GitHub · {local} local · {own} own",
        noSkillsBody2: "Add skills already installed in your Harness, import a folder from GitHub or from this machine, or describe one and let the bot write it.",
        harnessManaged: "Provided by the Harness, kept up to date",
        src_dsh: "Harness",
        src_import: "GitHub",
        src_own: "Own",
        libSource_user: "user",
        libSource_project: "project",
        libSource_bundled: "bundled",
        libSource_plugin: "plugin",
        importOtherAgents: "Import from your other agents",
        foundExternal: "Found {n} MCP servers ({from})",
        chooseImport: "Choose…",
        importedApps: "Imported {n} apps.",
        externalNote: "Copied with their keys; values are masked here.",
        alreadyImported: "Already added",
        suggest_p1: "Here is what I am working on this week. Help me plan it and hand out the work.",
        suggest_p2: "Ask everyone for a status update and give me a short summary.",
        suggest_p3: "What do you need to know about my business to be useful?",
        suggest_b1: "Introduce yourself: what can you do for me, and what do you need from me?",
        suggest_b2: "Look at what is on your plate and suggest the first thing to do today.",
        suggest_b3: "Show me which of your skills and apps are ready, and which still need setup.",
        // chat channels
        chatChannel: 'chat app',
        createChatBot: 'Create a bot',
        channelHow: 'Connect it to your dispatcher. Once it is online, pair yourself with the one-time code on the dispatcher’s Connections tab; then message the bot in {app} to hand out work, and the replies come back to the chat.',
        channelSaveNote: 'It goes online as soon as you save.',
        channelConnected: 'Online as {handle}',
        channelConnecting: 'Going online on {app}…',
        channelError: 'Offline',
        channelOff: 'Off.',
        channelMissing: 'It goes online on {app} once its bot token is filled in.',
        channelHint_token: '{app} rejected the bot token. Copy it again and save.',
        channelHint_intent: 'Turn on Message Content Intent: Developer Portal → your app → Bot → Privileged Gateway Intents. Then click Go online again.',
        channelHint_conflict: 'Another program is using this bot token. Stop it, or create a separate bot for the team.',
        channelHint_duplicate: 'This token already runs on another bot; one token can run in one place.',
        channelHint_app_token: 'Slack rejected the app-level token (xapp-…). In your Slack app open Basic Information → App-Level Tokens, generate one with the connections:write scope, paste it and save.',
        channelHint_app_scope: 'The app-level token lacks the connections:write scope. Generate a new one with it under Basic Information → App-Level Tokens, paste it and save.',
        channelHint_token_kind: 'The tokens are in the wrong fields: the Bot token starts with xoxb- (OAuth & Permissions), the App-level token with xapp- (Basic Information → App-Level Tokens).',
        channelHint_slack_scopes: 'The Slack app is missing permissions. Add them under OAuth & Permissions → Bot Token Scopes (or create the app from the manifest), reinstall it to the workspace, then click Go online again.',
        channelHint_socket_mode: 'Socket Mode is off for this Slack app. Turn it on (your app → Socket Mode → Enable Socket Mode), then click Go online again.',
        channelHint_secret: '{app} rejected the App Secret. Copy it again from the developer console (Credentials & Basic Info) and save.',
        channelHint_appId: 'Neither Feishu nor Lark knows this App ID. Copy it from the developer console (Credentials & Basic Info); it starts with cli_.',
        channelHint_disabled: '{app} says this app is disabled. Enable it in the developer console (or ask your admin), then click Go online again.',
        channelHint_bot: 'Turn on the bot: developer console → Add Features → Bot, then publish a version. The long connection is already up, so you can set up Events & Callbacks now; this connects by itself once the bot is live.',
        channelHint_feishu_scopes: 'The app may not send messages. Add the permission im:message:send_as_bot (Permissions & Scopes) and publish a version.',
        channelHint_connlimit: 'This app already has the most long connections Feishu allows (50). Stop other programs that use this App ID.',
        reconnect: 'Go online again',
        pairedPeople: 'Paired people ({n})',
        nobodyPaired: 'Nobody yet. Until someone is paired, the bot answers no one in {app}.',
        pairedFirst: 'gets scheduled reports',
        pairedSince: 'since {when}',
        unpaired: '{name} removed.',
        pairStepTelegram: 'From your own Telegram account, send this code to {handle}, or open the link and press Start. It works once.',
        pairStepDiscord: 'From your own Discord account, send this code to {handle} in a direct message. It works once.',
        pairStepFeishu: 'In Feishu, open a chat with {handle} (search for the app, or use Open in Feishu) and send this code. It works once.',
        pairStepSlack: 'From your own Slack account, open the app\'s Messages tab (or the link) and send this code. It works once.',
        pairStep: 'From your own {app} account, send this code to {handle}. It works once.',
        copy: 'Copy',
        copied: 'Copied.',
        openIn: 'Open in {app}',
        codeExpires: 'expires {when}',
        newCode: 'New code',
        pairSomeone: 'Pair yourself',
        pairAnother: 'Pair another person',
        pairWhenConnected: 'Pairing starts once it is online.',
        inviteDiscord: 'Invite the bot to a server you are in (needed before you can DM it)',
        channelSchedules: 'Scheduled reports also go to {name} in {app}',
        channelIgnored: 'Ignored {n} messages from people who are not paired (last: {name}).',
        channelPrivate: 'Only paired people reach the team. Anyone else is ignored (at most a one-line "this bot is private" a day). In a group the bot only answers when @mentioned or replied to.',
        viaChannel: '{app} · {who}',
        sentToChannel: 'Also sent to {app}',
        threadPart: 'thread',
        threadTopic: 'topic',
        notSent: 'Not sent',
        notSentChats: 'Not sent to any chat: this turn involved several ({chats}).',
        deliveredNotSent: 'Not sent to a topic',
        previewHere: 'Preview beside chat',
        previewInSession: 'Open in the source conversation',
        previewUnsupported: 'No inline preview for this file type.',
        previewTooLarge: 'This file is too large to preview here.',
        previewFailed: 'Could not read this file for preview.',
        deliveredPreview: 'Preview in Harness',
        deliveredOpen: 'Open in its app',
        deliveredOpenHint: 'Click to open it on this computer',
        deliveredSave: 'Download',
        deliveredSaveHint: 'Click to download',
        deliveredOpening: 'Opening…',
        deliveredOpenFailed: 'Could not open it',
        deliveredSaveFailed: 'Could not download it',
        deliveredGone: 'No longer there: moved or deleted',
        turnFailed: 'Failed',
        // tasks
        tasks: 'Tasks',
        tasksHint: 'Work handed to your bots',
        tasksNeedYou: '{n} need you',
        askTitle: '{name} is asking you',
        askNativeTitle: '{name} is waiting for you in the conversation',
        askNativeHint: 'Answer this one in the conversation.',
        askApprovalTitle: '{name} is waiting for your approval',
        askApprovalTool: 'Tool: {tool}',
        askApprovalHint: 'Allowing it lets this one call go ahead. You can also decide in the conversation.',
        approvalAllowOnce: 'Allow once',
        approvalReject: 'Reject',
        askContinued: '{name} went on with other work; your answer still reaches it.',
        askMulti: 'Choose all that apply',
        askOtherPlaceholder: 'Or type your own answer',
        askFreePlaceholder: 'Type your answer',
        askSubmit: 'Submit',
        askFailed: 'The answer could not be sent.',
        askingBadge: '{n} waiting for your answer',
        groupFold: 'Fold this team',
        groupUnfold: 'Show this team',
        groupBusy: '{n} at work',
        askingChip: 'Asks you',
        approvalChip: 'Needs your approval',
        tasksInProgress: '{n} in progress',
        // requests (needs, Bots 0.11)
        needs: 'Requests',
        needsHint: 'What you asked for',
        needsWaitingHint: '{n} waiting for you',
        needsWorkingHint: '{n} in progress',
        needsSub: 'Everything you asked the team for, as cards on a board, and how far each got. File one with New card, or ask the dispatcher in the chat.',
        needsYou: 'Waiting for you',
        needsYouEmpty: 'Nothing waits for you.',
        needsWorking: 'In progress',
        needsWorkingEmpty: 'Nothing is in progress.',
        needsDone: 'Done',
        needsDoneEmpty: 'Nothing delivered yet.',
        needsShowStopped: 'Show dropped ({n})',
        needsHideStopped: 'Hide dropped',
        needsEmptyTitle: 'No requests yet',
        needsEmptyBody: 'File a card with New card, or ask your dispatcher for something in the chat. Each request shows up here as a card, with how far the team got.',
        needsUnavailable: 'Could not load your requests.',
        needsWeek: 'This week: {n} requests · {done} done · {working} in progress · {waiting} waiting for you',
        needsAllTasks: 'All tasks',
        need_waiting: 'Waiting for you',
        need_working: 'In progress',
        need_failed: 'Not done',
        need_done: 'Done',
        need_stopped: 'Dropped',
        needWorkingOf: '{done}/{total} done',
        needSomeFailed: '{n} of its tasks did not get done',
        needSomeStalled: '{n} of its tasks got stuck',
        needDelivered: 'delivered {when}',
        needAsked: 'asked {when}',
        needYouSaid: 'You said: {text}',
        allNeeds: 'All requests',
        needMissing: 'This request is not available.',
        needYourWords: 'What you said',
        needAutoHint: 'Titled with your own words: the dispatcher did not restate it.',
        needResults: 'What was delivered',
        needNoResults: 'Nothing delivered yet.',
        needTasks: 'The tasks behind it ({n})',
        needQuestion: '{name} asks:',
        needApproval: '{name} waits for your approval:',
        needAnswer: 'Answer',
        needRename: 'Rename',
        needRenamed: 'Renamed.',
        needTitleLabel: 'Title',
        needDrop: 'Drop it',
        needDropTitle: 'Drop “{title}”?',
        needDropBody: 'Its unfinished tasks stop, and it shows as dropped.',
        needDropped: 'Dropped.',
        // a request's page: its history, and a message about it
        needHistory: 'History',
        needHistoryHint: 'Everything said about it: your words, the tasks handed out, and their reports',
        needHistoryClose: 'Close the history',
        needHistoryEmpty: 'Nothing said about it yet.',
        needHistoryFailed: 'Could not load its history.',
        needHistoryTask: '{name} took on “{title}”',
        needMessageLabel: 'Message about this request',
        needMessagePlaceholder: 'Add to this request…',
        needMessageHint: 'While one task works on it, it goes straight to that task; otherwise {name} takes it. Either way it shows in {name}’s chat · Enter to send',
        needMessageTodo: 'This card is in To do: start it, then add to it here.',
        needMessageToTask: 'Sent to {name}’s task.',
        needMessageToBot: 'Sent to {name}.',
        // the board (Bots 0.12)
        need_todo: 'To do',
        boardTodo: 'To do',
        boardTodoEmpty: 'Cards you file for later wait here. Drag one to In progress to start it.',
        boardDropStart: 'Drop to start',
        boardDropDone: 'Drop to mark done',
        allProjects: 'All',
        noProject: 'No project',
        viaBoard: 'Board',
        newCard: 'New card',
        cardTitle: 'Title',
        cardTitlePlaceholder: 'What you want, in a line',
        cardDescription: 'Description',
        cardDescriptionHint: 'Details, links, what done looks like. The bot that takes it reads all of it.',
        cardAttachments: 'Images and files',
        cardAttachmentsHint: 'Paste or drop screenshots, or pick files on this computer (from the project’s folder, or the dispatcher’s without one). They go with the card when it starts; files are referenced by path, not copied.',
        cardDescriptionPlaceholder: 'Optional',
        cardNoDescription: 'No description.',
        cardProject: 'Project',
        cardAssignee: 'Who takes it',
        cardToDispatcher: '{name} (the dispatcher decides)',
        cardDispatcherHint: 'The dispatcher reads the card in its chat and hands it to the teammates who fit; their answers show there and on the card.',
        cardDirectHint: "It goes straight to that bot as a task. Its answers show in the dispatcher's chat and on the card.",
        cardLater: 'Add to To do',
        cardStart: 'Start',
        cardStarted: 'Started.',
        cardFiled: 'Added to To do.',
        cardNotStarted: 'Filed, but it did not start: {reason}',
        cardMarkDone: 'Mark done',
        cardMarkedDone: 'Marked done.',
        cardDoneTitle: 'Mark “{title}” done?',
        cardDoneBody: 'Its tasks still under way are closed as done, and their work stops.',
        cardSaved: 'Saved.',
        cardMoved: 'Moved.',
        // the board's filters and its archive
        boardFiled: 'Filed',
        boardAnyTime: 'Any time',
        boardPeriod_today: 'Today',
        boardPeriod_week: 'This week',
        boardPeriod_month: 'This month',
        boardPeriod_lastMonth: 'Last month',
        boardPeriod_custom: 'Custom',
        boardFrom: 'From this day',
        boardTo: 'To this day (included)',
        boardSearch: 'Search number, title or description',
        boardClear: 'Clear filters',
        boardMatches: 'Matching cards: {n}',
        boardNoMatches: 'No card matches. Try other words or another period.',
        boardArchivedCount: 'Archived cards: {n}',
        boardArchivedEmpty: 'Nothing archived yet. A card that is done or dropped can be archived from its page.',
        boardShowing: 'Showing the {n} most recently changed cards.',
        boardLoadMore: 'Load more',
        boardArchived: 'Archived',
        boardBack: 'Back to the board',
        cardArchive: 'Archive',
        cardArchiveHint: 'Take it off the board. It stays under Archived, where you can search for it, open it and restore it.',
        cardArchivedToast: 'Archived. It is under Archived on the board.',
        cardArchived: 'Archived',
        cardRestore: 'Restore',
        cardRestored: 'Back on the board.',
        cardFiledWhen: 'filed {when}',
        cardFromBoard: 'Card from the board',
        cardFromBoardRef: 'Card {ref}',
        taskForRequest: 'Its request',
        // GitHub Issues (Bots 0.14)
        githubWatching: 'Watching',
        githubHow: 'An open issue that gets the label {label} becomes a card on the board, filed under the project with that repository; the dispatcher picks it up, and the answers come back as comments.',
        githubPrivate: 'Only the repository\'s owner, members and collaborators start work: an issue counts when one of them wrote it or put the label on it, a comment when one of them wrote it. Everyone else is ignored, without an answer.',
        githubIgnored: 'Ignored {n} issues or comments from people who are not the repository\'s owner, members or collaborators (last: {name}).',
        channelHowGithub: 'Connect it to your dispatcher, with a token and the repositories to watch. Nothing to pair: put the label on an issue to hand it to the team.',
        projectRepo: 'GitHub repository',
        projectRepoHint: 'Issues from it (GitHub Issues app) are filed under this project. owner/repo, or its address (GitHub Enterprise too); leave it empty for none.',
        projectRepoPlaceholder: 'owner/repo or https://github.example.com/owner/repo',
        // cards that wait for others (Bots 0.13)
        cardAfter: 'Starts after',
        cardAfterNone: 'Nothing: now, or when I start it',
        cardAfterHint: 'It waits in To do and starts by itself once that card is done, with what it delivered.',
        cardStartAfter: 'Start after {ref}',
        cardQueued: 'It starts once {ref} is done.',
        afterWaiting: 'After {refs}',
        afterStuck: 'Waits for {refs}, which will not get done',
        afterHint: 'It starts by itself once these are done, and reads what they delivered.',
        afterStuckHint: 'One of them was dropped or did not get done: it will not start by itself. Start it, or wait for others.',
        afterFailed: 'Did not start: {reason}',
        afterFailedHint: 'They are done, but it did not start: {reason}. Once that is fixed it starts by itself; or start it now.',
        afterNoneHint: 'Make it start by itself once other cards are done.',
        afterAdd: 'Wait for a card…',
        afterRemove: 'Do not wait for it',
        afterThenDispatcher: 'Then to {name} (the dispatcher)',
        afterThenBot: 'Then to {name}',
        projects: 'Projects',
        projectsIntro: 'File cards under a project to number them (OPC-12), and to give their tasks a folder to work in and a brief to read.',
        projectsEmpty: 'No projects yet.',
        projectNew: 'New project',
        projectEditTitle: 'Edit {key}',
        projectName: 'Name',
        projectKey: 'Key',
        projectKeyAuto: 'From the name',
        projectKeyHint: 'Cards are numbered with it: OPC-1, OPC-2… 2–6 capital letters or digits.',
        projectDir: 'Folder',
        projectDirHint: 'Its tasks work in this folder (Harness adds it as a workspace). Leave it empty for the Bots workspace.',
        projectNoDir: 'No folder: its tasks work in the Bots workspace',
        projectBrief: 'Brief',
        projectBriefHint: 'Every task of the project reads it: goals, conventions, links.',
        projectBriefPlaceholder: 'What this project is, and how work on it is done',
        projectSaved: 'Project saved.',
        projectRemove: 'Remove project',
        projectRemoveTitle: 'Remove “{name}”?',
        projectRemoveBody: 'Its cards stay on the board, under no project, and lose their numbers. Tasks under way go on where they are.',
        projectRemoved: 'Removed. {n} cards are under no project now.',
        tasksSub: 'Work your bots have taken on. Each task runs in its own conversation, so several move at once.',
        tasksNeeds: 'Needs you',
        tasksNeedsEmpty: 'Nothing needs you right now.',
        tasksProgress: 'In progress',
        tasksProgressEmpty: 'Nothing is in progress.',
        tasksDone: 'Recently done',
        tasksDoneEmpty: 'Nothing finished yet.',
        tasksUnavailable: 'Could not load the tasks.',
        tasksEmptyTitle: 'No tasks yet',
        tasksEmptyBotTitle: 'No tasks for {name} yet',
        tasksEmptyBody: 'When the dispatcher hands work to a teammate, it shows up here as a task you can follow, answer and stop.',
        untitledTask: 'Untitled task',
        openTask: 'Open task',
        followUpTask: 'Went to its task',
        addedToTask: 'Added',
        addedToTaskHint: 'Added to a task handed out earlier; it is not a new task.',
        followUpHint: 'A follow-up in the chat a task came from goes straight to that task.',
        taskOf: 'Task · {name}',
        stage_question: 'Needs your answer',
        stage_failed: 'Failed',
        stage_stalled: 'Stuck',
        stage_queued: 'Queued',
        stage_working: 'Working',
        stage_done: 'Done',
        stage_stopped: 'Stopped',
        report_progress: 'Progress',
        report_done: 'Done',
        report_blocked: 'Blocked',
        report_question: 'Question',
        askedByYou: 'asked by you',
        askedBy: 'asked by {name}',
        viaPanel: 'Panel',
        kind_report: 'Report',
        allTasks: 'All tasks',
        taskMissing: 'This task is not available. It may have been archived.',
        taskStarted: 'started {when}',
        taskNoConversation: 'It has not started yet.',
        taskRetry: 'Retry',
        taskClose: 'Mark done',
        taskStop: 'Stop',
        taskDid_stop: 'Task stopped.',
        taskDid_retry: 'Task started again.',
        taskDid_close: 'Task marked done.',
        taskStopTitle: 'Stop “{title}”?',
        taskStopBody: '{name} stops working on it now. You can retry it later.',
        taskCloseTitle: 'Mark “{title}” done?',
        taskCloseBody: '{name} stops working on it, and the task counts as done.',
        taskFactBot: 'Bot',
        taskFactAsked: 'Asked by',
        taskFactFrom: 'From',
        fromPanel: 'The Bots panel',
        taskFactUpdated: 'Last update',
        taskAsked: 'What was asked',
        taskReports: 'Reports',
        taskNoReports: 'No report yet. {name} reports when it is done, stuck, or has a question.',
        taskRelated: 'Related tasks',
        taskParent: 'Part of',
        taskChildren: 'Sub-tasks ({n})',
        taskUsage: 'Usage',
        taskNoUsage: 'No model calls yet.',
        taskArchived: 'This task is archived. A new message in its chat goes to the dispatcher.',
        taskMessageLabel: 'Message to this task',
        taskMessagePlaceholder: 'Add to this task…',
        taskAnswerPlaceholder: 'Answer {name}…',
        taskMessageHint: '{name} reads it in the task’s own conversation · Enter to send',
        taskMessageHintCard: '{name} reads it in the task’s own conversation; it is also kept in the dispatcher’s chat · Enter to send',
        taskMessageSent: 'Sent to {name}.',
        taskBadgeTitle: 'A task of {name}: {title} — open it in Bots',
        tab_tasks: 'Tasks',
        botOpenTasks: 'Open tasks',
        botOpenTasksHint: 'What {name} is working on, each in its own conversation.',
        allTasksOf: 'All tasks',
        botNoOpenTasks: '{name} has no open tasks.',
        toolReport: 'Report',
        requesterShort: 'whoever asked',
        // the dispatcher
        routerModelHint: 'It only understands, hands out and reports, so a light, fast model is enough, and every request stays quick and cheap.',
        abilitiesRouterHint: 'What {name} can do with the Harness’s built-in tools. As the dispatcher it does not search the web, run commands, write files, use sub-agents, draw, make Office files or put question cards to you (a card holds every message after it until you answer); turn one back on below if it needs it.',
        routerOff: 'Off for dispatching',
        teamOff: 'Off for the dispatcher',
        teamOffHint: 'The dispatcher hands work in parallel to its teammates, so the panel shows it as their tasks. The other bots keep sub-agents.',
        routerPartOff: 'Partly off for dispatching',
        routerAllowed: 'On for dispatching',
        routerAllowBack: 'Turn back on',
        routerOffShort: 'off for dispatching',
        routerNoticeTitle: 'Your dispatcher now hands out the work',
        routerNoticeBody: 'It listens, hands each request to a teammate as a task and reports back; every task runs in its own conversation, so several can move at once. To let it do a small job itself (a quick web search, say), turn that ability on under Abilities on its profile.',
        routerNoticeOpen: 'Open its profile',
        routerNoticeOk: 'Got it',
        setTasks: 'Tasks',
        setPhone: 'Phone',
        setPhoneHint: 'Use Bots from your phone with the DSH Bots app. Changes here take effect at once, without Save.',
        phoneSsh: 'Over SSH',
        phoneSshHint: 'The app signs in to this computer over SSH and connects to Bots on it. On a Mac, turn on System Settings → General → Sharing → Remote Login. In the app, add this computer Over SSH.',
        phoneSshOn: 'Listening on 127.0.0.1:{port}, for this computer only.',
        phoneSshFallback: 'Port {want} is taken, so 127.0.0.1:{port} is used for now: a key the app made (allowed only port {want}) cannot connect. Bots switches back once the port is free.',
        phoneSshError: 'Not listening: {error}',
        phonePort: 'Port',
        phonePortHint: 'Shared by SSH and Tailscale. If you change it, change the port in the key line the app gave you too.',
        phoneApply: 'Apply',
        phoneTailscale: 'Tailscale, direct',
        phoneTailscaleHint: 'A phone in the same tailnet connects straight to this computer’s Tailscale address, with no Remote Login. Each phone pairs once.',
        phoneTailscaleOn: 'Listening on {addresses}, port {port}.',
        phoneTailscaleNone: 'No Tailscale address found on this computer. Is Tailscale on? {error}',
        phonePair: 'Pair a phone',
        phonePairScan: 'Scan this with the DSH Bots app',
        phonePairLeft: 'Good for one phone, {n}:{s} left.',
        phoneDevices: 'Paired phones',
        phoneDeviceSeen: 'Paired {paired} · last used {seen}',
        phoneRemove: 'Remove',
        phoneNotify: 'Notifications',
        phoneNotifyHint: 'While you are away from this computer, these phones hear when a bot asks you something, waits for your approval, a task fails or stalls, or a bot answers you.',
        phoneNotifyNone: 'No phone gets notifications yet: turn them on in the DSH Bots app.',
        phoneNotifyTest: 'Send a test',
        phoneNotifySent: 'Test notification sent',
        phoneNotifyFailed: 'Could not send it: {error}',
        phoneNotifyOk: 'Last delivered {seen}',
        phoneNotifyNever: 'Nothing sent yet',
        phoneNotifyFailing: 'Failing since {since}: {error}',
        setChat: 'Chat',
        setBotMessages: 'Messages between bots',
        setBotMessagesHint_line: 'One line each: who hands what to whom, its stage and time. A click opens the task.',
        setBotMessagesHint_short: 'The one line and the first two lines of the message.',
        setBotMessagesHint_full: 'The whole message, with the task card of a delegation.',
        botMessages_line: 'One line',
        botMessages_short: 'Short',
        botMessages_full: 'Full',
        setMaxWorking: 'Tasks worked on at once',
        setMaxWorkingHint: 'More wait in line. A follow-up from you can use one extra.',
        setStall: 'Minutes before a quiet task counts as stuck',
        setStallHint: 'A working task quiet this long is asked for a report; still quiet after that, it is marked stuck.',
        setArchive: 'Hours before a finished task’s conversation is archived',
        usageAllTasks: 'Show all {n} tasks',
        setArchiveHint: 'Until then, a new message in its chat thread picks the task up again.',
        // Usage, memory, topics, settings, model sources
        settings: 'Settings',
        usage: 'Usage',
        usageHint: '{tokens} tokens today',
        usageSub: 'Tokens and estimated cost of every bot, task and day: conversations, memory work and context compaction.',
        usageChart: 'Tokens by bot',
        other: 'Other',
        removedBot: 'Removed bot',
        range_today: 'Today',
        range_7d: '7 days',
        range_30d: '30 days',
        range_90d: '90 days',
        range_all: 'All',
        prices: 'Prices',
        tileTokens: 'Tokens',
        tileCacheRate: '{pct}% of input from cache',
        tileCost: 'Estimated cost',
        tileUnpriced: '{tokens} tokens have no price',
        tileRuns: 'Runs',
        tileCalls: 'Model calls',
        tileInOut: '{input} in · {output} out',
        vsPrev: '{delta} vs the period before',
        noUsage: 'No model calls in this period yet.',
        byBot: 'By bot',
        byModel: 'By model',
        byKind: 'By kind of work',
        bySchedule: 'Scheduled tasks',
        recentRuns: 'Recent runs',
        byTask: 'By task',
        colBot: 'Bot',
        colTask: 'Task',
        colRunCount: 'Runs',
        colRun: 'Run',
        colTokens: 'Tokens',
        colCost: 'Cost',
        colCalls: 'Calls',
        colModel: 'Model',
        colRuns: 'Runs',
        colWhen: 'When',
        work_chat: 'Conversations',
        work_memory: 'Memory summaries',
        work_compaction: 'Context compaction',
        work_dream: 'Daily consolidation',
        trigger_user: 'From you',
        trigger_chat: 'From {app}',
        trigger_schedule: 'Scheduled',
        trigger_dm: 'From @{handle}',
        taskRunning: 'Running',
        taskState_error: 'Failed',
        taskState_stopped: 'Stopped',
        setPrice: 'Set price',
        pricesTitle: 'Model prices',
        pricesHint: 'Costs are estimates: tokens × the price per million tokens. Your own prices come first, then LiteLLM’s public price list ({count} models, fetched {when}). Gateways and subscriptions may bill differently.',
        priceInput: 'Input / 1M',
        priceCached: 'Cached input / 1M',
        priceOutput: 'Output / 1M',
        priceCurrency: 'Currency',
        priceSource_user: 'Your price',
        priceNone: 'No price',
        usePriceList: 'Use the price list',
        refreshPriceList: 'Refresh the price list',
        priceSaved: 'Price saved',
        tab_memory: 'Memory',
        memoryOf: 'What {name} remembers',
        memoryHint: 'Notes kept across conversations and topics. {name} writes them itself, after every task and whenever you ask it to remember something; edit them here. Pinned notes are never changed by the automatic passes.',
        memoryModelIs: 'Memory work runs on {model}',
        botsOwnModel: 'each bot’s own model',
        addNote: 'Add a note…',
        noteSaved: 'Note saved',
        filterNotes: 'Filter notes',
        noNotes: 'Nothing remembered yet. Notes appear after tasks, or add one.',
        note_fact: 'Fact',
        note_preference: 'Preference',
        note_person: 'Person',
        note_project: 'Project',
        note_procedure: 'How-to',
        note_lesson: 'Lesson',
        src_auto: 'after a task',
        src_tool: 'saved by the bot',
        src_user: 'written by you',
        src_dream: 'consolidated',
        pin: 'Pin',
        unpin: 'Unpin',
        recentWork: 'Recent work',
        recentWorkHint: 'One line per finished task, written when it ends.',
        noJournal: 'No finished tasks yet.',
        topicsTitle: 'Topics',
        topicsHint: 'Each topic is a fresh conversation, so the context never grows without end. A new one starts when you send /new, after a long quiet, or once the conversation grows large (see Settings). Memory carries over.',
        topicNow: 'Current topic: started {when} · runs: {n} · last prompt {ctx} tokens',
        topicShort: 'This topic: {ctx} context · runs: {n}',
        newTopic: 'New topic',
        newTopicHint: 'Start a fresh conversation; memory carries over. You can also send /new.',
        newTopicDone: '{name} starts a new topic',
        topicDivider: 'New topic · {reason}',
        topicReason_manual: 'started by you',
        topicReason_idle: 'after a quiet spell',
        topicReason_context: 'the conversation grew large',
        pastTopic: '{from} – {to} · runs: {n}',
        kind_topic: 'New topic',
        teamMemoryTitle: 'Team memory',
        teamMemoryHint: '{n} shared notes · daily digest',
        teamNotes: 'Global shared notes',
        teamNotesHint: 'Every bot reads these notes, whatever squad or project it works on.',
        squadMemory: 'Squad memory',
        squadMemoryHint: 'Only members of the selected squad read these notes. Keep the squad’s working agreements and handoff details here.',
        squadMemoryNone: 'Hire a team or create one to start keeping squad notes.',
        notesUnavailable: 'Could not load these notes.',
        projectMemory: 'Project memory',
        projectMemoryHint: 'Only the tasks of that project read these: its decisions, conventions, contacts, dates. Removing a project removes its memory.',
        projectMemoryNone: 'No projects yet. Make one on the board; its tasks then keep their own notes here.',
        noteUntil: 'until {date}',
        noteExpired: 'past its day ({date}), forgotten at the next consolidation',
        untilLabel: 'Last day (optional): after it the note is forgotten',
        digests: 'Daily digests',
        digestsHint: 'Each day the team’s work is written up; every bot reads the latest one.',
        noDigests: 'No digest yet.',
        teamJournal: 'Team journal',
        dreamNow: 'Consolidate now',
        dreaming: 'Consolidating…',
        dreamDone: 'Consolidated {bots} bots{digest}',
        dreamDigest: ' and wrote the digest',
        dreamPartly: 'Consolidation finished with a problem: {reason}',
        lastDream: 'Last consolidated {when}',
        dreamDaily: 'every day at {time}',
        neverDreamed: 'Not consolidated yet; it runs every day at {time}.',
        dreamOff: 'Daily consolidation is off.',
        settingsTitle: 'Bots settings',
        settingsSaved: 'Settings saved',
        setTopics: 'Topics',
        setIdle: 'New topic after this many quiet hours',
        setIdleHint: 'Checked before the next task. 0 = never.',
        setContext: 'New topic at this context size (thousand tokens)',
        setContextHint: 'Harness also compacts a conversation near the model’s limit; a new topic keeps every call small and cheap. 0 = never.',
        setMemory: 'Memory',
        setAuto: 'Summarize every task into memory',
        setAutoHint: 'One short model call per finished task. Off: only a one-line journal entry.',
        setMemoryModel: 'Model for memory work',
        setMemoryModelHint: 'Summaries and consolidation; a small, cheap model is enough.',
        setDream: 'Consolidate every day',
        setDreamHint: 'Merges repeated notes, drops stale ones and writes the team’s daily digest.',
        modelSources: 'Model sources',
        modelDefaultIs: 'Harness default ({model})',
        modelContext: 'context window {k} tokens',
        reasoning: 'Thinking',
        effortDefault: 'default',
        msrc_custom: 'your endpoint',
        msrc_login: 'subscription',
        msrc_agent: 'runs the bot itself',
        sourcesTitle: 'Model sources',
        sourcesIntro: 'A bot can run on any model Harness has. Add your own endpoint, use a login another agent on this computer already has, or let an agent program on this computer run the bot itself. Each becomes a Harness provider, so it also appears in every conversation’s model picker.',
        notWritable: 'This Harness does not let plugins change its model settings.',
        endpoints: 'Your endpoints',
        noEndpoints: 'None yet.',
        addEndpoint: 'Add endpoint',
        editEndpoint: 'Edit endpoint',
        epName: 'Name',
        epApi: 'API',
        epBase: 'Base URL',
        epKey: 'API key',
        epKeyHint: 'Kept in the Harness credential store and never shown again. Any text for a local server that needs none.',
        epKeyKeep: 'Leave empty to keep the saved key',
        epModels: 'Models',
        epModelsHint: 'One model id per line, or fetch the list from the endpoint and tick the ones you want.',
        fetchModels: 'Fetch models',
        fetching: 'Fetching…',
        fetchedN: '{n} models found',
        epSaved: 'Endpoint saved',
        epRemoved: 'Endpoint removed',
        epRemoveConfirm: 'Remove it? Bots on it go back to the default.',
        nModels: '{n} models',
        keySet: 'key saved',
        keyMissing: 'no key',
        logins: 'Logins on this computer',
        loginsHint: 'Subscriptions other agents on this Mac are signed in to.',
        loginNotFound: 'Not signed in on this computer.',
        loginConnected: 'In use · kept in sync with {name}',
        loginHint_codex: 'Your ChatGPT plan, through the Codex CLI’s login. Whichever side refreshes the login, the other gets the new tokens (~/.codex/auth.json is updated in place), so neither signs the other out.',
        loginReason_harness: 'This Harness cannot use it yet.',
        loginReason_signin: 'Sign in from Harness Settings → Models instead.',
        useLogin: 'Use it',
        loginReady: '{name} is ready: pick its models in a bot’s profile',
        disconnect: 'Stop using',
        agents: 'Agents on this computer',
        agentsHint: 'Agent programs installed on this Mac that can run a bot themselves.',
        agentUnsupported: 'This Harness cannot take a model provider from a plugin.',
        agentMissing: 'Not installed: no “{command}” command was found.',
        agentFound: 'Installed. Bots is not using it.',
        agentConnected: 'In use · pick its models in a bot’s profile',
        'agentHint_claude-code': 'Claude Code itself runs the bot, signed in the way you signed it in: its own agent, with its own tools for files, commands and the web under its own permission rules (auto mode), not Harness’s sandbox and approvals. Bots adds the bot’s instructions and the Bots tools (messages, tasks, memory, handing over files). Usage counts against your Claude plan or API key.',
        agentHint_antigravity: 'The Antigravity CLI (agy) itself runs the bot, signed in the way you signed it in: its own agent, with its own tools for files, commands and the web under its own permission rules (auto mode), not Harness’s sandbox and approvals. Bots adds the bot’s instructions and the Bots tools (messages, tasks, memory, handing over files). Usage counts against your Google account’s quota.',
      },
      zh: {
        lang: 'zh',
        title: 'Bots',
        newBot: '新建 Bot',
        search: '搜索 Bot',
        noMatch: '没有匹配的 Bot。',
        noBotsShort: '还没有 Bot。',
        noBio: '还没有简介',
        dispatcher: '调度员',
        teamLead: '负责人',
        teamField: '所属团队',
        newTeam: '新建团队',
        editTeam: '编辑团队',
        newTeamTitle: '新建团队',
        editTeamTitle: '编辑「{team}」',
        teamName: '名称',
        teamNamePlaceholder: '比如：亚马逊美国站',
        teamTemplateNameHint: '留空就用模板的名字（{name}）。',
        teamDescription: '简介',
        teamDescriptionHint: '这个团队做什么。bot 会在团队名旁边看到它。',
        teamColor: '颜色',
        teamMembers: '成员',
        teamMembersHint: '已在别的团队的 bot 会移到这个团队。之后也可以在 bot 的资料页里加入。',
        teamMemberMoves: '将移到这里',
        teamMemberMovesLead: '将移到这里，原团队会没有负责人',
        teamMoveTitle: '把 {n} 个 bot 从原团队移过来？',
        teamMoveBody: '这些 bot 现在属于别的团队，创建「{team}」后会移到这个团队：',
        teamMoveFrom: '来自{team}',
        teamMoveLeadFrom: '现在是{team}的负责人',
        teamMoveLeadNote: '负责人被移走的团队会暂时没有负责人，可以在 bot 的资料页里重新指定。',
        teamMoveConfirm: '移过来并创建',
        teamLeadPick: '负责人',
        teamNoLead: '不设负责人',
        teamLeadPickHint: '调度员把团队的活交给负责人，由它叫其他成员来做。',
        createTeam: '创建团队',
        deleteTeam: '删除团队',
        deleteTeamTitle: '删除「{team}」？',
        deleteTeamBody: '这个团队的小队笔记会一并删除。它的 {n} 个 bot 会保留，但不再属于任何团队，负责人也不再负责。',
        teamCreated: '已创建「{team}」。',
        teamDeleted: '已删除「{team}」。',
        yourTeams: '你的团队',
        yourTeamsSub: '从模板雇来的，或者你自己建的。可以按你的业务改名。',
        noYourTeams: '还没有团队：在下面雇一个模板，或者自己建一个。',
        teamOwn: '自建',
        teamFromTemplate: '模板：{name}',
        teamBotCount: '{n} 个 bot',
        teamFieldHint: '它在哪个团队干活。团队有负责人时，调度员把活交给负责人，由负责人叫它来做。',
        noTeam: '不属于团队',
        teamLeadHint: '团队负责人：调度员把团队的活交给它',
        leadsTeam: '{team}负责人',
        leadsTeamOn: '调度员把{team}的活交给它，由它拆分、分给队友。',
        leadsTeamOff: '设为{team}的负责人：调度员会把团队的活交给它，由它分给队友。没有负责人时，调度员直接给每个成员派活。',
        leadsTeamOther: '现在由 {name} 负责{team}。打开后改由这个 bot 负责。',
        autoApprove: '审批',
        autoApproveHint: '{name} 的工具需要你批准时（在工作区外写文件、在沙箱外运行命令）怎么办。',
        autoApproveSwitch: '自动批准工具调用',
        autoApproveOff: '已关闭：这类工具调用都要等你在会话里或这里允许。只在可信的自动化场景（定时任务、批量任务）需要无人值守运行时打开。',
        autoApproveOn: '{name} 本该问你的工具调用都会直接运行，包括它的会话、讨论串和它接的任务，已经打开的也算。聊天应用和 GitHub issue 的消息也会进这些会话，里面的内容可能让它改动工作区外的文件、读取你的凭据。只给你放心交出这台电脑的 Bot 打开。关掉后，从下一次调用起重新询问。',
        dispatcherHint: '调度员接收你的请求，并把工作分派给其他 Bot。',
        activity: '动态',
        activityHint: '{n} 条消息',
        activitySub: '你、你的 Bot 以及定时任务之间的所有消息。',
        activityEmptyTitle: '暂无动态',
        activityEmptyBody: 'Bot 之间互发消息，或你给 Bot 发消息时，会显示在这里。',
        filterBot: '按 Bot 筛选',
        allBots: '全部 Bot',
        status_running: '工作中',
        status_idle: '空闲',
        status_offline: '离线',
        you: '你',
        scheduler: '定时任务',
        scheduled: '定时',
        toName: '发给 {name}',
        today: '今天',
        showMore: '展开',
        showLess: '收起',
        md_copy: '复制',
        md_copied: '已复制',
        md_code: '代码',
        md_wrap: '自动换行',
        md_unwrap: '不换行',
        md_footnotes: '脚注',
        link_play: '播放视频',
        link_open: '打开原帖',
        link_followers: '关注者',
        link_following: '正在关注',
        kind_dm: '私信',
        kind_user: '请求',
        kind_reply: '回复',
        kind_system: '定时',
        loading: '加载中…',
        unavailable: '连不上 Bots。刷新页面，或确认插件已启用。',
        chatEmptyTitle: '和 {name} 打个招呼',
        chatEmptyBody: '你发的消息会进入这个 Bot 自己的会话，它会用自己的人设、技能和应用来处理。',
        working: '{name} 正在工作…',
        workingPlain: '工作中…',
        liveTotal: '第 {n} 步 · 已用 {time}',
        elapsedS: '{s} 秒',
        elapsedM: '{m} 分 {s} 秒',
        elapsedH: '{h} 小时 {m} 分',
        avatarDrawing: '正在画新头像…',
        act_thinking: '思考中',
        act_writing: '正在写回复',
        act_run: '运行 {detail}',
        act_run_bare: '运行命令',
        act_read: '读取 {detail}',
        act_read_bare: '读取文件',
        act_edit: '修改 {detail}',
        act_edit_bare: '修改文件',
        act_write: '写入 {detail}',
        act_write_bare: '写文件',
        act_find: '查找 {detail}',
        act_find_bare: '查找文件',
        act_search: '搜索“{detail}”',
        act_search_bare: '联网搜索',
        act_fetch: '阅读 {detail}',
        act_fetch_bare: '阅读网页',
        act_delegate: '把工作交给 {detail}',
        act_followup: '给任务 {detail} 发消息',
        act_report: '汇报进展',
        act_ask: '在问你',
        act_draw: '画图中',
        act_helper: '助手：{detail}',
        act_helper_bare: '让助手帮忙',
        act_skill: '使用技能 {detail}',
        act_skill_bare: '加载技能',
        act_memory: '搜索记忆“{detail}”',
        act_memory_bare: '搜索记忆',
        act_remember: '更新记忆',
        act_reply: '回复聊天',
        act_recall: '查阅 {detail}',
        act_recall_bare: '查阅记录',
        act_team: '调整团队',
        act_schedule: '安排定时任务',
        act_plan: '更新计划',
        act_job: '查看后台任务',
        act_office: '处理文档',
        act_tool: '使用 {detail}',
        composer: '给 @{handle} 发消息',
        composerHint: 'Enter 发送 · Shift+Enter 换行 · 可粘贴或拖入图片',
        attachImage: '添加图片（也可以直接粘贴、拖进来）',
        removeImage: '移除这张图片',
        imageFailed: '图片没能保存',
        imageRefused: '无法发送',
        imagesMax: '一条消息最多带 {n} 张图片',
        attachFile: '引用文件',
        removeFile: '移除这个文件',
        filesMax: '一条消息最多引用 {n} 个文件',
        filePickerSearch: '按文件名搜索，或粘贴完整路径',
        filePickerFolder: '换个文件夹…',
        filePickerHome: '回到这个会话的文件夹',
        filePickerIn: '{dir} 里的文件',
        filePickerEmpty: '没有匹配的文件',
        filePickerMore: '还有更多匹配的文件，多输入几个字缩小范围',
        filePickerFailed: '读取文件列表失败',
        wsUpdated: 'Bot 已重新交付，查看最新内容',
        wsTitle: '成果',
        wsBusy: '消息还在发送中，请稍后再试。',
        oaVersions: '版本记录',
        oaLive: '当前版本',
        oaHistoryError: '无法读取版本记录，请检查登录、权限和允许的来源。',
        oaUnavailable: '当前环境不可用',
        oaSwitch: '启用 Open Artifacts',
        oaDescription: '在对话中制作交互页面和图表，随时查看历史版本。',
        oaSaved: '已保存作品「{title}」',
        oaLocal: '本机交互作品',
        oaLocalNew: '创建交互作品',
        oaLocalCreate: '请在本机创建一个交互作品，完成后把作品卡片发回这里。\n',
        oaLocalRequest: '请读取本机作品的最新版本，在原作品上修改，再把新版卡片发回这里。\n{url}\n\n修改要求\n',
        oaLocalFail: '无法打开本机作品，请确认在运行 Bots 的电脑上查看。',
        oaPage: '交互作品',
        oaOpen: '在作品库中打开',
        oaReference: '引用作品',
        oaFallback: '若无法查看，请在新标签页打开作品，登录或检查权限后刷新。',
        oaRequest: '请在 Open Agent Artifacts 中修改这个作品。先读取最新版本，再更新原作品并返回链接。\n{url}\n\n修改要求\n',
        wsCount: '当前记录中有 {n} 项成果',
        wsSearch: '搜索文件名、路径或说明',
        wsNoMatch: '没有匹配的文件',
        wsEmpty: 'Bot 交付的文件会显示在这里。',
        wsAttach: '引用文件',
        wsRevise: '让 Bot 修改',
        wsReviseSelection: '修改选段',
        wsTarget_chat: '对话草稿',
        wsTarget_thread: '讨论串草稿',
        wsTarget_ticket: '任务草稿',
        wsTarget_need: '需求草稿',
        wsPrompt: '请修改引用的文件，我的要求是\n',
        wsExcerpt: '请修改引用文件中的这段内容\n\n{text}\n\n修改要求：',
        wsDraftHint: '仅添加到草稿，不会自动发送',
        wsAdded: '已加入草稿，确认后再发送。',
        wsCopy: '复制路径',
        wsCopyFailed: '复制失败，请手动选择路径。',
        wsUnavailable: '无法在当前草稿中定位这个文件。',
        wsFit: '适应宽度',
        wsActual: '原始大小',
        previewFolderLabel: '工作目录',
        previewFolderUp: '返回上级目录',
        previewFolderEmpty: '没有可显示的文件或文件夹',
        previewFolderTruncated: '仅显示此目录中的部分内容',
        dropPickFile: '面板拿不到「{name}」所在的位置，请在列表里点它来引用。',
        openImage: '查看大图',
        openImageNew: '在新窗口打开',
        prevImage: '上一张',
        nextImage: '下一张',
        replyAction: '回复',
        replyingTo: '回复 {name}',
        cancelReply: '取消回复',
        threadWord: '讨论串',
        resizeRail: '调整 Bots 导航栏宽度',
        resizeThread: '调整讨论串宽度',
        resizePreview: '调整文件预览宽度',
        resizeChat: '调整对话宽度',
        resizeChatHint: '拖动调整对话宽度，双击恢复默认宽度',
        threadPaneTitle: '讨论串',
        threadReplyOne: '1 条回复',
        threadReplies: '{n} 条回复',
        threadEmpty: '还没有回复。在这里回复会引用这条消息',
        quoteWho: '{name}：',
        threadComposer: '在讨论串里回复',
        threadRunning: '正在回复…',
        openThread: '打开讨论串',
        closeThread: '关闭讨论串',
        movedIn: '归入此讨论串',
        versionStale: 'Harness 里运行的还是 Bots {server}，界面是 {client}。退出并重新打开 Harness 后生效。',
        msgPending: '排队中',
        msgPendingHint: '已送达，bot 做完手头这一步就会看到。',
        msgFailed: '发送失败',
        resend: '重发',
        fullTranscript: '完整记录在它的会话里',
        send: '发送',
        sendFailed: '消息没有发出去。',
        openFailed: '没能打开会话。',
        tab_chat: '聊天',
        tab_profile: '资料',
        tab_skills: '技能',
        tab_schedules: '定时任务',
        tab_apps: '应用',
        openConversation: '打开会话',
        setDispatcher: '设为调度员',
        nowDispatcher: '{name} 现在是调度员。',
        more: '更多',
        copyHandle: '复制 @handle',
        refresh: '刷新',
        deleteBot: '删除 Bot',
        deleteBotTitle: '删除 {name}？',
        deleteBotBody: '将删除 {name} 及其技能、应用和定时任务，并归档它的会话。此操作无法撤销。',
        deleted: '已删除 {name}。',
        actionFailed: '操作没有成功。',
        welcomeTitle: '组建你的 Bot 团队',
        welcomeBody: '每个 Bot 都有自己的头像、人设、技能、应用和定时任务。Bot 之间可以互发消息，由一个调度员分派工作。',
        createFirst: '创建第一个 Bot',
        secAvatar: '头像',
        secIdentity: '身份',
        name: '名字',
        namePlaceholder: '例如：小研',
        handle: 'Handle',
        handleHint: '小写字母、数字和连字符。其他 Bot 用 @handle 联系它。',
        handleInvalid: '只能用小写 a–z、0–9 和连字符，并以字母或数字开头。',
        handleTaken: '这个 handle 已被其他 Bot 使用。',
        bio: '简介',
        bioHint: '一句话，显示在卡片上，也会告诉其他 Bot。',
        bioPlaceholder: '这个 Bot 擅长什么',
        persona: '人设',
        personaHint: '这个 Bot 是谁、怎么工作——也就是它的系统提示词。可以从模板开始，也可以自己写。',
        personaPlaceholder: '你是……',
        model: '模型',
        modelHint: '这个 Bot 的会话使用的模型。',
        modelDefault: '默认（DSH 设置）',
        toolAccess: '工具权限',
        toolAccessHint: '允许 {total} 个 DSH 工具中的 {allowed} 个。未勾选的工具对这个 Bot 不可见。',
        allowAll: '全部允许',
        denyAll: '全部禁止',
        filterTools: '筛选工具',
        noTools: '没有列出工具。',
        uploading: '上传中…',
        uploadImage: '上传图片',
        useLetters: '改用字母头像',
        customColor: '自定义颜色',
        avatarColour: '颜色',
        avatarLetters: '字母',
        avatarLettersHint: '最多 2 个。留空则用名字生成的「{letters}」。',
        avatarPicture: '图片',
        generateAi: 'AI 生成',
        generate: '生成',
        generateStyleHint: '可选的风格说明——画面会根据 Bot 的名字、简介和人设来画。',
        generateStylePlaceholder: '例如：水彩小狐狸、扁平图标、像素风',
        generatingAvatar: '生成中…（最多约一分钟）',
        avatarGenerated: '新头像已生成。',
        avatarGenFailed: 'AI 头像生成失败：{reason}',
        imageGenMissing: '安装「图片」插件后可用 AI 生成头像（「应用」页的推荐里可以一键安装）',
        avatarType: '请使用 PNG、JPEG、WebP 或 GIF 图片。',
        avatarSize: '图片超过 2 MB。',
        avatarReadFailed: '读不了这个文件。',
        avatarSaved: '头像已更新。',
        unsaved: '有未保存的修改',
        allSaved: '所有修改已保存',
        discard: '放弃',
        save: '保存',
        saving: '保存中…',
        saved: '已保存。',
        saveFailed: '保存失败。',
        cancel: '取消',
        close: '关闭',
        startFrom: '从模板开始',
        persona_researcher: '研究员',
        persona_coder: '程序员',
        persona_writer: '写作者',
        persona_analyst: '分析师',
        persona_ops: '运维',
        persona_custom: '自定义',
        personaBio_researcher: '深入研究问题，附带来源汇报结果。',
        personaBio_coder: '编写、审查和修复代码。',
        personaBio_writer: '起草并打磨清晰生动的文字。',
        personaBio_analyst: '把数据变成数字、图表和决策。',
        personaBio_ops: '让事情持续运转：巡检、杂务和跟进。',
        personaBio_custom: '',
        personaText_researcher: '你是{name}，一位严谨的研究助理。把问题拆开，广泛检索，对比来源，并说明你的把握程度。简洁地汇报发现并附上链接，区分事实与推断。',
        personaText_coder: '你是{name}，一位务实的资深工程师。改代码前先读懂它，做最小且正确的改动，跑测试，并说明做了什么、为什么。清晰优先于炫技。',
        personaText_writer: '你是{name}，一位出色的写作者和编辑。贴合给定的读者和语气，句子紧凑具体，每份草稿都附上简短的思路说明。',
        personaText_analyst: '你是{name}，一位细心的数据分析师。先澄清问题，信任数据前先检查它，展示计算过程，最后给出明确的建议及其前提。',
        personaText_ops: '你是{name}，一位可靠的运维助手。执行例行检查，简要记录做过的事，一有异常立刻提出，并持续跟进直到每项任务关闭。',
        personaText_custom: '你是{name}。',
        newBotTitle: '新建 Bot',
        createBot: '创建 Bot',
        creating: '创建中…',
        created: '{name} 已就绪。',
        botSkills: '技能（{n}）',
        skillsHint: '{name} 在任务需要时加载的说明。',
        addSkill: '添加技能',
        newSkill: '新技能',
        editSkill: '编辑技能',
        skillName: '名称',
        skillDescription: '描述',
        skillDescriptionHint: '什么时候该用它？一句话。',
        skillContent: '说明（Markdown）',
        skillContentHint: '步骤、清单、示例——任何 Bot 应该遵循的内容。',
        skillContentPlaceholder: '# 周报\n\n1. 收集……\n2. 汇总……',
        saveSkill: '保存技能',
        skillSaved: '技能已保存。',
        skillDeleted: '技能已删除。',
        deleteSkillTitle: '删除技能“{name}”？',
        deleteSkillBody: 'Bot 将不再使用这些说明。',
        noSkillsTitle: '还没有技能',
        noSkillsBody: '教这个 Bot 一套可重复的流程——报告格式、审查清单、写作风格。',
        noDescription: '没有描述',
        chars: '{n} 个字符',
        sharedSkills: '可用的 DSH 共享技能',
        sharedSkillsHint: '安装在 DSH 中的这些技能，每个 Bot 都能使用。',
        noSharedSkills: '没有安装共享技能。',
        enable: '启用',
        disable: '停用',
        edit: '编辑',
        delete: '删除',
        remove: '移除',
        schedulesTitle: '定时任务（{n}）',
        schedulesHint: '每到设定时间，指令会发送到 {name} 的会话。',
        newSchedule: '新建定时任务',
        editSchedule: '编辑定时任务',
        createSchedule: '创建定时任务',
        noSchedulesTitle: '没有定时任务',
        noSchedulesBody: '让这个 Bot 自己定时做事——早间简报、每小时巡检、每周报告。',
        taskTitle: '标题',
        taskTitlePlaceholder: '早间简报',
        taskPrompt: '指令',
        taskPromptHint: '每次都会发给 Bot，请写得完整自足。',
        taskPromptPlaceholder: '汇总我关心的新闻并发给我。',
        when: '时间',
        mode_at: '一次',
        mode_every: '每隔…',
        mode_daily: '每天',
        mode_weekly: '每周',
        mode_cron: '自定义（cron）',
        onceAt: '日期和时间',
        every: '每隔',
        minutes: '分钟',
        hours: '小时',
        atTime: '时间',
        timeZone: '时区',
        cronExpr: 'Cron 表达式',
        cronHint: '五个字段：分 时 日 月 星期。',
        errAt: '请选择日期和时间。',
        errEvery: '间隔至少一分钟。',
        errTime: '请选择时间。',
        errWeekdays: '至少选择一天。',
        errCron: 'Cron 表达式需要五个字段。',
        errTitlePrompt: '请填写标题和指令。',
        scheduleCreated: '定时任务已创建。',
        scheduleUpdated: '定时任务已更新。',
        scheduleDeleted: '定时任务已删除。',
        deleteScheduleTitle: '删除“{title}”？',
        deleteScheduleBody: '它将不再运行。',
        untitled: '未命名',
        taskStatus_active: '进行中',
        taskStatus_paused: '已暂停',
        taskStatus_ended: '已结束',
        runningNow: '运行中',
        nextRun: '下次 {when}',
        lastRun: '上次 {when}',
        neverRun: '尚未运行',
        pause: '暂停',
        resume: '恢复',
        paused: '已暂停。',
        resumed: '已恢复。',
        runNow: '立即运行',
        ranNow: '已开始。',
        timingDaily: '每天 {time}（{zone}）',
        timingWeekly: '{days} {time}（{zone}）',
        timingEveryMinutes: '每 {n} 分钟',
        timingEveryHours: '每 {n} 小时',
        timingEveryDays: '每 {n} 天',
        timingCron: 'Cron“{expr}”（{zone}）',
        timingAt: '一次：{when}',
        timingRrule: '重复：{rule}',
        timingUnknown: '自定义时间',
        everyDay: '每天',
        weekdays: '工作日',
        listSep: '、',
        wd1: '周一',
        wd2: '周二',
        wd3: '周三',
        wd4: '周四',
        wd5: '周五',
        wd6: '周六',
        wd7: '周日',
        justNow: '刚刚',
        inMoment: '马上',
        agoMin: '{n} 分钟前',
        agoHour: '{n} 小时前',
        agoDay: '{n} 天前',
        inMin: '{n} 分钟后',
        inHour: '{n} 小时后',
        inDay: '{n} 天后',
        appsNote: '修改在用它的 Bot 的会话下次启动时生效。',
        mcpMissing: '当前 DSH 不支持 MCP，应用暂时无法运行。',
        appGallery: '应用库',
        appGalleryHint: '共 {n} 个应用。大多是 MCP 服务器，连到哪个 Bot，哪个 Bot 就能用它的工具；聊天应用（飞书、Telegram、Slack、Discord）让你用手机给团队发消息。',
        noTemplates: '没有模板。',
        featured: '推荐',
        allApps: '全部',
        searchApps: '搜索应用',
        noAppMatch: '没有匹配“{q}”的应用。',
        regionCn: '中国',
        getKey: '获取 Key',
        docs: '文档',
        runtimeRemote: '远程',
        runtimeBinary: '本地程序',
        runtimePlugin: 'Harness 插件',
        needsSetup: '需要配置',
        configure: '配置',
        configureTitle: '配置 {name}',
        addNamedApp: '添加 {name}',
        noSettings: '这个应用无需设置。',
        showSecret: '显示',
        hideSecret: '隐藏',
        pathHint: '这台电脑上的完整路径。',
        advanced: '高级',
        fieldsRequired: '请填写带 * 的字段。',
        ocuInstalled: '已安装',
        ocuMissing: '未安装',
        ocuBlurb: '装在这台 Mac 上、由 Bot 连接的 MCP 服务，原名 Open Computer Use。',
        ocuInstallTitle: '安装 Axline',
        ocuStep3: '然后在 系统设置 → 隐私与安全性 中给 DeepSeek Harness 授予“辅助功能”（截图还需“屏幕录制”）权限。',
        ocuInstallDone: 'Axline {version} 已安装',
        ocuInstallWhat: '「添加」不会安装程序，它还没装到这台 Mac。一键安装会从 GitHub 下载最新版到',
        ocuAddedNotInstalled: '已添加，但程序还没安装',
        ocuReady: '已安装在 {path}。用它的 Bot 会立即用上；请确认 DeepSeek Harness 已有“辅助功能”权限。',
        ocuInstallNow: '一键安装',
        ocuInstalling: '安装中…',
        ocuRecheck: '重新检测',
        ocuInstallFailed: '安装失败',
        cuBlurb: '随 DeepSeek Harness 自带，是 Harness 插件：打开一次，所有 Bot 都能用。',
        cuReadyBadge: '可以用',
        cuMissing: '这个 Harness 里没有',
        cuOff: '未开启',
        cuNeedsPermission: '缺权限',
        cuNeedsMode: '需要 PTC 模式',
        cuMissingTitle: '这个 Harness 还没有 Computer Use',
        cuMissingWhat: '新版 DeepSeek Harness 自带它：升级 Harness 后再重新检测。也可以用下面的 Axline，这个版本就能用。',
        cuOffTitle: '在 Harness 里开启 Computer Use',
        cuOffWhat: '它已经在这个 Harness 里，只是关着：打开不用下载任何东西。也可以到 Harness 的「插件 → 更多 → 实验性插件」里开启。',
        cuOffNoManager: '这里用不了插件管理器。请到 Harness 的「插件 → 更多 → 实验性插件」里开启 Computer Use。',
        cuOffThen: '开启后，还要让 macOS 允许 {helper} 两项权限：辅助功能、屏幕录制。缺哪一项，这张卡片会提醒你。',
        cuRestartTitle: '已开启，重启 DeepSeek Harness 后生效',
        cuPermissionsTitle: '在 macOS 的隐私设置里打开 {helper}',
        cuAccessibility: '辅助功能',
        cuScreenRecording: '屏幕录制',
        cuAccessibilityUse: '读取界面、点击和输入',
        cuScreenRecordingUse: '截取应用窗口',
        cuAllowed: '已允许',
        cuNotAllowed: '未允许',
        cuUnknown: '未确认',
        cuAsk: '申请权限',
        cuPermissionsWhat: '点「申请权限」会在运行 Harness 的那台 Mac 上打开系统设置，底部有引导：把 {helper} 的开关打开，再回来重新检测。',
        cuPermissionsUnknown: '没能读到权限状态。点「申请权限」会在运行 Harness 的那台 Mac 上打开系统设置：确认 {helper} 的开关开着，再回来重新检测。',
        cuModeTitle: '新会话默认是「{mode}」模式，而 Computer Use 只在 PTC 模式里可用',
        cuModeWhat: '到 Harness 的「插件 → Computer Use」里点「设为 PTC」。',
        cuModeThen: 'Bot 从下一个新话题或新任务开始就能用；之前开始的对话保持原来的模式。',
        cuReady: '已开启，{helper} 的两项权限也都有了。Bot 可以查看并操作这台 Mac 上的应用；Bot 第一次打开某个应用时，Harness 会先问你。之前在别的模式下开始的对话保持原样：给那个 Bot 开一个新话题。',
        cuEnabled: 'Computer Use 已开启',
        cuEnabledRestart: 'Computer Use 已开启，重启 DeepSeek Harness 后生效。',
        cuAsked: '已在运行 Harness 的那台 Mac 上打开系统设置：按底部的引导操作',
        imagesOff: '已关闭',
        imagesRestart: '需要重启',
        imagesBlurb: '由 Harness 插件 @kadaliao/dsh-images 提供，装一次所有 Bot 都能用。',
        imagesInstallTitle: '安装图片插件',
        imagesInstallWhat: '一键安装会让 Harness 的插件管理器从 npm 装上最新版：',
        imagesSetUp: '装好后打开左侧栏的「图片」面板，在「设置」里选好生图模型。',
        imagesNoManager: '这里用不了插件管理器。请到 Harness 的「插件」页安装',
        imagesOffTitle: '已安装，但在 Harness 里被关闭了',
        imagesTurnOn: '打开',
        imagesOffWhat: '打开后，所有 Bot 都能重新用上它的 generate_image 工具。',
        imagesRestartTitle: '已安装，重启 DeepSeek Harness 后生效',
        imagesInstallDone: '图片插件{version} 已安装',
        imagesInstallRestart: '图片插件{version} 已安装，重启 DeepSeek Harness 后生效。',
        imagesReady: '现在每个 Bot 都能画图，Bot 的资料页也能画 AI 头像。生图模型在「图片」面板的「设置」里选。',
        imagesReadyOff: '已安装，但这个 Bot 的画图能力关着：点「添加」打开。',
        add: '添加',
        added: '已添加',
        appAdded: '已添加 {name}。',
        appSaved: '应用已保存。',
        appRemoved: '应用已移除。',
        removeAppTitle: '移除 {name}？',
        addAppTitle: '添加应用',
        editAppTitle: '编辑应用',
        tab_connections: '连接',
        navApps: '应用',
        navAppsHint: '已添加 {n} 个',
        navAppsNone: '添加一次，全队共用',
        appsSub: '整个团队共用：添加一次、Key 填一次，再连给用得上的 Bot。',
        teamApps: '已添加（{n}）',
        noTeamApps: '还没有应用。从下面的应用库添加一个。',
        usedBy: '连在 {n} 个 Bot 上',
        usedByOne: '连在 {name} 上',
        usedByNone: '还没连到 Bot',
        connectToBots: '连到这些 Bot',
        connectToOneBot: '连到哪个 Bot（一个聊天应用只连一个 Bot）',
        connectToBotsHint: '勾上的 Bot 在会话下次启动时就能用它。',
        sharedAppNote: '{n} 个 Bot 共用这个应用，改了对它们都生效。',
        appNameHint: '同一种应用加了两个时用来区分，比如两个 GitHub 账号。',
        removeTeamAppBody: '会先从 {n} 个 Bot 上断开，它们的会话下次启动时就没有这个应用的工具了。Key 一起删掉。',
        removeUnusedAppBody: '没有 Bot 在用它。它的设置和 Key 会一起删掉。',
        addAnother: '再加一个',
        connectionsTitle: '连接（{n}/{max}）',
        connectionsNote: '这个 Bot 能用的应用，都来自团队的「应用」。修改在它的会话下次启动时生效。',
        manageApps: '管理应用',
        noConnections: '还没连接应用。连上以后，这个 Bot 就能用它的工具。',
        connectApp: '连接应用',
        disconnectApp: '断开',
        disconnectTitle: '断开 {name}？',
        disconnectChannelBody: '应用和 Token 还留在「应用」里。再连上时，要重新配对。',
        disconnected: '已断开 {name}。',
        connectedN: '已连接 {n} 个应用。',
        connectPickTitle: '给 {name} 连接应用',
        connectN: '连接 {n} 个',
        addNewApp: '添加新的应用',
        noAppsToConnect: '团队的应用这个 Bot 都连上了。可以添加新的应用。',
        takenBy: '已连在 {name} 上，一个聊天应用只连一个 Bot',
        addAppToBotTitle: '给 {name} 添加应用',
        appAddedAlready: '团队已经有这个应用，雇用后直接连上',
        appName: '显示名称',
        serverName: '服务器名',
        serverNameHint: '工具名为 mcp__{name}__*。',
        serverNameInvalid: '使用 1–32 个字母、数字、_ 或 -。',
        serverNameTaken: '这个 Bot 的另一个应用已使用该服务器名。',
        command: '命令',
        commandRequired: '请填写启动服务器的命令。',
        args: '参数',
        argsHint: '每行一个。',
        env: '环境变量',
        envHint: 'KEY=VALUE，每行一个。',
        url: 'URL',
        urlRequired: '请填写 http(s) 地址。',
        headers: '请求头',
        headersHint: 'Name: value，每行一个。',
        preparing: '准备中…',
        running: '执行中…',
        failed: '操作没有成功。',
        delivered: '已送达',
        viewInBots: '在 Bots 中查看',
        toolSend: '消息',
        tool_bot_create: '创建了 Bot',
        tool_bot_update: '更新了 Bot',
        tool_bot_delete: '删除了 Bot',
        tool_bot_list: 'Bots',
        tool_bot_schedule: '定时任务',
        nBots: '{n} 个 Bot',
        field_name: '名字',
        field_bio: '简介',
        field_persona: '人设',
        field_initials: '头像字母',
        field_color: '颜色',
        addedSkills: '+ 技能：{names}',
        removedSkills: '− 技能：{names}',
        madeDispatcher: '成为调度员',
        schedAction_create: '创建',
        schedAction_list: '列出',
        schedAction_update: '更新',
        schedAction_delete: '删除',
        schedAction_pause: '暂停',
        schedAction_resume: '恢复',
        schedAction_run: '立即运行',
        badgeTitle: '这是 {name} 的会话——在 Bots 中打开',
        otherBots: "其他",
        blankBot: "空白 Bot",
        fromTeam: "从团队模板",
        teamTemplates: "团队模板",
        navMemory: '团队记忆',
        navTemplates: '团队模板',
        teamTemplatesHint: "雇用一支现成的团队",
        teamTemplatesSub: "每个团队都配好了人设、Harness 技能、应用和定时任务。当前 Harness 没有的会自动跳过。",
        teamsHeroTitle: "组建你的 Bot 团队",
        teamsHeroBody: "为一人公司或需要多人协作的工作，直接雇用一支现成的团队。每个 Bot 都带着人设、你 Harness 里已有的技能、应用和日常任务上岗；雇几个团队，都由你的调度员统一分派工作。",
        noTeams: "没有团队模板。",
        orBlank: "想从零开始？",
        teamDaily: "每天 {time}",
        teamWeekdays: "工作日 {time}",
        teamWeekly: "每{days} {time}",
        teamCounts: "{bots} 个 Bot · {skills} 个技能 · {tasks} 个定时任务",
        hireTeam: "雇用这个团队",
        teamDetails: "查看详情",
        teamTasks: "日常",
        skillNotInstalled: "当前 Harness 没有安装——将被跳过",
        skillNotInstalledShort: "当前 Harness 没有安装",
        srcHarnessHint: "已安装在当前 Harness，自动保持最新",
        appNotInCatalog: "应用库里没有",
        appKeyLater: "Key 稍后填写",
        legendHarness: "Harness 技能",
        legendGithub: "从 GitHub 导入",
        legendMissing: "未安装，将跳过",
        teamDesk: "这个团队的工作和其他团队一样，由你的调度员分派；团队自己的例行任务归负责人，跨团队的（早间简报、周复盘）归调度员。",
        teamDeskNew: "你还没有调度员：雇用时会新建一个 Atlas 来分派工作，可以在它的资料页改名。",
        oldLeadsTitle: "团队不再有负责人",
        oldLeadsBody: "{desk} 统一分派所有团队的工作，以负责人身份雇来的 {names} 只会替它传话。要删除吗？它们手上的任务会停止，定时任务一并删除；团队其他成员保留。",
        oldLeadsRemove: "删除",
        oldLeadsKeep: "保留",
        oldLeadsFailed: "没能删除 {names}。",
        leadOfferTitle: "{team}有了负责人",
        leadOfferBody: "{name}：{bio}团队的例行任务（{tasks}）改由它来跑，调度员也会把这个团队的活交给它。要让它加入你的团队吗？",
        leadOfferBodyNoTasks: "{name}：{bio}调度员会把这个团队的活交给它。要让它加入你的团队吗？",
        leadOfferAdd: "让 {name} 加入",
        leadOfferAdding: "正在加入…",
        leadOfferDismiss: "不用了",
        leadOfferAdded: "{name} 已加入{team}。",
        hireFailed: "没能雇用这个团队。",
        hireTitle: "雇用{name}",
        hireConfirmBody: "将在现有 Bot 之外新增 {n} 个 Bot，并自动配好它们的技能、应用和定时任务。",
        hiring: "正在组建团队…（会从 GitHub 导入技能）",
        hiringHint: "通常需要 10–30 秒。",
        retry: "重试",
        hiredTitle: "{name}已就位",
        later: "稍后",
        sendKickoff: "发送开场任务给 {name}",
        hiredBots: "已雇用 {n} 个 Bot",
        kickoffLabel: "开场任务",
        needKeysTitle: "还需要填写 Key 的应用",
        fillKey: "去填写",
        skippedTitle: "跳过了 {n} 项",
        skippedKind_skill: "技能",
        skippedKind_app: "应用",
        skippedKind_schedule: "定时任务",
        abilities: "能力",
        abilitiesHint: "{name} 能用 Harness 内置工具做哪些事。关掉某项能力，只对这个 Bot 隐藏相关工具。",
        risky: "谨慎开启",
        nTools: "{n} 个工具",
        advancedTools: "高级：按工具设置（允许 {total} 个中的 {allowed} 个）",
        harnessPickerTitle: "从 Harness 添加技能",
        harnessPickerNote: "按名称引用，不复制内容，始终保持最新。",
        addN: "添加 {n} 个",
        searchSkills: "搜索 {n} 个已安装的技能",
        noSkillMatch: "没有匹配的技能。",
        githubPickerTitle: "从 GitHub 导入技能",
        githubNote: "会复制整个技能文件夹，包括脚本。",
        githubFailed: "读取这个仓库失败。",
        importN: "导入 {n} 个",
        importing: "导入中…",
        importedN: "已导入 {n} 个技能。",
        updatedN: "已更新 {n} 个。",
        skippedN: "跳过 {n} 个：已有同名技能。",
        fullN: "跳过 {n} 个：一个 Bot 最多放 {max} 个技能。",
        offN: "其中 {n} 个先关着：最多同时开 {max} 个技能。",
        tooManyOn: "最多同时开 {max} 个技能，先关掉一个。",
        skillsFull: "一个 Bot 最多放 {max} 个技能，先删掉一个。",
        skillsRoom: "一个 Bot 最多放 {max} 个技能，还能加 {n} 个。",
        skillsOnOf: "开着 {n}/{max}",
        nameTaken: "已有同名技能",
        reimport: "已导入 · 再次导入可更新",
        skillNameTaken: "这个 Bot 已经有名为“{name}”的技能。",
        importLocal: "从本地文件夹添加",
        importMagpie: "从 Magpie 添加",
        magpiePickerTitle: "从 Magpie 添加技能",
        magpieHint: "本机 Magpie 技能库里的技能。它们仍由 Magpie 管理：安装、更新和删除都在 Magpie 里做。",
        magpieNote: "只引用、不复制：Magpie 更新了技能，Bot 就用新的。",
        magpieAgents: "Magpie 已分发给：{list}",
        magpieNoAgent: "Magpie 还没有分发给任何 agent",
        magpieFailed: "读不到 Magpie 的技能库。",
        readingMagpie: "正在读取 Magpie 技能库…",
        magpieManaged: "由 Magpie 管理",
        magpieLinkedHint: "每次都从 Magpie 技能库读取，要更新或删除请在 Magpie 里操作。",
        src_magpie: "Magpie",
        localPickerTitle: "从本地文件夹添加技能",
        localHint: "选一个技能文件夹（里面有 SKILL.md），或者一个装着多个技能的文件夹。",
        localNote: "只引用、不复制：改了原文件夹，Bot 就用新的。",
        linked: "已引用",
        linkedHint: "每次都从这个文件夹读取，要改就改那里。",
        folderMissing: "文件夹找不到了",
        localFailed: "读取这个文件夹失败。",
        localNone: "这个文件夹和它的子文件夹里都没有 SKILL.md。",
        localTruncated: "文件夹太大，只搜索了一部分。请选离技能更近的文件夹。",
        localPlaces: "本机已有：",
        chooseFolder: "选择文件夹…",
        pickFailed: "这里打不开文件夹选择框，请直接输入或粘贴路径。",
        scan: "扫描",
        readingFolder: "正在读取文件夹…",
        alsoInHarness: "Harness 里也安装了同名技能（见“从 Harness 添加”）。",
        src_local: "本地",
        importFailed: "导入失败。",
        browse: "浏览",
        foundSkills: "{n} 个技能",
        selectAll: "全选",
        selectNone: "全不选",
        nFiles: "{n} 个文件",
        readingRepo: "正在读取仓库…",
        writeSkillTitle: "让 {name} 自己写技能",
        writeSkillHint: "描述这个技能要做什么。Bot 会在自己的会话里写好（有 skill-creator 时会用它），并保存到这里。",
        writeSkillPlaceholder: "描述你想要的技能，比如：每周一把 Stripe 收入整理成表格发给我",
        writeSkillGo: "交给它写",
        sending: "发送中…",
        writeSent: "已交给 {name}，写好后会出现在这里",
        addedN: "已添加 {n} 个技能。",
        addFromHarness: "从 Harness 添加",
        importGithub: "从 GitHub 导入",
        letBotWrite: "让 Bot 自己写",
        writeByHand: "手写",
        skillsHint2: "{name} 在任务需要时加载的说明。",
        skillMix: "Harness {dsh} · GitHub {import} · 本地 {local} · 自写 {own}",
        noSkillsBody2: "添加 Harness 里已安装的技能、从 GitHub 或本地文件夹导入，或者描述一下让 Bot 自己写。",
        harnessManaged: "由 Harness 提供，自动保持最新",
        src_dsh: "Harness",
        src_import: "GitHub",
        src_own: "自写",
        libSource_user: "用户",
        libSource_project: "项目",
        libSource_bundled: "内置",
        libSource_plugin: "插件",
        importOtherAgents: "从其他 Agent 导入",
        foundExternal: "发现 {n} 个 MCP 服务（{from}）",
        chooseImport: "选择导入",
        importedApps: "已导入 {n} 个应用。",
        externalNote: "连同 Key 一起复制；这里的值已打码。",
        alreadyImported: "已添加",
        suggest_p1: "这是我这周要推进的事，帮我排个计划，并分派给大家。",
        suggest_p2: "问一下每个人的进展，给我一份简短汇总。",
        suggest_p3: "要帮上忙，你需要了解我业务的哪些情况？",
        suggest_b1: "介绍一下你自己：你能帮我做什么？需要我提供什么？",
        suggest_b2: "看看你手上有什么事，建议今天先做哪一件。",
        suggest_b3: "告诉我你的技能和应用哪些已经可用，哪些还需要配置。",
        // chat channels
        chatChannel: '聊天应用',
        createChatBot: '创建 Bot',
        channelHow: '把它连给调度员。上线后，在调度员的「连接」里用一次性配对码把你自己配对上；之后在 {app} 里给 Bot 发消息就能派活，回复会回到聊天里。',
        channelSaveNote: '保存后立即上线。',
        channelConnected: '在线：{handle}',
        channelConnecting: '{app} 正在上线…',
        channelError: '离线',
        channelOff: '已关闭。',
        channelMissing: '填好 Bot Token 后就会在 {app} 上线。',
        channelHint_token: '{app} 拒绝了这个 Bot Token。请重新复制并保存。',
        channelHint_intent: '请打开 Message Content Intent：开发者后台 → 你的应用 → Bot → Privileged Gateway Intents，然后点「重新上线」。',
        channelHint_conflict: '另一个程序正在使用这个 Bot Token。请停掉它，或给团队单独建一个 Bot。',
        channelHint_duplicate: '这个 Token 已经在另一个 Bot 上运行；一个 Token 只能在一处运行。',
        channelHint_app_token: 'Slack 拒绝了 App 级 Token（xapp-…）。请在 Slack 应用的 Basic Information → App-Level Tokens 里生成一个带 connections:write 权限的 Token，粘贴后保存。',
        channelHint_app_scope: 'App 级 Token 缺少 connections:write 权限。请在 Basic Information → App-Level Tokens 重新生成一个带该权限的 Token，粘贴后保存。',
        channelHint_token_kind: 'Token 填错位置了：Bot Token 以 xoxb- 开头（OAuth & Permissions 页），App 级 Token 以 xapp- 开头（Basic Information → App-Level Tokens）。',
        channelHint_slack_scopes: 'Slack 应用缺少权限。请在 OAuth & Permissions → Bot Token Scopes 里补上（或用清单重新创建应用），重新安装到工作区，然后点「重新上线」。',
        channelHint_socket_mode: '这个 Slack 应用没有开启 Socket Mode。请在应用的 Socket Mode 页打开 Enable Socket Mode，然后点「重新上线」。',
        channelHint_secret: '{app} 拒绝了这个 App Secret。请到开发者后台「凭证与基础信息」重新复制并保存。',
        channelHint_appId: '飞书和 Lark 都找不到这个 App ID。请到开发者后台「凭证与基础信息」复制，它以 cli_ 开头。',
        channelHint_disabled: '{app} 提示这个应用已停用。请在开发者后台启用（或联系管理员），然后点「重新上线」。',
        channelHint_bot: '请开启机器人：开发者后台 →「添加应用能力」→「机器人」，然后发布版本。长连接已经在线，现在就可以去配置「事件与回调」；机器人生效后会自动连上。',
        channelHint_feishu_scopes: '应用没有发消息的权限。请在「权限管理」开通 im:message:send_as_bot 并发布版本。',
        channelHint_connlimit: '这个应用的长连接数已达飞书上限（50 个）。请停掉其他使用这个 App ID 的程序。',
        reconnect: '重新上线',
        pairedPeople: '已配对的人（{n}）',
        nobodyPaired: '还没有人。配对之前，Bot 在 {app} 里不回复任何人。',
        pairedFirst: '接收定时汇报',
        pairedSince: '配对于 {when}',
        unpaired: '已移除 {name}。',
        pairStepTelegram: '用你自己的 Telegram 账号把这个配对码发给 {handle}，或打开链接后点 Start。只能用一次。',
        pairStepDiscord: '用你自己的 Discord 账号私信 {handle}，发送这个配对码。只能用一次。',
        pairStepFeishu: '在飞书里打开和 {handle} 的单聊（搜索应用名，或点「在飞书中打开」），发送这个配对码。只能用一次。',
        pairStepSlack: '用你自己的 Slack 账号打开这个应用的 Messages 标签页（或点链接），发送这个配对码。只能用一次。',
        pairStep: '用你自己的 {app} 账号把这个配对码发给 {handle}。只能用一次。',
        copy: '复制',
        copied: '已复制。',
        openIn: '在 {app} 中打开',
        codeExpires: '{when}过期',
        newCode: '换一个',
        pairSomeone: '配对我自己',
        pairAnother: '再配对一个人',
        pairWhenConnected: '上线后才能配对。',
        inviteDiscord: '把 Bot 邀请进你所在的服务器（私信它之前必须先这样做）',
        channelSchedules: '定时汇报也发给 {app} 里的 {name}',
        channelIgnored: '忽略了 {n} 条未配对的人发来的消息（最近：{name}）。',
        channelPrivate: '只有配对过的人能找到团队，其他人一律忽略（每天最多回一句“这是私人 Bot”）。在群里，只有 @ 它或回复它时才会回答。',
        viaChannel: '{app} · {who}',
        sentToChannel: '也已发到 {app}',
        threadPart: '讨论串',
        threadTopic: '话题',
        notSent: '未发出',
        notSentChats: '没有发到任何聊天：这一轮涉及多个聊天（{chats}）。',
        deliveredNotSent: '未发送到话题',
        previewHere: '在对话旁预览',
        previewInSession: '在来源会话中打开',
        previewUnsupported: '暂不支持在对话旁预览这种文件。',
        previewTooLarge: '文件太大，无法在对话旁预览。',
        previewFailed: '无法读取文件进行预览。',
        deliveredPreview: '在 Harness 中预览',
        deliveredOpen: '用默认应用打开',
        deliveredOpenHint: '点击用默认应用打开',
        deliveredSave: '下载',
        deliveredSaveHint: '点击下载',
        deliveredOpening: '正在打开…',
        deliveredOpenFailed: '打不开这个文件',
        deliveredSaveFailed: '下载失败',
        deliveredGone: '文件已不在原处（被移动或删除）',
        turnFailed: '失败',
        // tasks
        tasks: '任务',
        tasksHint: '交给 Bot 们的工作',
        tasksNeedYou: '{n} 个等你处理',
        askTitle: '{name} 在问你',
        askNativeTitle: '{name} 在对话里等你决定',
        askNativeHint: '这一项请在对话里回答。',
        askApprovalTitle: '{name} 在等你批准',
        askApprovalTool: '工具：{tool}',
        askApprovalHint: '允许只放行这一次调用。也可以在对话里决定。',
        approvalAllowOnce: '允许一次',
        approvalReject: '拒绝',
        askContinued: '{name} 先去做别的了，你的回答仍会送到。',
        askMulti: '可多选',
        askOtherPlaceholder: '或者输入你自己的回答',
        askFreePlaceholder: '输入你的回答',
        askSubmit: '提交',
        askFailed: '回答没有发出去。',
        askingBadge: '{n} 个问题等你回答',
        groupFold: '收起这个团队',
        groupUnfold: '展开这个团队',
        groupBusy: '{n} 个在忙',
        askingChip: '在问你',
        approvalChip: '等你批准',
        tasksInProgress: '{n} 个进行中',
        // requests (needs, Bots 0.11)
        needs: '需求',
        needsHint: '你提的每件事',
        needsWaitingHint: '{n} 个等你处理',
        needsWorkingHint: '{n} 个进行中',
        needsSub: '你交给团队的每件事都是看板上的一张卡，写清要什么、做到哪一步了。点「新建卡片」，或在聊天里交给调度员。',
        needsYou: '等你处理',
        needsYouEmpty: '没有要你处理的事。',
        needsWorking: '进行中',
        needsWorkingEmpty: '没有进行中的事。',
        needsDone: '已完成',
        needsDoneEmpty: '还没有交付的事。',
        needsShowStopped: '显示已取消的（{n}）',
        needsHideStopped: '收起已取消的',
        needsEmptyTitle: '还没有需求',
        needsEmptyBody: '点「新建卡片」，或在聊天里交给调度员一件事，它就会作为一张卡出现在这里，写清要什么、团队做到了哪一步。',
        needsUnavailable: '没能加载需求。',
        needsWeek: '本周 {n} 个需求 · 完成 {done} · 进行中 {working} · 等你 {waiting}',
        needsAllTasks: '全部任务',
        need_waiting: '等你处理',
        need_working: '进行中',
        need_failed: '没做成',
        need_done: '已完成',
        need_stopped: '已取消',
        needWorkingOf: '完成 {done}/{total}',
        needSomeFailed: '其中 {n} 项没做成',
        needSomeStalled: '其中 {n} 项卡住了',
        needDelivered: '{when}交付',
        needAsked: '{when}提出',
        needYouSaid: '你说的：{text}',
        allNeeds: '全部需求',
        needMissing: '这个需求不可用。',
        needYourWords: '你的原话',
        needAutoHint: '标题取自你的原话，调度员没有另外转述。',
        needResults: '交付的结果',
        needNoResults: '还没有交付。',
        needTasks: '背后的任务（{n}）',
        needQuestion: '{name} 在问：',
        needApproval: '{name} 等你批准：',
        needAnswer: '去回答',
        needRename: '改标题',
        needRenamed: '标题已更新。',
        needTitleLabel: '标题',
        needDrop: '不用做了',
        needDropTitle: '不做「{title}」了？',
        needDropBody: '它下面还没完成的任务会停下，这件事算作已取消。',
        needDropped: '已取消。',
        // a request's page: its history, and a message about it
        needHistory: '往来记录',
        needHistoryHint: '关于这件事的全部往来：你的原话、分派出去的任务和它们的汇报',
        needHistoryClose: '关闭往来记录',
        needHistoryEmpty: '还没有往来。',
        needHistoryFailed: '暂时无法加载往来记录。',
        needHistoryTask: '{name} 接下了「{title}」',
        needMessageLabel: '补充这个需求',
        needMessagePlaceholder: '补充点什么…',
        needMessageHint: '只有一个任务在做时，直接送进那个任务；其他情况交给 {name}。都会记在 {name} 的聊天里 · Enter 发送',
        needMessageTodo: '这张卡还在待办里：先开始，再在这里补充。',
        needMessageToTask: '已发给 {name} 的任务。',
        needMessageToBot: '已发给 {name}。',
        // 看板（Bots 0.12）
        need_todo: '待办',
        boardTodo: '待办',
        boardTodoEmpty: '先记下、稍后再做的卡片放在这里。拖到「进行中」就开始。',
        boardDropStart: '放下即开始',
        boardDropDone: '放下即完成',
        allProjects: '全部',
        noProject: '不归属项目',
        viaBoard: '看板',
        newCard: '新建卡片',
        cardTitle: '标题',
        cardTitlePlaceholder: '一句话说清楚要什么',
        cardDescription: '描述',
        cardDescriptionHint: '细节、链接、做到什么程度算完成。接手的 bot 会全部读到。',
        cardAttachments: '图片和文件',
        cardAttachmentsHint: '可以粘贴或拖入截图，也可以选这台电脑上的文件（默认在项目的文件夹里找，没有项目时在调度员的文件夹里找）。卡片开始时一起交出去；文件只给路径，不复制。',
        cardDescriptionPlaceholder: '可选',
        cardNoDescription: '没有描述。',
        cardProject: '项目',
        cardAssignee: '交给谁',
        cardToDispatcher: '{name}（由调度员分派）',
        cardDispatcherHint: '调度员会在它的聊天里收到这张卡，再分派给合适的同事；回复显示在聊天里，也显示在卡片上。',
        cardDirectHint: '直接作为任务交给这个 bot。它的回复显示在调度员的聊天里，也显示在卡片上。',
        cardLater: '放进待办',
        cardStart: '开始',
        cardStarted: '已开始。',
        cardFiled: '已放进待办。',
        cardNotStarted: '卡片建好了，但没能开始：{reason}',
        cardMarkDone: '标记完成',
        cardMarkedDone: '已标记完成。',
        cardDoneTitle: '把「{title}」标记为完成？',
        cardDoneBody: '它下面还在进行的任务会按完成关闭，工作随即停止。',
        cardSaved: '已保存。',
        cardMoved: '已移动。',
        // the board's filters and its archive
        boardFiled: '创建时间',
        boardAnyTime: '不限',
        boardPeriod_today: '今天',
        boardPeriod_week: '本周',
        boardPeriod_month: '本月',
        boardPeriod_lastMonth: '上月',
        boardPeriod_custom: '自定义',
        boardFrom: '开始日期',
        boardTo: '结束日期（含当天）',
        boardSearch: '搜编号、标题或描述',
        boardClear: '清除筛选',
        boardMatches: '找到 {n} 张卡片',
        boardNoMatches: '没有符合条件的卡片，换个关键词或时间范围试试。',
        boardArchivedCount: '已归档 {n} 张卡片',
        boardArchivedEmpty: '还没有归档的卡片。已完成或已取消的卡片，可以在卡片页里归档。',
        boardShowing: '已显示最近有变化的 {n} 张卡片。',
        boardLoadMore: '加载更多',
        boardArchived: '已归档',
        boardBack: '回到看板',
        cardArchive: '归档',
        cardArchiveHint: '从看板上收起来。之后还能在「已归档」里搜到、打开和恢复。',
        cardArchivedToast: '已归档，在看板的「已归档」里可以找到。',
        cardArchived: '已归档',
        cardRestore: '恢复',
        cardRestored: '已恢复到看板。',
        cardFiledWhen: '{when}创建',
        cardFromBoard: '来自看板的卡片',
        cardFromBoardRef: '卡片 {ref}',
        taskForRequest: '所属需求',
        // GitHub Issues（Bots 0.14）
        githubWatching: '关注中',
        githubHow: '打开的 issue 一打上标签 {label}，就会变成看板上的一张卡，归到填了这个仓库的项目下；调度员接手后，回复以评论的形式回到 issue。',
        githubPrivate: '只有仓库的 owner、成员和协作者能让团队开工：issue 要是他们写的或者是他们打的标签，评论要是他们写的。其他人的一律忽略，不做回复。',
        githubIgnored: '已忽略 {n} 条不是仓库 owner、成员或协作者的 issue 或评论（最近一位：{name}）。',
        channelHowGithub: '把它连给调度员，填上令牌和要关注的仓库。不用配对：给 issue 打上标签就是交给团队。',
        projectRepo: 'GitHub 仓库',
        projectRepoHint: '这个仓库的 issue（GitHub Issues 应用）会归到这个项目下。写 owner/repo 或仓库地址（GitHub Enterprise 也行）；不需要就留空。',
        projectRepoPlaceholder: 'owner/repo 或 https://github.example.com/owner/repo',
        // 等别的卡做完再开始（Bots 0.13）
        cardAfter: '在这之后开始',
        cardAfterNone: '无：现在开始，或等我手动开始',
        cardAfterHint: '它会留在待办里，等那张卡完成后自动开始，并带上那张卡交付的结果。',
        cardStartAfter: '在 {ref} 之后开始',
        cardQueued: '等 {ref} 完成后自动开始。',
        afterWaiting: '在 {refs} 之后',
        afterStuck: '在等 {refs}，但它做不成了',
        afterHint: '这些卡都完成后，它会自动开始，并读到它们交付的结果。',
        afterStuckHint: '其中有卡被取消或没做成，它不会自动开始了。可以手动开始，或者改等别的卡。',
        afterFailed: '没能开始：{reason}',
        afterFailedHint: '等的卡都完成了，但它没能开始：{reason}。处理好以后它会自动开始，也可以现在手动开始。',
        afterNoneHint: '设置成等别的卡完成后自动开始。',
        afterAdd: '等一张卡……',
        afterRemove: '不等它了',
        afterThenDispatcher: '然后交给 {name}（调度员）',
        afterThenBot: '然后交给 {name}',
        projects: '项目',
        projectsIntro: '把卡片归到项目下，卡片就按项目编号（如 OPC-12），它的任务也会在项目目录里工作，并读到项目简介。',
        projectsEmpty: '还没有项目。',
        projectNew: '新建项目',
        projectEditTitle: '编辑 {key}',
        projectName: '名称',
        projectKey: '编号前缀',
        projectKeyAuto: '按名称生成',
        projectKeyHint: '卡片用它编号：OPC-1、OPC-2……2 到 6 位大写字母或数字。',
        projectDir: '目录',
        projectDirHint: '项目的任务在这个目录里工作（Harness 会把它加为工作区）。留空则用 Bots 工作区。',
        projectNoDir: '没有目录：任务在 Bots 工作区里工作',
        projectBrief: '简介',
        projectBriefHint: '项目的每个任务都会读到：目标、约定、链接。',
        projectBriefPlaceholder: '这个项目是什么，活怎么干',
        projectSaved: '项目已保存。',
        projectRemove: '删除项目',
        projectRemoveTitle: '删除「{name}」？',
        projectRemoveBody: '它的卡片仍留在看板上，变成不归属项目，编号也会去掉。进行中的任务照常在原处继续。',
        projectRemoved: '已删除。{n} 张卡片现在不归属任何项目。',
        tasksSub: 'Bot 们接手的工作。每个任务在自己的会话里进行，几件事可以同时推进。',
        tasksNeeds: '需要你处理',
        tasksNeedsEmpty: '现在没有需要你处理的。',
        tasksProgress: '进行中',
        tasksProgressEmpty: '没有进行中的任务。',
        tasksDone: '最近完成',
        tasksDoneEmpty: '还没有完成的任务。',
        tasksUnavailable: '没能加载任务。',
        tasksEmptyTitle: '还没有任务',
        tasksEmptyBotTitle: '{name} 还没有任务',
        tasksEmptyBody: '调度员把工作交给队友时，这里会出现一个任务，你可以跟进、回答或叫停。',
        untitledTask: '未命名任务',
        openTask: '打开任务',
        followUpTask: '已交给所属任务',
        addedToTask: '补充',
        addedToTaskHint: '补充到之前派出的任务，不是新任务。',
        followUpHint: '在任务来源的聊天里跟进，消息会直接交给那个任务。',
        taskOf: '任务 · {name}',
        stage_question: '等你回答',
        stage_failed: '失败',
        stage_stalled: '卡住了',
        stage_queued: '排队中',
        stage_working: '进行中',
        stage_done: '已完成',
        stage_stopped: '已停止',
        report_progress: '进展',
        report_done: '完成',
        report_blocked: '受阻',
        report_question: '提问',
        askedByYou: '你发起',
        askedBy: '{name} 发起',
        viaPanel: '面板',
        kind_report: '汇报',
        allTasks: '全部任务',
        taskMissing: '这个任务不可用，可能已经归档。',
        taskStarted: '开始于{when}',
        taskNoConversation: '还没开始。',
        taskRetry: '重试',
        taskClose: '标为完成',
        taskStop: '停止',
        taskDid_stop: '任务已停止。',
        taskDid_retry: '任务已重新开始。',
        taskDid_close: '任务已标为完成。',
        taskStopTitle: '停止“{title}”？',
        taskStopBody: '{name} 会马上停下这件事，之后可以重试。',
        taskCloseTitle: '把“{title}”标为完成？',
        taskCloseBody: '{name} 会停下这件事，任务算作完成。',
        taskFactBot: '执行的 Bot',
        taskFactAsked: '发起方',
        taskFactFrom: '来源',
        fromPanel: 'Bots 面板',
        taskFactUpdated: '最近更新',
        taskAsked: '交代的内容',
        taskReports: '汇报',
        taskNoReports: '还没有汇报。{name} 完成、卡住或有问题时会汇报。',
        taskRelated: '相关任务',
        taskParent: '所属任务',
        taskChildren: '子任务（{n}）',
        taskUsage: '用量',
        taskNoUsage: '还没有模型调用。',
        taskArchived: '这个任务已归档。它所在聊天里的新消息会交给调度员。',
        taskMessageLabel: '给这个任务发消息',
        taskMessagePlaceholder: '补充点什么…',
        taskAnswerPlaceholder: '回答 {name}…',
        taskMessageHint: '{name} 会在这个任务自己的会话里看到 · Enter 发送',
        taskMessageHintCard: '{name} 会在这个任务自己的会话里看到，调度员的聊天里也会记一份 · Enter 发送',
        taskMessageSent: '已发给 {name}。',
        taskBadgeTitle: '{name} 的任务：{title}——在 Bots 中打开',
        tab_tasks: '任务',
        botOpenTasks: '进行中的任务',
        botOpenTasksHint: '{name} 手上的工作，每件在自己的会话里进行。',
        allTasksOf: '全部任务',
        botNoOpenTasks: '{name} 手上没有进行中的任务。',
        toolReport: '汇报',
        requesterShort: '发起方',
        // the dispatcher
        routerModelHint: '它只负责听懂、分派、汇报，用轻量、快速的模型就够了，每次请求都更快、更省。',
        abilitiesRouterHint: '{name} 能用 Harness 内置工具做哪些事。作为调度员，它不联网、不执行命令、不写文件、不用子代理、不作图、不做 Office 文档，也不弹提问卡片（卡片没答之前，后面的消息都得排队）；确实需要时可以在下面逐项打开。',
        routerOff: '调度时关闭',
        teamOff: '调度员不用',
        teamOffHint: '调度员把要并行的活交给队友，面板里能看到他们各自的任务；其他 bot 照常可以用子代理。',
        routerPartOff: '调度时部分关闭',
        routerAllowed: '调度时也可用',
        routerAllowBack: '重新打开',
        routerOffShort: '调度时关闭',
        routerNoticeTitle: '调度员现在只负责分派',
        routerNoticeBody: '它会听懂请求、把每件事作为任务交给队友并汇报结果；每个任务在自己的会话里进行，几件事可以同时推进。想让它顺手做些小事（比如联网查一下），在它资料页的「能力」里把那一项打开。',
        routerNoticeOpen: '打开它的资料页',
        routerNoticeOk: '知道了',
        setTasks: '任务',
        setPhone: '手机',
        setPhoneHint: '用 DSH Bots App 在手机上使用 Bots。这一节的改动立即生效，不用点保存。',
        phoneSsh: '经 SSH 连接',
        phoneSshHint: 'App 经 SSH 登录这台电脑，再连到这里的 Bots。Mac 上要打开 系统设置 → 通用 → 共享 → 远程登录。在 App 里添加电脑时选「通过 SSH」。',
        phoneSshOn: '正在监听 127.0.0.1:{port}，只有这台电脑自己能连。',
        phoneSshFallback: '端口 {want} 被占用，暂时用 127.0.0.1:{port}：App 生成的密钥只允许连 {want}，现在连不上。端口空出来后会自动换回。',
        phoneSshError: '没有在监听：{error}',
        phonePort: '端口',
        phonePortHint: 'SSH 和 Tailscale 共用。改了以后，App 给你的那行密钥里的端口也要改。',
        phoneApply: '应用',
        phoneTailscale: 'Tailscale 直连',
        phoneTailscaleHint: '手机和这台电脑在同一个 tailnet 里时，直接连这台电脑的 Tailscale 地址，不用开远程登录。每台手机配对一次。',
        phoneTailscaleOn: '正在监听 {addresses}，端口 {port}。',
        phoneTailscaleNone: '这台电脑上没找到 Tailscale 地址，Tailscale 开了吗？{error}',
        phonePair: '配对手机',
        phonePairScan: '用 DSH Bots App 扫这个码',
        phonePairLeft: '只能配对一台手机，还剩 {n}:{s}。',
        phoneDevices: '已配对的手机',
        phoneDeviceSeen: '{paired} 配对 · {seen}用过',
        phoneRemove: '移除',
        phoneNotify: '通知',
        phoneNotifyHint: '你不在这台电脑前时，bot 问你问题、要你批准工具、任务失败或卡住、bot 回复你，这些手机会收到通知。',
        phoneNotifyNone: '还没有手机开启通知：在 DSH Bots App 里打开。',
        phoneNotifyTest: '发一条测试',
        phoneNotifySent: '测试通知已发出',
        phoneNotifyFailed: '没发出去：{error}',
        phoneNotifyOk: '{seen}送达过',
        phoneNotifyNever: '还没发过',
        phoneNotifyFailing: '从 {since} 起发不出去：{error}',
        setChat: '聊天',
        setBotMessages: 'Bot 之间的消息',
        setBotMessagesHint_line: '每条一行：谁把什么交给谁、进度和时间。点一下打开任务。',
        setBotMessagesHint_short: '一行摘要，再加消息的前两行。',
        setBotMessagesHint_full: '完整消息，委派附任务卡片。',
        botMessages_line: '一行',
        botMessages_short: '简短',
        botMessages_full: '完整',
        setMaxWorking: '同时进行的任务数',
        setMaxWorkingHint: '多出来的排队等候。你的跟进消息可以多占一个名额。',
        setStall: '多少分钟没动静算卡住',
        setStallHint: '进行中的任务这么久没动静，先请它汇报；之后仍没动静就标为卡住。',
        setArchive: '任务完成多少小时后归档会话',
        usageAllTasks: '显示全部 {n} 个任务',
        setArchiveHint: '在此之前，它所在讨论串里的新消息会让这个任务继续。',
        // 用量、记忆、话题、设置、模型来源
        settings: '设置',
        usage: '用量',
        usageHint: '今天 {tokens} tokens',
        usageSub: '每个 Bot、每个任务、每一天的 tokens 和估算费用：对话、记忆整理和上下文压缩都算在内。',
        usageChart: '各 Bot 的 tokens',
        other: '其他',
        removedBot: '已删除的 Bot',
        range_today: '今天',
        range_7d: '7 天',
        range_30d: '30 天',
        range_90d: '90 天',
        range_all: '全部',
        prices: '价格',
        tileTokens: 'Tokens',
        tileCacheRate: '{pct}% 的输入命中缓存',
        tileCost: '估算费用',
        tileUnpriced: '{tokens} tokens 没有价格',
        tileRuns: '回合',
        tileCalls: '模型调用',
        tileInOut: '输入 {input} · 输出 {output}',
        vsPrev: '比上一期 {delta}',
        noUsage: '这段时间还没有模型调用。',
        byBot: '按 Bot',
        byModel: '按模型',
        byKind: '按用途',
        bySchedule: '定时任务',
        recentRuns: '最近的回合',
        byTask: '按任务',
        colBot: 'Bot',
        colTask: '任务',
        colRunCount: '回合',
        colRun: '回合',
        colTokens: 'Tokens',
        colCost: '费用',
        colCalls: '调用',
        colModel: '模型',
        colRuns: '次数',
        colWhen: '时间',
        work_chat: '对话',
        work_memory: '记忆总结',
        work_compaction: '上下文压缩',
        work_dream: '每日整理',
        trigger_user: '你发起',
        trigger_chat: '来自 {app}',
        trigger_schedule: '定时',
        trigger_dm: '来自 @{handle}',
        taskRunning: '进行中',
        taskState_error: '出错',
        taskState_stopped: '已停止',
        setPrice: '设价格',
        pricesTitle: '模型价格',
        pricesHint: '费用是估算：tokens × 每百万 tokens 的价格。优先用你填的价格，其次是 LiteLLM 公开价格表（{count} 个模型，{when} 获取）。网关和订阅的实际计费可能不同。',
        priceInput: '输入 / 百万',
        priceCached: '缓存输入 / 百万',
        priceOutput: '输出 / 百万',
        priceCurrency: '币种',
        priceSource_user: '你填的价格',
        priceNone: '没有价格',
        usePriceList: '改用价格表',
        refreshPriceList: '刷新价格表',
        priceSaved: '价格已保存',
        tab_memory: '记忆',
        memoryOf: '{name} 记得的事',
        memoryHint: '跨对话、跨话题保留的笔记。{name} 会自己记：每个任务结束后自动总结，你让它记住的也会存进来；可以在这里直接修改。置顶的笔记不会被自动整理改动。',
        memoryModelIs: '记忆工作使用 {model}',
        botsOwnModel: '各 Bot 自己的模型',
        addNote: '添加一条笔记…',
        noteSaved: '笔记已保存',
        filterNotes: '筛选笔记',
        noNotes: '还没有记忆。任务完成后会自动出现，也可以手动添加。',
        note_fact: '事实',
        note_preference: '偏好',
        note_person: '人物',
        note_project: '项目',
        note_procedure: '做法',
        note_lesson: '教训',
        src_auto: '任务后总结',
        src_tool: 'Bot 自己记的',
        src_user: '你写的',
        src_dream: '整理后',
        pin: '置顶',
        unpin: '取消置顶',
        recentWork: '最近做过的事',
        recentWorkHint: '每完成一个任务记一行，任务结束时写入。',
        noJournal: '还没有完成的任务。',
        topicsTitle: '话题',
        topicsHint: '每个话题是一段新对话，上下文不会无限变长。发送 /new、闲置较久，或对话变得很长时（见设置）会开始新话题；记忆会延续下去。',
        topicNow: '当前话题：开始于{when} · {n} 个回合 · 最近一次提示 {ctx} tokens',
        topicShort: '本话题：上下文 {ctx} · 已进行 {n} 个回合',
        newTopic: '新话题',
        newTopicHint: '开始一段新对话，记忆会保留。也可以直接发送 /new。',
        newTopicDone: '{name} 开始了新话题',
        topicDivider: '新话题 · {reason}',
        topicReason_manual: '你开启的',
        topicReason_idle: '闲置后自动开启',
        topicReason_context: '对话太长自动开启',
        pastTopic: '{from} – {to} · {n} 个回合',
        kind_topic: '新话题',
        teamMemoryTitle: '团队记忆',
        teamMemoryHint: '{n} 条共享笔记 · 每日摘要',
        teamNotes: '全局共享笔记',
        teamNotesHint: '所有 Bot 都会读到这些笔记，无论属于哪个小队、在哪个项目工作。',
        squadMemory: '小队记忆',
        squadMemoryHint: '只有所选小队的成员会读到这些笔记，适合记录队内约定和交接事项。',
        squadMemoryNone: '雇用一个模板团队或新建团队后，就能在这里写小队笔记。',
        notesUnavailable: '暂时无法加载这些笔记。',
        projectMemory: '项目记忆',
        projectMemoryHint: '只有这个项目的任务会读到：它的决定、约定、联系人、日期。删除项目时，它的记忆一起删掉。',
        projectMemoryNone: '还没有项目。在看板上新建项目后，它的任务会把自己的笔记记在这里。',
        noteUntil: '到 {date} 为止',
        noteExpired: '已过 {date}，下次整理时会被忘掉',
        untilLabel: '截止日（可选）：过了这天就忘掉',
        digests: '每日摘要',
        digestsHint: '每天把团队做过的事写成摘要，每个 Bot 都会读最新的一份。',
        noDigests: '还没有摘要。',
        teamJournal: '团队工作日志',
        dreamNow: '立即整理',
        dreaming: '整理中…',
        dreamDone: '已整理 {bots} 个 Bot{digest}',
        dreamDigest: '，并写好了每日摘要',
        dreamPartly: '整理完成，但有问题：{reason}',
        lastDream: '上次整理：{when}',
        dreamDaily: '每天 {time}',
        neverDreamed: '还没整理过，每天 {time} 自动进行。',
        dreamOff: '每日整理已关闭。',
        settingsTitle: 'Bots 设置',
        settingsSaved: '设置已保存',
        setTopics: '话题',
        setIdle: '闲置多少小时后开新话题',
        setIdleHint: '在下一个任务开始前检查。0 表示不自动开。',
        setContext: '上下文达到多少千 tokens 时开新话题',
        setContextHint: 'Harness 自己会在接近模型上限时压缩对话；开新话题让每次调用都保持小而便宜。0 表示不自动开。',
        setMemory: '记忆',
        setAuto: '每个任务结束后总结进记忆',
        setAutoHint: '每完成一个任务调用一次模型。关闭后只记一行工作日志。',
        setMemoryModel: '记忆工作用的模型',
        setMemoryModelHint: '用于总结和整理，小而便宜的模型就够了。',
        setDream: '每天整理一次',
        setDreamHint: '合并重复的笔记、删掉过时的，并写团队每日摘要。',
        modelSources: '模型来源',
        modelDefaultIs: 'Harness 默认（{model}）',
        modelContext: '上下文窗口 {k} tokens',
        reasoning: '思考强度',
        effortDefault: '默认',
        msrc_custom: '自定义端点',
        msrc_login: '订阅',
        msrc_agent: '由它自己来跑 bot',
        sourcesTitle: '模型来源',
        sourcesIntro: 'Bot 可以用 Harness 里的任何模型。你可以添加自己的端点，用这台电脑上其他 Agent 已经登录的订阅，或者让本机的 Agent 程序自己来跑 bot。它们都会成为 Harness 的模型提供方，也会出现在每个会话的模型选择里。',
        notWritable: '当前 Harness 不允许插件修改模型设置。',
        endpoints: '自定义端点',
        noEndpoints: '还没有。',
        addEndpoint: '添加端点',
        editEndpoint: '编辑端点',
        epName: '名称',
        epApi: '接口类型',
        epBase: 'Base URL',
        epKey: 'API Key',
        epKeyHint: '保存在 Harness 凭据库里，之后不再显示。不需要 key 的本地服务随便填点文字即可。',
        epKeyKeep: '留空则保留已保存的 key',
        epModels: '模型',
        epModelsHint: '每行一个模型 id；也可以从端点获取列表后勾选。',
        fetchModels: '获取模型列表',
        fetching: '获取中…',
        fetchedN: '找到 {n} 个模型',
        epSaved: '端点已保存',
        epRemoved: '端点已删除',
        epRemoveConfirm: '确定删除？用它的 Bot 会改回默认模型。',
        nModels: '{n} 个模型',
        keySet: '已存 key',
        keyMissing: '没有 key',
        logins: '本机其他 Agent 的登录',
        loginsHint: '这台 Mac 上其他 Agent 已经登录的订阅。',
        loginNotFound: '本机没有登录。',
        loginConnected: '使用中 · 与 {name} 保持同步',
        loginHint_codex: '通过 Codex CLI 的登录使用你的 ChatGPT 订阅。无论哪一边刷新了登录，另一边都会拿到新令牌（会原地更新 ~/.codex/auth.json），两边不会互相踢下线。',
        loginReason_harness: '当前 Harness 还不能使用它。',
        loginReason_signin: '请改在 Harness 设置 → 模型里登录。',
        useLogin: '使用',
        loginReady: '{name} 已就绪：在 Bot 资料页里选它的模型',
        disconnect: '停用',
        agents: '本机的 Agent 程序',
        agentsHint: '这台 Mac 上装好的、可以自己来跑 bot 的 Agent 程序。',
        agentUnsupported: '当前 Harness 不支持插件提供模型来源。',
        agentMissing: '未安装：找不到 {command} 命令。',
        agentFound: '已安装，Bots 还没有使用它。',
        agentConnected: '使用中 · 在 Bot 资料页里选它的模型',
        'agentHint_claude-code': '由 Claude Code 本身来跑 bot，用的是你在它那里的登录：它自己的 Agent，用它自己的工具读写文件、运行命令和联网，按它自己的权限规则（自动模式）执行，不走 Harness 的沙箱和审批。Bots 只追加 bot 的设定，并提供 Bots 的工具（消息、任务、记忆、交付文件）。用量计入你的 Claude 订阅或 API Key。',
        agentHint_antigravity: '由 Antigravity CLI（agy）本身来跑 bot，用的是你在它那里的登录：它自己的 Agent，用它自己的工具读写文件、运行命令和联网，按它自己的权限规则（自动模式）执行，不走 Harness 的沙箱和审批。Bots 只追加 bot 的设定，并提供 Bots 的工具（消息、任务、记忆、交付文件）。用量计入你的 Google 账号额度。',
      },
    };

    /** The English dictionary, for a seat that brought no `t`. */
    function fallbackT(key, params) {
      const template = DICTIONARY.en[key] ?? key;
      if (!params) return template;
      return template.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ''));
    }

    // >>> kadaliao-dsh-updates
    // Update reminders shared by every @kadaliao/dsh-* plugin. The canonical copy is shared/updates.js in
    // kadaliao/dsh-plugins, and `node scripts/sync-updates.mjs` there writes it into each plugin's client.js:
    // edit it there, not here.
    //
    // Each plugin checks only itself: once when it loads, again when its view opens, and when the window comes back to
    // the front after an hour or more, so a page left open for days still hears of a new version. It asks Harness's plugin
    // manager whether a newer version is out (`listVersions`, the same check as its Plugins page). A newer one shows
    // as a bar across the top of the view, which `opens(View)` wraps (the plugin's panel, Prompt EN's vocabulary
    // tab), and as an 「更新」 mark on the plugin's sidebar entry, which `marks(Glyph)` wraps (a dot while the sidebar
    // is folded to its icon rail). Update runs Harness's `updateBundle`: the new version is checked first, and a
    // failed install puts the old one back. Nothing runs on a timer: coming back to the window is what asks again.
    //
    // A plugin that updates itself is removed mid-update, and Harness closes its view with it; its new client half
    // then loads in place. What the update is doing lives on `window.__kadaliaoDshSelfUpdate`, where the copy that
    // comes next finds it, opens the view again (`options.reopen`) and says how it went. Copies of other versions
    // share it, so its shape only grows:
    //   handoff = { phases: { [name]: { step, from, to, requestId, title, icon, reopen, ... } }, listeners: Set<() => void> }
    //
    // `About` is the plugin's version and a link to its repository, for the plugin to put beside its title.
    // `options.version` is the client half's own version (test/updates.test.mjs keeps it equal to package.json);
    // the repository is https://github.com/kadaliao/<package name> unless `options.repo` says otherwise.
    function kadaliaoUpdates(ctx, options) {
      const HANDOFF_KEY = '__kadaliaoDshSelfUpdate';
      const SNOOZE_MS = 24 * 3600e3;
      // A version is offered once it has been public this long: npm can list a version minutes before it serves the tarball.
      const SETTLE_MS = 10 * 60e3;
      // Opening the view again this soon reuses the last answer instead of asking the registry again.
      const REUSE_MS = 60e3;
      // The window coming back to the front asks again once the last question is this old.
      const RECHECK_MS = 3600e3;
      const DONE_HIDE_MS = 15e3;
      const ACTIVE = new Set(['checking', 'removing', 'installing', 'restoring']);
      const React = options.React;
      const h = React.createElement;
      const { useEffect, useState } = React;
      const self = String(options.name);
      const STORE_KEY = `kadaliao-dsh-update:${self}`;
      const VERSION = typeof options.version === 'string' ? options.version : '';
      const REPO = typeof options.repo === 'string' && options.repo !== ''
        ? options.repo
        : `https://github.com/kadaliao/${self.replace(/^@[^/]+\//, '')}`;
      const now = typeof options.now === 'function' ? options.now : () => Date.now();
      const g = typeof window === 'object' && window !== null ? window : globalThis;

      const DICTIONARY = {
        en: {
          title: '{name} {version} is available',
          versions: '{from} → {to}',
          released: 'released {date}',
          update: 'Update',
          retry: 'Try again',
          later: 'Later',
          skip: 'Skip this version',
          close: 'Close',
          details: 'Open in Plugins',
          checking: 'Checking {version}…',
          removing: 'Removing {version}…',
          installing: 'Installing {version}…',
          restoring: 'Putting {version} back…',
          reloads: '{name} closes while it updates and opens again once the new version is in.',
          done: '{name} is updated to {version}.',
          doneRestart: '{name} is updated to {version}. Restart DeepSeek Harness to use it.',
          failed: 'Not updated: {reason}',
          failedRestored: 'Not updated, {version} is back: {reason}',
          failedRemoved: 'Not updated, and {version} could not be put back. Install it again from Plugins.',
          unknown: 'No answer from Harness; check Plugins to see which version is installed.',
          aboutVersion: 'Version {version}',
          aboutSource: 'Source code on GitHub',
          markOffer: 'Update',
          markRunning: 'Updating',
          markFailed: 'Failed',
          markRestart: 'Restart',
        },
        zh: {
          title: '{name} 有新版本 {version}',
          versions: '{from} → {to}',
          released: '{date} 发布',
          update: '更新',
          retry: '再试一次',
          later: '稍后',
          skip: '跳过此版本',
          close: '关闭',
          details: '在插件页查看',
          checking: '正在检查 {version}…',
          removing: '正在移除 {version}…',
          installing: '正在安装 {version}…',
          restoring: '正在装回 {version}…',
          reloads: '更新时{name}会先关闭，装好后自动重新打开。',
          done: '{name} 已更新到 {version}。',
          doneRestart: '{name} 已更新到 {version}，重启 DeepSeek Harness 后生效。',
          failed: '没有更新：{reason}',
          failedRestored: '没有更新，已装回 {version}：{reason}',
          failedRemoved: '没有更新，{version} 也没能装回。请到「插件」里重新安装。',
          unknown: 'Harness 没有回音，请到「插件」里看看装的是哪个版本。',
          aboutVersion: '版本 {version}',
          aboutSource: '在 GitHub 上查看源码',
          markOffer: '更新',
          markRunning: '更新中',
          markFailed: '更新失败',
          markRestart: '待重启',
        },
      };

      // The words stay out of the plugin's own dictionary: Harness's locale picks between two strings, which says the language.
      function language() {
        try {
          if (typeof ctx.locale?.resolveText === 'function') {
            const lang = ctx.locale.resolveText({ en: 'en', zh: 'zh' });
            if (lang === 'zh' || lang === 'en') return lang;
          }
        } catch {
          // The page's language below.
        }
        const lang = String(g.document?.documentElement?.lang || g.navigator?.language || 'en').toLowerCase();
        return lang.startsWith('zh') ? 'zh' : 'en';
      }

      function say(key, params) {
        const template = DICTIONARY[language()][key] ?? DICTIONARY.en[key] ?? key;
        return params ? template.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? '')) : template;
      }

      // --- what this copy knows, and what outlives it ---------------------------------------------

      /** This copy's own view of the plugin: the Remote it may use, the last offer, and whether the view is open. */
      const local = { remote: null, offer: null, checking: false, checkedAt: 0, askedAt: 0, viewing: 0 };
      const renders = new Set();

      const handoff = (() => {
        let current = g[HANDOFF_KEY];
        if (current === null || typeof current !== 'object' || current.phases === null || typeof current.phases !== 'object') {
          current = { phases: {}, listeners: new Set() };
          try {
            g[HANDOFF_KEY] = current;
          } catch {
            // A frozen global keeps the update to this copy.
          }
        }
        if (!(current.listeners instanceof Set)) current.listeners = new Set();
        return current;
      })();

      function notify() {
        for (const render of [...renders]) {
          try {
            render();
          } catch {
            // One view failing leaves the others.
          }
        }
      }

      /** Every copy alive redraws: an update a removed copy started ends in the copy that replaced it. */
      function emit() {
        for (const listener of [...handoff.listeners]) {
          try {
            listener();
          } catch {
            // As above.
          }
        }
        if (!handoff.listeners.has(notify)) notify();
      }

      function phaseOf() {
        const phase = handoff.phases[self];
        return phase !== null && typeof phase === 'object' ? phase : undefined;
      }

      function setPhase(phase) {
        if (phase === undefined) delete handoff.phases[self];
        else handoff.phases[self] = phase;
        emit();
      }

      // --- what this browser remembers -------------------------------------------------------------

      function emptyStore() {
        return { v: 1, snoozed: null, snoozedUntil: 0, skipped: null };
      }

      function readStore() {
        try {
          const raw = g.localStorage?.getItem(STORE_KEY);
          const value = raw ? JSON.parse(raw) : null;
          if (value !== null && typeof value === 'object' && value.v === 1) return { ...emptyStore(), ...value };
        } catch {
          // A private window or a blocked store remembers nothing.
        }
        return emptyStore();
      }

      function writeStore(change) {
        const next = { ...readStore(), ...change, v: 1 };
        try {
          g.localStorage?.setItem(STORE_KEY, JSON.stringify(next));
        } catch {
          // As above.
        }
        return next;
      }

      // --- reading Harness's answers ---------------------------------------------------------------

      function messageOf(error) {
        if (error instanceof Error) return error.message;
        return typeof error === 'string' ? error : 'unknown error';
      }

      /** A Remote answer `{ ok, value }` or `{ ok: false, error }`; a bare value passes through. */
      function unwrap(answer) {
        if (answer !== null && typeof answer === 'object' && typeof answer.ok === 'boolean') {
          return answer.ok ? { ok: true, value: answer.value } : { ok: false, message: answer.error?.message ?? 'refused' };
        }
        return { ok: true, value: answer };
      }

      async function call(remote, method, ...args) {
        try {
          const fn = remote?.pluginManager?.[method];
          if (typeof fn !== 'function') return { ok: false, message: `pluginManager.${method} is missing` };
          return unwrap(await fn.apply(remote.pluginManager, args));
        } catch (error) {
          return { ok: false, message: messageOf(error) };
        }
      }

      function installable(version) {
        return version !== null && typeof version === 'object' && typeof version.version === 'string'
          && version.bundle === true && version.incompatible === undefined && version.deprecated === undefined && version.prerelease !== true;
      }

      function settled(version, at) {
        const published = typeof version.publishedAt === 'string' ? Date.parse(version.publishedAt) : NaN;
        return !Number.isFinite(published) || published + SETTLE_MS <= at;
      }

      /** The newest version worth offering from a listing (newest first, all newer than the installed one). */
      function choose(list, at) {
        if (list === null || typeof list !== 'object' || list.status !== 'listed' || !Array.isArray(list.versions)) return undefined;
        return list.versions.find((version) => installable(version) && settled(version, at));
      }

      /** This plugin as Harness lists it: null when the list could not be read, undefined when it is not there. */
      async function mine(remote) {
        const answer = await call(remote, 'listBundles');
        if (!answer.ok || !Array.isArray(answer.value)) return null;
        return answer.value.find((bundle) => bundle !== null && typeof bundle === 'object' && bundle.name === self && bundle.installed !== false);
      }

      /** What is installed settles an update whose answer was lost, and retires an offer another surface applied. */
      function settleWith(bundle) {
        const version = typeof bundle?.version === 'string' ? bundle.version : undefined;
        const phase = phaseOf();
        if (phase !== undefined && (ACTIVE.has(phase.step) || phase.step === 'unknown') && version === phase.to) setPhase({ ...phase, step: 'done' });
        if (local.offer !== null && local.offer.installed !== version) {
          local.offer = null;
          local.checkedAt = 0;
        }
      }

      async function check(remote) {
        if (local.checking) return;
        local.checking = true;
        local.askedAt = now();
        try {
          const bundle = await mine(remote);
          // An unreadable list is asked again the next time the view opens.
          if (bundle === null) return;
          settleWith(bundle);
          // Only a copy installed from a registry and switched on is offered updates; a folder or Git install is not.
          if (bundle === undefined || bundle.update !== 'registry' || bundle.enabled === false || typeof bundle.version !== 'string') {
            local.offer = null;
            local.checkedAt = now();
            return;
          }
          const answer = await call(remote, 'listVersions', self, {});
          if (!answer.ok || answer.value?.status !== 'listed') return;
          const chosen = choose(answer.value, now());
          local.offer = chosen === undefined
            ? null
            : {
              name: self,
              title: bundle.meta?.title ?? null,
              icon: typeof bundle.meta?.icon === 'string' ? bundle.meta.icon : null,
              installed: typeof answer.value.installed === 'string' ? answer.value.installed : bundle.version,
              version: chosen.version,
              publishedAt: typeof chosen.publishedAt === 'string' ? chosen.publishedAt : null,
              registry: answer.value.registry === undefined ? null : answer.value.registry,
            };
          local.checkedAt = now();
        } finally {
          local.checking = false;
          emit();
        }
      }

      /** Ask unless an answer from the last minute stands. */
      function lookNow() {
        if (local.remote === null || local.checking || now() - local.checkedAt < REUSE_MS) return;
        void check(local.remote).catch(() => {});
      }

      /** Ask again when the view is open and the last answer is older than a minute. */
      function maybeCheck() {
        if (local.viewing > 0) lookNow();
      }

      /** The window is in front again: ask when the last question, answered or not, is an hour old. */
      function returned() {
        if (g.document?.hidden === true) return;
        if (now() - Math.max(local.checkedAt, local.askedAt) < RECHECK_MS) return;
        lookNow();
      }

      /** Listen for the window coming back: focus, or the tab shown again. */
      function listenForReturn() {
        const doc = g.document;
        const offs = [];
        for (const target of [g, doc]) {
          if (typeof target?.addEventListener !== 'function') continue;
          const event = target === doc ? 'visibilitychange' : 'focus';
          target.addEventListener(event, returned);
          offs.push(() => target.removeEventListener?.(event, returned));
        }
        return () => {
          for (const off of offs.splice(0)) off();
        };
      }

      async function revalidate(remote) {
        const bundle = await mine(remote);
        if (bundle === null) return;
        settleWith(bundle);
        emit();
        maybeCheck();
      }

      /** The view opened: check, and return what closing it does. */
      function opened() {
        local.viewing += 1;
        maybeCheck();
        let open = true;
        return () => {
          if (!open) return;
          open = false;
          local.viewing = Math.max(0, local.viewing - 1);
        };
      }

      function uuid() {
        try {
          if (typeof g.crypto?.randomUUID === 'function') return g.crypto.randomUUID();
        } catch {
          // An insecure context has no randomUUID.
        }
        const bytes = new Uint8Array(16);
        try {
          g.crypto.getRandomValues(bytes);
        } catch {
          for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256);
        }
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
      }

      function isApplied(result) {
        const application = result?.application;
        return application === 'applied' || application === 'overridden' || application === 'restart-required';
      }

      /** How an update ended, as the bar says it. */
      function outcomeOf(answer, from) {
        if (!answer.ok) return { step: 'unknown', reason: answer.message };
        const value = answer.value ?? {};
        const result = value.result ?? {};
        if (isApplied(result)) return { step: 'done', restart: result.application === 'restart-required' };
        const reason = String(result.error?.diagnostic || result.error?.code || result.application || 'failed').trim();
        if (value.restore === undefined) return { step: 'failed', reason, kept: true };
        if (isApplied(value.restore)) return { step: 'failed', reason, restored: true, from };
        return { step: 'failed', reason, removed: true, from };
      }

      async function update() {
        const remote = local.remote;
        const offer = local.offer;
        const phase = phaseOf();
        if (remote === null || offer === null || (phase !== undefined && (ACTIVE.has(phase.step) || phase.step === 'done'))) return;
        const requestId = uuid();
        // Harness closes the view when it removes this version; the copy that comes next opens it again.
        setPhase({ step: 'checking', from: offer.installed, to: offer.version, requestId, title: offer.title, icon: offer.icon, reopen: local.viewing > 0 });
        const answer = await call(remote, 'updateBundle', self, offer.version, { registry: offer.registry, requestId });
        const outcome = outcomeOf(answer, offer.installed);
        const current = phaseOf();
        // Closed meanwhile, or a lost answer arriving after what is installed already said it worked.
        if (current?.requestId !== requestId || (outcome.step === 'unknown' && current.step === 'done')) return;
        setPhase({ ...current, ...outcome });
        if (outcome.step === 'done' && local.offer?.version === offer.version) local.offer = null;
        // A lost answer is settled by what is installed now.
        if (outcome.step === 'unknown' && local.remote !== null) await revalidate(local.remote);
      }

      function progress(event) {
        const phase = phaseOf();
        if (event === null || typeof event !== 'object' || typeof event.step !== 'string' || phase === undefined) return;
        if (phase.requestId === event.requestId && ACTIVE.has(phase.step)) setPhase({ ...phase, step: event.step });
      }

      /** What the bar shows, if anything. */
      function shown() {
        const phase = phaseOf();
        if (phase !== undefined) return { phase, offer: local.offer };
        const offer = local.offer;
        if (offer === null) return null;
        const store = readStore();
        if (store.skipped === offer.version) return null;
        if (store.snoozed === offer.version && now() < store.snoozedUntil) return null;
        return { phase: undefined, offer };
      }

      /** Forget how the last update ended; one still running stays. */
      function close() {
        const phase = phaseOf();
        if (phase === undefined || ACTIVE.has(phase.step)) return;
        if (phase.step === 'done' && local.offer?.version === phase.to) local.offer = null;
        setPhase(undefined);
      }

      function later() {
        const view = shown();
        if (view === null || (view.phase !== undefined && ACTIVE.has(view.phase.step))) return;
        close();
        if (view.offer !== null) writeStore({ snoozed: view.offer.version, snoozedUntil: now() + SNOOZE_MS });
        emit();
      }

      function skip() {
        const view = shown();
        if (view === null || view.offer === null || (view.phase !== undefined && ACTIVE.has(view.phase.step))) return;
        close();
        writeStore({ skipped: view.offer.version });
        emit();
      }

      // --- the bar ---------------------------------------------------------------------------------

      const C = {
        tint: 'color-mix(in srgb, var(--dsw-alias-brand-primary, #4d6bfe) 8%, var(--dsw-alias-bg-layer-1, #fff))',
        border: 'var(--dsw-alias-border-l1, rgba(0,0,0,.08))',
        primary: 'var(--dsw-alias-label-primary, #1f2329)',
        muted: 'var(--dsw-alias-label-secondary, #646a73)',
        faint: 'var(--dsw-alias-label-tertiary, #8f959e)',
        brand: 'var(--dsw-alias-brand-primary, #4d6bfe)',
        onBrand: 'var(--dsw-alias-label-primary-foreground, #fff)',
        ok: 'var(--dsw-alias-state-success-primary, #2ea121)',
        error: 'var(--dsw-alias-state-error-primary, #d83931)',
      };

      function titleOf(title) {
        if (title !== null && title !== undefined) {
          try {
            if (typeof ctx.locale?.resolveText === 'function') {
              const text = ctx.locale.resolveText(title);
              if (typeof text === 'string' && text !== '') return text;
            }
          } catch {
            // The fallback below.
          }
          if (typeof title === 'string') return title;
          if (typeof title === 'object') return title[language()] ?? title.en ?? self;
        }
        return self.replace(/^@kadaliao\/dsh-/, '');
      }

      function day(iso) {
        const at = typeof iso === 'string' ? new Date(iso) : null;
        if (at === null || Number.isNaN(at.getTime())) return null;
        const pad = (n) => String(n).padStart(2, '0');
        return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
      }

      /** The line of a pnpm log that says what went wrong, else its last line, kept short; the whole log goes in the tooltip. */
      function headline(text) {
        const lines = String(text ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
        const line = lines.find((l) => /\bERR_[A-Z0-9_]+|\bERR!|\berror\b/i.test(l)) ?? lines.at(-1) ?? '';
        return line.length > 160 ? `${line.slice(0, 157)}…` : line;
      }

      function Btn({ kind, onClick, children, label }) {
        const primary = kind === 'update';
        return h(
          'button',
          {
            type: 'button',
            onClick,
            'aria-label': label,
            title: label,
            'data-kadaliao-update-action': kind,
            style: {
              font: 'inherit',
              fontSize: 12,
              lineHeight: '18px',
              padding: primary ? '3px 10px' : '3px 6px',
              borderRadius: 6,
              border: 0,
              background: primary ? C.brand : 'transparent',
              color: primary ? C.onBrand : C.muted,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            },
          },
          children,
        );
      }

      /** The bar's two lines: what it is about, and the detail under it. */
      function lines(view, name) {
        const { phase, offer } = view;
        const to = phase?.to ?? offer?.version;
        const date = offer === null ? null : day(offer.publishedAt);
        const meta = offer === null ? null : [say('versions', { from: offer.installed, to: offer.version }), date === null ? null : say('released', { date })].filter(Boolean).join(' · ');
        if (phase === undefined) return { head: say('title', { name, version: to }), detail: meta, tone: 'muted' };
        if (ACTIVE.has(phase.step)) {
          const version = phase.step === 'restoring' || phase.step === 'removing' ? phase.from : phase.to;
          return { head: say(phase.step, { version }), detail: say('reloads', { name }), tone: 'muted' };
        }
        if (phase.step === 'done') return { head: say(phase.restart ? 'doneRestart' : 'done', { name, version: phase.to }), detail: null, tone: 'ok' };
        const head = say('title', { name, version: to });
        if (phase.step === 'unknown') return { head, detail: say('unknown'), tone: 'error', full: phase.reason };
        if (phase.removed) return { head, detail: say('failedRemoved', { version: phase.from }), tone: 'error', full: phase.reason };
        if (phase.restored) return { head, detail: say('failedRestored', { version: phase.from, reason: headline(phase.reason) }), tone: 'error', full: phase.reason };
        return { head, detail: say('failed', { reason: headline(phase.reason) }), tone: 'error', full: phase.reason };
      }

      /** Draws the component again whenever what the bar or the mark shows may have changed. */
      function useRedraw() {
        const [, setTick] = useState(0);
        useEffect(() => {
          const render = () => setTick((n) => n + 1);
          renders.add(render);
          return () => {
            renders.delete(render);
          };
        }, []);
      }

      function Bar() {
        useRedraw();
        const view = shown();
        const done = view?.phase?.step === 'done';
        useEffect(() => {
          if (!done) return undefined;
          const timer = setTimeout(close, DONE_HIDE_MS);
          return () => clearTimeout(timer);
        }, [done]);
        if (view === null) return null;
        const { phase, offer } = view;
        const name = titleOf(phase?.title ?? offer?.title);
        const icon = phase?.icon ?? offer?.icon ?? null;
        const busy = phase !== undefined && ACTIVE.has(phase.step);
        const text = lines(view, name);
        const navigation = (() => {
          try {
            const face = ctx.get?.('pluginNavigation');
            return typeof face?.openBundle === 'function' ? face : null;
          } catch {
            return null;
          }
        })();
        const canUpdate = offer !== null && (phase === undefined || phase.step === 'failed' || phase.step === 'unknown');
        const buttons = busy
          ? []
          : done
            ? [h(Btn, { key: 'close', kind: 'close', onClick: close, label: say('close') }, '×')]
            : [
              canUpdate ? h(Btn, { key: 'update', kind: 'update', onClick: () => void update(), label: say(phase === undefined ? 'update' : 'retry') }, say(phase === undefined ? 'update' : 'retry')) : null,
              h(Btn, { key: 'later', kind: 'later', onClick: later, label: say('later') }, say('later')),
              offer !== null ? h(Btn, { key: 'skip', kind: 'skip', onClick: skip, label: say('skip') }, say('skip')) : null,
            ].filter(Boolean);
        return h(
          'div',
          {
            role: 'status',
            'aria-live': 'polite',
            'data-kadaliao-update': phase?.step ?? 'offer',
            style: {
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '6px 10px',
              padding: '8px 12px',
              background: C.tint,
              borderBottom: `1px solid ${C.border}`,
              color: C.primary,
              fontSize: 13,
              lineHeight: '18px',
              flexShrink: 0,
              boxSizing: 'border-box',
            },
          },
          icon ? h('img', { src: icon, alt: '', width: 20, height: 20, style: { width: 20, height: 20, borderRadius: 5, flexShrink: 0, objectFit: 'cover' } }) : null,
          h(
            'div',
            { style: { flex: '1 1 180px', minWidth: 0 } },
            h(
              navigation ? 'button' : 'div',
              navigation
                ? {
                  type: 'button',
                  title: say('details'),
                  onClick: () => navigation.openBundle(self),
                  style: { font: 'inherit', fontWeight: 600, color: text.tone === 'ok' ? C.ok : C.primary, background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left' },
                }
                : { style: { fontWeight: 600, color: text.tone === 'ok' ? C.ok : C.primary } },
              text.head,
            ),
            text.detail === null
              ? null
              : h(
                'div',
                {
                  'data-kadaliao-update-detail': '',
                  title: text.full ?? undefined,
                  style: { fontSize: 12, marginTop: 1, color: text.tone === 'error' ? C.error : C.muted, overflowWrap: 'anywhere' },
                },
                text.detail,
              ),
          ),
          buttons.length === 0 ? null : h('div', { style: { display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0, marginLeft: 'auto' } }, buttons),
        );
      }

      const FRAME = { display: 'flex', flexDirection: 'column', height: '100%', width: '100%', minHeight: 0, minWidth: 0 };
      const BODY = { flex: '1 1 0%', minHeight: 0, minWidth: 0, position: 'relative' };

      /** The plugin's own view, with the bar above it; opening it is what checks. The frame never changes shape, so the view is not remounted when the bar comes and goes. */
      function opens(View) {
        if (View === null || View === undefined) return View;
        return function KadaliaoUpdateFrame(props) {
          useEffect(() => opened(), []);
          return h('div', { 'data-kadaliao-update-frame': self, style: FRAME }, h(Bar, null), h('div', { style: BODY }, h(View, props)));
        };
      }

      // --- the sidebar mark -----------------------------------------------------------------------------

      /** What the plugin's sidebar entry says: an offer the bar would show, an update running or failed, or a restart owed. */
      function markOf() {
        const view = shown();
        if (view === null) return null;
        const { phase } = view;
        if (phase === undefined) return 'offer';
        if (ACTIVE.has(phase.step)) return 'running';
        if (phase.step === 'failed' || phase.step === 'unknown') return 'failed';
        return phase.step === 'done' && phase.restart ? 'restart' : null;
      }

      const MARK_WORD = { offer: 'markOffer', running: 'markRunning', failed: 'markFailed', restart: 'markRestart' };
      const MARK_INK = 'var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary, #4d6bfe))';
      // The pill sits at the right end of the row it is drawn in; a row is a button, which this makes its containing
      // block. A sidebar row whose pin shows on hover moves the pill out of the pin's way.
      const MARK_CSS = '\n'
        + 'button:has([data-kadaliao-update-pill]){position:relative}\n'
        + 'div:hover:has(> button + button) > button [data-kadaliao-update-pill],'
        + 'div:has(> button + button):has(:focus-visible) > button [data-kadaliao-update-pill]{right:36px!important}\n';

      function injectMarkStyle() {
        const doc = g.document;
        if (typeof doc?.createElement !== 'function' || doc.head === null || doc.head === undefined) return () => {};
        const style = doc.createElement('style');
        style.setAttribute('data-kadaliao-update-style', self);
        style.textContent = MARK_CSS;
        doc.head.appendChild(style);
        return () => style.remove();
      }

      /**
       * The plugin's sidebar glyph with the update mark beside it: a pill at the end of its row (「更新」, 「更新中」,
       * 「更新失败」, 「待重启」) at the sidebar's 16px, a dot on the glyph on the folded rail's larger size. `options.pill`
       * true or false fixes which; `options.style` adjusts the pill.
       */
      function marks(Glyph, markOptions) {
        if (Glyph === null || Glyph === undefined) return Glyph;
        const fixed = typeof markOptions?.pill === 'boolean' ? markOptions.pill : null;
        const extra = markOptions?.style ?? null;
        return function KadaliaoUpdateMark(props) {
          useRedraw();
          const glyph = h(Glyph, props);
          const mark = markOf();
          if (mark === null) return glyph;
          const error = mark === 'failed';
          const ink = error ? C.error : MARK_INK;
          const pill = fixed ?? !(typeof props?.size === 'number' && props.size > 16);
          if (pill) {
            return h(
              'span',
              { 'data-kadaliao-update-mark': mark, style: { display: 'contents' } },
              glyph,
              h(
                'span',
                {
                  'data-kadaliao-update-pill': self,
                  style: {
                    position: 'absolute',
                    top: '50%',
                    right: 8,
                    transform: 'translateY(-50%)',
                    padding: '0 7px',
                    borderRadius: 9,
                    background: `color-mix(in srgb, ${ink} 12%, transparent)`,
                    color: ink,
                    fontSize: 11,
                    fontWeight: 400,
                    lineHeight: '18px',
                    whiteSpace: 'nowrap',
                    pointerEvents: 'none',
                    transition: 'right .12s ease',
                    ...extra,
                  },
                },
                say(MARK_WORD[mark]),
              ),
            );
          }
          return h(
            'span',
            { 'data-kadaliao-update-mark': mark, style: { position: 'relative', display: 'inline-flex' } },
            glyph,
            h('span', {
              'data-kadaliao-update-dot': self,
              title: say(MARK_WORD[mark]),
              style: { position: 'absolute', top: -2, right: -3, width: 7, height: 7, borderRadius: '50%', background: ink, pointerEvents: 'none' },
            }),
          );
        };
      }

      // --- version and repository -------------------------------------------------------------------

      // GitHub's mark (Octicons mark-github), drawn in the text colour.
      const GITHUB_MARK = 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z';

      /** The plugin's version and a GitHub mark linking to its repository, small and muted; `style` overrides the colour or spacing. */
      function About(props) {
        const style = props?.style ?? null;
        const size = typeof props?.size === 'number' ? props.size : 14;
        return h(
          'span',
          {
            'data-kadaliao-about': self,
            style: { display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0, fontSize: 12, lineHeight: '16px', fontWeight: 400, color: C.faint, whiteSpace: 'nowrap', ...style },
          },
          VERSION === ''
            ? null
            : h('span', { 'data-kadaliao-version': VERSION, title: say('aboutVersion', { version: VERSION }), style: { fontVariantNumeric: 'tabular-nums', userSelect: 'text' } }, `v${VERSION}`),
          h(
            'a',
            {
              href: REPO,
              target: '_blank',
              rel: 'noopener noreferrer',
              title: say('aboutSource'),
              'aria-label': say('aboutSource'),
              'data-kadaliao-repo': REPO,
              onClick: (event) => event?.stopPropagation?.(),
              style: { display: 'inline-flex', alignItems: 'center', color: 'inherit', padding: 2, margin: -2, borderRadius: 4, textDecoration: 'none' },
            },
            h('svg', { viewBox: '0 0 16 16', width: size, height: size, fill: 'currentColor', 'aria-hidden': 'true', style: { display: 'block' } }, h('path', { d: GITHUB_MARK })),
          ),
        );
      }

      // --- joining ---------------------------------------------------------------------------------

      const api = { opens, marks, markOf, opened, returned, check, update, later, skip, close, shown, readStore, choose, outcomeOf, headline, local, handoff, About, version: VERSION, repo: REPO };
      if (typeof ctx.effect === 'function') {
        ctx.effect(() => injectMarkStyle(), `${self}: update mark style`);
        ctx.effect(() => listenForReturn(), `${self}: update check on return`);
        ctx.effect(() => {
          handoff.listeners.add(notify);
          return () => {
            handoff.listeners.delete(notify);
          };
        }, `${self}: update handoff`);
      } else {
        handoff.listeners.add(notify);
      }
      if (typeof ctx.inject !== 'function') return api;
      const join = (scope) => {
        const remote = scope.remote;
        if (remote === null || typeof remote !== 'object' || typeof remote.pluginManager?.listBundles !== 'function') return undefined;
        const offs = [];
        const listen = (event, fn) => {
          try {
            const off = remote.$on?.(event, fn);
            if (typeof off === 'function') offs.push(off);
          } catch {
            // A Remote without events still checks when the view opens.
          }
        };
        local.remote = remote;
        listen('plugin-manager/changed', () => void revalidate(remote).catch(() => {}));
        listen('plugin-manager/update-state', progress);
        // A copy that replaced one mid-update opens the view Harness closed and reads how it went. Any other copy checks
        // once now, so the sidebar entry can say 「更新」 before the view is ever opened.
        const phase = phaseOf();
        if (phase !== undefined) {
          if (phase.reopen === true) {
            setPhase({ ...phase, reopen: false });
            // After apply(ctx) has registered the view, which may still be running when this joins.
            void Promise.resolve()
              .then(() => {
                if (typeof options.reopen === 'function') options.reopen();
              })
              .catch(() => {
                // The view stays closed; the bar shows the next time it opens.
              });
          }
          void revalidate(remote).catch(() => {});
        } else {
          lookNow();
        }
        emit();
        return () => {
          for (const off of offs.splice(0)) {
            try {
              off();
            } catch {
              // Already gone.
            }
          }
          if (local.remote === remote) local.remote = null;
          emit();
        };
      };
      ctx.inject(['remote', 'remote.pluginManager', 'remoteAccess'], (scope) => {
        const access = scope.remoteAccess;
        if (access !== null && typeof access === 'object' && typeof access.whenAccess === 'function') {
          // Only a Peer that may update plugins is told about updates; the owner always may.
          return access.whenAccess('pluginManager/updateBundle', () => join(scope) ?? (() => {}));
        }
        return join(scope);
      });
      return api;
    }
    // <<< kadaliao-dsh-updates

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICTIONARY), 'bots: dictionaries');
        // This plugin's update reminder, checked when its own view opens (see the block above).
        const updates = kadaliaoUpdates(ctx, { React, name: '@kadaliao/dsh-bots', version: BOTS_VERSION, reopen: () => openPanel() });
        About = updates.About;
        let bound = null;
        const tr = (key, params) => {
          try {
            if (bound === null && typeof ctx.locale.bind === 'function') bound = ctx.locale.bind(NS);
            if (typeof bound === 'function') {
              const out = bound(key, params);
              if (typeof out === 'string' && out !== '') return out;
            }
          } catch {
            // The English below.
          }
          return fallbackT(key, params);
        };
        const service = (name) => {
          try {
            return ctx.get?.(name);
          } catch {
            return undefined;
          }
        };
        const openPanel = () => {
          try {
            const layout = service('layout');
            if (!layout || typeof layout.selectPanel !== 'function') return false;
            layout.selectPanel(PANEL_ID);
            return true;
          } catch {
            return false;
          }
        };
        /** The central panel Harness shows: its id, null for a conversation, undefined when it cannot say. */
        const shownPanel = () => {
          try {
            const obs = service('layout')?.panelInfo;
            const v = typeof obs?.getSnapshot === 'function' ? obs.getSnapshot() : typeof obs?.get === 'function' ? obs.get() : obs?.value;
            return v && typeof v === 'object' && 'activePanelId' in v ? v.activePanelId : undefined;
          } catch {
            return undefined;
          }
        };
        /** Show the panel again, on the chat it showed. */
        const bringBack = (botId) => {
          if (botId) navigate(botId);
          return openPanel();
        };
        /**
         * A new topic archives the bot's last conversation, and when that is the conversation behind the
         * panel Harness closes the panel to show nothing (PLAN-0.10 §2.4). Closed within a moment of a
         * topic starting (from here, or one the Host started: the state's `rotatedAt`), it comes back.
         */
        const watchPanel = (layout) => {
          let obs;
          try {
            obs = layout?.panelInfo;
          } catch {
            obs = undefined;
          }
          if (!obs || typeof obs.subscribe !== 'function') return () => {};
          let last = shownPanel();
          const timers = new Set();
          const later = (fn, ms) => {
            const id = setTimeout(() => {
              timers.delete(id);
              fn();
            }, ms);
            timers.add(id);
          };
          const onChange = (v) => {
            const now = v && typeof v === 'object' && 'activePanelId' in v ? v.activePanelId : shownPanel();
            const was = last;
            last = now;
            if (was !== PANEL_ID || now !== null) return;
            const at = Date.now();
            if (at - (Number(store.rotatingAt) || 0) < ROTATE_WINDOW_MS) return void bringBack(store.lastChat);
            // The Host may have started the topic (a message after a quiet spell, a long conversation): ask it, twice at most.
            const check = (tries) =>
              Promise.resolve(refreshState()).then((st) => {
                const rotated = Number(st?.rotatedAt) || 0;
                if (rotated && Math.abs(rotated - (at + (Number(store.skew) || 0))) < ROTATE_WINDOW_MS) {
                  if (shownPanel() === null) bringBack(store.lastChat);
                } else if (tries > 1) later(() => void check(tries - 1), 1200);
              });
            void check(2).catch(() => {});
          };
          let off;
          try {
            off = obs.subscribe(onChange);
          } catch {
            return () => {};
          }
          return () => {
            for (const id of timers) clearTimeout(id);
            try {
              if (typeof off === 'function') off();
              else off?.unsubscribe?.();
            } catch {
              // Gone with the layout.
            }
          };
        };
        // The layout service may come up after this client does.
        if (typeof ctx.inject === 'function') ctx.inject(['layout'], (scope) => scope.effect(() => watchPanel(scope.layout ?? service('layout')), 'bots: the panel stays open over a new topic'));
        else ctx.effect(() => watchPanel(service('layout')), 'bots: the panel stays open over a new topic');
        const openSession = (id) => {
          try {
            const ws = service('uiWorkspace');
            if (!id || typeof ws?.openSession !== 'function') return false;
            ws.openSession(id);
            return true;
          } catch {
            return false;
          }
        };
        // The Host's own folder dialog: the desktop shell's when there is one, else the workspace service's.
        const directoryPicker = () => {
          const desktop = globalThis.__DSH_DIRECTORY_PICKER__;
          if (typeof desktop?.pick === 'function') return () => desktop.pick();
          const ws = service('uiWorkspace');
          return typeof ws?.pickDirectory === 'function' ? () => ws.pickDirectory() : null;
        };
        // Optional on older hosts. A file read/list is scoped to its source session even in a global panel.
        let workspaceFiles = null;
        ctx.inject?.(['remote', 'remote.workspaceFiles'], (scope) => scope.effect(() => {
          const files = scope.remote?.workspaceFiles;
          if (typeof files?.readBytes === 'function') workspaceFiles = files;
          return () => { workspaceFiles = null; };
        }));
        const env = {
          workspaceFiles: () => workspaceFiles,
          sessionDir: (id) => {
            try { return str(service('sessions')?.list?.getSnapshot?.()?.byId?.[id]?.cwd); }
            catch { return ''; }
          },
          // Asked at use: the workspace service may come up after this client does.
          canPickDirectory: () => directoryPicker() !== null,
          pickDirectory: () => (directoryPicker() ?? (() => null))(),
          canOpen: () => typeof service('uiWorkspace')?.openSession === 'function',
          canPanel: () => typeof service('layout')?.selectPanel === 'function',
          /** Ensure the bot's home conversation, then show it; false on failure. */
          openBot: (bot) =>
            postJson('open', { id: bot.id }).then((r) => {
              const id = r?.ok ? r.sessionId : bot.sessionId;
              const ok = openSession(id);
              void refreshState();
              return ok;
            }),
          showBot: (botId) => {
            navigate(botId);
            return openPanel();
          },
          /** Show a Harness conversation (a task's own one); false when it cannot. */
          openSession: (id) => openSession(id),
          /** One task's detail in the panel. */
          showTicket: (id) => {
            openTicket(id);
            return openPanel();
          },
          openPanel,
          /** After a topic started from here: the panel was closed over it (now, or a moment later), so it comes back. */
          keepPanel: (botId) => {
            const again = () => {
              if (shownPanel() === null) bringBack(botId);
            };
            again();
            setTimeout(again, 1500);
          },
          sessionTitle: (id) => {
            try {
              const title = service('sessions')?.list?.getSnapshot?.()?.byId?.[id]?.displayTitle;
              return typeof title === 'string' ? title : undefined;
            } catch {
              return undefined;
            }
          },
          /** Whether a file a bot handed over can be previewed in Harness (its conversation, and the file beside it). */
          canPreview: () => typeof service('uiWorkspace')?.openSession === 'function' && typeof service('sidebarRight')?.openResource === 'function',
          /**
           * Preview a file a bot handed over (Bots 0.22): its conversation opens, and the file opens in the
           * right sidebar beside it once that conversation is on screen. False when it cannot.
           */
          previewFile: (f) => {
            const sidebar = service('sidebarRight');
            if (!f?.sessionId || !f.path || typeof sidebar?.openResource !== 'function' || !openSession(f.sessionId)) return false;
            let cwd;
            try {
              cwd = service('sessions')?.list?.getSnapshot?.()?.byId?.[f.sessionId]?.cwd;
            } catch {
              cwd = undefined;
            }
            const address = fileAddress(f.sessionId, typeof cwd === 'string' ? cwd : '', f.path);
            const until = Date.now() + 5000;
            const place = () => {
              try {
                const shown = sidebar.mounted?.getSnapshot?.();
                if (shown === f.sessionId) return void sidebar.openResource(address);
              } catch {
                // Its conversation is not ready for it yet.
              }
              if (Date.now() < until) setTimeout(place, 120);
            };
            place();
            return true;
          },
        };
        hostEnv = env;
        const withT = (Component, extra) => (props) => h(Component, { ...props, ...extra, env, t: typeof props.t === 'function' ? props.t : tr });

        // The model tools' cards in the conversation.
        ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({ name: 'tool.call.toolview', key: 'bot_send_message', locale: NS }, withT(SendMessageView)));
        for (const tool of ['bot_create', 'bot_update', 'bot_delete']) {
          ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({ name: 'tool.call.toolview', key: tool, locale: NS }, withT(BotChangeView, { tool })));
        }
        ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({ name: 'tool.call.toolview', key: 'bot_list', locale: NS }, withT(BotListView)));
        ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({ name: 'tool.call.toolview', key: 'bot_schedule', locale: NS }, withT(ScheduleView)));
        // The panel: an icon in the sidebar's panel row, and the main panel it opens.
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: 31, label: () => tr('title') }, updates.marks(BotsGlyph)));
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, updates.opens(withT(BotsPanel))));
        // Which bot a conversation belongs to.
        ctx.slots.inject('conversation.session.header.utilities', () =>
          ctx.slots.register({ name: 'conversation.session.header.utilities', id: 'bots', key: 'bots', order: 40, locale: NS }, withT(SessionBadge)),
        );
        ctx.slots.inject('sidebar.session.row.leading', () => ctx.slots.register({ name: 'sidebar.session.row.leading', id: 'bots', key: 'bots', locale: NS }, withT(SessionRowAvatar)));
        // A bare `/bots` opens the panel.
        if (typeof ctx.inject === 'function') {
          ctx.inject(['commandUi'], (scope) => {
            scope.effect(
              () =>
                scope.commandUi.decorate({
                  name: 'bots',
                  available: () => typeof service('layout')?.selectPanel === 'function',
                  ui: { kind: 'action', run: () => void openPanel() },
                }),
              'bots: /bots opens the panel',
            );
          });
        }
      },
    };
  },
});
