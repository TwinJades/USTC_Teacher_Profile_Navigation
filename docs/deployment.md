# 部署与更新

构建成功后，旧网站与本地查询数据会移入系统回收站。Windows 使用 Windows PowerShell，macOS 使用 Finder，Linux 需要 `gio trash`。如果回收失败，新版已就位，旧版保留在 `.task-work/build-*/previous-site` 和 `previous-agent`。先确认新站可用，再将对应目录移入回收站。

使用 Node 24、npm ci。将项目放入 GitHub 仓库，在 Settings → Pages 选择 GitHub Actions，允许工作流写入独立 data 分支和管理 Issue。默认分支 main 或 master 推送后，pages.yml 读取已发布的数据快照，主分支中的新总结优先，构建 dist 并发布。

update.yml 每周一北京时间 09:17 运行，亦可在 Actions 触发。采集器从学校和院系目录出发，按批次更新个人主页、发现外链、查链与同步授课记录。无手填教师信息、无姓名到评课 ID 的对照表。只按可核验的关联归档；失联保留旧值，无法确认的关联不展示。反馈仅供排查适配器，不写回数据。相同来源和类型的异常共用 Issue，恢复后关闭。

本地执行 `npm run update`、`npm run ai -- queue`、`npm test`、`npm run build`、`npm start`。`node scripts/issues.mjs` 预览异常，不提交。工作流将档案、维护状态和待办保存到 data 分支，不提交原始材料或登录信息。每周只排队；模型运行独立于 Pages，见 [AI 流程](ai-workflow.md)。

## 本地全校任务

`node scripts/school.mjs` 先扫描评课社区，再按姓名选出的主档评分。按姓名去重只控制本次任务量，不能据此统计独立教师人数。单独运行 `node scripts/scan-icourse.mjs` 只更新课程索引，不评分。两者不要同时运行。

运行记录位于 `.task-work/icourse/index/`：`roster.json` 记录主档和未选 ID，`report.json` 记录逐名搜索结果，`progress.json` 记录进度。任务收尾时写入失败名单 `score-failures.json` 和汇总 `outcome.json`。中途强制退出可能没有汇总。扫描完成后可用 `node scripts/school.mjs --plan` 离线检查原名单、扫描报告、档案与评分回执，确认后用 `node scripts/school.mjs --resume` 跳过扫描，先补评再处理未评分档案。名单或扫描报告缺失时不能按原批次续跑。

`npm run build` 不联网评分。新增材料但原有依据仍可核实时，网站和导出图片保留上次结果并注明待补评。恢复额度后运行 `npm run score -- --pending`，再运行 `npm run build`。该命令只补已有回执的变更档案，首次评分尚未完成时应续跑全校任务。

提交正式评分回执 `data/card-scores/`，不要提交 `.task-work/`、本地导出目录 `cards/` 或站点构建产物。若远端已有 `data` 分支，发布前还需核对该分支的教师快照，Pages 会优先读取它。
