import { useEffect, useRef } from 'react';
import { useVRStore } from '../stores/useVRStore';
import { ControllerAction } from '../types';

export interface RemoteActionHandlers {
  onPauseResume: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onPrevEnv: () => void;
  onNextEnv: () => void;
  onSelect: () => void;
  onBack: () => void;
  onRecenter: () => void;
  onExitVR: () => void;
}

/**
 * Listens simultaneously to Browser Gamepad API and Bluetooth keyboard-style
 * VR remote events (like Irusu Play VR rocker remotes).
 * Applies dead zones, debouncing, edge-triggered pause/resume, and exposes
 * live input diagnostics for the Controller Setup panel.
 */
export function useRemoteController(handlers: RemoteActionHandlers, enabled = true) {
  const bindings = useVRStore((s) => s.bindings);
  const calibration = useVRStore((s) => s.calibration);
  const setConnectedGamepadId = useVRStore((s) => s.setConnectedGamepadId);
  const setLastInputDebug = useVRStore((s) => s.setLastInputDebug);
  const updateTelemetry = useVRStore((s) => s.updateTelemetry);

  const prevButtonsRef = useRef<boolean[]>([]);
  const lastActionTimeRef = useRef<Record<string, number>>({});
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const fire = (action: ControllerAction, minGapMs = 220) => {
    const now = performance.now();
    const last = lastActionTimeRef.current[action] ?? 0;
    if (now - last < minGapMs) return;
    lastActionTimeRef.current[action] = now;
    setLastInputDebug({ lastAction: action });
    switch (action) {
      case 'pause_resume':
        handlersRef.current.onPauseResume();
        break;
      case 'zoom_in':
        handlersRef.current.onZoomIn();
        break;
      case 'zoom_out':
        handlersRef.current.onZoomOut();
        break;
      case 'prev_env':
        handlersRef.current.onPrevEnv();
        break;
      case 'next_env':
        handlersRef.current.onNextEnv();
        break;
      case 'select':
        handlersRef.current.onSelect();
        break;
      case 'back':
        handlersRef.current.onBack();
        break;
      case 'recenter':
        handlersRef.current.onRecenter();
        break;
      case 'exit_vr':
        handlersRef.current.onExitVR();
        break;
    }
  };

  // Bluetooth HID keyboard events
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      // Do not hijack typing inside inputs/textareas
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      setLastInputDebug({ keyCode: e.code });

      const actions = Object.keys(bindings) as ControllerAction[];
      for (const action of actions) {
        if (bindings[action].keyCode === e.code) {
          if (action === 'pause_resume' && e.repeat) return; // Edge-triggered
          e.preventDefault();
          fire(action, action === 'zoom_in' || action === 'zoom_out' ? 90 : 220);
          return;
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, bindings]);

  // Gamepad API polling loop
  useEffect(() => {
    if (!enabled) return;
    let raf = 0;

    const onConnect = (e: GamepadEvent) => {
      setConnectedGamepadId(e.gamepad.id);
      updateTelemetry({ controllerStatus: 'connected' });
    };
    const onDisconnect = () => {
      setConnectedGamepadId(null);
      updateTelemetry({ controllerStatus: 'keyboard_only' });
    };

    window.addEventListener('gamepadconnected', onConnect);
    window.addEventListener('gamepaddisconnected', onDisconnect);

    const poll = () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads.find((p) => p && p.connected);
      if (pad) {
        setConnectedGamepadId(pad.id);
        updateTelemetry({ controllerStatus: 'connected' });

        // Edge-triggered buttons
        pad.buttons.forEach((btn, idx) => {
          const was = prevButtonsRef.current[idx] ?? false;
          const isNow = btn.pressed;
          if (isNow && !was) {
            setLastInputDebug({ buttonIndex: idx });
            const actions = Object.keys(bindings) as ControllerAction[];
            for (const action of actions) {
              if (bindings[action].buttonIndex === idx) {
                fire(action, action === 'pause_resume' ? 300 : 180);
                break;
              }
            }
          }
          prevButtonsRef.current[idx] = isNow;
        });

        // Directional rocker axes with dead zone & sensitivity
        const axes = pad.axes.map((a) => Number(a.toFixed(2)));
        const dz = calibration.axisDeadZone;
        if (axes.some((v) => Math.abs(v) > dz)) {
          setLastInputDebug({ axes });
          const actions = Object.keys(bindings) as ControllerAction[];
          for (const action of actions) {
            const b = bindings[action];
            if (b.axisIndex !== undefined && b.axisDir !== undefined) {
              const val = axes[b.axisIndex] ?? 0;
              if (b.axisDir === -1 && val < -dz) {
                fire(action, action === 'zoom_in' || action === 'zoom_out' ? 110 : 520);
              } else if (b.axisDir === 1 && val > dz) {
                fire(action, action === 'zoom_in' || action === 'zoom_out' ? 110 : 520);
              }
            }
          }
        }
      }
      raf = requestAnimationFrame(poll);
    };

    raf = requestAnimationFrame(poll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('gamepadconnected', onConnect);
      window.removeEventListener('gamepaddisconnected', onDisconnect);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, bindings, calibration.axisDeadZone]);
}
