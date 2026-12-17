import { OPERATIONAL_DIAGRAMS } from '../diagrams/componentDiagrams';
import type { BayBadgeScore } from '../makerspace/makerspaceCertification';
import type { MultiProcessFabricationResult } from '../makerspace/types';
import {
  evaluateRebarH2SafetyLoop,
  getRebarH2BomSummary,
} from '../robotics/rebarH2Engine';
import { ROBOT_DESIGNS } from '../robotics/robotCatalog';
import type {
  RebarH2ArmCertState,
  RobotBomResult,
  RobotFleetPlan,
} from '../robotics/types';
import { WIKIHOUSE_DESIGNS } from '../skylark/presets';
import type { CommunityCutListResult, CommunityPlan } from '../skylark/types';
import type { UnifiedWorkflowState } from '../workflow/unifiedPipeline';

export interface ShopFloorPacketInput {
  community: CommunityPlan;
  cutList: CommunityCutListResult;
  fabrication: MultiProcessFabricationResult;
  robotFleet: RobotFleetPlan;
  robotBom: RobotBomResult;
  rebarH2State: RebarH2ArmCertState;
  badges: BayBadgeScore[];
  workflow: UnifiedWorkflowState;
}

export interface CertificationStationSpec {
  bayNumber: number;
  bayId: string;
  title: string;
  scope: string;
  passingGate: string;
  safetyTraps: string[];
  passFailCriteria: string[];
}

