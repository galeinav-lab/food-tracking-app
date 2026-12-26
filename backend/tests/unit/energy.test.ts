import {
    DeficitDayInput,
    calculateBmr,
    calculateEnergy,
    computeDailyDeficit,
    computeWeeklyDeficit,
} from "../../src/utils/energy";

const body = { weightKg: 80, heightCm: 180, age: 30 };

test("BMR for male and female", () => {
    expect(calculateBmr({ ...body, sex: "male" })).toBe(1780);
    expect(calculateBmr({ ...body, sex: "female" })).toBe(1614);
});

test("maintenance is BMR times the activity factor, sedentary by default", () => {
    expect(calculateEnergy({ ...body, sex: "male" }, "moderate")).toEqual({ bmr: 1780, maintenanceCalories: 2759 });
    expect(calculateEnergy({ ...body, sex: "male" })).toEqual({ bmr: 1780, maintenanceCalories: 2136 });
});

test("a surplus stays negative", () => {
    expect(computeDailyDeficit({ maintenance: 2300, exerciseCalories: 200, caloriesEaten: 3000 })).toBe(-500);
    const day: DeficitDayInput = { date: "2026-01-04", maintenance: 2300, exerciseCalories: 0, caloriesEaten: 10000 };
    const week = computeWeeklyDeficit([day]);
    expect(week.weeklyDeficit).toBe(-7700);
    expect(week.projectedKg).toBe(-1);
});

test("days without food are left out of the week, even with exercise", () => {
    const week = computeWeeklyDeficit([
        { date: "2026-01-04", maintenance: 2300, exerciseCalories: 200, caloriesEaten: 2000 },
        { date: "2026-01-05", maintenance: 2300, exerciseCalories: 400, caloriesEaten: null },
        { date: "2026-01-06", maintenance: 2300, exerciseCalories: 0, caloriesEaten: 2400 },
    ]);
    expect(week.weeklyDeficit).toBe(400);
    expect(week.loggedDayCount).toBe(2);
    expect(week.perDay[1]).toMatchObject({ logged: false, eaten: null, deficit: null, exercise: 400 });
});
