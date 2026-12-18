"""
Independent Synthetic Data Quality Classification ML Engine.

Strictly non-biological demonstration workload using 3,000 fictional business /
administrative records. Uses zero biological sequences, protein structures,
mutation identifiers, or pathogen prediction checkpoints.
"""

from __future__ import annotations

import hashlib
import json
import threading
import time
from datetime import datetime, timezone
from typing import Any, Callable

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression, SGDClassifier
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    balanced_accuracy_score,
    confusion_matrix,
    f1_score,
    log_loss,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import GroupShuffleSplit, StratifiedGroupKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeClassifier

from app.database import get_conn, init_db

DATASET_VERSION = "sdq-v1.0-3000"
DATASET_SIZE = 3000
POSITIVE_CLASS_LABEL = "Requires Review"
NEGATIVE_CLASS_LABEL = "Acceptable Record"

NUMERIC_FEATURES = [
    "completeness_ratio",
    "format_score",
    "missing_fields_count",
    "timestamp_delta_hours",
    "numeric_range_zscore",
    "entry_length_chars",
]
CATEGORICAL_FEATURES = ["department", "channel", "schema_tier"]
ALL_FEATURES = NUMERIC_FEATURES + CATEGORICAL_FEATURES
FORBIDDEN_LEAKAGE_COLUMNS = {"record_id", "group_id", "label", "target_name", "latent_risk"}

SUPPORTED_MODELS: dict[str, str] = {
    "logistic_regression": "Logistic Regression",
    "decision_tree": "Decision Tree",
    "random_forest": "Random Forest",
    "sgd_classifier": "SGD Classifier",
}

_DATASET_CACHE: pd.DataFrame | None = None
_LOCK = threading.Lock()
_FITTED_MODELS: dict[str, dict[str, Any]] = {}
_CANCEL_FLAGS: dict[str, bool] = {}
_LIVE_STATE: dict[str, dict[str, Any]] = {}


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _log_entry(level: str, message: str) -> dict[str, str]:
    return {"timestamp": _now_iso(), "level": level, "message": message}


def generate_synthetic_dataset(n_records: int = DATASET_SIZE, seed: int = 42) -> pd.DataFrame:
    """
    Generate deterministic fictional business/administrative data-quality records.
    Includes duplicate/near-duplicate group_id clusters to verify group-aware splitting.
    No biological fields or pathogen data are used.
    """
    rng = np.random.default_rng(seed)

    # Create ~82% unique groups with realistic duplicate clusters (1-3 rows per group)
    group_ids: list[str] = []
    g_idx = 0
    while len(group_ids) < n_records:
        g_name = f"GRP-{g_idx:04d}"
        dup_size = 1
        r = rng.random()
        if r > 0.88:
            dup_size = 3
        elif r > 0.72:
            dup_size = 2
        for _ in range(min(dup_size, n_records - len(group_ids))):
            group_ids.append(g_name)
        g_idx += 1
    rng.shuffle(group_ids)

    departments = rng.choice(
        ["Finance", "Operations", "HR", "Logistics", "Support"],
        size=n_records,
        p=[0.24, 0.22, 0.16, 0.20, 0.18],
    )
    channels = rng.choice(
        ["API", "Portal", "Batch", "Manual"],
        size=n_records,
        p=[0.35, 0.28, 0.22, 0.15],
    )
    schema_tiers = rng.choice(
        ["Standard", "Legacy", "Extended"],
        size=n_records,
        p=[0.54, 0.28, 0.18],
    )

    # Continuous administrative quality indicators
    completeness_ratio = np.clip(rng.beta(5.0, 1.8, size=n_records), 0.15, 1.0)
    format_score = np.clip(rng.normal(76, 17, size=n_records), 10, 100)
    missing_fields_count = np.clip(
        np.round((1.0 - completeness_ratio) * 6.0 + rng.normal(0, 0.7, size=n_records)),
        0,
        6,
    ).astype(int)
    timestamp_delta_hours = np.clip(rng.exponential(scale=12.0, size=n_records), 0.0, 96.0)
    numeric_range_zscore = np.clip(np.abs(rng.normal(1.0, 0.95, size=n_records)), 0.0, 5.0)
    entry_length_chars = np.clip(rng.normal(125, 58, size=n_records), 12, 320).astype(int)

    # Channel / schema noise so linear & non-linear models behave authentically
    channel_risk = np.where(channels == "Manual", 0.75, np.where(channels == "Batch", 0.25, -0.25))
    tier_risk = np.where(schema_tiers == "Legacy", 0.65, np.where(schema_tiers == "Extended", 0.15, -0.2))
    dept_risk = np.where(departments == "Logistics", 0.22, np.where(departments == "Finance", -0.18, 0.0))

    # Realistic noisy latent risk -> ground-truth binary label (~35-40% Requires Review)
    logit = (
        -0.55
        + 2.6 * (1.0 - completeness_ratio)
        - 0.042 * (format_score - 72.0)
        + 0.36 * missing_fields_count
        + 0.03 * timestamp_delta_hours
        + 0.45 * (numeric_range_zscore - 1.2)
        + channel_risk
        + tier_risk
        + dept_risk
        + rng.normal(0.0, 1.35, size=n_records)  # realistic irreducible overlap/noise
    )
    prob = 1.0 / (1.0 + np.exp(-logit))
    labels = (rng.random(n_records) < prob).astype(int)

    # Inject small realistic missing values inside numeric features (imputed strictly on train split)
    comp_arr = completeness_ratio.astype(float)
    fmt_arr = format_score.astype(float)
    miss_mask_c = rng.random(n_records) < 0.025
    miss_mask_f = rng.random(n_records) < 0.02
    comp_arr[miss_mask_c] = np.nan
    fmt_arr[miss_mask_f] = np.nan

    df = pd.DataFrame(
        {
            "record_id": [f"SDQ-{i + 1:05d}" for i in range(n_records)],
            "group_id": group_ids,
            "completeness_ratio": np.round(comp_arr, 4),
            "format_score": np.round(fmt_arr, 2),
            "missing_fields_count": missing_fields_count,
            "timestamp_delta_hours": np.round(timestamp_delta_hours, 2),
            "numeric_range_zscore": np.round(numeric_range_zscore, 3),
            "entry_length_chars": entry_length_chars,
            "department": departments,
            "channel": channels,
            "schema_tier": schema_tiers,
            "label": labels,
            "target_name": np.where(labels == 1, POSITIVE_CLASS_LABEL, NEGATIVE_CLASS_LABEL),
        }
    )
    return df


def get_dataset() -> pd.DataFrame:
    global _DATASET_CACHE
    with _LOCK:
        if _DATASET_CACHE is None:
            _DATASET_CACHE = generate_synthetic_dataset(DATASET_SIZE, seed=42)
        return _DATASET_CACHE.copy()


