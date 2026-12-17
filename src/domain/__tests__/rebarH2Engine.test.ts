import { describe, expect, it } from 'vitest';
import type { AuditEvent } from '../certification/certificationSchema';
import {
  INITIAL_REBAR_H2_CERT_STATE,
  REBAR_H2_USD_BOM,
  evaluateRebarH2SafetyLoop,
  getRebarH2BomSummary,
  scoreRebarH2ArmBay,
} from '../robotics/rebarH2Engine';
import type { RebarH2ArmCertState } from '../robotics/types';

function makeRebarH2State(
  overrides: Partial<RebarH2ArmCertState> = {}
): RebarH2ArmCertState {
  return {
    ...INITIAL_REBAR_H2_CERT_STATE,
    ...overrides,
  };
}

function makeAllChecksPassedState(
  overrides: Partial<RebarH2ArmCertState> = {}
): RebarH2ArmCertState {
  return makeRebarH2State({
    powertrainMode: 'H2_HYBRID',
    rebarGradeSelected: 'ASTM_A706_WELDABLE',
    fuelCellBayVentilation: 'OPEN_TOP_VENTILATED',
    rebarTrussWelded: true,
    slewingRingAnd4DofArmMounted: true,
    iso9409PlateAndDriveVerified: true,
    ros2ComputeAndCanVerified: true,
    h2LeakSensorHighestPointMounted: true,
    h2RegulatorAndNcSolenoidVerified: true,
    h2LeakFaultInjected: false,
    h2LeakCutoffVerified: true,
    stackOverTempFaultInjected: false,
    stackOverTempCutoffVerified: true,
    dualChannelEStopTested: true,
    qaSubmittedVerdict: 'PASS',
    qaCorrect: true,
    ...overrides,
  });
}

