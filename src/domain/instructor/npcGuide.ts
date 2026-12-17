import type { IssuedCertificate } from '../certification/certificateGenerator';
import {
  ROUTER_BITS,
  type AuditEvent,
  type CertificationMode,
  type CertificationModuleId,
  type RouterBitId,
} from '../certification/certificationSchema';
import { computeVacuumTelemetry } from '../certification/cncPhysics';
import type {
  BayBadgeScore,
  IssuedMasterCredential,
  LaserCertState,
  MachiningCertState,
  WeldingCertState,
  ZoningCertState,
} from '../makerspace/makerspaceCertification';
import type {
  FabricationBayId,
  MakerspaceFacilityConfig,
  MakerspaceInfrastructureBom,
  MultiProcessFabricationResult,
} from '../makerspace/types';
import type {
  BuildingConfig,
  CommunityCutListResult,
  CommunityPlan,
  NestingOptions,
} from '../skylark/types';
import {
  evaluateAssemblyElectricalSafety,
  evaluateRobotTestTelemetry,
} from '../robotics/robotCertification';
import {
  evaluateRebarH2SafetyLoop,
  getRebarH2BomSummary,
  scoreRebarH2ArmBay,
} from '../robotics/rebarH2Engine';
import type {
  CutListScope,
  IssuedRobotBuildPassport,
  RebarH2ArmCertState,
  RobotAssemblyCertState,
  RobotBomResult,
  RobotFleetPlan,
  RobotTestingCertState,
} from '../robotics/types';

export type InstructorStationId =
  | 'COMMUNITY'
  | 'ROBOT_DESIGN'
  | 'MAKERSPACE'
  | 'CUTLIST'
  | 'CERTIFICATE'
  | FabricationBayId;

export type CutListDisciplineGuide =
  | 'WOOD_CNC'
  | 'LASER'
  | 'WELDING'
  | 'MACHINING'
  | 'ROBOT_COTS';

export type InstructorTone = 'GREETING' | 'GUIDE' | 'CAUTION' | 'ALERT' | 'CELEBRATE';

export interface InstructorGuidance {
  stationId: InstructorStationId;
  instructorName: string;
  instructorRole: string;
  stationTitle: string;
  phaseLabel: string;
  stepNumber: number;
  totalSteps: number;
  tone: InstructorTone;
  headline: string;
  dialogue: string;
  checklistHint: string;
  activeTrapOrFault: string | null;
}

const INSTRUCTOR_NAME = 'FORGE-01';
const INSTRUCTOR_ROLE = 'Lead CNC & Makerspace Safety Instructor';

export function countBayCriticalFaults(
  auditLog: AuditEvent[],
  bayId: FabricationBayId
): number {
  return auditLog.filter((e) => {
    if (e.severity !== 'CRITICAL_SAFETY') return false;
    switch (bayId) {
      case 'ZONING_SAFETY':
        return e.message.includes('[ZONING]');
      case 'WELDING':
        return e.message.includes('[WELD]');
      case 'LASER':
        return e.message.includes('[LASER]');
      case 'MACHINING':
        return e.message.includes('[MACH]');
      case 'ROBOT_ASSEMBLY':
        return e.message.includes('[ROBOT_ASM]');
      case 'ROBOT_TESTING':
        return e.message.includes('[ROBOT_TEST]');
      case 'REBAR_H2_ARM':
        return e.message.includes('[REBAR_H2]');
      case 'WOOD_CNC':
        return (
          !e.message.includes('[ZONING]') &&
          !e.message.includes('[WELD]') &&
          !e.message.includes('[LASER]') &&
          !e.message.includes('[MACH]') &&
          !e.message.includes('[ROBOT_ASM]') &&
          !e.message.includes('[ROBOT_TEST]') &&
          !e.message.includes('[REBAR_H2]')
        );
    }
  }).length;
}

export interface WoodCncInstructorInput {
  certMode: CertificationMode;
  activeModule: CertificationModuleId;
  activeSheetCode: string;
  ppeGlasses: boolean;
  ppeEarmuffs: boolean;
  ppeDustMask: boolean;
  ppeLooseGlovesTrap: boolean;
  spoilboardFlycutVerified: boolean;
  vacuumPumpOn: boolean;
  vacuumZones: [boolean, boolean, boolean, boolean];
  installedBit: RouterBitId;
  colletTorqued: boolean;
  machineHomed: boolean;
  xyzZeroed: boolean;
  eStopLatched: boolean;
  eStopTested: boolean;
  auditedLayersCount: number;
  fixedCamDefectsCount: number;
  spindleRunning: boolean;
  cutPaused: boolean;
  cutProgress: number;
  vacuumLeakFaultActive: boolean;
  vacuumFaultHandledSafely: boolean;
  chatterFaultActive: boolean;
  chatterFaultHandledSafely: boolean;
  cutCompleted: boolean;
  caliperSampleMm: number;
  caliperSubmittedVerdict: 'PASS' | 'FAIL' | null;
  caliperQaSubmittedCorrectly: boolean;
  examModeCompleted: boolean;
  scoreTotal: number;
  criticalSafetyCount: number;
}

