import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { DXF_LAYER_MAP, SHEET_MATERIAL_SPECS } from '../../domain/skylark/catalog';
import type { NestedSheet, PlacedPart, WikiHouseDxfLayer } from '../../domain/skylark/types';
import { useAppStore } from '../../state/useAppStore';

interface NestedSheetMeshProps {
  sheet: NestedSheet | undefined;
  showDxfOverlay: boolean;
  visibleLayers: Record<WikiHouseDxfLayer, boolean>;
  cutProgress: number; // 0..1
  vacuumLeakFaultActive: boolean;
  position: [number, number, number];
}

/**
 * Renders the physical 2440 x 1220 x 18 mm plywood/OSB3 sheet resting on the CNC bed
 * with a dynamic high-resolution CanvasTexture painting the live WikiHouse 7-layer DXF
 * overlay and real-time carved kerf cuts as the CNC gantry executes.
 */
export function NestedSheetMesh({
  sheet,
  showDxfOverlay,
  visibleLayers,
  cutProgress,
  vacuumLeakFaultActive,
  position,
}: NestedSheetMeshProps) {
  const highlightedPartIds = useAppStore((s) => s.highlightedPartIds);
  const selectBomPart = useAppStore((s) => s.selectBomPart);
  const groupRef = useRef<THREE.Group>(null);

  const isPartHighlighted = useMemo(() => {
    const set = new Set(highlightedPartIds);
    return (placed: PlacedPart): boolean => {
      if (!sheet || set.size === 0) return false;
      if (set.has(placed.part.partUid) || set.has(sheet.sheetCode)) return true;
      if (placed.part.material === 'SPRUCE_PLY_18' && set.has('WOOD_SHEET_SPRUCE_18')) {
        return true;
      }
      if (placed.part.material === 'OSB3_18' && set.has('WOOD_SHEET_OSB3_18')) {
        return true;
      }
      return false;
    };
  }, [highlightedPartIds, sheet]);

  const highlightedParts = useMemo(
    () => (sheet ? sheet.parts.filter((p) => isPartHighlighted(p)) : []),
    [sheet, isPartHighlighted]
  );

  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1220;
    c.height = 610;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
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
    const scale = 0.5; // 2440 mm -> 1220 px, 1220 mm -> 610 px

    const matSpec = sheet
      ? SHEET_MATERIAL_SPECS[sheet.material]
      : SHEET_MATERIAL_SPECS.SPRUCE_PLY_18;

    // 1. Base plywood / OSB3 grain texture
    ctx.fillStyle = matSpec.textureHex;
    ctx.fillRect(0, 0, W, H);

    // Subtle spruce wood grain bands
    ctx.fillStyle = 'rgba(110, 72, 32, 0.08)';
    for (let y = 0; y < H; y += 14) {
      ctx.fillRect(0, y, W, 5);
    }

    if (!sheet) {
      texture.needsUpdate = true;
      return;
    }

    // 2. Layer 0: Red sheet boundary (2440 x 1220 mm)
    if (showDxfOverlay && visibleLayers['0_SHEET_SPRUCEPLY_2440X1220X18']) {
      ctx.strokeStyle = DXF_LAYER_MAP['0_SHEET_SPRUCEPLY_2440X1220X18'].hexColor;
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, W - 4, H - 4);
    }

    // Usable vacuum border dashed guide
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      sheet.marginMm * scale,
      sheet.marginMm * scale,
      (sheet.sheetWidthMm - 2 * sheet.marginMm) * scale,
      (sheet.sheetHeightMm - 2 * sheet.marginMm) * scale
    );
    ctx.setLineDash([]);

    const totalParts = sheet.parts.length;
    const completedFloat = cutProgress * totalParts;

    // 3. Draw every nested WikiHouse part & its CAM layer geometry
    sheet.parts.forEach((placed, idx) => {
      const px = placed.xMm * scale;
      const py = H - (placed.yMm + placed.placedHeightMm) * scale;
      const pw = placed.placedWidthMm * scale;
      const ph = placed.placedHeightMm * scale;

      const isFullyCut = idx < Math.floor(completedFloat);
      const isCuttingNow = idx === Math.floor(completedFloat) && cutProgress > 0 && cutProgress < 1;
      const isBomHighlighted = isPartHighlighted(placed);

      // Slight highlight fill on cut, active, or BOM-selected parts
      if (isBomHighlighted) {
        ctx.fillStyle = 'rgba(34, 211, 238, 0.34)';
        ctx.fillRect(px, py, pw, ph);
      } else if (isFullyCut) {
        ctx.fillStyle = 'rgba(255, 250, 235, 0.14)';
        ctx.fillRect(px, py, pw, ph);
      } else if (isCuttingNow) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
        ctx.fillRect(px, py, pw, ph);
      }

      // Layer 5: 9 mm Half-Mill Pockets (Green)
      for (const feat of placed.part.features) {
        const fx = (placed.xMm + (placed.rotated ? feat.yMm : feat.xMm)) * scale;
        const fw = (placed.rotated ? feat.heightMm : feat.widthMm) * scale;
        const fh = (placed.rotated ? feat.widthMm : feat.heightMm) * scale;
        const fy = H - (placed.yMm + (placed.rotated ? feat.xMm : feat.yMm) + (placed.rotated ? feat.widthMm : feat.heightMm)) * scale;

        if (feat.kind === 'HALF_MILL_POCKET') {
          if (isFullyCut) {
            ctx.fillStyle = 'rgba(65, 42, 18, 0.55)';
            ctx.fillRect(fx, fy, fw, fh);
          }
          if (showDxfOverlay && visibleLayers['5_ANYTOOL_HALF_MILL_9MM_INSIDE']) {
            ctx.fillStyle = 'rgba(34, 197, 94, 0.28)';
            ctx.fillRect(fx, fy, fw, fh);
            ctx.strokeStyle = DXF_LAYER_MAP['5_ANYTOOL_HALF_MILL_9MM_INSIDE'].hexColor;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(fx, fy, fw, fh);
          }
        } else if (feat.kind === 'SLOT') {
          if (isFullyCut) {
            ctx.fillStyle = '#18100a';
            ctx.fillRect(fx, fy, fw, fh);
          }
          if (showDxfOverlay && visibleLayers['3_ANYTOOL_CUTTHROUGH_INSIDE']) {
            ctx.strokeStyle = DXF_LAYER_MAP['3_ANYTOOL_CUTTHROUGH_INSIDE'].hexColor;
            ctx.lineWidth = 1.8;
            ctx.strokeRect(fx, fy, fw, fh);
          }
        } else if (feat.kind === 'DUCT_HOLE') {
          const r = ((feat.diameterMm ?? 130) / 2) * scale;
          const cx = (placed.xMm + (placed.rotated ? feat.yMm : feat.xMm)) * scale;
          const cy = H - (placed.yMm + (placed.rotated ? feat.xMm : feat.yMm)) * scale;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          if (isFullyCut) {
            ctx.fillStyle = '#140c07';
            ctx.fill();
          }
          if (showDxfOverlay && visibleLayers['3_ANYTOOL_CUTTHROUGH_INSIDE']) {
            ctx.strokeStyle = DXF_LAYER_MAP['3_ANYTOOL_CUTTHROUGH_INSIDE'].hexColor;
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        } else if (feat.kind === 'SCREW_MARK') {
          if (showDxfOverlay && visibleLayers['2_ANYTOOL_1MMDEEP_SCREWMARKS']) {
            const cx = (placed.xMm + (placed.rotated ? feat.yMm : feat.xMm)) * scale;
            const cy = H - (placed.yMm + (placed.rotated ? feat.xMm : feat.yMm)) * scale;
            ctx.fillStyle = DXF_LAYER_MAP['2_ANYTOOL_1MMDEEP_SCREWMARKS'].hexColor;
            ctx.beginPath();
            ctx.arc(cx, cy, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Layer 4: Outside Cut-Through Profile (Blue DXF / Dark Carved Kerf once machined)
      if (isFullyCut) {
        ctx.strokeStyle = '#1b1108';
        ctx.lineWidth = 5;
        ctx.strokeRect(px, py, pw, ph);
      }
      if (showDxfOverlay && visibleLayers['4_ANYTOOL_CUTTHROUGH_OUTSIDE']) {
        ctx.strokeStyle = isBomHighlighted
          ? '#22d3ee'
          : DXF_LAYER_MAP['4_ANYTOOL_CUTTHROUGH_OUTSIDE'].hexColor;
        ctx.lineWidth = isBomHighlighted ? 5 : isCuttingNow ? 3.5 : 2;
        ctx.strokeRect(px, py, pw, ph);
      } else if (isBomHighlighted) {
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 5;
        ctx.strokeRect(px, py, pw, ph);
      }

      // Layer 1: 1 mm Engraved Labels (Yellow)
      if ((showDxfOverlay && visibleLayers['1_ANYTOOL_1MMDEEP_LABELS']) || isFullyCut) {
        ctx.fillStyle = isFullyCut
          ? '#4a2e12'
          : DXF_LAYER_MAP['1_ANYTOOL_1MMDEEP_LABELS'].hexColor;
        const fontSize = Math.max(9, Math.min(16, Math.floor(Math.min(pw, ph) * 0.22)));
        ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
        ctx.fillText(placed.part.partUid, px + 6, py + Math.min(ph - 6, fontSize + 8));
      }
    });

    // Vacuum loss warning tint if fault is active
    if (vacuumLeakFaultActive) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, W - 10, H - 10);
    }

    texture.needsUpdate = true;
  }, [
    canvas,
    texture,
    sheet,
    showDxfOverlay,
    visibleLayers,
    cutProgress,
    vacuumLeakFaultActive,
    isPartHighlighted,
  ]);

  // Slight visual sheet shift warning if vacuum drops during cutting
  const shiftX = vacuumLeakFaultActive ? 0.015 : 0;

  return (
    <group ref={groupRef} position={[position[0] + shiftX, position[1], position[2]]}>
      <mesh
        castShadow
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          if (!sheet || !groupRef.current) return;
          const local = groupRef.current.worldToLocal(e.point.clone());
          const xMm = (local.x + 1.22) * 1000;
          const yMm = (0.61 - local.z) * 1000;
          const hit = sheet.parts.find(
            (p) =>
              xMm >= p.xMm &&
              xMm <= p.xMm + p.placedWidthMm &&
              yMm >= p.yMm &&
              yMm <= p.yMm + p.placedHeightMm
          );
          if (hit) {
            selectBomPart(hit.part.partUid, [
              hit.part.partUid,
              hit.part.material === 'SPRUCE_PLY_18'
                ? 'WOOD_SHEET_SPRUCE_18'
                : 'WOOD_SHEET_OSB3_18',
            ]);
          } else {
            selectBomPart(
              sheet.sheetCode,
              sheet.parts.slice(0, 12).map((p) => p.part.partUid)
            );
          }
        }}
      >
        <boxGeometry args={[2.44, 0.018, 1.22]} />
        <meshStandardMaterial attach="material-0" color="#9e7848" roughness={0.85} />
        <meshStandardMaterial attach="material-1" color="#9e7848" roughness={0.85} />
        <meshStandardMaterial attach="material-2" map={texture} roughness={0.78} />
        <meshStandardMaterial attach="material-3" color="#9e7848" roughness={0.85} />
        <meshStandardMaterial attach="material-4" color="#9e7848" roughness={0.85} />
        <meshStandardMaterial attach="material-5" color="#9e7848" roughness={0.85} />
      </mesh>

      {/* Glowing Cyan 3D Highlight Overlay for BOM-selected parts */}
      {highlightedParts.map((placed) => {
        const cx = -1.22 + (placed.xMm + placed.placedWidthMm / 2) / 1000;
        const cz = 0.61 - (placed.yMm + placed.placedHeightMm / 2) / 1000;
        const sx = Math.max(0.02, placed.placedWidthMm / 1000);
        const sz = Math.max(0.02, placed.placedHeightMm / 1000);
        return (
          <mesh key={`hl-${placed.part.partUid}`} position={[cx, 0.012, cz]}>
            <boxGeometry args={[sx, 0.005, sz]} />
            <meshStandardMaterial
              color="#22d3ee"
              emissive="#22d3ee"
              emissiveIntensity={0.85}
              transparent
              opacity={0.42}
            />
          </mesh>
        );
      })}
    </group>
  );
}
