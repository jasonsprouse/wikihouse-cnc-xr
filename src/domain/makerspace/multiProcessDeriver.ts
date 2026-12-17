import type { CommunityCutListResult, CommunityPlan } from '../skylark/types';
import {
  deriveRobotLaserParts,
  deriveRobotMachiningSpec,
  deriveRobotWeldingSpec,
} from '../robotics/robotDeriver';
import type { CutListScope, RobotFleetPlan } from '../robotics/types';
import { evaluateMakerspaceFacility } from './facilityEngine';
import type {
  LaserCutListResult,
  LaserMaterialId,
  LaserNestedSheet,
  LaserPartSpec,
  LaserPlacedPart,
  LinearCutPiece,
  LinearStockBar,
  MachinedOperationSpec,
  MachiningCutListResult,
  MakerspaceFacilityConfig,
  MultiProcessFabricationResult,
  WeldingCutListResult,
  WeldmentSummary,
} from './types';

// ============================================================================
// 1. 1D FIRST-FIT DECREASING CUTTING-STOCK OPTIMIZER (Steel Tube & Bar Stock)
// ============================================================================
export function packLinearStock1D(
  pieces: LinearCutPiece[],
  stockLengthMm: number,
  sawKerfMm = 3,
  codePrefix = 'BAR'
): LinearStockBar[] {
  // Group by profile + material grade so every bar has uniform stock
  const groups = new Map<string, LinearCutPiece[]>();
  for (const piece of pieces) {
    const key = `${piece.profile}__${piece.materialGrade}`;
    const arr = groups.get(key) ?? [];
    arr.push(piece);
    groups.set(key, arr);
  }

  const allBars: LinearStockBar[] = [];
  let barCounter = 1;

  for (const groupPieces of groups.values()) {
    const sorted = [...groupPieces].sort((a, b) => b.lengthMm - a.lengthMm);
    const openBars: Array<{
      profile: string;
      materialGrade: string;
      cursorMm: number;
      cuts: Array<{ piece: LinearCutPiece; startMm: number; endMm: number }>;
    }> = [];

    for (const piece of sorted) {
      const clampedLen = Math.min(stockLengthMm, Math.max(20, Math.round(piece.lengthMm)));
      let placed = false;

      for (const bar of openBars) {
        const kerfNeeded = bar.cuts.length > 0 ? sawKerfMm : 0;
        if (bar.cursorMm + kerfNeeded + clampedLen <= stockLengthMm) {
          const startMm = bar.cursorMm + kerfNeeded;
          const endMm = startMm + clampedLen;
          bar.cuts.push({ piece, startMm, endMm });
          bar.cursorMm = endMm;
          placed = true;
          break;
        }
      }

      if (!placed) {
        openBars.push({
          profile: piece.profile,
          materialGrade: piece.materialGrade,
          cursorMm: clampedLen,
          cuts: [{ piece, startMm: 0, endMm: clampedLen }],
        });
      }
    }

    for (const bar of openBars) {
      const usedMm = bar.cuts.reduce((s, c) => s + (c.endMm - c.startMm), 0);
      const offcutMm = Math.max(0, stockLengthMm - bar.cursorMm);
      allBars.push({
        barIndex: barCounter - 1,
        barCode: `${codePrefix}-${String(barCounter).padStart(3, '0')}`,
        profile: bar.profile,
        materialGrade: bar.materialGrade,
        stockLengthMm,
        cuts: bar.cuts,
        usedMm,
        offcutMm,
        utilizationPct: +((usedMm / stockLengthMm) * 100).toFixed(1),
      });
      barCounter++;
    }
  }

  return allBars;
}

// ============================================================================
// 2. 2D LASER CUTTER SHEET NESTING (Mild Steel 4 mm & Cast Acrylic 6 mm)
// ============================================================================
interface Rect2D {
  x: number;
  y: number;
  w: number;
  h: number;
}

