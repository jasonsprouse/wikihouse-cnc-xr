import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CHASSIS_MATERIALS, ROBOT_BASES, ROBOT_PAYLOADS } from '../../domain/robotics/robotCatalog';
import type { ModularRobotConfig, PowertrainMode } from '../../domain/robotics/types';
import { useAppStore } from '../../state/useAppStore';

export interface RobotAssemblyMask {
  frame: boolean;
  deck: boolean;
  hubs: boolean;
  laserPlate: boolean;
  payload: boolean;
  powerConnected: boolean;
}

const FULL_MASK: RobotAssemblyMask = {
  frame: true,
  deck: true,
  hubs: true,
  laserPlate: true,
  payload: true,
  powerConnected: true,
};

export interface ModularRobotMeshProps {
  config: ModularRobotConfig;
  explodedFactor?: number; // 0..1
  assemblyMask?: RobotAssemblyMask;
  wheelSpinRad?: number;
  stridePhase?: number;
  estopActive?: boolean;
  powertrainMode?: PowertrainMode;
  ventilationTrapActive?: boolean;
  rebarTrapActive?: boolean;
  scale?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  onPartClick?: (part: 'FRAME' | 'DECK' | 'HUBS' | 'LASER_PLATE' | 'PAYLOAD' | 'BATTERY') => void;
}

const _up = new THREE.Vector3(0, 1, 0);

function RebarStrut({
  start,
  end,
  radius = 0.0085,
  color = '#3b424d',
  metalness = 0.78,
  roughness = 0.46,
  emissive = '#000000',
  emissiveIntensity = 0,
}: {
  start: [number, number, number];
  end: [number, number, number];
  radius?: number;
  color?: string;
  metalness?: number;
  roughness?: number;
  emissive?: string;
  emissiveIntensity?: number;
}) {
  const { mid, len, quat } = useMemo(() => {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const dir = new THREE.Vector3().subVectors(b, a);
    const length = Math.max(0.001, dir.length());
    const midpoint = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const quaternion = new THREE.Quaternion().setFromUnitVectors(_up, dir.normalize());
    return {
      mid: [midpoint.x, midpoint.y, midpoint.z] as [number, number, number],
      len: length,
      quat: [quaternion.x, quaternion.y, quaternion.z, quaternion.w] as [
        number,
        number,
        number,
        number,
      ],
    };
  }, [start, end]);

  return (
    <mesh position={mid} quaternion={quat} castShadow>
      <cylinderGeometry args={[radius, radius, len, 8]} />
      <meshStandardMaterial
        color={color}
        metalness={metalness}
        roughness={roughness}
        emissive={emissive}
        emissiveIntensity={emissiveIntensity}
      />
    </mesh>
  );
}

/**
 * Animated glowing wiring harness spline showing:
 * 48V bus + 50 Ohm pre-charge -> VESC ESCs -> 60 Ohm CAN-FD -> STM32 safety loop -> highest-point H2 sensor.
 */
function WiringHarnessSpline({
  L,
  W,
  deckY,
  isRebarQuadruped,
  isQuadruped,
  highlighted,
  onSelect,
}: {
  L: number;
  W: number;
  deckY: number;
  isRebarQuadruped: boolean;
  isQuadruped: boolean;
  highlighted: boolean;
  onSelect: () => void;
}) {
  const pulseRef = useRef<THREE.Mesh>(null);
  const tubeMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const { curve, tubeGeo } = useMemo(() => {
    const yBus = deckY - (isRebarQuadruped ? 0.02 : isQuadruped ? 0.09 : 0.05);
    const zSide = isRebarQuadruped ? W * 0.25 : isQuadruped ? W * 0.28 : W * 0.42;
    const pts = [
      new THREE.Vector3(-0.08, yBus, 0), // 48V LiFePO4 + 50 Ohm pre-charge
      new THREE.Vector3(L * 0.22, yBus + 0.04, zSide * 0.7), // Front VESC ESC
      new THREE.Vector3(0.02, deckY + 0.03, zSide), // 60 Ohm CAN-FD + STM32 safety PCB
      new THREE.Vector3(-L * 0.22, deckY + 0.08, zSide * 0.5), // Rear VESC / DC-DC
      new THREE.Vector3(-L * 0.14, deckY + 0.29, 0), // Highest-point H2 sensor
    ];
    const c = new THREE.CatmullRomCurve3(pts);
    const g = new THREE.TubeGeometry(c, 48, 0.0085, 8, false);
    return { curve: c, tubeGeo: g };
  }, [L, W, deckY, isRebarQuadruped, isQuadruped]);

  useEffect(() => {
    return () => {
      tubeGeo.dispose();
    };
  }, [tubeGeo]);

  useFrame((state) => {
    const t = (state.clock.elapsedTime * 0.35) % 1;
    if (pulseRef.current) {
      const pos = curve.getPointAt(t);
      pulseRef.current.position.copy(pos);
    }
    if (tubeMatRef.current) {
      tubeMatRef.current.emissiveIntensity =
        (highlighted ? 1.1 : 0.75) + Math.sin(state.clock.elapsedTime * 4) * 0.22;
    }
  });

  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      <mesh geometry={tubeGeo}>
        <meshStandardMaterial
          ref={tubeMatRef}
          color={highlighted ? '#22d3ee' : '#38bdf8'}
          emissive={highlighted ? '#22d3ee' : '#0ea5e9'}
          emissiveIntensity={0.85}
          roughness={0.25}
        />
      </mesh>
      <mesh ref={pulseRef}>
        <sphereGeometry args={[0.019, 12, 12]} />
        <meshStandardMaterial
          color="#fde047"
          emissive="#facc15"
          emissiveIntensity={1.4}
        />
      </mesh>
    </group>
  );
}

