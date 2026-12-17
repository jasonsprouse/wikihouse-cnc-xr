import type { AuditEvent } from '../certification/certificationSchema';
import type { BayBadgeScore } from '../makerspace/makerspaceCertification';
import type {
  PowertrainMode,
  RebarH2ArmCertState,
  RebarH2UsdBomItem,
} from './types';

export const REBAR_H2_USD_BOM: RebarH2UsdBomItem[] = [
  {
    sku: 'RBR-A706-60FT',
    subsystem: 'FRAME_REBAR',
    name: '#4 (12 mm) ASTM A706 Weldable Steel Rebar (~60 ft / 18.3 m)',
    spec: 'Low-alloy controlled-chemistry weldable deformed rebar (AWS D1.4); rejects brittle ASTM A615',
    qty: 1,
    unitCostUsd: 95,
    lineTotalUsd: 95,
    includedInBatteryOnly: true,
    includedInH2Hybrid: true,
  },
  {
    sku: 'STL-635-GUSSET',
    subsystem: 'FRAME_REBAR',
    name: '1/4" (6.35 mm) Mild Steel Laser/Plasma-Cut Arm Gussets & Plates',
    spec: '6.35 mm S275/A36 steel clevis lugs, slewing-ring base plate & space-frame node gussets',
    qty: 1,
    unitCostUsd: 165,
    lineTotalUsd: 165,
    includedInBatteryOnly: true,
    includedInH2Hybrid: true,
  },
  {
    sku: 'ARM-SLEW-150',
    subsystem: 'MANIPULATOR_4DOF',
    name: '150 mm Slewing Ring Bearing + Pillow Blocks + Worm-Gear Slew Motor w/ Encoder',
    spec: 'Crossed-roller 150 mm turret bearing, self-locking worm gearbox & quadrature position encoder',
    qty: 1,
    unitCostUsd: 310,
    lineTotalUsd: 310,
    includedInBatteryOnly: true,
    includedInH2Hybrid: true,
  },
  {
    sku: 'ARM-ACT-ISO9409',
    subsystem: 'MANIPULATOR_4DOF',
    name: '24V/48V Feedback Linear Actuators (2× 1500N–3000N) + Grade 8 Clevis Pins + ISO 9409-1 Plate',
    spec: 'Potentiometer/Hall-feedback heavy-duty actuators, Grade 8 fasteners & ISO 9409-1 quick-change wrist',
    qty: 1,
    unitCostUsd: 440,
    lineTotalUsd: 440,
    includedInBatteryOnly: true,
    includedInH2Hybrid: true,
  },
  {
    sku: 'DRV-BLDC-VESC4X',
    subsystem: 'DRIVETRAIN_VESC',
    name: '4× 48V 1000W BLDC Drive Motors + 4× VESC ESCs + CAN/H-Bridge Arm Drivers',
    spec: 'Skid-steer / wheel-legged hub & geared BLDC motors, VESC CAN-FD FOC & closed-loop arm drivers',
    qty: 1,
    unitCostUsd: 1180,
    lineTotalUsd: 1180,
    includedInBatteryOnly: true,
    includedInH2Hybrid: true,
  },
  {
    sku: 'CMP-ROS2-EDGE',
    subsystem: 'COMPUTE_ROS2',
    name: 'Raspberry Pi 5 (8GB) / Jetson Orin Nano ROS 2 Compute + LiDAR/IMU/Depth Sensors',
    spec: 'ROS 2 MoveIt 2, Nav2, CAN-FD bus adapter, 360° safety LiDAR, stereo depth & 9-DOF IMU',
    qty: 1,
    unitCostUsd: 420,
    lineTotalUsd: 420,
    includedInBatteryOnly: true,
    includedInH2Hybrid: true,
  },
  {
    sku: 'SAF-STM32-LOOP',
    subsystem: 'SAFETY_LOOP',
    name: 'STM32/ESP32 Independent Hardware Safety Loop + H2/Temp Sensors + Dual-Ch E-Stop + 48V 100A Contactor',
    spec: 'OS-bypassing safety MCU monitoring highest-point H2 sensor, stack temp & mushroom E-stop latch',
    qty: 1,
    unitCostUsd: 170,
    lineTotalUsd: 170,
    includedInBatteryOnly: true,
    includedInH2Hybrid: true,
  },
  {
    sku: 'PWR-48V25AH-LFP',
    subsystem: 'BATTERY_BUFFER',
    name: '48V 25Ah LiFePO4 Buffer Pack + Smart BMS',
    spec: 'High-discharge LiFePO4 buffer pack (standalone battery-only test build & PEM peak-load buffer)',
    qty: 1,
    unitCostUsd: 420,
    lineTotalUsd: 420,
    includedInBatteryOnly: true,
    includedInH2Hybrid: true,
  },
  {
    sku: 'H2-PEM-1500W',
    subsystem: 'H2_PEM_DROPIN',
    name: '1.5 kW Nominal Air-Cooled PEM Fuel Cell Stack + Controller',
    spec: 'Open-cathode air-cooled dorsal PEM stack with purge blower, thermal thermistor & FC ECU',
    qty: 1,
    unitCostUsd: 3650,
    lineTotalUsd: 3650,
    includedInBatteryOnly: false,
    includedInH2Hybrid: true,
  },
  {
    sku: 'H2-TANK-300BAR',
    subsystem: 'H2_PEM_DROPIN',
    name: '6.8L–9L 300-bar Type III/IV Carbon-Composite H2 Cylinder',
    spec: 'UN/ISO 11119-3 lightweight composite pressure vessel + cylinder hand valve & TPRD relief',
    qty: 1,
    unitCostUsd: 1280,
    lineTotalUsd: 1280,
    includedInBatteryOnly: false,
    includedInH2Hybrid: true,
  },
  {
    sku: 'H2-REG-NCSOL',
    subsystem: 'H2_PEM_DROPIN',
    name: 'Dual-Stage ~0.5 bar Pressure Regulator + 12V/24V NC Solenoid Shutoff Valve + Stainless Lines',
    spec: '300 bar -> 0.5 bar dual-stage regulation + fail-closed Normally-Closed H2 shutoff solenoid',
    qty: 1,
    unitCostUsd: 410,
    lineTotalUsd: 410,
    includedInBatteryOnly: false,
    includedInH2Hybrid: true,
  },
  {
    sku: 'H2-DCDC-48V',
    subsystem: 'H2_PEM_DROPIN',
    name: 'Bidirectional 48V Buck/Boost Converter + 12V/5V DC-DC Converters',
    spec: 'Matches PEM stack V-I curve to 48V LiFePO4 bus & supplies isolated 24V/12V/5V control rails',
    qty: 1,
    unitCostUsd: 240,
    lineTotalUsd: 240,
    includedInBatteryOnly: false,
    includedInH2Hybrid: true,
  },
];

