import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WorldSpaceAnnotation } from './AnnotationSystem';
import { getTissueTextures } from '../components/three/ProceduralTextures';

interface MicroscopicEducationSceneProps {
  isPaused: boolean;
  reducedMotion?: boolean;
  quality: 'low' | 'medium' | 'high';
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  hoveredId?: string | null;
  showLabels?: boolean;
}

interface EduObjectSpec {
  id: string;
  name: string;
  subtitle: string;
  kind: 'cell' | 'antibody' | 'protein' | 'helix' | 'membrane_node' | 'scale_marker';
  pos: [number, number, number];
  rot: [number, number, number];
  scale: number;
  lines: string[];
  accent: string;
}

const EDU_OBJECTS: EduObjectSpec[] = [
  // Front-left
  {
    id: 'edu-antibody-front',
    name: 'Generic Antibody (Y-Shaped)',
    subtitle: 'Immunology Concept',
    kind: 'antibody',
    pos: [-2.4, 0.75, -5.2],
    rot: [0.2, 0.5, -0.3],
    scale: 0.9,
    lines: [
      'A Y-shaped immune protein that recognizes',
      'and flags specific molecular shapes.',
      'Fictional generic illustration.',
    ],
    accent: '#347D83',
  },
  // Front-right
  {
    id: 'edu-cell-front',
    name: 'Illustrative Eukaryotic Cell',
    subtitle: 'Cellular Scale',
    kind: 'cell',
    pos: [3.2, -0.4, -6.4],
    rot: [0.1, -0.4, 0.2],
    scale: 1.15,
    lines: [
      'Enclosed by a flexible lipid membrane',
      'surrounding internal cytoplasm & nucleus.',
      'No pathogen infection is simulated.',
    ],
    accent: '#086B68',
  },
  // Above-front
  {
    id: 'edu-protein-above',
    name: 'Folded Protein Structure',
    subtitle: 'Molecular Scale',
    kind: 'protein',
    pos: [0.4, 3.6, -4.6],
    rot: [0.6, 0.2, 0.4],
    scale: 0.95,
    lines: [
      'Amino-acid chains fold into 3D shapes',
      'that determine structural & binding roles.',
      'Generic non-pathogen example.',
    ],
    accent: '#347D83',
  },
  // Behind-center (verifies 360-degree population behind the user!)
  {
    id: 'edu-helix-back',
    name: 'Genetic Variation Strand',
    subtitle: 'Mutation Concept',
    kind: 'helix',
    pos: [0.6, 0.6, 6.2],
    rot: [0.3, 0.1, 0.55],
    scale: 1.0,
    lines: [
      'A mutation is a sequence letter change.',
      'Most variations are neutral or mildly',
      'alter molecular properties.',
    ],
    accent: '#086B68',
  },
  // Behind-left
  {
    id: 'edu-cell-back-left',
    name: 'Immune Response Concept',
    subtitle: 'Coordinated Defense',
    kind: 'cell',
    pos: [-4.6, 0.9, 4.8],
    rot: [-0.2, 0.9, 0.1],
    scale: 1.0,
    lines: [
      'Cells and signaling proteins coordinate',
      'to recognize unfamiliar markers and',
      'maintain tissue homeostasis.',
    ],
    accent: '#347D83',
  },
  // Left side
  {
    id: 'edu-inflame-left',
    name: 'Inflammation Concept',
    subtitle: 'Tissue Response',
    kind: 'membrane_node',
    pos: [-5.8, -0.3, -0.5],
    rot: [0.1, 1.3, -0.2],
    scale: 1.05,
    lines: [
      'Protective fluid & immune signaling shift.',
      'Excessive inflammation in brain or lungs',
      'can impair vital organ function.',
    ],
    accent: '#BC4949',
  },
  // Right side
  {
    id: 'edu-scale-right',
    name: 'Anatomical Scale Marker',
    subtitle: 'Molecule → Cell → Organ',
    kind: 'scale_marker',
    pos: [5.6, 0.5, 0.6],
    rot: [0, -1.2, 0.15],
    scale: 1.0,
    lines: [
      'Biological systems span nanometers',
      '(proteins), micrometers (cells), and',
      'centimeters (organs & body).',
    ],
    accent: '#086B68',
  },
  // Below
  {
    id: 'edu-antibody-below',
    name: 'Membrane Receptor Context',
    subtitle: 'Cellular Boundary',
    kind: 'antibody',
    pos: [-1.4, -3.5, 2.2],
    rot: [-0.8, 0.4, 0.2],
    scale: 0.9,
    lines: [
      'Cell surfaces carry diverse proteins',
      'used for communication and sensing.',
      'Educational illustration only.',
    ],
    accent: '#347D83',
  },
  // Above-behind
  {
    id: 'edu-protein-top-back',
    name: 'Conserved Structural Motif',
    subtitle: 'Structural Biology',
    kind: 'protein',
    pos: [-2.8, 3.8, 3.6],
    rot: [1.1, 0.3, -0.4],
    scale: 0.85,
    lines: [
      'Essential structural folds often stay',
      'conserved across evolutionary lineages.',
    ],
    accent: '#086B68',
  },
  // Right-behind
  {
    id: 'edu-antibody-back-right',
    name: 'Circulating Antibody Pair',
    subtitle: 'Adaptive Immunity',
    kind: 'antibody',
    pos: [4.2, -1.2, 4.9],
    rot: [0.4, -0.8, 0.5],
    scale: 0.95,
    lines: [
      'Produced by specialized immune cells to',
      'provide targeted recognition.',
    ],
    accent: '#347D83',
  },
];

