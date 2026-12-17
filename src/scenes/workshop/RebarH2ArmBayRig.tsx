import { useMemo } from 'react';
import {
  getRebarH2ArmInstructorGuidance,
} from '../../domain/instructor/npcGuide';
import {
  evaluateRebarH2SafetyLoop,
  getRebarH2BomSummary,
} from '../../domain/robotics/rebarH2Engine';
import type { ModularRobotConfig } from '../../domain/robotics/types';
import { useAppStore } from '../../state/useAppStore';
import { CanvasLabelSprite, OverheadTelemetryBoard } from '../CanvasSign';
import { InstructorNpc } from '../InstructorNpc';
import { ModularRobotMesh } from '../robotics/ModularRobotMesh';

const REBAR_H2_DISPLAY_CONFIG: ModularRobotConfig = {
  id: 'bay8-rebar-h2-dog',
  unitCode: 'RBT-05',
  name: 'Welded ASTM A706 Rebar H2 4-DOF Robot Dog',
  baseId: 'REBAR_H2_QUADRUPED_ARM',
  payloadId: 'REBAR_4DOF_ARM',
  chassisMaterial: 'ASTM_A706_REBAR_TRUSS',
  quantity: 1,
  includeAssemblyJig: true,
  includeSpareQuickSwapPlate: true,
};

