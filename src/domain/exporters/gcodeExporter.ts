import {
  SPOILBOARD_PENETRATION_MM,
  STANDARD_SHEET_THICKNESS_MM,
} from '../skylark/catalog';
import type {
  NestedSheet,
  NestingOptions,
  PartFeature,
  PlacedPart,
} from '../skylark/types';
import type { LaserNestedSheet, LinearStockBar } from '../makerspace/types';
import { getPostProcessorSpec, type PostProcessorId } from './postProcessors';

function fmt(n: number): string {
  return n.toFixed(3);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function transformFeature(
  placed: PlacedPart,
  feat: PartFeature
): { x: number; y: number; w: number; h: number } {
  if (!placed.rotated) {
    return {
      x: placed.xMm + feat.xMm,
      y: placed.yMm + feat.yMm,
      w: feat.widthMm,
      h: feat.heightMm,
    };
  }
  return {
    x: placed.xMm + feat.yMm,
    y: placed.yMm + feat.xMm,
    w: feat.heightMm,
    h: feat.widthMm,
  };
}

function isSuppressedLayer(layer: string): boolean {
  const upper = layer.toUpperCase();
  return upper.includes('DONOTCUT') || upper.startsWith('0_SHEET');
}

function emitClosedRectCut(
  lines: string[],
  x: number,
  y: number,
  w: number,
  h: number,
  zDepth: number,
  feedMmMin: number,
  plungeFeedMmMin: number,
  safeZ: number
): void {
  const x1 = Math.max(0, x);
  const y1 = Math.max(0, y);
  const x2 = x1 + Math.max(1, w);
  const y2 = y1 + Math.max(1, h);

  lines.push(
    `G0 Z${fmt(safeZ)}`,
    `G0 X${fmt(x1)} Y${fmt(y1)}`,
    `G1 Z${fmt(zDepth)} F${plungeFeedMmMin}`,
    `G1 X${fmt(x2)} Y${fmt(y1)} F${feedMmMin}`,
    `G1 X${fmt(x2)} Y${fmt(y2)}`,
    `G1 X${fmt(x1)} Y${fmt(y2)}`,
    `G1 X${fmt(x1)} Y${fmt(y1)}`,
    `G0 Z${fmt(safeZ)}`
  );
}

function emitCircleCut(
  lines: string[],
  cx: number,
  cy: number,
  radius: number,
  zDepth: number,
  feedMmMin: number,
  plungeFeedMmMin: number,
  safeZ: number
): void {
  const r = Math.max(1, radius);
  const startX = cx + r;
  const startY = cy;
  lines.push(
    `G0 Z${fmt(safeZ)}`,
    `G0 X${fmt(startX)} Y${fmt(startY)}`,
    `G1 Z${fmt(zDepth)} F${plungeFeedMmMin}`,
    `G2 X${fmt(startX)} Y${fmt(startY)} I${fmt(-r)} J0.000 F${feedMmMin}`,
    `G0 Z${fmt(safeZ)}`
  );
}

function emitShopBotClosedRectCut(
  lines: string[],
  x: number,
  y: number,
  w: number,
  h: number,
  zDepth: number,
  safeZ: number
): void {
  const x1 = Math.max(0, x);
  const y1 = Math.max(0, y);
  const x2 = x1 + Math.max(1, w);
  const y2 = y1 + Math.max(1, h);

  lines.push(
    `JZ,${fmt(safeZ)}`,
    `J2,${fmt(x1)},${fmt(y1)}`,
    `MZ,${fmt(zDepth)}`,
    `M2,${fmt(x2)},${fmt(y1)}`,
    `M2,${fmt(x2)},${fmt(y2)}`,
    `M2,${fmt(x1)},${fmt(y2)}`,
    `M2,${fmt(x1)},${fmt(y1)}`,
    `JZ,${fmt(safeZ)}`
  );
}

function emitShopBotCircleCut(
  lines: string[],
  cx: number,
  cy: number,
  radius: number,
  zDepth: number,
  safeZ: number
): void {
  const r = Math.max(1, radius);
  const startX = cx + r;
  const startY = cy;
  lines.push(
    `JZ,${fmt(safeZ)}`,
    `J2,${fmt(startX)},${fmt(startY)}`,
    `MZ,${fmt(zDepth)}`,
    `CG,,${fmt(startX)},${fmt(startY)},${fmt(-r)},0.000,T,1`,
    `JZ,${fmt(safeZ)}`
  );
}

function generateShopBotWoodSbp(
  sheet: NestedSheet,
  options: NestingOptions
): string {
  const safeZ = 25;
  const cutThroughDepth = -(STANDARD_SHEET_THICKNESS_MM + SPOILBOARD_PENETRATION_MM);
  const bitRadius = options.bitDiameterMm / 2;
  const feedMmMin = Math.max(1000, Math.round(options.feedRateMmMin));
  const feedMmSec = +(feedMmMin / 60).toFixed(1);
  const plungeMmSec = +(Math.max(600, Math.round(feedMmMin * 0.28)) / 60).toFixed(1);
  const passDepths =
    options.passes === 2
      ? [+(cutThroughDepth / 2).toFixed(3), cutThroughDepth]
      : [cutThroughDepth];
  const spec = getPostProcessorSpec('SHOPBOT');

  const lines: string[] = [
    `' WIKIHOUSE SKYLARK 2.5D CNC ROUTER TOOLPATH (${spec.label})`,
    `' SHEET: ${sheet.sheetCode} | MATERIAL: ${sheet.material} (${sheet.sheetWidthMm}x${sheet.sheetHeightMm}x18 MM)`,
    `' BIT: ${options.bitDiameterMm} MM COMPRESSION | SPINDLE: ${options.spindleRpm} RPM | FEED: ${feedMmMin} MM/MIN | PASSES: ${options.passes}`,
    `' SEQUENCE: 1_LABELS -> 2_SCREWMARKS -> 5_HALF_MILL_9MM -> 3_INSIDE -> 4_OUTSIDE_LAST`,
    ...spec.headerLines,
    spec.toolChangeFmt(1, options.bitDiameterMm),
    `MS,${feedMmSec},${plungeMmSec}`,
    `JZ,${fmt(safeZ)}`,
    ...spec.spindleStartFmt(options.spindleRpm).split('\n'),
  ];

  // 1. Layer 1: Labels
  lines.push('', "' === STAGE 1: LAYER 1 PART LABELS (1.0 MM DEEP) ===");
  for (const placed of sheet.parts) {
    const lx = placed.xMm + 16;
    const ly = placed.yMm + placed.placedHeightMm * 0.5;
    const spanX = Math.min(placed.placedWidthMm - 32, Math.max(24, placed.part.partUid.length * 8));
    lines.push(
      `' LABEL ${placed.part.partUid}`,
      `JZ,${fmt(safeZ)}`,
      `J2,${fmt(lx)},${fmt(ly)}`,
      'MZ,-1.000',
      `M2,${fmt(lx + spanX)},${fmt(ly)}`,
      `JZ,${fmt(safeZ)}`
    );
  }

  // 2. Layer 2: Screw Marks
  lines.push('', "' === STAGE 2: LAYER 2 SCREW MARKS (1.0 MM PECK) ===");
  for (const placed of sheet.parts) {
    for (const feat of placed.part.features) {
      if (isSuppressedLayer(feat.layer)) continue;
      if (feat.layer === '2_ANYTOOL_1MMDEEP_SCREWMARKS' || feat.kind === 'SCREW_MARK') {
        const t = transformFeature(placed, feat);
        lines.push(`JZ,${fmt(safeZ)}`, `J2,${fmt(t.x)},${fmt(t.y)}`, 'MZ,-1.000', `JZ,${fmt(safeZ)}`);
      }
    }
  }

  // 3. Layer 5: Half-mill pockets
  lines.push('', "' === STAGE 3: LAYER 5 HALF-MILL POCKETS (9.0 MM INSIDE) ===");
  for (const placed of sheet.parts) {
    for (const feat of placed.part.features) {
      if (isSuppressedLayer(feat.layer)) continue;
      if (feat.layer === '5_ANYTOOL_HALF_MILL_9MM_INSIDE' || feat.kind === 'HALF_MILL_POCKET') {
        const t = transformFeature(placed, feat);
        const insetW = Math.max(4, t.w - bitRadius * 2);
        const insetH = Math.max(4, t.h - bitRadius * 2);
        lines.push(`' POCKET ${placed.part.partUid}`);
        emitShopBotClosedRectCut(lines, t.x + bitRadius, t.y + bitRadius, insetW, insetH, -9.0, safeZ);
      }
    }
  }

  // 4. Layer 3: Inside cuts + dog-bones
  lines.push('', "' === STAGE 4: LAYER 3 CUT-THROUGH INSIDE (18.3 MM + DOG-BONES) ===");
  for (const placed of sheet.parts) {
    for (const feat of placed.part.features) {
      if (isSuppressedLayer(feat.layer)) continue;
      if (feat.layer === '3_ANYTOOL_CUTTHROUGH_INSIDE' || feat.kind === 'SLOT' || feat.kind === 'DUCT_HOLE') {
        const t = transformFeature(placed, feat);
        for (const zDepth of passDepths) {
          if (feat.kind === 'DUCT_HOLE') {
            const cutRadius = Math.max(2, (feat.diameterMm ?? 130) / 2 - bitRadius);
            lines.push(`' DUCT HOLE ${placed.part.partUid} (Z=${zDepth.toFixed(2)})`);
            emitShopBotCircleCut(lines, t.x, t.y, cutRadius, zDepth, safeZ);
          } else {
            const insetW = Math.max(4, t.w - bitRadius * 2);
            const insetH = Math.max(4, t.h - bitRadius * 2);
            lines.push(`' INSIDE SLOT ${placed.part.partUid} (Z=${zDepth.toFixed(2)})`);
            emitShopBotClosedRectCut(lines, t.x + bitRadius, t.y + bitRadius, insetW, insetH, zDepth, safeZ);
            const corners: Array<[number, number]> = [
              [t.x, t.y],
              [t.x + t.w, t.y],
              [t.x + t.w, t.y + t.h],
              [t.x, t.y + t.h],
            ];
            for (const [dx, dy] of corners) {
              lines.push(`J2,${fmt(dx)},${fmt(dy)}`, `MZ,${fmt(zDepth)}`, `JZ,${fmt(safeZ)}`);
            }
          }
        }
      }
    }
  }

  // 5. Layer 4: Outside perimeter LAST
  lines.push('', "' === STAGE 5: LAYER 4 CUT-THROUGH OUTSIDE (CUT LAST FOR VACUUM HOLD) ===");
  for (const placed of sheet.parts) {
    lines.push(`' OUTSIDE PROFILE ${placed.part.partUid} (${placed.part.partRole})`);
    for (const zDepth of passDepths) {
      emitShopBotClosedRectCut(
        lines,
        Math.max(0, placed.xMm - bitRadius),
        Math.max(0, placed.yMm - bitRadius),
        placed.placedWidthMm + bitRadius * 2,
        placed.placedHeightMm + bitRadius * 2,
        zDepth,
        safeZ
      );
    }
  }

  lines.push('', `JZ,${fmt(safeZ)}`, ...spec.footerLines);
  return lines.join('\n') + '\n';
}

/**
 * Generates deterministic metric 2.5D CNC router G-code following WikiHouse's
 * strict layer execution sequence:
 *   1. Layer 1 Labels (1 mm deep)
 *   2. Layer 2 Screw marks (1 mm dimples)
 *   3. Layer 5 Half-mill pockets (9 mm inside)
 *   4. Layer 3 Cut-through inside (18.3 mm inside + dog-bone reliefs)
 *   5. Layer 4 Cut-through outside (18.3 mm outside — ALWAYS LAST for vacuum hold-down)
 * Reference and sheet-boundary layers are strictly suppressed.
 */
export function generateWoodCncGcode(
  sheet: NestedSheet,
  options: NestingOptions,
  postProcessorId: PostProcessorId = 'GRBL_LINUXCNC'
): string {
  if (postProcessorId === 'SHOPBOT') {
    return generateShopBotWoodSbp(sheet, options);
  }

  const safeZ = 25;
  const cutThroughDepth = -(STANDARD_SHEET_THICKNESS_MM + SPOILBOARD_PENETRATION_MM);
  const bitRadius = options.bitDiameterMm / 2;
  const feed = Math.max(1000, Math.round(options.feedRateMmMin));
  const engraveFeed = Math.max(800, Math.round(feed * 0.45));
  const plungeFeed = Math.max(600, Math.round(feed * 0.28));
  const passDepths =
    options.passes === 2
      ? [+(cutThroughDepth / 2).toFixed(3), cutThroughDepth]
      : [cutThroughDepth];

  const isDefaultGrbl = postProcessorId === 'GRBL_LINUXCNC';
  const spec = getPostProcessorSpec(postProcessorId);

  const lines: string[] = isDefaultGrbl
    ? [
        `; WIKIHOUSE SKYLARK 2.5D CNC ROUTER TOOLPATH`,
        `; SHEET: ${sheet.sheetCode} | MATERIAL: ${sheet.material} (${sheet.sheetWidthMm}x${sheet.sheetHeightMm}x18 MM)`,
        `; BIT: ${options.bitDiameterMm} MM COMPRESSION | SPINDLE: ${options.spindleRpm} RPM | FEED: ${feed} MM/MIN | PASSES: ${options.passes}`,
        `; PARTS: ${sheet.parts.length} | UTILIZATION: ${sheet.utilizationPct}%`,
        `; SEQUENCE: 1_LABELS -> 2_SCREWMARKS -> 5_HALF_MILL_9MM -> 3_INSIDE -> 4_OUTSIDE_LAST`,
        `; REFERENCE & BOUNDARY LAYERS SUPPRESSED`,
        'G21',
        'G90',
        'G17',
        'G94',
        `G0 Z${fmt(safeZ)}`,
        `M3 S${options.spindleRpm}`,
        'G4 P2.0',
      ]
    : [
        `; WIKIHOUSE SKYLARK 2.5D CNC ROUTER TOOLPATH (${spec.label})`,
        `; SHEET: ${sheet.sheetCode} | MATERIAL: ${sheet.material} (${sheet.sheetWidthMm}x${sheet.sheetHeightMm}x18 MM)`,
        `; BIT: ${options.bitDiameterMm} MM COMPRESSION | SPINDLE: ${options.spindleRpm} RPM | FEED: ${feed} MM/MIN | PASSES: ${options.passes}`,
        `; PARTS: ${sheet.parts.length} | UTILIZATION: ${sheet.utilizationPct}%`,
        `; SEQUENCE: 1_LABELS -> 2_SCREWMARKS -> 5_HALF_MILL_9MM -> 3_INSIDE -> 4_OUTSIDE_LAST`,
        ...spec.headerLines,
        spec.toolChangeFmt(1, options.bitDiameterMm),
        `G0 Z${fmt(safeZ)}`,
        spec.spindleStartFmt(options.spindleRpm),
        'G4 P2.0',
      ];

  // 1. Layer 1: 1 mm deep part UID scribe
  lines.push('', '; === STAGE 1: LAYER 1 PART LABELS (1.0 MM DEEP) ===');
  for (const placed of sheet.parts) {
    const lx = placed.xMm + 16;
    const ly = placed.yMm + placed.placedHeightMm * 0.5;
    const spanX = Math.min(placed.placedWidthMm - 32, Math.max(24, placed.part.partUid.length * 8));
    lines.push(`; LABEL ${placed.part.partUid}`);
    lines.push(
      `G0 Z${fmt(safeZ)}`,
      `G0 X${fmt(lx)} Y${fmt(ly)}`,
      `G1 Z-1.000 F${plungeFeed}`,
      `G1 X${fmt(lx + spanX)} Y${fmt(ly)} F${engraveFeed}`,
      `G0 Z${fmt(safeZ)}`
    );
  }

  // 2. Layer 2: 1 mm screw alignment dimple marks
  lines.push('', '; === STAGE 2: LAYER 2 SCREW MARKS (1.0 MM PECK) ===');
  for (const placed of sheet.parts) {
    for (const feat of placed.part.features) {
      if (isSuppressedLayer(feat.layer)) continue;
      if (feat.layer === '2_ANYTOOL_1MMDEEP_SCREWMARKS' || feat.kind === 'SCREW_MARK') {
        const t = transformFeature(placed, feat);
        lines.push(
          `G0 Z${fmt(safeZ)}`,
          `G0 X${fmt(t.x)} Y${fmt(t.y)}`,
          `G1 Z-1.000 F${plungeFeed}`,
          `G0 Z${fmt(safeZ)}`
        );
      }
    }
  }

  // 3. Layer 5: 9 mm half-mill pockets
  lines.push('', '; === STAGE 3: LAYER 5 HALF-MILL POCKETS (9.0 MM INSIDE) ===');
  for (const placed of sheet.parts) {
    for (const feat of placed.part.features) {
      if (isSuppressedLayer(feat.layer)) continue;
      if (
        feat.layer === '5_ANYTOOL_HALF_MILL_9MM_INSIDE' ||
        feat.kind === 'HALF_MILL_POCKET'
      ) {
        const t = transformFeature(placed, feat);
        const insetW = Math.max(4, t.w - bitRadius * 2);
        const insetH = Math.max(4, t.h - bitRadius * 2);
        lines.push(`; POCKET ${placed.part.partUid}`);
        emitClosedRectCut(
          lines,
          t.x + bitRadius,
          t.y + bitRadius,
          insetW,
          insetH,
          -9.0,
          feed,
          plungeFeed,
          safeZ
        );
      }
    }
  }

  // 4. Layer 3: 18.3 mm cut-through inside profiles (slots + dog-bones + Ø130 MVHR duct holes)
  lines.push('', '; === STAGE 4: LAYER 3 CUT-THROUGH INSIDE (18.3 MM + DOG-BONES) ===');
  for (const placed of sheet.parts) {
    for (const feat of placed.part.features) {
      if (isSuppressedLayer(feat.layer)) continue;
      if (
        feat.layer === '3_ANYTOOL_CUTTHROUGH_INSIDE' ||
        feat.kind === 'SLOT' ||
        feat.kind === 'DUCT_HOLE'
      ) {
        const t = transformFeature(placed, feat);
        for (const zDepth of passDepths) {
          if (feat.kind === 'DUCT_HOLE') {
            const cutRadius = Math.max(2, (feat.diameterMm ?? 130) / 2 - bitRadius);
            lines.push(`; DUCT HOLE ${placed.part.partUid} (Z=${zDepth.toFixed(2)})`);
            emitCircleCut(lines, t.x, t.y, cutRadius, zDepth, feed, plungeFeed, safeZ);
          } else {
            const insetW = Math.max(4, t.w - bitRadius * 2);
            const insetH = Math.max(4, t.h - bitRadius * 2);
            lines.push(`; INSIDE SLOT ${placed.part.partUid} (Z=${zDepth.toFixed(2)})`);
            emitClosedRectCut(
              lines,
              t.x + bitRadius,
              t.y + bitRadius,
              insetW,
              insetH,
              zDepth,
              feed,
              plungeFeed,
              safeZ
            );
            // Dog-bone corner reliefs
            const corners: Array<[number, number]> = [
              [t.x, t.y],
              [t.x + t.w, t.y],
              [t.x + t.w, t.y + t.h],
              [t.x, t.y + t.h],
            ];
            for (const [dx, dy] of corners) {
              lines.push(
                `G0 X${fmt(dx)} Y${fmt(dy)}`,
                `G1 Z${fmt(zDepth)} F${plungeFeed}`,
                `G0 Z${fmt(safeZ)}`
              );
            }
          }
        }
      }
    }
  }

  // 5. Layer 4: 18.3 mm cut-through outside perimeter — ALWAYS LAST
  lines.push('', '; === STAGE 5: LAYER 4 CUT-THROUGH OUTSIDE (CUT LAST FOR VACUUM HOLD) ===');
  for (const placed of sheet.parts) {
    lines.push(`; OUTSIDE PROFILE ${placed.part.partUid} (${placed.part.partRole})`);
    for (const zDepth of passDepths) {
      emitClosedRectCut(
        lines,
        Math.max(0, placed.xMm - bitRadius),
        Math.max(0, placed.yMm - bitRadius),
        placed.placedWidthMm + bitRadius * 2,
        placed.placedHeightMm + bitRadius * 2,
        zDepth,
        feed,
        plungeFeed,
        safeZ
      );
    }
  }

  lines.push(
    '',
    `G0 Z${fmt(safeZ)}`,
    ...(isDefaultGrbl ? ['M5', 'G28 X0.000 Y0.000', 'M30'] : spec.footerLines)
  );

  return lines.join('\n') + '\n';
}

/**
 * Generates a CNC fiber-laser / plasma / CO2 laser cutting toolpath with
 * pierce M3/M4/M5 commands, sheet metadata, internal hole pierces, lead-ins,
 * kerf compensation, and perimeter cuts.
 */
export function generateLaserGcode(
  sheet: LaserNestedSheet,
  postProcessorId: PostProcessorId = 'GRBL_LINUXCNC',
  options?: { kerfMm?: number; leadInMm?: number }
): string {
  const isAcrylic = sheet.material === 'CAST_ACRYLIC_6MM';
  const isThickSteel = sheet.material === 'MILD_STEEL_6_35MM';
  const feedRate = isAcrylic ? 1200 : isThickSteel ? 2100 : 3200;
  const powerS = isAcrylic ? 850 : 1000;
  const kerfMm = options?.kerfMm ?? 0.18;
  const halfKerf = kerfMm / 2;
  const leadInMm = options?.leadInMm ?? 3.0;
  const processLabel = isAcrylic
    ? '150W CO2 LASER (COMPRESSED AIR)'
    : isThickSteel
      ? '3KW FIBER LASER / CNC PLASMA (1/4 INCH / 6.35 MM O2)'
      : '3KW FIBER LASER (4 MM MILD STEEL O2)';

  const spec = getPostProcessorSpec(postProcessorId);

  if (postProcessorId === 'SHOPBOT') {
    const lines: string[] = [
      `' WIKIHOUSE MAKERSPACE LASER / PLASMA TOOLPATH (${spec.label})`,
      `' SHEET: ${sheet.sheetCode} | MATERIAL: ${sheet.material} (${sheet.thicknessMm} MM)`,
      `' PROCESS: ${processLabel} | KERF: ${kerfMm.toFixed(2)} MM | LEAD-IN: ${leadInMm.toFixed(1)} MM`,
      ...spec.headerLines,
      `MS,${(feedRate / 60).toFixed(1)},25.0`,
      'J2,0.000,0.000',
    ];
    for (const placed of sheet.parts) {
      const p = placed.part;
      lines.push('', `' PART ${p.partUid} | ${p.name}`);
      const x1 = Math.max(0, placed.xMm - halfKerf);
      const y1 = Math.max(0, placed.yMm - halfKerf);
      const x2 = placed.xMm + placed.placedWidthMm + halfKerf;
      const y2 = placed.yMm + placed.placedHeightMm + halfKerf;
      const leadX = Math.max(0, x1 - leadInMm);
      lines.push(
        `J2,${fmt(leadX)},${fmt(y1)}`,
        'SO,1,1',
        `M2,${fmt(x1)},${fmt(y1)}`,
        `M2,${fmt(x2)},${fmt(y1)}`,
        `M2,${fmt(x2)},${fmt(y2)}`,
        `M2,${fmt(x1)},${fmt(y2)}`,
        `M2,${fmt(x1)},${fmt(y1)}`,
        'SO,1,0'
      );
    }
    lines.push('', ...spec.footerLines);
    return lines.join('\n') + '\n';
  }

  const isDefaultGrbl = postProcessorId === 'GRBL_LINUXCNC';
  const beamOnCmd = spec.laserPowerFmt(powerS);

  const lines: string[] = isDefaultGrbl
    ? [
        `; WIKIHOUSE MAKERSPACE LASER / PLASMA TOOLPATH`,
        `; SHEET: ${sheet.sheetCode} | MATERIAL: ${sheet.material} (${sheet.thicknessMm} MM)`,
        `; PROCESS: ${processLabel}`,
        `; ENVELOPE: ${sheet.sheetWidthMm}x${sheet.sheetHeightMm} MM | PARTS: ${sheet.parts.length} | PIERCES: ${sheet.pierceCount}`,
        `; UTILIZATION: ${sheet.utilizationPct}% | CUT LENGTH: ${sheet.cutLengthM} M`,
        'G21',
        'G90',
        'G17',
        'G94',
        'G0 X0.000 Y0.000',
      ]
    : [
        `; WIKIHOUSE MAKERSPACE LASER / PLASMA TOOLPATH (${spec.label})`,
        `; SHEET: ${sheet.sheetCode} | MATERIAL: ${sheet.material} (${sheet.thicknessMm} MM)`,
        `; PROCESS: ${processLabel} | KERF: ${kerfMm.toFixed(2)} MM | LEAD-IN: ${leadInMm.toFixed(1)} MM`,
        `; ENVELOPE: ${sheet.sheetWidthMm}x${sheet.sheetHeightMm} MM | PARTS: ${sheet.parts.length} | PIERCES: ${sheet.pierceCount}`,
        ...spec.headerLines,
        'G0 X0.000 Y0.000',
      ];

  for (const placed of sheet.parts) {
    const p = placed.part;
    lines.push(
      '',
      `; PART ${p.partUid} | ${p.name} | ${placed.placedWidthMm}x${placed.placedHeightMm} mm | GAS=${p.assistGas}`
    );

    // Internal hole pierces (distributed along centerline for fastener & clevis holes)
    const holes = Math.max(0, p.internalHolesCount);
    if (holes > 0) {
      const cols = Math.min(holes, 4);
      const rows = Math.ceil(holes / cols);
      let emitted = 0;
      for (let r = 0; r < rows && emitted < holes; r++) {
        for (let c = 0; c < cols && emitted < holes; c++) {
          const hx = placed.xMm + ((c + 1) / (cols + 1)) * placed.placedWidthMm;
          const hy = placed.yMm + ((r + 1) / (rows + 1)) * placed.placedHeightMm;
          const holeR = isDefaultGrbl ? 4.5 : Math.max(1.5, 4.5 - halfKerf);
          if (isDefaultGrbl) {
            lines.push(
              `G0 X${fmt(hx + holeR)} Y${fmt(hy)}`,
              `M3 S${powerS}`,
              `G4 P0.15`,
              `G2 X${fmt(hx + holeR)} Y${fmt(hy)} I${fmt(-holeR)} J0.000 F${feedRate}`,
              'M5'
            );
          } else {
            const leadStartX = Math.max(0, hx + holeR - Math.min(leadInMm, holeR * 0.7));
            lines.push(
              `G0 X${fmt(leadStartX)} Y${fmt(hy)}`,
              beamOnCmd,
              `G4 P0.15`,
              `G1 X${fmt(hx + holeR)} Y${fmt(hy)} F${Math.round(feedRate * 0.6)}`,
              `G2 X${fmt(hx + holeR)} Y${fmt(hy)} I${fmt(-holeR)} J0.000 F${feedRate}`,
              'M5'
            );
          }
          emitted++;
        }
      }
    }

    // Outer perimeter cut
    const x1 = isDefaultGrbl ? placed.xMm : Math.max(0, placed.xMm - halfKerf);
    const y1 = isDefaultGrbl ? placed.yMm : Math.max(0, placed.yMm - halfKerf);
    const x2 = (isDefaultGrbl ? placed.xMm : placed.xMm) + placed.placedWidthMm + (isDefaultGrbl ? 0 : halfKerf);
    const y2 = (isDefaultGrbl ? placed.yMm : placed.yMm) + placed.placedHeightMm + (isDefaultGrbl ? 0 : halfKerf);

    if (isDefaultGrbl) {
      lines.push(
        `; PERIMETER ${p.partUid}`,
        `G0 X${fmt(x1)} Y${fmt(y1)}`,
        `M3 S${powerS}`,
        'G4 P0.20',
        `G1 X${fmt(x2)} Y${fmt(y1)} F${feedRate}`,
        `G1 X${fmt(x2)} Y${fmt(y2)}`,
        `G1 X${fmt(x1)} Y${fmt(y2)}`,
        `G1 X${fmt(x1)} Y${fmt(y1)}`,
        'M5'
      );
    } else {
      const leadStartX = Math.max(0, x1 - leadInMm);
      lines.push(
        `; PERIMETER ${p.partUid} (KERF +${halfKerf.toFixed(3)} MM, LEAD-IN ${leadInMm.toFixed(1)} MM)`,
        `G0 X${fmt(leadStartX)} Y${fmt(y1)}`,
        beamOnCmd,
        'G4 P0.20',
        `G1 X${fmt(x1)} Y${fmt(y1)} F${Math.round(feedRate * 0.7)}`,
        `G1 X${fmt(x2)} Y${fmt(y1)} F${feedRate}`,
        `G1 X${fmt(x2)} Y${fmt(y2)}`,
        `G1 X${fmt(x1)} Y${fmt(y2)}`,
        `G1 X${fmt(x1)} Y${fmt(y1)}`,
        'M5'
      );
    }
  }

  lines.push(
    '',
    ...(isDefaultGrbl ? ['M5', 'G0 X0.000 Y0.000', 'G28', 'M30'] : spec.footerLines)
  );
  return lines.join('\n') + '\n';
}

/**
 * Generates a high-contrast labeled engineering cut-sheet SVG diagram for
 * 2D wood CNC sheets, 2D laser/plasma plates, or 1D rebar/tube/bar stock bars.
 */
export function generateLabeledCutSheetSvg(params: {
  title: string;
  woodSheet?: NestedSheet;
  laserSheet?: LaserNestedSheet;
  stockBars?: LinearStockBar[];
}): string {
  const width = 1120;
  const height = 660;
  const titleSafe = escapeXml(params.title);

  if (params.woodSheet) {
    const sh = params.woodSheet;
    const padX = 56;
    const padY = 92;
    const maxW = 1008;
    const maxH = 470;
    const scale = Math.min(maxW / sh.sheetWidthMm, maxH / sh.sheetHeightMm);
    const drawW = sh.sheetWidthMm * scale;
    const drawH = sh.sheetHeightMm * scale;
    const scaleBarMm = 500;
    const scaleBarPx = scaleBarMm * scale;

    const partsMarkup = sh.parts
      .map((p) => {
        const rx = padX + p.xMm * scale;
        const ry = padY + p.yMm * scale;
        const rw = p.placedWidthMm * scale;
        const rh = p.placedHeightMm * scale;
        const featuresMarkup = p.part.features
          .map((f) => {
            if (isSuppressedLayer(f.layer)) return '';
            const t = transformFeature(p, f);
            const fx = padX + t.x * scale;
            const fy = padY + t.y * scale;
            if (f.kind === 'DUCT_HOLE') {
              const r = ((f.diameterMm ?? 130) / 2) * scale;
              return `<circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="${r.toFixed(1)}" fill="#020617" stroke="#06b6d4" stroke-width="1.3"/>`;
            }
            if (f.kind === 'SCREW_MARK') {
              return `<circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="2" fill="#f97316"/>`;
            }
            const fw = Math.max(2, t.w * scale);
            const fh = Math.max(2, t.h * scale);
            const stroke =
              f.kind === 'HALF_MILL_POCKET' ? '#22c55e' : '#06b6d4';
            return `<rect x="${fx.toFixed(1)}" y="${fy.toFixed(1)}" width="${fw.toFixed(1)}" height="${fh.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="1"/>`;
          })
          .join('');

        const showDim = rw > 54 && rh > 28;
        const showUid = rw > 34 && rh > 16;
        return `<g>
          <rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" fill="#78350f" fill-opacity="0.48" stroke="#f59e0b" stroke-width="1.4"/>
          ${featuresMarkup}
          ${showUid ? `<text x="${(rx + rw / 2).toFixed(1)}" y="${(ry + rh / 2 - (showDim ? 4 : -3)).toFixed(1)}" text-anchor="middle" fill="#fef3c7" font-family="monospace" font-size="${rw < 70 ? 8 : 10}" font-weight="700">${escapeXml(p.part.partUid)}</text>` : ''}
          ${showDim ? `<text x="${(rx + rw / 2).toFixed(1)}" y="${(ry + rh / 2 + 10).toFixed(1)}" text-anchor="middle" fill="#fcd34d" font-family="monospace" font-size="8">${Math.round(p.placedWidthMm)}×${Math.round(p.placedHeightMm)} mm</text>` : ''}
        </g>`;
      })
      .join('\n');

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="#020617"/>
  <rect x="16" y="16" width="${width - 32}" height="${height - 32}" rx="12" fill="#0b1220" stroke="#334155" stroke-width="1.5"/>
  <text x="36" y="48" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="18" font-weight="800">${titleSafe}</text>
  <text x="36" y="70" fill="#f59e0b" font-family="monospace" font-size="12" font-weight="700">${escapeXml(sh.sheetCode)} · ${escapeXml(sh.material)} · ${sh.sheetWidthMm}×${sh.sheetHeightMm}×18 mm · ${sh.parts.length} parts · Yield ${sh.utilizationPct}%</text>
  <rect x="${padX}" y="${padY}" width="${drawW.toFixed(1)}" height="${drawH.toFixed(1)}" fill="#0f172a" stroke="#ef4444" stroke-width="2" stroke-dasharray="6 4"/>
  ${partsMarkup}
  <line x1="${padX}" y1="${height - 44}" x2="${(padX + scaleBarPx).toFixed(1)}" y2="${height - 44}" stroke="#38bdf8" stroke-width="3"/>
  <text x="${padX}" y="${height - 52}" fill="#38bdf8" font-family="monospace" font-size="11" font-weight="700">SCALE BAR: ${scaleBarMm} mm</text>
  <text x="${width - 36}" y="${height - 44}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="11">1 mm Labels -> Screw Marks -> 9 mm Pockets -> Inside -> Outside LAST</text>
</svg>`;
  }

  if (params.laserSheet) {
    const sh = params.laserSheet;
    const padX = 56;
    const padY = 92;
    const maxW = 1008;
    const maxH = 470;
    const scale = Math.min(maxW / sh.sheetWidthMm, maxH / sh.sheetHeightMm);
    const drawW = sh.sheetWidthMm * scale;
    const drawH = sh.sheetHeightMm * scale;
    const scaleBarMm = 500;
    const scaleBarPx = scaleBarMm * scale;
    const accent =
      sh.material === 'CAST_ACRYLIC_6MM'
        ? '#a855f7'
        : sh.material === 'MILD_STEEL_6_35MM'
          ? '#f97316'
          : '#38bdf8';

    const partsMarkup = sh.parts
      .map((p) => {
        const rx = padX + p.xMm * scale;
        const ry = padY + p.yMm * scale;
        const rw = p.placedWidthMm * scale;
        const rh = p.placedHeightMm * scale;
        const showText = rw > 38 && rh > 18;
        return `<g>
          <rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="1.5"/>
          ${showText ? `<text x="${(rx + rw / 2).toFixed(1)}" y="${(ry + rh / 2 - 2).toFixed(1)}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="9" font-weight="700">${escapeXml(p.part.partUid)}</text>` : ''}
          ${rw > 56 && rh > 30 ? `<text x="${(rx + rw / 2).toFixed(1)}" y="${(ry + rh / 2 + 11).toFixed(1)}" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="8">${Math.round(p.placedWidthMm)}×${Math.round(p.placedHeightMm)} mm</text>` : ''}
        </g>`;
      })
      .join('\n');

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="#020617"/>
  <rect x="16" y="16" width="${width - 32}" height="${height - 32}" rx="12" fill="#0b1220" stroke="#334155" stroke-width="1.5"/>
  <text x="36" y="48" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="18" font-weight="800">${titleSafe}</text>
  <text x="36" y="70" fill="${accent}" font-family="monospace" font-size="12" font-weight="700">${escapeXml(sh.sheetCode)} · ${escapeXml(sh.material)} (${sh.thicknessMm} mm) · ${sh.sheetWidthMm}×${sh.sheetHeightMm} mm · ${sh.parts.length} parts · ${sh.pierceCount} pierces · Yield ${sh.utilizationPct}%</text>
  <rect x="${padX}" y="${padY}" width="${drawW.toFixed(1)}" height="${drawH.toFixed(1)}" fill="#0f172a" stroke="#64748b" stroke-width="2"/>
  ${partsMarkup}
  <line x1="${padX}" y1="${height - 44}" x2="${(padX + scaleBarPx).toFixed(1)}" y2="${height - 44}" stroke="${accent}" stroke-width="3"/>
  <text x="${padX}" y="${height - 52}" fill="${accent}" font-family="monospace" font-size="11" font-weight="700">SCALE BAR: ${scaleBarMm} mm</text>
  <text x="${width - 36}" y="${height - 44}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="11">Total Cut Length: ${sh.cutLengthM} m · Est Time: ${sh.estimatedCutTimeSec} s</text>
</svg>`;
  }

  const bars = (params.stockBars ?? []).slice(0, 11);
  const maxBarLen = Math.max(3000, ...bars.map((b) => b.stockLengthMm));
  const barX = 185;
  const barMaxW = 790;
  const scale = barMaxW / maxBarLen;
  const scaleBarMm = 1000;
  const scaleBarPx = scaleBarMm * scale;

  const barsMarkup =
    bars.length === 0
      ? `<text x="560" y="330" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="14">No 1D bar stock pieces queued for current selection.</text>`
      : bars
          .map((bar, idx) => {
            const y = 96 + idx * 45;
            const totalW = bar.stockLengthMm * scale;
            const isRebar =
              bar.profile.toLowerCase().includes('rebar') ||
              bar.profile.includes('A706') ||
              bar.materialGrade.includes('A706');
            const segColor = isRebar ? '#f97316' : '#10b981';

            const segs = bar.cuts
              .map((c) => {
                const cx = barX + c.startMm * scale;
                const cw = Math.max(4, (c.endMm - c.startMm) * scale);
                const lenMm = Math.round(c.endMm - c.startMm);
                return `<g>
                  <rect x="${cx.toFixed(1)}" y="${y}" width="${cw.toFixed(1)}" height="24" rx="2" fill="${segColor}" fill-opacity="0.35" stroke="${segColor}" stroke-width="1.2"/>
                  ${cw > 52 ? `<text x="${(cx + cw / 2).toFixed(1)}" y="${y + 15}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="8" font-weight="700">${escapeXml(c.piece.pieceUid)} (${lenMm})</text>` : ''}
                </g>`;
              })
              .join('');

            return `<g>
              <text x="36" y="${y + 11}" fill="#f8fafc" font-family="monospace" font-size="10" font-weight="700">${escapeXml(bar.barCode)}</text>
              <text x="36" y="${y + 23}" fill="#94a3b8" font-family="monospace" font-size="8">${escapeXml(bar.profile)}</text>
              <rect x="${barX}" y="${y}" width="${totalW.toFixed(1)}" height="24" rx="2" fill="#0f172a" stroke="#334155"/>
              ${segs}
              <text x="${barX + totalW + 12}" y="${y + 16}" fill="#cbd5e1" font-family="monospace" font-size="10">${bar.utilizationPct}% · Offcut ${bar.offcutMm} mm</text>
            </g>`;
          })
          .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="#020617"/>
  <rect x="16" y="16" width="${width - 32}" height="${height - 32}" rx="12" fill="#0b1220" stroke="#334155" stroke-width="1.5"/>
  <text x="36" y="48" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="18" font-weight="800">${titleSafe}</text>
  <text x="36" y="70" fill="#10b981" font-family="monospace" font-size="12" font-weight="700">1D STOCK OPTIMIZER CUT SHEET · ${params.stockBars?.length ?? 0} STOCK BARS (3 MM SAW KERF)</text>
  ${barsMarkup}
  <line x1="${barX}" y1="${height - 36}" x2="${(barX + scaleBarPx).toFixed(1)}" y2="${height - 36}" stroke="#38bdf8" stroke-width="3"/>
  <text x="${barX}" y="${height - 44}" fill="#38bdf8" font-family="monospace" font-size="11" font-weight="700">SCALE BAR: ${scaleBarMm} mm</text>
  <text x="${width - 36}" y="${height - 36}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="11">Showing ${bars.length} of ${params.stockBars?.length ?? 0} bars</text>
</svg>`;
}
