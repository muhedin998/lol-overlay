// Last-resort guard only: the service threads the cached catalog version
// through OverlayState.ddragonVersion; this is used when no catalog has
// been fetched yet (offline first launch).
export const FALLBACK_DDRAGON_VERSION = "14.24.1";

export function resolveDdragonVersion(version: string | null): string {
  return version ?? FALLBACK_DDRAGON_VERSION;
}
