export interface FetchJson {
  (url: string): Promise<unknown>;
}

export async function defaultFetchJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`GET ${url} failed with status ${response.status}`);
  return response.json();
}

export async function fetchLatestVersion(
  fetchJson: FetchJson = defaultFetchJson,
): Promise<string> {
  const versions = await fetchJson("https://ddragon.leagueoflegends.com/api/versions.json");
  if (!Array.isArray(versions) || typeof versions[0] !== "string") {
    throw new Error("invalid Data Dragon payload");
  }
  return versions[0];
}

export async function fetchGameDataJson(
  version: string,
  kind: "champion" | "item",
  fetchJson: FetchJson = defaultFetchJson,
): Promise<unknown> {
  return fetchJson(`https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/${kind}.json`);
}
