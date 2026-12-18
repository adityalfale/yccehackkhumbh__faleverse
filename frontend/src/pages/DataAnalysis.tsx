import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Search, Box, ExternalLink } from 'lucide-react';
import { useDatasetStore } from '../stores/useDatasetStore';
import { HISTORICAL_OUTBREAKS, SCIENTIFIC_GLOSSARY } from '../data/nipahData';
import { HistoricalMapSVG } from '../components/charts/HistoricalMapSVG';
import { DatasetOverviewTab } from '../components/analysis/DatasetOverviewTab';
import { OutbreakEvent } from '../types';

type AnalysisTab = 'overview' | 'historical' | 'concepts';

export const DataAnalysis: React.FC = () => {
  const navigate = useNavigate();
  const { files, getAllRecords, loadSampleDataset } = useDatasetStore();
  const allRecords = getAllRecords();

  const [tab, setTab] = useState<AnalysisTab>('overview');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [glossarySearch, setGlossarySearch] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<OutbreakEvent>(
    HISTORICAL_OUTBREAKS.find((e) => e.id === 'in-kl-2018') ?? HISTORICAL_OUTBREAKS[0],
  );

  // Historical filters
  const filteredOutbreaks = useMemo(() => {
    return HISTORICAL_OUTBREAKS.filter((ev) => {
      const okYear = yearFilter === 'all' || String(ev.year) === yearFilter;
      const okReg = regionFilter === 'all' || ev.country === regionFilter;
      return okYear && okReg;
    });
  }, [yearFilter, regionFilter]);

  const chartOutbreaks = useMemo(
    () =>
      filteredOutbreaks
        .filter((e) => e.cases !== null)
        .map((e) => ({
          label: `${e.year} ${e.country === 'India' ? e.region.split(' ')[0] : e.country}`,
          cases: e.cases ?? 0,
          deaths: e.deaths ?? 0,
        })),
    [filteredOutbreaks],
  );

  const filteredGlossary = useMemo(() => {
    const q = glossarySearch.trim().toLowerCase();
    if (!q) return SCIENTIFIC_GLOSSARY;
    return SCIENTIFIC_GLOSSARY.filter(
      (g) =>
        g.term.toLowerCase().includes(q) ||
        g.definition.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q),
    );
  }, [glossarySearch]);

  const uniqueYears = Array.from(new Set(HISTORICAL_OUTBREAKS.map((e) => e.year))).sort();
  const uniqueCountries = Array.from(new Set(HISTORICAL_OUTBREAKS.map((e) => e.country)));

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-accent">
            Page 03 · Descriptive &amp; Historical Analysis
          </div>
          <h2 className="font-heading font-bold text-2xl text-ink mt-0.5">Data Analysis</h2>
        </div>

        <div className="inline-flex bg-white border border-[#E1E7EA] rounded-lg p-1 text-xs font-medium shadow-sm">
          {(
            [
              { id: 'overview', label: 'Dataset Overview' },
              { id: 'historical', label: 'Historical Analysis' },
              { id: 'concepts', label: 'Scientific Concepts' },
            ] as { id: AnalysisTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 rounded-md transition-colors ${
                tab === t.id
                  ? 'bg-[#0B716D] text-white font-semibold'
                  : 'text-[#71818B] hover:text-[#172B34]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: DATASET OVERVIEW */}
      {tab === 'overview' && (
        <DatasetOverviewTab
          files={files}
          allRecords={allRecords}
          onLoadSample={loadSampleDataset}
        />
      )}

      {/* TAB 2: HISTORICAL ANALYSIS */}
      {tab === 'historical' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg bg-surface border border-line">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-2">
                <span className="font-mono text-[10px] uppercase text-muted">Year</span>
                <select
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded border border-line bg-canvas text-xs"
                >
                  <option value="all">All Years</option>
                  {uniqueYears.map((y) => (
                    <option key={y} value={String(y)}>{y}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2">
                <span className="font-mono text-[10px] uppercase text-muted">Country</span>
                <select
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded border border-line bg-canvas text-xs"
                >
                  <option value="all">All Regions</option>
                  {uniqueCountries.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
            <span className="text-[11px] font-mono text-muted">
              Historical surveillance only — not future predictions
            </span>
          </div>

          <div className="grid lg:grid-cols-2 gap-5">
            <div>
              <h3 className="font-heading font-semibold text-sm text-ink mb-2">
                India Historical Cluster Geography (2001–2025)
              </h3>
              <HistoricalMapSVG
                events={filteredOutbreaks}
                selectedId={selectedEvent.id}
                onSelect={setSelectedEvent}
                focusIndia
              />
            </div>

            <div className="p-5 rounded-lg bg-surface border border-line">
              <h3 className="font-heading font-semibold text-sm text-ink mb-1">
                Published Aggregate Cases &amp; Deaths
              </h3>
              <p className="text-[11px] text-muted mb-3">
                Excludes recurrent qualitative summary markers lacking a single-year integer count.
              </p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartOutbreaks}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE5E7" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64747D' }} interval={0} angle={-24} textAnchor="end" height={54} />
                    <YAxis tick={{ fontSize: 11, fill: '#64747D' }} />
                    <Tooltip />
                    <Bar dataKey="cases" name="Published Cases" fill="#347D83" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="deaths" name="Deaths" fill="#BC4949" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Accessible Historical Data Table */}
          <div className="bg-surface border border-line rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[700px]">
                <thead className="bg-canvas text-[10px] font-mono uppercase text-muted border-b border-line">
                  <tr>
                    <th className="px-4 py-2.5">Year</th>
                    <th className="px-4 py-2.5">Country</th>
                    <th className="px-4 py-2.5">State / Region</th>
                    <th className="px-4 py-2.5">Cases</th>
                    <th className="px-4 py-2.5">Deaths</th>
                    <th className="px-4 py-2.5">Reporting Date</th>
                    <th className="px-4 py-2.5">Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredOutbreaks.map((ev) => (
                    <tr key={ev.id} className="hover:bg-canvas/50">
                      <td className="px-4 py-2.5 font-mono font-semibold text-ink">{ev.year}</td>
                      <td className="px-4 py-2.5">{ev.country}</td>
                      <td className="px-4 py-2.5 text-muted">{ev.region}</td>
                      <td className="px-4 py-2.5 font-mono">{ev.casesLabel}</td>
                      <td className="px-4 py-2.5 font-mono">{ev.deathsLabel}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-muted">{ev.reportingDate}</td>
                      <td className="px-4 py-2.5">
                        <a
                          href={ev.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-accent hover:underline inline-flex items-center gap-1 text-[11px]"
                        >
                          {ev.sourceLabel}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SCIENTIFIC CONCEPTS GLOSSARY */}
      {tab === 'concepts' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={glossarySearch}
                onChange={(e) => setGlossarySearch(e.target.value)}
                placeholder="Search scientific glossary…"
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-line bg-surface focus:outline-none focus:border-accent"
              />
            </div>

            <button
              onClick={() => navigate('/explorer?mode=microscopic')}
              className="px-4 py-2 rounded bg-accent hover:bg-accent-hover text-white text-xs font-semibold inline-flex items-center gap-2"
            >
              <Box className="w-3.5 h-3.5" />
              OPEN INTERACTIVE EXPLORER
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {filteredGlossary.map((entry) => (
              <article key={entry.id} className="p-5 rounded-lg bg-surface border border-line flex flex-col">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-accent">
                    {entry.category}
                  </span>
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-canvas border border-line text-muted">
                    Scale: {entry.scale}
                  </span>
                </div>
                <h3 className="font-heading font-bold text-base text-ink">{entry.term}</h3>
                <p className="mt-2 text-xs text-ink/90 leading-relaxed">{entry.definition}</p>
                <div className="mt-3 pt-3 border-t border-line text-[11px] text-muted leading-relaxed">
                  {entry.teachingExample}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
