import {
  NOMINAL_BOWTIE_SLOT_MM,
  PASSING_SCORE_THRESHOLD,
  ROUTER_BITS,
  WIKIHOUSE_CALIPER_TOLERANCE_MM,
  type AuditEvent,
  type ModuleScoreBreakdown,
  type RouterBitId,
} from './certificationSchema';

export interface ChipLoadTelemetry {
  chipLoadMm: number;
  status: 'BURN_RISK' | 'OPTIMAL' | 'CHATTER_RISK';
  spindleLoadPct: number;
  advice: string;
}

/**
 * Computes router chip load per tooth: feed / (RPM * flutes).
 * Optimal WikiHouse 18 mm spruce plywood compression window: 0.25 - 0.45 mm/tooth.
 */
export function computeChipLoadTelemetry(
  feedMmMin: number,
  rpm: number,
  flutes = 2,
  chatterFaultBoost = 0
): ChipLoadTelemetry {
  const safeRpm = Math.max(4000, rpm);
  const rawChipLoad = feedMmMin / (safeRpm * Math.max(1, flutes));
  const effectiveChipLoad = +(rawChipLoad + chatterFaultBoost).toFixed(3);

  let status: ChipLoadTelemetry['status'] = 'OPTIMAL';
  let advice = 'Clean chip evacuation — optimal surface finish and tool life.';

  if (effectiveChipLoad < 0.2) {
    status = 'BURN_RISK';
    advice = 'Feed too slow / RPM too high — rubbing causes edge scorching and premature bit dulling.';
  } else if (effectiveChipLoad > 0.48) {
    status = 'CHATTER_RISK';
    advice = 'Excessive chip load — lower feed override into 0.25–0.45 mm/tooth to eliminate chatter & deflection.';
  }

  const spindleLoadPct = Math.min(
    100,
    Math.max(12, Math.round((effectiveChipLoad / 0.55) * 78 + (chatterFaultBoost > 0 ? 18 : 0)))
  );

  return {
    chipLoadMm: effectiveChipLoad,
    status,
    spindleLoadPct,
    advice,
  };
}

export interface VacuumTelemetry {
  pressureBar: number; // negative gauge pressure, e.g. -0.84 bar
  safeHoldDown: boolean;
  statusLabel: string;
}

/**
 * Models 4-zone industrial vacuum table suction across a 2440x1220 mm flycut MDF spoilboard.
 * Safe hold-down requires pressure <= -0.75 bar (i.e. >= 75% vacuum).
 */
export function computeVacuumTelemetry(params: {
  pumpOn: boolean;
  zonesEnabled: [boolean, boolean, boolean, boolean];
  spoilboardFlycutVerified: boolean;
  leakFaultActive: boolean;
}): VacuumTelemetry {
  if (!params.pumpOn) {
    return { pressureBar: 0, safeHoldDown: false, statusLabel: 'PUMP OFF' };
  }

  const openZones = params.zonesEnabled.filter(Boolean).length;
  if (openZones === 0) {
    return { pressureBar: -0.1, safeHoldDown: false, statusLabel: 'NO ZONES OPEN' };
  }

  // All 4 zones cover a full 2440x1220 sheet; optimal with all 4 open & surfaced spoilboard
  let pressure = -0.52 - openZones * 0.085; // -0.86 bar with 4 zones open
  if (!params.spoilboardFlycutVerified) {
    pressure += 0.14; // un-surfaced / grooved spoilboard leaks air
  }
  if (params.leakFaultActive) {
    pressure += 0.48; // drops sharply to ~-0.38 bar, unsafe!
  }

  const clamped = +Math.min(0, Math.max(-0.95, pressure)).toFixed(2);
  const safeHoldDown = clamped <= -0.75;

  return {
    pressureBar: clamped,
    safeHoldDown,
    statusLabel: params.leakFaultActive
      ? 'VACUUM LOSS FAULT!'
      : safeHoldDown
        ? 'SAFE HOLD-DOWN'
        : 'LOW SUCTION',
  };
}