export function getWoodCncInstructorGuidance(
  input: WoodCncInstructorInput
): InstructorGuidance {
  const modePrefix = input.certMode === 'EXAM' ? 'EXAM' : 'TRAINING';
  const stationTitle = 'Wood CNC Router Bay';
  const totalSteps = 8;

  const vac = computeVacuumTelemetry({
    pumpOn: input.vacuumPumpOn,
    zonesEnabled: input.vacuumZones,
    spoilboardFlycutVerified: input.spoilboardFlycutVerified,
    leakFaultActive: input.vacuumLeakFaultActive,
  });

  const bitSpec = ROUTER_BITS.find((b) => b.id === input.installedBit);

  // 1. Active Trap: Loose Fabric Gloves
  if (input.ppeLooseGlovesTrap) {
    return {
      stationId: 'WOOD_CNC',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: `${modePrefix} · M1 SAFETY TRAP`,
      stepNumber: 1,
      totalSteps,
      tone: 'ALERT',
      headline: 'REMOVE LOOSE FABRIC GLOVES IMMEDIATELY',
      dialogue:
        'Loose fabric gloves catch on a 16,000 RPM router spindle and can pull your hand into the cutter. Never wear cloth gloves around rotating wood CNC tooling.',
      checklistHint: 'Click Loose Fabric Gloves on the PPE rack or HUD to remove them.',
      activeTrapOrFault: 'ENTANGLEMENT_TRAP',
    };
  }

  // 2. Active Fault: Vacuum Leak
  if (input.vacuumLeakFaultActive) {
    if (input.spindleRunning) {
      return {
        stationId: 'WOOD_CNC',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: `${modePrefix} · M3 LIVE CUT · VACUUM ALARM`,
        stepNumber: 6,
        totalSteps,
        tone: 'ALERT',
        headline: 'VACUUM LOSS — HIT E-STOP OR FEED HOLD',
        dialogue: `Hold-down suction dropped to ${vac.pressureBar.toFixed(2)} bar on ${input.activeSheetCode}. An unheld 18 mm plywood sheet will shift mid-cut and throw loose parts.`,
        checklistHint: 'Press E-STOP or Feed Hold immediately before sealing the vacuum gasket.',
        activeTrapOrFault: 'VACUUM_DROP',
      };
    }
    return {
      stationId: 'WOOD_CNC',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: `${modePrefix} · M3 LIVE CUT · VACUUM RECOVERY`,
      stepNumber: 6,
      totalSteps,
      tone: 'ALERT',
      headline: 'SEAL VACUUM GASKET BEFORE RESUMING',
      dialogue: `Spindle motion is stopped safely, but bed suction remains at ${vac.pressureBar.toFixed(2)} bar. Restore hold-down <= -0.75 bar before cutting again.`,
      checklistHint: 'Click Seal Vacuum Gasket, release E-STOP if latched, and press Resume Cut.',
      activeTrapOrFault: 'VACUUM_DROP',
    };
  }

  // 3. Active Fault: Spindle Chatter
  if (input.chatterFaultActive) {
    return {
      stationId: 'WOOD_CNC',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: `${modePrefix} · M3 LIVE CUT · CHATTER ALARM`,
      stepNumber: 6,
      totalSteps,
      tone: 'CAUTION',
      headline: 'SPINDLE CHATTER — LOWER FEED OVERRIDE',
      dialogue:
        'Router chip load exceeded 0.48 mm/tooth, causing bit deflection and heavy chatter in the 18 mm spruce ply. Reduce feed rate to stabilize chip evacuation.',
      checklistHint: 'Dial Feed Override down into 60–80% (0.25–0.45 mm/tooth) to clear chatter.',
      activeTrapOrFault: 'SPINDLE_CHATTER',
    };
  }

  // 4. E-STOP Latched
  if (input.eStopLatched) {
    return {
      stationId: 'WOOD_CNC',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: `${modePrefix} · SAFETY INTERLOCK · E-STOP`,
      stepNumber: input.cutProgress > 0 && !input.cutCompleted ? 6 : 4,
      totalSteps,
      tone: 'CAUTION',
      headline: 'E-STOP LATCHED — VERIFY BED CLEAR',
      dialogue:
        'The mushroom E-STOP relay is latched, cutting power to the CNC spindle and servo drives. Confirm the table and gantry path are clear before resetting.',
      checklistHint: 'Verify the bed is clear and click Release E-STOP to restore drive power.',
      activeTrapOrFault: 'ESTOP_LATCHED',
    };
  }

  // Helper checks
  const ppeReady =
    input.ppeGlasses && input.ppeEarmuffs && input.ppeDustMask && !input.ppeLooseGlovesTrap;
  const holdDownReady = input.spoilboardFlycutVerified && vac.safeHoldDown;
  const toolingReady = Boolean(bitSpec?.validForSkylarkCutThrough) && input.colletTorqued;
  const datumReady = input.machineHomed && input.xyzZeroed;
  const m1Ready = ppeReady && holdDownReady && toolingReady && datumReady;
  const m1FullySignedOff = m1Ready && input.eStopTested;
  const m2Complete = input.auditedLayersCount >= 7 && input.fixedCamDefectsCount >= 4;

  // Determine first incomplete M1 setup station for pre-flight guidance
  const buildM1StepGuidance = (phaseOverride?: string, preflightGuard = false): InstructorGuidance => {
    const trap = preflightGuard ? 'PREFLIGHT_INCOMPLETE' : null;
    if (!ppeReady) {
      return {
        stationId: 'WOOD_CNC',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: phaseOverride ?? `${modePrefix} · M1 SETUP · PPE`,
        stepNumber: 1,
        totalSteps,
        tone: preflightGuard ? 'CAUTION' : 'GUIDE',
        headline: preflightGuard
          ? 'PRE-FLIGHT BLOCKED — EQUIP PPE FIRST'
          : 'EQUIP CNC WOODSHOP PPE',
        dialogue: preflightGuard
          ? 'Spindle start is blocked until M1 Setup is complete. Start at Station 1 by equipping ANSI Z87 safety glasses, 30 dB earmuffs, and an FFP2 dust mask.'
          : 'Before approaching the 2440×1220 CNC router, protect your eyes, hearing, and lungs against flying spruce chips and fine MDF dust.',
        checklistHint:
          'Equip Safety Glasses, 30 dB Earmuffs, and FFP2 Dust Mask (leave Loose Gloves off).',
        activeTrapOrFault: trap,
      };
    }

    if (!holdDownReady) {
      return {
        stationId: 'WOOD_CNC',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: phaseOverride ?? `${modePrefix} · M1 SETUP · VACUUM HOLD-DOWN`,
        stepNumber: 2,
        totalSteps,
        tone: preflightGuard ? 'CAUTION' : 'GUIDE',
        headline: preflightGuard
          ? 'PRE-FLIGHT BLOCKED — SECURE VACUUM BED'
          : 'VERIFY SPOILBOARD & VACUUM SUCTION',
        dialogue: preflightGuard
          ? `Spindle start is blocked because vacuum hold-down is ${vac.pressureBar.toFixed(2)} bar (requires <= -0.75 bar). Inspect the flycut MDF spoilboard and open vacuum zones.`
          : `Current vacuum gauge reads ${vac.pressureBar.toFixed(2)} bar (${vac.statusLabel}). Full 18 mm Skylark sheets require a surfaced MDF spoilboard and <= -0.75 bar suction.`,
        checklistHint:
          'Verify MDF Spoilboard, turn Vacuum Pump ON, and open Vacuum Zones until <= -0.75 bar.',
        activeTrapOrFault: trap,
      };
    }

    if (!toolingReady) {
      const hasInvalidBitSelected =
        input.installedBit !== 'NONE' && !bitSpec?.validForSkylarkCutThrough;
      if (hasInvalidBitSelected) {
        return {
          stationId: 'WOOD_CNC',
          instructorName: INSTRUCTOR_NAME,
          instructorRole: INSTRUCTOR_ROLE,
          stationTitle,
          phaseLabel: phaseOverride ?? `${modePrefix} · M1 SETUP · TOOLING CHECK`,
          stepNumber: 3,
          totalSteps,
          tone: 'CAUTION',
          headline: 'UNAPPROVED BIT FOR 18 MM SKYLARK CUT',
          dialogue: `${bitSpec?.name ?? input.installedBit} cannot perform full 18.3 mm Skylark structural cut-through without snapping or burning. Swap it out even if the ER32 collet is torqued.`,
          checklistHint:
            'Install the 9.5 mm or 12.5 mm 2-Flute Compression bit and torque the ER32 collet.',
          activeTrapOrFault: trap,
        };
      }
      return {
        stationId: 'WOOD_CNC',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: phaseOverride ?? `${modePrefix} · M1 SETUP · TOOLING`,
        stepNumber: 3,
        totalSteps,
        tone: preflightGuard ? 'CAUTION' : 'GUIDE',
        headline: preflightGuard
          ? 'PRE-FLIGHT BLOCKED — INSTALL & TORQUE BIT'
          : 'LOAD COMPRESSION BIT & TORQUE COLLET',
        dialogue:
          'Skylark spruce plywood needs a 2-flute compression spiral to shear both top and bottom veneers cleanly without tear-out.',
        checklistHint:
          input.installedBit === 'NONE'
            ? 'Install a 9.5 mm or 12.5 mm 2-Flute Compression bit and torque the ER32 collet.'
            : 'Click Torque ER32 Collet to seat the approved compression bit.',
        activeTrapOrFault: trap,
      };
    }

    return {
      stationId: 'WOOD_CNC',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: phaseOverride ?? `${modePrefix} · M1 SETUP · DATUM & E-STOP`,
      stepNumber: 4,
      totalSteps,
      tone: preflightGuard ? 'CAUTION' : 'GUIDE',
      headline: preflightGuard
        ? 'PRE-FLIGHT BLOCKED — HOME & ZERO MACHINE'
        : 'HOME GANTRY, PROBE XYZ & TEST E-STOP',
      dialogue: preflightGuard
        ? 'Complete G28 machine homing and Z-touch XYZ datum probing before engaging the router spindle on the nested sheet.'
        : 'Establish machine coordinates with G28 Home, set the sheet corner/top datum with the Z-touch puck, and cycle the E-STOP safety relay.',
      checklistHint: !input.machineHomed
        ? 'Run G28 Home first, then probe XYZ Zero and test E-STOP.'
        : !input.xyzZeroed
          ? 'Probe XYZ Zero puck on the sheet datum and test E-STOP.'
          : 'Cycle E-STOP test (latch and release) to finish M1 safety verification.',
      activeTrapOrFault: trap,
    };
  };

  // 5. Module-aware & sequential progression
  if (input.activeModule === 'M4_EXAM' || (input.cutCompleted && input.caliperQaSubmittedCorrectly)) {
    if (input.examModeCompleted) {
      if (input.scoreTotal >= 85 && input.criticalSafetyCount === 0) {
        return {
          stationId: 'WOOD_CNC',
          instructorName: INSTRUCTOR_NAME,
          instructorRole: INSTRUCTOR_ROLE,
          stationTitle,
          phaseLabel: `${modePrefix} · M4 CERTIFICATION · VERIFIED`,
          stepNumber: 8,
          totalSteps,
          tone: 'CELEBRATE',
          headline: `WOOD CNC CERTIFIED (${input.scoreTotal}% · 0 FAULTS)`,
          dialogue: `Outstanding work! You achieved ${input.scoreTotal}% with zero critical safety violations and issued your SHA-256 verifiable CNC credential.`,
          checklistHint: 'Proceed to Stage 05 Credentials or certify the remaining 4 makerspace bays.',
          activeTrapOrFault: null,
        };
      }
      return {
        stationId: 'WOOD_CNC',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: `${modePrefix} · M4 CERTIFICATION · BLOCKED`,
        stepNumber: 8,
        totalSteps,
        tone: 'CAUTION',
        headline:
          input.criticalSafetyCount > 0
            ? 'CRITICAL SAFETY FAULT BLOCKS CERTIFICATION'
            : `SCORE ${input.scoreTotal}% BELOW 85% PASSING GATE`,
        dialogue:
          input.criticalSafetyCount > 0
            ? `${input.criticalSafetyCount} critical safety violation(s) are recorded in the audit trail. Certification requires >= 85% AND zero critical safety faults.`
            : `Current score is ${input.scoreTotal}%, below the 85% threshold. Complete any missing M1–M3 checks before re-signing.`,
        checklistHint:
          input.criticalSafetyCount > 0
            ? 'Start a fresh Proctored Exam run to clear critical safety faults and re-certify.'
            : 'Complete missing M1–M3 steps to reach >= 85% and re-sign.',
        activeTrapOrFault: input.criticalSafetyCount > 0 ? 'CRITICAL_SAFETY_RECORDED' : null,
      };
    }

    return {
      stationId: 'WOOD_CNC',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: `${modePrefix} · M4 CERTIFICATION · SIGN-OFF`,
      stepNumber: 8,
      totalSteps,
      tone: 'GUIDE',
      headline: 'VERIFY SCORE >= 85% & SIGN CREDENTIAL',
      dialogue: `Current rubric score is ${input.scoreTotal}% with ${input.criticalSafetyCount} critical safety fault(s). Certification requires >= 85% and 0 critical faults.`,
      checklistHint:
        input.criticalSafetyCount > 0
          ? 'Run Proctored Exam to clear critical safety faults, then sign SHA-256 certificate.'
          : 'Open M4 Cert and sign your cryptographic SHA-256 operator certificate.',
      activeTrapOrFault: input.criticalSafetyCount > 0 ? 'CRITICAL_SAFETY_RECORDED' : null,
    };
  }

  if (input.activeModule === 'M3_LIVE_CUT') {
    if (!m1Ready && !input.cutCompleted) {
      return buildM1StepGuidance(`${modePrefix} · M3 PRE-FLIGHT GUARD`, true);
    }
    if (!input.cutCompleted) {
      const pct = Math.round(input.cutProgress * 100);
      if (input.cutPaused && input.cutProgress > 0 && !input.spindleRunning) {
        return {
          stationId: 'WOOD_CNC',
          instructorName: INSTRUCTOR_NAME,
          instructorRole: INSTRUCTOR_ROLE,
          stationTitle,
          phaseLabel: `${modePrefix} · M3 LIVE CUT · PAUSED (${pct}%)`,
          stepNumber: 6,
          totalSteps,
          tone: 'GUIDE',
          headline: `RESUME CNC CUT ON ${input.activeSheetCode} (${pct}%)`,
          dialogue: `Machining is paused safely at ${pct}% progress on ${input.activeSheetCode}. Confirm vacuum pressure and chip load are nominal before resuming.`,
          checklistHint: 'Press Resume Cut (Cycle Start) to finish the sheet.',
          activeTrapOrFault: null,
        };
      }
      if (input.spindleRunning) {
        return {
          stationId: 'WOOD_CNC',
          instructorName: INSTRUCTOR_NAME,
          instructorRole: INSTRUCTOR_ROLE,
          stationTitle,
          phaseLabel: `${modePrefix} · M3 LIVE CUT · RUNNING (${pct}%)`,
          stepNumber: 6,
          totalSteps,
          tone: 'GUIDE',
          headline: `MONITORING LIVE CUT (${pct}%)`,
          dialogue: `Spindle is cutting ${input.activeSheetCode} (${pct}% complete). Watch the vacuum gauge and spindle load closely for vacuum-loss or chatter alarms.`,
          checklistHint: 'Monitor live telemetry and respond immediately if an alarm triggers.',
          activeTrapOrFault: null,
        };
      }
      return {
        stationId: 'WOOD_CNC',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: `${modePrefix} · M3 LIVE CUT · READY`,
        stepNumber: 6,
        totalSteps,
        tone: 'GUIDE',
        headline: `START CNC CYCLE ON ${input.activeSheetCode}`,
        dialogue: `Pre-flight checks passed on ${input.activeSheetCode}. Engage Cycle Start and stay ready to handle vacuum drop and spindle chatter drills.`,
        checklistHint: `Press Cycle Start on ${input.activeSheetCode}.`,
        activeTrapOrFault: null,
      };
    }

    // Cut completed, awaiting caliper QA
    if (input.caliperSubmittedVerdict !== null && !input.caliperQaSubmittedCorrectly) {
      return {
        stationId: 'WOOD_CNC',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: `${modePrefix} · M3 QA · TOLERANCE MISMATCH`,
        stepNumber: 7,
        totalSteps,
        tone: 'CAUTION',
        headline: 'CALIPER QA MISMATCH — RE-EVALUATE SLOT',
        dialogue: `Measured bowtie slot is ${input.caliperSampleMm.toFixed(2)} mm against the 18.25 ±0.25 mm Skylark friction-fit spec (18.00–18.50 mm passes; outside fails).`,
        checklistHint: 'Compare the caliper reading to 18.00–18.50 mm and resubmit PASS or FAIL.',
        activeTrapOrFault: null,
      };
    }
    return {
      stationId: 'WOOD_CNC',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: `${modePrefix} · M3 QA · BOWTIE CALIPER`,
      stepNumber: 7,
      totalSteps,
      tone: 'GUIDE',
      headline: `INSPECT BOWTIE SLOT (${input.caliperSampleMm.toFixed(2)} MM)`,
      dialogue: `Sheet ${input.activeSheetCode} is cut. Measure the test bowtie slot with digital calipers (${input.caliperSampleMm.toFixed(2)} mm) against WikiHouse spec 18.25 ±0.25 mm.`,
      checklistHint: 'Submit PASS if 18.00–18.50 mm, or FAIL if out of tolerance.',
      activeTrapOrFault: null,
    };
  }

  if (input.activeModule === 'M2_CAM_AUDIT' || (m1FullySignedOff && !m2Complete)) {
    return {
      stationId: 'WOOD_CNC',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: `${modePrefix} · M2 CAM & DXF AUDIT`,
      stepNumber: 5,
      totalSteps,
      tone: 'GUIDE',
      headline: m2Complete
        ? 'CAM & DXF AUDIT COMPLETE — PROCEED TO M3'
        : `AUDIT 7 DXF LAYERS (${input.auditedLayersCount}/7) & 4 DEFECTS (${input.fixedCamDefectsCount}/4)`,
      dialogue:
        'Verify all 7 WikiHouse R12 DXF layers and fix the 4 seeded CAM defects: inside vs outside cut-side, 12.5 mm dog-bone corner reliefs, DONOTCUT suppression, and outside cut-last sequencing.',
      checklistHint: m2Complete
        ? 'Switch to M3 Cut/QA to run the live CNC machining cycle.'
        : `Audit remaining ${Math.max(0, 7 - input.auditedLayersCount)} layer(s) and fix ${Math.max(0, 4 - input.fixedCamDefectsCount)} CAM defect(s).`,
      activeTrapOrFault: null,
    };
  }

  // If M1 and M2 are both complete while still viewing M1_SETUP, advance guidance to M3
  if (m1FullySignedOff && m2Complete) {
    if (!input.cutCompleted) {
      const pct = Math.round(input.cutProgress * 100);
      return {
        stationId: 'WOOD_CNC',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: `${modePrefix} · M3 LIVE CUT · READY`,
        stepNumber: 6,
        totalSteps,
        tone: 'GUIDE',
        headline:
          input.cutPaused && input.cutProgress > 0
            ? `RESUME CUT ON ${input.activeSheetCode} (${pct}%)`
            : `OPEN M3 CUT/QA FOR ${input.activeSheetCode}`,
        dialogue:
          'M1 Setup and M2 CAM Audit are both complete. Proceed to M3 Cut/QA to machine the Skylark sheet and complete live fault drills.',
        checklistHint: 'Switch to M3 Cut/QA and press Cycle Start.',
        activeTrapOrFault: null,
      };
    }
    return {
      stationId: 'WOOD_CNC',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: `${modePrefix} · M3 QA · BOWTIE CALIPER`,
      stepNumber: 7,
      totalSteps,
      tone: 'GUIDE',
      headline: `INSPECT BOWTIE SLOT (${input.caliperSampleMm.toFixed(2)} MM)`,
      dialogue: `Cut completed. Verify the ${input.caliperSampleMm.toFixed(2)} mm bowtie slot against 18.25 ±0.25 mm in M3 Cut/QA.`,
      checklistHint: 'Open M3 Cut/QA and submit PASS or FAIL for the caliper reading.',
      activeTrapOrFault: null,
    };
  }

  return buildM1StepGuidance();
}

export interface ZoningInstructorInput {
  zoningCert: ZoningCertState;
  facilityBom: MakerspaceInfrastructureBom;
  criticalFaults: number;
}

