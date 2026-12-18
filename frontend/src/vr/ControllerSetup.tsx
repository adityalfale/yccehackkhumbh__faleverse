import React, { useEffect, useState } from 'react';
import { X, Gamepad2, RotateCcw } from 'lucide-react';
import { useVRStore } from '../stores/useVRStore';
import { ControllerAction } from '../types';

const ACTION_LABELS: { action: ControllerAction; label: string; hint: string }[] = [
  { action: 'pause_resume', label: 'Pause / Resume', hint: 'Power btn (if exposed) or Space' },
  { action: 'zoom_in', label: 'Zoom In (Rocker Fwd)', hint: 'Inspect selected object closer' },
  { action: 'zoom_out', label: 'Zoom Out (Rocker Back)', hint: 'Pull back smoothly' },
  { action: 'prev_env', label: 'Previous Environment', hint: 'Rocker left' },
  { action: 'next_env', label: 'Next Environment', hint: 'Rocker right' },
  { action: 'select', label: 'Select Focused Object', hint: 'A button' },
  { action: 'back', label: 'Previous View / Back', hint: 'B button' },
  { action: 'recenter', label: 'Recenter View', hint: 'Reset yaw baseline' },
  { action: 'exit_vr', label: 'Exit VR', hint: 'Home (if exposed) or Esc' },
];

export const ControllerSetup: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const {
    bindings,
    updateBinding,
    resetBindings,
    calibration,
    updateCalibration,
    connectedGamepadId,
    lastInputDebug,
  } = useVRStore();

  const [capturingAction, setCapturingAction] = useState<ControllerAction | null>(null);

  // Capture next keyboard key OR gamepad button press when user clicks "Map"
  useEffect(() => {
    if (!capturingAction || !open) return;

    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      updateBinding(capturingAction, { keyCode: e.code });
      setCapturingAction(null);
    };
    window.addEventListener('keydown', onKey, true);

    let raf = 0;
    const poll = () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads.find((p) => p && p.connected);
      if (pad) {
        const idx = pad.buttons.findIndex((b) => b.pressed);
        if (idx >= 0) {
          updateBinding(capturingAction, { buttonIndex: idx });
          setCapturingAction(null);
          return;
        }
      }
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);

    return () => {
      window.removeEventListener('keydown', onKey, true);
      cancelAnimationFrame(raf);
    };
  }, [capturingAction, open, updateBinding]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-immerse-surface border border-immerse-border rounded-xl text-slate-100 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-immerse-border bg-immerse-bg flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Gamepad2 className="w-4 h-4 text-[#72c3bf]" />
            <h2 className="font-heading font-semibold text-sm">Bluetooth VR Remote &amp; Controller Setup</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded text-immerse-muted hover:text-white"
            aria-label="Close controller setup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto dark-scroll text-xs">
          {/* Live Diagnostics */}
          <div className="p-3.5 rounded-lg bg-immerse-bg border border-immerse-border grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-[11px]">
            <div className="col-span-2">
              <div className="text-[10px] text-immerse-muted uppercase">Controller ID</div>
              <div className="truncate mt-0.5 text-slate-200">
                {connectedGamepadId || 'None (Keyboard / HID active)'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-immerse-muted uppercase">Last Key / Btn</div>
              <div className="mt-0.5 text-[#8bc3c7]">
                {lastInputDebug.keyCode ?? (lastInputDebug.buttonIndex !== null ? `Btn ${lastInputDebug.buttonIndex}` : '—')}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-immerse-muted uppercase">Last Action</div>
              <div className="mt-0.5 text-[#8bc3c7]">{lastInputDebug.lastAction ?? '—'}</div>
            </div>
            <div className="col-span-2 sm:col-span-4 text-[10px] text-immerse-muted">
              Axes: [{lastInputDebug.axes.map((a) => a.toFixed(2)).join(', ')}] · Power/Home buttons
              reserved by Android OS cannot be overridden; remap Pause/Exit to any exposed button.
            </div>
          </div>

          {/* Sensitivity & Dead Zone */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between mb-1">
                <span>Rocker Sensitivity</span>
                <span className="font-mono text-[#8bc3c7]">{calibration.rockerSensitivity.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.0}
                step={0.1}
                value={calibration.rockerSensitivity}
                onChange={(e) => updateCalibration({ rockerSensitivity: Number(e.target.value) })}
                className="w-full accent-[#086B68]"
              />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span>Axis Dead Zone</span>
                <span className="font-mono text-[#8bc3c7]">{calibration.axisDeadZone.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.08}
                max={0.4}
                step={0.02}
                value={calibration.axisDeadZone}
                onChange={(e) => updateCalibration({ axisDeadZone: Number(e.target.value) })}
                className="w-full accent-[#086B68]"
              />
            </div>
          </div>

          {/* Mapping Table */}
          <div className="border border-immerse-border rounded-lg overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-immerse-bg text-[10px] font-mono uppercase text-immerse-muted">
                <tr>
                  <th className="px-3 py-2">Action</th>
                  <th className="px-3 py-2">Key</th>
                  <th className="px-3 py-2">Gamepad Btn</th>
                  <th className="px-3 py-2 text-right">Configure</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-immerse-border">
                {ACTION_LABELS.map((item) => {
                  const b = bindings[item.action];
                  const active = capturingAction === item.action;
                  return (
                    <tr key={item.action} className="hover:bg-immerse-bg/60">
                      <td className="px-3 py-2">
                        <div className="font-medium text-slate-100">{item.label}</div>
                        <div className="text-[10px] text-immerse-muted">{item.hint}</div>
                      </td>
                      <td className="px-3 py-2 font-mono text-[#8bc3c7]">{b.keyCode ?? '—'}</td>
                      <td className="px-3 py-2 font-mono text-slate-300">
                        {b.buttonIndex !== null ? `Btn ${b.buttonIndex}` : '—'}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          onClick={() => setCapturingAction(active ? null : item.action)}
                          className={`px-2.5 py-1 rounded text-[11px] font-mono border transition-colors ${
                            active
                              ? 'bg-clinical text-white border-clinical'
                              : 'border-immerse-border text-immerse-muted hover:text-white hover:border-accent'
                          }`}
                        >
                          {active ? 'Press input…' : 'Remap'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-immerse-border bg-immerse-bg flex items-center justify-between">
          <button
            onClick={resetBindings}
            className="text-xs text-immerse-muted hover:text-white inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Mappings
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded bg-accent hover:bg-accent-hover text-white text-xs font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
