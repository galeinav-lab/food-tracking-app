import Joi from "joi";

// Bounds mirror models/workout-session.ts and models/routine.ts.
const objectId = Joi.string().hex().length(24);
const noRepeats = { "array.unique": "The same exercise can't be added twice" };

const setSchema = Joi.object({
    weightKg: Joi.number().min(0).max(1000).required(),
    reps: Joi.number().integer().min(1).max(500).required(),
    rir: Joi.number().integer().min(0).max(10).optional(),
});

const cardioSchema = Joi.object({
    minutes: Joi.number().min(1).max(1440).required(),
    distanceKm: Joi.number().min(0).max(1000).optional(),
    calories: Joi.number().min(0).max(20000).optional(),
    addToBurn: Joi.boolean().default(true),
});

const entrySchema = Joi.object({
    exerciseId: objectId.required(),
    sets: Joi.array().items(setSchema).min(1).max(50),
    cardio: cardioSchema,
}).xor("sets", "cardio");

const sessionFields = {
    date: Joi.string()
        .pattern(/^\d{4}-\d{2}-\d{2}$/)
        .required(),
    name: Joi.string().trim().max(60).allow("").optional(),
    entries: Joi.array().items(entrySchema).min(1).max(40).unique("exerciseId").required().messages(noRepeats),
};

export const createSessionSchema = Joi.object({
    ...sessionFields,
    routineId: objectId.optional(),
    routineDayId: objectId.optional(),
}).and("routineId", "routineDayId");

// The routine link is set when the workout is created and never edited.
export const updateSessionSchema = Joi.object(sessionFields);

const routineItemSchema = Joi.object({
    _id: objectId.optional(),
    exerciseId: objectId.required(),
    targetSets: Joi.number().integer().min(1).max(50),
    repMin: Joi.number().integer().min(1).max(500),
    repMax: Joi.number().integer().min(Joi.ref("repMin")).max(500),
    targetMinutes: Joi.number().min(1).max(1440),
})
    .and("targetSets", "repMin", "repMax")
    .xor("targetSets", "targetMinutes");

const routineDaySchema = Joi.object({
    _id: objectId.optional(),
    name: Joi.string().trim().min(1).max(40).required(),
    items: Joi.array().items(routineItemSchema).max(30).unique("exerciseId").required().messages(noRepeats),
});

export const saveRoutineSchema = Joi.object({
    name: Joi.string().trim().min(1).max(60).required(),
    days: Joi.array().items(routineDaySchema).min(1).max(14).required(),
});
