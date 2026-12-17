import { useMemo } from 'react';
import {
  countBayCriticalFaults,
  getRobotAssemblyInstructorGuidance,
} from '../../domain/instructor/npcGuide';
import { evaluateAssemblyElectricalSafety } from '../../domain/robotics/robotCertification';
import { useAppStore } from '../../state/useAppStore';
import { OverheadTelemetryBoard } from '../CanvasSign';
import { InstructorNpc } from '../InstructorNpc';
import { ModularRobotMesh } from '../robotics/ModularRobotMesh';
import { RecessedControlConsole } from './RecessedControlConsole';
import { StepHighlightHalo } from './StepHighlightHalo';
import { WorkshopEnvironment } from './WorkshopEnvironment';

export function RobotAssemblyBayRig() {
  const asm = useAppStore((s) => s.robotAssemblyCert);
  const robotFleet = useAppStore((s) => s.robotFleet);
  const robotBom = useAppStore((s) => s.robotBom);
  const auditLog = useAppStore((s) => s.auditLog);
  const showInstructorNpc = useAppStore((s) => s.showInstructorNpc);

  const toggleRobotAsmFlag = useAppStore((s) => s.toggleRobotAsmFlag);
  const runHubTorqueAudit = useAppStore((s) => s.runHubTorqueAudit);
  const installCanBusTerminator = useAppStore((s) => s.installCanBusTerminator);
  const runRobotSmokeTest = useAppStore((s) => s.runRobotSmokeTest);

  const elec = evaluateAssemblyElectricalSafety(asm);

  const npcGuidance = useMemo(
    () =>
      getRobotAssemblyInstructorGuidance({
        asm,
        robotLabel: robotBom.robotLabel,
        criticalFaults: countBayCriticalFaults(auditLog, 'ROBOT_ASSEMBLY'),
      }),
    [asm, robotBom.robotLabel, auditLog]
  );

  const esdReady = asm.ppeSafetyGlasses && asm.ppeEsdWristStrap && asm.esdMatGrounded && !asm.metalJewelryTrapActive;
  const statusText = asm.metalJewelryTrapActive
    ? 'ARC-FLASH TRAP: REMOVE WATCH!'
    : asm.smokeTestPassed
      ? asm.qaCorrect
        ? 'BAY 6 CERTIFIED'
        : 'INSULATION QA PENDING'
      : 'ASSEMBLING MODULAR ROBOT';
  const statusColor = asm.metalJewelryTrapActive
    ? '#f87171'
    : asm.smokeTestPassed
      ? '#34d399'
      : '#fbbf24';

  return (
    <group>
      {/* Upgraded Workshop Environment (Brushed Concrete + Hazard Tape + Overhead Lights) */}
      <WorkshopEnvironment floorSize={[14, 14]} zoneSize={[4.4, 3.4]} />

      {/* Current Linear Step Pulsing 3D Halo & Pointer */}
      <StepHighlightHalo bayId="ROBOT_ASSEMBLY" />

      {/* Heavy ESD Robot Assembly Workbench */}
      <group position={[0, 0, 0]}>
        {/* Steel Frame Legs */}
        {[
          [-1.15, 0.42, -0.58],
          [1.15, 0.42, -0.58],
          [-1.15, 0.42, 0.58],
          [1.15, 0.42, 0.58],
        ].map((p, idx) => (
          <mesh key={`leg-${idx}`} position={p as [number, number, number]} castShadow>
            <boxGeometry args={[0.08, 0.84, 0.08]} />
            <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.38} />
          </mesh>
        ))}

        {/* Butcher-Block Bench Top */}
        <mesh position={[0, 0.86, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.55, 0.06, 1.38]} />
          <meshStandardMaterial color="#1e293b" roughness={0.65} metalness={0.25} />
        </mesh>

        {/* ANSI/ESD S20.20 Grounded Mat (clickable) */}
        <mesh
          position={[0, 0.896, 0]}
          receiveShadow
          onClick={(e) => {
            e.stopPropagation();
            toggleRobotAsmFlag('esdMatGrounded');
          }}
        >
          <boxGeometry args={[2.25, 0.012, 1.15]} />
          <meshStandardMaterial
            color={asm.esdMatGrounded ? '#065f46' : '#475569'}
            emissive={asm.esdMatGrounded ? '#10b981' : '#000000'}
            emissiveIntensity={asm.esdMatGrounded ? 0.16 : 0}
            roughness={0.82}
          />
        </mesh>

        {/* WikiHouse CNC Wooden Alignment Jig Base on Mat */}
        <mesh
          position={[0, 0.915, 0]}
          receiveShadow
          onClick={(e) => {
            e.stopPropagation();
            if (!asm.frameSeatedOnJig) toggleRobotAsmFlag('frameSeatedOnJig');
          }}
        >
          <boxGeometry args={[1.18, 0.025, 0.78]} />
          <meshStandardMaterial color="#b48a5a" roughness={0.85} />
        </mesh>

        {/* Arc-Flash Hazard Ring when Metal Watch / Uninsulated Tool Trap is Active */}
        {asm.metalJewelryTrapActive && (
          <mesh position={[0, 0.93, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.68, 0.76, 36]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.85} />
          </mesh>
        )}

        {/* Progressive Live 3D Modular Robot Assembly on the Workbench! */}
        <ModularRobotMesh
          config={robotFleet.activeUnit}
          position={[0, 0.93, 0]}
          scale={0.95}
          assemblyMask={{
            frame: asm.frameSeatedOnJig,
            deck: asm.cncDeckMounted,
            hubs: asm.machinedHubsInstalled,
            laserPlate: asm.laserBracketsAndPlateMounted,
            payload: asm.payloadModuleLocked,
            powerConnected: asm.smokeTestPassed,
          }}
          estopActive={!asm.hardwiredEStopContinuityVerified}
          onPartClick={(part) => {
            if (part === 'FRAME' && !asm.cncDeckMounted) toggleRobotAsmFlag('cncDeckMounted');
            else if (part === 'DECK' && !asm.machinedHubsInstalled) toggleRobotAsmFlag('machinedHubsInstalled');
            else if (part === 'HUBS' && !asm.torqueAuditPassed) runHubTorqueAudit();
            else if (part === 'LASER_PLATE' && !asm.payloadModuleLocked) toggleRobotAsmFlag('payloadModuleLocked');
            else if (part === 'BATTERY' && !asm.smokeTestPassed) runRobotSmokeTest();
          }}
        />
      </group>

      {/* Left Station: 48V Current-Limited Bench Power Supply & Recessed Console */}
      <group position={[-0.95, 0.9, -0.35]} rotation={[0, 0.25, 0]}>
        <RecessedControlConsole
          title="48V BUS & SMOKE PSU"
          position={[0, 0, 0]}
          pedestalHeight={0}
          width={0.62}
          height={0.32}
          columns={2}
          buttons={[
            {
              id: 'precharge-polarity',
              label: '48V PRECHARGE',
              shortLabel: asm.preChargeResistorVerified && asm.polarityVerified ? '48V OK' : 'PRE-CHG',
              statusColor:
                asm.preChargeResistorVerified && asm.polarityVerified ? '#10b981' : '#f59e0b',
              active: asm.preChargeResistorVerified && asm.polarityVerified,
              secondaryDetail: '+48.6V polarity & 50 Ohm pre-charge check',
              onPress: () => {
                if (!asm.polarityVerified) toggleRobotAsmFlag('polarityVerified');
                else toggleRobotAsmFlag('preChargeResistorVerified');
              },
            },
            {
              id: 'smoke-test-psu',
              label: '5A SMOKE PSU',
              shortLabel: asm.smokeTestPassed ? '48.6V OK' : '5A TEST',
              statusColor: asm.smokeTestPassed ? '#10b981' : '#38bdf8',
              active: asm.smokeTestPassed,
              secondaryDetail: asm.smokeTestPassed
                ? '48.6V / 0.85A bench smoke test passed'
                : 'Run 5A current-limited bench smoke test',
              onPress: runRobotSmokeTest,
            },
          ]}
        />
      </group>

      {/* Right Station: Digital Torque Wrench & CAN-FD 60 Ohm Terminator Console */}
      <group position={[0.96, 0.9, 0.25]} rotation={[0, -0.25, 0]}>
        <RecessedControlConsole
          title="TORQUE & CAN-FD DOCK"
          position={[0, 0, 0]}
          pedestalHeight={0}
          width={0.64}
          height={0.32}
          columns={2}
          buttons={[
            {
              id: 'hub-torque-audit',
              label: 'HUB TORQUE',
              shortLabel: asm.torqueAuditPassed ? '28 Nm OK' : `${asm.hubTorqueNm} Nm!`,
              statusColor: asm.torqueAuditPassed ? '#10b981' : '#f97316',
              active: asm.torqueAuditPassed,
              fault: !asm.torqueAuditPassed,
              secondaryDetail: asm.torqueAuditPassed
                ? '4140 wheel hubs torqued to 28 +/-2 N*m'
                : `Under-torqued (${asm.hubTorqueNm} N*m vs 28 N*m)`,
              onPress: runHubTorqueAudit,
            },
            {
              id: 'can-fd-term',
              label: 'CAN-FD BUS',
              shortLabel: asm.canBusVerified ? '60 OHM OK' : `${asm.canTerminationOhms} OHM!`,
              statusColor: asm.canBusVerified ? '#10b981' : '#f59e0b',
              active: asm.canBusVerified,
              fault: !asm.canBusVerified,
              secondaryDetail: asm.canBusVerified
                ? 'Dual 120 Ohm terminators = 60.0 Ohm'
                : 'Install 2nd 120 Ohm CAN-FD terminator',
              onPress: installCanBusTerminator,
            },
          ]}
        />
      </group>

      {/* Pure Three.js CanvasTexture Overhead Telemetry Board (Zero <Html>) */}
      <group position={[0, 2.28, -1.05]}>
        <OverheadTelemetryBoard
          headerTitle={`BAY 6 · ESD ROBOT ASSEMBLY (${robotFleet.activeUnit.unitCode})`}
          sheetCode={robotFleet.activeUnit.unitCode}
          tileLabels={['48V BUS / ESD', 'HUB TORQUE', 'CAN-FD BUS', 'INSULATION QA']}
          statusText={statusText}
          statusColor={statusColor}
          vacuumBar={esdReady ? `${elec.busVoltageV.toFixed(1)} V` : 'ESD/ARC!'}
          vacuumSafe={esdReady && !asm.metalJewelryTrapActive}
          feedMmMin={`${asm.hubTorqueNm} N·m`}
          chipLoadMm={`${elec.canResistanceOhms.toFixed(0)} Ω`}
          chipOptimal={asm.canBusVerified && asm.torqueAuditPassed}
          spindleRpmText={`${asm.insulationResistanceMOhm.toFixed(1)} MΩ`}
        />
      </group>

      {/* FORGE-01 Procedural Instructor NPC */}
      <InstructorNpc
        guidance={npcGuidance}
        position={[1.88, 0, -0.45]}
        rotation={[0, -0.78, 0]}
        scale={1.04}
        boardOffset={[0, 2.25, 0]}
        visible={showInstructorNpc}
      />
    </group>
  );
}
