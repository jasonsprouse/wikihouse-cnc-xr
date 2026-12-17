import type { LaserNestedSheet } from '../makerspace/types';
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

export type ToolpathLayerId =
  | '1_LABELS'
  | '2_SCREWMARKS'
  | '5_HALF_MILL_9MM'
  | '3_INSIDE'
  | '4_OUTSIDE_TABS'
  | 'LASER_LEAD_IN'
  | 'LASER_KERF_INNER'
  | 'LASER_KERF_OUTER';

export type ToolpathMotionType = 'RAPID' | 'PLUNGE' | 'CUT' | 'LEAD_IN' | 'TAB_HOP';

export interface ToolpathSegment {
  id: string;
  layer: ToolpathLayerId;
  stageOrder: number;
  motionType: ToolpathMotionType;
  partUid: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  zMm: number;
  feedMmMin: number;
  lengthMm: number;
  durationSec: number;
  color: string;
  isDogBone?: boolean;
  isHoldingTab?: boolean;
  kerfOffsetMm?: number;
}

export interface ToolpathLayerBreakdown {
  layer: ToolpathLayerId;
  label: string;
  stageOrder: number;
  segmentCount: number;
  cutLengthMm: number;
  durationSec: number;
  color: string;
}

export interface ToolpathStats {
  totalSegments: number;
  cutLengthMm: number;
  rapidLengthMm: number;
  estimatedDurationSec: number;
  holdingTabsCount: number;
  dogBonesCount: number;
  leadInCount: number;
  layerBreakdown: ToolpathLayerBreakdown[];
}

export const TOOLPATH_LAYER_META: Record<
  ToolpathLayerId,
  { label: string; color: string; stageOrder: number }
> = {
  '1_LABELS': { label: '1 · Labels (1 mm)', color: '#eab308', stageOrder: 1 },
  '2_SCREWMARKS': { label: '2 · Screw Marks (1 mm)', color: '#f97316', stageOrder: 2 },
  '5_HALF_MILL_9MM': { label: '3 · Half-Mill Pockets (9 mm)', color: '#22c55e', stageOrder: 3 },
  '3_INSIDE': { label: '4 · Cut-Through Inside + Dog-Bones', color: '#06b6d4', stageOrder: 4 },
  '4_OUTSIDE_TABS': { label: '5 · Outside Perimeter + Holding Tabs (LAST)', color: '#3b82f6', stageOrder: 5 },
  LASER_LEAD_IN: { label: '1 · Laser Lead-In Approaches', color: '#f59e0b', stageOrder: 1 },
  LASER_KERF_INNER: { label: '2 · Inner Holes (-Kerf/2)', color: '#06b6d4', stageOrder: 2 },
  LASER_KERF_OUTER: { label: '3 · Outer Profile (+Kerf/2)', color: '#a855f7', stageOrder: 3 },
};

function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}

