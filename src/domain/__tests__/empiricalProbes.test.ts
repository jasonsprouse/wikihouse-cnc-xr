import { describe, expect, it } from 'vitest';
import {
  verifyAnyCredentialProof,
} from '../certification/certificateGenerator';
import {
  OPERATIONAL_DIAGRAMS,
  getOperationalDiagramSvg,
} from '../diagrams/componentDiagrams';
import {
  generateLabeledCutSheetSvg,
  generateLaserGcode,
  generateWoodCncGcode,
} from '../exporters/gcodeExporter';
import {
  generateCertificationManualMarkdown,
  generateShopFloorPacketJson,
  generateShopFloorPacketMarkdown,
} from '../exporters/shopPacketExporter';
import { evaluateRebarH2SafetyLoop, getRebarH2BomSummary } from '../robotics/rebarH2Engine';
import { ROBOT_DESIGNS } from '../robotics/robotCatalog';
import { WIKIHOUSE_DESIGNS } from '../skylark/presets';
import { useAppStore } from '../../state/useAppStore';

function findSvgXmlViolations(svg: string, label: string): string[] {
  const issues: string[] = [];
  if (!svg.includes('<svg') || !svg.includes('</svg>')) {
    issues.push(`${label}: missing <svg> wrapper`);
  }
  if (/\b(NaN|Infinity|undefined)\b/.test(svg)) {
    issues.push(`${label}: contains NaN/Infinity/undefined`);
  }
  const noComments = svg.replace(/<!--[\s\S]*?-->/g, '');
  const bareAmp = noComments.match(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g);
  if (bareAmp) {
    issues.push(`${label}: ${bareAmp.length} unescaped '&' character(s)`);
  }
  const tagRegex = /<\/?([a-zA-Z_][\w:-]*)(\s[^>]*)?\/?>/g;
  const stack: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = tagRegex.exec(noComments)) !== null) {
    const full = m[0];
    const tagName = m[1];
    if (full.startsWith('</')) {
      const top = stack.pop();
      if (top !== tagName) {
        issues.push(`${label}: mismatched </${tagName}> (expected </${top}>)`);
        break;
      }
    } else if (!full.endsWith('/>')) {
      stack.push(tagName);
    }
  }
  if (stack.length > 0) {
    issues.push(`${label}: unclosed tags ${stack.join(', ')}`);
  }
  return issues;
}

function findGcodeViolations(gcode: string, label: string, isWood: boolean): string[] {
  const issues: string[] = [];
  if (gcode.length <= 20) issues.push(`${label}: empty G-code`);
  if (/\b(NaN|Infinity|undefined)\b/.test(gcode)) {
    issues.push(`${label}: contains NaN/Infinity/undefined`);
  }
  const lines = gcode.split('\n');
  const motionLines = lines.filter((l) => l.trim().length > 0 && !l.trim().startsWith(';'));

  if (!motionLines.includes('G21')) issues.push(`${label}: missing G21`);
  if (!motionLines.includes('G90')) issues.push(`${label}: missing G90`);
  if (!motionLines.includes('G17')) issues.push(`${label}: missing G17`);
  if (!motionLines.some((l) => /^M3\s+S\d+/.test(l))) issues.push(`${label}: missing M3 S...`);
  if (!motionLines.includes('M5')) issues.push(`${label}: missing M5`);
  if (motionLines[motionLines.length - 1] !== 'M30') issues.push(`${label}: does not end with M30`);

  const coordRegex = /([XYZIJFSR])(-?\d+(?:\.\d+)?)/g;
  for (const ml of motionLines) {
    if (ml.includes('DONOTCUT') || ml.includes('0_SHEET')) {
      issues.push(`${label}: suppressed layer leaked into motion: ${ml}`);
      break;
    }
    coordRegex.lastIndex = 0;
    let cm: RegExpExecArray | null;
    while ((cm = coordRegex.exec(ml)) !== null) {
      const axis = cm[1];
      const val = Number(cm[2]);
      if (!Number.isFinite(val)) {
        issues.push(`${label}: non-finite ${axis} in "${ml}"`);
        break;
      }
      if ((axis === 'X' || axis === 'Y') && val < 0) {
        issues.push(`${label}: negative ${axis}=${val} in "${ml}"`);
        break;
      }
    }
  }

  if (isWood) {
    const insideIdx = gcode.indexOf('STAGE 4: LAYER 3 CUT-THROUGH INSIDE');
    const outsideIdx = gcode.indexOf('STAGE 5: LAYER 4 CUT-THROUGH OUTSIDE');
    if (insideIdx < 0 || outsideIdx <= insideIdx) {
      issues.push(`${label}: invalid stage order (Stage 4 must precede Stage 5)`);
    }
  } else {
    const m3Count = motionLines.filter((l) => /^M3\b/.test(l)).length;
    const m5Count = motionLines.filter((l) => /^M5\b/.test(l)).length;
    if (m3Count < 1 || m5Count < m3Count) {
      issues.push(`${label}: unbalanced M3 (${m3Count}) / M5 (${m5Count})`);
    }
  }
  return issues;
}

