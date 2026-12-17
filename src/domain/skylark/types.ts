export type SkylarkSeries = 'SKYLARK_200' | 'SKYLARK_250';
export type SpanCode = 'XXXS' | 'XS' | 'S' | 'M' | 'L';
export type RoofType = 'FLAT_1_80' | 'PITCHED_10' | 'GABLE_42';
export type SheetMaterial = 'SPRUCE_PLY_18' | 'OSB3_18';

export type WikiHouseDxfLayer =
  | 'DONOTCUT'
  | '0_SHEET_SPRUCEPLY_2440X1220X18'
  | '1_ANYTOOL_1MMDEEP_LABELS'
  | '2_ANYTOOL_1MMDEEP_SCREWMARKS'
  | '3_ANYTOOL_CUTTHROUGH_INSIDE'
  | '4_ANYTOOL_CUTTHROUGH_OUTSIDE'
  | '5_ANYTOOL_HALF_MILL_9MM_INSIDE';

export interface DxfLayerSpec {
  id: WikiHouseDxfLayer;
  aciColor: number;
  hexColor: string;
  shortLabel: string;
  operation: 'REFERENCE' | 'ENGRAVE' | 'DRILL_MARK' | 'INSIDE_PROFILE' | 'OUTSIDE_PROFILE' | 'POCKET';
  cutDepthMm: number;
  cutSide: 'NONE' | 'ON_LINE' | 'INSIDE' | 'OUTSIDE';
  recommendedTool: string;
  description: string;
}

export interface BuildingConfig {
  id: string;
  code: string;
  name: string;
  series: SkylarkSeries;
  spanCode: SpanCode;
  lengthBays: number; // 6..16 bays of 600 mm
  storeys: 1 | 2;
  wallHeightMm: 2100 | 2400 | 2700 | 3000;
  roofType: RoofType;
  sheetMaterial: SheetMaterial;
  windows600: number;
  windows1200: number;
  doors1200: number;
  plotPositionM: [number, number];
  rotationDeg: 0 | 90 | 180 | 270;
  accentColor: string;
}

export interface CommunityPlan {
  id: string;
  name: string;
  description: string;
  siteWidthM: number;
  siteDepthM: number;
  buildings: BuildingConfig[];
}

export interface ValidationIssue {
  severity: 'ERROR' | 'WARNING';
  buildingId: string;
  buildingCode: string;
  code: string;
  message: string;
}

export type BlockCategory =
  | 'WALL'
  | 'CORNER'
  | 'OPENING'
  | 'FLOOR'
  | 'ROOF'
  | 'GABLE'
  | 'CONNECTOR';

export interface BlockScheduleEntry {
  blockCode: string;
  category: BlockCategory;
  label: string;
  series: SkylarkSeries;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  quantity: number;
  partsPerBlock: number;
  bowtiesPerBlock: number;
  insulationVolumeM3PerBlock: number;
}

export interface BuildingBlockSchedule {
  buildingId: string;
  buildingCode: string;
  buildingName: string;
  series: SkylarkSeries;
  internalWidthMm: number;
  internalLengthMm: number;
  externalWidthMm: number;
  externalLengthMm: number;
  totalHeightMm: number;
  internalFloorAreaM2: number;
  totalBlocks: number;
  entries: BlockScheduleEntry[];
  validationIssues: ValidationIssue[];
}

export interface PartFeature {
  kind: 'SLOT' | 'DUCT_HOLE' | 'HALF_MILL_POCKET' | 'SCREW_MARK' | 'DOGBONE';
  layer: WikiHouseDxfLayer;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  depthMm: number;
  diameterMm?: number;
}

export interface FlatPartSpec {
  partUid: string;
  buildingId: string;
  buildingCode: string;
  blockCode: string;
  blockCategory: BlockCategory;
  partRole: string;
  label: string;
  widthMm: number;
  heightMm: number;
  thicknessMm: 18;
  grainLocked: boolean;
  material: SheetMaterial;
  features: PartFeature[];
  perimeterCutMm: number;
  insideCutMm: number;
  pocketAreaMm2: number;
  engraveChars: number;
  screwMarksCount: number;
}

export type NestingBatchMode = 'PER_BUILDING' | 'COMMUNITY_POOLED';

export interface NestingOptions {
  sheetWidthMm: number;
  sheetHeightMm: number;
  marginMm: number;
  bitDiameterMm: 9.5 | 12 | 12.5;
  partGapMm: number;
  batchMode: NestingBatchMode;
  feedRateMmMin: number;
  spindleRpm: number;
  passes: 1 | 2;
  spareSheetPercent: number;
}

export interface PlacedPart {
  part: FlatPartSpec;
  xMm: number;
  yMm: number;
  placedWidthMm: number;
  placedHeightMm: number;
  rotated: boolean;
}

export interface NestedSheet {
  sheetIndex: number;
  sheetCode: string;
  material: SheetMaterial;
  buildingScope: string;
  sheetWidthMm: number;
  sheetHeightMm: number;
  marginMm: number;
  parts: PlacedPart[];
  usedAreaMm2: number;
  wasteAreaMm2: number;
  utilizationPct: number;
  cutThroughMm: number;
  insideCutMm: number;
  pocketAreaMm2: number;
  labelCount: number;
  screwMarkCount: number;
  estimatedCutTimeSec: number;
}

export interface AncillaryBom {
  sheetsNet: number;
  spareSheets: number;
  totalSheetsToOrder: number;
  spruceSheetsNet: number;
  osb3SheetsNet: number;
  totalSheetWeightKg: number;
  estimatedSheetCostEur: number;
  insulationVolumeM3: number;
  insulationRollsCount: number;
  solePlateLinearM: number;
  holdDownBrackets: number;
  structuralScrewsCount: number;
  airtightTapeLinearM: number;
  membraneAreaM2: number;
  bowtieCount: number;
  totalCncHours: number;
  microfactoryShifts8h: number;
  embodiedCarbonSequesteredKg: number;
  manufacturingCarbonKg: number;
}

export interface BatchComparison {
  perBuildingSheets: number;
  pooledSheets: number;
  sheetsSavedByPooling: number;
  perBuildingUtilizationPct: number;
  pooledUtilizationPct: number;
}

export interface CommunityCutListResult {
  communityId: string;
  communityName: string;
  derivedAtIso: string;
  schedules: BuildingBlockSchedule[];
  allValidationIssues: ValidationIssue[];
  parts: FlatPartSpec[];
  sheets: NestedSheet[];
  totalSheets: number;
  averageUtilizationPct: number;
  totalWasteAreaM2: number;
  totalPartCount: number;
  totalBlockCount: number;
  bom: AncillaryBom;
  batchComparison: BatchComparison;
}
