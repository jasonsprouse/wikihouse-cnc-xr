import type {
  EquipmentLineItem,
  EquipmentTier,
  FacilitySafetyIssue,
  MakerspaceFacilityConfig,
  MakerspaceInfrastructureBom,
} from './types';

export const NFPA_HOT_WORK_SEPARATION_M = 11.0; // 35 ft NFPA 51B standard

export const DEFAULT_MAKERSPACE_CONFIG: MakerspaceFacilityConfig = {
  facilityName: 'WikiHouse Community Microfactory & Metal Shop',
  floorWidthM: 22,
  floorDepthM: 14,
  equipmentTier: 'COMMUNITY_PRO',
  mainSupplyKva: 100,
  fireRatedHotWorkWall: true,
  separateDustAndSparkDucts: true,
  fireSuppressionSystem: true,
  eyewashAndFirstAid: true,
  esdGroundedWorkbench: true,
  robotTestCellInterlock: true,
  bays: [
    {
      bayId: 'WOOD_CNC',
      name: 'Wood CNC Router Bay',
      xM: -6.2,
      zM: -2.6,
      widthM: 7.8,
      depthM: 6.4,
      hazardClass: 'COMBUSTIBLE_DUST',
      color: '#f59e0b',
    },
    {
      bayId: 'LASER',
      name: 'Fiber & CO₂ Laser Bay',
      xM: -6.8,
      zM: 3.9,
      widthM: 5.8,
      depthM: 4.2,
      hazardClass: 'CLASS4_LASER',
      color: '#06b6d4',
    },
    {
      bayId: 'WELDING',
      name: 'Hot-Work MIG/TIG Welding Bay',
      xM: 6.2,
      zM: -2.6,
      widthM: 7.6,
      depthM: 6.4,
      hazardClass: 'HOT_WORK_SPARKS',
      color: '#f97316',
    },
    {
      bayId: 'MACHINING',
      name: 'CNC Mill & Lathe Machine Shop',
      xM: 6.6,
      zM: 3.9,
      widthM: 6.6,
      depthM: 4.2,
      hazardClass: 'ROTATING_METAL',
      color: '#a855f7',
    },
    {
      bayId: 'ROBOT_ASSEMBLY',
      name: 'ESD Modular Robot Assembly Bay',
      xM: -1.6,
      zM: 4.2,
      widthM: 3.8,
      depthM: 3.6,
      hazardClass: 'ESD_BATTERY_48V',
      color: '#10b981',
    },
    {
      bayId: 'ROBOT_TESTING',
      name: 'ISO 3691-4 Robot Test Cell',
      xM: 1.9,
      zM: 4.2,
      widthM: 3.6,
      depthM: 3.6,
      hazardClass: 'AUTONOMOUS_MOTION_CELL',
      color: '#38bdf8',
    },
  ],
};

