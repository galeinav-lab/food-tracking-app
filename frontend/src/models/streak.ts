// Mirrors backend StreakResult (GET /api/food/streak). The backend owns every
// streak rule — the frontend does NO streak math, it only renders this.

export type StreakTodayStatus = "not_logged" | "in_progress" | "reached" | "over";

export interface IStreak {
    current: number; // days in a row, up to today if today counts, else up to yesterday
    best: number; // longest run ever (always >= current)
    todayStatus: StreakTodayStatus; // "over" = above the ±10% range
}