function isSuppressedLayer(layer: string): boolean {
  const upper = layer.toUpperCase();
  return upper.includes('DONOTCUT') || upper.startsWith('0_SHEET');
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

/**
 * Extracts ordered 2D/2.5D CNC router toolpath segments strictly following the
 * WikiHouse 7-layer execution sequence:
 *   1_LABELS -> 2_SCREWMARKS -> 5_HALF_MILL_9MM -> 3_INSIDE (+dog-bones) -> 4_OUTSIDE_TABS (last)
 */
export function extractWoodToolpathSegments(
  sheet: NestedSheet,
  options: Pick<NestingOptions, 'bitDiameterMm' | 'feedRateMmMin' | 'passes'>
): ToolpathSegment[] {
  const segments: ToolpathSegment[] = [];
  const safeZ = 25;
  const cutThroughZ = -(STANDARD_SHEET_THICKNESS_MM + SPOILBOARD_PENETRATION_MM);
  const bitRadius = options.bitDiameterMm / 2;
  const feed = Math.max(1000, Math.round(options.feedRateMmMin));
  const engraveFeed = Math.max(800, Math.round(feed * 0.45));
  const rapidFeed = 16000;
  const passDepths =
    options.passes === 2 ? [+(cutThroughZ / 2).toFixed(2), cutThroughZ] : [cutThroughZ];

  let cursorX = 0;
  let cursorY = 0;
  let segSeq = 0;

  const pushSeg = (params: Omit<ToolpathSegment, 'id' | 'lengthMm' | 'durationSec' | 'color'>) => {
    const lengthMm = +dist(params.x1, params.y1, params.x2, params.y2).toFixed(3);
    const effectiveLen = params.motionType === 'PLUNGE' ? Math.max(4, Math.abs(params.zMm)) : lengthMm;
    const durationSec = +((effectiveLen / Math.max(1, params.feedMmMin)) * 60).toFixed(4);
    segments.push({
      ...params,
      id: `seg-${++segSeq}`,
      lengthMm,
      durationSec,
      color: TOOLPATH_LAYER_META[params.layer].color,
    });
    cursorX = params.x2;
    cursorY = params.y2;
  };

  const rapidTo = (layer: ToolpathLayerId, stageOrder: number, partUid: string, x: number, y: number) => {
    if (dist(cursorX, cursorY, x, y) > 0.01) {
      pushSeg({
        layer,
        stageOrder,
        motionType: 'RAPID',
        partUid,
        x1: cursorX,
        y1: cursorY,
        x2: x,
        y2: y,
        zMm: safeZ,
        feedMmMin: rapidFeed,
      });
    }
  };

  const addClosedRect = (
    layer: ToolpathLayerId,
    stageOrder: number,
    partUid: string,
    x: number,
    y: number,
    w: number,
    h: number,
    zMm: number,
    withHoldingTabs: boolean
  ) => {
    const x1 = Math.max(0, x);
    const y1 = Math.max(0, y);
    const x2 = Math.min(sheet.sheetWidthMm, x1 + Math.max(2, w));
    const y2 = Math.min(sheet.sheetHeightMm, y1 + Math.max(2, h));

    rapidTo(layer, stageOrder, partUid, x1, y1);

    const edges: Array<[number, number, number, number]> = [
      [x1, y1, x2, y1],
      [x2, y1, x2, y2],
      [x2, y2, x1, y2],
      [x1, y2, x1, y1],
    ];

    for (const [ex1, ey1, ex2, ey2] of edges) {
      const edgeLen = dist(ex1, ey1, ex2, ey2);
      if (withHoldingTabs && edgeLen >= 180) {
        const tabWidth = 14;
        const tMidStart = (edgeLen - tabWidth) / (2 * edgeLen);
        const tMidEnd = (edgeLen + tabWidth) / (2 * edgeLen);
        const mx1 = ex1 + (ex2 - ex1) * tMidStart;
        const my1 = ey1 + (ey2 - ey1) * tMidStart;
        const mx2 = ex1 + (ex2 - ex1) * tMidEnd;
        const my2 = ey1 + (ey2 - ey1) * tMidEnd;
        pushSeg({
          layer,
          stageOrder,
          motionType: 'CUT',
          partUid,
          x1: ex1,
          y1: ey1,
          x2: mx1,
          y2: my1,
          zMm,
          feedMmMin: feed,
        });
        pushSeg({
          layer,
          stageOrder,
          motionType: 'TAB_HOP',
          partUid,
          x1: mx1,
          y1: my1,
          x2: mx2,
          y2: my2,
          zMm: -3.0,
          feedMmMin: feed,
          isHoldingTab: true,
        });
        pushSeg({
          layer,
          stageOrder,
          motionType: 'CUT',
          partUid,
          x1: mx2,
          y1: my2,
          x2: ex2,
          y2: ey2,
          zMm,
          feedMmMin: feed,
        });
      } else {
        pushSeg({
          layer,
          stageOrder,
          motionType: 'CUT',
          partUid,
          x1: ex1,
          y1: ey1,
          x2: ex2,
          y2: ey2,
          zMm,
          feedMmMin: feed,
        });
      }
    }
  };

  // Stage 1: 1_LABELS (1 mm deep part UID scribe)
  for (const placed of sheet.parts) {
    const lx = placed.xMm + 16;
    const ly = placed.yMm + placed.placedHeightMm * 0.5;
    const spanX = Math.min(
      Math.max(12, placed.placedWidthMm - 32),
      Math.max(24, placed.part.partUid.length * 8)
    );
    rapidTo('1_LABELS', 1, placed.part.partUid, lx, ly);
    pushSeg({
      layer: '1_LABELS',
      stageOrder: 1,
      motionType: 'CUT',
      partUid: placed.part.partUid,
      x1: lx,
      y1: ly,
      x2: Math.min(sheet.sheetWidthMm, lx + spanX),
      y2: ly,
      zMm: -1.0,
      feedMmMin: engraveFeed,
    });
  }

  // Stage 2: 2_SCREWMARKS (1 mm dimple plunges)
  for (const placed of sheet.parts) {
    for (const feat of placed.part.features) {
      if (isSuppressedLayer(feat.layer)) continue;
      if (feat.layer === '2_ANYTOOL_1MMDEEP_SCREWMARKS' || feat.kind === 'SCREW_MARK') {
        const t = transformFeature(placed, feat);
        rapidTo('2_SCREWMARKS', 2, placed.part.partUid, t.x, t.y);
        pushSeg({
          layer: '2_SCREWMARKS',
          stageOrder: 2,
          motionType: 'PLUNGE',
          partUid: placed.part.partUid,
          x1: t.x,
          y1: t.y,
          x2: t.x,
          y2: t.y,
          zMm: -1.0,
          feedMmMin: Math.round(feed * 0.28),
        });
      }
    }
  }

  // Stage 3: 5_HALF_MILL_9MM (9 mm pockets)
  for (const placed of sheet.parts) {
    for (const feat of placed.part.features) {
      if (isSuppressedLayer(feat.layer)) continue;
      if (feat.layer === '5_ANYTOOL_HALF_MILL_9MM_INSIDE' || feat.kind === 'HALF_MILL_POCKET') {
        const t = transformFeature(placed, feat);
        const insetW = Math.max(4, t.w - bitRadius * 2);
        const insetH = Math.max(4, t.h - bitRadius * 2);
        addClosedRect(
          '5_HALF_MILL_9MM',
          3,
          placed.part.partUid,
          t.x + bitRadius,
          t.y + bitRadius,
          insetW,
          insetH,
          -9.0,
          false
        );
      }
    }
  }

  // Stage 4: 3_INSIDE (slots + dog-bone reliefs + Ø130 duct holes)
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
            const r = Math.max(2, (feat.diameterMm ?? 130) / 2 - bitRadius);
            const steps = 16;
            rapidTo('3_INSIDE', 4, placed.part.partUid, t.x + r, t.y);
            for (let i = 0; i < steps; i++) {
              const a1 = (i / steps) * Math.PI * 2;
              const a2 = ((i + 1) / steps) * Math.PI * 2;
              pushSeg({
                layer: '3_INSIDE',
                stageOrder: 4,
                motionType: 'CUT',
                partUid: placed.part.partUid,
                x1: t.x + Math.cos(a1) * r,
                y1: t.y + Math.sin(a1) * r,
                x2: t.x + Math.cos(a2) * r,
                y2: t.y + Math.sin(a2) * r,
                zMm: zDepth,
                feedMmMin: feed,
              });
            }
          } else {
            const insetW = Math.max(4, t.w - bitRadius * 2);
            const insetH = Math.max(4, t.h - bitRadius * 2);
            addClosedRect(
              '3_INSIDE',
              4,
              placed.part.partUid,
              t.x + bitRadius,
              t.y + bitRadius,
              insetW,
              insetH,
              zDepth,
              false
            );
            const corners: Array<[number, number]> = [
              [t.x, t.y],
              [t.x + t.w, t.y],
              [t.x + t.w, t.y + t.h],
              [t.x, t.y + t.h],
            ];
            for (const [dx, dy] of corners) {
              rapidTo('3_INSIDE', 4, placed.part.partUid, dx, dy);
              pushSeg({
                layer: '3_INSIDE',
                stageOrder: 4,
                motionType: 'PLUNGE',
                partUid: placed.part.partUid,
                x1: dx,
                y1: dy,
                x2: dx,
                y2: dy,
                zMm: zDepth,
                feedMmMin: Math.round(feed * 0.28),
                isDogBone: true,
              });
            }
          }
        }
      }
    }
  }

  // Stage 5: 4_OUTSIDE_TABS (perimeter profiles with holding tabs — ALWAYS LAST)
  for (const placed of sheet.parts) {
    for (const zDepth of passDepths) {
      addClosedRect(
        '4_OUTSIDE_TABS',
        5,
        placed.part.partUid,
        Math.max(0, placed.xMm - bitRadius),
        Math.max(0, placed.yMm - bitRadius),
        placed.placedWidthMm + bitRadius * 2,
        placed.placedHeightMm + bitRadius * 2,
        zDepth,
        true
      );
    }
  }

  return segments;
}

