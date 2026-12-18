import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AnatomyLayersState, OrganFocus } from '../types';
import { getTissueTextures } from '../components/three/ProceduralTextures';
import { WorldSpaceAnnotation } from './AnnotationSystem';
import { assetManager } from './AssetManager';
import { useAppStore } from '../stores/useAppStore';

interface HumanAnatomySceneProps {
  layers: AnatomyLayersState;
  selectedOrgan: OrganFocus;
  onSelectOrgan: (organ: 'brain' | 'lungs') => void;
  isPaused: boolean;
  hoveredId?: string | null;
  reducedMotion?: boolean;
}

/**
 * Helper to create curved tubular vascular or skeletal geometry from 3D control points.
 */
function makeTube(points: [number, number, number][], radius: number, segs = 28, radial = 8): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(curve, segs, radius, radial, false);
}

/**
 * Sculpted Lathe torso silhouette resembling an adult anatomical cutaway proportion.
 */
function makeTorsoShell(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.05),
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.30, 0.14),
    new THREE.Vector2(0.28, 0.30),
    new THREE.Vector2(0.26, 0.45),
    new THREE.Vector2(0.31, 0.65),
    new THREE.Vector2(0.35, 0.88),
    new THREE.Vector2(0.37, 1.06),
    new THREE.Vector2(0.34, 1.18),
    new THREE.Vector2(0.18, 1.24),
    new THREE.Vector2(0.11, 1.32),
    new THREE.Vector2(0.105, 1.46),
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.scale(1.12, 1.0, 0.68);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted cerebral hemisphere shape with mild cortical gyri/sulci displacement.
 */
function makeHemisphereGeo(side: -1 | 1): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.135, 28, 22);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Elongate anterior-posterior, flatten medial fissure side
    x *= 0.68;
    y *= 0.86;
    z *= 1.16;
    if ((side === 1 && x < 0) || (side === -1 && x > 0)) x *= 0.18;
    const fold = 0.009 * Math.sin(x * 58 + y * 45) * Math.cos(z * 52);
    x += fold;
    y += fold;
    z += fold * 0.7;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted lung lobe geometry with tapered apex and concave diaphragmatic base.
 */