export function getZoningInstructorGuidance(
  input: ZoningInstructorInput
): InstructorGuidance {
  const { zoningCert, facilityBom, criticalFaults } = input;
  const stationTitle = 'Makerspace Hot-Work & Spatial Zoning';
  const totalSteps = 6;

  // 1. Critical Facility Violations block certification
  if (!facilityBom.facilityReadyForCertification) {
    const criticalIssue =
      facilityBom.safetyIssues.find((i) => i.severity === 'CRITICAL') ??
      facilityBom.safetyIssues[0];
    const code = criticalIssue?.code ?? 'FACILITY_CRITICAL_VIOLATION';

    let stepNumber = 1;
    let headline = 'CRITICAL FACILITY VIOLATION ACTIVE';
    let dialogue =
      criticalIssue?.message ??
      'Critical facility zoning violations must be resolved before bay certification.';

    if (code === 'NFPA_51B_HOTWORK_VIOLATION') {
      stepNumber = 1;
      headline = 'NFPA 51B HOT-WORK SEPARATION VIOLATION';
      dialogue = `NFPA_51B_HOTWORK_VIOLATION: Wood CNC and Welding bays are ${facilityBom.woodToWeldSeparationM} m apart (< 11.0 m minimum) with no 2-hr fire-rated partition wall.`;
    } else if (code === 'COMBUSTIBLE_DUST_EXPLOSION') {
      stepNumber = 2;
      headline = 'COMBUSTIBLE DUST EXPLOSION HAZARD';
      dialogue =
        'COMBUSTIBLE_DUST_EXPLOSION: Shared ductwork connects welding sparks to the wood dust cyclone, risking catastrophic sawdust deflagration.';
    } else if (code === 'THREE_PHASE_OVERLOAD') {
      stepNumber = 3;
      headline = '400V 3-PHASE SERVICE OVERLOAD';
      dialogue = `THREE_PHASE_OVERLOAD: Diversified workshop load (${facilityBom.diversifiedLoadKva} kVA) exceeds the main 400V 3-phase service capacity.`;
    }

    return {
      stationId: 'ZONING_SAFETY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'ZONING AUDIT · CRITICAL HAZARD',
      stepNumber,
      totalSteps,
      tone: 'ALERT',
      headline,
      dialogue,
      checklistHint:
        criticalIssue?.remediation ??
        'Open Stage 02 Makerspace Facility Planner and resolve all critical safety violations.',
      activeTrapOrFault: code,
    };
  }

  // 2. Sequential audit checks (Steps 1–5)
  if (!zoningCert.checkedHotWorkWall) {
    return {
      stationId: 'ZONING_SAFETY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'ZONING AUDIT · STEP 1 · NFPA 51B',
      stepNumber: 1,
      totalSteps,
      tone: 'GUIDE',
      headline: 'VERIFY NFPA 51B HOT-WORK SEPARATION',
      dialogue: `Confirm Wood CNC and Welding maintain >= 11.0 m separation (currently ${facilityBom.woodToWeldSeparationM} m) or a 2-hr fire-rated partition wall.`,
      checklistHint: 'Check NFPA 51B Hot-Work Separation (Wood <-> Weld) in the audit list.',
      activeTrapOrFault: null,
    };
  }

  if (!zoningCert.checkedDustSparkIsolation) {
    return {
      stationId: 'ZONING_SAFETY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'ZONING AUDIT · STEP 2 · EXTRACTION',
      stepNumber: 2,
      totalSteps,
      tone: 'GUIDE',
      headline: 'VERIFY WOOD DUST VS SPARK ISOLATION',
      dialogue: `Verify the dedicated wood cyclone (${facilityBom.woodDustExtractionCfm} CFM) is strictly isolated from spark-arrested metal & laser fume exhaust (${facilityBom.metalAndLaserFumeCfm} CFM).`,
      checklistHint: 'Check Isolated Wood Dust vs. Metal Spark Ducting.',
      activeTrapOrFault: null,
    };
  }

  if (!zoningCert.checkedPowerHeadroom) {
    const lowHeadroom = facilityBom.safetyIssues.find(
      (i) => i.code === 'LOW_POWER_HEADROOM'
    );
    return {
      stationId: 'ZONING_SAFETY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'ZONING AUDIT · STEP 3 · 400V POWER',
      stepNumber: 3,
      totalSteps,
      tone: lowHeadroom ? 'CAUTION' : 'GUIDE',
      headline: lowHeadroom
        ? 'TIGHT 3-PHASE RESERVE — VERIFY HEADROOM'
        : 'VERIFY 400V 3-PHASE BREAKER HEADROOM',
      dialogue: lowHeadroom
        ? `Diversified load is ${facilityBom.diversifiedLoadKva} kVA (${facilityBom.threePhaseAmps400V} A) leaving tight reserve of ${facilityBom.powerHeadroomKva} kVA (< 8 kVA). Stagger peak MIG and laser runs.`
        : `Diversified workshop demand is ${facilityBom.diversifiedLoadKva} kVA (${facilityBom.threePhaseAmps400V} A @ 400V) with ${facilityBom.powerHeadroomKva} kVA reserve headroom.`,
      checklistHint: 'Check 400V 3-Phase Load & Main Breaker Headroom.',
      activeTrapOrFault: lowHeadroom ? 'LOW_POWER_HEADROOM' : null,
    };
  }

  if (!zoningCert.checkedFireAndEyewash) {
    const noFireSuppression = facilityBom.safetyIssues.some(
      (i) => i.code === 'NO_FIRE_SUPPRESSION'
    );
    if (noFireSuppression) {
      return {
        stationId: 'ZONING_SAFETY',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: 'ZONING AUDIT · STEP 4 · FIRE SUPPRESSION',
        stepNumber: 4,
        totalSteps,
        tone: 'CAUTION',
        headline: 'FIRE SUPPRESSION DISABLED IN STAGE 02',
        dialogue:
          'NO_FIRE_SUPPRESSION is active: scoreZoningBay withholds the 15 fire/eyewash points until CO2/ABC extinguishers and fire suppression are enabled in Stage 02 Facility Planner.',
        checklistHint:
          'Enable Fire Suppression & Extinguisher Stations in Stage 02, then check Fire & Eyewash.',
        activeTrapOrFault: 'NO_FIRE_SUPPRESSION',
      };
    }

    return {
      stationId: 'ZONING_SAFETY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'ZONING AUDIT · STEP 4 · FIRE & EYEWASH',
      stepNumber: 4,
      totalSteps,
      tone: 'GUIDE',
      headline: 'INSPECT FIRE STATIONS & ANSI EYEWASH',
      dialogue: `Confirm ${facilityBom.fireExtinguishersRequired} CO2/Class ABC extinguisher stations and an ANSI Z358.1 eyewash station within 10 seconds of machining and welding bays.`,
      checklistHint: 'Check CO2 / Class ABC Fire Stations & ANSI Eyewash.',
      activeTrapOrFault: null,
    };
  }

  if (!zoningCert.checkedMainLoto) {
    return {
      stationId: 'ZONING_SAFETY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'ZONING AUDIT · STEP 5 · LOTO',
      stepNumber: 5,
      totalSteps,
      tone: 'GUIDE',
      headline: 'VERIFY MAIN 3-PHASE ISOLATOR LOTO',
      dialogue:
        'Verify the main 400V 3-phase disconnect accepts personal padlocks and danger tags for Lockout/Tagout (LOTO) prior to servicing any machine.',
      checklistHint: 'Check Main 3-Phase Isolator Lockout/Tagout (LOTO).',
      activeTrapOrFault: null,
    };
  }

  // 3. Step 6: Complete
  if (criticalFaults > 0) {
    return {
      stationId: 'ZONING_SAFETY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'ZONING AUDIT · CRITICAL FAULT GATE',
      stepNumber: 6,
      totalSteps,
      tone: 'CAUTION',
      headline: 'CRITICAL FAULT BLOCKS ZONING BADGE',
      dialogue: `All 5 zoning checks are marked, but ${criticalFaults} critical safety fault(s) remain in the audit trail. Badge pass requires 0 critical faults.`,
      checklistHint: 'Click Proctored Exam to reset critical safety faults and re-verify.',
      activeTrapOrFault: 'CRITICAL_SAFETY_RECORDED',
    };
  }

  return {
    stationId: 'ZONING_SAFETY',
    instructorName: INSTRUCTOR_NAME,
    instructorRole: INSTRUCTOR_ROLE,
    stationTitle,
    phaseLabel: 'ZONING AUDIT · CERTIFIED READY',
    stepNumber: 6,
    totalSteps,
    tone: 'CELEBRATE',
    headline: 'HOT-WORK & SPATIAL ZONING VERIFIED',
    dialogue:
      'All 5 NFPA 51B, dust-spark isolation, 400V power, fire/eyewash, and LOTO checks passed with zero critical faults.',
    checklistHint: 'Proceed to Wood CNC, Welding, Laser, or Machining bays or sign credentials.',
    activeTrapOrFault: null,
  };
}

export interface WeldingInstructorInput {
  weldingCert: WeldingCertState;
  criticalFaults: number;
}

export function getWeldingInstructorGuidance(
  input: WeldingInstructorInput
): InstructorGuidance {
  const { weldingCert: w, criticalFaults } = input;
  const stationTitle = 'MIG/TIG Structural Welding Bay';
  const totalSteps = 5;

  // 1. Active Fault: Shielding Gas Loss
  if (w.gasLeakFaultActive) {
    if (w.arcRunning) {
      return {
        stationId: 'WELDING',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: 'WELDING · GAS STARVATION ALARM',
        stepNumber: 4,
        totalSteps,
        tone: 'ALERT',
        headline: 'SHIELDING GAS DROPPED TO 3 L/MIN — HALT ARC',
        dialogue:
          'Argon/CO2 flow collapsed to 3 L/min! Continuing to weld pulls atmospheric nitrogen into the puddle, causing brittle weld porosity.',
        checklistHint: 'Hit Halt Arc immediately to stop the MIG bead before restoring gas flow.',
        activeTrapOrFault: 'GAS_LOSS_POROSITY',
      };
    }
    return {
      stationId: 'WELDING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'WELDING · GAS RECOVERY',
      stepNumber: 4,
      totalSteps,
      tone: 'ALERT',
      headline: 'ARC HALTED — RESTORE ARGON/CO2 FLOW',
      dialogue:
        'Arc is stopped safely. Tighten the Argon/CO2 regulator to restore 16 L/min shielding flow before re-striking on the 4 mm S275 bracket.',
      checklistHint: 'Click Restore Argon/CO2 Gas Flow (16 L/min), then click Resume Arc.',
      activeTrapOrFault: 'GAS_LOSS_POROSITY',
    };
  }

  // 2. Active Fault: Burn-Through Voltage Spike
  if (w.burnThroughFaultActive) {
    return {
      stationId: 'WELDING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'WELDING · VOLTAGE SPIKE ALARM',
      stepNumber: 4,
      totalSteps,
      tone: 'CAUTION',
      headline: `BURN-THROUGH RISK (${w.voltageV.toFixed(1)} V)`,
      dialogue: `Arc voltage spiked to ${w.voltageV.toFixed(1)} V, driving excessive heat input that will burn through the 4 mm S275 steel hold-down bracket.`,
      checklistHint: 'Dial the MIG Voltage slider down into the 19.0–21.5 V optimal window.',
      activeTrapOrFault: 'ARC_BURN_THROUGH',
    };
  }

  // 3. Sequential Steps
  if (!w.ppeHelmet || !w.ppeLeatherJacket || !w.ppeWeldingGloves) {
    return {
      stationId: 'WELDING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'WELDING · STEP 1 · FR PPE',
      stepNumber: 1,
      totalSteps,
      tone: 'GUIDE',
      headline: 'EQUIP FULL FR WELDING PPE',
      dialogue:
        'MIG 350A arcs emit intense UV/IR radiation and molten spatter. Unlike rotating spindles, heavy leather welding gloves are mandatory here.',
      checklistHint:
        'Equip Auto-Dark Helmet (Shade 11), FR Leather Jacket, and Heavy MIG Gloves.',
      activeTrapOrFault: null,
    };
  }

  if (!w.curtainClosed || !w.woodDustClearChecked) {
    return {
      stationId: 'WELDING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'WELDING · STEP 2 · HOT-WORK ISOLATION',
      stepNumber: 2,
      totalSteps,
      tone: 'GUIDE',
      headline: 'CONTAIN SPARKS & VERIFY WOOD-DUST CLEAR',
      dialogue:
        'Per NFPA 51B, contain arc flash and welding spatter behind the red spark curtain and confirm zero combustible wood dust on the welding floor.',
      checklistHint: 'Close Red Spark Curtain and Verify Wood-Dust Clear.',
      activeTrapOrFault: null,
    };
  }

  if (!w.groundClampAttached || !w.gasCylinderOpen) {
    return {
      stationId: 'WELDING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'WELDING · STEP 3 · GROUND & GAS',
      stepNumber: 3,
      totalSteps,
      tone: 'GUIDE',
      headline: 'ATTACH GROUND CLAMP & OPEN AR/CO2 VALVE',
      dialogue:
        'Establish a clean return path on the 4 mm S275 bracket and open the Argon/CO2 82/18 cylinder valve for 16 L/min shielding.',
      checklistHint: 'Attach Ground Clamp and Open Ar/CO2 Cylinder.',
      activeTrapOrFault: null,
    };
  }

  if (!w.weldCompleted) {
    const pct = Math.round(w.progress * 100);
    return {
      stationId: 'WELDING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: `WELDING · STEP 4 · LIVE MIG ARC (${pct}%)`,
      stepNumber: 4,
      totalSteps,
      tone: 'GUIDE',
      headline: w.arcRunning
        ? `WELDING 4 MM S275 BRACKET (${pct}%)`
        : w.progress > 0
          ? `RESUME MIG ARC (${pct}%)`
          : 'STRIKE MIG ARC ON S275 BRACKET',
      dialogue: w.arcRunning
        ? `Welding the 4 mm S275 hold-down bracket (${pct}% complete) at ${w.voltageV.toFixed(1)} V. Watch for gas loss and voltage spike alarms.`
        : 'All pre-weld safety checks are verified. Strike the MIG arc and respond promptly to gas-loss and burn-through fault drills.',
      checklistHint: w.arcRunning
        ? 'Monitor gas flow and arc voltage until the weld bead reaches 100%.'
        : w.progress > 0
          ? 'Click Resume Arc to finish the weld bead.'
          : 'Click Strike MIG Arc to begin welding.',
      activeTrapOrFault: null,
    };
  }

  // Step 5: Fillet Weld Gauge QA
  if (w.qaCorrect && w.gasFaultHandled && w.burnFaultHandled) {
    if (criticalFaults > 0) {
      return {
        stationId: 'WELDING',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: 'WELDING · STEP 5 · CRITICAL FAULT GATE',
        stepNumber: 5,
        totalSteps,
        tone: 'CAUTION',
        headline: 'CRITICAL SAFETY FAULT BLOCKS BADGE',
        dialogue: `Weld QA and fault drills passed, but ${criticalFaults} critical safety fault(s) remain logged. Clear faults before credential sign-off.`,
        checklistHint: 'Click Proctored Exam to reset critical safety faults and re-certify.',
        activeTrapOrFault: 'CRITICAL_SAFETY_RECORDED',
      };
    }
    return {
      stationId: 'WELDING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'WELDING · STEP 5 · CERTIFIED READY',
      stepNumber: 5,
      totalSteps,
      tone: 'CELEBRATE',
      headline: 'MIG/TIG WELDING BAY VERIFIED',
      dialogue:
        'You safely handled gas starvation and burn-through drills and correctly rejected the undersized 4.6 mm fillet weld.',
      checklistHint: 'Proceed to the next bay or sign your Master Makerspace Credential.',
      activeTrapOrFault: null,
    };
  }

  if (w.qaSubmittedVerdict !== null && !w.qaCorrect) {
    return {
      stationId: 'WELDING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'WELDING · STEP 5 · QA MISMATCH',
      stepNumber: 5,
      totalSteps,
      tone: 'CAUTION',
      headline: `UNDERSIZED ${w.filletGaugeMm.toFixed(1)} MM FILLET MUST BE REJECTED`,
      dialogue: `The fillet gauge reads ${w.filletGaugeMm.toFixed(1)} mm against the 6.0 ±0.5 mm structural bracket spec (5.5–6.5 mm). Accepting an undersized weld risks joint failure.`,
      checklistHint: 'Click REJECT (Undersized) to log the correct QA inspection verdict.',
      activeTrapOrFault: null,
    };
  }

  if (w.qaCorrect && (!w.gasFaultHandled || !w.burnFaultHandled || criticalFaults > 0)) {
    const missedDrills: string[] = [];
    if (!w.gasFaultHandled) missedDrills.push('shielding gas-loss drill');
    if (!w.burnFaultHandled) missedDrills.push('burn-through voltage drill');
    return {
      stationId: 'WELDING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel:
        criticalFaults > 0
          ? 'WELDING · STEP 5 · CRITICAL FAULT GATE'
          : 'WELDING · STEP 5 · FAULT DRILL MISSED',
      stepNumber: 5,
      totalSteps,
      tone: 'CAUTION',
      headline:
        criticalFaults > 0
          ? 'QA VERIFIED — CRITICAL SAFETY FAULT BLOCKS BADGE'
          : 'QA VERIFIED — MISSED FAULT DRILL BLOCKS BADGE',
      dialogue:
        criticalFaults > 0
          ? `Fillet gauge QA is verified, but ${criticalFaults} critical safety fault(s)${missedDrills.length > 0 ? ` and missed ${missedDrills.join(' & ')}` : ''} block badge certification.`
          : `Fillet gauge QA is verified, but the ${missedDrills.join(' and ')} was not completed safely during the weld cycle.`,
      checklistHint: 'Click Proctored Exam to reset the bay and re-run cleanly to earn the badge.',
      activeTrapOrFault:
        criticalFaults > 0 ? 'CRITICAL_SAFETY_RECORDED' : 'FAULT_DRILL_MISSED',
    };
  }

  return {
    stationId: 'WELDING',
    instructorName: INSTRUCTOR_NAME,
    instructorRole: INSTRUCTOR_ROLE,
    stationTitle,
    phaseLabel: 'WELDING · STEP 5 · FILLET GAUGE QA',
    stepNumber: 5,
    totalSteps,
    tone: 'GUIDE',
    headline: `INSPECT FILLET GAUGE (${w.filletGaugeMm.toFixed(1)} MM)`,
    dialogue: `Weld bead complete. Check the ${w.filletGaugeMm.toFixed(1)} mm fillet gauge reading against the 6.0 ±0.5 mm structural specification.`,
    checklistHint: 'Click REJECT (Undersized) if outside 5.5–6.5 mm, or APPROVE WELD if in spec.',
    activeTrapOrFault: null,
  };
}

