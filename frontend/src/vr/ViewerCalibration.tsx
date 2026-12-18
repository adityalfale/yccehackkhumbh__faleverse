import React from 'react';
import { X, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { useVRStore } from '../stores/useVRStore';
import { VRCalibrationConfig } from '../types';

const PROFILES: { name: VRCalibrationConfig['profileName']; ipd: number; scale: number; dist: number }[] = [
  { name: 'Irusu Play VR (Adjustable)', ipd: 63, scale: 1.0, dist: 0.08 },
  { name: 'Standard Cardboard', ipd: 64, scale: 0.96, dist: 0.12 },
  { name: 'Wide FOV Headset', ipd: 65, scale: 1.08, dist: 0.04 },
];

export const ViewerCalibration: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { calibration, updateCalibration, resetCalibration } = useVRStore();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-immerse-surface border border-immerse-border rounded-xl text-slate-100 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-immerse-border bg-immerse-bg flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-4 h-4 text-[#72c3bf]" />
            <h2 className="font-heading font-semibold text-sm">Stereoscopic Viewer Calibration</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded text-immerse-muted hover:text-white"
            aria-label="Close calibration"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs max-h-[75vh] overflow-y-auto dark-scroll">
          <p className="text-[11px] text-immerse-muted leading-relaxed">
            Adjust optical spacing and gaze dwell time to match your physical headset and lens
            alignment. Note: presets are unverified starting points — calibrate visually inside
            your actual Irusu Play VR headset.
          </p>

          {/* Profiles */}
          <div>
            <label className="text-[10px] font-mono uppercase text-immerse-muted">Viewer Profile</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-1.5">
              {PROFILES.map((p) => (
                <button
                  key={p.name}
                  onClick={() =>
                    updateCalibration({
                      profileName: p.name,
                      eyeSeparationMm: p.ipd,
                      viewerScale: p.scale,
                      lensDistortion: p.dist,
                    })
                  }
                  className={`px-2.5 py-2 rounded border text-left text-[11px] transition-colors ${
                    calibration.profileName === p.name
                      ? 'border-accent bg-accent/20 text-white'
                      : 'border-immerse-border bg-immerse-bg text-immerse-muted hover:text-white'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          <SliderRow
            label="Eye Separation (IPD)"
            valueLabel={`${calibration.eyeSeparationMm} mm`}
            min={52}
            max={74}
            step={1}
            value={calibration.eyeSeparationMm}
            onChange={(v) => updateCalibration({ eyeSeparationMm: v })}
          />

          <SliderRow
            label="Lens Alignment Shift"
            valueLabel={calibration.lensAlignmentOffset.toFixed(3)}
            min={-0.05}
            max={0.05}
            step={0.005}
            value={calibration.lensAlignmentOffset}
            onChange={(v) => updateCalibration({ lensAlignmentOffset: v })}
          />

          <SliderRow
            label="Viewer Scale"
            valueLabel={`${Math.round(calibration.viewerScale * 100)}%`}
            min={0.85}
            max={1.15}
            step={0.01}
            value={calibration.viewerScale}
            onChange={(v) => updateCalibration({ viewerScale: v })}
          />

          <SliderRow
            label="Lens Distortion Vignette"
            valueLabel={calibration.lensDistortion.toFixed(2)}
            min={0}
            max={0.28}
            step={0.01}
            value={calibration.lensDistortion}
            onChange={(v) => updateCalibration({ lensDistortion: v })}
          />

          <SliderRow
            label="Gaze Dwell Time"
            valueLabel={`${calibration.gazeDwellSeconds.toFixed(1)} s`}
            min={1.0}
            max={4.0}
            step={0.2}
            value={calibration.gazeDwellSeconds}
            onChange={(v) => updateCalibration({ gazeDwellSeconds: v })}
          />
        </div>

        <div className="px-5 py-3.5 border-t border-immerse-border bg-immerse-bg flex items-center justify-between">
          <button
            onClick={resetCalibration}
            className="text-xs text-immerse-muted hover:text-white inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded bg-accent hover:bg-accent-hover text-white text-xs font-semibold"
          >
            Save &amp; Done
          </button>
        </div>
      </div>
    </div>
  );
};

const SliderRow: React.FC<{
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}> = ({ label, valueLabel, min, max, step, value, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between">
      <span className="text-slate-200">{label}</span>
      <span className="font-mono text-[#8bc3c7]">{valueLabel}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-[#086B68]"
    />
  </div>
);
