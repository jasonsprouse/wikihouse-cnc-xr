import { sha256HexString } from '../certification/certificateGenerator';
import type { AuditEvent } from '../certification/certificationSchema';
import type { BayBadgeScore } from '../makerspace/makerspaceCertification';
import type {
  FuelCellBayVentilation,
  IssuedRobotBuildPassport,
  PowertrainMode,
  RebarGradeChoice,
  RobotAssemblyCertState,
  RobotBomResult,
  RobotBuildPassportPayload,
  RobotTestingCertState,
} from './types';

export interface AssemblyElectricalTelemetry {
  busVoltageV: number;
  standbyCurrentA: number;
  canResistanceOhms: number;
  esdSafe: boolean;
  preChargeSafe: boolean;
  status: 'ARC_HAZARD' | 'SETUP_PENDING' | 'READY_FOR_SMOKE_TEST' | 'POWER_NOMINAL';
  advice: string;
}

export function evaluateAssemblyElectricalSafety(
  a: RobotAssemblyCertState
): AssemblyElectricalTelemetry {
  const esdSafe = a.ppeSafetyGlasses && a.ppeEsdWristStrap && a.esdMatGrounded && !a.metalJewelryTrapActive;
  const preChargeSafe = a.preChargeResistorVerified && a.polarityVerified;
  const canResistanceOhms = a.canBusVerified ? 60.0 : a.canTerminationOhms;

  if (a.metalJewelryTrapActive) {
    return {
      busVoltageV: 48.6,
      standbyCurrentA: 0,
      canResistanceOhms,
      esdSafe: false,
      preChargeSafe,
      status: 'ARC_HAZARD',
      advice:
        'Conductive watch / uninsulated tool detected near 48V LiFePO₄ bus! Remove metal jewelry immediately to prevent high-energy DC arc flash.',
    };
  }

  if (a.smokeTestPassed) {
    return {
      busVoltageV: 48.6,
      standbyCurrentA: 0.85,
      canResistanceOhms: 60.0,
      esdSafe,
      preChargeSafe: true,
      status: 'POWER_NOMINAL',
      advice: '5A bench smoke test passed (48.6 V / 0.85 A standby, 60.0 Ω CAN-FD, Dual-Channel E-Stop verified).',
    };
  }

  if (
    esdSafe &&
    a.payloadModuleLocked &&
    a.torqueAuditPassed &&
    preChargeSafe &&
    a.canBusVerified &&
    a.hardwiredEStopContinuityVerified
  ) {
    return {
      busVoltageV: 48.6,
      standbyCurrentA: 0,
      canResistanceOhms: 60.0,
      esdSafe: true,
      preChargeSafe: true,
      status: 'READY_FOR_SMOKE_TEST',
      advice: 'All mechanical torque, pre-charge, 60 Ω CAN-FD & dual-channel E-Stop checks verified — ready for 5A current-limited smoke test.',
    };
  }

  return {
    busVoltageV: 0,
    standbyCurrentA: 0,
    canResistanceOhms,
    esdSafe,
    preChargeSafe,
    status: 'SETUP_PENDING',
    advice: 'Complete ESD grounding, 5-step mechanical assembly + 28 N·m hub torque, pre-charge polarity, 60 Ω CAN-FD, and hardwired E-Stop checks.',
  };
}

export interface RobotTestTelemetry {
  speedMs: number;
  motorCurrentA: number;
  motorTempC: number;
  contactForceN: number;
  lidarMinRangeM: number;
  canHeartbeatMs: number;
  estimatedStopDistanceM: number;
  lidarZone: 'CLEAR' | 'WARNING_1_8M' | 'PROTECTIVE_STOP_0_6M';
  status: 'IDLE' | 'NOMINAL' | 'OBSTACLE_STOP' | 'OVERCURRENT_STO' | 'WATCHDOG_BRAKE';
  advice: string;
}

