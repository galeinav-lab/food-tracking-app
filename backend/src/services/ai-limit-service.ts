// ── AiLimitService ─────────────────────────────────────────────────────────
// Every user gets AI_REQUESTS_PER_DAY calls to the Anthropic API in any 24 hours,
// shared by meals, meal edits, label scans and goals. Used only by aiService.
import { Types } from "mongoose";
import { AI_WINDOW_HOURS, AiRequest } from "../models/ai-request";
import { TooManyRequestsError } from "../models/client-error";

export const AI_REQUESTS_PER_DAY = 20;

const HOUR_MS = 60 * 60 * 1000;
const WINDOW_MS = AI_WINDOW_HOURS * HOUR_MS;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyFilter = any;

class AiLimitService {

    // Takes one request, or throws 429. The row is written BEFORE counting, so two
    // calls at the same moment see each other and can't both take the last one.
    public async reserve(userId: string): Promise<Types.ObjectId> {
        const reserved = await AiRequest.create({ userId: new Types.ObjectId(userId) });
        const inWindow: AnyFilter = {
            userId: reserved.userId,
            createdAt: { $gt: new Date(Date.now() - WINDOW_MS) },
        };
        if ((await AiRequest.countDocuments(inWindow).exec()) <= AI_REQUESTS_PER_DAY) return reserved._id;

        const oldest = await AiRequest.findOne(inWindow).sort({ createdAt: 1 }).lean().exec();
        await this.release(reserved._id);
        throw new TooManyRequestsError(this.limitMessage(oldest?.createdAt ?? reserved.createdAt));
    }

    // Gives a request back: it was refused, or the API call failed.
    public async release(id: Types.ObjectId): Promise<void> {
        await AiRequest.deleteOne({ _id: id }).exec();
    }

    // The next request frees up when the oldest one leaves the window.
    private limitMessage(oldest: Date): string {
        const hours = Math.max(1, Math.ceil((oldest.getTime() + WINDOW_MS - Date.now()) / HOUR_MS));
        return (
            "You've used your " + AI_REQUESTS_PER_DAY + " AI requests for the last " + AI_WINDOW_HOURS +
            " hours. Try again in about " + hours + (hours === 1 ? " hour" : " hours") + ". Saved foods still work."
        );
    }

}

export const aiLimitService = new AiLimitService();
