import type { FabricationBayId } from '../makerspace/types';
import type { BayBadgeScore } from '../makerspace/makerspaceCertification';
import type { PowertrainMode } from '../robotics/types';

export type WorkspaceTab =
  | 'COMMUNITY'
  | 'ROBOT_DESIGN'
  | 'MAKERSPACE'
  | 'CUTLIST'
  | 'DIAGRAMS'
  | 'XR_CNC_LAB'
  | 'CERTIFICATE'
  | 'DOCS';

export type WorkflowStageId =
  | 'STOCK_LOADING'
  | 'CUTTING'
  | 'WELDING_MACHINING'
  | 'VR_ASSEMBLY'
  | 'TESTING'
  | 'CERTIFICATION'
  | 'SHOP_PACKETS';

export interface StockChecklistState {
  woodSheetsLoaded: boolean;
  metalStockLoaded: boolean;
  robotHardwareStaged: boolean;
}

export const INITIAL_STOCK_CHECKLIST: StockChecklistState = {
  woodSheetsLoaded: false,
  metalStockLoaded: false,
  robotHardwareStaged: false,
};

export interface WorkflowStageStatus {
  id: WorkflowStageId;
  step: number;
  label: string;
  targetTab: WorkspaceTab;
  targetBay?: FabricationBayId;
  completed: boolean;
  ready: boolean;
  summary: string;
  nextActionLabel: string;
}

export interface UnifiedWorkflowInput {
  activeWikihouseLabel: string;
  activeRobotLabel: string;
  powertrainMode: PowertrainMode;
  woodSheetsCount: number;
  laserSheetsCount: number;
  weldingBars6mCount: number;
  machiningBars3mCount: number;
  stockChecklist: StockChecklistState;
  badges: BayBadgeScore[];
  hasIssuedCredential: boolean;
  hasExportedShopPacket?: boolean;
}

export interface UnifiedWorkflowState {
  activeWikihouseLabel: string;
  activeRobotLabel: string;
  powertrainMode: PowertrainMode;
  stages: WorkflowStageStatus[];
  completedCount: number;
  currentStageId: WorkflowStageId;
  nextAction: { label: string; targetTab: WorkspaceTab; targetBay?: FabricationBayId };
}

