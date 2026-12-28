import { expect, mock, test } from "bun:test";
import type { MetadataCache, Vault } from "obsidian";

// The npm package contains types only. Obsidian provides these at runtime.
const format = mock((_pattern: string) => "2026-12-27");
await mock.module("obsidian", () => ({
  TFile: class {},
  TFolder: class {},
  moment: () => ({ format }),
  normalizePath: (path: string) =>
    path.replace(/^\/+/, "").replace(/\/+/g, "/"),
}));
const { TFile, TFolder } = await import("obsidian");
const { todayLinkTarget, todayPath } = await import("./daily-notes");

function host(
  options: { folder?: unknown; format?: unknown } | null = {},
  parent = "/",
) {
  return {
    internalPlugins: {
      getEnabledPluginById: (id: string) =>
        id === "daily-notes" && options ? { options } : null,
    },
    fileManager: { getNewFileParent: (_source: string) => ({ path: parent }) },
    vault: {
      getAbstractFileByPath: mock<Vault["getAbstractFileByPath"]>(() => null),
    },
    metadataCache: {
      fileToLinktext: mock<MetadataCache["fileToLinktext"]>(() => ""),
      getFirstLinkpathDest: mock<MetadataCache["getFirstLinkpathDest"]>(
        () => null,
      ),
    },
  };
}

test("uses the default format and the vault's new file location", () => {
  expect(todayPath(host())).toBe("2026-12-27");
  expect(todayPath(host({ folder: "", format: "" }, "Inbox"))).toBe(
    "Inbox/2026-12-27",
  );
  expect(format).toHaveBeenLastCalledWith("YYYY-MM-DD");
});

test("reads the current folder, format and date on each Tab", () => {
  const settings = { folder: "Calendar", format: "" };
  const app = host(settings);
  expect(todayPath(app)).toBe("Calendar/2026-12-27");

  settings.folder = "My Journal/";
  settings.format = "YYYY/MM/DD[일]";
  format.mockReturnValueOnce("2026/12/28일");
  expect(todayPath(app)).toBe("My Journal/2026/12/28일");
  expect(format).toHaveBeenLastCalledWith(settings.format);
});

test("an explicit daily folder overrides the general new-note location", () => {
  for (const [folder, prefix] of [
    ["/", ""],
    ["/Calendar/", "Calendar/"],
    ["개인 노트//기록", "개인 노트/기록/"],
  ] as const) {
    format.mockReturnValueOnce("2026/12/27");
    expect(todayPath(host({ folder, format: "YYYY/MM/DD" }, "Inbox"))).toBe(
      prefix + "2026/12/27",
    );
  }
});

test("declines to guess a path when Daily notes is unavailable", () => {
  expect(todayPath(host(null))).toBeNull();
  expect(todayPath({ ...host(), internalPlugins: undefined })).toBeNull();
});

test("rejects malformed settings and ambiguous link destinations", () => {
  expect(todayPath(host({ format: 42 }))).toBeNull();
  expect(todayPath(host({ folder: "Notes#Archive" }))).toBeNull();
  format.mockReturnValueOnce("   ");
  expect(todayPath(host())).toBeNull();
  format.mockReturnValueOnce("date|alias");
  expect(todayPath(host())).toBeNull();
});

test("a folder occupying the expected file path is not a daily note", () => {
  const app = host({ folder: "Calendar" });
  app.vault.getAbstractFileByPath.mockReturnValue(new TFolder());
  expect(todayLinkTarget(app, "Meeting.md")).toBeNull();
});

test("formats the exact daily file using the source editor and vault preferences", () => {
  const file = new TFile();
  const app = host({ folder: "Calendar" });
  const { getAbstractFileByPath } = app.vault;
  const { fileToLinktext, getFirstLinkpathDest } = app.metadataCache;
  getAbstractFileByPath.mockReturnValue(file);
  fileToLinktext.mockReturnValue("2026-12-27");
  getFirstLinkpathDest.mockReturnValue(file);

  expect(todayLinkTarget(app, "Notes/Meeting.md")).toBe("2026-12-27");
  expect(getAbstractFileByPath).toHaveBeenCalledWith("Calendar/2026-12-27.md");
  expect(fileToLinktext).toHaveBeenCalledWith(file, "Notes/Meeting.md", true);

  for (const path of ["Calendar/2026-12-27", "../Calendar/2026-12-27"]) {
    fileToLinktext.mockReturnValueOnce(path);
    expect(todayLinkTarget(app, "Notes/Meeting.md")).toBe(path);
  }
});

test("keeps the folder until the daily file exists", () => {
  const app = host({ folder: "Calendar" });
  expect(todayLinkTarget(app, "Notes/Meeting.md")).toBe("Calendar/2026-12-27");
  expect(app.metadataCache.fileToLinktext).not.toHaveBeenCalled();
});

test("a missing root daily note stays at the root when normal notes go elsewhere", () => {
  const app = host();
  app.fileManager.getNewFileParent = (source) => ({
    path: source ? "Notes" : "/",
  });
  expect(todayLinkTarget(app, "Notes/Meeting.md")).toBe("/2026-12-27");
  expect(todayLinkTarget(app, "")).toBe("2026-12-27");
});

test("anchors a missing dotted date so Obsidian does not infer a file extension", () => {
  format.mockReturnValueOnce("2026.12.27");
  const app = host({ format: "YYYY.MM.DD" });
  expect(todayLinkTarget(app, "Meeting.md")).toBe("/2026.12.27");
});

test("missing links cannot resolve to another folder with the same path suffix", () => {
  const other = new TFile();
  for (const folder of ["", "Calendar"]) {
    const app = host({ folder });
    app.metadataCache.getFirstLinkpathDest.mockImplementation((link) =>
      link.startsWith("/") ? null : other,
    );
    expect(todayLinkTarget(app, "Notes/Meeting.md")).toBe(
      folder ? "/Calendar/2026-12-27" : "/2026-12-27",
    );
  }
});

test("disambiguates a relative link shadowed by a file at the vault root", () => {
  const note = new TFile();
  const other = new TFile();
  const app = host({ folder: "Calendar" });
  app.vault.getAbstractFileByPath.mockReturnValue(note);
  app.metadataCache.fileToLinktext.mockReturnValue("2026-12-27");
  app.metadataCache.getFirstLinkpathDest.mockImplementation((link) =>
    link === "./2026-12-27" ? note : other,
  );
  expect(todayLinkTarget(app, "Calendar/Meeting.md")).toBe("./2026-12-27");
});

test("falls back to the daily path if neither suggested link resolves", () => {
  const app = host({ folder: "Journal/Calendar" });
  app.vault.getAbstractFileByPath.mockReturnValue(new TFile());
  app.metadataCache.fileToLinktext.mockReturnValue("Calendar/2026-12-27");
  expect(todayLinkTarget(app, "Journal/Meeting.md")).toBe(
    "Journal/Calendar/2026-12-27",
  );
});
