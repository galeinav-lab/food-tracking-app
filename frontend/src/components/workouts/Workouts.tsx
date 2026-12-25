import { type JSX, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { workoutService } from "../../services/workout.service";
import { useRefresh } from "../../context/refresh-context";
import { IRoutine } from "../../models/routine";
import { GROUP_LABEL, groupOf } from "../../models/strength";
import { IWeekSummary, IWorkoutSession } from "../../models/workout";
import { addDaysToDateString, formatDateLabel, getWeekRange, todayInTimeZone } from "../../utils/date";
import { sessionMeta } from "../../utils/workout-format";
import Skeleton, { SkeletonGroup } from "../skeleton/Skeleton";
import NewBests from "./new-bests/NewBests";
import RoutineCard from "./routine-card/RoutineCard";
import WeekCard from "./week-card/WeekCard";
import "./Workouts.css";

const RECENT_COUNT = 5;

// The Workouts tab: the routine and what's next, the week's sum-up with its new
// bests, and recent workouts. Every number comes from the backend.
function Workouts(): JSX.Element {
    const { timeZone, refreshKey } = useRefresh();
    const today = todayInTimeZone(timeZone);

    // Any date inside the week on screen; the backend resolves the Sun–Sat week.
    const [weekDate, setWeekDate] = useState(today);
    const [week, setWeek] = useState<IWeekSummary | null>(null);
    const [weekLoading, setWeekLoading] = useState(true);
    const [weekError, setWeekError] = useState(false);

    const [routine, setRoutine] = useState<IRoutine | null>(null);
    const [recentList, setRecentList] = useState<IWorkoutSession[]>([]);
    const [showAll, setShowAll] = useState(false);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);

    const loadWeek = useCallback(async (isCurrent: () => boolean) => {
        setWeekLoading(true);
        setWeekError(false);
        try {
            const summary = await workoutService.weekSummary(weekDate);
            if (isCurrent()) setWeek(summary);
        } catch (err) {
            console.error("Failed to load the week", err);
            if (isCurrent()) setWeekError(true);
        } finally {
            if (isCurrent()) setWeekLoading(false);
        }
    }, [weekDate]);

    // Tapping through weeks quickly: only the last one asked for may land.
    useEffect(() => {
        let current = true;
        void loadWeek(() => current);
        return () => {
            current = false;
        };
    }, [loadWeek, refreshKey]);

    const load = useCallback(async () => {
        setLoading(true);
        setLoadError(false);
        try {
            const [active, sessionList] = await Promise.all([
                workoutService.activeRoutine(),
                // One more than shown, to know whether "See all" is needed.
                workoutService.listSessions(showAll ? {} : { limit: RECENT_COUNT + 1 }),
            ]);
            setRoutine(active);
            setRecentList(sessionList);
        } catch (err) {
            console.error("Failed to load workouts", err);
            setLoadError(true);
        } finally {
            setLoading(false);
        }
    }, [showAll]);

    useEffect(() => {
        void load();
    }, [load, refreshKey]);

    const { start, end } = getWeekRange(weekDate);
    const shownList = showAll ? recentList : recentList.slice(0, RECENT_COUNT);

    return (
        <div className="workouts page-stack stagger">
            <header className="workouts-head">
                <div>
                    <p className="workouts-range">
                        {formatDateLabel(start)} – {formatDateLabel(end)}
                    </p>
                    <h1 className="workouts-title">Workouts</h1>
                </div>
                <Link to="/workouts/log" className="btn btn-primary workouts-log">
                    <svg viewBox="0 0 24 24" className="workouts-plus" aria-hidden="true">
                        <path d="M12 5v14M5 12h14" />
                    </svg>
                    Log workout
                </Link>
            </header>

            {loading && (
                <SkeletonGroup label="Loading your routine">
                    <Skeleton shape="block" height="186px" />
                </SkeletonGroup>
            )}
            {!loading && loadError && (
                <div className="load-error">
                    <p className="hint">Couldn't load your workouts.</p>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>
                        Try again
                    </button>
                </div>
            )}
            {!loading && !loadError && <RoutineCard routine={routine} today={today} />}

            <WeekCard
                week={week}
                loading={weekLoading}
                error={weekError}
                weekStart={start}
                today={today}
                onPrev={() => setWeekDate(addDaysToDateString(start, -7))}
                onNext={() => setWeekDate(addDaysToDateString(start, 7))}
                onRetry={() => void loadWeek(() => true)}
            />

            {week && !weekLoading && !weekError && week.records.length > 0 && (
                <NewBests records={week.records} isCurrentWeek={getWeekRange(today).start === start} />
            )}

            {!loading && !loadError && (
                <section className="workouts-recent">
                    <div className="workouts-recent-head">
                        <h2 className="panel-title">Recent workouts</h2>
                        {!showAll && recentList.length > RECENT_COUNT && (
                            <button type="button" className="btn btn-sm workouts-all" onClick={() => setShowAll(true)}>
                                See all
                            </button>
                        )}
                    </div>

                    {recentList.length === 0 && (
                        <p className="hint">No workouts yet. Your first one will show up here.</p>
                    )}

                    <div className="card-list">
                        {shownList.map((session) => (
                            <Link key={session._id} to={"/workouts/" + session._id} className="workouts-card glass">
                                <span className="workouts-card-top">
                                    <span className="workouts-card-name">{session.name || "Workout"}</span>
                                    <span className="workouts-card-date">{formatDateLabel(session.date)}</span>
                                </span>
                                <span className="workouts-card-meta">{sessionMeta(session)}</span>
                                <span className="workouts-card-tags">
                                    {Array.from(new Set(session.entries.map(groupOf))).map((group) => (
                                        <span key={group} className="chip">
                                            {GROUP_LABEL[group]}
                                        </span>
                                    ))}
                                </span>
                            </Link>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}

export default Workouts;
