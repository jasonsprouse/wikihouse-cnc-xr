import type {
  LaserPartSpec,
  LinearCutPiece,
  MachinedOperationSpec,
  WeldmentSummary,
} from '../makerspace/types';
import type { FlatPartSpec, PartFeature } from '../skylark/types';
import { CHASSIS_MATERIALS, ROBOT_BASES, ROBOT_PAYLOADS } from './robotCatalog';
import type {
  RobotBomResult,
  RobotCotsLineItem,
  RobotFleetPlan,
} from './types';

function makeWoodPart(params: {
  partUid: string;
  unitCode: string;
  blockCode: string;
  role: string;
  label: string;
  widthMm: number;
  heightMm: number;
  pocketW?: number;
  pocketH?: number;
}): FlatPartSpec {
  const { widthMm, heightMm } = params;
  const features: PartFeature[] = [
    {
      kind: 'SLOT',
      layer: '3_ANYTOOL_CUTTHROUGH_INSIDE',
      xMm: Math.round(widthMm * 0.14),
      yMm: Math.round(heightMm * 0.44),
      widthMm: Math.max(40, Math.round(widthMm * 0.18)),
      heightMm: 22,
      depthMm: 18,
    },
    {
      kind: 'SCREW_MARK',
      layer: '2_ANYTOOL_1MMDEEP_SCREWMARKS',
      xMm: 24,
      yMm: 24,
      widthMm: 6,
      heightMm: 6,
      depthMm: 1,
      diameterMm: 6,
    },
    {
      kind: 'SCREW_MARK',
      layer: '2_ANYTOOL_1MMDEEP_SCREWMARKS',
      xMm: Math.max(30, widthMm - 24),
      yMm: Math.max(30, heightMm - 24),
      widthMm: 6,
      heightMm: 6,
      depthMm: 1,
      diameterMm: 6,
    },
  ];

  let pocketAreaMm2 = 0;
  if (params.pocketW && params.pocketH) {
    features.push({
      kind: 'HALF_MILL_POCKET',
      layer: '5_ANYTOOL_HALF_MILL_9MM_INSIDE',
      xMm: Math.round((widthMm - params.pocketW) / 2),
      yMm: Math.round((heightMm - params.pocketH) / 2),
      widthMm: params.pocketW,
      heightMm: params.pocketH,
      depthMm: 9,
    });
    pocketAreaMm2 = params.pocketW * params.pocketH;
  }

  return {
    partUid: params.partUid,
    buildingId: 'ROBOT_FLEET',
    buildingCode: `[ROBOT] ${params.unitCode}`,
    blockCode: params.blockCode,
    blockCategory: 'FLOOR',
    partRole: params.role,
    label: params.label,
    widthMm,
    heightMm,
    thicknessMm: 18,
    grainLocked: false,
    material: 'SPRUCE_PLY_18',
    features,
    perimeterCutMm: 2 * (widthMm + heightMm),
    insideCutMm: 2 * (Math.max(40, Math.round(widthMm * 0.18)) + 22),
    pocketAreaMm2,
    engraveChars: params.partUid.length + params.label.length,
    screwMarksCount: 8,
  };
}

/**
 * Derives 18 mm Birch/Spruce CNC Router parts for modular robot decks, battery trays,
 * payload enclosure panels, and interlocking WikiHouse-style robot chassis welding jigs.
 */
