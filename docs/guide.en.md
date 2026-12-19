# Bots guide

[简体中文](guide.md) | English · [Project home](../README.en.md) · [Changelog](https://github.com/kadaliao/dsh-bots/blob/main/CHANGELOG.en.md)

This is the full guide to Bots. For the overview, see the [project home](../README.en.md).

- Teams: [Hire a whole team in one click](#hire-a-whole-team-in-one-click) · [An example](#an-example-one-person-company)
- Day to day: [The chat and threads](#the-chat-reply-to-a-message-to-open-a-thread) · [The board](#the-board-every-request-as-a-card-filed-under-projects) · [Tasks](#tasks-delegated-work-in-conversations-of-their-own) · [Topics](#topics-conversations-that-dont-grow-forever) · [Memory](#memory) · [Usage](#usage)
- Setting up bots: [Abilities, skills, apps, scheduled tasks](#built-on-what-harness-already-does) · [Each bot on its own model](#each-bot-on-its-own-model) · [Computer Use and Axline](#computer-use-and-axline) · [Images](#images)
- Elsewhere: [The phone app](#bots-on-your-phone) · [Feishu, Telegram, Slack, Discord](#message-your-team-from-feishu-telegram-slack-or-discord) · [GitHub issues](#hand-work-out-from-github-issues)
- The rest: [How it works](#how-it-works) · [What it stores and sends](#what-it-stores-and-sends) · [Install](#install) · [Updates](#updates) · [Limits](#limits)

Grok-style bots inside DeepSeek Harness: a team of bots that work together. Each bot has its own **avatar,
persona, model, skills, abilities, scheduled tasks and memory**, is connected to the team's shared **apps**, and has its own conversation. Bots **message each
other**, and one of them, the **dispatcher**, splits the work, hands it out, follows up and reports back. Each piece
of work handed out is a **task** that the bot works on in a conversation of its own, so one bot can work on several
at once. The chat with a bot reads like a chat app: the bot on the left, you on the right. To go on about one
message, reply to it: your reply quotes it, and the bot answers in a **thread**, where it sees that message and what
came before it, and nothing said in the chat since.

It is built for two situations:

- **A one-person company (OPC)**: you run a business alone and need a whole staff — engineering, growth,
  customers, finance — plus an operations lead who keeps the week's plan, and a dispatcher who briefs you every
  morning.
- **Work that is naturally split between roles**: code needs a builder, a tester and a reviewer; content
  needs a researcher, a writer and a designer; research needs a skeptic.

![Chat](https://raw.githubusercontent.com/kadaliao/dsh-bots/main/docs/en-chat.png)

## Hire a whole team in one click

Open the Bots panel (sidebar, or `/bots`), pick a team template and click **Hire this team**:

| Team | Members (lead first) | Scheduled tasks |
| --- | --- | --- |
| **One-person company** | Compass (operations lead), Forge (engineer), Echo (growth), Harbor (customers), Ledger (finance) | Compass: weekday 08:30 inbox sweep, Monday numbers and market pulse. Your dispatcher: weekday 09:00 morning brief, Friday 17:30 weekly review |
| **Software squad** | Builder, Tester, Review | — |
| **Content studio** | Quill (editor), Scout (research), Pixel (design) | Your dispatcher: Monday topic planning |
| **Research desk** | Memo (writer), Analyst, Market, Skeptic | — |

There is one dispatcher, the front desk, and it hands out the work of every team you hire. Hire a second team and it
joins the same dispatcher; its bots are listed under their team, so the dispatcher sees who belongs together. With many
teams, click a team's name in the list to fold it to one line (its faces, who is at work, its questions); this browser
remembers it, and the bot you have open stays in sight.

Every team has a **lead**, listed first: the bot that owns the team's result and brings in the others.
Builder leads the software squad (it plans a goal as small changes, checks the plan with you, and has Tester and
Review check each change), Quill the content studio (Scout researches, Pixel draws), Memo the research desk (Analyst
and Market dig, Skeptic checks the draft). The dispatcher hands such a team's work to its lead, never past it, unless
you name a member yourself ("ask @tester to reproduce it"); the lead's teammates report back to the lead, and the lead
answers you once. In the one-person company, whose four roles (product, growth, customers, money) are peers, Compass
leads: its own work is the week's plan (`plan.md`) and the follow-through, it hands each part to the role that fits, and
it runs the team's routines. You can still message any bot directly, a lead or a member. Change who leads
on a bot's **Profile** (**Leads …**), or ask the dispatcher to; a team has one lead at most.

The dispatcher is an ordinary bot: rename it, give it another avatar or persona on its **Profile**, or make another
bot the dispatcher from its own Profile. It leads no team.

A bot you make yourself joins a team you hired with **Team** in **New bot**, or later on its **Profile** (or ask the
dispatcher: `bot_create` and `bot_update` take `team`). In a team with a lead, the dispatcher hands its work to the
lead, which brings the new bot in. A bot moved to another team, or out of one, no longer leads; the dispatcher
belongs to no team.

**Your own teams.** A team doesn't have to be a template. **New bot → New team** makes one with your name, a
description and a colour, the bots in it and its lead (say "Amazon US" with an operator, a sourcer and a supply-chain
bot); it shows in the list under its name, before it has any bots, and the bots read the roster under that name and
description. A bot you pick that is in another team moves to the new one: before the team is made, the panel lists
those bots, the team each comes from and whether it leads it, and you confirm or go back. A hired template team can be renamed, described and recoloured the same way (the pencil on its header in
the list, or **Your teams** on the Teams page); clear a field to get the template's back. Your own teams can be deleted
there: their bots stay, in no team. Leads work the same in your teams as in hired ones.

Hiring:

- creates the bots with bilingual personas, in your UI language;
- gives each member **the skills already installed in your Harness** that fit its role (deep-research,
  last30days, xlsx, high-signal-review, …), skipping and reporting any you don't have;
- imports role skills from [anthropics/skills](https://github.com/anthropics/skills) (webapp-testing,
  frontend-design, brand-guidelines, …) with their scripts;
- connects the apps the role needs (GitHub, Stripe, HubSpot, …): ones the team has already are connected as they are, the others are added to **Apps** and their keys filled in later;
- gives the lead the team's own routines (the one-person company's inbox sweep, numbers and market pulse), and your
  dispatcher the ones that reach across teams (the morning brief, the weekly review, the studio's topic planning; one
  it already has by that name is not added twice), and makes a dispatcher, Atlas, when you have none;
- offers to send the dispatcher a kickoff message, so the team starts working right away.

![Team templates](https://raw.githubusercontent.com/kadaliao/dsh-bots/main/docs/en-teams.png)

## An example (one-person company)

> **You → Atlas**: We release the new version next week. Organise it.
>
> **Atlas → Compass**: The founder releases the new version next week; plan it with the team.
>
> **Compass → Forge**: Fix the three P1 bugs before release, review your own diff, merge by Wednesday.
>
> **Compass → Echo**: Draft the launch post and three social posts in the founder's voice, by Thursday.
>
> **Compass → Ledger**: For a week after release, check new subscriptions and refunds daily; flag anything odd.
>
> **Forge → Compass**: The three bugs are fixed, tests pass, PR merged.
>
> **Compass → You**: This week: bugs cleared; launch draft for your review tomorrow. Decision needed: do we raise the price?

Bots answer in the language you write in, so the same team works in Chinese and English
([中文示例](guide.md#一段示例一人公司)).

Atlas, the dispatcher, hands the one-person company's work to its lead, Compass, which puts the week's plan in
`plan.md` and splits it. Each message from Compass to a teammate opens a task, the three tasks run at the same time,
Forge's message is the report on its task, and Compass answers you once.

## The chat: reply to a message to open a thread

The chat with a bot reads like a chat app such as Feishu: the bot's messages on the left, yours on the right, in the
order they were said. Send as many messages as you like, whenever you like. To go on about one message, reply to it,
the way a chat app quotes a reply: the reply shows at the end of the chat with that message quoted on top, and the
bot answers in that message's **thread**.

On wide screens, drag the edge of the Bots navigation, thread or file preview to resize it. You can also Tab to the
divider and use the left and right arrow keys, or press Home or End for the smallest or largest width. The chat itself
is 880 pixels wide and centred; on a big screen you can widen it: move the pointer into the space beside the chat until
it shows left and right arrows, and drag. Both sides move together, and the messages and the composer follow, from 640
pixels to the whole chat. Double-click to go back to the default width; the keyboard works on it as on the other
dividers. This browser remembers each of these four widths separately. When space is tight, the thread opens over the
chat, the file preview moves below it and the chat narrows for the time being. Widen the window to restore your
widths. The Harness sidebar stays as you left it.

<!-- screenshot: a quoted reply in the chat -->

- In chats, threads and task details, composing with an input method does not redraw the message or report list on each keystroke. Enter can confirm a candidate without sending it; after composition, Enter sends and Shift+Enter starts a new line.
- **What you send shows at once**, marked **Queued** until the bot takes it.
- **Send images.** Click the image button, paste a screenshot, or drop images on the box (PNG, JPEG, WebP or GIF, up
  to ten a message; images alone are a message too). The bot sees them, when its model reads images, and the chat
  shows them; click one to see it large. Work handed on takes them along: a task the dispatcher opens from your
  message carries its images, and so do a lead's sub-tasks. The thread box and a task's message box take images too.
- **Point at any file of your computer.** Click the file button beside the image button and search by file name or
  path (hidden files, `node_modules` and links are not listed); pick up to ten files, which show above the box until
  you send (**×** removes one). The search starts in the folder the conversation works in (on a task's page the
  task's: its project's folder, when it has one), and a bot is not tied to that folder: paste or type a full path
  (`/…` or `~/…`) to look in the folder it names (`~/docs/plan` lists the files of `~/docs` with `plan` in their
  path; the full path of a file gives that file, a hidden one too), or click **Another folder…** to choose a folder in
  Harness's folder dialog and search there. The bot gets each file's full path and reads it with its own file tools
  and permissions, so nothing is uploaded or copied. Work handed on keeps the reference: a teammate working in another
  folder is pointed at the same file, not at a file of the same name in its own folder. A file that was moved or
  deleted before you send is refused, saying so. Files can be dropped on the box too: images are attached as ever,
  and another file is referenced by its full path when Harness tells the panel where it is; otherwise (a browser does
  not tell a page where a dropped file is) the picker opens searching its name, and one click references it.
- **Files a bot hands you show as cards.** When a bot hands finished files over with Harness's `present` (the **Hand
  over files** ability), each shows as a card under its answer, or on its own when it says nothing. Click a card to
  preview beside the current chat (below it on narrow screens) and keep writing. **Workspace files** lets you browse
  the producing session's folder: for a project task, its project folder, even when the dispatcher forwarded the card.
  Static HTML, Markdown, text, common source files and images preview inline. HTML runs no scripts and loads no external
  assets. For PDFs, Office documents and other unsupported or oversized files, you can open the source conversation.
  Older hosts without workspace file reads keep the previous opening behavior. The card's buttons still open the file
  in its default app (when Harness can) or download it. Nothing is copied, so you
  open the file as it is now; one that was moved or deleted says so. Files a task's bot hands over go with its report,
  where you asked, and show on the task's reports too; a report that goes to the dispatcher first brings them along
  in its answer. When one turn involves several topics or chats, the bot says with `bot_reply` where each file goes;
  the rest show in the main chat, marked **Not sent to a topic**. A reply to Feishu / Lark brings the files themselves
  (pictures as images, other files as attachments; see [Feishu / Lark](#feishu--lark)); other chat apps get only the
  words, and the cards show in the Bots panel.
- **Review and revise in Outputs.** Toggle **Outputs** at the top right of the chat or in the header of a thread, task
  or request history. The list shows files in the loaded history, latest delivery first, once per source session
  and path. With more than five files you can search paths and descriptions. Click an image to toggle actual size.
  Right-click a file or use **…** to copy its path, reference it or ask for changes. Select text in a Markdown or
  plain-text preview and choose **Revise selection** to append it to the original draft with a file reference.
  Review and send when ready. A new delivery of the same path in the same session offers to reload the file.
  Use Refresh for edits made on disk. A relative path with an unknown source folder cannot cross sessions.
- **Reply to any message.** Hover over a message and click **Reply**: it is quoted above the box (**×** or Esc drops
  it), and what you send answers it. The bot answers in a conversation of its own, **forked from its conversation at
  that message**: it sees that message and everything before it, and nothing the main chat said after it. So when
  you come back to an older message a few turns later, the bot answers about that message instead of taking it as a
  reply to the last one. When the message you reply to is your own, the answer the bot gave it then is part of what
  the thread sees.
- **Replies show in the chat, quoted.** Your reply quotes the message it answers; the bot's answer quotes your reply,
  unless it is right under it. Click a quote to see the whole thread on its own beside the chat (over it on a
  narrow screen), where you can go on too. A message with a thread has a small **N replies** link under it, with
  **Replying…** while the bot answers there; the chat also shows the bot at work at its end.
- **The main chat hears what was said in threads.** Since you read the replies in the chat, your next message
  there comes to the bot with a short note of what was said in its threads since (who said what, under which
  message), so it doesn't lose the thread of the conversation. A thread doesn't hear what the main chat said after
  its message.
- **Reply** to a message of a thread to go on in that thread (it quotes that message); threads don't nest. A thread
  has no new topic: `/new` works in the main chat only.
- **Replying to a task's message talks to that task.** Reply to a result or a question from the bot doing a task and
  what you write goes straight to that task; the dispatcher only gets a note, which doesn't wake it, and the task's
  later reports show in that thread. A task that is done but whose conversation isn't archived yet takes it and goes on.
- **The dispatcher answers every message within a step or two**, because it doesn't do the work in its own
  conversation: it hands it to the teammate that fits (the closest one when none fits exactly), never to itself, and
  is free again at once. Two requests sent back to back run side by side, and neither is dropped for the other; a message that
  continues something already under way is added to that task. In a thread it still only routes: a task it hands out
  there reports back into the thread, and what you write later in the thread comes to it first, and it decides which
  task it is for.
- **The bot doing the work answers you itself**, where the request came from (the main chat or a thread), with the
  whole result. Only when the dispatcher splits one request between several bots and has to put the results together
  does it ask for their reports back and answer you itself.
- A thread quiet for a day leaves the Harness sidebar; a new reply brings it back, and the thread goes on where it was.

### Local interactive artifacts

**Apps → Added → Open Artifacts** is a global switch, on by default for new and upgraded installations.
Bots are instructed to deliver downloadable files unless you expressly request an interactive artifact or a revision.
You can request both. Turning it off preserves existing artifacts for when you turn it back on. File previews,
downloads and separately configured external services keep working.

On Desktop or local Web, choose **Outputs → Create interactive artifact** at the top right of the chat, describe what you want and send.
You can also ask a bot directly. Open the card beside chat, use the clock to inspect earlier versions or
choose **Ask for changes** to reference the current artifact in the draft. All bots, including the dispatcher, can use this plugin subject to existing file permissions.

No app setup, server address, account or agent token is required. Bots starts its local Open Agent Artifacts engine
on demand. Each artifact is self-contained HTML (up to 512 KiB, inline CSS and JS). The team shares the library
under `$DSH_HOME/bots/artifacts`. Bots with the corresponding permissions can work on an artifact by id.
Deleting a chat does not remove the artifact. Never include credentials. Storage and viewing are local;
generation and revisions still send the prompt and any content the bot reads to the configured model.

Use the local DSH Web listener on the same computer. OAA 0.7.0 ships native modules for macOS and Linux on
arm64 and x64. Hosts without the module or with a restrictive native code policy can still use static HTML.
Local previews are unavailable on mobile and in remote browsers.

### Optional external Open Agent Artifacts server

Local files keep their existing preview behavior, including scriptless HTML. For interactive pages and versions you
can optionally connect [Open Agent Artifacts](https://github.com/kadaliao/open-agent-artifacts) (OAA).
Adding the app does not upload existing files.

1. Set `OAA_PUBLIC_URL` to the server origin, e.g. `https://studio.example.org`. Add the exact origin of the DSH Web
   client (scheme, host and port) to `OAA_ALLOWED_ORIGINS`. Use separate trusted origins, preferably two HTTPS
   subdomains of the same site.
2. Create a dedicated OAA agent with access to the relevant pages and write permission to publish. Add **Open Agent
   Artifacts** under **Apps**, enter the server origin without `/mcp` and the agent token, and connect the bot.
   Use separate agents and connections if each author should have an identity of its own.
3. Ask the bot to publish an interactive page to OAA and reply with a titled link in the form
   `https://studio.example.org/p/<id>`. Publishing sends the page to that server. Creating a public share is separate.
4. Click the card in a reply or in **Outputs**. The clock switches versions; **Live** returns to the latest page.
   Switching versions reloads the embedded page and can discard unsaved input. **Reference page** and **Ask for
   changes** stage a link in the current draft, including the selected version. Read the latest version before editing.

The frame and version list use your browser's OAA login, never the agent token. If necessary, open the page externally
and sign in. Check the allowed origins and third-party cookie policy if it only works outside Bots. No automatic SSO.
Version switching applies to artifacts; documents and databases use their own native views.

## The board: every request as a card, filed under projects

A **task** is a bot's view: one piece of work it took on. A **request** is yours: one thing you want. A request often
takes several tasks (the dispatcher splits research between teammates, then hands the results to one who writes them
up), and several messages (you ask, then add "include the UK in the Europe one", then ask how it is going). The
**Requests** board shows each request as a card.

![The board](https://raw.githubusercontent.com/kadaliao/dsh-bots/main/docs/en-board.png)

- **The dispatcher restates it.** When it hands out the work, it names the request in one line, in your language,
  saying what you get rather than who does it ("Q3 competitor pricing table (North America + Europe)", not "@scout
  researches North American pricing"). Tasks for the same request count toward it, and what you add later joins it.
  When the dispatcher did not restate one, the title is your own words, and the page says so.
- **Its column comes from its tasks**: **To do** (filed for later, nobody took it yet), **In progress** (with how many
  tasks are done and the latest word), **Waiting for you** (a task asks you something, waits for you to allow a tool, or cannot go on, or the work did not get done)
  and **Done**. Dropped cards fold away below. A follow-up reopens the task, and the card is in progress again. The
  first three columns show the latest change on top; Done, the dropped cards (and **Archived**) show the card finished
  last on top, and its tasks archived or a new title after that do not move it. You
  don't move cards between columns by hand, except for two moves: drag a card from **To do** to **In progress** to
  start it, or onto **Done** to mark it done (its tasks still under way are closed, after you confirm).
- **File a card yourself**: **New card** takes a title, a description, a project and who takes it. Given to the
  dispatcher (the default), the card arrives in its chat as your message, marked as the card, and the tasks it opens
  for it count toward the card. Given to one teammate, it goes straight to that bot as a task, opened on the
  dispatcher's behalf: the card shows in the dispatcher's chat with the bot's answers under it, a reply to it goes to
  the task, and the dispatcher is told without being woken. **Add to To do** keeps it for later; **Start** on the
  card's page (or a drag) hands it out then, to the bot you chose. Paste or drop screenshots into the card, or pick files of this computer
  (the project's folder first, the dispatcher's without one; files are named by path, not copied): they go out with it
  whenever it starts, to the dispatcher, who passes them on, or straight to the teammate. If a file is moved or
  deleted before a card in To do starts, the card stays there and says which; take it off on the card's page.
- **Projects** group cards and number them: a card filed under project `OPC` is `OPC-1`, `OPC-2`… (numbers are not
  reused). A project has a **folder** and a **brief**. Its tasks work in the folder, which Harness adds as a workspace
  (the same one when the folder is a workspace already); every task of the project reads the brief, and the project's
  own memory ([Memory](#memory)). Without a folder its tasks work in the Bots workspace. **Choose folder…** opens the
  folder dialog of Harness (the desktop app's); you can also type the path. A project's **GitHub repository** is
  `owner/repo`, or the repository's address, on github.com or a GitHub Enterprise server. The dispatcher reads the list of projects and files a new request under one
  when it clearly fits (`project` on `bot_send_message`); a sub-task works on its parent's project. Manage projects
  with **Projects** on the board; filter the board by project with the chips on top. Removing a project keeps its
  cards under no project. Its active tasks continue in their current folders. Queued tasks start in the same folder as
  other tasks without a project. Moving a card to another project affects tasks opened after the move.
- **Name a card in a message**: `OPC-12 add the UK too`, in the panel or a chat app. A message to the dispatcher
  that starts with a card's reference goes straight to that card's task when it has one (as a reply to the task's
  message does), and its answers come back where you wrote; the dispatcher gets a note without being woken. If the
  task reports done before it reads your message, it stays open and answers that too; only then is the card done. A card
  named anywhere else in a message (or one with several tasks) goes to the dispatcher, which reads what each named
  card is, how far it got and its open tasks, and can start one in To do you name.
- **A card can wait for others**: on its page (**Starts after**), in **New card**, or by asking the dispatcher ("do
  OPC-12 after OPC-11"). It stays in To do and starts by itself once they are all done, with whoever you chose (the
  dispatcher, or one teammate), and reads what they delivered. If one of them is dropped or not done, it does not
  start by itself, and the board says so.
- Open a card for its description, your own words (to check the restatement), the question waiting for you
  (**Answer** opens its task), what was delivered and the tasks behind it (the button beside each opens its own
  conversation); **Rename** it, edit its description, move it
  to another project (it gets a number there), **Start** it, **Mark done**, or **Drop it** (its unfinished tasks
  stop). A task's page links back to its card, and so does the card's message in the chat.
- **History**: **History** on a card's page opens beside it everything about the request, in time order: each thing
  you said (in the panel, in a chat app or on the card's page), which bot took on which task, and every report of
  every task with the files it delivered. Click a task, or **Open task**, to go to it; on a narrow window the history
  covers the page, and Esc or the cross closes it.
- **Add to a card on its page**: the box at the bottom of a card's page works like sending `OPC-12 add…` in the chat.
  While one task works on the card, the message goes straight to that task and the dispatcher gets a note without
  being woken; otherwise the dispatcher takes it, knowing which card it is about, and the tasks it opens for it count
  toward the card. Either way the message is kept in the dispatcher's chat and among your own words on the card. Paste
  screenshots or pick files of this computer. A card in To do has to start first.
- **Find a card**: below the project chips, pick when it was filed (**Today**, **This week** from Monday, **This
  month**, **Last month**, or **Custom** with a first and a last day, the last one included) and type words to search
  the cards' numbers, titles and descriptions. The filters work together, with the project too ("last month's cards of
  `OPC` that mention a quote"), and reach every card, however old. **Clear filters** shows the whole board again; with
  more cards than one page holds, **Load more** fetches the next ones.
- **Archive what is finished**: a card that is done or dropped has **Archive** on its page. It leaves the board and
  stays under **Archived** (the button on top of the board), with its number, tasks and results, where you search it
  the same way, open it, and **Restore** it. Archived cards are kept for good, while of the other finished cards the
  newest 500 are. A follow-up on an archived card, or starting it again, puts it back on the board.
- When you say "forget that one", the dispatcher drops the request; when two turn out to be one, it merges them; when
  it answered a card itself, without a task, it marks it done.
- Only what you ask for is a request: work teammates ask each other for, and work a schedule starts, is not.

## Tasks: delegated work in conversations of their own

When a bot hands work to a teammate, the work becomes a **task**. The teammate works on each task in a conversation
of its own, so one bot can take on several tasks at once without mixing them up, and its own conversation stays free
for you. You don't open tasks yourself: you ask the dispatcher (or any bot), and it opens them.

<!-- screenshot: tasks view -->

- **Reports**: the bot doing a task reports with a status: **done** with the result, **question** when it needs an
  answer, **blocked** when it cannot go on, or **progress**, which is kept on the task without interrupting anyone.
  Done, question and blocked go to you as they are, where the request came from (the main chat, a thread or a chat
  app; after you reply to one of them in the panel, in that thread), and the bot that asked
  gets a note that doesn't wake it. When the bot that asked wants the reports back (to put several results together),
  they reach it at once instead and it passes them on; so do a sub-task's reports, and those of a task that came from
  no chat (a scheduled run). A report from a task that has already ended, or from a sub-task whose task has ended, is
  only kept on the task. Anything else the working bot writes stays in the task's conversation.
- **Sub-tasks**: a bot working on a task can ask a teammate for help; that opens a sub-task, whose report comes back
  to the task that asked for it.
- **How many at once**: 4 tasks are worked on at the same time; more wait in line and start as others finish. A
  person's message to a task that has already started (a follow-up, an answer) may use one place more, so new work
  cannot hold it up; a bot's message to it, the dispatcher's too, waits for a free place, and the task shows as
  **Queued** until then. A task that waits for an answer, is stuck or has failed gives its place back once its
  conversation is idle.
- **Stages**: **Working**, **Queued**, **Needs your answer** (it asked a question), **Stuck** (see the watchdog
  below), **Failed** (an error, or a blocked report nobody has answered yet), **Done** and **Stopped**.
- **Tasks** in the sidebar groups them into **Needs you** (needs your answer, stuck or failed), **In progress**
  (working or queued) and **Recently done** (done or stopped). A task's page shows the bot doing it, who asked, where
  the request came from, what was asked, the reports, related tasks and the task's usage, with **Open conversation**,
  **Retry**, **Mark done**, **Stop** and a box for a message to the task (to answer its question, for instance);
  **Mark done** and **Stop** both end the task and stop its bot's work on it at once. The newest report comes first
  and is the one shown in full; **Show more** opens an older one. The button beside a related task (its parent, its
  sub-tasks) opens that task's conversation. When the task counts toward a card, what you send it from its page is also
  kept in the dispatcher's chat, naming the task, and the dispatcher gets a note without being woken; for a task that
  counts toward no card (work teammates asked each other for), the message is only kept on the task. Each bot's
  **Tasks** tab lists what it is working on.
- **What bots say to each other stays out of your way**: in a bot's chat, hand-offs, reports and messages between
  bots run together as one quiet group under your conversation with it; those about a task that came from a thread
  show in that thread. **Settings → Chat → Messages between bots**
  sets how much of them shows, the same on every device: **One line** (the default: who hands what to whom, its
  stage and time; a click opens the task), **Short** (and the first two lines of the message) or **Full** (the whole
  message, with the task's card). The bot's replies to you read like the main conversation, without a box.
- **Live status**: while a bot works, its chat says what it is doing right now and for how long ("Running
  `npm test` · 42s", "Thinking · 8s", then the step and the time since it started), and so do the bot's line in
  the list, its tasks in **Tasks** and on the task's page, and a hand-off whose task is running ("Searching for
  “indoor venues” · 12s"). It moves on its own: the panel checks every second or two while something runs. Only the
  tool and a short, clipped summary of what it works on show (a command's first line, a file's name, the words
  searched for), with keys and tokens taken out; never what a tool returned.
- **Progress is looked up before it is told**: a task that shows **Working** is not finished, but its conversation may
  have stopped. When you ask how work is going, or the dispatcher is about to say so itself, it first looks whether
  each task is running right now; for one that stopped without a report, it tells you so and asks its bot for a
  report once. It does not keep checking: while nobody asks, [the watchdog](#the-watchdog) keeps an eye on quiet tasks.
- **Removing a bot** stops the tasks it was doing, which are archived, and the tasks it asked for, which stay in
  **Tasks**, stopped, where you can still retry one.
- **Settings → Tasks**: how many tasks are worked on at once (4), the minutes before a quiet task counts as stuck
  (20), and the hours before a finished task's conversation is archived (24).

### The dispatcher as a router

The dispatcher understands the request, hands the work out and keeps track of it. It does not run commands, write or
edit files, search the web, use sub-agents and workflows, draw images, make Office files or put question cards to you
(a card holds every message after it until you answer); it can still read files and use its skills. Work that needs
any of those goes to a teammate, never to itself, while
its own conversation stays free for you. When you say "ask me which tone before you write", it hands the work out with
that request and the teammate asks you in its task; when it must know something itself before it can hand a request
out, it asks in one line of its reply, and your next message is the answer.

To let it do a small job itself (a quick web search, say), turn that ability on in its **Abilities** section, which
marks what dispatching turns off: switch a whole ability back on, or use **Turn back on** for the part of one that is
off (writing and editing under Files). Even then it may not `sleep`, a command must finish within 30 seconds or run in
the background, and with question cards back on it takes no new message until a card is answered.

It never waits for a teammate: it ends its turn and is woken when something needs it, so a new request is not stuck
behind work in progress, and messages that arrive while it is busy are taken together at its next step, and each one
gets its answer. Since it only routes, a light, fast model is enough for it; its **Model** section says so, and Bots
does not change the model for you. Every bot that hands work to a teammate opens a task, not only the dispatcher; but
nobody opens one for the dispatcher: a teammate's message to it goes into its own conversation, and it tells you what
you should know and hands out what is work.

It routes once the team has at least one bot besides the dispatcher; a dispatcher on its own does the work itself.

### Chats and threads

A task remembers the chat it was asked from: a private chat, a Slack or Discord thread, a Feishu topic or reply chain,
a Telegram topic, or the panel.

- **Answers go back where the request came from.** The bot doing a task answers in that task's chat itself, signed
  with its name (`【Forge】`) when the chat app belongs to another bot, so two requests from two chats are answered each
  in its own chat. The dispatcher hears of it with a note that wakes nothing, and leaves that task out of what it says
  in other chats. When one turn of the dispatcher involves more than one chat (the panel and a chat app, say; news of
  a task that came from no chat counts as the panel), it answers each with `bot_reply`, and a task it opens there has
  to say which one it is for (`panel` for the panel). Plain text left over from such a turn stays in the panel, marked
  **Not sent** while a chat still waits for its answer. Once each chat has one it is not shown, unless the panel
  itself was part of the turn: then it is the panel's answer.
- **A follow-up in a thread goes straight to the task.** In a Slack or Discord thread, a Feishu topic or reply chain,
  or a Telegram topic, what you write later in the same thread goes to the tasks started there; the dispatcher only
  gets a note, which does not wake it. Until its conversation is archived, a done task also takes such a message and
  goes on; a stopped task does not. In Slack, Discord and Feishu groups the bot answers under your message, so each
  request there starts a thread of its own.
- **Otherwise a thread gets a conversation of its own, as in the panel.** In a thread with no live task, its first
  message (the one that @mentions the bot in a group, say) goes to the bot's own conversation; once the bot has
  answered there, what you write later in the same thread goes to a conversation forked from the bot's at that
  exchange: it doesn't see what the bot talked about elsewhere since, and nothing said in the thread goes back.
  Replying to one of the bot's own chat messages (a Feishu or Discord reply, a Slack thread) works the same way,
  forked at that message.
  In Telegram only forum topics are threads; a reply in a private chat is not.
- **A follow-up in a private chat goes to the dispatcher.** A private chat (and a group without threads) is one long
  conversation where new requests arrive too, so a message sent there (not a reply) goes to the dispatcher, unless one task asked a
  question there and is still waiting for the answer: then that task takes it. With two or more waiting, it goes to
  the dispatcher, which works out which one it answers.
- A message that starts with `@handle` still goes to that bot's own conversation.
- **A task keeps the message it came from.** The dispatcher hands work out in its own words, so a task opened from a
  chat message also keeps your own words, the chat context read with them (Feishu: the message you reply to, the
  topic or reply chain, chat history you forwarded; see [Feishu / Lark](#feishu--lark)) and the chat's ids. The bot
  doing it reads them under "Where it came from" in its first message, a lead's sub-tasks get them too, and
  `bot_recall` reads them as `ticket/<id>/source`.

### The watchdog

Every 5 minutes Bots checks the tasks in progress by fixed rules; no model judges anything:

- A task whose conversation is idle, with nothing running in the background (commands, sub-agents, sub-tasks), and
  that has had no news for 20 minutes is asked once for a status report. With still no report 20 minutes later, it is
  **Stuck**, and the bot that asked is told.
- After a step fails with a temporary error (HTTP 408, 429 or 5xx, a dropped or refused connection), the task is told
  to continue 15 seconds later, then 30, then 60. A fourth such failure in a row, or any other error, and it has
  **Failed**; the bot that asked is told.
- When every task a bot asked for the reports of has settled (done, failed, stopped or stuck) and that bot has said
  nothing since (an answer marked **Not sent** doesn't count), it gets one reminder to tell whoever asked. Tasks that
  answered the person themselves need no reminder. A task that asked for
  sub-tasks and has ended since gets none.
- After Harness restarts, a task that was in the middle of its work gets a note: check what was already done (files,
  commands, messages sent), don't repeat it, then go on. A task whose conversation is gone starts again from its
  assignment with the same note, and one whose assignment never reached its conversation gets it again. Queued tasks
  start, and messages waiting for a place are handed over, as places free up; no message is handed over twice.

### When a bot asks you a question

A bot can stop and ask you a multiple-choice question (Harness's `ask_user_question`). The question shows as a card
above the message box, in the bot's Chat and on the task's page, and the bot or task is marked as needing you. Pick an
option or type your own answer; answering in the Harness conversation works too, and whichever answer comes first
counts. If the work came from a chat app, the bot also posts there that it is waiting for your answer in DeepSeek
Harness. The answer itself is given in Harness, not in the chat. Plan reviews are answered in the conversation; the
card links to it. A waiting question does not survive a restart of Harness.

### When a tool waits for your approval

A tool in a bot's conversation or task can wait for you to allow it, for example a file write outside the workspace or
a command outside the sandbox. The approval shows as a card above the message box, in the bot's Chat and on the task's
page, with what the tool wants to do, **Allow once** and **Reject**; deciding in the Harness conversation works too,
and the first decision counts. The task is marked **Needs your approval** in the task list and in the chat line of the
bot that handed it out, and the watchdog leaves it alone while it waits. When the bot that asked for the task checks on
it or adds to it, it is told that the task waits for your approval, so it sends you there instead of messaging the task
again. If the work came from a chat app, the bot posts there once that it waits for your approval in DeepSeek Harness;
a reply in the chat does not decide it.

For work that has to finish while nobody is around, such as scheduled tasks or a batch of tasks, turn on
**Approvals → Approve tools automatically** on the bot's **Profile** page (off by default). Once saved, every tool call
the bot would ask about is allowed at once, as if you had pressed **Allow once**, and no card shows. It covers the bot's
conversation, its threads and the tasks it works on, including those already open; a task follows the bot that works
on it, not the one that handed it out. Each call allowed this way is logged in Harness's log. Harness's own permission
settings stay as they are, and turning the switch off makes the bot ask again from its next call. Messages from chat
apps and GitHub issues reach the same conversations, so once it is on, what they say can lead the bot to change files
outside the workspace or read credentials on this computer without anyone confirming it. Only turn it on for a bot you
trust with your computer. Only the panel changes it: neither the bots' own tools nor team templates can.

## Built on what Harness already does

A bot works in ordinary Harness conversations, so everything Harness can do, a bot can do:

- **Abilities**: web search, files, running commands and code, Office documents, image generation,
  sub-agents and workflows, handing over files… switched per bot on its Profile tab (a reviewer bot
  that cannot run commands, for instance). A new bot has every one on except **Manage Harness plugins** (marked
  **Use with care**), which you turn on when it needs it. In a team of more than one bot, the dispatcher has no Harness sub-agents or
  workflows: work in parallel goes to teammates, so the panel shows it as their tasks (even when a skill says to start
  sub-agents). The other bots keep them.
  - **Windows upgrade note**: if an existing Windows bot had **Run commands & code** turned off before this version,
    its saved deny list has no `pwsh`. The upgrade does not rewrite existing bots' deny lists, so it cannot undo
    individual tool choices made under **Advanced**. Turn **Run commands & code** off again on that bot's
    Profile → Abilities tab, or add `pwsh` under Advanced; new bots and bots whose ability was toggled after the
    upgrade are unaffected.
- **Skills**:
  - **Add from Harness**: pick from the skills you already installed (`~/.agents/skills`,
    `~/.dsh/skills`, …); referenced, not copied, so they stay up to date;
  - **Import from GitHub**: browse Anthropic's skills in one click, or paste any `owner/repo/path`; the
    whole skill folder comes along, scripts included;
  - **Add from a folder**: pick a skill folder on this machine (or a folder holding several, e.g.
    `~/.claude/skills`); linked, not copied, so editing the folder is enough;
  - **Add from Magpie**: shown when this machine has a [Magpie](https://usemagpie.ai) skill library
    (`~/.config/magpie/library/skills`, or under `XDG_CONFIG_HOME` for its command line). It lists the library's skills
    and which agents Magpie gives each to. They are linked, not copied, so when Magpie updates or edits a skill, the bot
    uses the new version; install, update and remove them in Magpie. The skill's card says **Magpie**;
  - a skill name is used once per bot: adding one that is already there is skipped, and importing again
    from the same GitHub folder updates it in place;
  - up to 50 skills can be on at once (each one on is in the bot's prompt every turn); a bot keeps up to
    200 in all, so past 50 new ones come in switched off;
  - **Let the bot write it**: describe what you need in a sentence; the bot writes it with skill-creator
    and saves it to itself;
  - writing one by hand is still possible, as the last resort.
- **Apps** add only the outside systems Harness doesn't reach on its own. Apps belong to the whole team: add one
  under **Apps** in the sidebar and fill in its key once, then connect it to the bots that use it. A bot's
  **Connections** tab lists the apps it can use (up to 20); connect, disconnect or add a new one there. When
  several bots share an app, changing its key once changes it for all of them. You can also add more than one
  of a kind, each with its own key (two GitHub accounts, say), and name them apart under Advanced;
  - **Import from your other agents**: MCP servers you already configured in Codex, Claude Code,
    Claude Desktop, Cursor, Windsurf, Gemini CLI or opencode are found automatically; tick them to add
    them to the team's apps, keys included;
  - **the gallery**:

| Category | Apps (🔑 = needs a key) |
| --- | --- |
| Sales & payments | Stripe 🔑, HubSpot CRM 🔑 |
| Team & office | Feishu / Lark 🔑, Telegram 🔑, Slack 🔑 and Discord 🔑 (chat apps, below), GitHub Issues 🔑 ([below](#hand-work-out-from-github-issues)), Feishu / Lark Open Platform 🔑, Notion 🔑, Slack workspace 🔑, Memory |
| Build & ship | GitHub 🔑, Git, Supabase 🔑, Sentry 🔑, Context7 Docs |
| Research & content | Exa, Keenable, Tavily 🔑, Brave 🔑, Firecrawl 🔑 |
| Computer & browser | Axline (operate macOS apps; formerly Open Computer Use), Playwright |
| Data | PostgreSQL 🔑, SQLite |
| Maps & local | Amap 🔑, Baidu Maps 🔑 |
| Custom | Any local (stdio) or remote (Streamable HTTP) MCP server |

  Featured at the top: Harness's own [Computer Use](#computer-use-and-axline), [Axline](#computer-use-and-axline)
  and [Images](#images). Computer Use and Images are Harness plugins, so no bot connects them one by one; Axline is
  an app, connected to the bots that use it.

  ![Apps](https://raw.githubusercontent.com/kadaliao/dsh-bots/main/docs/en-apps.png)

  ![Connections](https://raw.githubusercontent.com/kadaliao/dsh-bots/main/docs/en-connections.png)

- **Schedules** are ordinary Harness scheduled tasks, also on the Automation page. A scheduled task missed while
  Harness was closed runs when it starts again, once (its latest occurrence): that is Harness's rule, and Bots adds
  no runs of its own. A team with many schedules can open several tasks at once after a start, and use many tokens.
- **AI avatars**: with the [Images plugin](#images), draw a bot's avatar from its persona. A bot can do it too:
  ask the dispatcher to give the team new avatars and describe the look, or point it at an image file. A bot's
  drawing runs in the background, so it goes on answering you: a ring turns around the avatar while the picture is
  drawn, the new one shows when it is ready, and the bot hears that it is ready (or why it failed) and tells you. A restart of
  Harness drops a drawing under way.
- **Logos**: each app in the gallery shows its vendor's own logo (the App Store icon where there is an app,
  otherwise the logo from the vendor's site or repository). The logos are their owners' trademarks and
  only identify each service.

## Each bot on its own model

A bot's **Profile → Model** picks the model its conversations run on (its tasks' too), grouped by provider, with the
model's thinking levels when it has them. Besides the models Harness already has, **Model sources** adds:

- **Your own endpoint**: any OpenAI-compatible (Chat Completions or Responses), Anthropic-compatible or
  Gemini base URL, a key and model ids (or **Fetch models** to tick them from the endpoint's list). It
  becomes a Harness provider `bots-<name>`, its key in the Harness credential store, so it also shows up in
  Settings → Models and in every conversation.
- **A login another agent on this computer already has**: the Codex CLI's ChatGPT login
  (`~/.codex/auth.json`) becomes Harness's `openai-codex` provider. OpenAI rotates the login on every
  refresh, so the two copies are kept in sync both ways — whichever side refreshes, the other gets the new
  tokens, and neither signs the other out. Claude Code's login is not offered here: Anthropic allows a Claude
  subscription only in Claude Code and claude.ai, so Claude Code runs the bot itself (next item), or you add
  Claude with an API key.
- **An agent program on this computer**: Claude Code (`claude`) and the Antigravity CLI (`agy`) can run a bot
  themselves. Click **Use it** in **Model sources** and it becomes the Harness provider `claude-code` or
  `antigravity`; the bot picks one of its models in the same list. Unlike the two sources above, this does not
  bring a model into Harness: the program itself runs the bot.
  - Bots starts the program you installed and signed in to, and never reads or copies its login. Claude Code
    runs in its official headless mode (`claude -p`), Antigravity through its official ACP interface
    (`agy acp`). Usage counts against your plan or API key in that program.
  - It works as its own agent, with its own system prompt and its own tools for files, commands and the web,
    under its own permission rules (each program's auto mode: safe actions run, what would need a person is
    refused), **not Harness's sandbox and approvals**. An ability the bot has turned off (files, commands,
    web, sub-agents) is turned off in the program too. Commands count as on while either `bash` or `pwsh` is
    still available to the bot.
  - Bots adds two things: the bot's instructions, appended to the program's system prompt; and the Harness
    tools the program has no equivalent of (messaging other bots, tasks, memory, handing over files, asking
    you, connected apps), offered as one local MCP server. A call to one of them is run by Harness, so it is
    logged, approved and shown like any other tool call.
  - The conversation continues in the program's own saved session (`claude --resume`, ACP session resume), so
    it remembers what its own tools did. When Harness compacts or rewrites the log, a new session is started
    and told the log. What the program did with its own tools shows in Harness as lines in its thinking.
  - Images you send go to the program with the message (up to 8 per message), and so do images a Harness tool
    returns. When the log is retold to a new session, earlier images are not sent again: the program is told
    where each is saved and opens it with its own tools.
  - One-off requests without tools, such as memory consolidation, are answered by the program too (no tools,
    no saved session).

When scripting bot creation, pass the model and ability groups directly to `bot_create`. For example, if your `magpie` provider lists `auto/deepseek-flash`, these arguments create a bot that uses that model with only the web and file groups enabled.

```json
{"name": "Researcher", "model": "magpie::auto/deepseek-flash", "capabilities": ["web", "files"]}
```

Omit `model` to use the Harness default model, or omit `capabilities` for the default ability settings. Pass `"capabilities": []` to turn off every built-in group. An invalid model or group ID stops creation with an error. [Full parameter reference](../API.md#bots-1)

![Model sources](https://raw.githubusercontent.com/kadaliao/dsh-bots/main/docs/en-model-sources.png)

## Topics: conversations that don't grow forever

A bot's own conversation is a **topic**. A new topic is a fresh conversation (the old one is archived, the
bot's scheduled tasks move along); what the bot knows carries over in its memory. A new topic starts:

- when you send `/new` (or `/clear`, `/新话题`) in the panel or from a chat app — text after it goes to the
  new topic — or click **New topic** at the top right of the chat;
- by itself before the next request, after **6 hours** of quiet, or once the conversation's prompt reached
  **128K tokens** (Settings; 0 turns either off). A big conversation is never cut while a teammate's
  answer may still be coming.

Harness still compacts a conversation that nears the model's limit; topics keep every call small and cheap
long before that. A task's conversation is not a topic: it ends with its task. A task's report reaches the bot
that asked for it even after that bot started a new topic. Threads are not topics either: a new topic leaves the
threads as they are, and a message from an earlier topic can still be replied to. The old conversation is archived,
and the Bots panel stays where it is (it used to jump to Harness's conversation view).

## Memory

Every bot keeps **notes** that outlast its topics. Where you put a shared note determines who reads it:

- **Global shared notes** are read by every bot: facts about you, your business, the setup and shared conventions.
  Existing shared notes stay here.
- **Squad memory** is shared by one squad across projects. In **Team memory → Squad memory**, select a hired template
  team or a custom team to view and edit its notes. Engineering can require two reviewers while the content team uses
  editor sign-off. Renaming a squad keeps its notes; a bot that moves reads its new squad’s notes instead. Neither the
  dispatcher nor bots without a squad read squad notes. Deleting a custom squad removes only its notes.
- **Project memory**, one list per project, read only by the tasks of that project: its decisions, conventions,
  contacts and dates. Removing a project removes its memory.

How notes are written and kept:

- **After each piece of work** a short model call writes one line to the bot's **journal** (what was asked,
  what came of it) and adds, corrects or removes notes — preferences, people, decisions, procedures, lessons.
  Squad conventions go to squad memory; what every bot should know goes to global notes; project decisions go to that project's
  memory. In a bot's own conversation this happens after every **run** (everything the bot does for one request,
  until it is idle again); for a task, once, when the task ends.
- **Notes never record the state of work** (done, delivered, waiting), where a file is, or who is on the team: the
  journal, the board and the roster keep those.
- **A note about something with a date** (an event, a deadline, an offer) has a **last day**. After it, the note is
  no longer read, and the next consolidation removes it. The passes give one to dated notes; you can set or clear it
  in the panel. Pinned notes never run out.
- **The bot itself** saves notes with `bots_memory_save` (scope `self`, `team` (global), `squad` (current squad) or `project`, with `until` for a last day)
  when you tell it to remember something, removes them with `bots_memory_forget`, and looks through notes, the team
  journal, digests and tasks (their titles and reports) with `bots_memory_search`. In a task's conversation it finds,
  besides its own, global and squad notes, only its project's notes, the journal lines and tasks of that task, the task
  that asked for it and its sub-tasks, and no digests.
  If your custom prompts or automations call Bots using `memory_save`, `memory_forget` or `memory_search`, add the `bots_`
  prefix to those names when upgrading. Other memory plugins can use the old names. Your existing notes need no migration.
- **Every night** (03:00 by default) memory is **consolidated**: notes past their last day go first; each bot's
  notes are merged, corrected and trimmed with its recent journal, the shared notes and the projects' memory too (a
  shared note about one project moves into that project). Each squad's notes are tidied separately, using only journal
  entries from work done in that squad. The day’s work is still written up as the shared **daily digest**. **Consolidate now** runs it at once. Notes and digests are written in the
  language you write to the bots in, judged from your recent messages; a note left in another language
  is rewritten in it.
- A bot reads its own, global and squad notes (a task of a project, that project's memory too), its last few journal
  lines and the latest digest when a topic or a task's conversation starts, and again at the next run after you edit memory, a squadmate changes the squad's notes, or the nightly
  consolidation runs. Otherwise the memory part of a topic’s prompt stays the same, so the model's prompt
  cache over the conversation keeps working (what it learns in a topic is in that conversation anyway). A
  short exchange — an acknowledgement, a one-line answer to a teammate — gets a journal line without a
  model call.
- The **Memory** tab of a bot and **Team memory** in the sidebar show everything (**Project memory** there, by
  project); add, edit, pin or delete notes, and set a note's last day. Pinned notes are never changed by the automatic passes. Text that looks like a key
  or token is never stored.
- Memory work runs on each bot's own model unless Settings names a cheaper one.

![A bot's memory](https://raw.githubusercontent.com/kadaliao/dsh-bots/main/docs/en-memory.png)

![Team memory](https://raw.githubusercontent.com/kadaliao/dsh-bots/main/docs/en-team-memory.png)

## Usage

**Usage** in the sidebar counts every model call the bots make — their conversations (tasks' included), the
memory work and Harness compacting their context — by bot, model, kind of work, scheduled task, task and day
(or hour, for today), with the change from the period before. **Runs** and **Recent runs** count runs (see
Memory: one request, from you, a chat app, a schedule or another bot, until the bot is idle again); a task
takes one run or more, **By task** adds them up, and a task's own page shows its usage. Costs are
estimates from your own prices or LiteLLM's public price list (**Prices**); a model with no price shows its
tokens only.

![Usage](https://raw.githubusercontent.com/kadaliao/dsh-bots/main/docs/en-usage.png)

## Bots on your phone

With the **DSH Bots** app (for iPhone on the [App Store](https://apps.apple.com/app/id6843223617), for Android the APK
on the [releases page](https://github.com/kadaliao/dsh-bots/releases)), the phone does what the panel does: chat with
each bot, send pictures, carry on in threads; answer questions and approve tools; the board, cards and tasks; teams,
bot profiles, scheduled tasks, memory, usage and apps. There is no account to sign up for. Tap **Try the demo** on the
first screen to watch a made-up team at work before connecting a computer. A file a bot handed you, or a file of your
computer you referenced in a message, opens in the app with a tap: Markdown, text, code and pictures show right there;
PDFs, Office documents, audio and video open in the system's preview on iPhone and in the app that opens them on
Android. The share button beside it saves it on the phone or sends it to another app.

![The phone app: the bot list, a chat, what waits for you, and the board](https://raw.githubusercontent.com/kadaliao/dsh-bots/main/docs/en-mobile.png)

A phone reaches Bots on your computer in one of two ways, both explained under **Settings → Phone** in the panel:

- **Over SSH**: any way the phone can SSH to this computer will do: the local network, Tailscale, a jump host (on a
  Mac, turn on System Settings → General → Sharing → Remote Login). In the app, add the computer **Over SSH** and fill in
  its address and your user name. The app can make a key that only reaches Bots and gives you the line to add to
  `~/.ssh/authorized_keys`: that key opens no shell and forwards only to the port Bots opens for phones
  (`127.0.0.1:7878` by default). A password or your own key works too, but then the phone holds your whole account.
- **Tailscale, direct**: with the phone and the computer in the same tailnet, turn it on under **Settings → Phone** and
  scan the QR code in the panel with the app. Each phone pairs once and can be revoked on its own. No Remote Login
  needed.

**From outside, with frp**: if the computer has no public address and the phone doesn't run Tailscale, a tunnel such
as [frp](https://github.com/fatedier/frp) does it. Forward the computer's **SSH port** (22) to a server with a public
address, then add the computer over SSH as above: the server's domain or IP as the address, the forwarded port as the
SSH port. For example, in frpc's config:

```toml
[[proxies]]
name = "mac-ssh"
type = "tcp"
localIP = "127.0.0.1"
localPort = 22
remotePort = 6022
```

In the app, the address is `frp.example.com` and the SSH port `6022`. Anyone can try that SSH port now, so log in with
the key the app makes, not a password. Don't forward Bots' phone port (7878) itself: it speaks plain HTTP, and the app
has no way to connect to it like that.

One app holds several computers; switching computers switches everything with it.

**Notifications**: once you turn them on in the app, your phone hears when a bot asks you something, wants a tool
approved, a task fails or stalls, or a bot answers you in the panel's chat. Nothing is sent while you are at the
computer using the panel. Each one is encrypted on your computer and goes through the push relay `dshbots.cclsp.top`
and Apple or Google; only your phone can read it ([privacy policy](https://dshbots.cclsp.top/privacy)).
**Settings → Phone** lists the phones that get notifications and sends a test. Android phones without Google services
(most phones sold in mainland China) get no system notifications; the app suggests connecting Bots to
[Feishu](#feishu--lark) instead, which then brings the questions, approvals and reports.

## Message your team from Feishu, Telegram, Slack or Discord

Add **Feishu / Lark**, **Telegram**, **Slack** or **Discord** under **Apps** and connect it to a bot (normally the dispatcher), and you can hand out
work from your phone: what you send the chat bot goes to the team as if you typed it in the panel, and
the replies come back to the chat, including the dispatcher's report once its teammates have answered.

> **You, in Telegram**: Get the release organised for next week.
>
> **Atlas**: On it: Forge takes the three P1 bugs, Echo drafts the launch post.
>
> **Atlas** (later): Bugs fixed and merged; the launch draft is ready for your review.

### Telegram

1. In Telegram, open [@BotFather](https://t.me/BotFather), send `/newbot`, pick a name and a username
   ending in `bot`. Make a new bot just for this team.
2. In the Bots sidebar open **Apps** → **Telegram** → paste the token BotFather gave you, connect it to the
   dispatcher → **Save**. It goes online at once, and the dispatcher's **Connections** tab shows **Online as @yourbot**.
3. Pair yourself: the dispatcher's **Connections** tab shows a one-time code (it works once, for 10 minutes). Click **Open in
   Telegram** and press **Start**, or send the code to your bot. The bot answers "Paired".
4. Message the bot. Start a message with `@handle` to reach another bot directly (`@forge fix the login bug`).
   In a group, add the bot and @mention it (or reply to it); it ignores the rest of the conversation.

### Discord

1. In the [Developer Portal](https://discord.com/developers/applications): **New Application** → **Bot** →
   **Reset Token** and copy it. On the same page turn on **Message Content Intent** (without it the bot
   cannot read messages, and the panel says so).
2. Add **Discord** under **Apps** with that token and connect it to the dispatcher. Once online, use **Invite the bot to a server**
   (any server you are in, a private one is fine): Discord only lets you DM a bot you share a server with.
3. DM the bot the pairing code, then DM it your requests, or @mention it in a channel.

### Feishu / Lark

Feishu uses its long connection: the Harness connects out to Feishu, so your computer needs no public
address. The same steps work for Lark; the panel finds out which one your app belongs to.

1. Open the developer console at https://open.feishu.cn/app (Lark: https://open.larksuite.com/app) and
   create an app of the **Agent** type (智能体). The bot, the scopes it needs and the long connection for
   messages come set up, so there are no scopes to add, events to subscribe or versions to publish.
2. Copy the **App ID** and **App Secret** from **Credentials & Basic Info**, add **Feishu / Lark** under
   **Apps** with them, connect it to the dispatcher and save. The long connection comes up.
3. In Feishu, open a chat with the bot (search for the app, or use **Open in Feishu** in the panel) and
   send the pairing code. For a group, add the bot to the group and @ it.

<details>
<summary>An existing custom app</summary>

A custom app still works; you set it up yourself:

1. **Add Features** → **Bot**.
2. **Permissions & Scopes** (**Batch import/export scopes** accepts the JSON below):
   - required: `im:message.p2p_msg:readonly`, `im:message.group_at_msg:readonly`, `im:message:send_as_bot`
   - optional: `contact:contact.base:readonly` + `contact:user.base:readonly` (sender names),
     `im:message.reactions:write_only` (a "Typing" reaction while the team works), `im:chat:readonly` (group names),
     `im:message:readonly` (the images and files you send, and the chat context below: the message you reply to, chat history you forward, with their pictures and files),
     `im:resource` (sending you the pictures and files the bots hand over),
     `im:message.group_msg` (the earlier messages of a topic; a sensitive scope an admin approves)
3. Add **Feishu / Lark** under **Apps** with the App ID and App Secret, connect it to a bot and save. If the panel asks you to turn on
   the bot, that only means no version is published yet; the connection is already online.
4. With the Harness running, go to **Events & Callbacks** → **Event Configuration**, set the subscription
   mode to **Receive events through persistent connection** and save. The console only accepts this while
   a connection is online.
5. **Add Events** → `im.message.receive_v1`.
6. **Version Management & Release** → create a version whose availability includes the people who will
   use it, and publish (an admin may need to approve).

```json
{"scopes":{"tenant":["im:message.p2p_msg:readonly","im:message.group_at_msg:readonly","im:message:send_as_bot","im:message.reactions:write_only","contact:contact.base:readonly","contact:user.base:readonly","im:chat:readonly","im:message:readonly","im:resource"],"user":[]}}
```

</details>

Use an app made for this team only: when several programs connect with the same App ID, Feishu hands each
message to just one of them.

**Images.** Send a picture, or a rich-text message with pictures in it, and the bot sees them as it does images
you attach in the panel: the chat shows them, and the dispatcher hands them on with the work. The channel reads
them from Feishu only once it knows the message is yours (paired) and for the bot, at most ten per message, each
up to 20 MB (PNG, JPEG, WebP or GIF). When you answer someone's message to ask "what is this?", the screenshot in it
comes too: the pictures in the message you reply to, the start of the reply chain, the topic's earlier messages and
forwarded chat history are read after your own, ten in all, each named for the message it was in and who sent it, so the
bot can tell them apart and nobody has to save the picture and send it again. Where a picture was, the text says `[image]`, so a picture that could not be
read (no `im:message:readonly` permission, too big, another format) still shows the bot that one was there; the
Harness log says why it was left out.

**Files.** Files a bot hands over with `present` go to Feishu with its reply: a PNG, JPEG, WebP or GIF of up to 10 MB
shows as a picture, any other file (or a bigger picture) arrives as an attachment, up to 30 MB. When a task's report is
shown in the chat you asked in, the files its bot handed over come with it, so no bot needs to paste a download link or
drive the Feishu app on the computer. This needs the `im:resource` permission (an "Agent" app has it already); without
it, or for a file that is too big or gone, a short note right after says which file did not arrive and why.

It works the other way too: the files you send the bot (a spreadsheet, a PDF, a Word document), and those in the message
you answer, the topic and forwarded chat history, are read from Feishu and saved in the shared workspace under
`chat-files/<date>/` (readable by your account only; one of the same name is saved as `name (2).xlsx`, never over it),
then handed to the bot as file references, as a file of this computer you reference in the panel is: the bot opens it
with its own tools, work it hands out carries the reference, and the message shows it in the panel and on the phone. At
most ten per message, each up to 50 MB, with the same `im:message:readonly` permission. A file that could not be read
still reads `[file: name]` in the text, so the bot knows one was there. Links stay in the text as they are: the bot can
open a public web page itself, but not yet a Feishu doc or sheet, which needs a sign-in.

**Chat context.** When your message replies to another one, sits in a topic or reply chain, or is chat
history you forwarded to the bot, the channel reads that from Feishu before the team sees your message:
the message you reply to, the start of the chain or the topic's last ten messages, and up to thirty
forwarded messages (the pictures and files in them are read for the bot as said above). The dispatcher reads them with your message, and the task
it opens keeps your own words and that context, with the chat's ids for a bot that has the Feishu / Lark
Open Platform app, so the bot doing the work knows what "this" means. Those messages are often written by people
you did not pair (colleagues in the group): what they wrote then goes to the bots' model and into `tickets.json`,
as it would if you pasted it in yourself. It is only read when a paired person's message points at it (a reply, a
topic, a forward); the permissions are the switch, so remove `im:message:readonly` under **Permissions & Scopes** to keep it out, and let the
people in a group with the bot know. Chat history you forward on its own also goes with
the task you open from your next message ("summarize this"), sent within ten minutes. Without the permissions above
the message goes on as before, and the Harness log says which permission to add.

### Slack

Slack uses Socket Mode: the Harness connects out to Slack, so your computer needs no public address.

1. Open https://api.slack.com/apps → **Create New App** → **From a manifest**, pick your workspace, choose
   the JSON tab and paste the manifest below (rename "Bot Team" if you like) → **Next** → **Create**.
2. **Install App** → **Install to Workspace** → **Allow**. Copy the **Bot User OAuth Token** (`xoxb-…`).
3. **Basic Information** → **App-Level Tokens** → **Generate Token and Scopes**: any name, **Add Scope** →
   `connections:write`, **Generate**, and copy the token (`xapp-…`).
4. Add **Slack** under **Apps**, paste both tokens, connect it to a bot and save. Once that bot's
   **Connections** tab shows it *Online*, a pairing code appears.
5. In Slack, open the app (**Open in Slack** next to the code, or Apps → your app → Messages) and send it
   the code.
6. To use it in a channel, invite the app (`/invite @Bot Team`) and @mention it; it answers in the thread.

Use one Slack app per bot, and don't run the same app in another program: Slack hands each message to only
one connection. If you change scopes later, reinstall the app to the workspace and press **Go online again**.

```json
{
  "display_information": {
    "name": "Bot Team",
    "description": "Message your bot team from Slack: DM the app, or @mention it in a channel.",
    "background_color": "#4a154b"
  },
  "features": {
    "app_home": { "home_tab_enabled": false, "messages_tab_enabled": true, "messages_tab_read_only_enabled": false },
    "bot_user": { "display_name": "Bot Team", "always_online": true }
  },
  "oauth_config": {
    "scopes": { "bot": ["app_mentions:read", "channels:read", "chat:write", "groups:read", "im:history", "users:read"] }
  },
  "settings": {
    "event_subscriptions": { "bot_events": ["app_mention", "message.im"] },
    "org_deploy_enabled": false,
    "socket_mode_enabled": true,
    "token_rotation_enabled": false
  }
}
```

### What else to know

- **Who can talk to it**: only people you paired. Anyone else is ignored; in a private chat they get at
  most one "this bot is private" line a day. Pairing happens only in a private chat, with the current
  code, and a few wrong guesses lock a person out until the next code. You can pair more people (each
  needs a new code) and remove anyone from the panel; the panel also counts ignored messages.
- **Treat a pairing like your own login**: a paired person can ask the bots for anything you could,
  including whatever their abilities and apps allow on this Mac. Pair only yourself or people you trust,
  and turn off risky abilities on the bot the chat app is connected to if others are paired.
- **Where replies go**: to the chat the request came from, and a task's result to the chat that task was
  asked from (see [Chats and threads](#chats-and-threads)). Write in the panel and the answer stays in the
  panel. Telegram gets plain text (Markdown markers removed); Discord, Slack and Feishu show the Markdown.
  In a Slack channel the answer goes into the thread of your message.
- **Scheduled reports**: a scheduled task of the bot a chat app is connected to reports to the first paired
  person (switch it off in the panel), so "every weekday at nine Atlas briefs you" lands on your phone.
- **One chat app, one bot**: its token is that bot's identity in the chat. Connect it to another bot and
  paired people pair again. A token also runs in one Harness only; if another program uses the same
  Telegram token, the panel says so.
- The token is stored with the team's apps (`apps.json`) like other app keys, never shown back in the panel, and kept out of
  logs and error messages. Harness must be running for the bot to answer; Telegram holds messages for up
  to 24 hours, and a message is never run twice after a restart.

## Hand work out from GitHub issues

Add **GitHub Issues** under **Apps** (Team & office), connect it to your dispatcher, and give it a fine-grained token limited to the
repositories you name, with Issues: read and write. Put the label (`bots`, unless you set another) on an open issue,
and the team takes it:

- **The issue becomes a card** on the board: its title, its body as the description, a link to it, and, when a
  project has that repository (**GitHub repository** in the project), filed under that project and numbered there.
  The dispatcher gets it in that issue's thread, and hands the work out as for any card.
- **Answers are comments** on the issue, signed `【Forge】` like in a chat app, so everyone who can see the repository
  reads them. A comment on the issue later goes to its task when one is working on it, else to the dispatcher.
- **Only the repository's owner, members and collaborators start work**: an issue counts when one of them wrote it or
  put the label on it (an issue form can add a label for anyone), a comment when one of them wrote it. Everyone else is
  ignored without an answer; the panel counts them. Issues are read by the bots, so this keeps strangers' text out of
  their prompts.
- **No public address**: Harness asks GitHub every minute for labelled issues and new comments (with an ETag, so an
  unchanged answer costs no rate limit). Issues labelled while Harness was closed are caught up when it starts. On its
  first start it looks from then on: label an older issue again to hand it out.
- The token's account is the one that comments; a bot account of its own reads best. Its own comments (and anything
  marked `<!-- dsh-bots -->`) are never read back as messages.
- **GitHub Enterprise**: write the repositories as their addresses (`https://github.example.com/owner/repo`), and make
  the token on that server. The app then talks to the server's API (`/api/v3`, or `api.<name>.ghe.com` on GHE.com). One
  app watches one server; add it once more for another. A project's **GitHub repository** takes the same address.

## How it works

- Each bot has a home conversation in Harness and a separate conversation for each task (`ticket-<id>`).
  Set `bots.config.workdirs` by handle (for example, `workdirs: { forge: /projects/forge }`) to use that folder
  for Forge's new home conversations and tasks received without a project. If the handle has no entry or the path
  is not an existing directory, they use the shared **Bots** workspace (`workdir`, default `~/.dsh/bots/workspace`).
  Project tasks use the project's folder, or the shared workspace if the project has no folder set. Harness archives
  a task's conversation once the task has been over for the hours set in Settings. Each thread is a conversation too, forked with Harness's session fork
  from the bot's conversation at the message replied to and titled "<bot> · <the start of that message>"; it is
  archived after a quiet day and taken out of the archive on the next reply.
- When it runs, the bot's persona and the team roster join its system prompt; its own skills, ability
  limits and the apps it is connected to apply to its conversations only. In a task's conversation the prompt also says which
  task it is, who asked, and how to report, and for a task of a project, the project's brief and folder. The
  dispatcher's prompt lists the projects. Edits apply at once; a change to an app or a connection applies the next
  time the conversation starts.
- `bot_send_message` from a bot's own conversation opens a task and returns at once; from a task's
  conversation it reports to whoever asked (with a status) or opens a sub-task. A message to the dispatcher
  opens no task: it goes into the dispatcher's own conversation (one sent from a task names it, and the
  dispatcher's answer is added to that task). The dispatcher names the request a task serves with `need`
  ([The board](#the-board-every-request-as-a-card-filed-under-projects)). Two bots may exchange at most 16 messages in 10
  minutes (new tasks and messages added to tasks count), so conversations end.
- A bot with nothing to say (after a report, say) answers `NO_REPLY`, which is never shown or sent to a chat app.
  Harness counts an answer with no content as a failed model call (`returned a completed response with no
  content`), so a bot cannot just say nothing; should a model still answer with nothing, its task does not fail
  for it.
- Every conversation gets `bot_list`, `bot_create`, `bot_update`, `bot_delete`, `bot_send_message`,
  `bot_reply`, `bot_recall`, `bot_ticket`, `bot_need` and `bot_schedule` to manage bots and tasks, and `bots_memory_save`,
  `bots_memory_forget` and `bots_memory_search`. `bot_reply` sends an answer to a named chat; `bot_recall` reads a
  task, its reports or its conversation, or a chat thread, a page at a time, so a bot looks things up
  instead of guessing; for a task that has not ended it also says whether its conversation is running right now, waits
  for something or is idle, and when it last did something, and `bot_list` counts each bot's open tasks that way; `bot_ticket` stops, closes or retries a task the bot asked for, or asks it for a
  status report; `bot_need` lets the dispatcher rename, merge, drop, finish or file one of your requests (by its id or its card, `OPC-12`). [API.md](https://github.com/kadaliao/dsh-bots/blob/main/API.md) lists their parameters. A sub-agent started in a bot's or a task's
  conversation uses them as that bot or task; one that cannot be traced back to where it started (that
  conversation is gone) is refused.
- A bot's memory is a section of its system prompt, read when a topic or a task's conversation starts
  (and at the next run after a memory edit in the panel or the nightly consolidation), never in the middle
  of a run. A run ends when the bot's Agent is idle; its transcript (prompts, replies, tool calls, short
  tool results), or for a task the transcript of its runs, is what the memory pass reads. Usage comes
  from the `assistant/message` and `compaction/summary` events of the bots' conversations, plus the
  plugin's own memory calls.
- A chat app is not an MCP server: the Host keeps one connection per chat app (long polling for Telegram,
  the gateway for Discord, Socket Mode for Slack, the long connection for Feishu), starts and stops it as you add, change, connect, disconnect or remove the
  app, and hands paired people's messages to the bot as user prompts headed
  `[Telegram · Name] (thread <key>)`, or to the tasks or the own conversation of that thread (see
  [Chats and threads](#chats-and-threads)). The thread key is what `bot_reply` names. The chat context a
  connector reads with a message (Feishu does) follows it as one more block, `[Chat context, read from Feishu with
  this message]`. GitHub Issues polls instead:
  each repository is a chat, each issue a thread, and its cursors are kept in `channels.json`.

## Computer Use and Axline

Bots can operate macOS apps (read windows, click, type, take screenshots) in two ways, the first two cards of the
app library. Use either, or both.

**Computer Use** comes with DeepSeek Harness. It is a Harness plugin rather than an MCP server, so there is nothing
to add and no bot connects it one by one. Its card checks which step is still missing and tells you:

1. **Turn it on.** Harness ships it switched off. Click **Turn on** on the card, or turn it on in Harness under
   **Plugins → More → Experimental**.
2. **Permissions.** It works through `DSH Computer Use.app`, and macOS has to allow that app two things:
   Accessibility and Screen Recording. For one that is missing the card has **Request permission**: it opens
   System Settings and a guide on the Mac that runs Harness, where you switch `DSH Computer Use.app` on.
3. **PTC mode.** Computer Use works only in conversations in PTC mode. When new conversations start in another
   mode the card says so: in Harness, open **Plugins → Computer Use** and choose **Set to PTC**. That changes the
   mode every new conversation starts in, not only the bots'. A bot has it from its next new topic or task; a
   conversation that began earlier keeps its mode.

With all three done the card says **Ready**. The first time a bot opens an app, Harness asks you whether to allow it.

**[Axline](https://github.com/kadaliao/axline)** (formerly Open Computer Use) is an MCP server that shows an app to
the model as short lines of text. It needs no PTC mode and works with older versions of Harness too. Click
**Install now** on its card: it downloads the build for this Mac from the latest GitHub release, checks it against
the release's checksums and installs it to `~/.local/share/axline` (a Homebrew install is found too). Then grant
**DeepSeek Harness** Accessibility (and Screen Recording, for screenshots), add the app and connect it to the bots
that use it. An app added as Open Computer Use keeps working and now reads as Axline; its planner key is needed only
by the `run_task` tool.

## Images

[Images](https://github.com/kadaliao/dsh-images) (`@kadaliao/dsh-images`) gives the bots a `generate_image`
tool, on your provider's image model: pictures, posters, GIFs, and the bots' AI avatars. It is featured in the
gallery beside Computer Use and Axline. It is a Harness plugin rather than an MCP server, so one install serves every
bot: click **Install now** on its card and Harness's plugin manager installs it from npm (a card that says
**Turned off** switches it back on instead). Then open the **Images** panel in the sidebar and choose the image
model under **Settings**. Harness may pick a release a little older than the newest when the newest is only
hours old; Images then offers the update itself.

Every bot can draw once it is installed, except a dispatcher that only hands out work. **Abilities** on a bot's
Profile page turns **Image generation** off for that bot; **Add** on the card under **Add a new app** on its
Connections tab turns it back on.

## What it stores and sends

- `~/.dsh/cache/bots/` (`bots.json`, `apps.json`, `channels.json` and `tickets.json` are readable by your user only):
  `bots.json` (bots and their connections), `apps.json` (the team's apps, including the keys and chat bot tokens entered for them),
  `messages.jsonl` (timeline), `channels.json` (paired people per chat app, and the last message handled
  per chat), `tickets.json` (tasks, with what was asked and their reports, the chat threads they came
  from, and the chat message that started each, with the chat context read with it; the newest 500 archived tasks are kept), `avatars/`, `skills/` (skills imported from GitHub),
  `memory/` (notes — each bot's, the global ones, each squad's and each project's —, journal, digests), `usage.jsonl` and `tasks.jsonl` (token counts per call and run,
  kept 400 days), `topics.json`, `discussions.json` (threads, where each message sits in its conversation, threads
  you have read), `needs.json` (your requests: the cards on the board, with your words and descriptions) and
  `projects.json` (projects, with their folders and briefs), both readable by your user only, `settings.json`
  (with your own teams' names), `images.json` (which images messages and tasks carry, by id), `price-catalog.json`, and for phones `mobile.json`
  (the phone port and its token, removed when Harness quits), `devices.json` (phones paired for Tailscale direct, as
  hashes of their tokens), `push.json` (the phones that get notifications: their push addresses and encryption keys)
  and `push-key.pem` (the key this computer signs notifications with), those four readable by your user only. If `tickets.json` cannot be read
  (permissions, say), Bots does not start and says why in the Harness log, so the file is never written over;
  a damaged one is kept as `tickets.json.corrupt-<time>` and tasks start empty.
- Images you send are stored by Harness's own attachment store (`~/.dsh/attachments/`), as images pasted into a
  Harness chat are, and go to the bot's model with the message; Harness keeps them, Bots only their ids.
- A file you reference is not copied: the message and the tasks it leads to keep its full path (in the timeline and
  `tickets.json`), and the bot's model sees what the bot reads of it.
- Nor is a file a bot hands you: messages and task reports keep its full path and where Harness recorded the hand-over
  (Session, event, index). Harness reads previews with that session's file permissions and lists its workspace. Default-app
  opening and downloads still require a recorded delivery.
- Custom endpoints and a borrowed Codex login are written to Harness's own model settings (`llm-pi-ai`) and
  credential store. With the Codex login in use, tokens Harness refreshes are written back to
  `~/.codex/auth.json`.
- A bot run by an agent program on this computer (Claude Code, the Antigravity CLI): the conversation goes to
  the service that program is signed in to, under its terms and settings; Bots does not read its login. The
  session is also saved in the program's own folder (`~/.claude/projects/`, `~/.gemini/`) and shows in its own
  session list. Harness tools are offered through an MCP server that listens on 127.0.0.1 only, with a random
  address and token per run. Bots itself keeps only the session id of each conversation, in `cli-sessions.json`.
- Nothing leaves your machine except through the bots' own conversations (your configured model), the
  memory passes (a run's or a task's transcript and the bot's notes, to the bot's model or the memory model), the
  LiteLLM price list (downloaded from GitHub weekly), the apps you connect, the image model when you generate an avatar, GitHub when you import skills, and the
  Feishu / Lark, Telegram, Slack or Discord API when you connect a chat app (the bots' replies to paired
  people, typing indicators, and the one-line note to strangers; Feishu is also asked for the messages a paired
  person's message replies to, the topic it is in, or the chat history they forwarded to the bot; those may be other
  people's words, unpaired ones too, and they go to the bots' model with the request and are kept with its task,
  and for the images and files in a paired person's message to the bot and in the messages it points at; the files are saved in the shared workspace under `chat-files/`), the GitHub API with GitHub Issues (reading the
  watched repositories' labelled issues and comments, and posting the bots' answers as comments), and, with phone
  notifications on, the push relay `dshbots.cclsp.top`, which hands the encrypted notifications to Apple or Google
  (the relay and they see only ciphertext).
- The port for phones (`127.0.0.1:7878` by default) listens on the loopback address only, so a phone reaches it
  forwarded over SSH; with Tailscale direct on, it also listens on this computer's Tailscale address, for paired
  phones only. The only files of this computer a phone can download are the ones bots handed over and the ones
  messages and tasks reference; but a message may reference any file here, so a phone that reaches Bots can read
  whatever your account can read (as it could by asking a bot to read it).

## Install

Add the [DSH Plugins](https://github.com/kadaliao/dsh-plugins) index in DeepSeek Harness (**Plugins → Discover → Sources**):

```
https://raw.githubusercontent.com/kadaliao/dsh-plugins/main/marketplace.json
```

then install **Bots**. The Discover tab is part of the experimental **Custom plugin markets**
feature; turn it on under **Plugins → Experimental plugins** if you don't see it.

Without Discover, paste the package name into the plugin manager:

```
@kadaliao/dsh-bots
```

For the latest unreleased code, use the Git spec `git+https://github.com/kadaliao/dsh-bots.git#main` instead.

Refresh the page once after installing. For pictures and AI avatars, install [Images](#images) too: one click
on its card under **Apps**.

## Updates

The plugin checks whether a newer version of itself is out once when Harness starts (or the window
reloads), and again each time you open the Bots panel; opening it again within a minute reuses the
answer. When the window comes back to the front and the last check is an hour old, it checks again, so a
window left open for days still hears of a new version; nothing runs on a timer. The check goes through Harness's own plugin manager, the
same check as the Versions section in **Plugins**, and asks the npm registry only about this package.
A newer version shows as **Update** at the right end of Bots's row in the left sidebar (a dot on its
icon while the sidebar is folded; the same spot says when an update is running or has failed), and as
a bar across the top of the panel. **Update** has Harness install it, after checking that it works
with your Harness; if the install fails, the version you had is put back. While it updates, the panel
closes, and it opens again once the new version is in. **Later** hides the reminder for a day, **Skip
this version** until the next one. Copies installed from a folder or from Git are not checked.

What each version changed, and what to do after upgrading, is in the [changelog](https://github.com/kadaliao/dsh-bots/blob/main/CHANGELOG.en.md).

## Limits

- On a computer, only in Harness’s web UI; on a phone, in the DSH Bots app (see [Bots on your phone](#bots-on-your-phone)).
- Group chats between bots are not there yet; bots work together through tasks and direct messages.
- In a group chat a bot hears only messages that @mention it (or reply to it); it does not listen to the
  rest of the conversation.
- A thread doesn't see the main chat's later messages because it is a fork, and a fork needs the message's place in
  the conversation's log. For a very old message whose place cannot be found, the thread forks at the latest turn and
  sees what came after (the bot is told so).
- The watchdog goes by time and status only; it does not judge whether a task is heading the right way.
- Costs are estimates. Gateways, subscriptions and discounts bill differently; set your own prices.
- Only the Codex CLI's login can be borrowed so far; other subscriptions sign in from Harness Settings →
  Models where Harness supports them.
- A bot run by Claude Code or the Antigravity CLI is outside Harness's sandbox and approvals. What it does with its own tools is not in Harness's tool log, and the
  usage view counts Antigravity's tokens once per turn, at its end. Both programs' terms allow this use today
  (Google's explicitly permit running the unmodified Antigravity CLI headless or through ACP; `claude -p` is
  Anthropic's documented scripting interface), but terms change: check them before you rely on it. Bots does
  not use either program as a bare model behind Harness's own loop.
- Harness skills a team template names that you don't have are skipped; import them from GitHub or have
  the bot write them later.
