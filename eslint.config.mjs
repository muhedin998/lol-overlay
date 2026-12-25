import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["**/node_modules/", "**/dist/", "**/dist-electron/", "**/release/", "coverage/", ".superpowers/", ".playwright-mcp/"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: {
      globals: {
        console: "readonly",
        process: "readonly",
      },
    },
  },
  {
    // Import boundaries (allowlist style via regex negative lookahead —
    // the `group`/`!` form cannot re-include under a `**` catch-all in the
    // underlying `ignore` matcher; no-restricted-imports matches specifiers
    // directly, unlike import/no-restricted-paths which only matches
    // resolved file paths):
    // domain imports nothing outside packages/domain; ports import only
    // @lol/domain. Relative imports are allowed in both.
    files: ["packages/domain/src/**/*.ts", "packages/domain/test/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^[^./]",
              message:
                "packages/domain may import only relative paths (no node:, electron, react, or workspace packages).",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["packages/ports/src/**/*.ts", "packages/ports/test/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(?!\\.|@lol/domain$).",
              message:
                "packages/ports may import only @lol/domain (and relative paths).",
            },
          ],
        },
      ],
    },
  },
  {
    // Tests are held to the same boundary, plus `vitest`.
    files: ["packages/domain/test/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(?!\\.|vitest$).",
              message: "domain tests may import only relative paths and vitest.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["packages/live-client/src/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(?!\\.|node:|@lol/domain$|@lol/ports$).",
              message:
                "packages/live-client may import only node builtins, @lol/domain, @lol/ports, and relative paths.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["packages/live-client/test/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(?!\\.|node:|vitest$|@lol/domain$|@lol/ports$).",
              message:
                "live-client tests may import only node builtins, vitest, @lol/domain, @lol/ports, and relative paths.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["packages/data-dragon/src/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(?!\\.|node:|@lol/domain$|@lol/ports$).",
              message:
                "packages/data-dragon may import only node builtins, @lol/domain, @lol/ports, and relative paths.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["packages/data-dragon/test/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(?!\\.|node:|vitest$|@lol/domain$|@lol/ports$).",
              message:
                "data-dragon tests may import only node builtins, vitest, @lol/domain, @lol/ports, and relative paths.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["packages/ports/test/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(?!\\.|@lol/domain$|vitest$).",
              message: "ports tests may import only @lol/domain, relative paths, and vitest.",
            },
          ],
        },
      ],
    },
  },
);