export function deriveRobotWoodParts(fleet: RobotFleetPlan): FlatPartSpec[] {
  const unit = fleet.activeUnit;
  const base = ROBOT_BASES[unit.baseId];
  const payload = ROBOT_PAYLOADS[unit.payloadId];
  const mat = CHASSIS_MATERIALS[unit.chassisMaterial];
  const parts: FlatPartSpec[] = [];

  for (let u = 1; u <= unit.quantity; u++) {
    const tag = `${unit.unitCode}-U${String(u).padStart(2, '0')}`;

    // 1. Primary Structural Battery & Electronics Deck / Torso Spine
    parts.push(
      makeWoodPart({
        partUid: `RBT-WOOD-DECK-${u}`,
        unitCode: unit.unitCode,
        blockCode: 'RBT-DECK',
        role: 'ROBOT_CHASSIS_DECK',
        label: `${tag} ${
          unit.baseId === 'QUADRUPED_WHEEL_DOG'
            ? 'Torso Spine & Side Cheeks'
            : unit.baseId === 'REBAR_H2_QUADRUPED_ARM'
              ? '48V LiFePO₄ & Dorsal H₂ Cradle Deck'
              : '48V Structural Deck'
        } (${mat.shortLabel})`,
        widthMm: base.lengthMm - 40,
        heightMm: base.widthMm - 40,
        pocketW: Math.min(340, base.lengthMm - 180),
        pocketH: Math.min(200, base.widthMm - 140),
      })
    );

    // 2. DIY Birch Plywood Articulated Quadruped Limbs + Head/Tail OR Extra Wood Structural Ribs
    if (unit.baseId === 'QUADRUPED_WHEEL_DOG' && unit.chassisMaterial !== 'ALUMINUM_COMPOSITE') {
      // 4 upper thigh links + 4 lower shin wheel-fork links + 2 torso side plates + head/ears/tail
      for (let leg = 1; leg <= 4; leg++) {
        parts.push(
          makeWoodPart({
            partUid: `RBT-WOOD-THIGH-${u}-${leg}`,
            unitCode: unit.unitCode,
            blockCode: 'RBT-LEG',
            role: 'QUADRUPED_UPPER_LINK',
            label: `${tag} Upper Leg Link #${leg} (18 mm Birch)`,
            widthMm: 310,
            heightMm: 105,
          }),
          makeWoodPart({
            partUid: `RBT-WOOD-SHIN-${u}-${leg}`,
            unitCode: unit.unitCode,
            blockCode: 'RBT-LEG',
            role: 'QUADRUPED_LOWER_FORK',
            label: `${tag} Lower Wheel-Fork Link #${leg} (18 mm Birch)`,
            widthMm: 295,
            heightMm: 95,
          })
        );
      }
      parts.push(
        makeWoodPart({
          partUid: `RBT-WOOD-CHEEK-L-${u}`,
          unitCode: unit.unitCode,
          blockCode: 'RBT-TORSO',
          role: 'QUADRUPED_TORSO_SHELL',
          label: `${tag} Torso Side Shell L (PCB Mount)`,
          widthMm: base.lengthMm - 20,
          heightMm: 230,
        }),
        makeWoodPart({
          partUid: `RBT-WOOD-CHEEK-R-${u}`,
          unitCode: unit.unitCode,
          blockCode: 'RBT-TORSO',
          role: 'QUADRUPED_TORSO_SHELL',
          label: `${tag} Torso Side Shell R`,
          widthMm: base.lengthMm - 20,
          heightMm: 230,
        }),
        makeWoodPart({
          partUid: `RBT-WOOD-HEAD-${u}`,
          unitCode: unit.unitCode,
          blockCode: 'RBT-HEAD',
          role: 'QUADRUPED_HEAD_TAIL',
          label: `${tag} Sensor Head, Ears & Tail Profile`,
          widthMm: 260,
          heightMm: 210,
        })
      );
    } else if (unit.chassisMaterial === 'BIRCH_PLY_DIY') {
      // DIY Birch Plywood Chassis Side-Rails & Rib Bulkheads for wheeled rovers
      for (let r = 1; r <= 4; r++) {
        parts.push(
          makeWoodPart({
            partUid: `RBT-WOOD-RIB-${u}-${r}`,
            unitCode: unit.unitCode,
            blockCode: 'RBT-FRAME',
            role: 'WOOD_CHASSIS_RIB',
            label: `${tag} Interlocking Birch Chassis Rib #${r}`,
            widthMm: base.lengthMm - 60,
            heightMm: 165,
          })
        );
      }
    }

    // 3. Service Belly Pan / Underbelly Battery Cradle
    parts.push(
      makeWoodPart({
        partUid: `RBT-WOOD-BELLY-${u}`,
        unitCode: unit.unitCode,
        blockCode: 'RBT-BELLY',
        role: 'ROBOT_BELLY_PAN',
        label: `${tag} Underbelly Battery Cradle Pan`,
        widthMm: base.lengthMm - 90,
        heightMm: Math.max(220, base.widthMm - 90),
      })
    );

    // 4. Payload Module Enclosure / Structural Panels (scaled by chassis material)
    const woodPanelQty = Math.max(1, Math.round(payload.woodPanelsCount * (unit.chassisMaterial === 'ALUMINUM_COMPOSITE' ? 0.5 : 1.0)));
    for (let p = 1; p <= woodPanelQty; p++) {
      parts.push(
        makeWoodPart({
          partUid: `RBT-WOOD-PAY-${u}-${p}`,
          unitCode: unit.unitCode,
          blockCode: 'RBT-PAYLOAD',
          role: `PAYLOAD_${payload.id}`,
          label: `${tag} ${payload.name} Panel #${p}`,
          widthMm: Math.min(820, Math.max(260, payload.depthMm)),
          heightMm: Math.min(620, Math.max(220, Math.round(payload.heightMm * 0.72))),
        })
      );
    }
  }

  // Reusable Interlocking WikiHouse-Style Chassis Welding & Assembly Jig
  if (unit.includeAssemblyJig) {
    parts.push(
      makeWoodPart({
        partUid: 'RBT-JIG-BASE-01',
        unitCode: unit.unitCode,
        blockCode: 'RBT-JIG',
        role: 'ROBOT_ASSEMBLY_JIG',
        label: `${unit.unitCode} Chassis Fixture Jig Base`,
        widthMm: base.lengthMm + 140,
        heightMm: base.widthMm + 140,
      }),
      makeWoodPart({
        partUid: 'RBT-JIG-RIB-L',
        unitCode: unit.unitCode,
        blockCode: 'RBT-JIG',
        role: 'ROBOT_ASSEMBLY_JIG',
        label: `${unit.unitCode} Axle Alignment Rib L`,
        widthMm: base.lengthMm + 80,
        heightMm: 220,
      }),
      makeWoodPart({
        partUid: 'RBT-JIG-RIB-R',
        unitCode: unit.unitCode,
        blockCode: 'RBT-JIG',
        role: 'ROBOT_ASSEMBLY_JIG',
        label: `${unit.unitCode} Axle Alignment Rib R`,
        widthMm: base.lengthMm + 80,
        heightMm: 220,
      })
    );
  }

  return parts;
}

