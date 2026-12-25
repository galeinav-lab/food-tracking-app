// ── RoutineService ─────────────────────────────────────────────────────────
// The user's routines. One is active at a time. "Last done" and "next day" are
// computed from the logged workouts on each read, never stored.
import { Types } from "mongoose";
import { IRoutine, IRoutineDay, Routine } from "../models/routine";
import { IStrengthExercise } from "../models/strength-exercise";
import { WorkoutSession } from "../models/workout-session";
import { ForbiddenError, ResourceNotFound, ValidationError } from "../models/client-error";
import { RoutineItemInput, RoutineView, SaveRoutineInput } from "../types/routine";
import { nextDayId } from "../utils/workout-stats";
import { BaseService } from "./base-service";
import { strengthService } from "./strength-service";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyFilter = any;

class RoutineService extends BaseService<IRoutine> {

    public constructor() {
        super(Routine);
    }

    public async list(userId: string): Promise<RoutineView[]> {
        const filter: AnyFilter = { userId: new Types.ObjectId(userId) };
        const routines = await Routine.find(filter).sort({ isActive: -1, createdAt: 1 }).exec();
        return Promise.all(routines.map((routine) => this.toView(userId, routine)));
    }

    public async getOwned(userId: string, id: string): Promise<IRoutine> {
        if (!Types.ObjectId.isValid(id)) {
            throw new ValidationError("Invalid routine id");
        }
        const doc = await Routine.findById(id).exec();
        if (!doc) throw new ResourceNotFound(0);
        if (String(doc.userId) !== userId) {
            throw new ForbiddenError("This routine doesn't belong to you");
        }
        return doc;
    }

    // The routine holding this day, with the day itself. Same ownership gate.
    public async getOwnedDay(
        userId: string,
        dayId: string
    ): Promise<{ routine: IRoutine; day: IRoutineDay }> {
        if (!Types.ObjectId.isValid(dayId)) {
            throw new ValidationError("Invalid routine day id");
        }
        const filter: AnyFilter = { "days._id": new Types.ObjectId(dayId) };
        const routine = await Routine.findOne(filter).exec();
        const day = routine?.days.find((d) => String(d._id) === dayId);
        if (!routine || !day) throw new ResourceNotFound(0);
        if (String(routine.userId) !== userId) {
            throw new ForbiddenError("This routine doesn't belong to you");
        }
        return { routine, day };
    }

    // A new routine becomes the active one: the app only shows the active routine.
    public async createForUser(userId: string, input: SaveRoutineInput): Promise<RoutineView> {
        await this.checkItems(userId, input);
        const routine = await Routine.create({
            userId: new Types.ObjectId(userId),
            name: input.name,
            days: this.toDays(input, null),
        });
        return this.activate(userId, String(routine._id));
    }

    public async update(userId: string, id: string, input: SaveRoutineInput): Promise<RoutineView> {
        const routine = await this.getOwned(userId, id);
        await this.checkItems(userId, input);
        routine.name = input.name;
        routine.set("days", this.toDays(input, routine));
        await routine.save();
        return this.toView(userId, routine);
    }

    public async activate(userId: string, id: string): Promise<RoutineView> {
        const routine = await this.getOwned(userId, id);
        const others: AnyFilter = { userId: routine.userId, _id: { $ne: routine._id } };
        await Routine.updateMany(others, { $set: { isActive: false } }).exec();
        routine.isActive = true;
        await routine.save();
        return this.toView(userId, routine);
    }

    // Logged workouts stay. When the active routine goes, the newest other one
    // takes over so there is always one active.
    public async remove(userId: string, id: string): Promise<void> {
        const routine = await this.getOwned(userId, id);
        await routine.deleteOne();
        if (!routine.isActive) return;

        const filter: AnyFilter = { userId: routine.userId };
        const newest = await Routine.findOne(filter).sort({ createdAt: -1 }).exec();
        if (newest) await this.activate(userId, String(newest._id));
    }

    // Every exercise must be in the user's library, with targets of its own kind.
    private async checkItems(userId: string, input: SaveRoutineInput): Promise<void> {
        const items = input.days.flatMap((day) => day.items);
        const library = await strengthService.getOwnedMap(userId, items.map((item) => item.exerciseId));
        for (const item of items) {
            const exercise = library.get(item.exerciseId);
            if (!exercise) throw new ValidationError("An exercise in this routine isn't in your list anymore");
            const isCardioTarget = item.targetMinutes !== undefined;
            if (isCardioTarget !== (exercise.kind === "cardio")) {
                throw new ValidationError(exercise.name + " needs " + (isCardioTarget ? "sets and reps" : "minutes"));
            }
        }
    }

    // Keeps the ids that already belong to this routine (past workouts point at the
    // day ids) and gives everything else a new one.
    private toDays(input: SaveRoutineInput, current: IRoutine | null): IRoutineDay[] {
        const known = new Set<string>();
        for (const day of current?.days ?? []) {
            known.add(String(day._id));
            for (const item of day.items) known.add(String(item._id));
        }
        // delete() so an id sent twice is only kept once
        const keepId = (id?: string): Types.ObjectId =>
            id && known.delete(id) ? new Types.ObjectId(id) : new Types.ObjectId();

        return input.days.map((day) => ({
            _id: keepId(day._id),
            name: day.name,
            items: day.items.map((item: RoutineItemInput) => ({
                ...item,
                _id: keepId(item._id),
                exerciseId: new Types.ObjectId(item.exerciseId),
            })),
        }));
    }

    private async toView(userId: string, routine: IRoutine): Promise<RoutineView> {
        const ids = routine.days.flatMap((day) => day.items.map((item) => String(item.exerciseId)));
        const [library, lastDone] = await Promise.all([
            strengthService.getOwnedMap(userId, ids),
            this.getLastDone(routine),
        ]);
        const dayIds = routine.days.map((day) => String(day._id));
        // First key = the most recent workout, skipping days since removed.
        const lastDayId = [...lastDone.keys()].find((id) => dayIds.includes(id)) ?? null;

        return {
            _id: String(routine._id),
            name: routine.name,
            isActive: routine.isActive,
            nextDayId: nextDayId(dayIds, lastDayId),
            days: routine.days.map((day) => ({
                _id: String(day._id),
                name: day.name,
                lastDone: lastDone.get(String(day._id)) ?? null,
                items: day.items.flatMap((item) => {
                    const exercise: IStrengthExercise | undefined = library.get(String(item.exerciseId));
                    if (!exercise) return [];
                    return [{
                        _id: String(item._id),
                        exerciseId: String(item.exerciseId),
                        name: exercise.name,
                        kind: exercise.kind,
                        muscleGroup: exercise.muscleGroup,
                        targetSets: item.targetSets,
                        repMin: item.repMin,
                        repMax: item.repMax,
                        targetMinutes: item.targetMinutes,
                    }];
                }),
            })),
        };
    }

    // dayId -> the date it was last done, most recent workout first.
    private async getLastDone(routine: IRoutine): Promise<Map<string, string>> {
        const filter: AnyFilter = { userId: routine.userId, routineId: routine._id };
        const sessions = await WorkoutSession.find(filter, "date routineDayId")
            .sort({ date: -1, createdAt: -1 })
            .lean()
            .exec();
        const lastDone = new Map<string, string>();
        for (const session of sessions) {
            const dayId = String(session.routineDayId);
            if (!lastDone.has(dayId)) lastDone.set(dayId, session.date);
        }
        return lastDone;
    }

}

export const routineService = new RoutineService();
