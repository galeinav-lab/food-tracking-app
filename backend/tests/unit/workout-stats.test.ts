import {
    EntryInput,
    SessionInput,
    SetInput,
    SuggestionInput,
    computeWeekStats,
    entryBests,
    estimateOneRepMax,
    exerciseRecords,
    findNewRecords,
    latestPerKind,
    nextDayId,
    setsVolume,
    suggestNext,
} from "../../src/utils/workout-stats";

const sets = (weightKg: number, ...reps: number[]): SetInput[] => reps.map((r) => ({ weightKg, reps: r }));

describe("suggestNext", () => {

    const suggest = (lastSets: SetInput[] | null, changes: Partial<SuggestionInput> = {}) =>
        suggestNext({ lastSets, repMin: 8, repMax: 12, targetSets: 3, weightStepKg: 2.5, ...changes });

    test("every set at the top: more weight, back to the lowest reps", () => {
        expect(suggest(sets(80, 12, 12, 12))).toEqual({
            sets: sets(82.5, 8, 8, 8),
            text: "You hit 12 on every set last time. Try 82.5 kg for 8 reps.",
        });
    });

    test("an unfinished workout never adds weight", () => {
        expect(suggest(sets(80, 12))).toEqual({
            sets: sets(80, 12, 12, 12),
            text: "You did 1 of 3 sets last time. Stay at 80 kg and do all 3.",
        });
    });

    test("an unfinished workout adds a rep to each set done and repeats the last one", () => {
        expect(suggest(sets(80, 10, 8))?.sets).toEqual(sets(80, 11, 9, 9));
    });

    test("some sets below the top: one more rep each, never above it", () => {
        expect(suggest(sets(80, 12, 7, 6))).toEqual({
            sets: sets(80, 12, 8, 7),
            text: "Stay at 80 kg and aim for 12 · 8 · 7.",
        });
    });

    test("reps above the range count as the top", () => {
        expect(suggest(sets(80, 15, 13, 12))?.sets).toEqual(sets(82.5, 8, 8, 8));
        expect(suggest(sets(80, 15, 9, 9))?.sets).toEqual(sets(80, 12, 10, 10));
    });

    test("more sets than planned: only the planned ones are suggested", () => {
        expect(suggest(sets(80, 12, 12, 12, 12))?.sets).toEqual(sets(82.5, 8, 8, 8));
    });

    test("repMin equal to repMax", () => {
        const fixed = { repMin: 5, repMax: 5 };
        expect(suggest(sets(100, 5, 5, 5), fixed)).toEqual({
            sets: sets(102.5, 5, 5, 5),
            text: "You hit 5 on every set last time. Try 102.5 kg for 5 reps.",
        });
        expect(suggest(sets(100, 5, 4, 3), fixed)?.sets).toEqual(sets(100, 5, 5, 4));
    });

    test("the text names every weight when they differ", () => {
        expect(suggest([...sets(80, 12, 12), ...sets(70, 12)])).toEqual({
            sets: [...sets(82.5, 8, 8), ...sets(72.5, 8)],
            text: "You hit 12 on every set last time. Try 82.5 · 82.5 · 72.5 kg for 8 reps.",
        });
    });

    test("the user's own weight step is used", () => {
        expect(suggest(sets(80, 12, 12, 12), { weightStepKg: 1.25 })?.sets[0].weightKg).toBe(81.25);
    });

    test("bodyweight: one more rep on each set, no weight", () => {
        expect(suggest(sets(0, 12, 10, 9))).toEqual({
            sets: sets(0, 13, 11, 10),
            text: "Try one more rep than last time on each set.",
        });
    });

    test("no rep range: same weight, one more rep on the first set", () => {
        const noRange = { repMin: undefined, repMax: undefined, targetSets: undefined };
        expect(suggest(sets(60, 10, 10), noRange)).toEqual({
            sets: sets(60, 11, 10),
            text: "Stay at 60 kg and try 11 reps on the first set.",
        });
    });

    test("no history: the library's own numbers, or nothing", () => {
        expect(suggest(null)).toBeNull();
        expect(suggest(null, { fallback: { sets: 3, reps: 10, weightKg: 40 } })).toEqual({
            sets: sets(40, 10, 10, 10),
            text: "Start from your saved numbers: 40 kg × 10.",
        });
    });

});

