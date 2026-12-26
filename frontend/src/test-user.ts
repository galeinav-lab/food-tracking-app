import { IUser } from "./models/user";

// The logged-in user in component tests.
export const TEST_USER: IUser = {
    _id: "test-user",
    firstName: "Test",
    lastName: "User",
    email: "user@example.test",
    goals: { calories: 2000, protein: 150, carbs: 200, fat: 60, fiber: 30 },
    preferences: { units: "metric", timezone: "Asia/Jerusalem" },
    createdAt: "",
    updatedAt: "",
};
