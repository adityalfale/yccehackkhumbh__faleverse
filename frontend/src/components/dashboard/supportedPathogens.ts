export interface SupportedPathogen {
  id: string;
  name: string;
  abbreviation: string;
  classification: string;
  family: string;
  status: 'available';
}

export const SUPPORTED_PATHOGENS: readonly SupportedPathogen[] = [
  {
    id: 'nipah',
    name: 'Nipah Virus',
    abbreviation: 'NiV',
    classification: 'Zoonotic RNA Virus',
    family: 'Paramyxoviridae',
    status: 'available',
  },
];

export const PATHOGEN_SESSION_KEY = 'bioscope_selected_pathogen_v1';

export function isSupportedPathogenId(value: string | null): value is string {
  if (!value) return false;
  return SUPPORTED_PATHOGENS.some((p) => p.id === value && p.status === 'available');
}

export function readStoredPathogen(): string | null {
  try {
    const raw = window.sessionStorage.getItem(PATHOGEN_SESSION_KEY);
    return isSupportedPathogenId(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function writeStoredPathogen(pathogenId: string | null): void {
  try {
    if (pathogenId === null) {
      window.sessionStorage.removeItem(PATHOGEN_SESSION_KEY);
    } else if (isSupportedPathogenId(pathogenId)) {
      window.sessionStorage.setItem(PATHOGEN_SESSION_KEY, pathogenId);
    }
  } catch {
    // Gracefully ignore unavailable sessionStorage
  }
}
