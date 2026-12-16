import { type JSX, useCallback, useEffect, useRef, useState } from "react";
import { foodService } from "../../services/food.service";
import { IStreak } from "../../models/streak";
import { todayInTimeZone } from "../../utils/date";
import Skeleton, { SkeletonGroup } from "../skeleton/Skeleton";
import { formatDays, pickStreakLine } from "./streak-lines";
import "./StreakCard.css";

interface StreakCardProps {
    timeZone: string;
    refreshKey: number;
}

function FlameIcon(): JSX.Element {
    return (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 2.5c.6 3.2 2.6 4.9 4.3 6.8 1.6 1.8 2.7 3.6 2.7 5.9a7 7 0 0 1-14 0c0-2.4 1.1-4.3 2.6-5.8.3 1.4 1 2.4 2 2.9-.4-3.4.6-6.9 2.4-9.8z" />
            <path d="M12 14c.8 1 1.8 1.9 1.8 3.3a1.8 1.8 0 0 1-3.6 0c0-1.3.8-2.3 1.8-3.3z" fill="currentColor" stroke="none" />
        </svg>
    );
}

// Compact streak card on Home. Always the REAL current streak (as of today),
// whatever day the date strip shows, so it refetches on refreshKey only.
// Every number comes from GET /api/food/streak; no streak math here.
function StreakCard({ timeZone, refreshKey }: StreakCardProps): JSX.Element {
    const [streak, setStreak] = useState<IStreak | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);

    // Same shape as DailyDashboard: the retry button re-runs exactly what the
    // effect runs, and only the newest request may land.
    const reqId = useRef(0);
    const load = useCallback(async () => {
        const id = ++reqId.current;
        setLoadError(false);
        try {
            const res = await foodService.getStreak();
            if (id !== reqId.current) return;
            setStreak(res);
        } catch (err) {
            if (id !== reqId.current) return;
            console.error("Failed to load streak", err);
            setLoadError(true);
        } finally {
            if (id === reqId.current) setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load, refreshKey]);

    // Skeleton only on the first load; a refresh keeps the current card on screen.
    if (loading && !streak) {
        return (
            <SkeletonGroup label="Loading your streak" className="card glass streak streak-skel">
                <Skeleton shape="circle" width="44px" />
                <div className="streak-skel-text">
                    <Skeleton width="45%" />
                    <Skeleton width="80%" />
                </div>
            </SkeletonGroup>
        );
    }
    if (loadError && !streak) {
        return (
            <div className="card glass streak streak-msg">
                <p>Couldn't load your streak.</p>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>
                    Try again
                </button>
            </div>
        );
    }
    if (!streak) return <></>;

    const { current, best, todayStatus } = streak;
    const lit = current > 0;
    const reached = todayStatus === "reached";
    const pending = todayStatus === "not_logged" || todayStatus === "in_progress";
    const line = pickStreakLine(streak, todayInTimeZone(timeZone));

    return (
        <section className="card glass streak" aria-label="Calorie goal streak">
            <div className="streak-main">
                <span className={`streak-flame${lit ? " streak-flame-lit" : ""}${reached ? " streak-flame-pop" : ""}`}>
                    <FlameIcon />
                </span>
                <div className="streak-count">
                    <p className="streak-now">
                        <span className="streak-num">{current}</span>
                        <span className="streak-unit">{current === 1 ? "day" : "days"} in a row</span>
                    </p>
                    {reached && <span className="chip chip-accent">Today counts</span>}
                    {pending && <span className="chip">Today pending</span>}
                </div>
                <div className="streak-best" aria-label={`Best streak: ${formatDays(best)}`}>
                    <span className="streak-best-num">{best}</span>
                    <span className="streak-best-cap">Best</span>
                </div>
            </div>
            <p className="streak-line">{line}</p>
        </section>
    );
}

export default StreakCard;
