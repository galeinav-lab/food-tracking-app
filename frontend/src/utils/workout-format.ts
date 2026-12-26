// ── Workout text helpers ───────────────────────────────────────────────────
// How sets, cardio and records are written across the workout screens. Records,
// week numbers and suggestions are calculated by the backend; this only words them
// and adds up one workout's totals for its card.
import { ILastTime, INewRecord, IRecord, IWorkoutSession, IWorkoutSet, RecordKind } from "../models/workout";
import { IRoutineItem } from "../models/routine";

export const RECORD_LABEL: Record<RecordKind, string> = {
    weight: "Heaviest",
    est1rm: "Est. 1RM",
    reps: "Most reps",
    volume: "Best volume",
    minutes: "Longest",
    distance: "Farthest",
};

// 5940 -> "5,940", 82.5 -> "82.5"
export const fmtNum = (n: number, digits = 2): string => n.toLocaleString(undefined, { maximumFractionDigits: digits });

export const plural = (n: number, word: string): string => n + " " + word + (n === 1 ? "" : "s");

// "82.5 kg × 8 · 7 · 6 (RIR 2 · 1 · 0)"; a set at another weight starts a new part:
// "80 kg × 8, 75 kg × 10". A set without RIR shows "–"; a part with none has no brackets.
export function setsText(sets: IWorkoutSet[], showRir: boolean): string {
    const parts: IWorkoutSet[][] = [];
    for (const set of sets) {
        const current = parts[parts.length - 1];
        if (current && current[0].weightKg === set.weightKg) current.push(set);
        else parts.push([set]);
    }
    return parts
        .map((part) => {
            const { weightKg } = part[0];
            const weight = weightKg === 0 ? "Bodyweight" : fmtNum(weightKg) + " kg";
            const hasRir = showRir && part.some((s) => s.rir !== undefined);
            const rir = hasRir ? " (RIR " + part.map((s) => s.rir ?? "–").join(" · ") + ")" : "";
            return weight + " × " + part.map((s) => s.reps).join(" · ") + rir;
        })
        .join(", ");
}

// "30 min · 2.8 km · 210 kcal"
export function cardioText(cardio: { minutes: number; distanceKm?: number; calories?: number }): string {
    const parts = [fmtNum(cardio.minutes) + " min"];
    if (cardio.distanceKm) parts.push(fmtNum(cardio.distanceKm) + " km");
    if (cardio.calories) parts.push(fmtNum(cardio.calories, 0) + " kcal");
    return parts.join(" · ");
}

export function lastTimeText(last: Pick<ILastTime, "sets" | "cardio"> | null, showRir: boolean): string | null {
    if (last?.sets && last.sets.length > 0) return setsText(last.sets, showRir);
    if (last?.cardio) return cardioText(last.cardio);
    return null;
}

// "3 × 6–8", "3 × 10", "20 min"
export function targetText(item: Pick<IRoutineItem, "targetSets" | "repMin" | "repMax" | "targetMinutes">): string {
    if (item.targetMinutes) return fmtNum(item.targetMinutes) + " min";
    const reps = item.repMin === item.repMax ? String(item.repMax) : item.repMin + "–" + item.repMax;
    return item.targetSets + " × " + reps;
}

export function recordText(record: IRecord): string {
    switch (record.kind) {
        case "weight":
        case "reps":
            return record.weightKg ? fmtNum(record.weightKg) + " kg × " + record.reps : record.reps + " reps";
        case "est1rm":
            return fmtNum(record.value, 1) + " kg";
        case "volume":
            return fmtNum(record.value, 0) + " kg";
        case "minutes":
            return fmtNum(record.value) + " min";
        case "distance":
            return fmtNum(record.value) + " km";
    }
}

// One line per exercise: its first record's numbers and every kind it broke.
export function groupRecords(records: INewRecord[]): { exerciseId: string; name: string; records: INewRecord[] }[] {
    const groups: { exerciseId: string; name: string; records: INewRecord[] }[] = [];
    for (const record of records) {
        const group = groups.find((g) => g.exerciseId === record.exerciseId);
        if (group) group.records.push(record);
        else groups.push({ exerciseId: record.exerciseId, name: record.name, records: [record] });
    }
    return groups;
}

export function sessionTotals(session: IWorkoutSession): { sets: number; volumeKg: number; cardioMinutes: number } {
    const sets = session.entries.flatMap((e) => e.sets ?? []);
    return {
        sets: sets.length,
        volumeKg: sets.reduce((total, s) => total + s.weightKg * s.reps, 0),
        cardioMinutes: session.entries.reduce((total, e) => total + (e.cardio?.minutes ?? 0), 0),
    };
}

// "6 exercises · 20 sets · 5,940 kg · 30 min cardio"
export function sessionMeta(session: IWorkoutSession): string {
    const { sets, volumeKg, cardioMinutes } = sessionTotals(session);
    const parts = [plural(session.entries.length, "exercise")];
    if (sets > 0) parts.push(plural(sets, "set"));
    if (volumeKg > 0) parts.push(fmtNum(volumeKg, 0) + " kg");
    if (cardioMinutes > 0) parts.push(fmtNum(cardioMinutes) + " min cardio");
    return parts.join(" · ");
}

// 1 -> "1st", 2 -> "2nd", 11 -> "11th"
export function ordinal(n: number): string {
    const teen = n % 100 >= 11 && n % 100 <= 13;
    const suffix = teen ? "th" : { 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th";
    return n + suffix;
}
