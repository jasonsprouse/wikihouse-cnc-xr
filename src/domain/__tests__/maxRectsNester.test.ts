import { describe, expect, it } from 'vitest';
import { DEFAULT_NESTING_OPTIONS } from '../skylark/catalog';
import { COMMUNITY_PRESETS } from '../skylark/presets';
import { deriveCommunityCutList } from '../nesting/cutListPipeline';

describe('2D MaxRects CNC Sheet Nester & Cut-List Pipeline', () => {
  it('places 100% of derived parts with zero overlaps, enforced margins, and respected grain locks', () => {
    const preset = COMMUNITY_PRESETS[0]; // Meadowbrook Courtyard (4 homes)
    const result = deriveCommunityCutList(preset, DEFAULT_NESTING_OPTIONS);

    expect(result.totalSheets).toBeGreaterThan(10);
    const placedTotal = result.sheets.reduce((sum, s) => sum + s.parts.length, 0);
    expect(placedTotal).toBe(result.totalPartCount);

    for (const sheet of result.sheets) {
      expect(sheet.utilizationPct).toBeGreaterThan(0);
      expect(sheet.utilizationPct).toBeLessThanOrEqual(100);
      expect(sheet.estimatedCutTimeSec).toBeGreaterThan(60);

      for (let i = 0; i < sheet.parts.length; i++) {
        const a = sheet.parts[i];
        // Strict vacuum margin compliance
        expect(a.xMm).toBeGreaterThanOrEqual(sheet.marginMm);
        expect(a.yMm).toBeGreaterThanOrEqual(sheet.marginMm);
        expect(a.xMm + a.placedWidthMm).toBeLessThanOrEqual(
          sheet.sheetWidthMm - sheet.marginMm
        );
        expect(a.yMm + a.placedHeightMm).toBeLessThanOrEqual(
          sheet.sheetHeightMm - sheet.marginMm
        );

        // Grain lock compliance
        if (a.part.grainLocked) {
          expect(a.rotated).toBe(false);
        }

        // Pairwise non-overlap AABB check
        for (let j = i + 1; j < sheet.parts.length; j++) {
          const b = sheet.parts[j];
          const overlapX = a.xMm < b.xMm + b.placedWidthMm && a.xMm + a.placedWidthMm > b.xMm;
          const overlapY = a.yMm < b.yMm + b.placedHeightMm && a.yMm + a.placedHeightMm > b.yMm;
          expect(overlapX && overlapY).toBe(false);
        }
      }
    }
  });

  it('pools sheets across buildings at least as efficiently as per-building batching', () => {
    const preset = COMMUNITY_PRESETS[0];
    const result = deriveCommunityCutList(preset, {
      ...DEFAULT_NESTING_OPTIONS,
      batchMode: 'COMMUNITY_POOLED',
    });

    expect(result.batchComparison.pooledSheets).toBeLessThanOrEqual(
      result.batchComparison.perBuildingSheets
    );
    expect(result.batchComparison.sheetsSavedByPooling).toBeGreaterThanOrEqual(0);
  });
});
