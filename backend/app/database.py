import os
import sqlite3
import json
from pathlib import Path
from datetime import datetime, timezone


def _resolve_db_path() -> Path:
    custom = os.getenv("BIOSCOPE_DB_PATH", "").strip()
    if custom:
        return Path(custom)
    # Vercel serverless filesystem is read-only except /tmp (ephemeral across cold starts)
    if os.getenv("VERCEL"):
        return Path("/tmp/bioscope.db")
    return Path(__file__).resolve().parent.parent / "bioscope.db"


DB_PATH = _resolve_db_path()
_INITIALIZED_PATH: str | None = None


def get_conn() -> sqlite3.Connection:
    global _INITIALIZED_PATH
    db_file = _resolve_db_path()
    db_file.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_file))
    conn.row_factory = sqlite3.Row
    if _INITIALIZED_PATH != str(db_file):
        _init_schema(conn)
        _INITIALIZED_PATH = str(db_file)
    return conn


def init_db() -> None:
    global _INITIALIZED_PATH
    db_file = _resolve_db_path()
    db_file.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(str(db_file)) as conn:
        _init_schema(conn)
    _INITIALIZED_PATH = str(db_file)


def _init_schema(conn: sqlite3.Connection) -> None:
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS upload_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT NOT NULL,
            file_type TEXT NOT NULL,
            size_bytes INTEGER NOT NULL,
            validation_status TEXT NOT NULL,
            record_count INTEGER NOT NULL,
            valid_count INTEGER NOT NULL,
            missing_count INTEGER NOT NULL,
            duplicate_count INTEGER NOT NULL,
            invalid_count INTEGER NOT NULL,
            messages_json TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS ml_experiments (
            run_id TEXT PRIMARY KEY,
            experiment_name TEXT NOT NULL,
            model_name TEXT NOT NULL,
            dataset_version TEXT NOT NULL,
            train_pct INTEGER NOT NULL,
            test_pct INTEGER NOT NULL,
            cv_folds INTEGER NOT NULL,
            random_seed INTEGER NOT NULL,
            class_balancing INTEGER NOT NULL DEFAULT 0,
            notes TEXT NOT NULL DEFAULT '',
            params_json TEXT NOT NULL DEFAULT '{}',
            status TEXT NOT NULL,
            is_verification_run INTEGER NOT NULL DEFAULT 0,
            train_count INTEGER NOT NULL DEFAULT 0,
            test_count INTEGER NOT NULL DEFAULT 0,
            train_accuracy REAL,
            val_accuracy_mean REAL,
            val_accuracy_std REAL,
            val_accuracy_min REAL,
            val_accuracy_max REAL,
            test_accuracy REAL,
            balanced_accuracy REAL,
            precision_score REAL,
            recall_score REAL,
            f1_score REAL,
            auroc REAL,
            avg_precision REAL,
            majority_baseline REAL,
            generalization_gap REAL,
            train_duration_ms REAL,
            test_duration_ms REAL,
            cv_folds_json TEXT NOT NULL DEFAULT '[]',
            learning_curve_json TEXT NOT NULL DEFAULT '[]',
            loss_curve_json TEXT NOT NULL DEFAULT '[]',
            logs_json TEXT NOT NULL DEFAULT '[]',
            test_partition_hash TEXT,
            error_message TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS ml_evaluations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            run_id TEXT NOT NULL,
            eval_number INTEGER NOT NULL,
            is_repeated INTEGER NOT NULL DEFAULT 0,
            test_partition_hash TEXT NOT NULL,
            test_count INTEGER NOT NULL,
            test_accuracy REAL,
            balanced_accuracy REAL,
            precision_score REAL,
            recall_score REAL,
            f1_score REAL,
            auroc REAL,
            avg_precision REAL,
            majority_baseline REAL,
            generalization_gap REAL,
            confusion_matrix_json TEXT NOT NULL,
            cell_samples_json TEXT NOT NULL,
            roc_curve_json TEXT NOT NULL,
            pr_curve_json TEXT NOT NULL,
            duration_ms REAL NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (run_id) REFERENCES ml_experiments (run_id)
        )
        """
    )
    conn.commit()


def record_upload_log(
    filename: str,
    file_type: str,
    size_bytes: int,
    validation_status: str,
    record_count: int,
    valid_count: int,
    missing_count: int,
    duplicate_count: int,
    invalid_count: int,
    messages: list[str],
) -> None:
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO upload_logs (
                filename, file_type, size_bytes, validation_status,
                record_count, valid_count, missing_count, duplicate_count,
                invalid_count, messages_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                filename,
                file_type,
                size_bytes,
                validation_status,
                record_count,
                valid_count,
                missing_count,
                duplicate_count,
                invalid_count,
                json.dumps(messages),
                datetime.now(timezone.utc).isoformat(),
            ),
        )
        conn.commit()


def list_upload_logs(limit: int = 50) -> list[dict]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM upload_logs ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
    return [dict(r) for r in rows]
