// ── StrengthExercise model ─────────────────────────────────────────────────
// The user's exercise LIBRARY: the list they pick from when logging a workout or
// building a routine. One row per exercise, strength (filed under a muscle group)
// or cardio (no muscle group). What was actually done lives in WorkoutSession.
//
// NOT to be confused with ExerciseEntry (`exercise_entries`), the calorie-burn log.
import { Document, Model, Schema, Types, model } from "mongoose";

// The 7 muscle groups. Exported so the Joi schemas and the stats stay derived from
// one list (frontend/src/models/strength.ts mirrors it).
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

export const EXERCISE_KINDS = ["strength", "cardio"] as const;

export type ExerciseKind = (typeof EXERCISE_KINDS)[number];

// Added to every user's library the first time it is read (see strengthService).
export const DEFAULT_CARDIO_NAMES = [
    "Walk",
    "Incline walk",
    "Run",
    "Bike",
    "Rower",
    "Elliptical",
    "Stairs",
] as const;

export interface StarterExercise {
    name: string;
    muscleGroup: MuscleGroup;
}

// Offered to the user, who picks the ones they want. Never added on their own.
export const STARTER_EXERCISES: StarterExercise[] = [
    { muscleGroup: "back", name: "Pull-up" },
    { muscleGroup: "back", name: "Lat pulldown" },
    { muscleGroup: "back", name: "Barbell row" },
    { muscleGroup: "back", name: "Seated cable row" },
    { muscleGroup: "back", name: "One-arm dumbbell row" },
    { muscleGroup: "chest", name: "Bench press" },
    { muscleGroup: "chest", name: "Incline dumbbell press" },
    { muscleGroup: "chest", name: "Machine chest press" },
    { muscleGroup: "chest", name: "Cable fly" },
    { muscleGroup: "chest", name: "Push-up" },
    { muscleGroup: "shoulders", name: "Overhead press" },
    { muscleGroup: "shoulders", name: "Dumbbell shoulder press" },
    { muscleGroup: "shoulders", name: "Lateral raise" },
    { muscleGroup: "shoulders", name: "Rear delt fly" },
    { muscleGroup: "shoulders", name: "Face pull" },
    { muscleGroup: "biceps", name: "Barbell curl" },
    { muscleGroup: "biceps", name: "Dumbbell curl" },
    { muscleGroup: "biceps", name: "Hammer curl" },
    { muscleGroup: "biceps", name: "Preacher curl" },
    { muscleGroup: "triceps", name: "Triceps pushdown" },
    { muscleGroup: "triceps", name: "Overhead triceps extension" },
    { muscleGroup: "triceps", name: "Skull crusher" },
    { muscleGroup: "triceps", name: "Close-grip bench press" },
    { muscleGroup: "legs", name: "Squat" },
    { muscleGroup: "legs", name: "Deadlift" },
    { muscleGroup: "legs", name: "Romanian deadlift" },
    { muscleGroup: "legs", name: "Leg press" },
    { muscleGroup: "legs", name: "Leg extension" },
    { muscleGroup: "legs", name: "Leg curl" },
    { muscleGroup: "legs", name: "Hip thrust" },
    { muscleGroup: "legs", name: "Bulgarian split squat" },
    { muscleGroup: "legs", name: "Calf raise" },
    { muscleGroup: "abs", name: "Cable crunch" },
    { muscleGroup: "abs", name: "Hanging leg raise" },
    { muscleGroup: "abs", name: "Crunch" },
    { muscleGroup: "abs", name: "Ab wheel rollout" },
];

export interface IStrengthExercise extends Document {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
    kind: ExerciseKind;
    muscleGroup?: MuscleGroup; // strength only
    name: string;
    // Not edited anymore. Kept as the "last time" fallback for an exercise that
    // has no logged workout yet.
    sets?: number;
    reps?: number;
    weightKg?: number;
    createdAt: Date;
    updatedAt: Date;
}

const StrengthExerciseSchema = new Schema<IStrengthExercise>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        kind: {
            type: String,
            enum: [...EXERCISE_KINDS],
            default: "strength",
        },
        muscleGroup: {
            // `[...MUSCLE_GROUPS]` because Mongoose wants a mutable array and the
            // const assertion above makes it readonly.
            type: String,
            enum: [...MUSCLE_GROUPS],
            required: function (this: IStrengthExercise): boolean {
                return this.kind !== "cardio";
            },
        },
        name: { type: String, required: true, trim: true, maxlength: 80 },
        sets: {
            type: Number,
            min: [1, "sets must be at least 1"],
            max: [50, "sets is unrealistically high"],
        },
        reps: {
            type: Number,
            min: [1, "reps must be at least 1"],
            max: [500, "reps is unrealistically high"],
        },
        weightKg: {
            type: Number,
            min: [0, "weightKg cannot be negative"],
            max: [1000, "weightKg is unrealistically high"],
        },
    },
    { timestamps: true }
);

StrengthExerciseSchema.index({ userId: 1, muscleGroup: 1 });

export const StrengthExercise: Model<IStrengthExercise> = model<IStrengthExercise>(
    "StrengthExercise",
    StrengthExerciseSchema,
    "strength_exercises"
);
