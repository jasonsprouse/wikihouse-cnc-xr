import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

export interface WorkshopEnvironmentProps {
  floorSize?: [number, number];
  zoneSize?: [number, number];
  lightStripY?: number;
  bayTint?: string;
}

/**
 * Reusable pure Three.js workshop environment:
 * - Procedural 512x512 brushed concrete diffuse + roughness map (roughness 0.88, metalness 0.05)
 * - Safety yellow/black diagonal hazard floor zoning tape border
 * - Overhead aluminum linear bay light strips at y=3.15 with emissive diffusers
 * - Soft hemisphere/ambient/directional fill lighting
 * Zero @react-three/drei <Html> usage; all textures are disposed on unmount.
 */
export function WorkshopEnvironment({
  floorSize = [16, 16],
  zoneSize = [5.4, 4.4],
  lightStripY = 3.15,
}: WorkshopEnvironmentProps) {
  const { diffuseTex, roughnessTex, hazardTex } = useMemo(() => {
    // 1. Brushed concrete diffuse + roughness 512x512 CanvasTextures
    const diffCanvas = document.createElement('canvas');
    diffCanvas.width = 512;
    diffCanvas.height = 512;
    const dCtx = diffCanvas.getContext('2d');

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = 512;
    roughCanvas.height = 512;
    const rCtx = roughCanvas.getContext('2d');

    if (dCtx && rCtx) {
      dCtx.fillStyle = '#151d2e';
      dCtx.fillRect(0, 0, 512, 512);

      rCtx.fillStyle = '#d8d8d8';
      rCtx.fillRect(0, 0, 512, 512);

      // Deterministic brushed trowel grain (no Math.random flicker)
      for (let i = 0; i < 1600; i++) {
        const x = (i * 197) % 512;
        const y = (i * 313) % 512;
        const len = 18 + (i % 44);
        const shade = 18 + (i % 14);
        dCtx.fillStyle = `rgba(${shade + 6}, ${shade + 14}, ${shade + 28}, 0.16)`;
        dCtx.fillRect(x, y, len, 1.5);

        const rVal = 195 + (i % 48);
        rCtx.fillStyle = `rgba(${rVal}, ${rVal}, ${rVal}, 0.22)`;
        rCtx.fillRect(x, y, len, 2);
      }

      // Subtle slab control joints
      dCtx.strokeStyle = 'rgba(7, 11, 20, 0.55)';
      dCtx.lineWidth = 2;
      dCtx.strokeRect(1, 1, 510, 510);
      dCtx.beginPath();
      dCtx.moveTo(256, 0);
      dCtx.lineTo(256, 512);
      dCtx.moveTo(0, 256);
      dCtx.lineTo(512, 256);
      dCtx.stroke();
    }

    const dTex = new THREE.CanvasTexture(diffCanvas);
    dTex.colorSpace = THREE.SRGBColorSpace;
    dTex.wrapS = THREE.RepeatWrapping;
    dTex.wrapT = THREE.RepeatWrapping;
    dTex.repeat.set(6, 6);
    dTex.anisotropy = 4;

    const rTex = new THREE.CanvasTexture(roughCanvas);
    rTex.wrapS = THREE.RepeatWrapping;
    rTex.wrapT = THREE.RepeatWrapping;
    rTex.repeat.set(6, 6);

    // 2. Safety yellow/black diagonal hazard floor tape CanvasTexture
    const hazCanvas = document.createElement('canvas');
    hazCanvas.width = 256;
    hazCanvas.height = 64;
    const hCtx = hazCanvas.getContext('2d');
    if (hCtx) {
      hCtx.fillStyle = '#eab308';
      hCtx.fillRect(0, 0, 256, 64);
      hCtx.fillStyle = '#0f172a';
      for (let x = -64; x < 320; x += 48) {
        hCtx.beginPath();
        hCtx.moveTo(x, 64);
        hCtx.lineTo(x + 24, 64);
        hCtx.lineTo(x + 56, 0);
        hCtx.lineTo(x + 32, 0);
        hCtx.closePath();
        hCtx.fill();
      }
    }
    const hTex = new THREE.CanvasTexture(hazCanvas);
    hTex.colorSpace = THREE.SRGBColorSpace;
    hTex.wrapS = THREE.RepeatWrapping;
    hTex.wrapT = THREE.ClampToEdgeWrapping;
    hTex.repeat.set(14, 1);

    return { diffuseTex: dTex, roughnessTex: rTex, hazardTex: hTex };
  }, []);

  useEffect(() => {
    return () => {
      diffuseTex.dispose();
      roughnessTex.dispose();
      hazardTex.dispose();
    };
  }, [diffuseTex, roughnessTex, hazardTex]);

  const [floorW, floorD] = floorSize;
  const [zoneW, zoneD] = zoneSize;
  const tapeWidth = 0.085;

  return (
    <group>
      {/* Soft Shop Environment Fill Lighting */}
      <ambientLight intensity={0.22} />
      <hemisphereLight args={['#e2e8f0', '#0f172a', 0.45]} />
      <directionalLight position={[-3.5, 5.5, 3.5]} intensity={0.45} color="#f8fafc" />
      <directionalLight position={[4.0, 4.5, -3.5]} intensity={0.35} color="#38bdf8" />

      {/* Procedural Brushed Concrete Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[floorW, floorD]} />
        <meshStandardMaterial
          map={diffuseTex}
          roughnessMap={roughnessTex}
          roughness={0.88}
          metalness={0.05}
        />
      </mesh>

      {/* Safety Yellow/Black Diagonal Hazard Floor Zoning Tape Border */}
      <group position={[0, 0.004, 0]}>
        {/* Front & Back Tape */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, zoneD / 2]}>
          <planeGeometry args={[zoneW + tapeWidth, tapeWidth]} />
          <meshStandardMaterial map={hazardTex} roughness={0.65} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -zoneD / 2]}>
          <planeGeometry args={[zoneW + tapeWidth, tapeWidth]} />
          <meshStandardMaterial map={hazardTex} roughness={0.65} />
        </mesh>
        {/* Left & Right Tape */}
        <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[-zoneW / 2, 0, 0]}>
          <planeGeometry args={[zoneD, tapeWidth]} />
          <meshStandardMaterial map={hazardTex} roughness={0.65} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[zoneW / 2, 0, 0]}>
          <planeGeometry args={[zoneD, tapeWidth]} />
          <meshStandardMaterial map={hazardTex} roughness={0.65} />
        </mesh>
      </group>

      {/* Overhead Aluminum Linear Bay Light Strips (y=3.15) */}
      {[-0.95, 0.95].map((lz, idx) => (
        <group key={`light-strip-${idx}`} position={[0, lightStripY, lz]}>
          {/* Suspension Rods */}
          {[-1.2, 1.2].map((rx, rIdx) => (
            <mesh key={`rod-${rIdx}`} position={[rx, 0.28, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.56, 8]} />
              <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.3} />
            </mesh>
          ))}
          {/* Extruded Aluminum Housing */}
          <mesh position={[0, 0.025, 0]}>
            <boxGeometry args={[3.2, 0.055, 0.14]} />
            <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.28} />
          </mesh>
          {/* Emissive LED Diffuser Lens */}
          <mesh position={[0, -0.008, 0]}>
            <boxGeometry args={[3.12, 0.016, 0.11]} />
            <meshStandardMaterial
              color="#f8fafc"
              emissive="#f8fafc"
              emissiveIntensity={1.15}
              roughness={0.2}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
