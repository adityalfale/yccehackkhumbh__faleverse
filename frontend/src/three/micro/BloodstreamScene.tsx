import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  makeCurvedVesselGeometry,
  makeFictionalParticleCore,
  makeRBCGeometry,
  makeVesselTexture,
  makeWBCGeometry,
} from './microGeometries';
import { EducationalVignettes, FictionalParticle, RoundedAntibody, VignetteSpec } from './EducationalVignettes';
import { MICRO_OBJECT_INFO, MicroSelectedObject, useMicroStore } from '../../stores/useMicroStore';

interface BloodstreamSceneProps {
  quality: 'low' | 'medium' | 'high';
  isPlaying: boolean;
  playbackSpeed: number;
  replayTick: number;
  selectedId: string | null;
  labelsVisible: boolean;
  onSelectObject: (obj: MicroSelectedObject) => void;
}

const BLOOD_VIGNETTES: VignetteSpec[] = [
  // Primary interaction right in front of initial viewing direction!
  { id: 'bv-front', anchor: [0.05, 0.12, -3.9], phaseOffset: 0.25, rot: [0.05, 0.12, 0], scale: 1.08, isPrimary: true },
  { id: 'bv-right', anchor: [4.2, 0.6, -1.2], phaseOffset: 0.56, rot: [0, -1.2, 0.1], scale: 0.96 },
  { id: 'bv-left', anchor: [-4.4, -0.5, -0.8], phaseOffset: 0.78, rot: [0, 1.35, -0.08], scale: 0.98 },
  { id: 'bv-back', anchor: [-0.4, 0.4, 4.6], phaseOffset: 0.12, rot: [0.1, Math.PI - 0.15, 0], scale: 1.0 },
  { id: 'bv-up', anchor: [0.8, 3.6, -2.5], phaseOffset: 0.42, rot: [0.55, -0.3, 0], scale: 0.88 },
];

