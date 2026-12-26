import { IRoutine } from "../models/routine";
import { ItemDraft, RoutineDraft, TEMPLATES, fromRoutine, fromTemplate, toItemDraft, toRoutineInput } from "./routine-draft";

const squat: ItemDraft = {
    exerciseId: "squat", name: "Squat", kind: "strength", sets: "3", repMin: "6", repMax: "8", minutes: "",
};
const run: ItemDraft = { ...squat, exerciseId: "run", name: "Run", kind: "cardio", minutes: "20" };

const draft = (...items: ItemDraft[]): RoutineDraft => ({
    name: " My routine ",
    days: [{ key: "day-1", _id: "d1", name: " Legs ", items }],
});

function errorOf(routine: RoutineDraft): string | null {
    const result = toRoutineInput(routine);
    return "error" in result ? result.error : null;
}

test("names are trimmed, ids are kept, and each kind sends only its own targets", () => {
    expect(toRoutineInput(draft({ ...squat, _id: "i1" }, run))).toEqual({
        input: {
            name: "My routine",
            days: [{
                _id: "d1",
                name: "Legs",
                items: [
                    { _id: "i1", exerciseId: "squat", targetSets: 3, repMin: 6, repMax: 8 },
                    { exerciseId: "run", targetMinutes: 20 },
                ],
            }],
        },
    });
});

test("one rep number is enough", () => {
    const eight = { input: { days: [{ items: [{ repMin: 8, repMax: 8 }] }] } };
    expect(toRoutineInput(draft({ ...squat, repMin: "8", repMax: "" }))).toMatchObject(eight);
    expect(toRoutineInput(draft({ ...squat, repMin: "", repMax: "8" }))).toMatchObject(eight);
});

test("says what is wrong and where", () => {
    const reps = "Legs, Squat: reps must be whole numbers from 1 to 500.";
    expect(errorOf({ ...draft(squat), name: "  " })).toBe("Name your routine.");
    expect(errorOf({ name: "A", days: [{ key: "k", name: " ", items: [] }] })).toBe("Every day needs a name.");
    expect(errorOf(draft({ ...squat, sets: "" }))).toBe("Legs, Squat: sets must be a whole number from 1 to 50.");
    expect(errorOf(draft({ ...squat, sets: "51" }))).toBe("Legs, Squat: sets must be a whole number from 1 to 50.");
    expect(errorOf(draft({ ...squat, repMin: "", repMax: "" }))).toBe(reps);
    expect(errorOf(draft({ ...squat, repMin: "6,5" }))).toBe(reps);
    expect(errorOf(draft({ ...squat, repMin: "9" }))).toBe("Legs, Squat: the lower reps go first.");
    expect(errorOf(draft({ ...run, minutes: "" }))).toBe("Legs, Run: minutes must be from 1 to 1440.");
});

test("a saved routine opened in the editor saves back the same", () => {
    const routine: IRoutine = {
        _id: "r",
        name: "My routine",
        isActive: true,
        nextDayId: "d1",
        days: [{
            _id: "d1",
            name: "Legs",
            lastDone: null,
            items: [
                { _id: "i1", exerciseId: "squat", name: "Squat", kind: "strength", targetSets: 3, repMin: 6, repMax: 8 },
                { _id: "i2", exerciseId: "run", name: "Run", kind: "cardio", targetMinutes: 20 },
            ],
        }],
    };
    expect(toRoutineInput(fromRoutine(routine))).toMatchObject({
        input: {
            days: [{
                _id: "d1",
                items: [
                    { _id: "i1", exerciseId: "squat", targetSets: 3, repMin: 6, repMax: 8 },
                    { _id: "i2", exerciseId: "run", targetMinutes: 20 },
                ],
            }],
        },
    });
});

test("templates give empty days with their own keys, and new exercises valid targets", () => {
    const days = TEMPLATES.flatMap((template) => fromTemplate(template).days);
    expect(new Set(days.map((day) => day.key)).size).toBe(days.length);
    expect(days.every((day) => day.items.length === 0)).toBe(true);

    const base = { userId: "u", createdAt: "", updatedAt: "" };
    const items = [
        toItemDraft({ ...base, _id: "squat", name: "Squat", kind: "strength", muscleGroup: "legs" }),
        toItemDraft({ ...base, _id: "run", name: "Run", kind: "cardio" }),
    ];
    expect(errorOf(draft(...items))).toBeNull();
});
