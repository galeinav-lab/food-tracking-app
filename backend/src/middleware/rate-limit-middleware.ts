import { Request } from "express";
import rateLimit from "express-rate-limit";

/**
 * Auth-route rate limiter.
 * 5 attempts per 15-minute window per IP. After the 5th attempt the client
 * gets a 429 with a JSON envelope until the window rolls over.
 */
export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        error: "Too many attempts. Please try again in 15 minutes.",
    },
});

/**
 * Password checks on account deletion: 5 attempts per 15 minutes per USER, not per
 * IP. Runs after tokenMiddleware, which sets req.user.
 */
export const deleteAccountLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    keyGenerator: (request: Request) => (request as Request & { user: { _id: string } }).user._id,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        error: "Too many attempts. Please try again in 15 minutes.",
    },
});
