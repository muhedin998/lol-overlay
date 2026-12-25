import type { Catalog } from "@lol/domain";
import type { GameDataRepository } from "@lol/ports";
import type { DataDragonCache } from "./cache.js";
import { fetchGameDataJson, fetchLatestVersion, type FetchJson } from "./client.js";
import { parseCatalog } from "./parse.js";

export class DataDragonRepository implements GameDataRepository {
  constructor(
    private readonly cache: DataDragonCache,
    private readonly fetchJson: FetchJson,
  ) {}

  async ensureLatest(): Promise<void> {
    try {
      const version = await fetchLatestVersion(this.fetchJson);
      for (const kind of ["champion", "item"] as const) {
        if ((await this.cache.read(version, kind)) === null) {
          await this.cache.write(version, kind, await fetchGameDataJson(version, kind, this.fetchJson));
        }
      }
    } catch {
      // Offline or bad payload: keep whatever is already cached, never throw.
    }
  }

  async getCatalog(): Promise<Catalog | null> {
    const version = await this.cache.latestCachedVersion();
    if (version === null) return null;
    const [championJson, itemJson] = await Promise.all([
      this.cache.read(version, "champion"),
      this.cache.read(version, "item"),
    ]);
    if (championJson === null || itemJson === null) return null;
    try {
      return parseCatalog(championJson, itemJson);
    } catch {
      return null; // Corrupt cached payload: treat as no catalog.
    }
  }
}