function buildEquipmentCatalog(tier: EquipmentTier): EquipmentLineItem[] {
  const scale = tier === 'STARTER' ? 0.72 : tier === 'INDUSTRIAL' ? 1.45 : 1.0;

  return [
    {
      id: 'eq-cnc-router',
      bayId: 'WOOD_CNC',
      name: '3-Axis 2440×1220 CNC Router + 9 kW Spindle & Vacuum Bed',
      spec: 'ATC 8-tool rack, 7.5 kW claw vacuum pump, flycut MDF table',
      powerKw: 16.5,
      extractionCfm: 2400,
      airCfm: 6,
      unitCostEur: Math.round(32000 * scale),
      quantity: 1,
    },
    {
      id: 'eq-wood-dust',
      bayId: 'WOOD_CNC',
      name: 'Dedicated Cyclone Wood Dust Collector (HEPA + Grounded Ducting)',
      spec: 'Explosion-vented cyclone dedicated exclusively to timber bay',
      powerKw: 4.0,
      extractionCfm: 0,
      airCfm: 0,
      unitCostEur: Math.round(5400 * scale),
      quantity: 1,
    },
    {
      id: 'eq-fiber-laser',
      bayId: 'LASER',
      name: tier === 'STARTER' ? '1.5 kW Enclosed Fiber Laser Cutter' : '3.0 kW Enclosed Fiber Laser (2500×1250)',
      spec: 'Class 1 interlocked enclosure, 1064 nm OD6+ viewport, O₂/N₂ assist',
      powerKw: tier === 'STARTER' ? 9.0 : 14.5,
      extractionCfm: 1400,
      airCfm: 12,
      unitCostEur: Math.round(38000 * scale),
      quantity: 1,
    },
    {
      id: 'eq-co2-laser',
      bayId: 'LASER',
      name: '150 W CO₂ Laser Cutter (1300×900 Acrylic & Templates)',
      spec: '10.6 µm optical path, CW-5200 chiller, HEPA + activated carbon',
      powerKw: 2.2,
      extractionCfm: 550,
      airCfm: 4,
      unitCostEur: Math.round(6800 * scale),
      quantity: 1,
    },
    {
      id: 'eq-mig-tig',
      bayId: 'WELDING',
      name: '350 A Synergic MIG/MAG + 250 A AC/DC TIG Welder Pair',
      spec: '400V 3Φ inverters, Argon/CO₂ dual manifolds, certified welding table',
      powerKw: 15.0,
      extractionCfm: 1200,
      airCfm: 8,
      unitCostEur: Math.round(11500 * scale),
      quantity: 1,
    },
    {
      id: 'eq-weld-fume',
      bayId: 'WELDING',
      name: 'Spark-Arresting Welding Fume Extraction Arm + Filter Unit',
      spec: 'Dedicated metal-spark-safe cartridge filtration (isolated from wood)',
      powerKw: 2.2,
      extractionCfm: 0,
      airCfm: 0,
      unitCostEur: Math.round(4200 * scale),
      quantity: 1,
    },
    {
      id: 'eq-vmc-mill',
      bayId: 'MACHINING',
      name: '3-Axis Vertical Machining Center (CNC Mill)',
      spec: 'BT40 10,000 RPM spindle, flood coolant, full interlocked enclosure',
      powerKw: 11.0,
      extractionCfm: 350,
      airCfm: 8,
      unitCostEur: Math.round(44000 * scale),
      quantity: 1,
    },
    {
      id: 'eq-lathe',
      bayId: 'MACHINING',
      name: 'Precision Engine / CNC Tool-Room Lathe + Cold Saw',
      spec: '3-jaw chuck with spring-ejected safety key, DRO, miter cold saw',
      powerKw: 5.5,
      extractionCfm: 200,
      airCfm: 3,
      unitCostEur: Math.round(14500 * scale),
      quantity: 1,
    },
    {
      id: 'eq-compressor',
      bayId: 'INFRASTRUCTURE',
      name: '11 kW Rotary Screw Compressor + Refrigerated Air Dryer',
      spec: '55 CFM @ 8 bar clean dry air for laser assist, ATC & pneumatic clamps',
      powerKw: 11.0,
      extractionCfm: 0,
      airCfm: 0,
      unitCostEur: Math.round(7800 * scale),
      quantity: 1,
    },
    {
      id: 'eq-robot-esd-bench',
      bayId: 'ROBOT_ASSEMBLY',
      name: 'ANSI/ESD S20.20 Robot Assembly Bench + 48V Bench PSU & Torque Calibrator',
      spec: '1 MΩ grounded mat/straps, 0–60V 5A current-limited PSU, CAN-FD analyzer, digital torque wrench',
      powerKw: 1.8,
      extractionCfm: 150,
      airCfm: 2,
      unitCostEur: Math.round(6400 * scale),
      quantity: 1,
    },
    {
      id: 'eq-robot-test-cell',
      bayId: 'ROBOT_TESTING',
      name: 'ISO 3691-4 / ISO/TS 15066 Instrumented Robot Safety Test Cell',
      spec: 'Perimeter safety fence, optical light curtain, wireless Category-3 E-Stop & force/stop-distance rig',
      powerKw: 1.6,
      extractionCfm: 0,
      airCfm: 0,
      unitCostEur: Math.round(9200 * scale),
      quantity: 1,
    },
  ];
}

