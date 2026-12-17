import { describe, expect, it } from 'vitest';
import {
  evaluateProjectCircuit,
  renderProjectCircuitSvg,
  type ProjectCircuitInput,
} from '../workflow/projectCircuit';
import { DEFAULT_NESTING_OPTIONS } from '../skylark/catalog';
import { COMMUNITY_PRESETS } from '../skylark/presets';
import { deriveCommunityCutList } from '../nesting/cutListPipeline';
import { DEFAULT_ROBOT_FLEET } from '../robotics/robotCatalog';
import { deriveRobotWoodParts } from '../robotics/robotDeriver';
import { INITIAL_REBAR_H2_CERT_STATE } from '../robotics/rebarH2Engine';
import { INITIAL_STOCK_CHECKLIST } from '../workflow/unifiedPipeline';
import type { BayBadgeScore } from '../makerspace/makerspaceCertification';

function makeBadges(passedIds: string[] = [], scoreOverride?: Record<string, number>): BayBadgeScore[] {
  const all = [
    'ZONING_SAFETY',
    'WOOD_CNC',
    'WELDING',
    'LASER',
    'MACHINING',
    'ROBOT_ASSEMBLY',
    'ROBOT_TESTING',
    'REBAR_H2_ARM',
  ] as const;

  return all.map((bayId) => {
    const passed = passedIds.includes(bayId);
    const score = passed ? 100 : (scoreOverride?.[bayId] ?? 0);
    return {
      bayId,
      title: bayId,
      score,
      criticalFaults: 0,
      passed,
    };
  });
}

const CACHED_CUT_LIST = deriveCommunityCutList(
  COMMUNITY_PRESETS[0],
  DEFAULT_NESTING_OPTIONS,
  deriveRobotWoodParts(DEFAULT_ROBOT_FLEET),
  'COMBINED'
);

function makeBaseInput(overrides: Partial<ProjectCircuitInput> = {}): ProjectCircuitInput {
  return {
    activeWikihouseDesignId: 'WH_TOWNHOUSE_M',
    activeRobotDesignId: 'RBT_REBAR_H2_ARM',
    robotFleet: {
      ...DEFAULT_ROBOT_FLEET,
      activeUnit: {
        ...DEFAULT_ROBOT_FLEET.activeUnit,
        baseId: 'REBAR_H2_QUADRUPED_ARM',
        payloadId: 'REBAR_4DOF_ARM',
        chassisMaterial: 'ASTM_A706_REBAR_TRUSS',
      },
    },
    cutList: CACHED_CUT_LIST,
    stockChecklist: { ...INITIAL_STOCK_CHECKLIST },
    badges: makeBadges(),
    rebarH2ArmCert: { ...INITIAL_REBAR_H2_CERT_STATE },
    hasExportedShopPacket: false,
    hasSignedWikihouseCert: false,
    hasSignedMasterCert: false,
    hasSignedRobotPassport: false,
    ...overrides,
  };
}

describe('Per-Project Circuit Task & Completion Engine', () => {
  it('computes live WikiHouse project circuit tasks and advances smoothly to 100%', () => {
    const start = evaluateProjectCircuit(makeBaseInput(), 'WIKIHOUSE');
    expect(start.projectCode).toBe('WH-M');
    expect(start.nodes).toHaveLength(7);
    expect(start.completionPct).toBeGreaterThan(0);
    expect(start.completionPct).toBeLessThan(100);
    expect(start.nodes[0].status).toBe('COMPLETED');
    expect(start.nodes[1].status).toBe('ACTIVE');

    const complete = evaluateProjectCircuit(
      makeBaseInput({
        stockChecklist: {
          woodSheetsLoaded: true,
          metalStockLoaded: true,
          robotHardwareStaged: true,
        },
        badges: makeBadges(['ZONING_SAFETY', 'WOOD_CNC', 'WELDING', 'LASER']),
        hasExportedShopPacket: true,
        hasSignedWikihouseCert: true,
      }),
      'WIKIHOUSE'
    );
    expect(complete.completionPct).toBe(100);
    expect(complete.completedTasks).toBe(7);
    expect(complete.nodes.every((n) => n.status === 'COMPLETED')).toBe(true);
  });

  it('flags ASTM A615 / Solid Roof traps as BLOCKED on the Rebar H2 Robot Circuit and reaches 100% when certified', () => {
    const blocked = evaluateProjectCircuit(
      makeBaseInput({
        rebarH2ArmCert: {
          ...INITIAL_REBAR_H2_CERT_STATE,
          rebarGradeSelected: 'ASTM_A615_TRAP',
          fuelCellBayVentilation: 'SOLID_ROOF_TRAP',
        },
      }),
      'ROBOT'
    );
    expect(blocked.projectCode).toBe('RBT-05');
    const bay8Node = blocked.nodes.find((n) => n.id === 'RBT_REBAR_H2');
    expect(bay8Node?.status).toBe('BLOCKED');
    expect(blocked.nextTargetBay).toBe('REBAR_H2_ARM');

    const done = evaluateProjectCircuit(
      makeBaseInput({
        stockChecklist: {
          woodSheetsLoaded: true,
          metalStockLoaded: true,
          robotHardwareStaged: true,
        },
        badges: makeBadges([
          'WELDING',
          'LASER',
          'MACHINING',
          'ROBOT_ASSEMBLY',
          'ROBOT_TESTING',
          'REBAR_H2_ARM',
        ]),
        rebarH2ArmCert: {
          ...INITIAL_REBAR_H2_CERT_STATE,
          rebarGradeSelected: 'ASTM_A706_WELDABLE',
          fuelCellBayVentilation: 'OPEN_TOP_VENTILATED',
          h2LeakFaultInjected: false,
          stackOverTempFaultInjected: false,
          eStopFaultInjected: false,
        },
        hasSignedRobotPassport: true,
      }),
      'ROBOT'
    );
    expect(done.completionPct).toBe(100);
    expect(done.completedTasks).toBe(7);
  });

  it('tailors robot fabrication nodes for DIY Birch Quadruped vs Rebar H2 Dog and renders valid SVGs', () => {
    const birch = evaluateProjectCircuit(
      makeBaseInput({
        activeRobotDesignId: 'RBT_BIRCH_DOG',
        robotFleet: DEFAULT_ROBOT_FLEET,
      }),
      'ROBOT'
    );
    expect(birch.projectCode).toBe('RBT-03');
    expect(birch.nodes.some((n) => n.id === 'RBT_ZONING')).toBe(true);
    expect(birch.nodes.some((n) => n.id === 'RBT_REBAR_H2')).toBe(false);

    const combined = evaluateProjectCircuit(makeBaseInput(), 'COMBINED');
    expect(combined.nodes).toHaveLength(7);

    const svg = renderProjectCircuitSvg(combined);
    expect(svg).toContain('<svg');
    expect(svg).toContain(`${combined.completionPct}%`);
    expect(svg).toContain(combined.projectCode);
  });
});
