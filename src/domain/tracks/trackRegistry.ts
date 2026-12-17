import type { CertificationMode } from '../certification/certificationSchema';
import type { CredentialTier } from '../certification/proctoredGating';
import type { FabricationBayId } from '../makerspace/types';
import type { PowertrainMode, RobotChassisMaterial, RobotDesignPreset } from '../robotics/types';

export type SectionId = 'MACHINES' | 'HOUSES' | 'ROBOTS';

export type MachineBadgeId =
  | 'MACHINE_ZONING'
  | 'MACHINE_WOOD_CNC'
  | 'MACHINE_WELDING'
  | 'MACHINE_LASER'
  | 'MACHINE_MACHINING';

export type CertificationBayId = FabricationBayId | 'HOUSE_RAISING';

export type CertificationTrackId =
  | 'TRACK_WIKIHOUSE_TIMBER_RAISING'
  | 'TRACK_MAKERSPACE_METAL_FAB'
  | 'TRACK_ROBOT_TECH_BATTERY'
  | 'TRACK_HYBRID_H2_REBAR_ARM';

export interface MachineBadgeSpec {
  id: MachineBadgeId;
  bayId: FabricationBayId;
  stationNumber: number;
  code: string;
  title: string;
  summary: string;
}

export interface TrackStationSpec {
  bayId: CertificationBayId;
  label: string;
  requiredForTrack: boolean;
  stepCount: number;
}

export interface ApplicationTrackSpec {
  id: CertificationTrackId | string;
  section: SectionId | 'FUTURE';
  code: string;
  title: string;
  summary: string;
  requiredMachineBadges: MachineBadgeId[];
  stations: TrackStationSpec[];
  requiredBays: CertificationBayId[];
  powertrainScope?: PowertrainMode | 'ANY';
  credentialTrackId: string;
  gfpVrTrackId: string;
  passingScorePct: number;
  requiresZeroCriticalFaults: boolean;
  supportsItemPassport: boolean;
  extensionMeta?: Record<string, string>;
}

export const MACHINE_BADGE_SPECS: ReadonlyArray<MachineBadgeSpec> = [
  {
    id: 'MACHINE_ZONING',
    bayId: 'ZONING_SAFETY',
    stationNumber: 1,
    code: 'MCH-01',
    title: 'NFPA 51B Hot-Work & Spatial Zoning',
    summary:
      '11 m wood-to-weld separation, isolated dust vs spark extraction, 400V 3-phase load headroom, fire/eyewash, and main LOTO.',
  },
  {
    id: 'MACHINE_WOOD_CNC',
    bayId: 'WOOD_CNC',
    stationNumber: 2,
    code: 'MCH-02',
    title: '3-Axis Wood CNC Router (Skylark 7-Layer)',
    summary:
      '2440×1220×18 mm vacuum hold-down, compression bits, 7-layer CAM audit (outside cut last), and 18.25 ± 0.25 mm caliper QA.',
  },
  {
    id: 'MACHINE_WELDING',
    bayId: 'WELDING',
    stationNumber: 3,
    code: 'MCH-03',
    title: 'MIG/TIG Structural Welding & AWS D1.4',
    summary:
      'FR PPE, curtain/dust isolation, Ar/CO2 flow control, burn-through recovery, and 6.0 ± 0.5 mm fillet weld QA.',
  },
  {
    id: 'MACHINE_LASER',
    bayId: 'LASER',
    stationNumber: 4,
    code: 'MCH-04',
    title: '3 kW Fiber & 150 W CO₂ Laser Cutting',
    summary:
      'OD6+ eyewear, PVC/chlorine hazard rejection, fume exhaust, flare-up E-stop, and 0.18 ± 0.05 mm kerf QA.',
  },
  {
    id: 'MACHINE_MACHINING',
    bayId: 'MACHINING',
    stationNumber: 5,
    code: 'MCH-05',
    title: 'CNC VMC Mill & Precision Engine Lathe',
    summary:
      'Chuck-key & loose-glove hazard prevention, flood coolant surface speed control, and 20.00 ± 0.05 mm H7 bore micrometer QA.',
  },
];

