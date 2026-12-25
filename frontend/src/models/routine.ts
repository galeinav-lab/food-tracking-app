import { ExerciseKind, MuscleGroup } from "./strength";

// Mirrors backend types/routine.ts.
export interface IRoutineItem {
    _id: string;
    exerciseId: string;
    name: string;
    kind: ExerciseKind;
    muscleGroup?: MuscleGroup;
    // Strength targets
    targetSets?: number;
    repMin?: number;
    repMax?: number;
    // Cardio target
    targetMinutes?: number;
}

export interface IRoutineDay {
    _id: string;
    name: string;
    lastDone: string | null; // YYYY-MM-DD
    items: IRoutineItem[];
}

export interface IRoutine {
    _id: string;
    name: string;
    isActive: boolean;
    nextDayId: string | null;
    days: IRoutineDay[];
}

export interface ISaveRoutineItem {
    _id?: string;
    exerciseId: string;
    targetSets?: number;
    repMin?: number;
    repMax?: number;
    targetMinutes?: number;
}

// POST /api/workouts/routines and PUT /api/workouts/routines/:id. Ids already in the
// routine are kept, so past workouts stay linked to their day.
export interface ISaveRoutineInput {
    name: string;
    days: { _id?: string; name: string; items: ISaveRoutineItem[] }[];
}
