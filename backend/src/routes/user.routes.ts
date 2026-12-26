import { Router } from "express";
import { userController } from "../controllers/user-controller";
import { tokenMiddleware } from "../middleware/token-middleware";
import { deleteAccountLimiter } from "../middleware/rate-limit-middleware";
import { validateBody } from "../middleware/validate-middleware";
import {
    deleteAccountSchema,
    setActivityLevelSchema,
    setWaterTargetSchema,
    setWorkoutPreferencesSchema,
} from "../validation/user.validation";

export const userRouter = Router();

userRouter.use(tokenMiddleware.validateToken.bind(tokenMiddleware));

userRouter.delete("/", deleteAccountLimiter, validateBody(deleteAccountSchema), userController.deleteAccount);

userRouter.put(
    "/activity-level",
    validateBody(setActivityLevelSchema),
    userController.setActivityLevel
);

userRouter.put(
    "/water-target",
    validateBody(setWaterTargetSchema),
    userController.setWaterTarget
);

userRouter.put(
    "/workout-preferences",
    validateBody(setWorkoutPreferencesSchema),
    userController.setWorkoutPreferences
);