export function evaluateUnifiedWorkflow(
  input: UnifiedWorkflowInput
): UnifiedWorkflowState {
  const badgeMap = new Map<FabricationBayId, BayBadgeScore>();
  for (const b of input.badges) {
    badgeMap.set(b.bayId, b);
  }
  const passed = (bayId: FabricationBayId): boolean => Boolean(badgeMap.get(bayId)?.passed);

  const stockCompleted =
    input.stockChecklist.woodSheetsLoaded &&
    input.stockChecklist.metalStockLoaded &&
    input.stockChecklist.robotHardwareStaged;

  const cuttingCompleted =
    stockCompleted &&
    passed('ZONING_SAFETY') &&
    passed('WOOD_CNC') &&
    passed('LASER');

  const weldingMachiningCompleted =
    cuttingCompleted && passed('WELDING') && passed('MACHINING');

  const vrAssemblyCompleted =
    weldingMachiningCompleted && passed('ROBOT_ASSEMBLY');

  const testingCompleted =
    vrAssemblyCompleted && passed('ROBOT_TESTING') && passed('REBAR_H2_ARM');

  const allBaysPassed =
    input.badges.length > 0 && input.badges.every((b) => b.passed);

  const certificationCompleted = testingCompleted && allBaysPassed && input.hasIssuedCredential;
  const shopPacketsCompleted = certificationCompleted && Boolean(input.hasExportedShopPacket);

  const cuttingTargetBay: FabricationBayId = !passed('ZONING_SAFETY')
    ? 'ZONING_SAFETY'
    : !passed('WOOD_CNC')
      ? 'WOOD_CNC'
      : 'LASER';

  const weldMachTargetBay: FabricationBayId = !passed('WELDING')
    ? 'WELDING'
    : 'MACHINING';

  const testingTargetBay: FabricationBayId = !passed('ROBOT_TESTING')
    ? 'ROBOT_TESTING'
    : 'REBAR_H2_ARM';

  const stages: WorkflowStageStatus[] = [
    {
      id: 'STOCK_LOADING',
      step: 1,
      label: 'Stock Loading',
      targetTab: 'MAKERSPACE',
      completed: stockCompleted,
      ready: true,
      summary: `${input.woodSheetsCount} wood sheets, ${input.laserSheetsCount} laser plates, ${input.weldingBars6mCount}×6m weld + ${input.machiningBars3mCount}×3m bar stock`,
      nextActionLabel: stockCompleted
        ? 'Stock Loaded & Staged'
        : 'Load Raw Stock & Hardware',
    },
    {
      id: 'CUTTING',
      step: 2,
      label: 'Cutting',
      targetTab: 'XR_CNC_LAB',
      targetBay: cuttingTargetBay,
      completed: cuttingCompleted,
      ready: stockCompleted,
      summary: `Zoning + 18 mm Wood CNC (${input.woodSheetsCount} sheets) + Fiber/CO2 Laser (${input.laserSheetsCount} plates)`,
      nextActionLabel: cuttingCompleted
        ? 'Cutting Bays Certified'
        : `Open ${cuttingTargetBay === 'ZONING_SAFETY' ? 'Bay 1 Zoning' : cuttingTargetBay === 'WOOD_CNC' ? 'Bay 2 Wood CNC' : 'Bay 4 Laser'}`,
    },
    {
      id: 'WELDING_MACHINING',
      step: 3,
      label: 'Weld & Machine',
      targetTab: 'XR_CNC_LAB',
      targetBay: weldMachTargetBay,
      completed: weldingMachiningCompleted,
      ready: cuttingCompleted,
      summary: `MIG/TIG Rebar & SHS (${input.weldingBars6mCount}×6m bars) + Lathe/Mill Axles (${input.machiningBars3mCount}×3m bars)`,
      nextActionLabel: weldingMachiningCompleted
        ? 'Weld & Machine Certified'
        : `Open ${weldMachTargetBay === 'WELDING' ? 'Bay 3 Welding' : 'Bay 5 Machining'}`,
    },
    {
      id: 'VR_ASSEMBLY',
      step: 4,
      label: 'VR Assembly',
      targetTab: 'XR_CNC_LAB',
      targetBay: 'ROBOT_ASSEMBLY',
      completed: vrAssemblyCompleted,
      ready: weldingMachiningCompleted,
      summary: `ESD Bench, 48V Pre-Charge, 60 Ω CAN-FD & Quick-Swap Assembly (${input.activeRobotLabel})`,
      nextActionLabel: vrAssemblyCompleted
        ? 'VR Assembly Certified'
        : 'Open Bay 6 Robot Assembly',
    },
    {
      id: 'TESTING',
      step: 5,
      label: 'Testing & Rebar H2',
      targetTab: 'XR_CNC_LAB',
      targetBay: testingTargetBay,
      completed: testingCompleted,
      ready: vrAssemblyCompleted,
      summary: `ISO 3691-4 Test Cell + Bay 8 Rebar A706 / Open-Top ${input.powertrainMode === 'H2_HYBRID' ? 'H2 PEM' : 'Battery-Only'} Safety Loop`,
      nextActionLabel: testingCompleted
        ? 'Test & Rebar/H2 Certified'
        : `Open ${testingTargetBay === 'ROBOT_TESTING' ? 'Bay 7 Test Cell' : 'Bay 8 Rebar H2 Arm'}`,
    },
    {
      id: 'CERTIFICATION',
      step: 6,
      label: 'Certification',
      targetTab: 'CERTIFICATE',
      completed: certificationCompleted,
      ready: testingCompleted,
      summary: `${input.badges.filter((b) => b.passed).length}/${input.badges.length} Bay Badges + SHA-256 Build Passport & Credential`,
      nextActionLabel: certificationCompleted
        ? 'Credentials Issued'
        : 'Sign & Verify SHA-256 Credentials',
    },
    {
      id: 'SHOP_PACKETS',
      step: 7,
      label: 'Shop Packets',
      targetTab: 'CUTLIST',
      completed: shopPacketsCompleted,
      ready: certificationCompleted,
      summary: `Downloadable G-Code (.nc), Labeled Cut Sheets (.svg), USD/EUR BOM & Build Manual`,
      nextActionLabel: shopPacketsCompleted
        ? 'Shop Packets Exported'
        : 'Export Shop-Floor Packet & G-Code',
    },
  ];

  const completedCount = stages.filter((s) => s.completed).length;
  const currentStage =
    stages.find((s) => !s.completed) ?? stages[stages.length - 1];

  return {
    activeWikihouseLabel: input.activeWikihouseLabel,
    activeRobotLabel: input.activeRobotLabel,
    powertrainMode: input.powertrainMode,
    stages,
    completedCount,
    currentStageId: currentStage.id,
    nextAction: {
      label: currentStage.nextActionLabel,
      targetTab: currentStage.targetTab,
      ...(currentStage.targetBay ? { targetBay: currentStage.targetBay } : {}),
    },
  };
}