/**
 * Extracts ordered 2D laser cutting toolpath segments with explicit lead-in
 * approach segments (`leadInMm`) and kerf-compensated inner/outer paths (`±kerfMm / 2`).
 */
export function extractLaserToolpathSegments(
  sheet: LaserNestedSheet,
  kerfMm = 0.18,
  leadInMm = 3.0
): ToolpathSegment[] {
  const segments: ToolpathSegment[] = [];
  const halfKerf = kerfMm / 2;
  const isAcrylic = sheet.material === 'CAST_ACRYLIC_6MM';
  const isThickSteel = sheet.material === 'MILD_STEEL_6_35MM';
  const feedRate = isAcrylic ? 1200 : isThickSteel ? 2100 : 3200;
  const rapidFeed = 18000;

  let cursorX = 0;
  let cursorY = 0;
  let segSeq = 0;

  const pushSeg = (params: Omit<ToolpathSegment, 'id' | 'lengthMm' | 'durationSec' | 'color'>) => {
    const lengthMm = +dist(params.x1, params.y1, params.x2, params.y2).toFixed(3);
    const durationSec = +((lengthMm / Math.max(1, params.feedMmMin)) * 60).toFixed(4);
    segments.push({
      ...params,
      id: `lseg-${++segSeq}`,
      lengthMm,
      durationSec,
      color: TOOLPATH_LAYER_META[params.layer].color,
    });
    cursorX = params.x2;
    cursorY = params.y2;
  };

  const rapidTo = (layer: ToolpathLayerId, stageOrder: number, partUid: string, x: number, y: number) => {
    if (dist(cursorX, cursorY, x, y) > 0.01) {
      pushSeg({
        layer,
        stageOrder,
        motionType: 'RAPID',
        partUid,
        x1: cursorX,
        y1: cursorY,
        x2: x,
        y2: y,
        zMm: 5,
        feedMmMin: rapidFeed,
      });
    }
  };

  for (const placed of sheet.parts) {
    const p = placed.part;
    const holes = Math.max(0, p.internalHolesCount);

    // 1. Internal hole cuts (-kerf/2 inner compensation) with lead-in
    if (holes > 0) {
      const cols = Math.min(holes, 4);
      const rows = Math.ceil(holes / cols);
      let emitted = 0;
      for (let r = 0; r < rows && emitted < holes; r++) {
        for (let c = 0; c < cols && emitted < holes; c++) {
          const hx = placed.xMm + ((c + 1) / (cols + 1)) * placed.placedWidthMm;
          const hy = placed.yMm + ((r + 1) / (rows + 1)) * placed.placedHeightMm;
          const holeR = Math.max(1.5, 4.5 - halfKerf);
          const actualLead = Math.min(leadInMm, holeR * 0.75);
          const leadStartX = hx + holeR - actualLead;

          rapidTo('LASER_LEAD_IN', 1, p.partUid, leadStartX, hy);
          pushSeg({
            layer: 'LASER_LEAD_IN',
            stageOrder: 1,
            motionType: 'LEAD_IN',
            partUid: p.partUid,
            x1: leadStartX,
            y1: hy,
            x2: hx + holeR,
            y2: hy,
            zMm: 0,
            feedMmMin: Math.round(feedRate * 0.65),
            kerfOffsetMm: -halfKerf,
          });

          const steps = 12;
          for (let s = 0; s < steps; s++) {
            const a1 = (s / steps) * Math.PI * 2;
            const a2 = ((s + 1) / steps) * Math.PI * 2;
            pushSeg({
              layer: 'LASER_KERF_INNER',
              stageOrder: 2,
              motionType: 'CUT',
              partUid: p.partUid,
              x1: hx + Math.cos(a1) * holeR,
              y1: hy + Math.sin(a1) * holeR,
              x2: hx + Math.cos(a2) * holeR,
              y2: hy + Math.sin(a2) * holeR,
              zMm: 0,
              feedMmMin: feedRate,
              kerfOffsetMm: -halfKerf,
            });
          }
          emitted++;
        }
      }
    }

    // 2. Outer perimeter (+kerf/2 outer compensation) with explicit leadInMm approach
    const x1 = Math.max(0, placed.xMm - halfKerf);
    const y1 = Math.max(0, placed.yMm - halfKerf);
    const x2 = Math.min(sheet.sheetWidthMm, placed.xMm + placed.placedWidthMm + halfKerf);
    const y2 = Math.min(sheet.sheetHeightMm, placed.yMm + placed.placedHeightMm + halfKerf);
    const leadStartX = Math.max(0, x1 - leadInMm);

    rapidTo('LASER_LEAD_IN', 1, p.partUid, leadStartX, y1);
    pushSeg({
      layer: 'LASER_LEAD_IN',
      stageOrder: 1,
      motionType: 'LEAD_IN',
      partUid: p.partUid,
      x1: leadStartX,
      y1,
      x2: x1,
      y2: y1,
      zMm: 0,
      feedMmMin: Math.round(feedRate * 0.7),
      kerfOffsetMm: +halfKerf,
    });

    const edges: Array<[number, number, number, number]> = [
      [x1, y1, x2, y1],
      [x2, y1, x2, y2],
      [x2, y2, x1, y2],
      [x1, y2, x1, y1],
    ];
    for (const [ex1, ey1, ex2, ey2] of edges) {
      pushSeg({
        layer: 'LASER_KERF_OUTER',
        stageOrder: 3,
        motionType: 'CUT',
        partUid: p.partUid,
        x1: ex1,
        y1: ey1,
        x2: ex2,
        y2: ey2,
        zMm: 0,
        feedMmMin: feedRate,
        kerfOffsetMm: +halfKerf,
      });
    }
  }

  return segments;
}

