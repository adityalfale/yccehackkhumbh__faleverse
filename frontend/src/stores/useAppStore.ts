import { create } from 'zustand';
import {
  AnatomyLayersState,
  AssetStatusEntry,
  CameraPreset,
  ExplorerMode,
  OrganFocus,
  ScaleLevel,
} from '../types';

interface AppState {
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  toggleSidebar: () => void;

  // Assistant state
  assistantOpen: boolean;
  setAssistantOpen: (v: boolean) => void;

  // Explorer state
  explorerMode: ExplorerMode;
  setExplorerMode: (m: ExplorerMode) => void;

  selectedOrgan: OrganFocus;
  setSelectedOrgan: (o: OrganFocus) => void;

  selectedAnnotationId: string | null;
  setSelectedAnnotationId: (id: string | null) => void;

  scaleLevel: ScaleLevel;
  setScaleLevel: (s: ScaleLevel) => void;

  cameraPreset: CameraPreset;
  cameraPresetTick: number;
  triggerCameraPreset: (p: CameraPreset) => void;

  isPaused: boolean;
  togglePaused: () => void;
  setPaused: (v: boolean) => void;

  layers: AnatomyLayersState;
  toggleLayer: (key: keyof AnatomyLayersState) => void;
  setLayer: (key: keyof AnatomyLayersState, val: boolean) => void;

  brainCrossSection: boolean;
  setBrainCrossSection: (v: boolean) => void;

  showInflammationEdu: boolean;
  setShowInflammationEdu: (v: boolean) => void;

  showDiagnostics: boolean;
  setShowDiagnostics: (v: boolean) => void;

  backendOnline: boolean;
  setBackendOnline: (v: boolean) => void;

  assetStatuses: Record<AssetStatusEntry['id'], AssetStatusEntry>;
  updateAssetStatus: (entry: AssetStatusEntry) => void;
}

export const useAppStore = create<AppState>((set) => ({
  sidebarCollapsed: false,
  setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

  assistantOpen: false,
  setAssistantOpen: (v) => set({ assistantOpen: v }),

  explorerMode: 'anatomy',
  setExplorerMode: (m) =>
    set({
      explorerMode: m,
      scaleLevel: m === 'microscopic' ? 'cell' : m === 'organ' ? 'organ' : 'body',
      selectedAnnotationId: null,
    }),

  selectedOrgan: null,
  setSelectedOrgan: (o) => set({ selectedOrgan: o }),

  selectedAnnotationId: null,
  setSelectedAnnotationId: (id) => set({ selectedAnnotationId: id }),

  scaleLevel: 'body',
  setScaleLevel: (s) => {
    if (s === 'body') {
      set({ scaleLevel: 'body', explorerMode: 'anatomy', selectedOrgan: null, selectedAnnotationId: null });
    } else if (s === 'organ') {
      set((st) => ({
        scaleLevel: 'organ',
        explorerMode: 'organ',
        selectedOrgan: st.selectedOrgan ?? 'brain',
        selectedAnnotationId: null,
      }));
    } else {
      set({ scaleLevel: s, explorerMode: 'microscopic', selectedAnnotationId: null });
    }
  },

  cameraPreset: 'front',
  cameraPresetTick: 0,
  triggerCameraPreset: (p) => set((s) => ({ cameraPreset: p, cameraPresetTick: s.cameraPresetTick + 1 })),

  isPaused: false,
  togglePaused: () => set((s) => ({ isPaused: !s.isPaused })),
  setPaused: (v) => set({ isPaused: v }),

  layers: {
    muscles: true,
    skeleton: true,
    arteries: true,
    veins: true,
    organs: true,
    labels: false,
    outerTissue: true,
  },
  toggleLayer: (key) => set((s) => ({ layers: { ...s.layers, [key]: !s.layers[key] } })),
  setLayer: (key, val) => set((s) => ({ layers: { ...s.layers, [key]: val } })),

  brainCrossSection: false,
  setBrainCrossSection: (v) => set({ brainCrossSection: v }),

  showInflammationEdu: false,
  setShowInflammationEdu: (v) => set({ showInflammationEdu: v }),

  showDiagnostics: false,
  setShowDiagnostics: (v) => set({ showDiagnostics: v }),

  backendOnline: false,
  setBackendOnline: (v) => set({ backendOnline: v }),

  assetStatuses: {
    human_body: {
      id: 'human_body',
      label: 'Full Human Body',
      expectedPath: '/models/anatomy/human_body.glb',
      status: 'procedural_fallback',
      licenseNote: 'Built-in original sculpted anatomical reference geometry (awaiting optional BodyParts3D / Z-Anatomy CC BY-SA 4.0 GLB drop-in)',
      detail: 'Active procedural anatomical cutaway with separate organ, skeletal, muscular, and vascular layers.',
    },
    brain: {
      id: 'brain',
      label: 'Human Brain',
      expectedPath: '/models/brain/brain.glb',
      status: 'procedural_fallback',
      licenseNote: 'Built-in original sculpted cerebral reference (awaiting optional NIH 3D CC-BY GLB drop-in)',
      detail: 'Active procedural hemispheres, gyri/sulci displacement, cerebellum, brainstem, and vessels.',
    },
    lungs: {
      id: 'lungs',
      label: 'Lungs & Respiratory Tract',
      expectedPath: '/models/lungs/lungs.glb',
      status: 'procedural_fallback',
      licenseNote: 'Built-in original sculpted respiratory reference (awaiting optional NIH 3D HRA CC-BY GLB drop-in)',
      detail: 'Active procedural bilobed/trilobed lungs, trachea, bronchial tree, vessels, alveoli cluster, and diaphragm.',
    },
    microscopic: {
      id: 'microscopic',
      label: '360° Microscopic Environment',
      expectedPath: '/models/education/microscopic.glb',
      status: 'procedural_fallback',
      licenseNote: 'Original fictional educational biological illustrations created for BioScope',
      detail: 'Active full-sphere 3D scene with cells, Y-shaped antibodies, membranes, and generic protein structures.',
    },
  },
  updateAssetStatus: (entry) =>
    set((s) => ({ assetStatuses: { ...s.assetStatuses, [entry.id]: entry } })),
}));