export interface CaliperResult {
  measuredMm: number;
  nominalMm: number;
  deviationMm: number;
  inTolerance: boolean;
  verdict: 'PASS' | 'FAIL_TOO_TIGHT' | 'FAIL_TOO_LOOSE';
}

export function evaluateCaliperMeasurement(
  measuredMm: number,
  nominalMm = NOMINAL_BOWTIE_SLOT_MM,
  toleranceMm = WIKIHOUSE_CALIPER_TOLERANCE_MM
): CaliperResult {
  const deviationMm = +(measuredMm - nominalMm).toFixed(3);
  const inTolerance = Math.abs(deviationMm) <= toleranceMm + 1e-6;
  const verdict = inTolerance
    ? 'PASS'
    : deviationMm < 0
      ? 'FAIL_TOO_TIGHT'
      : 'FAIL_TOO_LOOSE';

  return {
    measuredMm: +measuredMm.toFixed(2),
    nominalMm,
    deviationMm,
    inTolerance,
    verdict,
  };
}

export interface CertificationProgressInput {
  ppeGlasses: boolean;
  ppeEarmuffs: boolean;
  ppeDustMask: boolean;
  ppeLooseGlovesTrap: boolean;
  spoilboardVerified: boolean;
  vacuumSafe: boolean;
  installedBit: RouterBitId;
  colletTorqued: boolean;
  machineHomed: boolean;
  xyzZeroed: boolean;
  eStopTested: boolean;
  layersAuditedCount: number; // out of 7
  camDefectsFixedCount: number; // out of 4
  cutCompleted: boolean;
  vacuumFaultHandledSafely: boolean;
  chatterFaultHandledSafely: boolean;
  caliperQaSubmittedCorrectly: boolean;
  examModeCompleted: boolean;
  auditLog: AuditEvent[];
}

export function evaluateCertificationScore(
  input: CertificationProgressInput
): ModuleScoreBreakdown {
  // Module 1 (max 25 pts)
  let m1 = 0;
  if (input.ppeGlasses && input.ppeEarmuffs && input.ppeDustMask && !input.ppeLooseGlovesTrap) {
    m1 += 5;
  }
  if (input.spoilboardVerified && input.vacuumSafe) m1 += 5;
  const bitSpec = ROUTER_BITS.find((b) => b.id === input.installedBit);
  if (bitSpec?.validForSkylarkCutThrough && input.colletTorqued) m1 += 5;
  if (input.machineHomed && input.xyzZeroed) m1 += 5;
  if (input.eStopTested) m1 += 5;

  // Module 2 (max 25 pts)
  const layerPts = Math.round((Math.min(7, input.layersAuditedCount) / 7) * 9);
  const defectPts = Math.min(4, input.camDefectsFixedCount) * 4;
  const m2 = Math.min(25, layerPts + defectPts);

  // Module 3 (max 30 pts)
  let m3 = 0;
  if (input.cutCompleted) m3 += 8;
  if (input.vacuumFaultHandledSafely) m3 += 8;
  if (input.chatterFaultHandledSafely) m3 += 7;
  if (input.caliperQaSubmittedCorrectly) m3 += 7;

  // Module 4 (max 20 pts)
  const criticalSafetyCount = input.auditLog.filter(
    (e) => e.severity === 'CRITICAL_SAFETY'
  ).length;
  let m4 = 0;
  if (input.examModeCompleted) {
    m4 = criticalSafetyCount === 0 ? 20 : 10;
  } else if (m1 >= 20 && m2 >= 20 && m3 >= 22) {
    m4 = 12; // Training readiness credit before exam run
  }

  const total = Math.min(100, m1 + m2 + m3 + m4);
  const passed =
    input.examModeCompleted &&
    total >= PASSING_SCORE_THRESHOLD &&
    criticalSafetyCount === 0;

  return {
    m1Setup: m1,
    m2CamAudit: m2,
    m3LiveCut: m3,
    m4ExamGate: m4,
    total,
    passed,
    criticalSafetyCount,
  };
}
