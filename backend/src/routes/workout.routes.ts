// Workouts: logged sessions, routines and everything computed from them. The
// exercise library itself is /api/strength; the calorie-burn log is /api/exercise.
import { Router } from "express";
import { routineController } from "../controllers/routine-controller";
import { workoutController } from "../controllers/workout-controller";
import { tokenMiddleware } from "../middleware/token-middleware";
import { validateBody } from "../middleware/validate-middleware";
import {
    createSessionSchema,
    saveRoutineSchema,
    updateSessionSchema,
} from "../validation/workout.validation";

export const workoutRouter = Router();

workoutRouter.use(tokenMiddleware.validateToken.bind(tokenMiddleware));

workoutRouter.get("/summary/week", workoutController.weekSummary);
workoutRouter.get("/prefill", workoutController.prefill);

workoutRouter.get("/exercises/:id/last", workoutController.exerciseLast);
workoutRouter.get("/exercises/:id/progress", workoutController.exerciseProgress);

workoutRouter.get("/routines", routineController.list);
workoutRouter.post("/routines", validateBody(saveRoutineSchema), routineController.create);
workoutRouter.post("/routines/:id/activate", routineController.activate);
workoutRouter.put("/routines/:id", validateBody(saveRoutineSchema), routineController.update);
workoutRouter.delete("/routines/:id", routineController.remove);

workoutRouter.get("/sessions", workoutController.list);
workoutRouter.post("/sessions", validateBody(createSessionSchema), workoutController.create);
workoutRouter.get("/sessions/:id", workoutController.getOne);
workoutRouter.put("/sessions/:id", validateBody(updateSessionSchema), workoutController.update);
workoutRouter.delete("/sessions/:id", workoutController.remove);
