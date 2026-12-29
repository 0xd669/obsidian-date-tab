import {
  afterEach,
  beforeEach,
  expect,
  mock,
  setSystemTime,
  test,
} from "bun:test";
import type { MetadataCache, Vault } from "obsidian";
import { moment } from "../test/moment";
import { matchDate } from "./date-expression";

// The npm package contains types only. Obsidian provides these at runtime.
await mock.module("obsidian", () => ({
  TFile: class {},
  TFolder: class {},
  moment,
  normalizePath: (path: string) =>
    path.split("/").filter(Boolean).join("/") || "/",
}));
const { TFile, TFolder } = await import("obsidian");
const { dailyNoteLinkTarget, dailyNotePath } = await import("./daily-notes");

beforeEach(() => setSystemTime(new Date(2026, 11, 27, 12)));
afterEach(() => setSystemTime());

function resolve(label: string) {
  const match = matchDate(label);
  if (!match) throw new Error("Unrecognized expression " + label);
  return match.resolve;
}

type Host = Parameters<typeof dailyNotePath>[0];

function todayPath(app: Host) {
  return dailyNotePath(app, "", resolve("오늘"));
}

function todayLinkTarget(app: Host, source: string) {
  return dailyNoteLinkTarget(app, source, resolve("오늘"));
}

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
});

test("reads the current folder, format and date on each Tab", () => {
  const settings = { folder: "Calendar", format: "" };
  const app = host(settings);
  expect(todayPath(app)).toBe("Calendar/2026-12-27");

  settings.folder = "My Journal/";
  settings.format = "YYYY/MM/DD[일]";
  setSystemTime(new Date(2026, 11, 28, 0, 0));
  expect(todayPath(app)).toBe("My Journal/2026/12/28일");
});

test("an explicit daily folder overrides the general new-note location", () => {
  for (const [folder, prefix] of [
    ["/", ""],
    ["/Calendar/", "Calendar/"],
    ["개인 노트//기록", "개인 노트/기록/"],
  ] as const) {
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
  expect(todayPath(host({ format: "[   ]" }))).toBeNull();
  expect(todayPath(host({ format: "YYYY[|]MM" }))).toBeNull();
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

test("anchors relative dates to the editor's daily note, including links to itself", () => {
  const app = host({ folder: "/Calendar/" });
  const src = "Calendar/2026-12-20.md";
  const note = new TFile();
  app.vault.getAbstractFileByPath.mockImplementation((path) =>
    path === src ? note : null,
  );
  app.metadataCache.fileToLinktext.mockReturnValue("2026-12-20");
  app.metadataCache.getFirstLinkpathDest.mockImplementation((path) =>
    path === "2026-12-20" ? note : null,
  );
  expect(todayLinkTarget(app, src)).toBe("2026-12-20");
  expect(dailyNoteLinkTarget(app, src, resolve("어제"))).toBe(
    "Calendar/2026-12-19",
  );
  expect(dailyNoteLinkTarget(app, src, resolve("내일"))).toBe(
    "Calendar/2026-12-21",
  );
});

test("parses the complete relative path using the configured date format", () => {
  for (const [folder, format, source, target] of [
    ["Calendar", "YYYY/MM/DD", "Calendar/2028/02/28.md", "Calendar/2028/02/29"],
    ["", "YYYYMMDD", "Inbox/20261231.md", "Inbox/20270101"],
    ["/", "YYYY.MM.DD", "2026.12.31.md", "2027.01.01"],
    [
      "일기",
      "YYYY[년] M[월] D[일]",
      "일기/2027년 1월 31일.md",
      "일기/2027년 2월 1일",
    ],
    [
      "일기",
      "YYYY/MM/YYYY-MM-DD",
      "일기/2026/12/2026-12-31.md",
      "일기/2027/01/2027-01-01",
    ],
  ] as const) {
    expect(
      dailyNotePath(host({ folder, format }, "Inbox"), source, resolve("내일")),
    ).toBe(target);
  }
});

test("uses the local day when the path is not an unambiguous daily note", () => {
  for (const [format, source, expected] of [
    ["YYYY-MM-DD", "Other/2026-12-20.md", "2026-12-28"],
    ["YYYY-MM-DD", "Calendar2/2026-12-20.md", "2026-12-28"],
    ["YYYY-MM-DD", "Calendar/2026-12-20 회의.md", "2026-12-28"],
    ["YYYY-MM-DD", "Calendar/2026-02-30.md", "2026-12-28"],
    ["YYYY-MM-DD", "Calendar/2026-12-20.canvas", "2026-12-28"],
    ["YYYY-MM-DD", "", "2026-12-28"],
    [
      "YYYY/MM/YYYY-MM-DD",
      "Calendar/2026/11/2026-12-20.md",
      "2026/12/2026-12-28",
    ],
    ["MM-DD", "Calendar/12-20.md", "12-28"],
    ["YYYY-MM", "Calendar/2023-01.md", "2026-12"],
  ] as const) {
    const app = host({ folder: "Calendar", format });
    expect(dailyNotePath(app, source, resolve("내일"))).toBe(
      "Calendar/" + expected,
    );
  }
});

test("applies periods to the source date before formatting the target", () => {
  const app = host({ folder: "Calendar", format: "YYYY/MM/DD" });
  expect(
    dailyNotePath(app, "Calendar/2028/03/31.md", resolve("한 달 전")),
  ).toBe("Calendar/2028/02/29");
  expect(dailyNotePath(app, "Meeting.md", resolve("2주 뒤"))).toBe(
    "Calendar/2027/01/10",
  );
  expect(
    dailyNotePath(app, "Meeting.md", resolve("9000000000000000년 뒤")),
  ).toBeNull();
  expect(dailyNotePath(app, "Meeting.md", resolve("9000년 후"))).toBeNull();
  expect(dailyNotePath(app, "Meeting.md", resolve("2026년 전"))).toBeNull();
});

test("same-day phrases use the date in the source path, including its subfolders", () => {
  const app = host({ folder: "Calendar", format: "YYYY/MM/YYYY-MM-DD" });
  const source = "Calendar/2028/02/2028-02-29.md";
  for (const [input, date] of [
    ["작년 오늘과", "2027/02/2027-02-28"],
    ["지난달 오늘", "2028/01/2028-01-29"],
    ["4년 전 오늘은", "2024/02/2024-02-29"],
    ["다음 주 오늘", "2028/03/2028-03-07"],
  ] as const) {
    expect(dailyNotePath(app, source, resolve(input))).toBe("Calendar/" + date);
  }
});
