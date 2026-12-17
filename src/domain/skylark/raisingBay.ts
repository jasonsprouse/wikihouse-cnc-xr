import type { AuditEvent } from '../certification/certificationSchema';
import {
  CERTIFICATION_STATIONS,
  type CertificationStationSpec,
} from '../exporters/shopPacketExporter';
import type { HouseRaisingCertState, TrackBadgeScore } from '../../state/useAppStore';

export const HOUSE_RAISING_MAX_DIAGONAL_DIFF_MM = 3.0;

export interface HouseRaisingStepSpec {
  id:
    | 'solePlateAnchorBoltsTorqued'
    | 'floorCassettesSquared'
    | 'wallCassettesRaised'
    | 'bowtieKeysLocked'
    | 'roofCassettesSeated'
    | 'plumbVerified';
  stepNumber: number;
  title: string;
  spec: string;
  partId: string;
}

export const HOUSE_RAISING_STEPS: ReadonlyArray<HouseRaisingStepSpec> = [
  {
    id: 'solePlateAnchorBoltsTorqued',
    stepNumber: 1,
    title: 'Sole-Plate Hold-Down Bolting',
    spec: 'M12 perimeter anchor bolts torqued to 45 N·m into foundation slab',
    partId: 'HOUSE_CASSETTE_FASTENERS',
  },
  {
    id: 'floorCassettesSquared',
    stepNumber: 2,
    title: '200/250 mm Floor Cassette Squaring',
    spec: 'Place insulated Skylark 200/250 floor deck cassettes and check 3-4-5 datum',
    partId: 'HOUSE_FLOOR_CASSETTE',
  },
  {
    id: 'wallCassettesRaised',
    stepNumber: 3,
    title: 'Portal Wall Cassette Raising',
    spec: 'Raise numbered portal wall cassettes onto squared floor perimeter',
    partId: 'HOUSE_WALL_CASSETTE',
  },
  {
    id: 'bowtieKeysLocked',
    stepNumber: 4,
    title: 'CNC Bowtie Key Locking',
    spec: 'Seat all 18 mm structural birch bowtie connectors flush into cassette slots',
    partId: 'WOOD_SHEET_SPRUCE_18',
  },
  {
    id: 'roofCassettesSeated',
    stepNumber: 5,
    title: 'Roof Cassettes & Ridge Alignment',
    spec: 'Lower roof cassettes onto wall top plates and lock ridge ties',
    partId: 'HOUSE_ROOF_CASSETTE',
  },
  {
    id: 'plumbVerified',
    stepNumber: 6,
    title: 'Diagonal Laser Plumb Verification',
    spec: `Verify opposing portal diagonals differ by <= ${HOUSE_RAISING_MAX_DIAGONAL_DIFF_MM.toFixed(1)} mm`,
    partId: 'HOUSE_AIRTIGHT_ENVELOPE',
  },
];

export const HOUSE_RAISING_STATION_SPEC: CertificationStationSpec = {
  bayNumber: 9,
  bayId: 'HOUSE_RAISING',
  title: 'Bay 9 · WikiHouse Skylark Cassette Raising & Plumb',
  scope:
    'Sole-plate M12 hold-down bolting, 200/250 mm floor cassette squaring, portal wall raising, CNC bowtie locking, roof cassettes & diagonal plumb verification',
  passingGate: `>= 85% score, 0 critical faults, diagonalMeasuredDiffMm <= ${HOUSE_RAISING_MAX_DIAGONAL_DIFF_MM.toFixed(1)} mm`,
  safetyTraps: [
    'OUT_OF_PLUMB_TRAP: Signing off plumb verification or PASS QA when diagonal difference exceeds 3.0 mm',
    'UNANCHORED_SOLE_PLATE: Raising wall portals before M12 sole-plate hold-down bolts are torqued to 45 N·m',
  ],
  passFailCriteria: [
    'Torque M12 sole-plate hold-down anchor bolts to 45 N·m (+15 pts)',
    'Square 200/250 mm Skylark floor cassettes on foundation datum (+15 pts)',
    'Raise numbered wall portals (+15 pts) & lock CNC bowtie keys flush (+15 pts)',
    'Seat roof cassettes (+15 pts) & verify diagonal plumb diff <= 3.0 mm (+15 pts)',
    'Submit accurate diagonal laser QA verdict (+10 pts)',
  ],
};

export const ALL_STATIONS_WITH_RAISING: ReadonlyArray<CertificationStationSpec> = [
  ...CERTIFICATION_STATIONS,
  HOUSE_RAISING_STATION_SPEC,
];

export interface HouseRaisingPlumbResult {
  measuredDiffMm: number;
  maxAllowedMm: number;
  inSpec: boolean;
  expectedVerdict: 'PASS' | 'FAIL';
  statusLabel: 'PLUMB_IN_SPEC' | 'OUT_OF_PLUMB';
}

export function evaluateHouseRaisingPlumb(diffMm: number): HouseRaisingPlumbResult {
  const safeDiff = Number.isFinite(diffMm) ? +Math.max(0, diffMm).toFixed(1) : 99.9;
  const inSpec = safeDiff <= HOUSE_RAISING_MAX_DIAGONAL_DIFF_MM + 1e-6;
  return {
    measuredDiffMm: safeDiff,
    maxAllowedMm: HOUSE_RAISING_MAX_DIAGONAL_DIFF_MM,
    inSpec,
    expectedVerdict: inSpec ? 'PASS' : 'FAIL',
    statusLabel: inSpec ? 'PLUMB_IN_SPEC' : 'OUT_OF_PLUMB',
  };
}

export function scoreHouseRaisingBay(
  h: HouseRaisingCertState,
  auditLog: AuditEvent[]
): TrackBadgeScore {
  let pts = 0;
  if (h.solePlateAnchorBoltsTorqued) pts += 15;
  if (h.floorCassettesSquared) pts += 15;
  if (h.wallCassettesRaised) pts += 15;
  if (h.bowtieKeysLocked) pts += 15;
  if (h.roofCassettesSeated) pts += 15;
  if (h.plumbVerified && h.diagonalMeasuredDiffMm <= HOUSE_RAISING_MAX_DIAGONAL_DIFF_MM) pts += 15;
  if (h.qaCorrect) pts += 10;

  const criticalFaults = auditLog.filter(
    (e) => e.severity === 'CRITICAL_SAFETY' && e.message.includes('[HOUSE_RAISING]')
  ).length;
  const score = Math.min(100, pts);
  return {
    bayId: 'HOUSE_RAISING',
    title: 'WikiHouse Skylark Cassette Raising & Plumb',
    score,
    criticalFaults,
    passed:
      score >= 85 &&
      criticalFaults === 0 &&
      h.diagonalMeasuredDiffMm <= HOUSE_RAISING_MAX_DIAGONAL_DIFF_MM,
  };
}
