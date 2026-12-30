import { describe, expect, it } from 'vitest';
import { PLDDT_BANDS, formatFractionPct, getPlddtHex } from './proteinColoring';

describe('proteinColoring', () => {
  it('defines all four conventional AlphaFold pLDDT bands', () => {
    expect(PLDDT_BANDS).toHaveLength(4);
    expect(PLDDT_BANDS.map((b) => b.hex)).toEqual([
      '#0053D6',
      '#65CBF3',
      '#FFDB13',
      '#FF7D45',
    ]);
  });

  it('maps exact boundary values accurately', () => {
    expect(getPlddtHex(95.2)).toBe('#0053D6');
    expect(getPlddtHex(90.01)).toBe('#0053D6');
    expect(getPlddtHex(90)).toBe('#65CBF3');
    expect(getPlddtHex(70.01)).toBe('#65CBF3');
    expect(getPlddtHex(70)).toBe('#FFDB13');
    expect(getPlddtHex(50.01)).toBe('#FFDB13');
    expect(getPlddtHex(50)).toBe('#FF7D45');
    expect(getPlddtHex(22.4)).toBe('#FF7D45');
  });

  it('returns neutral fallback for missing or invalid confidence values', () => {
    expect(getPlddtHex(undefined)).toBe('#94A3B8');
    expect(getPlddtHex(null)).toBe('#94A3B8');
    expect(getPlddtHex(Number.NaN)).toBe('#94A3B8');
  });

  it('formats fractions or returns Not available honestly when missing', () => {
    expect(formatFractionPct(0.878)).toBe('87.8%');
    expect(formatFractionPct(0.02)).toBe('2.0%');
    expect(formatFractionPct(null)).toBe('Not available');
    expect(formatFractionPct(undefined)).toBe('Not available');
  });
});
