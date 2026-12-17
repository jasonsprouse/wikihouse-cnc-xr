import { lazy, Suspense, useState } from 'react';
import {
  Activity,
  Box,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Crosshair,
  Download,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  FileText,
  Flame,
  Image,
  Layers,
  Package,
  PackageCheck,
  Search,
  Sparkles,
} from 'lucide-react';
import { formatFromEur } from '../domain/bom/masterBom';
import { getCutListInstructorGuidance } from '../domain/instructor/npcGuide';
import {
  DXF_LAYER_MAP,
  SHEET_MATERIAL_SPECS,
  WIKIHOUSE_DXF_LAYERS,
} from '../domain/skylark/catalog';
import type { PlacedPart } from '../domain/skylark/types';
import { generatePostProcessedDxf } from '../domain/exporters/dxfExporter';
import {
  generateLabeledCutSheetSvg,
  generateWoodCncGcode,
} from '../domain/exporters/gcodeExporter';
import {
  getPostProcessorSpec,
  POST_PROCESSOR_LIST,
} from '../domain/exporters/postProcessors';
import {
  generateShopFloorPacketJson,
  generateShopFloorPacketMarkdown,
} from '../domain/exporters/shopPacketExporter';
import {
  exportBomCsv,
  exportCutListCsv,
  exportManifestJson,
  triggerBrowserDownload,
} from '../domain/exporters/csvJsonExporter';
import { exportMultiProcessTravelerCsv } from '../domain/makerspace/multiProcessDeriver';
import { useAppStore, type CutListDiscipline, type PostProcessorId } from '../state/useAppStore';
import { InstructorGuidanceBanner } from './InstructorGuidanceBanner';
import { MasterBomPanel } from './MasterBomPanel';
import {
  LaserCutListPanel,
  MachiningCutListPanel,
  WeldingCutListPanel,
} from './MultiProcessCutListPanels';
import { RebarScheduleModal } from './RebarScheduleModal';
import { RobotCotsBomPanel } from './RobotCotsBomPanel';
import { ToolpathSimulatorCanvas } from './ToolpathSimulatorCanvas';
import type { CutListScope } from '../domain/robotics/types';

const LazyCanvas = lazy(() =>
  import('@react-three/fiber').then((m) => ({ default: m.Canvas }))
);
const LazyOrbitControls = lazy(() =>
  import('@react-three/drei').then((m) => ({ default: m.OrbitControls }))
);
const LazyNestedSheetMesh = lazy(() =>
  import('../scenes/workshop/NestedSheetMesh').then((m) => ({
    default: m.NestedSheetMesh,
  }))
);
const LazyModularRobotMesh = lazy(() =>
  import('../scenes/robotics/ModularRobotMesh').then((m) => ({
    default: m.ModularRobotMesh,
  }))
);

type SubTableTab = 'PARTS' | 'BLOCKS' | 'BOM';
type CutListViewMode = 'CUT_SHEETS' | 'TOOLPATH_SIM' | 'MASTER_BOM';

