import mongoose, { Model } from "mongoose";
import { AiRequest } from "../../src/models/ai-request";
import { DailySummary } from "../../src/models/daily-summary";
import { ErrorReport } from "../../src/models/error-report";
import { ExerciseEntry } from "../../src/models/exercise-entry";
import { FoodLog } from "../../src/models/food-log";
import { Goal } from "../../src/models/goal";
import { NutritionCache } from "../../src/models/nutrition-cache";
import { Routine } from "../../src/models/routine";
import { SavedFood } from "../../src/models/saved-food";
import { StrengthExercise } from "../../src/models/strength-exercise";
import { User } from "../../src/models/user";
import { WaterDay } from "../../src/models/water-day";
import { WeightEntry } from "../../src/models/weight-entry";
import { WorkoutSession } from "../../src/models/workout-session";
import { NUTRITION, PASSWORD, TestUser, call, clearDb, makeUser, startDb, stopDb } from "./helpers";

beforeAll(startDb);
beforeEach(clearDb);
afterAll(stopDb);

const DATE = "2026-01-05";

// One row in every collection that belongs to a user. A model missing here fails
// the first test, so a new one can't be forgotten in the account deletion.
async function fillAccount(user: TestUser): Promise<void> {
    const userId = user.id;
    const exercise = await StrengthExercise.create({ userId, muscleGroup: "legs", name: "Squat" });
    const exerciseId = exercise._id;
    await Promise.all([
        Goal.create({ userId, ...NUTRITION }),
        FoodLog.create({ userId, description: "eggs", items: [], totals: NUTRITION, date: new Date() }),
        DailySummary.create({ userId, date: DATE, totals: NUTRITION, logCount: 1 }),
        SavedFood.create({ userId, name: "Yogurt", baseUnit: "g", per100: NUTRITION, source: "manual" }),
        ExerciseEntry.create({ userId, type: "Run", caloriesBurned: 100, date: DATE }),
        Routine.create({ userId, name: "Mine", days: [{ name: "Day 1", items: [] }] }),
        WorkoutSession.create({
            userId,
            date: DATE,
            entries: [{ exerciseId, name: "Squat", kind: "strength", muscleGroup: "legs", sets: [{ weightKg: 80, reps: 5 }] }],
        }),
        WaterDay.create({ userId, date: DATE, waterMl: 500 }),
        WeightEntry.create({ userId, date: DATE, weightKg: 80 }),
        ErrorReport.create({ errorId: "E" + userId, source: "manual", userId }),
        AiRequest.create({ userId }),
    ]);
}

// Every registered model with a userId, found from the schemas themselves.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const userModels = (): Model<any>[] => Object.values(mongoose.models).filter((model) => model.schema.path("userId"));

async function countRows(user: TestUser): Promise<Record<string, number>> {
    const counts: Record<string, number> = { User: await User.countDocuments({ _id: user.id }) };
    for (const model of userModels()) counts[model.modelName] = await model.countDocuments({ userId: user.id });
    return counts;
}

test("the test data covers every collection with a userId", async () => {
    const user = await makeUser();
    await fillAccount(user);
    const counts = await countRows(user);
    expect(Object.keys(counts).length).toBeGreaterThanOrEqual(13);
    expect(Object.entries(counts).filter(([, count]) => count !== 1)).toEqual([]);
});

test("a wrong password is 400 and deletes nothing", async () => {
    const user = await makeUser();
    await fillAccount(user);
    const before = await countRows(user);
    const response = await call(user, "delete", "/user", { password: "wrong" });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe("That password isn't right.");
    expect(await countRows(user)).toEqual(before);
});

test("the right password leaves no rows, and another user keeps everything", async () => {
    const user = await makeUser();
    const other = await makeUser();
    await fillAccount(user);
    await fillAccount(other);
    await NutritionCache.create({ key: "eggs", items: [], totals: NUTRITION });
    const otherBefore = await countRows(other);

    await call(user, "delete", "/user", { password: PASSWORD }).expect(200);

    expect(Object.entries(await countRows(user)).filter(([, count]) => count !== 0)).toEqual([]);
    expect(await countRows(other)).toEqual(otherBefore);
    expect(await NutritionCache.countDocuments()).toBe(1);
    await call(user, "get", "/auth/me").expect(401);
});

test("the 6th attempt in 15 minutes is refused, per user", async () => {
    const user = await makeUser();
    const other = await makeUser();
    for (let i = 0; i < 5; i++) await call(user, "delete", "/user", { password: "wrong" }).expect(400);
    await call(user, "delete", "/user", { password: PASSWORD }).expect(429);
    expect(await User.countDocuments({ _id: user.id })).toBe(1);
    await call(other, "delete", "/user", { password: "wrong" }).expect(400);
});
