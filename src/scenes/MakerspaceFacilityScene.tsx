import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { Grid, OrbitControls } from '@react-three/drei';
import { useAppStore } from '../state/useAppStore';
import { CanvasLabelSprite } from './CanvasSign';
import { InstructorNpc } from './InstructorNpc';
import { ProjectCircuitBoard3D } from './ProjectCircuitBoard3D';
import { getFacilityInstructorGuidance } from '../domain/instructor/npcGuide';
import type { FabricationBayId } from '../domain/makerspace/types';

export function MakerspaceFacilityInterior({
  onSelectBay,
}: {
  onSelectBay?: (bay: FabricationBayId) => void;
}) {
  const facilityConfig = useAppStore((s) => s.facilityConfig);
  const bom = useAppStore((s) => s.fabrication.facilityBom);

  const W = facilityConfig.floorWidthM;
  const D = facilityConfig.floorDepthM;

  const woodBay = facilityConfig.bays.find((b) => b.bayId === 'WOOD_CNC');
  const weldBay = facilityConfig.bays.find((b) => b.bayId === 'WELDING');

  const dustConflict = !facilityConfig.separateDustAndSparkDucts;

  return (
    <group>
      {/* Concrete Makerspace Slab */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[W + 1, D + 1]} />
        <meshStandardMaterial color="#111827" roughness={0.92} />
      </mesh>
      <Grid
        args={[W, D]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#1e293b"
        sectionSize={4}
        sectionThickness={1}
        sectionColor="#334155"
        position={[0, 0.006, 0]}
      />

      {/* WikiHouse Timber Portal Perimeter Curb Walls */}
      <mesh position={[0, 0.35, -D / 2]} castShadow>
        <boxGeometry args={[W, 0.7, 0.25]} />
        <meshStandardMaterial color="#334155" roughness={0.8} />
      </mesh>
      <mesh position={[-W / 2, 0.35, 0]} castShadow>
        <boxGeometry args={[0.25, 0.7, D]} />
        <meshStandardMaterial color="#334155" roughness={0.8} />
      </mesh>
      <mesh position={[W / 2, 0.35, 0]} castShadow>
        <boxGeometry args={[0.25, 0.7, D]} />
        <meshStandardMaterial color="#334155" roughness={0.8} />
      </mesh>

      {/* 2-Hour Fire-Rated Hot-Work Partition Wall (Separates Combustible Wood from Sparks) */}
      {facilityConfig.fireRatedHotWorkWall && (
        <group position={[0.2, 1.5, -0.4]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.22, 3.0, D * 0.85]} />
            <meshStandardMaterial color="#475569" roughness={0.65} />
          </mesh>
          {/* Red Fire-Barrier Stripe */}
          <mesh position={[-0.12, 0.6, 0]}>
            <boxGeometry args={[0.02, 0.14, D * 0.82]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.35} />
          </mesh>
          <CanvasLabelSprite
            text="2-HR FIREWALL (NFPA 51B)"
            position={[0, 2.0, 0]}
            scale={[4.2, 0.85, 1]}
            bg="#064e3b"
            border="#10b981"
            color="#a7f3d0"
          />
        </group>
      )}

      {/* Independent Overhead Dust vs Spark Extraction Ductwork */}
      <group position={[0, 3.55, 0]}>
        {/* Wood Bay Cyclone Duct (West) */}
        <mesh position={[-W * 0.28, 0, -1.8]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.18, 0.18, W * 0.42, 16]} />
          <meshStandardMaterial
            color={dustConflict ? '#ef4444' : '#f59e0b'}
            metalness={0.6}
            roughness={0.3}
            emissive={dustConflict ? '#ef4444' : '#000000'}
            emissiveIntensity={dustConflict ? 0.5 : 0}
          />
        </mesh>
        {/* Metal / Welding Spark-Arresting Exhaust Duct (East) */}
        <mesh position={[W * 0.28, 0, -1.8]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.16, 0.16, W * 0.42, 16]} />
          <meshStandardMaterial
            color={dustConflict ? '#ef4444' : '#38bdf8'}
            metalness={0.6}
            roughness={0.3}
            emissive={dustConflict ? '#ef4444' : '#000000'}
            emissiveIntensity={dustConflict ? 0.5 : 0}
          />
        </mesh>
        {/* Dangerous Shared Crossover Pipe when separateDustAndSparkDucts is OFF */}
        {dustConflict && (
          <mesh position={[0, 0, -1.8]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.17, 0.17, 4.2, 16]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.85} />
          </mesh>
        )}
      </group>

      {/* Visual Spark-Separation Line between Wood CNC & Welding */}
      {woodBay && weldBay && (
        <group position={[(woodBay.xM + weldBay.xM) / 2, 0.12, (woodBay.zM + weldBay.zM) / 2]}>
          <mesh>
            <boxGeometry
              args={[Math.abs(weldBay.xM - woodBay.xM), 0.05, 0.08]}
            />
            <meshStandardMaterial
              color={bom.hotWorkCompliant ? '#10b981' : '#ef4444'}
              emissive={bom.hotWorkCompliant ? '#10b981' : '#ef4444'}
              emissiveIntensity={0.6}
            />
          </mesh>
          <CanvasLabelSprite
            text={`WOOD↔WELD: ${bom.woodToWeldSeparationM}m ${bom.hotWorkCompliant ? 'SAFE' : 'VIOLATION!'}`}
            position={[0, 0.9, 0]}
            scale={[4.2, 0.85, 1]}
            bg={bom.hotWorkCompliant ? '#022c22' : '#450a0a'}
            border={bom.hotWorkCompliant ? '#10b981' : '#ef4444'}
            color={bom.hotWorkCompliant ? '#6ee7b7' : '#fecaca'}
          />
        </group>
      )}

      {/* 4 Fabrication Bays with Authentic Machine Silhouettes */}
      {facilityConfig.bays.map((bay) => (
        <group
          key={bay.bayId}
          position={[bay.xM, 0, bay.zM]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectBay?.(bay.bayId);
          }}
        >
          {/* Painted Floor Safety Zone Pad */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
            <planeGeometry args={[bay.widthM, bay.depthM]} />
            <meshStandardMaterial color={bay.color} transparent opacity={0.14} />
          </mesh>
          {/* Hazard Zone Border Frame */}
          <mesh position={[0, 0.03, bay.depthM / 2]}>
            <boxGeometry args={[bay.widthM, 0.02, 0.08]} />
            <meshBasicMaterial color={bay.color} />
          </mesh>
          <mesh position={[0, 0.03, -bay.depthM / 2]}>
            <boxGeometry args={[bay.widthM, 0.02, 0.08]} />
            <meshBasicMaterial color={bay.color} />
          </mesh>

          {/* Machine Silhouettes per Bay */}
          {bay.bayId === 'WOOD_CNC' && (
            <group>
              <mesh position={[0, 0.45, 0]} castShadow>
                <boxGeometry args={[2.8, 0.9, 1.6]} />
                <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.93, 0]}>
                <boxGeometry args={[2.44, 0.04, 1.22]} />
                <meshStandardMaterial color="#d7b27c" roughness={0.8} />
              </mesh>
              <mesh position={[-0.7, 1.25, 0]} castShadow>
                <boxGeometry args={[0.2, 0.75, 1.75]} />
                <meshStandardMaterial color="#f59e0b" metalness={0.4} roughness={0.4} />
              </mesh>
              {/* Wood Dust Cyclone Silo */}
              <mesh position={[-3.0, 1.4, -2.0]} castShadow>
                <cylinderGeometry args={[0.55, 0.25, 2.8, 20]} />
                <meshStandardMaterial color="#d97706" metalness={0.5} roughness={0.4} />
              </mesh>
            </group>
          )}

          {bay.bayId === 'LASER' && (
            <group>
              {/* Enclosed 3kW Fiber Laser */}
              <mesh position={[-0.8, 0.85, 0]} castShadow>
                <boxGeometry args={[3.1, 1.7, 1.8]} />
                <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.35} />
              </mesh>
              <mesh position={[-0.8, 1.05, 0.92]}>
                <boxGeometry args={[2.1, 0.65, 0.05]} />
                <meshStandardMaterial color="#06b6d4" emissive="#06b6d4" emissiveIntensity={0.35} transparent opacity={0.65} />
              </mesh>
              {/* 150W CO2 Laser */}
              <mesh position={[1.8, 0.55, 0]} castShadow>
                <boxGeometry args={[1.4, 1.1, 1.1]} />
                <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.4} />
              </mesh>
            </group>
          )}

          {bay.bayId === 'WELDING' && (
            <group>
              {/* Steel Welding Table */}
              <mesh position={[0, 0.45, 0]} castShadow>
                <boxGeometry args={[2.2, 0.9, 1.2]} />
                <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.3} />
              </mesh>
              {/* Twin Argon/CO2 Cylinders */}
              <mesh position={[2.2, 0.85, -1.6]} castShadow>
                <cylinderGeometry args={[0.14, 0.14, 1.65, 16]} />
                <meshStandardMaterial color="#15803d" metalness={0.4} roughness={0.4} />
              </mesh>
              <mesh position={[2.55, 0.85, -1.6]} castShadow>
                <cylinderGeometry args={[0.14, 0.14, 1.65, 16]} />
                <meshStandardMaterial color="#15803d" metalness={0.4} roughness={0.4} />
              </mesh>
              {/* Translucent Red Welding Spark Curtain */}
              <mesh position={[-bay.widthM / 2 + 0.15, 1.15, 0]}>
                <boxGeometry args={[0.04, 2.3, bay.depthM * 0.78]} />
                <meshStandardMaterial color="#dc2626" transparent opacity={0.35} />
              </mesh>
            </group>
          )}

          {bay.bayId === 'MACHINING' && (
            <group>
              {/* 3-Axis VMC CNC Mill */}
              <mesh position={[-1.2, 1.1, 0]} castShadow>
                <boxGeometry args={[2.1, 2.2, 1.8]} />
                <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.35} />
              </mesh>
              <mesh position={[-1.2, 1.2, 0.92]}>
                <boxGeometry args={[1.2, 0.9, 0.05]} />
                <meshStandardMaterial color="#a855f7" transparent opacity={0.4} />
              </mesh>
              {/* Precision Engine Lathe */}
              <mesh position={[1.7, 0.65, 0]} castShadow>
                <boxGeometry args={[2.2, 1.3, 0.9]} />
                <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
              </mesh>
            </group>
          )}

          {bay.bayId === 'ROBOT_ASSEMBLY' && (
            <group>
              {/* ESD Robot Assembly Workbench + Green Mat + Robot Prototype */}
              <mesh position={[0, 0.45, 0]} castShadow>
                <boxGeometry args={[2.1, 0.9, 1.1]} />
                <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.92, 0]}>
                <boxGeometry args={[1.85, 0.03, 0.92]} />
                <meshStandardMaterial color="#10b981" roughness={0.75} />
              </mesh>
              <mesh position={[0, 1.18, 0]} castShadow>
                <boxGeometry args={[0.72, 0.32, 0.48]} />
                <meshStandardMaterial color="#d9b98b" roughness={0.75} />
              </mesh>
            </group>
          )}

          {bay.bayId === 'ROBOT_TESTING' && (
            <group>
              {/* ISO 3691-4 Safety Light-Curtain Arena + Concentric LiDAR Ring */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
                <ringGeometry args={[0.7, 1.05, 32]} />
                <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.45} transparent opacity={0.55} />
              </mesh>
              <mesh position={[0, 0.32, 0]} castShadow>
                <boxGeometry args={[0.68, 0.36, 0.46]} />
                <meshStandardMaterial color="#d9b98b" roughness={0.75} />
              </mesh>
              {[
                [-1.4, 0.75, -1.4],
                [1.4, 0.75, -1.4],
                [-1.4, 0.75, 1.4],
                [1.4, 0.75, 1.4],
              ].map((p, i) => (
                <mesh key={`tc-p-${i}`} position={p as [number, number, number]}>
                  <boxGeometry args={[0.1, 1.5, 0.1]} />
                  <meshStandardMaterial color="#facc15" />
                </mesh>
              ))}
            </group>
          )}

          <CanvasLabelSprite
            text={bay.name}
            position={[0, 2.55, 0]}
            scale={[4.2, 0.8, 1]}
            bg="#020617"
            border={bay.color}
            color="#f8fafc"
            onClick={() => onSelectBay?.(bay.bayId)}
          />
        </group>
      ))}
    </group>
  );
}

