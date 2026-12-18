import React, { useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

interface CompareRendererProps {
  splitRatio: number; // 0.08..0.92
  healthyScene: THREE.Scene;
  affectedScene: THREE.Scene;
}

/**
 * Single-WebGL-context synchronized Healthy vs Illustrative Inflamed tissue renderer.
 * Uses scissor clipping against the EXACT same camera, zoom, lighting, and scale
 * so rotation and magnification stay locked in perfect synchronization with zero
 * extra GPU context overhead on mobile Adreno 619.
 */
export const CompareRenderer: React.FC<CompareRendererProps> = ({
  splitRatio,
  healthyScene,
  affectedScene,
}) => {
  const { gl, camera, size } = useThree();

  useEffect(() => {
    return () => {
      gl.setScissorTest(false);
      gl.setViewport(0, 0, size.width, size.height);
    };
  }, [gl, size.width, size.height]);

  useFrame(() => {
    const w = size.width;
    const h = size.height;
    const splitX = Math.round(Math.max(0.08, Math.min(0.92, splitRatio)) * w);

    gl.setScissorTest(true);
    gl.setViewport(0, 0, w, h);

    // Left: Healthy Tissue
    gl.setScissor(0, 0, splitX, h);
    gl.clear();
    gl.render(healthyScene, camera);

    // Right: Illustrative Inflamed Tissue
    gl.setScissor(splitX, 0, w - splitX, h);
    gl.clear();
    gl.render(affectedScene, camera);

    gl.setScissorTest(false);
  }, 1);

  return null;
};
