// ── StrengthService ────────────────────────────────────────────────────────
// CRUD for the user's exercise library (strength + cardio): what they pick from
// when logging a workout or building a routine. No dates and no energy math here.
import { Types } from "mongoose";
import {
    DEFAULT_CARDIO_NAMES,
    IStrengthExercise,
    MuscleGroup,
    STARTER_EXERCISES,
    StarterExercise,
    StrengthExercise,
} from "../models/strength-exercise";
import { Routine } from "../models/routine";
import { User } from "../models/user";
import {
    ForbiddenError,
    ResourceNotFound,
    ValidationError,
} from "../models/client-error";
import {
    CreateStrengthExerciseInput,
    UpdateStrengthExerciseInput,
} from "../types/strength";
import { round2 } from "../utils/workout-stats";
import { BaseService } from "./base-service";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyFilter = any;

const normalizeName = (name: string): string => name.trim().toLowerCase();

class StrengthService extends BaseService<IStrengthExercise> {

    // Users whose default cardio is being added right now, so two requests at the
    // same moment share one insert instead of racing.
    private readonly seeding = new Map<string, Promise<void>>();

    public constructor() {
        super(StrengthExercise);
    }

    // Named createForUser (not create) so it doesn't clash with the inherited
    // generic BaseService.create(input) signature — same as savedFoodService.
    public async createForUser(
        userId: string,
        input: CreateStrengthExerciseInput
    ): Promise<IStrengthExercise> {
        return StrengthExercise.create({
            userId: new Types.ObjectId(userId),
            kind: input.kind,
            muscleGroup: input.muscleGroup,
            name: input.name,
            sets: input.sets,
            reps: input.reps,
            weightKg: input.weightKg === undefined ? undefined : round2(input.weightKg),
        });
    }

    // The user's exercises, oldest first (createdAt asc) so the list keeps a
    // stable order the user built up — editing a row never reshuffles it.
    public async list(userId: string, muscleGroup?: MuscleGroup): Promise<IStrengthExercise[]> {
        await this.ensureDefaultCardio(userId);
        const filter: AnyFilter = { userId: new Types.ObjectId(userId) };
        if (muscleGroup) filter.muscleGroup = muscleGroup;
        return StrengthExercise.find(filter).sort({ createdAt: 1, _id: 1 }).exec();
    }

    // The starter exercises that aren't in the library yet.
    public async listStarters(userId: string): Promise<StarterExercise[]> {
        const mine: AnyFilter = { userId: new Types.ObjectId(userId) };
        const rows = await StrengthExercise.find(mine, "name").lean().exec();
        const taken = new Set(rows.map((row) => normalizeName(row.name)));
        return STARTER_EXERCISES.filter((ex) => !taken.has(normalizeName(ex.name)));
    }

    // Adds the chosen starters. The ones already in the library are skipped, so
    // sending the same request again adds nothing.
    public async addStarters(userId: string, names: string[]): Promise<IStrengthExercise[]> {
        const chosen = new Set(names.map(normalizeName));
        const starters = (await this.listStarters(userId)).filter((ex) => chosen.has(normalizeName(ex.name)));
        return StrengthExercise.insertMany(
            starters.map((ex) => ({ ...ex, userId: new Types.ObjectId(userId), kind: "strength" as const }))
        );
    }

    // Single ownership gate for every read/write by id: 404 when it doesn't exist,
    // 403 when it exists but belongs to someone else.
    public async getOwned(userId: string, id: string): Promise<IStrengthExercise> {
        if (!Types.ObjectId.isValid(id)) {
            throw new ValidationError("Invalid exercise id");
        }
        const doc = await StrengthExercise.findById(id).exec();
        if (!doc) throw new ResourceNotFound(0);
        if (String(doc.userId) !== userId) {
            throw new ForbiddenError("This exercise doesn't belong to you");
        }
        return doc;
    }

    // The user's library rows for these ids, by id. Missing and foreign ids are
    // simply absent; the caller decides what that means.
    public async getOwnedMap(userId: string, ids: string[]): Promise<Map<string, IStrengthExercise>> {
        const filter: AnyFilter = { _id: { $in: ids }, userId: new Types.ObjectId(userId) };
        const rows = await StrengthExercise.find(filter).exec();
        return new Map(rows.map((row) => [String(row._id), row]));
    }

    public async update(
        userId: string,
        id: string,
        input: UpdateStrengthExerciseInput
    ): Promise<IStrengthExercise> {
        const doc = await this.getOwned(userId, id);
        if (input.muscleGroup !== undefined) {
            if (doc.kind === "cardio") throw new ValidationError("Cardio has no muscle group");
            doc.muscleGroup = input.muscleGroup;
        }
        if (input.name !== undefined) doc.name = input.name;
        if (input.sets !== undefined) doc.sets = input.sets;
        if (input.reps !== undefined) doc.reps = input.reps;
        if (input.weightKg !== undefined) doc.weightKg = round2(input.weightKg);
        await doc.save();
        return doc;
    }

    // Logged workouts keep their own snapshot, so only the routines need cleaning.
    public async remove(userId: string, id: string): Promise<void> {
        const doc = await this.getOwned(userId, id);
        const filter: AnyFilter = { userId: doc.userId };
        const pull: AnyFilter = { $pull: { "days.$[].items": { exerciseId: doc._id } } };
        await Routine.updateMany(filter, pull).exec();
        await doc.deleteOne();
    }

    // Adds the default cardio exercises once per user. The flag on User means a
    // default the user deletes stays deleted.
    private async ensureDefaultCardio(userId: string): Promise<void> {
        const running = this.seeding.get(userId);
        if (running) return running;

        const seeding = this.addDefaultCardio(userId).finally(() => this.seeding.delete(userId));
        this.seeding.set(userId, seeding);
        return seeding;
    }

    private async addDefaultCardio(userId: string): Promise<void> {
        const pending: AnyFilter = { _id: userId, defaultCardioAdded: { $ne: true } };
        if (!(await User.exists(pending))) return;

        await StrengthExercise.insertMany(
            DEFAULT_CARDIO_NAMES.map((name) => ({
                userId: new Types.ObjectId(userId),
                kind: "cardio" as const,
                name,
            }))
        );
        await User.updateOne(pending, { $set: { defaultCardioAdded: true } }).exec();
    }

}

export const strengthService = new StrengthService();
