import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["node_modules/", "dist/", "coverage/", ".superpowers/", ".playwright-mcp/"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // Import boundaries: domain stays pure, ports only depend on domain.
    // (no-restricted-imports matches import specifiers directly; the
    // import/no-restricted-paths zone form only matches resolved file paths.)
    files: ["packages/domain/src/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: ["electron", "react", "react-dom", "node:http"].map((name) => ({
            name,
            message:
              "packages/domain must stay pure: no electron, react, or node:http imports.",
          })),
        },
      ],
    },
  },
  {
    files: ["packages/ports/src/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              // Denylist of everything except @lol/domain and relative paths
              // (allow-only negation is not supported by this rule).
              group: [
                "@lol/live-client",
                "@lol/data-dragon",
                "@lol/settings",
                "@lol/app",
                "electron",
                "react",
                "react-dom",
                "node:*",
              ],
              message: "packages/ports may import only @lol/domain (and relative paths).",
            },
          ],
        },
      ],
    },
  },
);
