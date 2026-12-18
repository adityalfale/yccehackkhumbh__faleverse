from datetime import datetime, timezone
from typing import Any


def build_genetic_markdown_report(analysis: dict[str, Any]) -> str:
    now = analysis.get("generatedAt") or datetime.now(timezone.utc).isoformat()
    aid = analysis.get("analysisId", "local")
    s = analysis.get("summary", {})
    ins = analysis.get("insights", {})
    files = analysis.get("selectedFiles", [])
    recs = ins.get("recommendations", [])
    obs = ins.get("consistency_observations", [])
    lims = ins.get("limitations", [])

    file_rows = "\n".join(
        f"| `{f.get('name','')}` | {f.get('type','').upper()} | {f.get('recordCount',0)} | {f.get('validationStatus','')} |"
        for f in files
    ) or "| _None selected_ | — | 0 | — |"

    return f"""# BioScope Genetic Analysis Report

- **Analysis ID:** `{aid}`
- **Generated:** {now}
- **Insight Source:** {ins.get('source_label', 'Local statistical summary')}

## 1. Analysis Overview
{ins.get('executive_summary', 'Descriptive quality analysis of selected demonstration datasets.')}

## 2. Selected Dataset Information
| File Name | Format | Records | Status |
| :--- | :--- | ---: | :--- |
{file_rows}

## 3. Data Sources
- Uploaded demonstration files validated strictly as untrusted data (never executed).
- Published public health references: WHO Nipah virus Fact Sheet (`https://www.who.int/news-room/fact-sheets/detail/nipah-virus`).

## 4. Dataset Statistics
| Metric | Value |
| :--- | ---: |
| Selected Files | {s.get('selectedFileCount', 0)} |
| Total Records | {s.get('totalRecords', 0)} |
| Valid Records | {s.get('validRecords', 0)} |
| Completeness | {s.get('completenessPercent', 0)}% |
| Date Span | {s.get('dateSpan', 'Unavailable')} |

## 5. Data Quality Summary
{ins.get('data_quality', '')}

## 6. Duplicate and Invalid Records
- Missing metadata records: **{s.get('missingRecords', 0)}**
- Invalid format records: **{s.get('invalidRecords', 0)}**
- Duplicate record identifiers: **{s.get('duplicateRecords', 0)}**

## 7. Historical Coverage
{ins.get('historical_coverage', '')}

## 8. AI-Generated Descriptive Insights
**Source:** {ins.get('source_label', 'Local statistical summary')}

{chr(10).join(f'- {line}' for line in obs) if obs else '- No additional observations.'}

## 9. Educational Molecular Comparison
BioScope displays original fictional 3D reference and modified molecular models solely to illustrate the general concept of structural variation. The illustrated difference is **not** derived from uploaded dataset records or Nipah virus predictions.

## 10. Published Clinical Organ Information
- **Brain (Central Nervous System):** Nipah disease can cause encephalitis (inflammation of the brain).
- **Lungs (Respiratory System):** Nipah disease may involve respiratory complications including cough and difficulty breathing.
- *Clinical context originates from verified WHO publications, independent of uploaded datasets.*

## 11. Data Quality Recommendations
{chr(10).join(f'- {r}' for r in recs) if recs else '- No recommendations generated.'}

## 12. Limitations
{chr(10).join(f'- {l}' for l in lims) if lims else '- No pathogen prediction, receptor affinity, immune escape, or progression modeling is performed.'}

## 13. Scientific References
- WHO Nipah virus Fact Sheet: https://www.who.int/news-room/fact-sheets/detail/nipah-virus
- WHO Disease Outbreak News: https://www.who.int/emergencies/disease-outbreak-news
"""


def build_eval_markdown_report(analysis: dict[str, Any]) -> str:
    now = datetime.now(timezone.utc).isoformat()
    aid = analysis.get("analysisId", "local")
    m = analysis.get("metrics", {})
    tests = analysis.get("testCases", [])
    passed = [t for t in tests if t.get("status") == "passed"]
    failed = [t for t in tests if t.get("status") == "failed"]
    pending = [t for t in tests if t.get("status") in ("not_run", "warning")]

    rows = "\n".join(
        f"| {t.get('id')} | {t.get('name')} | {t.get('status')} | {t.get('durationMs', '—')} ms | {t.get('actual', '')} |"
        for t in tests
    ) or "| — | No tests executed | not_run | — | — |"

    return f"""# BioScope Evaluation Report

- **Analysis ID:** `{aid}`
- **Generated:** {now}

## 1. Evaluation Scope
Automated software validation tests verifying schema handling, security rejections, date preservation, fallback behavior, and Markdown reporting. Does **not** measure biological or pathogen prediction performance.

## 2. Synthetic Test Dataset
Controlled non-biological JSON, CSV, and synthetic FASTA fixtures with known expected pass/flag labels.

## 3. Validation Methodology
Positive class = record or file requiring a validation flag (`invalid`, `missing`, or `duplicate`).

## 4. Ground-Truth Availability
{'Available (synthetic validation test labels)' if m.get('evaluated') else 'Not Evaluated — run software validation suite'}

## 5. Measured Validation Accuracy
{f"{round(m['accuracy']*100, 2)}%" if m.get('accuracy') is not None else 'Not Evaluated'}

## 6. Precision
{m.get('precision') if m.get('precision') is not None else 'Not Evaluated'}

## 7. Recall
{m.get('recall') if m.get('recall') is not None else 'Not Evaluated'}

## 8. F1 Score
{m.get('f1') if m.get('f1') is not None else 'Not Evaluated'}

## 9. Confusion Matrix
| | Predicted Flag | Predicted Valid |
| :--- | ---: | ---: |
| **Actual Flag** | TP: {m.get('tp', 0)} | FN: {m.get('fn', 0)} |
| **Actual Valid** | FP: {m.get('fp', 0)} | TN: {m.get('tn', 0)} |

## 10. Test Cases
| ID | Name | Status | Duration | Actual |
| :--- | :--- | :--- | ---: | :--- |
{rows}

## 11. Passed Tests
{len(passed)} passed.

## 12. Failed Tests
{len(failed)} failed.

## 13. Pending Tests
{len(pending)} pending/manual.

## 14. Execution Summary
Executed {len(passed) + len(failed)} automated checks ({len(pending)} pending or hardware-only).

## 15. Limitations
Software validation accuracy reflects parser and validator correctness on synthetic fixtures only—never biological prediction AUROC or clinical efficacy.
"""
