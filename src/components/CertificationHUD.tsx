import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  Eye,
  Gauge,
  Glasses,
  Lock,
  Network,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Wrench,
} from 'lucide-react';
import {
  ROUTER_BITS,
  SEEDED_CAM_DEFECTS,
  type CertificationModuleId,
} from '../domain/certification/certificationSchema';
import {
  computeChipLoadTelemetry,
  computeVacuumTelemetry,
} from '../domain/certification/cncPhysics';
import { getBayStepperModel } from '../domain/instructor/baySteps';
import {
  countBayCriticalFaults,
  getLaserInstructorGuidance,
  getMachiningInstructorGuidance,
  getRebarH2ArmInstructorGuidance,
  getRobotAssemblyInstructorGuidance,
  getRobotTestingInstructorGuidance,
  getWeldingInstructorGuidance,
  getWoodCncInstructorGuidance,
  getZoningInstructorGuidance,
  type InstructorGuidance,
} from '../domain/instructor/npcGuide';
import { ROBOT_DESIGNS } from '../domain/robotics/robotCatalog';
import { WIKIHOUSE_DXF_LAYERS } from '../domain/skylark/catalog';
import { evaluateHouseRaisingPlumb } from '../domain/skylark/raisingBay';
import {
  evaluateTrackEligibility,
  getApplicationTrackById,
  getApplicationTracks,
  type CertificationBayId,
  type SectionId,
} from '../domain/tracks/trackRegistry';
import { useAppStore } from '../state/useAppStore';
import {
  XR_STATION_ANCHORS,
  type XrStationAnchor,
  enableWebXrEmulator,
  isWebXrEmulatorEnabled,
  xrStore,
} from '../xr/xrStore';
import { SelectedPartBomCard } from './AssemblyManualPanel';
import { HouseRaisingCertPanel } from './HouseRaisingCertPanel';
import { InstructorGuidanceBanner } from './InstructorGuidanceBanner';
import {
  LaserCertPanel,
  MachiningCertPanel,
  SignMasterFooterButton,
  TimedEStopDrillBar,
  VirtualInspectionToolBar,
  WeldingCertPanel,
  ZoningCertPanel,
} from './MakerspaceBayCertPanels';
import { RebarH2ArmCertPanel } from './RebarH2ArmCertPanel';
import {
  RobotAssemblyCertPanel,
  RobotTestingCertPanel,
} from './RobotBayCertPanels';
import { StepperBayHud } from './StepperBayHud';

const STATION_TABS: ReadonlyArray<{
  id: CertificationBayId;
  short: string;
  section: SectionId;
}> = [
  { id: 'ZONING_SAFETY', short: '1. Zoning', section: 'MACHINES' },
  { id: 'WOOD_CNC', short: '2. Wood CNC', section: 'MACHINES' },
  { id: 'WELDING', short: '3. Welding', section: 'MACHINES' },
  { id: 'LASER', short: '4. Laser', section: 'MACHINES' },
  { id: 'MACHINING', short: '5. Machine', section: 'MACHINES' },
  { id: 'HOUSE_RAISING', short: '9. Raising', section: 'HOUSES' },
  { id: 'ROBOT_ASSEMBLY', short: '6. Rbt Build', section: 'ROBOTS' },
  { id: 'ROBOT_TESTING', short: '7. Rbt Test', section: 'ROBOTS' },
  { id: 'REBAR_H2_ARM', short: '8. Rebar H2', section: 'ROBOTS' },
];