describe("volume and estimated 1RM", () => {

    test("volume is kilos times reps over all sets", () => {
        expect(setsVolume([...sets(82.5, 8, 7), ...sets(0, 10)])).toBe(1237.5);
        expect(setsVolume([])).toBe(0);
    });

    test("est. 1RM", () => {
        expect(estimateOneRepMax({ weightKg: 100, reps: 6 })).toBe(120);
        expect(estimateOneRepMax({ weightKg: 0, reps: 20 })).toBe(0);
    });

});

const lift = (exerciseId: string, entrySets: SetInput[], muscleGroup: EntryInput["muscleGroup"] = "chest"): EntryInput => ({
    exerciseId,
    name: exerciseId,
    kind: "strength",
    muscleGroup,
    sets: entrySets,
});
const run = (minutes: number, distanceKm?: number, calories?: number): EntryInput => ({
    exerciseId: "run",
    name: "Run",
    kind: "cardio",
    cardio: { minutes, distanceKm, calories },
});
const session = (id: string, date: string, ...entries: EntryInput[]): SessionInput => ({ id, date, entries });

describe("records", () => {

    test("the first workout of an exercise is a baseline", () => {
        expect(findNewRecords([session("1", "2026-01-01", lift("bench", sets(80, 8)))])).toEqual([]);
    });

    test("a tie is not a record", () => {
        const list = ["1", "2"].map((id) => session(id, "2026-01-0" + id, lift("bench", sets(80, 8))));
        expect(findNewRecords(list)).toEqual([]);
    });

    test("a better workout is a record, only for what it beat", () => {
        const records = findNewRecords([
            session("1", "2026-01-01", lift("bench", sets(80, 8, 8))),
            session("2", "2026-01-02", lift("bench", sets(85, 5))),
        ]);
        expect(records.map((r) => r.kind)).toEqual(["weight"]);
        expect(records[0]).toMatchObject({ value: 85, reps: 5, sessionId: "2", date: "2026-01-02" });
    });

    test("cardio never appears in the new bests", () => {
        expect(findNewRecords([session("1", "2026-01-01", run(20, 3)), session("2", "2026-01-02", run(40, 8))])).toEqual([]);
    });

    test("a record beaten twice keeps the latest", () => {
        const list = [80, 85, 90].map((kg, i) => session(String(i), "2026-01-0" + (i + 1), lift("bench", sets(kg, 5))));
        const weight = latestPerKind(findNewRecords(list)).filter((r) => r.kind === "weight");
        expect(weight.map((r) => r.value)).toEqual([90]);
    });

    test("all-time records keep the first date of a tie", () => {
        const list = [session("1", "2026-01-01", lift("bench", sets(80, 8))), session("2", "2026-01-02", lift("bench", sets(80, 8)))];
        expect(exerciseRecords(list, "bench").map((r) => r.sessionId)).toEqual(["1", "1", "1", "1"]);
    });

    test("bodyweight only has a reps record", () => {
        expect(entryBests(lift("pull-up", sets(0, 9, 7))).map((b) => b.kind)).toEqual(["reps"]);
    });

});

test("week stats", () => {
    const stats = computeWeekStats([
        session("1", "2026-01-05", lift("bench", sets(80, 8, 8)), run(30, 5, 300)),
        session("2", "2026-01-05", lift("squat", sets(100, 5), "legs")),
        session("3", "2026-01-04", run(15)),
    ]);
    expect(stats).toMatchObject({
        workouts: 3,
        sets: 3,
        volumeKg: 1780,
        daysTrained: ["2026-01-04", "2026-01-05"],
        cardio: { sessions: 2, minutes: 45, distanceKm: 5, calories: 300 },
    });
    expect(stats.setsPerMuscle).toMatchObject({ chest: 2, legs: 1, back: 0 });
    expect(computeWeekStats([])).toMatchObject({ workouts: 0, sets: 0, volumeKg: 0, daysTrained: [] });
});

test("next routine day", () => {
    const days = ["push", "pull", "legs"];
    expect(nextDayId(days, "push")).toBe("pull");
    expect(nextDayId(days, "legs")).toBe("push"); // wraps around
    expect(nextDayId(days, null)).toBe("push"); // none done yet
    expect(nextDayId(days, "deleted-day")).toBe("push");
    expect(nextDayId([], null)).toBeNull();
});
