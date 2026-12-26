import Joi from "joi";
import { EXERCISE_KINDS, MUSCLE_GROUPS, STARTER_EXERCISES } from "../models/strength-exercise";

// Bounds mirror the Mongoose schema so a bad payload is rejected at the edge with
// a readable 400 instead of surfacing as a Mongoose validation error later.
const muscleGroup = Joi.string().valid(...MUSCLE_GROUPS);
const name = Joi.string().trim().min(1).max(80);
const sets = Joi.number().integer().min(1).max(50);
const reps = Joi.number().integer().min(1).max(500);
const weightKg = Joi.number().min(0).max(1000);

export const createStrengthExerciseSchema = Joi.object({
    kind: Joi.string().valid(...EXERCISE_KINDS).default("strength"),
    muscleGroup: muscleGroup.when("kind", {
        is: "cardio",
        then: Joi.forbidden(),
        otherwise: Joi.required(),
    }),
    name: name.required(),
    sets: sets.optional(),
    reps: reps.optional(),
    weightKg: weightKg.optional(),
});

const starterName = Joi.string()
    .trim()
    .insensitive()
    .valid(...STARTER_EXERCISES.map((ex) => ex.name))
    .messages({ "any.only": "names must come from the starter list" });

export const addStartersSchema = Joi.object({
    names: Joi.array().items(starterName).min(1).max(STARTER_EXERCISES.length).required(),
});

export const updateStrengthExerciseSchema = Joi.object({
    muscleGroup: muscleGroup.optional(),
    name: name.optional(),
    sets: sets.optional(),
    reps: reps.optional(),
    weightKg: weightKg.optional(),
}).min(1);
