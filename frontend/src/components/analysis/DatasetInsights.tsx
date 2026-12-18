import React from 'react';
import {
  CheckCircle2,
  Calendar,
  AlertTriangle,
  Copy,
  ShieldAlert,
  ArrowUpRight,
} from 'lucide-react';
import { DatasetInsightItem } from './analysisUtils';

interface DatasetInsightsProps {
  insights: DatasetInsightItem[];
  onFocusSection: (target: DatasetInsightItem['focusTarget']) => void;
}

const TONE_MAP: Record<
  DatasetInsightItem['tone'],
  { color: string; bg: string; icon: React.ReactNode }
> = {
  teal: {
    color: '#0B716D',
    bg: '#DDF4EE',
    icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#0B716D]" />,
  },
  blue: {
    color: '#4776C7',
    bg: '#EEF3FB',
    icon: <Calendar className="w-3.5 h-3.5 text-[#4776C7]" />,
  },
  amber: {
    color: '#D89A38',
    bg: '#FEF6E6',
    icon: <AlertTriangle className="w-3.5 h-3.5 text-[#B87C1C]" />,
  },
  red: {
    color: '#C95252',
    bg: '#FBECEC',
    icon: <ShieldAlert className="w-3.5 h-3.5 text-[#C95252]" />,
  },
  indigo: {
    color: '#7068BC',
    bg: '#F1EFFB',
    icon: <Copy className="w-3.5 h-3.5 text-[#7068BC]" />,
  },
};

export const DatasetInsights: React.FC<DatasetInsightsProps> = ({ insights, onFocusSection }) => {
  return (
    <div className="rounded-lg bg-[#F4FBF8] border border-[#CBE6DE] border-l-[3px] border-l-[#0B716D] p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-heading font-semibold text-base text-[#172B34]">Dataset Insights</h3>
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#0B716D]">
          Calculated
        </span>
      </div>

      <div className="space-y-2">
        {insights.map((ins) => {
          const style = TONE_MAP[ins.tone];
          return (
            <button
              key={ins.id}
              type="button"
              onClick={() => onFocusSection(ins.focusTarget)}
              className="group w-full text-left flex items-start gap-2.5 px-2.5 py-2 rounded-md hover:bg-white/80 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B716D]"
            >
              <span
                className="w-6 h-6 rounded flex items-center justify-center shrink-0 mt-0.5"
                style={{ backgroundColor: style.bg }}
              >
                {style.icon}
              </span>
              <span className="flex-1 text-xs leading-relaxed text-[#172B34]">{ins.text}</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#71818B] opacity-0 group-hover:opacity-100 transition-opacity shrink-0 mt-1" />
            </button>
          );
        })}
      </div>
    </div>
  );
};