/**
 * Derives 2D Laser Cutter parts (4 mm S275 mild steel brackets & universal ISO quick-swap
 * payload plates + 6 mm cast acrylic LiDAR / optical sensor domes & alignment gauges).
 */
export function deriveRobotLaserParts(fleet: RobotFleetPlan): LaserPartSpec[] {
  const unit = fleet.activeUnit;
  const base = ROBOT_BASES[unit.baseId];
  const payload = ROBOT_PAYLOADS[unit.payloadId];
  const parts: LaserPartSpec[] = [];

  for (let u = 1; u <= unit.quantity; u++) {
    const code = `[ROBOT] ${unit.unitCode}-U${String(u).padStart(2, '0')}`;

    // 1. Universal ISO Quick-Swap Payload Interface Plate (Base + Payload mating pair)
    const plateCount = unit.includeSpareQuickSwapPlate ? 3 : 2;
    for (let k = 1; k <= plateCount; k++) {
      parts.push({
        partUid: `RBT-LSR-ISO-${u}-${k}`,
        buildingCode: code,
        name: `Universal Quick-Swap ISO Payload Plate (${base.id})`,
        material: 'MILD_STEEL_4MM',
        thicknessMm: 4,
        widthMm: 340,
        heightMm: 340,
        perimeterMm: 1680,
        pierceCount: 13,
        internalHolesCount: 12,
        assistGas: 'O2',
        purpose: 'Standardized mechanical & power-bus dock allowing instant module swap',
      });
    }

    // 2. BLDC Motor & Hub Mount Plates (1 per wheel)
    for (let w = 1; w <= base.wheelCount; w++) {
      parts.push({
        partUid: `RBT-LSR-MTR-${u}-${w}`,
        buildingCode: code,
        name: `BLDC Drive Motor & Axle Mount Plate (${base.axleDiameterMm} mm)`,
        material: 'MILD_STEEL_4MM',
        thicknessMm: 4,
        widthMm: 165,
        heightMm: 150,
        perimeterMm: 860,
        pierceCount: 9,
        internalHolesCount: 8,
        assistGas: 'O2',
        purpose: 'Precision concentric wheel-drive mounting bracket welded/bolted to chassis',
      });
    }

    // 3. Chassis Corner Gussets & 48V Battery Bulkhead Brackets (4 per unit)
    for (let g = 1; g <= 4; g++) {
      parts.push({
        partUid: `RBT-LSR-GUS-${u}-${g}`,
        buildingCode: code,
        name: 'Modular Chassis Corner Gusset & 48V Battery Retention Bracket',
        material: 'MILD_STEEL_4MM',
        thicknessMm: 4,
        widthMm: 150,
        heightMm: 130,
        perimeterMm: 640,
        pierceCount: 6,
        internalHolesCount: 5,
        assistGas: 'O2',
        purpose: 'Reinforces welded steel chassis corners and secures 48V LiFePO4 pack',
      });
    }

    // 4. Payload-Specific Steel Mounting Brackets
    for (let p = 1; p <= Math.min(4, payload.laserPlatesCount); p++) {
      parts.push({
        partUid: `RBT-LSR-PAY-${u}-${p}`,
        buildingCode: code,
        name: `${payload.name} Structural Bracket #${p}`,
        material: 'MILD_STEEL_4MM',
        thicknessMm: 4,
        widthMm: 190,
        heightMm: 140,
        perimeterMm: 780,
        pierceCount: 7,
        internalHolesCount: 6,
        assistGas: 'O2',
        purpose: `Connects ${payload.name} sub-frame onto universal ISO payload plate`,
      });
    }

    // 5. 1/4" (6.35 mm) Mild Steel Laser/Plasma-Cut Arm Gussets, Slewing Ring Base & ISO 9409-1 Plate
    if (
      unit.baseId === 'REBAR_H2_QUADRUPED_ARM' ||
      unit.payloadId === 'REBAR_4DOF_ARM' ||
      unit.chassisMaterial === 'ASTM_A706_REBAR_TRUSS'
    ) {
      parts.push(
        {
          partUid: `RBT-LSR6-SLEW-${u}`,
          buildingCode: code,
          name: '150 mm Slewing-Ring Base & Slew Worm-Gear Mount Plate (1/4" / 6.35 mm Steel)',
          material: 'MILD_STEEL_6_35MM',
          thicknessMm: 6.35,
          widthMm: 260,
          heightMm: 260,
          perimeterMm: 1340,
          pierceCount: 13,
          internalHolesCount: 12,
          assistGas: 'O2',
          purpose: 'Anchors 150 mm slewing ring bearing + pillow blocks to welded #4 rebar turret',
        },
        {
          partUid: `RBT-LSR6-ISO9409-${u}`,
          buildingCode: code,
          name: 'ISO 9409-1 Modular Quick-Change End-Effector Wrist Plate (1/4" / 6.35 mm Steel)',
          material: 'MILD_STEEL_6_35MM',
          thicknessMm: 6.35,
          widthMm: 140,
          heightMm: 140,
          perimeterMm: 620,
          pierceCount: 9,
          internalHolesCount: 8,
          assistGas: 'O2',
          purpose: 'Standardized ISO 9409-1-50-4-M6 flange for parallel gripper & field tools',
        }
      );
      for (let ag = 1; ag <= 6; ag++) {
        parts.push({
          partUid: `RBT-LSR6-GUS-${u}-${ag}`,
          buildingCode: code,
          name: `4-DOF Rebar-Truss Arm Joint Gusset & Clevis Lug #${ag} (1/4" / 6.35 mm Steel)`,
          material: 'MILD_STEEL_6_35MM',
          thicknessMm: 6.35,
          widthMm: 175,
          heightMm: 135,
          perimeterMm: 780,
          pierceCount: 7,
          internalHolesCount: 6,
          assistGas: 'O2',
          purpose: 'Connects #4 rebar boom/forearm chords to 24V/48V linear actuators & Grade 8 clevis pins',
        });
      }
    }

    // 6. Cast Acrylic 6 mm — 360° LiDAR Optical Shroud Ring, Sensor Window & Telemetry Faceplate
    parts.push(
      {
        partUid: `RBT-ACR-LIDAR-${u}`,
        buildingCode: code,
        name: '360° Safety LiDAR Optical Guard & Sensor Dome Ring (6 mm Acrylic)',
        material: 'CAST_ACRYLIC_6MM',
        thicknessMm: 6,
        widthMm: 220,
        heightMm: 220,
        perimeterMm: 940,
        pierceCount: 7,
        internalHolesCount: 6,
        assistGas: 'COMPRESSED_AIR',
        purpose: 'Optical-grade laser-cut LiDAR protective guard & status LED diffuser',
      },
      {
        partUid: `RBT-ACR-HMI-${u}`,
        buildingCode: code,
        name: 'E-Stop / BMS Status Bezel & Optical Depth-Camera Window (6 mm Acrylic)',
        material: 'CAST_ACRYLIC_6MM',
        thicknessMm: 6,
        widthMm: 240,
        heightMm: 150,
        perimeterMm: 860,
        pierceCount: 6,
        internalHolesCount: 5,
        assistGas: 'COMPRESSED_AIR',
        purpose: 'Front sensor aperture window & illuminated E-Stop status panel',
      }
    );
  }

  return parts;
}

