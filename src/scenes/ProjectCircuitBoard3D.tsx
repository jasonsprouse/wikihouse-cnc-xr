import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useXR } from '@react-three/xr';
import * as THREE from 'three';
import type { FabricationBayId } from '../domain/makerspace/types';
import {
  fsmEdgeColor,
  fsmNodeFill,
  fsmNodeStroke,
  type CertificationStateMachineModel,
} from '../domain/workflow/certificationStateMachine';
import {
  computeCircuitLayout,
  type CircuitNodeStatus,
  type ProjectCircuitModel,
  type ProjectCircuitScope,
} from '../domain/workflow/projectCircuit';
import { useAppStore } from '../state/useAppStore';

function statusColor(status: CircuitNodeStatus): string {
  if (status === 'COMPLETED') return '#10b981';
  if (status === 'ACTIVE') return '#f59e0b';
  if (status === 'BLOCKED') return '#ef4444';
  return '#64748b';
}

function statusFill(status: CircuitNodeStatus): string {
  if (status === 'COMPLETED') return '#052e16';
  if (status === 'ACTIVE') return '#451a03';
  if (status === 'BLOCKED') return '#450a0a';
  return '#0f172a';
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  color: string,
  size = 12
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, -size * 0.55);
  ctx.lineTo(-size, size * 0.55);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function buildCircuitCanvasTexture(
  circuit: ProjectCircuitModel,
  vrPresenting: boolean
): THREE.CanvasTexture {
  const width = 1280;
  const height = 720;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, width, height);

  drawRoundedRect(ctx, 16, 16, width - 32, height - 32, 22);
  ctx.fillStyle = '#0b1220';
  ctx.fill();
  ctx.strokeStyle = vrPresenting ? '#22d3ee' : '#38bdf8';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(30, 41, 59, 0.72)';
  ctx.lineWidth = 1;
  for (let gx = 40; gx < width - 24; gx += 36) {
    ctx.beginPath();
    ctx.moveTo(gx, 92);
    ctx.lineTo(gx, height - 72);
    ctx.stroke();
  }
  for (let gy = 92; gy < height - 72; gy += 36) {
    ctx.beginPath();
    ctx.moveTo(24, gy);
    ctx.lineTo(width - 24, gy);
    ctx.stroke();
  }

  drawRoundedRect(ctx, 20, 20, width - 40, 74, 16);
  ctx.fillStyle = '#0f172a';
  ctx.fill();

  ctx.fillStyle = vrPresenting ? '#22d3ee' : '#f59e0b';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    vrPresenting
      ? `WEBXR HEADSET CIRCUIT · ${circuit.scope}`
      : `PROJECT CIRCUIT TELEMETRY · ${circuit.scope}`,
    42,
    44
  );

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${circuit.projectCode} — ${circuit.projectTitle}`, 42, 74, 820);

  ctx.textAlign = 'right';
  ctx.fillStyle = circuit.completionPct >= 100 ? '#10b981' : '#38bdf8';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(
    `${circuit.completedTasks}/${circuit.totalTasks} TASKS · ${circuit.completionPct}%`,
    width - 42,
    58
  );

  const cx = width / 2;
  const cy = 378;
  const rx = 445;
  const ry = 212;
  const points = computeCircuitLayout(circuit.nodes, cx, cy, rx, ry);

  ctx.save();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  points.forEach((pt, idx) => {
    const next = points[(idx + 1) % points.length];
    const color = statusColor(pt.node.status);
    const energized = pt.node.status === 'COMPLETED';
    const midX = (pt.x + next.x) / 2;
    const midY = (pt.y + next.y) / 2;
    const ctrlX = (midX + cx) * 0.5;
    const ctrlY = (midY + cy) * 0.5;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = energized ? 5 : pt.node.status === 'ACTIVE' || pt.node.status === 'BLOCKED' ? 4 : 2.5;
    if (!energized) ctx.setLineDash([12, 8]);
    ctx.globalAlpha = energized ? 0.95 : 0.72;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.quadraticCurveTo(ctrlX, ctrlY, next.x, next.y);
    ctx.stroke();

    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 8]);
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    ctx.restore();
  });

  const gaugeColor =
    circuit.completionPct >= 100
      ? '#10b981'
      : circuit.completionPct >= 50
        ? '#38bdf8'
        : '#f59e0b';
  const r = 98;

  ctx.beginPath();
  ctx.arc(cx, cy, r + 22, 0, Math.PI * 2);
  ctx.fillStyle = '#020617';
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 18;
  ctx.stroke();

  const startAngle = -Math.PI / 2;
  const endAngle = startAngle + (Math.PI * 2 * circuit.completionPct) / 100;
  if (circuit.completionPct > 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, startAngle, endAngle);
    ctx.strokeStyle = gaugeColor;
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 54px monospace';
  ctx.fillText(`${circuit.completionPct}%`, cx, cy - 10);

  ctx.fillStyle = gaugeColor;
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`${circuit.completedTasks} / ${circuit.totalTasks} COMPLETE`, cx, cy + 32);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(circuit.projectCode, cx, cy + 56);

  points.forEach(({ node, x, y }) => {
    const border = statusColor(node.status);
    const fill = statusFill(node.status);
    const boxW = 204;
    const boxH = 88;
    const bx = x - boxW / 2;
    const by = y - boxH / 2;

    drawRoundedRect(ctx, bx, by, boxW, boxH, 14);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = node.status === 'ACTIVE' || node.status === 'BLOCKED' ? 4.5 : 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(bx + 20, by + 24, 8, 0, Math.PI * 2);
    ctx.fillStyle = border;
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`${node.step}. ${node.shortLabel}`, bx + 36, by + 24, 114);

    ctx.textAlign = 'right';
    ctx.fillStyle = border;
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`${node.completionPct}%`, bx + boxW - 14, by + 24);

    const barW = boxW - 28;
    drawRoundedRect(ctx, bx + 14, by + 44, barW, 10, 5);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    if (node.completionPct > 0) {
      drawRoundedRect(ctx, bx + 14, by + 44, Math.max(10, (barW * node.completionPct) / 100), 10, 5);
      ctx.fillStyle = border;
      ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 14px system-ui, sans-serif';
    const tag =
      node.status === 'COMPLETED'
        ? 'VERIFIED'
        : node.status === 'BLOCKED'
          ? 'SAFETY TRAP'
          : node.status === 'ACTIVE'
            ? 'ACTIVE / NEXT'
            : 'QUEUED';
    ctx.fillText(tag, x, by + 72);
  });

  drawRoundedRect(ctx, 20, height - 68, width - 40, 48, 12);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`NEXT: ${circuit.nextActionLabel}`, 38, height - 44, 780);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 16px monospace';
  ctx.fillText(circuit.subtitle, width - 38, height - 44, 420);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildStateMachineCanvasTexture(
  fsm: CertificationStateMachineModel,
  vrPresenting: boolean
): THREE.CanvasTexture {
  const width = 1280;
  const height = 720;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, width, height);

  drawRoundedRect(ctx, 16, 16, width - 32, height - 32, 22);
  ctx.fillStyle = '#0b1220';
  ctx.fill();
  ctx.strokeStyle = fsm.activeFaultReason ? '#ef4444' : vrPresenting ? '#f59e0b' : '#38bdf8';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(30, 41, 59, 0.7)';
  ctx.lineWidth = 1;
  for (let gx = 40; gx < width - 24; gx += 36) {
    ctx.beginPath();
    ctx.moveTo(gx, 96);
    ctx.lineTo(gx, height - 72);
    ctx.stroke();
  }
  for (let gy = 96; gy < height - 72; gy += 36) {
    ctx.beginPath();
    ctx.moveTo(24, gy);
    ctx.lineTo(width - 24, gy);
    ctx.stroke();
  }

  // Header
  drawRoundedRect(ctx, 20, 20, width - 40, 74, 16);
  ctx.fillStyle = '#0f172a';
  ctx.fill();

  ctx.fillStyle = fsm.activeFaultReason ? '#ef4444' : '#f59e0b';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    vrPresenting
      ? `WEBXR CERTIFICATION STATE MACHINE · ${fsm.scope}`
      : `CERTIFICATION STATE-CHANGE FSM · ${fsm.scope}`,
    42,
    44
  );

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${fsm.projectCode} — ${fsm.projectTitle}`, 42, 74, 780);

  ctx.textAlign = 'right';
  ctx.fillStyle = fsm.activeFaultReason ? '#ef4444' : '#38bdf8';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`STATE: ${fsm.currentStateId} (${fsm.completionPct}%)`, width - 42, 58, 430);

  // Coordinate mapper from 920x440 logical space into 1280x720 canvas
  const sx = (x: number) => Math.round((x / 920) * (width - 64) + 32);
  const sy = (y: number) => Math.round(((y - 52) / 388) * 535 + 104);

  const byId = new Map(fsm.nodes.map((n) => [n.id, n]));

  // Transitions
  fsm.transitions.forEach((tr) => {
    const from = byId.get(tr.from);
    const to = byId.get(tr.to);
    if (!from || !to) return;
    const color = fsmEdgeColor(tr.status, tr.isFaultEdge);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = tr.status === 'TRAVERSED' || tr.status === 'FAULT_TRIPPED' ? 4.5 : 3;
    if (tr.status !== 'TRAVERSED') ctx.setLineDash([10, 7]);

    let x1 = sx(from.x + 88);
    let y1 = sy(from.y);
    let x2 = sx(to.x - 92);
    let y2 = sy(to.y);
    let cx1 = (x1 + x2) / 2;
    let cy1 = (y1 + y2) / 2;
    let lx = cx1;
    let ly = y1 - 22;
    let angle = 0;

    if (tr.id === 'T4_5') {
      x1 = sx(from.x);
      y1 = sy(from.y + 40);
      x2 = sx(to.x + 20);
      y2 = sy(to.y - 42);
      cx1 = sx(from.x);
      cy1 = sy(255);
      lx = sx(776);
      ly = sy(248);
      angle = Math.atan2(y2 - cy1, x2 - cx1);
    } else if (tr.id === 'T5_6') {
      x1 = sx(from.x - 86);
      y1 = sy(from.y);
      x2 = sx(to.x + 92);
      y2 = sy(to.y);
      cx1 = (x1 + x2) / 2;
      cy1 = y1;
      lx = sx(440);
      ly = sy(396);
      angle = Math.PI;
    } else if (tr.id === 'T2_FAULT') {
      x1 = sx(from.x - 16);
      y1 = sy(from.y + 40);
      x2 = sx(to.x + 30);
      y2 = sy(to.y - 42);
      cx1 = sx(520);
      cy1 = sy(250);
      lx = sx(548);
      ly = sy(238);
      angle = Math.atan2(y2 - cy1, x2 - cx1);
    } else if (tr.id === 'T4_FAULT') {
      x1 = sx(from.x - 56);
      y1 = sy(from.y + 40);
      x2 = sx(to.x + 76);
      y2 = sy(to.y - 34);
      cx1 = sx(625);
      cy1 = sy(256);
      lx = sx(640);
      ly = sy(266);
      angle = Math.atan2(y2 - cy1, x2 - cx1);
    } else if (tr.id === 'T_FAULT_RECOVER') {
      x1 = sx(from.x - 42);
      y1 = sy(from.y - 42);
      x2 = sx(to.x - 55);
      y2 = sy(to.y + 42);
      cx1 = sx(425);
      cy1 = sy(235);
      lx = sx(398);
      ly = sy(242);
      angle = Math.atan2(y2 - cy1, x2 - cx1);
    } else {
      angle = Math.atan2(y2 - y1, x2 - x1);
    }

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx1, cy1, x2, y2);
    ctx.stroke();
    ctx.restore();

    drawArrowhead(ctx, x2, y2, angle, color, 13);

    // Guard pill
    drawRoundedRect(ctx, lx - 74, ly - 14, 148, 26, 6);
    ctx.fillStyle = '#020617';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.font = 'bold 13px monospace';
    ctx.fillText(tr.guardLabel, lx, ly, 136);
  });

  // State Nodes
  fsm.nodes.forEach((n) => {
    const border = fsmNodeStroke(n.status);
    const fill = fsmNodeFill(n.status);
    const nx = sx(n.x);
    const ny = sy(n.y);
    const w = 232;
    const h = 108;

    drawRoundedRect(ctx, nx - w / 2, ny - h / 2, w, h, 16);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = n.status === 'CURRENT' || n.status === 'FAULT' ? 4.5 : 3;
    ctx.stroke();

    // Code badge
    drawRoundedRect(ctx, nx - w / 2 + 12, ny - h / 2 + 12, 62, 24, 6);
    ctx.fillStyle = border;
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#020617';
    ctx.font = '900 14px monospace';
    ctx.fillText(n.code, nx - w / 2 + 43, ny - h / 2 + 24);

    ctx.textAlign = 'right';
    ctx.fillStyle = border;
    ctx.font = 'bold 16px monospace';
    ctx.fillText(`${n.completionPct}%`, nx + w / 2 - 14, ny - h / 2 + 24);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(n.label, nx, ny + 8, w - 20);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(n.detail, nx, ny + 34, w - 20);
  });

  // Footer
  drawRoundedRect(ctx, 20, height - 68, width - 40, 48, 12);
  ctx.fillStyle = fsm.activeFaultReason ? '#450a0a' : '#0f172a';
  ctx.fill();
  ctx.strokeStyle = fsm.activeFaultReason ? '#ef4444' : '#334155';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fsm.activeFaultReason ? '#fca5a5' : '#10b981';
  ctx.font = 'bold 17px monospace';
  ctx.fillText(
    fsm.activeFaultReason
      ? `LOCKOUT FAULT: ${fsm.activeFaultReason}`
      : `CREDENTIAL SCHEMA: ${fsm.credentialSchema}`,
    38,
    height - 44,
    840
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('TAP [CIRCUIT / FSM] TO SWITCH VIEW', width - 38, height - 44, 380);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildButtonCapTexture(
  label: string,
  active: boolean,
  accent: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = active ? accent : '#0f172a';
  drawRoundedRect(ctx, 3, 3, 250, 58, 12);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = active ? '#020617' : '#e2e8f0';
  ctx.font = 'bold 21px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 33, 234);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function VrPadButton({
  label,
  active,
  accent,
  position,
  width = 0.37,
  onPress,
}: {
  label: string;
  active: boolean;
  accent: string;
  position: [number, number, number];
  width?: number;
  onPress: () => void;
}) {
  const texture = useMemo(
    () => buildButtonCapTexture(label, active, accent),
    [label, active, accent]
  );

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onPress();
      }}
    >
      <mesh>
        <boxGeometry args={[width, 0.11, 0.035]} />
        <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.02]}>
        <planeGeometry args={[width - 0.015, 0.098]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

export interface ProjectCircuitBoard3DProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  defaultScope?: ProjectCircuitScope;
  vrPresenting?: boolean;
  showStand?: boolean;
}

