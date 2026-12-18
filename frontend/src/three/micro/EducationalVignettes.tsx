import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { makeFictionalParticleCore } from './microGeometries';
import { WorldSpaceAnnotation } from '../AnnotationSystem';

export interface VignetteSpec {
  id: string;
  anchor: [number, number, number];
  phaseOffset: number; // 0..1 so vignettes are staggered across different stages
  rot: [number, number, number];
  scale: number;
  isPrimary?: boolean;
}

/**
 * Reusable detailed Y-shaped educational antibody mesh (rounded smooth geometry).
 */
export const RoundedAntibody: React.FC<{
  color?: string;
  tipColor?: string;
  highlight?: boolean;
}> = ({ color = '#76c2c4', tipColor = '#d8e9ec', highlight = false }) => (
  <group>
    {/* Fc stem */}
    <mesh position={[0, -0.26, 0]}>
      <capsuleGeometry args={[0.068, 0.34, 8, 12]} />
      <meshPhysicalMaterial
        color={color}
        roughness={0.38}
        clearcoat={0.28}
        emissive={highlight ? '#20A69B' : '#000000'}
        emissiveIntensity={highlight ? 0.38 : 0}
      />
    </mesh>
    {/* Left Fab arm */}
    <group position={[-0.17, 0.14, 0]} rotation={[0, 0, 0.62]}>
      <mesh>
        <capsuleGeometry args={[0.056, 0.32, 8, 12]} />
        <meshPhysicalMaterial color={color} roughness={0.38} clearcoat={0.28} />
      </mesh>
      <mesh position={[0, 0.21, 0]}>
        <sphereGeometry args={[0.072, 12, 10]} />
        <meshStandardMaterial color={tipColor} roughness={0.36} />
      </mesh>
    </group>
    {/* Right Fab arm */}
    <group position={[0.17, 0.14, 0]} rotation={[0, 0, -0.62]}>
      <mesh>
        <capsuleGeometry args={[0.056, 0.32, 8, 12]} />
        <meshPhysicalMaterial color={color} roughness={0.38} clearcoat={0.28} />
      </mesh>
      <mesh position={[0, 0.21, 0]}>
        <sphereGeometry args={[0.072, 12, 10]} />
        <meshStandardMaterial color={tipColor} roughness={0.36} />
      </mesh>
    </group>
    {/* Soft hinge */}
    <mesh position={[0, -0.03, 0]}>
      <sphereGeometry args={[0.082, 10, 8]} />
      <meshStandardMaterial color="#b4d6d9" roughness={0.44} />
    </mesh>
  </group>
);

/**
 * Reusable original fictional viral particle (amber/coral muted pegs).
 */
export const FictionalParticle: React.FC<{
  coreGeo: THREE.BufferGeometry;
  highlight?: boolean;
}> = ({ coreGeo, highlight = false }) => {
  const pegs = useMemo(() => {
    const out: [number, number, number][] = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < 14; i++) {
      const y = 1 - (i / 13) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const th = golden * i;
      out.push([Math.cos(th) * r * 0.28, y * 0.28, Math.sin(th) * r * 0.28]);
    }
    return out;
  }, []);

  return (
    <group>
      <mesh geometry={coreGeo}>
        <meshPhysicalMaterial
          color="#c7835b"
          roughness={0.46}
          metalness={0.05}
          clearcoat={0.2}
          emissive={highlight ? '#D89A38' : '#4f2213'}
          emissiveIntensity={highlight ? 0.35 : 0.08}
        />
      </mesh>
      {pegs.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[0.052, 8, 8]} />
          <meshStandardMaterial color={i % 3 === 0 ? '#D89A38' : '#c96f5d'} roughness={0.42} />
        </mesh>
      ))}
    </group>
  );
};

interface EducationalVignettesProps {
  specs: VignetteSpec[];
  isPlaying: boolean;
  playbackSpeed: number;
  replayTick: number;
  selectedId: string | null;
  onSelect: (id: string, focusPos: [number, number, number]) => void;
  onInteractionComplete?: (id: string) => void;
  showLabels: boolean;
}

const CYCLE_SEC = 14;

function smooth(a: number, b: number, x: number): number {
  const v = Math.max(0, Math.min(1, (x - a) / Math.max(0.0001, b - a)));
  return v * v * (3 - 2 * v);
}

/**
 * Multiple independently phase-offset artist-authored educational vignettes showing:
 *   Scene A (0.00–0.22): Separate objects
 *   Scene B (0.22–0.52): Smooth approach
 *   Scene C (0.52–0.68): Soft contact highlight (no explosions!)
 *   Scene D (0.68–0.90): Connected inspection pose
 *   Release (0.90–1.00): Gentle drift back to Scene A
 */
