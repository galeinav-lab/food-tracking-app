import { AiRequest } from "../../src/models/ai-request";
import { Goal } from "../../src/models/goal";
import { User } from "../../src/models/user";
import { AI_REQUESTS_PER_DAY } from "../../src/services/ai-limit-service";
import Anthropic, { createMessage } from "../anthropic-mock";
import { NUTRITION, TestUser, aiAnswers, call, clearDb, makeUser, startDb, stopDb } from "./helpers";

const HOUR_MS = 60 * 60 * 1000;

let user: TestUser;
let mealCount = 0;

beforeAll(startDb);
beforeEach(async () => {
    await clearDb();
    user = await makeUser();
});
afterAll(stopDb);

// A new description every time, so the cache never answers.
const logMeal = (by: TestUser, description = "meal number " + mealCount++) =>
    call(by, "post", "/food/log", { description });

const used = (by: TestUser): Promise<number> => AiRequest.countDocuments({ userId: by.id });

async function useUp(by: TestUser, count: number, hoursAgo = 1): Promise<void> {
    const createdAt = new Date(Date.now() - hoursAgo * HOUR_MS);
    await AiRequest.insertMany(Array.from({ length: count }, () => ({ userId: by.id, createdAt })));
}

const GOALS_BODY = {
    weightKg: 80, heightCm: 180, age: 30, sex: "male", goalType: "lose", targetWeightKg: 75, timeframeMonths: 4,
};

test("request 20 passes and 21 is refused without calling the API", async () => {
    await useUp(user, AI_REQUESTS_PER_DAY - 1, 21.5);
    expect((await logMeal(user)).status).toBe(201);

    const refused = await logMeal(user);
    expect(refused.status).toBe(429);
    expect(refused.body.error).toBe(
        "You've used your 20 AI requests for the last 24 hours. Try again in about 3 hours. Saved foods still work."
    );
    expect(createMessage).toHaveBeenCalledTimes(1);
    expect(await used(user)).toBe(AI_REQUESTS_PER_DAY);
});

test("meals, edits, label scans and goals share one total", async () => {
    const meal = await logMeal(user);
    await call(user, "put", "/food/log/" + meal.body.data._id, { description: "a corrected meal" }).expect(200);
    aiAnswers({ name: null, basis: "per100", servingSize: null, servingUnit: null, baseUnit: "g", values: NUTRITION });
    await call(user, "post", "/saved-foods/scan-label", { imageBase64: "A".repeat(200) }).expect(200);
    aiAnswers({ ...NUTRITION, calories: 2000 });
    await call(user, "post", "/onboarding", GOALS_BODY).expect(200);
    expect(await used(user)).toBe(4);
});

test("a cached meal and a saved food still work at the limit", async () => {
    await logMeal(user, "two eggs").expect(201);
    await useUp(user, AI_REQUESTS_PER_DAY - 1);
    await logMeal(user, "two eggs").expect(201);

    const food = { name: "Yogurt", baseUnit: "g", per100: NUTRITION };
    const saved = await call(user, "post", "/saved-foods", food).expect(201);
    await call(user, "post", "/food/log-saved", { savedFoodId: saved.body.data._id, amount: 150 }).expect(201);
    expect(createMessage).toHaveBeenCalledTimes(1);
});

test("a failed API call is given back", async () => {
    createMessage.mockRejectedValueOnce(new Anthropic.APIError(529, "overloaded"));
    expect((await logMeal(user)).status).toBe(502);
    createMessage.mockRejectedValueOnce(new Error("socket hang up"));
    expect((await logMeal(user)).status).toBe(502);
    expect(await used(user)).toBe(0);
});

test("an answer that can't be parsed still counts", async () => {
    aiAnswers("Sorry, I can't do that.");
    expect((await logMeal(user)).status).toBe(502);
    expect(await used(user)).toBe(1);
});

test("a photo that fails validation doesn't count", async () => {
    await call(user, "post", "/saved-foods/scan-label", { imageBase64: "data:image/bmp;base64," + "A".repeat(200) }).expect(400);
    expect(await used(user)).toBe(0);
});

test("one user's requests don't affect another", async () => {
    const other = await makeUser();
    await useUp(user, AI_REQUESTS_PER_DAY);
    expect((await logMeal(user)).status).toBe(429);
    expect((await logMeal(other)).status).toBe(201);
});

test("requests older than 24 hours don't count, even before they are cleaned up", async () => {
    await useUp(user, AI_REQUESTS_PER_DAY, 24.1);
    expect((await logMeal(user)).status).toBe(201);
});

test("two requests at once with 19 used never both pass", async () => {
    for (let round = 0; round < 10; round++) {
        await AiRequest.deleteMany({});
        await useUp(user, AI_REQUESTS_PER_DAY - 1);
        const responses = await Promise.all([logMeal(user), logMeal(user)]);
        expect(responses.filter((response) => response.status === 201).length).toBeLessThanOrEqual(1);
        expect(await used(user)).toBeLessThanOrEqual(AI_REQUESTS_PER_DAY);
    }
});

test("at the limit, recalculating goals changes nothing", async () => {
    aiAnswers({ ...NUTRITION, calories: 2000 });
    await call(user, "post", "/onboarding", GOALS_BODY).expect(200);
    const read = async (): Promise<string> =>
        JSON.stringify([await User.findById(user.id).lean(), await Goal.find({ userId: user.id }).lean()]);
    const before = await read();

    await useUp(user, AI_REQUESTS_PER_DAY);
    await call(user, "post", "/onboarding", { ...GOALS_BODY, weightKg: 95 }).expect(429);
    expect(await read()).toBe(before);
});
