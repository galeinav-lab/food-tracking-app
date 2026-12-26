import { IWorkoutSession, IWorkoutSet } from "../models/workout";
import { cardioText, fmtNum, lastTimeText, ordinal, plural, sessionMeta, setsText, targetText } from "./workout-format";

// Numbers follow the device's language, so expected decimals are written with fmtNum.
const KG = fmtNum(82.5) + " kg";
const sets = (weightKg: number, reps: number[], rir: (number | undefined)[] = []): IWorkoutSet[] =>
    reps.map((r, i) => (rir[i] === undefined ? { weightKg, reps: r } : { weightKg, reps: r, rir: rir[i] }));

describe("setsText", () => {

    test("RIR on every set", () => {
        expect(setsText(sets(82.5, [8, 7, 6], [2, 1, 0]), true)).toBe(KG + " × 8 · 7 · 6 (RIR 2 · 1 · 0)");
    });

    test("RIR on some sets shows a dash for the others", () => {
        expect(setsText(sets(82.5, [8, 7, 6], [2, undefined, 0]), true)).toBe(KG + " × 8 · 7 · 6 (RIR 2 · – · 0)");
    });

    test("no RIR: no brackets", () => {
        expect(setsText(sets(82.5, [8, 7, 6]), true)).toBe(KG + " × 8 · 7 · 6");
    });

    test("RIR turned off: hidden even when it was logged", () => {
        expect(setsText(sets(82.5, [8, 7, 6], [2, 1, 0]), false)).toBe(KG + " × 8 · 7 · 6");
    });

    test("each weight is its own part, with its own RIR", () => {
        const mixed = [...sets(80, [8, 7], [1, 0]), ...sets(75, [10])];
        expect(setsText(mixed, true)).toBe("80 kg × 8 · 7 (RIR 1 · 0), 75 kg × 10");
    });

    test("no weight is bodyweight", () => {
        expect(setsText(sets(0, [10, 9]), true)).toBe("Bodyweight × 10 · 9");
    });

});

test("last time", () => {
    expect(lastTimeText(null, true)).toBeNull();
    expect(lastTimeText({ sets: [] }, true)).toBeNull();
    expect(lastTimeText({ sets: sets(80, [8], [1]) }, true)).toBe("80 kg × 8 (RIR 1)");
    expect(lastTimeText({ sets: sets(80, [8], [1]) }, false)).toBe("80 kg × 8");
    expect(lastTimeText({ cardio: { minutes: 30, distanceKm: 5, calories: 210 } }, true)).toBe("30 min · 5 km · 210 kcal");
    expect(cardioText({ minutes: 30 })).toBe("30 min");
});

test("targets", () => {
    expect(targetText({ targetSets: 3, repMin: 6, repMax: 8 })).toBe("3 × 6–8");
    expect(targetText({ targetSets: 3, repMin: 10, repMax: 10 })).toBe("3 × 10");
    expect(targetText({ targetMinutes: 20 })).toBe("20 min");
});

test("a workout's summary line", () => {
    const session: IWorkoutSession = {
        _id: "s",
        userId: "u",
        date: "2026-01-05",
        entries: [
            { exerciseId: "bench", name: "Bench press", kind: "strength", sets: sets(80, [5, 5]) },
            { exerciseId: "run", name: "Run", kind: "cardio", cardio: { minutes: 30, addToBurn: true } },
        ],
        createdAt: "",
        updatedAt: "",
    };
    expect(sessionMeta(session)).toBe("2 exercises · 2 sets · 800 kg · 30 min cardio");
    expect(sessionMeta({ ...session, entries: [session.entries[1]] })).toBe("1 exercise · 30 min cardio");
});

test("counting words", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 112].map(ordinal)).toEqual([
        "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "112th",
    ]);
    expect([plural(1, "set"), plural(0, "set")]).toEqual(["1 set", "0 sets"]);
});
