import { sha256HexString } from '../certification/certificateGenerator';
import type { AuditEvent } from '../certification/certificationSchema';
import type { FabricationBayId, MakerspaceInfrastructureBom } from './types';

export type LaserMaterialCandidate = 'MILD_STEEL_4MM' | 'CAST_ACRYLIC_6MM' | 'PVC_VINYL_TRAP';

export interface WeldPhysicsTelemetry {
  heatInputKjMm: number;
  status: 'POROSITY_RISK' | 'COLD_LAP' | 'OPTIMAL' | 'BURN_THROUGH';
  advice: string;
}

/**
 * Evaluates MIG (GMAW) welding parameters for 4 mm S275 WikiHouse steel brackets.
 * Optimal envelope: 19.0–22.0 V, 6.5–8.5 m/min wire feed, 14–18 L/min Argon/CO2 82/18.
 */
export function evaluateWeldPhysics(params: {
  voltageV: number;
  wireFeedMMin: number;
  gasFlowLMin: number;
  gasLeakActive: boolean;
}): WeldPhysicsTelemetry {
  const effectiveFlow = params.gasLeakActive ? 3 : params.gasFlowLMin;
  const approxAmps = params.wireFeedMMin * 24;
  const heatInputKjMm = +((params.voltageV * approxAmps * 0.06) / 280).toFixed(2);

  if (effectiveFlow < 12) {
    return {
      heatInputKjMm,
      status: 'POROSITY_RISK',
      advice:
        'Shielding gas starvation (< 12 L/min)! Atmospheric nitrogen causes brittle porous welds — halt arc and restore gas flow to 14–18 L/min.',
    };
  }
  if (params.voltageV > 23.0 || heatInputKjMm > 1.25) {
    return {
      heatInputKjMm,
      status: 'BURN_THROUGH',
      advice:
        'Excessive arc voltage / heat input for 4 mm steel — dial voltage down to 19.0–21.5 V to prevent burn-through.',
    };
  }
  if (params.voltageV < 18.0 || params.wireFeedMMin < 5.5) {
    return {
      heatInputKjMm,
      status: 'COLD_LAP',
      advice: 'Arc energy too low — incomplete root fusion / cold lap risk. Raise voltage to 19–21.5 V.',
    };
  }
  return {
    heatInputKjMm,
    status: 'OPTIMAL',
    advice: 'Crisp short-circuit/globular transfer — sound 6 mm fillet penetration on 4 mm S275 steel.',
  };
}

export interface MachiningPhysicsTelemetry {
  surfaceSpeedMMin: number; // Vc
  status: 'RUBBING' | 'OPTIMAL' | 'TOOL_OVERLOAD';
  advice: string;
}

/**
 * Evaluates metal lathe / mill cutting surface speed Vc = (pi * D * RPM) / 1000
 * for Ø40 mm 4140 steel WikiHouse anchor bushings (carbide optimal: 80–135 m/min).
 */
export function evaluateMachiningPhysics(params: {
  spindleRpm: number;
  diameterMm: number;
  coolantOn: boolean;
  overloadFaultActive: boolean;
}): MachiningPhysicsTelemetry {
  const baseVc = (Math.PI * params.diameterMm * params.spindleRpm) / 1000;
  const inRecoveryWindow =
    params.overloadFaultActive &&
    params.coolantOn &&
    params.spindleRpm >= 550 &&
    params.spindleRpm <= 650;
  const effectiveVc = +(
    baseVc + (params.overloadFaultActive && !inRecoveryWindow ? 65 : 0)
  ).toFixed(1);

  if (!params.coolantOn || effectiveVc > 140) {
    return {
      surfaceSpeedMMin: effectiveVc,
      status: 'TOOL_OVERLOAD',
      advice: !params.coolantOn
        ? 'Flood coolant OFF on 4140 alloy steel — thermal shock & carbide insert failure imminent!'
        : 'Excessive surface speed (> 140 m/min) — dial RPM down to 550–650 RPM (or 700–1000 RPM nominal) for Ø40 mm 4140 steel.',
    };
  }
  if (effectiveVc < 55) {
    return {
      surfaceSpeedMMin: effectiveVc,
      status: 'RUBBING',
      advice: 'Surface speed too low — built-up edge degrades Ø20.00 H7 surface finish.',
    };
  }
  return {
    surfaceSpeedMMin: effectiveVc,
    status: 'OPTIMAL',
    advice: 'Optimal carbide cutting speed & flood cooling — holding ±0.02 mm H7 bushing tolerance.',
  };
}

