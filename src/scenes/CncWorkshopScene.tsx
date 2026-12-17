import { Suspense, lazy, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { XR, XROrigin } from '@react-three/xr';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { BAY_PROBE_TARGETS } from '../domain/certification/inspectionTools';
import {
  countBayCriticalFaults,
  getZoningInstructorGuidance,
} from '../domain/instructor/npcGuide';
import type { CertificationBayId } from '../domain/tracks/trackRegistry';
import { useAppStore } from '../state/useAppStore';
import { XR_STATION_ANCHORS, type XrStationAnchor, xrStore } from '../xr/xrStore';
import { InstructorNpc } from './InstructorNpc';
import { VrSpatialCircuitBoard } from './ProjectCircuitBoard3D';
import { InspectionToolKit } from './workshop/InspectionToolKit';
import { StepHighlightHalo } from './workshop/StepHighlightHalo';
import { WorkshopEnvironment } from './workshop/WorkshopEnvironment';

const MakerspaceFacilityInterior = lazy(() =>
  import('./workshop/MakerspaceFacilityInterior').then((m) => ({
    default: m.MakerspaceFacilityInterior,
  }))
);
const CNCRouterRig = lazy(() =>
  import('./workshop/CNCRouterRig').then((m) => ({ default: m.CNCRouterRig }))
);
const WeldingBayRig = lazy(() =>
  import('./workshop/WeldingBayRig').then((m) => ({ default: m.WeldingBayRig }))
);
const LaserBayRig = lazy(() =>
  import('./workshop/LaserBayRig').then((m) => ({ default: m.LaserBayRig }))
);
const MachiningBayRig = lazy(() =>
  import('./workshop/MachiningBayRig').then((m) => ({ default: m.MachiningBayRig }))
);
const RobotAssemblyBayRig = lazy(() =>
  import('./workshop/RobotAssemblyBayRig').then((m) => ({ default: m.RobotAssemblyBayRig }))
);
const RobotTestCellRig = lazy(() =>
  import('./workshop/RobotTestCellRig').then((m) => ({ default: m.RobotTestCellRig }))
);
const RebarH2ArmBayRig = lazy(() =>
  import('./workshop/RebarH2ArmBayRig').then((m) => ({ default: m.RebarH2ArmBayRig }))
);
const HouseRaisingBayRig = lazy(() =>
  import('./workshop/HouseRaisingBayRig').then((m) => ({ default: m.HouseRaisingBayRig }))
);

interface AnchorCameraPose {
  originPos: [number, number, number];
  cameraPos: [number, number, number];
  target: [number, number, number];
}

const BAY_CAMERA_TARGETS: Record<
  CertificationBayId,
  Record<XrStationAnchor, AnchorCameraPose>
> = {
  ZONING_SAFETY: {
    OPERATOR: { originPos: [0, 0, 11], cameraPos: [0, 14, 17], target: [0, 0.5, 0] },
    VACUUM: { originPos: [-6, 0, 6], cameraPos: [-8.5, 6.5, 8.5], target: [-4, 1.0, 0] },
    SPOILBOARD: { originPos: [0, 0, 7.5], cameraPos: [0, 8.0, 9.5], target: [0, 1.2, 2.0] },
    OVERVIEW: { originPos: [8, 0, 10], cameraPos: [12, 13, 15], target: [0, 0.5, 0] },
  },
  WOOD_CNC: XR_STATION_ANCHORS,
  WELDING: XR_STATION_ANCHORS,
  LASER: XR_STATION_ANCHORS,
  MACHINING: XR_STATION_ANCHORS,
  ROBOT_ASSEMBLY: {
    OPERATOR: { originPos: [-1.9, 0, 2.6], cameraPos: [-1.9, 2.25, 3.55], target: [0.42, 1.28, -0.25] },
    VACUUM: { originPos: [-2.0, 0, 1.1], cameraPos: [-2.15, 1.85, 1.35], target: [-0.8, 1.05, -0.3] },
    SPOILBOARD: { originPos: [0.15, 0, 1.75], cameraPos: [0.25, 2.35, 2.05], target: [0, 1.1, 0] },
    OVERVIEW: { originPos: [2.4, 0, 2.8], cameraPos: [2.8, 2.6, 3.4], target: [0.35, 1.15, -0.2] },
  },
  ROBOT_TESTING: {
    OPERATOR: { originPos: [-2.6, 0, 4.2], cameraPos: [-2.6, 3.55, 5.45], target: [0.35, 1.1, -0.25] },
    VACUUM: { originPos: [-3.0, 0, 2.9], cameraPos: [-3.4, 2.35, 3.4], target: [-1.6, 1.1, 1.1] },
    SPOILBOARD: { originPos: [0, 0, 3.1], cameraPos: [0, 3.2, 3.6], target: [0, 0.75, 0] },
    OVERVIEW: { originPos: [3.4, 0, 4.2], cameraPos: [4.1, 3.85, 5.1], target: [0.3, 1.0, -0.2] },
  },
  REBAR_H2_ARM: {
    OPERATOR: { originPos: [-2.1, 0, 2.85], cameraPos: [-2.25, 2.45, 3.85], target: [0.28, 1.22, -0.15] },
    VACUUM: { originPos: [-2.75, 0, 1.55], cameraPos: [-3.1, 1.95, 1.85], target: [-1.35, 1.05, 0.25] },
    SPOILBOARD: { originPos: [0.2, 0, 2.0], cameraPos: [0.35, 2.25, 2.35], target: [0, 1.15, 0] },
    OVERVIEW: { originPos: [2.7, 0, 3.1], cameraPos: [3.1, 2.75, 3.7], target: [0.25, 1.15, -0.2] },
  },
  HOUSE_RAISING: {
    OPERATOR: { originPos: [-2.6, 0, 3.6], cameraPos: [-2.9, 2.8, 4.3], target: [0, 1.05, 0] },
    VACUUM: { originPos: [-2.2, 0, 1.8], cameraPos: [-2.4, 1.9, 2.2], target: [0, 0.45, 0] },
    SPOILBOARD: { originPos: [0, 0, 3.2], cameraPos: [0.2, 3.2, 3.8], target: [0, 0.9, 0] },
    OVERVIEW: { originPos: [3.2, 0, 4.0], cameraPos: [3.8, 3.4, 4.8], target: [0, 1.1, 0] },
  },
};

function TimedDrillTicker() {
  const activeStation = useAppStore((s) => s.activeCertificationStation);
  const tickTimedDrill = useAppStore((s) => s.tickTimedDrill);

  useFrame((_, dt) => {
    // InspectionToolKit drives tickTimedDrill whenever probe targets exist for activeStation.
    // Guard here prevents 2x speed while guaranteeing fallback ticking if targets are empty.
    const hasTargets = (BAY_PROBE_TARGETS[activeStation]?.length ?? 0) > 0;
    if (hasTargets) return;
    const drill = useAppStore.getState().timedFaultDrills;
    if (drill.active && drill.outcome === 'PENDING') {
      tickTimedDrill(Math.min(0.05, dt));
    }
  });

  return null;
}

function CameraAnchorRig() {
  const xrAnchor = useAppStore((s) => s.xrAnchor);
  const activeStation = useAppStore((s) => s.activeCertificationStation);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();

  useEffect(() => {
    const bayTargets = BAY_CAMERA_TARGETS[activeStation] ?? XR_STATION_ANCHORS;
    const preset = bayTargets[xrAnchor] ?? XR_STATION_ANCHORS[xrAnchor];
    camera.position.set(...preset.cameraPos);
    if (controlsRef.current) {
      controlsRef.current.target.set(...preset.target);
      controlsRef.current.update();
    }
  }, [xrAnchor, activeStation, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      maxPolarAngle={Math.PI / 2 - 0.04}
      minDistance={0.9}
      maxDistance={
        activeStation === 'ZONING_SAFETY'
          ? 38
          : activeStation === 'ROBOT_TESTING' || activeStation === 'HOUSE_RAISING'
            ? 16
            : 11
      }
    />
  );
}

export function CncWorkshopScene() {
  const xrAnchor = useAppStore((s) => s.xrAnchor);
  const activeStation = useAppStore((s) => s.activeCertificationStation);
  const setActiveCertificationStation = useAppStore((s) => s.setActiveCertificationStation);
  const zoningCert = useAppStore((s) => s.zoningCert);
  const facilityBom = useAppStore((s) => s.fabrication.facilityBom);
  const auditLog = useAppStore((s) => s.auditLog);
  const showInstructorNpc = useAppStore((s) => s.showInstructorNpc);

  const bayTargets = BAY_CAMERA_TARGETS[activeStation] ?? XR_STATION_ANCHORS;
  const originPos = (bayTargets[xrAnchor] ?? XR_STATION_ANCHORS[xrAnchor]).originPos;

  const zoningGuidance = useMemo(
    () =>
      getZoningInstructorGuidance({
        zoningCert,
        facilityBom,
        criticalFaults: countBayCriticalFaults(auditLog, 'ZONING_SAFETY'),
      }),
    [zoningCert, facilityBom, auditLog]
  );

  const circuitBayId = activeStation === 'HOUSE_RAISING' ? 'WOOD_CNC' : activeStation;

  return (
    <div className="relative h-full w-full bg-slate-950">
      <Canvas shadows camera={{ position: [-2.1, 1.75, 2.3], fov: 48, near: 0.05, far: 100 }}>
        <XR store={xrStore}>
          <color attach="background" args={['#080d17']} />
          <fog
            attach="fog"
            args={[
              '#080d17',
              activeStation === 'ZONING_SAFETY' ? 28 : 10,
              activeStation === 'ZONING_SAFETY' ? 68 : 28,
            ]}
          />

          <ambientLight intensity={0.48} />
          <hemisphereLight args={['#e2e8f0', '#0f172a', 0.7]} />
          <directionalLight
            position={[4, 8, 5]}
            intensity={1.5}
            castShadow
            shadow-mapSize-width={2048}
            shadow-mapSize-height={2048}
          />
          <pointLight position={[-2.2, 2.8, 0.5]} intensity={1.1} color="#fde68a" />
          <pointLight position={[2.2, 2.8, -1.2]} intensity={0.9} color="#38bdf8" />

          <XROrigin position={originPos} />
          <TimedDrillTicker />

          <Suspense fallback={null}>
            {activeStation === 'ZONING_SAFETY' && (
              <>
                <MakerspaceFacilityInterior
                  onSelectBay={(bay) => setActiveCertificationStation(bay)}
                />
                <InstructorNpc
                  guidance={zoningGuidance}
                  position={[0, 0, 6.45]}
                  rotation={[0, 0, 0]}
                  scale={1.85}
                  boardOffset={[0, 2.35, 0]}
                  visible={showInstructorNpc}
                />
                <StepHighlightHalo bayId="ZONING_SAFETY" />
              </>
            )}
            {activeStation === 'WOOD_CNC' && <CNCRouterRig />}
            {activeStation === 'WELDING' && <WeldingBayRig />}
            {activeStation === 'LASER' && <LaserBayRig />}
            {activeStation === 'MACHINING' && <MachiningBayRig />}
            {activeStation === 'ROBOT_ASSEMBLY' && <RobotAssemblyBayRig />}
            {activeStation === 'ROBOT_TESTING' && <RobotTestCellRig />}
            {activeStation === 'REBAR_H2_ARM' && <RebarH2ArmBayRig />}
            {activeStation === 'HOUSE_RAISING' && (
              <>
                <WorkshopEnvironment floorSize={[16, 16]} zoneSize={[5.2, 4.2]} />
                <HouseRaisingBayRig />
                <StepHighlightHalo bayId="HOUSE_RAISING" />
              </>
            )}
          </Suspense>

          <InspectionToolKit />
          <VrSpatialCircuitBoard activeBay={circuitBayId} originPos={originPos} />

          <CameraAnchorRig />
        </XR>
      </Canvas>
    </div>
  );
}