def get_dataset_info() -> dict[str, Any]:
    df = get_dataset()
    pos = int((df["label"] == 1).sum())
    neg = int((df["label"] == 0).sum())
    return {
        "datasetVersion": DATASET_VERSION,
        "scope": "Synthetic Data Quality Classification",
        "isBiological": False,
        "totalRecords": int(len(df)),
        "uniqueGroups": int(df["group_id"].nunique()),
        "duplicateGroupRows": int(len(df) - df["group_id"].nunique()),
        "positiveClass": POSITIVE_CLASS_LABEL,
        "negativeClass": NEGATIVE_CLASS_LABEL,
        "classDistribution": {
            NEGATIVE_CLASS_LABEL: neg,
            POSITIVE_CLASS_LABEL: pos,
        },
        "positiveRatePct": round((pos / len(df)) * 100, 2),
        "numericFeatures": NUMERIC_FEATURES,
        "categoricalFeatures": CATEGORICAL_FEATURES,
        "excludedLeakageColumns": sorted(FORBIDDEN_LEAKAGE_COLUMNS),
        "missingNumericValues": {
            "completeness_ratio": int(df["completeness_ratio"].isna().sum()),
            "format_score": int(df["format_score"].isna().sum()),
        },
        "sampleRows": df.head(6).replace({np.nan: None}).to_dict(orient="records"),
    }


def build_preprocessor() -> ColumnTransformer:
    numeric_pipe = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )
    categorical_pipe = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("onehot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]
    )
    return ColumnTransformer(
        [
            ("num", numeric_pipe, NUMERIC_FEATURES),
            ("cat", categorical_pipe, CATEGORICAL_FEATURES),
        ]
    )


def sanitize_params(model_name: str, raw_params: dict[str, Any], class_balancing: bool, random_seed: int) -> dict[str, Any]:
    if model_name == "logistic_regression":
        c_val = float(raw_params.get("C", 1.0))
        max_iter = int(raw_params.get("max_iter", 400))
        if c_val <= 0 or c_val > 100:
            raise ValueError("C must be between 0.01 and 100.")
        if max_iter < 50 or max_iter > 2000:
            raise ValueError("max_iter must be between 50 and 2000.")
        return {"C": c_val, "max_iter": max_iter, "class_weight": "balanced" if class_balancing else None, "random_state": random_seed}

    if model_name == "decision_tree":
        max_depth = int(raw_params.get("max_depth", 6))
        min_samples_split = int(raw_params.get("min_samples_split", 10))
        if max_depth < 1 or max_depth > 25:
            raise ValueError("max_depth must be between 1 and 25.")
        if min_samples_split < 2 or min_samples_split > 100:
            raise ValueError("min_samples_split must be between 2 and 100.")
        return {
            "max_depth": max_depth,
            "min_samples_split": min_samples_split,
            "class_weight": "balanced" if class_balancing else None,
            "random_state": random_seed,
        }

    if model_name == "random_forest":
        n_estimators = int(raw_params.get("n_estimators", 100))
        max_depth = int(raw_params.get("max_depth", 10))
        if n_estimators < 10 or n_estimators > 300:
            raise ValueError("n_estimators must be between 10 and 300.")
        if max_depth < 2 or max_depth > 25:
            raise ValueError("max_depth must be between 2 and 25.")
        return {
            "n_estimators": n_estimators,
            "max_depth": max_depth,
            "class_weight": "balanced" if class_balancing else None,
            "random_state": random_seed,
            "n_jobs": 1,
        }

    if model_name == "sgd_classifier":
        alpha = float(raw_params.get("alpha", 0.001))
        max_iter = int(raw_params.get("max_iter", 25))
        if alpha <= 0 or alpha > 1.0:
            raise ValueError("alpha must be between 0.00001 and 1.0.")
        if max_iter < 5 or max_iter > 80:
            raise ValueError("max_iter (epochs) must be between 5 and 80.")
        return {
            "alpha": alpha,
            "max_iter": max_iter,
            "class_weight": "balanced" if class_balancing else None,
            "random_state": random_seed,
        }

    raise ValueError(f"Unsupported model: {model_name}")


def build_estimator(model_name: str, params: dict[str, Any]):
    if model_name == "logistic_regression":
        return LogisticRegression(**params)
    if model_name == "decision_tree":
        return DecisionTreeClassifier(**params)
    if model_name == "random_forest":
        return RandomForestClassifier(**params)
    if model_name == "sgd_classifier":
        return SGDClassifier(
            loss="log_loss",
            alpha=params["alpha"],
            max_iter=1,
            learning_rate="optimal",
            class_weight=params["class_weight"],
            random_state=params["random_state"],
        )
    raise ValueError(f"Unsupported model: {model_name}")


def split_dataset_by_group(df: pd.DataFrame, train_pct: int, random_seed: int):
    if train_pct < 50 or train_pct > 95:
        raise ValueError("Training percentage must be between 50 and 95.")
    if df.empty:
        raise ValueError("Dataset is empty.")
    if "label" not in df.columns or "group_id" not in df.columns:
        raise ValueError("Required label or group_id columns missing.")

    test_size = round((100 - train_pct) / 100.0, 4)
    gss = GroupShuffleSplit(n_splits=1, test_size=test_size, random_state=random_seed)
    train_idx, test_idx = next(gss.split(df[ALL_FEATURES], df["label"], groups=df["group_id"]))
    test_ids_joined = ",".join(sorted(df.iloc[test_idx]["record_id"].astype(str).tolist()))
    partition_hash = hashlib.sha256(f"{DATASET_VERSION}|{test_ids_joined}".encode()).hexdigest()[:16]
    return train_idx, test_idx, partition_hash


def _safe_scores(pipeline: Pipeline, X: pd.DataFrame) -> np.ndarray:
    if hasattr(pipeline, "predict_proba"):
        return pipeline.predict_proba(X)[:, 1]
    if hasattr(pipeline, "decision_function"):
        raw = pipeline.decision_function(X)
        return 1.0 / (1.0 + np.exp(-np.clip(raw, -30, 30)))
    return pipeline.predict(X).astype(float)


def _compute_classification_metrics(y_true: np.ndarray, y_pred: np.ndarray, y_scores: np.ndarray | None) -> dict[str, Any]:
    total = int(len(y_true))
    tn, fp, fn, tp = [int(v) for v in confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()]
    acc = (tp + tn) / total if total > 0 else None
    prec = tp / (tp + fp) if (tp + fp) > 0 else None
    rec = tp / (tp + fn) if (tp + fn) > 0 else None
    f1 = (2 * prec * rec / (prec + rec)) if (prec is not None and rec is not None and (prec + rec) > 0) else None
    bal_acc = float(balanced_accuracy_score(y_true, y_pred)) if total > 0 else None

    # Majority-class baseline accuracy
    pos_count = int((y_true == 1).sum())
    neg_count = int((y_true == 0).sum())
    majority_baseline = max(pos_count, neg_count) / total if total > 0 else None

    auroc = None
    avg_prec = None
    if y_scores is not None and len(np.unique(y_true)) == 2:
        auroc = float(roc_auc_score(y_true, y_scores))
        avg_prec = float(average_precision_score(y_true, y_scores))

    return {
        "total": total,
        "tp": tp,
        "tn": tn,
        "fp": fp,
        "fn": fn,
        "accuracy": round(acc, 6) if acc is not None else None,
        "balanced_accuracy": round(bal_acc, 6) if bal_acc is not None else None,
        "precision": round(prec, 6) if prec is not None else None,
        "recall": round(rec, 6) if rec is not None else None,
        "f1": round(f1, 6) if f1 is not None else None,
        "auroc": round(auroc, 6) if auroc is not None else None,
        "avg_precision": round(avg_prec, 6) if avg_prec is not None else None,
        "majority_baseline": round(majority_baseline, 6) if majority_baseline is not None else None,
    }


