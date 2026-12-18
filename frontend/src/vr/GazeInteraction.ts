import React, { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

interface GazeInteractionProps {
  enabled: boolean;
  dwellSeconds: number;
  onHoverChange?: (id: string | null, name: string | null, progress: number) => void;
  onSelectObject?: (id: string) => void;
}

const raycaster = new THREE.Raycaster();
const center = new THREE.Vector2(0, 0);

/**
 * Center-reticle gaze dwell interaction so the entire VR experience works
 * hands-free inside an Irusu Play VR headset without a Bluetooth remote.
 * Looks up `userData.interactiveId` & `userData.interactiveName` on ancestors.
 */
export const GazeInteraction: React.FC<GazeInteractionProps> = ({
  enabled,
  dwellSeconds,
  onHoverChange,
  onSelectObject,
}) => {
  const { camera, scene } = useThree();
  const targetRef = useRef<string | null>(null);
  const elapsedRef = useRef(0);
  const firedRef = useRef(false);

  useFrame((_, delta) => {
    if (!enabled) {
      if (targetRef.current !== null) {
        targetRef.current = null;
        elapsedRef.current = 0;
        firedRef.current = false;
        onHoverChange?.(null, null, 0);
      }
      return;
    }

    raycaster.setFromCamera(center, camera);
    const hits = raycaster.intersectObjects(scene.children, true);

    let hitId: string | null = null;
    let hitName: string | null = null;
    for (const h of hits) {
      let cur: THREE.Object3D | null = h.object;
      while (cur) {
        if (cur.userData && cur.userData.interactiveId) {
          hitId = String(cur.userData.interactiveId);
          hitName = String(cur.userData.interactiveName || hitId);
          break;
        }
        cur = cur.parent;
      }
      if (hitId) break;
    }

    if (hitId !== targetRef.current) {
      targetRef.current = hitId;
      elapsedRef.current = 0;
      firedRef.current = false;
      onHoverChange?.(hitId, hitName, 0);
      return;
    }

    if (hitId && !firedRef.current) {
      elapsedRef.current += delta;
      const progress = Math.min(1, elapsedRef.current / Math.max(0.6, dwellSeconds));
      onHoverChange?.(hitId, hitName, progress);
      if (progress >= 1) {
        firedRef.current = true;
        onSelectObject?.(hitId);
      }
    }
  });

  return null;
};
