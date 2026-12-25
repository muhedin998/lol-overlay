import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

function compareVersions(a: string, b: string): number {
  const partsA = a.split(".").map(Number);
  const partsB = b.split(".").map(Number);
  for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
    const diff = (partsA[i] ?? 0) - (partsB[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export class DataDragonCache {
  constructor(private readonly rootDir: string) {}

  private filePath(version: string, kind: "champion" | "item"): string {
    return join(this.rootDir, version, `${kind}.json`);
  }

  async read(version: string, kind: "champion" | "item"): Promise<unknown | null> {
    try {
      return JSON.parse(await readFile(this.filePath(version, kind), "utf8")) as unknown;
    } catch {
      return null; // Missing file or corrupt JSON: treat as uncached.
    }
  }

  async write(version: string, kind: "champion" | "item", data: unknown): Promise<void> {
    const path = this.filePath(version, kind);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, JSON.stringify(data), "utf8");
  }

  async cachedVersions(): Promise<string[]> {
    let entries;
    try {
      entries = await readdir(this.rootDir, { withFileTypes: true });
    } catch {
      return [];
    }
    const versions = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
    versions.sort((a, b) => compareVersions(b, a)); // Newest first.
    return versions;
  }

  async latestCachedVersion(): Promise<string | null> {
    return (await this.cachedVersions()).at(0) ?? null;
  }
}