export const CERTIFICATION_STATIONS: CertificationStationSpec[] = [
  {
    bayNumber: 1,
    bayId: 'ZONING_SAFETY',
    title: 'Bay 1 · Makerspace Hot-Work & Spatial Zoning',
    scope: 'Facility floorplan, NFPA 51B separation, dust vs spark isolation, 400V 3-phase headroom, fire/eyewash, LOTO',
    passingGate: '>= 85% score, 0 critical faults, facilityReadyForCertification === true',
    safetyTraps: [
      'NFPA_51B_HOTWORK_VIOLATION: Wood CNC and Welding < 11.0 m separation without 2-hr fire-rated partition wall',
      'COMBUSTIBLE_DUST_EXPLOSION: Shared extraction ductwork between wood dust cyclone and metal welding sparks',
      'THREE_PHASE_OVERLOAD: Diversified workshop load exceeds 400V 3-phase service capacity',
    ],
    passFailCriteria: [
      'Hot-work separation >= 11.0 m OR 2-hr fire wall enabled (+25 pts)',
      'Dedicated isolated wood cyclone & spark-arrested metal fume exhaust (+25 pts)',
      '400V 3-phase load within main breaker capacity (+20 pts)',
      'Fire suppression/extinguishers & ANSI Z358.1 eyewash active (+15 pts)',
      'Main 400V isolator LOTO padlock verification (+15 pts)',
    ],
  },
  {
    bayNumber: 2,
    bayId: 'WOOD_CNC',
    title: 'Bay 2 · Wood CNC Router (WikiHouse Skylark 200/250)',
    scope: '2440×1220×18 mm Spruce/OSB3 routing, 7-layer CAM audit, vacuum hold-down, live faults & bowtie caliper QA',
    passingGate: '>= 85% score, 0 critical faults, valid 18.25 ±0.25 mm caliper verdict',
    safetyTraps: [
      'ENTANGLEMENT_TRAP: Loose fabric gloves worn near 16,000 RPM spindle',
      'UNAPPROVED BIT: 3 mm spiral or 60° V-bit selected for 18.3 mm structural cut-through (requires 9.5/12.5 mm compression)',
      'VACUUM_DROP: Bed suction drops above -0.75 bar mid-cut -> requires E-Stop / Feed Hold + gasket seal',
      'CAM DEFECTS: Outside cut before inside, missing 12.5 mm dog-bone reliefs, active reference/boundary layer cuts',
    ],
    passFailCriteria: [
      'M1 Setup (25 pts): Glasses, 30 dB earmuffs, FFP2 mask (no gloves), surfaced spoilboard, <= -0.75 bar vacuum, torqued compression bit, G28 home, XYZ zero, E-Stop test',
      'M2 CAM Audit (25 pts): Audit all 7 WikiHouse DXF layers & fix 4 seeded CAM defects',
      'M3 Live Cut & QA (30 pts): Complete sheet cycle, handle vacuum drop & spindle chatter safely, caliper QA 18.00–18.50 mm PASS / outside FAIL',
      'M4 Proctored Exam (20 pts): Zero critical faults + SHA-256 credential sign-off',
    ],
  },
  {
    bayNumber: 3,
    bayId: 'WELDING',
    title: 'Bay 3 · MIG/TIG Structural Welding',
    scope: 'S275/S355 WikiHouse hold-downs, skids, stair stringers & robot SHS/rebar sub-frames',
    passingGate: '>= 85% score, 0 critical faults',
    safetyTraps: [
      'GAS_LOSS_POROSITY: Shielding gas < 12 L/min causes brittle nitrogen porosity -> halt arc & restore 14–18 L/min',
      'ARC_BURN_THROUGH: Voltage > 23.0 V / heat input > 1.25 kJ/mm -> dial voltage to 19.0–21.5 V',
      'UNDERSIZED FILLET QA: Planted 4.6 mm fillet vs 6.0 ±0.5 mm spec -> must submit FAIL',
    ],
    passFailCriteria: [
      'Auto-darkening helmet, leather jacket & welding gloves (+20 pts)',
      'Welding curtain closed & wood dust zone verified clear (+15 pts)',
      'Work ground clamp attached, Ar/CO2 cylinder open at 14–18 L/min (+15 pts)',
      'Weld cycle completed (+15 pts), gas-loss & burn-through drills handled (+24 pts), 4.6 mm QA rejected (+11 pts)',
    ],
  },
  {
    bayNumber: 4,
    bayId: 'LASER',
    title: 'Bay 4 · Fiber & CO2 Laser Cutting',
    scope: '4 mm S275 brackets, 1/4" (6.35 mm) arm gussets & ISO 9409-1 plates, 6 mm cast acrylic optics & QA gauges',
    passingGate: '>= 85% score, 0 critical faults',
    safetyTraps: [
      'TOXIC_PVC_TRAP: Reject PVC/vinyl stock (emits lethal HCl gas & corrodes optics)',
      'LASER_FLARE_UP: Active optical flare-up during cut -> latch E-Stop, clear flare-up, verify interlock',
    ],
    passFailCriteria: [
      'OD-rated laser goggles & interlocked lid closed (+20 pts)',
      'PVC/vinyl hazard explicitly rejected & approved steel/acrylic selected (+20 pts)',
      'Fume extractor ON, assist gas ON, nozzle focus calibrated (+20 pts)',
      'Cut completed (+15 pts), flare-up drill handled (+15 pts), kerf 0.19 mm vs 0.18 ±0.05 mm PASS (+10 pts)',
    ],
  },
  {
    bayNumber: 5,
    bayId: 'MACHINING',
    title: 'Bay 5 · CNC Mill & Lathe Metal Machining',
    scope: '4140 alloy drive axles (h6), 6061-T6 Ø20 H7 bearing hubs, slewing-ring pillow blocks & stainless clevis pins',
    passingGate: '>= 85% score, 0 critical faults',
    safetyTraps: [
      'CHUCK_KEY_SEATED: Never power spindle with chuck key left in 3-jaw chuck',
      'ENTANGLEMENT_TRAP: Loose fabric gloves prohibited around rotating lathe/mill spindles',
      'COOLANT_OVERLOAD: Dry cutting 4140 steel or Vc > 140 m/min -> flood coolant ON & 440–1070 RPM',
      'OVERSIZE BORE QA: Planted 20.09 mm micrometer reading vs 20.00 ±0.05 mm H7 spec -> must submit FAIL',
    ],
    passFailCriteria: [
      'ANSI Z87 glasses, no loose gloves, guard door closed (+20 pts)',
      'Chuck key removed & workholding clamped (+20 pts)',
      'Flood coolant ON & edge-finder zeroed (+15 pts)',
      'Cycle completed (+15 pts), overload drill handled (+15 pts), 20.09 mm bore rejected (+15 pts)',
    ],
  },
  {
    bayNumber: 6,
    bayId: 'ROBOT_ASSEMBLY',
    title: 'Bay 6 · ESD Modular Robot Assembly & 48V Wiring',
    scope: 'ESD bench, 5-step mechanical fit-up, 48V LiFePO4 pre-charge, 60 Ω CAN-FD & insulation megohmmeter QA',
    passingGate: '>= 85% score, 0 critical faults',
    safetyTraps: [
      'METAL_JEWELRY_ARC_TRAP: Conductive watch/tools near 48V LiFePO4 bus (>500 A short-circuit arc hazard)',
      'UNDER_TORQUED_HUB_TRAP: Planted 14 N·m wheel hub vs 28 ±2 N·m spec',
      'PRECHARGE_BYPASS_TRAP: Must verify +48.6V polarity & 50 Ω pre-charge resistor before closing contactor',
      'CAN_TERMINATION_OPEN: Starts at 120 Ω; must install 2nd 120 Ω terminator for 60.0 Ω CAN-FD bus',
      'PINCHED_HARNESS_INSULATION: Planted 0.4 MΩ reading vs >= 10.0 MΩ floor -> must submit FAIL',
    ],
    passFailCriteria: [
      'Glasses, ESD wrist strap, grounded mat, metal jewelry removed (+15 pts)',
      'Welded frame seated on jig + 18 mm CNC birch deck mounted (+12 pts)',
      '4140 axles & H7 hubs installed + torqued to 26–30 N·m (+15 pts)',
      'Laser gussets/ISO plate mounted + payload locked (+13 pts)',
      '50 Ω pre-charge + polarity verified (+15 pts), 60 Ω CAN-FD + dual-ch E-Stop (+10 pts), 5A smoke test (+10 pts), 0.4 MΩ FAIL QA (+10 pts)',
    ],
  },
  {
    bayNumber: 7,
    bayId: 'ROBOT_TESTING',
    title: 'Bay 7 · ISO 3691-4 / 15066 Robot Safety Test Cell',
    scope: 'Fenced interlock cell, dead-man pendant, static calibration, dynamic fault drills & IEC 60204-1 stopping QA',
    passingGate: '>= 85% score, 0 critical faults',
    safetyTraps: [
      'OBSTACLE_INTRUSION (~28%): Pedestrian mannequin enters 0.6 m red LiDAR cone -> latch wireless E-Stop & clear',
      'ACTUATOR_OVERCURRENT_STO (~58%): Jam spikes 34.8 A / 162 N (>140 N ISO/TS 15066 limit) -> trigger STO & clear',
      'COMMS_WATCHDOG_LOSS (~82%): CAN-FD heartbeat 380 ms (>250 ms limit) -> verify fail-safe brake lock & restore',
    ],
    passFailCriteria: [
      'Gate closed, light curtain armed, wireless E-Stop paired, 3-position dead-man switch engaged (+20 pts)',
      'IMU zeroed, encoders parity-checked, 1.8 m/0.6 m LiDAR cones verified, BMS delta < 30 mV (+20 pts)',
      'Commissioning trajectory completed (+15 pts), all 3 fault drills handled (+35 pts), stopping distance 0.41 m <= 0.50 m PASS (+10 pts)',
    ],
  },
  {
    bayNumber: 8,
    bayId: 'REBAR_H2_ARM',
    title: 'Bay 8 · ASTM A706 Rebar Space-Frame, 4-DOF Arm & H2 Hybrid Safety',
    scope: '#4 ASTM A706 truss, 1/4" gussets, 150 mm slewing ring 4-DOF arm, Battery vs H2 PEM drop-in, STM32/ESP32 OS-bypass safety loop',
    passingGate: '>= 85% score, 0 critical faults, rebarGradeSelected === ASTM_A706_WELDABLE, fuelCellBayVentilation === OPEN_TOP_VENTILATED',
    safetyTraps: [
      'ASTM_A615_BRITTLE_TRAP: Standard A615 rebar has uncontrolled carbon equivalent causing brittle HAZ weld cracking under arm loads -> MUST reject A615 and select ASTM A706',
      'SOLID_ROOF_H2_TRAP: Solid enclosed canopy traps rising hydrogen (1.2 m/s buoyancy) -> MUST reject solid roof and enforce Open-Top Ventilated Fuel-Cell Bay',
      'OS-BYPASS SAFETY LOOP: Main Raspberry Pi 5 / Jetson ROS 2 OS cannot be trusted for primary cutoff -> STM32/ESP32 safety MCU must directly cut 12V/24V NC H2 solenoid + 48V 100A main contactor',
    ],
    passFailCriteria: [
      'Reject ASTM A615 & select low-alloy weldable ASTM A706 (+15 pts)',
      'Reject solid enclosed roof & enforce Open-Top Ventilated Fuel-Cell Bay (+15 pts)',
      'Weld #4 rebar truss, mount 150 mm slewing ring + 4-DOF arm, verify ISO 9409-1 + 4× 1000W BLDC/VESC, verify ROS 2 + CAN-bus (+25 pts)',
      'Mount highest-point H2 leak sensor & verify 300-bar regulator + 12V/24V NC solenoid + DC-DC (+15 pts)',
      'Execute H2 leak cutoff, stack over-temp cutoff & dual-channel E-stop tests verifying NC solenoid + 48V 100A contactor trip (+20 pts)',
      'Submit final QA PASS verdict (+10 pts)',
    ],
  },
];

