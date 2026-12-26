import { Model } from "mongoose";
import { AiRequest } from "../models/ai-request";
import { DailySummary } from "../models/daily-summary";
import { ErrorReport } from "../models/error-report";
import { ExerciseEntry } from "../models/exercise-entry";
import { FoodLog } from "../models/food-log";
import { Goal } from "../models/goal";
import { Routine } from "../models/routine";
import { SavedFood } from "../models/saved-food";
import { StrengthExercise } from "../models/strength-exercise";
import { User } from "../models/user";
import { WaterDay } from "../models/water-day";
import { WeightEntry } from "../models/weight-entry";
import { WorkoutSession } from "../models/workout-session";
import { UnauthorizedError, ValidationError } from "../models/client-error";
import {
    DeleteAccountInput,
    SetActivityLevelInput,
    SetWaterTargetInput,
    SetWorkoutPreferencesInput,
} from "../types/user";
import { calculateEnergy } from "../utils/energy";
import { foodService } from "./food-service";
import { secureService } from "./secure-service";

// Every model with a userId. A NEW ONE MUST BE ADDED HERE, or its rows would
// outlive the account. (NutritionCache isn't linked to a user.)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const USER_DATA_MODELS: Model<any>[] = [
    Goal,
    FoodLog,
    DailySummary,
    SavedFood,
    ExerciseEntry,
    StrengthExercise,
    Routine,
    WorkoutSession,
    WaterDay,
    WeightEntry,
    ErrorReport,
    AiRequest,
];

class UserService {

    // Set the user's activity level and recompute maintenance from their stored
    // profile (BMR formula stays here on the backend — never on the frontend).
    public async setActivityLevel(
        userId: string,
        input: SetActivityLevelInput
    ): Promise<Record<string, unknown>> {
        const user = await User.findById(userId).exec();
        if (!user) throw new UnauthorizedError("User not found");

        // A new activity level changes maintenance from today on: pin past days to
        // the maintenance they were logged under before overwriting it.
        if (typeof user.maintenanceCalories === "number" && user.maintenanceCalories > 0) {
            await foodService.freezeTargetsBeforeToday(userId, user.maintenanceCalories);
        }

        user.activityLevel = input.activityLevel;

        const p = user.profile;
        if (
            p &&
            typeof p.weightKg === "number" &&
            typeof p.heightCm === "number" &&
            typeof p.age === "number" &&
            (p.sex === "male" || p.sex === "female")
        ) {
            const { bmr, maintenanceCalories } = calculateEnergy(
                { weightKg: p.weightKg, heightCm: p.heightCm, age: p.age, sex: p.sex },
                input.activityLevel
            );
            user.bmr = bmr;
            user.maintenanceCalories = maintenanceCalories;
        }

        await user.save();
        if (typeof user.maintenanceCalories === "number") {
            await foodService.applyTargetsToToday(userId, { maintenance: user.maintenanceCalories });
        }
        return user.toSafeObject();
    }

    // Edit the daily water target (ml). Same User source the dashboard reads.
    public async setWaterTarget(
        userId: string,
        input: SetWaterTargetInput
    ): Promise<Record<string, unknown>> {
        const user = await User.findById(userId).exec();
        if (!user) throw new UnauthorizedError("User not found");

        user.waterTargetMl = input.waterTargetMl;
        await user.save();
        return user.toSafeObject();
    }

    // Workout settings: the RIR box and how much a suggestion adds.
    public async setWorkoutPreferences(
        userId: string,
        input: SetWorkoutPreferencesInput
    ): Promise<Record<string, unknown>> {
        const user = await User.findById(userId).exec();
        if (!user) throw new UnauthorizedError("User not found");

        if (input.trackRir !== undefined) user.preferences.workouts.trackRir = input.trackRir;
        if (input.weightStepKg !== undefined) {
            user.preferences.workouts.weightStepKg = Math.round(input.weightStepKg * 100) / 100;
        }
        await user.save();
        return user.toSafeObject();
    }

    // Deletes the account and everything in it. The user goes last, so if something
    // fails halfway they can still log in and try again.
    public async deleteAccount(userId: string, input: DeleteAccountInput): Promise<void> {
        const user = await User.findById(userId).select("+passwordHash").exec();
        if (!user) throw new UnauthorizedError("User not found");

        // 400 and not 401: the frontend logs out on every 401.
        const ok = await secureService.comparePassword(input.password, user.passwordHash);
        if (!ok) throw new ValidationError("That password isn't right.");

        for (const model of USER_DATA_MODELS) {
            await model.deleteMany({ userId }).exec();
        }
        await user.deleteOne();
    }

}

export const userService = new UserService();
