import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose, { Types } from "mongoose";
import request from "supertest";
import { app } from "../../src/app";
import { User } from "../../src/models/user";
import { secureService } from "../../src/services/secure-service";
import { createMessage } from "../anthropic-mock";

export const PASSWORD = "correct-password";
export const NUTRITION = { calories: 200, protein: 10, carbs: 20, fat: 5, fiber: 3 };

let server: MongoMemoryServer;
let passwordHash: string;

export async function startDb(): Promise<void> {
    server = await MongoMemoryServer.create();
    await mongoose.connect(server.getUri());
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
    passwordHash = await secureService.hashPassword(PASSWORD);
}

export async function clearDb(): Promise<void> {
    await Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany({})));
    createMessage.mockReset();
    aiAnswers({ items: [{ name: "Eggs", quantity: 2, unit: "piece", nutrition: NUTRITION }], totals: NUTRITION });
}

export async function stopDb(): Promise<void> {
    await mongoose.disconnect();
    await server.stop();
}

export function aiAnswers(answer: unknown): void {
    const text = typeof answer === "string" ? answer : JSON.stringify(answer);
    createMessage.mockResolvedValue({ content: [{ type: "text", text }] });
}

export interface TestUser {
    id: string;
    token: string;
}

let userCount = 0;

// Straight into the database: the register route is rate-limited.
export async function makeUser(): Promise<TestUser> {
    const user = await User.create({
        firstName: "Test",
        lastName: "User",
        email: "user" + userCount++ + "@example.test",
        passwordHash,
    });
    const id = String(user._id);
    return { id, token: secureService.generateToken({ _id: id, email: user.email }) };
}

type Method = "get" | "post" | "put" | "patch" | "delete";

export function call(user: TestUser | null, method: Method, path: string, body?: object): request.Test {
    const test = request(app)[method]("/api" + path);
    if (user) void test.set("Authorization", "Bearer " + user.token);
    return body ? test.send(body) : test;
}

export const newId = (): string => String(new Types.ObjectId());
