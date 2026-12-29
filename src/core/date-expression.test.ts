import { expect, test } from "bun:test";
import { moment } from "../test/moment";
import { matchDate } from "./date-expression";

function checkDate(label: string, from: string, to: string) {
  const base = moment(from, "YYYY-MM-DD", true);
  const match = matchDate("일정은 " + label);
  expect(match?.label).toBe(label);
  expect(match?.resolve(base).format("YYYY-MM-DD")).toBe(to);
  expect(base.format("YYYY-MM-DD")).toBe(from);
}

test("relative days include both forms of yesterday and two days ago", () => {
  for (const [label, day] of [
    ["그제", "2026-12-30"],
    ["그저께", "2026-12-30"],
    ["어제", "2026-12-31"],
    ["어저께", "2026-12-31"],
    ["오늘", "2027-01-01"],
    ["내일", "2027-01-02"],
    ["모레", "2027-01-03"],
    ["글피", "2027-01-04"],
  ] as const)
    checkDate(label, "2027-01-01", day);
  checkDate("내일", "2028-02-28", "2028-02-29");
});

test("does not convert a word fragment, tag or escaped text", () => {
  for (const input of [
    "엊그제",
    "내일모레",
    "어제오늘",
    "abc내일",
    "1어제",
    "𐐀오늘",
    "#모레",
    "\\글피",
    "[[어제",
    "오늘 ",
  ]) {
    expect(matchDate(input)).toBeNull();
  }
});
