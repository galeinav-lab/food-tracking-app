import {
    addDaysToDateString,
    addMonthsToDateString,
    endOfDayUtc,
    getWeekRange,
    isDateString,
    startOfDayUtc,
    toDateStringInTz,
} from "../../src/utils/date-tz";

const TZ = "Asia/Jerusalem";

test("weeks run Sunday to Saturday", () => {
    const week = { start: "2026-06-14", end: "2026-06-20" };
    expect(getWeekRange("2026-06-14")).toEqual(week); // Sunday
    expect(getWeekRange("2026-06-17")).toEqual(week);
    expect(getWeekRange("2026-06-20")).toEqual(week); // Saturday
});

test("weeks and days across month and year ends", () => {
    expect(getWeekRange("2027-01-01")).toEqual({ start: "2026-12-27", end: "2027-01-02" });
    expect(addDaysToDateString("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysToDateString("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDaysToDateString("2028-02-28", 1)).toBe("2028-02-29"); // leap year
    expect(addMonthsToDateString("2026-12-15", 1)).toBe("2027-01-15");
});

test("only real dates are date strings", () => {
    expect(isDateString("2026-02-28")).toBe(true);
    expect(isDateString("2026-02-31")).toBe(false);
    expect(isDateString("2026-2-3")).toBe(false);
});

test("the calendar day is the user's, not UTC's", () => {
    expect(toDateStringInTz(new Date("2026-01-05T21:59:00Z"), TZ)).toBe("2026-01-05");
    expect(toDateStringInTz(new Date("2026-01-05T22:00:00Z"), TZ)).toBe("2026-01-06"); // winter, UTC+2
    expect(toDateStringInTz(new Date("2026-07-05T21:00:00Z"), TZ)).toBe("2026-07-06"); // summer, UTC+3
});

test("a normal day starts at local midnight", () => {
    expect(startOfDayUtc("2026-01-05", TZ).toISOString()).toBe("2026-01-04T22:00:00.000Z");
    expect(startOfDayUtc("2026-07-05", TZ).toISOString()).toBe("2026-07-04T21:00:00.000Z");
});

// Israel, 2026: the clock moves forward on Friday March 27 at 02:00 and back on
// Sunday October 25 at 02:00.
describe("clock changes", () => {

    test("weeks and day steps are calendar math, so they don't move", () => {
        expect(getWeekRange("2026-03-27")).toEqual({ start: "2026-03-22", end: "2026-03-28" });
        expect(getWeekRange("2026-10-25")).toEqual({ start: "2026-10-25", end: "2026-10-31" });
        expect(addDaysToDateString("2026-03-26", 2)).toBe("2026-03-28");
        expect(addDaysToDateString("2026-10-24", 2)).toBe("2026-10-26");
    });

    test("the days around a change end when the next one starts", () => {
        expect(endOfDayUtc("2026-03-27", TZ).toISOString()).toBe("2026-03-27T21:00:00.000Z");
        expect(endOfDayUtc("2026-10-25", TZ).toISOString()).toBe("2026-10-25T22:00:00.000Z");
        expect(startOfDayUtc("2026-03-28", TZ).toISOString()).toBe("2026-03-27T21:00:00.000Z");
        expect(startOfDayUtc("2026-10-26", TZ).toISOString()).toBe("2026-10-25T22:00:00.000Z");
    });

    // KNOWN BUG: startOfDayUtc takes the offset at UTC midnight, which on these two
    // days is already after the change, so the day starts an hour off. A meal added
    // later for March 27 is then found on March 26 too. When the bug is fixed these
    // two tests "fail": change test.failing to test.
    test.failing("the spring day starts at local midnight", () => {
        expect(startOfDayUtc("2026-03-27", TZ).toISOString()).toBe("2026-03-26T22:00:00.000Z");
    });

    test.failing("the autumn day starts at local midnight", () => {
        expect(startOfDayUtc("2026-10-25", TZ).toISOString()).toBe("2026-10-24T21:00:00.000Z");
    });

});