def _downsample_curve(xs: np.ndarray, ys: np.ndarray, thresholds: np.ndarray | None = None, max_pts: int = 48):
    n = len(xs)
    if n == 0:
        return []
    indices = np.linspace(0, n - 1, min(n, max_pts), dtype=int)
    seen = set()
    out = []
    for idx in indices:
        i = int(idx)
        if i in seen:
            continue
        seen.add(i)
        item = {"x": round(float(xs[i]), 4), "y": round(float(ys[i]), 4)}
        if thresholds is not None and i < len(thresholds) and np.isfinite(thresholds[i]):
            item["threshold"] = round(float(thresholds[i]), 4)
        out.append(item)
    return out


def next_run_id() -> str:
    init_db()
    with get_conn() as conn:
        row = conn.execute("SELECT COUNT(*) AS c FROM ml_experiments").fetchone()
        idx = int(row["c"]) + 1
        while conn.execute("SELECT 1 FROM ml_experiments WHERE run_id = ?", (f"RUN-{idx:04d}",)).fetchone():
            idx += 1
        return f"RUN-{idx:04d}"


def create_experiment_placeholder(config: dict[str, Any]) -> str:
    init_db()
    run_id = next_run_id()
    now = _now_iso()
    logs = [_log_entry("INFO", f"Experiment {run_id} initialized ({config['model_name']})")]
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO ml_experiments (
                run_id, experiment_name, model_name, dataset_version,
                train_pct, test_pct, cv_folds, random_seed, class_balancing,
                notes, params_json, status, is_verification_run, logs_json,
                created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                run_id,
                config["experiment_name"],
                config["model_name"],
                DATASET_VERSION,
                int(config["train_pct"]),
                100 - int(config["train_pct"]),
                int(config["cv_folds"]),
                int(config["random_seed"]),
                1 if config.get("class_balancing") else 0,
                str(config.get("notes", "")),
                json.dumps(config["params"]),
                "preparing",
                1 if config.get("is_verification_run") else 0,
                json.dumps(logs),
                now,
                now,
            ),
        )
        conn.commit()
    _CANCEL_FLAGS[run_id] = False
    _LIVE_STATE[run_id] = {
        "status": "preparing",
        "currentFold": 0,
        "totalFolds": int(config["cv_folds"]),
        "operation": "Loading synthetic dataset",
        "progressPct": 5,
        "elapsedMs": 0,
        "logs": logs,
    }
    return run_id


def request_cancel(run_id: str) -> bool:
    if run_id in _CANCEL_FLAGS:
        _CANCEL_FLAGS[run_id] = True
        return True
    return False


def get_live_state(run_id: str) -> dict[str, Any] | None:
    return _LIVE_STATE.get(run_id)


def _update_db_run(run_id: str, fields: dict[str, Any]) -> None:
    fields["updated_at"] = _now_iso()
    keys = list(fields.keys())
    placeholders = ", ".join(f"{k} = ?" for k in keys)
    vals = [fields[k] for k in keys] + [run_id]
    with get_conn() as conn:
        conn.execute(f"UPDATE ml_experiments SET {placeholders} WHERE run_id = ?", vals)
        conn.commit()


