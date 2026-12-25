// ── Routine editor state ───────────────────────────────────────────────────
// The editor keeps what was typed as text; this file turns it into a save request,
// or a message about what's wrong. Also holds the "Start from" templates.
import { IRoutine, ISaveRoutineInput, ISaveRoutineItem } from "../models/routine";
import { ExerciseKind, IStrengthExercise, MuscleGroup } from "../models/strength";
import { parseNumber } from "./workout-draft";

export interface ItemDraft {
    _id?: string;
    exerciseId: string;
    name: string;
    kind: ExerciseKind;
    muscleGroup?: MuscleGroup;
    sets: string;
    repMin: string;
    repMax: string;
    minutes: string;
}

export interface DayDraft {
    key: string;
    _id?: string;
    name: string;
    items: ItemDraft[];
}

export interface RoutineDraft {
    name: string;
    days: DayDraft[];
}

export interface RoutineTemplate {
    label: string;
    name: string;
    days: string[];
}

// Day names only: a starting point, never a plan.
export const TEMPLATES: RoutineTemplate[] = [
    { label: "PPL + Upper", name: "Push · Pull · Legs · Upper", days: ["Push", "Pull", "Legs", "Upper"] },
    { label: "Push / Pull / Legs", name: "Push · Pull · Legs", days: ["Push", "Pull", "Legs"] },
    { label: "Upper / Lower", name: "Upper · Lower", days: ["Upper A", "Lower A", "Upper B", "Lower B"] },
    { label: "A / B", name: "A · B", days: ["A", "B"] },
    { label: "Full body", name: "Full body ×3", days: ["Full body 1", "Full body 2", "Full body 3"] },
    { label: "Blank", name: "My routine", days: ["Day 1"] },
];

export const MAX_DAYS = 14;

let nextKey = 0;
export const newDay = (name: string): DayDraft => ({ key: "day-" + nextKey++, name, items: [] });

export const fromTemplate = (template: RoutineTemplate): RoutineDraft => ({
    name: template.name,
    days: template.days.map(newDay),
});

export function toItemDraft(exercise: IStrengthExercise): ItemDraft {
    const { _id, name, kind, muscleGroup } = exercise;
    return { exerciseId: _id, name, kind, muscleGroup, sets: "3", repMin: "8", repMax: "12", minutes: "20" };
}

const text = (n: number | undefined): string => (n === undefined ? "" : String(n));

export function fromRoutine(routine: IRoutine): RoutineDraft {
    return {
        name: routine.name,
        days: routine.days.map((day) => ({
            key: day._id,
            _id: day._id,
            name: day.name,
            items: day.items.map((item) => ({
                _id: item._id,
                exerciseId: item.exerciseId,
                name: item.name,
                kind: item.kind,
                muscleGroup: item.muscleGroup,
                sets: text(item.targetSets),
                repMin: text(item.repMin),
                repMax: text(item.repMax),
                minutes: text(item.targetMinutes),
            })),
        })),
    };
}

const isWhole = (n: number, max: number): boolean => Number.isInteger(n) && n >= 1 && n <= max;

function toItem(item: ItemDraft): ISaveRoutineItem | { error: string } {
    const { _id, exerciseId } = item;
    if (item.kind === "cardio") {
        const targetMinutes = parseNumber(item.minutes);
        if (!(targetMinutes >= 1 && targetMinutes <= 1440)) return { error: "minutes must be from 1 to 1440." };
        return { _id, exerciseId, targetMinutes };
    }

    // One rep number is enough: "8" means 8–8.
    const targetSets = parseNumber(item.sets);
    const repMin = parseNumber(item.repMin || item.repMax);
    const repMax = parseNumber(item.repMax || item.repMin);
    if (!isWhole(targetSets, 50)) return { error: "sets must be a whole number from 1 to 50." };
    if (!isWhole(repMin, 500) || !isWhole(repMax, 500)) return { error: "reps must be whole numbers from 1 to 500." };
    if (repMin > repMax) return { error: "the lower reps go first." };
    return { _id, exerciseId, targetSets, repMin, repMax };
}

export function toRoutineInput(draft: RoutineDraft): { input: ISaveRoutineInput } | { error: string } {
    if (!draft.name.trim()) return { error: "Name your routine." };

    const days: ISaveRoutineInput["days"] = [];
    for (const day of draft.days) {
        if (!day.name.trim()) return { error: "Every day needs a name." };
        const items: ISaveRoutineItem[] = [];
        for (const itemDraft of day.items) {
            const item = toItem(itemDraft);
            if ("error" in item) return { error: day.name.trim() + ", " + itemDraft.name + ": " + item.error };
            items.push(item);
        }
        days.push({ _id: day._id, name: day.name.trim(), items });
    }
    return { input: { name: draft.name.trim(), days } };
}