export const BloodstreamScene: React.FC<BloodstreamSceneProps> = ({
  quality,
  isPlaying,
  playbackSpeed,
  replayTick,
  selectedId,
  labelsVisible,
  onSelectObject,
}) => {
  const rbcCount = quality === 'low' ? 28 : quality === 'medium' ? 38 : 45;
  const wbcCount = quality === 'low' ? 3 : quality === 'medium' ? 4 : 5;
  const virusCount = quality === 'low' ? 10 : quality === 'medium' ? 14 : 18;
  const antibodyCount = quality === 'low' ? 16 : quality === 'medium' ? 22 : 28;
  const dustCount = quality === 'low' ? 65 : quality === 'medium' ? 100 : 125;
  const maxExtraParticles = 18;

  const extraParticleCount = useMicroStore((s) => s.extraParticleCount);
  const removedAntibodyCount = useMicroStore((s) => s.removedAntibodyCount);
  const setBaseCounts = useMicroStore((s) => s.setBaseCounts);
  const registerInteractionOutcome = useMicroStore((s) => s.registerInteractionOutcome);

  useEffect(() => {
    setBaseCounts(virusCount, antibodyCount);
  }, [virusCount, antibodyCount, setBaseCounts]);

  const vesselGeo = useMemo(() => makeCurvedVesselGeometry(), []);
  const vesselTex = useMemo(() => makeVesselTexture(), []);
  const rbcGeo = useMemo(() => makeRBCGeometry(0.44), []);
  const wbcGeo = useMemo(() => makeWBCGeometry(0.62, 11), []);
  const viralCoreGeo = useMemo(() => makeFictionalParticleCore(0.21), []);

  useEffect(() => {
    return () => {
      vesselGeo.dispose();
      vesselTex.map.dispose();
      vesselTex.bumpMap.dispose();
      rbcGeo.dispose();
      wbcGeo.dispose();
      viralCoreGeo.dispose();
    };
  }, [vesselGeo, vesselTex, rbcGeo, wbcGeo, viralCoreGeo]);

  // Independent RBC drift parameters — clear central comfort zone (r > 2.0 around camera)
  const rbcSeeds = useMemo(
    () =>
      Array.from({ length: rbcCount }).map((_, i) => {
        const angle = (i / rbcCount) * Math.PI * 2 + (i % 5) * 0.45;
        const rad = 2.6 + (i % 6) * 0.82;
        return {
          baseX: Math.cos(angle) * rad,
          baseY: Math.sin(angle) * rad * 0.72,
          zOffset: (i / rbcCount) * 32 - 16,
          speed: 0.45 + (i % 7) * 0.16,
          rotSpeedX: 0.18 + (i % 5) * 0.08,
          rotSpeedY: 0.25 + (i % 4) * 0.1,
          scale: 0.76 + (i % 4) * 0.14,
          phase: i * 1.13,
        };
      }),
    [rbcCount],
  );

  const wbcSeeds = useMemo(
    () =>
      [
        { pos: [-3.4, 1.8, -5.8] as [number, number, number], speed: 0.18, phase: 0.4 },
        { pos: [3.8, -1.5, -5.2] as [number, number, number], speed: 0.14, phase: 1.9 },
        { pos: [-2.8, -1.8, 5.4] as [number, number, number], speed: 0.16, phase: 3.1 },
        { pos: [3.5, 2.2, 4.8] as [number, number, number], speed: 0.12, phase: 4.5 },
        { pos: [0.4, 3.8, 1.2] as [number, number, number], speed: 0.15, phase: 2.3 },
      ].slice(0, wbcCount),
    [wbcCount],
  );

  const freeParticles = useMemo(
    () =>
      Array.from({ length: virusCount + maxExtraParticles }).map((_, i) => {
        const theta = i * 2.39996;
        const phi = Math.acos(1 - ((i + 0.5) / (virusCount + maxExtraParticles)) * 2);
        const r = 3.0 + (i % 5) * 1.1;
        return {
          pos: [r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) * 0.75, r * Math.sin(phi) * Math.sin(theta)] as [number, number, number],
          speed: 0.22 + (i % 5) * 0.07,
          phase: i * 0.85,
          scale: 0.68 + (i % 3) * 0.14,
        };
      }),
    [virusCount, maxExtraParticles],
  );

  const freeAntibodies = useMemo(
    () =>
      Array.from({ length: antibodyCount }).map((_, i) => {
        const theta = i * 2.39996 + 0.8;
        const phi = Math.acos(1 - ((i + 0.5) / antibodyCount) * 2);
        const r = 2.9 + (i % 6) * 0.95;
        return {
          pos: [r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) * 0.8, r * Math.sin(phi) * Math.sin(theta)] as [number, number, number],
          speed: 0.25 + (i % 4) * 0.09,
          phase: i * 1.17,
          scale: 0.62 + (i % 3) * 0.12,
        };
      }),
    [antibodyCount],
  );

  const dustSeeds = useMemo(
    () =>
      Array.from({ length: dustCount }).map((_, i) => {
        const theta = i * 2.39996;
        const phi = Math.acos(1 - ((i + 0.5) / dustCount) * 2);
        const r = 2.2 + (i % 9) * 0.9;
        return {
          pos: new THREE.Vector3(
            r * Math.sin(phi) * Math.cos(theta),
            r * Math.cos(phi) * 0.85,
            r * Math.sin(phi) * Math.sin(theta),
          ),
          s: 0.02 + (i % 4) * 0.011,
        };
      }),
    [dustCount],
  );

  const rbcRef = useRef<THREE.InstancedMesh>(null);
  const dustRef = useRef<THREE.InstancedMesh>(null);
  const wbcRefs = useRef<(THREE.Group | null)[]>([]);
  const partRefs = useRef<(THREE.Group | null)[]>([]);
  const abRefs = useRef<(THREE.Group | null)[]>([]);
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

    // Continuous smooth RBC flow wrapping cleanly far behind/ahead of fog
    if (rbcRef.current) {
      rbcSeeds.forEach((sd, i) => {
        const z = ((sd.zOffset + t * sd.speed + 16) % 32) - 16;
        const swayX = Math.sin(t * 0.45 + sd.phase) * 0.35;
        const swayY = Math.cos(t * 0.38 + sd.phase) * 0.28;
        dummy.position.set(sd.baseX + swayX, sd.baseY + swayY, z);
        dummy.rotation.set(t * sd.rotSpeedX + sd.phase, t * sd.rotSpeedY, Math.sin(t * 0.3 + sd.phase) * 0.4);
        const deform = 1 + Math.sin(t * 1.4 + sd.phase) * 0.04;
        dummy.scale.set(sd.scale * deform, sd.scale, sd.scale / deform);
        dummy.updateMatrix();
        rbcRef.current!.setMatrixAt(i, dummy.matrix);
      });
      rbcRef.current.instanceMatrix.needsUpdate = true;
    }

    // Slow organic WBC motion
    wbcRefs.current.forEach((grp, i) => {
      if (!grp) return;
      const sd = wbcSeeds[i];
      grp.position.set(
        sd.pos[0] + Math.sin(t * sd.speed + sd.phase) * 0.45,
        sd.pos[1] + Math.cos(t * sd.speed * 0.9 + sd.phase) * 0.35,
        sd.pos[2] + Math.sin(t * sd.speed * 0.7 + sd.phase) * 0.4,
      );
      grp.rotation.y = t * 0.1 + sd.phase;
      const b = 1 + Math.sin(t * 1.2 + sd.phase) * 0.035;
      grp.scale.set(b, 1 / Math.sqrt(b), b);
    });

    // Free drifting fictional viral particles
    partRefs.current.forEach((grp, i) => {
      if (!grp) return;
      const sd = freeParticles[i];
      grp.position.set(
        sd.pos[0] + Math.sin(t * sd.speed + sd.phase) * 0.38,
        sd.pos[1] + Math.cos(t * sd.speed * 0.8 + sd.phase) * 0.32,
        sd.pos[2] + Math.sin(t * sd.speed * 0.65 + sd.phase) * 0.35,
      );
      grp.rotation.set(t * 0.22 + sd.phase, t * 0.3 + sd.phase, 0);
    });

    // Free floating antibodies
    abRefs.current.forEach((grp, i) => {
      if (!grp) return;
      const sd = freeAntibodies[i];
      grp.position.set(
        sd.pos[0] + Math.cos(t * sd.speed + sd.phase) * 0.34,
        sd.pos[1] + Math.sin(t * sd.speed * 0.9 + sd.phase) * 0.3,
        sd.pos[2] + Math.cos(t * sd.speed * 0.6 + sd.phase) * 0.32,
      );
      grp.rotation.set(Math.sin(t * 0.2 + sd.phase) * 0.3, t * 0.26 + sd.phase, Math.cos(t * 0.25 + sd.phase) * 0.25);
    });
  });

  const pick = (key: string, id: string, pos?: [number, number, number]) => {
    const meta = MICRO_OBJECT_INFO[key];
    onSelectObject({ id, ...meta, focusPos: pos });
  };

  return (
    <group>
      <color attach="background" args={['#2a0e14']} />
      <fog attach="fog" args={['#2a0e14', 8, 22]} />
      <hemisphereLight args={['#f0b8b5', '#2a0c12', 0.9]} />
      <directionalLight position={[6, 8, 6]} intensity={1.35} color="#ffe8df" />
      <directionalLight position={[-6, -4, -6]} intensity={0.85} color="#b55966" />
      <pointLight position={[0, 1.5, -3]} intensity={0.95} distance={14} decay={2} color="#e5d5cf" />

      {/* Organic Curved Endothelial Vessel Interior */}
      <mesh geometry={vesselGeo}>
        <meshStandardMaterial
          map={vesselTex.map}
          bumpMap={vesselTex.bumpMap}
          bumpScale={0.08}
          color="#7e3038"
          roughness={0.72}
          side={THREE.BackSide}
        />
      </mesh>

      {/* Instanced Biconcave Red Blood Cells */}
      <instancedMesh
        ref={rbcRef}
        args={[rbcGeo, undefined, rbcCount]}
        userData={{ interactiveId: 'rbc', interactiveName: 'Red Blood Cell' }}
        onClick={(e) => {
          e.stopPropagation();
          pick('rbc', 'rbc');
        }}
      >
        <meshPhysicalMaterial color="#a63238" roughness={0.44} clearcoat={0.28} clearcoatRoughness={0.42} />
      </instancedMesh>

      {/* Organic Translucent White Blood Cells */}
      {wbcSeeds.map((sd, i) => (
        <group
          key={`wbc-${i}`}
          ref={(el) => {
            wbcRefs.current[i] = el;
          }}
          position={sd.pos}
          userData={{ interactiveId: `wbc-${i}`, interactiveName: 'White Blood Cell' }}
          onClick={(e) => {
            e.stopPropagation();
            pick('wbc', `wbc-${i}`, sd.pos);
          }}
        >
          <mesh geometry={wbcGeo}>
            <meshPhysicalMaterial
              color="#dedbe8"
              transparent
              opacity={0.76}
              roughness={0.5}
              clearcoat={0.2}
              emissive={selectedId === `wbc-${i}` ? '#4776C7' : '#000000'}
              emissiveIntensity={selectedId === `wbc-${i}` ? 0.3 : 0}
            />
          </mesh>
          <mesh scale={0.52}>
            <icosahedronGeometry args={[0.55, 1]} />
            <meshStandardMaterial color="#7e729e" roughness={0.55} />
          </mesh>
        </group>
      ))}

      {/* Free-floating Fictional Viral Particles */}
      {freeParticles.map((sd, i) => (
        <group
          key={`fv-${i}`}
          ref={(el) => {
            partRefs.current[i] = el;
          }}
          visible={i < virusCount + extraParticleCount}
          position={sd.pos}
          scale={sd.scale}
          userData={{ interactiveId: `vp-${i}`, interactiveName: 'Viral Particle (Fictional)' }}
          onClick={(e) => {
            e.stopPropagation();
            pick('viral_particle', `vp-${i}`, sd.pos);
          }}
        >
          <FictionalParticle coreGeo={viralCoreGeo} highlight={selectedId === `vp-${i}`} />
        </group>
      ))}

      {/* Free-floating Generic Y-Shaped Antibodies */}
      {freeAntibodies.map((sd, i) => (
        <group
          key={`ab-${i}`}
          ref={(el) => {
            abRefs.current[i] = el;
          }}
          visible={i < Math.max(0, antibodyCount - removedAntibodyCount)}
          position={sd.pos}
          scale={sd.scale}
          userData={{ interactiveId: `ab-${i}`, interactiveName: 'Antibody (Generic)' }}
          onClick={(e) => {
            e.stopPropagation();
            pick('antibody', `ab-${i}`, sd.pos);
          }}
        >
          <RoundedAntibody highlight={selectedId === `ab-${i}`} />
        </group>
      ))}

      {/* Multiple Simultaneously Active Antibody Recognition Vignettes */}
      <EducationalVignettes
        specs={BLOOD_VIGNETTES}
        isPlaying={isPlaying}
        playbackSpeed={playbackSpeed}
        replayTick={replayTick}
        selectedId={selectedId}
        showLabels={labelsVisible}
        onSelect={(id, pos) => pick('interaction', id, pos)}
        onInteractionComplete={registerInteractionOutcome}
      />

      {/* Lightweight Suspended Plasma Particles */}
      <instancedMesh ref={dustRef} args={[undefined, undefined, dustCount]}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#e0b5b0" transparent opacity={0.34} roughness={0.7} />
      </instancedMesh>
    </group>
  );
};