export function generateCertificationManualMarkdown(): string {
  const lines: string[] = [
    '# WikiHouse Skylark & Modular Robotics — Complete Build & Certification Manual',
    '',
    'This self-contained manual documents the unified 7-stage cutting, fabrication, VR/WebXR assembly, testing, certification, and shop-packet workflow inside `wikihouse-cnc-xr`.',
    '',
    '## 1. Unified 7-Stage Production & Certification Workflow',
    '1. **Stage 1 — Stock Loading (`STOCK_LOADING`)**: Stage 18 mm EN 636-2 Spruce / OSB3 sheets, 4 mm & 6.35 mm (1/4") mild steel plates, 6 mm cast acrylic, 6 m SHS / #4 ASTM A706 rebar bars, 3 m 4140/6061 bar stock, and robot electronics/H2 hardware.',
    '2. **Stage 2 — Cutting (`CUTTING`)**: Certify Bay 1 Zoning, Bay 2 Wood CNC (7-layer sequence, outside cut-last), and Bay 4 Fiber/CO2 Laser (PVC trap check).',
    '3. **Stage 3 — Welding & Machining (`WELDING_MACHINING`)**: Certify Bay 3 MIG/TIG Welding and Bay 5 CNC Mill & Lathe (4140 axles, Ø20 H7 hubs).',
    '4. **Stage 4 — VR/WebXR Assembly (`VR_ASSEMBLY`)**: Certify Bay 6 ESD Robot Assembly, 28 N·m hub torque, 50 Ω pre-charge, 60 Ω CAN-FD, and >= 10 MΩ insulation QA.',
    '5. **Stage 5 — Testing & Rebar H2 (`TESTING`)**: Certify Bay 7 ISO 3691-4/15066 Test Cell and Bay 8 ASTM A706 Rebar + 4-DOF Arm + H2-Electric STM32/ESP32 Safety Loop.',
    '6. **Stage 6 — Certification (`CERTIFICATION`)**: Issue and verify offline SHA-256 credentials (`wikihouse-cnc-cert/1.0`, `wikihouse-makerspace-master/1.0`, `wikihouse-modular-robot-passport/1.0`).',
    '7. **Stage 7 — Shop Packets (`SHOP_PACKETS`)**: Download metric G-code (`.nc`), labeled 2D/1D cut sheets (`.svg`), DXFs, CSVs, and complete shop-floor fabrication packets (`.md` / `.json`).',
    '',
    '## 2. Five WikiHouse Structure Designs & Sizes',
    '| Code | Design | Size & Envelope | Series | Roof | Sheet Material |',
    '|---|---|---|---|---|---|',
  ];

  for (const wh of WIKIHOUSE_DESIGNS) {
    lines.push(
      `| \`${wh.code}\` | ${wh.name} | ${wh.sizeLabel} | ${wh.building.series} | ${wh.building.roofType} | ${wh.building.sheetMaterial} |`
    );
  }

  lines.push(
    '',
    '## 3. Five Modular Robot Designs & Sizes',
    '| Code | Design | Size & Payload | Chassis Material | Powertrain Modes |',
    '|---|---|---|---|---|'
  );

  for (const rbt of ROBOT_DESIGNS) {
    lines.push(
      `| \`${rbt.code}\` | ${rbt.name} | ${rbt.sizeLabel} | ${rbt.chassisMaterial} | ${rbt.supportsH2Hybrid ? 'Battery-Only (~$3,200) / H2-Hybrid (~$8,780)' : 'Battery-Only 48V LiFePO4'} |`
    );
  }

  lines.push(
    '',
    '## 4. Seven Operational Component Design Diagrams',
    ...OPERATIONAL_DIAGRAMS.map(
      (d, idx) =>
        `### 4.${idx + 1} ${d.title} (\`${d.id}\`)\n- **Subsystem**: ${d.subsystem}\n- **Summary**: ${d.summary}\n- **Key Specs**: ${d.keySpecs.join(' | ')}\n- **Safety Gates**: ${d.safetyGates.join(' | ')}`
    ),
    '',
    '## 5. ASTM A706 Rebar Space-Frame + Hybrid H2-Electric + 4-DOF Arm Architecture',
    '- **Chassis & Truss**: ~60 ft (18.3 m) of #4 (12 mm, 0.994 kg/m) low-alloy weldable **ASTM A706** steel rebar welded to 1/4" (6.35 mm) laser/plasma-cut mild steel gusset nodes with an **open-top dorsal fuel-cell bay**.',
    '- **4-DOF Manipulator**: 150 mm crossed-roller slewing ring bearing + pillow blocks + worm-gear slew motor with encoder, rebar-truss boom & forearm links, 2× 24V/48V 1500N–3000N feedback linear actuators, Grade 8 fasteners/clevis pins, and ISO 9409-1 modular quick-change wrist plate.',
    '- **Drivetrain & Compute**: 4× 48V 1000W BLDC motors + 4× VESC ESCs, CAN-bus/H-bridge arm drivers, Raspberry Pi 5 (8GB) / NVIDIA Jetson Orin Nano running ROS 2 (MoveIt 2 + Nav2).',
    '- **Independent Hardware Safety Loop**: Dedicated STM32/ESP32 microcontroller bypassing the main ROS 2 OS, monitoring a highest-point catalytic/MEMS H2 leak sensor, PEM stack temperature, and dual-channel E-stop switch to cut both the 12V/24V NC H2 solenoid valve and 48V 100A main contactor.',
    '',
    '### 5.1 Battery-Only (~$3,200 USD) vs H2-Hybrid Drop-In (~$8,780 USD) Itemized BOM'
  );

  const batterySummary = getRebarH2BomSummary('BATTERY_ONLY');
  const h2Summary = getRebarH2BomSummary('H2_HYBRID');
  lines.push(
    `- **Battery-Only Test Build Total**: **$${batterySummary.batteryOnlyUsd.toLocaleString('en-US')} USD**`,
    `- **H2-Hybrid Drop-In Upgrade Delta**: **+$${batterySummary.h2DropInDeltaUsd.toLocaleString('en-US')} USD**`,
    `- **Full H2-Electric Hybrid Total**: **$${h2Summary.h2HybridUsd.toLocaleString('en-US')} USD**`,
    '',
    '| SKU | Subsystem | Component | Battery-Only | H2-Hybrid | Unit USD |',
    '|---|---|---|---|---|---|'
  );

  for (const item of h2Summary.items) {
    lines.push(
      `| \`${item.sku}\` | ${item.subsystem} | ${item.name} | ${item.includedInBatteryOnly ? 'Yes' : '—'} | ${item.includedInH2Hybrid ? 'Yes' : '—'} | $${item.lineTotalUsd.toLocaleString('en-US')} |`
    );
  }

  lines.push('', '## 6. Complete 8-Bay Certification Matrix, Safety Traps & Pass/Fail Criteria');
  for (const st of CERTIFICATION_STATIONS) {
    lines.push(
      '',
      `### ${st.title} (\`${st.bayId}\`)`,
      `- **Scope**: ${st.scope}`,
      `- **Passing Gate**: ${st.passingGate}`,
      '- **Safety Traps**:',
      ...st.safetyTraps.map((t) => `  - ${t}`),
      '- **Pass / Fail Criteria**:',
      ...st.passFailCriteria.map((c) => `  - ${c}`)
    );
  }

  return lines.join('\n') + '\n';
}

