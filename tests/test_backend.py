import json
import sys
from pathlib import Path
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402

client = TestClient(app)


def test_health_endpoint():
    r = client.get("/api/health")
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "ok"
    assert data["prediction_models_loaded"] is False
    assert data["mcp_ready"] is True


def test_rejects_unsafe_checkpoint_and_script_uploads():
    for name in ("model.pkl", "weights.pt", "attack.py", "run.exe", "graph.onnx"):
        r = client.post(
            "/api/uploads/validate",
            files={"file": (name, b"dummy binary content", "application/octet-stream")},
        )
        assert r.status_code == 200
        data = r.json()
        assert data["validation_status"] == "invalid"
        assert data["file_type"] == "unsupported"
        assert "prohibited" in data["messages"][0].lower()


def test_validates_json_with_missing_and_duplicate():
    payload = [
        {"record_id": "D1", "collection_year": 2022, "region_code": "R1"},
        {"record_id": "D1", "collection_year": 2022, "region_code": "R1"},
        {"record_id": "D2", "collection_year": None, "region_code": "R2"},
    ]
    r = client.post(
        "/api/uploads/validate",
        files={"file": ("demo.json", json.dumps(payload).encode("utf-8"), "application/json")},
    )
    assert r.status_code == 200
    d = r.json()
    assert d["validation_status"] == "warning"
    assert d["record_count"] == 3
    assert d["valid_count"] == 1
    assert d["duplicate_count"] == 1
    assert d["missing_count"] == 1


def test_validates_synthetic_csv_and_fasta():
    csv_bytes = b"record_id,collection_year,length_nt\nC1,2023,100\nC2,2023,NOTANUM\n"
    r_csv = client.post("/api/uploads/validate", files={"file": ("agg.csv", csv_bytes, "text/csv")})
    assert r_csv.status_code == 200
    assert r_csv.json()["valid_count"] == 1
    assert r_csv.json()["invalid_count"] == 1

    fasta_bytes = b">SYNTH_1\nACGTACGTNN\n>SYNTH_2\nGCGTACGTAA\n"
    r_fa = client.post("/api/uploads/validate", files={"file": ("s.fasta", fasta_bytes, "text/plain")})
    assert r_fa.status_code == 200
    assert r_fa.json()["validation_status"] == "valid"
    assert r_fa.json()["record_count"] == 2


def test_mcp_read_only_tools_and_ask():
    tools = client.get("/mcp/tools")
    assert tools.status_code == 200
    assert all(t["read_only"] for t in tools.json()["tools"])

    ask = client.post("/api/mcp/ask", json={"question": "What is Nipah virus?"})
    assert ask.status_code == 200
    body = ask.json()
    assert "1998" in body["answer"]
    assert body["read_only"] is True

    ask_g = client.post("/api/mcp/ask", json={"question": "What is temporal holdout?"})
    assert ask_g.status_code == 200
    assert "unseen" in ask_g.json()["answer"].lower()


def test_synthetic_eval_and_pdf_report():
    ev = client.post("/api/evaluation/synthetic-demo")
    assert ev.status_code == 200
    m = ev.json()
    assert 0.0 <= m["auroc"] <= 1.0
    assert 0.0 <= m["recall"] <= 1.0
    assert 0.0 <= m["precision"] <= 1.0
    assert 0.0 <= m["f1"] <= 1.0
    assert "Synthetic Non-Biological" in m["label"]

    pdf = client.post(
        "/api/reports/pdf",
        json={"validation_summary": {"totalFiles": 1, "totalDemoRecords": 2, "validRecords": 2, "completenessPercent": 100}},
    )
    assert pdf.status_code == 200
    assert pdf.headers["content-type"] == "application/pdf"
    assert pdf.content.startswith(b"%PDF")
