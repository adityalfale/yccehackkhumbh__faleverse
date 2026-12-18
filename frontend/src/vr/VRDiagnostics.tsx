import React from 'react';
import { Activity, X } from 'lucide-react';
import { useVRStore } from '../stores/useVRStore';
import { useAppStore } from '../stores/useAppStore';

export const VRDiagnostics: React.FC = () => {
  const { telemetry } = useVRStore();
  const { showDiagnostics, setShowDiagnostics } = useAppStore();

  if (!showDiagnostics) return null;

  return (
    <div className="fixed top-16 left-3 z-40 w-60 rounded-lg bg-immerse-bg/95 border border-immerse-border text-slate-200 p-3 font-mono text-[10px] shadow-xl backdrop-blur">
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-immerse-border">
        <span className="flex items-center gap-1.5 text-[#72c3bf] uppercase tracking-wider">
          <Activity className="w-3 h-3" />
          Dev Telemetry
        </span>
        <button
          onClick={() => setShowDiagnostics(false)}
          className="text-immerse-muted hover:text-white"
          aria-label="Hide diagnostics"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="space-y-1">
        <Row k="FPS" v={telemetry.fps ? `${telemetry.fps}` : 'measuring…'} />
        <Row k="Frame time" v={telemetry.frameTimeMs ? `${telemetry.frameTimeMs} ms` : '—'} />
        <Row k="Resolution" v={telemetry.renderResolution} />
        <Row k="Draw calls" v={`${telemetry.drawCalls}`} />
        <Row k="Triangles" v={telemetry.triangles.toLocaleString()} />
        <Row k="Textures" v={`${telemetry.textures}`} />
        <Row k="Quality" v={telemetry.activeQuality.toUpperCase()} />
        <Row k="Sensor" v={telemetry.sensorStatus} />
        <Row k="Controller" v={telemetry.controllerStatus} />
      </div>
    </div>
  );
};

const Row: React.FC<{ k: string; v: string }> = ({ k, v }) => (
  <div className="flex justify-between">
    <span className="text-immerse-muted">{k}</span>
    <span className="text-white">{v}</span>
  </div>
);
