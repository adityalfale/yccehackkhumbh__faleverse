import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { makeFictionalParticleCore, makeWBCGeometry } from './microGeometries';
import { EducationalVignettes, FictionalParticle, RoundedAntibody, VignetteSpec } from './EducationalVignettes';
import { MICRO_OBJECT_INFO, MicroSelectedObject, useMicroStore } from '../../stores/useMicroStore';

interface CellularEnvironmentSceneProps {
  quality: 'low' | 'medium' | 'high';
  isPlaying: boolean;
  playbackSpeed: number;
  replayTick: number;
  selectedId: string | null;
  labelsVisible: boolean;
  onSelectObject: (obj: MicroSelectedObject) => void;
}

const CELL_VIGNETTES: VignetteSpec[] = [
  { id: 'cv-front', anchor: [0.0, 0.15, -3.7], phaseOffset: 0.3, rot: [0.08, 0.1, 0], scale: 1.06, isPrimary: true },
  { id: 'cv-left', anchor: [-4.5, 0.4, -1.6], phaseOffset: 0.65, rot: [0, 1.15, 0.08], scale: 0.95 },
  { id: 'cv-right', anchor: [4.3, -0.5, -0.6], phaseOffset: 0.15, rot: [0.1, -1.25, -0.05], scale: 0.95 },
  { id: 'cv-back', anchor: [0.3, 0.3, 4.9], phaseOffset: 0.48, rot: [0, Math.PI, 0.05], scale: 1.0 },
  { id: 'cv-below', anchor: [-0.9, -3.0, -2.1], phaseOffset: 0.82, rot: [-0.4, 0.35, 0], scale: 0.88 },
];

