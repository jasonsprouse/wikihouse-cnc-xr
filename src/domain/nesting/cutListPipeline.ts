import { SHEET_MATERIAL_SPECS } from '../skylark/catalog';
import {
  deriveBuildingBlockSchedule,
  expandBuildingToFlatParts,
} from '../skylark/blockDeriver';
import type {
  AncillaryBom,
  CommunityCutListResult,
  CommunityPlan,
  FlatPartSpec,
  NestedSheet,
  NestingOptions,
} from '../skylark/types';
import type { CutListScope } from '../robotics/types';
import { nestPartsOntoSheets } from './maxRectsNester';

function computeAncillaryBom(
  community: CommunityPlan,
  schedules: ReturnType<typeof deriveBuildingBlockSchedule>[],
  sheets: NestedSheet[],
  options: NestingOptions
): AncillaryBom {
  const sheetsNet = sheets.length;
  const spareSheets = Math.ceil(sheetsNet * (options.spareSheetPercent / 100));
  const totalSheetsToOrder = sheetsNet + spareSheets;

  const spruceSheetsNet = sheets.filter((s) => s.material === 'SPRUCE_PLY_18').length;
  const osb3SheetsNet = sheets.filter((s) => s.material === 'OSB3_18').length;

  const spruceSpec = SHEET_MATERIAL_SPECS.SPRUCE_PLY_18;
  const osbSpec = SHEET_MATERIAL_SPECS.OSB3_18;

  const spruceTotal = spruceSheetsNet + Math.ceil(spruceSheetsNet * (options.spareSheetPercent / 100));
  const osbTotal = osb3SheetsNet + Math.ceil(osb3SheetsNet * (options.spareSheetPercent / 100));

  const totalSheetWeightKg = Math.round(
    spruceTotal * spruceSpec.sheetWeightKg + osbTotal * osbSpec.sheetWeightKg
  );
  const estimatedSheetCostEur = Math.round(
    spruceTotal * spruceSpec.unitCostEur + osbTotal * osbSpec.unitCostEur
  );

  let insulationVolumeM3 = 0;
  let bowtieCount = 0;
  let solePlateLinearM = 0;
  let holdDownBrackets = 0;
  let membraneAreaM2 = 0;
  let airtightTapeLinearM = 0;

  for (let i = 0; i < schedules.length; i++) {
    const sched = schedules[i];
    const bldg = community.buildings[i];
    for (const entry of sched.entries) {
      if (entry.category === 'CONNECTOR') {
        bowtieCount += entry.quantity;
      } else {
        insulationVolumeM3 += entry.quantity * entry.insulationVolumeM3PerBlock;
      }
    }
    const perimM = (2 * (sched.externalWidthMm + sched.externalLengthMm)) / 1000;
    solePlateLinearM += perimM;
    holdDownBrackets += Math.ceil(perimM / 1.2) + 4;
    const roofAreaM2 = (sched.externalWidthMm * sched.externalLengthMm) / 1_000_000;
    const wallAreaM2 = perimM * (bldg.wallHeightMm / 1000) * bldg.storeys;
    membraneAreaM2 += roofAreaM2 * 1.2 + wallAreaM2 * 1.1;
    airtightTapeLinearM += sched.totalBlocks * 4.2;
  }

  // Standard 100 mm mineral wool / wood-fiber roll covers ~0.72 m3
  const insulationRollsCount = Math.ceil(insulationVolumeM3 / 0.72);
  // Structural screws for sole plates, ridge beams & hold-downs (chassis itself is bowtie-locked)
  const structuralScrewsCount = holdDownBrackets * 12 + Math.ceil(solePlateLinearM * 6);

  const totalSec = sheets.reduce((acc, s) => acc + s.estimatedCutTimeSec, 0);
  const totalCncHours = +(totalSec / 3600).toFixed(1);
  const microfactoryShifts8h = +(totalCncHours / 7.2).toFixed(1); // 7.2 productive hrs per 8h shift

  const embodiedCarbonSequesteredKg = Math.round(
    spruceSheetsNet * spruceSpec.sequesteredCo2KgPerSheet +
      osb3SheetsNet * osbSpec.sequesteredCo2KgPerSheet
  );
  // ~4.8 kg CO2e per CNC sheet (electricity + adhesive + local transport)
  const manufacturingCarbonKg = Math.round(totalSheetsToOrder * 4.8);

  return {
    sheetsNet,
    spareSheets,
    totalSheetsToOrder,
    spruceSheetsNet,
    osb3SheetsNet,
    totalSheetWeightKg,
    estimatedSheetCostEur,
    insulationVolumeM3: +insulationVolumeM3.toFixed(1),
    insulationRollsCount,
    solePlateLinearM: +solePlateLinearM.toFixed(1),
    holdDownBrackets,
    structuralScrewsCount,
    airtightTapeLinearM: Math.round(airtightTapeLinearM),
    membraneAreaM2: Math.round(membraneAreaM2),
    bowtieCount,
    totalCncHours,
    microfactoryShifts8h,
    embodiedCarbonSequesteredKg,
    manufacturingCarbonKg,
  };
}

