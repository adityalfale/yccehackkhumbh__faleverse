import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export async function requestMotionPermission(): Promise<'granted' | 'denied' | 'unavailable'> {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
    return 'unavailable';
  }
  const doe = DeviceOrientationEvent as unknown as {
    requestPermission?: () => Promise<'granted' | 'denied'>;
  };
  if (typeof doe.requestPermission === 'function') {
    try {
      const state = await doe.requestPermission();
      return state === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }
  // Android Chrome exposes DeviceOrientationEvent directly over HTTPS
  return 'granted';
}

interface GyroscopeControllerProps {
  enabled: boolean;
  recenterTick: number;
  zoomOffset: number;
  baseDistance: number;
  onSensorActive?: (active: boolean) => void;
}

const zee = new THREE.Vector3(0, 0, 1);
const euler = new THREE.Euler();
const q0 = new THREE.Quaternion();
const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)); // -PI/2 around X
const targetQuat = new THREE.Quaternion();
const smoothQuat = new THREE.Quaternion();
const offsetQuat = new THREE.Quaternion();

/**
 * Quaternion-based 3DoF mobile head-tracking controller.
 * Corrects for portrait-to-landscape screen orientation, damps jitter with
 * low-latency SLERP, handles recentering, and resumes cleanly after app switches.
 * Strictly stationary 3DoF (never claims positional tracking from a gyroscope).
 */
export const GyroscopeController: React.FC<GyroscopeControllerProps> = ({
  enabled,
  recenterTick,
  zoomOffset,
  baseDistance,
  onSensorActive,
}) => {
  const { camera } = useThree();
  const latestRef = useRef<{ alpha: number; beta: number; gamma: number; hasData: boolean }>({
    alpha: 0,
    beta: 0,
    gamma: 0,
    hasData: false,
  });
  const screenAngleRef = useRef<number>(0);
  const alphaOffsetRef = useRef<number>(0);
  const initializedRef = useRef(false);

  // Track screen orientation changes
  useEffect(() => {
    const updateScreen = () => {
      const angle =
        window.screen?.orientation?.angle ??
        (typeof (window as unknown as { orientation?: number }).orientation === 'number'
          ? (window as unknown as { orientation: number }).orientation
          : 0);
      screenAngleRef.current = THREE.MathUtils.degToRad(angle || 0);
    };
    updateScreen();
    window.addEventListener('orientationchange', updateScreen);
    window.screen?.orientation?.addEventListener?.('change', updateScreen);
    return () => {
      window.removeEventListener('orientationchange', updateScreen);
      window.screen?.orientation?.removeEventListener?.('change', updateScreen);
    };
  }, []);

  // Device orientation listener + visibility resume handling
  useEffect(() => {
    if (!enabled) {
      onSensorActive?.(false);
      return;
    }

    const handleOrientation = (ev: DeviceOrientationEvent) => {
      if (ev.alpha === null || ev.beta === null || ev.gamma === null) return;
      latestRef.current = {
        alpha: THREE.MathUtils.degToRad(ev.alpha),
        beta: THREE.MathUtils.degToRad(ev.beta),
        gamma: THREE.MathUtils.degToRad(ev.gamma),
        hasData: true,
      };
      if (!initializedRef.current) {
        initializedRef.current = true;
        alphaOffsetRef.current = latestRef.current.alpha;
        onSensorActive?.(true);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        initializedRef.current = false;
      }
    };

    window.addEventListener('deviceorientation', handleOrientation, true);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation, true);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled, onSensorActive]);

  // Recenter yaw baseline on user command
  useEffect(() => {
    if (latestRef.current.hasData) {
      alphaOffsetRef.current = latestRef.current.alpha;
    }
  }, [recenterTick]);

  useFrame((_, delta) => {
    if (!enabled || !latestRef.current.hasData) return;

    const { alpha, beta, gamma } = latestRef.current;
    const adjustedAlpha = alpha - alphaOffsetRef.current;

    // Standard Three.js DeviceOrientation quaternion conversion
    euler.set(beta, adjustedAlpha, -gamma, 'YXZ');
    targetQuat.setFromEuler(euler);
    targetQuat.multiply(q1);
    targetQuat.multiply(q0.setFromAxisAngle(zee, -screenAngleRef.current));
    offsetQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0);
    targetQuat.premultiply(offsetQuat);

    // Smooth low-latency SLERP jitter damping
    const damp = 1 - Math.exp(-delta * 16);
    smoothQuat.copy(camera.quaternion).slerp(targetQuat, damp);
    camera.quaternion.copy(smoothQuat);

    // Bounded inspection distance (never changes FOV abruptly)
    if (baseDistance > 0.01) {
      const dist = Math.max(1.6, baseDistance - zoomOffset);
      camera.position.set(0, 0.2, dist);
    }
  });

  return null;
};
