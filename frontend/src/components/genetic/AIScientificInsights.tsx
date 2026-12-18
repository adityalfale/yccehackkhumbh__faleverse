import React, { useState } from 'react';
import { Sparkles, Copy, Check, RefreshCw, Download, BookOpen, ExternalLink } from 'lucide-react';
import { WHO_FACT_SHEET } from '../../data/nipahData';

interface ConceptDoc {
  question: string;
  topic: string;
  overview: string;
  explanation: string;
  interpretation: string;
  relevance: string;
  limitations: string;
}

const REFERENCE_TOPICS: ConceptDoc[] = [
  {
    question: 'What is a mutation?',
    topic: 'Understanding genetic mutations',
    overview: 'A mutation is a change in genetic material (RNA or DNA) compared to an earlier reference version.',
    explanation: 'When a virus copies its genome, occasional copying differences occur. Many changes have no noticeable effect (neutral), while others can affect shape or stability.',
    interpretation: 'In the fictional variation grid above, an amber token represents a changed visual shape relative to Illustration A.',
    relevance: 'Helps researchers describe how sequences evolve over time without relying on guesswork.',
    limitations: 'Knowing a change exists does not predict disease severity or clinical outcomes.',
  },
  {
    question: 'Why do some features remain unchanged?',
    topic: 'Mutation constraints',
    overview: 'Some regions change rarely because altering them interferes with essential biological functions.',
    explanation: 'Just as replacing a wheel’s circular shape breaks rolling function, critical folded structures often tolerate fewer alterations than flexible surface regions.',
    interpretation: 'Teal tokens across Illustrations A–E demonstrate unchanged abstract features conceptually.',
    relevance: 'Conservation guides scientific discussions about shared structural features.',
    limitations: 'BioScope does not identify actual constrained sites on Nipah virus.',
  },
  {
    question: 'What is molecular conservation?',
    topic: 'Conserved biological features',
    overview: 'Molecular conservation describes similarity retained across multiple versions of a gene or protein.',
    explanation: 'High similarity means a feature appears consistently across the compared samples.',
    interpretation: 'Groups I, II, and V in the Conservation heatmap visualize uniform teal blocks as an educational metaphor.',
    relevance: 'A foundational concept in comparative biology and immunology education.',
    limitations: 'Conserved regions alone do not guarantee effective vaccine protection.',
  },
  {
    question: 'What is an antibody?',
    topic: 'Immune recognition',
    overview: 'An antibody is a Y-shaped protein produced by immune cells (B cells) that recognizes specific molecular shapes.',
    explanation: 'The two upper tips bind selectively to matching shapes (epitopes) on foreign targets (antigens), flagging them for clearance.',
    interpretation: 'Shown generically in the Conservation & Vaccine Research diagram above.',
    relevance: 'Central to understanding natural immunity and vaccine-induced responses.',
    limitations: 'Generic diagrams do not model antibody affinity or neutralization strength.',
  },
  {
    question: 'What is an antigen?',
    topic: 'Antigens & epitopes',
    overview: 'An antigen is any molecule or structural marker that can be recognized by the immune system.',
    explanation: 'Antibodies interact with small surface pockets on an antigen called epitopes.',
    interpretation: 'Represented as the circular generic marker with an amber epitope arc in the teaching graphic.',
    relevance: 'Explains the target concept behind immune recognition.',
    limitations: 'Illustrative only—no real Nipah antigen designs are presented.',
  },
  {
    question: 'Why is experimental evidence necessary?',
    topic: 'Vaccine research principles',
    overview: 'Patterns observed in software illustrations cannot prove real-world safety or efficacy.',
    explanation: 'Real medical interventions require controlled laboratory validation, safety studies, and multi-phase clinical trials.',
    interpretation: 'Reflected in the Evidence & Validation Status table separating calculations from clinical evidence.',
    relevance: 'Protects scientific integrity and patient safety.',
    limitations: 'No licensed human Nipah vaccine is currently available per WHO guidance.',
  },
  {
    question: 'Explain this illustration in simple words.',
    topic: 'Scientific limitations',
    overview: 'BioScope uses fictional shapes and 3D loops to teach general biology concepts safely.',
    explanation: 'Think of the teal pieces as parts that stay the same and amber pieces as a single shape that changes—like swapping one Lego brick on a model bridge.',
    interpretation: 'The models teach vocabulary (variation, conservation, immune recognition) without using real pathogen data.',
    relevance: 'Makes core virology concepts approachable for students and hackathon judges.',
    limitations: 'Never treat educational visuals as predictions about Nipah virus behavior.',
  },
];

interface AIScientificInsightsProps {
  geminiConfigured: boolean;
  onDownloadMarkdown: () => void;
}

