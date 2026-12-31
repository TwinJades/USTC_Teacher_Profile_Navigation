# 数据契约

Node 24 ESM，UTF-8 JSON。所有路径相对仓库根。data/teachers/<id>.json 每位一份，id 为 t 加 16 位小写十六进制，首次由可信锚点派生，之后复用。`{id,name,sources:Source[]}`。事实按来源存，不靠姓名合并。Source 的必填字段：`{id,url,kind,title,fetched_at,内容校验值}`，时间 ISO UTC，版本校验数据仅保存在机器清单中。可选 `published_at,source_updated_at,checked_at,status`（ok/error/missing），`facts`、`links`、`courses`。来源 id 为 s 加 16 位十六进制，按 URL 或稳定记录锚点生成。正文只在 .task-work/ 临时留存。名单按人物条目而非全页比较。来源 kind: faculty, college, admissions, personal, lab, icourse, academic, teaching, other。links: `{kind,title,url}[]`，归属证据为所在来源。courses: `{name,code,url,terms:string[]}[]`，code 缺失用空串，不合并缺课号页。facts 所有字段可省略：`names,units,disciplines,directions,titles,roles,emails,phones,offices,education,experience,honors,recruitment,groups,ids` 均为字符串数组，ids 带系统前缀；`birth_year` 整数，`undergraduate` 为明确欢迎本科生的原文字符串。无推断年龄、无照片。招生按年度保留原文，区别资格与名额。

网站视图 `Teacher={id,name,...facts,age_group?:string,links:Link[],sources:Source[],courses:Course[],summary?:Summary,external_summaries?:{url,title,text?,generated_at?,fetched_at}[]}`，links 已含来源自身。列表为同形精简版，省略 sources/courses/summary，附 has_summary、has_courses 布尔值。`data/index.json` 为列表数组，`data/teachers/<id>.json` 为完整视图；详情路径 `teacher/<id>/`。Summary `{overview:string,sections:{title:string,text:string}[],sources:{source_id,url,title,fetched_at,内容校验值,coverage}[],models:{role,model,effort}[],generated_at,verified_at,workflow_version,stale?:boolean}`，正文用 `[1]` 起始的尾注序号，来源按数组顺序。外部总结不得进入分析材料、检索或 Skill 数据。身份冲突不自动发布。

采集器返回行 `{name,source:Source,anchors:string[]}`。anchors 仅可信身份依据（如教师专属规范化页面 URL、`dslx:6`），非共享列表/组页。每人可有多行。采集器用 scripts/lib/web.mjs 导出 `await page(url)` 返回 cheerio 的 `$`，`makeSource({url,kind,title,...}, text, key=url)` 同步返回补齐 id、fetched_at、内容校验值 的来源。`clean($)` 同步返回页面正文字符串（变更 DOM，最后调用）。`absolute(href,base)` 返回绝对 HTTP(S) URL 或空串。
采集器输出的外部总结正文必须附 `permission_url`，没有授权只允许原始入口。没有按教师录入或强制关联的配置文件。

`summary.sources` 保留当版的编号、标题、完整 URL（含原帖锚点）和时间。`summary.audit` 只在核验详情显示。`library` 按页面合并审阅过的链接，比较时忽略协议、跟踪参数、末尾斜杠和普通片段，保留有意义的查询参数。仅经审核确认归属的主页类链接进入导航。查链状态不改写历史引用。原始 `teacher.sources` 仍只包含程序采集的记录。

`teacher.evidence` 是同一档案内可选的事实数组，每项 `{type,text,sources:[{url,title,fetched_at}]}`。只保存从公开页面提取的条目，不存整页。按规范化文本、单一 DOI 或同年长论文标题合并，保留多个出处；不是语义去重。事实和出处变化会使旧概览待复核，单纯刷新时间不会。新任务向作者提供出处 URL，不传本地页面副本。

评分输入包括归档事实、研究方向、荣誉、团队、本科进组说明、经历、未撤回且已确认的课程和有效概览及其分节。`data/card-scores/<id>.json` 单独存储各轮模型判断与输入版本；构建仅展示当前版本。定稿保存后自动评分，也可独立评分。周更不调用模型。