export function generateShopFloorPacketMarkdown(
  input: ShopFloorPacketInput
): string {
  const {
    community,
    cutList,
    fabrication,
    robotFleet,
    robotBom,
    rebarH2State,
    badges,
    workflow,
  } = input;

  const rebarBom = getRebarH2BomSummary(rebarH2State.powertrainMode);
  const safetyLoop = evaluateRebarH2SafetyLoop(rebarH2State);
  const stockStage = workflow.stages.find((s) => s.id === 'STOCK_LOADING');

  const lines: string[] = [
    `# Shop-Floor Fabrication & Certification Packet — ${community.name}`,
    '',
    `- **Generated**: ${new Date().toISOString()}`,
    `- **Active WikiHouse Plan**: ${community.name} (${community.buildings.length} unit(s), ${cutList.totalBlockCount} cassettes, ${cutList.totalSheets} × 18 mm plywood/OSB3 sheets)`,
    `- **Active Modular Robot**: ${robotFleet.activeUnit.quantity}× ${robotBom.robotLabel} (\`${robotFleet.activeUnit.unitCode}\`, ${robotBom.chassisMaterialLabel})`,
    `- **Synced Powertrain Mode**: \`${rebarH2State.powertrainMode}\` (${rebarH2State.powertrainMode === 'H2_HYBRID' ? `$${rebarBom.h2HybridUsd.toLocaleString('en-US')} USD Full H2-Hybrid` : `$${rebarBom.batteryOnlyUsd.toLocaleString('en-US')} USD Battery-Only Test Build`})`,
    `- **Unified Pipeline Progress**: ${workflow.completedCount}/${workflow.stages.length} stages completed · Next Action: ${workflow.nextAction.label}`,
    '',
    '## 1. Stock Loading & Raw Material Staging Checklist',
    `- [${stockStage?.completed ? 'x' : ' '}] **Wood CNC Sheets**: ${cutList.bom.totalSheetsToOrder} × 2440×1220×18 mm sheets (${cutList.bom.spruceSheetsNet} Spruce + ${cutList.bom.osb3SheetsNet} OSB3 + ${cutList.bom.spareSheets} spare)`,
    `- [${stockStage?.completed ? 'x' : ' '}] **Metal & Acrylic Stock**: ${fabrication.laser.steelSheetsCount} steel sheets (4 mm & 6.35 mm), ${fabrication.laser.acrylicSheetsCount} acrylic sheets, ${fabrication.welding.totalBars6m} × 6 m bars (${fabrication.welding.totalSteelWeightKg} kg), ${fabrication.machining.totalBars3m} × 3 m bars`,
    `- [${stockStage?.completed ? 'x' : ' '}] **Robot Hardware & Powertrain**: ${robotBom.quantity}× COTS mechatronics kit (${rebarH2State.powertrainMode === 'H2_HYBRID' ? 'incl. 1.5 kW PEM, 300-bar H2 tank, NC solenoid, STM32 safety loop' : '48V LiFePO4 buffer, VESC, ROS 2, STM32 safety loop'})`,
    '',
    '## 2. Active WikiHouse Structures & 5-Design Reference',
    ...community.buildings.map(
      (b, idx) =>
        `- **${b.code} — ${b.name}**: ${b.series} · Span ${b.spanCode} · ${b.lengthBays} bays · ${b.storeys} storey(s) · ${b.roofType} · ${cutList.schedules[idx]?.totalBlocks ?? 0} blocks`
    ),
    '',
    '| Design Code | Name | Size | Series |',
    '|---|---|---|---|',
    ...WIKIHOUSE_DESIGNS.map(
      (d) => `| \`${d.code}\` | ${d.name} | ${d.sizeLabel} | ${d.building.series} |`
    ),
    '',
    '## 3. Active Modular Robot & 5-Design Reference',
    `- **Active Unit**: ${robotBom.robotLabel} · Batch Qty: ${robotBom.quantity} · In-House Cost: €${robotBom.inHouseUnitCostEur.toLocaleString()} (Saves €${robotBom.savingsPerRobotEur.toLocaleString()} vs OEM)`,
    `- **Derived Shop Parts**: ${robotBom.woodPartsCount} CNC wood parts, ${robotBom.laserPartsCount} laser/plasma plates, ${robotBom.weldingPiecesCount} welded bars/rebar chords, ${robotBom.machinedPartsCount} machined axles/hubs/pins`,
    '',
    '| Design Code | Name | Envelope & Payload | Base / Payload |',
    '|---|---|---|---|',
    ...ROBOT_DESIGNS.map(
      (r) => `| \`${r.code}\` | ${r.name} | ${r.sizeLabel} | ${r.baseId} + ${r.payloadId} |`
    ),
    '',
    '## 4. 2D/1D Cut Sheets & G-Code Toolpath Summary',
    `- **Wood CNC (G21/G90/M3/M30)**: ${cutList.totalSheets} sheets · ${cutList.averageUtilizationPct}% avg utilization · ${cutList.bom.totalCncHours} hrs · Strict order: \`1_LABELS -> 2_SCREWMARKS -> 5_HALF_MILL_9MM -> 3_INSIDE -> 4_OUTSIDE_LAST\` (reference & sheet boundary suppressed).`,
    `- **Laser / Plasma (2D)**: ${fabrication.laser.sheets.length} nested sheets (${fabrication.laser.steelSheetsCount} steel incl. 1/4" 6.35 mm plates, ${fabrication.laser.acrylicSheetsCount} acrylic) · ${fabrication.laser.totalCutLengthM} m cut length · ${fabrication.laser.totalLaserHours} hrs.`,
    `- **Welding & Rebar (1D 6 m Bars)**: ${fabrication.welding.totalBars6m} bars · ${fabrication.welding.totalSteelWeightKg} kg (#4 ASTM A706 rebar @ 0.994 kg/m = 5.96 kg/6 m bar) · ${fabrication.welding.totalWeldSeamM} m seam · ${fabrication.welding.migWireKg} kg ER70S-6 wire · ${fabrication.welding.shieldingGasCylinders50L} × 50 L Ar/CO2 cylinders.`,
    `- **Machining (1D 3 m Bars)**: ${fabrication.machining.totalBars3m} bars · ${fabrication.machining.avgBarUtilizationPct}% utilization · ${fabrication.machining.totalMachiningHours} hrs.`,
    '',
    '## 5. Synced Rebar / H2 / 4-DOF Arm USD BOM & COTS Summary',
    `- **Active Mode**: \`${rebarBom.mode}\` — **Total: $${rebarBom.totalUsd.toLocaleString('en-US')} USD** (Battery-Only: $${rebarBom.batteryOnlyUsd.toLocaleString('en-US')} USD · H2-Hybrid: $${rebarBom.h2HybridUsd.toLocaleString('en-US')} USD · H2 Drop-In Delta: +$${rebarBom.h2DropInDeltaUsd.toLocaleString('en-US')} USD)`,
    '',
    '| SKU | Subsystem | Description | Line Total USD |',
    '|---|---|---|---|',
    ...rebarBom.items.map(
      (i) =>
        `| \`${i.sku}\` | ${i.subsystem} | ${i.name} | $${i.lineTotalUsd.toLocaleString('en-US')} |`
    ),
    '',
    '## 6. Step-by-Step Build Sequence (7 Unified Workflow Stages)',
    ...workflow.stages.map(
      (st) =>
        `${st.step}. **${st.label}** [${st.completed ? 'DONE' : st.ready ? 'READY' : 'LOCKED'}] — ${st.summary} (${st.nextActionLabel})`
    ),
    '',
    '## 7. Certification Status, Rebar/H2 Safety Traps & Pass/Fail Gates (8 Bays)',
    `- **Rebar Grade Check**: \`${rebarH2State.rebarGradeSelected}\` (${safetyLoop.rebarWeldable ? 'PASS — ASTM A706 Weldable' : 'FAIL — Reject brittle ASTM A615'})`,
    `- **Fuel-Cell Bay Ventilation**: \`${rebarH2State.fuelCellBayVentilation}\` (${safetyLoop.bayVentilationSafe ? 'PASS — Open-Top Natural Buoyancy Vent' : 'FAIL — Remove Solid Enclosed Roof'})`,
    `- **STM32/ESP32 Hardware Safety Loop**: Status \`${safetyLoop.status}\` · OS-Bypass Verified: ${safetyLoop.osBypassVerified ? 'YES' : 'PENDING'} · ${safetyLoop.advice}`,
    '',
    '| Bay ID | Station | Score | Critical Faults | Gate |',
    '|---|---|---|---|---|',
    ...badges.map(
      (b) =>
        `| \`${b.bayId}\` | ${b.title} | ${b.score}% | ${b.criticalFaults} | ${b.passed ? 'PASS' : 'PENDING'} |`
    ),
    '',
    '### Mandatory Pass/Fail Rules Across All 8 Stations',
    ...CERTIFICATION_STATIONS.map(
      (st) => `- **${st.title}**: ${st.passingGate} — Traps: ${st.safetyTraps.join('; ')}`
    ),
  ];

  return lines.join('\n') + '\n';
}

