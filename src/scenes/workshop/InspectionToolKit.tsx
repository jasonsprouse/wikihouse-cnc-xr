import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  BAY_PROBE_TARGETS,
  INSPECTION_TOOL_SPECS,
  sampleInspectionProbe,
  type ProbeTargetSpec,
} from '../../domain/certification/inspectionTools';
import { useAppStore } from '../../state/useAppStore';
import { CanvasLabelSprite } from '../CanvasSign';

function VirtualToolMesh({
  toolId,
  position,
  probed,
}: {
  toolId: 'VIRTUAL_CALIPER' | 'DIGITAL_MULTIMETER' | 'TORQUE_WRENCH';
  position: [number, number, number];
  probed: boolean;
}) {
  const groupRef = useRef<THREE.Group | null>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    groupRef.current.position.y = position[1] + 0.14 + Math.sin(t * 2.8) * 0.018;
    groupRef.current.rotation.y = Math.sin(t * 1.4) * 0.2;
  });

  const accent = probed ? '#10b981' : '#38bdf8';

  if (toolId === 'VIRTUAL_CALIPER') {
    return (
      <group ref={groupRef} position={position}>
        <mesh castShadow>
          <boxGeometry args={[0.24, 0.018, 0.028]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
        </mesh>
        <mesh position={[-0.07, -0.035, 0]} castShadow>
          <boxGeometry args={[0.018, 0.075, 0.024]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.22} />
        </mesh>
        <mesh position={[-0.01, -0.035, 0]} castShadow>
          <boxGeometry args={[0.018, 0.075, 0.024]} />
          <meshStandardMaterial color={accent} metalness={0.7} roughness={0.28} />
        </mesh>
        <mesh position={[0.02, 0.018, 0.018]}>
          <boxGeometry args={[0.075, 0.035, 0.012]} />
          <meshStandardMaterial color="#0f172a" emissive={accent} emissiveIntensity={0.45} />
        </mesh>
      </group>
    );
  }

  if (toolId === 'DIGITAL_MULTIMETER') {
    return (
      <group ref={groupRef} position={position}>
        <mesh castShadow>
          <boxGeometry args={[0.095, 0.14, 0.038]} />
          <meshStandardMaterial color="#eab308" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.03, 0.021]}>
          <planeGeometry args={[0.068, 0.042]} />
          <meshStandardMaterial color="#020617" emissive={accent} emissiveIntensity={0.65} />
        </mesh>
        <mesh position={[-0.025, -0.095, 0]}>
          <cylinderGeometry args={[0.005, 0.002, 0.09, 8]} />
          <meshStandardMaterial color="#dc2626" />
        </mesh>
        <mesh position={[0.025, -0.095, 0]}>
          <cylinderGeometry args={[0.005, 0.002, 0.09, 8]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>
      </group>
    );
  }

  return (
    <group ref={groupRef} position={position}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.015, 0.018, 0.28, 12]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh position={[-0.13, -0.015, 0]}>
        <cylinderGeometry args={[0.026, 0.026, 0.045, 16]} />
        <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[0.02, 0.02, 0]}>
        <boxGeometry args={[0.08, 0.018, 0.028]} />
        <meshStandardMaterial color="#0f172a" emissive={accent} emissiveIntensity={0.55} />
      </mesh>
    </group>
  );
}

export function InspectionToolKit() {
  const activeStation = useAppStore((s) => s.activeCertificationStation);
  const activeTool = useAppStore((s) => s.activeInspectionTool);
  const readings = useAppStore((s) => s.inspectionReadings);
  const recordProbe = useAppStore((s) => s.recordInspectionProbe);
  const setActiveTool = useAppStore((s) => s.setActiveInspectionTool);
  const tickTimedDrill = useAppStore((s) => s.tickTimedDrill);

  const [hoveredTargetId, setHoveredTargetId] = useState<string | null>(null);
  const ringRef = useRef<THREE.Mesh | null>(null);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    const drill = useAppStore.getState().timedFaultDrills;
    if (drill.active && drill.outcome === 'PENDING') {
      tickTimedDrill(dt);
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += dt * 1.4;
    }
  });

  const targets = BAY_PROBE_TARGETS[activeStation] ?? [];
  const currentReading = readings[activeStation];

  const handleProbe = (target: ProbeTargetSpec) => {
    const toolToUse = activeTool === 'NONE' ? target.recommendedTool : activeTool;
    if (activeTool === 'NONE') {
      setActiveTool(toolToUse);
    }
    const reading = sampleInspectionProbe(activeStation, toolToUse, useAppStore.getState());
    recordProbe(activeStation, reading);
  };

  if (targets.length === 0) return null;

  return (
    <group>
      {targets.map((target, idx) => {
        const isHovered = hoveredTargetId === target.id;
        const toolSpec = INSPECTION_TOOL_SPECS.find(
          (t) => t.id === (activeTool === 'NONE' ? target.recommendedTool : activeTool)
        );
        const markerColor = currentReading
          ? currentReading.inSpec
            ? '#10b981'
            : '#f59e0b'
          : toolSpec?.color ?? '#38bdf8';

        const displayTool =
          activeTool === 'NONE' ? target.recommendedTool : activeTool;

        const labelText = currentReading
          ? `${currentReading.measuredValue} ${currentReading.unit} (${currentReading.inSpec ? 'IN SPEC' : 'OUT OF SPEC'})`
          : `PROBE: ${target.label}`;

        return (
          <group key={target.id} position={target.position}>
            {/* Interactive 3D Probe Target Ring */}
            <mesh
              ref={idx === 0 ? ringRef : undefined}
              rotation={[-Math.PI / 2, 0, 0]}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHoveredTargetId(target.id);
              }}
              onPointerOut={() => setHoveredTargetId(null)}
              onClick={(e) => {
                e.stopPropagation();
                handleProbe(target);
              }}
            >
              <ringGeometry args={[0.075, 0.115, 24]} />
              <meshStandardMaterial
                color={markerColor}
                emissive={markerColor}
                emissiveIntensity={isHovered ? 1.2 : 0.65}
                side={THREE.DoubleSide}
              />
            </mesh>

            {/* Clickable Probe Sphere */}
            <mesh
              position={[0, 0.04, 0]}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHoveredTargetId(target.id);
              }}
              onPointerOut={() => setHoveredTargetId(null)}
              onClick={(e) => {
                e.stopPropagation();
                handleProbe(target);
              }}
            >
              <sphereGeometry args={[0.042, 16, 16]} />
              <meshStandardMaterial
                color={markerColor}
                emissive={markerColor}
                emissiveIntensity={isHovered ? 1.1 : 0.45}
                transparent
                opacity={0.85}
              />
            </mesh>

            {/* Virtual 3D Tool Mesh when tool active or hovered */}
            {(activeTool !== 'NONE' || isHovered) && (
              <VirtualToolMesh
                toolId={displayTool}
                position={[0, 0.08, 0]}
                probed={Boolean(currentReading)}
              />
            )}

            {/* Pure CanvasTexture Label Sprite (visible when probed, hovered, or tool active) */}
            {(currentReading || isHovered || activeTool !== 'NONE') && (
              <CanvasLabelSprite
                text={labelText}
                position={[0, 0.36, 0]}
                scale={[2.0, 0.42, 1]}
                bg="#020617"
                border={markerColor}
                color="#f8fafc"
                onClick={() => handleProbe(target)}
              />
            )}
          </group>
        );
      })}
    </group>
  );
}
