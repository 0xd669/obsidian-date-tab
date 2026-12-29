import { expect, test } from "bun:test";
import { moment } from "../test/moment";
import { matchDate } from "./date-expression";

function checkDate(label: string, from: string, to: string, particle = "") {
  const base = moment(from, "YYYY-MM-DD", true);
  const match = matchDate("일정은 " + label + particle);
  expect(match?.label).toBe(label);
  expect(match?.particle).toBe(particle);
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
    "e\u0301오늘",
    "A\uFE0F오늘",
    "#\uFE0F오늘",
    "#모레",
    "\\글피",
    "[[어제",
    "오늘 ",
  ]) {
    expect(matchDate(input)).toBeNull();
  }
});

test("emoji presentation selectors do not hide a date boundary", () => {
  for (const icon of ["📅", "🗓️", "☀\uFE0E"]) {
    const match = matchDate(icon + "다음 주 월요일에는");
    expect(match?.label).toBe("다음 주 월요일");
    expect(match?.particle).toBe("에는");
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
  checkDate("다다음\t주말 일요일", "2027-01-01", "2027-01-17", "에는");
  for (const input of [
    "월요일",
    "다음 주",
    "이번주말",
    "이번 주말 화요일",
    "저번 월요일",
    "다음 달 금요일",
    "지난해 일요일",
    "다음주\n월요일",
    "그다음 주 월요일",
    "#지난 주 월요일",
  ]) {
    expect(matchDate(input)).toBeNull();
  }
});

test("numeric periods use calendar units and keep the input spacing", () => {
  const base = "2026-12-28";
  for (const [label, expected] of [
    ["3일 전", "2026-12-25"],
    ["5일뒤", "2027-01-02"],
    ["10 일 후", "2027-01-07"],
    ["100일 전", "2026-09-19"],
    ["1주 전", "2026-12-21"],
    ["2주뒤", "2027-01-11"],
    ["3 주일 후", "2027-01-18"],
    ["1개월 전", "2026-11-28"],
    ["3개월  뒤", "2027-03-28"],
    ["6달 후", "2027-06-28"],
    ["1년 전", "2025-12-28"],
    ["2년뒤", "2028-12-28"],
  ] as const)
    checkDate(label, base, expected);
});

test("periods crossing short months and leap years clamp to the last day", () => {
  checkDate("1개월 전", "2028-03-31", "2028-02-29");
  checkDate("한 달 뒤", "2027-01-31", "2027-02-28");
  checkDate("일 년 전", "2028-02-29", "2027-02-28");
  checkDate("1년 후", "2028-02-29", "2029-02-28");
  checkDate("반년 전", "2028-08-31", "2028-02-29");
  checkDate("1개월 뒤", "2000-01-31", "2000-02-29");
  checkDate("1개월 뒤", "2100-01-31", "2100-02-28");
  checkDate("한 해 전 오늘", "2100-03-01", "2099-03-01", "과");
});

test("Korean duration words support all three directions", () => {
  for (const [index, word] of [
    "하루",
    "이틀",
    "사흘",
    "나흘",
    "닷새",
    "엿새",
    "이레",
    "여드레",
    "아흐레",
    "열흘",
  ].entries()) {
    const base = "2026-12-15";
    checkDate(
      word + " 전",
      base,
      "2026-12-" + String(14 - index).padStart(2, "0"),
    );
    checkDate(word + "후", base, "2026-12-" + (16 + index));
    checkDate(word + " 뒤", base, "2026-12-" + (16 + index));
  }
  checkDate("보름 후", "2026-12-20", "2027-01-04");
  checkDate("일주일 전", "2026-12-20", "2026-12-13");
  checkDate("한 주 후", "2026-12-20", "2026-12-27");
  checkDate("한  주일 뒤", "2026-12-20", "2026-12-27");
  checkDate("한해 뒤", "2026-12-20", "2027-12-20");
});

test("skips ambiguous or invalid amounts and unrelated text", () => {
  for (const text of [
    "일 전",
    "개월 후",
    "2주",
    "3시간 뒤",
    "0일 전",
    "-2주 뒤",
    "+4일 후",
    "1.5일 전",
    "10,003일 전",
    "1,000일 후",
    "D3일 전",
    "제2주 후",
    "#2일뒤",
    "3일\n전",
    "99999999999999999일 뒤",
    "마흔 전",
    "아침 일찍",
    "후",
  ])
    expect(matchDate(text)).toBeNull();
});

test("never uses just the final digits of a decimal or fraction", () => {
  for (const number of [
    ".5",
    "-.5",
    "+.5",
    "0.5",
    "1/2",
    "3⁄4",
    "1 / 2",
    "1∕2",
  ]) {
    expect(matchDate(`(${number}개월 후`)).toBeNull();
    expect(matchDate(`${number}년 전 오늘은`)).toBeNull();
  }
  expect(matchDate("계획/2주 뒤")?.label).toBe("2주 뒤");
  expect(matchDate("1/2에 결정, 3일 뒤")?.label).toBe("3일 뒤");
});

test("a numeric range is not a single date, even with a trailing 오늘", () => {
  for (const range of ["3~5", "3 ∼ 5", "3～5", "3 - 5", "3–5", "3 — 5"]) {
    expect(matchDate(range + "일 후")).toBeNull();
    expect(matchDate(range + "년 전 오늘도")).toBeNull();
  }
  for (const prefix of ["- ", "1. ", "할 일 - ", "약 "]) {
    expect(matchDate(prefix + "3일 후")?.label).toBe("3일 후");
  }
});

test("a long number cannot be truncated to a safe-looking duration", () => {
  const digits = "0".repeat(10000);
  expect(matchDate(digits + "1주일 후 오늘도")).toBeNull();
  expect(matchDate(digits + " 1주일 후 오늘도")?.label).toBe("1주일 후 오늘");
});

test("recognizes particles and common combinations without changing the date", () => {
  for (const [label, particle, target] of [
    ["오늘", "은", "2026-12-28"],
    ["어제", "는", "2026-12-27"],
    ["내일", "도", "2026-12-29"],
    ["오늘", "부터", "2026-12-28"],
    ["모레", "까지", "2026-12-30"],
    ["모레", "까지의", "2026-12-30"],
    ["어제", "보다", "2026-12-27"],
    ["다음 주 월요일", "에", "2027-01-04"],
    ["내일", "부터는", "2026-12-29"],
    ["지난주 수요일", "에는", "2026-12-23"],
    ["3일 뒤", "까지도", "2026-12-31"],
    ["한 달 전", "으로부터", "2026-11-28"],
    ["이틀 후", "만큼은", "2026-12-30"],
  ] as const)
    checkDate(label, "2026-12-28", target, particle);
});

test("does not treat arbitrary suffixes or detached particles as a trigger", () => {
  for (const text of [
    "오늘날",
    "오늘 은",
    "오늘인데",
    "오늘은요",
    "모레까지일정",
    "내일모레는",
    "어제오늘은",
    "은",
    "다음 주에는",
    "수요일에",
    "3일이",
    "태그오늘은",
    "#내일도",
  ])
    expect(matchDate(text)).toBeNull();
});

test("the longest same-day expression includes today in its alias", () => {
  for (const [label, expected] of [
    ["지난주 오늘", "2026-12-21"],
    ["저번 주 오늘", "2026-12-21"],
    ["다음 주 오늘", "2027-01-04"],
    ["지지난주오늘", "2026-12-14"],
    ["지난달 오늘", "2026-11-28"],
    ["다음 달 오늘", "2027-01-28"],
    ["다다음달 오늘", "2027-02-28"],
    ["작년 오늘", "2025-12-28"],
    ["지난해 오늘", "2025-12-28"],
    ["재작년  오늘", "2024-12-28"],
    ["올해 오늘", "2026-12-28"],
    ["내년오늘", "2027-12-28"],
    ["내후년 오늘", "2028-12-28"],
    ["3년 전 오늘", "2023-12-28"],
    ["2년뒤오늘", "2028-12-28"],
    ["한 달 전 오늘", "2026-11-28"],
    ["일주일 후 오늘", "2027-01-04"],
    ["다다음 해 오늘", "2028-12-28"],
    ["이번 달 오늘", "2026-12-28"],
  ] as const)
    checkDate(label, "2026-12-28", expected);
});

test("preserves the end of short months, including leap days", () => {
  checkDate("지난달 오늘", "2028-03-31", "2028-02-29");
  checkDate("다음 달 오늘", "2027-01-31", "2027-02-28");
  checkDate("작년 오늘", "2028-02-29", "2027-02-28");
  checkDate("4년 전 오늘", "2028-02-29", "2024-02-29");
});

test("invalid numbers and attached prefixes block a shorter 오늘 match", () => {
  for (const text of [
    "0년 전 오늘",
    "-3년 전 오늘",
    "1.5년 후 오늘",
    "1,000일 전 오늘은",
    "−1주일 뒤 오늘",
    "9007199254740992개월 후 오늘",
    "#작년 오늘",
    "그작년 오늘",
    "그다음 주 오늘도",
  ]) {
    expect(matchDate(text)).toBeNull();
  }
});

test("ordinary words before 오늘 do not become part of the date", () => {
  for (const [text, particle] of [
    ["회의 후 오늘", ""],
    ["발표 전 오늘은", "은"],
    ["퇴근 뒤 오늘부터", "부터"],
  ] as const) {
    const match = matchDate(text);
    expect(match?.label).toBe("오늘");
    expect(match?.particle).toBe(particle);
  }
});
