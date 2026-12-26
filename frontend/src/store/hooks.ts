// Pre-typed Redux hooks — the standard RTK + TypeScript pattern. Define the typed
// versions ONCE here so every component gets autocomplete + type-checking for free.
import { TypedUseSelectorHook, useDispatch, useSelector } from "react-redux";
import { DEFAULT_WORKOUT_PREFERENCES, IWorkoutPreferences } from "../models/user";
import type { AppDispatch, RootState } from "./store";

// Use these throughout the app instead of plain useDispatch/useSelector so
// dispatch knows about thunks and selectors are typed against RootState.
export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

// The account's workout settings (Track RIR, weight step).
export function useWorkoutPreferences(): IWorkoutPreferences {
    return useAppSelector((state) => state.auth.user?.preferences.workouts) ?? DEFAULT_WORKOUT_PREFERENCES;
}
