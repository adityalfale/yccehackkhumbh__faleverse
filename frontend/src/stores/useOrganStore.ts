import { create } from 'zustand';

export type OrganViewMode = 'anatomy' | 'tissue' | 'microscopic' | 'compare';
export type OrganTissueState = 'normal' | 'injured';
export type PlaybackSpeed = 0.5 | 1 | 1.5 | 2;

export interface OrganChapter {
  index: 0 | 1 | 2 | 3;
  id: 'anatomy' | 'tissue' | 'inflammation' | 'clinical';
  shortLabel: string;
  title: string;
  start: number;
  end: number;
  brainObservation: string;
  lungObservation: string;
}

export const ORGAN_DURATION_SECONDS = 30;

export const ORGAN_CHAPTERS: readonly OrganChapter[] = [
  {
    index: 0,
    id: 'anatomy',
    shortLabel: 'Anatomy',
    title: 'Healthy Anatomy',
    start: 0,
    end: 6,
    brainObservation:
      'Normal cerebral hemispheres, cortical folds (gyri and sulci), cerebellum, brainstem, and superficial vascular network.',
    lungObservation:
      'Normal bilobed left and trilobed right lungs, trachea with cartilaginous rings, branching bronchi, and smooth diaphragmatic breathing.',
  },
  {
    index: 1,
    id: 'tissue',
    shortLabel: 'Tissue',
    title: 'Tissue Illustration',
    start: 6,
    end: 13,
    brainObservation:
      'Anatomically inspired educational tissue cutaway illustrating cortical cell layers, supporting matrix, and micro-vessels.',
    lungObservation:
      'Anatomically inspired educational alveolar and interstitial tissue cutaway showing thin gas-exchange walls and capillaries.',
  },
  {
    index: 2,
    id: 'inflammation',
    shortLabel: 'Inflammation',
    title: 'Illustrative Inflammation',
    start: 13,
    end: 22,
    brainObservation:
      'This illustration demonstrates how tissue appearance can change during inflammation—mild swelling, altered cell shape, and reduced organization.',
    lungObservation:
      'This illustration demonstrates general inflammatory tissue swelling, widened interstitial spacing, and altered cellular organization.',
  },
  {
    index: 3,
    id: 'clinical',
    shortLabel: 'Clinical Overview',
    title: 'Organ-Level Clinical Context',
    start: 22,
    end: 30,
    brainObservation:
      'Nipah disease can cause encephalitis, an inflammatory condition affecting the brain. Reported symptoms include headache, confusion, and drowsiness.',
    lungObservation:
      'Nipah disease can cause respiratory illness, including cough and difficulty breathing, requiring supportive clinical care.',
  },
] as const;

export function getChapterForTime(time: number): OrganChapter {
  const clamped = Math.max(0, Math.min(ORGAN_DURATION_SECONDS, time));
  for (let i = ORGAN_CHAPTERS.length - 1; i >= 0; i--) {
    if (clamped >= ORGAN_CHAPTERS[i].start) return ORGAN_CHAPTERS[i];
  }
  return ORGAN_CHAPTERS[0];
}

/**
 * Pure deterministic visual state derived solely from playback time (0..30s).
 * Guarantees fully reversible timeline scrubbing with zero disconnected timers.
 */
export function deriveTimelineVisuals(time: number): {
  chapter: OrganChapter;
  sceneKind: 'organ' | 'tissue';
  inflammationFactor: number; // 0 (normal) -> 1 (illustrative inflamed)
  organToTissueBlend: number; // 0 (whole organ) -> 1 (tissue cutaway)
} {
  const t = Math.max(0, Math.min(ORGAN_DURATION_SECONDS, time));
  const chapter = getChapterForTime(t);

  // Smooth transition into tissue cutaway (Chapter 2: 6–13s, Chapter 3: 13–22s)
  let organToTissueBlend = 0;
  if (t >= 6 && t < 8.2) {
    organToTissueBlend = smoothstep(6, 8.2, t);
  } else if (t >= 8.2 && t < 20.5) {
    organToTissueBlend = 1;
  } else if (t >= 20.5 && t < 22.8) {
    organToTissueBlend = 1 - smoothstep(20.5, 22.8, t);
  }

  // Smooth artist-authored inflammation/swelling morph across Chapter 3 (13–22s)
  let inflammationFactor = 0;
  if (t >= 12.2 && t < 16.5) {
    inflammationFactor = smoothstep(12.2, 16.5, t);
  } else if (t >= 16.5 && t < 21.5) {
    inflammationFactor = 1;
  } else if (t >= 21.5 && t < 24.5) {
    inflammationFactor = 1 - smoothstep(21.5, 24.5, t) * 0.45;
  } else if (t >= 24.5) {
    inflammationFactor = 0.55;
  }

  const sceneKind = organToTissueBlend >= 0.5 ? 'tissue' : 'organ';
  return { chapter, sceneKind, inflammationFactor, organToTissueBlend };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const v = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return v * v * (3 - 2 * v);
}

