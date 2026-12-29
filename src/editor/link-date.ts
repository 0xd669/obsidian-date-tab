import { syntaxTree } from "@codemirror/language";
import type { EditorState, StateCommand } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { matchDate, type ResolveDate } from "../core/date-expression";

const protectedSyntax = /code|frontmatter|link|url|hashtag|comment|math|table/i;

function isPlainText(state: EditorState, pos: number): boolean {
  const cursor = syntaxTree(state).resolveInner(pos, -1).cursor();
  do {
    if (protectedSyntax.test(cursor.name)) return false;
  } while (cursor.parent());
  return true;
}

export function linkDate(
  getTarget: (state: EditorState, resolveDate: ResolveDate) => string | null,
): StateCommand {
  return ({ state, dispatch }) => {
    const { main, ranges } = state.selection;
    if (state.readOnly || !state.facet(EditorView.editable)) return false;
    if (ranges.length !== 1 || !main.empty) return false;

    const { head } = main;
    const match = matchDate(state.sliceDoc(state.doc.lineAt(head).from, head));
    if (!match) return false;

    const { label, resolve, particle } = match;
    const to = head - particle.length;
    const from = to - label.length;
    // A multi-word expression may start inside a URL and end in plain text.
    if (!isPlainText(state, from + 1) || !isPlainText(state, head))
      return false;
    const target = getTarget(state, resolve);
    if (!target) return false;
    const insert = `[[${target}|${label}]]`;
    dispatch(
      state.update({
        changes: { from, to, insert },
        selection: { anchor: from + insert.length + particle.length },
        userEvent: "input.complete",
        scrollIntoView: true,
      }),
    );
    return true;
  };
}
