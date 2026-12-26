// ── WorkoutService ─────────────────────────────────────────────────────────
// Logged workouts and everything computed from them (week, records, progress,
// suggestions). The math is in utils/workout-stats.ts; this gathers the data.
//
// THE ONE LINK TO THE ENERGY SYSTEM is here: a cardio entry with calories and
// addToBurn gets a matching ExerciseEntry through exerciseService, which already
// recomputes the day. Nothing else about a workout touches DailySummary, the
// deficit or energy.ts, and sets/reps/kg never become calories.
import { Types } from "mongoose";
import { IStrengthExercise } from "../models/strength-exercise";
import { User } from "../models/user";
import { IWorkoutEntry, IWorkoutSession, WorkoutSession } from "../models/workout-session";
import {
    ForbiddenError,
    ResourceNotFound,
    UnauthorizedError,
    ValidationError,
} from "../models/client-error";
import {
    CreateSessionInput,
    ExerciseLast,
    ExerciseProgressResult,
    LastTime,
    PrefillResult,
    ProgressRange,
    SessionListQuery,
    SessionResult,
    UpdateSessionInput,
    WeekSummaryResult,
    WorkoutEntryInput,
} from "../types/workout";
import {
    addDaysToDateString,
    addMonthsToDateString,
    getWeekRange,
    isDateString,
    toDateStringInTz,
} from "../utils/date-tz";
import {
    SessionInput,
    computeWeekStats,
    exerciseRecords,
    fallbackSets,
    findNewRecords,
    latestPerKind,
    progressSeries,
    round2,
    suggestNext,
} from "../utils/workout-stats";
import { BaseService } from "./base-service";
import { exerciseService } from "./exercise-service";
import { routineService } from "./routine-service";
import { strengthService } from "./strength-service";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyFilter = any;

const DEFAULT_TZ = "Asia/Jerusalem";
const DEFAULT_WEIGHT_STEP_KG = 2.5;

const RANGE_MONTHS: Record<Exclude<ProgressRange, "all">, number> = { "1m": 1, "3m": 3, "6m": 6, "1y": 12 };

// Two workouts can share a date; the one logged first comes first.
const OLDEST_FIRST = { date: 1, createdAt: 1 } as const;
const NEWEST_FIRST = { date: -1, createdAt: -1 } as const;

class WorkoutService extends BaseService<IWorkoutSession> {

    public constructor() {
        super(WorkoutSession);
    }

    // ── Sessions ───────────────────────────────────────────────────────────

    public async list(userId: string, query: SessionListQuery): Promise<IWorkoutSession[]> {
        const filter: AnyFilter = { userId: new Types.ObjectId(userId) };
        if (query.from || query.to) {
            filter.date = {};
            if (query.from) filter.date.$gte = this.checkDate(query.from, "from");
            if (query.to) filter.date.$lte = this.checkDate(query.to, "to");
        }
        const find = WorkoutSession.find(filter).sort(NEWEST_FIRST);
        if (query.limit) find.limit(query.limit);
        return find.exec();
    }

    public async getOwned(userId: string, id: string): Promise<IWorkoutSession> {
        if (!Types.ObjectId.isValid(id)) {
            throw new ValidationError("Invalid workout id");
        }
        const doc = await WorkoutSession.findById(id).exec();
        if (!doc) throw new ResourceNotFound(0);
        if (String(doc.userId) !== userId) {
            throw new ForbiddenError("This workout doesn't belong to you");
        }
        return doc;
    }

    public async getResult(userId: string, id: string): Promise<SessionResult> {
        return this.toResult(await this.getOwned(userId, id));
    }

    public async createForUser(userId: string, input: CreateSessionInput): Promise<SessionResult> {
        await this.checkNotFuture(userId, input.date);
        const session = new WorkoutSession({
            userId: new Types.ObjectId(userId),
            date: input.date,
            name: input.name || undefined,
            entries: await this.toEntries(userId, input.entries, []),
            ...(await this.resolveRoutineLink(userId, input)),
        });
        await this.saveWithBurns(userId, session);
        return this.toResult(session);
    }

