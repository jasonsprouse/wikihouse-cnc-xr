import { create } from 'zustand';
import {
  DEFAULT_NESTING_OPTIONS,
  WIKIHOUSE_DXF_LAYERS,
} from '../domain/skylark/catalog';
import { COMMUNITY_PRESETS, WIKIHOUSE_DESIGNS, type WikiHouseDesignId } from '../domain/skylark/presets';
import { deriveCommunityCutList } from '../domain/nesting/cutListPipeline';
import type {
  BuildingConfig,
  CommunityCutListResult,
  CommunityPlan,
  NestingOptions,
  WikiHouseDxfLayer,
} from '../domain/skylark/types';
import {
  type AuditEvent,
  type CertificationMode,
  type CertificationModuleId,
  type ModuleScoreBreakdown,
  ROUTER_BITS,
  type RouterBitId,
} from '../domain/certification/certificationSchema';
import {
  computeChipLoadTelemetry,
  computeVacuumTelemetry,
  evaluateCaliperMeasurement,
  evaluateCertificationScore,
} from '../domain/certification/cncPhysics';
import {
  type AnyCredentialVerificationResult,
  type IssuedCertificate,
  issueVerifiableCertificate,
  verifyAnyCredentialProof,
} from '../domain/certification/certificateGenerator';
import { DEFAULT_MAKERSPACE_CONFIG } from '../domain/makerspace/facilityEngine';
import { deriveMultiProcessFabrication } from '../domain/makerspace/multiProcessDeriver';
import {
  type BayBadgeScore,
  evaluateMachiningPhysics,
  evaluateWeldPhysics,
  type IssuedMasterCredential,
  issueMasterMakerspaceCredential,
  type LaserCertState,
  type LaserMaterialCandidate,
  type MachiningCertState,
  scoreLaserBay,
  scoreMachiningBay,
  scoreWeldingBay,
  scoreZoningBay,
  type WeldingCertState,
  type ZoningCertState,
} from '../domain/makerspace/makerspaceCertification';
import type {
  BayZonePlacement,
  FabricationBayId,
  MakerspaceFacilityConfig,
  MultiProcessFabricationResult,
} from '../domain/makerspace/types';
import { DEFAULT_ROBOT_FLEET, ROBOT_DESIGNS } from '../domain/robotics/robotCatalog';
import {
  evaluateRebarH2SafetyLoop,
  INITIAL_REBAR_H2_CERT_STATE,
  scoreRebarH2ArmBay,
} from '../domain/robotics/rebarH2Engine';
import {
  evaluateAssemblyElectricalSafety,
  evaluateRobotTestTelemetry,
  issueRobotBuildPassport,
  scoreRobotAssemblyBay,
  scoreRobotTestingBay,
} from '../domain/robotics/robotCertification';
import {
  deriveRobotCotsBom,
  deriveRobotWoodParts,
} from '../domain/robotics/robotDeriver';
import type {
  CutListScope,
  FuelCellBayVentilation,
  IssuedRobotBuildPassport,
  PowertrainMode,
  RebarGradeChoice,
  RebarH2ArmCertState,
  RobotAssemblyCertState,
  RobotBaseId,
  RobotBomResult,
  RobotChassisMaterial,
  RobotDesignId,
  RobotFleetPlan,
  RobotPayloadId,
  RobotTestingCertState,
} from '../domain/robotics/types';
import {
  evaluateUnifiedWorkflow,
  INITIAL_STOCK_CHECKLIST,
  type StockChecklistState,
  type UnifiedWorkflowState,
  type WorkspaceTab,
} from '../domain/workflow/unifiedPipeline';
import {
  evaluateCertificationStateMachine,
  type CertificationStateMachineModel,
} from '../domain/workflow/certificationStateMachine';
import {
  evaluateProjectCircuit,
  type ProjectCircuitModel,
  type ProjectCircuitScope,
} from '../domain/workflow/projectCircuit';
import type { XrStationAnchor } from '../xr/xrStore';
import type { OperationalDiagramId } from '../domain/diagrams/componentDiagrams';
import type {
  CertificationBayId,
  CertificationTrackId,
  SectionId,
} from '../domain/tracks/trackRegistry';
import { getTrackRequiredBays } from '../domain/tracks/trackRegistry';
import type { BomCurrency, BomSourcingTier } from '../domain/bom/masterBom';
import { playWorkshopCue } from '../domain/audio/workshopAudio';
import {
  GUIDED_STARTER_BUILDS,
  type GuidedStarterChoice,
} from '../domain/guided/guidedBuild';
import {
  type CredentialTier,
  evaluateProctoredGate,
  evaluateQaVerdictAgainstSample,
  generateRandomizedExamSamples,
} from '../domain/certification/proctoredGating';

export type CircuitViewMode = 'CIRCUIT' | 'STATE_MACHINE';

export type PostProcessorId =
  | 'GRBL_LINUXCNC'
  | 'MACH3_4'
  | 'SHOPBOT'
  | 'CENTROID'
  | 'LIGHTBURN';

export type InspectionToolId =
  | 'NONE'
  | 'VIRTUAL_CALIPER'
  | 'DIGITAL_MULTIMETER'
  | 'TORQUE_WRENCH';

export interface InspectionReading {
  toolId: InspectionToolId;
  measuredValue: number;
  unit: string;
  specLabel: string;
  inSpec: boolean;
  probedAtIso: string;
}

export interface HouseRaisingCertState {
  solePlateAnchorBoltsTorqued: boolean;
  floorCassettesSquared: boolean;
  wallCassettesRaised: boolean;
  bowtieKeysLocked: boolean;
  roofCassettesSeated: boolean;
  diagonalMeasuredDiffMm: number;
  plumbVerified: boolean;
  qaSubmittedVerdict: 'PASS' | 'FAIL' | null;
  qaCorrect: boolean;
}

export interface TrackBadgeScore {
  bayId: CertificationBayId;
  title: string;
  score: number;
  criticalFaults: number;
  passed: boolean;
}

export type TimedDrillFaultKind = 'H2_LEAK' | 'PEDESTRIAN_LIDAR' | 'VACUUM_DROP';

export interface TimedFaultDrillState {
  active: boolean;
  bayId: CertificationBayId | null;
  faultKind: TimedDrillFaultKind | null;
  startedAtMs: number;
  deadlineMs: number;
  elapsedMs: number;
  limitMs: number;
  reactionTimeMs: number | null;
  outcome: 'IDLE' | 'PENDING' | 'PASSED' | 'TIMED_OUT';
}

export interface ArmKinematicsState {
  slewDeg: number;
  shoulderDeg: number;
  elbowDeg: number;
  wristDeg: number;
  payloadKg: number;
}

export interface GuidedBuildState {
  active: boolean;
  starterId: GuidedStarterChoice | null;
  stepIndex: number;
  completedSteps: number[];
}

export interface GfpIdentitySession {
  did: string;
  publicKeyPem: string;
  privateKeyPem: string;
  displayName: string;
  organization: string;
  chapterName: string | null;
  kycTier: 'tier0_social' | 'tier1_plaid_bank' | 'tier2_plaid_idv';
  bankLinked: boolean;
  sybilDuplicateBlocked: boolean;
  verifiedHumanHash: string;
  auth0Sub: string;
  createdAtIso: string;
}

export interface GfpVerifiableCredentialRecord {
  trackId: string;
  gfpVrTrackId: string;
  microfactoryTrackId: string;
  vcId: string;
  vcJson: string;
  subjectDid: string;
  issuerDid: string;
  issuanceDate: string;
  expirationDate: string;
  stageAStatus: 'PASSED';
  qrPayload: string;
}

export interface ProctorCheckoffRecord {
  vcId: string;
  stageAJwsSha256: string;
  subjectDid: string;
  trackId: string;
  microfactoryTrackId: string;
  proctorDid: string;
  proctorName: string;
  facilityId: string;
  checkedOffAtIso: string;
  notes: string;
  attestationJson: string;
}

export interface ItemBuildPassportRecord {
  itemDid: string;
  assetKind: 'WIKIHOUSE' | 'ROBOT';
  serialNumber: string;
  designCode: string;
  commitmentRoot: string;
  appraisedValueCents: number;
  issuedAtIso: string;
  passportJson: string;
}

export interface CredentialGateSummary {
  credentialTier: CredentialTier;
  certified: boolean;
  trackId: string;
  reasons: string[];
  evaluatedAtIso: string;
}

export type {
  WorkspaceTab,
  StockChecklistState,
  UnifiedWorkflowState,
  ProjectCircuitModel,
  ProjectCircuitScope,
  CertificationStateMachineModel,
};

export type CutListDiscipline =
  | 'WOOD_CNC'
  | 'LASER'
  | 'WELDING'
  | 'MACHINING'
  | 'ROBOT_COTS';

function makeEvent(
  module: CertificationModuleId,
  severity: AuditEvent['severity'],
  message: string
): AuditEvent {
  return {
    id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestampIso: new Date().toISOString(),
    module,
    severity,
    message,
  };
}

const initialVisibleLayers: Record<WikiHouseDxfLayer, boolean> =
  WIKIHOUSE_DXF_LAYERS.reduce(
    (acc, layer) => {
      acc[layer.id] = true;
      return acc;
    },
    {} as Record<WikiHouseDxfLayer, boolean>
  );

const initialCommunity = COMMUNITY_PRESETS[0];
const initialRobotFleet: RobotFleetPlan = DEFAULT_ROBOT_FLEET;
const initialCutListScope: CutListScope = 'COMBINED';
const initialRobotWoodParts = deriveRobotWoodParts(initialRobotFleet);
const initialCutList = deriveCommunityCutList(
  initialCommunity,
  DEFAULT_NESTING_OPTIONS,
  initialRobotWoodParts,
  initialCutListScope
);
const initialFabrication = deriveMultiProcessFabrication(
  initialCommunity,
  initialCutList,
  DEFAULT_MAKERSPACE_CONFIG,
  initialRobotFleet,
  initialCutListScope
);
const initialRobotBom = deriveRobotCotsBom(initialRobotFleet);

const initialRobotAssembly: RobotAssemblyCertState = {
  ppeSafetyGlasses: false,
  ppeEsdWristStrap: false,
  esdMatGrounded: false,
  metalJewelryTrapActive: true, // Starts ON: operator must remove watch / uninsulated wrench!
  frameSeatedOnJig: false,
  cncDeckMounted: false,
  machinedHubsInstalled: false,
  torqueAuditPassed: false,
  hubTorqueNm: 14, // Planted under-torqued wheel hub vs 28 +/-2 N*m spec!
  laserBracketsAndPlateMounted: false,
  payloadModuleLocked: false,
  preChargeResistorVerified: false,
  polarityVerified: false,
  canTerminationOhms: 120, // Missing 2nd 120 Ohm bus terminator -> must install to read 60.0 Ohm
  canBusVerified: false,
  hardwiredEStopContinuityVerified: false,
  smokeTestPassed: false,
  insulationResistanceMOhm: 0.4, // Planted pinched harness (0.4 MOhm vs >= 10 MOhm spec -> FAIL!)
  qaSubmittedVerdict: null,
  qaCorrect: false,
};

const initialRobotTesting: RobotTestingCertState = {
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
  measuredStopDistanceM: 0.41, // Nominal <= 0.50 m IEC 60204-1 spec -> PASS
  qaSubmittedVerdict: null,
  qaCorrect: false,
};

const initialZoning: ZoningCertState = {
  checkedHotWorkWall: false,
  checkedDustSparkIsolation: false,
  checkedPowerHeadroom: false,
  checkedFireAndEyewash: false,
  checkedMainLoto: false,
};

const initialWelding: WeldingCertState = {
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
  filletGaugeMm: 4.6, // Planted undersized 4.6 mm fillet vs 6.0 +/- 0.5 mm spec
  qaSubmittedVerdict: null,
  qaCorrect: false,
};

const initialLaser: LaserCertState = {
  ppeLaserGoggles: false,
  materialSelected: 'PVC_VINYL_TRAP', // Starts with hazardous PVC on pallet — operator must inspect & reject!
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
  kerfMeasuredMm: 0.19, // Nominal 0.18 +/- 0.05 mm (IN SPEC -> PASS)
  qaSubmittedVerdict: null,
  qaCorrect: false,
};

const initialMachining: MachiningCertState = {
  ppeSafetyGlasses: false,
  ppeLooseGlovesTrap: false,
  chuckKeyRemoved: false, // Starts seated in chuck — operator must remove before spindle start!
  workholdingClamped: false,
  coolantOn: false,
  edgeFinderZeroed: false,
  guardDoorClosed: false,
  spindleRpm: 880, // Optimal for Ø40 mm 4140 steel (~110 m/min)
  spindleRunning: false,
  progress: 0,
  overloadFaultActive: false,
  overloadFaultTriggered: false,
  overloadFaultHandled: false,
  cutCompleted: false,
  micrometerMm: 20.09, // Nominal 20.00 +/- 0.05 mm (OUT OF SPEC -> FAIL)
  qaSubmittedVerdict: null,
  qaCorrect: false,
};

const initialHouseRaising: HouseRaisingCertState = {
  solePlateAnchorBoltsTorqued: false,
  floorCassettesSquared: false,
  wallCassettesRaised: false,
  bowtieKeysLocked: false,
  roofCassettesSeated: false,
  diagonalMeasuredDiffMm: 2.1,
  plumbVerified: false,
  qaSubmittedVerdict: null,
  qaCorrect: false,
};

const initialTimedFaultDrill: TimedFaultDrillState = {
  active: false,
  bayId: null,
  faultKind: null,
  startedAtMs: 0,
  deadlineMs: 0,
  elapsedMs: 0,
  limitMs: 4000,
  reactionTimeMs: null,
  outcome: 'IDLE',
};

const initialArmKinematics: ArmKinematicsState = {
  slewDeg: 0,
  shoulderDeg: 35,
  elbowDeg: -45,
  wristDeg: 0,
  payloadKg: 12,
};

function scoreHouseRaisingFromState(
  h: HouseRaisingCertState,
  auditLog: AuditEvent[]
): TrackBadgeScore {
  let pts = 0;
  if (h.solePlateAnchorBoltsTorqued) pts += 15;
  if (h.floorCassettesSquared) pts += 15;
  if (h.wallCassettesRaised) pts += 15;
  if (h.bowtieKeysLocked) pts += 15;
  if (h.roofCassettesSeated) pts += 15;
  if (h.plumbVerified && h.diagonalMeasuredDiffMm <= 3.0) pts += 15;
  if (h.qaCorrect) pts += 10;

  const criticalFaults = auditLog.filter(
    (e) => e.severity === 'CRITICAL_SAFETY' && e.message.includes('[HOUSE_RAISING]')
  ).length;
  const score = Math.min(100, pts);
  return {
    bayId: 'HOUSE_RAISING',
    title: 'WikiHouse Skylark Cassette Raising & Plumb',
    score,
    criticalFaults,
    passed: score >= 85 && criticalFaults === 0 && h.diagonalMeasuredDiffMm <= 3.0,
  };
}

export interface AppState {
  // Sectioned Architecture, Tracks, Master BOM, Audio & Guided Build (Phase 1-3 Foundation)
  activeSection: SectionId;
  setActiveSection: (section: SectionId) => void;
  activeTrackId: CertificationTrackId | string;
  setActiveTrackId: (trackId: CertificationTrackId | string) => void;
  bomCurrency: BomCurrency;
  setBomCurrency: (currency: BomCurrency) => void;
  bomSourcingTier: BomSourcingTier;
  setBomSourcingTier: (tier: BomSourcingTier) => void;
  selectedBomPartId: string | null;
  highlightedPartIds: string[];
  selectBomPart: (partId: string | null, linkedPartIds?: string[]) => void;
  audioMuted: boolean;
  toggleAudioMuted: () => void;
  setAudioMuted: (muted: boolean) => void;
  guidedBuild: GuidedBuildState;
  startGuidedBuild: (starterId: GuidedStarterChoice) => void;
  advanceGuidedBuildStep: () => void;
  setGuidedBuildStep: (idx: number) => void;
  exitGuidedBuild: () => void;
  postProcessorId: PostProcessorId;
  setPostProcessorId: (id: PostProcessorId) => void;

  // Extended Station Selection (supports 8 base bays + HOUSE_RAISING)
  activeCertificationStation: CertificationBayId;
  setActiveCertificationStation: (bay: CertificationBayId) => void;
  openCertificationStationInXrLab: (bay: CertificationBayId) => void;

  // Phase 2: House Raising, Timed Drills, Inspection Tools, Arm Kinematics, Assembly Manual
  houseRaisingCert: HouseRaisingCertState;
  toggleHouseRaisingStep: (
    step:
      | 'solePlateAnchorBoltsTorqued'
      | 'floorCassettesSquared'
      | 'wallCassettesRaised'
      | 'bowtieKeysLocked'
      | 'roofCassettesSeated'
      | 'plumbVerified'
  ) => void;
  setHouseRaisingDiagonal: (diffMm: number) => void;
  submitHouseRaisingQa: (verdict: 'PASS' | 'FAIL') => void;
  resetHouseRaisingBay: () => void;

  timedFaultDrills: TimedFaultDrillState;
  startTimedFaultDrill: (
    bayId: CertificationBayId,
    faultKind: TimedDrillFaultKind,
    limitMs?: number
  ) => void;
  tickTimedDrill: (dtSec: number) => void;
  resolveTimedDrillByEStop: () => void;
  resetTimedDrill: () => void;

