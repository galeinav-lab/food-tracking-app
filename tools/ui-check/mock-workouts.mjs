// Canned workout data for mock-api.mjs: a 4-day routine, a few logged workouts and
// their stats. Dates are relative to today, so "this week" always has something in it.
const ts = "2026-10-01T08:00:00.000Z";
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
const ago = (days) => new Date(Date.parse(today + "T00:00:00Z") - days * 86400000).toISOString().slice(0, 10);
const weekday = new Date(today + "T00:00:00Z").getUTCDay();
const weekStart = ago(weekday);
const weekEnd = ago(weekday - 6);

const id = (n) => String(n).padStart(24, "0");
const library = [
    ["back", "Lat pulldown"], ["back", "Seated cable row"], ["back", "Pull-ups"],
    ["back", "Barbell row (overhand, controlled tempo)"], ["chest", "Bench press"], ["chest", "Incline dumbbell press"],
    ["triceps", "Rope pushdown"], ["shoulders", "Lateral raise"], ["legs", "Squat"],
    [null, "Incline walk"], [null, "Running"],
].map(([muscleGroup, name], i) => ({
    _id: id(i + 1), userId: "u1", kind: muscleGroup ? "strength" : "cardio", ...(muscleGroup ? { muscleGroup } : {}), name,
    createdAt: ts, updatedAt: ts,
}));
const byName = (name) => library.find((ex) => ex.name === name);
const snapshot = ({ _id, name, kind, muscleGroup }) => ({ exerciseId: _id, name, kind, muscleGroup });
const sets = (weightKg, reps, rir) => reps.map((r, i) => ({ weightKg, reps: r, ...(rir ? { rir: rir[i] } : {}) }));
const lift = (name, ...groups) => ({ ...snapshot(byName(name)), sets: groups.flat() });
const cardio = (name, minutes, distanceKm, calories) => ({ ...snapshot(byName(name)), cardio: { minutes, distanceKm, calories, addToBurn: true } });

const push = [
    lift("Bench press", sets(82.5, [8, 7, 6], [2, 1, 0])), lift("Incline dumbbell press", sets(26, [10, 10, 9], [2, undefined, 1])),
    lift("Lateral raise", sets(10, [15, 15, 12, 12])), lift("Rope pushdown", sets(25, [12, 12]), sets(22.5, [14])),
    cardio("Incline walk", 30, 2.8, 210),
];
const pull = [
    lift("Lat pulldown", sets(57.5, [10, 10, 9])), lift("Barbell row (overhand, controlled tempo)", sets(62.5, [8, 8, 8])),
    lift("Pull-ups", sets(0, [9, 8, 6])),
];
const session = (n, daysAgo, name, entries) => ({ _id: id(100 + n), userId: "u1", date: ago(daysAgo), name, entries, createdAt: ts, updatedAt: ts });
const sessions = [
    session(1, 0, "Push", push), session(2, 2, "Upper", [...pull.slice(0, 2), push[0]]), session(3, 5, "Legs", [lift("Squat", sets(90, [5, 5, 5, 5, 5]))]),
    session(4, 7, "", [cardio("Running", 25, 4.2, undefined)]), session(5, 9, "Pull", pull), session(6, 11, "Push", push.slice(0, 4)),
];

const day = (n, name, daysAgo, items) => ({
    _id: id(200 + n), name, lastDone: daysAgo === null ? null : ago(daysAgo),
    items: items.map(([exercise, targetSets, repMin, repMax], i) => ({
        _id: id(300 + n * 20 + i), ...snapshot(byName(exercise)), ...(repMin ? { targetSets, repMin, repMax } : { targetMinutes: targetSets }),
    })),
});
const routine = {
    _id: id(200), name: "Push · Pull · Legs · Upper", isActive: true, nextDayId: id(202),
    days: [
        day(1, "Push", 0, [["Bench press", 3, 6, 8], ["Incline dumbbell press", 3, 8, 12], ["Lateral raise", 4, 12, 15], ["Rope pushdown", 3, 10, 14], ["Incline walk", 30]]),
        day(2, "Pull", 9, [["Lat pulldown", 3, 8, 10], ["Barbell row (overhand, controlled tempo)", 3, 8, 8], ["Pull-ups", 3, 6, 10], ["Incline walk", 20]]),
        day(3, "Legs", 5, [["Squat", 5, 5, 5]]),
        day(4, "Upper", null, []),
    ],
};

