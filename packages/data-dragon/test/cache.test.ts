import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DataDragonCache } from "../src/cache.js";

describe("DataDragonCache", () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "ddragon-cache-"));
  });

  afterEach(() => {
    root = "";
  });

  it("round-trips write then read", async () => {
    const cache = new DataDragonCache(root);
    const data = { data: { Ahri: { name: "Ahri" } } };
    await cache.write("15.1.1", "champion", data);
    await expect(cache.read("15.1.1", "champion")).resolves.toEqual(data);
  });

  it("returns null for an unknown version", async () => {
    await expect(new DataDragonCache(root).read("99.0.1", "item")).resolves.toBeNull();
  });

  it("returns the highest cached version, comparing numerically", async () => {
    const cache = new DataDragonCache(root);
    await cache.write("15.9.1", "champion", {});
    await cache.write("15.10.1", "champion", {});
    await cache.write("14.24.1", "champion", {});
    await expect(cache.latestCachedVersion()).resolves.toBe("15.10.1");
  });

  it("returns null when the cache is empty", async () => {
    await expect(new DataDragonCache(root).latestCachedVersion()).resolves.toBeNull();
  });
});
