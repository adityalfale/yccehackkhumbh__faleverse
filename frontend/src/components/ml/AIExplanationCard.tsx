import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { MLExplanation, mlApi } from '../../services/mlApi';

interface AIExplanationCardProps {
  runId: string;
  explanation: MLExplanation | null;
  onExplanation: (exp: MLExplanation) => void;
}

export const AIExplanationCard: React.FC<AIExplanationCardProps> = ({
  runId,
  explanation,
  onExplanation,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleExplain = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await mlApi.explainRun(runId);
      onExplanation(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to generate explanation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-xl bg-white border border-[#E1E7EA] p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#4776C7]" />
          <h4 className="font-heading font-bold text-sm text-[#172B34]">
            AI Performance Explanation
          </h4>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={handleExplain}
          className="px-3 py-1.5 rounded-md bg-[#4776C7] hover:bg-[#3661ac] disabled:opacity-45 text-white text-xs font-semibold"
        >
          {loading ? 'Explaining...' : explanation ? 'Refresh Explanation' : 'Explain Metrics'}
        </button>
      </div>

      {error && <div className="text-xs text-[#C95252]">{error}</div>}

      {!explanation ? (
        <p className="text-xs text-[#71818B]">
          Request an explanation of the sanitized aggregate metrics for <strong>{runId}</strong>. Uses Gemini when configured or a deterministic local statistical explanation fallback.
        </p>
      ) : (
        <div className="space-y-2.5 text-xs text-[#374852] leading-relaxed">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#0B716D]">
            Source: {explanation.source_label}
          </div>
          <p>{explanation.summary}</p>
          <p>
            <strong className="text-[#172B34]">Overfitting / Gap Check:</strong>{' '}
            {explanation.overfitting_check}
          </p>
          <p>
            <strong className="text-[#172B34]">Precision &amp; Recall:</strong>{' '}
            {explanation.precision_recall_note}
          </p>
          <ul className="list-disc pl-5 space-y-1 text-[11px] text-[#5B6B73]">
            {explanation.imbalance_and_limits.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
