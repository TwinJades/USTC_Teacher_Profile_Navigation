# 数据契约

Node 24 ESM，UTF-8 JSON。所有路径相对仓库根。data/teachers/<id>.json 每位一份，id 为 t 加 16 位小写十六进制，首次由可信锚点派生，之后复用。`{id,name,sources:Source[]}`。事实按来源存，不靠姓名合并。Source 的必填字段：`{id,url,kind,title,fetched_at,内容校验值}`，时间 ISO UTC，版本校验数据仅保存在机器清单中。可选 `published_at,source_updated_at,checked_at,status`（ok/error/missing），`facts`、`links`、`courses`。来源 id 为 s 加 16 位十六进制，按 URL 或稳定记录锚点生成。正文只在 .task-work/ 临时留存。名单按人物条目而非全页比较。来源 kind: faculty, college, admissions, personal, lab, icourse, academic, teaching, other。links: `{kind,title,url}[]`，归属证据为所在来源。courses: `{name,code,url,terms:string[]}[]`，code 缺失用空串，不合并缺课号页。facts 所有字段可省略：`names,units,disciplines,directions,titles,roles,emails,phones,offices,education,experience,honors,recruitment,groups,ids` 均为字符串数组，ids 带系统前缀；`birth_year` 整数，`undergraduate` 为明确欢迎本科生的原文字符串。无推断年龄、无照片。招生按年度保留原文，区别资格与名额。

网站视图 `Teacher={id,name,...facts,age_group?:string,links:Link[],sources:Source[],courses:Course[],summary?:Summary,external_summaries?:{url,title,text?,generated_at?,fetched_at}[]}`，links 已含来源自身。列表为同形精简版，省略 sources/courses/summary，附 has_summary、has_courses 布尔值。`data/index.json` 为列表数组，`data/teachers/<id>.json` 为完整视图；详情路径 `teacher/<id>/`。Summary `{overview:string,sections:{title:string,text:string}[],sources:{source_id,url,title,fetched_at,内容校验值,coverage}[],models:{role,model,effort}[],generated_at,verified_at,workflow_version,stale?:boolean}`，正文用 `[1]` 起始的尾注序号，来源按数组顺序。外部总结不得进入分析材料、检索或 Skill 数据。身份冲突不自动发布。

采集器返回行 `{name,source:Source,anchors:string[]}`。anchors 仅可信身份依据（如教师专属规范化页面 URL、`dslx:6`），非共享列表/组页。每人可有多行。采集器用 scripts/lib/web.mjs 导出 `await page(url)` 返回 cheerio 的 `$`，`makeSource({url,kind,title,...}, text, key=url)` 同步返回补齐 id、fetched_at、内容校验值 的来源。`clean($)` 同步返回页面正文字符串（变更 DOM，最后调用）。`absolute(href,base)` 返回绝对 HTTP(S) URL 或空串。
采集器输出的外部总结正文必须附 `permission_url`，没有授权只允许原始入口。没有按教师录入或强制关联的配置文件。

`summary.sources` 保留当版的编号、标题、完整 URL（含原帖锚点）和时间。`summary.audit` 只在核验详情显示。`library` 按页面合并审阅过的链接，比较时忽略协议、跟踪参数、末尾斜杠和普通片段，保留有意义的查询参数。仅经审核确认归属的主页类链接进入导航。查链状态不改写历史引用。原始 `teacher.sources` 仍只包含程序采集的记录。

`teacher.evidence` 是同一档案内可选的事实数组，每项 `{type,text,sources:[{url,title,fetched_at}]}`。只保存从公开页面提取的条目，不存整页。按规范化文本、单一 DOI 或同年长论文标题合并，保留多个出处；不是语义去重。事实和出处变化会使旧概览待复核，单纯刷新时间不会。新任务向作者提供出处 URL，不传本地页面副本。

论文元数据只存 `teacher.publications`，每项含 `id,title,sources`，可选 `year,venue,doi,authors,role`，来源格式与事实一致。论文对应的贡献或应用另存 `evidence`，可用 `publication_id` 指向该论文。不能只按作者姓名关联。个人补采、周更和单独补采共用归档逻辑；论文来源随撰稿任务和查询链接导出。纯刷新抓取时间不触发总结更新。