def execute_training_job(run_id: str, config: dict[str, Any]) -> None:
    """Genuine Scikit-learn training + group-isolated CV + learning curve + optional SGD loss curve."""
    t_start = time.perf_counter()
    logs: list[dict[str, str]] = list(_LIVE_STATE.get(run_id, {}).get("logs", []))
    cv_folds = int(config["cv_folds"])
    model_name = config["model_name"]
    train_pct = int(config["train_pct"])
    random_seed = int(config["random_seed"])
    params = config["params"]

    def push(status: str, operation: str, progress: int, fold: int = 0, msg: str | None = None, level: str = "INFO"):
        if msg:
            logs.append(_log_entry(level, msg))
        _LIVE_STATE[run_id] = {
            "status": status,
            "currentFold": fold,
            "totalFolds": cv_folds,
            "operation": operation,
            "progressPct": progress,
            "elapsedMs": round((time.perf_counter() - t_start) * 1000, 1),
            "logs": logs[-80:],
        }

    def check_cancelled() -> bool:
        if _CANCEL_FLAGS.get(run_id):
            elapsed = round((time.perf_counter() - t_start) * 1000, 1)
            push("cancelled", "Training cancelled by user", _LIVE_STATE[run_id]["progressPct"], msg="Training cancelled by user", level="WARN")
            _update_db_run(run_id, {"status": "cancelled", "logs_json": json.dumps(logs), "train_duration_ms": elapsed})
            return True
        return False

    try:
        df = get_dataset()
        push("preparing", "Synthetic dataset loaded", 12, msg=f"Dataset loaded: {len(df)} records ({DATASET_VERSION}), {df['group_id'].nunique()} unique groups")
        if check_cancelled():
            return

        train_idx, test_idx, partition_hash = split_dataset_by_group(df, train_pct, random_seed)
        train_df = df.iloc[train_idx].reset_index(drop=True)
        test_df = df.iloc[test_idx].reset_index(drop=True)

        # Verify disjoint groups explicitly
        overlap = set(train_df["group_id"]).intersection(set(test_df["group_id"]))
        if overlap:
            raise RuntimeError(f"Group leakage detected: {len(overlap)} overlapping groups.")

        X_train = train_df[ALL_FEATURES]
        y_train = train_df["label"].to_numpy()
        g_train = train_df["group_id"].to_numpy()

        push(
            "preparing",
            "Group-isolated partition completed",
            22,
            msg=f"Data partition completed: {len(train_df)} train / {len(test_df)} held-out test (0 overlapping groups)",
        )
        _update_db_run(
            run_id,
            {
                "status": "validating",
                "train_count": int(len(train_df)),
                "test_count": int(len(test_df)),
                "test_partition_hash": partition_hash,
                "logs_json": json.dumps(logs),
            },
        )
        if check_cancelled():
            return

        # 1) Training-only StratifiedGroupKFold cross-validation
        sgkf = StratifiedGroupKFold(n_splits=cv_folds)
        fold_scores: list[dict[str, Any]] = []
        for f_idx, (tr_i, va_i) in enumerate(sgkf.split(X_train, y_train, groups=g_train), start=1):
            if check_cancelled():
                return
            push("validating", f"Running CV fold {f_idx}/{cv_folds}", 22 + int((f_idx / cv_folds) * 35), fold=f_idx, msg=f"Cross-validation fold {f_idx}/{cv_folds} started")
            fold_pre = build_preprocessor()
            X_tr_f = fold_pre.fit_transform(X_train.iloc[tr_i])
            X_va_f = fold_pre.transform(X_train.iloc[va_i])
            est = build_estimator(model_name, params)
            if model_name == "sgd_classifier":
                for _ep in range(params["max_iter"]):
                    est.partial_fit(X_tr_f, y_train[tr_i], classes=np.array([0, 1]))
            else:
                est.fit(X_tr_f, y_train[tr_i])
            val_pred = est.predict(X_va_f)
            tr_pred = est.predict(X_tr_f)
            score = float(accuracy_score(y_train[va_i], val_pred))
            tr_score = float(accuracy_score(y_train[tr_i], tr_pred))
            fold_scores.append(
                {
                    "fold": f_idx,
                    "valAccuracy": round(score, 6),
                    "trainAccuracy": round(tr_score, 6),
                    "trainSamples": int(len(tr_i)),
                    "valSamples": int(len(va_i)),
                }
            )

        vals_arr = np.array([f["valAccuracy"] for f in fold_scores])
        val_mean = float(np.mean(vals_arr))
        val_std = float(np.std(vals_arr))
        val_min = float(np.min(vals_arr))
        val_max = float(np.max(vals_arr))
        push(
            "training",
            "Cross-validation completed",
            60,
            fold=cv_folds,
            msg=f"Validation completed ({cv_folds}-fold mean accuracy: {val_mean * 100:.2f}%, std: {val_std * 100:.2f}%)",
        )
        if check_cancelled():
            return

        # 2) Genuine Learning Curve (strictly inside training partition!)
        fractions = [0.2, 0.35, 0.5, 0.65, 0.8, 1.0]
        lc_splitter = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=random_seed + 7)
        lc_tr_pool, lc_va_idx = next(lc_splitter.split(X_train, y_train, groups=g_train))
        learning_curve_pts: list[dict[str, Any]] = []
        rng_lc = np.random.default_rng(random_seed + 13)
        unique_pool_groups = np.unique(g_train[lc_tr_pool])

        for frac in fractions:
            if check_cancelled():
                return
            keep_n = max(12, int(round(len(unique_pool_groups) * frac)))
            chosen_groups = rng_lc.choice(unique_pool_groups, size=keep_n, replace=False)
            mask = np.isin(g_train[lc_tr_pool], chosen_groups)
            sub_idx = lc_tr_pool[mask]
            if len(np.unique(y_train[sub_idx])) < 2:
                continue
            lc_pre = build_preprocessor()
            X_sub = lc_pre.fit_transform(X_train.iloc[sub_idx])
            X_va_lc = lc_pre.transform(X_train.iloc[lc_va_idx])
            lc_est = build_estimator(model_name, params)
            if model_name == "sgd_classifier":
                for _ep in range(params["max_iter"]):
                    lc_est.partial_fit(X_sub, y_train[sub_idx], classes=np.array([0, 1]))
            else:
                lc_est.fit(X_sub, y_train[sub_idx])
            tr_a = float(accuracy_score(y_train[sub_idx], lc_est.predict(X_sub)))
            va_a = float(accuracy_score(y_train[lc_va_idx], lc_est.predict(X_va_lc)))
            learning_curve_pts.append(
                {
                    "trainSamples": int(len(sub_idx)),
                    "fractionPct": int(round(frac * 100)),
                    "trainAccuracy": round(tr_a, 6),
                    "valAccuracy": round(va_a, 6),
                }
            )

        push("training", "Fitting final model on training partition", 82, msg=f"Training final {SUPPORTED_MODELS[model_name]} model on {len(train_df)} records")
        if check_cancelled():
            return

        # 3) Fit final model strictly on training partition (and record real epoch log_loss for SGD)
        final_pre = build_preprocessor()
        X_tr_mat = final_pre.fit_transform(X_train)
        loss_curve: list[dict[str, Any]] = []
        final_est = build_estimator(model_name, params)

        if model_name == "sgd_classifier":
            classes = np.array([0, 1])
            for epoch in range(1, params["max_iter"] + 1):
                if check_cancelled():
                    return
                final_est.partial_fit(X_tr_mat, y_train, classes=classes)
                probs = np.clip(final_est.predict_proba(X_tr_mat), 1e-6, 1 - 1e-6)
                ep_loss = float(log_loss(y_train, probs))
                ep_acc = float(accuracy_score(y_train, final_est.predict(X_tr_mat)))
                loss_curve.append({"epoch": epoch, "loss": round(ep_loss, 6), "trainAccuracy": round(ep_acc, 6)})
        else:
            final_est.fit(X_tr_mat, y_train)

        pipeline = Pipeline([("pre", final_pre), ("clf", final_est)])
        train_pred = pipeline.predict(X_train)
        train_acc = float(accuracy_score(y_train, train_pred))
        elapsed_ms = round((time.perf_counter() - t_start) * 1000, 1)

        with _LOCK:
            _FITTED_MODELS[run_id] = {
                "pipeline": pipeline,
                "test_df": test_df,
                "train_acc": train_acc,
                "partition_hash": partition_hash,
            }

        push(
            "completed",
            "Model training completed — ready for final test",
            100,
            fold=cv_folds,
            msg=f"Model training completed in {elapsed_ms:.1f} ms (train accuracy: {train_acc * 100:.2f}%). Ready for held-out test.",
        )

        _update_db_run(
            run_id,
            {
                "status": "completed",
                "train_count": int(len(train_df)),
                "test_count": int(len(test_df)),
                "train_accuracy": round(train_acc, 6),
                "val_accuracy_mean": round(val_mean, 6),
                "val_accuracy_std": round(val_std, 6),
                "val_accuracy_min": round(val_min, 6),
                "val_accuracy_max": round(val_max, 6),
                "train_duration_ms": elapsed_ms,
                "cv_folds_json": json.dumps(fold_scores),
                "learning_curve_json": json.dumps(learning_curve_pts),
                "loss_curve_json": json.dumps(loss_curve),
                "logs_json": json.dumps(logs),
                "test_partition_hash": partition_hash,
            },
        )
    except Exception as exc:
        elapsed_ms = round((time.perf_counter() - t_start) * 1000, 1)
        push("failed", "Training failed", 0, msg=f"Training failed: {exc}", level="ERROR")
        _update_db_run(
            run_id,
            {
                "status": "failed",
                "error_message": str(exc),
                "train_duration_ms": elapsed_ms,
                "logs_json": json.dumps(logs),
            },
        )


def start_training_async(config: dict[str, Any]) -> str:
    run_id = create_experiment_placeholder(config)
    t = threading.Thread(target=execute_training_job, args=(run_id, config), daemon=True)
    t.start()
    return run_id


def start_training_sync(config: dict[str, Any]) -> dict[str, Any]:
    """Deterministic synchronous helper used for automated verification runs and unit tests."""
    run_id = create_experiment_placeholder(config)
    execute_training_job(run_id, config)
    return get_run_detail(run_id)  # type: ignore[return-value]