export function CertificationHUD() {
  const [xrNotice, setXrNotice] = useState<string | null>(null);
  const [emulatorReady, setEmulatorReady] = useState<boolean>(() => isWebXrEmulatorEnabled());
  const [emulatorBusy, setEmulatorBusy] = useState(false);
  const [allControlsOpen, setAllControlsOpen] = useState(true);

  const fullState = useAppStore();
  const cutList = useAppStore((s) => s.cutList);
  const fabrication = useAppStore((s) => s.fabrication);
  const activeStation = useAppStore((s) => s.activeCertificationStation);
  const setActiveCertificationStation = useAppStore((s) => s.setActiveCertificationStation);
  const activeSection = useAppStore((s) => s.activeSection);
  const setActiveSection = useAppStore((s) => s.setActiveSection);
  const activeTrackId = useAppStore((s) => s.activeTrackId);
  const setActiveTrackId = useAppStore((s) => s.setActiveTrackId);
  const activeRobotDesignId = useAppStore((s) => s.activeRobotDesignId);
  const selectedBomPartId = useAppStore((s) => s.selectedBomPartId);

  const getAllBayBadges = useAppStore((s) => s.getAllBayBadges);
  const getHouseRaisingBadge = useAppStore((s) => s.getHouseRaisingBadge);
  const activeSheetIndex = useAppStore((s) => s.activeSheetIndex);
  const activeLaserSheetIndex = useAppStore((s) => s.activeLaserSheetIndex);
  const setActiveSheetIndex = useAppStore((s) => s.setActiveSheetIndex);
  const nestingOptions = useAppStore((s) => s.nestingOptions);

  const xrAnchor = useAppStore((s) => s.xrAnchor);
  const setXrAnchor = useAppStore((s) => s.setXrAnchor);
  const showSheetDxfOverlayIn3d = useAppStore((s) => s.showSheetDxfOverlayIn3d);
  const toggleSheetDxfOverlayIn3d = useAppStore((s) => s.toggleSheetDxfOverlayIn3d);
  const showInstructorNpc = useAppStore((s) => s.showInstructorNpc);
  const toggleInstructorNpc = useAppStore((s) => s.toggleInstructorNpc);
  const showVrCircuitBoard = useAppStore((s) => s.showVrCircuitBoard);
  const toggleVrCircuitBoard = useAppStore((s) => s.toggleVrCircuitBoard);
  const toggleCircuitOverlay = useAppStore((s) => s.toggleCircuitOverlay);

  const certMode = useAppStore((s) => s.certMode);
  const activeModule = useAppStore((s) => s.activeModule);
  const setActiveModule = useAppStore((s) => s.setActiveModule);
  const operatorName = useAppStore((s) => s.operatorName);
  const organization = useAppStore((s) => s.organization);
  const setOperatorMeta = useAppStore((s) => s.setOperatorMeta);

  // Module 1 state
  const ppeGlasses = useAppStore((s) => s.ppeGlasses);
  const ppeEarmuffs = useAppStore((s) => s.ppeEarmuffs);
  const ppeDustMask = useAppStore((s) => s.ppeDustMask);
  const ppeLooseGlovesTrap = useAppStore((s) => s.ppeLooseGlovesTrap);
  const spoilboardFlycutVerified = useAppStore((s) => s.spoilboardFlycutVerified);
  const vacuumPumpOn = useAppStore((s) => s.vacuumPumpOn);
  const vacuumZones = useAppStore((s) => s.vacuumZones);
  const installedBit = useAppStore((s) => s.installedBit);
  const colletTorqued = useAppStore((s) => s.colletTorqued);
  const machineHomed = useAppStore((s) => s.machineHomed);
  const xyzZeroed = useAppStore((s) => s.xyzZeroed);
  const eStopLatched = useAppStore((s) => s.eStopLatched);
  const eStopTested = useAppStore((s) => s.eStopTested);

  // Module 2 state
  const auditedLayers = useAppStore((s) => s.auditedLayers);
  const fixedCamDefects = useAppStore((s) => s.fixedCamDefects);

  // Module 3 state
  const spindleRunning = useAppStore((s) => s.spindleRunning);
  const cutPaused = useAppStore((s) => s.cutPaused);
  const cutProgress = useAppStore((s) => s.cutProgress);
  const cutSpeedMultiplier = useAppStore((s) => s.cutSpeedMultiplier);
  const feedOverridePct = useAppStore((s) => s.feedOverridePct);
  const vacuumLeakFaultActive = useAppStore((s) => s.vacuumLeakFaultActive);
  const chatterFaultActive = useAppStore((s) => s.chatterFaultActive);
  const vacuumFaultHandledSafely = useAppStore((s) => s.vacuumFaultHandledSafely);
  const chatterFaultHandledSafely = useAppStore((s) => s.chatterFaultHandledSafely);
  const cutCompleted = useAppStore((s) => s.cutCompleted);
  const caliperSampleMm = useAppStore((s) => s.caliperSampleMm);
  const caliperSubmittedVerdict = useAppStore((s) => s.caliperSubmittedVerdict);
  const caliperQaSubmittedCorrectly = useAppStore((s) => s.caliperQaSubmittedCorrectly);
  const examModeCompleted = useAppStore((s) => s.examModeCompleted);

  // Multi-bay states
  const zoningCert = useAppStore((s) => s.zoningCert);
  const weldingCert = useAppStore((s) => s.weldingCert);
  const laserCert = useAppStore((s) => s.laserCert);
  const machiningCert = useAppStore((s) => s.machiningCert);
  const robotAssemblyCert = useAppStore((s) => s.robotAssemblyCert);
  const robotTestingCert = useAppStore((s) => s.robotTestingCert);
  const rebarH2ArmCert = useAppStore((s) => s.rebarH2ArmCert);
  const houseRaisingCert = useAppStore((s) => s.houseRaisingCert);
  const timedFaultDrills = useAppStore((s) => s.timedFaultDrills);
  const woodCncProbe = useAppStore((s) => s.inspectionReadings['WOOD_CNC']);
  const robotBom = useAppStore((s) => s.robotBom);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  // Audit & Actions
  const auditLog = useAppStore((s) => s.auditLog);
  const getScoreBreakdown = useAppStore((s) => s.getScoreBreakdown);
  const togglePpe = useAppStore((s) => s.togglePpe);
  const verifySpoilboard = useAppStore((s) => s.verifySpoilboard);
  const toggleVacuumPump = useAppStore((s) => s.toggleVacuumPump);
  const toggleVacuumZone = useAppStore((s) => s.toggleVacuumZone);
  const installRouterBit = useAppStore((s) => s.installRouterBit);
  const torqueCollet = useAppStore((s) => s.torqueCollet);
  const homeMachine = useAppStore((s) => s.homeMachine);
  const probeXyzZero = useAppStore((s) => s.probeXyzZero);
  const toggleEStop = useAppStore((s) => s.toggleEStop);
  const auditDxfLayer = useAppStore((s) => s.auditDxfLayer);
  const fixCamDefect = useAppStore((s) => s.fixCamDefect);
  const startOrResumeCut = useAppStore((s) => s.startOrResumeCut);
  const pauseCut = useAppStore((s) => s.pauseCut);
  const resetCutSimulation = useAppStore((s) => s.resetCutSimulation);
  const setCutSpeedMultiplier = useAppStore((s) => s.setCutSpeedMultiplier);
  const setFeedOverridePct = useAppStore((s) => s.setFeedOverridePct);
  const sealVacuumLeak = useAppStore((s) => s.sealVacuumLeak);
  const submitCaliperVerdict = useAppStore((s) => s.submitCaliperVerdict);
  const startTrainingMode = useAppStore((s) => s.startTrainingMode);
  const startProctoredExam = useAppStore((s) => s.startProctoredExam);
  const completeExamAndIssueCertificate = useAppStore(
    (s) => s.completeExamAndIssueCertificate
  );

  const score = getScoreBreakdown();
  const baseBadges = getAllBayBadges();
  const raisingBadge = getHouseRaisingBadge();
  const allStationBadges = [...baseBadges, raisingBadge];
  const activeBadge = allStationBadges.find((b) => b.bayId === activeStation);
  const activeSheet = cutList.sheets[activeSheetIndex];
  const bitSpec = ROUTER_BITS.find((b) => b.id === installedBit);

  const allTracks = getApplicationTracks();
  const activeTrack = getApplicationTrackById(activeTrackId) ?? allTracks[0];
  const activeRobotDesign = ROBOT_DESIGNS.find((d) => d.id === activeRobotDesignId);
  const trackEligibility = evaluateTrackEligibility({
    trackId: activeTrackId,
    bayScores: allStationBadges,
    certMode,
    robotDesign: activeRobotDesign,
    timedDrillPassed: timedFaultDrills.outcome === 'TIMED_OUT' ? false : undefined,
  });

  const vac = computeVacuumTelemetry({
    pumpOn: vacuumPumpOn,
    zonesEnabled: vacuumZones,
    spoilboardFlycutVerified,
    leakFaultActive: vacuumLeakFaultActive,
  });

  const effectiveFeed = Math.round((nestingOptions.feedRateMmMin * feedOverridePct) / 100);
  const chip = computeChipLoadTelemetry(
    effectiveFeed,
    nestingOptions.spindleRpm,
    bitSpec?.flutes ?? 2,
    chatterFaultActive ? 0.22 : 0
  );

  let guidance: InstructorGuidance;
  let guidanceWhyItMatters: string | undefined;

  switch (activeStation) {
    case 'ZONING_SAFETY':
      guidance = getZoningInstructorGuidance({
        zoningCert,
        facilityBom: fabrication.facilityBom,
        criticalFaults: countBayCriticalFaults(auditLog, 'ZONING_SAFETY'),
      });
      break;
    case 'WELDING':
      guidance = getWeldingInstructorGuidance({
        weldingCert,
        criticalFaults: countBayCriticalFaults(auditLog, 'WELDING'),
      });
      break;
    case 'LASER':
      guidance = getLaserInstructorGuidance({
        laserCert,
        activeSheetCode: fabrication.laser.sheets[activeLaserSheetIndex]?.sheetCode,
        criticalFaults: countBayCriticalFaults(auditLog, 'LASER'),
      });
      break;
    case 'MACHINING':
      guidance = getMachiningInstructorGuidance({
        machiningCert,
        criticalFaults: countBayCriticalFaults(auditLog, 'MACHINING'),
      });
      break;
    case 'ROBOT_ASSEMBLY':
      guidance = getRobotAssemblyInstructorGuidance({
        asm: robotAssemblyCert,
        robotLabel: robotBom.robotLabel,
        criticalFaults: countBayCriticalFaults(auditLog, 'ROBOT_ASSEMBLY'),
      });
      break;
    case 'ROBOT_TESTING':
      guidance = getRobotTestingInstructorGuidance({
        test: robotTestingCert,
        robotLabel: robotBom.robotLabel,
        criticalFaults: countBayCriticalFaults(auditLog, 'ROBOT_TESTING'),
      });
      break;
    case 'REBAR_H2_ARM':
      guidance = getRebarH2ArmInstructorGuidance(rebarH2ArmCert, auditLog);
      break;
    case 'HOUSE_RAISING': {
      const stepper = getBayStepperModel('HOUSE_RAISING', fullState);
      const step = stepper.steps[stepper.currentStepIndex] ?? stepper.steps[0];
      const plumb = evaluateHouseRaisingPlumb(houseRaisingCert.diagonalMeasuredDiffMm);
      guidanceWhyItMatters = step?.whyItMatters;
      guidance = {
        stationId: 'WOOD_CNC',
        instructorName: 'FORGE-01',
        instructorRole: 'Lead Skylark Raising & Timber Instructor',
        stationTitle: 'Bay 9 · WikiHouse Skylark Cassette Raising',
        phaseLabel: `${certMode === 'EXAM' ? 'EXAM' : 'TRAINING'} · BAY 9 RAISING (${stepper.completedCount}/${stepper.totalSteps})`,
        stepNumber: step?.stepNumber ?? 1,
        totalSteps: stepper.totalSteps,
        tone: !plumb.inSpec
          ? 'ALERT'
          : stepper.allCompleted
            ? 'CELEBRATE'
            : 'GUIDE',
        headline: !plumb.inSpec
          ? `OUT OF PLUMB (${plumb.measuredDiffMm.toFixed(1)} MM > 3.0 MM)`
          : stepper.allCompleted
            ? 'SKYLARK CASSETTE FRAME PLUMB & VERIFIED'
            : step?.title ?? 'Raise Skylark Cassettes',
        dialogue: !plumb.inSpec
          ? 'Portal diagonal difference exceeds 3.0 mm tolerance. Re-square the floor/wall cassettes or submit FAIL QA before signing off.'
          : step?.instruction ?? 'Complete the Skylark cassette raising sequence.',
        checklistHint: step?.instruction ?? 'Verify diagonal laser plumb <= 3.0 mm and sign off QA.',
        activeTrapOrFault: !plumb.inSpec ? 'OUT_OF_PLUMB_TRAP' : null,
      };
      break;
    }
    case 'WOOD_CNC':
    default:
      guidance = getWoodCncInstructorGuidance({
        certMode,
        activeModule,
        activeSheetCode: activeSheet?.sheetCode ?? 'SH-001',
        ppeGlasses,
        ppeEarmuffs,
        ppeDustMask,
        ppeLooseGlovesTrap,
        spoilboardFlycutVerified,
        vacuumPumpOn,
        vacuumZones,
        installedBit,
        colletTorqued,
        machineHomed,
        xyzZeroed,
        eStopLatched,
        eStopTested,
        auditedLayersCount: auditedLayers.length,
        fixedCamDefectsCount: fixedCamDefects.length,
        spindleRunning,
        cutPaused,
        cutProgress,
        vacuumLeakFaultActive,
        vacuumFaultHandledSafely,
        chatterFaultActive,
        chatterFaultHandledSafely,
        cutCompleted,
        caliperSampleMm,
        caliperSubmittedVerdict,
        caliperQaSubmittedCorrectly,
        examModeCompleted,
        scoreTotal: score.total,
        criticalSafetyCount: score.criticalSafetyCount,
      });
      break;
  }

  const launchXr = async (mode: 'vr' | 'ar') => {
    try {
      setXrNotice(null);
      if (mode === 'vr') await xrStore.enterVR();
      else await xrStore.enterAR();
    } catch {
      setXrNotice(
        `No WebXR ${mode.toUpperCase()} headset session detected on this browser — full Desktop 3D mode remains active, or click "Enable WebXR Emulator" below.`
      );
    }
  };

  const handleEnableEmulator = async () => {
    setEmulatorBusy(true);
    setXrNotice(null);
    try {
      const ok = await enableWebXrEmulator();
      setEmulatorReady(ok);
      setXrNotice(
        ok
          ? 'Meta Quest 3 WebXR Emulator initialized lazily — click Enter VR to launch emulated headset session.'
          : 'WebXR Emulator could not initialize in this browser context; Desktop 3D remains active.'
      );
    } finally {
      setEmulatorBusy(false);
    }
  };

  const handleSelectSectionSwitch = (sec: SectionId) => {
    setActiveSection(sec);
    if (sec === 'HOUSES') {
      setActiveTrackId('TRACK_WIKIHOUSE_TIMBER_RAISING');
      setActiveCertificationStation('HOUSE_RAISING');
    } else if (sec === 'MACHINES') {
      setActiveTrackId('TRACK_MAKERSPACE_METAL_FAB');
      setActiveCertificationStation('ZONING_SAFETY');
    } else {
      const targetTrack =
        rebarH2ArmCert.powertrainMode === 'H2_HYBRID'
          ? 'TRACK_HYBRID_H2_REBAR_ARM'
          : 'TRACK_ROBOT_TECH_BATTERY';
      setActiveTrackId(targetTrack);
      setActiveCertificationStation(
        targetTrack === 'TRACK_HYBRID_H2_REBAR_ARM' ? 'REBAR_H2_ARM' : 'ROBOT_ASSEMBLY'
      );
    }
  };

  return (
    <div className="flex h-full w-[435px] shrink-0 flex-col border-l border-slate-800 bg-slate-950/95">
      {/* Training Mode Watermark Banner */}
      {certMode === 'TRAINING' && (
        <div
          data-testid="practice-only-banner"
          className="flex shrink-0 items-center justify-between gap-2 border-b border-amber-500/60 bg-amber-500/15 px-3.5 py-1.5 font-mono text-[10px] font-bold text-amber-200"
        >
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            PRACTICE ONLY — NOT CERTIFIED
          </span>
          <button
            type="button"
            onClick={() => startProctoredExam({ randomizeTraps: true })}
            className="rounded bg-amber-400 px-2 py-0.5 text-[9px] font-extrabold text-slate-950 hover:bg-amber-300"
          >
            Start Proctored Exam
          </button>
        </div>
      )}

      {/* WebXR Launch, Track Selector & Camera Anchor Bar */}
      <div className="border-b border-slate-800 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => launchXr('vr')}
              className="flex items-center gap-1 rounded-md bg-amber-500 px-2 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
            >
              <Glasses className="h-3.5 w-3.5" />
              Enter VR
            </button>
            <button
              type="button"
              onClick={() => launchXr('ar')}
              className="rounded-md border border-cyan-500/50 bg-cyan-500/15 px-2 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/25"
            >
              AR/MR
            </button>
            <button
              type="button"
              disabled={emulatorBusy || emulatorReady}
              onClick={handleEnableEmulator}
              title="Lazily load Meta Quest 3 WebXR Emulator (@iwer/devui)"
              className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold transition ${
                emulatorReady
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-500/60'
              }`}
            >
              <Cpu className="h-3 w-3" />
              {emulatorBusy ? 'Loading…' : emulatorReady ? 'XR Emu ON' : 'WebXR Emulator'}
            </button>
            <button
              type="button"
              onClick={toggleSheetDxfOverlayIn3d}
              className={`flex items-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-medium ${
                showSheetDxfOverlayIn3d
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
              title="Toggle 7-Layer DXF Projection on 3D CNC Sheet"
            >
              <Eye className="h-3 w-3" />
              DXF
            </button>
            <button
              type="button"
              onClick={toggleVrCircuitBoard}
              className={`flex items-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-medium ${
                showVrCircuitBoard
                  ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
              title="Toggle In-World 3D / VR Project Circuit Progress Board"
            >
              <Network className="h-3 w-3" />
              3D
            </button>
            <button
              type="button"
              onClick={toggleCircuitOverlay}
              className="rounded-md border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] font-semibold text-slate-200 hover:border-amber-400 hover:text-amber-200"
              title="Open Desktop Project Circuit & Completion Diagram"
            >
              % Map
            </button>
          </div>

          {/* Active Bay Score Pill */}
          <div className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px]">
            <span className="font-bold text-amber-400">{activeBadge?.score ?? score.total}%</span>
            <span className="text-slate-600">|</span>
            <span
              className={
                (activeBadge?.criticalFaults ?? score.criticalSafetyCount) === 0
                  ? 'text-emerald-400'
                  : 'font-bold text-red-400'
              }
            >
              {activeBadge?.criticalFaults ?? score.criticalSafetyCount}F
            </span>
          </div>
        </div>

        {/* Sectioned Track Switcher (Machines / Houses / Robots + 4 Role-Based Tracks) */}
        <div className="mb-2 rounded-lg border border-slate-800 bg-slate-900/70 p-1.5 space-y-1.5">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 font-mono text-[9px]">
              {(['MACHINES', 'HOUSES', 'ROBOTS'] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => handleSelectSectionSwitch(sec)}
                  className={`rounded px-1.5 py-0.5 font-bold transition ${
                    activeSection === sec
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-950 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {sec}
                </button>
              ))}
            </div>
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                trackEligibility.eligible
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-slate-950 text-slate-400'
              }`}
            >
              Track {trackEligibility.completedBays.length}/{trackEligibility.requiredBays.length}
            </span>
          </div>

          <select
            aria-label="Active Certification Track"
            value={activeTrackId}
            onChange={(e) => {
              const nextTrackId = e.target.value;
              setActiveTrackId(nextTrackId);
              const t = getApplicationTrackById(nextTrackId);
              if (t && t.section !== 'FUTURE') {
                setActiveSection(t.section);
              }
              if (t && t.requiredBays.length > 0 && !t.requiredBays.includes(activeStation)) {
                setActiveCertificationStation(t.requiredBays[0]);
              }
            }}
            className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[10px] text-slate-100"
          >
            {allTracks.map((tr) => (
              <option key={tr.id} value={tr.id}>
                {tr.code} · {tr.title}
              </option>
            ))}
          </select>
        </div>

        {/* 9-Station Switcher (8 Base Bays + Bay 9 House Raising) */}
        <div className="mb-2 grid grid-cols-3 gap-1 font-mono text-[9px]">
          {STATION_TABS.map((bay) => {
            const bScore = allStationBadges.find((x) => x.bayId === bay.id);
            const active = activeStation === bay.id;
            const inActiveTrack = activeTrack?.requiredBays.includes(bay.id) ?? false;
            const isRobotBay =
              bay.id === 'ROBOT_ASSEMBLY' ||
              bay.id === 'ROBOT_TESTING' ||
              bay.id === 'REBAR_H2_ARM';
            const isHouseBay = bay.id === 'HOUSE_RAISING';

            return (
              <button
                key={bay.id}
                type="button"
                onClick={() => setActiveCertificationStation(bay.id)}
                className={`rounded border px-1 py-1 text-center transition ${
                  active
                    ? isRobotBay
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100 font-bold'
                      : isHouseBay
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100 font-bold'
                        : 'border-amber-400 bg-amber-500/20 text-amber-200 font-bold'
                    : bScore?.passed
                      ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                      : inActiveTrack
                        ? 'border-cyan-700/70 bg-cyan-950/25 text-cyan-200 hover:border-cyan-500'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="truncate">{bay.short}</div>
                <div className="text-[8px] opacity-80">
                  {bScore?.score ?? 0}%{inActiveTrack ? ' ★' : ''}
                </div>
              </button>
            );
          })}
        </div>

        {xrNotice && (
          <div className="mb-2 rounded-md border border-sky-500/40 bg-sky-950/50 p-2 text-[11px] text-sky-200">
            {xrNotice}
          </div>
        )}

        {/* Teleport / Station Camera Buttons */}
        <div className="mb-2 grid grid-cols-4 gap-1">
          {(Object.keys(XR_STATION_ANCHORS) as XrStationAnchor[]).map((anchor) => (
            <button
              key={anchor}
              type="button"
              onClick={() => setXrAnchor(anchor)}
              className={`rounded border px-1.5 py-1 text-[10px] font-medium transition ${
                xrAnchor === anchor
                  ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              {XR_STATION_ANCHORS[anchor].label.split(' ')[0]}
            </button>
          ))}
        </div>

        {/* Mode Toggle & Active Sheet Switcher */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex rounded-md border border-slate-800 bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={startTrainingMode}
              className={`rounded px-2 py-1 text-[11px] font-semibold ${
                certMode === 'TRAINING'
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Training
            </button>
            <button
              type="button"
              onClick={() => startProctoredExam({ randomizeTraps: true })}
              className={`rounded px-2 py-1 text-[11px] font-semibold ${
                certMode === 'EXAM'
                  ? 'bg-red-500/25 text-red-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Proctored Exam
            </button>
          </div>

          <select
            aria-label="Active CNC Sheet"
            value={activeSheetIndex}
            onChange={(e) => setActiveSheetIndex(Number(e.target.value))}
            className="max-w-[140px] rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-200"
          >
            {cutList.sheets.map((s) => (
              <option key={s.sheetCode} value={s.sheetIndex}>
                {s.sheetCode} ({s.parts.length}p)
              </option>
            ))}
          </select>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('DIAGRAMS')}
            className="flex items-center justify-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 py-1 font-mono text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
          >
            <Network className="h-3 w-3" />
            CAD Diagrams
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('CERTIFICATE')}
            className={`flex items-center justify-center gap-1 rounded-md border py-1 font-mono text-[10px] font-bold transition ${
              trackEligibility.eligible
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400'
            }`}
          >
            {trackEligibility.eligible ? (
              <Award className="h-3 w-3 text-emerald-400" />
            ) : (
              <Lock className="h-3 w-3 text-amber-400" />
            )}
            {trackEligibility.eligible ? 'Issue Stage A VC' : 'Credential Gate'}
          </button>
        </div>
      </div>

      {/* Scrollable Body: Stepper Focus Card + Selected Part BOM + Collapsible All Bay Controls */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
        {/* Selected 3D <-> BOM Part Parity Card */}
        {selectedBomPartId && <SelectedPartBomCard />}

        {/* Linear One-Step-at-a-Time Stepper HUD */}
        <StepperBayHud bayId={activeStation} />

        {/* Synchronized Instructor Guidance Banner */}
        <InstructorGuidanceBanner
          guidance={guidance}
          whyItMatters={guidanceWhyItMatters}
          compact
          npcVisible={showInstructorNpc}
          onToggle3dNpc={toggleInstructorNpc}
        />

        {/* Track Credential Gate Status Notice */}
        {!trackEligibility.eligible && (
          <div className="rounded-lg border border-amber-500/35 bg-amber-950/20 px-2.5 py-2 text-[10px] text-amber-200">
            <div className="font-mono font-bold uppercase text-amber-300">
              {trackEligibility.credentialTier === 'PRACTICE_ONLY'
                ? 'Training Mode · Stage A VC Blocked'
                : `Track Gate Blocked (${activeTrack?.code ?? activeTrackId})`}
            </div>
            <div className="mt-0.5 text-slate-300">
              {trackEligibility.reasons[0] ?? 'Complete all required track bays >= 85% with 0 critical faults.'}
            </div>
          </div>
        )}

        {/* Collapsible All Bay Controls & Live Telemetry Accordion */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/40">
          <button
            type="button"
            onClick={() => setAllControlsOpen((v) => !v)}
            aria-expanded={allControlsOpen}
            className="flex w-full items-center justify-between px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-300 hover:text-white"
          >
            <span>All Bay Controls &amp; Live Telemetry</span>
            {allControlsOpen ? (
              <ChevronDown className="h-3.5 w-3.5 text-amber-400" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            )}
          </button>

          {allControlsOpen && (
            <div className="space-y-3 border-t border-slate-800 p-2.5">
              {/* 4 Certification Module Tabs (for Wood CNC Bay) */}
              {activeStation === 'WOOD_CNC' && (
                <div className="grid grid-cols-4 rounded-lg border border-slate-800 bg-slate-900/70 text-center font-mono text-[10px]">
                  {(
                    [
                      { id: 'M1_SETUP', label: 'M1 Setup', pts: `${score.m1Setup}/25` },
                      { id: 'M2_CAM_AUDIT', label: 'M2 CAM', pts: `${score.m2CamAudit}/25` },
                      { id: 'M3_LIVE_CUT', label: 'M3 Cut/QA', pts: `${score.m3LiveCut}/30` },
                      { id: 'M4_EXAM', label: 'M4 Cert', pts: `${score.m4ExamGate}/20` },
                    ] as Array<{ id: CertificationModuleId; label: string; pts: string }>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setActiveModule(m.id)}
                      className={`border-b-2 py-1.5 transition ${
                        activeModule === m.id
                          ? 'border-amber-400 bg-amber-500/10 text-amber-300'
                          : 'border-transparent text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <div className="font-bold">{m.label}</div>
                      <div className="text-[9px] opacity-80">{m.pts}</div>
                    </button>
                  ))}
                </div>
              )}

              {activeStation === 'ZONING_SAFETY' && (
                <>
                  <ZoningCertPanel />
                  <SignMasterFooterButton />
                </>
              )}
              {activeStation === 'WELDING' && (
                <>
                  <WeldingCertPanel />
                  <SignMasterFooterButton />
                </>
              )}
              {activeStation === 'LASER' && (
                <>
                  <LaserCertPanel />
                  <SignMasterFooterButton />
                </>
              )}
              {activeStation === 'ROBOT_ASSEMBLY' && <RobotAssemblyCertPanel />}
              {activeStation === 'ROBOT_TESTING' && <RobotTestingCertPanel />}
              {activeStation === 'REBAR_H2_ARM' && <RebarH2ArmCertPanel />}
              {activeStation === 'MACHINING' && <MachiningCertPanel />}
              {activeStation === 'HOUSE_RAISING' && <HouseRaisingCertPanel />}

              {/* WOOD CNC MODULE 1: SAFETY, VACUUM, BIT, ZEROING, E-STOP */}
              {activeStation === 'WOOD_CNC' && activeModule === 'M1_SETUP' && (
                <>
                  {certMode === 'TRAINING' && (
                    <div className="rounded-lg border border-sky-500/30 bg-sky-950/30 p-2.5 text-[11px] text-sky-200">
                      Complete all 5 pre-flight stations (via this panel or by clicking the 3D workshop props directly) before engaging the spindle.
                    </div>
                  )}

                  {/* 1. PPE Station */}
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                    <div className="mb-2 flex items-center justify-between font-semibold text-slate-200">
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4 text-sky-400" />
                        1. Personal Protective Equipment (PPE)
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">5 pts</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { key: 'glasses' as const, label: 'Safety Glasses', active: ppeGlasses, hazard: false },
                        { key: 'earmuffs' as const, label: '30 dB Earmuffs', active: ppeEarmuffs, hazard: false },
                        { key: 'dustMask' as const, label: 'FFP2 Dust Mask', active: ppeDustMask, hazard: false },
                        { key: 'looseGloves' as const, label: 'Loose Fabric Gloves', active: ppeLooseGlovesTrap, hazard: true },
                      ].map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => togglePpe(item.key)}
                          className={`rounded border px-2 py-1.5 text-left text-[11px] font-medium transition ${
                            item.active
                              ? item.hazard
                                ? 'border-red-500 bg-red-950/70 text-red-200'
                                : 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                              : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          {item.active ? (item.hazard ? '⚠ ' : '✓ ') : '○ '}
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 2. Spoilboard & Vacuum Hold-Down */}
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                    <div className="mb-2 flex items-center justify-between font-semibold text-slate-200">
                      <span className="flex items-center gap-1.5">
                        <Gauge className="h-4 w-4 text-emerald-400" />
                        2. Spoilboard &amp; Vacuum Bed Hold-Down
                      </span>
                      <span
                        className={`font-mono text-[11px] font-bold ${
                          vac.safeHoldDown ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {vac.pressureBar.toFixed(2)} bar
                      </span>
                    </div>
                    <div className="mb-2 flex gap-1.5">
                      <button
                        type="button"
                        onClick={verifySpoilboard}
                        className={`flex-1 rounded border px-2 py-1.5 text-[11px] font-medium ${
                          spoilboardFlycutVerified
                            ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                            : 'border-slate-700 bg-slate-950 text-slate-300'
                        }`}
                      >
                        {spoilboardFlycutVerified ? '✓ Spoilboard Verified' : 'Inspect MDF Spoilboard'}
                      </button>
                      <button
                        type="button"
                        onClick={toggleVacuumPump}
                        className={`flex-1 rounded border px-2 py-1.5 text-[11px] font-bold ${
                          vacuumPumpOn
                            ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                            : 'border-slate-700 bg-slate-950 text-slate-200'
                        }`}
                      >
                        {vacuumPumpOn ? 'Vacuum Pump: ON' : 'Start Vacuum Pump'}
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {vacuumZones.map((isOpen, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => toggleVacuumZone(idx as 0 | 1 | 2 | 3)}
                          className={`rounded border py-1 font-mono text-[10px] font-semibold ${
                            isOpen
                              ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                              : 'border-slate-700 bg-slate-950 text-slate-400'
                          }`}
                        >
                          Zone {idx + 1} {isOpen ? 'OPEN' : 'SHUT'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 3. Tooling Selection & ER32 Collet */}
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                    <div className="mb-2 flex items-center justify-between font-semibold text-slate-200">
                      <span className="flex items-center gap-1.5">
                        <Wrench className="h-4 w-4 text-amber-400" />
                        3. Router Bit &amp; ER32 Collet
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">5 pts</span>
                    </div>
                    <div className="mb-2 space-y-1">
                      {ROUTER_BITS.map((bit) => (
                        <button
                          key={bit.id}
                          type="button"
                          onClick={() => installRouterBit(bit.id)}
                          className={`flex w-full items-center justify-between rounded border px-2.5 py-1.5 text-left text-[11px] ${
                            installedBit === bit.id
                              ? bit.validForSkylarkCutThrough
                                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                                : 'border-amber-500 bg-amber-950/50 text-amber-200'
                              : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <span>{bit.name}</span>
                          <span className="font-mono text-[10px] opacity-75">Ø{bit.diameterMm}mm</span>
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={installedBit === 'NONE'}
                      onClick={torqueCollet}
                      className={`w-full rounded border py-1.5 font-semibold ${
                        colletTorqued
                          ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                          : 'border-amber-500/60 bg-amber-500/15 text-amber-200 disabled:opacity-40'
                      }`}
                    >
                      {colletTorqued ? '✓ ER32 Collet Torqued' : 'Torque ER32 Collet Nut'}
                    </button>
                  </div>

                  {/* 4 & 5. Homing, XYZ Zero & E-Stop Check */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={homeMachine}
                      className={`rounded-lg border px-2 py-2 text-[11px] font-semibold ${
                        machineHomed
                          ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                          : 'border-slate-700 bg-slate-900 text-slate-200'
                      }`}
                    >
                      {machineHomed ? '✓ G28 Homed' : 'Run G28 Home'}
                    </button>
                    <button
                      type="button"
                      onClick={probeXyzZero}
                      className={`rounded-lg border px-2 py-2 text-[11px] font-semibold ${
                        xyzZeroed
                          ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                          : 'border-slate-700 bg-slate-900 text-slate-200'
                      }`}
                    >
                      {xyzZeroed ? '✓ XYZ Zeroed' : 'Probe XYZ Zero'}
                    </button>
                    <button
                      type="button"
                      onClick={toggleEStop}
                      className={`rounded-lg border px-2 py-2 text-[11px] font-bold ${
                        eStopLatched
                          ? 'border-red-400 bg-red-600 text-white'
                          : eStopTested
                            ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                            : 'border-red-500/60 bg-red-950/60 text-red-200'
                      }`}
                    >
                      {eStopLatched ? 'Release E-STOP' : eStopTested ? '✓ E-STOP OK' : 'Test E-STOP'}
                    </button>
                  </div>
                </>
              )}

              {/* WOOD CNC MODULE 2: 7-LAYER CAM & CUT-LIST AUDIT */}
              {activeStation === 'WOOD_CNC' && activeModule === 'M2_CAM_AUDIT' && (
                <>
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                    <div className="mb-2 flex items-center justify-between font-semibold text-slate-200">
                      <span>WikiHouse 7-Layer DXF Verification</span>
                      <span className="font-mono text-[11px] text-cyan-300">
                        {auditedLayers.length}/7 verified
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {WIKIHOUSE_DXF_LAYERS.map((layer) => {
                        const done = auditedLayers.includes(layer.id);
                        return (
                          <button
                            key={layer.id}
                            type="button"
                            onClick={() => auditDxfLayer(layer.id)}
                            className={`flex w-full items-center justify-between rounded border px-2.5 py-1.5 text-left transition ${
                              done
                                ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200'
                                : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: layer.hexColor }}
                              />
                              <div>
                                <div className="font-mono text-[10px] font-bold">{layer.id}</div>
                                <div className="text-[10px] text-slate-400">
                                  {layer.operation} · Side: {layer.cutSide} · Depth: {layer.cutDepthMm} mm
                                </div>
                              </div>
                            </div>
                            {done ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                            ) : (
                              <span className="font-mono text-[10px] text-amber-400">AUDIT</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                    <div className="mb-2 flex items-center justify-between font-semibold text-slate-200">
                      <span>Seeded CAM Pre-Flight Defects</span>
                      <span className="font-mono text-[11px] text-amber-300">
                        {fixedCamDefects.length}/{SEEDED_CAM_DEFECTS.length} fixed
                      </span>
                    </div>
                    <div className="space-y-2">
                      {SEEDED_CAM_DEFECTS.map((defect) => {
                        const fixed = fixedCamDefects.includes(defect.id);
                        return (
                          <div
                            key={defect.id}
                            className={`rounded-lg border p-2.5 ${
                              fixed
                                ? 'border-emerald-500/40 bg-emerald-950/20'
                                : 'border-amber-500/40 bg-amber-950/20'
                            }`}
                          >
                            <div className="mb-1 font-semibold text-slate-100">{defect.title}</div>
                            <div className="mb-2 font-mono text-[10px] text-red-300">
                              {fixed ? 'RESOLVED' : defect.faultySetting}
                            </div>
                            {!fixed && (
                              <button
                                type="button"
                                onClick={() => fixCamDefect(defect.id)}
                                className="w-full rounded bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                              >
                                Apply Fix: {defect.correctFixLabel}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {/* WOOD CNC MODULE 3: LIVE 3-AXIS CUTTING, FAULT RECOVERY & CALIPER QA */}
              {activeStation === 'WOOD_CNC' && activeModule === 'M3_LIVE_CUT' && (
                <>
                  {vacuumLeakFaultActive && (
                    <div className="animate-pulse rounded-lg border border-red-500 bg-red-950/80 p-3 text-red-100">
                      <div className="mb-1 flex items-center gap-1.5 font-mono text-xs font-bold text-red-300">
                        <AlertOctagon className="h-4 w-4" />
                        CRITICAL ALARM: VACUUM HOLD-DOWN LOSS (-0.38 bar)
                      </div>
                      <p className="mb-2 text-[11px]">
                        {spindleRunning
                          ? 'Hit E-STOP or Feed Hold IMMEDIATELY before the 18 mm plywood sheet shifts!'
                          : 'Spindle halted safely. Reseat edge gasket & seal leak, then release E-STOP and resume.'}
                      </p>
                      {!spindleRunning && (
                        <button
                          type="button"
                          onClick={sealVacuumLeak}
                          className="w-full rounded bg-emerald-500 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                        >
                          Seal Vacuum Gasket &amp; Restore Pressure
                        </button>
                      )}
                    </div>
                  )}

                  {chatterFaultActive && (
                    <div className="rounded-lg border border-amber-500 bg-amber-950/70 p-3 text-amber-100">
                      <div className="mb-1 flex items-center gap-1.5 font-mono text-xs font-bold text-amber-300">
                        <ShieldAlert className="h-4 w-4" />
                        ALARM: SPINDLE CHATTER ({chip.chipLoadMm} mm/tooth)
                      </div>
                      <p className="text-[11px]">
                        Dial Feed Override down into the 0.25–0.45 mm/tooth optimal window to eliminate vibration.
                      </p>
                    </div>
                  )}

                  <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                    <div className="mb-2 flex items-center justify-between font-mono text-[11px]">
                      <span className="text-slate-300">
                        Sheet: <strong className="text-amber-300">{activeSheet?.sheetCode}</strong>
                      </span>
                      <span className="font-bold text-cyan-300">
                        {Math.round(cutProgress * 100)}% Complete
                      </span>
                    </div>
                    <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-gradient-to-r from-amber-500 to-cyan-400 transition-all"
                        style={{ width: `${Math.round(cutProgress * 100)}%` }}
                      />
                    </div>

                    <div className="mb-2.5 grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={startOrResumeCut}
                        disabled={spindleRunning || cutCompleted}
                        className="flex items-center justify-center gap-1 rounded-md bg-emerald-500 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
                      >
                        <Play className="h-3.5 w-3.5" />
                        {cutProgress > 0 ? 'Resume' : 'Cycle Start'}
                      </button>
                      <button
                        type="button"
                        onClick={pauseCut}
                        disabled={!spindleRunning}
                        className="flex items-center justify-center gap-1 rounded-md border border-amber-500/60 bg-amber-500/20 py-2 text-xs font-bold text-amber-200 disabled:opacity-40"
                      >
                        <Pause className="h-3.5 w-3.5" />
                        Feed Hold
                      </button>
                      <button
                        type="button"
                        onClick={toggleEStop}
                        className={`rounded-md py-2 text-xs font-bold ${
                          eStopLatched
                            ? 'bg-red-500 text-white'
                            : 'border border-red-500 bg-red-950/70 text-red-200 hover:bg-red-600 hover:text-white'
                        }`}
                      >
                        {eStopLatched ? 'Release E-STOP' : 'E-STOP'}
                      </button>
                    </div>

                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400">Sim Speed</span>
                      <div className="flex gap-1">
                        {([1, 5, 15] as const).map((mult) => (
                          <button
                            key={mult}
                            type="button"
                            onClick={() => setCutSpeedMultiplier(mult)}
                            className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                              cutSpeedMultiplier === mult
                                ? 'bg-cyan-500 text-slate-950 font-bold'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {mult}×
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={resetCutSimulation}
                          className="rounded bg-slate-800 p-1 text-slate-300 hover:text-white"
                          title="Reset Cut Simulation"
                        >
                          <RotateCcw className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between font-mono text-[11px]">
                        <span className="flex items-center gap-1 text-slate-400">
                          <Sliders className="h-3 w-3" /> Feed Override
                        </span>
                        <span
                          className={
                            chip.status === 'OPTIMAL'
                              ? 'font-bold text-emerald-400'
                              : 'font-bold text-amber-400'
                          }
                        >
                          {feedOverridePct}% ({chip.chipLoadMm} mm/tooth · {chip.status})
                        </span>
                      </div>
                      <input
                        type="range"
                        min={50}
                        max={150}
                        step={5}
                        value={feedOverridePct}
                        onChange={(e) => setFeedOverridePct(Number(e.target.value))}
                        className="w-full accent-cyan-400"
                      />
                    </div>

                    <div className="mt-2.5 grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                      <div
                        className={`rounded border px-2 py-1 ${
                          vacuumFaultHandledSafely
                            ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                            : 'border-slate-800 bg-slate-950 text-slate-400'
                        }`}
                      >
                        {vacuumFaultHandledSafely ? '✓ ' : '○ '}Vacuum Fault Drill
                      </div>
                      <div
                        className={`rounded border px-2 py-1 ${
                          chatterFaultHandledSafely
                            ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                            : 'border-slate-800 bg-slate-950 text-slate-400'
                        }`}
                      >
                        {chatterFaultHandledSafely ? '✓ ' : '○ '}Chatter Recovery Drill
                      </div>
                    </div>
                  </div>

                  {/* Timed 4-Second E-Stop Fault Response Drill (Bay 2) */}
                  <TimedEStopDrillBar bayId="WOOD_CNC" faultKind="VACUUM_DROP" />

                  {/* Post-Cut Virtual Digital Caliper Tolerance QA */}
                  <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 space-y-2">
                    <div className="flex items-center justify-between font-semibold text-slate-200">
                      <span>Post-Cut Digital Caliper QA</span>
                      <span className="font-mono text-[10px] text-cyan-300">Spec: 18.25 ±0.25 mm</span>
                    </div>
                    <VirtualInspectionToolBar
                      bayId="WOOD_CNC"
                      allowedTools={['VIRTUAL_CALIPER']}
                    />
                    <div className="rounded-md border border-slate-800 bg-slate-950 p-2.5 text-center font-mono">
                      <div className="text-[10px] text-slate-400">MEASURED BOWTIE SLOT WIDTH</div>
                      <div className="text-2xl font-bold text-cyan-300">
                        {cutCompleted && woodCncProbe ? `${caliperSampleMm.toFixed(2)} mm` : '— . — mm'}
                      </div>
                      {!cutCompleted ? (
                        <div className="text-[10px] text-slate-500">
                          Complete the sheet cut to take caliper measurement
                        </div>
                      ) : !woodCncProbe ? (
                        <div className="text-[10px] text-amber-300">
                          Probe flange with Virtual Caliper first
                        </div>
                      ) : null}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={!cutCompleted || !woodCncProbe}
                        onClick={() => submitCaliperVerdict('PASS')}
                        className={`rounded-md border py-2 text-xs font-bold disabled:opacity-40 ${
                          caliperSubmittedVerdict === 'PASS'
                            ? caliperQaSubmittedCorrectly
                              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                              : 'border-red-400 bg-red-500/20 text-red-300'
                            : 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                        }`}
                      >
                        APPROVE (In Spec)
                      </button>
                      <button
                        type="button"
                        disabled={!cutCompleted || !woodCncProbe}
                        onClick={() => submitCaliperVerdict('FAIL')}
                        className={`rounded-md border py-2 text-xs font-bold disabled:opacity-40 ${
                          caliperSubmittedVerdict === 'FAIL'
                            ? caliperQaSubmittedCorrectly
                              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                              : 'border-red-400 bg-red-500/20 text-red-300'
                            : 'border-amber-500/50 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                        }`}
                      >
                        REJECT (Out of Spec)
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* WOOD CNC MODULE 4: EXAM SIGN-OFF & CERTIFICATE GENERATION */}
              {activeStation === 'WOOD_CNC' && activeModule === 'M4_EXAM' && (
                <div className="space-y-3">
                  <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 space-y-2.5">
                    <div className="font-semibold text-slate-100">Operator Credential Details</div>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Operator Full Name</span>
                      <input
                        type="text"
                        value={operatorName}
                        onChange={(e) => setOperatorMeta(e.target.value, organization)}
                        className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Microfactory / Community</span>
                      <input
                        type="text"
                        value={organization}
                        onChange={(e) => setOperatorMeta(operatorName, e.target.value)}
                        className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
                      />
                    </label>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 font-mono text-[11px] space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-400">M1 Safety &amp; Tooling:</span>
                      <span className="text-slate-100">{score.m1Setup} / 25</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">M2 CAM &amp; DXF Audit:</span>
                      <span className="text-slate-100">{score.m2CamAudit} / 25</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">M3 Live Cut &amp; Caliper QA:</span>
                      <span className="text-slate-100">{score.m3LiveCut} / 30</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-800 pt-1.5">
                      <span className="text-slate-300">Critical Safety Violations:</span>
                      <span
                        className={
                          score.criticalSafetyCount === 0
                            ? 'font-bold text-emerald-400'
                            : 'font-bold text-red-400'
                        }
                      >
                        {score.criticalSafetyCount} (Must be 0)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-300">Passing Threshold:</span>
                      <span className="text-amber-300">≥ 85% + 0 Safety Faults + Exam Mode</span>
                    </div>
                  </div>

                  {!trackEligibility.eligible && (
                    <div className="rounded-lg border border-red-500/40 bg-red-950/35 p-2.5 text-[10px] text-red-200 space-y-1">
                      <div className="font-mono font-bold uppercase text-red-300">
                        Proctored Gate: {trackEligibility.credentialTier}
                      </div>
                      <ul className="list-disc pl-4 space-y-0.5">
                        {trackEligibility.reasons.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={completeExamAndIssueCertificate}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-500 to-cyan-400 py-2.5 text-xs font-bold text-slate-950 shadow-lg transition hover:brightness-110"
                  >
                    <Award className="h-4 w-4" />
                    {trackEligibility.eligible
                      ? 'Finalize & Issue Certified Credentials'
                      : 'Sign Snapshot Preview (Not Certified)'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Live Audit Telemetry Tail */}
      <div className="h-32 shrink-0 border-t border-slate-800 bg-[#050810] p-2.5">
        <div className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Certification Audit Telemetry ({auditLog.length} events)
        </div>
        <div className="h-20 space-y-1 overflow-y-auto font-mono text-[10px]">
          {[...auditLog].reverse().map((ev) => (
            <div
              key={ev.id}
              className={`rounded px-1.5 py-0.5 ${
                ev.severity === 'CRITICAL_SAFETY'
                  ? 'bg-red-950/80 text-red-300'
                  : ev.severity === 'WARNING'
                    ? 'bg-amber-950/60 text-amber-300'
                    : ev.severity === 'PASS'
                      ? 'bg-emerald-950/40 text-emerald-300'
                      : 'text-slate-400'
              }`}
            >
              [{ev.module.slice(0, 2)}] {ev.message}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
