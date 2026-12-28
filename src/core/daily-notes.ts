import {
  type MetadataCache,
  moment,
  normalizePath,
  TFile,
  type Vault,
} from "obsidian";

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

export function todayPath(app: DailyNotesHost): string | null {
  const options =
    app.internalPlugins?.getEnabledPluginById?.("daily-notes")?.options;
  if (!options) return null;

  const { folder, format } = options;
  if (folder != null && typeof folder !== "string") return null;
  if (format != null && typeof format !== "string") return null;

  const name = moment()
    .format(format || "YYYY-MM-DD")
    .trim();
  if (!name) return null;

  const base = folder || app.fileManager.getNewFileParent("").path;
  const path = normalizePath(`${base}/${name}`);
  // These characters would change the target or break the wikilink.
  return /[\r\n[\]|#^]/.test(path) ? null : path;
}

export function todayLinkTarget(
  app: DailyNotesHost,
  sourcePath: string,
): string | null {
  const path = todayPath(app);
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