function nestLaserMaterial(
  parts: LaserPartSpec[],
  material: LaserMaterialId,
  sheetWidthMm: number,
  sheetHeightMm: number,
  thicknessMm: number,
  startIndex: number
): LaserNestedSheet[] {
  const margin = 12;
  const gap = 5; // Laser kerf (~0.2 mm) + heat-affected bridge spacing (5 mm)
  const usableW = sheetWidthMm - 2 * margin;
  const usableH = sheetHeightMm - 2 * margin;

  const sorted = [...parts].sort(
    (a, b) => b.widthMm * b.heightMm - a.widthMm * a.heightMm
  );

  // Clean shelf/skyline bin-packing for dense metal/acrylic laser parts (fast & zero overlap)
  const bins: Array<{
    shelves: Array<{ y: number; h: number; xCursor: number }>;
    placed: LaserPlacedPart[];
  }> = [];

  for (const part of sorted) {
    let didPlace = false;
    const w0 = part.widthMm;
    const h0 = part.heightMm;

    for (const bin of bins) {
      for (const shelf of bin.shelves) {
        if (h0 <= shelf.h && shelf.xCursor + w0 <= margin + usableW) {
          bin.placed.push({
            part,
            xMm: shelf.xCursor,
            yMm: shelf.y,
            placedWidthMm: w0,
            placedHeightMm: h0,
            rotated: false,
          });
          shelf.xCursor += w0 + gap;
          didPlace = true;
          break;
        }
        if (w0 <= shelf.h && shelf.xCursor + h0 <= margin + usableW) {
          bin.placed.push({
            part,
            xMm: shelf.xCursor,
            yMm: shelf.y,
            placedWidthMm: h0,
            placedHeightMm: w0,
            rotated: true,
          });
          shelf.xCursor += h0 + gap;
          didPlace = true;
          break;
        }
      }
      if (didPlace) break;

      // Open a new shelf in existing bin
      const nextY =
        bin.shelves.length === 0
          ? margin
          : bin.shelves[bin.shelves.length - 1].y +
            bin.shelves[bin.shelves.length - 1].h +
            gap;
      const minH = Math.min(w0, h0);
      const maxW = Math.max(w0, h0);
      if (nextY + minH <= margin + usableH && maxW <= usableW) {
        const rotated = h0 > w0;
        const pw = rotated ? h0 : w0;
        const ph = rotated ? w0 : h0;
        bin.shelves.push({ y: nextY, h: ph, xCursor: margin + pw + gap });
        bin.placed.push({
          part,
          xMm: margin,
          yMm: nextY,
          placedWidthMm: pw,
          placedHeightMm: ph,
          rotated,
        });
        didPlace = true;
        break;
      }
    }

    if (!didPlace) {
      const rotated = h0 > w0 && h0 <= usableW;
      const pw = rotated ? h0 : w0;
      const ph = rotated ? w0 : h0;
      bins.push({
        shelves: [{ y: margin, h: ph, xCursor: margin + pw + gap }],
        placed: [
          {
            part,
            xMm: margin,
            yMm: margin,
            placedWidthMm: pw,
            placedHeightMm: ph,
            rotated,
          },
        ],
      });
    }
  }

  const sheetArea = sheetWidthMm * sheetHeightMm;
  const cutSpeedMmMin =
    material === 'MILD_STEEL_4MM'
      ? 3200
      : material === 'MILD_STEEL_6_35MM'
        ? 2100
        : 1200; // 3kW Fiber O2 (4mm / 6.35mm) vs 150W CO2 Acrylic
  const tag =
    material === 'MILD_STEEL_4MM'
      ? 'STL4'
      : material === 'MILD_STEEL_6_35MM'
        ? 'STL6'
        : 'ACR6';

  return bins.map((bin, idx) => {
    const usedArea = bin.placed.reduce(
      (s, p) => s + p.placedWidthMm * p.placedHeightMm,
      0
    );
    const cutLenMm = bin.placed.reduce((s, p) => s + p.part.perimeterMm, 0);
    const pierceCount = bin.placed.reduce((s, p) => s + p.part.pierceCount, 0);
    const estSec = Math.round((cutLenMm / cutSpeedMmMin) * 60 + pierceCount * 0.65 + 45);
    const rectCheck: Rect2D = { x: 0, y: 0, w: sheetWidthMm, h: sheetHeightMm };

    return {
      sheetIndex: startIndex + idx,
      sheetCode: `LSR-${String(startIndex + idx + 1).padStart(2, '0')}-${tag}`,
      material,
      sheetWidthMm: rectCheck.w,
      sheetHeightMm: rectCheck.h,
      thicknessMm,
      parts: bin.placed,
      utilizationPct: +((usedArea / sheetArea) * 100).toFixed(1),
      cutLengthM: +(cutLenMm / 1000).toFixed(1),
      pierceCount,
      estimatedCutTimeSec: estSec,
    };
  });
}

