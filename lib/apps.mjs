/**
 * The app catalog: MCP servers a bot can connect, each described well enough
 * that the panel shows a form (keys, paths) instead of a command line, and
 * chat channels (`kind: 'channel'`: Telegram, Discord, Feishu / Lark, Slack, GitHub Issues) people message the team
 * from, which lib/channels.mjs runs instead of an MCP client.
 *
 * Every entry is checked against its registry (npm / PyPI) or vendor docs;
 * the command runs through `npx` / `uvx`, so nothing is installed up front.
 *
 * @module @kadaliao/dsh-bots/lib/apps
 */

import { homedir } from 'node:os';
import { join } from 'node:path';

/**
 * @typedef {{key: string, label: {en: string, zh: string}, kind: 'secret'|'text'|'path', env?: string, header?: string, prefix?: string, arg?: boolean, required?: boolean, placeholder?: string, help?: {en: string, zh: string}, default?: string}} AppField
 * @typedef {{id: string, kind?: 'channel', channel?: string, name: {en: string, zh: string}, description: {en: string, zh: string}, category: string, icon: string, color: string, transport?: 'stdio'|'streamable-http', serverName: string, command?: string, args?: string[], url?: string, fields?: AppField[], runtime?: 'node'|'uv'|'binary', homepage: string, keyUrl?: string, region?: 'cn'|'global', featured?: boolean, tags?: string[]}} AppEntry
 */

export const CATEGORIES = [
  { id: 'business', en: 'Sales & payments', zh: '销售与收款' },
  { id: 'work', en: 'Team & office', zh: '团队与办公' },
  { id: 'dev', en: 'Build & ship', zh: '研发与交付' },
  { id: 'research', en: 'Research & content', zh: '调研与内容' },
  { id: 'computer', en: 'Computer & browser', zh: '电脑与浏览器' },
  { id: 'data', en: 'Data', zh: '数据' },
  { id: 'life', en: 'Maps & local', zh: '地图与本地' },
  { id: 'custom', en: 'Custom', zh: '自定义' },
]

const L = (en, zh) => ({ en, zh });
const key = (env, label, keyUrl, extra = {}) => ({ key: env, env, label, kind: 'secret', required: true, ...extra, ...(keyUrl ? {} : {}) });

/**
 * Computer Use of Harness itself (@deepseek-ai/dsh-cua-bundle), featured first in the app library, then Axline (an
 * MCP server, the `open-computer-use` entry below): a team uses either, or both. Harness ships
 * it switched off; its helper `DSH Computer Use.app` sees and operates macOS apps once it has the Accessibility
 * and Screen Recording permissions. It is a Harness plugin, not an MCP server, so it never is an app a bot
 * connects: every conversation on the `ptc` preset has its `cua` tool.
 */
export const COMPUTER_USE = Object.freeze({
  id: 'dsh-computer-use',
  package: '@deepseek-ai/dsh-cua-bundle',
  helper: 'DSH Computer Use.app',
  preset: 'ptc',
  name: L('Computer Use', 'Computer Use 电脑操控'),
  description: L(
    'Harness’s own computer use: see and operate macOS apps, with windows, clicks, typing and screenshots.',
    'Harness 自带的电脑操控：查看并操作 macOS 应用，读取窗口、点击、输入、截图。',
  ),
  category: 'computer',
  icon: 'CU',
  color: '#111827',
  runtime: 'plugin',
  featured: true,
});

/**
 * The Images plugin (@kadaliao/dsh-images), featured beside Computer Use and Axline. It is a Harness plugin, not an
 * MCP server: Harness's plugin manager installs it once for every bot, and its `generate_image` tool is a
 * bot's `images` ability (lib/abilities.mjs), so it never is a row of `bot.apps`.
 */
export const IMAGES_PLUGIN = Object.freeze({
  id: 'dsh-images',
  package: '@kadaliao/dsh-images',
  ability: 'images',
  tool: 'generate_image',
  name: L('Images', '图片 AI 作图'),
  description: L(
    'Draw pictures, posters and GIFs with your provider’s image model, and AI avatars for the bots; everything drawn is kept in a gallery.',
    '用你供应商的生图模型画图、海报和动图，也给 Bot 画 AI 头像；画过的图都收在图库里。',
  ),
  category: 'research',
  icon: 'IM',
  color: '#db2777',
  runtime: 'plugin',
  homepage: 'https://github.com/kadaliao/dsh-images',
  featured: true,
});

/** Accept a server origin, never an arbitrary token destination or a page/share URL. */
export function artifactOrigin(value) {
  const raw = String(value ?? '').trim();
  if (/^https?:\/\/[^/?#\\@\s]+\/?$/i.test(raw)) {
    let u;
    try { u = new URL(raw); } catch { /* handled below */ }
    if (u && (u.protocol === 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname))) return u.origin;
  }
  throw new Error('Open Agent Artifacts needs an HTTPS origin (HTTP only on localhost), without a path or credentials.');
}

