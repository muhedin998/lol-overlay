import { describe, expect, it, vi } from "vitest";
import { fetchGameDataJson, fetchLatestVersion, type FetchJson } from "../src/client.js";

describe("fetchLatestVersion", () => {
  it("picks versions[0] from the versions payload", async () => {
    const fetchJson: FetchJson = vi.fn(async () => ["15.1.1", "14.24.1", "14.23.1"]);
    await expect(fetchLatestVersion(fetchJson)).resolves.toBe("15.1.1");
    expect(fetchJson).toHaveBeenCalledWith(
      "https://ddragon.leagueoflegends.com/api/versions.json",
    );
  });
});

describe("fetchGameDataJson", () => {
  it("builds the exact CDN URL for each kind", async () => {
    const fetchJson: FetchJson = vi.fn(async () => ({ data: {} }));
    await fetchGameDataJson("15.1.1", "champion", fetchJson);
    await fetchGameDataJson("15.1.1", "item", fetchJson);
    expect(fetchJson).toHaveBeenCalledWith(
      "https://ddragon.leagueoflegends.com/cdn/15.1.1/data/en_US/champion.json",
    );
    expect(fetchJson).toHaveBeenCalledWith(
      "https://ddragon.leagueoflegends.com/cdn/15.1.1/data/en_US/item.json",
    );
  });
});