科研活力以每份评分开始时的北京时间日期 `asOf` 为准，回溯到三年前同月同日，含首尾两日。闰日回溯到 2 月 28 日。只记年份或月份时，无法确定落在区间内的成果不计入本项。复用和构建按原窗口核实版本；旧回执按原自然年规则校验并标明，不能视为已按滚动窗口重评。主动刷新或评分材料改变时按新日期重新抓取评分来源。新回执保留身份、评分规则和逐项材料指纹，不因审核时间变化而重评。若能确认原材料仍在且仅有新增，旧卡注明待补评；无法核验、身份冲突或撤回时不作历史展示。构建离线输出 `.task-work/card-audit/pending.json`，不调用模型。

常规评分读取档案白名单字段和可核实归属的公开网页，不发送 AI 总结正文、学生点评或旧分数。单轮选材看全目录，按标题、URL、摘录、预计 token 成本判断每篇能补充什么新事实。每批最多评 24 个链接，跨批统一按阅读优先级降序，同分先读短页。必读来源保留，其他页面低于 0.5/4 暂不展开，不从档案删除。报道和论文不得将其他成员贡献归给本人。

每人用一个评分窗口。校方单题上限 65,536 token，档案与正文按 o200k_base 估算先装 60,000，预留问题和分词差异；服务端明确拒绝超长时依次降到 54,000、46,000、36,000。先按顺序铺开短摘，每页最多 600 token，避免长文挤掉其他方向；再按同样顺序填入续文。论文不另设展开分数线，窗口装不下时保留已读摘要。材料不足不重复填充。每次采用的 URL、阅读顺序、估算长度和实际 usage 在评分审计目录的 `*-read.json`。代表性判断沿用本轮排序和同一预算。

`data/card-scores/<id>.json` 中 `runs` 保存单轮判断，评 17 项和稀有度；课堂口碑仅在有合规学生反馈时另评，没有材料时不请求该题，不给零分。原始 score（0–4）× 25 × 1.5，即乘 37.5。未记载占零档，不另除概率或设概率门槛。单轮直接四舍五入，稀有度置信度低于 70% 时留空。旧三轮回执仍取最接近的两轮，差不超过 12 分时取平均，等距取中位数，稀有度按多数票。雷达和条形在 100 分饱和，数字最高 150。收敛不代表材料充分。全部完成才替换回执，构建区分当前测评和可核实的上次测评。周更不调用模型。

`final` 综合个人特点和教师职责评估代表性，证据和辨识度相近时参考 S 基准（金）、A 专业（银）、B 特色（铜）。推荐分保留供查阅，不参与筛选。推荐请求失败仍保存属性评分，缺失的推荐结果显示为空。将可用属性的整数分乘以 S=3、A=2、B=1，按乘积降序取前六，同分按属性定义顺序。入选后按金、银、铜排版，同层按原分降序。右侧从上到下和雷达顶部顺时针按同一顺序，缺项留在末尾。不改变属性分或稀有度。各维度归类与上限共用 `site/assets/attribute-scale.mjs`。

只有在项目已登记明确的 AI 使用许可、且覆盖当前教师来源时，课堂口碑与最终代表性判断才可使用相应反馈。无需 AI 总结或原帖引用。按已核实的社区教师来源和课程清单读取近三个自然年公开点评，课程页的教师编号与姓名须同时匹配。已有审核记录只用于排除被否决或撤回的内容。未授权、撤回、受限、归属不明或无可用内容时不评课堂口碑，详情显示问号，公开 JSON 不输出该项的猜测概率或反馈正文。

- S：学术影响、科研活力、课程教学、人才培养、工程研制、成果转化。
- A：原创突破、团队建设、课堂口碑、学术服务、科研资源、开放共享、学术著述、标准制定。
- B：国际交流、交叉广度、公共服务、科普传播。

竞赛指导和学术传承归人才培养，国际声誉归学术影响。创业只看已落地的转化成果，工程研制只看设计和交付。进组开放程度仍列在档案，不计分。教材归课程教学，专著归学术著述。

构建仅为可展示的评分输出 `data/decisions/<id>.json`，包含各属性的判定标准、每轮原始分及概率、代表性和稀有度判断。概率数组顺序分别对应 `criteria`、`representativeCriteria` 和 `grades`，不含输入正文或内部指纹。页面按需加载，旧版介绍不附当前测评。
