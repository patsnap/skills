# Run cost-reduction branches

Pass the same complete `baseline` to every call. Preserve the product or subsystem, cost goal, and performance, quality and manufacturing constraints in `user_problem`. Use the appropriate tools for analysis rather than generating replacement proposals or scores independently.

For comprehensive analysis, start these independent branches concurrently. A client without parallel calls may run them sequentially without skipping methods or dependencies:

1. Three-dimensional analysis: call the following tools with `user_problem`, the complete `baseline`, and optional `language`. They may run concurrently:
   - `three_dimensional_cross_industry_benchmark`
   - `three_dimensional_extreme_subtraction`
   - `three_dimensional_function_search`
   - `three_dimensional_system_architecture_reconstruction`
   - `three_dimensional_material_selection`
   - `three_dimensional_manufacturing_process_selection`
   - `three_dimensional_fastening_process_selection`
2. Run TRIZ in strict dependency order: `triz_analyze_trimming(user_problem, baseline)` → `triz_retrieve_patents(baseline, trimming)` → `triz_generate_solutions(baseline, trimming, recall)`. Carry the complete trimming and recall objects into the next stage. Never skip patent retrieval or mix results from another analysis.
3. Call `value_engineering(user_problem, baseline)`.
4. Call `first_principles(user_problem, baseline)`.

For a three-dimensional-only request, run all seven methods; for TRIZ, value-engineering or first-principles-only requests, run the corresponding branch. Honor an explicit restriction to particular three-dimensional submethods. Retain complete candidate pools and evidence, not reconstructed summaries. Let unified evaluation select candidates; do not trim or change candidate pools independently to meet a count.