export const AIScientificInsights: React.FC<AIScientificInsightsProps> = ({
  geminiConfigured,
  onDownloadMarkdown,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [aiResponse, setAiResponse] = useState<ConceptDoc | null>(null);
  const [sourceLabel, setSourceLabel] = useState<'reference' | 'gemini'>('reference');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const activeDoc = aiResponse ?? REFERENCE_TOPICS[selectedIdx];

  const handleSelectTopic = (idx: number) => {
    setSelectedIdx(idx);
    setAiResponse(null);
    setSourceLabel('reference');
  };

  const handleRegenerate = async () => {
    if (!geminiConfigured) {
      setSourceLabel('reference');
      setAiResponse(REFERENCE_TOPICS[selectedIdx]);
      return;
    }
    setLoading(true);
    try {
      const resp = await fetch('/api/mcp/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: REFERENCE_TOPICS[selectedIdx].question,
          page_context: '/genetic-analysis',
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        setAiResponse({
          ...REFERENCE_TOPICS[selectedIdx],
          explanation: data.answer || REFERENCE_TOPICS[selectedIdx].explanation,
        });
        setSourceLabel('gemini');
      } else {
        setSourceLabel('reference');
      }
    } catch {
      setSourceLabel('reference');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    const text = `${activeDoc.topic}\n\nOverview: ${activeDoc.overview}\nExplanation: ${activeDoc.explanation}\nInterpretation: ${activeDoc.interpretation}\nScientific Relevance: ${activeDoc.relevance}\nLimitations: ${activeDoc.limitations}\nSource: ${WHO_FACT_SHEET.sourceUrl}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore
    }
  };

  return (
    <section className="rounded-xl bg-white border border-[#E1E7EA] p-5 flex flex-col gap-4 h-full">
      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#EEF2F3]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-heading font-bold text-base text-[#172B34]">
              AI Scientific Insights
            </h3>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
                sourceLabel === 'gemini' && geminiConfigured
                  ? 'bg-[#EEF3FB] text-[#4776C7] border-[#C9DAF4]'
                  : 'bg-[#F5F7F8] text-[#71818B] border-[#E1E7EA]'
              }`}
            >
              {sourceLabel === 'gemini' && geminiConfigured ? (
                <>
                  <Sparkles className="w-3 h-3" /> Gemini Explanation
                </>
              ) : (
                <>
                  <BookOpen className="w-3 h-3" /> Reference-based educational explanation
                </>
              )}
            </span>
          </div>
          <p className="text-[11px] text-[#71818B] mt-0.5">
            Educational concept explanations grounded in WHO references and fictional examples.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E1E7EA] text-[11px] text-[#172B34] hover:border-[#0B716D]/50"
          >
            {copied ? <Check className="w-3 h-3 text-[#0B716D]" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={handleRegenerate}
            disabled={loading}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E1E7EA] text-[11px] text-[#172B34] hover:border-[#0B716D]/50 disabled:opacity-45"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            Regenerate
          </button>
          <button
            type="button"
            onClick={onDownloadMarkdown}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0B716D] hover:bg-[#075451] text-white text-[11px] font-medium"
          >
            <Download className="w-3 h-3" /> .md
          </button>
        </div>
      </div>

      {/* Suggested Question Chips */}
      <div className="flex flex-wrap gap-1.5">
        {REFERENCE_TOPICS.map((t, idx) => (
          <button
            key={t.question}
            type="button"
            onClick={() => handleSelectTopic(idx)}
            className={`px-2.5 py-1 rounded-full text-[11px] border transition-colors ${
              idx === selectedIdx
                ? 'bg-[#0B716D] text-white border-[#0B716D] font-medium'
                : 'bg-[#F5F7F8] text-[#4B5D67] border-[#E1E7EA] hover:border-[#0B716D]/50'
            }`}
          >
            {t.question}
          </button>
        ))}
      </div>

      {/* 6-Part Structured Educational Output */}
      <div className="space-y-3 text-xs leading-relaxed flex-1 pt-1">
        <div className="p-3.5 rounded-lg bg-[#F4FBF8] border border-[#CBE6DE]">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#0B716D] font-semibold">
            1. Concept Overview · {activeDoc.topic}
          </div>
          <p className="text-[#172B34] mt-1 font-medium">{activeDoc.overview}</p>
        </div>

        <Part label="2. Educational Explanation" text={activeDoc.explanation} />
        <Part label="3. Interpretation of Fictional Example" text={activeDoc.interpretation} />
        <Part label="4. Scientific Relevance" text={activeDoc.relevance} />
        <Part label="5. Limitations" text={activeDoc.limitations} muted />

        <div className="pt-2 border-t border-[#EEF2F3] flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-mono text-[10px] uppercase text-[#71818B]">6. Verified Reference</span>
          <a
            href={WHO_FACT_SHEET.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="text-[#0B716D] hover:underline inline-flex items-center gap-1 font-mono"
          >
            WHO Nipah virus Fact Sheet <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </section>
  );
};

const Part: React.FC<{ label: string; text: string; muted?: boolean }> = ({ label, text, muted }) => (
  <div>
    <div className="text-[10px] font-mono uppercase tracking-wider text-[#71818B] font-semibold">
      {label}
    </div>
    <p className={`mt-0.5 ${muted ? 'text-[#71818B] text-[11px]' : 'text-[#4B5D67]'}`}>{text}</p>
  </div>
);
