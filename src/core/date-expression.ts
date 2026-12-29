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

const relativeDays = Object.entries({
  그제: -2,
  그저께: -2,
  어제: -1,
  어저께: -1,
  오늘: 0,
  내일: 1,
  모레: 2,
  글피: 3,
});

function matchDay(text: string): DateExpression | null {
  for (const [label, days] of relativeDays) {
    if (text.endsWith(label)) return shift(label, days);
  }
  return null;
}

const periodOffsets: Record<string, number> = {
  지지난: -2,
  지난: -1,
  저번: -1,
  이번: 0,
  다음: 1,
  다다음: 2,
};

const yearOffsets: Record<string, number> = {
  재작년: -2,
  작년: -1,
  올해: 0,
  내년: 1,
  내후년: 2,
};

// Build each pattern once from the same Korean words used for lookup.
const qualifiers = Object.keys(periodOffsets).join("|");
const years = Object.keys(yearOffsets).join("|");
const weekdays = "월화수목금토일";
const weekdayPattern = new RegExp(
  `(${qualifiers})[ \t]*(?:(주말|주)[ \t]*)?([${weekdays}])요일$`,
  "u",
);

function matchWeekday(text: string): DateExpression | null {
  const match = weekdayPattern.exec(text);
  if (!match) return null;
  const [label, when, week, day] = match;
  if (!when || !day) return null;
  const offset = periodOffsets[when];
  if (offset === undefined) return null;

  const weekday = weekdays.indexOf(day) + 1;
  if (week === "주말" && weekday < 6) return null;
  if (!week && when !== "지난" && when !== "다음") return null;

  // An explicit week starts on Monday. Without 주, skip today's occurrence.
  return {
    label,
    resolve(base) {
      let days = weekday - base.isoWeekday();
      if (week) days += 7 * offset;
      else if (when === "지난" && days >= 0) days -= 7;
      else if (when === "다음" && days <= 0) days += 7;
      return base.clone().add(days, "days");
    },
  };
}

const sameDayPattern = new RegExp(
  `(?:(${years})|(${qualifiers})[ \t]*([주달해]))[ \t]*오늘$`,
  "u",
);

function matchSameDay(text: string): DateExpression | null {
  const match = sameDayPattern.exec(text);
  if (!match) return null;
  const [label, year, when = "", period] = match;
  const offset = year ? yearOffsets[year] : periodOffsets[when];
  if (offset === undefined) return null;
  if (period === "주") return shift(label, offset, "weeks");
  if (period === "달") return shift(label, offset, "months");
  return shift(label, offset, "years");
}

const numericUnits: Record<string, Unit> = {
  일: "days",
  주: "weeks",
  주일: "weeks",
  개월: "months",
  달: "months",
  년: "years",
};

const namedDurations: Record<string, [number, Unit]> = {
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

const directionPattern = /([전후뒤])(?:[ \t]*오늘)?$/u;
// Keep numeric matching bounded even on long lines of digits.
const numericDuration = new RegExp(
  `([0-9]{1,16})[ \t]*(${Object.keys(numericUnits).join("|")})[ \t]*$`,
  "u",
);
// Don't turn the tail of .5, 1/2 or 3~5 into a whole number.
const partialNumber = /(?:[-+−.]|\d,|\d[ \t]*[-/⁄∕~∼～–—][ \t]*)$/u;
const wordDuration =
  /(?:[한일반][ \t]+(?:주일?|달|년|해)|[가-힣]{1,3})[ \t]*$/u;

function matchExpression(text: string): DateExpression | null {
  const direction = directionPattern.exec(text);
  if (!direction) {
    return matchWeekday(text) ?? matchSameDay(text) ?? matchDay(text);
  }

  const before = text.slice(0, direction.index);
  const sign = direction[1] === "전" ? -1 : 1;
  const numeric = numericDuration.exec(before);
  if (numeric) {
    // Reject invalid numbers outright. "0년 전 오늘" must not link 오늘.
    const [, digits, name] = numeric;
    const amount = Number(digits);
    const unit = name && numericUnits[name];
    if (!unit || !Number.isSafeInteger(amount) || amount < 1) return null;
    if (partialNumber.test(before.slice(0, numeric.index))) return null;
    return shift(text.slice(numeric.index), sign * amount, unit);
  }

  const word = wordDuration.exec(before);
  // An ordinary word, as in "회의 후 오늘", still allows 오늘.
  const duration = word && namedDurations[word[0].replace(/[ \t]/g, "")];
  if (!duration) return matchDay(text);
  const [amount, unit] = duration;
  return shift(text.slice(word.index), sign * amount, unit);
}

const attachedPrefix = /[\p{L}\p{N}\p{M}#\\[]$/u;
const particlePattern =
  /(?:(?:에서부터|으로부터|로부터|부터|까지|보다|에서|으로|처럼|에|로|과|와)(?:는|도|만|의)?|만큼은?|만은|이라도|라도|이랑|랑|하고|조차|마저|에선|엔|은|는|이|가|을|를|의|도|만)$/u;

export function matchDate(input: string): DateMatch | null {
  const particle = particlePattern.exec(input);
  const text = input.slice(0, particle?.index);
  const match = matchExpression(text);
  if (!match) return null;
  // Check the character before an emoji presentation selector, e.g. 🗓️.
  const before = text
    .slice(0, -match.label.length)
    .replace(/[\uFE0E\uFE0F]$/u, "");
  if (attachedPrefix.test(before)) return null;
  return { ...match, particle: particle?.[0] ?? "" };
}
