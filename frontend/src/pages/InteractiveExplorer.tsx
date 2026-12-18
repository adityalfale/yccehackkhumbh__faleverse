import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useNavigate, useSearchParams } from 'react-router-dom';
import * as THREE from 'three';
import {
  ArrowLeft,
  Glasses,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Maximize2,
  Minimize2,
  Gamepad2,
  SlidersHorizontal,
  Activity,
  Eye,
  Info,
  X,
  Brain,
  Wind,
  AlertCircle,
} from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';
import { useVRStore } from '../stores/useVRStore';
import { HumanAnatomyScene } from '../three/HumanAnatomyScene';
import { BrainScene } from '../three/BrainScene';
import { LungScene } from '../three/LungScene';
import { OrganTissueScene } from '../three/OrganTissueScene';
import { CompareOrganView } from '../three/CompareOrganView';
import { LightingSystem } from '../three/LightingSystem';
import { MicroEnvironment } from '../three/micro/MicroEnvironment';
import { MicroHUD } from '../components/explorer/MicroHUD';
import {
  MICRO_OBJECT_INFO,
  MICRO_VIEWPOINTS,
  MicroViewpointId,
  useMicroStore,
} from '../stores/useMicroStore';
import { OrganTimelineBar } from '../components/explorer/OrganTimelineBar';
import { OrganInfoPanel } from '../components/explorer/OrganInfoPanel';
import {
  OrganViewMode,
  deriveTimelineVisuals,
  useOrganStore,
} from '../stores/useOrganStore';
import { StereoRenderer } from '../vr/StereoRenderer';
import { GyroscopeController, requestMotionPermission } from '../vr/GyroscopeController';
import { GazeInteraction } from '../vr/GazeInteraction';
import { useRemoteController } from '../vr/GamepadController';
import { PerformanceMonitor, resolveQualityTier, getDprForQuality } from '../vr/PerformanceManager';
import { CanvasErrorBoundary } from '../components/three/CanvasErrorBoundary';
import { VRSetupModal } from '../vr/VRSetupModal';
import { ViewerCalibration } from '../vr/ViewerCalibration';
import { ControllerSetup } from '../vr/ControllerSetup';
import { VRDiagnostics } from '../vr/VRDiagnostics';
import { SCALE_DISCLAIMER } from '../data/nipahData';
import { AnatomyLayersState, CameraPreset, ExplorerMode, ScaleLevel } from '../types';

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  front: { pos: [0, 0.12, 5.4], target: [0, -0.05, 0] },
  back: { pos: [0, 0.12, -5.4], target: [0, -0.05, 0] },
  left: { pos: [-5.1, 0.12, 0.0], target: [0, -0.05, 0] },
  right: { pos: [5.1, 0.12, 0.0], target: [0, -0.05, 0] },
  reset: { pos: [0, 0.12, 5.4], target: [0, -0.05, 0] },
};

const OrganTimelineTicker: React.FC<{ active: boolean; globalPaused: boolean }> = ({
  active,
  globalPaused,
}) => {
  useFrame((_, delta) => {
    if (!active || globalPaused) return;
    useOrganStore.getState().advanceTime(Math.min(0.1, delta));
  });
  return null;
};

const CameraRig: React.FC<{
  mode: ExplorerMode;
  selectedOrgan: 'brain' | 'lungs' | null;
  preset: CameraPreset;
  presetTick: number;
  vrStereo: boolean;
  gyroActive: boolean;
  zoomOffset: number;
  microViewpoint: MicroViewpointId;
  microViewpointTick: number;
  microInspectionMode: boolean;
  microFocusPos: [number, number, number] | null;
}> = ({
  mode,
  selectedOrgan,
  preset,
  presetTick,
  vrStereo,
  gyroActive,
  zoomOffset,
  microViewpoint,
  microViewpointTick,
  microInspectionMode,
  microFocusPos,
}) => {
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3(0, 0.35, 4.15));
  const lookTarget = useRef(new THREE.Vector3(0, 0, -4.5));
  const transitioning = useRef(false);

  useEffect(() => {
    if ('fov' in camera) {
      const pCam = camera as THREE.PerspectiveCamera;
      const targetFov = mode === 'microscopic' ? 68 : 44;
      if (pCam.fov !== targetFov) {
        pCam.fov = targetFov;
        pCam.updateProjectionMatrix();
      }
    }
    if (gyroActive) return;
    if (mode === 'microscopic') {
      if (microInspectionMode && microFocusPos) {
        const [fx, fy, fz] = microFocusPos;
        const offsetDist = Math.max(1.3, 2.3 - zoomOffset * 0.35);
        targetPos.current.set(fx + 0.55, fy + 0.32, fz + offsetDist);
        lookTarget.current.set(fx, fy, fz);
        if (vrStereo) {
          camera.position.copy(targetPos.current);
          camera.lookAt(lookTarget.current);
          transitioning.current = false;
        } else {
          transitioning.current = true;
        }
        return;
      }

      const vp = MICRO_VIEWPOINTS.find((v) => v.id === microViewpoint) ?? MICRO_VIEWPOINTS[0];
      targetPos.current.set(vp.pos[0], vp.pos[1], vp.pos[2]);
      lookTarget.current.set(vp.target[0], vp.target[1], vp.target[2]);

      if (vrStereo || (microViewpoint === 'central' && microViewpointTick === 0)) {
        camera.position.copy(targetPos.current);
        camera.lookAt(lookTarget.current);
        transitioning.current = false;
      } else {
        transitioning.current = true;
      }
      return;
    }
    if (mode === 'organ') {
      targetPos.current.set(0, 0.15, Math.max(2.0, 3.6 - zoomOffset));
      transitioning.current = true;
      return;
    }
    // Anatomy mode
    if (selectedOrgan === 'brain') {
      targetPos.current.set(0, 1.38, Math.max(1.2, 1.8 - zoomOffset * 0.4));
    } else if (selectedOrgan === 'lungs') {
      targetPos.current.set(0, 0.62, Math.max(1.2, 2.0 - zoomOffset * 0.4));
    } else {
      const p = CAMERA_PRESETS[preset];
      targetPos.current.set(p.pos[0], p.pos[1], p.pos[2] - zoomOffset * 0.6);
    }
    transitioning.current = !vrStereo; // No forced camera flights in VR mode!
    if (vrStereo) {
      camera.position.copy(targetPos.current);
      camera.lookAt(0, selectedOrgan === 'brain' ? 1.25 : selectedOrgan === 'lungs' ? 0.58 : 0.2, 0);
    }
  }, [
    mode,
    selectedOrgan,
    preset,
    presetTick,
    vrStereo,
    gyroActive,
    zoomOffset,
    microViewpoint,
    microViewpointTick,
    microInspectionMode,
    microFocusPos,
    camera,
  ]);

  useFrame((_, delta) => {
    if (!transitioning.current || gyroActive || vrStereo) return;
    const damp = 1 - Math.exp(-delta * 4.5);
    camera.position.lerp(targetPos.current, damp);
    if (camera.position.distanceTo(targetPos.current) < 0.02) {
      transitioning.current = false;
    }
  });

  return null;
};

