import { ActivityLevel } from "../utils/energy";

export interface SetActivityLevelInput {
    activityLevel: ActivityLevel;
}

export interface SetWaterTargetInput {
    waterTargetMl: number;
}

// DELETE /api/user
export interface DeleteAccountInput {
    password: string;
}

// PUT /api/user/workout-preferences: at least one field.
export interface SetWorkoutPreferencesInput {
    trackRir?: boolean;
    weightStepKg?: number;
}
