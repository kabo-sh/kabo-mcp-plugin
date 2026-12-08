# MCP 元数据审计（本地注册结果）

本文件由真实 initialize / tools/list 生成；未执行工具，未访问生产，不是目录提交许可。
OAuth 通过 `securitySchemes` 与 `_meta.securitySchemes` 同值声明。下表的 scope=null 表示必须认证但无额外 scope。

| Tool | Scope | Read only | Destructive | Open world | 判定依据 |
| --- | --- | --- | --- | --- | --- |
| get_workspace_context | workspace:read | true | false | false | 只读查询当前已认证用户的 Kabo 工作区概览（账号、用户资料、余额、任务与连接数）。不触发每日任务自动入账、不生成关注中转链接，不写任何数据，不访问第三方外部站点。 |
| get_video_catalog | video | true | false | false | 只读返回内置画风、样片、模型与引擎目录（纯数据，不含祈使指令），不写库、不访问外部站点。 |
| save_video_project | video | false | false | false | Append-Only：新建工程或追加不可变新版本，从不覆写旧版本（可随时按版本回退），所以不是破坏性操作；同幂等键重试返回同一版本。 |
| quote_video_plan | video | true | false | false | 只读按本地价表确定性计算报价并签发绑定版本的票据，不预留、不扣费、不写库。 |
| prepare_video_storyboard | video | false | false | true | 每次执行追加一个新的不可变 checkpoint，不改写已有分镜或版本；同幂等键重试返回同一 checkpoint。起云端任务调用外部视频 / 图像模型供应商，属开放世界（openWorldHint=true）。 |
| render_reviewed_video | video | false | false | true | 从已过审 checkpoint 续跑出片并追加新 checkpoint；已批准的分镜与首帧被固定复用，不改写；同幂等键重试返回同一任务。起云端任务调用外部视频 / 图像模型供应商，属开放世界（openWorldHint=true）。 |
| revise_video_frame | video | false | false | true | 单图精修产出新的候选与新 checkpoint，原 checkpoint 保留可回退，属追加式写入；同幂等键重试不重复执行。起云端任务调用外部视频 / 图像模型供应商，属开放世界（openWorldHint=true）。 |
| retake_video_shot | video | false | false | true | 单镜重拍产出新 checkpoint，原 checkpoint 保留可回退，属追加式写入；同幂等键重试不重复执行。起云端任务调用外部视频 / 图像模型供应商，属开放世界（openWorldHint=true）。 |
| get_video_job | video | true | false | false | 纯只读快照：只读任务状态与已产出的分镜图，不推进取片、不启动任务、不结算、不写库。 |
| cancel_video_job | video | false | true | false | 终止在途任务并丢弃其迟到结果，属不可逆的破坏性操作；重复取消同一任务结果不变（幂等）。 |
| list_video_projects | video | true | false | false | 只读列出当前用户的视频工程，不写库、不访问外部站点。 |
| upload_file | video | false | false | false | 登记上传并签发直传指令或短时效上传页，只新增用户文件，不改写已有数据；每次 page 模式签发新票据，故不幂等。 |
| get_kabo_info | workspace:read | true | false | false | 只读已授权用户的 Kabo 账号与持久化资产；不同步、不生成、不扣 credits、不访问网页 agent。 |
| list_connected_accounts | workspace:read | true | false | false | 只读已授权用户的 Kabo 账号与持久化资产；不同步、不生成、不扣 credits、不访问网页 agent。 |
| get_creator_profile | workspace:read | true | false | false | 只读已授权用户的 Kabo 账号与持久化资产；不同步、不生成、不扣 credits、不访问网页 agent。 |
| get_social_connection | workspace:read | true | false | false | 只读已授权用户的 Kabo 账号与持久化资产；不同步、不生成、不扣 credits、不访问网页 agent。 |
| list_scripts | workspace:read | true | false | false | 只读已授权用户的 Kabo 账号与持久化资产；不同步、不生成、不扣 credits、不访问网页 agent。 |
| get_script | workspace:read | true | false | false | 只读已授权用户的 Kabo 账号与持久化资产；不同步、不生成、不扣 credits、不访问网页 agent。 |
| list_library_videos | workspace:read | true | false | false | 只读已授权用户的 Kabo 账号与持久化资产；不同步、不生成、不扣 credits、不访问网页 agent。 |
| get_library_video | workspace:read | true | false | false | 只读已授权用户的 Kabo 账号与持久化资产；不同步、不生成、不扣 credits、不访问网页 agent。 |
| save_script | workspace:write | false | false | false | 按当前用户保存已有正文，幂等回执与写入同事务；不启动生成或扣 credits。 |
| update_script | workspace:write | false | true | false | 替换用户已有正文；属主、乐观锁及幂等回执防止越权、重放与覆盖较新版本。 |
| connect_public_account | workspace:write | false | true | true | 使用当前用户取数额度核验公开身份并建立观察关系；换绑须携带当前账号与版本。不进行官方 OAuth、不投递分析或同步任务。 |
| update_content_preferences | workspace:write | false | true | false | 改本人对已绑定账号的画像偏好，remove / merge / reset 会去掉已有修改；必填 expected_version，改主打内容另带 basis。重放时版本已变必回 409、不会重复生效，所以不带幂等键（待目录面负责人确认）。不访问第三方、不启动生成、不扣 credits。 |
| get_for_you_videos | workspace:read | false | false | false | 读本人账号已生成的推荐；首次读取把该账号纳入后台每日推荐，没有当日结果时让既有调度生成（平台承担费用、每账号每天至多一次、不扣 credits）。请求内不访问第三方、不调模型。 |
| prepare_creator_profile | workspace:write | false | false | true | 账号还没有可用画像时，经产品复盘用例创建一次账号复盘（与网页同一路径，平台承担费用、不扣 credits）；有在途复盘就复用，24 小时内已结束的不重跑。账号没有赛道时先用创作者给的 niche，否则复用网页诊断分析器从公开内容推断一次（访问公开数据并调一次模型，平台承担；同账号在途复用、失败冷却 24 小时），推断出带目录 id 的赛道才写入。 |
| start_skill_run | data | false | false | false | 宿主声明一次 skill 运行：按 (用户, run_id) 幂等记一笔 Regular credits（价格读价表）。额度用完先拦；开关关闭、内部或审核账号不记。不访问第三方、不改产品数据。 |
| claim_credit_task | workspace:write | false | false | false | 用户要求时领取一条一次性任务的 Regular credits；条件不满足或已领过则不发，账本唯一约束保证重放不重复入账。不领取每日任务。 |
| collect_instagram_trend_candidates | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| enrich_instagram_shortlist | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| collect_youtube_trend_candidates | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| enrich_youtube_shortlist | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| collect_account_history | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| collect_tiktok_video_candidates | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| collect_youtube_recent_videos | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| render_official_pages | data | true | false | true | 读取第三方公开数据；不占账号额度、不创建账号记录（服务端调用审计与证据副本不算）。 |
| collect_video_media | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| analyze_content_video | video | false | false | true | 创建账号拥有的视频分析记录（新分析需有效 Pro 订阅）；同一幂等键重放原分析，不发布或改动源视频。 |
| get_analysis_run | video | true | false | false | 仅查询当前用户持有的已存分析，不启动任务、不读取任意外部地址。 |
| identify_video_song | data | true | false | true | 读取第三方公开数据；不占账号额度、不创建账号记录（服务端调用审计与证据副本不算）。 |
| summarize_video_comments | data | true | false | true | 读取第三方公开数据；不占账号额度、不创建账号记录（服务端调用审计与证据副本不算）。 |
| get_research_capabilities | data | true | false | false | 只读 Kabo 自有状态（任务、制品、快照或目录），不访问第三方、不占额度。 |
| youtube_search_videos | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| youtube_search_channels | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| youtube_get_channel | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| youtube_get_video | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| youtube_list_comments | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| youtube_list_channel_uploads | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| instagram_resolve_profile | data | true | false | true | 读取第三方公开数据；不占账号额度、不创建账号记录（服务端调用审计与证据副本不算）。 |
| instagram_list_posts | data | true | false | true | 读取第三方公开数据；不占账号额度、不创建账号记录（服务端调用审计与证据副本不算）。 |
| instagram_list_reels | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| instagram_search_accounts | data | true | false | true | 读取第三方公开数据；不占账号额度、不创建账号记录（服务端调用审计与证据副本不算）。 |
| instagram_search_profiles | data | true | false | true | 读取第三方公开数据；不占账号额度、不创建账号记录（服务端调用审计与证据副本不算）。 |
| instagram_list_comments | data | true | false | true | 读取第三方公开数据；不占账号额度、不创建账号记录（服务端调用审计与证据副本不算）。 |
| instagram_get_transcript | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| instagram_baseline_search_reels | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| instagram_baseline_search_music | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| tiktok_list_account_posts | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| tiktok_discovery_search_videos | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| tiktok_discovery_search_sounds | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| tiktok_discovery_list_top_contents | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| tiktok_discovery_list_search_insights | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| tiktok_discovery_list_comments | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| tiktok_discovery_list_comment_replies | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| tiktok_discovery_get_search_insight_trend | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| tiktok_search_list_profile_videos | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| tiktok_search_get_video | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| tiktok_search_get_transcript | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| creator_trends_get_instagram_audio_board | data | true | false | false | 只读 Kabo 自有状态（任务、制品、快照或目录），不访问第三方、不占额度。 |
| creator_trends_get_tiktok_sound_board | data | true | false | false | 只读 Kabo 自有状态（任务、制品、快照或目录），不访问第三方、不占额度。 |
| public_video_collect_public_metadata | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| public_video_fetch_transcript | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| public_video_extract_keyframes | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| public_video_measure_media_signals | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| official_page_render_page | data | true | false | true | 读取第三方公开数据；不占账号额度、不创建账号记录（服务端调用审计与证据副本不算）。 |
| lookup_instagram_post | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| lookup_tiktok_video | data | false | false | true | 读取第三方公开数据，并占账号每日取数额度或创建账号拥有的任务/候选集；不修改上游内容。 |
| get_research_data_job | data | true | false | false | 只读当前用户且属于公开取数允许面的已有任务；不提交、重试或取消。 |
| get_research_data_download | data | true | false | false | 按当前用户与公开取数操作白名单读回已存 envelope 并签发短期链接；不访问第三方、不占额度、不改动调用记录。 |
| read_research_data_artifacts | data | true | false | false | 按当前用户、公开取数操作与任务登记的 object_ref 三重校验后读取已有证据。 |

## 未满足项

- 本地元数据不证明生产 OAuth、隔离、删除、Reviewer 账号或 5+3 案例通过。