// ============================================================================
// 3. GENERATE MULTI-PROCESS CUT LISTS FROM ACTIVE WIKIHOUSE COMMUNITY
// ============================================================================
export function deriveLaserCutList(
  community: CommunityPlan,
  woodCutList: CommunityCutListResult,
  robotFleet?: RobotFleetPlan,
  scope: CutListScope = robotFleet ? 'COMBINED' : 'WIKIHOUSE_ONLY'
): LaserCutListResult {
  const parts: LaserPartSpec[] = [];

  if (scope !== 'ROBOTS_ONLY') {
  // 1) 4 mm Mild Steel Hold-Down Anchor Bracket Blanks (replaces purchased Rothoblaas brackets!)
  for (let i = 0; i < woodCutList.schedules.length; i++) {
    const sched = woodCutList.schedules[i];
    const bldg = community.buildings[i];
    const perimM = (2 * (sched.externalWidthMm + sched.externalLengthMm)) / 1000;
    const bracketCount = Math.ceil(perimM / 1.2) + 4;

    for (let k = 1; k <= bracketCount; k++) {
      parts.push({
        partUid: `${bldg.code}-HD-${String(k).padStart(2, '0')}`,
        buildingCode: bldg.code,
        name: 'Hold-Down Bracket Blank (4 mm S275)',
        material: 'MILD_STEEL_4MM',
        thicknessMm: 4,
        widthMm: 180,
        heightMm: 95,
        perimeterMm: 550 + 6 * 38,
        pierceCount: 7,
        internalHolesCount: 6,
        assistGas: 'O2',
        purpose: 'Sole-plate to Skylark wall hold-down anchor (bent/welded in Welding Bay)',
      });
    }

    // 2) 42° Gable Ridge Splice Gusset Plates (for Gable buildings)
    if (bldg.roofType === 'GABLE_42') {
      const ridgeCount = bldg.lengthBays + 1;
      for (let r = 1; r <= ridgeCount; r++) {
        parts.push({
          partUid: `${bldg.code}-RDG-${String(r).padStart(2, '0')}`,
          buildingCode: bldg.code,
          name: '42° Ridge Beam Splice Gusset (4 mm S275)',
          material: 'MILD_STEEL_4MM',
          thicknessMm: 4,
          widthMm: 340,
          heightMm: 170,
          perimeterMm: 1020 + 8 * 38,
          pierceCount: 9,
          internalHolesCount: 8,
          assistGas: 'O2',
          purpose: 'Structural steel apex tie plate across 42° gable roof cassettes',
        });
      }
    }

    // 3) Ø130 mm MVHR Floor Ventilation Grilles (Skylark 250 floor ducts)
    if (bldg.series === 'SKYLARK_250') {
      const grilleCount = Math.max(4, Math.ceil(bldg.lengthBays * 0.75) * bldg.storeys);
      for (let g = 1; g <= grilleCount; g++) {
        parts.push({
          partUid: `${bldg.code}-MVHR-${String(g).padStart(2, '0')}`,
          buildingCode: bldg.code,
          name: 'Ø130 mm MVHR Duct Floor Grille (4 mm S275)',
          material: 'MILD_STEEL_4MM',
          thicknessMm: 4,
          widthMm: 180,
          heightMm: 180,
          perimeterMm: 720 + 12 * 45,
          pierceCount: 13,
          internalHolesCount: 12,
          assistGas: 'N2',
          purpose: 'Laser-perforated grille cover for Skylark 250 Ø130 mm floor service ports',
        });
      }
    }

    // 4) 6 mm Cast Acrylic QA Go/No-Go Bowtie Gauges & Router Templates (CO2 Laser)
    for (let qa = 1; qa <= 2; qa++) {
      parts.push({
        partUid: `${bldg.code}-GAUGE-${qa}`,
        buildingCode: bldg.code,
        name: '18.25 mm ±0.25 Bowtie Go/No-Go QA Gauge (6 mm Acrylic)',
        material: 'CAST_ACRYLIC_6MM',
        thicknessMm: 6,
        widthMm: 220,
        heightMm: 85,
        perimeterMm: 680,
        pierceCount: 3,
        internalHolesCount: 2,
        assistGas: 'COMPRESSED_AIR',
        purpose: 'Rapid floor QA check for CNC-cut WikiHouse bowtie mortise slots',
      });
    }

    // Glazing packer / window trim alignment stencil (6 mm Acrylic)
    const stencilCount = Math.max(1, bldg.windows1200 + bldg.doors1200);
    for (let st = 1; st <= stencilCount; st++) {
      parts.push({
        partUid: `${bldg.code}-STCL-${String(st).padStart(2, '0')}`,
        buildingCode: bldg.code,
        name: 'Window/Door Glazing Trim Jig (6 mm Acrylic)',
        material: 'CAST_ACRYLIC_6MM',
        thicknessMm: 6,
        widthMm: 280,
        heightMm: 140,
        perimeterMm: 940,
        pierceCount: 4,
        internalHolesCount: 3,
        assistGas: 'COMPRESSED_AIR',
        purpose: 'Opening reveal spacer & flashing bend gauge',
      });
    }
  }
  }

  if (robotFleet && scope !== 'WIKIHOUSE_ONLY') {
    parts.push(...deriveRobotLaserParts(robotFleet));
  }

  const steelParts = parts.filter((p) => p.material === 'MILD_STEEL_4MM');
  const steel6Parts = parts.filter((p) => p.material === 'MILD_STEEL_6_35MM');
  const acrylicParts = parts.filter((p) => p.material === 'CAST_ACRYLIC_6MM');

  const steelSheets = nestLaserMaterial(steelParts, 'MILD_STEEL_4MM', 2500, 1250, 4, 0);
  const steel6Sheets = nestLaserMaterial(
    steel6Parts,
    'MILD_STEEL_6_35MM',
    2500,
    1250,
    6.35,
    steelSheets.length
  );
  const acrylicSheets = nestLaserMaterial(
    acrylicParts,
    'CAST_ACRYLIC_6MM',
    1200,
    900,
    6,
    steelSheets.length + steel6Sheets.length
  );

  const sheets = [...steelSheets, ...steel6Sheets, ...acrylicSheets];
  const avgUtilizationPct =
    sheets.length > 0
      ? +(sheets.reduce((s, sh) => s + sh.utilizationPct, 0) / sheets.length).toFixed(1)
      : 0;
  const totalCutLengthM = +sheets.reduce((s, sh) => s + sh.cutLengthM, 0).toFixed(1);
  const totalLaserHours = +(
    sheets.reduce((s, sh) => s + sh.estimatedCutTimeSec, 0) / 3600
  ).toFixed(2);

  // €115 per 2500x1250x4 mm S275 steel sheet, €165 per 6.35 mm (1/4") plate, €54 per 1200x900x6 mm cast acrylic sheet
  const estimatedMaterialCostEur =
    steelSheets.length * 115 + steel6Sheets.length * 165 + acrylicSheets.length * 54;

  return {
    parts,
    sheets,
    steelSheetsCount: steelSheets.length + steel6Sheets.length,
    acrylicSheetsCount: acrylicSheets.length,
    avgUtilizationPct,
    totalCutLengthM,
    totalLaserHours,
    estimatedMaterialCostEur,
  };
}

