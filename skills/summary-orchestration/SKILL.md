---
name: summary-orchestration
description: 在当前可见对话内根据教师姓名准备、委派和发布介绍，适用支持嵌套或只支持单层代理的客户端。
---
先读 docs/ai-workflow.md。运行 `npm run teacher -- 姓名 --write` 准备原网址，重名先消歧。禁止偷偷启动后台客户端。

Subagent 总预算见 config/scheduler.json，含审核者和子作者，不含主对话。支持嵌套时，每位审核者委派下一级作者，主对话不派作者。不支持嵌套时回退为单层共享槽，主对话直接派作者，稿件齐后再派独立审核者。初版三出一审，更新一出一审。外层只传任务 ID、路径和状态，内层正常沟通。每人从开头就使用 humanizer-zh 并独立打开全部原始链接。审核决定与稿件分离，禁止用脚本评判文字。