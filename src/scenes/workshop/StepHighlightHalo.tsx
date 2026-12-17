import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getBayStepperModel } from '../../domain/instructor/baySteps';
import type { CertificationBayId } from '../../domain/tracks/trackRegistry';
import { useAppStore } from '../../state/useAppStore';

export interface StepHighlightHaloProps {
  bayId?: CertificationBayId;
  position?: [number, number, number];
  visible?: boolean;
  tone?: 'cyan' | 'amber';
  radius?: number;
}

/**
 * Pure Three.js animated pulsing cyan/amber halo ring + downward chevron pointer
 * highlighting the current linear step's target physical prop in 3D/VR space.
 * Zero @react-three/drei <Html> usage.
 */
export function StepHighlightHalo({
  bayId,
  position,
  visible = true,
  tone,
  radius = 0.24,
}: StepHighlightHaloProps) {
  const fullState = useAppStore();

  let targetPos: [number, number, number] | null = position ?? null;
  let resolvedTone: 'cyan' | 'amber' = tone ?? 'cyan';
  let shouldShow = visible;

  if (bayId) {
    const model = getBayStepperModel(bayId, fullState);
    const activeStep = model.steps[model.currentStepIndex];
    if (model.allCompleted || !activeStep) {
      shouldShow = false;
    } else {
      targetPos = activeStep.targetPropPosition;
      resolvedTone = activeStep.activeTrap || model.activeTrap ? 'amber' : tone ?? 'cyan';
    }
  }

  const ringRef = useRef<THREE.Mesh>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const chevronRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!shouldShow || !targetPos) return;
    const t = state.clock.elapsedTime;
    const pulse = 1 + Math.sin(t * 4.5) * 0.14;
    const outerPulse = 1.15 + Math.cos(t * 3.5) * 0.18;

    if (ringRef.current) {
      ringRef.current.scale.set(pulse, pulse, 1);
      ringRef.current.rotation.z = t * 0.6;
    }
    if (outerRingRef.current) {
      outerRingRef.current.scale.set(outerPulse, outerPulse, 1);
    }
    if (chevronRef.current) {
      chevronRef.current.position.y = 0.26 + Math.sin(t * 5.0) * 0.055;
      chevronRef.current.rotation.y = t * 1.4;
    }
  });

  if (!shouldShow || !targetPos) return null;

  const color = resolvedTone === 'amber' ? '#f59e0b' : '#22d3ee';

  return (
    <group position={targetPos}>
      {/* Pulsing Inner Ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[radius * 0.72, radius, 32]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.1}
          transparent
          opacity={0.85}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Outer Echo Ring */}
      <mesh ref={outerRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]}>
        <ringGeometry args={[radius * 1.05, radius * 1.18, 32]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.42}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Bobbing Downward Chevron / Arrow Pointer */}
      <group ref={chevronRef} position={[0, 0.26, 0]}>
        {/* Downward Cone Tip */}
        <mesh rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.065, 0.13, 12]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.95}
          />
        </mesh>
        {/* Stem Shaft */}
        <mesh position={[0, 0.1, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.09, 10]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.8}
          />
        </mesh>
      </group>
    </group>
  );
}
