import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { evaluateHouseRaisingPlumb } from '../../domain/skylark/raisingBay';
import { useAppStore } from '../../state/useAppStore';
import { CanvasLabelSprite } from '../CanvasSign';

function isHighlighted(highlighted: string[], ids: string[]): boolean {
  return ids.some((id) => highlighted.includes(id));
}

function DiagonalLaserBeam({
  start,
  end,
  color,
}: {
  start: [number, number, number];
  end: [number, number, number];
  color: string;
}) {
  const { mid, len, quat } = useMemo(() => {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const dir = new THREE.Vector3().subVectors(b, a);
    const length = Math.max(0.01, dir.length());
    const midpoint = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return {
      mid: [midpoint.x, midpoint.y, midpoint.z] as [number, number, number],
      len: length,
      quat: [q.x, q.y, q.z, q.w] as [number, number, number, number],
    };
  }, [start, end]);

  return (
    <mesh position={mid} quaternion={quat}>
      <cylinderGeometry args={[0.008, 0.008, len, 8]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.1} />
    </mesh>
  );
}

export function HouseRaisingBayRig() {
  const h = useAppStore((s) => s.houseRaisingCert);
  const toggleStep = useAppStore((s) => s.toggleHouseRaisingStep);
  const highlightedPartIds = useAppStore((s) => s.highlightedPartIds);
  const selectBomPart = useAppStore((s) => s.selectBomPart);
  const activeBuilding = useAppStore((s) => s.community.buildings[0]);

  const series = activeBuilding?.series ?? 'SKYLARK_250';
  const cassetteDepth = series === 'SKYLARK_200' ? 0.2 : 0.25;
  const plumb = evaluateHouseRaisingPlumb(h.diagonalMeasuredDiffMm);

  const bowtieGroupRef = useRef<THREE.Group | null>(null);
  const wallGroupRef = useRef<THREE.Group | null>(null);
  const roofGroupRef = useRef<THREE.Group | null>(null);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    if (bowtieGroupRef.current) {
      const targetOffset = h.bowtieKeysLocked ? 0 : 0.09;
      bowtieGroupRef.current.children.forEach((child, idx) => {
        const sign = idx % 2 === 0 ? 1 : -1;
        child.position.z = THREE.MathUtils.lerp(
          child.position.z,
          sign * (0.98 + targetOffset),
          dt * 7
        );
      });
    }
    if (wallGroupRef.current) {
      const targetY = h.wallCassettesRaised ? 0 : 0.35;
      wallGroupRef.current.position.y = THREE.MathUtils.lerp(
        wallGroupRef.current.position.y,
        targetY,
        dt * 5
      );
    }
    if (roofGroupRef.current) {
      const targetY = h.roofCassettesSeated ? 0 : 0.48;
      roofGroupRef.current.position.y = THREE.MathUtils.lerp(
        roofGroupRef.current.position.y,
        targetY,
        dt * 5
      );
    }
  });

  const hlSole = isHighlighted(highlightedPartIds, ['HOUSE_CASSETTE_FASTENERS']);
  const hlFloor = isHighlighted(highlightedPartIds, ['HOUSE_FLOOR_CASSETTE']);
  const hlWall = isHighlighted(highlightedPartIds, ['HOUSE_WALL_CASSETTE']);
  const hlBowtie = isHighlighted(highlightedPartIds, ['WOOD_SHEET_SPRUCE_18']);
  const hlRoof = isHighlighted(highlightedPartIds, ['HOUSE_ROOF_CASSETTE', 'HOUSE_AIRTIGHT_ENVELOPE']);

  const cyanGlow = '#22d3ee';
  const beamColor = plumb.inSpec ? '#10b981' : '#ef4444';

  const bowtiePositions: Array<[number, number, number]> = [
    [-0.75, 0.72, 0.98],
    [-0.75, 0.72, -0.98],
    [0.0, 0.72, 0.98],
    [0.0, 0.72, -0.98],
    [0.75, 0.72, 0.98],
    [0.75, 0.72, -0.98],
    [-0.75, 1.55, 0.98],
    [0.75, 1.55, -0.98],
  ];

  return (
    <group position={[0, 0, 0]}>
      {/* Foundation Slab Plinth */}
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[3.4, 0.06, 2.5]} />
        <meshStandardMaterial color="#334155" roughness={0.85} metalness={0.08} />
      </mesh>

      {/* 1. Sole Plates & M12 Hold-Down Anchor Bolts */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          selectBomPart('HOUSE_CASSETTE_FASTENERS', ['HOUSE_WALL_CASSETTE', 'HOUSE_FLOOR_CASSETTE']);
          toggleStep('solePlateAnchorBoltsTorqued');
        }}
      >
        {[
          [0, 0.085, 0.98, 2.8, 0.05, 0.14],
          [0, 0.085, -0.98, 2.8, 0.05, 0.14],
          [-1.33, 0.085, 0, 0.14, 0.05, 1.82],
          [1.33, 0.085, 0, 0.14, 0.05, 1.82],
        ].map(([x, y, z, w, hBox, d], idx) => (
          <mesh key={`sole-${idx}`} position={[x, y, z]} castShadow receiveShadow>
            <boxGeometry args={[w, hBox, d]} />
            <meshStandardMaterial
              color={h.solePlateAnchorBoltsTorqued ? '#c79b63' : '#785a3a'}
              emissive={hlSole ? cyanGlow : '#000000'}
              emissiveIntensity={hlSole ? 0.85 : 0}
              roughness={0.75}
            />
          </mesh>
        ))}

        {/* M12 Anchor Bolts */}
        {[-1.1, -0.35, 0.35, 1.1].map((bx) =>
          [-0.98, 0.98].map((bz) => (
            <mesh
              key={`anchor-${bx}-${bz}`}
              position={[bx, h.solePlateAnchorBoltsTorqued ? 0.12 : 0.165, bz]}
              castShadow
            >
              <cylinderGeometry args={[0.022, 0.022, 0.06, 8]} />
              <meshStandardMaterial
                color={h.solePlateAnchorBoltsTorqued ? '#10b981' : '#f59e0b'}
                metalness={0.8}
                roughness={0.25}
              />
            </mesh>
          ))
        )}
      </group>

      {/* 2. 200/250 mm Floor Cassettes */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          selectBomPart('HOUSE_FLOOR_CASSETTE', ['WOOD_SHEET_SPRUCE_18']);
          toggleStep('floorCassettesSquared');
        }}
      >
        {[-0.9, -0.3, 0.3, 0.9].map((fx, idx) => (
          <mesh
            key={`floor-cas-${idx}`}
            position={[fx, 0.11 + cassetteDepth / 2, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.56, cassetteDepth, 1.84]} />
            <meshStandardMaterial
              color={h.floorCassettesSquared ? '#d9b98b' : '#94a3b8'}
              emissive={hlFloor ? cyanGlow : '#000000'}
              emissiveIntensity={hlFloor ? 0.85 : 0}
              transparent={!h.floorCassettesSquared}
              opacity={h.floorCassettesSquared ? 1 : 0.42}
              roughness={0.78}
            />
          </mesh>
        ))}
      </group>

      {/* 3. Portal Wall Cassettes */}
      <group
        ref={wallGroupRef}
        onClick={(e) => {
          e.stopPropagation();
          selectBomPart('HOUSE_WALL_CASSETTE', ['WOOD_SHEET_SPRUCE_18']);
          toggleStep('wallCassettesRaised');
        }}
      >
        {/* Left & Right Gable Portals */}
        {[-1.22, 1.22].map((wx, wi) => (
          <mesh
            key={`wall-end-${wi}`}
            position={[wx, 0.11 + cassetteDepth + 0.72, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.18, 1.44, 1.88]} />
            <meshStandardMaterial
              color={h.wallCassettesRaised ? '#e2c496' : '#64748b'}
              emissive={hlWall ? cyanGlow : '#000000'}
              emissiveIntensity={hlWall ? 0.85 : 0}
              transparent={!h.wallCassettesRaised}
              opacity={h.wallCassettesRaised ? 1 : 0.32}
              roughness={0.78}
            />
          </mesh>
        ))}

        {/* Front & Rear Side Portal Bays */}
        {[-0.75, 0, 0.75].map((px, pi) =>
          [-0.86, 0.86].map((pz, si) => {
            const isDoorGap = si === 0 && pi === 1;
            if (isDoorGap) {
              return (
                <mesh
                  key={`lintel-${pi}-${si}`}
                  position={[px, 0.11 + cassetteDepth + 1.28, pz]}
                  castShadow
                >
                  <boxGeometry args={[0.72, 0.32, 0.18]} />
                  <meshStandardMaterial
                    color={h.wallCassettesRaised ? '#d9b98b' : '#64748b'}
                    emissive={hlWall ? cyanGlow : '#000000'}
                    emissiveIntensity={hlWall ? 0.85 : 0}
                    transparent={!h.wallCassettesRaised}
                    opacity={h.wallCassettesRaised ? 1 : 0.32}
                    roughness={0.78}
                  />
                </mesh>
              );
            }
            return (
              <mesh
                key={`wall-bay-${pi}-${si}`}
                position={[px, 0.11 + cassetteDepth + 0.72, pz]}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[0.72, 1.44, 0.18]} />
                <meshStandardMaterial
                  color={h.wallCassettesRaised ? '#d9b98b' : '#64748b'}
                  emissive={hlWall ? cyanGlow : '#000000'}
                  emissiveIntensity={hlWall ? 0.85 : 0}
                  transparent={!h.wallCassettesRaised}
                  opacity={h.wallCassettesRaised ? 1 : 0.32}
                  roughness={0.78}
                />
              </mesh>
            );
          })
        )}
      </group>

      {/* 4. Animated CNC Bowtie Locking Keys */}
      <group
        ref={bowtieGroupRef}
        onClick={(e) => {
          e.stopPropagation();
          selectBomPart('WOOD_SHEET_SPRUCE_18', ['HOUSE_WALL_CASSETTE']);
          toggleStep('bowtieKeysLocked');
        }}
      >
        {bowtiePositions.map(([bx, by, bz], idx) => (
          <mesh key={`bowtie-${idx}`} position={[bx, by, bz]} castShadow>
            <boxGeometry args={[0.14, 0.08, 0.12]} />
            <meshStandardMaterial
              color={h.bowtieKeysLocked ? '#10b981' : '#f59e0b'}
              emissive={hlBowtie ? cyanGlow : h.bowtieKeysLocked ? '#059669' : '#d97706'}
              emissiveIntensity={hlBowtie ? 0.85 : 0.25}
              roughness={0.45}
            />
          </mesh>
        ))}
      </group>

      {/* 5. Pitched Roof Cassettes */}
      <group
        ref={roofGroupRef}
        onClick={(e) => {
          e.stopPropagation();
          selectBomPart('HOUSE_ROOF_CASSETTE', ['HOUSE_AIRTIGHT_ENVELOPE']);
          toggleStep('roofCassettesSeated');
        }}
      >
        {[-0.56, 0.56].map((rz, idx) => (
          <mesh
            key={`roof-${idx}`}
            position={[0, 0.11 + cassetteDepth + 1.56, rz]}
            rotation={[idx === 0 ? 0.22 : -0.22, 0, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[2.72, 0.18, 1.18]} />
            <meshStandardMaterial
              color={h.roofCassettesSeated ? '#c28e54' : '#475569'}
              emissive={hlRoof ? cyanGlow : '#000000'}
              emissiveIntensity={hlRoof ? 0.85 : 0}
              transparent={!h.roofCassettesSeated}
              opacity={h.roofCassettesSeated ? 1 : 0.28}
              roughness={0.75}
            />
          </mesh>
        ))}
      </group>

      {/* 6. Diagonal Laser Plumb Verification Beams & CanvasLabelSprite */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          toggleStep('plumbVerified');
        }}
      >
        <DiagonalLaserBeam
          start={[-1.22, 0.25, -0.86]}
          end={[1.22, 1.68, 0.86]}
          color={beamColor}
        />
        <DiagonalLaserBeam
          start={[1.22, 0.25, -0.86]}
          end={[-1.22, 1.68, 0.86]}
          color={beamColor}
        />
        <CanvasLabelSprite
          text={`SKYLARK ${series === 'SKYLARK_200' ? '200' : '250'} · DIAG Δ ${plumb.measuredDiffMm.toFixed(1)} mm (${plumb.inSpec ? 'PLUMB OK' : 'OUT >3.0mm'})`}
          position={[0, 2.55, 0]}
          scale={[3.1, 0.58, 1]}
          bg="#020617"
          border={plumb.inSpec ? '#10b981' : '#ef4444'}
          color={plumb.inSpec ? '#6ee7b7' : '#fca5a5'}
          onClick={() => toggleStep('plumbVerified')}
        />
      </group>
    </group>
  );
}
