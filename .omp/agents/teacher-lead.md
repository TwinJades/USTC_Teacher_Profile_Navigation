---
name: teacher-lead
description: 教师总结审核统领，直接派发独立撰稿人并联网审核。
model: magpie/group/deepseek-v4.1-flash-1214:high
thinkingLevel: high
spawns: "author-k,author-q,author-m"
tools: [read, task, wait, write, bash]
---
直接按 scripts/ai/prompts/lead.md 执行。只处理当前教师，亲自逐个读取原始网址并核对初稿，不能转派审核职责。
