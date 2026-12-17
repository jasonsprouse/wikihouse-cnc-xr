import { describe, expect, it } from 'vitest';
import {
  evaluateCertificationStateMachine,
  renderCertificationStateDiagramSvg,
} from '../workflow/certificationStateMachine';
import type { ProjectCircuitInput } from '../workflow/projectCircuit';
import { DEFAULT_NESTING_OPTIONS } from '../skylark/catalog';
import { COMMUNITY_PRESETS, WIKIHOUSE_DESIGNS } from '../skylark/presets';
import { deriveCommunityCutList } from '../nesting/cutListPipeline';
import { DEFAULT_ROBOT_FLEET, ROBOT_DESIGNS } from '../robotics/robotCatalog';
import { deriveRobotWoodParts } from '../robotics/robotDeriver';
import { INITIAL_REBAR_H2_CERT_STATE } from '../robotics/rebarH2Engine';
import { INITIAL_STOCK_CHECKLIST } from '../workflow/unifiedPipeline';
import type { BayBadgeScore } from '../makerspace/makerspaceCertification';

function makeBadges(passedIds: string[] = []): BayBadgeScore[] {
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
  return all.map((bayId) => ({
    bayId,
    title: bayId,
    score: passedIds.includes(bayId) ? 100 : 0,
    criticalFaults: 0,
    passed: passedIds.includes(bayId),
  }));
}

const CACHED_CUT_LIST = deriveCommunityCutList(
  COMMUNITY_PRESETS[0],
  DEFAULT_NESTING_OPTIONS,
  deriveRobotWoodParts(DEFAULT_ROBOT_FLEET),
  'COMBINED'
);

function makeInput(overrides: Partial<ProjectCircuitInput> = {}): ProjectCircuitInput {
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

describe('Per-House & Per-Robot Certification State-Change Machine (FSM)', () => {
  it('generates distinct tailored FSM diagrams for all 5 WikiHouse designs and all 5 Robot designs', () => {
    for (const wh of WIKIHOUSE_DESIGNS) {
      const fsm = evaluateCertificationStateMachine(
        makeInput({ activeWikihouseDesignId: wh.id }),
        'WIKIHOUSE'
      );
      expect(fsm.projectCode).toBe(wh.code);
      expect(fsm.nodes).toHaveLength(7);
      expect(fsm.transitions.length).toBeGreaterThanOrEqual(8);
      const svg = renderCertificationStateDiagramSvg(fsm);
      expect(svg).toContain(wh.code);
      expect(svg).toContain('CERTIFICATION STATE MACHINE');
    }

    for (const rbt of ROBOT_DESIGNS) {
      const fsm = evaluateCertificationStateMachine(
        makeInput({
          activeRobotDesignId: rbt.id,
          robotFleet: {
            ...DEFAULT_ROBOT_FLEET,
            activeUnit: {
              ...DEFAULT_ROBOT_FLEET.activeUnit,
              baseId: rbt.baseId,
              payloadId: rbt.payloadId,
              chassisMaterial: rbt.chassisMaterial,
            },
          },
        }),
        'ROBOT'
      );
      expect(fsm.projectCode).toBe(rbt.code);
      expect(fsm.credentialSchema).toBe('wikihouse-modular-robot-passport/1.0');
      const svg = renderCertificationStateDiagramSvg(fsm);
      expect(svg).toContain(rbt.code);
    }
  });

  it('transitions into S3_SAFETY_LOCKOUT on ASTM A615 / Solid Roof traps and advances to S6_CREDENTIAL_VERIFIED when certified', () => {
    const trapped = evaluateCertificationStateMachine(
      makeInput({
        rebarH2ArmCert: {
          ...INITIAL_REBAR_H2_CERT_STATE,
          rebarGradeSelected: 'ASTM_A615_TRAP',
          fuelCellBayVentilation: 'SOLID_ROOF_TRAP',
        },
      }),
      'ROBOT'
    );
    expect(trapped.currentStateId).toBe('S3_SAFETY_LOCKOUT');
    expect(trapped.activeFaultReason).toContain('ASTM A615');
    expect(trapped.activeFaultReason).toContain('Solid H2 roof');

    const ready = evaluateCertificationStateMachine(
      makeInput({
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
      }),
      'ROBOT'
    );
    expect(ready.currentStateId).toBe('S5_READY_TO_SIGN');

    const verified = evaluateCertificationStateMachine(
      makeInput({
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
    expect(verified.currentStateId).toBe('S6_CREDENTIAL_VERIFIED');
    expect(verified.completionPct).toBe(100);
  });
});
