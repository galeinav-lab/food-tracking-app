import {
    addDaysToDateString,
    addMonthsToDateString,
    dateStringToDayNumber,
    formatDateLabel,
    getWeekRange,
    todayInTimeZone,
} from "./date";

afterEach(() => jest.useRealTimers());

test("today is the day in the user's timezone", () => {
    jest.useFakeTimers("modern").setSystemTime(new Date("2026-01-05T22:30:00Z"));
    expect(todayInTimeZone("UTC")).toBe("2026-01-05");
    expect(todayInTimeZone("Asia/Jerusalem")).toBe("2026-01-06");
    expect(todayInTimeZone("America/New_York")).toBe("2026-01-05");
});

test("weeks run Sunday to Saturday, across a year end too", () => {
    const week = { start: "2026-06-14", end: "2026-06-20" };
    expect(["2026-06-14", "2026-06-17", "2026-06-20"].map(getWeekRange)).toEqual([week, week, week]);
    expect(getWeekRange("2027-01-01")).toEqual({ start: "2026-12-27", end: "2027-01-02" });
});

test("adding days and months crosses month ends, leap years and clock changes", () => {
    expect(addDaysToDateString("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysToDateString("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDaysToDateString("2026-03-26", 2)).toBe("2026-03-28"); // the clock changes on the 27th in Israel
    expect(addDaysToDateString("2026-10-24", 2)).toBe("2026-10-26"); // and back on the 25th
    expect(addMonthsToDateString("2026-12-15", 1)).toBe("2027-01-15");
});

test("day numbers are one apart", () => {
    expect(dateStringToDayNumber("2026-03-28") - dateStringToDayNumber("2026-03-27")).toBe(1);
});

test("a label never shifts to the day before", () => {
    expect(formatDateLabel("2026-06-01")).toMatch(/\b1\b/);
});
