import { StreakDayInput, computeStreak } from "../../src/utils/streak";

const TODAY = "2026-03-10";
const TARGET = 2000;
const day = (date: string, calories = TARGET): StreakDayInput => ({ date, logCount: 1, calories });

test("exactly 10% over or under still counts, one calorie more doesn't", () => {
    expect(computeStreak([day(TODAY, 2200)], TODAY, TARGET)).toMatchObject({ current: 1, todayStatus: "reached" });
    expect(computeStreak([day(TODAY, 1800)], TODAY, TARGET)).toMatchObject({ current: 1, todayStatus: "reached" });
    expect(computeStreak([day(TODAY, 2201)], TODAY, TARGET)).toMatchObject({ current: 0, todayStatus: "over" });
    expect(computeStreak([day(TODAY, 1799)], TODAY, TARGET)).toMatchObject({ current: 0, todayStatus: "in_progress" });
});

test("today is pending: it never breaks the streak", () => {
    const past = [day("2026-03-08"), day("2026-03-09")];
    expect(computeStreak(past, TODAY, TARGET)).toEqual({ current: 2, best: 2, todayStatus: "not_logged" });
    expect(computeStreak([...past, day(TODAY, 500)], TODAY, TARGET)).toEqual({ current: 2, best: 2, todayStatus: "in_progress" });
    expect(computeStreak([...past, day(TODAY)], TODAY, TARGET)).toEqual({ current: 3, best: 3, todayStatus: "reached" });
});

test("a missed day ends it, and best keeps the longest run", () => {
    const days = [
        ...["2026-02-27", "2026-02-28", "2026-03-01", "2026-03-02"].map((date) => day(date)), // across a month end
        // 2026-03-03 wasn't logged
        ...["2026-03-08", "2026-03-09"].map((date) => day(date)),
    ];
    expect(computeStreak(days, TODAY, TARGET)).toEqual({ current: 2, best: 4, todayStatus: "not_logged" });
    expect(computeStreak([day("2026-03-07"), day("2026-03-08")], TODAY, TARGET)).toMatchObject({ current: 0, best: 2 });
});

test("a day is judged by the target it was logged under", () => {
    const old = { ...day("2026-03-09", 1500), snapshotTarget: 1500 };
    expect(computeStreak([old], TODAY, TARGET).current).toBe(1);
});

test("no days at all", () => {
    expect(computeStreak([], TODAY, null)).toEqual({ current: 0, best: 0, todayStatus: "not_logged" });
});
