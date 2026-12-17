import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { InstructorGuidance, InstructorTone } from '../domain/instructor/npcGuide';

export interface InstructorNpcProps {
  guidance: InstructorGuidance;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  boardOffset?: [number, number, number];
  visible?: boolean;
  onClick?: () => void;
}

interface TonePalette {
  accent: string;
  badgeText: string;
  badgeBg: string;
  pillBg: string;
  pillText: string;
  label: string;
}

const TONE_PALETTES: Record<InstructorTone, TonePalette> = {
  ALERT: {
    accent: '#ef4444',
    badgeText: '#fecaca',
    badgeBg: '#7f1d1d',
    pillBg: '#450a0a',
    pillText: '#fecaca',
    label: 'ALERT',
  },
  CAUTION: {
    accent: '#f59e0b',
    badgeText: '#fde68a',
    badgeBg: '#78350f',
    pillBg: '#451a03',
    pillText: '#fde68a',
    label: 'CAUTION',
  },
  CELEBRATE: {
    accent: '#10b981',
    badgeText: '#a7f3d0',
    badgeBg: '#064e3b',
    pillBg: '#022c22',
    pillText: '#a7f3d0',
    label: 'VERIFIED',
  },
  GUIDE: {
    accent: '#38bdf8',
    badgeText: '#bae6fd',
    badgeBg: '#0c4a6e',
    pillBg: '#082f49',
    pillText: '#e0f2fe',
    label: 'GUIDE',
  },
  GREETING: {
    accent: '#38bdf8',
    badgeText: '#bae6fd',
    badgeBg: '#0c4a6e',
    pillBg: '#082f49',
    pillText: '#e0f2fe',
    label: 'WELCOME',
  },
};

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines) {
        // Clamp and ellipsize the final allowed line
        let last = lines[maxLines - 1];
        while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
          last = last.slice(0, -1).trimEnd();
        }
        lines[maxLines - 1] = `${last}…`;
        return lines;
      }
    }
  }

  lines.push(current);
  if (lines.length > maxLines) {
    const clamped = lines.slice(0, maxLines);
    let last = clamped[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    clamped[maxLines - 1] = `${last}…`;
    return clamped;
  }

  return lines;
}

// Reusable math scratch objects for per-frame yaw-billboarding (zero GC churn)
const _boardWorldPos = new THREE.Vector3();
const _camWorldPos = new THREE.Vector3();
const _parentWorldQuat = new THREE.Quaternion();
const _parentEuler = new THREE.Euler();

/**
 * Pure Three.js articulated 3D procedural safety instructor ("FORGE-01") with a
 * yaw-billboarded 1024x512 CanvasTexture dialogue board. Zero drei Html
 * portals — fully native to Desktop 3D and WebXR VR/AR headsets.
 */