export interface BayBadgeScore {
  bayId: FabricationBayId;
  title: string;
  score: number; // 0..100
  criticalFaults: number;
  passed: boolean;
}

export interface ZoningCertState {
  checkedHotWorkWall: boolean;
  checkedDustSparkIsolation: boolean;
  checkedPowerHeadroom: boolean;
  checkedFireAndEyewash: boolean;
  checkedMainLoto: boolean;
}

export interface WeldingCertState {
  ppeHelmet: boolean;
  ppeLeatherJacket: boolean;
  ppeWeldingGloves: boolean;
  curtainClosed: boolean;
  woodDustClearChecked: boolean;
  groundClampAttached: boolean;
  gasCylinderOpen: boolean;
  gasFlowLMin: number;
  voltageV: number;
  wireFeedMMin: number;
  arcRunning: boolean;
  progress: number;
  gasLeakFaultActive: boolean;
  burnThroughFaultActive: boolean;
  gasFaultTriggered: boolean;
  burnFaultTriggered: boolean;
  gasFaultHandled: boolean;
  burnFaultHandled: boolean;
  weldCompleted: boolean;
  filletGaugeMm: number; // Nominal 6.0 +/- 0.5 mm (planted 4.6 mm undersized)
  qaSubmittedVerdict: 'PASS' | 'FAIL' | null;
  qaCorrect: boolean;
}

export interface LaserCertState {
  ppeLaserGoggles: boolean;
  materialSelected: LaserMaterialCandidate;
  rejectedPvcHazard: boolean;
  fumeExtractorOn: boolean;
  assistGasOn: boolean;
  focusCalibrated: boolean;
  lidClosed: boolean;
  eStopLatched: boolean;
  laserRunning: boolean;
  progress: number;
  flareFaultActive: boolean;
  flareFaultTriggered: boolean;
  flareFaultHandled: boolean;
  cutCompleted: boolean;
  kerfMeasuredMm: number; // Nominal 0.18 +/- 0.05 mm (planted 0.19 mm PASS)
  qaSubmittedVerdict: 'PASS' | 'FAIL' | null;
  qaCorrect: boolean;
}

export interface MachiningCertState {
  ppeSafetyGlasses: boolean;
  ppeLooseGlovesTrap: boolean;
  chuckKeyRemoved: boolean;
  workholdingClamped: boolean;
  coolantOn: boolean;
  edgeFinderZeroed: boolean;
  guardDoorClosed: boolean;
  spindleRpm: number;
  spindleRunning: boolean;
  progress: number;
  overloadFaultActive: boolean;
  overloadFaultTriggered: boolean;
  overloadFaultHandled: boolean;
  cutCompleted: boolean;
  micrometerMm: number; // Nominal 20.00 +/- 0.05 mm (planted 20.09 mm FAIL)
  qaSubmittedVerdict: 'PASS' | 'FAIL' | null;
  qaCorrect: boolean;
}

export function scoreZoningBay(
  z: ZoningCertState,
  facilityBom: MakerspaceInfrastructureBom,
  auditLog: AuditEvent[]
): BayBadgeScore {
  let pts = 0;
  if (z.checkedHotWorkWall && facilityBom.hotWorkCompliant) pts += 25;
  if (z.checkedDustSparkIsolation && !facilityBom.safetyIssues.some((i) => i.code === 'COMBUSTIBLE_DUST_EXPLOSION')) pts += 25;
  if (z.checkedPowerHeadroom && facilityBom.powerHeadroomKva >= 0) pts += 20;
  if (z.checkedFireAndEyewash && !facilityBom.safetyIssues.some((i) => i.code === 'NO_FIRE_SUPPRESSION')) pts += 15;
  if (z.checkedMainLoto) pts += 15;

  const criticalFaults = auditLog.filter(
    (e) => e.severity === 'CRITICAL_SAFETY' && e.message.includes('[ZONING]')
  ).length;
  return {
    bayId: 'ZONING_SAFETY',
    title: 'Makerspace Hot-Work & Spatial Zoning',
    score: Math.min(100, pts),
    criticalFaults,
    passed: pts >= 85 && criticalFaults === 0 && facilityBom.facilityReadyForCertification,
  };
}

