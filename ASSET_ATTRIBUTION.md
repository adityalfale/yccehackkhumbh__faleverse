# Asset Attribution & Drop-In Model Guide

BioScope uses an automatic GLB loader (`frontend/src/three/AssetManager.ts`) that checks for production-ready compressed GLB assets under `frontend/public/models/`. When an external asset is not present, BioScope renders original, sculpted, procedurally PBR-textured anatomical reference geometry created specifically for this project, and reports that status transparently inside the Interactive Explorer (**Asset Status** modal).

## Built-In Original Assets (Included)

| Asset | Location | License | Notes |
|---|---|---|---|
| Stylized Enveloped Virion Illustration | `src/components/three/LandingViralScene.tsx` | Original BioScope asset | Educational landing illustration; not a structural simulation. |
| Procedural Human Anatomy Cutaway | `src/three/HumanAnatomyScene.tsx` | Original BioScope asset | Sculpted silhouette, skeleton, ribs, vascular trees, organs, highlighted brain & lungs. |
| Procedural Brain Environment | `src/three/BrainScene.tsx` | Original BioScope asset | Sculpted hemispheres, gyri/sulci relief, cerebellum, brainstem, cross-section & vessels. |
| Procedural Lung Environment | `src/three/LungScene.tsx` | Original BioScope asset | Sculpted lobes, trachea with cartilage rings, bronchial tree, vessels, alveoli, diaphragm & breathing animation. |
| 360° Microscopic Educational World | `src/three/MicroscopicEducationScene.tsx` | Original BioScope asset | Full-sphere fictional cells, Y-shaped antibodies, folded generic protein, variation strand & depth particles. |
| Procedural PBR Tissue Textures | `src/components/three/ProceduralTextures.ts` | Original BioScope asset | Deterministic HTML5 canvas albedo, bump, and roughness maps. |

## Optional Production Open-Licensed External GLB Drop-Ins

To replace any built-in reference mesh with a medical-grade open anatomical GLB:

1. Download the model from one of the verified open repositories below.
2. Verify the individual model license and retain its required attribution.
3. Optimize geometry/textures in Blender (or `gltf-transform`) targeting `< 8–15 MB` per GLB for Snapdragon 695 / Adreno 619 stereo performance.
4. Place the exported `.glb` at the exact path listed below—BioScope automatically probes and loads it with zero code changes:

| Expected Path | Recommended Source | Creator / Org | License | Required Attribution |
|---|---|---|---|---|
| `frontend/public/models/anatomy/human_body.glb` | [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy) / [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/) | Gauthier Kervyn & contributors / DBCLS Japan | **CC BY-SA 4.0** / **CC BY 4.0** | *"Z-Anatomy (CC BY-SA 4.0), based on BodyParts3D © DBCLS."* (Derivative works must retain CC BY-SA 4.0.) |
| `frontend/public/models/brain/brain.glb` | [NIH 3D Exchange](https://3d.nih.gov/) | U.S. National Institutes of Health | **CC-BY 4.0** (verify per asset) | Credit exact NIH 3D entry ID & creator. |
| `frontend/public/models/lungs/lungs.glb` | [NIH 3D Human Reference Atlas](https://3d.nih.gov/) | Visible Human Project / HRA | **CC-BY 4.0** (verify per asset) | Credit Human Reference Atlas / NIH 3D entry ID. |
| `frontend/public/models/education/microscopic.glb` | Custom Blender export | Project authors | Project license | Optional override for default 360° procedural environment. |

No external assets are hotlinked at runtime.
