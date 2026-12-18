import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Check, FastForward, X } from 'lucide-react';
import { CanvasErrorBoundary } from '../three/CanvasErrorBoundary';

interface RNAHelixProps {
  active: boolean;
  complete: boolean;
}

/**
 * Generic educational SINGLE-STRANDED RNA helix visualization.
 * Scientifically aligned with Nipah virus being an RNA virus (Paramyxoviridae),
 * without depicting an actual Nipah genome or sequence.
 */
const RNAStrandMesh: React.FC<RNAHelixProps> = ({ active, complete }) => {
  const groupRef = useRef<THREE.Group>(null);
  const scannerRef = useRef<THREE.Mesh>(null);
  const baseMatsRef = useRef<(THREE.MeshStandardMaterial | null)[]>([]);

  const { backboneGeo, secondaryLoopGeo, bases } = useMemo(() => {
    const turns = 2.8;
    const height = 5.4;
    const radius = 0.88;
    const samples = 110;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const angle = t * Math.PI * 2 * turns;
      const y = (t - 0.5) * height;
      // Mild organic secondary-structure undulation typical of single-stranded RNA
      const wobble = 0.14 * Math.sin(t * Math.PI * 5.0);
      pts.push(
        new THREE.Vector3(
          Math.cos(angle) * (radius + wobble),
          y,
          Math.sin(angle) * (radius + wobble * 0.8),
        ),
      );
    }
    const backbone = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 140, 0.072, 12, false);

    // Subtle translucent ribose-phosphate rib halo for visual depth
    const loopPts = pts.map((p) => p.clone().multiplyScalar(1.06));
    const secLoop = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loopPts), 120, 0.018, 6, false);

    const baseCount = 28;
    const baseList = Array.from({ length: baseCount }).map((_, i) => {
      const t = (i + 0.5) / baseCount;
      const idx = Math.min(pts.length - 1, Math.floor(t * (pts.length - 1)));
      const p = pts[idx];
      // Point nucleotide stub gently inward/outward along strand normal
      const radial = new THREE.Vector3(-p.x, 0, -p.z).normalize();
      const isAccent = i % 6 === 2;
      const color = isAccent ? '#D89A38' : i % 3 === 0 ? '#4776C7' : i % 2 === 0 ? '#20A69B' : '#c6dce0';
      return {
        y: p.y,
        pos: p.clone(),
        dir: radial,
        tip: p.clone().addScaledVector(radial, 0.44),
        isAccent,
        color,
      };
    });

    return { backboneGeo: backbone, secondaryLoopGeo: secLoop, bases: baseList };
  }, []);

  const particles = useMemo(() => {
    const arr = new Float32Array(95 * 3);
    for (let i = 0; i < 95; i++) {
      arr[i * 3] = Math.sin(i * 12.7) * 4.0;
      arr[i * 3 + 1] = (i / 95 - 0.5) * 6.2;
      arr[i * 3 + 2] = Math.cos(i * 9.3) * 2.8 - 1.2;
    }
    return arr;
  }, []);

  useEffect(() => {
    return () => {
      backboneGeo.dispose();
      secondaryLoopGeo.dispose();
    };
  }, [backboneGeo, secondaryLoopGeo]);

  useFrame((state, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * (active && !complete ? 0.5 : 0.16);
    }
    const scanY = Math.sin(state.clock.elapsedTime * 1.1) * 2.35;
    if (scannerRef.current) {
      scannerRef.current.position.y = scanY;
      scannerRef.current.visible = active && !complete;
    }
    baseMatsRef.current.forEach((mat, i) => {
      if (!mat) return;
      const dist = Math.abs(bases[i].y - scanY);
      const hit = active && !complete && dist < 0.45 ? 1 - dist / 0.45 : 0;
      mat.emissiveIntensity = complete ? 0.12 : 0.08 + hit * 0.9;
    });
  });

  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  return (
    <group rotation={[0.08, 0, -0.18]}>
      <group ref={groupRef}>
        {/* Single-stranded RNA ribose-phosphate backbone */}
        <mesh geometry={backboneGeo}>
          <meshPhysicalMaterial
            color="#1c9790"
            roughness={0.32}
            metalness={0.18}
            clearcoat={0.32}
            clearcoatRoughness={0.35}
          />
        </mesh>

        {/* Subtle parallel optical rib */}
        <mesh geometry={secondaryLoopGeo}>
          <meshBasicMaterial color="#7ed0cd" transparent opacity={0.28} />
        </mesh>

        {/* Protruding generic nucleotide base stubs & spheres */}
        {bases.map((b, i) => {
          const mid = b.pos.clone().addScaledVector(b.dir, 0.22);
          const quat = new THREE.Quaternion().setFromUnitVectors(up, b.dir);
          return (
            <group key={`rna-b-${i}`}>
              <mesh position={mid} quaternion={quat}>
                <cylinderGeometry args={[0.026, 0.026, 0.44, 8]} />
                <meshStandardMaterial color="#8eb8bc" roughness={0.42} />
              </mesh>
              <mesh position={b.tip}>
                <sphereGeometry args={[b.isAccent ? 0.115 : 0.092, 14, 12]} />
                <meshPhysicalMaterial
                  ref={(el) => {
                    baseMatsRef.current[i] = el;
                  }}
                  color={b.color}
                  emissive={b.isAccent ? '#D89A38' : '#20A69B'}
                  emissiveIntensity={0.08}
                  roughness={0.34}
                  clearcoat={0.25}
                />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Moving translucent scanning ring */}
      <mesh ref={scannerRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.12, 1.38, 56]} />
        <meshBasicMaterial color="#20A69B" transparent opacity={0.5} side={THREE.DoubleSide} />
      </mesh>

      {/* Depth-aware particles */}
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={95} array={particles} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial size={0.044} color="#7ebdb8" transparent opacity={0.4} sizeAttenuation />
      </points>
    </group>
  );
};

// Fictional teaching symbols — NEVER displays real uploaded sequences
const FICTIONAL_STREAMS = [
  'EDU_A  [●] [●] [●] [◆] [●] [●]  (CONSERVED)',
  'EDU_B  [●] [●] [▲] [◆] [●] [●]  (VARIED)',
  'EDU_C  [●] [●] [●] [◆] [▲] [●]  (VARIED)',
  'EDU_D  [●] [●] [●] [◆] [●] [●]  (CONSERVED)',
  'EDU_E  [●] [●] [◆] [◆] [●] [●]  (VARIED)',
  'EDU_F  [●] [●] [●] [◆] [●] [●]  (CONSERVED)',
];

interface DNAProcessingPanelProps {
  isProcessing: boolean;
  isComplete: boolean;
  canSkip: boolean;
  statusMessage: string;
  onSkip: () => void;
  onCancel: () => void;
}

export const DNAProcessingPanel: React.FC<DNAProcessingPanelProps> = ({
  isProcessing,
  isComplete,
  canSkip,
  statusMessage,
  onSkip,
  onCancel,
}) => {
  const [cursorRow, setCursorRow] = useState(0);

  useEffect(() => {
    if (!isProcessing || isComplete) return;
    const id = window.setInterval(() => {
      setCursorRow((r) => (r + 1) % FICTIONAL_STREAMS.length);
    }, 640);
    return () => window.clearInterval(id);
  }, [isProcessing, isComplete]);

  return (
    <section
      className="rounded-xl bg-[#08171F] border border-[#1a3340] text-slate-100 overflow-hidden grid lg:grid-cols-12 shadow-xl"
      aria-label="Illustrative 3D RNA molecular visualization"
    >
      {/* 3D Single-Stranded RNA Viewport */}
      <div className="lg:col-span-6 h-[290px] sm:h-[340px] relative bg-gradient-to-b from-[#0b1f29] to-[#061218]">
        <CanvasErrorBoundary>
          <Canvas
            dpr={[1, 1.5]}
            camera={{ position: [0, 0, 5.9], fov: 40 }}
            gl={{ antialias: true, powerPreference: 'high-performance' }}
          >
            <color attach="background" args={['#08171F']} />
            <hemisphereLight args={['#d8eef0', '#0c2229', 0.9]} />
            <directionalLight position={[5, 6, 5]} intensity={1.75} color="#ffffff" />
            <directionalLight position={[-4, -2, -4]} intensity={0.95} color="#20A69B" />
            <RNAStrandMesh active={isProcessing} complete={isComplete} />
          </Canvas>
        </CanvasErrorBoundary>
        <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between text-[10px] font-mono text-[#88a8b2] pointer-events-none">
          <span>ILLUSTRATIVE RNA MODEL · GENERIC EDUCATION</span>
          <span className="hidden sm:inline">NiV IS AN RNA VIRUS</span>
        </div>
      </div>

      {/* Concentric Circular Loader + Fictional Pattern Matrix */}
      <div className="lg:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-5 border-t lg:border-t-0 lg:border-l border-[#1a3340]">
        <div className="flex flex-col sm:flex-row items-center gap-5">
          {/* Concentric Circular Indicator (NO countdown, NO timer, NO fake %) */}
          <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
            <svg
              viewBox="0 0 100 100"
              className={`w-24 h-24 ${isProcessing && !isComplete ? 'animate-spin' : ''}`}
              style={{ animationDuration: '4.5s' }}
              aria-hidden="true"
            >
              <circle cx="50" cy="50" r="44" fill="none" stroke="#183440" strokeWidth="2" />
              <circle
                cx="50"
                cy="50"
                r="38"
                fill="none"
                stroke="#20A69B"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={isComplete ? '239 0' : '64 175'}
              />
              <circle
                cx="50"
                cy="50"
                r="30"
                fill="none"
                stroke="#4776C7"
                strokeWidth="1.5"
                strokeDasharray="4 6"
                opacity="0.7"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              {isComplete ? (
                <Check className="w-6 h-6 text-[#20A69B]" />
              ) : (
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#9ad5d0]">
                  {isProcessing ? 'Analyzing' : 'Ready'}
                </span>
              )}
            </div>
          </div>

          <div className="flex-1 text-center sm:text-left space-y-1.5 min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-widest text-[#20A69B]">
              {isComplete ? 'Analysis Complete' : isProcessing ? 'Preparing Workspace' : 'Educational RNA Model'}
            </div>
            <h3 className="font-heading font-semibold text-base text-white">
              {isComplete ? 'Scientific Workspace Ready' : statusMessage}
            </h3>
            <p className="text-[11px] text-[#88a8b2] leading-relaxed">
              Generic single-stranded RNA illustration created for educational context. No real
              uploaded pathogen sequences are rendered or sent externally.
            </p>
          </div>
        </div>

        {/* Fictional Pattern Display */}
        <div className="rounded-lg bg-[#051016] border border-[#162d38] p-3 font-mono text-[11px] leading-relaxed overflow-hidden">
          <div className="text-[9px] uppercase tracking-wider text-[#628590] mb-1.5 flex justify-between">
            <span>Fictional Teaching Pattern Matrix</span>
            <span>Not uploaded data</span>
          </div>
          <div className="space-y-0.5 select-none">
            {FICTIONAL_STREAMS.map((line, idx) => {
              const highlighted = isProcessing && !isComplete && cursorRow === idx;
              return (
                <div
                  key={line}
                  className={`px-2 py-0.5 rounded transition-colors duration-300 truncate ${
                    highlighted ? 'bg-[#0B716D]/35 text-[#dff4ee]' : 'text-[#5b7c87]'
                  }`}
                >
                  {line}
                </div>
              );
            })}
          </div>
        </div>

        {isProcessing && !isComplete && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {canSkip && (
              <button
                type="button"
                onClick={onSkip}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0B716D] hover:bg-[#075451] text-white text-xs font-medium transition-colors"
              >
                <FastForward className="w-3.5 h-3.5" />
                Skip Animation
              </button>
            )}
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#2a4a58] text-[#9eb8c0] hover:text-white text-xs font-medium transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