describe('Gate 2 Empirical Challenger Probes', () => {
  it('Probe 1A: 5x5 designs, BATTERY_ONLY <-> H2_HYBRID, A615/SolidRoof traps, 8/8 certification & verification', async () => {
    const store = useAppStore;
    store.getState().startProctoredExam();

    for (const wh of WIKIHOUSE_DESIGNS) {
      store.getState().selectWikihouseDesign(wh.id);
      let s = store.getState();
      expect(s.activeWikihouseDesignId).toBe(wh.id);
      expect(s.cutList.totalSheets).toBeGreaterThan(0);
      expect(s.stockChecklist.woodSheetsLoaded).toBe(false);

      for (const rbt of ROBOT_DESIGNS) {
        store.getState().selectRobotDesign(rbt.id);
        s = store.getState();
        expect(s.activeRobotDesignId).toBe(rbt.id);
        expect(s.robotFleet.activeUnit.baseId).toBe(rbt.baseId);
        expect(s.robotFleet.activeUnit.payloadId).toBe(rbt.payloadId);
        expect(s.robotFleet.activeUnit.chassisMaterial).toBe(rbt.chassisMaterial);
        expect(s.rebarH2ArmCert.powertrainMode).toBe(rbt.defaultPowertrainMode);
        expect(s.stockChecklist.metalStockLoaded).toBe(false);
        expect(s.stockChecklist.robotHardwareStaged).toBe(false);
      }
    }

    store.getState().selectRobotDesign('RBT_REBAR_H2_ARM');
    store.getState().toggleStockCheck('woodSheetsLoaded');
    store.getState().toggleStockCheck('metalStockLoaded');
    store.getState().toggleStockCheck('robotHardwareStaged');
    store.getState().setRebarH2PowertrainMode('BATTERY_ONLY');
    expect(store.getState().rebarH2ArmCert.powertrainMode).toBe('BATTERY_ONLY');
    expect(getRebarH2BomSummary('BATTERY_ONLY').totalUsd).toBe(3200);
    store.getState().setRebarH2PowertrainMode('H2_HYBRID');
    expect(store.getState().rebarH2ArmCert.powertrainMode).toBe('H2_HYBRID');
    expect(store.getState().stockChecklist.robotHardwareStaged).toBe(false);
    expect(getRebarH2BomSummary('H2_HYBRID').totalUsd).toBe(8780);

    store.getState().startProctoredExam();
    store.getState().selectWikihouseDesign('WH_MICRO_STUDIO_XXXS');
    store.getState().selectRobotDesign('RBT_REBAR_H2_ARM');
    store.getState().toggleStockCheck('woodSheetsLoaded');
    store.getState().toggleStockCheck('metalStockLoaded');
    store.getState().toggleStockCheck('robotHardwareStaged');

    store.getState().toggleRebarH2Flag('rebarTrussWelded');
    expect(store.getState().rebarH2ArmCert.rebarTrussWelded).toBe(false);
    store.getState().toggleRebarH2Flag('h2LeakSensorHighestPointMounted');
    store.getState().toggleRebarH2Flag('h2RegulatorAndNcSolenoidVerified');
    expect(store.getState().rebarH2ArmCert.h2LeakSensorHighestPointMounted).toBe(false);
    expect(store.getState().rebarH2ArmCert.h2RegulatorAndNcSolenoidVerified).toBe(false);
    store.getState().resetRebarH2Bay();

    // Bay 1: Zoning
    store.getState().toggleZoningCheck('checkedHotWorkWall');
    store.getState().toggleZoningCheck('checkedDustSparkIsolation');
    store.getState().toggleZoningCheck('checkedPowerHeadroom');
    store.getState().toggleZoningCheck('checkedFireAndEyewash');
    store.getState().toggleZoningCheck('checkedMainLoto');

    // Bay 2: Wood CNC
    store.getState().togglePpe('glasses');
    store.getState().togglePpe('earmuffs');
    store.getState().togglePpe('dustMask');
    store.getState().verifySpoilboard();
    store.getState().toggleVacuumPump();
    store.getState().toggleVacuumZone(0);
    store.getState().toggleVacuumZone(1);
    store.getState().toggleVacuumZone(2);
    store.getState().installRouterBit('BIT_12_5MM_COMPRESSION');
    store.getState().torqueCollet();
    store.getState().homeMachine();
    store.getState().probeXyzZero();
    store.getState().toggleEStop();
    store.getState().toggleEStop();
    for (const l of [
      '0_SHEET_SPRUCEPLY_2440X1220X18',
      '1_ANYTOOL_1MMDEEP_LABELS',
      '2_ANYTOOL_1MMDEEP_SCREWMARKS',
      '3_ANYTOOL_CUTTHROUGH_INSIDE',
      '4_ANYTOOL_CUTTHROUGH_OUTSIDE',
      '5_ANYTOOL_HALF_MILL_9MM_INSIDE',
      'DONOTCUT',
    ] as const) {
      store.getState().auditDxfLayer(l);
    }
    for (const d of ['ORDER_OUTSIDE_FIRST', 'MISSING_DOGBONE', 'REF_LAYER_CUT', 'SHALLOW_POCKET']) {
      store.getState().fixCamDefect(d);
    }
    store.getState().setCutSpeedMultiplier(15);
    store.getState().startOrResumeCut();
    for (let i = 0; i < 40 && !store.getState().cutCompleted; i++) {
      store.getState().tickCutSimulation(0.25);
      const st = store.getState();
      if (st.vacuumLeakFaultActive && st.spindleRunning) {
        st.pauseCut();
        st.sealVacuumLeak();
        st.startOrResumeCut();
      }
      if (st.chatterFaultActive) {
        st.setFeedOverridePct(70);
      }
    }
    expect(store.getState().cutCompleted).toBe(true);
    const sample = store.getState().caliperSampleMm;
    store.getState().submitCaliperVerdict(sample >= 18.0 && sample <= 18.5 ? 'PASS' : 'FAIL');

    // Bay 3: Welding
    store.getState().toggleWeldingFlag('ppeHelmet');
    store.getState().toggleWeldingFlag('ppeLeatherJacket');
    store.getState().toggleWeldingFlag('ppeWeldingGloves');
    store.getState().toggleWeldingFlag('curtainClosed');
    store.getState().toggleWeldingFlag('woodDustClearChecked');
    store.getState().toggleWeldingFlag('groundClampAttached');
    store.getState().toggleWeldingFlag('gasCylinderOpen');
    store.getState().startOrResumeWeld();
    for (let i = 0; i < 30 && !store.getState().weldingCert.weldCompleted; i++) {
      store.getState().tickWeldingSim(0.4);
      const w = store.getState().weldingCert;
      if (w.gasLeakFaultActive && w.arcRunning) {
        store.getState().haltWeld();
        store.getState().restoreWeldingGas();
        store.getState().startOrResumeWeld();
      }
      if (w.burnThroughFaultActive) {
        store.getState().setWeldingParams({ voltageV: 20.5 });
      }
    }
    expect(store.getState().weldingCert.weldCompleted).toBe(true);
    store.getState().submitWeldQa('FAIL');

    // Bay 4: Laser
    store.getState().selectLaserMaterial('MILD_STEEL_4MM');
    store.getState().toggleLaserFlag('ppeLaserGoggles');
    store.getState().toggleLaserFlag('fumeExtractorOn');
    store.getState().toggleLaserFlag('assistGasOn');
    store.getState().toggleLaserFlag('focusCalibrated');
    store.getState().toggleLaserFlag('lidClosed');
    store.getState().startOrResumeLaser();
    for (let i = 0; i < 30 && !store.getState().laserCert.cutCompleted; i++) {
      store.getState().tickLaserSim(0.4);
      const l = store.getState().laserCert;
      if (l.flareFaultActive && l.laserRunning) {
        store.getState().toggleLaserEStop();
        store.getState().clearLaserFlareFault();
        store.getState().toggleLaserEStop();
        store.getState().startOrResumeLaser();
      }
    }
    expect(store.getState().laserCert.cutCompleted).toBe(true);
    store.getState().submitLaserQa('PASS');

    // Bay 5: Machining (550 RPM)
    store.getState().toggleMachiningFlag('ppeSafetyGlasses');
    store.getState().toggleMachiningFlag('chuckKeyRemoved');
    store.getState().toggleMachiningFlag('workholdingClamped');
    store.getState().toggleMachiningFlag('coolantOn');
    store.getState().toggleMachiningFlag('edgeFinderZeroed');
    store.getState().toggleMachiningFlag('guardDoorClosed');
    store.getState().startOrResumeMachining();
    for (let i = 0; i < 30 && !store.getState().machiningCert.cutCompleted; i++) {
      store.getState().tickMachiningSim(0.4);
      const m = store.getState().machiningCert;
      if (m.overloadFaultActive) {
        store.getState().toggleMachiningFlag('coolantOn');
        store.getState().setMachiningRpm(550);
      }
    }
    expect(store.getState().machiningCert.cutCompleted).toBe(true);
    store.getState().submitMachiningQa('FAIL');

    // Bay 6: Robot Assembly
    store.getState().toggleRobotAsmFlag('ppeSafetyGlasses');
    store.getState().toggleRobotAsmFlag('ppeEsdWristStrap');
    store.getState().toggleRobotAsmFlag('esdMatGrounded');
    store.getState().toggleRobotAsmFlag('metalJewelryTrapActive');
    store.getState().toggleRobotAsmFlag('frameSeatedOnJig');
    store.getState().toggleRobotAsmFlag('cncDeckMounted');
    store.getState().toggleRobotAsmFlag('machinedHubsInstalled');
    store.getState().runHubTorqueAudit();
    store.getState().toggleRobotAsmFlag('laserBracketsAndPlateMounted');
    store.getState().toggleRobotAsmFlag('payloadModuleLocked');
    store.getState().toggleRobotAsmFlag('polarityVerified');
    store.getState().toggleRobotAsmFlag('preChargeResistorVerified');
    store.getState().installCanBusTerminator();
    store.getState().toggleRobotAsmFlag('hardwiredEStopContinuityVerified');
    store.getState().runRobotSmokeTest();
    store.getState().submitRobotAsmQa('FAIL');

    // Bay 7: Robot Testing
    store.getState().toggleRobotTestFlag('interlockGateClosed');
    store.getState().toggleRobotTestFlag('lightCurtainArmed');
    store.getState().toggleRobotTestFlag('wirelessEStopPaired');
    store.getState().toggleRobotTestFlag('deadManSwitchEngaged');
    store.getState().toggleRobotTestFlag('imuZeroed');
    store.getState().toggleRobotTestFlag('encodersVerified');
    store.getState().toggleRobotTestFlag('lidarSafetyZonesVerified');
    store.getState().toggleRobotTestFlag('bmsBalanceVerified');
    store.getState().startOrResumeRobotTest();
    for (let i = 0; i < 40 && !store.getState().robotTestingCert.testCompleted; i++) {
      store.getState().tickRobotTestSim(0.4);
      const t = store.getState().robotTestingCert;
      if (t.obstacleFaultActive || t.overCurrentFaultActive) {
        if (!t.eStopLatched) store.getState().toggleRobotTestEStop();
        store.getState().clearRobotTestFault();
      } else if (t.watchdogFaultActive) {
        store.getState().clearRobotTestFault();
      }
    }
    expect(store.getState().robotTestingCert.testCompleted).toBe(true);
    store.getState().submitRobotTestQa('PASS');

    // Bay 8: Rebar H2 Arm
    store.getState().selectRebarGrade('ASTM_A706_WELDABLE');
    store.getState().selectFuelCellBayVentilation('OPEN_TOP_VENTILATED');
    store.getState().toggleRebarH2Flag('rebarTrussWelded');
    store.getState().toggleRebarH2Flag('slewingRingAnd4DofArmMounted');
    store.getState().toggleRebarH2Flag('iso9409PlateAndDriveVerified');
    store.getState().toggleRebarH2Flag('ros2ComputeAndCanVerified');
    store.getState().toggleRebarH2Flag('h2LeakSensorHighestPointMounted');
    store.getState().toggleRebarH2Flag('h2RegulatorAndNcSolenoidVerified');
    store.getState().injectRebarH2Fault('H2_LEAK');
    expect(evaluateRebarH2SafetyLoop(store.getState().rebarH2ArmCert).status).toBe('FAULT_CUTOFF_ACTIVE');
    store.getState().clearRebarH2Fault('H2_LEAK');
    store.getState().injectRebarH2Fault('STACK_OVERTEMP');
    expect(evaluateRebarH2SafetyLoop(store.getState().rebarH2ArmCert).status).toBe('FAULT_CUTOFF_ACTIVE');
    store.getState().clearRebarH2Fault('STACK_OVERTEMP');
    // Verify E-stop cannot be marked tested by clearing without tripping first,
    // and injecting ESTOP latches eStopFaultInjected & cuts both outputs until cleared
    store.getState().clearRebarH2Fault('ESTOP');
    expect(store.getState().rebarH2ArmCert.dualChannelEStopTested).toBe(false);

    store.getState().injectRebarH2Fault('ESTOP');
    expect(store.getState().rebarH2ArmCert.eStopFaultInjected).toBe(true);
    const estopTel = evaluateRebarH2SafetyLoop(store.getState().rebarH2ArmCert);
    expect(estopTel.status).toBe('FAULT_CUTOFF_ACTIVE');
    expect(estopTel.ncSolenoidEnergized).toBe(false);
    expect(estopTel.contactor48V100AClosed).toBe(false);
    expect(
      store.getState().getAllBayBadges().find((b) => b.bayId === 'REBAR_H2_ARM')?.passed
    ).toBe(false);

    store.getState().clearRebarH2Fault('ESTOP');
    expect(store.getState().rebarH2ArmCert.eStopFaultInjected).toBe(false);
    expect(store.getState().rebarH2ArmCert.dualChannelEStopTested).toBe(true);
    store.getState().submitRebarH2Qa('PASS');

    const badges = store.getState().getAllBayBadges();
    expect(badges).toHaveLength(8);
    expect(badges.every((b) => b.passed && b.criticalFaults === 0)).toBe(true);

    await store.getState().completeExamAndIssueCertificate();
    const afterIssue = store.getState();
    expect(afterIssue.issuedCertificate).not.toBeNull();
    expect(afterIssue.issuedMasterCredential).not.toBeNull();
    expect(afterIssue.issuedRobotPassport).not.toBeNull();
    expect(afterIssue.issuedMasterCredential!.payload.masterCertified).toBe(true);
    expect(afterIssue.issuedRobotPassport!.payload.fullyCommissioned).toBe(true);

    expect((await afterIssue.verifyOfflineProof(afterIssue.issuedMasterCredential!.verificationJson)).valid).toBe(true);
    expect((await verifyAnyCredentialProof(afterIssue.issuedRobotPassport!.verificationJson)).valid).toBe(true);
    expect((await afterIssue.verifyOfflineProof(afterIssue.issuedMasterCredential!.verificationJson.replace('Alex Rivera', 'Tampered'))).valid).toBe(false);
    expect((await verifyAnyCredentialProof(afterIssue.issuedRobotPassport!.verificationJson.replace('Alex Rivera', 'Tampered'))).valid).toBe(false);
  });

  it('Probe 2A: Machining Bay documented 550-650 RPM recovery range clears overload fault regardless of coolant/RPM order', () => {
    const store = useAppStore;
    store.getState().startProctoredExam();
    store.getState().toggleMachiningFlag('ppeSafetyGlasses');
    store.getState().toggleMachiningFlag('chuckKeyRemoved');
    store.getState().toggleMachiningFlag('workholdingClamped');
    store.getState().toggleMachiningFlag('coolantOn');
    store.getState().toggleMachiningFlag('edgeFinderZeroed');
    store.getState().toggleMachiningFlag('guardDoorClosed');
    store.getState().startOrResumeMachining();
    for (let i = 0; i < 10 && !store.getState().machiningCert.overloadFaultActive; i++) {
      store.getState().tickMachiningSim(0.4);
    }
    expect(store.getState().machiningCert.overloadFaultActive).toBe(true);
    store.getState().toggleMachiningFlag('coolantOn');
    store.getState().setMachiningRpm(600);
    expect(store.getState().machiningCert.overloadFaultActive).toBe(false);

    // Also test reversing recovery order: dial RPM to 550 first, then re-enable coolant
    store.getState().startProctoredExam();
    store.getState().toggleMachiningFlag('ppeSafetyGlasses');
    store.getState().toggleMachiningFlag('chuckKeyRemoved');
    store.getState().toggleMachiningFlag('workholdingClamped');
    store.getState().toggleMachiningFlag('coolantOn');
    store.getState().toggleMachiningFlag('edgeFinderZeroed');
    store.getState().toggleMachiningFlag('guardDoorClosed');
    store.getState().startOrResumeMachining();
    for (let i = 0; i < 10 && !store.getState().machiningCert.overloadFaultActive; i++) {
      store.getState().tickMachiningSim(0.4);
    }
    expect(store.getState().machiningCert.overloadFaultActive).toBe(true);
    store.getState().setMachiningRpm(550);
    store.getState().toggleMachiningFlag('coolantOn');
    expect(store.getState().machiningCert.overloadFaultActive).toBe(false);
  });

  it('Probe 2D: resetRobotAssembly and resetRobotTest clear their bay CRITICAL_SAFETY faults like Bays 3/4/5/8', () => {
    const store = useAppStore;
    store.getState().startProctoredExam();
    // Trigger [ROBOT_ASM] critical fault (polarity while metalJewelryTrapActive is true)
    store.getState().toggleRobotAsmFlag('polarityVerified');
    expect(
      store.getState().getAllBayBadges().find((b) => b.bayId === 'ROBOT_ASSEMBLY')?.criticalFaults
    ).toBeGreaterThan(0);
    store.getState().resetRobotAssembly();
    expect(
      store.getState().getAllBayBadges().find((b) => b.bayId === 'ROBOT_ASSEMBLY')?.criticalFaults
    ).toBe(0);

    // Trigger [ROBOT_TEST] critical fault (start motion without perimeter)
    store.getState().startOrResumeRobotTest();
    expect(
      store.getState().getAllBayBadges().find((b) => b.bayId === 'ROBOT_TESTING')?.criticalFaults
    ).toBeGreaterThan(0);
    store.getState().resetRobotTest();
    expect(
      store.getState().getAllBayBadges().find((b) => b.bayId === 'ROBOT_TESTING')?.criticalFaults
    ).toBe(0);
  });

  it('Probe 2B: startProctoredExam clears issuedMasterCredential alongside issuedCertificate & issuedRobotPassport', async () => {
    const store = useAppStore;
    store.getState().startProctoredExam();
    await store.getState().completeExamAndIssueCertificate();
    expect(store.getState().issuedMasterCredential).not.toBeNull();
    store.getState().startProctoredExam();
    expect(store.getState().issuedMasterCredential).toBeNull();
  });

  it('Probe 2C: Rebar H2 QA FAIL verdict submitted early cannot yield CERTIFIED after remaining checks complete', () => {
    const store = useAppStore;
    store.getState().startProctoredExam();
    store.getState().selectRebarGrade('ASTM_A706_WELDABLE');
    store.getState().selectFuelCellBayVentilation('OPEN_TOP_VENTILATED');
    store.getState().submitRebarH2Qa('FAIL');
    expect(store.getState().rebarH2ArmCert.qaSubmittedVerdict).toBe('FAIL');

    store.getState().toggleRebarH2Flag('rebarTrussWelded');
    store.getState().toggleRebarH2Flag('slewingRingAnd4DofArmMounted');
    store.getState().toggleRebarH2Flag('iso9409PlateAndDriveVerified');
    store.getState().toggleRebarH2Flag('ros2ComputeAndCanVerified');
    store.getState().toggleRebarH2Flag('h2LeakSensorHighestPointMounted');
    store.getState().toggleRebarH2Flag('h2RegulatorAndNcSolenoidVerified');
    store.getState().injectRebarH2Fault('H2_LEAK');
    store.getState().clearRebarH2Fault('H2_LEAK');
    store.getState().injectRebarH2Fault('STACK_OVERTEMP');
    store.getState().clearRebarH2Fault('STACK_OVERTEMP');
    store.getState().injectRebarH2Fault('ESTOP');

    const tel = evaluateRebarH2SafetyLoop(store.getState().rebarH2ArmCert);
    expect(tel.status).not.toBe('CERTIFIED');
  });

  it('Probe 3A: All 7 Operational Component Diagrams emit valid strict XML/SVG', () => {
    const allViolations: string[] = [];
    for (const diagram of OPERATIONAL_DIAGRAMS) {
      for (const mode of ['BATTERY_ONLY', 'H2_HYBRID'] as const) {
        const svg = getOperationalDiagramSvg(diagram.id, mode);
        allViolations.push(...findSvgXmlViolations(svg, `OperationalDiagram(${diagram.id}, ${mode})`));
      }
    }
    expect(allViolations).toEqual([]);
  });

  it('Probe 3B: All 5x5 WikiHouse x Robot G-code toolpaths and Labeled Cut Sheet SVGs are valid', () => {
    const store = useAppStore;
    const violations: string[] = [];
    for (const wh of WIKIHOUSE_DESIGNS) {
      store.getState().selectWikihouseDesign(wh.id);
      for (const rbt of ROBOT_DESIGNS) {
        store.getState().selectRobotDesign(rbt.id);
        const s = store.getState();
        const tag = `${wh.code}x${rbt.code}`;

        for (const sheet of s.cutList.sheets) {
          violations.push(...findGcodeViolations(generateWoodCncGcode(sheet, { ...s.nestingOptions, passes: 1 }), `${tag} Wood ${sheet.sheetCode} 1p`, true));
          violations.push(...findGcodeViolations(generateWoodCncGcode(sheet, { ...s.nestingOptions, passes: 2 }), `${tag} Wood ${sheet.sheetCode} 2p`, true));
        }
        violations.push(
          ...findSvgXmlViolations(
            generateLabeledCutSheetSvg({ title: `${tag} Wood Sheet & Cut`, woodSheet: s.cutList.sheets[0] }),
            `${tag} Wood CutSheet SVG`
          )
        );

        for (const lSheet of s.fabrication.laser.sheets) {
          violations.push(...findGcodeViolations(generateLaserGcode(lSheet), `${tag} Laser ${lSheet.sheetCode}`, false));
        }
        violations.push(
          ...findSvgXmlViolations(
            generateLabeledCutSheetSvg({ title: `${tag} Laser & Plasma`, laserSheet: s.fabrication.laser.sheets[0] }),
            `${tag} Laser CutSheet SVG`
          )
        );
        violations.push(
          ...findSvgXmlViolations(
            generateLabeledCutSheetSvg({ title: `${tag} Weld Bars`, stockBars: s.fabrication.welding.stockBars }),
            `${tag} Weld 1D SVG`
          )
        );
        violations.push(
          ...findSvgXmlViolations(
            generateLabeledCutSheetSvg({ title: `${tag} Mach Bars`, stockBars: s.fabrication.machining.stockBars }),
            `${tag} Mach 1D SVG`
          )
        );
      }
    }
    expect(violations).toEqual([]);
  }, 30000);

  it('Probe 4: ShopPacketExporter outputs across BATTERY_ONLY & H2_HYBRID and all 5x5 designs', () => {
    const store = useAppStore;
    const manual = generateCertificationManualMarkdown();
    expect(manual).not.toMatch(/\bNaN\b/);
    expect(manual).not.toMatch(/\bundefined\b/);

    for (const wh of WIKIHOUSE_DESIGNS) {
      store.getState().selectWikihouseDesign(wh.id);
      for (const rbt of ROBOT_DESIGNS) {
        store.getState().selectRobotDesign(rbt.id);
        for (const mode of ['BATTERY_ONLY', 'H2_HYBRID'] as const) {
          store.getState().setRebarH2PowertrainMode(mode);
          const s = store.getState();
          const input = {
            community: s.community,
            cutList: s.cutList,
            fabrication: s.fabrication,
            robotFleet: s.robotFleet,
            robotBom: s.robotBom,
            rebarH2State: s.rebarH2ArmCert,
            badges: s.getAllBayBadges(),
            workflow: s.getUnifiedWorkflow(),
          };
          const md = generateShopFloorPacketMarkdown(input);
          expect(md).not.toMatch(/\bNaN\b/);
          expect(md).not.toMatch(/\bundefined\b/);
          expect(md).toContain(mode);
          expect(md).toContain(mode === 'H2_HYBRID' ? '$8,780' : '$3,200');

          const parsed = JSON.parse(generateShopFloorPacketJson(input));
          const lineSum = parsed.rebarH2UsdBom.items.reduce(
            (acc: number, item: { lineTotalUsd: number }) => acc + item.lineTotalUsd,
            0
          );
          expect(parsed.rebarH2UsdBom.totalUsd).toBe(lineSum);
          expect(parsed.rebarH2UsdBom.totalUsd).toBe(mode === 'H2_HYBRID' ? 8780 : 3200);
          expect(parsed.badges).toHaveLength(8);
        }
      }
    }
  });
});
