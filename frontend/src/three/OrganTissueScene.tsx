import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WorldSpaceAnnotation } from './AnnotationSystem';

interface OrganTissueSceneProps {
  organ: 'brain' | 'lungs';
  inflammationFactor: number; // 0 = Normal Tissue, 1 = Illustrative Inflamed Tissue
  isPaused: boolean;
  microscopicSurround?: boolean; // Full 360-degree immersive cell field for Microscopic / VR mode
  showLabels?: boolean;
  onSelectPart?: (id: string) => void;
  selectedPart?: string | null;
}

/**
 * Generates irregular, natural-looking biological cell geometry (never perfect spheres!).
 */
function makeOrganicCellGeo(seed: number, radius = 0.28): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const wobble =
      1 +
      0.14 * Math.sin(x * 10.5 + seed * 1.7) +
      0.11 * Math.cos(y * 12.2 - seed * 2.3) +
      0.09 * Math.sin(z * 11.4 + seed * 0.9);
    pos.setXYZ(i, x * wobble, y * wobble * 0.88, z * wobble);
  }
  geo.computeVertexNormals();
  return geo;
}

interface CellSpec {
  id: string;
  basePos: [number, number, number];
  driftVec: [number, number, number];
  rot: [number, number, number];
  scale: number;
  seed: number;
  roughness: number;
  label: string;
}

const TISSUE_CELLS: CellSpec[] = [
  // Organized epithelial/cortical sheet layout
  { id: 'c1', basePos: [-1.05, 0.22, -0.55], driftVec: [-0.24, 0.16, -0.18], rot: [0.2, 0.6, 0.1], scale: 1.0, seed: 1, roughness: 0.42, label: 'Illustrative Tissue Cell' },
  { id: 'c2', basePos: [-0.36, 0.24, -0.52], driftVec: [-0.08, 0.22, -0.1], rot: [0.5, -0.3, 0.4], scale: 0.96, seed: 2, roughness: 0.46, label: 'Illustrative Tissue Cell' },
  { id: 'c3', basePos: [0.34, 0.22, -0.54], driftVec: [0.1, -0.12, -0.14], rot: [-0.3, 0.8, 0.2], scale: 1.04, seed: 3, roughness: 0.38, label: 'Illustrative Tissue Cell' },
  { id: 'c4', basePos: [1.04, 0.2, -0.5], driftVec: [0.26, 0.18, -0.12], rot: [0.7, 0.2, -0.5], scale: 0.95, seed: 4, roughness: 0.48, label: 'Illustrative Tissue Cell' },
  { id: 'c5', basePos: [-1.02, 0.2, 0.14], driftVec: [-0.22, -0.14, 0.12], rot: [-0.5, 0.4, 0.6], scale: 0.98, seed: 5, roughness: 0.4, label: 'Illustrative Tissue Cell' },
  { id: 'c6', basePos: [-0.34, 0.26, 0.16], driftVec: [-0.06, 0.28, 0.08], rot: [0.1, 1.1, -0.2], scale: 1.05, seed: 6, roughness: 0.44, label: 'Cell Membrane & Nucleus' },
  { id: 'c7', basePos: [0.36, 0.24, 0.14], driftVec: [0.12, 0.24, 0.15], rot: [0.8, -0.4, 0.3], scale: 0.97, seed: 7, roughness: 0.41, label: 'Illustrative Tissue Cell' },
  { id: 'c8', basePos: [1.02, 0.22, 0.18], driftVec: [0.24, -0.16, 0.2], rot: [-0.2, -0.9, 0.4], scale: 1.02, seed: 8, roughness: 0.47, label: 'Illustrative Tissue Cell' },
  { id: 'c9', basePos: [-0.68, 0.22, 0.78], driftVec: [-0.18, 0.2, 0.22], rot: [0.4, 0.3, -0.6], scale: 0.94, seed: 9, roughness: 0.45, label: 'Illustrative Tissue Cell' },
  { id: 'c10', basePos: [0.02, 0.25, 0.8], driftVec: [0.04, 0.22, 0.25], rot: [-0.6, 0.5, 0.2], scale: 1.06, seed: 10, roughness: 0.39, label: 'Illustrative Tissue Cell' },
  { id: 'c11', basePos: [0.7, 0.21, 0.76], driftVec: [0.2, -0.1, 0.22], rot: [0.3, -0.7, 0.5], scale: 0.96, seed: 11, roughness: 0.43, label: 'Illustrative Tissue Cell' },
];