const YAntibodyMesh: React.FC<{ highlighted: boolean }> = ({ highlighted }) => {
  const matColor = highlighted ? '#79d0cf' : '#58a3a6';
  const tipColor = highlighted ? '#e07a7a' : '#a86c6c';
  return (
    <group>
      {/* Fc Stem */}
      <mesh position={[0, -0.45, 0]}>
        <capsuleGeometry args={[0.11, 0.65, 8, 14]} />
        <meshStandardMaterial color={matColor} roughness={0.44} metalness={0.08} emissive={highlighted ? '#226664' : '#000000'} emissiveIntensity={highlighted ? 0.5 : 0} />
      </mesh>
      {/* Left Fab arm */}
      <group position={[-0.3, 0.25, 0]} rotation={[0, 0, 0.62]}>
        <mesh>
          <capsuleGeometry args={[0.095, 0.62, 8, 14]} />
          <meshStandardMaterial color={matColor} roughness={0.44} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.42, 0]}>
          <dodecahedronGeometry args={[0.13, 0]} />
          <meshStandardMaterial color={tipColor} roughness={0.4} />
        </mesh>
      </group>
      {/* Right Fab arm */}
      <group position={[0.3, 0.25, 0]} rotation={[0, 0, -0.62]}>
        <mesh>
          <capsuleGeometry args={[0.095, 0.62, 8, 14]} />
          <meshStandardMaterial color={matColor} roughness={0.44} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.42, 0]}>
          <dodecahedronGeometry args={[0.13, 0]} />
          <meshStandardMaterial color={tipColor} roughness={0.4} />
        </mesh>
      </group>
      {/* Hinge linker */}
      <mesh position={[0, -0.05, 0]}>
        <torusGeometry args={[0.13, 0.032, 8, 18]} />
        <meshStandardMaterial color="#b4d0d2" roughness={0.5} />
      </mesh>
    </group>
  );
};

const IllustrativeCellMesh: React.FC<{ highlighted: boolean; bumpMap: THREE.Texture }> = ({
  highlighted,
  bumpMap,
}) => (
  <group>
    {/* Translucent outer lipid membrane */}
    <mesh>
      <sphereGeometry args={[0.82, 28, 24]} />
      <meshPhysicalMaterial
        color={highlighted ? '#69b4b6' : '#3a7a80'}
        bumpMap={bumpMap}
        bumpScale={0.035}
        transparent
        opacity={0.48}
        roughness={0.35}
        depthWrite={false}
      />
    </mesh>
    {/* Nucleus */}
    <mesh position={[0.08, 0.05, -0.05]}>
      <sphereGeometry args={[0.34, 22, 18]} />
      <meshStandardMaterial
        color="#87585d"
        roughness={0.52}
        emissive={highlighted ? '#59292e' : '#000000'}
        emissiveIntensity={highlighted ? 0.45 : 0}
      />
    </mesh>
    {/* Organelle hints (generic vesicles) */}
    {[
      [-0.36, 0.24, 0.22],
      [0.32, -0.28, 0.26],
      [-0.22, -0.35, -0.25],
      [0.42, 0.16, -0.18],
    ].map((p, i) => (
      <mesh key={`org-${i}`} position={p as [number, number, number]} rotation={[i, i * 0.7, 0]}>
        <capsuleGeometry args={[0.06, 0.14, 6, 10]} />
        <meshStandardMaterial color="#9ebcb8" roughness={0.5} />
      </mesh>
    ))}
  </group>
);

