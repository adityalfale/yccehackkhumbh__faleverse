import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { getTissueTextures } from './ProceduralTextures';

/**
 * Educational, stylized 3D illustration inspired by an enveloped Henipavirus particle.
 * Purely illustrative for editorial science communication — does not simulate
 * receptor affinity, host-entry optimization, or mutation risk.
 */

function fibonacciSpherePoints(count: number, radius: number): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    pts.push(new THREE.Vector3(Math.cos(theta) * r * radius, y * radius, Math.sin(theta) * r * radius));
  }
  return pts;
}

const ViralParticle: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);
  const stalkMeshRef = useRef<THREE.InstancedMesh>(null);
  const headMeshRef = useRef<THREE.InstancedMesh>(null);
  const gStalkRef = useRef<THREE.InstancedMesh>(null);
  const gHeadRef = useRef<THREE.InstancedMesh>(null);

  const textures = useMemo(() => getTissueTextures('viral_membrane'), []);

  // Pleomorphic subtle organic deformation on lipid envelope
  const envelopeGeo = useMemo(() => {
    const geo = new THREE.SphereGeometry(1.18, 64, 64);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ripple =
        0.045 * Math.sin(x * 3.1 + y * 2.2) +
        0.032 * Math.cos(y * 4.3 - z * 2.9) +
        0.025 * Math.sin(z * 5.0 + x * 3.5);
      const len = Math.sqrt(x * x + y * y + z * z) || 1;
      const scale = (1.18 + ripple) / len;
      pos.setXYZ(i, x * scale, y * scale, z * scale);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Surface glycoprotein spike placements (F trimers & G tetramers)
  const { fTransforms, gTransforms } = useMemo(() => {
    const pts = fibonacciSpherePoints(92, 1.19);
    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const f: { stalk: THREE.Matrix4; head: THREE.Matrix4 }[] = [];
    const g: { stalk: THREE.Matrix4; head: THREE.Matrix4 }[] = [];

    pts.forEach((p, idx) => {
      const n = p.clone().normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(up, n);
      const isG = idx % 3 === 0;
      const stalkLen = isG ? 0.36 : 0.28;

      dummy.position.copy(n.clone().multiplyScalar(1.17 + stalkLen * 0.5));
      dummy.quaternion.copy(quat);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      const stalkMat = dummy.matrix.clone();

      dummy.position.copy(n.clone().multiplyScalar(1.17 + stalkLen + (isG ? 0.05 : 0.035)));
      dummy.quaternion.copy(quat);
      dummy.scale.set(isG ? 1.18 : 0.95, isG ? 0.72 : 1.05, isG ? 1.18 : 0.95);
      dummy.updateMatrix();
      const headMat = dummy.matrix.clone();

      if (isG) g.push({ stalk: stalkMat, head: headMat });
      else f.push({ stalk: stalkMat, head: headMat });
    });

    return { fTransforms: f, gTransforms: g };
  }, []);

  // Populate instanced meshes once
  React.useLayoutEffect(() => {
    if (stalkMeshRef.current && headMeshRef.current) {
      fTransforms.forEach((t, i) => {
        stalkMeshRef.current!.setMatrixAt(i, t.stalk);
        headMeshRef.current!.setMatrixAt(i, t.head);
      });
      stalkMeshRef.current.instanceMatrix.needsUpdate = true;
      headMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    if (gStalkRef.current && gHeadRef.current) {
      gTransforms.forEach((t, i) => {
        gStalkRef.current!.setMatrixAt(i, t.stalk);
        gHeadRef.current!.setMatrixAt(i, t.head);
      });
      gStalkRef.current.instanceMatrix.needsUpdate = true;
      gHeadRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [fTransforms, gTransforms]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    groupRef.current.rotation.y += delta * 0.14;
    groupRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.22) * 0.12 + 0.14;
    groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.55) * 0.06;
  });

  // Subtle atmospheric depth particles
  const particlePositions = useMemo(() => {
    const arr = new Float32Array(120 * 3);
    for (let i = 0; i < 120; i++) {
      const r = 2.6 + (i % 7) * 0.42;
      const theta = i * 2.39996;
      const phi = Math.acos(1 - ((i + 0.5) / 120) * 2);
      arr[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      arr[i * 3 + 1] = r * Math.cos(phi) * 0.8;
      arr[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    return arr;
  }, []);

  return (
    <group>
      <group ref={groupRef}>
        {/* Lipid envelope */}
        <mesh geometry={envelopeGeo} castShadow receiveShadow>
          <meshStandardMaterial
            map={textures.map}
            bumpMap={textures.bumpMap}
            bumpScale={0.045}
            roughnessMap={textures.roughnessMap}
            roughness={0.58}
            metalness={0.08}
            color="#3d6c72"
          />
        </mesh>

        {/* Inner matrix layer hint */}
        <mesh>
          <sphereGeometry args={[1.08, 32, 32]} />
          <meshStandardMaterial color="#183238" roughness={0.85} />
        </mesh>

        {/* F-glycoprotein style illustrative spikes (muted teal-slate) */}
        <instancedMesh ref={stalkMeshRef} args={[undefined, undefined, fTransforms.length]} castShadow>
          <cylinderGeometry args={[0.028, 0.036, 0.28, 10]} />
          <meshStandardMaterial color="#6a9ca1" roughness={0.5} metalness={0.12} />
        </instancedMesh>
        <instancedMesh ref={headMeshRef} args={[undefined, undefined, fTransforms.length]} castShadow>
          <dodecahedronGeometry args={[0.095, 1]} />
          <meshStandardMaterial color="#87b6b5" roughness={0.42} metalness={0.08} />
        </instancedMesh>

        {/* G-glycoprotein style illustrative spikes (selective clinical muted coral-rose) */}
        <instancedMesh ref={gStalkRef} args={[undefined, undefined, gTransforms.length]} castShadow>
          <cylinderGeometry args={[0.03, 0.038, 0.36, 10]} />
          <meshStandardMaterial color="#9e5a5a" roughness={0.48} metalness={0.1} />
        </instancedMesh>
        <instancedMesh ref={gHeadRef} args={[undefined, undefined, gTransforms.length]} castShadow>
          <icosahedronGeometry args={[0.12, 1]} />
          <meshStandardMaterial color="#bc4949" roughness={0.44} metalness={0.08} />
        </instancedMesh>
      </group>

      {/* Restrained background depth particles */}
      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={120}
            array={particlePositions}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial size={0.04} color="#7ea6aa" transparent opacity={0.35} sizeAttenuation />
      </points>
    </group>
  );
};

export const LandingViralScene: React.FC = () => {
  return (
    <div className="w-full h-full relative" aria-label="Interactive 3D educational Nipah virus illustration">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [0, 0.3, 4.4], fov: 36 }}
        gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
      >
        <color attach="background" args={['#0d1921']} />
        <fog attach="fog" args={['#0d1921', 6, 13]} />
        <ambientLight intensity={0.42} color="#dce8ea" />
        <directionalLight position={[5, 6, 5]} intensity={1.85} color="#fff6ed" castShadow />
        <directionalLight position={[-4, -2, -3]} intensity={0.7} color="#5ca6ad" />
        <directionalLight position={[0, 4, -5]} intensity={0.9} color="#8bc3c7" />
        <Environment resolution={256} frames={1} environmentIntensity={0.45}>
          <Lightformer form="ring" intensity={1.8} position={[0, 6, 3]} scale={8} color="#dcecef" />
          <Lightformer form="rect" intensity={1.2} position={[-6, 2, -2]} rotation={[0, Math.PI / 2, 0]} scale={[6, 6, 1]} color="#5ea8b0" />
          <Lightformer form="rect" intensity={1.5} position={[6, 3, 4]} rotation={[0, -Math.PI / 2, 0]} scale={[6, 6, 1]} color="#fff1e3" />
        </Environment>
        <ViralParticle />
        <ContactShadows position={[0, -2.0, 0]} opacity={0.35} scale={8} blur={2.4} far={4} />
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          autoRotate={false}
          minPolarAngle={Math.PI * 0.25}
          maxPolarAngle={Math.PI * 0.78}
        />
      </Canvas>
      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[10px] font-mono text-immerse-muted pointer-events-none">
        <span>EDUCATIONAL 3D ILLUSTRATION · NOT A SIMULATION</span>
        <span>DRAG TO INSPECT</span>
      </div>
    </div>
  );
};