export function MakerspaceFacilityScene() {
  const openBayInXrLab = useAppStore((s) => s.openBayInXrLab);
  const facilityConfig = useAppStore((s) => s.facilityConfig);
  const bom = useAppStore((s) => s.fabrication.facilityBom);
  const showInstructorNpc = useAppStore((s) => s.showInstructorNpc);

  const npcGuidance = useMemo(
    () => getFacilityInstructorGuidance({ facilityConfig, bom }),
    [facilityConfig, bom]
  );

  return (
    <div className="relative h-full w-full bg-slate-950">
      <Canvas shadows camera={{ position: [0, 17, 19], fov: 44, near: 0.1, far: 140 }}>
        <color attach="background" args={['#080d17']} />
        <hemisphereLight args={['#e2e8f0', '#0f172a', 0.8]} />
        <directionalLight position={[12, 24, 14]} intensity={1.6} castShadow />
        <directionalLight position={[-14, 12, -10]} intensity={0.5} color="#38bdf8" />

        <MakerspaceFacilityInterior onSelectBay={(bay) => openBayInXrLab(bay)} />
        <InstructorNpc
          guidance={npcGuidance}
          position={[0, 0, 6.45]}
          rotation={[0, 0, 0]}
          scale={1.85}
          boardOffset={[0, 2.35, 0]}
          visible={showInstructorNpc}
        />
        <ProjectCircuitBoard3D
          position={[-7.0, 2.75, 5.8]}
          rotation={[0, 0.45, 0]}
          scale={2.1}
          defaultScope="COMBINED"
        />
        <OrbitControls makeDefault maxPolarAngle={Math.PI / 2 - 0.05} minDistance={8} maxDistance={40} />
      </Canvas>

      <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-950/90 px-3 py-2 font-mono text-[11px] text-slate-300 backdrop-blur">
        <span className="text-amber-400">6-BAY ROBOT MICROFACTORY</span>
        <span className="text-slate-600">|</span>
        <span>Click any fabrication, ESD assembly, or ISO test bay to launch its WebXR Certification Station</span>
      </div>
    </div>
  );
}
