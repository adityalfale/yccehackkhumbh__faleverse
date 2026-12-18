import React from 'react';
import { ShieldCheck } from 'lucide-react';

interface DatasetSplitSliderProps {
  trainPct: number;
  totalRecords: number;
  disabled?: boolean;
  onChange: (nextTrainPct: number) => void;
}

const PRESETS = [
  { train: 70, test: 30 },
  { train: 75, test: 25 },
  { train: 80, test: 20 },
  { train: 85, test: 15 },
  { train: 90, test: 10 },
];

export const DatasetSplitSlider: React.FC<DatasetSplitSliderProps> = ({
  trainPct,
  totalRecords,
  disabled,
  onChange,
}) => {
  const testPct = 100 - trainPct;
  const estTrain = Math.round((totalRecords * trainPct) / 100);
  const estTest = totalRecords - estTrain;

  const r = 34;
  const circ = 2 * Math.PI * r;
  const trainDash = (trainPct / 100) * circ;

  return (
    <div className="rounded-lg bg-[#F8FAFB] border border-[#E1E7EA] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#0B716D]">
            Data Allocation Split
          </div>
          <p className="text-[11px] text-[#71818B] mt-0.5">
            These percentages represent data allocation, not model accuracy.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.train}
              type="button"
              disabled={disabled}
              onClick={() => onChange(p.train)}
              className={`px-2 py-1 rounded text-[10px] font-mono border transition-colors ${
                trainPct === p.train
                  ? 'bg-[#0B716D] border-[#0B716D] text-white'
                  : 'bg-white border-[#E1E7EA] text-[#4B5D67] hover:border-[#0B716D]'
              }`}
            >
              {p.train}/{p.test}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-5">
        {/* Slider & allocation bar */}
        <div className="flex-1 w-full space-y-3">
          <div className="h-3.5 w-full rounded-full overflow-hidden flex border border-[#DDE4E7] bg-white">
            <div
              className="h-full bg-[#075451] transition-all duration-150"
              style={{ width: `${trainPct}%` }}
            />
            <div
              className="h-full bg-[#4776C7] transition-all duration-150"
              style={{ width: `${testPct}%` }}
            />
          </div>

          <input
            type="range"
            min={50}
            max={95}
            step={1}
            disabled={disabled}
            value={trainPct}
            onChange={(e) => onChange(Number(e.target.value))}
            aria-label="Training percentage allocation"
            className="w-full accent-[#075451] cursor-pointer"
          />

          <div className="grid grid-cols-2 gap-3 text-xs font-mono">
            <div className="p-2.5 rounded bg-white border border-[#DCEAE7]">
              <div className="flex items-center gap-1.5 text-[10px] uppercase text-[#075451]">
                <span className="w-2 h-2 rounded-full bg-[#075451]" />
                Training
              </div>
              <div className="text-base font-bold text-[#172B34] tabular-nums mt-0.5">
                {trainPct}%
              </div>
              <div className="text-[10.5px] text-[#71818B] tabular-nums">
                ~{estTrain.toLocaleString()} records
              </div>
            </div>
            <div className="p-2.5 rounded bg-white border border-[#D8E2F3]">
              <div className="flex items-center gap-1.5 text-[10px] uppercase text-[#4776C7]">
                <span className="w-2 h-2 rounded-full bg-[#4776C7]" />
                Testing (Reserved)
              </div>
              <div className="text-base font-bold text-[#172B34] tabular-nums mt-0.5">
                {testPct}%
              </div>
              <div className="text-[10.5px] text-[#71818B] tabular-nums">
                ~{estTest.toLocaleString()} records
              </div>
            </div>
          </div>
        </div>

        {/* Synchronized Radial Allocation Chart */}
        <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 88 88" className="w-24 h-24 -rotate-90" aria-hidden="true">
            <circle cx="44" cy="44" r={r} fill="none" stroke="#4776C7" strokeWidth="10" />
            <circle
              cx="44"
              cy="44"
              r={r}
              fill="none"
              stroke="#075451"
              strokeWidth="10"
              strokeDasharray={`${trainDash} ${circ - trainDash}`}
              className="transition-all duration-150"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center font-mono">
            <span className="text-[11px] font-bold text-[#172B34] tabular-nums">{trainPct}%</span>
            <span className="text-[9px] text-[#71818B]">/ {testPct}%</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 text-[10.5px] text-[#5B6B73] pt-2 border-t border-[#E6ECEE]">
        <ShieldCheck className="w-3.5 h-3.5 text-[#0B716D] shrink-0" />
        <span>
          Duplicate groups stay isolated inside a single partition. Preprocessing fits on training
          data only; the final test split stays strictly isolated until evaluation.
        </span>
      </div>
    </div>
  );
};