    public async update(userId: string, id: string, input: UpdateSessionInput): Promise<SessionResult> {
        const session = await this.getOwned(userId, id);
        await this.checkNotFuture(userId, input.date);

        const oldBurnIds = this.burnIds(session);
        const entries = await this.toEntries(userId, input.entries, session.entries);
        session.date = input.date;
        session.name = input.name || undefined;
        session.set("entries", entries);

        // New burns first, old ones after the save: a failure in between never
        // loses a burn the workout still points at.
        await this.saveWithBurns(userId, session);
        await this.removeBurns(userId, oldBurnIds);
        return this.toResult(session);
    }

    public async remove(userId: string, id: string): Promise<void> {
        const session = await this.getOwned(userId, id);
        await this.removeBurns(userId, this.burnIds(session));
        await session.deleteOne();
    }

    // ── Cardio → calorie burn ──────────────────────────────────────────────

    // Creates the burn entry of every cardio that wants one, then saves the
    // workout. If anything fails, the burns just created are taken back.
    private async saveWithBurns(userId: string, session: IWorkoutSession): Promise<void> {
        await session.validate();
        const created: string[] = [];
        try {
            for (const entry of session.entries) {
                const cardio = entry.cardio;
                if (!cardio?.addToBurn || !cardio.calories) continue;
                const burn = await exerciseService.add(userId, {
                    type: entry.name,
                    caloriesBurned: cardio.calories,
                    durationMin: cardio.minutes,
                    date: session.date,
                    source: "workout",
                });
                created.push(String(burn._id));
                cardio.burnEntryId = burn._id;
            }
            await session.save();
        } catch (err) {
            await this.removeBurns(userId, created);
            throw err;
        }
    }

    // A burn entry the user already deleted from the dashboard is simply gone.
    private async removeBurns(userId: string, ids: string[]): Promise<void> {
        for (const id of ids) {
            try {
                await exerciseService.remove(userId, id);
            } catch (err) {
                if (!(err instanceof ResourceNotFound)) throw err;
            }
        }
    }

    private burnIds(session: IWorkoutSession): string[] {
        return session.entries.flatMap((e) => (e.cardio?.burnEntryId ? [String(e.cardio.burnEntryId)] : []));
    }

    // ── Prefill, last time, suggestion ─────────────────────────────────────

    public async getPrefill(userId: string, routineDayId: string): Promise<PrefillResult> {
        const { routine, day } = await routineService.getOwnedDay(userId, routineDayId);
        const [library, weightStepKg] = await Promise.all([
            strengthService.getOwnedMap(userId, day.items.map((item) => String(item.exerciseId))),
            this.getWeightStep(userId),
        ]);

        const items = await Promise.all(
            day.items.map(async (item) => {
                const exercise = library.get(String(item.exerciseId));
                if (!exercise) return null;
                const { targetSets, repMin, repMax, targetMinutes } = item;
                return {
                    ...(await this.buildLast(userId, exercise, weightStepKg, { targetSets, repMin, repMax })),
                    targetSets,
                    repMin,
                    repMax,
                    targetMinutes,
                };
            })
        );

        return {
            routineId: String(routine._id),
            routineDayId: String(day._id),
            dayName: day.name,
            items: items.filter((item) => item !== null),
        };
    }

    // One exercise added on the spot: no rep range, so the ad-hoc suggestion.
    public async getLast(userId: string, exerciseId: string): Promise<ExerciseLast> {
        const exercise = await strengthService.getOwned(userId, exerciseId);
        return this.buildLast(userId, exercise, await this.getWeightStep(userId), {});
    }

