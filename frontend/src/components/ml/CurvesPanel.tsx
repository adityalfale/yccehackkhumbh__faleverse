import React from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { MLEvaluationRecord } from '../../services/mlApi';

interface CurvesPanelProps {
  evaluation: MLEvaluationRecord;
}

export const CurvesPanel: React.FC<CurvesPanelProps> = ({ evaluation }) => {
  const rocRef = [
    { x: 0, y: 0 },
    { x: 1, y: 1 },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* ROC Curve */}
      <div className="rounded-xl bg-white border border-[#E1E7EA] p-4 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4 className="font-heading font-bold text-sm text-[#172B34]">ROC Curve</h4>
            <p className="text-[11px] text-[#71818B]">True Positive Rate vs. False Positive Rate</p>
          </div>
          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#DDF4EE] text-[#075451] font-semibold">
            AUROC {evaluation.auroc !== null ? evaluation.auroc.toFixed(4) : 'N/A'}
          </span>
        </div>
        {evaluation.rocCurve.length > 0 ? (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={evaluation.rocCurve} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6ECEE" />
              <XAxis type="number" dataKey="x" domain={[0, 1]} tick={{ fontSize: 10, fill: '#5B6B73' }} />
              <YAxis type="number" dataKey="y" domain={[0, 1]} tick={{ fontSize: 10, fill: '#5B6B73' }} />
              <Tooltip
                contentStyle={{ fontSize: 11, borderRadius: 8, borderColor: '#DCE3E6' }}
                formatter={(val: number) => val.toFixed(4)}
                labelFormatter={(l) => `FPR: ${Number(l).toFixed(3)}`}
              />
              <Line data={rocRef} type="linear" dataKey="y" stroke="#94A3B8" strokeDasharray="5 5" dot={false} name="Random Baseline" />
              <Line type="monotone" dataKey="y" stroke="#0B716D" strokeWidth={2.5} dot={false} name="TPR" />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-xs text-[#71818B] py-16 text-center">ROC Curve unavailable for this evaluation.</div>
        )}
      </div>

      {/* Precision-Recall Curve */}
      <div className="rounded-xl bg-white border border-[#E1E7EA] p-4 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4 className="font-heading font-bold text-sm text-[#172B34]">Precision-Recall Curve</h4>
            <p className="text-[11px] text-[#71818B]">Precision vs. Recall across probability thresholds</p>
          </div>
          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#EEF3FB] text-[#2F5597] font-semibold">
            AP {evaluation.avgPrecision !== null ? evaluation.avgPrecision.toFixed(4) : 'N/A'}
          </span>
        </div>
        {evaluation.prCurve.length > 0 ? (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={evaluation.prCurve} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6ECEE" />
              <XAxis type="number" dataKey="x" domain={[0, 1]} tick={{ fontSize: 10, fill: '#5B6B73' }} />
              <YAxis type="number" dataKey="y" domain={[0, 1]} tick={{ fontSize: 10, fill: '#5B6B73' }} />
              <Tooltip
                contentStyle={{ fontSize: 11, borderRadius: 8, borderColor: '#DCE3E6' }}
                formatter={(val: number) => val.toFixed(4)}
                labelFormatter={(l) => `Recall: ${Number(l).toFixed(3)}`}
              />
              {evaluation.majorityBaseline !== null && (
                <ReferenceLine y={evaluation.majorityBaseline} stroke="#94A3B8" strokeDasharray="4 4" />
              )}
              <Line type="monotone" dataKey="y" stroke="#4776C7" strokeWidth={2.5} dot={false} name="Precision" />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-xs text-[#71818B] py-16 text-center">Precision-Recall curve unavailable.</div>
        )}
      </div>
    </div>
  );
};