/** Renders a per-eye circular gaze dwell reticle */
const ReticleEye: React.FC<{ targetName: string | null; progress: number }> = ({
  targetName,
  progress,
}) => {
  const radius = 14;
  const circ = 2 * Math.PI * radius;
  return (
    <div className="flex flex-col items-center justify-center pointer-events-none select-none">
      <div className="relative w-10 h-10 flex items-center justify-center">
        <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
          <circle cx="18" cy="18" r={radius} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="2" />
          {progress > 0 && (
            <circle
              cx="18"
              cy="18"
              r={radius}
              fill="none"
              stroke="#72c3bf"
              strokeWidth="2.8"
              strokeDasharray={circ}
              strokeDashoffset={circ * (1 - progress)}
            />
          )}
        </svg>
        <span className="absolute w-1.5 h-1.5 rounded-full bg-white shadow" />
      </div>
      {targetName && (
        <div className="mt-1 px-2 py-0.5 rounded bg-immerse-bg/85 border border-immerse-border text-[10px] font-mono text-white max-w-[160px] truncate">
          {targetName}
        </div>
      )}
    </div>
  );
};

export const InteractiveExplorer: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const {
    explorerMode,
    setExplorerMode,
    selectedOrgan,
    setSelectedOrgan,
    scaleLevel,
    setScaleLevel,
    cameraPreset,
    cameraPresetTick,
    triggerCameraPreset,
    isPaused,
    togglePaused,
    layers,
    toggleLayer,
    brainCrossSection,
    setBrainCrossSection,
    showInflammationEdu,
    setShowInflammationEdu,
    showDiagnostics,
    setShowDiagnostics,
    assetStatuses,
  } = useAppStore();

  const {
    vrMode,
    setVrMode,
    vrSetupOpen,
    setVrSetupOpen,
    calibrationOpen,
    setCalibrationOpen,
    controllerSetupOpen,
    setControllerSetupOpen,
    qualityTier,
    gyroEnabled,
    setGyroEnabled,
    setGyroPermission,
    recenterTick,
    triggerRecenter,
    zoomOffset,
    adjustZoom,
    resetZoom,
    gazeEnabled,
    setGazeEnabled,
    gazeTargetName,
    gazeProgress,
    setGazeState,
    calibration,
    updateTelemetry,
  } = useVRStore();

  const {
    viewMode: organViewMode,
    setViewMode: setOrganViewMode,
    tissueState: organTissueState,
    setTissueState: setOrganTissueState,
    currentTime: organCurrentTime,
    isPlaying: organIsPlaying,
    togglePlay: toggleOrganPlay,
    prevChapter: prevOrganChapter,
    nextChapter: nextOrganChapter,
    lungCrossSection,
    setLungCrossSection,
    compareSplit,
    setCompareSplit,
    mobileCompareSide,
    setMobileCompareSide,
    lensTransitioning,
    triggerLensTransition,
  } = useOrganStore();

  const organVisuals = deriveTimelineVisuals(organCurrentTime);
  const {
    activeEnvironment: microActiveEnvironment,
    activeViewpoint: microViewpoint,
    viewpointTick: microViewpointTick,
    selectedObject: microSelectedObject,
    inspectionMode: microInspectionMode,
    setSelectedObject: setMicroSelectedObject,
    setInspectionMode: setMicroInspectionMode,
    setViewpoint: setMicroViewpoint,
    stepViewpoint: stepMicroViewpoint,
    togglePlaying: toggleMicroPlaying,
    switchEnvironmentSmooth: switchMicroEnvironment,
    transitionFade: microTransitionFade,
  } = useMicroStore();
  const [isMobileViewport, setIsMobileViewport] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );
  useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const [showLayerDrawer, setShowLayerDrawer] = useState(false);
  const [showAssetModal, setShowAssetModal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [organPartId, setOrganPartId] = useState<string | null>(null);
  const [fadeOverlay, setFadeOverlay] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const reducedMotion =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const activeQuality = resolveQualityTier(qualityTier);
  const isStereo = vrMode === 'stereo';

  // Read URL params (e.g. from Dashboard "Enter VR" or "Explore Brain")
  useEffect(() => {
    const modeParam = searchParams.get('mode');
    const organParam = searchParams.get('organ');
    const vrParam = searchParams.get('vr');
    if (organParam === 'brain' || organParam === 'lungs') {
      setSelectedOrgan(organParam);
    }
    if (modeParam === 'organ' || modeParam === 'microscopic' || modeParam === 'anatomy') {
      setExplorerMode(modeParam);
    }
    if (vrParam === 'setup') {
      setVrSetupOpen(true);
    }
  }, [searchParams, setExplorerMode, setSelectedOrgan, setVrSetupOpen]);

  // Smooth fade transition between VR environments
  const switchEnvWithFade = useCallback(
    (nextMode: ExplorerMode, nextOrgan?: 'brain' | 'lungs' | null) => {
      if (isStereo) {
        setFadeOverlay(true);
        setTimeout(() => {
          if (nextOrgan !== undefined) setSelectedOrgan(nextOrgan);
          setExplorerMode(nextMode);
          resetZoom();
          setTimeout(() => setFadeOverlay(false), 180);
        }, 180);
      } else {
        if (nextOrgan !== undefined) setSelectedOrgan(nextOrgan);
        setExplorerMode(nextMode);
        resetZoom();
      }
    },
    [isStereo, resetZoom, setExplorerMode, setSelectedOrgan],
  );

  // Environment sequence for rocker left/right
  const cycleEnvironment = useCallback(
    (dir: -1 | 1) => {
      const order: { mode: ExplorerMode; organ: 'brain' | 'lungs' | null }[] = [
        { mode: 'anatomy', organ: null },
        { mode: 'organ', organ: 'brain' },
        { mode: 'organ', organ: 'lungs' },
        { mode: 'microscopic', organ: null },
      ];
      const curIdx = order.findIndex(
        (item) => item.mode === explorerMode && (item.mode !== 'organ' || item.organ === selectedOrgan),
      );
      const nextIdx = (curIdx + dir + order.length) % order.length;
      switchEnvWithFade(order[nextIdx].mode, order[nextIdx].organ);
    },
    [explorerMode, selectedOrgan, switchEnvWithFade],
  );

  // Handle selection from Click, Touch, Gaze Dwell, or Remote A button
  const handleInteractiveSelect = useCallback(
    (id: string) => {
      if (explorerMode === 'anatomy') {
        if (id === 'brain' || id === 'lungs') {
          setSelectedOrgan(id);
        }
      } else if (explorerMode === 'organ') {
        setOrganPartId(id);
      } else {
        if (id.startsWith('interaction:')) {
          const vId = id.slice('interaction:'.length);
          setMicroSelectedObject({ id: vId, ...MICRO_OBJECT_INFO.interaction });
        } else if (id.startsWith('wbc-')) {
          setMicroSelectedObject({ id, ...MICRO_OBJECT_INFO.wbc });
        } else if (id.startsWith('vp-') || id.startsWith('cvp-')) {
          setMicroSelectedObject({ id, ...MICRO_OBJECT_INFO.viral_particle });
        } else if (id.startsWith('ab-') || id.startsWith('cab-')) {
          setMicroSelectedObject({ id, ...MICRO_OBJECT_INFO.antibody });
        } else if (id.startsWith('cm-')) {
          setMicroSelectedObject({ id, ...MICRO_OBJECT_INFO.cell_membrane });
        } else if (id.startsWith('cn-')) {
          setMicroSelectedObject({ id, ...MICRO_OBJECT_INFO.cell_nucleus });
        } else if (id === 'rbc') {
          setMicroSelectedObject({ id, ...MICRO_OBJECT_INFO.rbc });
        }
      }
    },
    [explorerMode, setSelectedOrgan, setMicroSelectedObject],
  );

  // Bind Bluetooth VR Remote & Keyboard
  useRemoteController({
    onPauseResume: () => {
      if (explorerMode === 'organ' && organViewMode === 'anatomy') toggleOrganPlay();
      else if (explorerMode === 'microscopic') toggleMicroPlaying();
      else togglePaused();
    },
    onZoomIn: () => adjustZoom(0.22 * calibration.rockerSensitivity),
    onZoomOut: () => adjustZoom(-0.22 * calibration.rockerSensitivity),
    onPrevEnv: () => {
      if (explorerMode === 'organ' && organViewMode === 'anatomy') prevOrganChapter();
      else if (explorerMode === 'microscopic') stepMicroViewpoint(-1);
      else cycleEnvironment(-1);
    },
    onNextEnv: () => {
      if (explorerMode === 'organ' && organViewMode === 'anatomy') nextOrganChapter();
      else if (explorerMode === 'microscopic') stepMicroViewpoint(1);
      else cycleEnvironment(1);
    },
    onSelect: () => {
      if (hoveredId) handleInteractiveSelect(hoveredId);
    },
    onBack: () => {
      if (explorerMode === 'microscopic' && microInspectionMode) {
        setMicroInspectionMode(false);
      } else if (explorerMode === 'microscopic' && microSelectedObject) {
        setMicroSelectedObject(null);
      } else if (explorerMode === 'organ' && organViewMode !== 'anatomy') {
        setOrganViewMode('anatomy');
      } else if (selectedOrgan && explorerMode === 'anatomy') {
        setSelectedOrgan(null);
      } else if (explorerMode === 'organ') {
        switchEnvWithFade('anatomy', null);
      } else if (explorerMode === 'microscopic') {
        switchEnvWithFade('anatomy', null);
      }
    },
    onRecenter: () => {
      if (explorerMode === 'microscopic' && !gyroEnabled) {
        setMicroInspectionMode(false);
        setMicroViewpoint('central');
      }
      triggerRecenter();
    },
    onExitVR: () => {
      if (isStereo) {
        setVrMode('mono');
        setGyroEnabled(false);
      }
    },
  });

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Graceful fallback when fullscreen API is unavailable
    }
  };

  const handleStartStereoVR = async () => {
    setVrSetupOpen(false);
    // Request motion permission from user gesture if needed
    const perm = await requestMotionPermission();
    setGyroPermission(perm);
    if (perm === 'granted') setGyroEnabled(true);
    setVrMode('stereo');
    setGazeEnabled(true);
    try {
      if (containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
      }
      const orient = window.screen?.orientation as unknown as {
        lock?: (mode: string) => Promise<void>;
      };
      if (orient?.lock) {
        await orient.lock('landscape').catch(() => undefined);
      }
    } catch {
      // Orientation lock or fullscreen unavailable — continue in stereo anyway
    }
  };

  const handleStartWebXR = async () => {
    setVrSetupOpen(false);
    // Attempt native session gracefully; fallback cleanly to stereo renderer
    const nav = navigator as unknown as {
      xr?: { requestSession?: (mode: string) => Promise<unknown> };
    };
    if (!nav.xr?.requestSession) {
      await handleStartStereoVR();
      return;
    }
    await handleStartStereoVR();
  };

  const isMicroOrbitView =
    explorerMode === 'microscopic' &&
    ((microInspectionMode && Boolean(microSelectedObject?.focusPos)) || microViewpoint !== 'central');

  const orbitTarget = React.useMemo<[number, number, number]>(() => {
    if (explorerMode === 'microscopic') {
      if (microInspectionMode && microSelectedObject?.focusPos) {
        return microSelectedObject.focusPos;
      }
      if (microViewpoint !== 'central') {
        const vp = MICRO_VIEWPOINTS.find((v) => v.id === microViewpoint);
        if (vp) return vp.target;
      }
      return [0, 0, -0.05];
    }
    if (explorerMode === 'anatomy' && selectedOrgan === 'brain') return [0, 1.28, 0];
    if (explorerMode === 'anatomy' && selectedOrgan === 'lungs') return [0, 0.58, 0];
    return [0, -0.05, 0];
  }, [explorerMode, selectedOrgan, microInspectionMode, microSelectedObject, microViewpoint]);

  const activeAsset =
    explorerMode === 'microscopic'
      ? assetStatuses.microscopic
      : explorerMode === 'organ'
        ? selectedOrgan === 'lungs'
          ? assetStatuses.lungs
          : assetStatuses.brain
        : assetStatuses.human_body;

  const layerItems: { key: keyof AnatomyLayersState; label: string }[] = [
    { key: 'muscles', label: 'Muscles' },
    { key: 'skeleton', label: 'Skeleton' },
    { key: 'arteries', label: 'Arteries' },
    { key: 'veins', label: 'Veins' },
    { key: 'organs', label: 'Internal Organs' },
    { key: 'labels', label: 'Anatomical Labels' },
    { key: 'outerTissue', label: 'Outer Tissue' },
  ];

  const scales: { id: ScaleLevel; label: string }[] = [
    { id: 'molecule', label: 'Molecule' },
    { id: 'cell', label: 'Cell' },
    { id: 'organ', label: 'Organ' },
    { id: 'body', label: 'Whole Body' },
  ];

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 bg-immerse-bg text-slate-100 flex flex-col overflow-hidden select-none"
    >
      {/* WebGL Canvas */}
      <div className="flex-1 relative min-h-0 w-full h-full">
        {contextLost ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-4">
            <AlertCircle className="w-10 h-10 text-clinical" />
            <h2 className="font-heading font-bold text-lg">WebGL Graphics Context Interrupted</h2>
            <p className="text-xs text-immerse-muted max-w-md">
              Mobile GPU memory pressure interrupted rendering. Reduce graphics quality and reload
              the viewer to restore exploration.
            </p>
            <button
              onClick={() => setContextLost(false)}
              className="px-4 py-2 rounded bg-accent text-white text-xs font-semibold"
            >
              Restore 3D Viewer
            </button>
          </div>
        ) : (
          <CanvasErrorBoundary>
          <Canvas
            style={{ width: '100%', height: '100%', display: 'block' }}
            dpr={getDprForQuality(activeQuality, isStereo)}
            camera={{
              position: explorerMode === 'microscopic' ? [0, 0, 0.05] : [0, 0.12, 5.4],
              fov: explorerMode === 'microscopic' ? 68 : 44,
              near: 0.08,
              far: 60,
            }}
            gl={{
              antialias: activeQuality !== 'low',
              powerPreference: 'high-performance',
              preserveDrawingBuffer: false,
            }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener('webglcontextlost', (e) => {
                e.preventDefault();
                setContextLost(true);
              });
            }}
            onPointerMissed={() => {
              if (explorerMode === 'microscopic') {
                setMicroSelectedObject(null);
                setMicroInspectionMode(false);
              }
            }}
          >
            {explorerMode !== 'microscopic' && (
              <LightingSystem quality={activeQuality} variant={explorerMode} />
            )}

            {explorerMode === 'anatomy' && (
              <HumanAnatomyScene
                layers={layers}
                selectedOrgan={selectedOrgan}
                onSelectOrgan={(organ) => setSelectedOrgan(organ)}
                isPaused={isPaused}
                hoveredId={hoveredId}
                reducedMotion={reducedMotion}
              />
            )}

            <OrganTimelineTicker
              active={explorerMode === 'organ' && organViewMode === 'anatomy' && organIsPlaying}
              globalPaused={isPaused}
            />

            {explorerMode === 'organ' && (() => {
              const activeOrgan: 'brain' | 'lungs' = selectedOrgan === 'lungs' ? 'lungs' : 'brain';
              const organPaused = isPaused;
              if (organViewMode === 'compare' && !isMobileViewport && !isStereo) {
                return (
                  <CompareOrganView
                    organ={activeOrgan}
                    splitRatio={compareSplit}
                    isPaused={organPaused}
                    quality={activeQuality}
                    showLabels={layers.labels}
                  />
                );
              }
              if (organViewMode === 'compare') {
                return (
                  <OrganTissueScene
                    organ={activeOrgan}
                    inflammationFactor={mobileCompareSide === 'affected' ? 1 : 0}
                    isPaused={organPaused}
                    showLabels={layers.labels}
                    selectedPart={organPartId}
                    onSelectPart={setOrganPartId}
                  />
                );
              }
              if (organViewMode === 'tissue' || organViewMode === 'microscopic') {
                return (
                  <OrganTissueScene
                    organ={activeOrgan}
                    inflammationFactor={organTissueState === 'injured' ? 1 : 0}
                    isPaused={organPaused}
                    microscopicSurround={organViewMode === 'microscopic'}
                    showLabels={layers.labels}
                    selectedPart={organPartId}
                    onSelectPart={setOrganPartId}
                  />
                );
              }
              // Chapter-driven Anatomy / Tissue / Inflammation / Clinical playback
              if (organVisuals.sceneKind === 'tissue') {
                return (
                  <OrganTissueScene
                    organ={activeOrgan}
                    inflammationFactor={organVisuals.inflammationFactor}
                    isPaused={organPaused}
                    showLabels={layers.labels}
                    selectedPart={organPartId}
                    onSelectPart={setOrganPartId}
                  />
                );
              }
              return activeOrgan === 'lungs' ? (
                <LungScene
                  showLabels={layers.labels}
                  isPaused={organPaused}
                  reducedMotion={reducedMotion}
                  selectedPart={organPartId}
                  onSelectPart={setOrganPartId}
                  showBronchialCutaway={lungCrossSection}
                  inflammationFactor={organVisuals.inflammationFactor}
                />
              ) : (
                <BrainScene
                  crossSection={brainCrossSection}
                  showInflammationEdu={showInflammationEdu}
                  showLabels={layers.labels}
                  isPaused={organPaused}
                  inflammationFactor={organVisuals.inflammationFactor}
                  selectedPart={organPartId}
                  onSelectPart={setOrganPartId}
                />
              );
            })()}

            {explorerMode === 'microscopic' && (
              <MicroEnvironment quality={activeQuality} globalPaused={isPaused} />
            )}

            <CameraRig
              mode={explorerMode}
              selectedOrgan={selectedOrgan}
              preset={cameraPreset}
              presetTick={cameraPresetTick}
              vrStereo={isStereo}
              gyroActive={gyroEnabled}
              zoomOffset={zoomOffset}
              microViewpoint={microViewpoint}
              microViewpointTick={microViewpointTick}
              microInspectionMode={microInspectionMode}
              microFocusPos={microSelectedObject?.focusPos ?? null}
            />

            <GyroscopeController
              enabled={gyroEnabled}
              recenterTick={recenterTick}
              zoomOffset={zoomOffset}
              baseDistance={explorerMode === 'microscopic' ? 0 : explorerMode === 'organ' ? 3.4 : 4.0}
              onSensorActive={(active) =>
                updateTelemetry({ sensorStatus: active ? 'active' : 'unavailable' })
              }
            />

            <GazeInteraction
              enabled={isStereo && gazeEnabled}
              dwellSeconds={calibration.gazeDwellSeconds}
              onHoverChange={(id, name, progress) => {
                setHoveredId(id);
                setGazeState(name, progress);
              }}
              onSelectObject={handleInteractiveSelect}
            />

            {!gyroEnabled && (
              <OrbitControls
                enablePan={false}
                enableZoom={explorerMode !== 'microscopic' || isMicroOrbitView}
                enableDamping
                dampingFactor={0.08}
                rotateSpeed={explorerMode === 'microscopic' && !isMicroOrbitView ? -0.5 : 0.8}
                minDistance={
                  explorerMode === 'microscopic' ? (isMicroOrbitView ? 0.8 : 0.05) : 1.15
                }
                maxDistance={
                  explorerMode === 'microscopic' ? (isMicroOrbitView ? 7.5 : 0.25) : 8.5
                }
                target={orbitTarget}
              />
            )}

            {isStereo && <StereoRenderer enabled={isStereo} calibration={calibration} />}
            <PerformanceMonitor activeQuality={activeQuality} />
          </Canvas>
          </CanvasErrorBoundary>
        )}

        {/* Compare Mode Synchronized Draggable Divider (Desktop) / A-B Toggle (Mobile) */}
        {explorerMode === 'organ' && organViewMode === 'compare' && !isStereo && (
          isMobileViewport ? (
            <div className="fixed top-28 left-1/2 -translate-x-1/2 z-30 inline-flex rounded-lg bg-immerse-bg/92 border border-immerse-border p-1 text-[11px] font-mono backdrop-blur">
              <button
                type="button"
                onClick={() => setMobileCompareSide('healthy')}
                className={`px-3 py-1 rounded ${mobileCompareSide === 'healthy' ? 'bg-accent text-white' : 'text-immerse-muted'}`}
              >
                Healthy Tissue
              </button>
              <button
                type="button"
                onClick={() => setMobileCompareSide('affected')}
                className={`px-3 py-1 rounded ${mobileCompareSide === 'affected' ? 'bg-clinical text-white' : 'text-immerse-muted'}`}
              >
                Illustrative Inflamed
              </button>
            </div>
          ) : (
            <div className="absolute inset-0 z-20 pointer-events-none">
              <div
                style={{ left: `${compareSplit * 100}%` }}
                className="absolute inset-y-0 w-0.5 bg-[#7ed0cd]/85 shadow-[0_0_12px_rgba(32,166,155,0.45)]"
              >
                <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-immerse-bg border border-[#7ed0cd] text-[#7ed0cd] flex items-center justify-center text-[10px] font-mono shadow-lg">
                  ↔
                </div>
              </div>
              <input
                type="range"
                min={0.1}
                max={0.9}
                step={0.01}
                value={compareSplit}
                onChange={(e) => setCompareSplit(Number(e.target.value))}
                aria-label="Drag comparison divider between Healthy and Illustrative Inflamed tissue"
                className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize pointer-events-auto"
                style={{ width: '100%' }}
              />
              <div className="fixed top-28 left-5 px-2.5 py-1 rounded bg-immerse-bg/85 border border-accent/40 text-[10px] font-mono uppercase text-[#7ed0cd]">
                Healthy Tissue
              </div>
              <div className="fixed top-28 left-1/2 ml-4 px-2.5 py-1 rounded bg-immerse-bg/85 border border-clinical/40 text-[10px] font-mono uppercase text-[#e68a8a]">
                Illustrative Inflamed Tissue
              </div>
            </div>
          )
        )}

        {/* Circular Microscopic Inspection Lens Transition */}
        {lensTransitioning && (
          <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center bg-black/35 backdrop-blur-[2px] transition-opacity duration-200">
            <div className="w-52 h-52 rounded-full border-2 border-[#7ed0cd]/80 shadow-[0_0_0_9999px_rgba(8,18,25,0.55)] animate-ping" style={{ animationDuration: '0.7s', animationIterationCount: 1 }} />
          </div>
        )}

        {/* Stereo Split-Screen Optical Overlay: Center Divider + Per-Eye Reticles */}
        {isStereo && (
          <div className="absolute inset-0 pointer-events-none z-20 flex">
            <div className="w-1/2 h-full flex items-center justify-center relative border-r border-white/15"
              style={{
                boxShadow: `inset 0 0 ${Math.round(calibration.lensDistortion * 260)}px rgba(0,0,0,0.88)`,
              }}
            >
              <ReticleEye targetName={gazeTargetName} progress={gazeProgress} />
            </div>
            <div className="w-1/2 h-full flex items-center justify-center relative"
              style={{
                boxShadow: `inset 0 0 ${Math.round(calibration.lensDistortion * 260)}px rgba(0,0,0,0.88)`,
              }}
            >
              <ReticleEye targetName={gazeTargetName} progress={gazeProgress} />
            </div>
          </div>
        )}

        {/* Gentle VR Environment Fade */}
        {(fadeOverlay || microTransitionFade) && (
          <div className="absolute inset-0 bg-black z-30 transition-opacity duration-200 pointer-events-none" />
        )}

        {/* Paused Indicator */}
        {isPaused && (
          <div className="absolute top-16 right-4 z-30 px-2.5 py-1 rounded bg-immerse-bg/90 border border-amber-500/40 text-amber-300 text-[10px] font-mono uppercase tracking-wider flex items-center gap-1.5">
            <Pause className="w-3 h-3" />
            Paused
          </div>
        )}
      </div>

      {/* ============================================================
          STEREOSCOPIC MODE MINIMAL EXIT/RECENTER BAR (hidden clutter)
         ============================================================ */}
      {isStereo ? (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 px-3 py-1.5 rounded-full bg-immerse-bg/80 border border-immerse-border backdrop-blur text-[11px]">
          <button onClick={togglePaused} className="p-1.5 hover:text-[#72c3bf]" aria-label="Pause or resume">
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
          <button onClick={() => cycleEnvironment(-1)} className="px-2 py-1 hover:text-[#72c3bf]">Prev</button>
          <button onClick={() => cycleEnvironment(1)} className="px-2 py-1 hover:text-[#72c3bf]">Next</button>
          {explorerMode === 'microscopic' && (
            <button
              onClick={() =>
                switchMicroEnvironment(microActiveEnvironment === 'bloodstream' ? 'cellular' : 'bloodstream')
              }
              className="px-2 py-1 rounded-full border border-white/20 text-[#7ed0cd] hover:bg-white/10"
            >
              {microActiveEnvironment === 'bloodstream' ? 'Cellular' : 'Bloodstream'}
            </button>
          )}
          <button onClick={triggerRecenter} className="p-1.5 hover:text-[#72c3bf]" aria-label="Recenter view">
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => setCalibrationOpen(true)} className="p-1.5 hover:text-[#72c3bf]" aria-label="Calibrate">
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              setVrMode('mono');
              setGyroEnabled(false);
            }}
            className="px-2.5 py-1 rounded-full bg-clinical/90 text-white font-medium"
          >
            Exit VR
          </button>
        </div>
      ) : (
        <>
          {/* TOP IMMERSIVE BAR */}
          <div className="fixed top-0 inset-x-0 z-30 h-14 px-3 sm:px-5 flex items-center justify-between bg-gradient-to-b from-immerse-bg/95 to-transparent pointer-events-none">
            <div className="flex items-center gap-2 pointer-events-auto">
              <button
                onClick={() => navigate('/dashboard')}
                className="px-2.5 py-1.5 rounded bg-immerse-surface/90 border border-immerse-border text-xs hover:border-accent flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Dashboard</span>
              </button>

              {/* 3 Experience Mode Tabs */}
              <div className="flex items-center bg-immerse-surface/90 border border-immerse-border rounded p-0.5 text-[11px] font-medium">
                {(
                  [
                    { id: 'anatomy', label: 'Anatomy' },
                    { id: 'organ', label: 'Organ' },
                    { id: 'microscopic', label: '360° Micro' },
                  ] as { id: ExplorerMode; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => switchEnvWithFade(m.id, m.id === 'organ' ? selectedOrgan ?? 'brain' : undefined)}
                    className={`px-2.5 py-1 rounded transition-colors ${
                      explorerMode === m.id
                        ? 'bg-accent text-white'
                        : 'text-immerse-muted hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Right quick actions */}
            <div className="flex items-center gap-1.5 pointer-events-auto">
              <button
                onClick={() => setShowAssetModal(true)}
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-immerse-surface/90 border border-immerse-border text-[10px] font-mono text-immerse-muted hover:text-white"
                title="Asset source status"
              >
                <Info className="w-3 h-3 text-[#72c3bf]" />
                {activeAsset.status === 'loaded_glb' ? 'GLB Active' : 'Built-in Ref'}
              </button>
              <button
                onClick={togglePaused}
                className="p-2 rounded bg-immerse-surface/90 border border-immerse-border hover:border-accent"
                aria-label={isPaused ? 'Resume animation' : 'Pause animation'}
                title={isPaused ? 'Resume' : 'Pause'}
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => setShowDiagnostics(!showDiagnostics)}
                className="hidden sm:flex p-2 rounded bg-immerse-surface/90 border border-immerse-border hover:border-accent"
                aria-label="Toggle developer diagnostics"
                title="Diagnostics"
              >
                <Activity className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setControllerSetupOpen(true)}
                className="hidden sm:flex p-2 rounded bg-immerse-surface/90 border border-immerse-border hover:border-accent"
                aria-label="Bluetooth controller setup"
                title="Controller Setup"
              >
                <Gamepad2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={toggleFullscreen}
                className="p-2 rounded bg-immerse-surface/90 border border-immerse-border hover:border-accent"
                aria-label="Toggle fullscreen"
                title="Fullscreen"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => setVrSetupOpen(true)}
                className="px-3 py-1.5 rounded bg-accent hover:bg-accent-hover text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Glasses className="w-3.5 h-3.5" />
                <span>Enter VR</span>
              </button>
            </div>
          </div>

          {/* ORGAN EXPLORER SUB-MODE BAR (01 Anatomy | 02 Tissue Changes | 03 Microscopic View | 04 Compare) */}
          {explorerMode === 'organ' && (
            <div className="fixed top-16 left-3 sm:left-5 z-30 flex flex-wrap items-center gap-2 pointer-events-auto">
              <div className="flex items-center bg-immerse-bg/92 border border-immerse-border rounded-lg p-0.5 text-[11px] font-medium backdrop-blur">
                {(
                  [
                    { id: 'anatomy', label: '01 Anatomy' },
                    { id: 'tissue', label: '02 Tissue' },
                    { id: 'microscopic', label: '03 Micro' },
                    { id: 'compare', label: '04 Compare' },
                  ] as { id: OrganViewMode; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      if (m.id === 'tissue' || m.id === 'microscopic') {
                        triggerLensTransition(() => setOrganViewMode(m.id));
                      } else {
                        setOrganViewMode(m.id);
                      }
                    }}
                    className={`px-2.5 py-1 rounded transition-colors ${
                      organViewMode === m.id
                        ? 'bg-accent text-white font-semibold'
                        : 'text-immerse-muted hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {(organViewMode === 'tissue' || organViewMode === 'microscopic') && (
                <div className="flex items-center bg-immerse-bg/92 border border-immerse-border rounded-lg p-0.5 text-[10px] font-mono backdrop-blur">
                  <button
                    type="button"
                    onClick={() => setOrganTissueState('normal')}
                    className={`px-2 py-1 rounded ${
                      organTissueState === 'normal' ? 'bg-accent text-white' : 'text-immerse-muted hover:text-white'
                    }`}
                  >
                    Normal Tissue
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrganTissueState('injured')}
                    className={`px-2 py-1 rounded ${
                      organTissueState === 'injured' ? 'bg-clinical text-white' : 'text-immerse-muted hover:text-white'
                    }`}
                  >
                    Injured Tissue
                  </button>
                </div>
              )}
            </div>
          )}

          {/* CLINICAL HIGHLIGHT LEGEND (Bottom-left on desktop, subtle) */}
          {explorerMode !== 'microscopic' && (
            <div className="fixed bottom-16 left-3 sm:bottom-20 sm:left-5 z-20 max-w-xs space-y-2 pointer-events-none">
              {explorerMode === 'anatomy' && (
                <div className="px-3 py-2 rounded-lg bg-immerse-bg/85 border border-immerse-border backdrop-blur text-[11px] leading-snug text-slate-300">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="w-2 h-2 rounded-full bg-clinical animate-pulse" />
                    <span className="font-mono uppercase text-[10px] text-slate-200">
                      Highlighted Regions
                    </span>
                  </div>
                  Documented neurological and respiratory complications associated with Nipah disease.
                </div>
              )}
              <div className="hidden sm:block px-3 py-1.5 rounded bg-immerse-bg/75 border border-immerse-border/60 text-[10px] text-immerse-muted leading-snug">
                {SCALE_DISCLAIMER}
              </div>
            </div>
          )}

          {/* 360° MICROSCOPIC EDUCATIONAL HUD */}
          {explorerMode === 'microscopic' && (
            <MicroHUD
              onRecenter={() => {
                setMicroInspectionMode(false);
                setMicroViewpoint('central');
                triggerRecenter();
              }}
              onExit={() => switchEnvWithFade('anatomy', null)}
            />
          )}

          {/* ORGAN MODE: REDESIGNED COMPACT INTERACTIVE CLINICAL PANEL */}
          {explorerMode === 'organ' && (
            <OrganInfoPanel
              organ={selectedOrgan === 'lungs' ? 'lungs' : 'brain'}
              onSwitchOrgan={(next) => {
                setSelectedOrgan(next);
                setOrganPartId(null);
              }}
              onExploreTissue={() =>
                triggerLensTransition(() => setOrganViewMode('tissue'))
              }
              onToggleCrossSection={() => {
                if ((selectedOrgan ?? 'brain') === 'lungs') {
                  setLungCrossSection(!lungCrossSection);
                } else {
                  setBrainCrossSection(!brainCrossSection);
                }
              }}
              onCompare={() =>
                setOrganViewMode(organViewMode === 'compare' ? 'anatomy' : 'compare')
              }
              onResetView={() => {
                setOrganViewMode('anatomy');
                setOrganPartId(null);
                resetZoom();
                triggerCameraPreset('reset');
              }}
              onEnterVR={() => setVrSetupOpen(true)}
              crossSectionActive={
                (selectedOrgan ?? 'brain') === 'lungs' ? lungCrossSection : brainCrossSection
              }
            />
          )}

          {/* ORGAN MODE: DETERMINISTIC 30-SECOND TIMELINE PLAYBACK BAR */}
          {explorerMode === 'organ' && organViewMode === 'anatomy' && (
            <OrganTimelineBar
              isFullscreen={isFullscreen}
              onToggleFullscreen={toggleFullscreen}
              showLabels={layers.labels}
              onToggleLabels={() => toggleLayer('labels')}
            />
          )}

          {/* ANATOMY MODE: CONTEXTUAL CLINICAL INFO PANEL (Preserved) */}
          {explorerMode === 'anatomy' && selectedOrgan && (
            <div className="fixed top-16 right-3 sm:right-5 z-30 w-[min(90vw,310px)] rounded-xl bg-immerse-surface/95 border border-immerse-border backdrop-blur shadow-2xl p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {selectedOrgan === 'lungs' ? (
                    <Wind className="w-4 h-4 text-clinical" />
                  ) : (
                    <Brain className="w-4 h-4 text-clinical" />
                  )}
                  <h2 className="font-heading font-bold text-sm uppercase tracking-wide">
                    {selectedOrgan === 'lungs' ? 'Lungs' : 'Brain'}
                  </h2>
                </div>
                <button
                  onClick={() => setSelectedOrgan(null)}
                  className="p-1 rounded text-immerse-muted hover:text-white"
                  aria-label="Close organ panel"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {selectedOrgan === 'brain' ? (
                <div className="space-y-2 text-[11px] leading-relaxed text-slate-300">
                  <div>
                    <span className="font-mono text-[10px] uppercase text-immerse-muted block">System</span>
                    Central nervous system
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase text-immerse-muted block">Primary Function</span>
                    Coordination, cognition, sensory processing and movement.
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase text-clinical block">
                      Nipah-Associated Clinical Information
                    </span>
                    Nipah disease can cause encephalitis, which is inflammation of the brain.
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase text-immerse-muted block">
                      Possible Reported Symptoms
                    </span>
                    Headache, confusion and drowsiness.
                  </div>
                </div>
              ) : (
                <div className="space-y-2 text-[11px] leading-relaxed text-slate-300">
                  <div>
                    <span className="font-mono text-[10px] uppercase text-immerse-muted block">System</span>
                    Respiratory system
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase text-immerse-muted block">Primary Function</span>
                    Exchange of oxygen and carbon dioxide.
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase text-clinical block">
                      Nipah-Associated Clinical Information
                    </span>
                    Nipah disease can cause respiratory illness.
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase text-immerse-muted block">
                      Possible Reported Symptoms
                    </span>
                    Cough and difficulty breathing.
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-immerse-border space-y-2">
                <button
                  onClick={() => switchEnvWithFade('organ', selectedOrgan)}
                  className="w-full py-2 rounded bg-accent hover:bg-accent-hover text-white font-semibold text-xs"
                >
                  Enter {selectedOrgan === 'lungs' ? 'Lung' : 'Brain'} Environment
                </button>
              </div>
              <p className="text-[10px] text-immerse-muted leading-snug">
                Educational visualization — click to enter interactive organ playback.
              </p>
            </div>
          )}

          {/* LAYERS DRAWER (Human Anatomy) */}
          {showLayerDrawer && explorerMode === 'anatomy' && (
            <div className="fixed bottom-16 right-3 sm:right-5 z-30 w-60 rounded-xl bg-immerse-surface/95 border border-immerse-border p-3.5 shadow-2xl backdrop-blur space-y-2 text-xs">
              <div className="flex items-center justify-between pb-1.5 border-b border-immerse-border">
                <span className="font-mono uppercase text-[10px] text-immerse-muted">Anatomical Layers</span>
                <button onClick={() => setShowLayerDrawer(false)} className="text-immerse-muted hover:text-white">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {layerItems.map((item) => (
                <label key={item.key} className="flex items-center justify-between cursor-pointer py-0.5">
                  <span className="text-slate-200">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={layers[item.key]}
                    onChange={() => toggleLayer(item.key)}
                    className="accent-[#086B68] w-3.5 h-3.5"
                  />
                </label>
              ))}
              <div className="pt-2 border-t border-immerse-border grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setSelectedOrgan('brain')}
                  className="py-1.5 rounded bg-clinical/15 border border-clinical/30 text-[10px] text-slate-200 hover:bg-clinical/25"
                >
                  Focus Brain
                </button>
                <button
                  onClick={() => setSelectedOrgan('lungs')}
                  className="py-1.5 rounded bg-clinical/15 border border-clinical/30 text-[10px] text-slate-200 hover:bg-clinical/25"
                >
                  Focus Lungs
                </button>
              </div>
            </div>
          )}

          {/* BOTTOM CONTROLS: Persistent Scale Navigator + Camera Presets */}
          {explorerMode !== 'microscopic' && (
          <div className="fixed bottom-3 inset-x-3 z-30 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
            {/* Scale Navigator */}
            <div className="pointer-events-auto flex items-center bg-immerse-surface/95 border border-immerse-border rounded-lg p-1 backdrop-blur text-[11px] font-mono">
              {scales.map((sc) => (
                <button
                  key={sc.id}
                  onClick={() => setScaleLevel(sc.id)}
                  className={`px-2.5 py-1 rounded transition-colors ${
                    scaleLevel === sc.id
                      ? 'bg-accent text-white'
                      : 'text-immerse-muted hover:text-white'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>

            {/* Right camera & layer bar */}
            <div className="pointer-events-auto flex items-center gap-1.5 bg-immerse-surface/95 border border-immerse-border rounded-lg p-1 backdrop-blur text-[11px]">
              {explorerMode === 'anatomy' && (
                <>
                  {(['front', 'back', 'left', 'right'] as CameraPreset[]).map((p) => (
                    <button
                      key={p}
                      onClick={() => {
                        setSelectedOrgan(null);
                        triggerCameraPreset(p);
                      }}
                      className="hidden sm:inline-block px-2 py-1 rounded capitalize text-immerse-muted hover:text-white hover:bg-immerse-bg"
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      setSelectedOrgan(null);
                      resetZoom();
                      triggerCameraPreset('reset');
                    }}
                    className="px-2 py-1 rounded text-immerse-muted hover:text-white hover:bg-immerse-bg inline-flex items-center gap-1"
                    title="Reset View"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => setShowLayerDrawer(!showLayerDrawer)}
                    className={`px-2.5 py-1 rounded inline-flex items-center gap-1.5 ${
                      showLayerDrawer ? 'bg-accent text-white' : 'text-slate-200 hover:bg-immerse-bg'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Layers</span>
                  </button>
                </>
              )}
              <button
                onClick={() => toggleLayer('labels')}
                className={`px-2.5 py-1 rounded inline-flex items-center gap-1 ${
                  layers.labels ? 'bg-accent text-white' : 'text-immerse-muted hover:text-white'
                }`}
                title="Toggle text annotations"
              >
                <Eye className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Labels</span>
              </button>
            </div>
          </div>
          )}
        </>
      )}

      {/* Asset Status Transparency Modal */}
      {showAssetModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-immerse-surface border border-immerse-border rounded-xl p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-heading font-bold text-sm">3D Anatomical Asset Status</h3>
              <button onClick={() => setShowAssetModal(false)} className="text-immerse-muted hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-immerse-muted">
              BioScope automatically loads production CC-BY / CC-BY-SA GLB models when placed in
              <code className="text-[#8bc3c7] mx-1">frontend/public/models/</code>. Otherwise, built-in
              original sculpted reference geometry renders immediately without missing-screen crashes.
            </p>
            <div className="space-y-2">
              {Object.values(assetStatuses).map((a) => (
                <div key={a.id} className="p-2.5 rounded bg-immerse-bg border border-immerse-border">
                  <div className="flex justify-between font-medium">
                    <span>{a.label}</span>
                    <span className="font-mono text-[10px] text-[#8bc3c7]">
                      {a.status === 'loaded_glb' ? 'EXTERNAL GLB' : 'BUILT-IN REF'}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-immerse-muted mt-0.5">{a.expectedPath}</div>
                  <div className="text-[10px] text-slate-400 mt-1">{a.licenseNote}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VR Setup, Calibration, Controller, Diagnostics */}
      <VRSetupModal
        open={vrSetupOpen}
        onClose={() => setVrSetupOpen(false)}
        onStartStereoVR={handleStartStereoVR}
        onStartWebXR={handleStartWebXR}
        onOpenCalibration={() => setCalibrationOpen(true)}
        onOpenControllerSetup={() => setControllerSetupOpen(true)}
      />
      <ViewerCalibration open={calibrationOpen} onClose={() => setCalibrationOpen(false)} />
      <ControllerSetup open={controllerSetupOpen} onClose={() => setControllerSetupOpen(false)} />
      <VRDiagnostics />
    </div>
  );
};
