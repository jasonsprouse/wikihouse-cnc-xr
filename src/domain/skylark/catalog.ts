import type {
  DxfLayerSpec,
  NestingOptions,
  SheetMaterial,
  SkylarkSeries,
  SpanCode,
  WikiHouseDxfLayer,
} from './types';

export const WIKIHOUSE_GRID_MM = 600;
export const WIKIHOUSE_TOLERANCE_MM = 0.25;
export const STANDARD_SHEET_WIDTH_MM = 2440;
export const STANDARD_SHEET_HEIGHT_MM = 1220;
export const STANDARD_SHEET_THICKNESS_MM = 18;
export const SPOILBOARD_PENETRATION_MM = 0.3;

export interface SkylarkSeriesSpec {
  series: SkylarkSeries;
  displayName: string;
  structuralDepthMm: number;
  perimeterOffsetMm: number;
  maxStoreys: 1 | 2;
  uValueWm2K: number;
  allowedSpans: SpanCode[];
  floorBlockDepthMm: number;
  roofBlockDepthMm: number;
  description: string;
}

export const SPAN_CLEAR_MM: Record<SpanCode, number> = {
  XXXS: 2400,
  XS: 3600,
  S: 4200,
  M: 4800,
  L: 5400,
};

export const SKYLARK_SERIES_SPECS: Record<SkylarkSeries, SkylarkSeriesSpec> = {
  SKYLARK_200: {
    series: 'SKYLARK_200',
    displayName: 'Skylark 200',
    structuralDepthMm: 200,
    perimeterOffsetMm: 268,
    maxStoreys: 1,
    uValueWm2K: 0.18,
    allowedSpans: ['XXXS', 'XS', 'S'],
    floorBlockDepthMm: 236,
    roofBlockDepthMm: 236,
    description:
      'Single-storey 200 mm insulated timber cassette chassis for studios, workshops, and compact homes.',
  },
  SKYLARK_250: {
    series: 'SKYLARK_250',
    displayName: 'Skylark 250',
    structuralDepthMm: 250,
    perimeterOffsetMm: 318,
    maxStoreys: 2,
    uValueWm2K: 0.14,
    allowedSpans: ['XS', 'S', 'M', 'L'],
    floorBlockDepthMm: 300,
    roofBlockDepthMm: 300,
    description:
      'Primary multi-storey 250 mm ultra-low-energy chassis with integrated Ø130 mm floor service zones and 32 mm wall service cavity.',
  },
};

export interface SheetMaterialSpec {
  id: SheetMaterial;
  name: string;
  grade: string;
  densityKgM3: number;
  sheetWeightKg: number;
  unitCostEur: number;
  sequesteredCo2KgPerSheet: number;
  textureHex: string;
}

export const SHEET_MATERIAL_SPECS: Record<SheetMaterial, SheetMaterialSpec> = {
  SPRUCE_PLY_18: {
    id: 'SPRUCE_PLY_18',
    name: '18 mm Structural Spruce Plywood',
    grade: 'EN 636-2 S (CE2+)',
    densityKgM3: 480,
    sheetWeightKg: 25.7,
    unitCostEur: 58,
    sequesteredCo2KgPerSheet: 43.2,
    textureHex: '#d7b27c',
  },
  OSB3_18: {
    id: 'OSB3_18',
    name: '18 mm Structural OSB3',
    grade: 'EN 300 OSB/3 Load-Bearing',
    densityKgM3: 620,
    sheetWeightKg: 33.2,
    unitCostEur: 36,
    sequesteredCo2KgPerSheet: 51.4,
    textureHex: '#c4965b',
  },
};

/**
 * Official WikiHouse Skylark 7-Layer DXF CAM Specification
 * Colors follow AutoCAD Color Index (ACI) conventions documented on wikihouse.cc
 */
