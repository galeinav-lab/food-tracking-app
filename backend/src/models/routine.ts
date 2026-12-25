// ── Routine model ──────────────────────────────────────────────────────────
// A training plan: named days, each an ordered list of exercises with targets.
// Days go in order, not by weekday. Which day is next is computed from the logged
// workouts (utils/workout-stats.ts), never stored here.
import { Document, Model, Schema, Types, model } from "mongoose";

export interface IRoutineItem {
    _id: Types.ObjectId;
    exerciseId: Types.ObjectId;
    // Strength targets
    targetSets?: number;
    repMin?: number;
    repMax?: number;
    // Cardio target
    targetMinutes?: number;
}

export interface IRoutineDay {
    _id: Types.ObjectId;
    name: string;
    items: IRoutineItem[];
}

export interface IRoutine extends Document {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
    name: string;
    isActive: boolean;
    days: IRoutineDay[];
    createdAt: Date;
    updatedAt: Date;
}

const RoutineItemSchema = new Schema<IRoutineItem>({
    exerciseId: { type: Schema.Types.ObjectId, ref: "StrengthExercise", required: true },
    targetSets: { type: Number, min: 1, max: 50 },
    repMin: { type: Number, min: 1, max: 500 },
    repMax: { type: Number, min: 1, max: 500 },
    targetMinutes: { type: Number, min: 1, max: 1440 },
});

const RoutineDaySchema = new Schema<IRoutineDay>({
    name: { type: String, required: true, trim: true, maxlength: 40 },
    items: { type: [RoutineItemSchema], default: [] },
});

const RoutineSchema = new Schema<IRoutine>(
    {
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        name: { type: String, required: true, trim: true, maxlength: 60 },
        // One active routine per user, kept by routineService.
        isActive: { type: Boolean, default: false },
        days: { type: [RoutineDaySchema], default: [] },
    },
    { timestamps: true }
);

RoutineSchema.index({ userId: 1, isActive: 1 });

export const Routine: Model<IRoutine> = model<IRoutine>("Routine", RoutineSchema, "routines");
