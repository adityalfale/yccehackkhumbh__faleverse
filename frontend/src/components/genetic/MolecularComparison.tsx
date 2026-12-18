import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  RotateCcw,
  Pause,
  Play,
  Link2,
  Link2Off,
  Maximize2,
  Minimize2,
  Eye,
  Sparkles,
} from 'lucide-react';
import { WorldSpaceAnnotation } from '../../three/AnnotationSystem';
import { CanvasErrorBoundary } from '../three/CanvasErrorBoundary';

interface SharedCamState {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  version: number;
}

const CameraSyncRig: React.FC<{
  syncEnabled: boolean;
  side: 'left' | 'right';
  sharedRef: React.MutableRefObject<SharedCamState>;
  resetTick: number;
}> = ({ syncEnabled, side, sharedRef, resetTick }) => {
  const { camera } = useThree();
  const lastVerRef = useRef(0);

  useEffect(() => {
    camera.position.set(0, 0.3, 4.3);
    camera.lookAt(0, 0, 0);
  }, [resetTick, camera]);

  useFrame(() => {
    if (!syncEnabled) return;
    if (side === 'left') {
      sharedRef.current.pos.copy(camera.position);
      sharedRef.current.quat.copy(camera.quaternion);
      sharedRef.current.version += 1;
    } else if (sharedRef.current.version !== lastVerRef.current) {
      camera.position.copy(sharedRef.current.pos);
      camera.quaternion.copy(sharedRef.current.quat);
      lastVerRef.current = sharedRef.current.version;
    }
  });

  return null;
};

const FictionalMolecule: React.FC<{
  modified: boolean;
  highlightDiff: boolean;
  autoRotate: boolean;
  paused: boolean;
  showLabels: boolean;
  replayTick: number;
}> = ({ modified, highlightDiff, autoRotate, paused, showLabels, replayTick }) => {
  const groupRef = useRef<THREE.Group>(null);
  const diffRef = useRef<THREE.Mesh>(null);
  const tRef = useRef(0);

  useEffect(() => {
    if (groupRef.current) groupRef.current.rotation.set(0, 0, 0);
    tRef.current = 0;
  }, [replayTick]);

  const { mainRibbon, altLoop, baseSpheres } = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 56; i++) {
      const t = i / 56;
      const a = t * Math.PI * 4.5;
      pts.push(
        new THREE.Vector3(
          Math.cos(a) * (0.72 + Math.sin(t * Math.PI * 2) * 0.25),
          (t - 0.5) * 2.15,
          Math.sin(a) * (0.65 + Math.cos(t * Math.PI * 2) * 0.22),
        ),
      );
    }
    const ribbon = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 72, 0.088, 12, false);

    // Distinct fictional loop modification shown ONLY on the Modified illustration
    const loopPts = modified
      ? [
          new THREE.Vector3(0.45, 0.12, 0.42),
          new THREE.Vector3(1.18, 0.45, 0.52),
          new THREE.Vector3(1.32, 0.02, -0.05),
          new THREE.Vector3(0.92, -0.35, -0.35),
          new THREE.Vector3(0.48, -0.18, 0.12),
        ]
      : [
          new THREE.Vector3(0.45, 0.12, 0.42),
          new THREE.Vector3(0.68, 0.24, 0.28),
          new THREE.Vector3(0.62, -0.04, 0.08),
          new THREE.Vector3(0.48, -0.18, 0.12),
        ];
    const loop = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loopPts), 36, modified ? 0.11 : 0.088, 12, false);

    const spheres = [0.1, 0.28, 0.52, 0.72, 0.88].map((t) => pts[Math.floor(t * (pts.length - 1))]);
    return { mainRibbon: ribbon, altLoop: loop, baseSpheres: spheres };
  }, [modified]);

  useEffect(() => {
    return () => {
      mainRibbon.dispose();
      altLoop.dispose();
    };
  }, [mainRibbon, altLoop]);

  useFrame((_, delta) => {
    if (paused) return;
    tRef.current += delta;
    if (groupRef.current && autoRotate) {
      groupRef.current.rotation.y += delta * 0.28;
    }
    if (diffRef.current && modified && highlightDiff) {
      const mat = diffRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.25 + ((Math.sin(tRef.current * 2.4) + 1) * 0.5) * 0.42;
    }
  });

  const diffColor = modified && highlightDiff ? '#D89A38' : '#20A69B';

  return (
    <group ref={groupRef}>
      {/* Unchanged conserved ribbon (consistent teal in both viewers) */}
      <mesh geometry={mainRibbon}>
        <meshPhysicalMaterial color="#188c86" roughness={0.34} metalness={0.14} clearcoat={0.28} />
      </mesh>
      {baseSpheres.map((p, i) => (
        <mesh key={`ms-${i}`} position={p}>
          <sphereGeometry args={[0.14, 16, 14]} />
          <meshStandardMaterial color={i % 2 === 0 ? '#a8dbd6' : '#4776C7'} roughness={0.38} />
        </mesh>
      ))}

      {/* Illustrative loop region */}
      <mesh ref={diffRef} geometry={altLoop}>
        <meshPhysicalMaterial
          color={diffColor}
          emissive={modified && highlightDiff ? '#D89A38' : '#000000'}
          emissiveIntensity={modified && highlightDiff ? 0.35 : 0}
          roughness={0.32}
          clearcoat={0.35}
        />
      </mesh>
      {modified && (
        <mesh position={[1.18, 0.36, 0.42]}>
          <sphereGeometry args={[0.18, 18, 16]} />
          <meshStandardMaterial
            color={highlightDiff ? '#D89A38' : '#20A69B'}
            emissive={highlightDiff ? '#D89A38' : '#000000'}
            emissiveIntensity={highlightDiff ? 0.3 : 0}
            roughness={0.34}
          />
        </mesh>
      )}

      {showLabels && (
        <WorldSpaceAnnotation
          title={modified ? 'Illustrative Difference' : 'Reference Fold'}
          subtitle="Fictional Teaching Model"
          lines={
            modified
              ? ['Modified fictional loop (Amber).', 'Not derived from uploaded dataset.']
              : ['Baseline fictional reference fold', '(Teal) for visual comparison.']
          }
          anchor={modified ? [1.18, 0.36, 0.42] : [0.6, 0.16, 0.25]}
          offset={[-0.95, 0.85, 0.2]}
          accent={modified ? '#D89A38' : '#20A69B'}
        />
      )}
    </group>
  );
};