export const EducationalVignettes: React.FC<EducationalVignettesProps> = ({
  specs,
  isPlaying,
  playbackSpeed,
  replayTick,
  selectedId,
  onSelect,
  onInteractionComplete,
  showLabels,
}) => {
  const coreGeo = useMemo(() => makeFictionalParticleCore(0.24), []);
  const timeRef = useRef(0);
  const prevPhasesRef = useRef<number[]>([]);
  const rootRefs = useRef<(THREE.Group | null)[]>([]);
  const particleRefs = useRef<(THREE.Group | null)[]>([]);
  const antibodyRefs = useRef<(THREE.Group | null)[]>([]);
  const contactRefs = useRef<(THREE.Mesh | null)[]>([]);

  useEffect(() => {
    timeRef.current = 0;
    prevPhasesRef.current = specs.map((sp) => sp.phaseOffset % 1);
  }, [replayTick, specs]);

  useEffect(() => {
    return () => coreGeo.dispose();
  }, [coreGeo]);

  useFrame((_, delta) => {
    if (isPlaying) {
      timeRef.current += Math.min(0.1, delta) * playbackSpeed;
    }
    const baseT = timeRef.current;

    specs.forEach((sp, i) => {
      const root = rootRefs.current[i];
      const part = particleRefs.current[i];
      const ab = antibodyRefs.current[i];
      const ring = contactRefs.current[i];
      if (!root || !part || !ab || !ring) return;

      const phase = ((baseT / CYCLE_SEC) + sp.phaseOffset) % 1;
      const prevPhase = prevPhasesRef.current[i] ?? phase;
      prevPhasesRef.current[i] = phase;

      // Edge-trigger once per cycle right as contact completes (never on initial mount frame)
      if (isPlaying && prevPhase < 0.68 && phase >= 0.68) {
        onInteractionComplete?.(sp.id);
      }

      // Compute approach factor 0 (apart) -> 1 (attached contact pose)
      // Then smoothly shrink/remove the antibody (0.68–0.90) before resetting for the next loop
      let approach = 0;
      let contactGlow = 0;
      let abScale = 1;
      if (phase < 0.22) {
        approach = 0;
        abScale = smooth(0.0, 0.14, phase);
      } else if (phase < 0.52) {
        approach = smooth(0.22, 0.52, phase);
      } else if (phase < 0.68) {
        approach = 1;
        contactGlow = Math.sin(((phase - 0.52) / 0.16) * Math.PI);
      } else if (phase < 0.80) {
        approach = 1;
        contactGlow = (1 - smooth(0.68, 0.80, phase)) * 0.45;
        abScale = Math.max(0.001, 1 - smooth(0.68, 0.78, phase));
      } else {
        approach = 1 - smooth(0.86, 1.0, phase);
        abScale = 0.001;
      }

      // Gentle ambient float of whole vignette anchor
      root.position.set(
        sp.anchor[0],
        sp.anchor[1] + Math.sin(baseT * 0.55 + i * 1.4) * 0.16,
        sp.anchor[2],
      );
      root.rotation.y = sp.rot[1] + Math.sin(baseT * 0.22 + i) * 0.25 + (approach > 0.9 ? Math.sin(baseT * 0.4) * 0.2 : 0);

      // Particle & Antibody choreographed motion
      const sep = (1 - approach) * 0.72;
      part.position.set(-0.26 - sep * 0.55, 0, 0);
      part.rotation.y = baseT * 0.35 + i;
      part.rotation.x = Math.sin(baseT * 0.28 + i) * 0.2;

      ab.position.set(0.32 + sep * 0.65, 0, 0);
      ab.rotation.set(0, 0, Math.PI / 2 + (1 - approach) * 0.28);
      ab.visible = abScale > 0.02;
      ab.scale.setScalar(abScale);

      // Soft contact point ring highlight (no dramatic explosions)
      ring.visible = contactGlow > 0.02;
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = contactGlow * 0.65;
      ring.scale.setScalar(0.85 + contactGlow * 0.65);
    });
  });

  return (
    <group>
      {specs.map((sp, i) => {
        const isSel = selectedId === sp.id;
        return (
          <group
            key={sp.id}
            ref={(el) => {
              rootRefs.current[i] = el;
            }}
            position={sp.anchor}
            rotation={sp.rot}
            scale={sp.scale}
            userData={{
              interactiveId: `interaction:${sp.id}`,
              interactiveName: 'Antibody Recognition Vignette',
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(sp.id, sp.anchor);
            }}
          >
            <group
              ref={(el) => {
                particleRefs.current[i] = el;
              }}
            >
              <FictionalParticle coreGeo={coreGeo} highlight={isSel} />
            </group>

            <group
              ref={(el) => {
                antibodyRefs.current[i] = el;
              }}
            >
              <RoundedAntibody highlight={isSel} />
            </group>

            {/* Subtle contact highlight ring */}
            <mesh
              ref={(el) => {
                contactRefs.current[i] = el;
              }}
              position={[0.04, 0, 0]}
              rotation={[0, Math.PI / 2, 0]}
            >
              <ringGeometry args={[0.11, 0.16, 24]} />
              <meshBasicMaterial color="#7ed0cd" transparent opacity={0} side={THREE.DoubleSide} />
            </mesh>

            {(showLabels || isSel || (sp.isPrimary && selectedId === null && showLabels)) && (
              <WorldSpaceAnnotation
                title="Antibody Recognition"
                subtitle="Educational Attachment Vignette"
                lines={[
                  'General concept of an antibody',
                  'recognizing and attaching to a',
                  'fictional particle.',
                ]}
                anchor={[0, 0.35, 0]}
                offset={[0.75, 0.55, 0]}
                accent="#20A69B"
              />
            )}
          </group>
        );
      })}
    </group>
  );
};
