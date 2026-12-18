import React, { useMemo, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { VRCalibrationConfig } from '../types';

interface StereoRendererProps {
  enabled: boolean;
  calibration: VRCalibrationConfig;
}

/**
 * Custom stereoscopic side-by-side renderer using Three.js StereoCamera.
 * Renders TRUE separate left-eye and right-eye viewpoints with proper IPD eye
 * separation and per-eye aspect ratios (not duplicating one flat camera image).
 */
export const StereoRenderer: React.FC<StereoRendererProps> = ({ enabled, calibration }) => {
  const { gl, scene, camera, size } = useThree();
  const stereo = useMemo(() => new THREE.StereoCamera(), []);

  useEffect(() => {
    if (!enabled) {
      gl.setScissorTest(false);
      gl.setViewport(0, 0, size.width, size.height);
    }
    return () => {
      gl.setScissorTest(false);
      gl.setViewport(0, 0, size.width, size.height);
    };
  }, [enabled, gl, size.width, size.height]);

  useFrame(() => {
    if (!enabled) {
      gl.setScissorTest(false);
      gl.setViewport(0, 0, size.width, size.height);
      gl.render(scene, camera);
      return;
    }

    const pCam = camera as THREE.PerspectiveCamera;
    // Update IPD (eye separation converted from millimeters to scene meters)
    stereo.eyeSep = Math.max(0.03, Math.min(0.095, calibration.eyeSeparationMm / 1000));
    stereo.aspect = 0.5;
    pCam.updateMatrixWorld();
    stereo.update(pCam);

    const w = size.width;
    const h = size.height;
    const halfW = Math.floor(w / 2);
    const lensShiftPx = Math.round(calibration.lensAlignmentOffset * w * 0.25);

    const scale = Math.max(0.85, Math.min(1.15, calibration.viewerScale));
    const viewH = Math.round(h * scale);
    const viewY = Math.round((h - viewH) / 2);

    gl.setScissorTest(true);
    gl.clear();

    // Left eye viewport & scissor
    const leftX = Math.max(0, lensShiftPx);
    gl.setScissor(0, 0, halfW, h);
    gl.setViewport(leftX, viewY, halfW, viewH);
    gl.render(scene, stereo.cameraL);

    // Right eye viewport & scissor
    const rightX = halfW - Math.max(0, lensShiftPx);
    gl.setScissor(halfW, 0, w - halfW, h);
    gl.setViewport(rightX, viewY, w - halfW, viewH);
    gl.render(scene, stereo.cameraR);

    gl.setScissorTest(false);
  }, 1); // Only mounted while stereo mode is active

  return null;
};
