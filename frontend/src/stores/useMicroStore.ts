import { create } from 'zustand';

export type MicroEnvironmentId = 'bloodstream' | 'cellular';
export type MicroSpeed = 0.25 | 0.5 | 1 | 1.5;
export type MicroViewpointId = 'central' | 'close' | 'overview' | 'antibody' | 'wide';

export interface MicroSelectedObject {
  id: string;
  name: string;
  category: string;
  description: string;
  extraNote?: string;
  hasInteraction?: boolean;
  focusPos?: [number, number, number];
}

export const MICRO_VIEWPOINTS: {
  id: MicroViewpointId;
  label: string;
  pos: [number, number, number];
  target: [number, number, number];
}[] = [
  { id: 'central', label: 'Central View', pos: [0, 0, 0.05], target: [0, 0, -4.5] },
  { id: 'antibody', label: 'Antibody Illustration', pos: [0.35, 0.22, -1.65], target: [0, 0.12, -3.9] },
  { id: 'close', label: 'Close Observation', pos: [-0.9, 0.45, -1.4], target: [-0.2, 0.08, -3.8] },
  { id: 'overview', label: 'Cellular Overview', pos: [0.0, 2.2, 1.4], target: [0, 0, -3.6] },
  { id: 'wide', label: 'Wide Environment View', pos: [0, 0.4, 2.8], target: [0, 0, -3.2] },
];

export const MICRO_OBJECT_INFO: Record<string, Omit<MicroSelectedObject, 'id'>> = {
  rbc: {
    name: 'Red Blood Cell',
    category: 'Erythrocyte Illustration',
    description:
      'Biconcave flexible cells that carry oxygen from the lungs to tissues throughout the body.',
    extraNote: 'Shown with artist-authored shape deformation and independent drift paths.',
  },
  wbc: {
    name: 'White Blood Cell',
    category: 'Immune System Component',
    description:
      'White blood cells are components of the immune system that help protect the body against disease.',
    extraNote: 'Simplified translucent illustration; no pathogen-specific action is simulated.',
  },
  antibody: {
    name: 'Antibody',
    category: 'Generic Immune Protein',
    description:
      'A protective Y-shaped protein produced by the immune system that can recognize particular antigens.',
  },
  viral_particle: {
    name: 'Viral Particle',
    category: 'Fictional Teaching Model',
    description:
      'An educational representation of a microscopic infectious particle. The model is simplified for visualization.',
    extraNote: 'Original fictional geometry; does not represent actual Nipah molecular structure.',
  },
  cell_membrane: {
    name: 'Cell Membrane',
    category: 'Cellular Boundary',
    description:
      'A flexible boundary that separates the interior of a cell from its surrounding environment.',
  },
  cell_nucleus: {
    name: 'Cell Nucleus',
    category: 'Intracellular Structure',
    description:
      'The internal compartment of a eukaryotic cell that houses genetic information and coordinates cellular activity.',
  },
  interaction: {
    name: 'Antibody Recognition',
    category: 'Educational Attachment Vignette',
    description:
      'Antibodies can recognize particular antigens. This illustration demonstrates the general concept of attachment.',
    extraNote:
      'Antibody attachment can contribute to neutralization, while attachment alone does not guarantee protection. Predefined artistic animation—not molecular docking.',
    hasInteraction: true,
  },
};

interface MicroStoreState {
  activeEnvironment: MicroEnvironmentId;
  setActiveEnvironment: (env: MicroEnvironmentId) => void;

  isPlaying: boolean;
  togglePlaying: () => void;
  setPlaying: (v: boolean) => void;

  playbackSpeed: MicroSpeed;
  setPlaybackSpeed: (s: MicroSpeed) => void;

  slowMotionActive: boolean;
  previousSpeed: MicroSpeed;
  enterSlowMotion: () => void;
  exitSlowMotion: () => void;

  activeViewpoint: MicroViewpointId;
  viewpointTick: number;
  setViewpoint: (vp: MicroViewpointId) => void;
  stepViewpoint: (dir: -1 | 1) => void;

  selectedObject: MicroSelectedObject | null;
  setSelectedObject: (obj: MicroSelectedObject | null) => void;

  inspectionMode: boolean;
  setInspectionMode: (v: boolean) => void;

  labelsVisible: boolean;
  toggleLabels: () => void;

  instructionsVisible: boolean;
  setInstructionsVisible: (v: boolean) => void;

  eduTooltipOpen: boolean;
  setEduTooltipOpen: (v: boolean) => void;

  vignetteReplayTick: number;
  triggerReplay: () => void;

  baseVirusCount: number;
  baseAntibodyCount: number;
  setBaseCounts: (virus: number, antibody: number) => void;

