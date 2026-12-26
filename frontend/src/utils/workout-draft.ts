// ── Log-workout form state ─────────────────────────────────────────────────
// The form keeps what was typed as text; this file turns it into a save request
// (or a message about what's missing) and keeps an unsaved workout in
// localStorage, per user, so leaving the page doesn't lose it.
import { ExerciseKind, MuscleGroup } from "../models/strength";
import {
    IExerciseLast,
    ILastTime,
    IPrefill,
    IPrefillItem,
    ISaveEntryInput,
    ISaveSessionInput,
    ISuggestion,
    IWorkoutSession,
    IWorkoutSet,
} from "../models/workout";

export interface SetRow {
    key: string;
    kg: string;
    reps: string;
    rir: number | null;
}

export interface CardioFields {
    minutes: string;
    km: string;
    kcal: string;
    addToBurn: boolean;
}

export interface LogEntry {
    exerciseId: string;
    name: string;
    kind: ExerciseKind;
    muscleGroup?: MuscleGroup;
    last: ILastTime | null;
    suggestion: ISuggestion | null;
    targetMinutes?: number;
    sets: SetRow[]; // strength
    cardio: CardioFields; // cardio
}

export interface LogForm {
    date: string;
    name: string;
    routineId?: string;
    routineDayId?: string;
    entries: LogEntry[];
}

const DEFAULT_SETS = 3;
const EMPTY_CARDIO: CardioFields = { minutes: "", km: "", kcal: "", addToBurn: true };

let nextKey = 0;
export const newSetRow = (kg = "", reps = "", rir: number | null = null): SetRow => ({
    key: Date.now().toString(36) + "-" + nextKey++, // unique across a restored draft too
    kg,
    reps,
    rir,
});

// Rows start empty with last time's numbers as placeholders, so nothing that
// wasn't done can be saved by accident. "Use" fills in the suggestion.
export function toLogEntry(item: IExerciseLast | IPrefillItem): LogEntry {
    const target: Partial<IPrefillItem> = item;
    const rows = target.targetSets ?? item.last?.sets?.length ?? DEFAULT_SETS;
    return {
        exerciseId: item.exerciseId,
        name: item.name,
        kind: item.kind,
        muscleGroup: item.muscleGroup,
        last: item.last,
        suggestion: item.suggestion,
        targetMinutes: target.targetMinutes,
        sets: item.kind === "strength" ? Array.from({ length: rows }, () => newSetRow()) : [],
        cardio: EMPTY_CARDIO,
    };
}

export function fromPrefill(prefill: IPrefill, date: string): LogForm {
    return {
        date,
        name: prefill.dayName,
        routineId: prefill.routineId,
        routineDayId: prefill.routineDayId,
        entries: prefill.items.map(toLogEntry),
    };
}

export function fromSession(session: IWorkoutSession): LogForm {
    return {
        date: session.date,
        name: session.name ?? "",
        entries: session.entries.map((entry) => ({
            exerciseId: entry.exerciseId,
            name: entry.name,
            kind: entry.kind,
            muscleGroup: entry.muscleGroup,
            last: null,
            suggestion: null,
            sets: (entry.sets ?? []).map((s) => newSetRow(String(s.weightKg), String(s.reps), s.rir ?? null)),
            cardio: entry.cardio
                ? {
                      minutes: String(entry.cardio.minutes),
                      km: entry.cardio.distanceKm ? String(entry.cardio.distanceKm) : "",
                      kcal: entry.cardio.calories ? String(entry.cardio.calories) : "",
                      addToBurn: entry.cardio.addToBurn,
                  }
                : EMPTY_CARDIO,
        })),
    };
}

// "82,5" and "82.5" both work: some phone keyboards only offer a comma.
export function parseNumber(text: string): number {
    const trimmed = text.trim();
    return trimmed === "" ? NaN : Number(trimmed.replace(",", "."));
}

// A set counts once it has reps; a cardio once it has minutes.
export const isSetFilled = (row: SetRow): boolean => row.reps.trim() !== "";
export const isCardioFilled = (cardio: CardioFields): boolean => cardio.minutes.trim() !== "";

// Bodyweight can only be assumed when last time was bodyweight too, or when the
// exercise is new.
export const isBodyweight = (entry: LogEntry): boolean => (entry.last?.sets ?? []).every((s) => s.weightKg === 0);

const inRange = (n: number, min: number, max: number): boolean => Number.isFinite(n) && n >= min && n <= max;