export function computeToolpathStats(segments: ToolpathSegment[]): ToolpathStats {
  let cutLengthMm = 0;
  let rapidLengthMm = 0;
  let estimatedDurationSec = 0;
  let holdingTabsCount = 0;
  let dogBonesCount = 0;
  let leadInCount = 0;

  const byLayer = new Map<ToolpathLayerId, ToolpathLayerBreakdown>();

  for (const seg of segments) {
    if (seg.motionType === 'RAPID') {
      rapidLengthMm += seg.lengthMm;
    } else {
      cutLengthMm += seg.lengthMm;
    }
    estimatedDurationSec += seg.durationSec;
    if (seg.isHoldingTab) holdingTabsCount++;
    if (seg.isDogBone) dogBonesCount++;
    if (seg.motionType === 'LEAD_IN') leadInCount++;

    const existing = byLayer.get(seg.layer);
    if (existing) {
      existing.segmentCount++;
      if (seg.motionType !== 'RAPID') {
        existing.cutLengthMm = +(existing.cutLengthMm + seg.lengthMm).toFixed(1);
      }
      existing.durationSec = +(existing.durationSec + seg.durationSec).toFixed(2);
    } else {
      const meta = TOOLPATH_LAYER_META[seg.layer];
      byLayer.set(seg.layer, {
        layer: seg.layer,
        label: meta.label,
        stageOrder: meta.stageOrder,
        segmentCount: 1,
        cutLengthMm: seg.motionType !== 'RAPID' ? +seg.lengthMm.toFixed(1) : 0,
        durationSec: +seg.durationSec.toFixed(2),
        color: meta.color,
      });
    }
  }

  return {
    totalSegments: segments.length,
    cutLengthMm: +cutLengthMm.toFixed(1),
    rapidLengthMm: +rapidLengthMm.toFixed(1),
    estimatedDurationSec: +estimatedDurationSec.toFixed(1),
    holdingTabsCount,
    dogBonesCount,
    leadInCount,
    layerBreakdown: Array.from(byLayer.values()).sort((a, b) => a.stageOrder - b.stageOrder),
  };
}