/** @returns {AppEntry[]} */
export function catalog(axlinePath = '') {
  const home = homedir();
  return [
    {
      // Axline, formerly open-computer-use (`ocu`): the id stays, so the apps teams added before keep it.
      id: 'open-computer-use',
      name: L('Axline', 'Axline 电脑操控'),
      description: L(
        'See and operate macOS apps through the accessibility tree, read as short lines of text: observe windows, click, type, batch actions, screenshots.',
        '通过无障碍树查看并操作 macOS 应用，界面读成一行行文字：读取窗口、点击、输入、批量动作、截图。',
      ),
      category: 'computer',
      icon: 'AX',
      color: '#111827',
      transport: 'stdio',
      serverName: 'axline',
      command: axlinePath || join(home, '.local', 'share', 'axline', 'axline'),
      args: ['mcp'],
      runtime: 'binary',
      homepage: 'https://github.com/kadaliao/axline',
      featured: true,
      // The keys keep their names from before the rename, so a key saved then still applies; the variables are Axline's.
      fields: [
        { key: 'OCU_API_KEY', env: 'AXLINE_API_KEY', kind: 'secret', label: L('Planner API key (optional)', '规划模型 API Key（可选）'), help: L('Only for its run_task tool, where Axline does a whole task with its own model.', '只有 run_task 工具（由 Axline 用自己的模型完成整个任务）需要。') },
        { key: 'OCU_BASE_URL', env: 'AXLINE_BASE_URL', kind: 'text', label: L('Planner base URL (optional)', '规划模型 Base URL（可选）'), placeholder: 'https://api.deepseek.com' },
      ],
    },
    {
      id: 'playwright',
      name: L('Playwright Browser', 'Playwright 浏览器'),
      description: L('Drive a real browser: open pages, click, fill forms, read the accessibility snapshot, take screenshots.', '驱动真实浏览器：打开网页、点击、填表、读取页面结构、截图。'),
      category: 'computer',
      icon: 'PW',
      color: '#2ead33',
      transport: 'stdio',
      serverName: 'playwright',
      command: 'npx',
      args: ['-y', '@playwright/mcp@latest'],
      runtime: 'node',
      homepage: 'https://github.com/microsoft/playwright-mcp',
    },
    {
      id: 'exa',
      name: L('Exa Search', 'Exa 搜索'),
      description: L('Neural web search, code search and page contents (hosted server; works without a key at a low rate).', '语义化网页搜索、代码搜索与正文提取（托管服务，无 Key 也可低频使用）。'),
      category: 'research',
      icon: 'EX',
      color: '#1f40ed',
      transport: 'streamable-http',
      serverName: 'exa',
      url: 'https://mcp.exa.ai/mcp',
      homepage: 'https://docs.exa.ai/reference/exa-mcp',
      keyUrl: 'https://dashboard.exa.ai/api-keys',
      fields: [{ key: 'exaApiKey', kind: 'secret', query: 'exaApiKey', label: L('API key (optional)', 'API Key（可选）') }],
    },
    {
      id: 'keenable',
      name: L('Keenable Search', 'Keenable 搜索'),
      description: L(
        'Web search and page fetch on its own index (hosted server; works without a key on the shared public tier). Queries are logged with or without a key under the default policy.',
        '基于自有索引的网页搜索与正文读取（托管服务，无 Key 时走共享公共额度）。默认策略下，无论是否填写 API Key，查询都会被记录。',
      ),
      category: 'research',
      icon: 'KE',
      color: '#1f5cff',
      transport: 'streamable-http',
      serverName: 'keenable',
      url: 'https://api.keenable.ai/mcp',
      homepage: 'https://docs.keenable.ai/mcp-server',
      keyUrl: 'https://docs.keenable.ai/api-keys',
      fields: [{ key: 'KEENABLE_API_KEY', kind: 'secret', header: 'X-API-Key', label: L('API key (optional)', 'API Key（可选）') }],
    },
    {
      id: 'tavily',
      name: L('Tavily Search', 'Tavily 搜索'),
      description: L('Search, extract, crawl and map websites; built for agents.', '为 Agent 设计的搜索、正文提取、站点爬取与地图。'),
      category: 'research',
      icon: 'TV',
      color: '#7c3aed',
      transport: 'stdio',
      serverName: 'tavily',
      command: 'npx',
      args: ['-y', 'tavily-mcp@latest'],
      runtime: 'node',
      homepage: 'https://github.com/tavily-ai/tavily-mcp',
      keyUrl: 'https://app.tavily.com',
      fields: [key('TAVILY_API_KEY', L('API key', 'API Key'))],
    },
    {
      id: 'brave-search',
      name: L('Brave Search', 'Brave 搜索'),
      description: L('Web, news, image and local search through the Brave Search API.', '通过 Brave Search API 搜索网页、新闻、图片和本地信息。'),
      category: 'research',
      icon: 'BR',
      color: '#fb542b',
      transport: 'stdio',
      serverName: 'brave',
      command: 'npx',
      args: ['-y', '@brave/brave-search-mcp-server'],
      runtime: 'node',
      homepage: 'https://github.com/brave/brave-search-mcp-server',
      keyUrl: 'https://api-dashboard.search.brave.com',
      fields: [key('BRAVE_API_KEY', L('API key', 'API Key'))],
    },
    {
      id: 'firecrawl',
      name: L('Firecrawl', 'Firecrawl 网页爬取'),
      description: L('Scrape, crawl and extract structured data from websites, JavaScript pages included.', '抓取、爬取网站并提取结构化数据，支持 JS 渲染页面。'),
      category: 'research',
      icon: 'FC',
      color: '#f97316',
      transport: 'stdio',
      serverName: 'firecrawl',
      command: 'npx',
      args: ['-y', 'firecrawl-mcp'],
      runtime: 'node',
      homepage: 'https://github.com/mendableai/firecrawl-mcp-server',
      keyUrl: 'https://www.firecrawl.dev/app/api-keys',
      fields: [key('FIRECRAWL_API_KEY', L('API key', 'API Key'))],
    },
    {
      id: 'github',
      name: L('GitHub', 'GitHub'),
      description: L("GitHub's official remote server: repositories, issues, pull requests, Actions and code search.", 'GitHub 官方远程服务：仓库、Issue、PR、Actions 与代码搜索。'),
      category: 'dev',
      icon: 'GH',
      color: '#24292f',
      transport: 'streamable-http',
      serverName: 'github',
      url: 'https://api.githubcopilot.com/mcp/',
      homepage: 'https://github.com/github/github-mcp-server',
      keyUrl: 'https://github.com/settings/personal-access-tokens/new',
      featured: true,
      fields: [{ key: 'GITHUB_TOKEN', kind: 'secret', header: 'Authorization', prefix: 'Bearer ', required: true, label: L('Personal access token', '个人访问令牌（PAT）') }],
    },
    {
      id: 'git',
      name: L('Git', 'Git 仓库'),
      description: L('Read and change a local Git repository: status, diff, log, commit, branches.', '读写本地 Git 仓库：状态、差异、日志、提交、分支。'),
      category: 'dev',
      icon: 'GI',
      color: '#f05032',
      transport: 'stdio',
      serverName: 'git',
      command: 'uvx',
      args: ['mcp-server-git'],
      runtime: 'uv',
      homepage: 'https://github.com/modelcontextprotocol/servers/tree/main/src/git',
      fields: [{ key: 'repository', kind: 'path', arg: true, flag: '--repository', required: true, label: L('Repository path', '仓库路径'), placeholder: join(home, 'code', 'my-repo') }],
    },
    {
      id: 'context7',
      name: L('Context7 Docs', 'Context7 文档'),
      description: L('Up-to-date, version-specific documentation and code examples for libraries.', '各类库最新、按版本的文档与示例代码。'),
      category: 'dev',
      icon: 'C7',
      color: '#10b981',
      transport: 'stdio',
      serverName: 'context7',
      command: 'npx',
      args: ['-y', '@upstash/context7-mcp'],
      runtime: 'node',
      homepage: 'https://github.com/upstash/context7',
      fields: [{ key: 'CONTEXT7_API_KEY', env: 'CONTEXT7_API_KEY', kind: 'secret', label: L('API key (optional, higher limits)', 'API Key（可选，提高额度）') }],
    },
    {
      id: 'sentry',
      name: L('Sentry', 'Sentry 错误监控'),
      description: L('Look up issues, errors and releases in Sentry.', '查询 Sentry 中的问题、报错与发布。'),
      category: 'dev',
      icon: 'SE',
      color: '#362d59',
      transport: 'stdio',
      serverName: 'sentry',
      command: 'npx',
      args: ['-y', '@sentry/mcp-server@latest'],
      runtime: 'node',
      homepage: 'https://github.com/getsentry/sentry-mcp',
      keyUrl: 'https://sentry.io/settings/account/api/auth-tokens/',
      fields: [key('SENTRY_ACCESS_TOKEN', L('Auth token', '访问令牌')), { key: 'SENTRY_HOST', env: 'SENTRY_HOST', kind: 'text', label: L('Host (self-hosted only)', '主机（仅自建）'), placeholder: 'sentry.example.com' }],
    },
    {
      id: 'notion',
      name: L('Notion', 'Notion'),
      description: L('Search, read and edit Notion pages and databases shared with your integration.', '搜索、读取、编辑已共享给集成的 Notion 页面和数据库。'),
      category: 'work',
      icon: 'N',
      color: '#000000',
      transport: 'stdio',
      serverName: 'notion',
      command: 'npx',
      args: ['-y', '@notionhq/notion-mcp-server'],
      runtime: 'node',
      homepage: 'https://github.com/makenotion/notion-mcp-server',
      keyUrl: 'https://www.notion.so/profile/integrations',
      featured: true,
      fields: [key('NOTION_TOKEN', L('Integration token', '集成令牌'), null, { placeholder: 'ntn_…' })],
    },
    {
      id: 'memory',
      name: L('Memory', '长期记忆'),
      description: L('A local knowledge graph the bot keeps across conversations: people, projects, facts.', '本地知识图谱，让 Bot 跨会话记住人、项目与事实。'),
      category: 'work',
      icon: 'ME',
      color: '#db2777',
      transport: 'stdio',
      serverName: 'memory',
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-memory'],
      runtime: 'node',
      homepage: 'https://github.com/modelcontextprotocol/servers/tree/main/src/memory',
      featured: true,
      fields: [{ key: 'MEMORY_FILE_PATH', env: 'MEMORY_FILE_PATH', kind: 'path', label: L('Memory file', '记忆文件'), default: join(home, '.dsh', 'bots', 'memory', '{bot}.jsonl') }],
    },
    {
      id: 'sqlite',
      name: L('SQLite', 'SQLite 数据库'),
      description: L('Query and analyse a local SQLite database.', '查询和分析本地 SQLite 数据库。'),
      category: 'data',
      icon: 'SQ',
      color: '#003b57',
      transport: 'stdio',
      serverName: 'sqlite',
      command: 'uvx',
      args: ['--with', 'mcp<2', 'mcp-server-sqlite'],  // mcp-server-sqlite breaks on mcp 2.x
      runtime: 'uv',
      homepage: 'https://github.com/modelcontextprotocol/servers-archived/tree/main/src/sqlite',
      fields: [{ key: 'db', kind: 'path', arg: true, flag: '--db-path', required: true, label: L('Database file', '数据库文件'), placeholder: join(home, 'data.db') }],
    },
    {
      id: 'postgres',
      name: L('PostgreSQL', 'PostgreSQL 数据库'),
      description: L('Explore schemas, run queries and check health of a PostgreSQL database (read-only).', '浏览表结构、执行查询、检查 PostgreSQL 健康状况（只读）。'),
      category: 'data',
      icon: 'PG',
      color: '#336791',
      transport: 'stdio',
      serverName: 'postgres',
      command: 'uvx',
      args: ['--with', 'mcp<2', 'postgres-mcp'],  // postgres-mcp breaks on mcp 2.x
      runtime: 'uv',
      homepage: 'https://github.com/crystaldba/postgres-mcp',
      fields: [{ key: 'DATABASE_URI', kind: 'secret', arg: true, required: true, label: L('Connection URI', '连接串'), placeholder: 'postgresql://user:pass@localhost:5432/db' }],
    },
    {
      id: 'amap',
      name: L('Amap', '高德地图'),
      description: L('Geocoding, POI search, routes, travel times and weather in China (Amap).', '高德地图：地理编码、周边搜索、路线规划、出行时间与天气。'),
      category: 'life',
      icon: '高',
      color: '#2f6bff',
      transport: 'stdio',
      serverName: 'amap',
      command: 'npx',
      args: ['-y', '@amap/amap-maps-mcp-server'],
      runtime: 'node',
      region: 'cn',
      homepage: 'https://lbs.amap.com/api/mcp-server/summary',
      keyUrl: 'https://console.amap.com/dev/key/app',
      fields: [key('AMAP_MAPS_API_KEY', L('Web service key', 'Web 服务 Key'))],
    },
    {
      id: 'baidu-map',
      name: L('Baidu Maps', '百度地图'),
      description: L('Places, geocoding, routes, traffic and weather from Baidu Maps.', '百度地图：地点检索、地理编码、路线、路况与天气。'),
      category: 'life',
      icon: '百',
      color: '#3385ff',
      transport: 'stdio',
      serverName: 'baidumap',
      command: 'npx',
      args: ['-y', '@baidumap/mcp-server-baidu-map'],
      runtime: 'node',
      region: 'cn',
      homepage: 'https://lbsyun.baidu.com/faq/api?title=mcpserver/base',
      keyUrl: 'https://lbsyun.baidu.com/apiconsole/key',
      fields: [key('BAIDU_MAP_API_KEY', L('Server AK', '服务端 AK'))],
    },
    {
      id: 'slack',
      name: L('Slack workspace', 'Slack 工作区'),
      description: L('Read channels and threads, post messages and reactions in a Slack workspace.', '读取 Slack 频道与讨论串，发消息、加表情。'),
      category: 'work',
      icon: 'SL',
      color: '#4a154b',
      transport: 'stdio',
      serverName: 'slack',
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-slack'],
      runtime: 'node',
      homepage: 'https://github.com/modelcontextprotocol/servers-archived/tree/main/src/slack',
      keyUrl: 'https://api.slack.com/apps',
      fields: [key('SLACK_BOT_TOKEN', L('Bot token', 'Bot 令牌'), null, { placeholder: 'xoxb-…' }), { key: 'SLACK_TEAM_ID', env: 'SLACK_TEAM_ID', kind: 'text', required: true, label: L('Team ID', 'Team ID'), placeholder: 'T01234567' }],
    },
    {
      id: 'telegram',
      kind: 'channel',
      channel: 'telegram',
      name: L('Telegram', 'Telegram'),
      description: L(
        'Message your bot team from Telegram: hand out work from your phone and get the reports back in the chat. Only people you pair can talk to it.',
        '在 Telegram 里给 Bot 团队发消息：用手机派活，汇报直接回到聊天里。只有你配对过的人能和它说话。',
      ),
      category: 'work',
      icon: 'TG',
      color: '#229ED9',
      serverName: 'telegram',
      homepage: 'https://core.telegram.org/bots/features#botfather',
      keyUrl: 'https://t.me/BotFather',
      featured: true,
      fields: [
        {
          key: 'token',
          kind: 'secret',
          required: true,
          label: L('Bot token', 'Bot Token'),
          placeholder: '123456789:AA…',
          help: L(
            'In Telegram, message @BotFather, send /newbot, choose a name and a username ending in "bot", then paste the token it gives you. Use a bot made for this team only.',
            '在 Telegram 里找 @BotFather，发送 /newbot，起一个名字和以 bot 结尾的用户名，再把它给你的 Token 粘贴到这里。请用专门给这个团队新建的 Bot。',
          ),
        },
      ],
    },
    {
      id: 'discord',
      kind: 'channel',
      channel: 'discord',
      name: L('Discord', 'Discord'),
      description: L(
        'Message your bot team from Discord: DM the bot, or @mention it in a server channel. Only people you pair can talk to it.',
        '在 Discord 里给 Bot 团队发消息：私信它，或在服务器频道里 @ 它。只有你配对过的人能和它说话。',
      ),
      category: 'work',
      icon: 'DC',
      color: '#5865F2',
      serverName: 'discord',
      homepage: 'https://discord.com/developers/docs/quick-start/getting-started',
      keyUrl: 'https://discord.com/developers/applications',
      featured: true,
      fields: [
        {
          key: 'token',
          kind: 'secret',
          required: true,
          label: L('Bot token', 'Bot Token'),
          help: L(
            'Developer Portal → New Application → Bot → Reset Token, and copy it. On the same page turn on Message Content Intent (without it the bot cannot read messages). Then invite the bot to a server you are in (the invite link appears here once it connects, or OAuth2 → URL Generator with the "bot" scope), so you can DM it.',
            '开发者后台 → New Application → Bot → Reset Token，复制 Token。在同一页打开 Message Content Intent（不开就读不到消息）。再把 Bot 邀请进一个你所在的服务器（连上后这里会显示邀请链接，或在 OAuth2 → URL Generator 勾选 bot），这样才能私信它。',
          ),
        },
      ],
    },
    {
      id: 'feishu-chat',
      kind: 'channel',
      channel: 'feishu',
      name: L('Feishu / Lark', '飞书'),
      description: L(
        'Message your bot team from Feishu or Lark: chat with the bot one to one, or @ it in a group. Only people you pair can talk to it.',
        '在飞书里给 Bot 团队发消息：和机器人单聊，或在群里 @ 它。只有你配对过的人能和它说话。',
      ),
      category: 'work',
      icon: '飞',
      color: '#3370ff',
      serverName: 'feishu-chat',
      homepage: 'https://open.feishu.cn/document/server-docs/event-subscription-guide/event-subscription-configure-/request-url-configuration-case',
      keyUrl: 'https://open.feishu.cn/app',
      featured: true,
      fields: [
        {
          key: 'appId',
          kind: 'text',
          required: true,
          label: L('App ID', 'App ID'),
          placeholder: 'cli_…',
          help: L(
            'Developer console (open.feishu.cn/app; for Lark open.larksuite.com/app) → create an app of the Agent type (智能体): the bot, its scopes and the long connection come set up, with nothing to publish. Copy the App ID and App Secret from Credentials & Basic Info and save. Use an app made for this team only. (An existing custom app works too: see the Bots guide for the scopes and events it needs.)',
            '开发者后台（open.feishu.cn/app；Lark 用 open.larksuite.com/app）→ 创建应用，类型选「智能体」：机器人能力、所需权限和长连接收消息都已配好，不用再开权限、订阅事件或发布版本。到「凭证与基础信息」复制 App ID 和 App Secret 填到这里并保存。请用专门给这个团队新建的应用。（已有的企业自建应用也能用，所需权限和事件见 Bots 使用手册。）',
          ),
        },
        {
          key: 'appSecret',
          kind: 'secret',
          required: true,
          label: L('App secret', 'App Secret'),
          help: L(
            'In Credentials & Basic Info, next to the App ID. If another program already uses this app, Feishu hands each message to only one of them.',
            '在「凭证与基础信息」里，App ID 旁边。如果别的程序也在用这个应用，飞书每条消息只会交给其中一个。',
          ),
        },
      ],
    },
    {
      id: 'slack-chat',
      kind: 'channel',
      channel: 'slack',
      name: L('Slack', 'Slack'),
      description: L(
        'Message your bot team from Slack: DM the app, or @mention it in a channel. Only people you pair can talk to it.',
        '在 Slack 里给 Bot 团队发消息：私信这个应用，或在频道里 @ 它。只有你配对过的人能和它说话。',
      ),
      category: 'work',
      icon: 'SL',
      color: '#4a154b',
      serverName: 'slack-chat',
      homepage: 'https://docs.slack.dev/apis/events-api/using-socket-mode',
      keyUrl: 'https://api.slack.com/apps',
      featured: true,
      fields: [
        {
          key: 'token',
          kind: 'secret',
          required: true,
          label: L('Bot token', 'Bot Token'),
          placeholder: 'xoxb-…',
          help: L(
            'At api.slack.com/apps choose Create New App → From a manifest and paste the manifest from the Bots guide (it turns on Socket Mode, DMs and the permissions). Then Install App → Install to Workspace, and copy the Bot User OAuth Token. Use an app made for this team only.',
            '在 api.slack.com/apps 选 Create New App → From a manifest，粘贴 Bots 使用手册里的清单（它会打开 Socket Mode、私信和所需权限）。再点 Install App → Install to Workspace，复制 Bot User OAuth Token。请用专门给这个团队新建的应用。',
          ),
        },
        {
          key: 'appToken',
          kind: 'secret',
          required: true,
          label: L('App-level token', 'App 级 Token'),
          placeholder: 'xapp-…',
          help: L(
            'Same app → Basic Information → App-Level Tokens → Generate Token and Scopes: add the connections:write scope, generate, and copy the token. With it the Harness connects out to Slack, so no public URL is needed.',
            '同一个应用 → Basic Information → App-Level Tokens → Generate Token and Scopes：添加 connections:write 权限，生成后复制 Token。有了它 Harness 主动连到 Slack，不需要公网地址。',
          ),
        },
      ],
    },
    {
      id: 'github-issues',
      kind: 'channel',
      channel: 'github',
      name: L('GitHub Issues', 'GitHub Issues'),
      description: L(
        'Hand work to the team from GitHub: an issue with the label becomes a card on the board, and the answers come back as comments. Only the repository\'s owner, members and collaborators start work.',
        '在 GitHub 上给团队派活：打了标签的 issue 会变成看板上的一张卡，回复以评论的形式回到 issue。只有仓库的 owner、成员和协作者能让团队开工。',
      ),
      category: 'work',
      icon: 'GH',
      color: '#24292f',
      serverName: 'github-issues',
      homepage: 'https://github.com/kadaliao/dsh-bots#hand-work-out-from-github-issues',
      keyUrl: 'https://github.com/settings/personal-access-tokens/new',
      fields: [
        {
          key: 'token',
          kind: 'secret',
          required: true,
          label: L('Access token', '访问令牌'),
          placeholder: 'github_pat_…',
          help: L(
            'A fine-grained personal access token (github.com/settings/personal-access-tokens/new) limited to the repositories below, with Issues: read and write (Metadata: read comes with it). On GitHub Enterprise, make it on your server (Settings → Developer settings → Personal access tokens; a classic token needs the repo scope). The team comments as the token\'s account, so a bot account of its own reads best.',
            '细粒度个人访问令牌（github.com/settings/personal-access-tokens/new），只授权下面这些仓库，权限选 Issues：读写（会自带 Metadata：只读）。GitHub Enterprise 的话，在你们自己的服务器上生成（Settings → Developer settings → Personal access tokens；classic 令牌要勾 repo 权限）。团队会以这个令牌的账号发评论，最好用一个专门的机器人账号。',
          ),
        },
        {
          key: 'repos',
          kind: 'text',
          required: true,
          label: L('Repositories', '仓库'),
          placeholder: 'owner/repo, owner/other',
          help: L(
            'The repositories to watch, as owner/repo or their address, separated by commas. On GitHub Enterprise, give the address (https://github.example.com/owner/repo): the app then talks to that server. One app watches one server; add the app again for another. A project whose repository is one of them gets that repository\'s cards.',
            '要关注的仓库，写成 owner/repo 或仓库地址，用逗号分隔。GitHub Enterprise 的仓库写地址（https://github.example.com/owner/repo），应用就会连那台服务器。一个应用只连一台服务器，另一台就再添加一次这个应用。项目里填了同一个仓库时，这个仓库来的卡片归到那个项目。',
          ),
        },
        {
          key: 'label',
          kind: 'text',
          label: L('Label', '标签'),
          placeholder: 'bots',
          help: L(
            'Issues with this label are handed to the team (bots when left empty). It is checked every minute.',
            '带这个标签的 issue 会交给团队（留空就是 bots）。每分钟检查一次。',
          ),
        },
      ],
    },
    {
      id: 'stripe',
      name: L('Stripe', 'Stripe 收款'),
      description: L('Customers, payment links, invoices, subscriptions, refunds and balance (official remote server).', '客户、收款链接、发票、订阅、退款与余额（官方远程服务）。'),
      category: 'business',
      icon: 'S',
      color: '#635bff',
      transport: 'streamable-http',
      serverName: 'stripe',
      url: 'https://mcp.stripe.com',
      homepage: 'https://docs.stripe.com/mcp',
      keyUrl: 'https://dashboard.stripe.com/apikeys',
      featured: true,
      fields: [{ key: 'STRIPE_KEY', kind: 'secret', header: 'Authorization', prefix: 'Bearer ', required: true, label: L('Secret or restricted key', 'Secret / 受限 Key'), placeholder: 'rk_live_… / sk_test_…', help: L('A restricted key with only the permissions the bot needs is safest.', '建议用只开必要权限的受限 Key（rk_）。') }],
    },
    {
      id: 'hubspot',
      name: L('HubSpot CRM', 'HubSpot 客户管理'),
      description: L('Contacts, companies, deals, tickets and notes in your HubSpot CRM.', 'HubSpot CRM 里的联系人、公司、商机、工单与备注。'),
      category: 'business',
      icon: 'HS',
      color: '#ff7a59',
      transport: 'stdio',
      serverName: 'hubspot',
      command: 'npx',
      args: ['-y', '@hubspot/mcp-server'],
      runtime: 'node',
      homepage: 'https://developers.hubspot.com/mcp',
      keyUrl: 'https://app.hubspot.com/private-apps',
      fields: [key('PRIVATE_APP_ACCESS_TOKEN', L('Private app token', '私有应用令牌'), null, { placeholder: 'pat-…' })],
    },
    {
      id: 'feishu',
      name: L('Feishu / Lark Open Platform', '飞书开放平台'),
      description: L('Feishu docs, Bitable, messages, calendars and contacts through the official Open Platform server.', '官方开放平台服务：飞书文档、多维表格、消息、日历与通讯录。'),
      category: 'work',
      icon: '飞',
      color: '#3370ff',
      transport: 'stdio',
      serverName: 'feishu',
      command: 'npx',
      args: ['-y', '@larksuiteoapi/lark-mcp', 'mcp', '-l', 'zh'],
      runtime: 'node',
      region: 'cn',
      homepage: 'https://github.com/larksuite/lark-openapi-mcp',
      keyUrl: 'https://open.feishu.cn/app',
      featured: true,
      fields: [
        { key: 'appId', kind: 'text', arg: true, flag: '-a', required: true, label: L('App ID', 'App ID'), placeholder: 'cli_…' },
        { key: 'appSecret', kind: 'secret', arg: true, flag: '-s', required: true, label: L('App secret', 'App Secret') },
      ],
    },
    {
      id: 'supabase',
      name: L('Supabase', 'Supabase'),
      description: L('Your product backend: tables, SQL, migrations, logs, edge functions (read-only by default).', '产品后端：表、SQL、迁移、日志、Edge Functions（默认只读）。'),
      category: 'dev',
      icon: 'SB',
      color: '#3ecf8e',
      transport: 'stdio',
      serverName: 'supabase',
      command: 'npx',
      args: ['-y', '@supabase/mcp-server-supabase@latest', '--read-only'],
      runtime: 'node',
      homepage: 'https://supabase.com/docs/guides/getting-started/mcp',
      keyUrl: 'https://supabase.com/dashboard/account/tokens',
      fields: [key('SUPABASE_ACCESS_TOKEN', L('Personal access token', '个人访问令牌'), null, { placeholder: 'sbp_…' }), { key: 'projectRef', kind: 'text', arg: true, flag: '--project-ref', label: L('Project ref (optional)', '项目 ref（可选）') }],
    },
    {
      id: 'open-agent-artifacts',
      name: L('Open Agent Artifacts · External server', 'Open Agent Artifacts · 外部作品库'),
      description: L(
        'Optional. Use a separate team server for sharing. Local artifacts work without setting up this app on supported hosts.',
        '仅用于连接另行部署的团队服务。在支持的电脑上，本机交互作品无需添加此应用。',
      ),
      category: 'work',
      icon: 'OA',
      color: '#216d65',
      transport: 'streamable-http',
      serverName: 'artifacts',
      homepage: 'https://github.com/kadaliao/open-agent-artifacts',
      keyUrl: 'https://github.com/kadaliao/open-agent-artifacts/blob/main/docs/en/agents.md',
      fields: [
        { key: 'origin', kind: 'text', required: true, label: L('Trusted server origin', '可信服务器地址'), placeholder: 'https://artifacts.example.com',
          help: L('Enter the origin without /mcp. Only trust a server you control. Allow the DSH origin in OAA_ALLOWED_ORIGINS.', '填写站点根地址，不含 /mcp。仅连接可信服务，并在 OAA_ALLOWED_ORIGINS 中允许当前 DSH 来源。') },
        { key: 'token', kind: 'secret', required: true, label: L('Agent token', 'Agent 令牌'), placeholder: 'oad_…', header: 'Authorization', prefix: 'Bearer ',
          help: L('Use a dedicated write token for publishing. Changing servers requires entering a token again.', '发布作品使用专用 write 令牌。更换服务器时需要重新填写令牌。') },
      ],
    },
    {
      id: 'mcp-stdio',
      name: L('Custom local server', '自定义本地服务'),
      description: L('Any MCP server started as a local program.', '任意以本地程序启动的 MCP 服务。'),
      category: 'custom',
      icon: '{ }',
      color: '#475569',
      transport: 'stdio',
      serverName: 'tools',
      command: 'npx',
      args: ['-y', 'your-mcp-server'],
      homepage: 'https://modelcontextprotocol.io',
      custom: true,
    },
    {
      id: 'mcp-http',
      name: L('Custom remote server', '自定义远程服务'),
      description: L('Any MCP server reached over Streamable HTTP.', '任意通过 Streamable HTTP 访问的 MCP 服务。'),
      category: 'custom',
      icon: 'URL',
      color: '#475569',
      transport: 'streamable-http',
      serverName: 'remote',
      url: 'https://example.com/mcp',
      homepage: 'https://modelcontextprotocol.io',
      custom: true,
    },
  ];
}

