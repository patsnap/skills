---
name: cost-case-apps-zhcn
description: "按功能、零部件或现有设计检索研发降本案例，比较优化前后的结构、材料和工艺，说明来源与适用边界。适合寻找已有做法，不生成新方案或核定实际节省金额。"
license: Apache-2.0
metadata:
  display_name: 研发降本案例库
  display_description: "按功能、零部件或现有设计检索研发降本案例，比较优化前后的结构、材料和工艺，说明来源与适用边界。适合寻找已有做法，不生成新方案或核定实际节省金额。"
  icon: assets/icon.png
---

<!-- 从智慧芽研发专家套件 v1.1.1 中文版导入，标识增加 -zhcn 后缀，图标移至本目录。 -->

# 研发降本案例库

## 触发与排除

触发寻找、比较、展示已有降本案例，或按行业、产品及降本方法筛选可借鉴设计。不执行新方案生成、BOM 标准化或统一成本评估；这类任务交由研发降本场景。

## 检索与展示

1. 保留用户已知的功能、零部件、结构、材料及工艺，明确检索目标；未知属性不补造。
2. `search_cost_cases` 必填 query 和 embedding_field。纯功能检索用 function_only_vector，query 不带零件名；部件加功能用 part_function_vector；现有结构/材料/制造/紧固状态用 before_state_vector。topk 默认 10，范围 1–100。
3. 筛选使用实际 filters 契约；条目间 AND，terms.values 内 OR。行业/产品类别为分词匹配；id/applied_method_tag 精确匹配。方法标签用服务列出的英文值，例如 MATERIAL_SELECTION、SUBTRACTION，不能用中文标签冒充。不要捏造嵌套过滤表达式。
4. 可以多轮对比检索，基于完整案例比较优化前后变化、与当前目标的相似点和限制。说明 total 是本次实际返回数量，不是全库命中总数，也没有分页。score 为相关性，不是工程可行性或节省比例；专利价值评分不代表收益保证。
5. 最终只把真实命中的 cost_case_id 按选定顺序传给 `render_cost_cases(case_ids, language)`。展示工具不重新进行向量检索；去重后保留顺序。没有合适案例时传空列表或说明空结果，不虚构案例。展示结果 score=null 属于正常语义。
6. 语言使用 cn/en；language 不等于检索语言过滤，也不会自动翻译 query。partial/warnings、详情缺失或专利补查失败须如实说明；服务错误与正常空命中分别处理。

## 交付

交付实际检索口径、精选案例的优化前后结构/材料/工艺、可借鉴点、适用边界和实际来源，附最终案例展示。注明未确认的材料及制造条件；工具没有文件导出能力时，不声称生成报告文件。