/**
 * Derives 1D 6,000 mm tube stock cut pieces & weldments for the modular robot chassis & roll cage.
 */
export function deriveRobotWeldingSpec(fleet: RobotFleetPlan): {
  weldments: WeldmentSummary[];
  pieces: LinearCutPiece[];
} {
  const unit = fleet.activeUnit;
  const base = ROBOT_BASES[unit.baseId];
  const payload = ROBOT_PAYLOADS[unit.payloadId];
  const isRebarArch =
    unit.baseId === 'REBAR_H2_QUADRUPED_ARM' ||
    unit.chassisMaterial === 'ASTM_A706_REBAR_TRUSS' ||
    unit.payloadId === 'REBAR_4DOF_ARM';
  const pieces: LinearCutPiece[] = [];
  const rebarGradeLabel = 'ASTM A706 Low-Alloy Weldable';
  const trussProfile = isRebarArch ? '#4 (12 mm) ASTM A706 Rebar' : base.chassisTubeProfile;
  const trussMatGrade = isRebarArch ? rebarGradeLabel : 'S275JR Steel';

  for (let u = 1; u <= unit.quantity; u++) {
    const code = `[ROBOT] ${unit.unitCode}-U${String(u).padStart(2, '0')}`;
    // 2 longitudinal chassis rails + 3 cross-members + 2 payload/arm struts
    for (let r = 1; r <= 2; r++) {
      pieces.push({
        pieceUid: `RBT-WLD-RAIL-${u}-${r}`,
        buildingCode: code,
        assemblyName: `${base.name} Longitudinal Chassis Chord`,
        profile: trussProfile,
        materialGrade: trussMatGrade,
        lengthMm: base.lengthMm,
        operation: 'WELDING',
        toleranceMm: 0.8,
        notes: isRebarArch
          ? 'ASTM A706 weldable rebar chord (NO ASTM A615!); MIG/TIG tack in CNC birch jig'
          : 'Miter 45° ends on cold saw; TIG/MIG tack inside CNC assembly jig',
      });
    }
    for (let c = 1; c <= 3; c++) {
      pieces.push({
        pieceUid: `RBT-WLD-XBAR-${u}-${c}`,
        buildingCode: code,
        assemblyName: `${base.name} Cross-Member & Battery/H2 Bay Rail`,
        profile: trussProfile,
        materialGrade: trussMatGrade,
        lengthMm: base.widthMm - 80,
        operation: 'WELDING',
        toleranceMm: 0.8,
        notes: isRebarArch
          ? 'Keep dorsal fuel-cell bay OPEN-TOP for natural H2 upward ventilation (no solid roof)'
          : 'Full penetration fillet weld; verify diagonal squareness <= 1.5 mm',
      });
    }
    for (let m = 1; m <= 2; m++) {
      pieces.push({
        pieceUid: `RBT-WLD-MAST-${u}-${m}`,
        buildingCode: code,
        assemblyName: `${payload.name} Frame Strut`,
        profile: trussProfile,
        materialGrade: trussMatGrade,
        lengthMm: Math.max(380, Math.round(payload.heightMm * 0.85)),
        operation: 'WELDING',
        toleranceMm: 1.0,
        notes: 'Welded to quick-swap payload / slewing-ring frame',
      });
    }

    if (isRebarArch) {
      // Additional ~14.1 m of #4 ASTM A706 rebar truss chords (total ~18.3 m / ~60 ft per robot!)
      for (let d = 1; d <= 8; d++) {
        pieces.push({
          pieceUid: `RBT-RBR-DIAG-${u}-${d}`,
          buildingCode: code,
          assemblyName: 'Space-Frame Diagonal & Wheel-Leg Truss Strut',
          profile: '#4 (12 mm) ASTM A706 Rebar',
          materialGrade: rebarGradeLabel,
          lengthMm: 520,
          operation: 'WELDING',
          toleranceMm: 1.0,
          notes: 'Triangulated Warren-truss shear diagonal; AWS D1.4 low-hydrogen weld',
        });
      }
      for (let arm = 1; arm <= 6; arm++) {
        pieces.push({
          pieceUid: `RBT-RBR-ARM-${u}-${arm}`,
          buildingCode: code,
          assemblyName: '4-DOF Manipulator Triangular Boom/Forearm Chord',
          profile: '#4 (12 mm) ASTM A706 Rebar',
          materialGrade: rebarGradeLabel,
          lengthMm: 620,
          operation: 'WELDING',
          toleranceMm: 0.8,
          notes: 'Welded to 1/4" (6.35 mm) laser-cut steel arm gusset nodes',
        });
      }
      for (let leg = 1; leg <= 8; leg++) {
        pieces.push({
          pieceUid: `RBT-RBR-LEG-${u}-${leg}`,
          buildingCode: code,
          assemblyName: 'Wheel-Legged Suspension Truss Member',
          profile: '#4 (12 mm) ASTM A706 Rebar',
          materialGrade: rebarGradeLabel,
          lengthMm: 460,
          operation: 'WELDING',
          toleranceMm: 0.8,
          notes: 'Articulated thigh/shin truss link with 4140 pivot bushing',
        });
      }
      for (let guard = 1; guard <= 4; guard++) {
        pieces.push({
          pieceUid: `RBT-RBR-H2BAY-${u}-${guard}`,
          buildingCode: code,
          assemblyName: 'Open-Top Dorsal H2 PEM Guard Rail (Ventilated Cage)',
          profile: '#4 (12 mm) ASTM A706 Rebar',
          materialGrade: rebarGradeLabel,
          lengthMm: 580,
          operation: 'WELDING',
          toleranceMm: 1.0,
          notes: 'Protective roll-bar around air-cooled PEM stack; top remains open for H2 venting',
        });
      }
    }
  }

  const weldments: WeldmentSummary[] = [
    {
      weldmentCode: `WLD-RBT-${base.id}`,
      name: `[ROBOT] ${base.name} Modular Chassis Sub-Frame`,
      quantity: unit.quantity,
      steelProfile: trussProfile,
      filletSizeMm: isRebarArch ? 6 : 5,
      weldLengthMPerUnit: isRebarArch
        ? 4.8
        : +(((base.lengthMm * 2 + base.widthMm * 3) / 1000) * 0.65).toFixed(1),
      process: 'MIG_GMAW',
    },
    {
      weldmentCode: `WLD-PAY-${payload.id.slice(0, 6)}`,
      name: `[ROBOT] ${payload.name} ${isRebarArch ? 'Truss Boom & Open-Top H2 Roll Cage' : 'Roll-Cage & Dock Weldment'}`,
      quantity: unit.quantity,
      steelProfile: trussProfile,
      filletSizeMm: isRebarArch ? 5 : 4,
      weldLengthMPerUnit: +(payload.weldTubeMeters * 0.55).toFixed(1),
      process: 'TIG_GTAW',
    },
  ];

  return { weldments, pieces };
}

