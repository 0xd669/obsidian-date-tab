import type { Moment } from "moment";
import {
  type MetadataCache,
  moment,
  normalizePath,
  TFile,
  type Vault,
} from "obsidian";
import type { ResolveDate } from "./date-expression";

// Daily notes has no public settings API. Keep the internal lookup here and
// leave Tab alone if the core plugin is disabled or its API changes.
interface DailyNotesHost {
  internalPlugins?: {
    getEnabledPluginById?(id: "daily-notes"): {
      options?: { folder?: unknown; format?: unknown };
    } | null;
  };
  fileManager: {
    getNewFileParent(sourcePath: string): { path: string };
  };
  vault: Pick<Vault, "getAbstractFileByPath">;
  metadataCache: Pick<MetadataCache, "fileToLinktext" | "getFirstLinkpathDest">;
}

function dateOfNote(
  sourcePath: string,
  prefix: string,
  format: string,
): Moment | null {
  if (!sourcePath.startsWith(prefix) || !sourcePath.endsWith(".md")) {
    return null;
  }
  const name = sourcePath.slice(prefix.length, -3);
  const parsed = moment(name, format, true);
  if (!parsed.isValid()) return null;

  // Moment fills in missing fields and allows repeated tokens to disagree.
  const parts: unknown[] = parsed.parsingFlags().parsedDateParts;
  if (![parts[0], parts[1], parts[2]].every(Number.isInteger)) return null;
  return parsed.format(format) === name ? parsed : null;
}

export function dailyNotePath(
  app: DailyNotesHost,
  sourcePath: string,
  resolveDate: ResolveDate,
): string | null {
  const options =
    app.internalPlugins?.getEnabledPluginById?.("daily-notes")?.options;
  if (!options) return null;

  const { folder, format } = options;
  if (folder != null && typeof folder !== "string") return null;
  if (format != null && typeof format !== "string") return null;

  const root = normalizePath(
    folder || app.fileManager.getNewFileParent("").path,
  );
  const prefix = root && root !== "/" ? root + "/" : "";
  // Daily notes trims the name and collapses empty path segments.
  // Preserve backslashes here because they escape Moment format tokens.
  const pattern = (format || "YYYY-MM-DD")
    .replace(/\[([ \t/]+)\]/g, "$1")
    .trim()
    .split("/")
    .filter(Boolean)
    .join("/");
  if (!pattern) return null;
  const base = dateOfNote(sourcePath, prefix, pattern) ?? moment();
  const date = resolveDate(base);
  // Avoid generating a year that cannot round-trip through a four-digit date.
  if (!date.isValid() || date.year() < 1 || date.year() > 9999) return null;
  const name = date.format(pattern).trim();
  if (!name) return null;

  const path = normalizePath(prefix + name);
  // These characters would change the target or break the wikilink.
  return /[\r\n[\]|#^]/.test(path) ? null : path;
}

export function dailyNoteLinkTarget(
  app: DailyNotesHost,
  sourcePath: string,
  resolveDate: ResolveDate,
): string | null {
  const path = dailyNotePath(app, sourcePath, resolveDate);
  if (!path) return null;

  const resolve = (link: string) =>
    app.metadataCache.getFirstLinkpathDest(link, sourcePath);
  const file = app.vault.getAbstractFileByPath(`${path}.md`);
  if (!file) {
    // Anchor bare links when new notes would go elsewhere or the final
    // part of a dotted date would be interpreted as a file extension.
    const needsRootPrefix =
      !path.includes("/") &&
      (path.includes(".") ||
        app.fileManager.getNewFileParent(sourcePath).path !== "/");
    // Even a folder-qualified link can match a suffix of another path.
    return needsRootPrefix || resolve(path) ? `/${path}` : path;
  }
  if (!(file instanceof TFile)) return null;

  const link = app.metadataCache.fileToLinktext(file, sourcePath, true);
  if (resolve(link) === file) return link;

  // A root file can shadow a relative link such as "27" or "12/27".
  const relative = `./${link}`;
  return resolve(relative) === file ? relative : path;
}
