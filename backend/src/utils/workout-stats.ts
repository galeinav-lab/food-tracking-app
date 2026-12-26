// ── Workout math (pure, no DB) ─────────────────────────────────────────────
// Every rule about workouts lives here: volume, est. 1RM, records, the progression
// suggestion, the weekly sum-up and which routine day is next. The services only
// gather the data. Nothing here is stored, it is computed on each request.
import { ExerciseKind, MUSCLE_GROUPS, MuscleGroup } from "../models/strength-exercise";

const MAX_KG = 1000;
const MAX_REPS = 500;

export interface SetInput {
    weightKg: number; // 0 = bodyweight
    reps: number;
}

export interface CardioInput {
    minutes: number;
    distanceKm?: number;
    calories?: number;
}

export interface EntryInput {
    exerciseId: string;
    name: string;
    kind: ExerciseKind;
    muscleGroup?: MuscleGroup;
    sets?: SetInput[];
    cardio?: CardioInput;
}

export interface SessionInput {
    id: string;
    date: string; // YYYY-MM-DD
    entries: EntryInput[];
}

// Avoids float noise like 82.50000000000001.
export const round2 = (n: number): number => Math.round(n * 100) / 100;

const sum = (list: number[]): number => list.reduce((total, n) => total + n, 0);

// 80 -> "80", 82.5 -> "82.5"
const formatKg = (n: number): string => String(round2(n));

export function setsVolume(sets: SetInput[]): number {
    return round2(sum(sets.map((s) => s.weightKg * s.reps)));
}

// Epley
export function estimateOneRepMax(set: SetInput): number {
    return round2(set.weightKg * (1 + set.reps / 30));
}

// ── Records ────────────────────────────────────────────────────────────────

// weight/est1rm/reps/volume are strength records; minutes/distance are cardio ones.
export type RecordKind = "weight" | "est1rm" | "reps" | "volume" | "minutes" | "distance";

export interface Best {
    kind: RecordKind;
    value: number;
    // The set behind it (weight, est1rm and reps records).
    weightKg?: number;
    reps?: number;
}

export interface DatedBest extends Best {
    date: string;
    sessionId: string;
}

export interface NewRecord extends DatedBest {
    exerciseId: string;
    name: string;
}

function pickSet(sets: SetInput[], better: (a: SetInput, b: SetInput) => boolean): SetInput {
    return sets.reduce((best, s) => (better(s, best) ? s : best));
}

// The best of each kind inside ONE workout. Zero values are left out, so a
// bodyweight exercise has no weight, 1RM or volume record.
export function entryBests(entry: EntryInput): Best[] {
    const bests: Best[] = [];

    if (entry.cardio) {
        bests.push({ kind: "minutes", value: entry.cardio.minutes });
        bests.push({ kind: "distance", value: entry.cardio.distanceKm ?? 0 });
    }

    if (entry.sets && entry.sets.length > 0) {
        const heaviest = pickSet(
            entry.sets,
            (a, b) => a.weightKg > b.weightKg || (a.weightKg === b.weightKg && a.reps > b.reps)
        );
        const strongest = pickSet(entry.sets, (a, b) => estimateOneRepMax(a) > estimateOneRepMax(b));
        const longest = pickSet(
            entry.sets,
            (a, b) => a.reps > b.reps || (a.reps === b.reps && a.weightKg > b.weightKg)
        );
        bests.push({ kind: "weight", value: heaviest.weightKg, ...plainSet(heaviest) });
        bests.push({ kind: "est1rm", value: estimateOneRepMax(strongest), ...plainSet(strongest) });
        bests.push({ kind: "reps", value: longest.reps, ...plainSet(longest) });
        bests.push({ kind: "volume", value: setsVolume(entry.sets) });
    }

    return bests.filter((b) => b.value > 0);
}

const plainSet = (s: SetInput): SetInput => ({ weightKg: s.weightKg, reps: s.reps });

// All-time records of one exercise. `sessions` oldest first, so a tie keeps the
// first date (for the heaviest weight, more reps at the same weight wins).
export function exerciseRecords(sessions: SessionInput[], exerciseId: string): DatedBest[] {
    const byKind = new Map<RecordKind, DatedBest>();
    for (const session of sessions) {
        for (const entry of session.entries) {
            if (entry.exerciseId !== exerciseId) continue;
            for (const best of entryBests(entry)) {
                const current = byKind.get(best.kind);
                const moreRepsAtSameWeight =
                    best.kind === "weight" && current?.value === best.value && (best.reps ?? 0) > (current.reps ?? 0);
                if (!current || best.value > current.value || moreRepsAtSameWeight) {
                    byKind.set(best.kind, { ...best, date: session.date, sessionId: session.id });
                }
            }
        }
    }
    return [...byKind.values()];
}

