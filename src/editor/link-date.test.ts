import { expect, mock, test } from "bun:test";
import { StreamLanguage } from "@codemirror/language";
import {
  EditorSelection,
  EditorState,
  type EditorStateConfig,
} from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { linkDate } from "./link-date";

const path = "Calendar/2026-12-27";
const link = "[[Calendar/2026-12-27|오늘]]";

function run(config: EditorStateConfig, target: string | null = path) {
  const getTarget = mock(() => target);
  let state = EditorState.create({
    selection: { anchor: config.doc?.length ?? 0 },
    ...config,
  });
  const handled = linkDate(getTarget)({
    state,
    dispatch(transaction) {
      state = transaction.state;
    },
  });
  return { handled, getTarget, state };
}

test("links only 오늘, preserving both sides and moving the cursor past ]]", () => {
  const prefix = "회의록\n- [ ] 오늘 말고 ";
  const selection = { anchor: prefix.length + 2 };
  const { handled, state } = run({ doc: prefix + "오늘 완료", selection });
  expect(handled).toBe(true);
  expect(state.doc.toString()).toBe(prefix + link + " 완료");
  expect(state.selection.main.head).toBe(prefix.length + link.length);
  expect(state.selection.main.empty).toBe(true);
});

test("supports the beginning of a note and punctuation", () => {
  for (const prefix of ["", "“", "📅", "**"]) {
    const { state } = run({ doc: prefix + "오늘" });
    expect(state.doc.toString()).toBe(prefix + link);
  }
});

test("preserves the alias and cursor for short and relative links", () => {
  for (const target of [
    "2026-12-27",
    "../Calendar/2026-12-27",
    "./2026-12-27",
    "/2026-12-27",
    "/개인 노트/2026/12/27일",
  ]) {
    const { state } = run({ doc: "오늘은", selection: { anchor: 2 } }, target);
    const expected = `[[${target}|오늘]]`;
    expect(state.doc.toString()).toBe(expected + "은");
    expect(state.selection.main.head).toBe(expected.length);
  }
});

test("leaves ordinary Tab alone without looking up the date", () => {
  for (const doc of [
    "",
    "내년",
    "어제오늘",
    "오늘 ",
    "#오늘",
    "[[오늘",
    link,
  ]) {
    const { handled, getTarget, state } = run({ doc });
    expect(handled).toBe(false);
    expect(getTarget).not.toHaveBeenCalled();
    expect(state.doc.toString()).toBe(doc);
  }
});

test("skips selections, multiple cursors and non-editable content", () => {
  const doc = "오늘";
  expect(run({ doc, selection: { anchor: 0, head: 2 } }).handled).toBe(false);
  expect(
    run({
      doc,
      selection: EditorSelection.create(
        [EditorSelection.cursor(0), EditorSelection.cursor(2)],
        1,
      ),
      extensions: EditorState.allowMultipleSelections.of(true),
    }).handled,
  ).toBe(false);
  for (const extensions of [
    EditorState.readOnly.of(true),
    EditorView.editable.of(false),
  ]) {
    expect(run({ doc, extensions }).handled).toBe(false);
  }
});

test("respects protected syntax at the end of the token", () => {
  const comment = StreamLanguage.define({
    token(stream) {
      stream.skipToEnd();
      return "comment";
    },
  });
  const { handled } = run({ doc: "오늘", extensions: comment });
  expect(handled).toBe(false);
});

test("falls through when the daily note path is unavailable", () => {
  const { handled, state } = run({ doc: "오늘" }, null);
  expect(handled).toBe(false);
  expect(state.doc.toString()).toBe("오늘");
});

test("preserves each relative-day alias, even between other words", () => {
  for (const label of [
    "그제",
    "그저께",
    "어제",
    "어저께",
    "오늘",
    "내일",
    "모레",
    "글피",
  ]) {
    const prefix = "기록\n- ";
    const { state } = run({
      doc: prefix + label + " 일정",
      selection: { anchor: prefix.length + label.length },
    });
    const expected = prefix + "[[" + path + "|" + label + "]]";
    expect(state.doc.toString()).toBe(expected + " 일정");
    expect(state.selection.main.head).toBe(expected.length);
  }
});

test("links an entire weekday expression and preserves the exact spaces", () => {
  const prefix = "- 약속은 ";
  const label = "다음 주  월요일";
  const { state } = run({ doc: prefix + label });
  expect(state.doc.toString()).toBe(prefix + "[[" + path + "|" + label + "]]");
});

test("does not link across lines or from inside a protected token", () => {
  expect(run({ doc: "다음주\n월요일" }).handled).toBe(false);
  const language = StreamLanguage.define({
    token(stream) {
      if (stream.eatSpace()) return null;
      if (stream.match("다음주")) return "link";
      stream.skipToEnd();
      return null;
    },
  });
  expect(run({ doc: "다음주 월요일", extensions: language }).handled).toBe(
    false,
  );
});

test("keeps particles outside the link and leaves the cursor after them", () => {
  for (const [label, particle] of [
    ["오늘", "은"],
    ["내일", "도"],
    ["어제", "보다"],
    ["모레", "까지"],
    ["다음 주 월요일", "에는"],
    ["3일 뒤", "부터는"],
    ["한 달 전", "으로"],
  ] as const) {
    const prefix = "📅 일정은 ";
    const left = prefix + label + particle;
    const { state, handled } = run({
      doc: left + " 확인",
      selection: { anchor: left.length },
    });
    const expected = prefix + "[[" + path + "|" + label + "]]" + particle;
    expect(handled).toBe(true);
    expect(state.doc.toString()).toBe(expected + " 확인");
    expect(state.selection.main.head).toBe(expected.length);
    expect(state.selection.main.empty).toBe(true);
  }
});

test("a second Tab after a linked word and particle is untouched", () => {
  const doc = link + "부터는";
  const { handled, state, getTarget } = run({ doc });
  expect(handled).toBe(false);
  expect(getTarget).not.toHaveBeenCalled();
  expect(state.doc.toString()).toBe(doc);
});

test("keeps the full retrospective phrase as the alias without the particle", () => {
  for (const label of [
    "작년 오늘",
    "지난달 오늘",
    "다음 주 오늘",
    "3년 전  오늘",
  ]) {
    const { state, handled } = run({
      doc: "기록은 " + label + "과 비교",
      selection: { anchor: "기록은 ".length + label.length + 1 },
    });
    const expected = "기록은 [[" + path + "|" + label + "]]과";
    expect(handled).toBe(true);
    expect(state.doc.toString()).toBe(expected + " 비교");
    expect(state.selection.main.head).toBe(expected.length);
  }
});