export const INITIAL_REBAR_H2_CERT_STATE: RebarH2ArmCertState = {
  powertrainMode: 'H2_HYBRID',
  rebarGradeSelected: 'ASTM_A615_TRAP', // Starts with brittle A615 trap — operator must reject & switch to ASTM A706!
  fuelCellBayVentilation: 'SOLID_ROOF_TRAP', // Starts with solid enclosed roof trap — must enforce open-top vent!
  rebarTrussWelded: false,
  slewingRingAnd4DofArmMounted: false,
  iso9409PlateAndDriveVerified: false,
  ros2ComputeAndCanVerified: false,
  h2LeakSensorHighestPointMounted: false,
  h2RegulatorAndNcSolenoidVerified: false,
  h2LeakFaultInjected: false,
  h2LeakCutoffVerified: false,
  stackOverTempFaultInjected: false,
  stackOverTempCutoffVerified: false,
  eStopFaultInjected: false,
  dualChannelEStopTested: false,
  qaSubmittedVerdict: null,
  qaCorrect: false,
};

export interface RebarH2BomSummary {
  mode: PowertrainMode;
  items: RebarH2UsdBomItem[];
  totalUsd: number;
  batteryOnlyUsd: number;
  h2HybridUsd: number;
  h2DropInDeltaUsd: number;
}

