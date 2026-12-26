import { type JSX, useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { workoutService } from "../../services/workout.service";
import { useWorkoutPreferences } from "../../store/hooks";
import { IRoutine } from "../../models/routine";
import { GROUP_LABEL, groupOf } from "../../models/strength";
import { ILastTime } from "../../models/workout";
import { formatDateLabel } from "../../utils/date";
import { lastTimeText, plural, targetText } from "../../utils/workout-format";
import PageHead from "../page-head/PageHead";
import Skeleton, { SkeletonGroup } from "../skeleton/Skeleton";
import "./Routine.css";

// The active routine: a tab per day (?day=, the next one by default) with its
// targets and what was done last time.
function Routine(): JSX.Element {
    const [searchParams, setSearchParams] = useSearchParams();
    const { trackRir } = useWorkoutPreferences();
    const [routine, setRoutine] = useState<IRoutine | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [lastByExercise, setLastByExercise] = useState<Record<string, ILastTime | null>>({});

    const load = useCallback(async () => {
        setLoading(true);
        setLoadError(false);
        try {
            setRoutine(await workoutService.activeRoutine());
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

    const day =
        routine?.days.find((d) => d._id === searchParams.get("day")) ??
        routine?.days.find((d) => d._id === routine.nextDayId) ??
        routine?.days[0];
    const dayId = day?._id;

    // Last time fills in after the plan, which is already useful without it.
    useEffect(() => {
        if (!dayId) return;
        let current = true;
        workoutService
            .prefill(dayId)
            .then(({ items }) => {
                if (!current) return;
                const loaded = Object.fromEntries(items.map((item) => [item.exerciseId, item.last]));
                setLastByExercise((known) => ({ ...known, ...loaded }));
            })
            .catch((err) => console.error("Failed to load last time", err));
        return () => {
            current = false;
        };
    }, [dayId]);

    if (loading || loadError || !routine || !day) {
        return (
            <div className="page-stack">
                <PageHead title="My routine" backTo="/workouts" />
                {loading && (
                    <SkeletonGroup label="Loading your routine" className="card-list">
                        <Skeleton shape="block" height="48px" />
                        <Skeleton shape="block" height="360px" />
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
                    <section className="panel glass">
                        <p className="hint">You don't have a routine yet.</p>
                        <Link to="/workouts/routine/edit" className="btn btn-primary btn-block">
                            Make a routine
                        </Link>
                    </section>
                )}
            </div>
        );
    }

    const isNext = day._id === routine.nextDayId;
    const editLink = "/workouts/routine/edit?day=" + day._id;

    return (
        <div className="page-stack">
            <PageHead
                title={routine.name}
                subtitle={plural(routine.days.length, "day") + " · goes in order, on any day"}
                backTo="/workouts"
            >
                <Link to={editLink} className="btn btn-secondary btn-sm routine-edit-link">
                    Edit
                </Link>
            </PageHead>

            <div className="segmented routine-tabs" role="group" aria-label="Day">
                {routine.days.map((d) => (
                    <button
                        key={d._id}
                        type="button"
                        aria-pressed={d._id === day._id}
                        onClick={() => setSearchParams({ day: d._id }, { replace: true })}
                    >
                        {d.name}
                    </button>
                ))}
            </div>

            <section className="panel glass">
                <div className="routine-day-head">
                    <h2 className="panel-title">
                        {day.name} · {plural(day.items.length, "exercise")}
                    </h2>
                    {isNext ? (
                        <span className="chip chip-accent">Next up</span>
                    ) : (
                        <span className="hint">
                            {day.lastDone ? "Last done " + formatDateLabel(day.lastDone) : "Not done yet"}
                        </span>
                    )}
                </div>

                {day.items.length === 0 ? (
                    <>
                        <p className="hint">No exercises on this day yet.</p>
                        <Link to={editLink} className="btn btn-dashed btn-block">
                            + Add exercises
                        </Link>
                    </>
                ) : (
                    <ol className="routine-items">
                        {day.items.map((item, index) => {
                            const lastText = lastTimeText(lastByExercise[item.exerciseId] ?? null, trackRir);
                            return (
                                <li key={item._id}>
                                    <Link to={"/workouts/exercise/" + item.exerciseId} className="routine-item">
                                        <span className="routine-item-number">{index + 1}</span>
                                        <span className="routine-item-main">
                                            <span className="routine-item-name">{item.name}</span>
                                            <span className="routine-item-last">
                                                {GROUP_LABEL[groupOf(item)]}
                                                {lastText && " · last " + lastText}
                                            </span>
                                        </span>
                                        <span className="chip">{targetText(item)}</span>
                                        <svg className="row-chev" viewBox="0 0 24 24" aria-hidden="true">
                                            <path d="M9 6l6 6-6 6" />
                                        </svg>
                                    </Link>
                                </li>
                            );
                        })}
                    </ol>
                )}
            </section>

            {day.items.length > 0 && (
                <p className="hint">
                    Tap an exercise to see its progress. Targets are what the log aims for; you can still change
                    anything when you log.
                </p>
            )}

            <div className="sticky-action">
                <Link to={"/workouts/log?day=" + day._id} className="btn btn-primary btn-block">
                    Log {day.name}
                </Link>
            </div>
        </div>
    );
}

export default Routine;
