import React, { useEffect, useState } from 'react';
import {
  X,
  Glasses,
  CheckCircle2,
  AlertTriangle,
  Smartphone,
  Gamepad2,
  Maximize2,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { useVRStore } from '../stores/useVRStore';
import { requestMotionPermission } from './GyroscopeController';
import { QualityTier } from '../types';

interface VRSetupModalProps {
  open: boolean;
  onClose: () => void;
  onStartStereoVR: () => void;
  onStartWebXR: () => void;
  onOpenCalibration: () => void;
  onOpenControllerSetup: () => void;
}

export const VRSetupModal: React.FC<VRSetupModalProps> = ({
  open,
  onClose,
  onStartStereoVR,
  onStartWebXR,
  onOpenCalibration,
  onOpenControllerSetup,
}) => {
  const {
    gyroPermission,
    setGyroPermission,
    setGyroEnabled,
    webxrSupported,
    setWebxrSupported,
    connectedGamepadId,
    qualityTier,
    setQualityTier,
    triggerRecenter,
  } = useVRStore();

  const [hasGyroAPI, setHasGyroAPI] = useState(false);
  const [orientationLabel, setOrientationLabel] = useState('Unknown');
  const [fullscreenOK, setFullscreenOK] = useState(false);
  const [permMessage, setPermMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setHasGyroAPI(typeof window !== 'undefined' && 'DeviceOrientationEvent' in window);
    setFullscreenOK(Boolean(document.documentElement.requestFullscreen));
    const updateOrient = () => {
      const t = window.screen?.orientation?.type;
      if (t) setOrientationLabel(t);
      else setOrientationLabel(window.innerWidth > window.innerHeight ? 'landscape' : 'portrait');
    };
    updateOrient();
    window.addEventListener('resize', updateOrient);

    // Check WebXR availability honestly
    const nav = navigator as unknown as {
      xr?: { isSessionSupported?: (mode: string) => Promise<boolean> };
    };
    if (nav.xr?.isSessionSupported) {
      nav.xr
        .isSessionSupported('immersive-vr')
        .then((sup) => setWebxrSupported(sup))
        .catch(() => setWebxrSupported(false));
    } else {
      setWebxrSupported(false);
    }

    return () => window.removeEventListener('resize', updateOrient);
  }, [open, setWebxrSupported]);

  if (!open) return null;

  const handleRequestMotion = async () => {
    const res = await requestMotionPermission();
    setGyroPermission(res);
    if (res === 'granted') {
      setGyroEnabled(true);
      setPermMessage('Motion sensor access granted. Note: mobile browsers require HTTPS for live gyroscope events.');
    } else if (res === 'denied') {
      setPermMessage('Motion permission denied. Touch-drag fallback remains fully usable.');
    } else {
      setPermMessage('DeviceOrientation API not available on this device. Touch-drag fallback will be used.');
    }
  };

  const isHttps = typeof window !== 'undefined' && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-2xl bg-immerse-surface border border-immerse-border rounded-xl text-slate-100 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 py-4 border-b border-immerse-border flex items-center justify-between bg-immerse-bg">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-accent/20 text-[#72c3bf] flex items-center justify-center">
              <Glasses className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-heading font-bold text-base">Mobile VR Mode — Irusu Play VR</h2>
              <p className="text-[11px] font-mono text-immerse-muted">
                Stereoscopic Split-Screen + Optional WebXR · 3DoF Head Tracking
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded text-immerse-muted hover:text-white hover:bg-immerse-border/60"
            aria-label="Close VR Setup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto dark-scroll">
          {/* Compatibility Matrix */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <StatusTile
              label="Gyroscope API"
              value={hasGyroAPI ? 'Detected' : 'Unavailable'}
              ok={hasGyroAPI}
            />
            <StatusTile
              label="Motion Permission"
              value={gyroPermission}
              ok={gyroPermission === 'granted'}
            />
            <StatusTile
              label="Screen Orientation"
              value={orientationLabel}
              ok={orientationLabel.includes('landscape')}
            />
            <StatusTile
              label="Fullscreen API"
              value={fullscreenOK ? 'Available' : 'Fallback'}
              ok={fullscreenOK}
            />
            <StatusTile
              label="WebXR Session"
              value={webxrSupported ? 'Supported' : 'Stereo Fallback'}
              ok={webxrSupported}
            />
            <StatusTile
              label="BT Controller"
              value={connectedGamepadId ? 'Connected' : 'Gaze / Keyboard'}
              ok={Boolean(connectedGamepadId)}
            />
          </div>

          {!isHttps && (
            <div className="p-3 rounded border border-amber-500/40 bg-amber-500/10 text-amber-200 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Insecure HTTP origin detected. Android Chrome requires <strong>HTTPS</strong> to
                deliver real gyroscope sensor events. Touch-drag and stereo rendering still work
                immediately. See README for mobile HTTPS setup.
              </span>
            </div>
          )}

          {/* Setup Instructions */}
          <div className="p-4 rounded-lg bg-immerse-bg border border-immerse-border">
            <h3 className="text-xs font-mono uppercase tracking-wider text-immerse-muted mb-2.5">
              Headset Preparation Steps
            </h3>
            <ol className="space-y-1.5 text-xs text-slate-300 list-decimal list-inside">
              <li>Pair your Bluetooth VR remote (or use hands-free gaze dwell mode).</li>
              <li>Rotate your smartphone horizontally (landscape).</li>
              <li>Allow motion sensor access using the button below.</li>
              <li>Start VR mode.</li>
              <li>Place your smartphone inside the Irusu Play VR headset.</li>
              <li>Look forward and recenter the view.</li>
            </ol>
          </div>

          {/* Quality + Quick Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-immerse-muted">Rendering Quality:</span>
              {(['auto', 'low', 'medium', 'high'] as QualityTier[]).map((q) => (
                <button
                  key={q}
                  onClick={() => setQualityTier(q)}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono uppercase border transition-colors ${
                    qualityTier === q
                      ? 'bg-accent text-white border-accent'
                      : 'border-immerse-border text-immerse-muted hover:text-white'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleRequestMotion}
                className="px-3 py-1.5 rounded border border-immerse-border bg-immerse-bg hover:border-accent text-xs inline-flex items-center gap-1.5"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#72c3bf]" />
                Allow Motion
              </button>
              <button
                onClick={triggerRecenter}
                className="px-3 py-1.5 rounded border border-immerse-border bg-immerse-bg hover:border-accent text-xs inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Recenter
              </button>
              <button
                onClick={onOpenCalibration}
                className="px-3 py-1.5 rounded border border-immerse-border bg-immerse-bg hover:border-accent text-xs inline-flex items-center gap-1.5"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Calibrate
              </button>
              <button
                onClick={onOpenControllerSetup}
                className="px-3 py-1.5 rounded border border-immerse-border bg-immerse-bg hover:border-accent text-xs inline-flex items-center gap-1.5"
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                Controller
              </button>
            </div>
          </div>

          {permMessage && (
            <p className="text-[11px] text-[#8bc3c7] font-mono">{permMessage}</p>
          )}
        </div>

        {/* Footer Launch Actions */}
        <div className="px-5 py-4 border-t border-immerse-border bg-immerse-bg flex flex-wrap items-center justify-between gap-3">
          <div className="text-[11px] text-immerse-muted">
            Stationary 3DoF seated experience. No positional tracking claimed.
          </div>
          <div className="flex items-center gap-2.5">
            {webxrSupported && (
              <button
                onClick={onStartWebXR}
                className="px-4 py-2.5 rounded border border-accent text-[#8bc3c7] hover:bg-accent/15 text-xs font-semibold inline-flex items-center gap-2"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                Native WebXR
              </button>
            )}
            <button
              onClick={onStartStereoVR}
              className="px-5 py-2.5 rounded bg-accent hover:bg-accent-hover text-white text-xs font-semibold inline-flex items-center gap-2"
            >
              <Glasses className="w-4 h-4" />
              Start Stereo VR
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const StatusTile: React.FC<{ label: string; value: string; ok: boolean }> = ({ label, value, ok }) => (
  <div className="p-2.5 rounded bg-immerse-bg border border-immerse-border">
    <div className="text-[10px] font-mono uppercase text-immerse-muted">{label}</div>
    <div className="mt-1 flex items-center gap-1.5 text-xs font-medium">
      {ok ? (
        <CheckCircle2 className="w-3.5 h-3.5 text-[#5eb5ae] shrink-0" />
      ) : (
        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      )}
      <span className="truncate capitalize">{value}</span>
    </div>
  </div>
);