function toSets(entry: LogEntry): { sets: IWorkoutSet[] } | { error: string } {
    const sets: IWorkoutSet[] = [];
    for (let i = 0; i < entry.sets.length; i++) {
        const row = entry.sets[i];
        const where = entry.name + ", set " + (i + 1) + ": ";
        if (!isSetFilled(row)) {
            if (row.kg.trim() !== "") return { error: where + "add the reps, or remove the set." };
            continue;
        }
        const reps = parseNumber(row.reps);
        if (!Number.isInteger(reps) || !inRange(reps, 1, 500)) {
            return { error: where + "reps must be a whole number from 1 to 500." };
        }
        if (row.kg.trim() === "" && !isBodyweight(entry)) {
            return { error: where + "add the weight (0 for bodyweight)." };
        }
        const weightKg = row.kg.trim() === "" ? 0 : parseNumber(row.kg);
        if (!inRange(weightKg, 0, 1000)) return { error: where + "weight must be between 0 and 1000 kg." };
        sets.push({ weightKg, reps, ...(row.rir === null ? {} : { rir: row.rir }) });
    }
    return { sets };
}

function toCardio(entry: LogEntry): { cardio: ISaveEntryInput["cardio"] } | { error: string } {
    const { minutes, km, kcal, addToBurn } = entry.cardio;
    if (!isCardioFilled(entry.cardio)) {
        if (km.trim() !== "" || kcal.trim() !== "") return { error: entry.name + ": add the minutes." };
        return { cardio: undefined };
    }
    if (!inRange(parseNumber(minutes), 1, 1440)) return { error: entry.name + ": minutes must be from 1 to 1440." };
    if (km.trim() !== "" && !inRange(parseNumber(km), 0, 1000)) {
        return { error: entry.name + ": km must be from 0 to 1000." };
    }
    if (kcal.trim() !== "" && !inRange(parseNumber(kcal), 0, 20000)) {
        return { error: entry.name + ": kcal must be from 0 to 20,000." };
    }
    return {
        cardio: {
            minutes: parseNumber(minutes),
            distanceKm: km.trim() === "" ? undefined : parseNumber(km),
            calories: kcal.trim() === "" ? undefined : parseNumber(kcal),
            addToBurn,
        },
    };
}

// Exercises and sets left empty are simply not saved.
export function toSaveInput(form: LogForm): { input: ISaveSessionInput } | { error: string } {
    if (form.date === "") return { error: "Pick a date." };

    const entries: ISaveEntryInput[] = [];
    for (const entry of form.entries) {
        if (entry.kind === "cardio") {
            const result = toCardio(entry);
            if ("error" in result) return result;
            if (result.cardio) entries.push({ exerciseId: entry.exerciseId, cardio: result.cardio });
        } else {
            const result = toSets(entry);
            if ("error" in result) return result;
            if (result.sets.length > 0) entries.push({ exerciseId: entry.exerciseId, sets: result.sets });
        }
    }
    if (entries.length === 0) return { error: "Fill in at least one set or cardio first." };

    return {
        input: {
            date: form.date,
            name: form.name.trim(),
            routineId: form.routineId,
            routineDayId: form.routineDayId,
            entries,
        },
    };
}

// ── Unsaved draft ──────────────────────────────────────────────────────────

const draftKey = (userId: string): string => "ft_workout_draft_" + userId;

export function loadDraft(userId: string): LogForm | null {
    try {
        const draft = JSON.parse(localStorage.getItem(draftKey(userId)) ?? "null") as LogForm | null;
        return draft && Array.isArray(draft.entries) ? draft : null;
    } catch {
        return null;
    }
}

// Storage can be full or blocked; the form itself still works then.
export function saveDraft(userId: string, form: LogForm): void {
    try {
        localStorage.setItem(draftKey(userId), JSON.stringify(form));
    } catch (err) {
        console.error("Failed to keep the workout draft", err);
    }
}

// What to do with an unsaved workout when the log page opens. Today's workout for
// the same routine day (or with no day asked for) simply comes back; any other one
// is offered first, so it can't take over the workout the user meant to log.
export type DraftDecision = "none" | "restore" | "ask";

export function decideDraft(draft: LogForm | null, today: string, dayId: string | null): DraftDecision {
    if (!draft) return "none";
    const isSameDay = dayId === null || draft.routineDayId === dayId;
    return draft.date === today && isSameDay ? "restore" : "ask";
}

export function clearDraft(userId: string): void {
    localStorage.removeItem(draftKey(userId));
}
