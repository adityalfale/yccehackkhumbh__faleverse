"""
Genuine software validation metrics calculated strictly on controlled
non-biological synthetic fixtures with known ground-truth labels.
Positive class = record/file requiring a validation flag.
"""

from typing import Optional


def compute_confusion_metrics(
    labeled_outcomes: list[tuple[bool, bool]],
) -> dict[str, Optional[float] | int | bool | str]:
    """
    labeled_outcomes: list of (ground_truth_should_flag, actual_flagged)
    """
    if not labeled_outcomes:
        return {
            "evaluated": False,
            "label": "Not Evaluated",
            "total": 0,
            "tp": 0,
            "fp": 0,
            "fn": 0,
            "tn": 0,
            "accuracy": None,
            "precision": None,
            "recall": None,
            "f1": None,
        }

    tp = fp = fn = tn = 0
    for expected_flag, actual_flag in labeled_outcomes:
        if expected_flag and actual_flag:
            tp += 1
        elif not expected_flag and actual_flag:
            fp += 1
        elif expected_flag and not actual_flag:
            fn += 1
        else:
            tn += 1

    total = tp + fp + fn + tn
    accuracy = round((tp + tn) / total, 4) if total else None
    precision = round(tp / (tp + fp), 4) if (tp + fp) else None
    recall = round(tp / (tp + fn), 4) if (tp + fn) else None
    f1 = (
        round((2 * precision * recall) / (precision + recall), 4)
        if (precision is not None and recall is not None and (precision + recall) > 0)
        else 0.0 if (precision is not None and recall is not None) else None
    )

    return {
        "evaluated": True,
        "label": "Evaluated (Synthetic Validation Fixtures)",
        "total": total,
        "tp": tp,
        "fp": fp,
        "fn": fn,
        "tn": tn,
        "accuracy": accuracy,
        "precision": precision,
        "recall": recall,
        "f1": f1,
    }
