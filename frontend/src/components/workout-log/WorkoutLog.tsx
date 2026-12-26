import { type JSX, useCallback, useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { workoutService } from "../../services/workout.service";
import { ApiError } from "../../services/http-client";
import { useAppSelector, useWorkoutPreferences } from "../../store/hooks";
import { useRefresh } from "../../context/refresh-context";
import { IStrengthExercise } from "../../models/strength";
import { todayInTimeZone } from "../../utils/date";
import { moveItem } from "../../utils/list";
import { plural } from "../../utils/workout-format";
import {
    LogEntry,
    LogForm,
    clearDraft,
    decideDraft,
    fromPrefill,
    fromSession,
    isCardioFilled,
    isSetFilled,
    loadDraft,
    saveDraft,
    toLogEntry,
    toSaveInput,
} from "../../utils/workout-draft";
import ExercisePicker from "../exercise-picker/ExercisePicker";
import PageHead from "../page-head/PageHead";
import Skeleton, { SkeletonGroup } from "../skeleton/Skeleton";
import CardioCard from "./cardio-card/CardioCard";
import DraftQuestion from "./draft-question/DraftQuestion";
import StrengthCard from "./strength-card/StrengthCard";
import "./WorkoutLog.css";

// Log a workout, or edit one (/workouts/:id/edit). A new one can start from a
// routine day (?day=) and is kept as a draft on this device until it is saved.
function WorkoutLog(): JSX.Element {
    const { id } = useParams();
    const [searchParams] = useSearchParams();
    const dayId = searchParams.get("day");
    const navigate = useNavigate();
    const { bump, timeZone } = useRefresh();
    const userId = useAppSelector((state) => state.auth.user?._id ?? "");
    const { trackRir } = useWorkoutPreferences();
    const today = todayInTimeZone(timeZone);

    const [form, setForm] = useState<LogForm>({ date: today, name: "", entries: [] });
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    // Only a workout the user changed is worth keeping as a draft.
    const [touched, setTouched] = useState(false);
    const [restored, setRestored] = useState(false);
    // An older unsaved workout the user has to decide about before seeing a form.
    const [oldDraft, setOldDraft] = useState<LogForm | null>(null);
    const [picking, setPicking] = useState(false);
    const [adding, setAdding] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoadError(false);
        setError(null);
        const draft = id ? null : loadDraft(userId);
        const decision = decideDraft(draft, today, dayId);
        if (draft && decision === "restore") {
            setForm(draft);
            setRestored(true);
            setTouched(true);
            setOldDraft(null);
            setLoading(false);
            return;
        }

        setLoading(true);
        setRestored(false);
        setTouched(false);
        setOldDraft(decision === "ask" ? draft : null);
        try {
            if (id) setForm(fromSession((await workoutService.getSession(id)).session));
            else if (dayId) setForm(fromPrefill(await workoutService.prefill(dayId), today));
            else setForm({ date: today, name: "", entries: [] });
        } catch (err) {
            console.error("Failed to load the workout", err);
            setLoadError(true);
        } finally {
            setLoading(false);
        }
    }, [id, dayId, userId, today]);

    useEffect(() => {
        void load();
        // Loads once per page: a day change at midnight must not reset the form.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, dayId, userId]);

    useEffect(() => {
        if (touched && !id) saveDraft(userId, form);
    }, [touched, id, userId, form]);

    const change = (update: (form: LogForm) => LogForm): void => {
        setTouched(true);
        setError(null);
        setForm(update);
    };

    const changeEntry = (entry: LogEntry): void =>
        change((f) => ({ ...f, entries: f.entries.map((e) => (e.exerciseId === entry.exerciseId ? entry : e)) }));

    const removeEntry = (exerciseId: string): void =>
        change((f) => ({ ...f, entries: f.entries.filter((e) => e.exerciseId !== exerciseId) }));

    const moveEntry = (index: number, by: number): void =>
        change((f) => ({ ...f, entries: moveItem(f.entries, index, by) }));

    const continueDraft = (): void => {
        if (!oldDraft) return;
        setLoadError(false);
        setForm(oldDraft);
        setTouched(true);
        setOldDraft(null);
    };

    // The new form is already loaded behind the question.
    const startNew = (): void => {
        clearDraft(userId);
        setOldDraft(null);
    };

    const startOver = (): void => {
        clearDraft(userId);
        void load();
    };

    const onPick = async (exercise: IStrengthExercise): Promise<void> => {
        setPicking(false);
        setAdding(true);
        let entry = toLogEntry({
            exerciseId: exercise._id,
            name: exercise.name,
            kind: exercise.kind,
            muscleGroup: exercise.muscleGroup,
            last: null,
            suggestion: null,
        });
        try {
            entry = toLogEntry(await workoutService.exerciseLast(exercise._id));
        } catch (err) {
            // Last time is a nicety: the exercise is added without it.
            console.error("Failed to load last time", err);
        }
        change((f) => ({ ...f, entries: [...f.entries, entry] }));
        setAdding(false);
    };

    const onSave = async (): Promise<void> => {
        const result = toSaveInput(form);
        if ("error" in result) {
            setError(result.error);
            return;
        }
        setError(null);
        setSaving(true);
        try {
            const saved = id
                ? await workoutService.updateSession(id, result.input)
                : await workoutService.createSession(result.input);
            if (!id) clearDraft(userId);
            bump(); // a cardio burn changes the day on Home
            navigate("/workouts/" + saved.session._id, { replace: true, state: { justSaved: true } });
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Failed to save the workout");
            setSaving(false);
        }
    };

    const setCount = form.entries.reduce((total, e) => total + e.sets.filter(isSetFilled).length, 0);
    const hasCardio = form.entries.some((e) => e.kind === "cardio" && isCardioFilled(e.cardio));
    const counted = [setCount > 0 && plural(setCount, "set"), hasCardio && "cardio"].filter(Boolean).join(" + ");

    return (
        <div className="log page-stack">
            <PageHead title={id ? "Edit workout" : "Log workout"} backTo={id ? "/workouts/" + id : "/workouts"} />

            {loading && (
                <SkeletonGroup label="Loading the workout" className="card-list">
                    <Skeleton shape="block" height="98px" />
                    <Skeleton shape="block" height="320px" />
                    <Skeleton shape="block" height="320px" />
                </SkeletonGroup>
            )}

            {!loading && oldDraft && (
                <DraftQuestion
                    draft={oldDraft}
                    newName={dayId ? form.name : ""}
                    canStart={!loadError}
                    onContinue={continueDraft}
                    onStartNew={startNew}
                />
            )}

            {!loading && loadError && (
                <div className="load-error">
                    <p className="hint">Couldn't load this workout.</p>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>
                        Try again
                    </button>
                </div>
            )}

            {!loading && !loadError && !oldDraft && (
                <>
                    {restored && (
                        <div className="log-restored glass" role="status">
                            <p className="log-restored-text">Your unsaved workout is back.</p>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={startOver}>
                                Start over
                            </button>
                        </div>
                    )}

                    <section className="log-about glass">
                        <div className="field">
                            <label className="field-label" htmlFor="log-date">
                                Date
                            </label>
                            <input
                                id="log-date"
                                className="input"
                                type="date"
                                max={today}
                                value={form.date}
                                onChange={(e) => change((f) => ({ ...f, date: e.target.value }))}
                            />
                        </div>
                        <div className="field">
                            <label className="field-label" htmlFor="log-name">
                                Name (optional)
                            </label>
                            <input
                                id="log-name"
                                className="input"
                                value={form.name}
                                maxLength={60}
                                placeholder="e.g. Push"
                                onChange={(e) => change((f) => ({ ...f, name: e.target.value }))}
                            />
                        </div>
                    </section>

                    {form.entries.map((entry, index) => {
                        const menu = [
                            { label: "Move up", onSelect: () => moveEntry(index, -1), disabled: index === 0 },
                            {
                                label: "Move down",
                                onSelect: () => moveEntry(index, 1),
                                disabled: index === form.entries.length - 1,
                            },
                            { label: "Remove", onSelect: () => removeEntry(entry.exerciseId), danger: true },
                        ];
                        return entry.kind === "cardio" ? (
                            <CardioCard
                                key={entry.exerciseId}
                                entry={entry}
                                isToday={form.date === today}
                                menu={menu}
                                onChange={changeEntry}
                            />
                        ) : (
                            <StrengthCard
                                key={entry.exerciseId}
                                entry={entry}
                                trackRir={trackRir}
                                menu={menu}
                                onChange={changeEntry}
                            />
                        );
                    })}

                    {trackRir && form.entries.some((e) => e.kind === "strength") && (
                        <p className="hint">
                            RIR = reps you had left in the tank. 0 = couldn't do another. Optional on every set.
                        </p>
                    )}

                    <button
                        type="button"
                        className={adding ? "btn log-add glass btn-loading" : "btn log-add glass"}
                        onClick={() => setPicking(true)}
                        disabled={adding}
                        aria-busy={adding}
                    >
                        + Add exercise or cardio
                    </button>

                    {error && (
                        <p className="form-error" role="alert">
                            {error}
                        </p>
                    )}

                    <div className="sticky-action">
                        <button
                            type="button"
                            className={
                                saving ? "btn btn-primary btn-block btn-loading" : "btn btn-primary btn-block"
                            }
                            onClick={() => void onSave()}
                            disabled={saving}
                            aria-busy={saving}
                        >
                            {saving ? "Saving…" : "Save workout" + (counted && " · " + counted)}
                        </button>
                    </div>
                </>
            )}

            {picking && (
                <ExercisePicker
                    usedIds={form.entries.map((e) => e.exerciseId)}
                    onPick={(exercise) => void onPick(exercise)}
                    onClose={() => setPicking(false)}
                />
            )}
        </div>
    );
}

export default WorkoutLog;