const record = (name, kind, value, extra = {}) => ({ exerciseId: byName(name)._id, name, kind, value, date: today, sessionId: id(101), ...extra });
const records = [
    record("Bench press", "weight", 82.5, { weightKg: 82.5, reps: 8 }), record("Bench press", "est1rm", 104.5, { weightKg: 82.5, reps: 8 }),
    record("Lat pulldown", "weight", 57.5, { weightKg: 57.5, reps: 10 }),
];

const week = (workouts, setCount, volumeKg, daysTrained, perMuscle, cardioStats) => ({
    workouts, sets: setCount, volumeKg, daysTrained,
    setsPerMuscle: { back: 0, chest: 0, biceps: 0, triceps: 0, shoulders: 0, abs: 0, legs: 0, ...perMuscle }, cardio: cardioStats,
});
const summary = {
    weekStart, weekEnd, records,
    thisWeek: week(3, 34, 9840, [ago(0), ago(2), ago(5)].filter((d) => d >= weekStart), { back: 9, chest: 9, triceps: 3, shoulders: 4, legs: 5 }, { sessions: 1, minutes: 30, distanceKm: 2.8, calories: 210 }),
    lastWeek: week(4, 31, 10260, [], { back: 12, chest: 6, biceps: 4, triceps: 3, shoulders: 4, legs: 8 }, { sessions: 2, minutes: 45, distanceKm: 6.1, calories: 390 }),
};
const emptyWeek = week(0, 0, 0, [], {}, { sessions: 0, minutes: 0, distanceKm: 0, calories: 0 });

const lastOf = (exerciseId) => {
    const entry = sessions.flatMap((s) => s.entries.map((e) => ({ ...e, date: s.date }))).find((e) => e.exerciseId === exerciseId);
    return entry ? { date: entry.date, sets: entry.sets, cardio: entry.cardio } : null;
};
// The same rules as backend utils/workout-stats.ts, for the canned numbers above.
const suggest = (exercise, last, item) => {
    if (exercise.kind === "cardio" || !last) return null;
    const { weightKg } = last.sets[0];
    if (weightKg === 0) return { sets: last.sets.map((s) => ({ weightKg: 0, reps: s.reps + 1 })), text: "Try one more rep than last time on each set." };
    if (!item) return { sets: last.sets.map((s, i) => (i === 0 ? { weightKg, reps: s.reps + 1 } : { weightKg: s.weightKg, reps: s.reps })), text: `Stay at ${weightKg} kg and try ${last.sets[0].reps + 1} reps on the first set.` };
    const { targetSets, repMin, repMax } = item;
    const fit = (list) => Array.from({ length: targetSets }, (_, i) => list[Math.min(i, list.length - 1)]);
    const weights = (list) => [...new Set(list.map((s) => s.weightKg))].length === 1 ? list[0].weightKg : list.map((s) => s.weightKg).join(" · ");
    if (last.sets.length >= targetSets && last.sets.every((s) => s.reps >= repMax)) {
        const next = fit(last.sets.map((s) => ({ weightKg: s.weightKg + 2.5, reps: repMin })));
        return { sets: next, text: `You hit ${repMax} on every set last time. Try ${weights(next)} kg for ${repMin} reps.` };
    }
    const next = fit(last.sets.map((s) => ({ weightKg: s.weightKg, reps: Math.min(repMax, s.reps + 1) })));
    if (last.sets.length < targetSets) return { sets: next, text: `You did ${last.sets.length} of ${targetSets} sets last time. Stay at ${weights(next)} kg and do all ${targetSets}.` };
    return { sets: next, text: `Stay at ${weights(next)} kg and aim for ${next.map((s) => s.reps).join(" · ")}.` };
};
const lastInfo = (exercise, item) => { const last = lastOf(exercise._id); return { ...snapshot(exercise), last, suggestion: suggest(exercise, last, item) }; };

