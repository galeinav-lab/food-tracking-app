import { type JSX, useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { workoutService } from "../../services/workout.service";
import { ApiError } from "../../services/http-client";
import { useWorkoutPreferences } from "../../store/hooks";
import { useRefresh } from "../../context/refresh-context";
import { GROUP_LABEL, groupOf } from "../../models/strength";
import { ISessionResult } from "../../models/workout";
import { formatDateLabel, getWeekRange, todayInTimeZone } from "../../utils/date";
import {
    RECORD_LABEL,
    fmtNum,
    lastTimeText,
    ordinal,
    plural,
    recordText,
    sessionTotals,
} from "../../utils/workout-format";
import ConfirmSheet from "../confirm-sheet/ConfirmSheet";
import PageHead from "../page-head/PageHead";
import Skeleton, { SkeletonGroup } from "../skeleton/Skeleton";
import "./WorkoutDetail.css";

// One workout: shown right after saving and when opened from the list.
function WorkoutDetail(): JSX.Element {
    const { id = "" } = useParams();
    const navigate = useNavigate();
    const { bump, timeZone } = useRefresh();
    const { trackRir } = useWorkoutPreferences();
    const justSaved = (useLocation().state as { justSaved?: boolean } | null)?.justSaved === true;

    const [result, setResult] = useState<ISessionResult | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setLoadError(false);
        try {
            setResult(await workoutService.getSession(id));
        } catch (err) {
            console.error("Failed to load the workout", err);
            setLoadError(true);
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        void load();
    }, [load]);

    const onDelete = async (): Promise<void> => {
        setDeleting(true);
        setError(null);
        try {
            await workoutService.removeSession(id);
            bump(); // its cardio burn left the day too
            navigate("/workouts", { replace: true });
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Failed to delete the workout");
            setDeleting(false);
        }
    };

    if (loading || loadError || !result) {
        return (
            <div className="page-stack">
                <PageHead title="Workout" backTo="/workouts" />
                {loading ? (
                    <SkeletonGroup label="Loading the workout" className="card-list">
                        <Skeleton shape="block" height="160px" />
                        <Skeleton shape="block" height="72px" />
                        <Skeleton shape="block" height="280px" />
                    </SkeletonGroup>
                ) : (
                    <div className="load-error">
                        <p className="hint">Couldn't load this workout.</p>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>
                            Try again
                        </button>
                    </div>
                )}
            </div>
        );
    }

    const { session, records, numberInWeek } = result;
    const { sets, volumeKg, cardioMinutes } = sessionTotals(session);
    const name = session.name || "Workout";
    const isThisWeek = getWeekRange(session.date).start === getWeekRange(todayInTimeZone(timeZone)).start;
    const hasBurn = session.entries.some((e) => e.cardio?.addToBurn && e.cardio.calories);

    return (
        <div className="page-stack">
            <PageHead title={justSaved ? "Workout saved" : "Workout"} backTo="/workouts" />

            <header className="detail-head">
                <span className="detail-tick" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                        <path d="M5 12l5 5 9-10" />
                    </svg>
                </span>
                <h2 className="detail-name">{justSaved ? name + " saved" : name}</h2>
                <p className="hint">
                    {formatDateLabel(session.date)} · {ordinal(numberInWeek)} workout {isThisWeek ? "this" : "that"} week
                </p>
            </header>

            <section className="detail-tiles">
                <div className="detail-tile glass">
                    <p className="detail-tile-value">{session.entries.length}</p>
                    <p className="detail-tile-label">{session.entries.length === 1 ? "exercise" : "exercises"}</p>
                </div>
                {/* A cardio-only workout has no sets or volume to show. */}
                {sets > 0 ? (
                    <>
                        <div className="detail-tile glass">
                            <p className="detail-tile-value">{sets}</p>
                            <p className="detail-tile-label">{sets === 1 ? "set" : "sets"}</p>
                        </div>
                        <div className="detail-tile glass">
                            <p className="detail-tile-value">{fmtNum(volumeKg, 0)}</p>
                            <p className="detail-tile-label">kg volume</p>
                        </div>
                    </>
                ) : (
                    <div className="detail-tile glass">
                        <p className="detail-tile-value">{fmtNum(cardioMinutes)}</p>
                        <p className="detail-tile-label">min cardio</p>
                    </div>
                )}
            </section>

            {records.length > 0 && (
                <section className="panel glass">
                    <h2 className="panel-title">{plural(records.length, "new best")}</h2>
                    {records.map((record) => (
                        <div key={record.exerciseId + record.kind} className="detail-record">
                            <span className="chip chip-accent">{RECORD_LABEL[record.kind]}</span>
                            <span>
                                {record.name} · {recordText(record)}
                            </span>
                        </div>
                    ))}
                </section>
            )}

            <section className="panel glass">
                <div className="detail-list-head">
                    <h2 className="panel-title">Exercises</h2>
                    <div className="detail-actions">
                        <Link to={"/workouts/" + id + "/edit"} className="btn btn-secondary btn-sm">
                            Edit
                        </Link>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirming(true)}>
                            Delete
                        </button>
                    </div>
                </div>
                <div>
                    {session.entries.map((entry) => (
                        <Link
                            key={entry.exerciseId}
                            to={"/workouts/exercise/" + entry.exerciseId}
                            className="detail-row"
                        >
                            <span className="detail-row-top">
                                <span className="detail-row-name">{entry.name}</span>
                                <span className="detail-row-group">{GROUP_LABEL[groupOf(entry)]}</span>
                            </span>
                            <span className="detail-row-sets">{lastTimeText(entry, trackRir)}</span>
                        </Link>
                    ))}
                </div>
            </section>

            <div className="sticky-action">
                <Link to="/workouts" className="btn btn-primary btn-block">
                    Done
                </Link>
            </div>

            {confirming && (
                <ConfirmSheet
                    title="Delete this workout?"
                    text={
                        "It will be gone for good" +
                        (hasBurn ? ", and its calories leave that day's burn." : ".")
                    }
                    confirmLabel={deleting ? "Deleting…" : "Delete"}
                    busy={deleting}
                    error={error}
                    onConfirm={() => void onDelete()}
                    onClose={() => setConfirming(false)}
                />
            )}
        </div>
    );
}

export default WorkoutDetail;
