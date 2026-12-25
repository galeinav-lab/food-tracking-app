import { http } from "./http-client";
import { IRoutine, ISaveRoutineInput } from "../models/routine";
import {
    IExerciseLast,
    IExerciseProgress,
    IPrefill,
    ISaveSessionInput,
    ISessionResult,
    IWeekSummary,
    IWorkoutSession,
    ProgressRange,
} from "../models/workout";

export interface ISessionQuery {
    from?: string;
    to?: string;
    limit?: number;
}

// Routes confirmed against backend/src/routes/workout.routes.ts.
export const workoutService = {
    // GET /api/workouts/summary/week?date=
    weekSummary(date: string): Promise<IWeekSummary> {
        return http.get<IWeekSummary>("/workouts/summary/week", { params: { date } });
    },

    // GET /api/workouts/prefill?routineDayId=
    prefill(routineDayId: string): Promise<IPrefill> {
        return http.get<IPrefill>("/workouts/prefill", { params: { routineDayId } });
    },

    // GET /api/workouts/exercises/:id/last
    exerciseLast(exerciseId: string): Promise<IExerciseLast> {
        return http.get<IExerciseLast>(`/workouts/exercises/${exerciseId}/last`);
    },

    // GET /api/workouts/exercises/:id/progress?range=
    exerciseProgress(exerciseId: string, range: ProgressRange): Promise<IExerciseProgress> {
        return http.get<IExerciseProgress>(`/workouts/exercises/${exerciseId}/progress`, { params: { range } });
    },

    // GET /api/workouts/sessions?from=&to=&limit= (newest first)
    listSessions(query: ISessionQuery = {}): Promise<IWorkoutSession[]> {
        return http.get<IWorkoutSession[]>("/workouts/sessions", { params: query });
    },

    getSession(id: string): Promise<ISessionResult> {
        return http.get<ISessionResult>(`/workouts/sessions/${id}`);
    },

    createSession(input: ISaveSessionInput): Promise<ISessionResult> {
        return http.post<ISessionResult>("/workouts/sessions", input);
    },

    updateSession(id: string, input: ISaveSessionInput): Promise<ISessionResult> {
        return http.put<ISessionResult>(`/workouts/sessions/${id}`, input);
    },

    removeSession(id: string): Promise<{ deleted: boolean; id: string }> {
        return http.delete<{ deleted: boolean; id: string }>(`/workouts/sessions/${id}`);
    },

    // The app shows one routine: the active one (null when there is none yet).
    async activeRoutine(): Promise<IRoutine | null> {
        const routineList = await http.get<IRoutine[]>("/workouts/routines");
        return routineList.find((r) => r.isActive) ?? null;
    },

    createRoutine(input: ISaveRoutineInput): Promise<IRoutine> {
        return http.post<IRoutine>("/workouts/routines", input);
    },

    updateRoutine(id: string, input: ISaveRoutineInput): Promise<IRoutine> {
        return http.put<IRoutine>(`/workouts/routines/${id}`, input);
    },
};