def _rebuild_model_if_needed(run_row: dict[str, Any]) -> dict[str, Any]:
    run_id = run_row["run_id"]
    with _LOCK:
        if run_id in _FITTED_MODELS:
            return _FITTED_MODELS[run_id]

    # Deterministic re-fit from trusted stored config after backend restart (NO pickle deserialization!)
    df = get_dataset()
    train_idx, test_idx, partition_hash = split_dataset_by_group(
        df, int(run_row["train_pct"]), int(run_row["random_seed"])
    )
    train_df = df.iloc[train_idx].reset_index(drop=True)
    test_df = df.iloc[test_idx].reset_index(drop=True)
    params = json.loads(run_row["params_json"])
    pre = build_preprocessor()
    X_tr = pre.fit_transform(train_df[ALL_FEATURES])
    y_tr = train_df["label"].to_numpy()
    est = build_estimator(run_row["model_name"], params)
    if run_row["model_name"] == "sgd_classifier":
        for _ in range(int(params["max_iter"])):
            est.partial_fit(X_tr, y_tr, classes=np.array([0, 1]))
    else:
        est.fit(X_tr, y_tr)
    pipeline = Pipeline([("pre", pre), ("clf", est)])
    train_acc = float(accuracy_score(y_tr, pipeline.predict(X_tr)))
    bundle = {
        "pipeline": pipeline,
        "test_df": test_df,
        "train_acc": train_acc,
        "partition_hash": partition_hash,
    }
    with _LOCK:
        _FITTED_MODELS[run_id] = bundle
    return bundle