describe('Rebar Space-Frame, 4-DOF Arm & H2 Hybrid Engine', () => {
  it('computes accurate USD BOMs for BATTERY_ONLY (~$3,200) and H2_HYBRID (~$8,700-$8,900)', () => {
    expect(REBAR_H2_USD_BOM.length).toBeGreaterThanOrEqual(12);

    const batteryBom = getRebarH2BomSummary('BATTERY_ONLY');
    expect(batteryBom.mode).toBe('BATTERY_ONLY');
    expect(batteryBom.totalUsd).toBeGreaterThanOrEqual(3100);
    expect(batteryBom.totalUsd).toBeLessThanOrEqual(3300);
    expect(batteryBom.batteryOnlyUsd).toBe(batteryBom.totalUsd);
    expect(batteryBom.items.some((i) => i.subsystem === 'H2_PEM_DROPIN')).toBe(false);
    expect(batteryBom.items.some((i) => i.sku === 'PWR-48V25AH-LFP')).toBe(true);

    const hybridBom = getRebarH2BomSummary('H2_HYBRID');
    expect(hybridBom.mode).toBe('H2_HYBRID');
    expect(hybridBom.totalUsd).toBeGreaterThanOrEqual(8700);
    expect(hybridBom.totalUsd).toBeLessThanOrEqual(8900);
    expect(hybridBom.h2HybridUsd).toBe(hybridBom.totalUsd);
    expect(hybridBom.h2DropInDeltaUsd).toBe(hybridBom.h2HybridUsd - batteryBom.batteryOnlyUsd);

    const h2Skus = hybridBom.items
      .filter((i) => i.subsystem === 'H2_PEM_DROPIN')
      .map((i) => i.sku);
    expect(h2Skus).toContain('H2-PEM-1500W');
    expect(h2Skus).toContain('H2-TANK-300BAR');
    expect(h2Skus).toContain('H2-REG-NCSOL');
    expect(h2Skus).toContain('H2-DCDC-48V');
  });

  it('rejects ASTM_A615_TRAP and blocks certification even when all checkboxes are toggled', () => {
    const a615State = makeAllChecksPassedState({
      rebarGradeSelected: 'ASTM_A615_TRAP',
    });

    const telemetry = evaluateRebarH2SafetyLoop(a615State);
    expect(telemetry.rebarWeldable).toBe(false);
    expect(telemetry.status).toBe('A615_BRITTLE_TRAP');
    expect(telemetry.ncSolenoidEnergized).toBe(false);
    expect(telemetry.contactor48V100AClosed).toBe(false);
    expect(telemetry.safetyLoopLatched).toBe(true);

    const badge = scoreRebarH2ArmBay(a615State, []);
    expect(badge.bayId).toBe('REBAR_H2_ARM');
    expect(badge.score).toBe(85);
    expect(badge.passed).toBe(false);
  });

  it('rejects SOLID_ROOF_TRAP and blocks certification even when all checkboxes are toggled', () => {
    const enclosedState = makeAllChecksPassedState({
      fuelCellBayVentilation: 'SOLID_ROOF_TRAP',
    });

    const telemetry = evaluateRebarH2SafetyLoop(enclosedState);
    expect(telemetry.rebarWeldable).toBe(true);
    expect(telemetry.bayVentilationSafe).toBe(false);
    expect(telemetry.status).toBe('ENCLOSED_H2_TRAP');
    expect(telemetry.ncSolenoidEnergized).toBe(false);
    expect(telemetry.contactor48V100AClosed).toBe(false);
    expect(telemetry.safetyLoopLatched).toBe(true);

    const badge = scoreRebarH2ArmBay(enclosedState, []);
    expect(badge.score).toBe(85);
    expect(badge.passed).toBe(false);
  });

  it('enforces STM32/ESP32 independent hardware safety loop cutoffs on H2 leak, stack over-temp, and E-stop', () => {
    const leakFault = makeAllChecksPassedState({
      h2LeakFaultInjected: true,
    });
    const leakTelemetry = evaluateRebarH2SafetyLoop(leakFault);
    expect(leakTelemetry.status).toBe('FAULT_CUTOFF_ACTIVE');
    expect(leakTelemetry.ncSolenoidEnergized).toBe(false);
    expect(leakTelemetry.contactor48V100AClosed).toBe(false);
    expect(leakTelemetry.safetyLoopLatched).toBe(true);
    expect(leakTelemetry.osBypassVerified).toBe(true);

    const overTempFault = makeAllChecksPassedState({
      stackOverTempFaultInjected: true,
    });
    const tempTelemetry = evaluateRebarH2SafetyLoop(overTempFault);
    expect(tempTelemetry.status).toBe('FAULT_CUTOFF_ACTIVE');
    expect(tempTelemetry.ncSolenoidEnergized).toBe(false);
    expect(tempTelemetry.contactor48V100AClosed).toBe(false);
    expect(tempTelemetry.safetyLoopLatched).toBe(true);
    expect(tempTelemetry.osBypassVerified).toBe(true);

    // Latched dual-channel E-stop (before reset) cuts both outputs and blocks certification
    const eStopLatched = makeAllChecksPassedState({
      eStopFaultInjected: true,
    });
    const eStopTelemetry = evaluateRebarH2SafetyLoop(eStopLatched);
    expect(eStopTelemetry.status).toBe('FAULT_CUTOFF_ACTIVE');
    expect(eStopTelemetry.ncSolenoidEnergized).toBe(false);
    expect(eStopTelemetry.contactor48V100AClosed).toBe(false);
    expect(eStopTelemetry.safetyLoopLatched).toBe(true);
    expect(scoreRebarH2ArmBay(eStopLatched, []).passed).toBe(false);

    // Without dualChannelEStopTested, osBypassVerified remains false and status cannot reach CERTIFIED
    const missingEStop = makeAllChecksPassedState({
      dualChannelEStopTested: false,
    });
    const missingEStopTelemetry = evaluateRebarH2SafetyLoop(missingEStop);
    expect(missingEStopTelemetry.osBypassVerified).toBe(false);
    expect(missingEStopTelemetry.status).toBe('READY');
  });

  it('achieves 100% pass for complete valid H2_HYBRID and BATTERY_ONLY configs and blocks on [REBAR_H2] critical faults', () => {
    const validHybrid = makeAllChecksPassedState({ powertrainMode: 'H2_HYBRID' });
    const hybridTelemetry = evaluateRebarH2SafetyLoop(validHybrid);
    expect(hybridTelemetry.status).toBe('CERTIFIED');
    expect(hybridTelemetry.rebarWeldable).toBe(true);
    expect(hybridTelemetry.bayVentilationSafe).toBe(true);
    expect(hybridTelemetry.ncSolenoidEnergized).toBe(true);
    expect(hybridTelemetry.contactor48V100AClosed).toBe(true);
    expect(hybridTelemetry.osBypassVerified).toBe(true);

    const hybridBadge = scoreRebarH2ArmBay(validHybrid, []);
    expect(hybridBadge.score).toBe(100);
    expect(hybridBadge.criticalFaults).toBe(0);
    expect(hybridBadge.passed).toBe(true);

    const validBattery = makeAllChecksPassedState({ powertrainMode: 'BATTERY_ONLY' });
    const batteryTelemetry = evaluateRebarH2SafetyLoop(validBattery);
    expect(batteryTelemetry.status).toBe('CERTIFIED');
    expect(batteryTelemetry.ncSolenoidEnergized).toBe(false);
    expect(batteryTelemetry.contactor48V100AClosed).toBe(true);
    expect(batteryTelemetry.osBypassVerified).toBe(true);
    expect(scoreRebarH2ArmBay(validBattery, []).passed).toBe(true);

    const faultLog: AuditEvent[] = [
      {
        id: 'ev-rebar-1',
        timestampIso: '2026-12-16T18:00:00Z',
        module: 'M1_SETUP',
        severity: 'CRITICAL_SAFETY',
        message: '[REBAR_H2] Attempted weld with ASTM A615 brittle rebar.',
      },
    ];
    const blockedBadge = scoreRebarH2ArmBay(validHybrid, faultLog);
    expect(blockedBadge.score).toBe(100);
    expect(blockedBadge.criticalFaults).toBe(1);
    expect(blockedBadge.passed).toBe(false);
  });
});
