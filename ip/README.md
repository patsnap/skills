# Patsnap IP Skills

This directory contains free patent search, novelty search and six professional workflows from the Patsnap IP Plugin, each available in English and Simplified Chinese. Telecom patent drafting is available in Simplified Chinese. Workflows imported from Skill Hub remain in [`open-platform/`](../open-platform/).

Install all IP skills:

```bash
npx skills add patsnap/skills/tree/main/ip --all
```

## Directory Snapshot

| Type | Count | Notes |
|---|---:|---|
| Free patent search | 2 | English and Simplified Chinese. |
| Patsnap IP Plugin workflows | 12 | Six workflows in two languages. |
| Telecom patent drafting | 1 | Simplified Chinese. |
| Design FTO search | 2 | English and Simplified Chinese. |
| Novelty Search | 2 | English and Simplified Chinese. |
| Total skill directories | 19 | |

## Available Skills

| Skill | Chinese Variant | Description |
|---|---|---|
| `free-patent-search` | `free-patent-search-zhcn` | Patent search powered by Patsnap's free MCP, covering novelty search, FTO analysis, invalidation search, competitive intelligence, legal-status checks, and portfolio research. |
| [`ip-innovation-harvesting`](ip-innovation-harvesting/SKILL.md) | [`ip-innovation-harvesting-zhcn`](ip-innovation-harvesting-zhcn/SKILL.md) | Identify candidate inventions from R&D materials and recommend how to validate them. |
| [`ip-novelty-search`](ip-novelty-search/SKILL.md) | [`ip-novelty-search-zhcn`](ip-novelty-search-zhcn/SKILL.md) | Search patents, papers and web pages with the novelty-search-v2 MCP and compare evidence for novelty and inventive step. |
| [`ip-fto-search`](ip-fto-search/SKILL.md) | [`ip-fto-search-zhcn`](ip-fto-search-zhcn/SKILL.md) | Screen patent risks for a defined product and jurisdiction and produce claim charts. |
| [`ip-eou-investigation`](ip-eou-investigation/SKILL.md) | [`ip-eou-investigation-zhcn`](ip-eou-investigation-zhcn/SKILL.md) | Investigate evidence that third-party products may use the user's own patents. |
| [`competitive-patent-analysis`](competitive-patent-analysis/SKILL.md) | [`competitive-patent-analysis-zhcn`](competitive-patent-analysis-zhcn/SKILL.md) | Explain one company's strongest technology directions and representative patents. |
| [`ip-portfolio-analysis`](ip-portfolio-analysis/SKILL.md) | [`ip-portfolio-analysis-zhcn`](ip-portfolio-analysis-zhcn/SKILL.md) | Plan filing priorities, technical directions and jurisdictions. |
| [`patent-search-report-reviewer`](patent-search-report-reviewer/SKILL.md) | [`patent-search-report-reviewer-zhcn`](patent-search-report-reviewer-zhcn/SKILL.md) | Review the search strategy, evidence and conclusions of an existing report. |
| — | [`sep-drafting-zhcn`](sep-drafting-zhcn/SKILL.md) | Draft claims, descriptions, abstracts and figures for Chinese telecom patent applications. Requires a configured SEP service. |

## Novelty Search

The `ip-novelty-search` and `ip-novelty-search-zhcn` skills require the `novelty-search-v2` MCP service for the full workflow. Configure it separately from the IP Plugin connector.

## Patsnap IP Plugin Workflows

These six workflows come from [Patsnap IP Plugin v1.0.3 (English)](https://github.com/patsnap/ip-plugin/tree/v1.0.3-en/plugins/patsnap-ip/skills) and [v1.0.3 (Simplified Chinese)](https://github.com/patsnap/ip-plugin/tree/v1.0.3-cn/plugins/patsnap-ip/skills), under the Apache License 2.0. The license accompanies each directory. Chinese copies use a `-zhcn` skill identifier here so both editions can be installed together.

Installing these directories as standalone skills does not configure their MCP server. If you already use the plugin, reuse its authorized `patsnap-ip` connection. Otherwise, add the corresponding MCP endpoint in your host and complete the Patsnap sign-in when prompted:

| Service | `patsnap-ip` MCP endpoint |
|---|---|
| International | `https://connect.patsnap.com/2b0355/logic-mcp` |
| China | `https://connect.zhihuiya.com/2b0355/logic-mcp` |

Use the service for your account and permissions. If a tool is unavailable, follow the skill's evidence limits. In particular, `ip-fto-search` uses `patsnap-ip`; it is not the same tool contract as [`open-platform/fto-search`](../open-platform/fto-search/SKILL.md). The plugin's [installation guide](https://github.com/patsnap/ip-plugin/blob/v1.0.3-en/README.md#installation) covers client setup.

## Language Variants

Chinese versions use the `-zhcn` suffix and are separate skill directories. Use the Chinese variant when the expected interaction and output should be in Simplified Chinese.

## Primary Workflow

`free-patent-search` guides agents through:

1. API Key readiness check for Patsnap Open Platform.
2. Patent-search intent triage, such as novelty search, FTO analysis, competitive intelligence, legal-status checks, design patent risk, or premium-field requests.
3. Retrieval through the Patsnap free MCP fields when an API Key is available.
4. Clear explanation of free-tier data boundaries.
5. Product guidance for deeper workflows, including Novelty Search Agent, FTO Agent, Design FTO Agent, Patent Data API, and Patsnap Analytics.

## Data Boundary

The free patent MCP focuses on lightweight patent metadata fields, such as title, applicant, inventor, filing/publication dates, publication/application numbers, legal status, IPC class, and priority country.

Do not present free-tier results as legal advice or as a substitute for full claim analysis, semantic retrieval, patent family mapping, litigation review, or attorney-led FTO conclusions.

## Open Platform Skills

Additional patent and IP workflows imported from Skill Hub are available in `../open-platform/`, including patent quality review, FTO report generation, claims review, patent mining, patent panorama insight workflows, lifecycle management, asset grading, technology transfer, litigation monitoring, portfolio analysis, high-value patent package screening, applicant-topic retrieval, and vertical patent intelligence workflows.

## Related Patsnap Products

| Product | Best For |
|---|---|
| Novelty Search Agent | Prior-art search, invention feasibility, invalidation search. |
| FTO Agent | Claim-level freedom-to-operate and infringement-risk workflows. |
| Design FTO Agent | Design patent and visual-similarity risk checks. |
| Patent Data API | Programmatic patent data access and system integration. |
| Patsnap Analytics | Full-field patent search, competitive intelligence, portfolio analysis. |
