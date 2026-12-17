import { OPERATIONAL_DIAGRAMS, type OperationalDiagramId } from '../domain/diagrams/componentDiagrams';
import type { FabricationBayId } from '../domain/makerspace/types';
import { ROBOT_DESIGNS } from '../domain/robotics/robotCatalog';
import type { PowertrainMode, RobotDesignId } from '../domain/robotics/types';
import { WIKIHOUSE_DESIGNS, type WikiHouseDesignId } from '../domain/skylark/presets';
import {
  getApplicationTrackById,
  type CertificationBayId,
  type SectionId,
} from '../domain/tracks/trackRegistry';
import {
  useAppStore,
  type CircuitViewMode,
  type CutListDiscipline,
  type ProjectCircuitScope,
  type WorkspaceTab,
} from '../state/useAppStore';

const VALID_TABS = new Set<WorkspaceTab>([
  'COMMUNITY',
  'ROBOT_DESIGN',
  'MAKERSPACE',
  'CUTLIST',
  'DIAGRAMS',
  'XR_CNC_LAB',
  'CERTIFICATE',
  'DOCS',
]);

const VALID_BAYS = new Set<CertificationBayId>([
  'ZONING_SAFETY',
  'WOOD_CNC',
  'WELDING',
  'LASER',
  'MACHINING',
  'ROBOT_ASSEMBLY',
  'ROBOT_TESTING',
  'REBAR_H2_ARM',
  'HOUSE_RAISING',
]);

const VALID_SECTIONS = new Set<SectionId>(['MACHINES', 'HOUSES', 'ROBOTS']);

const VALID_POWERTRAINS = new Set<PowertrainMode>(['BATTERY_ONLY', 'H2_HYBRID']);

const VALID_DISCIPLINES = new Set<CutListDiscipline>([
  'WOOD_CNC',
  'LASER',
  'WELDING',
  'MACHINING',
  'ROBOT_COTS',
]);

const VALID_HOUSES = new Set<WikiHouseDesignId>(WIKIHOUSE_DESIGNS.map((d) => d.id));
const VALID_ROBOTS = new Set<RobotDesignId>(ROBOT_DESIGNS.map((d) => d.id));
const VALID_DIAGRAMS = new Set<OperationalDiagramId>(OPERATIONAL_DIAGRAMS.map((d) => d.id));
const VALID_CIRCUITS = new Set<ProjectCircuitScope>(['WIKIHOUSE', 'ROBOT', 'COMBINED']);
const VALID_CIRCUIT_VIEWS = new Set<CircuitViewMode>(['CIRCUIT', 'STATE_MACHINE']);

export interface ParsedDeepLink {
  tab?: WorkspaceTab;
  bay?: CertificationBayId;
  section?: SectionId;
  track?: string;
  house?: WikiHouseDesignId;
  robot?: RobotDesignId;
  powertrain?: PowertrainMode;
  diagram?: OperationalDiagramId;
  discipline?: CutListDiscipline;
  circuit?: ProjectCircuitScope;
  view?: CircuitViewMode;
}

export function parseDeepLinkParams(search: string): ParsedDeepLink {
  const params = new URLSearchParams(search);
  const result: ParsedDeepLink = {};

  const tabRaw = params.get('tab')?.toUpperCase() as WorkspaceTab | undefined;
  if (tabRaw && VALID_TABS.has(tabRaw)) {
    result.tab = tabRaw;
  }

  const bayRaw = params.get('bay')?.toUpperCase() as CertificationBayId | undefined;
  if (bayRaw && VALID_BAYS.has(bayRaw)) {
    result.bay = bayRaw;
  }

  const sectionRaw = params.get('section')?.toUpperCase() as SectionId | undefined;
  if (sectionRaw && VALID_SECTIONS.has(sectionRaw)) {
    result.section = sectionRaw;
  }

  const trackRaw = params.get('track')?.toUpperCase();
  if (trackRaw && getApplicationTrackById(trackRaw)) {
    result.track = trackRaw;
  }

  const houseRaw = params.get('house')?.toUpperCase() as WikiHouseDesignId | undefined;
  if (houseRaw && VALID_HOUSES.has(houseRaw)) {
    result.house = houseRaw;
  }

  const robotRaw = params.get('robot')?.toUpperCase() as RobotDesignId | undefined;
  if (robotRaw && VALID_ROBOTS.has(robotRaw)) {
    result.robot = robotRaw;
  }

  const powertrainRaw = params.get('powertrain')?.toUpperCase() as PowertrainMode | undefined;
  if (powertrainRaw && VALID_POWERTRAINS.has(powertrainRaw)) {
    result.powertrain = powertrainRaw;
  }

  const diagramRaw = params.get('diagram')?.toUpperCase() as OperationalDiagramId | undefined;
  if (diagramRaw && VALID_DIAGRAMS.has(diagramRaw)) {
    result.diagram = diagramRaw;
  }

  const disciplineRaw = params.get('discipline')?.toUpperCase() as CutListDiscipline | undefined;
  if (disciplineRaw && VALID_DISCIPLINES.has(disciplineRaw)) {
    result.discipline = disciplineRaw;
  }

  const circuitRaw = params.get('circuit')?.toUpperCase() as ProjectCircuitScope | undefined;
  if (circuitRaw && VALID_CIRCUITS.has(circuitRaw)) {
    result.circuit = circuitRaw;
  }

  const viewRaw = params.get('view')?.toUpperCase() as CircuitViewMode | undefined;
  if (viewRaw && VALID_CIRCUIT_VIEWS.has(viewRaw)) {
    result.view = viewRaw;
  }

  return result;
}

export function applyDeepLinkFromSearch(search: string): ParsedDeepLink {
  const parsed = parseDeepLinkParams(search);
  const state = useAppStore.getState();

  if (parsed.section) {
    state.setActiveSection(parsed.section);
  }
  if (parsed.track) {
    state.setActiveTrackId(parsed.track);
    const trackSpec = getApplicationTrackById(parsed.track);
    if (trackSpec && trackSpec.section !== 'FUTURE' && !parsed.section) {
      state.setActiveSection(trackSpec.section);
    }
  }
  if (parsed.house) {
    state.selectWikihouseDesign(parsed.house);
  }
  if (parsed.robot) {
    state.selectRobotDesign(parsed.robot);
  }
  if (parsed.powertrain) {
    state.setRebarH2PowertrainMode(parsed.powertrain);
  }
  if (parsed.diagram) {
    state.setActiveDiagramId(parsed.diagram);
  }
  if (parsed.discipline) {
    state.setActiveCutListDiscipline(parsed.discipline);
  }
  if (parsed.view) {
    state.setCircuitViewMode(parsed.view);
  }
  if (parsed.circuit) {
    state.setActiveCircuitScope(parsed.circuit);
    state.setShowCircuitOverlay(true);
  } else if (parsed.view) {
    state.setShowCircuitOverlay(true);
  }

  if (parsed.bay === 'HOUSE_RAISING') {
    state.openCertificationStationInXrLab('HOUSE_RAISING');
  } else if (parsed.bay) {
    state.openBayInXrLab(parsed.bay as FabricationBayId);
  } else if (parsed.tab) {
    state.setActiveTab(parsed.tab);
  } else if (parsed.diagram) {
    state.setActiveTab('DIAGRAMS');
  } else if (parsed.discipline) {
    state.setActiveTab('CUTLIST');
  }

  return parsed;
}
