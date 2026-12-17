import { describe, expect, it } from 'vitest';
import {
  issueVerifiableCertificate,
  verifyAnyCredentialProof,
} from '../certification/certificateGenerator';
import { evaluateCertificationScore } from '../certification/cncPhysics';
import {
  OPERATIONAL_DIAGRAMS,
  getOperationalDiagramSvg,
  type OperationalDiagramId,
} from '../diagrams/componentDiagrams';
import {
  generateLabeledCutSheetSvg,
  generateLaserGcode,
  generateWoodCncGcode,
} from '../exporters/gcodeExporter';
import {
  CERTIFICATION_STATIONS,
  generateCertificationManualMarkdown,
  generateShopFloorPacketJson,
  generateShopFloorPacketMarkdown,
} from '../exporters/shopPacketExporter';
import { DEFAULT_MAKERSPACE_CONFIG } from '../makerspace/facilityEngine';
import {
  issueMasterMakerspaceCredential,
  type BayBadgeScore,
} from '../makerspace/makerspaceCertification';
import { deriveMultiProcessFabrication } from '../makerspace/multiProcessDeriver';
import { deriveCommunityCutList } from '../nesting/cutListPipeline';
import {
  INITIAL_REBAR_H2_CERT_STATE,
  scoreRebarH2ArmBay,
} from '../robotics/rebarH2Engine';
import {
  CHASSIS_MATERIALS,
  ROBOT_BASES,
  ROBOT_DESIGNS,
  ROBOT_PAYLOADS,
} from '../robotics/robotCatalog';
import { issueRobotBuildPassport } from '../robotics/robotCertification';
import {
  deriveRobotCotsBom,
  deriveRobotLaserParts,
  deriveRobotMachiningSpec,
  deriveRobotWeldingSpec,
  deriveRobotWoodParts,
} from '../robotics/robotDeriver';
import type { RobotFleetPlan } from '../robotics/types';
import { validateBuildingConfig } from '../skylark/blockDeriver';
import { DEFAULT_NESTING_OPTIONS } from '../skylark/catalog';
import { COMMUNITY_PRESETS, WIKIHOUSE_DESIGNS } from '../skylark/presets';
import type { CommunityPlan } from '../skylark/types';
import {
  INITIAL_STOCK_CHECKLIST,
  evaluateUnifiedWorkflow,
} from '../workflow/unifiedPipeline';

function makeBadges(passedIds: string[]): BayBadgeScore[] {
  const allBays: Array<BayBadgeScore['bayId']> = [
    'ZONING_SAFETY',
    'WOOD_CNC',
    'WELDING',
    'LASER',
    'MACHINING',
    'ROBOT_ASSEMBLY',
    'ROBOT_TESTING',
    'REBAR_H2_ARM',
  ];
  return allBays.map((bayId) => {
    const passed = passedIds.includes(bayId);
    return {
      bayId,
      title: bayId,
      score: passed ? 100 : 0,
      criticalFaults: 0,
      passed,
    };
  });
}

