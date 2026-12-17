import { DEFAULT_MAKERSPACE_CONFIG, evaluateMakerspaceFacility } from '../makerspace/facilityEngine';
import { deriveMultiProcessFabrication } from '../makerspace/multiProcessDeriver';
import type { MakerspaceFacilityConfig, MultiProcessFabricationResult } from '../makerspace/types';
import { deriveCommunityCutList } from '../nesting/cutListPipeline';
import { getRebarH2BomSummary } from '../robotics/rebarH2Engine';
import { DEFAULT_ROBOT_FLEET, ROBOT_DESIGNS } from '../robotics/robotCatalog';
import { deriveRobotCotsBom, deriveRobotWoodParts } from '../robotics/robotDeriver';
import type {
  CutListScope,
  PowertrainMode,
  RobotBomResult,
  RobotDesignPreset,
  RobotFleetPlan,
} from '../robotics/types';
import { DEFAULT_NESTING_OPTIONS } from '../skylark/catalog';
import { WIKIHOUSE_DESIGNS, type WikiHouseDesignSpec } from '../skylark/presets';
import type { CommunityCutListResult, CommunityPlan } from '../skylark/types';

export type BomCurrency = 'USD' | 'EUR';
export const EUR_TO_USD_RATE = 1.08;

export type BomSourcingTier = 'LOCAL_OPENSOURCE' | 'INDUSTRIAL_OEM';
export type MasterBomScope = 'HOUSE' | 'ROBOT' | 'COMBINED';
export type MasterBomCategory =
  | 'RAW_STOCK'
  | 'COTS_ELECTRONICS'
  | 'FASTENERS_HARDWARE'
  | 'CONSUMABLES'
  | 'H2_DROPIN';

export interface VendorAlternateSpec {
  vendor: string;
  sku: string;
  unitCostUsd: number;
  leadTimeDays: number;
  notes: string;
}

export interface MasterBomLineItem {
  id: string;
  partId: string;
  linkedPartIds: string[];
  category: MasterBomCategory;
  name: string;
  spec: string;
  qty: number;
  unit: string;
  localOpenSource: VendorAlternateSpec;
  industrialOem: VendorAlternateSpec;
  estimatedHours: number;
  activeUnitCostUsd: number;
  activeLineTotalUsd: number;
  formattedUnitCost: string;
  formattedLineTotal: string;
}

export interface MasterProjectBom {
  scope: MasterBomScope;
  currency: BomCurrency;
  sourcingTier: BomSourcingTier;
  powertrainMode: PowertrainMode;
  wikihouseLabel: string;
  robotLabel: string;
  items: MasterBomLineItem[];
  categoryTotalsUsd: Record<MasterBomCategory, number>;
  totalLocalOpenSourceUsd: number;
  totalIndustrialOemUsd: number;
  activeTotalUsd: number;
  activeTotalEur: number;
  savingsVsOemUsd: number;
  formattedActiveTotal: string;
  formattedLocalTotal: string;
  formattedIndustrialTotal: string;
  estimatedBuildHours: number;
  hoursByDiscipline: {
    woodCnc: number;
    laser: number;
    welding: number;
    machining: number;
    assembly: number;
    raising: number;
    commissioning: number;
  };
}

export function convertUsdToEur(usd: number): number {
  return +(usd / EUR_TO_USD_RATE).toFixed(2);
}

export function convertEurToUsd(eur: number): number {
  return +(eur * EUR_TO_USD_RATE).toFixed(2);
}

function formatMoneyAmount(amount: number, currency: BomCurrency): string {
  const rounded = Math.round(amount * 100) / 100;
  const isWhole = Math.abs(rounded - Math.round(rounded)) < 0.005;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  }).format(isWhole ? Math.round(rounded) : rounded);
}

export function formatFromUsd(usd: number, currency: BomCurrency): string {
  const val = currency === 'EUR' ? convertUsdToEur(usd) : usd;
  return formatMoneyAmount(val, currency);
}

export function formatFromEur(eur: number, currency: BomCurrency): string {
  const val = currency === 'USD' ? convertEurToUsd(eur) : eur;
  return formatMoneyAmount(val, currency);
}

function makeItem(
  base: Omit<
    MasterBomLineItem,
    'activeUnitCostUsd' | 'activeLineTotalUsd' | 'formattedUnitCost' | 'formattedLineTotal'
  >,
  sourcingTier: BomSourcingTier,
  currency: BomCurrency
): MasterBomLineItem {
  const activeAlt = sourcingTier === 'LOCAL_OPENSOURCE' ? base.localOpenSource : base.industrialOem;
  const activeUnitCostUsd = +activeAlt.unitCostUsd.toFixed(2);
  const activeLineTotalUsd = +(activeUnitCostUsd * base.qty).toFixed(2);
  return {
    ...base,
    activeUnitCostUsd,
    activeLineTotalUsd,
    formattedUnitCost: formatFromUsd(activeUnitCostUsd, currency),
    formattedLineTotal: formatFromUsd(activeLineTotalUsd, currency),
  };
}

