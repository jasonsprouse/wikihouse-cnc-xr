import { ROUTER_BITS } from '../certification/certificationSchema';
import { computeVacuumTelemetry } from '../certification/cncPhysics';
import type { CertificationBayId } from '../tracks/trackRegistry';
import type { AppState } from '../../state/useAppStore';

export interface BayStepSpec {
  stepIndex: number;
  stepNumber: number;
  title: string;
  instruction: string;
  whyItMatters: string;
  targetPropPosition: [number, number, number];
  completed: boolean;
  locked: boolean;
  activeTrap: string | null;
}

export interface BayStepperModel {
  bayId: CertificationBayId;
  bayTitle: string;
  currentStepIndex: number;
  totalSteps: number;
  completedCount: number;
  activeTrap: string | null;
  allCompleted: boolean;
  steps: BayStepSpec[];
}

interface RawBayStep {
  title: string;
  instruction: string;
  whyItMatters: string;
  targetPropPosition: [number, number, number];
  completed: boolean;
  activeTrap?: string | null;
}

function finalizeStepperModel(
  bayId: CertificationBayId,
  bayTitle: string,
  rawSteps: RawBayStep[],
  globalTrap: string | null = null
): BayStepperModel {
  const totalSteps = rawSteps.length;
  const steps: BayStepSpec[] = rawSteps.map((raw, idx) => {
    const prevCompleted = idx === 0 ? true : rawSteps.slice(0, idx).every((s) => s.completed);
    return {
      stepIndex: idx,
      stepNumber: idx + 1,
      title: raw.title,
      instruction: raw.instruction,
      whyItMatters: raw.whyItMatters,
      targetPropPosition: raw.targetPropPosition,
      completed: raw.completed,
      locked: !prevCompleted,
      activeTrap: raw.activeTrap ?? null,
    };
  });

  const firstIncomplete = steps.findIndex((s) => !s.completed);
  const allCompleted = firstIncomplete === -1;
  const currentStepIndex = allCompleted ? Math.max(0, totalSteps - 1) : firstIncomplete;
  const completedCount = steps.filter((s) => s.completed).length;
  const currentTrap = steps[currentStepIndex]?.activeTrap ?? globalTrap;

  return {
    bayId,
    bayTitle,
    currentStepIndex,
    totalSteps,
    completedCount,
    activeTrap: currentTrap,
    allCompleted,
    steps,
  };
}

