// Fallback: the app service has no cached-version accessor yet, so
// OverlayState.ddragonVersion is always null; icons use this until then.
export const FALLBACK_DDRAGON_VERSION = "14.24.1";

export function resolveDdragonVersion(version: string | null): string {
  return version ?? FALLBACK_DDRAGON_VERSION;
}
