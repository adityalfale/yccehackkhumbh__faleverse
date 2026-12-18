import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getTissueTextures } from '../components/three/ProceduralTextures';
import { WorldSpaceAnnotation } from './AnnotationSystem';
import { assetManager } from './AssetManager';
import { useAppStore } from '../stores/useAppStore';

interface LungSceneProps {
  showLabels: boolean;
  isPaused: boolean;
  reducedMotion?: boolean;
  selectedPart?: string | null;
  onSelectPart?: (partId: string) => void;
  showBronchialCutaway?: boolean;
  inflammationFactor?: number;
}

function makeDetailedLung(side: -1 | 1): {
  geo: THREE.BufferGeometry;
  basePositions: Float32Array;
} {
  const geo = new THREE.SphereGeometry(0.74, 48, 38);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const darkFissure = new THREE.Color('#7f4c54');
  const lobeBase = new THREE.Color('#cf9397');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const t = (y + 0.74) / 1.48;
    const widthScale = THREE.MathUtils.lerp(1.08, 0.34, t * t);
    x *= widthScale * 0.86;
    z *= widthScale * 0.8;
    y *= 1.46;

    if (side === 1 && x < 0 && y < 0.16 && z > -0.18) {
      x += 0.25 * Math.max(0, 1 - Math.abs(y + 0.35) * 1.55);
    }

    if (y < -0.8) {
      const dist = Math.sqrt(x * x + z * z);
      y += Math.max(0, 0.24 - dist * 0.44);
    }

    const obliqueDist = Math.abs(y - (0.28 - z * 0.55));
    const obGroove = obliqueDist < 0.055 ? 1 - obliqueDist / 0.055 : 0;
    const horizDist = side === -1 && z > -0.05 ? Math.abs(y - 0.14) : 1;
    const hGroove = horizDist < 0.04 ? 1 - horizDist / 0.04 : 0;
    const groove = Math.max(obGroove, hGroove * 0.85);

    const nLen = Math.sqrt(x * x + y * y + z * z) || 1;
    x -= (x / nLen) * groove * 0.032;
    z -= (z / nLen) * groove * 0.032;

    pos.setXYZ(i, x, y, z);
    tmp.copy(lobeBase).lerp(darkFissure, groove * 0.72);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const basePositions = new Float32Array((geo.attributes.position.array as Float32Array).length);
  basePositions.set(geo.attributes.position.array as Float32Array);
  return { geo, basePositions };
}

function makeBranch(pts: [number, number, number][], r: number): THREE.TubeGeometry {
  return new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))),
    22,
    r,
    8,
    false,
  );
}

function deformLungBreath(
  geo: THREE.BufferGeometry,
  base: Float32Array,
  cycle: number,
  side: -1 | 1,
) {
  const pos = geo.attributes.position.array as Float32Array;
  for (let i = 0; i < pos.length; i += 3) {
    const bx = base[i];
    const by = base[i + 1];
    const bz = base[i + 2];
    const h = THREE.MathUtils.clamp((by + 1.05) / 2.1, 0, 1);
    const basalWeight = 1 - h * 0.72;
    const expandLat = 1 + cycle * 0.088 * basalWeight;
    const expandAP = 1 + cycle * 0.095 * basalWeight;
    const descend = -cycle * 0.075 * (1 - h);

    pos[i] = bx * expandLat + side * cycle * 0.028 * basalWeight;
    pos[i + 1] = by + descend;
    pos[i + 2] = bz * expandAP;
  }
  geo.attributes.position.needsUpdate = true;
}

