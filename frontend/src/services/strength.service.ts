import { http } from "./http-client";
import {
    ICreateStrengthExerciseInput,
    IStrengthDeleteResult,
    IStrengthExercise,
    IUpdateStrengthExerciseInput,
} from "../models/strength";

// Routes confirmed against backend/src/routes/strength.routes.ts.
export const strengthService = {
    // GET /api/strength — the whole library; screens group it in memory.
    list(): Promise<IStrengthExercise[]> {
        return http.get<IStrengthExercise[]>("/strength");
    },

    // POST /api/strength
    create(input: ICreateStrengthExerciseInput): Promise<IStrengthExercise> {
        return http.post<IStrengthExercise>("/strength", input);
    },

    // PATCH /api/strength/:id — partial.
    update(id: string, input: IUpdateStrengthExerciseInput): Promise<IStrengthExercise> {
        return http.patch<IStrengthExercise>(`/strength/${id}`, input);
    },

    // DELETE /api/strength/:id
    remove(id: string): Promise<IStrengthDeleteResult> {
        return http.delete<IStrengthDeleteResult>(`/strength/${id}`);
    },
};
