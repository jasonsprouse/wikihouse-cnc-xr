import { describe, expect, it } from 'vitest';
import {
  deriveBuildingBlockSchedule,
  expandBuildingToFlatParts,
  validateBuildingConfig,
} from '../skylark/blockDeriver';
import { COMMUNITY_PRESETS } from '../skylark/presets';
import type { BuildingConfig } from '../skylark/types';

describe('WikiHouse Skylark Block Deriver', () => {
  it('validates clean preset buildings with zero structural errors', () => {
    for (const preset of COMMUNITY_PRESETS) {
      for (const building of preset.buildings) {
        const errors = validateBuildingConfig(building).filter((i) => i.severity === 'ERROR');
        expect(errors).toHaveLength(0);
      }
    }
  });

  it('rejects 2-storey Skylark 200 and unsupported L-span on Skylark 200', () => {
    const invalid: BuildingConfig = {
      ...COMMUNITY_PRESETS[2].buildings[0],
      series: 'SKYLARK_200',
      storeys: 2,
      spanCode: 'L',
    };
    const issues = validateBuildingConfig(invalid);
    const codes = issues.map((i) => i.code);
    expect(codes).toContain('STOREY_LIMIT');
    expect(codes).toContain('SPAN_UNSUPPORTED');
  });

  it('flags shear-wall deficit when openings exceed safe structural allowance', () => {
    const overOpened: BuildingConfig = {
      ...COMMUNITY_PRESETS[2].buildings[0],
      windows1200: 14,
      doors1200: 4,
    };
    const issues = validateBuildingConfig(overOpened);
    expect(issues.some((i) => i.code === 'SHEAR_WALL_DEFICIT')).toBe(true);
  });

  it('derives deterministic block counts and keeps every flat part within 2400 x 1180 mm usable sheet bounds', () => {
    const bldg = COMMUNITY_PRESETS[0].buildings[0]; // 2-storey Skylark 250 M-span Gable
    const sched = deriveBuildingBlockSchedule(bldg);
    expect(sched.totalBlocks).toBeGreaterThan(60);
    expect(sched.entries.some((e) => e.category === 'CONNECTOR' && e.quantity > 100)).toBe(true);
    expect(sched.entries.some((e) => e.category === 'GABLE')).toBe(true);

    const parts = expandBuildingToFlatParts(sched, bldg);
    expect(parts.length).toBeGreaterThan(250);

    for (const part of parts) {
      expect(part.widthMm).toBeLessThanOrEqual(2400);
      expect(part.heightMm).toBeLessThanOrEqual(1180);
      expect(part.thicknessMm).toBe(18);
    }
  });
});
