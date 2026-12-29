import type { Moment } from "moment";

export type ResolveDate = (base: Moment) => Moment;

interface DateExpression {
  label: string;
  resolve: ResolveDate;
}

export interface DateMatch extends DateExpression {
  particle: string;
}

type Unit = "days" | "weeks" | "months" | "years";

function shift(
  label: string,
  amount: number,
  unit: Unit = "days",
): DateExpression {
  return { label, resolve: (base) => base.clone().add(amount, unit) };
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
    if (text.endsWith(label)) return shift(label, days);
  }
  return null;
}

const units: Record<string, Unit> = {
  일: "days",
  주: "weeks",
  주일: "weeks",
  개월: "months",
  달: "months",
  년: "years",
};

const durations: Record<string, [number, Unit]> = {
  하루: [1, "days"],
  이틀: [2, "days"],
  사흘: [3, "days"],
  나흘: [4, "days"],
  닷새: [5, "days"],
  엿새: [6, "days"],
  이레: [7, "days"],
  여드레: [8, "days"],
  아흐레: [9, "days"],
  열흘: [10, "days"],
  보름: [15, "days"],
  일주일: [1, "weeks"],
  한주일: [1, "weeks"],
  한주: [1, "weeks"],
  한달: [1, "months"],
  반년: [6, "months"],
  일년: [1, "years"],
  한해: [1, "years"],
};

// Keep numeric matching bounded even on long lines of digits.
const durationPattern =
  /(?:(\d{1,16})[ \t]*(주일?|일|개월|달|년)|((?:한|일|반)[ \t]+(?:주일?|달|년|해)|[가-힣]{1,3}))[ \t]*(전|후|뒤)$/u;

function matchDuration(text: string): DateExpression | null {
  const match = durationPattern.exec(text);
  if (!match) return null;
  const [label, digits, unit, word, direction] = match;
  const sign = direction === "전" ? -1 : 1;
  if (word) {
    const duration = durations[word.replace(/[ \t]/g, "")];
    return duration ? shift(label, sign * duration[0], duration[1]) : null;
  }

  // Do not take the tail of a negative, decimal or comma-separated number.
  if (/(?:[+−-]|\d[.,])$/.test(text.slice(0, match.index))) return null;
  const amount = Number(digits);
  const parsedUnit = unit && units[unit];
  if (!parsedUnit || !Number.isSafeInteger(amount) || amount < 1) return null;
  return shift(label, sign * amount, parsedUnit);
}

// Only strip a recognized ending when the entire stem is a date expression.
const particlePattern =
  /(?:(?:에서부터|으로부터|로부터|부터|까지|보다|에서|으로|처럼|에|로|과|와)(?:는|도|만|의)?|만큼은?|만은|이라도|라도|이랑|랑|하고|조차|마저|에선|엔|은|는|이|가|을|를|의|도|만)$/u;

export function matchDate(input: string): DateMatch | null {
  const particle = particlePattern.exec(input)?.[0] ?? "";
  const text = input.slice(0, input.length - particle.length);
  const match = matchWeekday(text) ?? matchDuration(text) ?? matchDay(text);
  if (!match || attachedPrefix.test(text.slice(0, -match.label.length))) {
    return null;
  }
  return { ...match, particle };
}