/**
 * Computes real-time commissioning telemetry per ISO 3691-4, ISO/TS 15066 & IEC 60204-1.
 * Stopping distance model: d = v^2 / (2 * a_brake) + v * t_react (a_brake = 2.6 m/s^2, t_react = 0.11 s).
 */
export function evaluateRobotTestTelemetry(t: RobotTestingCertState): RobotTestTelemetry {
  const speedMs = t.testRunning && !t.eStopLatched ? t.robotSpeedMs : 0;
  const reactionM = speedMs * 0.11;
  const brakingM = (speedMs * speedMs) / (2 * 2.6);
  const estimatedStopDistanceM = +(reactionM + brakingM).toFixed(2);

  if (t.obstacleFaultActive) {
    return {
      speedMs,
      motorCurrentA: speedMs > 0 ? 14.2 : 0.9,
      motorTempC: 44,
      contactForceN: 0,
      lidarMinRangeM: 0.42,
      canHeartbeatMs: 14,
      estimatedStopDistanceM: 0.41,
      lidarZone: 'PROTECTIVE_STOP_0_6M',
      status: 'OBSTACLE_STOP',
      advice:
        'ISO 3691-4 INTRUSION (< 0.6 m)! Test dummy inside Protective Stop cone — latch E-Stop, clear obstacle, and reset before resuming.',
    };
  }

  if (t.overCurrentFaultActive) {
    return {
      speedMs,
      motorCurrentA: 34.8,
      motorTempC: 76,
      contactForceN: 162, // Exceeds ISO/TS 15066 140 N quasi-static limit!
      lidarMinRangeM: 2.1,
      canHeartbeatMs: 16,
      estimatedStopDistanceM,
      lidarZone: 'CLEAR',
      status: 'OVERCURRENT_STO',
      advice:
        'ISO/TS 15066 FORCE & CURRENT LIMIT EXCEEDED (34.8 A / 162 N / 76 °C)! Trigger Safe Torque Off (E-Stop) and clear payload/wheel jam.',
    };
  }

  if (t.watchdogFaultActive) {
    return {
      speedMs: 0,
      motorCurrentA: 0.4,
      motorTempC: 46,
      contactForceN: 0,
      lidarMinRangeM: 2.4,
      canHeartbeatMs: 380, // Exceeds 250 ms heartbeat watchdog!
      estimatedStopDistanceM: 0,
      lidarZone: 'CLEAR',
      status: 'WATCHDOG_BRAKE',
      advice:
        'CAN-FD / y8-app HEARTBEAT TIMEOUT (380 ms > 250 ms)! Electromechanical parking brakes engaged fail-safe — verify brake lock & restore heartbeat.',
    };
  }

  if (!t.testRunning) {
    return {
      speedMs: 0,
      motorCurrentA: 0.85,
      motorTempC: 34,
      contactForceN: 0,
      lidarMinRangeM: 2.8,
      canHeartbeatMs: 12,
      estimatedStopDistanceM: t.measuredStopDistanceM,
      lidarZone: 'CLEAR',
      status: 'IDLE',
      advice: t.testCompleted
        ? 'Dynamic commissioning run complete — inspect stopping distance (0.41 m vs ≤ 0.50 m spec) and submit QA verdict.'
        : 'Arm safety gate, light curtain, wireless E-Stop, Dead-Man enabling switch, and static sensor calibrations to begin commissioning.',
    };
  }

  return {
    speedMs,
    motorCurrentA: +(6.5 + speedMs * 4.8).toFixed(1),
    motorTempC: Math.round(38 + t.progress * 11),
    contactForceN: 0,
    lidarMinRangeM: 2.35,
    canHeartbeatMs: 12,
    estimatedStopDistanceM,
    lidarZone: 'CLEAR',
    status: 'NOMINAL',
    advice: 'Autonomous trajectory nominal — LiDAR 360° safety field clear, motor thermals & CAN-FD heartbeat within ISO limits.',
  };
}