export const BAY_TO_MACHINE_BADGE: Partial<Record<CertificationBayId, MachineBadgeId>> = {
  ZONING_SAFETY: 'MACHINE_ZONING',
  WOOD_CNC: 'MACHINE_WOOD_CNC',
  WELDING: 'MACHINE_WELDING',
  LASER: 'MACHINE_LASER',
  MACHINING: 'MACHINE_MACHINING',
};

export const CORE_APPLICATION_TRACKS: ReadonlyArray<ApplicationTrackSpec> = [
  {
    id: 'TRACK_WIKIHOUSE_TIMBER_RAISING',
    section: 'HOUSES',
    code: 'TRK-WH-01',
    title: 'WikiHouse Timber CNC & Raising Operator',
    summary:
      'Foundational shop zoning and 3-axis Skylark wood CNC routing paired with structural cassette raising, bowtie locking, and diagonal plumb verification.',
    requiredMachineBadges: ['MACHINE_ZONING', 'MACHINE_WOOD_CNC'],
    stations: [
      { bayId: 'ZONING_SAFETY', label: 'Bay 1 · NFPA 51B Spatial Zoning', requiredForTrack: true, stepCount: 5 },
      { bayId: 'WOOD_CNC', label: 'Bay 2 · 3-Axis Wood CNC Router', requiredForTrack: true, stepCount: 6 },
      { bayId: 'HOUSE_RAISING', label: 'Bay 9 · WikiHouse Skylark Raising', requiredForTrack: true, stepCount: 6 },
    ],
    requiredBays: ['ZONING_SAFETY', 'WOOD_CNC', 'HOUSE_RAISING'],
    powertrainScope: 'ANY',
    credentialTrackId: 'VR-CERT-WH-TIMBER-07',
    gfpVrTrackId: 'VR-CERT-CIVIC-05',
    passingScorePct: 85,
    requiresZeroCriticalFaults: true,
    supportsItemPassport: true,
  },
  {
    id: 'TRACK_MAKERSPACE_METAL_FAB',
    section: 'MACHINES',
    code: 'TRK-MS-02',
    title: 'Makerspace Metal Fabrication Operator',
    summary:
      'Full metal-shop operator certification spanning NFPA 51B zoning, MIG/TIG structural welding, Fiber/CO₂ laser cutting, and CNC mill/lathe machining.',
    requiredMachineBadges: [
      'MACHINE_ZONING',
      'MACHINE_WELDING',
      'MACHINE_LASER',
      'MACHINE_MACHINING',
    ],
    stations: [
      { bayId: 'ZONING_SAFETY', label: 'Bay 1 · NFPA 51B Spatial Zoning', requiredForTrack: true, stepCount: 5 },
      { bayId: 'WELDING', label: 'Bay 3 · MIG/TIG Welding', requiredForTrack: true, stepCount: 6 },
      { bayId: 'LASER', label: 'Bay 4 · Fiber & CO₂ Laser', requiredForTrack: true, stepCount: 6 },
      { bayId: 'MACHINING', label: 'Bay 5 · CNC Mill & Lathe', requiredForTrack: true, stepCount: 6 },
    ],
    requiredBays: ['ZONING_SAFETY', 'WELDING', 'LASER', 'MACHINING'],
    powertrainScope: 'ANY',
    credentialTrackId: 'VR-CERT-MS-METAL-08',
    gfpVrTrackId: 'VR-CERT-MECH-06',
    passingScorePct: 85,
    requiresZeroCriticalFaults: true,
    supportsItemPassport: false,
  },
  {
    id: 'TRACK_ROBOT_TECH_BATTERY',
    section: 'ROBOTS',
    code: 'TRK-RB-03',
    title: 'Modular Robot Technician — Battery-Only',
    summary:
      'Battery-powered modular robotics certification covering shop zoning, chassis-matched fabrication bays, ESD 48V assembly, and ISO 3691-4/15066 test cell.',
    requiredMachineBadges: [
      'MACHINE_ZONING',
      'MACHINE_WOOD_CNC',
      'MACHINE_WELDING',
      'MACHINE_LASER',
      'MACHINE_MACHINING',
    ],
    stations: [
      { bayId: 'ZONING_SAFETY', label: 'Bay 1 · NFPA 51B Spatial Zoning', requiredForTrack: true, stepCount: 5 },
      { bayId: 'WOOD_CNC', label: 'Bay 2 · Birch Chassis CNC', requiredForTrack: false, stepCount: 6 },
      { bayId: 'WELDING', label: 'Bay 3 · Sub-Frame Welding', requiredForTrack: false, stepCount: 6 },
      { bayId: 'LASER', label: 'Bay 4 · Bracket & LiDAR Laser', requiredForTrack: true, stepCount: 6 },
      { bayId: 'MACHINING', label: 'Bay 5 · 4140 Axle & H7 Hub', requiredForTrack: true, stepCount: 6 },
      { bayId: 'ROBOT_ASSEMBLY', label: 'Bay 6 · ESD & 48V Assembly', requiredForTrack: true, stepCount: 6 },
      { bayId: 'ROBOT_TESTING', label: 'Bay 7 · ISO Safety Test Cell', requiredForTrack: true, stepCount: 6 },
    ],
    requiredBays: [
      'ZONING_SAFETY',
      'WOOD_CNC',
      'WELDING',
      'LASER',
      'MACHINING',
      'ROBOT_ASSEMBLY',
      'ROBOT_TESTING',
    ],
    powertrainScope: 'BATTERY_ONLY',
    credentialTrackId: 'VR-CERT-RBT-BATT-09',
    gfpVrTrackId: 'VR-CERT-MECH-06',
    passingScorePct: 85,
    requiresZeroCriticalFaults: true,
    supportsItemPassport: true,
  },
  {
    id: 'TRACK_HYBRID_H2_REBAR_ARM',
    section: 'ROBOTS',
    code: 'TRK-H2-04',
    title: 'Hybrid H₂-Electric & 4-DOF Rebar Specialist',
    summary:
      'Complete 8-bay mastery culminating in #4 ASTM A706 weldable rebar truss fabrication, 150 mm slewing-ring 4-DOF arm, and open-top 1.5 kW PEM H₂ safety loop.',
    requiredMachineBadges: [
      'MACHINE_ZONING',
      'MACHINE_WOOD_CNC',
      'MACHINE_WELDING',
      'MACHINE_LASER',
      'MACHINE_MACHINING',
    ],
    stations: [
      { bayId: 'ZONING_SAFETY', label: 'Bay 1 · NFPA 51B Spatial Zoning', requiredForTrack: true, stepCount: 5 },
      { bayId: 'WOOD_CNC', label: 'Bay 2 · CNC Jig & Decks', requiredForTrack: true, stepCount: 6 },
      { bayId: 'WELDING', label: 'Bay 3 · Structural MIG/TIG', requiredForTrack: true, stepCount: 6 },
      { bayId: 'LASER', label: 'Bay 4 · 1/4" Arm Gussets', requiredForTrack: true, stepCount: 6 },
      { bayId: 'MACHINING', label: 'Bay 5 · Slew Pins & Axles', requiredForTrack: true, stepCount: 6 },
      { bayId: 'ROBOT_ASSEMBLY', label: 'Bay 6 · ESD & 48V Assembly', requiredForTrack: true, stepCount: 6 },
      { bayId: 'ROBOT_TESTING', label: 'Bay 7 · ISO Safety Test Cell', requiredForTrack: true, stepCount: 6 },
      { bayId: 'REBAR_H2_ARM', label: 'Bay 8 · Rebar 4-DOF & H₂ PEM', requiredForTrack: true, stepCount: 6 },
    ],
    requiredBays: [
      'ZONING_SAFETY',
      'WOOD_CNC',
      'WELDING',
      'LASER',
      'MACHINING',
      'ROBOT_ASSEMBLY',
      'ROBOT_TESTING',
      'REBAR_H2_ARM',
    ],
    powertrainScope: 'H2_HYBRID',
    credentialTrackId: 'VR-CERT-RBT-H2-10',
    gfpVrTrackId: 'VR-CERT-MECH-06',
    passingScorePct: 85,
    requiresZeroCriticalFaults: true,
    supportsItemPassport: true,
  },
];

