# Reuse results and recover from failures

Retain and pass complete stage results. Do not invent identifiers to look up data that has not been provided. Do not edit `baseline_id` or mix results from different baselines or trimming directions. When the baseline changes, rerun affected analysis and downstream stages.

For partial TRIZ retrieval, pass the original `trimming` and complete `previous_recall` to `triz_retrieve_patents` to retry failed directions without repeating completed upstream work. Preserve existing inputs on generation or evaluation failure and resume from the failed stage. Report completion, failure and warnings only from actual tool results; never describe an unexecuted or failed step as complete.

The report returns proposals and text without waiting for images. The App fetches or generates diagrams on demand; image failures do not affect delivery.

If `generate_report` times out, retry once, reusing the confirmed baseline, complete evaluation result and original proposal selection. Do not repeat completed analysis or evaluation. If the retry also times out or fails, retain existing results, explain what remains incomplete and stop retrying. Never retry a successful report.
