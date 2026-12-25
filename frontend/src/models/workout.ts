import { ExerciseKind, MuscleGroup } from "./strength";

// Mirrors backend models/workout-session.ts and types/workout.ts.

export interface IWorkoutSet {
    weightKg: number; // 0 = bodyweight
    reps: number;
    rir?: number; // reps in reserve, 0–10
}

export interface IWorkoutCardio {
    minutes: number;
    distanceKm?: number;
    calories?: number;
    addToBurn: boolean;
}

// name/kind/muscleGroup are snapshots, so history survives a renamed or deleted
// library row. Strength entries have sets, cardio entries have cardio.
export interface IWorkoutEntry {
    exerciseId: string;
    name: string;
    kind: ExerciseKind;
    muscleGroup?: MuscleGroup;
    sets?: IWorkoutSet[];
    cardio?: IWorkoutCardio;
}

export interface IWorkoutSession {
    _id: string;
    userId: string;
    date: string; // YYYY-MM-DD
    name?: string;
    routineId?: string;
    routineDayId?: string;
    entries: IWorkoutEntry[];
    createdAt: string;
    updatedAt: string;
}

export interface ISaveEntryInput {
    exerciseId: string;
    sets?: IWorkoutSet[];
    cardio?: IWorkoutCardio;
}

// POST /api/workouts/sessions; PUT ignores the routine link.
export interface ISaveSessionInput {
    date: string;
    name?: string;
    routineId?: string;
    routineDayId?: string;
    entries: ISaveEntryInput[];
}

export type RecordKind = "weight" | "est1rm" | "reps" | "volume" | "minutes" | "distance";

export interface IRecord {
    kind: RecordKind;
    value: number;
    weightKg?: number;
    reps?: number;
    date: string;
    sessionId: string;
}

export interface INewRecord extends IRecord {
    exerciseId: string;
    name: string;
}

// Every single-session read and save.
export interface ISessionResult {
    session: IWorkoutSession;
    records: INewRecord[];
    numberInWeek: number;
}

export interface ILastTime {
    date: string | null; // null = the library's old numbers, not a logged workout
    sets?: IWorkoutSet[];
    cardio?: { minutes: number; distanceKm?: number; calories?: number };
}

export interface ISuggestion {
    sets: { weightKg: number; reps: number }[];
    text: string;
}

// GET /api/workouts/exercises/:id/last
export interface IExerciseLast {
    exerciseId: string;
    name: string;
    kind: ExerciseKind;
    muscleGroup?: MuscleGroup;
    last: ILastTime | null;
    suggestion: ISuggestion | null;
}

export interface IPrefillItem extends IExerciseLast {
    targetSets?: number;
    repMin?: number;
    repMax?: number;
    targetMinutes?: number;
}

// GET /api/workouts/prefill?routineDayId=
export interface IPrefill {
    routineId: string;
    routineDayId: string;
    dayName: string;
    items: IPrefillItem[];
}

export interface IWeekStats {
    workouts: number;
    sets: number;
    volumeKg: number;
    daysTrained: string[];
    setsPerMuscle: Record<MuscleGroup, number>;
    cardio: { sessions: number; minutes: number; distanceKm: number; calories: number };
}

// GET /api/workouts/summary/week?date=
export interface IWeekSummary {
    weekStart: string;
    weekEnd: string;
    thisWeek: IWeekStats;
    lastWeek: IWeekStats;
    records: INewRecord[];
}

export type ProgressRange = "1m" | "3m" | "6m" | "1y" | "all";

export interface IProgressPoint {
    sessionId: string;
    date: string;
    weightKg?: number;
    est1rm?: number;
    volumeKg?: number;
    reps?: number;
    minutes?: number;
    distanceKm?: number;
}

export interface IProgressHistoryRow extends Pick<ILastTime, "sets" | "cardio"> {
    sessionId: string;
    date: string;
}

// GET /api/workouts/exercises/:id/progress?range=
export interface IExerciseProgress {
    exerciseId: string;
    name: string;
    kind: ExerciseKind;
    muscleGroup?: MuscleGroup;
    totalWorkouts: number;
    firstDate: string | null;
    series: IProgressPoint[];
    records: IRecord[];
    history: IProgressHistoryRow[];
}
