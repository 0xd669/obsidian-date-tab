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

test("qualified weeks always run Monday through Sunday across years", () => {
  const days = ["월", "화", "수", "목", "금", "토", "일"];
  for (const [period, monday] of [
    ["지지난주", "2026-12-14"],
    ["지난 주", "2026-12-21"],
    ["저번주", "2026-12-21"],
    ["이번 주", "2026-12-28"],
    ["다음주", "2027-01-04"],
    ["다다음 주", "2027-01-11"],
  ] as const) {
    for (const [i, day] of days.entries()) {
      const expected = moment(monday).add(i, "days").format("YYYY-MM-DD");
      for (const base of ["2026-12-28", "2027-01-01", "2027-01-03"]) {
        checkDate(period + " " + day + "요일", base, expected);
      }
    }
  }
});

test("지난 and 다음 alone mean strictly previous and next weekday", () => {
  checkDate("지난 금요일", "2027-01-01", "2026-12-25");
  checkDate("다음 금요일", "2027-01-01", "2027-01-08");
  checkDate("지난 월요일", "2027-01-01", "2026-12-28");
  checkDate("다음 일요일", "2027-01-01", "2027-01-03");
  checkDate("다음 주 일요일", "2027-01-01", "2027-01-10");
  checkDate("지난토요일", "2027-01-01", "2026-12-26");
});

test("preserves typed spacing and requires an unambiguous weekday", () => {
  for (const expression of [
    "다음주월요일",
    "다음 주 월요일",
    "다음주  월요일",
  ]) {
    checkDate(expression, "2026-12-28", "2027-01-04");
  }
  checkDate("이번 주말 토요일", "2027-01-01", "2027-01-02");
  for (const input of [
    "월요일",
    "다음 주",
    "이번주말",
    "이번 주말 화요일",
    "다음주\n월요일",
    "그다음 주 월요일",
    "#지난 주 월요일",
  ]) {
    expect(matchDate(input)).toBeNull();
  }
});
