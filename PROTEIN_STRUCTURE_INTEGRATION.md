# BioScope — Protein Structure Visualization Integration

This document describes the interactive **Protein Structure Explorer** integrated into BioScope's **Genetic Analysis** page (`/genetic-analysis`) using **3Dmol.js** and experimentally determined **RCSB PDB** coordinate files.

---

## 1. Architecture Overview

```
frontend/
├── public/structures/ubiquitin.pdb              # Bundled static fallback copy of RCSB 1UBQ
└── src/
    ├── types/protein.ts                         # TypeScript interfaces for viewer & PDB metadata
    ├── utils/pdbValidator.ts                    # Client-side PDB record parser & security validator
    ├── utils/pdbValidator.test.ts               # Vitest unit tests (8 tests)
    ├── services/structureApi.ts                 # API client for /api/structures/* + static fallback
    ├── components/protein/
    │   ├── ProteinStructureViewer.tsx           # Reusable 3Dmol.js WebGL component (lazy chunk)
    │   └── ProteinStructureExplorer.tsx         # Full explorer UI, metadata, import & transparency panel
    └── pages/GeneticAnalysisPage.tsx            # Hosts section #ga-protein-explorer

backend/
├── data/structures/ubiquitin.pdb                # Allowlisted RCSB 1UBQ demonstration file
└── app/
    ├── services/protein_structure.py            # Allowlist resolver, parser & untrusted file validator
    ├── routes/structures.py                     # FastAPI router (/api/structures/*)
    └── main.py                                  # Registers structures_router
```

---

## 2. Files Created

- `backend/data/structures/ubiquitin.pdb` (`78,570` bytes — RCSB `1UBQ`)
- `frontend/public/structures/ubiquitin.pdb` (`78,570` bytes — identical static fallback copy)
- `backend/app/services/protein_structure.py`
- `backend/app/routes/structures.py`
- `frontend/src/types/protein.ts`
- `frontend/src/utils/pdbValidator.ts`
- `frontend/src/utils/pdbValidator.test.ts`
- `frontend/src/services/structureApi.ts`
- `frontend/src/components/protein/ProteinStructureViewer.tsx`
- `frontend/src/components/protein/ProteinStructureExplorer.tsx`
- `PROTEIN_STRUCTURE_INTEGRATION.md`

---

## 3. Files Modified

- `backend/app/main.py` — Mounted `structures_router` (`/api/structures`).
- `frontend/package.json` & `frontend/package-lock.json` — Added `3dmol` (`^3.0.0`).
- `frontend/src/pages/GeneticAnalysisPage.tsx` — Added `<ProteinStructureExplorer />` clearly separated from the synthetic dataset workflow, plus a `Protein 3D` jump link.
- `README.md` — Added brief reference to the Protein Structure Explorer and this guide.

*(No Supabase or login/RBAC layer exists in this repository; existing SQLite database schema, dashboard, upload, data analysis, ML lab, VR explorer, and reports remain untouched.)*

---

## 4. Dependencies Installed

- **Frontend:** `3dmol` (`3.0.0`, ships built-in TypeScript types at `build/types/index.d.ts`, added 6 packages total).
- **Backend:** Zero new dependencies installed (no PyTorch, Transformers, or ESMFold installed in the web backend).

---

## 5. Demonstration Structure Source

- **Protein:** Human ubiquitin
- **PDB ID:** `1UBQ`
- **Residues:** `76` (Chain `A`)
- **Atoms:** `602` `ATOM` records, `58` `HETATM` records (`660` valid coordinate records, `0` malformed)
- **Secondary Structure Records:** `2` `HELIX`, `5` `SHEET`
- **Experimental Method:** X-ray diffraction
- **Resolution:** `1.8` Å
- **Source:** RCSB Protein Data Bank (`https://www.rcsb.org/structure/1UBQ`)
- **Download URL:** `https://files.rcsb.org/download/1UBQ.pdb`
- **Classification:** Experimentally determined (not computationally predicted)

---

## 6. Local Execution Commands

### Backend (FastAPI — Port `8000`)
```powershell
cd c:\Kuldevi\bioscope\backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### Frontend (Vite — Port `5173`)
```powershell
cd c:\Kuldevi\bioscope\frontend
npm run dev
```

Open **`http://localhost:5173/genetic-analysis`** and scroll to **Protein Structure Explorer**.

---

## 7. Backend API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/structures` | List allowlisted demonstration structures and live parsed metadata |
| `GET` | `/api/structures/{structure_id}/metadata` | Retrieve metadata for one allowlisted structure (`404` if unknown) |
| `GET` | `/api/structures/{structure_id}/download` | Download allowlisted `.pdb` file (`X-Content-Type-Options: nosniff`, traversal blocked) |
| `POST` | `/api/structures/validate` | Validate uploaded `.pdb`/`.ent` text file (10 MB cap, no execution, no disk write) |

