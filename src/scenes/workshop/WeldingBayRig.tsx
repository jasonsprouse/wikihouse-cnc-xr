import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { evaluateWeldPhysics } from '../../domain/makerspace/makerspaceCertification';
import {
  countBayCriticalFaults,
  getWeldingInstructorGuidance,
} from '../../domain/instructor/npcGuide';
import { useAppStore } from '../../state/useAppStore';
import { CanvasLabelSprite, OverheadTelemetryBoard } from '../CanvasSign';
import { InstructorNpc } from '../InstructorNpc';
import { StepHighlightHalo } from './StepHighlightHalo';
import { WorkshopEnvironment } from './WorkshopEnvironment';

export function WeldingBayRig() {
  const w = useAppStore((s) => s.weldingCert);
  const auditLog = useAppStore((s) => s.auditLog);
  const showInstructorNpc = useAppStore((s) => s.showInstructorNpc);
  const toggleWeldingFlag = useAppStore((s) => s.toggleWeldingFlag);
  const tickWeldingSim = useAppStore((s) => s.tickWeldingSim);

  const npcGuidance = useMemo(
    () =>
      getWeldingInstructorGuidance({
        weldingCert: w,
        criticalFaults: countBayCriticalFaults(auditLog, 'WELDING'),
      }),
    [w, auditLog]
  );

  const torchRef = useRef<THREE.Group>(null);
  const arcLightRef = useRef<THREE.PointLight>(null);
  const sparksRef = useRef<THREE.Points>(null);

  const phys = evaluateWeldPhysics({
    voltageV: w.voltageV,
    wireFeedMMin: w.wireFeedMMin,
    gasFlowLMin: w.gasFlowLMin,
    gasLeakActive: w.gasLeakFaultActive,
  });

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    tickWeldingSim(dt);

    const seamX = -0.45 + w.progress * 0.9;
    if (torchRef.current) {
      torchRef.current.position.x = THREE.MathUtils.lerp(torchRef.current.position.x, seamX, 0.25);
    }
    if (arcLightRef.current) {
      const flicker = w.arcRunning ? 3.5 + Math.sin(state.clock.elapsedTime * 68) * 1.5 : 0;
      arcLightRef.current.intensity = w.burnThroughFaultActive ? flicker * 1.8 : flicker;
      arcLightRef.current.position.x = seamX;
    }
    if (sparksRef.current) {
      sparksRef.current.visible = w.arcRunning;
      sparksRef.current.position.x = seamX;
      if (w.arcRunning) sparksRef.current.rotation.y += dt * 16;
    }
  });

  const sparkPositions = new Float32Array(72);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = 0.05 + (i % 4) * 0.035;
    sparkPositions[i * 3] = Math.cos(a) * r;
    sparkPositions[i * 3 + 1] = 0.04 + (i % 5) * 0.03;
    sparkPositions[i * 3 + 2] = Math.sin(a) * r;
  }

  return (
    <group>
      {/* Upgraded Workshop Environment (Brushed Concrete + Hazard Tape + Overhead Lights) */}
      <WorkshopEnvironment floorSize={[14, 14]} zoneSize={[4.6, 3.6]} />

      {/* Current Linear Step Pulsing 3D Halo & Pointer */}
      <StepHighlightHalo bayId="WELDING" />

      {/* Heavy Nitrided Steel Fixture Welding Table */}
      <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.8, 0.08, 1.0]} />
        <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} />
      </mesh>
      {[
        [-0.82, -0.42],
        [0.82, -0.42],
        [-0.82, 0.42],
        [0.82, 0.42],
      ].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.41, lz]}>
          <boxGeometry args={[0.08, 0.82, 0.08]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.4} />
        </mesh>
      ))}

      {/* WikiHouse 4 mm Mild Steel Hold-Down Bracket Weldment Clamped on Table */}
      <group position={[0, 0.91, 0]}>
        {/* Base Plate */}
        <mesh position={[0, 0, 0]} castShadow>
          <boxGeometry args={[1.05, 0.025, 0.34]} />
          <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.28} />
        </mesh>
        {/* Vertical Hold-Down Gusset Web */}
        <mesh position={[0, 0.14, 0]} castShadow>
          <boxGeometry args={[1.02, 0.26, 0.025]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.28} />
        </mesh>
        {/* Progressive Glowing Molten Weld Bead Trail */}
        {w.progress > 0.01 && (
          <mesh position={[-0.45 + (w.progress * 0.9) / 2, 0.025, 0.02]}>
            <boxGeometry args={[Math.max(0.02, w.progress * 0.9), 0.022, 0.024]} />
            <meshStandardMaterial
              color={w.gasLeakFaultActive ? '#7f1d1d' : '#f97316'}
              emissive={w.arcRunning ? '#fb923c' : '#7c2d12'}
              emissiveIntensity={w.arcRunning ? 1.4 : 0.25}
              metalness={0.6}
              roughness={0.35}
            />
          </mesh>
        )}
        {/* Work Ground Clamp (Clickable) */}
        <mesh
          position={[0.56, 0.02, 0.14]}
          onClick={(e) => {
            e.stopPropagation();
            toggleWeldingFlag('groundClampAttached');
          }}
        >
          <boxGeometry args={[0.12, 0.06, 0.08]} />
          <meshStandardMaterial
            color={w.groundClampAttached ? '#f59e0b' : '#475569'}
            emissive={w.groundClampAttached ? '#b45309' : '#000000'}
            emissiveIntensity={0.4}
            metalness={0.8}
          />
        </mesh>
      </group>

      {/* Animated MIG Welding Torch */}
      <group ref={torchRef} position={[-0.45, 1.06, 0.14]} rotation={[0.55, 0, -0.25]}>
        <mesh>
          <cylinderGeometry args={[0.018, 0.012, 0.22, 16]} />
          <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.14, 0.06]} rotation={[0.6, 0, 0]}>
          <cylinderGeometry args={[0.024, 0.024, 0.2, 16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.6} />
        </mesh>
      </group>

      {/* Arc Flash Light & Spark Spray */}
      <pointLight
        ref={arcLightRef}
        position={[-0.45, 0.98, 0.08]}
        intensity={0}
        distance={5}
        color={w.burnThroughFaultActive ? '#fde047' : '#93c5fd'}
      />
      <points ref={sparksRef} position={[-0.45, 0.95, 0.06]} visible={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[sparkPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color={w.gasLeakFaultActive ? '#ef4444' : '#fde047'}
          size={0.028}
          transparent
          opacity={0.95}
        />
      </points>

      {/* Argon/CO2 82/18 Shielding Gas Cylinder (Click to Open Valve) */}
      <group
        position={[1.55, 0, -0.55]}
        onClick={(e) => {
          e.stopPropagation();
          toggleWeldingFlag('gasCylinderOpen');
        }}
      >
        <mesh position={[0, 0.8, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.14, 1.6, 20]} />
          <meshStandardMaterial color="#15803d" metalness={0.35} roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.68, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.14, 16]} />
          <meshStandardMaterial
            color={w.gasCylinderOpen ? '#22c55e' : '#ef4444'}
            metalness={0.75}
          />
        </mesh>
        <CanvasLabelSprite
          text={w.gasCylinderOpen ? `Ar/CO2 ${w.gasFlowLMin} L/m` : 'GAS CLOSED'}
          position={[0, 1.98, 0]}
          scale={[0.85, 0.2, 1]}
          bg="#020617"
          border={w.gasCylinderOpen ? '#22c55e' : '#ef4444'}
          color={w.gasCylinderOpen ? '#86efac' : '#fecaca'}
        />
      </group>

      {/* Interactive Red PVC Welding Spark Curtain (Click to Close) */}
      <mesh
        position={[-1.88, 1.15, w.curtainClosed ? -0.15 : -1.05]}
        onClick={(e) => {
          e.stopPropagation();
          toggleWeldingFlag('curtainClosed');
        }}
      >
        <boxGeometry args={[0.04, 2.3, w.curtainClosed ? 2.4 : 0.6]} />
        <meshStandardMaterial color="#dc2626" transparent opacity={0.36} />
      </mesh>

      {/* Overhead Welding Telemetry Board */}
      <group position={[0, 2.15, -1.3]}>
        <mesh>
          <boxGeometry args={[2.52, 0.78, 0.06]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <OverheadTelemetryBoard
          headerTitle="MIG/TIG WELDING · WLD-HD-BRK"
          sheetCode="WLD-HD-BRK"
          tileLabels={['SHIELDING GAS', 'ARC VOLTAGE', 'WIRE FEED', 'HEAT INPUT']}
          statusText={
            w.gasLeakFaultActive
              ? 'ALARM: GAS LOSS!'
              : w.burnThroughFaultActive
                ? 'ALARM: BURN-THROUGH'
                : w.arcRunning
                  ? `WELDING ${Math.round(w.progress * 100)}%`
                  : w.weldCompleted
                    ? 'WELD QA READY'
                    : 'STANDBY'
          }
          statusColor={
            w.gasLeakFaultActive || w.burnThroughFaultActive
              ? '#f87171'
              : w.arcRunning
                ? '#38bdf8'
                : '#cbd5e1'
          }
          vacuumBar={`${w.gasLeakFaultActive ? 3 : w.gasCylinderOpen ? w.gasFlowLMin : 0} L/min`}
          vacuumSafe={!w.gasLeakFaultActive && w.gasCylinderOpen && w.gasFlowLMin >= 14}
          feedMmMin={`${w.voltageV.toFixed(1)} V`}
          chipLoadMm={`${w.wireFeedMMin.toFixed(1)} m/m`}
          chipOptimal={phys.status === 'OPTIMAL'}
          spindleRpmText={`${phys.heatInputKjMm} kJ/mm`}
        />
      </group>

      <InstructorNpc
        guidance={npcGuidance}
        position={[1.85, 0, -1.05]}
        rotation={[0, -0.72, 0]}
        scale={1}
        boardOffset={[0, 2.08, 0]}
        visible={showInstructorNpc}
      />
    </group>
  );
}
