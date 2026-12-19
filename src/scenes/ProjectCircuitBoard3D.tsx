import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useXR } from '@react-three/xr';
import * as THREE from 'three';
import type { FabricationBayId } from '../domain/makerspace/types';
import {
  CIRCUIT_CANVAS_H,
  CIRCUIT_CANVAS_W,
  hitTestCircuitBoardUv,
  mapFsmLogicalX,
  mapFsmLogicalY,
  type CircuitCanvasRect,
} from '../domain/workflow/circuitBoardHitTest';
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
  vrPresenting: boolean,
  hoveredRect: CircuitCanvasRect | null,
  statusNotice: string | null
): THREE.CanvasTexture {
  const width = CIRCUIT_CANVAS_W;
  const height = CIRCUIT_CANVAS_H;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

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
      ? `WEBXR HEADSET CIRCUIT · ${circuit.scope} (POINT & TRIGGER ANY NODE)`
      : `PROJECT CIRCUIT TELEMETRY · ${circuit.scope} (CLICK ANY NODE)`,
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
    const isHovered = hoveredRect?.id === node.id;
    const border = isHovered ? '#ffffff' : statusColor(node.status);
    const fill = statusFill(node.status);
    const boxW = 204;
    const boxH = 88;
    const bx = x - boxW / 2;
    const by = y - boxH / 2;

    if (isHovered) {
      drawRoundedRect(ctx, bx - 5, by - 5, boxW + 10, boxH + 10, 18);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    drawRoundedRect(ctx, bx, by, boxW, boxH, 14);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = isHovered || node.status === 'ACTIVE' || node.status === 'BLOCKED' ? 4.5 : 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(bx + 20, by + 24, 8, 0, Math.PI * 2);
    ctx.fillStyle = statusColor(node.status);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`${node.step}. ${node.shortLabel}`, bx + 36, by + 24, 114);

    ctx.textAlign = 'right';
    ctx.fillStyle = statusColor(node.status);
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`${node.completionPct}%`, bx + boxW - 14, by + 24);

    const barW = boxW - 28;
    drawRoundedRect(ctx, bx + 14, by + 44, barW, 10, 5);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    if (node.completionPct > 0) {
      drawRoundedRect(ctx, bx + 14, by + 44, Math.max(10, (barW * node.completionPct) / 100), 10, 5);
      ctx.fillStyle = statusColor(node.status);
      ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = isHovered ? '#38bdf8' : '#cbd5e1';
    ctx.font = 'bold 14px system-ui, sans-serif';
    const tag = isHovered
      ? '▶ CLICK / TRIGGER'
      : node.status === 'COMPLETED'
        ? 'VERIFIED'
        : node.status === 'BLOCKED'
          ? 'SAFETY TRAP'
          : node.status === 'ACTIVE'
            ? 'ACTIVE / NEXT'
            : 'QUEUED';
    ctx.fillText(tag, x, by + 72);
  });

  drawRoundedRect(ctx, 20, height - 68, width - 40, 48, 12);
  ctx.fillStyle = statusNotice ? '#082f49' : '#0f172a';
  ctx.fill();
  ctx.strokeStyle = statusNotice ? '#38bdf8' : '#334155';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = statusNotice ? '#7dd3fc' : hoveredRect ? '#38bdf8' : '#f59e0b';
  ctx.font = 'bold 18px monospace';
  const footerLeft = statusNotice
    ? statusNotice
    : hoveredRect
      ? `SELECT: ${hoveredRect.label} — ${hoveredRect.detail}`
      : `NEXT: ${circuit.nextActionLabel}`;
  ctx.fillText(footerLeft, 38, height - 44, 820);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(circuit.subtitle, width - 38, height - 44, 390);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildStateMachineCanvasTexture(
  fsm: CertificationStateMachineModel,
  vrPresenting: boolean,
  hoveredRect: CircuitCanvasRect | null,
  statusNotice: string | null
): THREE.CanvasTexture {
  const width = CIRCUIT_CANVAS_W;
  const height = CIRCUIT_CANVAS_H;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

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

  drawRoundedRect(ctx, 20, 20, width - 40, 74, 16);
  ctx.fillStyle = '#0f172a';
  ctx.fill();

  ctx.fillStyle = fsm.activeFaultReason ? '#ef4444' : '#f59e0b';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    vrPresenting
      ? `WEBXR CERTIFICATION STATE MACHINE · ${fsm.scope} (TRIGGER ANY STATE)`
      : `CERTIFICATION STATE-CHANGE FSM · ${fsm.scope} (CLICK ANY STATE)`,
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

  const byId = new Map(fsm.nodes.map((n) => [n.id, n]));

  fsm.transitions.forEach((tr) => {
    const from = byId.get(tr.from);
    const to = byId.get(tr.to);
    if (!from || !to) return;
    const color = fsmEdgeColor(tr.status, tr.isFaultEdge);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = tr.status === 'TRAVERSED' || tr.status === 'FAULT_TRIPPED' ? 4.5 : 3;
    if (tr.status !== 'TRAVERSED') ctx.setLineDash([10, 7]);

    let x1 = mapFsmLogicalX(from.x + 82);
    let y1 = mapFsmLogicalY(from.y);
    let x2 = mapFsmLogicalX(to.x - 86);
    let y2 = mapFsmLogicalY(to.y);
    let cx1 = (x1 + x2) / 2;
    let cy1 = (y1 + y2) / 2;
    let lx = cx1;
    let ly = mapFsmLogicalY(80);
    let angle = 0;

    if (tr.id === 'T4_5') {
      x1 = mapFsmLogicalX(from.x + 16);
      y1 = mapFsmLogicalY(from.y + 36);
      x2 = mapFsmLogicalX(to.x + 48);
      y2 = mapFsmLogicalY(to.y - 38);
      cx1 = mapFsmLogicalX(848);
      cy1 = mapFsmLogicalY(256);
      lx = mapFsmLogicalX(816);
      ly = mapFsmLogicalY(258);
      angle = Math.atan2(y2 - cy1, x2 - cx1);
    } else if (tr.id === 'T5_6') {
      x1 = mapFsmLogicalX(from.x - 82);
      y1 = mapFsmLogicalY(from.y);
      x2 = mapFsmLogicalX(to.x + 86);
      y2 = mapFsmLogicalY(to.y);
      cx1 = (x1 + x2) / 2;
      cy1 = y1;
      lx = mapFsmLogicalX(470);
      ly = mapFsmLogicalY(374);
      angle = Math.PI;
    } else if (tr.id === 'T2_FAULT') {
      x1 = mapFsmLogicalX(from.x - 8);
      y1 = mapFsmLogicalY(from.y + 36);
      x2 = mapFsmLogicalX(to.x + 44);
      y2 = mapFsmLogicalY(to.y - 36);
      cx1 = mapFsmLogicalX(545);
      cy1 = mapFsmLogicalY(198);
      lx = mapFsmLogicalX(556);
      ly = mapFsmLogicalY(198);
      angle = Math.atan2(y2 - cy1, x2 - cx1);
    } else if (tr.id === 'T4_FAULT') {
      x1 = mapFsmLogicalX(from.x - 46);
      y1 = mapFsmLogicalY(from.y + 36);
      x2 = mapFsmLogicalX(to.x + 84);
      y2 = mapFsmLogicalY(to.y - 12);
      cx1 = mapFsmLogicalX(668);
      cy1 = mapFsmLogicalY(212);
      lx = mapFsmLogicalX(668);
      ly = mapFsmLogicalY(212);
      angle = Math.atan2(y2 - cy1, x2 - cx1);
    } else if (tr.id === 'T_FAULT_RECOVER') {
      x1 = mapFsmLogicalX(from.x - 24);
      y1 = mapFsmLogicalY(from.y - 36);
      x2 = mapFsmLogicalX(to.x - 58);
      y2 = mapFsmLogicalY(to.y + 38);
      cx1 = mapFsmLogicalX(430);
      cy1 = mapFsmLogicalY(194);
      lx = mapFsmLogicalX(420);
      ly = mapFsmLogicalY(194);
      angle = Math.atan2(y2 - cy1, x2 - cx1);
    } else {
      angle = Math.atan2(y2 - y1, x2 - x1);
    }

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx1, cy1, x2, y2);
    ctx.stroke();

    if (tr.id === 'T0_1' || tr.id === 'T1_2' || tr.id === 'T2_4') {
      ctx.setLineDash([]);
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.moveTo(lx, ly + 14);
      ctx.lineTo(lx, y1 - 6);
      ctx.stroke();
    }
    ctx.restore();

    drawArrowhead(ctx, x2, y2, angle, color, 13);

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

  fsm.nodes.forEach((n) => {
    const isHovered = hoveredRect?.id === n.id;
    const border = isHovered ? '#ffffff' : fsmNodeStroke(n.status);
    const fill = fsmNodeFill(n.status);
    const nx = mapFsmLogicalX(n.x);
    const ny = mapFsmLogicalY(n.y);
    const w = 216;
    const h = 96;

    if (isHovered) {
      drawRoundedRect(ctx, nx - w / 2 - 5, ny - h / 2 - 5, w + 10, h + 10, 20);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    drawRoundedRect(ctx, nx - w / 2, ny - h / 2, w, h, 16);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = isHovered || n.status === 'CURRENT' || n.status === 'FAULT' ? 4.5 : 3;
    ctx.stroke();

    drawRoundedRect(ctx, nx - w / 2 + 12, ny - h / 2 + 12, 62, 24, 6);
    ctx.fillStyle = fsmNodeStroke(n.status);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#020617';
    ctx.font = '900 14px monospace';
    ctx.fillText(n.code, nx - w / 2 + 43, ny - h / 2 + 24);

    ctx.textAlign = 'right';
    ctx.fillStyle = fsmNodeStroke(n.status);
    ctx.font = 'bold 16px monospace';
    ctx.fillText(`${n.completionPct}%`, nx + w / 2 - 14, ny - h / 2 + 24);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(n.label, nx, ny + 8, w - 20);

    ctx.fillStyle = isHovered ? '#fbbf24' : '#94a3b8';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(isHovered ? '▶ CLICK / TRIGGER STATE' : n.detail, nx, ny + 34, w - 20);
  });

  drawRoundedRect(ctx, 20, height - 68, width - 40, 48, 12);
  ctx.fillStyle = statusNotice ? '#082f49' : fsm.activeFaultReason ? '#450a0a' : '#0f172a';
  ctx.fill();
  ctx.strokeStyle = statusNotice ? '#38bdf8' : fsm.activeFaultReason ? '#ef4444' : '#334155';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = statusNotice
    ? '#7dd3fc'
    : hoveredRect
      ? '#fbbf24'
      : fsm.activeFaultReason
        ? '#fca5a5'
        : '#10b981';
  ctx.font = 'bold 17px monospace';
  const footerText = statusNotice
    ? statusNotice
    : hoveredRect
      ? `STATE: ${hoveredRect.label} — ${hoveredRect.detail}`
      : fsm.activeFaultReason
        ? `LOCKOUT FAULT: ${fsm.activeFaultReason}`
        : `CREDENTIAL SCHEMA: ${fsm.credentialSchema}`;
  ctx.fillText(footerText, 38, height - 44, 840);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('TAP [VIEW: FSM/%] TO SWITCH', width - 38, height - 44, 380);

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
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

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
 * - Zero @react-three/drei <Html> portals — 100% native inside Meta Quest, Vision Pro, PCVR, and Desktop WebGL.
 * - Full UV raycast hit-testing: hover and click/trigger ANY of the 7 Circuit nodes or 7 FSM state boxes directly on the 3D screen.
 * - In active VR sessions: switches bays, stages raw stock, and signs SHA-256 credentials directly inside VR without exiting the headset!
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
  const circuitScopePinnedByUser = useAppStore((s) => s.circuitScopePinnedByUser);
  const setActiveCircuitScope = useAppStore((s) => s.setActiveCircuitScope);
  const circuitViewMode = useAppStore((s) => s.circuitViewMode);
  const setCircuitViewMode = useAppStore((s) => s.setCircuitViewMode);
  const getProjectCircuit = useAppStore((s) => s.getProjectCircuit);
  const getCertificationStateMachine = useAppStore((s) => s.getCertificationStateMachine);
  const openBayInXrLab = useAppStore((s) => s.openBayInXrLab);
  const setActiveCertBay = useAppStore((s) => s.setActiveCertBay);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const toggleStockCheck = useAppStore((s) => s.toggleStockCheck);
  const completeExamAndIssueCertificate = useAppStore((s) => s.completeExamAndIssueCertificate);

  const [hoveredRect, setHoveredRect] = useState<CircuitCanvasRect | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const effectiveScope: ProjectCircuitScope =
    circuitScopePinnedByUser || !defaultScope ? activeCircuitScope : defaultScope;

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

  useEffect(() => {
    if (!statusNotice) return;
    const t = setTimeout(() => setStatusNotice(null), 3200);
    return () => clearTimeout(t);
  }, [statusNotice]);

  const screenTexture = useMemo(
    () =>
      circuitViewMode === 'STATE_MACHINE'
        ? buildStateMachineCanvasTexture(fsm, vrPresenting, hoveredRect, statusNotice)
        : buildCircuitCanvasTexture(circuit, vrPresenting, hoveredRect, statusNotice),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      effectiveScope,
      circuitViewMode,
      vrPresenting,
      hoveredRect?.id,
      statusNotice,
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

  const triggerNodeAction = (hit: CircuitCanvasRect) => {
    if (vrPresenting) {
      // Keep the operator inside the live VR headset session!
      if (hit.targetBay) {
        setActiveCertBay(hit.targetBay);
        setStatusNotice(`VR TELEPORT → ${hit.targetBay.replace(/_/g, ' ')}`);
        return;
      }
      if (
        hit.id === 'WH_STOCK' ||
        hit.id === 'RBT_STOCK' ||
        hit.id === 'ALL_STOCK' ||
        hit.id === 'S1_STOCK_STAGED'
      ) {
        if (!stockChecklist.woodSheetsLoaded) {
          toggleStockCheck('woodSheetsLoaded');
          setStatusNotice('VR STOCK STAGED: 18 mm Wood Sheets Loaded');
        } else if (!stockChecklist.metalStockLoaded) {
          toggleStockCheck('metalStockLoaded');
          setStatusNotice('VR STOCK STAGED: Steel & ASTM A706 Rebar Loaded');
        } else if (!stockChecklist.robotHardwareStaged) {
          toggleStockCheck('robotHardwareStaged');
          setStatusNotice('VR STOCK STAGED: Robot Electronics & H2 Kit Loaded');
        } else {
          setStatusNotice('ALL RAW STOCK LOTS ALREADY STAGED (100%)');
        }
        return;
      }
      if (
        hit.id === 'WH_CERT' ||
        hit.id === 'RBT_PASSPORT' ||
        hit.id === 'ALL_CERT' ||
        hit.id === 'S5_READY_TO_SIGN' ||
        hit.id === 'S6_CREDENTIAL_VERIFIED'
      ) {
        void completeExamAndIssueCertificate();
        setStatusNotice('VR CREDENTIAL SIGNED: SHA-256 Proofs & Robot Passport Issued');
        return;
      }
      setStatusNotice(`VR INSPECT: ${hit.label}`);
      return;
    }

    // Desktop 3D navigation
    if (hit.targetBay) {
      openBayInXrLab(hit.targetBay);
    } else {
      setActiveTab(hit.targetTab);
    }
  };

  const handleScreenPointerMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (!e.uv) return;
    const hit = hitTestCircuitBoardUv(e.uv.x, e.uv.y, circuitViewMode, circuit, fsm);
    if (hit?.id !== hoveredRect?.id) {
      setHoveredRect(hit);
    }
  };

  const handleScreenClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!e.uv) return;
    const hit = hitTestCircuitBoardUv(e.uv.x, e.uv.y, circuitViewMode, circuit, fsm);
    if (hit) {
      triggerNodeAction(hit);
    }
  };

  const handleNext = () => {
    if (vrPresenting) {
      if (circuit.nextTargetBay) {
        setActiveCertBay(circuit.nextTargetBay);
        setStatusNotice(`VR NEXT → ${circuit.nextTargetBay.replace(/_/g, ' ')}`);
      } else if (circuit.nextTargetTab === 'MAKERSPACE') {
        triggerNodeAction({
          id: 'ALL_STOCK',
          label: 'STOCK',
          detail: '',
          x: 0,
          y: 0,
          w: 0,
          h: 0,
          targetTab: 'MAKERSPACE',
          kind: 'CIRCUIT_NODE',
        });
      } else if (circuit.nextTargetTab === 'CERTIFICATE') {
        void completeExamAndIssueCertificate();
        setStatusNotice('VR SIGNED: SHA-256 Credentials & Passport Issued');
      } else {
        setStatusNotice(`NEXT STEP: ${circuit.nextActionLabel}`);
      }
      return;
    }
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

      {/* Interactive UV-Raycast Screen Plane (Mouse & WebXR Controller/Hand Ray Interactive) */}
      <mesh
        position={[0, 0.035, 0.034]}
        onPointerMove={handleScreenPointerMove}
        onPointerOut={() => setHoveredRect(null)}
        onClick={handleScreenClick}
      >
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
          onPress={() => setActiveCircuitScope('WIKIHOUSE')}
        />
        <VrPadButton
          label={`RBT ${rbtCircuit.completionPct}%`}
          active={effectiveScope === 'ROBOT'}
          accent="#38bdf8"
          position={[-0.4, 0, 0]}
          onPress={() => setActiveCircuitScope('ROBOT')}
        />
        <VrPadButton
          label={`ALL ${combinedCircuit.completionPct}%`}
          active={effectiveScope === 'COMBINED'}
          accent="#10b981"
          position={[0, 0, 0]}
          onPress={() => setActiveCircuitScope('COMBINED')}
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
  WOOD_CNC: { pos: [2.05, 1.44, 0.48], rot: [0, -0.88, 0], scale: 0.66 },
  WELDING: { pos: [2.05, 1.44, 0.48], rot: [0, -0.88, 0], scale: 0.66 },
  LASER: { pos: [2.05, 1.44, 0.48], rot: [0, -0.88, 0], scale: 0.66 },
  MACHINING: { pos: [2.05, 1.44, 0.48], rot: [0, -0.88, 0], scale: 0.66 },
  ROBOT_ASSEMBLY: { pos: [2.32, 1.52, 0.52], rot: [0, -0.88, 0], scale: 0.72 },
  ROBOT_TESTING: { pos: [3.35, 1.98, 1.55], rot: [0, -0.94, 0], scale: 0.88 },
  REBAR_H2_ARM: { pos: [2.62, 1.7, 0.16], rot: [0, -0.84, 0], scale: 0.76 },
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
  const isPresenting = Boolean(xrSession);
  const pose = BAY_CIRCUIT_POSES[activeBay] ?? BAY_CIRCUIT_POSES.WOOD_CNC;

  const finalPos: [number, number, number] = isPresenting
    ? [originPos[0] - 0.72, 1.52, originPos[2] - 1.45]
    : pose.pos;
  const finalRot: [number, number, number] = isPresenting ? [0, 0.42, 0] : pose.rot;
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