/**
 * Pure Three.js CanvasTexture 3D & WebXR Holographic Project Circuit + Certification State Machine Board.
 * Zero @react-three/drei <Html> portals — 100% readable & interactive in VR headsets.
 */
export function ProjectCircuitBoard3D({
  position,
  rotation = [0, 0, 0],
  scale = 1,
  defaultScope,
  vrPresenting = false,
  showStand = true,
}: ProjectCircuitBoard3DProps) {
  const showVrCircuitBoard = useAppStore((s) => s.showVrCircuitBoard);
  const activeCircuitScope = useAppStore((s) => s.activeCircuitScope);
  const setActiveCircuitScope = useAppStore((s) => s.setActiveCircuitScope);
  const circuitViewMode = useAppStore((s) => s.circuitViewMode);
  const setCircuitViewMode = useAppStore((s) => s.setCircuitViewMode);
  const getProjectCircuit = useAppStore((s) => s.getProjectCircuit);
  const getCertificationStateMachine = useAppStore((s) => s.getCertificationStateMachine);
  const openBayInXrLab = useAppStore((s) => s.openBayInXrLab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  // Local override lets each scene start on its defaultScope while still responding to 3D clicks!
  const [userPickedScope, setUserPickedScope] = useState<ProjectCircuitScope | null>(null);
  const effectiveScope: ProjectCircuitScope =
    userPickedScope ?? defaultScope ?? activeCircuitScope;

  const auditLen = useAppStore((s) => s.auditLog.length);
  const stockChecklist = useAppStore((s) => s.stockChecklist);
  const rebarH2ArmCert = useAppStore((s) => s.rebarH2ArmCert);
  const hasExportedShopPacket = useAppStore((s) => s.hasExportedShopPacket);
  const activeWikihouseDesignId = useAppStore((s) => s.activeWikihouseDesignId);
  const activeRobotDesignId = useAppStore((s) => s.activeRobotDesignId);
  const issuedCertificate = useAppStore((s) => s.issuedCertificate);
  const issuedMasterCredential = useAppStore((s) => s.issuedMasterCredential);
  const issuedRobotPassport = useAppStore((s) => s.issuedRobotPassport);

  const whCircuit = getProjectCircuit('WIKIHOUSE');
  const rbtCircuit = getProjectCircuit('ROBOT');
  const combinedCircuit = getProjectCircuit('COMBINED');
  const circuit =
    effectiveScope === 'WIKIHOUSE'
      ? whCircuit
      : effectiveScope === 'ROBOT'
        ? rbtCircuit
        : combinedCircuit;
  const fsm = getCertificationStateMachine(effectiveScope);

  const screenTexture = useMemo(
    () =>
      circuitViewMode === 'STATE_MACHINE'
        ? buildStateMachineCanvasTexture(fsm, vrPresenting)
        : buildCircuitCanvasTexture(circuit, vrPresenting),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      effectiveScope,
      circuitViewMode,
      vrPresenting,
      auditLen,
      stockChecklist,
      rebarH2ArmCert,
      hasExportedShopPacket,
      activeWikihouseDesignId,
      activeRobotDesignId,
      issuedCertificate,
      issuedMasterCredential,
      issuedRobotPassport,
      circuit.completionPct,
      circuit.completedTasks,
      circuit.nextActionLabel,
      fsm.currentStateId,
      fsm.activeFaultReason,
    ]
  );

  useEffect(() => {
    return () => {
      screenTexture.dispose();
    };
  }, [screenTexture]);

  const pulseRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (pulseRef.current) {
      const mat = pulseRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.45 + Math.sin(clock.getElapsedTime() * 2.4) * 0.2;
    }
  });

  if (!showVrCircuitBoard) return null;

  const selectScope = (scope: ProjectCircuitScope) => {
    setUserPickedScope(scope);
    setActiveCircuitScope(scope);
  };

  const handleNext = () => {
    if (circuit.nextTargetBay) {
      openBayInXrLab(circuit.nextTargetBay);
    } else {
      setActiveTab(circuit.nextTargetTab);
    }
  };

  const rimColor = fsm.activeFaultReason
    ? '#ef4444'
    : circuit.completionPct >= 100
      ? '#10b981'
      : circuitViewMode === 'STATE_MACHINE'
        ? '#f59e0b'
        : '#38bdf8';

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {showStand && !vrPresenting && (
        <group>
          <mesh position={[0, -0.95, -0.04]} castShadow>
            <cylinderGeometry args={[0.045, 0.06, 0.86, 16]} />
            <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh position={[0, -1.38, -0.04]} receiveShadow>
            <cylinderGeometry args={[0.32, 0.36, 0.05, 24]} />
            <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      )}

      <mesh castShadow>
        <boxGeometry args={[2.06, 1.24, 0.06]} />
        <meshStandardMaterial color="#0f172a" metalness={0.55} roughness={0.35} />
      </mesh>

      <mesh ref={pulseRef} position={[0, 0, -0.005]}>
        <boxGeometry args={[2.11, 1.29, 0.035]} />
        <meshStandardMaterial
          color={rimColor}
          emissive={rimColor}
          emissiveIntensity={0.5}
          metalness={0.4}
          roughness={0.3}
        />
      </mesh>

      <mesh position={[0, 0.035, 0.034]}>
        <planeGeometry args={[1.96, 1.1]} />
        <meshBasicMaterial map={screenTexture} toneMapped={false} />
      </mesh>

      {/* 5 Tactile 3D Raycast Buttons (Mouse & VR Laser Pointer Interactive) */}
      <group position={[0, -0.68, 0.02]}>
        <VrPadButton
          label={`WH ${whCircuit.completionPct}%`}
          active={effectiveScope === 'WIKIHOUSE'}
          accent="#f59e0b"
          position={[-0.8, 0, 0]}
          onPress={() => selectScope('WIKIHOUSE')}
        />
        <VrPadButton
          label={`RBT ${rbtCircuit.completionPct}%`}
          active={effectiveScope === 'ROBOT'}
          accent="#38bdf8"
          position={[-0.4, 0, 0]}
          onPress={() => selectScope('ROBOT')}
        />
        <VrPadButton
          label={`ALL ${combinedCircuit.completionPct}%`}
          active={effectiveScope === 'COMBINED'}
          accent="#10b981"
          position={[0, 0, 0]}
          onPress={() => selectScope('COMBINED')}
        />
        <VrPadButton
          label={circuitViewMode === 'STATE_MACHINE' ? 'VIEW: FSM' : 'VIEW: %'}
          active={circuitViewMode === 'STATE_MACHINE'}
          accent="#a855f7"
          position={[0.4, 0, 0]}
          onPress={() =>
            setCircuitViewMode(circuitViewMode === 'STATE_MACHINE' ? 'CIRCUIT' : 'STATE_MACHINE')
          }
        />
        <VrPadButton
          label="NEXT >"
          active={false}
          accent="#f97316"
          position={[0.8, 0, 0]}
          onPress={handleNext}
        />
      </group>
    </group>
  );
}