export const LungScene: React.FC<LungSceneProps> = ({
  showLabels,
  isPaused,
  reducedMotion = false,
  selectedPart,
  onSelectPart,
  showBronchialCutaway = true,
  inflammationFactor = 0,
}) => {
  const updateAssetStatus = useAppStore((s) => s.updateAssetStatus);
  const [externalGLB, setExternalGLB] = useState<THREE.Group | null>(null);
  const diaphragmRef = useRef<THREE.Mesh>(null);
  const tRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    assetManager.probeAndLoad('lungs', updateAssetStatus).then((gltf) => {
      if (!cancelled && gltf) setExternalGLB(gltf.scene);
    });
    return () => {
      cancelled = true;
    };
  }, [updateAssetStatus]);

  const lungTex = useMemo(() => getTissueTextures('lung'), []);

  const geos = useMemo(() => {
    const right = makeDetailedLung(-1);
    const left = makeDetailedLung(1);

    const trachea = makeBranch([[0, 1.56, 0], [0, 0.72, -0.02]], 0.115);

    const branches = [
      makeBranch([[0, 0.76, -0.02], [-0.42, 0.42, -0.02], [-0.66, 0.14, 0.0]], 0.068),
      makeBranch([[0, 0.76, -0.02], [0.42, 0.42, -0.02], [0.68, 0.14, 0.0]], 0.068),
      makeBranch([[-0.42, 0.42, -0.02], [-0.62, 0.62, 0.08]], 0.036),
      makeBranch([[-0.56, 0.28, -0.01], [-0.82, -0.06, 0.06]], 0.034),
      makeBranch([[-0.58, 0.22, -0.01], [-0.52, -0.34, 0.02]], 0.032),
      makeBranch([[-0.66, 0.14, 0.0], [-0.76, -0.45, -0.08]], 0.026),
      makeBranch([[0.42, 0.42, -0.02], [0.62, 0.64, 0.06]], 0.036),
      makeBranch([[0.58, 0.26, -0.01], [0.85, -0.08, 0.05]], 0.034),
      makeBranch([[0.58, 0.20, -0.01], [0.56, -0.36, 0.02]], 0.03),
      makeBranch([[0.68, 0.14, 0.0], [0.78, -0.48, -0.08]], 0.026),
    ];

    const vessels = [
      makeBranch([[-0.18, 0.46, 0.18], [-0.45, 0.34, 0.15], [-0.68, 0.05, 0.18]], 0.028),
      makeBranch([[0.18, 0.46, 0.18], [0.48, 0.34, 0.15], [0.72, 0.05, 0.18]], 0.028),
    ];

    const veins = [
      makeBranch([[-0.18, 0.26, 0.22], [-0.48, 0.12, 0.20], [-0.62, -0.22, 0.18]], 0.024),
      makeBranch([[0.18, 0.26, 0.22], [0.48, 0.12, 0.20], [0.64, -0.22, 0.18]], 0.024),
    ];

    return { right, left, trachea, branches, vessels, veins };
  }, []);

  useEffect(() => {
    return () => {
      geos.right.geo.dispose();
      geos.left.geo.dispose();
      geos.trachea.dispose();
      geos.branches.forEach((b) => b.dispose());
      geos.vessels.forEach((v) => v.dispose());
      geos.veins.forEach((v) => v.dispose());
    };
  }, [geos]);

  useFrame((_, delta) => {
    if (!isPaused && !reducedMotion) tRef.current += delta;
    const cycle = reducedMotion ? 0 : (Math.sin(tRef.current * 1.48) + 1) * 0.5;
    deformLungBreath(geos.right.geo, geos.right.basePositions, cycle, -1);
    deformLungBreath(geos.left.geo, geos.left.basePositions, cycle, 1);

    if (diaphragmRef.current) {
      diaphragmRef.current.position.y = -1.16 - cycle * 0.12;
      diaphragmRef.current.scale.set(1.0 + cycle * 0.038, 0.38 - cycle * 0.09, 0.68 + cycle * 0.03);
    }
  });

  const alveoliCoords: [number, number, number][] = useMemo(
    () => [
      [-0.74, -0.46, 0.02], [-0.79, -0.52, -0.04], [-0.68, -0.51, -0.05],
      [-0.75, -0.57, 0.04], [-0.81, -0.44, 0.06], [-0.72, -0.42, -0.09],
      [0.76, -0.48, -0.02], [0.82, -0.54, -0.06], [0.70, -0.52, -0.06],
    ],
    [],
  );

  if (externalGLB) {
    return <primitive object={externalGLB} scale={1.1} />;
  }

  const lungTint = useMemo(
    () => new THREE.Color('#f2e6e7').lerp(new THREE.Color('#cc8f92'), inflammationFactor * 0.5),
    [inflammationFactor],
  );

  return (
    <group position={[0, 0.02, 0]} scale={0.96}>
      <group
        userData={{ interactiveId: 'trachea', interactiveName: 'Trachea & Cartilage Rings' }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart?.('trachea');
        }}
      >
        <mesh geometry={geos.trachea}>
          <meshStandardMaterial color="#cfbcb6" roughness={0.6} />
        </mesh>
        {Array.from({ length: 10 }).map((_, i) => (
          <mesh key={`tring-${i}`} position={[0, 1.48 - i * 0.075, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.122, 0.016, 8, 24]} />
            <meshStandardMaterial color="#e2dcd0" roughness={0.7} />
          </mesh>
        ))}
      </group>

      <group
        userData={{ interactiveId: 'bronchi', interactiveName: 'Bronchial Tree' }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart?.('bronchi');
        }}
      >
        {geos.branches.map((b, i) => (
          <mesh key={`br-${i}`} geometry={b}>
            <meshStandardMaterial color="#d8c3ba" roughness={0.56} />
          </mesh>
        ))}
      </group>

      <group
        userData={{ interactiveId: 'alveoli', interactiveName: 'Alveolar Cluster (Gas Exchange)' }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart?.('alveoli');
        }}
      >
        {alveoliCoords.map((p, i) => (
          <mesh key={`alv-${i}`} position={p}>
            <sphereGeometry args={[0.055, 14, 12]} />
            <meshStandardMaterial color="#e3a8ab" roughness={0.48} />
          </mesh>
        ))}
      </group>

      {geos.vessels.map((v, i) => (
        <mesh key={`pa-${i}`} geometry={v}>
          <meshStandardMaterial color="#30618f" roughness={0.44} />
        </mesh>
      ))}
      {geos.veins.map((v, i) => (
        <mesh key={`pv-${i}`} geometry={v}>
          <meshStandardMaterial color="#a8343c" roughness={0.44} />
        </mesh>
      ))}

      <mesh
        geometry={geos.right.geo}
        position={[-0.66, -0.05, 0]}
        userData={{ interactiveId: 'lung_pair', interactiveName: 'Right Lung (3 Lobes)' }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart?.('lung_pair');
        }}
      >
        <meshPhysicalMaterial
          vertexColors
          map={lungTex.map}
          bumpMap={lungTex.bumpMap}
          bumpScale={0.032}
          roughnessMap={lungTex.roughnessMap}
          color={lungTint}
          transparent={showBronchialCutaway}
          opacity={showBronchialCutaway ? 0.56 : 0.96}
          roughness={0.52}
          clearcoat={0.2}
          clearcoatRoughness={0.55}
          depthWrite={!showBronchialCutaway}
        />
      </mesh>

      <mesh
        geometry={geos.left.geo}
        position={[0.66, -0.05, 0]}
        userData={{ interactiveId: 'lung_pair', interactiveName: 'Left Lung (2 Lobes)' }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPart?.('lung_pair');
        }}
      >
        <meshPhysicalMaterial
          vertexColors
          map={lungTex.map}
          bumpMap={lungTex.bumpMap}
          bumpScale={0.032}
          roughnessMap={lungTex.roughnessMap}
          color={lungTint}
          transparent={showBronchialCutaway}
          opacity={showBronchialCutaway ? 0.72 : 0.96}
          roughness={0.52}
          clearcoat={0.2}
          clearcoatRoughness={0.55}
          depthWrite={!showBronchialCutaway}
        />
      </mesh>

      <mesh ref={diaphragmRef} position={[0, -1.16, 0]} scale={[1.0, 0.38, 0.68]}>
        <sphereGeometry args={[1.22, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#8e3f3c" roughness={0.66} side={THREE.DoubleSide} />
      </mesh>

      {(showLabels || selectedPart === 'trachea') && (
        <WorldSpaceAnnotation
          title="Trachea"
          subtitle="Conducting Airway"
          lines={['Cartilage-reinforced tube carrying air', 'between larynx and primary bronchi.']}
          anchor={[0.12, 1.18, 0.08]}
          offset={[0.92, 0.25, 0.15]}
          accent="#347D83"
        />
      )}
      {(showLabels || selectedPart === 'bronchi') && (
        <WorldSpaceAnnotation
          title="Bronchial Tree"
          subtitle="Airway Distribution"
          lines={['Branches conduct inhaled air deep into', 'both pulmonary lobes.']}
          anchor={[-0.52, 0.28, 0.08]}
          offset={[-1.08, 0.35, 0.2]}
          accent="#347D83"
        />
      )}
      {(showLabels || selectedPart === 'alveoli') && (
        <WorldSpaceAnnotation
          title="Alveolar Structures"
          subtitle="Illustrative Gas Exchange"
          lines={['Tiny air sacs where oxygen enters and', 'carbon dioxide leaves blood capillaries.']}
          anchor={[-0.75, -0.5, 0.06]}
          offset={[-1.12, -0.32, 0.2]}
          accent="#BC4949"
        />
      )}
    </group>
  );
};