export function RebarH2ArmBayRig() {
  const r = useAppStore((s) => s.rebarH2ArmCert);
  const auditLog = useAppStore((s) => s.auditLog);
  const showInstructorNpc = useAppStore((s) => s.showInstructorNpc);

  const setRebarH2PowertrainMode = useAppStore((s) => s.setRebarH2PowertrainMode);
  const selectRebarGrade = useAppStore((s) => s.selectRebarGrade);
  const selectFuelCellBayVentilation = useAppStore((s) => s.selectFuelCellBayVentilation);
  const toggleRebarH2Flag = useAppStore((s) => s.toggleRebarH2Flag);
  const injectRebarH2Fault = useAppStore((s) => s.injectRebarH2Fault);
  const clearRebarH2Fault = useAppStore((s) => s.clearRebarH2Fault);

  const safety = evaluateRebarH2SafetyLoop(r);
  const bom = getRebarH2BomSummary(r.powertrainMode);

  const npcGuidance = useMemo(
    () => getRebarH2ArmInstructorGuidance(r, auditLog),
    [r, auditLog]
  );

  const isFaultActive =
    r.h2LeakFaultInjected || r.stackOverTempFaultInjected || r.eStopFaultInjected;
  const statusText =
    safety.status === 'A615_BRITTLE_TRAP'
      ? 'TRAP: A615 REBAR!'
      : safety.status === 'ENCLOSED_H2_TRAP'
        ? 'TRAP: SOLID ROOF!'
        : safety.status === 'FAULT_CUTOFF_ACTIVE'
          ? 'STM32 CUTOFF ACTIVE!'
          : safety.status === 'CERTIFIED'
            ? 'BAY 8 CERTIFIED'
            : 'FABRICATING REBAR H2';

  const statusColor =
    safety.status === 'A615_BRITTLE_TRAP' ||
    safety.status === 'ENCLOSED_H2_TRAP' ||
    safety.status === 'FAULT_CUTOFF_ACTIVE'
      ? '#f87171'
      : safety.status === 'CERTIFIED'
        ? '#34d399'
        : '#fbbf24';

  return (
    <group>
      {/* Concrete Fabrication Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[16, 16]} />
        <meshStandardMaterial color="#0b1120" roughness={0.92} />
      </mesh>
      {/* Safety Perimeter Border */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <ringGeometry args={[2.55, 2.63, 4]} />
        <meshBasicMaterial
          color={safety.rebarWeldable && safety.bayVentilationSafe ? '#0ea5e9' : '#ef4444'}
          transparent
          opacity={0.45}
        />
      </mesh>

      {/* Central Steel Welding & Assembly Jig Pedestal */}
      <group position={[0, 0, 0]}>
        {[
          [-1.05, 0.36, -0.52],
          [1.05, 0.36, -0.52],
          [-1.05, 0.36, 0.52],
          [1.05, 0.36, 0.52],
        ].map((p, idx) => (
          <mesh key={`jig-leg-${idx}`} position={p as [number, number, number]} castShadow>
            <boxGeometry args={[0.09, 0.72, 0.09]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.35} />
          </mesh>
        ))}

        {/* Nitrided Steel Fixture Deck */}
        <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.35, 0.06, 1.28]} />
          <meshStandardMaterial color="#273449" metalness={0.65} roughness={0.38} />
        </mesh>

        {/* Ground-level Hazard Halo on Pedestal when Trap or Cutoff Active */}
        {(safety.status === 'A615_BRITTLE_TRAP' ||
          safety.status === 'ENCLOSED_H2_TRAP' ||
          isFaultActive) && (
          <mesh position={[0, 0.785, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.65, 0.74, 36]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.85} />
          </mesh>
        )}

        {/* Faithful 3D Welded Rebar Space-Frame Quadruped + 4-DOF Arm + Dorsal H2 Stack */}
        <ModularRobotMesh
          config={REBAR_H2_DISPLAY_CONFIG}
          position={[0, 0.78, 0]}
          scale={1.08}
          powertrainMode={r.powertrainMode}
          ventilationTrapActive={r.fuelCellBayVentilation === 'SOLID_ROOF_TRAP'}
          rebarTrapActive={r.rebarGradeSelected === 'ASTM_A615_TRAP'}
          estopActive={safety.safetyLoopLatched}
          assemblyMask={{
            frame: true,
            deck: true,
            hubs: true,
            laserPlate: true,
            payload: true,
            powerConnected: safety.contactor48V100AClosed,
          }}
          onPartClick={(part) => {
            if (part === 'FRAME') toggleRebarH2Flag('rebarTrussWelded');
            else if (part === 'DECK') toggleRebarH2Flag('ros2ComputeAndCanVerified');
            else if (part === 'HUBS' || part === 'LASER_PLATE') {
              toggleRebarH2Flag('iso9409PlateAndDriveVerified');
            } else if (part === 'PAYLOAD') {
              if (!r.slewingRingAnd4DofArmMounted) {
                toggleRebarH2Flag('slewingRingAnd4DofArmMounted');
              } else {
                toggleRebarH2Flag('h2LeakSensorHighestPointMounted');
              }
            } else if (part === 'BATTERY') {
              toggleRebarH2Flag('h2RegulatorAndNcSolenoidVerified');
            }
          }}
        />
      </group>

      {/* LEFT STATION: ASTM A615 (TRAP) vs ASTM A706 (WELDABLE) Rebar Stock Rack */}
      <group position={[-1.78, 0, -0.35]}>
        <mesh position={[0, 0.44, 0]} castShadow>
          <boxGeometry args={[0.56, 0.88, 1.35]} />
          <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.5} />
        </mesh>

        {/* Bundle 1: Standard ASTM A615 Trap */}
        <group
          position={[0, 0.94, -0.32]}
          onClick={(e) => {
            e.stopPropagation();
            selectRebarGrade('ASTM_A615_TRAP');
          }}
        >
          {[-0.04, 0, 0.04].map((rz, ri) => (
            <mesh key={`a615-${ri}`} position={[0, 0, rz]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.012, 0.012, 0.52, 10]} />
              <meshStandardMaterial
                color={r.rebarGradeSelected === 'ASTM_A615_TRAP' ? '#ef4444' : '#7f1d1d'}
                metalness={0.65}
                roughness={0.45}
              />
            </mesh>
          ))}
          <CanvasLabelSprite
            text={r.rebarGradeSelected === 'ASTM_A615_TRAP' ? 'A615 (BRITTLE!)' : 'ASTM A615'}
            position={[0, 0.2, 0]}
            scale={[0.85, 0.19, 1]}
            bg={r.rebarGradeSelected === 'ASTM_A615_TRAP' ? '#450a0a' : '#0f172a'}
            border={r.rebarGradeSelected === 'ASTM_A615_TRAP' ? '#ef4444' : '#475569'}
            color={r.rebarGradeSelected === 'ASTM_A615_TRAP' ? '#fecaca' : '#94a3b8'}
            onClick={() => selectRebarGrade('ASTM_A615_TRAP')}
          />
        </group>

        {/* Bundle 2: Weldable #4 ASTM A706 Rebar */}
        <group
          position={[0, 0.94, 0.32]}
          onClick={(e) => {
            e.stopPropagation();
            selectRebarGrade('ASTM_A706_WELDABLE');
          }}
        >
          {[-0.04, 0, 0.04].map((rz, ri) => (
            <mesh key={`a706-${ri}`} position={[0, 0, rz]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.012, 0.012, 0.52, 10]} />
              <meshStandardMaterial
                color={r.rebarGradeSelected === 'ASTM_A706_WELDABLE' ? '#10b981' : '#334155'}
                metalness={0.75}
                roughness={0.35}
              />
            </mesh>
          ))}
          <CanvasLabelSprite
            text={r.rebarGradeSelected === 'ASTM_A706_WELDABLE' ? '✓ #4 ASTM A706' : 'SELECT A706'}
            position={[0, 0.2, 0]}
            scale={[0.9, 0.19, 1]}
            bg={r.rebarGradeSelected === 'ASTM_A706_WELDABLE' ? '#022c22' : '#0f172a'}
            border={r.rebarGradeSelected === 'ASTM_A706_WELDABLE' ? '#10b981' : '#38bdf8'}
            color={r.rebarGradeSelected === 'ASTM_A706_WELDABLE' ? '#a7f3d0' : '#bae6fd'}
            onClick={() => selectRebarGrade('ASTM_A706_WELDABLE')}
          />
        </group>
      </group>

      {/* FRONT-LEFT STATION: STM32/ESP32 Independent Hardware Safety Loop Console */}
      <group position={[-1.52, 0, 0.92]} rotation={[0, 0.42, 0]}>
        <mesh position={[0, 0.48, 0]} castShadow>
          <boxGeometry args={[0.68, 0.96, 0.34]} />
          <meshStandardMaterial color="#0f172a" metalness={0.55} roughness={0.4} />
        </mesh>

        {/* Button 1: H2 Leak Fault Drill */}
        <mesh
          position={[-0.2, 1.0, 0.04]}
          onClick={(e) => {
            e.stopPropagation();
            if (r.h2LeakFaultInjected) clearRebarH2Fault('H2_LEAK');
            else injectRebarH2Fault('H2_LEAK');
          }}
        >
          <cylinderGeometry args={[0.045, 0.045, 0.05, 16]} />
          <meshStandardMaterial
            color={r.h2LeakFaultInjected ? '#ef4444' : r.h2LeakCutoffVerified ? '#10b981' : '#f59e0b'}
            emissive={r.h2LeakFaultInjected ? '#ef4444' : r.h2LeakCutoffVerified ? '#10b981' : '#f59e0b'}
            emissiveIntensity={0.65}
          />
        </mesh>
        <CanvasLabelSprite
          text={r.h2LeakFaultInjected ? 'CLEAR H2 LEAK' : r.h2LeakCutoffVerified ? 'H2 CUTOFF OK' : 'TEST H2 LEAK'}
          position={[-0.22, 1.24, 0.04]}
          scale={[0.72, 0.16, 1]}
          bg="#020617"
          border={r.h2LeakFaultInjected ? '#ef4444' : r.h2LeakCutoffVerified ? '#10b981' : '#f59e0b'}
          color="#f8fafc"
          onClick={() => {
            if (r.h2LeakFaultInjected) clearRebarH2Fault('H2_LEAK');
            else injectRebarH2Fault('H2_LEAK');
          }}
        />

        {/* Button 2: Stack Over-Temp Drill */}
        <mesh
          position={[0, 1.0, 0.04]}
          onClick={(e) => {
            e.stopPropagation();
            if (r.stackOverTempFaultInjected) clearRebarH2Fault('STACK_OVERTEMP');
            else injectRebarH2Fault('STACK_OVERTEMP');
          }}
        >
          <cylinderGeometry args={[0.045, 0.045, 0.05, 16]} />
          <meshStandardMaterial
            color={r.stackOverTempFaultInjected ? '#ef4444' : r.stackOverTempCutoffVerified ? '#10b981' : '#f97316'}
            emissive={r.stackOverTempFaultInjected ? '#ef4444' : r.stackOverTempCutoffVerified ? '#10b981' : '#f97316'}
            emissiveIntensity={0.65}
          />
        </mesh>
        <CanvasLabelSprite
          text={r.stackOverTempFaultInjected ? 'CLEAR OVERTEMP' : r.stackOverTempCutoffVerified ? 'TEMP CUTOFF OK' : 'TEST >72°C'}
          position={[0, 1.44, 0.04]}
          scale={[0.74, 0.16, 1]}
          bg="#020617"
          border={r.stackOverTempFaultInjected ? '#ef4444' : r.stackOverTempCutoffVerified ? '#10b981' : '#f97316'}
          color="#f8fafc"
          onClick={() => {
            if (r.stackOverTempFaultInjected) clearRebarH2Fault('STACK_OVERTEMP');
            else injectRebarH2Fault('STACK_OVERTEMP');
          }}
        />

        {/* Button 3: Dual-Channel Hardware E-Stop */}
        <mesh
          position={[0.2, r.eStopFaultInjected ? 0.985 : 1.0, 0.04]}
          onClick={(e) => {
            e.stopPropagation();
            if (r.eStopFaultInjected) clearRebarH2Fault('ESTOP');
            else injectRebarH2Fault('ESTOP');
          }}
        >
          <cylinderGeometry args={[0.048, 0.042, 0.055, 18]} />
          <meshStandardMaterial
            color={r.eStopFaultInjected ? '#ef4444' : r.dualChannelEStopTested ? '#10b981' : '#dc2626'}
            emissive={r.eStopFaultInjected ? '#ef4444' : r.dualChannelEStopTested ? '#10b981' : '#ef4444'}
            emissiveIntensity={r.eStopFaultInjected ? 1.1 : r.dualChannelEStopTested ? 0.45 : 0.75}
          />
        </mesh>
        <CanvasLabelSprite
          text={
            r.eStopFaultInjected
              ? 'RESET E-STOP'
              : r.dualChannelEStopTested
                ? 'E-STOP VERIFIED'
                : 'DUAL-CH E-STOP'
          }
          position={[0.22, 1.24, 0.04]}
          scale={[0.74, 0.16, 1]}
          bg={r.eStopFaultInjected ? '#450a0a' : '#020617'}
          border={
            r.eStopFaultInjected ? '#ef4444' : r.dualChannelEStopTested ? '#10b981' : '#ef4444'
          }
          color={r.eStopFaultInjected ? '#fecaca' : r.dualChannelEStopTested ? '#a7f3d0' : '#fecaca'}
          onClick={() => {
            if (r.eStopFaultInjected) clearRebarH2Fault('ESTOP');
            else injectRebarH2Fault('ESTOP');
          }}
        />
      </group>

      {/* RIGHT STATION: Open-Top PEM Ventilation & Powertrain Mode Bench */}
      <group position={[1.72, 0, 0.55]} rotation={[0, -0.35, 0]}>
        <mesh position={[0, 0.44, 0]} castShadow>
          <boxGeometry args={[0.62, 0.88, 0.72]} />
          <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.45} />
        </mesh>

        {/* Solid Roof Cover Mockup (Red Trap vs Open-Top Safe) */}
        <mesh
          position={[0, 0.94, -0.14]}
          onClick={(e) => {
            e.stopPropagation();
            selectFuelCellBayVentilation(
              r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED'
                ? 'SOLID_ROOF_TRAP'
                : 'OPEN_TOP_VENTILATED'
            );
          }}
        >
          <boxGeometry args={[0.42, 0.08, 0.28]} />
          <meshStandardMaterial
            color={r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED' ? '#10b981' : '#ef4444'}
            emissive={r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED' ? '#059669' : '#dc2626'}
            emissiveIntensity={0.45}
          />
        </mesh>
        <CanvasLabelSprite
          text={
            r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED'
              ? '✓ OPEN-TOP H2 VENT'
              : 'SOLID ROOF (TRAP!)'
          }
          position={[0, 1.18, -0.14]}
          scale={[0.98, 0.2, 1]}
          bg={r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED' ? '#022c22' : '#450a0a'}
          border={r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED' ? '#10b981' : '#ef4444'}
          color="#f8fafc"
          onClick={() =>
            selectFuelCellBayVentilation(
              r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED'
                ? 'SOLID_ROOF_TRAP'
                : 'OPEN_TOP_VENTILATED'
            )
          }
        />

        {/* Powertrain Mode Toggle Switch (Battery-Only ~$3,200 vs H2 Hybrid ~$8,780) */}
        <mesh
          position={[0, 0.94, 0.2]}
          onClick={(e) => {
            e.stopPropagation();
            setRebarH2PowertrainMode(
              r.powertrainMode === 'H2_HYBRID' ? 'BATTERY_ONLY' : 'H2_HYBRID'
            );
          }}
        >
          <boxGeometry args={[0.36, 0.08, 0.22]} />
          <meshStandardMaterial
            color={r.powertrainMode === 'H2_HYBRID' ? '#0ea5e9' : '#22c55e'}
            emissive={r.powertrainMode === 'H2_HYBRID' ? '#0284c7' : '#16a34a'}
            emissiveIntensity={0.4}
          />
        </mesh>
        <CanvasLabelSprite
          text={
            r.powertrainMode === 'H2_HYBRID'
              ? `H2 HYBRID ($${bom.h2HybridUsd.toLocaleString('en-US')})`
              : `BATTERY ONLY ($${bom.batteryOnlyUsd.toLocaleString('en-US')})`
          }
          position={[0, 1.18, 0.22]}
          scale={[1.02, 0.2, 1]}
          bg="#020617"
          border={r.powertrainMode === 'H2_HYBRID' ? '#38bdf8' : '#22c55e'}
          color="#e0f2fe"
          onClick={() =>
            setRebarH2PowertrainMode(
              r.powertrainMode === 'H2_HYBRID' ? 'BATTERY_ONLY' : 'H2_HYBRID'
            )
          }
        />
      </group>

      {/* Pure Three.js Overhead Telemetry Board (Zero <Html>) */}
      <group position={[0, 2.34, -1.32]}>
        <mesh>
          <boxGeometry args={[2.52, 0.78, 0.06]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <OverheadTelemetryBoard
          headerTitle="BAY 8 · REBAR A706 + 4-DOF ARM + H2 LOOP"
          sheetCode="RBT-05"
          tileLabels={['REBAR GRADE', 'H2 BAY VENT', 'NC SOLENOID', 'USD BOM']}
          statusText={statusText}
          statusColor={statusColor}
          vacuumBar={r.rebarGradeSelected === 'ASTM_A706_WELDABLE' ? 'ASTM A706' : 'A615 TRAP'}
          vacuumSafe={safety.rebarWeldable}
          feedMmMin={r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED' ? 'OPEN-TOP' : 'ENCLOSED!'}
          chipLoadMm={
            safety.ncSolenoidEnergized
              ? 'OPEN / FLOW'
              : isFaultActive
                ? 'CUTOFF OK'
                : 'CLOSED'
          }
          chipOptimal={safety.bayVentilationSafe && !isFaultActive}
          spindleRpmText={`$${bom.totalUsd.toLocaleString('en-US')}`}
        />
      </group>

      {/* FORGE-01 Procedural Instructor NPC */}
      <InstructorNpc
        guidance={npcGuidance}
        position={[2.25, 0, -0.78]}
        rotation={[0, -0.85, 0]}
        scale={1.06}
        boardOffset={[0, 2.28, 0]}
        visible={showInstructorNpc}
      />
    </group>
  );
}