const trackRegistryStore: ApplicationTrackSpec[] = CORE_APPLICATION_TRACKS.map((t) => ({
  ...t,
  requiredMachineBadges: [...t.requiredMachineBadges],
  stations: t.stations.map((s) => ({ ...s })),
  requiredBays: [...t.requiredBays],
  ...(t.extensionMeta ? { extensionMeta: { ...t.extensionMeta } } : {}),
}));

/**
 * Registers a new application track (or updates an existing non-core track by ID)
 * so future Good Faith Paradigm verticals (Micro-Mobility, Health Huts, Agri-Rigs,
 * Energy/Carbon hardware) plug seamlessly into the same machine badge & VC engine.
 */
export function registerApplicationTrack(spec: ApplicationTrackSpec): void {
  if (!spec.id || !spec.title) {
    throw new Error('ApplicationTrackSpec requires non-empty id and title.');
  }
  const normalized: ApplicationTrackSpec = {
    ...spec,
    passingScorePct: spec.passingScorePct > 0 ? spec.passingScorePct : 85,
    requiresZeroCriticalFaults: spec.requiresZeroCriticalFaults ?? true,
    requiredMachineBadges: [...spec.requiredMachineBadges],
    stations: spec.stations.map((s) => ({ ...s })),
    requiredBays: [...spec.requiredBays],
    ...(spec.extensionMeta ? { extensionMeta: { ...spec.extensionMeta } } : {}),
  };

  const existingIdx = trackRegistryStore.findIndex((t) => t.id === spec.id);
  if (existingIdx >= 0) {
    trackRegistryStore[existingIdx] = normalized;
  } else {
    trackRegistryStore.push(normalized);
  }
}

