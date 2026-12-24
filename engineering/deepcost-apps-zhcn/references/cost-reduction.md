# 执行降本分支

所有调用传入相同的完整 `baseline`。`user_problem` 保留分析对象、目标和性能、质量、制造硬约束。使用相应工具完成分析，不自行替代工具生成方案或评分。

综合降本并行启动以下独立分支；客户端不支持并行时可串行，但不得跳过依赖或缺少方法：

1. 三维降本：向以下工具传入 `user_problem`、完整 `baseline` 和可选 `language`，可并行调用：
   - `three_dimensional_cross_industry_benchmark`
   - `three_dimensional_extreme_subtraction`
   - `three_dimensional_function_search`
   - `three_dimensional_system_architecture_reconstruction`
   - `three_dimensional_material_selection`
   - `three_dimensional_manufacturing_process_selection`
   - `three_dimensional_fastening_process_selection`
2. TRIZ 严格串行：`triz_analyze_trimming(user_problem, baseline)` → `triz_retrieve_patents(baseline, trimming)` → `triz_generate_solutions(baseline, trimming, recall)`。将完整裁剪及召回对象传到后一步，不能省略专利召回或混用其他分析结果。
3. `value_engineering(user_problem, baseline)`。
4. `first_principles(user_problem, baseline)`。

仅指定三维时运行七方法；仅指定 TRIZ、价值工程或第一性原理时运行对应分支；明确限定三维子方法时仅运行所选子方法。保留各次返回的完整候选池及证据，不用摘要重建结果。由统一评估筛选候选，不自行按数量裁减或调整候选池。
