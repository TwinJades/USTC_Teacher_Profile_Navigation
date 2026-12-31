# 中科大教师主页导航

输入教师的中文或英文姓名，查看学院介绍、个人主页、课题组、招生信息和授课入口。搜索框右边的高级筛选可按学院、学科、年龄段等标签缩小范围。同类任选，不同类同时满足。

在详情页的「分享」里，点「预览教师收藏卡」可查看卡面、下载带二维码的高清 PNG，也可以直接复制图片或 Markdown。评课社区的授课记录默认折叠。未匹配教师页时，可按姓名去评课社区搜索，注意区分同名教师。PI Review 导师页单独列在直达入口中。

AI 概览的课堂体验来自近三个自然年的公开学生点评。悬停或点击引用编号可预览来源、打开原文或定位到「来源与核验」。同一课程的多条点评归在同一页下，点编号可直达对应原帖。切换历史版后显示当时的引用。核验过程见「生成与核验详情」。

总结可能失真，请以原文为准。部分教师只有名录记录；不同系统缺少共同标识时可能分列，档案数不是去重后的人数。年龄段按公开出生年份推算当年满多少岁。招生资格不代表仍有名额。

教师档案由程序从公开来源采集，不手填教师信息或指定个人与课程的对应关系。AI 仅生成与审核独立的介绍，不修改原始档案。
## 本地打开

安装 Node.js 24，在项目目录运行：

```sh
npm ci
npm run build
npm start
```

打开 http://127.0.0.1:4173/ 。使用 [查询 Skill](skills/teacher-query/SKILL.md) 或 `node skills/teacher-query/query.mjs 赵功名` 获取原始链接。独立分析需另行同意。

## 想加一位老师？

用支持本仓库工具的 Agent 打开项目，直接说「请补充计算机学院的某某老师，附上评课社区原帖并生成介绍」。如果有同名老师，附上学院或学校个人主页。Agent 按 [仓库规则](AGENTS.md) 运行，不需要以前的聊天记录。

```sh
npm run teacher -- 赵功名                            # 只更新公开资料
npm run teacher -- 赵功名 --write                    # 准备撰写或更新介绍的链接清单
npm run teacher -- 姓名 --source 官方教师主页网址 --write
npm run build
```

使用能联网并显示代理调用的客户端、已登录的 GitHub CLI（`gh auth login`，用于署名）及 [模型配置](config/teacher-models.json) 对应的访问权限。遇到重名，按提示改用教师 ID。命令只准备任务，不会私下启动另一个客户端。

Subagent 总预算见 config/scheduler.json，审核者和作者合计，主对话不计。支持嵌套时由审核者派作者，否则由主对话直接委派。新稿三人独写、一人终审；更新一人补写、一人审核。所有人亲自打开原链接。学生评价只依据核实过、允许使用的原帖。审核后执行 `npm run summarize -- 教师ID --publish`，再构建网站。

[通用提示词与分工](scripts/ai/prompts/) · [中文写作规则](skills/humanizer-zh/SKILL.md) · [研究 Skill](skills/teacher-research/SKILL.md) · [审核 Skill](skills/summary-verification/SKILL.md)。仓库每位老师只保存一份当前介绍。更新并提交到 Git 后，页面可以按日期查看历史版本。

可以直接对新的 Agent 说：

> 按仓库里的教师工作流，补充某某学院的某某老师。先查原始主页，再让每位作者和审核者分别打开全部链接。把研究问题、方法和评课社区学生的亲历反馈讲清楚，不重复页面标签。按本客户端支持的层级公开委派，完成后构建网站。

模型署名与 GitHub 作者是两回事：页面的作者是本次发布时 `gh` 登录的用户，生成和核验模型另列。

## 维护

- `npm run update`：同步公开来源并轮换查链；`npm run validate` 校验档案；`npm test` 运行自动化测试。
- `npm run ai -- queue` 只生成待办，不调用模型。AI 总结由维护者[按需执行](docs/ai-workflow.md)，不随每周采集自动生成。
- 构建后的 `data/coverage.json` 提供按单位的记录数、主页和总结覆盖。部署后的详情页可提交纠错与公开来源。

[公开来源](docs/sources.md) · [部署](docs/deployment.md) · [架构](docs/architecture.md) · [数据契约](docs/data-contract.md) · [维护规则](AGENTS.md) · [第三方许可](docs/upstream.md)
