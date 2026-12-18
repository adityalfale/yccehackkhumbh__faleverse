import { create } from 'zustand';
import {
  ControllerBindings,
  PerformanceTelemetry,
  QualityTier,
  VRCalibrationConfig,
  VRRenderMode,
} from '../types';

const CALIBRATION_KEY = 'bioscope_vr_calibration_v1';
const BINDINGS_KEY = 'bioscope_controller_bindings_v1';

export const DEFAULT_CALIBRATION: VRCalibrationConfig = {
  eyeSeparationMm: 63,
  lensAlignmentOffset: 0,
  lensDistortion: 0.08,
  viewerScale: 1.0,
  gazeDwellSeconds: 2.0,
  rockerSensitivity: 1.0,
  axisDeadZone: 0.18,
  profileName: 'Irusu Play VR (Adjustable)',
};

export const DEFAULT_BINDINGS: ControllerBindings = {
  pause_resume: { buttonIndex: 9, keyCode: 'Space' },
  zoom_in: { buttonIndex: 12, keyCode: 'ArrowUp', axisIndex: 1, axisDir: -1 },
  zoom_out: { buttonIndex: 13, keyCode: 'ArrowDown', axisIndex: 1, axisDir: 1 },
  prev_env: { buttonIndex: 14, keyCode: 'ArrowLeft', axisIndex: 0, axisDir: -1 },
  next_env: { buttonIndex: 15, keyCode: 'ArrowRight', axisIndex: 0, axisDir: 1 },
  select: { buttonIndex: 0, keyCode: 'Enter' },
  back: { buttonIndex: 1, keyCode: 'Backspace' },
  recenter: { buttonIndex: 3, keyCode: 'KeyR' },
  exit_vr: { buttonIndex: 8, keyCode: 'Escape' },
};

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

interface VRState {
  vrMode: VRRenderMode;
  setVrMode: (m: VRRenderMode) => void;

  vrSetupOpen: boolean;
  setVrSetupOpen: (v: boolean) => void;

  calibrationOpen: boolean;
  setCalibrationOpen: (v: boolean) => void;

  controllerSetupOpen: boolean;
  setControllerSetupOpen: (v: boolean) => void;

  qualityTier: QualityTier;
  setQualityTier: (q: QualityTier) => void;

  gyroEnabled: boolean;
  setGyroEnabled: (v: boolean) => void;

  gyroPermission: 'unknown' | 'prompt' | 'granted' | 'denied' | 'unavailable';
  setGyroPermission: (p: 'unknown' | 'prompt' | 'granted' | 'denied' | 'unavailable') => void;

  webxrSupported: boolean;
  setWebxrSupported: (v: boolean) => void;

  recenterTick: number;
  triggerRecenter: () => void;

  zoomOffset: number; // Bounded VR object inspection offset (-1.0 to +1.8)
  adjustZoom: (delta: number) => void;
  resetZoom: () => void;

  gazeEnabled: boolean;
  setGazeEnabled: (v: boolean) => void;

  gazeTargetName: string | null;
  gazeProgress: number; // 0 to 1
  setGazeState: (name: string | null, progress: number) => void;

  calibration: VRCalibrationConfig;
  updateCalibration: (patch: Partial<VRCalibrationConfig>) => void;
  resetCalibration: () => void;

  bindings: ControllerBindings;
  updateBinding: (action: keyof ControllerBindings, patch: Partial<ControllerBindings[keyof ControllerBindings]>) => void;
  resetBindings: () => void;

  connectedGamepadId: string | null;
  setConnectedGamepadId: (id: string | null) => void;

  lastInputDebug: {
    buttonIndex: number | null;
    keyCode: string | null;
    axes: number[];
    lastAction: string | null;
    timestamp: number;
  };
  setLastInputDebug: (d: Partial<VRState['lastInputDebug']>) => void;

  telemetry: PerformanceTelemetry;
  updateTelemetry: (t: Partial<PerformanceTelemetry>) => void;
}

export const useVRStore = create<VRState>((set) => ({
  vrMode: 'mono',
  setVrMode: (m) => set({ vrMode: m }),

  vrSetupOpen: false,
  setVrSetupOpen: (v) => set({ vrSetupOpen: v }),

  calibrationOpen: false,
  setCalibrationOpen: (v) => set({ calibrationOpen: v }),

  controllerSetupOpen: false,
  setControllerSetupOpen: (v) => set({ controllerSetupOpen: v }),

  qualityTier: 'auto',
  setQualityTier: (q) => set({ qualityTier: q }),

  gyroEnabled: false,
  setGyroEnabled: (v) => set({ gyroEnabled: v }),

  gyroPermission: 'unknown',
  setGyroPermission: (p) => set({ gyroPermission: p }),

  webxrSupported: false,
  setWebxrSupported: (v) => set({ webxrSupported: v }),

  recenterTick: 0,
  triggerRecenter: () => set((s) => ({ recenterTick: s.recenterTick + 1 })),

  zoomOffset: 0,
  adjustZoom: (delta) =>
    set((s) => ({ zoomOffset: Math.max(-1.0, Math.min(1.8, Number((s.zoomOffset + delta).toFixed(3)))) })),
  resetZoom: () => set({ zoomOffset: 0 }),

  gazeEnabled: true,
  setGazeEnabled: (v) => set({ gazeEnabled: v }),

  gazeTargetName: null,
  gazeProgress: 0,
  setGazeState: (name, progress) => set({ gazeTargetName: name, gazeProgress: progress }),

  calibration: loadJSON<VRCalibrationConfig>(CALIBRATION_KEY, DEFAULT_CALIBRATION),
  updateCalibration: (patch) =>
    set((s) => {
      const next = { ...s.calibration, ...patch };
      try {
        localStorage.setItem(CALIBRATION_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return { calibration: next };
    }),
  resetCalibration: () => {
    try {
      localStorage.setItem(CALIBRATION_KEY, JSON.stringify(DEFAULT_CALIBRATION));
    } catch {
      // Ignore
    }
    set({ calibration: DEFAULT_CALIBRATION });
  },

  bindings: loadJSON<ControllerBindings>(BINDINGS_KEY, DEFAULT_BINDINGS),
  updateBinding: (action, patch) =>
    set((s) => {
      const next = {
        ...s.bindings,
        [action]: { ...s.bindings[action], ...patch },
      };
      try {
        localStorage.setItem(BINDINGS_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return { bindings: next };
    }),
  resetBindings: () => {
    try {
      localStorage.setItem(BINDINGS_KEY, JSON.stringify(DEFAULT_BINDINGS));
    } catch {
      // Ignore
    }
    set({ bindings: DEFAULT_BINDINGS });
  },

  connectedGamepadId: null,
  setConnectedGamepadId: (id) => set({ connectedGamepadId: id }),

  lastInputDebug: {
    buttonIndex: null,
    keyCode: null,
    axes: [0, 0, 0, 0],
    lastAction: null,
    timestamp: 0,
  },
  setLastInputDebug: (d) =>
    set((s) => ({ lastInputDebug: { ...s.lastInputDebug, ...d, timestamp: Date.now() } })),

  telemetry: {
    fps: 0,
    frameTimeMs: 0,
    drawCalls: 0,
    triangles: 0,
    textures: 0,
    renderResolution: '—',
    activeQuality: 'medium',
    sensorStatus: 'unavailable',
    controllerStatus: 'keyboard_only',
  },
  updateTelemetry: (t) => set((s) => ({ telemetry: { ...s.telemetry, ...t } })),
}));
