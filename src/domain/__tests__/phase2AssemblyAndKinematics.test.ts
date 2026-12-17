import { describe, expect, it } from 'vitest';
import {
  BAY_PROBE_TARGETS,
  sampleInspectionProbe,
} from '../certification/inspectionTools';
import {
  evaluateTimedDrillOutcome,
  formatDrillCountdown,
} from '../certification/timedDrills';
import { CERTIFICATION_STATIONS } from '../exporters/shopPacketExporter';
import {
  ARM_KINEMATIC_PRESETS,
  BOOM_ACTUATOR_MAX_FORCE_N,
  evaluateArmKinematics,
  FOREARM_ACTUATOR_MAX_FORCE_N,
} from '../robotics/armKinematics';
import {
  ASSEMBLY_MANUAL_STEPS,
  getAssemblyStepSpec,
  WIRING_HARNESS_NODES,
  WIRING_HARNESS_TRACE,
} from '../robotics/assemblyManual';
import {
  ALL_STATIONS_WITH_RAISING,
  evaluateHouseRaisingPlumb,
  HOUSE_RAISING_STATION_SPEC,
  HOUSE_RAISING_STEPS,
} from '../skylark/raisingBay';
import { useAppStore } from '../../state/useAppStore';

describe('Phase 2: 4-DOF Arm Kinematics, Assembly Manual, Raising Bay, Probes & Timed Drills', () => {
  it('evaluates 4-DOF forward kinematics, actuator forces, and tip-over stability envelope', () => {
    const folded = evaluateArmKinematics({
      ...ARM_KINEMATIC_PRESETS[0].pose,
      powertrainMode: 'H2_HYBRID',
    });
    expect(folded.stabilityStatus).toBe('STABLE');
    expect(folded.stabilityMarginPct).toBeGreaterThanOrEqual(70);
    expect(folded.actuatorOverloaded).toBe(false);

    const nominal = evaluateArmKinematics({
      ...ARM_KINEMATIC_PRESETS[1].pose,
      powertrainMode: 'H2_HYBRID',
    });
    expect(nominal.stabilityStatus).toBe('STABLE');
    expect(nominal.boomActuatorForceN).toBeLessThanOrEqual(BOOM_ACTUATOR_MAX_FORCE_N);
    expect(nominal.forearmActuatorForceN).toBeLessThanOrEqual(FOREARM_ACTUATOR_MAX_FORCE_N);
    expect(nominal.horizontalReachM).toBeGreaterThan(0.6);

    const tipTestH2 = evaluateArmKinematics({
      ...ARM_KINEMATIC_PRESETS[2].pose,
      powertrainMode: 'H2_HYBRID',
    });
    expect(tipTestH2.horizontalReachM).toBeCloseTo(0.85, 1);
    expect(tipTestH2.stabilityStatus).toBe('TIP_OVER_RISK');
    expect(tipTestH2.actuatorOverloaded).toBe(true);
    expect(tipTestH2.boomActuatorForceN).toBeGreaterThan(BOOM_ACTUATOR_MAX_FORCE_N);
    expect(tipTestH2.forearmActuatorForceN).toBeGreaterThan(FOREARM_ACTUATOR_MAX_FORCE_N);

    const tipTestBatt = evaluateArmKinematics({
      ...ARM_KINEMATIC_PRESETS[2].pose,
      powertrainMode: 'BATTERY_ONLY',
    });
    expect(tipTestBatt.stabilityMarginPct).toBeLessThanOrEqual(tipTestH2.stabilityMarginPct);
    expect(tipTestBatt.stabilityStatus).toBe('TIP_OVER_RISK');

    // Verify slew rotation changes end-effector Z offset
    const slewed = evaluateArmKinematics({
      slewDeg: 90,
      shoulderDeg: 25,
      elbowDeg: -25,
      wristDeg: 0,
      payloadKg: 10,
      powertrainMode: 'H2_HYBRID',
    });
    expect(Math.abs(slewed.endEffectorPosM[2])).toBeGreaterThan(0.5);
  });

  it('defines 6 LEGO/IKEA sub-assembly manual steps with torque, Loctite, and wiring trace', () => {
    expect(ASSEMBLY_MANUAL_STEPS).toHaveLength(6);
    expect(ASSEMBLY_MANUAL_STEPS.map((s) => s.torqueSpecNm)).toEqual([0, 18, 28, 22, 8, 35]);
    expect(getAssemblyStepSpec(3).threadlockerNote).toContain('Loctite 243');
    expect(getAssemblyStepSpec(5).wiringTrace).toBe(WIRING_HARNESS_TRACE);
    expect(WIRING_HARNESS_NODES).toHaveLength(5);

    const store = useAppStore.getState();
    store.setAssemblyManualStep(3);
    expect(useAppStore.getState().assemblyManualStep).toBe(3);
    expect(useAppStore.getState().robotExplodedFactor).toBeCloseTo(0.5, 2);
    store.setAssemblyManualStep(0);
    expect(useAppStore.getState().robotExplodedFactor).toBe(0);
  });

  it('supports WikiHouse Skylark Raising Bay 9 without breaking 8-bay CERTIFICATION_STATIONS', () => {
    expect(CERTIFICATION_STATIONS).toHaveLength(8);
    expect(ALL_STATIONS_WITH_RAISING).toHaveLength(9);
    expect(HOUSE_RAISING_STATION_SPEC.bayId).toBe('HOUSE_RAISING');
    expect(HOUSE_RAISING_STEPS).toHaveLength(6);

    expect(evaluateHouseRaisingPlumb(2.4).inSpec).toBe(true);
    expect(evaluateHouseRaisingPlumb(3.0).inSpec).toBe(true);
    expect(evaluateHouseRaisingPlumb(3.1).inSpec).toBe(false);
    expect(evaluateHouseRaisingPlumb(5.2).expectedVerdict).toBe('FAIL');

    const store = useAppStore.getState();
    store.resetHouseRaisingBay();
    store.setHouseRaisingDiagonal(5.4);
    store.toggleHouseRaisingStep('plumbVerified');
    const badPlumbAudit = useAppStore
      .getState()
      .auditLog.some(
        (e) => e.severity === 'CRITICAL_SAFETY' && e.message.includes('[HOUSE_RAISING]')
      );
    expect(badPlumbAudit).toBe(true);

    store.resetHouseRaisingBay();
    store.setHouseRaisingDiagonal(2.2);
    store.toggleHouseRaisingStep('solePlateAnchorBoltsTorqued');
    store.toggleHouseRaisingStep('floorCassettesSquared');
    store.toggleHouseRaisingStep('wallCassettesRaised');
    store.toggleHouseRaisingStep('bowtieKeysLocked');
    store.toggleHouseRaisingStep('roofCassettesSeated');
    store.toggleHouseRaisingStep('plumbVerified');
    store.submitHouseRaisingQa('PASS');

    const badge = useAppStore.getState().getHouseRaisingBadge();
    expect(badge.bayId).toBe('HOUSE_RAISING');
    expect(badge.score).toBe(100);
    expect(badge.criticalFaults).toBe(0);
    expect(badge.passed).toBe(true);
  });

  it('samples live virtual inspection probes across all 9 bays', () => {
    const bayIds = Object.keys(BAY_PROBE_TARGETS) as Array<keyof typeof BAY_PROBE_TARGETS>;
    expect(bayIds).toHaveLength(9);

    const s = useAppStore.getState();
    const weldProbe = sampleInspectionProbe('WELDING', 'VIRTUAL_CALIPER', s);
    expect(weldProbe.measuredValue).toBeCloseTo(4.6, 1);
    expect(weldProbe.inSpec).toBe(false);

    const laserProbe = sampleInspectionProbe('LASER', 'VIRTUAL_CALIPER', s);
    expect(laserProbe.measuredValue).toBeCloseTo(0.19, 2);
    expect(laserProbe.inSpec).toBe(true);

    const asmTorque = sampleInspectionProbe('ROBOT_ASSEMBLY', 'TORQUE_WRENCH', s);
    expect(asmTorque.measuredValue).toBe(14);
    expect(asmTorque.inSpec).toBe(false);

    const asmMegger = sampleInspectionProbe('ROBOT_ASSEMBLY', 'DIGITAL_MULTIMETER', s);
    expect(asmMegger.measuredValue).toBeCloseTo(0.4, 1);
    expect(asmMegger.inSpec).toBe(false);

    const stopProbe = sampleInspectionProbe('ROBOT_TESTING', 'VIRTUAL_CALIPER', s);
    expect(stopProbe.measuredValue).toBeCloseTo(0.41, 2);
    expect(stopProbe.inSpec).toBe(true);
  });

  it('evaluates deterministic 4-second E-stop timed fault drills (pass vs timeout)', () => {
    const store = useAppStore.getState();

    // Case 1: Pass within 4000 ms
    store.resetTimedDrill();
    store.startTimedFaultDrill('ROBOT_TESTING', 'PEDESTRIAN_LIDAR', 4000);
    store.tickTimedDrill(1.5);
    const mid = formatDrillCountdown(useAppStore.getState().timedFaultDrills);
    expect(mid.active).toBe(true);
    expect(mid.remainingMs).toBe(2500);

    store.resolveTimedDrillByEStop();
    const passedEval = evaluateTimedDrillOutcome(useAppStore.getState().timedFaultDrills);
    expect(passedEval.passed).toBe(true);
    expect(passedEval.reactionTimeMs).toBe(1500);

    // Case 2: Timeout after > 4000 ms logs critical safety fault
    store.resetTimedDrill();
    store.startTimedFaultDrill('REBAR_H2_ARM', 'H2_LEAK', 4000);
    store.tickTimedDrill(4.2);
    const timeoutEval = evaluateTimedDrillOutcome(useAppStore.getState().timedFaultDrills);
    expect(timeoutEval.timedOut).toBe(true);
    expect(timeoutEval.passed).toBe(false);
    const hasTimeoutFault = useAppStore
      .getState()
      .auditLog.some(
        (e) =>
          e.severity === 'CRITICAL_SAFETY' &&
          e.message.includes('Failed 4-second E-Stop timed fault drill')
      );
    expect(hasTimeoutFault).toBe(true);

    store.resetTimedDrill();
  });
});
