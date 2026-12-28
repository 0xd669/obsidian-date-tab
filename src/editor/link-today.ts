import { syntaxTree } from "@codemirror/language";
import type { EditorState, StateCommand } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

const label = "오늘";
const attachedPrefix = /[\p{L}\p{N}\p{M}#\\[]$/u;
const protectedSyntax = /code|frontmatter|link|url|hashtag|comment|math|table/i;

function isPlainText(state: EditorState, pos: number): boolean {
  const cursor = syntaxTree(state).resolveInner(pos, -1).cursor();
  do {
    if (protectedSyntax.test(cursor.name)) return false;
  } while (cursor.parent());
  return true;
}

export function linkToday(
  getTarget: (state: EditorState) => string | null,
): StateCommand {
  return ({ state, dispatch }) => {
    const { main, ranges } = state.selection;
    if (state.readOnly || !state.facet(EditorView.editable)) return false;
    if (ranges.length !== 1 || !main.empty) return false;

    const to = main.head;
    const from = to - label.length;
    if (from < 0 || state.sliceDoc(from, to) !== label) return false;
    // The previous Unicode character may span two UTF-16 code units.
    const before = state.sliceDoc(Math.max(0, from - 2), from);
    if (attachedPrefix.test(before) || !isPlainText(state, to)) return false;

    const target = getTarget(state);
    if (!target) return false;
    const insert = `[[${target}|${label}]]`;
    dispatch(
      state.update({
        changes: { from, to, insert },
        selection: { anchor: from + insert.length },
        userEvent: "input.complete",
        scrollIntoView: true,
      }),
    );
    return true;
  };
}
