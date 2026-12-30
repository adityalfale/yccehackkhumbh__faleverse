# BioScope — Interactive Nipah Research & Immersive Visualization Platform

BioScope is a mobile-first, medically credible scientific research and immersive 3D/VR educational platform centered on **Nipah virus (NiV)**. It combines verified WHO public health documentation, historical outbreak visualization, secure demonstration data validation, a full 3D anatomical cutaway viewer with brain/lung clinical highlighting, a 360-degree microscopic educational environment, custom stereoscopic mobile VR rendering (for **Irusu Play VR** & smartphones without WebXR), gyroscope head tracking, gaze dwell interaction, configurable Bluetooth VR remote support, read-only MCP tools, and downloadable reports.

> **Scientific Scope & Safety Notice**  
> BioScope does **not** perform Nipah mutation risk prediction, immune escape scoring, host-entry optimization, receptor affinity prediction, organ targeting, or infectious progression calculations. It loads **no** pathogen prediction checkpoints. All educational illustrations, published clinical information, and calculated demonstration results are clearly separated.

---

## Project Structure

```
bioscope/
├── frontend/                  # React + TypeScript + Vite + Tailwind + Three.js/R3F
│   ├── src/
│   │   ├── components/        # Layout shell, MCP assistant, SVG maps, ProteinStructureViewer
│   │   ├── data/              # Verified WHO facts, outbreaks, glossary, synthetic sample data
│   │   ├── pages/             # Landing, Dashboard, Upload, Analysis, Genetic, ML Lab, Explorer, Reports
│   │   ├── services/          # FastAPI, ML, structure & read-only MCP clients with local fallbacks
│   │   ├── stores/            # Zustand state (app, VR/calibration/remote, dataset, genetic, ML)
│   │   ├── three/             # AssetManager, textures, anatomy, brain, lungs, 360° micro
│   │   ├── vr/                # StereoRenderer, Gyroscope, Gamepad/BT, Gaze, Diagnostics
│   │   ├── types/             # Strict TypeScript domain interfaces
│   │   └── utils/             # Untrusted JSON/CSV/FASTA & PDB validators
│   └── public/
│       ├── models/            # Drop-in folders for licensed CC-BY / CC-BY-SA GLB assets
│       └── structures/        # Demonstration RCSB PDB files (ubiquitin.pdb — 1UBQ)
├── backend/                   # Python + FastAPI + Pydantic + SQLite + Scikit-learn + ReportLab
│   ├── data/structures/       # Allowlisted RCSB PDB files served via /api/structures/*
│   └── app/
│       ├── main.py
│       ├── database.py
│       ├── mcp/server.py
│       ├── reports/pdf_generator.py
│       ├── routes/            # genetic_analysis.py, ml_training.py, structures.py
│       ├── schemas/models.py
│       ├── services/          # evaluation, gemini, ml_engine, protein_structure
│       └── validators/upload_validator.py
├── tests/test_backend.py      # Automated FastAPI & security validation tests
├── ASSET_ATTRIBUTION.md       # Open anatomical asset licenses & drop-in paths
├── PROTEIN_STRUCTURE_INTEGRATION.md # 3Dmol.js PDB viewer architecture & testing guide
└── .env.example
```

---

## Exact Installation & Run Commands

### 1. Frontend Setup

```powershell
cd c:\Kuldevi\bioscope\frontend
npm install
npm run dev
```

Frontend serves at `http://localhost:5173`.

### 2. Backend Setup (Optional for live API, SQLite logging & server PDF export)

```powershell
cd c:\Kuldevi\bioscope\backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Backend API serves at `http://localhost:8000` (Swagger docs: `http://localhost:8000/docs`).  
Note: Even when the backend is stopped, the frontend continues operating gracefully using deterministic client-side validation, read-only local MCP glossary fallback, and printable browser PDF export.

### 3. Production Build & Type Check

```powershell
cd c:\Kuldevi\bioscope\frontend
npm run lint
npm run build
npm run preview
```

### 4. Automated Backend Tests

```powershell
cd c:\Kuldevi\bioscope
python -m pytest tests/test_backend.py -v
```

---

## Mobile HTTPS Testing (Realme 10 Pro 5G / Android Chrome / Irusu Play VR)

Android Chrome requires a **secure context (HTTPS)** to expose `DeviceOrientationEvent` gyroscope data to web pages opened over LAN IP.

**Option A — Quick Vite HTTPS Tunnel (Recommended for Hackathon Demos)**
1. Run `npm run dev -- --host` inside `frontend/`.
2. Expose port `5173` via Cloudflare Tunnel (`cloudflared tunnel --url http://localhost:5173`) or ngrok (`ngrok http 5173`).
3. Open the generated `https://...` URL on your Realme 10 Pro 5G in Google Chrome.

**Option B — Local Self-Signed Certificate (`@vitejs/plugin-basic-ssl` or `mkcert`)**
Generate a locally trusted certificate with `mkcert` and configure `server.https` in `vite.config.ts`.

---

## Physical-Device Testing Checklist (Requires Real Hardware)

Desktop browser emulation cannot validate real headset optics or hardware sensors. Test these items on your actual **Realme 10 Pro 5G + Irusu Play VR + Bluetooth VR Remote**:

- [ ] Confirm smooth gyroscope pitch/yaw/roll tracking after granting motion permission over HTTPS.
- [ ] Verify portrait-to-landscape transition aligns screen horizon correctly.
- [ ] Confirm **Recenter View** snaps forward direction comfortably inside the headset.
- [ ] Place phone inside Irusu Play VR and tune **Eye Separation (IPD)**, **Lens Alignment Shift**, and **Viewer Scale** in Calibration.
- [ ] Verify left-eye and right-eye views show true stereoscopic parallax depth (not flat duplication).
- [ ] Confirm hands-free **Gaze Dwell Selection** completes after configured seconds and cancels when looking away.
- [ ] Pair Bluetooth VR remote; open **Controller Setup**, verify live key/button diagnostics, and remap any button (note: Android reserves physical Power/Home hardware keys).
- [ ] Confirm Pause/Resume freezes scene animations while keeping head tracking active.
- [ ] Check actual FPS and frame time inside **Dev Telemetry** at Medium/Low quality on Adreno 619.
- [ ] Lock/switch app and return to confirm gyroscope resumes without drift lock.

---

## Known Limitations

1. **External High-Poly Anatomical GLB Assets**: Because this repository cannot redistribute third-party meshes without downloading/verifying exact model files offline, `public/models/` contains the drop-in structure and `AssetManager.ts` automatically loads external CC-BY / CC-BY-SA GLB files when placed there. By default, BioScope renders original, sculpted, PBR-textured built-in anatomical reference meshes with an honest asset status badge.
2. **Irusu Play VR Optical Profile**: Default IPD (63 mm) and vignette distortion settings are unverified starting points—fine-tune inside the actual headset.
3. **Android Reserved Keys**: Browser web apps cannot intercept OS-reserved Power or Home buttons on a Bluetooth remote; remap Pause/Exit to any browser-exposed HID key or gamepad button.
4. **Stationary 3DoF**: Mobile gyroscope orientation provides rotational head tracking (3DoF), not room-scale positional tracking (6DoF).