export function scoreWeldingBay(w: WeldingCertState, auditLog: AuditEvent[]): BayBadgeScore {
  let pts = 0;
  if (w.ppeHelmet && w.ppeLeatherJacket && w.ppeWeldingGloves) pts += 20;
  if (w.curtainClosed && w.woodDustClearChecked) pts += 15;
  if (w.groundClampAttached && w.gasCylinderOpen && w.gasFlowLMin >= 14 && w.gasFlowLMin <= 18) pts += 15;
  if (w.weldCompleted) pts += 15;
  if (w.gasFaultHandled) pts += 12;
  if (w.burnFaultHandled) pts += 12;
  if (w.qaCorrect) pts += 11;

  const criticalFaults = auditLog.filter(
    (e) => e.severity === 'CRITICAL_SAFETY' && e.message.includes('[WELD]')
  ).length;
  return {
    bayId: 'WELDING',
    title: 'MIG/TIG Structural Welding',
    score: Math.min(100, pts),
    criticalFaults,
    passed: pts >= 85 && criticalFaults === 0,
  };
}

export function scoreLaserBay(l: LaserCertState, auditLog: AuditEvent[]): BayBadgeScore {
  let pts = 0;
  if (l.ppeLaserGoggles && l.lidClosed) pts += 20;
  if (l.rejectedPvcHazard && l.materialSelected !== 'PVC_VINYL_TRAP') pts += 20;
  if (l.fumeExtractorOn && l.assistGasOn && l.focusCalibrated) pts += 20;
  if (l.cutCompleted) pts += 15;
  if (l.flareFaultHandled) pts += 15;
  if (l.qaCorrect) pts += 10;

  const criticalFaults = auditLog.filter(
    (e) => e.severity === 'CRITICAL_SAFETY' && e.message.includes('[LASER]')
  ).length;
  return {
    bayId: 'LASER',
    title: 'Fiber & CO₂ Laser Cutting',
    score: Math.min(100, pts),
    criticalFaults,
    passed: pts >= 85 && criticalFaults === 0,
  };
}

export function scoreMachiningBay(m: MachiningCertState, auditLog: AuditEvent[]): BayBadgeScore {
  let pts = 0;
  if (m.ppeSafetyGlasses && !m.ppeLooseGlovesTrap && m.guardDoorClosed) pts += 20;
  if (m.chuckKeyRemoved && m.workholdingClamped) pts += 20;
  if (m.coolantOn && m.edgeFinderZeroed) pts += 15;
  if (m.cutCompleted) pts += 15;
  if (m.overloadFaultHandled) pts += 15;
  if (m.qaCorrect) pts += 15;

  const criticalFaults = auditLog.filter(
    (e) => e.severity === 'CRITICAL_SAFETY' && e.message.includes('[MACH]')
  ).length;
  return {
    bayId: 'MACHINING',
    title: 'CNC Mill & Lathe Metal Machining',
    score: Math.min(100, pts),
    criticalFaults,
    passed: pts >= 85 && criticalFaults === 0,
  };
}

export interface MasterCredentialPayload {
  schemaVersion: 'wikihouse-makerspace-master/1.0';
  credentialId: string;
  operatorName: string;
  organization: string;
  facilityName: string;
  issuedAtIso: string;
  badges: BayBadgeScore[];
  certifiedBadgesCount: number;
  masterCertified: boolean;
}

export interface IssuedMasterCredential {
  payload: MasterCredentialPayload;
  sha256Hex: string;
  verificationJson: string;
}

export async function issueMasterMakerspaceCredential(params: {
  operatorName: string;
  organization: string;
  facilityName: string;
  badges: BayBadgeScore[];
  issuedAtIso?: string;
}): Promise<IssuedMasterCredential> {
  const issuedAtIso = params.issuedAtIso ?? new Date().toISOString();
  const stamp = issuedAtIso.replace(/[^0-9]/g, '').slice(0, 12);
  const certifiedBadgesCount = params.badges.filter((b) => b.passed).length;

  const payload: MasterCredentialPayload = {
    schemaVersion: 'wikihouse-makerspace-master/1.0',
    credentialId: `WH-MS-${stamp}`,
    operatorName: params.operatorName.trim() || 'Certified Fabricator',
    organization: params.organization.trim() || 'WikiHouse Community Makerspace',
    facilityName: params.facilityName,
    issuedAtIso,
    badges: params.badges,
    certifiedBadgesCount,
    masterCertified: certifiedBadgesCount === params.badges.length,
  };

  const sha256Hex = await sha256HexString(JSON.stringify(payload));
  const verificationJson = JSON.stringify({ payload, sha256Hex }, null, 2);

  return { payload, sha256Hex, verificationJson };
}
