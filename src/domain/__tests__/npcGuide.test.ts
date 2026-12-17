import { describe, expect, it } from 'vitest';
import {
  countBayCriticalFaults,
  getCertificateInstructorGuidance,
  getCommunityInstructorGuidance,
  getCutListInstructorGuidance,
  getFacilityInstructorGuidance,
  getLaserInstructorGuidance,
  getMachiningInstructorGuidance,
  getWeldingInstructorGuidance,
  getWoodCncInstructorGuidance,
  getZoningInstructorGuidance,
  type WoodCncInstructorInput,
} from '../instructor/npcGuide';
import type { AuditEvent } from '../certification/certificationSchema';
import { issueVerifiableCertificate } from '../certification/certificateGenerator';
import {
  DEFAULT_MAKERSPACE_CONFIG,
  evaluateMakerspaceFacility,
} from '../makerspace/facilityEngine';
import {
  issueMasterMakerspaceCredential,
  scoreLaserBay,
  scoreMachiningBay,
  scoreWeldingBay,
  scoreZoningBay,
  type BayBadgeScore,
  type LaserCertState,
  type MachiningCertState,
  type WeldingCertState,
  type ZoningCertState,
} from '../makerspace/makerspaceCertification';
import { deriveMultiProcessFabrication } from '../makerspace/multiProcessDeriver';
import { deriveCommunityCutList } from '../nesting/cutListPipeline';
import { DEFAULT_NESTING_OPTIONS } from '../skylark/catalog';
import { COMMUNITY_PRESETS } from '../skylark/presets';

function makeWoodCncInput(
  overrides: Partial<WoodCncInstructorInput> = {}
): WoodCncInstructorInput {
  return {
    certMode: 'TRAINING',
    activeModule: 'M1_SETUP',
    activeSheetCode: 'SH-001',
    ppeGlasses: false,
    ppeEarmuffs: false,
    ppeDustMask: false,
    ppeLooseGlovesTrap: false,
    spoilboardFlycutVerified: false,
    vacuumPumpOn: false,
    vacuumZones: [false, false, false, false],
    installedBit: 'NONE',
    colletTorqued: false,
    machineHomed: false,
    xyzZeroed: false,
    eStopLatched: false,
    eStopTested: false,
    auditedLayersCount: 0,
    fixedCamDefectsCount: 0,
    spindleRunning: false,
    cutPaused: false,
    cutProgress: 0,
    vacuumLeakFaultActive: false,
    vacuumFaultHandledSafely: false,
    chatterFaultActive: false,
    chatterFaultHandledSafely: false,
    cutCompleted: false,
    caliperSampleMm: 18.25,
    caliperSubmittedVerdict: null,
    caliperQaSubmittedCorrectly: false,
    examModeCompleted: false,
    scoreTotal: 0,
    criticalSafetyCount: 0,
    ...overrides,
  };
}

function makeWoodCncM1Ready(
  overrides: Partial<WoodCncInstructorInput> = {}
): WoodCncInstructorInput {
  return makeWoodCncInput({
    ppeGlasses: true,
    ppeEarmuffs: true,
    ppeDustMask: true,
    spoilboardFlycutVerified: true,
    vacuumPumpOn: true,
    vacuumZones: [true, true, true, true],
    installedBit: 'BIT_12_5MM_COMPRESSION',
    colletTorqued: true,
    machineHomed: true,
    xyzZeroed: true,
    eStopTested: true,
    ...overrides,
  });
}

function makeZoningState(
  overrides: Partial<ZoningCertState> = {}
): ZoningCertState {
  return {
    checkedHotWorkWall: false,
    checkedDustSparkIsolation: false,
    checkedPowerHeadroom: false,
    checkedFireAndEyewash: false,
    checkedMainLoto: false,
    ...overrides,
  };
}

function makeWeldingState(
  overrides: Partial<WeldingCertState> = {}
): WeldingCertState {
  return {
    ppeHelmet: false,
    ppeLeatherJacket: false,
    ppeWeldingGloves: false,
    curtainClosed: false,
    woodDustClearChecked: false,
    groundClampAttached: false,
    gasCylinderOpen: false,
    gasFlowLMin: 16,
    voltageV: 20.5,
    wireFeedMMin: 7.5,
    arcRunning: false,
    progress: 0,
    gasLeakFaultActive: false,
    burnThroughFaultActive: false,
    gasFaultTriggered: false,
    burnFaultTriggered: false,
    gasFaultHandled: false,
    burnFaultHandled: false,
    weldCompleted: false,
    filletGaugeMm: 4.6,
    qaSubmittedVerdict: null,
    qaCorrect: false,
    ...overrides,
  };
}

function makeLaserState(
  overrides: Partial<LaserCertState> = {}
): LaserCertState {
  return {
    ppeLaserGoggles: false,
    materialSelected: 'PVC_VINYL_TRAP',
    rejectedPvcHazard: false,
    fumeExtractorOn: false,
    assistGasOn: false,
    focusCalibrated: false,
    lidClosed: false,
    eStopLatched: false,
    laserRunning: false,
    progress: 0,
    flareFaultActive: false,
    flareFaultTriggered: false,
    flareFaultHandled: false,
    cutCompleted: false,
    kerfMeasuredMm: 0.19,
    qaSubmittedVerdict: null,
    qaCorrect: false,
    ...overrides,
  };
}

function makeMachiningState(
  overrides: Partial<MachiningCertState> = {}
): MachiningCertState {
  return {
    ppeSafetyGlasses: false,
    ppeLooseGlovesTrap: false,
    chuckKeyRemoved: false,
    workholdingClamped: false,
    coolantOn: false,
    edgeFinderZeroed: false,
    guardDoorClosed: false,
    spindleRpm: 880,
    spindleRunning: false,
    progress: 0,
    overloadFaultActive: false,
    overloadFaultTriggered: false,
    overloadFaultHandled: false,
    cutCompleted: false,
    micrometerMm: 20.09,
    qaSubmittedVerdict: null,
    qaCorrect: false,
    ...overrides,
  };
}

