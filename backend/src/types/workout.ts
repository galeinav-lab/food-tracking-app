import { IWorkoutSession, IWorkoutSet } from "../models/workout-session";
import { ExerciseKind, MuscleGroup } from "../models/strength-exercise";
import { DatedBest, NewRecord, ProgressPoint, Suggestion, WeekStats } from "../utils/workout-stats";

// ── Sessions ───────────────────────────────────────────────────────────────

export interface WorkoutCardioInput {
    minutes: number;
    distanceKm?: number;
    calories?: number;
    addToBurn: boolean;
}

// Exactly one of sets / cardio, matching the exercise's kind.
export interface WorkoutEntryInput {
    exerciseId: string;
    sets?: IWorkoutSet[];
    cardio?: WorkoutCardioInput;
}

// PUT /api/workouts/sessions/:id
export interface UpdateSessionInput {
    date: string; // YYYY-MM-DD, never in the future (user tz)
    name?: string;
    entries: WorkoutEntryInput[];
}

// POST /api/workouts/sessions
export interface CreateSessionInput extends UpdateSessionInput {
    routineId?: string;
    routineDayId?: string;
}

export interface SessionListQuery {
    from?: string;
    to?: string;
    limit?: number;
}

// Returned by every single-session read and save: what the detail screen shows.
export interface SessionResult {
    session: IWorkoutSession;
    records: NewRecord[]; // new bests this workout set at the time
    numberInWeek: number; // 1 = first workout of its Sun–Sat week
}

// ── Last time, suggestion, prefill ─────────────────────────────────────────

export interface LastTime {
    date: string | null; // null = the library row's old numbers, not a logged workout
    sets?: IWorkoutSet[];
    cardio?: { minutes: number; distanceKm?: number; calories?: number };
}

export interface ExerciseLast {
    exerciseId: string;
    name: string;
    kind: ExerciseKind;
    muscleGroup?: MuscleGroup;
    last: LastTime | null;
    suggestion: Suggestion | null; // strength only
}

export interface PrefillItem extends ExerciseLast {
    targetSets?: number;
    repMin?: number;
    repMax?: number;
    targetMinutes?: number;
}

export interface PrefillResult {
    routineId: string;
    routineDayId: string;
    dayName: string;
    items: PrefillItem[];
}

// ── Stats ──────────────────────────────────────────────────────────────────

export interface WeekSummaryResult {
    weekStart: string;
    weekEnd: string;
    thisWeek: WeekStats;
    lastWeek: WeekStats;
    records: NewRecord[];
}

export type ProgressRange = "1m" | "3m" | "6m" | "1y" | "all";

export interface ProgressHistoryRow {
    sessionId: string;
    date: string;
    sets?: IWorkoutSet[];
    cardio?: { minutes: number; distanceKm?: number; calories?: number };
}

export interface ExerciseProgressResult {
    exerciseId: string;
    name: string;
    kind: ExerciseKind;
    muscleGroup?: MuscleGroup;
    totalWorkouts: number;
    firstDate: string | null;
    series: ProgressPoint[]; // within the range, oldest first
    records: DatedBest[]; // all time
    history: ProgressHistoryRow[]; // all time, newest first
}