export function deriveWeldingCutList(
  community: CommunityPlan,
  woodCutList: CommunityCutListResult,
  robotFleet?: RobotFleetPlan,
  scope: CutListScope = robotFleet ? 'COMBINED' : 'WIKIHOUSE_ONLY'
): WeldingCutListResult {
  const pieces: LinearCutPiece[] = [];
  const weldments: WeldmentSummary[] = [];

  let totalFoundationSkids = 0;
  let totalStairStringers = 0;
  let totalBracketGussets = 0;

  if (scope !== 'ROBOTS_ONLY') {
  for (let i = 0; i < woodCutList.schedules.length; i++) {
    const sched = woodCutList.schedules[i];
    const bldg = community.buildings[i];

    // 1) Steel Foundation Spreader Skids (80x80x4 SHS) spanning across helical piles
    const skidCount = Math.ceil(sched.externalLengthMm / 2400) + 1;
    totalFoundationSkids += skidCount;
    for (let s = 1; s <= skidCount; s++) {
      pieces.push({
        pieceUid: `${bldg.code}-SKID-${String(s).padStart(2, '0')}`,
        buildingCode: bldg.code,
        assemblyName: 'Foundation Pile Spreader Skid',
        profile: 'SHS 80×80×4 mm',
        materialGrade: 'S355J2H Structural Steel',
        lengthMm: Math.min(5800, sched.externalWidthMm),
        operation: 'WELDING',
        toleranceMm: 1.5,
        notes: 'Full perimeter seal weld + hot-dip galvanize / zinc primer',
      });
    }

    // 2) Welded Hold-Down Gusset Stiffeners (50x6 Flat Bar) paired with laser blanks
    const perimM = (2 * (sched.externalWidthMm + sched.externalLengthMm)) / 1000;
    const gussetQty = Math.ceil(perimM / 1.2) + 4;
    totalBracketGussets += gussetQty;
    for (let g = 1; g <= gussetQty; g++) {
      pieces.push({
        pieceUid: `${bldg.code}-GUS-${String(g).padStart(2, '0')}`,
        buildingCode: bldg.code,
        assemblyName: 'Hold-Down Angle Weldment',
        profile: 'FLAT 50×6 mm',
        materialGrade: 'S275JR Mild Steel',
        lengthMm: 145,
        operation: 'WELDING',
        toleranceMm: 1.0,
        notes: '6 mm fillet MIG weld to laser-cut hold-down bracket blank',
      });
    }

    // 3) Steel Stair Stringers (150x50x5 PFC) for every 2-storey Skylark 250 home
    if (bldg.storeys === 2) {
      totalStairStringers += 2;
      for (const side of ['L', 'R'] as const) {
        pieces.push({
          pieceUid: `${bldg.code}-STR-${side}`,
          buildingCode: bldg.code,
          assemblyName: '2-Storey Stair Stringer Frame',
          profile: 'PFC 150×50×5 mm',
          materialGrade: 'S275JR Mild Steel',
          lengthMm: 3650,
          operation: 'WELDING',
          toleranceMm: 1.0,
          notes: '40° mitered stair stringer with welded plywood tread cleats',
        });
      }
    }
  }

  // 4) Microfactory Welded Cassette Assembly Tables (2 heavy jig tables shared by community)
  const jigFrameLengths = [2600, 2600, 1400, 1400, 820, 820, 820, 820];
  for (let t = 1; t <= 2; t++) {
    jigFrameLengths.forEach((len, idx) => {
      pieces.push({
        pieceUid: `SHOP-JIG${t}-${idx + 1}`,
        buildingCode: 'SHOP',
        assemblyName: 'WikiHouse Cassette Assembly Table',
        profile: 'SHS 50×50×3 mm',
        materialGrade: 'S235JR Mild Steel',
        lengthMm: len,
        operation: 'WELDING',
        toleranceMm: 0.8,
        notes: 'Square-jig welded table for off-site Skylark cassette assembly & insulation',
      });
    });
  }

  weldments.push(
    {
      weldmentCode: 'WLD-SKID-80',
      name: 'Foundation Spreader Skid Beams',
      quantity: totalFoundationSkids,
      steelProfile: 'SHS 80×80×4 mm',
      filletSizeMm: 6,
      weldLengthMPerUnit: 1.4,
      process: 'MIG_GMAW',
    },
    {
      weldmentCode: 'WLD-HD-BRK',
      name: 'Gusseted Chassis Hold-Down Brackets',
      quantity: totalBracketGussets,
      steelProfile: '4 mm Plate + 50×6 Flat',
      filletSizeMm: 6,
      weldLengthMPerUnit: 0.32,
      process: 'MIG_GMAW',
    },
    {
      weldmentCode: 'WLD-JIG-TBL',
      name: 'Microfactory Cassette Assembly Jig Tables',
      quantity: 2,
      steelProfile: 'SHS 50×50×3 mm',
      filletSizeMm: 5,
      weldLengthMPerUnit: 4.8,
      process: 'MIG_GMAW',
    }
  );

  if (totalStairStringers > 0) {
    weldments.push({
      weldmentCode: 'WLD-STAIR-2F',
      name: '2-Storey Steel Stair Stringer Frames',
      quantity: totalStairStringers,
      steelProfile: 'PFC 150×50×5 mm',
      filletSizeMm: 6,
      weldLengthMPerUnit: 3.4,
      process: 'MIG_GMAW',
    });
  }
  }

  if (robotFleet && scope !== 'WIKIHOUSE_ONLY') {
    const rbtWeld = deriveRobotWeldingSpec(robotFleet);
    weldments.push(...rbtWeld.weldments);
    pieces.push(...rbtWeld.pieces);
  }

  const stockBars = packLinearStock1D(pieces, 6000, 3, 'STL');
  const totalWeldSeamM = +weldments
    .reduce((s, w) => s + w.quantity * w.weldLengthMPerUnit, 0)
    .toFixed(1);

  // 6 mm fillet consumes ~0.16 kg ER70S-6 wire per meter (incl. 12% spatter/stub loss)
  const migWireKg = +(totalWeldSeamM * 0.16).toFixed(1);
  // Arc travel ~0.28 m/min + fit-up/grinding factor 3.2x -> gas flow 15 L/min during arc time
  const arcMinutes = totalWeldSeamM / 0.28;
  const shieldingGasLiters = Math.round(arcMinutes * 15 * 1.15);
  const shieldingGasCylinders50L = Math.max(1, Math.ceil(shieldingGasLiters / 9500)); // 50L @ 200 bar ≈ 9500 L gas
  const totalWeldingHours = +((arcMinutes * 3.2) / 60).toFixed(1);

  // Approx kg per 6 m stock bar by profile
  const barWeightKg = (profile: string): number => {
    if (profile.includes('80×80')) return 57;
    if (profile.includes('150×50')) return 98;
    if (profile.includes('50×50')) return 27;
    if (
      profile.includes('12 mm') ||
      profile.includes('#4') ||
      profile.includes('A706') ||
      profile.toLowerCase().includes('rebar')
    ) {
      return 5.96; // #4 (12 mm) ASTM A706 rebar: 0.994 kg/m × 6 m = 5.96 kg
    }
    return 14.2; // 50x6 flat bar
  };

  const totalSteelWeightKg = Math.round(
    stockBars.reduce((sum, b) => sum + barWeightKg(b.profile), 0)
  );
  const avgBarUtilizationPct =
    stockBars.length > 0
      ? +(
          stockBars.reduce((s, b) => s + b.utilizationPct, 0) / stockBars.length
        ).toFixed(1)
      : 0;

  // ~€1.85/kg structural steel + €6.5/kg MIG wire + €65/gas refill
  const estimatedMaterialCostEur = Math.round(
    totalSteelWeightKg * 1.85 + migWireKg * 6.5 + shieldingGasCylinders50L * 65
  );

  return {
    weldments,
    pieces,
    stockBars,
    totalBars6m: stockBars.length,
    totalSteelWeightKg,
    totalWeldSeamM,
    migWireKg,
    shieldingGasLiters,
    shieldingGasCylinders50L,
    avgBarUtilizationPct,
    totalWeldingHours,
    estimatedMaterialCostEur,
  };
}