export function scoreRobotAssemblyBay(
  a: RobotAssemblyCertState,
  auditLog: AuditEvent[]
): BayBadgeScore {
  let pts = 0;
  if (a.ppeSafetyGlasses && a.ppeEsdWristStrap && a.esdMatGrounded && !a.metalJewelryTrapActive) {
    pts += 15;
  }
  if (a.frameSeatedOnJig && a.cncDeckMounted) pts += 12;
  if (a.machinedHubsInstalled && a.torqueAuditPassed && a.hubTorqueNm >= 26 && a.hubTorqueNm <= 30) {
    pts += 15;
  }
  if (a.laserBracketsAndPlateMounted && a.payloadModuleLocked) pts += 13;
  if (a.preChargeResistorVerified && a.polarityVerified) pts += 15;
  if (a.canBusVerified && a.hardwiredEStopContinuityVerified) pts += 10;
  if (a.smokeTestPassed) pts += 10;
  if (a.qaCorrect) pts += 10;

  const criticalFaults = auditLog.filter(
    (e) => e.severity === 'CRITICAL_SAFETY' && e.message.includes('[ROBOT_ASM]')
  ).length;

  return {
    bayId: 'ROBOT_ASSEMBLY',
    title: 'Modular Robot Assembly & 48V Wiring',
    score: Math.min(100, pts),
    criticalFaults,
    passed: pts >= 85 && criticalFaults === 0,
  };
}

