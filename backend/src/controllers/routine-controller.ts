import { NextFunction, Request, Response } from "express";
import { routineService } from "../services/routine-service";
import { SaveRoutineInput } from "../types/routine";
import { UnauthorizedError } from "../models/client-error";
import { StatusCode } from "../models/enums";
import { BaseController } from "./base-controller";

interface AuthedRequest extends Request {
    user?: { _id: string;[key: string]: unknown };
}

class RoutineController extends BaseController {

    public list = async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            this.sendSuccess(res, await routineService.list(userId));
        } catch (err) {
            next(err);
        }
    };

    public create = async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const created = await routineService.createForUser(userId, req.body as SaveRoutineInput);
            this.sendSuccess(res, created, StatusCode.Created);
        } catch (err) {
            next(err);
        }
    };

    public update = async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            const updated = await routineService.update(
                userId,
                String(req.params.id),
                req.body as SaveRoutineInput
            );
            this.sendSuccess(res, updated);
        } catch (err) {
            next(err);
        }
    };

    public activate = async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            this.sendSuccess(res, await routineService.activate(userId, String(req.params.id)));
        } catch (err) {
            next(err);
        }
    };

    public remove = async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = this.requireUserId(req);
            await routineService.remove(userId, String(req.params.id));
            this.sendSuccess(res, { deleted: true, id: req.params.id });
        } catch (err) {
            next(err);
        }
    };

    private requireUserId(req: AuthedRequest): string {
        const id = req.user?._id;
        if (!id) throw new UnauthorizedError("Authentication required");
        return id;
    }

}

export const routineController = new RoutineController();