/**
 * Derives precision lathe & CNC mill operations (4140 drive axles, H7 bearing housings,
 * 6061-T6 actuator flanges, quick-release locking pins) packed onto 3,000 mm bar stock.
 */
export function deriveRobotMachiningSpec(fleet: RobotFleetPlan): {
  operations: MachinedOperationSpec[];
  pieces: LinearCutPiece[];
} {
  const unit = fleet.activeUnit;
  const base = ROBOT_BASES[unit.baseId];
  const payload = ROBOT_PAYLOADS[unit.payloadId];

  const rpm = (vcMMin: number, diaMm: number) =>
    Math.round((vcMMin * 1000) / (Math.PI * diaMm));

  const operations: MachinedOperationSpec[] = [
    {
      partCode: 'MCH-RBT-AXLE',
      name: `[ROBOT] ${base.name} 4140 Drive Axles (Ø${base.axleDiameterMm} mm Keyed)`,
      quantity: unit.quantity * base.wheelCount,
      machine: 'ENGINE_LATHE',
      stockProfile: `Ø${base.axleDiameterMm + 10} mm Round Bar`,
      materialGrade: '4140 Alloy Steel',
      cutLengthMm: 145,
      cuttingSpeedMMin: 110,
      recommendedRpm: rpm(110, base.axleDiameterMm + 10),
      toleranceSpec: `Ø${base.axleDiameterMm}.00 h6 (±0.015 mm)`,
      cycleMinPerUnit: 8.5,
    },
    {
      partCode: 'MCH-RBT-HUB',
      name: '[ROBOT] Precision Wheel Bearing Housings (Ø20 H7 Bore)',
      quantity: unit.quantity * base.wheelCount,
      machine: 'CNC_VMC_MILL',
      stockProfile: 'Ø60 mm Round Bar',
      materialGrade: '6061-T6 Aluminum',
      cutLengthMm: 48,
      cuttingSpeedMMin: 260,
      recommendedRpm: rpm(260, 16),
      toleranceSpec: 'Ø20.00 H7 (±0.02 mm)',
      cycleMinPerUnit: 7.0,
    },
    {
      partCode: 'MCH-RBT-LATCH',
      name: `[ROBOT] Quick-Swap Payload Locking Pins (${payload.name})`,
      quantity: unit.quantity * Math.max(4, Math.round(payload.machinedPartsCount / 2)),
      machine: 'ENGINE_LATHE',
      stockProfile: 'Ø20 mm Round Bar',
      materialGrade: '304 Stainless Steel',
      cutLengthMm: 72,
      cuttingSpeedMMin: 75,
      recommendedRpm: rpm(75, 20),
      toleranceSpec: 'Ø16.00 g6 (±0.02 mm)',
      cycleMinPerUnit: 4.0,
    },
  ];

  if (unit.baseId === 'REBAR_H2_QUADRUPED_ARM' || unit.payloadId === 'REBAR_4DOF_ARM') {
    operations.push({
      partCode: 'MCH-ARM-SLEW',
      name: '[ROBOT] 150 mm Slewing-Ring Pillow Block & Grade 8 Clevis Pins',
      quantity: unit.quantity * 6,
      machine: 'CNC_VMC_MILL',
      stockProfile: 'Ø40 mm Round Bar',
      materialGrade: '4140 Alloy Steel',
      cutLengthMm: 88,
      cuttingSpeedMMin: 110,
      recommendedRpm: rpm(110, 40),
      toleranceSpec: 'Ø20.00 H7 / Grade 8 Clevis',
      cycleMinPerUnit: 6.5,
    });
  }

  const pieces: LinearCutPiece[] = [];
  for (const op of operations) {
    for (let i = 1; i <= op.quantity; i++) {
      pieces.push({
        pieceUid: `${op.partCode}-${String(i).padStart(3, '0')}`,
        buildingCode: `[ROBOT] ${unit.unitCode}`,
        assemblyName: op.name,
        profile: op.stockProfile,
        materialGrade: op.materialGrade,
        lengthMm: op.cutLengthMm,
        operation: 'MACHINING',
        toleranceMm: 0.02,
        notes: `${op.machine} @ ${op.recommendedRpm} RPM (${op.toleranceSpec})`,
      });
    }
  }

  return { operations, pieces };
}

