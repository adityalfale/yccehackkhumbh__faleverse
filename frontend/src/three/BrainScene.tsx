import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getTissueTextures } from '../components/three/ProceduralTextures';
import { WorldSpaceAnnotation } from './AnnotationSystem';
import { assetManager } from './AssetManager';
import { useAppStore } from '../stores/useAppStore';

interface BrainSceneProps {
  crossSection: boolean;
  showInflammationEdu: boolean;
  showLabels: boolean;
  isPaused: boolean;
  inflammationFactor?: number;
  onSelectPart?: (partId: string) => void;
  selectedPart?: string | null;
}

function shapeHemispherePoint(nx: number, ny: number, nz: number, side: -1 | 1): {
  pos: THREE.Vector3;
  foldVal: number;
} {
  let x = nx * 0.69;
  let y = ny * 0.86;
  let z = nz * 1.18;

  if ((side === 1 && x < 0) || (side === -1 && x > 0)) {
    x *= 0.11;
  }

  if (y < -0.05 && z > -0.25 && z < 0.62) {
    const tBell = Math.sin(((z + 0.25) / 0.87) * Math.PI);
    x += side * 0.14 * tBell * Math.max(0, 1 - Math.abs(y + 0.28) * 2.2);
    y -= 0.06 * tBell * Math.max(0, 1 - Math.abs(y + 0.35) * 2.0);
  }

  if (z > 0.35) {
    const frontT = (z - 0.35) / 0.83;
    x *= 1 - frontT * 0.14;
    y *= 1 - frontT * 0.12;
  }

  if (y < -0.35 && z > 0.15) {
    y = THREE.MathUtils.lerp(y, -0.35, 0.55);
  }

  const g1 = Math.sin(x * 13.8 + y * 9.4 + Math.cos(z * 8.2) * 1.4);
  const g2 = Math.cos(z * 14.5 - y * 11.4 + Math.sin(x * 10.6) * 1.25);
  const g3 = Math.sin((x + z) * 21.0 - y * 17.5);
  const foldRaw = g1 * 0.5 + g2 * 0.35 + g3 * 0.15;
  const ridge = foldRaw >= 0 ? Math.pow(foldRaw, 0.72) : -Math.pow(-foldRaw, 1.35) * 1.15;

  const distSylvian = Math.abs(y - (-0.08 + z * 0.18));
  const sylvianMask =
    Math.abs(x) > 0.25 && z > -0.25 && z < 0.72 ? Math.exp(-Math.pow(distSylvian / 0.085, 2)) : 0;

  const isMedial = (side === 1 && nx < -0.06) || (side === -1 && nx > 0.06);
  const mask = isMedial ? 0.12 : 1.0;

  const disp = (ridge * 0.052 - sylvianMask * 0.075) * mask;
  const len = Math.sqrt(x * x + y * y + z * z) || 1;
  return {
    pos: new THREE.Vector3(x + (x / len) * disp, y + (y / len) * disp, z + (z / len) * disp),
    foldVal: THREE.MathUtils.clamp((ridge - sylvianMask * 0.9 + 1) * 0.5, 0, 1),
  };
}