export function getBayStepperModel(bayId: CertificationBayId, state: AppState): BayStepperModel {
  switch (bayId) {
    case 'ZONING_SAFETY': {
      const z = state.zoningCert;
      const bom = state.fabrication.facilityBom;
      const hotWorkOk = z.checkedHotWorkWall && bom.hotWorkCompliant;
      const dustOk =
        z.checkedDustSparkIsolation &&
        !bom.safetyIssues.some((i) => i.code === 'COMBUSTIBLE_DUST_EXPLOSION');
      const powerOk = z.checkedPowerHeadroom && bom.powerHeadroomKva >= 0;
      const fireOk =
        z.checkedFireAndEyewash &&
        !bom.safetyIssues.some((i) => i.code === 'NO_FIRE_SUPPRESSION');
      const lotoOk = z.checkedMainLoto;

      return finalizeStepperModel(
        bayId,
        'Bay 1 · NFPA 51B Hot-Work & Spatial Zoning',
        [
          {
            title: 'NFPA 51B Hot-Work Separation',
            instruction:
              'Verify >= 11.0 m separation or a 2-hr fire-rated partition wall between Wood CNC and Welding.',
            whyItMatters:
              'Molten welding spatter travels up to 11 meters and can ignite combustible spruce sawdust.',
            targetPropPosition: [0.2, 2.2, -0.4],
            completed: hotWorkOk,
            activeTrap: !bom.hotWorkCompliant ? 'NFPA_51B_HOTWORK_VIOLATION' : null,
          },
          {
            title: 'Isolated Dust vs. Spark Ductwork',
            instruction:
              'Confirm the timber dust cyclone is physically isolated from metal and laser spark exhaust.',
            whyItMatters:
              'Pulling welding sparks into a wood-dust cyclone creates an explosive dust deflagration hazard.',
            targetPropPosition: [-2.8, 3.3, -1.8],
            completed: dustOk,
            activeTrap: bom.safetyIssues.some((i) => i.code === 'COMBUSTIBLE_DUST_EXPLOSION')
              ? 'COMBUSTIBLE_DUST_EXPLOSION'
              : null,
          },
          {
            title: '400V 3-Phase Load Headroom',
            instruction:
              'Verify diversified workshop demand stays inside the main 400V 3-phase service breaker capacity.',
            whyItMatters:
              'Exceeding 3-phase headroom trips main breakers mid-cut and drops CNC vacuum hold-down.',
            targetPropPosition: [0.0, 1.4, 2.0],
            completed: powerOk,
            activeTrap: bom.powerHeadroomKva < 0 ? 'THREE_PHASE_OVERLOAD' : null,
          },
          {
            title: 'Fire Extinguishers & ANSI Eyewash',
            instruction:
              'Confirm CO2/ABC extinguisher stations and an ANSI Z358.1 eyewash within 10 seconds reach.',
            whyItMatters:
              'Immediate chemical/particulate flushing and Class ABC/CO2 suppression prevent minor incidents from escalating.',
            targetPropPosition: [2.5, 1.3, 1.5],
            completed: fireOk,
            activeTrap: bom.safetyIssues.some((i) => i.code === 'NO_FIRE_SUPPRESSION')
              ? 'NO_FIRE_SUPPRESSION'
              : null,
          },
          {
            title: 'Main Isolator Lockout/Tagout (LOTO)',
            instruction:
              'Verify personal padlock & danger-tag isolation on the main 400V disconnect before machine service.',
            whyItMatters:
              'LOTO guarantees zero unexpected spindle or laser energization while hands are inside an enclosure.',
            targetPropPosition: [-4.0, 1.3, 0.0],
            completed: lotoOk,
          },
        ]
      );
    }

    case 'WOOD_CNC': {
      const vac = computeVacuumTelemetry({
        pumpOn: state.vacuumPumpOn,
        zonesEnabled: state.vacuumZones,
        spoilboardFlycutVerified: state.spoilboardFlycutVerified,
        leakFaultActive: state.vacuumLeakFaultActive,
      });
      const bitSpec = ROUTER_BITS.find((b) => b.id === state.installedBit);

      const step1Ppe =
        state.ppeGlasses &&
        state.ppeEarmuffs &&
        state.ppeDustMask &&
        !state.ppeLooseGlovesTrap;
      const step2HoldDown = state.spoilboardFlycutVerified && vac.safeHoldDown;
      const step3Tooling = Boolean(bitSpec?.validForSkylarkCutThrough) && state.colletTorqued;
      const step4DatumEstop = state.machineHomed && state.xyzZeroed && state.eStopTested && !state.eStopLatched;
      const step5Cam = state.auditedLayers.length >= 7 && state.fixedCamDefects.length >= 4;
      const step6CutQa = state.cutCompleted && state.caliperQaSubmittedCorrectly;

      const activeTrap = state.ppeLooseGlovesTrap
        ? 'ENTANGLEMENT_TRAP'
        : state.vacuumLeakFaultActive
          ? 'VACUUM_DROP'
          : state.chatterFaultActive
            ? 'SPINDLE_CHATTER'
            : state.eStopLatched
              ? 'ESTOP_LATCHED'
              : null;

      return finalizeStepperModel(
        bayId,
        'Bay 2 · 3-Axis Wood CNC Router (Skylark)',
        [
          {
            title: 'Equip Woodshop PPE (No Loose Gloves)',
            instruction:
              'Equip Safety Glasses, 30 dB Earmuffs, and FFP2 Dust Mask on the left tool bench while keeping Loose Gloves OFF.',
            whyItMatters:
              'Loose fabric gloves can snag on a 16,000 RPM router bit and pull your hand into the spindle.',
            targetPropPosition: [-2.07, 1.05, -0.45],
            completed: step1Ppe,
            activeTrap: state.ppeLooseGlovesTrap ? 'ENTANGLEMENT_TRAP' : null,
          },
          {
            title: 'Verify Spoilboard & Vacuum Hold-Down',
            instruction:
              'Click the MDF spoilboard to verify flatness, turn the Vacuum Pump ON, and open all 4 front valves (<= -0.75 bar).',
            whyItMatters:
              'Insufficient suction lets an 18 mm plywood sheet shift mid-cut and snap bits or fling parts.',
            targetPropPosition: [0.0, 0.85, 0.72],
            completed: step2HoldDown,
            activeTrap: state.vacuumLeakFaultActive ? 'VACUUM_DROP' : null,
          },
          {
            title: 'Install Compression Bit & Torque Collet',
            instruction:
              'Load a 9.5 mm or 12.5 mm 2-Flute Compression Bit from the rack and click the ER32 collet nut to torque.',
            whyItMatters:
              'Compression spirals shear both top and bottom plywood veneers cleanly without tear-out or bit breakage.',
            targetPropPosition: [-2.28, 1.08, -0.35],
            completed: step3Tooling,
          },
          {
            title: 'G28 Home, XYZ Probe & E-Stop Check',
            instruction:
              'Run G28 Home, click the Z-Touch Probe puck at the sheet origin, and cycle the red E-Stop mushroom.',
            whyItMatters:
              'Verifying datum zero and E-stop latching prevents plunging through the spoilboard or losing emergency shutoff.',
            targetPropPosition: [-1.78, 1.15, 1.05],
            completed: step4DatumEstop,
            activeTrap: state.eStopLatched ? 'ESTOP_LATCHED' : null,
          },
          {
            title: 'Audit 7-Layer DXF & Fix CAM Defects',
            instruction:
              'Audit all 7 WikiHouse R12 DXF layers and resolve the 4 seeded CAM defects (dog-bones, outside cut last).',
            whyItMatters:
              'Cutting perimeter outlines before interior slots breaks vacuum suction before the sheet finishes.',
            targetPropPosition: [0.0, 0.86, 0.0],
            completed: step5Cam,
          },
          {
            title: 'Run Live Cut, Fault Drills & Caliper QA',
            instruction:
              'Start the CNC cycle, handle vacuum/chatter alarms safely, and measure the bowtie slot (18.25 ±0.25 mm).',
            whyItMatters:
              'WikiHouse structural friction joints only lock tightly when milled within ±0.25 mm tolerance.',
            targetPropPosition: [0.25, 0.92, 0.15],
            completed: step6CutQa,
          },
        ],
        activeTrap
      );
    }

    case 'WELDING': {
      const w = state.weldingCert;
      const step1Ppe = w.ppeHelmet && w.ppeLeatherJacket && w.ppeWeldingGloves;
      const step2Isolation = w.curtainClosed && w.woodDustClearChecked;
      const step3GroundGas = w.groundClampAttached && w.gasCylinderOpen && !w.gasLeakFaultActive;
      const step4ArcRun = w.weldCompleted && w.gasFaultHandled && w.burnFaultHandled;
      const step5Qa = w.weldCompleted && w.qaCorrect;

      return finalizeStepperModel(
        bayId,
        'Bay 3 · MIG/TIG Structural Welding & AWS D1.4',
        [
          {
            title: 'Equip FR Welding PPE',
            instruction:
              'Equip Shade-11 Auto-Darkening Helmet, FR Leather Jacket, and Heavy MIG Welding Gloves.',
            whyItMatters:
              'Arc UV radiation and molten spatter cause instant flash burns and ignite synthetic clothing.',
            targetPropPosition: [1.85, 1.35, -1.05],
            completed: step1Ppe,
          },
          {
            title: 'Close Spark Curtain & Clear Dust',
            instruction:
              'Click the red PVC spark curtain to close it and verify the floor is clear of combustible wood dust.',
            whyItMatters:
              'Unshielded welding arcs expose nearby operators to UV flash and ignite stray timber shavings.',
            targetPropPosition: [-1.88, 1.15, -0.3],
            completed: step2Isolation,
          },
          {
            title: 'Attach Ground Clamp & Open Ar/CO₂',
            instruction:
              'Clamp the work ground lead onto the steel weldment and open the green Ar/CO₂ shielding gas cylinder.',
            whyItMatters:
              'Missing shielding gas or poor grounding produces porous, brittle structural welds.',
            targetPropPosition: [1.55, 1.65, -0.55],
            completed: step3GroundGas,
            activeTrap: w.gasLeakFaultActive ? 'GAS_LEAK_ALARM' : null,
          },
          {
            title: 'Strike MIG Arc & Handle Faults',
            instruction:
              'Run the weld bead, halt immediately on gas loss, and dial voltage into 19–22 V if burn-through triggers.',
            whyItMatters:
              'Continuing to weld after gas loss or over-voltage creates porosity and melts through 4 mm brackets.',
            targetPropPosition: [0.0, 1.05, 0.05],
            completed: step4ArcRun,
            activeTrap: w.burnThroughFaultActive ? 'BURN_THROUGH_ALARM' : null,
          },
          {
            title: 'Fillet Weld Gauge QA (6.0 ±0.5 mm)',
            instruction:
              'Inspect the finished fillet weld gauge measurement against 6.0 ±0.5 mm and submit PASS or FAIL.',
            whyItMatters:
              'Undersized fillet throats fail prematurely under cyclic robot chassis and house anchor loads.',
            targetPropPosition: [0.0, 0.94, 0.0],
            completed: step5Qa,
          },
        ]
      );
    }

    case 'LASER': {
      const l = state.laserCert;
      const step1RejectPvc = l.materialSelected !== 'PVC_VINYL_TRAP' && l.rejectedPvcHazard;
      const step2Optics = l.ppeLaserGoggles && l.fumeExtractorOn && l.assistGasOn && l.focusCalibrated;
      const step3Interlock = l.lidClosed && !l.eStopLatched;
      const step4CutRun = l.cutCompleted && l.flareFaultHandled;
      const step5KerfQa = l.cutCompleted && l.qaCorrect;

      return finalizeStepperModel(
        bayId,
        'Bay 4 · 3 kW Fiber & 150 W CO₂ Laser',
        [
          {
            title: 'Reject Toxic PVC Sheet Hazard',
            instruction:
              'Inspect the bed and swap the hazardous PVC/Vinyl sheet for 4 mm S275 Steel or 6 mm Cast Acrylic.',
            whyItMatters:
              'Laser-cutting PVC releases corrosive hydrochloric acid gas that ruins optics and burns operator lungs.',
            targetPropPosition: [0.0, 0.98, 0.0],
            completed: step1RejectPvc,
            activeTrap: l.materialSelected === 'PVC_VINYL_TRAP' ? 'PVC_CHLORINE_TRAP' : null,
          },
          {
            title: 'OD6+ Goggles, Exhaust & Z-Focus',
            instruction:
              'Equip OD6+ Laser Goggles, start HEPA/Carbon Fume Exhaust, open Assist Gas, and calibrate Z-focus (1 mm).',
            whyItMatters:
              'Reflected 1064 nm fiber beams cause permanent retinal blindness even off matte metal surfaces.',
            targetPropPosition: [-0.9, 1.15, -0.35],
            completed: step2Optics,
          },
          {
            title: 'Close OD6+ Interlock Lid',
            instruction:
              'Click the hinged blue polycarbonate safety lid to close the beam interlock and verify E-stop is clear.',
            whyItMatters:
              'Class-4 lasers require closed interlock enclosures before firing to contain scatter and plasma.',
            targetPropPosition: [0.0, 1.28, 0.2],
            completed: step3Interlock,
            activeTrap: l.eStopLatched ? 'LASER_ESTOP_LATCHED' : null,
          },
          {
            title: 'Fire Laser & Clear Flare-Up E-Stop',
            instruction:
              'Start the laser cut and hit the red Laser E-Stop mushroom immediately if a material flare-up occurs.',
            whyItMatters:
              'Unattended acrylic or slag flare-ups can ignite the honeycomb bed within seconds.',
            targetPropPosition: [-1.75, 1.08, 0.75],
            completed: step4CutRun,
            activeTrap: l.flareFaultActive ? 'LASER_FLARE_ALARM' : null,
          },
          {
            title: 'Optical Kerf QA (0.18 ±0.05 mm)',
            instruction:
              'Inspect the measured kerf width against 0.13–0.23 mm tolerance and submit PASS or FAIL.',
            whyItMatters:
              'Drifted kerf width shifts bearing pocket press-fits and bolt clearance on laser-cut gussets.',
            targetPropPosition: [0.1, 0.96, 0.0],
            completed: step5KerfQa,
          },
        ]
      );
    }

    case 'MACHINING': {
      const m = state.machiningCert;
      const step1Safety = m.ppeSafetyGlasses && !m.ppeLooseGlovesTrap && m.chuckKeyRemoved;
      const step2Workholding = m.workholdingClamped && m.coolantOn && m.edgeFinderZeroed;
      const step3Guard = m.guardDoorClosed;
      const step4Turn = m.cutCompleted && m.overloadFaultHandled;
      const step5Micrometer = m.cutCompleted && m.qaCorrect;

      return finalizeStepperModel(
        bayId,
        'Bay 5 · CNC VMC Mill & Engine Lathe',
        [
          {
            title: 'Remove Chuck Key & Equip Glasses',
            instruction:
              'Click the yellow T-handle Chuck Key in the 3-jaw chuck to remove it, put on Safety Glasses, and keep Loose Gloves OFF.',
            whyItMatters:
              'Leaving a chuck key seated launches a steel projectile at startup, and loose gloves pull hands into the spindle.',
            targetPropPosition: [-0.36, 1.32, 0.0],
            completed: step1Safety,
            activeTrap: !m.chuckKeyRemoved
              ? 'CHUCK_KEY_TRAP'
              : m.ppeLooseGlovesTrap
                ? 'ENTANGLEMENT_TRAP'
                : null,
          },
          {
            title: 'Clamp Stock, Coolant & Zero Tool',
            instruction:
              'Tighten the 3-jaw chuck on the 4140 steel bar, turn Flood Coolant ON, and zero the tool edge-finder.',
            whyItMatters:
              'Cutting 4140 alloy steel dry work-hardens the bore and shatters carbide inserts.',
            targetPropPosition: [0.42, 0.98, 0.18],
            completed: step2Workholding,
          },
          {
            title: 'Close Polycarbonate Splash Guard',
            instruction:
              'Click the purple polycarbonate chuck guard door to close it before commanding spindle rotation.',
            whyItMatters:
              'The splash guard contains hot flying chips, misted coolant, and fractured tool shrapnel.',
            targetPropPosition: [0.05, 1.35, 0.38],
            completed: step3Guard,
          },
          {
            title: 'Turn 4140 Bore & Handle Overload',
            instruction:
              'Start the spindle and restore flood coolant / reduce RPM (550–650) if an overload alarm occurs.',
            whyItMatters:
              'Excessive surface speed (Vc) overheats carbide cutting edges and throws bore diameters out of tolerance.',
            targetPropPosition: [0.15, 1.06, 0.0],
            completed: step4Turn,
            activeTrap: m.overloadFaultActive ? 'COOLANT_OVERLOAD_ALARM' : null,
          },
          {
            title: 'H7 Bore Micrometer QA (20.00 ±0.05 mm)',
            instruction:
              'Compare the digital micrometer bore reading to 19.95–20.05 mm H7 tolerance and submit PASS or FAIL.',
            whyItMatters:
              'Oversize H7 wheel-hub bores cause radial play and shear keyways on 4140 drive axles.',
            targetPropPosition: [0.02, 1.08, 0.0],
            completed: step5Micrometer,
          },
        ]
      );
    }

    case 'ROBOT_ASSEMBLY': {
      const a = state.robotAssemblyCert;
      const step1Esd =
        a.ppeSafetyGlasses &&
        a.ppeEsdWristStrap &&
        a.esdMatGrounded &&
        !a.metalJewelryTrapActive;
      const step2Mech =
        a.frameSeatedOnJig &&
        a.cncDeckMounted &&
        a.machinedHubsInstalled &&
        a.laserBracketsAndPlateMounted &&
        a.payloadModuleLocked;
      const step3TorqueCan = a.torqueAuditPassed && a.canBusVerified;
      const step4BusSmoke =
        a.polarityVerified &&
        a.preChargeResistorVerified &&
        a.hardwiredEStopContinuityVerified &&
        a.smokeTestPassed;
      const step5Megger = a.smokeTestPassed && a.qaCorrect;

      return finalizeStepperModel(
        bayId,
        'Bay 6 · ESD & 48V Modular Robot Assembly',
        [
          {
            title: 'ESD Safety & Remove Metal Jewelry',
            instruction:
              'Remove metal watches/jewelry, equip Safety Glasses & 1 MΩ ESD strap, and click the green ESD mat to ground.',
            whyItMatters:
              'Metal jewelry across a 48V LiFePO4 bus causes violent arc-flash shorts, and ESD destroys VESC/STM32 logic.',
            targetPropPosition: [0.0, 0.92, 0.35],
            completed: step1Esd,
            activeTrap: a.metalJewelryTrapActive ? 'ARC_FLASH_JEWELRY_TRAP' : null,
          },
          {
            title: 'Assemble Frame, Deck, Hubs & Payload',
            instruction:
              'Seat the frame on the wooden CNC jig and mount the birch deck, 4140 hubs, laser plates, and hot-swap payload.',
            whyItMatters:
              'Following jig-datum order ensures wheel alignment and ISO quick-swap latch engagement.',
            targetPropPosition: [0.0, 1.08, 0.0],
            completed: step2Mech,
          },
          {
            title: 'Torque Hubs (28 N·m) & CAN-FD (60 Ω)',
            instruction:
              'Use the right console to torque wheel hub bolts from 14 -> 28 N·m and install the second 120 Ω CAN terminator (60 Ω).',
            whyItMatters:
              'Under-torqued hubs loosen under drive torque and an unterminated CAN-FD bus drops motor frames.',
            targetPropPosition: [0.96, 1.02, 0.25],
            completed: step3TorqueCan,
          },
          {
            title: '48V Pre-Charge, E-Stop & Smoke Test',
            instruction:
              'Verify +48.6V polarity, 50 Ω pre-charge, hardwired E-stop continuity, and run the 5A Smoke Test PSU.',
            whyItMatters:
              'Connecting 48V capacitive ESCs without a 50 Ω pre-charge resistor welds main contactor contacts.',
            targetPropPosition: [-0.95, 1.08, -0.35],
            completed: step4BusSmoke,
          },
          {
            title: 'Megohmmeter Insulation QA (>= 10.0 MΩ)',
            instruction:
              'Probe chassis-to-48V insulation resistance and submit PASS (>= 10 MΩ) or FAIL (< 10 MΩ pinch fault).',
            whyItMatters:
              'A pinched 48V conductor touching the steel frame energizes the chassis and creates shock/fire hazards.',
            targetPropPosition: [0.0, 1.05, 0.28],
            completed: step5Megger,
          },
        ]
      );
    }

    case 'ROBOT_TESTING': {
      const t = state.robotTestingCert;
      const step1Perimeter =
        t.interlockGateClosed &&
        t.lightCurtainArmed &&
        t.wirelessEStopPaired &&
        t.deadManSwitchEngaged;
      const step2Sensors =
        t.imuZeroed &&
        t.encodersVerified &&
        t.lidarSafetyZonesVerified &&
        t.bmsBalanceVerified;
      const step3Drills =
        t.testCompleted &&
        t.obstacleFaultHandled &&
        t.overCurrentFaultHandled &&
        t.watchdogFaultHandled;
      const step4StopQa = t.testCompleted && t.qaCorrect;

      const activeTrap = t.obstacleFaultActive
        ? 'PEDESTRIAN_INTRUSION'
        : t.overCurrentFaultActive
          ? 'ISO15066_OVERCURRENT'
          : t.watchdogFaultActive
            ? 'WATCHDOG_LOST'
            : t.eStopLatched
              ? 'ESTOP_LATCHED'
              : null;

      return finalizeStepperModel(
        bayId,
        'Bay 7 · ISO 3691-4 / 15066 Robot Test Cell',
        [
          {
            title: 'Arm Test Cell Perimeter & E-Stop',
            instruction:
              'Close the interlock gate, click a yellow bollard to arm the light curtain, pair wireless E-stop, and hold dead-man.',
            whyItMatters:
              'Autonomous high-torque robots require redundant perimeter interlocks before energizing drive wheels.',
            targetPropPosition: [-2.6, 1.2, 2.2],
            completed: step1Perimeter,
          },
          {
            title: 'Calibrate IMU, Encoders, LiDAR & BMS',
            instruction:
              'Zero the 9-DOF IMU, verify wheel encoder parity, confirm 1.8m/0.6m LiDAR cones, and check BMS delta mV.',
            whyItMatters:
              'Uncalibrated encoders or blind LiDAR sectors defeat protective slow-down and emergency stop zones.',
            targetPropPosition: [0.0, 0.45, 0.0],
            completed: step2Sensors,
          },
          {
            title: 'Run Dynamic Commissioning & E-Stop Drills',
            instruction:
              'Start the figure-8 run (<= 1.2 m/s) and hit the red Wireless E-Stop Pedestal within 4 s on intrusion/overcurrent.',
            whyItMatters:
              'ISO 3691-4 requires deterministic Category-3 Safe Torque Off response inside 4 seconds of hazard detection.',
            targetPropPosition: [-2.35, 1.26, 1.85],
            completed: step3Drills,
            activeTrap,
          },
          {
            title: 'IEC 60204-1 Stopping Distance QA',
            instruction:
              'Verify measured emergency stopping distance against the <= 0.50 m limit and submit PASS or FAIL.',
            whyItMatters:
              'Excessive brake slip beyond 0.50 m violates collaborative human-shared corridor stopping guarantees.',
            targetPropPosition: [0.0, 0.15, 1.2],
            completed: step4StopQa,
          },
        ],
        activeTrap
      );
    }

    case 'REBAR_H2_ARM': {
      const r = state.rebarH2ArmCert;
      const step1Rebar = r.rebarGradeSelected === 'ASTM_A706_WELDABLE';
      const step2Vent = r.fuelCellBayVentilation === 'OPEN_TOP_VENTILATED';
      const step3ArmBuild =
        r.rebarTrussWelded &&
        r.slewingRingAnd4DofArmMounted &&
        r.iso9409PlateAndDriveVerified &&
        r.ros2ComputeAndCanVerified;
      const step4H2Plumbing =
        r.h2LeakSensorHighestPointMounted && r.h2RegulatorAndNcSolenoidVerified;
      const step5SafetyLoop =
        r.h2LeakCutoffVerified &&
        r.stackOverTempCutoffVerified &&
        r.dualChannelEStopTested &&
        !r.h2LeakFaultInjected &&
        !r.stackOverTempFaultInjected &&
        !r.eStopFaultInjected;
      const step6Qa = r.qaSubmittedVerdict === 'PASS' && r.qaCorrect;

      return finalizeStepperModel(
        bayId,
        'Bay 8 · ASTM A706 Rebar, 4-DOF Arm & H₂ Loop',
        [
          {
            title: 'Reject Brittle A615 -> Select ASTM A706',
            instruction:
              'Reject the red ASTM A615 bundle on the left rack and select #4 ASTM A706 Weldable Rebar.',
            whyItMatters:
              'Standard ASTM A615 rebar has high carbon equivalent and cracks brittlely at welds under 4-DOF arm loads.',
            targetPropPosition: [-1.78, 1.0, 0.32],
            completed: step1Rebar,
            activeTrap: !step1Rebar ? 'A615_BRITTLE_TRAP' : null,
          },
          {
            title: 'Remove Solid Roof -> Open-Top H₂ Vent',
            instruction:
              'On the right bench, replace the solid enclosed roof trap with the Open-Top Ventilated Fuel-Cell Bay.',
            whyItMatters:
              'Hydrogen gas rises at 1.2 m/s and forms explosive pockets beneath any solid enclosed dorsal canopy.',
            targetPropPosition: [1.72, 1.0, 0.41],
            completed: step2Vent,
            activeTrap: !step2Vent ? 'ENCLOSED_H2_TRAP' : null,
          },
          {
            title: 'Weld Truss & Mount 4-DOF Arm + ROS 2',
            instruction:
              'Verify #4 A706 truss welds, 150 mm slewing ring & 4-DOF arm, ISO 9409-1 wrist, and ROS 2 CAN-FD compute.',
            whyItMatters:
              'All 16 Class 12.9 slewing bolts and ISO 9409-1 wrist drives must seat flush before energizing arm actuators.',
            targetPropPosition: [0.0, 1.15, 0.0],
            completed: step3ArmBuild,
          },
          {
            title: 'Mount Highest-Point H₂ Sensor & Solenoid',
            instruction:
              'Mount the catalytic/MEMS H₂ leak sensor at the highest dorsal point and verify the 300-bar regulator + NC solenoid.',
            whyItMatters:
              'A Normally-Closed solenoid fail-safes shut whenever the STM32 safety loop drops coil power.',
            targetPropPosition: [0.0, 1.28, -0.1],
            completed: step4H2Plumbing,
          },
          {
            title: 'Prove STM32 OS-Bypass Cutoffs & E-Stop',
            instruction:
              'Trigger and clear all 3 hardware drills on the front-left console: H₂ Leak, >72°C Over-Temp, and Dual-Ch E-Stop.',
            whyItMatters:
              'Hardware safety cutoffs must drop the H₂ solenoid and 48V 100A contactor even if ROS 2 crashes.',
            targetPropPosition: [-1.52, 1.02, 0.92],
            completed: step5SafetyLoop,
            activeTrap:
              r.h2LeakFaultInjected
                ? 'H2_LEAK_CUTOFF'
                : r.stackOverTempFaultInjected
                  ? 'STACK_OVERTEMP_CUTOFF'
                  : r.eStopFaultInjected
                    ? 'ESTOP_LATCHED'
                    : null,
          },
          {
            title: 'Final Bay 8 QA Sign-Off',
            instruction:
              'Verify zero active faults/traps and submit PASS & CERTIFY for the RBT-05 Rebar H₂ Specialist bay.',
            whyItMatters:
              'Final QA confirms mechanical, electrical, and hydrogen loop interlocks are simultaneously green.',
            targetPropPosition: [0.0, 0.95, 0.18],
            completed: step6Qa,
          },
        ]
      );
    }

    case 'HOUSE_RAISING': {
      const h = state.houseRaisingCert;
      return finalizeStepperModel(
        bayId,
        'Bay 9 · WikiHouse Skylark Cassette Raising',
        [
          {
            title: 'Bolt Sole Plates (M12 @ 45 N·m)',
            instruction:
              'Click the foundation perimeter sole plates to torque all M12 hold-down anchor bolts to 45 N·m.',
            whyItMatters:
              'Anchored sole plates transfer roof wind uplift and lateral shear directly into the slab.',
            targetPropPosition: [0.0, 0.12, 0.95],
            completed: h.solePlateAnchorBoltsTorqued,
          },
          {
            title: 'Square 200/250 mm Floor Cassettes',
            instruction:
              'Seat and square the insulated Skylark floor deck cassettes onto the sole plate datum.',
            whyItMatters:
              'Any twist in the floor cassette grid multiplies upward into misaligned wall and roof portals.',
            targetPropPosition: [0.0, 0.25, 0.0],
            completed: h.floorCassettesSquared,
          },
          {
            title: 'Raise Numbered Wall Portals',
            instruction:
              'Raise numbered wall cassettes sequentially onto the squared floor deck perimeter.',
            whyItMatters:
              'Sequential portal raising maintains self-bracing stability before roof cassettes drop in.',
            targetPropPosition: [-1.1, 1.15, 0.0],
            completed: h.wallCassettesRaised,
          },
          {
            title: 'Seat & Lock CNC Bowtie Keys',
            instruction:
              'Drive all 18 mm birch CNC bowtie locking keys flush into the cassette mating pockets.',
            whyItMatters:
              'Friction-fit bowtie connectors lock adjacent Skylark portals into a continuous structural diaphragm.',
            targetPropPosition: [0.0, 1.2, 0.85],
            completed: h.bowtieKeysLocked,
          },
          {
            title: 'Seat Roof Cassettes & Ridge Ties',
            instruction:
              'Lower roof cassettes onto the wall top plates and verify ridge gusset alignment.',
            whyItMatters:
              'Properly seated roof cassettes close the structural portal frame against snow and wind loads.',
            targetPropPosition: [0.0, 2.15, 0.0],
            completed: h.roofCassettesSeated,
          },
          {
            title: 'Diagonal Plumb Check (<= 3.0 mm) & QA',
            instruction:
              'Measure diagonal plumb laser diff (spec <= 3.0 mm), verify plumb, and submit PASS or FAIL.',
            whyItMatters:
              'Diagonal tolerance <= 3.0 mm guarantees windows, doors, and airtight tape seals fit cleanly.',
            targetPropPosition: [0.0, 0.2, 0.0],
            completed: h.plumbVerified && h.diagonalMeasuredDiffMm <= 3.0 && h.qaCorrect,
            activeTrap: h.diagonalMeasuredDiffMm > 3.0 ? 'OUT_OF_PLUMB_TRAP' : null,
          },
        ]
      );
    }
  }
}
