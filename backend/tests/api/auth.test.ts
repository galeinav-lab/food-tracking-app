import { User } from "../../src/models/user";
import { FoodLog } from "../../src/models/food-log";
import { StrengthExercise } from "../../src/models/strength-exercise";
import { TestUser, call, clearDb, makeUser, newId, startDb, stopDb } from "./helpers";

beforeAll(startDb);
beforeEach(clearDb);
afterAll(stopDb);
afterEach(() => jest.restoreAllMocks());

describe("the token gate", () => {

    test("no token is 401", async () => {
        expect((await call(null, "get", "/auth/me")).status).toBe(401);
        expect((await call(null, "get", "/workouts/sessions")).status).toBe(401);
    });

    test("a forged token is 401", async () => {
        const user = await makeUser();
        expect((await call({ ...user, token: user.token + "x" }, "get", "/auth/me")).status).toBe(401);
    });

    test("the token of a deleted user is 401 and writes nothing", async () => {
        const user = await makeUser();
        await User.deleteOne({ _id: user.id });
        expect((await call(user, "get", "/auth/me")).status).toBe(401);
        const body = { kind: "strength", muscleGroup: "legs", name: "Squat" };
        expect((await call(user, "post", "/strength", body)).status).toBe(401);
        expect(await StrengthExercise.countDocuments()).toBe(0);
    });

    test("a database error is not reported as a 401", async () => {
        const user = await makeUser();
        jest.spyOn(User, "exists").mockRejectedValue(new Error("database is down"));
        expect((await call(user, "get", "/auth/me")).status).toBe(500);
    });

});

describe("ownership", () => {

    let owner: TestUser;
    let other: TestUser;

    beforeEach(async () => {
        owner = await makeUser();
        other = await makeUser();
    });

    // Another user is refused, a missing one isn't found, a malformed id is a bad request.
    async function expectGate(method: "get" | "put" | "delete", path: string, id: string, body?: object): Promise<void> {
        expect((await call(other, method, path + id, body)).status).toBe(403);
        expect((await call(owner, method, path + newId(), body)).status).toBe(404);
        expect((await call(owner, method, path + "not-an-id", body)).status).toBe(400);
    }

    test("a workout", async () => {
        const squat = await StrengthExercise.create({ userId: owner.id, muscleGroup: "legs", name: "Squat" });
        const body = { date: "2026-01-05", entries: [{ exerciseId: String(squat._id), sets: [{ weightKg: 80, reps: 5 }] }] };
        const created = await call(owner, "post", "/workouts/sessions", body);
        expect(created.status).toBe(201);
        const id = created.body.data.session._id;
        await expectGate("get", "/workouts/sessions/", id);
        await expectGate("put", "/workouts/sessions/", id, body);
        await expectGate("delete", "/workouts/sessions/", id);
        expect((await call(owner, "get", "/workouts/sessions/" + id)).status).toBe(200);
    });

    test("a routine", async () => {
        const body = { name: "My routine", days: [{ name: "Day 1", items: [] }] };
        const created = await call(owner, "post", "/workouts/routines", body);
        expect(created.status).toBe(201);
        const id = created.body.data._id;
        await expectGate("put", "/workouts/routines/", id, body);
        await expectGate("delete", "/workouts/routines/", id);
    });

    test("a meal", async () => {
        const created = await call(owner, "post", "/food/log", { description: "2 eggs" });
        expect(created.status).toBe(201);
        const id = created.body.data._id;
        await expectGate("put", "/food/log/", id, { description: "3 eggs" });
        await expectGate("delete", "/food/log/", id);
        expect(await FoodLog.countDocuments({ userId: owner.id })).toBe(1);
    });

});
