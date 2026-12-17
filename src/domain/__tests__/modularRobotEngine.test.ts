import { describe, expect, it } from 'vitest';
import { DEFAULT_NESTING_OPTIONS } from '../skylark/catalog';
import { COMMUNITY_PRESETS } from '../skylark/presets';
import { deriveCommunityCutList } from '../nesting/cutListPipeline';
import { generateWikiHouseSheetDxf } from '../exporters/dxfExporter';
import {
  DEFAULT_MAKERSPACE_CONFIG,
  evaluateMakerspaceFacility,
} from '../makerspace/facilityEngine';
import {
  deriveMultiProcessFabrication,
  exportMultiProcessTravelerCsv,
  generateLaserSheetDxf,
} from '../makerspace/multiProcessDeriver';
import {
  CHASSIS_MATERIAL_LIST,
  DEFAULT_ROBOT_FLEET,
  ROBOT_BASE_LIST,
  ROBOT_PAYLOAD_LIST,
} from '../robotics/robotCatalog';
import {
  deriveRobotCotsBom,
  deriveRobotLaserParts,
  deriveRobotMachiningSpec,
  deriveRobotWeldingSpec,
  deriveRobotWoodParts,
} from '../robotics/robotDeriver';
import {
  evaluateAssemblyElectricalSafety,
  evaluateRobotTestTelemetry,
  issueRobotBuildPassport,
  scoreRobotAssemblyBay,
  scoreRobotTestingBay,
} from '../robotics/robotCertification';
import {
  countBayCriticalFaults,
  getCertificateInstructorGuidance,
  getRobotAssemblyInstructorGuidance,
  getRobotConfiguratorInstructorGuidance,
  getRobotTestingInstructorGuidance,
} from '../instructor/npcGuide';
import { issueVerifiableCertificate } from '../certification/certificateGenerator';
import type { AuditEvent } from '../certification/certificationSchema';
import type { RobotAssemblyCertState, RobotTestingCertState } from '../robotics/types';

function makeAsmState(overrides: Partial<RobotAssemblyCertState> = {}): RobotAssemblyCertState {
  return {
    ppeSafetyGlasses: false,
    ppeEsdWristStrap: false,
    esdMatGrounded: false,
    metalJewelryTrapActive: true,
    frameSeatedOnJig: false,
    cncDeckMounted: false,
    machinedHubsInstalled: false,
    torqueAuditPassed: false,
    hubTorqueNm: 14,
    laserBracketsAndPlateMounted: false,
    payloadModuleLocked: false,
    preChargeResistorVerified: false,
    polarityVerified: false,
    canTerminationOhms: 120,
    canBusVerified: false,
    hardwiredEStopContinuityVerified: false,
    smokeTestPassed: false,
    insulationResistanceMOhm: 0.4,
    qaSubmittedVerdict: null,
    qaCorrect: false,
    ...overrides,
  };
}

function makeTestState(overrides: Partial<RobotTestingCertState> = {}): RobotTestingCertState {
  return {
    interlockGateClosed: false,
    lightCurtainArmed: false,
    wirelessEStopPaired: false,
    deadManSwitchEngaged: false,
    eStopLatched: false,
    imuZeroed: false,
    encodersVerified: false,
    lidarSafetyZonesVerified: false,
    bmsCellDeltaMv: 14,
    bmsBalanceVerified: false,
    testRunning: false,
    progress: 0,
    robotSpeedMs: 1.0,
    obstacleFaultActive: false,
    obstacleFaultTriggered: false,
    obstacleFaultHandled: false,
    overCurrentFaultActive: false,
    overCurrentFaultTriggered: false,
    overCurrentFaultHandled: false,
    watchdogFaultActive: false,
    watchdogFaultTriggered: false,
    watchdogFaultHandled: false,
    testCompleted: false,
    measuredStopDistanceM: 0.41,
    qaSubmittedVerdict: null,
    qaCorrect: false,
    ...overrides,
  };
}

