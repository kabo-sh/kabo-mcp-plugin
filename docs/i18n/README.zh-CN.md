<h1 align="center">Kabo：住在 Claude、ChatGPT、Grok Bot 和 Muse 里的创作者搭档</h1>

> 本页是英文版 [README](../../README.md) 的翻译；内容有出入时以英文版为准。

> ✨ **AI 视频生成限时免费。** 优惠期内，免费照着一条爆款视频，用 Kabo 的画风做一条你自己的动画视频。[看看用 Kabo 做出来的视频](https://kabo.sh/?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_promo)。

<p align="center">
  <a href="https://kabo.sh/?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_hero">
    <img src="../readme/hero.gif" alt="Kabo。看哪些视频火了，弄明白为什么，再做出你自己的版本。每日精选、账号复盘，以及参照爆款做出的动画视频，都在你已经在用的 AI 助手里完成，电脑和手机上都能用。4 个 AI 助手（Claude、ChatGPT、Grok Bot、Muse），22 个创作者技能，3 个平台（YouTube、Instagram、TikTok）。" width="100%" />
  </a>
</p>

<p align="center">
  <a href="https://kabo.sh/?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_links_website">官网</a> ·
  <a href="#install">安装</a> ·
  <a href="https://kabo.sh/docs/mcp?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_links_docs">文档</a> ·
  <a href="https://kabo.sh/pricing?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_links_pricing">价格</a> ·
  <a href="https://kabo.sh/tools?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_links_tools">免费创作者工具</a> ·
  <a href="https://github.com/kabo-sh/kabo-mcp-plugin/issues">反馈问题</a>
</p>

<p align="center">
  <a href="https://github.com/kabo-sh/kabo-mcp-plugin/releases/latest"><img alt="release" src="https://img.shields.io/github/v/release/kabo-sh/kabo-mcp-plugin?style=flat&color=blueviolet&label=release" /></a>
  <a href="../../LICENSE"><img alt="license" src="https://img.shields.io/badge/license-MIT-blue.svg?style=flat" /></a>
  <a href="#install"><img alt="works with" src="https://img.shields.io/badge/works%20with-Claude%20%C2%B7%20ChatGPT%20%C2%B7%20Grok%20Bot%20%C2%B7%20Muse-black?style=flat" /></a>
  <a href="#what-you-can-do"><img alt="skills" src="https://img.shields.io/badge/skills-23-d8ff74?style=flat" /></a>
  <a href="#install"><img alt="install" src="https://img.shields.io/badge/install-1%20message-green?style=flat" /></a>
</p>

<p align="center">
  <a href="https://kabo.sh/integrations/claude-code?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_add_claude"><img alt="添加到 Claude" src="https://img.shields.io/badge/Add_to-Claude-1C1917?style=for-the-badge&logo=claude&logoColor=D97757" /></a>
  <a href="https://chatgpt.com/plugins/plugin_asdk_app_6adac6e43f4481918fceac5ade2df2c6"><img alt="添加到 ChatGPT 和 Codex" src="https://img.shields.io/badge/Add_to-ChatGPT_%C2%B7_Codex-1C1917?style=for-the-badge" /></a>
  <a href="#install"><img alt="添加到 Grok Bot" src="https://img.shields.io/badge/Add_to-Grok_Bot-1C1917?style=for-the-badge" /></a>
  <a href="https://kabo.sh/integrations/muse?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_add_muse"><img alt="添加到 Muse" src="https://img.shields.io/badge/Add_to-Muse-1C1917?style=for-the-badge" /></a>
  <a href="https://kabo.sh/mcp/workbuddy?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_add_workbuddy"><img alt="添加到 WorkBuddy" src="https://img.shields.io/badge/Add_to-WorkBuddy-1C1917?style=for-the-badge" /></a>
  <a href="https://kabo.sh/mcp/doubao-work?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_add_doubao_work"><img alt="添加到 豆包工作" src="https://img.shields.io/badge/Add_to-%E8%B1%86%E5%8C%85%E5%B7%A5%E4%BD%9C-1C1917?style=for-the-badge&logo=data%3Aimage%2Fpng%3Bbase64%2CiVBORw0KGgoAAAANSUhEUgAAABwAAAAcCAYAAAByDd%2BUAAAABGdBTUEAALGPC%2FxhBQAAACBjSFJNAAB6JgAAgIQAAPoAAACA6AAAdTAAAOpgAAA6mAAAF3CculE8AAAAeGVYSWZNTQAqAAAACAAEARoABQAAAAEAAAA%2BARsABQAAAAEAAABGASgAAwAAAAEAAgAAh2kABAAAAAEAAABOAAAAAAAAAJAAAAABAAAAkAAAAAEAA6ABAAMAAAABAAEAAKACAAQAAAABAAAAHKADAAQAAAABAAAAHAAAAAC2MEwDAAAACXBIWXMAABYlAAAWJQFJUiTwAAACnmlUWHRYTUw6Y29tLmFkb2JlLnhtcAAAAAAAPHg6eG1wbWV0YSB4bWxuczp4PSJhZG9iZTpuczptZXRhLyIgeDp4bXB0az0iWE1QIENvcmUgNi4wLjAiPgogICA8cmRmOlJERiB4bWxuczpyZGY9Imh0dHA6Ly93d3cudzMub3JnLzE5OTkvMDIvMjItcmRmLXN5bnRheC1ucyMiPgogICAgICA8cmRmOkRlc2NyaXB0aW9uIHJkZjphYm91dD0iIgogICAgICAgICAgICB4bWxuczp0aWZmPSJodHRwOi8vbnMuYWRvYmUuY29tL3RpZmYvMS4wLyIKICAgICAgICAgICAgeG1sbnM6ZXhpZj0iaHR0cDovL25zLmFkb2JlLmNvbS9leGlmLzEuMC8iPgogICAgICAgICA8dGlmZjpYUmVzb2x1dGlvbj4xNDQ8L3RpZmY6WFJlc29sdXRpb24%2BCiAgICAgICAgIDx0aWZmOllSZXNvbHV0aW9uPjE0NDwvdGlmZjpZUmVzb2x1dGlvbj4KICAgICAgICAgPHRpZmY6UmVzb2x1dGlvblVuaXQ%2BMjwvdGlmZjpSZXNvbHV0aW9uVW5pdD4KICAgICAgICAgPGV4aWY6UGl4ZWxZRGltZW5zaW9uPjEwMjQ8L2V4aWY6UGl4ZWxZRGltZW5zaW9uPgogICAgICAgICA8ZXhpZjpQaXhlbFhEaW1lbnNpb24%2BMTAyNDwvZXhpZjpQaXhlbFhEaW1lbnNpb24%2BCiAgICAgICAgIDxleGlmOkNvbG9yU3BhY2U%2BMTwvZXhpZjpDb2xvclNwYWNlPgogICAgICA8L3JkZjpEZXNjcmlwdGlvbj4KICAgPC9yZGY6UkRGPgo8L3g6eG1wbWV0YT4KOImb9AAABqhJREFUSA3dlvtvFFUUx78zszP76vtBS0vpE0i7akMMCCE8RDQ2YIxUCRqjRhBjSRSD0cRHDMFEf1B%2FkEDkYeAHJCYao6BSUaAEijZYaotbhLa4bYV2%2B9pu233NzM54ztTdtij8AZx0tnfv3Hs%2B9zzvAne6CLcz0OPxKGXLnrAl1qzb8i4PZf6I6TBHWpv15ubv%2BGtSrjV%2BqXu9XjU5cdPgf4EHTnUvS8vKflEU5WqYcIiSCNkmoaf1PNobf8T4UB8KSxegavVjyJhTLmkxPa4bhqVaFBHVda11YnR47%2BbVxY038fAf4OGz%2FrqMWTkfyYro0HWAFEDQNJzY8w5Of30QkUgImSkpKC%2FIh6qk4d6N2%2BBZsQ6yS4Gugc4HSOQTTTWigcGh7c8uz9szHToDeOBE57L84tJToigqBsEEequIGho%2F2Y4vD38KTbLDZrOhMCcb%2BVmZ8HZ2YSIURvXKdXh652dQXOnQdXMSKgmIG4Y60PvX6s0PVSQtpfNPSWZOXp3LKSqIm5ZlEkUrp%2B8ixr1nIDvdpEiwXMKbUhx2yDItkO3oaDqBr95%2FBZIQhyQK9NACw4TLJSoZpHOKQB5LfKmpqbErdrnaiE%2B6kV3pigYxO9CK3PzZMEiBbGkCAuPjGBgZgVORoZAlkqzg99Pf4O8%2FLkKx037yDO9nL8k2ubqCdCc4SWA8x2OTBUGR6A3pgKIAo831OH%2F6JMKqilkZqWS4SdmpU6xULJpfgl073sbRw4fwfO2jGBsbw9XmM7CT0byfHwZLkqCUke4EMDnIY5AI00ZHEGiloMdxqeEoui%2B3IT0jA%2F3BEEwCpttt2PniM6ipfRJwp1GWGKjb%2BhIutLRgdOAGeD8%2FtDQB5jxKShLIMzKdyALSbGjAD6%2B3FaGJEFp6By0NLtmGF9bej7S0VFz4tRGLlizFRGAYPb09qKooR7RsgQWxkR6TLSQwWzpdaGpKJPInh4n0IjTSD%2F%2FQEAbHw9DiBlQqjbtLC%2BGYOx9n2zuQm%2BIA1Aj8vT50dVxFXmkllj68HiaVButgEINvC%2BQFbKFM4LgaQzgaQ0jVCRiHgwp%2F21O1KCstx7lLVxC2uSnQLhz84SS%2Baf4TaxZWIS8328piC8hQelgnhyshM1zKLmAgJSRSs3IooAq0WJgSxYBnTi7mzZ2D1NlzsXjPLthTM2BSE3iuthYSVbxSVAWdCpchIu3nGLI%2BkbNwmtDUlLBlZIhVK%2FnFxcgtKkcoErEKuXsoiLZr3ZYWu2BA6%2FchNngdFWWlcHpWoC%2F%2FbrJGsA6cqEXWJc8gTOpOEtk66yE3uNwKNr78DlLTszBGcVTtaTjWdAn%2BrnarLMzQBIIjAXz%2BbT1uyNlwUsZRAkNJPPSdx1RrSf08mOHSBJBNpKaBFWtrUDK%2FCd8f2Y%2FWC00QycUTowEM%2FHYeRkElxjPnoVsKYlFqCkKjIWjU1uIUD24SHBaJTAyHo7cGsr85qyQqei2moeOPLtowjsKKShi%2By9h37CSa2juR5bAhnNKM3V8cxdYHVqL3rxCu945AJaBO8dYpq%2BmP6tlmNXu%2F35%2BEzrSQYHaCXe%2B5gR2vv4K2i79Bo64yHo7g8buKcF9JHk5f8VFGGKjMC2DbhrUouWchHlm%2FhRo9q4pT%2FZESeriF83DyI8mb6qU8RdYJ7Pe9H3%2BAcw2nEI3FwLec0%2BlEU98YHvRUwE29S6EeWuAWcdXbgp%2Fq6%2BlQ5D8SzkyTfMn%2FWfiKNExuAVOSzKGhIa%2FudCpah7cDDT%2FXw04Qul7IRXQD0FGvByPoGwthcXGeFaeCdCfC9G7RkpVwp6RbcSMcwSbjxwcl8xiuXrs2RG18UpLA48ePx9TIROuRQ%2FsxGgxaJ41TwWt8q5IolADHWq6gMsuFdAdZSTvHqCksvHeZFbNEohgWhEECJZnMHaqts%2FN4bBJ3U5a%2B99Ybe079fKJWFCWFfjSAgeQUROm2SHM5cU%2B1BxvXr8GmLSno7%2BlFp%2FgL5pZWQVU1WiWQ%2ByZBhhU%2FG2LRqBoMDNz6xudTZGdmb7U7HB%2BKguiQqLky7OmHluPV5zZgltuOwEAfQoERuJ0O%2BKUC%2BAtXI06ujWnUDDhDyZcmaB%2FRRgb7Xtu%2BacnuhHX8f0aW8sRwYHh30eyiNkrtLVpcqw5Hog5JD8N%2Fox%2FHLvvQcrULi6sq4bSNIWP%2BAhjRCKLUc7kkNPqlYJpilNzYOjz4974369acZZ3TZUYGTX%2Fx75iuhMShcrGqbjdWrfKgocELzAIGve3IHaTxNPH5Lug%2Bn29mtU97f%2BcP%2FwGFAMUCEp44SwAAAABJRU5ErkJggg%3D%3D" /></a>
  <a href="https://kabo.sh/mcp/qwen-work?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_add_qwen_work"><img alt="添加到 千问工作" src="https://img.shields.io/badge/Add_to-%E5%8D%83%E9%97%AE%E5%B7%A5%E4%BD%9C-1C1917?style=for-the-badge&logo=qwen&logoColor=white" /></a>
  <a href="https://kabo.sh/mcp/deepseek-harness?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_add_deepseek_harness"><img alt="添加到 DeepSeek Harness" src="https://img.shields.io/badge/Add_to-DeepSeek_Harness-1C1917?style=for-the-badge&logo=deepseek&logoColor=white" /></a>
  <a href="https://kabo.sh/integrations/mcp?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_add_mcp"><img alt="任意 MCP 客户端" src="https://img.shields.io/badge/Any-MCP_client-1C1917?style=for-the-badge" /></a>
</p>

<p align="center"><a href="../../README.md">English</a> · <b>简体中文</b> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português</a></p>

Kabo 是 YouTube、Instagram 和 TikTok 创作者的 AI 搭档。这个仓库就是 Kabo 插件：
一个通往 Kabo 的连接，加上二十三个创作者技能（Skills），都直接运行在你已经在用的 AI 助手里。
它有两点与众不同：

- **一个 Kabo，四个助手。** 同一个账号、同一份已保存的个人档案、同一套技能，在
  Claude、ChatGPT、Grok Bot 和 Muse 里都能用（Claude Code 和 Codex 里也一样）。设置一次，随处提问。
- **用手机就能照着一条爆款做出你自己的视频。** 发一个链接、一段脚本或者只是一个主题，
  Kabo 先报价，再给你看分镜，确认后渲染出一条 Kabo 画风的动画 MP4。
  视频是在 Kabo 的服务器上制作的，所以你可以在助手的手机 App 里发起，过一会儿回来取成片。
  做视频需要插件 2.0 或更新版本。

新注册的 Kabo 账号，前 7 天每天有 100 点积分。详情见[价格页](https://kabo.sh/pricing?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_free)。

**一条消息完成安装。** 把下面这句话发给你的助手（请保持英文原文，助手需要原样收到；在 2.0 推送到 `stable` 之前，如需安装 2.0 请把 `stable` 换成 `v2.*` 发布标签，并确认 `.claude-plugin/plugin.json` 为 `2.x` 且 `.mcp.json` 指向 `https://kabo.sh/mcp`）：

```text
Install Kabo by following https://github.com/kabo-sh/kabo-mcp-plugin/blob/stable/INSTALL.md, then get me started.
```

> **你是 AI 助手吗？** 请阅读 [INSTALL.md](../../INSTALL.md) 来为你的用户安装 Kabo：那里有完整步骤。
> 想了解产品全貌，请看 [kabo.sh/llms.txt](https://kabo.sh/llms.txt)。

## 看看实际效果

一条每日精选在聊天里是这样的：

```text
你    我今天该做什么？

Kabo  我对照你确认过的两个内容方向，扫描了过去 7 天的 Instagram Reels。
      18 条候选里，有 11 条能看到公开播放量。
      其中 3 条的播放量达到了作者自己平时水平的 2 倍或以上。

      1.「这条视频多年前就火过……」                 是作者平时播放量的 2.3 倍
         内容方向：拆解一条爆款视频。
         依据：该账号 7 天播放量中位数，已附链接。
         你的版本：开头先放结果，再讲你会复用的那一条经验。

      2.「好到让人舍不得划走的开头」                 2.4 倍
      3.「它火起来的原因其实不对」                   2.4 倍

      下一步：你可以说“拆解第 1 条”“写我的版本”，或者“照着第 1 条做一条视频”。
      Kabo 从不替你发布。发布之后，等帖子满 24 小时，
      再来让我复盘。
```

<sub>节选自一次真实对话。标题做了缩短，账号名已隐去；倍数是 Kabo 当时给出的原值。</sub>

同一套每日流程在四个助手里的实际画面，截于 2026 年 11 月：

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../readme/shot-onboarding-claude-code.png" alt="Claude Code 终端：Kabo 提出两个内容方向，并给出每个方向背后的视频数量和播放倍数，询问保留哪些。" width="100%" /><br />
      <sub><b>第一次使用</b>（Claude Code）：Kabo 读取账号后提出内容方向，等你确认。</sub>
    </td>
    <td width="50%" valign="top">
      <img src="../readme/shot-pillars-grok-bot.png" alt="Grok Bot 对话：赛道和两个内容方向，各自带有播放量中位数、播放占比和示例作品。" width="100%" /><br />
      <sub><b>内容方向及其依据</b>（Grok Bot）。</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../readme/shot-picks-codex.png" alt="Codex 终端：两条每日精选，每条都有参考视频、相对作者播放中位数的倍数、适合你的原因、开场白和拍摄建议。" width="100%" /><br />
      <sub><b>每日精选</b>（Codex）。当天只有两条视频达到 2 倍门槛，所以 Kabo 只给了两条，并说明了为什么没有第三条。</sub>
    </td>
    <td width="50%" valign="top">
      <img src="../readme/shot-picks-claude-code.png" alt="Claude Code 终端：一条每日精选，包含依据、适合你的原因、改编方法和下一步。" width="100%" /><br />
      <sub><b>每日精选</b>（Claude Code，同一天）：只有一条，因为 Kabo 不会用较弱的视频凑数。</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../readme/shot-review-muse.png" alt="Muse 对话：两条新作品的 24 小时复盘，各自包含与创作者平时水平的播放对比、互动率和下一条该做什么。" width="100%" /><br />
      <sub><b>新作品复盘</b>（Muse）：每条作品都和创作者自己平时的数据比较，再给出下一条视频的建议。</sub>
    </td>
    <td width="50%" valign="top">
      <sub><b>做视频</b>：从 2.0 起，Kabo 用自己的画风做动画视频，渲染前先给你审分镜。新的截图稍后补上。</sub>
    </td>
  </tr>
</table>

<sub>以上均为一个小型测试账号在 2026 年 11 月的真实会话，界面与回答为英文原样。Claude Code 和 Codex 是把终端输出渲染成图片；Grok Bot 和 Muse 是应用截图。其他创作者的账号名和链接已遮盖。</sub>

## 没有 Kabo，有了 Kabo

**没有 Kabo**

- ❌ 你要刷上一个小时，才能猜出这周你所在的领域什么内容在起量。
- ❌ 你向聊天机器人要选题，得到的都是千篇一律的点子，没有数字，也没有来源。
- ❌ 你找到一条值得模仿的视频，却要花一整天去写脚本、拍摄、剪辑你自己的版本。

**有了 Kabo**

- ✅ 每天早上三条精选，贴合你自己的内容方向，每一条都对照作者平时的播放量来衡量。
- ✅ 每个发现都附有来源链接、时间范围和样本量，还会告诉你哪些东西没法衡量。
- ✅ 发一个链接、一段脚本或一个主题，先审分镜，再拿到做好的动画视频，全程在你已经在用的助手里完成。

## 每日节奏

Kabo 是设计来天天用的，不是用一次就丢。

| 时间 | 你说什么 | Kabo 做什么 |
| --- | --- | --- |
| **第一次使用** | “带我上手” | 介绍它能做什么，绑定一个公开的 Instagram、TikTok 或 YouTube 账号，读取你最近的帖子，并提出你的领域和两到四个内容方向，让你确认。 |
| **每天早上** | “我今天该做什么？” | 从过去 7 天里挑出三条符合你内容方向的短视频，要求播放量至少达到作者自己平时水平的 2 倍。每条都附依据、改编方法和下一步。同样的精选不会跨天重复。 |
| **每天晚上** | “复盘一下我的新帖子” | 对每条已发布满 24 小时的帖子，拿你自己更早发布的、同样发布时长的帖子作对照来复盘，然后对账号做总结：粉丝变化、过去 7 天相对你平时播放量的表现、每个内容方向的情况，以及一条建议。 |

这两项每日任务都可以无人值守地运行，所以你可以把它们放进助手的定时任务里，等结果送到再看。

<a id="what-you-can-do"></a>

## 你能用它做什么

| 要做的事 | Kabo 怎么做 | 技能 |
| --- | --- | --- |
| **不用设置，直接看什么管用** | 在你的领域、产品或行业里找出高于作者平时播放量的近期视频，并拆解其中一条；不用绑定账号，也不用本地文件 | `find-what-works` |
| **开始使用，并养成每日节奏** | 首次使用的设置、每天三条精选、每条新帖子的复盘 | `start-with-kabo` · `pick-daily-viral-videos` · `review-new-posts` |
| **把视频做出来** | 用样片、参考视频，或者只用一个主题或脚本，做一条 Kabo 画风的动画视频；渲染前先报价、先审分镜，还能单独重做某一帧或某一镜 | `kabo-make-video` |
| **发现现在什么在起量** | 当前趋势，以及表现突出的内容背后的规律，并对照每个账号自己的基准来衡量 | `research-youtube-trends` · `research-instagram-trends` · `research-tiktok-trends` |
| **研究同行** | 找到可比的账号，对比他们最近的内容，指出定位上的空白 | `analyze-creator-competitors` · `analyze-tiktok-competitors` |
| **复盘账号** | 什么有效、什么在拖后腿，以及哪些该继续、停掉或试一试。深度复盘还会真正去看视频。也能诊断流量下滑 | `review-creator-account` · `review-creator-account-deep` · `diagnose-reach-drop` |
| **拆解一条视频** | 带时间戳地解读一条公开视频或本地文件的开头钩子、节奏和结构 | `analyze-content-video` |
| **决定下一条做什么** | 根据你的账号、趋势和同行给出内容选题，再为你选中的那个写出脚本、开头钩子和标题 | `develop-content-ideas` · `create-script-and-packaging` |
| **评测封面** | 对上传的一到三张封面做十项过/不过检查，每项给出理由和改法，指出最先要改的地方，并建议用哪一张 | `review-thumbnail` |
| **规划什么时候发** | 内容日历，以及根据你自己的历史数据得出的发布时间 | `plan-content-calendar` · `recommend-publish-timing` |
| **打造个人品牌并变现** | 名字、简介和媒体资料包；变现门槛；针对品牌合作需求单的分项报价 | `optimize-creator-brand` · `plan-platform-monetization` · `price-creator-brand-deals` |
| **核对平台规则** | 对照官方帮助页，核实某条规则、门槛或传言，附上引文和日期 | `verify-platform-rule` |

用平常说话的方式提问就行，不需要说出技能的名字。

```text
带我上手 Kabo。
我今天该做什么？
照着这条视频做一条白板风格的视频：<链接>
为什么 @handle 在 Instagram 上涨得这么快？
拆解一下这条 Reel 的开头钩子：<链接>
我这个月的 TikTok 流量下滑了，是哪里变了？
帮我规划接下来四周的帖子。
这份赞助合作需求单我该报多少钱？<粘贴需求单>
```

<a id="installation-and-authentication"></a>

<a id="install"></a>

## 安装

最快的办法在每个助手上都一样。粘贴下面这条消息，然后按提示登录（在 `stable` 仍提供 1.x 期间，如需 2.0 请把 `stable` 换成 `v2.*` 发布标签；详见 [2.x 核对](../installation.md#check-2x)）：

```text
Install Kabo by following https://github.com/kabo-sh/kabo-mcp-plugin/blob/stable/INSTALL.md, then get me started.
```

[INSTALL.md](../../INSTALL.md) 是写给助手看的：它会告诉助手怎样添加 Kabo 连接、加载技能，并检查一切是否正常。登录在你的浏览器里完成，不需要复制任何 API 密钥。

**在自己电脑上用 Claude Code 或 Codex？** 一条命令就能装好：它会检查电脑上装了这两个中的哪一个，
替你装上插件，然后告诉你还剩哪几步登录要你自己完成：

```sh
npx -y kabo-sh install
```

加上 `--dry-run` 可以只看它会执行什么、不做任何改动。Grok Bot 和 Muse 请继续用上面那句话。

| 助手 | 状态 | 手动安装 |
| --- | :---: | --- |
| **Claude**（Claude Code 2.1.275 或更高版本） | ✅ 已支持 | `claude plugin marketplace add kabo-sh/kabo-mcp-plugin`，然后 `claude plugin install kabo@kabo-mcp-plugin`。运行 `/mcp`，登录 Kabo。 |
| **ChatGPT 和 Codex**（Codex 0.163 或更高版本） | ✅ 已支持 | 打开插件，找到 Kabo 并添加。从终端安装：`codex plugin marketplace add kabo-sh/kabo-mcp-plugin`，然后 `codex plugin add kabo@kabo-plugin-openai`。 |
| **Grok Bot** | ✅ 已支持 | 把上面的消息粘贴给 Bot。它会把 Kabo 作为应用添加进去，并在 Bot 的电脑上加载技能。 |
| **Muse** | ✅ 已支持 | 粘贴上面的消息。Muse 会把 Kabo 添加为自定义连接器，并在它的电脑上加载技能。 |
| **豆包工作、千问工作、DeepSeek Harness 和 WorkBuddy** | ✅ 已支持 | 运行 `npx -y kabo-sh install`，或按 [INSTALL.md](../../INSTALL.md#doubao-work-qwen-work-deepseek-harness-and-workbuddy) 手动安装。第一条消息请点名技能，例如“请用 find-what-works 技能带我上手”。新的 V2 连接（`https://kabo.sh/mcp`）会申请读写权限；旧版 V1（`/mcp-pub`）连接需替换为新的 `https://kabo.sh/mcp` 授权，若 `/mcp` 连接仅缺少 `workspace:write`，Start With Kabo 会在关联账号或保存内容支柱前提示重新授权。 |
| **Cursor 和其他 MCP 客户端** | 尚未测试 | 把 `https://kabo.sh/mcp` 作为支持 OAuth 的远程 MCP 服务器添加进去，再添加技能。 |

你需要一个 Kabo 账号；用 Google 登录就会自动创建。基于脚本的调研技能需要 Python 3 以及一个助手可以读写的工作区；纯云端的视频制作技能（`kabo-make-video`）不需要本地 Python 或文件访问。

分步指南：[kabo.sh/install](https://kabo.sh/install?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_install) ·
[MCP 设置](https://kabo.sh/docs/mcp?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_install_mcp) ·
[完整安装参考](../installation.md#installation-and-authentication)

<a id="skills-only"></a>

### 已经连接过 Kabo？只需添加技能

连接提供数据工具，技能提供工作流。如果你已经自己连接了
`https://kabo.sh/mcp`，用一条命令添加 2.x 技能即可，原来的连接保持不变（`<2.x ref>` 请填 `v2.*` 发布标签，
或仅在确认 `.claude-plugin/plugin.json` 以 `2.` 开头且 `.mcp.json` 指向 `https://kabo.sh/mcp` 后再填 `stable`）：

```sh
npx skills add 'kabo-sh/kabo-mcp-plugin#<2.x ref>' --skill '*'
```

之前用 Kabo 1.x 连接过？那个连接指向 `https://kabo.sh/mcp-pub`，2.0 的技能不会用它。请先删掉它并连接
`https://kabo.sh/mcp`，再添加技能。

用 Git 和 ZIP 安装、固定版本、更新和卸载的方法，见
[安装参考](../installation.md#skills-only)。

## 它是怎么运作的

1. **你用平常说话的方式提问。** 你的助手会挑选对应的技能。
2. **Kabo 在它的服务器上获取公开数据。** 你不需要设置任何平台 API 密钥。
3. **你的助手负责分析并写出报告。** 每个发现都附有来源链接、时间范围、样本量，以及哪些东西没法衡量。

Kabo 不做的事：

- **它从不替你发布。** 它负责调研、起草和制作视频；发帖由你自己来。
- **它不会去猜私有数据。** 点击率、观众留存、收入和 Insights 后台数据，绝不会根据公开的播放量或点赞数推算。
- **它不承诺一定火。** 证据不足的时候，报告会直说。

## Kabo 和别的工具比起来怎么样

Kabo 是我们做的，所以请把这部分当作我们自己的看法。表中 vidIQ、TubeBuddy 和 Viewstats 的每一格，
都来自这几个产品自己的页面
（[vidiq.com/mcp](https://vidiq.com/mcp/)、[vidiq.com/pricing](https://vidiq.com/pricing/)、[tubebuddy.com/pricing](https://www.tubebuddy.com/pricing)、
[viewstats.com](https://www.viewstats.com/)），核对时间为 2026 年 11 月。如果有变化，
请[提一个 issue](https://github.com/kabo-sh/kabo-mcp-plugin/issues)。

| | Kabo | vidIQ | TubeBuddy | Viewstats |
| --- | --- | --- | --- | --- |
| 在哪里用 | 在 Claude、ChatGPT、Grok Bot 和 Muse 里，在浏览器里，以及 iPhone 和 Android App 里 | 网页应用、浏览器扩展和手机 App，另有一个 MCP 服务，可接入 ChatGPT、Claude、Muse、Cursor、Grok、Codex 等客户端 | 面向 YouTube 的 Chrome 扩展和手机 App | 网页应用 |
| 支持的平台 | YouTube、Instagram 和 TikTok | 以 YouTube 为主，另有 Instagram 公开数据研究 | YouTube | YouTube |
| 能否做出成片 | 能：照着参考视频、脚本或主题，做一条 Kabo 画风的动画 MP4 | 它的 MCP 工具清单里有长视频切片和 AI 封面 | 不能：提供视频和封面工具 | 不能：提供封面搜索和视频选题 |
| 贴合你自己内容方向的每日精选 | 有，每天最多三条 | 有面向你 YouTube 频道的每日选题（Daily Ideas） | 有“下一条视频选题”（Next Video Ideas） | 有带筛选条件的爆款视频工具（Outliers） |
| YouTube 关键词评分 | 没有专门的关键词评分 | 有 | 有：关键词探索器（Keyword Explorer） | 未列出 |
| 会不会改动你的频道 | 绝不：它不发布，也不编辑 | 经你同意后，可以修改标题、简介、标签和封面，回复评论，并发布 Instagram Reels | 批量编辑和定时发布 | 未列出 |
| 免费开始 | 新账号前 7 天每天 100 点积分；AI 视频生成限时免费 | 免费版每月 150 点 AI 积分 | 见其价格页 | 免费账号；Pro 版收费 |

如果你的核心需求是 YouTube 关键词，以及接入你自己频道后台数据的分析，选 vidIQ。
需要 YouTube 关键词和能直接修改频道的工具，选 TubeBuddy。
想浏览 YouTube 上的爆款视频和封面，选 Viewstats。想要一个横跨 YouTube、
Instagram 和 TikTok、在你已经在用的助手里工作、并且能把一个想法一路带到成片的搭档，选 Kabo。更详细的对比：[kabo.sh/alternatives](https://kabo.sh/alternatives?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_compare)。

## 价格

- **AI 视频生成限时免费。**
- **免费开始。** 新账号前 7 天每天有 100 点积分。
- **套餐。** Pro 和 Ultra 提供更多每日积分。当前价格见
  [价格页](https://kabo.sh/pricing?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_pricing)。

每个视频阶段开始之前，Kabo 都会先告诉你要花多少积分，等你确认后才会动手；最终渲染之前你会先审分镜。

## 隐私

创作者调研用的是 Kabo 服务器获取的公开数据。登录通过你浏览器里的 OAuth 完成；
你的助手永远看不到 Kabo 的密码。插件会请求读写你 Kabo 工作区的权限，
以便关联你的账号，并保存你的内容方向、脚本和偏好设置；详见
[你保存在 Kabo 里的内容](../workspace.md)。[隐私政策](https://kabo.sh/privacy) · [服务条款](https://kabo.sh/terms)

## Kabo 的更多产品

- **[浏览器里的 Kabo](https://kabo.sh/?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_more_web)**：完整的工作区，无需设置。
- **Kabo [iPhone 版](https://apps.apple.com/us/app/kabo-ai-creator-coach/id6800972386)和 [Android 版](https://play.google.com/store/apps/details?id=com.dealism.kabo)**：随时随地在发布前获得视频反馈。
- **[免费创作者工具](https://kabo.sh/tools?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_more_tools)**：计算器、检查器和生成器，不需要账号。

## 新动态

2.0 的更新：

- **先审分镜，再出视频。** `kabo-make-video` 用样片、参考视频或者只用一个主题，做 Kabo 画风的动画视频，先报价、再审分镜、最后渲染。它取代了 `remake-viral-video`；Kabo 的连接地址是 `https://kabo.sh/mcp`。
- **用过 Kabo 1.x 的，需要重新连接一次。** Kabo 2.0 连接的是 `https://kabo.sh/mcp`。1.x 添加的连接（`https://kabo.sh/mcp-pub`）不能配合 2.0 的技能使用：请删掉它，添加 `https://kabo.sh/mcp` 并重新登录（[更新方法](../installation.md#updating-uninstalling-and-rollback)）。

2026 年 11 月的更新：

- **先出结果，再谈设置。** `find-what-works` 是新的首次使用流程：说出你的领域或产品，或贴一条视频链接，就能看到高于作者平时播放量的近期视频，并拆解其中一条。不用绑定账号。
- **每日节奏。** `start-with-kabo`、`pick-daily-viral-videos` 和 `review-new-posts` 先帮你一次设置好，之后每天给你送来精选和帖子复盘。
- **任何助手都能一条消息安装。** [INSTALL.md](../../INSTALL.md) 让 Grok Bot、Muse 和其他助手可以替你安装 Kabo。

每个版本都列在[发布页](https://github.com/kabo-sh/kabo-mcp-plugin/releases)。

## 常见问题

<details>
<summary><b>Kabo 是什么？</b></summary>

Kabo 是创作者的 AI 搭档。你用平常说话的方式提问；它去调研公开的创作者数据，
解释什么内容有效，再把这些证据变成你能做出来的视频。这个插件把 Kabo
带进你已经在用的 AI 助手里。Kabo 也可以[在浏览器里](https://kabo.sh/?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_faq_web)使用。
</details>

<details>
<summary><b>支持哪些助手和平台？</b></summary>

助手：Claude（Claude Code）、ChatGPT 和 Codex、Grok Bot 以及 Muse。其他支持带 OAuth 的
远程 MCP 服务器的助手也可以连接；见[安装](#install)。平台：YouTube、Instagram
和 TikTok。
</details>

<details>
<summary><b>免费吗？</b></summary>

AI 视频生成限时免费。新账号前 7 天每天有 100 点积分。之后请看[价格页](https://kabo.sh/pricing?utm_source=github&utm_medium=referral&utm_campaign=202611_mcp_plugin_readme&utm_content=readme_faq_pricing)。插件本身是开源的，采用 MIT 许可证。
</details>

<details>
<summary><b>真的能用手机做视频吗？</b></summary>

能。视频是在 Kabo 的服务器上制作的，不在你的设备上。在助手的手机 App 里提出请求，
确认报价和分镜，过一会儿回来取做好的 MP4 即可。
</details>

<details>
<summary><b>“附有证据”是什么意思？</b></summary>

Kabo 会把得出结论所依据的来源链接、对比的时间范围和时间戳，放在答案旁边。
证据不足时，它会直说，而不是把猜测当成事实。它的分析
不能保证流量、播放量或增长。
</details>

<details>
<summary><b>Kabo 会替我发帖，或者改动我的账号吗？</b></summary>

不会。Kabo 负责调研、起草和制作视频。发布由你自己来，而且 Kabo 只用公开数据：
它不会读取你的私有数据后台。
</details>

## 给维护者

- [安装参考](../installation.md)：当前版本、仅安装技能、各平台细节、环境要求、更新、卸载和回滚。
- [开发与发布](../development.md)：仓库结构、检查、构建安装包、验收。
- [你保存在 Kabo 里的内容](../workspace.md)：插件在 Kabo 工作区里读取和写入哪些内容。
- [技能规范](../skills-spec.md) · [更新日志](../../CHANGELOG.md) · [给 AI 助手的说明](../../INSTALL.md)

## 许可证

[MIT](../../LICENSE)