export const WIKIHOUSE_DXF_LAYERS: DxfLayerSpec[] = [
  {
    id: 'DONOTCUT',
    aciColor: 7,
    hexColor: '#f8fafc',
    shortLabel: 'DO NOT CUT (Info)',
    operation: 'REFERENCE',
    cutDepthMm: 0,
    cutSide: 'NONE',
    recommendedTool: 'None (Suppress in CAM)',
    description: 'Sheet title block, community reference metadata, and assembly notes. Must never be machined.',
  },
  {
    id: '0_SHEET_SPRUCEPLY_2440X1220X18',
    aciColor: 1,
    hexColor: '#ef4444',
    shortLabel: 'Sheet Boundary (2440×1220)',
    operation: 'REFERENCE',
    cutDepthMm: 0,
    cutSide: 'NONE',
    recommendedTool: 'None (Workpiece Zero Reference)',
    description: 'Physical 2440 × 1220 × 18 mm sheet material envelope used to align X0/Y0 workpiece origin.',
  },
  {
    id: '1_ANYTOOL_1MMDEEP_LABELS',
    aciColor: 2,
    hexColor: '#eab308',
    shortLabel: 'Part Labels (1 mm)',
    operation: 'ENGRAVE',
    cutDepthMm: 1.0,
    cutSide: 'ON_LINE',
    recommendedTool: '60° V-Bit or Compression Tip',
    description: 'Traceable block/part ID engraving scribed 1 mm deep on-line for microfactory assembly.',
  },
  {
    id: '2_ANYTOOL_1MMDEEP_SCREWMARKS',
    aciColor: 30,
    hexColor: '#f97316',
    shortLabel: 'Screw / Alignment Marks (1 mm)',
    operation: 'DRILL_MARK',
    cutDepthMm: 1.0,
    cutSide: 'ON_LINE',
    recommendedTool: 'Compression Bit Plunge',
    description: '1 mm shallow indicator dimples locating sole-plate anchors, vapor-barrier datum, and screw centres.',
  },
  {
    id: '3_ANYTOOL_CUTTHROUGH_INSIDE',
    aciColor: 4,
    hexColor: '#06b6d4',
    shortLabel: 'Cut-Through Inside (18.3 mm)',
    operation: 'INSIDE_PROFILE',
    cutDepthMm: STANDARD_SHEET_THICKNESS_MM + SPOILBOARD_PENETRATION_MM,
    cutSide: 'INSIDE',
    recommendedTool: '9.5–12.5 mm Compression Spiral',
    description: 'Internal mortises, Ø130 mm MVHR duct holes, and bowtie slots with dog-bone reliefs. Cut INSIDE line before outside profile.',
  },
  {
    id: '4_ANYTOOL_CUTTHROUGH_OUTSIDE',
    aciColor: 5,
    hexColor: '#3b82f6',
    shortLabel: 'Cut-Through Outside (18.3 mm)',
    operation: 'OUTSIDE_PROFILE',
    cutDepthMm: STANDARD_SHEET_THICKNESS_MM + SPOILBOARD_PENETRATION_MM,
    cutSide: 'OUTSIDE',
    recommendedTool: '9.5–12.5 mm Compression Spiral',
    description: 'Outer component profiles with 0.25 mm joint clearance. Always run LAST to maintain vacuum hold-down.',
  },
  {
    id: '5_ANYTOOL_HALF_MILL_9MM_INSIDE',
    aciColor: 3,
    hexColor: '#22c55e',
    shortLabel: 'Half-Mill Pockets (9 mm)',
    operation: 'POCKET',
    cutDepthMm: 9.0,
    cutSide: 'INSIDE',
    recommendedTool: '9.5–12.5 mm Compression Spiral',
    description: 'Half-thickness 9 mm pocket rebates for recessed bowtie seats, flush service lids, and scarf joints.',
  },
];

export const DXF_LAYER_MAP: Record<WikiHouseDxfLayer, DxfLayerSpec> =
  WIKIHOUSE_DXF_LAYERS.reduce(
    (acc, layer) => {
      acc[layer.id] = layer;
      return acc;
    },
    {} as Record<WikiHouseDxfLayer, DxfLayerSpec>
  );

export const DEFAULT_NESTING_OPTIONS: NestingOptions = {
  sheetWidthMm: STANDARD_SHEET_WIDTH_MM,
  sheetHeightMm: STANDARD_SHEET_HEIGHT_MM,
  marginMm: 10,
  bitDiameterMm: 12,
  partGapMm: 4,
  batchMode: 'COMMUNITY_POOLED',
  feedRateMmMin: 10500,
  spindleRpm: 16000,
  passes: 1,
  spareSheetPercent: 5,
};