// Bench-like progress for every lift; Running/Incline walk get minutes, one without km.
const progress = (exercise) => {
    const days = [84, 77, 70, 61, 52, 45, 38, 30, 21, 11, 2, 0];
    const isCardio = exercise.kind === "cardio";
    const isBodyweight = exercise.name === "Pull-ups";
    const series = days.map((d, i) => {
        const at = { sessionId: id(400 + i), date: ago(d) };
        if (isCardio) return { ...at, minutes: 20 + (i % 4) * 5, ...(i === 5 ? {} : { distanceKm: 2 + (i % 5) * 0.4 }) };
        if (isBodyweight) return { ...at, weightKg: 0, est1rm: 0, volumeKg: 0, reps: 5 + Math.floor(i / 3) };
        const weightKg = 70 + Math.round((i * 12.5) / 11 / 2.5) * 2.5;
        return { ...at, weightKg, est1rm: Math.round(weightKg * 12.6) / 10, volumeKg: weightKg * (20 + (i % 3)), reps: 8 };
    });
    const best = (kind, value, extra) => ({ kind, value, date: ago(2), sessionId: id(411), ...extra });
    return {
        ...snapshot(exercise), totalWorkouts: 14, firstDate: ago(98), series,
        records: isCardio ? [best("minutes", 35), best("distance", 3.6)]
            : isBodyweight ? [best("reps", 9, { weightKg: 0, reps: 9 })]
            : [best("weight", 82.5, { weightKg: 82.5, reps: 8 }), best("est1rm", 104.5, { weightKg: 82.5, reps: 8 }), best("reps", 15, { weightKg: 60, reps: 15 }), best("volume", 1815)],
        history: series.map((p) => ({
            sessionId: p.sessionId, date: p.date,
            ...(isCardio ? { cardio: { minutes: p.minutes, distanceKm: p.distanceKm } } : { sets: sets(p.weightKg, [p.reps, p.reps - 1, p.reps - 2], [2, 1, 0]) }),
        })).reverse(),
    };
};

const findExercise = (path) => library.find((ex) => ex._id === path.split("/")[4]) ?? byName("Bench press");

const starters = [
    ["back", "Pull-up", "Lat pulldown", "Barbell row", "Seated cable row", "One-arm dumbbell row"],
    ["chest", "Bench press", "Incline dumbbell press", "Machine chest press", "Cable fly", "Push-up"],
    ["shoulders", "Overhead press", "Dumbbell shoulder press", "Lateral raise", "Rear delt fly", "Face pull"],
    ["biceps", "Barbell curl", "Dumbbell curl", "Hammer curl", "Preacher curl"],
    ["triceps", "Triceps pushdown", "Overhead triceps extension", "Skull crusher", "Close-grip bench press"],
    ["legs", "Squat", "Deadlift", "Romanian deadlift", "Leg press", "Leg extension", "Leg curl", "Hip thrust", "Bulgarian split squat", "Calf raise"],
    ["abs", "Cable crunch", "Hanging leg raise", "Crunch", "Ab wheel rollout"],
].flatMap(([muscleGroup, ...names]) => names.map((name) => ({ name, muscleGroup })));

// [pattern, (url, empty) => data]; "empty" = a user who hasn't logged or planned anything.
export const workoutRoutes = [
    [/^\/api\/strength\/starters/, (url, empty) => (empty ? starters : starters.filter((s) => !byName(s.name)))],
    [/^\/api\/strength/, (url, empty) => (empty ? library.filter((ex) => ex.kind === "cardio") : library)],
    [/^\/api\/workouts\/summary\/week/, (url, empty) => (empty ? { ...summary, records: [], thisWeek: emptyWeek, lastWeek: emptyWeek } : summary)],
    [/^\/api\/workouts\/prefill/, (url) => {
        const picked = routine.days.find((d) => d._id === url.searchParams.get("routineDayId")) ?? routine.days[0];
        return {
            routineId: routine._id, routineDayId: picked._id, dayName: picked.name,
            items: picked.items.map(({ _id, ...item }) => ({ ...item, ...lastInfo(library.find((ex) => ex._id === item.exerciseId), item) })),
        };
    }],
    [/^\/api\/workouts\/exercises\/\w+\/last/, (url) => lastInfo(findExercise(url.pathname))],
    [/^\/api\/workouts\/exercises\/\w+\/progress/, (url, empty) => {
        const full = progress(findExercise(url.pathname));
        return empty ? { ...full, totalWorkouts: 0, firstDate: null, series: [], records: [], history: [] } : full;
    }],
    [/^\/api\/workouts\/routines/, (url, empty) => (empty ? [] : [routine])],
    [/^\/api\/workouts\/sessions\/\w+/, (url) => {
        const found = sessions.find((s) => s._id === url.pathname.split("/")[4]) ?? sessions[0];
        return { session: found, records: found === sessions[0] ? records.slice(0, 2) : [], numberInWeek: 3 };
    }],
    [/^\/api\/workouts\/sessions/, (url, empty) => (empty ? [] : sessions)],
];