function makeDetailedHemisphere(side: -1 | 1): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1.0, 72, 56);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const sulcusColor = new THREE.Color('#804744');
  const gyrusColor = new THREE.Color('#e2c0b5');
  const tempColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i);
    const ny = pos.getY(i);
    const nz = pos.getZ(i);
    const { pos: shaped, foldVal } = shapeHemispherePoint(nx, ny, nz, side);
    pos.setXYZ(i, shaped.x, shaped.y, shaped.z);

    tempColor.copy(sulcusColor).lerp(gyrusColor, Math.pow(foldVal, 0.78));
    colors[i * 3] = tempColor.r;
    colors[i * 3 + 1] = tempColor.g;
    colors[i * 3 + 2] = tempColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function makeSurfaceVessel(
  sphericalPts: [number, number][],
  side: -1 | 1,
  radius: number,
  offsetX: number,
  offsetY: number,
): THREE.TubeGeometry {
  const curvePts = sphericalPts.map(([theta, phi]) => {
    const nx = Math.sin(phi) * Math.cos(theta);
    const ny = Math.cos(phi);
    const nz = Math.sin(phi) * Math.sin(theta);
    const { pos } = shapeHemispherePoint(nx, ny, nz, side);
    const n = pos.clone().normalize();
    pos.addScaledVector(n, 0.012);
    pos.x += offsetX;
    pos.y += offsetY;
    return pos;
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 40, radius, 8, false);
}

export const BrainScene: React.FC<BrainSceneProps> = ({
  crossSection,
  showInflammationEdu,
  showLabels,
  isPaused,
  inflammationFactor = 0,
  onSelectPart,
  selectedPart,
}) => {
  const updateAssetStatus = useAppStore((s) => s.updateAssetStatus);
  const [externalGLB, setExternalGLB] = useState<THREE.Group | null>(null);
  const groupRef = useRef<THREE.Group>(null);
  const inflameRef = useRef<THREE.Mesh>(null);
  const tRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    assetManager.probeAndLoad('brain', updateAssetStatus).then((gltf) => {
      if (!cancelled && gltf) setExternalGLB(gltf.scene);
    });
    return () => {
      cancelled = true;
    };
  }, [updateAssetStatus]);

  const cortexTex = useMemo(() => getTissueTextures('cortex'), []);

  const geos = useMemo(() => {
    const leftHemi = makeDetailedHemisphere(-1);
    const rightHemi = makeDetailedHemisphere(1);

    const cerebellum = new THREE.SphereGeometry(0.56, 48, 36);
    const cp = cerebellum.attributes.position;
    const cColors = new Float32Array(cp.count * 3);
    const cDark = new THREE.Color('#7d4945');
    const cLight = new THREE.Color('#cf9f96');
    const cTmp = new THREE.Color();
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i) * 1.18;
      let y = cp.getY(i) * 0.62;
      let z = cp.getZ(i) * 0.78;
      const foliaWave = Math.sin(y * 44.0 + Math.abs(x) * 4.5);
      z += foliaWave * 0.018;
      y += foliaWave * 0.006;
      cp.setXYZ(i, x, y, z);
      cTmp.copy(cDark).lerp(cLight, (foliaWave + 1) * 0.5);
      cColors[i * 3] = cTmp.r;
      cColors[i * 3 + 1] = cTmp.g;
      cColors[i * 3 + 2] = cTmp.b;
    }
    cerebellum.setAttribute('color', new THREE.BufferAttribute(cColors, 3));
    cerebellum.computeVertexNormals();

    const stemPts = [
      new THREE.Vector2(0.01, -1.24),
      new THREE.Vector2(0.095, -1.20),
      new THREE.Vector2(0.115, -0.95),
      new THREE.Vector2(0.135, -0.72),
      new THREE.Vector2(0.185, -0.52),
      new THREE.Vector2(0.175, -0.35),
      new THREE.Vector2(0.13, -0.18),
      new THREE.Vector2(0.15, 0.0),
    ];
    const stem = new THREE.LatheGeometry(stemPts, 28);
    stem.scale(1.0, 1.0, 0.88);
    stem.rotateX(0.24);
    stem.translate(0, -0.02, -0.16);
    stem.computeVertexNormals();

    const vessels = [
      makeSurfaceVessel([[0.65, 1.55], [0.25, 1.25], [-0.2, 1.02], [-0.65, 0.92], [-1.05, 1.15]], 1, 0.013, 0.075, 0.22),
      makeSurfaceVessel([[0.35, 1.32], [0.1, 0.92], [-0.15, 0.65]], 1, 0.009, 0.075, 0.22),
      makeSurfaceVessel([[0.85, 1.72], [0.52, 1.88], [0.1, 1.98]], 1, 0.0085, 0.075, 0.22),
      makeSurfaceVessel([[2.49, 1.55], [2.89, 1.25], [3.34, 1.02], [3.79, 0.92], [4.19, 1.15]], -1, 0.013, -0.075, 0.22),
      makeSurfaceVessel([[2.79, 1.32], [3.04, 0.92], [3.29, 0.65]], -1, 0.009, -0.075, 0.22),
      makeSurfaceVessel([[2.29, 1.72], [2.62, 1.88], [3.04, 1.98]], -1, 0.0085, -0.075, 0.22),
    ];

    const veins = [
      makeSurfaceVessel([[0.9, 1.08], [0.45, 0.72], [0.05, 0.56]], 1, 0.01, 0.075, 0.22),
      makeSurfaceVessel([[2.24, 1.08], [2.69, 0.72], [3.09, 0.56]], -1, 0.01, -0.075, 0.22),
    ];

    return { leftHemi, rightHemi, cerebellum, vessels, veins, stem };
  }, []);

  useEffect(() => {
    return () => {
      geos.leftHemi.dispose();
      geos.rightHemi.dispose();
      geos.cerebellum.dispose();
      geos.vessels.forEach((v) => v.dispose());
      geos.veins.forEach((v) => v.dispose());
      geos.stem.dispose();
    };
  }, [geos]);

  const effectiveInflame = Math.max(inflammationFactor, showInflammationEdu ? 0.65 : 0);

  useFrame((_, delta) => {
    if (!isPaused) tRef.current += delta;
    if (groupRef.current && !isPaused) {
      const p = Math.sin(tRef.current * 1.45) * 0.004;
      groupRef.current.scale.setScalar(1.12 + p);
    }
    if (inflameRef.current && effectiveInflame > 0.05) {
      const p = (Math.sin(tRef.current * 1.9) + 1) * 0.5;
      const mat = inflameRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = effectiveInflame * (0.1 + p * 0.12);
      inflameRef.current.scale.setScalar(1.0 + effectiveInflame * 0.08 + p * 0.06);
    }
  });

  if (externalGLB) {
    return <primitive object={externalGLB} scale={1.15} />;
  }

  const tissueTint = useMemo(
    () => new THREE.Color('#f4e8e3').lerp(new THREE.Color('#d9a4a2'), effectiveInflame * 0.55),
    [effectiveInflame],
  );

  return (
    <group ref={groupRef} position={[0, 0.06, 0]} scale={1.12}>
      <mesh
        geometry={geos.leftHemi}
        position={[-0.075, 0.22, 0]}
        castShadow
        receiveShadow
        userData={{ interactiveId: 'cerebrum', interactiveName: 'Cerebral Hemisphere' }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart?.('cerebrum');
        }}
      >
        <meshPhysicalMaterial
          vertexColors
          map={cortexTex.map}
          bumpMap={cortexTex.bumpMap}
          bumpScale={0.042}
          roughnessMap={cortexTex.roughnessMap}
          color={tissueTint}
          roughness={0.48}
          metalness={0.02}
          clearcoat={0.28}
          clearcoatRoughness={0.46}
          emissive={selectedPart === 'cerebrum' ? '#2c6f75' : '#4a1d1f'}
          emissiveIntensity={selectedPart === 'cerebrum' ? 0.2 : effectiveInflame * 0.12}
        />
      </mesh>

      <mesh
        geometry={geos.rightHemi}
        position={[crossSection ? 0.54 : 0.075, 0.22, 0]}
        castShadow
        receiveShadow
        userData={{ interactiveId: 'cerebrum', interactiveName: 'Cerebral Hemisphere' }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart?.('cerebrum');
        }}
      >
        <meshPhysicalMaterial
          vertexColors
          map={cortexTex.map}
          bumpMap={cortexTex.bumpMap}
          bumpScale={0.042}
          roughnessMap={cortexTex.roughnessMap}
          color={tissueTint}
          transparent={crossSection}
          opacity={crossSection ? 0.2 : 1.0}
          roughness={0.48}
          clearcoat={0.28}
          clearcoatRoughness={0.46}
        />
      </mesh>

      {crossSection && (
        <group position={[0.02, 0.2, 0]}>
          <mesh position={[0, 0.13, 0.05]} rotation={[0, Math.PI / 2, 0]} scale={[1.45, 0.65, 0.55]}>
            <torusGeometry args={[0.32, 0.068, 16, 36, Math.PI]} />
            <meshStandardMaterial color="#ece3d5" roughness={0.6} />
          </mesh>
          <mesh position={[0, -0.02, -0.02]} scale={[0.7, 0.85, 1.15]}>
            <sphereGeometry args={[0.2, 22, 18]} />
            <meshStandardMaterial color="#c89e98" roughness={0.55} />
          </mesh>
          <mesh position={[0.01, 0.25, 0]} scale={[0.12, 0.62, 0.92]}>
            <sphereGeometry args={[0.8, 22, 18]} />
            <meshStandardMaterial color="#efe8dc" roughness={0.68} />
          </mesh>
          <mesh position={[0.02, 0.06, -0.05]} scale={[0.25, 0.35, 0.7]}>
            <sphereGeometry args={[0.28, 18, 14]} />
            <meshStandardMaterial color="#3c6270" transparent opacity={0.58} roughness={0.35} />
          </mesh>
        </group>
      )}

      <mesh
        geometry={geos.cerebellum}
        position={[0, -0.45, -0.58]}
        castShadow
        userData={{ interactiveId: 'cerebellum', interactiveName: 'Cerebellum' }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart?.('cerebellum');
        }}
      >
        <meshPhysicalMaterial
          vertexColors
          map={cortexTex.map}
          bumpMap={cortexTex.bumpMap}
          bumpScale={0.022}
          roughness={0.56}
          clearcoat={0.18}
          clearcoatRoughness={0.52}
          emissive={selectedPart === 'cerebellum' ? '#2c6f75' : '#000000'}
          emissiveIntensity={selectedPart === 'cerebellum' ? 0.22 : 0}
        />
      </mesh>

      <mesh
        geometry={geos.stem}
        castShadow
        userData={{ interactiveId: 'brainstem', interactiveName: 'Brainstem (Pons & Medulla)' }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart?.('brainstem');
        }}
      >
        <meshStandardMaterial
          color="#ddd0c2"
          roughness={0.6}
          emissive={selectedPart === 'brainstem' ? '#2c6f75' : '#000000'}
          emissiveIntensity={selectedPart === 'brainstem' ? 0.22 : 0}
        />
      </mesh>

      {!crossSection && (
        <group name="pial_vessels">
          {geos.vessels.map((v, i) => (
            <mesh key={`ba-${i}`} geometry={v}>
              <meshStandardMaterial color="#8f2930" roughness={0.42} metalness={0.05} />
            </mesh>
          ))}
          {geos.veins.map((v, i) => (
            <mesh key={`bv-${i}`} geometry={v}>
              <meshStandardMaterial color="#3c4c7a" roughness={0.46} metalness={0.04} />
            </mesh>
          ))}
        </group>
      )}

      {effectiveInflame > 0.05 && (
        <group position={[0.14, 0.28, 0.22]}>
          <mesh ref={inflameRef}>
            <sphereGeometry args={[0.42, 24, 20]} />
            <meshBasicMaterial color="#bc4949" transparent opacity={0.16} depthWrite={false} />
          </mesh>
          {showInflammationEdu && (
            <WorldSpaceAnnotation
              title="Illustrative Inflammation"
              subtitle="Educational Concept"
              lines={[
                'General tissue swelling concept.',
                'Does NOT model Nipah entry or',
                'patient-specific progression.',
              ]}
              anchor={[0.2, 0.16, 0.16]}
              offset={[0.92, 0.34, 0.18]}
              accent="#BC4949"
            />
          )}
        </group>
      )}

      {(showLabels || selectedPart === 'cerebrum') && (
        <WorldSpaceAnnotation
          title="Cerebral Hemispheres"
          subtitle="Central Nervous System"
          lines={['Gyri & sulci cortex supporting cognition,', 'sensory processing, and movement.']}
          anchor={[-0.45, 0.65, 0.25]}
          offset={[-1.02, 0.28, 0.18]}
          accent="#347D83"
        />
      )}
      {(showLabels || selectedPart === 'cerebellum') && (
        <WorldSpaceAnnotation
          title="Cerebellum"
          subtitle="Coordination & Balance"
          lines={['Foliated cortex governing posture,', 'timing, and fine motor control.']}
          anchor={[0.35, -0.45, -0.78]}
          offset={[0.96, -0.15, -0.08]}
          accent="#347D83"
        />
      )}
      {(showLabels || selectedPart === 'brainstem') && (
        <WorldSpaceAnnotation
          title="Brainstem"
          subtitle="Pons & Medulla"
          lines={['Regulates autonomic breathing, heart', 'rate, and wakefulness.']}
          anchor={[0.05, -0.78, -0.25]}
          offset={[-1.06, -0.22, 0.18]}
          accent="#347D83"
        />
      )}
    </group>
  );
};
