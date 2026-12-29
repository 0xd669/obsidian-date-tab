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

const weekOffsets = new Map([
  ["지지난주", -2],
  ["지난주", -1],
  ["저번주", -1],
  ["이번주", 0],
  ["다음주", 1],
  ["다다음주", 2],
]);

const weekdayPattern =
  /((?:지지난|지난|저번|이번|다다음|다음)[ \t]*주(?:말)?|지난|다음)[ \t]*([월화수목금토일])요일$/u;

function matchWeekday(text: string): DateExpression | null {
  const match = weekdayPattern.exec(text);
  if (!match?.[1] || !match[2]) return null;
  const label = match[0];
  const period = match[1].replace(/[ \t]/g, "");
  const day = "월화수목금토일".indexOf(match[2]) + 1;
  if (period.endsWith("주말") && day < 6) return null;

  // An explicit week starts on Monday. Without 주, skip today's occurrence.
  const week = weekOffsets.get(period.replace(/주말$/, "주"));
  return {
    label,
    resolve(base) {
      let days = day - base.isoWeekday();
      if (week !== undefined) days += 7 * week;
      else if (period === "지난" && days >= 0) days -= 7;
      else if (period === "다음" && days <= 0) days += 7;
      return base.clone().add(days, "days");
    },
  };
}

function matchDay(text: string): DateExpression | null {
  for (const [label, days] of relativeDays) {
    if (!text.endsWith(label)) continue;
    return { label, resolve: (base) => base.clone().add(days, "days") };
  }
  return null;
}

export function matchDate(text: string): DateExpression | null {
  const match = matchWeekday(text) ?? matchDay(text);
  if (!match || attachedPrefix.test(text.slice(0, -match.label.length))) {
    return null;
  }
  return match;
}