describe('5+5 Designs, Unified Workflow, Operational Diagrams, G-Code, Shop Packets & Multi-Credential Verifier', () => {
  it('validates all 5 WIKIHOUSE_DESIGNS and all 5 COMMUNITY_PRESETS with zero errors and valid cut lists', () => {
    expect(WIKIHOUSE_DESIGNS).toHaveLength(5);
    expect(COMMUNITY_PRESETS).toHaveLength(5);

    for (const design of WIKIHOUSE_DESIGNS) {
      const errors = validateBuildingConfig(design.building).filter(
        (i) => i.severity === 'ERROR'
      );
      expect(errors).toHaveLength(0);

      const singlePlan: CommunityPlan = {
        id: design.id,
        name: design.name,
        description: design.summary,
        siteWidthM: design.siteWidthM,
        siteDepthM: design.siteDepthM,
        buildings: [design.building],
      };
      const cutList = deriveCommunityCutList(singlePlan, DEFAULT_NESTING_OPTIONS);
      expect(cutList.parts.length).toBeGreaterThan(0);
      expect(cutList.totalSheets).toBeGreaterThan(0);
      expect(cutList.sheets.length).toBe(cutList.totalSheets);
    }

    for (const preset of COMMUNITY_PRESETS) {
      for (const building of preset.buildings) {
        const errors = validateBuildingConfig(building).filter(
          (i) => i.severity === 'ERROR'
        );
        expect(errors).toHaveLength(0);
      }
      const cutList = deriveCommunityCutList(preset, DEFAULT_NESTING_OPTIONS);
      expect(cutList.parts.length).toBeGreaterThan(0);
      expect(cutList.totalSheets).toBeGreaterThan(0);
    }
  });

  it('generates valid multi-process parts & BOMs for all 5 ROBOT_DESIGNS, 1/4" steel plates & #4 ASTM A706 rebar mass', () => {
    expect(ROBOT_DESIGNS).toHaveLength(5);

    const community = COMMUNITY_PRESETS[2];
    const woodCut = deriveCommunityCutList(community, DEFAULT_NESTING_OPTIONS);

    for (const design of ROBOT_DESIGNS) {
      const fleet: RobotFleetPlan = {
        fleetName: `Fleet-${design.code}`,
        activeUnit: {
          id: `unit-${design.id}`,
          unitCode: design.code,
          name: design.name,
          baseId: design.baseId,
          payloadId: design.payloadId,
          chassisMaterial: design.chassisMaterial,
          quantity: 1,
          includeAssemblyJig: true,
          includeSpareQuickSwapPlate: true,
        },
      };

      expect(ROBOT_BASES[design.baseId]).toBeDefined();
      expect(ROBOT_PAYLOADS[design.payloadId]).toBeDefined();
      expect(CHASSIS_MATERIALS[design.chassisMaterial]).toBeDefined();

      const wood = deriveRobotWoodParts(fleet);
      const laser = deriveRobotLaserParts(fleet);
      const weld = deriveRobotWeldingSpec(fleet);
      const mach = deriveRobotMachiningSpec(fleet);
      const bom = deriveRobotCotsBom(fleet);

      expect(wood.length).toBeGreaterThan(3);
      expect(laser.length).toBeGreaterThan(5);
      expect(weld.pieces.length).toBeGreaterThan(5);
      expect(mach.pieces.length).toBeGreaterThan(5);
      expect(bom.inHouseUnitCostEur).toBeGreaterThan(1000);
      expect(bom.cotsItems.length).toBeGreaterThanOrEqual(6);

      if (design.baseId === 'REBAR_H2_QUADRUPED_ARM') {
        const thickPlates = laser.filter((p) => p.material === 'MILD_STEEL_6_35MM');
        expect(thickPlates.length).toBeGreaterThanOrEqual(8);

        const rebarCut = deriveCommunityCutList(
          community,
          DEFAULT_NESTING_OPTIONS,
          wood,
          'ROBOTS_ONLY'
        );
        const fab = deriveMultiProcessFabrication(
          community,
          rebarCut,
          DEFAULT_MAKERSPACE_CONFIG,
          fleet,
          'ROBOTS_ONLY'
        );
        expect(
          fab.laser.sheets.some((s) => s.material === 'MILD_STEEL_6_35MM')
        ).toBe(true);
        expect(fab.laser.steelSheetsCount).toBeGreaterThan(0);

        // #4 (12 mm) ASTM A706 rebar: 0.994 kg/m -> 5.96 kg per 6 m bar
        const expectedWeightKg = Math.round(fab.welding.totalBars6m * 5.96);
        expect(fab.welding.totalSteelWeightKg).toBe(expectedWeightKg);
        expect(
          fab.welding.pieces.every((p) => p.materialGrade.includes('ASTM A706'))
        ).toBe(true);
      }
    }

    expect(woodCut.totalSheets).toBeGreaterThan(0);
  });

  it('transitions evaluateUnifiedWorkflow deterministically across all 7 stages without dead ends', () => {
    const baseInput = {
      activeWikihouseLabel: WIKIHOUSE_DESIGNS[0].name,
      activeRobotLabel: ROBOT_DESIGNS[4].name,
      powertrainMode: 'H2_HYBRID' as const,
      woodSheetsCount: 12,
      laserSheetsCount: 3,
      weldingBars6mCount: 6,
      machiningBars3mCount: 2,
      hasIssuedCredential: false,
      hasExportedShopPacket: false,
    };

    const s1 = evaluateUnifiedWorkflow({
      ...baseInput,
      stockChecklist: INITIAL_STOCK_CHECKLIST,
      badges: makeBadges([]),
    });
    expect(s1.stages).toHaveLength(7);
    expect(s1.currentStageId).toBe('STOCK_LOADING');
    expect(s1.completedCount).toBe(0);
    expect(s1.nextAction.targetTab).toBe('MAKERSPACE');

    const fullStock = {
      woodSheetsLoaded: true,
      metalStockLoaded: true,
      robotHardwareStaged: true,
    };

    const s2 = evaluateUnifiedWorkflow({
      ...baseInput,
      stockChecklist: fullStock,
      badges: makeBadges([]),
    });
    expect(s2.currentStageId).toBe('CUTTING');
    expect(s2.completedCount).toBe(1);
    expect(s2.nextAction.targetBay).toBe('ZONING_SAFETY');

    const s3 = evaluateUnifiedWorkflow({
      ...baseInput,
      stockChecklist: fullStock,
      badges: makeBadges(['ZONING_SAFETY', 'WOOD_CNC', 'LASER']),
    });
    expect(s3.currentStageId).toBe('WELDING_MACHINING');
    expect(s3.completedCount).toBe(2);
    expect(s3.nextAction.targetBay).toBe('WELDING');

    const s4 = evaluateUnifiedWorkflow({
      ...baseInput,
      stockChecklist: fullStock,
      badges: makeBadges(['ZONING_SAFETY', 'WOOD_CNC', 'LASER', 'WELDING', 'MACHINING']),
    });
    expect(s4.currentStageId).toBe('VR_ASSEMBLY');
    expect(s4.completedCount).toBe(3);
    expect(s4.nextAction.targetBay).toBe('ROBOT_ASSEMBLY');

    const s5 = evaluateUnifiedWorkflow({
      ...baseInput,
      stockChecklist: fullStock,
      badges: makeBadges([
        'ZONING_SAFETY',
        'WOOD_CNC',
        'LASER',
        'WELDING',
        'MACHINING',
        'ROBOT_ASSEMBLY',
      ]),
    });
    expect(s5.currentStageId).toBe('TESTING');
    expect(s5.completedCount).toBe(4);
    expect(s5.nextAction.targetBay).toBe('ROBOT_TESTING');

    const s6 = evaluateUnifiedWorkflow({
      ...baseInput,
      stockChecklist: fullStock,
      badges: makeBadges([
        'ZONING_SAFETY',
        'WOOD_CNC',
        'LASER',
        'WELDING',
        'MACHINING',
        'ROBOT_ASSEMBLY',
        'ROBOT_TESTING',
        'REBAR_H2_ARM',
      ]),
    });
    expect(s6.currentStageId).toBe('CERTIFICATION');
    expect(s6.completedCount).toBe(5);
    expect(s6.nextAction.targetTab).toBe('CERTIFICATE');

    const s7 = evaluateUnifiedWorkflow({
      ...baseInput,
      stockChecklist: fullStock,
      badges: makeBadges([
        'ZONING_SAFETY',
        'WOOD_CNC',
        'LASER',
        'WELDING',
        'MACHINING',
        'ROBOT_ASSEMBLY',
        'ROBOT_TESTING',
        'REBAR_H2_ARM',
      ]),
      hasIssuedCredential: true,
    });
    expect(s7.currentStageId).toBe('SHOP_PACKETS');
    expect(s7.completedCount).toBe(6);
    expect(s7.nextAction.targetTab).toBe('CUTLIST');

    const sDone = evaluateUnifiedWorkflow({
      ...baseInput,
      stockChecklist: fullStock,
      badges: makeBadges([
        'ZONING_SAFETY',
        'WOOD_CNC',
        'LASER',
        'WELDING',
        'MACHINING',
        'ROBOT_ASSEMBLY',
        'ROBOT_TESTING',
        'REBAR_H2_ARM',
      ]),
      hasIssuedCredential: true,
      hasExportedShopPacket: true,
    });
    expect(sDone.completedCount).toBe(7);
    expect(sDone.stages.every((st) => st.completed)).toBe(true);
  });

  it('covers all 7 operational component diagrams with labeled callouts, safety gates, and powertrain reflection', () => {
    const expectedIds: OperationalDiagramId[] = [
      'WIKIHOUSE_CASSETTE',
      'CHASSIS_REBAR_TRUSS',
      'DRIVE_BASE_VESC',
      'MANIPULATOR_4DOF_ARM',
      'H2_PEM_POWERTRAIN',
      'COMPUTE_ROS2_CONTROL',
      'SAFETY_LOOP_STM32',
    ];
    expect(OPERATIONAL_DIAGRAMS).toHaveLength(7);
    expect(OPERATIONAL_DIAGRAMS.map((d) => d.id)).toEqual(expectedIds);

    for (const diagram of OPERATIONAL_DIAGRAMS) {
      expect(diagram.title.length).toBeGreaterThan(5);
      expect(diagram.keySpecs.length).toBeGreaterThan(0);
      expect(diagram.safetyGates.length).toBeGreaterThan(0);
      expect(diagram.callouts.length).toBeGreaterThanOrEqual(4);
      for (const callout of diagram.callouts) {
        expect(callout.label.trim().length).toBeGreaterThan(0);
        expect(callout.spec.trim().length).toBeGreaterThan(0);
      }
      const svg = getOperationalDiagramSvg(diagram.id, 'H2_HYBRID');
      expect(svg).toContain('<svg');
      expect(svg).toContain('</svg>');
    }

    const svgBattery = getOperationalDiagramSvg('H2_PEM_POWERTRAIN', 'BATTERY_ONLY');
    const svgHybrid = getOperationalDiagramSvg('H2_PEM_POWERTRAIN', 'H2_HYBRID');
    expect(svgBattery).toContain('BATTERY-ONLY TEST BUILD');
    expect(svgHybrid).toContain('H2-ELECTRIC HYBRID');
    expect(svgBattery).not.toBe(svgHybrid);
  });

  it('generates valid Wood CNC G-code, Laser G-code, and Labeled Cut Sheet SVGs without DONOTCUT commands', () => {
    const design = WIKIHOUSE_DESIGNS[0];
    const plan: CommunityPlan = {
      id: design.id,
      name: design.name,
      description: design.summary,
      siteWidthM: design.siteWidthM,
      siteDepthM: design.siteDepthM,
      buildings: [design.building],
    };
    const rebarPreset = ROBOT_DESIGNS[4];
    const fleet: RobotFleetPlan = {
      fleetName: 'Rebar Fleet',
      activeUnit: {
        id: 'u-rebar',
        unitCode: rebarPreset.code,
        name: rebarPreset.name,
        baseId: rebarPreset.baseId,
        payloadId: rebarPreset.payloadId,
        chassisMaterial: rebarPreset.chassisMaterial,
        quantity: 1,
        includeAssemblyJig: true,
        includeSpareQuickSwapPlate: true,
      },
    };

    const woodParts = deriveRobotWoodParts(fleet);
    const cutList = deriveCommunityCutList(plan, DEFAULT_NESTING_OPTIONS, woodParts, 'COMBINED');
    const fab = deriveMultiProcessFabrication(
      plan,
      cutList,
      DEFAULT_MAKERSPACE_CONFIG,
      fleet,
      'COMBINED'
    );

    const woodGcode = generateWoodCncGcode(cutList.sheets[0], DEFAULT_NESTING_OPTIONS);
    expect(woodGcode).toContain('G21');
    expect(woodGcode).toContain('G90');
    expect(woodGcode).toContain('M3 S');
    expect(woodGcode).toContain('M30');
    expect(woodGcode).toContain('STAGE 1: LAYER 1 PART LABELS');
    expect(woodGcode).toContain('STAGE 5: LAYER 4 CUT-THROUGH OUTSIDE');
    // Ensure no DONOTCUT or 0_SHEET layers emit movement/cut commands
    const motionLines = woodGcode
      .split('\n')
      .filter((l) => !l.trim().startsWith(';'));
    expect(motionLines.some((l) => l.includes('DONOTCUT'))).toBe(false);
    expect(motionLines.some((l) => l.includes('0_SHEET'))).toBe(false);

    const laserSheet =
      fab.laser.sheets.find((s) => s.material === 'MILD_STEEL_6_35MM') ??
      fab.laser.sheets[0];
    const laserGcode = generateLaserGcode(laserSheet);
    expect(laserGcode).toContain('G21');
    expect(laserGcode).toContain('G90');
    expect(laserGcode).toContain('M3 S');
    expect(laserGcode).toContain('M5');
    expect(laserGcode).toContain('M30');

    const woodSvg = generateLabeledCutSheetSvg({
      title: 'Wood Sheet 01',
      woodSheet: cutList.sheets[0],
    });
    expect(woodSvg).toContain('<svg');
    expect(woodSvg).toContain(cutList.sheets[0].sheetCode);

    const laserSvg = generateLabeledCutSheetSvg({
      title: 'Laser Sheet 6.35mm',
      laserSheet,
    });
    expect(laserSvg).toContain('<svg');
    expect(laserSvg).toContain(laserSheet.sheetCode);

    const barSvg = generateLabeledCutSheetSvg({
      title: '1D Stock Bars',
      stockBars: fab.welding.stockBars,
    });
    expect(barSvg).toContain('<svg');
    expect(barSvg).toContain(fab.welding.stockBars[0].barCode);
  });

  it('exports complete Shop-Floor Packets (MD & JSON) and 8-bay Certification Manual', () => {
    expect(CERTIFICATION_STATIONS).toHaveLength(8);

    const manual = generateCertificationManualMarkdown();
    for (const wh of WIKIHOUSE_DESIGNS) {
      expect(manual).toContain(wh.code);
      expect(manual).toContain(wh.name);
    }
    for (const rbt of ROBOT_DESIGNS) {
      expect(manual).toContain(rbt.code);
      expect(manual).toContain(rbt.name);
    }
    expect(manual).toContain('$3,200');
    expect(manual).toContain('$8,780');
    for (const station of CERTIFICATION_STATIONS) {
      expect(manual).toContain(station.bayId);
    }

    const community = COMMUNITY_PRESETS[0];
    const rebarPreset = ROBOT_DESIGNS[4];
    const fleet: RobotFleetPlan = {
      fleetName: 'Rebar Fleet',
      activeUnit: {
        id: 'u-rebar',
        unitCode: rebarPreset.code,
        name: rebarPreset.name,
        baseId: rebarPreset.baseId,
        payloadId: rebarPreset.payloadId,
        chassisMaterial: rebarPreset.chassisMaterial,
        quantity: 1,
        includeAssemblyJig: true,
        includeSpareQuickSwapPlate: true,
      },
    };
    const woodCut = deriveCommunityCutList(
      community,
      DEFAULT_NESTING_OPTIONS,
      deriveRobotWoodParts(fleet),
      'COMBINED'
    );
    const fabrication = deriveMultiProcessFabrication(
      community,
      woodCut,
      DEFAULT_MAKERSPACE_CONFIG,
      fleet,
      'COMBINED'
    );
    const robotBom = deriveRobotCotsBom(fleet);
    const badges = makeBadges(['ZONING_SAFETY', 'WOOD_CNC']);
    const workflow = evaluateUnifiedWorkflow({
      activeWikihouseLabel: community.name,
      activeRobotLabel: robotBom.robotLabel,
      powertrainMode: 'H2_HYBRID',
      woodSheetsCount: woodCut.totalSheets,
      laserSheetsCount: fabrication.laser.sheets.length,
      weldingBars6mCount: fabrication.welding.totalBars6m,
      machiningBars3mCount: fabrication.machining.totalBars3m,
      stockChecklist: INITIAL_STOCK_CHECKLIST,
      badges,
      hasIssuedCredential: false,
    });

    const mdHybrid = generateShopFloorPacketMarkdown({
      community,
      cutList: woodCut,
      fabrication,
      robotFleet: fleet,
      robotBom,
      rebarH2State: { ...INITIAL_REBAR_H2_CERT_STATE, powertrainMode: 'H2_HYBRID' },
      badges,
      workflow,
    });
    expect(mdHybrid).toContain('H2_HYBRID');
    expect(mdHybrid).toContain('$8,780');
    expect(mdHybrid).toContain('REBAR_H2_ARM');

    const mdBattery = generateShopFloorPacketMarkdown({
      community,
      cutList: woodCut,
      fabrication,
      robotFleet: fleet,
      robotBom,
      rebarH2State: { ...INITIAL_REBAR_H2_CERT_STATE, powertrainMode: 'BATTERY_ONLY' },
      badges,
      workflow,
    });
    expect(mdBattery).toContain('BATTERY_ONLY');
    expect(mdBattery).toContain('$3,200');

    const jsonText = generateShopFloorPacketJson({
      community,
      cutList: woodCut,
      fabrication,
      robotFleet: fleet,
      robotBom,
      rebarH2State: INITIAL_REBAR_H2_CERT_STATE,
      badges,
      workflow,
    });
    const parsed = JSON.parse(jsonText);
    expect(parsed.schemaVersion).toBe('wikihouse-shop-packet/1.0');
    expect(parsed.allWikihouseDesigns).toHaveLength(5);
    expect(parsed.allRobotDesigns).toHaveLength(5);
    expect(parsed.certificationStations).toHaveLength(8);
    expect(parsed.rebarH2UsdBom.batteryOnlyUsd).toBe(3200);
    expect(parsed.rebarH2UsdBom.h2HybridUsd).toBe(8780);
  });

  it('verifies all 3 SHA-256 credential schemas and rejects tampered payloads via verifyAnyCredentialProof', async () => {
    const scores = evaluateCertificationScore({
      ppeGlasses: true,
      ppeEarmuffs: true,
      ppeDustMask: true,
      ppeLooseGlovesTrap: false,
      spoilboardVerified: true,
      vacuumSafe: true,
      installedBit: 'BIT_12_5MM_COMPRESSION',
      colletTorqued: true,
      machineHomed: true,
      xyzZeroed: true,
      eStopTested: true,
      layersAuditedCount: 7,
      camDefectsFixedCount: 4,
      cutCompleted: true,
      vacuumFaultHandledSafely: true,
      chatterFaultHandledSafely: true,
      caliperQaSubmittedCorrectly: true,
      examModeCompleted: true,
      auditLog: [],
    });

    // 1. wikihouse-cnc-cert/1.0
    const cncCert = await issueVerifiableCertificate({
      operatorName: 'Ada Lovelace',
      organization: 'WikiHouse Lab',
      communityId: 'meadowbrook-courtyard',
      communityName: 'Meadowbrook',
      activeSheetCode: 'SH-001',
      scores,
      auditLog: [],
    });
    const cncValid = await verifyAnyCredentialProof(cncCert.verificationJson);
    expect(cncValid.valid).toBe(true);
    expect(cncValid.schemaVersion).toBe('wikihouse-cnc-cert/1.0');
    expect(
      (await verifyAnyCredentialProof(cncCert.verificationJson.replace('Ada Lovelace', 'Mallory'))).valid
    ).toBe(false);

    // 2. wikihouse-makerspace-master/1.0
    const allEightBadges = makeBadges([
      'ZONING_SAFETY',
      'WOOD_CNC',
      'WELDING',
      'LASER',
      'MACHINING',
      'ROBOT_ASSEMBLY',
      'ROBOT_TESTING',
      'REBAR_H2_ARM',
    ]);
    const masterCred = await issueMasterMakerspaceCredential({
      operatorName: 'Grace Hopper',
      organization: 'WikiHouse Microfactory',
      facilityName: DEFAULT_MAKERSPACE_CONFIG.facilityName,
      badges: allEightBadges,
    });
    const masterValid = await verifyAnyCredentialProof(masterCred.verificationJson);
    expect(masterValid.valid).toBe(true);
    expect(masterValid.schemaVersion).toBe('wikihouse-makerspace-master/1.0');
    expect(
      (await verifyAnyCredentialProof(masterCred.verificationJson.replace('Grace Hopper', 'Mallory'))).valid
    ).toBe(false);

    // 3. wikihouse-modular-robot-passport/1.0
    const rebarPreset = ROBOT_DESIGNS[4];
    const rebarBom = deriveRobotCotsBom({
      fleetName: 'Rebar Fleet',
      activeUnit: {
        id: 'u-rbt',
        unitCode: rebarPreset.code,
        name: rebarPreset.name,
        baseId: rebarPreset.baseId,
        payloadId: rebarPreset.payloadId,
        chassisMaterial: rebarPreset.chassisMaterial,
        quantity: 1,
        includeAssemblyJig: true,
        includeSpareQuickSwapPlate: true,
      },
    });
    const rebarBadge = scoreRebarH2ArmBay(
      {
        ...INITIAL_REBAR_H2_CERT_STATE,
        rebarGradeSelected: 'ASTM_A706_WELDABLE',
        fuelCellBayVentilation: 'OPEN_TOP_VENTILATED',
        rebarTrussWelded: true,
        slewingRingAnd4DofArmMounted: true,
        iso9409PlateAndDriveVerified: true,
        ros2ComputeAndCanVerified: true,
        h2LeakSensorHighestPointMounted: true,
        h2RegulatorAndNcSolenoidVerified: true,
        h2LeakCutoffVerified: true,
        stackOverTempCutoffVerified: true,
        dualChannelEStopTested: true,
        qaCorrect: true,
      },
      []
    );
    expect(rebarBadge.passed).toBe(true);

    const passport = await issueRobotBuildPassport({
      operatorName: 'Alan Turing',
      organization: 'WikiHouse Robotics',
      facilityName: DEFAULT_MAKERSPACE_CONFIG.facilityName,
      robotBom: rebarBom,
      stoppingDistanceM: 0.41,
      bmsCellDeltaMv: 14,
      badges: allEightBadges,
      powertrainMode: 'H2_HYBRID',
      robotDesignName: rebarPreset.name,
      rebarGrade: 'ASTM_A706_WELDABLE',
      bayVentilation: 'OPEN_TOP_VENTILATED',
    });
    const passportValid = await verifyAnyCredentialProof(passport.verificationJson);
    expect(passportValid.valid).toBe(true);
    expect(passportValid.schemaVersion).toBe('wikihouse-modular-robot-passport/1.0');
    expect(
      (await verifyAnyCredentialProof(passport.verificationJson.replace('Alan Turing', 'Mallory'))).valid
    ).toBe(false);

    // Malformed JSON
    expect((await verifyAnyCredentialProof('{not-json')).valid).toBe(false);
  });
});
