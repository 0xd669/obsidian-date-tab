import { type Extension, Prec, type StateCommand } from "@codemirror/state";
import { keymap, ViewPlugin } from "@codemirror/view";
import { type App, editorInfoField } from "obsidian";
import { dailyNoteLinkTarget } from "../core/daily-notes";
import { linkDate } from "./link-date";

export function dateTab(app: App): Extension {
  const run = linkDate((state, resolveDate) => {
    const source = state.field(editorInfoField, false)?.file;
    return dailyNoteLinkTarget(app, source?.path ?? "", resolveDate);
  });
  return [Prec.high(keymap.of([{ key: "Tab", run }])), composingTab(run)];
}

// CodeMirror skips keymaps while the last Korean syllable is still composing.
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
