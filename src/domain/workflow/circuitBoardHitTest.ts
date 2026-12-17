import type { FabricationBayId } from '../makerspace/types';
import type {
  CertificationFsmNode,
  CertificationStateMachineModel,
} from './certificationStateMachine';
import {
  computeCircuitLayout,
  type CircuitTaskNode,
  type ProjectCircuitModel,
} from './projectCircuit';
import type { WorkspaceTab } from './unifiedPipeline';

export const CIRCUIT_CANVAS_W = 1280;
export const CIRCUIT_CANVAS_H = 720;

export interface CircuitCanvasRect {
  id: string;
  label: string;
  detail: string;
  x: number;
  y: number;
  w: number;
  h: number;
  targetTab: WorkspaceTab;
  targetBay?: FabricationBayId;
  kind: 'CIRCUIT_NODE' | 'FSM_STATE';
}

export function mapFsmLogicalX(x: number): number {
  return Math.round((x / 920) * (CIRCUIT_CANVAS_W - 64) + 32);
}

export function mapFsmLogicalY(y: number): number {
  return Math.round(((y - 52) / 388) * 535 + 104);
}

export function getCircuitNodeCanvasRects(
  circuit: ProjectCircuitModel
): CircuitCanvasRect[] {
  const cx = CIRCUIT_CANVAS_W / 2;
  const cy = 378;
  const rx = 445;
  const ry = 212;
  const boxW = 204;
  const boxH = 88;
  const points = computeCircuitLayout(circuit.nodes, cx, cy, rx, ry);

  return points.map(({ node, x, y }: { node: CircuitTaskNode; x: number; y: number }) => ({
    id: node.id,
    label: `${node.step}. ${node.shortLabel} (${node.completionPct}%)`,
    detail: node.detail,
    x: x - boxW / 2,
    y: y - boxH / 2,
    w: boxW,
    h: boxH,
    targetTab: node.targetTab,
    targetBay: node.targetBay,
    kind: 'CIRCUIT_NODE',
  }));
}

export function getFsmNodeCanvasRects(
  fsm: CertificationStateMachineModel
): CircuitCanvasRect[] {
  const boxW = 216;
  const boxH = 96;
  return fsm.nodes.map((node: CertificationFsmNode) => {
    const nx = mapFsmLogicalX(node.x);
    const ny = mapFsmLogicalY(node.y);
    return {
      id: node.id,
      label: `${node.code} · ${node.label} (${node.completionPct}%)`,
      detail: node.detail,
      x: nx - boxW / 2,
      y: ny - boxH / 2,
      w: boxW,
      h: boxH,
      targetTab: node.targetTab,
      targetBay: node.targetBay,
      kind: 'FSM_STATE',
    };
  });
}

/**
 * Pure UV hit-test mapping Three.js PlaneGeometry UV (u in [0,1], v in [0,1] bottom-up)
 * to the exact Circuit Task node or Certification FSM state box on the 1280x720 3D/VR CanvasTexture.
 */
export function hitTestCircuitBoardUv(
  u: number,
  v: number,
  viewMode: 'CIRCUIT' | 'STATE_MACHINE',
  circuit: ProjectCircuitModel,
  fsm: CertificationStateMachineModel
): CircuitCanvasRect | null {
  if (!Number.isFinite(u) || !Number.isFinite(v)) return null;
  const px = u * CIRCUIT_CANVAS_W;
  const py = (1 - v) * CIRCUIT_CANVAS_H;

  const rects =
    viewMode === 'STATE_MACHINE'
      ? getFsmNodeCanvasRects(fsm)
      : getCircuitNodeCanvasRects(circuit);

  for (const r of rects) {
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
      return r;
    }
  }
  return null;
}
