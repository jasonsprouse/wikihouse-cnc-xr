import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { Grid, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { CanvasLabelSprite } from './CanvasSign';
import { InstructorNpc } from './InstructorNpc';
import { ProjectCircuitBoard3D } from './ProjectCircuitBoard3D';
import { getCommunityInstructorGuidance } from '../domain/instructor/npcGuide';
import {
  SHEET_MATERIAL_SPECS,
  SKYLARK_SERIES_SPECS,
  SPAN_CLEAR_MM,
  WIKIHOUSE_GRID_MM,
} from '../domain/skylark/catalog';
import type { BuildingConfig } from '../domain/skylark/types';
import { useAppStore } from '../state/useAppStore';

function GableRoofMesh({
  widthM,
  lengthM,
  peakHeightM,
  yBaseM,
  color,
  xray,
}: {
  widthM: number;
  lengthM: number;
  peakHeightM: number;
  yBaseM: number;
  color: string;
  xray: boolean;
}) {
  const geom = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-widthM / 2, 0);
    shape.lineTo(widthM / 2, 0);
    shape.lineTo(0, peakHeightM);
    shape.closePath();

    const extruded = new THREE.ExtrudeGeometry(shape, {
      depth: lengthM,
      bevelEnabled: false,
    });
    extruded.translate(0, 0, -lengthM / 2);
    extruded.computeVertexNormals();
    return extruded;
  }, [widthM, lengthM, peakHeightM]);

  return (
    <mesh geometry={geom} position={[0, yBaseM, 0]} castShadow receiveShadow>
      <meshStandardMaterial
        color={color}
        roughness={0.75}
        transparent={xray}
        opacity={xray ? 0.28 : 1}
      />
    </mesh>
  );
}

