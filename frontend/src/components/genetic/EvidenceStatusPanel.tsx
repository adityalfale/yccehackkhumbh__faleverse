import React from 'react';

interface EvidenceRow {
  item: string;
  status: string;
  tone: 'green' | 'blue' | 'amber' | 'gray';
}

const ROWS: EvidenceRow[] = [
  { item: 'Dataset metadata validation', status: 'Calculated from uploaded demonstration data', tone: 'green' },
  { item: 'Dataset quality analysis', status: 'Calculated', tone: 'green' },
  { item: 'Genetic variation illustration', status: 'Educational example', tone: 'blue' },
  { item: 'Molecular comparison', status: 'Illustrative', tone: 'blue' },
  { item: 'Conservation visualization', status: 'Educational example', tone: 'blue' },
  { item: 'Pathogen-specific vaccine target identification', status: 'Not evaluated', tone: 'gray' },
  { item: 'Experimental validation', status: 'Not performed', tone: 'amber' },
  { item: 'Clinical effectiveness', status: 'Not established', tone: 'amber' },
];

const BADGE_CLS: Record<EvidenceRow['tone'], string> = {
  green: 'bg-[#E3F5EE] text-[#075451] border-[#BCE3D5]',
  blue: 'bg-[#EEF3FB] text-[#2F5597] border-[#C9DAF4]',
  amber: 'bg-[#FEF6E6] text-[#9A6A16] border-[#F0DCAB]',
  gray: 'bg-[#F5F7F8] text-[#5B6B73] border-[#E1E7EA]',
};

export const EvidenceStatusPanel: React.FC = () => {
  return (
    <section
      id="ga-evidence"
      className="rounded-xl bg-white border border-[#E1E7EA] overflow-hidden scroll-mt-20"
    >
      <div className="px-5 py-4 border-b border-[#E1E7EA] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-heading font-bold text-base text-[#172B34]">
            Evidence and Validation Status
          </h3>
          <p className="text-xs text-[#71818B] mt-0.5">
            Explicit separation between verified software calculations, educational illustrations, and unproven clinical outcomes.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-[10px] font-mono">
          <span className="px-2 py-0.5 rounded bg-[#E3F5EE] text-[#075451]">Calculated</span>
          <span className="px-2 py-0.5 rounded bg-[#EEF3FB] text-[#2F5597]">Educational</span>
          <span className="px-2 py-0.5 rounded bg-[#FEF6E6] text-[#9A6A16]">Evidence Needed</span>
          <span className="px-2 py-0.5 rounded bg-[#F5F7F8] text-[#5B6B73]">Not Evaluated</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[540px]">
          <thead className="bg-[#FAFBFB] border-b border-[#E1E7EA] text-[10px] font-mono uppercase text-[#71818B]">
            <tr>
              <th className="px-5 py-2.5">Component / Claim</th>
              <th className="px-5 py-2.5 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF2F3]">
            {ROWS.map((r) => (
              <tr key={r.item} className="hover:bg-[#F8FAFB]">
                <td className="px-5 py-3 font-medium text-[#172B34]">{r.item}</td>
                <td className="px-5 py-3 text-right">
                  <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[10.5px] font-mono font-medium ${BADGE_CLS[r.tone]}`}>
                    {r.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