export const OrganTissueScene: React.FC<OrganTissueSceneProps> = ({
  organ,
  inflammationFactor,
  isPaused,
  microscopicSurround = false,
  showLabels = false,
  onSelectPart,
  selectedPart,
}) => {
  const f = THREE.MathUtils.clamp(inflammationFactor, 0, 1);
  const tRef = useRef(0);
  const cellGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const particlesRef = useRef<THREE.InstancedMesh>(null);

  const cellGeos = useMemo(() => TISSUE_CELLS.map((c) => makeOrganicCellGeo(c.seed, 0.28)), []);
  const surroundCellGeo = useMemo(() => makeOrganicCellGeo(42, 0.52), []);

  // Supporting capillary loop running cleanly below tissue basement membrane
  const capillaryGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.95, -0.45, -0.2),
      new THREE.Vector3(-0.9, -0.34, 0.18),
      new THREE.Vector3(0.0, -0.42, 0.05),
      new THREE.Vector3(0.95, -0.32, -0.15),
      new THREE.Vector3(1.95, -0.45, 0.12),
    ]);
    return new THREE.TubeGeometry(curve, 40, 0.13, 12, false);
  }, []);

  // Extracellular fiber strands
  const fiberGeos = useMemo(
    () => [
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-1.6, -0.12, -0.9),
          new THREE.Vector3(-0.4, -0.04, -0.2),
          new THREE.Vector3(0.8, -0.14, 0.4),
          new THREE.Vector3(1.6, -0.08, 0.9),
        ]),
        28,
        0.022,
        6,
        false,
      ),
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-1.5, -0.08, 0.85),
          new THREE.Vector3(-0.2, -0.14, 0.25),
          new THREE.Vector3(0.7, -0.06, -0.35),
          new THREE.Vector3(1.55, -0.12, -0.8),
        ]),
        28,
        0.02,
        6,
        false,
      ),
    ],
    [],
  );

  // Full 360-degree surrounding particles (extra lush in Microscopic / VR mode)
  const particleCount = microscopicSurround ? 150 : 65;
  const particleSeeds = useMemo(() => {
    const out: { pos: THREE.Vector3; s: number }[] = [];
    for (let i = 0; i < particleCount; i++) {
      const r = microscopicSurround ? 3.4 + (i % 7) * 0.85 : 1.8 + (i % 5) * 0.42;
      const theta = i * 2.39996;
      const phi = Math.acos(1 - ((i + 0.5) / particleCount) * 2);
      out.push({
        pos: new THREE.Vector3(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi) * (microscopicSurround ? 1 : 0.45),
          r * Math.sin(phi) * Math.sin(theta),
        ),
        s: microscopicSurround ? 0.032 + (i % 4) * 0.014 : 0.018 + (i % 4) * 0.008,
      });
    }
    return out;
  }, [particleCount, microscopicSurround]);

  // Surrounding 360-degree illustrative cells for Microscopic View / VR
  const surroundCells = useMemo(() => {
    if (!microscopicSurround) return [];
    const list: { pos: [number, number, number]; rot: [number, number, number]; s: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const theta = (i / 14) * Math.PI * 2;
      const y = ((i % 5) - 2) * 1.45;
      const r = 4.6 + (i % 3) * 1.25;
      list.push({
        pos: [Math.cos(theta) * r, y, Math.sin(theta) * r],
        rot: [i * 0.4, theta, i * 0.2],
        s: 0.9 + (i % 3) * 0.35,
      });
    }
    return list;
  }, [microscopicSurround]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  React.useLayoutEffect(() => {
    if (!particlesRef.current) return;
    particleSeeds.forEach((p, i) => {
      dummy.position.copy(p.pos);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      particlesRef.current!.setMatrixAt(i, dummy.matrix);
    });
    particlesRef.current.instanceMatrix.needsUpdate = true;
  }, [particleSeeds, dummy]);

  useEffect(() => {
    return () => {
      cellGeos.forEach((g) => g.dispose());
      surroundCellGeo.dispose();
      capillaryGeo.dispose();
      fiberGeos.forEach((g) => g.dispose());
    };
  }, [cellGeos, surroundCellGeo, capillaryGeo, fiberGeos]);

  // Subtle organic floating drift driven reversibly by inflammationFactor + ambient phase
  useFrame((_, delta) => {
    if (!isPaused) tRef.current += delta;
    const t = tRef.current;

    cellGroupRefs.current.forEach((grp, idx) => {
      if (!grp) return;
      const c = TISSUE_CELLS[idx];
      const bob = Math.sin(t * 1.15 + c.seed) * 0.025;
      // Cells swell, drift apart & lose regular organization as inflammationFactor rises
      grp.position.set(
        c.basePos[0] + c.driftVec[0] * f,
        c.basePos[1] + c.driftVec[1] * f + bob,
        c.basePos[2] + c.driftVec[2] * f,
      );
      grp.rotation.set(
        c.rot[0] + f * 0.45 * (idx % 2 === 0 ? 1 : -1),
        c.rot[1] + f * 0.55,
        c.rot[2] + f * 0.38,
      );
      // Swelling + mild irregular elongation
      const swell = 1 + f * 0.24;
      grp.scale.set(
        c.scale * swell,
        c.scale * (1 + f * 0.14),
        c.scale * (1 + f * 0.28),
      );
    });
  });

  // Restrained, medically credible color interpolation (normal rose-ivory -> muted dusky inflamed rose)
  const membraneColor = useMemo(
    () =>
      new THREE.Color(organ === 'brain' ? '#dcb8ae' : '#d6a4aa').lerp(
        new THREE.Color('#c27a7e'),
        f * 0.72,
      ),
    [organ, f],
  );
  const matrixColor = useMemo(
    () => new THREE.Color('#47686d').lerp(new THREE.Color('#6b484c'), f * 0.65),
    [f],
  );
  const capillaryColor = useMemo(
    () => new THREE.Color('#8f2f36').lerp(new THREE.Color('#b04547'), f * 0.55),
    [f],
  );

  // Generic educational antibody indicators appearing gently in inflamed tissue illustration
  const antibodyPositions: [number, number, number][] = [
    [-0.72, 0.78, 0.08],
    [0.58, 0.85, -0.22],
    [0.08, 0.92, 0.52],
  ];

  return (
    <group position={[0, microscopicSurround ? -0.35 : -0.1, 0]}>
      {/* Supporting Tissue Cutaway Base Slab (hidden in open 360° surround mode) */}
      {!microscopicSurround && (
        <group>
          {/* Interstitial base matrix — swells subtly with inflammationFactor */}
          <mesh position={[0, -0.28 - f * 0.04, 0]} scale={[1, 1 + f * 0.26, 1]}>
            <boxGeometry args={[3.4, 0.52, 2.5]} />
            <meshPhysicalMaterial
              color={matrixColor}
              roughness={0.62 + f * 0.15}
              transparent
              opacity={0.74}
              clearcoat={0.1}
            />
          </mesh>
          {/* Basement membrane layer */}
          <mesh position={[0, -0.02 + f * 0.04, 0]}>
            <boxGeometry args={[3.44, 0.06, 2.54]} />
            <meshStandardMaterial color="#b9c6c4" roughness={0.58} transparent opacity={0.65} />
          </mesh>
          {/* Supporting capillary loop */}
          <mesh geometry={capillaryGeo} scale={[1, 1 + f * 0.28, 1 + f * 0.28]}>
            <meshStandardMaterial color={capillaryColor} roughness={0.4} metalness={0.05} />
          </mesh>
          {/* Extracellular fibers */}
          {fiberGeos.map((fg, i) => (
            <mesh key={`fib-${i}`} geometry={fg}>
              <meshStandardMaterial color="#b9cec9" roughness={0.7} transparent opacity={0.55} />
            </mesh>
          ))}
        </group>
      )}

      {/* Irregular Organic Tissue Cells */}
      {TISSUE_CELLS.map((c, idx) => (
        <group
          key={c.id}
          ref={(el) => {
            cellGroupRefs.current[idx] = el;
          }}
          position={c.basePos}
          rotation={c.rot}
          userData={{ interactiveId: c.id, interactiveName: c.label }}
          onClick={(e) => {
            e.stopPropagation();
            onSelectPart?.(c.id);
          }}
        >
          {/* Translucent irregular lipid membrane */}
          <mesh geometry={cellGeos[idx]}>
            <meshPhysicalMaterial
              color={membraneColor}
              roughness={c.roughness + f * 0.18}
              transparent
              opacity={0.72 - f * 0.08}
              clearcoat={0.32}
              clearcoatRoughness={0.42}
              emissive={selectedPart === c.id ? '#2f7d7a' : '#3a1a1d'}
              emissiveIntensity={selectedPart === c.id ? 0.28 : f * 0.12}
            />
          </mesh>
          {/* Internal Nucleus */}
          <mesh position={[0.02, 0.01, -0.02]} scale={[1.05, 0.85, 0.92]}>
            <icosahedronGeometry args={[0.11, 2]} />
            <meshStandardMaterial
              color={f > 0.5 ? '#5c3c4f' : '#504b75'}
              roughness={0.55}
            />
          </mesh>
          {/* Generic organelle hint */}
          <mesh position={[-0.1, -0.05, 0.09]} rotation={[0.4, 0.8, 0.2]}>
            <capsuleGeometry args={[0.028, 0.06, 4, 8]} />
            <meshStandardMaterial color="#8eb6b5" roughness={0.5} />
          </mesh>
        </group>
      ))}

      {/* Generic Y-shaped educational antibodies appearing in inflamed/microscopic views */}
      {(f > 0.22 || microscopicSurround) &&
        antibodyPositions.map((pos, i) => {
          const opacity = microscopicSurround ? 0.95 : Math.min(1, (f - 0.22) * 1.6);
          return (
            <group
              key={`ab-${i}`}
              position={[pos[0], pos[1] + (1 - opacity) * 0.15, pos[2]]}
              scale={0.36}
              rotation={[0.3 * i, 0.7 * i, -0.25]}
              userData={{ interactiveId: 'edu_antibody', interactiveName: 'Generic Antibody (Educational)' }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectPart?.('edu_antibody');
              }}
            >
              <mesh position={[0, -0.4, 0]}>
                <capsuleGeometry args={[0.1, 0.55, 6, 10]} />
                <meshStandardMaterial color="#67afb2" transparent opacity={opacity} roughness={0.44} />
              </mesh>
              <mesh position={[-0.28, 0.2, 0]} rotation={[0, 0, 0.62]}>
                <capsuleGeometry args={[0.085, 0.52, 6, 10]} />
                <meshStandardMaterial color="#67afb2" transparent opacity={opacity} roughness={0.44} />
              </mesh>
              <mesh position={[0.28, 0.2, 0]} rotation={[0, 0, -0.62]}>
                <capsuleGeometry args={[0.085, 0.52, 6, 10]} />
                <meshStandardMaterial color="#67afb2" transparent opacity={opacity} roughness={0.44} />
              </mesh>
            </group>
          );
        })}

      {/* 360-degree surrounding illustrative cells in Microscopic View / VR */}
      {surroundCells.map((sc, i) => (
        <mesh
          key={`sc-${i}`}
          geometry={surroundCellGeo}
          position={sc.pos}
          rotation={sc.rot}
          scale={sc.s}
        >
          <meshPhysicalMaterial
            color="#466e74"
            transparent
            opacity={0.36}
            roughness={0.55}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Instanced suspended microscopic particles */}
      <instancedMesh ref={particlesRef} args={[undefined, undefined, particleCount]}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#90bcc0" transparent opacity={0.42} roughness={0.65} />
      </instancedMesh>

      {/* World-space Annotations */}
      {(showLabels || selectedPart === 'c6') && (
        <WorldSpaceAnnotation
          title={f > 0.45 ? 'Altered Cell Appearance' : 'Normal Cell Layer'}
          subtitle="Educational Tissue Cutaway"
          lines={
            f > 0.45
              ? ['Cells swell & lose alignment during', 'general inflammatory illustration.']
              : ['Organized cell sheet resting over', 'supporting matrix & capillary.']
          }
          anchor={[-0.34, 0.42, 0.16]}
          offset={[-1.08, 0.58, 0.2]}
          accent={f > 0.45 ? '#BC4949' : '#347D83'}
        />
      )}
      {showLabels && (f > 0.22 || microscopicSurround) && (
        <WorldSpaceAnnotation
          title="Generic Antibodies"
          subtitle="Illustrative Immune Protein"
          lines={['Separate educational object showing', 'Y-shaped recognition concept.']}
          anchor={[0.58, 0.9, -0.22]}
          offset={[0.92, 0.35, 0.2]}
          accent="#347D83"
        />
      )}
    </group>
  );
};