export interface LaserInstructorInput {
  laserCert: LaserCertState;
  activeSheetCode?: string;
  criticalFaults: number;
}

export function getLaserInstructorGuidance(
  input: LaserInstructorInput
): InstructorGuidance {
  const { laserCert: l, activeSheetCode, criticalFaults } = input;
  const stationTitle = 'Fiber & CO2 Laser Bay';
  const totalSteps = 4;
  const sheetLabel = activeSheetCode ?? 'LS-001';

  // 1. Active Fault: Sustained Material Flare-Up
  if (l.flareFaultActive) {
    if (l.laserRunning) {
      return {
        stationId: 'LASER',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: 'LASER · FLARE-UP ALARM',
        stepNumber: 3,
        totalSteps,
        tone: 'ALERT',
        headline: 'SUSTAINED FLARE-UP — HIT LASER E-STOP',
        dialogue:
          'Sustained ignition detected on the laser cutting bed! Drop the beam shutter immediately before the fire spreads across the exhaust plenum.',
        checklistHint: 'Hit Laser E-STOP immediately to close the Class 4 beam shutter.',
        activeTrapOrFault: 'LASER_FLARE_UP',
      };
    }
    return {
      stationId: 'LASER',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'LASER · FLARE-UP RECOVERY',
      stepNumber: 3,
      totalSteps,
      tone: 'ALERT',
      headline: 'SHUTTER LOCKED — CLEAR FLARE-UP & BOOST GAS',
      dialogue:
        'Beam shutter is closed safely. Confirm CO2 extinguisher readiness, clear the flare-up alarm, and release Laser E-STOP before resuming.',
      checklistHint: 'Click Clear Flare-Up & Boost Assist Gas, then release Laser E-STOP.',
      activeTrapOrFault: 'LASER_FLARE_UP',
    };
  }

  // 2. Material Toxicity Trap: PVC / Vinyl
  if (l.materialSelected === 'PVC_VINYL_TRAP') {
    return {
      stationId: 'LASER',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'LASER · STEP 1 · MATERIAL TOXICITY GATE',
      stepNumber: 1,
      totalSteps,
      tone: 'ALERT',
      headline: 'TOXIC PVC/VINYL DETECTED — REJECT SHEET',
      dialogue:
        'NEVER laser-cut PVC or vinyl! Thermal decomposition releases lethal Hydrogen Chloride (HCl) / chlorine gas and permanently corrodes laser optics and linear rails.',
      checklistHint:
        'Reject PVC and select 4 mm S275 Mild Steel or 6 mm Cast Acrylic.',
      activeTrapOrFault: 'TOXIC_PVC_TRAP',
    };
  }

  // 3. Laser E-STOP Latched
  if (l.eStopLatched) {
    return {
      stationId: 'LASER',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'LASER · INTERLOCK · E-STOP LATCHED',
      stepNumber: 3,
      totalSteps,
      tone: 'CAUTION',
      headline: 'LASER E-STOP LATCHED — VERIFY BED CLEAR',
      dialogue:
        'The Class 4 laser beam shutter is locked via E-STOP. Inspect the cutting bed and optics window before resetting.',
      checklistHint: 'Confirm the bed is clear and click Release E-STOP.',
      activeTrapOrFault: 'LASER_ESTOP_LATCHED',
    };
  }

  // 4. Sequential Steps (Steps 2–4 once PVC is cleared)
  if (
    !l.ppeLaserGoggles ||
    !l.fumeExtractorOn ||
    !l.assistGasOn ||
    !l.focusCalibrated ||
    !l.lidClosed
  ) {
    return {
      stationId: 'LASER',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'LASER · STEP 2 · OPTICS & INTERLOCK',
      stepNumber: 2,
      totalSteps,
      tone: 'GUIDE',
      headline: 'ARM OD6+ OPTICS, EXHAUST & INTERLOCK LID',
      dialogue:
        'PVC hazard cleared. Complete Class 4 safety interlocks: wear OD6+ laser goggles, start HEPA/carbon exhaust, enable assist gas (O2/Air), set Z focus to 1.0 mm, and close the lid.',
      checklistHint:
        'Enable OD6+ Goggles, HEPA/Carbon Exhaust, Assist Gas, Z Focus 1mm, and Close Interlock Lid.',
      activeTrapOrFault: null,
    };
  }

  if (!l.cutCompleted) {
    const pct = Math.round(l.progress * 100);
    return {
      stationId: 'LASER',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: `LASER · STEP 3 · LIVE CUT (${pct}%)`,
      stepNumber: 3,
      totalSteps,
      tone: 'GUIDE',
      headline: l.laserRunning
        ? `LASER CUTTING ${sheetLabel} (${pct}%)`
        : l.progress > 0
          ? `RESUME LASER CUT ON ${sheetLabel} (${pct}%)`
          : `FIRE LASER JOB ON ${sheetLabel}`,
      dialogue: l.laserRunning
        ? `Cutting ${sheetLabel} (${pct}% complete). Keep your hand near Laser E-STOP in case of a material flare-up.`
        : `Optics, exhaust, and lid interlock verified for ${sheetLabel}. Fire the laser job and monitor the cut bed.`,
      checklistHint: l.laserRunning
        ? 'Monitor the cutting bed and hit Laser E-STOP if a flare-up alarm triggers.'
        : l.progress > 0
          ? 'Click Resume Cut to complete the laser sheet.'
          : `Click Fire Laser Job to cut ${sheetLabel}.`,
      activeTrapOrFault: null,
    };
  }

  // Step 4: Optical Kerf Width QA
  if (l.qaCorrect && l.flareFaultHandled) {
    if (criticalFaults > 0) {
      return {
        stationId: 'LASER',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: 'LASER · STEP 4 · CRITICAL FAULT GATE',
        stepNumber: 4,
        totalSteps,
        tone: 'CAUTION',
        headline: 'CRITICAL SAFETY FAULT BLOCKS BADGE',
        dialogue: `Kerf QA and flare-up recovery passed, but ${criticalFaults} critical safety fault(s) are recorded. Reset via Proctored Exam to earn a clean badge.`,
        checklistHint: 'Click Proctored Exam to clear critical safety faults and re-certify.',
        activeTrapOrFault: 'CRITICAL_SAFETY_RECORDED',
      };
    }
    return {
      stationId: 'LASER',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'LASER · STEP 4 · CERTIFIED READY',
      stepNumber: 4,
      totalSteps,
      tone: 'CELEBRATE',
      headline: 'FIBER & CO2 LASER BAY VERIFIED',
      dialogue:
        'You rejected toxic PVC, handled the bed flare-up via Laser E-STOP, and verified optical kerf width within 0.18 ±0.05 mm.',
      checklistHint: 'Proceed to Machining Bay or sign your Master Makerspace Credential.',
      activeTrapOrFault: null,
    };
  }

  if (l.qaSubmittedVerdict !== null && !l.qaCorrect) {
    return {
      stationId: 'LASER',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'LASER · STEP 4 · KERF QA MISMATCH',
      stepNumber: 4,
      totalSteps,
      tone: 'CAUTION',
      headline: 'KERF QA MISMATCH — CHECK 0.18 ±0.05 MM',
      dialogue: `Measured optical kerf is ${l.kerfMeasuredMm.toFixed(2)} mm against the 0.18 ±0.05 mm spec (0.13–0.23 mm passes). Re-evaluate the verdict.`,
      checklistHint: 'Click APPROVE KERF if within 0.13–0.23 mm, otherwise REJECT KERF.',
      activeTrapOrFault: null,
    };
  }

  if (l.qaCorrect && (!l.flareFaultHandled || criticalFaults > 0)) {
    return {
      stationId: 'LASER',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel:
        criticalFaults > 0
          ? 'LASER · STEP 4 · CRITICAL FAULT GATE'
          : 'LASER · STEP 4 · FAULT DRILL MISSED',
      stepNumber: 4,
      totalSteps,
      tone: 'CAUTION',
      headline:
        criticalFaults > 0
          ? 'KERF QA VERIFIED — CRITICAL SAFETY FAULT BLOCKS BADGE'
          : 'KERF QA VERIFIED — MISSED FLARE-UP DRILL',
      dialogue:
        criticalFaults > 0
          ? `Optical kerf QA is verified, but ${criticalFaults} critical safety fault(s)${!l.flareFaultHandled ? ' and missed bed flare-up E-STOP recovery' : ''} block badge certification.`
          : 'Optical kerf QA is verified, but the bed flare-up E-STOP recovery drill was not completed safely during the laser cut.',
      checklistHint: 'Click Proctored Exam to reset the bay and re-run cleanly to earn the badge.',
      activeTrapOrFault:
        criticalFaults > 0 ? 'CRITICAL_SAFETY_RECORDED' : 'FAULT_DRILL_MISSED',
    };
  }

  return {
    stationId: 'LASER',
    instructorName: INSTRUCTOR_NAME,
    instructorRole: INSTRUCTOR_ROLE,
    stationTitle,
    phaseLabel: 'LASER · STEP 4 · OPTICAL KERF QA',
    stepNumber: 4,
    totalSteps,
    tone: 'GUIDE',
    headline: `INSPECT OPTICAL KERF (${l.kerfMeasuredMm.toFixed(2)} MM)`,
    dialogue: `Laser sheet complete. Inspect the ${l.kerfMeasuredMm.toFixed(2)} mm optical kerf measurement against the 0.18 ±0.05 mm specification.`,
    checklistHint: 'Click APPROVE KERF or REJECT KERF to finish Laser QA.',
    activeTrapOrFault: null,
  };
}

export interface MachiningInstructorInput {
  machiningCert: MachiningCertState;
  criticalFaults: number;
}

