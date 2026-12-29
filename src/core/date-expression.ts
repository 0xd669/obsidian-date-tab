import type { Moment } from "moment";

export type ResolveDate = (base: Moment) => Moment;

export interface DateExpression {
  label: string;
  resolve: ResolveDate;
}

const relativeDays = new Map([
  ["그제", -2],
  ["그저께", -2],
  ["어제", -1],
  ["어저께", -1],
  ["오늘", 0],
  ["내일", 1],
  ["모레", 2],
  ["글피", 3],
]);

const attachedPrefix = /[\p{L}\p{N}\p{M}#\\[]$/u;

export function matchDate(text: string): DateExpression | null {
  for (const [label, days] of relativeDays) {
    if (!text.endsWith(label)) continue;
    if (attachedPrefix.test(text.slice(0, -label.length))) return null;
    return { label, resolve: (base) => base.clone().add(days, "days") };
  }
  return null;
}
