import { type Extension, Prec, type StateCommand } from "@codemirror/state";
import { keymap, ViewPlugin } from "@codemirror/view";
import { type App, editorInfoField } from "obsidian";
import { todayLinkTarget } from "../core/daily-notes";
import { linkToday } from "./link-today";

export function dateTab(app: App): Extension {
  const run = linkToday((state) => {
    const source = state.field(editorInfoField, false)?.file;
    return todayLinkTarget(app, source?.path ?? "");
  });
  return [Prec.high(keymap.of([{ key: "Tab", run }])), composingTab(run)];
}

// CodeMirror skips keymaps during IME composition, including the final 늘.
function composingTab(run: StateCommand): Extension {
  return ViewPlugin.define((view) => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Tab" || !view.composing || e.defaultPrevented) return;
      if (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
      if (run(view)) e.preventDefault();
    }

    view.contentDOM.addEventListener("keydown", onKeyDown);
    return {
      destroy() {
        view.contentDOM.removeEventListener("keydown", onKeyDown);
      },
    };
  });
}