export function getMachiningInstructorGuidance(
  input: MachiningInstructorInput
): InstructorGuidance {
  const { machiningCert: m, criticalFaults } = input;
  const stationTitle = 'CNC Mill & Lathe Metal Machining Bay';
  const totalSteps = 4;

  // 1. Active Fault: Coolant Starvation & Spindle Overload
  if (m.overloadFaultActive) {
    return {
      stationId: 'MACHINING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'MACHINING · COOLANT & OVERLOAD ALARM',
      stepNumber: 3,
      totalSteps,
      tone: 'ALERT',
      headline: 'COOLANT STARVED & OVERLOAD — COOLANT ON, 450–550 RPM',
      dialogue:
        'Coolant starvation plus the 1650 RPM surge drives effective surface speed Vc above 140 m/min (+65 m/min overload penalty), risking carbide insert shatter. Clearing requires Flood Coolant ON and <= 595 RPM.',
      checklistHint: !m.coolantOn
        ? 'Turn Flood Coolant ON first, then dial Spindle Speed down to 450–550 RPM (if coolant was enabled after lowering RPM, nudge the RPM slider within 450–550 RPM to clear the interlock).'
        : 'Dial Spindle Speed down to 450–550 RPM (<= 595 RPM; nudge the RPM slider if already in range) to clear the overload interlock.',
      activeTrapOrFault: 'COOLANT_OVERLOAD',
    };
  }

  // 2. Active Trap: Loose Gloves near rotating 3-jaw chuck
  if (m.ppeLooseGlovesTrap) {
    return {
      stationId: 'MACHINING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'MACHINING · ENTANGLEMENT TRAP',
      stepNumber: 1,
      totalSteps,
      tone: 'ALERT',
      headline: 'REMOVE LOOSE GLOVES NEAR CHUCK',
      dialogue:
        'Never wear gloves near a rotating 3-jaw lathe chuck or milling spindle! Loose fabric catches instantly and causes severe entanglement injury.',
      checklistHint: 'Click Loose Gloves (TRAP) to remove gloves immediately.',
      activeTrapOrFault: 'ENTANGLEMENT_TRAP',
    };
  }

  // 3. Active Trap: Chuck Key Still Seated
  if (!m.chuckKeyRemoved) {
    return {
      stationId: 'MACHINING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'MACHINING · PROJECTILE HAZARD',
      stepNumber: 1,
      totalSteps,
      tone: 'ALERT',
      headline: 'REMOVE YELLOW T-HANDLE CHUCK KEY',
      dialogue:
        'The yellow T-handle chuck key is still seated in the 3-jaw chuck! Starting the lathe spindle turns it into a lethal high-velocity projectile.',
      checklistHint: 'Click the yellow chuck key in 3D or Remove Chuck Key! in the HUD.',
      activeTrapOrFault: 'CHUCK_KEY_SEATED',
    };
  }

  // 4. Sequential Steps
  if (!m.ppeSafetyGlasses || !m.workholdingClamped || !m.guardDoorClosed) {
    return {
      stationId: 'MACHINING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'MACHINING · STEP 1 · WORKHOLDING & GUARD',
      stepNumber: 1,
      totalSteps,
      tone: 'GUIDE',
      headline: 'EQUIP GLASSES, CLAMP CHUCK & CLOSE GUARD',
      dialogue:
        'With the chuck key safely removed, equip ANSI safety glasses, tighten the 3-jaw chuck on the Ø40 mm 4140 steel bar, and close the splash guard door.',
      checklistHint:
        'Enable Safety Glasses, Tighten 3-Jaw Chuck, and Close Guard Door.',
      activeTrapOrFault: null,
    };
  }

  if (!m.coolantOn || !m.edgeFinderZeroed) {
    return {
      stationId: 'MACHINING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'MACHINING · STEP 2 · COOLANT & DATUM',
      stepNumber: 2,
      totalSteps,
      tone: 'GUIDE',
      headline: 'ENABLE FLOOD COOLANT & ZERO TOOL',
      dialogue:
        'Turning 4140 alloy steel with carbide requires continuous flood coolant to prevent thermal shock, plus an edge-finder zero on the anchor bushing datum.',
      checklistHint: 'Turn Flood Coolant ON and click Zero Tool / Edge-Finder.',
      activeTrapOrFault: null,
    };
  }

  if (!m.cutCompleted) {
    const pct = Math.round(m.progress * 100);
    if (m.spindleRpm < 440 || m.spindleRpm > 1070) {
      return {
        stationId: 'MACHINING',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: 'MACHINING · STEP 3 · RPM TUNING',
        stepNumber: 3,
        totalSteps,
        tone: 'CAUTION',
        headline: `ADJUST RPM (${m.spindleRpm} RPM OUT OF OPTIMAL BAND)`,
        dialogue: `For Ø40 mm 4140 steel, carbide cutting speed Vc should stay in 55–135 m/min (440–1070 RPM). ${m.spindleRpm} RPM risks rubbing or thermal tool overload.`,
        checklistHint: 'Set Spindle Speed within 440–1070 RPM and press Spindle Start.',
        activeTrapOrFault: null,
      };
    }

    return {
      stationId: 'MACHINING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: `MACHINING · STEP 3 · LIVE TURNING (${pct}%)`,
      stepNumber: 3,
      totalSteps,
      tone: 'GUIDE',
      headline: m.spindleRunning
        ? `TURNING 4140 ANCHOR BUSHING (${pct}%)`
        : m.progress > 0
          ? `RESUME SPINDLE (${pct}%)`
          : `SPINDLE START AT ${m.spindleRpm} RPM`,
      dialogue: m.spindleRunning
        ? `Turning Ø40 mm 4140 steel bushing (${pct}% complete) at ${m.spindleRpm} RPM. Watch coolant flow and Vc telemetry for overload faults.`
        : `Setup verified at ${m.spindleRpm} RPM (within 440–1070 RPM / 55–135 m/min Vc). Start the spindle and monitor for coolant starvation.`,
      checklistHint: m.spindleRunning
        ? 'Monitor Vc and coolant status until the machining cycle reaches 100%.'
        : m.progress > 0
          ? 'Click Resume Spindle to complete turning.'
          : 'Click Spindle Start to begin machining the anchor bushing.',
      activeTrapOrFault: null,
    };
  }

  // Step 4: Digital Micrometer Bore QA
  if (m.qaCorrect && m.overloadFaultHandled) {
    if (criticalFaults > 0) {
      return {
        stationId: 'MACHINING',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: 'MACHINING · STEP 4 · CRITICAL FAULT GATE',
        stepNumber: 4,
        totalSteps,
        tone: 'CAUTION',
        headline: 'CRITICAL SAFETY FAULT BLOCKS BADGE',
        dialogue: `Micrometer QA and overload recovery passed, but ${criticalFaults} critical safety fault(s) remain logged. Clear faults before signing.`,
        checklistHint: 'Click Proctored Exam to reset critical safety faults and re-certify.',
        activeTrapOrFault: 'CRITICAL_SAFETY_RECORDED',
      };
    }
    return {
      stationId: 'MACHINING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'MACHINING · STEP 4 · CERTIFIED READY',
      stepNumber: 4,
      totalSteps,
      tone: 'CELEBRATE',
      headline: 'CNC MILL & LATHE BAY VERIFIED',
      dialogue:
        'You removed the chuck key, recovered from coolant starvation & spindle overload, and rejected the oversize 20.09 mm H7 bore.',
      checklistHint: 'Sign your Master 5-Bay Makerspace Credential via SHA-256.',
      activeTrapOrFault: null,
    };
  }

  if (m.qaSubmittedVerdict !== null && !m.qaCorrect) {
    return {
      stationId: 'MACHINING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'MACHINING · STEP 4 · BORE QA MISMATCH',
      stepNumber: 4,
      totalSteps,
      tone: 'CAUTION',
      headline: `OVERSIZE ${m.micrometerMm.toFixed(2)} MM BORE MUST BE REJECTED`,
      dialogue: `Digital micrometer reads ${m.micrometerMm.toFixed(2)} mm against the Ø20.00 ±0.05 mm H7 bushing spec (19.95–20.05 mm). Accepting 20.09 mm leaves excessive anchor play.`,
      checklistHint: 'Click REJECT (Oversize) to record the correct QA inspection verdict.',
      activeTrapOrFault: null,
    };
  }

  if (m.qaCorrect && (!m.overloadFaultHandled || criticalFaults > 0)) {
    return {
      stationId: 'MACHINING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel:
        criticalFaults > 0
          ? 'MACHINING · STEP 4 · CRITICAL FAULT GATE'
          : 'MACHINING · STEP 4 · FAULT DRILL MISSED',
      stepNumber: 4,
      totalSteps,
      tone: 'CAUTION',
      headline:
        criticalFaults > 0
          ? 'BORE QA VERIFIED — CRITICAL SAFETY FAULT BLOCKS BADGE'
          : 'BORE QA VERIFIED — MISSED OVERLOAD DRILL',
      dialogue:
        criticalFaults > 0
          ? `Digital micrometer QA is verified, but ${criticalFaults} critical safety fault(s)${!m.overloadFaultHandled ? ' and missed coolant/overload recovery' : ''} block badge certification.`
          : 'Digital micrometer QA is verified, but the coolant starvation and spindle overload drill was not completed safely.',
      checklistHint: 'Click Proctored Exam to reset the bay and re-run cleanly to earn the badge.',
      activeTrapOrFault:
        criticalFaults > 0 ? 'CRITICAL_SAFETY_RECORDED' : 'FAULT_DRILL_MISSED',
    };
  }

  return {
    stationId: 'MACHINING',
    instructorName: INSTRUCTOR_NAME,
    instructorRole: INSTRUCTOR_ROLE,
    stationTitle,
    phaseLabel: 'MACHINING · STEP 4 · MICROMETER QA',
    stepNumber: 4,
    totalSteps,
    tone: 'GUIDE',
    headline: `INSPECT BORE (${m.micrometerMm.toFixed(2)} MM)`,
    dialogue: `Turning finished. Measure the anchor bushing bore (${m.micrometerMm.toFixed(2)} mm) against the Ø20.00 ±0.05 mm H7 tolerance.`,
    checklistHint: 'Click REJECT (Oversize) if outside 19.95–20.05 mm, or APPROVE BORE if in spec.',
    activeTrapOrFault: null,
  };
}

export interface CommunityInstructorInput {
  community: CommunityPlan;
  selectedBuilding: BuildingConfig | undefined;
  cutList: CommunityCutListResult;
  xrayStructuralMode: boolean;
}

export function getCommunityInstructorGuidance(
  input: CommunityInstructorInput
): InstructorGuidance {
  const { community, selectedBuilding, cutList, xrayStructuralMode } = input;
  const stationTitle = 'Stage 01 · Community Site & Skylark Planner';
  const totalSteps = 4;

  const firstError = cutList.allValidationIssues.find((i) => i.severity === 'ERROR');
  if (firstError) {
    return {
      stationId: 'COMMUNITY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STAGE 01 · STRUCTURAL VALIDATION ERROR',
      stepNumber: 2,
      totalSteps,
      tone: 'ALERT',
      headline: `FIX STRUCTURAL ERROR ON ${firstError.buildingCode}`,
      dialogue: `${firstError.buildingCode}: ${firstError.message}`,
      checklistHint: `Select plot ${firstError.buildingCode} and adjust its Skylark series, span, storeys, or openings to clear the structural error.`,
      activeTrapOrFault: 'STRUCTURAL_VALIDATION_ERROR',
    };
  }

  if (xrayStructuralMode) {
    return {
      stationId: 'COMMUNITY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STAGE 01 · X-RAY STRUCTURAL INSPECTION',
      stepNumber: 3,
      totalSteps,
      tone: 'GUIDE',
      headline: 'X-RAY: 600 MM SKYLARK CASSETTES & BOWTIES',
      dialogue: `X-Ray mode exposes the internal 600 mm Skylark cassette ribs, wall/roof portals, and bowtie connectors across ${community.buildings.length} plot(s) (${cutList.totalBlockCount} cassettes, ${cutList.totalSheets} × 18 mm sheets).`,
      checklistHint:
        'Inspect cassette framing or toggle X-Ray off, then advance to Stage 03 Facility & Stock or Stage 04 Cut Lists.',
      activeTrapOrFault: null,
    };
  }

  if (!selectedBuilding) {
    return {
      stationId: 'COMMUNITY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STAGE 01 · SELECT PLOT',
      stepNumber: 1,
      totalSteps,
      tone: 'GUIDE',
      headline: `SITE READY: ${community.buildings.length} PLOT(S) · ${cutList.totalSheets} SHEETS`,
      dialogue: `${community.name} contains ${community.buildings.length} building plot(s) totaling ${cutList.totalBlockCount} Skylark cassettes and ${cutList.totalSheets} nested 18 mm sheets.`,
      checklistHint:
        'Click any building in 3D or the sidebar to configure its Skylark series, span, and roof.',
      activeTrapOrFault: null,
    };
  }

  return {
    stationId: 'COMMUNITY',
    instructorName: INSTRUCTOR_NAME,
    instructorRole: INSTRUCTOR_ROLE,
    stationTitle,
    phaseLabel: 'STAGE 01 · COMMUNITY PLAN VALIDATED',
    stepNumber: 4,
    totalSteps,
    tone: 'GUIDE',
    headline: `${selectedBuilding.code} (${selectedBuilding.series}) · ${cutList.totalBlockCount} CASSETTES`,
    dialogue: `${community.buildings.length} plot(s) validated with 0 structural errors: ${cutList.totalBlockCount} cassettes nested onto ${cutList.totalSheets} × 18 mm sheets. Active plot ${selectedBuilding.code} uses ${selectedBuilding.series} (${selectedBuilding.roofType}).`,
    checklistHint:
      'Toggle X-Ray to inspect 600 mm cassette ribs, or proceed to Stage 03 Facility & Stock / Stage 04 Cut Lists.',
    activeTrapOrFault: null,
  };
}

export interface FacilityInstructorInput {
  facilityConfig: MakerspaceFacilityConfig;
  bom: MakerspaceInfrastructureBom;
}

