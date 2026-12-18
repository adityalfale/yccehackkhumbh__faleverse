"""
Read-only MCP-compatible knowledge & tool server for BioScope.
Exposes deterministic, strictly non-predictive educational tools:
- get_verified_disease_info
- get_glossary_definition
- get_dataset_metadata
- get_source_references
- get_anatomy_annotation
- explain_visualization
"""

from typing import Any, Optional

WHO_SUMMARY = {
    "virus_name": "Nipah virus",
    "abbreviation": "NiV",
    "category": "Zoonotic viral disease (genus Henipavirus, family Paramyxoviridae)",
    "first_identification": "1998, Malaysia (Sungai Nipah)",
    "natural_reservoir": "Fruit bats (Pteropus genus)",
    "incubation_period": "Typically 4–14 days (rarely up to 45 days)",
    "case_fatality_rate": "40%–75% (WHO estimate; varies by outbreak and clinical care)",
    "treatment": "No licensed specific antiviral drug. Early intensive supportive care is recommended.",
    "vaccine": "No licensed human or animal vaccine currently available. Priority R&D disease.",
    "source_url": "https://www.who.int/news-room/fact-sheets/detail/nipah-virus",
}

GLOSSARY = {
    "mutation": "A change in a genetic sequence compared to a reference sequence. Fictional example: changing 'AUG-CCU' to 'AUG-CGU'.",
    "genetic variation": "Naturally occurring sequence differences across individuals in a population.",
    "antibody": "A Y-shaped immune protein produced by B cells that recognizes and flags specific foreign targets (antigens).",
    "immune response": "Coordinated reaction of immune cells and signaling proteins to recognize and defend against foreign substances.",
    "neutral mutation": "A genetic change with no observable effect on biological function or fitness.",
    "conserved region": "A sequence segment remaining nearly unchanged across lineages because of its essential structural role.",
    "tissue tropism": "General tendency of certain agents or cells to interact with specific tissue types. BioScope does not model Nipah receptor targeting.",
    "protein structure": "The folded 3D shape of an amino-acid chain that determines mechanical and interaction roles.",
    "inflammation": "Protective tissue signaling and fluid response; excessive inflammation in brain or lungs can impair function.",
    "temporal holdout": "Validation split using earlier time periods for setup and strictly later, unseen periods for testing.",
    "auroc": "Area Under the ROC Curve: ranking separation across thresholds (0.5 = random baseline, 1.0 = perfect).",
    "recall": "True Positive Rate: TP / (TP + FN). Fraction of actual positives correctly identified.",
    "precision": "Positive Predictive Value: TP / (TP + FP). Fraction of predicted positives that are truly positive.",
    "f1": "Harmonic mean of Precision and Recall: 2 * (P * R) / (P + R).",
    "data leakage": "Unintended inclusion of test/future information during training, inflating apparent metrics.",
    "blind testing": "Evaluating on held-out records whose labels are concealed during tuning.",
}

MCP_TOOLS_MANIFEST = [
    {
        "name": "get_verified_disease_info",
        "description": "Retrieve verified WHO public health facts about Nipah virus (NiV).",
        "read_only": True,
    },
    {
        "name": "get_glossary_definition",
        "description": "Retrieve fictional, non-pathogen-specific scientific glossary definitions.",
        "read_only": True,
    },
    {
        "name": "get_dataset_metadata",
        "description": "Summarize uploaded synthetic demonstration dataset quality metrics.",
        "read_only": True,
    },
    {
        "name": "get_source_references",
        "description": "Return verified public health and open 3D anatomical source references.",
        "read_only": True,
    },
    {
        "name": "get_anatomy_annotation",
        "description": "Explain educational anatomy structures (brain, lungs, vessels, layers).",
        "read_only": True,
    },
]


