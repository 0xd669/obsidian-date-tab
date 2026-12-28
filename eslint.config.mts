import obsidianmd from "eslint-plugin-obsidianmd";
import globals from "globals";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig(
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        createFragment: "readonly",
      },
      parserOptions: {
        projectService: {
          allowDefaultProject: ["eslint.config.mts", "manifest.json"],
        },
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: [".json"],
      },
    },
  },
  ...obsidianmd.configs.recommended,
  {
    files: ["src/**/*.ts"],
    rules: {
      "no-undef": "error",
      "@typescript-eslint/no-require-imports": "error",
      "obsidianmd/ui/sentence-case": ["error", { enforceCamelCaseLower: true }],
      "obsidianmd/prefer-active-doc": "error",
      "obsidianmd/prefer-create-el": "error",
    },
  },
  globalIgnores([
    "node_modules",
    "esbuild.config.mjs",
    "versions.json",
    "main.js",
  ]),
);
