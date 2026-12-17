import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

/**
 * Pure Three.js CanvasTexture billboard sprite.
 * Unlike DOM <Html> portals, this renders natively inside WebXR VR/AR headsets
 * and never creates nested React 19 roots that can race during unmount.
 */
export function CanvasLabelSprite({
  text,
  position,
  scale = [2.4, 0.55, 1],
  bg = '#0f172a',
  border = '#334155',
  color = '#f8fafc',
  onClick,
}: {
  text: string;
  position: [number, number, number];
  scale?: [number, number, number];
  bg?: string;
  border?: string;
  color?: string;
  onClick?: () => void;
}) {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 112;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return { canvas: c, texture: t };
  }, []);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  useEffect(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(6, 6, canvas.width - 12, canvas.height - 12, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.font = '700 30px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2, canvas.width - 40);

    texture.needsUpdate = true;
  }, [canvas, texture, text, bg, border, color]);

  return (
    <sprite
      position={position}
      scale={scale}
      onClick={
        onClick
          ? (e) => {
              e.stopPropagation();
              onClick();
            }
          : undefined
      }
    >
      <spriteMaterial map={texture} transparent depthTest={false} />
    </sprite>
  );
}

/**
 * Pure Three.js CanvasTexture overhead CNC telemetry sign — crisp in both
 * Desktop 3D and native WebXR VR/AR immersion with zero DOM portal overhead.
 */
export function OverheadTelemetryBoard({
  headerTitle,
  sheetCode,
  tileLabels = ['VACUUM HOLD-DOWN', 'FEED RATE', 'CHIP LOAD', 'SPINDLE'],
  statusText,
  statusColor,
  vacuumBar,
  vacuumSafe,
  feedMmMin,
  chipLoadMm,
  chipOptimal,
  spindleRpmText,
}: {
  headerTitle?: string;
  sheetCode: string;
  tileLabels?: [string, string, string, string];
  statusText: string;
  statusColor: string;
  vacuumBar: string;
  vacuumSafe: boolean;
  feedMmMin: string;
  chipLoadMm: string;
  chipOptimal: boolean;
  spindleRpmText: string;
}) {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 320;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return { canvas: c, texture: t };
  }, []);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  useEffect(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, W - 16, H - 16);

    // Header
    ctx.fillStyle = '#f59e0b';
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(headerTitle ?? `WIKIHOUSE 3-AXIS CNC · ${sheetCode}`, 36, 58);

    // Status pill
    ctx.fillStyle = statusColor;
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(statusText, W - 36, 58);

    // Divider
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(32, 84);
    ctx.lineTo(W - 32, 84);
    ctx.stroke();

    // 4 metric tiles
    const tiles = [
      { label: tileLabels[0], val: vacuumBar, col: vacuumSafe ? '#34d399' : '#f87171' },
      { label: tileLabels[1], val: feedMmMin, col: '#38bdf8' },
      { label: tileLabels[2], val: chipLoadMm, col: chipOptimal ? '#34d399' : '#fbbf24' },
      { label: tileLabels[3], val: spindleRpmText, col: '#f8fafc' },
    ];

    tiles.forEach((tile, idx) => {
      const tx = 32 + idx * 244;
      const ty = 112;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(tx, ty, 228, 174, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(tile.label, tx + 114, ty + 48);

      ctx.fillStyle = tile.col;
      ctx.font = '700 34px "JetBrains Mono", monospace';
      ctx.fillText(tile.val, tx + 114, ty + 118);
    });

    texture.needsUpdate = true;
  }, [
    canvas,
    texture,
    headerTitle,
    sheetCode,
    tileLabels,
    statusText,
    statusColor,
    vacuumBar,
    vacuumSafe,
    feedMmMin,
    chipLoadMm,
    chipOptimal,
    spindleRpmText,
  ]);

  return (
    <mesh position={[0, 0, 0.036]}>
      <planeGeometry args={[2.44, 0.72]} />
      <meshBasicMaterial map={texture} />
    </mesh>
  );
}
