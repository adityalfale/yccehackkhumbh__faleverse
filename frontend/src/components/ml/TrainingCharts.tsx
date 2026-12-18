import React, { useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import { Maximize2, X } from 'lucide-react';
import { MLRunRecord, formatPct2 } from '../../services/mlApi';

interface TrainingChartsProps {
  run: MLRunRecord;
}

export const TrainingCharts: React.FC<TrainingChartsProps> = ({ run }) => {
  const [expandedChart, setExpandedChart] = useState<'lc' | 'loss' | 'cv' | null>(null);

  const lcData = run.learningCurve.map((p) => ({
    samples: p.trainSamples,
    train: Number((p.trainAccuracy * 100).toFixed(2)),
    val: Number((p.valAccuracy * 100).toFixed(2)),
  }));

  const cvData = run.cvFoldsData.map((f) => ({
    name: `Fold ${f.fold}`,
    val: Number((f.valAccuracy * 100).toFixed(2)),
    train: Number((f.trainAccuracy * 100).toFixed(2)),
  }));

  const hasLoss = run.modelName === 'sgd_classifier' && run.lossCurve.length > 0;

  const renderLC = (height = 240) => (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={lcData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E6ECEE" />
        <XAxis dataKey="samples" tick={{ fontSize: 10, fill: '#5B6B73' }} />
        <YAxis domain={[40, 100]} unit="%" tick={{ fontSize: 10, fill: '#5B6B73' }} />
        <Tooltip
          contentStyle={{ fontSize: 11, borderRadius: 8, borderColor: '#DCE3E6' }}
          formatter={(val: number) => `${val.toFixed(2)}%`}
        />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Line type="monotone" dataKey="train" name="Training Accuracy" stroke="#0B716D" strokeWidth={2.5} dot={{ r: 3.5 }} />
        <Line type="monotone" dataKey="val" name="Validation Accuracy" stroke="#7068BC" strokeWidth={2.5} dot={{ r: 3.5 }} />
      </LineChart>
    </ResponsiveContainer>
  );

  const renderLoss = (height = 240) => (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={run.lossCurve} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E6ECEE" />
        <XAxis dataKey="epoch" tick={{ fontSize: 10, fill: '#5B6B73' }} />
        <YAxis tick={{ fontSize: 10, fill: '#5B6B73' }} />
        <Tooltip
          contentStyle={{ fontSize: 11, borderRadius: 8, borderColor: '#DCE3E6' }}
          formatter={(val: number) => val.toFixed(4)}
        />
        <Line type="monotone" dataKey="loss" name="Log Loss (SGD)" stroke="#D89A38" strokeWidth={2.5} dot={{ r: 2.5 }} />
      </LineChart>
    </ResponsiveContainer>
  );

  const renderCV = (height = 240) => (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={cvData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E6ECEE" />
        <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#5B6B73' }} interval={0} />
        <YAxis domain={[40, 100]} unit="%" tick={{ fontSize: 10, fill: '#5B6B73' }} />
        <Tooltip
          contentStyle={{ fontSize: 11, borderRadius: 8, borderColor: '#DCE3E6' }}
          formatter={(val: number) => `${val.toFixed(2)}%`}
        />
        {run.valAccuracyMean !== null && (
          <ReferenceLine y={run.valAccuracyMean * 100} stroke="#075451" strokeDasharray="4 4" />
        )}
        <Bar dataKey="val" name="Validation Fold Acc" fill="#4776C7" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );

  return (
    <div className={`grid grid-cols-1 ${hasLoss ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} gap-5`}>
      {/* Graph 1: Learning Curve */}
      <div className="rounded-xl bg-white border border-[#E1E7EA] p-4 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4 className="font-heading font-bold text-sm text-[#172B34]">Learning Curve</h4>
            <p className="text-[11px] text-[#71818B]">Measured across training sample counts (train pool only)</p>
          </div>
          <button
            type="button"
            onClick={() => setExpandedChart('lc')}
            className="p-1 text-[#71818B] hover:text-[#0B716D]"
            aria-label="Expand learning curve"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
        {lcData.length > 0 ? renderLC(220) : <div className="text-xs text-[#71818B] py-16 text-center">No learning curve points.</div>}
      </div>

      {/* Graph 2: Training Loss (ONLY when model genuinely produces iterative loss) */}
      {hasLoss && (
        <div className="rounded-xl bg-white border border-[#E1E7EA] p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="font-heading font-bold text-sm text-[#172B34]">Training Loss (SGD)</h4>
              <p className="text-[11px] text-[#71818B]">Actual recorded log-loss per epoch</p>
            </div>
            <button
              type="button"
              onClick={() => setExpandedChart('loss')}
              className="p-1 text-[#71818B] hover:text-[#0B716D]"
              aria-label="Expand training loss"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
          {renderLoss(220)}
        </div>
      )}

      {/* Graph 3: Cross-Validation Performance */}
      <div className="rounded-xl bg-white border border-[#E1E7EA] p-4 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4 className="font-heading font-bold text-sm text-[#172B34]">
              {run.cvFolds}-Fold Cross-Validation
            </h4>
            <p className="text-[11px] text-[#71818B] font-mono">
              Mean {formatPct2(run.valAccuracyMean)} · SD {formatPct2(run.valAccuracyStd)} · [{formatPct2(run.valAccuracyMin)} – {formatPct2(run.valAccuracyMax)}]
            </p>
          </div>
          <button
            type="button"
            onClick={() => setExpandedChart('cv')}
            className="p-1 text-[#71818B] hover:text-[#0B716D]"
            aria-label="Expand cross-validation chart"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
        {cvData.length > 0 ? renderCV(220) : <div className="text-xs text-[#71818B] py-16 text-center">No validation fold data.</div>}
      </div>

      {/* Expand Modal */}
      {expandedChart && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl rounded-xl bg-white border border-[#E1E7EA] p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="font-heading font-bold text-base text-[#172B34]">
                {expandedChart === 'lc'
                  ? 'Learning Curve'
                  : expandedChart === 'loss'
                    ? 'Training Loss (SGD)'
                    : `${run.cvFolds}-Fold Cross-Validation Performance`}
              </h4>
              <button
                type="button"
                onClick={() => setExpandedChart(null)}
                className="p-1 text-[#71818B] hover:text-[#172B34]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {expandedChart === 'lc' ? renderLC(400) : expandedChart === 'loss' ? renderLoss(400) : renderCV(400)}
          </div>
        </div>
      )}
    </div>
  );
};
