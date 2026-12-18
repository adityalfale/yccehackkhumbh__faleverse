from datetime import datetime, timezone


def compute_synthetic_demo_evaluation() -> dict:
    """
    Genuinely computes binary classification metrics (AUROC, Recall, Precision, F1)
    on a strictly fictional, non-biological 1D numeric threshold dataset to illustrate
    evaluation methodology. Zero relation to Nipah biology or predictions.
    """
    raw_points = [12, 18, 25, 31, 40, 44, 52, 58, 63, 70, 74, 81, 88, 92, 95, 102]
    samples = []
    for idx, x in enumerate(raw_points):
        y_true = 1 if x >= 55 else 0
        raw_score = (x - 20) / 80.0
        if idx == 6:
            raw_score -= 0.24
        elif idx == 8:
            raw_score += 0.14
        elif idx == 5:
            raw_score += 0.34
        elif idx == 9:
            raw_score -= 0.28
        score = max(0.02, min(0.98, raw_score))
        samples.append((y_true, score))

    threshold = 0.5
    tp = fp = fn = 0
    for y_true, score in samples:
        pred = 1 if score >= threshold else 0
        if pred == 1 and y_true == 1:
            tp += 1
        elif pred == 1 and y_true == 0:
            fp += 1
        elif pred == 0 and y_true == 1:
            fn += 1

    precision = tp / (tp + fp) if (tp + fp) else 0.0
    recall = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) else 0.0

    pos = [s for y, s in samples if y == 1]
    neg = [s for y, s in samples if y == 0]
    wins = 0.0
    for p in pos:
        for n in neg:
            if p > n:
                wins += 1.0
            elif p == n:
                wins += 0.5
    auroc = wins / (len(pos) * len(neg)) if (pos and neg) else 0.5

    return {
        "label": "Synthetic Non-Biological Demo",
        "method": "Deterministic 1D threshold classifier on 16 fictional numeric values",
        "sample_size": len(samples),
        "auroc": round(auroc, 3),
        "recall": round(recall, 3),
        "precision": round(precision, 3),
        "f1": round(f1, 3),
        "random_baseline": 0.5,
        "computed_at": datetime.now(timezone.utc).isoformat(),
        "disclaimer": (
            "Genuinely calculated from a fictional non-biological dataset solely for educational "
            "explanation of AUROC, Recall, Precision, and F1. Performs no pathogen prediction."
        ),
    }
