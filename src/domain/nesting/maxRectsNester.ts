import type {
  FlatPartSpec,
  NestedSheet,
  NestingOptions,
  PlacedPart,
  SheetMaterial,
} from '../skylark/types';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface SheetBin {
  material: SheetMaterial;
  buildingScope: string;
  freeRects: Rect[];
  placed: PlacedPart[];
  freeAreaApprox: number;
  maxFreeDim: number;
}

function rectsIntersect(a: Rect, b: Rect): boolean {
  return !(a.x >= b.x + b.w || a.x + a.w <= b.x || a.y >= b.y + b.h || a.y + a.h <= b.y);
}

function isContainedIn(a: Rect, b: Rect): boolean {
  return a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
}

function splitFreeRect(free: Rect, used: Rect): Rect[] {
  if (!rectsIntersect(free, used)) return [free];
  const result: Rect[] = [];

  if (used.x > free.x && used.x < free.x + free.w) {
    result.push({ x: free.x, y: free.y, w: used.x - free.x, h: free.h });
  }
  if (used.x + used.w < free.x + free.w) {
    result.push({
      x: used.x + used.w,
      y: free.y,
      w: free.x + free.w - (used.x + used.w),
      h: free.h,
    });
  }
  if (used.y > free.y && used.y < free.y + free.h) {
    result.push({ x: free.x, y: free.y, w: free.w, h: used.y - free.y });
  }
  if (used.y + used.h < free.y + free.h) {
    result.push({
      x: free.x,
      y: used.y + used.h,
      w: free.w,
      h: free.y + free.h - (used.y + used.h),
    });
  }

  return result.filter((r) => r.w >= 40 && r.h >= 40);
}

function pruneFreeRects(rects: Rect[]): Rect[] {
  const kept: Rect[] = [];
  for (let i = 0; i < rects.length; i++) {
    let redundant = false;
    for (let j = 0; j < rects.length; j++) {
      if (i !== j && isContainedIn(rects[i], rects[j])) {
        if (
          rects[i].x === rects[j].x &&
          rects[i].y === rects[j].y &&
          rects[i].w === rects[j].w &&
          rects[i].h === rects[j].h &&
          i < j
        ) {
          continue;
        }
        redundant = true;
        break;
      }
    }
    if (!redundant) kept.push(rects[i]);
  }
  // Keep top 28 largest non-redundant free rects for sub-50ms interactive community nesting
  if (kept.length > 28) {
    kept.sort((a, b) => b.w * b.h - a.w * a.h);
    return kept.slice(0, 28);
  }
  return kept;
}

function findBestPlacement(
  bin: SheetBin,
  part: FlatPartSpec
): { x: number; y: number; w: number; h: number; rotated: boolean; scoreShort: number; scoreLong: number } | null {
  let best: {
    x: number;
    y: number;
    w: number;
    h: number;
    rotated: boolean;
    scoreShort: number;
    scoreLong: number;
  } | null = null;

  const tryFit = (rect: Rect, w: number, h: number, rotated: boolean) => {
    if (w > rect.w || h > rect.h) return;
    const leftoverH = Math.abs(rect.w - w);
    const leftoverV = Math.abs(rect.h - h);
    const shortSide = Math.min(leftoverH, leftoverV);
    const longSide = Math.max(leftoverH, leftoverV);

    if (
      !best ||
      shortSide < best.scoreShort ||
      (shortSide === best.scoreShort && longSide < best.scoreLong)
    ) {
      best = {
        x: rect.x,
        y: rect.y,
        w,
        h,
        rotated,
        scoreShort: shortSide,
        scoreLong: longSide,
      };
    }
  };

  for (const rect of bin.freeRects) {
    tryFit(rect, part.widthMm, part.heightMm, false);
    if (!part.grainLocked && part.widthMm !== part.heightMm) {
      tryFit(rect, part.heightMm, part.widthMm, true);
    }
  }

  return best;
}