function avgUtil(sheets: NestedSheet[]): number {
  if (sheets.length === 0) return 0;
  return +(
    sheets.reduce((sum, s) => sum + s.utilizationPct, 0) / sheets.length
  ).toFixed(1);
}

export function deriveCommunityCutList(
  community: CommunityPlan,
  options: NestingOptions,
  extraRobotParts?: FlatPartSpec[],
  scope: CutListScope = 'WIKIHOUSE_ONLY'
): CommunityCutListResult {
  const schedules = community.buildings.map((b) => deriveBuildingBlockSchedule(b));
  const allValidationIssues = schedules.flatMap((s) => s.validationIssues);

  const parts: FlatPartSpec[] = [];
  if (scope !== 'ROBOTS_ONLY') {
    for (let i = 0; i < community.buildings.length; i++) {
      parts.push(...expandBuildingToFlatParts(schedules[i], community.buildings[i]));
    }
  }
  if (extraRobotParts && extraRobotParts.length > 0 && scope !== 'WIKIHOUSE_ONLY') {
    parts.push(...extraRobotParts);
  }

  // Compute both Per-Building and Pooled nesting so planners immediately see material savings
  const perBuildingSheets = nestPartsOntoSheets(parts, {
    ...options,
    batchMode: 'PER_BUILDING',
  });
  const pooledSheets = nestPartsOntoSheets(parts, {
    ...options,
    batchMode: 'COMMUNITY_POOLED',
  });

  const activeSheets =
    options.batchMode === 'COMMUNITY_POOLED' ? pooledSheets : perBuildingSheets;

  const totalWasteAreaM2 = +(
    activeSheets.reduce((sum, s) => sum + s.wasteAreaMm2, 0) / 1_000_000
  ).toFixed(2);

  const totalBlockCount = schedules.reduce((sum, s) => sum + s.totalBlocks, 0);
  const bom = computeAncillaryBom(community, schedules, activeSheets, options);

  return {
    communityId: community.id,
    communityName: community.name,
    derivedAtIso: new Date().toISOString(),
    schedules,
    allValidationIssues,
    parts,
    sheets: activeSheets,
    totalSheets: activeSheets.length,
    averageUtilizationPct: avgUtil(activeSheets),
    totalWasteAreaM2,
    totalPartCount: parts.length,
    totalBlockCount,
    bom,
    batchComparison: {
      perBuildingSheets: perBuildingSheets.length,
      pooledSheets: pooledSheets.length,
      sheetsSavedByPooling: Math.max(0, perBuildingSheets.length - pooledSheets.length),
      perBuildingUtilizationPct: avgUtil(perBuildingSheets),
      pooledUtilizationPct: avgUtil(pooledSheets),
    },
  };
}