describe('Procedural Instructor NPC Guidance Engine', () => {
  it('filters bay-specific CRITICAL_SAFETY audit events via countBayCriticalFaults', () => {
    const log: AuditEvent[] = [
      { id: '1', timestampIso: '2026-01-01T00:00:00Z', module: 'M1_SETUP', severity: 'CRITICAL_SAFETY', message: 'Wood loose gloves trap' },
      { id: '2', timestampIso: '2026-01-01T00:00:01Z', module: 'M1_SETUP', severity: 'WARNING', message: '[ZONING] minor warning' },
      { id: '3', timestampIso: '2026-01-01T00:00:02Z', module: 'M1_SETUP', severity: 'CRITICAL_SAFETY', message: '[ZONING] NFPA violation' },
      { id: '4', timestampIso: '2026-01-01T00:00:03Z', module: 'M3_LIVE_CUT', severity: 'CRITICAL_SAFETY', message: '[WELD] gas loss ignored' },
      { id: '5', timestampIso: '2026-01-01T00:00:04Z', module: 'M3_LIVE_CUT', severity: 'CRITICAL_SAFETY', message: '[WELD] second fault' },
      { id: '6', timestampIso: '2026-01-01T00:00:05Z', module: 'M3_LIVE_CUT', severity: 'CRITICAL_SAFETY', message: '[LASER] PVC cut attempted' },
      { id: '7', timestampIso: '2026-01-01T00:00:06Z', module: 'M3_LIVE_CUT', severity: 'CRITICAL_SAFETY', message: '[MACH] chuck key left in' },
    ];

    expect(countBayCriticalFaults(log, 'WOOD_CNC')).toBe(1);
    expect(countBayCriticalFaults(log, 'ZONING_SAFETY')).toBe(1);
    expect(countBayCriticalFaults(log, 'WELDING')).toBe(2);
    expect(countBayCriticalFaults(log, 'LASER')).toBe(1);
    expect(countBayCriticalFaults(log, 'MACHINING')).toBe(1);
  });

  describe('Stage 04 Bay 1: WOOD_CNC', () => {
    it('syncs TRAINING vs EXAM prefix and progresses cleanly across Steps 1–8', () => {
      // Step 1: PPE
      const s1Train = getWoodCncInstructorGuidance(makeWoodCncInput({ certMode: 'TRAINING' }));
      expect(s1Train.stationId).toBe('WOOD_CNC');
      expect(s1Train.stepNumber).toBe(1);
      expect(s1Train.totalSteps).toBe(8);
      expect(s1Train.tone).toBe('GUIDE');
      expect(s1Train.phaseLabel.startsWith('TRAINING ·')).toBe(true);

      const s1Exam = getWoodCncInstructorGuidance(makeWoodCncInput({ certMode: 'EXAM' }));
      expect(s1Exam.phaseLabel.startsWith('EXAM ·')).toBe(true);

      // Step 2: Vacuum Hold-Down
      const s2 = getWoodCncInstructorGuidance(
        makeWoodCncInput({ ppeGlasses: true, ppeEarmuffs: true, ppeDustMask: true })
      );
      expect(s2.stepNumber).toBe(2);
      expect(s2.tone).toBe('GUIDE');

      // Step 3: Invalid bit warning even when colletTorqued === true
      const s3Invalid = getWoodCncInstructorGuidance(
        makeWoodCncInput({
          ppeGlasses: true,
          ppeEarmuffs: true,
          ppeDustMask: true,
          spoilboardFlycutVerified: true,
          vacuumPumpOn: true,
          vacuumZones: [true, true, true, true],
          installedBit: 'BIT_60DEG_VBIT',
          colletTorqued: true,
        })
      );
      expect(s3Invalid.stepNumber).toBe(3);
      expect(s3Invalid.tone).toBe('CAUTION');
      expect(s3Invalid.headline).toContain('UNAPPROVED BIT');

      // Step 3: Valid bit awaiting torque
      const s3Valid = getWoodCncInstructorGuidance(
        makeWoodCncInput({
          ppeGlasses: true,
          ppeEarmuffs: true,
          ppeDustMask: true,
          spoilboardFlycutVerified: true,
          vacuumPumpOn: true,
          vacuumZones: [true, true, true, true],
          installedBit: 'BIT_9_5MM_COMPRESSION',
          colletTorqued: false,
        })
      );
      expect(s3Valid.stepNumber).toBe(3);
      expect(s3Valid.tone).toBe('GUIDE');

      // Step 4: Datum & E-STOP
      const s4 = getWoodCncInstructorGuidance(
        makeWoodCncInput({
          ppeGlasses: true,
          ppeEarmuffs: true,
          ppeDustMask: true,
          spoilboardFlycutVerified: true,
          vacuumPumpOn: true,
          vacuumZones: [true, true, true, true],
          installedBit: 'BIT_9_5MM_COMPRESSION',
          colletTorqued: true,
        })
      );
      expect(s4.stepNumber).toBe(4);
      expect(s4.tone).toBe('GUIDE');

      // Step 5: M2 CAM & DXF Audit
      const s5 = getWoodCncInstructorGuidance(
        makeWoodCncM1Ready({ activeModule: 'M2_CAM_AUDIT', auditedLayersCount: 3, fixedCamDefectsCount: 2 })
      );
      expect(s5.stepNumber).toBe(5);
      expect(s5.headline).toContain('3/7');
      expect(s5.headline).toContain('2/4');
      expect(s5.dialogue).toContain('dog-bone');

      // Step 6: M3 ready (cutProgress === 0), running, and paused resume
      const s6Ready = getWoodCncInstructorGuidance(
        makeWoodCncM1Ready({ activeModule: 'M3_LIVE_CUT', auditedLayersCount: 7, fixedCamDefectsCount: 4, cutProgress: 0 })
      );
      expect(s6Ready.stepNumber).toBe(6);
      expect(s6Ready.headline).toContain('START CNC CYCLE');

      const s6Running = getWoodCncInstructorGuidance(
        makeWoodCncM1Ready({
          activeModule: 'M3_LIVE_CUT',
          auditedLayersCount: 7,
          fixedCamDefectsCount: 4,
          spindleRunning: true,
          cutProgress: 0.42,
        })
      );
      expect(s6Running.stepNumber).toBe(6);
      expect(s6Running.headline).toContain('42%');

      const s6Paused = getWoodCncInstructorGuidance(
        makeWoodCncM1Ready({
          activeModule: 'M3_LIVE_CUT',
          auditedLayersCount: 7,
          fixedCamDefectsCount: 4,
          spindleRunning: false,
          cutPaused: true,
          cutProgress: 0.55,
        })
      );
      expect(s6Paused.stepNumber).toBe(6);
      expect(s6Paused.headline).toContain('RESUME CNC CUT');
      expect(s6Paused.headline).toContain('55%');

      // Step 7: Caliper QA mismatch vs prompt
      const s7Mismatch = getWoodCncInstructorGuidance(
        makeWoodCncM1Ready({
          activeModule: 'M3_LIVE_CUT',
          auditedLayersCount: 7,
          fixedCamDefectsCount: 4,
          cutCompleted: true,
          caliperSampleMm: 18.8,
          caliperSubmittedVerdict: 'PASS',
          caliperQaSubmittedCorrectly: false,
        })
      );
      expect(s7Mismatch.stepNumber).toBe(7);
      expect(s7Mismatch.tone).toBe('CAUTION');
      expect(s7Mismatch.headline).toContain('CALIPER QA MISMATCH');

      // Step 8: Sign-off -> Celebrate
      const s8Celebrate = getWoodCncInstructorGuidance(
        makeWoodCncM1Ready({
          activeModule: 'M4_EXAM',
          auditedLayersCount: 7,
          fixedCamDefectsCount: 4,
          cutCompleted: true,
          caliperQaSubmittedCorrectly: true,
          examModeCompleted: true,
          scoreTotal: 96,
          criticalSafetyCount: 0,
        })
      );
      expect(s8Celebrate.stepNumber).toBe(8);
      expect(s8Celebrate.tone).toBe('CELEBRATE');
      expect(s8Celebrate.activeTrapOrFault).toBeNull();
    });

    it('handles traps, live faults, pre-flight guard, and critical safety gate', () => {
      // Loose gloves trap
      const gloves = getWoodCncInstructorGuidance(
        makeWoodCncM1Ready({ ppeLooseGlovesTrap: true })
      );
      expect(gloves.tone).toBe('ALERT');
      expect(gloves.activeTrapOrFault).toBe('ENTANGLEMENT_TRAP');

      // Vacuum leak while spindle running vs stopped
      const vacRunning = getWoodCncInstructorGuidance(
        makeWoodCncM1Ready({
          activeModule: 'M3_LIVE_CUT',
          vacuumLeakFaultActive: true,
          spindleRunning: true,
        })
      );
      expect(vacRunning.tone).toBe('ALERT');
      expect(vacRunning.activeTrapOrFault).toBe('VACUUM_DROP');
      expect(vacRunning.headline).toContain('E-STOP');

      const vacStopped = getWoodCncInstructorGuidance(
        makeWoodCncM1Ready({
          activeModule: 'M3_LIVE_CUT',
          vacuumLeakFaultActive: true,
          spindleRunning: false,
        })
      );
      expect(vacStopped.tone).toBe('ALERT');
      expect(vacStopped.activeTrapOrFault).toBe('VACUUM_DROP');
      expect(vacStopped.headline).toContain('SEAL VACUUM GASKET');

      // Spindle chatter fault
      const chatter = getWoodCncInstructorGuidance(
        makeWoodCncM1Ready({ activeModule: 'M3_LIVE_CUT', chatterFaultActive: true })
      );
      expect(chatter.tone).toBe('CAUTION');
      expect(chatter.activeTrapOrFault).toBe('SPINDLE_CHATTER');
      expect(chatter.checklistHint).toContain('60–80%');

      // E-STOP latched
      const estop = getWoodCncInstructorGuidance(
        makeWoodCncM1Ready({ eStopLatched: true })
      );
      expect(estop.tone).toBe('CAUTION');
      expect(estop.activeTrapOrFault).toBe('ESTOP_LATCHED');

      // M3_LIVE_CUT pre-flight guard when M1 incomplete
      const preflightBlocked = getWoodCncInstructorGuidance(
        makeWoodCncInput({ activeModule: 'M3_LIVE_CUT', cutCompleted: false })
      );
      expect(preflightBlocked.tone).toBe('CAUTION');
      expect(preflightBlocked.activeTrapOrFault).toBe('PREFLIGHT_INCOMPLETE');
      expect(preflightBlocked.stepNumber).toBe(1);

      // criticalSafetyCount > 0 blocks CELEBRATE
      const blockedByFault = getWoodCncInstructorGuidance(
        makeWoodCncM1Ready({
          activeModule: 'M4_EXAM',
          cutCompleted: true,
          caliperQaSubmittedCorrectly: true,
          examModeCompleted: true,
          scoreTotal: 95,
          criticalSafetyCount: 1,
        })
      );
      expect(blockedByFault.tone).toBe('CAUTION');
      expect(blockedByFault.activeTrapOrFault).toBe('CRITICAL_SAFETY_RECORDED');
    });
  });

  describe('Stage 04 Bay 2: ZONING_SAFETY', () => {
    it('surfaces critical facility violations before sequential checks', () => {
      const nfpaBom = evaluateMakerspaceFacility({
        ...DEFAULT_MAKERSPACE_CONFIG,
        fireRatedHotWorkWall: false,
        bays: DEFAULT_MAKERSPACE_CONFIG.bays.map((b) =>
          b.bayId === 'WELDING' ? { ...b, xM: 2.0 } : b
        ),
      });
      const nfpa = getZoningInstructorGuidance({
        zoningCert: makeZoningState(),
        facilityBom: nfpaBom,
        criticalFaults: 0,
      });
      expect(nfpa.tone).toBe('ALERT');
      expect(nfpa.activeTrapOrFault).toBe('NFPA_51B_HOTWORK_VIOLATION');

      const dustBom = evaluateMakerspaceFacility({
        ...DEFAULT_MAKERSPACE_CONFIG,
        separateDustAndSparkDucts: false,
      });
      const dust = getZoningInstructorGuidance({
        zoningCert: makeZoningState(),
        facilityBom: dustBom,
        criticalFaults: 0,
      });
      expect(dust.tone).toBe('ALERT');
      expect(dust.activeTrapOrFault).toBe('COMBUSTIBLE_DUST_EXPLOSION');

      const powerBom = evaluateMakerspaceFacility({
        ...DEFAULT_MAKERSPACE_CONFIG,
        mainSupplyKva: 32,
      });
      const power = getZoningInstructorGuidance({
        zoningCert: makeZoningState(),
        facilityBom: powerBom,
        criticalFaults: 0,
      });
      expect(power.tone).toBe('ALERT');
      expect(power.activeTrapOrFault).toBe('THREE_PHASE_OVERLOAD');
    });

    it('progresses sequentially 1–5, triggers deterministic NO_FIRE_SUPPRESSION at Step 4, and blocks CELEBRATE on criticalFaults', () => {
      const cleanBom = evaluateMakerspaceFacility(DEFAULT_MAKERSPACE_CONFIG);

      expect(
        getZoningInstructorGuidance({ zoningCert: makeZoningState(), facilityBom: cleanBom, criticalFaults: 0 }).stepNumber
      ).toBe(1);
      expect(
        getZoningInstructorGuidance({
          zoningCert: makeZoningState({ checkedHotWorkWall: true }),
          facilityBom: cleanBom,
          criticalFaults: 0,
        }).stepNumber
      ).toBe(2);
      expect(
        getZoningInstructorGuidance({
          zoningCert: makeZoningState({ checkedHotWorkWall: true, checkedDustSparkIsolation: true }),
          facilityBom: cleanBom,
          criticalFaults: 0,
        }).stepNumber
      ).toBe(3);

      // Step 4 with NO_FIRE_SUPPRESSION warning in facilityBom
      const noFireBom = evaluateMakerspaceFacility({
        ...DEFAULT_MAKERSPACE_CONFIG,
        fireSuppressionSystem: false,
      });
      expect(noFireBom.facilityReadyForCertification).toBe(true);
      const step4Caution = getZoningInstructorGuidance({
        zoningCert: makeZoningState({
          checkedHotWorkWall: true,
          checkedDustSparkIsolation: true,
          checkedPowerHeadroom: true,
        }),
        facilityBom: noFireBom,
        criticalFaults: 0,
      });
      expect(step4Caution.stepNumber).toBe(4);
      expect(step4Caution.tone).toBe('CAUTION');
      expect(step4Caution.activeTrapOrFault).toBe('NO_FIRE_SUPPRESSION');

      // Step 5
      expect(
        getZoningInstructorGuidance({
          zoningCert: makeZoningState({
            checkedHotWorkWall: true,
            checkedDustSparkIsolation: true,
            checkedPowerHeadroom: true,
            checkedFireAndEyewash: true,
          }),
          facilityBom: cleanBom,
          criticalFaults: 0,
        }).stepNumber
      ).toBe(5);

      // Step 6: criticalFaults > 0 blocks CELEBRATE
      const allChecked = makeZoningState({
        checkedHotWorkWall: true,
        checkedDustSparkIsolation: true,
        checkedPowerHeadroom: true,
        checkedFireAndEyewash: true,
        checkedMainLoto: true,
      });
      const blocked = getZoningInstructorGuidance({
        zoningCert: allChecked,
        facilityBom: cleanBom,
        criticalFaults: 1,
      });
      expect(blocked.stepNumber).toBe(6);
      expect(blocked.tone).toBe('CAUTION');
      expect(blocked.activeTrapOrFault).toBe('CRITICAL_SAFETY_RECORDED');

      const passed = getZoningInstructorGuidance({
        zoningCert: allChecked,
        facilityBom: cleanBom,
        criticalFaults: 0,
      });
      expect(passed.stepNumber).toBe(6);
      expect(passed.tone).toBe('CELEBRATE');
      expect(passed.activeTrapOrFault).toBeNull();
    });
  });

  describe('Stage 04 Bay 3: WELDING', () => {
    it('handles gas-loss running vs halted, burn-through spike, steps 1–5, undersized 4.6 mm rejection, and criticalFaults gate', () => {
      const gasRunning = getWeldingInstructorGuidance({
        weldingCert: makeWeldingState({ gasLeakFaultActive: true, arcRunning: true }),
        criticalFaults: 0,
      });
      expect(gasRunning.tone).toBe('ALERT');
      expect(gasRunning.activeTrapOrFault).toBe('GAS_LOSS_POROSITY');
      expect(gasRunning.headline).toContain('HALT ARC');

      const gasHalted = getWeldingInstructorGuidance({
        weldingCert: makeWeldingState({ gasLeakFaultActive: true, arcRunning: false }),
        criticalFaults: 0,
      });
      expect(gasHalted.tone).toBe('ALERT');
      expect(gasHalted.activeTrapOrFault).toBe('GAS_LOSS_POROSITY');
      expect(gasHalted.checklistHint).toContain('16 L/min');

      const burn = getWeldingInstructorGuidance({
        weldingCert: makeWeldingState({ burnThroughFaultActive: true, voltageV: 25.4 }),
        criticalFaults: 0,
      });
      expect(burn.tone).toBe('CAUTION');
      expect(burn.activeTrapOrFault).toBe('ARC_BURN_THROUGH');
      expect(burn.checklistHint).toContain('19.0–21.5 V');

      // Sequential Steps 1–5
      expect(getWeldingInstructorGuidance({ weldingCert: makeWeldingState(), criticalFaults: 0 }).stepNumber).toBe(1);
      expect(
        getWeldingInstructorGuidance({
          weldingCert: makeWeldingState({ ppeHelmet: true, ppeLeatherJacket: true, ppeWeldingGloves: true }),
          criticalFaults: 0,
        }).stepNumber
      ).toBe(2);
      expect(
        getWeldingInstructorGuidance({
          weldingCert: makeWeldingState({
            ppeHelmet: true,
            ppeLeatherJacket: true,
            ppeWeldingGloves: true,
            curtainClosed: true,
            woodDustClearChecked: true,
          }),
          criticalFaults: 0,
        }).stepNumber
      ).toBe(3);

      const readyWeld = makeWeldingState({
        ppeHelmet: true,
        ppeLeatherJacket: true,
        ppeWeldingGloves: true,
        curtainClosed: true,
        woodDustClearChecked: true,
        groundClampAttached: true,
        gasCylinderOpen: true,
      });
      expect(getWeldingInstructorGuidance({ weldingCert: readyWeld, criticalFaults: 0 }).stepNumber).toBe(4);

      // Step 5: undersized 4.6 mm accepted -> CAUTION rejection prompt
      const qaWrong = getWeldingInstructorGuidance({
        weldingCert: {
          ...readyWeld,
          weldCompleted: true,
          gasFaultHandled: true,
          burnFaultHandled: true,
          filletGaugeMm: 4.6,
          qaSubmittedVerdict: 'PASS',
          qaCorrect: false,
        },
        criticalFaults: 0,
      });
      expect(qaWrong.stepNumber).toBe(5);
      expect(qaWrong.tone).toBe('CAUTION');
      expect(qaWrong.headline).toContain('4.6 MM');

      const qaPassed = {
        ...readyWeld,
        weldCompleted: true,
        gasFaultHandled: true,
        burnFaultHandled: true,
        filletGaugeMm: 4.6,
        qaSubmittedVerdict: 'FAIL' as const,
        qaCorrect: true,
      };
      expect(getWeldingInstructorGuidance({ weldingCert: qaPassed, criticalFaults: 1 }).activeTrapOrFault).toBe(
        'CRITICAL_SAFETY_RECORDED'
      );
      expect(getWeldingInstructorGuidance({ weldingCert: qaPassed, criticalFaults: 0 }).tone).toBe('CELEBRATE');
    });
  });

  describe('Stage 04 Bay 4: LASER', () => {
    it('handles flare-up running vs halted, PVC_VINYL_TRAP, eStopLatched, steps 2–4, QA mismatch, and criticalFaults gate', () => {
      const flareRunning = getLaserInstructorGuidance({
        laserCert: makeLaserState({ materialSelected: 'MILD_STEEL_4MM', flareFaultActive: true, laserRunning: true }),
        criticalFaults: 0,
      });
      expect(flareRunning.tone).toBe('ALERT');
      expect(flareRunning.activeTrapOrFault).toBe('LASER_FLARE_UP');
      expect(flareRunning.headline).toContain('E-STOP');

      const flareStopped = getLaserInstructorGuidance({
        laserCert: makeLaserState({ materialSelected: 'MILD_STEEL_4MM', flareFaultActive: true, laserRunning: false }),
        criticalFaults: 0,
      });
      expect(flareStopped.tone).toBe('ALERT');
      expect(flareStopped.activeTrapOrFault).toBe('LASER_FLARE_UP');
      expect(flareStopped.checklistHint).toContain('Clear Flare-Up');

      // PVC Vinyl Trap
      const pvc = getLaserInstructorGuidance({
        laserCert: makeLaserState({ materialSelected: 'PVC_VINYL_TRAP' }),
        criticalFaults: 0,
      });
      expect(pvc.stepNumber).toBe(1);
      expect(pvc.tone).toBe('ALERT');
      expect(pvc.activeTrapOrFault).toBe('TOXIC_PVC_TRAP');
      expect(pvc.dialogue).toContain('HCl');

      // E-Stop latched
      const estop = getLaserInstructorGuidance({
        laserCert: makeLaserState({ materialSelected: 'MILD_STEEL_4MM', eStopLatched: true }),
        criticalFaults: 0,
      });
      expect(estop.tone).toBe('CAUTION');
      expect(estop.activeTrapOrFault).toBe('LASER_ESTOP_LATCHED');

      // Steps 2–4
      expect(
        getLaserInstructorGuidance({
          laserCert: makeLaserState({ materialSelected: 'MILD_STEEL_4MM' }),
          criticalFaults: 0,
        }).stepNumber
      ).toBe(2);

      const readyLaser = makeLaserState({
        materialSelected: 'MILD_STEEL_4MM',
        rejectedPvcHazard: true,
        ppeLaserGoggles: true,
        fumeExtractorOn: true,
        assistGasOn: true,
        focusCalibrated: true,
        lidClosed: true,
      });
      const step3 = getLaserInstructorGuidance({
        laserCert: readyLaser,
        activeSheetCode: 'LSR-01-STL4',
        criticalFaults: 0,
      });
      expect(step3.stepNumber).toBe(3);
      expect(step3.headline).toContain('LSR-01-STL4');

      // Step 4 mismatch vs pass
      const mismatch = getLaserInstructorGuidance({
        laserCert: {
          ...readyLaser,
          cutCompleted: true,
          flareFaultHandled: true,
          kerfMeasuredMm: 0.19,
          qaSubmittedVerdict: 'FAIL',
          qaCorrect: false,
        },
        criticalFaults: 0,
      });
      expect(mismatch.stepNumber).toBe(4);
      expect(mismatch.tone).toBe('CAUTION');

      const passedLaser = {
        ...readyLaser,
        cutCompleted: true,
        flareFaultHandled: true,
        qaSubmittedVerdict: 'PASS' as const,
        qaCorrect: true,
      };
      expect(getLaserInstructorGuidance({ laserCert: passedLaser, criticalFaults: 2 }).activeTrapOrFault).toBe(
        'CRITICAL_SAFETY_RECORDED'
      );
      expect(getLaserInstructorGuidance({ laserCert: passedLaser, criticalFaults: 0 }).tone).toBe('CELEBRATE');
    });
  });

  describe('Stage 04 Bay 5: MACHINING', () => {
    it('handles overloadFaultActive, loose gloves, chuck key seated, steps 1–4, 20.09 mm QA rejection, and criticalFaults gate', () => {
      const overloadNoCoolant = getMachiningInstructorGuidance({
        machiningCert: makeMachiningState({ overloadFaultActive: true, coolantOn: false, spindleRpm: 1650 }),
        criticalFaults: 0,
      });
      expect(overloadNoCoolant.tone).toBe('ALERT');
      expect(overloadNoCoolant.activeTrapOrFault).toBe('COOLANT_OVERLOAD');
      expect(overloadNoCoolant.checklistHint).toContain('Flood Coolant ON first');
      expect(overloadNoCoolant.checklistHint).toContain('450–550 RPM');
      expect(overloadNoCoolant.checklistHint).toContain('nudge');

      const overloadCoolantOn = getMachiningInstructorGuidance({
        machiningCert: makeMachiningState({ overloadFaultActive: true, coolantOn: true, spindleRpm: 500 }),
        criticalFaults: 0,
      });
      expect(overloadCoolantOn.checklistHint).toContain('<= 595 RPM');

      const gloves = getMachiningInstructorGuidance({
        machiningCert: makeMachiningState({ ppeLooseGlovesTrap: true }),
        criticalFaults: 0,
      });
      expect(gloves.tone).toBe('ALERT');
      expect(gloves.activeTrapOrFault).toBe('ENTANGLEMENT_TRAP');

      const chuckKey = getMachiningInstructorGuidance({
        machiningCert: makeMachiningState({ chuckKeyRemoved: false }),
        criticalFaults: 0,
      });
      expect(chuckKey.tone).toBe('ALERT');
      expect(chuckKey.activeTrapOrFault).toBe('CHUCK_KEY_SEATED');

      // Sequential Steps 1–4
      expect(
        getMachiningInstructorGuidance({
          machiningCert: makeMachiningState({ chuckKeyRemoved: true }),
          criticalFaults: 0,
        }).stepNumber
      ).toBe(1);

      expect(
        getMachiningInstructorGuidance({
          machiningCert: makeMachiningState({
            chuckKeyRemoved: true,
            ppeSafetyGlasses: true,
            workholdingClamped: true,
            guardDoorClosed: true,
          }),
          criticalFaults: 0,
        }).stepNumber
      ).toBe(2);

      // Step 3: RPM out of optimal 440–1070 band -> CAUTION
      const rpmOutOfBand = getMachiningInstructorGuidance({
        machiningCert: makeMachiningState({
          chuckKeyRemoved: true,
          ppeSafetyGlasses: true,
          workholdingClamped: true,
          guardDoorClosed: true,
          coolantOn: true,
          edgeFinderZeroed: true,
          spindleRpm: 1400,
        }),
        criticalFaults: 0,
      });
      expect(rpmOutOfBand.stepNumber).toBe(3);
      expect(rpmOutOfBand.tone).toBe('CAUTION');

      const readyMach = makeMachiningState({
        chuckKeyRemoved: true,
        ppeSafetyGlasses: true,
        workholdingClamped: true,
        guardDoorClosed: true,
        coolantOn: true,
        edgeFinderZeroed: true,
        spindleRpm: 880,
      });
      expect(getMachiningInstructorGuidance({ machiningCert: readyMach, criticalFaults: 0 }).stepNumber).toBe(3);

      // Step 4: 20.09 mm oversize QA rejection
      const qaWrong = getMachiningInstructorGuidance({
        machiningCert: {
          ...readyMach,
          cutCompleted: true,
          overloadFaultHandled: true,
          micrometerMm: 20.09,
          qaSubmittedVerdict: 'PASS',
          qaCorrect: false,
        },
        criticalFaults: 0,
      });
      expect(qaWrong.stepNumber).toBe(4);
      expect(qaWrong.tone).toBe('CAUTION');
      expect(qaWrong.headline).toContain('20.09 MM');

      const passedMach = {
        ...readyMach,
        cutCompleted: true,
        overloadFaultHandled: true,
        qaSubmittedVerdict: 'FAIL' as const,
        qaCorrect: true,
      };
      expect(getMachiningInstructorGuidance({ machiningCert: passedMach, criticalFaults: 1 }).activeTrapOrFault).toBe(
        'CRITICAL_SAFETY_RECORDED'
      );
      expect(getMachiningInstructorGuidance({ machiningCert: passedMach, criticalFaults: 0 }).tone).toBe('CELEBRATE');
    });
  });

  it('WELDING & LASER: surfaces CAUTION and Proctored Exam reset (not QA prompt loop) when QA is correct but a fault drill was missed', () => {
      const weldMissedGas = makeWeldingState({
        ppeHelmet: true,
        ppeLeatherJacket: true,
        ppeWeldingGloves: true,
        curtainClosed: true,
        woodDustClearChecked: true,
        groundClampAttached: true,
        gasCylinderOpen: true,
        weldCompleted: true,
        gasFaultTriggered: true,
        gasFaultHandled: false,
        burnFaultTriggered: true,
        burnFaultHandled: true,
        filletGaugeMm: 4.6,
        qaSubmittedVerdict: 'FAIL',
        qaCorrect: true,
      });
      const weldGuide = getWeldingInstructorGuidance({
        weldingCert: weldMissedGas,
        criticalFaults: 1,
      });
      expect(weldGuide.tone).toBe('CAUTION');
      expect(weldGuide.headline).not.toContain('INSPECT');
      expect(weldGuide.checklistHint).toContain('Proctored Exam');

      const laserMissedFlare = makeLaserState({
        materialSelected: 'MILD_STEEL_4MM',
        rejectedPvcHazard: true,
        ppeLaserGoggles: true,
        fumeExtractorOn: true,
        assistGasOn: true,
        focusCalibrated: true,
        lidClosed: true,
        cutCompleted: true,
        flareFaultTriggered: true,
        flareFaultHandled: false,
        kerfMeasuredMm: 0.19,
        qaSubmittedVerdict: 'PASS',
        qaCorrect: true,
      });
      const laserGuide = getLaserInstructorGuidance({
        laserCert: laserMissedFlare,
        criticalFaults: 1,
      });
      expect(laserGuide.tone).toBe('CAUTION');
      expect(laserGuide.headline).not.toContain('INSPECT');
      expect(laserGuide.checklistHint).toContain('Proctored Exam');
    });

  describe('Stages 01, 02, 03, 05 Guidance', () => {
    it('covers Stage 01 COMMUNITY structural error, X-Ray mode, and valid community metrics', () => {
      const baseCommunity = COMMUNITY_PRESETS[0];
      const validCutList = deriveCommunityCutList(baseCommunity, DEFAULT_NESTING_OPTIONS);

      // Valid with X-ray off
      const valid = getCommunityInstructorGuidance({
        community: baseCommunity,
        selectedBuilding: baseCommunity.buildings[0],
        cutList: validCutList,
        xrayStructuralMode: false,
      });
      expect(valid.stationId).toBe('COMMUNITY');
      expect(valid.tone).toBe('GUIDE');
      expect(valid.stepNumber).toBe(4);
      expect(valid.dialogue).toContain(`${validCutList.totalBlockCount} cassettes`);

      // X-Ray mode
      const xray = getCommunityInstructorGuidance({
        community: baseCommunity,
        selectedBuilding: baseCommunity.buildings[0],
        cutList: validCutList,
        xrayStructuralMode: true,
      });
      expect(xray.tone).toBe('GUIDE');
      expect(xray.stepNumber).toBe(3);
      expect(xray.headline).toContain('X-RAY');

      // Structural validation ERROR (e.g. SKYLARK_200 with 2 storeys)
      const invalidCommunity = {
        ...baseCommunity,
        buildings: baseCommunity.buildings.map((b, idx) =>
          idx === 3 ? { ...b, storeys: 2 as const } : b
        ),
      };
      const errorCutList = deriveCommunityCutList(invalidCommunity, DEFAULT_NESTING_OPTIONS);
      const errGuide = getCommunityInstructorGuidance({
        community: invalidCommunity,
        selectedBuilding: invalidCommunity.buildings[3],
        cutList: errorCutList,
        xrayStructuralMode: false,
      });
      expect(errGuide.tone).toBe('ALERT');
      expect(errGuide.activeTrapOrFault).toBe('STRUCTURAL_VALIDATION_ERROR');
      expect(errGuide.headline).toContain('P4');
    });

    it('covers Stage 02 MAKERSPACE critical hazards, warnings, and compliant facility', () => {
      const cleanBom = evaluateMakerspaceFacility(DEFAULT_MAKERSPACE_CONFIG);
      const clean = getFacilityInstructorGuidance({
        facilityConfig: DEFAULT_MAKERSPACE_CONFIG,
        bom: cleanBom,
      });
      expect(clean.stationId).toBe('MAKERSPACE');
      expect(clean.tone).toBe('CELEBRATE');
      expect(clean.activeTrapOrFault).toBeNull();

      // Warning state (NO_FIRE_SUPPRESSION)
      const warnConfig = { ...DEFAULT_MAKERSPACE_CONFIG, fireSuppressionSystem: false };
      const warn = getFacilityInstructorGuidance({
        facilityConfig: warnConfig,
        bom: evaluateMakerspaceFacility(warnConfig),
      });
      expect(warn.tone).toBe('CAUTION');
      expect(warn.activeTrapOrFault).toBe('NO_FIRE_SUPPRESSION');

      // Critical violations
      const nfpaConfig = {
        ...DEFAULT_MAKERSPACE_CONFIG,
        fireRatedHotWorkWall: false,
        bays: DEFAULT_MAKERSPACE_CONFIG.bays.map((b) =>
          b.bayId === 'WELDING' ? { ...b, xM: 2.0 } : b
        ),
      };
      expect(
        getFacilityInstructorGuidance({
          facilityConfig: nfpaConfig,
          bom: evaluateMakerspaceFacility(nfpaConfig),
        }).activeTrapOrFault
      ).toBe('NFPA_51B_HOTWORK_VIOLATION');

      const dustConfig = { ...DEFAULT_MAKERSPACE_CONFIG, separateDustAndSparkDucts: false };
      expect(
        getFacilityInstructorGuidance({
          facilityConfig: dustConfig,
          bom: evaluateMakerspaceFacility(dustConfig),
        }).activeTrapOrFault
      ).toBe('COMBUSTIBLE_DUST_EXPLOSION');

      const overloadConfig = { ...DEFAULT_MAKERSPACE_CONFIG, mainSupplyKva: 32 };
      expect(
        getFacilityInstructorGuidance({
          facilityConfig: overloadConfig,
          bom: evaluateMakerspaceFacility(overloadConfig),
        }).activeTrapOrFault
      ).toBe('THREE_PHASE_OVERLOAD');
    });

    it('covers Stage 03 CUTLIST across all 4 fabrication disciplines', () => {
      const community = COMMUNITY_PRESETS[2]; // Single unit for fast derivation
      const cutList = deriveCommunityCutList(community, DEFAULT_NESTING_OPTIONS);
      const fabrication = deriveMultiProcessFabrication(
        community,
        cutList,
        DEFAULT_MAKERSPACE_CONFIG
      );

      const wood = getCutListInstructorGuidance({
        activeDiscipline: 'WOOD_CNC',
        cutList,
        fabrication,
        activeSheetIndex: 0,
        activeLaserSheetIndex: 0,
        batchMode: 'COMMUNITY_POOLED',
      });
      expect(wood.stationId).toBe('CUTLIST');
      expect(wood.stepNumber).toBe(1);
      expect(wood.headline).toContain(`${cutList.totalSheets} PLYWOOD SHEETS`);

      const laser = getCutListInstructorGuidance({
        activeDiscipline: 'LASER',
        cutList,
        fabrication,
        activeSheetIndex: 0,
        activeLaserSheetIndex: 0,
        batchMode: 'COMMUNITY_POOLED',
      });
      expect(laser.stepNumber).toBe(2);
      expect(laser.dialogue).toContain('PVC');

      const welding = getCutListInstructorGuidance({
        activeDiscipline: 'WELDING',
        cutList,
        fabrication,
        activeSheetIndex: 0,
        activeLaserSheetIndex: 0,
        batchMode: 'COMMUNITY_POOLED',
      });
      expect(welding.stepNumber).toBe(3);
      expect(welding.headline).toContain(`${fabrication.welding.totalBars6m}× 6M BARS`);

      const machining = getCutListInstructorGuidance({
        activeDiscipline: 'MACHINING',
        cutList,
        fabrication,
        activeSheetIndex: 0,
        activeLaserSheetIndex: 0,
        batchMode: 'COMMUNITY_POOLED',
      });
      expect(machining.stepNumber).toBe(4);
      expect(machining.headline).toContain(`${fabrication.machining.totalBars3m}× 3M BARS`);
    });

    it('covers Stage 05 CERTIFICATE un-issued, partial badges, and 5/5 Master Certified', async () => {
      const cleanBom = evaluateMakerspaceFacility(DEFAULT_MAKERSPACE_CONFIG);
      const zoningPass = scoreZoningBay(
        makeZoningState({
          checkedHotWorkWall: true,
          checkedDustSparkIsolation: true,
          checkedPowerHeadroom: true,
          checkedFireAndEyewash: true,
          checkedMainLoto: true,
        }),
        cleanBom,
        []
      );
      const woodBadge: BayBadgeScore = {
        bayId: 'WOOD_CNC',
        title: 'Wood CNC Router',
        score: 96,
        criticalFaults: 0,
        passed: true,
      };
      const weldFail = scoreWeldingBay(makeWeldingState(), []);
      const laserFail = scoreLaserBay(makeLaserState(), []);
      const machFail = scoreMachiningBay(makeMachiningState({ chuckKeyRemoved: true }), []);

      const partialBadges = [zoningPass, woodBadge, weldFail, laserFail, machFail];

      // 1. Un-issued
      const unissued = getCertificateInstructorGuidance({
        issuedCertificate: null,
        issuedMasterCredential: null,
        badges: partialBadges,
        auditEventCount: 3,
      });
      expect(unissued.stationId).toBe('CERTIFICATE');
      expect(unissued.stepNumber).toBe(1);
      expect(unissued.tone).toBe('GUIDE');

      const issuedCert = await issueVerifiableCertificate({
        operatorName: 'Ada Lovelace',
        organization: 'WikiHouse Lab',
        communityId: COMMUNITY_PRESETS[2].id,
        communityName: COMMUNITY_PRESETS[2].name,
        activeSheetCode: 'SH-001',
        scores: {
          m1Setup: 25,
          m2CamAudit: 25,
          m3LiveCut: 30,
          m4ExamGate: 20,
          total: 100,
          passed: true,
          criticalSafetyCount: 0,
        },
        auditLog: [],
      });

      // 2. Partial (< 5 badges)
      const partial = getCertificateInstructorGuidance({
        issuedCertificate: issuedCert,
        issuedMasterCredential: null,
        badges: partialBadges,
        auditEventCount: 12,
      });
      expect(partial.stepNumber).toBe(2);
      expect(partial.tone).toBe('CAUTION');
      expect(partial.headline).toContain('2/5');
      expect(partial.dialogue).toContain('MIG/TIG Structural Welding');

      // 3. 5/5 Master Certified
      const allFiveBadges: BayBadgeScore[] = partialBadges.map((b) => ({
        ...b,
        score: 100,
        criticalFaults: 0,
        passed: true,
      }));
      const masterCred = await issueMasterMakerspaceCredential({
        operatorName: 'Ada Lovelace',
        organization: 'WikiHouse Lab',
        facilityName: DEFAULT_MAKERSPACE_CONFIG.facilityName,
        badges: allFiveBadges,
      });
      const master = getCertificateInstructorGuidance({
        issuedCertificate: issuedCert,
        issuedMasterCredential: masterCred,
        badges: allFiveBadges,
        auditEventCount: 25,
      });
      expect(master.stepNumber).toBe(3);
      expect(master.tone).toBe('CELEBRATE');
      expect(master.dialogue).toContain(masterCred.payload.credentialId);
    });
  });
});
