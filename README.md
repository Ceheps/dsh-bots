# Bots

简体中文 | [English](README.en.md) · [使用手册](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md) · [更新日志](https://github.com/kadaliao/dsh-bots/blob/main/CHANGELOG.md)

把 Grok bot 搬进 DeepSeek Harness：在你自己的电脑上雇一支能互相协作的 AI 团队。每个 bot 有自己的头像、人设、模型、技能、定时任务和记忆。
你把要做的事告诉**调度员**，它拆解需求、分派给对口的 bot、跟进，再向你汇报。电脑上用面板，出门用手机 App，
在飞书、Telegram、Slack、Discord 里也能派活。

![聊天](https://raw.githubusercontent.com/kadaliao/dsh-bots/main/docs/chat.png)

## 它能做什么

- **本机交互作品。** 默认交付可下载的文件。需要交互时，在右上角「成果」里点「创建交互作品」，让 bot 做计算器、图表或交互页面。点作品卡片直接使用、看旧版、继续提修改。不用配置服务器或令牌。详见[本机交互作品](docs/guide.md#本机交互作品)。
- **一键雇用一支团队。** 一人公司、研发小队、内容工作室、研究台四套模板，人设、技能、应用和定时任务都已配好；也可以自己组队。
  每个团队有负责人，所有团队共用一个调度员。
- **几件事同时做。** 分派出去的每件工作是一个任务，在自己的会话里进行，默认同时做 4 个，bot 自己的对话始终空着等你。
  看门狗每 5 分钟检查一遍：临时错误自动重试，没动静的催一次，卡住了就标出来。
- **看板。** 你要的每件事是一张卡，按项目编号（`OPC-12`），能设先后顺序；从待办拖到进行中就开工。
- **像聊天软件一样聊。** 回复任意一条消息就开一个讨论串，bot 只看得到那条消息和它之前的内容。可以发图片、引用电脑上的任意文件；
  bot 交付的文件显示成卡片，点开就在旁边预览。
- **越用越懂你的记忆。** 个人、全局、小队、项目四层笔记，每做完一件事自动记一笔，每晚整理一次，都能在面板里查看和修改。
- **每个 bot 用自己的模型。** Harness 里已有的模型、任意 OpenAI / Anthropic / Gemini 兼容端点、Codex CLI 的登录，
  或者让本机的 Claude Code、Antigravity CLI 自己来跑 bot。
- **接上你在用的工具。** 应用库里有二十多个应用（GitHub、Stripe、飞书、Notion、Sentry……），也能添加任意 MCP 服务，Key 填一次全队共用；
  技能直接用 Harness 里装好的，或从 GitHub 导入。给 GitHub issue 打个标签，团队就接手。
- **用量看得清。** 按 bot、模型、任务和日期统计 tokens 和估算费用。
- **数据在你自己的电脑上。** 每一处联网都写在[存储与外发](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#存储与外发)里。

## 在手机上用

装上 **DSH Bots** App：iPhone 版在 [App Store](https://apps.apple.com/app/id6843223617)，安卓版在[发布页](https://github.com/kadaliao/dsh-bots/releases)下载 APK。
面板上能做的事，手机上都能做：和每个 bot 聊天、发图片、在讨论串里接着聊，回答提问、批准工具，看板、任务、记忆、用量和应用。

![手机 App：bot 列表、聊天、待处理和看板](https://raw.githubusercontent.com/kadaliao/dsh-bots/main/docs/mobile.png)

- **不用注册账号。** 首屏点「先看看演示」，不连电脑也能先看一个虚构的团队怎么干活。
- **直接连你自己的电脑。** 经 SSH（App 可以生成一把只能连 Bots、开不了终端的密钥），或者在同一个 tailnet 里扫码用 Tailscale 直连。
  一个 App 可以加好几台电脑。
- **加密的通知。** bot 向你提问、等你批准工具、任务失败或卡住、bot 回复你时通知到手机；通知在你的电脑上加密，只有你的手机能解开。
- **文件点开就看。** bot 交给你的文件、消息里引用的电脑上的文件，在 App 里直接打开。

连接方式、从外面连（frp）和通知的细节见[在手机上用 Bots](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#在手机上用-bots)。

## 一键雇用一支团队

打开 Bots 面板（左侧栏或 `/bots`），挑一个团队模板，点「雇用这个团队」：

| 团队 | 成员（负责人排第一） | 定时任务 |
| --- | --- | --- |
| **一人公司** | Compass 运营、Forge 工程师、Echo 增长、Harbor 客户、Ledger 财务 | 工作日收件箱巡检和早间简报，周一财务数据和市场脉搏，周五周复盘 |
| **研发小队** | Builder 开发、Tester 测试、Review 审查 | — |
| **内容工作室** | Quill 主编、Scout 研究员、Pixel 设计 | 周一选题会 |
| **研究台** | Memo 主笔、Analyst 分析师、Market 市场、Skeptic 怀疑者 | — |

![团队模板](https://raw.githubusercontent.com/kadaliao/dsh-bots/main/docs/teams.png)

雇用之后，一句话就能让团队动起来：

> **你 → Atlas**：下周要发布新版本，帮我安排一下。
>
> **Atlas → Compass 运营**：创始人下周发布新版本，请和团队排好计划。
>
> **Compass → Forge 工程师**：发布前请把 3 个 P1 bug 修完并自审，周三前合并。
>
> **Compass → Echo 增长**：起草发布公告和三条社媒短帖，用创始人的口吻，周四给我。
>
> **Compass → Ledger 财务**：发布后一周每天看一下新订阅和退款，有异常立刻告诉我。
>
> **Forge → Compass**：3 个 bug 已修，测试通过，PR 已合并。
>
> **Compass → 你**：本周进展：bug 已清零；公告草稿明天给你审；需要你决定：新版本定价是否上调。

调度员 Atlas 把活交给一人公司的负责人 Compass，Compass 发给队友的三条消息各开一个任务，三个任务同时进行，最后由 Compass 统一答复你。

## 看板

你要的每件事是一张卡，卡片在哪一列由它背后的任务决定：待办、进行中、等你处理、已完成。点开一张卡，能看到你的原话、
在等你回答的问题、交付的结果和从头到尾的往来记录。

![看板](https://raw.githubusercontent.com/kadaliao/dsh-bots/main/docs/board.png)

## 在聊天应用里派活

在「应用」里添加**飞书**、**Telegram**、**Slack** 或 **Discord**，连给调度员，你发给聊天 Bot 的话就像在面板里输入一样交给团队，
结果回到你提问的那个聊天。几个应用都由 Harness 主动连出去，电脑不需要公网地址；只有你配对过的人能和它说话。
各应用的接入步骤（飞书权限、Slack 清单）见[手册](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#在飞书telegramslack-或-discord-里给团队发消息)。

## 安装

在 DeepSeek Harness 里加入 [DSH Plugins](https://github.com/kadaliao/dsh-plugins) 的索引（**Plugins → Discover → Sources**）：

```
https://raw.githubusercontent.com/kadaliao/dsh-plugins/main/marketplace.json
```

然后安装 **Bots**。Discover 标签属于实验性的 **Custom plugin markets** 功能；看不到的话先在
**Plugins → Experimental plugins** 里打开。不用 Discover 的话，把包名 `@kadaliao/dsh-bots` 贴进插件管理器。

安装后刷新一次页面。有新版本时面板会提醒，点「更新」即可。

## 文档

[使用手册](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md)里有每个功能的完整说明：

- [团队、负责人和调度员](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#一键雇用一支团队)
- [聊天与讨论串](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#聊天回复一条消息就开一个讨论串) · [看板](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#看板每件事一张卡按项目归档) · [任务](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#任务分派出去的工作各有各的会话)
- [能力、技能、应用和定时任务](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#充分利用-harness-已有的能力) · [模型](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#每个-bot-用自己的模型) · [记忆](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#记忆) · [用量](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#用量)
- [手机 App](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#在手机上用-bots) · [飞书、Telegram、Slack、Discord](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#在飞书telegramslack-或-discord-里给团队发消息) · [GitHub issue](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#从-github-issue-派活)
- [原理](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#原理) · [存储与外发](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#存储与外发) · [限制](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#限制)
- [bot 工具的参数（API.md）](https://github.com/kadaliao/dsh-bots/blob/main/API.md) · [更新日志](https://github.com/kadaliao/dsh-bots/blob/main/CHANGELOG.md)

> **从旧版升级的 Windows bot**：如果升级前关闭了「运行命令与代码」，请在它的「资料 → 能力」里重新关闭一次（或在高级设置里拒绝 `pwsh`）；已有 bot 的拒绝列表不会被自动改写，以免覆盖你单独设置的工具权限。详见[能力与升级说明](https://github.com/kadaliao/dsh-bots/blob/main/docs/guide.md#充分利用-harness-已有的能力)。
