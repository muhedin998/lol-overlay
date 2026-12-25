import type { AugmentDef } from "@lol/domain";
import augmentsJson from "../../domain/src/augments.json" with { type: "json" };

// Bundled as a module constant: resolving augments.json by filesystem path
// from import.meta.url breaks once Vite bundles main into dist-electron/.
export const AUGMENTS: AugmentDef[] = augmentsJson as AugmentDef[];