---

## 8. Testing Instructions & Actual Results

### Frontend Unit Tests & Production Build
```powershell
npm --prefix c:\Kuldevi\bioscope\frontend test
npm --prefix c:\Kuldevi\bioscope\frontend run build
```
**Actual Result:**
- Vitest: **`5 / 5` test files passed, `24 / 24` tests passed** (including `8 / 8` `pdbValidator.test.ts` tests parsing the real `1UBQ` file via `?raw` import).
- Build (`tsc -b && vite build`): **Passed with `0` errors in `22.10s`**. `3Dmol` code-split into `dist/assets/3Dmol-CmLxA0Jz.js` (`628.50 kB` raw / `183.75 kB` gzip).

### Backend Service & HTTP Endpoint Tests
Ran `verify_structures_backend.py` and FastAPI `TestClient`:
- All 4 `/api/structures/*` routes registered on `app.main` (`19` top-level route entries intact).
- `1UBQ` metadata parsed accurately (`76` residues, `602` `ATOM`, `58` `HETATM`, `1.8` Å, `0` malformed coordinates).
- Path traversal probes (`../../etc/passwd`, `../app/main.py`, `ubiquitin/../../secret`, `nonexistent`, `../bioscope.db`) all returned `None` / `404`.
- Validator checks: **`7 / 7` passed** (valid `1UBQ`, empty file, `.pkl` extension, binary null bytes, HTML/script injection, header-only no coords, corrupted coordinates).
- `TestClient` HTTP suite (`HTTP_TESTCLIENT_ALL_PASSED`): `/api/health`, `/api/structures`, `/api/structures/ubiquitin/metadata`, `/api/structures/ubiquitin/download` (`78,570` bytes + `nosniff`), `404` unknown ID, and `POST /api/structures/validate` valid & rejected `.pkl`.

---

## 9. Visualization vs. ESMFold Inference

BioScope explicitly distinguishes four provenance categories:
1. **Experimentally determined structures** — Measured via X-ray diffraction, cryo-EM, or NMR (e.g., `1UBQ`).
2. **Pre-generated computational structures** — Static PDB files computed elsewhere and imported locally.
3. **Educational illustrations** — Stylized 3D assets used in BioScope's interactive anatomy and concept comparisons.
4. **Live AI inference** — **Not active** in this viewer.

**ESMFold** is a pretrained neural protein structure prediction model. *Training* adjusts model weights on large sequence/structure datasets (done upstream by researchers); *inference* runs the frozen model on an amino acid sequence to predict 3D atomic coordinates and pLDDT confidence scores. This integration performs **zero** ESMFold inference and displays **no** fabricated pLDDT or accuracy scores.

---

## 10. How PDB Files Are Rendered

Standard Protein Data Bank (`.pdb`) text files store fixed-width records:
- Header/metadata records (`HEADER`, `TITLE`, `EXPDTA`, `REMARK 2`, `HELIX`, `SHEET`) describe provenance, experimental method, resolution, and secondary structure.
- Coordinate records (`ATOM` and `HETATM`) store orthogonal Cartesian `(X, Y, Z)` positions in angstroms (columns `30–54`), atom/residue names, chain IDs, and element symbols.

`ProteinStructureViewer.tsx` passes the validated PDB text string to **3Dmol.js** (`viewer.addModel(pdbData, 'pdb')`), which constructs bond connectivity and secondary structure geometry in memory, centers/fits the camera (`viewer.center()` + `viewer.zoomTo()`), and renders it on a WebGL canvas using the selected style (`Cartoon`, `Stick`, `Sphere`, or `Molecular Surface`) and color scheme (`Rainbow`, `Secondary Structure`, `Chain`, or `Element`).

---

## 11. Current Limitations

- **Bundler warning:** Upstream `3dmol/build/3Dmol.js` contains an `eval` call (line `31035`) that emits a Vite build warning; Vite still builds cleanly.
- **No automated visual WebGL screenshot test:** Live browser WebGL rendering checks require opening `http://localhost:5173/genetic-analysis` directly (Chrome remote debugging is not active in this environment).
- **No authentication / Supabase layer:** Confirmed absent in the current repository.
- **No live ESMFold endpoint:** Computational structure prediction remains separate (e.g., inside the user's Google Colab T4 environment) and is not executed by the local FastAPI backend.
- **Single built-in demo file:** Only `1UBQ` (human ubiquitin) is bundled by default; additional `.pdb`/`.ent` files can be imported via drag-and-drop or **Browse Files**.
