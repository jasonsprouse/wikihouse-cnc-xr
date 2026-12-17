import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  countBayCriticalFaults,
  getLaserInstructorGuidance,
} from '../../domain/instructor/npcGuide';
import { useAppStore } from '../../state/useAppStore';
import { CanvasLabelSprite, OverheadTelemetryBoard } from '../CanvasSign';
import { InstructorNpc } from '../InstructorNpc';
import { StepHighlightHalo } from './StepHighlightHalo';
import { WorkshopEnvironment } from './WorkshopEnvironment';

export function LaserBayRig() {
  const l = useAppStore((s) => s.laserCert);
  const laserSheets = useAppStore((s) => s.fabrication.laser.sheets);
  const activeLaserIdx = useAppStore((s) => s.activeLaserSheetIndex);
  const auditLog = useAppStore((s) => s.auditLog);
  const showInstructorNpc = useAppStore((s) => s.showInstructorNpc);
  const toggleLaserFlag = useAppStore((s) => s.toggleLaserFlag);
  const toggleLaserEStop = useAppStore((s) => s.toggleLaserEStop);
  const resolveTimedDrillByEStop = useAppStore((s) => s.resolveTimedDrillByEStop);
  const tickLaserSim = useAppStore((s) => s.tickLaserSim);

  const headRef = useRef<THREE.Group>(null);
  const beamRef = useRef<THREE.Mesh>(null);
  const flareRef = useRef<THREE.Mesh>(null);

  const activeSheet = laserSheets[activeLaserIdx];

  const npcGuidance = useMemo(
    () =>
      getLaserInstructorGuidance({
        laserCert: l,
        activeSheetCode: activeSheet?.sheetCode,
        criticalFaults: countBayCriticalFaults(auditLog, 'LASER'),
      }),
    [l, activeSheet?.sheetCode, auditLog]
  );

  // Dynamic CanvasTexture rendering active laser nested steel/acrylic sheet (or PVC hazard stripes!)
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1000;
    c.height = 500;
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
    const W = canvas.width;
    const H = canvas.height;

    if (l.materialSelected === 'PVC_VINYL_TRAP') {
      ctx.fillStyle = '#3f1d2b';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 14;
      ctx.strokeRect(10, 10, W - 20, H - 20);
      ctx.fillStyle = '#fecaca';
      ctx.font = '700 42px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('HAZARD: PVC / VINYL SHEET (CHLORINE)', W / 2, H / 2 - 14);
      ctx.font = '600 24px "JetBrains Mono", monospace';
      ctx.fillText('DO NOT LASER CUT — SWAP TO S275 STEEL OR CAST ACRYLIC', W / 2, H / 2 + 34);
      texture.needsUpdate = true;
      return;
    }

    ctx.fillStyle = l.materialSelected === 'MILD_STEEL_4MM' ? '#475569' : '#0c4a6e';
    ctx.fillRect(0, 0, W, H);

    if (activeSheet) {
      const sx = W / activeSheet.sheetWidthMm;
      const sy = H / activeSheet.sheetHeightMm;
      const cutCount = Math.floor(l.progress * activeSheet.parts.length);
      activeSheet.parts.forEach((p, idx) => {
        const px = p.xMm * sx;
        const py = H - (p.yMm + p.placedHeightMm) * sy;
        const pw = p.placedWidthMm * sx;
        const ph = p.placedHeightMm * sy;
        ctx.strokeStyle = idx < cutCount ? '#38bdf8' : '#cbd5e1';
        ctx.lineWidth = idx < cutCount ? 3 : 1.5;
        ctx.strokeRect(px, py, pw, ph);
      });
    }
    texture.needsUpdate = true;
  }, [canvas, texture, l.materialSelected, l.progress, activeSheet]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    tickLaserSim(dt);

    const tx = -1.05 + ((l.progress * 4.5) % 1) * 2.1;
    const tz = -0.48 + l.progress * 0.96;
    if (headRef.current) {
      headRef.current.position.x = THREE.MathUtils.lerp(headRef.current.position.x, tx, 0.25);
      headRef.current.position.z = THREE.MathUtils.lerp(headRef.current.position.z, tz, 0.25);
    }
    if (beamRef.current) {
      beamRef.current.visible = l.laserRunning;
    }
    if (flareRef.current) {
      flareRef.current.visible = l.flareFaultActive;
      if (l.flareFaultActive) {
        const pulse = 1 + Math.sin(state.clock.elapsedTime * 28) * 0.3;
        flareRef.current.scale.set(pulse, pulse * 1.4, pulse);
      }
    }
  });

  return (
    <group>
      {/* Upgraded Workshop Environment (Brushed Concrete + Hazard Tape + Overhead Lights) */}
      <WorkshopEnvironment floorSize={[14, 14]} zoneSize={[4.8, 3.6]} />

      {/* Current Linear Step Pulsing 3D Halo & Pointer */}
      <StepHighlightHalo bayId="LASER" />

      {/* Enclosed 3kW Fiber / CO2 Laser Bed Chassis */}
      <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.75, 0.92, 1.55]} />
        <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.4} />
      </mesh>

      {/* Active Sheet Material on Honeycomb Laser Bed */}
      <mesh position={[0, 0.935, 0]} receiveShadow>
        <boxGeometry args={[2.35, 0.014, 1.18]} />
        <meshStandardMaterial attach="material-0" color="#334155" />
        <meshStandardMaterial attach="material-1" color="#334155" />
        <meshStandardMaterial attach="material-2" map={texture} roughness={0.45} metalness={0.5} />
        <meshStandardMaterial attach="material-3" color="#334155" />
        <meshStandardMaterial attach="material-4" color="#334155" />
        <meshStandardMaterial attach="material-5" color="#334155" />
      </mesh>

      {/* Animated Laser Cutting Head & Plasma Beam */}
      <group ref={headRef} position={[-0.9, 1.15, -0.35]}>
        <mesh castShadow>
          <boxGeometry args={[0.16, 0.22, 0.16]} />
          <meshStandardMaterial color="#06b6d4" metalness={0.7} roughness={0.25} />
        </mesh>
        <mesh ref={beamRef} position={[0, -0.14, 0]} visible={false}>
          <cylinderGeometry args={[0.006, 0.012, 0.22, 12]} />
          <meshBasicMaterial color="#38bdf8" />
        </mesh>
        {/* Flare-up Fire Hazard Cone */}
        <mesh ref={flareRef} position={[0, -0.16, 0]} visible={false}>
          <coneGeometry args={[0.12, 0.28, 12]} />
          <meshBasicMaterial color="#f97316" transparent opacity={0.85} />
        </mesh>
      </group>

      {/* Hinged OD6+ Laser Safety Enclosure Lid (Click to Open/Close Interlock) */}
      <group
        position={[0, 0.94, -0.75]}
        rotation={[l.lidClosed ? 0 : -0.68, 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          toggleLaserFlag('lidClosed');
        }}
      >
        <mesh position={[0, 0.34, 0.75]}>
          <boxGeometry args={[2.68, 0.62, 1.48]} />
          <meshStandardMaterial
            color="#0284c7"
            transparent
            opacity={0.22}
            roughness={0.15}
            metalness={0.3}
          />
        </mesh>
      </group>

      {/* Interactive Laser E-STOP Pedestal */}
      <group
        position={[-1.75, 0, 0.75]}
        onClick={(e) => {
          e.stopPropagation();
          resolveTimedDrillByEStop();
          toggleLaserEStop();
        }}
      >
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[0.32, 1.0, 0.32]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>
        <mesh position={[0, 1.05, 0]}>
          <cylinderGeometry args={[0.05, 0.045, 0.05, 20]} />
          <meshStandardMaterial
            color="#dc2626"
            emissive="#ef4444"
            emissiveIntensity={l.eStopLatched || l.flareFaultActive ? 0.9 : 0.2}
          />
        </mesh>
        <CanvasLabelSprite
          text={l.eStopLatched ? 'SHUTTER LOCKED' : 'LASER E-STOP'}
          position={[0, 1.24, 0]}
          scale={[0.62, 0.14, 1]}
          bg={l.flareFaultActive ? '#7f1d1d' : '#020617'}
          border="#ef4444"
          color="#fecaca"
        />
      </group>

      {/* Overhead Laser Telemetry Board */}
      <group position={[0, 2.2, -1.35]}>
        <mesh>
          <boxGeometry args={[2.52, 0.78, 0.06]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <OverheadTelemetryBoard
          headerTitle={`LASER CUTTER · ${activeSheet?.sheetCode ?? 'LSR-01'}`}
          sheetCode={activeSheet?.sheetCode ?? 'LSR-01'}
          tileLabels={['FUME EXHAUST', 'LASER SOURCE', 'Z FOCAL HEIGHT', 'INTERLOCK LID']}
          statusText={
            l.materialSelected === 'PVC_VINYL_TRAP'
              ? 'HAZARD: PVC LOADED!'
              : l.flareFaultActive
                ? 'ALARM: FLARE-UP!'
                : l.laserRunning
                  ? `CUTTING ${Math.round(l.progress * 100)}%`
                  : l.cutCompleted
                    ? 'KERF QA READY'
                    : 'INTERLOCK READY'
          }
          statusColor={
            l.materialSelected === 'PVC_VINYL_TRAP' || l.flareFaultActive
              ? '#f87171'
              : l.laserRunning
                ? '#38bdf8'
                : '#cbd5e1'
          }
          vacuumBar={l.fumeExtractorOn ? 'HEPA ON' : 'EXHAUST OFF'}
          vacuumSafe={l.fumeExtractorOn}
          feedMmMin={l.materialSelected === 'MILD_STEEL_4MM' ? '3 kW O₂' : l.materialSelected === 'CAST_ACRYLIC_6MM' ? '150W CO₂' : 'BLOCKED'}
          chipLoadMm={l.focusCalibrated ? 'Z 1.0 mm' : 'UNFOCUSED'}
          chipOptimal={l.focusCalibrated && l.materialSelected !== 'PVC_VINYL_TRAP'}
          spindleRpmText={l.lidClosed ? 'LID SHUT' : 'LID OPEN'}
        />
      </group>

      <InstructorNpc
        guidance={npcGuidance}
        position={[1.75, 0, -0.85]}
        rotation={[0, -0.72, 0]}
        scale={1}
        boardOffset={[0, 2.08, 0]}
        visible={showInstructorNpc}
      />
    </group>
  );
}