export const CellularEnvironmentScene: React.FC<CellularEnvironmentSceneProps> = ({
  quality,
  isPlaying,
  playbackSpeed,
  replayTick,
  selectedId,
  labelsVisible,
  onSelectObject,
}) => {
  const cellCount = quality === 'low' ? 8 : quality === 'medium' ? 10 : 12;
  const virusCount = quality === 'low' ? 10 : quality === 'medium' ? 14 : 18;
  const antibodyCount = quality === 'low' ? 16 : quality === 'medium' ? 22 : 28;
  const dustCount = quality === 'low' ? 55 : quality === 'medium' ? 80 : 105;
  const maxExtraParticles = 18;

  const extraParticleCount = useMicroStore((s) => s.extraParticleCount);
  const removedAntibodyCount = useMicroStore((s) => s.removedAntibodyCount);
  const setBaseCounts = useMicroStore((s) => s.setBaseCounts);
  const registerInteractionOutcome = useMicroStore((s) => s.registerInteractionOutcome);

  useEffect(() => {
    setBaseCounts(virusCount, antibodyCount);
  }, [virusCount, antibodyCount, setBaseCounts]);

  const cellGeo = useMemo(() => makeWBCGeometry(1.15, 19), []);
  const viralCoreGeo = useMemo(() => makeFictionalParticleCore(0.21), []);

  useEffect(() => {
    return () => {
      cellGeo.dispose();
      viralCoreGeo.dispose();
    };
  }, [cellGeo, viralCoreGeo]);

  // Multi-depth 360-degree illustrative eukaryotic cells (foreground, mid, background)
  const cellSeeds = useMemo(
    () =>
      [
        { pos: [-4.8, -0.8, -6.5], s: 1.1, tint: '#5587a3', phase: 0.2 },
        { pos: [4.6, 1.4, -7.2], s: 1.25, tint: '#6f7ca8', phase: 1.1 },
        { pos: [-6.4, 2.2, 0.8], s: 1.35, tint: '#4e8a92', phase: 2.0 },
        { pos: [6.2, -1.6, 1.5], s: 1.18, tint: '#6e769e', phase: 2.9 },
        { pos: [-3.8, 0.5, 6.8], s: 1.22, tint: '#4e8199', phase: 3.7 },
        { pos: [3.9, 1.8, 6.4], s: 1.15, tint: '#797aa3', phase: 4.4 },
        { pos: [0.0, -4.6, 0.5], s: 1.4, tint: '#467a8a', phase: 5.1 },
        { pos: [-1.4, 4.8, -1.8], s: 1.3, tint: '#6876a1', phase: 0.8 },
        { pos: [2.8, -3.4, -6.2], s: 1.0, tint: '#538a8e', phase: 1.7 },
        { pos: [-4.2, -3.2, 5.2], s: 1.15, tint: '#69799e', phase: 2.5 },
        { pos: [7.8, 3.8, -5.8], s: 1.6, tint: '#436e82', phase: 3.3 },
        { pos: [-8.2, -2.5, -5.0], s: 1.55, tint: '#56698e', phase: 4.0 },
      ].slice(0, cellCount) as { pos: [number, number, number]; s: number; tint: string; phase: number }[],
    [cellCount],
  );

  const freeParticles = useMemo(
    () =>
      Array.from({ length: virusCount + maxExtraParticles }).map((_, i) => {
        const theta = i * 2.39996 + 0.4;
        const phi = Math.acos(1 - ((i + 0.5) / (virusCount + maxExtraParticles)) * 2);
        const r = 3.0 + (i % 5) * 1.1;
        return {
          pos: [r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) * 0.8, r * Math.sin(phi) * Math.sin(theta)] as [number, number, number],
          speed: 0.2 + (i % 5) * 0.06,
          phase: i * 0.9,
          scale: 0.7 + (i % 3) * 0.14,
        };
      }),
    [virusCount, maxExtraParticles],
  );

  const freeAntibodies = useMemo(
    () =>
      Array.from({ length: antibodyCount }).map((_, i) => {
        const theta = i * 2.39996 + 1.1;
        const phi = Math.acos(1 - ((i + 0.5) / antibodyCount) * 2);
        const r = 2.8 + (i % 6) * 0.95;
        return {
          pos: [r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) * 0.85, r * Math.sin(phi) * Math.sin(theta)] as [number, number, number],
          speed: 0.24 + (i % 4) * 0.08,
          phase: i * 1.05,
          scale: 0.64 + (i % 3) * 0.12,
        };
      }),
    [antibodyCount],
  );

  const dustSeeds = useMemo(
    () =>
      Array.from({ length: dustCount }).map((_, i) => {
        const theta = i * 2.39996;
        const phi = Math.acos(1 - ((i + 0.5) / dustCount) * 2);
        const r = 2.4 + (i % 8) * 1.1;
        return {
          pos: new THREE.Vector3(
            r * Math.sin(phi) * Math.cos(theta),
            r * Math.cos(phi),
            r * Math.sin(phi) * Math.sin(theta),
          ),
          s: 0.02 + (i % 4) * 0.012,
        };
      }),
    [dustCount],
  );

  const cellRefs = useRef<(THREE.Group | null)[]>([]);
  const partRefs = useRef<(THREE.Group | null)[]>([]);
  const abRefs = useRef<(THREE.Group | null)[]>([]);
  const dustRef = useRef<THREE.InstancedMesh>(null);
  const tRef = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  React.useLayoutEffect(() => {
    if (!dustRef.current) return;
    dustSeeds.forEach((d, i) => {
      dummy.position.copy(d.pos);
      dummy.scale.setScalar(d.s);
      dummy.updateMatrix();
      dustRef.current!.setMatrixAt(i, dummy.matrix);
    });
    dustRef.current.instanceMatrix.needsUpdate = true;
  }, [dustSeeds, dummy]);

  useFrame((_, delta) => {
    if (isPlaying) {
      tRef.current += Math.min(0.1, delta) * playbackSpeed;
    }
    const t = tRef.current;

    cellRefs.current.forEach((grp, i) => {
      if (!grp) return;
      const sd = cellSeeds[i];
      grp.position.y = sd.pos[1] + Math.sin(t * 0.4 + sd.phase) * 0.2;
      grp.rotation.y = sd.phase + Math.sin(t * 0.14 + sd.phase) * 0.22;
      const b = 1 + Math.sin(t * 0.9 + sd.phase) * 0.024;
      grp.scale.setScalar(sd.s * b);
    });

    partRefs.current.forEach((grp, i) => {
      if (!grp) return;
      const sd = freeParticles[i];
      grp.position.set(
        sd.pos[0] + Math.sin(t * sd.speed + sd.phase) * 0.35,
        sd.pos[1] + Math.cos(t * sd.speed * 0.85 + sd.phase) * 0.28,
        sd.pos[2] + Math.sin(t * sd.speed * 0.7 + sd.phase) * 0.32,
      );
      grp.rotation.set(t * 0.22 + sd.phase, t * 0.28 + sd.phase, 0);
    });

    abRefs.current.forEach((grp, i) => {
      if (!grp) return;
      const sd = freeAntibodies[i];
      grp.position.set(
        sd.pos[0] + Math.cos(t * sd.speed + sd.phase) * 0.3,
        sd.pos[1] + Math.sin(t * sd.speed * 0.85 + sd.phase) * 0.28,
        sd.pos[2] + Math.cos(t * sd.speed * 0.65 + sd.phase) * 0.3,
      );
      grp.rotation.set(Math.sin(t * 0.2 + sd.phase) * 0.26, t * 0.24 + sd.phase, 0);
    });
  });

  const pick = (key: string, id: string, pos?: [number, number, number]) => {
    const meta = MICRO_OBJECT_INFO[key];
    onSelectObject({ id, ...meta, focusPos: pos });
  };

  return (
    <group>
      <color attach="background" args={['#0d1c28']} />
      <fog attach="fog" args={['#0d1c28', 11, 28]} />
      <hemisphereLight args={['#a9c8e0', '#122230', 0.95]} />
      <directionalLight position={[8, 12, 8]} intensity={1.25} color="#eaf4f7" />
      <directionalLight position={[-10, -4, -6]} intensity={0.8} color="#7690b8" />
      <pointLight position={[0, 1.8, -3.2]} intensity={0.85} distance={16} decay={2} color="#8ed4cf" />

      {/* Distant organic cellular enclosure sky */}
      <mesh>
        <sphereGeometry args={[28, 24, 18]} />
        <meshBasicMaterial color="#102231" side={THREE.BackSide} />
      </mesh>

      {/* Large Multi-Depth Illustrative Cells with Translucent Membranes & Nuclei */}
      {cellSeeds.map((sd, i) => (
        <group
          key={`cell-${i}`}
          ref={(el) => {
            cellRefs.current[i] = el;
          }}
          position={sd.pos}
          scale={sd.s}
        >
          {/* Outer Cell Membrane */}
          <mesh
            geometry={cellGeo}
            userData={{ interactiveId: `cm-${i}`, interactiveName: 'Cell Membrane' }}
            onClick={(e) => {
              e.stopPropagation();
              pick('cell_membrane', `cm-${i}`, sd.pos);
            }}
          >
            <meshPhysicalMaterial
              color={sd.tint}
              transparent
              opacity={0.42}
              roughness={0.36}
              clearcoat={0.28}
              depthWrite={false}
              emissive={selectedId === `cm-${i}` ? '#20A69B' : '#000000'}
              emissiveIntensity={selectedId === `cm-${i}` ? 0.35 : 0}
            />
          </mesh>
          {/* Inner Nucleus */}
          <mesh
            position={[0.1, 0.06, -0.08]}
            userData={{ interactiveId: `cn-${i}`, interactiveName: 'Cell Nucleus' }}
            onClick={(e) => {
              e.stopPropagation();
              pick('cell_nucleus', `cn-${i}`, sd.pos);
            }}
          >
            <icosahedronGeometry args={[0.42, 2]} />
            <meshStandardMaterial
              color="#7f71a6"
              roughness={0.5}
              emissive={selectedId === `cn-${i}` ? '#7068BC' : '#000000'}
              emissiveIntensity={selectedId === `cn-${i}` ? 0.38 : 0}
            />
          </mesh>
        </group>
      ))}

      {/* Free-floating Fictional Viral Particles */}
      {freeParticles.map((sd, i) => (
        <group
          key={`cfv-${i}`}
          ref={(el) => {
            partRefs.current[i] = el;
          }}
          visible={i < virusCount + extraParticleCount}
          position={sd.pos}
          scale={sd.scale}
          userData={{ interactiveId: `cvp-${i}`, interactiveName: 'Viral Particle (Fictional)' }}
          onClick={(e) => {
            e.stopPropagation();
            pick('viral_particle', `cvp-${i}`, sd.pos);
          }}
        >
          <FictionalParticle coreGeo={viralCoreGeo} highlight={selectedId === `cvp-${i}`} />
        </group>
      ))}

      {/* Free-floating Generic Y-Shaped Antibodies */}
      {freeAntibodies.map((sd, i) => (
        <group
          key={`cab-${i}`}
          ref={(el) => {
            abRefs.current[i] = el;
          }}
          visible={i < Math.max(0, antibodyCount - removedAntibodyCount)}
          position={sd.pos}
          scale={sd.scale}
          userData={{ interactiveId: `cab-${i}`, interactiveName: 'Antibody (Generic)' }}
          onClick={(e) => {
            e.stopPropagation();
            pick('antibody', `cab-${i}`, sd.pos);
          }}
        >
          <RoundedAntibody color="#88b8de" tipColor="#d8e9ec" highlight={selectedId === `cab-${i}`} />
        </group>
      ))}

      {/* Multiple Simultaneously Active Antibody Recognition Vignettes */}
      <EducationalVignettes
        specs={CELL_VIGNETTES}
        isPlaying={isPlaying}
        playbackSpeed={playbackSpeed}
        replayTick={replayTick}
        selectedId={selectedId}
        showLabels={labelsVisible}
        onSelect={(id, pos) => pick('interaction', id, pos)}
        onInteractionComplete={registerInteractionOutcome}
      />

      {/* Lightweight Suspended Particles */}
      <instancedMesh ref={dustRef} args={[undefined, undefined, dustCount]}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#9fc4db" transparent opacity={0.38} roughness={0.68} />
      </instancedMesh>
    </group>
  );
};