  interactionEventCount: number;
  extraParticleCount: number;
  removedAntibodyCount: number;
  interactionNotice: string | null;
  interactionNoticeTick: number;
  registerInteractionOutcome: () => void;
  clearInteractionNotice: () => void;

  transitionFade: boolean;
  switchEnvironmentSmooth: (env: MicroEnvironmentId) => void;
}

export const useMicroStore = create<MicroStoreState>((set, get) => ({
  activeEnvironment: 'bloodstream',
  setActiveEnvironment: (activeEnvironment) => set({ activeEnvironment }),

  isPlaying: true,
  togglePlaying: () => set((s) => ({ isPlaying: !s.isPlaying })),
  setPlaying: (isPlaying) => set({ isPlaying }),

  playbackSpeed: 1,
  setPlaybackSpeed: (playbackSpeed) =>
    set({
      playbackSpeed,
      slowMotionActive: playbackSpeed < 0.75,
    }),

  slowMotionActive: false,
  previousSpeed: 1,
  enterSlowMotion: () => {
    const cur = get().playbackSpeed;
    set({
      previousSpeed: cur >= 0.75 ? cur : 1,
      playbackSpeed: 0.25,
      slowMotionActive: true,
      isPlaying: true,
    });
  },
  exitSlowMotion: () =>
    set((s) => ({
      playbackSpeed: s.previousSpeed,
      slowMotionActive: false,
    })),

  activeViewpoint: 'central',
  viewpointTick: 0,
  setViewpoint: (activeViewpoint) =>
    set((s) => ({ activeViewpoint, viewpointTick: s.viewpointTick + 1 })),
  stepViewpoint: (dir) => {
    const idx = MICRO_VIEWPOINTS.findIndex((v) => v.id === get().activeViewpoint);
    const next = MICRO_VIEWPOINTS[(idx + dir + MICRO_VIEWPOINTS.length) % MICRO_VIEWPOINTS.length];
    set((s) => ({ activeViewpoint: next.id, viewpointTick: s.viewpointTick + 1 }));
  },

  selectedObject: null,
  setSelectedObject: (selectedObject) => set({ selectedObject }),

  inspectionMode: false,
  setInspectionMode: (inspectionMode) => set({ inspectionMode }),

  labelsVisible: false,
  toggleLabels: () => set((s) => ({ labelsVisible: !s.labelsVisible })),

  instructionsVisible: true,
  setInstructionsVisible: (instructionsVisible) => set({ instructionsVisible }),

  eduTooltipOpen: false,
  setEduTooltipOpen: (eduTooltipOpen) => set({ eduTooltipOpen }),

  vignetteReplayTick: 0,
  triggerReplay: () =>
    set((s) => ({
      vignetteReplayTick: s.vignetteReplayTick + 1,
      isPlaying: true,
      interactionEventCount: 0,
      extraParticleCount: 0,
      removedAntibodyCount: 0,
      interactionNotice: null,
    })),

  baseVirusCount: 14,
  baseAntibodyCount: 22,
  setBaseCounts: (baseVirusCount, baseAntibodyCount) =>
    set({ baseVirusCount, baseAntibodyCount }),

  interactionEventCount: 0,
  extraParticleCount: 0,
  removedAntibodyCount: 0,
  interactionNotice: null,
  interactionNoticeTick: 0,
  registerInteractionOutcome: () =>
    set((s) => {
      const nextExtra = Math.min(18, s.extraParticleCount + 2);
      const nextRemoved = Math.min(s.baseAntibodyCount, s.removedAntibodyCount + 1);
      const curVirus = s.baseVirusCount + nextExtra;
      const curAb = Math.max(0, s.baseAntibodyCount - nextRemoved);
      return {
        interactionEventCount: s.interactionEventCount + 1,
        extraParticleCount: nextExtra,
        removedAntibodyCount: nextRemoved,
        interactionNotice: `Antibody removed · Fictional particle ratio ${curVirus} : ${curAb}`,
        interactionNoticeTick: s.interactionNoticeTick + 1,
      };
    }),
  clearInteractionNotice: () => set({ interactionNotice: null }),

  transitionFade: false,
  switchEnvironmentSmooth: (env) => {
    if (get().activeEnvironment === env) return;
    set({ transitionFade: true });
    setTimeout(() => {
      set({
        activeEnvironment: env,
        selectedObject: null,
        inspectionMode: false,
        interactionEventCount: 0,
        extraParticleCount: 0,
        removedAntibodyCount: 0,
        interactionNotice: null,
      });
      setTimeout(() => {
        set({ transitionFade: false });
      }, 220);
    }, 200);
  },
}));