export function CutListWorkspace() {
  const community = useAppStore((s) => s.community);
  const cutList = useAppStore((s) => s.cutList);
  const fabrication = useAppStore((s) => s.fabrication);
  const robotFleet = useAppStore((s) => s.robotFleet);
  const robotBom = useAppStore((s) => s.robotBom);
  const rebarH2ArmCert = useAppStore((s) => s.rebarH2ArmCert);
  const stockChecklist = useAppStore((s) => s.stockChecklist);
  const toggleStockCheck = useAppStore((s) => s.toggleStockCheck);
  const markShopPacketExported = useAppStore((s) => s.markShopPacketExported);
  const getAllBayBadges = useAppStore((s) => s.getAllBayBadges);
  const getUnifiedWorkflow = useAppStore((s) => s.getUnifiedWorkflow);
  const activeDiscipline = useAppStore((s) => s.activeCutListDiscipline);
  const setActiveDiscipline = useAppStore((s) => s.setActiveCutListDiscipline);
  const cutListScope = useAppStore((s) => s.cutListScope);
  const setCutListScope = useAppStore((s) => s.setCutListScope);
  const nestingOptions = useAppStore((s) => s.nestingOptions);
  const activeSheetIndex = useAppStore((s) => s.activeSheetIndex);
  const activeLaserSheetIndex = useAppStore((s) => s.activeLaserSheetIndex);
  const visibleDxfLayers = useAppStore((s) => s.visibleDxfLayers);
  const bomCurrency = useAppStore((s) => s.bomCurrency);
  const postProcessorId = useAppStore((s) => s.postProcessorId);
  const setPostProcessorId = useAppStore((s) => s.setPostProcessorId);
  const activeRobotDesignId = useAppStore((s) => s.activeRobotDesignId);
  const robotExplodedFactor = useAppStore((s) => s.robotExplodedFactor);
  const selectedBomPartId = useAppStore((s) => s.selectedBomPartId);
  const highlightedPartIds = useAppStore((s) => s.highlightedPartIds);
  const selectBomPart = useAppStore((s) => s.selectBomPart);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const openBayInXrLab = useAppStore((s) => s.openBayInXrLab);

  const updateNestingOptions = useAppStore((s) => s.updateNestingOptions);
  const setActiveSheetIndex = useAppStore((s) => s.setActiveSheetIndex);
  const toggleDxfLayer = useAppStore((s) => s.toggleDxfLayer);
  const sendSheetToCncLab = useAppStore((s) => s.sendSheetToCncLab);

  const [viewMode, setViewMode] = useState<CutListViewMode>('CUT_SHEETS');
  const [show3dPreview, setShow3dPreview] = useState(false);
  const [rebarModalOpen, setRebarModalOpen] = useState(false);
  const [tableTab, setTableTab] = useState<SubTableTab>('PARTS');
  const [hoveredPart, setHoveredPart] = useState<PlacedPart | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const activeSheet = cutList.sheets[activeSheetIndex];
  const postSpec = getPostProcessorSpec(postProcessorId);
  const guidance = getCutListInstructorGuidance({
    activeDiscipline,
    cutList,
    fabrication,
    activeSheetIndex,
    activeLaserSheetIndex,
    batchMode: nestingOptions.batchMode,
  });

  const handleDownloadDxf = () => {
    if (!activeSheet) return;
    const dxf = generatePostProcessedDxf(
      activeSheet,
      cutList.communityName,
      { bitDiameterMm: nestingOptions.bitDiameterMm },
      postProcessorId
    );
    triggerBrowserDownload(`${activeSheet.sheetCode}.dxf`, dxf, 'application/dxf');
  };

  const handleDownloadCutCsv = () => {
    const csv = exportCutListCsv(cutList);
    triggerBrowserDownload(`${cutList.communityId}-cut-list.csv`, csv, 'text/csv');
  };

  const handleDownloadBomCsv = () => {
    const csv = exportBomCsv(cutList);
    triggerBrowserDownload(`${cutList.communityId}-bom.csv`, csv, 'text/csv');
  };

  const handleDownloadJson = () => {
    const json = exportManifestJson(cutList);
    triggerBrowserDownload(`${cutList.communityId}-manifest.json`, json, 'application/json');
  };

  const handleDownloadWoodGcode = () => {
    if (!activeSheet) return;
    const gcode = generateWoodCncGcode(activeSheet, nestingOptions, postProcessorId);
    triggerBrowserDownload(
      `${activeSheet.sheetCode}${postSpec.fileExtension}`,
      gcode,
      'text/plain'
    );
    markShopPacketExported();
  };

  const isRobotPartSelection = (partId: string | null) => {
    if (!partId) return activeDiscipline === 'ROBOT_COTS';
    return (
      partId.startsWith('RBT') ||
      partId.startsWith('HW_') ||
      partId.startsWith('REBAR') ||
      partId.startsWith('LASER_STEEL') ||
      partId.startsWith('LASER_ACRYLIC') ||
      partId.startsWith('MACH_') ||
      partId.startsWith('WELD_')
    );
  };

  const handleLocateIn3d = (partId: string | null = selectedBomPartId) => {
    if (isRobotPartSelection(partId)) {
      setActiveTab('ROBOT_DESIGN');
    } else {
      openBayInXrLab('WOOD_CNC');
    }
  };

  const handleDownloadWoodCutSheetSvg = () => {
    if (!activeSheet) return;
    const svg = generateLabeledCutSheetSvg({
      title: `WikiHouse 18 mm Wood CNC Cut Sheet — ${activeSheet.sheetCode}`,
      woodSheet: activeSheet,
    });
    triggerBrowserDownload(`${activeSheet.sheetCode}-cut-sheet.svg`, svg, 'image/svg+xml');
    markShopPacketExported();
  };

  const buildShopPacketInput = () => ({
    community,
    cutList,
    fabrication,
    robotFleet,
    robotBom,
    rebarH2State: rebarH2ArmCert,
    badges: getAllBayBadges(),
    workflow: getUnifiedWorkflow(),
  });

  const handleDownloadShopPacketMd = () => {
    const md = generateShopFloorPacketMarkdown(buildShopPacketInput());
    triggerBrowserDownload(`${cutList.communityId}-shop-packet.md`, md, 'text/markdown');
    markShopPacketExported();
  };

  const handleDownloadShopPacketJson = () => {
    const json = generateShopFloorPacketJson(buildShopPacketInput());
    triggerBrowserDownload(
      `${cutList.communityId}-shop-packet.json`,
      json,
      'application/json'
    );
    markShopPacketExported();
  };

  const filteredSheetParts = (activeSheet?.parts ?? []).filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.part.partUid.toLowerCase().includes(q) ||
      p.part.blockCode.toLowerCase().includes(q) ||
      p.part.partRole.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex h-full flex-col overflow-hidden bg-slate-950">
      {/* Multi-Discipline Fabrication Shop Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-950 px-5 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              {
                id: 'WOOD_CNC',
                label: 'Wood CNC Router (18 mm Ply)',
                count: `${cutList.totalSheets} sheets`,
                activeCls: 'border-amber-400 bg-amber-500/15 text-amber-200',
              },
              {
                id: 'LASER',
                label: 'Laser Cutting (Steel & Acrylic)',
                count: `${fabrication.laser.sheets.length} sheets`,
                activeCls: 'border-cyan-400 bg-cyan-500/15 text-cyan-200',
              },
              {
                id: 'WELDING',
                label: 'Welding Bay (6 m Steel Stock)',
                count: `${fabrication.welding.totalBars6m} bars`,
                activeCls: 'border-orange-400 bg-orange-500/15 text-orange-200',
              },
              {
                id: 'MACHINING',
                label: 'Machine Shop (Mill & Lathe)',
                count: `${fabrication.machining.totalBars3m} bars`,
                activeCls: 'border-purple-400 bg-purple-500/15 text-purple-200',
              },
              {
                id: 'ROBOT_COTS',
                label: 'Robot Electronics & COTS BOM',
                count: `${robotBom.quantity}× ${formatFromEur(robotBom.inHouseUnitCostEur, bomCurrency)}`,
                activeCls: 'border-emerald-400 bg-emerald-500/15 text-emerald-200',
              },
            ] as Array<{ id: CutListDiscipline; label: string; count: string; activeCls: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveDiscipline(tab.id);
                if (viewMode === 'MASTER_BOM') setViewMode('CUT_SHEETS');
              }}
              className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                viewMode !== 'MASTER_BOM' && activeDiscipline === tab.id
                  ? tab.activeCls
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>{tab.label}</span>
              <span className="rounded bg-slate-950/70 px-1.5 py-0.5 font-mono text-[10px]">
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sub-Workspace View Mode: Cut Sheets | 2D Toolpath Simulator | Master Project BOM */}
          <div className="inline-flex rounded-lg border border-cyan-500/40 bg-slate-900 p-0.5 font-mono text-[10px]">
            {(
              [
                { id: 'CUT_SHEETS', label: 'Cut Sheets' },
                { id: 'TOOLPATH_SIM', label: '2D Toolpath Sim' },
                { id: 'MASTER_BOM', label: 'Master Project BOM' },
              ] as Array<{ id: CutListViewMode; label: string }>
            ).map((vm) => (
              <button
                key={vm.id}
                type="button"
                onClick={() => setViewMode(vm.id)}
                className={`rounded px-2.5 py-1 font-bold transition ${
                  viewMode === vm.id
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {vm.label}
              </button>
            ))}
          </div>

          {/* 5 Post-Processor Controller Preset Selector */}
          <select
            aria-label="Post-Processor Preset"
            value={postProcessorId}
            onChange={(e) => setPostProcessorId(e.target.value as PostProcessorId)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-amber-300"
          >
            {POST_PROCESSOR_LIST.map((pp) => (
              <option key={pp.id} value={pp.id}>
                Post: {pp.shortLabel} ({pp.fileExtension})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setRebarModalOpen(true)}
            className="flex items-center gap-1.5 rounded-md border border-orange-500/60 bg-orange-500/15 px-2.5 py-1.5 text-xs font-bold text-orange-200 hover:bg-orange-500/25"
          >
            <Flame className="h-3.5 w-3.5" />
            RBT-05 Rebar Cut/Bend
          </button>

          <button
            type="button"
            onClick={() => setShow3dPreview((v) => !v)}
            className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-bold transition ${
              show3dPreview
                ? 'border-cyan-400 bg-cyan-500 text-slate-950'
                : 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            3D Part Preview
          </button>

          {/* Cut-List Scope Filter: Combined / Modular Robots Only / WikiHouse Only */}
          <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900 p-0.5 font-mono text-[10px]">
            {(
              [
                { id: 'COMBINED', label: 'Combined' },
                { id: 'ROBOTS_ONLY', label: 'Robots Only' },
                { id: 'WIKIHOUSE_ONLY', label: 'WikiHouse Only' },
              ] as Array<{ id: CutListScope; label: string }>
            ).map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => setCutListScope(sc.id)}
                className={`rounded px-2 py-1 font-semibold transition ${
                  cutListScope === sc.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleDownloadShopPacketMd}
            className="flex items-center gap-1.5 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            <FileText className="h-3.5 w-3.5" />
            Shop Packet (.md)
          </button>

          <button
            type="button"
            onClick={handleDownloadShopPacketJson}
            className="flex items-center gap-1.5 rounded-md border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
          >
            <FileJson className="h-3.5 w-3.5" />
            Packet (.json)
          </button>

          <button
            type="button"
            onClick={() =>
              triggerBrowserDownload(
                `${cutList.communityId}-all-shop-metal-traveler.csv`,
                exportMultiProcessTravelerCsv(fabrication),
                'text/csv'
              )
            }
            className="flex items-center gap-1.5 rounded-md border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
          >
            <Download className="h-3.5 w-3.5" />
            Traveler CSV
          </button>
        </div>
      </div>

      {/* Stage 1 Raw Stock Loading Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/50 px-5 py-1.5 text-[11px]">
        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-cyan-300">
          <PackageCheck className="h-3.5 w-3.5" />
          Stage 1 Stock Loading:
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            {
              key: 'woodSheetsLoaded' as const,
              label: `Wood (${cutList.bom.totalSheetsToOrder}×18mm)`,
              checked: stockChecklist.woodSheetsLoaded,
            },
            {
              key: 'metalStockLoaded' as const,
              label: `Metal/Acrylic (${fabrication.laser.steelSheetsCount}S+${fabrication.laser.acrylicSheetsCount}A+${fabrication.welding.totalBars6m}×6m+${fabrication.machining.totalBars3m}×3m)`,
              checked: stockChecklist.metalStockLoaded,
            },
            {
              key: 'robotHardwareStaged' as const,
              label: `Robot/H2 Kit (${rebarH2ArmCert.powertrainMode === 'H2_HYBRID' ? 'H2 Hybrid' : 'Battery-Only'})`,
              checked: stockChecklist.robotHardwareStaged,
            },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => toggleStockCheck(item.key)}
              className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                item.checked
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-cyan-500/50'
              }`}
            >
              {item.checked ? '✓ ' : '○ '}
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Synchronized Stage 04 Instructor Guidance */}
      <div className="border-b border-slate-800 bg-slate-950/90 px-5 py-2.5">
        <InstructorGuidanceBanner guidance={guidance} compact />
      </div>

      {/* Main Content + Optional 3D Part Preview Split Pane */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {viewMode === 'MASTER_BOM' && (
            <MasterBomPanel
              onLocateIn3d={(partId) => {
                setShow3dPreview(true);
                void partId;
              }}
            />
          )}

          {viewMode === 'TOOLPATH_SIM' && (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/50 px-5 py-2 text-xs">
                <div className="flex items-center gap-2 font-mono text-cyan-300">
                  <Activity className="h-3.5 w-3.5" />
                  <span>
                    Simulating:{' '}
                    {activeDiscipline === 'LASER'
                      ? `Laser Sheet ${fabrication.laser.sheets[activeLaserSheetIndex]?.sheetCode ?? ''}`
                      : `Wood CNC Sheet ${activeSheet?.sheetCode ?? ''}`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveDiscipline('WOOD_CNC')}
                    className={`rounded px-2.5 py-1 font-mono text-[10px] font-bold ${
                      activeDiscipline !== 'LASER'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    Wood CNC (7-Layer)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveDiscipline('LASER')}
                    className={`rounded px-2.5 py-1 font-mono text-[10px] font-bold ${
                      activeDiscipline === 'LASER'
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    Laser (Lead-In + Kerf)
                  </button>
                </div>
              </div>
              <ToolpathSimulatorCanvas
                mode={activeDiscipline === 'LASER' ? 'LASER' : 'WOOD_CNC'}
                woodSheet={activeSheet}
                nestingOptions={nestingOptions}
                laserSheet={fabrication.laser.sheets[activeLaserSheetIndex]}
                postProcessorId={postProcessorId}
              />
            </div>
          )}

          {viewMode === 'CUT_SHEETS' && (
            <>
              {activeDiscipline === 'LASER' && <LaserCutListPanel />}
              {activeDiscipline === 'WELDING' && <WeldingCutListPanel />}
              {activeDiscipline === 'MACHINING' && <MachiningCutListPanel />}
              {activeDiscipline === 'ROBOT_COTS' && <RobotCotsBomPanel />}

              {activeDiscipline === 'WOOD_CNC' && (
      <>
      {/* Top KPI & Nesting Controls Ribbon */}
      <div className="border-b border-slate-800 bg-slate-900/60 px-5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5 font-mono">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                18 mm Sheets (Order Qty)
              </div>
              <div className="text-lg font-bold text-amber-400">
                {cutList.totalSheets}{' '}
                <span className="text-xs font-normal text-slate-400">
                  +{cutList.bom.spareSheets} spare = {cutList.bom.totalSheetsToOrder}
                </span>
              </div>
            </div>

            <div className="h-8 w-px bg-slate-800" />

            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Avg Nest Yield
              </div>
              <div className="text-lg font-bold text-emerald-400">
                {cutList.averageUtilizationPct}%{' '}
                <span className="text-xs font-normal text-slate-400">
                  ({cutList.totalWasteAreaM2} m² scrap)
                </span>
              </div>
            </div>

            <div className="h-8 w-px bg-slate-800" />

            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                CNC Production Time
              </div>
              <div className="text-lg font-bold text-cyan-400">
                {cutList.bom.totalCncHours} hrs{' '}
                <span className="text-xs font-normal text-slate-400">
                  ({cutList.bom.microfactoryShifts8h} shifts)
                </span>
              </div>
            </div>

            <div className="h-8 w-px bg-slate-800" />

            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Est. Sheet Material ({bomCurrency})
              </div>
              <div className="text-lg font-bold text-slate-100">
                {formatFromEur(cutList.bom.estimatedSheetCostEur, bomCurrency)}{' '}
                <span className="text-xs font-normal text-slate-400">
                  ({(cutList.bom.totalSheetWeightKg / 1000).toFixed(2)} t)
                </span>
              </div>
            </div>
          </div>

          {/* Nesting Mode & Bit Controls */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex overflow-hidden rounded-lg border border-slate-700 bg-slate-950 p-0.5">
              <button
                type="button"
                onClick={() => updateNestingOptions({ batchMode: 'COMMUNITY_POOLED' })}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  nestingOptions.batchMode === 'COMMUNITY_POOLED'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Pooled ({cutList.batchComparison.pooledSheets})
              </button>
              <button
                type="button"
                onClick={() => updateNestingOptions({ batchMode: 'PER_BUILDING' })}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  nestingOptions.batchMode === 'PER_BUILDING'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Per-Building ({cutList.batchComparison.perBuildingSheets})
              </button>
            </div>

            {cutList.batchComparison.sheetsSavedByPooling > 0 && (
              <span className="flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-300">
                <Sparkles className="h-3 w-3" />
                Pooling saves {cutList.batchComparison.sheetsSavedByPooling} sheet(s)
              </span>
            )}

            <select
              aria-label="CNC Bit Diameter"
              value={nestingOptions.bitDiameterMm}
              onChange={(e) =>
                updateNestingOptions({
                  bitDiameterMm: Number(e.target.value) as 9.5 | 12 | 12.5,
                })
              }
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-200"
            >
              <option value={9.5}>Bit Ø 9.5 mm</option>
              <option value={12}>Bit Ø 12.0 mm</option>
              <option value={12.5}>Bit Ø 12.5 mm</option>
            </select>

            <select
              aria-label="Cut Passes"
              value={nestingOptions.passes}
              onChange={(e) =>
                updateNestingOptions({ passes: Number(e.target.value) as 1 | 2 })
              }
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-200"
            >
              <option value={1}>1-Pass (9kW Spindle)</option>
              <option value={2}>2-Pass (3–5kW Spindle)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
        {/* Left 7 cols: Interactive 2D Nested Sheet & 7-Layer DXF Inspector */}
        <div className="flex flex-col border-r border-slate-800 p-4 lg:col-span-7">
          {/* Sheet Navigation & Action Bar */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSheetIndex(activeSheetIndex - 1)}
                disabled={activeSheetIndex === 0}
                className="rounded-md border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:bg-slate-800 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <select
                aria-label="Select Nested Sheet"
                value={activeSheetIndex}
                onChange={(e) => setActiveSheetIndex(Number(e.target.value))}
                className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-xs font-semibold text-slate-100"
              >
                {cutList.sheets.map((s) => (
                  <option key={s.sheetCode} value={s.sheetIndex}>
                    {s.sheetCode} ({s.buildingScope} · {s.utilizationPct}% yield · {s.parts.length} parts)
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setActiveSheetIndex(activeSheetIndex + 1)}
                disabled={activeSheetIndex >= cutList.sheets.length - 1}
                className="rounded-md border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:bg-slate-800 disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => sendSheetToCncLab(activeSheetIndex)}
              className="flex items-center gap-2 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-400"
            >
              <Cpu className="h-4 w-4" />
              Load Sheet onto VR/XR CNC Bed
            </button>
          </div>

          {/* Official WikiHouse 7-Layer DXF Toggle Bar */}
          <div className="mb-3 flex flex-wrap gap-1.5">
            {WIKIHOUSE_DXF_LAYERS.map((layer) => {
              const active = visibleDxfLayers[layer.id];
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => toggleDxfLayer(layer.id)}
                  className={`flex items-center gap-1.5 rounded border px-2 py-1 font-mono text-[10px] transition ${
                    active
                      ? 'border-slate-600 bg-slate-900 text-slate-100'
                      : 'border-slate-800 bg-slate-950 text-slate-500 opacity-60'
                  }`}
                  title={layer.description}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: layer.hexColor }}
                  />
                  {layer.shortLabel}
                </button>
              );
            })}
          </div>

          {/* 2D Precision SVG Sheet Nesting Canvas (2440 x 1220 mm) */}
          <div className="relative flex flex-1 items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-[#070b14] p-4">
            {activeSheet ? (
              <svg
                viewBox={`-30 -60 ${activeSheet.sheetWidthMm + 60} ${activeSheet.sheetHeightMm + 100}`}
                className="max-h-full w-full select-none"
              >
                {/* DONOTCUT Title Block Text */}
                {visibleDxfLayers.DONOTCUT && (
                  <text
                    x={0}
                    y={-22}
                    fill={DXF_LAYER_MAP.DONOTCUT.hexColor}
                    fontSize={28}
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight={600}
                  >
                    DONOTCUT · {activeSheet.sheetCode} ·{' '}
                    {SHEET_MATERIAL_SPECS[activeSheet.material].name} · 2440×1220×18 mm · Est.{' '}
                    {Math.round(activeSheet.estimatedCutTimeSec / 60)} min
                  </text>
                )}

                {/* Sheet Material Base Fill */}
                <rect
                  x={0}
                  y={0}
                  width={activeSheet.sheetWidthMm}
                  height={activeSheet.sheetHeightMm}
                  fill={SHEET_MATERIAL_SPECS[activeSheet.material].textureHex}
                  fillOpacity={0.18}
                  stroke={
                    visibleDxfLayers['0_SHEET_SPRUCEPLY_2440X1220X18']
                      ? DXF_LAYER_MAP['0_SHEET_SPRUCEPLY_2440X1220X18'].hexColor
                      : '#334155'
                  }
                  strokeWidth={visibleDxfLayers['0_SHEET_SPRUCEPLY_2440X1220X18'] ? 6 : 2}
                />

                {/* Vacuum Margin Safe Zone */}
                <rect
                  x={activeSheet.marginMm}
                  y={activeSheet.marginMm}
                  width={activeSheet.sheetWidthMm - 2 * activeSheet.marginMm}
                  height={activeSheet.sheetHeightMm - 2 * activeSheet.marginMm}
                  fill="none"
                  stroke="#475569"
                  strokeDasharray="16 10"
                  strokeWidth={2}
                />

                {/* Nested Flat Parts */}
                {activeSheet.parts.map((placed) => {
                  const isHovered = hoveredPart?.part.partUid === placed.part.partUid;
                  const isSelected =
                    selectedBomPartId === placed.part.partUid ||
                    highlightedPartIds.includes(placed.part.partUid);
                  const svgY =
                    activeSheet.sheetHeightMm - placed.yMm - placed.placedHeightMm;

                  return (
                    <g
                      key={placed.part.partUid}
                      onMouseEnter={() => setHoveredPart(placed)}
                      onMouseLeave={() => setHoveredPart(null)}
                      onClick={() =>
                        selectBomPart(placed.part.partUid, [
                          placed.part.partUid,
                          placed.part.material === 'SPRUCE_PLY_18'
                            ? 'WOOD_SHEET_SPRUCE_18'
                            : 'WOOD_SHEET_OSB3_18',
                        ])
                      }
                      className="cursor-pointer"
                    >
                      <rect
                        x={placed.xMm}
                        y={svgY}
                        width={placed.placedWidthMm}
                        height={placed.placedHeightMm}
                        fill={
                          isSelected
                            ? 'rgba(34, 211, 238, 0.32)'
                            : isHovered
                              ? 'rgba(56, 189, 248, 0.25)'
                              : 'rgba(215, 178, 124, 0.16)'
                        }
                        stroke={
                          isSelected
                            ? '#22d3ee'
                            : visibleDxfLayers['4_ANYTOOL_CUTTHROUGH_OUTSIDE']
                              ? isHovered
                                ? '#f59e0b'
                                : DXF_LAYER_MAP['4_ANYTOOL_CUTTHROUGH_OUTSIDE'].hexColor
                              : '#475569'
                        }
                        strokeWidth={isSelected ? 7 : isHovered ? 6 : 3.5}
                      />

                      {/* Part Features across DXF Layers */}
                      {placed.part.features.map((feat, fIdx) => {
                        const fx = placed.xMm + (placed.rotated ? feat.yMm : feat.xMm);
                        const fw = placed.rotated ? feat.heightMm : feat.widthMm;
                        const fh = placed.rotated ? feat.widthMm : feat.heightMm;
                        const fy =
                          activeSheet.sheetHeightMm -
                          (placed.yMm + (placed.rotated ? feat.xMm : feat.yMm) + fh);

                        if (
                          feat.kind === 'HALF_MILL_POCKET' &&
                          visibleDxfLayers['5_ANYTOOL_HALF_MILL_9MM_INSIDE']
                        ) {
                          return (
                            <rect
                              key={fIdx}
                              x={fx}
                              y={fy}
                              width={fw}
                              height={fh}
                              fill="rgba(34, 197, 94, 0.24)"
                              stroke={DXF_LAYER_MAP['5_ANYTOOL_HALF_MILL_9MM_INSIDE'].hexColor}
                              strokeWidth={2.5}
                            />
                          );
                        }
                        if (
                          feat.kind === 'SLOT' &&
                          visibleDxfLayers['3_ANYTOOL_CUTTHROUGH_INSIDE']
                        ) {
                          const r = nestingOptions.bitDiameterMm / 2;
                          return (
                            <g key={fIdx}>
                              <rect
                                x={fx}
                                y={fy}
                                width={fw}
                                height={fh}
                                fill="rgba(6, 182, 212, 0.18)"
                                stroke={DXF_LAYER_MAP['3_ANYTOOL_CUTTHROUGH_INSIDE'].hexColor}
                                strokeWidth={2.5}
                              />
                              <circle cx={fx} cy={fy} r={r} fill="none" stroke="#06b6d4" strokeWidth={2} />
                              <circle cx={fx + fw} cy={fy} r={r} fill="none" stroke="#06b6d4" strokeWidth={2} />
                              <circle cx={fx} cy={fy + fh} r={r} fill="none" stroke="#06b6d4" strokeWidth={2} />
                              <circle cx={fx + fw} cy={fy + fh} r={r} fill="none" stroke="#06b6d4" strokeWidth={2} />
                            </g>
                          );
                        }
                        if (
                          feat.kind === 'DUCT_HOLE' &&
                          visibleDxfLayers['3_ANYTOOL_CUTTHROUGH_INSIDE']
                        ) {
                          const cx = placed.xMm + (placed.rotated ? feat.yMm : feat.xMm);
                          const cy =
                            activeSheet.sheetHeightMm -
                            (placed.yMm + (placed.rotated ? feat.xMm : feat.yMm));
                          return (
                            <circle
                              key={fIdx}
                              cx={cx}
                              cy={cy}
                              r={(feat.diameterMm ?? 130) / 2}
                              fill="rgba(6, 182, 212, 0.15)"
                              stroke={DXF_LAYER_MAP['3_ANYTOOL_CUTTHROUGH_INSIDE'].hexColor}
                              strokeWidth={3}
                            />
                          );
                        }
                        if (
                          feat.kind === 'SCREW_MARK' &&
                          visibleDxfLayers['2_ANYTOOL_1MMDEEP_SCREWMARKS']
                        ) {
                          const cx = placed.xMm + (placed.rotated ? feat.yMm : feat.xMm);
                          const cy =
                            activeSheet.sheetHeightMm -
                            (placed.yMm + (placed.rotated ? feat.xMm : feat.yMm));
                          return (
                            <circle
                              key={fIdx}
                              cx={cx}
                              cy={cy}
                              r={5}
                              fill={DXF_LAYER_MAP['2_ANYTOOL_1MMDEEP_SCREWMARKS'].hexColor}
                            />
                          );
                        }
                        return null;
                      })}

                      {/* Layer 1: Engraved Part UID Label */}
                      {visibleDxfLayers['1_ANYTOOL_1MMDEEP_LABELS'] && (
                        <text
                          x={placed.xMm + 14}
                          y={svgY + Math.min(placed.placedHeightMm - 10, 34)}
                          fill={DXF_LAYER_MAP['1_ANYTOOL_1MMDEEP_LABELS'].hexColor}
                          fontSize={Math.max(16, Math.min(28, placed.placedHeightMm * 0.25))}
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight={700}
                        >
                          {placed.part.partUid}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            ) : (
              <span className="text-sm text-slate-500">No sheets derived.</span>
            )}

            {/* Hover Part Inspector Pill */}
            {hoveredPart && (
              <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-amber-500/40 bg-slate-950/95 px-3 py-2 font-mono text-[11px] shadow-xl">
                <div className="font-bold text-amber-300">
                  {hoveredPart.part.partUid} — {hoveredPart.part.label}
                </div>
                <div className="text-slate-300">
                  {hoveredPart.placedWidthMm} × {hoveredPart.placedHeightMm} × 18 mm · Pos (
                  {Math.round(hoveredPart.xMm)}, {Math.round(hoveredPart.yMm)}) ·{' '}
                  {hoveredPart.rotated ? 'Rotated 90°' : 'Grain-Aligned 0°'} · Block{' '}
                  {hoveredPart.part.blockCode}
                </div>
              </div>
            )}
          </div>

          {/* Export Toolbar */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono text-[11px] text-slate-400">
              {activeSheet && (
                <>
                  Sheet Cut Path:{' '}
                  <span className="text-slate-200">
                    {((activeSheet.cutThroughMm + activeSheet.insideCutMm) / 1000).toFixed(1)} m
                  </span>{' '}
                  · Pockets:{' '}
                  <span className="text-emerald-400">
                    {(activeSheet.pocketAreaMm2 / 10000).toFixed(1)} dm²
                  </span>{' '}
                  · Est. Machine Time:{' '}
                  <span className="text-cyan-400">
                    {(activeSheet.estimatedCutTimeSec / 60).toFixed(1)} min
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadWoodGcode}
                className="flex items-center gap-1.5 rounded-md border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                {postSpec.shortLabel} ({postSpec.fileExtension})
              </button>
              <button
                type="button"
                onClick={handleDownloadWoodCutSheetSvg}
                className="flex items-center gap-1.5 rounded-md border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
              >
                <Image className="h-3.5 w-3.5" />
                Cut Sheet (.svg)
              </button>
              <button
                type="button"
                onClick={handleDownloadDxf}
                className="flex items-center gap-1.5 rounded-md border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                Sheet DXF (7-Layer)
              </button>
              <button
                type="button"
                onClick={handleDownloadCutCsv}
                className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-600"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
                Cut List CSV
              </button>
              <button
                type="button"
                onClick={handleDownloadBomCsv}
                className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-600"
              >
                <Download className="h-3.5 w-3.5 text-cyan-400" />
                BOM CSV
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-600"
              >
                <FileJson className="h-3.5 w-3.5 text-purple-400" />
                Manifest JSON
              </button>
            </div>
          </div>
        </div>

        {/* Right 5 cols: Itemized Cut List, Block Schedule & Ancillary BOM */}
        <div className="flex min-h-0 flex-col p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex rounded-lg border border-slate-800 bg-slate-900 p-0.5 text-xs">
              {(
                [
                  { id: 'PARTS', label: `Sheet Parts (${activeSheet?.parts.length ?? 0})`, icon: Layers },
                  { id: 'BLOCKS', label: `Blocks (${cutList.totalBlockCount})`, icon: Package },
                  { id: 'BOM', label: 'Community BOM', icon: FileSpreadsheet },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTableTab(t.id)}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition ${
                    tableTab === t.id
                      ? 'bg-slate-800 text-amber-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <t.icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {tableTab === 'PARTS' && (
            <>
              <div className="relative mb-2.5">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                <input
                  type="text"
                  placeholder="Filter parts on active sheet (UID, block, role)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div className="flex-1 overflow-auto rounded-lg border border-slate-800">
                <table className="w-full text-left font-mono text-[11px]">
                  <thead className="sticky top-0 bg-slate-900 text-[10px] uppercase text-slate-400">
                    <tr>
                      <th className="px-2.5 py-2">Part UID</th>
                      <th className="px-2 py-2">Block</th>
                      <th className="px-2 py-2">Dims (mm)</th>
                      <th className="px-2 py-2">Pos (X,Y)</th>
                      <th className="px-2 py-2">Grain</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredSheetParts.map((placed) => {
                      const rowHighlighted =
                        selectedBomPartId === placed.part.partUid ||
                        highlightedPartIds.includes(placed.part.partUid);
                      return (
                        <tr
                          key={placed.part.partUid}
                          onMouseEnter={() => setHoveredPart(placed)}
                          onMouseLeave={() => setHoveredPart(null)}
                          onClick={() =>
                            selectBomPart(
                              rowHighlighted ? null : placed.part.partUid,
                              rowHighlighted
                                ? []
                                : [
                                    placed.part.partUid,
                                    placed.part.material === 'SPRUCE_PLY_18'
                                      ? 'WOOD_SHEET_SPRUCE_18'
                                      : 'WOOD_SHEET_OSB3_18',
                                  ]
                            )
                          }
                          className={`cursor-pointer transition ${
                            rowHighlighted
                              ? 'bg-cyan-500/15 ring-1 ring-inset ring-cyan-400/70'
                              : 'hover:bg-slate-900/90'
                          }`}
                        >
                          <td className="px-2.5 py-1.5 font-semibold text-amber-300">
                            {placed.part.partUid}
                          </td>
                          <td className="px-2 py-1.5 text-slate-300">{placed.part.blockCode}</td>
                          <td className="px-2 py-1.5 text-slate-200">
                            {placed.placedWidthMm}×{placed.placedHeightMm}
                          </td>
                          <td className="px-2 py-1.5 text-slate-400">
                            {Math.round(placed.xMm)}, {Math.round(placed.yMm)}
                          </td>
                          <td className="px-2 py-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] ${
                                placed.part.grainLocked
                                  ? 'bg-sky-500/15 text-sky-300'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {placed.part.grainLocked ? 'LOCK 0°' : placed.rotated ? 'ROT 90°' : 'FREE'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {tableTab === 'BLOCKS' && (
            <div className="flex-1 space-y-3 overflow-auto pr-1">
              {cutList.schedules.map((sched) => (
                <div
                  key={sched.buildingId}
                  className="rounded-lg border border-slate-800 bg-slate-900/50 p-3"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-amber-300">
                      {sched.buildingCode} · {sched.buildingName}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {sched.internalFloorAreaM2} m² · {sched.totalBlocks} blocks
                    </span>
                  </div>
                  <table className="w-full font-mono text-[11px]">
                    <tbody className="divide-y divide-slate-800/60">
                      {sched.entries.map((entry) => (
                        <tr key={entry.blockCode}>
                          <td className="py-1 text-slate-200">{entry.blockCode}</td>
                          <td className="py-1 text-slate-400">{entry.label}</td>
                          <td className="py-1 text-right font-bold text-cyan-300">
                            ×{entry.quantity}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}

          {tableTab === 'BOM' && (
            <div className="flex-1 space-y-2.5 overflow-auto pr-1 font-mono text-xs">
              {[
                ['18 mm Spruce Plywood (Net)', `${cutList.bom.spruceSheetsNet} sheets`],
                ['18 mm Structural OSB3 (Net)', `${cutList.bom.osb3SheetsNet} sheets`],
                ['Contingency Spare Sheets (+5%)', `${cutList.bom.spareSheets} sheets`],
                ['Total Sheet Procurement', `${cutList.bom.totalSheetsToOrder} sheets (${cutList.bom.totalSheetWeightKg} kg)`],
                ['Interlocking CNC Bowtie Keys', `${cutList.bom.bowtieCount} pcs (nested in sheets)`],
                ['Pre-Fitted Cavity Insulation', `${cutList.bom.insulationVolumeM3} m³ (${cutList.bom.insulationRollsCount} rolls)`],
                ['C24 Treated Timber Sole Plates', `${cutList.bom.solePlateLinearM} linear m`],
                ['Hold-Down Anchor Brackets', `${cutList.bom.holdDownBrackets} brackets`],
                ['Structural Fixing Screws', `${cutList.bom.structuralScrewsCount} screws`],
                ['Airtight Seam Tape', `${cutList.bom.airtightTapeLinearM} linear m`],
                ['Breather / Vapor Membranes', `${cutList.bom.membraneAreaM2} m²`],
                ['Biogenic Carbon Sequestered', `${cutList.bom.embodiedCarbonSequesteredKg.toLocaleString()} kg CO₂e`],
                ['CNC Manufacturing Footprint', `${cutList.bom.manufacturingCarbonKg.toLocaleString()} kg CO₂e`],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2"
                >
                  <span className="text-slate-400">{label}</span>
                  <span className="font-bold text-slate-100">{val}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      </>
      )}
            </>
          )}
        </div>

        {/* Toggleable Lazy 3D Part Preview Split Pane (Zero <Html>) */}
        {show3dPreview && (
          <aside className="flex w-[380px] shrink-0 flex-col border-l border-slate-800 bg-slate-950">
            <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase text-cyan-300">
                  3D Part Preview · Cyan Highlight Sync
                </div>
                <div className="truncate font-mono text-[11px] text-slate-200">
                  {selectedBomPartId ?? 'Click any BOM row or 3D part'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleLocateIn3d()}
                className="flex items-center gap-1 rounded-md bg-cyan-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-cyan-400"
              >
                <Crosshair className="h-3.5 w-3.5" />
                Locate in 3D
              </button>
            </div>

            <div className="relative flex-1 bg-[#050912]">
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center font-mono text-xs text-slate-400">
                    Loading 3D Preview...
                  </div>
                }
              >
                <LazyCanvas
                  shadows
                  camera={{
                    position:
                      isRobotPartSelection(selectedBomPartId) || viewMode === 'MASTER_BOM'
                        ? [1.5, 1.35, 1.9]
                        : [0, 2.2, 1.6],
                    fov: 45,
                  }}
                >
                  <color attach="background" args={['#050912']} />
                  <ambientLight intensity={0.65} />
                  <hemisphereLight args={['#f8fafc', '#0f172a', 0.7]} />
                  <directionalLight position={[3, 5, 4]} intensity={1.4} />
                  <Suspense fallback={null}>
                    {isRobotPartSelection(selectedBomPartId) || viewMode === 'MASTER_BOM' ? (
                      <LazyModularRobotMesh
                        config={robotFleet.activeUnit}
                        explodedFactor={robotExplodedFactor}
                        position={[0, 0, 0]}
                        scale={1.0}
                      />
                    ) : (
                      <LazyNestedSheetMesh
                        sheet={activeSheet}
                        showDxfOverlay
                        visibleLayers={visibleDxfLayers}
                        cutProgress={0}
                        vacuumLeakFaultActive={false}
                        position={[0, 0, 0]}
                      />
                    )}
                    <LazyOrbitControls makeDefault enablePan={false} minDistance={0.9} maxDistance={5} />
                  </Suspense>
                </LazyCanvas>
              </Suspense>
            </div>

            <div className="flex items-center justify-between border-t border-slate-800 px-3.5 py-2 font-mono text-[10px] text-slate-400">
              <span>
                {highlightedPartIds.length > 0
                  ? `${highlightedPartIds.length} ID(s) active`
                  : 'No active selection'}
              </span>
              {selectedBomPartId && (
                <button
                  type="button"
                  onClick={() => selectBomPart(null)}
                  className="text-cyan-300 hover:underline"
                >
                  Clear highlight
                </button>
              )}
            </div>
          </aside>
        )}
      </div>

      <RebarScheduleModal
        open={rebarModalOpen}
        onClose={() => setRebarModalOpen(false)}
        designId={activeRobotDesignId}
      />
    </div>
  );
}
