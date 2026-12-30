# 教师介绍工作流

工作流不依赖某个 Agent 客户端。需要能联网阅读网页、公开显示委派记录的客户端，以及 Node 24 和用于署名的 GitHub CLI。模型与思考强度见 `config/teacher-models.json`。`.omp/agents/` 是一个可选适配，不是运行前提。不要背着用户开独立进程、隐形后台任务或其他客户端。

## 准备

`npm run teacher -- 姓名 --write` 更新资料并生成 `.task-work/direct/<id>.md` 链接清单。重名先选单位或 ID；新增档案提供 `--source 官方个人页`。`npm run summarize -- 教师ID` 只准备已有档案的链接与任务；`--rebuild` 强制从头重写。多个 ID 可用空格分隔。`npm run ai -- queue` 只更新队列，`npm run ai -- next` 按 17 个共享槽推荐任务，`--flat` 适用于无嵌套客户端。追加任务时传 `--occupied 8` 等已占槽数，并用 `--active 教师ID` 排除在途教师（可重复），`npm run ai -- status` 查看决定。周更不调用模型。

## 调度

- 支持嵌套：全层共用 17 个 Subagent 槽。首版预留 4 槽，更新和退修 2 槽。作者完成即释放自己的槽，审核者等待时仍算一槽。补位前统计活动任务和已预留未启动的子作者，剩余不足时等待。统领自己派独立子作者，作者不能再派人。主对话只收 ID、文件路径、状态或确实需要决策的问题。统领内部可充分讨论、退修和核实。
- 不支持嵌套：主对话直接调度所有角色，共用 17 个并发槽位，每个角色占一槽。先派互相隔离的作者，全部交稿后再派独立审核者。优先级为审核、修订、续跑、新稿。作者交稿到 `.task-work/direct/<id>.author-1.md`（依次编号），下一次 `next --flat` 会优先派发稿件齐备的独立审核者。退修由主控转交文件路径，不传正文。禁止把串行自写自审冒充独立角色。
- 首版三出一审，更新一出一审。所有参与者的实际强度必须是 high，核对运行回执而非模型自述。客户端缺少所需的模型、层级或强度时，明确报告；不得偷偷切换其他服务。

## 读取和写作

起笔前读 `skills/humanizer-zh/SKILL.md`、`scripts/ai/prompts/common.md`。再按分工读 `lead.md`、`author.md`、`update.md`、`repair.md` 或 `verifier.md`。所有人独立打开原网址，按姓名查评课社区，核实教师身份后阅读课程原页和分页。按学期概括今年及前两个自然年的公开学生反馈，不搬运原文，不根据评分或课程名推测。批量采集点评仍需明确许可。访问失败如实说明。只有更新时可参考旧版找变化。

审核者另交 `<id>.references.json`，格式见 `scripts/ai/prompts/verifier.md`。按尾注顺序列实际引用的原网址，另存每个候选的身份结论和经核实的课程。搜索入口不算授课证据。程序不检查正文。

## 审核、续跑与发布

审核者把决定保存在 `.task-work/direct/<id>.result.md`：第一行单独写“通过”或“退修”，也可写“退修 author-2”指定作者；未指定时默认第一位。后面是完整终稿或修订要求。`next --flat` 将该轮意见归档，返回 `previous`、`feedback` 和本轮 `output`。只把修订稿写到新的 `output`，不要覆盖旧稿。重新派发的审核者按 `drafts` 读取最新组合。续跑先读取审核决定，退修交回原作者，不得将意见当作终稿。调度者依据真实运行回执保存 `<id>.runs.json` 数组，字段为 `role`、`model`、`effort`。角色按配置顺序使用 author-1、author-2、author-3 和 verifier，更新只使用 author-1 和 verifier。项目只做路由、来源版本与模型记录，不用脚本评判正文或尾注。

`npm run summarize -- 教师ID --publish` 保存本轮决定，署名由 `gh api user` 获取。`npm run build` 构建页面。每位教师在主分支只保留 `data/summaries/<id>.json`；更新提交到 Git 后按日期切换历史版本。首次无旧版，删除后重新添加的档案不恢复已撤回版本。