import { describe, expect, it } from 'vitest';
import {
  CIRCUIT_CANVAS_H,
  CIRCUIT_CANVAS_W,
  getCircuitNodeCanvasRects,
  getFsmNodeCanvasRects,
  hitTestCircuitBoardUv,
} from '../workflow/circuitBoardHitTest';
import { evaluateCertificationStateMachine } from '../workflow/certificationStateMachine';
import { evaluateProjectCircuit, type ProjectCircuitInput } from '../workflow/projectCircuit';
import { DEFAULT_NESTING_OPTIONS } from '../skylark/catalog';
import { COMMUNITY_PRESETS } from '../skylark/presets';
import { deriveCommunityCutList } from '../nesting/cutListPipeline';
import { DEFAULT_ROBOT_FLEET } from '../robotics/robotCatalog';
import { deriveRobotWoodParts } from '../robotics/robotDeriver';
import { INITIAL_REBAR_H2_CERT_STATE } from '../robotics/rebarH2Engine';
import { INITIAL_STOCK_CHECKLIST } from '../workflow/unifiedPipeline';

const BASE_CUT = deriveCommunityCutList(
  COMMUNITY_PRESETS[0],
  DEFAULT_NESTING_OPTIONS,
  deriveRobotWoodParts(DEFAULT_ROBOT_FLEET),
  'COMBINED'
);

const BASE_INPUT: ProjectCircuitInput = {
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
  cutList: BASE_CUT,
  stockChecklist: { ...INITIAL_STOCK_CHECKLIST },
  badges: [
    { bayId: 'ZONING_SAFETY', title: 'Zoning', score: 0, criticalFaults: 0, passed: false },
    { bayId: 'WOOD_CNC', title: 'Wood CNC', score: 0, criticalFaults: 0, passed: false },
    { bayId: 'WELDING', title: 'Welding', score: 0, criticalFaults: 0, passed: false },
    { bayId: 'LASER', title: 'Laser', score: 0, criticalFaults: 0, passed: false },
    { bayId: 'MACHINING', title: 'Machining', score: 0, criticalFaults: 0, passed: false },
    { bayId: 'ROBOT_ASSEMBLY', title: 'Robot Asm', score: 0, criticalFaults: 0, passed: false },
    { bayId: 'ROBOT_TESTING', title: 'Robot Test', score: 0, criticalFaults: 0, passed: false },
    { bayId: 'REBAR_H2_ARM', title: 'Rebar H2', score: 0, criticalFaults: 0, passed: false },
  ],
  rebarH2ArmCert: { ...INITIAL_REBAR_H2_CERT_STATE },
  hasExportedShopPacket: false,
  hasSignedWikihouseCert: false,
  hasSignedMasterCert: false,
  hasSignedRobotPassport: false,
};

describe('3D/VR Holographic Circuit Board UV Raycast Hit-Testing', () => {
  it('resolves every single Circuit Task node center UV to the exact node id and target station', () => {
    const circuit = evaluateProjectCircuit(BASE_INPUT, 'ROBOT');
    const fsm = evaluateCertificationStateMachine(BASE_INPUT, 'ROBOT');
    const rects = getCircuitNodeCanvasRects(circuit);
    expect(rects).toHaveLength(7);

    for (const r of rects) {
      const u = (r.x + r.w / 2) / CIRCUIT_CANVAS_W;
      const v = 1 - (r.y + r.h / 2) / CIRCUIT_CANVAS_H;
      const hit = hitTestCircuitBoardUv(u, v, 'CIRCUIT', circuit, fsm);
      expect(hit?.id).toBe(r.id);
      expect(hit?.kind).toBe('CIRCUIT_NODE');
    }

    // Center gauge / empty margin should not falsely trigger a node
    expect(hitTestCircuitBoardUv(0.5, 0.5, 'CIRCUIT', circuit, fsm)).toBeNull();
  });

  it('resolves every single Certification FSM state box center UV (including S3_SAFETY_LOCKOUT)', () => {
    const circuit = evaluateProjectCircuit(BASE_INPUT, 'ROBOT');
    const fsm = evaluateCertificationStateMachine(BASE_INPUT, 'ROBOT');
    const rects = getFsmNodeCanvasRects(fsm);
    expect(rects).toHaveLength(7);

    for (const r of rects) {
      const u = (r.x + r.w / 2) / CIRCUIT_CANVAS_W;
      const v = 1 - (r.y + r.h / 2) / CIRCUIT_CANVAS_H;
      const hit = hitTestCircuitBoardUv(u, v, 'STATE_MACHINE', circuit, fsm);
      expect(hit?.id).toBe(r.id);
      expect(hit?.kind).toBe('FSM_STATE');
    }

    // Empty top-left corner returns null
    expect(hitTestCircuitBoardUv(0.01, 0.99, 'STATE_MACHINE', circuit, fsm)).toBeNull();
  });
});
