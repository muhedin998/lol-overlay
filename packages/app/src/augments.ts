import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { AugmentDef } from "@lol/domain";

export function loadAugments(): AugmentDef[] {
  const path = fileURLToPath(new URL("../../domain/src/augments.json", import.meta.url));
  return JSON.parse(readFileSync(path, "utf8")) as AugmentDef[];
}
