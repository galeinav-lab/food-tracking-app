import { ExerciseEntrySource } from "../models/exercise-entry";

export interface AddExerciseInput {
    type: string;
    caloriesBurned: number;
    durationMin?: number;
    note?: string;
    date?: string; // YYYY-MM-DD; defaults to today (user tz)
    source?: ExerciseEntrySource; // set by workoutService only; the Joi schema strips it from requests
}

export interface ExerciseRange {
    date?: string; // single day
    from?: string;
    to?: string;
}
