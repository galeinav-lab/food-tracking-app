// ── WorkoutSession model ───────────────────────────────────────────────────
// One logged workout on one calendar day. Kept forever (no TTL index).
// Each entry carries a snapshot of the exercise's name, kind and muscle group, so
// the history stays readable after a library row is renamed or deleted.
import { Document, Model, Schema, Types, model } from "mongoose";
import { EXERCISE_KINDS, ExerciseKind, MUSCLE_GROUPS, MuscleGroup } from "./strength-exercise";

export interface IWorkoutSet {
    weightKg: number; // 0 = bodyweight
    reps: number;
    rir?: number; // reps in reserve
}

export interface IWorkoutCardio {
    minutes: number;
    distanceKm?: number;
    calories?: number;
    addToBurn: boolean;
    // The ExerciseEntry this cardio created. Written only by workoutService.
    burnEntryId?: Types.ObjectId;
}

export interface IWorkoutEntry {
    exerciseId: Types.ObjectId;
    name: string;
    kind: ExerciseKind;
    muscleGroup?: MuscleGroup;
    sets?: IWorkoutSet[]; // strength
    cardio?: IWorkoutCardio; // cardio
}

export interface IWorkoutSession extends Document {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
    date: string; // YYYY-MM-DD
    name?: string;
    routineId?: Types.ObjectId;
    routineDayId?: Types.ObjectId;
    entries: IWorkoutEntry[];
    createdAt: Date;
    updatedAt: Date;
}

const WorkoutSetSchema = new Schema<IWorkoutSet>(
    {
        weightKg: { type: Number, required: true, min: 0, max: 1000 },
        reps: { type: Number, required: true, min: 1, max: 500 },
        rir: { type: Number, min: 0, max: 10 },
    },
    { _id: false }
);

const WorkoutCardioSchema = new Schema<IWorkoutCardio>(
    {
        minutes: { type: Number, required: true, min: 1, max: 1440 },
        distanceKm: { type: Number, min: 0, max: 1000 },
        calories: { type: Number, min: 0, max: 20000 },
        addToBurn: { type: Boolean, default: true },
        burnEntryId: { type: Schema.Types.ObjectId, ref: "ExerciseEntry" },
    },
    { _id: false }
);

const WorkoutEntrySchema = new Schema<IWorkoutEntry>(
    {
        exerciseId: { type: Schema.Types.ObjectId, ref: "StrengthExercise", required: true },
        name: { type: String, required: true, trim: true, maxlength: 80 },
        kind: { type: String, enum: [...EXERCISE_KINDS], required: true },
        muscleGroup: { type: String, enum: [...MUSCLE_GROUPS] },
        sets: { type: [WorkoutSetSchema], default: undefined },
        cardio: { type: WorkoutCardioSchema },
    },
    { _id: false }
);

const WorkoutSessionSchema = new Schema<IWorkoutSession>(
    {
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        date: {
            type: String,
            required: true,
            match: [/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD"],
        },
        name: { type: String, trim: true, maxlength: 60 },
        routineId: { type: Schema.Types.ObjectId, ref: "Routine" },
        routineDayId: { type: Schema.Types.ObjectId },
        entries: { type: [WorkoutEntrySchema], default: [] },
    },
    { timestamps: true }
);

WorkoutSessionSchema.index({ userId: 1, date: -1 });

export const WorkoutSession: Model<IWorkoutSession> = model<IWorkoutSession>(
    "WorkoutSession",
    WorkoutSessionSchema,
    "workout_sessions"
);