export function getRebarH2BomSummary(mode: PowertrainMode): RebarH2BomSummary {
  const batteryOnlyItems = REBAR_H2_USD_BOM.filter((i) => i.includedInBatteryOnly);
  const h2HybridItems = REBAR_H2_USD_BOM.filter((i) => i.includedInH2Hybrid);

  const batteryOnlyUsd = batteryOnlyItems.reduce((s, i) => s + i.lineTotalUsd, 0);
  const h2HybridUsd = h2HybridItems.reduce((s, i) => s + i.lineTotalUsd, 0);
  const h2DropInDeltaUsd = h2HybridUsd - batteryOnlyUsd;
  const items = mode === 'BATTERY_ONLY' ? batteryOnlyItems : h2HybridItems;
  const totalUsd = mode === 'BATTERY_ONLY' ? batteryOnlyUsd : h2HybridUsd;

  return {
    mode,
    items,
    totalUsd,
    batteryOnlyUsd,
    h2HybridUsd,
    h2DropInDeltaUsd,
  };
}

export interface RebarH2SafetyLoopTelemetry {
  rebarWeldable: boolean;
  bayVentilationSafe: boolean;
  ncSolenoidEnergized: boolean;
  contactor48V100AClosed: boolean;
  safetyLoopLatched: boolean;
  osBypassVerified: boolean;
  status: 'A615_BRITTLE_TRAP' | 'ENCLOSED_H2_TRAP' | 'FAULT_CUTOFF_ACTIVE' | 'READY' | 'CERTIFIED';
  advice: string;
}

export function evaluateRebarH2SafetyLoop(
  state: RebarH2ArmCertState
): RebarH2SafetyLoopTelemetry {
  const rebarWeldable = state.rebarGradeSelected === 'ASTM_A706_WELDABLE';
  const bayVentilationSafe = state.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED';
  const osBypassVerified =
    state.h2LeakCutoffVerified &&
    state.stackOverTempCutoffVerified &&
    state.dualChannelEStopTested;

  if (!rebarWeldable) {
    return {
      rebarWeldable: false,
      bayVentilationSafe,
      ncSolenoidEnergized: false,
      contactor48V100AClosed: false,
      safetyLoopLatched: true,
      osBypassVerified,
      status: 'A615_BRITTLE_TRAP',
      advice:
        'ASTM A615 standard rebar detected! Uncontrolled carbon equivalent causes brittle HAZ weld cracking under 4-DOF arm loads. Reject A615 and select low-alloy weldable ASTM A706.',
    };
  }

  if (!bayVentilationSafe) {
    return {
      rebarWeldable: true,
      bayVentilationSafe: false,
      ncSolenoidEnergized: false,
      contactor48V100AClosed: false,
      safetyLoopLatched: true,
      osBypassVerified,
      status: 'ENCLOSED_H2_TRAP',
      advice:
        'Solid enclosed dorsal roof trap active! Hydrogen rises at 1.2 m/s and pockets under solid canopies. Remove solid cover and enforce Open-Top Ventilated Fuel-Cell Bay.',
    };
  }

  if (state.h2LeakFaultInjected || state.stackOverTempFaultInjected || state.eStopFaultInjected) {
    const cause = state.h2LeakFaultInjected
      ? 'Highest-point H2 leak sensor (> 1.0% LEL)'
      : state.stackOverTempFaultInjected
        ? 'PEM stack over-temperature (> 72 °C)'
        : 'Dual-channel mushroom E-stop latched';
    return {
      rebarWeldable: true,
      bayVentilationSafe: true,
      ncSolenoidEnergized: false,
      contactor48V100AClosed: false,
      safetyLoopLatched: true,
      osBypassVerified: true,
      status: 'FAULT_CUTOFF_ACTIVE',
      advice: `STM32/ESP32 INDEPENDENT HARDWARE CUTOFF ACTIVE (${cause})! 12V/24V NC H2 solenoid de-energized (CLOSED) and 48V 100A main contactor OPENED, bypassing ROS 2 OS.`,
    };
  }

  const allChecksComplete =
    state.rebarTrussWelded &&
    state.slewingRingAnd4DofArmMounted &&
    state.iso9409PlateAndDriveVerified &&
    state.ros2ComputeAndCanVerified &&
    state.h2LeakSensorHighestPointMounted &&
    state.h2RegulatorAndNcSolenoidVerified &&
    osBypassVerified &&
    state.qaSubmittedVerdict === 'PASS' &&
    state.qaCorrect &&
    !state.eStopFaultInjected;

  if (allChecksComplete) {
    return {
      rebarWeldable: true,
      bayVentilationSafe: true,
      ncSolenoidEnergized: state.powertrainMode === 'H2_HYBRID',
      contactor48V100AClosed: true,
      safetyLoopLatched: false,
      osBypassVerified: true,
      status: 'CERTIFIED',
      advice:
        state.powertrainMode === 'H2_HYBRID'
          ? 'ASTM A706 Rebar Space-Frame, 4-DOF Arm, Open-Top 1.5 kW PEM H2 Bay & STM32/ESP32 OS-bypass safety loop CERTIFIED.'
          : 'ASTM A706 Rebar Space-Frame, 4-DOF Arm & 48V Battery-Only Test Build CERTIFIED (ready for drop-in H2 PEM upgrade).',
    };
  }

  return {
    rebarWeldable: true,
    bayVentilationSafe: true,
    ncSolenoidEnergized:
      state.powertrainMode === 'H2_HYBRID' && state.h2RegulatorAndNcSolenoidVerified,
    contactor48V100AClosed: state.iso9409PlateAndDriveVerified,
    safetyLoopLatched: false,
    osBypassVerified,
    status: 'READY',
    advice:
      'A706 weldable rebar & open-top ventilation verified. Complete 4-DOF arm fabrication, H2 sensor/regulator checks, and all 3 STM32/ESP32 hardware fault-cutoff tests.',
  };
}

