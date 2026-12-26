import { http } from "./http-client";
import { IUser, IWorkoutPreferences } from "../models/user";

export type ActivityLevel = "sedentary" | "light" | "moderate" | "active";

export const userService = {
    // PUT /api/user/activity-level — backend recomputes maintenance and returns
    // the updated user (the BMR formula stays on the backend).
    async setActivityLevel(activityLevel: ActivityLevel): Promise<IUser> {
        const data = await http.put<{ user: IUser }>("/user/activity-level", { activityLevel });
        return data.user;
    },

    // PUT /api/user/water-target — set the daily water target (ml).
    async setWaterTarget(waterTargetMl: number): Promise<IUser> {
        const data = await http.put<{ user: IUser }>("/user/water-target", { waterTargetMl });
        return data.user;
    },

    // PUT /api/user/workout-preferences — RIR box on/off, weight step.
    async setWorkoutPreferences(input: Partial<IWorkoutPreferences>): Promise<IUser> {
        const data = await http.put<{ user: IUser }>("/user/workout-preferences", input);
        return data.user;
    },

    // DELETE /api/user — the account and all its data. 400 = wrong password.
    deleteAccount(password: string): Promise<{ deleted: boolean }> {
        return http.delete<{ deleted: boolean }>("/user", { data: { password }, expectedStatuses: [400] });
    },
};
