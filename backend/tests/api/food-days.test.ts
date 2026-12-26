import { User } from "../../src/models/user";
import { NUTRITION, TestUser, call, clearDb, makeUser, startDb, stopDb } from "./helpers";

beforeAll(startDb);
beforeEach(clearDb);
afterAll(stopDb);

// Israel's 2026 clock changes: March 27 and October 25.
test.each([
    ["2026-03-26", "2026-03-27", "2026-03-28"],
    ["2026-10-24", "2026-10-25", "2026-10-26"],
])("a meal added later for a clock-change day stays on that day only (%s, %s, %s)", async (before, day, after) => {
    const user: TestUser = await makeUser();
    await User.updateOne({ _id: user.id }, { "preferences.timezone": "Asia/Jerusalem" });
    const mealsOn = async (date: string): Promise<number> =>
        (await call(user, "get", "/food/day/" + date).expect(200)).body.data.logs.length;
    const summaries = async (): Promise<[string, number][]> =>
        (await call(user, "get", "/food/summaries?from=" + before + "&to=" + after).expect(200)).body.data.map(
            (summary: { date: string; totals: { calories: number } }) => [summary.date, summary.totals.calories]
        );

    const meal = await call(user, "post", "/food/log", { description: "eggs", date: day }).expect(201);
    expect([await mealsOn(before), await mealsOn(day), await mealsOn(after)]).toEqual([0, 1, 0]);

    await call(user, "put", "/food/log/" + meal.body.data._id, { description: "more eggs" }).expect(200);
    expect(await summaries()).toEqual([[day, NUTRITION.calories]]);

    await call(user, "delete", "/food/log/" + meal.body.data._id).expect(200);
    expect(await summaries()).toEqual([]);
});
