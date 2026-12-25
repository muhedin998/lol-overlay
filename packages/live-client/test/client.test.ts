import { describe, expect, it, vi } from "vitest";
import { httpsOptionsFor, LiveClientDataSource, type Transport } from "../src/client.js";

describe("LiveClientDataSource.fetchAllGame", () => {
  it("resolves parsed JSON on a 200 and hits the allgame endpoint", async () => {
    const transport: Transport = vi.fn(async (url: string) => {
      expect(url).toBe("https://127.0.0.1:2999/liveclientdata/allgame");
      return { status: 200, body: JSON.stringify({ gameData: { gameTime: 1 } }) };
    });
    const result = await new LiveClientDataSource().fetchAllGame(transport);
    expect(result).toEqual({ gameData: { gameTime: 1 } });
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it("uses a custom base URL", async () => {
    const transport: Transport = vi.fn(async () => ({ status: 200, body: "{}" }));
    await new LiveClientDataSource("https://example.test:8443").fetchAllGame(transport);
    expect(transport).toHaveBeenCalledWith("https://example.test:8443/liveclientdata/allgame");
  });

  it("rejects on a non-200 status", async () => {
    const transport: Transport = async () => ({ status: 404, body: "not found" });
    await expect(new LiveClientDataSource().fetchAllGame(transport)).rejects.toThrow(/404/);
  });

  it("rejects on invalid JSON", async () => {
    const transport: Transport = async () => ({ status: 200, body: "{ not json" });
    await expect(new LiveClientDataSource().fetchAllGame(transport)).rejects.toThrow();
  });

describe("httpsOptionsFor", () => {
  it("disables certificate verification only for loopback hosts", () => {
    expect(httpsOptionsFor("https://127.0.0.1:2999/liveclientdata/allgame").rejectUnauthorized).toBe(false);
    expect(httpsOptionsFor("https://localhost:2999/liveclientdata/allgame").rejectUnauthorized).toBe(false);
    expect(httpsOptionsFor("https://[::1]:2999/liveclientdata/allgame").rejectUnauthorized).toBe(false);
    expect(httpsOptionsFor("https://example.test:8443/liveclientdata/allgame").rejectUnauthorized).toBe(true);
  });

  it("keeps the 5 s timeout for every host", () => {
    expect(httpsOptionsFor("https://127.0.0.1:2999/").timeout).toBe(5000);
    expect(httpsOptionsFor("https://example.test:8443/").timeout).toBe(5000);
  });
});

describe("transport failure", () => {
  it("rejects when the transport itself fails", async () => {
    const transport: Transport = async () => {
      throw new Error("connection refused");
    };
    await expect(new LiveClientDataSource().fetchAllGame(transport)).rejects.toThrow(
      "connection refused",
    );
  });
});
});
