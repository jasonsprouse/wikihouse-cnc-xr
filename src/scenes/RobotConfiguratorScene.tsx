import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Grid, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { getRobotConfiguratorInstructorGuidance } from '../domain/instructor/npcGuide';
import { CHASSIS_MATERIALS, ROBOT_BASES, ROBOT_PAYLOADS } from '../domain/robotics/robotCatalog';
import { useAppStore } from '../state/useAppStore';
import { CanvasLabelSprite } from './CanvasSign';
import { InstructorNpc } from './InstructorNpc';
import { ProjectCircuitBoard3D } from './ProjectCircuitBoard3D';
import { ModularRobotMesh } from './robotics/ModularRobotMesh';

function RobotTurntableContent() {
  const robotFleet = useAppStore((s) => s.robotFleet);
  const robotBom = useAppStore((s) => s.robotBom);
  const explodedFactor = useAppStore((s) => s.robotExplodedFactor);
  const cutListScope = useAppStore((s) => s.cutListScope);
  const showInstructorNpc = useAppStore((s) => s.showInstructorNpc);

  const spinRef = useRef<THREE.Group>(null);
  const animRef = useRef(0);

  const unit = robotFleet.activeUnit;
  const base = ROBOT_BASES[unit.baseId];
  const payload = ROBOT_PAYLOADS[unit.payloadId];
  const mat = CHASSIS_MATERIALS[unit.chassisMaterial];

  const guidance = useMemo(
    () =>
      getRobotConfiguratorInstructorGuidance({
        robotFleet,
        robotBom,
        explodedFactor,
        cutListScope,
      }),
    [robotFleet, robotBom, explodedFactor, cutListScope]
  );

  useFrame((_, delta) => {
    animRef.current += Math.min(delta, 0.05);
    if (spinRef.current) {
      spinRef.current.rotation.y += Math.min(delta, 0.05) * 0.22;
    }
  });

  return (
    <group>
      {/* Concrete Microfactory Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[18, 18]} />
        <meshStandardMaterial color="#0b1120" roughness={0.92} />
      </mesh>
      <Grid
        args={[14, 14]}
        cellSize={0.5}
        cellThickness={0.5}
        cellColor="#1e293b"
        sectionSize={2}
        sectionThickness={1}
        sectionColor="#334155"
        position={[0, 0.004, 0]}
      />

      {/* Machined Rotary Showcase Plinth */}
      <mesh position={[0, 0.04, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.15, 1.24, 0.08, 40]} />
        <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.085, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.04, 1.12, 48]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.45} />
      </mesh>

      {/* Live Rotating 3D Modular Robot Assembly */}
      <group ref={spinRef} position={[0, 0.085, 0]}>
        <ModularRobotMesh
          config={unit}
          explodedFactor={explodedFactor}
          scale={1.35}
        />
      </group>

      {/* Pure CanvasTexture Fabrication-Origin Callouts (WebXR Safe, Zero <Html>) */}
      <CanvasLabelSprite
        text={`${base.name.toUpperCase()} · ${mat.shortLabel.toUpperCase()}`}
        position={[0, 1.82 + explodedFactor * 0.45, 0]}
        scale={[2.65, 0.42, 1]}
        bg="#0f172a"
        border="#f59e0b"
        color="#fde68a"
      />
      <CanvasLabelSprite
        text={`PAYLOAD: ${payload.name.toUpperCase()}`}
        position={[0, 1.44 + explodedFactor * 0.45, 0]}
        scale={[2.25, 0.34, 1]}
        bg="#082f49"
        border="#38bdf8"
        color="#bae6fd"
      />
      {explodedFactor > 0.15 && (
        <>
          <CanvasLabelSprite
            text="WOOD CNC (18MM PLY DECK/LIMBS)"
            position={[-1.45, 0.85 + explodedFactor * 0.2, 0.3]}
            scale={[2.1, 0.34, 1]}
            bg="#451a03"
            border="#f59e0b"
            color="#fef3c7"
          />
          <CanvasLabelSprite
            text="FIBER/CO2 LASER (ISO PLATE + LIDAR)"
            position={[1.55, 1.1 + explodedFactor * 0.32, 0.2]}
            scale={[2.25, 0.34, 1]}
            bg="#083344"
            border="#06b6d4"
            color="#cffafe"
          />
          <CanvasLabelSprite
            text="MACHINING (4140 AXLES + H7 HUBS)"
            position={[-1.45, 0.35, -0.3]}
            scale={[2.1, 0.34, 1]}
            bg="#2e1065"
            border="#a855f7"
            color="#f3e8ff"
          />
        </>
      )}

      {/* FORGE-01 Procedural Instructor NPC */}
      <InstructorNpc
        guidance={guidance}
        position={[1.95, 0, -0.65]}
        rotation={[0, -0.78, 0]}
        scale={1.08}
        boardOffset={[0, 2.28, 0]}
        visible={showInstructorNpc}
      />

      {/* Live Modular Robot Project Circuit & Completion % Board */}
      <ProjectCircuitBoard3D
        position={[-2.15, 1.48, -0.82]}
        rotation={[0, 0.56, 0]}
        scale={0.86}
        defaultScope="ROBOT"
      />
    </group>
  );
}

function supportsWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

export function RobotConfiguratorScene() {
  if (!supportsWebGL()) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-950 font-mono text-xs text-slate-400">
        WebGL is unavailable in this browser context. Use the Diagrams or Docs tabs to inspect specs.
      </div>
    );
  }
  return (
    <div className="relative h-full w-full bg-slate-950">
      <Canvas
        shadows
        camera={{ position: [1.85, 2.05, 4.25], fov: 46, near: 0.05, far: 80 }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault(), false);
        }}
      >
        <color attach="background" args={['#080d17']} />
        <fog attach="fog" args={['#080d17', 10, 28]} />
        <ambientLight intensity={0.58} />
        <hemisphereLight args={['#f8fafc', '#0f172a', 0.72]} />
        <directionalLight
          position={[4, 7, 5]}
          intensity={1.55}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
        />
        <pointLight position={[-2.5, 2.4, 1.8]} intensity={1.1} color="#fde68a" />
        <pointLight position={[2.2, 2.2, -1.6]} intensity={0.95} color="#38bdf8" />
        <RobotTurntableContent />
        <OrbitControls makeDefault maxPolarAngle={Math.PI / 2 - 0.04} minDistance={1.4} maxDistance={9.5} target={[0.55, 0.92, -0.15]} />
      </Canvas>
    </div>
  );
}