export function deriveMachiningCutList(
  community: CommunityPlan,
  woodCutList: CommunityCutListResult,
  robotFleet?: RobotFleetPlan,
  scope: CutListScope = robotFleet ? 'COMBINED' : 'WIKIHOUSE_ONLY'
): MachiningCutListResult {
  const pieces: LinearCutPiece[] = [];
  const operations: MachinedOperationSpec[] = [];

  // Metric RPM formula: RPM = (Vc * 1000) / (pi * diameterMm)
  const rpm = (vcMMin: number, diaMm: number) =>
    Math.round((vcMMin * 1000) / (Math.PI * diaMm));

  if (scope !== 'ROBOTS_ONLY') {
  const totalHoldDowns = woodCutList.bom.holdDownBrackets;
  const totalGables = community.buildings.filter((b) => b.roofType === 'GABLE_42').length;
  const totalDoorsAndWins = community.buildings.reduce(
    (s, b) => s + b.doors1200 + b.windows1200,
    0
  );

  const bushingQty = totalHoldDowns;
  const dowelQty = community.buildings.length * 12 + totalGables * 8;
  const camClampQty = 16; // Reusable CNC vacuum table edge stops & assembly cam clamps
  const hingePinQty = Math.max(8, totalDoorsAndWins * 2);

  operations.push(
    {
      partCode: 'MCH-BUSH-40',
      name: 'Foundation Anchor Bushings (Turned & Bored Ø20)',
      quantity: bushingQty,
      machine: 'ENGINE_LATHE',
      stockProfile: 'Ø40 mm Round Bar',
      materialGrade: '4140 Alloy Steel',
      cutLengthMm: 42,
      cuttingSpeedMMin: 110,
      recommendedRpm: rpm(110, 40),
      toleranceSpec: 'Ø20.00 H7 (±0.02 mm)',
      cycleMinPerUnit: 3.5,
    },
    {
      partCode: 'MCH-DWL-20',
      name: 'Precision Sole-Plate & Ridge Alignment Dowels',
      quantity: dowelQty,
      machine: 'ENGINE_LATHE',
      stockProfile: 'Ø20 mm Round Bar',
      materialGrade: 'EN24 / 4340 Steel',
      cutLengthMm: 85,
      cuttingSpeedMMin: 95,
      recommendedRpm: rpm(95, 20),
      toleranceSpec: 'Ø19.95 ±0.05 mm',
      cycleMinPerUnit: 2.2,
    },
    {
      partCode: 'MCH-CAM-6061',
      name: 'CNC Spoilboard Edge-Stop & Cassette Cam Clamps',
      quantity: camClampQty,
      machine: 'CNC_VMC_MILL',
      stockProfile: '50×25 mm Flat Billet',
      materialGrade: '6061-T6 Aluminum',
      cutLengthMm: 110,
      cuttingSpeedMMin: 240,
      recommendedRpm: rpm(240, 12), // 12 mm carbide endmill
      toleranceSpec: '±0.05 mm',
      cycleMinPerUnit: 6.5,
    },
    {
      partCode: 'MCH-PIN-304',
      name: 'Stainless Opening Hardware & Tie-Rod Clevis Pins',
      quantity: hingePinQty,
      machine: 'ENGINE_LATHE',
      stockProfile: 'Ø16 mm Round Bar',
      materialGrade: '304 Stainless Steel',
      cutLengthMm: 65,
      cuttingSpeedMMin: 70,
      recommendedRpm: rpm(70, 16),
      toleranceSpec: 'Ø15.90 ±0.05 mm',
      cycleMinPerUnit: 2.8,
    }
  );

  for (const op of operations) {
    for (let i = 1; i <= op.quantity; i++) {
      pieces.push({
        pieceUid: `${op.partCode}-${String(i).padStart(3, '0')}`,
        buildingCode: op.partCode === 'MCH-CAM-6061' ? 'SHOP' : 'COMM',
        assemblyName: op.name,
        profile: op.stockProfile,
        materialGrade: op.materialGrade,
        lengthMm: op.cutLengthMm,
        operation: 'MACHINING',
        toleranceMm: 0.05,
        notes: `${op.machine} @ ${op.recommendedRpm} RPM (${op.toleranceSpec})`,
      });
    }
  }
  }

  if (robotFleet && scope !== 'WIKIHOUSE_ONLY') {
    const rbtMach = deriveRobotMachiningSpec(robotFleet);
    operations.push(...rbtMach.operations);
    pieces.push(...rbtMach.pieces);
  }

  const stockBars = packLinearStock1D(pieces, 3000, 3, 'BAR');
  const avgBarUtilizationPct =
    stockBars.length > 0
      ? +(
          stockBars.reduce((s, b) => s + b.utilizationPct, 0) / stockBars.length
        ).toFixed(1)
      : 0;

  const totalMachiningHours = +(
    operations.reduce((s, o) => s + o.quantity * o.cycleMinPerUnit, 0) / 60
  ).toFixed(1);

  const estimatedMaterialCostEur = stockBars.length * 46;

  return {
    operations,
    pieces,
    stockBars,
    totalBars3m: stockBars.length,
    avgBarUtilizationPct,
    totalMachiningHours,
    estimatedMaterialCostEur,
  };
}

