import { ExerciseKind, MuscleGroup } from "../models/strength-exercise";

export interface RoutineItemInput {
    _id?: string; // kept when it is already in the routine
    exerciseId: string;
    targetSets?: number;
    repMin?: number;
    repMax?: number;
    targetMinutes?: number;
}

export interface RoutineDayInput {
    _id?: string; // kept when it is already in the routine, so past workouts stay linked
    name: string;
    items: RoutineItemInput[];
}

// POST /api/workouts/routines and PUT /api/workouts/routines/:id
export interface SaveRoutineInput {
    name: string;
    days: RoutineDayInput[];
}

export interface RoutineItemView {
    _id: string;
    exerciseId: string;
    name: string;
    kind: ExerciseKind;
    muscleGroup?: MuscleGroup;
    targetSets?: number;
    repMin?: number;
    repMax?: number;
    targetMinutes?: number;
}

export interface RoutineDayView {
    _id: string;
    name: string;
    lastDone: string | null; // YYYY-MM-DD
    items: RoutineItemView[];
}

export interface RoutineView {
    _id: string;
    name: string;
    isActive: boolean;
    nextDayId: string | null;
    days: RoutineDayView[];
}