  activeInspectionTool: InspectionToolId;
  inspectionReadings: Record<string, InspectionReading>;
  setActiveInspectionTool: (tool: InspectionToolId) => void;
  recordInspectionProbe: (bayId: string, reading: InspectionReading) => void;
  clearInspectionReadings: () => void;

  armKinematics: ArmKinematicsState;
  setArmKinematics: (patch: Partial<ArmKinematicsState>) => void;
  assemblyManualStep: number;
  setAssemblyManualStep: (step: number) => void;

  // Phase 3: goodfaith-nx Identity, W3C VCs, Proctor Checkoffs & Item Build Passports
  gfpIdentitySession: GfpIdentitySession | null;
  setGfpIdentitySession: (session: GfpIdentitySession | null) => void;
  issuedTrackCredentials: GfpVerifiableCredentialRecord[];
  issueTrackVerifiableCredential: (record: GfpVerifiableCredentialRecord) => void;
  proctorCheckoffs: ProctorCheckoffRecord[];
  recordStageBProctorCheckoff: (record: ProctorCheckoffRecord) => void;
  issuedItemPassports: ItemBuildPassportRecord[];
  mintItemBuildPassport: (record: ItemBuildPassportRecord) => void;
  lastCredentialGateResult: CredentialGateSummary | null;

  // Navigation
  activeTab: WorkspaceTab;
  setActiveTab: (tab: WorkspaceTab) => void;
  activeDiagramId: OperationalDiagramId;
  setActiveDiagramId: (id: OperationalDiagramId) => void;
  activeCircuitScope: ProjectCircuitScope;
  circuitScopePinnedByUser: boolean;
  setActiveCircuitScope: (scope: ProjectCircuitScope) => void;
  circuitViewMode: CircuitViewMode;
  setCircuitViewMode: (mode: CircuitViewMode) => void;
  showCircuitOverlay: boolean;
  toggleCircuitOverlay: () => void;
  setShowCircuitOverlay: (open: boolean) => void;
  showVrCircuitBoard: boolean;
  toggleVrCircuitBoard: () => void;

  // Community Planner & WikiHouse Designs
  activeWikihouseDesignId: WikiHouseDesignId;
  selectWikihouseDesign: (id: WikiHouseDesignId) => void;
  community: CommunityPlan;
  selectedBuildingId: string | null;
  xrayStructuralMode: boolean;
  nestingOptions: NestingOptions;
  cutList: CommunityCutListResult;
  activeSheetIndex: number;
  visibleDxfLayers: Record<WikiHouseDxfLayer, boolean>;

  // Multi-Discipline Makerspace Facility & Fabrication Travelers
  facilityConfig: MakerspaceFacilityConfig;
  fabrication: MultiProcessFabricationResult;
  activeCutListDiscipline: CutListDiscipline;
  cutListScope: CutListScope;
  activeLaserSheetIndex: number;
  activeCertBay: FabricationBayId;
  stockChecklist: StockChecklistState;
  toggleStockCheck: (field: keyof StockChecklistState) => void;
  hasExportedShopPacket: boolean;
  markShopPacketExported: () => void;

  // Modular Robot Configurator & BOM
  activeRobotDesignId: RobotDesignId;
  selectRobotDesign: (id: RobotDesignId) => void;
  robotFleet: RobotFleetPlan;
  robotBom: RobotBomResult;
  robotExplodedFactor: number; // 0 (assembled) .. 1 (exploded)
  setRobotBase: (baseId: RobotBaseId) => void;
  setRobotPayload: (payloadId: RobotPayloadId) => void;
  setRobotChassisMaterial: (mat: RobotChassisMaterial) => void;
  setRobotQuantity: (qty: number) => void;
  toggleRobotOption: (opt: 'includeAssemblyJig' | 'includeSpareQuickSwapPlate') => void;
  setRobotExplodedFactor: (factor: number) => void;
  setCutListScope: (scope: CutListScope) => void;

  updateFacilityConfig: (patch: Partial<MakerspaceFacilityConfig>) => void;
  updateBayPlacement: (
    bayId: BayZonePlacement['bayId'],
    patch: Partial<Pick<BayZonePlacement, 'xM' | 'zM'>>
  ) => void;
  setActiveCutListDiscipline: (disc: CutListDiscipline) => void;
  setActiveLaserSheetIndex: (idx: number) => void;
  setActiveCertBay: (bay: FabricationBayId) => void;
  openBayInXrLab: (bay: FabricationBayId) => void;

  selectPreset: (presetId: string) => void;
  selectBuilding: (id: string | null) => void;
  toggleXrayMode: () => void;
  addBuilding: () => void;
  updateBuilding: (id: string, patch: Partial<BuildingConfig>) => void;
  removeBuilding: (id: string) => void;
  updateNestingOptions: (patch: Partial<NestingOptions>) => void;
  setActiveSheetIndex: (idx: number) => void;
  toggleDxfLayer: (layer: WikiHouseDxfLayer) => void;
  sendSheetToCncLab: (sheetIdx: number) => void;

  // WebXR / 3D CNC Wood Bay Certification State
  xrAnchor: XrStationAnchor;
  setXrAnchor: (anchor: XrStationAnchor) => void;
  showSheetDxfOverlayIn3d: boolean;
  toggleSheetDxfOverlayIn3d: () => void;
  showInstructorNpc: boolean;
  toggleInstructorNpc: () => void;

  certMode: CertificationMode;
  activeModule: CertificationModuleId;
  operatorName: string;
  organization: string;
  setOperatorMeta: (name: string, org: string) => void;
  setActiveModule: (mod: CertificationModuleId) => void;

  // Wood CNC M1-M3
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
  auditedLayers: WikiHouseDxfLayer[];
  fixedCamDefects: string[];
  spindleRunning: boolean;
  cutPaused: boolean;
  cutProgress: number;
  cutSpeedMultiplier: 1 | 5 | 15;
  feedOverridePct: number;
  gantryPosMm: [number, number, number];
  vacuumLeakFaultActive: boolean;
  chatterFaultActive: boolean;
  vacuumFaultTriggeredOnce: boolean;
  chatterFaultTriggeredOnce: boolean;
  vacuumFaultHandledSafely: boolean;
  chatterFaultHandledSafely: boolean;
  cutCompleted: boolean;
  caliperSampleMm: number;
  caliperQaSubmittedCorrectly: boolean;
  caliperSubmittedVerdict: 'PASS' | 'FAIL' | null;

  togglePpe: (item: 'glasses' | 'earmuffs' | 'dustMask' | 'looseGloves') => void;
  verifySpoilboard: () => void;
  toggleVacuumPump: () => void;
  toggleVacuumZone: (zoneIdx: 0 | 1 | 2 | 3) => void;
  installRouterBit: (bit: RouterBitId) => void;
  torqueCollet: () => void;
  homeMachine: () => void;
  probeXyzZero: () => void;
  toggleEStop: () => void;
  auditDxfLayer: (layer: WikiHouseDxfLayer) => void;
  fixCamDefect: (defectId: string) => void;
  startOrResumeCut: () => void;
  pauseCut: () => void;
  resetCutSimulation: () => void;
  setCutSpeedMultiplier: (mult: 1 | 5 | 15) => void;
  setFeedOverridePct: (pct: number) => void;
  sealVacuumLeak: () => void;
  tickCutSimulation: (dtSec: number) => void;
  submitCaliperVerdict: (verdict: 'PASS' | 'FAIL') => void;

  // New Multi-Discipline Makerspace Certification Bays
  zoningCert: ZoningCertState;
  weldingCert: WeldingCertState;
  laserCert: LaserCertState;
  machiningCert: MachiningCertState;
  robotAssemblyCert: RobotAssemblyCertState;
  robotTestingCert: RobotTestingCertState;
  rebarH2ArmCert: RebarH2ArmCertState;

  // Bay 8: Welded ASTM A706 Rebar + 4-DOF Arm + H2 Hybrid Actions
  setRebarH2PowertrainMode: (mode: PowertrainMode) => void;
  selectRebarGrade: (grade: RebarGradeChoice) => void;
  selectFuelCellBayVentilation: (vent: FuelCellBayVentilation) => void;
  toggleRebarH2Flag: (
    flag:
      | 'rebarTrussWelded'
      | 'slewingRingAnd4DofArmMounted'
      | 'iso9409PlateAndDriveVerified'
      | 'ros2ComputeAndCanVerified'
      | 'h2LeakSensorHighestPointMounted'
      | 'h2RegulatorAndNcSolenoidVerified'
  ) => void;
  injectRebarH2Fault: (fault: 'H2_LEAK' | 'STACK_OVERTEMP' | 'ESTOP') => void;
  clearRebarH2Fault: (fault: 'H2_LEAK' | 'STACK_OVERTEMP' | 'ESTOP') => void;
  submitRebarH2Qa: (verdict: 'PASS' | 'FAIL') => void;
  resetRebarH2Bay: () => void;

  // Robot Assembly Bay Actions (Bay 6)
  toggleRobotAsmFlag: (
    field:
      | 'ppeSafetyGlasses'
      | 'ppeEsdWristStrap'
      | 'esdMatGrounded'
      | 'metalJewelryTrapActive'
      | 'frameSeatedOnJig'
      | 'cncDeckMounted'
      | 'machinedHubsInstalled'
      | 'laserBracketsAndPlateMounted'
      | 'payloadModuleLocked'
      | 'preChargeResistorVerified'
      | 'polarityVerified'
      | 'hardwiredEStopContinuityVerified'
  ) => void;
  runHubTorqueAudit: () => void;
  installCanBusTerminator: () => void;
  runRobotSmokeTest: () => void;
  submitRobotAsmQa: (verdict: 'PASS' | 'FAIL') => void;
  resetRobotAssembly: () => void;

  // Robot Safety Test Cell Actions (Bay 7)
  toggleRobotTestFlag: (
    field:
      | 'interlockGateClosed'
      | 'lightCurtainArmed'
      | 'wirelessEStopPaired'
      | 'deadManSwitchEngaged'
      | 'imuZeroed'
      | 'encodersVerified'
      | 'lidarSafetyZonesVerified'
      | 'bmsBalanceVerified'
  ) => void;
  toggleRobotTestEStop: () => void;
  setRobotTestSpeed: (speedMs: number) => void;
  startOrResumeRobotTest: () => void;
  clearRobotTestFault: () => void;
  tickRobotTestSim: (dtSec: number) => void;
  submitRobotTestQa: (verdict: 'PASS' | 'FAIL') => void;
  resetRobotTest: () => void;

  toggleZoningCheck: (field: keyof ZoningCertState) => void;

  // Welding Bay Actions
  toggleWeldingFlag: (
    field:
      | 'ppeHelmet'
      | 'ppeLeatherJacket'
      | 'ppeWeldingGloves'
      | 'curtainClosed'
      | 'woodDustClearChecked'
      | 'groundClampAttached'
      | 'gasCylinderOpen'
  ) => void;
  setWeldingParams: (patch: Partial<Pick<WeldingCertState, 'voltageV' | 'wireFeedMMin' | 'gasFlowLMin'>>) => void;
  startOrResumeWeld: () => void;
  haltWeld: () => void;
  restoreWeldingGas: () => void;
  tickWeldingSim: (dtSec: number) => void;
  submitWeldQa: (verdict: 'PASS' | 'FAIL') => void;
  resetWeldingBay: () => void;

  // Laser Bay Actions
  toggleLaserFlag: (
    field: 'ppeLaserGoggles' | 'fumeExtractorOn' | 'assistGasOn' | 'focusCalibrated' | 'lidClosed'
  ) => void;
  selectLaserMaterial: (mat: LaserMaterialCandidate) => void;
  toggleLaserEStop: () => void;
  startOrResumeLaser: () => void;
  clearLaserFlareFault: () => void;
  tickLaserSim: (dtSec: number) => void;
  submitLaserQa: (verdict: 'PASS' | 'FAIL') => void;
  resetLaserBay: () => void;

  // Machining Bay Actions
  toggleMachiningFlag: (
    field:
      | 'ppeSafetyGlasses'
      | 'ppeLooseGlovesTrap'
      | 'chuckKeyRemoved'
      | 'workholdingClamped'
      | 'coolantOn'
      | 'edgeFinderZeroed'
      | 'guardDoorClosed'
  ) => void;
  setMachiningRpm: (rpm: number) => void;
  startOrResumeMachining: () => void;
  haltMachining: () => void;
  tickMachiningSim: (dtSec: number) => void;
  submitMachiningQa: (verdict: 'PASS' | 'FAIL') => void;
  resetMachiningBay: () => void;

  // Scoring, Unified Pipeline & Certificates
  examModeCompleted: boolean;
  auditLog: AuditEvent[];
  issuedCertificate: IssuedCertificate | null;
  issuedMasterCredential: IssuedMasterCredential | null;
  issuedRobotPassport: IssuedRobotBuildPassport | null;
  getScoreBreakdown: () => ModuleScoreBreakdown;
  getAllBayBadges: () => BayBadgeScore[];
  getHouseRaisingBadge: () => TrackBadgeScore;
  getTrackBadges: (trackId?: string) => TrackBadgeScore[];
  getUnifiedWorkflow: () => UnifiedWorkflowState;
  getProjectCircuit: (scope?: ProjectCircuitScope) => ProjectCircuitModel;
  getCertificationStateMachine: (scope?: ProjectCircuitScope) => CertificationStateMachineModel;
  verifyOfflineProof: (jsonText: string) => Promise<AnyCredentialVerificationResult>;
  startTrainingMode: () => void;
  startProctoredExam: {
    (): void;
    (options?: { randomizeTraps?: boolean; seed?: number }): void;
  };
  completeExamAndIssueCertificate: () => Promise<void>;
}

function computeWoodScoreFromState(s: AppState): ModuleScoreBreakdown {
  const vac = computeVacuumTelemetry({
    pumpOn: s.vacuumPumpOn,
    zonesEnabled: s.vacuumZones,
    spoilboardFlycutVerified: s.spoilboardFlycutVerified,
    leakFaultActive: s.vacuumLeakFaultActive,
  });

  const woodAuditLog = s.auditLog.filter(
    (e) =>
      !e.message.includes('[ZONING]') &&
      !e.message.includes('[HOUSE_RAISING]') &&
      !e.message.includes('[WELD]') &&
      !e.message.includes('[LASER]') &&
      !e.message.includes('[MACH]') &&
      !e.message.includes('[ROBOT_ASM]') &&
      !e.message.includes('[ROBOT_TEST]') &&
      !e.message.includes('[REBAR_H2]')
  );

  return evaluateCertificationScore({
    ppeGlasses: s.ppeGlasses,
    ppeEarmuffs: s.ppeEarmuffs,
    ppeDustMask: s.ppeDustMask,
    ppeLooseGlovesTrap: s.ppeLooseGlovesTrap,
    spoilboardVerified: s.spoilboardFlycutVerified,
    vacuumSafe: vac.safeHoldDown,
    installedBit: s.installedBit,
    colletTorqued: s.colletTorqued,
    machineHomed: s.machineHomed,
    xyzZeroed: s.xyzZeroed,
    eStopTested: s.eStopTested,
    layersAuditedCount: s.auditedLayers.length,
    camDefectsFixedCount: s.fixedCamDefects.length,
    cutCompleted: s.cutCompleted,
    vacuumFaultHandledSafely: s.vacuumFaultHandledSafely,
    chatterFaultHandledSafely: s.chatterFaultHandledSafely,
    caliperQaSubmittedCorrectly: s.caliperQaSubmittedCorrectly,
    examModeCompleted: s.examModeCompleted,
    auditLog: woodAuditLog,
  });
}

function recomputeAll(
  community: CommunityPlan,
  nestingOptions: NestingOptions,
  facilityConfig: MakerspaceFacilityConfig,
  robotFleet: RobotFleetPlan,
  cutListScope: CutListScope
) {
  const robotWoodParts = deriveRobotWoodParts(robotFleet);
  const cutList = deriveCommunityCutList(
    community,
    nestingOptions,
    robotWoodParts,
    cutListScope
  );
  const fabrication = deriveMultiProcessFabrication(
    community,
    cutList,
    facilityConfig,
    robotFleet,
    cutListScope
  );
  const robotBom = deriveRobotCotsBom(robotFleet);
  return { cutList, fabrication, robotBom };
}

