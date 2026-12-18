import React from 'react';
import { Play, SlidersHorizontal } from 'lucide-react';
import { MLModelId } from '../../services/mlApi';
import { useMLStore } from '../../stores/useMLStore';
import { DatasetSplitSlider } from './DatasetSplitSlider';

interface ExperimentConfigurationProps {
  totalRecords: number;
  isTraining: boolean;
  onStartTraining: () => void;
}

const MODELS: { id: MLModelId; label: string; desc: string }[] = [
  { id: 'logistic_regression', label: 'Logistic Regression', desc: 'Regularized linear classifier' },
  { id: 'decision_tree', label: 'Decision Tree', desc: 'Interpretable axis-aligned splits' },
  { id: 'random_forest', label: 'Random Forest', desc: 'Bagged ensemble of decision trees' },
  { id: 'sgd_classifier', label: 'SGD Classifier', desc: 'Iterative linear log-loss trainer' },
];

export const ExperimentConfiguration: React.FC<ExperimentConfigurationProps> = ({
  totalRecords,
  isTraining,
  onStartTraining,
}) => {
  const { config, updateConfig, setModelName, setParam } = useMLStore();

  return (
    <section className="rounded-xl bg-white border border-[#E1E7EA] p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF2F3] pb-3">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#0B716D]">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Experiment Configuration
          </div>
          <h3 className="font-heading font-bold text-base text-[#172B34] mt-0.5">
            Configure Model &amp; Validation Protocol
          </h3>
        </div>
        <span className="font-mono text-[10px] px-2 py-1 rounded bg-[#F5F7F8] border border-[#E1E7EA] text-[#5B6B73]">
          {totalRecords.toLocaleString()} labeled synthetic records
        </span>
      </div>

      {/* Name & Model */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 space-y-1.5">
          <label className="block text-[11px] font-medium text-[#4B5D67]">Experiment Name</label>
          <input
            type="text"
            value={config.experimentName}
            disabled={isTraining}
            onChange={(e) => updateConfig({ experimentName: e.target.value })}
            placeholder="Experiment 001"
            className="w-full px-3 py-2 rounded-md border border-[#DCE3E6] bg-white text-xs text-[#172B34] focus:outline-none focus:border-[#0B716D]"
          />
        </div>

        <div className="lg:col-span-8 space-y-1.5">
          <label className="block text-[11px] font-medium text-[#4B5D67]">Model Selection</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {MODELS.map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={isTraining}
                onClick={() => setModelName(m.id)}
                className={`p-2.5 rounded-lg border text-left transition-colors ${
                  config.modelName === m.id
                    ? 'bg-[#F4FBF8] border-[#0B716D] text-[#075451]'
                    : 'bg-[#F8FAFB] border-[#E1E7EA] text-[#4B5D67] hover:border-[#9CC3BE]'
                }`}
              >
                <div className="text-[11px] font-semibold leading-tight">{m.label}</div>
                <div className="text-[9.5px] text-[#71818B] mt-0.5 leading-snug">{m.desc}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Training/Testing Allocation Slider */}
      <DatasetSplitSlider
        trainPct={config.trainPct}
        totalRecords={totalRecords}
        disabled={isTraining}
        onChange={(trainPct) => updateConfig({ trainPct })}
      />

      {/* Validation Method, Seed, Class Balancing & Model-Specific Parameters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="space-y-1.5">
          <label className="block text-[11px] font-medium text-[#4B5D67]">Validation Method</label>
          <select
            value={config.cvFolds}
            disabled={isTraining}
            onChange={(e) => updateConfig({ cvFolds: Number(e.target.value) as 3 | 5 | 10 })}
            className="w-full px-3 py-2 rounded-md border border-[#DCE3E6] bg-white text-xs text-[#172B34]"
          >
            <option value={3}>3-Fold Cross Validation</option>
            <option value={5}>5-Fold Cross Validation</option>
            <option value={10}>10-Fold Cross Validation</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] font-medium text-[#4B5D67]">Random Seed</label>
          <input
            type="number"
            min={0}
            max={999999}
            value={config.randomSeed}
            disabled={isTraining}
            onChange={(e) => updateConfig({ randomSeed: Math.max(0, Number(e.target.value) || 0) })}
            className="w-full px-3 py-2 rounded-md border border-[#DCE3E6] bg-white text-xs font-mono text-[#172B34]"
          />
        </div>

        {/* Supported model-specific parameters ONLY */}
        {config.modelName === 'logistic_regression' && (
          <>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#4B5D67]">Regularization (C)</label>
              <input
                type="number"
                step={0.1}
                min={0.01}
                max={100}
                disabled={isTraining}
                value={config.params.C ?? 1.0}
                onChange={(e) => setParam('C', Math.max(0.01, Number(e.target.value) || 1.0))}
                className="w-full px-3 py-2 rounded-md border border-[#DCE3E6] bg-white text-xs font-mono text-[#172B34]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#4B5D67]">Max Iterations</label>
              <input
                type="number"
                min={50}
                max={2000}
                step={50}
                disabled={isTraining}
                value={config.params.max_iter ?? 400}
                onChange={(e) => setParam('max_iter', Math.max(50, Number(e.target.value) || 400))}
                className="w-full px-3 py-2 rounded-md border border-[#DCE3E6] bg-white text-xs font-mono text-[#172B34]"
              />
            </div>
          </>
        )}

        {config.modelName === 'decision_tree' && (
          <>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#4B5D67]">Max Tree Depth</label>
              <input
                type="number"
                min={1}
                max={25}
                disabled={isTraining}
                value={config.params.max_depth ?? 6}
                onChange={(e) => setParam('max_depth', Math.max(1, Number(e.target.value) || 6))}
                className="w-full px-3 py-2 rounded-md border border-[#DCE3E6] bg-white text-xs font-mono text-[#172B34]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#4B5D67]">Min Samples Split</label>
              <input
                type="number"
                min={2}
                max={100}
                disabled={isTraining}
                value={config.params.min_samples_split ?? 10}
                onChange={(e) => setParam('min_samples_split', Math.max(2, Number(e.target.value) || 10))}
                className="w-full px-3 py-2 rounded-md border border-[#DCE3E6] bg-white text-xs font-mono text-[#172B34]"
              />
            </div>
          </>
        )}

        {config.modelName === 'random_forest' && (
          <>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#4B5D67]">Estimators (Trees)</label>
              <input
                type="number"
                min={10}
                max={300}
                step={10}
                disabled={isTraining}
                value={config.params.n_estimators ?? 100}
                onChange={(e) => setParam('n_estimators', Math.max(10, Number(e.target.value) || 100))}
                className="w-full px-3 py-2 rounded-md border border-[#DCE3E6] bg-white text-xs font-mono text-[#172B34]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#4B5D67]">Max Tree Depth</label>
              <input
                type="number"
                min={2}
                max={25}
                disabled={isTraining}
                value={config.params.max_depth ?? 10}
                onChange={(e) => setParam('max_depth', Math.max(2, Number(e.target.value) || 10))}
                className="w-full px-3 py-2 rounded-md border border-[#DCE3E6] bg-white text-xs font-mono text-[#172B34]"
              />
            </div>
          </>
        )}

        {config.modelName === 'sgd_classifier' && (
          <>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#4B5D67]">L2 Alpha</label>
              <input
                type="number"
                step={0.0005}
                min={0.00001}
                max={1}
                disabled={isTraining}
                value={config.params.alpha ?? 0.001}
                onChange={(e) => setParam('alpha', Math.max(0.00001, Number(e.target.value) || 0.001))}
                className="w-full px-3 py-2 rounded-md border border-[#DCE3E6] bg-white text-xs font-mono text-[#172B34]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#4B5D67]">Epochs (Iterations)</label>
              <input
                type="number"
                min={5}
                max={80}
                disabled={isTraining}
                value={config.params.max_iter ?? 25}
                onChange={(e) => setParam('max_iter', Math.max(5, Number(e.target.value) || 25))}
                className="w-full px-3 py-2 rounded-md border border-[#DCE3E6] bg-white text-xs font-mono text-[#172B34]"
              />
            </div>
          </>
        )}
      </div>

      {/* Options + Notes + Submit */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-2 border-t border-[#EEF2F3]">
        <div className="flex-1 space-y-2">
          <label className="inline-flex items-center gap-2 text-xs text-[#4B5D67] cursor-pointer">
            <input
              type="checkbox"
              checked={config.classBalancing}
              disabled={isTraining}
              onChange={(e) => updateConfig({ classBalancing: e.target.checked })}
              className="accent-[#0B716D] w-3.5 h-3.5"
            />
            <span>Enable class balancing (`class_weight=&quot;balanced&quot;`)</span>
          </label>
          <input
            type="text"
            value={config.notes}
            disabled={isTraining}
            onChange={(e) => updateConfig({ notes: e.target.value })}
            placeholder="Optional experiment notes..."
            className="w-full px-3 py-1.5 rounded-md border border-[#DCE3E6] bg-[#F8FAFB] text-xs text-[#172B34] focus:outline-none focus:border-[#0B716D]"
          />
        </div>

        <button
          type="button"
          disabled={isTraining || !config.experimentName.trim()}
          onClick={onStartTraining}
          className="px-5 py-2.5 rounded-md bg-[#0B716D] hover:bg-[#075451] disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors shrink-0"
        >
          <Play className="w-3.5 h-3.5" />
          {isTraining ? 'Training in Progress...' : 'Start Training'}
        </button>
      </div>
    </section>
  );
};
