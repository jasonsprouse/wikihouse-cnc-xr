import type { WikiHouseDxfLayer } from '../skylark/types';

export type CertificationMode = 'TRAINING' | 'EXAM';
export type CertificationModuleId = 'M1_SETUP' | 'M2_CAM_AUDIT' | 'M3_LIVE_CUT' | 'M4_EXAM';

export type RouterBitId =
  | 'NONE'
  | 'BIT_3MM_SPIRAL'
  | 'BIT_9_5MM_COMPRESSION'
  | 'BIT_12_5MM_COMPRESSION'
  | 'BIT_60DEG_VBIT';

export interface RouterBitSpec {
  id: RouterBitId;
  name: string;
  diameterMm: number;
  flutes: number;
  validForSkylarkCutThrough: boolean;
  notes: string;
}

export const ROUTER_BITS: RouterBitSpec[] = [
  {
    id: 'BIT_3MM_SPIRAL',
    name: '3.0 mm Single-Flute End Mill',
    diameterMm: 3,
    flutes: 1,
    validForSkylarkCutThrough: false,
    notes: 'Too fragile for 18 mm structural plywood single-pass Skylark cutting — high snap hazard.',
  },
  {
    id: 'BIT_9_5MM_COMPRESSION',
    name: '9.5 mm 2-Flute Carbide Compression',
    diameterMm: 9.5,
    flutes: 2,
    validForSkylarkCutThrough: true,
    notes: 'Approved WikiHouse bit: clean top & bottom veneers, fits standard 12.5 mm dog-bones.',
  },
  {
    id: 'BIT_12_5MM_COMPRESSION',
    name: '12.5 mm 2-Flute Carbide Compression',
    diameterMm: 12.5,
    flutes: 2,
    validForSkylarkCutThrough: true,
    notes: 'High-speed WikiHouse microfactory bit: maximum rigidity at 10,000+ mm/min feed.',
  },
  {
    id: 'BIT_60DEG_VBIT',
    name: '60° Engraving V-Bit',
    diameterMm: 6,
    flutes: 2,
    validForSkylarkCutThrough: false,
    notes: 'Approved for 1 mm label scribing only — cannot perform 18.3 mm structural cut-through.',
  },
];

export interface CamDefectItem {
  id: string;
  layer: WikiHouseDxfLayer;
  title: string;
  faultySetting: string;
  correctFixLabel: string;
  explanation: string;
}

export const SEEDED_CAM_DEFECTS: CamDefectItem[] = [
  {
    id: 'defect-inside-swap',
    layer: '3_ANYTOOL_CUTTHROUGH_INSIDE',
    title: 'Cut-Side Reversed on Internal Slots',
    faultySetting: 'Profile: OUTSIDE line (oversizes mortise slots by +24 mm!)',
    correctFixLabel: 'Switch to INSIDE profile @ 18.3 mm depth',
    explanation:
      'Layer 3 carries internal slots & Ø130 mm duct cutouts. Cutting outside destroys the 0.25 mm structural friction fit.',
  },
  {
    id: 'defect-missing-dogbone',
    layer: '3_ANYTOOL_CUTTHROUGH_INSIDE',
    title: 'Missing Dog-Bone Corner Reliefs',
    faultySetting: 'Corner Relief: NONE (6.25 mm corner radius blocks square 18 mm tenons)',
    correctFixLabel: 'Enable 12.5 mm Bit Dog-Bone Fillets',
    explanation:
      'A round router bit cannot cut sharp 90° internal corners; WikiHouse joints require dog-bone/T-bone corner reliefs.',
  },
  {
    id: 'defect-donotcut-active',
    layer: 'DONOTCUT',
    title: 'DONOTCUT Metadata Layer Enabled for Machining',
    faultySetting: 'Toolpath: ACTIVE (router will carve title text outside spoilboard envelope)',
    correctFixLabel: 'Suppress DONOTCUT & Sheet Boundary Layers',
    explanation:
      'DONOTCUT (White) and 0_SHEET boundary (Red) are reference-only layers and must always be suppressed before post-processing.',
  },
  {
    id: 'defect-cut-order',
    layer: '4_ANYTOOL_CUTTHROUGH_OUTSIDE',
    title: 'Outside Profile Scheduled Before Half-Mill & Inside Cuts',
    faultySetting: 'Toolpath Order: #1 (parts lose vacuum suction before internal features cut!)',
    correctFixLabel: 'Sequence Outside Cut-Through LAST (After Layers 1, 2, 5, 3)',
    explanation:
      'Always machine 1 mm labels, screw marks, 9 mm pockets, and inside cutouts BEFORE releasing part perimeters on Layer 4.',
  },
];

export interface AuditEvent {
  id: string;
  timestampIso: string;
  module: CertificationModuleId;
  severity: 'INFO' | 'PASS' | 'WARNING' | 'CRITICAL_SAFETY';
  message: string;
}

export interface ModuleScoreBreakdown {
  m1Setup: number;     // max 25
  m2CamAudit: number;  // max 25
  m3LiveCut: number;   // max 30
  m4ExamGate: number;  // max 20
  total: number;       // max 100
  passed: boolean;
  criticalSafetyCount: number;
}

export const PASSING_SCORE_THRESHOLD = 85;
export const NOMINAL_BOWTIE_SLOT_MM = 18.25;
export const WIKIHOUSE_CALIPER_TOLERANCE_MM = 0.25;