def answer_mcp_query(
    question: str,
    page_context: str = "/dashboard",
    dataset_summary: Optional[dict[str, Any]] = None,
    evaluation_status: str = "Not Evaluated",
) -> dict[str, Any]:
    q = question.lower().strip()

    if "nipah" in q and any(k in q for k in ("what is", "about", "overview", "fact")):
        return {
            "answer": (
                f"{WHO_SUMMARY['virus_name']} ({WHO_SUMMARY['abbreviation']}) is a {WHO_SUMMARY['category']} "
                f"first identified in {WHO_SUMMARY['first_identification']}. Natural reservoir: {WHO_SUMMARY['natural_reservoir']}. "
                f"Typical incubation: {WHO_SUMMARY['incubation_period']}. WHO estimated CFR: {WHO_SUMMARY['case_fatality_rate']}. "
                f"{WHO_SUMMARY['treatment']} {WHO_SUMMARY['vaccine']}"
            ),
            "tool_used": "get_verified_disease_info",
            "source": WHO_SUMMARY["source_url"],
        }

    if "encephalitis" in q:
        return {
            "answer": (
                "Encephalitis is inflammation of the brain. Published clinical reports document acute encephalitis "
                "as a serious neurological complication of Nipah disease (symptoms: headache, confusion, drowsiness). "
                "BioScope shows brain anatomy strictly for education."
            ),
            "tool_used": "get_anatomy_annotation",
            "source": WHO_SUMMARY["source_url"],
        }

    if "upload" in q and "fail" in q:
        return {
            "answer": (
                "Uploads are rejected when files are empty, exceed 10 MB, have invalid UTF-8/JSON/CSV/FASTA syntax, "
                "or use unsafe extensions (.py, .js, .sh, .exe, .pkl, .pt, .onnx, .safetensors). Only .json, .csv, "
                "and synthetic .fasta/.fa/.fna files are accepted."
            ),
            "tool_used": "get_validation_rules",
            "source": "BioScope FastAPI Upload Validator",
        }

    if any(k in q for k in ("dataset", "quality", "summarize")):
        if not dataset_summary or dataset_summary.get("totalFiles", 0) == 0:
            return {
                "answer": "No synthetic demonstration dataset is loaded yet. Upload files or click 'Load Sample Dataset' on the Upload Data page.",
                "tool_used": "get_dataset_metadata",
                "source": "BioScope Session Metadata",
            }
        return {
            "answer": (
                f"Dataset summary: {dataset_summary.get('totalFiles')} file(s), "
                f"{dataset_summary.get('totalDemoRecords')} record(s), "
                f"{dataset_summary.get('validRecords')} valid ({dataset_summary.get('completenessPercent')}% completeness), "
                f"{dataset_summary.get('missingValues')} missing, {dataset_summary.get('duplicateRecords')} duplicate(s), "
                f"{dataset_summary.get('invalidRows')} invalid. Evaluation status: {evaluation_status}."
            ),
            "tool_used": "get_dataset_metadata",
            "source": "Calculated Validation Summary",
        }

    if any(k in q for k in ("graph", "chart")):
        return {
            "answer": (
                "Charts strictly separate verified WHO/MoHFW historical aggregate outbreak figures (never future predictions) "
                "from calculated quality metrics derived from uploaded synthetic demonstration records."
            ),
            "tool_used": "explain_visualization",
            "source": "BioScope Data Integrity Policy",
        }

    if any(k in q for k in ("anatomical", "structure", "organ", "brain", "lung")):
        return {
            "answer": (
                "The Interactive Explorer highlights the brain and both lungs with a slow clinical pulse to indicate "
                "documented neurological and respiratory complications of Nipah disease. Other systems remain in natural "
                "anatomical colors. These illustrations are non-predictive."
            ),
            "tool_used": "get_anatomy_annotation",
            "source": "BioScope 3D Explorer Metadata",
        }

    for term, definition in GLOSSARY.items():
        if term in q:
            return {
                "answer": f"{term.title()}: {definition}",
                "tool_used": "get_glossary_definition",
                "source": "BioScope Scientific Glossary (MCP)",
            }

    if "reference" in q or "source" in q:
        return {
            "answer": "Primary references: WHO Nipah virus Fact Sheet (who.int), WHO Disease Outbreak News, MoHFW India briefs, NIH 3D (CC-BY 4.0), and Z-Anatomy / BodyParts3D (CC BY-SA 4.0).",
            "tool_used": "get_source_references",
            "source": "BioScope Reference Registry",
        }

    return {
        "answer": (
            f"Context: {page_context}. Ask about Nipah virus facts, encephalitis, glossary terms "
            "(mutation, antibody, protein structure, temporal holdout, AUROC, recall), dataset quality, "
            "or why an upload failed."
        ),
        "tool_used": "list_mcp_tools",
        "source": "BioScope FastAPI MCP Server",
    }
