import type { CertificationBayId, CertificationTrackId, SectionId } from '../tracks/trackRegistry';
import type { WorkspaceTab } from '../workflow/unifiedPipeline';

export type GuidedStarterChoice =
  | 'WH_MICRO_STUDIO_XXXS'
  | 'RBT_BIRCH_DOG'
  | 'RBT_REBAR_H2_ARM';

export interface GuidedBuildStep {
  stepIndex: number;
  title: string;
  targetTab: WorkspaceTab;
  targetBay?: CertificationBayId;
  instruction: string;
  whyItMatters: string;
  ctaLabel: string;
}

export interface GuidedStarterSpec {
  id: GuidedStarterChoice;
  code: string;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  section: SectionId;
  trackId: CertificationTrackId;
  steps: GuidedBuildStep[];
}

export const GUIDED_STARTER_BUILDS: Record<GuidedStarterChoice, GuidedStarterSpec> = {
  WH_MICRO_STUDIO_XXXS: {
    id: 'WH_MICRO_STUDIO_XXXS',
    code: 'WH-XXXS',
    title: 'Skylark 200 Micro Studio (House Starter)',
    subtitle: '2.4 m × 3.6 m single-storey CNC timber pod — 3-minute Plan -> Fabricate -> Certify -> Verify walkthrough.',
    estimatedMinutes: 3,
    section: 'HOUSES',
    trackId: 'TRACK_WIKIHOUSE_TIMBER_RAISING',
    steps: [
      {
        stepIndex: 0,
        title: '1. Inspect Skylark XXXS Structural Layout',
        targetTab: 'COMMUNITY',
        instruction: 'Review the WH-XXXS 200 mm timber cassette footprint and toggle X-Ray Structural Mode.',
        whyItMatters: 'Verifying span geometry and zero validation errors prevents wasted 18 mm structural plywood sheets.',
        ctaLabel: 'Open House Planner',
      },
      {
        stepIndex: 1,
        title: '2. Review Master BOM & 7-Layer Toolpath',
        targetTab: 'CUTLIST',
        instruction: 'Toggle USD/EUR in the Master BOM, inspect the 7-layer toolpath simulator, and export shop G-code.',
        whyItMatters: 'Cutting internal slots before perimeter tabs preserves vacuum suction across the 2440×1220 mm sheet.',
        ctaLabel: 'Open Cut Lists & BOM',
      },
      {
        stepIndex: 2,
        title: '3. Verify NFPA 51B Shop Zoning (Bay 1)',
        targetTab: 'XR_CNC_LAB',
        targetBay: 'ZONING_SAFETY',
        instruction: 'Complete the 5-point shop zoning check isolating wood dust collectors from metal sparks.',
        whyItMatters: 'Mixing combustible wood sawdust with welding sparks inside cyclone ductwork causes dust explosions.',
        ctaLabel: 'Go to Bay 1 Zoning',
      },
      {
        stepIndex: 3,
        title: '4. Run Wood CNC Router & Caliper QA (Bay 2)',
        targetTab: 'XR_CNC_LAB',
        targetBay: 'WOOD_CNC',
        instruction: 'Equip PPE (no loose gloves), install 12.5 mm compression bit, run cut, and measure bowtie slot.',
        whyItMatters: 'WikiHouse structural friction joints require 18.25 ± 0.25 mm slot tolerance for tight assembly.',
        ctaLabel: 'Go to Bay 2 Wood CNC',
      },
      {
        stepIndex: 4,
        title: '5. Raise & Plumb Skylark Cassettes (Raising Bay)',
        targetTab: 'XR_CNC_LAB',
        targetBay: 'HOUSE_RAISING',
        instruction: 'Bolt sole plates at 45 N·m, raise wall/roof cassettes, lock bowtie keys, and verify <= 3 mm diagonals.',
        whyItMatters: 'Out-of-square sole plates compound across bays and prevent upper roof cassettes from locking flush.',
        ctaLabel: 'Open House Raising Bay',
      },
      {
        stepIndex: 5,
        title: '6. Issue W3C Credential & Structure Passport',
        targetTab: 'CERTIFICATE',
        instruction: 'Sign your WikiHouse Timber Operator credential and mint a did:gfp:item:* structure passport.',
        whyItMatters: 'Cryptographic Ed25519 credentials and item passports prove code-compliant fabrication for local builds.',
        ctaLabel: 'Open Verify & Passports',
      },
    ],
  },
  RBT_BIRCH_DOG: {
    id: 'RBT_BIRCH_DOG',
    code: 'RBT-03',
    title: 'DIY Birch Wheel-Legged Quadruped (Battery Starter)',
    subtitle: 'Low-CapEx 18 mm CNC birch robot dog — 3-minute Plan -> Fabricate -> Certify -> Verify walkthrough.',
    estimatedMinutes: 3,
    section: 'ROBOTS',
    trackId: 'TRACK_ROBOT_TECH_BATTERY',
    steps: [
      {
        stepIndex: 0,
        title: '1. Configure RBT-03 Birch Chassis & Payload',
        targetTab: 'ROBOT_DESIGN',
        instruction: 'Inspect the 18 mm birch quadruped limbs, step through the 3D assembly manual, and click a part.',
        whyItMatters: 'Clicking 3D parts highlights exact hardware, torque specs, and vendor alternates before cutting.',
        ctaLabel: 'Open Robot Configurator',
      },
      {
        stepIndex: 1,
        title: '2. Stage Hardware & Inspect Master BOM',
        targetTab: 'CUTLIST',
        instruction: 'Check the Master BOM fastener schedule (M8/M10 nylock, 8 AWG silicone wire, fuses) and cut sheets.',
        whyItMatters: 'Pre-staging correct Class 8/Grade 8 fasteners and fuses prevents dangerous mid-build substitutions.',
        ctaLabel: 'Open BOM & Cut Lists',
      },
      {
        stepIndex: 2,
        title: '3. Certify Wood CNC Birch Limbs (Bay 2)',
        targetTab: 'XR_CNC_LAB',
        targetBay: 'WOOD_CNC',
        instruction: 'Verify vacuum hold-down, compression bit, and bowtie/slot tolerances for the quadruped torso & legs.',
        whyItMatters: 'Consistent 18 mm CNC tolerances keep wheel-leg forks aligned without binding 4140 drive axles.',
        ctaLabel: 'Go to Bay 2 Wood CNC',
      },
      {
        stepIndex: 3,
        title: '4. Complete ESD & 48V Assembly (Bay 6)',
        targetTab: 'XR_CNC_LAB',
        targetBay: 'ROBOT_ASSEMBLY',
        instruction: 'Remove metal jewelry, torque hubs to 28 N·m, verify 50 Ω pre-charge & 60 Ω CAN-FD, and test MΩ.',
        whyItMatters: 'Skipping pre-charge or jewelry removal on a 48V LiFePO₄ bus can weld contactors or cause arc flash.',
        ctaLabel: 'Go to Bay 6 Assembly',
      },
      {
        stepIndex: 4,
        title: '5. Pass ISO 3691-4 Test Cell & E-Stop Drill (Bay 7)',
        targetTab: 'XR_CNC_LAB',
        targetBay: 'ROBOT_TESTING',
        instruction: 'Arm safety gate/light curtain, pass the 4-second E-stop fault drill, and verify <= 0.50 m stop distance.',
        whyItMatters: 'Autonomous robots sharing human sidewalks must prove deterministic LiDAR stop & Category-3 STO.',
        ctaLabel: 'Go to Bay 7 Test Cell',
      },
      {
        stepIndex: 5,
        title: '6. Issue Robot Tech VC & Item Passport',
        targetTab: 'CERTIFICATE',
        instruction: 'Bind your Battery-Only Robot Tech credential to did:gfp:* and mint the RBT-03 serial passport.',
        whyItMatters: 'Verifiable technician sign-off unlocks HITL fleet dispatch and traceable hardware maintenance.',
        ctaLabel: 'Open Verify & Passports',
      },
    ],
  },
  RBT_REBAR_H2_ARM: {
    id: 'RBT_REBAR_H2_ARM',
    code: 'RBT-05',
    title: 'ASTM A706 Rebar H₂ 4-DOF Robot Dog (Flagship)',
    subtitle: 'Full rebar truss, 4-DOF arm, and open-top 1.5 kW PEM H₂ hybrid build — 3-minute guided tour.',
    estimatedMinutes: 3,
    section: 'ROBOTS',
    trackId: 'TRACK_HYBRID_H2_REBAR_ARM',
    steps: [
      {
        stepIndex: 0,
        title: '1. Configure RBT-05 Rebar Truss & H₂ Hybrid Mode',
        targetTab: 'ROBOT_DESIGN',
        instruction: 'Review the #4 ASTM A706 rebar truss, 150 mm slewing-ring 4-DOF arm, and 48V/H₂ harness routing.',
        whyItMatters: 'Choosing Battery-Only ($3,200) vs H₂-Hybrid ($8,780) adapts the BOM and safety loop checks.',
        ctaLabel: 'Open Robot Configurator',
      },
      {
        stepIndex: 1,
        title: '2. Export Rebar Cut/Bend Sequence & Master BOM',
        targetTab: 'CUTLIST',
        instruction: 'Inspect the printable #4 ASTM A706 rebar cut/bend & balanced tack-weld sequence plus 1/4" laser plates.',
        whyItMatters: 'Balanced alternating tack welds prevent thermal distortion across triangulated rebar truss nodes.',
        ctaLabel: 'Open Cut Lists & Rebar',
      },
      {
        stepIndex: 2,
        title: '3. Certify MIG Welding & 1/4" Laser Gussets (Bays 3–4)',
        targetTab: 'XR_CNC_LAB',
        targetBay: 'WELDING',
        instruction: 'Complete MIG/TIG welding and Fiber Laser safety drills (rejecting PVC and undersized fillet welds).',
        whyItMatters: 'Sound 6 mm structural fillet welds and clean 6.35 mm steel clevis lugs carry 4-DOF arm moments.',
        ctaLabel: 'Go to Bay 3 Welding',
      },
      {
        stepIndex: 3,
        title: '4. Pass ESD 48V Assembly & ISO Test Cell (Bays 6–7)',
        targetTab: 'XR_CNC_LAB',
        targetBay: 'ROBOT_ASSEMBLY',
        instruction: 'Verify 28 N·m hub torque, 60 Ω CAN-FD, megohmmeter QA, and 4-second E-stop stopping response.',
        whyItMatters: 'Dual-channel hardwired E-stop continuity and clean insulation protect high-power 48V drives.',
        ctaLabel: 'Go to Bay 6 Assembly',
      },
      {
        stepIndex: 4,
        title: '5. Commission Rebar A706, 4-DOF Arm & H₂ Loop (Bay 8)',
        targetTab: 'XR_CNC_LAB',
        targetBay: 'REBAR_H2_ARM',
        instruction: 'Reject A615 rebar & solid roof traps, test arm CoG stability, and trigger STM32 OS-bypass cutoffs.',
        whyItMatters: 'STM32/ESP32 must cut the NC H₂ valve and 48V 100A contactor even if the ROS 2 computer freezes.',
        ctaLabel: 'Go to Bay 8 Rebar/H₂',
      },
      {
        stepIndex: 5,
        title: '6. Mint W3C Ed25519 VC & RBT-05 Build Passport',
        targetTab: 'CERTIFICATE',
        instruction: 'Pass Proctored Exam gating (>= 85%, 0 critical faults) and generate scannable QR & did:gfp:item:* passport.',
        whyItMatters: 'Stage A VR exam + Stage B shop proctor checkoff ensures zero-compromise field safety.',
        ctaLabel: 'Open Verify & Passports',
      },
    ],
  },
};

export function getGuidedBuildSteps(starterId: GuidedStarterChoice): GuidedBuildStep[] {
  return GUIDED_STARTER_BUILDS[starterId].steps;
}