/**
 * Computes full COTS mechatronics/power BOM and microfactory in-house CapEx savings vs OEM robots.
 */
export function deriveRobotCotsBom(fleet: RobotFleetPlan): RobotBomResult {
  const unit = fleet.activeUnit;
  const base = ROBOT_BASES[unit.baseId];
  const payload = ROBOT_PAYLOADS[unit.payloadId];
  const mat = CHASSIS_MATERIALS[unit.chassisMaterial];
  const qty = Math.max(1, unit.quantity);

  const woodPartsCount = deriveRobotWoodParts(fleet).length;
  const laserPartsCount = deriveRobotLaserParts(fleet).length;
  const weldPiecesCount = deriveRobotWeldingSpec(fleet).pieces.length;
  const machPartsCount = deriveRobotMachiningSpec(fleet).pieces.length;

  const batteryCost = Math.round(base.batteryCapacityAh * 24 + 260); // 48V LiFePO4 cells + Smart BMS + pre-charge
  const cotsItems: RobotCotsLineItem[] = [
    {
      sku: `PWR-48V-${base.batteryCapacityAh}AH`,
      category: 'POWER_BMS',
      name: `48V ${base.batteryCapacityAh}Ah LiFePO₄ Pack + Smart BMS & 50 Ω Pre-Charge Contactor`,
      spec: 'UN38.3 prismatic cells, CAN-FD BMS, active balancing (< 30 mV), dual fuse',
      qtyPerRobot: 1,
      totalQty: qty,
      unitCostEur: batteryCost,
      lineTotalEur: batteryCost * qty,
    },
    {
      sku: `ACT-BLDC-${base.wheelCount}W`,
      category: 'ACTUATION',
      name:
        base.id === 'REBAR_H2_QUADRUPED_ARM'
          ? '4× 48V 1000W BLDC Hub/Geared Drive Motors + 4× VESC ESCs'
          : `${base.wheelCount}× Brushless Hub / Planetary Drive Actuators + FOC ESCs`,
      spec:
        base.id === 'REBAR_H2_QUADRUPED_ARM'
          ? '48V 1000W BLDC + VESC CAN-FD FOC, 14-bit encoders, regen braking'
          : '48V FOC field-oriented controllers, 14-bit magnetic encoders, regen braking',
      qtyPerRobot: base.wheelCount,
      totalQty: base.wheelCount * qty,
      unitCostEur: base.id === 'HEAVY_MULE' ? 390 : base.id === 'REBAR_H2_QUADRUPED_ARM' ? 310 : 285,
      lineTotalEur:
        (base.id === 'HEAVY_MULE' ? 390 : base.id === 'REBAR_H2_QUADRUPED_ARM' ? 310 : 285) *
        base.wheelCount *
        qty,
    },
    {
      sku: 'SAF-ISO13849-PLD',
      category: 'SAFETY_PLC',
      name: 'Dual-Channel Category-3 Hardwired E-Stop Safety Relay + STO Contactor',
      spec: 'ISO 13849-1 PL d, wireless safety pendant + mushroom E-Stop + brake coil interlock',
      qtyPerRobot: 1,
      totalQty: qty,
      unitCostEur: 340,
      lineTotalEur: 340 * qty,
    },
    {
      sku: 'SEN-LIDAR360-IMU',
      category: 'SENSORS',
      name: '360° Safety-Rated 2D/3D LiDAR + Stereo Depth Camera + 9-DOF IMU',
      spec: 'ISO 3691-4 dual-zone safety scanner (1.8 m warn / 0.6 m stop) + RGB-D perception',
      qtyPerRobot: 1,
      totalQty: qty,
      unitCostEur: 920,
      lineTotalEur: 920 * qty,
    },
    {
      sku: 'CMP-EDGE-CANFD',
      category: 'COMPUTE',
      name: 'Edge AI Compute Node + CAN-FD Bus Harness (2× 120 Ω Terminators) + 5G/y8-app Link',
      spec: 'ROS 2 / ISO-20022 PoE telemetry daemon, hardware watchdog (< 250 ms), IP65 glands',
      qtyPerRobot: 1,
      totalQty: qty,
      unitCostEur: 680,
      lineTotalEur: 680 * qty,
    },
    {
      sku: `PAY-KIT-${payload.id.slice(0, 8)}`,
      category: 'PAYLOAD_KIT',
      name: `${payload.name} Mechatronics & Sensor Kit`,
      spec: `${payload.tagline} (${payload.powerDrawW} W peak)`,
      qtyPerRobot: 1,
      totalQty: qty,
      unitCostEur: payload.cotsAdderEur,
      lineTotalEur: payload.cotsAdderEur * qty,
    },
  ];

  const cotsCostPerRobotEur = cotsItems.reduce(
    (sum, item) => sum + item.unitCostEur * item.qtyPerRobot,
    0
  );
  // Raw fabricated steel, 18 mm birch ply, 4140/6061 bar & acrylic stock per robot unit
  const baseRawEur =
    base.id === 'HEAVY_MULE'
      ? 680
      : base.id === 'REBAR_H2_QUADRUPED_ARM'
        ? 540
        : base.id === 'ROVER_4WD'
          ? 490
          : base.id === 'QUADRUPED_WHEEL_DOG'
            ? 340
            : 390;
  const rawFabricationCostPerRobotEur = Math.round(baseRawEur * mat.rawStockCostMultiplier);

  const inHouseUnitCostEur = cotsCostPerRobotEur + rawFabricationCostPerRobotEur;
  const oemReferenceUnitCostEur = base.oemEquivalentCostEur + payload.oemModuleCostEur;
  const savingsPerRobotEur = Math.max(0, oemReferenceUnitCostEur - inHouseUnitCostEur);

  return {
    unitCode: unit.unitCode,
    robotLabel: `${base.name} + ${payload.name}`,
    chassisMaterial: unit.chassisMaterial,
    chassisMaterialLabel: mat.shortLabel,
    quantity: qty,
    baseSpec: base,
    payloadSpec: payload,
    woodPartsCount,
    laserPartsCount,
    weldingPiecesCount: weldPiecesCount,
    machinedPartsCount: machPartsCount,
    cotsItems,
    cotsCostPerRobotEur,
    rawFabricationCostPerRobotEur,
    inHouseUnitCostEur,
    oemReferenceUnitCostEur,
    savingsPerRobotEur,
    totalBatchInHouseCostEur: inHouseUnitCostEur * qty,
    totalBatchOemCostEur: oemReferenceUnitCostEur * qty,
    totalBatchSavingsEur: savingsPerRobotEur * qty,
  };
}
