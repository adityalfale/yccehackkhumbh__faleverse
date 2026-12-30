export type ExplorerMode = 'anatomy' | 'organ' | 'microscopic';
export type OrganFocus = 'brain' | 'lungs' | null;
export type ScaleLevel = 'molecule' | 'cell' | 'organ' | 'body';
export type CameraPreset = 'front' | 'back' | 'left' | 'right' | 'reset';
export type QualityTier = 'auto' | 'low' | 'medium' | 'high';
export type VRRenderMode = 'mono' | 'stereo' | 'webxr';

export interface OutbreakEvent {
  id: string;
  year: number;
  endYear?: number;
  country: string;
  region: string;
  lat: number;
  lng: number;
  cases: number | null;
  casesLabel: string;
  deaths: number | null;
  deathsLabel: string;
  cfrPercent: number | null;
  cfrLabel: string;
  reportingDate: string;
  transmissionNote: string;
  isSelectedEvent: boolean;
  sourceUrl: string;
  sourceLabel: string;
}

export interface GlossaryEntry {
  id: string;
  term: string;
  category: 'Genetics & Variation' | 'Immunology' | 'Structural Biology' | 'Evaluation Methodology';
  definition: string;
  teachingExample: string;
  scale: ScaleLevel;
  disclaimer?: string;
}

export interface UploadedFileItem {
  id: string;
  name: string;
  size: number;
  type: 'json' | 'csv' | 'fasta' | 'unsupported';
  mimeType: string;
  uploadProgress: number;
  validationStatus: 'pending' | 'valid' | 'warning' | 'invalid';
  validationMessages: string[];
  recordCount: number;
  validRecordCount: number;
  missingCount: number;
  duplicateCount: number;
  invalidRowCount: number;
  isSample: boolean;
  previewText: string;
  rawText?: string;
  records: DemoRecord[];
  uploadedAt: string;
}

export interface DemoRecord {
  record_id: string;
  sample_group: string;
  collection_year: number | null;
  collection_month?: number | null; // 1..12 when supplied in metadata
  collection_date?: string | null; // Raw ISO or YYYY-MM string when supplied
  file_type?: 'json' | 'csv' | 'fasta';
  region_code: string;
  sequence_label: string;
  length_nt: number | null;
  quality_flag: 'valid' | 'missing_field' | 'invalid_format' | 'duplicate';
  data_origin: 'synthetic_demo';
  notes: string;
  source_file: string;
}

export interface DatasetQualitySummary {
  totalFiles: number;
  validFiles: number;
  invalidFiles: number;
  totalDemoRecords: number;
  validRecords: number;
  missingValues: number;
  duplicateRecords: number;
  invalidRows: number;
  completenessPercent: number;
  status: 'empty' | 'validated' | 'warnings' | 'failed';
  lastUpdated: string | null;
  analysisDurationMs: number | null;
}

export interface AnatomyLayersState {
  muscles: boolean;
  skeleton: boolean;
  arteries: boolean;
  veins: boolean;
  organs: boolean;
  labels: boolean;
  outerTissue: boolean;
}

export interface AnnotationItem {
  id: string;
  title: string;
  subtitle: string;
  lines: string[];
  position: [number, number, number];
  category: 'clinical' | 'anatomy' | 'education';
  disclaimer?: string;
  learnMoreTermId?: string;
}

export interface AssetStatusEntry {
  id: 'human_body' | 'brain' | 'lungs' | 'microscopic';
  label: string;
  expectedPath: string;
  status: 'loaded_glb' | 'procedural_fallback' | 'missing' | 'error';
  licenseNote: string;
  detail: string;
}

export type ControllerAction =
  | 'pause_resume'
  | 'zoom_in'
  | 'zoom_out'
  | 'prev_env'
  | 'next_env'
  | 'select'
  | 'back'
  | 'recenter'
  | 'exit_vr';

export interface ControllerMapping {
  buttonIndex: number | null;
  keyCode: string | null;
  axisIndex?: number;
  axisDir?: -1 | 1;
}

export type ControllerBindings = Record<ControllerAction, ControllerMapping>;

export interface VRCalibrationConfig {
  eyeSeparationMm: number; // Default ~63mm
  lensAlignmentOffset: number; // -0.05 to +0.05 normalized
  lensDistortion: number; // 0 to 0.28 barrel distortion factor
  viewerScale: number; // 0.85 to 1.15
  gazeDwellSeconds: number; // 1.0 to 4.0
  rockerSensitivity: number; // 0.4 to 2.0
  axisDeadZone: number; // 0.08 to 0.4
  profileName: 'Irusu Play VR (Adjustable)' | 'Standard Cardboard' | 'Wide FOV Headset';
}

export interface PerformanceTelemetry {
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  textures: number;
  renderResolution: string;
  activeQuality: 'low' | 'medium' | 'high';
  sensorStatus: 'active' | 'permission_needed' | 'unavailable' | 'denied' | 'paused';
  controllerStatus: 'connected' | 'keyboard_only' | 'disconnected';
}

export interface EvaluationResult {
  evaluated: boolean;
  label: string;
  method?: string;
  auroc?: number | null;
  recall?: number | null;
  precision?: number | null;
  f1?: number | null;
  randomBaseline?: number | null;
  sampleSize?: number;
  disclaimer: string;
  computedAt?: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  source?: string;
  toolUsed?: string;
  mode: 'mcp_local' | 'mcp_backend' | 'fallback';
  timestamp: string;
}
