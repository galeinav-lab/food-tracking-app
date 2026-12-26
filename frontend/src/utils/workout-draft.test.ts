import { ILastTime } from "../models/workout";
import {
    LogEntry,
    LogForm,
    SetRow,
    clearDraft,
    decideDraft,
    fromPrefill,
    fromSession,
    loadDraft,
    newSetRow,
    parseNumber,
    saveDraft,
    toLogEntry,
    toSaveInput,
} from "./workout-draft";

const TODAY = "2026-01-05";
const LAST: ILastTime = { date: "2026-01-01", sets: [{ weightKg: 80, reps: 8 }] };

const lift = (sets: SetRow[], last: ILastTime | null = LAST): LogEntry => ({
    exerciseId: "bench",
    name: "Bench press",
    kind: "strength",
    last,
    suggestion: null,
    sets,
    cardio: { minutes: "", km: "", kcal: "", addToBurn: true },
});
const run = (minutes: string, km = "", kcal = ""): LogEntry => ({
    ...lift([], null),
    exerciseId: "run",
    name: "Run",
    kind: "cardio",
    cardio: { minutes, km, kcal, addToBurn: true },
});
const form = (...entries: LogEntry[]): LogForm => ({ date: TODAY, name: " Push ", entries });

function errorOf(logForm: LogForm): string | null {
    const result = toSaveInput(logForm);
    return "error" in result ? result.error : null;
}

test("a comma works as the decimal point", () => {
    expect(parseNumber("82,5")).toBe(82.5);
    expect(parseNumber(" 82.5 ")).toBe(82.5);
    expect(parseNumber("")).toBeNaN();
    expect(parseNumber("abc")).toBeNaN();
});

describe("toSaveInput", () => {

    test("empty rows and empty exercises are skipped", () => {
        const logForm = form(
            lift([newSetRow("82,5", "8", 2), newSetRow(), newSetRow("80", "7")]),
            { ...lift([newSetRow()]), exerciseId: "row" },
            run("")
        );
        expect(toSaveInput(logForm)).toEqual({
            input: {
                date: TODAY,
                name: "Push",
                entries: [{ exerciseId: "bench", sets: [{ weightKg: 82.5, reps: 8, rir: 2 }, { weightKg: 80, reps: 7 }] }],
            },
        });
    });

    test("RIR 0 is saved, not dropped", () => {
        const result = toSaveInput(form(lift([newSetRow("80", "8", 0)])));
        expect(result).toMatchObject({ input: { entries: [{ sets: [{ rir: 0 }] }] } });
    });

    test("an empty weight means bodyweight only when last time was too, or there is no last time", () => {
        const bodyweight = { input: { entries: [{ sets: [{ weightKg: 0, reps: 10 }] }] } };
        expect(toSaveInput(form(lift([newSetRow("", "10")], null)))).toMatchObject(bodyweight);
        const last: ILastTime = { date: null, sets: [{ weightKg: 0, reps: 9 }] };
        expect(toSaveInput(form(lift([newSetRow("", "10")], last)))).toMatchObject(bodyweight);
        expect(errorOf(form(lift([newSetRow("", "10")])))).toBe("Bench press, set 1: add the weight (0 for bodyweight).");
    });

    test("cardio", () => {
        expect(toSaveInput(form(run("30", "5,2", "")))).toMatchObject({
            input: { entries: [{ exerciseId: "run", cardio: { minutes: 30, distanceKm: 5.2, addToBurn: true } }] },
        });
    });

    test("says what is wrong and where", () => {
        const reps = "Bench press, set 2: reps must be a whole number from 1 to 500.";
        const secondSet = (kg: string, repsText: string) => form(lift([newSetRow("80", "8"), newSetRow(kg, repsText)]));
        expect(errorOf(secondSet("80", ""))).toBe("Bench press, set 2: add the reps, or remove the set.");
        expect(errorOf(secondSet("80", "7,5"))).toBe(reps);
        expect(errorOf(secondSet("80", "0"))).toBe(reps);
        expect(errorOf(secondSet("80", "501"))).toBe(reps);
        expect(errorOf(secondSet("1001", "8"))).toBe("Bench press, set 2: weight must be between 0 and 1000 kg.");
        expect(errorOf(secondSet("abc", "8"))).toBe("Bench press, set 2: weight must be between 0 and 1000 kg.");
        expect(errorOf(form(run("", "5")))).toBe("Run: add the minutes.");
        expect(errorOf(form(run("0")))).toBe("Run: minutes must be from 1 to 1440.");
        expect(errorOf(form(run("30", "1001")))).toBe("Run: km must be from 0 to 1000.");
        expect(errorOf(form(run("30", "", "-1")))).toBe("Run: kcal must be from 0 to 20,000.");
        expect(errorOf(form(lift([newSetRow()])))).toBe("Fill in at least one set or cardio first.");
        expect(errorOf({ ...form(run("30")), date: "" })).toBe("Pick a date.");
    });

});