/**
 * The mcp-client row of one app: the template's command, with the app's field
 * values placed as environment variables, headers, query params or arguments.
 * Custom apps (and old rows) use their own `config` as written. A chat
 * channel app is not an MCP server: null.
 * @param {object} app - `{template, serverName, values?, config?}`
 * @param {AppEntry[]} entries
 * @param {{bot?: string}} [ctx]
 */
export function mcpConfigFor(app, entries, ctx = {}) {
  const t = entries.find((e) => e.id === app.template);
  // A chat channel (Telegram, Discord, Feishu, Slack) is no MCP server: lib/channels.mjs runs it.
  if (t?.kind === 'channel') return null;
  const values = app.values && typeof app.values === 'object' ? app.values : {};
  const reconnect = { maxAttempts: 3 };
  const fill = (v) => String(v ?? '').replaceAll('{bot}', ctx.bot ?? 'bot');
  const valueOf = (f) => {
    const raw = values[f.key];
    return raw === undefined || raw === null || String(raw).trim() === '' ? (f.default ? fill(f.default) : '') : String(raw).trim();
  };
  if (!t || t.custom) {
    const c = app.config ?? {};
    if (app.template === 'mcp-http' || (t && t.transport === 'streamable-http')) return { serverName: app.serverName, transport: 'streamable-http', url: c.url, headers: c.headers ?? {}, reconnect };
    return { serverName: app.serverName, transport: 'stdio', command: c.command, args: c.args ?? [], env: c.env ?? {}, reconnect };
  }
  const missing = (t.fields ?? []).filter((f) => f.required && valueOf(f) === '').map((f) => f.label.en);
  if (missing.length > 0) {
    const error = new Error(`${t.name.en} needs: ${missing.join(', ')}`);
    error.code = 'APP_INCOMPLETE';
    throw error;
  }
  if (t.transport === 'streamable-http') {
    const url = t.id === 'open-agent-artifacts' ? new URL('/mcp', artifactOrigin(values.origin)) : new URL(t.url);
    const headers = {};
    for (const f of t.fields ?? []) {
      const v = valueOf(f);
      if (v === '') continue;
      if (f.header) headers[f.header] = `${f.prefix ?? ''}${v}`;
      if (f.query) url.searchParams.set(f.query, v);
    }
    return { serverName: app.serverName, transport: 'streamable-http', url: url.toString(), headers, reconnect };
  }
  const env = {};
  const args = [...(t.args ?? [])];
  for (const f of t.fields ?? []) {
    const v = valueOf(f);
    if (v === '') continue;
    if (f.env) env[f.env] = v;
    if (f.arg) {
      const parts = f.multi ? v.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : [v];
      for (const p of parts) {
        if (f.flag) args.push(f.flag, p);
        else args.push(p);
      }
    }
  }
  return {
    serverName: app.serverName,
    transport: 'stdio',
    command: app.template === 'open-computer-use' && app.config?.command ? app.config.command : t.command,
    args,
    env,
    reconnect,
    ...(app.template === 'open-computer-use' ? { toolCallTimeoutMs: 180_000 } : {}),
  };
}

/** The catalog as the page sees it: no host-only functions, labels in both languages. */
export function publicCatalog(entries) {
  return entries.map((e) => ({ ...e, fields: (e.fields ?? []).map((f) => ({ ...f })) }));
}
