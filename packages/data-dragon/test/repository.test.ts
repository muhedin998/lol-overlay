import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { DataDragonCache } from "../src/cache.js";
import type { FetchJson } from "../src/client.js";
import { DataDragonRepository } from "../src/repository.js";

const championJson = {
  data: {
    Ahri: {
      id: "Ahri",
      name: "Ahri",
      tags: ["Mage"],
      stats: { attackdamage: 60, armor: 21, spellblock: 30, hp: 582 },
    },
  },
};
const itemJson = {
  data: {
    "1001": {
      id: "1001",
      name: "B.F. Sword",
      gold: { total: 1100 },
      stats: { AttackDamage: 15 },
      tags: ["Damage"],
    },
  },
};

function fakeFetchJson(versions: string[]): FetchJson {
  return vi.fn(async (url: string) => {
    if (url.endsWith("/api/versions.json")) return versions;
    if (url.includes("/champion.json")) return championJson;
    if (url.includes("/item.json")) return itemJson;
    throw new Error(`unexpected URL: ${url}`);
  });
}

describe("DataDragonRepository", () => {
  it("cold cache + network OK downloads, caches, and getCatalog parses", async () => {
    const root = await mkdtemp(join(tmpdir(), "ddragon-repo-"));
    const repo = new DataDragonRepository(new DataDragonCache(root), fakeFetchJson(["15.1.1"]));
    await repo.ensureLatest();
    const catalog = await repo.getCatalog();
    expect(catalog?.version).toBe("15.1.1");
    expect(catalog?.catalog.champions.get("Ahri")?.name).toBe("Ahri");
    expect(catalog?.catalog.items.get(1001)?.goldTotal).toBe(1100);
    // Second getCatalog is served from the same cache without new fetches beyond ensureLatest.
    await expect(new DataDragonCache(root).read("15.1.1", "champion")).resolves.toEqual(championJson);
  });

  it("warm cache + network failure keeps the old cache and still serves a catalog", async () => {
    const root = await mkdtemp(join(tmpdir(), "ddragon-repo-"));
    const cache = new DataDragonCache(root);
    await new DataDragonRepository(cache, fakeFetchJson(["15.1.1"])).ensureLatest();
    const failing: FetchJson = vi.fn(async () => {
      throw new Error("offline");
    });
    const repo = new DataDragonRepository(cache, failing);
    await expect(repo.ensureLatest()).resolves.toBeUndefined();
    const catalog = await repo.getCatalog();
    expect(catalog?.catalog.champions.get("Ahri")?.name).toBe("Ahri");
    expect(catalog?.catalog.items.get(1001)?.goldTotal).toBe(1100);
  });

  it("partial newer download (champion OK, item fails) falls back to the older complete cache", async () => {
    const root = await mkdtemp(join(tmpdir(), "ddragon-repo-"));
    const cache = new DataDragonCache(root);
    await new DataDragonRepository(cache, fakeFetchJson(["15.0.1"])).ensureLatest();

    const partial: FetchJson = vi.fn(async (url: string) => {
      if (url.endsWith("/api/versions.json")) return ["15.1.1"];
      if (url.includes("/champion.json")) {
        return {
          data: {
            Lux: {
              id: "Lux",
              name: "Lux",
              tags: ["Mage"],
              stats: { attackdamage: 50, armor: 20, spellblock: 30, hp: 500 },
            },
          },
        };
      }
      throw new Error("item download failed");
    });
    const repo = new DataDragonRepository(cache, partial);
    await expect(repo.ensureLatest()).resolves.toBeUndefined();
    const catalog = await repo.getCatalog();
    expect(catalog?.version).toBe("15.0.1");
    expect(catalog?.catalog.champions.get("Ahri")?.name).toBe("Ahri");
    expect(catalog?.catalog.champions.get("Lux")).toBeUndefined();
    expect(catalog?.catalog.items.get(1001)?.goldTotal).toBe(1100);
  });

  it("does not cache a downloaded payload without a data record, and re-fetches it next time", async () => {
    const root = await mkdtemp(join(tmpdir(), "ddragon-repo-"));
    const cache = new DataDragonCache(root);
    let championValid = false;
    const fetchJson: FetchJson = vi.fn(async (url: string) => {
      if (url.endsWith("/api/versions.json")) return ["15.1.1"];
      if (url.includes("/champion.json")) return championValid ? championJson : { version: "15.1.1" };
      if (url.includes("/item.json")) return itemJson;
      throw new Error(`unexpected URL: ${url}`);
    });
    const repo = new DataDragonRepository(cache, fetchJson);
    await expect(repo.ensureLatest()).resolves.toBeUndefined();
    await expect(cache.read("15.1.1", "champion")).resolves.toBeNull();
    await expect(repo.getCatalog()).resolves.toBeNull();

    championValid = true;
    await repo.ensureLatest();
    const catalog = await repo.getCatalog();
    expect(catalog?.catalog.champions.get("Ahri")?.name).toBe("Ahri");
    expect(catalog?.catalog.items.get(1001)?.goldTotal).toBe(1100);
  });

  it("cold cache + network failure returns null and ensureLatest does not throw", async () => {
    const root = await mkdtemp(join(tmpdir(), "ddragon-repo-"));
    const failing: FetchJson = vi.fn(async () => {
      throw new Error("offline");
    });
    const repo = new DataDragonRepository(new DataDragonCache(root), failing);
    await expect(repo.ensureLatest()).resolves.toBeUndefined();
    await expect(repo.getCatalog()).resolves.toBeNull();
  });
});
