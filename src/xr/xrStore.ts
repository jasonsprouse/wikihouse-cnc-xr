import { createXRStore } from '@react-three/xr';

/**
 * External @react-three/xr v6 store instantiated outside React components
 * to avoid per-frame React reconciliation overhead across Quest, Vision Pro, and PCVR.
 */
export const xrStore = createXRStore({
  emulate: false,
});

export type XrStationAnchor = 'OPERATOR' | 'VACUUM' | 'SPOILBOARD' | 'OVERVIEW';

export const XR_STATION_ANCHORS: Record<
  XrStationAnchor,
  { label: string; originPos: [number, number, number]; cameraPos: [number, number, number]; target: [number, number, number] }
> = {
  OPERATOR: {
    label: 'Operator Pendant',
    originPos: [-2.1, 0, 1.85],
    cameraPos: [-2.1, 1.75, 2.3],
    target: [0, 0.92, 0],
  },
  VACUUM: {
    label: 'Vacuum & Tool Crib',
    originPos: [-2.25, 0, -0.4],
    cameraPos: [-2.75, 1.55, -0.5],
    target: [-1.1, 0.85, -0.4],
  },
  SPOILBOARD: {
    label: 'Bed & Caliper QA',
    originPos: [0, 0, 1.6],
    cameraPos: [0.1, 2.25, 1.55],
    target: [0, 0.85, 0],
  },
  OVERVIEW: {
    label: 'Microfactory Bay',
    originPos: [2.8, 0, 2.6],
    cameraPos: [3.2, 2.65, 3.0],
    target: [0, 0.9, 0],
  },
};