export const MolecularComparison: React.FC = () => {
  const [syncEnabled, setSyncEnabled] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [paused, setPaused] = useState(false);
  const [highlightDiff, setHighlightDiff] = useState(true);
  const [showLabels, setShowLabels] = useState(false);
  const [resetTick, setResetTick] = useState(0);
  const [replayTick, setReplayTick] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const sharedCamRef = useRef<SharedCamState>({
    pos: new THREE.Vector3(0, 0.3, 4.3),
    quat: new THREE.Quaternion(),
    version: 0,
  });

  const panelContent = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-heading font-bold text-lg text-[#172B34]">Molecular Comparison</h3>
          <p className="text-xs text-[#71818B] mt-0.5">
            Explore an illustrative example of molecular variation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => setSyncEnabled((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border font-medium transition-colors ${
              syncEnabled
                ? 'border-[#0B716D] bg-[#DDF4EE] text-[#075451]'
                : 'border-[#E1E7EA] bg-white text-[#71818B]'
            }`}
          >
            {syncEnabled ? <Link2 className="w-3.5 h-3.5" /> : <Link2Off className="w-3.5 h-3.5" />}
            Sync
          </button>
          <button
            type="button"
            onClick={() => setHighlightDiff((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border font-medium transition-colors ${
              highlightDiff
                ? 'border-[#D89A38] bg-[#FEF6E6] text-[#9A6A16]'
                : 'border-[#E1E7EA] bg-white text-[#71818B]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Highlight
          </button>
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className="px-2.5 py-1.5 rounded-md border border-[#E1E7EA] bg-white text-[#172B34] hover:border-[#0B716D]/50 font-medium"
          >
            {autoRotate ? 'Auto-spin On' : 'Auto-spin Off'}
          </button>
          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            aria-label="Toggle labels"
            className={`p-1.5 rounded-md border ${
              showLabels ? 'border-[#0B716D] bg-[#DDF4EE] text-[#075451]' : 'border-[#E1E7EA] bg-white text-[#71818B]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPaused((v) => !v)}
            aria-label={paused ? 'Resume' : 'Pause'}
            className="p-1.5 rounded-md border border-[#E1E7EA] bg-white text-[#172B34] hover:border-[#0B716D]/50"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setResetTick((t) => t + 1);
              setReplayTick((t) => t + 1);
              setHighlightDiff(true);
              setShowLabels(true);
              setPaused(false);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#0B716D] bg-[#DDF4EE] text-[#075451] hover:bg-[#c8ede3] font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Replay Comparison
          </button>
          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="p-1.5 rounded-md border border-[#E1E7EA] bg-white text-[#172B34] hover:border-[#0B716D]/50"
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Two equal side-by-side 3D viewers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className={`rounded-xl overflow-hidden bg-[#08171F] border border-[#1a3340] relative ${fullscreen ? 'h-[62vh]' : 'h-[300px]'}`}>
          <div className="absolute top-3 left-3.5 z-10 pointer-events-none">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#20A69B]">Before</div>
            <div className="font-heading font-semibold text-xs text-white">Reference Illustration</div>
          </div>
          <CanvasErrorBoundary>
            <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0.3, 4.3], fov: 40 }}>
              <color attach="background" args={['#08171F']} />
              <hemisphereLight args={['#dceff0', '#0c2229', 0.9]} />
              <directionalLight position={[5, 5, 5]} intensity={1.6} />
              <directionalLight position={[-4, -2, -3]} intensity={0.8} color="#20A69B" />
              <FictionalMolecule
                modified={false}
                highlightDiff={highlightDiff}
                autoRotate={autoRotate}
                paused={paused}
                showLabels={showLabels}
                replayTick={replayTick}
              />
              <OrbitControls enablePan={false} enableDamping minDistance={2.2} maxDistance={7} />
              <CameraSyncRig syncEnabled={syncEnabled} side="left" sharedRef={sharedCamRef} resetTick={resetTick} />
            </Canvas>
          </CanvasErrorBoundary>
        </div>

        <div className={`rounded-xl overflow-hidden bg-[#08171F] border border-[#1a3340] relative ${fullscreen ? 'h-[62vh]' : 'h-[300px]'}`}>
          <div className="absolute top-3 left-3.5 z-10 pointer-events-none">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#D89A38]">After</div>
            <div className="font-heading font-semibold text-xs text-white">Modified Illustration</div>
          </div>
          <CanvasErrorBoundary>
            <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0.3, 4.3], fov: 40 }}>
              <color attach="background" args={['#08171F']} />
              <hemisphereLight args={['#dceff0', '#0c2229', 0.9]} />
              <directionalLight position={[5, 5, 5]} intensity={1.6} />
              <directionalLight position={[-4, -2, -3]} intensity={0.8} color="#D89A38" />
              <FictionalMolecule
                modified
                highlightDiff={highlightDiff}
                autoRotate={autoRotate}
                paused={paused}
                showLabels={showLabels}
                replayTick={replayTick}
              />
              <OrbitControls enablePan={false} enableDamping minDistance={2.2} maxDistance={7} />
              <CameraSyncRig syncEnabled={syncEnabled} side="right" sharedRef={sharedCamRef} resetTick={resetTick} />
            </Canvas>
          </CanvasErrorBoundary>
        </div>
      </div>

      {/* Legend & Caption */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#71818B] pt-1">
        <div className="flex items-center gap-4 font-mono">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#20A69B]" />
            Reference illustration — Teal
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D89A38]" />
            Illustrative difference — Amber
          </span>
        </div>
        <span>
          Illustrative molecular comparison. No mutation-specific structural prediction has been performed.
        </span>
      </div>
    </div>
  );

  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm p-4 sm:p-8 overflow-y-auto flex items-center">
        <div className="w-full max-w-6xl mx-auto bg-white rounded-xl border border-[#E1E7EA] p-6 shadow-2xl">
          {panelContent}
        </div>
      </div>
    );
  }

  return (
    <section id="ga-compare" className="rounded-xl bg-white border border-[#E1E7EA] p-5 scroll-mt-20">
      {panelContent}
    </section>
  );
};
