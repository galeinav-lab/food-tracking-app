// Mirrors backend IExerciseEntry (exercise_entries).
export interface IExerciseEntry {
    _id: string;
    userId: string;
    date: string; // YYYY-MM-DD
    type: string;
    caloriesBurned: number;
    durationMin?: number;
    note?: string;
    source?: "manual" | "workout"; // workout = created by a cardio entry in a logged workout
    createdAt: string;
    updatedAt: string;
}