export interface BuildMasterBomInput {
  scope: MasterBomScope;
  wikihouseDesign?: WikiHouseDesignSpec;
  community?: CommunityPlan;
  communityCutList?: CommunityCutListResult;
  robotDesign?: RobotDesignPreset;
  robotFleet?: RobotFleetPlan;
  robotBom?: RobotBomResult;
  fabrication?: MultiProcessFabricationResult;
  facilityConfig?: MakerspaceFacilityConfig;
  powertrainMode?: PowertrainMode;
  sourcingTier?: BomSourcingTier;
  currency?: BomCurrency;
}

export function buildMasterProjectBom(input: BuildMasterBomInput): MasterProjectBom {
  const sourcingTier: BomSourcingTier = input.sourcingTier ?? 'LOCAL_OPENSOURCE';
  const currency: BomCurrency = input.currency ?? 'USD';
  const facilityConfig = input.facilityConfig ?? DEFAULT_MAKERSPACE_CONFIG;

  const whDesign = input.wikihouseDesign ?? WIKIHOUSE_DESIGNS[3];
  const community: CommunityPlan = input.community ?? {
    id: `wh-design-${whDesign.id.toLowerCase()}`,
    name: `${whDesign.name} (${whDesign.code})`,
    description: whDesign.summary,
    siteWidthM: whDesign.siteWidthM,
    siteDepthM: whDesign.siteDepthM,
    buildings: [
      {
        ...whDesign.building,
        plotPositionM: [...whDesign.building.plotPositionM] as [number, number],
      },
    ],
  };

  const rbtDesign = input.robotDesign ?? ROBOT_DESIGNS[4];
  const robotFleet: RobotFleetPlan = input.robotFleet ?? {
    ...DEFAULT_ROBOT_FLEET,
    activeUnit: {
      ...DEFAULT_ROBOT_FLEET.activeUnit,
      unitCode: rbtDesign.code,
      name: rbtDesign.name,
      baseId: rbtDesign.baseId,
      payloadId: rbtDesign.payloadId,
      chassisMaterial: rbtDesign.chassisMaterial,
      quantity: 1,
    },
  };

  const cutListScope: CutListScope =
    input.scope === 'HOUSE'
      ? 'WIKIHOUSE_ONLY'
      : input.scope === 'ROBOT'
        ? 'ROBOTS_ONLY'
        : 'COMBINED';

  const cutList =
    input.communityCutList ??
    deriveCommunityCutList(
      community,
      DEFAULT_NESTING_OPTIONS,
      cutListScope === 'WIKIHOUSE_ONLY' ? [] : deriveRobotWoodParts(robotFleet),
      cutListScope
    );

  const fabrication =
    input.fabrication ??
    deriveMultiProcessFabrication(
      community,
      cutList,
      facilityConfig,
      cutListScope === 'WIKIHOUSE_ONLY' ? undefined : robotFleet,
      cutListScope
    );

  const robotBom = input.robotBom ?? deriveRobotCotsBom(robotFleet);
  const powertrainMode: PowertrainMode =
    input.powertrainMode ?? rbtDesign.defaultPowertrainMode ?? 'BATTERY_ONLY';
  const facilityBom = evaluateMakerspaceFacility(facilityConfig);
  void facilityBom;

  const includeHouse = input.scope === 'HOUSE' || input.scope === 'COMBINED';
  const includeRobot = input.scope === 'ROBOT' || input.scope === 'COMBINED';
  const unitQty = includeRobot ? Math.max(1, robotFleet.activeUnit.quantity) : 0;
  const isRebarOrH2 =
    robotFleet.activeUnit.baseId === 'REBAR_H2_QUADRUPED_ARM' ||
    robotFleet.activeUnit.chassisMaterial === 'ASTM_A706_REBAR_TRUSS' ||
    robotFleet.activeUnit.payloadId === 'REBAR_4DOF_ARM';

  const rawItems: Array<
    Omit<
      MasterBomLineItem,
      'activeUnitCostUsd' | 'activeLineTotalUsd' | 'formattedUnitCost' | 'formattedLineTotal'
    >
  > = [];

  // ============================================================================
  // 1. RAW STOCK
  // ============================================================================
  if (cutList.bom.spruceSheetsNet > 0 || cutList.bom.spareSheets > 0) {
    const spruceQty = cutList.bom.spruceSheetsNet + cutList.bom.spareSheets;
    rawItems.push({
      id: 'bom-raw-spruce-ply',
      partId: 'WOOD_SHEET_SPRUCE_18',
      linkedPartIds: cutList.parts
        .filter((p) => p.material === 'SPRUCE_PLY_18')
        .slice(0, 12)
        .map((p) => p.partUid),
      category: 'RAW_STOCK',
      name: '18 mm Structural Spruce Plywood (2440×1220 mm)',
      spec: 'EN 636-2 S (CE2+) structural sheathing incl. spare buffer',
      qty: spruceQty,
      unit: 'sheets',
      localOpenSource: {
        vendor: 'Regional Timber Co-op',
        sku: 'PLY-SPR-18-2440',
        unitCostUsd: convertEurToUsd(58),
        leadTimeDays: 3,
        notes: 'FSC local lumber yard pallet pricing',
      },
      industrialOem: {
        vendor: 'Metsä Wood / Boise Cascade Direct',
        sku: 'MET-SP18-CE2P',
        unitCostUsd: 78,
        leadTimeDays: 7,
        notes: 'Factory-calibrated ±0.2 mm thickness tolerance',
      },
      estimatedHours: +(cutList.bom.totalCncHours * 0.75).toFixed(1),
    });
  }

  if (cutList.bom.osb3SheetsNet > 0) {
    rawItems.push({
      id: 'bom-raw-osb3',
      partId: 'WOOD_SHEET_OSB3_18',
      linkedPartIds: cutList.parts
        .filter((p) => p.material === 'OSB3_18')
        .slice(0, 12)
        .map((p) => p.partUid),
      category: 'RAW_STOCK',
      name: '18 mm Structural OSB/3 (2440×1220 mm)',
      spec: 'EN 300 Load-Bearing OSB/3 structural panel',
      qty: cutList.bom.osb3SheetsNet,
      unit: 'sheets',
      localOpenSource: {
        vendor: 'Local Builders Merchant',
        sku: 'OSB3-18-2440',
        unitCostUsd: convertEurToUsd(36),
        leadTimeDays: 2,
        notes: 'Standard local structural panel',
      },
      industrialOem: {
        vendor: 'Egger / Kronospan Industrial',
        sku: 'EGG-OSB3-18TG',
        unitCostUsd: 49,
        leadTimeDays: 6,
        notes: 'Zero-formaldehyde MDI resin industrial grade',
      },
      estimatedHours: +(cutList.bom.totalCncHours * 0.25).toFixed(1),
    });
  }

  const steel4Sheets = fabrication.laser.sheets.filter((s) => s.material === 'MILD_STEEL_4MM').length;
  const steel6Sheets = fabrication.laser.sheets.filter((s) => s.material === 'MILD_STEEL_6_35MM').length;
  const acrylicSheets = fabrication.laser.acrylicSheetsCount;

  if (steel4Sheets > 0) {
    rawItems.push({
      id: 'bom-raw-steel-4mm',
      partId: 'LASER_STEEL_4MM',
      linkedPartIds: fabrication.laser.parts
        .filter((p) => p.material === 'MILD_STEEL_4MM')
        .slice(0, 12)
        .map((p) => p.partUid),
      category: 'RAW_STOCK',
      name: '4 mm S275/A36 Mild Steel Sheet (2500×1250 mm)',
      spec: 'Hold-down brackets, ISO plates, ridge gussets & motor mounts',
      qty: steel4Sheets,
      unit: 'sheets',
      localOpenSource: {
        vendor: 'Local Steel Service Center',
        sku: 'STL-S275-4MM',
        unitCostUsd: convertEurToUsd(115),
        leadTimeDays: 2,
        notes: 'Hot-rolled pickled & oiled mild steel sheet',
      },
      industrialOem: {
        vendor: 'Ryerson / Thyssenkrupp Industrial',
        sku: 'TK-S275JR-40',
        unitCostUsd: 162,
        leadTimeDays: 5,
        notes: 'Laser-flatness certified mill-cert sheet',
      },
      estimatedHours: +(fabrication.laser.totalLaserHours * 0.6).toFixed(2),
    });
  }

  if (steel6Sheets > 0 || (includeRobot && isRebarOrH2)) {
    const qty6 = Math.max(1, steel6Sheets);
    rawItems.push({
      id: 'bom-raw-steel-635mm',
      partId: 'LASER_STEEL_6_35MM',
      linkedPartIds: fabrication.laser.parts
        .filter((p) => p.material === 'MILD_STEEL_6_35MM')
        .slice(0, 12)
        .map((p) => p.partUid),
      category: 'RAW_STOCK',
      name: '1/4" (6.35 mm) Mild Steel Gusset & Turret Plate (2500×1250 mm)',
      spec: '150 mm slewing-ring base, ISO 9409-1 wrist & 4-DOF arm clevis lugs',
      qty: qty6,
      unit: 'plates',
      localOpenSource: {
        vendor: 'Local Metal Supply',
        sku: 'STL-635-PLATE',
        unitCostUsd: 165,
        leadTimeDays: 3,
        notes: 'A36 / S275 1/4" laser/plasma plate',
      },
      industrialOem: {
        vendor: 'McMaster-Carr / Alro Industrial',
        sku: 'MCM-8910K-635',
        unitCostUsd: 238,
        leadTimeDays: 2,
        notes: 'Precision-leveled laser plate w/ MTR',
      },
      estimatedHours: +(fabrication.laser.totalLaserHours * 0.25).toFixed(2),
    });
  }

  if (acrylicSheets > 0) {
    rawItems.push({
      id: 'bom-raw-acrylic-6mm',
      partId: 'LASER_ACRYLIC_6MM',
      linkedPartIds: fabrication.laser.parts
        .filter((p) => p.material === 'CAST_ACRYLIC_6MM')
        .slice(0, 8)
        .map((p) => p.partUid),
      category: 'RAW_STOCK',
      name: '6 mm Cast Acrylic Sheet (1200×900 mm)',
      spec: 'LiDAR optical domes, QA go/no-go bowtie gauges & trim jigs (NO PVC)',
      qty: acrylicSheets,
      unit: 'sheets',
      localOpenSource: {
        vendor: 'Local Plastics Supplier',
        sku: 'ACR-CAST-6MM',
        unitCostUsd: convertEurToUsd(54),
        leadTimeDays: 2,
        notes: 'Cell-cast PMMA sheet (halogen-free)',
      },
      industrialOem: {
        vendor: 'Plaskolite Optix / Evonik',
        sku: 'EVK-PMMA-6MM',
        unitCostUsd: 78,
        leadTimeDays: 4,
        notes: 'Optical-grade UV-stabilized cast acrylic',
      },
      estimatedHours: +(fabrication.laser.totalLaserHours * 0.15).toFixed(2),
    });
  }

  if (fabrication.welding.totalBars6m > 0) {
    const isRebarStock = isRebarOrH2 && !includeHouse;
    rawItems.push({
      id: 'bom-raw-weld-bars-6m',
      partId: isRebarStock ? 'REBAR_A706_TRUSS' : 'WELD_BARS_6M',
      linkedPartIds: fabrication.welding.pieces.slice(0, 12).map((p) => p.pieceUid),
      category: 'RAW_STOCK',
      name: isRebarStock
        ? '#4 (12 mm) ASTM A706 Weldable Rebar (6 m bars)'
        : '6 m Structural Steel SHS & #4 ASTM A706 Rebar Stock',
      spec: `${fabrication.welding.totalSteelWeightKg} kg total · AWS D1.4 / S275JR`,
      qty: fabrication.welding.totalBars6m,
      unit: 'bars (6 m)',
      localOpenSource: {
        vendor: 'Local Rebar & Steel Yard',
        sku: isRebarStock ? 'RBR-A706-6M' : 'STL-SHS-A706-6M',
        unitCostUsd: isRebarStock ? 32 : 58,
        leadTimeDays: 2,
        notes: 'Mill-certified ASTM A706 low-alloy weldable (never A615)',
      },
      industrialOem: {
        vendor: 'Nucor / Gerdau Certified Structural',
        sku: 'NUC-A706-6M',
        unitCostUsd: isRebarStock ? 48 : 84,
        leadTimeDays: 5,
        notes: 'Traceable heat-number chemical cert',
      },
      estimatedHours: fabrication.welding.totalWeldingHours,
    });
  }

  if (fabrication.machining.totalBars3m > 0) {
    rawItems.push({
      id: 'bom-raw-mach-bars-3m',
      partId: 'MACH_BAR_3M',
      linkedPartIds: fabrication.machining.pieces.slice(0, 12).map((p) => p.pieceUid),
      category: 'RAW_STOCK',
      name: '3 m 4140 Alloy / 6061-T6 / 304SS Machining Bar Stock',
      spec: 'Drive axles (h6), Ø20 H7 hubs, slewing pillow blocks & clevis pins',
      qty: fabrication.machining.totalBars3m,
      unit: 'bars (3 m)',
      localOpenSource: {
        vendor: 'Local Machine Shop Supply',
        sku: 'BAR-4140-6061-3M',
        unitCostUsd: convertEurToUsd(46),
        leadTimeDays: 3,
        notes: 'Cold-drawn 4140 & extruded 6061-T6',
      },
      industrialOem: {
        vendor: 'OnlineMetals / McMaster-Carr',
        sku: 'MCM-8920K-3M',
        unitCostUsd: 74,
        leadTimeDays: 2,
        notes: 'Precision-ground shafting stock',
      },
      estimatedHours: fabrication.machining.totalMachiningHours,
    });
  }

  // ============================================================================
  // 2. COTS ELECTRONICS & MECHATRONICS (when ROBOT or COMBINED)
  // ============================================================================
  if (includeRobot) {
    const rebarUsdSummary = getRebarH2BomSummary(powertrainMode);
    if (isRebarOrH2) {
      for (const item of rebarUsdSummary.items) {
        if (item.subsystem === 'FRAME_REBAR') continue; // Already rolled into raw stock above
        const isH2 = item.subsystem === 'H2_PEM_DROPIN';
        const partId =
          item.subsystem === 'MANIPULATOR_4DOF'
            ? 'RBT_4DOF_ARM'
            : item.subsystem === 'DRIVETRAIN_VESC'
              ? 'RBT_BLDC_DRIVE'
              : item.subsystem === 'COMPUTE_ROS2'
                ? 'RBT_ROS2_LIDAR'
                : item.subsystem === 'SAFETY_LOOP'
                  ? 'RBT_STM32_SAFETY'
                  : item.subsystem === 'BATTERY_BUFFER'
                    ? 'RBT_48V_BATTERY'
                    : 'RBT_H2_PEM_BAY';

        rawItems.push({
          id: `bom-cots-${item.sku.toLowerCase()}`,
          partId,
          linkedPartIds: [item.sku, partId],
          category: isH2 ? 'H2_DROPIN' : 'COTS_ELECTRONICS',
          name: item.name,
          spec: item.spec,
          qty: item.qty * unitQty,
          unit: 'kit',
          localOpenSource: {
            vendor: isH2 ? 'Horizon / Open-Source FC Co-op' : 'Flipsky / VESC / Open-Robotics Co-op',
            sku: item.sku,
            unitCostUsd: item.unitCostUsd,
            leadTimeDays: isH2 ? 10 : 5,
            notes: 'Community bulk-buy COTS pricing (matches $3,200 / $8,780 spec)',
          },
          industrialOem: {
            vendor: isH2 ? 'Ballard / Intelligent Energy OEM' : 'Maxon / ODrive Pro / Bosch Rexroth',
            sku: `OEM-${item.sku}`,
            unitCostUsd: Math.round(item.unitCostUsd * 1.48),
            leadTimeDays: isH2 ? 21 : 7,
            notes: 'CE/UL industrial certified OEM equivalent',
          },
          estimatedHours: isH2 ? 3.5 * unitQty : 2.0 * unitQty,
        });
      }
    } else {
      for (const cots of robotBom.cotsItems) {
        const localUsd = convertEurToUsd(cots.unitCostEur);
        const partId =
          cots.category === 'POWER_BMS'
            ? 'RBT_48V_BATTERY'
            : cots.category === 'ACTUATION'
              ? 'RBT_BLDC_DRIVE'
              : cots.category === 'SAFETY_PLC'
                ? 'RBT_STM32_SAFETY'
                : cots.category === 'SENSORS' || cots.category === 'COMPUTE'
                  ? 'RBT_ROS2_LIDAR'
                  : 'RBT_PAYLOAD_BAY';

        rawItems.push({
          id: `bom-cots-${cots.sku.toLowerCase()}`,
          partId,
          linkedPartIds: [cots.sku, partId],
          category: 'COTS_ELECTRONICS',
          name: cots.name,
          spec: cots.spec,
          qty: cots.totalQty,
          unit: 'ea',
          localOpenSource: {
            vendor: 'Open-Hardware Robotics Co-op',
            sku: cots.sku,
            unitCostUsd: localUsd,
            leadTimeDays: 5,
            notes: 'Community microfactory COTS sourcing',
          },
          industrialOem: {
            vendor: 'Mouser / AutomationDirect OEM',
            sku: `OEM-${cots.sku}`,
            unitCostUsd: Math.round(localUsd * 1.42),
            leadTimeDays: 3,
            notes: 'Next-day industrial distributor stock',
          },
          estimatedHours: +(1.5 * unitQty).toFixed(1),
        });
      }

      if (powertrainMode === 'H2_HYBRID') {
        const h2Items = rebarUsdSummary.items.filter((i) => i.subsystem === 'H2_PEM_DROPIN');
        for (const h2 of h2Items) {
          rawItems.push({
            id: `bom-h2-${h2.sku.toLowerCase()}`,
            partId: 'RBT_H2_PEM_BAY',
            linkedPartIds: [h2.sku, 'RBT_H2_PEM_BAY'],
            category: 'H2_DROPIN',
            name: h2.name,
            spec: h2.spec,
            qty: h2.qty * unitQty,
            unit: 'kit',
            localOpenSource: {
              vendor: 'Open H₂ Micro-Power Co-op',
              sku: h2.sku,
              unitCostUsd: h2.unitCostUsd,
              leadTimeDays: 10,
              notes: 'Drop-in 1.5 kW air-cooled PEM upgrade',
            },
            industrialOem: {
              vendor: 'Horizon / Ballard Industrial OEM',
              sku: `OEM-${h2.sku}`,
              unitCostUsd: Math.round(h2.unitCostUsd * 1.38),
              leadTimeDays: 21,
              notes: 'ISO-certified industrial fuel-cell module',
            },
            estimatedHours: 3.5 * unitQty,
          });
        }
      }
    }
  }

  // ============================================================================
  // 3. FASTENERS & HARDWARE SCHEDULE (Explicitly Required)
  // ============================================================================
  if (includeHouse) {
    rawItems.push(
      {
        id: 'bom-hw-wh-screws',
        partId: 'HOUSE_CASSETTE_FASTENERS',
        linkedPartIds: ['HOUSE_WALL_CASSETTE', 'HOUSE_FLOOR_CASSETTE'],
        category: 'FASTENERS_HARDWARE',
        name: 'Structural Timber Screws (5×80 mm CSK) & Sole-Plate Anchor Bolts (M12)',
        spec: `${cutList.bom.structuralScrewsCount} structural screws + ${cutList.bom.holdDownBrackets}× M12 anchor bolts @ 45 N·m`,
        qty: Math.max(1, Math.ceil(cutList.bom.structuralScrewsCount / 200)),
        unit: 'boxes (200 ct)',
        localOpenSource: {
          vendor: 'Local Fastener Supply',
          sku: 'FAS-TIM-5X80-M12',
          unitCostUsd: 26,
          leadTimeDays: 1,
          notes: 'Zinc-plated TX25 structural wood screws + wedge anchors',
        },
        industrialOem: {
          vendor: 'Rothoblaas / Simpson Strong-Tie',
          sku: 'RTH-HBS-5X80',
          unitCostUsd: 44,
          leadTimeDays: 3,
          notes: 'ETA-certified structural timber fasteners',
        },
        estimatedHours: 1.5,
      },
      {
        id: 'bom-hw-wh-airtight-insul',
        partId: 'HOUSE_AIRTIGHT_ENVELOPE',
        linkedPartIds: ['HOUSE_ROOF_CASSETTE', 'HOUSE_WALL_CASSETTE'],
        category: 'FASTENERS_HARDWARE',
        name: 'Mineral/Wood-Fiber Insulation Rolls + Airtight Vapor-Control Tape',
        spec: `${cutList.bom.insulationRollsCount} rolls (${cutList.bom.insulationVolumeM3} m³) + ${cutList.bom.airtightTapeLinearM} m tape`,
        qty: cutList.bom.insulationRollsCount,
        unit: 'rolls',
        localOpenSource: {
          vendor: 'Eco-Builders Co-op',
          sku: 'INS-WOOD-100',
          unitCostUsd: 38,
          leadTimeDays: 3,
          notes: 'Breathable wood-fiber / mineral wool cassette fill',
        },
        industrialOem: {
          vendor: 'STEICO / Pro Clima SIGA',
          sku: 'SIG-THERM-250',
          unitCostUsd: 56,
          leadTimeDays: 5,
          notes: 'Passive-house certified blower-door envelope system',
        },
        estimatedHours: 2.5,
      }
    );
  }

  if (includeRobot) {
    rawItems.push(
      {
        id: 'bom-hw-grade8-bolts',
        partId: 'HW_GRADE8_BOLTS',
        linkedPartIds: ['RBT_4DOF_ARM', 'RBT_CHASSIS_FRAME'],
        category: 'FASTENERS_HARDWARE',
        name: 'Grade 8 Hex Bolts & Heavy Hex Nuts (M10 / 3/8"-16 Structural)',
        spec: 'Chassis suspension mounts, quick-swap dock & actuator trunnions (28 N·m)',
        qty: 2 * unitQty,
        unit: 'packs (25 pc)',
        localOpenSource: {
          vendor: 'Local Bolt & Nut Co-op',
          sku: 'HW-GR8-M10-25',
          unitCostUsd: 18,
          leadTimeDays: 1,
          notes: 'Yellow-zinc Grade 8 / Class 10.9 structural hex hardware',
        },
        industrialOem: {
          vendor: 'McMaster-Carr',
          sku: 'MCM-91257A-GR8',
          unitCostUsd: 31,
          leadTimeDays: 2,
          notes: 'Lot-traceable SAE J429 Grade 8 fasteners',
        },
        estimatedHours: 0.4 * unitQty,
      },
      {
        id: 'bom-hw-clevis-pins',
        partId: 'HW_CLEVIS_PINS',
        linkedPartIds: ['RBT_4DOF_ARM'],
        category: 'FASTENERS_HARDWARE',
        name: 'Grade 8 Clevis Pins (Ø12 mm × 55 mm) & R-Clip Retainers',
        spec: '24V/48V linear actuator boom & forearm joint shear pins',
        qty: 6 * unitQty,
        unit: 'sets',
        localOpenSource: {
          vendor: 'Tractor & Farm Hardware',
          sku: 'HW-CLV-12X55',
          unitCostUsd: 4.5,
          leadTimeDays: 1,
          notes: 'Hardened alloy clevis pins + spring cotter clips',
        },
        industrialOem: {
          vendor: 'McMaster-Carr / Misumi',
          sku: 'MSM-CLVN-12',
          unitCostUsd: 9.2,
          leadTimeDays: 2,
          notes: 'Precision-ground h8 clevis pins',
        },
        estimatedHours: 0.25 * unitQty,
      },
      {
        id: 'bom-hw-nylock-nuts',
        partId: 'HW_NYLOCK_NUTS',
        linkedPartIds: ['RBT_WHEEL_HUB', 'RBT_CHASSIS_DECK'],
        category: 'FASTENERS_HARDWARE',
        name: 'M8 & M10 DIN 985 Nylock Locknuts + Loctite 243 Blue (50 ml)',
        spec: 'Vibration-proof axle hubs (28 N·m) & 18 mm birch sub-deck (18 N·m)',
        qty: 2 * unitQty,
        unit: 'kits',
        localOpenSource: {
          vendor: 'Local Hardware Store',
          sku: 'HW-NYL-M8M10-243',
          unitCostUsd: 16,
          leadTimeDays: 1,
          notes: 'DIN 985 Class 8 nylock assortment + medium-strength threadlocker',
        },
        industrialOem: {
          vendor: 'Fastenal / Henkel Loctite OEM',
          sku: 'HEN-243-NYL-PRO',
          unitCostUsd: 29,
          leadTimeDays: 2,
          notes: 'Genuine Henkel 243 + stainless A4-80 locknuts',
        },
        estimatedHours: 0.2 * unitQty,
      },
      {
        id: 'bom-hw-slew-bolts',
        partId: 'HW_SLEWING_RING_BOLTS',
        linkedPartIds: ['RBT_4DOF_ARM'],
        category: 'FASTENERS_HARDWARE',
        name: '150 mm Slewing-Ring M8×45 Socket Head Cap Screws (Class 12.9)',
        spec: '16× high-tensile M8 SHCS torqued to 35 N·m in star pattern',
        qty: 16 * unitQty,
        unit: 'bolts',
        localOpenSource: {
          vendor: 'Local Metric Fasteners',
          sku: 'HW-SHCS-M8X45-129',
          unitCostUsd: 0.85,
          leadTimeDays: 1,
          notes: 'DIN 912 Class 12.9 black-oxide socket head screws',
        },
        industrialOem: {
          vendor: 'Misumi / Würth Industrial',
          sku: 'WUR-0084-8X45',
          unitCostUsd: 1.65,
          leadTimeDays: 2,
          notes: 'Geomet corrosion-resistant Class 12.9 turret bolts',
        },
        estimatedHours: 0.3 * unitQty,
      },
      {
        id: 'bom-hw-8awg-wire',
        partId: 'HW_8AWG_HARNESS',
        linkedPartIds: ['RBT_48V_BATTERY', 'RBT_STM32_SAFETY'],
        category: 'FASTENERS_HARDWARE',
        name: '8 AWG High-Flex Silicone Wire (Red/Black) + XT90-S / Anderson SB50',
        spec: '48V 100A main bus, pre-charge 50 Ω 25W resistor & VESC power drops',
        qty: 6 * unitQty,
        unit: 'meters',
        localOpenSource: {
          vendor: 'RC & EV Wiring Supply',
          sku: 'WIR-8AWG-SIL',
          unitCostUsd: 4.8,
          leadTimeDays: 2,
          notes: '200°C tinned-copper 1650-strand flexible silicone wire',
        },
        industrialOem: {
          vendor: 'TE Connectivity / Alpha Wire',
          sku: 'ALP-8AWG-HV48',
          unitCostUsd: 8.5,
          leadTimeDays: 3,
          notes: 'UL 3239 flame-retardant cross-linked EV cable',
        },
        estimatedHours: 0.75 * unitQty,
      },
      {
        id: 'bom-hw-fuses-anl',
        partId: 'HW_ANL_MIDI_FUSES',
        linkedPartIds: ['RBT_STM32_SAFETY', 'RBT_48V_BATTERY'],
        category: 'FASTENERS_HARDWARE',
        name: 'ANL 100A Main Bus Fuse & MIDI 40A Drive/Arm Branch Fuses + Holders',
        spec: '58V DC-rated semiconductor/EV overcurrent protection',
        qty: 3 * unitQty,
        unit: 'sets',
        localOpenSource: {
          vendor: 'Marine & Solar DC Supply',
          sku: 'FUS-ANL100-MIDI40',
          unitCostUsd: 11,
          leadTimeDays: 2,
          notes: 'Blue Sea / Bussmann-compatible 58V DC fuse blocks',
        },
        industrialOem: {
          vendor: 'Littelfuse / Eaton Bussmann',
          sku: 'LTF-CNN100-MIDI',
          unitCostUsd: 21,
          leadTimeDays: 2,
          notes: 'ISO 8820-5 automotive/EV certified 58V DC fuses',
        },
        estimatedHours: 0.25 * unitQty,
      }
    );
  }

  // ============================================================================
  // 4. CONSUMABLES (CNC Router Bits, Collets, MIG Wire, Shielding Gas, Coolant, Laser Optics)
  // ============================================================================
  rawItems.push(
    {
      id: 'bom-cons-er32-bits',
      partId: 'CONS_ER32_ROUTER_BITS',
      linkedPartIds: cutList.sheets.slice(0, 4).map((s) => s.sheetCode),
      category: 'CONSUMABLES',
      name: 'ER32 Precision Collets (1/2", 12 mm, 6 mm) & 9.5/12.5 mm Compression Bits',
      spec: 'Solid-carbide 2-flute compression spirals for 18 mm Skylark sheets',
      qty: Math.max(2, Math.ceil(cutList.totalSheets / 18)),
      unit: 'sets',
      localOpenSource: {
        vendor: 'Local Tooling / Sienci / Carbide Co-op',
        sku: 'CNC-ER32-COMP125',
        unitCostUsd: 48,
        leadTimeDays: 2,
        notes: 'Balanced ER32 collet + solid carbide compression bit pair',
      },
      industrialOem: {
        vendor: 'Amana Tool / Onsrud Industrial',
        sku: 'ONS-60-125MW',
        unitCostUsd: 96,
        leadTimeDays: 2,
        notes: 'Ultra-low runout (< 0.005 mm) coated production spirals',
      },
      estimatedHours: 0.2,
    },
    {
      id: 'bom-cons-mig-wire',
      partId: 'CONS_ER70S6_WIRE',
      linkedPartIds: fabrication.welding.weldments.map((w) => w.weldmentCode),
      category: 'CONSUMABLES',
      name: 'ER70S-6 0.8 mm Copper-Coated MIG Wire (15 kg Spool)',
      spec: `${fabrication.welding.migWireKg} kg estimated seam consumption (AWS A5.18)`,
      qty: Math.max(1, Math.ceil(fabrication.welding.migWireKg / 15)),
      unit: 'spools (15 kg)',
      localOpenSource: {
        vendor: 'Local Welding Supply',
        sku: 'WLD-ER70S6-15KG',
        unitCostUsd: 42,
        leadTimeDays: 1,
        notes: 'Clean low-spatter structural mild steel & A706 wire',
      },
      industrialOem: {
        vendor: 'Lincoln Electric / ESAB',
        sku: 'LIN-L56-08-15KG',
        unitCostUsd: 68,
        leadTimeDays: 2,
        notes: 'SuperArc L-56 precision layer-wound industrial spool',
      },
      estimatedHours: 0.1,
    },
    {
      id: 'bom-cons-ar-co2-gas',
      partId: 'CONS_AR_CO2_GAS',
      linkedPartIds: fabrication.welding.weldments.map((w) => w.weldmentCode),
      category: 'CONSUMABLES',
      name: 'Argon / CO₂ (82/18) Shielding Gas 50L Cylinder Refill',
      spec: `${fabrication.welding.shieldingGasLiters} L total @ 15 L/min`,
      qty: fabrication.welding.shieldingGasCylinders50L,
      unit: 'cylinders',
      localOpenSource: {
        vendor: 'Regional Welding Gas Depot',
        sku: 'GAS-AR82CO18-50L',
        unitCostUsd: convertEurToUsd(65),
        leadTimeDays: 1,
        notes: 'Cylinder exchange refill (9,500 L @ 200 bar)',
      },
      industrialOem: {
        vendor: 'Air Liquide / Linde Industrial',
        sku: 'LIN-ARCAL-MAG',
        unitCostUsd: 98,
        leadTimeDays: 2,
        notes: 'Certified ultra-low moisture shielding blend',
      },
      estimatedHours: 0.1,
    },
    {
      id: 'bom-cons-coolant-laser',
      partId: 'CONS_COOLANT_NOZZLES',
      linkedPartIds: ['MACH_BAR_3M', 'LASER_STEEL_4MM'],
      category: 'CONSUMABLES',
      name: 'Semi-Synthetic Flood Coolant (5 L) & Fiber Laser Nozzles / Lenses',
      spec: 'CNC Mill/Lathe 8% coolant emulsion + Ø1.5 mm double-layer O₂ laser nozzles',
      qty: 1,
      unit: 'kit',
      localOpenSource: {
        vendor: 'Makerspace Consumables Co-op',
        sku: 'CONS-COOL-NOZ-KIT',
        unitCostUsd: 62,
        leadTimeDays: 2,
        notes: '5 L coolant concentrate + 10 copper nozzles + 2 quartz windows',
      },
      industrialOem: {
        vendor: 'Blaser Swisslube / Precitec OEM',
        sku: 'BLS-PRE-KIT',
        unitCostUsd: 118,
        leadTimeDays: 3,
        notes: 'OEM optical quartz lenses & Swisslube coolant',
      },
      estimatedHours: 0.1,
    }
  );

  const items = rawItems.map((r) => makeItem(r, sourcingTier, currency));

  const categoryTotalsUsd: Record<MasterBomCategory, number> = {
    RAW_STOCK: 0,
    COTS_ELECTRONICS: 0,
    FASTENERS_HARDWARE: 0,
    CONSUMABLES: 0,
    H2_DROPIN: 0,
  };

  let totalLocalOpenSourceUsd = 0;
  let totalIndustrialOemUsd = 0;
  let activeTotalUsd = 0;

  for (const item of items) {
    categoryTotalsUsd[item.category] = +(
      categoryTotalsUsd[item.category] + item.activeLineTotalUsd
    ).toFixed(2);
    totalLocalOpenSourceUsd += item.localOpenSource.unitCostUsd * item.qty;
    totalIndustrialOemUsd += item.industrialOem.unitCostUsd * item.qty;
    activeTotalUsd += item.activeLineTotalUsd;
  }

  totalLocalOpenSourceUsd = +totalLocalOpenSourceUsd.toFixed(2);
  totalIndustrialOemUsd = +totalIndustrialOemUsd.toFixed(2);
  activeTotalUsd = +activeTotalUsd.toFixed(2);

  const woodCncHours = +cutList.bom.totalCncHours.toFixed(1);
  const laserHours = +fabrication.laser.totalLaserHours.toFixed(1);
  const weldingHours = +fabrication.welding.totalWeldingHours.toFixed(1);
  const machiningHours = +fabrication.machining.totalMachiningHours.toFixed(1);
  const assemblyHours = includeRobot ? +(6.5 * unitQty).toFixed(1) : 0;
  const raisingHours = includeHouse
    ? +Math.max(4.0, community.buildings.length * 6.5).toFixed(1)
    : 0;
  const commissioningHours = +(
    (includeRobot ? 3.0 * unitQty : 0) + (includeHouse ? 1.5 : 0)
  ).toFixed(1);

  const estimatedBuildHours = +(
    woodCncHours +
    laserHours +
    weldingHours +
    machiningHours +
    assemblyHours +
    raisingHours +
    commissioningHours
  ).toFixed(1);

  return {
    scope: input.scope,
    currency,
    sourcingTier,
    powertrainMode,
    wikihouseLabel: includeHouse ? community.name : 'Excluded (Robot Scope)',
    robotLabel: includeRobot
      ? `${unitQty}× ${rbtDesign.code} · ${robotBom.robotLabel}`
      : 'Excluded (House Scope)',
    items,
    categoryTotalsUsd,
    totalLocalOpenSourceUsd,
    totalIndustrialOemUsd,
    activeTotalUsd,
    activeTotalEur: convertUsdToEur(activeTotalUsd),
    savingsVsOemUsd: +Math.max(0, totalIndustrialOemUsd - totalLocalOpenSourceUsd).toFixed(2),
    formattedActiveTotal: formatFromUsd(activeTotalUsd, currency),
    formattedLocalTotal: formatFromUsd(totalLocalOpenSourceUsd, currency),
    formattedIndustrialTotal: formatFromUsd(totalIndustrialOemUsd, currency),
    estimatedBuildHours,
    hoursByDiscipline: {
      woodCnc: woodCncHours,
      laser: laserHours,
      welding: weldingHours,
      machining: machiningHours,
      assembly: assemblyHours,
      raising: raisingHours,
      commissioning: commissioningHours,
    },
  };
}