    private async buildLast(
        userId: string,
        exercise: IStrengthExercise,
        weightStepKg: number,
        target: { targetSets?: number; repMin?: number; repMax?: number }
    ): Promise<ExerciseLast> {
        const filter: AnyFilter = {
            userId: new Types.ObjectId(userId),
            "entries.exerciseId": exercise._id,
        };
        const session = await WorkoutSession.findOne(filter).sort(NEWEST_FIRST).lean().exec();
        const entry = session?.entries.find((e) => String(e.exerciseId) === String(exercise._id));

        let last: LastTime | null = null;
        if (session && entry) {
            last = { date: session.date, sets: entry.sets, cardio: entry.cardio };
        } else if (exercise.kind === "strength") {
            const oldSets = fallbackSets(exercise);
            if (oldSets) last = { date: null, sets: oldSets };
        }

        return {
            exerciseId: String(exercise._id),
            name: exercise.name,
            kind: exercise.kind,
            muscleGroup: exercise.muscleGroup,
            last,
            suggestion:
                exercise.kind === "cardio"
                    ? null
                    : suggestNext({ lastSets: entry?.sets ?? null, fallback: exercise, weightStepKg, ...target }),
        };
    }

    // ── Stats ──────────────────────────────────────────────────────────────

    // The Sun–Sat week of `date` (default today) next to the week before. Records
    // need every earlier workout, so the whole history up to the week is read.
    public async getWeekSummary(userId: string, date?: string): Promise<WeekSummaryResult> {
        const anchor = date ? this.checkDate(date, "date") : await this.getToday(userId);
        const { start, end } = getWeekRange(anchor);
        const lastStart = addDaysToDateString(start, -7);

        const sessions = await this.loadForStats({
            userId: new Types.ObjectId(userId),
            date: { $lte: end },
        });
        return {
            weekStart: start,
            weekEnd: end,
            thisWeek: computeWeekStats(sessions.filter((s) => s.date >= start)),
            lastWeek: computeWeekStats(sessions.filter((s) => s.date >= lastStart && s.date < start)),
            records: latestPerKind(findNewRecords(sessions).filter((r) => r.date >= start)),
        };
    }

    public async getProgress(
        userId: string,
        exerciseId: string,
        range: ProgressRange
    ): Promise<ExerciseProgressResult> {
        if (!Types.ObjectId.isValid(exerciseId)) {
            throw new ValidationError("Invalid exercise id");
        }
        const sessions = await this.loadForStats({
            userId: new Types.ObjectId(userId),
            "entries.exerciseId": new Types.ObjectId(exerciseId),
        });

        // An exercise deleted from the library still has its history: take the
        // name from the latest workout. With no history either, the gate answers.
        const inLibrary = (await strengthService.getOwnedMap(userId, [exerciseId])).get(exerciseId);
        const lastEntry = sessions.at(-1)?.entries.find((e) => e.exerciseId === exerciseId);
        const exercise = inLibrary ?? lastEntry ?? (await strengthService.getOwned(userId, exerciseId));

        const from = range === "all" ? "" : addMonthsToDateString(await this.getToday(userId), -RANGE_MONTHS[range]);

        return {
            exerciseId,
            name: exercise.name,
            kind: exercise.kind,
            muscleGroup: exercise.muscleGroup,
            totalWorkouts: sessions.length,
            firstDate: sessions[0]?.date ?? null,
            series: progressSeries(sessions.filter((s) => s.date >= from), exerciseId),
            records: exerciseRecords(sessions, exerciseId),
            history: sessions
                .map((session) => {
                    const entry = session.entries.find((e) => e.exerciseId === exerciseId);
                    return { sessionId: session.id, date: session.date, sets: entry?.sets, cardio: entry?.cardio };
                })
                .reverse(),
        };
    }

