import React, { useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useNavigate } from 'react-router-dom';
import { Box, Glasses, RotateCcw, Eye, ExternalLink } from 'lucide-react';
import { HumanAnatomyScene } from '../../three/HumanAnatomyScene';
import { LightingSystem } from '../../three/LightingSystem';
import { CanvasErrorBoundary } from '../three/CanvasErrorBoundary';
import { useAppStore } from '../../stores/useAppStore';
import { useGeneticStore } from '../../stores/useGeneticStore';
import { WHO_FACT_SHEET } from '../../data/nipahData';

const MiniCamPreset: React.FC<{ viewTick: number; preset: 'front' | 'back' | 'reset' }> = ({
  viewTick,
  preset,
}) => {
  const { camera } = useThree();
  const prevTick = useRef(-1);
  if (prevTick.current !== viewTick) {
    prevTick.current = viewTick;
    if (preset === 'back') camera.position.set(0, 0.25, -4.9);
    else camera.position.set(0, 0.25, 4.9);
    camera.lookAt(0, -0.05, 0);
  }
  return null;
};

/**
 * Reuses the EXACT existing HumanAnatomyScene from the Interactive Explorer
 * so there is never a conflicting second anatomy system.
 */
export const MiniAnatomyViewer: React.FC = () => {
  const navigate = useNavigate();
  const { layers } = useAppStore();
  const { miniSelectedOrgan, setMiniSelectedOrgan } = useGeneticStore();
  const [showLabels, setShowLabels] = useState(false);
  const [preset, setPreset] = useState<'front' | 'back' | 'reset'>('front');
  const [viewTick, setViewTick] = useState(0);
  const [showRef, setShowRef] = useState(false);

  const openInExplorer = (vr: boolean) => {
    const query = vr
      ? `/explorer?mode=organ&organ=${miniSelectedOrgan}&vr=setup`
      : `/explorer?mode=organ&organ=${miniSelectedOrgan}`;
    navigate(query);
  };

  return (
    <section className="rounded-xl bg-white border border-[#E1E7EA] p-5 flex flex-col gap-4 h-full">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-heading font-bold text-base text-[#172B34]">
            Clinical Organ Overview
          </h3>
          <p className="text-[11px] text-[#71818B] mt-0.5">
            Published clinical information, independent of uploaded dataset predictions.
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setPreset('front');
              setViewTick((t) => t + 1);
            }}
            className={`px-2 py-1 rounded text-[10px] font-mono border ${
              preset === 'front' ? 'border-[#0B716D] bg-[#DDF4EE] text-[#075451]' : 'border-[#E1E7EA] text-[#71818B]'
            }`}
          >
            Front
          </button>
          <button
            type="button"
            onClick={() => {
              setPreset('back');
              setViewTick((t) => t + 1);
            }}
            className={`px-2 py-1 rounded text-[10px] font-mono border ${
              preset === 'back' ? 'border-[#0B716D] bg-[#DDF4EE] text-[#075451]' : 'border-[#E1E7EA] text-[#71818B]'
            }`}
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            aria-label="Toggle anatomical labels"
            className={`p-1 rounded border ${
              showLabels ? 'border-[#0B716D] bg-[#DDF4EE] text-[#075451]' : 'border-[#E1E7EA] text-[#71818B]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setPreset('reset');
              setViewTick((t) => t + 1);
            }}
            aria-label="Reset camera"
            className="p-1 rounded border border-[#E1E7EA] text-[#71818B] hover:text-[#172B34]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Reused 3D Human Body Cutaway */}
      <div className="h-[320px] rounded-lg overflow-hidden bg-[#081219] border border-[#1a3340] relative">
        <CanvasErrorBoundary>
          <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0.25, 4.9], fov: 44 }}>
            <LightingSystem quality="medium" variant="anatomy" />
            <HumanAnatomyScene
              layers={{ ...layers, labels: showLabels }}
              selectedOrgan={miniSelectedOrgan}
              onSelectOrgan={(o) => setMiniSelectedOrgan(o)}
              isPaused={false}
            />
            <OrbitControls enablePan={false} enableDamping minDistance={2.2} maxDistance={7.5} target={[0, -0.05, 0]} />
            <MiniCamPreset viewTick={viewTick} preset={preset} />
          </Canvas>
        </CanvasErrorBoundary>
        <div className="absolute bottom-2.5 left-3 flex items-center gap-2 text-[10px] font-mono text-slate-300 bg-[#081219]/80 px-2.5 py-1 rounded border border-[#1a3340]">
          <span className="w-2 h-2 rounded-full bg-clinical animate-pulse" />
          <span>Clinical reference highlight</span>
        </div>
      </div>

      {/* Selectable Organ Info */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setMiniSelectedOrgan('brain')}
          className={`p-2.5 rounded-md border text-left transition-colors ${
            miniSelectedOrgan === 'brain'
              ? 'border-[#C95252] bg-[#FBECEC]/60'
              : 'border-[#E1E7EA] bg-[#F5F7F8] hover:border-[#C95252]/40'
          }`}
        >
          <div className="text-xs font-heading font-bold text-[#172B34]">Brain</div>
          <div className="text-[10px] font-mono text-[#71818B]">Central Nervous System</div>
        </button>
        <button
          type="button"
          onClick={() => setMiniSelectedOrgan('lungs')}
          className={`p-2.5 rounded-md border text-left transition-colors ${
            miniSelectedOrgan === 'lungs'
              ? 'border-[#C95252] bg-[#FBECEC]/60'
              : 'border-[#E1E7EA] bg-[#F5F7F8] hover:border-[#C95252]/40'
          }`}
        >
          <div className="text-xs font-heading font-bold text-[#172B34]">Lungs</div>
          <div className="text-[10px] font-mono text-[#71818B]">Respiratory System</div>
        </button>
      </div>

      <p className="text-xs text-[#4B5D67] leading-relaxed">
        {miniSelectedOrgan === 'brain'
          ? 'Nipah disease can cause encephalitis, which involves inflammation of the brain.'
          : 'Nipah disease may involve respiratory complications, including coughing and difficulty breathing.'}
      </p>

      {/* Explorer & VR Launch Buttons */}
      <div className="grid grid-cols-2 gap-2 pt-1 mt-auto">
        <button
          type="button"
          onClick={() => openInExplorer(false)}
          className="px-3 py-2 rounded-md bg-[#0B716D] hover:bg-[#075451] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          <Box className="w-3.5 h-3.5" />
          Explore Organ in 3D
        </button>
        <button
          type="button"
          onClick={() => openInExplorer(true)}
          className="px-3 py-2 rounded-md bg-[#08171F] hover:bg-[#102633] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          <Glasses className="w-3.5 h-3.5 text-[#20A69B]" />
          Enter VR
        </button>
      </div>

      {/* Expandable Reference */}
      <div className="pt-2 border-t border-[#EEF2F3] text-[10px] text-[#71818B]">
        <button
          type="button"
          onClick={() => setShowRef((v) => !v)}
          className="font-mono text-[#0B716D] hover:underline"
        >
          {showRef ? 'Hide scientific reference' : 'View scientific reference'}
        </button>
        {showRef && (
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span className="truncate">WHO Nipah virus Fact Sheet</span>
            <a
              href={WHO_FACT_SHEET.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[#0B716D] inline-flex items-center gap-1 shrink-0 hover:underline"
            >
              who.int <ExternalLink className="w-2.5 h-2.5" />
            </a>
          </div>
        )}
      </div>
    </section>
  );
};
