import React, { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useVRStore } from '../stores/useVRStore';

interface PerformanceMonitorProps {
  activeQuality: 'low' | 'medium' | 'high';
}

/**
 * Samples real WebGL2 frame timing & renderer telemetry (FPS, frame time,
 * draw calls, triangle count, texture count, render resolution) without
 * fabricating metrics.
 */
export const PerformanceMonitor: React.FC<PerformanceMonitorProps> = ({ activeQuality }) => {
  const { gl, size } = useThree();
  const updateTelemetry = useVRStore((s) => s.updateTelemetry);
  const accRef = useRef({ frames: 0, time: 0 });

  useFrame((_, delta) => {
    accRef.current.frames += 1;
    accRef.current.time += delta;

    // Report roughly twice per second to minimize React re-renders on Adreno 619
    if (accRef.current.time >= 0.5) {
      const fps = Math.round(accRef.current.frames / accRef.current.time);
      const frameTimeMs = Number(((accRef.current.time / accRef.current.frames) * 1000).toFixed(1));
      const dpr = gl.getPixelRatio();
      updateTelemetry({
        fps,
        frameTimeMs,
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        textures: gl.info.memory.textures,
        renderResolution: `${Math.round(size.width * dpr)}×${Math.round(size.height * dpr)}`,
        activeQuality,
      });
      accRef.current.frames = 0;
      accRef.current.time = 0;
    }
  });

  return null;
};

export function resolveQualityTier(tier: 'auto' | 'low' | 'medium' | 'high'): 'low' | 'medium' | 'high' {
  if (tier !== 'auto') return tier;
  if (typeof navigator === 'undefined') return 'medium';
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory;
  if (isMobile && mem && mem <= 4) return 'low';
  if (isMobile) return 'medium'; // Optimal default for Realme 10 Pro 5G / Adreno 619
  return 'high';
}

export function getDprForQuality(q: 'low' | 'medium' | 'high', stereo: boolean): [number, number] {
  if (q === 'low') return [0.85, stereo ? 1.0 : 1.15];
  if (q === 'medium') return [1.0, stereo ? 1.25 : 1.5];
  return [1.0, stereo ? 1.5 : 2.0];
}