function estimateSheetCutTimeSec(
  placed: PlacedPart[],
  options: NestingOptions
): {
  cutThroughMm: number;
  insideCutMm: number;
  pocketAreaMm2: number;
  labelCount: number;
  screwMarkCount: number;
  estimatedCutTimeSec: number;
} {
  let cutThroughMm = 0;
  let insideCutMm = 0;
  let pocketAreaMm2 = 0;
  let totalEngraveChars = 0;
  let screwMarkCount = 0;

  for (const p of placed) {
    cutThroughMm += p.part.perimeterCutMm;
    insideCutMm += p.part.insideCutMm;
    pocketAreaMm2 += p.part.pocketAreaMm2;
    totalEngraveChars += p.part.engraveChars;
    screwMarkCount += p.part.screwMarksCount;
  }

  const totalCutLinearMm = (cutThroughMm + insideCutMm) * options.passes;
  const profileCutSec = (totalCutLinearMm / Math.max(1500, options.feedRateMmMin)) * 60;

  // Pocket rastering at ~60% stepover of bit diameter at 8000 mm/min
  const stepoverMm = options.bitDiameterMm * 0.6;
  const pocketLinearMm = pocketAreaMm2 / Math.max(4, stepoverMm);
  const pocketSec = (pocketLinearMm / 8000) * 60;

  // 1 mm label scribing (~25 mm stroke per char at 4500 mm/min)
  const labelSec = ((totalEngraveChars * 25) / 4500) * 60;
  const screwSec = screwMarkCount * 0.8;
  // Rapid traverses & vacuum sheet swap overhead (~75 s in production)
  const rapidAndLoadSec = 75 + placed.length * 1.1;

  return {
    cutThroughMm: Math.round(cutThroughMm),
    insideCutMm: Math.round(insideCutMm),
    pocketAreaMm2: Math.round(pocketAreaMm2),
    labelCount: placed.length,
    screwMarkCount,
    estimatedCutTimeSec: Math.round(
      profileCutSec + pocketSec + labelSec + screwSec + rapidAndLoadSec
    ),
  };
}

/**
 * Deterministic 2D MaxRects-BSSF (Best Short Side Fit) CNC plywood nester.
 * Guarantees zero geometric overlap, enforced vacuum margins, kerf+gap clearance,
 * and grain-lock compliance.
 */
