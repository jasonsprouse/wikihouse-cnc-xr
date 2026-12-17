export type FabricationBayId =
  | 'ZONING_SAFETY'
  | 'WOOD_CNC'
  | 'WELDING'
  | 'LASER'
  | 'MACHINING'
  | 'ROBOT_ASSEMBLY'
  | 'ROBOT_TESTING'
  | 'REBAR_H2_ARM';

export type EquipmentTier = 'STARTER' | 'COMMUNITY_PRO' | 'INDUSTRIAL';

export interface BayZonePlacement {
  bayId: Exclude<FabricationBayId, 'ZONING_SAFETY'>;
  name: string;
  xM: number;
  zM: number;
  widthM: number;
  depthM: number;
  hazardClass:
    | 'COMBUSTIBLE_DUST'
    | 'HOT_WORK_SPARKS'
    | 'CLASS4_LASER'
    | 'ROTATING_METAL'
    | 'ESD_BATTERY_48V'
    | 'AUTONOMOUS_MOTION_CELL';
  color: string;
}

export interface MakerspaceFacilityConfig {
  facilityName: string;
  floorWidthM: number;
  floorDepthM: number;
  equipmentTier: EquipmentTier;
  mainSupplyKva: number; // 3-phase 400V supply capacity
  fireRatedHotWorkWall: boolean; // 2-hr steel/gypsum partition separating Wood CNC from Welding
  separateDustAndSparkDucts: boolean; // Critical: NEVER share wood dust collector with metal sparks
  fireSuppressionSystem: boolean; // Auto sprinklers + Class ABC/CO2 stations
  eyewashAndFirstAid: boolean;
  esdGroundedWorkbench?: boolean; // ANSI/ESD S20.20 1 MOhm grounded robot assembly bench
  robotTestCellInterlock?: boolean; // ISO 3691-4 fenced safety light curtain & gate interlock
  bays: BayZonePlacement[];
}

export interface EquipmentLineItem {
  id: string;
  bayId: Exclude<FabricationBayId, 'ZONING_SAFETY'> | 'INFRASTRUCTURE';
  name: string;
  spec: string;
  powerKw: number;
  extractionCfm: number;
  airCfm: number;
  unitCostEur: number;
  quantity: number;
}

export interface FacilitySafetyIssue {
  id: string;
  severity: 'CRITICAL' | 'WARNING';
  code: string;
  title: string;
  message: string;
  remediation: string;
}

export interface MakerspaceInfrastructureBom {
  floorAreaM2: number;
  woodToWeldSeparationM: number;
  hotWorkCompliant: boolean;
  connectedPowerKw: number;
  diversifiedLoadKva: number;
  threePhaseAmps400V: number;
  powerHeadroomKva: number;
  woodDustExtractionCfm: number;
  metalAndLaserFumeCfm: number;
  compressedAirCfm: number;
  hotWorkPartitionWallM: number;
  fireExtinguishersRequired: number;
  totalEquipmentCostEur: number;
  equipment: EquipmentLineItem[];
  safetyIssues: FacilitySafetyIssue[];
  facilityReadyForCertification: boolean;
}

// --- Laser Cutting Domain ---
export type LaserMaterialId = 'MILD_STEEL_4MM' | 'MILD_STEEL_6_35MM' | 'CAST_ACRYLIC_6MM';

export interface LaserPartSpec {
  partUid: string;
  buildingCode: string;
  name: string;
  material: LaserMaterialId;
  thicknessMm: number;
  widthMm: number;
  heightMm: number;
  perimeterMm: number;
  pierceCount: number;
  internalHolesCount: number;
  assistGas: 'O2' | 'N2' | 'COMPRESSED_AIR';
  purpose: string;
}

export interface LaserPlacedPart {
  part: LaserPartSpec;
  xMm: number;
  yMm: number;
  placedWidthMm: number;
  placedHeightMm: number;
  rotated: boolean;
}

export interface LaserNestedSheet {
  sheetIndex: number;
  sheetCode: string;
  material: LaserMaterialId;
  sheetWidthMm: number;
  sheetHeightMm: number;
  thicknessMm: number;
  parts: LaserPlacedPart[];
  utilizationPct: number;
  cutLengthM: number;
  pierceCount: number;
  estimatedCutTimeSec: number;
}

export interface LaserCutListResult {
  parts: LaserPartSpec[];
  sheets: LaserNestedSheet[];
  steelSheetsCount: number;
  acrylicSheetsCount: number;
  avgUtilizationPct: number;
  totalCutLengthM: number;
  totalLaserHours: number;
  estimatedMaterialCostEur: number;
}

// --- 1D Linear Cutting-Stock Domain (Welding & Machining) ---
export interface LinearCutPiece {
  pieceUid: string;
  buildingCode: string;
  assemblyName: string;
  profile: string;
  materialGrade: string;
  lengthMm: number;
  operation: 'WELDING' | 'MACHINING';
  toleranceMm: number;
  notes: string;
}

export interface LinearStockBar {
  barIndex: number;
  barCode: string;
  profile: string;
  materialGrade: string;
  stockLengthMm: number;
  cuts: Array<{ piece: LinearCutPiece; startMm: number; endMm: number }>;
  usedMm: number;
  offcutMm: number;
  utilizationPct: number;
}

export interface WeldmentSummary {
  weldmentCode: string;
  name: string;
  quantity: number;
  steelProfile: string;
  filletSizeMm: number;
  weldLengthMPerUnit: number;
  process: 'MIG_GMAW' | 'TIG_GTAW';
}

export interface WeldingCutListResult {
  weldments: WeldmentSummary[];
  pieces: LinearCutPiece[];
  stockBars: LinearStockBar[];
  totalBars6m: number;
  totalSteelWeightKg: number;
  totalWeldSeamM: number;
  migWireKg: number;
  shieldingGasLiters: number;
  shieldingGasCylinders50L: number;
  avgBarUtilizationPct: number;
  totalWeldingHours: number;
  estimatedMaterialCostEur: number;
}

export interface MachinedOperationSpec {
  partCode: string;
  name: string;
  quantity: number;
  machine: 'CNC_VMC_MILL' | 'ENGINE_LATHE';
  stockProfile: string;
  materialGrade: string;
  cutLengthMm: number;
  cuttingSpeedMMin: number; // Vc (m/min)
  recommendedRpm: number;
  toleranceSpec: string;
  cycleMinPerUnit: number;
}

export interface MachiningCutListResult {
  operations: MachinedOperationSpec[];
  pieces: LinearCutPiece[];
  stockBars: LinearStockBar[];
  totalBars3m: number;
  avgBarUtilizationPct: number;
  totalMachiningHours: number;
  estimatedMaterialCostEur: number;
}

export interface MultiProcessFabricationResult {
  laser: LaserCutListResult;
  welding: WeldingCutListResult;
  machining: MachiningCutListResult;
  facilityBom: MakerspaceInfrastructureBom;
  totalMetalAndAcrylicCostEur: number;
  totalAllShopHours: number;
  estimatedInHouseHardwareSavingsEur: number;
}
