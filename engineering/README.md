# Patsnap Engineering Skills

Engineering skills support the core R&D, technology analysis, competitive assessment, project review, and structured innovation workflows. Imported Skill Hub / Open Platform engineering workflows now live in `../open-platform/`. Each skill is packaged as a self-contained directory with a `SKILL.md` file and, where needed, supporting `references/`, `templates/`, and `examples/` folders.

Install all engineering skills:

```bash
npx skills add patsnap/skills/tree/main/engineering --all
```

## Directory Snapshot

| Type | Count | Notes |
|---|---:|---|
| Total skill directories | 15 | Seven English and Simplified Chinese pairs plus the TRIZ innovation workflow. |
| Open Platform imported directories | 0 | Imported Skill Hub / Open Platform workflows live under `../open-platform/`. |

## Available Skills

| Skill | Chinese Variant | Description |
|---|---|---|
| `company-tech-profile` | `company-tech-profile-zhcn` | Build a single-company technology profile and R&D assessment for a defined technology topic. |
| `competitive-landscape` | `competitive-landscape-zhcn` | Analyze a technology-sector competitive landscape with player tiering, differentiation, and white-space identification. |
| `tech-route-comparison` | `tech-route-comparison-zhcn` | Compare two or more technical routes, architectures, or solution paths using evidence-backed criteria. |
| `rd-initiation-review` | `rd-initiation-review-zhcn` | Review an R&D project proposal or initiation package for go/no-go decisions and risk mitigation. |
| `triz-innovation-pro` | - | Run TRIZ innovation solution analysis, including system component analysis, contact relationship analysis, functional modeling, causal-chain analysis, and solution generation. |
| [`cost-case-apps`](cost-case-apps/) | [`cost-case-apps-zhcn`](cost-case-apps-zhcn/) | Find cost reduction cases and compare changes in structure, materials and manufacturing. |
| [`patsnap-triz-case-library`](patsnap-triz-case-library/) | [`patsnap-triz-case-library-zhcn`](patsnap-triz-case-library-zhcn/) | Explore cross-industry patent cases using TRIZ contradictions, functions and scientific effects. |
| [`triz-solution-engine`](triz-solution-engine/) | [`triz-solution-engine-zhcn`](triz-solution-engine-zhcn/) | Generate and compare TRIZ innovation or DFMA cost reduction concepts and expand a selected solution. |

### R&D plugin skills

The cost reduction case library, TRIZ case library and TRIZ solution engine come from the PatSnap Engineering Plugin v1.1.1. Each standalone directory includes its icon and Apache 2.0 license.

Choose the edition that matches your account and authorize the corresponding MCP server before using these skills.

| Source edition | Standalone identifiers | MCP server | Solution Engine input limit |
|---|---|---|---|
| [English](https://github.com/patsnap/engineering-plugin/tree/e821589a533f05576b72860c04826bba77d06f32/plugins/patsnap-rd/skills) | Original names | `https://connect.patsnap.com/cfbe24/logic-mcp` | 500 characters per submission |
| [Simplified Chinese](https://github.com/patsnap/engineering-plugin/tree/ca2c67b4498b67904874997be0bbbc4e57575875/plugins/patsnap-rd/skills) | Names ending in `-zhcn` | `https://connect.zhihuiya.com/cfbe24/logic-mcp` | 1,000 characters per submission |

Remove confidential information from queries. Use the case libraries to retrieve existing designs or patents. Use the solution engine for new concepts. Keep the job ID to resume a request without starting a duplicate billable task.

## Language Variants

Chinese versions use the `-zhcn` suffix and are separate skill directories. Use the Chinese variant when the expected user interaction, report structure, and deliverables should be in Simplified Chinese.

## Directory Structure

Most engineering skills follow this layout:

```text
<skill-name>/
├── SKILL.md
├── references/
├── templates/
└── examples/
```

- `SKILL.md`: main protocol, routing logic, execution rules, and output requirements.
- `references/`: method notes, quality gates, source-routing guidance, evidence schema, and deliverable rules.
- `templates/`: starter files for request capture, workplan, reports, query logs, and claim/evidence ledgers.
- `examples/`: minimal prompts, fallback examples, and run structure examples.

`triz-innovation-pro` additionally includes TRIZ-specific reference modules and a `manifest.json`.

## Usage Guidance

Choose the skill by decision object:

| Task | Recommended Skill |
|---|---|
| Profile one company in one technology area | `company-tech-profile` |
| Compare multiple players in one technology arena | `competitive-landscape` |
| Compare technical routes or architectures | `tech-route-comparison` |
| Review a concrete R&D proposal or project package | `rd-initiation-review` |
| Generate TRIZ-based innovation solutions | `triz-innovation-pro` |

Keep each skill directory intact when installing or publishing, because `SKILL.md` may reference local files in `references/`, `templates/`, or `examples/`.

## Open Platform Skills

Additional engineering and R&D workflows imported from Skill Hub are available in `../open-platform/`, including technical reports, industry intelligence, due diligence, market assessment, TRIZ functional search, technology forecasting, NSFC proposal writing, park investment reports, evidence-based labeling, carbon-credit rating, and technology alliance leader scouting workflows.

## MCP Dependencies

These skills are designed to be tool-agnostic. They can use structured retrieval, web research, or MCP tools when available, but they should degrade gracefully to user-provided context and traceable evidence logs when no specialized MCP server is connected.