    // The new bests of one workout, judged against everything logged before it,
    // and its place in the week.
    private async toResult(session: IWorkoutSession): Promise<SessionResult> {
        const id = String(session._id);
        const { start } = getWeekRange(session.date);
        const inWeek: AnyFilter = { userId: session.userId, date: { $gte: start, $lte: session.date } };
        const sameExercises: AnyFilter = {
            userId: session.userId,
            date: { $lte: session.date },
            "entries.exerciseId": { $in: session.entries.map((e) => e.exerciseId) },
        };
        const [week, history] = await Promise.all([
            WorkoutSession.find(inWeek, "_id").sort(OLDEST_FIRST).lean().exec(),
            this.loadForStats(sameExercises),
        ]);
        return {
            session,
            records: findNewRecords(history).filter((r) => r.sessionId === id),
            numberInWeek: week.findIndex((s) => String(s._id) === id) + 1,
        };
    }

    // Workouts as plain data for the pure functions, oldest first.
    private async loadForStats(filter: AnyFilter): Promise<SessionInput[]> {
        const rows = await WorkoutSession.find(filter).sort(OLDEST_FIRST).lean().exec();
        return rows.map((row) => ({
            id: String(row._id),
            date: row.date,
            entries: row.entries.map((e) => ({ ...e, exerciseId: String(e.exerciseId) })),
        }));
    }

    // ── Input helpers ──────────────────────────────────────────────────────

    // Request entries -> stored entries with their name/kind/muscle snapshot. An
    // exercise that was already in the workout keeps its snapshot, so an edit still
    // works after the library row was renamed or deleted.
    private async toEntries(
        userId: string,
        inputs: WorkoutEntryInput[],
        current: IWorkoutEntry[]
    ): Promise<IWorkoutEntry[]> {
        const library = await strengthService.getOwnedMap(userId, inputs.map((i) => i.exerciseId));
        return inputs.map((input) => {
            const source =
                current.find((e) => String(e.exerciseId) === input.exerciseId) ?? library.get(input.exerciseId);
            if (!source) throw new ValidationError("An exercise in this workout isn't in your list anymore");
            if ((source.kind === "cardio") !== (input.cardio !== undefined)) {
                throw new ValidationError(source.name + " needs " + (source.kind === "cardio" ? "minutes" : "sets"));
            }
            return {
                exerciseId: new Types.ObjectId(input.exerciseId),
                name: source.name,
                kind: source.kind,
                muscleGroup: source.muscleGroup,
                sets: input.sets?.map((s) => ({ ...s, weightKg: round2(s.weightKg) })),
                cardio: input.cardio && {
                    ...input.cardio,
                    distanceKm: input.cardio.distanceKm === undefined ? undefined : round2(input.cardio.distanceKm),
                },
            };
        });
    }

    // A routine or day deleted since the workout was started must not block saving
    // it: the workout is then stored without the link.
    private async resolveRoutineLink(
        userId: string,
        input: CreateSessionInput
    ): Promise<{ routineId?: Types.ObjectId; routineDayId?: Types.ObjectId }> {
        if (!input.routineDayId) return {};
        try {
            const { routine, day } = await routineService.getOwnedDay(userId, input.routineDayId);
            return { routineId: routine._id, routineDayId: day._id };
        } catch (err) {
            if (err instanceof ResourceNotFound) return {};
            throw err;
        }
    }

    private checkDate(value: string, field: string): string {
        if (!isDateString(value)) throw new ValidationError(field + " must be a real date, YYYY-MM-DD");
        return value;
    }

    private async checkNotFuture(userId: string, date: string): Promise<void> {
        this.checkDate(date, "date");
        if (date > (await this.getToday(userId))) {
            throw new ValidationError("A workout can't be in the future");
        }
    }

    private async getToday(userId: string): Promise<string> {
        const user = await User.findById(userId, "preferences.timezone").lean().exec();
        if (!user) throw new UnauthorizedError("User not found");
        return toDateStringInTz(new Date(), user.preferences?.timezone || DEFAULT_TZ);
    }

    private async getWeightStep(userId: string): Promise<number> {
        const user = await User.findById(userId, "preferences.workouts").lean().exec();
        if (!user) throw new UnauthorizedError("User not found");
        return user.preferences?.workouts?.weightStepKg ?? DEFAULT_WEIGHT_STEP_KG;
    }

}

export const workoutService = new WorkoutService();