const BAY_CIRCUIT_POSES: Record<
  FabricationBayId,
  { pos: [number, number, number]; rot: [number, number, number]; scale: number }
> = {
  ZONING_SAFETY: { pos: [-7.0, 2.75, 5.8], rot: [0, 0.45, 0], scale: 2.1 },
  WOOD_CNC: { pos: [-1.95, 1.55, -1.65], rot: [0, 0.48, 0], scale: 0.92 },
  WELDING: { pos: [-1.95, 1.55, -1.55], rot: [0, 0.48, 0], scale: 0.92 },
  LASER: { pos: [-1.95, 1.55, -1.55], rot: [0, 0.48, 0], scale: 0.92 },
  MACHINING: { pos: [-1.95, 1.55, -1.55], rot: [0, 0.48, 0], scale: 0.92 },
  ROBOT_ASSEMBLY: { pos: [-1.95, 1.55, -1.45], rot: [0, 0.52, 0], scale: 0.92 },
  ROBOT_TESTING: { pos: [-3.15, 1.75, -1.55], rot: [0, 0.55, 0], scale: 1.05 },
  REBAR_H2_ARM: { pos: [-2.2, 1.6, -1.55], rot: [0, 0.52, 0], scale: 0.95 },
};

/**
 * WebXR-aware wrapper used inside <XR> in CncWorkshopScene.
 * - Desktop 3D: mounts beside the active bay rig (opposite FORGE-01 NPC).
 * - VR/AR Headset Session: floats comfortably in the user's spatial operator arc at eye height!
 */
export function VrSpatialCircuitBoard({
  activeBay,
  originPos,
}: {
  activeBay: FabricationBayId;
  originPos: [number, number, number];
}) {
  const xrSession = useXR((s) => s.session);
  const isPresenting = xrSession !== null;
  const pose = BAY_CIRCUIT_POSES[activeBay] ?? BAY_CIRCUIT_POSES.WOOD_CNC;

  const finalPos: [number, number, number] = isPresenting
    ? [originPos[0] - 0.92, 1.48, originPos[2] - 1.38]
    : pose.pos;
  const finalRot: [number, number, number] = isPresenting ? [0, 0.46, 0] : pose.rot;
  const finalScale = isPresenting ? 0.62 : pose.scale;

  return (
    <ProjectCircuitBoard3D
      position={finalPos}
      rotation={finalRot}
      scale={finalScale}
      vrPresenting={isPresenting}
      showStand={!isPresenting}
    />
  );
}
