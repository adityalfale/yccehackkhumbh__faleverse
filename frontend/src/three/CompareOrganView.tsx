import React, { useEffect, useMemo } from 'react';
import { createPortal } from '@react-three/fiber';
import * as THREE from 'three';
import { OrganTissueScene } from './OrganTissueScene';
import { LightingSystem } from './LightingSystem';
import { CompareRenderer } from './CompareRenderer';

interface CompareOrganViewProps {
  organ: 'brain' | 'lungs';
  splitRatio: number;
  isPaused: boolean;
  quality: 'low' | 'medium' | 'high';
  showLabels: boolean;
}

/**
 * Mounts two synchronized Three.js Scenes (Healthy vs Illustrative Inflamed)
 * driven by the exact same camera, OrbitControls, zoom, lighting, and scale
 * via scissor rendering inside one efficient WebGL2 context.
 */
export const CompareOrganView: React.FC<CompareOrganViewProps> = ({
  organ,
  splitRatio,
  isPaused,
  quality,
  showLabels,
}) => {
  const healthyScene = useMemo(() => new THREE.Scene(), []);
  const affectedScene = useMemo(() => new THREE.Scene(), []);

  useEffect(() => {
    return () => {
      healthyScene.clear();
      affectedScene.clear();
    };
  }, [healthyScene, affectedScene]);

  return (
    <>
      {createPortal(
        <>
          <LightingSystem quality={quality} variant="organ" />
          <OrganTissueScene
            organ={organ}
            inflammationFactor={0}
            isPaused={isPaused}
            showLabels={showLabels}
          />
        </>,
        healthyScene,
      )}
      {createPortal(
        <>
          <LightingSystem quality={quality} variant="organ" />
          <OrganTissueScene
            organ={organ}
            inflammationFactor={1}
            isPaused={isPaused}
            showLabels={showLabels}
          />
        </>,
        affectedScene,
      )}
      <CompareRenderer
        splitRatio={splitRatio}
        healthyScene={healthyScene}
        affectedScene={affectedScene}
      />
    </>
  );
};