export function ModularRobotMesh({
  config,
  explodedFactor = 0,
  assemblyMask = FULL_MASK,
  wheelSpinRad = 0,
  stridePhase = 0,
  estopActive = false,
  powertrainMode,
  ventilationTrapActive = false,
  rebarTrapActive = false,
  scale = 1,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  onPartClick,
}: ModularRobotMeshProps) {
  const storePowertrainMode = useAppStore((s) => s.rebarH2ArmCert.powertrainMode);
  const armKinematics = useAppStore((s) => s.armKinematics);
  const assemblyManualStep = useAppStore((s) => s.assemblyManualStep);
  const highlightedPartIds = useAppStore((s) => s.highlightedPartIds);
  const selectBomPart = useAppStore((s) => s.selectBomPart);
  const activePowertrain = powertrainMode ?? storePowertrainMode;

  const isHighlighted = useMemo(() => {
    const lower = highlightedPartIds.map((id) => id.toUpperCase());
    return (exactIds: string[], prefixes: string[] = []): boolean =>
      lower.some(
        (id) =>
          exactIds.some((ex) => id === ex.toUpperCase()) ||
          prefixes.some((pf) => id.startsWith(pf.toUpperCase()))
      );
  }, [highlightedPartIds]);

  const frameHl = isHighlighted(
    ['FRAME', 'RBT_CHASSIS_FRAME', 'REBAR_A706_TRUSS', 'WELD_BARS_6M', 'HW_GRADE8_BOLTS'],
    ['RBT-WLD', 'RBT-RBR']
  );
  const deckHl = isHighlighted(
    ['DECK', 'RBT_CHASSIS_DECK', 'WOOD_SHEET_SPRUCE_18', 'HW_NYLOCK_NUTS'],
    ['RBT-WOOD']
  );
  const hubsHl = isHighlighted(
    ['HUBS', 'RBT_WHEEL_HUB', 'RBT_BLDC_DRIVE', 'MACH_BAR_3M', 'HW_NYLOCK_NUTS'],
    ['MCH-RBT', 'DRV-']
  );
  const laserPlateHl = isHighlighted(
    ['LASER_PLATE', 'LASER_STEEL_4MM', 'LASER_ACRYLIC_6MM', 'RBT_ROS2_LIDAR'],
    ['RBT-LSR-ISO', 'RBT-ACR', 'CMP-']
  );
  const batteryHl = isHighlighted(
    ['BATTERY', 'RBT_48V_BATTERY', 'RBT_STM32_SAFETY', 'HW_8AWG_HARNESS', 'HW_ANL_MIDI_FUSES'],
    ['PWR-', 'SAF-']
  );
  const armHl = isHighlighted(
    ['PAYLOAD', 'RBT_PAYLOAD_BAY', 'RBT_4DOF_ARM', 'LASER_STEEL_6_35MM', 'HW_CLEVIS_PINS', 'HW_SLEWING_RING_BOLTS'],
    ['ARM-', 'RBT-LSR6', 'PAY-']
  );
  const h2Hl = isHighlighted(['RBT_H2_PEM_BAY'], ['H2-']);

  const base = ROBOT_BASES[config.baseId];
  const payload = ROBOT_PAYLOADS[config.payloadId];
  const mat = CHASSIS_MATERIALS[config.chassisMaterial];

  const L = base.lengthMm / 1000;
  const W = base.widthMm / 1000;
  const deckY = base.deckHeightMm / 1000;
  const wheelR = base.wheelDiameterMm / 2000;

  const isRebarQuadruped =
    config.baseId === 'REBAR_H2_QUADRUPED_ARM' ||
    config.chassisMaterial === 'ASTM_A706_REBAR_TRUSS';
  const isQuadruped = config.baseId === 'QUADRUPED_WHEEL_DOG';

  const exp = explodedFactor;
  const wheelXOffsets = useMemo(() => {
    if (base.wheelCount === 6) {
      return [-L * 0.38, 0, L * 0.38];
    }
    return [-L * 0.35, L * 0.35];
  }, [L, base.wheelCount]);

  // Colors derived from material choice & cyan BOM highlight
  const bodyColor = frameHl ? '#22d3ee' : mat.primaryColor;
  const woodColor = deckHl ? '#22d3ee' : '#d9b98b';
  const woodEdge = deckHl ? '#06b6d4' : '#9c7344';
  const steelColor = frameHl ? '#22d3ee' : config.chassisMaterial === 'BIRCH_PLY_DIY' ? '#b89260' : '#475569';
  const laserPlateColor = laserPlateHl ? '#22d3ee' : config.chassisMaterial === 'ALUMINUM_COMPOSITE' ? '#cbd5e1' : '#334155';
  const rebarColor = frameHl ? '#22d3ee' : rebarTrapActive ? '#b45309' : '#3a414c';
  const armRebarColor = armHl ? '#22d3ee' : rebarColor;
  const gussetColor = frameHl ? '#0891b2' : '#272f3a';
  const showHarness = assemblyManualStep === 5 || exp > 0.08 || batteryHl;

  const slewRad = THREE.MathUtils.degToRad(armKinematics.slewDeg);
  const shoulderRad = THREE.MathUtils.degToRad(armKinematics.shoulderDeg - 35) + 0.22;
  const elbowRad = THREE.MathUtils.degToRad(armKinematics.elbowDeg + 45) - 1.62;
  const wristRad = THREE.MathUtils.degToRad(armKinematics.wristDeg) - 1.2;

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* ================================================================ */}
      {/* 1. CHASSIS FRAME / QUADRUPED TORSO (Rebar Truss / Birch / SHS)   */}
      {/* ================================================================ */}
      {assemblyMask.frame && (
        <group
          position={[0, deckY - 0.04, 0]}
          onClick={(e) => {
            e.stopPropagation();
            selectBomPart(
              isRebarQuadruped ? 'REBAR_A706_TRUSS' : 'WELD_BARS_6M',
              ['FRAME', 'RBT_CHASSIS_FRAME', 'HW_GRADE8_BOLTS']
            );
            onPartClick?.('FRAME');
          }}
        >
          {isRebarQuadruped ? (
            <group>
              {/* Welded #4 (12 mm) ASTM A706 Steel Rebar Space-Frame Truss */}
              {[-W * 0.27, W * 0.27].map((rz, si) => {
                const xFront = L * 0.43;
                const xRear = -L * 0.43;
                const yTop = 0.095;
                const yBot = -0.085;
                const nodes = [xRear, -L * 0.16, L * 0.14, xFront];
                return (
                  <group key={`truss-side-${si}`}>
                    {/* Top & bottom longitudinal rebar chords */}
                    <RebarStrut start={[xRear, yTop, rz]} end={[xFront, yTop, rz]} radius={0.0095} color={rebarColor} />
                    <RebarStrut start={[xRear, yBot, rz]} end={[xFront, yBot, rz]} radius={0.0095} color={rebarColor} />
                    {/* Front & rear angled nose chords */}
                    <RebarStrut start={[xFront, yTop, rz]} end={[xFront + 0.04, 0.01, rz]} radius={0.0085} color={rebarColor} />
                    <RebarStrut start={[xFront, yBot, rz]} end={[xFront + 0.04, 0.01, rz]} radius={0.0085} color={rebarColor} />
                    <RebarStrut start={[xRear, yTop, rz]} end={[xRear - 0.035, 0.01, rz]} radius={0.0085} color={rebarColor} />
                    <RebarStrut start={[xRear, yBot, rz]} end={[xRear - 0.035, 0.01, rz]} radius={0.0085} color={rebarColor} />
                    {/* Vertical posts & Warren diagonal rebar lacing */}
                    {nodes.map((nx, ni) => (
                      <group key={`post-${si}-${ni}`}>
                        <RebarStrut start={[nx, yBot, rz]} end={[nx, yTop, rz]} radius={0.008} color={rebarColor} />
                        {ni < nodes.length - 1 && (
                          <>
                            <RebarStrut
                              start={[nx, yBot, rz]}
                              end={[nodes[ni + 1], yTop, rz]}
                              radius={0.0075}
                              color={rebarColor}
                            />
                            <RebarStrut
                              start={[nx, yTop, rz]}
                              end={[nodes[ni + 1], yBot, rz]}
                              radius={0.007}
                              color={rebarColor}
                            />
                          </>
                        )}
                      </group>
                    ))}
                  </group>
                );
              })}

              {/* Transverse Cross-Chords & Diagonal Deck Bracing */}
              {[-L * 0.43, -L * 0.16, L * 0.14, L * 0.43].map((cx, ci) => (
                <group key={`xchord-${ci}`}>
                  <RebarStrut start={[cx, 0.095, -W * 0.27]} end={[cx, 0.095, W * 0.27]} radius={0.009} color={rebarColor} />
                  <RebarStrut start={[cx, -0.085, -W * 0.27]} end={[cx, -0.085, W * 0.27]} radius={0.009} color={rebarColor} />
                </group>
              ))}
              <RebarStrut start={[-L * 0.43, 0.095, -W * 0.27]} end={[-L * 0.16, 0.095, W * 0.27]} radius={0.007} color={rebarColor} />
              <RebarStrut start={[-L * 0.16, 0.095, -W * 0.27]} end={[L * 0.14, 0.095, W * 0.27]} radius={0.007} color={rebarColor} />

              {/* 1/4" (6.35 mm) Mild Steel Laser/Plasma-Cut Corner Gussets & Mid Chassis Plates */}
              {[
                [-L * 0.35, -0.01, W * 0.28],
                [-L * 0.35, -0.01, -W * 0.28],
                [L * 0.35, -0.01, W * 0.28],
                [L * 0.35, -0.01, -W * 0.28],
              ].map((gp, gi) => (
                <mesh key={`gusset-${gi}`} position={gp as [number, number, number]} castShadow>
                  <boxGeometry args={[0.14, 0.15, 0.012]} />
                  <meshStandardMaterial color={gussetColor} metalness={0.75} roughness={0.38} />
                </mesh>
              ))}

              {/* Dual Side Linear/Shock Stabilizer Cylinders visible on Chassis Flanks */}
              {[-1, 1].map((side) => (
                <group key={`flank-act-${side}`} position={[0, 0.01, side * (W * 0.31)]}>
                  <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                    <cylinderGeometry args={[0.022, 0.022, 0.26, 12]} />
                    <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
                  </mesh>
                  <mesh position={[0.14, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                    <cylinderGeometry args={[0.012, 0.012, 0.14, 10]} />
                    <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} />
                  </mesh>
                </group>
              ))}
            </group>
          ) : isQuadruped ? (
            <>
              {/* DIY CNC Birch / Hybrid Rounded Quadruped Torso Box + Side Cheeks */}
              <mesh castShadow receiveShadow>
                <boxGeometry args={[L * 0.84, 0.19, W * 0.56]} />
                <meshStandardMaterial
                  color={bodyColor}
                  metalness={mat.metalness}
                  roughness={mat.roughness}
                  emissive={frameHl ? '#22d3ee' : '#000000'}
                  emissiveIntensity={frameHl ? 0.85 : 0}
                />
              </mesh>
              {/* Rounded Front & Rear Nose Caps matching CNC plywood dog silhouette */}
              <mesh position={[L * 0.42, 0, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.095, 0.095, W * 0.56, 20]} />
                <meshStandardMaterial
                  color={bodyColor}
                  metalness={mat.metalness}
                  roughness={mat.roughness}
                />
              </mesh>
              <mesh position={[-L * 0.42, 0, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.095, 0.095, W * 0.56, 20]} />
                <meshStandardMaterial
                  color={bodyColor}
                  metalness={mat.metalness}
                  roughness={mat.roughness}
                />
              </mesh>

              {/* CNC-Cut Wooden Head, Upright Ears, Sensor Eyes & Tail! */}
              <group position={[L * 0.52, 0.13 + exp * 0.08, 0]}>
                {/* Neck pillar */}
                <mesh position={[-0.03, -0.04, 0]} rotation={[0, 0, -0.35]} castShadow>
                  <boxGeometry args={[0.09, 0.14, 0.06]} />
                  <meshStandardMaterial color={bodyColor} roughness={mat.roughness} metalness={mat.metalness} />
                </mesh>
                {/* Head muzzle */}
                <mesh position={[0.06, 0.05, 0]} rotation={[0, 0, -0.14]} castShadow>
                  <boxGeometry args={[0.21, 0.1, 0.09]} />
                  <meshStandardMaterial color={bodyColor} roughness={mat.roughness} metalness={mat.metalness} />
                </mesh>
                {/* Left & right upright CNC ears */}
                <mesh position={[-0.01, 0.135, 0.048]} rotation={[0.12, 0, 0.15]} castShadow>
                  <boxGeometry args={[0.045, 0.11, 0.018]} />
                  <meshStandardMaterial color={woodEdge} roughness={0.75} />
                </mesh>
                <mesh position={[-0.01, 0.135, -0.048]} rotation={[-0.12, 0, 0.15]} castShadow>
                  <boxGeometry args={[0.045, 0.11, 0.018]} />
                  <meshStandardMaterial color={woodEdge} roughness={0.75} />
                </mesh>
                {/* Stereo optical camera eyes */}
                <mesh position={[0.08, 0.065, 0.048]}>
                  <sphereGeometry args={[0.016, 12, 12]} />
                  <meshStandardMaterial color="#f8fafc" />
                </mesh>
                <mesh position={[0.09, 0.065, 0.052]}>
                  <sphereGeometry args={[0.008, 10, 10]} />
                  <meshStandardMaterial color="#0f172a" />
                </mesh>
                <mesh position={[0.08, 0.065, -0.048]}>
                  <sphereGeometry args={[0.016, 12, 12]} />
                  <meshStandardMaterial color="#f8fafc" />
                </mesh>
                <mesh position={[0.09, 0.065, -0.052]}>
                  <sphereGeometry args={[0.008, 10, 10]} />
                  <meshStandardMaterial color="#0f172a" />
                </mesh>
                {/* Nose sensor tip */}
                <mesh position={[0.165, 0.04, 0]}>
                  <sphereGeometry args={[0.014, 10, 10]} />
                  <meshStandardMaterial color="#1e293b" />
                </mesh>
              </group>

              {/* Upturned CNC Plywood Tail */}
              <mesh
                position={[-L * 0.46, 0.12 + exp * 0.06, 0]}
                rotation={[0, 0, 0.42 + Math.sin(stridePhase * 2) * 0.12]}
                castShadow
              >
                <boxGeometry args={[0.04, 0.16, 0.024]} />
                <meshStandardMaterial color={bodyColor} roughness={mat.roughness} metalness={mat.metalness} />
              </mesh>
            </>
          ) : (
            <>
              {/* Tubular Perimeter Frame (Longitudinal Rails + Cross-Members) */}
              {[-W * 0.44, W * 0.44].map((zOff, idx) => (
                <mesh key={`rail-${idx}`} position={[0, 0, zOff]} castShadow>
                  <boxGeometry args={[L, 0.048, 0.048]} />
                  <meshStandardMaterial
                    color={steelColor}
                    metalness={config.chassisMaterial === 'BIRCH_PLY_DIY' ? 0.08 : 0.65}
                    roughness={config.chassisMaterial === 'BIRCH_PLY_DIY' ? 0.78 : 0.36}
                    emissive={frameHl ? '#22d3ee' : '#000000'}
                    emissiveIntensity={frameHl ? 0.85 : 0}
                  />
                </mesh>
              ))}
              {[-L * 0.46, 0, L * 0.46].map((xOff, idx) => (
                <mesh key={`xbar-${idx}`} position={[xOff, 0, 0]} castShadow>
                  <boxGeometry args={[0.048, 0.048, W * 0.88]} />
                  <meshStandardMaterial
                    color={steelColor}
                    metalness={config.chassisMaterial === 'BIRCH_PLY_DIY' ? 0.08 : 0.65}
                    roughness={config.chassisMaterial === 'BIRCH_PLY_DIY' ? 0.78 : 0.36}
                    emissive={frameHl ? '#22d3ee' : '#000000'}
                    emissiveIntensity={frameHl ? 0.85 : 0}
                  />
                </mesh>
              ))}
            </>
          )}
        </group>
      )}

      {/* ================================================================ */}
      {/* 2. 18 MM BIRCH CNC / 1/4" STEEL SUB-DECK                         */}
      {/* ================================================================ */}
      {assemblyMask.deck && (
        <group
          position={[0, deckY + (isRebarQuadruped ? 0.065 : isQuadruped ? 0.075 : 0.015) + exp * 0.16, 0]}
          onClick={(e) => {
            e.stopPropagation();
            selectBomPart('WOOD_SHEET_SPRUCE_18', ['DECK', 'RBT_CHASSIS_DECK', 'HW_NYLOCK_NUTS']);
            onPartClick?.('DECK');
          }}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry
              args={[
                L * 0.82,
                isRebarQuadruped ? 0.014 : 0.024,
                isRebarQuadruped || isQuadruped ? W * 0.52 : W * 0.88,
              ]}
            />
            <meshStandardMaterial
              color={deckHl ? '#22d3ee' : isRebarQuadruped ? '#272f3a' : woodColor}
              roughness={isRebarQuadruped ? 0.45 : 0.76}
              metalness={isRebarQuadruped ? 0.72 : 0.04}
              emissive={deckHl ? '#22d3ee' : '#000000'}
              emissiveIntensity={deckHl ? 0.85 : 0}
            />
          </mesh>
          {/* Half-milled 9 mm battery/controller recessed pocket outline */}
          <mesh position={[0, 0.012, 0]}>
            <boxGeometry args={[L * 0.48, 0.004, isRebarQuadruped || isQuadruped ? W * 0.34 : W * 0.52]} />
            <meshStandardMaterial color={isRebarQuadruped ? '#475569' : woodEdge} roughness={0.85} />
          </mesh>
        </group>
      )}

      {/* ================================================================ */}
      {/* 3. 48V LiFePO4 PACK + VESC / ROS 2 / STM32 COMPUTE & SAFETY BAY  */}
      {/* ================================================================ */}
      <group
        position={[0, deckY - (isRebarQuadruped ? 0.04 : isQuadruped ? 0.15 : 0.08) - exp * 0.14, 0]}
        onClick={(e) => {
          e.stopPropagation();
          selectBomPart('RBT_48V_BATTERY', [
            'BATTERY',
            'RBT_STM32_SAFETY',
            'HW_8AWG_HARNESS',
            'HW_ANL_MIDI_FUSES',
          ]);
          onPartClick?.('BATTERY');
        }}
      >
        {/* Underbelly 48V LiFePO4 Buffer Pack */}
        <mesh castShadow>
          <boxGeometry args={[L * 0.38, 0.085, isRebarQuadruped || isQuadruped ? W * 0.42 : W * 0.52]} />
          <meshStandardMaterial
            color={batteryHl ? '#22d3ee' : assemblyMask.powerConnected ? '#0f172a' : '#334155'}
            roughness={0.45}
            metalness={0.35}
            emissive={batteryHl ? '#22d3ee' : '#000000'}
            emissiveIntensity={batteryHl ? 0.85 : 0}
          />
        </mesh>
        {/* 48V Status Strip */}
        <mesh position={[0, 0.01, isRebarQuadruped || isQuadruped ? W * 0.215 : W * 0.265]}>
          <boxGeometry args={[L * 0.3, 0.016, 0.006]} />
          <meshStandardMaterial
            color={estopActive ? '#ef4444' : assemblyMask.powerConnected ? '#10b981' : '#f59e0b'}
            emissive={estopActive ? '#ef4444' : assemblyMask.powerConnected ? '#10b981' : '#f59e0b'}
            emissiveIntensity={0.8}
          />
        </mesh>

        {/* Exposed Side-Mounted Controller PCB (ROS 2 + STM32 Safety Loop) */}
        <group
          position={[
            0.02,
            isRebarQuadruped ? 0.03 : isQuadruped ? 0.14 : 0.07,
            (isRebarQuadruped ? W * 0.23 : isQuadruped ? W * 0.295 : W * 0.465) + exp * 0.12,
          ]}
        >
          <mesh castShadow>
            <boxGeometry args={[0.17, 0.11, 0.014]} />
            <meshStandardMaterial color="#0f4c81" roughness={0.35} metalness={0.4} />
          </mesh>
          <mesh position={[-0.02, 0.01, 0.01]}>
            <boxGeometry args={[0.045, 0.045, 0.008]} />
            <meshStandardMaterial color="#1e293b" roughness={0.3} />
          </mesh>
          <mesh position={[0.04, -0.025, 0.01]}>
            <boxGeometry args={[0.05, 0.022, 0.012]} />
            <meshStandardMaterial color="#10b981" />
          </mesh>
          <mesh position={[-0.08, -0.04, 0.008]} rotation={[0, 0, 0.45]}>
            <cylinderGeometry args={[0.004, 0.004, 0.12, 8]} />
            <meshStandardMaterial color="#f97316" />
          </mesh>
          <mesh position={[0.08, -0.04, 0.008]} rotation={[0, 0, -0.45]}>
            <cylinderGeometry args={[0.004, 0.004, 0.12, 8]} />
            <meshStandardMaterial color="#ef4444" />
          </mesh>
        </group>
      </group>

      {/* ================================================================ */}
      {/* 4. MACHINED 4140 AXLES, H7 HUBS & WHEELS / ARTICULATED LEGS      */}
      {/* ================================================================ */}
      {assemblyMask.hubs && (
        <group
          onClick={(e) => {
            e.stopPropagation();
            selectBomPart('RBT_BLDC_DRIVE', ['HUBS', 'RBT_WHEEL_HUB', 'MACH_BAR_3M', 'HW_NYLOCK_NUTS']);
            onPartClick?.('HUBS');
          }}
        >
          {wheelXOffsets.map((wx, xi) =>
            [-1, 1].map((side) => {
              const zWheel = side * (W * 0.5 + exp * 0.16);
              const hipSwing =
                isQuadruped || isRebarQuadruped
                  ? Math.sin(stridePhase + (xi === 0 ? 0 : Math.PI) + (side > 0 ? 0 : Math.PI * 0.5)) * 0.12
                  : 0;
              return (
                <group key={`whl-${xi}-${side}`}>
                  {isRebarQuadruped ? (
                    /* Welded Rebar Space-Frame Wheel-Legged Quadruped Limb + Shock Strut + 1000W Hub Wheel */
                    <group position={[wx, deckY - 0.05, side * (W * 0.34 + exp * 0.12)]}>
                      {/* Rotary Hip Drive Drum + Bolted Flange */}
                      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                        <cylinderGeometry args={[0.058, 0.058, 0.072, 18]} />
                        <meshStandardMaterial color="#1f2937" metalness={0.75} roughness={0.35} />
                      </mesh>
                      <mesh position={[0, 0, side * 0.038]} rotation={[Math.PI / 2, 0, 0]}>
                        <cylinderGeometry args={[0.038, 0.038, 0.012, 14]} />
                        <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.25} />
                      </mesh>

                      {/* Articulated Rebar-Truss Thigh */}
                      <group rotation={[0, 0, (xi === 0 ? 0.52 : -0.48) + hipSwing]}>
                        {/* Dual parallel #4 rebar thigh chords + cross-bracing */}
                        <RebarStrut start={[-0.025, 0, -0.018]} end={[-0.02, -0.22, -0.014]} radius={0.0075} color={rebarColor} />
                        <RebarStrut start={[0.025, 0, -0.018]} end={[0.02, -0.22, -0.014]} radius={0.0075} color={rebarColor} />
                        <RebarStrut start={[-0.025, 0, 0.018]} end={[-0.02, -0.22, 0.014]} radius={0.0075} color={rebarColor} />
                        <RebarStrut start={[0.025, 0, 0.018]} end={[0.02, -0.22, 0.014]} radius={0.0075} color={rebarColor} />
                        <RebarStrut start={[-0.022, -0.04, 0.018]} end={[0.022, -0.14, 0.016]} radius={0.006} color={rebarColor} />
                        <RebarStrut start={[0.022, -0.04, -0.018]} end={[-0.022, -0.14, -0.016]} radius={0.006} color={rebarColor} />

                        {/* Chrome/Steel Shock-Link Actuator parallel to thigh */}
                        <mesh position={[xi === 0 ? -0.042 : 0.042, -0.09, 0]} castShadow>
                          <cylinderGeometry args={[0.012, 0.012, 0.12, 10]} />
                          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} />
                        </mesh>

                        {/* Knee Joint Drum */}
                        <mesh position={[0, -0.22, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                          <cylinderGeometry args={[0.032, 0.032, 0.052, 16]} />
                          <meshStandardMaterial color="#334155" metalness={0.82} roughness={0.28} />
                        </mesh>

                        {/* Lower Rebar-Truss Shin Fork + 48V 1000W Hub Wheel */}
                        <group position={[0, -0.22, 0]} rotation={[0, 0, xi === 0 ? -0.96 : 0.92]}>
                          <RebarStrut start={[-0.02, 0, 0.015]} end={[0, -0.21, 0.012]} radius={0.007} color={rebarColor} />
                          <RebarStrut start={[0.02, 0, 0.015]} end={[0, -0.21, 0.012]} radius={0.007} color={rebarColor} />
                          <RebarStrut start={[-0.02, 0, -0.015]} end={[0, -0.21, -0.012]} radius={0.007} color={rebarColor} />
                          <RebarStrut start={[0.02, 0, -0.015]} end={[0, -0.21, -0.012]} radius={0.007} color={rebarColor} />
                          {/* Shin Hydraulic Damper */}
                          <mesh position={[xi === 0 ? 0.034 : -0.034, -0.1, 0]}>
                            <cylinderGeometry args={[0.01, 0.01, 0.15, 10]} />
                            <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.18} />
                          </mesh>

                          {/* Rugged Treaded Wheel + 48V 1000W BLDC Hub Motor */}
                          <group position={[0, -0.21, side * 0.038]} rotation={[0, 0, -wheelSpinRad]}>
                            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                              <cylinderGeometry args={[wheelR, wheelR, 0.072, 24]} />
                              <meshStandardMaterial color="#111827" roughness={0.92} />
                            </mesh>
                            {/* Metallic 1000W Hub Motor Rim */}
                            <mesh rotation={[Math.PI / 2, 0, 0]}>
                              <cylinderGeometry args={[wheelR * 0.56, wheelR * 0.56, 0.078, 16]} />
                              <meshStandardMaterial
                                color={hubsHl ? '#22d3ee' : '#94a3b8'}
                                metalness={0.85}
                                roughness={0.25}
                                emissive={hubsHl ? '#22d3ee' : '#000000'}
                                emissiveIntensity={hubsHl ? 0.85 : 0}
                              />
                            </mesh>
                            <mesh rotation={[Math.PI / 2, 0, 0]}>
                              <cylinderGeometry args={[wheelR * 0.28, wheelR * 0.28, 0.084, 14]} />
                              <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.35} />
                            </mesh>
                            {/* Lugged Tread Blocks around Tire */}
                            {[0, 1, 2, 3, 4, 5, 6, 7].map((ti) => {
                              const ang = (ti / 8) * Math.PI * 2;
                              return (
                                <mesh
                                  key={`lug-${ti}`}
                                  position={[Math.cos(ang) * (wheelR * 0.96), Math.sin(ang) * (wheelR * 0.96), 0]}
                                  rotation={[0, 0, ang]}
                                >
                                  <boxGeometry args={[0.016, 0.022, 0.068]} />
                                  <meshStandardMaterial color="#1f2937" roughness={0.95} />
                                </mesh>
                              );
                            })}
                          </group>
                        </group>
                      </group>
                    </group>
                  ) : isQuadruped ? (
                    /* Articulated 2-Link CNC Birch/Hybrid Quadruped Leg + Motorized Wheel Foot */
                    <group position={[wx, deckY - 0.04, side * (W * 0.34 + exp * 0.12)]}>
                      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                        <cylinderGeometry args={[0.042, 0.042, 0.055, 16]} />
                        <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
                      </mesh>
                      <group rotation={[0, 0, (xi === 0 ? -0.46 : 0.42) + hipSwing]}>
                        <mesh position={[0, -0.105, 0]} castShadow>
                          <boxGeometry args={[0.068, 0.22, 0.026]} />
                          <meshStandardMaterial color={bodyColor} roughness={mat.roughness} metalness={mat.metalness} />
                        </mesh>
                        <mesh position={[0, -0.20, 0]} rotation={[Math.PI / 2, 0, 0]}>
                          <cylinderGeometry args={[0.022, 0.022, 0.044, 14]} />
                          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
                        </mesh>
                        <group position={[0, -0.20, 0]} rotation={[0, 0, xi === 0 ? 0.88 : -0.82]}>
                          <mesh position={[0, -0.095, 0]} castShadow>
                            <boxGeometry args={[0.058, 0.2, 0.024]} />
                            <meshStandardMaterial color={bodyColor} roughness={mat.roughness} metalness={mat.metalness} />
                          </mesh>
                          <group position={[0, -0.185, side * 0.032]} rotation={[0, 0, -wheelSpinRad]}>
                            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                              <cylinderGeometry args={[wheelR, wheelR, 0.048, 22]} />
                              <meshStandardMaterial color="#1e293b" roughness={0.92} />
                            </mesh>
                            <mesh rotation={[Math.PI / 2, 0, 0]}>
                              <cylinderGeometry args={[wheelR * 0.56, wheelR * 0.56, 0.054, 16]} />
                              <meshStandardMaterial
                                color={hubsHl ? '#22d3ee' : '#cbd5e1'}
                                metalness={0.85}
                                roughness={0.22}
                                emissive={hubsHl ? '#22d3ee' : '#000000'}
                                emissiveIntensity={hubsHl ? 0.85 : 0}
                              />
                            </mesh>
                            <mesh position={[0, 0, side * 0.028]}>
                              <boxGeometry args={[wheelR * 0.9, 0.016, 0.006]} />
                              <meshStandardMaterial color="#f59e0b" />
                            </mesh>
                          </group>
                        </group>
                      </group>
                    </group>
                  ) : (
                    /* Standard 4WD / 6WD Rover Axle + Machined H7 Bearing Housing + Wheel */
                    <group position={[wx, wheelR, zWheel]}>
                      <mesh position={[0, 0, -side * 0.06]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                        <cylinderGeometry args={[0.016, 0.016, 0.14, 14]} />
                        <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.22} />
                      </mesh>
                      <group rotation={[0, 0, -wheelSpinRad]}>
                        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                          <cylinderGeometry args={[wheelR, wheelR, 0.072, 24]} />
                          <meshStandardMaterial color="#111827" roughness={0.9} />
                        </mesh>
                        <mesh rotation={[Math.PI / 2, 0, 0]}>
                          <cylinderGeometry args={[wheelR * 0.54, wheelR * 0.54, 0.078, 16]} />
                          <meshStandardMaterial
                            color={hubsHl ? '#22d3ee' : '#cbd5e1'}
                            metalness={0.82}
                            roughness={0.25}
                            emissive={hubsHl ? '#22d3ee' : '#000000'}
                            emissiveIntensity={hubsHl ? 0.85 : 0}
                          />
                        </mesh>
                        <mesh position={[0, 0, side * 0.041]}>
                          <boxGeometry args={[wheelR * 0.92, 0.02, 0.008]} />
                          <meshStandardMaterial color={base.accentColor} />
                        </mesh>
                      </group>
                    </group>
                  )}
                </group>
              );
            })
          )}
        </group>
      )}

      {/* ================================================================ */}
      {/* 5. LASER-CUT ISO PLATE + LIDAR DOME + DUAL-CHANNEL E-STOP        */}
      {/* ================================================================ */}
      {assemblyMask.laserPlate && (
        <group
          position={[0, deckY + (isRebarQuadruped ? 0.078 : isQuadruped ? 0.10 : 0.04) + exp * 0.34, 0]}
          onClick={(e) => {
            e.stopPropagation();
            selectBomPart('LASER_STEEL_4MM', [
              'LASER_PLATE',
              'LASER_ACRYLIC_6MM',
              'RBT_ROS2_LIDAR',
            ]);
            onPartClick?.('LASER_PLATE');
          }}
        >
          {/* 4 mm / 1/4" Fiber-Laser Cut Universal Quick-Swap ISO Plate */}
          <mesh castShadow>
            <boxGeometry args={[0.36, 0.014, 0.34]} />
            <meshStandardMaterial
              color={laserPlateColor}
              metalness={0.78}
              roughness={0.3}
              emissive={laserPlateHl ? '#22d3ee' : '#000000'}
              emissiveIntensity={laserPlateHl ? 0.85 : 0}
            />
          </mesh>
          {[-0.14, 0.14].map((px) =>
            [-0.13, 0.13].map((pz) => (
              <mesh key={`pin-${px}-${pz}`} position={[px, 0.015, pz]}>
                <cylinderGeometry args={[0.012, 0.012, 0.028, 12]} />
                <meshStandardMaterial color="#f59e0b" metalness={0.7} roughness={0.25} />
              </mesh>
            ))
          )}
          {/* Front 6 mm Cast Acrylic 360° Safety LiDAR Dome */}
          <group position={[L * 0.38, 0.028, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.048, 0.054, 0.048, 20]} />
              <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.026, 0]}>
              <cylinderGeometry args={[0.044, 0.044, 0.022, 20]} />
              <meshStandardMaterial
                color="#38bdf8"
                emissive="#0ea5e9"
                emissiveIntensity={0.55}
                transparent
                opacity={0.72}
              />
            </mesh>
          </group>
          {/* Hardwired Dual-Channel Mushroom E-Stop Button on Rear Deck */}
          <group position={[-L * 0.38, 0.028, 0]}>
            <mesh>
              <boxGeometry args={[0.062, 0.036, 0.062]} />
              <meshStandardMaterial color="#facc15" roughness={0.4} />
            </mesh>
            <mesh position={[0, estopActive ? 0.02 : 0.032, 0]}>
              <cylinderGeometry args={[0.025, 0.021, 0.02, 16]} />
              <meshStandardMaterial
                color="#dc2626"
                emissive="#ef4444"
                emissiveIntensity={estopActive ? 0.9 : 0.25}
              />
            </mesh>
          </group>
        </group>
      )}

      {/* ================================================================ */}
      {/* 6. HOT-SWAP MISSION PAYLOAD + REBAR 4-DOF ARM & H2 PEM DORSAL BAY*/}
      {/* ================================================================ */}
      {assemblyMask.payload && (
        <group
          position={[0, deckY + (isRebarQuadruped ? 0.088 : isQuadruped ? 0.115 : 0.055) + exp * 0.56, 0]}
          onClick={(e) => {
            e.stopPropagation();
            selectBomPart(
              config.payloadId === 'REBAR_4DOF_ARM' ? 'RBT_4DOF_ARM' : 'RBT_PAYLOAD_BAY',
              ['PAYLOAD', 'HW_CLEVIS_PINS', 'HW_SLEWING_RING_BOLTS', 'LASER_STEEL_6_35MM']
            );
            onPartClick?.('PAYLOAD');
          }}
        >
          {config.payloadId === 'REBAR_4DOF_ARM' && (
            <group>
              {/* A. FRONT-MOUNTED 150 MM SLEWING RING + 4-DOF REBAR-TRUSS MANIPULATOR (Live Articulated!) */}
              <group position={[L * 0.22, 0, 0]} rotation={[0, slewRad, 0]}>
                {/* 150 mm Slewing Ring Bearing & Worm-Gear Base */}
                <mesh position={[0, 0.024, 0]} castShadow>
                  <cylinderGeometry args={[0.085, 0.095, 0.048, 24]} />
                  <meshStandardMaterial
                    color={armHl ? '#22d3ee' : '#475569'}
                    metalness={0.85}
                    roughness={0.25}
                    emissive={armHl ? '#22d3ee' : '#000000'}
                    emissiveIntensity={armHl ? 0.85 : 0}
                  />
                </mesh>
                <mesh position={[0, 0.052, 0]}>
                  <cylinderGeometry args={[0.068, 0.068, 0.014, 20]} />
                  <meshStandardMaterial
                    color={armHl ? '#22d3ee' : '#94a3b8'}
                    metalness={0.9}
                    roughness={0.2}
                    emissive={armHl ? '#22d3ee' : '#000000'}
                    emissiveIntensity={armHl ? 0.85 : 0}
                  />
                </mesh>
                {/* Worm-Gear Slew Drive Motor + Encoder */}
                <mesh position={[-0.085, 0.036, 0.045]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.028, 0.028, 0.09, 14]} />
                  <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.35} />
                </mesh>
                {/* Shoulder Pillow-Block Turret Cheek Plates */}
                {[-0.048, 0.048].map((sz, si) => (
                  <mesh key={`turret-cheek-${si}`} position={[0, 0.095, sz]} castShadow>
                    <boxGeometry args={[0.11, 0.09, 0.012]} />
                    <meshStandardMaterial
                      color={armHl ? '#22d3ee' : gussetColor}
                      metalness={0.78}
                      roughness={0.35}
                      emissive={armHl ? '#22d3ee' : '#000000'}
                      emissiveIntensity={armHl ? 0.85 : 0}
                    />
                  </mesh>
                ))}
                {/* Shoulder Pivot Pin */}
                <mesh position={[0, 0.115, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.022, 0.022, 0.125, 16]} />
                  <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
                </mesh>

                {/* Boom Link (Welded #4 Rebar Space-Frame Boom articulated by armKinematics.shoulderDeg) */}
                <group position={[0, 0.115, 0]} rotation={[0, 0, shoulderRad]}>
                  {[
                    [-0.035, -0.032],
                    [0.035, -0.032],
                    [-0.035, 0.032],
                    [0.035, 0.032],
                  ].map(([bx, bz], bi) => (
                    <RebarStrut
                      key={`boom-chord-${bi}`}
                      start={[bx, 0, bz]}
                      end={[bx * 0.85, 0.34, bz * 0.85]}
                      radius={0.007}
                      color={armRebarColor}
                      emissive={armHl ? '#22d3ee' : '#000000'}
                      emissiveIntensity={armHl ? 0.85 : 0}
                    />
                  ))}
                  {/* Diagonal Boom Truss Lacing */}
                  <RebarStrut start={[-0.035, 0.04, 0.032]} end={[0.032, 0.18, 0.03]} radius={0.0055} color={armRebarColor} emissive={armHl ? '#22d3ee' : '#000000'} emissiveIntensity={armHl ? 0.85 : 0} />
                  <RebarStrut start={[0.032, 0.18, 0.03]} end={[-0.03, 0.32, 0.028]} radius={0.0055} color={armRebarColor} emissive={armHl ? '#22d3ee' : '#000000'} emissiveIntensity={armHl ? 0.85 : 0} />
                  <RebarStrut start={[0.035, 0.04, -0.032]} end={[-0.032, 0.18, -0.03]} radius={0.0055} color={armRebarColor} emissive={armHl ? '#22d3ee' : '#000000'} emissiveIntensity={armHl ? 0.85 : 0} />
                  <RebarStrut start={[-0.032, 0.18, -0.03]} end={[0.03, 0.32, -0.028]} radius={0.0055} color={armRebarColor} emissive={armHl ? '#22d3ee' : '#000000'} emissiveIntensity={armHl ? 0.85 : 0} />

                  {/* Boom Linear Actuator (24V/48V 3000N Feedback Cylinder) */}
                  <group position={[-0.075, 0.12, 0]} rotation={[0, 0, -0.18]}>
                    <mesh castShadow>
                      <cylinderGeometry args={[0.022, 0.022, 0.19, 14]} />
                      <meshStandardMaterial color="#111827" metalness={0.65} roughness={0.35} />
                    </mesh>
                    <mesh position={[0, 0.12, 0]}>
                      <cylinderGeometry args={[0.011, 0.011, 0.12, 12]} />
                      <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.16} />
                    </mesh>
                  </group>

                  {/* Elbow Pivot Joint & Gusset Drum */}
                  <group position={[0, 0.34, 0]}>
                    <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                      <cylinderGeometry args={[0.042, 0.042, 0.095, 18]} />
                      <meshStandardMaterial color="#334155" metalness={0.82} roughness={0.28} />
                    </mesh>
                    <mesh rotation={[Math.PI / 2, 0, 0]}>
                      <cylinderGeometry args={[0.022, 0.022, 0.105, 14]} />
                      <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
                    </mesh>

                    {/* Forearm Rebar-Truss Link articulated by armKinematics.elbowDeg */}
                    <group rotation={[0, 0, elbowRad]}>
                      {[
                        [-0.03, -0.026],
                        [0.03, -0.026],
                        [-0.03, 0.026],
                        [0.03, 0.026],
                      ].map(([fx, fz], fi) => (
                        <RebarStrut
                          key={`forearm-chord-${fi}`}
                          start={[fx, 0, fz]}
                          end={[fx * 0.72, 0.33, fz * 0.72]}
                          radius={0.0065}
                          color={armRebarColor}
                          emissive={armHl ? '#22d3ee' : '#000000'}
                          emissiveIntensity={armHl ? 0.85 : 0}
                        />
                      ))}
                      <RebarStrut start={[-0.028, 0.04, 0.024]} end={[0.024, 0.18, 0.022]} radius={0.005} color={armRebarColor} emissive={armHl ? '#22d3ee' : '#000000'} emissiveIntensity={armHl ? 0.85 : 0} />
                      <RebarStrut start={[0.024, 0.18, 0.022]} end={[-0.022, 0.31, 0.02]} radius={0.005} color={armRebarColor} emissive={armHl ? '#22d3ee' : '#000000'} emissiveIntensity={armHl ? 0.85 : 0} />
                      <RebarStrut start={[0.028, 0.04, -0.024]} end={[-0.024, 0.18, -0.022]} radius={0.005} color={armRebarColor} emissive={armHl ? '#22d3ee' : '#000000'} emissiveIntensity={armHl ? 0.85 : 0} />

                      {/* Dorsal Forearm Linear Actuator (1500N Feedback) */}
                      <group position={[-0.058, 0.12, 0]} rotation={[0, 0, -0.1]}>
                        <mesh castShadow>
                          <cylinderGeometry args={[0.018, 0.018, 0.17, 12]} />
                          <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
                        </mesh>
                        <mesh position={[0, 0.11, 0]}>
                          <cylinderGeometry args={[0.009, 0.009, 0.1, 10]} />
                          <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.16} />
                        </mesh>
                      </group>

                      {/* Wrist Joint, ISO 9409-1 Quick-Change Flange & Parallel Claw Gripper articulated by armKinematics.wristDeg */}
                      <group position={[0, 0.33, 0]} rotation={[0, 0, wristRad]}>
                        {/* Wrist housing */}
                        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                          <cylinderGeometry args={[0.032, 0.032, 0.068, 16]} />
                          <meshStandardMaterial color="#475569" metalness={0.82} roughness={0.28} />
                        </mesh>
                        {/* ISO 9409-1 Quick-Change Plate */}
                        <mesh position={[0, 0.045, 0]} castShadow>
                          <cylinderGeometry args={[0.044, 0.044, 0.022, 20]} />
                          <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.22} />
                        </mesh>
                        <mesh position={[0, 0.068, 0]}>
                          <boxGeometry args={[0.088, 0.028, 0.055]} />
                          <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
                        </mesh>
                        {/* Two-Jaw Rebar-Truss Parallel Claw Fingers */}
                        {[-1, 1].map((jaw) => (
                          <group key={`jaw-${jaw}`} position={[jaw * 0.038, 0.08, 0]}>
                            <RebarStrut
                              start={[0, 0, -0.014]}
                              end={[jaw * 0.022, 0.075, -0.01]}
                              radius={0.0055}
                              color={rebarColor}
                            />
                            <RebarStrut
                              start={[0, 0, 0.014]}
                              end={[jaw * 0.022, 0.075, 0.01]}
                              radius={0.0055}
                              color={rebarColor}
                            />
                            <RebarStrut
                              start={[jaw * 0.022, 0.075, -0.01]}
                              end={[-jaw * 0.014, 0.145, 0]}
                              radius={0.0055}
                              color={rebarColor}
                            />
                            <RebarStrut
                              start={[jaw * 0.022, 0.075, 0.01]}
                              end={[-jaw * 0.014, 0.145, 0]}
                              radius={0.0055}
                              color={rebarColor}
                            />
                          </group>
                        ))}
                      </group>
                    </group>
                  </group>
                </group>
              </group>

              {/* B. DORSAL OPEN-TOP FINNED AIR-COOLED PEM FUEL CELL STACK OR BATTERY PACK */}
              <group
                position={[-L * 0.14, 0.015, 0]}
                onClick={(e) => {
                  e.stopPropagation();
                  selectBomPart('RBT_H2_PEM_BAY', ['RBT_H2_PEM_BAY', 'RBT_48V_BATTERY']);
                  onPartClick?.('PAYLOAD');
                }}
              >
                {activePowertrain === 'H2_HYBRID' ? (
                  <group>
                    {/* Main PEM Stack End Manifold Plates */}
                    <mesh position={[0, 0.095, 0]} castShadow>
                      <boxGeometry args={[0.31, 0.155, 0.21]} />
                      <meshStandardMaterial
                        color={h2Hl ? '#22d3ee' : '#94a3b8'}
                        metalness={0.82}
                        roughness={0.28}
                        emissive={h2Hl ? '#22d3ee' : '#000000'}
                        emissiveIntensity={h2Hl ? 0.85 : 0}
                      />
                    </mesh>
                    {/* Iconic Air-Cooled Aluminum Fin Array */}
                    {Array.from({ length: 11 }).map((_, fi) => (
                      <mesh key={`fin-${fi}`} position={[-0.125 + fi * 0.025, 0.095, 0]} castShadow>
                        <boxGeometry args={[0.007, 0.168, 0.228]} />
                        <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.22} />
                      </mesh>
                    ))}
                    {/* Glowing Blue Status LED Strip on Stack Flank (matches reference photo!) */}
                    {[-0.04, 0, 0.04].map((lx, li) => (
                      <mesh key={`led-${li}`} position={[lx, 0.095, 0.116]}>
                        <boxGeometry args={[0.018, 0.018, 0.006]} />
                        <meshStandardMaterial
                          color={estopActive ? '#ef4444' : '#38bdf8'}
                          emissive={estopActive ? '#ef4444' : '#0ea5e9'}
                          emissiveIntensity={1.2}
                        />
                      </mesh>
                    ))}
                    {/* H2 Quick-Connect Manifold & Regulator Block */}
                    <mesh position={[0.17, 0.075, 0.055]} rotation={[0, 0, Math.PI / 2]}>
                      <cylinderGeometry args={[0.022, 0.022, 0.045, 12]} />
                      <meshStandardMaterial color="#0284c7" metalness={0.65} roughness={0.3} />
                    </mesh>
                    <mesh position={[0.17, 0.115, -0.05]} rotation={[0, 0, Math.PI / 2]}>
                      <cylinderGeometry args={[0.02, 0.02, 0.045, 12]} />
                      <meshStandardMaterial color="#dc2626" metalness={0.65} roughness={0.3} />
                    </mesh>
                    {/* Highest-Point Dorsal H2 Leak Sensor Probe */}
                    <group position={[0, 0.195, 0]}>
                      <mesh castShadow>
                        <cylinderGeometry args={[0.016, 0.02, 0.032, 14]} />
                        <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.3} />
                      </mesh>
                      <mesh position={[0, 0.02, 0]}>
                        <sphereGeometry args={[0.01, 10, 10]} />
                        <meshStandardMaterial
                          color={estopActive ? '#ef4444' : '#10b981'}
                          emissive={estopActive ? '#ef4444' : '#10b981'}
                          emissiveIntensity={0.95}
                        />
                      </mesh>
                    </group>
                    {/* 300-bar Type III/IV Carbon-Composite H2 Cylinder tucked on Rear Cradle */}
                    <mesh position={[-0.21, 0.07, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                      <cylinderGeometry args={[0.052, 0.052, 0.24, 18]} />
                      <meshStandardMaterial color="#111827" roughness={0.38} metalness={0.3} />
                    </mesh>
                  </group>
                ) : (
                  /* BATTERY_ONLY Mode: 48V 25Ah LiFePO4 Buffer Pack + H2 Drop-In Ready Cradle */
                  <group>
                    <mesh position={[0, 0.075, 0]} castShadow>
                      <boxGeometry args={[0.28, 0.12, 0.2]} />
                      <meshStandardMaterial color="#0f172a" metalness={0.45} roughness={0.42} />
                    </mesh>
                    <mesh position={[0, 0.08, 0.103]}>
                      <boxGeometry args={[0.18, 0.022, 0.006]} />
                      <meshStandardMaterial
                        color={estopActive ? '#ef4444' : '#22c55e'}
                        emissive={estopActive ? '#ef4444' : '#22c55e'}
                        emissiveIntensity={0.85}
                      />
                    </mesh>
                  </group>
                )}

                {/* SAFETY TRAP VISUALIZATION: Translucent Red Solid Roof Shroud when SOLID_ROOF_TRAP is active! */}
                {ventilationTrapActive && (
                  <group position={[0, 0.19, 0]}>
                    <mesh>
                      <boxGeometry args={[0.4, 0.022, 0.28]} />
                      <meshStandardMaterial
                        color="#dc2626"
                        emissive="#ef4444"
                        emissiveIntensity={0.45}
                        transparent
                        opacity={0.62}
                      />
                    </mesh>
                    {[-0.18, 0.18].map((sx) => (
                      <mesh key={`shroud-side-${sx}`} position={[sx, -0.085, 0]}>
                        <boxGeometry args={[0.016, 0.17, 0.28]} />
                        <meshStandardMaterial
                          color="#dc2626"
                          transparent
                          opacity={0.35}
                        />
                      </mesh>
                    ))}
                  </group>
                )}
              </group>
            </group>
          )}

          {config.payloadId === 'SIDEWALK_DELIVERY_POD' && (
            <group>
              <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
                <boxGeometry args={[L * 0.54, 0.3, isQuadruped ? W * 0.62 : W * 0.72]} />
                <meshStandardMaterial color={woodColor} roughness={0.72} />
              </mesh>
              <mesh position={[0, 0.32, 0]} castShadow>
                <boxGeometry args={[L * 0.56, 0.035, isQuadruped ? W * 0.64 : W * 0.74]} />
                <meshStandardMaterial color={payload.accentColor} roughness={0.35} metalness={0.3} />
              </mesh>
            </group>
          )}

          {config.payloadId === 'NEAR_SELF_CARE_KIOSK' && (
            <group>
              <mesh position={[0, 0.28, 0]} castShadow>
                <boxGeometry args={[0.24, 0.54, 0.28]} />
                <meshStandardMaterial color="#f1f5f9" roughness={0.35} />
              </mesh>
              <mesh position={[0.125, 0.36, 0]}>
                <boxGeometry args={[0.012, 0.24, 0.22]} />
                <meshStandardMaterial color="#0ea5e9" emissive="#38bdf8" emissiveIntensity={0.45} />
              </mesh>
              <mesh position={[0.13, 0.51, 0]} rotation={[0, Math.PI / 2, 0]}>
                <torusGeometry args={[0.045, 0.01, 12, 24]} />
                <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={0.65} />
              </mesh>
            </group>
          )}

          {config.payloadId === 'COBOT_6DOF_ARM' && (
            <group>
              <mesh position={[0, 0.06, 0]} castShadow>
                <cylinderGeometry args={[0.1, 0.12, 0.12, 20]} />
                <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.3} />
              </mesh>
              <group position={[0, 0.12, 0]} rotation={[0, 0, -0.35]}>
                <mesh position={[0, 0.17, 0]} castShadow>
                  <cylinderGeometry args={[0.042, 0.048, 0.34, 16]} />
                  <meshStandardMaterial color="#e2e8f0" metalness={0.4} roughness={0.35} />
                </mesh>
                <mesh position={[0, 0.34, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.052, 0.052, 0.09, 16]} />
                  <meshStandardMaterial color="#a855f7" metalness={0.5} roughness={0.3} />
                </mesh>
                <group position={[0, 0.34, 0]} rotation={[0, 0, 1.05]}>
                  <mesh position={[0, 0.15, 0]} castShadow>
                    <cylinderGeometry args={[0.032, 0.038, 0.3, 14]} />
                    <meshStandardMaterial color="#e2e8f0" metalness={0.4} roughness={0.35} />
                  </mesh>
                  <mesh position={[0, 0.31, 0]}>
                    <boxGeometry args={[0.08, 0.05, 0.05]} />
                    <meshStandardMaterial color="#1e293b" />
                  </mesh>
                  <mesh position={[-0.035, 0.36, 0]}>
                    <boxGeometry args={[0.012, 0.07, 0.025]} />
                    <meshStandardMaterial color="#f59e0b" />
                  </mesh>
                  <mesh position={[0.035, 0.36, 0]}>
                    <boxGeometry args={[0.012, 0.07, 0.025]} />
                    <meshStandardMaterial color="#f59e0b" />
                  </mesh>
                </group>
              </group>
            </group>
          )}

          {config.payloadId === 'PERMACULTURE_AGRI_RIG' && (
            <group>
              {[-0.18, 0.18].map((gx) => (
                <mesh key={`g-${gx}`} position={[gx, 0.22, 0]} castShadow>
                  <boxGeometry args={[0.035, 0.44, 0.035]} />
                  <meshStandardMaterial color="#10b981" metalness={0.5} roughness={0.35} />
                </mesh>
              ))}
              <mesh position={[0, 0.44, 0]} castShadow>
                <boxGeometry args={[0.42, 0.04, 0.05]} />
                <meshStandardMaterial color="#10b981" metalness={0.5} roughness={0.35} />
              </mesh>
              <mesh position={[0, 0.12, 0]} castShadow>
                <cylinderGeometry args={[0.11, 0.11, 0.22, 18]} />
                <meshStandardMaterial color="#38bdf8" transparent opacity={0.75} roughness={0.2} />
              </mesh>
            </group>
          )}

          {config.payloadId === 'CLEANUP_SWEEPER_UVC' && (
            <group>
              <mesh position={[-0.04, 0.13, 0]} castShadow>
                <boxGeometry args={[0.38, 0.24, 0.38]} />
                <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.4} />
              </mesh>
              <mesh position={[0.24, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.028, 0.028, 0.44, 16]} />
                <meshStandardMaterial color="#c084fc" emissive="#a855f7" emissiveIntensity={0.85} />
              </mesh>
            </group>
          )}
        </group>
      )}

      {/* ================================================================ */}
      {/* 7. ANIMATED 48V + 50 OHM PRECHARGE -> VESC -> 60 OHM CAN-FD ->   */}
      {/*    STM32 SAFETY LOOP -> HIGHEST-POINT H2 SENSOR WIRING HARNESS   */}
      {/* ================================================================ */}
      {showHarness && (
        <WiringHarnessSpline
          L={L}
          W={W}
          deckY={deckY}
          isRebarQuadruped={isRebarQuadruped}
          isQuadruped={isQuadruped}
          highlighted={batteryHl || h2Hl}
          onSelect={() => {
            selectBomPart('HW_8AWG_HARNESS', [
              'RBT_48V_BATTERY',
              'RBT_STM32_SAFETY',
              'HW_ANL_MIDI_FUSES',
            ]);
            onPartClick?.('BATTERY');
          }}
        />
      )}
    </group>
  );
}
