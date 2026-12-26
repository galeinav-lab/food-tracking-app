import { ExerciseEntry } from "../../src/models/exercise-entry";
import { STARTER_EXERCISES, StrengthExercise } from "../../src/models/strength-exercise";
import { TestUser, call, clearDb, makeUser, startDb, stopDb } from "./helpers";

let user: TestUser;

beforeAll(startDb);
beforeEach(async () => {
    await clearDb();
    user = await makeUser();
});
afterAll(stopDb);

describe("cardio burn", () => {

    const date = "2026-01-05";
    let runId: string;
    let squatId: string;

    beforeEach(async () => {
        runId = String((await StrengthExercise.create({ userId: user.id, kind: "cardio", name: "Run" }))._id);
        squatId = String((await StrengthExercise.create({ userId: user.id, muscleGroup: "legs", name: "Squat" }))._id);
    });

    const run = (calories?: number, addToBurn = true): object => ({
        exerciseId: runId,
        cardio: { minutes: 30, calories, addToBurn },
    });
    const squat = (): object => ({ exerciseId: squatId, sets: [{ weightKg: 100, reps: 5 }] });
    const burns = async (): Promise<number[]> =>
        (await ExerciseEntry.find({ userId: user.id })).map((entry) => entry.caloriesBurned);

    async function createWorkout(entries: object[]): Promise<string> {
        const response = await call(user, "post", "/workouts/sessions", { date, entries });
        expect(response.status).toBe(201);
        return response.body.data.session._id;
    }

    test("creating a workout creates its burn entry", async () => {
        await createWorkout([run(300), squat()]);
        const [entry, ...rest] = await ExerciseEntry.find({ userId: user.id });
        expect(rest).toHaveLength(0);
        expect(entry).toMatchObject({ type: "Run", caloriesBurned: 300, date, source: "workout" });
    });

    test("editing it replaces the entry, and turning the burn off removes it", async () => {
        const id = await createWorkout([run(300)]);
        await call(user, "put", "/workouts/sessions/" + id, { date, entries: [run(250)] }).expect(200);
        expect(await burns()).toEqual([250]);
        await call(user, "put", "/workouts/sessions/" + id, { date, entries: [run(250, false)] }).expect(200);
        expect(await burns()).toEqual([]);
    });

    test("deleting it removes the entry and leaves the user's own ones", async () => {
        const id = await createWorkout([run(300)]);
        await call(user, "post", "/exercise", { type: "Swimming", caloriesBurned: 120, date }).expect(201);
        await call(user, "delete", "/workouts/sessions/" + id).expect(200);
        expect(await burns()).toEqual([120]);
    });

    test("sets and kilos never create one, nor does cardio without calories", async () => {
        await createWorkout([squat(), run()]);
        expect(await burns()).toEqual([]);
    });

});

describe("last time and suggestion", () => {

    test("prefill uses the whole rep range of the routine day", async () => {
        const bench = await StrengthExercise.create({ userId: user.id, muscleGroup: "chest", name: "Bench press" });
        const exerciseId = String(bench._id);
        const routine = await call(user, "post", "/workouts/routines", {
            name: "Mine",
            days: [{ name: "Push", items: [{ exerciseId, targetSets: 3, repMin: 8, repMax: 12 }] }],
        }).expect(201);
        const sets = [12, 12, 12].map((reps) => ({ weightKg: 80, reps, rir: 1 }));
        await call(user, "post", "/workouts/sessions", { date: "2026-01-05", entries: [{ exerciseId, sets }] }).expect(201);

        const response = await call(user, "get", "/workouts/prefill?routineDayId=" + routine.body.data.days[0]._id);
        const [item] = response.body.data.items;
        expect(item.last.sets).toEqual(sets);
        expect(item.suggestion.sets).toEqual([8, 8, 8].map((reps) => ({ weightKg: 82.5, reps })));
    });

});

describe("starter exercises", () => {

    const names = async (): Promise<string[]> =>
        (await StrengthExercise.find({ userId: user.id, kind: "strength" })).map((ex) => ex.name).sort();

    test("nothing is added until the user chooses", async () => {
        const response = await call(user, "get", "/strength/starters").expect(200);
        expect(response.body.data).toHaveLength(STARTER_EXERCISES.length);
        expect(await names()).toEqual([]);
    });

    test("adding the same ones twice creates no duplicates", async () => {
        const body = { names: ["Squat", "Bench press"] };
        const first = await call(user, "post", "/strength/starters", body).expect(201);
        expect(first.body.data).toHaveLength(2);
        const second = await call(user, "post", "/strength/starters", body).expect(201);
        expect(second.body.data).toHaveLength(0);
        expect(await names()).toEqual(["Bench press", "Squat"]);
    });

    test("an exercise the user already typed counts, whatever its case and spaces", async () => {
        await call(user, "post", "/strength", { kind: "strength", muscleGroup: "legs", name: "  sQUAT " }).expect(201);
        const left = await call(user, "get", "/strength/starters");
        expect(left.body.data.map((ex: { name: string }) => ex.name)).not.toContain("Squat");
        await call(user, "post", "/strength/starters", { names: ["Squat"] }).expect(201);
        expect(await names()).toEqual(["sQUAT"]);
    });

    test("a name outside the list is 400 and adds nothing", async () => {
        await call(user, "post", "/strength/starters", { names: ["Squat", "Something else"] }).expect(400);
        expect(await names()).toEqual([]);
    });

});