const GenericProteinMesh: React.FC<{ highlighted: boolean }> = ({ highlighted }) => {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      const a = t * Math.PI * 5.2;
      pts.push(
        new THREE.Vector3(
          Math.cos(a) * (0.42 + Math.sin(t * Math.PI * 2) * 0.16),
          (t - 0.5) * 1.15,
          Math.sin(a) * (0.42 + Math.cos(t * Math.PI * 2) * 0.16),
        ),
      );
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.068, 10, false);
  }, []);

  React.useEffect(() => () => geo.dispose(), [geo]);

  return (
    <mesh geometry={geo}>
      <meshStandardMaterial
        color={highlighted ? '#8ed4cf' : '#5f9ea0'}
        roughness={0.38}
        metalness={0.12}
        emissive={highlighted ? '#1a5a58' : '#000000'}
        emissiveIntensity={highlighted ? 0.5 : 0}
      />
    </mesh>
  );
};

const GeneticStrandMesh: React.FC<{ highlighted: boolean }> = ({ highlighted }) => {
  const rungs = 12;
  const height = 1.6;
  return (
    <group>
      {Array.from({ length: rungs }).map((_, i) => {
        const t = i / (rungs - 1);
        const y = (t - 0.5) * height;
        const a = t * Math.PI * 3.0;
        const r = 0.34;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        const isHighlightedRung = i === 5;
        return (
          <group key={`rung-${i}`} position={[0, y, 0]}>
            <mesh position={[x, 0, z]}>
              <sphereGeometry args={[0.065, 12, 10]} />
              <meshStandardMaterial color={highlighted ? '#7ad0cd' : '#4a8e94'} roughness={0.42} />
            </mesh>
            <mesh position={[-x, 0, -z]}>
              <sphereGeometry args={[0.065, 12, 10]} />
              <meshStandardMaterial color="#8eb6b5" roughness={0.42} />
            </mesh>
            <mesh rotation={[0, -a, Math.PI / 2]}>
              <cylinderGeometry args={[0.022, 0.022, r * 2, 8]} />
              <meshStandardMaterial
                color={isHighlightedRung ? '#bc4949' : '#b8cbd0'}
                emissive={isHighlightedRung ? '#bc4949' : '#000000'}
                emissiveIntensity={isHighlightedRung ? 0.45 : 0}
                roughness={0.5}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

export const MicroscopicEducationScene: React.FC<MicroscopicEducationSceneProps> = ({
  isPaused,
  reducedMotion = false,
  quality,
  selectedId,
  onSelect,
  hoveredId,
  showLabels = false,
}) => {
  const floatRefs = useRef<(THREE.Group | null)[]>([]);
  const particlesRef = useRef<THREE.InstancedMesh>(null);
  const tRef = useRef(0);
  const membraneTex = useMemo(() => getTissueTextures('viral_membrane'), []);

  const particleCount = quality === 'low' ? 70 : quality === 'medium' ? 140 : 220;

  // Distribute surrounding ambient particles across the FULL 360-degree sphere
  const particleSeeds = useMemo(() => {
    const arr: { pos: THREE.Vector3; scale: number; phase: number }[] = [];
    for (let i = 0; i < particleCount; i++) {
      const r = 4.2 + ((i * 37) % 100) * 0.14;
      const theta = i * 2.39996;
      const phi = Math.acos(1 - ((i + 0.5) / particleCount) * 2);
      arr.push({
        pos: new THREE.Vector3(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi),
          r * Math.sin(phi) * Math.sin(theta),
        ),
        scale: 0.03 + (i % 5) * 0.018,
        phase: i * 0.47,
      });
    }
    return arr;
  }, [particleCount]);

  // Background distant depth-layer illustrative cells (all around 360°)
  const distantCells = useMemo(() => {
    const list: { pos: [number, number, number]; scale: number; color: string }[] = [];
    for (let i = 0; i < 16; i++) {
      const r = 14 + (i % 4) * 3.5;
      const theta = (i / 16) * Math.PI * 2 + 0.3;
      const phi = 0.45 + ((i * 5) % 9) * 0.24;
      list.push({
        pos: [
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi) * 0.85,
          r * Math.sin(phi) * Math.sin(theta),
        ],
        scale: 1.0 + (i % 3) * 0.45,
        color: i % 3 === 0 ? '#244b52' : '#1b3a44',
      });
    }
    return list;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  React.useLayoutEffect(() => {
    if (!particlesRef.current) return;
    particleSeeds.forEach((p, i) => {
      dummy.position.copy(p.pos);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      particlesRef.current!.setMatrixAt(i, dummy.matrix);
    });
    particlesRef.current.instanceMatrix.needsUpdate = true;
  }, [particleSeeds, dummy]);

  // Gentle ambient floating — NEVER rotates the whole room around a VR headset wearer!
  useFrame((_, delta) => {
    if (isPaused || reducedMotion) return;
    tRef.current += delta;
    const t = tRef.current;

    floatRefs.current.forEach((grp, idx) => {
      if (!grp) return;
      const spec = EDU_OBJECTS[idx];
      grp.position.y = spec.pos[1] + Math.sin(t * 0.45 + idx * 1.1) * 0.14;
      grp.rotation.y = spec.rot[1] + Math.sin(t * 0.25 + idx) * 0.18;
      grp.rotation.x = spec.rot[0] + Math.cos(t * 0.2 + idx * 0.7) * 0.08;
    });
  });

  return (
    <group>
      {/* Subtle spherical membrane reference horizon (gives spatial grounding without neon lines) */}
      <mesh>
        <sphereGeometry args={[28, 28, 20]} />
        <meshBasicMaterial color="#0d2029" side={THREE.BackSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -4.5, 0]}>
        <ringGeometry args={[3.2, 3.28, 64]} />
        <meshBasicMaterial color="#2f666c" transparent opacity={0.28} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -4.5, 0]}>
        <ringGeometry args={[7.4, 7.48, 64]} />
        <meshBasicMaterial color="#214c54" transparent opacity={0.22} />
      </mesh>

      {/* Distant depth-layer organic spheres (soft volumetric sense of scale) */}
      {distantCells.map((dc, i) => (
        <mesh key={`dc-${i}`} position={dc.pos} scale={dc.scale}>
          <sphereGeometry args={[1.1, 16, 12]} />
          <meshStandardMaterial color={dc.color} transparent opacity={0.34} roughness={0.85} depthWrite={false} />
        </mesh>
      ))}

      {/* Instanced floating microscopic particles across full sphere */}
      <instancedMesh ref={particlesRef} args={[undefined, undefined, particleCount]}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#7daab0" transparent opacity={0.42} roughness={0.7} />
      </instancedMesh>

      {/* Interactive 360-degree Educational Objects */}
      {EDU_OBJECTS.map((obj, idx) => {
        const isSelected = selectedId === obj.id;
        const isHovered = hoveredId === obj.id;
        const highlighted = isSelected || isHovered;
        return (
          <group
            key={obj.id}
            ref={(el) => {
              floatRefs.current[idx] = el;
            }}
            position={obj.pos}
            rotation={obj.rot}
            scale={obj.scale}
            userData={{ interactiveId: obj.id, interactiveName: obj.name }}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(isSelected ? null : obj.id);
            }}
            onPointerOver={() => {
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
            }}
          >
            {obj.kind === 'antibody' && <YAntibodyMesh highlighted={highlighted} />}
            {obj.kind === 'cell' && (
              <IllustrativeCellMesh highlighted={highlighted} bumpMap={membraneTex.bumpMap} />
            )}
            {obj.kind === 'protein' && <GenericProteinMesh highlighted={highlighted} />}
            {obj.kind === 'helix' && <GeneticStrandMesh highlighted={highlighted} />}
            {obj.kind === 'membrane_node' && (
              <group>
                <mesh>
                  <sphereGeometry args={[0.72, 24, 20]} />
                  <meshPhysicalMaterial
                    color="#bc4949"
                    transparent
                    opacity={highlighted ? 0.5 : 0.32}
                    roughness={0.45}
                    depthWrite={false}
                  />
                </mesh>
                <mesh>
                  <torusGeometry args={[0.92, 0.045, 12, 36]} />
                  <meshStandardMaterial color="#c97979" roughness={0.5} />
                </mesh>
              </group>
            )}
            {obj.kind === 'scale_marker' && (
              <group>
                {[0.22, 0.55, 0.92].map((rad, ri) => (
                  <mesh key={`sm-${ri}`} rotation={[Math.PI / 2, ri * 0.4, 0]}>
                    <torusGeometry args={[rad, 0.032, 10, 36]} />
                    <meshStandardMaterial
                      color={ri === 0 ? '#8bc3c7' : ri === 1 ? '#347D83' : '#086B68'}
                      roughness={0.42}
                    />
                  </mesh>
                ))}
              </group>
            )}

            {/* Subtle focus ring on hover/select */}
            {highlighted && (
              <mesh>
                <ringGeometry args={[1.08, 1.15, 32]} />
                <meshBasicMaterial color={obj.accent} side={THREE.DoubleSide} transparent opacity={0.85} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* World-space annotation for selected (or labeled) object */}
      {EDU_OBJECTS.filter((o) => o.id === selectedId || (showLabels && ['edu-antibody-front', 'edu-helix-back', 'edu-cell-front'].includes(o.id))).map(
        (obj) => (
          <WorldSpaceAnnotation
            key={`ann-${obj.id}`}
            title={obj.name}
            subtitle={obj.subtitle}
            lines={obj.lines}
            anchor={obj.pos}
            offset={[obj.pos[0] >= 0 ? -1.4 : 1.4, 0.85, 0]}
            accent={obj.accent}
          />
        ),
      )}
    </group>
  );
};
