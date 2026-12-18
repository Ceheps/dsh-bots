# Changelog

[简体中文](CHANGELOG.md) | English

What changed in each version of Bots, newest first, and what to do after upgrading. Bots tells you when a new
version is out ([Updates](docs/guide.en.md#updates)).

## 0.27.3 — 2026-12-18

- **A new bot starts with Manage Harness plugins off.** Bots hired from a team template always had it off, but a
  bot made with **New bot**, or by another bot, had it on. Now they match: the ability is marked **Use with care**
  and a bot rarely needs it; turn it on under **Abilities** on its profile. Bots you already have keep what they
  have; turn it off on a bot's profile if you like.

## 0.27.2 — 2026-12-18

- **On Harness 0.3.0-rc.4, a bot's abilities and the dispatcher's limits apply again.** That Harness lists its
  tools in a new way that Bots could not read: **Abilities** on a bot's profile said no tools were listed, an
  ability turned off stayed on, and the dispatcher could write files and run commands itself. Bots now reads
  both ways, so the list, the abilities you turn off and the dispatcher's limits are back. **If you run Harness
  0.3.0-rc.4, update to this version.**
- **A card goes to Waiting for you when a bot asks you with a question card or waits for you to allow a tool.**
  Only a question written in a report moved it there; a question card or an approval left it in progress, and
  the sidebar's **Requests** count missed it. The card shows what is asked; for an approval, its page says it waits for your approval.
- **Add to To do keeps who you chose.** A card filed for a teammate with **Add to To do** lost that choice and
  went to the dispatcher when it started. **Start** on its page, or a drag to **In progress**, now hands it to
  the bot you chose; its page lets you change that before it starts.

## 0.27.1 — 2026-12-18

- **Works on Harness 0.3.0.** Bots declared that it works with Harness below 0.3.0 (release candidates
  included), so once 0.3.0 itself is out Harness would refuse to load it and would not offer a newer version.
  It now declares Harness below 0.4.0. **Update to this version before Harness updates to 0.3.0.** If Harness
  gets there first, update Bots from **Plugins**.
- **An open window hears of a new version.** When the window comes back to the front and the last check is
  an hour old, Bots checks again, so a window left open for days still shows **Update** in the sidebar. Still
  no timers. See [Updates](docs/guide.en.md#updates).

## 0.27.0 — 2026-12-18

- **Review outputs beside chat.** Search recent deliveries, right-click to copy a path or reference a file, zoom images, and select text to request changes. Review the draft before sending.
- **Local interactive artifacts.** Choose Outputs → Create interactive artifact to ask for a calculator, chart or interactive page. Open the card to use it and click the clock to browse versions. No server address or token is needed on supported local hosts. You can also connect a separate Open Agent Artifacts server.
- **Downloadable files remain the default.** Ask explicitly for an interactive artifact. Turn the local plugin off under Apps → Added → Open Artifacts without deleting saved work.
- Outputs and New topic now sit at the top right of chat. Outputs toggles the pane and stays highlighted only while it is open.

## 0.26.1 — 2026-12-16

- **The Chinese panel calls the dispatcher 调度员 everywhere.** Some places said 调度者 and others 调度员; now it is
  调度员 throughout, as in the guide.
- **The dispatcher Atlas that Bots creates speaks the panel's language.** Its bio mixed Chinese and English in one line
  and began in English even on a Chinese panel. Now, as long as you haven't edited its bio or persona, opening the panel
  switches them to the panel's current language; one you have edited stays as it is.

## 0.26.0 — 2026-12-16

- **Computer Use of DeepSeek Harness is featured first in the app library, beside Axline.** Harness now comes with its
  own Computer Use, switched off. Its card checks the steps one by one and says which is missing: turned on in Harness
  (one click on the card), the two permissions macOS has to give `DSH Computer Use.app` (Accessibility and Screen
  Recording: **Request permission** opens System Settings with Harness's guide on the Mac that runs Harness), and PTC
  mode, the only mode that has it (the card points at **Set to PTC** in Harness). It is a Harness plugin, so no bot
  connects it; a bot has it from its next new topic or task. See [Computer Use and Axline](docs/guide.en.md#computer-use-and-axline).
- **Open Computer Use is now Axline.** Its card is right after Computer Use: use either, or both. **Install now**
  downloads the build for this Mac from [kadaliao/axline](https://github.com/kadaliao/axline), checks it against the
  release's checksums and installs it to `~/.local/share/axline`; a Homebrew install is found too. Intel Macs get their
  own build. An app added as Open Computer Use keeps running with its saved keys and now reads as Axline. The
  `ocu/install` route is now `axline/install`, and the catalog's `ocu` is `axline`.
- **The chat's column is as wide as you drag its edges.** Either side of the centred column has an edge to drag, from
  640 px to the whole chat; a double click goes back to 880. The width is kept in this browser.
- **A card's page has its history and a box to add to it.** The person's words, the tasks handed out and their reports,
  in time order; a message from there goes to the card's live task, else to the dispatcher, and is kept in the
  dispatcher's chat too. Task rows open their own conversation; a task's page lists its newest report first.
- **The dispatcher can tell a stopped teammate from a busy one.** `bot_list` counts each bot's open tasks by what they
  do now ("2 open tasks: 1 running, 1 idle for 12 min") and `bot_recall` gives each its run state. Before it says how
  work is going it looks, and asks a task that stopped without a report for one, once.
- **Done is ordered by when each card finished.** Renaming or moving a finished card no longer moves it to the top.
- **On the phone, a result's row on a card's page no longer runs past its edge** when its time grows ("10 d ago").
- The README is one page now; its full text is the [guide](docs/guide.en.md).

## 0.25.5 — 2026-12-11

- **On Feishu, the bot sees the screenshot you answer.** When you answered a colleague's message with a screenshot in it
  to ask "what is this?", the bot read only its words, the screenshot was just `[image]`, and it had to ask you to send the
  picture again. Now the channel reads the pictures of the messages yours points at as well: the one you answer, the start
  of the reply chain, the topic's earlier messages and forwarded chat history, after your own, ten in all. Each comes
  named for the message it was in and who sent it. As before, they are read only once the message is known to be a paired
  person's for the bot. It takes the same `im:message:readonly` permission, nothing new to switch on.
- **The bot opens the files you send on Feishu.** A file you sent the bot (a spreadsheet, a PDF, a Word document) did
  not reach it at all, and a file in the message you answered was only `[file: name]`. Now such files are read from
  Feishu, saved in the shared workspace under `chat-files/<date>/` (readable by your account only, never over another
  file) and handed to the bot as file references, as a file of this computer you reference in the panel is: the bot opens
  it with its own tools, work it hands out carries the reference, and the message shows it in the panel and on the phone.
  Those of the message you answer, the topic and forwarded chat history come too. At most ten per message, each up to
  50 MB, with the same permission. Links still reach the bot as they are; a Feishu doc or sheet needs a sign-in, which the
  bot cannot do yet. Restart Harness after updating.

## 0.25.4 — 2026-12-11

- **Feishu gets the pictures and files a bot hands over.** A reply to a chat app used to carry only its words, so a
  bot could only paste links to the pictures it made; asked to "send me the image files", it tried to drive the Feishu
  app on the computer, and stopped when the screen was locked. Now the files a bot hands over with `present` go to
  Feishu with its reply: a PNG, JPEG, WebP or GIF of up to 10 MB as a picture, any other file as an attachment, up to
  30 MB. A task's report shown in the chat you asked in brings its files too. The Feishu app needs the permission
  `im:resource` (an "Agent" app has it); without it, or for a file too big or gone, a note follows in the chat. Other
  chat apps still get only the words.
- **Tasks of the same chat read each other.** A bot working on a task could read only that task, its parent and its
  sub-tasks: ask it to look up a list, then to draw that list, and the second task could not read the first one's full
  result ("reading the sibling task was refused") and had to ask the dispatcher to pass it on. Now tasks of the same chat
  (the same Feishu DM, topic or panel conversation) read each other with `bot_recall`. In a Feishu group each new message
  is a topic of its own: a task of another message of the same group can be read when the person who asked is still
  paired, and only their own words, not the colleagues' chat around them. Other chats and other people's tasks stay out of
  reach. Reading is still on demand: a bot reads a task it names, nothing of the chat's tasks is put in front of it.
  Restart Harness after updating.

## 0.25.3 — 2026-12-11

- **Files you referenced in a message open on the phone.** A file of your computer that a message of yours references
  shows on the phone as a chip under the message, which could not be opened. Bots now serves it (`referenced`), and
  DSH Bots app 1.0.2 previews it with a tap, as it does a file a bot handed you. Only a file a message or a task
  references can be downloaded; any other path is refused. Since a message may reference any file of this computer,
  a phone that reaches Bots can read whatever your account can read (as it could by asking a bot). With an older Bots
  the app asks for an update. Restart Harness after updating.

## 0.25.2 — 2026-12-10

- **Claude Code appears once in Model sources.** A card under "Logins on this computer" said its
  login is not lent to Harness, while another under "Agents on this computer" offered **Use it**, which read as a
  contradiction. The first card is gone.

## 0.25.1 — 2026-12-10

- **Fix: Claude Code installed with npm under a Node version manager (fnm, nvm and the like) showed as "Not
  installed" in Model sources.** The PATH Harness was started with names a folder fnm made for that one shell, which
  is cleaned away later, so Bots could not find `claude`. It now also looks in the folders of fnm, nvm, pnpm, mise
  and asdf themselves, and starts the CLI with its own folder on PATH, so a CLI installed as a script finds the
  `node` beside it. Restart Harness after updating.

## 0.25.0 — 2026-12-10

- **Claude Code and the Antigravity CLI can run a bot themselves.** **Model sources** in a bot's profile has a new
  section, **Agents on this computer**: with Claude Code (`claude`) or the Antigravity CLI (`agy`) installed, click
  **Use it** and it appears in the bot's model list. This does not bring a model into Harness; the program itself
  runs the bot. Bots starts the program you installed and signed in to (Claude Code's headless mode, Antigravity's
  ACP interface) and never reads or copies its login. The program works as its own agent with its own tools for
  files, commands and the web, under its own permission rules (auto mode), **not Harness's sandbox and approvals**.
  Bots only appends the bot's instructions to the program's system prompt and offers the Harness tools the program
  lacks (messaging other bots, tasks, memory, handing over files, asking you, connected apps) as a local MCP server;
  those tools are still run, logged and approved by Harness. Images you send go to the program with the message.
  The conversation continues in the program's own saved session. Usage counts against your plan or API key in that
  program. Both programs' terms allow this use today, but terms change: check them before you rely on it. See
  [Each bot on its own model](docs/guide.en.md#each-bot-on-its-own-model). This version was verified with the real
  `claude` and `agy` in a simulated Harness loop only; please [open an issue](https://github.com/kadaliao/dsh-bots/issues)
  if something is off.
- **Squad memory** ([#31](https://github.com/kadaliao/dsh-bots/pull/31)). Shared notes applied to every bot, so each
  squad's conventions had to live in one place. Now pick a squad in **Team memory → Squad memory** to view, add, edit,
  pin and delete notes that only its members read. A member who changes squads reads the new squad's notes; members
  without a squad and the dispatcher read none. Existing team-wide notes are unchanged and are not migrated.
- **`bot_create` takes a model and ability groups** ([#35](https://github.com/kadaliao/dsh-bots/pull/35)). When creating
  bots in bulk, pass `model` as `provider::model` and list the built-in ability groups to turn on in `capabilities`.
  Both can be left out; `"capabilities": []` turns all of them off. An invalid value creates no bot.
- **The navigation, threads and file preview can be resized** ([#34](https://github.com/kadaliao/dsh-bots/pull/34)). On a
  wide window, drag each divider, or focus it with Tab and use the left and right arrow keys, or Home / End for the
  narrowest and widest. This browser remembers the three widths separately.
- **Fix: typing with an input method got slower as the history grew** ([#30](https://github.com/kadaliao/dsh-bots/pull/30)).
  In chats, threads and task details, every composition update made the whole history be processed again. The draft
  now updates inside the input area only; with 200 messages, handling one keystroke went from 13–16 ms to about 0.5 ms.

## 0.24.2 — 2026-12-09

- **Security fix: link previews no longer fetch a local or private address written another way.** A link whose host
  was an IPv4 address written as IPv6 (`http://[::ffff:7f00:1]/` is 127.0.0.1), a NAT64 address, or a documentation
  or reserved IPv6 address was taken for a public one, so its preview could read a page from this computer, the LAN
  or a cloud metadata service (169.254.169.254 and the like). Now only global unicast IPv6 is public, an address with
  an IPv4 address inside is judged by that address, and Oracle Cloud's metadata address 192.0.0.192 and a few reserved
  IPv4 blocks are refused too.
- **Security fix: link previews connect only to the address they checked.** The host was looked up once to check it
  and again to connect, so a name that answered a public address first and 127.0.0.1 next (DNS rebinding) got past
  the check. Now the connection checks every address it is given, so the address checked is the address used.
- **Security hardening: behind a fake-IP proxy, link previews use HTTPS only.** With the fake-IP mode of Clash/mihomo,
  Surge or OpenClash on a router, every name resolves into 198.18.x.x and the proxy decides where the connection really
  goes, which Bots cannot see; a name whose real address is private is connected to as well. Previews there are now
  fetched over HTTPS only: `http://` links and redirects are upgraded to `https://`, and a plain-HTTP link on another
  port gets no preview. Whatever answers must show a valid certificate for the link's host, which a service on the LAN
  or this computer cannot, so the request is never sent. The cost: sites behind such a proxy that serve plain HTTP only
  get no preview. All of the above apply to 0.24.1 and earlier; upgrading is recommended.

## 0.24.1 — 2026-12-07

- **A file handed over twice is one card.** When a file is handed over more than once (presented again in the same
  turn, or by a sub-task and again by the bot passing it on), it shows as one card, where it first came, with the
  latest description. Messages already saved show it once too.
- **The phone keeps files it downloaded.** The DSH Bots app keeps a handed-over file once downloaded; tapped again, it
  asks the computer whether the file changed and downloads it only if it did, and uses its copy when the computer is
  out of reach. Needs this Bots and the new app.

## 0.24.0 — 2026-12-07

- **Bots on your phone: the DSH Bots app.** For iPhone, [DSH Bots](https://apps.apple.com/app/id6843223617) on the App
  Store; for Android, the APK on the [releases page](https://github.com/kadaliao/dsh-bots/releases). What the panel does,
  the phone does: chat with each bot, send pictures, carry on in threads; answer questions and approve tools; the board,
  cards and tasks; teams, bot profiles, scheduled tasks, memory, usage and apps. The phone reaches this computer over
  SSH, or straight over Tailscale when both are in the same tailnet. **Settings** in the panel has a new **Phone**
  section that explains how to connect, with the pairing QR code and the paired phones. See
  [Bots on your phone](docs/guide.en.md#bots-on-your-phone).
- **Bots opens a port for phones.** `127.0.0.1:7878` by default, which only this computer can reach: a phone gets to it
  forwarded over SSH. With Tailscale direct on, the same port is also open on this computer's Tailscale address, for
  paired phones only. The port can be changed under **Settings → Phone**.
- **Notifications on the phone.** Once you turn them on in the app, your phone hears when a bot asks you something,
  wants a tool approved, a task fails or stalls, or a bot answers you in the panel's chat. Nothing is sent while you
  are at the computer using the panel. Each notification is encrypted on this computer and reaches the phone through
  the push relay `dshbots.cclsp.top` and Apple or Google; only your phone can read it. **Settings → Phone** lists the
  phones that get notifications, where you can send a test or remove one.
- **Delivered files preview beside the conversation** ([#27](https://github.com/kadaliao/dsh-bots/pull/27)). Click a
  file card to preview it to the right of the conversation (below it on a narrow screen) while you keep writing.
  **Workspace** in the sidebar browses the folder of the session that made the file; for a project task, that is the
  project's folder. Static HTML, Markdown, text, common code and images show directly; pages run no scripts and load
  nothing from outside. Other formats can be viewed in the source session, opened in the default app or downloaded.
- **The memory tools are now `bots_memory_save`, `bots_memory_forget` and `bots_memory_search`**
  ([#26](https://github.com/kadaliao/dsh-bots/pull/26)). The old `memory_*` names clashed with other memory plugins.
  Existing notes need nothing; if your own prompts or automations call `memory_save`, `memory_forget` or
  `memory_search` by name, add the `bots_` prefix after upgrading.

## 0.23.0 — 2026-12-03

- **Apps belong to the whole team: add one and fill in its key once, then connect it to the bots that use it.** The
  sidebar has an **Apps** view listing the team's apps, the bots each is connected to and what each still needs, above
  the app gallery. A bot's **Apps** tab is now **Connections**: the apps it can use (up to 20), where you connect,
  disconnect or add a new one. When several bots share an app, changing its key once changes it for all of them; you can
  also add more than one of a kind, each with its own key (two GitHub accounts, say), and name them apart under Advanced.
  See [Built on what Harness already does](docs/guide.en.md#built-on-what-harness-already-does).
- **Upgrading moves your apps for you.** At the first start each bot's apps move to **Apps**: ones with the same settings
  become one app connected to every bot that had it on; different settings stay apps of their own, named after their bot
  when two would read the same ("GitHub · Forge"); one that was off is added and connected to no one. A chat app (Feishu /
  Lark, Telegram, Slack, Discord, GitHub Issues) is connected to one bot: a token that was on for several bots stays with
  the first, and its pairings carry on. The roster from before is kept as `bots.json.bak-0.22`. Going back to 0.22, each
  bot has the apps it had before the upgrade; apps added or changed in 0.23 do not come along.
- **Hiring a team connects the apps the team already has.** A team template marks the apps you have added with a tick;
  after hiring, each app that still needs a key is listed once, and **Fill in** opens its settings.
- **A chat app's state reads Online / Going online / Offline.** "Connect" now only means a bot using an app; the button
  after an error is **Go online again**.
- **No app key is shown in the panel any more.** Only chat tokens were hidden before; now MCP app keys and a custom
  server's environment variables and headers show as dots too, and saving keeps the stored values.

## 0.22.1 — 2026-12-03

- **The sidebar says when a new version is out.** Bots' row in the left sidebar shows **Update** at its right end
  (a dot on its icon while the sidebar is folded), so you see it without opening the panel; it also says when an
  update is running or has failed. For this Bots checks once when Harness starts or the window reloads; nothing
  checks in the background. See [Updates](docs/guide.en.md#updates).

## 0.22.0 — 2026-12-03

- **Files a bot hands you show as cards.** When a bot hands over finished files (the **Hand over files** ability),
  each shows as a card under its answer, where you asked: the main chat, a topic, a thread or a task's report
  ([#22](https://github.com/kadaliao/dsh-bots/issues/22)). Click a card to preview it in Harness's right sidebar; its
  buttons open it in its own app or download it. Nothing is copied, and a file that was moved or deleted says so.
  When one turn answers several topics, the bot says where each file goes; the rest show in the main chat, marked
  **Not sent to a topic**. A reply to Feishu, Telegram or another chat app carries only its words. See
  [The chat](docs/guide.en.md#the-chat-reply-to-a-message-to-open-a-thread).

## 0.21.0 — 2026-11-29

- **Scheduled tasks and batches of tasks can now run with automatic tool approval.** The switch is off by default. Open the profile of the team member doing the work, turn on **Approvals → Approve tools automatically**, and save. This covers that member’s main conversation, threads and assigned tasks, including those already open. Turn it off to be asked again the next time a tool needs approval.
  Messages from chat apps and GitHub issues can also trigger tool calls. Before turning this on, make sure you trust those sources, since a call could change files outside the workspace or read credentials on this computer. See [When a tool waits for your approval](docs/guide.en.md#when-a-tool-waits-for-your-approval).

## 0.20.2 — 2026-11-27

- **Feishu is set up with an Agent-type app.** Create the app in the developer console with the Agent type (智能体):
  the bot, its scopes and the long connection for messages come set up, so you copy the App ID and App Secret in and
  save, with no scopes to add, events to subscribe or versions to publish. An existing custom app still works; its
  steps are folded away in the README. See [Feishu / Lark](docs/guide.en.md#feishu--lark).

## 0.20.1 — 2026-11-27

- **Files can be dropped on the message box.** Images are attached as before; another file is referenced by its
  full path when Harness tells the panel where it is, and otherwise the file picker opens searching its name, so one
  click references it ([#18](https://github.com/kadaliao/dsh-bots/issues/18)). See
  [The chat](docs/guide.en.md#the-chat-reply-to-a-message-to-open-a-thread).
- **The version and the source are at the foot of the rail.** Under the views, Bots shows which version this is and
  a GitHub mark that opens [kadaliao/dsh-bots](https://github.com/kadaliao/dsh-bots).
- **Discover and the Plugins page show the Chinese README by default.**

## 0.20.0 — 2026-11-27

- **A new card takes screenshots and files.** In **New card**, paste, drop or pick screenshots, and pick files of this
  computer: the project's folder first (the dispatcher's without a project), or any other folder. Files are named by
  path, not copied. However the card starts, now, from To do or once the cards it waits for are done, they go out with
  it, to the dispatcher, who passes them on, or straight to the teammate. A card in To do lists them on its page, where
  one can be taken off. If a file is moved or deleted before the card starts, the card stays in To do and says which;
  a card that waits for others says so on the board too, and tries again as soon as you save it. See
  [The board](docs/guide.en.md#the-board-every-request-as-a-card-filed-under-projects).
- **Moving bots between teams asks first.** When a new team takes bots that are in other teams, the panel lists them,
  the team each comes from and whether it leads it, before the team is made; go back and nothing moves. See
  [Hire a whole team in one click](docs/guide.en.md#hire-a-whole-team-in-one-click).

## 0.19.0 — 2026-11-26

- **Find a card on the board.** Below the project chips, filter the cards by when they were filed (**Today**, **This
  week**, **This month**, **Last month**, or **Custom** days, the last one included) and search their numbers, titles
  and descriptions. The filters work together and with the project, and reach every card, however old; with more cards
  than one page holds, **Load more** fetches the next ones.
- **Archive what is finished.** A card that is done or dropped has **Archive** on its page: it leaves the board and
  waits under **Archived**, with its number, tasks and results, where it is searched the same way and **Restore**d.
  Archived cards are never pruned; a follow-up on one, or starting it again, puts it back on the board. See
  [The board](docs/guide.en.md#the-board-every-request-as-a-card-filed-under-projects).

## 0.18.1 — 2026-11-26

- **Images is featured in the app gallery, beside Open Computer Use.** Its card at the top of a bot's **Apps** page
  says whether this Harness has the Images plugin (`@kadaliao/dsh-images`), and **Install now** installs it through
  Harness's plugin manager; a card that says **Turned off** switches it back on. One install serves every bot, and
  **Add** turns drawing back on for a bot that has it off. Then choose the image model in the **Images** panel, under
  **Settings**. See [Images](docs/guide.en.md#images).

## 0.18.0 — 2026-11-26

- **Point a bot at files.** A file button beside the image button, in a bot's chat, a thread and a task, references
  up to ten files of your computer: search the folder the conversation works in, paste a full path (`/…`, `~/…`) to
  look elsewhere, or click **Another folder…**. The bot gets each file's full path and reads it with its own file
  tools, so nothing is uploaded or copied, and work it hands on takes the references along. Messages and tasks keep
  the full paths of the files they reference. See [The chat](docs/guide.en.md#the-chat-reply-to-a-message-to-open-a-thread).

## 0.17.6 — 2026-11-25

- **Bots checks for a new version when you open its panel, not on a timer.** It asks about Bots only, at most once a
  minute, and a new version shows as a bar across the top of the panel: **Update**, **Later** or **Skip this
  version**. Harness closes the panel while it replaces Bots; the panel opens again by itself and says how the update
  went. See [Updates](docs/guide.en.md#updates).
- The bottom-right card from 0.17.3, one for all `@kadaliao/dsh-*` plugins, goes away once every plugin that shows it
  is updated (Archify 0.4.2, Atlas 0.1.6, Images 0.5.8, Prompt EN 0.2.3 or later).

## 0.17.5 — 2026-11-25

- **A short message keeps what you said.** A brief exchange ("I merged it myself, drop it" → "Noted, that one is
  closed") gets no summary from the model, only a line in the bot's journal, and that line held the list of open
  needs sent before your message instead of your words. Once the conversation moved to a new topic, the bot no
  longer knew you had settled it, and the next morning's brief asked again. The line now holds what you said and
  what the bot answered.
- A task started from a chat app or after the open needs is titled by your words, in the usage view and the topic
  history too, not by the chat's header or the open needs.

## 0.17.4 — 2026-11-24

- **A chat no longer hears about other tasks.** When one task finished in its own chat and another failed in a Feishu
  topic, the dispatcher's answer in that topic spoke of both. The note it gets about a finished task now asks it to
  leave that task out of later answers, and a failed, stalled or reported task names the chat it came from, where
  only that task belongs.
- **News of a task from no chat stays in the panel.** A task with no chat of its own (a scheduled run with nowhere to
  report, say) whose report came in the same turn as a chat message sent the whole answer into that chat. It counts
  as the panel now: the chat gets its own answer with `bot_reply`, the rest stays in the panel, and a task opened in
  such a turn has to say which one it is for (`thread`: the chat, or `panel`).
- Plain text left over from a turn with the panel and a chat shows in the panel as the panel's answer once the chat
  has its answer; it used to be hidden.
- **Feishu images reach the bot.** An image message, and the images in a rich-text post, used to be dropped. The bot
  sees them now, like images attached in the panel, and the work it hands out carries them. An image it cannot read
  (no permission, over 20 MB) is left out and logged.
- Keenable Search is in the app catalog.

## 0.17.3 — 2026-11-24

- **Tells you when a new version is out.** A card in the bottom-right corner, one for all installed `@kadaliao/dsh-*`
  plugins; **Update** has Harness install the new version and puts the old one back if that fails. See
  [Updates](docs/guide.en.md#updates).

## 0.17.2 — 2026-11-23

- A message the dispatcher adds to a task it opened earlier shows in the chat as its own words marked **Added**, not
  as the task a second time.
- **Tool approvals in the panel.** When a bot or a task waits for Harness to approve a tool, the panel shows it with
  **Allow once** and **Reject**; the task says it waits for your approval, and the watchdog leaves it alone.
- **Add from Magpie**: the skills of Magpie's library on this machine, linked rather than copied.
- A task with no project works in its bot's own workspace.

## 0.17.1 — 2026-11-21

- After a restart, only tasks that were already working are taken up again.

## 0.17.0 — 2026-11-21

- **Images in the chat.** Attach, paste or drop images in a bot's chat, a thread or a task; the bot sees them, and work
  it hands on takes them along. `bot_send_message` takes `images`. See
  [The chat](docs/guide.en.md#the-chat-reply-to-a-message-to-open-a-thread).
- **Your own teams.** Make a team with your own name, description, colour and lead, or rename a hired one. See
  [Hire a whole team](docs/guide.en.md#hire-a-whole-team-in-one-click).
- **Team memory consolidation works on models that route by conversation** (OpenCode Go answered **Consolidate
  now** with `400 MissingSessionID`). Each consolidation call names a conversation of its own now.
- **With Harness's sidebar collapsed**, the window buttons no longer sit over the Bots title and the **New bot** button.

## 0.16.2 — 2026-11-21

- **Feishu messages come with their chat context.** To use it, add the permission `im:message:readonly` to your Feishu
  app (and `im:message.group_msg` for the earlier messages of a topic, a sensitive scope an admin approves), then
  publish a new version of the app in the developer console. Until then messages arrive as before, and the Harness log
  says once which permission is missing. See [Feishu / Lark](docs/guide.en.md#feishu--lark).
- Chat history forwarded to the bot in a private chat is read now; it used to be dropped without a word.
- Tasks opened from now on keep the chat message they came from (any chat app); tasks opened before stay as they were.

## 0.16.1 — 2026-11-19

- **A turn that fails says so.** When a bot's answer fails after Harness's retries (the model gateway down, say), a
  notice takes its place in the panel and in the chat it was for; the chat used to go quiet.
- **The rail fits many teams.** A team folds to one line, and the views below the list are one-line tiles, two to a
  line.

## 0.16.0 — 2026-11-19

- **Every team has a lead, listed first.** The one-person company gets a fifth bot, **Compass** (operations): it keeps
  the week's plan (`plan.md`), hands each part to the role that fits, and runs the team's inbox sweep, weekly
  numbers and market pulse. A one-person company you hired before is offered Compass once in the panel: **Add**
  hires it with those routines and removes your dispatcher's copies still as hired (an edited one stays, and the
  dispatcher hands its work to Compass); **No thanks** is not asked again. The content studio lists Quill first.
- Quill is **Quill 主编** and Memo **Memo 主笔** in Chinese, where the name is still as hired.
- **Teams for your own bots**: **Team** in **New bot** and on the **Profile**.
- **Memory**: shared notes, project memory, and a last day on dated notes. Nothing to migrate: your notes stay
  shared, and the nightly consolidation is told to move a note about one project into it and to drop notes that only
  record the state of work. Review **Team memory** once and delete what is out of date.
- **Projects**: **Choose folder…** for the folder; the GitHub repository may be on GitHub Enterprise.
- **GitHub Issues** watches a GitHub Enterprise server when its repositories are written as their addresses (one
  server per app).

## 0.15.0 — 2026-11-19

0.12, 0.13 and 0.14 were not published on their own: they came with this version.

- **Team leads.** The dispatcher hands a team's work to the bot that leads it, and the lead answers you once.
- Teams hired since 0.11.1 get their lead at the first start: Builder in the software squad, Quill in the content
  studio, Memo in the research desk (the bot with that handle). Taking it away on the bot's Profile sticks.
- Builder's persona and bio, and the content studio's **Plan this week** task, take their new words where they still
  read as hired; ones you edited stay as they are.

## 0.14.0 — 2026-11-19

- **Hand work out from GitHub issues.** A labelled issue becomes a card, and comments go both ways. Nothing to
  migrate: GitHub Issues is a new app, and projects have a new **GitHub repository** field.
- The board's four columns share the window's width.
- A `done` report that comes while your message to the task waits unread keeps the task open, so that message is
  answered too.
- A card you hand to a bot on the board reads on its task as asked by you.

## 0.13.0 — 2026-11-19

- **Name a card in a message to reach it.** A message that starts with a card's reference (`OPC-12 …`) goes to that
  card's task when it has one; to ask the dispatcher about the card instead, put the reference later in the message.
- **Cards that wait for others**: **Starts after** on the page of a card in To do.

## 0.12.0 — 2026-11-19

- **The board.** **Requests** is a board now: the same requests, in columns (To do, In progress, Waiting for you,
  Done) instead of groups. Nothing to migrate: your requests stay as they were, under no project, without numbers.
- **Projects.** Make them with **Projects** on the board when you want cards numbered and their tasks working in a
  folder; the dispatcher sees them at its next step. Requests from before can be filed under one from their page.
  Tasks under way keep working where they started; a task opened after you give a project a folder works there.
- File a card yourself from the board.

## 0.11.1 — 2026-11-19

- **Every team joins the one dispatcher.** Team templates have no lead any more (0.16 brought leads back), and teams
  you hired are brought along at the first start. Only what still reads exactly as it was hired changes; a persona,
  bio or scheduled task you edited stays as it is:
  - a lead that is your dispatcher (Atlas, Lead, Editor or Desk) keeps its name and becomes the front desk: its persona
    and bio are the dispatcher's, the skills of its lead role go, and an app of that role (Lead's GitHub) is turned
    off, its keys kept;
  - members get their current persona and bio (Forge asks you itself, Builder has Tester and Review check its change,
    Quill keeps the calendar…);
  - the team's routine (morning brief, weekly review, inbox sweep, numbers, market pulse, topic planning) is the
    dispatcher's, at the times it had; one the dispatcher already has by that name is not added twice.
- A lead that is not your dispatcher would only pass its messages on: the panel names it once and offers to remove it
  (its teammates stay, its routine is already the dispatcher's).
- New members and skills (the research desk's Memo, Builder's GitHub, Echo's deep-research) come when you hire the
  team again, which updates the members you have, their personas included.
- Hiring no longer asks whether the team's lead becomes the dispatcher: the team joins the one you have.

## 0.11.0 — 2026-11-18

- **Requests.** Everything you asked for is listed with how far it got. Nothing to do: 0.11 adds `needs.json` for
  them. Tasks from before the upgrade belong to no request; when you follow one up in a chat, your words name a
  request for it.
- **One way for the dispatcher to work.** Hands-on mode is gone, and there is no mode to pick: with a teammate the
  dispatcher routes, on its own it does the work itself. A team that had picked Hands-on switches to routing and sees
  the notice once; turn on the small jobs you want the dispatcher to do itself under its **Abilities**.
- **No empty answers.** With models that follow the prompt to the letter (GPT, say), the occasional `returned a
  completed response with no content` (a bot answered with nothing after a report, and its task failed) is gone.

## 0.10.2 — 2026-11-18

- Memory notes and the nightly digest are written in the language you write to the bots in.
- A consolidation may answer at greater length: a thinking model used to spend it all on reasoning and come back empty.
- The package lives in its own repository, [kadaliao/dsh-bots](https://github.com/kadaliao/dsh-bots).

## 0.10.1 — 2026-11-18

- The dispatcher puts no question cards to you, so it keeps answering: "ask me first" goes to the teammate with the
  work, and what the dispatcher must know itself it asks in a line of its reply.
- A teammate's message to the dispatcher goes into its conversation instead of opening a task for it.
- A note about a task that comes while the dispatcher is working waits for its turn to end, so it is not answered to
  you.

## 0.10.0 — 2026-11-17

- **Threads.** Replies quote what they answer, and each is answered in a thread forked at that message: it sees what
  came before, and nothing said in the main chat since. In a chat app, replying to one of the bot's messages makes a
  thread for messages sent since this version.
- The dispatcher no longer hands work to itself: work that needs a tool it does not have goes to a teammate.
- **Quit and reopen Harness** once after the upgrade. A page reload alone gives you the new page while Harness still
  runs the old Bots, and replies don't land in threads; a banner at the top of the panel says so until you reopen it.
- Nothing else to do: bots, tasks, memory, schedules, chat apps and pairings stay as they are; 0.10 adds
  `discussions.json` for threads.
- The messages of 0.9's topics show in the chat in the order they were said, with a link to each topic's thread under
  its first message; in one with a live task, what you write there still goes to the task.
- Messages from before the upgrade can be replied to: Bots finds the message's place in the conversation's log by its
  time and forks there. When it cannot (a very long conversation, or one that is gone), it forks at the
  conversation's latest turn and tells the bot that the chat may have gone on past that message.
- Threads use Harness's session fork; on a Harness without it, a reply says to update Harness first.

## 0.9.0 — 2026-11-17

- **The panel chat in topics**: every message is a topic, or joins one, and shows at once.
- **A task answers you itself**, in the topic or chat its request came from.
- Nothing to do: bots, tasks, memory, schedules, chat apps and pairings stay as they are. The timeline in
  `messages.jsonl` gains fields for topics; older messages stay in the main timeline.
- A task opened before the upgrade that came from a chat or the panel now answers the person itself when it
  reports, like new ones.
- The dispatcher in **Router** mode loses web search in its own conversation (it hands searches to a task); **Turn back
  on** under its **Abilities** gives it back.

## 0.8.0 — 2026-11-17

- **Tasks**: each piece of work handed out runs in a conversation of its own, and the dispatcher routes the work
  instead of doing it. Chat threads route to their tasks; `bot_reply`, `bot_recall` and `bot_ticket`; a watchdog for
  stuck tasks; tasks pick up after a restart. A bot's question shows as a card in the panel. Bots draw their own
  avatars.
- Bots, memory, scheduled tasks, topics, chat apps and pairings stay as they are. 0.8 adds `tickets.json` for tasks.
- A team that already had bots switches to **Router**: the dispatcher stops doing work itself and loses the
  tools listed under [The dispatcher as a router](docs/guide.en.md#the-dispatcher-as-a-router) in its own conversation, and
  work handed from one bot to another becomes a task. The Bots panel says so once, with **Open its profile** and
  **Got it**; the notice waits until the team has a bot besides the dispatcher. (From 0.8 to 0.10 the dispatcher's
  **Profile** could switch **How it works** back to **Hands-on**; 0.11 has no such choice.)
- Replies to chat apps follow the request they answer ([Chats and threads](docs/guide.en.md#chats-and-threads)); in 0.7 they
  went to the chat of the latest request.
- Thread history starts here: messages from before the upgrade belong to no thread, so reading a chat thread with
  `bot_recall` shows only what was said there since.
- In **Usage**, what 0.7 called tasks are runs now (**Runs**, **Recent runs**), with the same numbers. **By task**
  starts with the first task after the upgrade.

## 0.7.1 — 2026-11-17

- Dollar amounts stay amounts in bot replies (`$9 … $90` no longer reads as a formula).

## 0.7.0 — 2026-11-16

- Each bot on its own model, a usage view, topics that keep conversations from growing forever, and memory.

## 0.6.1 — 2026-11-16

- Up to 50 skills on at once, up to 200 kept.

## 0.6.0 — 2026-11-16

0.5.0 was not published on its own: it came with this version.

- Message the team from Feishu / Lark and Slack too.

## 0.5.0 — 2026-11-16

- Add skills from a local folder; no duplicate skills; the list of Harness skills scrolls.

## 0.4.0 — 2026-11-16

- Message the team from Telegram or Discord; apps show their logos.

## 0.3.0 – 0.3.3 — 2026-11-15

- The first release: Grok-style bot teams that message each other. Later patches kept the descriptions of a hired
  team's Harness skills and gave the robot in the icon a smile.
