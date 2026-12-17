import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  countBayCriticalFaults,
  getRobotTestingInstructorGuidance,
} from '../../domain/instructor/npcGuide';
import { evaluateRobotTestTelemetry } from '../../domain/robotics/robotCertification';
import { useAppStore } from '../../state/useAppStore';
import { CanvasLabelSprite, OverheadTelemetryBoard } from '../CanvasSign';
import { InstructorNpc } from '../InstructorNpc';
import { ModularRobotMesh } from '../robotics/ModularRobotMesh';
import { RecessedControlConsole } from './RecessedControlConsole';
import { StepHighlightHalo } from './StepHighlightHalo';
import { WorkshopEnvironment } from './WorkshopEnvironment';

export function RobotTestCellRig() {
  const test = useAppStore((s) => s.robotTestingCert);
  const robotFleet = useAppStore((s) => s.robotFleet);
  const robotBom = useAppStore((s) => s.robotBom);
  const auditLog = useAppStore((s) => s.auditLog);
  const showInstructorNpc = useAppStore((s) => s.showInstructorNpc);

  const toggleRobotTestFlag = useAppStore((s) => s.toggleRobotTestFlag);
  const toggleRobotTestEStop = useAppStore((s) => s.toggleRobotTestEStop);
  const clearRobotTestFault = useAppStore((s) => s.clearRobotTestFault);
  const tickRobotTestSim = useAppStore((s) => s.tickRobotTestSim);
  const resolveTimedDrillByEStop = useAppStore((s) => s.resolveTimedDrillByEStop);

  const handlePhysicalEStopClick = () => {
    resolveTimedDrillByEStop();
    toggleRobotTestEStop();
  };

  const robotGroupRef = useRef<THREE.Group>(null);
  const wheelSpinRef = useRef(0);
  const strideRef = useRef(0);
  const faultPulseRef = useRef<THREE.Mesh>(null);

  const tel = evaluateRobotTestTelemetry(test);

  const npcGuidance = useMemo(
    () =>
      getRobotTestingInstructorGuidance({
        test,
        robotLabel: robotBom.robotLabel,
        criticalFaults: countBayCriticalFaults(auditLog, 'ROBOT_TESTING'),
      }),
    [test, robotBom.robotLabel, auditLog]
  );

  // Live trajectory & dynamic wheel/leg articulation
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.08);
    tickRobotTestSim(dt);

    if (test.testRunning && !test.eStopLatched && !test.watchdogFaultActive) {
      wheelSpinRef.current += dt * test.robotSpeedMs * 8.5;
      strideRef.current += dt * test.robotSpeedMs * 5.2;
    }

    // Smooth figure-8 / oval commissioning path inside the 5.2 m safety cell
    const theta = test.progress * Math.PI * 2;
    const rx = Math.sin(theta) * 1.45;
    const rz = Math.sin(theta * 2) * 0.72;
    const dx = Math.cos(theta) * 1.45;
    const dz = Math.cos(theta * 2) * 1.44;
    const heading = Math.atan2(-dz, dx);

    if (robotGroupRef.current) {
      robotGroupRef.current.position.x = THREE.MathUtils.lerp(robotGroupRef.current.position.x, rx, 0.22);
      robotGroupRef.current.position.z = THREE.MathUtils.lerp(robotGroupRef.current.position.z, rz, 0.22);
      robotGroupRef.current.rotation.y = heading;
    }

    if (faultPulseRef.current) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 14) * 0.18;
      faultPulseRef.current.scale.set(pulse, 1, pulse);
    }
  });

  const perimeterArmed = test.interlockGateClosed && test.lightCurtainArmed;
  const activeAlert = test.obstacleFaultActive || test.overCurrentFaultActive || test.watchdogFaultActive;
  const statusText = test.obstacleFaultActive
    ? 'ALARM: ISO 3691-4 INTRUSION!'
    : test.overCurrentFaultActive
      ? 'ALARM: ISO 15066 OVER-CURRENT!'
      : test.watchdogFaultActive
        ? 'ALARM: WATCHDOG BRAKE LOCK!'
        : test.eStopLatched
          ? 'E-STOP / STO LATCHED'
          : test.testRunning
            ? `COMMISSIONING ${Math.round(test.progress * 100)}%`
            : test.testCompleted
              ? 'RUN COMPLETE · CHECK QA'
              : 'TEST CELL STANDBY';

  const statusColor = activeAlert || test.eStopLatched
    ? '#f87171'
    : test.testRunning || test.testCompleted
      ? '#34d399'
      : '#fbbf24';

  return (
    <group>
      {/* Upgraded Workshop Environment (Brushed Concrete + Hazard Tape + Overhead Lights) */}
      <WorkshopEnvironment floorSize={[16, 16]} zoneSize={[5.6, 4.8]} />

      {/* Current Linear Step Pulsing 3D Halo & Pointer */}
      <StepHighlightHalo bayId="ROBOT_TESTING" />

      {/* Painted 5.2 m x 4.4 m ISO 3691-4 Safety Arena Pad */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]} receiveShadow>
        <planeGeometry args={[5.2, 4.4]} />
        <meshStandardMaterial color="#0f172a" roughness={0.85} />
      </mesh>

      {/* Four Corner Light-Curtain Optical Safety Bollards */}
      {[
        [-2.6, 0.9, -2.2],
        [2.6, 0.9, -2.2],
        [-2.6, 0.9, 2.2],
        [2.6, 0.9, 2.2],
      ].map((pos, idx) => (
        <group key={`bollard-${idx}`} position={pos as [number, number, number]}>
          <mesh
            castShadow
            onClick={(e) => {
              e.stopPropagation();
              toggleRobotTestFlag('lightCurtainArmed');
            }}
          >
            <boxGeometry args={[0.12, 1.8, 0.12]} />
            <meshStandardMaterial color="#facc15" roughness={0.45} metalness={0.35} />
          </mesh>
          {/* Optical Curtain Status LED Strip */}
          <mesh position={[0, 0.65, 0]}>
            <cylinderGeometry args={[0.075, 0.075, 0.12, 16]} />
            <meshStandardMaterial
              color={perimeterArmed ? '#10b981' : '#ef4444'}
              emissive={perimeterArmed ? '#10b981' : '#ef4444'}
              emissiveIntensity={0.85}
            />
          </mesh>
        </group>
      ))}

      {/* Perimeter Optical Light-Curtain Laser Beams */}
      {[
        { pos: [0, 0.75, -2.2] as [number, number, number], args: [5.1, 0.025, 0.025] as [number, number, number] },
        { pos: [0, 0.75, 2.2] as [number, number, number], args: [5.1, 0.025, 0.025] as [number, number, number] },
        { pos: [-2.6, 0.75, 0] as [number, number, number], args: [0.025, 0.025, 4.3] as [number, number, number] },
        { pos: [2.6, 0.75, 0] as [number, number, number], args: [0.025, 0.025, 4.3] as [number, number, number] },
      ].map((beam, idx) => (
        <mesh key={`beam-${idx}`} position={beam.pos}>
          <boxGeometry args={beam.args} />
          <meshStandardMaterial
            color={perimeterArmed ? '#38bdf8' : '#ef4444'}
            emissive={perimeterArmed ? '#38bdf8' : '#ef4444'}
            emissiveIntensity={0.75}
            transparent
            opacity={0.7}
          />
        </mesh>
      ))}

      {/* Operator Wireless E-Stop & Dead-Man Safety Pendant Recessed Console (Outside Gate) */}
      <group position={[-2.35, 0, 1.85]} rotation={[0, 0.38, 0]}>
        <RecessedControlConsole
          title="WIRELESS E-STOP PENDANT"
          position={[0, 0, 0]}
          pedestalHeight={0.96}
          width={0.68}
          height={0.34}
          columns={2}
          buttons={[
            {
              id: 'wireless-estop-btn',
              label: 'E-STOP / STO',
              shortLabel: test.eStopLatched ? 'LATCHED' : 'E-STOP',
              statusColor: test.eStopLatched ? '#ef4444' : '#dc2626',
              active: test.eStopLatched,
              fault: activeAlert || test.eStopLatched,
              secondaryDetail: test.eStopLatched
                ? 'Category-3 STO latched — press to reset'
                : 'Wireless STO mushroom & 4s drill stop',
              onPress: handlePhysicalEStopClick,
            },
            {
              id: 'deadman-pendant-btn',
              label: 'DEAD-MAN',
              shortLabel: test.deadManSwitchEngaged ? 'DEADMAN OK' : 'HOLD DETENT',
              statusColor: test.deadManSwitchEngaged ? '#10b981' : '#f59e0b',
              active: test.deadManSwitchEngaged,
              secondaryDetail: test.deadManSwitchEngaged
                ? '3-position enabling switch center detent active'
                : 'Engage 3-position dead-man pendant switch',
              onPress: () => toggleRobotTestFlag('deadManSwitchEngaged'),
            },
          ]}
        />

        {/* Physical Red Mushroom E-Stop Collar & Switch */}
        <group position={[0.42, 1.0, 0.04]}>
          <mesh position={[0, -0.02, 0]} castShadow>
            <boxGeometry args={[0.16, 0.04, 0.16]} />
            <meshStandardMaterial color="#facc15" roughness={0.4} />
          </mesh>
          <mesh
            position={[0, test.eStopLatched ? 0.01 : 0.035, 0]}
            onClick={(e) => {
              e.stopPropagation();
              handlePhysicalEStopClick();
            }}
          >
            <cylinderGeometry args={[0.07, 0.055, 0.07, 18]} />
            <meshStandardMaterial
              color="#dc2626"
              emissive="#ef4444"
              emissiveIntensity={test.eStopLatched || activeAlert ? 0.95 : 0.35}
            />
          </mesh>
        </group>
      </group>

      {/* Animated Driving Modular Robot + Live 360° ISO 3691-4 LiDAR Safety Cones */}
      <group ref={robotGroupRef} position={[0, 0.015, 0]}>
        <ModularRobotMesh
          config={robotFleet.activeUnit}
          wheelSpinRad={wheelSpinRef.current}
          stridePhase={strideRef.current}
          estopActive={test.eStopLatched || activeAlert}
          scale={1.0}
        />

        {/* ISO 3691-4 1.8 m Warning Field (Amber Ring) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[1.66, 1.8, 48]} />
          <meshStandardMaterial
            color="#f59e0b"
            emissive="#f59e0b"
            emissiveIntensity={test.lidarSafetyZonesVerified ? 0.45 : 0.15}
            transparent
            opacity={0.42}
          />
        </mesh>

        {/* ISO 3691-4 0.6 m Protective Stop Field (Red Ring) */}
        <mesh ref={faultPulseRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
          <ringGeometry args={[0.52, 0.64, 40]} />
          <meshStandardMaterial
            color="#ef4444"
            emissive="#ef4444"
            emissiveIntensity={test.obstacleFaultActive ? 1.1 : 0.45}
            transparent
            opacity={test.obstacleFaultActive ? 0.85 : 0.45}
          />
        </mesh>

        {/* DRILL 1 VISUAL: Test Pedestrian Mannequin inside 0.6 m Protective Stop Cone */}
        {test.obstacleFaultActive && (
          <group
            position={[0.52, 0, 0]}
            onClick={(e) => {
              e.stopPropagation();
              clearRobotTestFault();
            }}
          >
            <mesh position={[0, 0.55, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.16, 1.1, 16]} />
              <meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={0.5} />
            </mesh>
            <mesh position={[0, 1.22, 0]} castShadow>
              <sphereGeometry args={[0.13, 14, 14]} />
              <meshStandardMaterial color="#fed7aa" />
            </mesh>
            <CanvasLabelSprite
              text="INTRUSION (<0.6m)!"
              position={[0, 1.55, 0]}
              scale={[1.4, 0.28, 1]}
              bg="#450a0a"
              border="#ef4444"
              color="#fecaca"
              onClick={clearRobotTestFault}
            />
          </group>
        )}

        {/* DRILL 2 VISUAL: Actuator Over-Current / ISO 15066 Thermal & Force Alert Halo */}
        {test.overCurrentFaultActive && (
          <mesh position={[0, 0.48, 0]}>
            <torusGeometry args={[0.55, 0.035, 14, 32]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.2} />
          </mesh>
        )}

        {/* DRILL 3 VISUAL: Comms Watchdog Lost Beacon */}
        {test.watchdogFaultActive && (
          <CanvasLabelSprite
            text="HEARTBEAT LOST · BRAKES LOCKED"
            position={[0, 1.35, 0]}
            scale={[2.0, 0.34, 1]}
            bg="#450a0a"
            border="#f59e0b"
            color="#fde68a"
            onClick={clearRobotTestFault}
          />
        )}
      </group>

      {/* Overhead Live Commissioning Telemetry Board (Pure CanvasTexture) */}
      <group position={[0, 2.55, -2.35]}>
        <OverheadTelemetryBoard
          headerTitle={`BAY 7 · ISO ROBOT TEST CELL (${robotFleet.activeUnit.unitCode})`}
          sheetCode={robotFleet.activeUnit.unitCode}
          tileLabels={['SPEED / STOP', 'DRIVE AMPS', 'LIDAR RANGE', 'CAN HEARTBEAT']}
          statusText={statusText}
          statusColor={statusColor}
          vacuumBar={`${tel.speedMs.toFixed(1)} m/s`}
          vacuumSafe={!activeAlert && perimeterArmed}
          feedMmMin={`${tel.motorCurrentA.toFixed(1)} A`}
          chipLoadMm={`${tel.lidarMinRangeM.toFixed(2)} m`}
          chipOptimal={!test.obstacleFaultActive && !test.overCurrentFaultActive}
          spindleRpmText={`${tel.canHeartbeatMs} ms`}
        />
      </group>

      {/* FORGE-01 Procedural Instructor NPC Safely Outside Perimeter Gate */}
      <InstructorNpc
        guidance={npcGuidance}
        position={[3.15, 0, 0.95]}
        rotation={[0, -0.95, 0]}
        scale={1.1}
        boardOffset={[0, 2.32, 0]}
        visible={showInstructorNpc}
      />
    </group>
  );
}
