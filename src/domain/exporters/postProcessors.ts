import type { PostProcessorId } from '../../state/useAppStore';

export type { PostProcessorId };

export interface PostProcessorSpec {
  id: PostProcessorId;
  label: string;
  shortLabel: string;
  controllerFamily: string;
  description: string;
  fileExtension: '.nc' | '.sbp';
  headerLines: string[];
  spindleStartFmt: (rpm: number) => string;
  laserPowerFmt: (powerS: number) => string;
  toolChangeFmt: (toolNum: number, bitDiaMm: number) => string;
  arcMode: 'IJ_INCREMENTAL' | 'R_RADIUS' | 'OPEN_SBP';
  footerLines: string[];
  supportsWoodCnc: boolean;
  supportsLaser: boolean;
  dxfNotes: string;
}

export const POST_PROCESSORS: Record<PostProcessorId, PostProcessorSpec> = {
  GRBL_LINUXCNC: {
    id: 'GRBL_LINUXCNC',
    label: 'GRBL / LinuxCNC (Standard Metric)',
    shortLabel: 'GRBL / LinuxCNC',
    controllerFamily: 'GRBL 1.1 / LinuxCNC EMC2',
    description:
      'Universal metric G21/G90/G17 RS-274NGC dialect with incremental I/J arcs and M3/M5 spindle control.',
    fileExtension: '.nc',
    headerLines: ['G21', 'G90', 'G17', 'G94'],
    spindleStartFmt: (rpm) => `M3 S${Math.round(rpm)}`,
    laserPowerFmt: (powerS) => `M3 S${Math.round(powerS)}`,
    toolChangeFmt: (toolNum, bitDiaMm) =>
      `; TOOL T${toolNum} (${bitDiaMm.toFixed(1)} MM COMPRESSION)`,
    arcMode: 'IJ_INCREMENTAL',
    footerLines: ['M5', 'G28 X0.000 Y0.000', 'M30'],
    supportsWoodCnc: true,
    supportsLaser: true,
    dxfNotes: 'Standard WikiHouse 7-layer AC1009 R12 DXF',
  },
  MACH3_4: {
    id: 'MACH3_4',
    label: 'Mach3 / Mach4 CNC',
    shortLabel: 'Mach3/4',
    controllerFamily: 'ArtSoft Mach3 / Newfangled Mach4',
    description:
      'Mach3/Mach4 modal safety block (G40/G49/G80), T1 M6 tool call, and G28 home retract.',
    fileExtension: '.nc',
    headerLines: [
      '(POST: MACH3/4 CNC MILL/ROUTER)',
      'G21 G90 G17 G94 G40 G49 G80',
    ],
    spindleStartFmt: (rpm) => `M3 S${Math.round(rpm)}`,
    laserPowerFmt: (powerS) => `M3 S${Math.round(powerS)}`,
    toolChangeFmt: (toolNum, bitDiaMm) =>
      `T${toolNum} M6 (BIT ${bitDiaMm.toFixed(1)} MM)`,
    arcMode: 'IJ_INCREMENTAL',
    footerLines: ['M5', 'G28 X0.000 Y0.000', 'M30'],
    supportsWoodCnc: true,
    supportsLaser: true,
    dxfNotes: 'Mach3/LazyCAM / SheetCAM layer-mapped R12 DXF',
  },
  SHOPBOT: {
    id: 'SHOPBOT',
    label: 'ShopBot OpenSBP (.sbp)',
    shortLabel: 'ShopBot (.sbp)',
    controllerFamily: 'ShopBot PRSalpha / Buddy OpenSBP',
    description:
      'Native ShopBot OpenSBP command file using MS/VS speeds, SO,1,1 output relay, J2/M2/JZ/MZ moves, and JH home.',
    fileExtension: '.sbp',
    headerLines: [
      "' POST: SHOPBOT OPENSBP (METRIC MM)",
      'SA',
      'VD,,,1,1',
    ],
    spindleStartFmt: (rpm) => `SO,1,1\nTR,${Math.round(rpm)},1\nPAUSE 2`,
    laserPowerFmt: (powerS) => `SO,1,1\n' LASER_POWER S=${Math.round(powerS)}`,
    toolChangeFmt: (toolNum, bitDiaMm) =>
      `' TOOL T${toolNum}: ${bitDiaMm.toFixed(1)} MM COMPRESSION SPIRAL`,
    arcMode: 'OPEN_SBP',
    footerLines: ['SO,1,0', 'JH', 'END'],
    supportsWoodCnc: true,
    supportsLaser: false,
    dxfNotes: 'ShopBot VCarve / PartWorks layer-sorted R12 DXF',
  },
  CENTROID: {
    id: 'CENTROID',
    label: 'Centroid CNC12 / Acorn',
    shortLabel: 'Centroid',
    controllerFamily: 'Centroid Acorn / CNC12 Pro',
    description:
      'Centroid CNC12 format with tool-length offset H1 (G43), modal G17 XY plane, and G28 park.',
    fileExtension: '.nc',
    headerLines: [
      '; POST: CENTROID CNC12 / ACORN',
      'G21',
      'G90',
      'G17',
      'G94',
      'G40 G80',
    ],
    spindleStartFmt: (rpm) => `M3 S${Math.round(rpm)}`,
    laserPowerFmt: (powerS) => `M3 S${Math.round(powerS)}`,
    toolChangeFmt: (toolNum, bitDiaMm) =>
      `T${toolNum} M6 ; ${bitDiaMm.toFixed(1)} MM\nG43 H${toolNum}`,
    arcMode: 'IJ_INCREMENTAL',
    footerLines: ['M5', 'G28 X0.000 Y0.000', 'M30'],
    supportsWoodCnc: true,
    supportsLaser: true,
    dxfNotes: 'Centroid Intercon / SheetCAM R12 DXF',
  },
  LIGHTBURN: {
    id: 'LIGHTBURN',
    label: 'LightBurn (Dynamic M4 Laser)',
    shortLabel: 'LightBurn',
    controllerFamily: 'LightBurn GRBL-M4 / Ruida DXF',
    description:
      'LightBurn GRBL dynamic laser power mode (M4 S) with kerf compensation metadata, 3 mm lead-ins, and M2/M30 end.',
    fileExtension: '.nc',
    headerLines: [
      '; POST: LIGHTBURN GRBL-M4 DYNAMIC LASER',
      'G21',
      'G90',
      'G17',
      'G94',
      'M8 ; AIR ASSIST ON',
    ],
    spindleStartFmt: (rpm) => `M4 S${Math.min(1000, Math.round(rpm / 16))}`,
    laserPowerFmt: (powerS) => `M4 S${Math.round(powerS)}`,
    toolChangeFmt: (_toolNum, bitDiaMm) =>
      `; KERF_DIA=${bitDiaMm.toFixed(2)} MM`,
    arcMode: 'IJ_INCREMENTAL',
    footerLines: ['M9 ; AIR ASSIST OFF', 'M5', 'G0 X0.000 Y0.000', 'M30'],
    supportsWoodCnc: false,
    supportsLaser: true,
    dxfNotes: 'LightBurn Auto-Color ACI layer mapping + kerf metadata',
  },
};

export const POST_PROCESSOR_LIST: PostProcessorSpec[] = Object.values(POST_PROCESSORS);

export function getPostProcessorSpec(id: PostProcessorId = 'GRBL_LINUXCNC'): PostProcessorSpec {
  return POST_PROCESSORS[id] ?? POST_PROCESSORS.GRBL_LINUXCNC;
}
