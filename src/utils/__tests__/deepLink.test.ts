import { describe, expect, it } from 'vitest';
import { applyDeepLinkFromSearch, parseDeepLinkParams } from '../deepLink';
import { useAppStore } from '../../state/useAppStore';

describe('URL Deep-Link Routing', () => {
  it('parses valid query parameters and ignores unknown values', () => {
    const parsed = parseDeepLinkParams(
      '?tab=DIAGRAMS&diagram=H2_PEM_POWERTRAIN&house=WH_COURTYARD_L&robot=RBT_REBAR_H2_ARM&powertrain=BATTERY_ONLY&bay=INVALID'
    );
    expect(parsed.tab).toBe('DIAGRAMS');
    expect(parsed.diagram).toBe('H2_PEM_POWERTRAIN');
    expect(parsed.house).toBe('WH_COURTYARD_L');
    expect(parsed.robot).toBe('RBT_REBAR_H2_ARM');
    expect(parsed.powertrain).toBe('BATTERY_ONLY');
    expect(parsed.bay).toBeUndefined();
  });

  it('opens Bay 8 Rebar/H2 VR certification in Battery-Only mode directly from URL', () => {
    applyDeepLinkFromSearch(
      '?tab=XR_CNC_LAB&bay=REBAR_H2_ARM&robot=RBT_REBAR_H2_ARM&powertrain=BATTERY_ONLY'
    );
    const s = useAppStore.getState();
    expect(s.activeTab).toBe('XR_CNC_LAB');
    expect(s.activeCertBay).toBe('REBAR_H2_ARM');
    expect(s.activeRobotDesignId).toBe('RBT_REBAR_H2_ARM');
    expect(s.rebarH2ArmCert.powertrainMode).toBe('BATTERY_ONLY');
  });

  it('switches to specific component diagram and H2-Hybrid mode from URL', () => {
    applyDeepLinkFromSearch('?diagram=SAFETY_LOOP_STM32&powertrain=H2_HYBRID');
    const s = useAppStore.getState();
    expect(s.activeTab).toBe('DIAGRAMS');
    expect(s.activeDiagramId).toBe('SAFETY_LOOP_STM32');
    expect(s.rebarH2ArmCert.powertrainMode).toBe('H2_HYBRID');
  });

  it('selects WikiHouse design and Cut-List discipline from URL', () => {
    applyDeepLinkFromSearch('?tab=CUTLIST&house=WH_MICRO_STUDIO_XXXS&discipline=ROBOT_COTS');
    const s = useAppStore.getState();
    expect(s.activeTab).toBe('CUTLIST');
    expect(s.activeWikihouseDesignId).toBe('WH_MICRO_STUDIO_XXXS');
    expect(s.activeCutListDiscipline).toBe('ROBOT_COTS');
  });

  it('opens per-project Certification State-Change Diagram directly from URL', () => {
    applyDeepLinkFromSearch('?circuit=ROBOT&view=STATE_MACHINE&robot=RBT_REBAR_H2_ARM');
    const s = useAppStore.getState();
    expect(s.activeCircuitScope).toBe('ROBOT');
    expect(s.circuitViewMode).toBe('STATE_MACHINE');
    expect(s.showCircuitOverlay).toBe(true);
    expect(s.activeRobotDesignId).toBe('RBT_REBAR_H2_ARM');
  });
});
