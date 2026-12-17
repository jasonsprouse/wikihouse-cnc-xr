import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { evaluateMachiningPhysics } from '../../domain/makerspace/makerspaceCertification';
import {
  countBayCriticalFaults,
  getMachiningInstructorGuidance,
} from '../../domain/instructor/npcGuide';
import { useAppStore } from '../../state/useAppStore';
import { CanvasLabelSprite, OverheadTelemetryBoard } from '../CanvasSign';
import { InstructorNpc } from '../InstructorNpc';
import { StepHighlightHalo } from './StepHighlightHalo';
import { WorkshopEnvironment } from './WorkshopEnvironment';

export function MachiningBayRig() {
  const m = useAppStore((s) => s.machiningCert);
  const auditLog = useAppStore((s) => s.auditLog);
  const showInstructorNpc = useAppStore((s) => s.showInstructorNpc);
  const toggleMachiningFlag = useAppStore((s) => s.toggleMachiningFlag);
  const tickMachiningSim = useAppStore((s) => s.tickMachiningSim);

  const npcGuidance = useMemo(
    () =>
      getMachiningInstructorGuidance({
        machiningCert: m,
        criticalFaults: countBayCriticalFaults(auditLog, 'MACHINING'),
      }),
    [m, auditLog]
  );

  const chuckRef = useRef<THREE.Group>(null);
  const carriageRef = useRef<THREE.Group>(null);

  const phys = evaluateMachiningPhysics({
    spindleRpm: m.spindleRpm,
    diameterMm: 40,
    coolantOn: m.coolantOn,
    overloadFaultActive: m.overloadFaultActive,
  });

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    tickMachiningSim(dt);

    if (chuckRef.current && m.spindleRunning) {
      chuckRef.current.rotation.x += dt * (m.spindleRpm / 35);
    }
    if (carriageRef.current) {
      const targetX = 0.42 - m.progress * 0.55;
      carriageRef.current.position.x = THREE.MathUtils.lerp(
        carriageRef.current.position.x,
        targetX,
        0.2
      );
    }
  });

  return (
    <group>
      {/* Upgraded Workshop Environment (Brushed Concrete + Hazard Tape + Overhead Lights) */}
      <WorkshopEnvironment floorSize={[14, 14]} zoneSize={[4.4, 3.2]} />

      {/* Current Linear Step Pulsing 3D Halo & Pointer */}
      <StepHighlightHalo bayId="MACHINING" />

      {/* Precision Tool-Room Lathe Base & Ways */}
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.3, 0.84, 0.85]} />
        <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.45} />
      </mesh>
      {/* Headstock */}
      <mesh position={[-0.78, 1.06, 0]} castShadow>
        <boxGeometry args={[0.62, 0.52, 0.62]} />
        <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
      </mesh>

      {/* Rotating 3-Jaw Chuck + Ø40 mm 4140 Alloy Steel Bushing Stock */}
      <group ref={chuckRef} position={[-0.36, 1.08, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.16, 0.16, 0.16, 24]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.22} />
        </mesh>
        {/* 4140 Steel Round Bar Workpiece */}
        <mesh position={[0.38, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.055, 0.055, 0.65, 24]} />
          <meshStandardMaterial
            color={m.overloadFaultActive ? '#f97316' : '#cbd5e1'}
            emissive={m.overloadFaultActive ? '#ea580c' : '#000000'}
            emissiveIntensity={m.overloadFaultActive ? 0.6 : 0}
            metalness={0.9}
            roughness={0.18}
          />
        </mesh>

        {/* CRITICAL SAFETY PROP: Yellow T-Handle Chuck Key Seated Until Removed! */}
        {!m.chuckKeyRemoved && (
          <group
            position={[0, 0.24, 0]}
            onClick={(e) => {
              e.stopPropagation();
              toggleMachiningFlag('chuckKeyRemoved');
            }}
          >
            <mesh>
              <cylinderGeometry args={[0.014, 0.014, 0.22, 12]} />
              <meshStandardMaterial color="#eab308" emissive="#eab308" emissiveIntensity={0.5} />
            </mesh>
            <mesh position={[0, 0.11, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.015, 0.015, 0.2, 12]} />
              <meshStandardMaterial color="#eab308" emissive="#eab308" emissiveIntensity={0.5} />
            </mesh>
            <CanvasLabelSprite
              text="REMOVE CHUCK KEY!"
              position={[0, 0.28, 0]}
              scale={[0.85, 0.2, 1]}
              bg="#450a0a"
              border="#ef4444"
              color="#fecaca"
            />
          </group>
        )}
      </group>

      {/* Moving Cross-Slide Tool Post & Carbide Insert + Flood Coolant Stream */}
      <group ref={carriageRef} position={[0.42, 0.94, 0.18]}>
        <mesh castShadow>
          <boxGeometry args={[0.24, 0.24, 0.28]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} />
        </mesh>
        {/* Flood Coolant Stream */}
        {m.coolantOn && m.spindleRunning && (
          <mesh position={[0, 0.16, -0.14]} rotation={[0.4, 0, 0]}>
            <cylinderGeometry args={[0.012, 0.025, 0.22, 12]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.7} />
          </mesh>
        )}
      </group>

      {/* Clear Polycarbonate Chuck / Splash Guard Door (Click to Close) */}
      <mesh
        position={[0.05, m.guardDoorClosed ? 1.15 : 1.52, 0.38]}
        rotation={[m.guardDoorClosed ? 0 : -0.8, 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          toggleMachiningFlag('guardDoorClosed');
        }}
      >
        <boxGeometry args={[1.35, 0.52, 0.03]} />
        <meshStandardMaterial color="#a855f7" transparent opacity={0.24} roughness={0.15} />
      </mesh>

      {/* Overhead Machine Shop Telemetry Board */}
      <group position={[0, 2.2, -1.25]}>
        <mesh>
          <boxGeometry args={[2.52, 0.78, 0.06]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <OverheadTelemetryBoard
          headerTitle="MACHINE SHOP · MCH-BUSH-40"
          sheetCode="MCH-BUSH-40"
          tileLabels={['FLOOD COOLANT', 'SURFACE SPEED', 'CHUCK SAFETY', 'SPINDLE RPM']}
          statusText={
            !m.chuckKeyRemoved
              ? 'HAZARD: CHUCK KEY!'
              : m.overloadFaultActive
                ? 'ALARM: OVERLOAD/COOLANT'
                : m.spindleRunning
                  ? `TURNING ${Math.round(m.progress * 100)}%`
                  : m.cutCompleted
                    ? 'MICROMETER QA READY'
                    : 'SPINDLE STOPPED'
          }
          statusColor={
            !m.chuckKeyRemoved || m.overloadFaultActive
              ? '#f87171'
              : m.spindleRunning
                ? '#c084fc'
                : '#cbd5e1'
          }
          vacuumBar={m.coolantOn ? 'COOLANT ON' : 'COOLANT OFF'}
          vacuumSafe={m.coolantOn}
          feedMmMin={`${phys.surfaceSpeedMMin} m/m`}
          chipLoadMm={m.chuckKeyRemoved ? 'KEY CLEAR' : 'KEY SEATED'}
          chipOptimal={m.chuckKeyRemoved && phys.status === 'OPTIMAL'}
          spindleRpmText={`${m.spindleRunning ? m.spindleRpm : 0} RPM`}
        />
      </group>

      <InstructorNpc
        guidance={npcGuidance}
        position={[1.68, 0, -0.78]}
        rotation={[0, -0.72, 0]}
        scale={1}
        boardOffset={[0, 2.08, 0]}
        visible={showInstructorNpc}
      />
    </group>
  );
}