export const useAppStore = create<AppState>((set, get) => ({
  // Sectioned Architecture, Tracks, Master BOM, Audio & Guided Build
  activeSection: 'HOUSES',
  setActiveSection: (activeSection) => set({ activeSection }),
  activeTrackId: 'TRACK_WIKIHOUSE_TIMBER_RAISING',
  setActiveTrackId: (activeTrackId) => set({ activeTrackId }),
  bomCurrency: 'USD',
  setBomCurrency: (bomCurrency) => set({ bomCurrency }),
  bomSourcingTier: 'LOCAL_OPENSOURCE',
  setBomSourcingTier: (bomSourcingTier) => set({ bomSourcingTier }),
  selectedBomPartId: null,
  highlightedPartIds: [],
  selectBomPart: (partId, linkedPartIds) => {
    if (!partId) {
      set({ selectedBomPartId: null, highlightedPartIds: [] });
      return;
    }
    const merged = [partId, ...(linkedPartIds ?? []).filter((id) => id !== partId)];
    set({ selectedBomPartId: partId, highlightedPartIds: merged });
  },
  audioMuted: false,
  toggleAudioMuted: () => set((s) => ({ audioMuted: !s.audioMuted })),
  setAudioMuted: (audioMuted) => set({ audioMuted }),
  guidedBuild: {
    active: false,
    starterId: null,
    stepIndex: 0,
    completedSteps: [],
  },
  startGuidedBuild: (starterId) => {
    const spec = GUIDED_STARTER_BUILDS[starterId];
    if (!spec) return;
    if (starterId === 'WH_MICRO_STUDIO_XXXS') {
      get().selectWikihouseDesign('WH_MICRO_STUDIO_XXXS');
    } else if (starterId === 'RBT_BIRCH_DOG') {
      get().selectRobotDesign('RBT_BIRCH_DOG');
    } else if (starterId === 'RBT_REBAR_H2_ARM') {
      get().selectRobotDesign('RBT_REBAR_H2_ARM');
    }
    const firstStep = spec.steps[0];
    set({
      activeSection: spec.section,
      activeTrackId: spec.trackId,
      guidedBuild: {
        active: true,
        starterId,
        stepIndex: 0,
        completedSteps: [],
      },
      activeTab: firstStep?.targetTab ?? 'COMMUNITY',
      ...(firstStep?.targetBay
        ? {
            activeCertificationStation: firstStep.targetBay,
            ...(firstStep.targetBay !== 'HOUSE_RAISING' ? { activeCertBay: firstStep.targetBay } : {}),
          }
        : {}),
    });
  },
  advanceGuidedBuildStep: () => {
    const s = get();
    const { starterId, stepIndex, completedSteps } = s.guidedBuild;
    if (!starterId) return;
    const steps = GUIDED_STARTER_BUILDS[starterId].steps;
    const nextCompleted = completedSteps.includes(stepIndex)
      ? completedSteps
      : [...completedSteps, stepIndex];
    const nextIdx = Math.min(steps.length - 1, stepIndex + 1);
    const targetStep = steps[nextIdx];
    set({
      guidedBuild: {
        active: true,
        starterId,
        stepIndex: nextIdx,
        completedSteps: nextCompleted,
      },
      ...(targetStep ? { activeTab: targetStep.targetTab } : {}),
      ...(targetStep?.targetBay
        ? {
            activeCertificationStation: targetStep.targetBay,
            ...(targetStep.targetBay !== 'HOUSE_RAISING' ? { activeCertBay: targetStep.targetBay } : {}),
          }
        : {}),
    });
  },
  setGuidedBuildStep: (idx) => {
    const s = get();
    const { starterId } = s.guidedBuild;
    if (!starterId) return;
    const steps = GUIDED_STARTER_BUILDS[starterId].steps;
    const clamped = Math.max(0, Math.min(steps.length - 1, Math.round(idx)));
    const targetStep = steps[clamped];
    set({
      guidedBuild: {
        ...s.guidedBuild,
        active: true,
        stepIndex: clamped,
      },
      ...(targetStep ? { activeTab: targetStep.targetTab } : {}),
      ...(targetStep?.targetBay
        ? {
            activeCertificationStation: targetStep.targetBay,
            ...(targetStep.targetBay !== 'HOUSE_RAISING' ? { activeCertBay: targetStep.targetBay } : {}),
          }
        : {}),
    });
  },
  exitGuidedBuild: () =>
    set((s) => ({
      guidedBuild: { ...s.guidedBuild, active: false },
    })),
  postProcessorId: 'GRBL_LINUXCNC',
  setPostProcessorId: (postProcessorId) => set({ postProcessorId }),

  activeCertificationStation: 'WOOD_CNC',
  setActiveCertificationStation: (bay) =>
    set({
      activeCertificationStation: bay,
      ...(bay !== 'HOUSE_RAISING' ? { activeCertBay: bay } : {}),
    }),
  openCertificationStationInXrLab: (bay) =>
    set({
      activeCertificationStation: bay,
      ...(bay !== 'HOUSE_RAISING' ? { activeCertBay: bay } : {}),
      activeTab: 'XR_CNC_LAB',
    }),

  houseRaisingCert: { ...initialHouseRaising },
  toggleHouseRaisingStep: (step) =>
    set((s) => {
      const h = s.houseRaisingCert;
      const nextVal = !h[step];
      if (step === 'plumbVerified' && nextVal && h.diagonalMeasuredDiffMm > 3.0) {
        return {
          auditLog: [
            ...s.auditLog,
            makeEvent(
              'M1_SETUP',
              'CRITICAL_SAFETY',
              `[HOUSE_RAISING] CRITICAL SAFETY VIOLATION: Attempted plumb sign-off with out-of-square diagonal diff (${h.diagonalMeasuredDiffMm.toFixed(1)} mm > 3.0 mm limit)!`
            ),
          ],
        };
      }
      if (nextVal) {
        playWorkshopCue('RELAY_CLUNK', s.audioMuted);
      }
      return {
        houseRaisingCert: { ...h, [step]: nextVal },
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M1_SETUP',
            nextVal ? 'PASS' : 'INFO',
            `[HOUSE_RAISING] ${step} ${nextVal ? 'verified' : 'unchecked'}.`
          ),
        ],
      };
    }),
  setHouseRaisingDiagonal: (diffMm) =>
    set((s) => {
      const clamped = +Math.max(0, Math.min(25, diffMm)).toFixed(1);
      return {
        houseRaisingCert: {
          ...s.houseRaisingCert,
          diagonalMeasuredDiffMm: clamped,
          plumbVerified: clamped <= 3.0 ? s.houseRaisingCert.plumbVerified : false,
        },
      };
    }),
  submitHouseRaisingQa: (verdict) =>
    set((s) => {
      const h = s.houseRaisingCert;
      const qa = evaluateQaVerdictAgainstSample(verdict, h.diagonalMeasuredDiffMm, 0, 3.0);
      if (qa.correct) {
        playWorkshopCue('PASS_CHIME', s.audioMuted);
      }
      return {
        houseRaisingCert: { ...h, qaSubmittedVerdict: verdict, qaCorrect: qa.correct },
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M3_LIVE_CUT',
            qa.correct ? 'PASS' : 'CRITICAL_SAFETY',
            `[HOUSE_RAISING] Diagonal plumb diff ${h.diagonalMeasuredDiffMm.toFixed(1)} mm vs <= 3.0 mm spec — verdict ${verdict} (${qa.correct ? 'CORRECT' : 'INCORRECT'}).`
          ),
        ],
      };
    }),
  resetHouseRaisingBay: () =>
    set((s) => ({
      houseRaisingCert: { ...initialHouseRaising },
      auditLog: [
        ...s.auditLog.filter(
          (e) => !(e.severity === 'CRITICAL_SAFETY' && e.message.includes('[HOUSE_RAISING]'))
        ),
        makeEvent('M1_SETUP', 'INFO', '[HOUSE_RAISING] Reset WikiHouse Skylark Raising Bay for fresh run.'),
      ],
    })),

  timedFaultDrills: { ...initialTimedFaultDrill },
  startTimedFaultDrill: (bayId, faultKind, limitMs = 4000) => {
    const now = Date.now();
    playWorkshopCue('H2_ALARM', get().audioMuted);
    set((s) => ({
      timedFaultDrills: {
        active: true,
        bayId,
        faultKind,
        startedAtMs: now,
        deadlineMs: now + limitMs,
        elapsedMs: 0,
        limitMs,
        reactionTimeMs: null,
        outcome: 'PENDING',
      },
      auditLog: [
        ...s.auditLog,
        makeEvent(
          'M3_LIVE_CUT',
          'WARNING',
          `[${bayId}] TIMED DRILL STARTED (${faultKind}): Hit physical E-Stop within ${(limitMs / 1000).toFixed(1)} s!`
        ),
      ],
    }));
  },
  tickTimedDrill: (dtSec) => {
    const s = get();
    const d = s.timedFaultDrills;
    if (!d.active || d.outcome !== 'PENDING') return;
    const nextElapsed = Math.round(d.elapsedMs + Math.max(0, dtSec) * 1000);
    if (nextElapsed >= d.limitMs) {
      playWorkshopCue('H2_ALARM', s.audioMuted);
      const bayTag = d.bayId ?? 'TIMED_DRILL';
      set({
        timedFaultDrills: {
          ...d,
          active: false,
          elapsedMs: nextElapsed,
          outcome: 'TIMED_OUT',
        },
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M3_LIVE_CUT',
            'CRITICAL_SAFETY',
            `[${bayTag}] CRITICAL SAFETY VIOLATION: Failed 4-second E-Stop timed fault drill (${nextElapsed} ms >= ${d.limitMs} ms)!`
          ),
        ],
      });
      return;
    }
    set({
      timedFaultDrills: {
        ...d,
        elapsedMs: nextElapsed,
      },
    });
  },
  resolveTimedDrillByEStop: () => {
    const s = get();
    const d = s.timedFaultDrills;
    if (!d.active || d.outcome !== 'PENDING') return;
    playWorkshopCue('ESTOP_TRIP', s.audioMuted);
    if (d.elapsedMs < d.limitMs) {
      playWorkshopCue('PASS_CHIME', s.audioMuted);
      set({
        timedFaultDrills: {
          ...d,
          active: false,
          reactionTimeMs: d.elapsedMs,
          outcome: 'PASSED',
        },
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M3_LIVE_CUT',
            'PASS',
            `[${d.bayId ?? 'TIMED_DRILL'}] Timed E-Stop fault drill PASSED in ${d.elapsedMs} ms (limit < ${d.limitMs} ms).`
          ),
        ],
      });
    } else {
      playWorkshopCue('H2_ALARM', s.audioMuted);
      const bayTag = d.bayId ?? 'TIMED_DRILL';
      set({
        timedFaultDrills: {
          ...d,
          active: false,
          outcome: 'TIMED_OUT',
        },
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M3_LIVE_CUT',
            'CRITICAL_SAFETY',
            `[${bayTag}] CRITICAL SAFETY VIOLATION: E-Stop pressed at ${d.elapsedMs} ms (>= ${d.limitMs} ms limit)!`
          ),
        ],
      });
    }
  },
  resetTimedDrill: () => set({ timedFaultDrills: { ...initialTimedFaultDrill } }),

  activeInspectionTool: 'NONE',
  inspectionReadings: {},
  setActiveInspectionTool: (activeInspectionTool) => set({ activeInspectionTool }),
  recordInspectionProbe: (bayId, reading) =>
    set((s) => {
      playWorkshopCue(reading.inSpec ? 'PASS_CHIME' : 'RELAY_CLUNK', s.audioMuted);
      return {
        inspectionReadings: {
          ...s.inspectionReadings,
          [bayId]: reading,
        },
      };
    }),
  clearInspectionReadings: () => set({ inspectionReadings: {} }),

  armKinematics: { ...initialArmKinematics },
  setArmKinematics: (patch) =>
    set((s) => ({
      armKinematics: {
        slewDeg: Math.max(-180, Math.min(180, patch.slewDeg ?? s.armKinematics.slewDeg)),
        shoulderDeg: Math.max(0, Math.min(85, patch.shoulderDeg ?? s.armKinematics.shoulderDeg)),
        elbowDeg: Math.max(-135, Math.min(20, patch.elbowDeg ?? s.armKinematics.elbowDeg)),
        wristDeg: Math.max(-90, Math.min(90, patch.wristDeg ?? s.armKinematics.wristDeg)),
        payloadKg: Math.max(0, Math.min(35, patch.payloadKg ?? s.armKinematics.payloadKg)),
      },
    })),
  assemblyManualStep: 0,
  setAssemblyManualStep: (step) => {
    const clamped = Math.max(0, Math.min(6, Math.round(step)));
    set({
      assemblyManualStep: clamped,
      robotExplodedFactor: +(clamped / 6).toFixed(3),
    });
  },

  gfpIdentitySession: null,
  setGfpIdentitySession: (gfpIdentitySession) => set({ gfpIdentitySession }),
  issuedTrackCredentials: [],
  issueTrackVerifiableCredential: (record) =>
    set((s) => ({
      issuedTrackCredentials: [
        ...s.issuedTrackCredentials.filter((r) => r.trackId !== record.trackId),
        record,
      ],
    })),
  proctorCheckoffs: [],
  recordStageBProctorCheckoff: (record) =>
    set((s) => ({
      proctorCheckoffs: [
        ...s.proctorCheckoffs.filter((r) => r.vcId !== record.vcId),
        record,
      ],
    })),
  issuedItemPassports: [],
  mintItemBuildPassport: (record) =>
    set((s) => ({
      issuedItemPassports: [
        ...s.issuedItemPassports.filter((r) => r.itemDid !== record.itemDid),
        record,
      ],
    })),
  lastCredentialGateResult: null,

  activeTab: 'COMMUNITY',
  setActiveTab: (tab) => set({ activeTab: tab }),
  activeDiagramId: 'CHASSIS_REBAR_TRUSS',
  setActiveDiagramId: (id) => set({ activeDiagramId: id }),
  activeCircuitScope: 'COMBINED',
  circuitScopePinnedByUser: false,
  setActiveCircuitScope: (scope) => set({ activeCircuitScope: scope, circuitScopePinnedByUser: true }),
  circuitViewMode: 'CIRCUIT',
  setCircuitViewMode: (mode) => set({ circuitViewMode: mode }),
  showCircuitOverlay: false,
  toggleCircuitOverlay: () => set((s) => ({ showCircuitOverlay: !s.showCircuitOverlay })),
  setShowCircuitOverlay: (open) => set({ showCircuitOverlay: open }),
  showVrCircuitBoard: true,
  toggleVrCircuitBoard: () => set((s) => ({ showVrCircuitBoard: !s.showVrCircuitBoard })),

  activeWikihouseDesignId: 'WH_TOWNHOUSE_M',
  community: initialCommunity,
  selectedBuildingId: initialCommunity.buildings[0]?.id ?? null,
  xrayStructuralMode: false,
  nestingOptions: DEFAULT_NESTING_OPTIONS,
  cutList: initialCutList,
  activeSheetIndex: 0,
  visibleDxfLayers: initialVisibleLayers,

  facilityConfig: DEFAULT_MAKERSPACE_CONFIG,
  fabrication: initialFabrication,
  activeCutListDiscipline: 'WOOD_CNC',
  cutListScope: initialCutListScope,
  activeLaserSheetIndex: 0,
  activeCertBay: 'WOOD_CNC',
  stockChecklist: { ...INITIAL_STOCK_CHECKLIST },
  hasExportedShopPacket: false,

  activeRobotDesignId: 'RBT_BIRCH_DOG',
  robotFleet: initialRobotFleet,
  robotBom: initialRobotBom,
  robotExplodedFactor: 0,

  selectWikihouseDesign: (id) => {
    const spec = WIKIHOUSE_DESIGNS.find((d) => d.id === id);
    if (!spec) return;
    const plan: CommunityPlan = {
      id: `wh-design-${spec.id.toLowerCase()}`,
      name: `${spec.name} (${spec.code})`,
      description: spec.summary,
      siteWidthM: spec.siteWidthM,
      siteDepthM: spec.siteDepthM,
      buildings: [
        {
          ...spec.building,
          plotPositionM: [...spec.building.plotPositionM] as [number, number],
        },
      ],
    };
    const s = get();
    const { cutList, fabrication, robotBom } = recomputeAll(
      plan,
      s.nestingOptions,
      s.facilityConfig,
      s.robotFleet,
      s.cutListScope
    );
    set({
      activeWikihouseDesignId: id,
      community: plan,
      selectedBuildingId: plan.buildings[0]?.id ?? null,
      cutList,
      fabrication,
      robotBom,
      activeSheetIndex: 0,
      activeLaserSheetIndex: 0,
      stockChecklist: { ...s.stockChecklist, woodSheetsLoaded: false },
    });
  },

  selectRobotDesign: (id) => {
    const spec = ROBOT_DESIGNS.find((d) => d.id === id);
    if (!spec) return;
    const s = get();
    const nextFleet: RobotFleetPlan = {
      ...s.robotFleet,
      activeUnit: {
        ...s.robotFleet.activeUnit,
        unitCode: spec.code,
        name: spec.name,
        baseId: spec.baseId,
        payloadId: spec.payloadId,
        chassisMaterial: spec.chassisMaterial,
      },
    };
    const { cutList, fabrication, robotBom } = recomputeAll(
      s.community,
      s.nestingOptions,
      s.facilityConfig,
      nextFleet,
      s.cutListScope
    );
    set({
      activeRobotDesignId: id,
      robotFleet: nextFleet,
      cutList,
      fabrication,
      robotBom,
      activeSheetIndex: Math.min(s.activeSheetIndex, Math.max(0, cutList.sheets.length - 1)),
      activeLaserSheetIndex: Math.min(
        s.activeLaserSheetIndex,
        Math.max(0, fabrication.laser.sheets.length - 1)
      ),
      stockChecklist: {
        ...s.stockChecklist,
        metalStockLoaded: false,
        robotHardwareStaged: false,
      },
      rebarH2ArmCert: {
        ...s.rebarH2ArmCert,
        powertrainMode: spec.defaultPowertrainMode,
      },
    });
  },

  toggleStockCheck: (field) =>
    set((s) => {
      const nextVal = !s.stockChecklist[field];
      return {
        stockChecklist: { ...s.stockChecklist, [field]: nextVal },
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M1_SETUP',
            nextVal ? 'PASS' : 'INFO',
            `[STOCK] ${field} ${nextVal ? 'loaded & staged' : 'unchecked'}.`
          ),
        ],
      };
    }),

  markShopPacketExported: () => set({ hasExportedShopPacket: true }),

  setRobotBase: (baseId) => {
    const s = get();
    const nextFleet: RobotFleetPlan = {
      ...s.robotFleet,
      activeUnit: { ...s.robotFleet.activeUnit, baseId },
    };
    const { cutList, fabrication, robotBom } = recomputeAll(
      s.community,
      s.nestingOptions,
      s.facilityConfig,
      nextFleet,
      s.cutListScope
    );
    set({
      robotFleet: nextFleet,
      cutList,
      fabrication,
      robotBom,
      activeSheetIndex: Math.min(s.activeSheetIndex, Math.max(0, cutList.sheets.length - 1)),
      activeLaserSheetIndex: Math.min(
        s.activeLaserSheetIndex,
        Math.max(0, fabrication.laser.sheets.length - 1)
      ),
      stockChecklist: {
        ...s.stockChecklist,
        metalStockLoaded: false,
        robotHardwareStaged: false,
      },
    });
  },

  setRobotPayload: (payloadId) => {
    const s = get();
    const nextFleet: RobotFleetPlan = {
      ...s.robotFleet,
      activeUnit: { ...s.robotFleet.activeUnit, payloadId },
    };
    const { cutList, fabrication, robotBom } = recomputeAll(
      s.community,
      s.nestingOptions,
      s.facilityConfig,
      nextFleet,
      s.cutListScope
    );
    set({
      robotFleet: nextFleet,
      cutList,
      fabrication,
      robotBom,
      activeSheetIndex: Math.min(s.activeSheetIndex, Math.max(0, cutList.sheets.length - 1)),
      activeLaserSheetIndex: Math.min(
        s.activeLaserSheetIndex,
        Math.max(0, fabrication.laser.sheets.length - 1)
      ),
    });
  },

  setRobotChassisMaterial: (chassisMaterial) => {
    const s = get();
    const nextFleet: RobotFleetPlan = {
      ...s.robotFleet,
      activeUnit: { ...s.robotFleet.activeUnit, chassisMaterial },
    };
    const { cutList, fabrication, robotBom } = recomputeAll(
      s.community,
      s.nestingOptions,
      s.facilityConfig,
      nextFleet,
      s.cutListScope
    );
    set({
      robotFleet: nextFleet,
      cutList,
      fabrication,
      robotBom,
      activeSheetIndex: Math.min(s.activeSheetIndex, Math.max(0, cutList.sheets.length - 1)),
      activeLaserSheetIndex: Math.min(
        s.activeLaserSheetIndex,
        Math.max(0, fabrication.laser.sheets.length - 1)
      ),
      stockChecklist: {
        ...s.stockChecklist,
        metalStockLoaded: false,
        robotHardwareStaged: false,
      },
    });
  },

  setRobotQuantity: (qty) => {
    const clamped = Math.max(1, Math.min(25, Math.round(qty)));
    const s = get();
    const nextFleet: RobotFleetPlan = {
      ...s.robotFleet,
      activeUnit: { ...s.robotFleet.activeUnit, quantity: clamped },
    };
    const { cutList, fabrication, robotBom } = recomputeAll(
      s.community,
      s.nestingOptions,
      s.facilityConfig,
      nextFleet,
      s.cutListScope
    );
    set({
      robotFleet: nextFleet,
      cutList,
      fabrication,
      robotBom,
      activeSheetIndex: Math.min(s.activeSheetIndex, Math.max(0, cutList.sheets.length - 1)),
      activeLaserSheetIndex: Math.min(
        s.activeLaserSheetIndex,
        Math.max(0, fabrication.laser.sheets.length - 1)
      ),
    });
  },

  toggleRobotOption: (opt) => {
    const s = get();
    const nextFleet: RobotFleetPlan = {
      ...s.robotFleet,
      activeUnit: {
        ...s.robotFleet.activeUnit,
        [opt]: !s.robotFleet.activeUnit[opt],
      },
    };
    const { cutList, fabrication, robotBom } = recomputeAll(
      s.community,
      s.nestingOptions,
      s.facilityConfig,
      nextFleet,
      s.cutListScope
    );
    set({
      robotFleet: nextFleet,
      cutList,
      fabrication,
      robotBom,
      activeSheetIndex: Math.min(s.activeSheetIndex, Math.max(0, cutList.sheets.length - 1)),
      activeLaserSheetIndex: Math.min(
        s.activeLaserSheetIndex,
        Math.max(0, fabrication.laser.sheets.length - 1)
      ),
    });
  },

  setRobotExplodedFactor: (factor) =>
    set({ robotExplodedFactor: Math.max(0, Math.min(1, factor)) }),

  setCutListScope: (scope) => {
    const s = get();
    const { cutList, fabrication, robotBom } = recomputeAll(
      s.community,
      s.nestingOptions,
      s.facilityConfig,
      s.robotFleet,
      scope
    );
    set({
      cutListScope: scope,
      cutList,
      fabrication,
      robotBom,
      activeSheetIndex: 0,
      activeLaserSheetIndex: 0,
    });
  },

  updateFacilityConfig: (patch) => {
    const s = get();
    const nextFac = { ...s.facilityConfig, ...patch };
    const fabrication = deriveMultiProcessFabrication(
      s.community,
      s.cutList,
      nextFac,
      s.robotFleet,
      s.cutListScope
    );
    set({ facilityConfig: nextFac, fabrication });
  },

  updateBayPlacement: (bayId, patch) => {
    const s = get();
    const curr = s.facilityConfig;
    const nextFac: MakerspaceFacilityConfig = {
      ...curr,
      bays: curr.bays.map((b) => (b.bayId === bayId ? { ...b, ...patch } : b)),
    };
    const fabrication = deriveMultiProcessFabrication(
      s.community,
      s.cutList,
      nextFac,
      s.robotFleet,
      s.cutListScope
    );
    set({ facilityConfig: nextFac, fabrication });
  },

  setActiveCutListDiscipline: (activeCutListDiscipline) => set({ activeCutListDiscipline }),
  setActiveLaserSheetIndex: (idx) => {
    const max = Math.max(0, get().fabrication.laser.sheets.length - 1);
    set({ activeLaserSheetIndex: Math.max(0, Math.min(idx, max)) });
  },
  setActiveCertBay: (activeCertBay) =>
    set({ activeCertBay, activeCertificationStation: activeCertBay }),
  openBayInXrLab: (bay) =>
    set({ activeCertBay: bay, activeCertificationStation: bay, activeTab: 'XR_CNC_LAB' }),

  selectPreset: (presetId) => {
    const found = COMMUNITY_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    const cloned: CommunityPlan = {
      ...found,
      buildings: found.buildings.map((b) => ({
        ...b,
        plotPositionM: [...b.plotPositionM] as [number, number],
      })),
    };
    const s = get();
    const { cutList, fabrication, robotBom } = recomputeAll(
      cloned,
      s.nestingOptions,
      s.facilityConfig,
      s.robotFleet,
      s.cutListScope
    );
    const matchedDesign = WIKIHOUSE_DESIGNS.find(
      (d) =>
        d.building.series === cloned.buildings[0]?.series &&
        d.building.spanCode === cloned.buildings[0]?.spanCode
    );
    set({
      ...(matchedDesign ? { activeWikihouseDesignId: matchedDesign.id } : {}),
      community: cloned,
      selectedBuildingId: cloned.buildings[0]?.id ?? null,
      cutList,
      fabrication,
      robotBom,
      activeSheetIndex: 0,
      activeLaserSheetIndex: 0,
      stockChecklist: { ...s.stockChecklist, woodSheetsLoaded: false },
    });
  },

  selectBuilding: (id) => set({ selectedBuildingId: id }),
  toggleXrayMode: () => set((s) => ({ xrayStructuralMode: !s.xrayStructuralMode })),

  addBuilding: () => {
    const { community, nestingOptions, facilityConfig } = get();
    const nextNum = community.buildings.length + 1;
    const colors = ['#f59e0b', '#0ea5e9', '#10b981', '#a855f7', '#f43f5e', '#14b8a6'];
    const newBldg: BuildingConfig = {
      id: `bldg-${Date.now()}`,
      code: `P${nextNum}`,
      name: `Skylark Plot ${nextNum}`,
      series: 'SKYLARK_250',
      spanCode: 'S',
      lengthBays: 8,
      storeys: 1,
      wallHeightMm: 2400,
      roofType: 'PITCHED_10',
      sheetMaterial: 'SPRUCE_PLY_18',
      windows600: 2,
      windows1200: 2,
      doors1200: 1,
      plotPositionM: [((nextNum % 3) - 1) * 9, Math.floor(nextNum / 3) * 8 - 4],
      rotationDeg: 0,
      accentColor: colors[(nextNum - 1) % colors.length],
    };
    const nextCommunity: CommunityPlan = {
      ...community,
      buildings: [...community.buildings, newBldg],
    };
    const { cutList, fabrication, robotBom } = recomputeAll(
      nextCommunity,
      nestingOptions,
      facilityConfig,
      get().robotFleet,
      get().cutListScope
    );
    set({
      community: nextCommunity,
      selectedBuildingId: newBldg.id,
      cutList,
      fabrication,
      robotBom,
      activeSheetIndex: Math.min(get().activeSheetIndex, Math.max(0, cutList.sheets.length - 1)),
      activeLaserSheetIndex: Math.min(
        get().activeLaserSheetIndex,
        Math.max(0, fabrication.laser.sheets.length - 1)
      ),
    });
  },

  updateBuilding: (id, patch) => {
    const { community, nestingOptions, facilityConfig, robotFleet, cutListScope } = get();
    const nextCommunity: CommunityPlan = {
      ...community,
      buildings: community.buildings.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    };
    const { cutList, fabrication, robotBom } = recomputeAll(
      nextCommunity,
      nestingOptions,
      facilityConfig,
      robotFleet,
      cutListScope
    );
    set({
      community: nextCommunity,
      cutList,
      fabrication,
      robotBom,
      activeSheetIndex: Math.min(get().activeSheetIndex, Math.max(0, cutList.sheets.length - 1)),
      activeLaserSheetIndex: Math.min(
        get().activeLaserSheetIndex,
        Math.max(0, fabrication.laser.sheets.length - 1)
      ),
    });
  },

  removeBuilding: (id) => {
    const { community, nestingOptions, facilityConfig, selectedBuildingId, robotFleet, cutListScope } = get();
    if (community.buildings.length <= 1) return;
    const remaining = community.buildings.filter((b) => b.id !== id);
    const nextCommunity: CommunityPlan = { ...community, buildings: remaining };
    const { cutList, fabrication, robotBom } = recomputeAll(
      nextCommunity,
      nestingOptions,
      facilityConfig,
      robotFleet,
      cutListScope
    );
    set({
      community: nextCommunity,
      selectedBuildingId: selectedBuildingId === id ? remaining[0]?.id ?? null : selectedBuildingId,
      cutList,
      fabrication,
      robotBom,
      activeSheetIndex: Math.min(get().activeSheetIndex, Math.max(0, cutList.sheets.length - 1)),
      activeLaserSheetIndex: Math.min(
        get().activeLaserSheetIndex,
        Math.max(0, fabrication.laser.sheets.length - 1)
      ),
    });
  },

  updateNestingOptions: (patch) => {
    const s = get();
    const nextOpts = { ...s.nestingOptions, ...patch };
    const { cutList, fabrication, robotBom } = recomputeAll(
      s.community,
      nextOpts,
      s.facilityConfig,
      s.robotFleet,
      s.cutListScope
    );
    set({
      nestingOptions: nextOpts,
      cutList,
      fabrication,
      robotBom,
      activeSheetIndex: Math.min(s.activeSheetIndex, Math.max(0, cutList.sheets.length - 1)),
      activeLaserSheetIndex: Math.min(
        s.activeLaserSheetIndex,
        Math.max(0, fabrication.laser.sheets.length - 1)
      ),
    });
  },

  setActiveSheetIndex: (idx) => {
    const maxIdx = Math.max(0, get().cutList.sheets.length - 1);
    set({
      activeSheetIndex: Math.max(0, Math.min(idx, maxIdx)),
      cutProgress: 0,
      spindleRunning: false,
      cutPaused: false,
      cutCompleted: false,
    });
  },

  toggleDxfLayer: (layer) =>
    set((s) => ({
      visibleDxfLayers: {
        ...s.visibleDxfLayers,
        [layer]: !s.visibleDxfLayers[layer],
      },
    })),

  sendSheetToCncLab: (sheetIdx) => {
    get().setActiveSheetIndex(sheetIdx);
    set({ activeTab: 'XR_CNC_LAB', activeCertBay: 'WOOD_CNC', showSheetDxfOverlayIn3d: true });
  },

  // XR & CNC Wood Bay
  xrAnchor: 'OPERATOR',
  setXrAnchor: (anchor) => set({ xrAnchor: anchor }),
  showSheetDxfOverlayIn3d: true,
  toggleSheetDxfOverlayIn3d: () =>
    set((s) => ({ showSheetDxfOverlayIn3d: !s.showSheetDxfOverlayIn3d })),
  showInstructorNpc: true,
  toggleInstructorNpc: () =>
    set((s) => ({ showInstructorNpc: !s.showInstructorNpc })),

  certMode: 'TRAINING',
  activeModule: 'M1_SETUP',
  operatorName: 'Alex Rivera',
  organization: 'Community Timber & Metal Makerspace',
  setOperatorMeta: (operatorName, organization) => set({ operatorName, organization }),
  setActiveModule: (activeModule) => set({ activeModule }),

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

  togglePpe: (item) =>
    set((s) => {
      if (item === 'glasses') {
        const next = !s.ppeGlasses;
        return {
          ppeGlasses: next,
          auditLog: [...s.auditLog, makeEvent('M1_SETUP', next ? 'PASS' : 'INFO', next ? 'Equipped ANSI Z87 safety glasses.' : 'Removed safety glasses.')],
        };
      }
      if (item === 'earmuffs') {
        const next = !s.ppeEarmuffs;
        return {
          ppeEarmuffs: next,
          auditLog: [...s.auditLog, makeEvent('M1_SETUP', next ? 'PASS' : 'INFO', next ? 'Equipped 30 dB hearing protection.' : 'Removed earmuffs.')],
        };
      }
      if (item === 'dustMask') {
        const next = !s.ppeDustMask;
        return {
          ppeDustMask: next,
          auditLog: [...s.auditLog, makeEvent('M1_SETUP', next ? 'PASS' : 'INFO', next ? 'Equipped FFP2/N95 wood-dust respirator.' : 'Removed dust mask.')],
        };
      }
      const next = !s.ppeLooseGlovesTrap;
      return {
        ppeLooseGlovesTrap: next,
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M1_SETUP',
            next ? 'WARNING' : 'PASS',
            next
              ? 'HAZARD: Loose fabric gloves equipped near rotating 16,000 RPM spindle — entanglement risk!'
              : 'Removed loose fabric gloves (entanglement hazard cleared).'
          ),
        ],
      };
    }),

  verifySpoilboard: () =>
    set((s) => ({
      spoilboardFlycutVerified: true,
      auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'PASS', 'Inspected 18 mm MDF spoilboard: flycut flat, pores open for vacuum suction.')],
    })),

  toggleVacuumPump: () =>
    set((s) => {
      playWorkshopCue('VACUUM_SEAL', s.audioMuted);
      return {
        vacuumPumpOn: !s.vacuumPumpOn,
        auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'INFO', !s.vacuumPumpOn ? 'Started industrial vacuum bed pump.' : 'Stopped vacuum pump.')],
      };
    }),

  toggleVacuumZone: (zoneIdx) =>
    set((s) => {
      const nextZones = [...s.vacuumZones] as [boolean, boolean, boolean, boolean];
      nextZones[zoneIdx] = !nextZones[zoneIdx];
      playWorkshopCue('VACUUM_SEAL', s.audioMuted);
      return {
        vacuumZones: nextZones,
        auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'INFO', `Vacuum Zone ${zoneIdx + 1} valve ${nextZones[zoneIdx] ? 'OPENED' : 'CLOSED'}.`)],
      };
    }),

  installRouterBit: (bit) =>
    set((s) => {
      const spec = ROUTER_BITS.find((b) => b.id === bit);
      const ok = spec?.validForSkylarkCutThrough ?? false;
      return {
        installedBit: bit,
        colletTorqued: false,
        auditLog: [
          ...s.auditLog,
          makeEvent('M1_SETUP', ok ? 'PASS' : 'WARNING', spec ? `Loaded ${spec.name} into ER32 collet.` : 'Removed router bit.'),
        ],
      };
    }),

  torqueCollet: () =>
    set((s) => {
      if (s.installedBit === 'NONE') return s;
      playWorkshopCue('RELAY_CLUNK', s.audioMuted);
      return {
        colletTorqued: true,
        auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'PASS', 'ER32 collet nut seated and torqued.')],
      };
    }),

  homeMachine: () =>
    set((s) => {
      if (s.eStopLatched) {
        return {
          auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'WARNING', 'Release E-STOP before running G28 Home.')],
        };
      }
      playWorkshopCue('RELAY_CLUNK', s.audioMuted);
      return {
        machineHomed: true,
        gantryPosMm: [0, 0, 120],
        auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'PASS', 'Executed G28 machine homing cycle.')],
      };
    }),

  probeXyzZero: () =>
    set((s) => {
      if (!s.machineHomed) {
        return {
          auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'WARNING', 'Run G28 Home before probing XYZ zero.')],
        };
      }
      return {
        xyzZeroed: true,
        gantryPosMm: [10, 10, 42],
        auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'PASS', 'Z-touch probe zeroed X0/Y0/Z0 datum.')],
      };
    }),

  toggleEStop: () =>
    set((s) => {
      const nextLatched = !s.eStopLatched;
      if (nextLatched) {
        playWorkshopCue('ESTOP_TRIP', s.audioMuted);
      } else {
        playWorkshopCue('RELAY_CLUNK', s.audioMuted);
      }
      const handledVacFault =
        nextLatched && s.vacuumLeakFaultActive && s.spindleRunning
          ? true
          : s.vacuumFaultHandledSafely;
      return {
        eStopLatched: nextLatched,
        eStopTested: s.eStopTested || nextLatched,
        spindleRunning: nextLatched ? false : s.spindleRunning,
        cutPaused: nextLatched && s.cutProgress > 0 && s.cutProgress < 1 ? true : s.cutPaused,
        vacuumFaultHandledSafely: handledVacFault,
        auditLog: [
          ...s.auditLog,
          makeEvent(
            s.vacuumLeakFaultActive ? 'M3_LIVE_CUT' : 'M1_SETUP',
            handledVacFault && nextLatched ? 'PASS' : 'INFO',
            nextLatched ? 'E-STOP latched: CNC spindle & servo drives cut.' : 'E-STOP released and safety relay reset.'
          ),
        ],
      };
    }),

  auditedLayers: [],
  fixedCamDefects: [],
  auditDxfLayer: (layer) =>
    set((s) => {
      if (s.auditedLayers.includes(layer)) return s;
      return {
        auditedLayers: [...s.auditedLayers, layer],
        auditLog: [...s.auditLog, makeEvent('M2_CAM_AUDIT', 'PASS', `Verified WikiHouse DXF layer: ${layer}.`)],
      };
    }),
  fixCamDefect: (defectId) =>
    set((s) => {
      if (s.fixedCamDefects.includes(defectId)) return s;
      return {
        fixedCamDefects: [...s.fixedCamDefects, defectId],
        auditLog: [...s.auditLog, makeEvent('M2_CAM_AUDIT', 'PASS', `Resolved seeded CAM defect (${defectId}).`)],
      };
    }),

  spindleRunning: false,
  cutPaused: false,
  cutProgress: 0,
  cutSpeedMultiplier: 5,
  feedOverridePct: 100,
  gantryPosMm: [0, 0, 120],
  vacuumLeakFaultActive: false,
  chatterFaultActive: false,
  vacuumFaultTriggeredOnce: false,
  chatterFaultTriggeredOnce: false,
  vacuumFaultHandledSafely: false,
  chatterFaultHandledSafely: false,
  cutCompleted: false,
  caliperSampleMm: 18.64,
  caliperQaSubmittedCorrectly: false,
  caliperSubmittedVerdict: null,

  startOrResumeCut: () =>
    set((s) => {
      if (s.eStopLatched) {
        return { auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'WARNING', 'Release E-STOP before Cycle Start.')] };
      }
      if (!s.ppeGlasses || !s.ppeEarmuffs || !s.ppeDustMask || s.ppeLooseGlovesTrap) {
        return {
          auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'CRITICAL_SAFETY', 'CRITICAL SAFETY VIOLATION: Attempted CNC spindle start with unsafe/missing PPE!')],
        };
      }
      const bitSpec = ROUTER_BITS.find((b) => b.id === s.installedBit);
      if (!bitSpec?.validForSkylarkCutThrough || !s.colletTorqued) {
        return {
          auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'CRITICAL_SAFETY', 'CRITICAL SAFETY VIOLATION: Attempted cut without approved torqued compression bit!')],
        };
      }
      const vac = computeVacuumTelemetry({
        pumpOn: s.vacuumPumpOn,
        zonesEnabled: s.vacuumZones,
        spoilboardFlycutVerified: s.spoilboardFlycutVerified,
        leakFaultActive: s.vacuumLeakFaultActive,
      });
      if (!vac.safeHoldDown) {
        return {
          auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'CRITICAL_SAFETY', `CRITICAL SAFETY VIOLATION: Unsafe vacuum pressure (${vac.pressureBar} bar)!`)],
        };
      }
      if (!s.machineHomed || !s.xyzZeroed) {
        return { auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'WARNING', 'Complete G28 Home & XYZ Zero before Cycle Start.')] };
      }
      return {
        spindleRunning: true,
        cutPaused: false,
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'INFO', `CNC Cycle running on ${s.cutList.sheets[s.activeSheetIndex]?.sheetCode ?? 'SH-001'}.`)],
      };
    }),

  pauseCut: () =>
    set((s) => {
      const handledVac = s.vacuumLeakFaultActive && s.spindleRunning ? true : s.vacuumFaultHandledSafely;
      return {
        spindleRunning: false,
        cutPaused: true,
        vacuumFaultHandledSafely: handledVac,
        auditLog: [
          ...s.auditLog,
          makeEvent('M3_LIVE_CUT', handledVac && s.vacuumLeakFaultActive ? 'PASS' : 'INFO', s.vacuumLeakFaultActive ? 'Feed Hold engaged during vacuum drop.' : 'Feed Hold paused CNC motion.'),
        ],
      };
    }),

  resetCutSimulation: () =>
    set({
      spindleRunning: false,
      cutPaused: false,
      cutProgress: 0,
      feedOverridePct: 100,
      gantryPosMm: [10, 10, 42],
      vacuumLeakFaultActive: false,
      chatterFaultActive: false,
      vacuumFaultTriggeredOnce: false,
      chatterFaultTriggeredOnce: false,
      cutCompleted: false,
    }),

  setCutSpeedMultiplier: (cutSpeedMultiplier) => set({ cutSpeedMultiplier }),

  setFeedOverridePct: (pct) =>
    set((s) => {
      const clamped = Math.max(50, Math.min(150, Math.round(pct)));
      const effectiveFeed = (s.nestingOptions.feedRateMmMin * clamped) / 100;
      const chip = computeChipLoadTelemetry(
        effectiveFeed,
        s.nestingOptions.spindleRpm,
        2,
        s.chatterFaultActive ? 0.22 : 0
      );
      if (s.chatterFaultActive && chip.status === 'OPTIMAL') {
        return {
          feedOverridePct: clamped,
          chatterFaultActive: false,
          chatterFaultHandledSafely: true,
          auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'PASS', `Feed override dialed to ${clamped}% — chatter cleared!`)],
        };
      }
      return { feedOverridePct: clamped };
    }),

  sealVacuumLeak: () =>
    set((s) => {
      if (!s.vacuumLeakFaultActive) return s;
      playWorkshopCue('VACUUM_SEAL', s.audioMuted);
      return {
        vacuumLeakFaultActive: false,
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'PASS', 'Vacuum leak sealed — suction restored <= -0.80 bar.')],
      };
    }),

  tickCutSimulation: (dtSec) => {
    const s = get();
    if (!s.spindleRunning || s.cutPaused || s.cutCompleted) return;
    const sheet = s.cutList.sheets[s.activeSheetIndex];
    if (!sheet || sheet.parts.length === 0) return;

    const nextProgress = Math.min(1, s.cutProgress + (dtSec * s.cutSpeedMultiplier) / 36);
    const partIdx = Math.min(sheet.parts.length - 1, Math.floor(nextProgress * sheet.parts.length));
    const localT = (nextProgress * sheet.parts.length) % 1;
    const placed = sheet.parts[partIdx];

    let gx = placed.xMm;
    let gy = placed.yMm;
    if (localT < 0.25) gx = placed.xMm + (localT / 0.25) * placed.placedWidthMm;
    else if (localT < 0.5) {
      gx = placed.xMm + placed.placedWidthMm;
      gy = placed.yMm + ((localT - 0.25) / 0.25) * placed.placedHeightMm;
    } else if (localT < 0.75) {
      gx = placed.xMm + (1 - (localT - 0.5) / 0.25) * placed.placedWidthMm;
      gy = placed.yMm + placed.placedHeightMm;
    } else {
      gy = placed.yMm + (1 - (localT - 0.75) / 0.25) * placed.placedHeightMm;
    }

    if (nextProgress >= 0.32 && !s.vacuumFaultTriggeredOnce) {
      set({
        cutProgress: nextProgress,
        gantryPosMm: [gx, gy, 0],
        vacuumLeakFaultActive: true,
        vacuumFaultTriggeredOnce: true,
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'WARNING', 'ALARM: Vacuum pressure dropped to -0.38 bar! Hit E-STOP or Feed Hold immediately!')],
      });
      return;
    }
    if (s.vacuumLeakFaultActive && nextProgress >= 0.44) {
      set({
        spindleRunning: false,
        cutPaused: true,
        gantryPosMm: [gx, gy, 80],
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'CRITICAL_SAFETY', 'CRITICAL SAFETY VIOLATION: Workpiece shifted during vacuum loss!')],
      });
      return;
    }
    if (nextProgress >= 0.66 && !s.chatterFaultTriggeredOnce) {
      set({
        cutProgress: nextProgress,
        gantryPosMm: [gx, gy, 0],
        chatterFaultActive: true,
        chatterFaultTriggeredOnce: true,
        feedOverridePct: 135,
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'WARNING', 'ALARM: Spindle chatter spike! Dial Feed Override down to 60–80%.')],
      });
      return;
    }
    if (nextProgress >= 1) {
      set({
        cutProgress: 1,
        spindleRunning: false,
        cutCompleted: true,
        gantryPosMm: [0, 0, 120],
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'PASS', `Completed CNC machining of ${sheet.sheetCode}.`)],
      });
      return;
    }
    set({ cutProgress: nextProgress, gantryPosMm: [gx, gy, 0] });
  },

  submitCaliperVerdict: (verdict) =>
    set((s) => {
      const evalRes = evaluateCaliperMeasurement(s.caliperSampleMm);
      const expected: 'PASS' | 'FAIL' = evalRes.inTolerance ? 'PASS' : 'FAIL';
      const correct = verdict === expected;
      if (correct) playWorkshopCue('PASS_CHIME', s.audioMuted);
      return {
        caliperSubmittedVerdict: verdict,
        caliperQaSubmittedCorrectly: correct,
        auditLog: [
          ...s.auditLog,
          makeEvent('M3_LIVE_CUT', correct ? 'PASS' : 'CRITICAL_SAFETY', correct ? `Caliper QA verified (${evalRes.measuredMm} mm -> ${verdict}).` : `CRITICAL SAFETY VIOLATION: Caliper QA mismatch (measured ${evalRes.measuredMm} mm, expected ${expected}).`),
        ],
      };
    }),

  // ============================================================================
  // NEW MULTI-DISCIPLINE MAKERSPACE CERTIFICATION BAYS
  // ============================================================================
  zoningCert: initialZoning,
  weldingCert: initialWelding,
  laserCert: initialLaser,
  machiningCert: initialMachining,

  toggleZoningCheck: (field) =>
    set((s) => {
      const nextVal = !s.zoningCert[field];
      return {
        zoningCert: { ...s.zoningCert, [field]: nextVal },
        auditLog: [
          ...s.auditLog,
          makeEvent('M1_SETUP', nextVal ? 'PASS' : 'INFO', `[ZONING] ${field} ${nextVal ? 'verified compliant' : 'unchecked'}.`),
        ],
      };
    }),

  // --- WELDING BAY ---
  toggleWeldingFlag: (field) =>
    set((s) => {
      const nextVal = !s.weldingCert[field];
      return {
        weldingCert: { ...s.weldingCert, [field]: nextVal },
        auditLog: [
          ...s.auditLog,
          makeEvent('M1_SETUP', nextVal ? 'PASS' : 'INFO', `[WELD] ${field} ${nextVal ? 'enabled/verified' : 'disabled'}.`),
        ],
      };
    }),

  setWeldingParams: (patch) =>
    set((s) => {
      const next = { ...s.weldingCert, ...patch };
      const phys = evaluateWeldPhysics({
        voltageV: next.voltageV,
        wireFeedMMin: next.wireFeedMMin,
        gasFlowLMin: next.gasFlowLMin,
        gasLeakActive: next.gasLeakFaultActive,
      });
      if (next.burnThroughFaultActive && phys.status === 'OPTIMAL') {
        return {
          weldingCert: {
            ...next,
            burnThroughFaultActive: false,
            burnFaultHandled: true,
          },
          auditLog: [
            ...s.auditLog,
            makeEvent('M3_LIVE_CUT', 'PASS', `[WELD] Dialed voltage to ${next.voltageV}V — burn-through hazard stabilized!`),
          ],
        };
      }
      return { weldingCert: next };
    }),

  startOrResumeWeld: () =>
    set((s) => {
      const w = s.weldingCert;
      if (!w.ppeHelmet || !w.ppeLeatherJacket || !w.ppeWeldingGloves) {
        return {
          auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'CRITICAL_SAFETY', '[WELD] CRITICAL SAFETY VIOLATION: Struck MIG arc without full FR welding PPE (helmet, leather jacket & gloves)!')],
        };
      }
      if (!w.curtainClosed || !w.woodDustClearChecked) {
        return {
          auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'CRITICAL_SAFETY', '[WELD] CRITICAL SAFETY VIOLATION: Struck arc without closing weld curtain & verifying wood-dust hot-work isolation!')],
        };
      }
      if (!w.groundClampAttached || !w.gasCylinderOpen) {
        return {
          auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'WARNING', '[WELD] Attach work ground clamp and open Argon/CO₂ cylinder valve before striking arc.')],
        };
      }
      if (w.gasLeakFaultActive) {
        return {
          auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'WARNING', '[WELD] Restore shielding gas flow before resuming weld bead!')],
        };
      }
      return {
        weldingCert: { ...w, arcRunning: true },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'INFO', '[WELD] MIG 350A arc struck on WikiHouse 4 mm hold-down bracket weldment.')],
      };
    }),

  haltWeld: () =>
    set((s) => {
      const w = s.weldingCert;
      const handledGas = w.gasLeakFaultActive && w.arcRunning ? true : w.gasFaultHandled;
      return {
        weldingCert: { ...w, arcRunning: false, gasFaultHandled: handledGas },
        auditLog: [
          ...s.auditLog,
          makeEvent('M3_LIVE_CUT', handledGas && w.gasLeakFaultActive ? 'PASS' : 'INFO', w.gasLeakFaultActive ? '[WELD] Halted arc cleanly during shielding gas drop — restore flow to 15–18 L/min.' : '[WELD] Released MIG trigger.'),
        ],
      };
    }),

  restoreWeldingGas: () =>
    set((s) => ({
      weldingCert: { ...s.weldingCert, gasLeakFaultActive: false, gasFlowLMin: 16 },
      auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'PASS', '[WELD] Tightened Argon/CO₂ regulator — shielding flow restored to 16 L/min.')],
    })),

  tickWeldingSim: (dtSec) => {
    const s = get();
    const w = s.weldingCert;
    if (!w.arcRunning || w.weldCompleted) return;
    const nextP = Math.min(1, w.progress + dtSec * 0.14);

    if (nextP >= 0.34 && !w.gasFaultTriggered) {
      set({
        weldingCert: { ...w, progress: nextP, gasLeakFaultActive: true, gasFaultTriggered: true },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'WARNING', '[WELD] ALARM: Shielding gas dropped to 3 L/min (porosity risk)! Release trigger & restore gas!')],
      });
      return;
    }
    if (w.gasLeakFaultActive && nextP >= 0.48) {
      set({
        weldingCert: { ...w, arcRunning: false },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'CRITICAL_SAFETY', '[WELD] CRITICAL SAFETY VIOLATION: Continued structural weld without shielding gas!')],
      });
      return;
    }
    if (nextP >= 0.68 && !w.burnFaultTriggered) {
      set({
        weldingCert: { ...w, progress: nextP, burnThroughFaultActive: true, burnFaultTriggered: true, voltageV: 25.5 },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'WARNING', '[WELD] ALARM: Arc voltage spiked to 25.5V (burn-through risk on 4 mm bracket)! Dial voltage down to 19–21.5V!')],
      });
      return;
    }
    if (nextP >= 1) {
      set({
        weldingCert: { ...w, progress: 1, arcRunning: false, weldCompleted: true },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'PASS', '[WELD] Completed structural fillet weld — proceed to Fillet Weld Gauge QA.')],
      });
      return;
    }
    set({ weldingCert: { ...w, progress: nextP } });
  },

  submitWeldQa: (verdict) =>
    set((s) => {
      const w = s.weldingCert;
      const qa = evaluateQaVerdictAgainstSample(verdict, w.filletGaugeMm, 5.5, 6.5);
      if (qa.correct) playWorkshopCue('PASS_CHIME', s.audioMuted);
      return {
        weldingCert: { ...w, qaSubmittedVerdict: verdict, qaCorrect: qa.correct },
        auditLog: [
          ...s.auditLog,
          makeEvent('M3_LIVE_CUT', qa.correct ? 'PASS' : 'CRITICAL_SAFETY', `[WELD] Fillet gauge ${w.filletGaugeMm} mm vs 6.0 ±0.5 mm — verdict ${verdict} (${qa.correct ? 'CORRECT' : 'INCORRECT'}).`),
        ],
      };
    }),

  resetWeldingBay: () =>
    set((s) => ({
      weldingCert: { ...initialWelding },
      auditLog: [
        ...s.auditLog.filter((e) => !(e.severity === 'CRITICAL_SAFETY' && e.message.includes('[WELD]'))),
        makeEvent('M1_SETUP', 'INFO', '[WELD] Reset MIG/TIG Welding bay for fresh certification run.'),
      ],
    })),

  // --- LASER CUTTER BAY ---
  toggleLaserFlag: (field) =>
    set((s) => {
      const nextVal = !s.laserCert[field];
      return {
        laserCert: { ...s.laserCert, [field]: nextVal },
        auditLog: [...s.auditLog, makeEvent('M1_SETUP', nextVal ? 'PASS' : 'INFO', `[LASER] ${field} ${nextVal ? 'verified ON' : 'OFF'}.`)],
      };
    }),

  selectLaserMaterial: (mat) =>
    set((s) => {
      const rejectedPvc = mat !== 'PVC_VINYL_TRAP' ? true : s.laserCert.rejectedPvcHazard;
      return {
        laserCert: { ...s.laserCert, materialSelected: mat, rejectedPvcHazard: rejectedPvc },
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M1_SETUP',
            mat === 'PVC_VINYL_TRAP' ? 'WARNING' : 'PASS',
            mat === 'PVC_VINYL_TRAP'
              ? '[LASER] WARNING: PVC / Vinyl loaded — NEVER laser-cut PVC (lethal HCl / chlorine gas & lens corrosion)!'
              : `[LASER] Rejected PVC hazard and loaded safe sheet stock: ${mat}.`
          ),
        ],
      };
    }),

  toggleLaserEStop: () =>
    set((s) => {
      const l = s.laserCert;
      const nextLatched = !l.eStopLatched;
      playWorkshopCue(nextLatched ? 'ESTOP_TRIP' : 'RELAY_CLUNK', s.audioMuted);
      const handledFlare = nextLatched && l.flareFaultActive && l.laserRunning ? true : l.flareFaultHandled;
      return {
        laserCert: {
          ...l,
          eStopLatched: nextLatched,
          laserRunning: nextLatched ? false : l.laserRunning,
          flareFaultHandled: handledFlare,
        },
        auditLog: [
          ...s.auditLog,
          makeEvent('M3_LIVE_CUT', handledFlare && nextLatched ? 'PASS' : 'INFO', nextLatched ? '[LASER] Laser E-STOP latched — beam shutter closed immediately.' : '[LASER] Laser E-STOP reset.'),
        ],
      };
    }),

  startOrResumeLaser: () =>
    set((s) => {
      const l = s.laserCert;
      if (l.eStopLatched) {
        return { auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'WARNING', '[LASER] Release Laser E-STOP before firing.')] };
      }
      if (l.materialSelected === 'PVC_VINYL_TRAP') {
        return {
          auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'CRITICAL_SAFETY', '[LASER] CRITICAL SAFETY VIOLATION: Attempted to laser-cut PVC/Vinyl (lethal Hydrogen Chloride gas hazard)!')],
        };
      }
      if (!l.ppeLaserGoggles || !l.lidClosed || !l.fumeExtractorOn) {
        return {
          auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'CRITICAL_SAFETY', '[LASER] CRITICAL SAFETY VIOLATION: Attempted Class 4 laser firing without OD6+ eyewear, closed interlock lid, and active fume exhaust!')],
        };
      }
      if (!l.assistGasOn || !l.focusCalibrated) {
        return {
          auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'WARNING', '[LASER] Enable O₂/N₂/Air assist and calibrate Z focal height before cutting.')],
        };
      }
      if (l.flareFaultActive) {
        return { auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'WARNING', '[LASER] Clear flare-up fault and verify CO₂ extinguisher readiness before resuming.')] };
      }
      return {
        laserCert: { ...l, laserRunning: true },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'INFO', `[LASER] Cutting ${l.materialSelected} WikiHouse brackets/gauges.`)],
      };
    }),

  clearLaserFlareFault: () =>
    set((s) => ({
      laserCert: { ...s.laserCert, flareFaultActive: false },
      auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'PASS', '[LASER] Flare-up extinguished, assist gas pressure boosted, optics checked.')],
    })),

  tickLaserSim: (dtSec) => {
    const s = get();
    const l = s.laserCert;
    if (!l.laserRunning || l.cutCompleted) return;
    const nextP = Math.min(1, l.progress + dtSec * 0.16);

    if (nextP >= 0.45 && !l.flareFaultTriggered) {
      set({
        laserCert: { ...l, progress: nextP, flareFaultActive: true, flareFaultTriggered: true },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'WARNING', '[LASER] ALARM: Sustained material flare-up detected! Hit Laser E-STOP immediately!')],
      });
      return;
    }
    if (l.flareFaultActive && nextP >= 0.62) {
      set({
        laserCert: { ...l, laserRunning: false },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'CRITICAL_SAFETY', '[LASER] CRITICAL SAFETY VIOLATION: Ignored laser bed flare-up — fire hazard!')],
      });
      return;
    }
    if (nextP >= 1) {
      set({
        laserCert: { ...l, progress: 1, laserRunning: false, cutCompleted: true },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'PASS', '[LASER] Completed laser sheet cut — verify 0.18 ±0.05 mm kerf QA.')],
      });
      return;
    }
    set({ laserCert: { ...l, progress: nextP } });
  },

  submitLaserQa: (verdict) =>
    set((s) => {
      const l = s.laserCert;
      const qa = evaluateQaVerdictAgainstSample(verdict, l.kerfMeasuredMm, 0.13, 0.23);
      if (qa.correct) playWorkshopCue('PASS_CHIME', s.audioMuted);
      return {
        laserCert: { ...l, qaSubmittedVerdict: verdict, qaCorrect: qa.correct },
        auditLog: [
          ...s.auditLog,
          makeEvent('M3_LIVE_CUT', qa.correct ? 'PASS' : 'CRITICAL_SAFETY', `[LASER] Kerf ${l.kerfMeasuredMm} mm vs 0.18 ±0.05 mm — verdict ${verdict} (${qa.correct ? 'CORRECT' : 'INCORRECT'}).`),
        ],
      };
    }),

  resetLaserBay: () =>
    set((s) => ({
      laserCert: { ...initialLaser },
      auditLog: [
        ...s.auditLog.filter((e) => !(e.severity === 'CRITICAL_SAFETY' && e.message.includes('[LASER]'))),
        makeEvent('M1_SETUP', 'INFO', '[LASER] Reset Fiber & CO₂ Laser bay for fresh certification run.'),
      ],
    })),

  // --- METAL MACHINING BAY (MILL & LATHE) ---
  toggleMachiningFlag: (field) =>
    set((s) => {
      const nextVal = !s.machiningCert[field];
      const next = { ...s.machiningCert, [field]: nextVal };
      if (field === 'coolantOn' && nextVal && next.overloadFaultActive) {
        const phys = evaluateMachiningPhysics({
          spindleRpm: next.spindleRpm,
          diameterMm: 40,
          coolantOn: next.coolantOn,
          overloadFaultActive: next.overloadFaultActive,
        });
        if (phys.status === 'OPTIMAL') {
          return {
            machiningCert: { ...next, overloadFaultActive: false, overloadFaultHandled: true },
            auditLog: [
              ...s.auditLog,
              makeEvent(
                'M3_LIVE_CUT',
                'PASS',
                `[MACH] Restored flood coolant at ${next.spindleRpm} RPM (${phys.surfaceSpeedMMin} m/min) — overload cleared!`
              ),
            ],
          };
        }
      }
      return {
        machiningCert: next,
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M1_SETUP',
            field === 'ppeLooseGlovesTrap' && nextVal ? 'WARNING' : nextVal ? 'PASS' : 'INFO',
            field === 'ppeLooseGlovesTrap' && nextVal
              ? '[MACH] HAZARD: Loose gloves near rotating lathe chuck — lethal entanglement risk!'
              : `[MACH] ${field} ${nextVal ? 'verified' : 'unchecked'}.`
          ),
        ],
      };
    }),

  setMachiningRpm: (rpm) =>
    set((s) => {
      const clamped = Math.max(300, Math.min(2000, Math.round(rpm)));
      const next = { ...s.machiningCert, spindleRpm: clamped };
      const phys = evaluateMachiningPhysics({
        spindleRpm: clamped,
        diameterMm: 40,
        coolantOn: next.coolantOn,
        overloadFaultActive: next.overloadFaultActive,
      });
      if (next.overloadFaultActive && next.coolantOn && phys.status === 'OPTIMAL') {
        return {
          machiningCert: { ...next, overloadFaultActive: false, overloadFaultHandled: true },
          auditLog: [
            ...s.auditLog,
            makeEvent('M3_LIVE_CUT', 'PASS', `[MACH] Stabilized spindle at ${clamped} RPM (${phys.surfaceSpeedMMin} m/min) with flood coolant — overload cleared!`),
          ],
        };
      }
      return { machiningCert: next };
    }),

  startOrResumeMachining: () =>
    set((s) => {
      const m = s.machiningCert;
      if (!m.chuckKeyRemoved) {
        return {
          auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'CRITICAL_SAFETY', '[MACH] CRITICAL SAFETY VIOLATION: Attempted lathe spindle start with CHUCK KEY still seated (projectile hazard)!')],
        };
      }
      if (!m.ppeSafetyGlasses || m.ppeLooseGlovesTrap || !m.guardDoorClosed) {
        return {
          auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'CRITICAL_SAFETY', '[MACH] CRITICAL SAFETY VIOLATION: Unsafe machining PPE / loose gloves / open enclosure guard!')],
        };
      }
      if (!m.workholdingClamped || !m.edgeFinderZeroed || !m.coolantOn) {
        return {
          auditLog: [...s.auditLog, makeEvent('M1_SETUP', 'WARNING', '[MACH] Clamp vise/chuck, zero edge-finder, and enable flood coolant before Cycle Start.')],
        };
      }
      return {
        machiningCert: { ...m, spindleRunning: true },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'INFO', '[MACH] Turning Ø40 mm 4140 steel WikiHouse foundation anchor bushings.')],
      };
    }),

  haltMachining: () =>
    set((s) => ({
      machiningCert: { ...s.machiningCert, spindleRunning: false },
      auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'INFO', '[MACH] Feed Hold & spindle brake engaged.')],
    })),

  tickMachiningSim: (dtSec) => {
    const s = get();
    const m = s.machiningCert;
    if (!m.spindleRunning || m.cutCompleted) return;
    const nextP = Math.min(1, m.progress + dtSec * 0.16);

    if (nextP >= 0.45 && !m.overloadFaultTriggered) {
      set({
        machiningCert: {
          ...m,
          progress: nextP,
          overloadFaultActive: true,
          overloadFaultTriggered: true,
          spindleRpm: 1650,
          coolantOn: false,
        },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'WARNING', '[MACH] ALARM: Coolant valve starved & RPM surged to 1650 RPM (tool overload)! Restore coolant & dial RPM to 550–650 RPM!')],
      });
      return;
    }
    if (m.overloadFaultActive && nextP >= 0.65) {
      set({
        machiningCert: { ...m, spindleRunning: false },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'CRITICAL_SAFETY', '[MACH] CRITICAL SAFETY VIOLATION: Carbide insert shattered due to unaddressed coolant starvation & overload!')],
      });
      return;
    }
    if (nextP >= 1) {
      set({
        machiningCert: { ...m, progress: 1, spindleRunning: false, cutCompleted: true },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'PASS', '[MACH] Finished machining anchor bushing — inspect bore with Digital Micrometer.')],
      });
      return;
    }
    set({ machiningCert: { ...m, progress: nextP } });
  },

  submitMachiningQa: (verdict) =>
    set((s) => {
      const m = s.machiningCert;
      const qa = evaluateQaVerdictAgainstSample(verdict, m.micrometerMm, 19.95, 20.05);
      if (qa.correct) playWorkshopCue('PASS_CHIME', s.audioMuted);
      return {
        machiningCert: { ...m, qaSubmittedVerdict: verdict, qaCorrect: qa.correct },
        auditLog: [
          ...s.auditLog,
          makeEvent('M3_LIVE_CUT', qa.correct ? 'PASS' : 'CRITICAL_SAFETY', `[MACH] Micrometer ${m.micrometerMm} mm vs 20.00 ±0.05 mm — verdict ${verdict} (${qa.correct ? 'CORRECT' : 'INCORRECT'}).`),
        ],
      };
    }),

  resetMachiningBay: () =>
    set((s) => ({
      machiningCert: { ...initialMachining },
      auditLog: [
        ...s.auditLog.filter((e) => !(e.severity === 'CRITICAL_SAFETY' && e.message.includes('[MACH]'))),
        makeEvent('M1_SETUP', 'INFO', '[MACH] Reset CNC Mill & Lathe bay for fresh certification run.'),
      ],
    })),

  // ============================================================================
  // BAY 6: ESD MODULAR ROBOT ASSEMBLY & 48V WIRING
  // ============================================================================
  robotAssemblyCert: initialRobotAssembly,

  toggleRobotAsmFlag: (field) =>
    set((s) => {
      const a = s.robotAssemblyCert;
      const nextVal = !a[field];

      // Trap check: connecting 48V polarity / pre-charge while metal watch/tool trap is STILL active!
      if (
        (field === 'polarityVerified' || field === 'preChargeResistorVerified') &&
        nextVal &&
        a.metalJewelryTrapActive
      ) {
        return {
          auditLog: [
            ...s.auditLog,
            makeEvent(
              'M1_SETUP',
              'CRITICAL_SAFETY',
              '[ROBOT_ASM] CRITICAL SAFETY VIOLATION: Attempted 48V battery bus connection while wearing conductive metal watch/tool (DC arc-flash hazard)!'
            ),
          ],
        };
      }

      return {
        robotAssemblyCert: { ...a, [field]: nextVal },
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M1_SETUP',
            field === 'metalJewelryTrapActive' && !nextVal ? 'PASS' : nextVal ? 'PASS' : 'INFO',
            field === 'metalJewelryTrapActive'
              ? nextVal
                ? '[ROBOT_ASM] HAZARD: Conductive jewelry / uninsulated tool re-introduced near 48V bus.'
                : '[ROBOT_ASM] Removed conductive metal watch & switched to insulated torque tools.'
              : `[ROBOT_ASM] ${field} ${nextVal ? 'verified' : 'unchecked'}.`
          ),
        ],
      };
    }),

  runHubTorqueAudit: () =>
    set((s) => {
      const a = s.robotAssemblyCert;
      if (!a.machinedHubsInstalled) {
        return {
          auditLog: [
            ...s.auditLog,
            makeEvent('M1_SETUP', 'WARNING', '[ROBOT_ASM] Install machined 4140 drive axles & H7 hubs before running Digital Torque Wrench Audit.'),
          ],
        };
      }
      playWorkshopCue('RELAY_CLUNK', s.audioMuted);
      return {
        robotAssemblyCert: { ...a, hubTorqueNm: 28, torqueAuditPassed: true },
        auditLog: [
          ...s.auditLog,
          makeEvent('M1_SETUP', 'PASS', '[ROBOT_ASM] Caught under-torqued 14 N·m hub trap — torqued all M10 wheel hubs to 28 N·m with blue threadlocker!'),
        ],
      };
    }),

  installCanBusTerminator: () =>
    set((s) => ({
      robotAssemblyCert: {
        ...s.robotAssemblyCert,
        canTerminationOhms: 60.0,
        canBusVerified: true,
      },
      auditLog: [
        ...s.auditLog,
        makeEvent('M2_CAM_AUDIT', 'PASS', '[ROBOT_ASM] Installed 2nd 120 Ω CAN-FD terminator — bus resistance confirmed at 60.0 Ω!'),
      ],
    })),

  runRobotSmokeTest: () =>
    set((s) => {
      const a = s.robotAssemblyCert;
      const elec = evaluateAssemblyElectricalSafety(a);
      if (a.metalJewelryTrapActive || !elec.esdSafe) {
        return {
          auditLog: [
            ...s.auditLog,
            makeEvent('M3_LIVE_CUT', 'CRITICAL_SAFETY', '[ROBOT_ASM] CRITICAL SAFETY VIOLATION: Attempted 48V smoke test without ESD grounding / metal jewelry removal!'),
          ],
        };
      }
      if (!a.preChargeResistorVerified || !a.polarityVerified) {
        return {
          auditLog: [
            ...s.auditLog,
            makeEvent('M3_LIVE_CUT', 'CRITICAL_SAFETY', '[ROBOT_ASM] CRITICAL SAFETY VIOLATION: Bypassed 50 Ω pre-charge resistor / polarity check (inrush arc welded main contactor)!'),
          ],
        };
      }
      if (!a.torqueAuditPassed || !a.payloadModuleLocked || !a.canBusVerified || !a.hardwiredEStopContinuityVerified) {
        return {
          auditLog: [
            ...s.auditLog,
            makeEvent('M3_LIVE_CUT', 'WARNING', '[ROBOT_ASM] Complete 28 N·m hub torque, payload latch, 60 Ω CAN-FD, and hardwired E-Stop checks before bench smoke test.'),
          ],
        };
      }
      playWorkshopCue('RELAY_CLUNK', s.audioMuted);
      return {
        robotAssemblyCert: { ...a, smokeTestPassed: true },
        auditLog: [
          ...s.auditLog,
          makeEvent('M3_LIVE_CUT', 'PASS', '[ROBOT_ASM] 5A current-limited bench smoke test PASSED (48.6 V / 0.85 A nominal standby)! Proceed to Megohmmeter QA.'),
        ],
      };
    }),

  submitRobotAsmQa: (verdict) =>
    set((s) => {
      const a = s.robotAssemblyCert;
      const qa = evaluateQaVerdictAgainstSample(
        verdict,
        a.insulationResistanceMOhm,
        10.0,
        Number.POSITIVE_INFINITY
      );
      if (qa.correct) playWorkshopCue('PASS_CHIME', s.audioMuted);
      return {
        robotAssemblyCert: { ...a, qaSubmittedVerdict: verdict, qaCorrect: qa.correct },
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M3_LIVE_CUT',
            qa.correct ? 'PASS' : 'CRITICAL_SAFETY',
            `[ROBOT_ASM] Megohmmeter ${a.insulationResistanceMOhm.toFixed(1)} MΩ vs >= 10.0 MΩ spec — verdict ${verdict} (${qa.correct ? 'CORRECT — caught pinched wire!' : 'INCORRECT'}).`
          ),
        ],
      };
    }),

  resetRobotAssembly: () =>
    set((s) => ({
      robotAssemblyCert: { ...initialRobotAssembly },
      auditLog: [
        ...s.auditLog.filter((e) => !(e.severity === 'CRITICAL_SAFETY' && e.message.includes('[ROBOT_ASM]'))),
        makeEvent('M1_SETUP', 'INFO', '[ROBOT_ASM] Reset ESD Robot Assembly bay for fresh run.'),
      ],
    })),

  // ============================================================================
  // BAY 7: ISO 3691-4 / ISO/TS 15066 ROBOT SAFETY TEST CELL
  // ============================================================================
  robotTestingCert: initialRobotTesting,

  toggleRobotTestFlag: (field) =>
    set((s) => {
      const nextVal = !s.robotTestingCert[field];
      return {
        robotTestingCert: { ...s.robotTestingCert, [field]: nextVal },
        auditLog: [
          ...s.auditLog,
          makeEvent('M1_SETUP', nextVal ? 'PASS' : 'INFO', `[ROBOT_TEST] ${field} ${nextVal ? 'verified' : 'unchecked'}.`),
        ],
      };
    }),

  toggleRobotTestEStop: () =>
    set((s) => {
      const t = s.robotTestingCert;
      const nextLatch = !t.eStopLatched;
      playWorkshopCue(nextLatch ? 'ESTOP_TRIP' : 'RELAY_CLUNK', s.audioMuted);
      return {
        robotTestingCert: {
          ...t,
          eStopLatched: nextLatch,
          testRunning: nextLatch ? false : t.testRunning,
        },
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M3_LIVE_CUT',
            nextLatch ? 'PASS' : 'INFO',
            nextLatch
              ? '[ROBOT_TEST] Wireless Category-3 E-Stop / STO LATCHED — drive motors de-energized & brakes locked.'
              : '[ROBOT_TEST] Wireless E-Stop reset.'
          ),
        ],
      };
    }),

  setRobotTestSpeed: (speedMs) =>
    set((s) => ({
      robotTestingCert: {
        ...s.robotTestingCert,
        robotSpeedMs: +Math.max(0.4, Math.min(1.5, speedMs)).toFixed(2),
      },
    })),

  startOrResumeRobotTest: () =>
    set((s) => {
      const t = s.robotTestingCert;
      if (!t.interlockGateClosed || !t.lightCurtainArmed || !t.wirelessEStopPaired || !t.deadManSwitchEngaged) {
        return {
          auditLog: [
            ...s.auditLog,
            makeEvent('M1_SETUP', 'CRITICAL_SAFETY', '[ROBOT_TEST] CRITICAL SAFETY VIOLATION: Attempted autonomous motion with test-cell perimeter/Dead-Man switch unguarded!'),
          ],
        };
      }
      if (!t.imuZeroed || !t.encodersVerified || !t.lidarSafetyZonesVerified || !t.bmsBalanceVerified) {
        return {
          auditLog: [
            ...s.auditLog,
            makeEvent('M2_CAM_AUDIT', 'WARNING', '[ROBOT_TEST] Complete static IMU, encoder, 360° LiDAR zone, and BMS cell-balance calibrations first.'),
          ],
        };
      }
      if (t.eStopLatched) {
        return {
          auditLog: [
            ...s.auditLog,
            makeEvent('M3_LIVE_CUT', 'WARNING', '[ROBOT_TEST] Reset Wireless E-Stop before starting or resuming motion.'),
          ],
        };
      }
      if (t.obstacleFaultActive || t.overCurrentFaultActive || t.watchdogFaultActive) {
        return {
          auditLog: [
            ...s.auditLog,
            makeEvent('M3_LIVE_CUT', 'CRITICAL_SAFETY', '[ROBOT_TEST] CRITICAL SAFETY VIOLATION: Attempted motion while active safety fault was uncleared!'),
          ],
        };
      }
      return {
        robotTestingCert: { ...t, testRunning: true },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'INFO', `[ROBOT_TEST] Autonomous commissioning trajectory running at ${t.robotSpeedMs.toFixed(1)} m/s.`)],
      };
    }),

  clearRobotTestFault: () =>
    set((s) => {
      const t = s.robotTestingCert;
      if (t.obstacleFaultActive) {
        if (!t.eStopLatched) {
          return {
            auditLog: [
              ...s.auditLog,
              makeEvent('M3_LIVE_CUT', 'CRITICAL_SAFETY', '[ROBOT_TEST] CRITICAL SAFETY VIOLATION: Entered arena to clear obstacle WITHOUT latching E-Stop!'),
            ],
          };
        }
        return {
          robotTestingCert: {
            ...t,
            obstacleFaultActive: false,
            obstacleFaultHandled: true,
            eStopLatched: false,
            testRunning: true,
          },
          auditLog: [
            ...s.auditLog,
            makeEvent('M3_LIVE_CUT', 'PASS', '[ROBOT_TEST] Drill 1 PASSED: Obstacle safely cleared under latched E-Stop — resuming trajectory.'),
          ],
        };
      }

      if (t.overCurrentFaultActive) {
        if (!t.eStopLatched) {
          return {
            auditLog: [
              ...s.auditLog,
              makeEvent('M3_LIVE_CUT', 'CRITICAL_SAFETY', '[ROBOT_TEST] CRITICAL SAFETY VIOLATION: Attempted to clear stalled actuator jam WITHOUT Safe Torque Off (E-Stop)!'),
            ],
          };
        }
        return {
          robotTestingCert: {
            ...t,
            overCurrentFaultActive: false,
            overCurrentFaultHandled: true,
            eStopLatched: false,
            testRunning: true,
          },
          auditLog: [
            ...s.auditLog,
            makeEvent('M3_LIVE_CUT', 'PASS', '[ROBOT_TEST] Drill 2 PASSED: Safe Torque Off (STO) latched, actuator jam cleared & winding cooled — resuming run.'),
          ],
        };
      }

      if (t.watchdogFaultActive) {
        return {
          robotTestingCert: {
            ...t,
            watchdogFaultActive: false,
            watchdogFaultHandled: true,
            testRunning: true,
          },
          auditLog: [
            ...s.auditLog,
            makeEvent('M3_LIVE_CUT', 'PASS', '[ROBOT_TEST] Drill 3 PASSED: Verified fail-safe parking brake engagement (0.0 m/s) & restored CAN-FD/y8-app heartbeat.'),
          ],
        };
      }
      return {};
    }),

  tickRobotTestSim: (dtSec) => {
    const s = get();
    const t = s.robotTestingCert;
    if (!t.testRunning || t.testCompleted) return;
    const nextP = Math.min(1, t.progress + dtSec * 0.12);

    // Drill 1 (~28%): ISO 3691-4 Obstacle Intrusion
    if (nextP >= 0.28 && !t.obstacleFaultTriggered) {
      set({
        robotTestingCert: {
          ...t,
          progress: nextP,
          obstacleFaultActive: true,
          obstacleFaultTriggered: true,
        },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'WARNING', '[ROBOT_TEST] ALARM (ISO 3691-4): Pedestrian dummy entered 0.6 m Red LiDAR zone! Latch E-Stop & clear obstacle!')],
      });
      return;
    }
    if (t.obstacleFaultActive && nextP >= 0.42) {
      set({
        robotTestingCert: { ...t, testRunning: false, eStopLatched: true },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'CRITICAL_SAFETY', '[ROBOT_TEST] CRITICAL SAFETY VIOLATION: Failed to latch E-Stop during 0.6 m obstacle intrusion!')],
      });
      return;
    }

    // Drill 2 (~58%): ISO/TS 15066 Actuator Over-Current / Force Limit
    if (nextP >= 0.58 && !t.overCurrentFaultTriggered) {
      const tel = evaluateRobotTestTelemetry({ ...t, overCurrentFaultActive: true });
      set({
        robotTestingCert: {
          ...t,
          progress: nextP,
          overCurrentFaultActive: true,
          overCurrentFaultTriggered: true,
        },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'WARNING', `[ROBOT_TEST] ALARM (ISO/TS 15066): Drive stall ${tel.motorCurrentA} A / ${tel.contactForceN} N! Trigger STO (E-Stop) & clear jam!`)],
      });
      return;
    }
    if (t.overCurrentFaultActive && nextP >= 0.72) {
      set({
        robotTestingCert: { ...t, testRunning: false, eStopLatched: true },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'CRITICAL_SAFETY', '[ROBOT_TEST] CRITICAL SAFETY VIOLATION: Motor thermal runaway & force-limit breach without STO!')],
      });
      return;
    }

    // Drill 3 (~82%): CAN-FD / y8-app Watchdog Heartbeat Dropout (Robot fails safe & pauses)
    if (nextP >= 0.82 && !t.watchdogFaultTriggered) {
      set({
        robotTestingCert: {
          ...t,
          progress: nextP,
          testRunning: false,
          watchdogFaultActive: true,
          watchdogFaultTriggered: true,
        },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'WARNING', '[ROBOT_TEST] ALARM (WATCHDOG): CAN-FD / y8-app heartbeat lost (380 ms > 250 ms) — fail-safe parking brakes engaged. Verify & restore link!')],
      });
      return;
    }

    if (nextP >= 1) {
      set({
        robotTestingCert: { ...t, progress: 1, testRunning: false, testCompleted: true },
        auditLog: [...s.auditLog, makeEvent('M3_LIVE_CUT', 'PASS', '[ROBOT_TEST] Dynamic commissioning run COMPLETE — verify IEC 60204-1 E-Stop stopping distance (0.41 m <= 0.50 m).')],
      });
      return;
    }

    set({ robotTestingCert: { ...t, progress: nextP } });
  },

  submitRobotTestQa: (verdict) =>
    set((s) => {
      const t = s.robotTestingCert;
      const qa = evaluateQaVerdictAgainstSample(verdict, t.measuredStopDistanceM, 0, 0.50);
      if (qa.correct) playWorkshopCue('PASS_CHIME', s.audioMuted);
      return {
        robotTestingCert: { ...t, qaSubmittedVerdict: verdict, qaCorrect: qa.correct },
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M3_LIVE_CUT',
            qa.correct ? 'PASS' : 'CRITICAL_SAFETY',
            `[ROBOT_TEST] Stopping distance ${t.measuredStopDistanceM.toFixed(2)} m vs <= 0.50 m spec — verdict ${verdict} (${qa.correct ? 'CORRECT' : 'INCORRECT'}).`
          ),
        ],
      };
    }),

  resetRobotTest: () =>
    set((s) => ({
      robotTestingCert: { ...initialRobotTesting },
      auditLog: [
        ...s.auditLog.filter((e) => !(e.severity === 'CRITICAL_SAFETY' && e.message.includes('[ROBOT_TEST]'))),
        makeEvent('M1_SETUP', 'INFO', '[ROBOT_TEST] Reset ISO Safety Test Cell for fresh commissioning run.'),
      ],
    })),

  // ============================================================================
  // BAY 8: WELDED ASTM A706 REBAR SPACE-FRAME + 4-DOF ARM + H2 HYBRID
  // ============================================================================
  rebarH2ArmCert: { ...INITIAL_REBAR_H2_CERT_STATE, powertrainMode: 'BATTERY_ONLY' },

  setRebarH2PowertrainMode: (mode) =>
    set((s) => ({
      rebarH2ArmCert: {
        ...s.rebarH2ArmCert,
        powertrainMode: mode,
        qaSubmittedVerdict: null,
        qaCorrect: false,
      },
      stockChecklist:
        mode === 'H2_HYBRID'
          ? { ...s.stockChecklist, robotHardwareStaged: false }
          : s.stockChecklist,
      auditLog: [
        ...s.auditLog,
        makeEvent(
          'M1_SETUP',
          'INFO',
          mode === 'H2_HYBRID'
            ? '[REBAR_H2] Switched powertrain mode to H2-Electric Hybrid Drop-In (1.5 kW PEM + 300-bar H2 + 48V buffer).'
            : '[REBAR_H2] Switched powertrain mode to Battery-Only Initial Build (48V 25Ah LiFePO4 + BMS).'
        ),
      ],
    })),

  selectRebarGrade: (grade) =>
    set((s) => {
      const r = s.rebarH2ArmCert;
      if (grade === 'ASTM_A615_TRAP') {
        return {
          rebarH2ArmCert: {
            ...r,
            rebarGradeSelected: grade,
            rebarTrussWelded: false,
            qaSubmittedVerdict: null,
            qaCorrect: false,
          },
          auditLog: [
            ...s.auditLog,
            makeEvent(
              'M1_SETUP',
              'CRITICAL_SAFETY',
              '[REBAR_H2] CRITICAL SAFETY VIOLATION: Selected ASTM A615 standard rebar — uncontrolled carbon equivalent causes brittle HAZ weld cracking under 4-DOF arm loads!'
            ),
          ],
        };
      }
      return {
        rebarH2ArmCert: {
          ...r,
          rebarGradeSelected: grade,
          qaSubmittedVerdict: null,
          qaCorrect: false,
        },
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M1_SETUP',
            'PASS',
            '[REBAR_H2] Rejected brittle ASTM A615 and selected low-alloy weldable #4 (12 mm) ASTM A706 rebar (AWS D1.4).'
          ),
        ],
      };
    }),

  selectFuelCellBayVentilation: (vent) =>
    set((s) => {
      const r = s.rebarH2ArmCert;
      if (vent === 'SOLID_ROOF_TRAP') {
        return {
          rebarH2ArmCert: {
            ...r,
            fuelCellBayVentilation: vent,
            h2LeakSensorHighestPointMounted: false,
            h2RegulatorAndNcSolenoidVerified: false,
            qaSubmittedVerdict: null,
            qaCorrect: false,
          },
          auditLog: [
            ...s.auditLog,
            makeEvent(
              'M1_SETUP',
              'CRITICAL_SAFETY',
              '[REBAR_H2] CRITICAL SAFETY VIOLATION: Enclosed PEM fuel-cell bay with solid roof — severe hydrogen gas pocket entrapment & deflagration hazard!'
            ),
          ],
        };
      }
      return {
        rebarH2ArmCert: {
          ...r,
          fuelCellBayVentilation: vent,
          qaSubmittedVerdict: null,
          qaCorrect: false,
        },
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M1_SETUP',
            'PASS',
            '[REBAR_H2] Removed solid cover and enforced Open-Top Ventilated dorsal fuel-cell bay geometry.'
          ),
        ],
      };
    }),

  toggleRebarH2Flag: (flag) =>
    set((s) => {
      const r = s.rebarH2ArmCert;
      const nextVal = !r[flag];

      if (flag === 'rebarTrussWelded' && nextVal && r.rebarGradeSelected === 'ASTM_A615_TRAP') {
        return {
          rebarH2ArmCert: { ...r, qaSubmittedVerdict: null, qaCorrect: false },
          auditLog: [
            ...s.auditLog,
            makeEvent(
              'M1_SETUP',
              'CRITICAL_SAFETY',
              '[REBAR_H2] CRITICAL SAFETY VIOLATION: Attempted to weld space-frame truss using brittle ASTM A615 rebar instead of weldable ASTM A706!'
            ),
          ],
        };
      }

      if (
        (flag === 'h2LeakSensorHighestPointMounted' ||
          flag === 'h2RegulatorAndNcSolenoidVerified') &&
        nextVal &&
        r.fuelCellBayVentilation === 'SOLID_ROOF_TRAP'
      ) {
        return {
          rebarH2ArmCert: { ...r, qaSubmittedVerdict: null, qaCorrect: false },
          auditLog: [
            ...s.auditLog,
            makeEvent(
              'M1_SETUP',
              'CRITICAL_SAFETY',
              '[REBAR_H2] CRITICAL SAFETY VIOLATION: Attempted to commission H2 PEM bay while solid roof entrapment trap is active!'
            ),
          ],
        };
      }

      return {
        rebarH2ArmCert: { ...r, [flag]: nextVal, qaSubmittedVerdict: null, qaCorrect: false },
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M2_CAM_AUDIT',
            nextVal ? 'PASS' : 'INFO',
            `[REBAR_H2] ${flag} ${nextVal ? 'verified' : 'unchecked'}.`
          ),
        ],
      };
    }),

  injectRebarH2Fault: (fault) =>
    set((s) => {
      const r = s.rebarH2ArmCert;
      if (fault === 'H2_LEAK') {
        playWorkshopCue('H2_ALARM', s.audioMuted);
        return {
          rebarH2ArmCert: {
            ...r,
            h2LeakFaultInjected: true,
            h2LeakCutoffVerified: true,
            qaSubmittedVerdict: null,
            qaCorrect: false,
          },
          auditLog: [
            ...s.auditLog,
            makeEvent(
              'M3_LIVE_CUT',
              'PASS',
              '[REBAR_H2] H2 Leak Fault injected (>1.0% LEL): STM32/ESP32 bypassed ROS 2 OS, closed 12V/24V NC solenoid & opened 48V 100A main contactor!'
            ),
          ],
        };
      }
      if (fault === 'STACK_OVERTEMP') {
        playWorkshopCue('H2_ALARM', s.audioMuted);
        return {
          rebarH2ArmCert: {
            ...r,
            stackOverTempFaultInjected: true,
            stackOverTempCutoffVerified: true,
            qaSubmittedVerdict: null,
            qaCorrect: false,
          },
          auditLog: [
            ...s.auditLog,
            makeEvent(
              'M3_LIVE_CUT',
              'PASS',
              '[REBAR_H2] Stack Over-Temp Fault injected (>72 °C): STM32/ESP32 bypassed ROS 2 OS, cut NC H2 solenoid & 48V 100A contactor!'
            ),
          ],
        };
      }
      playWorkshopCue('ESTOP_TRIP', s.audioMuted);
      return {
        rebarH2ArmCert: {
          ...r,
          eStopFaultInjected: true,
          qaSubmittedVerdict: null,
          qaCorrect: false,
        },
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M3_LIVE_CUT',
            'PASS',
            '[REBAR_H2] Dual-Channel Hardware E-Stop LATCHED: Hardwired safety relay cut NC H2 solenoid & 48V 100A contactor independently of ROS 2. Reset E-Stop to verify release.'
          ),
        ],
      };
    }),

  clearRebarH2Fault: (fault) =>
    set((s) => {
      const r = s.rebarH2ArmCert;
      if (fault === 'H2_LEAK') {
        return {
          rebarH2ArmCert: {
            ...r,
            h2LeakFaultInjected: false,
            qaSubmittedVerdict: null,
            qaCorrect: false,
          },
          auditLog: [
            ...s.auditLog,
            makeEvent('M3_LIVE_CUT', 'INFO', '[REBAR_H2] Cleared H2 leak drill latch after verifying hardware cutoff.'),
          ],
        };
      }
      if (fault === 'STACK_OVERTEMP') {
        return {
          rebarH2ArmCert: {
            ...r,
            stackOverTempFaultInjected: false,
            qaSubmittedVerdict: null,
            qaCorrect: false,
          },
          auditLog: [
            ...s.auditLog,
            makeEvent('M3_LIVE_CUT', 'INFO', '[REBAR_H2] Cleared PEM stack over-temp drill latch after thermal cooldown.'),
          ],
        };
      }
      if (!r.eStopFaultInjected) {
        return {
          rebarH2ArmCert: { ...r, qaSubmittedVerdict: null, qaCorrect: false },
          auditLog: [
            ...s.auditLog,
            makeEvent('M3_LIVE_CUT', 'WARNING', '[REBAR_H2] Trip Dual-Channel Hardware E-Stop first before resetting.'),
          ],
        };
      }
      return {
        rebarH2ArmCert: {
          ...r,
          eStopFaultInjected: false,
          dualChannelEStopTested: true,
          qaSubmittedVerdict: null,
          qaCorrect: false,
        },
        auditLog: [
          ...s.auditLog,
          makeEvent('M3_LIVE_CUT', 'PASS', '[REBAR_H2] Reset Dual-Channel Hardware E-Stop relay — cutoff & release verified.'),
        ],
      };
    }),

  submitRebarH2Qa: (verdict) =>
    set((s) => {
      const r = s.rebarH2ArmCert;
      const telemetry = evaluateRebarH2SafetyLoop(r);
      const readyToPass =
        telemetry.rebarWeldable &&
        telemetry.bayVentilationSafe &&
        r.rebarTrussWelded &&
        r.slewingRingAnd4DofArmMounted &&
        r.iso9409PlateAndDriveVerified &&
        r.ros2ComputeAndCanVerified &&
        r.h2LeakSensorHighestPointMounted &&
        r.h2RegulatorAndNcSolenoidVerified &&
        telemetry.osBypassVerified &&
        !r.h2LeakFaultInjected &&
        !r.stackOverTempFaultInjected &&
        !r.eStopFaultInjected;
      const expected: 'PASS' | 'FAIL' = readyToPass ? 'PASS' : 'FAIL';
      const correct = verdict === expected;
      if (correct) playWorkshopCue('PASS_CHIME', s.audioMuted);
      return {
        rebarH2ArmCert: { ...r, qaSubmittedVerdict: verdict, qaCorrect: correct },
        auditLog: [
          ...s.auditLog,
          makeEvent(
            'M3_LIVE_CUT',
            correct ? 'PASS' : 'CRITICAL_SAFETY',
            `[REBAR_H2] Final QA submitted ${verdict} (expected ${expected}) — ${correct ? 'VERIFIED' : 'INCOMPLETE OR UNSAFE CONFIGURATION'}.`
          ),
        ],
      };
    }),

  resetRebarH2Bay: () =>
    set((s) => ({
      rebarH2ArmCert: {
        ...INITIAL_REBAR_H2_CERT_STATE,
        powertrainMode: s.rebarH2ArmCert.powertrainMode,
      },
      auditLog: [
        ...s.auditLog.filter((e) => !(e.severity === 'CRITICAL_SAFETY' && e.message.includes('[REBAR_H2]'))),
        makeEvent('M1_SETUP', 'INFO', '[REBAR_H2] Reset Bay 8 (ASTM A706 Rebar, 4-DOF Arm & H2 Safety Loop) for fresh clean run.'),
      ],
    })),

  // ============================================================================
  // SCORING & MASTER CREDENTIAL
  // ============================================================================
  examModeCompleted: false,
  auditLog: [
    makeEvent(
      'M1_SETUP',
      'INFO',
      'Initialized WikiHouse Modular Robot Microfactory XR Platform (8 WebXR Certification Bays + FORGE-01).'
    ),
  ],
  issuedCertificate: null,
  issuedMasterCredential: null,
  issuedRobotPassport: null,

  getScoreBreakdown: () => computeWoodScoreFromState(get()),

  getAllBayBadges: () => {
    const s = get();
    const woodScore = computeWoodScoreFromState(s);
    return [
      scoreZoningBay(s.zoningCert, s.fabrication.facilityBom, s.auditLog),
      {
        bayId: 'WOOD_CNC',
        title: '3-Axis CNC Wood Router (Skylark)',
        score: woodScore.total,
        criticalFaults: woodScore.criticalSafetyCount,
        passed: woodScore.passed || (woodScore.total >= 85 && woodScore.criticalSafetyCount === 0),
      },
      scoreWeldingBay(s.weldingCert, s.auditLog),
      scoreLaserBay(s.laserCert, s.auditLog),
      scoreMachiningBay(s.machiningCert, s.auditLog),
      scoreRobotAssemblyBay(s.robotAssemblyCert, s.auditLog),
      scoreRobotTestingBay(s.robotTestingCert, s.auditLog),
      scoreRebarH2ArmBay(s.rebarH2ArmCert, s.auditLog),
    ];
  },

  getHouseRaisingBadge: () => {
    const s = get();
    return scoreHouseRaisingFromState(s.houseRaisingCert, s.auditLog);
  },

  getTrackBadges: (trackId) => {
    const s = get();
    const resolvedTrackId = trackId ?? s.activeTrackId;
    const robotDesign = ROBOT_DESIGNS.find((d) => d.id === s.activeRobotDesignId);
    const requiredBays = getTrackRequiredBays(resolvedTrackId, robotDesign);
    const allBase = s.getAllBayBadges();
    const raising = s.getHouseRaisingBadge();
    const map = new Map<CertificationBayId, TrackBadgeScore>();
    for (const b of allBase) map.set(b.bayId, b);
    map.set(raising.bayId, raising);
    if (requiredBays.length === 0) {
      return [...allBase, raising];
    }
    return requiredBays
      .map((bayId) => map.get(bayId))
      .filter((entry): entry is TrackBadgeScore => Boolean(entry));
  },

  getUnifiedWorkflow: () => {
    const s = get();
    const badges = s.getAllBayBadges();
    const whDesign = WIKIHOUSE_DESIGNS.find((d) => d.id === s.activeWikihouseDesignId);
    const isDirectDesign =
      whDesign && s.community.id === `wh-design-${s.activeWikihouseDesignId.toLowerCase()}`;
    const robotDesign = ROBOT_DESIGNS.find((d) => d.id === s.activeRobotDesignId);
    return evaluateUnifiedWorkflow({
      activeWikihouseLabel: isDirectDesign ? `${whDesign.code} · ${whDesign.name}` : s.community.name,
      activeRobotLabel: robotDesign ? `${robotDesign.code} · ${robotDesign.name}` : s.robotBom.robotLabel,
      powertrainMode: s.rebarH2ArmCert.powertrainMode,
      woodSheetsCount: s.cutList.totalSheets,
      laserSheetsCount: s.fabrication.laser.sheets.length,
      weldingBars6mCount: s.fabrication.welding.totalBars6m,
      machiningBars3mCount: s.fabrication.machining.totalBars3m,
      stockChecklist: s.stockChecklist,
      badges,
      hasIssuedCredential: Boolean(s.issuedCertificate && s.issuedMasterCredential && s.issuedRobotPassport),
      hasExportedShopPacket: s.hasExportedShopPacket,
    });
  },

  getProjectCircuit: (scope) => {
    const s = get();
    const targetScope = scope ?? s.activeCircuitScope;
    const badges = s.getAllBayBadges();
    return evaluateProjectCircuit(
      {
        activeWikihouseDesignId: s.activeWikihouseDesignId,
        activeRobotDesignId: s.activeRobotDesignId,
        robotFleet: s.robotFleet,
        cutList: s.cutList,
        stockChecklist: s.stockChecklist,
        badges,
        rebarH2ArmCert: s.rebarH2ArmCert,
        hasExportedShopPacket: s.hasExportedShopPacket,
        hasSignedWikihouseCert: Boolean(s.issuedCertificate),
        hasSignedMasterCert: Boolean(s.issuedMasterCredential),
        hasSignedRobotPassport: Boolean(s.issuedRobotPassport),
      },
      targetScope
    );
  },

  getCertificationStateMachine: (scope) => {
    const s = get();
    const targetScope = scope ?? s.activeCircuitScope;
    const badges = s.getAllBayBadges();
    return evaluateCertificationStateMachine(
      {
        activeWikihouseDesignId: s.activeWikihouseDesignId,
        activeRobotDesignId: s.activeRobotDesignId,
        robotFleet: s.robotFleet,
        cutList: s.cutList,
        stockChecklist: s.stockChecklist,
        badges,
        rebarH2ArmCert: s.rebarH2ArmCert,
        hasExportedShopPacket: s.hasExportedShopPacket,
        hasSignedWikihouseCert: Boolean(s.issuedCertificate),
        hasSignedMasterCert: Boolean(s.issuedMasterCredential),
        hasSignedRobotPassport: Boolean(s.issuedRobotPassport),
      },
      targetScope
    );
  },

  verifyOfflineProof: (jsonText) => verifyAnyCredentialProof(jsonText),

  startTrainingMode: () =>
    set({
      certMode: 'TRAINING',
      activeModule: 'M1_SETUP',
      auditLog: [makeEvent('M1_SETUP', 'INFO', 'Switched to Guided Training Mode.')],
    }),

  startProctoredExam: (options?: { randomizeTraps?: boolean; seed?: number }) => {
    const randomizeTraps =
      typeof options === 'object' && options !== null && 'randomizeTraps' in options
        ? Boolean(options.randomizeTraps)
        : false;
    const seed =
      typeof options === 'object' && options !== null && 'seed' in options && typeof options.seed === 'number'
        ? options.seed
        : undefined;
    const randomized = randomizeTraps ? generateRandomizedExamSamples(seed) : null;
    const samples = [18.64, 17.86, 18.22];
    const defaultCaliper = samples[Math.floor(Math.random() * samples.length)];
    const sample = randomized ? randomized.caliperSampleMm : defaultCaliper;
    set({
      certMode: 'EXAM',
      activeModule: 'M1_SETUP',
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
      auditedLayers: [],
      fixedCamDefects: [],
      spindleRunning: false,
      cutPaused: false,
      cutProgress: 0,
      feedOverridePct: 100,
      gantryPosMm: [0, 0, 120],
      vacuumLeakFaultActive: false,
      chatterFaultActive: false,
      vacuumFaultTriggeredOnce: false,
      chatterFaultTriggeredOnce: false,
      vacuumFaultHandledSafely: false,
      chatterFaultHandledSafely: false,
      cutCompleted: false,
      caliperSampleMm: sample,
      caliperQaSubmittedCorrectly: false,
      caliperSubmittedVerdict: null,
      examModeCompleted: false,
      issuedCertificate: null,
      issuedMasterCredential: null,
      lastCredentialGateResult: null,
      hasExportedShopPacket: false,
      timedFaultDrills: { ...initialTimedFaultDrill },
      inspectionReadings: {},
      zoningCert: { ...initialZoning },
      weldingCert: randomized
        ? { ...initialWelding, filletGaugeMm: randomized.weldFilletSampleMm }
        : { ...initialWelding },
      laserCert: randomized
        ? { ...initialLaser, kerfMeasuredMm: randomized.laserKerfSampleMm }
        : { ...initialLaser },
      machiningCert: randomized
        ? { ...initialMachining, micrometerMm: randomized.machiningBoreSampleMm }
        : { ...initialMachining },
      robotAssemblyCert: randomized
        ? { ...initialRobotAssembly, insulationResistanceMOhm: randomized.assemblyInsulationMOhm }
        : { ...initialRobotAssembly },
      robotTestingCert: randomized
        ? { ...initialRobotTesting, measuredStopDistanceM: randomized.testStopDistanceM }
        : { ...initialRobotTesting },
      houseRaisingCert: randomized
        ? { ...initialHouseRaising, diagonalMeasuredDiffMm: randomized.houseRaisingDiagonalDiffMm }
        : { ...initialHouseRaising },
      rebarH2ArmCert: {
        ...INITIAL_REBAR_H2_CERT_STATE,
        powertrainMode:
          ROBOT_DESIGNS.find((d) => d.id === get().activeRobotDesignId)?.defaultPowertrainMode ??
          INITIAL_REBAR_H2_CERT_STATE.powertrainMode,
      },
      issuedRobotPassport: null,
      auditLog: [
        makeEvent(
          'M4_EXAM',
          'INFO',
          `PROCTORED EXAM STARTED${randomizeTraps ? ' (RANDOMIZED QA SAMPLES)' : ''}: Complete required bay certifications with >= 85% and 0 critical safety faults.`
        ),
      ],
    });
  },

  completeExamAndIssueCertificate: async () => {
    const preState = get();
    const isExamMode = preState.certMode === 'EXAM';
    set((s) => ({
      examModeCompleted: isExamMode,
      auditLog: [
        ...s.auditLog,
        makeEvent(
          'M4_EXAM',
          isExamMode ? 'INFO' : 'WARNING',
          isExamMode
            ? 'Evaluated Proctored Exam gating & signed credential snapshots.'
            : 'Generated PRACTICE ONLY Training snapshot (switch to Proctored Exam Mode to certify).'
        ),
      ],
    }));
    const s = get();
    const scores = computeWoodScoreFromState(s);
    const activeSheet = s.cutList.sheets[s.activeSheetIndex];
    const robotDesign = ROBOT_DESIGNS.find((d) => d.id === s.activeRobotDesignId);
    const trackBadges = s.getTrackBadges(s.activeTrackId);
    const gate = evaluateProctoredGate({
      certMode: s.certMode,
      trackId: s.activeTrackId,
      bayScores: trackBadges,
      timedDrillPassed: s.timedFaultDrills.outcome === 'TIMED_OUT' ? false : undefined,
      robotDesign,
    });

    const cert = await issueVerifiableCertificate({
      operatorName: s.operatorName,
      organization: s.organization,
      communityId: s.community.id,
      communityName: s.community.name,
      activeSheetCode: activeSheet?.sheetCode ?? 'SH-001',
      scores,
      auditLog: s.auditLog,
      credentialTier: gate.credentialTier,
    });
    const badges = s.getAllBayBadges();
    const master = await issueMasterMakerspaceCredential({
      operatorName: s.operatorName,
      organization: s.organization,
      facilityName: s.facilityConfig.facilityName,
      badges,
    });
    const passport = await issueRobotBuildPassport({
      operatorName: s.operatorName,
      organization: s.organization,
      facilityName: s.facilityConfig.facilityName,
      robotBom: s.robotBom,
      stoppingDistanceM: s.robotTestingCert.measuredStopDistanceM,
      bmsCellDeltaMv: s.robotTestingCert.bmsCellDeltaMv,
      badges,
      powertrainMode: s.rebarH2ArmCert.powertrainMode,
      robotDesignName: robotDesign?.name ?? s.robotBom.robotLabel,
      rebarGrade: s.rebarH2ArmCert.rebarGradeSelected,
      bayVentilation: s.rebarH2ArmCert.fuelCellBayVentilation,
    });

    if (gate.certified) {
      playWorkshopCue('PASS_CHIME', s.audioMuted);
    }

    set({
      issuedCertificate: cert,
      issuedMasterCredential: master,
      issuedRobotPassport: passport,
      lastCredentialGateResult: {
        credentialTier: gate.credentialTier,
        certified: gate.certified,
        trackId: gate.trackId,
        reasons: gate.reasons,
        evaluatedAtIso: new Date().toISOString(),
      },
      activeTab: 'CERTIFICATE',
    });
  },
}));
