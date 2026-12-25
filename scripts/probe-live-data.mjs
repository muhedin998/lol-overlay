// Probe the League live client (https://127.0.0.1:2999/liveclientdata/*).
// Usage: node scripts/probe-live-data.mjs <output-base>
// Writes <output-base>.playerlist.json, .activeplayer.json, .eventdata.json
// (pretty JSON) and prints a recursive key summary (max depth 3) per endpoint.
// Exits non-zero with a "no game running" message when the client is unreachable.
import https from "node:https";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const HOST = "127.0.0.1:2999";
// allgame returns 404 on current patches; use the three live endpoints.
const ENDPOINTS = ["playerlist", "activeplayer", "eventdata"];
const MAX_DEPTH = 3;
const TIMEOUT_MS = 5000;

const outBase = process.argv[2];
if (!outBase) {
  console.error("Usage: node scripts/probe-live-data.mjs <output-base>");
  process.exit(2);
}

function fetchJson(endpoint) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      `https://${HOST}/liveclientdata/${endpoint}`,
      { rejectUnauthorized: false },
      (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => {
          if (res.statusCode !== 200) {
            reject(new Error(`HTTP ${res.statusCode} from ${endpoint}`));
          } else {
            try {
              resolve(JSON.parse(body));
            } catch (err) {
              reject(new Error(`Invalid JSON from ${endpoint}: ${err.message}`));
            }
          }
        });
      },
    );
    req.setTimeout(TIMEOUT_MS, () =>
      req.destroy(new Error(`timeout after ${TIMEOUT_MS}ms fetching ${endpoint}`)),
    );
    req.on("error", reject);
  });
}

function summarize(value, prefix, depth) {
  const indent = "  ".repeat(depth);
  if (Array.isArray(value)) {
    console.log(`${indent}${prefix} [${value.length}]`);
    if (depth < MAX_DEPTH && value.length > 0) summarize(value[0], `${prefix}[0]`, depth + 1);
  } else if (value !== null && typeof value === "object") {
    console.log(`${indent}${prefix} {}`);
    if (depth < MAX_DEPTH) {
      for (const [key, child] of Object.entries(value)) summarize(child, key, depth + 1);
    }
  } else {
    console.log(`${indent}${prefix}: ${typeof value}`);
  }
}

for (const endpoint of ENDPOINTS) {
  let data;
  try {
    data = await fetchJson(endpoint);
  } catch (err) {
    if (err.code === "ECONNREFUSED" && endpoint === ENDPOINTS[0]) {
      console.error(`Error: connection refused by https://${HOST}/liveclientdata/${endpoint} — no game running.`);
    } else if (endpoint === ENDPOINTS[0]) {
      console.error(`Error: could not fetch https://${HOST}/liveclientdata/${endpoint} (${err.message}) — no game running or live client unavailable.`);
    } else {
      console.error(`Warning: ${endpoint} failed (${err.message}); continuing with remaining endpoints.`);
      continue;
    }
    process.exit(1);
  }
  const file = `${outBase}.${endpoint}.json`;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
  console.log(`Wrote ${file}`);
  console.log(`--- key summary: ${endpoint} ---`);
  summarize(data, "(root)", 0);
}
