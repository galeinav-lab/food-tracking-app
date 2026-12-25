import { http } from "./http-client";
import { IExerciseEntry } from "../models/exercise";

export interface IExerciseQuery {
    date?: string; // single day
    from?: string;
    to?: string;
}

export interface IExerciseDeleteResult {
    deleted: boolean;
    id: string;
}

// Burn entries are created by the backend from a workout's cardio; the app only
// lists and removes them. Routes confirmed against backend/src/routes/exercise.routes.ts.
export const exerciseService = {
    // GET /api/exercise?date=&from=&to=
    list(query: IExerciseQuery = {}): Promise<IExerciseEntry[]> {
        return http.get<IExerciseEntry[]>("/exercise", { params: query });
    },

    // DELETE /api/exercise/:id
    remove(id: string): Promise<IExerciseDeleteResult> {
        return http.delete<IExerciseDeleteResult>(`/exercise/${id}`);
    },
};