export function getFacilityInstructorGuidance(
  input: FacilityInstructorInput
): InstructorGuidance {
  const { facilityConfig, bom } = input;
  const stationTitle = 'Stage 03 · Makerspace Facility & Stock Planner';
  const totalSteps = 4;

  const firstCritical = bom.safetyIssues.find((i) => i.severity === 'CRITICAL');
  if (firstCritical) {
    const stepNumber =
      firstCritical.code === 'NFPA_51B_HOTWORK_VIOLATION'
        ? 1
        : firstCritical.code === 'COMBUSTIBLE_DUST_EXPLOSION'
          ? 2
          : 3;

    return {
      stationId: 'MAKERSPACE',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STAGE 03 · CRITICAL SAFETY VIOLATION',
      stepNumber,
      totalSteps,
      tone: 'ALERT',
      headline: firstCritical.title.toUpperCase(),
      dialogue: `${firstCritical.code}: ${firstCritical.message}`,
      checklistHint: firstCritical.remediation,
      activeTrapOrFault: firstCritical.code,
    };
  }

  const firstWarning = bom.safetyIssues.find((i) => i.severity === 'WARNING');
  if (firstWarning) {
    return {
      stationId: 'MAKERSPACE',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STAGE 03 · INFRASTRUCTURE CAUTION',
      stepNumber: 3,
      totalSteps,
      tone: 'CAUTION',
      headline: firstWarning.title.toUpperCase(),
      dialogue: `${firstWarning.code}: ${firstWarning.message}`,
      checklistHint: firstWarning.remediation,
      activeTrapOrFault: firstWarning.code,
    };
  }

  return {
    stationId: 'MAKERSPACE',
    instructorName: INSTRUCTOR_NAME,
    instructorRole: INSTRUCTOR_ROLE,
    stationTitle,
    phaseLabel: 'STAGE 03 · FACILITY CODE COMPLIANT',
    stepNumber: 4,
    totalSteps,
    tone: 'CELEBRATE',
    headline: `FACILITY READY · ${bom.woodToWeldSeparationM} M SEPARATION · ${bom.diversifiedLoadKva}/${facilityConfig.mainSupplyKva} KVA`,
    dialogue: `All NFPA 51B, dust-spark isolation, and 400V 3-phase checks pass (${bom.threePhaseAmps400V} A @ 400V, €${bom.totalEquipmentCostEur.toLocaleString('en-US')} total CapEx).`,
    checklistHint:
      'Launch Stage 04 XR Safety Zoning or inspect Stage 03 All 4 Cut Lists.',
    activeTrapOrFault: null,
  };
}

export interface CutListInstructorInput {
  activeDiscipline: CutListDisciplineGuide;
  cutList: CommunityCutListResult;
  fabrication: MultiProcessFabricationResult;
  activeSheetIndex: number;
  activeLaserSheetIndex: number;
  batchMode: NestingOptions['batchMode'];
}

export function getCutListInstructorGuidance(
  input: CutListInstructorInput
): InstructorGuidance {
  const {
    activeDiscipline,
    cutList,
    fabrication,
    activeSheetIndex,
    activeLaserSheetIndex,
    batchMode,
  } = input;
  const stationTitle = 'Stage 04 · Multi-Shop Material Cut Lists';
  const totalSteps = 4;

  switch (activeDiscipline) {
    case 'WOOD_CNC': {
      const sheet = cutList.sheets[activeSheetIndex] ?? cutList.sheets[0];
      const sheetCode = sheet?.sheetCode ?? 'SH-001';
      return {
        stationId: 'CUTLIST',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: 'STAGE 04 · WOOD CNC 2D NESTING',
        stepNumber: 1,
        totalSteps,
        tone: 'GUIDE',
        headline: `${cutList.totalSheets} PLYWOOD SHEETS · ${cutList.averageUtilizationPct}% AVG YIELD`,
        dialogue: `Active sheet ${sheetCode} (${batchMode === 'COMMUNITY_POOLED' ? 'pooled' : 'per-building'}, ${cutList.batchComparison.sheetsSavedByPooling} sheets saved by pooling). Inspect all 7 WikiHouse R12 DXF layers—inside cuts, dog-bones, DONOTCUT suppression, and outside cut-last—before routing.`,
        checklistHint: `Click Load Sheet onto VR/XR CNC Bed to machine ${sheetCode} in Stage 04.`,
        activeTrapOrFault: null,
      };
    }

    case 'LASER': {
      const laserSheet =
        fabrication.laser.sheets[activeLaserSheetIndex] ?? fabrication.laser.sheets[0];
      const sheetCode = laserSheet?.sheetCode ?? 'LS-001';
      return {
        stationId: 'CUTLIST',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: 'STAGE 04 · LASER 2D SHEET NESTING',
        stepNumber: 2,
        totalSteps,
        tone: 'GUIDE',
        headline: `${fabrication.laser.steelSheetsCount}× STEEL + ${fabrication.laser.acrylicSheetsCount}× ACRYLIC · ${sheetCode}`,
        dialogue: `Nested ${fabrication.laser.steelSheetsCount} × 4 mm S275 mild steel and ${fabrication.laser.acrylicSheetsCount} × 6 mm cast acrylic sheets (viewing ${sheetCode}). Never load PVC or vinyl onto the laser bed due to lethal HCl gas.`,
        checklistHint: 'Export Laser R12 DXF or open the Stage 04 Laser Bay certification.',
        activeTrapOrFault: null,
      };
    }

    case 'WELDING': {
      return {
        stationId: 'CUTLIST',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: 'STAGE 04 · WELDING 1D STOCK & CONSUMABLES',
        stepNumber: 3,
        totalSteps,
        tone: 'GUIDE',
        headline: `${fabrication.welding.totalBars6m}× 6M BARS · ${fabrication.welding.totalWeldSeamM} M SEAM`,
        dialogue: `Packed onto ${fabrication.welding.totalBars6m} × 6,000 mm steel bars with 3 mm cold-saw kerf. Total weldment demand: ${fabrication.welding.totalWeldSeamM} m seam, ${fabrication.welding.migWireKg} kg ER70S-6 wire, and ${fabrication.welding.shieldingGasCylinders50L} × 50 L Ar/CO2 cylinders.`,
        checklistHint: 'Review 1D bar offcuts or open Stage 04 Welding Bay certification.',
        activeTrapOrFault: null,
      };
    }

    case 'MACHINING': {
      return {
        stationId: 'CUTLIST',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: 'STAGE 04 · MACHINING 1D BAR & SPEEDS/FEEDS',
        stepNumber: 4,
        totalSteps,
        tone: 'GUIDE',
        headline: `${fabrication.machining.totalBars3m}× 3M BARS · ${fabrication.machining.avgBarUtilizationPct}% YIELD`,
        dialogue: `Precision bar stock packed onto ${fabrication.machining.totalBars3m} × 3,000 mm bars (${fabrication.machining.avgBarUtilizationPct}% utilization). Follow the Vc -> RPM table for Ø40 mm 4140 steel anchor bushings, robot drive axles, and 6061-T6 hubs.`,
        checklistHint: 'Verify Vc -> RPM speeds/feeds or open Stage 05 Machining Bay certification.',
        activeTrapOrFault: null,
      };
    }

    case 'ROBOT_COTS': {
      return {
        stationId: 'CUTLIST',
        instructorName: INSTRUCTOR_NAME,
        instructorRole: INSTRUCTOR_ROLE,
        stationTitle,
        phaseLabel: 'STAGE 04 · ROBOT ELECTRONICS & COTS BOM',
        stepNumber: 4,
        totalSteps,
        tone: 'GUIDE',
        headline: '48V POWER, CAN-FD, LIDAR & PAYLOAD PROCUREMENT BOM',
        dialogue:
          'Pair your fabricated CNC decks, laser ISO plates, welded sub-frames, and machined H7 wheel hubs with the 48V LiFePO₄ battery pack, pre-charge contactor, hardwired Category-3 E-Stop relay, and 360° safety LiDAR before entering Bay 6 Assembly.',
        checklistHint: 'Review unit CapEx savings vs OEM and jump straight into Bay 6 ESD Robot Assembly.',
        activeTrapOrFault: null,
      };
    }
  }
}

export interface RobotConfiguratorInstructorInput {
  robotFleet: RobotFleetPlan;
  robotBom: RobotBomResult;
  explodedFactor: number;
  cutListScope: CutListScope;
}

export function getRobotConfiguratorInstructorGuidance(
  input: RobotConfiguratorInstructorInput
): InstructorGuidance {
  const { robotBom, explodedFactor, cutListScope } = input;
  const stationTitle = 'Stage 02 · Modular Robot Configurator';
  return {
    stationId: 'ROBOT_DESIGN',
    instructorName: INSTRUCTOR_NAME,
    instructorRole: INSTRUCTOR_ROLE,
    stationTitle,
    phaseLabel: explodedFactor > 0.25 ? 'EXPLODED SUBASSEMBLY INSPECTOR' : 'MODULAR ROBOT ARCHITECTURE',
    stepNumber: explodedFactor > 0.25 ? 2 : 1,
    totalSteps: 3,
    tone: 'GUIDE',
    headline: `${robotBom.quantity}× ${robotBom.baseSpec.name.toUpperCase()} · SAVES €${robotBom.totalBatchSavingsEur.toLocaleString()}`,
    dialogue: `Configuring ${robotBom.quantity}× ${robotBom.robotLabel} (${robotBom.woodPartsCount} CNC wood parts, ${robotBom.laserPartsCount} laser plates/domes, ${robotBom.weldingPiecesCount} welded tubes, ${robotBom.machinedPartsCount} machined axles/hubs). Active cut-list scope: ${cutListScope}.`,
    checklistHint:
      'Swap Base Chassis or Hot-Swap Payload, drag Exploded View to inspect each bay’s parts, then open Cut Lists or Bay 6 VR Assembly.',
    activeTrapOrFault: null,
  };
}

export interface RobotAssemblyInstructorInput {
  asm: RobotAssemblyCertState;
  robotLabel: string;
  criticalFaults: number;
}