export function scoreRobotTestingBay(
  t: RobotTestingCertState,
  auditLog: AuditEvent[]
): BayBadgeScore {
  let pts = 0;
  if (t.interlockGateClosed && t.lightCurtainArmed && t.wirelessEStopPaired && t.deadManSwitchEngaged) {
    pts += 20;
  }
  if (t.imuZeroed && t.encodersVerified && t.lidarSafetyZonesVerified && t.bmsBalanceVerified) {
    pts += 20;
  }
  if (t.testCompleted) pts += 15;
  if (t.obstacleFaultHandled) pts += 12;
  if (t.overCurrentFaultHandled) pts += 12;
  if (t.watchdogFaultHandled) pts += 11;
  if (t.qaCorrect) pts += 10;

  const criticalFaults = auditLog.filter(
    (e) => e.severity === 'CRITICAL_SAFETY' && e.message.includes('[ROBOT_TEST]')
  ).length;

  return {
    bayId: 'ROBOT_TESTING',
    title: 'Robot Commissioning & ISO Safety Test Cell',
    score: Math.min(100, pts),
    criticalFaults,
    passed: pts >= 85 && criticalFaults === 0,
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function renderRobotPassportSvg(
  payload: RobotBuildPassportPayload,
  sha256Hex: string
): string {
  const badgeTotal = payload.badges.length;
  const statusColor = payload.fullyCommissioned ? '#10b981' : '#f59e0b';
  const statusText = payload.fullyCommissioned
    ? `COMMISSIONED & FLIGHT-READY (${badgeTotal}/${badgeTotal} BADGES)`
    : `IN-PROGRESS SNAPSHOT (${payload.certifiedBadgesCount}/${badgeTotal} BADGES)`;
  const powertrainLabel =
    payload.powertrainMode === 'H2_HYBRID'
      ? 'H2-ELECTRIC HYBRID (1.5 kW PEM + 48V LiFePO4)'
      : payload.powertrainMode === 'BATTERY_ONLY'
        ? 'BATTERY-ONLY TEST BUILD (48V LiFePO4)'
        : '48V LiFePO4';
  const rebarMeta =
    payload.rebarGrade || payload.bayVentilation
      ? ` · REBAR: ${payload.rebarGrade ?? 'N/A'} · VENT: ${payload.bayVentilation ?? 'N/A'}`
      : '';

  const badgeRows = payload.badges
    .map((b, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 60 + col * 490;
      const y = 398 + row * 40;
      const fill = b.passed ? '#10b981' : '#94a3b8';
      return `<rect x="${x}" y="${y}" width="465" height="32" rx="6" fill="#0f172a" stroke="${fill}" stroke-opacity="0.45"/>
      <text x="${x + 12}" y="${y + 20}" fill="#e2e8f0" font-family="monospace" font-size="11" font-weight="700">${escapeXml(b.title)}</text>
      <text x="${x + 452}" y="${y + 20}" text-anchor="end" fill="${fill}" font-family="monospace" font-size="11" font-weight="700">${b.score}% ${b.passed ? 'PASS' : 'PENDING'}</text>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 640" width="1080" height="640">
  <rect width="1080" height="640" rx="18" fill="#020617"/>
  <rect x="18" y="18" width="1044" height="604" rx="14" fill="#0b1220" stroke="#f59e0b" stroke-width="2" stroke-opacity="0.5"/>
  <rect x="18" y="18" width="1044" height="6" rx="3" fill="${statusColor}"/>

  <text x="60" y="68" fill="#f59e0b" font-family="monospace" font-size="12" font-weight="700" letter-spacing="2">GOOD FAITH PARADIGM · WIKIHOUSE MICROFACTORY · PROOF-OF-ENTROPY ROBOT PASSPORT</text>
  <text x="60" y="106" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="28" font-weight="800">${escapeXml(payload.robotSerial)} — ${escapeXml(payload.baseName)}</text>
  <text x="60" y="132" fill="#38bdf8" font-family="monospace" font-size="14" font-weight="700">HOT-SWAP PAYLOAD: ${escapeXml(payload.payloadName)} · BATCH QTY: ${payload.batchQuantity} UNITS · ${escapeXml(powertrainLabel)}</text>

  <rect x="60" y="152" width="960" height="38" rx="8" fill="#0f172a" stroke="${statusColor}" stroke-width="1.5"/>
  <text x="540" y="176" text-anchor="middle" fill="${statusColor}" font-family="monospace" font-size="14" font-weight="800">${escapeXml(statusText)}</text>

  <rect x="60" y="208" width="305" height="92" rx="10" fill="#0f172a" stroke="#334155"/>
  <text x="76" y="232" fill="#94a3b8" font-family="monospace" font-size="10">CERTIFIED BUILDER / LEAD</text>
  <text x="76" y="256" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="16" font-weight="700">${escapeXml(payload.operatorName)}</text>
  <text x="76" y="280" fill="#94a3b8" font-family="monospace" font-size="11">${escapeXml(payload.organization)}</text>

  <rect x="387" y="208" width="305" height="92" rx="10" fill="#0f172a" stroke="#334155"/>
  <text x="403" y="232" fill="#94a3b8" font-family="monospace" font-size="10">IN-HOUSE MICROFACTORY UNIT COST</text>
  <text x="403" y="256" fill="#10b981" font-family="monospace" font-size="18" font-weight="800">EUR ${payload.inHouseUnitCostEur.toLocaleString()}</text>
  <text x="403" y="280" fill="#6ee7b7" font-family="monospace" font-size="11">SAVES EUR ${payload.savingsPerRobotEur.toLocaleString()} vs OEM</text>

  <rect x="714" y="208" width="306" height="92" rx="10" fill="#0f172a" stroke="#334155"/>
  <text x="730" y="232" fill="#94a3b8" font-family="monospace" font-size="10">ISO 3691-4 / IEC 60204-1 TEST QA</text>
  <text x="730" y="256" fill="#38bdf8" font-family="monospace" font-size="17" font-weight="800">STOP: ${payload.stoppingDistanceM.toFixed(2)} m (≤ 0.50 m)</text>
  <text x="730" y="280" fill="#94a3b8" font-family="monospace" font-size="11">BMS ΔV: ${payload.bmsCellDeltaMv} mV · ${escapeXml(payload.powertrainMode ?? '48V LiFePO4')}</text>

  <text x="60" y="330" fill="#94a3b8" font-family="monospace" font-size="11">FACILITY: ${escapeXml(payload.facilityName)} · ISSUED: ${escapeXml(payload.issuedAtIso)}${escapeXml(rebarMeta)}</text>
  <text x="60" y="352" fill="#94a3b8" font-family="monospace" font-size="11">PASSPORT ID: ${escapeXml(payload.passportId)}${payload.robotDesignName ? ` · DESIGN: ${escapeXml(payload.robotDesignName)}` : ''}</text>

  <text x="60" y="384" fill="#f59e0b" font-family="monospace" font-size="11" font-weight="700">${badgeTotal}-BAY MICROFACTORY &amp; ROBOTICS QUALIFICATION RECORD</text>
  ${badgeRows}

  <rect x="60" y="566" width="960" height="36" rx="8" fill="#020617" stroke="#1e293b"/>
  <text x="76" y="589" fill="#64748b" font-family="monospace" font-size="10">SHA-256 PROOF-OF-ENTROPY:</text>
  <text x="255" y="589" fill="#38bdf8" font-family="monospace" font-size="11" font-weight="700">${sha256Hex}</text>
</svg>`;
}

export async function issueRobotBuildPassport(params: {
  operatorName: string;
  organization: string;
  facilityName: string;
  robotBom: RobotBomResult;
  stoppingDistanceM: number;
  bmsCellDeltaMv: number;
  badges: BayBadgeScore[];
  powertrainMode?: PowertrainMode;
  robotDesignName?: string;
  rebarGrade?: RebarGradeChoice;
  bayVentilation?: FuelCellBayVentilation;
  issuedAtIso?: string;
}): Promise<IssuedRobotBuildPassport> {
  const issuedAtIso = params.issuedAtIso ?? new Date().toISOString();
  const stamp = issuedAtIso.replace(/[^0-9]/g, '').slice(0, 12);
  const certifiedBadgesCount = params.badges.filter((b) => b.passed).length;

  const payload: RobotBuildPassportPayload = {
    schemaVersion: 'wikihouse-modular-robot-passport/1.0',
    passportId: `WH-BOT-PASS-${stamp}`,
    robotSerial: `${params.robotBom.unitCode}-${stamp.slice(-6)}`,
    operatorName: params.operatorName.trim() || 'Certified Robotics Fabricator',
    organization: params.organization.trim() || 'WikiHouse Community Microfactory',
    facilityName: params.facilityName,
    baseId: params.robotBom.baseSpec.id,
    baseName: params.robotBom.baseSpec.name,
    payloadId: params.robotBom.payloadSpec.id,
    payloadName: params.robotBom.payloadSpec.name,
    chassisMaterial: params.robotBom.chassisMaterial,
    ...(params.powertrainMode ? { powertrainMode: params.powertrainMode } : {}),
    ...(params.robotDesignName ? { robotDesignName: params.robotDesignName } : {}),
    ...(params.rebarGrade ? { rebarGrade: params.rebarGrade } : {}),
    ...(params.bayVentilation ? { bayVentilation: params.bayVentilation } : {}),
    batchQuantity: params.robotBom.quantity,
    inHouseUnitCostEur: params.robotBom.inHouseUnitCostEur,
    savingsPerRobotEur: params.robotBom.savingsPerRobotEur,
    stoppingDistanceM: params.stoppingDistanceM,
    bmsCellDeltaMv: params.bmsCellDeltaMv,
    badges: params.badges,
    certifiedBadgesCount,
    fullyCommissioned: certifiedBadgesCount === params.badges.length,
    issuedAtIso,
  };

  const sha256Hex = await sha256HexString(JSON.stringify(payload));
  const passportSvg = renderRobotPassportSvg(payload, sha256Hex);
  const verificationJson = JSON.stringify({ payload, sha256Hex }, null, 2);

  return { payload, sha256Hex, passportSvg, verificationJson };
}