function SkylarkBuildingMesh({
  building,
  selected,
  xray,
  sheetCount,
  hasError,
  onSelect,
}: {
  building: BuildingConfig;
  selected: boolean;
  xray: boolean;
  sheetCount: number;
  hasError: boolean;
  onSelect: () => void;
}) {
  const spec = SKYLARK_SERIES_SPECS[building.series];
  const matSpec = SHEET_MATERIAL_SPECS[building.sheetMaterial];

  const widthM = (SPAN_CLEAR_MM[building.spanCode] + 2 * spec.perimeterOffsetMm) / 1000;
  const lengthM = (building.lengthBays * WIKIHOUSE_GRID_MM + 2 * spec.perimeterOffsetMm) / 1000;
  const floorDepthM = spec.floorBlockDepthMm / 1000;
  const wallH = building.wallHeightMm / 1000;
  const totalWallH = wallH * building.storeys + (building.storeys === 2 ? floorDepthM : 0);
  const roofBaseY = floorDepthM + totalWallH;
  const roofThickM = spec.roofBlockDepthMm / 1000;
  const gablePeakM =
    building.roofType === 'GABLE_42' ? (widthM / 2) * Math.tan((42 * Math.PI) / 180) : 0;

  const bayCount = building.lengthBays;
  const rotRad = (building.rotationDeg * Math.PI) / 180;

  // Generate 600 mm bay seam markers & bowtie dots for authentic Skylark visual rhythm
  const bayOffsetsZ = useMemo(() => {
    const arr: number[] = [];
    const innerL = (building.lengthBays * WIKIHOUSE_GRID_MM) / 1000;
    for (let i = 0; i <= bayCount; i++) {
      arr.push(-innerL / 2 + i * 0.6);
    }
    return arr;
  }, [bayCount, building.lengthBays]);

  // Distribute glazed openings cleanly along side facades
  const openingCount = Math.min(bayCount - 2, building.windows600 + building.windows1200 + building.doors1200);

  return (
    <group
      position={[building.plotPositionM[0], 0, building.plotPositionM[1]]}
      rotation={[0, rotRad, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Selection / Error footprint ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry
          args={[
            Math.hypot(widthM, lengthM) * 0.52,
            Math.hypot(widthM, lengthM) * 0.56,
            48,
          ]}
        />
        <meshBasicMaterial
          color={hasError ? '#ef4444' : selected ? '#f59e0b' : building.accentColor}
          transparent
          opacity={selected || hasError ? 0.9 : 0.25}
        />
      </mesh>

      {/* Treated Timber Sole Plate Base */}
      <mesh position={[0, 0.05, 0]} receiveShadow castShadow>
        <boxGeometry args={[widthM + 0.14, 0.1, lengthM + 0.14]} />
        <meshStandardMaterial color="#334155" roughness={0.9} />
      </mesh>

      {/* Ground Floor Cassette Deck */}
      <mesh position={[0, 0.1 + floorDepthM / 2, 0]} receiveShadow castShadow>
        <boxGeometry args={[widthM, floorDepthM, lengthM]} />
        <meshStandardMaterial
          color={xray ? '#0ea5e9' : '#b48a5a'}
          roughness={0.8}
          transparent={xray}
          opacity={xray ? 0.45 : 1}
        />
      </mesh>

      {/* Main Structural Wall Envelope */}
      <mesh position={[0, 0.1 + floorDepthM + totalWallH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[widthM, totalWallH, lengthM]} />
        <meshStandardMaterial
          color={matSpec.textureHex}
          roughness={0.78}
          transparent={xray}
          opacity={xray ? 0.24 : 1}
        />
      </mesh>

      {/* Modular 600 mm Skylark Bay Ribs & Bowtie Markers */}
      {bayOffsetsZ.map((z, idx) => (
        <group key={idx} position={[0, 0.1 + floorDepthM + totalWallH / 2, z]}>
          {/* Structural cassette portal frame line */}
          <mesh position={[widthM / 2 + 0.008, 0, 0]}>
            <boxGeometry args={[0.014, totalWallH, 0.018]} />
            <meshStandardMaterial color={xray ? '#38bdf8' : '#785735'} />
          </mesh>
          <mesh position={[-widthM / 2 - 0.008, 0, 0]}>
            <boxGeometry args={[0.014, totalWallH, 0.018]} />
            <meshStandardMaterial color={xray ? '#38bdf8' : '#785735'} />
          </mesh>
          {/* X-Ray Internal Cassette Web & Bowtie Keys */}
          {xray && (
            <>
              <mesh position={[0, -totalWallH / 2 + 0.02, 0]}>
                <boxGeometry args={[widthM - 0.12, 0.22, 0.035]} />
                <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.25} />
              </mesh>
              <mesh position={[widthM / 2 - 0.02, 0.4, 0]}>
                <boxGeometry args={[0.05, 0.09, 0.18]} />
                <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.4} />
              </mesh>
            </>
          )}
        </group>
      ))}

      {/* Glazed Modular Openings on Front/Back Long Facades */}
      {Array.from({ length: Math.max(1, openingCount) }).map((_, i) => {
        const zPos = -lengthM / 2 + 1.2 + ((i + 0.5) / Math.max(1, openingCount)) * (lengthM - 2.4);
        const isDoor = i === 0 && building.doors1200 > 0;
        const openH = isDoor ? 2.05 : 1.15;
        const openW = isDoor ? 1.12 : 0.95;
        const openY = 0.1 + floorDepthM + (isDoor ? openH / 2 : 1.35);
        return (
          <group key={i}>
            <mesh position={[widthM / 2 + 0.015, openY, zPos]}>
              <boxGeometry args={[0.04, openH, openW]} />
              <meshStandardMaterial
                color={isDoor ? '#1e293b' : '#38bdf8'}
                metalness={0.35}
                roughness={0.2}
                emissive={isDoor ? '#000000' : '#0284c7'}
                emissiveIntensity={0.2}
              />
            </mesh>
            {building.storeys === 2 && !isDoor && (
              <mesh position={[widthM / 2 + 0.015, openY + wallH + floorDepthM, zPos]}>
                <boxGeometry args={[0.04, 1.1, openW]} />
                <meshStandardMaterial
                  color="#38bdf8"
                  metalness={0.35}
                  roughness={0.2}
                  emissive="#0284c7"
                  emissiveIntensity={0.2}
                />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Roof Geometry by WikiHouse Skylark Roof Type */}
      {building.roofType === 'FLAT_1_80' && (
        <mesh position={[0, 0.1 + roofBaseY + roofThickM / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[widthM + 0.24, roofThickM, lengthM + 0.24]} />
          <meshStandardMaterial
            color="#475569"
            roughness={0.7}
            transparent={xray}
            opacity={xray ? 0.3 : 1}
          />
        </mesh>
      )}

      {building.roofType === 'PITCHED_10' && (
        <mesh
          position={[0, 0.1 + roofBaseY + roofThickM * 0.85, 0]}
          rotation={[0, 0, (10 * Math.PI) / 180]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[widthM + 0.45, roofThickM, lengthM + 0.28]} />
          <meshStandardMaterial
            color="#334155"
            roughness={0.65}
            transparent={xray}
            opacity={xray ? 0.3 : 1}
          />
        </mesh>
      )}

      {building.roofType === 'GABLE_42' && (
        <GableRoofMesh
          widthM={widthM + 0.36}
          lengthM={lengthM + 0.28}
          peakHeightM={gablePeakM}
          yBaseM={0.1 + roofBaseY}
          color="#334155"
          xray={xray}
        />
      )}

      {/* Native WebXR-safe 3D Plot Tag */}
      <CanvasLabelSprite
        text={`${building.code} · ${building.series === 'SKYLARK_250' ? 'S250' : 'S200'} · ${sheetCount} sh`}
        position={[0, 0.1 + roofBaseY + Math.max(0.85, gablePeakM + 0.65), 0]}
        scale={[3.2, 0.72, 1]}
        bg={hasError ? '#450a0a' : selected ? '#451a03' : '#0f172a'}
        border={hasError ? '#ef4444' : selected ? '#f59e0b' : '#475569'}
        color={hasError ? '#fecaca' : selected ? '#fde68a' : '#e2e8f0'}
        onClick={onSelect}
      />
    </group>
  );
}

export function CommunityPlannerScene() {
  const community = useAppStore((s) => s.community);
  const cutList = useAppStore((s) => s.cutList);
  const selectedBuildingId = useAppStore((s) => s.selectedBuildingId);
  const xrayStructuralMode = useAppStore((s) => s.xrayStructuralMode);
  const showInstructorNpc = useAppStore((s) => s.showInstructorNpc);
  const selectBuilding = useAppStore((s) => s.selectBuilding);

  const selectedBuilding = useMemo(
    () => community.buildings.find((b) => b.id === selectedBuildingId),
    [community.buildings, selectedBuildingId]
  );

  const npcGuidance = useMemo(
    () =>
      getCommunityInstructorGuidance({
        community,
        selectedBuilding,
        cutList,
        xrayStructuralMode,
      }),
    [community, selectedBuilding, cutList, xrayStructuralMode]
  );

  // Estimate proportional sheets per building for quick 3D site badges
  const sheetCountByBuilding = useMemo(() => {
    const partCounts = new Map<string, number>();
    for (const p of cutList.parts) {
      partCounts.set(p.buildingId, (partCounts.get(p.buildingId) ?? 0) + 1);
    }
    const result = new Map<string, number>();
    for (const b of community.buildings) {
      const share = (partCounts.get(b.id) ?? 0) / Math.max(1, cutList.totalPartCount);
      result.set(b.id, Math.max(1, Math.round(share * cutList.totalSheets)));
    }
    return result;
  }, [community.buildings, cutList]);

  return (
    <div className="relative h-full w-full bg-slate-950">
      <Canvas
        shadows
        camera={{ position: [19, 15, 20], fov: 42, near: 0.1, far: 160 }}
        onPointerMissed={() => selectBuilding(null)}
      >
        <color attach="background" args={['#09101d']} />
        <fog attach="fog" args={['#09101d', 36, 90]} />

        <hemisphereLight args={['#bae6fd', '#1e293b', 0.8]} />
        <directionalLight
          position={[18, 28, 16]}
          intensity={1.7}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-left={-25}
          shadow-camera-right={25}
          shadow-camera-top={25}
          shadow-camera-bottom={-25}
        />
        <directionalLight position={[-15, 10, -14]} intensity={0.4} color="#38bdf8" />

        {/* Architectural Site Ground Plane & 600 mm / 3 m WikiHouse Grid */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
          <planeGeometry args={[120, 120]} />
          <meshStandardMaterial color="#0f172a" roughness={0.95} />
        </mesh>
        <Grid
          args={[48, 48]}
          cellSize={0.6}
          cellThickness={0.5}
          cellColor="#1e293b"
          sectionSize={3.0}
          sectionThickness={1.1}
          sectionColor="#334155"
          fadeDistance={44}
          position={[0, 0.005, 0]}
        />

        {community.buildings.map((bldg) => {
          const hasError = cutList.allValidationIssues.some(
            (i) => i.buildingId === bldg.id && i.severity === 'ERROR'
          );
          return (
            <SkylarkBuildingMesh
              key={bldg.id}
              building={bldg}
              selected={bldg.id === selectedBuildingId}
              xray={xrayStructuralMode}
              sheetCount={sheetCountByBuilding.get(bldg.id) ?? 1}
              hasError={hasError}
              onSelect={() => selectBuilding(bldg.id)}
            />
          );
        })}

        <InstructorNpc
          guidance={npcGuidance}
          position={[0, 0, 10.6]}
          rotation={[0, 0.45, 0]}
          scale={2.0}
          boardOffset={[0, 2.35, 0]}
          visible={showInstructorNpc}
        />

        <ProjectCircuitBoard3D
          position={[-6.4, 2.9, 9.8]}
          rotation={[0, 0.38, 0]}
          scale={2.15}
          defaultScope="WIKIHOUSE"
        />

        <OrbitControls makeDefault maxPolarAngle={Math.PI / 2 - 0.05} minDistance={6} maxDistance={48} />
      </Canvas>

      {/* Bottom-left Site Legend Overlay */}
      <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-950/85 px-3 py-2 text-xs text-slate-300 backdrop-blur">
        <span className="font-mono text-amber-400">GRID 600 × 600 mm</span>
        <span className="text-slate-600">|</span>
        <span>Click any building to edit Skylark 200/250 specs</span>
        <span className="text-slate-600">|</span>
        <span>Drag to orbit · Scroll to zoom</span>
      </div>
    </div>
  );
}