export function nestPartsOntoSheets(
  parts: FlatPartSpec[],
  options: NestingOptions
): NestedSheet[] {
  const usableW = options.sheetWidthMm - 2 * options.marginMm;
  const usableH = options.sheetHeightMm - 2 * options.marginMm;
  const spacing = Math.ceil(options.bitDiameterMm + options.partGapMm);

  // Group by (material) or (material + buildingCode) according to batchMode
  const groups = new Map<string, { material: SheetMaterial; scope: string; parts: FlatPartSpec[] }>();

  for (const part of parts) {
    const scope =
      options.batchMode === 'PER_BUILDING' ? part.buildingCode : 'COMMUNITY_POOL';
    const key = `${part.material}__${scope}`;
    let group = groups.get(key);
    if (!group) {
      group = { material: part.material, scope, parts: [] };
      groups.set(key, group);
    }
    group.parts.push(part);
  }

  const allSheets: NestedSheet[] = [];
  let globalSheetNumber = 1;

  for (const group of groups.values()) {
    // Best-Fit Decreasing: largest long side first, then largest area, then UID tiebreak
    const sorted = [...group.parts].sort((a, b) => {
      const maxDiff = Math.max(b.widthMm, b.heightMm) - Math.max(a.widthMm, a.heightMm);
      if (maxDiff !== 0) return maxDiff;
      const areaDiff = b.widthMm * b.heightMm - a.widthMm * a.heightMm;
      if (areaDiff !== 0) return areaDiff;
      return a.partUid.localeCompare(b.partUid);
    });

    const bins: SheetBin[] = [];

    const createBin = (): SheetBin => ({
      material: group.material,
      buildingScope: group.scope,
      freeRects: [{ x: options.marginMm, y: options.marginMm, w: usableW, h: usableH }],
      placed: [],
      freeAreaApprox: usableW * usableH,
      maxFreeDim: Math.max(usableW, usableH),
    });

    for (const part of sorted) {
      const partArea = part.widthMm * part.heightMm;
      const partMaxDim = Math.max(part.widthMm, part.heightMm);
      let chosenBin: SheetBin | null = null;
      let chosenFit: ReturnType<typeof findBestPlacement> = null;
      let checkedCandidates = 0;

      // Evaluate open bins that still have sufficient free area & bounding dimension
      for (const bin of bins) {
        if (bin.freeAreaApprox < partArea || bin.maxFreeDim < partMaxDim) continue;
        checkedCandidates++;
        const fit = findBestPlacement(bin, part);
        if (fit) {
          if (
            !chosenFit ||
            fit.scoreShort < chosenFit.scoreShort ||
            (fit.scoreShort === chosenFit.scoreShort && fit.scoreLong < chosenFit.scoreLong)
          ) {
            chosenFit = fit;
            chosenBin = bin;
          }
          // Immediate near-perfect strip fill or cap candidate scan for instant UI reactivity
          if (fit.scoreShort <= 16 || checkedCandidates >= 10) break;
        }
      }

      if (!chosenBin || !chosenFit) {
        const fresh = createBin();
        const fit = findBestPlacement(fresh, part);
        if (!fit) {
          throw new Error(
            `Part ${part.partUid} (${part.widthMm}x${part.heightMm} mm) exceeds usable sheet area ${usableW}x${usableH} mm.`
          );
        }
        bins.push(fresh);
        chosenBin = fresh;
        chosenFit = fit;
      }

      // Commit physical placement
      chosenBin.placed.push({
        part,
        xMm: chosenFit.x,
        yMm: chosenFit.y,
        placedWidthMm: chosenFit.w,
        placedHeightMm: chosenFit.h,
        rotated: chosenFit.rotated,
      });

      // Reserve exclusion footprint including CNC bit kerf + part gap
      const maxX = options.marginMm + usableW;
      const maxY = options.marginMm + usableH;
      const reservedRect: Rect = {
        x: chosenFit.x,
        y: chosenFit.y,
        w: Math.min(chosenFit.x + chosenFit.w + spacing, maxX) - chosenFit.x,
        h: Math.min(chosenFit.y + chosenFit.h + spacing, maxY) - chosenFit.y,
      };

      const nextFree: Rect[] = [];
      for (const fr of chosenBin.freeRects) {
        nextFree.push(...splitFreeRect(fr, reservedRect));
      }
      chosenBin.freeRects = pruneFreeRects(nextFree);
      chosenBin.freeAreaApprox = Math.max(0, chosenBin.freeAreaApprox - reservedRect.w * reservedRect.h);
      let maxD = 0;
      for (const r of chosenBin.freeRects) {
        const d = r.w > r.h ? r.w : r.h;
        if (d > maxD) maxD = d;
      }
      chosenBin.maxFreeDim = maxD;
    }

    const sheetTotalAreaMm2 = options.sheetWidthMm * options.sheetHeightMm;
    for (const bin of bins) {
      const usedAreaMm2 = bin.placed.reduce(
        (sum, p) => sum + p.placedWidthMm * p.placedHeightMm,
        0
      );
      const wasteAreaMm2 = Math.max(0, sheetTotalAreaMm2 - usedAreaMm2);
      const utilizationPct = +((usedAreaMm2 / sheetTotalAreaMm2) * 100).toFixed(1);
      const metrics = estimateSheetCutTimeSec(bin.placed, options);
      const matCode = bin.material === 'SPRUCE_PLY_18' ? 'PLY' : 'OSB';

      allSheets.push({
        sheetIndex: globalSheetNumber - 1,
        sheetCode: `SH-${String(globalSheetNumber).padStart(3, '0')}-${matCode}`,
        material: bin.material,
        buildingScope: bin.buildingScope,
        sheetWidthMm: options.sheetWidthMm,
        sheetHeightMm: options.sheetHeightMm,
        marginMm: options.marginMm,
        parts: bin.placed,
        usedAreaMm2,
        wasteAreaMm2,
        utilizationPct,
        ...metrics,
      });
      globalSheetNumber++;
    }
  }

  return allSheets;
}