describe("building the form", () => {

    test("a routine day starts with empty rows, as many as planned", () => {
        const item = { exerciseId: "bench", name: "Bench press", kind: "strength" as const, last: LAST, suggestion: null };
        const logForm = fromPrefill(
            { routineId: "r", routineDayId: "d", dayName: "Push", items: [{ ...item, targetSets: 4 }] },
            TODAY
        );
        expect(logForm).toMatchObject({ date: TODAY, name: "Push", routineId: "r", routineDayId: "d" });
        expect(logForm.entries[0].sets.map((s) => [s.kg, s.reps, s.rir])).toEqual(Array(4).fill(["", "", null]));
        expect(toLogEntry(item).sets).toHaveLength(1); // no plan: as many as last time
        expect(toLogEntry({ ...item, last: null }).sets).toHaveLength(3);
    });

    test("a saved workout opened for editing saves back the same", () => {
        const sets = [{ weightKg: 82.5, reps: 8, rir: 0 }, { weightKg: 0, reps: 12 }];
        const cardio = { minutes: 30, distanceKm: 5, calories: 300, addToBurn: false };
        const logForm = fromSession({
            _id: "s",
            userId: "u",
            date: TODAY,
            entries: [
                { exerciseId: "bench", name: "Bench press", kind: "strength", sets },
                { exerciseId: "run", name: "Run", kind: "cardio", cardio },
            ],
            createdAt: "",
            updatedAt: "",
        });
        expect(toSaveInput(logForm)).toMatchObject({
            input: { entries: [{ exerciseId: "bench", sets }, { exerciseId: "run", cardio }] },
        });
    });

});

describe("the unsaved draft", () => {

    beforeEach(() => localStorage.clear());

    test("is kept per user until cleared", () => {
        const draft = form(run("30"));
        saveDraft("a", draft);
        expect(loadDraft("a")).toEqual(draft);
        expect(loadDraft("b")).toBeNull();
        clearDraft("a");
        expect(loadDraft("a")).toBeNull();
    });

    test("a broken one is ignored", () => {
        localStorage.setItem("ft_workout_draft_a", "{not json");
        expect(loadDraft("a")).toBeNull();
        localStorage.setItem("ft_workout_draft_a", "{}");
        expect(loadDraft("a")).toBeNull();
    });

    test("decideDraft: every case", () => {
        const push: LogForm = { ...form(run("30")), routineDayId: "push" };
        const blank: LogForm = form(run("30"));
        const yesterday = "2026-01-04";

        expect(decideDraft(null, TODAY, "push")).toBe("none");
        expect(decideDraft(null, TODAY, null)).toBe("none");
        // Today's draft
        expect(decideDraft(push, TODAY, "push")).toBe("restore");
        expect(decideDraft(push, TODAY, null)).toBe("restore");
        expect(decideDraft(blank, TODAY, null)).toBe("restore");
        expect(decideDraft(push, TODAY, "pull")).toBe("ask");
        expect(decideDraft(blank, TODAY, "pull")).toBe("ask");
        // An older one
        expect(decideDraft({ ...push, date: yesterday }, TODAY, "push")).toBe("ask");
        expect(decideDraft({ ...push, date: yesterday }, TODAY, "pull")).toBe("ask");
        expect(decideDraft({ ...push, date: yesterday }, TODAY, null)).toBe("ask");
        expect(decideDraft({ ...push, date: "" }, TODAY, "push")).toBe("ask"); // the date was cleared
    });

});
