export interface WiringHarnessNode {
  id: string;
  label: string;
  spec: string;
  partId: string;
}

export interface AssemblyStepSpec {
  stepNumber: number;
  id: string;
  title: string;
  summary: string;
  explodedFactor: number;
  torqueSpecNm: number;
  torqueLabel: string;
  threadlockerNote: string;
  partIds: string[];
  wiringTrace?: string;
}

export const WIRING_HARNESS_NODES: ReadonlyArray<WiringHarnessNode> = [
  {
    id: 'BUS_48V',
    label: '48V LiFePO₄ Bus + 50 Ω Pre-Charge',
    spec: '48.6 V · ANL 100A fuse · 8 AWG silicone · 50 Ω 25W inrush resistor',
    partId: 'RBT_48V_BATTERY',
  },
  {
    id: 'VESC_ESCS',
    label: '4× VESC FOC ESCs (BLDC Drive)',
    spec: '48V 1000W hub/geared brushless motor controllers w/ MIDI 40A fuses',
    partId: 'RBT_BLDC_DRIVE',
  },
  {
    id: 'CAN_FD_60',
    label: '60 Ω Terminated CAN-FD Bus',
    spec: 'Twisted pair 120 Ω + 120 Ω dual-end termination (60.0 Ω nominal)',
    partId: 'RBT_ROS2_LIDAR',
  },
  {
    id: 'STM32_LOOP',
    label: 'Independent STM32/ESP32 Safety Loop',
    spec: 'OS-bypass dual-channel E-stop relay -> 48V 100A contactor + NC H₂ solenoid',
    partId: 'RBT_STM32_SAFETY',
  },
  {
    id: 'H2_SENSOR',
    label: 'Highest-Point H₂ Leak Sensor',
    spec: 'Catalytic/MEMS >1.0% LEL dorsal sensor above open-top 1.5 kW PEM bay',
    partId: 'RBT_H2_PEM_BAY',
  },
];

export const WIRING_HARNESS_TRACE =
  '48V bus + 50 Ω pre-charge -> VESC ESCs -> 60 Ω CAN-FD -> independent STM32 safety loop -> highest-point H₂ sensor';

export const ASSEMBLY_MANUAL_STEPS: ReadonlyArray<AssemblyStepSpec> = [
  {
    stepNumber: 1,
    id: 'STEP_1_CHASSIS_JIG',
    title: 'Seat Welded Chassis / Rebar Truss on CNC Jig',
    summary:
      'Locate the #4 ASTM A706 welded rebar space-frame or birch/SHS chassis onto the CNC plywood datum jig and verify squareness before adding hardware.',
    explodedFactor: 0.167,
    torqueSpecNm: 0,
    torqueLabel: '0 N·m (Datum Check)',
    threadlockerNote: 'No fasteners yet — verify diagonal frame alignment within ±1.0 mm on jig pins.',
    partIds: ['REBAR_A706_TRUSS', 'WELD_BARS_6M', 'HW_GRADE8_BOLTS'],
  },
  {
    stepNumber: 2,
    id: 'STEP_2_SUB_DECK',
    title: 'Bolt 18 mm Birch / 1/4" Sub-Deck',
    summary:
      'Mount the CNC-routed 18 mm birch plywood or 1/4" mild-steel sub-deck onto chassis standoffs using M8 DIN 985 nylock locknuts.',
    explodedFactor: 0.333,
    torqueSpecNm: 18,
    torqueLabel: '18 N·m',
    threadlockerNote: 'M8 DIN 985 nylock locknuts + Loctite 243 Blue (medium strength) on chassis standoffs.',
    partIds: ['WOOD_SHEET_SPRUCE_18', 'LASER_STEEL_6_35MM', 'HW_NYLOCK_NUTS'],
  },
  {
    stepNumber: 3,
    id: 'STEP_3_AXLES_HUBS',
    title: 'Install 4140 Axles & H7 Wheel Hubs',
    summary:
      'Slide ground 4140 h6 drive axles through Ø20 H7 machined hubs and torque wheel hub fasteners in an alternating star sequence.',
    explodedFactor: 0.5,
    torqueSpecNm: 28,
    torqueLabel: '28 ±2 N·m',
    threadlockerNote: 'Loctite 243 Blue + M10 DIN 985 locknuts; re-verify with digital torque wrench.',
    partIds: ['MACH_BAR_3M', 'HW_NYLOCK_NUTS'],
  },
  {
    stepNumber: 4,
    id: 'STEP_4_GUSSETS_LIDAR',
    title: 'Mount Laser Gussets, ISO Quick-Swap Plate & LiDAR Dome',
    summary:
      'Bolt 4 mm / 6.35 mm laser-cut corner gussets, the universal ISO quick-swap dock plate, and the 6 mm cast-acrylic 360° safety LiDAR shroud.',
    explodedFactor: 0.667,
    torqueSpecNm: 22,
    torqueLabel: '22 N·m',
    threadlockerNote: 'M8 Class 10.9 hex bolts + Loctite 243 Blue; keep optical acrylic shroud free of threadlocker.',
    partIds: ['LASER_STEEL_4MM', 'LASER_ACRYLIC_6MM', 'RBT_ROS2_LIDAR'],
  },
  {
    stepNumber: 5,
    id: 'STEP_5_WIRING_HARNESS',
    title: 'Route Wiring Harness & STM32 Safety Loop',
    summary:
      'Route 8 AWG 48V power, 50 Ω pre-charge resistor, VESC ESCs, 60 Ω CAN-FD bus, independent STM32 safety contactor loop, and dorsal highest-point H₂ sensor.',
    explodedFactor: 0.833,
    torqueSpecNm: 8,
    torqueLabel: '8 N·m (Bus Studs)',
    threadlockerNote: 'Nord-Lock / serrated flange nuts on ANL 100A & 48V contactor studs; verify >= 10 MΩ insulation.',
    partIds: [
      'HW_8AWG_HARNESS',
      'HW_ANL_MIDI_FUSES',
      'RBT_48V_BATTERY',
      'RBT_BLDC_DRIVE',
      'RBT_STM32_SAFETY',
      'RBT_H2_PEM_BAY',
    ],
    wiringTrace: WIRING_HARNESS_TRACE,
  },
  {
    stepNumber: 6,
    id: 'STEP_6_PAYLOAD_ARM',
    title: 'Lock Hot-Swap Payload / 150 mm Slewing Ring 4-DOF Arm',
    summary:
      'Seat the 150 mm crossed-roller slewing ring and 4-DOF rebar-truss manipulator or hot-swap mission pod, locking Grade 8 clevis pins and 16× M8 turret bolts.',
    explodedFactor: 1.0,
    torqueSpecNm: 35,
    torqueLabel: '35 N·m (Slewing Ring) + Grade 8 Clevis',
    threadlockerNote: 'Loctite 243 Blue on 16× M8×45 Class 12.9 slewing-ring SHCS + R-clip retainers on Grade 8 clevis pins.',
    partIds: ['RBT_4DOF_ARM', 'HW_SLEWING_RING_BOLTS', 'HW_CLEVIS_PINS', 'RBT_PAYLOAD_BAY'],
  },
];

export function getAssemblyStepSpec(stepNumber: number): AssemblyStepSpec {
  const clamped = Math.max(1, Math.min(ASSEMBLY_MANUAL_STEPS.length, Math.round(stepNumber)));
  return ASSEMBLY_MANUAL_STEPS[clamped - 1];
}
