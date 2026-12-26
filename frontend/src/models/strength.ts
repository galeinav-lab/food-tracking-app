// Mirrors backend IStrengthExercise (models/strength-exercise.ts): one row of the
// user's exercise library, strength or cardio. What was actually done is in
// models/workout.ts; the calorie-burn log is models/exercise.ts.

// Same order the backend enum uses; also the order groups are listed in.
export const MUSCLE_GROUPS = [
    "back",
    "chest",
    "biceps",
    "triceps",
    "shoulders",
    "abs",
    "legs",
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export type ExerciseKind = "strength" | "cardio";

// Where an exercise is filed in lists: its muscle group, or Cardio.
export type LibraryGroup = MuscleGroup | "cardio";

export const LIBRARY_GROUPS: LibraryGroup[] = [...MUSCLE_GROUPS, "cardio"];

export const GROUP_LABEL: Record<LibraryGroup, string> = {
    back: "Back",
    chest: "Chest",
    biceps: "Biceps",
    triceps: "Triceps",
    shoulders: "Shoulders",
    abs: "Abs",
    legs: "Legs",
    cardio: "Cardio",
};

// Anything with a kind and muscle group: a library row, a routine item, a log entry.
export function groupOf(exercise: { kind: ExerciseKind; muscleGroup?: MuscleGroup }): LibraryGroup {
    return exercise.muscleGroup ?? "cardio";
}

export interface IStrengthExercise {
    _id: string;
    userId: string;
    kind: ExerciseKind;
    muscleGroup?: MuscleGroup; // strength only
    name: string;
    createdAt: string;
    updatedAt: string;
}

// GET /api/strength/starters: a ready-made exercise the user can choose to add.
export interface IStarterExercise {
    name: string;
    muscleGroup: MuscleGroup;
}

// POST /api/strength
export interface ICreateStrengthExerciseInput {
    kind: ExerciseKind;
    muscleGroup?: MuscleGroup;
    name: string;
}

// PATCH /api/strength/:id (partial — at least one field)
export interface IUpdateStrengthExerciseInput {
    muscleGroup?: MuscleGroup;
    name?: string;
}

export interface IStrengthDeleteResult {
    deleted: boolean;
    id: string;
}