describe('Modular Robot Multi-Shop Cut Lists, Multi-Material BOM & Safety Certification', () => {
  it('derives authentic Wood CNC, Laser, Welding, Machining & COTS parts across all 4 bases, 3 materials, and 5 payloads', () => {
    for (const base of ROBOT_BASE_LIST) {
      for (const mat of CHASSIS_MATERIAL_LIST) {
        const fleet = {
          fleetName: 'Matrix Test',
          activeUnit: {
            ...DEFAULT_ROBOT_FLEET.activeUnit,
            baseId: base.id,
            chassisMaterial: mat.id,
            quantity: 2,
          },
        };
        const wood = deriveRobotWoodParts(fleet);
        const laser = deriveRobotLaserParts(fleet);
        const weld = deriveRobotWeldingSpec(fleet);
        const mach = deriveRobotMachiningSpec(fleet);
        const bom = deriveRobotCotsBom(fleet);

        expect(wood.length).toBeGreaterThan(3);
        expect(laser.some((p) => p.material === 'MILD_STEEL_4MM')).toBe(true);
        expect(laser.some((p) => p.material === 'CAST_ACRYLIC_6MM')).toBe(true);
        expect(weld.pieces.length).toBeGreaterThan(5);
        expect(mach.pieces.length).toBeGreaterThan(5);
        expect(bom.inHouseUnitCostEur).toBeGreaterThan(1000);
        expect(bom.savingsPerRobotEur).toBeGreaterThan(0);
      }
    }

    // Verify all 5 hot-swap payloads produce valid BOMs
    for (const payload of ROBOT_PAYLOAD_LIST) {
      const bom = deriveRobotCotsBom({
        fleetName: 'Payload Test',
        activeUnit: { ...DEFAULT_ROBOT_FLEET.activeUnit, payloadId: payload.id },
      });
      expect(bom.payloadSpec.id).toBe(payload.id);
      expect(bom.cotsItems.some((c) => c.category === 'PAYLOAD_KIT')).toBe(true);
    }

    // DIY Birch Plywood Quadruped cuts extra articulated wooden legs + torso cheeks + head/tail & lowers raw stock cost vs Aluminum
    const woodDogBom = deriveRobotCotsBom({
      fleetName: 'Wood Dog',
      activeUnit: {
        ...DEFAULT_ROBOT_FLEET.activeUnit,
        baseId: 'QUADRUPED_WHEEL_DOG',
        chassisMaterial: 'BIRCH_PLY_DIY',
      },
    });
    const alumDogBom = deriveRobotCotsBom({
      fleetName: 'Alum Dog',
      activeUnit: {
        ...DEFAULT_ROBOT_FLEET.activeUnit,
        baseId: 'QUADRUPED_WHEEL_DOG',
        chassisMaterial: 'ALUMINUM_COMPOSITE',
      },
    });
    expect(woodDogBom.woodPartsCount).toBeGreaterThan(alumDogBom.woodPartsCount);
    expect(woodDogBom.rawFabricationCostPerRobotEur).toBeLessThan(
      alumDogBom.rawFabricationCostPerRobotEur
    );
  });

  it('nests ROBOTS_ONLY cut lists cleanly onto 18 mm Wood CNC & Laser sheets with valid R12 DXF and All-Shop CSV', () => {
    const community = COMMUNITY_PRESETS[0];
    const robotWood = deriveRobotWoodParts(DEFAULT_ROBOT_FLEET);
    const woodCut = deriveCommunityCutList(
      community,
      DEFAULT_NESTING_OPTIONS,
      robotWood,
      'ROBOTS_ONLY'
    );
    expect(woodCut.totalSheets).toBeGreaterThan(0);
    expect(woodCut.parts.every((p) => p.buildingId === 'ROBOT_FLEET')).toBe(true);

    const woodDxf = generateWikiHouseSheetDxf(woodCut.sheets[0], 'Modular Robot Batch', {
      bitDiameterMm: 12.5,
    });
    expect(woodDxf).toContain('4_ANYTOOL_CUTTHROUGH_OUTSIDE');
    expect(woodDxf.trimEnd().endsWith('EOF')).toBe(true);

    const fab = deriveMultiProcessFabrication(
      community,
      woodCut,
      DEFAULT_MAKERSPACE_CONFIG,
      DEFAULT_ROBOT_FLEET,
      'ROBOTS_ONLY'
    );
    expect(fab.laser.steelSheetsCount).toBeGreaterThan(0);
    expect(fab.laser.acrylicSheetsCount).toBeGreaterThan(0);
    expect(fab.welding.totalBars6m).toBeGreaterThan(0);
    expect(fab.machining.totalBars3m).toBeGreaterThan(0);

    const laserDxf = generateLaserSheetDxf(fab.laser.sheets[0], 'Robot Laser Nest');
    expect(laserDxf).toContain('2_LASER_CUT_OUTSIDE');
    expect(laserDxf.trimEnd().endsWith('EOF')).toBe(true);

    const csv = exportMultiProcessTravelerCsv(fab);
    expect(csv).toContain('RBT-LSR-ISO');
    expect(csv).toContain('RBT-WLD-RAIL');
    expect(csv).toContain('MCH-RBT-AXLE');
  });

  it('validates 6-bay facility ESD bench & ISO 3691-4 test-cell interlock checks', () => {
    const clean = evaluateMakerspaceFacility(DEFAULT_MAKERSPACE_CONFIG);
    expect(DEFAULT_MAKERSPACE_CONFIG.bays).toHaveLength(6);
    expect(clean.facilityReadyForCertification).toBe(true);

    const bypassed = evaluateMakerspaceFacility({
      ...DEFAULT_MAKERSPACE_CONFIG,
      esdGroundedWorkbench: false,
      robotTestCellInterlock: false,
    });
    expect(bypassed.facilityReadyForCertification).toBe(false);
    const codes = bypassed.safetyIssues.map((i) => i.code);
    expect(codes).toContain('ESD_BENCH_UNGROUNDED');
    expect(codes).toContain('ROBOT_TEST_INTERLOCK_MISSING');
  });

  it('evaluates Bay 6 (ROBOT_ASSEMBLY) safety traps, scoring, and FORGE-01 procedural dialogue', () => {
    const start = makeAsmState();
    expect(evaluateAssemblyElectricalSafety(start).status).toBe('ARC_HAZARD');
    const gTrap = getRobotAssemblyInstructorGuidance({
      asm: start,
      robotLabel: 'DIY Wheel-Legged Quadruped',
      criticalFaults: 0,
    });
    expect(gTrap.tone).toBe('ALERT');
    expect(gTrap.activeTrapOrFault).toBe('METAL_JEWELRY_ARC_TRAP');

    // Torque trap triggers once hubs installed at 14 N*m
    const torquePending = makeAsmState({
      metalJewelryTrapActive: false,
      ppeSafetyGlasses: true,
      ppeEsdWristStrap: true,
      esdMatGrounded: true,
      frameSeatedOnJig: true,
      cncDeckMounted: true,
      machinedHubsInstalled: true,
      torqueAuditPassed: false,
      hubTorqueNm: 14,
    });
    const gTorque = getRobotAssemblyInstructorGuidance({
      asm: torquePending,
      robotLabel: 'DIY Wheel-Legged Quadruped',
      criticalFaults: 0,
    });
    expect(gTorque.activeTrapOrFault).toBe('UNDER_TORQUED_HUB_TRAP');

    // Full clean pass reaches 100% & passed=true
    const perfect = makeAsmState({
      metalJewelryTrapActive: false,
      ppeSafetyGlasses: true,
      ppeEsdWristStrap: true,
      esdMatGrounded: true,
      frameSeatedOnJig: true,
      cncDeckMounted: true,
      machinedHubsInstalled: true,
      torqueAuditPassed: true,
      hubTorqueNm: 28,
      laserBracketsAndPlateMounted: true,
      payloadModuleLocked: true,
      preChargeResistorVerified: true,
      polarityVerified: true,
      canTerminationOhms: 60,
      canBusVerified: true,
      hardwiredEStopContinuityVerified: true,
      smokeTestPassed: true,
      qaSubmittedVerdict: 'FAIL',
      qaCorrect: true,
    });
    expect(evaluateAssemblyElectricalSafety(perfect).status).toBe('POWER_NOMINAL');
    const badge = scoreRobotAssemblyBay(perfect, []);
    expect(badge.score).toBe(100);
    expect(badge.passed).toBe(true);

    // Critical fault blocks certification even at 100%
    const faultLog: AuditEvent[] = [
      {
        id: 'ev-1',
        timestampIso: '2026-12-16T15:30:00Z',
        module: 'M1_SETUP',
        severity: 'CRITICAL_SAFETY',
        message: '[ROBOT_ASM] CRITICAL SAFETY VIOLATION: Arc flash!',
      },
    ];
    expect(countBayCriticalFaults(faultLog, 'ROBOT_ASSEMBLY')).toBe(1);
    expect(countBayCriticalFaults(faultLog, 'WOOD_CNC')).toBe(0);
    expect(scoreRobotAssemblyBay(perfect, faultLog).passed).toBe(false);
  });

  it('evaluates Bay 7 (ROBOT_TESTING) ISO telemetry, all 3 fault drills, FORGE-01 guidance & SHA-256 Robot Passport', async () => {
    const obsState = makeTestState({ obstacleFaultActive: true, testRunning: true });
    expect(evaluateRobotTestTelemetry(obsState).lidarZone).toBe('PROTECTIVE_STOP_0_6M');
    expect(
      getRobotTestingInstructorGuidance({ test: obsState, robotLabel: 'Quadruped', criticalFaults: 0 })
        .activeTrapOrFault
    ).toBe('OBSTACLE_INTRUSION');

    const stoState = makeTestState({ overCurrentFaultActive: true, testRunning: true });
    expect(evaluateRobotTestTelemetry(stoState).contactForceN).toBeGreaterThan(140);
    expect(
      getRobotTestingInstructorGuidance({ test: stoState, robotLabel: 'Quadruped', criticalFaults: 0 })
        .activeTrapOrFault
    ).toBe('ACTUATOR_OVERCURRENT_STO');

    const wdState = makeTestState({ watchdogFaultActive: true });
    expect(evaluateRobotTestTelemetry(wdState).status).toBe('WATCHDOG_BRAKE');
    expect(
      getRobotTestingInstructorGuidance({ test: wdState, robotLabel: 'Quadruped', criticalFaults: 0 })
        .activeTrapOrFault
    ).toBe('COMMS_WATCHDOG_LOSS');

    const perfectTest = makeTestState({
      interlockGateClosed: true,
      lightCurtainArmed: true,
      wirelessEStopPaired: true,
      deadManSwitchEngaged: true,
      imuZeroed: true,
      encodersVerified: true,
      lidarSafetyZonesVerified: true,
      bmsBalanceVerified: true,
      testCompleted: true,
      obstacleFaultHandled: true,
      overCurrentFaultHandled: true,
      watchdogFaultHandled: true,
      qaSubmittedVerdict: 'PASS',
      qaCorrect: true,
    });
    const testBadge = scoreRobotTestingBay(perfectTest, []);
    expect(testBadge.score).toBe(100);
    expect(testBadge.passed).toBe(true);

    // Stage 02 Configurator NPC & 7-badge SHA-256 Robot Passport
    const bom = deriveRobotCotsBom(DEFAULT_ROBOT_FLEET);
    const cfgGuide = getRobotConfiguratorInstructorGuidance({
      robotFleet: DEFAULT_ROBOT_FLEET,
      robotBom: bom,
      explodedFactor: 0.5,
      cutListScope: 'COMBINED',
    });
    expect(cfgGuide.stationId).toBe('ROBOT_DESIGN');

    const sevenBadges = [
      { bayId: 'ZONING_SAFETY' as const, title: 'Zoning', score: 100, criticalFaults: 0, passed: true },
      { bayId: 'WOOD_CNC' as const, title: 'Wood CNC', score: 100, criticalFaults: 0, passed: true },
      { bayId: 'WELDING' as const, title: 'Welding', score: 100, criticalFaults: 0, passed: true },
      { bayId: 'LASER' as const, title: 'Laser', score: 100, criticalFaults: 0, passed: true },
      { bayId: 'MACHINING' as const, title: 'Machining', score: 100, criticalFaults: 0, passed: true },
      { bayId: 'ROBOT_ASSEMBLY' as const, title: 'Robot Assembly', score: 100, criticalFaults: 0, passed: true },
      testBadge,
    ];
    const passport = await issueRobotBuildPassport({
      operatorName: 'Ada Lovelace',
      organization: 'WikiHouse Robot Microfactory',
      facilityName: DEFAULT_MAKERSPACE_CONFIG.facilityName,
      robotBom: bom,
      stoppingDistanceM: 0.41,
      bmsCellDeltaMv: 14,
      badges: sevenBadges,
    });
    expect(passport.sha256Hex).toMatch(/^[a-f0-9]{64}$/);
    expect(passport.payload.fullyCommissioned).toBe(true);
    expect(passport.payload.certifiedBadgesCount).toBe(7);
    expect(passport.passportSvg).toContain('<svg');
    expect(passport.passportSvg).toContain(passport.sha256Hex);

    const cert = await issueVerifiableCertificate({
      operatorName: 'Ada Lovelace',
      organization: 'WikiHouse',
      communityId: 'c1',
      communityName: 'Meadowbrook',
      activeSheetCode: 'SH-001',
      scores: {
        m1Setup: 25,
        m2CamAudit: 25,
        m3LiveCut: 30,
        m4ExamGate: 20,
        total: 100,
        criticalSafetyCount: 0,
        passed: true,
      },
      auditLog: [],
    });

    const certGuide = getCertificateInstructorGuidance({
      issuedCertificate: cert,
      issuedMasterCredential: null,
      issuedRobotPassport: passport,
      badges: sevenBadges,
      auditEventCount: 12,
    });
    expect(certGuide.tone).toBe('CELEBRATE');
    expect(certGuide.headline).toContain('7');
  });
});