export function InstructorNpc({
  guidance,
  position,
  rotation = [0, 0, 0],
  scale = 1,
  boardOffset = [0, 2.08, 0],
  visible = true,
  onClick,
}: InstructorNpcProps) {
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const beaconRingRef = useRef<THREE.Mesh>(null);
  const chestCoreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const visorMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const boardRef = useRef<THREE.Group>(null);

  const palette = TONE_PALETTES[guidance.tone] ?? TONE_PALETTES.GUIDE;

  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return { canvas: c, texture: t };
  }, []);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  // Redraw 1024x512 CanvasTexture strictly when primitive guidance fields change
  const {
    stationId,
    instructorName,
    stationTitle,
    phaseLabel,
    stepNumber,
    totalSteps,
    tone,
    headline,
    dialogue,
    checklistHint,
    activeTrapOrFault,
  } = guidance;

  useEffect(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const pal = TONE_PALETTES[tone] ?? TONE_PALETTES.GUIDE;

    // 1. Panel Backdrop & Outer Accent Frame
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.roundRect(6, 6, W - 12, H - 12, 24);
    ctx.fill();

    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(6, 6, W - 12, H - 12, 24);
    ctx.stroke();

    // 2. Top Header Bar
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(14, 14, W - 28, 70, [18, 18, 8, 8]);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${instructorName} · ${stationTitle}`, 34, 49, 570);

    // Right-side Tone Pill
    const toneBadgeW = 148;
    const toneBadgeX = W - 30 - toneBadgeW;
    ctx.fillStyle = pal.badgeBg;
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(toneBadgeX, 27, toneBadgeW, 44, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.badgeText;
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(pal.label, toneBadgeX + toneBadgeW / 2, 49, toneBadgeW - 14);

    // Step Pill
    const stepText = `STEP ${stepNumber}/${totalSteps}`;
    const stepBadgeW = 148;
    const stepBadgeX = toneBadgeX - 14 - stepBadgeW;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(stepBadgeX, 27, stepBadgeW, 44, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(stepText, stepBadgeX + stepBadgeW / 2, 49, stepBadgeW - 14);

    // 3. Phase Label & Fault Code Subheader
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = pal.accent;
    ctx.font = '700 20px "JetBrains Mono", monospace';
    const subHeaderText = activeTrapOrFault
      ? `${phaseLabel} · [${activeTrapOrFault}]`
      : phaseLabel;
    ctx.fillText(subHeaderText, 34, 118, W - 68);

    // 4. Headline (1-2 wrapped lines)
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 28px "Inter", "Segoe UI", system-ui, sans-serif';
    const headlineLines = wrapText(ctx, headline, W - 68, 2);
    headlineLines.forEach((line, idx) => {
      ctx.fillText(line, 34, 156 + idx * 34, W - 68);
    });

    // 5. Dialogue Body (wrapped, clamped cleanly to fit above action pill)
    const dialogueStartY = headlineLines.length > 1 ? 230 : 204;
    const maxDialogueLines = headlineLines.length > 1 ? 3 : 4;
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 24px "Inter", "Segoe UI", system-ui, sans-serif';
    const dialogueLines = wrapText(ctx, dialogue, W - 68, maxDialogueLines);
    dialogueLines.forEach((line, idx) => {
      ctx.fillText(line, 34, dialogueStartY + idx * 33, W - 68);
    });

    // 6. Bottom Next Action Pill
    const pillX = 24;
    const pillY = 386;
    const pillW = W - 48;
    const pillH = 100;
    ctx.fillStyle = pal.pillBg;
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.pillText;
    ctx.font = '700 22px "Inter", "Segoe UI", system-ui, sans-serif';
    const nextLines = wrapText(ctx, `NEXT: ${checklistHint}`, pillW - 44, 2);
    const totalPillTextH = nextLines.length * 29;
    const firstLineY = pillY + (pillH - totalPillTextH) / 2 + 22;
    nextLines.forEach((line, idx) => {
      ctx.fillText(line, pillX + 22, firstLineY + idx * 29, pillW - 44);
    });

    texture.needsUpdate = true;
  }, [
    canvas,
    texture,
    stationId,
    instructorName,
    stationTitle,
    phaseLabel,
    stepNumber,
    totalSteps,
    tone,
    headline,
    dialogue,
    checklistHint,
    activeTrapOrFault,
  ]);

  useFrame((state, delta) => {
    if (!visible) return;

    const t = state.clock.elapsedTime;
    const blend = Math.min(1, delta * 8);

    // 1. Yaw-only billboarding for the 1024x512 dialogue board
    if (boardRef.current) {
      boardRef.current.getWorldPosition(_boardWorldPos);
      state.camera.getWorldPosition(_camWorldPos);
      const worldYaw = Math.atan2(
        _camWorldPos.x - _boardWorldPos.x,
        _camWorldPos.z - _boardWorldPos.z
      );
      let parentYaw = 0;
      if (boardRef.current.parent) {
        boardRef.current.parent.getWorldQuaternion(_parentWorldQuat);
        _parentEuler.setFromQuaternion(_parentWorldQuat, 'YXZ');
        parentYaw = _parentEuler.y;
      }
      boardRef.current.rotation.set(0, worldYaw - parentYaw, 0);
    }

    // 2. Tone-driven character posture, gesture & safety beacon pulse
    let targetBodyY = Math.sin(t * 2.2) * 0.012;
    let targetHeadX = 0;
    let targetHeadY = 0;
    let targetLeftArmX = Math.sin(t * 2.2) * 0.05;
    let targetLeftArmZ = 0.08;
    let targetRightArmX = -0.35 + Math.sin(t * 2.6) * 0.12;
    let targetRightArmZ = -0.14;
    let beaconIntensity = 0.75 + Math.sin(t * 3.0) * 0.25;
    let beaconScale = 1.0;

    if (tone === 'ALERT') {
      targetBodyY = Math.sin(t * 6.5) * 0.014;
      targetHeadX = Math.sin(t * 8.0) * 0.09;
      targetHeadY = Math.sin(t * 4.5) * 0.12;
      targetLeftArmX = -1.75 + Math.sin(t * 8.5) * 0.22;
      targetLeftArmZ = 0.34;
      targetRightArmX = -1.75 - Math.sin(t * 8.5) * 0.22;
      targetRightArmZ = -0.34;
      beaconIntensity = 1.35 + Math.sin(t * 11.0) * 0.75;
      beaconScale = 1.0 + Math.sin(t * 11.0) * 0.05;
    } else if (tone === 'CAUTION') {
      targetBodyY = Math.sin(t * 2.0) * 0.01;
      targetHeadY = Math.sin(t * 1.4) * 0.26;
      targetLeftArmX = 0.06;
      targetLeftArmZ = 0.1;
      targetRightArmX = -1.08 + Math.sin(t * 2.4) * 0.06;
      targetRightArmZ = -0.16;
      beaconIntensity = 0.95 + Math.sin(t * 5.0) * 0.35;
      beaconScale = 1.0 + Math.sin(t * 5.0) * 0.02;
    } else if (tone === 'CELEBRATE') {
      targetBodyY = Math.abs(Math.sin(t * 4.5)) * 0.036;
      targetHeadX = -0.06 + Math.sin(t * 4.5) * 0.05;
      targetLeftArmX = -2.35 + Math.sin(t * 5.0) * 0.16;
      targetLeftArmZ = 0.42;
      targetRightArmX = -2.35 + Math.cos(t * 5.0) * 0.16;
      targetRightArmZ = -0.42;
      beaconIntensity = 1.05 + Math.sin(t * 4.5) * 0.35;
    }

    if (bodyRef.current) {
      bodyRef.current.position.y = THREE.MathUtils.lerp(
        bodyRef.current.position.y,
        targetBodyY,
        blend
      );
    }
    if (headRef.current) {
      headRef.current.rotation.x = THREE.MathUtils.lerp(
        headRef.current.rotation.x,
        targetHeadX,
        blend
      );
      headRef.current.rotation.y = THREE.MathUtils.lerp(
        headRef.current.rotation.y,
        targetHeadY,
        blend
      );
    }
    if (leftArmRef.current) {
      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(
        leftArmRef.current.rotation.x,
        targetLeftArmX,
        blend
      );
      leftArmRef.current.rotation.z = THREE.MathUtils.lerp(
        leftArmRef.current.rotation.z,
        targetLeftArmZ,
        blend
      );
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(
        rightArmRef.current.rotation.x,
        targetRightArmX,
        blend
      );
      rightArmRef.current.rotation.z = THREE.MathUtils.lerp(
        rightArmRef.current.rotation.z,
        targetRightArmZ,
        blend
      );
    }
    if (beaconMatRef.current) {
      beaconMatRef.current.emissiveIntensity = beaconIntensity;
    }
    if (beaconRingRef.current) {
      beaconRingRef.current.scale.set(beaconScale, beaconScale, 1);
    }
    if (chestCoreMatRef.current) {
      chestCoreMatRef.current.emissiveIntensity = beaconIntensity * 0.9;
    }
    if (visorMatRef.current) {
      visorMatRef.current.emissiveIntensity = 0.9 + Math.sin(t * 3.5) * 0.2;
    }
  });

  return (
    <group
      position={position}
      rotation={rotation}
      scale={[scale, scale, scale]}
      visible={visible}
      onClick={
        onClick
          ? (e) => {
              e.stopPropagation();
              onClick();
            }
          : undefined
      }
    >
      {/* Floor Safety Beacon Ring */}
      <mesh ref={beaconRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.34, 0.43, 40]} />
        <meshStandardMaterial
          ref={beaconMatRef}
          color={palette.accent}
          emissive={palette.accent}
          emissiveIntensity={0.85}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[0.34, 32]} />
        <meshStandardMaterial color="#0f172a" roughness={0.85} />
      </mesh>

      {/* Articulated FORGE-01 Humanoid (~1.72 m tall at scale = 1) */}
      <group ref={bodyRef}>
        {/* Grounded Industrial Boots & Legs (y = 0..0.78) */}
        {[-0.11, 0.11].map((lx, idx) => (
          <group key={idx} position={[lx, 0, 0]}>
            {/* Boot */}
            <mesh position={[0, 0.055, 0.03]} castShadow>
              <boxGeometry args={[0.13, 0.11, 0.22]} />
              <meshStandardMaterial color="#0f172a" metalness={0.4} roughness={0.6} />
            </mesh>
            {/* Steel Toe Accent */}
            <mesh position={[0, 0.04, 0.125]}>
              <boxGeometry args={[0.12, 0.06, 0.04]} />
              <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.3} />
            </mesh>
            {/* Leg Column */}
            <mesh position={[0, 0.44, 0]} castShadow>
              <cylinderGeometry args={[0.06, 0.066, 0.68, 16]} />
              <meshStandardMaterial color="#1e293b" metalness={0.45} roughness={0.5} />
            </mesh>
            {/* Knee Guard */}
            <mesh position={[0, 0.43, 0.045]}>
              <boxGeometry args={[0.11, 0.1, 0.04]} />
              <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
            </mesh>
          </group>
        ))}

        {/* Waist Belt & Pelvis (y = 0.78..0.86) */}
        <mesh position={[0, 0.81, 0]} castShadow>
          <boxGeometry args={[0.34, 0.09, 0.22]} />
          <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.45} />
        </mesh>

        {/* Torso & High-Vis Safety Vest (y = 0.85..1.34) */}
        <mesh position={[0, 1.09, 0]} castShadow>
          <boxGeometry args={[0.38, 0.48, 0.23]} />
          <meshStandardMaterial color="#1e293b" metalness={0.45} roughness={0.45} />
        </mesh>
        {/* High-Vis Safety Vest Shell */}
        <mesh position={[0, 1.1, 0]} castShadow>
          <boxGeometry args={[0.4, 0.42, 0.245]} />
          <meshStandardMaterial color="#eab308" roughness={0.45} metalness={0.15} />
        </mesh>
        {/* High-Vis Reflective Safety Stripes */}
        <mesh position={[0, 1.0, 0]}>
          <boxGeometry args={[0.412, 0.045, 0.255]} />
          <meshStandardMaterial color="#e2e8f0" emissive="#38bdf8" emissiveIntensity={0.22} />
        </mesh>
        <mesh position={[0, 1.19, 0]}>
          <boxGeometry args={[0.412, 0.04, 0.255]} />
          <meshStandardMaterial color="#e2e8f0" emissive="#38bdf8" emissiveIntensity={0.22} />
        </mesh>
        {/* Chest Status Core */}
        <mesh position={[0, 1.11, 0.13]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.055, 0.055, 0.02, 24]} />
          <meshStandardMaterial
            ref={chestCoreMatRef}
            color={palette.accent}
            emissive={palette.accent}
            emissiveIntensity={0.85}
          />
        </mesh>

        {/* Neck Collar */}
        <mesh position={[0, 1.37, 0]}>
          <cylinderGeometry args={[0.055, 0.065, 0.08, 16]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
        </mesh>

        {/* Articulated Head + Safety Hard-Hat + Glowing Visor + Boom Mic (y = 1.46..1.72) */}
        <group ref={headRef} position={[0, 1.46, 0]}>
          {/* Head Chassis */}
          <mesh position={[0, 0.04, 0]} castShadow>
            <boxGeometry args={[0.22, 0.22, 0.22]} />
            <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.35} />
          </mesh>
          {/* Dark Visor Shield */}
          <mesh position={[0, 0.04, 0.112]}>
            <boxGeometry args={[0.19, 0.095, 0.022]} />
            <meshStandardMaterial color="#020617" metalness={0.8} roughness={0.18} />
          </mesh>
          {/* Glowing Eye-Bar */}
          <mesh position={[0, 0.042, 0.125]}>
            <boxGeometry args={[0.145, 0.032, 0.012]} />
            <meshStandardMaterial
              ref={visorMatRef}
              color={palette.accent}
              emissive={palette.accent}
              emissiveIntensity={1.0}
            />
          </mesh>
          {/* Industrial Safety Hard-Hat Shell */}
          <mesh position={[0, 0.13, 0]} castShadow>
            <sphereGeometry args={[0.145, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.25} roughness={0.3} />
          </mesh>
          {/* Hard-Hat Front Brim */}
          <mesh position={[0, 0.132, 0.11]} rotation={[0.14, 0, 0]}>
            <boxGeometry args={[0.22, 0.018, 0.1]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.25} roughness={0.3} />
          </mesh>
          {/* Hard-Hat Center Crest */}
          <mesh position={[0, 0.22, 0]}>
            <boxGeometry args={[0.04, 0.055, 0.2]} />
            <meshStandardMaterial color="#fbbf24" roughness={0.35} />
          </mesh>
          {/* Headset Ear-Cup & Boom Mic */}
          <mesh position={[0.125, 0.035, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.04, 0.04, 0.03, 16]} />
            <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0.115, 0.005, 0.075]} rotation={[0.4, -0.35, 0]}>
            <cylinderGeometry args={[0.006, 0.006, 0.14, 8]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.2} />
          </mesh>
          <mesh position={[0.07, -0.025, 0.132]}>
            <sphereGeometry args={[0.014, 10, 10]} />
            <meshStandardMaterial color={palette.accent} emissive={palette.accent} emissiveIntensity={0.6} />
          </mesh>
        </group>

        {/* Left Shoulder-Pivoted Articulated Arm */}
        <group ref={leftArmRef} position={[-0.25, 1.28, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.065, 14, 14]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.15, 0]} castShadow>
            <cylinderGeometry args={[0.048, 0.042, 0.26, 14]} />
            <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.45} />
          </mesh>
          <mesh position={[0, -0.29, 0]}>
            <sphereGeometry args={[0.046, 12, 12]} />
            <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.41, 0.02]} rotation={[-0.15, 0, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.034, 0.22, 14]} />
            <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.45} />
          </mesh>
          <mesh position={[0, -0.53, 0.04]}>
            <boxGeometry args={[0.065, 0.08, 0.075]} />
            <meshStandardMaterial color="#0f172a" roughness={0.6} />
          </mesh>
        </group>

        {/* Right Shoulder-Pivoted Articulated Arm */}
        <group ref={rightArmRef} position={[0.25, 1.28, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.065, 14, 14]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.15, 0]} castShadow>
            <cylinderGeometry args={[0.048, 0.042, 0.26, 14]} />
            <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.45} />
          </mesh>
          <mesh position={[0, -0.29, 0]}>
            <sphereGeometry args={[0.046, 12, 12]} />
            <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.41, 0.02]} rotation={[-0.15, 0, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.034, 0.22, 14]} />
            <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.45} />
          </mesh>
          <mesh position={[0, -0.53, 0.04]}>
            <boxGeometry args={[0.065, 0.08, 0.075]} />
            <meshStandardMaterial color="#0f172a" roughness={0.6} />
          </mesh>
        </group>
      </group>

      {/* Yaw-Billboarded 1024x512 CanvasTexture Dialogue Board */}
      <group ref={boardRef} position={boardOffset}>
        {/* Framed Backing Chassis */}
        <mesh>
          <boxGeometry args={[1.68, 0.82, 0.032]} />
          <meshStandardMaterial color="#0f172a" metalness={0.45} roughness={0.5} />
        </mesh>
        {/* Front 1024x512 Dialogue Surface */}
        <mesh position={[0, 0, 0.019]}>
          <planeGeometry args={[1.65, 0.78]} />
          <meshBasicMaterial map={texture} />
        </mesh>
      </group>
    </group>
  );
}
