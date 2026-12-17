import { Suspense, lazy, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useAppStore } from '../state/useAppStore';
import { InstructorNpc } from './InstructorNpc';
import { ProjectCircuitBoard3D } from './ProjectCircuitBoard3D';
import { getFacilityInstructorGuidance } from '../domain/instructor/npcGuide';

const MakerspaceFacilityInterior = lazy(() =>
  import('./workshop/MakerspaceFacilityInterior').then((m) => ({
    default: m.MakerspaceFacilityInterior,
  }))
);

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

        <Suspense fallback={null}>
          <MakerspaceFacilityInterior onSelectBay={(bay) => openBayInXrLab(bay)} />
        </Suspense>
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
