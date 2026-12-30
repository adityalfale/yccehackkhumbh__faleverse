export interface PlddtBand {
  id: 'very_high' | 'confident' | 'low' | 'very_low';
  label: string;
  range: string;
  hex: string;
  textHex: string;
}

/**
 * Conventional AlphaFold per-residue pLDDT confidence palette.
 * Must ONLY be applied to verified AI-predicted structures whose B-factor column
 * explicitly represents pLDDT confidence estimates — never experimental B-factors.
 */
export const PLDDT_BANDS: PlddtBand[] = [
  {
    id: 'very_high',
    label: 'Very high',
    range: 'pLDDT > 90',
    hex: '#0053D6',
    textHex: '#FFFFFF',
  },
  {
    id: 'confident',
    label: 'Confident',
    range: '70 < pLDDT ≤ 90',
    hex: '#65CBF3',
    textHex: '#0F2530',
  },
  {
    id: 'low',
    label: 'Low',
    range: '50 < pLDDT ≤ 70',
    hex: '#FFDB13',
    textHex: '#1F2407',
  },
  {
    id: 'very_low',
    label: 'Very low',
    range: 'pLDDT ≤ 50',
    hex: '#FF7D45',
    textHex: '#1E1109',
  },
];

export function getPlddtHex(score: number | undefined | null): string {
  if (typeof score !== 'number' || !Number.isFinite(score)) {
    return '#94A3B8';
  }
  if (score > 90) return '#0053D6';
  if (score > 70) return '#65CBF3';
  if (score > 50) return '#FFDB13';
  return '#FF7D45';
}

export function formatFractionPct(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 'Not available';
  }
  return `${(value * 100).toFixed(1)}%`;
}
