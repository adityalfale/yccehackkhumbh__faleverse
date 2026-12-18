import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { AssetStatusEntry } from '../types';

export const ASSET_MANIFEST: Record<
  AssetStatusEntry['id'],
  { label: string; path: string; licenseNote: string }
> = {
  human_body: {
    label: 'Full Human Body',
    path: '/models/anatomy/human_body.glb',
    licenseNote: 'Drop a licensed Z-Anatomy (CC BY-SA 4.0) or BodyParts3D (CC BY 4.0) GLB here.',
  },
  brain: {
    label: 'Human Brain',
    path: '/models/brain/brain.glb',
    licenseNote: 'Drop a licensed NIH 3D (CC-BY 4.0) brain.glb here.',
  },
  lungs: {
    label: 'Lungs & Respiratory Tract',
    path: '/models/lungs/lungs.glb',
    licenseNote: 'Drop a licensed NIH 3D HRA (CC-BY 4.0) lungs.glb here.',
  },
  microscopic: {
    label: '360° Microscopic Environment',
    path: '/models/education/microscopic.glb',
    licenseNote: 'Original BioScope fictional educational biological assets.',
  },
};

class AssetManagerImpl {
  private loader = new GLTFLoader();
  private gltfCache = new Map<string, GLTF>();
  private checkedMissing = new Set<string>();

  async probeAndLoad(
    id: AssetStatusEntry['id'],
    onStatus?: (entry: AssetStatusEntry) => void,
  ): Promise<GLTF | null> {
    const meta = ASSET_MANIFEST[id];
    if (this.gltfCache.has(meta.path)) {
      const cached = this.gltfCache.get(meta.path)!;
      onStatus?.({
        id,
        label: meta.label,
        expectedPath: meta.path,
        status: 'loaded_glb',
        licenseNote: meta.licenseNote,
        detail: `Loaded production GLB asset from ${meta.path} (cached).`,
      });
      return cached;
    }

    if (this.checkedMissing.has(meta.path)) {
      return null;
    }

    try {
      const head = await fetch(meta.path, { method: 'HEAD' });
      const contentType = head.headers.get('content-type') || '';
      // Avoid Vite SPA fallback returning index.html for missing files
      if (!head.ok || contentType.includes('text/html')) {
        this.checkedMissing.add(meta.path);
        onStatus?.({
          id,
          label: meta.label,
          expectedPath: meta.path,
          status: 'procedural_fallback',
          licenseNote: meta.licenseNote,
          detail: `Optional external GLB not found at ${meta.path}. Using built-in sculpted anatomical reference geometry.`,
        });
        return null;
      }

      const gltf = await new Promise<GLTF>((resolve, reject) => {
        this.loader.load(meta.path, resolve, undefined, reject);
      });
      this.gltfCache.set(meta.path, gltf);
      onStatus?.({
        id,
        label: meta.label,
        expectedPath: meta.path,
        status: 'loaded_glb',
        licenseNote: meta.licenseNote,
        detail: `Loaded external GLB asset from ${meta.path}.`,
      });
      return gltf;
    } catch {
      this.checkedMissing.add(meta.path);
      onStatus?.({
        id,
        label: meta.label,
        expectedPath: meta.path,
        status: 'procedural_fallback',
        licenseNote: meta.licenseNote,
        detail: `External GLB unavailable. Rendering built-in sculpted reference geometry.`,
      });
      return null;
    }
  }

  disposeObject(obj: THREE.Object3D | null) {
    if (!obj) return;
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if (!m) return;
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.normalMap?.dispose();
          std.roughnessMap?.dispose();
          std.bumpMap?.dispose();
          m.dispose();
        });
      }
    });
  }

  clearCache() {
    this.gltfCache.forEach((g) => this.disposeObject(g.scene));
    this.gltfCache.clear();
    this.checkedMissing.clear();
  }
}

export const assetManager = new AssetManagerImpl();
