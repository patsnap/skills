# 专利布局数据字段

构建专利数据集、编写来源说明或制作 Excel 交付件时，参照本文。

## 检索策略字段

| 字段 | 用途 |
| --- | --- |
| analysis_topic | 面向用户展示的技术主题 |
| technology_branch | 技术树中的模块 |
| keywords_cn | 中文检索词及同义词 |
| keywords_en | 英文检索词及同义词 |
| classification | IPC、CPC、FI、F-term 或当地专利分类 |
| applicants | 用户提供的申请人原始名称 |
| applicant_aliases | 规范化后的别名、子公司名称及历史名称 |
| jurisdiction | CN、WO、US、EP、JP、KR 等 |
| time_range | 申请日或公开日范围 |
| query_formula | 实际执行的检索式 |
| source | 数据库或公开来源 |
| search_date | 检索执行日期 |

## 专利记录字段

| 字段 | 用途 |
| --- | --- |
| publication_number | 公开号 |
| application_number | 申请号 |
| title | 专利标题 |
| abstract | 摘要或精简的技术说明 |
| independent_claim_summary | 关键权利要求范围简述 |
| applicant_original | 检索结果中的申请人原名 |
| applicant_normalized | 归一后的申请人分组 |
| inventors | 发明人列表 |
| filing_date | 申请日 |
| publication_date | 公开日 |
| grant_date | 授权日（如有） |
| legal_status | 审查中、已授权、无效、撤回、届满或未知 |
| simple_family_id | 简单同族分组键 |
| family_size | 同族成员数 |
| jurisdictions | 同族覆盖的司法辖区 |
| citations_forward | 被引次数（如有） |
| citations_backward | 引证次数（如有） |

## 分析字段

| 字段 | 用途 |
| --- | --- |
| technology_module | 聚类后的主要技术模块 |
| sub_module | 更细的功能或场景 |
| technical_problem | 专利解决的技术问题 |
| technical_solution | 权利要求所述的方案类型 |
| technical_effect | 改进或技术效果 |
| application_scenario | 产品、工艺或应用场景 |
| value_label | 核心、重要、外围或噪声 |
| trend_label | 高频、涌现、前沿或衰退 |
| risk_label | 阻断、参考、规避设计或低风险 |
| opportunity_label | 保护、储备、对抗或空白机会 |
| recommended_action | 申请、监测、规避、受让或许可、不采取行动 |
| evidence_note | 简述建议所依据的证据 |

## 统计口径

- 原始公开文献数与专利族数分开统计。
- 默认使用申请年份观察创新活动；只有公开年份明显更适合当前问题时才使用公开年份。
- 对企业排名前先归一申请人别名。
- 无效或届满专利可保留用于技术学习，但不计入有效阻断风险。
- 未加说明，不得在同一张图中混用中国数据与全球专利族数量。
