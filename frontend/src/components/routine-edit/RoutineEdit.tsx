import { type JSX, useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { workoutService } from "../../services/workout.service";
import { ApiError } from "../../services/http-client";
import { IStrengthExercise } from "../../models/strength";
import { moveItem } from "../../utils/list";
import {
    DayDraft,
    ItemDraft,
    MAX_DAYS,
    RoutineDraft,
    RoutineTemplate,
    TEMPLATES,
    fromRoutine,
    fromTemplate,
    newDay,
    toItemDraft,
    toRoutineInput,
} from "../../utils/routine-draft";
import { ActionMenuItem } from "../action-menu/ActionMenu";
import ConfirmSheet from "../confirm-sheet/ConfirmSheet";
import ExercisePicker from "../exercise-picker/ExercisePicker";
import PageHead from "../page-head/PageHead";
import Skeleton, { SkeletonGroup } from "../skeleton/Skeleton";
import DayRow from "./day-row/DayRow";
import ItemRow from "./item-row/ItemRow";
import "./RoutineEdit.css";

function orderMenu(index: number, count: number, move: (by: number) => void): ActionMenuItem[] {
    return [
        { label: "Move up", onSelect: () => move(-1), disabled: index === 0 },
        { label: "Move down", onSelect: () => move(1), disabled: index === count - 1 },
    ];
}

// Edit the active routine, or make the first one. Nothing is saved until "Save
// routine", so leaving with changes asks first.
function RoutineEdit(): JSX.Element {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const startDay = searchParams.get("day");

    const [routineId, setRoutineId] = useState<string | null>(null);
    const [draft, setDraft] = useState<RoutineDraft>(() => fromTemplate(TEMPLATES[0]));
    const [selectedKey, setSelectedKey] = useState<string | null>(startDay);
    const [touched, setTouched] = useState(false);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [picking, setPicking] = useState(false);
    // A template picked while some day already has exercises.
    const [template, setTemplate] = useState<RoutineTemplate | null>(null);
    // Where the user was heading when they left with unsaved changes.
    const [leaveTo, setLeaveTo] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setLoadError(false);
        try {
            const routine = await workoutService.activeRoutine();
            if (routine) {
                setRoutineId(routine._id);
                setDraft(fromRoutine(routine));
            }
        } catch (err) {
            console.error("Failed to load the routine", err);
            setLoadError(true);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    // Links (the bottom nav) and closing the tab ask first too. Listening on the
    // document in the capture phase stops the click before the router sees it.
    useEffect(() => {
        if (!touched) return;
        const onClick = (e: MouseEvent): void => {
            const path = (e.target as Element).closest?.("a[href]")?.getAttribute("href");
            if (!path) return;
            e.preventDefault();
            e.stopPropagation();
            setLeaveTo(path);
        };
        const onUnload = (e: BeforeUnloadEvent): void => e.preventDefault();
        document.addEventListener("click", onClick, true);
        window.addEventListener("beforeunload", onUnload);
        return () => {
            document.removeEventListener("click", onClick, true);
            window.removeEventListener("beforeunload", onUnload);
        };
    }, [touched]);

    const change = (update: (draft: RoutineDraft) => RoutineDraft): void => {
        setTouched(true);
        setError(null);
        setDraft(update);
    };

    const day = draft.days.find((d) => d.key === selectedKey) ?? draft.days[0];

    const changeDay = (key: string, changes: Partial<DayDraft>): void =>
        change((d) => ({ ...d, days: d.days.map((x) => (x.key === key ? { ...x, ...changes } : x)) }));

    const setItems = (items: ItemDraft[]): void => changeDay(day.key, { items });

    const addDay = (): void => {
        const added = newDay("Day " + (draft.days.length + 1));
        change((d) => ({ ...d, days: [...d.days, added] }));
        setSelectedKey(added.key);
    };

    const startFrom = (picked: RoutineTemplate): void => {
        const started = fromTemplate(picked);
        change(() => started);
        setSelectedKey(started.days[0].key);
        setTemplate(null);
    };

    const onTemplate = (picked: RoutineTemplate): void => {
        if (draft.days.some((d) => d.items.length > 0)) setTemplate(picked);
        else startFrom(picked);
    };

    const onPick = (exercise: IStrengthExercise): void => {
        setPicking(false);
        setItems([...day.items, toItemDraft(exercise)]);
    };

    const backTo = routineId ? "/workouts/routine" : "/workouts";
    const onBack = (): void => {
        if (touched) setLeaveTo(backTo);
        else void navigate(backTo);
    };

    const onSave = async (): Promise<void> => {
        const result = toRoutineInput(draft);
        if ("error" in result) {
            setError(result.error);
            return;
        }
        setError(null);
        setSaving(true);
        try {
            if (routineId) await workoutService.updateRoutine(routineId, result.input);
            else await workoutService.createRoutine(result.input);
            navigate("/workouts/routine", { replace: true });
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Failed to save the routine");
            setSaving(false);
        }
    };

    const title = routineId ? "Edit routine" : loading || loadError ? "Routine" : "New routine";
    const dayNames = draft.days.map((d) => d.name).join();

    return (
        <div className="page-stack">
            <PageHead title={title} backTo={backTo} onBack={onBack} />

            {loading && (
                <SkeletonGroup label="Loading your routine" className="card-list">
                    <Skeleton shape="block" height="98px" />
                    <Skeleton shape="block" height="260px" />
                    <Skeleton shape="block" height="320px" />
                </SkeletonGroup>
            )}

            {!loading && loadError && (
                <div className="load-error">
                    <p className="hint">Couldn't load your routine.</p>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>
                        Try again
                    </button>
                </div>
            )}

            {!loading && !loadError && (
                <>
                    <section className="panel glass">
                        <div className="field">
                            <label className="field-label" htmlFor="routine-name">
                                Routine name
                            </label>
                            <input
                                id="routine-name"
                                className="input"
                                value={draft.name}
                                maxLength={60}
                                onChange={(e) => change((d) => ({ ...d, name: e.target.value }))}
                            />
                        </div>

                        <div className="field">
                            <p className="field-label redit-label">Start from</p>
                            <div className="redit-templates">
                                {TEMPLATES.map((t) => (
                                    <button
                                        key={t.label}
                                        type="button"
                                        className="btn btn-secondary btn-sm"
                                        aria-pressed={dayNames === t.days.join()}
                                        onClick={() => onTemplate(t)}
                                    >
                                        {t.label}
                                    </button>
                                ))}
                            </div>
                            <p className="hint">A starting point only: rename, add or remove anything.</p>
                        </div>
                    </section>

                    <section className="panel glass">
                        <h2 className="panel-title">Days</h2>
                        {draft.days.map((d, index) => (
                            <DayRow
                                key={d.key}
                                day={d}
                                selected={d.key === day.key}
                                menu={[
                                    ...orderMenu(index, draft.days.length, (by) =>
                                        change((r) => ({ ...r, days: moveItem(r.days, index, by) }))
                                    ),
                                    {
                                        label: "Remove",
                                        danger: true,
                                        disabled: draft.days.length === 1,
                                        onSelect: () =>
                                            change((r) => ({ ...r, days: r.days.filter((x) => x.key !== d.key) })),
                                    },
                                ]}
                                onSelect={() => setSelectedKey(d.key)}
                                onRename={(name) => changeDay(d.key, { name })}
                            />
                        ))}
                        {draft.days.length < MAX_DAYS && (
                            <button type="button" className="btn btn-dashed btn-block" onClick={addDay}>
                                + Add day
                            </button>
                        )}
                    </section>

                    <section className="panel glass">
                        <div>
                            <h2 className="panel-title redit-day-title">{day.name.trim() || "Unnamed day"} · exercises</h2>
                            <p className="hint">Tap a day above to edit its exercises.</p>
                        </div>
                        {day.items.length > 0 && (
                            <div>
                                {day.items.map((item, index) => (
                                    <ItemRow
                                        key={item.exerciseId}
                                        item={item}
                                        menu={[
                                            ...orderMenu(index, day.items.length, (by) =>
                                                setItems(moveItem(day.items, index, by))
                                            ),
                                            {
                                                label: "Remove",
                                                danger: true,
                                                onSelect: () => setItems(day.items.filter((x) => x !== item)),
                                            },
                                        ]}
                                        onChange={(next) => setItems(day.items.map((x) => (x === item ? next : x)))}
                                    />
                                ))}
                            </div>
                        )}
                        <button type="button" className="btn btn-dashed btn-block" onClick={() => setPicking(true)}>
                            + Add exercise
                        </button>
                    </section>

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
                            {saving ? "Saving…" : "Save routine"}
                        </button>
                    </div>
                </>
            )}

            {picking && (
                <ExercisePicker
                    usedIds={day.items.map((i) => i.exerciseId)}
                    onPick={onPick}
                    onClose={() => setPicking(false)}
                />
            )}

            {template && (
                <ConfirmSheet
                    title="Replace your days?"
                    text={template.label + " starts over with empty days. The exercises you picked here are removed."}
                    confirmLabel="Replace"
                    onConfirm={() => startFrom(template)}
                    onClose={() => setTemplate(null)}
                />
            )}

            {leaveTo && (
                <ConfirmSheet
                    title="Discard your changes?"
                    text="Your routine hasn't been saved yet."
                    confirmLabel="Discard"
                    cancelLabel="Keep editing"
                    onConfirm={() => navigate(leaveTo)}
                    onClose={() => setLeaveTo(null)}
                />
            )}
        </div>
    );
}

export default RoutineEdit;
