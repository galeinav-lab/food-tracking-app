import { NextFunction, Request, Response } from "express";
import { workoutService } from "../services/workout-service";
import { CreateSessionInput, ProgressRange, UpdateSessionInput } from "../types/workout";
import { UnauthorizedError, ValidationError } from "../models/client-error";
import { StatusCode } from "../models/enums";
import { BaseController } from "./base-controller";

const PROGRESS_RANGES: ProgressRange[] = ["1m", "3m", "6m", "1y", "all"];

interface AuthedRequest extends Request {
    user?: { _id: string;[key: string]: unknown };
}

class WorkoutController extends BaseController {

    // GET /api/workouts/summary/week?date=YYYY-MM-DD
    public weekSummary = async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const summary = await workoutService.getWeekSummary(userId, this.queryString(req, "date"));
            this.sendSuccess(res, summary);
        } catch (err) {
            next(err);
        }
    };

    // GET /api/workouts/prefill?routineDayId=
    public prefill = async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const dayId = this.queryString(req, "routineDayId");
            if (!dayId) throw new ValidationError("routineDayId is required");
            this.sendSuccess(res, await workoutService.getPrefill(userId, dayId));
        } catch (err) {
            next(err);
        }
    };

    public exerciseLast = async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            this.sendSuccess(res, await workoutService.getLast(userId, String(req.params.id)));
        } catch (err) {
            next(err);
        }
    };

    // GET /api/workouts/exercises/:id/progress?range=1m|3m|6m|1y|all
    public exerciseProgress = async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const range = (this.queryString(req, "range") ?? "3m") as ProgressRange;
            if (!PROGRESS_RANGES.includes(range)) {
                throw new ValidationError("range must be one of: " + PROGRESS_RANGES.join(", "));
            }
            const progress = await workoutService.getProgress(userId, String(req.params.id), range);
            this.sendSuccess(res, progress);
        } catch (err) {
            next(err);
        }
    };

    // GET /api/workouts/sessions?from=&to=&limit=
    public list = async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const sessions = await workoutService.list(userId, {
                from: this.queryString(req, "from"),
                to: this.queryString(req, "to"),
                limit: this.parseLimit(req),
            });
            this.sendSuccess(res, sessions);
        } catch (err) {
            next(err);
        }
    };

    public getOne = async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            this.sendSuccess(res, await workoutService.getResult(userId, String(req.params.id)));
        } catch (err) {
            next(err);
        }
    };

    public create = async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const created = await workoutService.createForUser(userId, req.body as CreateSessionInput);
            this.sendSuccess(res, created, StatusCode.Created);
        } catch (err) {
            next(err);
        }
    };

    public update = async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const updated = await workoutService.update(
                userId,
                String(req.params.id),
                req.body as UpdateSessionInput
            );
            this.sendSuccess(res, updated);
        } catch (err) {
            next(err);
        }
    };

    public remove = async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            await workoutService.remove(userId, String(req.params.id));
            this.sendSuccess(res, { deleted: true, id: req.params.id });
        } catch (err) {
            next(err);
        }
    };

    private queryString(req: AuthedRequest, name: string): string | undefined {
        const raw = req.query[name];
        return typeof raw === "string" && raw !== "" ? raw : undefined;
    }

    private parseLimit(req: AuthedRequest): number | undefined {
        const raw = this.queryString(req, "limit");
        if (raw === undefined) return undefined;
        const limit = Number(raw);
        if (!Number.isInteger(limit) || limit < 1) {
            throw new ValidationError("limit must be a positive whole number");
        }
        return limit;
    }

    private requireUserId(req: AuthedRequest): string {
        const id = req.user?._id;
        if (!id) throw new UnauthorizedError("Authentication required");
        return id;
    }

}

export const workoutController = new WorkoutController();