/**
 * Generates an authentic R12 ASCII DXF for any Laser Cut List nested sheet
 * with dedicated 0_SHEET_BOUNDARY, 1_LASER_ETCH_UID, and 2_LASER_CUT_OUTSIDE layers.
 */
export function generateLaserSheetDxf(sheet: LaserNestedSheet, communityName: string): string {
  const lines: string[] = [
    '0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC',
    '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LAYER', '70', '3',
    '0', 'LAYER', '2', '0_SHEET_BOUNDARY', '70', '0', '62', '1', '6', 'CONTINUOUS',
    '0', 'LAYER', '2', '1_LASER_ETCH_UID', '70', '0', '62', '2', '6', 'CONTINUOUS',
    '0', 'LAYER', '2', '2_LASER_CUT_OUTSIDE', '70', '0', '62', '4', '6', 'CONTINUOUS',
    '0', 'ENDTAB', '0', 'ENDSEC',
    '0', 'SECTION', '2', 'ENTITIES',
    '0', 'TEXT', '8', '1_LASER_ETCH_UID', '10', '0.00', '20', (sheet.sheetHeightMm + 30).toFixed(2), '30', '0.0', '40', '20.00',
    '1', `WIKIHOUSE MAKERSPACE LASER | ${communityName} | ${sheet.sheetCode} | ${sheet.material} (${sheet.thicknessMm}MM)`,
  ];

  const addRect = (layer: string, x: number, y: number, w: number, h: number) => {
    lines.push(
      '0', 'POLYLINE', '8', layer, '66', '1', '70', '1',
      '0', 'VERTEX', '8', layer, '10', x.toFixed(2), '20', y.toFixed(2), '30', '0.0',
      '0', 'VERTEX', '8', layer, '10', (x + w).toFixed(2), '20', y.toFixed(2), '30', '0.0',
      '0', 'VERTEX', '8', layer, '10', (x + w).toFixed(2), '20', (y + h).toFixed(2), '30', '0.0',
      '0', 'VERTEX', '8', layer, '10', x.toFixed(2), '20', (y + h).toFixed(2), '30', '0.0',
      '0', 'SEQEND'
    );
  };

  addRect('0_SHEET_BOUNDARY', 0, 0, sheet.sheetWidthMm, sheet.sheetHeightMm);
  for (const placed of sheet.parts) {
    addRect('2_LASER_CUT_OUTSIDE', placed.xMm, placed.yMm, placed.placedWidthMm, placed.placedHeightMm);
    lines.push(
      '0', 'TEXT', '8', '1_LASER_ETCH_UID',
      '10', (placed.xMm + 8).toFixed(2),
      '20', (placed.yMm + placed.placedHeightMm * 0.45).toFixed(2),
      '30', '0.0', '40', '10.00',
      '1', placed.part.partUid
    );
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\n') + '\n';
}

export function exportMultiProcessTravelerCsv(
  fab: MultiProcessFabricationResult
): string {
  const rows: string[] = [
    'Shop_Bay,Stock_Code,Material_Grade,Part_UID,Assembly_Name,Length_Or_W_mm,Height_mm,Tolerance_Spec',
  ];

  for (const sh of fab.laser.sheets) {
    for (const p of sh.parts) {
      rows.push(
        `LASER,${sh.sheetCode},${sh.material},${p.part.partUid},"${p.part.name}",${p.placedWidthMm},${p.placedHeightMm},+-0.15mm`
      );
    }
  }
  for (const bar of fab.welding.stockBars) {
    for (const c of bar.cuts) {
      rows.push(
        `WELDING,${bar.barCode},"${bar.profile} ${bar.materialGrade}",${c.piece.pieceUid},"${c.piece.assemblyName}",${c.piece.lengthMm},0,+-${c.piece.toleranceMm}mm`
      );
    }
  }
  for (const bar of fab.machining.stockBars) {
    for (const c of bar.cuts) {
      rows.push(
        `MACHINING,${bar.barCode},"${bar.profile} ${bar.materialGrade}",${c.piece.pieceUid},"${c.piece.assemblyName}",${c.piece.lengthMm},0,+-${c.piece.toleranceMm}mm`
      );
    }
  }

  return rows.join('\n') + '\n';
}

export function deriveMultiProcessFabrication(
  community: CommunityPlan,
  woodCutList: CommunityCutListResult,
  facilityConfig: MakerspaceFacilityConfig,
  robotFleet?: RobotFleetPlan,
  scope: CutListScope = robotFleet ? 'COMBINED' : 'WIKIHOUSE_ONLY'
): MultiProcessFabricationResult {
  const laser = deriveLaserCutList(community, woodCutList, robotFleet, scope);
  const welding = deriveWeldingCutList(community, woodCutList, robotFleet, scope);
  const machining = deriveMachiningCutList(community, woodCutList, robotFleet, scope);
  const facilityBom = evaluateMakerspaceFacility(facilityConfig);

  const totalMetalAndAcrylicCostEur =
    laser.estimatedMaterialCostEur +
    welding.estimatedMaterialCostEur +
    machining.estimatedMaterialCostEur;

  const totalAllShopHours = +(
    woodCutList.bom.totalCncHours +
    laser.totalLaserHours +
    welding.totalWeldingHours +
    machining.totalMachiningHours
  ).toFixed(1);

  // Commercial pre-fab structural steel brackets, pile skids, custom grilles & bushings cost ~2.3x raw stock
  const estimatedInHouseHardwareSavingsEur = Math.round(totalMetalAndAcrylicCostEur * 1.28);

  return {
    laser,
    welding,
    machining,
    facilityBom,
    totalMetalAndAcrylicCostEur,
    totalAllShopHours,
    estimatedInHouseHardwareSavingsEur,
  };
}
