import { Plugin } from "obsidian";
import { dateTab } from "./editor/date-tab";

export default class DateTabPlugin extends Plugin {
  onload(): void {
    this.registerEditorExtension(dateTab(this.app));
  }
}