function makeLungGeo(side: -1 | 1): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.165, 28, 24);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Taper superior apex
    const t = (y + 0.165) / 0.33; // 0 bottom, 1 top
    const widthScale = THREE.MathUtils.lerp(1.06, 0.42, t * t);
    x *= widthScale * 0.88;
    z *= widthScale * 0.82;
    y *= 1.48;
    // Cardiac notch on left lung (anatomical left = viewer's right = +X)
    if (side === 1 && x < 0 && y < 0.04 && z > -0.02) {
      x += 0.055 * (1 - Math.abs(y + 0.08) * 3.5);
    }
    // Slight concave base
    if (y < -0.17) {
      const dist = Math.sqrt(x * x + z * z);
      y += Math.max(0, 0.055 - dist * 0.45);
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export const HumanAnatomyScene: React.FC<HumanAnatomySceneProps> = ({
  layers,
  selectedOrgan,
  onSelectOrgan,
  isPaused,
  hoveredId,
  reducedMotion = false,
}) => {
  const updateAssetStatus = useAppStore((s) => s.updateAssetStatus);
  const [externalGLB, setExternalGLB] = React.useState<THREE.Group | null>(null);

  // Probe optional external BodyParts3D / Z-Anatomy GLB on mount
  useEffect(() => {
    let cancelled = false;
    assetManager.probeAndLoad('human_body', updateAssetStatus).then((gltf) => {
      if (!cancelled && gltf) {
        setExternalGLB(gltf.scene);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [updateAssetStatus]);

  const pulseTimeRef = useRef(0);
  const brainHighlightMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const brainHaloRef = useRef<THREE.Mesh>(null);
  const leftLungMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rightLungMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const lungHaloLeftRef = useRef<THREE.Mesh>(null);
  const lungHaloRightRef = useRef<THREE.Mesh>(null);
  const lungGroupRef = useRef<THREE.Group>(null);

  // Textures
  const cortexTex = useMemo(() => getTissueTextures('cortex'), []);
  const lungTex = useMemo(() => getTissueTextures('lung'), []);
  const muscleTex = useMemo(() => getTissueTextures('muscle'), []);
  const boneTex = useMemo(() => getTissueTextures('bone'), []);
  const liverTex = useMemo(() => getTissueTextures('liver'), []);

  // Prebuilt geometries (memoized and properly disposed)
  const geos = useMemo(() => {
    const torso = makeTorsoShell();
    const brainL = makeHemisphereGeo(-1);
    const brainR = makeHemisphereGeo(1);
    const lungR = makeLungGeo(-1); // anatomical right (-X)
    const lungL = makeLungGeo(1); // anatomical left (+X)

    // Ribs (10 curved pairs)
    const ribs: THREE.TubeGeometry[] = [];
    for (let i = 0; i < 9; i++) {
      const y = 1.09 - i * 0.068;
      const w = 0.19 + Math.sin((i / 8) * Math.PI * 0.85) * 0.145;
      const d = 0.14 + Math.sin((i / 8) * Math.PI * 0.8) * 0.085;
      [-1, 1].forEach((side) => {
        const frontEnd = i < 6 ? 0.045 : 0.12 + (i - 6) * 0.03;
        ribs.push(
          makeTube(
            [
              [side * 0.03, y + 0.025, -0.135],
              [side * w * 0.85, y + 0.005, -0.09],
              [side * w, y - 0.015, 0.0],
              [side * w * 0.72, y - 0.03, d * 0.88],
              [side * frontEnd, y - 0.035, d * 0.96],
            ],
            0.011,
            20,
            6,
          ),
        );
      });
    }

    // Major Arterial Tree
    const aortaArch = makeTube(
      [
        [0.02, 0.92, 0.02],
        [0.01, 1.07, 0.01],
        [-0.025, 1.11, -0.03],
        [-0.02, 0.98, -0.075],
        [-0.015, 0.34, -0.06],
      ],
      0.019,
      36,
      8,
    );
    const carotidR = makeTube(
      [
        [-0.02, 1.10, -0.01],
        [-0.048, 1.24, 0.0],
        [-0.055, 1.56, 0.01],
      ],
      0.01,
    );
    const carotidL = makeTube(
      [
        [0.02, 1.10, -0.01],
        [0.048, 1.24, 0.0],
        [0.055, 1.56, 0.01],
      ],
      0.01,
    );
    const iliacArtR = makeTube(
      [
        [-0.015, 0.34, -0.06],
        [-0.09, 0.14, -0.02],
        [-0.14, -0.18, 0.01],
        [-0.145, -0.82, 0.01],
      ],
      0.013,
    );
    const iliacArtL = makeTube(
      [
        [-0.015, 0.34, -0.06],
        [0.09, 0.14, -0.02],
        [0.14, -0.18, 0.01],
        [0.145, -0.82, 0.01],
      ],
      0.013,
    );
    const brachialArtR = makeTube(
      [
        [-0.03, 1.10, -0.01],
        [-0.25, 1.14, -0.01],
        [-0.44, 0.92, 0.01],
        [-0.51, 0.42, 0.03],
      ],
      0.01,
    );
    const brachialArtL = makeTube(
      [
        [0.03, 1.10, -0.01],
        [0.25, 1.14, -0.01],
        [0.44, 0.92, 0.01],
        [0.51, 0.42, 0.03],
      ],
      0.01,
    );

    // Major Venous Tree
    const venaCava = makeTube(
      [
        [-0.055, 1.48, 0.02],
        [-0.052, 1.18, 0.01],
        [-0.04, 0.94, 0.015],
        [-0.045, 0.34, -0.035],
      ],
      0.017,
    );
    const jugularL = makeTube(
      [
        [0.058, 1.48, 0.02],
        [0.055, 1.22, 0.01],
        [-0.035, 1.07, 0.01],
      ],
      0.01,
    );
    const iliacVeinR = makeTube(
      [
        [-0.045, 0.34, -0.035],
        [-0.12, 0.14, -0.005],
        [-0.165, -0.22, 0.015],
        [-0.17, -0.82, 0.02],
      ],
      0.012,
    );
    const iliacVeinL = makeTube(
      [
        [-0.045, 0.34, -0.035],
        [0.12, 0.14, -0.005],
        [0.165, -0.22, 0.015],
        [0.17, -0.82, 0.02],
      ],
      0.012,
    );

    // Sculpted Intestines (continuous folded coil)
    const intestinePts: [number, number, number][] = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      const y = 0.45 - t * 0.25;
      const x = Math.sin(t * Math.PI * 6) * 0.125;
      const z = 0.075 + Math.cos(t * Math.PI * 5) * 0.025;
      intestinePts.push([x, y, z]);
    }
    const intestines = makeTube(intestinePts, 0.024, 68, 8);

    // Stomach J-curve
    const stomach = makeTube(
      [
        [0.02, 0.68, 0.02],
        [0.09, 0.63, 0.07],
        [0.12, 0.54, 0.08],
        [0.05, 0.49, 0.06],
        [0.0, 0.52, 0.03],
      ],
      0.044,
      24,
      10,
    );

    // Trachea
    const trachea = makeTube(
      [
        [0, 1.33, 0.01],
        [0, 1.07, 0.0],
      ],
      0.024,
      12,
      10,
    );

    // Spinal cord
    const spinalCord = makeTube(
      [
        [0, 1.56, -0.05],
        [0, 1.24, -0.10],
        [0, 0.78, -0.135],
        [0, 0.26, -0.11],
      ],
      0.016,
      24,
      8,
    );

    return {
      torso,
      brainL,
      brainR,
      lungR,
      lungL,
      ribs,
      aortaArch,
      carotidR,
      carotidL,
      iliacArtR,
      iliacArtL,
      brachialArtR,
      brachialArtL,
      venaCava,
      jugularL,
      iliacVeinR,
      iliacVeinL,
      intestines,
      stomach,
      trachea,
      spinalCord,
    };
  }, []);

  useEffect(() => {
    return () => {
      geos.torso.dispose();
      geos.brainL.dispose();
      geos.brainR.dispose();
      geos.lungR.dispose();
      geos.lungL.dispose();
      geos.ribs.forEach((r) => r.dispose());
      geos.aortaArch.dispose();
      geos.carotidR.dispose();
      geos.carotidL.dispose();
      geos.iliacArtR.dispose();
      geos.iliacArtL.dispose();
      geos.brachialArtR.dispose();
      geos.brachialArtL.dispose();
      geos.venaCava.dispose();
      geos.jugularL.dispose();
      geos.iliacVeinR.dispose();
      geos.iliacVeinL.dispose();
      geos.intestines.dispose();
      geos.stomach.dispose();
      geos.trachea.dispose();
      geos.spinalCord.dispose();
    };
  }, [geos]);

  // Subtle slow clinical pulse (~2.6s period) for brain and both lungs + gentle breathing
  useFrame((_, delta) => {
    if (!isPaused && !reducedMotion) {
      pulseTimeRef.current += delta;
    }
    const t = pulseTimeRef.current;
    // Period = ~2.6s (angular freq ~2.41 rad/s), smooth sine 0..1
    const pulse = reducedMotion ? 0.45 : (Math.sin(t * 2.42) + 1) * 0.5;
    const brainSelected = selectedOrgan === 'brain' || hoveredId === 'brain';
    const lungsSelected = selectedOrgan === 'lungs' || hoveredId === 'lungs';

    if (brainHighlightMatRef.current) {
      brainHighlightMatRef.current.emissiveIntensity = brainSelected ? 0.52 : 0.14 + pulse * 0.24;
    }
    if (brainHaloRef.current) {
      const mat = brainHaloRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = brainSelected ? 0.34 : 0.08 + pulse * 0.14;
      const sc = brainSelected ? 1.12 : 1.04 + pulse * 0.045;
      brainHaloRef.current.scale.setScalar(sc);
    }

    const lungIntensity = lungsSelected ? 0.48 : 0.12 + pulse * 0.22;
    if (leftLungMatRef.current) leftLungMatRef.current.emissiveIntensity = lungIntensity;
    if (rightLungMatRef.current) rightLungMatRef.current.emissiveIntensity = lungIntensity;

    [lungHaloLeftRef.current, lungHaloRightRef.current].forEach((m) => {
      if (!m) return;
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = lungsSelected ? 0.32 : 0.07 + pulse * 0.13;
      m.scale.setScalar(lungsSelected ? 1.1 : 1.03 + pulse * 0.04);
    });

    // Subtle resting breathing motion
    if (lungGroupRef.current && !reducedMotion) {
      const breath = Math.sin(t * 1.45) * 0.025;
      lungGroupRef.current.scale.set(1 + breath, 1 + breath * 0.55, 1 + breath * 1.1);
    }
  });

  // Obstruction fade when an organ is selected
  const obstructingOpacity = selectedOrgan ? 0.16 : 0.72;
  const shellOpacity = selectedOrgan ? 0.08 : 0.22;

  if (externalGLB) {
    return (
      <group position={[0, -0.8, 0]}>
        <primitive object={externalGLB} />
      </group>
    );
  }

  return (
    <group position={[0, -0.35, 0]}>
      {/* CLINICAL FLOOR RING */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.62, 0]} receiveShadow>
        <ringGeometry args={[0.72, 0.76, 64]} />
        <meshBasicMaterial color="#347D83" transparent opacity={0.35} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.625, 0]} receiveShadow>
        <circleGeometry args={[1.35, 64]} />
        <meshStandardMaterial color="#0e1b24" roughness={0.92} />
      </mesh>

      {/* OUTER TRANSLUCENT CUTAWAY BODY SILHOUETTE */}
      {layers.outerTissue && (
        <group name="outer_tissue">
          {/* Torso */}
          <mesh geometry={geos.torso}>
            <meshPhysicalMaterial
              color="#cfdce0"
              transparent
              opacity={shellOpacity}
              roughness={0.35}
              metalness={0.0}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Head outline */}
          <mesh position={[0, 1.62, 0]} scale={[0.92, 1.12, 1.0]}>
            <sphereGeometry args={[0.205, 28, 24]} />
            <meshPhysicalMaterial
              color="#cfdce0"
              transparent
              opacity={selectedOrgan === 'brain' ? 0.07 : shellOpacity}
              roughness={0.35}
              depthWrite={false}
            />
          </mesh>
          {/* Arms translucent envelope */}
          {[-1, 1].map((side) => (
            <group key={`arm-env-${side}`}>
              <mesh position={[side * 0.44, 0.94, 0]} rotation={[0, 0, side * 0.14]}>
                <capsuleGeometry args={[0.068, 0.38, 8, 16]} />
                <meshPhysicalMaterial color="#c4d3d8" transparent opacity={shellOpacity * 0.75} depthWrite={false} />
              </mesh>
              <mesh position={[side * 0.51, 0.42, 0.025]} rotation={[0, 0, side * 0.08]}>
                <capsuleGeometry args={[0.052, 0.38, 8, 16]} />
                <meshPhysicalMaterial color="#c4d3d8" transparent opacity={shellOpacity * 0.75} depthWrite={false} />
              </mesh>
            </group>
          ))}
          {/* Legs translucent envelope */}
          {[-1, 1].map((side) => (
            <group key={`leg-env-${side}`}>
              <mesh position={[side * 0.155, -0.34, 0]}>
                <capsuleGeometry args={[0.105, 0.62, 8, 16]} />
                <meshPhysicalMaterial color="#c4d3d8" transparent opacity={shellOpacity * 0.8} depthWrite={false} />
              </mesh>
              <mesh position={[side * 0.155, -1.08, 0]}>
                <capsuleGeometry args={[0.075, 0.68, 8, 16]} />
                <meshPhysicalMaterial color="#c4d3d8" transparent opacity={shellOpacity * 0.8} depthWrite={false} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* MUSCULAR SYSTEM LAYER (partial cutaway revealing thorax & cranium) */}
      {layers.muscles && (
        <group name="muscular_system">
          {/* Deltoid & upper arm muscles */}
          {[-1, 1].map((side) => (
            <group key={`muscle-arm-${side}`}>
              <mesh position={[side * 0.40, 1.13, -0.02]} scale={[1.05, 0.9, 0.9]}>
                <sphereGeometry args={[0.095, 16, 14]} />
                <meshStandardMaterial
                  map={muscleTex.map}
                  bumpMap={muscleTex.bumpMap}
                  bumpScale={0.015}
                  color="#9d4b46"
                  transparent
                  opacity={obstructingOpacity}
                  roughness={0.68}
                />
              </mesh>
              <mesh position={[side * 0.445, 0.90, -0.01]} rotation={[0, 0, side * 0.14]}>
                <capsuleGeometry args={[0.046, 0.30, 8, 12]} />
                <meshStandardMaterial
                  map={muscleTex.map}
                  color="#944642"
                  transparent
                  opacity={obstructingOpacity}
                  roughness={0.7}
                />
              </mesh>
            </group>
          ))}
          {/* Quadriceps & calf anatomical musculature */}
          {[-1, 1].map((side) => (
            <group key={`muscle-leg-${side}`}>
              <mesh position={[side * 0.155, -0.32, 0.015]}>
                <capsuleGeometry args={[0.076, 0.56, 8, 14]} />
                <meshStandardMaterial
                  map={muscleTex.map}
                  bumpMap={muscleTex.bumpMap}
                  bumpScale={0.018}
                  color="#914440"
                  transparent
                  opacity={selectedOrgan ? 0.35 : 0.78}
                  roughness={0.66}
                />
              </mesh>
              <mesh position={[side * 0.155, -1.04, -0.015]}>
                <capsuleGeometry args={[0.052, 0.52, 8, 14]} />
                <meshStandardMaterial
                  map={muscleTex.map}
                  color="#8c423d"
                  transparent
                  opacity={selectedOrgan ? 0.35 : 0.78}
                  roughness={0.68}
                />
              </mesh>
            </group>
          ))}
          {/* Posterior back muscles (so back view looks rich & anatomical) */}
          {[-1, 1].map((side) => (
            <mesh key={`back-muscle-${side}`} position={[side * 0.14, 0.86, -0.145]} scale={[0.9, 1.8, 0.45]}>
              <sphereGeometry args={[0.14, 16, 14]} />
              <meshStandardMaterial
                map={muscleTex.map}
                color="#8c433e"
                transparent
                opacity={selectedOrgan ? 0.25 : 0.76}
                roughness={0.7}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* SKELETAL SYSTEM */}
      {layers.skeleton && (
        <group name="skeletal_system">
          {/* Cutaway cranial vault (open anteriorly to clearly see highlighted brain) */}
          <mesh position={[0, 1.62, -0.035]} scale={[0.88, 1.0, 0.92]}>
            <sphereGeometry args={[0.175, 22, 18, Math.PI * 0.85, Math.PI * 1.3]} />
            <meshStandardMaterial
              map={boneTex.map}
              color="#d8cfb8"
              side={THREE.DoubleSide}
              transparent
              opacity={selectedOrgan === 'brain' ? 0.25 : 0.75}
              roughness={0.75}
            />
          </mesh>
          {/* Jaw / Mandible */}
          <mesh position={[0, 1.44, 0.05]} rotation={[0.22, 0, 0]}>
            <torusGeometry args={[0.095, 0.018, 8, 18, Math.PI]} />
            <meshStandardMaterial map={boneTex.map} color="#d6cbb4" roughness={0.78} transparent opacity={selectedOrgan === 'brain' ? 0.28 : 0.85} />
          </mesh>
          {/* Vertebral column */}
          {Array.from({ length: 20 }).map((_, i) => (
            <mesh key={`vert-${i}`} position={[0, 1.36 - i * 0.058, -0.125 + Math.sin(i * 0.22) * 0.018]}>
              <cylinderGeometry args={[0.032, 0.035, 0.042, 10]} />
              <meshStandardMaterial map={boneTex.map} color="#d8cfb8" roughness={0.75} />
            </mesh>
          ))}
          {/* Sternum */}
          <mesh position={[0, 0.95, 0.19]}>
            <boxGeometry args={[0.058, 0.30, 0.018]} />
            <meshStandardMaterial
              map={boneTex.map}
              color="#ddd4c0"
              roughness={0.72}
              transparent
              opacity={selectedOrgan === 'lungs' ? 0.16 : 0.52}
            />
          </mesh>
          {/* Clavicles */}
          {[-1, 1].map((side) => (
            <mesh key={`clav-${side}`} position={[side * 0.18, 1.18, 0.06]} rotation={[0, 0, side * -0.15]}>
              <cylinderGeometry args={[0.013, 0.013, 0.34, 8]} />
              <meshStandardMaterial map={boneTex.map} color="#ddd4c0" roughness={0.74} />
            </mesh>
          ))}
          {/* Curved Ribcage */}
          {geos.ribs.map((ribGeo, idx) => (
            <mesh key={`rib-${idx}`} geometry={ribGeo}>
              <meshStandardMaterial
                map={boneTex.map}
                color="#d8ceb7"
                roughness={0.74}
                transparent
                opacity={selectedOrgan === 'lungs' ? 0.16 : 0.56}
              />
            </mesh>
          ))}
          {/* Pelvis */}
          <group position={[0, 0.15, -0.02]}>
            {[-1, 1].map((side) => (
              <mesh key={`hip-${side}`} position={[side * 0.15, 0.02, 0]} rotation={[0.25, side * 0.45, side * -0.35]} scale={[1.1, 0.9, 0.4]}>
                <sphereGeometry args={[0.135, 16, 12]} />
                <meshStandardMaterial map={boneTex.map} color="#d6ccb5" roughness={0.76} />
              </mesh>
            ))}
          </group>
          {/* Long bones (humeri, femurs, tibiae) */}
          {[-1, 1].map((side) => (
            <group key={`longbones-${side}`}>
              <mesh position={[side * 0.44, 0.93, -0.01]} rotation={[0, 0, side * 0.14]}>
                <cylinderGeometry args={[0.02, 0.018, 0.48, 8]} />
                <meshStandardMaterial map={boneTex.map} color="#dfd7c4" roughness={0.76} />
              </mesh>
              <mesh position={[side * 0.51, 0.43, 0.02]} rotation={[0, 0, side * 0.08]}>
                <cylinderGeometry args={[0.015, 0.013, 0.44, 8]} />
                <meshStandardMaterial map={boneTex.map} color="#dfd7c4" roughness={0.76} />
              </mesh>
              <mesh position={[side * 0.155, -0.32, 0]}>
                <cylinderGeometry args={[0.028, 0.024, 0.72, 10]} />
                <meshStandardMaterial map={boneTex.map} color="#dfd7c4" roughness={0.76} />
              </mesh>
              <mesh position={[side * 0.155, -1.07, 0]}>
                <cylinderGeometry args={[0.022, 0.018, 0.72, 10]} />
                <meshStandardMaterial map={boneTex.map} color="#dfd7c4" roughness={0.76} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* ARTERIES */}
      {layers.arteries && (
        <group name="arteries">
          {[geos.aortaArch, geos.carotidR, geos.carotidL, geos.iliacArtR, geos.iliacArtL, geos.brachialArtR, geos.brachialArtL].map(
            (g, i) => (
              <mesh key={`art-${i}`} geometry={g}>
                <meshStandardMaterial color="#a82d34" roughness={0.42} metalness={0.05} />
              </mesh>
            ),
          )}
        </group>
      )}

      {/* VEINS */}
      {layers.veins && (
        <group name="veins">
          {[geos.venaCava, geos.jugularL, geos.iliacVeinR, geos.iliacVeinL].map((g, i) => (
            <mesh key={`vein-${i}`} geometry={g}>
              <meshStandardMaterial color="#2f5c8a" roughness={0.48} metalness={0.05} />
            </mesh>
          ))}
        </group>
      )}

      {/* INTERNAL ORGANS */}
      {layers.organs && (
        <group name="internal_organs">
          {/* Spinal Cord */}
          <mesh geometry={geos.spinalCord}>
            <meshStandardMaterial color="#d8c8a2" roughness={0.62} />
          </mesh>

          {/* Trachea */}
          <mesh geometry={geos.trachea}>
            <meshStandardMaterial color="#c9b4b0" roughness={0.65} />
          </mesh>

          {/* Heart */}
          <group position={[0.035, 0.87, 0.045]} rotation={[0.1, 0.25, -0.3]}>
            <mesh scale={[0.9, 1.15, 0.85]}>
              <sphereGeometry args={[0.088, 22, 18]} />
              <meshStandardMaterial color="#8f242c" roughness={0.45} metalness={0.06} />
            </mesh>
          </group>

          {/* Liver */}
          <mesh position={[-0.105, 0.63, 0.055]} scale={[1.28, 0.65, 0.78]} rotation={[0, 0, -0.18]}>
            <sphereGeometry args={[0.125, 22, 16]} />
            <meshStandardMaterial
              map={liverTex.map}
              bumpMap={liverTex.bumpMap}
              bumpScale={0.012}
              color="#7a342c"
              roughness={0.48}
            />
          </mesh>

          {/* Stomach */}
          <mesh geometry={geos.stomach}>
            <meshStandardMaterial color="#b67565" roughness={0.58} />
          </mesh>

          {/* Intestines */}
          <mesh geometry={geos.intestines}>
            <meshStandardMaterial color="#c58875" roughness={0.62} />
          </mesh>

          {/* Kidneys */}
          {[-1, 1].map((side) => (
            <mesh key={`kidney-${side}`} position={[side * 0.115, 0.56, -0.06]} scale={[0.72, 1.18, 0.62]}>
              <sphereGeometry args={[0.052, 16, 12]} />
              <meshStandardMaterial color="#7b3838" roughness={0.5} />
            </mesh>
          ))}
        </group>
      )}

      {/* ============================================================
          HIGHLIGHTED BRAIN (Clinically documented neurological focus)
          Selectable via click, touch, gaze dwell, or remote
         ============================================================ */}
      <group
        position={[0, 1.66, 0.0]}
        userData={{ interactiveId: 'brain', interactiveName: 'Brain (CNS — Encephalitis context)' }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectOrgan('brain');
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh
          geometry={geos.brainL}
          position={[-0.058, 0, 0]}
          userData={{ interactiveId: 'brain', interactiveName: 'Brain (CNS — Encephalitis context)' }}
        >
          <meshStandardMaterial
            ref={brainHighlightMatRef}
            map={cortexTex.map}
            bumpMap={cortexTex.bumpMap}
            bumpScale={0.025}
            color="#dfbab2"
            emissive="#bc4949"
            emissiveIntensity={0.28}
            roughness={0.56}
          />
        </mesh>
        <mesh
          geometry={geos.brainR}
          position={[0.058, 0, 0]}
          userData={{ interactiveId: 'brain', interactiveName: 'Brain (CNS — Encephalitis context)' }}
        >
          <meshStandardMaterial
            map={cortexTex.map}
            bumpMap={cortexTex.bumpMap}
            bumpScale={0.025}
            color="#dfbab2"
            emissive="#bc4949"
            emissiveIntensity={selectedOrgan === 'brain' ? 0.52 : 0.24}
            roughness={0.56}
          />
        </mesh>
        {/* Cerebellum */}
        <mesh position={[0, -0.095, -0.085]} scale={[1.15, 0.65, 0.72]}>
          <sphereGeometry args={[0.085, 18, 14]} />
          <meshStandardMaterial color="#c4948a" emissive="#bc4949" emissiveIntensity={0.14} roughness={0.65} />
        </mesh>
        {/* Soft X-ray pulse halo (visible even if partially obstructed) */}
        <mesh ref={brainHaloRef}>
          <sphereGeometry args={[0.195, 20, 16]} />
          <meshBasicMaterial
            color="#bc4949"
            transparent
            opacity={0.14}
            depthTest={false}
            depthWrite={false}
            side={THREE.BackSide}
          />
        </mesh>
      </group>

      {/* ============================================================
          HIGHLIGHTED LUNGS (Clinically documented respiratory focus)
          ============================================================ */}
      <group
        ref={lungGroupRef}
        position={[0, 0.94, 0.02]}
        userData={{ interactiveId: 'lungs', interactiveName: 'Lungs (Respiratory context)' }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectOrgan('lungs');
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Anatomical Right Lung (-X viewer left) */}
        <group position={[-0.145, 0, 0]}>
          <mesh
            geometry={geos.lungR}
            userData={{ interactiveId: 'lungs', interactiveName: 'Lungs (Respiratory context)' }}
          >
            <meshStandardMaterial
              ref={rightLungMatRef}
              map={lungTex.map}
              bumpMap={lungTex.bumpMap}
              bumpScale={0.02}
              color="#cf8d92"
              emissive="#bc4949"
              emissiveIntensity={0.22}
              roughness={0.58}
            />
          </mesh>
          <mesh ref={lungHaloRightRef}>
            <sphereGeometry args={[0.185, 18, 14]} />
            <meshBasicMaterial
              color="#bc4949"
              transparent
              opacity={0.12}
              depthTest={false}
              depthWrite={false}
              side={THREE.BackSide}
            />
          </mesh>
        </group>

        {/* Anatomical Left Lung (+X viewer right) */}
        <group position={[0.145, 0, 0]}>
          <mesh
            geometry={geos.lungL}
            userData={{ interactiveId: 'lungs', interactiveName: 'Lungs (Respiratory context)' }}
          >
            <meshStandardMaterial
              ref={leftLungMatRef}
              map={lungTex.map}
              bumpMap={lungTex.bumpMap}
              bumpScale={0.02}
              color="#cf8d92"
              emissive="#bc4949"
              emissiveIntensity={0.22}
              roughness={0.58}
            />
          </mesh>
          <mesh ref={lungHaloLeftRef}>
            <sphereGeometry args={[0.185, 18, 14]} />
            <meshBasicMaterial
              color="#bc4949"
              transparent
              opacity={0.12}
              depthTest={false}
              depthWrite={false}
              side={THREE.BackSide}
            />
          </mesh>
        </group>
      </group>

      {/* WORLD-SPACE 3D ANNOTATIONS (Visible when labels toggled OR organ selected) */}
      {(layers.labels || selectedOrgan === 'brain') && (
        <WorldSpaceAnnotation
          title="Brain"
          subtitle="Central Nervous System"
          lines={[
            'Documented Nipah complication: encephalitis',
            '(inflammation of brain tissue).',
            'Symptoms: headache, confusion, drowsiness.',
          ]}
          anchor={[0.14, 1.68, 0.04]}
          offset={[0.78, 0.18, 0.15]}
          accent="#BC4949"
        />
      )}

      {(layers.labels || selectedOrgan === 'lungs') && (
        <WorldSpaceAnnotation
          title="Lungs"
          subtitle="Respiratory System"
          lines={[
            'Documented Nipah complication: respiratory',
            'illness and acute distress.',
            'Symptoms: cough, difficulty breathing.',
          ]}
          anchor={[0.25, 0.96, 0.06]}
          offset={[0.78, 0.08, 0.18]}
          accent="#BC4949"
        />
      )}

      {layers.labels && !selectedOrgan && (
        <WorldSpaceAnnotation
          title="Heart & Great Vessels"
          subtitle="Cardiovascular System"
          lines={[
            'Shown in natural anatomical colors for',
            'spatial reference during exploration.',
          ]}
          anchor={[-0.02, 0.87, 0.09]}
          offset={[-0.95, -0.15, 0.18]}
          accent="#347D83"
        />
      )}
    </group>
  );
};
