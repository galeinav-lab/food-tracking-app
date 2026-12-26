// ── AiRequest model ────────────────────────────────────────────────────────
// One row per call to the Anthropic API, kept for the daily limit (see
// aiLimitService). In MongoDB, so a server restart doesn't reset the count.
import { Model, Schema, Types, model } from "mongoose";

export const AI_WINDOW_HOURS = 24;

export interface IAiRequest {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
    createdAt: Date;
}

const AiRequestSchema = new Schema<IAiRequest>({
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    createdAt: { type: Date, required: true, default: () => new Date() },
});

AiRequestSchema.index({ userId: 1, createdAt: 1 });
// TTL: MongoDB removes old rows by itself, but late, so counting filters by time too.
AiRequestSchema.index({ createdAt: 1 }, { expireAfterSeconds: AI_WINDOW_HOURS * 60 * 60 });

export const AiRequest: Model<IAiRequest> = model<IAiRequest>("AiRequest", AiRequestSchema, "ai_requests");