export function getApplicationTracks(section?: SectionId | 'FUTURE'): ApplicationTrackSpec[] {
  if (!section) return [...trackRegistryStore];
  return trackRegistryStore.filter((t) => t.section === section);
}

export function getApplicationTrackById(trackId: string): ApplicationTrackSpec | undefined {
  return trackRegistryStore.find((t) => t.id === trackId);
}

export function getTrackRequiredBays(
  trackId: string,
  robotDesign?: RobotDesignPreset | RobotChassisMaterial
): CertificationBayId[] {
  const track = getApplicationTrackById(trackId);
  if (!track) return [];

  if (track.id === 'TRACK_ROBOT_TECH_BATTERY' && robotDesign) {
    const mat: RobotChassisMaterial =
      typeof robotDesign === 'string' ? robotDesign : robotDesign.chassisMaterial;
    const chassisBays: CertificationBayId[] =
      mat === 'BIRCH_PLY_DIY'
        ? ['WOOD_CNC', 'LASER', 'MACHINING']
        : mat === 'ASTM_A706_REBAR_TRUSS'
          ? ['WELDING', 'LASER', 'MACHINING']
          : ['WOOD_CNC', 'WELDING', 'LASER', 'MACHINING'];
    return ['ZONING_SAFETY', ...chassisBays, 'ROBOT_ASSEMBLY', 'ROBOT_TESTING'];
  }

  return [...track.requiredBays];
}

export interface BayScoreInput {
  bayId: CertificationBayId;
  score: number;
  criticalFaults: number;
  passed: boolean;
}

export interface TrackEligibilityResult {
  trackId: string;
  trackTitle: string;
  eligible: boolean;
  credentialTier: CredentialTier;
  certMode: CertificationMode;
  requiredBays: CertificationBayId[];
  completedBays: CertificationBayId[];
  missingMachineBadges: MachineBadgeId[];
  failingBays: CertificationBayId[];
  criticalFaultCount: number;
  lowestRequiredScorePct: number;
  reasons: string[];
}