export function getRobotAssemblyInstructorGuidance(
  input: RobotAssemblyInstructorInput
): InstructorGuidance {
  const { asm, robotLabel, criticalFaults } = input;
  const stationTitle = 'Bay 6 · ESD Modular Robot Assembly & 48V Wiring';
  const totalSteps = 8;
  const elec = evaluateAssemblyElectricalSafety(asm);

  if (asm.metalJewelryTrapActive) {
    return {
      stationId: 'ROBOT_ASSEMBLY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 1 · 48V DC ARC-FLASH TRAP',
      stepNumber: 1,
      totalSteps,
      tone: 'ALERT',
      headline: 'REMOVE METAL WATCH & UNINSULATED TOOLS BEFORE 48V WORK',
      dialogue:
        'A 48V 40Ah LiFePO₄ battery pack delivers >500 A short-circuit current instantly. A metal watch strap or uninsulated wrench across the bus bars causes severe arc-flash burns and welded metal.',
      checklistHint: 'Click Remove Metal Watch / Conductive Jewelry in Step 1 before connecting power.',
      activeTrapOrFault: 'METAL_JEWELRY_ARC_TRAP',
    };
  }

  if (!asm.ppeSafetyGlasses || !asm.ppeEsdWristStrap || !asm.esdMatGrounded) {
    return {
      stationId: 'ROBOT_ASSEMBLY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 1 · ESD & PPE GROUNDING',
      stepNumber: 1,
      totalSteps,
      tone: 'GUIDE',
      headline: 'PUT ON SAFETY GLASSES & GROUND ESD WRIST STRAP + MAT',
      dialogue: `Welcome to the ESD Robot Assembly Bench for ${robotLabel}. Verify ANSI/ESD S20.20 1 MΩ grounding on both your wrist strap and workbench mat before handling the smart BMS or CAN-FD compute node.`,
      checklistHint: 'Enable Safety Glasses, ESD Wrist Strap, and Grounded ESD Workbench Mat.',
      activeTrapOrFault: null,
    };
  }

  if (!asm.frameSeatedOnJig || !asm.cncDeckMounted) {
    return {
      stationId: 'ROBOT_ASSEMBLY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 2 · CHASSIS & CNC DECK FIT-UP',
      stepNumber: 2,
      totalSteps,
      tone: 'GUIDE',
      headline: !asm.frameSeatedOnJig
        ? 'SEAT WELDED STEEL CHASSIS SUB-FRAME ON CNC FIXTURE JIG'
        : 'MOUNT 18 MM BIRCH CNC STRUCTURAL BATTERY DECK',
      dialogue: !asm.frameSeatedOnJig
        ? 'Lock the MIG/TIG-welded perimeter tube chassis onto the WikiHouse-cut alignment jig so all four wheel axes stay square within 1.5 mm.'
        : 'Bolt the 18 mm birch plywood structural deck with its 9 mm half-milled LiFePO₄ battery pocket directly onto the welded chassis rails.',
      checklistHint: !asm.frameSeatedOnJig
        ? 'Click Seat Welded Chassis Frame on the workbench or HUD.'
        : 'Click Mount 18 mm CNC Birch Deck.',
      activeTrapOrFault: null,
    };
  }

  if (!asm.machinedHubsInstalled || !asm.torqueAuditPassed) {
    return {
      stationId: 'ROBOT_ASSEMBLY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 3 · AXLES, H7 HUBS & TORQUE TRAP',
      stepNumber: 3,
      totalSteps,
      tone: asm.machinedHubsInstalled && !asm.torqueAuditPassed ? 'CAUTION' : 'GUIDE',
      headline: !asm.machinedHubsInstalled
        ? 'INSTALL MACHINED 4140 DRIVE AXLES & H7 WHEEL HUBS'
        : `UNDER-TORQUED WHEEL HUB DETECTED (${asm.hubTorqueNm} N·m vs 28 N·m SPEC)`,
      dialogue: !asm.machinedHubsInstalled
        ? 'Press-fit the lathe-turned 4140 alloy drive axles and CNC-milled Ø20 H7 aluminum bearing housings into the chassis mounts.'
        : `Warning: Front-left M10 hub fastener reads only ${asm.hubTorqueNm} N·m! Running a 120 kg mobile robot on under-torqued wheel hubs shears the drive key under braking.`,
      checklistHint: !asm.machinedHubsInstalled
        ? 'Click Install Machined 4140 Axles & H7 Hubs.'
        : 'Run Digital Torque Wrench Audit to torque all hubs to 28 N·m with threadlocker.',
      activeTrapOrFault: asm.machinedHubsInstalled && !asm.torqueAuditPassed ? 'UNDER_TORQUED_HUB_TRAP' : null,
    };
  }

  if (!asm.laserBracketsAndPlateMounted || !asm.payloadModuleLocked) {
    return {
      stationId: 'ROBOT_ASSEMBLY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 4 · LASER ISO PLATE & HOT-SWAP PAYLOAD',
      stepNumber: 4,
      totalSteps,
      tone: 'GUIDE',
      headline: !asm.laserBracketsAndPlateMounted
        ? 'MOUNT LASER-CUT GUSSETS, ISO QUICK-SWAP PLATE & LIDAR DOME'
        : 'LOCK HOT-SWAP PAYLOAD MODULE ONTO ISO INTERFACE',
      dialogue: !asm.laserBracketsAndPlateMounted
        ? 'Install the 4 mm laser-cut corner gussets, universal ISO quick-swap mounting plate, and 6 mm cast acrylic 360° LiDAR optical guard.'
        : 'Seat the active modular payload onto the ISO quick-swap plate and engage all four machined stainless locking pins.',
      checklistHint: !asm.laserBracketsAndPlateMounted
        ? 'Click Mount Laser Brackets, ISO Plate & LiDAR Dome.'
        : 'Click Lock Hot-Swap Payload Module.',
      activeTrapOrFault: null,
    };
  }

  if (!asm.preChargeResistorVerified || !asm.polarityVerified) {
    return {
      stationId: 'ROBOT_ASSEMBLY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 5 · 48V PRE-CHARGE & POLARITY GATE',
      stepNumber: 5,
      totalSteps,
      tone: 'CAUTION',
      headline: 'VERIFY 50 Ω PRE-CHARGE CIRCUIT & 48V POLARITY FIRST',
      dialogue:
        'Slamming a raw 48V LiFePO₄ pack into uncharged motor-controller bus capacitors welds main contactors shut. Verify multimeter polarity (+48.6 V) and engage the 50 Ω pre-charge resistor before closing power.',
      checklistHint: 'Verify 48V Polarity and Engage 50 Ω Pre-Charge Circuit in Step 5.',
      activeTrapOrFault: 'PRECHARGE_BYPASS_TRAP',
    };
  }

  if (!asm.canBusVerified || !asm.hardwiredEStopContinuityVerified) {
    return {
      stationId: 'ROBOT_ASSEMBLY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 6 · CAN-FD 60 Ω & HARDWIRED E-STOP',
      stepNumber: 6,
      totalSteps,
      tone: 'GUIDE',
      headline: !asm.canBusVerified
        ? `CAN-FD BUS READS ${asm.canTerminationOhms} Ω — INSTALL 2ND 120 Ω TERMINATOR`
        : 'VERIFY DUAL-CHANNEL HARDWIRED E-STOP CONTINUITY (ISO 13849-1)',
      dialogue: !asm.canBusVerified
        ? 'A healthy CAN-FD bus requires two 120 Ω end-resistors in parallel (= 60.0 Ω). A missing terminator causes packet reflections and dropped drive commands.'
        : 'Never rely on software-only E-Stop. Confirm the Category-3 mushroom button physically breaks the dual-channel STO contactor coil circuit.',
      checklistHint: !asm.canBusVerified
        ? 'Click Install 2nd 120 Ω Terminator to bring bus resistance to 60.0 Ω.'
        : 'Click Verify Dual-Channel Hardwired E-Stop Continuity.',
      activeTrapOrFault: !asm.canBusVerified ? 'CAN_TERMINATION_OPEN' : null,
    };
  }

  if (!asm.smokeTestPassed) {
    return {
      stationId: 'ROBOT_ASSEMBLY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 7 · 5A CURRENT-LIMITED SMOKE TEST',
      stepNumber: 7,
      totalSteps,
      tone: 'GUIDE',
      headline: 'RUN 5A CURRENT-LIMITED BENCH POWER-UP SMOKE TEST',
      dialogue: `${elec.advice} Power up via the current-limited bench supply first so any wiring short clamps safely at 5 A instead of vaporizing harness traces.`,
      checklistHint: 'Click Run 5A Bench Smoke Test on the power supply or HUD.',
      activeTrapOrFault: null,
    };
  }

  if (!asm.qaCorrect) {
    return {
      stationId: 'ROBOT_ASSEMBLY',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 8 · INSULATION RESISTANCE QA',
      stepNumber: 8,
      totalSteps,
      tone: 'CAUTION',
      headline: `MEGOHMMETER READS ${asm.insulationResistanceMOhm.toFixed(1)} MΩ (SPEC ≥ 10.0 MΩ)`,
      dialogue: `Chassis-to-48V insulation test measures ${asm.insulationResistanceMOhm.toFixed(1)} MΩ against the >= 10.0 MΩ safety floor — indicating a pinched wire touching the welded steel chassis! Submit the correct QA verdict.`,
      checklistHint: 'Compare 0.4 MΩ against >= 10.0 MΩ spec and click FAIL / Reject & Re-Route.',
      activeTrapOrFault: 'PINCHED_HARNESS_INSULATION',
    };
  }

  return {
    stationId: 'ROBOT_ASSEMBLY',
    instructorName: INSTRUCTOR_NAME,
    instructorRole: INSTRUCTOR_ROLE,
    stationTitle,
    phaseLabel: 'BAY 6 CERTIFIED · READY FOR TEST CELL',
    stepNumber: 8,
    totalSteps,
    tone: criticalFaults === 0 ? 'CELEBRATE' : 'CAUTION',
    headline:
      criticalFaults === 0
        ? 'ROBOT ASSEMBLY & 48V WIRING CERTIFIED — ADVANCE TO BAY 7 TEST CELL'
        : `ASSEMBLY COMPLETE WITH ${criticalFaults} SAFETY FAULT(S)`,
    dialogue:
      criticalFaults === 0
        ? `Outstanding build on ${robotLabel}! Every fabricated part, torque spec, 48V pre-charge, CAN-FD bus, and E-Stop relay passed inspection.`
        : 'Review your critical safety audit trail and run a clean Proctored Exam pass to clear safety faults.',
    checklistHint: 'Switch to Bay 7 (Robot Safety Test Cell) to execute dynamic ISO commissioning!',
    activeTrapOrFault: null,
  };
}

export interface RobotTestingInstructorInput {
  test: RobotTestingCertState;
  robotLabel: string;
  criticalFaults: number;
}

export function getRobotTestingInstructorGuidance(
  input: RobotTestingInstructorInput
): InstructorGuidance {
  const { test, robotLabel, criticalFaults } = input;
  const stationTitle = 'Bay 7 · ISO 3691-4 / 15066 Robot Test Cell';
  const totalSteps = 7;
  const tel = evaluateRobotTestTelemetry(test);

  if (test.obstacleFaultActive) {
    return {
      stationId: 'ROBOT_TESTING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'FAULT DRILL 1 · ISO 3691-4 INTRUSION',
      stepNumber: 4,
      totalSteps,
      tone: 'ALERT',
      headline: 'PEDESTRIAN INSIDE 0.6 M LIDAR CONE — LATCH E-STOP & CLEAR!',
      dialogue:
        'Test mannequin entered the 0.6 m Red Protective Stop field with simulated LiDAR latency! Latch E-Stop immediately, then clear the obstacle from the arena before resetting.',
      checklistHint: test.eStopLatched
        ? 'E-Stop latched! Click Clear Active Fault & Reset Safety Interlock.'
        : 'Click Latch Wireless E-Stop IMMEDIATELY, then clear the obstacle.',
      activeTrapOrFault: 'OBSTACLE_INTRUSION',
    };
  }

  if (test.overCurrentFaultActive) {
    return {
      stationId: 'ROBOT_TESTING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'FAULT DRILL 2 · ISO/TS 15066 OVER-CURRENT',
      stepNumber: 5,
      totalSteps,
      tone: 'ALERT',
      headline: `ACTUATOR STALL (${tel.motorCurrentA} A / ${tel.contactForceN} N) — TRIGGER STO!`,
      dialogue:
        'Wheel/payload jam spiked drive current above 25 A and contact force to 162 N (exceeding ISO/TS 15066 140 N collaborative limit). Latch Safe Torque Off (E-Stop) and clear the jam.',
      checklistHint: test.eStopLatched
        ? 'STO engaged! Click Clear Jam & Cool Motor before resuming run.'
        : 'Latch Wireless E-Stop (Safe Torque Off) immediately, then clear jam.',
      activeTrapOrFault: 'ACTUATOR_OVERCURRENT_STO',
    };
  }

  if (test.watchdogFaultActive) {
    return {
      stationId: 'ROBOT_TESTING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'FAULT DRILL 3 · COMMS WATCHDOG TIMEOUT',
      stepNumber: 6,
      totalSteps,
      tone: 'ALERT',
      headline: 'CAN-FD / y8-app HEARTBEAT LOST (380 ms) — VERIFY FAIL-SAFE BRAKE',
      dialogue:
        'Telemetry heartbeat dropped beyond the 250 ms safety watchdog. Confirm electromechanical parking brakes locked fail-safe (0.0 m/s, zero coasting), then restore comms heartbeat.',
      checklistHint: 'Click Verify Brake Lock & Restore Heartbeat to resume commissioning run.',
      activeTrapOrFault: 'COMMS_WATCHDOG_LOSS',
    };
  }

  if (
    !test.interlockGateClosed ||
    !test.lightCurtainArmed ||
    !test.wirelessEStopPaired ||
    !test.deadManSwitchEngaged
  ) {
    return {
      stationId: 'ROBOT_TESTING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 1 · TEST CELL PERIMETER & DEAD-MAN',
      stepNumber: 1,
      totalSteps,
      tone: 'GUIDE',
      headline: 'ARM SAFETY GATE, LIGHT CURTAIN, E-STOP & DEAD-MAN SWITCH',
      dialogue: `Before energizing drive wheels on ${robotLabel}, close the ISO 3691-4 perimeter gate, arm the optical light curtain, pair the wireless E-Stop, and hold the 3-position Dead-Man Enabling Switch in its center live detent.`,
      checklistHint: 'Complete all 4 Perimeter & Pendant safety gates in Step 1.',
      activeTrapOrFault: null,
    };
  }

  if (
    !test.imuZeroed ||
    !test.encodersVerified ||
    !test.lidarSafetyZonesVerified ||
    !test.bmsBalanceVerified
  ) {
    return {
      stationId: 'ROBOT_TESTING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 2 · STATIC SENSOR & BMS CALIBRATION',
      stepNumber: 2,
      totalSteps,
      tone: 'GUIDE',
      headline: 'CALIBRATE IMU, ENCODERS, 360° LIDAR CONES & BMS BALANCE',
      dialogue: `Verify IMU horizon zero, wheel encoder parity, 1.8 m Warning / 0.6 m Protective Stop LiDAR safety rings, and LiFePO₄ cell delta (${test.bmsCellDeltaMv} mV < 30 mV limit).`,
      checklistHint: 'Complete all 4 static calibration checks in Step 2.',
      activeTrapOrFault: null,
    };
  }

  if (!test.testCompleted) {
    return {
      stationId: 'ROBOT_TESTING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: test.testRunning
        ? `STEP 3 · LIVE COMMISSIONING (${Math.round(test.progress * 100)}%)`
        : 'STEP 3 · LAUNCH DYNAMIC COMMISSIONING',
      stepNumber: 3,
      totalSteps,
      tone: 'GUIDE',
      headline: test.testRunning
        ? `AUTONOMOUS RUN ACTIVE · ${tel.speedMs.toFixed(1)} m/s · STOP ${tel.estimatedStopDistanceM.toFixed(2)} m`
        : 'START AUTONOMOUS TEST-CELL COMMISSIONING RUN',
      dialogue: test.testRunning
        ? `Monitoring ${robotLabel} live at ${tel.speedMs.toFixed(1)} m/s (${tel.motorCurrentA} A, ${tel.motorTempC} °C, CAN ${tel.canHeartbeatMs} ms). Stay ready on the wireless E-Stop for obstacle, force-limit, and comms-watchdog drills!`
        : 'All perimeter gates and calibrations passed. Launch the dynamic trajectory to prove ISO 3691-4 obstacle braking, ISO/TS 15066 force-limit STO, and watchdog fail-safe.',
      checklistHint: test.testRunning
        ? 'Watch the live 3D arena & overhead telemetry board for incoming fault drills.'
        : 'Click Start / Resume Commissioning Run (release E-Stop if latched).',
      activeTrapOrFault: null,
    };
  }

  if (!test.qaCorrect) {
    return {
      stationId: 'ROBOT_TESTING',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 4 · STOPPING DISTANCE QA',
      stepNumber: 7,
      totalSteps,
      tone: 'GUIDE',
      headline: `MEASURED E-STOP DISTANCE: ${test.measuredStopDistanceM.toFixed(2)} m (SPEC ≤ 0.50 m)`,
      dialogue: `IEC 60204-1 stopping-distance audit recorded ${test.measuredStopDistanceM.toFixed(2)} m from 1.2 m/s against the <= 0.50 m safety ceiling. Submit your final commissioning QA verdict.`,
      checklistHint: 'Compare 0.41 m against <= 0.50 m spec and submit PASS / Commission Robot.',
      activeTrapOrFault: null,
    };
  }

  return {
    stationId: 'ROBOT_TESTING',
    instructorName: INSTRUCTOR_NAME,
    instructorRole: INSTRUCTOR_ROLE,
    stationTitle,
    phaseLabel: 'BAY 7 CERTIFIED · ROBOT FLIGHT-READY',
    stepNumber: 7,
    totalSteps,
    tone: criticalFaults === 0 ? 'CELEBRATE' : 'CAUTION',
    headline:
      criticalFaults === 0
        ? 'MODULAR ROBOT COMMISSIONED — SIGN SHA-256 ROBOT PASSPORT!'
        : `TEST RUN COMPLETE WITH ${criticalFaults} SAFETY FAULT(S)`,
    dialogue:
      criticalFaults === 0
        ? `${robotLabel} passed every ISO 3691-4, ISO/TS 15066, and IEC 60204-1 safety drill with zero critical faults. Advance to Bay 8 (Rebar H2 Arm) or issue your 8/8 Master Credential & SHA-256 Robot Build Passport in Stage 07!`
        : 'Review safety violations in the audit trail before signing a proctored credential.',
    checklistHint: 'Advance to Bay 8 Rebar H2 Arm or issue your 8-Bay Master Credential + Robot Passport.',
    activeTrapOrFault: null,
  };
}