export function evaluateMakerspaceFacility(
  config: MakerspaceFacilityConfig
): MakerspaceInfrastructureBom {
  const equipment = buildEquipmentCatalog(config.equipmentTier);
  const floorAreaM2 = +(config.floorWidthM * config.floorDepthM).toFixed(1);

  const woodBay = config.bays.find((b) => b.bayId === 'WOOD_CNC');
  const weldBay = config.bays.find((b) => b.bayId === 'WELDING');

  const woodToWeldSeparationM =
    woodBay && weldBay
      ? +Math.hypot(woodBay.xM - weldBay.xM, woodBay.zM - weldBay.zM).toFixed(1)
      : 0;

  const connectedPowerKw = +equipment
    .reduce((sum, eq) => sum + eq.powerKw * eq.quantity, 0)
    .toFixed(1);

  // Typical workshop demand diversity factor 0.62 & 0.90 power factor
  const diversifiedLoadKva = +((connectedPowerKw * 0.62) / 0.9).toFixed(1);
  const threePhaseAmps400V = Math.round((diversifiedLoadKva * 1000) / (Math.sqrt(3) * 400));
  const powerHeadroomKva = +(config.mainSupplyKva - diversifiedLoadKva).toFixed(1);

  const woodDustExtractionCfm = equipment
    .filter((e) => e.bayId === 'WOOD_CNC')
    .reduce((sum, e) => sum + e.extractionCfm, 0);

  const metalAndLaserFumeCfm = equipment
    .filter((e) => e.bayId !== 'WOOD_CNC')
    .reduce((sum, e) => sum + e.extractionCfm, 0);

  const compressedAirCfm = equipment.reduce((sum, e) => sum + e.airCfm, 0);
  const hotWorkPartitionWallM = config.fireRatedHotWorkWall
    ? Math.round(config.floorDepthM * 0.85)
    : 0;
  const fireExtinguishersRequired = Math.max(4, Math.ceil(floorAreaM2 / 65));

  const totalEquipmentCostEur =
    equipment.reduce((sum, e) => sum + e.unitCostEur * e.quantity, 0) +
    (config.fireRatedHotWorkWall ? hotWorkPartitionWallM * 420 : 0) +
    (config.fireSuppressionSystem ? Math.round(floorAreaM2 * 38) : 0);

  const safetyIssues: FacilitySafetyIssue[] = [];

  // Critical Check 1: NFPA 51B Hot-Work vs Combustible Wood Dust
  const hotWorkCompliant =
    woodToWeldSeparationM >= NFPA_HOT_WORK_SEPARATION_M || config.fireRatedHotWorkWall;

  if (!hotWorkCompliant) {
    safetyIssues.push({
      id: 'issue-hotwork-sep',
      severity: 'CRITICAL',
      code: 'NFPA_51B_HOTWORK_VIOLATION',
      title: 'Combustible Wood Dust Inside Hot-Work Spark Radius',
      message: `Wood CNC Bay and Welding Bay are only ${woodToWeldSeparationM} m apart (< 11.0 m / 35 ft NFPA 51B minimum) with NO fire-rated partition wall.`,
      remediation:
        'Enable the 2-Hour Fire-Rated Hot-Work Partition Wall or increase bay separation to >= 11.0 m.',
    });
  }

  // Critical Check 2: Shared Wood Dust & Metal Spark Ductwork Explosion Hazard
  if (!config.separateDustAndSparkDucts) {
    safetyIssues.push({
      id: 'issue-shared-duct',
      severity: 'CRITICAL',
      code: 'COMBUSTIBLE_DUST_EXPLOSION',
      title: 'Shared Wood Dust & Spark Extraction Duct Hazard',
      message:
        'Connecting welding/grinding spark extraction to the wood dust collector risks catastrophic sawdust deflagration inside the cyclone!',
      remediation:
        'Enforce strictly isolated wood dust collection and spark-arrested metal fume exhaust ducts.',
    });
  }

  // Critical Check 3: 3-Phase Electrical Overload
  if (powerHeadroomKva < 0) {
    safetyIssues.push({
      id: 'issue-power-overload',
      severity: 'CRITICAL',
      code: 'THREE_PHASE_OVERLOAD',
      title: '3-Phase Service Supply Undersized',
      message: `Diversified workshop load (${diversifiedLoadKva} kVA) exceeds main 400V 3Φ supply (${config.mainSupplyKva} kVA) by ${Math.abs(powerHeadroomKva)} kVA.`,
      remediation: 'Upgrade service supply to >= 63 kVA or drop equipment tier to Starter.',
    });
  } else if (powerHeadroomKva < 8) {
    safetyIssues.push({
      id: 'issue-power-tight',
      severity: 'WARNING',
      code: 'LOW_POWER_HEADROOM',
      title: 'Tight Electrical Headroom (< 8 kVA)',
      message: `Only ${powerHeadroomKva} kVA reserve available when CNC router, laser, and welders operate concurrently.`,
      remediation: 'Schedule heavy MIG welding runs staggered from peak fiber-laser + CNC shifts.',
    });
  }

  if (!config.fireSuppressionSystem) {
    safetyIssues.push({
      id: 'issue-fire-suppression',
      severity: 'WARNING',
      code: 'NO_FIRE_SUPPRESSION',
      title: 'Fire Suppression & Extinguisher Stations Incomplete',
      message:
        'Laser cutters and welding bays require dedicated CO₂ + Class ABC extinguisher stations and thermal fire watch.',
      remediation: 'Enable Fire Suppression & Extinguisher Stations in Facility Safety Controls.',
    });
  }

  if (!config.eyewashAndFirstAid) {
    safetyIssues.push({
      id: 'issue-eyewash',
      severity: 'WARNING',
      code: 'NO_EYEWASH_STATION',
      title: 'Missing Plumbed Eyewash & Burn First-Aid Station',
      message: 'Machining coolant splashes and grinding debris require an ANSI Z358.1 eyewash within 10 seconds.',
      remediation: 'Install Eyewash & First-Aid Station near the Machine Shop / Welding boundary.',
    });
  }

  if (config.esdGroundedWorkbench === false) {
    safetyIssues.push({
      id: 'issue-esd-bench',
      severity: 'WARNING',
      code: 'ESD_BENCH_UNGROUNDED',
      title: 'Robot Assembly ESD Grounding Disabled',
      message: 'Ungrounded assembly benches risk ESD damage to BMS/CAN-FD boards and unsafe 48V battery servicing.',
      remediation: 'Enable ANSI/ESD S20.20 Grounded Assembly Bench in Facility Safety Controls.',
    });
  }

  if (config.robotTestCellInterlock === false) {
    safetyIssues.push({
      id: 'issue-robot-test-interlock',
      severity: 'CRITICAL',
      code: 'ROBOT_TEST_INTERLOCK_MISSING',
      title: 'Robot Test Cell Light Curtain & Gate Interlock Bypassed',
      message: 'Running dynamic autonomous robot trials without perimeter interlock fencing violates ISO 3691-4.',
      remediation: 'Enable ISO 3691-4 Robot Test Cell Safety Interlock in Facility Controls.',
    });
  }

  const facilityReadyForCertification =
    safetyIssues.filter((i) => i.severity === 'CRITICAL').length === 0;

  return {
    floorAreaM2,
    woodToWeldSeparationM,
    hotWorkCompliant,
    connectedPowerKw,
    diversifiedLoadKva,
    threePhaseAmps400V,
    powerHeadroomKva,
    woodDustExtractionCfm,
    metalAndLaserFumeCfm,
    compressedAirCfm,
    hotWorkPartitionWallM,
    fireExtinguishersRequired,
    totalEquipmentCostEur,
    equipment,
    safetyIssues,
    facilityReadyForCertification,
  };
}