interface OrganExplorerState {
  viewMode: OrganViewMode;
  setViewMode: (m: OrganViewMode) => void;

  tissueState: OrganTissueState;
  setTissueState: (s: OrganTissueState) => void;

  currentTime: number;
  duration: number;
  isPlaying: boolean;
  playbackSpeed: PlaybackSpeed;
  hasEnded: boolean;

  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  restart: () => void;
  seek: (seconds: number) => void;
  advanceTime: (deltaSeconds: number) => void;
  setPlaybackSpeed: (s: PlaybackSpeed) => void;
  jumpToChapter: (index: 0 | 1 | 2 | 3) => void;
  prevChapter: () => void;
  nextChapter: () => void;

  panelCollapsed: boolean;
  setPanelCollapsed: (v: boolean) => void;

  eduInfoOpen: boolean;
  setEduInfoOpen: (v: boolean) => void;

  lungCrossSection: boolean;
  setLungCrossSection: (v: boolean) => void;

  compareSplit: number; // 0..1 divider ratio
  setCompareSplit: (v: number) => void;

  mobileCompareSide: 'healthy' | 'affected';
  setMobileCompareSide: (s: 'healthy' | 'affected') => void;

  lensTransitioning: boolean;
  triggerLensTransition: (onMidpoint: () => void) => void;
}

export const useOrganStore = create<OrganExplorerState>((set, get) => ({
  viewMode: 'anatomy',
  setViewMode: (m) => set({ viewMode: m }),

  tissueState: 'normal',
  setTissueState: (s) => set({ tissueState: s }),

  currentTime: 0,
  duration: ORGAN_DURATION_SECONDS,
  isPlaying: false,
  playbackSpeed: 1,
  hasEnded: false,

  play: () =>
    set((st) => ({
      isPlaying: true,
      hasEnded: false,
      currentTime: st.currentTime >= st.duration ? 0 : st.currentTime,
    })),

  pause: () => set({ isPlaying: false }),

  togglePlay: () => {
    const st = get();
    if (st.isPlaying) st.pause();
    else st.play();
  },

  restart: () =>
    set({
      currentTime: 0,
      isPlaying: true,
      hasEnded: false,
      viewMode: 'anatomy',
    }),

  seek: (seconds) =>
    set((st) => {
      const clamped = Math.max(0, Math.min(st.duration, seconds));
      return {
        currentTime: clamped,
        hasEnded: clamped >= st.duration,
      };
    }),

  advanceTime: (deltaSeconds) => {
    const st = get();
    if (!st.isPlaying) return;
    const next = st.currentTime + deltaSeconds * st.playbackSpeed;
    if (next >= st.duration) {
      // Stop cleanly at end; never auto-restart
      set({ currentTime: st.duration, isPlaying: false, hasEnded: true });
    } else {
      set({ currentTime: next });
    }
  },

  setPlaybackSpeed: (s) => set({ playbackSpeed: s }),

  jumpToChapter: (index) => {
    const ch = ORGAN_CHAPTERS[index] ?? ORGAN_CHAPTERS[0];
    set({
      currentTime: ch.start + (index === 2 ? 2.8 : 0.2),
      hasEnded: false,
      viewMode: 'anatomy',
    });
  },

  prevChapter: () => {
    const cur = getChapterForTime(get().currentTime).index;
    const target = Math.max(0, cur - 1) as 0 | 1 | 2 | 3;
    get().jumpToChapter(target);
  },

  nextChapter: () => {
    const cur = getChapterForTime(get().currentTime).index;
    const target = Math.min(3, cur + 1) as 0 | 1 | 2 | 3;
    get().jumpToChapter(target);
  },

  panelCollapsed: false,
  setPanelCollapsed: (v) => set({ panelCollapsed: v }),

  eduInfoOpen: false,
  setEduInfoOpen: (v) => set({ eduInfoOpen: v }),

  lungCrossSection: true,
  setLungCrossSection: (v) => set({ lungCrossSection: v }),

  compareSplit: 0.5,
  setCompareSplit: (v) => set({ compareSplit: Math.max(0.08, Math.min(0.92, v)) }),

  mobileCompareSide: 'healthy',
  setMobileCompareSide: (s) => set({ mobileCompareSide: s }),

  lensTransitioning: false,
  triggerLensTransition: (onMidpoint) => {
    set({ lensTransitioning: true });
    window.setTimeout(() => {
      onMidpoint();
      window.setTimeout(() => {
        set({ lensTransitioning: false });
      }, 240);
    }, 220);
  },
}));
