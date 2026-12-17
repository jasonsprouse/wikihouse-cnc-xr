import type { BayBadgeScore } from '../makerspace/makerspaceCertification';

export type RobotBaseId =
  | 'QUADRUPED_WHEEL_DOG'
  | 'ROVER_4WD'
  | 'OMNI_COBOT_BASE'
  | 'HEAVY_MULE'
  | 'REBAR_H2_QUADRUPED_ARM';

export type RobotChassisMaterial =
  | 'BIRCH_PLY_DIY'
  | 'HYBRID_WOOD_STEEL'
  | 'ALUMINUM_COMPOSITE'
  | 'ASTM_A706_REBAR_TRUSS';

export type RobotPayloadId =
  | 'SIDEWALK_DELIVERY_POD'
  | 'NEAR_SELF_CARE_KIOSK'
  | 'COBOT_6DOF_ARM'
  | 'PERMACULTURE_AGRI_RIG'
  | 'CLEANUP_SWEEPER_UVC'
  | 'REBAR_4DOF_ARM';

export type PowertrainMode = 'BATTERY_ONLY' | 'H2_HYBRID';
export type RebarGradeChoice = 'ASTM_A615_TRAP' | 'ASTM_A706_WELDABLE';
export type FuelCellBayVentilation = 'SOLID_ROOF_TRAP' | 'OPEN_TOP_VENTILATED';

export type RobotDesignId =
  | 'RBT_OMNI_COBOT'
  | 'RBT_ROVER_4WD'
  | 'RBT_BIRCH_DOG'
  | 'RBT_HEAVY_MULE'
  | 'RBT_REBAR_H2_ARM';

export interface RobotDesignPreset {
  id: RobotDesignId;
  code: string;
  name: string;
  sizeLabel: string;
  summary: string;
  baseId: RobotBaseId;
  payloadId: RobotPayloadId;
  chassisMaterial: RobotChassisMaterial;
  defaultPowertrainMode: PowertrainMode;
  supportsH2Hybrid: boolean;
}

export interface RebarH2UsdBomItem {
  sku: string;
  subsystem:
    | 'FRAME_REBAR'
    | 'MANIPULATOR_4DOF'
    | 'DRIVETRAIN_VESC'
    | 'COMPUTE_ROS2'
    | 'SAFETY_LOOP'
    | 'BATTERY_BUFFER'
    | 'H2_PEM_DROPIN';
  name: string;
  spec: string;
  qty: number;
  unitCostUsd: number;
  lineTotalUsd: number;
  includedInBatteryOnly: boolean;
  includedInH2Hybrid: boolean;
}

export interface RebarH2ArmCertState {
  // Powertrain & Fabrication Configuration
  powertrainMode: PowertrainMode;
  rebarGradeSelected: RebarGradeChoice;
  fuelCellBayVentilation: FuelCellBayVentilation;

  // Structural & 4-DOF Arm Fabrication Checks
  rebarTrussWelded: boolean;
  slewingRingAnd4DofArmMounted: boolean;
  iso9409PlateAndDriveVerified: boolean;
  ros2ComputeAndCanVerified: boolean;

  // H2 Fuel Delivery & Open-Top Thermal/Ventilation Checks
  h2LeakSensorHighestPointMounted: boolean;
  h2RegulatorAndNcSolenoidVerified: boolean;

  // STM32/ESP32 Independent Hardware Safety Loop Fault-Cutoff Tests
  h2LeakFaultInjected: boolean;
  h2LeakCutoffVerified: boolean;
  stackOverTempFaultInjected: boolean;
  stackOverTempCutoffVerified: boolean;
  eStopFaultInjected: boolean;
  dualChannelEStopTested: boolean;

  // Final QA Sign-off
  qaSubmittedVerdict: 'PASS' | 'FAIL' | null;
  qaCorrect: boolean;
}

export type CutListScope = 'COMBINED' | 'ROBOTS_ONLY' | 'WIKIHOUSE_ONLY';

export interface RobotBaseSpec {
  id: RobotBaseId;
  name: string;
  tagline: string;
  lengthMm: number;
  widthMm: number;
  deckHeightMm: number;
  wheelDiameterMm: number;
  wheelCount: 4 | 6;
  maxPayloadKg: number;
  batteryPackV: 48;
  batteryCapacityAh: number;
  chassisTubeProfile: string;
  axleDiameterMm: number;
  oemEquivalentCostEur: number;
  accentColor: string;
}

export interface RobotPayloadSpec {
  id: RobotPayloadId;
  name: string;
  roleTag: string;
  tagline: string;
  massKg: number;
  heightMm: number;
  widthMm: number;
  depthMm: number;
  powerDrawW: number;
  oemModuleCostEur: number;
  accentColor: string;
  woodPanelsCount: number;
  laserPlatesCount: number;
  weldTubeMeters: number;
  machinedPartsCount: number;
  cotsAdderEur: number;
}

export interface ModularRobotConfig {
  id: string;
  unitCode: string; // e.g. 'GFP-R1A'
  name: string;
  baseId: RobotBaseId;
  payloadId: RobotPayloadId;
  chassisMaterial: RobotChassisMaterial;
  quantity: number; // 1..25 units in this production run
  includeAssemblyJig: boolean;
  includeSpareQuickSwapPlate: boolean;
}

export interface RobotFleetPlan {
  fleetName: string;
  activeUnit: ModularRobotConfig;
}

export interface RobotCotsLineItem {
  sku: string;
  category: 'POWER_BMS' | 'ACTUATION' | 'SAFETY_PLC' | 'SENSORS' | 'COMPUTE' | 'PAYLOAD_KIT';
  name: string;
  spec: string;
  qtyPerRobot: number;
  totalQty: number;
  unitCostEur: number;
  lineTotalEur: number;
}

