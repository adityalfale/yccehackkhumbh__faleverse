import React, { useMemo, useState, useEffect } from 'react';
import {
  Search,
  Download,
  RotateCcw,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { DemoRecord } from '../../types';
import {
  AnalysisFilterState,
  MONTH_SHORT,
  exportRecordsAsCSV,
  formatRecordDate,
} from './analysisUtils';

interface RecordExplorerProps {
  allRecords: DemoRecord[];
  filteredRecords: DemoRecord[];
  filters: AnalysisFilterState;
  availableYears: string[];
  availableFiles: string[];
  onFilterChange: (patch: Partial<AnalysisFilterState>) => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
}

type SortKey = 'record_id' | 'sample_group' | 'date' | 'region_code' | 'length_nt' | 'quality_flag' | 'source_file';

const FLAG_STYLES: Record<
  DemoRecord['quality_flag'],
  { label: string; cls: string }
> = {
  valid: { label: 'VALID', cls: 'bg-[#E3F5EE] text-[#075451] border-[#BCE3D5]' },
  missing_field: { label: 'MISSING', cls: 'bg-[#FEF6E6] text-[#9A6A16] border-[#F0DCAB]' },
  invalid_format: { label: 'INVALID', cls: 'bg-[#FBECEC] text-[#A83B3B] border-[#EECACA]' },
  duplicate: { label: 'DUPLICATE', cls: 'bg-[#F0EEFA] text-[#534B9B] border-[#D7D2EE]' },
};

export const RecordExplorer: React.FC<RecordExplorerProps> = ({
  allRecords,
  filteredRecords,
  filters,
  availableYears,
  availableFiles,
  onFilterChange,
  onResetFilters,
  hasActiveFilters,
}) => {
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [pageSize, setPageSize] = useState<10 | 25 | 50>(10);
  const [page, setPage] = useState(1);
  const [activeRecord, setActiveRecord] = useState<DemoRecord | null>(null);

  useEffect(() => {
    setPage(1);
  }, [filteredRecords.length, pageSize, sortKey, sortDir]);

  const maxLength = useMemo(() => {
    const vals = filteredRecords
      .map((r) => r.length_nt)
      .filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
    return vals.length > 0 ? Math.max(...vals, 1) : 1;
  }, [filteredRecords]);

  const sortedRecords = useMemo(() => {
    const arr = [...filteredRecords];
    const dir = sortDir === 'asc' ? 1 : -1;
    arr.sort((a, b) => {
      if (sortKey === 'date') {
        const av = (a.collection_year ?? -1) * 100 + (a.collection_month ?? 0);
        const bv = (b.collection_year ?? -1) * 100 + (b.collection_month ?? 0);
        return (av - bv) * dir;
      }
      if (sortKey === 'length_nt') {
        return ((a.length_nt ?? -1) - (b.length_nt ?? -1)) * dir;
      }
      const as = String(a[sortKey] ?? '').toLowerCase();
      const bs = String(b[sortKey] ?? '').toLowerCase();
      return as.localeCompare(bs) * dir;
    });
    return arr;
  }, [filteredRecords, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedRecords.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleRows = sortedRecords.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  return (
    <div
      id="section-table"
      className="rounded-lg bg-white border border-[#E1E7EA] overflow-hidden scroll-mt-20"
    >
      {/* Top Bar */}
      <div className="px-5 py-4 border-b border-[#E1E7EA] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-heading font-semibold text-base text-[#172B34]">
              Record Explorer
            </h3>
            <p className="text-xs text-[#71818B] font-mono tabular-nums mt-0.5">
              Showing {filteredRecords.length} of {allRecords.length} records
              {filters.month !== null ? ` · Month: ${MONTH_SHORT[filters.month - 1]}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#E1E7EA] bg-[#F5F7F8] hover:bg-[#EBF0F2] text-xs font-medium text-[#172B34] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear all filters
              </button>
            )}
            <button
              type="button"
              onClick={() => exportRecordsAsCSV(sortedRecords)}
              disabled={sortedRecords.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0B716D] hover:bg-[#075451] disabled:opacity-40 text-white text-xs font-medium transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export filtered
            </button>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#71818B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => onFilterChange({ search: e.target.value })}
              placeholder="Search ID, region, group, notes…"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-[#E1E7EA] bg-[#F5F7F8] focus:bg-white focus:outline-none focus:border-[#0B716D]"
            />
          </div>

          <select
            value={filters.year}
            onChange={(e) => onFilterChange({ year: e.target.value })}
            aria-label="Filter by year"
            className="text-xs px-3 py-1.5 rounded-md border border-[#E1E7EA] bg-white text-[#172B34] focus:outline-none focus:border-[#0B716D]"
          >
            <option value="all">All years</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y === 'unknown' ? 'Unknown year' : y}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => onFilterChange({ status: e.target.value })}
            aria-label="Filter by validation status"
            className="text-xs px-3 py-1.5 rounded-md border border-[#E1E7EA] bg-white text-[#172B34] focus:outline-none focus:border-[#0B716D]"
          >
            <option value="all">All statuses</option>
            <option value="valid">Valid</option>
            <option value="missing_field">Missing</option>
            <option value="invalid_format">Invalid</option>
            <option value="duplicate">Duplicate</option>
          </select>

          <select
            value={filters.sourceFile}
            onChange={(e) => onFilterChange({ sourceFile: e.target.value })}
            aria-label="Filter by source file"
            className="text-xs px-3 py-1.5 rounded-md border border-[#E1E7EA] bg-white text-[#172B34] focus:outline-none focus:border-[#0B716D]"
          >
            <option value="all">All source files</option>
            {availableFiles.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Scrollable Table with Solid White Sticky Header */}
      <div className="overflow-x-auto max-h-[460px] overflow-y-auto relative">
        <table className="w-full text-left text-xs min-w-[780px] border-collapse">
          <thead className="sticky top-0 z-10 bg-white border-b border-[#E1E7EA] shadow-[0_1px_0_0_#E1E7EA]">
            <tr className="text-[10px] font-mono uppercase tracking-wider text-[#71818B]">
              <SortableTh label="Record ID" k="record_id" onSort={toggleSort} />
              <SortableTh label="Group" k="sample_group" onSort={toggleSort} />
              <SortableTh label="Date" k="date" onSort={toggleSort} />
              <SortableTh label="Region Code" k="region_code" onSort={toggleSort} />
              <SortableTh label="Length" k="length_nt" align="right" onSort={toggleSort} />
              <SortableTh label="Status" k="quality_flag" onSort={toggleSort} />
              <SortableTh label="Source File" k="source_file" onSort={toggleSort} />
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF2F3]">
            {visibleRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-xs text-[#71818B]">
                  No records match the current filters.
                </td>
              </tr>
            ) : (
              visibleRows.map((r, i) => {
                const badge = FLAG_STYLES[r.quality_flag];
                const barPct =
                  r.length_nt !== null ? Math.max(4, Math.min(100, (r.length_nt / maxLength) * 100)) : 0;
                return (
                  <tr
                    key={`${r.record_id}-${r.source_file}-${i}`}
                    onClick={() => setActiveRecord(r)}
                    className={`cursor-pointer transition-colors ${
                      i % 2 === 1 ? 'bg-[#FAFBFB]' : 'bg-white'
                    } hover:bg-[#F0F7F6]`}
                  >
                    <td className="px-4 py-3 font-mono font-medium text-[#172B34] whitespace-nowrap">
                      {r.record_id}
                    </td>
                    <td className="px-4 py-3 text-[#4B5D67] whitespace-nowrap">
                      {r.sample_group}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#172B34] whitespace-nowrap tabular-nums">
                      {formatRecordDate(r)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#71818B] whitespace-nowrap">
                      {r.region_code}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2.5">
                        {r.length_nt !== null && (
                          <div className="w-12 h-1.5 rounded-full bg-[#EEF2F3] overflow-hidden hidden sm:block">
                            <div
                              className="h-full rounded-full bg-[#20A69B]"
                              style={{ width: `${barPct}%` }}
                            />
                          </div>
                        )}
                        <span className="font-mono text-[#172B34] tabular-nums min-w-[34px]">
                          {r.length_nt !== null ? r.length_nt.toLocaleString() : '—'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded border text-[10px] font-mono font-semibold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#71818B] truncate max-w-[190px]">
                      {r.source_file}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-5 py-3 border-t border-[#E1E7EA] bg-[#FAFBFB] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-[#71818B]">
          <span>Rows per page:</span>
          {([10, 25, 50] as const).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => setPageSize(sz)}
              className={`px-2 py-1 rounded font-mono text-[11px] transition-colors ${
                pageSize === sz
                  ? 'bg-[#0B716D] text-white font-semibold'
                  : 'bg-white border border-[#E1E7EA] text-[#172B34] hover:border-[#0B716D]/50'
              }`}
            >
              {sz}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] text-[#71818B] tabular-nums">
          <span>
            Page {safePage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label="Previous page"
            className="p-1 rounded border border-[#E1E7EA] bg-white hover:border-[#0B716D] disabled:opacity-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            aria-label="Next page"
            className="p-1 rounded border border-[#E1E7EA] bg-white hover:border-[#0B716D] disabled:opacity-40"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Side Metadata Drawer (NO modal dialog) */}
      {activeRecord && (
        <div className="fixed inset-y-0 right-0 z-50 w-[min(92vw,380px)] bg-white border-l border-[#E1E7EA] shadow-2xl flex flex-col">
          <div className="px-5 py-4 border-b border-[#E1E7EA] flex items-center justify-between bg-[#F5F7F8]">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#0B716D]">
                Record Metadata
              </div>
              <h4 className="font-heading font-bold text-base text-[#172B34] font-mono mt-0.5">
                {activeRecord.record_id}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setActiveRecord(null)}
              aria-label="Close metadata drawer"
              className="p-1.5 rounded-md text-[#71818B] hover:text-[#172B34] hover:bg-[#E1E7EA]/50"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
            <div className="grid grid-cols-2 gap-3">
              <MetaField label="Sample Group" value={activeRecord.sample_group} />
              <MetaField label="Region Code" value={activeRecord.region_code} mono />
              <MetaField label="Historical Date" value={formatRecordDate(activeRecord)} mono />
              <MetaField
                label="Length"
                value={activeRecord.length_nt !== null ? `${activeRecord.length_nt}` : 'Unknown'}
                mono
              />
              <MetaField label="Sequence Label" value={activeRecord.sequence_label} mono />
              <MetaField label="Data Origin" value={activeRecord.data_origin} mono />
            </div>
            <div className="pt-3 border-t border-[#EEF2F3] space-y-1.5">
              <div className="text-[10px] font-mono uppercase text-[#71818B]">Validation Status</div>
              <span
                className={`inline-block px-2 py-0.5 rounded border text-[10px] font-mono font-semibold ${FLAG_STYLES[activeRecord.quality_flag].cls}`}
              >
                {FLAG_STYLES[activeRecord.quality_flag].label}
              </span>
            </div>
            <div className="pt-3 border-t border-[#EEF2F3] space-y-1">
              <div className="text-[10px] font-mono uppercase text-[#71818B]">Source File</div>
              <div className="font-mono text-[#172B34] break-all">{activeRecord.source_file}</div>
            </div>
            <div className="pt-3 border-t border-[#EEF2F3] space-y-1">
              <div className="text-[10px] font-mono uppercase text-[#71818B]">Notes / Header</div>
              <div className="p-3 rounded-md bg-[#F5F7F8] border border-[#E1E7EA] text-[#172B34] leading-relaxed break-words">
                {activeRecord.notes || 'No additional notes recorded.'}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const SortableTh: React.FC<{
  label: string;
  k: SortKey;
  align?: 'left' | 'right';
  onSort: (k: SortKey) => void;
}> = ({ label, k, align = 'left', onSort }) => (
  <th className={`px-4 py-3 font-semibold whitespace-nowrap ${align === 'right' ? 'text-right' : 'text-left'}`}>
    <button
      type="button"
      onClick={() => onSort(k)}
      className={`inline-flex items-center gap-1 hover:text-[#172B34] transition-colors ${
        align === 'right' ? 'flex-row-reverse' : ''
      }`}
    >
      <span>{label}</span>
      <ArrowUpDown className="w-3 h-3 opacity-60" />
    </button>
  </th>
);

const MetaField: React.FC<{ label: string; value: string; mono?: boolean }> = ({
  label,
  value,
  mono,
}) => (
  <div className="p-2.5 rounded-md bg-[#F5F7F8] border border-[#E1E7EA]">
    <div className="text-[10px] font-mono uppercase text-[#71818B]">{label}</div>
    <div className={`mt-1 text-xs font-medium text-[#172B34] break-words ${mono ? 'font-mono' : ''}`}>
      {value}
    </div>
  </div>
);