// The strength records each workout set at the time: strictly better than every
// workout before it. The first workout of an exercise is a baseline, not a record.
// `sessions` oldest first; the result keeps that order.
export function findNewRecords(sessions: SessionInput[]): NewRecord[] {
    const bestSoFar = new Map<string, Map<RecordKind, number>>();
    const records: NewRecord[] = [];

    for (const session of sessions) {
        for (const entry of session.entries) {
            if (entry.kind === "cardio") continue;
            const known = bestSoFar.get(entry.exerciseId);
            const next = known ?? new Map<RecordKind, number>();
            for (const best of entryBests(entry)) {
                const previous = next.get(best.kind) ?? 0;
                if (best.value <= previous) continue;
                next.set(best.kind, best.value);
                if (known) {
                    records.push({
                        ...best,
                        exerciseId: entry.exerciseId,
                        name: entry.name,
                        date: session.date,
                        sessionId: session.id,
                    });
                }
            }
            bestSoFar.set(entry.exerciseId, next);
        }
    }
    return records;
}

// A record beaten twice in the same list keeps only the latest one.
export function latestPerKind(records: NewRecord[]): NewRecord[] {
    const byKey = new Map<string, NewRecord>();
    for (const record of records) byKey.set(record.exerciseId + ":" + record.kind, record);
    return [...byKey.values()];
}

// ── Progression suggestion ─────────────────────────────────────────────────

export interface SuggestionInput {
    // The last logged workout's sets, or null when it was never logged.
    lastSets: SetInput[] | null;
    // The library row's old numbers, used only when there is no history.
    fallback?: { sets?: number; reps?: number; weightKg?: number };
    // Present when it comes from a routine day.
    repMin?: number;
    repMax?: number;
    targetSets?: number;
    weightStepKg: number;
}

export interface Suggestion {
    sets: SetInput[];
    text: string;
}

export function fallbackSets(fallback: SuggestionInput["fallback"]): SetInput[] | null {
    if (!fallback?.sets || !fallback.reps) return null;
    const set: SetInput = { weightKg: fallback.weightKg ?? 0, reps: fallback.reps };
    return Array.from({ length: fallback.sets }, () => ({ ...set }));
}

export function suggestNext(input: SuggestionInput): Suggestion | null {
    const { lastSets, repMin, repMax, targetSets, weightStepKg } = input;

    if (!lastSets || lastSets.length === 0) {
        const old = fallbackSets(input.fallback);
        if (!old) return null;
        const weight = old[0].weightKg === 0 ? "bodyweight" : formatKg(old[0].weightKg) + " kg";
        return {
            sets: fitSetCount(old, targetSets),
            text: "Start from your saved numbers: " + weight + " × " + old[0].reps + ".",
        };
    }

    const heaviest = Math.max(...lastSets.map((s) => s.weightKg));

    if (heaviest === 0) {
        return {
            sets: fitSetCount(lastSets.map((s) => ({ weightKg: 0, reps: Math.min(MAX_REPS, s.reps + 1) })), targetSets),
            text: "Try one more rep than last time on each set.",
        };
    }

    if (repMax === undefined) {
        const firstReps = Math.min(MAX_REPS, lastSets[0].reps + 1);
        return {
            sets: lastSets.map((s, i) => ({ weightKg: s.weightKg, reps: i === 0 ? firstReps : s.reps })),
            text: "Stay at " + formatKg(lastSets[0].weightKg) + " kg and try " + firstReps + " reps on the first set.",
        };
    }

    const planned = targetSets ?? lastSets.length;
    const isFinished = lastSets.length >= planned;

    if (isFinished && lastSets.every((s) => s.reps >= repMax)) {
        const nextReps = repMin ?? repMax;
        const stepUp = (kg: number): number => (kg === 0 ? 0 : Math.min(MAX_KG, round2(kg + weightStepKg)));
        const sets = fitSetCount(lastSets.map((s) => ({ weightKg: stepUp(s.weightKg), reps: nextReps })), planned);
        return {
            sets,
            text:
                "You hit " + repMax + " on every set last time. Try " + weightsText(sets) +
                " for " + nextReps + (nextReps === 1 ? " rep." : " reps."),
        };
    }

    // Same weight, one more rep on each set. A set that wasn't done repeats the one before it.
    const sets = fitSetCount(
        lastSets.map((s) => ({ weightKg: s.weightKg, reps: Math.min(repMax, s.reps + 1) })),
        planned
    );
    if (!isFinished) {
        return {
            sets,
            text:
                "You did " + lastSets.length + " of " + planned + " sets last time. Stay at " +
                weightsText(sets) + " and do all " + planned + ".",
        };
    }
    return {
        sets,
        text: "Stay at " + weightsText(sets) + " and aim for " + sets.map((s) => s.reps).join(" · ") + ".",
    };
}

