import type { Catalog } from "@lol/domain";
import type { GameDataRepository } from "@lol/ports";
import type { DataDragonCache } from "./cache.js";
import { fetchGameDataJson, fetchLatestVersion, type FetchJson } from "./client.js";
import { isValidGameDataJson, parseCatalog } from "./parse.js";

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
          const data = await fetchGameDataJson(version, kind, this.fetchJson);
          if (isValidGameDataJson(data)) await this.cache.write(version, kind, data);
        }
      }
    } catch {
      // Offline or bad payload: keep whatever is already cached, never throw.
    }
  }

  async getCatalog(): Promise<{ catalog: Catalog; version: string } | null> {
    // Walk newest→oldest so a partial or corrupt newer version falls back
    // to the newest complete cached version.
    for (const version of await this.cache.cachedVersions()) {
      const [championJson, itemJson] = await Promise.all([
        this.cache.read(version, "champion"),
        this.cache.read(version, "item"),
      ]);
      if (championJson === null || itemJson === null) continue;
      try {
        return { catalog: parseCatalog(championJson, itemJson), version };
      } catch {
        // Corrupt cached payload: try the next older version.
      }
    }
    return null;
  }
}
