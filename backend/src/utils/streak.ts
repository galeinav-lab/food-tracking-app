// ── Streak math (pure, no DB) ──────────────────────────────────────────────
// The single source of truth for the calorie-goal streak. foodService.getStreak
// only gathers the data; every rule lives here.
//
// A day COUNTS when it was logged (logCount > 0) and its calories are within
// STREAK_TOLERANCE_PERCENT of that day's calorie target, above or below, inclusive.
// The target is the day's goalSnapshot.calories, else the current Goal. Exercise
// never moves the target.
//
// Today never breaks the streak: if today already counts it is included,
// otherwise the streak runs up to yesterday and today is "pending".
// Any past day that wasn't logged or missed the range ends the streak.

import { addDaysToDateString } from "./date-tz";

// ±10% of the day's calorie target. Kept as a whole percent so the inclusive
// bound compares exactly (no 1.1 × 2000 float noise).
export const STREAK_TOLERANCE_PERCENT = 10;

export type StreakTodayStatus = "not_logged" | "in_progress" | "reached" | "over";

// One logged day as foodService reads it from DailySummary.
export interface StreakDayInput {
    date: string; // YYYY-MM-DD
    logCount: number;
    calories: number;
    snapshotTarget?: number; // goalSnapshot.calories, when the day has one
}

export interface StreakMath {
    current: number;
    best: number;
    todayStatus: StreakTodayStatus;
}

type DayResult = "counts" | "under" | "over" | "not_logged";

// The day's own target, else the current goal. null when neither is a real number.
export function resolveDayTarget(snapshotTarget: number | undefined, currentTarget: number | null): number | null {
    if (typeof snapshotTarget === "number" && snapshotTarget > 0) return snapshotTarget;
    if (typeof currentTarget === "number" && currentTarget > 0) return currentTarget;
    return null;
}

function classifyDay(day: StreakDayInput | undefined, currentTarget: number | null): DayResult {
    if (!day || day.logCount <= 0) return "not_logged";
    const target = resolveDayTarget(day.snapshotTarget, currentTarget);
    if (target === null) return "under"; // logged, but there's no target to have reached
    const diffTimes100 = (day.calories - target) * 100;
    const allowed = STREAK_TOLERANCE_PERCENT * target;
    if (diffTimes100 > allowed) return "over";
    if (diffTimes100 < -allowed) return "under";
    return "counts";
}

function toTodayStatus(result: DayResult): StreakTodayStatus {
    if (result === "counts") return "reached";
    if (result === "over") return "over";
    if (result === "under") return "in_progress";
    return "not_logged";
}

/**
 * current: consecutive counting days ending today (if today counts) or yesterday.
 * best: the longest run of consecutive counting days ever (always ≥ current).
 * Days after `today` are ignored.
 */
export function computeStreak(days: StreakDayInput[], today: string, currentTarget: number | null): StreakMath {
    const byDate = new Map<string, StreakDayInput>();
    for (const d of days) if (d.date <= today) byDate.set(d.date, d);

    const counts = (date: string): boolean => classifyDay(byDate.get(date), currentTarget) === "counts";

    const todayResult = classifyDay(byDate.get(today), currentTarget);

    let current = 0;
    let cursor = todayResult === "counts" ? today : addDaysToDateString(today, -1);
    while (counts(cursor)) {
        current++;
        cursor = addDaysToDateString(cursor, -1);
    }

    // Longest run: walk the counting dates in order, extending a run while each
    // one is exactly the next calendar day after the previous.
    const countingDates = [...byDate.keys()].filter(counts).sort();
    let best = 0;
    let run = 0;
    let prev: string | null = null;
    for (const date of countingDates) {
        run = prev !== null && addDaysToDateString(prev, 1) === date ? run + 1 : 1;
        if (run > best) best = run;
        prev = date;
    }

    return { current, best: Math.max(best, current), todayStatus: toTodayStatus(todayResult) };
}