// "80 kg", or every set's weight when they differ: "80 · 80 · 70 kg".
function weightsText(sets: SetInput[]): string {
    const weights = sets.map((s) => formatKg(s.weightKg));
    return (new Set(weights).size === 1 ? weights[0] : weights.join(" · ")) + " kg";
}

// The routine's number of sets wins over last time's: trim, or repeat the last set.
function fitSetCount(sets: SetInput[], count?: number): SetInput[] {
    if (!count) return sets;
    return Array.from({ length: count }, (_, i) => ({ ...sets[Math.min(i, sets.length - 1)] }));
}

// ── Weekly sum-up ──────────────────────────────────────────────────────────

export interface WeekStats {
    workouts: number;
    sets: number;
    volumeKg: number;
    daysTrained: string[];
    setsPerMuscle: Record<MuscleGroup, number>;
    cardio: { sessions: number; minutes: number; distanceKm: number; calories: number };
}

export function computeWeekStats(sessions: SessionInput[]): WeekStats {
    const entries = sessions.flatMap((s) => s.entries);
    const strength = entries.filter((e) => e.kind === "strength");
    const cardio = entries.flatMap((e) => (e.cardio ? [e.cardio] : []));

    const setsPerMuscle = {} as Record<MuscleGroup, number>;
    for (const group of MUSCLE_GROUPS) {
        setsPerMuscle[group] = sum(
            strength.filter((e) => e.muscleGroup === group).map((e) => e.sets?.length ?? 0)
        );
    }

    return {
        workouts: sessions.length,
        sets: sum(strength.map((e) => e.sets?.length ?? 0)),
        volumeKg: round2(sum(strength.map((e) => setsVolume(e.sets ?? [])))),
        daysTrained: [...new Set(sessions.map((s) => s.date))].sort(),
        setsPerMuscle,
        cardio: {
            sessions: cardio.length,
            minutes: round2(sum(cardio.map((c) => c.minutes))),
            distanceKm: round2(sum(cardio.map((c) => c.distanceKm ?? 0))),
            calories: Math.round(sum(cardio.map((c) => c.calories ?? 0))),
        },
    };
}

// ── Exercise progress ──────────────────────────────────────────────────────

export interface ProgressPoint {
    sessionId: string;
    date: string;
    // Strength
    weightKg?: number;
    est1rm?: number;
    volumeKg?: number;
    reps?: number; // most reps in a set: the chart for bodyweight exercises
    // Cardio
    minutes?: number;
    distanceKm?: number;
}

// One point per workout that has the exercise, in the order given.
export function progressSeries(sessions: SessionInput[], exerciseId: string): ProgressPoint[] {
    const points: ProgressPoint[] = [];
    for (const session of sessions) {
        const entry = session.entries.find((e) => e.exerciseId === exerciseId);
        if (!entry) continue;
        const point: ProgressPoint = { sessionId: session.id, date: session.date };
        if (entry.cardio) {
            point.minutes = entry.cardio.minutes;
            point.distanceKm = entry.cardio.distanceKm;
        } else {
            const sets = entry.sets ?? [];
            point.weightKg = Math.max(...sets.map((s) => s.weightKg));
            point.est1rm = Math.max(...sets.map(estimateOneRepMax));
            point.volumeKg = setsVolume(sets);
            point.reps = Math.max(...sets.map((s) => s.reps));
        }
        points.push(point);
    }
    return points;
}

// ── Routine order ──────────────────────────────────────────────────────────

// The day after the last one done, wrapping around; the first day when none was.
export function nextDayId(dayIds: string[], lastDoneDayId: string | null): string | null {
    if (dayIds.length === 0) return null;
    const lastIndex = lastDoneDayId === null ? -1 : dayIds.indexOf(lastDoneDayId);
    return dayIds[(lastIndex + 1) % dayIds.length];
}