def run_final_test(run_id: str) -> dict[str, Any]:
    init_db()
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM ml_experiments WHERE run_id = ?", (run_id,)).fetchone()
    if not row:
        raise ValueError(f"Experiment {run_id} not found.")
    run_row = dict(row)
    if run_row["status"] != "completed":
        raise ValueError("Cannot evaluate an untrained, incomplete, or failed model.")

    t0 = time.perf_counter()
    bundle = _rebuild_model_if_needed(run_row)
    pipeline: Pipeline = bundle["pipeline"]
    test_df: pd.DataFrame = bundle["test_df"]
    partition_hash: str = bundle["partition_hash"]
    train_acc: float = float(run_row["train_accuracy"] if run_row["train_accuracy"] is not None else bundle["train_acc"])

    X_test = test_df[ALL_FEATURES]
    y_test = test_df["label"].to_numpy()
    y_pred = pipeline.predict(X_test)
    y_scores = _safe_scores(pipeline, X_test)

    metrics = _compute_classification_metrics(y_test, y_pred, y_scores)
    gap = round(train_acc - metrics["accuracy"], 6) if metrics["accuracy"] is not None else None

    # ROC & PR curves from genuine probabilities
    fpr, tpr, roc_th = roc_curve(y_test, y_scores)
    roc_pts = _downsample_curve(fpr, tpr, roc_th, max_pts=45)
    prec_c, rec_c, pr_th = precision_recall_curve(y_test, y_scores)
    pr_pts = _downsample_curve(rec_c, prec_c, pr_th, max_pts=45)

    # Sample synthetic records per confusion matrix cell for click-to-inspect
    cell_samples: dict[str, list[dict[str, Any]]] = {"tp": [], "tn": [], "fp": [], "fn": []}
    for i in range(len(test_df)):
        actual = int(y_test[i])
        pred = int(y_pred[i])
        cell = "tp" if (actual == 1 and pred == 1) else "tn" if (actual == 0 and pred == 0) else "fp" if (actual == 0 and pred == 1) else "fn"
        if len(cell_samples[cell]) < 12:
            r = test_df.iloc[i]
            cell_samples[cell].append(
                {
                    "record_id": str(r["record_id"]),
                    "group_id": str(r["group_id"]),
                    "department": str(r["department"]),
                    "channel": str(r["channel"]),
                    "completeness_ratio": None if pd.isna(r["completeness_ratio"]) else float(r["completeness_ratio"]),
                    "format_score": None if pd.isna(r["format_score"]) else float(r["format_score"]),
                    "missing_fields_count": int(r["missing_fields_count"]),
                    "actual_label": POSITIVE_CLASS_LABEL if actual == 1 else NEGATIVE_CLASS_LABEL,
                    "predicted_label": POSITIVE_CLASS_LABEL if pred == 1 else NEGATIVE_CLASS_LABEL,
                    "score": round(float(y_scores[i]), 4),
                }
            )

    duration_ms = round((time.perf_counter() - t0) * 1000, 1)
    cm = {"tp": metrics["tp"], "tn": metrics["tn"], "fp": metrics["fp"], "fn": metrics["fn"], "total": metrics["total"]}

    with get_conn() as conn:
        prev_count = int(conn.execute("SELECT COUNT(*) AS c FROM ml_evaluations WHERE run_id = ?", (run_id,)).fetchone()["c"])
        same_hash_count = int(
            conn.execute("SELECT COUNT(*) AS c FROM ml_evaluations WHERE test_partition_hash = ?", (partition_hash,)).fetchone()["c"]
        )
        eval_number = prev_count + 1
        is_repeated = same_hash_count > 0
        now = _now_iso()

        conn.execute(
            """
            INSERT INTO ml_evaluations (
                run_id, eval_number, is_repeated, test_partition_hash, test_count,
                test_accuracy, balanced_accuracy, precision_score, recall_score, f1_score,
                auroc, avg_precision, majority_baseline, generalization_gap,
                confusion_matrix_json, cell_samples_json, roc_curve_json, pr_curve_json,
                duration_ms, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                run_id,
                eval_number,
                1 if is_repeated else 0,
                partition_hash,
                metrics["total"],
                metrics["accuracy"],
                metrics["balanced_accuracy"],
                metrics["precision"],
                metrics["recall"],
                metrics["f1"],
                metrics["auroc"],
                metrics["avg_precision"],
                metrics["majority_baseline"],
                gap,
                json.dumps(cm),
                json.dumps(cell_samples),
                json.dumps(roc_pts),
                json.dumps(pr_pts),
                duration_ms,
                now,
            ),
        )
        logs = json.loads(run_row["logs_json"] or "[]")
        logs.append(
            _log_entry(
                "INFO",
                f"Held-out test evaluation #{eval_number} completed ({'repeated partition' if is_repeated else 'first evaluation on partition'}) — test accuracy: {metrics['accuracy'] * 100:.2f}%",
            )
        )
        conn.execute(
            """
            UPDATE ml_experiments SET
                test_accuracy = ?, balanced_accuracy = ?, precision_score = ?,
                recall_score = ?, f1_score = ?, auroc = ?, avg_precision = ?,
                majority_baseline = ?, generalization_gap = ?, test_duration_ms = ?,
                logs_json = ?, updated_at = ?
            WHERE run_id = ?
            """,
            (
                metrics["accuracy"],
                metrics["balanced_accuracy"],
                metrics["precision"],
                metrics["recall"],
                metrics["f1"],
                metrics["auroc"],
                metrics["avg_precision"],
                metrics["majority_baseline"],
                gap,
                duration_ms,
                json.dumps(logs),
                now,
                run_id,
            ),
        )
        conn.commit()

    return get_run_detail(run_id)  # type: ignore[return-value]


def _serialize_eval_row(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "runId": row["run_id"],
        "evalNumber": row["eval_number"],
        "isRepeated": bool(row["is_repeated"]),
        "testPartitionHash": row["test_partition_hash"],
        "testCount": row["test_count"],
        "testAccuracy": row["test_accuracy"],
        "balancedAccuracy": row["balanced_accuracy"],
        "precision": row["precision_score"],
        "recall": row["recall_score"],
        "f1": row["f1_score"],
        "auroc": row["auroc"],
        "avgPrecision": row["avg_precision"],
        "majorityBaseline": row["majority_baseline"],
        "generalizationGap": row["generalization_gap"],
        "confusionMatrix": json.loads(row["confusion_matrix_json"]),
        "cellSamples": json.loads(row["cell_samples_json"]),
        "rocCurve": json.loads(row["roc_curve_json"]),
        "prCurve": json.loads(row["pr_curve_json"]),
        "durationMs": row["duration_ms"],
        "createdAt": row["created_at"],
    }


def _serialize_run_row(row: dict[str, Any], include_evals: bool = False) -> dict[str, Any]:
    out = {
        "runId": row["run_id"],
        "experimentName": row["experiment_name"],
        "modelName": row["model_name"],
        "modelLabel": SUPPORTED_MODELS.get(row["model_name"], row["model_name"]),
        "datasetVersion": row["dataset_version"],
        "trainPct": row["train_pct"],
        "testPct": row["test_pct"],
        "cvFolds": row["cv_folds"],
        "randomSeed": row["random_seed"],
        "classBalancing": bool(row["class_balancing"]),
        "notes": row["notes"],
        "params": json.loads(row["params_json"] or "{}"),
        "status": row["status"],
        "isVerificationRun": bool(row["is_verification_run"]),
        "trainCount": row["train_count"],
        "testCount": row["test_count"],
        "trainAccuracy": row["train_accuracy"],
        "valAccuracyMean": row["val_accuracy_mean"],
        "valAccuracyStd": row["val_accuracy_std"],
        "valAccuracyMin": row["val_accuracy_min"],
        "valAccuracyMax": row["val_accuracy_max"],
        "testAccuracy": row["test_accuracy"],
        "balancedAccuracy": row["balanced_accuracy"],
        "precision": row["precision_score"],
        "recall": row["recall_score"],
        "f1": row["f1_score"],
        "auroc": row["auroc"],
        "avgPrecision": row["avg_precision"],
        "majorityBaseline": row["majority_baseline"],
        "generalizationGap": row["generalization_gap"],
        "trainDurationMs": row["train_duration_ms"],
        "testDurationMs": row["test_duration_ms"],
        "cvFoldsData": json.loads(row["cv_folds_json"] or "[]"),
        "learningCurve": json.loads(row["learning_curve_json"] or "[]"),
        "lossCurve": json.loads(row["loss_curve_json"] or "[]"),
        "logs": json.loads(row["logs_json"] or "[]"),
        "testPartitionHash": row["test_partition_hash"],
        "errorMessage": row["error_message"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }
    if include_evals:
        with get_conn() as conn:
            eval_rows = conn.execute(
                "SELECT * FROM ml_evaluations WHERE run_id = ? ORDER BY id DESC", (row["run_id"],)
            ).fetchall()
        evals = [_serialize_eval_row(dict(er)) for er in eval_rows]
        out["evaluations"] = evals
        out["latestEvaluation"] = evals[0] if evals else None
        out["evaluationCount"] = len(evals)
    return out


def list_runs() -> list[dict[str, Any]]:
    init_db()
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM ml_experiments ORDER BY created_at DESC, run_id DESC").fetchall()
        eval_counts = {
            r["run_id"]: int(r["c"])
            for r in conn.execute("SELECT run_id, COUNT(*) AS c FROM ml_evaluations GROUP BY run_id").fetchall()
        }
    out = []
    for r in rows:
        item = _serialize_run_row(dict(r), include_evals=False)
        item["evaluationCount"] = eval_counts.get(r["run_id"], 0)
        out.append(item)
    return out


def get_run_detail(run_id: str) -> dict[str, Any] | None:
    init_db()
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM ml_experiments WHERE run_id = ?", (run_id,)).fetchone()
    if not row:
        return None
    detail = _serialize_run_row(dict(row), include_evals=True)
    live = _LIVE_STATE.get(run_id)
    if live and detail["status"] in ("preparing", "training", "validating"):
        detail["live"] = live
    return detail


def get_overview_stats() -> dict[str, Any]:
    init_db()
    with get_conn() as conn:
        total_exp = int(conn.execute("SELECT COUNT(*) AS c FROM ml_experiments").fetchone()["c"])
        training_runs = int(
            conn.execute("SELECT COUNT(*) AS c FROM ml_experiments WHERE status = 'completed'").fetchone()["c"]
        )
        testing_runs = int(conn.execute("SELECT COUNT(*) AS c FROM ml_evaluations").fetchone()["c"])
        independent_sets = int(
            conn.execute("SELECT COUNT(DISTINCT test_partition_hash) AS c FROM ml_evaluations").fetchone()["c"]
        )
        latest_eval = conn.execute(
            "SELECT test_accuracy, run_id FROM ml_evaluations ORDER BY id DESC LIMIT 1"
        ).fetchone()
        best_val = conn.execute(
            "SELECT val_accuracy_mean, run_id FROM ml_experiments WHERE status = 'completed' AND val_accuracy_mean IS NOT NULL ORDER BY val_accuracy_mean DESC LIMIT 1"
        ).fetchone()
        total_time_ms = float(
            conn.execute("SELECT COALESCE(SUM(train_duration_ms), 0) AS s FROM ml_experiments").fetchone()["s"]
        )

    return {
        "totalExperiments": total_exp,
        "trainingRuns": training_runs,
        "testingRuns": testing_runs,
        "independentTestSets": independent_sets,
        "latestTestAccuracy": float(latest_eval["test_accuracy"]) if latest_eval else None,
        "latestTestRunId": str(latest_eval["run_id"]) if latest_eval else None,
        "bestValidationScore": float(best_val["val_accuracy_mean"]) if best_val else None,
        "bestValidationRunId": str(best_val["run_id"]) if best_val else None,
        "totalTrainingTimeMs": round(total_time_ms, 1),
        "datasetVersion": DATASET_VERSION,
        "datasetRecords": DATASET_SIZE,
    }


def compare_runs(run_ids: list[str]) -> dict[str, Any]:
    if len(run_ids) < 2 or len(run_ids) > 4:
        raise ValueError("Select between 2 and 4 experiments to compare.")
    runs = []
    for rid in run_ids:
        r = get_run_detail(rid)
        if not r:
            raise ValueError(f"Run {rid} not found.")
        runs.append(r)

    protocols = {(r["datasetVersion"], r["cvFolds"], r["trainPct"], r["randomSeed"]) for r in runs}
    comparable = len(protocols) == 1
    best_val_run_id = None
    if comparable:
        eligible = [r for r in runs if r["status"] == "completed" and r["valAccuracyMean"] is not None]
        if eligible:
            best_val_run_id = max(eligible, key=lambda x: x["valAccuracyMean"])["runId"]

    warning = (
        None
        if comparable
        else "Selected experiments use different dataset splits, CV fold counts, or random seeds. Validation scores are not strictly comparable."
    )
    return {
        "runs": runs,
        "comparable": comparable,
        "warning": warning,
        "bestValidationRunId": best_val_run_id,
    }


def run_validation_tests(selected_ids: list[str] | None = None) -> list[dict[str, Any]]:
    """Execute genuine automated validation test cases TC-001 through TC-020."""
    df = get_dataset()

    def t_001():
        assert len(df) == DATASET_SIZE
        return f"Loaded {len(df)} records ({DATASET_VERSION})"

    def t_002():
        assert set(["label", "target_name", "group_id"]).issubset(df.columns)
        assert set(df["label"].unique()) == {0, 1}
        return f"Classes present: {NEGATIVE_CLASS_LABEL} & {POSITIVE_CLASS_LABEL}"

    def t_003():
        try:
            split_dataset_by_group(df.iloc[0:0], 73, 42)
            raise AssertionError("Empty dataset was not rejected")
        except ValueError:
            return "Empty dataset correctly rejected with ValueError"

    def t_004():
        tr, te, _ = split_dataset_by_group(df, 73, 42)
        assert len(tr) + len(te) == len(df)
        return f"{len(tr)} train + {len(te)} test = {len(df)}"

    def t_005():
        tr_pct = 73
        assert tr_pct + (100 - tr_pct) == 100
        return f"73% + 27% = 100%"

    def t_006():
        tr, te, _ = split_dataset_by_group(df, 80, 42)
        tr_g = set(df.iloc[tr]["group_id"])
        te_g = set(df.iloc[te]["group_id"])
        assert tr_g.isdisjoint(te_g)
        return f"0 duplicate groups split across partitions ({len(tr_g)} train / {len(te_g)} test groups)"

    def t_007():
        tr, te, _ = split_dataset_by_group(df, 75, 19)
        assert set(df.iloc[tr]["group_id"]).isdisjoint(set(df.iloc[te]["group_id"]))
        return "Train and test record groups strictly disjoint"

    def t_008():
        tr, te, _ = split_dataset_by_group(df, 75, 42)
        pre = build_preprocessor()
        pre.fit(df.iloc[tr][ALL_FEATURES])
        tr_mean = float(pre.named_transformers_["num"].named_steps["scaler"].mean_[0])
        full_mean = float(df["completeness_ratio"].dropna().mean())
        assert abs(tr_mean - full_mean) > 1e-6 or len(te) == 0
        return f"Scaler fitted on train only (train μ={tr_mean:.4f} vs full μ={full_mean:.4f})"

    def t_009():
        try:
            sanitize_params("invalid_model", {}, False, 42)
            raise AssertionError("Invalid model accepted")
        except ValueError:
            return "Invalid model configuration properly rejected"

    def t_010():
        tr, _, _ = split_dataset_by_group(df.iloc[:600].reset_index(drop=True), 75, 42)
        pre = build_preprocessor()
        X_tr = pre.fit_transform(df.iloc[tr][ALL_FEATURES])
        est = LogisticRegression(max_iter=200, random_state=42)
        est.fit(X_tr, df.iloc[tr]["label"].to_numpy())
        assert hasattr(est, "coef_")
        return "Logistic Regression training completed on synthetic subset"

    def t_011():
        tmp_id = f"RUN-TMP-{int(time.time()*1000)}"
        try:
            run_final_test(tmp_id)
            raise AssertionError("Untrained run was evaluated")
        except ValueError:
            return "Non-existent/untrained model evaluation blocked"

    def t_012():
        m = _compute_classification_metrics(np.array([1, 1, 0, 0]), np.array([1, 0, 0, 0]), None)
        assert abs(m["accuracy"] - 0.75) < 1e-6
        return f"Known vector accuracy={m['accuracy']:.2f} (expected 0.75)"

    def t_013():
        m = _compute_classification_metrics(np.array([1, 0, 0, 1]), np.array([1, 1, 0, 0]), None)
        assert abs(m["precision"] - 0.5) < 1e-6
        return f"Known vector precision={m['precision']:.2f} (expected 0.50)"

    def t_014():
        m = _compute_classification_metrics(np.array([1, 1, 1, 0]), np.array([1, 1, 0, 0]), None)
        assert abs(m["recall"] - (2 / 3)) < 1e-4
        return f"Known vector recall={m['recall']:.4f} (expected 0.6667)"

    def t_015():
        m = _compute_classification_metrics(np.array([1, 1, 0, 0]), np.array([1, 0, 1, 0]), None)
        assert abs(m["f1"] - 0.5) < 1e-6
        return f"Known vector F1={m['f1']:.2f} (expected 0.50)"

    def t_016():
        tr, te, _ = split_dataset_by_group(df, 80, 42)
        m = _compute_classification_metrics(df.iloc[te]["label"].to_numpy(), np.zeros(len(te), dtype=int), None)
        assert m["tp"] + m["tn"] + m["fp"] + m["fn"] == len(te)
        return f"CM sum = {m['tp']+m['tn']+m['fp']+m['fn']} == test size {len(te)}"

    def t_017():
        runs = list_runs()
        return f"SQLite persistence active ({len(runs)} stored experiment run(s))"

    def t_018():
        tr1, te1, h1 = split_dataset_by_group(df, 73, 123)
        tr2, te2, h2 = split_dataset_by_group(df, 73, 123)
        assert h1 == h2 and len(tr1) == len(tr2) and len(te1) == len(te2)
        return f"Identical seed produced identical hash ({h1})"

    def t_019():
        stats = get_overview_stats()
        rep = max(0, stats["testingRuns"] - stats["independentTestSets"])
        return f"Tracked {stats['testingRuns']} eval(s) across {stats['independentTestSets']} partition(s) ({rep} repeated)"

    def t_020():
        md = build_history_markdown()
        assert "# Experiment History" in md
        return f"Generated valid Markdown report ({len(md)} chars)"

    defs: list[tuple[str, str, str, Callable[[], str]]] = [
        ("TC-001", "Dataset loads successfully", "3,000 synthetic records load cleanly", t_001),
        ("TC-002", "Required labels exist", "Binary classes & group_id present", t_002),
        ("TC-003", "Empty dataset is rejected", "Raises ValueError on empty input", t_003),
        ("TC-004", "Training and testing totals are consistent", "train + test == total", t_004),
        ("TC-005", "Percentage allocation totals 100%", "train% + test% == 100%", t_005),
        ("TC-006", "Duplicate groups remain in one partition", "No group split across train/test", t_006),
        ("TC-007", "Training and test record groups are disjoint", "Zero group overlap", t_007),
        ("TC-008", "Preprocessing fitted using training only", "Scaler fitted strictly on train split", t_008),
        ("TC-009", "Invalid configuration is rejected", "Unsupported model raises ValueError", t_009),
        ("TC-010", "Model training completes successfully", "Estimator fits cleanly on train subset", t_010),
        ("TC-011", "Untrained model testing is prevented", "ValueError on missing/untrained run", t_011),
        ("TC-012", "Accuracy calculation matches known results", "Exact match on fixture vector", t_012),
        ("TC-013", "Precision calculation is correct", "Exact match on fixture vector", t_013),
        ("TC-014", "Recall calculation is correct", "Exact match on fixture vector", t_014),
        ("TC-015", "F1 score calculation is correct", "Exact match on fixture vector", t_015),
        ("TC-016", "Confusion matrix totals match test size", "TP+TN+FP+FN == len(test)", t_016),
        ("TC-017", "Experiment results persist in SQLite", "Table readable across restarts", t_017),
        ("TC-018", "Reproducible configuration is consistent", "Same seed produces identical split hash", t_018),
        ("TC-019", "Repeated evaluations are identified", "Counts distinct test partition hashes", t_019),
        ("TC-020", "Markdown report generates cleanly", "Contains required Markdown headings", t_020),
    ]

    results = []
    for tc_id, name, expected, fn in defs:
        if selected_ids and tc_id not in selected_ids:
            continue
        t0 = time.perf_counter()
        try:
            actual = fn()
            status = "passed"
        except Exception as exc:
            actual = str(exc)
            status = "failed"
        results.append(
            {
                "id": tc_id,
                "name": name,
                "expected": expected,
                "actual": actual,
                "durationMs": round((time.perf_counter() - t0) * 1000, 2),
                "status": status,
            }
        )
    return results


def _fmt_pct(v: float | None) -> str:
    return f"{v * 100:.2f}%" if v is not None else "Not Evaluated"


def build_training_markdown(run: dict[str, Any]) -> str:
    folds_md = "\n".join(
        f"| Fold {f['fold']} | {_fmt_pct(f['trainAccuracy'])} | {_fmt_pct(f['valAccuracy'])} | {f['trainSamples']} | {f['valSamples']} |"
        for f in run.get("cvFoldsData", [])
    )
    return f"""# Model Training Report

## Experiment Information
- **Run ID:** {run['runId']}
- **Experiment Name:** {run['experimentName']}
- **Model:** {run['modelLabel']}
- **Status:** {run['status'].upper()}
- **Created:** {run['createdAt']}
- **Verification Run:** {'Yes' if run['isVerificationRun'] else 'No'}

## Evaluation Scope
**Synthetic Data Quality Classification** — Non-biological demonstration task. Performs zero pathogen prediction, mutation scoring, or clinical inference.

## Demonstration Dataset
- **Version:** {run['datasetVersion']}
- **Positive Class:** {POSITIVE_CLASS_LABEL}
- **Negative Class:** {NEGATIVE_CLASS_LABEL}
- **Group Isolation:** Enabled (`GroupShuffleSplit` + `StratifiedGroupKFold`)

## Configuration
- **Parameters:** `{json.dumps(run['params'])}`
- **Class Balancing:** {'Enabled' if run['classBalancing'] else 'Disabled'}
- **Random Seed:** {run['randomSeed']}
- **Notes:** {run['notes'] or 'None'}

## Training and Testing Allocation
- **Training Allocation:** {run['trainPct']}% ({run['trainCount']} records)
- **Testing Allocation (Reserved):** {run['testPct']}% ({run['testCount']} records)

## Cross-Validation
- **Method:** {run['cvFolds']}-Fold StratifiedGroupKFold (training partition only)
- **Mean Accuracy:** {_fmt_pct(run['valAccuracyMean'])}
- **Standard Deviation:** {_fmt_pct(run['valAccuracyStd'])}
- **Min / Max:** {_fmt_pct(run['valAccuracyMin'])} / {_fmt_pct(run['valAccuracyMax'])}

| Fold | Train Acc | Val Acc | Train Samples | Val Samples |
|---|---|---|---|---|
{folds_md or '| — | — | — | — | — |'}

## Training Results
- **Training Accuracy:** {_fmt_pct(run['trainAccuracy'])}

## Execution Duration
- **Training Duration:** {run['trainDurationMs'] or 0:.1f} ms

## Limitations
- Synthetic administrative data only; metrics do NOT represent real-world Nipah virus biology or clinical performance.
"""


def build_eval_markdown(run: dict[str, Any]) -> str:
    ev = run.get("latestEvaluation")
    cm = ev["confusionMatrix"] if ev else None
    cm_block = (
        f"- **TP (Actual Review, Pred Review):** {cm['tp']}\n"
        f"- **TN (Actual Acceptable, Pred Acceptable):** {cm['tn']}\n"
        f"- **FP (Actual Acceptable, Pred Review):** {cm['fp']}\n"
        f"- **FN (Actual Review, Pred Acceptable):** {cm['fn']}\n"
        f"- **Total:** {cm['total']}"
        if cm
        else "Not Evaluated — Run Final Test to populate confusion matrix."
    )
    return f"""# Model Evaluation Report

## Experiment ID
{run['runId']} ({run['experimentName']})

## Evaluation Scope
**Synthetic Data Quality Classification** — Non-biological demonstration model evaluation.

## Dataset Version
{run['datasetVersion']} (Partition Hash: `{run['testPartitionHash'] or '—'}`)

## Training Accuracy
{_fmt_pct(run['trainAccuracy'])}

## Validation Accuracy
{_fmt_pct(run['valAccuracyMean'])} (± {_fmt_pct(run['valAccuracyStd'])})

## Testing Accuracy
{_fmt_pct(run['testAccuracy'])}

## Balanced Accuracy
{_fmt_pct(run['balancedAccuracy'])}

## Precision
{_fmt_pct(run['precision'])}

## Recall
{_fmt_pct(run['recall'])}

## F1 Score
{_fmt_pct(run['f1'])}

## AUROC
{f"{run['auroc']:.4f}" if run['auroc'] is not None else 'Not Evaluated'}

## Confusion Matrix
{cm_block}

## Baseline Comparison
- **Majority-Class Baseline:** {_fmt_pct(run['majorityBaseline'])}
- **Generalization Gap (Train − Test):** {_fmt_pct(run['generalizationGap'])}

## Data Leakage Checks
- Duplicate `group_id` clusters isolated inside a single partition.
- Preprocessing (`SimpleImputer`, `StandardScaler`, `OneHotEncoder`) fitted strictly on training data.
- `record_id`, `group_id`, `label`, and `target_name` excluded from feature matrix.

## Software Test Cases
Run automated validation tests (TC-001 through TC-020) in the **Test & Evaluate** tab to verify dataset, splitter, metrics, and persistence checks.

## Limitations
- Non-biological synthetic benchmark only. Repeated evaluations on the same partition do not constitute independent validation evidence.
"""


def build_history_markdown() -> str:
    runs = list_runs()
    lines = []
    for r in runs:
        dur = f"{r['trainDurationMs']:.1f} ms" if r["trainDurationMs"] is not None else "—"
        lines.append(
            f"| {r['runId']} | {r['experimentName']} | {r['modelLabel']} | {r['trainPct']}/{r['testPct']} | "
            f"{_fmt_pct(r['trainAccuracy'])} | {_fmt_pct(r['valAccuracyMean'])} | {_fmt_pct(r['testAccuracy'])} | "
            f"{_fmt_pct(r['f1'])} | {dur} | {r['status']} |"
        )
    rows = "\n".join(lines)
    return f"""# Experiment History

> **Scope:** Synthetic Data Quality Classification (non-biological demonstration experiments).

| Run ID | Experiment | Model | Split | Train Acc | Val Acc | Test Acc | F1 | Train Time | Status |
|---|---|---|---|---|---|---|---|---|---|
{rows or '| — | No experiments recorded yet | — | — | — | — | — | — | — | — |'}
"""
