import { describe, expect, it, vi } from "vitest";
import { httpsOptionsFor, LiveClientDataSource, type Transport } from "../src/client.js";

const ENDPOINTS = ["playerlist", "activeplayer", "eventdata"] as const;

describe.each(ENDPOINTS)("LiveClientDataSource.fetch%s", (endpoint) => {
  const method = `fetch${endpoint[0].toUpperCase()}${endpoint.slice(1)}` as
    | "fetchPlayerlist"
    | "fetchActiveplayer"
    | "fetchEventdata";

  it("resolves parsed JSON on a 200 and hits the endpoint", async () => {
    const transport: Transport = vi.fn(async (url: string) => {
      expect(url).toBe(`https://127.0.0.1:2999/liveclientdata/${endpoint}`);
      return { status: 200, body: JSON.stringify({ ok: true }) };
    });
    const result = await new LiveClientDataSource()[method](transport);
    expect(result).toEqual({ ok: true });
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it("uses a custom base URL", async () => {
    const transport: Transport = vi.fn(async () => ({ status: 200, body: "{}" }));
    await new LiveClientDataSource("https://example.test:8443")[method](transport);
    expect(transport).toHaveBeenCalledWith(`https://example.test:8443/liveclientdata/${endpoint}`);
  });

  it("rejects on a non-200 status", async () => {
    const transport: Transport = async () => ({ status: 404, body: "not found" });
    await expect(new LiveClientDataSource()[method](transport)).rejects.toThrow(/404/);
  });

  it("rejects on invalid JSON", async () => {
    const transport: Transport = async () => ({ status: 200, body: "{ not json" });
    await expect(new LiveClientDataSource()[method](transport)).rejects.toThrow();
  });

  it("rejects when the transport itself fails", async () => {
    const transport: Transport = async () => {
      throw new Error("connection refused");
    };
    await expect(new LiveClientDataSource()[method](transport)).rejects.toThrow(
      "connection refused",
    );
  });
});

describe("httpsOptionsFor", () => {
  it("disables certificate verification only for loopback hosts", () => {
    expect(httpsOptionsFor("https://127.0.0.1:2999/liveclientdata/playerlist").rejectUnauthorized).toBe(false);
    expect(httpsOptionsFor("https://localhost:2999/liveclientdata/playerlist").rejectUnauthorized).toBe(false);
    expect(httpsOptionsFor("https://[::1]:2999/liveclientdata/playerlist").rejectUnauthorized).toBe(false);
    expect(httpsOptionsFor("https://example.test:8443/liveclientdata/playerlist").rejectUnauthorized).toBe(true);
  });

  it("keeps the 5 s timeout for every host", () => {
    expect(httpsOptionsFor("https://127.0.0.1:2999/").timeout).toBe(5000);
    expect(httpsOptionsFor("https://example.test:8443/").timeout).toBe(5000);
  });
});