export function getRebarH2ArmInstructorGuidance(
  state: RebarH2ArmCertState,
  auditLog: AuditEvent[] = []
): InstructorGuidance {
  const stationTitle = 'Bay 8 · ASTM A706 Rebar, 4-DOF Arm & H2 Hybrid';
  const totalSteps = 7;
  const telemetry = evaluateRebarH2SafetyLoop(state);
  const bom = getRebarH2BomSummary(state.powertrainMode);
  const badge = scoreRebarH2ArmBay(state, auditLog);
  const modeLabel =
    state.powertrainMode === 'H2_HYBRID'
      ? `H2-Hybrid ($${bom.h2HybridUsd.toLocaleString('en-US')})`
      : `Battery-Only ($${bom.batteryOnlyUsd.toLocaleString('en-US')})`;

  // 1. Critical Trap: ASTM A615 brittle rebar
  if (state.rebarGradeSelected !== 'ASTM_A706_WELDABLE') {
    return {
      stationId: 'REBAR_H2_ARM',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 1 · REBAR METALLURGY TRAP',
      stepNumber: 1,
      totalSteps,
      tone: 'ALERT',
      headline: 'REJECT ASTM A615 REBAR — SELECT WELDABLE ASTM A706',
      dialogue:
        'Standard ASTM A615 concrete rebar has uncontrolled carbon chemistry and suffers brittle HAZ weld cracking under dynamic 4-DOF arm & quadruped loads. Switch to low-alloy weldable #4 (12 mm) ASTM A706 rebar.',
      checklistHint: 'Reject ASTM A615 and select ASTM A706 Weldable Rebar in Step 1.',
      activeTrapOrFault: 'ASTM_A615_BRITTLE_TRAP',
    };
  }

  // 2. Critical Trap: Solid enclosed roof over PEM H2 bay
  if (state.fuelCellBayVentilation !== 'OPEN_TOP_VENTILATED') {
    return {
      stationId: 'REBAR_H2_ARM',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 2 · H2 VENTILATION TRAP',
      stepNumber: 2,
      totalSteps,
      tone: 'ALERT',
      headline: 'REMOVE SOLID ROOF — ENFORCE OPEN-TOP H2 BAY VENTILATION',
      dialogue:
        'Hydrogen rises rapidly (~1.2 m/s) and pockets under solid canopies, creating a severe deflagration hazard. Remove the solid cover and enforce Open-Top Ventilated Fuel-Cell Bay geometry.',
      checklistHint: 'Reject Solid Roof and enforce Open-Top Ventilated H2 Bay in Step 2.',
      activeTrapOrFault: 'SOLID_ROOF_H2_TRAP',
    };
  }

  // 3. Active hardware fault injections (STM32/ESP32 OS-bypass drills)
  if (state.h2LeakFaultInjected) {
    return {
      stationId: 'REBAR_H2_ARM',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 5 · STM32/ESP32 H2 LEAK CUTOFF ACTIVE',
      stepNumber: 5,
      totalSteps,
      tone: 'ALERT',
      headline: 'H2 LEAK DETECTED — NC SOLENOID & 48V CONTACTOR OPENED',
      dialogue:
        'Highest-point catalytic/MEMS sensor detected H2 >= 1.0% LEL. Independent STM32/ESP32 safety loop bypassed ROS 2 and latched the 12V/24V NC solenoid CLOSED and 48V 100A contactor OPEN.',
      checklistHint: 'Verify hardware cutoff state and clear the H2 leak drill latch.',
      activeTrapOrFault: 'H2_LEAK_CUTOFF_ACTIVE',
    };
  }

  if (state.stackOverTempFaultInjected) {
    return {
      stationId: 'REBAR_H2_ARM',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 5 · PEM OVER-TEMP CUTOFF ACTIVE',
      stepNumber: 5,
      totalSteps,
      tone: 'ALERT',
      headline: 'PEM STACK OVER-TEMP (>72 °C) — HARDWARE CUTOFF LATCHED',
      dialogue:
        'Cathode thermistor exceeded 72 °C. The STM32/ESP32 loop cut both the NC hydrogen solenoid and 48V 100A main contactor independently of Raspberry Pi 5 / Jetson ROS 2.',
      checklistHint: 'Verify stack cooling & hardware cutoff, then clear the over-temp fault latch.',
      activeTrapOrFault: 'PEM_OVERTEMP_CUTOFF_ACTIVE',
    };
  }

  // 4. Sequential Step 3: Space-frame weld, 4-DOF arm, VESC drivetrain & ROS 2 compute
  if (
    !state.rebarTrussWelded ||
    !state.slewingRingAnd4DofArmMounted ||
    !state.iso9409PlateAndDriveVerified ||
    !state.ros2ComputeAndCanVerified
  ) {
    return {
      stationId: 'REBAR_H2_ARM',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: `STEP 3 · FRAME, 4-DOF ARM & ROS 2 (${modeLabel})`,
      stepNumber: 3,
      totalSteps,
      tone: 'GUIDE',
      headline: 'WELD #4 A706 TRUSS, MOUNT 4-DOF ARM & VERIFY VESC / ROS 2',
      dialogue:
        'Tack and weld ~60 ft of #4 ASTM A706 rebar with 1/4" steel gussets, mount the 150 mm slewing ring, worm-gear slew, 24V/48V linear actuators, Grade 8 clevis pins, ISO 9409-1 wrist, 4× 48V 1000W BLDC + VESC ESCs, and RPi 5 / Jetson ROS 2 MoveIt 2.',
      checklistHint: 'Complete all 4 structural, 4-DOF arm, VESC drive, and ROS 2 checks in Step 3.',
      activeTrapOrFault: null,
    };
  }

  // 5. Sequential Step 4: H2 fuel delivery & highest-point sensor
  if (!state.h2LeakSensorHighestPointMounted || !state.h2RegulatorAndNcSolenoidVerified) {
    return {
      stationId: 'REBAR_H2_ARM',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: `STEP 4 · H2 DELIVERY & DC-DC (${modeLabel})`,
      stepNumber: 4,
      totalSteps,
      tone: 'GUIDE',
      headline: 'MOUNT HIGHEST-POINT H2 SENSOR & VERIFY NC SOLENOID + REG',
      dialogue:
        'Mount the catalytic/MEMS H2 sensor at the highest dorsal point above the open-top PEM bay and verify the 6.8L–9L 300-bar cylinder, dual-stage ~0.5 bar regulator, 12V/24V NC solenoid valve, and bidirectional 48V buck/boost + 12V/5V DC-DC.',
      checklistHint: 'Complete highest-point H2 sensor and regulator/NC solenoid verification in Step 4.',
      activeTrapOrFault: null,
    };
  }

  // 6. Sequential Step 5: STM32/ESP32 independent hardware safety loop drills
  if (
    !state.h2LeakCutoffVerified ||
    !state.stackOverTempCutoffVerified ||
    !state.dualChannelEStopTested
  ) {
    return {
      stationId: 'REBAR_H2_ARM',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 5 · STM32/ESP32 OS-BYPASS SAFETY TESTS',
      stepNumber: 5,
      totalSteps,
      tone: 'GUIDE',
      headline: 'PROVE INDEPENDENT HARDWARE CUTOFF (H2 LEAK, TEMP & E-STOP)',
      dialogue:
        'Trigger and clear all 3 hardware-enforced safety drills: H2 leak cutoff, PEM stack over-temp cutoff, and dual-channel mushroom E-stop — proving NC solenoid and 48V 100A contactor cut off even if ROS 2 freezes.',
      checklistHint: 'Run all 3 STM32/ESP32 hardware fault-cutoff tests in Step 5.',
      activeTrapOrFault: null,
    };
  }

  // 7. Sequential Step 6: QA Sign-off
  if (!state.qaCorrect) {
    return {
      stationId: 'REBAR_H2_ARM',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STEP 6 · REBAR / H2 FINAL QA SIGN-OFF',
      stepNumber: 6,
      totalSteps,
      tone: state.qaSubmittedVerdict !== null ? 'CAUTION' : 'GUIDE',
      headline:
        state.qaSubmittedVerdict !== null
          ? 'QA VERDICT MISMATCH — RE-VERIFY A706, OPEN-TOP & CUTOFF'
          : `SUBMIT FINAL QA FOR ${modeLabel.toUpperCase()}`,
      dialogue: `${telemetry.advice} Review all metallurgy, open-top H2 venting, 4-DOF actuator torque, and STM32/ESP32 cutoff checks before submitting PASS.`,
      checklistHint: 'Submit PASS in Step 6 once all safety traps and hardware drills are verified.',
      activeTrapOrFault: null,
    };
  }

  // 8. Step 7: Complete / Critical Fault Gate
  if (badge.criticalFaults > 0) {
    return {
      stationId: 'REBAR_H2_ARM',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'BAY 8 · CRITICAL SAFETY FAULT GATE',
      stepNumber: 7,
      totalSteps,
      tone: 'CAUTION',
      headline: `CRITICAL FAULT BLOCKS BAY 8 BADGE (${badge.criticalFaults} FAULT)`,
      dialogue: `All Rebar H2 Arm checks are complete (${badge.score}%), but ${badge.criticalFaults} critical safety violation(s) remain in the audit trail. Reset Bay 8 for a clean run with zero critical faults.`,
      checklistHint: 'Click Reset Bay 8 to clear critical faults and re-verify cleanly.',
      activeTrapOrFault: 'CRITICAL_SAFETY_RECORDED',
    };
  }

  return {
    stationId: 'REBAR_H2_ARM',
    instructorName: INSTRUCTOR_NAME,
    instructorRole: INSTRUCTOR_ROLE,
    stationTitle,
    phaseLabel: `BAY 8 CERTIFIED · ${modeLabel.toUpperCase()}`,
    stepNumber: 7,
    totalSteps,
    tone: 'CELEBRATE',
    headline: `REBAR A706, 4-DOF ARM & H2 SAFETY LOOP CERTIFIED (${badge.score}%)`,
    dialogue: `All ASTM A706 weldability, open-top fuel-cell ventilation, 4-DOF manipulator, and OS-bypassing STM32/ESP32 cutoff gates passed with 0 critical faults.`,
    checklistHint: 'Proceed to Stage 07 Credentials & Build Passports or export Shop-Floor Packets in Stage 04.',
    activeTrapOrFault: null,
  };
}

export interface CertificateInstructorInput {
  issuedCertificate: IssuedCertificate | null;
  issuedMasterCredential: IssuedMasterCredential | null;
  issuedRobotPassport?: IssuedRobotBuildPassport | null;
  badges: BayBadgeScore[];
  auditEventCount: number;
}

export function getCertificateInstructorGuidance(
  input: CertificateInstructorInput
): InstructorGuidance {
  const { issuedCertificate, issuedMasterCredential, badges, auditEventCount } = input;
  const totalBadges = badges.length || 8;
  const stationTitle = 'Stage 07 · Verifiable Credentials & Robot Passport';
  const totalSteps = 3;

  const certifiedCount = badges.filter((b) => b.passed).length;
  const remainingTitles = badges.filter((b) => !b.passed).map((b) => b.title);

  if (!issuedCertificate) {
    return {
      stationId: 'CERTIFICATE',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: 'STAGE 07 · PRE-CERTIFICATION',
      stepNumber: 1,
      totalSteps,
      tone: 'GUIDE',
      headline: 'COMPLETE WEBXR BAYS OR GENERATE SNAPSHOT',
      dialogue: `No credential has been signed yet (${auditEventCount} audit trail events logged). Complete the WebXR bays with >= 85% and 0 critical safety faults, or generate a training snapshot record.`,
      checklistHint:
        'Go to WebXR Certifications to complete bay certifications, or click Generate Snapshot Record.',
      activeTrapOrFault: null,
    };
  }

  if (certifiedCount < totalBadges) {
    return {
      stationId: 'CERTIFICATE',
      instructorName: INSTRUCTOR_NAME,
      instructorRole: INSTRUCTOR_ROLE,
      stationTitle,
      phaseLabel: `STAGE 07 · ${certifiedCount}/${totalBadges} BAY BADGES CERTIFIED`,
      stepNumber: 2,
      totalSteps,
      tone: 'CAUTION',
      headline: `${certifiedCount}/${totalBadges} MASTER BADGES CERTIFIED`,
      dialogue: `Remaining uncertified bays: ${remainingTitles.join(', ')}. Click any badge card to jump directly into its XR bay, and test tamper detection in the Offline SHA-256 Verifier.`,
      checklistHint: `Certify remaining bay(s) (${remainingTitles.join(', ')}) and test Offline SHA-256 Verifier.`,
      activeTrapOrFault: null,
    };
  }

  const masterId = issuedMasterCredential?.payload.credentialId
    ? ` (${issuedMasterCredential.payload.credentialId})`
    : '';
  return {
    stationId: 'CERTIFICATE',
    instructorName: INSTRUCTOR_NAME,
    instructorRole: INSTRUCTOR_ROLE,
    stationTitle,
    phaseLabel: `STAGE 07 · ${totalBadges}/${totalBadges} MASTER MICROFACTORY CERTIFIED`,
    stepNumber: 3,
    totalSteps,
    tone: 'CELEBRATE',
    headline: `ALL ${totalBadges} MASTER MICROFACTORY BADGES CERTIFIED`,
    dialogue: `Congratulations! All ${totalBadges} discipline badges are certified with SHA-256 cryptographic proof${masterId} across ${auditEventCount} audit trail events.`,
    checklistHint:
      'Download your .svg certificate, Robot Build Passport, and SHA-256 verification bundle.',
    activeTrapOrFault: null,
  };
}
