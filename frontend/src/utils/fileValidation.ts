import { DemoRecord, UploadedFileItem } from '../types';

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB safety limit
const ALLOWED_EXTENSIONS = new Set(['json', 'csv', 'fasta', 'fa', 'fna']);
const BLOCKED_EXTENSIONS = new Set([
  'exe', 'dll', 'bat', 'cmd', 'sh', 'ps1', 'js', 'mjs', 'py', 'pkl', 'pickle',
  'pt', 'pth', 'onnx', 'h5', 'hdf5', 'ckpt', 'safetensors', 'joblib', 'zip',
  'tar', 'gz', 'html', 'htm', 'svg',
]);

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function isPlausibleYear(y: number): boolean {
  return Number.isInteger(y) && y >= 1950 && y <= 2100;
}

/**
 * Extracts explicit historical date metadata (year, optional month 1..12, raw string)
 * from record strings or FASTA headers. Never falls back to the current year or upload time.
 */
function parseDateMetadata(input: string): {
  year: number | null;
  month: number | null;
  dateStr: string | null;
} {
  if (!input) return { year: null, month: null, dateStr: null };

  // 1) Explicit ISO date: YYYY-MM-DD or YYYY/MM/DD or YYYY-MM
  const isoMatch = input.match(/(?:^|[^0-9])(19\d{2}|20\d{2})[-/](0?[1-9]|1[0-2])(?:[-/](0?[1-9]|[12]\d|3[01]))?(?=$|[^0-9])/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = isoMatch[3] ? String(Number(isoMatch[3])).padStart(2, '0') : null;
    const mm = String(month).padStart(2, '0');
    return { year, month, dateStr: day ? `${year}-${mm}-${day}` : `${year}-${mm}` };
  }

  // 2) Month name + year: e.g. "Jan 2023", "March-2024", "2024 Feb"
  const monthNameFirst = input.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*[-_,/]?\s*(19\d{2}|20\d{2})\b/i,
  );
  if (monthNameFirst) {
    const month = MONTH_MAP[monthNameFirst[1].toLowerCase()] ?? null;
    const year = Number(monthNameFirst[2]);
    if (month && isPlausibleYear(year)) {
      return { year, month, dateStr: `${year}-${String(month).padStart(2, '0')}` };
    }
  }

  const yearThenMonthName = input.match(
    /\b(19\d{2}|20\d{2})\s*[-_,/]?\s*(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i,
  );
  if (yearThenMonthName) {
    const year = Number(yearThenMonthName[1]);
    const month = MONTH_MAP[yearThenMonthName[2].toLowerCase()] ?? null;
    if (month && isPlausibleYear(year)) {
      return { year, month, dateStr: `${year}-${String(month).padStart(2, '0')}` };
    }
  }

  // 3) Key=value metadata: year=2023, month=04
  const yearKV = input.match(/(?:^|[\s|;:,])(?:collection_)?year\s*[=:]\s*(19\d{2}|20\d{2})(?=$|[\s|;:,])/i);
  const monthKV = input.match(/(?:^|[\s|;:,])(?:collection_)?month\s*[=:]\s*(0?[1-9]|1[0-2])(?=$|[\s|;:,])/i);
  if (yearKV) {
    const year = Number(yearKV[1]);
    const month = monthKV ? Number(monthKV[1]) : null;
    return {
      year,
      month,
      dateStr: month ? `${year}-${String(month).padStart(2, '0')}` : String(year),
    };
  }

  // 4) Bare 4-digit year token separated by non-digits
  const bareYear = input.match(/(?:^|[^0-9])(19\d{2}|20\d{2})(?=$|[^0-9])/);
  if (bareYear) {
    const year = Number(bareYear[1]);
    if (isPlausibleYear(year)) {
      return { year, month: null, dateStr: String(year) };
    }
  }

  return { year: null, month: null, dateStr: null };
}