export function generateShopFloorPacketJson(
  input: ShopFloorPacketInput
): string {
  const rebarBom = getRebarH2BomSummary(input.rebarH2State.powertrainMode);
  const safetyLoop = evaluateRebarH2SafetyLoop(input.rebarH2State);
  const stockStage = input.workflow.stages.find((s) => s.id === 'STOCK_LOADING');

  return JSON.stringify(
    {
      schemaVersion: 'wikihouse-shop-packet/1.0',
      generatedAtIso: new Date().toISOString(),
      activeWikihouse: {
        communityId: input.community.id,
        communityName: input.community.name,
        buildings: input.community.buildings,
        totalBlocks: input.cutList.totalBlockCount,
        totalSheets: input.cutList.totalSheets,
        bom: input.cutList.bom,
      },
      allWikihouseDesigns: WIKIHOUSE_DESIGNS.map((d) => ({
        id: d.id,
        code: d.code,
        name: d.name,
        sizeLabel: d.sizeLabel,
        series: d.building.series,
      })),
      activeRobot: {
        unitCode: input.robotFleet.activeUnit.unitCode,
        robotLabel: input.robotBom.robotLabel,
        chassisMaterial: input.robotBom.chassisMaterial,
        quantity: input.robotBom.quantity,
        powertrainMode: input.rebarH2State.powertrainMode,
        inHouseUnitCostEur: input.robotBom.inHouseUnitCostEur,
        savingsPerRobotEur: input.robotBom.savingsPerRobotEur,
        cotsItems: input.robotBom.cotsItems,
      },
      allRobotDesigns: ROBOT_DESIGNS,
      stockLoadingChecklist: {
        completed: Boolean(stockStage?.completed),
        summary: stockStage?.summary ?? '',
      },
      cutSheetsAndToolpathsSummary: {
        woodSheets: input.cutList.sheets.map((s) => ({
          sheetCode: s.sheetCode,
          material: s.material,
          partsCount: s.parts.length,
          utilizationPct: s.utilizationPct,
        })),
        laserSheets: input.fabrication.laser.sheets.map((s) => ({
          sheetCode: s.sheetCode,
          material: s.material,
          thicknessMm: s.thicknessMm,
          partsCount: s.parts.length,
          pierceCount: s.pierceCount,
          utilizationPct: s.utilizationPct,
        })),
        weldingBars6m: input.fabrication.welding.totalBars6m,
        weldingWeightKg: input.fabrication.welding.totalSteelWeightKg,
        machiningBars3m: input.fabrication.machining.totalBars3m,
      },
      rebarH2UsdBom: rebarBom,
      rebarH2SafetyLoop: {
        state: input.rebarH2State,
        telemetry: safetyLoop,
      },
      workflow: input.workflow,
      badges: input.badges,
      certificationStations: CERTIFICATION_STATIONS,
    },
    null,
    2
  );
}