export function evaluateTrackEligibility(params: {
  trackId: string;
  bayScores: BayScoreInput[];
  certMode: CertificationMode;
  machineBadgesEarned?: MachineBadgeId[];
  robotDesign?: RobotDesignPreset | RobotChassisMaterial;
  timedDrillPassed?: boolean;
}): TrackEligibilityResult {
  const track = getApplicationTrackById(params.trackId);
  if (!track) {
    return {
      trackId: params.trackId,
      trackTitle: 'Unknown Track',
      eligible: false,
      credentialTier: 'EXAM_INCOMPLETE_BLOCKED',
      certMode: params.certMode,
      requiredBays: [],
      completedBays: [],
      missingMachineBadges: [],
      failingBays: [],
      criticalFaultCount: 0,
      lowestRequiredScorePct: 0,
      reasons: [`Unknown track ID: ${params.trackId}`],
    };
  }

  const requiredBays = getTrackRequiredBays(track.id, params.robotDesign);
  const scoreMap = new Map<CertificationBayId, BayScoreInput>();
  for (const b of params.bayScores) {
    scoreMap.set(b.bayId, b);
  }

  const completedBays: CertificationBayId[] = [];
  const failingBays: CertificationBayId[] = [];
  let criticalFaultCount = 0;
  let lowestScore = requiredBays.length > 0 ? 100 : 0;

  for (const bayId of requiredBays) {
    const entry = scoreMap.get(bayId);
    const score = entry?.score ?? 0;
    const faults = entry?.criticalFaults ?? 0;
    const passed = Boolean(entry?.passed) && score >= track.passingScorePct && faults === 0;
    criticalFaultCount += faults;
    if (score < lowestScore) lowestScore = score;
    if (passed) {
      completedBays.push(bayId);
    } else {
      failingBays.push(bayId);
    }
  }

  const derivedEarnedBadges: MachineBadgeId[] =
    params.machineBadgesEarned ??
    requiredBays
      .filter((bayId) => completedBays.includes(bayId))
      .map((bayId) => BAY_TO_MACHINE_BADGE[bayId])
      .filter((id): id is MachineBadgeId => Boolean(id));

  const requiredMachineBadgesForEval = requiredBays
    .map((bayId) => BAY_TO_MACHINE_BADGE[bayId])
    .filter((id): id is MachineBadgeId => Boolean(id));

  const missingMachineBadges = requiredMachineBadgesForEval.filter(
    (badgeId) => !derivedEarnedBadges.includes(badgeId)
  );

  const reasons: string[] = [];
  if (params.certMode !== 'EXAM') {
    reasons.push('Training Mode is active (PRACTICE ONLY) — switch to Proctored Exam Mode to certify.');
  }
  if (failingBays.length > 0) {
    reasons.push(
      `${failingBays.length} required bay(s) below ${track.passingScorePct}% or incomplete: ${failingBays.join(', ')}.`
    );
  }
  if (track.requiresZeroCriticalFaults && criticalFaultCount > 0) {
    reasons.push(`${criticalFaultCount} critical safety fault(s) recorded (gate requires 0).`);
  }
  if (missingMachineBadges.length > 0) {
    reasons.push(`Missing foundational machine badge(s): ${missingMachineBadges.join(', ')}.`);
  }
  if (params.timedDrillPassed === false) {
    reasons.push('Timed fault-response E-stop drill not yet passed.');
  }

  const eligible =
    params.certMode === 'EXAM' &&
    failingBays.length === 0 &&
    (!track.requiresZeroCriticalFaults || criticalFaultCount === 0) &&
    missingMachineBadges.length === 0 &&
    params.timedDrillPassed !== false;

  const credentialTier: CredentialTier =
    params.certMode === 'TRAINING'
      ? 'PRACTICE_ONLY'
      : eligible
        ? 'PROCTORED_CERTIFIED'
        : 'EXAM_INCOMPLETE_BLOCKED';

  return {
    trackId: track.id,
    trackTitle: track.title,
    eligible,
    credentialTier,
    certMode: params.certMode,
    requiredBays,
    completedBays,
    missingMachineBadges,
    failingBays,
    criticalFaultCount,
    lowestRequiredScorePct: lowestScore,
    reasons,
  };
}
