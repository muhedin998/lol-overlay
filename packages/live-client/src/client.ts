import { get } from "node:https";
import type { LiveDataSource } from "@lol/ports";

export interface TransportResponse {
  status: number;
  body: string;
}

export type Transport = (url: string) => Promise<TransportResponse>;

// The live client serves a self-signed cert on loopback only; any other
// host gets default certificate verification. 5 s timeout per the plan.
export function httpsOptionsFor(url: string): { rejectUnauthorized: boolean; timeout: number } {
  return {
    rejectUnauthorized: !["127.0.0.1", "localhost", "::1", "[::1]"].includes(
      new URL(url).hostname,
    ),
    timeout: 5000,
  };
}

// (Timeout behavior is exercised only through this default transport.)
function defaultHttpsGet(url: string): Promise<TransportResponse> {
  return new Promise((resolve, reject) => {
    const request = get(url, httpsOptionsFor(url), (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk: string) => (body += chunk));
      response.on("end", () => resolve({ status: response.statusCode ?? 0, body }));
    });
    request.on("timeout", () => request.destroy(new Error(`timed out after 5000 ms: ${url}`)));
    request.on("error", reject);
  });
}

export class LiveClientDataSource implements LiveDataSource {
  constructor(private readonly baseUrl = "https://127.0.0.1:2999") {}

  async fetchPlayerlist(transport: Transport = defaultHttpsGet): Promise<unknown> {
    return this.fetchEndpoint("playerlist", transport);
  }

  async fetchActiveplayer(transport: Transport = defaultHttpsGet): Promise<unknown> {
    return this.fetchEndpoint("activeplayer", transport);
  }

  async fetchEventdata(transport: Transport = defaultHttpsGet): Promise<unknown> {
    return this.fetchEndpoint("eventdata", transport);
  }

  private async fetchEndpoint(endpoint: string, transport: Transport): Promise<unknown> {
    const { status, body } = await transport(`${this.baseUrl}/liveclientdata/${endpoint}`);
    if (status !== 200) {
      throw new Error(`liveclientdata/${endpoint} returned status ${status}`);
    }
    try {
      return JSON.parse(body) as unknown;
    } catch {
      throw new Error(`liveclientdata/${endpoint} returned invalid JSON`);
    }
  }
}
