import { StreakMath } from "../utils/streak";

// What GET /api/food/streak returns. The math result as-is: the frontend only
// renders it and does no streak math of its own.
export type StreakResult = StreakMath;
