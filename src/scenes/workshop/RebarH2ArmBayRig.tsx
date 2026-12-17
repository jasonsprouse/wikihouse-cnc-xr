import { useMemo } from 'react';
import { formatFromUsd } from '../../domain/bom/masterBom';
import {
  getRebarH2ArmInstructorGuidance,
} from '../../domain/instructor/npcGuide';
import {
  evaluateRebarH2SafetyLoop,
  getRebarH2BomSummary,
} from '../../domain/robotics/rebarH2Engine';
import type { ModularRobotConfig } from '../../domain/robotics/types';
import { useAppStore } from '../../state/useAppStore';
import { OverheadTelemetryBoard } from '../CanvasSign';
import { InstructorNpc } from '../InstructorNpc';
import { ModularRobotMesh } from '../robotics/ModularRobotMesh';
import { RecessedControlConsole } from './RecessedControlConsole';
import { StepHighlightHalo } from './StepHighlightHalo';
import { WorkshopEnvironment } from './WorkshopEnvironment';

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
  const bomCurrency = useAppStore((s) => s.bomCurrency);

  const setRebarH2PowertrainMode = useAppStore((s) => s.setRebarH2PowertrainMode);
  const selectRebarGrade = useAppStore((s) => s.selectRebarGrade);
  const selectFuelCellBayVentilation = useAppStore((s) => s.selectFuelCellBayVentilation);
  const toggleRebarH2Flag = useAppStore((s) => s.toggleRebarH2Flag);
  const injectRebarH2Fault = useAppStore((s) => s.injectRebarH2Fault);
  const clearRebarH2Fault = useAppStore((s) => s.clearRebarH2Fault);
  const resolveTimedDrillByEStop = useAppStore((s) => s.resolveTimedDrillByEStop);

  const handlePhysicalEStopClick = () => {
    resolveTimedDrillByEStop();
    if (r.eStopFaultInjected) clearRebarH2Fault('ESTOP');
    else injectRebarH2Fault('ESTOP');
  };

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
      {/* Upgraded Workshop Environment (Brushed Concrete + Hazard Tape + Overhead Lights) */}
      <WorkshopEnvironment floorSize={[16, 16]} zoneSize={[5.2, 4.0]} />

      {/* Current Linear Step Pulsing 3D Halo & Pointer */}
      <StepHighlightHalo bayId="REBAR_H2_ARM" />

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

      {/* LEFT STATION: ASTM A615 (TRAP) vs ASTM A706 (WELDABLE) Rebar Stock Rack + Recessed Selector Console */}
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
        </group>

        <RecessedControlConsole
          title="REBAR METALLURGY"
          position={[0.28, 0.9, 0]}
          rotation={[0, Math.PI / 2, 0]}
          pedestalHeight={0}
          width={0.74}
          height={0.34}
          columns={2}
          buttons={[
            {
              id: 'rebar-a615',
              label: 'ASTM A615',
              shortLabel: 'A615 TRAP',
              statusColor: r.rebarGradeSelected === 'ASTM_A615_TRAP' ? '#ef4444' : '#64748b',
              active: r.rebarGradeSelected === 'ASTM_A615_TRAP',
              fault: r.rebarGradeSelected === 'ASTM_A615_TRAP',
              secondaryDetail: 'Brittle HAZ weld cracking risk',
              onPress: () => selectRebarGrade('ASTM_A615_TRAP'),
            },
            {
              id: 'rebar-a706',
              label: 'ASTM A706',
              shortLabel: '#4 A706 OK',
              statusColor: r.rebarGradeSelected === 'ASTM_A706_WELDABLE' ? '#10b981' : '#38bdf8',
              active: r.rebarGradeSelected === 'ASTM_A706_WELDABLE',
              secondaryDetail: 'AWS D1.4 weldable low-alloy rebar',
              onPress: () => selectRebarGrade('ASTM_A706_WELDABLE'),
            },
          ]}
        />
      </group>

      {/* FRONT-LEFT STATION: Recessed STM32/ESP32 Hardware Safety Loop Console + Physical E-Stop Mushroom */}
      <group position={[-1.52, 0, 0.92]} rotation={[0, 0.42, 0]}>
        <RecessedControlConsole
          title="STM32/ESP32 SAFETY LOOP"
          position={[0, 0, 0]}
          pedestalHeight={0.92}
          width={0.82}
          height={0.38}
          columns={3}
          buttons={[
            {
              id: 'h2-leak-drill',
              label: 'H2 LEAK',
              shortLabel: r.h2LeakFaultInjected ? 'CLR H2' : r.h2LeakCutoffVerified ? 'H2 OK' : 'H2 LEAK',
              statusColor: r.h2LeakFaultInjected
                ? '#ef4444'
                : r.h2LeakCutoffVerified
                  ? '#10b981'
                  : '#f59e0b',
              active: r.h2LeakCutoffVerified,
              fault: r.h2LeakFaultInjected,
              secondaryDetail: r.h2LeakFaultInjected
                ? 'NC solenoid closed — press to clear'
                : 'Inject >1.0% LEL dorsal H2 leak',
              onPress: () => {
                if (r.h2LeakFaultInjected) clearRebarH2Fault('H2_LEAK');
                else injectRebarH2Fault('H2_LEAK');
              },
            },
            {
              id: 'overtemp-drill',
              label: 'PEM TEMP',
              shortLabel: r.stackOverTempFaultInjected
                ? 'CLR >72C'
                : r.stackOverTempCutoffVerified
                  ? 'TEMP OK'
                  : 'TEMP >72C',
              statusColor: r.stackOverTempFaultInjected
                ? '#ef4444'
                : r.stackOverTempCutoffVerified
                  ? '#10b981'
                  : '#f97316',
              active: r.stackOverTempCutoffVerified,
              fault: r.stackOverTempFaultInjected,
              secondaryDetail: r.stackOverTempFaultInjected
                ? 'Stack >72C cutoff active — press to clear'
                : 'Inject >72C PEM stack thermal cutoff',
              onPress: () => {
                if (r.stackOverTempFaultInjected) clearRebarH2Fault('STACK_OVERTEMP');
                else injectRebarH2Fault('STACK_OVERTEMP');
              },
            },
            {
              id: 'dual-ch-estop',
              label: 'E-STOP',
              shortLabel: r.eStopFaultInjected
                ? 'RST ESTOP'
                : r.dualChannelEStopTested
                  ? 'ESTOP OK'
                  : 'E-STOP',
              statusColor: r.eStopFaultInjected
                ? '#ef4444'
                : r.dualChannelEStopTested
                  ? '#10b981'
                  : '#dc2626',
              active: r.dualChannelEStopTested,
              fault: r.eStopFaultInjected,
              secondaryDetail: r.eStopFaultInjected
                ? '48V 100A contactor OPEN — reset E-Stop'
                : 'Dual-channel hardware E-Stop & timed drill',
              onPress: handlePhysicalEStopClick,
            },
          ]}
        />

        {/* Physical Red Mushroom E-Stop Collar & Button on Right Edge of Console Pedestal */}
        <group position={[0.48, 0.94, 0.04]}>
          <mesh position={[0, -0.02, 0]} castShadow>
            <boxGeometry args={[0.14, 0.04, 0.14]} />
            <meshStandardMaterial color="#eab308" roughness={0.4} />
          </mesh>
          <mesh
            position={[0, r.eStopFaultInjected ? 0.01 : 0.03, 0]}
            onClick={(e) => {
              e.stopPropagation();
              handlePhysicalEStopClick();
            }}
          >
            <cylinderGeometry args={[0.048, 0.042, 0.055, 18]} />
            <meshStandardMaterial
              color={r.eStopFaultInjected ? '#ef4444' : r.dualChannelEStopTested ? '#10b981' : '#dc2626'}
              emissive={r.eStopFaultInjected ? '#ef4444' : r.dualChannelEStopTested ? '#10b981' : '#ef4444'}
              emissiveIntensity={r.eStopFaultInjected ? 1.1 : r.dualChannelEStopTested ? 0.45 : 0.75}
            />
          </mesh>
        </group>
      </group>

      {/* RIGHT STATION: Open-Top PEM Ventilation & Powertrain Mode Bench + Recessed Console */}
      <group position={[1.72, 0, 0.55]} rotation={[0, -0.35, 0]}>
        <mesh position={[0, 0.44, 0]} castShadow>
          <boxGeometry args={[0.62, 0.88, 0.72]} />
          <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.45} />
        </mesh>

        {/* Solid Roof Cover Mockup (Red Trap vs Open-Top Safe) */}
        <mesh
          position={[0, 0.92, -0.18]}
          onClick={(e) => {
            e.stopPropagation();
            selectFuelCellBayVentilation(
              r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED'
                ? 'SOLID_ROOF_TRAP'
                : 'OPEN_TOP_VENTILATED'
            );
          }}
        >
          <boxGeometry args={[0.42, 0.06, 0.24]} />
          <meshStandardMaterial
            color={r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED' ? '#10b981' : '#ef4444'}
            emissive={r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED' ? '#059669' : '#dc2626'}
            emissiveIntensity={0.45}
          />
        </mesh>

        <RecessedControlConsole
          title="H2 VENT & POWERTRAIN"
          position={[0, 0.9, 0.18]}
          pedestalHeight={0}
          width={0.68}
          height={0.34}
          columns={2}
          buttons={[
            {
              id: 'h2-vent-mode',
              label: 'BAY VENT',
              shortLabel:
                r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED'
                  ? 'OPEN VENT'
                  : 'SOLID ROOF',
              statusColor:
                r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED' ? '#10b981' : '#ef4444',
              active: r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED',
              fault: r.fuelCellBayVentilation === 'SOLID_ROOF_TRAP',
              secondaryDetail:
                r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED'
                  ? 'Open-top dorsal H2 venting safe'
                  : 'TRAP: Solid canopy pockets H2 gas!',
              onPress: () =>
                selectFuelCellBayVentilation(
                  r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED'
                    ? 'SOLID_ROOF_TRAP'
                    : 'OPEN_TOP_VENTILATED'
                ),
            },
            {
              id: 'powertrain-mode',
              label: 'POWERTRAIN',
              shortLabel: r.powertrainMode === 'H2_HYBRID' ? 'H2 HYBRID' : 'BATT ONLY',
              statusColor: r.powertrainMode === 'H2_HYBRID' ? '#38bdf8' : '#22c55e',
              active: true,
              secondaryDetail:
                r.powertrainMode === 'H2_HYBRID'
                  ? `1.5kW PEM (${formatFromUsd(bom.h2HybridUsd, bomCurrency)})`
                  : `48V 25Ah (${formatFromUsd(bom.batteryOnlyUsd, bomCurrency)})`,
              onPress: () =>
                setRebarH2PowertrainMode(
                  r.powertrainMode === 'H2_HYBRID' ? 'BATTERY_ONLY' : 'H2_HYBRID'
                ),
            },
          ]}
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
          tileLabels={['REBAR GRADE', 'H2 BAY VENT', 'NC SOLENOID', `${bomCurrency} BOM`]}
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
          spindleRpmText={formatFromUsd(bom.totalUsd, bomCurrency)}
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
