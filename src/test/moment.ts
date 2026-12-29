import { createRequire } from "node:module";

// The Obsidian npm package ships types only. Use its own Moment dependency
// to exercise the real parser and calendar arithmetic in Bun tests.
const fromObsidian = createRequire(
  import.meta.resolve("obsidian/package.json"),
);
export const moment = fromObsidian("moment") as typeof import("moment");