function extractKV(header: string, keys: string[]): string | null {
  for (const k of keys) {
    const re = new RegExp(`(?:^|[\\s|;,])(?:${k})\\s*[=:]\\s*([^\\s|;,]+)`, 'i');
    const m = header.match(re);
    if (m && m[1]) return m[1].trim();
  }
  return null;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

export async function validateAndParseFile(
  file: File,
  existingRecordIds: Set<string>,
): Promise<UploadedFileItem> {
  const id = `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const ext = getExtension(file.name);
  const now = new Date().toISOString();

  if (BLOCKED_EXTENSIONS.has(ext) || !ALLOWED_EXTENSIONS.has(ext)) {
    const reason = BLOCKED_EXTENSIONS.has(ext)
      ? `Rejected for security: .${ext || 'unknown'} files (executables, scripts, serialized models, or checkpoints) are never loaded or executed.`
      : `Unsupported format (.${ext || 'none'}). Only JSON (.json), CSV (.csv), and synthetic FASTA (.fasta/.fa/.fna) demonstration files are permitted.`;

    return {
      id,
      name: file.name,
      size: file.size,
      type: 'unsupported',
      mimeType: file.type || 'application/octet-stream',
      uploadProgress: 100,
      validationStatus: 'invalid',
      validationMessages: [reason],
      recordCount: 0,
      validRecordCount: 0,
      missingCount: 0,
      duplicateCount: 0,
      invalidRowCount: 0,
      isSample: false,
      previewText: 'File preview disabled for unsupported or unsafe formats.',
      records: [],
      uploadedAt: now,
    };
  }

  if (file.size === 0) {
    return {
      id,
      name: file.name,
      size: 0,
      type: ext === 'json' ? 'json' : ext === 'csv' ? 'csv' : 'fasta',
      mimeType: file.type || 'text/plain',
      uploadProgress: 100,
      validationStatus: 'invalid',
      validationMessages: ['File is empty (0 bytes).'],
      recordCount: 0,
      validRecordCount: 0,
      missingCount: 0,
      duplicateCount: 0,
      invalidRowCount: 0,
      isSample: false,
      previewText: '',
      records: [],
      uploadedAt: now,
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      id,
      name: file.name,
      size: file.size,
      type: ext === 'json' ? 'json' : ext === 'csv' ? 'csv' : 'fasta',
      mimeType: file.type || 'text/plain',
      uploadProgress: 100,
      validationStatus: 'invalid',
      validationMessages: [`File exceeds maximum size limit of ${formatBytes(MAX_FILE_SIZE_BYTES)}.`],
      recordCount: 0,
      validRecordCount: 0,
      missingCount: 0,
      duplicateCount: 0,
      invalidRowCount: 0,
      isSample: false,
      previewText: '',
      records: [],
      uploadedAt: now,
    };
  }

  const text = await file.text();
  const previewText = text.slice(0, 1200);
  const seenIds = new Set<string>(existingRecordIds);
  const messages: string[] = [];
  const records: DemoRecord[] = [];
  let validCount = 0;
  let missingCount = 0;
  let duplicateCount = 0;
  let invalidRowCount = 0;

  if (ext === 'json') {
    try {
      const parsed = JSON.parse(text);
      const containerKeys = ['records', 'data', 'items', 'entries', 'samples', 'sequences', 'results'];
      let rows: unknown[] = [];
      if (Array.isArray(parsed)) {
        rows = parsed;
      } else if (parsed && typeof parsed === 'object') {
        const obj = parsed as Record<string, unknown>;
        const arrayKey = containerKeys.find((k) => Array.isArray(obj[k]));
        rows = arrayKey ? (obj[arrayKey] as unknown[]) : [obj];
      }

      if (rows.length === 0) {
        messages.push('JSON contains no records.');
        return {
          id, name: file.name, size: file.size, type: 'json',
          mimeType: file.type || 'application/json', uploadProgress: 100,
          validationStatus: 'invalid', validationMessages: messages,
          recordCount: 0, validRecordCount: 0, missingCount: 0, duplicateCount: 0, invalidRowCount: 0,
          isSample: false, previewText, records: [], uploadedAt: now,
        };
      }

      rows.forEach((entry: unknown, idx: number) => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
          invalidRowCount++;
          return;
        }
        const raw = entry as Record<string, unknown>;
        const explicitId = raw.record_id ?? raw.id ?? raw.accession ?? raw.sample_id ?? raw.sequence_id ?? raw.name ?? raw.label;
        const recordId = String(explicitId ?? `JSON-${idx + 1}`).trim();

        const dateRaw = raw.collection_date ?? raw.date ?? raw.sample_date ?? raw.timestamp ?? raw.header ?? '';
        const parsedDate = parseDateMetadata(String(dateRaw));
        const hasExplicitYearKey = 'collection_year' in raw || 'year' in raw;
        const yearRaw = raw.collection_year ?? raw.year;
        const explicitYear = yearRaw === null || yearRaw === undefined || yearRaw === '' ? null : Number(yearRaw);
        const year = explicitYear !== null ? explicitYear : parsedDate.year;

        const monthRaw = raw.collection_month ?? raw.month;
        const explicitMonth = monthRaw === null || monthRaw === undefined || monthRaw === '' ? null : Number(monthRaw);
        const month =
          explicitMonth !== null && Number.isInteger(explicitMonth) && explicitMonth >= 1 && explicitMonth <= 12
            ? explicitMonth
            : parsedDate.month;

        const seqStr = typeof raw.sequence === 'string' ? raw.sequence : typeof raw.seq === 'string' ? raw.seq : '';
        const lenRaw = raw.length_nt ?? raw.length ?? raw.seq_length ?? raw.sequence_length;
        const lengthNt =
          lenRaw === null || lenRaw === undefined || lenRaw === ''
            ? seqStr
              ? seqStr.replace(/\s+/g, '').length
              : null
            : Number(lenRaw);

        const regionRaw = raw.region_code ?? raw.region ?? raw.country ?? raw.state ?? raw.location ?? raw.loc ?? raw.zone ?? raw.area;
        const hasExplicitEmptyRegion =
          'region_code' in raw && (raw.region_code === null || String(raw.region_code).trim() === '');
        const hasExplicitEmptyYear =
          hasExplicitYearKey && (yearRaw == null || String(yearRaw).trim() === '') && parsedDate.year === null;

        let flag: DemoRecord['quality_flag'] = 'valid';
        if (explicitId !== undefined && seenIds.has(recordId)) {
          flag = 'duplicate';
          duplicateCount++;
        } else if (year !== null && Number.isNaN(year)) {
          flag = 'invalid_format';
          invalidRowCount++;
        } else if (lengthNt !== null && Number.isNaN(lengthNt)) {
          flag = 'invalid_format';
          invalidRowCount++;
        } else if (hasExplicitEmptyYear || hasExplicitEmptyRegion) {
          flag = 'missing_field';
          missingCount++;
        } else {
          validCount++;
        }
        seenIds.add(recordId);

        const validYear = year !== null && !Number.isNaN(year) ? year : null;
        records.push({
          record_id: recordId,
          sample_group: String(raw.sample_group ?? raw.group ?? raw.cohort ?? raw.dataset ?? raw.category ?? raw.clade ?? 'Uploaded-JSON'),
          collection_year: validYear,
          collection_month: month,
          collection_date:
            parsedDate.dateStr ??
            (validYear && month ? `${validYear}-${String(month).padStart(2, '0')}` : validYear ? String(validYear) : null),
          file_type: 'json',
          region_code: regionRaw !== undefined && regionRaw !== null && String(regionRaw).trim() !== '' ? String(regionRaw).trim() : 'UNSPECIFIED',
          sequence_label: String(raw.sequence_label ?? raw.label ?? raw.name ?? recordId),
          length_nt: lengthNt !== null && !Number.isNaN(lengthNt) ? lengthNt : null,
          quality_flag: flag,
          data_origin: 'synthetic_demo',
          notes: String(raw.notes ?? raw.description ?? 'User-provided demonstration entry (validated safely as data only).'),
          source_file: file.name,
        });
      });

      messages.push(`JSON parsed: ${records.length} record(s) accepted and validated.`);
      if (missingCount > 0) messages.push(`${missingCount} record(s) contain explicit empty/null fields.`);
      if (duplicateCount > 0) messages.push(`${duplicateCount} duplicate record_id value(s) detected.`);
      if (invalidRowCount > 0) messages.push(`${invalidRowCount} invalid record(s) flagged.`);
    } catch (e) {
      return {
        id, name: file.name, size: file.size, type: 'json',
        mimeType: file.type || 'application/json', uploadProgress: 100,
        validationStatus: 'invalid',
        validationMessages: [`Malformed JSON syntax: ${e instanceof Error ? e.message : 'parse error'}`],
        recordCount: 0, validRecordCount: 0, missingCount: 0, duplicateCount: 0, invalidRowCount: 0,
        isSample: false, previewText, records: [], uploadedAt: now,
      };
    }

    return {
      id, name: file.name, size: file.size, type: 'json',
      mimeType: file.type || 'application/json', uploadProgress: 100,
      validationStatus: invalidRowCount > 0 || missingCount > 0 || duplicateCount > 0 ? 'warning' : 'valid',
      validationMessages: messages,
      recordCount: records.length,
      validRecordCount: validCount,
      missingCount,
      duplicateCount,
      invalidRowCount,
      isSample: false,
      previewText,
      records,
      uploadedAt: now,
    };
  }

  if (ext === 'csv') {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      return {
        id, name: file.name, size: file.size, type: 'csv',
        mimeType: file.type || 'text/csv', uploadProgress: 100,
        validationStatus: 'invalid',
        validationMessages: ['CSV requires a header row and at least one data row.'],
        recordCount: 0, validRecordCount: 0, missingCount: 0, duplicateCount: 0, invalidRowCount: 0,
        isSample: false, previewText, records: [], uploadedAt: now,
      };
    }

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().trim());
    const idxId = headers.indexOf('record_id') !== -1 ? headers.indexOf('record_id') : headers.indexOf('id');
    const idxGroup = headers.indexOf('sample_group');
    const idxYear = headers.indexOf('collection_year') !== -1 ? headers.indexOf('collection_year') : headers.indexOf('year');
    const idxMonth = headers.indexOf('collection_month') !== -1 ? headers.indexOf('collection_month') : headers.indexOf('month');
    const idxDate = headers.indexOf('collection_date') !== -1 ? headers.indexOf('collection_date') : headers.indexOf('date');
    const idxRegion = headers.indexOf('region_code') !== -1 ? headers.indexOf('region_code') : headers.indexOf('region');
    const idxLabel = headers.indexOf('sequence_label');
    const idxLen = headers.indexOf('length_nt') !== -1 ? headers.indexOf('length_nt') : headers.indexOf('length');

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const recordId = (idxId >= 0 ? cols[idxId] : '') || `CSV-${i}`;
      const dateStrRaw = idxDate >= 0 ? cols[idxDate] ?? '' : '';
      const parsedDate = parseDateMetadata(dateStrRaw);
      const yearStr = idxYear >= 0 ? cols[idxYear] ?? '' : '';
      const monthStr = idxMonth >= 0 ? cols[idxMonth] ?? '' : '';
      const lenStr = idxLen >= 0 ? cols[idxLen] ?? '' : '';
      const explicitYear = yearStr === '' ? null : Number(yearStr);
      const year = explicitYear !== null ? explicitYear : parsedDate.year;
      const explicitMonth = monthStr === '' ? null : Number(monthStr);
      const month =
        explicitMonth !== null && Number.isInteger(explicitMonth) && explicitMonth >= 1 && explicitMonth <= 12
          ? explicitMonth
          : parsedDate.month;
      const lengthNt = lenStr === '' ? null : Number(lenStr);

      let flag: DemoRecord['quality_flag'] = 'valid';
      if (seenIds.has(recordId)) {
        flag = 'duplicate';
        duplicateCount++;
      } else if ((yearStr !== '' && Number.isNaN(year)) || (lenStr !== '' && Number.isNaN(lengthNt))) {
        flag = 'invalid_format';
        invalidRowCount++;
      } else if (year === null || (idxRegion >= 0 && !cols[idxRegion])) {
        flag = 'missing_field';
        missingCount++;
      } else {
        validCount++;
      }
      seenIds.add(recordId);

      const validYear = year !== null && !Number.isNaN(year) ? year : null;
      records.push({
        record_id: recordId,
        sample_group: (idxGroup >= 0 && cols[idxGroup]) || 'Uploaded-CSV',
        collection_year: validYear,
        collection_month: month,
        collection_date:
          parsedDate.dateStr ??
          (validYear && month ? `${validYear}-${String(month).padStart(2, '0')}` : validYear ? String(validYear) : null),
        file_type: 'csv',
        region_code: (idxRegion >= 0 && cols[idxRegion]) || 'UNSPECIFIED',
        sequence_label: (idxLabel >= 0 && cols[idxLabel]) || recordId,
        length_nt: lengthNt !== null && !Number.isNaN(lengthNt) ? lengthNt : null,
        quality_flag: flag,
        data_origin: 'synthetic_demo',
        notes: 'Parsed CSV aggregate demonstration row.',
        source_file: file.name,
      });
    }

    messages.push(`CSV parsed: ${records.length} data row(s) inspected.`);
    if (duplicateCount > 0) messages.push(`${duplicateCount} duplicate record_id(s) flagged.`);
    if (missingCount > 0) messages.push(`${missingCount} row(s) missing fields.`);
    if (invalidRowCount > 0) messages.push(`${invalidRowCount} row(s) failed numeric validation.`);

    return {
      id, name: file.name, size: file.size, type: 'csv',
      mimeType: file.type || 'text/csv', uploadProgress: 100,
      validationStatus: invalidRowCount > 0 || missingCount > 0 || duplicateCount > 0 ? 'warning' : 'valid',
      validationMessages: messages,
      recordCount: records.length,
      validRecordCount: validCount,
      missingCount,
      duplicateCount,
      invalidRowCount,
      isSample: false,
      previewText,
      records,
      uploadedAt: now,
    };
  }

  // FASTA parsing (synthetic demonstration only — never sent to pathogen models)
  const blocks = text.split(/(?=^>)/m).map((b) => b.trim()).filter(Boolean);
  if (blocks.length === 0 || !blocks[0].startsWith('>')) {
    return {
      id, name: file.name, size: file.size, type: 'fasta',
      mimeType: file.type || 'text/plain', uploadProgress: 100,
      validationStatus: 'invalid',
      validationMessages: ['Invalid FASTA format: entries must begin with a ">" header line.'],
      recordCount: 0, validRecordCount: 0, missingCount: 0, duplicateCount: 0, invalidRowCount: 0,
      isSample: false, previewText, records: [], uploadedAt: now,
    };
  }

  const validAlphabet = /^[ACGTUNRYKMSWBDHV-]+$/i;
  blocks.forEach((block, i) => {
    const lines = block.split(/\r?\n/);
    const header = lines[0].replace(/^>/, '').trim();
    const label = header.split(/[\s|]/)[0] || `FASTA-${i + 1}`;
    const seq = lines.slice(1).join('').replace(/\s+/g, '');

    let flag: DemoRecord['quality_flag'] = 'valid';
    if (seenIds.has(label)) {
      flag = 'duplicate';
      duplicateCount++;
    } else if (!seq || !validAlphabet.test(seq)) {
      flag = 'invalid_format';
      invalidRowCount++;
    } else {
      validCount++;
    }
    seenIds.add(label);

    const headerDate = parseDateMetadata(header);
    const headerRegion = extractKV(header, ['region', 'region_code', 'loc', 'location']);
    const headerGroup = extractKV(header, ['group', 'sample_group', 'cohort']);

    records.push({
      record_id: label,
      sample_group: headerGroup || 'Uploaded-FASTA',
      collection_year: headerDate.year,
      collection_month: headerDate.month,
      collection_date: headerDate.dateStr,
      file_type: 'fasta',
      region_code: headerRegion || 'REF-EDU',
      sequence_label: label,
      length_nt: seq.length,
      quality_flag: flag,
      data_origin: 'synthetic_demo',
      notes: header
        ? `Header: ${header.slice(0, 140)}`
        : 'Synthetic FASTA syntax check only — no biological scoring performed.',
      source_file: file.name,
    });
  });

  messages.push(`FASTA syntax validated: ${records.length} entry/entries checked (non-predictive).`);
  if (duplicateCount > 0) messages.push(`${duplicateCount} duplicate header(s) flagged.`);
  if (invalidRowCount > 0) messages.push(`${invalidRowCount} entry/entries contained empty or non-IUPAC characters.`);

  return {
    id, name: file.name, size: file.size, type: 'fasta',
    mimeType: file.type || 'text/plain', uploadProgress: 100,
    validationStatus: invalidRowCount > 0 || duplicateCount > 0 ? 'warning' : 'valid',
    validationMessages: messages,
    recordCount: records.length,
    validRecordCount: validCount,
    missingCount: 0,
    duplicateCount,
    invalidRowCount,
    isSample: false,
    previewText,
    rawText: text,
    records,
    uploadedAt: now,
  };
}
