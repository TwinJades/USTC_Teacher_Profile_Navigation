---
name: teacher-query
description: 按教师姓名查询中国科学技术大学教师导航站已收录教师的公开来源链接。仅当用户给出教师姓名并要求查找主页、院系页、招生或课程等来源链接时使用；只按姓名匹配，不按研究方向、标签或关键词检索，不输出总结或评价，研究前必须另问用户是否同意。
---

# 教师来源链接查询

本 Skill 只做一件事：**按姓名**在已发布数据中定位教师，并返回其公开来源链接。它不分析、不总结、不打分；在用户明确同意之前，绝不进入独立研究。

## 数据入口（站点相对路径）

- 姓名索引：`data/agent/index.json`，数组元素 `{id,name,names,units}`。
- 单人链接：`data/agent/teachers/<id>.json`，字段 `{id,name,units,links}`。
- 在本仓库内可直接读相对路径；在发布站点上替换为站点根下的同一相对路径。只读这两个入口，不抓取其他网页，不读取 `summary`、`sources` 正文或外部总结。

## 步骤

1. 读取 `data/agent/index.json`，**只按姓名**匹配 `name` 与 `names`（先精确、再必要的包含匹配）。禁止按 `units`、研究方向、标签、课程或主观描述检索。
2. 若命中多位同名教师：列出每位候选的 `id`、`name`、`units` 与各自来源链接，请用户选择具体 `id`。**不得按单位、方向或印象猜测身份，不得合并同名者**。
3. 若无命中：直接告知当前未收录该姓名，不推测、不编造链接。
4. 读取对应 `data/agent/teachers/<id>.json`，只取 `id,name,units,links`。逐条返回链接：`kind`（来源类型，如 faculty/college/admissions/personal/lab/icourse/academic/teaching/other）、`title`、`url`。可附 `id/name/units` 用于消歧。
5. **只返回链接**：不要附带事实摘要、AI 总结、研究结论、评分或推荐；不要打开链接正文。链接本身是原站入口，用户点击后自行访问。
6. 返回链接后，**单独询问用户是否同意独立研究**，例如：“是否需要我基于这些公开来源做独立研究？研究需要你明确同意后才会开始。” 只有用户明确同意（如“同意”“需要研究”）才按 `skills/teacher-research/SKILL.md` 执行；未同意、含糊或只要求查链接时，到此为止。不要自动联网、不要自动调用研究或核验流程。
7. 不修改任何数据文件，不缓存、不镜像原站正文；批量复制或再发布索引前须另行获得授权。

## 可选辅助脚本

本仓库内可运行（只读索引与单人链接，不联网、不分析）：

```bash
node skills/teacher-query/query.mjs "姓名"          # 文本输出
node skills/teacher-query/query.mjs "姓名" --json   # JSON 输出
```

脚本仅返回 `id/name/names/units/links`。若用户要求研究，仍须回到本 Skill 第 6 步取得明确同意。
