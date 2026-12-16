// ── Streak card copy ───────────────────────────────────────────────────────
// Every motivational line the streak card can show, in one place. No AI calls.
//
// Tone: short, warm, a bit playful. Never guilt, never praise eating less, never
// suggest skipping food or exercising to make up for a day.
//
// The line is picked by TODAY's date (user tz), so it stays the same all day and
// doesn't change on every render. Picking a situation reads only the backend's
// streak response; there is no streak math here.
import { IStreak } from "../../models/streak";
import { dateStringToDayNumber } from "../../utils/date";

type Line = (ctx: { days: string }) => string;

export const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100] as const;
type Milestone = (typeof STREAK_MILESTONES)[number];

type Situation = "noStreak" | "notLogged" | "inProgress" | "reached" | "over" | `milestone${Milestone}`;

const LINES: Record<Situation, Line[]> = {
    // current is 0 and today hasn't reached the goal yet.
    noStreak: [
        () => "Every streak starts with day one. Today works.",
        () => "Log your meals and land near your goal. That's day one.",
        () => "No streak yet, and that's fine. Today's a great place to start.",
        () => "Day one is just a few meals away.",
        () => "Fresh start, zero pressure. Let's see what today brings.",
    ],
    // A streak up to yesterday; nothing logged today yet.
    notLogged: [
        ({ days }) => `${days} strong. Today's waiting for its first meal.`,
        () => "Your streak is warm. Log today's meals to keep it going.",
        () => "Today's still open, and your streak is right here.",
        () => "Whenever you're ready, today's page is waiting.",
        () => "Breakfast, brunch, whatever. Log it and today joins in.",
    ],
    // Logged today, still below the goal range.
    inProgress: [
        () => "Good start. There's still room on the plate today.",
        () => "Nice logging! A bit more fuel and today counts.",
        () => "Today's coming together. Your goal's within reach.",
        () => "Still time to enjoy a good meal and land on your goal.",
        () => "You're on your way. Keep listening to your hunger.",
    ],
    // Today is within the goal range.
    reached: [
        ({ days }) => `Today counts! ${days} in a row.`,
        () => "Right on target. Today's on the board.",
        ({ days }) => `Goal met. That's ${days} running.`,
        ({ days }) => `Look at you, ${days} and counting.`,
        () => "Today's a keeper. Enjoy the rest of your day.",
    ],
    // Today went above the goal range.
    over: [
        () => "Today ran a little over, and that's okay. Tomorrow's a fresh page.",
        () => "Some days are bigger days. Tomorrow's a new one.",
        () => "One day doesn't define you. Pick it back up tomorrow.",
        () => "No need to make up for it. Tomorrow is simply a new day.",
        () => "Life happens, and food is good. See you tomorrow.",
    ],
    milestone3: [
        () => "Three days in a row! A habit is forming.",
        () => "Day 3. You've found your rhythm.",
        () => "Three for three. Lovely.",
        () => "3 days strong. This is how it starts.",
    ],
    milestone7: [
        () => "A whole week! That's something to feel good about.",
        () => "7 days in a row. Your week, your way.",
        () => "One full week on track. Take a bow.",
        () => "Seven days running. That's a real streak.",
    ],
    milestone14: [
        () => "Two weeks! This is becoming second nature.",
        () => "14 days in a row. Steady and strong.",
        () => "A fortnight on track. Nicely done.",
        () => "Two weeks of showing up for yourself.",
    ],
    milestone30: [
        () => "30 days! A whole month of looking after yourself.",
        () => "One month in a row. That's a habit now.",
        () => "A 30-day streak. Seriously impressive.",
        () => "A month of steady days. Be proud of that.",
    ],
    milestone50: [
        () => "50 days! Half a hundred, all yours.",
        () => "Fifty in a row. You make it look easy.",
        () => "A 50-day streak. That's dedication.",
        () => "Fifty days of showing up. Wow.",
    ],
    milestone100: [
        () => "100 days! Triple digits, absolutely legendary.",
        () => "One hundred days in a row. Take that in.",
        () => "A 100-day streak. This is who you are now.",
        () => "A hundred days strong. Celebrate yourself today.",
    ],
};

const SITUATION_ORDER = Object.keys(LINES) as Situation[];

function isMilestone(n: number): n is Milestone {
    return (STREAK_MILESTONES as readonly number[]).includes(n);
}

function situationFor({ current, todayStatus }: IStreak): Situation {
    // An "over" day always gets the gentle line, even mid-milestone.
    if (todayStatus === "over") return "over";
    if (isMilestone(current)) return `milestone${current}`;
    if (todayStatus === "reached") return "reached";
    if (current === 0) return "noStreak";
    return todayStatus === "in_progress" ? "inProgress" : "notLogged";
}

export const formatDays = (n: number): string => `${n} ${n === 1 ? "day" : "days"}`;

/** One line for this streak, stable for the whole of `today` (YYYY-MM-DD). */
export function pickStreakLine(streak: IStreak, today: string): string {
    const situation = situationFor(streak);
    const lines = LINES[situation];
    // Offset by situation so two situations don't land on the same slot every day.
    const index = (dateStringToDayNumber(today) + SITUATION_ORDER.indexOf(situation)) % lines.length;
    return lines[index]({ days: formatDays(streak.current) });
}

/** The one success toast for the moment today first counts. */
export function streakReachedToast(current: number): string {
    return current === 1 ? "Goal reached! Your streak starts today." : `Goal reached! ${formatDays(current)} in a row.`;
}