export function scoreRebarH2ArmBay(
  state: RebarH2ArmCertState,
  auditLog: AuditEvent[]
): BayBadgeScore {
  let pts = 0;

  // 1. Rebar weldability trap (+15)
  if (state.rebarGradeSelected === 'ASTM_A706_WELDABLE') {
    pts += 15;
  }

  // 2. Open-top ventilation trap (+15)
  if (state.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED') {
    pts += 15;
  }

  // 3. Structural & 4-DOF arm fabrication (+25)
  if (state.rebarTrussWelded) pts += 7;
  if (state.slewingRingAnd4DofArmMounted) pts += 6;
  if (state.iso9409PlateAndDriveVerified) pts += 6;
  if (state.ros2ComputeAndCanVerified) pts += 6;

  // 4. H2 sensor/regulator/NC solenoid & DC-DC (+15)
  if (state.h2LeakSensorHighestPointMounted) pts += 8;
  if (state.h2RegulatorAndNcSolenoidVerified) pts += 7;

  // 5. STM32/ESP32 independent safety loop cutoff verification (+20)
  if (state.h2LeakCutoffVerified) pts += 7;
  if (state.stackOverTempCutoffVerified) pts += 7;
  if (state.dualChannelEStopTested) pts += 6;

  // 6. QA sign-off (+10)
  if (state.qaSubmittedVerdict === 'PASS' && state.qaCorrect) {
    pts += 10;
  }

  const criticalFaults = auditLog.filter(
    (e) => e.severity === 'CRITICAL_SAFETY' && e.message.includes('[REBAR_H2]')
  ).length;

  const score = Math.min(100, pts);
  const passed =
    score >= 85 &&
    criticalFaults === 0 &&
    state.rebarGradeSelected === 'ASTM_A706_WELDABLE' &&
    state.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED' &&
    !state.eStopFaultInjected;

  return {
    bayId: 'REBAR_H2_ARM',
    title: 'Rebar Space-Frame, 4-DOF Arm & H2 Hybrid',
    score,
    criticalFaults,
    passed,
  };
}
