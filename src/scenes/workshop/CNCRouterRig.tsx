import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CanvasLabelSprite, OverheadTelemetryBoard } from '../CanvasSign';
import { InstructorNpc } from '../InstructorNpc';
import {
  computeChipLoadTelemetry,
  computeVacuumTelemetry,
  evaluateCertificationScore,
} from '../../domain/certification/cncPhysics';
import { ROUTER_BITS } from '../../domain/certification/certificationSchema';
import {
  countBayCriticalFaults,
  getWoodCncInstructorGuidance,
} from '../../domain/instructor/npcGuide';
import { useAppStore } from '../../state/useAppStore';
import { NestedSheetMesh } from './NestedSheetMesh';
import { StepHighlightHalo } from './StepHighlightHalo';
import { WorkshopEnvironment } from './WorkshopEnvironment';

/**
 * Full-scale (1 unit = 1 meter) procedural 3-axis 2440x1220 mm WikiHouse CNC router bay.
 * Every safety & tooling control (E-STOP, vacuum valves, PPE rack, tool crib, spoilboard,
 * Z-probe, digital caliper) is directly interactive in both Desktop 3D and WebXR headsets.
 */
export function CNCRouterRig() {
  const cutList = useAppStore((s) => s.cutList);
  const activeSheetIndex = useAppStore((s) => s.activeSheetIndex);
  const visibleDxfLayers = useAppStore((s) => s.visibleDxfLayers);
  const showSheetDxfOverlayIn3d = useAppStore((s) => s.showSheetDxfOverlayIn3d);
  const nestingOptions = useAppStore((s) => s.nestingOptions);

  const ppeGlasses = useAppStore((s) => s.ppeGlasses);
  const ppeEarmuffs = useAppStore((s) => s.ppeEarmuffs);
  const ppeDustMask = useAppStore((s) => s.ppeDustMask);
  const ppeLooseGlovesTrap = useAppStore((s) => s.ppeLooseGlovesTrap);
  const spoilboardFlycutVerified = useAppStore((s) => s.spoilboardFlycutVerified);
  const vacuumPumpOn = useAppStore((s) => s.vacuumPumpOn);
  const vacuumZones = useAppStore((s) => s.vacuumZones);
  const installedBit = useAppStore((s) => s.installedBit);
  const colletTorqued = useAppStore((s) => s.colletTorqued);
  const xyzZeroed = useAppStore((s) => s.xyzZeroed);
  const eStopLatched = useAppStore((s) => s.eStopLatched);

  const spindleRunning = useAppStore((s) => s.spindleRunning);
  const cutProgress = useAppStore((s) => s.cutProgress);
  const feedOverridePct = useAppStore((s) => s.feedOverridePct);
  const gantryPosMm = useAppStore((s) => s.gantryPosMm);
  const vacuumLeakFaultActive = useAppStore((s) => s.vacuumLeakFaultActive);
  const chatterFaultActive = useAppStore((s) => s.chatterFaultActive);
  const cutCompleted = useAppStore((s) => s.cutCompleted);
  const caliperSampleMm = useAppStore((s) => s.caliperSampleMm);
  const showInstructorNpc = useAppStore((s) => s.showInstructorNpc);
  const certMode = useAppStore((s) => s.certMode);
  const activeModule = useAppStore((s) => s.activeModule);
  const machineHomed = useAppStore((s) => s.machineHomed);
  const eStopTested = useAppStore((s) => s.eStopTested);
  const auditedLayers = useAppStore((s) => s.auditedLayers);
  const fixedCamDefects = useAppStore((s) => s.fixedCamDefects);
  const cutPaused = useAppStore((s) => s.cutPaused);
  const vacuumFaultHandledSafely = useAppStore((s) => s.vacuumFaultHandledSafely);
  const chatterFaultHandledSafely = useAppStore((s) => s.chatterFaultHandledSafely);
  const caliperSubmittedVerdict = useAppStore((s) => s.caliperSubmittedVerdict);
  const caliperQaSubmittedCorrectly = useAppStore((s) => s.caliperQaSubmittedCorrectly);
  const examModeCompleted = useAppStore((s) => s.examModeCompleted);
  const auditLog = useAppStore((s) => s.auditLog);

  const togglePpe = useAppStore((s) => s.togglePpe);
  const verifySpoilboard = useAppStore((s) => s.verifySpoilboard);
  const toggleVacuumZone = useAppStore((s) => s.toggleVacuumZone);
  const installRouterBit = useAppStore((s) => s.installRouterBit);
  const torqueCollet = useAppStore((s) => s.torqueCollet);
  const probeXyzZero = useAppStore((s) => s.probeXyzZero);
  const toggleEStop = useAppStore((s) => s.toggleEStop);
  const resolveTimedDrillByEStop = useAppStore((s) => s.resolveTimedDrillByEStop);
  const tickCutSimulation = useAppStore((s) => s.tickCutSimulation);

  const handlePhysicalEStopClick = () => {
    resolveTimedDrillByEStop();
    toggleEStop();
  };

  const spindleShaftRef = useRef<THREE.Mesh>(null);
  const gantryGroupRef = useRef<THREE.Group>(null);
  const carriageGroupRef = useRef<THREE.Group>(null);
  const zHeadRef = useRef<THREE.Group>(null);
  const dustChipsRef = useRef<THREE.Points>(null);

  const activeSheet = cutList.sheets[activeSheetIndex];
  const bitSpec = ROUTER_BITS.find((b) => b.id === installedBit);

  const vac = computeVacuumTelemetry({
    pumpOn: vacuumPumpOn,
    zonesEnabled: vacuumZones,
    spoilboardFlycutVerified,
    leakFaultActive: vacuumLeakFaultActive,
  });

  const effectiveFeed = Math.round((nestingOptions.feedRateMmMin * feedOverridePct) / 100);
  const chip = computeChipLoadTelemetry(
    effectiveFeed,
    nestingOptions.spindleRpm,
    bitSpec?.flutes ?? 2,
    chatterFaultActive ? 0.22 : 0
  );

  const criticalSafetyCount = useMemo(
    () => countBayCriticalFaults(auditLog, 'WOOD_CNC'),
    [auditLog]
  );

  const scoreTotal = useMemo(() => {
    const woodAuditLog = auditLog.filter(
      (e) =>
        !e.message.includes('[ZONING]') &&
        !e.message.includes('[WELD]') &&
        !e.message.includes('[LASER]') &&
        !e.message.includes('[MACH]') &&
        !e.message.includes('[ROBOT_ASM]') &&
        !e.message.includes('[ROBOT_TEST]') &&
        !e.message.includes('[REBAR_H2]')
    );
    return evaluateCertificationScore({
      ppeGlasses,
      ppeEarmuffs,
      ppeDustMask,
      ppeLooseGlovesTrap,
      spoilboardVerified: spoilboardFlycutVerified,
      vacuumSafe: vac.safeHoldDown,
      installedBit,
      colletTorqued,
      machineHomed,
      xyzZeroed,
      eStopTested,
      layersAuditedCount: auditedLayers.length,
      camDefectsFixedCount: fixedCamDefects.length,
      cutCompleted,
      vacuumFaultHandledSafely,
      chatterFaultHandledSafely,
      caliperQaSubmittedCorrectly,
      examModeCompleted,
      auditLog: woodAuditLog,
    }).total;
  }, [
    auditLog,
    ppeGlasses,
    ppeEarmuffs,
    ppeDustMask,
    ppeLooseGlovesTrap,
    spoilboardFlycutVerified,
    vac.safeHoldDown,
    installedBit,
    colletTorqued,
    machineHomed,
    xyzZeroed,
    eStopTested,
    auditedLayers.length,
    fixedCamDefects.length,
    cutCompleted,
    vacuumFaultHandledSafely,
    chatterFaultHandledSafely,
    caliperQaSubmittedCorrectly,
    examModeCompleted,
  ]);

  const activeSheetCode = activeSheet?.sheetCode ?? 'SH-001';
  const npcGuidance = useMemo(
    () =>
      getWoodCncInstructorGuidance({
        certMode,
        activeModule,
        activeSheetCode,
        ppeGlasses,
        ppeEarmuffs,
        ppeDustMask,
        ppeLooseGlovesTrap,
        spoilboardFlycutVerified,
        vacuumPumpOn,
        vacuumZones,
        installedBit,
        colletTorqued,
        machineHomed,
        xyzZeroed,
        eStopLatched,
        eStopTested,
        auditedLayersCount: auditedLayers.length,
        fixedCamDefectsCount: fixedCamDefects.length,
        spindleRunning,
        cutPaused,
        cutProgress,
        vacuumLeakFaultActive,
        vacuumFaultHandledSafely,
        chatterFaultActive,
        chatterFaultHandledSafely,
        cutCompleted,
        caliperSampleMm,
        caliperSubmittedVerdict,
        caliperQaSubmittedCorrectly,
        examModeCompleted,
        scoreTotal,
        criticalSafetyCount,
      }),
    [
      certMode,
      activeModule,
      activeSheetCode,
      ppeGlasses,
      ppeEarmuffs,
      ppeDustMask,
      ppeLooseGlovesTrap,
      spoilboardFlycutVerified,
      vacuumPumpOn,
      vacuumZones,
      installedBit,
      colletTorqued,
      machineHomed,
      xyzZeroed,
      eStopLatched,
      eStopTested,
      auditedLayers.length,
      fixedCamDefects.length,
      spindleRunning,
      cutPaused,
      cutProgress,
      vacuumLeakFaultActive,
      vacuumFaultHandledSafely,
      chatterFaultActive,
      chatterFaultHandledSafely,
      cutCompleted,
      caliperSampleMm,
      caliperSubmittedVerdict,
      caliperQaSubmittedCorrectly,
      examModeCompleted,
      scoreTotal,
      criticalSafetyCount,
    ]
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    tickCutSimulation(dt);

    // Map sheet millimeter coords [0..2440, 0..1220, 0..120] to 3D bed local meters
    const targetX = -1.22 + gantryPosMm[0] / 1000;
    const targetZ = 0.61 - gantryPosMm[1] / 1000;
    const targetY = 0.96 + gantryPosMm[2] / 1000;

    const jitter = chatterFaultActive && spindleRunning ? Math.sin(state.clock.elapsedTime * 75) * 0.008 : 0;

    if (gantryGroupRef.current) {
      gantryGroupRef.current.position.x = THREE.MathUtils.lerp(
        gantryGroupRef.current.position.x,
        targetX + jitter,
        0.25
      );
    }
    if (carriageGroupRef.current) {
      carriageGroupRef.current.position.z = THREE.MathUtils.lerp(
        carriageGroupRef.current.position.z,
        targetZ + jitter,
        0.25
      );
    }
    if (zHeadRef.current) {
      zHeadRef.current.position.y = THREE.MathUtils.lerp(
        zHeadRef.current.position.y,
        targetY,
        0.25
      );
    }
    if (spindleShaftRef.current && spindleRunning) {
      spindleShaftRef.current.rotation.y += dt * 45;
    }
    if (dustChipsRef.current) {
      dustChipsRef.current.visible = spindleRunning;
      if (spindleRunning) {
        dustChipsRef.current.rotation.y += dt * 12;
      }
    }
  });

  // Procedural sawdust particle halo around router bit while cutting
  const chipPositions = useMemo(() => {
    const arr = new Float32Array(90);
    for (let i = 0; i < 30; i++) {
      const angle = (i / 30) * Math.PI * 2;
      const rad = 0.03 + (i % 5) * 0.015;
      arr[i * 3] = Math.cos(angle) * rad;
      arr[i * 3 + 1] = (i % 4) * 0.012;
      arr[i * 3 + 2] = Math.sin(angle) * rad;
    }
    return arr;
  }, []);

  return (
    <group>
      {/* Upgraded Workshop Environment (Brushed Concrete + Hazard Tape + Overhead Lights) */}
      <WorkshopEnvironment floorSize={[18, 16]} zoneSize={[5.2, 3.8]} />

      {/* Current Linear Step Pulsing 3D Halo & Pointer */}
      <StepHighlightHalo bayId="WOOD_CNC" />

      {/* Industrial Welded Steel CNC Bed Frame (2.7 m x 1.48 m x 0.80 m) */}
      <group position={[0, 0, 0]}>
        {/* Main steel table chassis */}
        <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.72, 0.14, 1.48]} />
          <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.45} />
        </mesh>
        {/* 6 heavy steel support legs */}
        {[
          [-1.24, -0.64],
          [0, -0.64],
          [1.24, -0.64],
          [-1.24, 0.64],
          [0, 0.64],
          [1.24, 0.64],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.34, lz]} castShadow>
            <boxGeometry args={[0.1, 0.68, 0.1]} />
            <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.5} />
          </mesh>
        ))}

        {/* Linear Hiwin Steel Guide Rails along X */}
        <mesh position={[0, 0.805, 0.71]}>
          <boxGeometry args={[2.7, 0.03, 0.035]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.805, -0.71]}>
          <boxGeometry args={[2.7, 0.03, 0.035]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} />
        </mesh>

        {/* Flycut 18 mm MDF Spoilboard (Clickable for Module 1 Inspection) */}
        <mesh
          position={[0, 0.802, 0]}
          receiveShadow
          onClick={(e) => {
            e.stopPropagation();
            verifySpoilboard();
          }}
        >
          <boxGeometry args={[2.48, 0.024, 1.26]} />
          <meshStandardMaterial
            color={spoilboardFlycutVerified ? '#8d6e4c' : '#6b533b'}
            roughness={0.92}
          />
        </mesh>

        {/* 4 Vacuum Zone Glow Strips under Spoilboard Edges */}
        {vacuumZones.map((isOpen, idx) => {
          const zx = -0.9 + idx * 0.6;
          const zoneColor = vacuumLeakFaultActive
            ? '#ef4444'
            : isOpen && vacuumPumpOn
              ? '#10b981'
              : '#334155';
          return (
            <group key={idx}>
              <mesh position={[zx, 0.795, 0.64]}>
                <boxGeometry args={[0.52, 0.015, 0.018]} />
                <meshStandardMaterial
                  color={zoneColor}
                  emissive={zoneColor}
                  emissiveIntensity={isOpen && vacuumPumpOn ? 0.6 : 0.1}
                />
              </mesh>
              {/* Interactive Front Vacuum Ball-Valve Handle */}
              <mesh
                position={[zx, 0.56, 0.76]}
                rotation={[0, 0, isOpen ? 0 : Math.PI / 2]}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleVacuumZone(idx as 0 | 1 | 2 | 3);
                }}
                castShadow
              >
                <boxGeometry args={[0.12, 0.028, 0.04]} />
                <meshStandardMaterial color={isOpen ? '#22c55e' : '#ef4444'} />
              </mesh>
            </group>
          );
        })}

        {/* Active 2440 x 1220 x 18 mm WikiHouse Nested Sheet */}
        <NestedSheetMesh
          sheet={activeSheet}
          showDxfOverlay={showSheetDxfOverlayIn3d}
          visibleLayers={visibleDxfLayers}
          cutProgress={cutProgress}
          vacuumLeakFaultActive={vacuumLeakFaultActive}
          position={[0, 0.824, 0]}
        />

        {/* Z-Touch Probe Puck at Workpiece Origin Corner (-1.22, +0.61) */}
        <mesh
          position={[-1.18, 0.842, 0.57]}
          onClick={(e) => {
            e.stopPropagation();
            probeXyzZero();
          }}
        >
          <cylinderGeometry args={[0.032, 0.035, 0.018, 24]} />
          <meshStandardMaterial
            color={xyzZeroed ? '#22c55e' : '#f59e0b'}
            metalness={0.7}
            roughness={0.25}
            emissive={xyzZeroed ? '#10b981' : '#b45309'}
            emissiveIntensity={0.35}
          />
        </mesh>

        {/* Virtual Digital Caliper Prop hovering on sheet once cut completes */}
        {cutCompleted && (
          <group position={[0.25, 0.89, 0.15]} rotation={[0, 0.35, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.26, 0.012, 0.04]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
            </mesh>
            <mesh position={[-0.08, 0.014, 0]}>
              <boxGeometry args={[0.09, 0.018, 0.055]} />
              <meshStandardMaterial color="#0f172a" roughness={0.4} />
            </mesh>
            <CanvasLabelSprite
              text={`CALIPER: ${caliperSampleMm.toFixed(2)} mm`}
              position={[0, 0.16, 0]}
              scale={[0.85, 0.19, 1]}
              bg="#020617"
              border="#22d3ee"
              color="#67e8f9"
            />
          </group>
        )}
      </group>

      {/* Moving X-Axis Gantry Bridge */}
      <group ref={gantryGroupRef} position={[-1.22, 0, 0]}>
        {/* Left & Right Gantry Uprights */}
        <mesh position={[0, 1.08, 0.71]} castShadow>
          <boxGeometry args={[0.16, 0.56, 0.08]} />
          <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0, 1.08, -0.71]} castShadow>
          <boxGeometry args={[0.16, 0.56, 0.08]} />
          <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} />
        </mesh>
        {/* Cross Bridge Beam with WikiHouse Amber Stripe */}
        <mesh position={[0, 1.32, 0]} castShadow>
          <boxGeometry args={[0.15, 0.16, 1.54]} />
          <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.35} />
        </mesh>
        <mesh position={[0.078, 1.32, 0]}>
          <boxGeometry args={[0.008, 0.035, 1.48]} />
          <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.25} />
        </mesh>

        {/* Moving Y-Axis Carriage */}
        <group ref={carriageGroupRef} position={[0, 0, 0]}>
          <mesh position={[0.1, 1.28, 0]} castShadow>
            <boxGeometry args={[0.11, 0.24, 0.2]} />
            <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.35} />
          </mesh>

          {/* Z-Axis 9 kW Water-Cooled Spindle Head */}
          <group ref={zHeadRef} position={[0.16, 1.08, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.055, 0.055, 0.3, 24]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.22} />
            </mesh>
            {/* Status Ring on Spindle Cap */}
            <mesh position={[0, 0.16, 0]}>
              <cylinderGeometry args={[0.058, 0.058, 0.03, 24]} />
              <meshStandardMaterial
                color={
                  eStopLatched
                    ? '#ef4444'
                    : spindleRunning
                      ? chatterFaultActive
                        ? '#f97316'
                        : '#22c55e'
                      : '#64748b'
                }
                emissive={
                  eStopLatched
                    ? '#ef4444'
                    : spindleRunning
                      ? chatterFaultActive
                        ? '#f97316'
                        : '#22c55e'
                      : '#000000'
                }
                emissiveIntensity={0.7}
              />
            </mesh>

            {/* ER32 Collet Nut (Click to Torque) */}
            <mesh
              ref={spindleShaftRef}
              position={[0, -0.175, 0]}
              onClick={(e) => {
                e.stopPropagation();
                torqueCollet();
              }}
            >
              <cylinderGeometry args={[0.026, 0.022, 0.045, 8]} />
              <meshStandardMaterial
                color={colletTorqued ? '#22c55e' : '#f59e0b'}
                metalness={0.85}
                roughness={0.2}
              />
            </mesh>

            {/* Installed Router Bit */}
            {installedBit !== 'NONE' && (
              <mesh position={[0, -0.225, 0]}>
                <cylinderGeometry
                  args={[
                    (bitSpec?.diameterMm ?? 10) / 1400,
                    installedBit === 'BIT_60DEG_VBIT' ? 0.001 : (bitSpec?.diameterMm ?? 10) / 1400,
                    0.06,
                    16,
                  ]}
                />
                <meshStandardMaterial color="#facc15" metalness={0.9} roughness={0.15} />
              </mesh>
            )}

            {/* Sawdust Chip Particle Spray during Live Cutting */}
            <points ref={dustChipsRef} position={[0, -0.24, 0]} visible={false}>
              <bufferGeometry>
                <bufferAttribute attach="attributes-position" args={[chipPositions, 3]} />
              </bufferGeometry>
              <pointsMaterial color="#fde68a" size={0.018} transparent opacity={0.85} />
            </points>
          </group>
        </group>
      </group>

      {/* Operator Control Pedestal & Clickable Red Mushroom E-STOP */}
      <group position={[-1.78, 0, 1.05]} rotation={[0, 0.45, 0]}>
        <mesh position={[0, 0.52, 0]} castShadow>
          <boxGeometry args={[0.38, 1.04, 0.34]} />
          <meshStandardMaterial color="#1e293b" metalness={0.45} roughness={0.5} />
        </mesh>
        {/* Yellow E-Stop Housing Collar */}
        <mesh position={[0, 1.06, 0.04]}>
          <boxGeometry args={[0.14, 0.04, 0.14]} />
          <meshStandardMaterial color="#eab308" roughness={0.4} />
        </mesh>
        {/* Interactive Red Mushroom E-Stop Button */}
        <mesh
          position={[0, eStopLatched ? 1.085 : 1.11, 0.04]}
          onClick={(e) => {
            e.stopPropagation();
            handlePhysicalEStopClick();
          }}
        >
          <cylinderGeometry args={[0.048, 0.04, 0.04, 24]} />
          <meshStandardMaterial
            color="#dc2626"
            emissive="#ef4444"
            emissiveIntensity={eStopLatched || vacuumLeakFaultActive ? 0.85 : 0.2}
          />
        </mesh>
        <CanvasLabelSprite
          text={eStopLatched ? 'E-STOP LATCHED' : 'E-STOP'}
          position={[0, 1.24, 0.04]}
          scale={[0.48, 0.12, 1]}
          bg={eStopLatched ? '#dc2626' : vacuumLeakFaultActive ? '#7f1d1d' : '#0f172a'}
          border={eStopLatched || vacuumLeakFaultActive ? '#f87171' : '#f59e0b'}
          color={eStopLatched ? '#ffffff' : '#fde68a'}
          onClick={handlePhysicalEStopClick}
        />
      </group>

      {/* Interactive Side PPE & Tool Crib Bench (Left of CNC Bay) */}
      <group position={[-2.15, 0, -0.45]}>
        <mesh position={[0, 0.45, 0]} castShadow>
          <boxGeometry args={[0.62, 0.9, 1.75]} />
          <meshStandardMaterial color="#1e293b" roughness={0.75} />
        </mesh>

        {/* PPE Interactive Cubes (Glasses, Earmuffs, Dust Mask, Loose Gloves Trap) */}
        {[
          { key: 'glasses' as const, label: 'Glasses', active: ppeGlasses, z: -0.62, color: '#38bdf8' },
          { key: 'earmuffs' as const, label: 'Earmuffs', active: ppeEarmuffs, z: -0.34, color: '#f59e0b' },
          { key: 'dustMask' as const, label: 'FFP2 Mask', active: ppeDustMask, z: -0.06, color: '#10b981' },
          { key: 'looseGloves' as const, label: 'Loose Gloves', active: ppeLooseGlovesTrap, z: 0.22, color: '#ef4444' },
        ].map((item) => (
          <mesh
            key={item.key}
            position={[0.08, 0.96, item.z]}
            onClick={(e) => {
              e.stopPropagation();
              togglePpe(item.key);
            }}
          >
            <boxGeometry args={[0.14, 0.1, 0.18]} />
            <meshStandardMaterial
              color={item.active ? item.color : '#475569'}
              emissive={item.active ? item.color : '#000000'}
              emissiveIntensity={item.active ? 0.5 : 0}
            />
          </mesh>
        ))}

        {/* Router Bit Tool Rack (Click to load bit) */}
        {ROUTER_BITS.map((b, idx) => {
          const isLoaded = installedBit === b.id;
          return (
            <mesh
              key={b.id}
              position={[-0.14, 0.98, -0.55 + idx * 0.36]}
              onClick={(e) => {
                e.stopPropagation();
                installRouterBit(b.id);
              }}
            >
              <cylinderGeometry args={[0.022, 0.022, 0.14, 16]} />
              <meshStandardMaterial
                color={isLoaded ? '#22c55e' : b.validForSkylarkCutThrough ? '#facc15' : '#94a3b8'}
                emissive={isLoaded ? '#22c55e' : '#000000'}
                emissiveIntensity={isLoaded ? 0.5 : 0}
                metalness={0.85}
                roughness={0.2}
              />
            </mesh>
          );
        })}
      </group>

      {/* Native WebXR Diegetic Overhead CNC Telemetry Board */}
      <group position={[0, 2.05, -1.35]}>
        <mesh>
          <boxGeometry args={[2.52, 0.78, 0.06]} />
          <meshStandardMaterial color="#0f172a" roughness={0.6} />
        </mesh>
        <OverheadTelemetryBoard
          sheetCode={activeSheet?.sheetCode ?? 'NO SHEET'}
          statusText={
            vacuumLeakFaultActive
              ? 'ALARM: VACUUM DROP'
              : chatterFaultActive
                ? 'ALARM: CHATTER'
                : spindleRunning
                  ? `CUTTING ${Math.round(cutProgress * 100)}%`
                  : eStopLatched
                    ? 'E-STOP LATCHED'
                    : 'STANDBY'
          }
          statusColor={
            vacuumLeakFaultActive || chatterFaultActive
              ? '#f87171'
              : spindleRunning
                ? '#34d399'
                : '#cbd5e1'
          }
          vacuumBar={`${vac.pressureBar.toFixed(2)} bar`}
          vacuumSafe={vac.safeHoldDown}
          feedMmMin={`${effectiveFeed} mm/m`}
          chipLoadMm={`${chip.chipLoadMm} mm`}
          chipOptimal={chip.status === 'OPTIMAL'}
          spindleRpmText={spindleRunning ? `${nestingOptions.spindleRpm} RPM` : '0 RPM'}
        />
      </group>

      <InstructorNpc
        guidance={npcGuidance}
        position={[1.72, 0, -0.78]}
        rotation={[0, -0.72, 0]}
        scale={1}
        boardOffset={[0, 2.08, 0]}
        visible={showInstructorNpc}
      />
    </group>
  );
}
