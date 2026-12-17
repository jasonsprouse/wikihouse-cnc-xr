import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';

export interface ConsoleButtonSpec {
  id: string;
  label: string;
  shortLabel: string;
  statusColor: string;
  active: boolean;
  fault?: boolean;
  secondaryDetail: string;
  onPress: () => void;
}

export interface RecessedControlConsoleProps {
  title: string;
  buttons: ConsoleButtonSpec[];
  position?: [number, number, number];
  rotation?: [number, number, number];
  width?: number;
  height?: number;
  pedestalHeight?: number;
  columns?: number;
}

/**
 * Pure Three.js CanvasTexture recessed angled (-0.55 rad) industrial control console.
 * Renders 1 clean grid of physical clickable 3D recessed buttons and hides secondary details
 * in the footer status strip until hovered, active, or faulted. Zero <Html> portals.
 */
export function RecessedControlConsole({
  title,
  buttons,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  width = 0.72,
  height = 0.36,
  pedestalHeight = 0.92,
  columns,
}: RecessedControlConsoleProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const cols = columns ?? Math.min(3, Math.max(1, buttons.length));
  const rows = Math.max(1, Math.ceil(buttons.length / cols));

  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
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

  // Pick button whose detail should appear in footer: hovered first, else faulted, else active
  const focusedButton =
    buttons.find((b) => b.id === hoveredId) ??
    buttons.find((b) => Boolean(b.fault)) ??
    buttons.find((b) => b.active) ??
    null;

  const showSecondaryDetail = Boolean(
    focusedButton && (focusedButton.id === hoveredId || focusedButton.active || focusedButton.fault)
  );

  useEffect(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;

    // Brushed dark anodized faceplate
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, W - 8, H - 8);

    // Top Title Strip
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(8, 8, W - 16, 36);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 17px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title.toUpperCase(), 20, 26, W - 40);

    // Button Cell Grid (y: 52..204)
    const padX = 16;
    const padY = 52;
    const gridW = W - padX * 2;
    const gridH = 152;
    const gap = 10;
    const cellW = (gridW - gap * (cols - 1)) / cols;
    const cellH = (gridH - gap * (rows - 1)) / rows;

    buttons.forEach((btn, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = padX + col * (cellW + gap);
      const cy = padY + row * (cellH + gap);
      const isHovered = hoveredId === btn.id;

      ctx.fillStyle = btn.fault ? '#3b0a0a' : btn.active ? '#072a24' : '#0f172a';
      ctx.strokeStyle = isHovered
        ? '#38bdf8'
        : btn.fault
          ? '#ef4444'
          : btn.active
            ? btn.statusColor
            : '#334155';
      ctx.lineWidth = isHovered || btn.fault ? 3 : 2;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cellW, cellH, 8);
      ctx.fill();
      ctx.stroke();

      // Status LED bar at top of cell
      ctx.fillStyle = btn.statusColor;
      ctx.fillRect(cx + 10, cy + 8, cellW - 20, 4);

      // Short Label below physical button cap area
      ctx.fillStyle = btn.fault ? '#fecaca' : btn.active ? '#e2e8f0' : '#cbd5e1';
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(btn.shortLabel, cx + cellW / 2, cy + cellH - 8, cellW - 14);
    });

    // Footer Status Strip (y: 212..246) — secondaryDetail hidden until hovered or active/fault
    ctx.fillStyle = '#020617';
    ctx.fillRect(10, 212, W - 20, 34);
    ctx.strokeStyle = showSecondaryDetail && focusedButton ? focusedButton.statusColor : '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(10, 212, W - 20, 34);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    if (showSecondaryDetail && focusedButton) {
      ctx.fillStyle = focusedButton.fault ? '#fca5a5' : '#e0f2fe';
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.fillText(
        `${focusedButton.label}: ${focusedButton.secondaryDetail}`,
        20,
        229,
        W - 40
      );
    } else {
      ctx.fillStyle = '#475569';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillText('HOVER OR PRESS BUTTON FOR DIAGNOSTICS', 20, 229, W - 40);
    }

    texture.needsUpdate = true;
  }, [canvas, texture, title, buttons, cols, rows, hoveredId, showSecondaryDetail, focusedButton]);

  const faceW = width - 0.04;
  const faceH = height - 0.04;

  // Map 512x256 button grid coordinates into local face coordinates
  const cellButtons = buttons.map((btn, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const padX = 16;
    const padY = 52;
    const gridW = 512 - padX * 2;
    const gridH = 152;
    const gap = 10;
    const cellW = (gridW - gap * (cols - 1)) / cols;
    const cellH = (gridH - gap * (rows - 1)) / rows;

    const pxCenter = padX + col * (cellW + gap) + cellW / 2;
    const pyCenter = padY + row * (cellH + gap) + cellH * 0.44;

    const lx = ((pxCenter / 512) - 0.5) * faceW;
    const ly = (0.5 - (pyCenter / 256)) * faceH;
    const bw = Math.min(0.11, (cellW / 512) * faceW * 0.52);
    const bh = Math.min(0.055, (cellH / 256) * faceH * 0.36);

    return { btn, lx, ly, bw, bh };
  });

  return (
    <group position={position} rotation={rotation}>
      {/* Optional Steel Pedestal Column */}
      {pedestalHeight > 0 && (
        <group>
          <mesh position={[0, pedestalHeight / 2, -0.02]} castShadow receiveShadow>
            <boxGeometry args={[Math.min(0.32, width * 0.55), pedestalHeight, 0.22]} />
            <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.42} />
          </mesh>
          <mesh position={[0, 0.02, -0.02]} receiveShadow>
            <boxGeometry args={[Math.min(0.46, width * 0.72), 0.04, 0.34]} />
            <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
          </mesh>
        </group>
      )}

      {/* Angled (-0.55 rad) Recessed Console Bezel & Faceplate */}
      <group position={[0, pedestalHeight + 0.04, 0.02]} rotation={[-0.55, 0, 0]}>
        {/* Outer Steel Bezel */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[width, height, 0.05]} />
          <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.38} />
        </mesh>

        {/* Recessed Inner Cavity Frame */}
        <mesh position={[0, 0, 0.008]}>
          <boxGeometry args={[width - 0.024, height - 0.024, 0.04]} />
          <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.45} />
        </mesh>

        {/* 512x256 CanvasTexture Faceplate */}
        <mesh position={[0, 0, 0.029]}>
          <planeGeometry args={[faceW, faceH]} />
          <meshBasicMaterial map={texture} />
        </mesh>

        {/* Physical Clickable 3D Recessed Buttons */}
        {cellButtons.map(({ btn, lx, ly, bw, bh }) => {
          const isHovered = hoveredId === btn.id;
          const depth = btn.active ? 0.012 : 0.018;
          return (
            <group key={btn.id} position={[lx, ly, 0.03]}>
              {/* Recessed Bezel Collar */}
              <mesh position={[0, 0, 0.002]}>
                <boxGeometry args={[bw + 0.012, bh + 0.012, 0.006]} />
                <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
              </mesh>
              {/* Tactile Button Cap */}
              <mesh
                position={[0, 0, depth / 2 + 0.002]}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  setHoveredId(btn.id);
                }}
                onPointerOut={(e) => {
                  e.stopPropagation();
                  setHoveredId((cur) => (cur === btn.id ? null : cur));
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  btn.onPress();
                }}
              >
                <boxGeometry args={[bw, bh, depth]} />
                <meshStandardMaterial
                  color={btn.statusColor}
                  emissive={btn.statusColor}
                  emissiveIntensity={btn.fault ? 0.95 : isHovered ? 0.7 : btn.active ? 0.45 : 0.18}
                  metalness={0.25}
                  roughness={0.35}
                />
              </mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}
