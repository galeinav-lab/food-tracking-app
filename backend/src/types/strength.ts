// Input types for the exercise LIBRARY (/api/strength).
// Separate from types/exercise.ts, which belongs to the calorie-burn log.
import { ExerciseKind, MuscleGroup } from "../models/strength-exercise";

// POST /api/strength
export interface CreateStrengthExerciseInput {
    kind: ExerciseKind; // omitted => "strength" (set by the Joi schema)
    muscleGroup?: MuscleGroup; // strength only, required there
    name: string;
    sets?: number;
    reps?: number;
    weightKg?: number;
}

// POST /api/strength/starters: names from STARTER_EXERCISES.
export interface AddStartersInput {
    names: string[];
}

// PATCH /api/strength/:id: partial edit, at least one field. `kind` can't change.
export interface UpdateStrengthExerciseInput {
    muscleGroup?: MuscleGroup;
    name?: string;
    sets?: number;
    reps?: number;
    weightKg?: number;
}

// GET /api/strength?muscleGroup=
export interface StrengthListQuery {
    muscleGroup?: MuscleGroup;
}