export interface RobotBomResult {
  unitCode: string;
  robotLabel: string;
  chassisMaterial: RobotChassisMaterial;
  chassisMaterialLabel: string;
  quantity: number;
  baseSpec: RobotBaseSpec;
  payloadSpec: RobotPayloadSpec;
  woodPartsCount: number;
  laserPartsCount: number;
  weldingPiecesCount: number;
  machinedPartsCount: number;
  cotsItems: RobotCotsLineItem[];
  cotsCostPerRobotEur: number;
  rawFabricationCostPerRobotEur: number;
  inHouseUnitCostEur: number;
  oemReferenceUnitCostEur: number;
  savingsPerRobotEur: number;
  totalBatchInHouseCostEur: number;
  totalBatchOemCostEur: number;
  totalBatchSavingsEur: number;
}

export interface RobotAssemblyCertState {
  // M1: ESD & 48V High-Energy Safety
  ppeSafetyGlasses: boolean;
  ppeEsdWristStrap: boolean;
  esdMatGrounded: boolean;
  metalJewelryTrapActive: boolean; // Starts true! Must remove watch/uninsulated wrench before 48V work
  // M2: Progressive Mechanical Assembly (0..5)
  frameSeatedOnJig: boolean; // Step 1: Welded chassis sub-frame
  cncDeckMounted: boolean; // Step 2: 18 mm Birch CNC structural deck
  machinedHubsInstalled: boolean; // Step 3: 4140 axles + H7 hubs
  torqueAuditPassed: boolean; // Catches planted under-torqued 14 N*m hub trap -> torqued to 28 N*m
  hubTorqueNm: number; // Starts at 14 N*m (under-torqued trap), reaches 28 N*m when torqued
  laserBracketsAndPlateMounted: boolean; // Step 4: Laser gussets + ISO quick-swap plate + LiDAR dome
  payloadModuleLocked: boolean; // Step 5: Hot-swap payload locked onto ISO plate
  // M3: 48V Power, Pre-Charge, CAN-FD & Hardwired E-Stop
  preChargeResistorVerified: boolean; // Prevents contactor welding inrush trap
  polarityVerified: boolean;
  canTerminationOhms: number; // Nominal 60.0 Ohm (two 120 Ohm terminators); starts 120 Ohm (missing terminator!)
  canBusVerified: boolean;
  hardwiredEStopContinuityVerified: boolean; // ISO 13849-1 PL d dual-channel check
  smokeTestPassed: boolean; // 5A current-limited bench power-up
  // M4: Assembly Insulation Resistance QA
  insulationResistanceMOhm: number; // Planted 0.4 MOhm pinched harness vs >= 10.0 MOhm spec -> FAIL!
  qaSubmittedVerdict: 'PASS' | 'FAIL' | null;
  qaCorrect: boolean;
}

export interface RobotTestingCertState {
  // M1: Test Cell Perimeter & Dead-Man Pendant
  interlockGateClosed: boolean;
  lightCurtainArmed: boolean;
  wirelessEStopPaired: boolean;
  deadManSwitchEngaged: boolean; // 3-position enabling switch center detent
  eStopLatched: boolean;
  // M2: Static Calibration
  imuZeroed: boolean;
  encodersVerified: boolean;
  lidarSafetyZonesVerified: boolean; // 1.8m Warning / 0.6m Protective Stop
  bmsCellDeltaMv: number; // 14 mV (< 30 mV spec)
  bmsBalanceVerified: boolean;
  // M3: Dynamic Commissioning Run + 3 Fault Drills
  testRunning: boolean;
  progress: number; // 0..1
  robotSpeedMs: number; // 0..1.5 m/s (target <= 1.2 m/s collaborative)
  obstacleFaultActive: boolean; // ~28%: ISO 3691-4 pedestrian enters 0.6m cone
  obstacleFaultTriggered: boolean;
  obstacleFaultHandled: boolean;
  overCurrentFaultActive: boolean; // ~58%: ISO/TS 15066 wheel stall / >28A & >140N force
  overCurrentFaultTriggered: boolean;
  overCurrentFaultHandled: boolean;
  watchdogFaultActive: boolean; // ~82%: CAN-FD / y8-app heartbeat dropout >250ms
  watchdogFaultTriggered: boolean;
  watchdogFaultHandled: boolean;
  testCompleted: boolean;
  // M4: Final Commissioning QA
  measuredStopDistanceM: number; // 0.41 m vs <= 0.50 m IEC 60204-1 spec -> PASS
  qaSubmittedVerdict: 'PASS' | 'FAIL' | null;
  qaCorrect: boolean;
}

export interface RobotBuildPassportPayload {
  schemaVersion: 'wikihouse-modular-robot-passport/1.0';
  passportId: string;
  robotSerial: string;
  operatorName: string;
  organization: string;
  facilityName: string;
  baseId: RobotBaseId;
  baseName: string;
  payloadId: RobotPayloadId;
  payloadName: string;
  chassisMaterial: RobotChassisMaterial;
  powertrainMode?: PowertrainMode;
  robotDesignName?: string;
  rebarGrade?: RebarGradeChoice;
  bayVentilation?: FuelCellBayVentilation;
  batchQuantity: number;
  inHouseUnitCostEur: number;
  savingsPerRobotEur: number;
  stoppingDistanceM: number;
  bmsCellDeltaMv: number;
  badges: BayBadgeScore[];
  certifiedBadgesCount: number;
  fullyCommissioned: boolean;
  issuedAtIso: string;
}

export interface IssuedRobotBuildPassport {
  payload: RobotBuildPassportPayload;
  sha256Hex: string;
  passportSvg: string;
  verificationJson: string;
}
