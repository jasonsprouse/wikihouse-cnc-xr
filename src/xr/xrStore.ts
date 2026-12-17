import { createXRStore } from '@react-three/xr';

/**
 * External @react-three/xr v6 store instantiated outside React components
 * to avoid per-frame React reconciliation overhead across Quest, Vision Pro, and PCVR.
 * `emulate: false` ensures @iwer/devui / synthetic-environment chunks stay unloaded at startup.
 */
export const xrStore = createXRStore({
  emulate: false,
});

let emulatorEnabled = false;
let emulatorInitPromise: Promise<boolean> | null = null;

export function isWebXrEmulatorEnabled(): boolean {
  return emulatorEnabled;
}

/**
 * Opt-in async initializer for the WebXR Meta Quest 3 emulator (`@iwer/devui`).
 * Dynamically loads the emulator only when explicitly requested by the user.
 */
export async function enableWebXrEmulator(): Promise<boolean> {
  if (emulatorEnabled) return true;
  if (emulatorInitPromise) return emulatorInitPromise;
  if (typeof window === 'undefined') return false;

  emulatorInitPromise = (async () => {
    try {
      const { createXRStore: createEmulatedXRStore } = await import('@react-three/xr');
      const emulatedStore = createEmulatedXRStore({
        emulate: {
          type: 'metaQuest3',
          inject: true,
          syntheticEnvironment: false,
        },
      });

      const deadline = Date.now() + 3000;
      while (!emulatedStore.getState().emulator && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 40));
      }

      const device = emulatedStore.getState().emulator;
      if (device) {
        xrStore.setState({ emulator: device });
        emulatorEnabled = true;
        return true;
      }

      const hasNativeXr = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false);
      if (hasNativeXr) {
        emulatorEnabled = true;
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      emulatorInitPromise = null;
    }
  })();

  return emulatorInitPromise;
}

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
